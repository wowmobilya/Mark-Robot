import {androidMessageData,isManagementNotice} from './android-fcm.mjs';
import {formatDelivery,isFounderNotice} from './founder-contact-push.mjs';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const cursor=value=>typeof value==='string'&&/^(?:0|[1-9]\d{0,18})$/.test(value)&&BigInt(value)<=9223372036854775807n;
const headers={'Cache-Control':'no-store'};
const failure=status=>new Response(null,{status,headers});

// Deno can expose an empty stream on a bodyless POST even if a gateway
// removed Content-Length. Only read the first chunk and bound that wait.
async function emptyBody(body){
  if(!body)return true;
  const reader=body.getReader();
  let timer;
  try{
    const {done}=await Promise.race([
      reader.read(),new Promise(resolve=>{timer=setTimeout(()=>resolve({done:false}),1000);})
    ]);
    if(!done)void reader.cancel().catch(()=>{});
    return done;
  }finally{clearTimeout(timer);}
}

export function managementCatchup(request,remote){
  return nativeCatchup(request,(...args)=>remote.managementCatchup(...args),isManagementNotice);
}

// Each endpoint selects its own RPC and event policy. The request cannot
// switch applications. Never return the RPC result or log its contents.
export async function nativeCatchup(request,readPage,allowedKind){
  const h=request.headers,binding=h.get('X-Mark-Binding'),after=h.get('X-Mark-After');
  const time=h.get('X-Mark-Time'),proof=h.get('X-Mark-Proof');
  if(request.method!=='POST'||h.has('origin')||new URL(request.url).search||
     (h.has('content-length')&&h.get('content-length')!=='0')||
     !uuid.test(binding)||!cursor(after)||!/^\d{10}$/.test(time)||!/^[0-9a-f]{64}$/.test(proof))
    return failure(400);
  if(Math.abs(Math.floor(Date.now()/1000)-Number(time))>300)return failure(403);
  try{
    if(!await emptyBody(request.body))return failure(400);
    const page=await readPage(binding,after,time,proof);
    if(page===null)return failure(403);
    // A canonical 16-byte base64url key has only two data bits in the final character.
    if(!cursor(page.next)||typeof page.more!=='boolean'||!Array.isArray(page.items)||page.items.length>32||
       BigInt(page.next)<BigInt(after)||(page.next===after&&(page.more||page.items.length))||
       typeof page.previewKey!=='string'||!/^[A-Za-z0-9_-]{21}[AQgw]$/.test(page.previewKey))
      return failure(503);
    const seen=new Set(),items=[];
    for(const {event,recipient} of page.items){
      if(recipient.bindingId!==binding||typeof event.id!=='string'||!uuid.test(event.id)||
         !allowedKind(event.kind)||typeof recipient.validUntil!=='string'||
         !Number.isFinite(Date.parse(recipient.validUntil)))return failure(503);
      if(!event.details||typeof event.details!=='object'||Array.isArray(event.details))return failure(503);
      if(seen.has(event.id)||Date.parse(recipient.validUntil)<=Date.now()||
         (event.kind==='device.request'&&Date.parse(event.details.expiresAt)<=Date.now()))continue;
      const payload=formatDelivery(event,recipient);
      if(isFounderNotice(event.kind)&&payload.bindingId!==binding)return failure(503);
      const expiry=Date.parse(payload.validUntil);
      if(!Number.isFinite(expiry))return failure(503);
      if(expiry<=Date.now())continue;
      const data=await androidMessageData({payload,details:event.details,previewKey:page.previewKey,expiry});
      if(data.kind!=='notice'||!data.preview)return failure(503);
      seen.add(event.id);
      items.push(data);
    }
    return Response.json({next:page.next,more:page.more,items},{headers});
  }catch{
    // Do not advance the device cursor on partial data or encryption failures.
    return failure(503);
  }
}
