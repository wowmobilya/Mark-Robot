import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler,sha256} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createPlatformActions} from '../supabase/functions/wow-cloud/modules/platform-companies.mjs';
import {createCustomerAuthActions,createCustomerAuthProvider} from '../supabase/functions/wow-cloud/modules/customer-auth.mjs';
import {createFounderActivation} from '../supabase/functions/wow-cloud/modules/founder-activation.mjs';

const origin='https://admin.fixture.invalid',project='https://auth.fixture.invalid';
const newPassword='fixture-new-password-267';
const oldPassword='fixture-old-password-267';
const token=actor=>'fixture.'+Buffer.from(JSON.stringify({session_id:actor.sessionId})).toString('base64url')+'.signature';

async function fixture(t){
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  for(const name of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(name));
  const home=randomUUID(),workspaceId=randomUUID(),otherWorkspace=randomUUID(),actors=new Map(),passwords=new Map();
  for(const id of [home,workspaceId,otherWorkspace])await db.query('insert into wow_workspaces(id,name) values($1,$2)',[id,id]);
  async function account(workspace,role='sales',status='active'){
    const userId=randomUUID(),sessionId=randomUUID(),email=userId+'@fixture.example';
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role,status) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,email,userId.slice(0,8),role,status]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const actor={userId,sessionId};actors.set(token(actor),actor);passwords.set(userId,oldPassword);return actor;
  }
  const founder=await account(home,'owner'),owner=await account(workspaceId,'owner'),worker=await account(workspaceId),customer=await account(workspaceId,'customer');
  await db.query('insert into wow_platform_owners(user_id) values($1)',[founder.userId]);
  await db.query('insert into wow_account_installations(account_id,digest) values($1,$3),($2,$3)',[owner.userId,worker.userId,'a'.repeat(64)]);
  const providerCalls=[],rpcBodies=[];let providerMode='success',rpcMode='success',loginVerified=null,providerUpdating=null;
  const remote=createRestDependencies({url:project,serviceKey:'sb_secret_fixture',fetch:async(raw,options)=>{
    const url=new URL(raw),body=options.body?JSON.parse(options.body):{};
    if(url.pathname==='/auth/v1/user'){
      const actor=actors.get(options.headers.authorization?.replace(/^Bearer /,''));
      if(actor&&options.method==='PUT'){
        assert.deepEqual(Object.keys(body),['password']);
        providerCalls.push({userId:actor.userId,password:body.password,own:true});
        await providerUpdating?.();
        if(providerMode==='timeout')throw new TypeError('Network timeout');
        if(providerMode==='unavailable')return Response.json({message:'Provider unavailable'},{status:503});
        if(['invalid','invalid400'].includes(providerMode))return Response.json({message:'Password rejected'},{status:providerMode==='invalid400'?400:422});
        passwords.set(actor.userId,body.password);
      }
      return actor?Response.json((await db.query('select id,email,email_confirmed_at,is_anonymous from auth.users where id=$1',[actor.userId])).rows[0]):Response.json({message:'Invalid session'},{status:401});
    }
    if(url.pathname==='/auth/v1/token'){
      const user=(await db.query('select id from auth.users where email=$1',[body.email])).rows[0];
      if(!user||passwords.get(user.id)!==body.password)return Response.json({message:'Invalid credentials'},{status:401});
      await loginVerified?.();
      const actor={userId:user.id,sessionId:randomUUID()};actors.set(token(actor),actor);
      await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[actor.sessionId,actor.userId]);
      return Response.json({access_token:token(actor),refresh_token:'fixture-refresh',user:{id:user.id}});
    }
    if(url.pathname==='/auth/v1/logout')return Response.json({});
    if(url.pathname==='/auth/v1/verify'){
      assert.equal(body.type,'recovery');return Response.json({access_token:token(owner),user:{id:owner.userId}});
    }
    if(url.pathname==='/rest/v1/rpc/wow_books_scope')return Response.json((await db.query('select public.wow_books_scope($1,$2) as value',[body.p_user,body.p_session])).rows[0].value);
    if(url.pathname==='/rest/v1/rpc/wow_password_recovery_consume'){
      try{return Response.json((await db.query('select wow_password_recovery_consume($1,$2,$3) result',[body.p_request,body.p_owner,body.p_email])).rows[0].result);}
      catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
    }
    if(url.pathname==='/rest/v1/rpc/wow_password_login_version'){
      try{return Response.json((await db.query('select public.wow_password_login_version($1) result',[body.p_user])).rows[0].result);}
      catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
    }
    if(url.pathname==='/rest/v1/rpc/wow_password_rotation_complete'){
      rpcBodies.push(body);
      try{return Response.json((await db.query('select public.wow_password_rotation_complete($1,$2,$3,$4,$5) result',
        [body.p_actor,body.p_workspace,body.p_account,body.p_operation,body.p_outcome])).rows[0].result);}
      catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
    }
    if(['/rest/v1/rpc/wow_service','/rest/v1/rpc/wow_device_session'].includes(url.pathname)){
      const fn=url.pathname.endsWith('wow_service')?'wow_service':'wow_device_session';
      try{return Response.json((await db.query('select public.'+fn+'($1,$2::jsonb) result',[body.p_action,JSON.stringify(body.p_data)])).rows[0].result);}
      catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
    }
    if(url.pathname==='/rest/v1/rpc/wow_platform_account_password'){
      rpcBodies.push(body);
      if(rpcMode==='wrong-account')return Response.json({workspaceId:body.p_workspace,accountId:randomUUID()});
      try{return Response.json((await db.query('select public.wow_platform_account_password($1,$2,$3,$4,$5) result',
        [body.p_user,body.p_session,body.p_workspace,body.p_account,body.p_confirmed])).rows[0].result);}
      catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
    }
    if(url.pathname.startsWith('/auth/v1/admin/users/')){
      assert.equal(options.method,'PUT');assert.deepEqual(Object.keys(body),['password']);
      const userId=url.pathname.split('/').at(-1);
      const state=(await db.query('select session_version,(select count(*) from wow_sessions s where s.account_id=a.id and s.closed_at is null) open_sessions from wow_accounts a where a.id=$1',[userId])).rows[0];
      assert(Number(state.session_version)>1,'Application epoch must be revoked before contacting Auth');
      assert.equal(Number(state.open_sessions),0,'Existing app sessions must close before contacting Auth');
      providerCalls.push({userId,password:body.password});
      await providerUpdating?.();
      if(providerMode==='timeout')throw new TypeError('Network timeout');
      if(providerMode==='timeout408')return Response.json({message:'Gateway timeout'},{status:408});
      if(providerMode==='closed499')return Response.json({message:'Client closed request'},{status:499});
      if(providerMode==='unavailable')return Response.json({message:'Provider unavailable'},{status:503});
      if(providerMode==='invalid')return Response.json({message:'Password rejected'},{status:422});
      if(providerMode!=='wrong-user')passwords.set(userId,body.password);
      return Response.json({id:providerMode==='wrong-user'?randomUUID():userId});
    }
    assert.fail('Unexpected provider request '+url.pathname);
  }});
  const customerProvider=createCustomerAuthProvider({url:project,serviceKey:'sb_secret_fixture',fetch:async(raw,options)=>{
    const url=new URL(raw),body=options.body?JSON.parse(options.body):{};
    if(url.pathname==='/auth/v1/verify')return Response.json({access_token:token(customer),user:{id:customer.userId}});
    if(url.pathname==='/auth/v1/logout')return Response.json({});
    assert.equal(url.pathname,'/rest/v1/rpc/wow_customer_auth_service');
    try{return Response.json((await db.query('select wow_customer_auth_service($1,$2::jsonb) result',[body.p_action,body.p_data])).rows[0].result);}
    catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
  }});
  const customerAuth=createCustomerAuthActions({...remote,provider:customerProvider,origins:[origin],enabled:true});
  const ownerRecovery=createFounderActivation({...remote,origin,enabled:true});
  const handler=createHandler({...remote,origins:[origin],moduleActions:createPlatformActions(remote),publicActions:{...customerAuth.publicActions,...ownerRecovery.publicActions}});
  async function run(body={},actor=founder){
    const response=await handler(new Request(project+'/functions/v1/wow-cloud',{method:'POST',headers:{Origin:origin,'content-type':'application/json',...(actor?{Authorization:'Bearer '+token(actor)}:{})},
      body:JSON.stringify({action:'platform.company.setAccountPassword',workspaceId,accountId:worker.userId,newPassword,confirmed:true,...body})}));
    return {status:response.status,body:await response.json()};
  }
  const login=async(body={})=>{
    const response=await handler(new Request(project+'/functions/v1/wow-cloud',{method:'POST',headers:{Origin:origin,'content-type':'application/json'},
      body:JSON.stringify({action:'auth.signIn',workspaceId,username:worker.userId.slice(0,8),password:oldPassword,installationProof:'b'.repeat(64),...body})}));
    return {status:response.status,body:await response.json()};
  };
  async function recovery(){
    const requestId=randomUUID(),challenge='x'.repeat(43),challengeHash=await sha256(challenge),email=customer.userId+'@fixture.example';
    await db.query('insert into wow_customer.settings(workspace_id,recovery_enabled) values($1,true) on conflict(workspace_id) do update set recovery_enabled=true',[workspaceId]);
    await db.query("insert into wow_customer.profiles(account_id,workspace_id,company,country,calling_code,phone) values($1,$2,'Fixture','TR','+90','5551234567') on conflict do nothing",[customer.userId,workspaceId]);
    await db.query("insert into wow_customer.requests(id,workspace_id,kind,email,email_hash,origin,account_id,challenge_hash) values($1,$2,'recover',$3,$4,$5,$6,$7)",[requestId,workspaceId,email,await sha256(email),origin,customer.userId,challengeHash]);
    return {requestId,challenge,challengeHash};
  }
  return {db,run,login,account,recovery,founder,owner,worker,customer,home,workspaceId,otherWorkspace,providerCalls,rpcBodies,
    onLoginVerified:fn=>{loginVerified=fn;},onProviderUpdating:fn=>{providerUpdating=fn;},setProviderMode:value=>{providerMode=value;},setRpcMode:value=>{rpcMode=value;}};
}

test('a login that verified the old password before reset cannot open a late provider session after completion',async t=>{
  const f=await fixture(t);
  await f.db.query('delete from wow_account_installations where account_id=$1',[f.worker.userId]);
  let entered,release;const reached=new Promise(resolve=>{entered=resolve;}),hold=new Promise(resolve=>{release=resolve;});
  f.onLoginVerified(async()=>{entered();await hold;});
  const login=f.login({expectedSessionVersion:999});await reached;
  assert.equal((await f.run()).status,200);release();
  const result=await login;assert.equal(result.status,401);assert.equal(result.body.error.code,'SESSION_REVOKED');
  assert.equal((await f.db.query('select count(*)::int n from wow_sessions where account_id=$1 and closed_at is null',[f.worker.userId])).rows[0].n,0);
});

test('self password change preserves the verified current session for existing clients',async t=>{
  const f=await fixture(t);
  const extra=randomUUID();await f.db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[extra,f.worker.userId]);
  const changed=await f.run({action:'accounts.changePassword',currentPassword:oldPassword},f.worker);
  assert.equal(changed.status,200);assert.equal(changed.body.identity.currentAccount.id,f.worker.userId);
  assert.equal(f.providerCalls.at(-1).own,true);
  const state=(await f.db.query('select s.closed_at,s.session_version=a.session_version current from wow_sessions s join wow_accounts a on a.id=s.account_id where session_id=$1',[f.worker.sessionId])).rows[0];
  assert.deepEqual(state,{closed_at:null,current:true});
  assert((await f.db.query('select closed_at from wow_sessions where session_id=$1',[extra])).rows[0].closed_at);
});

test('self password completion cannot revive a session independently revoked while Auth was updating',async t=>{
  const f=await fixture(t);
  f.onProviderUpdating(async()=>{
    const revoked=await f.run({action:'accounts.revokeSessions',accountId:f.worker.userId},f.owner);
    assert.equal(revoked.status,200);
  });
  const changed=await f.run({action:'accounts.changePassword',currentPassword:oldPassword},f.worker);
  assert.equal(changed.status,401);assert.equal(changed.body.error.code,'SESSION_REVOKED');
  await assert.rejects(f.db.query("select wow_service('session.snapshot',$1::jsonb)",[f.worker]),/SESSION_REVOKED/);
  assert((await f.db.query('select closed_at from wow_sessions where session_id=$1',[f.worker.sessionId])).rows[0].closed_at);
  assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.worker.userId])).rows[0].outcome,'changed');
});

test('definitive own-password policy failures release the fence and retain the current session',async t=>{
  const f=await fixture(t);
  for(const mode of ['invalid400','invalid']){
    f.setProviderMode(mode);
    const changed=await f.run({action:'accounts.changePassword',currentPassword:oldPassword},f.worker);
    assert.equal(changed.status,422);assert.equal(changed.body.error.code,'INVALID_PASSWORD');
    const state=(await f.db.query("select wow_service('session.snapshot',$1::jsonb) result",[f.worker])).rows[0].result;
    assert.equal(state.identity.currentAccount.id,f.worker.userId);
    assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.worker.userId])).rows[0].outcome,'rejected');
  }
});

test('SQL-first rollout rejects legacy password and recovery mutations before creating a fence',async t=>{
  const f=await fixture(t),request=await f.recovery();
  await assert.rejects(f.db.query("select wow_service('accounts.passwordBegin',$1::jsonb)",[{...f.owner,accountId:f.worker.userId}]),/SERVICE_UNAVAILABLE/);
  await assert.rejects(f.db.query("select wow_customer_auth_service('claim',$1::jsonb)",[{...f.customer,workspaceId:f.workspaceId,origin,requestId:request.requestId,challengeHash:request.challengeHash,lease:randomUUID()}]),/SERVICE_UNAVAILABLE/);
  assert.equal((await f.db.query('select count(*)::int n from wow_password_rotations')).rows[0].n,0);
  assert.equal((await f.db.query('select count(*)::int n from wow_accounts where session_version<>1')).rows[0].n,0);
  assert.equal((await f.db.query('select state from wow_customer.requests where id=$1',[request.requestId])).rows[0].state,'requested');
  assert.equal((await f.db.query("select has_function_privilege('service_role','public.wow_owner_recovery_consume(uuid,uuid,text)','execute') allowed")).rows[0].allowed,false);
  await assert.rejects(f.db.query('select wow_owner_recovery_consume($1,$2,$3)',[randomUUID(),f.owner.userId,f.owner.userId+'@fixture.example']),/SERVICE_UNAVAILABLE/);
  await f.db.exec(await readFile(new URL('../supabase/modules/platform-account-password.sql',import.meta.url),'utf8'));
  assert.equal((await f.run()).status,200,'The migration can be applied again and the matching Edge protocol remains usable');
});

test('customer recovery and company-owner password assignment share one provider-write fence',async t=>{
  const f=await fixture(t),request=await f.recovery();
  f.onProviderUpdating(async()=>{
    const reset=await f.run({action:'accounts.setPassword',accountId:f.customer.userId,password:newPassword},f.owner);
    assert.equal(reset.status,409);assert.equal(reset.body.error.code,'PASSWORD_RESET_PENDING');
  });
  const result=await f.run({action:'auth.customerVerify',requestId:request.requestId,challenge:request.challenge,tokenHash:'x'.repeat(64),password:newPassword},null);
  assert.equal(result.status,200);assert.equal(result.body.completed,true);
  assert.equal(f.providerCalls.length,1);assert.equal(f.providerCalls[0].userId,f.customer.userId);
  assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.customer.userId])).rows[0].outcome,'changed');
  assert.equal((await f.db.query('select state from wow_customer.requests where id=$1',[request.requestId])).rows[0].state,'complete');
  assert((await f.db.query('select closed_at from wow_sessions where session_id=$1',[f.customer.sessionId])).rows[0].closed_at);
  const later=await f.recovery();
  f.onProviderUpdating(async()=>{
    const recovery=await f.run({action:'auth.customerVerify',requestId:later.requestId,challenge:later.challenge,tokenHash:'x'.repeat(64),password:newPassword},null);
    assert.equal(recovery.status,409);assert.equal(recovery.body.error.code,'PASSWORD_RESET_PENDING');
  });
  assert.equal((await f.run({action:'accounts.setPassword',accountId:f.customer.userId,password:newPassword},f.owner)).status,200);
  assert.equal(f.providerCalls.length,2,'Recovery never starts a second provider write while the owner assignment is pending');
  assert.equal((await f.db.query('select state from wow_customer.requests where id=$1',[later.requestId])).rows[0].state,'requested');
});

test('owner email recovery and founder assignment share the same bound provider-write fence',async t=>{
  const f=await fixture(t),requestId=randomUUID();
  await f.db.query('insert into wow_owner_recovery_requests(id,workspace_id,owner_id,session_version) values($1,$2,$3,1)',[requestId,f.workspaceId,f.owner.userId]);
  f.onProviderUpdating(async()=>{
    const reset=await f.run({accountId:f.owner.userId});assert.equal(reset.status,409);assert.equal(reset.body.error.code,'PASSWORD_RESET_PENDING');
  });
  const result=await f.run({action:'auth.platformOwnerRecovery',requestId,tokenHash:'x'.repeat(64)},null);
  assert.equal(result.status,200);assert.equal(result.body.changed,true);assert.equal(f.providerCalls.length,1);
  assert.equal(f.providerCalls[0].userId,f.owner.userId);
  assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.owner.userId])).rows[0].outcome,'changed');
  assert((await f.db.query('select consumed_at from wow_owner_recovery_requests where id=$1',[requestId])).rows[0].consumed_at);
  assert((await f.db.query('select closed_at from wow_sessions where session_id=$1',[f.owner.sessionId])).rows[0].closed_at);
});

test('receipt finalization is scoped, idempotent, and cannot finalize a newer provider write',async t=>{
  const f=await fixture(t);
  const begin=async()=> (await f.db.query("select wow_service('accounts.passwordBegin',$1::jsonb) result",[{...f.owner,accountId:f.worker.userId,passwordProtocol:1}])).rows[0].result;
  const finish=(receipt,actor=f.owner.userId,outcome='changed')=>f.db.query('select wow_password_rotation_complete($1,$2,$3,$4,$5) result',[actor,receipt.workspaceId,receipt.accountId,receipt.operationId,outcome]);
  const first=await begin();
  const concurrent=await f.run();assert.equal(concurrent.status,409);assert.equal(f.providerCalls.length,0);
  await assert.rejects(finish(first,f.founder.userId),/ACCESS_DENIED/);
  await finish(first);
  const version=Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version);
  await finish(first);
  assert.equal(Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version),version);
  const second=await begin();assert.notEqual(second.operationId,first.operationId);
  await assert.rejects(finish(first),/ACCESS_DENIED/);
  assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.worker.userId])).rows[0].outcome,'pending');
  await finish(second,f.owner.userId,'unconfirmed');
  await assert.rejects(begin(),/PASSWORD_RESET_PENDING/);
  await finish(second,f.owner.userId,'rejected');
  assert.equal((await f.db.query('select outcome from wow_password_rotations where account_id=$1',[f.worker.userId])).rows[0].outcome,'rejected');
});

test('pending rotation blocks concurrent passwords and session opens; completion rejects delayed or unfenced opens',async t=>{
  const f=await fixture(t);let duringVersion,lateSession;
  await f.db.query('delete from wow_account_installations where account_id=$1',[f.worker.userId]);
  f.onProviderUpdating(async()=>{
    duringVersion=Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version);
    const concurrent=await f.run();assert.equal(concurrent.status,409);assert.equal(concurrent.body.error.code,'PASSWORD_RESET_PENDING');
    const login=await f.login();assert.equal(login.status,401);assert.equal(login.body.error.code,'AUTH_REQUIRED');
    lateSession=randomUUID();await f.db.query('insert into auth.sessions(id,user_id) values($1,$2)',[lateSession,f.worker.userId]);
    await assert.rejects(f.db.query("select wow_service('session.open',$1::jsonb)",[{userId:f.worker.userId,sessionId:lateSession,expectedSessionVersion:duringVersion}]),/PASSWORD_RESET_PENDING/);
    await assert.rejects(f.db.query("select wow_service('accounts.passwordBegin',$1::jsonb)",[{userId:f.owner.userId,sessionId:f.owner.sessionId,accountId:f.worker.userId,passwordProtocol:1}]),/PASSWORD_RESET_PENDING/);
  });
  assert.equal((await f.run()).status,200);assert.equal(f.providerCalls.length,1);
  const open=data=>f.db.query("select wow_service('session.open',$1::jsonb)",[{userId:f.worker.userId,sessionId:lateSession,...data}]);
  await assert.rejects(open({expectedSessionVersion:duringVersion}),/SESSION_REVOKED/);
  await assert.rejects(open({}),/SESSION_REVOKED/);
  const fresh=await f.login({password:newPassword,expectedSessionVersion:999});
  assert.equal(fresh.status,200,'The server captures a fresh epoch and ignores the injected browser value');
});

test('founder can set a bound owner or worker password after target-only session revocation',async t=>{
  const f=await fixture(t);
  for(const target of [f.worker,f.owner]){
    const result=await f.run({accountId:target.userId,userId:f.customer.userId,sessionId:f.customer.sessionId});
    assert.equal(result.status,200);
    assert.deepEqual(result.body,{ok:true,changed:true,sessionsRevoked:true,workspaceId:f.workspaceId,accountId:target.userId});
    assert.deepEqual(f.providerCalls.at(-1),{userId:target.userId,password:newPassword});
    assert(!JSON.stringify(f.rpcBodies).includes(newPassword),'The password must not enter database RPC payloads');
    assert(!JSON.stringify(result.body).includes(newPassword),'The response must never echo the password');
  }
  const pending=await f.account(f.workspaceId,'owner','suspended');
  assert.equal((await f.run({accountId:pending.userId})).status,200);
  assert.equal((await f.db.query('select status from wow_accounts where id=$1',[pending.userId])).rows[0].status,'suspended');
  for(const actor of [f.founder,f.customer]){
    assert.equal(Number((await f.db.query('select session_version from wow_accounts where id=$1',[actor.userId])).rows[0].session_version),1);
    assert.equal((await f.db.query('select closed_at from wow_sessions where session_id=$1',[actor.sessionId])).rows[0].closed_at,null);
  }
  assert.equal((await f.db.query('select count(*)::int n from wow_account_installations where account_id=any($1::uuid[])',[[f.owner.userId,f.worker.userId]])).rows[0].n,2);
  const audit=(await f.db.query("select actor_id,target_id,action,details,reason from wow_audit where action='platform.account.password_reset_requested' order by id")).rows;
  assert.equal(audit.length,3);assert(audit.every(row=>row.actor_id===f.founder.userId));assert(!JSON.stringify(audit).includes(newPassword));
  const privilege=(await f.db.query("select has_function_privilege('anon','public.wow_platform_account_password(uuid,uuid,uuid,uuid,boolean)','execute') anon,has_function_privilege('authenticated','public.wow_platform_account_password(uuid,uuid,uuid,uuid,boolean)','execute') authenticated,has_function_privilege('service_role','public.wow_platform_account_password(uuid,uuid,uuid,uuid,boolean)','execute') service")).rows[0];
  assert.deepEqual(privilege,{anon:false,authenticated:false,service:true});
});

test('password reset denies spoofing, forbidden targets and revoked founder sessions before Auth mutation',async t=>{
  const f=await fixture(t);
  assert.equal((await f.run({},null)).status,401);
  for(const body of [{confirmed:false},{confirmed:'true'},{workspaceId:'invalid'},{accountId:'invalid'},{newPassword:'short'},{newPassword:'x'.repeat(129)}])assert.equal((await f.run(body)).status,422);
  assert.equal((await f.run({userId:f.founder.userId,sessionId:f.founder.sessionId},f.worker)).status,403);
  assert.equal((await f.run({workspaceId:f.otherWorkspace})).status,403);
  assert.equal((await f.run({accountId:f.customer.userId})).status,403);
  assert.equal((await f.run({workspaceId:f.home,accountId:f.founder.userId})).status,403);
  const otherFounder=await f.account(f.workspaceId,'owner');
  await f.db.query('insert into wow_platform_owners(user_id,active) values($1,false)',[otherFounder.userId]);
  assert.equal((await f.run({accountId:otherFounder.userId})).status,403);
  for(const state of ['revoked','deleted']){
    const target=await f.account(f.workspaceId,'sales',state);
    assert.equal((await f.run({accountId:target.userId})).status,403);
  }
  const expired=await f.account(f.workspaceId);
  await f.db.query("update wow_accounts set expires_at=now()-interval '1 hour' where id=$1",[expired.userId]);
  assert.equal((await f.run({accountId:expired.userId})).status,403);
  const nonOwnerFounder=await f.account(f.home,'manager');
  await f.db.query('insert into wow_platform_owners(user_id) values($1)',[nonOwnerFounder.userId]);
  await f.db.query("update wow_sessions set started_at=now()-interval '9 hours' where session_id=$1",[nonOwnerFounder.sessionId]);
  assert.equal((await f.run({},nonOwnerFounder)).status,403);
  await f.db.query("update wow_sessions set started_at=now(),last_active_at=now()-interval '31 minutes' where session_id=$1",[nonOwnerFounder.sessionId]);
  assert.equal((await f.run({},nonOwnerFounder)).status,403);
  for(const change of ["email='changed@example.invalid'","is_anonymous=true","deleted_at=now()","banned_until=now()+interval '1 day'"]){
    const target=await f.account(f.workspaceId);
    await f.db.query('update auth.users set '+change+' where id=$1',[target.userId]);
    assert.equal((await f.run({accountId:target.userId})).status,403);
  }
  await f.db.query("update wow_workspaces set status='suspended' where id=$1",[f.workspaceId]);
  assert.equal((await f.run()).status,403);
  await f.db.query("update wow_workspaces set status='active' where id=$1",[f.workspaceId]);
  await f.db.query('update wow_sessions set closed_at=now() where session_id=$1',[f.founder.sessionId]);
  assert.equal((await f.run()).status,403);
  await f.db.query('update wow_sessions set closed_at=null where session_id=$1',[f.founder.sessionId]);
  await f.db.query('update wow_accounts set session_version=session_version+1 where id=$1',[f.founder.userId]);
  assert.equal((await f.run()).status,403);
  await f.db.query('update wow_sessions set session_version=2 where session_id=$1',[f.founder.sessionId]);
  await f.db.query('delete from auth.sessions where id=$1',[f.founder.sessionId]);
  assert.equal((await f.run()).status,403);
  assert.equal(f.providerCalls.length,0);
  assert.equal(Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version),1);
  assert.equal((await f.db.query("select count(*)::int n from wow_audit where action='platform.account.password_reset_requested'")).rows[0].n,0);
});

test('an unbound RPC acknowledgment neither changes Auth nor claims target sessions were revoked',async t=>{
  const f=await fixture(t);f.setRpcMode('wrong-account');
  const result=await f.run();
  assert.equal(result.status,503);
  assert.deepEqual(result.body,{ok:false,error:{code:'PASSWORD_RESET_UNCONFIRMED',message:'PASSWORD_RESET_UNCONFIRMED'}});
  assert.equal(f.providerCalls.length,0);
  assert.equal(Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version),1);
});

test('provider failure never reports a changed password or restores revoked sessions',async t=>{
  const f=await fixture(t);
  for(const mode of ['unavailable','timeout','timeout408','closed499','wrong-user','invalid']){
    const target=await f.account(f.workspaceId);
    f.setProviderMode(mode);
    const result=await f.run({accountId:target.userId});
    assert.equal(result.status,mode==='invalid'?422:503);
    assert.deepEqual(result.body,{ok:false,error:{code:mode==='invalid'?'INVALID_PASSWORD':'PASSWORD_RESET_UNCONFIRMED',message:mode==='invalid'?'INVALID_PASSWORD':'PASSWORD_RESET_UNCONFIRMED',sessionsRevoked:true}});
    assert(!JSON.stringify(result.body).includes(newPassword));
    assert((await f.db.query('select closed_at from wow_sessions where session_id=$1',[target.sessionId])).rows[0].closed_at);
    const rotation=(await f.db.query('select outcome from wow_password_rotations where account_id=$1',[target.userId])).rows[0];
    assert.equal(rotation.outcome,mode==='invalid'?'rejected':'unconfirmed');
    if(mode!=='invalid'){
      const calls=f.providerCalls.length;
      const retry=await f.run({accountId:target.userId});assert.equal(retry.status,409);assert.equal(retry.body.error.code,'PASSWORD_RESET_PENDING');
      assert.equal(f.providerCalls.length,calls,'An uncertain prior write must not race a new provider password change');
      await assert.rejects(f.db.query('select wow_password_login_version($1)',[target.userId]),/PASSWORD_RESET_PENDING/);
    }
  }
  assert.equal(Number((await f.db.query('select session_version from wow_accounts where id=$1',[f.worker.userId])).rows[0].session_version),1);
  assert.equal((await f.db.query('select closed_at from wow_sessions where session_id=$1',[f.founder.sessionId])).rows[0].closed_at,null);
});
