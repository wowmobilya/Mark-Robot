import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {voiceServiceFixture} from './fixtures/voice-service.mjs';

test('replaying founder call controls preserves both lease cutoffs and upgraded call segments',async t=>{
  const {db,workspace,people,direct}=await voiceServiceFixture();
  t.after(()=>db.close());
  const apply=async name=>db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  for(const name of ['gallery','platform-companies','tenant-limits','tenant-seats','account-installations',
    'platform-plan-entitlements','provider-usage','company-call-controls'])await apply(name);

  // An ordinary call crosses a UTC month boundary and closes after its lease.
  const {id}=(await db.query(`insert into wow_voice.calls
    (workspace_id,room_id,caller_id,kind,status,created_at,started_at,ended_at,expires_at)
    values($1,$2,$3,'audio','completed','2026-10-31 23:59:00Z','2026-10-31 23:59:30Z',
      '2026-11-01 00:06:00Z','2026-11-01 00:03:00Z') returning id`,[workspace,direct,people.owner.id])).rows[0];
  const use=async()=> (await db.query(`select
    wow_limits.seconds_used($1,'audio',at_time)::int as voice,
    wow_limits.seconds_used($1,'video',at_time)::int as video,
    wow_limits.seconds_used($1,'audio',at_time,$2)::int as omitted,
    has_function_privilege('authenticated','wow_limits.seconds_used(uuid,text,timestamptz,uuid)','execute') as exposed
    from (values (timestamptz '2026-11-01 00:08:00Z')) t(at_time)`,[workspace,id])).rows[0];
  const original={voice:180,video:0,omitted:0,exposed:false};
  assert.deepEqual(await use(),original);
  await apply('company-call-controls');
  assert.deepEqual(await use(),original);

  for(const name of ['call-history-participant','call-live-invites','call-video-upgrade'])await apply(name);
  await db.query("update wow_voice.calls set kind='video',video_started_at='2026-11-01 00:01:00Z' where id=$1",[id]);
  const split={voice:60,video:120,omitted:0,exposed:false};
  assert.deepEqual(await use(),split);
  await apply('company-call-controls');
  assert.deepEqual(await use(),split);
});
