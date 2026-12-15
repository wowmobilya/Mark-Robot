import {sendOwnerReply} from './owner-notification.mjs';
import {handleOrder} from './order-worker.mjs';
// Standalone so this service can be released without deploying any other
// application modules. Follow wow-cloud's Auth, CORS and PostgREST conventions.
const statuses=new Map(Object.entries({
  INVALID_INPUT:422,INVALID_JSON:400,REQUEST_TOO_LARGE:413,ORIGIN_DENIED:403,METHOD_NOT_ALLOWED:405,
  AUTH_REQUIRED:401,SESSION_REVOKED:401,SESSION_EXPIRED:401,ACCOUNT_UNAVAILABLE:403,ACCESS_DENIED:403,
  APP_ACCESS_DENIED:403,CONFLICT:409,REQUEST_ALREADY_REVIEWED:409,IDEMPOTENCY_MISMATCH:409,
  SUBSCRIPTION_NOT_ACTIVE:409,ACCESS_ALREADY_GRANTED:409,REQUEST_NOT_FOUND:404,COMPANY_NOT_FOUND:404,
  COMPANY_NAME_TAKEN:409,PLAN_NOT_FOUND:404,INVALID_LIMITS:422,INVALID_COMPANY:422,
  RATE_LIMITED:429,SERVICE_UNAVAILABLE:503
}));
function fail(code){throw new Error(code);}
function contracts(z){
  const uuid=z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
  const app=z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
  const name=max=>z.string().trim().min(2).max(max).regex(/^[^\p{Cc}\u202a-\u202e\u2066-\u2069<>]+$/u);
  const contact=z.string().trim().max(160).transform(value=>value.includes('@')?value.toLowerCase():
    value.replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/[ ()-]/g,''))
    .pipe(z.union([z.email(),z.string().regex(/^\+?[0-9]{7,15}$/)]));
  const offset=z.number().int().min(0).max(1000000).default(0);
  const state=z.enum(['pending','approved','rejected']);
  const list={workspaceId:uuid,accountId:uuid.optional(),offset};
  const change={workspaceId:uuid,accountId:uuid,confirmed:z.literal(true),
    denied:z.array(z.enum(['showroom','accounting','chat'])).max(3).refine(values=>new Set(values).size===values.length),
    version:z.string().regex(/^[0-9a-f]{32}$/)};
  const natural=z.int().nonnegative(),mode=z.enum(['off','all','selected']),language=z.enum(['ar','en','tr','fr','ru']);
  const audience=z.array(uuid).max(100).refine(ids=>new Set(ids.map(id=>id.toLowerCase())).size===ids.length);
  const stages=z.array(z.enum(['pending','manufacturing','ready','delivered'])).min(1).max(4)
    .refine(values=>new Set(values).size===values.length);
  const mail=z.union([z.strictObject({workspaceId:uuid,available:z.literal(false)}),z.object({
    available:z.literal(true),workspaceId:uuid,version:natural,mode,language,stages,includeItems:z.boolean(),customerIds:audience,total:natural,
    customers:z.array(z.object({id:uuid,name:z.string().max(200),email:z.string().max(260).includes('•••@')})).max(25),
    stats:z.object({queued:natural,accepted:natural,delivered:natural,failed:natural,skipped:natural})
  })]);
  const receipt=z.object({id:uuid,state});
  const pushToken=z.string().regex(/^[A-Za-z0-9_:-]{32,2048}$/).optional();
  const proof=z.string().regex(/^[a-f0-9]{64}$/);
  const reply=z.discriminatedUnion('state',[
    z.strictObject({id:uuid,state:z.enum(['pending','rejected','invitation','expired','submitted'])}),
    z.strictObject({id:uuid,state:z.literal('active'),workspaceId:uuid}),
    z.strictObject({id:uuid,state:z.literal('approved'),workspaceId:uuid,expiresAt:z.string(),ownerAuthorized:z.literal(true).optional(),ownerName:name(80).optional()})
  ]);
  const choice=z.strictObject({mode:z.enum(['trial','paid']),planId:uuid,planVersion:z.number().int().positive().max(2147483647),
    durationDays:z.number().int().positive().max(36500)});
  const provision=receipt.extend({workspaceId:uuid,state:z.literal('approved'),
    deliveredToDevice:z.literal(true).optional(),ownerAuthorized:z.literal(true).optional(),expiresAt:z.string().optional(),
    subscription:choice.extend({name:z.string(),startsAt:z.string(),expiresAt:z.string(),price:z.number().nullable(),currency:z.string().nullable()})});
  const status=z.object({subscription:z.object({plan:z.string().nullable(),expiresAt:z.string().nullable(),
    active:z.boolean(),hasAccess:z.boolean()}),requests:z.array(receipt.extend({app,kind:z.enum(['access','renew']),
      createdAt:z.string(),reviewedAt:z.string().nullable()})).max(10)});
  const inbox=z.object({requests:z.array(z.object({id:uuid,state}).passthrough()).max(30),total:z.number().int().nonnegative()});
  const members=z.object({workspaceId:uuid,members:z.array(z.object({}).passthrough()).max(100),total:z.number().int().nonnegative()}).passthrough();
  return {uuid,input:z.discriminatedUnion('action',[
    z.strictObject({action:z.literal('subscription.orderMail.get'),workspaceId:uuid,offset,search:z.string().trim().max(60).default('')}),
    z.strictObject({action:z.literal('subscription.orderMail.set'),workspaceId:uuid,mode,language,version:natural,customerIds:audience,stages:stages.optional(),includeItems:z.boolean().optional()}),
    z.strictObject({action:z.literal('subscription.apply'),app,requestId:uuid,companyName:name(100),name:name(80),contact,replyToken:proof.optional(),pushToken}),
    z.strictObject({action:z.literal('subscription.reply'),app,requestId:uuid,replyToken:proof,pushToken}),
    z.strictObject({action:z.literal('subscription.status'),app,workspaceId:uuid}),
    z.strictObject({action:z.literal('subscription.request'),app,workspaceId:uuid,requestId:uuid,kind:z.enum(['renew','access'])}),
    z.strictObject({action:z.literal('platform.subscriptionRequests.list'),state:state.default('pending'),offset}),
    z.strictObject({action:z.literal('platform.subscriptionRequests.review'),id:uuid,decision:z.enum(['approve','reject']),workspaceId:uuid.optional()}),
    z.strictObject({action:z.literal('platform.subscriptionRequests.provision'),id:uuid,setupToken:proof,subscription:choice,deliverToDevice:z.boolean().optional(),authorizeOwner:z.boolean().optional()}),
    z.strictObject({action:z.literal('platform.memberApps.list'),...list}),
    z.strictObject({action:z.literal('platform.memberApps.set'),...change}),
    z.strictObject({action:z.literal('subscription.members.list'),...list}),
    z.strictObject({action:z.literal('subscription.members.set'),...change})
  ]),receipt,reply,status,inbox,members,provision,mail};
}
async function readBody(request){
  // 100 UUIDs plus stage choices and version metadata exceed 4 KiB.
  const limit=4300;
  if(Number(request.headers.get('content-length'))>limit)fail('REQUEST_TOO_LARGE');
  if(!request.body||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))fail('INVALID_INPUT');
  const reader=request.body.getReader(),bytes=new Uint8Array(limit);
  let offset=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(offset+value.length>limit){await reader.cancel();fail('REQUEST_TOO_LARGE');}
    bytes.set(value,offset);offset+=value.length;
  }
  let input;
  try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)));}
  catch{fail(offset>4096?'REQUEST_TOO_LARGE':'INVALID_JSON');}
  if(offset>4096&&input?.action!=='subscription.orderMail.set')fail('REQUEST_TOO_LARGE');
  return input;
}
export function createSubscriptionHandler({z,url,serviceKey,origins,orderMailKey,env=()=>undefined,schedule,fetch:send=globalThis.fetch}){
  if(!url?.startsWith('https://')||!serviceKey)throw new Error('SERVER_CONFIGURATION');
  const schema=contracts(z),base=url.replace(/\/$/,''),allowed=new Set(origins);
  const encoder=new TextEncoder();
  const sourceKey=crypto.subtle.importKey('raw',encoder.encode(serviceKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  async function sha256(value){
    const hash=await crypto.subtle.digest('SHA-256',encoder.encode(value));
    return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  // Separate key and IV per envelope. The request's receipt hash authenticates
  // the association; neither it nor the destination is sent to the founder.
  async function notificationKey(){
    const material=await crypto.subtle.sign('HMAC',await sourceKey,encoder.encode('wow/notice/management/key/v1'));
    return crypto.subtle.importKey('raw',material,'AES-GCM',false,['encrypt','decrypt']);
  }
  async function sealNotice(params,binding){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const body=encoder.encode(JSON.stringify({requestId:params.requestId.toLowerCase(),token:params.pushToken,
      tag:await sha256('wow/notice/v1/'+params.replyToken)}));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(binding)},await notificationKey(),body);
    return btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)));
  }
  async function sendDecision(data){
    try{
      if(!/^[a-f0-9]{64}$/.test(data.noticeBinding)||typeof data.replyNotice!=='string'||data.replyNotice.length>3600)return;
      const bytes=Uint8Array.from(atob(data.replyNotice),ch=>ch.charCodeAt(0));
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:encoder.encode(data.noticeBinding)},await notificationKey(),bytes.slice(12));
      const {requestId,token,tag}=JSON.parse(new TextDecoder().decode(plain));
      const state=data.state==='rejected'?'rejected':data.deliveredToDevice===true?'approved':'invitation';
      const expiresAtMs=state==='approved'?Math.min(Date.parse(data.expiresAt),Date.now()+3600000):Date.now()+3600000;
      if(!(expiresAtMs>Date.now()))return;
      const outcome=await sendOwnerReply({env,fetch:send,requestId,token,tag,state,expiresAtMs});
      if(outcome.status!=='sent')console.warn('Owner notification unavailable');
    }catch{console.warn('Owner notification unavailable');}
  }
  async function sourceHash(request){
    // This additional throttle is only a hint. Database-wide and contact
    // limits still apply if proxy headers are absent, shared or untrustworthy.
    const source=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown';
    const raw=await crypto.subtle.sign('HMAC',await sourceKey,encoder.encode('intake:'+source.slice(0,64)));
    return [...new Uint8Array(raw)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function call(path,payload,token){
    const headers={apikey:serviceKey,'content-type':'application/json'};
    if(token)headers.authorization='Bearer '+token;
    else if(!serviceKey.startsWith('sb_secret_'))headers.authorization='Bearer '+serviceKey;
    const response=await send(base+path,{method:token?'GET':'POST',headers,body:JSON.stringify(payload),
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(token?3500:6500)});
    if(response.status===429)fail('RATE_LIMITED');
    if(token&&[400,401,403].includes(response.status))fail('AUTH_REQUIRED');
    const data=await response.json();
    if(!response.ok&&!token&&data?.code==='23505'&&data.message==='duplicate key value violates unique constraint "wow_workspaces_company_name_key"')fail('COMPANY_NAME_TAKEN');
    if(!response.ok)fail(!token&&data?.code==='P0001'&&statuses.has(data.message)?data.message:'SERVICE_UNAVAILABLE');
    return data;
  }
  async function actor(request){
    const token=request.headers.get('authorization')?.match(/^Bearer\s+([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1];
    if(!token)fail('AUTH_REQUIRED');
    const data=await call('/auth/v1/user',undefined,token),user=data?.user||data;
    if(!schema.uuid.safeParse(user?.id).success||user.is_anonymous===true)fail('AUTH_REQUIRED');
    // Parse only after Supabase Auth has verified the exact bearer. SQL checks
    // that the session still belongs to that user and has not been revoked.
    let claim;
    try{claim=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));}catch{fail('AUTH_REQUIRED');}
    if(claim?.sub!==user.id||!schema.uuid.safeParse(claim?.session_id).success)fail('AUTH_REQUIRED');
    return {userId:user.id,sessionId:claim.session_id};
  }
  async function run(request){
    const input=schema.input.safeParse(await readBody(request));
    if(!input.success)fail('INVALID_INPUT');
    const {action,...params}=input.data;
    if(action==='platform.subscriptionRequests.review'&&params.decision==='approve'&&!params.workspaceId)fail('INVALID_INPUT');
    const identity=action==='subscription.reply'?{}:action==='subscription.apply'?{sourceHash:await sourceHash(request)}:await actor(request);
    if(action.startsWith('subscription.orderMail.')){
      const {workspaceId,...p_input}=params;
      if(action.endsWith('.set')&&(!p_input.stages||p_input.includeItems===undefined))fail('CONFLICT');
      if(action.endsWith('.set')&&(p_input.mode==='selected')!==(p_input.customerIds.length>0))fail('INVALID_INPUT');
      const data=await call('/rest/v1/rpc/wow_order_mail_settings',{p_user:identity.userId,p_session:identity.sessionId,
        p_workspace:workspaceId,p_input});
      const checked=schema.mail.safeParse(data);
      if(!checked.success||checked.data.workspaceId!==workspaceId.toLowerCase())fail('SERVICE_UNAVAILABLE');
      return checked.data;
    }
    if(action.startsWith('platform.memberApps.')||action.startsWith('subscription.members.')){
      const rpc=action.startsWith('platform.')?'wow_platform_member_apps':'wow_owner_member_apps';
      const data=await call('/rest/v1/rpc/'+rpc,{p_user:identity.userId,p_session:identity.sessionId,
        p_workspace:params.workspaceId,p_account:params.accountId??null,p_denied:params.denied??null,
        p_version:params.version??null,p_offset:params.offset??0});
      const checked=schema.members.safeParse(data);
      if(!checked.success||checked.data.workspaceId!==params.workspaceId.toLowerCase())fail('SERVICE_UNAVAILABLE');
      return checked.data;
    }
    let args=params,deviceSetup;
    if(params.pushToken&&(!params.replyToken||params.app!=='management'))fail('INVALID_INPUT');
    if(params.replyToken){
      // Distinct capabilities. Neither the raw receipt nor setup code goes to PostgREST.
      const {replyToken,pushToken,...data}=params;
      const binding=data.app+'/'+data.requestId.toLowerCase()+'/'+replyToken;
      deviceSetup=await sha256('wow/setup/v1/'+binding);
      args={...data,receiptHash:await sha256('wow/receipt/v1/'+binding)};
      if(action==='subscription.apply')args.deviceClaimHash=await sha256(deviceSetup);
      if(pushToken)try{args.replyNotice=await sealNotice(params,args.receiptHash);}catch{ /* polling remains available */ }
    }
    if(action==='platform.subscriptionRequests.provision'){
      if(params.authorizeOwner&&!params.deliverToDevice)fail('INVALID_INPUT');
      args={id:params.id,subscription:params.subscription,...(params.authorizeOwner?{authorizeOwner:true}:{}),expiresAt:new Date(Date.now()+3600000).toISOString(),
        ...(params.deliverToDevice?{deliverToDevice:true}:{}),claimHash:await sha256(params.setupToken)};
    }
    const data=await call('/rest/v1/rpc/wow_subscription_requests',{p_action:action,p_data:{...args,...identity}});
    if(action==='subscription.reply'){
      const checked=schema.reply.safeParse(data);
      if(!checked.success||checked.data.id!==params.requestId.toLowerCase())fail('SERVICE_UNAVAILABLE');
      if(checked.data.state!=='approved')return checked.data;
      if(!(Date.parse(checked.data.expiresAt)>Date.now()))return {id:checked.data.id,state:'expired'};
      return {...checked.data,setupToken:deviceSetup};
    }
    const output=action==='subscription.status'?schema.status:action==='platform.subscriptionRequests.list'?schema.inbox:
      action==='platform.subscriptionRequests.provision'?schema.provision:schema.receipt;
    const checked=output.safeParse(data);
    if(!checked.success)fail('SERVICE_UNAVAILABLE');
    if((action==='platform.subscriptionRequests.provision'||action==='platform.subscriptionRequests.review')&&
       data.id===params.id.toLowerCase()&&['approved','rejected'].includes(data.state)&&data.replyNotice){
      const task=sendDecision(data);
      if(schedule){try{schedule(task);}catch{await task;}}else await task;
    }
    return action==='subscription.apply'?{id:params.requestId,state:'pending'}:checked.data;
  }
  return async request=>{
    if(request.headers.has('x-wow-order-ticket'))return handleOrder(request,{apiKey:orderMailKey,call,send});
    const origin=request.headers.get('origin');
    const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store',vary:'Origin'};
    try{
      if(origin&&!allowed.has(origin))fail('ORIGIN_DENIED');
      if(origin)headers['access-control-allow-origin']=origin;
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
        'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type, x-client-info','access-control-max-age':'600'}});
      if(request.method!=='POST')fail('METHOD_NOT_ALLOWED');
      return Response.json({...await run(request),ok:true},{headers});
    }catch(error){
      const code=statuses.has(error?.message)?error.message:'SERVICE_UNAVAILABLE';
      return Response.json({ok:false,error:{code,message:code}},{status:statuses.get(code),headers});
    }
  };
}
