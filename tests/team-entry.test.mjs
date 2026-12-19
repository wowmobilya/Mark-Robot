import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createTeamEntry} from '../supabase/functions/wow-team-entry/handler.mjs';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const hex=()=>randomBytes(32).toString('hex');
const hash=value=>createHash('sha256').update(value).digest('hex');
const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
const apps=['chat','accounting','showroom'];
const all=['chat.view','finance.view','gallery.view'];

test('team invitation through the complete release schema',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const manifest=JSON.parse(await read('release.json'));
  const status='modules/team-entry-status.sql';
  assert.ok(manifest.migrations.includes('modules/team-entry.sql'));
  assert.ok(manifest.migrations.indexOf(status)>manifest.migrations.indexOf('modules/employee-phone-767.sql'));
  for(const file of manifest.migrations.slice(1)){
    await db.exec(await read(file));
    if(file===status)await db.exec(await read(file));
  }
  const run=async(sql,...params)=>(await db.query(sql,params)).rows[0];
  const team=async(action,data)=>(await run('select public.wow_team_entry($1,$2::jsonb) result',action,JSON.stringify(data))).result;
  const device=async(action,data)=>(await run('select public.wow_device_session($1,$2::jsonb) result',action,JSON.stringify(data))).result;
  const workspaceId=uuid(),elsewhere=uuid();
  for(const id of [workspaceId,elsewhere])await run('insert into wow_workspaces(id,name) values($1,$2)',id,'Team '+id);
  async function session(userId){
    const sessionId=uuid(),installationHash=hex();
    await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    return {userId,sessionId,installationHash};
  }
  async function account(role='custom',permissions=all,workspace=workspaceId){
    const userId=uuid(),email=userId+'@fixture.invalid';
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
    await run('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
      userId,workspace,email,'test_'+userId.slice(0,8),role,permissions);
    return userId;
  }
  const owner=await session(await account('owner',[]));
  const employee=await account(),employeeEmail=employee+'@fixture.invalid';
  await device('session.open',owner);
  async function issue(accountId=employee,actor=owner){
    const digest=hex(),phoneHash=hex();
    const issued=await team('issue',{userId:actor.userId,sessionId:actor.sessionId,accountId,digest});
    return {digest,phoneHash,apps:issued.apps};
  }
  const bind=({digest,phoneHash},app='chat')=>({digest,phoneHash,app});
  async function prepare(invite,app){
    const binding=bind(invite,app),{claimId,userId}=await team('claim',binding);
    return {...binding,claimId,...await session(userId)};
  }
  const count=async()=>Number((await run('select wow_limits.devices_used($1) n',workspaceId)).n);
  await t.test('owner must retain an enabled Management grant for every stage',async()=>{
    const id=await account();
    await assert.rejects(issue(id),/APP_ACCESS_DENIED/);
    await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",workspaceId);
    const invite=await issue(id),req=await prepare(invite,'chat');
    await run("update wow_apps.access set enabled=false where workspace_id=$1 and app_id='management'",workspaceId);
    await assert.rejects(team('claim',bind(invite)),/APP_ACCESS_DENIED/);
    await assert.rejects(team('open',req),/APP_ACCESS_DENIED/);
    await run("update wow_apps.access set enabled=true where workspace_id=$1 and app_id='management'",workspaceId);
  });
  await t.test('only service_role can call the RPC, no API role can directly read or write the RLS table',async()=>{
    assert.ok((await run("select relrowsecurity from pg_class where oid='wow_worker_access.team_invites'::regclass")).relrowsecurity);
    for(const role of ['anon','authenticated','service_role']){
      const rights=await run("select has_function_privilege($1,'public.wow_team_entry(text,jsonb)','execute') rpc, has_table_privilege($1,'wow_worker_access.team_invites','select,insert,update,delete') tab",role);
      assert.equal(rights.rpc,role==='service_role');assert.equal(rights.tab,false);
      await db.exec('set role '+role);
      try{
        await assert.rejects(run('select * from wow_worker_access.team_invites'),/permission denied/);
        if(role==='service_role')await issue();
        else await assert.rejects(issue(),/permission denied/);
      }finally{await db.exec('reset role');}
    }
  });
  await t.test('one real Edge invite opens three distinct sessions with one phone and rejects replay and another phone',async()=>{
    const users=new Map(),sessions=[];
    function token(actor,email){
      const claims={sub:actor.userId,session_id:actor.sessionId,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600};
      const value='fixture.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.test';
      users.set(value,{id:actor.userId,email});return value;
    }
    const bearer='Bearer '+token(owner,owner.userId+'@fixture.invalid');
    const handle=createTeamEntry({url:'https://db.invalid',apikey:'fixture',serviceKey:'sb_secret_fixture',fetcher:async(url,options)=>{
      const path=new URL(url).pathname,data=options.body&&JSON.parse(options.body);
      if(path==='/rest/v1/rpc/wow_team_entry'){
        try{return Response.json(await team(data.p_action,data.p_data));}
        catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
      }
      if(path==='/auth/v1/user')return Response.json(users.get(options.headers.authorization.slice(7)));
      if(path==='/auth/v1/admin/users/'+employee)return Response.json({email:employeeEmail,id:employee});
      if(path==='/auth/v1/admin/generate_link')return Response.json({id:employee,email:employeeEmail,verification_type:'magiclink',hashed_token:'fixture'});
      if(path==='/auth/v1/verify'){
        const actor=await session(employee);sessions.push(actor);
        return Response.json({access_token:token(actor,employeeEmail),refresh_token:uuid()});
      }
      throw Error('Unexpected route');
    }});
    async function post(body,status=200){
      const res=await handle(new Request('https://edge.invalid/wow-team-entry',{method:'POST',headers:{
        'content-type':'application/json',origin:manifest.productionOrigin,...(body.action==='team.issue'?{authorization:bearer}:{}),
        'user-agent':body.action==='team.issue'?'WowManagementAndroid/1':body.app==='chat'?'WowChatAndroid/1':'AndroidBusiness/1'},body:JSON.stringify(body)}));
      const row=await res.json();assert.equal(res.status,status,row.error?.code);return row;
    }
    const invitation=await post({action:'team.issue',accountId:employee});
    assert.deepEqual(invitation.apps,apps);assert.equal(invitation.workspaceId,workspaceId);
    const phone=hex(),refreshTokens=new Set();
    for(const app of apps){
      const body={action:'team.redeem',app,tokenHash:invitation.tokenHash,phone,installationProof:hex()};
      if(sessions.length)await post({...body,phone:hex()},403);
      const result=await post(body);assert.equal(result.identity.currentAccount.id,employee);
      assert.ok(result.identity.allowedApps.includes(app));refreshTokens.add(result.session.refresh_token);
      sessions.at(-1).installationHash=hash(employee+':'+body.installationProof);
      await post(body,403);
    }
    assert.equal(refreshTokens.size,3);assert.equal(sessions.length,3);assert.equal(await count(),3);
    const invite=await run('select * from wow_worker_access.team_invites where account_id=$1',employee);
    assert.equal(invite.digest,hash(invitation.tokenHash));assert.equal(invite.phone_hash,hash(phone));
    assert.deepEqual(invite.consumed,apps);assert.equal(invite.claim_id,null);
    for(const actor of sessions)assert.equal((await device('session.snapshot',actor)).identity.currentAccount.id,employee);
    assert.equal(Number((await run('select count(*) n from public.wow_pairing_codes')).n),0);
  });
  await t.test('claim binds app, phone, employee, session and expiry, and cannot displace another in-flight claim',async()=>{
    const invite=await issue(),req=await prepare(invite,'showroom');
    await assert.rejects(team('claim',bind(invite,'chat')),/TEAM_BUSY/);
    await assert.rejects(team('claim',bind(invite,'management')),/ACCESS_DENIED/);
    for(const change of [{phoneHash:hex()},{userId:owner.userId},{sessionId:owner.sessionId},{claimId:uuid()},
      {app:'accounting'},{installationHash:'bad'}])await assert.rejects(team('open',{...req,...change}),/ACCESS_DENIED/);
    await run("update wow_worker_access.team_invites set busy_until=now()-interval '1 second' where account_id=$1",employee);
    await assert.rejects(team('open',req),/ACCESS_DENIED/);
    const replacement=await prepare(invite,'showroom');
    await assert.rejects(team('open',req),/ACCESS_DENIED/);
    await team('open',replacement);await assert.rejects(team('open',replacement),/ACCESS_DENIED/);
    await run("update wow_worker_access.team_invites set expires_at=now()-interval '1 second' where account_id=$1",employee);
    await assert.rejects(team('claim',bind(invite,'chat')),/ACCESS_DENIED/);
  });
  await t.test('owner only, same company only, active employees and applicable route grants only',async()=>{
    const foreign=await account('custom',all,elsewhere),customer=await account('customer',['chat.view']);
    const staff=await session(await account());await device('session.open',staff);
    await assert.rejects(issue(employee,staff),/OWNER_REQUIRED/);
    await run("update wow_accounts set status='suspended' where id in ($1,$2)",foreign,customer);
    for(const id of [foreign,customer,owner.userId,uuid()])await assert.rejects(issue(id),/^error: ACCESS_DENIED$/);
    const chatOnly=await account('custom',['chat.view']),noRoutes=await account('custom',[]);
    await assert.rejects(issue(noRoutes),/APP_ACCESS_DENIED/);
    const invite=await issue(chatOnly);assert.deepEqual(invite.apps,['chat']);
    await assert.rejects(team('claim',bind(invite,'accounting')),/ACCESS_DENIED/);
    await run("update wow_accounts set status='suspended' where id=$1",chatOnly);
    await assert.rejects(team('claim',bind(invite)),/ACCESS_DENIED/);
    await assert.rejects(issue(chatOnly),/EMPLOYEE_INACTIVE/);
    await run("update wow_accounts set status='active',expires_at=now()-interval '1 second' where id=$1",chatOnly);
    await assert.rejects(issue(chatOnly),/EMPLOYEE_EXPIRED/);
    await assert.rejects(team('claim',bind(invite)),/ACCESS_DENIED/);
    await run("update wow_accounts set expires_at=null where id=$1",chatOnly);
    await assert.rejects(team('claim',bind(invite)),/ACCESS_DENIED/);
    assert.deepEqual((await issue(chatOnly)).apps,['chat']);
  });
  await t.test('verified Auth spelling is canonical, other identity failures are private to the owner',async()=>{
    const id=await account();
    const {email}=await run("update auth.users set email=upper(email) where id=$1 returning email",id);
    const invite=await issue(id),claim=await team('claim',bind(invite));
    assert.equal(claim.email,email);assert.equal(claim.userId,id);
    const open={...bind(invite),claimId:claim.claimId,...await session(id)};
    for(const change of ["email='other@fixture.invalid'","banned_until=now()+interval '1 day'","deleted_at=now()","is_anonymous=true","email_confirmed_at=null"]){
      await run('update auth.users set '+change+' where id=$1',id);
      await assert.rejects(issue(id),/EMPLOYEE_AUTH_UNAVAILABLE/);
      await assert.rejects(team('claim',bind(invite)),/ACCESS_DENIED/);
      await assert.rejects(team('open',open),/ACCESS_DENIED/);
      await run('update auth.users set email=$2,banned_until=null,deleted_at=null,is_anonymous=false,email_confirmed_at=now() where id=$1',id,email);
    }
    assert.equal((await team('open',open)).identity.currentAccount.id,id);
  });
  await t.test('blocked devices require owner action, reissue keeps a single phone and revokes stale grants',async()=>{
    const id=await account(),employeePhoneHash=hex(),before=await count();
    const control=(action,extra={})=>run('select public.wow_manage_devices($1,$2,$3,$4::jsonb)',owner.userId,owner.sessionId,
      'accounts.'+action,JSON.stringify({accountId:id,workspaceId,confirmed:true,...extra}));
    const initial=await issue(id),first={...await prepare(initial,'chat'),employeePhoneHash};
    await team('open',first);
    await team('open',{...await prepare(initial,'accounting'),employeePhoneHash});
    assert.equal(await count(),before+1);
    const pending=await prepare(initial,'showroom');
    await control('deviceStatus',{blocked:true});
    await assert.rejects(issue(id),/EMPLOYEE_DEVICE_BLOCKED/);
    await assert.rejects(team('open',pending),/ACCESS_DENIED/);
    await assert.rejects(control('releaseDevice'),/DEVICE_BLOCKED/);
    await control('deviceStatus',{blocked:false});
    await assert.rejects(team('open',pending),/ACCESS_DENIED/);
    await assert.rejects(device('session.snapshot',first),/SESSION_REVOKED/);
    const next=await issue(id);
    await team('open',{...await prepare(next,'chat'),employeePhoneHash});
    assert.equal(await count(),before+1);
    await control('releaseDevice');
    assert.equal(await count(),before);
    await assert.rejects(team('claim',bind(next,'showroom')),/ACCESS_DENIED/);
    await team('open',{...await prepare(await issue(id),'chat'),employeePhoneHash:hex()});
    assert.equal(await count(),before+1);
  });
  await t.test('owner deletion retires both QR types, restore needs explicit reactivation and keeps device policy',async()=>{
    const id=await account(),actor=await session(id),other=await session(await account());
    await device('session.open',actor);await device('session.open',other);
    const change=async(action,data={},caller=owner,target=id)=>(await run('select public.wow_service($1,$2::jsonb) result',
      'accounts.'+action,JSON.stringify({userId:caller.userId,sessionId:caller.sessionId,accountId:target,...data}))).result;
    const row=()=>run('select status,deleted_at,session_version from public.wow_accounts where id=$1',id);
    const check=(data,status)=>assert.equal(data.identity.accounts.find(a=>a.id===id)?.status,status);
    await run("insert into wow_worker_access.policies(account_id,workspace_id,mode) values($1,$2,'approval')",id,workspaceId);
    const invitation=await issue(id),pending=await prepare(invitation,'chat'),pair=hex();
    await run("select public.wow_device_pairing('issue',$1::jsonb)",JSON.stringify({...owner,accountId:id,digest:pair}));
    await assert.rejects(change('restore'),/INVALID_STATUS/);
    await assert.rejects(change('status',{status:'deleted'},other),/ACCESS_DENIED/);
    await assert.rejects(change('status',{status:'deleted'},owner,await account('custom',all,elsewhere)),/ACCOUNT_NOT_FOUND/);
    const deleted=await change('status',{status:'deleted',reason:'Closed'});
    check(deleted,'deleted');const prior=await row();assert.ok(prior.deleted_at);
    assert.equal(await run('select 1 from public.wow_pairing_codes where account_id=$1',id),undefined);
    await assert.rejects(team('open',pending),/ACCESS_DENIED/);
    await assert.rejects(change('status',{status:'active'}),/INVALID_STATUS/);
    await assert.rejects(change('restore',{},other),/ACCESS_DENIED/);
    await assert.rejects(change('restore',{expectedRevision:deleted.identity.revision-1}),/IDENTITY_CONFLICT/);
    assert.deepEqual(await row(),prior);
    const restored=await change('restore',{expectedRevision:deleted.identity.revision});
    check(restored,'suspended');
    assert.deepEqual(await row(),{status:'suspended',deleted_at:null,session_version:prior.session_version+1});
    await assert.rejects(change('restore'),/INVALID_STATUS/);
    await assert.rejects(issue(id),/EMPLOYEE_INACTIVE/);
    check(await change('status',{status:'active'}),'active');
    await assert.rejects(team('claim',bind(invitation)),/ACCESS_DENIED/);
    await assert.rejects(device('session.snapshot',actor),/SESSION_REVOKED/);
    assert.deepEqual((await issue(id)).apps,apps);
    assert.deepEqual(await run('select mode,digest from wow_worker_access.policies join public.wow_account_installations using(account_id) where account_id=$1',id),
      {mode:'approval',digest:actor.installationHash});
    assert.deepEqual((await db.query("select action from public.wow_audit where actor_id=$1 and target_id=$2 and action like 'accounts.%' order by id",[owner.userId,id])).rows,
      [{action:'accounts.status'},{action:'accounts.restore'},{action:'accounts.status'}]);
  });
  await t.test('an owner, founder or workspace restriction cannot be bypassed between claim and open',async()=>{
    const req=await prepare(await issue(),'accounting');
    await run("insert into wow_apps.member_limits(workspace_id,account_id,changed_by,owner_denied) values($1,$2,$3,'{accounting}')",workspaceId,employee,owner.userId);
    await assert.rejects(team('open',req),/APP_ACCESS_DENIED/);
    await run("update wow_apps.member_limits set owner_denied='{}',founder_denied='{accounting}' where account_id=$1",employee);
    await assert.rejects(team('open',req),/APP_ACCESS_DENIED/);
    assert.deepEqual((await issue()).apps,['chat','showroom']);
    await run('delete from wow_apps.member_limits where account_id=$1',employee);
    const other=await prepare(await issue(),'chat');
    await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'chat',false,'{}',1,now())",workspaceId);
    await assert.rejects(team('open',other),/APP_ACCESS_DENIED/);
    await run("delete from wow_apps.access where workspace_id=$1 and app_id='chat'",workspaceId);
  });
  await t.test('the exact issuer epoch, verified employee identity and subsequent single-device revocation are authoritative',async()=>{
    const id=await account(),invite=await issue(id),req=await prepare(invite,'chat');
    await run('update auth.users set email_confirmed_at=null where id=$1',id);
    await assert.rejects(team('open',req),/ACCESS_DENIED/);
    await assert.rejects(issue(id),/EMPLOYEE_AUTH_UNAVAILABLE/);
    await run('update auth.users set email_confirmed_at=now() where id=$1',id);
    await run('update wow_accounts set session_version=session_version+1 where id=$1',owner.userId);
    await run('update wow_sessions set session_version=session_version+1 where session_id=$1',owner.sessionId);
    await assert.rejects(team('open',req),/ACCESS_DENIED/);
    const another=await issue(id);
    await run("insert into wow_worker_access.policies(account_id,workspace_id,mode) values($1,$2,'single')",id,workspaceId);
    await run("update wow_worker_access.policies set mode='manual' where account_id=$1",id);
    await assert.rejects(team('claim',bind(another)),/ACCESS_DENIED/);
  });
  await t.test('a concurrent ordinary QR is never overwritten and repeated issuance and Auth attempts are bounded',async()=>{
    const id=await account(),invite=await issue(id),pair=hex();
    await run("select public.wow_device_pairing('issue',$1::jsonb)",JSON.stringify({...owner,accountId:id,digest:pair}));
    await assert.rejects(team('claim',bind(invite)),/CONFLICT/);
    await assert.rejects(issue(id),/CONFLICT/);
    assert.equal((await run('select digest from wow_pairing_codes where account_id=$1',id)).digest,pair);
    await run('delete from wow_pairing_codes where account_id=$1',id);
    for(let i=0;i<9;i++){
      await team('claim',bind(invite));
      await run("update wow_worker_access.team_invites set busy_until=now()-interval '1 second' where account_id=$1",id);
    }
    await assert.rejects(team('claim',bind(invite)),/RATE_LIMITED/);
    for(let i=1;i<12;i++)await issue(id);
    await assert.rejects(issue(id),/RATE_LIMITED/);
    await run("update wow_worker_access.team_invites set issued_at=clock_timestamp()-interval '1 minute' where account_id=$1",id);
    await team('claim',bind(await issue(id)));
  });
  await t.test('quota errors roll back all installation, session and invite-consumption writes',async()=>{
    const before=await count(),plan=uuid(),req=await prepare(await issue(),'chat');
    await run("insert into wow_limits.plans(id,name,device_limit,updated_by) values($1,'Device plan',$2,$3)",plan,before,owner.userId);
    await run("insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at) values($1,$2,now()+interval '1 day')",workspaceId,plan);
    await assert.rejects(team('open',req),/DEVICE_LIMIT_REACHED/);
    assert.equal(await count(),before);
    assert.equal(await run('select 1 from public.wow_sessions where session_id=$1',req.sessionId),undefined);
    assert.equal(await run('select 1 from public.wow_pairing_codes where account_id=$1',employee),undefined);
    assert.deepEqual((await run('select consumed from wow_worker_access.team_invites where account_id=$1',employee)).consumed,[]);
    await run('update wow_limits.subscriptions set extra_devices=1 where workspace_id=$1',workspaceId);
    await team('open',req);assert.equal(await count(),before+1);
    await run('delete from wow_limits.subscriptions where workspace_id=$1',workspaceId);
  });
  await t.test('single-device policy, blocks, epoch changes, supersession and issuer revocation take effect immediately',async()=>{
    const req=await prepare(await issue(),'chat');
    await run("insert into wow_worker_access.policies(account_id,workspace_id,mode) values($1,$2,'single')",employee,workspaceId);
    await assert.rejects(team('open',req),/ACCESS_DENIED/);await assert.rejects(issue(),/DEVICE_SINGLE_ONLY/);
    await run('delete from wow_worker_access.policies where account_id=$1',employee);
    const fresh=await prepare(await issue(),'chat');
    await run('update wow_account_installations set blocked=true where account_id=$1',employee);
    await assert.rejects(team('open',fresh),/ACCESS_DENIED/);
    await run('update wow_account_installations set blocked=false where account_id=$1',employee);
    await run('update wow_accounts set session_version=session_version+1 where id=$1',employee);
    await assert.rejects(team('open',fresh),/ACCESS_DENIED/);
    const old=await issue(),replacement=await issue();
    await assert.rejects(team('claim',bind(old)),/ACCESS_DENIED/);
    const late=await prepare(replacement,'showroom');
    await run('update wow_sessions set closed_at=now() where session_id=$1',owner.sessionId);
    await assert.rejects(team('open',late),/SESSION_REVOKED/);await assert.rejects(issue(),/SESSION_REVOKED/);
  });
});
