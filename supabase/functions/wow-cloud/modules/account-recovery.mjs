import {failure,normalizeUsername,sha256,updatePasswordWithReceipt} from '../core.mjs';
import {normalizeCustomerEmail} from './customer-auth.mjs';
import {renderRecoveryMail} from './recovery-mail.mjs';

const utf8=new TextEncoder(), uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
function requireInput(value,code='INVALID_REQUEST'){if(!value)throw failure(code,422);}
function digits(){
 const source=new Uint32Array(1);
 do{crypto.getRandomValues(source);}while(source[0]>=4294000000);
 return String(source[0]%1000000).padStart(6,'0');
}
// A fresh password login can enroll without re-entering the password. No receipt
// is issued on refresh, offline restore, device pairing or a customer link.
export function createAccountRecovery({recoveryStep:step,auth,rpc,completePasswordReset,origins=[],apiKey,otpKey,enabled=false,
 fetcher=fetch,background,now=Date.now}){
 const configured=enabled===true&&!!apiKey&&typeof otpKey==='string'&&otpKey.length>=32&&typeof step==='function';
 const key=configured?crypto.subtle.importKey('raw',utf8.encode(otpKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']):null;
 const sign=async value=>hex(await crypto.subtle.sign('HMAC',await key,utf8.encode(value)));
 const issue=async actor=>{
  if(!configured)return null;
  const at=now();
  return at+'.'+await sign(['login',actor.userId,actor.sessionId,at].join('|'));
 };
 async function fresh(actor,value){
  if(typeof value!=='string'||!/^\d{13}\.[a-f0-9]{64}$/.test(value))return false;
  const [at,signature]=value.split('.');
  if(+at>now()||now()-Number(at)>600000)return false;
  return crypto.subtle.verify('HMAC',await key,Uint8Array.from(signature.match(/../g),v=>parseInt(v,16)),
    utf8.encode(['login',actor.userId,actor.sessionId,at].join('|')));
 }
 const ready=request=>{
  if(!configured)throw failure('RECOVERY_UNAVAILABLE',503);
  if(!origins.includes(request.headers.get('origin')))throw failure('ORIGIN_DENIED',403);
 };
 async function checkPassword(actor,body,info){
  if(await fresh(actor,body.loginReceipt))return;
  requireInput(typeof body.currentPassword==='string'&&body.currentPassword.length>0&&body.currentPassword.length<=512,'REAUTH_REQUIRED');
  const login=await rpc('auth.resolve',{workspaceId:info.workspaceId,username:info.username});
  requireInput(login.userId===actor.userId&&login.email,'REAUTH_REQUIRED');
  let session;
  try{
   session=await auth.signIn(login.email,body.currentPassword);
   requireInput(session?.user?.id===actor.userId,'REAUTH_REQUIRED');
   await rpc('auth.succeeded',{userId:actor.userId,attemptId:login.attemptId});
  }catch(e){if(e?.status>=500||e?.status===429)throw e;throw failure('REAUTH_REQUIRED',422);}
  finally{if(session?.access_token)await auth.signOut(session.access_token).catch(()=>{});}
 }
 async function deliver(email,locale,purpose,requestId,code,proof,{username,loginIp}){
  const mail=renderRecoveryMail({locale,purpose,code,username,loginIp});
  try{
   const result=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':'wow-recovery-'+requestId},
    body:JSON.stringify({from:'WOW Management <info@wowfurniture.com.tr>',to:[email],...mail})});
   if(!result.ok){
    await result.body?.cancel().catch(()=>{});
    await step('cancel',{requestId,proof});
    throw failure('RECOVERY_MAIL_FAILED',503);
   }
   if(!uuid.test((await result.json())?.id))throw failure('RECOVERY_MAIL_FAILED',503);
  }catch{throw failure('RECOVERY_MAIL_FAILED',503);}
 }
 async function send(purpose,body,binding,info){
  const email=normalizeCustomerEmail(body.email),emailHash=await sha256(email);
  const requestId=crypto.randomUUID(),code=digits(),proof=await sign([purpose,requestId,code].join('|'));
  const result=await step(purpose,{...binding,emailHash,requestId,proof});
  if(purpose==='verify'){
   if(result.limited)throw failure('RATE_LIMITED',429);
   if(!result.allowed)throw failure('RECOVERY_CHANGED',409);
   await deliver(email,body.locale,purpose,requestId,code,proof,{username:info.username});
  }else if(result.allowed){
   // Anonymous responses don't disclose address, account, throttling or mail provider status.
   const task=deliver(email,body.locale,purpose,requestId,code,proof,result).catch(()=>{console.warn('RECOVERY_MAIL_DEFERRED');});
   if(background)background(task);else await task;
  }
  return {accepted:true,requestId};
 }
 async function consume(purpose,body,binding){
  requireInput(uuid.test(body.requestId)&&typeof body.code==='string'&&/^\d{6}$/.test(body.code),'INVALID_CODE');
  const proof=await sign([purpose,body.requestId,body.code].join('|'));
  const ticket=purpose==='reset'?hex(crypto.getRandomValues(new Uint8Array(32))):null;
  const result=await step(ticket?'redeem':'confirm',{...binding,requestId:body.requestId,proof,...(ticket?{ticketHash:await sha256(ticket)}:{})});
  requireInput(ticket?result.allowed:result.verified,'INVALID_CODE');
  return ticket?{ticket}:{verified:true};
 }
 return {issue,actions:{
  'recovery.status':async({actor,body,request})=>{
   if(!configured)return {configured:false};
   ready(request);
   const info=await step('status',actor);
   return {configured:true,required:info.allowed===true&&info.verified!==true,reauthenticate:!await fresh(actor,body.loginReceipt)};
  },
  'recovery.send':async({actor,body,request})=>{
   ready(request);normalizeCustomerEmail(body.email);
   const info=await step('status',actor);
   if(!info.allowed||info.verified)throw failure('RECOVERY_CHANGED',409);
   await checkPassword(actor,body,info);
   return send('verify',body,actor,info);
  },
  'recovery.confirm':async({actor,body,request})=>{ready(request);return consume('verify',body,actor);}
 },publicActions:{
  'auth.recoveryStart':async({body,request})=>{
   ready(request);
   requireInput(!body.workspaceId||typeof body.workspaceId==='string'&&uuid.test(body.workspaceId));
   return send('reset',body,{username:normalizeUsername(body.username),workspaceId:body.workspaceId||null});
  },
  'auth.recoveryCode':async({body,request})=>{ready(request);return consume('reset',body,{});},
  'auth.recoveryFinish':async({body,request})=>{
   ready(request);
   requireInput(uuid.test(body.requestId)&&typeof body.ticket==='string'&&/^[0-9a-f]{64}$/.test(body.ticket),'INVALID_CODE');
   requireInput(typeof body.newPassword==='string'&&Array.from(body.newPassword).length>=12&&Array.from(body.newPassword).length<=128,'INVALID_PASSWORD');
   const target=await step('change',{requestId:body.requestId,proof:await sha256(body.ticket)});
   requireInput(uuid.test(target.accountId)&&uuid.test(target.workspaceId),'INVALID_CODE');
   const actor={userId:target.accountId};
   await updatePasswordWithReceipt({actor,target,workspaceId:target.workspaceId,accountId:target.accountId,
    update:()=>auth.updatePassword(target.accountId,body.newPassword),complete:completePasswordReset});
   return {changed:true};
  }
 }};
}
