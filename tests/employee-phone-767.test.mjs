import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
const migration='modules/employee-phone-767.sql';
const hex=()=>randomBytes(32).toString('hex');

test('767 | one approved employee phone, independent provider and per-app sessions',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const release=JSON.parse(await read('release.json'));
  for(const file of release.migrations.slice(1)){
    if(file===migration)break;
    await db.exec(await read(file));
  }
  const patch=await read(migration);
  await db.exec(patch);
  await db.exec(patch);
  const run=async(sql,...args)=>(await db.query(sql,args)).rows[0];
  const rpc=async(fn,action,data)=>(await run('select public.'+fn+'($1,$2::jsonb) as result',action,JSON.stringify(data))).result;
  const open=data=>rpc('wow_device_session','session.open',data);
  const renew=async data=>(await run('select public.wow_session_refresh($1::jsonb) as result',JSON.stringify(data))).result;
  const team=(action,data)=>rpc('wow_team_entry',action,data);
  const workspaceId=uuid();
  await run("insert into public.wow_workspaces(id,name) values ($1,'Studio')",workspaceId);
  await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",workspaceId);
  async function account(role='custom'){
    const id=uuid(),email=id+'@test.invalid';
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',id,email);
    await run("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,case when $5='customer' then array[]::text[] else array['chat.view','finance.view','gallery.view'] end)",id,workspaceId,email,'user_'+id.slice(0,8),role);
    return id;
  }
  async function session(userId,employeePhoneHash,installationHash=hex()){
    const sessionId=uuid();
    await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    const {version}=await run('select session_version as version from public.wow_accounts where id=$1',userId);
    return {userId,sessionId,installationHash,expectedSessionVersion:version,workerPasswordLogin:true,
      ...(employeePhoneHash===undefined?{}:{employeePhoneHash})};
  }
  const count=async()=>(await run('select wow_limits.devices_used($1) as n',workspaceId)).n;
  const linked=async uid=>run(`select
    (select count(*) from wow_worker_access.employee_phones where account_id=$1) as families,
    (select count(*) from wow_worker_access.employee_phone_apps where account_id=$1) as apps,
    (select count(*) from public.wow_paired_installations where account_id=$1) as pairs`,uid);
  const expire=s=>run("update public.wow_sessions set started_at=now()-interval '9 hours',last_active_at=now()-interval '1 hour' where session_id=$1",s.sessionId);
  const owner=await session(await account('owner'),hex());
  await open(owner);
  const manage=(action,data)=>rpc('wow_worker_devices',action,{...owner,...data});
  const policy=(accountId,mode,expectedMode)=>manage('policy',{accountId,mode,expectedMode});
  const control=async(accountId,action,extra={})=>run('select public.wow_manage_devices($1,$2,$3,$4::jsonb)',owner.userId,owner.sessionId,
    'accounts.'+action,JSON.stringify({accountId,workspaceId,confirmed:true,...extra}));
  const plan=uuid();
  await run("insert into wow_limits.plans(id,name,device_limit,updated_by) values ($1,'Employee plan',1,$2)",plan,owner.userId);
  await run("insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at) values ($1,$2,now()+interval '1 day')",workspaceId,plan);
  const uid=await account(),phone=hex();

  await t.test('service-only RPCs and private RLS maps',async()=>{
    for(const role of ['anon','authenticated','service_role']){
      const allowed=role==='service_role';
      const row=await run(`select has_function_privilege($1,'public.wow_device_session(text,jsonb)','execute') as device,
        has_function_privilege($1,'public.wow_session_refresh(jsonb)','execute') as refresh,
        has_function_privilege($1,'public.wow_team_entry(text,jsonb)','execute') as team,
        has_function_privilege($1,'wow_worker_access.employee_installation(jsonb,boolean)','execute') as helper,
        has_function_privilege($1,'wow_worker_access.bind_employee_phone(jsonb,text)','execute') as setter,
        has_table_privilege($1,'wow_worker_access.employee_phones','select,insert,update,delete') as families,
        has_table_privilege($1,'wow_worker_access.employee_phone_apps','select,insert,update,delete') as apps,
        (select count(*) from pg_class where oid in ('wow_worker_access.employee_phones'::regclass,
          'wow_worker_access.employee_phone_apps'::regclass) and relrowsecurity) as protected`,role);
      assert.deepEqual(row,{device:allowed,refresh:allowed,team:allowed,helper:false,setter:false,families:false,apps:false,protected:2});
    }
    assert.equal((await linked(owner.userId)).families,0);
    for(const invalid of [null,'abc','A'.repeat(64),42,{},['a'.repeat(64)]]){
      await assert.rejects(open(await session(uid,invalid)),/DEVICE_PROOF_REQUIRED/);
    }
    await assert.rejects(open({...await session(uid,phone),sessionId:uuid()}),/AUTH_REQUIRED/);
    await assert.rejects(open({...await session(uid,phone),expectedSessionVersion:999}),/SESSION_REVOKED/);
    assert.equal((await linked(uid)).families,0);
    assert.equal(await count(),0);
  });

  const primary=await session(uid,phone),second=await session(uid,phone),third=await session(uid,phone);
  await t.test('three password sessions on one phone use one plan device and keep their own proofs',async()=>{
    await db.exec('set role service_role');
    const first=await open(primary);
    for(const actor of [second,third]){
      const next=await open(actor);
      assert.equal(next.identity.currentAccount.id,uid);
      assert.deepEqual(next.identity.allowedApps,first.identity.allowedApps);
      assert.equal(JSON.stringify(next).includes(phone),false);
    }
    await db.exec('reset role');
    assert.equal(await count(),1);
    assert.deepEqual(await linked(uid),{families:1,apps:3,pairs:0});
    await db.exec(patch);
    for(const actor of [primary,second,third]){
      assert.deepEqual(await run('select digest,app_digest from wow_worker_access.devices where account_id=$1 and session_id=$2',uid,actor.sessionId),
        {digest:primary.installationHash,app_digest:actor.installationHash});
      await expire(actor);
      await assert.rejects(renew({...actor,employeePhoneHash:hex()}),/DEVICE_ALREADY_BOUND/);
      assert.equal((await renew(actor)).identity.currentAccount.id,uid);
    }
    await expire(second);
    await assert.rejects(renew({...second,installationHash:third.installationHash}),/DEVICE_ALREADY_BOUND/);
    assert.equal((await renew({...second,employeePhoneHash:undefined})).identity.currentAccount.id,uid);
    await assert.rejects(open(await session(uid,hex(),primary.installationHash)),/DEVICE_ALREADY_BOUND/);
    await assert.rejects(open({...await session(uid,phone),workerPasswordLogin:false}),/DEVICE_ALREADY_BOUND/);
    await assert.rejects(open(await session(uid,hex())),/DEVICE_ALREADY_BOUND/);
    await assert.rejects(open({...second,userId:owner.userId}),/DEVICE_ALREADY_BOUND|AUTH_REQUIRED/);
  });

  await t.test('approval is required on another phone and revoked pairs lose every alias',async()=>{
    await policy(uid,'approval','manual');
    const otherPhone=hex(),attempt=await session(uid,otherPhone);
    const pending=await open(attempt);
    assert.equal(pending.deviceApprovalPending,true);
    assert.equal((await linked(uid)).families,1);
    await assert.rejects(renew(attempt),/SESSION_REVOKED/);
    await assert.rejects(manage('approve',{requestId:pending.requestId}),/DEVICE_LIMIT_REACHED/);
    await run('update wow_limits.subscriptions set extra_devices=1 where workspace_id=$1',workspaceId);
    await manage('approve',{requestId:pending.requestId});
    const secondary=await session(uid,otherPhone,attempt.installationHash);
    const sibling=await session(uid,otherPhone);
    await open(secondary);
    await open(sibling);
    assert.deepEqual(await linked(uid),{families:2,apps:5,pairs:1});
    assert.equal(await count(),2);
    assert.equal((await run('select digest from wow_worker_access.devices where session_id=$1',sibling.sessionId)).digest,secondary.installationHash);
    await expire(sibling);
    await assert.rejects(renew({...sibling,employeePhoneHash:phone}),/DEVICE_ALREADY_BOUND/);
    assert.equal((await renew(sibling)).identity.currentAccount.id,uid);
    await policy(uid,'single','approval');
    assert.deepEqual(await linked(uid),{families:1,apps:3,pairs:0});
    await assert.rejects(renew(sibling),/SESSION_REVOKED/);
    await assert.rejects(open(await session(uid,otherPhone)),/DEVICE_SINGLE_ONLY/);
    await assert.rejects(open(await session(uid,undefined,sibling.installationHash)),/DEVICE_SINGLE_ONLY/);
    assert.equal((await open(await session(uid,phone))).identity.currentAccount.id,uid);
    assert.equal(await count(),1);
  });

  await t.test('unrelated identities cannot claim a family, and blocked or released sessions stay revoked',async()=>{
    const another=await account();
    await assert.rejects(open(await session(another,phone)),/DEVICE_ALREADY_BOUND/);
    assert.equal((await linked(another)).families,0);
    assert.equal(await count(),1);
    await control(uid,'deviceStatus',{blocked:true});
    await assert.rejects(open(await session(uid,phone)),/DEVICE_BLOCKED/);
    await assert.rejects(renew(second),/SESSION_REVOKED/);
    await control(uid,'deviceStatus',{blocked:false});
    await assert.rejects(renew(second),/SESSION_REVOKED/);
    await control(uid,'releaseDevice');
    assert.deepEqual(await linked(uid),{families:0,apps:0,pairs:0});
    assert.equal(await count(),0);
    const replacement=await session(uid,hex());
    await open(replacement);
    await assert.rejects(open(await session(uid,phone,third.installationHash)),/DEVICE_SINGLE_ONLY/);
    await assert.rejects(renew(primary),/SESSION_REVOKED/);
    await control(uid,'releaseDevice');
  });

  await t.test('a legacy primary can register the shared proof only on an authenticated refresh',async()=>{
    const id=await account(),legacy=await session(id),family=hex();
    await open(legacy);
    assert.equal((await linked(id)).families,0);
    await expire(legacy);
    await assert.rejects(renew({...legacy,employeePhoneHash:family,installationHash:hex()}),/DEVICE_ALREADY_BOUND/);
    assert.equal((await linked(id)).families,0);
    const upgraded={...legacy,employeePhoneHash:family};
    await renew(upgraded);
    const sibling=await session(id,family);
    await open(sibling);
    await run("update auth.sessions set not_after=now()-interval '1 hour' where id=$1",sibling.sessionId);
    await assert.rejects(renew(sibling),/AUTH_REQUIRED/);
    assert.deepEqual(await linked(id),{families:1,apps:2,pairs:0});
    await control(id,'releaseDevice');
  });

  await t.test('a valid single-use team invitation works across three apps with separate provider sessions',async()=>{
    await run('update wow_limits.subscriptions set extra_devices=0 where workspace_id=$1',workspaceId);
    const id=await account(),family=hex(),digest=hex(),phoneHash=hex(),actors=[];
    const issued=await team('issue',{...owner,accountId:id,digest});
    assert.equal(issued.apps.length,3);
    for(const app of ['chat','accounting','showroom']){
      const binding={digest,phoneHash,app};
      const claim=await team('claim',binding);
      const actor=await session(id,family);
      delete actor.workerPasswordLogin;
      actors.push(actor);
      const payload={...binding,...actor,claimId:claim.claimId};
      await assert.rejects(team('open',{...payload,claimId:uuid()}),/ACCESS_DENIED/);
      assert.equal((await team('open',payload)).identity.currentAccount.id,id);
      await assert.rejects(team('open',payload),/ACCESS_DENIED/);
      assert.equal(await count(),1);
    }
    for(const actor of actors){
      await expire(actor);
      assert.equal((await renew(actor)).identity.currentAccount.id,id);
    }
    assert.deepEqual(await linked(id),{families:1,apps:3,pairs:0});
    assert.equal((await run('select count(*) as n from public.wow_pairing_codes')).n,0);
    await control(id,'releaseDevice');
  });

  await t.test('legacy primary and paired sessions sharing a phone keep their original approvals',async()=>{
    await run('update wow_limits.subscriptions set extra_devices=1 where workspace_id=$1',workspaceId);
    const id=await account(),legacy=await session(id),family=hex();
    await open(legacy);
    await policy(id,'approval','manual');
    const secondary=await session(id);
    const {requestId}=await open(secondary);
    await manage('approve',{requestId});
    await open(secondary);
    for(const actor of [legacy,secondary]){
      await renew({...actor,employeePhoneHash:family});
      assert.equal((await run('select digest from wow_worker_access.devices where session_id=$1',actor.sessionId)).digest,actor.installationHash);
    }
    await assert.rejects(renew({...secondary,employeePhoneHash:hex()}),/DEVICE_ALREADY_BOUND/);
    assert.deepEqual(await linked(id),{families:1,apps:2,pairs:1});
    await policy(id,'single','approval');
    assert.deepEqual(await linked(id),{families:1,apps:1,pairs:0});
    await assert.rejects(renew(secondary),/SESSION_REVOKED/);
    await renew({...legacy,employeePhoneHash:family});
    await control(id,'releaseDevice');
  });

  await t.test('customer and platform owner identities do not participate',async()=>{
    await run('delete from wow_limits.subscriptions where workspace_id=$1',workspaceId);
    const customer=await account('customer'),admin=await account();
    await run('insert into public.wow_platform_owners(user_id) values($1)',admin);
    for(const id of [admin,customer]){
      const actor=await session(id,hex());
      await open(actor);
      await renew(actor);
      assert.equal((await linked(id)).families,0);
    }
  });
});
