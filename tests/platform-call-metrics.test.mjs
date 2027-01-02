import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {voiceServiceFixture} from './fixtures/voice-service.mjs';
import {createRelayActions} from '../supabase/functions/wow-cloud/modules/platform-relay.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';

const analytics={managed:true,accountId:randomUUID().replaceAll('-',''),analyticsToken:randomUUID()};
const reply=groups=>Response.json({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:groups}]}}});
const empty={activeAudio:0,activeVideo:0,ringing:0,audio24h:0,video24h:0,missed24h:0};

test('founder receives only aggregate connected voice/video counts, not ringing or expired sessions as live calls',async t=>{
  const {db,request,direct,people}=await voiceServiceFixture();t.after(()=>db.close());
  for(const name of ['platform-companies','platform-relay','platform-call-metrics','platform-call-metrics']){
    await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  }
  const actor={userId:randomUUID(),sessionId:randomUUID()};
  await db.query('insert into auth.users(id) values ($1)',[actor.userId]);
  await db.query('insert into auth.sessions(id,user_id) values ($1,$2)',[actor.sessionId,actor.userId]);
  await db.query('insert into public.wow_platform_owners(user_id) values ($1)',[actor.userId]);
  for(const role of ['anon','authenticated','service_role']){
    const rights=await db.query("select has_function_privilege($1,'public.wow_platform_call_metrics(uuid,uuid)','execute') ok",[role]);
    assert.equal(rights.rows[0].ok,role==='service_role');
  }
  let queries=0;
  const remote=createRestDependencies({url:'https://test.invalid',serviceKey:randomUUID(),fetch:async(url,init)=>{
    queries++;
    assert.equal(url,'https://test.invalid/rest/v1/rpc/wow_platform_call_metrics');
    const body=JSON.parse(init.body);
    assert.deepEqual(Object.keys(body).sort(),['p_session','p_user']);
    try{
      const rows=await db.query('select public.wow_platform_call_metrics($1,$2) as state',[body.p_user,body.p_session]);
      return Response.json(rows.rows[0].state);
    }catch(error){return Response.json({message:error.message,code:error.code},{status:400});}
  }});
  const get=createRelayActions({...remote,managed:false})['platform.relay.get'];
  for(const {id,sid} of [people.owner,people.outside,people.worker,{id:actor.userId,sid:people.owner.sid}]){
    await assert.rejects(get({actor:{userId:id,sessionId:sid}}),/ACCESS_DENIED/);
  }
  assert.equal(queries,4,'authorization denials never fall back');
  async function check(extra){
    const before=queries;
    const {calls,enabled}=await get({actor,body:{workspaceId:randomUUID(),userId:randomUUID()}});
    assert.equal(queries,before+1);
    assert.equal(enabled,false);
    const {capturedAt,...rest}=calls;
    assert.ok(Number.isFinite(Date.parse(capturedAt)));
    assert.deepEqual(rest,{...empty,...extra});
  }
  await check({});
  const target={callId:(await request('owner','start',{roomId:direct,kind:'audio'})).id};
  await check({ringing:1});
  await request('customer','accept',target);
  await check({});
  await request('owner','connected',target);
  await check({activeAudio:1,audio24h:1});
  await db.query("update wow_voice.calls set kind='video' where id=$1",[target.callId]);
  await check({activeVideo:1,video24h:1});
  await db.query("update wow_voice.calls set expires_at=now()-interval '1 second' where id=$1",[target.callId]);
  await check({video24h:1});
  const missed={callId:(await request('owner','start',{roomId:direct,kind:'video'})).id};
  await db.query("update wow_voice.calls set expires_at=now()-interval '1 second' where id=$1",[missed.callId]);
  await check({video24h:1,missed24h:1});
  assert.equal((await db.query('select status from wow_voice.calls where id=$1',[missed.callId])).rows[0].status,'ringing','read does not mutate records');
  await db.query("update wow_voice.calls set created_at=now()-interval '25 hours'");
  await check({});
  await db.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[actor.sessionId]);
  await assert.rejects(get({actor}),/ACCESS_DENIED/);
});

test('Cloudflare usage is timestamped and shared briefly; founder checks and call readings stay fresh',async()=>{
  let reads=0,fetches=0,time=Date.parse('2026-12-13T01:01:00Z');
  const get=createRelayActions({...analytics,now:()=>new Date(time),
    platformCallMetrics:async()=>({enabled:true,calls:{...empty,capturedAt:new Date(time).toISOString(),video24h:++reads,secret:'ignore'}}),
    fetchImpl:async()=>{fetches++;return reply([{sum:{egressBytes:0}}]);}
  })['platform.relay.get'];
  const [a,b]=await Promise.all([get({}),get({})]);
  assert.equal(a.provider,'cloudflare');
  assert.equal(a.usageStatus,'ok');assert.equal(a.turnEgressBytes,0);
  assert.equal(a.usageCheckedAt,b.usageCheckedAt);
  assert.equal(a.calls.secret,undefined);
  time+=30000;
  const c=await get({});
  assert.equal(c.usageCheckedAt,a.usageCheckedAt);
  assert.notEqual(c.calls.capturedAt,a.calls.capturedAt);
  assert.equal(c.calls.video24h,3);
  assert.equal(fetches,1);
  time+=31000;
  assert.notEqual((await get({})).usageCheckedAt,c.usageCheckedAt);
  assert.equal(fetches,2);
});

test('coturn takes precedence and prevents Cloudflare queries or new paid activation',async()=>{
  let fetches=0,enabled=true;
  const actions=createRelayActions({...analytics,coturn:true,
    platformCallMetrics:async()=>({enabled,calls:null}),
    platformRelay:async(_,next)=>enabled=next??enabled,
    fetchImpl:async()=>{fetches++;throw Error();}
  });
  const state=await actions['platform.relay.get']({});
  assert.equal(state.provider,'coturn');assert.equal(state.active,false);
  assert.equal(state.includedGb,null);assert.equal(state.turnEgressBytes,null);
  assert.equal(state.usageStatus,'unconfigured');
  assert.equal((await actions['platform.relay.set']({body:{enabled:false}})).provider,'coturn');
  await assert.rejects(actions['platform.relay.set']({body:{enabled:true,acceptPricing:true}}),/SERVER_CONFIGURATION/);
  assert.equal(enabled,false);assert.equal(fetches,0);
});

test('missing signals are not zeros and a failed metrics query cannot replay a relay change',async()=>{
  const attempts=[];
  const actions=createRelayActions({...analytics,platformRelay:async(_,value)=>{attempts.push(value);return value===true;},
    platformCallMetrics:async()=>{throw Object.assign(Error(),{status:503});},fetchImpl:async()=>reply([])});
  const state=await actions['platform.relay.get']({});
  assert.equal(state.calls,null);assert.equal(state.usageStatus,'no_samples');
  assert.equal(state.turnEgressBytes,null);assert.ok(Number.isFinite(Date.parse(state.usageCheckedAt)));
  const updated=await actions['platform.relay.set']({body:{enabled:true,acceptPricing:true}});
  assert.equal(updated.active,true);
  assert.deepEqual(attempts,[null,true]);
});

test('invalid account replies cannot refresh TURN and the split does not carry to a new month',async()=>{
  let time=Date.parse('2026-12-31T23:59:59Z'),requests=0;
  const get=createRelayActions({...analytics,now:()=>new Date(time),platformRelay:async()=>true,
    fetchImpl:async()=>++requests===1?Response.json({data:{viewer:{accounts:[{
      callsTurnUsageAdaptiveGroups:[{sum:{egressBytes:9}}],audio:[{sum:{egressBytes:1}}],video:[{sum:{egressBytes:7}}]
    }]}}}):Response.json({data:{viewer:{accounts:[]}}})})['platform.relay.get'];
  assert.deepEqual((await get({})).turnByCallKind,{audio:1,video:7});
  time+=1500;
  const next=await get({});
  assert.equal(next.usageStatus,'unavailable');assert.equal(next.usageCheckedAt,null);
  assert.equal(next.turnEgressBytes,null);assert.deepEqual(next.turnByCallKind,{audio:null,video:null});
  assert.equal(requests,2);
});
