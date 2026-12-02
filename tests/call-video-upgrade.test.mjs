import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {voiceServiceFixture} from './fixtures/voice-service.mjs';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';

test('the signed-in actor and explicit boolean decision are the only edge inputs',async()=>{
  const calls=[],actions=createChatActions({moduleRpc:(...args)=>calls.push(args)});
  const actor={userId:randomUUID(),sessionId:randomUUID()},callId=randomUUID(),requestId=randomUUID();
  const body={callId,requestId,userId:randomUUID(),kind:'video',accept:false};
  await actions['chat.call.upgradeRequest']({actor,body});
  await actions['chat.call.upgradeDecide']({actor,body});
  assert.deepEqual(calls,[
    ['wow_voice_service','upgradeRequest',{callId,requestId,...actor}],
    ['wow_voice_service','upgradeDecide',{callId,requestId,accept:false,...actor}]
  ]);
  assert.throws(()=>actions['chat.call.upgradeDecide']({actor,body:{...body,accept:'false'}}));
});

test('the current direct participants consent to one request without disrupting the audio lease or reclassifying prior usage',async t=>{
  const {db,request,workspace,people,group}=await voiceServiceFixture();t.after(()=>db.close());
  for(const name of ['gallery','platform-companies','tenant-limits','tenant-seats','account-installations','platform-plan-entitlements',
    'company-call-controls','call-history-participant','call-live-invites','call-video-upgrade','call-video-upgrade']){
    await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  }
  const room=(await db.query('select wow_collab.direct_room($1,$2,$3) id',[workspace,people.owner.id,people.worker.id])).rows[0].id;
  const call=await request('worker','start',{roomId:room,kind:'audio'}),callId=call.id;
  const ask=(who,requestId)=>request(who,'upgradeRequest',{callId,requestId});
  const decide=(who,requestId,accept)=>request(who,'upgradeDecide',{callId,requestId,accept});
  const status=()=>request('worker','status',{callId});
  const first=randomUUID(),second=randomUUID(),third=randomUUID();
  await assert.rejects(ask('worker',first),/VOICE_CALL_UNAVAILABLE/);
  await request('owner','accept',{callId});await request('worker','connected',{callId});
  assert.equal((await status()).canUpgradeVideo,true);
  assert.equal((await ask('worker',first)).videoUpgrade.targetId,people.owner.id);
  assert.equal((await ask('owner',randomUUID())).videoUpgrade.id,first);
  assert.equal((await ask('worker',first)).videoUpgrade.status,'pending');
  await assert.rejects(decide('worker',first,true),/CONFLICT/);
  await assert.rejects(decide('third',first,true),/ACCESS_DENIED/);
  await assert.rejects(decide('outside',first,true),/ACCESS_DENIED/);
  assert.equal((await decide('owner',first,false)).kind,'audio');
  assert.equal((await ask('worker',first)).videoUpgrade.status,'declined');
  assert.equal((await ask('worker',second)).videoUpgrade.id,second);
  await assert.rejects(decide('owner',first,true),/CONFLICT/);
  await db.query("update wow_voice.video_requests set expires_at=now()-interval '1 second' where call_id=$1 and request_id=$2",[callId,second]);
  assert.equal((await status()).videoUpgrade.status,'expired');
  await assert.rejects(decide('owner',second,true),/CONFLICT/);
  await ask('worker',third);
  await db.query('insert into wow_limits.company_calls(workspace_id,video_minutes) values($1,0)',[workspace]);
  await assert.rejects(decide('owner',third,true),/VIDEO_MINUTES_EXHAUSTED/);
  assert.deepEqual([(await status()).kind,(await status()).status],['audio','active']);
  await db.query('update wow_limits.company_calls set video_minutes=1 where workspace_id=$1',[workspace]);
  await db.query("update wow_voice.calls set started_at=now()-interval '25 seconds' where id=$1",[callId]);
  const accepted=await decide('owner',third,true);
  assert.deepEqual([accepted.id,accepted.kind,accepted.status,accepted.videoUpgrade.status,accepted.canUpgradeVideo],[callId,'video','active','accepted',false]);
  assert.equal((await decide('owner',third,true)).kind,'video');
  assert.equal((await request('worker','heartbeat',{callId})).kind,'video');
  await request('worker','end',{callId});
  const use=(kind,at,omit=null)=>db.query('select wow_limits.seconds_used($1,$2,$3,$4)::int seconds',[workspace,kind,at,omit]).then(x=>x.rows[0].seconds);
  // A deterministic month crossover, ordinary voice/video, and an expired lease.
  await db.query("update wow_voice.calls set started_at='2026-10-31 23:59:00Z',video_started_at='2026-11-01 00:01:00Z',ended_at='2026-11-01 00:08:00Z',expires_at='2026-11-01 00:03:00Z' where id=$1",[callId]);
  for(const kind of ['audio','video'])
    await db.query("insert into wow_voice.calls(workspace_id,room_id,caller_id,kind,status,started_at,ended_at,expires_at) values($1,$2,$3,$4,'completed','2026-11-01 00:00:00Z','2026-11-01 00:00:05Z','2026-11-01 00:00:10Z')",[workspace,room,people.owner.id,kind]);
  const at='2026-11-01T00:04:00Z';
  assert.deepEqual([await use('audio',at),await use('video',at),await use('audio',at,callId),await use('video',at,callId)],[65,125,5,5]);
  assert.equal(await use('video','2026-11-01T00:00:35Z'),5);
  const g=await request('owner','start',{roomId:group,kind:'audio'});
  await request('worker','accept',{callId:g.id});await request('owner','connected',{callId:g.id});
  await assert.rejects(request('owner','upgradeRequest',{callId:g.id,requestId:randomUUID()}),/VOICE_CALL_UNAVAILABLE/);
  await request('owner','end',{callId:g.id});
  const guestCall=await request('owner','start',{roomId:room,kind:'audio'}),args={callId:guestCall.id};
  await request('worker','accept',args);await request('owner','connected',args);
  const pending=randomUUID();await request('worker','upgradeRequest',{...args,requestId:pending});
  await request('owner','invite',{...args,roomId:room,targetId:people.third.id});
  assert.equal((await request('owner','status',args)).canUpgradeVideo,false);
  await assert.rejects(request('owner','upgradeDecide',{...args,requestId:pending,accept:true}),/CONFLICT/);
  await request('third','accept',args);
  assert.equal((await request('third','status',args)).videoUpgrade,null);
  await assert.rejects(request('third','upgradeRequest',{...args,requestId:randomUUID()}),/VOICE_CALL_UNAVAILABLE/);
});
