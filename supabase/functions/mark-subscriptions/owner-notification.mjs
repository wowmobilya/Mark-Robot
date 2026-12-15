// Pre-login replies have no account session. Send only a wake-up for the
// tracked installation. The app reads the decision again via subscription.reply.
const project='mark-robot-39899';
const oauth='https://oauth2.googleapis.com/token';
const sendUrl='https://fcm.googleapis.com/v1/projects/'+project+'/messages:send';
const scope='https://www.googleapis.com/auth/firebase.messaging';
const packageName='tr.com.wowfurniture.wowmanagement';
const encoder=new TextEncoder();
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const jwtPart=value=>base64url(encoder.encode(JSON.stringify(value)));
const outcome=(status,errorCode,httpStatus=null)=>({status,errorCode,httpStatus});

function serviceAccount(env){
  try{
    const value=JSON.parse(env('WOW_FCM_SERVICE_ACCOUNT_JSON'));
    if(value?.project_id===project&&typeof value.client_email==='string'&&
       /^[a-z0-9._-]{1,100}@mark-robot-39899\.iam\.gserviceaccount\.com$/.test(value.client_email)&&
       typeof value.private_key==='string'&&value.private_key.length<=16384&&
       /^-----BEGIN PRIVATE KEY-----\s+[a-zA-Z0-9+/=\s]+-----END PRIVATE KEY-----\s*$/.test(value.private_key))
      return value;
  }catch{}
  return null;
}

// Consume a bounded body inside the same deadline as the HTTP request.
async function json(response){
  if(!response.body)return null;
  const reader=response.body.getReader(),bytes=new Uint8Array(16384);
  try{
    let length=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length>bytes.length-length){void reader.cancel().catch(()=>{});return null;}
      bytes.set(value,length);length+=value.length;
    }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  }catch{return null;}
  finally{reader.releaseLock();}
}

async function authorize(account,post){
  const raw=account.private_key.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').replace(/\s/g,'');
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),
    {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  if(key.algorithm.modulusLength<2048)return null;
  const iat=Math.floor(Date.now()/1000);
  const parts=jwtPart({alg:'RS256',typ:'JWT'})+'.'+jwtPart({iss:account.client_email,scope,aud:oauth,iat,exp:iat+3600});
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(parts));
  const body=new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion:parts+'.'+base64url(new Uint8Array(signature))});
  const response=await post(oauth,{body});
  const reply=await json(response);
  if(!response.ok||response.redirected||typeof reply?.access_token!=='string'||
     !/^[a-zA-Z0-9._~+/-]{1,8192}=*$/.test(reply.access_token)||reply.token_type?.toLowerCase()!=='bearer'||
     !Number.isFinite(reply.expires_in)||reply.expires_in<=0)return null;
  return reply.access_token;
}

function classify(response,reply){
  const code=response.status;
  if(response.ok||response.redirected){
    if(!response.redirected&&typeof reply?.name==='string'&&/^projects\/mark-robot-39899\/messages\/[^/\s]+$/.test(reply.name))
      return outcome('sent',null,code);
    return outcome('failed','FCM_DELIVERY_UNCONFIRMED',code);
  }
  const errors=reply?.error?.details;
  if(code===404&&Array.isArray(errors)&&errors.some(detail=>
    detail?.['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError'&&detail.errorCode==='UNREGISTERED'))
    return outcome('dead','ENDPOINT_GONE',code);
  if(code===429||code>=500){
    const raw=response.headers.get('retry-after');
    const seconds=raw&&/^\d+$/.test(raw)?Number(raw):raw?Math.ceil((Date.parse(raw)-Date.now())/1000):NaN;
    return {...outcome('retry',code===429?'PROVIDER_RATE_LIMITED':'FCM_UNAVAILABLE',code),
      retryAfter:Number.isFinite(seconds)?Math.max(60,seconds):60};
  }
  return outcome('failed','FCM_REJECTED',code);
}

// A successful response means FCM accepted the data message. No invitation,
// reply proof or customer profile may be carried by the notification.
export async function sendOwnerReply({env,fetch:fetcher=globalThis.fetch,token,requestId,tag,state,expiresAtMs}={}){
  if(typeof token!=='string'||!/^[A-Za-z0-9_:-]{32,2048}$/.test(token)||/^(?:wowchat|wowmanagement):/.test(token)||
    typeof requestId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestId)||
    typeof tag!=='string'||!/^[0-9a-f]{64}$/.test(tag)||!['approved','rejected','invitation'].includes(state))
    return outcome('failed','INVALID_SUBSCRIPTION');
  const expiry=typeof expiresAtMs==='string'&&/^\d{13}$/.test(expiresAtMs)?Number(expiresAtMs):expiresAtMs;
  const now=Date.now();
  if(!Number.isSafeInteger(expiry)||expiry>now+3600000)return outcome('failed','INVALID_EXPIRY');
  if(expiry-now<1000)return outcome('cancelled','NOTICE_EXPIRED');
  const account=serviceAccount(env);
  if(!account)return outcome('retry','FCM_NOT_CONFIGURED');
  const controller=new AbortController();
  let timer,dispatched=false;
  const timeout=new Promise((_,reject)=>{
    timer=setTimeout(()=>{controller.abort();reject(Error('TIMEOUT'));},Math.min(6000,expiry-now));
  });
  function post(url,options){
    controller.signal.throwIfAborted();
    return fetcher(url,{...options,method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal});
  }
  async function deliver(){
    const bearer=await authorize(account,post);
    if(!bearer)return outcome('retry','FCM_AUTH_UNAVAILABLE');
    const ttl=Math.floor((expiry-Date.now())/1000);
    if(ttl<1)return outcome('cancelled','NOTICE_EXPIRED');
    const data={kind:'owner-reply',requestId,tag,state,expiresAtMs:String(expiry)};
    const android={priority:'HIGH',ttl:Math.min(ttl,3600)+'s',restricted_package_name:packageName};
    dispatched=true;
    const response=await post(sendUrl,{headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},
      body:JSON.stringify({message:{token,data,android}})});
    return classify(response,await json(response));
  }
  try{return await Promise.race([deliver(),timeout]);}
  catch{
    // A transport failure after dispatch is not permission to send again.
    return dispatched?outcome('failed','FCM_DELIVERY_UNCONFIRMED'):outcome('retry','FCM_AUTH_UNAVAILABLE');
  }finally{clearTimeout(timer);}
}
