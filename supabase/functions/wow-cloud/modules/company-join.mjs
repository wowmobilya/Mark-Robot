import {failure,normalizeUsername,sha256} from '../core.mjs';
import {validRewardPoints} from './reward-amounts.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export function createCompanyJoin({moduleRpc,auth,origins=[]}){
 const service=(action,data)=>moduleRpc('wow_company_join',action,data);
 const submit=async({body,request})=>{
  if(!origins.includes(request.headers.get('origin')))throw failure('ORIGIN_DENIED',403);
  if(!uuid(body.workspaceId)||!uuid(body.requestId)||typeof body.claimToken!=='string'||!/^[a-f0-9]{64}$/.test(body.claimToken)||typeof body.name!=='string'||!body.name.trim()||Array.from(body.name.trim()).length>100)throw failure('INVALID_REQUEST',422);
  if(typeof body.password!=='string'||Array.from(body.password).length<12||Array.from(body.password).length>128)throw failure('INVALID_PASSWORD',422);
  const control={id:body.requestId,workspaceId:body.workspaceId,proofHash:await sha256(body.claimToken)};
  const prepared=await service('prepare',{...control,username:normalizeUsername(body.username),name:body.name.trim()});
  if(prepared.state!=='preparing')return {id:prepared.id,state:prepared.state};
  const email=prepared.alias;
  if(typeof email!=='string'||!email.endsWith('@wow.invalid')||!uuid(email.split('@')[0]))throw failure('SERVER_CONFIGURATION',503);
  let user;
  try{user=await auth.createUser({email,password:body.password,email_confirm:true,user_metadata:{wow:true}});}
  catch(error){
   // An interrupted attempt may already have created this unique private login identity.
   // Rebind only after possession of the original user-selected password is verified.
   let session;
   try{session=await auth.signIn(email,body.password);user=await auth.getUser(session.access_token);}
   catch{throw error;}finally{if(session?.access_token)try{await auth.signOut(session.access_token);}catch{}}
  }
  if(!uuid(user?.id)||user.email!==email)throw failure('SERVICE_UNAVAILABLE',503);
  const result=await service('bind',{...control,providerUser:user.id});
  return {id:result.id,state:result.state};
 };
 const actions={};
 for(const action of ['companyJoin.list','companyJoin.decide'])actions[action]=async({body,actor})=>{
  if(body.id!=null&&!uuid(body.id)||body.offset!=null&&(!Number.isSafeInteger(body.offset)||body.offset<0)||action==='companyJoin.decide'&&(!uuid(body.id)||!['approved','rejected'].includes(body.decision)))throw failure('INVALID_REQUEST',422);
  return service(action,{id:body.id,offset:body.offset,decision:body.decision,userId:actor.userId,sessionId:actor.sessionId});
 };
 // Only the verified actor determines the company. No browser-supplied
 // user/session fields, installation hashes or workspace claims cross this boundary.
 const modes=['manual','single','approval'];
 for(const op of ['list','policy','approve','reject']){
  actions['workerDevices.'+op]=async({body,actor})=>{
   const data={userId:actor.userId,sessionId:actor.sessionId};
   const allowed=op==='list'?['accountId','pendingOnly']:op==='policy'?['accountId','mode','expectedMode','confirmed']:['requestId','confirmed'];
   if(Object.keys(body).some(k=>k!=='action'&&!allowed.includes(k))||op!=='list'&&body.confirmed!==true)
    throw failure('INVALID_REQUEST',422);
   if(op==='list'){
    if(body.pendingOnly!==undefined&&typeof body.pendingOnly!=='boolean'||body.accountId!==undefined&&!uuid(body.accountId))throw failure('INVALID_REQUEST',422);
    data.pendingOnly=body.pendingOnly===true;
    if(body.accountId)data.accountId=body.accountId;
   }else if(op==='policy'){
    if(!uuid(body.accountId)||!modes.includes(body.mode)||!modes.includes(body.expectedMode))throw failure('INVALID_REQUEST',422);
    Object.assign(data,{accountId:body.accountId,mode:body.mode,expectedMode:body.expectedMode});
   }else{
    if(!uuid(body.requestId))throw failure('INVALID_REQUEST',422);
    data.requestId=body.requestId;
   }
   return moduleRpc('wow_worker_devices',op,data);
  };
 }
 const fields={board:[],notice:[],detail:['accountId'],enable:['enabled'],delegate:['accountId','expectedDelegateId'],
  award:['accountId','delta','note'],claim:['points','expectedEventId'],withdraw:['claimId']};
 for(const [op,keys] of Object.entries(fields)){
  actions['workerRewards.'+op]=async({body,actor})=>{
   const write=!['board','notice','detail'].includes(op);
   const allowed=['action',...keys,...(write?['requestId','confirmed']:[])];
   if(op==='claim' && Object.hasOwn(body,'currency')){
    if(!['TRY','USD'].includes(body.currency)||(body.currency==='TRY'&&body.points===0))throw failure('INVALID_REQUEST',422);
    allowed.push('currency');
   }
   if(Object.keys(body).some(k=>!allowed.includes(k))||!allowed.every(k=>Object.hasOwn(body,k))||
     write&&(!uuid(body.requestId)||body.confirmed!==true))throw failure('INVALID_REQUEST',422);
   if(op==='delegate'){
    if([body.accountId,body.expectedDelegateId].some(v=>v!==null&&!uuid(v)))throw failure('INVALID_REQUEST',422);
   }else if(keys.includes('accountId')&&!uuid(body.accountId))throw failure('INVALID_REQUEST',422);
   if(op==='award'&&(!Number.isInteger(body.delta)||!body.delta||Math.abs(body.delta)>1000||
      typeof body.note!=='string'||!body.note.trim()||Array.from(body.note.trim()).length>240)||
      op==='claim'&&(!validRewardPoints(body.points)||!uuid(body.expectedEventId)||
        !/^[1-8]$/.test(body.requestId[14])||!/^[89ab]$/i.test(body.requestId[19]))||
      op==='withdraw'&&!uuid(body.claimId)||
      op==='enable'&&typeof body.enabled!=='boolean')throw failure('INVALID_REQUEST',422);
   const data={userId:actor.userId,sessionId:actor.sessionId};
   for(const key of allowed)if(key!=='action')data[key]=key==='note'?body.note.trim():body[key];
   return moduleRpc('wow_worker_rewards',op,data);
  };
 }
 // These commands are never background jobs. Only verified actor/session IDs
 // reach the database, which authorizes the owner and calculates each delta.
 const points=['latePoints','absencePoints','errorPoints','qualityPoints'];
 const common=['expectedVersion','requestId','confirmed'];
 const ruleFields={
  rules:[],
  saveRules:[...common,'enabled','lateMinutes',...points,'exemptAccountIds'],
  recordEvent:[...common,'accountId','kind','day','minutes','note','excused']
 };
 const invalid=()=>{throw failure('INVALID_REQUEST',422);};
 const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
 for(const [op,keys] of Object.entries(ruleFields)){
  actions['workerRewards.'+op]=async({body,actor})=>{
   if(Object.keys(body).some(k=>k!=='action'&&!keys.includes(k))||
      keys.some(k=>k!=='excused'&&!Object.hasOwn(body,k)))invalid();
   if(op!=='rules'&&(!uuid(body.requestId)||body.confirmed!==true||!integer(body.expectedVersion,0,2147483646)))invalid();
   if(op==='saveRules'){
    const ids=body.exemptAccountIds;
    if(typeof body.enabled!=='boolean'||!integer(body.lateMinutes,1,1440)||
       points.some(k=>!integer(body[k],0,1000))||!Array.isArray(ids)||ids.length>1000||
       !ids.every(uuid)||new Set(ids.map(id=>id.toLowerCase())).size!==ids.length)invalid();
   }
   if(op==='recordEvent'){
    if(!uuid(body.accountId)||!['late','unexcusedAbsence','verifiedError','quality'].includes(body.kind)||
       typeof body.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.day)||
       !Number.isFinite(Date.parse(body.day))||new Date(body.day).toISOString().slice(0,10)!==body.day||
       (body.kind==='late'?!integer(body.minutes,1,1440):body.minutes!==0)||
       typeof body.note!=='string'||!body.note.trim()||Array.from(body.note.trim()).length>240||
       (Object.hasOwn(body,'excused')&&typeof body.excused!=='boolean'))invalid();
   }
   const data={userId:actor.userId,sessionId:actor.sessionId};
   for(const k of keys)data[k]=k==='note'?body.note.trim():k==='excused'?body.excused===true:body[k];
   return moduleRpc('wow_worker_reward_rules',op,data);
  };
 }
 const pair=(operation,data)=>moduleRpc('wow_device_pairing',operation,data);
 const originFor=request=>{
  const origin=request.headers.get('origin');
  if(!origins.includes(origin)||!origin.startsWith('https://'))throw failure('ORIGIN_DENIED',403);
  return origin;
 };
 actions['device.issuePairing']=async({request,actor,body})=>{
  const origin=originFor(request);
  if(!uuid(body.accountId))throw failure('INVALID_REQUEST',422);
  const token=[...crypto.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,'0')).join('');
  const {workspaceId}=await pair('issue',{...actor,accountId:body.accountId,digest:await sha256(token)});
  const url=new URL('/',origin);url.searchParams.set('wf-cloud','employee');url.searchParams.set('workspace',workspaceId);
  const proof={tokenHash:token,workspaceId,userId:body.accountId};
  url.hash='wf-device-pair='+btoa(JSON.stringify(proof)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
  return {url:url.href};
 };
 const redeem=async({body,request,installationProof,authenticate,prepareAuthentication})=>{
  originFor(request);
  if(!uuid(body.userId)||!uuid(body.workspaceId)||!/^[a-f0-9]{64}$/.test(body.tokenHash)||!/^[a-f0-9]{64}$/.test(installationProof))throw failure('ACCESS_DENIED',403);
  const digest=await sha256(body.tokenHash),installation=await sha256(body.userId+':'+installationProof);
  const {email}=await pair('claim',{digest,installation,accountId:body.userId,workspaceId:body.workspaceId});
  await prepareAuthentication?.(body.userId);
  const generated=await auth.generateLink(email),user=generated.user||generated,properties=generated.properties||generated;
  if(user.id!==body.userId||user.email!==email||properties.verification_type!=='magiclink'||!properties.hashed_token)throw failure('ACCESS_DENIED',403);
  const session=await auth.verifyOtp(properties.hashed_token);
  try{
   const verified=await auth.getUser(session.access_token);
   if(verified.id!==body.userId||verified.is_anonymous===true)throw failure('ACCESS_DENIED',403);
   const result=await authenticate(session,digest);
   if(result.workspaceId!==body.workspaceId||result.identity?.currentAccount?.id!==body.userId)throw failure('ACCESS_DENIED',403);
   return result;
  }catch(error){await auth.signOut(session.access_token).catch(()=>{});throw error;}
 };
 return {actions,publicActions:{'auth.companyJoin':submit,'auth.devicePair':redeem}};
}
