import {bool,context,demand,integer,short,uuid} from './files.mjs';

// This endpoint is deliberately independent of chat messages and offline jobs.
// The caller may identify an invoice and a line, never a tenant, price or path.
const fields={
  settings:[],configure:['revision','grants'],list:['query','offset','cursor'],detail:['invoiceId'],
  set:['invoiceId','key','revision','ready'],photo:['invoiceId','key','mediaVersion']
};
const check=(v,names)=>demand(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>names.includes(k)));
function input(op,actor,b){
  check(b,['action',...fields[op]]);
  const data=context(actor);
  const invoiceId=id=>{
    demand(Number.isSafeInteger(id)||(typeof id==='string'&&short(id,180)===id));
    return id;
  };
  if(fields[op].includes('invoiceId'))data.invoiceId=invoiceId(b.invoiceId);
  if(fields[op].includes('key')){
    demand(typeof b.key==='string'&&/^[0-9a-f]{64}$/.test(b.key));data.key=b.key;
  }
  if(op==='photo'&&Object.hasOwn(b,'mediaVersion')){
    demand(typeof b.mediaVersion==='string'&&/^[0-9a-f]{64}$/.test(b.mediaVersion));
    data.mediaVersion=b.mediaVersion;
  }
  if(fields[op].includes('revision'))data.revision=integer(b.revision,0,2147483647);
  if(op==='set')data.ready=integer(b.ready,0,2147483647);
  if(op==='list'){
    data.query=short(b.query??'',100,true);data.offset=integer(b.offset??0,0,100000);
    if(Object.hasOwn(b,'cursor')){
      check(b.cursor,['due','id']);
      const {due,id}=b.cursor;
      demand(typeof due==='string'&&/^(?:\d{4}-\d\d-\d\d)?$/.test(due));
      data.cursor={due,id:invoiceId(id)};
    }
  }
  if(op==='configure'){
    demand(Array.isArray(b.grants)&&b.grants.length<=500);
    data.grants=b.grants.map(g=>{
      check(g,['id','edit','prices']);return {id:uuid(g.id),edit:bool(g.edit),prices:bool(g.prices)};
    });
    demand(new Set(data.grants.map(g=>g.id)).size===data.grants.length);
  }
  return data;
}

async function photo(result,storage){
  const {image,storagePath,workspaceId,size,contentType}=result||{};
  if(typeof image==='string'){
    demand(image.length<=11200000&&/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(image),'INVALID_MEDIA');
    return {image};
  }
  demand(typeof storagePath==='string'&&storage.ownsWorkspaceObject(workspaceId,storagePath)&&
    /^[0-9a-f-]{36}\/[a-f0-9]{64}\/[a-f0-9]{64}\.(?:png|jpe?g|webp|gif|avif)$/.test(storagePath)&&
    /^image\/(?:jpeg|png|webp|gif|avif)$/.test(contentType)&&Number.isSafeInteger(size)&&size>0&&size<=8388608,'INVALID_MEDIA');
  return {url:await storage.sign(storagePath,60),contentType,size};
}
export function createChatProformaActions({moduleRpc,storage}){
  return Object.fromEntries(Object.keys(fields).map(op=>['chat.proforma.'+op,async({actor,body})=>{
    const data=input(op,actor,body);
    const result=await moduleRpc('wow_chat_proforma_service',op,data);
    return op==='photo'?photo(result,storage):result;
  }]));
}
