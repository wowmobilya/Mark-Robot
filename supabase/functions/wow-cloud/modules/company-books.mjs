// Each action has a closed contract. Server session and tenant keys cannot be submitted by clients.
const fields={
 read:[],badge:[],alerts:[],seen:['through'],mute:['muted'],create:['name','logo','hidden'],profile:['name','logo','hidden','version'],
 grant:['accountId','access','writeSecond','transfer','version'],box:['name','currency'],
 sale:['box','amount','day','note'],purchase:['box','amount','day','note'],
 transfer:['fromBook','fromBox','toBook','toBox','amount','day','note','trade']
};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const check=value=>{if(!value)throw Object.assign(Error('INVALID_FINANCE_INPUT'),{status:422,code:'INVALID_FINANCE_INPUT'});};
function sanitize(key,v){
 if(key==='through'||key==='after'){check(typeof v==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(v));return v;}
 if(['commandId','accountId','box','expectedCompanyId'].includes(key)){check(typeof v==='string'&&uuid.test(v));return v.toLowerCase();}
 if(key==='fromBox'||key==='toBox'){check(typeof v==='string'&&(uuid.test(v)||/^main:(TRY|EUR|USD|SYP)$/.test(v)));return v;}
 if(['muted','manageOnly','writeSecond','transfer','hidden','trade'].includes(key))check(typeof v==='boolean');
 else if(key==='version'||key==='expectedSessionVersion')check(Number.isSafeInteger(v)&&v>0);
 else if(key==='access')check(['first','second','both','none'].includes(v));
 else if(key==='fromBook'||key==='toBook')check(['first','second'].includes(v));
 else if(key==='amount')check(typeof v==='string'&&/^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$/.test(v)&&/[1-9]/.test(v));
 else if(key==='day')check(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&v>='1900-01-01'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
 else if(key==='currency')check(typeof v==='string'&&/^[A-Z]{3}$/.test(v));
 else if(key==='name'||key==='note'){
   check(typeof v==='string'&&v.length<=(key==='name'?100:300)&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(v));
   if(key==='name')check(v.trim().length>0);return v.trim().normalize('NFC');
 }else if(key==='logo')check(typeof v==='string'&&v.length<=131072&&(!v||/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(v)));
 else check(false);
 return v;
}
export function createBookActions({moduleRpc}){
 return Object.fromEntries(Object.entries(fields).map(([id,keys])=>{
   const action='books.'+id;
   return [action,async({actor,body})=>{
     const alert=['badge','alerts','seen','mute'].includes(id);
     const allowed=alert||id==='read'?[...keys]:[...keys,'commandId'];
     if(id==='alerts'&&Object.hasOwn(body,'after'))allowed.push('after');
     if(['box','sale','purchase','transfer','seen','mute'].includes(id)&&Object.hasOwn(body,'expectedCompanyId'))allowed.push('expectedCompanyId');
     if(alert)check(!Object.hasOwn(body,'manageOnly'));
     check(body?.action===action&&Object.keys(body).every(k=>k==='action'||k==='expectedSessionVersion'||k==='manageOnly'||allowed.includes(k)));
     const data={userId:actor.userId,sessionId:actor.sessionId};
     for(const key of allowed)data[key]=sanitize(key,body[key]??(body[key]===undefined?({note:'',trade:false,logo:''})[key]:null));
     if(Object.hasOwn(body,'manageOnly'))data.manageOnly=sanitize('manageOnly',body.manageOnly);
     if(Object.hasOwn(body,'expectedSessionVersion'))data.expectedSessionVersion=sanitize('expectedSessionVersion',body.expectedSessionVersion);
     if(id==='transfer')check(data.fromBook!==data.toBook||(!data.trade&&data.fromBook==='second'&&data.fromBox!==data.toBox));
     return moduleRpc(alert?'wow_book_alerts_service':'wow_books_service',action,data);
   }];
 }));
}
