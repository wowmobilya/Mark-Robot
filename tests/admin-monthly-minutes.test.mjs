import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {voiceServiceFixture} from './fixtures/voice-service.mjs';
import {createPlatformActions} from '../supabase/functions/wow-cloud/modules/platform-companies.mjs';

test('founder monthly minutes use admitted seconds and separate each company from provider charges',async t=>{
  const {db,people,request,workspace,direct}=await voiceServiceFixture();
  t.after(()=>db.close());
  for(const name of ['gallery','platform-companies','tenant-limits','tenant-seats','account-installations',
     'platform-plan-entitlements','provider-usage','company-call-controls','company-call-controls','call-history-participant','call-live-invites','call-video-upgrade']){
    await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  }
  const query=async (sql,args=[])=>(await db.query(sql,args)).rows[0];
  const actor={id:randomUUID(),sid:randomUUID()};
  await query('insert into auth.users(id) values ($1)',[actor.id]);
  await query('insert into auth.sessions(id,user_id) values ($1,$2)',[actor.sid,actor.id]);
  await query('insert into public.wow_platform_owners(user_id) values ($1)',[actor.id]);
  const actions=createPlatformActions({platformRpc:async(a,action,data)=>(await query(
    'select public.wow_platform_limits($1,$2,$3,$4) r',[a.id,a.sid,'platform.'+action,JSON.stringify(data)])).r});
  const run=(a=actor,flag=true)=>actions['platform.plans.list']({actor:a,body:{includeSubscriptionUsage:flag}});
  for(const role of ['anon','authenticated','service_role']){
    assert.equal((await query("select has_function_privilege($1,'wow_limits.call_subscription_usage()','execute') allowed",[role])).allowed,false);
  }
  for(const a of [people.worker,people.owner,people.outside,{...actor,sid:people.owner.sid}])
    await assert.rejects(run(a),/ACCESS_DENIED/);
  assert.equal((await run(actor,false)).subscriptionUsage,undefined);
  const read=async()=>(await run()).subscriptionUsage;
  const zero=await read();
  assert.equal(zero.companyCount,2);
  assert.deepEqual([zero.voiceSeconds,zero.videoSeconds,zero.connectedCount,zero.unconnectedCount],[0,0,0,0]);
  const cid=(await request('owner','start',{roomId:direct,kind:'audio'})).id;
  await request('customer','accept',{callId:cid});
  assert.equal((await read()).connectedCount,0);
  await request('owner','connected',{callId:cid});
  await request('owner','end',{callId:cid});
  const plan=randomUUID();
  await query("insert into wow_limits.plans(id,name,updated_by,voice_minutes,video_minutes) values ($1,'Plan',$2,15,10)",[plan,actor.id]);
  await query('insert into wow_limits.subscriptions(workspace_id,plan_id,double_bundle) values($1,$2,true)',[workspace,plan]);
  await query('insert into wow_limits.company_calls(workspace_id,video_minutes) values($1,0)',[workspace]);
  await query("insert into wow_voice.calls(workspace_id,room_id,caller_id,kind,status,ended_at) values ($1,$2,$3,'video','missed',now())",[workspace,direct,people.owner.id]);
  // Pick a timestamp in the current period, even on the first UTC day.
  const since=Date.parse(zero.capturedAt)-Date.parse(zero.periodStart);
  const age=Math.max(0,Math.min(400,Math.floor(since/1000)-1));
  await query(`update wow_voice.calls set kind='video',created_at=now()-$2*interval '1 second',
    started_at=now()-$2*interval '1 second',video_started_at=now()-$2*interval '1 second'+interval '58 seconds',
    expires_at=now()-$2*interval '1 second'+interval '220 seconds',ended_at=now() where id=$1`,[cid,age]);
  const real=await read();
  const home=await actions['platform.plans.list']({actor,body:{includeSubscriptionUsage:true,includeServerUsage:true}});
  assert.equal(home.serverUsage,null);
  assert.equal(home.subscriptionUsage.voiceSeconds,real.voiceSeconds);
  assert.equal('rows' in home.subscriptionUsage,false);
  assert.equal(JSON.stringify(home).includes(workspace),false);
  const used=real.rows.find(r=>r.workspaceId===workspace),other=real.rows.find(r=>r.workspaceId!==workspace);
  if(age===400){
    assert.deepEqual([real.voiceSeconds,real.videoSeconds,real.connectedCount,real.unconnectedCount],[58,162,1,1]);
    assert.deepEqual([used.voiceSeconds,used.videoSeconds,used.voiceLimit,used.videoLimit],[58,162,30,0]);
    assert.deepEqual([home.subscriptionUsage.nearCount,real.reachedCount],[0,0]);
    await query('update wow_limits.company_calls set video_minutes=3 where workspace_id=$1',[workspace]);
    assert.equal((await read()).nearCount,1);
    await query('update wow_limits.company_calls set video_minutes=2,voice_minutes=1 where workspace_id=$1',[workspace]);
    const hit=await read();
    assert.deepEqual([hit.nearCount,hit.reachedCount],[0,1]);
  }
  assert.deepEqual([other.voiceSeconds,other.videoSeconds,other.subscribed],[0,0,false]);
  assert.doesNotMatch(JSON.stringify(real),/caller|room_id|session|participant|email/i);
  assert.equal(new Date(real.periodStart).getUTCDate(),1);
  assert.equal(new Date(real.periodEnd).getUTCDate(),1);
  await query("insert into public.wow_workspaces(name) select 'Studio '||i from generate_series(1,101) i");
  const many=await read();
  assert.equal(many.companyCount,103);
  assert.equal(many.truncated,true);
  assert.equal(many.rows.length,100);
  assert.ok(many.rows.some(r=>r.workspaceId===workspace));
});
