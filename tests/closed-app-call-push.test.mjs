import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {formatPushPayload} from '../supabase/functions/wow-cloud/push-events.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const device=require('../modules/platform/push/wow-push-device.js');
const read=path=>readFile(new URL(path,import.meta.url),'utf8');

async function setup({recipientRole='customer'}={}){
 const db=await createProviderTestDatabase(),manifest=JSON.parse(await read('../supabase/release.json'));
 for(const migration of manifest.migrations.slice(1))await db.exec(await read('../supabase/'+migration));
 const workspace=randomUUID(),owner=randomUUID(),customer=randomUUID(),ownerSid=randomUUID(),customerSid=randomUUID();
 await db.query("insert into public.wow_workspaces(id,name) values($1,'WOW')",[workspace]);
 for(const [id,sid,email,username,role] of [[owner,ownerSid,'test-owner@example.invalid','owner','owner'],
  [customer,customerSid,'test-customer@example.invalid','customer',recipientRole]]){
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,email]);
  await db.query("insert into auth.sessions(id,user_id) values($1,$2)",[sid,id]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)",
   [id,workspace,email,username,role,role==='owner'?[]:['chat.view','chat.edit']]);
  await db.query("insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)",[sid,id]);
 }
 const room=(await db.query('select wow_collab.direct_room($1,$2,$3) id',[workspace,owner,customer])).rows[0].id;
 return {db,workspace,owner,customer,ownerSid,customerSid,room};
}
const makeCall=async(db,uid,sid,room,kind='audio')=>(await db.query(
 "select public.wow_voice_service('start',$1::jsonb) result",
 [JSON.stringify({userId:uid,sessionId:sid,roomId:room,kind})])).rows[0].result;

test('native subscription is account-bound and cancellation reaches only its original native ring devices',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid,room}=await setup();t.after(()=>db.close());
 await db.exec("update public.wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
 const actor={userId:customer,sessionId:customerSid,expectedSessionVersion:1},origin='https://relay.example.org';
 async function subscribe(id,endpoint,extra={}){
   const data={...actor,deviceId:id,language:'en',endpointHash:createHash('sha256').update(endpoint).digest('hex'),
     subscription:{endpoint,keys:{p256dh:'A'.repeat(87),auth:'B'.repeat(22)}},...extra};
   return (await db.query("select public.wow_service('push.subscribe',$1) as s",[data])).rows[0].s;
 }
 const endpoint=origin+'/upA1b2C3d4E5f6?up=1';
 await assert.rejects(subscribe('native-test-1',endpoint),/INVALID_PUSH_SUBSCRIPTION/);
 const native=await subscribe('native-test-1',endpoint,{unifiedPushOrigin:origin});
 const fcmToken='testOnlyRegistrationToken0123456789:abc';
 const fcmEndpoint='https://fcm.googleapis.com/mark-robot/native/'+fcmToken;
 const fcm=await subscribe('fcm-device-1',fcmEndpoint,{subscription:{endpoint:fcmEndpoint,expirationTime:null}});
 assert.equal((await db.query('select p256dh,auth_key from public.wow_push_subscriptions where id=$1',[fcm.subscriptionId])).rows[0].p256dh,null);
 await assert.rejects(subscribe('fcm-invalid-keys',fcmEndpoint),/SUBSCRIPTION_BOUND_TO_OTHER_IDENTITY|wow_push_transport_keys_check/);
 await assert.rejects(subscribe('invalid-web-keys','https://fcm.googleapis.com/fcm/send/web-missing-keys',
   {subscription:{endpoint:'https://fcm.googleapis.com/fcm/send/web-missing-keys'}}),/wow_push_transport_keys_check/);
 await subscribe('browser-test-2','https://fcm.googleapis.com/fcm/send/web-fixture');
 await assert.rejects(subscribe('other-device-3',endpoint,{unifiedPushOrigin:origin,userId:owner,sessionId:ownerSid}),/SUBSCRIPTION_BOUND_TO_OTHER_IDENTITY/);
 const call=await makeCall(db,owner,ownerSid,room);
 await db.query("select public.wow_voice_service('accept',$1)",[{...actor,callId:call.id}]);
 const cancels=await db.query("select e.id,j.subscription_id from public.wow_push_events e join public.wow_push_jobs j on e.id=j.event_id where e.kind='call.cancel'");
 assert.deepEqual(cancels.rows.map(row=>row.subscription_id).sort(),[fcm.subscriptionId,native.subscriptionId].sort());
 const notice=await db.query("select wow_notify.payload('call.cancel',$1,$2,$3) payload",[call.id,workspace,customer]);
 assert.equal(notice.rows[0].payload.callId,call.id);
 assert.equal((await db.query("select wow_notify.payload('call',$1,$2,$3) payload",[call.id,workspace,customer])).rows[0].payload,null);
});

test('incoming call queues an opt-in push, not an artificial text message',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid,room}=await setup();t.after(()=>db.close());
 const deviceId='wow-test-call-device',subId=randomUUID(),endpoint='https://fcm.googleapis.com/fcm/send/test-fixture';
 const endpointHash=createHash('sha256').update(endpoint).digest('hex');
 await db.query("insert into public.wow_push_subscriptions(id,workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key,language) values($1,$2,$3,$4,1,$5,$6,$7,$8,$9,'ar')",
  [subId,workspace,customer,customerSid,deviceId,endpoint,endpointHash,'A'.repeat(87),'B'.repeat(22)]);
 const active=(await db.query('select count(*)::int n from public.wow_push_active_devices where account_id=$1',[customer])).rows[0].n;
 assert.equal(active,1);
 const call=await makeCall(db,owner,ownerSid,room,'video');
 assert.equal(call.status,'ringing');
 const missed=await db.query("select j.next_attempt_at=c.ring_until as delayed from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id join wow_voice.calls c on c.id=(e.record_id->>'id')::uuid where e.kind='call.missed' and e.recipient_id=$1",[customer]);
 assert.deepEqual(missed.rows,[{delayed:true}]);
 const getMissed=async()=>(await db.query("select wow_notify.payload('call.missed',$1,$2,$3) body",[call.id,workspace,customer])).rows[0].body;
 assert.equal(await getMissed(),null);
 await db.query("update wow_voice.calls set ring_until=now()-interval '1 second' where id=$1",[call.id]);
 const missedDetails=await getMissed();assert.equal(missedDetails.callId,call.id);assert.equal(missedDetails.originalCaller,owner);
 const message=formatPushPayload({id:randomUUID(),kind:'call.missed',details:missedDetails,createdAt:Date.now()},{language:'en'});
 assert.equal(message.title,'Missed call');assert.deepEqual(device.create(null).target(message),{route:'chat',permission:'chat.view',params:{roomId:room}});
 await db.query("update wow_voice.calls set ring_until=now()+interval '40 seconds' where id=$1",[call.id]);
 const events=(await db.query("select * from public.wow_push_events where kind='call'")).rows;
 assert.equal(events.length,1);assert.equal(events[0].record_store,'voice');assert.equal(events[0].recipient_id,customer);
 const jobs=(await db.query('select * from public.wow_push_jobs where event_id=$1',[events[0].id])).rows;
 assert.equal(jobs.length,1);assert.equal(jobs[0].subscription_id,subId);
 const details=(await db.query("select wow_notify.payload('call',$1,$2,$3) body",
  [call.id,workspace,customer])).rows[0].body;
 await db.query("update wow_voice.calls set status='active' where id=$1",[call.id]);
 const pendingInvite=(await db.query("select wow_notify.payload('call',$1,$2,$3) body",[call.id,workspace,customer])).rows[0].body;
 assert.equal(pendingInvite.callId,call.id);
 await db.query("update wow_voice.calls set status='ringing' where id=$1",[call.id]);
 assert.equal(details.callId,call.id);assert.equal(details.roomId,room);
 assert.equal(details.mediaKind,'video');assert.equal(details.callerName,'owner');
 const payload=formatPushPayload({id:events[0].id,kind:'call',details,createdAt:Date.now()},
  {workspaceId:workspace,userId:customer,deviceId,bindingId:randomUUID(),sessionVersion:1,
   validUntil:details.expiresAt,language:'ar',companyName:'Fixture\nCompany'});
 assert.equal(payload.kind,'call');assert.equal(payload.route,'chat');
 assert.deepEqual(payload.params,{roomId:room,callId:call.id});
 assert.match(payload.title,/فيديو/);
 assert.match(payload.title,/^Fixture Company · /);
 assert.deepEqual(device.create(null).target(payload),{route:'chat',permission:'chat.view',
  params:{roomId:room,callId:call.id}});
 assert.equal((await db.query('select count(*)::int n from wow_collab.messages')).rows[0].n,0);
 await db.query("select public.wow_voice_service('accept',$1::jsonb)",
  [JSON.stringify({callId:call.id,userId:customer,sessionId:customerSid})]);
 const stale=(await db.query("select wow_notify.payload('call',$1,$2,$3) body",
  [call.id,workspace,customer])).rows[0].body;
 assert.equal(stale,null);
 await db.query("update wow_voice.calls set ring_until=now()-interval '1 second' where id=$1",[call.id]);
 assert.equal(await getMissed(),null);
});

test('without an opted-in device, the application does not fabricate push delivery',async t=>{
 const {db,owner,ownerSid,room}=await setup();t.after(()=>db.close());
 const call=await makeCall(db,owner,ownerSid,room,'audio');
 assert.equal(call.status,'ringing');
 const count=(await db.query("select count(*)::int n from public.wow_push_events where kind='call'")).rows[0].n;
 assert.equal(count,0);
});

test('a closed employee app remains reachable after idle expiry without granting protected access',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid,room}=await setup({recipientRole:'sales'});t.after(()=>db.close());
 const proof='a'.repeat(64),subId=randomUUID(),endpoint='https://fcm.googleapis.com/fcm/send/closed-employee-fixture';
 await db.query('insert into public.wow_account_installations(account_id,digest) values($1,$2)',[customer,proof]);
 await db.query("insert into public.wow_push_subscriptions(id,workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key,language) values($1,$2,$3,$4,1,'remembered-employee',$5,$6,$7,$8,'ar')",
  [subId,workspace,customer,customerSid,endpoint,createHash('sha256').update(endpoint).digest('hex'),'A'.repeat(87),'B'.repeat(22)]);
 await db.query("update public.wow_sessions set started_at=now()-interval '45 days',last_active_at=now()-interval '45 days' where session_id=$1",[customerSid]);
 const reachable=async()=>(await db.query('select count(*)::int n from public.wow_push_active_devices where id=$1',[subId])).rows[0].n;
 assert.equal(await reachable(),1);
 const actor={userId:customer,sessionId:customerSid,installationHash:proof};
 await assert.rejects(db.query("select public.wow_service('session.snapshot',$1)",[actor]),/SESSION_EXPIRED/);
 const call=await makeCall(db,owner,ownerSid,room,'audio');assert.equal(call.status,'ringing');
 const jobs=(await db.query("select count(*)::int n from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id where e.kind='call' and e.recipient_id=$1 and j.subscription_id=$2",[customer,subId])).rows[0];
 assert.equal(jobs.n,1,'a real call creates the opted-in employee delivery job after a long browser absence');
 const payload=(await db.query("select wow_notify.payload('call',$1,$2,$3) body",[call.id,workspace,customer])).rows[0].body;
 assert.equal(payload.callId,call.id);assert.ok(Date.parse(payload.expiresAt)>Date.now());
 // Every actual revocation boundary still removes the delivery target. These
 // transactions roll back, so each case independently checks the same device.
 const denials=[
  ["update public.wow_push_subscriptions set active=false where id=$1",subId],
  ["update public.wow_push_subscriptions set expires_at=now()-interval '1 second' where id=$1",subId],
  ['update public.wow_sessions set closed_at=now() where session_id=$1',customerSid],
  ['update public.wow_sessions set session_version=2 where session_id=$1',customerSid],
  ["update public.wow_accounts set status='suspended' where id=$1",customer],
  ["update public.wow_accounts set expires_at=now()-interval '1 second' where id=$1",customer],
  ["update public.wow_accounts set permissions='{}' where id=$1",customer],
  ["update public.wow_workspaces set status='suspended' where id=$1",workspace],
  ["update auth.sessions set not_after=now()-interval '1 second' where id=$1",customerSid],
  ['delete from auth.sessions where id=$1',customerSid],
  ['update auth.users set deleted_at=now() where id=$1',customer],
  ["update auth.users set banned_until=now()+interval '1 day' where id=$1",customer],
  ['update auth.users set is_anonymous=true where id=$1',customer]
 ];
 for(const [sql,id] of denials){await db.exec('begin');try{await db.query(sql,[id]);assert.equal(await reachable(),0,sql);}finally{await db.exec('rollback');}}
 assert.equal((await db.query("select has_table_privilege('anon','public.wow_push_active_devices','select') anon,has_table_privilege('authenticated','public.wow_push_active_devices','select') authenticated")).rows[0].anon,false);
 assert.equal((await db.query("select has_table_privilege('authenticated','public.wow_push_active_devices','select') allowed")).rows[0].allowed,false);
 // Opening the invitation must renew through the fresh-provider-only RPC first.
 const renewed=(await db.query('select public.wow_session_refresh($1) result',[actor])).rows[0].result;
 assert.equal(renewed.identity.currentAccount.id,customer);assert.equal(renewed.identity.currentAccount.role,'sales');
 const status=(await db.query("select public.wow_voice_service('status',$1) result",[{...actor,callId:call.id}])).rows[0].result;
 assert.equal(status.id,call.id);
 await db.query("select public.wow_service('session.close',$1)",[actor]);assert.equal(await reachable(),0);
});

test('notification navigation rejects arbitrary routes and forged call identifiers',()=>{
 const room=randomUUID(),callId=randomUUID();
 const base={kind:'call',route:'chat',params:{roomId:room,callId}};
 assert.equal(device.create(null).target(base).params.callId,callId);
 assert.equal(device.create(null).target({...base,route:'settings'}),null);
 assert.equal(device.create(null).target({...base,params:{roomId:room,callId:'../../settings'}}),null);
 assert.equal(device.create(null).target({...base,params:{roomId:'bogus',callId}}),null);
});


test('a notification resumes its exact authorized invitation; closing the chat preserves ringing on other devices',async()=>{
 const {runInNewContext}=await import('node:vm');
 const roomId=randomUUID(),callId=randomUUID(),me=randomUUID(),callerId=randomUUID();
 const response={id:callId,roomId,callerId,status:'ringing',participants:[{id:me,status:'invited'},{id:callerId,status:'joined'}]};
 const context={WFCallRealtime:{},RTCPeerConnection:class {}};
 runInNewContext(await read('../modules/chat/call-manager.js'),context);
 const requests=[];
 const api={getSession:()=>({userId:me,authenticated:true}),realtimeCredentials:async()=>({}),
  async request(action,data){requests.push([action,data.callId]);return response;}};
 const open=room=>context.WFCallManager.create({api,invitation:{roomId:room,callId}});
 const manager=open(roomId);await manager.poll();assert.equal(manager.getState().call.id,callId);manager.stop();
 assert.deepEqual(requests,[['chat.call.status',callId]]);
 const otherRoom=open(randomUUID());await otherRoom.poll();assert.equal(otherRoom.getState().call,null);otherRoom.stop();
 response.participants[0].status='joined';
 const answeredOnOtherDevice=open(roomId);await answeredOnOtherDevice.poll();assert.equal(answeredOnOtherDevice.getState().call,null);
 answeredOnOtherDevice.stop();assert(requests.every(([action])=>action==='chat.call.status'));
});

test('locked explicit decline needs the current device proof and its original authorized invitation',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid,room}=await setup();t.after(()=>db.close());
 const endpoint='https://fcm.googleapis.com/mark-robot/native/'+'z'.repeat(40),key=Buffer.alloc(16,9).toString('base64url');
 await db.exec("update public.wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
 const data={userId:customer,sessionId:customerSid,expectedSessionVersion:1,language:'en',deviceId:'decline-fixture',
   endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,keys:{auth:key}}};
 const sub=(await db.query("select public.wow_service('push.subscribe',$1) as s",[data])).rows[0].s;
 const call=await makeCall(db,owner,ownerSid,room,'video');
 const event=(await db.query("select id from public.wow_push_events where kind='call' and recipient_id=$1",[customer])).rows[0].id;
 const status=async()=>(await db.query('select status from wow_voice.participants where call_id=$1 and account_id=$2',[call.id,customer])).rows[0].status;
 const sign=(binding,id)=>createHmac('sha256',createHash('sha256').update('mark.robot.native.decline.v1\n'+key).digest()).update(binding+'\n'+id).digest('hex');
 const decline=(id,binding,proof)=>db.query('select public.wow_native_decline($1,$2,$3)',[id,binding,proof]);
 await decline(event,sub.bindingId,'0'.repeat(64));assert.equal(await status(),'invited');
 const other=randomUUID();await decline(other,sub.bindingId,sign(sub.bindingId,other));assert.equal(await status(),'invited');
 await decline(event,sub.bindingId,sign(sub.bindingId,event));assert.equal(await status(),'declined');
 await decline(event,sub.bindingId,sign(sub.bindingId,event));assert.equal(await status(),'declined');
});

test('inline reply authorizes one exact device, room and parent, detects tampering and deduplicates retries',async t=>{
 const {db,owner,customer,ownerSid,customerSid,room}=await setup();t.after(()=>db.close());
 const endpoint='https://fcm.googleapis.com/mark-robot/native/'+'r'.repeat(40),key=Buffer.alloc(16,3).toString('base64url');
 await db.exec("update public.wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
 const opts={userId:customer,sessionId:customerSid,expectedSessionVersion:1,language:'en',deviceId:'reply-fixture',
   endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,keys:{auth:key}}};
 const {bindingId}= (await db.query("select public.wow_service('push.subscribe',$1) s",[opts])).rows[0].s;
 const sent=(await db.query("select public.wow_chat_service('send',$1) s",[{roomId:room,userId:owner,sessionId:ownerSid,requestId:randomUUID(),text:'Original'}])).rows[0].s;
 await db.query("select wow_notify.handoff(20)");
 const event=(await db.query("select id from public.wow_push_events where kind='chat' and record_id->>'id'=$1 and recipient_id=$2",[sent.id,customer])).rows[0].id;
 const message='Reply from the fixture',sign=(id,body)=>createHmac('sha256',createHash('sha256').update('mark.robot.native.reply.v1\n'+key).digest()).update(bindingId+'\n'+id+'\n'+body).digest('hex');
 const reply=async(id,body,proof)=>(await db.query('select public.wow_native_reply($1,$2,$3,$4) ok',[id,bindingId,proof,body])).rows[0].ok;
 assert.equal(await reply(event,'Changed',sign(event,message)),false);
 assert.equal(await reply(event,message,sign(event,message)),true);
 assert.equal(await reply(event,message,sign(event,message)),true);
 assert.equal(await reply(event,'Changed',sign(event,'Changed')),false);
 const row=await db.query('select room_id,author_id,reply_id::text,text_body from wow_collab.messages where request_id=$1',[event]);
 assert.deepEqual(row.rows,[{room_id:room,author_id:customer,reply_id:sent.id,text_body:message}]);
 await db.query('update public.wow_push_subscriptions set active=false where binding_id=$1',[bindingId]);
 assert.equal(await reply(event,message,sign(event,message)),false);
});

test('Third attendee gets a fresh scoped push after the original ring window; accepting suppresses repeat delivery',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid,room}=await setup({recipientRole:'sales'});t.after(()=>db.close());
 const id=randomUUID(),sid=randomUUID(),endpoint='https://fcm.googleapis.com/fcm/send/guest-only';
 await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'guest@example.invalid',now())",[id]);
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,id]);
 await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,'guest@example.invalid','guest','Guest','sales',array['chat.view','chat.edit'])",[id,workspace]);
 await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sid,id]);
 await db.query("insert into public.wow_push_subscriptions(id,workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key,language) values($1,$2,$3,$4,1,'guest-device',$5,$6,$7,$8,'ar')",[randomUUID(),workspace,id,sid,endpoint,createHash('sha256').update(endpoint).digest('hex'),'A'.repeat(87),'B'.repeat(22)]);
 const call=await makeCall(db,owner,ownerSid,room,'audio');
 const action=async(op,uid,session,data={})=>(await db.query('select public.wow_voice_service($1,$2::jsonb) val',[op,{userId:uid,sessionId:session,callId:call.id,roomId:room,...data}])).rows[0].val;
 await action('accept',customer,customerSid);
 await db.query("update wow_voice.calls set ring_until=now()-interval '1 minute' where id=$1",[call.id]);
 await action('invite',owner,ownerSid,{targetId:id});
 const payload=async kind=>(await db.query('select wow_notify.payload($1,$2,$3,$4) b',[kind,call.id,workspace,id])).rows[0].b;
 assert.equal((await payload('call')).callId,call.id);
 assert.equal(await payload('call.missed'),null);
 assert.deepEqual((await db.query('select distinct e.kind from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id where e.recipient_id=$1 order by kind',[id])).rows.map(r=>r.kind),['call','call.missed']);
 await action('accept',id,sid);
 assert.equal(await payload('call'),null);
 assert.equal((await payload('call.cancel')).callId,call.id);
 assert.equal(await payload('call.missed'),null);
});

test('Management requires a verified owner and rechecks activation when a closed-app job is about to send',async t=>{
 const {db,workspace,owner,customer,ownerSid,customerSid}=await setup();t.after(()=>db.close());
 await db.exec(await read('../supabase/modules/management-push.sql'));
 await db.exec("update public.wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
 const actor={userId:owner,sessionId:ownerSid,expectedSessionVersion:1,deviceId:'wow-management-test-device'};
 const endpoint='https://fcm.googleapis.com/mark-robot/native/wowmanagement:onlyTest_0123456789012345678901234567890';
 const subscribe=async(overrides={})=>(await db.query("select public.wow_service('push.subscribe',$1) result",
  [{...actor,...overrides,language:'ar',endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,expirationTime:null}}])).rows[0].result;
 await assert.rejects(subscribe(),/ACCESS_DENIED/);
 await db.query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[workspace]);
 await assert.rejects(subscribe({userId:customer,sessionId:customerSid}),/ACCESS_DENIED/);
 const enrolled=await subscribe();assert(enrolled.bindingId);
 const allow=async kind=>(await db.query("select wow_apps.management_alert_allowed($1,$2) ok",[owner,kind])).rows[0].ok;
 assert.equal(await allow('chat'),false);assert(await allow('proforma'));assert.equal(await allow('operations'),false);
 for(const kind of ['call','call.missed','call.cancel'])assert.equal(await allow(kind),false,kind);
 await db.query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'chat',false,'{}',1,now())",[workspace]);
 assert.equal(await allow('call'),false);
 assert.equal((await db.query("select public.wow_service('push.test',$1) result",[actor])).rows[0].result.queued,true);
 const worker=async(action,data)=>(await db.query('select public.wow_push_worker($1,$2) as x',[action,data])).rows[0].x;
 const [job]=(await worker('claim',{})).jobs;
 const prepared=await worker('prepare',job);
 assert.equal(prepared.subscription.endpoint,endpoint);
 assert.equal(prepared.recipient.bindingId,enrolled.bindingId);
 assert.equal((await worker('recheck',job)).allowed,true);
 await db.query("update wow_apps.access set enabled=false where workspace_id=$1 and app_id='management'",[workspace]);
 assert.equal((await worker('recheck',job)).allowed,false);
 assert.equal((await db.query("select has_function_privilege('authenticated','wow_apps.management_alert_allowed(uuid,text)','execute') granted")).rows[0].granted,false);
});
