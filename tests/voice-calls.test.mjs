import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {voiceServiceFixture as fixture} from './fixtures/voice-service.mjs';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';

const read=p=>readFile(new URL(p,import.meta.url),'utf8');

test('Direct video call: answer, timer, end and history; original messages untouched',async t=>{
 const x=await fixture();t.after(()=>x.db.close());
 const {request,direct,people,db}=x;
 assert.equal((await request('owner','inbox')).calls.length,0);
 const call=await request('owner','start',{roomId:direct,kind:'video'});
 assert.equal(call.status,'ringing');assert.equal(call.kind,'video');assert.equal(call.participants.length,2);
 await assert.rejects(request('worker','status',{callId:call.id}),/ACCESS_DENIED/);
 await assert.rejects(request('owner','start',{roomId:direct,kind:'audio'}),/VOICE_BUSY/);
 const inbox=await request('customer','inbox');
 assert.equal(inbox.calls[0].callerId,people.owner.id);
 await assert.rejects(request('owner','accept',{callId:call.id}),/VOICE_CALL_UNAVAILABLE/);
 assert.equal((await request('customer','accept',{callId:call.id})).status,'active');
 assert.equal((await request('owner','connected',{callId:call.id})).status,'active');
 assert.equal((await request('owner','heartbeat',{callId:call.id})).status,'active');
 assert.equal((await request('owner','end',{callId:call.id})).status,'completed');
 const history=(await request('customer','history',{roomId:direct})).history;
 assert.equal(history.length,1);assert.equal(history[0].status,'completed');assert.equal(history[0].kind,'video');
 assert(history[0].durationSeconds>=0);
 const declined=await request('owner','start',{roomId:direct,kind:'audio'});
 await request('customer','decline',{callId:declined.id});
 assert.equal((await request('owner','status',{callId:declined.id})).status,'declined');
 const missed=await request('owner','start',{roomId:direct,kind:'audio'});
 await request('owner','end',{callId:missed.id});
 assert.equal((await request('owner','status',{callId:missed.id})).status,'missed');
 assert.equal((await db.query('select count(*)::int n from wow_collab.messages')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from wow_voice.calls')).rows[0].n,3);
});

test('Group calls only invite eligible members (3-person mesh)',async t=>{
 const x=await fixture();t.after(()=>x.db.close());
 const {request,group,db}=x;
 await assert.rejects(request('customer','start',{roomId:group,kind:'audio'}),/ACCESS_DENIED/);
 const call=await request('worker','start',{roomId:group,kind:'audio'});
 assert.equal(call.participants.length,3);
 await assert.rejects(request('outside','status',{callId:call.id}),/ACCESS_DENIED/);
 assert.equal((await request('owner','accept',{callId:call.id})).status,'active');
 assert.equal((await request('third','decline',{callId:call.id})).status,'active');
 assert.equal((await request('worker','connected',{callId:call.id})).status,'active');
 assert.equal((await request('owner','leave',{callId:call.id})).status,'completed');
 assert.equal((await db.query('select count(*)::int n from wow_collab.messages')).rows[0].n,0);
});

test('History returns only the signed-in participant disposition for a real group call',async t=>{
 const {request,group,people,db}=await fixture();t.after(()=>db.close());
 const migration=await read('../supabase/modules/call-history-participant.sql');
 await db.exec(migration);await db.exec(migration);
 const {id}=await request('worker','start',{roomId:group,kind:'audio'}),target={callId:id};
 await request('owner','accept',target);await request('third','decline',target);
 await request('worker','connected',target);await request('worker','end',target);
 const first=async who=>(await request(who,'history',{roomId:group})).history.find(row=>row.id===id);
 const owner=await first('owner'),third=await first('third');
 assert.equal(third.status,'completed');assert.equal(third.selfParticipantStatus,'declined');assert.equal(third.selfJoinedAt,null);
 assert.ok(third.selfLeftAt);assert.ok(owner.selfJoinedAt);assert.ok(owner.selfLeftAt);
 const second=await request('worker','start',{roomId:group,kind:'video'});
 await request('owner','accept',{callId:second.id});await request('worker','connected',{callId:second.id});await request('worker','end',{callId:second.id});
 const missed=(await request('third','history',{roomId:group})).history.find(row=>row.id===second.id);
 assert.equal(missed.status,'completed');assert.equal(missed.selfParticipantStatus,'left');assert.equal(missed.selfJoinedAt,null);
 await assert.rejects(request('outside','history',{roomId:group}),/ACCESS_DENIED/);
 await db.query("update wow_collab.members set state='removed' where room_id=$1 and account_id=$2",[group,people.third.id]);
 await assert.rejects(request('third','history',{roomId:group}),/ACCESS_DENIED/);
});

test('Session revocation and realtime topic RLS block unauthorized listening',async t=>{
 const x=await fixture();t.after(()=>x.db.close());
 const {request,direct,group,people,db}=x;
 await assert.rejects(request('owner','start',{roomId:randomUUID(),kind:'audio'}),/ACCESS_DENIED/);
 await assert.rejects(request('owner','start',{roomId:direct,kind:'screen'}),/INVALID_VOICE_REQUEST/);
 const call=await request('owner','start',{roomId:direct,kind:'audio'});
 await request('customer','accept',{callId:call.id});
 await db.query("select set_config('request.jwt.claims',$1,false)",
 [JSON.stringify({sub:people.customer.id,session_id:people.customer.sid,role:'authenticated'})]);
 await db.query("select set_config('realtime.topic',$1,false)",['wow-call-room:'+direct]);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,true);
 await db.query("select set_config('realtime.topic',$1,false)",['wow-call:'+call.id]);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,true);
 await db.query("select set_config('realtime.topic',$1,false)",['wow-call-room:'+group]);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,false);
 await db.query("select set_config('realtime.topic',$1,false)",['public:unrelated']);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,false);
 await db.query("select set_config('realtime.topic',$1,false)",['wow-call:'+call.id]);
 await db.query("update public.wow_sessions set last_active_at=now()-interval '31 minutes' where session_id=$1",[people.customer.sid]);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,false);
 await db.query("update public.wow_sessions set closed_at=now() where session_id=$1",[people.customer.sid]);
 await db.query("select set_config('realtime.topic',$1,false)",['wow-call:'+call.id]);
 assert.equal((await db.query('select private_voice.allowed() allowed')).rows[0].allowed,false);
 await assert.rejects(request('customer','status',{callId:call.id}),/SESSION_REVOKED/);
});

test('TURN credentials are short-lived and never reveal the shared secret',async()=>{
 const user=randomUUID(),sid=randomUUID(),callId=randomUUID(),roomId=randomUUID(),events=[];
 const secret='TEST-THIS-IS-A-LONG-RANDOM-SECRET-ROTATE-IN-PRODUCTION';
 const actor={userId:user,sessionId:sid};
 const moduleRpc=async(name,action,data)=>{
  events.push({name,action,data});assert.equal(name,'wow_voice_service');
  if(action==='status')return {status:'active',participants:[{id:user,status:'joined'}]};
  return {ok:true};
 };
 const calls=createChatActions({moduleRpc,storage:{},
  voiceTurn:{urls:'turn:turn.example.invalid:3478?transport=udp,turns:turn.example.invalid:5349?transport=tcp',secret}});
 await calls['chat.call.start']({actor,body:{roomId,kind:'video'}});
 assert.deepEqual(events[0].data,{roomId,kind:'video',userId:user,sessionId:sid});
 const ice=await calls['chat.call.ice']({actor,body:{callId}});
 assert.equal(ice.relayReady,true);assert.equal(ice.iceServers.length,1);assert.equal(ice.iceServers[0].urls.length,2);
 assert.equal(ice.iceServers[0].credential,createHmac('sha1',secret).update(ice.iceServers[0].username).digest('base64'));
 const fallback=await createChatActions({moduleRpc,storage:{},voiceTurn:{}})['chat.call.ice']({actor,body:{callId}});
 assert.equal(fallback.relayReady,false);
});

test('WOW familiar chat UI, in-chat events, customer signup and release source preserved',async()=>{
 const [signup,html,sw,workspace,ui,manager,channel,manifest]=await Promise.all([
 read('../modules/customer-auth/workspace.js'),read('../index.html'),read('../sw.js'),
 read('../modules/chat/workspace.js'),read('../modules/chat/call-ui.js'),
 read('../modules/chat/call-manager.js'),read('../modules/chat/realtime-channel.js'),
 read('../supabase/release.json')]);
 assert.match(signup,/actions\.append\(button\('register'/);
 assert.match(signup,/flow==='register'\?options\?\.registrationEnabled:options\?\.recoveryEnabled/);
 assert.match(signup,/if\(enabled===true\)\{mode=flow/);
 const emailAsset=/<script\b[^>]*src="(\.\/modules\/customer-auth\/workspace\.js\?v=\d+)"/.exec(html)?.[1];
 assert(emailAsset&&sw.includes("'"+emailAsset+"'"),'precache the same email entry as the sign-in page');
 const callUIAsset=/<script\b[^>]*src="(modules\/chat\/call-ui\.js\?v=\d+)"/.exec(html)?.[1];
 assert(callUIAsset,"load the call interface");
 assert(sw.includes("'./"+callUIAsset+"'"),"precache the exact call interface used by the page");
 const channelAsset=/<script\b[^>]*src="(modules\/chat\/realtime-channel\.js\?v=\d+)"/.exec(html)?.[1];
 assert(channelAsset,"load the realtime call transport");
 assert(sw.includes("'./"+channelAsset+"'"),"precache the exact call transport used by the page");
 const pageRelease=/<script\b[^>]*src="app-updates\.js[^"]*"[^>]*data-release="(\d+)"/.exec(html)?.[1];
 // A shell-only hotfix uses a separate cache while keeping the same numeric release.
 const workerRelease=/\bconst CACHE_NAME\s*=\s*'wow-furniture-v(\d+)-cloud(?:-[a-z0-9]+)*'/.exec(sw)?.[1];
 assert(pageRelease&&Number(pageRelease)>=240,'retain the voice-call release baseline');
 assert.equal(pageRelease,workerRelease,'page and worker releases must match');
 // Compiled and editable builds use different local identifiers. Verify that
 // the mounted call UI supplies the same room for direct and team controls.
 // A minifier may merge the mount with the preceding const declaration.
 const mounted=/(?:\bconst\s+|,\s*)([\w$]+)\s*=\s*[\w$]+\.callUi\s*\|\|\s*[\w$]+\.WFChatCallUI\?\.mount\?\.\(/.exec(workspace);
 assert(mounted,'bind the chat call UI');
 const controls=/([\w$]+)\.kind\s*===\s*['"]team['"]\s*\?\s*([\w$]+)\.controls\(\1,\s*[\w$]+\)\s*:\s*\2\.controls\(\1\)/.exec(workspace);
 assert(controls,'team and direct call controls share the current room');
 assert.equal(controls[2],mounted[1],'render controls on the mounted UI');
 const history=/([\w$]+)\?\.renderHistoryInFeed\?\.\(\)/.exec(workspace);
 assert.equal(history?.[1],mounted[1],'the same UI renders history in the chat feed');
 assert.match(workspace,/wf-chat-bubble/);assert.match(ui,/wf-chat-call-chip/);
 assert.match(manager,/WFCallManager/);assert.match(channel,/config:\{private:true/);
 const schema=JSON.parse(manifest);
 assert.equal(schema.version,250);
 const expectedTail=['modules/employee-phone-767.sql','modules/team-entry-status.sql','modules/employee-purge.sql',
   'modules/company-books.sql','modules/company-book-notifications.sql','modules/company-books-offline.sql',
   'modules/account-recovery.sql','modules/worker-reward-rules.sql','modules/accounting-catalog-notifications.sql','modules/worker-rewards-currency.sql'];
 assert.deepEqual(schema.migrations.slice(-expectedTail.length),expectedTail);
 assert.ok(schema.migrations.indexOf('modules/chat-parts-766.sql')>schema.migrations.indexOf('modules/offline-pages-765.sql'));
 assert.ok(schema.migrations.indexOf('modules/offline-pages-765.sql')>schema.migrations.indexOf('modules/company-storage-controls.sql'));
 assert.ok(schema.migrations.indexOf('modules/rewards-guide.sql')>schema.migrations.indexOf('modules/chat-status.sql'));
 assert.ok(schema.migrations.indexOf('modules/management-push.sql')>schema.migrations.indexOf('modules/worker-device-alerts.sql'));
 assert.ok(schema.migrations.includes('modules/platform-call-metrics.sql'));
 assert.ok(schema.migrations.includes('modules/chat-proforma-v2.sql'));
 const devices=schema.migrations.indexOf('modules/worker-device-approval.sql');
 for(const prerequisite of ['device-pairing','session-renewal','member-apps']){
   const index=schema.migrations.indexOf('modules/'+prerequisite+'.sql');
   assert.ok(index>=0&&index<devices,prerequisite+' must precede worker device approvals');
 }
 assert.ok(schema.migrations.indexOf('modules/worker-rewards.sql')>devices);
 assert.ok(schema.migrations.indexOf('modules/worker-device-alerts.sql')>devices);
});

test('founder can independently limit or pause one company and call leases honor its UTC budget',async t=>{
 const {db,workspace,people,direct,request}=await fixture();t.after(()=>db.close());
 for(const name of ['gallery','platform-companies','tenant-limits','tenant-seats','account-installations','platform-plan-entitlements','company-call-controls','company-call-controls']){
   await db.exec(await read('../supabase/modules/'+name+'.sql'));
 }
 await db.query('insert into public.wow_platform_owners(user_id) values($1)',[people.owner.id]);
 const report=(extra,actor=people.owner)=>db.query("select public.wow_platform_limits($1,$2,'platform.plans.list',$3) r",
   [actor.id,actor.sid,JSON.stringify(extra)]).then(x=>x.rows[0].r);
 await db.exec(await read('../supabase/modules/provider-usage.sql'));
 assert.equal((await report({includeServerUsage:true})).serverUsage,null);
 const metric={key:'egress_gb',unit:'GB',scope:'organization',used:0.125,limit:250};
 const importUsage=(stamp,values)=>db.query("select public.wow_record_provider_usage('2020-01-21','2020-02-21',$1,$2) saved",
   [stamp,JSON.stringify(values)]).then(r=>r.rows[0].saved);
 assert.equal(await importUsage('2020-02-01T00:00:00Z',[metric]),true);
 assert.equal(await importUsage('2020-01-30T00:00:00Z',[{...metric,used:50}]),false);
 await assert.rejects(importUsage('2020-02-02T00:00:00Z',[metric,metric]),/INVALID_REQUEST/);
 await assert.rejects(report({includeServerUsage:true},people.worker),/ACCESS_DENIED/);
 const snap=(await report({includeServerUsage:true})).serverUsage;
 assert.equal(snap.stale,true);assert.equal(snap.periodStart,'2020-01-21');assert.equal(snap.metrics[0].remaining,249.875);
 assert.equal((await report({includeFounderCostReport:true})).founderCostReport,null);
 await db.exec("insert into wow_limits.founder_cost_report(html) values('<h1>Private fixture</h1>')");
 assert.ok(!Object.hasOwn(await report({}),'founderCostReport'));
 assert.equal((await report({includeFounderCostReport:true})).founderCostReport.html,'<h1>Private fixture</h1>');
 await assert.rejects(report({includeFounderCostReport:true},people.worker),/ACCESS_DENIED/);
 const guide=(name,doc,actor=people.owner)=>db.query('select public.wow_platform_limits($1,$2,$3,$4) r',
   [actor.id,actor.sid,'platform.plans.'+name,JSON.stringify({founderGuide:doc})]).then(x=>x.rows[0].r);
 await db.exec("insert into wow_limits.founder_cost_report_translations(language,html) values('tr','<h1>Özel</h1>')");
 const translated=(await guide('list',{operation:'read',id:'cost-report',language:'tr-TR'})).file;
 assert.equal(translated.language,'tr');assert.match(translated.filename,/-TR\.html$/);
 assert.deepEqual(translated.supportedLanguages,['ar','tr']);
 assert.equal(Buffer.from(translated.base64,'base64').toString(),'<h1>Özel</h1>');
 assert.equal((await guide('list',{operation:'read',id:'cost-report',language:'en'})).file.language,'ar');
 const upload={operation:'add',id:randomUUID(),filename:'guide.txt',category:'general',base64:Buffer.from('guide').toString('base64')};
 const saved=await guide('save',upload);
 assert.equal(saved.file.sizeBytes,5);assert.ok(!Object.hasOwn(saved.file,'base64'));
 assert.deepEqual(await guide('save',upload),saved);
 await assert.rejects(guide('save',{...upload,filename:'other.txt'}),/CONFLICT/);
 await assert.rejects(guide('save',{...upload,id:randomUUID(),filename:'fake.pdf'}),/INVALID_REQUEST/);
 await assert.rejects(guide('save',{...upload,id:randomUUID(),filename:'unsafe.html'}),/INVALID_REQUEST/);
 await assert.rejects(guide('list',{operation:'list'},people.worker),/ACCESS_DENIED/);
 assert.equal((await guide('list',{operation:'read',id:upload.id})).file.base64,upload.base64);
 const list=await guide('list',{operation:'list'});assert.equal(list.files.length,2);
 assert.equal(list.files[0].id,'cost-report');assert.ok(list.files.every(file=>!Object.hasOwn(file,'base64')));
 const limits=(action,data,who='owner')=>db.query('select public.wow_platform_limits($1,$2,$3,$4::jsonb) r',
   [people[who].id,people[who].sid,'platform.limits.'+action,JSON.stringify({workspaceId:workspace,...data})]).then(x=>x.rows[0].r);
 const set=(version,enabled,voiceMinutes,videoMinutes)=>limits('set',{callControls:{version,enabled,voiceMinutes,videoMinutes}});
 assert.equal((await limits('get',{})).callControls.version,0);
 await assert.rejects(limits('get',{},'outside'),/ACCESS_DENIED/);
 const limited=await set(0,true,1,0);
 assert.equal(limited.effectiveVoiceMinutes,1);assert.equal(limited.effectiveVideoMinutes,0);
 const outside=(await db.query('select workspace_id as id from wow_accounts where id=$1',[people.outside.id])).rows[0].id;
 assert.equal((await limits('get',{workspaceId:outside})).effectiveVideoMinutes,null);
 assert.equal(limited.callControls.version,1);assert.equal((await set(0,true,1,0)).callControls.version,1);
 await assert.rejects(set(0,false,null,null),/CONFLICT/);
 await assert.rejects(set(1,true,-1,null),/INVALID_LIMITS/);
 await assert.rejects(request('owner','start',{roomId:direct,kind:'video'}),/VIDEO_MINUTES_EXHAUSTED/);
 const {id}=await request('owner','start',{roomId:direct,kind:'audio'});const call={callId:id};
 await request('customer','accept',call);await request('owner','connected',call);
 await db.query("update wow_voice.calls set started_at=now()-interval '45 seconds' where id=$1",[id]);
 const leased=await request('owner','heartbeat',call);
 assert.ok(new Date(leased.expiresAt).getTime()-Date.now()<16500);
 await set(1,false,1,0);
 assert.equal((await request('owner','heartbeat',call)).status,'completed');
 assert.ok((await limits('get',{})).usedVoiceMinutes>=0.75);
 await assert.rejects(request('owner','start',{roomId:direct,kind:'audio'}),/ACCESS_DENIED/);
 const inherited=await set(2,true,null,null);
 assert.equal(inherited.callControls.version,3);assert.equal(inherited.effectiveVideoMinutes,null);
 assert.ok((await request('owner','start',{roomId:direct,kind:'video'})).id);
});

test('Mid-call guests gain only the accepted call topic and their own deadline',async t=>{
 const {db,request,workspace,people}=await fixture();t.after(()=>db.close());
 const migration=await read('../supabase/modules/call-live-invites.sql');
 await db.exec(await read('../supabase/modules/call-history-participant.sql'));
 await db.exec(migration);await db.exec(migration);
 const roomId=(await db.query('select wow_collab.direct_room($1,$2,$3) id',[workspace,people.owner.id,people.worker.id])).rows[0].id;
 const call=await request('owner','start',{roomId,kind:'video'}), args={callId:call.id,roomId};
 await request('worker','accept',args);
 await db.query("update wow_voice.calls set ring_until=now()-interval '1 minute' where id=$1",[call.id]);
 assert.deepEqual((await request('worker','people',args)).people,[{id:people.third.id,name:'third'}]);
 await assert.rejects(request('third','invite',{...args,targetId:people.third.id}),/ACCESS_DENIED/);
 await assert.rejects(request('owner','invite',{...args,targetId:people.outside.id}),/ACCESS_DENIED/);
 await assert.rejects(request('owner','invite',{...args,roomId:call.id,targetId:people.third.id}),/ACCESS_DENIED/);
 for(let i=0;i<2;i++)assert.equal((await request('worker','invite',{...args,targetId:people.third.id})).ok,true);
 assert.equal((await request('third','inbox')).calls[0].callOnly,true);
 async function topic(name){
  await db.query("select set_config('request.jwt.claims',$1,false),set_config('realtime.topic',$2,false)",[JSON.stringify({sub:people.third.id,session_id:people.third.sid}),name]);
  return (await db.query('select private_voice.allowed() ok')).rows[0].ok;
 }
 assert.equal(await topic('wow-call:'+call.id),false);
 assert.equal((await request('third','accept',args)).callOnly,true);
 assert.equal(await topic('wow-call:'+call.id),true);
 assert.equal(await topic('wow-call-room:'+roomId),false);
 await assert.rejects(request('third','history',args),/ACCESS_DENIED/);
 assert.equal((await db.query('select count(*)::int n from wow_collab.members where room_id=$1',[roomId])).rows[0].n,2);
 await request('third','leave',args);
 assert.equal(await topic('wow-call:'+call.id),false);
 await assert.rejects(request('third','status',args),/ACCESS_DENIED/);
});
