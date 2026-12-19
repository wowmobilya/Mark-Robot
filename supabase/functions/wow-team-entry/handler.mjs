// Only the service can call wow_team_entry. Auth verifies every session
// before its claims are used. The RPC owns role, epoch, invitation and device policy.
const origin='https://markrobot.wowfurniture.com.tr';
const apps=['chat','accounting','showroom'];
const roles=['manager','sales','carpentry','assembly','warehouse','custom'];
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const exact=(body,keys)=>Object.keys(body).length===keys.length&&keys.every(key=>Object.hasOwn(body,key));
const isToken=value=>typeof value==='string'&&value.length<=16384&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(value);
const digest=async value=>toHex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const toHex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const issuerOnly=new Set(['OWNER_REQUIRED','EMPLOYEE_INACTIVE','EMPLOYEE_EXPIRED','EMPLOYEE_AUTH_UNAVAILABLE','EMPLOYEE_DEVICE_BLOCKED','SESSION_REVOKED','SESSION_EXPIRED','ACCOUNT_UNAVAILABLE']);
const statuses=new Map([
  ...Array.from(issuerOnly,code=>[code,403]),['MANAGEMENT_APP_REQUIRED',403],
  ['AUTH_REQUIRED',401],['ACCESS_DENIED',403],['APP_ACCESS_DENIED',403],['DEVICE_BLOCKED',403],
  ['DEVICE_SINGLE_ONLY',403],['SUBSCRIPTION_EXPIRED',403],['DEVICE_LIMIT_REACHED',409],['CONFLICT',409],
  ['TEAM_BUSY',409],['RATE_LIMITED',429],['SERVICE_UNAVAILABLE',503],['INVALID_REQUEST',400],
  ['REQUEST_TOO_LARGE',413],['ORIGIN_DENIED',403],['METHOD_NOT_ALLOWED',405]
]);
class Rejection extends Error {}
function requireValue(ok,code='ACCESS_DENIED'){if(!ok)throw new Rejection(code);}
async function readBody(request){
  requireValue(/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''),'INVALID_REQUEST');
  const max=2048;
  requireValue(Number(request.headers.get('content-length')||0)<=max,'REQUEST_TOO_LARGE');
  const reader=request.body?.getReader(),buffer=new Uint8Array(max);
  requireValue(reader,'INVALID_REQUEST');
  let length=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(length+value.length>max){await reader.cancel();throw new Rejection('REQUEST_TOO_LARGE');}
    buffer.set(value,length);length+=value.length;
  }
  let data;
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,length)));}catch{}
  requireValue(data&&typeof data==='object'&&!Array.isArray(data),'INVALID_REQUEST');
  return data;
}
function verifiedClaims(user,token){
  let claims;
  try{
    const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part),c=>c.charCodeAt(0))));
  }catch{}
  requireValue(uuid(user?.id)&&!user.is_anonymous&&claims?.sub===user.id&&claims.role==='authenticated'&&!claims.is_anonymous&&
    uuid(claims.session_id)&&Number.isSafeInteger(claims.exp)&&claims.exp*1000>Date.now(),'AUTH_REQUIRED');
  return {userId:user.id,sessionId:claims.session_id,expiresAt:claims.exp};
}
function matchingUser(value,claim){
  const user=value?.user??value;
  requireValue(user?.id===claim.userId&&user.email===claim.email&&!user.is_anonymous&&!user.deleted_at&&
    (!user.banned_until||Date.parse(user.banned_until)<=Date.now()));
}
function nativeRequest(request,app){
  // A surface consistency check only. The UA cannot prove installation identity.
  const ua=request.headers.get('user-agent')||'';
  const surface=request.headers.get('x-wow-team-app');
  if(surface!==null&&surface!==app)return false;
  const markers=ua.match(/\b(?:WowManagementAndroid|WowFullAndroid|WowChatAndroid|AndroidBusiness)\//g)||[];
  // Some Android WebViews omit the embedder suffix on cross-origin fetches.
  // Require both the client hint and an Android WebView in this case. Never
  // override a conflicting marker, or change any Auth or device checks.
  if(!markers.length)return surface===app&&/\bAndroid\b/.test(ua)&&/\bwv\b/.test(ua)&&/\bChrome\/\d+/.test(ua);
  if(markers.length!==1)return false;
  const chat=/\bWowChatAndroid\/1\b/.test(ua),business=/\bAndroidBusiness\/1\b/.test(ua);
  if(app==='management')return /\bWowManagementAndroid\/1\b/.test(ua)&&
    !/\b(?:WowChatAndroid|AndroidBusiness|WowFullAndroid)\//.test(ua);
  return !/\b(?:WowManagementAndroid|WowFullAndroid)\//.test(ua)&&
    (app==='chat'?chat&&!business:business&&!chat);
}

export function createTeamEntry({url,apikey,serviceKey,fetcher=fetch,sleep=wait}){
  const project=new URL(url);
  if(project.protocol!=='https:'||project.username||project.password||!serviceKey||!apikey||
    apikey===serviceKey||apikey.startsWith('sb_secret_'))throw Error('Invalid team entry configuration');
  const serviceHeaders={apikey:serviceKey,...(serviceKey.startsWith('sb_secret_')?{}:{authorization:'Bearer '+serviceKey})};
  return async function handler(request){
    const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','vary':'Origin'};
    const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
    try{
      requireValue(request.headers.get('origin')===origin,'ORIGIN_DENIED');
      headers['access-control-allow-origin']=origin;
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
        'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type, x-wow-team-app','access-control-max-age':'600'}});
      requireValue(request.method==='POST','METHOD_NOT_ALLOWED');
      const body=await readBody(request),signal=AbortSignal.timeout(9000);
      async function call(path,{data,token,service=false,cleanup=false}={}){
        const result=await fetcher(project.origin+path,{
          method:data===undefined?'GET':'POST',redirect:'error',credentials:'omit',signal:cleanup?AbortSignal.timeout(2000):signal,
          headers:{...(service?serviceHeaders:{apikey}),...(token?{authorization:'Bearer '+token}:{}),
            ...(data===undefined?{}:{'content-type':'application/json'})},
          body:data===undefined?undefined:JSON.stringify(data)
        });
        const value=await result.json().catch(()=>null);
        if(!result.ok){
          if(result.status===429)throw new Rejection('RATE_LIMITED');
          if(path==='/rest/v1/rpc/wow_team_entry'){
            if(value?.code==='P0001'){
              if(data.p_action!=='issue'&&issuerOnly.has(value.message))throw new Rejection('ACCESS_DENIED');
              if(statuses.has(value.message))throw new Rejection(value.message);
              throw new Rejection('ACCESS_DENIED');
            }
            // Provider routing and RPC grants are service configuration issues.
            throw new Rejection('SERVICE_UNAVAILABLE');
          }
          if(token&&[400,401,403].includes(result.status))throw new Rejection('AUTH_REQUIRED');
          if([400,401,403,404,422].includes(result.status))throw new Rejection('ACCESS_DENIED');
          throw new Rejection('SERVICE_UNAVAILABLE');
        }
        return value;
      }
      const rpc=(operation,data)=>call('/rest/v1/rpc/wow_team_entry',{service:true,data:{p_action:operation,p_data:data}});
      const getUser=async token=>{
        requireValue(isToken(token),'AUTH_REQUIRED');
        const value=await call('/auth/v1/user',{token});
        return value?.user??value;
      };
      if(body.action==='team.issue'){
        requireValue(exact(body,['action','accountId'])&&uuid(body.accountId),'INVALID_REQUEST');
        requireValue(nativeRequest(request,'management'),'MANAGEMENT_APP_REQUIRED');
        const token=/^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization')||'')?.[1];
        const {userId,sessionId}=verifiedClaims(await getUser(token),token);
        requireValue(userId!==body.accountId);
        const tokenHash=toHex(crypto.getRandomValues(new Uint8Array(32)));
        const issued=await rpc('issue',{userId,sessionId,accountId:body.accountId,digest:await digest(tokenHash)});
        requireValue(uuid(issued?.workspaceId)&&typeof issued.companyName==='string'&&Array.isArray(issued.apps)&&
          issued.apps.length>0&&issued.apps.every(app=>apps.includes(app))&&new Set(issued.apps).size===issued.apps.length);
        return reply({ok:true,tokenHash,workspaceId:issued.workspaceId,companyName:issued.companyName,apps:issued.apps});
      }
      requireValue(body.action==='team.redeem'&&exact(body,['action','app','tokenHash','phone','installationProof',...(Object.hasOwn(body,'employeePhone')?['employeePhone']:[])])&&
        (!Object.hasOwn(body,'employeePhone')||hex(body.employeePhone)&&![body.phone,body.tokenHash,body.installationProof].includes(body.employeePhone))&&
        apps.includes(body.app)&&hex(body.tokenHash)&&hex(body.phone)&&hex(body.installationProof),'INVALID_REQUEST');
      requireValue(!request.headers.has('authorization')&&nativeRequest(request,body.app)&&
        new Set([body.tokenHash,body.phone,body.installationProof]).size===3);
      const binding={app:body.app,digest:await digest(body.tokenHash),phoneHash:await digest(body.phone)};
      let claim;
      // Only a rejected busy claim may be repeated. No retry after an uncertain write.
      for(const delay of [0,250,500,1000,1500]){
        if(delay)await sleep(delay);
        try{claim=await rpc('claim',binding);break;}
        catch(error){if(!(error instanceof Rejection)||error.message!=='TEAM_BUSY'||delay===1500)throw error;}
      }
      requireValue(uuid(claim?.claimId)&&uuid(claim.userId)&&uuid(claim.workspaceId)&&Number.isSafeInteger(claim.version)&&
        claim.version>0&&typeof claim.email==='string'&&/^[^\s@]+@[^\s@]+$/.test(claim.email));
      // No signup flow. Resolve the existing Auth principal by UUID before
      // generating the internal, single-use verification link.
      matchingUser(await call('/auth/v1/admin/users/'+claim.userId,{service:true}),claim);
      const generated=await call('/auth/v1/admin/generate_link',{service:true,data:{type:'magiclink',email:claim.email}});
      matchingUser(generated,claim);
      const properties=generated.properties??generated;
      requireValue(properties.verification_type==='magiclink'&&typeof properties.hashed_token==='string'&&properties.hashed_token.length>0);
      const session=await call('/auth/v1/verify',{data:{type:'email',token_hash:properties.hashed_token}});
      const token=session?.access_token;
      try{
        const user=await getUser(token);
        matchingUser(user,claim);
        const {userId,sessionId,expiresAt}=verifiedClaims(user,token);
        requireValue(typeof session.refresh_token==='string'&&session.refresh_token.length>0);
        const opened=await rpc('open',{...binding,userId,sessionId,claimId:claim.claimId,
          ...(body.employeePhone?{employeePhoneHash:await digest(userId+':employee-phone:'+body.employeePhone)}:{}),
          installationHash:await digest(userId+':'+body.installationProof)});
        const identity=opened?.identity,account=identity?.currentAccount;
        requireValue(opened?.workspaceId===claim.workspaceId&&account?.id===userId&&account.sessionVersion===claim.version&&
          roles.includes(account.role)&&account.status==='active'&&(!account.expiresAt||Date.parse(account.expiresAt)>Date.now())&&
          Array.isArray(account.permissions)&&Array.isArray(identity.accounts)&&Array.isArray(identity.audit)&&
          Array.isArray(identity.allowedApps)&&identity.allowedApps.includes(body.app)&&!identity.restrictedApps?.includes(body.app));
        return reply({ok:true,workspaceId:claim.workspaceId,identity,
          session:{access_token:token,refresh_token:session.refresh_token,expires_at:expiresAt}});
      }catch(error){
        if(isToken(token))await call('/auth/v1/logout?scope=local',{data:{},token,cleanup:true}).catch(()=>{});
        throw error;
      }
    }catch(error){
      const code=error instanceof Rejection&&statuses.has(error.message)?error.message:'SERVICE_UNAVAILABLE';
      return reply({ok:false,error:{code,message:code}},statuses.get(code));
    }
  };
}
