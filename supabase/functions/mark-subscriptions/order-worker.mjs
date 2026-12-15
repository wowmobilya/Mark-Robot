import {orderMessage} from './order-template.mjs';

// One immutable order, one verified recipient. A ticket grants only one operation
// on the corresponding queued job, never access to the settings or other tenants.
const origin='https://api.resend.com';
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const answer=status=>new Response(null,{status,headers:{'cache-control':'no-store'}});
async function json(response,max){
 if(!response.ok||!response.body||Number(response.headers.get('content-length')||0)>max||
   !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))throw Error('unavailable');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,s='';
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   if((size+=value.byteLength)>max)throw Error('size');
   s+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(s+decoder.decode());
 }finally{reader.cancel().catch(()=>{});}
}
function withinBudget(usage){
 return usage?.object==='usage'&&['daily','monthly'].every(key=>{
  const q=usage.emails?.[key];
  return Number.isSafeInteger(q?.used)&&q.used>=0&&Number.isSafeInteger(q.limit)&&
   q.used+10<q.limit&&Date.parse(q.resets_at)>Date.now()+30000;
 });
}
export async function handleOrder(request,{apiKey,call,send=fetch}){
 const ticket=request.headers.get('x-wow-order-ticket')||'';
 if(request.method!=='POST'||request.headers.has('origin')||new URL(request.url).search||!uuid.test(ticket))return answer(403);
 const rpc=(action,data={})=>call('/rest/v1/rpc/wow_order_mail_worker',{p_ticket:ticket,p_action:action,p_data:data});
 const provider=(path,options={})=>send(origin+path,{method:options.body?'POST':'GET',credentials:'omit',
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4400),body:options.body,
  headers:{Authorization:'Bearer '+apiKey,Accept:'application/json',...options.headers}});
 try{
  const claim=await rpc('claim');
  if(claim?.action==='poll'&&uuid.test(claim.providerId)){
   let state='accepted';
   try{
    const observed=apiKey&&await json(await provider('/emails/'+claim.providerId),196608);
    if(observed?.id===claim.providerId){
     if(['delivered','opened','clicked'].includes(observed.last_event))state='delivered';
     if(['bounced','suppressed','failed','complained'].includes(observed.last_event))state='failed';
    }
   }catch{/* Leave accepted unless delivery is confirmed by the provider. */}
   return answer((await rpc('poll',{state}))?.ok?204:409);
  }
  if(claim?.action!=='send')return answer(403);
  let allowed=false;
  try{allowed=!!apiKey&&withinBudget(await json(await provider('/usage'),32768));}catch{/* No paid fallback. */}
  if(!allowed){await rpc('defer');return answer(503);}
  const job=await rpc('prepare');
  if(!job?.id)return answer(204);
  if(!uuid.test(job.id)||typeof job.to!=='string'||job.to.length>254||!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(job.to)){
   await rpc('finish',{state:'failed'});return answer(422);
  }
  const message=orderMessage(job);
  let outcome={state:'uncertain'};
  try{
   const result=await provider('/emails',{headers:{'Content-Type':'application/json','Idempotency-Key':'wow-order/'+job.id},
    body:JSON.stringify({from:'WOW Furniture <info@wowfurniture.com.tr>',to:[job.to],...message})});
   if([400,401,403,404,422,429].includes(result.status))outcome={state:'failed'};
   else{
    const data=await json(result,4096);
    if(uuid.test(data?.id))outcome={state:'accepted',providerId:data.id};
   }
  }catch{/* Never repeat an ambiguous POST. */}
  const recorded=await rpc('finish',outcome);
  return answer(recorded?.ok&&outcome.state==='accepted'?204:503);
 }catch{return answer(503);}
}
