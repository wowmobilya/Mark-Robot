import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid, randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const digest=()=>randomBytes(32).toString('hex');

test('permanent employee removal through the authenticated service, with historical keys intact',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const file='modules/employee-purge.sql', release=JSON.parse(await read('release.json'));
  for (const name of release.migrations.slice(1)) if(name!==file)await db.exec(await read(name));
  await db.exec("alter table storage.objects add column owner uuid,add column owner_id text;create table auth.identities(user_id uuid references auth.users on delete cascade,provider text);");
  const run=async(sql,...params)=>(await db.query(sql,params)).rows[0];
  const rpc=async(data,action='accounts.purgeEmployee')=>(await run('select public.wow_service($1,$2::jsonb) result',action,JSON.stringify(data))).result;
  const wid=uuid(),other=uuid();
  for(const id of [wid,other])await run('insert into public.wow_workspaces(id,name) values($1,$2)',id,'Fixture '+id);
  const revision=async()=>Number((await run('select control_revision as r from wow_workspaces where id=$1',wid)).r);
  async function account(role='sales',workspace=wid,username='u'+uuid().slice(0,10),email=uuid()+'@wow.invalid'){
    const userId=uuid(),sessionId=uuid();
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
    await run("insert into wow_accounts(id,workspace_id,login_email,username,name,role,department,note) values($1,$2,$3,$4,$4,$5,'Workshop','Private note')",userId,workspace,email,username,role);
    await run("insert into auth.identities values($1,'email')",userId);
    await run("insert into auth.sessions(id,user_id) values($1,$2)",sessionId,userId);
    await run("insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)",sessionId,userId);
    return {userId,sessionId,username,email};
  }
  const owner=await account('owner'),target=await account(),otherStaff=await account('sales',other,target.username);
  const envelope=async(person=target,actor=owner)=>({
    userId:actor.userId,sessionId:actor.sessionId,accountId:person.userId,expectedRevision:await revision(),
    expectedSessionVersion:1,confirmed:true,confirmUsername:person.username
  });
  const originalRevision=await revision();
  await db.exec(await read(file));await db.exec(await read(file));
  assert.equal(await revision(),originalRevision);
  const auth=async id=>(await run('select exists(select from auth.users where id=$1) present',id)).present;
  const check=async id=>(await run("select username,status,auth_principal,purged_at from wow_accounts where id=$1",id));
  await t.test('preserves existing references and denies direct calls or forged tombstones',async()=>{
    assert.equal((await check(target.userId)).auth_principal,target.userId);
    await assert.rejects(run("update wow_accounts set purged_at=now() where id=$1",target.userId),/ACCESS_DENIED/);
    await assert.rejects(run("insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,'no_auth','Missing','sales')",uuid(),wid,uuid()+'@wow.invalid'),/foreign key/);
    for(const role of ['anon','authenticated','service_role']){
      const rights=await run("select has_function_privilege($1,'public.wow_service(text,jsonb)','execute') main,has_function_privilege($1,'wow_purge.employee(uuid,uuid,jsonb)','execute') raw,has_table_privilege($1,'wow_purge.employees','select,insert,update,delete') tab",role);
      assert.deepEqual(rights,{main:role==='service_role',raw:false,tab:false});
    }
  });
  await t.test('requires a current owner session, enabled Management, target, revision and explicit username confirmation',async()=>{
    await assert.rejects(rpc(await envelope()),/APP_ACCESS_DENIED/);
    await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",wid);
    const founder=await account(),secondOwner=await account('owner'),customer=await account('customer');
    await run('insert into wow_platform_owners(user_id,active) values($1,false)',founder.userId);
    for(const denied of [owner,secondOwner,customer,founder])await assert.rejects(rpc(await envelope(denied)),/ACCESS_DENIED/);
    await assert.rejects(rpc(await envelope(otherStaff)),/ACCOUNT_NOT_FOUND/);
    await assert.rejects(rpc(await envelope(secondOwner,target)),/ACCESS_DENIED/);
    const request=await envelope();
    for(const change of [{confirmed:false},{confirmed:'true'},{confirmed:undefined},{confirmUsername:'wrong'},{confirmUsername:undefined}])
      await assert.rejects(rpc({...request,...change}),/CONFIRMATION_REQUIRED/);
    for(const change of [{expectedSessionVersion:undefined},{expectedRevision:undefined},{expectedRevision:0}])
      await assert.rejects(rpc({...request,...change}),/IDENTITY_CONFLICT/);
    await assert.rejects(rpc({...request,sessionId:uuid()}),/AUTH_REQUIRED/);
    await assert.rejects(rpc({...request,expectedSessionVersion:77}),/SESSION_REVOKED/);
    await assert.rejects(rpc({...request,workspaceId:other}),/ACCESS_DENIED/);
    assert.ok(await auth(target.userId));assert.equal(await revision(),request.expectedRevision);
  });
  await t.test('rejects unmanaged identities, provider links and private objects',async()=>{
    const external=await account('custom',wid,'unmanaged','unmanaged@example.invalid');
    await assert.rejects(rpc(await envelope(external)),/EMPLOYEE_AUTH_UNAVAILABLE/);
    const linked=await account();
    await run("insert into auth.identities values($1,'google')",linked.userId);
    await assert.rejects(rpc(await envelope(linked)),/EMPLOYEE_AUTH_UNAVAILABLE/);
    await run("insert into storage.objects(owner,name) values($1,'example')",external.userId);
    const fileOwner=await account();
    await run("insert into storage.objects(owner_id,name) values($1,'owned')",fileOwner.userId);
    await assert.rejects(rpc(await envelope(fileOwner)),/EMPLOYEE_AUTH_UNAVAILABLE/);
    for(const a of [external,linked,fileOwner])assert.ok(await auth(a.userId));
  });
  const id=target.userId,sid=target.sessionId;
  await run("insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor) values($1,$2,'payroll','payment',current_date,'{\"amount\":123}', $3)",wid,uuid(),id);
  await run("insert into wow_audit(workspace_id,actor_id,action) values($1,$2,'fixture.history')",wid,id);
  await run("insert into wow_account_installations(account_id,digest) values($1,$2)",id,digest());
  const phone=digest(),paired=digest();
  await run("insert into wow_paired_installations(account_id,digest) values($1,$2)",id,paired);
  await run("insert into wow_worker_access.employee_phones(account_id,phone_hash,device_digest,paired_digest) values($1,$2,$3,$3)",id,phone,paired);
  await run("insert into wow_worker_access.employee_phone_apps(account_id,phone_hash,app_digest,device_digest,paired_digest) values($1,$2,$3,$4,$4)",id,phone,digest(),paired);
  await run("insert into wow_worker_access.policies(account_id,workspace_id,mode) values($1,$2,'approval')",id,wid);
  await run("insert into wow_worker_access.devices(session_id,account_id,digest) values($1,$2,$3)",sid,id,paired);
  await run("insert into wow_worker_access.requests(account_id,workspace_id,version,digest,device_label) values($1,$2,1,$3,'Phone')",id,wid,digest());
  await run("insert into wow_worker_access.team_invites(account_id,workspace_id,issuer,issuer_session,issuer_version,version,digest,apps,expires_at) values($1,$2,$3,$4,1,1,$5,'{chat}',now()+interval '1 minute')",id,wid,owner.userId,owner.sessionId,digest());
  await run("insert into wow_pairing_codes(account_id,workspace_id,issuer,issuer_session,version,digest,expires_at) values($1,$2,$3,$4,1,$5,now()+interval '1 minute')",id,wid,owner.userId,owner.sessionId,digest());
  await run("insert into wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key) values($1,$2,$3,1,'test-device','https://push.invalid/',$4,repeat('a',87),repeat('b',22))",wid,id,sid,digest());
  await run("insert into wow_collab.profiles(account_id,display_name) values($1,'Old display')",id);
  await t.test('a restrictive FK at the final Auth step rolls back seal, revocations, account and revision',async()=>{
    await db.exec('create table auth.protected_fixture(actor uuid references auth.users(id))');
    await run('insert into auth.protected_fixture values ($1)',id);
    const request=await envelope();
    await assert.rejects(rpc(request),/EMPLOYEE_AUTH_UNAVAILABLE/);
    assert.equal((await check(id)).username,target.username);
    assert.equal(await revision(),request.expectedRevision);
    assert.ok(await run('select 1 from auth.sessions where id=$1',sid));
    assert.ok(await run('select 1 from wow_worker_access.employee_phones where account_id=$1',id));
    assert.ok(await run('select 1 from wow_worker_access.team_invites where account_id=$1',id));
    await run('delete from auth.protected_fixture where actor=$1',id);
  });
  await t.test('purges only the confirmed login and returns current identity without it, preserving immutable history',async()=>{
    const request=await envelope();let result;
    await db.exec('set role service_role');
    try{result=await rpc(request);}finally{await db.exec('reset role');}
    assert.equal(result.workspaceId,wid);assert.equal(result.identity.currentAccount.id,owner.userId);
    assert.equal(result.identity.revision,request.expectedRevision+1);
    assert.ok(!result.identity.accounts.some(a=>a.id===id));
    assert.equal(await auth(id),false);assert.ok(await auth(otherStaff.userId));assert.ok(await auth(owner.userId));
    assert.equal((await check(otherStaff.userId)).username,target.username);
    for(const table of ['wow_paired_installations','wow_pairing_codes','wow_account_installations','wow_sessions','wow_push_subscriptions',
        'wow_worker_access.employee_phones','wow_worker_access.employee_phone_apps','wow_worker_access.requests','wow_worker_access.devices',
        'wow_worker_access.policies','wow_worker_access.team_invites','wow_collab.profiles']){
      assert.equal(await run('select 1 from '+table+' where account_id=$1',id),undefined,table);
    }
    for(const table of ['auth.identities','auth.sessions'])assert.equal(await run('select 1 from '+table+' where user_id=$1',id),undefined);
    const a=await run("select * from wow_accounts where id=$1",id);
    assert.equal(a.status,'deleted');assert.equal(a.auth_principal,null);assert.ok(a.purged_at);
    assert.equal(a.name,'—');assert.equal(a.note,'');assert.equal(a.department,'');assert.deepEqual(a.permissions,[]);
    assert.notEqual(a.login_email,target.email);assert.notEqual(a.username,target.username);
    assert.equal((await run('select detail from wow_fin.journal where actor=$1',id)).detail.amount,123);
    assert.ok(await run("select 1 from wow_audit where actor_id=$1 and action='fixture.history'",id));
    assert.ok(await run("select 1 from wow_audit where actor_id=$1 and target_id=$2 and action='accounts.purgeEmployee'",owner.userId,id));
    await assert.rejects(rpc(request),/IDENTITY_CONFLICT/);
    await assert.rejects(rpc(await envelope(),'accounts.restore'),/ACCOUNT_NOT_FOUND/);
    await assert.rejects(run("update wow_accounts set name='Restored' where id=$1",id),/ACCOUNT_NOT_FOUND/);
    const replacement=await account('sales',wid,target.username);
    assert.notEqual(replacement.userId,id);assert.ok(await auth(replacement.userId));
    await assert.rejects(rpc(await envelope()),/ACCOUNT_NOT_FOUND/);
    assert.ok(await auth(replacement.userId));
  });
  await t.test('previously soft-deleted staff may be permanently removed',async()=>{
    const former=await account();
    await rpc({...await envelope(former),status:'deleted'},'accounts.status');
    assert.ok(await auth(former.userId));
    await rpc(await envelope(former));
    assert.equal(await auth(former.userId),false);
  });
});
