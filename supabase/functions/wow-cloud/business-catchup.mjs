import {cleanPushText,formatPushPayload} from './push-events.mjs';

const defaults=['https://markrobot.wowfurniture.com.tr','https://galeri.wowfurniture.com.tr'];
const apps=new Map([['app.accounting.catchup','accounting'],['app.showroom.catchup','showroom']]);
const allowed={
  accounting:new Set(['proforma','payment','expense','receipt','catalog.product','catalog.customer','workflow.task','workflow.notice']),
  showroom:new Set(['proforma','payment','order.created','order.updated','stock.updated'])
};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const cursor=value=>value===''||(typeof value==='string'&&/^\d{16}:/.test(value)&&uuid.test(value.slice(17)));

// Validate the original bearer with Auth before using any of its claims.
// The RPC accepts only the service identity and receives no client-provided IDs.
export function businessRemote({url,apikey,serviceKey,origins=defaults,fetcher=fetch}){
  const endpoint=new URL('/rest/v1/rpc/wow_business_catchup',url);
  const auth=new URL('/auth/v1/user',endpoint);
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password)throw Error('Invalid project URL');
  return {
    origins,
    async businessCatchup({app,after,language,authorization,history}){
      if(!apikey||apikey.startsWith('sb_secret_')||!serviceKey||serviceKey===apikey)throw Error('Missing configuration');
      const token=authorization.slice(7);
      if(!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/.test(token))return null;
      const signal=AbortSignal.timeout(9000);
      const check=await fetcher(auth,{method:'GET',redirect:'error',signal,headers:{apikey,authorization}});
      if(!check.ok){
        await check.body?.cancel();
        if([400,401,403].includes(check.status))return null;
        throw Error('Unavailable');
      }
      const user=await check.json();
      let claims;
      try{
        const part=token.split('.')[1].replaceAll('-','+').replaceAll('_','/');
        claims=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(part),c=>c.charCodeAt(0))));
      }catch{return null;}
      if(!user||user.is_anonymous||!claims||claims.role!=='authenticated'||claims.is_anonymous||
         user.id!==claims.sub||!uuid.test(user.id)||!uuid.test(claims.session_id)||
         !Number.isSafeInteger(claims.exp)||claims.exp*1000<=Date.now())return null;
      const response=await fetcher(endpoint,{
        method:'POST',redirect:'error',signal,
        headers:{apikey:serviceKey,'Content-Type':'application/json',
          ...(serviceKey.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+serviceKey})},
        body:JSON.stringify({p_app:app,p_after:after,p_language:language,
          p_session:{role:'authenticated',sub:user.id,session_id:claims.session_id,exp:claims.exp,...(history===true?{history:true}:{})}})
      });
      if(!response.ok){
        await response.body?.cancel();
        throw Error('Unavailable');
      }
      return response.json();
    }
  };
}

async function readBody(request){
  const bytes=new Uint8Array(2048);
  if(!request.body||Number(request.headers.get('content-length'))>bytes.length)return null;
  const reader=request.body.getReader();
  let offset=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(offset+value.length>bytes.length){await reader.cancel();return null;}
    bytes.set(value,offset);
    offset+=value.length;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)));
}

export async function businessCatchup(request,remote){
  const origin=request.headers.get('origin');
  const headers={'cache-control':'no-store','vary':'Origin'};
  const fail=(status,code)=>Response.json({ok:false,error:{code}},{status,headers});
  if(origin!==null){
    if(!origin.startsWith('https://')||!(remote.origins??defaults).includes(origin))return fail(403,'RECOVERY_DENIED');
    headers['access-control-allow-origin']=origin;
  }
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{
    ...headers,'access-control-allow-methods':'POST, OPTIONS',
    'access-control-allow-headers':'authorization, apikey, content-type, x-client-info','access-control-max-age':'600'
  }});
  if(request.method!=='POST')return fail(405,'METHOD_NOT_ALLOWED');
  const authorization=request.headers.get('authorization');
  if(!request.headers.get('apikey')||!/^Bearer [A-Za-z0-9._-]{1,16384}$/i.test(authorization??''))return fail(403,'RECOVERY_DENIED');
  if(new URL(request.url).search||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))return fail(400,'INVALID_REQUEST');
  const body=await readBody(request).catch(()=>null);
  const app=apps.get(body?.action);
  if(!app||!cursor(body.after)||!['ar','tr','en','fr','ru'].includes(body.language)||
      (body.history!==undefined&&body.history!==true)||
      Object.keys(body).some(key=>!['action','after','language','history'].includes(key)))return fail(400,'INVALID_REQUEST');

  try{
    const {after,language,history}=body;
    const page=await remote.businessCatchup({app,after,language,authorization,history});
    if(page===null)return fail(403,'RECOVERY_DENIED');
    if(!cursor(page.next)||typeof page.more!=='boolean'||!Array.isArray(page.items)||page.items.length>32||
       page.next<after||(page.next===after&&(page.more||page.items.length)))return fail(503,'RECOVERY_UNAVAILABLE');
    const seen=new Set(),items=[];
    for(const {event,recipient} of page.items){
      if(!allowed[app].has(event.kind)||typeof event.id!=='string'||!uuid.test(event.id)||
         !event.details||typeof event.details!=='object'||Array.isArray(event.details)||
         recipient.deviceId!=='business-'+app||recipient.language!==language||
         typeof recipient.validUntil!=='string'||!Number.isFinite(Date.parse(recipient.validUntil)))return fail(503,'RECOVERY_UNAVAILABLE');
      if(seen.has(event.id)||Date.parse(recipient.validUntil)<=Date.now())continue;
      const payload=formatPushPayload(event,recipient);
      const expiresAtMs=Date.parse(payload.validUntil);
      const title=cleanPushText(payload.title,120),text=cleanPushText(payload.body,450);
      if(!title||!text||!Number.isFinite(expiresAtMs))return fail(503,'RECOVERY_UNAVAILABLE');
      if(expiresAtMs<=Date.now())continue;
      seen.add(event.id);
      items.push({eventId:event.id,title,body:text,expiresAtMs});
    }
    return Response.json({ok:true,next:page.next,more:page.more,items},{headers});
  }catch{
    // A transient failure must not invalidate the app login or advance its cursor.
    return fail(503,'RECOVERY_UNAVAILABLE');
  }
}
