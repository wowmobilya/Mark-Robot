import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {formatPushPayload} from '../supabase/functions/wow-cloud/push-events.mjs';
const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');

test('a new company wakes only a founder admin device and review retires the job',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  for(const migration of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(migration));
  await db.exec(await read('modules/subscription-alerts.sql'));
  const run=(sql,...args)=>db.query(sql,args);
  const a=uuid(),b=uuid(),plan=uuid();
  await run("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",a,b);
  async function person(wid,role,permissions=[]){
    const userId=uuid(),sessionId=uuid(),name='staff'+userId.slice(0,8),email=name+'@fixture.invalid';
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
    await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    if(wid){
      await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',userId,wid,email,name,role,permissions);
      await run('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',sessionId,userId);
    }else await run('insert into public.wow_platform_owners(user_id) values($1)',userId);
    return {userId,sessionId};
  }
  const founder=await person(a,'owner'),unrelated=await person(b,'owner');
  await run('insert into public.wow_platform_owners(user_id) values($1)',founder.userId);
  for(const [actor,wid,device] of [[founder,a,'admin-approval-'+uuid()],[founder,a,uuid()],[unrelated,b,'admin-approval-'+uuid()]]){
    await run(`insert into wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key)
      values($1,$2,$3,1,$4,$4,encode(sha256(convert_to($4,'UTF8')),'hex'),repeat('A',87),repeat('B',22))`,wid,actor.userId,actor.sessionId,device);
  }
  const intake=async()=>run("select wow_subscription_requests('subscription.apply',$1::jsonb)",JSON.stringify({
    requestId:uuid(),app:'management',contact:'applicant@example.test',name:'Private Name',companyName:'Private Company',sourceHash:'a'.repeat(64)}));
  await intake();await intake();
  const result=async()=>(await run(`select e.recipient_id,d.device_id,j.status,e.details,
    wow_notify.payload(e.kind,e.record_id->>'id',e.workspace_id,e.recipient_id) notice
    from wow_push_events e join wow_push_jobs j on j.event_id=e.id
      join wow_push_subscriptions d on d.id=j.subscription_id where e.kind='subscription.request'`)).rows;
  const rows=await result();
  assert.equal(rows.length,1);
  const row=rows[0];
  assert.equal(row.recipient_id,founder.userId);assert.match(row.device_id,/^admin-approval-/);
  assert.deepEqual(row.details,{});assert.equal(row.status,'pending');
  const requestId=(await run('select id from wow_limits.subscription_requests')).rows[0].id;
  assert.deepEqual(row.notice,{requestId});
  const message=details=>formatPushPayload({kind:'subscription.request',id:uuid(),details},{language:'ar',deviceId:row.device_id});
  const alert=message({...row.notice,contact:'private@example.test'});
  assert.deepEqual(alert.params,{requestId});assert.equal(alert.route,'subscription-requests');
  assert.equal(alert.title,'إدارة مارك');assert.doesNotMatch(JSON.stringify(alert),/private/i);
  assert.throws(()=>message({requestId:'../other'}));
  await run('update wow_platform_owners set active=false where user_id=$1',founder.userId);
  assert.equal((await result())[0].notice,null);
  await run('update wow_platform_owners set active=true where user_id=$1',founder.userId);
  await run("update wow_limits.subscription_requests set state='rejected',reviewer_id=$1,reviewed_at=now() where id=$2",founder.userId,requestId);
  assert.equal((await result())[0].notice,null);assert.equal((await result())[0].status,'cancelled');
});
