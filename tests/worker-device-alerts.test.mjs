import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createPushWorker} from '../supabase/functions/wow-cloud/push-worker.mjs';
import {formatPushPayload} from '../supabase/functions/wow-cloud/push-events.mjs';
const push=createRequire(import.meta.url)('../modules/platform/push/wow-push-device.js').create();

test('owner alert is private, translated, expires with the request and only opens the review screen',()=>{
  const expiresAt=new Date(Date.now()+270000).toISOString(),validUntil=new Date(Date.now()+600000).toISOString();
  const event={id:randomUUID(),kind:'device.request',details:{route:'notifications',expiresAt,deviceLabel:'PRIVATE',username:'PRIVATE'}};
  const titles=new Set();
  for(const language of ['ar','en','tr','fr','ru']){
    const payload=formatPushPayload(event,{language,companyName:'PRIVATE',validUntil});
    assert(!JSON.stringify(payload).includes('PRIVATE'));
    assert.equal(payload.validUntil,expiresAt);
    assert.equal(push.target(payload).route,'worker-devices');
    assert.deepEqual(push.target(payload).params,{});
    titles.add(payload.title);
  }
  assert.equal(titles.size,5);
  event.details.expiresAt='2001-01-01T00:00:00Z';
  assert.throws(()=>formatPushPayload(event,{validUntil}),/INVALID_NOTICE/);
});

test('real worker requests queue only live owner subscriptions, deduplicate and cancel on resolution',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
  for(const path of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(path));
  await db.exec(await read('modules/worker-device-alerts.sql'));
  const wid=randomUUID(),other=randomUUID();
  const q=async(sql,...args)=>(await db.query(sql,args)).rows;
  const rpc=fn=>async(op,data)=>(await q('select public.'+fn+'($1,$2::jsonb) result',op,JSON.stringify(data)))[0].result;
  const push=rpc('wow_push_worker'),manage=rpc('wow_worker_devices'),open=rpc('wow_device_session');
  const proof=()=>randomBytes(32).toString('hex');
  const prepare=async(userId,installationHash=proof())=>{
    const sessionId=randomUUID();
    await q('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    return {userId,sessionId,installationHash,expectedSessionVersion:1,workerPasswordLogin:true};
  };
  async function account(company,role){
    const uid=randomUUID(),email=uid+'@example.invalid';
    await q('insert into auth.users(id,email) values($1,$2)',uid,email);
    await q('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
      uid,company,email,uid.slice(0,8),role,role==='sales'?['chat.view']:[]);
    const actor=await prepare(uid);await open('session.open',actor);
    return actor;
  }
  async function subscribe(company,actor,device,nativeChat=false){
    const endpoint=nativeChat?'https://fcm.googleapis.com/mark-robot/native/wowchat:'+proof():'https://example.invalid/'+proof();
    await q(`insert into public.wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key)
      values($1,$2,$3,1,$4,$5,$6,$7,$8)`,company,actor.userId,actor.sessionId,device,endpoint,proof(),
      nativeChat?null:'a'.repeat(87),nativeChat?Buffer.alloc(16,7).toString('base64url'):'b'.repeat(22));
  }
  for(const id of [wid,other])await q('insert into public.wow_workspaces(id,name) values($1,$2)',id,id);
  const owner=await account(wid,'owner'),worker=await account(wid,'sales'),outsider=await account(other,'owner'),accountId=worker.userId;
  await subscribe(wid,owner,'owner-phone');await subscribe(wid,owner,'owner-tablet');
  await subscribe(wid,owner,'owner-chat',true);await subscribe(wid,owner,'admin-approval-device');
  await subscribe(wid,worker,'worker-phone');await subscribe(other,outsider,'outside-phone');
  await subscribe(wid,worker,'worker-chat',true);await subscribe(other,outsider,'outside-chat',true);
  const workerToken=proof();
  await q('select public.wow_push_configure($1)',{projectUrl:'https://abcdefghijklmnopqrst.supabase.co',
    publicKey:'a'.repeat(87),privateKey:'b'.repeat(43),workerToken});
  assert.equal((await q("select from cron.job where jobname='wow-push-retry' and active and schedule='* * * * *' and command='select public.wow_push_wake();'")).length,1);
  await manage('policy',{...owner,accountId,expectedMode:'manual',mode:'approval'});
  for(const decision of ['reject','approve','single']){
    const extra=proof();
    const pending=await open('session.open',await prepare(accountId,extra));
    assert.equal(pending.deviceApprovalPending,true);
    assert.deepEqual(await open('session.open',await prepare(accountId,extra)),pending);
    const {jobs}=await push('claim',{});
    assert.equal(jobs.length,3);
    const targets=new Set(),events=new Set();
    for(const job of jobs){
      const {event,recipient,subscription}=await push('prepare',job);
      events.add(event.id);targets.add(recipient.deviceId);
      assert.equal(subscription.endpoint.includes('/native/wowchat:'),recipient.deviceId==='owner-chat');
      assert.deepEqual(Object.keys(event.details).sort(),['expiresAt','route']);
      const payload=formatPushPayload(event,recipient);
      assert.equal(payload.kind,'device.request');
      assert.equal(payload.userId,owner.userId);assert.equal(payload.workspaceId,wid);
      assert.equal(payload.route,'worker-devices');
      assert(!JSON.stringify(payload).includes(pending.requestId));
      assert(Date.parse(payload.validUntil)<=Date.parse(event.details.expiresAt));
      assert.deepEqual(await push('recheck',job),{allowed:true});
    }
    assert.equal(events.size,1);
    assert.deepEqual([...targets].sort(),['owner-chat','owner-phone','owner-tablet']);
    if(decision==='single')await manage('policy',{...owner,accountId,mode:decision,expectedMode:'approval'});
    else await manage(decision,{...owner,requestId:pending.requestId});
    for(const job of jobs)assert.deepEqual(await push('recheck',job),{allowed:false});
    assert.equal((await q("select count(*)::int n from wow_push_jobs where status in ('leased','pending')"))[0].n,0);
  }
  assert((await q("select from net.local_test_calls where url like '%/functions/v1/wow-cloud/push-worker'")).length>0);
  await manage('policy',{...owner,accountId,expectedMode:'single',mode:'approval'});
  const ask=async()=>open('session.open',{...await prepare(accountId),deviceLabel:'PRIVATE'});
  const close=pending=>manage('reject',{...owner,requestId:pending.requestId});
  const allowBusiness=enabled=>q(`insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at)
    select $1,app_id,$2,'{}',1,now() from wow_apps.catalog where app_id in ('mark','showroom','accounting')
    on conflict(workspace_id,app_id) do update set enabled=excluded.enabled`,wid,enabled);
  const allowChat=enabled=>q(`insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,changed_by)
    values($1,$2,$3,$2) on conflict(workspace_id,account_id) do update set founder_denied=excluded.founder_denied`,
    wid,owner.userId,enabled?[]:['chat']);

  await t.test('business devices stay eligible when only native Chat access is revoked',async()=>{
    await allowChat(false);
    const pending=await ask(),{jobs}=await push('claim',{});
    assert.equal(jobs.length,2);
    for(const job of jobs)assert.notEqual((await push('prepare',job)).recipient.deviceId,'owner-chat');
    await close(pending);await allowChat(true);
  });
  await t.test('live grants are checked after lease and again before sending',async()=>{
    const pending=await ask(),{jobs}=await push('claim',{});
    assert.equal(jobs.length,3);
    const prepared=await Promise.all(jobs.map(job=>push('prepare',job)));
    await allowChat(false);
    for(const [index,job] of jobs.entries()){
      assert.deepEqual(await push('recheck',job),{allowed:prepared[index].recipient.deviceId!=='owner-chat'});
    }
    await allowChat(true);await allowBusiness(false);
    for(const job of jobs)assert.deepEqual(await push('recheck',job),{allowed:false});
    await close(pending);
    const blocked=await ask();
    assert.deepEqual((await push('claim',{})).jobs,[]);
    await close(blocked);await allowBusiness(true);
  });
  await t.test('Chat-only subscription reaches the native transport with a private notice',async()=>{
    await q("update wow_push_subscriptions set active=false where account_id=$1 and device_id in ('owner-phone','owner-tablet')",owner.userId);
    const staff=await account(wid,'sales');
    await manage('policy',{...owner,accountId:staff.userId,mode:'approval',expectedMode:'manual'});
    const pending=await open('session.open',{...await prepare(staff.userId),deviceLabel:'PRIVATE'});
    const deliveries=[];
    const dispatch=createPushWorker({rpc:push,fetch:async()=>{throw new Error('unexpected transport');},
      androidFcm:{send:async({token,payload,details,beforeSend,previewKey})=>{
        assert.equal(previewKey,Buffer.alloc(16,7).toString('base64url'));
        deliveries.push({token,payload,details,allowed:await beforeSend()});
        return {status:'sent',httpStatus:200};
      }}});
    const response=await dispatch(new Request('https://fixture.invalid/push-worker',{method:'POST',headers:{'x-wow-worker-token':workerToken}}));
    assert.equal(response.status,200);assert.equal((await response.json()).sent,1);
    assert.equal(deliveries.length,1);
    const [{token,payload,details,allowed}]=deliveries;
    assert.match(token,/^wowchat:/);assert.equal(allowed,true);
    assert.equal(payload.kind,'device.request');assert.equal(payload.userId,owner.userId);
    assert.equal(payload.deviceId,'owner-chat');assert.equal(payload.workspaceId,wid);
    assert.deepEqual(Object.keys(details).sort(),['expiresAt','route']);
    for(const value of ['PRIVATE',staff.userId,pending.requestId])assert(!JSON.stringify(payload).includes(value));
    await close(pending);
  });
});
