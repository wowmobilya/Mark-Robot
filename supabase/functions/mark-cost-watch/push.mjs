import {normalizeSubscription} from '../wow-cloud/push-security.mjs';

// One bounded delivery per opted-in binding. Never use a request URL, text,
// recipient or VAPID identity supplied by a browser or a billing provider.
export async function sendCostPush({ticket,z,rpc,fetchImpl=fetch,generateRequestDetails}){
 const prepared=await rpc('prepare',ticket,{});
 if(!prepared?.accepted||!prepared.devices?.length)return;
 const info=z.object({
  vapid:z.object({subject:z.literal('https://markrobot.wowfurniture.com.tr'),
   publicKey:z.string().regex(/^[A-Za-z0-9_-]{87}$/),privateKey:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}),
  devices:z.array(z.object({binding:z.uuid(),language:z.enum(['ar','en','fr','tr','ru']),
    until:z.iso.datetime({offset:true}).nullable(),subscription:z.object({endpoint:z.string().max(4096),
      keys:z.object({p256dh:z.string().length(87),auth:z.string().length(22)})})})).min(1).max(4)
 }).parse(prepared);
 const sign=generateRequestDetails||(await import('npm:web-push@4.0.0')).generateRequestDetails;
 const jobs=await Promise.all(info.devices.map(async d=>{
  try{
   const subscription=await normalizeSubscription(d.subscription);
   const deadline=Math.min(d.until?Date.parse(d.until):Infinity,Date.now()+3600000);
   if(!(deadline>Date.now()+1000))return null;
   const body=JSON.stringify({kind:'billing.alert',route:'settings',language:d.language,validUntil:new Date(deadline).toISOString()});
   // Only a new, visible cost warning gets a push. Normal urgency may wait for
   // Android to leave Doze, past the warning window. Never use this for polling.
   const request=sign(subscription,body,{vapidDetails:info.vapid,contentEncoding:'aes128gcm',TTL:3600,
    urgency:'high',topic:'mark-billing'});
   if(request.method!=='POST'||request.endpoint!==subscription.endpoint||!request.body||request.body.byteLength>4096)return null;
   return {request,deadline};
  }catch{return null;}
 }));
 const approval=await rpc('recheck',ticket,{});
 if(!approval?.accepted||!Array.isArray(approval.allowed)||!approval.allowed.length)return;
 const outcomes=await Promise.all(info.devices.map(async({binding},i)=>{
  if(!approval.allowed.includes(binding))return null;
  const job=jobs[i];if(!job)return {binding,state:'unavailable'};
  const ttl=Math.floor((job.deadline-Date.now())/1000);
  if(ttl<=0)return {binding,state:'expired'};
  const {endpoint,headers,body}=job.request;
  try{
   const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
     headers:{...headers,TTL:String(ttl)},body:new Uint8Array(body),signal:AbortSignal.timeout(2500)});
   response.body?.cancel().catch(()=>{});
   return {binding,state:response.ok?'accepted':[404,410].includes(response.status)?'expired':'rejected'};
  }catch{return {binding,state:'unknown'};}
 }));
 await rpc('finish',ticket,{outcomes:outcomes.filter(Boolean)});
}
