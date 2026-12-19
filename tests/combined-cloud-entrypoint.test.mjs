import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,webcrypto,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
const Grant=createRequire(import.meta.url)('../modules/platform/offline/grant.js');

test('the complete repeatable release installs and the production Edge entrypoint dispatches scoped modules and readiness',async(t)=>{
 const release=JSON.parse(await readFile(new URL('../supabase/release.json',import.meta.url),'utf8'));
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const migrations=await Promise.all(release.migrations.map(async name=>(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'))
   .replace(/^create extension if not exists pg_net;$/m,'-- local provider pg_net')
   .replace(/^create extension if not exists pg_cron with schema pg_catalog;$/m,'-- local provider Cron')));
 for(const migration of migrations.slice(1))await db.exec(migration);
 for(const migration of migrations)await db.exec(migration);
 const unprotected=await db.query("select ns.nspname,c.relname from pg_class c join pg_namespace ns on ns.oid=c.relnamespace where c.relkind in ('r','p') and not c.relrowsecurity and ((ns.nspname='public' and c.relname like 'wow\\_%' escape '\\') or ns.nspname like 'wow\\_%' escape '\\')");
 assert.deepEqual(unprotected.rows,[],'every application table has RLS enabled');
 const exposed=await db.query("select ns.nspname,p.proname from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where p.prosecdef and ((ns.nspname='public' and p.proname like 'wow\\_%' escape '\\') or ns.nspname like 'wow\\_%' escape '\\') and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))");
 assert.deepEqual(exposed.rows,[],'privileged application functions are not browser RPCs');
 const w=randomUUID(),uid=randomUUID(),sid=randomUUID();
 await db.query('insert into public.wow_workspaces(id,name) values($1,$2)',[w,'Full release']);
 await db.query('insert into auth.users(id) values($1)',[uid]);
 await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,'release@example.test','release','Release','owner','{}')",[uid,w]);
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,uid]);
 await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sid,uid]);
 const signer=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const signingJwk=await webcrypto.subtle.exportKey('jwk',signer.privateKey),publicJwk={crv:signingJwk.crv,kty:signingJwk.kty,x:signingJwk.x,y:signingJwk.y};
 await db.query('insert into vault.secrets(name,secret) values($1,$2)',['wow_offline_owner_signing_jwk',JSON.stringify(signingJwk)]);
 const originalFetch=globalThis.fetch,originalDeno=globalThis.Deno;let serve,calls=0;
 const ownerProofs=new Set();
 t.after(()=>{globalThis.fetch=originalFetch;if(originalDeno===undefined)delete globalThis.Deno;else globalThis.Deno=originalDeno;});
 const base='https://'+release.projectRef+'.supabase.co';
 const env={SUPABASE_URL:base,SUPABASE_SERVICE_ROLE_KEY:'local-fixture-service',WOW_ALLOWED_ORIGINS:release.productionOrigin};
 globalThis.Deno={env:{get:key=>env[key]},serve:handler=>{serve=handler;}};
 const allowed=new Set(['wow_book_alerts_service','wow_books_service','wow_service','wow_device_session','wow_gallery_service','wow_files_service','wow_chat_service','wow_finance_service','wow_operations_service','wow_assistant_service','wow_customer_auth_service','wow_public_share_service','wow_communications_service']);
 globalThis.fetch=async(url,options)=>{
  calls++;assert.equal(new URL(url).origin,base,'provider fixtures never make an external request');
  const path=new URL(url).pathname;
  if(path==='/auth/v1/user')return Response.json({id:uid,email:'release@example.test',is_anonymous:false});
  if(path==='/auth/v1/admin/generate_link'){
   const body=JSON.parse(options.body);assert.deepEqual(body,{type:'magiclink',email:'release@example.test'});
   assert.equal(options.redirect,'error');const hashed_token=createHash('sha256').update(randomUUID()).digest('hex');ownerProofs.add(hashed_token);
   return Response.json({id:uid,email:'release@example.test',verification_type:'magiclink',hashed_token});
  }
  if(path==='/auth/v1/verify'){
   const body=JSON.parse(options.body);assert.equal(body.type,'email');assert.equal(options.redirect,'error');
   if(!ownerProofs.delete(body.token_hash))return Response.json({message:'Invalid one-time proof'},{status:403});
   const ownerSid=randomUUID();await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[ownerSid,uid]);
   return Response.json({access_token:'header.'+Buffer.from(JSON.stringify({session_id:ownerSid})).toString('base64url')+'.signature',refresh_token:randomUUID(),expires_in:3600});
  }
  const fn=path.split('/').at(-1);
  try{
   if(fn==='wow_books_scope'){
    const b=JSON.parse(options.body);
    assert.equal(options.headers.authorization,'Bearer local-fixture-service');
    return Response.json((await db.query('select public.wow_books_scope($1,$2) v',[b.p_user,b.p_session])).rows[0].v);
   }
   if(fn==='wow_app_require'||fn==='wow_platform_apps'){
    const b=JSON.parse(options.body);
    assert.equal(options.headers.authorization,'Bearer local-fixture-service');
    const result=fn==='wow_app_require'
      ?await db.query('select public.wow_app_require($1,$2,$3) v',[b.p_user,b.p_session,b.p_app])
      :await db.query('select public.wow_platform_apps($1,$2,$3,$4::jsonb) v',[b.p_user,b.p_session,b.p_workspace,b.p_change?JSON.stringify(b.p_change):null]);
    return Response.json(result.rows[0].v);
   }
   if(fn==='wow_operations_health')return Response.json((await db.query('select public.wow_operations_health() v')).rows[0].v);
   if(fn==='wow_relay_enabled')return Response.json((await db.query('select public.wow_relay_enabled() v')).rows[0].v);
   if(fn==='wow_password_login_version')return Response.json((await db.query('select public.wow_password_login_version($1) v',[JSON.parse(options.body).p_user])).rows[0].v);
   if(fn==='wow_offline_owner_signing_key'){
    assert.deepEqual(JSON.parse(options.body),{});assert.equal(options.headers.authorization,'Bearer local-fixture-service');
    return Response.json((await db.query('select public.wow_offline_owner_signing_key() v')).rows[0].v);
   }
   assert(allowed.has(fn),'unexpected provider route '+path);
   const body=JSON.parse(options.body);
   return Response.json((await db.query('select public.'+fn+'($1,$2::jsonb) v',[body.p_action,JSON.stringify(body.p_data)])).rows[0].v);
  }catch(error){return Response.json({code:error.code,message:error.message,details:error.detail},{status:400});}
 };
 await import('../supabase/functions/wow-cloud/index.ts');assert.equal(typeof serve,'function');
 const catalog=await db.query('select permission from public.wow_permission_catalog order by permission');
 assert.deepEqual(catalog.rows.map(row=>row.permission),globalThis.WFAccountPolicy.permissionKeys.slice().sort(),'SQL and application capabilities have one exact catalog');
 let jwt='header.'+Buffer.from(JSON.stringify({session_id:sid})).toString('base64url')+'.signature';
 const call=(action,body={},authenticated=true)=>serve(new Request(base+'/functions/v1/wow-cloud',{method:'POST',headers:{'content-type':'application/json',origin:release.productionOrigin,...(authenticated?{authorization:'Bearer '+jwt}:{})},body:JSON.stringify({action,...body})}));
 assert.equal((await serve(new Request(base+'/functions/v1/wow-cloud/health'))).status,503,'a project without a heartbeat is not ready');
 for(const action of ['books.read','books.grant','books.transfer','gallery.snapshot','chat.rooms','files.list','finance.list','payroll.list','metals.list','assistant.status','assistant.botStatus','assistant.botReply','assistant.botTranscribe','operations.snapshot','offline.ownerGrant','offline.memberGrant','customerAuth.snapshot','gallery.share.status','communications.status','auth.ownerActivationLink']){
  const count=calls;assert.equal((await call(action,{},false)).status,401,action);assert.equal(calls,count,'unauthenticated input never reaches provider services');
 }
 const blank=await call('books.read',{});assert.equal(blank.status,200);assert.equal((await blank.json()).company,null);
 await db.query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[w]);
 const cmd=randomUUID(),input={commandId:cmd,name:'WOW SEHPA',logo:'',hidden:false,manageOnly:true};
 const first=await call('books.create',input);assert.equal(first.status,200);
 const fresh=await first.json();assert.equal(fresh.company.name,input.name);assert.deepEqual(fresh.boxes,[]);assert.deepEqual(fresh.entries,[]);
 assert.equal((await (await call('books.create',input)).json()).company.id,fresh.company.id);
 const alerts=await (await call('books.alerts',{})).json();
 assert.equal(alerts.companyId,fresh.company.id);assert.equal(alerts.unread,1);assert.equal(alerts.items.length,1);
 assert.equal((await (await call('books.seen',{through:alerts.latest})).json()).unread,0);
 assert.equal((await (await call('books.mute',{muted:true})).json()).muted,true);
 assert.equal((await (await call('books.alerts',{after:alerts.latest})).json()).items.length,0);
 for(const [action,data] of [['books.mute',{muted:'yes'}],['books.seen',{through:1}],['books.badge',{manageOnly:true}],['books.alerts',{companyId:randomUUID()}]])assert.equal((await call(action,data)).status,422);
 assert.equal((await call('books.read',{workspaceId:randomUUID()})).status,422);
 assert.equal((await call('books.purchase',{box:randomUUID(),amount:'-5',day:'2026-12-20',commandId:randomUUID()})).status,422);
 for(const [action,body] of [['gallery.snapshot',{}],['chat.init',{}],['files.list',{}],['finance.list',{tab:'boxes'}],['payroll.list',{tab:'resources'}],['metals.list',{tab:'holdings'}],['assistant.status',{}],['operations.check',{}],['customerAuth.snapshot',{}],['gallery.share.status',{}],['communications.status',{}]]){
  const response=await call(action,body),value=await response.json();assert.equal(response.status,200,action+': '+JSON.stringify(value));
  assert.equal(value.ok,true);if(action==='assistant.status')assert.equal(value.provider.configured,false,'absence of provider secrets stays explicit');
 }
 assert.equal((await call('platform.company.apps.get',{workspaceId:w})).status,403);
 await db.query('insert into public.wow_platform_owners(user_id) values($1)',[uid]);
 const setChat=(enabled,revision)=>call('platform.company.apps.set',{workspaceId:w,change:{appId:'chat',enabled,revision,blockedRoles:[],confirmed:true}});
 const directory=await (await call('platform.company.apps.get',{workspaceId:w})).json();
 assert.ok(directory.apps.find(a=>a.appId==='chat').enabled);
 assert.equal((await setChat(false,0)).status,200);
 assert.equal((await setChat(true,0)).status,409);
 for(const name of ['assistant.botStatus','chat.init','offline.memberGrant','offline.ownerGrant']){
   const result=await call(name);
   assert.equal(result.status,403,name);assert.equal((await result.json()).error.code,'APP_ACCESS_DENIED');
 }
 assert.equal((await call('gallery.snapshot')).status,200);
 assert.equal((await setChat(true,1)).status,200);
 await db.query('delete from public.wow_platform_owners where user_id=$1',[uid]);
 const botStatusResponse=await call('assistant.botStatus');
 assert.equal(botStatusResponse.status,200);
 assert.deepEqual(await botStatusResponse.json(),{ok:true,dailyLimit:12,usedToday:0,
  provider:{configured:false,webSearchConfigured:false,transcriptionConfigured:false,lastSuccessAt:null}});
 for(const [action,body,code] of [
  ['assistant.botReply',{requestId:randomUUID(),lang:'ar',message:'كيف أبدأ؟'},'AI_NOT_CONFIGURED'],
  ['assistant.botTranscribe',{requestId:randomUUID(),lang:'ar',audio:''},'AI_TRANSCRIPTION_NOT_CONFIGURED']
 ]){
  const response=await call(action,body);assert.equal(response.status,503);
  assert.equal((await response.json()).error.code,code);
 }
 const options=await call('auth.customerOptions',{workspaceId:w},false);
 assert.equal(options.status,200);assert.deepEqual(await options.json(),{ok:true,registrationEnabled:false,recoveryEnabled:false});
 const ownerLinkResponse=await call('auth.ownerActivationLink'),ownerLink=await ownerLinkResponse.json();assert.equal(ownerLinkResponse.status,200);
 const ownerProof=JSON.parse(Buffer.from(new URL(ownerLink.url).hash.slice('#wf-owner-activate='.length),'base64url').toString());
 const ownerActivationResponse=await call('auth.activateOwner',{...ownerProof,installationProof:'a'.repeat(64)},false),ownerActivation=await ownerActivationResponse.json();
 assert.equal(ownerActivationResponse.status,200);assert.equal(ownerActivation.identity.currentAccount.id,uid);assert.equal(ownerActivation.workspaceId,w);
 assert.equal((await call('auth.activateOwner',{...ownerProof,installationProof:'a'.repeat(64)},false)).status,401,'a consumed activation proof cannot open another session');
 const publicResponse=await serve(new Request(base+'/functions/v1/wow-cloud/public-share/'+randomUUID()+'/metadata'));
 assert.equal(publicResponse.status,503,'public publication stays disabled without the verified same-origin route');
 assert.equal((await serve(new Request(base+'/functions/v1/wow-cloud/mail-webhook'))).status,405);
 const unknownWebhook=await serve(new Request(base+'/functions/v1/wow-cloud/mail-webhook',{method:'POST',body:'{}'}));
 assert.notEqual(unknownWebhook.status,200,'an unsigned callback cannot acknowledge email delivery');
 const health=await serve(new Request(base+'/functions/v1/wow-cloud/health'));assert.equal(health.status,200);
 const readiness=await health.json();assert.equal(typeof readiness.turnConfigured,'boolean');assert.equal(readiness.androidPushConfigured,false,'an unconfigured sender is reported as unavailable');assert.deepEqual(readiness.statementChannels,{email:false,whatsapp:false});
 assert.deepEqual(Object.keys(readiness).sort(),['androidPushConfigured','checkedAt','ok','orderSmsConfigured','service','statementChannels','turnConfigured','turnProvider'],'readiness has no workspace or credential data');
 assert.equal(readiness.turnProvider,null,'unconfigured media relay has no inferred provider');
 for(const [variant,settings,managedEnabled,provider] of [
   ['coturn',{WOW_TURN_URLS:'turns:relay.example.test:5349?transport=tcp',WOW_TURN_SHARED_SECRET:'c'.repeat(64),WOW_CF_TURN_KEY_ID:'a'.repeat(32),WOW_CF_TURN_API_TOKEN:'b'.repeat(40)},true,'coturn'],
   ['managed',{WOW_CF_TURN_KEY_ID:'a'.repeat(32),WOW_CF_TURN_API_TOKEN:'b'.repeat(40)},true,'cloudflare'],
   ['disabled',{WOW_CF_TURN_KEY_ID:'a'.repeat(32),WOW_CF_TURN_API_TOKEN:'b'.repeat(40)},false,null]
 ]){
   for(const key of ['WOW_TURN_URLS','WOW_TURN_SHARED_SECRET','WOW_CF_TURN_KEY_ID','WOW_CF_TURN_API_TOKEN'])delete env[key];
   Object.assign(env,settings);
   await db.query('update public.wow_platform_relay_settings set enabled=$1 where singleton',[managedEnabled]);
   await import('../supabase/functions/wow-cloud/index.ts?readiness='+variant);
   const response=await serve(new Request(base+'/functions/v1/wow-cloud/health')),body=await response.json();
   assert.equal(response.status,200);assert.equal(body.turnProvider,provider,variant);
   assert.equal(body.turnConfigured,provider!==null,variant);
   assert.deepEqual(Object.keys(body).sort(),['androidPushConfigured','checkedAt','ok','orderSmsConfigured','service','statementChannels','turnConfigured','turnProvider'],'public health never includes TURN credentials or host');
 }
 const count=calls;assert.equal((await call('wow_storage_maintenance',{p_action:'claim'})).status,400);assert.equal(calls,count,'private maintenance RPCs are not app actions');
 const devicePair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 const device={privateKey:devicePair.privateKey,publicJwk:await webcrypto.subtle.exportKey('jwk',devicePair.publicKey)};
 const grantConfig={origin:release.productionOrigin,endpoint:base+'/functions/v1/wow-cloud',permissionKeys:globalThis.WFAccountPolicy.permissionKeys,
  pin:createHash('sha256').update(JSON.stringify(publicJwk)).digest('base64url')};
 const who={localOwner:'account_'+'a'.repeat(32),localEpoch:1};
 const proof=await Grant.enrollment(device,grantConfig,who,webcrypto,Date.now);
 assert.equal((await call('offline.ownerGrant',proof)).status,401,'first device enrollment retires legacy sessions');
 jwt=ownerActivation.session.access_token;
 const grantResponse=await call('offline.ownerGrant',proof),envelope=await grantResponse.json();
 assert.equal(grantResponse.status,200);assert(!JSON.stringify(envelope).includes(signingJwk.d),'private signer material never leaves Edge');
 await Grant.verify(envelope,grantConfig,device,{...who,user:uid,workspace:w,serverEpoch:1},webcrypto,Date.now);
 const afterGrant=calls;assert.equal((await call('wow_offline_owner_signing_key')).status,400);assert.equal(calls,afterGrant,'private signer lookup is not an app action');
 assert.equal((await serve(new Request(base+'/functions/v1/wow-cloud/health',{method:'POST'}))).status,405);
});
