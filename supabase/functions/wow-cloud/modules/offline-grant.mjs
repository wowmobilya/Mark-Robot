// A non-bearer delegation for previously saved projections. No RPC accepts this JWS as authentication.
import {failure} from '../core.mjs';
const te=new TextEncoder(), policy={name:'ECDSA',namedCurve:'P-256'}, signature={name:'ECDSA',hash:'SHA-256'};
const word=/^[A-Za-z0-9_-]{43}$/, uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const localId=/^account_[0-9a-f]{32}$/;
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const json=v=>encode(te.encode(JSON.stringify(v)));
const sha=async value=>encode(await crypto.subtle.digest('SHA-256',te.encode(value)));
const check=(condition,code='INVALID_OFFLINE_GRANT',status=422)=>{if(!condition)throw failure(code,status);};
function publicPart(jwk) {
  check(jwk?.kty==='EC'&&jwk.crv==='P-256'&&word.test(jwk.x||'')&&word.test(jwk.y||''));
  return {crv:'P-256',kty:'EC',x:jwk.x,y:jwk.y};
}
const unpack=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export function createOfflineGrantActions({rpc,offlineSessionTimes,origins=[],endpoint,signingKey,loadSigningKey,permissionKeys=[],now=Date.now}) {
  const supplied=signingKey!==undefined&&signingKey!==null&&signingKey!=='';
  let signer,loading;
  async function getSigner(){
    // Hits never extend the deadline. A failed refresh cannot reuse an old key.
    const age=signer?now()-signer.loadedAt:Infinity;
    if(age>=0&&age<60000)return signer;
    if(!loading){
      signer=undefined;
      loading=(async()=>{
        try {
          const source=supplied?signingKey:await loadSigningKey?.();
          const raw=typeof source==='string'?JSON.parse(source):source,publicKey=publicPart(raw);
          check(word.test(raw.d||''));
          const key=await crypto.subtle.importKey('jwk',raw,policy,false,['sign']);
          return {key,publicKey,kid:await sha(JSON.stringify(publicKey)),loadedAt:now()};
        }catch{throw failure('OFFLINE_GRANT_UNCONFIGURED',503);}
      })();
    }
    const pending=loading;
    try{
      const value=await pending;
      if(loading===pending){signer=value;loading=undefined;}
      return value;
    }catch(error){if(loading===pending)loading=undefined;throw error;}
  }
  const staffRoles=new Set(['owner','manager','sales','carpentry','assembly','warehouse','custom']);
  async function principal(actor,remote){
    const identity=await rpc('session.snapshot',{userId:actor.userId,sessionId:actor.sessionId}),a=identity?.identity?.currentAccount;
    check(!identity?.identity?.restrictedApps?.some(app=>['mark','chat','showroom','accounting'].includes(app)),'APP_ACCESS_DENIED',403);
    check((remote?staffRoles.has(a?.role):a?.role==='owner')&&a.status==='active'&&a.id===actor.userId&&uuid.test(a.id)&&uuid.test(identity.workspaceId)&&
      Number.isSafeInteger(a.sessionVersion)&&a.sessionVersion>0&&(!a.expiresAt||Date.parse(a.expiresAt)>now()),'ACCESS_DENIED',403);
    return {identity,a};
  }
  async function issue({actor,body,request},remote){
    const origin=request?.headers?.get('origin');
    check(typeof origin==='string'&&origin.startsWith('https://')&&origins.includes(origin)&&new URL(origin).origin===origin,'ACCESS_DENIED',403);
    check(typeof endpoint==='string'&&endpoint.startsWith('https://')&&permissionKeys.length>0,'OFFLINE_GRANT_UNCONFIGURED',503);
    const {localOwner,localEpoch,localFence,continuationId,deviceJwk,deviceProof,at}=body;
    const time=Math.floor(now()/1000);
    check(Number.isSafeInteger(at)&&Math.abs(at-time)<=300);
    if(remote)check(uuid.test(continuationId||''));
    else check(localId.test(localOwner||'')&&(localFence==='initial'||uuid.test(localFence||''))&&Number.isSafeInteger(localEpoch)&&localEpoch>0);
    check(deviceJwk&&!('d' in deviceJwk)&&typeof deviceProof==='string'&&/^[A-Za-z0-9_-]{86}$/.test(deviceProof));
    const initial=await principal(actor,remote);
    const device=publicPart(deviceJwk),deviceId=await sha(JSON.stringify(device));
    const proof=JSON.stringify(remote?['mark-robot-offline-remote-v1',origin,endpoint,initial.identity.workspaceId,actor.userId,initial.a.sessionVersion,continuationId,deviceId,at]:['mark-robot-offline-device-v1',origin,endpoint,localOwner,localEpoch,localFence,deviceId,at]);
    let valid=false;try{
      const key=await crypto.subtle.importKey('jwk',device,policy,false,['verify']);
      valid=await crypto.subtle.verify(signature,key,unpack(deviceProof),te.encode(proof));
    }catch{}
    check(valid,'ACCESS_DENIED',403);
    const {key,publicKey,kid}=await getSigner();
    // Vault may require a network round trip; revocation while loading must win.
    let sessionDeadline=Infinity;
    if(remote&&initial.a.role!=='owner'){
      const times=await offlineSessionTimes?.(actor,initial.a.sessionVersion);
      sessionDeadline=Math.floor(Math.min(Date.parse(times?.started_at)+8*3600000,Date.parse(times?.last_active_at)+30*60000)/1000);
      check(Number.isFinite(sessionDeadline),'ACCESS_DENIED',403);
    }
    const {identity,a}=await principal(actor,remote),issuedAt=Math.floor(now()/1000);
    if(remote)check(a.role===initial.a.role&&a.sessionVersion===initial.a.sessionVersion&&identity.workspaceId===initial.identity.workspaceId,'ACCESS_DENIED',403);
    const expires=a.expiresAt?Math.floor(Date.parse(a.expiresAt)/1000):Infinity;
    const exp=Math.min(issuedAt+(remote&&a.role!=='owner'?1800:86400),expires,sessionDeadline);check(exp>issuedAt,'ACCESS_DENIED',403);
    const header=json({alg:'ES256',typ:'mark-robot-offline+jwt',kid});
    const claims={v:1,iss:endpoint,aud:origin,sub:a.id,workspace:identity.workspaceId,serverEpoch:a.sessionVersion,
      role:a.role,permissionHash:await sha(JSON.stringify([...new Set(permissionKeys)].sort())),cloudExpiresAt:a.expiresAt||null,
      device:deviceId,iat:issuedAt,exp,...(remote?{
        purpose:'remote-saved-copies',continuationId,permissions:(a.permissions||[]).filter(p=>permissionKeys.includes(p)).sort(),
        name:String(a.name||'').slice(0,160),username:String(a.username||'').slice(0,160)
      }:{purpose:'module-saved-copies',localOwner,localEpoch,localFence})};
    const input=header+'.'+json(claims);
    return {publicKey,grant:input+'.'+encode(await crypto.subtle.sign(signature,key,te.encode(input)))};
  }
  return {'offline.ownerGrant':ctx=>issue(ctx,false),'offline.memberGrant':ctx=>issue(ctx,true)};
}
