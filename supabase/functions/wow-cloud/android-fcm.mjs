import {isFounderNotice} from './founder-contact-push.mjs';

const project='mark-robot-39899';
const sendUrl='https://fcm.googleapis.com/v1/projects/'+project+'/messages:send';
const tokenUrl='https://oauth2.googleapis.com/token';
const scope='https://www.googleapis.com/auth/firebase.messaging';
const text=new TextEncoder();
function base64url(bytes){
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
}
const jwtPart=value=>base64url(text.encode(JSON.stringify(value)));
const outcome=(status,errorCode,httpStatus=null)=>({status,errorCode,httpStatus});

export function isManagementNotice(kind){
  return ['founder.message','test','proforma','payment','expense','receipt',
    'device.request','workflow.task','workflow.notice'].includes(kind);
}

// Live delivery and authenticated recovery must seal the same fields and use
// the same binding/event as associated data. This helper performs no delivery.
export async function androidMessageData({payload,previewKey,details={},expiry}){
  const call=['call','call.cancel'].includes(payload.kind);
  const data={eventId:payload.eventId,bindingId:payload.bindingId,kind:call?payload.kind:'notice',expiresAtMs:String(expiry)};
  if(payload.kind==='call' && ['audio','video'].includes(details.mediaKind)) data.activity=details.mediaKind;
  if(payload.kind==='call.missed') data.activity='missed';
  if(payload.kind==='chat') data.activity=details.mentioned===true?'mention':'chat';
  if(isFounderNotice(payload.kind)){
    data.activity=payload.kind;
    data.contactId=payload.params.contactId;
    if(payload.kind!=='founder.message')data.mediaKind=payload.params.mediaKind;
  }
  if(previewKey && payload.kind!=='call.cancel'){
    const clean=(value,limit)=>Array.from(String(value||'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,limit).join('');
    const title=clean(payload.kind==='chat' && details.previewSender || payload.title,78);
    const body=clean(payload.kind==='chat' && details.previewText || payload.body,180);
    const raw=Uint8Array.from(atob(previewKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const additionalData=text.encode(data.bindingId+'\n'+data.eventId);
    const contents=[title,body];
    if(isFounderNotice(payload.kind))contents.push({activity:data.activity,contactId:data.contactId,
      ...(data.mediaKind?{mediaKind:data.mediaKind}:{}),expiresAtMs:data.expiresAtMs});
    if(payload.kind==='device.request')contents.push({activity:'device.request'});
    if(payload.kind==='chat' && details.roomId && details.messageId)
      contents.push({roomId:details.roomId,messageId:details.messageId});
    if(payload.kind==='call.missed' && details.originalCaller && details.roomId)
      contents.push({roomId:details.roomId,peerId:details.originalCaller});
    const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,text.encode(JSON.stringify(contents)));
    data.preview=base64url(iv)+'.'+base64url(new Uint8Array(sealed));
  }
  if(call){data.callId=payload.params.callId;data.roomId=payload.params.roomId;}
  return data;
}

// A private server credential is only used with Google's fixed OAuth and FCM
// origins. Do not send label text, account names, chat bodies or money values.
export function createAndroidFcm({serviceAccount,fetch:fetcher=globalThis.fetch,now=Date.now}={}){
  let account=null;
  try{account=JSON.parse(serviceAccount||'null');}catch{}
  const configured=account?.project_id===project&&typeof account.client_email==='string'&&
    /^[a-z0-9._-]+@mark-robot-39899\.iam\.gserviceaccount\.com$/.test(account.client_email)&&
    typeof account.private_key==='string'&&account.private_key.includes('-----BEGIN PRIVATE KEY-----');
  let access=null,expires=0,signingKey=null,pending=null;
  async function authorize(){
    if(access&&now()+60000<expires)return access;
    if(pending)return pending;
    pending=(async()=>{
      if(!signingKey){
        const raw=account.private_key.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').replace(/\s/g,'');
        signingKey=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),
          {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
      }
      const iat=Math.floor(now()/1000);
      const parts=jwtPart({alg:'RS256',typ:'JWT'})+'.'+jwtPart({iss:account.client_email,scope,aud:tokenUrl,iat,exp:iat+3600});
      const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signingKey,text.encode(parts));
      const response=await fetcher(tokenUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:parts+'.'+base64url(new Uint8Array(signature))})});
      if(!response.ok){await response.body?.cancel();throw Error('FCM_AUTH_UNAVAILABLE');}
      const result=await response.json();
      if(typeof result.access_token!=='string'||!result.access_token||result.token_type?.toLowerCase()!=='bearer'||
         !Number.isFinite(result.expires_in)||result.expires_in<=0)throw Error('FCM_AUTH_UNAVAILABLE');
      access=result.access_token;expires=now()+Math.min(result.expires_in,3600)*1000;return access;
    })().finally(()=>{pending=null;});
    return pending;
  }
  async function send({token,payload,beforeSend,previewKey,details={}}){
    if(!configured)return outcome('retry','FCM_NOT_CONFIGURED');
    // The prefix is local routing metadata. Only a raw registration token reaches FCM.
    const chatOnly=token.startsWith('wowchat:');
    const management=token.startsWith('wowmanagement:');
    if(isFounderNotice(payload.kind)&&(!management||!previewKey||payload.route!=='founder-contact'||
        !payload.bindingId||!payload.params?.contactId||payload.params.workspaceId))
      return outcome('cancelled','PRIVATE_CONTACT_UNAVAILABLE');
    const prefix=chatOnly?'wowchat:':management?'wowmanagement:':'';
    if(prefix){
      if(token.length>2048)return outcome('failed','INVALID_SUBSCRIPTION');
      token=token.slice(prefix.length);
      if(!/^[A-Za-z0-9_:-]{32,2048}$/.test(token)||/^(?:wowchat|wowmanagement):/.test(token))
        return outcome('failed','INVALID_SUBSCRIPTION');
      if(chatOnly&&!['chat','call','call.cancel','call.missed','test','device.request'].includes(payload.kind))return outcome('cancelled','OUTSIDE_CHAT');
      if(management&&!isManagementNotice(payload.kind)&&!isFounderNotice(payload.kind))
        return outcome('cancelled','OUTSIDE_MANAGEMENT');
    }
    // Only a live worker-device queue event can target this generic encrypted shortcut.
    if(payload.kind==='device.request' && (payload.route!=='worker-devices'||!previewKey))
      return outcome('cancelled','DEVICE_PREVIEW_UNAVAILABLE');
    const packageName=management?'tr.com.wowfurniture.wowmanagement':
      chatOnly?'tr.com.wowfurniture.wowchat':'tr.com.wowfurniture.markrobot';
    const expiry=Date.parse(payload.validUntil);
    if(!Number.isFinite(expiry)||expiry<=now())return outcome('cancelled','NOTICE_EXPIRED');
    let bearer;
    try{bearer=await authorize();}catch{return outcome('retry','FCM_AUTH_UNAVAILABLE');}
    if(!await beforeSend())return outcome('cancelled','SUBSCRIPTION_REVOKED');
    const ttl=Math.min(86400,Math.floor((expiry-now())/1000));
    if(ttl<=0)return outcome('cancelled','NOTICE_EXPIRED');
    const data=await androidMessageData({payload,previewKey,details,expiry});
    try{
      const response=await fetcher(sendUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},
        body:JSON.stringify({message:{token,data,android:{priority:'HIGH',ttl:ttl+'s',restricted_package_name:packageName}}})});
      const result=await response.json().catch(()=>null);
      if(response.ok&&typeof result?.name==='string'&&result.name.startsWith('projects/'+project+'/messages/'))return outcome('sent',null,response.status);
      const fcmError=result?.error?.details?.find?.(detail=>detail?.['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError')?.errorCode;
      if(fcmError==='UNREGISTERED')return outcome('dead','ENDPOINT_GONE',response.status);
      if(response.status===401&&access===bearer){access=null;expires=0;}
      const http=response.status;
      if(http===429||http>=500||[401,403,404,408].includes(http)){
        const raw=response.headers.get('retry-after');
        const seconds=raw&&/^\d+$/.test(raw)?Number(raw):raw?Math.ceil((Date.parse(raw)-now())/1000):NaN;
        return {...outcome('retry',http===429?'PROVIDER_RATE_LIMITED':'FCM_UNAVAILABLE',http),
          retryAfter:Number.isFinite(seconds)?Math.min(3600,Math.max(60,seconds)):http===429?60:null};
      }
      return outcome('failed','FCM_REJECTED',http);
    }catch{return outcome('retry','FCM_NETWORK_UNAVAILABLE');}
  }
  return {configured,send};
}
