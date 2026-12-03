import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';
test('usage report requires founder session, scopes accounts and call meters and records inspection',async t=>{
  const f=await communicationsFixture();t.after(()=>f.db.close());
  for(const mod of ['voice-calls','platform-companies','tenant-limits','platform-usage-meter','platform-inspection','platform-company-usage']){
    await f.db.exec(await readFile(new URL('../supabase/modules/'+mod+'.sql',import.meta.url),'utf8'));
  }
  const report=(actor=f.owner,wid=f.workspace,offset=0)=>f.db.query('select public.wow_platform_company_usage($1,$2,$3,$4) r',[actor.userId,actor.sessionId,wid,offset]).then(x=>x.rows[0].r);
  await assert.rejects(report(),/ACCESS_DENIED/);
  await f.db.query('insert into public.wow_platform_owners(user_id) values($1)',[f.owner.userId]);
  await assert.rejects(report({...f.owner,sessionId:f.foreign.sessionId}),/ACCESS_DENIED/);
  await assert.rejects(report(f.owner,f.workspace,-1),/INVALID_REQUEST/);
  for(const [workspace,actor] of [[f.workspace,f.staff],[f.foreignWorkspace,f.foreign]]){
    await f.db.query("insert into wow_collab.rooms(id,workspace_id,kind,title,creator) values($1,$1,'team','room',$2)",[workspace,actor.userId]);
    await f.db.query("insert into wow_voice.calls(workspace_id,room_id,caller_id,kind,status,started_at,ended_at,expires_at) values($1,$1,$2,'audio','completed',now()-interval '1 second',now(),now())",[workspace,actor.userId]);
  }
  const value=await report();assert.equal(value.section,'usage');assert.equal(value.workspace.id,f.workspace);
  assert.equal(value.subscription.hasSubscription,false);
  assert.equal(value.items.find(row=>row.id===f.staff.userId).callsInitiatedThisMonth,1);
  assert.equal(value.items.some(row=>row.id===f.foreign.userId),false);
  assert.ok(value.usage.audioSeconds>0&&value.usage.audioSeconds<=1.001);
  assert.equal((await report(f.owner,f.workspace,40)).items.length,0);
  assert.equal((await f.db.query("select count(*)::int as n from public.wow_platform_inspection_audit where workspace_id=$1 and section='usage'",[f.workspace])).rows[0].n,2);
  for(const role of ['anon','authenticated'])assert.equal((await f.db.query("select has_function_privilege($1,'public.wow_platform_company_usage(uuid,uuid,uuid,integer)','execute') as ok",[role])).rows[0].ok,false);
});
