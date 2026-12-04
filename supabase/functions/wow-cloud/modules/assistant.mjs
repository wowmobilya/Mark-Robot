import {failure} from '../core.mjs';
import {choice,context,short,uuid} from './files.mjs';
import {cleanExcerpt,createAssistantProvider,validateBotAnswer,validateBotTranscript,validateNotes} from './assistant-provider.mjs';

const sources=['all','products','customers','invoices'],langs=['ar','en','tr','fr','ru'];
const digestRE=/^[a-f0-9]{64}$/,refRE=/^E([1-9]|1[0-2])$/;
const findings=new Set(['match','missingReference','missingName','missingCustomer','missingType','duplicateBarcode']);
const settlementCodes=new Set(['AI_PROVIDER_TIMEOUT','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_OUTPUT','AI_PROVIDER_REFUSAL','AI_RESULT_UNAVAILABLE']);
const statusByCode={AI_DAILY_LIMIT:429,AI_BUSY:429,AI_CIRCUIT_OPEN:503,AI_IN_PROGRESS:409,AI_RECEIPT_EXPIRED:410,AI_EVIDENCE_CHANGED:409,
  AI_RESULT_UNAVAILABLE:503,AI_PROVIDER_TIMEOUT:504,AI_PROVIDER_UNAVAILABLE:503,AI_PROVIDER_OUTPUT:502,AI_PROVIDER_REFUSAL:422};
const bad=()=>failure('INVALID_ASSISTANT_INPUT',422);
const badServer=()=>failure('INVALID_RESPONSE',503);
const allowed=(v,list)=>typeof v==='string'&&list.includes(v);
const str=(v,n)=>{if(typeof v!=='string'||Array.from(v).length>n)throw badServer();return v;};
const recordLabel=v=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)?v:cleanExcerpt(v);
const decimal=v=>{if(typeof v!=='string'||!/^[-]?\d{1,40}(?:\.\d{1,24})?$/.test(v))throw badServer();return v;};
const refIndex=ref=>Number(ref.slice(1));
const botFields=new Set(['action','requestId','lang','message','history','webSearch','modelKey','image']);
const maxBotImageBytes=512*1024,maxBotImageEdge=2048;

// The browser re-encodes photos before sending them. Bound dimensions and reject
// metadata-bearing headers on the server as well, including from other clients.
function safeJpegHeader(bytes,rejectMetadata){
  const u16=offset=>(bytes.charCodeAt(offset)<<8)|bytes.charCodeAt(offset+1);
  let hasFrame=false;
  for(let offset=2;offset+4<bytes.length;){
    if(bytes.charCodeAt(offset++)!==0xff)return false;
    while(bytes.charCodeAt(offset)===0xff)offset++;
    const marker=bytes.charCodeAt(offset++),length=u16(offset);
    if(length<2||offset+length>=bytes.length||rejectMetadata&&[0xe1,0xed,0xfe].includes(marker))return false;
    if(marker===0xc0||marker===0xc1||marker===0xc2){
      if(hasFrame||length<8||bytes.charCodeAt(offset+2)!==8)return false;
      const height=u16(offset+3),width=u16(offset+5),channels=bytes.charCodeAt(offset+7);
      if(width<1||height<1||width>maxBotImageEdge||height>maxBotImageEdge||
         (channels!==1&&channels!==3)||length!==8+3*channels)return false;
      hasFrame=true;
    }
    if(marker===0xda)return hasFrame;
    offset+=length;
  }
  return false;
}

function botImage(image,rejectMetadata=true){
  if(!image||Object.keys(image).length!==2||image.mimeType!=='image/jpeg'||
      typeof image.data!=='string'||image.data.length>4*Math.ceil(maxBotImageBytes/3)||
      image.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(image.data))throw bad();
  let bytes;
  try{bytes=atob(image.data);}catch{throw bad();}
  if(bytes.length>maxBotImageBytes||btoa(bytes)!==image.data||!bytes.startsWith('\xff\xd8')||
      !bytes.endsWith('\xff\xd9')||!safeJpegHeader(bytes,rejectMetadata))throw bad();
  return {mimeType:image.mimeType,data:image.data};
}

function botInput(body){
  if(Object.keys(body).some(key=>!botFields.has(key))||
      (Object.hasOwn(body,'webSearch')&&typeof body.webSearch!=='boolean')||
      (Object.hasOwn(body,'modelKey')&&(typeof body.modelKey!=='string'||!/^[a-z0-9-]{1,32}$/.test(body.modelKey))))throw bad();
  const message=cleanExcerpt(short(body.message,1800));
  if(!message)throw bad();
  const webSearch=body.webSearch===true;
  const history=[];
  // An explicitly enabled search gets no preceding turns, even if a caller sends them.
  if(!webSearch&&Object.hasOwn(body,'history')){
    if(!Array.isArray(body.history)||body.history.length>6)throw bad();
    for(const turn of body.history){
      if(!turn||Object.keys(turn).length!==2||!['user','assistant'].includes(turn.role))throw bad();
      const text=cleanExcerpt(short(turn.text,1000));
      if(!text)throw bad();
      history.push({role:turn.role,text});
    }
  }
  const input={lang:choice(body.lang,langs),message,history,webSearch};
  if(new TextEncoder().encode(JSON.stringify(input)).length>8192)throw bad();
  return input;
}

function botAudio(audio){
  if(typeof audio!=='string'||audio.length>853392||audio.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(audio))throw bad();
  let bytes;
  try{bytes=Uint8Array.from(atob(audio),char=>char.charCodeAt(0));}catch{throw bad();}
  // A canonical 44-byte PCM header makes 20 seconds a server-enforced limit.
  // Compressed/untrusted containers and WAV metadata chunks never reach the provider.
  if(bytes.length<6444||bytes.length>640044||bytes.length%2!==0)throw bad();
  const wav=new DataView(bytes.buffer),tag=offset=>String.fromCharCode(...bytes.subarray(offset,offset+4));
  if(tag(0)!=='RIFF'||wav.getUint32(4,true)!==bytes.length-8||tag(8)!=='WAVE'||tag(12)!=='fmt '||
      wav.getUint32(16,true)!==16||wav.getUint16(20,true)!==1||wav.getUint16(22,true)!==1||
      wav.getUint32(24,true)!==16000||wav.getUint32(28,true)!==32000||wav.getUint16(32,true)!==2||wav.getUint16(34,true)!==16||
      tag(36)!=='data'||wav.getUint32(40,true)!==bytes.length-44)throw bad();
  return bytes;
}

export function assistantSpec(body) {
  const mode=choice(body.mode,['search','checks','report','chat']);
  if(mode==='chat')return {mode,roomId:uuid(body.roomId)};
  if(mode==='report'){
    if(typeof body.month!=='string'||!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(body.month))throw bad();
    return {mode,month:body.month};
  }
  const source=choice(body.source??'all',sources);
  if(mode==='checks')return {mode,source};
  const query=short(body.query,80);
  if(Array.from(query).length<2)throw bad();
  return {mode,source,query};
}

function packet(data,mode){
  if(!digestRE.test(data?.fingerprint)||!Array.isArray(data.evidence?.rows)||data.evidence.rows.length>12||
    typeof data.evidence.more!=='boolean')throw badServer();
  const rows=data.evidence.rows.map((row,i)=>{
    const ref='E'+(i+1);
    if(mode==='report'){
      if(row.source!=='finance'||!allowed(row.currency,['USD','EUR','TRY','SYP'])||!allowed(row.finding,['netIn','netOut','netEven'])||
        typeof row.month!=='string'||!/^\d{4}-\d\d$/.test(row.month)||typeof row.entries!=='string'||!/^\d{1,24}$/.test(row.entries))throw badServer();
      return {ref,source:'finance',finding:row.finding,currency:row.currency,month:row.month,entries:row.entries,
        inflow:decimal(row.inflow),outflow:decimal(row.outflow),net:decimal(row.net)};
    }
    if(mode==='chat'){
      if(row.source!=='chat'||typeof row.record!=='string'||!/^\d{1,19}$/.test(row.record)||!Number.isFinite(Date.parse(row.at))||
        row.expiresAt!=null&&!Number.isFinite(Date.parse(row.expiresAt)))throw badServer();
      return {ref,source:'chat',finding:'message',record:row.record,title:cleanExcerpt(str(row.title,100)),
        text:cleanExcerpt(str(row.text,360)),at:row.at,expiresAt:row.expiresAt,truncated:row.truncated===true};
    }
    if(!sources.slice(1).includes(row.source)||!findings.has(row.finding)||
      mode==='search'&&row.finding!=='match'||mode==='checks'&&row.finding==='match')throw badServer();
    return {ref,source:row.source,finding:row.finding,record:recordLabel(str(row.record,180)),recordType:choice(row.recordType,['string','number']),
      title:cleanExcerpt(str(row.title,140)),detail:cleanExcerpt(str(row.detail,120)),barcode:cleanExcerpt(str(row.barcode,96))};
  });
  return {fingerprint:data.fingerprint,rows,more:data.evidence.more};
}

async function hashBytes(input){
  const bytes=await crypto.subtle.digest('SHA-256',input);
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
const hash=value=>hashBytes(new TextEncoder().encode(JSON.stringify(value)));
function selectedRefs(value){
  if(!Array.isArray(value)||value.length<1||value.length>12||value.some(ref=>typeof ref!=='string'||!refRE.test(ref))||new Set(value).size!==value.length)throw bad();
  return [...value].sort((left,right)=>refIndex(left)-refIndex(right));
}
function receiptState(result){
  if(result?.state==='failed'){
    if(!Object.hasOwn(statusByCode,result.code))throw badServer();
    throw failure(result.code,statusByCode[result.code]);
  }
  if(!['cached','reserved'].includes(result?.state))throw badServer();
  return result.state;
}
function checkedCadContext(context){
  const keys=['stage','partCount','missingThickness','missingMaterial','selectedDimensionsMm','view'];
  if(!context||Object.keys(context).length!==keys.length||!keys.every(k=>Object.hasOwn(context,k)))throw bad();
  const {stage,partCount,missingThickness,missingMaterial,selectedDimensionsMm,view}=context;
  if(!Number.isSafeInteger(partCount)||partCount<0||partCount>256||![2,3,5].includes(view)||
      ![missingThickness,missingMaterial].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=partCount)||
      (selectedDimensionsMm!==null&&(!partCount||!Array.isArray(selectedDimensionsMm)||![2,3].includes(selectedDimensionsMm.length)||
        !selectedDimensionsMm.every(n=>Number.isFinite(n)&&n>0&&n<=2000000))))throw bad();
  const expected=!partCount?'draw':missingThickness||missingMaterial?'edit':view===2?'view':'output';
  if(stage!==expected)throw bad();
  return {stage,partCount,missingThickness,missingMaterial,selectedDimensionsMm,view};
}
export function createAssistantActions({moduleRpc,provider=createAssistantProvider(),independentBot,cadProvider,companyWorkspace}){
  const bot=independentBot??provider;
  async function call(actor,action,data={}){
    try{return await moduleRpc('wow_assistant_service',action,{...data,...context(actor)});}
    catch(err){
      // DB errors are fixed codes. Keep the same contract with PostgreSQL fixtures and the production REST adapter.
      const code=Object.hasOwn(statusByCode,err?.message)?err.message:err?.code;
      if(Object.hasOwn(statusByCode,code))throw failure(code,statusByCode[code]);throw err;
    }
  }
  async function generate({body,actor}){
    const identity=context(actor);
    if(!provider.configured){
      await call(identity,'status');
      throw failure('AI_NOT_CONFIGURED',503);
    }
    const spec=assistantSpec(body),requestId=uuid(body.requestId),lang=choice(body.lang,langs);
    const focus=cleanExcerpt(short(body.focus??'',240,true)),refs=selectedRefs(body.refs);
    if(typeof body.fingerprint!=='string'||!digestRE.test(body.fingerprint))throw bad();
    const fingerprint=body.fingerprint;
    const requestHash=await hash([1,spec,fingerprint,refs,lang,focus]);
    const args={spec,requestId,fingerprint,requestHash,selected:refs.map(refIndex)};
    const binding=JSON.stringify([1,identity.userId,identity.sessionId,requestId,requestHash,fingerprint]);
    const reservation=await call(identity,'reserve',{...args,model:provider.model});
    const cached=receiptState(reservation)==='cached';
    if(!cached){
      const lease=uuid(reservation.lease);
      let sealed,usage;
      try{
        const view=packet(reservation,spec.mode),rows=refs.map(ref=>view.rows[refIndex(ref)-1]);
        if(view.fingerprint!==fingerprint||rows.some(row=>!row))throw badServer();
        const generated=await provider.generate({mode:spec.mode,lang,focus,rows});
        usage=generated.usage;sealed=await provider.seal(validateNotes(generated.answer,spec.mode,refs),binding);
      }catch(error){
        const code=settlementCodes.has(error?.code)?error.code:'AI_RESULT_UNAVAILABLE';
        await call(identity,'settle',{requestId,lease,code,...(error?.usage||usage||{})});
        throw failure(code,statusByCode[code]);
      }
      // A transport failure at settlement or delivery never authorizes another provider request for this UUID.
      await call(identity,'settle',{requestId,lease,sealed,inputTokens:usage?.inputTokens??null,outputTokens:usage?.outputTokens??null});
    }
    // The answer is released only after a fresh session, source permission, room visibility and evidence-fingerprint check.
    const released=await call(identity,'release',args);
    if(receiptState(released)!=='cached'||released.fingerprint!==fingerprint)throw badServer();
    const answer=validateNotes(await provider.open(released.sealed,binding),spec.mode,refs);
    return {requestId,fingerprint,answer,cached};
  }

  async function botStatus({actor}){
    const state=await call(actor,'botStatus',{model:bot.model});
    return {dailyLimit:state.dailyLimit,usedToday:state.usedToday,provider:{configured:bot.configured===true,
      webSearchConfigured:bot.webSearchConfigured===true,transcriptionConfigured:bot.transcriptionConfigured===true,
      ...(independentBot?{models:bot.models,defaultModelKey:bot.defaultModelKey,
        transcriptionVendor:bot.transcriptionConfigured?'google':null,imageConfigured:bot.imageConfigured===true,variantConfigured:bot.variantConfigured===true}:{}),
      lastSuccessAt:state.lastSuccessAt??null}};
  }
  async function botReply({body,actor}){
    const identity=context(actor),requestId=uuid(body.requestId),input=botInput(body);
    const hasImage=Object.hasOwn(body,'image');
    if(hasImage&&(!independentBot||!bot.imageConfigured||input.webSearch))throw bad();
    if(!bot.configured||input.webSearch&&!bot.webSearchConfigured){
      await botStatus({actor:identity});
      throw failure(bot.configured?'AI_WEB_SEARCH_NOT_CONFIGURED':'AI_NOT_CONFIGURED',503);
    }
    const target=independentBot?.select(body.modelKey);
    if(independentBot?!target:Object.hasOwn(body,'modelKey'))throw bad();
    const image=hasImage?botImage(body.image):null;
    const requestHash=await hash(image?['bot-image-v1',target.model,input,await hash(image.data)]:
      target?['bot-v2',target.model,input]:['bot-v1',input]);
    return botResult({identity,requestId,requestHash,mode:'bot',model:target?.model??bot.model,
      generate:()=>bot.reply(target?{...input,modelKey:target.key,...(image?{image}:{})}:input),
      validate:answer=>validateBotAnswer(answer,input.webSearch)});
  }
  async function botVariant({body,actor}){
    const identity=context(actor),requestId=uuid(body.requestId);
    if(Object.keys(body).some(key=>!['action','requestId','lang','message','image'].includes(key)))throw bad();
    const lang=choice(body.lang,langs),message=cleanExcerpt(short(body.message,1800));
    const image=botImage(body.image);
    if(!message)throw bad();
    if(!independentBot||bot.variantConfigured!==true){
      await botStatus({actor:identity});
      throw failure('AI_NOT_CONFIGURED',503);
    }
    const requestHash=await hash(['bot-variant-v1',bot.variantModel,lang,message,await hash(image.data)]);
    return botResult({identity,requestId,requestHash,mode:'bot-variant',model:bot.variantModel,
      generate:()=>bot.variant({image,message}),
      validate:answer=>{
        try{return botImage(answer,false);}
        catch{throw failure('AI_PROVIDER_OUTPUT',502);}
      }});
  }
  async function botTranscribe({body,actor}){
    const identity=context(actor),requestId=uuid(body.requestId),lang=choice(body.lang,langs);
    if(Object.keys(body).some(key=>!['action','requestId','lang','audio'].includes(key)))throw bad();
    if(!bot.transcriptionConfigured){
      await botStatus({actor:identity});
      throw failure('AI_TRANSCRIPTION_NOT_CONFIGURED',503);
    }
    const bytes=botAudio(body.audio);
    const audioHash=await hashBytes(bytes);
    const requestHash=await hash(independentBot?['bot-transcribe-v2',bot.transcribeModel,lang,audioHash]:['bot-transcribe-v1',lang,audioHash]);
    const result=await botResult({identity,requestId,requestHash,mode:'bot-transcribe',model:bot.transcribeModel,
      generate:()=>bot.transcribe({bytes,lang}),validate:validateBotTranscript});
    return {requestId,text:result.answer.text,cached:result.cached};
  }
  async function botResult({identity,requestId,requestHash,mode,model,generate,validate}){
    const spec={mode,contextHash:requestHash};
    const args={spec,requestId,requestHash,fingerprint:requestHash,selected:[1]};
    const binding=JSON.stringify([mode,1,identity.userId,identity.sessionId,requestId,requestHash]);
    const reservation=await call(identity,'reserve',{...args,model});
    const cached=receiptState(reservation)==='cached';
    if(!cached){
      const lease=uuid(reservation.lease);
      let sealed,usage;
      try{
        if(reservation.fingerprint!==requestHash)throw badServer();
        const generated=await generate();
        usage=generated.usage;
        sealed=await provider.seal(validate(generated.answer),binding);
      }catch(error){
        const code=settlementCodes.has(error?.code)?error.code:'AI_RESULT_UNAVAILABLE';
        await call(identity,'settle',{requestId,lease,code,...(error?.usage||usage||{})});
        throw failure(code,statusByCode[code]);
      }
      await call(identity,'settle',{requestId,lease,sealed,inputTokens:usage?.inputTokens??null,outputTokens:usage?.outputTokens??null});
    }
    // Release always rechecks the current session and both feature permissions after provider work.
    const released=await call(identity,'release',args);
    if(receiptState(released)!=='cached'||released.fingerprint!==requestHash)throw badServer();
    return {requestId,answer:validate(await provider.open(released.sealed,binding,mode==='bot-variant'?950000:24000)),cached};
  }

  function cadReady(){
    return cadProvider?.configured===true&&typeof companyWorkspace==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(companyWorkspace);
  }
  async function cadStatus({actor}){
    if(!cadReady())return {configured:false};
    await call(actor,'inspect',{spec:{mode:'cad',companyWorkspace,contextHash:'0'.repeat(64)}});
    return {configured:true};
  }
  async function cadAsk({body,actor}){
    if(!cadReady())throw failure('AI_NOT_CONFIGURED',503);
    if(Object.keys(body).some(k=>!['action','requestId','question','lang','context'].includes(k)))throw bad();
    const identity=context(actor),requestId=uuid(body.requestId),lang=choice(body.lang,langs);
    const question=cleanExcerpt(short(body.question,240)),drawing=checkedCadContext(body.context);
    const spec={mode:'cad',companyWorkspace,contextHash:await hash(drawing)};
    const {fingerprint}=await call(identity,'inspect',{spec});
    if(!digestRE.test(fingerprint))throw badServer();
    const requestHash=await hash(['cad-v1',spec,lang,question]),args={spec,requestId,requestHash,fingerprint,selected:[1]};
    const binding=JSON.stringify(['cad-v1',companyWorkspace,identity.userId,identity.sessionId,requestId,requestHash]);
    const reserved=await call(identity,'reserve',{...args,model:cadProvider.model});
    if(receiptState(reserved)==='reserved'){
      const lease=uuid(reserved.lease);
      let usage,sealed;
      try{
        const result=await cadProvider.explainCad({lang,question,context:drawing});
        usage=result.usage;sealed=await cadProvider.seal(result.answer,binding);
      }catch(error){
        const code=settlementCodes.has(error?.code)?error.code:'AI_RESULT_UNAVAILABLE';
        await call(identity,'settle',{requestId,lease,code,...(error?.usage||usage||{})});
        throw failure(code,statusByCode[code]);
      }
      await call(identity,'settle',{requestId,lease,sealed,...usage});
    }
    const released=await call(identity,'release',args);
    if(receiptState(released)!=='cached'||released.fingerprint!==fingerprint)throw badServer();
    const answer=await cadProvider.open(released.sealed,binding);
    if(typeof answer!=='string'||!answer.trim()||answer.length>1600)throw badServer();
    return {answer};
  }
  return {
    'cad.aiStatus':cadStatus,'cad.ask':cadAsk,
    'assistant.botStatus':botStatus,'assistant.botReply':botReply,'assistant.botTranscribe':botTranscribe,'assistant.botVariant':botVariant,
    'assistant.status':async({actor})=>{
      const state=await call(actor,'status',{model:provider.model});
      return {sources:state.sources,dailyLimit:state.dailyLimit,usedToday:state.usedToday,
        provider:{configured:provider.configured===true,lastSuccessAt:state.lastSuccessAt??null}};
    },
    'assistant.rooms':async({actor})=>{
      const {rooms}=await call(actor,'rooms');
      if(!Array.isArray(rooms)||rooms.length>250)throw badServer();
      return {rooms:rooms.map(room=>({id:uuid(room.id),kind:choice(room.kind,['team','group','direct']),name:cleanExcerpt(str(room.name,100))}))};
    },
    'assistant.inspect':async({actor,body})=>{
      const spec=assistantSpec(body);
      return packet(await call(actor,'inspect',{spec}),spec.mode);
    },
    'assistant.generate':generate
  };
}
