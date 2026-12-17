import {failure} from '../core.mjs';

const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const channels=value=>typeof value.whatsapp==='boolean'&&typeof value.sms==='boolean';
const text=(value,max)=>typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
const getKeys=['action','workspaceId'];
const searchKeys=[...getKeys,'search'];
const setKeys=[...getKeys,'revision','whatsapp','sms','changes'];
const changeKeys=['customerId','phone','whatsapp','sms','blocked'];
function validChange(change){
  if(!exact(change,changeKeys)||!channels(change)||typeof change.blocked!=='boolean'||!text(change.phone,64))return false;
  const id=change.customerId;
  return Number.isSafeInteger(id)||(text(id,180)&&id.trim().length>0);
}

// Character trigram profiles of furniture vocabulary. No invoice text is retained.
function trigrams(value){
  const result=new Set();
  for(const word of value.normalize('NFC').toLowerCase().match(/\p{L}{3,}/gu)||[]){
    const padded=' '+word+' ';
    for(let i=0;i<word.length;i++)result.add(padded.slice(i,i+3));
  }
  return result;
}
const profiles=Object.entries({
  ar:'غرفة نوم جلوس طعام سفرة طاولة خشبية خشب كراسي كرسي طقم كنبة أريكة كنب خزانة ملابس دولاب سرير أطفال مكتب أثاث صالون مكتبة وسادة قماش أبيض أسود',
  tr:'yatak odası oturma grubu yemek masası masa sandalye koltuk takımı köşe kanepe sehpa dolap gardırop ahşap mobilya yatak başlığı çocuk oda kitaplık kumaş beyaz siyah',
  en:'bedroom living room dining table wooden oak chair chairs sofa corner set wardrobe cabinet double bed children furniture armchair desk coffee table bookshelf cushion fabric black white',
  fr:'chambre coucher salle manger table bois chêne chaise fauteuil canapé angle salon armoire placard lit double enfant meubles mobilier bureau bibliothèque coussin tissu noir blanc',
  ru:'спальня гостиная комната обеденный стол деревянный стулья стул диван угловой комплект шкаф одежды кровать детская мебель кресло письменный журнальный полка подушка ткань белый черный'
}).map(([language,words])=>[language,trigrams(words)]);

export function automationLanguage(invoice){
  const requested=invoice?.printLang??invoice?.language;
  if(profiles.some(([language])=>language===requested))return requested;
  const lines=Array.isArray(invoice?.lines)?invoice.lines.slice(0,32):[];
  const sample=trigrams(lines.map(line=>typeof line?.name==='string'?line.name.slice(0,100):'').join(' '));
  if(sample.size<6)return 'en';
  const [best,next]=profiles.map(([language,profile])=>{
    let matches=0;
    for(const gram of sample)if(profile.has(gram))matches++;
    return {language,coverage:matches/sample.size};
  }).sort((a,b)=>b.coverage-a.coverage);
  return best.coverage>=0.55&&best.coverage-next.coverage>=0.2?best.language:'en';
}

const messages={
  ar:ref=>'فاتورتك الأولية'+ref+' جاهزة.',
  tr:ref=>'Proforma faturanız'+ref+' hazır.',
  en:ref=>'Your pro forma'+ref+' is ready.',
  fr:ref=>'Votre facture pro forma'+ref+' est prête.',
  ru:ref=>'Ваш счёт-проформа'+ref+' готов.'
};
function message(invoice){
  const value=invoice.number;
  const number=typeof value==='string'||Number.isSafeInteger(value)?String(value):'';
  const ref=/^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/.test(number)&&/\d/.test(number)?' '+number:'';
  return messages[automationLanguage(invoice)](ref);
}

// The panel supplies both hex values. Never derive the hash or accept a test sender.
const credential=value=>typeof value==='string'&&/^[a-f0-9]{1,512}$/i.test(value);
function smsAccounts(config){
  const accounts=new Map();
  if(config.enabled!==true)return accounts;
  let tenants;
  try{tenants=JSON.parse(config.tenants);}catch{return accounts;}
  for(const [workspace,tenant] of Object.entries(tenants||{})){
    const {apiKey,apiHash,sender}=tenant||{};
    if(!uuid(workspace)||!credential(apiKey)||!credential(apiHash)||typeof sender!=='string'||
      !/^[a-z0-9][a-z0-9 ]{1,9}[a-z0-9]$/i.test(sender)||sender.toUpperCase()==='APITEST')continue;
    accounts.set(workspace,{sender,authentication:{key:apiKey,hash:apiHash}});
  }
  return accounts;
}

async function readResponse(response){
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let bytes=0,raw='';
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>16384){await reader.cancel();throw failure('PROVIDER_ERROR',502);}
      raw+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
  return JSON.parse(raw+decoder.decode());
}

const base='https://api.iletimerkezi.com/v1/';
const rejected=new Set([400,401,402,403,404,422,450,452,453,454,457,459,460,466,467,468,469,470]);
function post(call,path,request,timeout){
  return call(base+path+'/json',{
    method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(timeout),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({request})
  });
}
async function approvedSender(call,{authentication,sender}){
  const response=await post(call,'get-sender',{authentication},8000);
  if(response.status!==200)return false;
  const data=(await readResponse(response))?.response;
  return data?.status?.code===200&&Array.isArray(data.senders?.sender)&&data.senders.sender.includes(sender);
}

export function createCustomerAutomation({moduleRpc,delivery,config={},fetch:call=globalThis.fetch}){
  const accounts=smsAccounts(config);
  const providers=workspace=>({
    whatsapp:uuid(workspace)&&delivery?.invoiceProviders?.(workspace)?.whatsapp===true,
    sms:accounts.has(workspace)
  });
  const actions={};
  for(const operation of ['get','set']){
    const action='customerAutomation.'+operation;
    actions[action]=async({actor,body})=>{
      if(!actor?.userId||!actor.sessionId)throw failure('AUTH_REQUIRED',401);
      const write=operation==='set',searching=!write&&Object.hasOwn(body??{},'search');
      if(!exact(body,write?setKeys:searching?searchKeys:getKeys)||body.action!==action||!uuid(body.workspaceId)||
        searching&&!text(body.search,80)||
        write&&(!Number.isSafeInteger(body.revision)||body.revision<0||!channels(body)||
          !Array.isArray(body.changes)||body.changes.length>100||!body.changes.every(validChange))){
        throw failure('INVALID_REQUEST',422);
      }
      const {workspaceId,revision,whatsapp,sms,changes}=body;
      const available=providers(workspaceId);
      const result=await moduleRpc('wow_customer_automation',operation,{
        userId:actor.userId,sessionId:actor.sessionId,workspaceId,providers:available,
        ...(write?{revision,whatsapp,sms,changes}:searching?{search:body.search}:{})
      });
      return {...result,providers:available};
    };
  }

  async function sendSms(job,authorize){
    const account=accounts.get(job?.workspace);
    if(!account||typeof authorize!=='function'||typeof job.destination!=='string'||!/^\+905\d{9}$/.test(job.destination)||
      !job.invoice||typeof job.invoice!=='object'||Array.isArray(job.invoice))return {status:'cancelled'};
    // Universal Language Support is enabled in the provider panel, not per request.
    const text=message(job.invoice);
    if(text.length>65)return {status:'failed'};
    // "receipents" is the exact field name in the iletiMerkezi JSON API.
    const order={sender:account.sender,iys:'0',message:{text,receipents:{number:[job.destination.slice(1)]}}};
    try{if(!await approvedSender(call,account))return {status:'failed'};}catch{return {status:'failed'};}
    // SQL owns the durable claim, spend limit and live consent check. Never replay this POST.
    try{if(await authorize()!==true)return {status:'cancelled'};}catch{return {status:'cancelled'};}
    try{
      const response=await post(call,'send-sms',{authentication:account.authentication,order},12000);
      if(response.status!==200)return {status:rejected.has(response.status)?'failed':'uncertain'};
      const data=(await readResponse(response))?.response;
      const code=data?.status?.code,id=data?.order?.id;
      if(code===200&&typeof id==='string'&&/^[1-9]\d{0,63}$/.test(id))return {status:'accepted',receipt:id};
      // A duplicate (451) may represent a previously accepted order. Never resubmit it.
      if(rejected.has(code)&&id==null)return {status:'failed'};
    }catch{ /* The provider may already have accepted this message. */ }
    return {status:'uncertain'};
  }
  return {actions,sendSms,providers};
}
