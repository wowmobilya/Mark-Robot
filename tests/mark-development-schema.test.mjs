import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildDevelopmentSql } from '../scripts/supabase-development.mjs';
import { createProviderTestDatabase } from '../supabase/testing/provider-fixtures.mjs';

const development = 'ghpcpfqxdpgufvpplwwc';

test('development recovery replays the schema and keeps outbound jobs and the scanner queue isolated', async () => {
  await assert.rejects(buildDevelopmentSql('wrong-project'), /Only Mark Development/);
  const sql = await buildDevelopmentSql(development);
  assert.doesNotMatch(sql, /sldthbnigivpsqixccah/);

  const db = await createProviderTestDatabase();
  try {
    await db.exec(`
      create function cron.alter_job(job_id bigint, active boolean)
      returns void language sql as $$
        update cron.job set active = $2 where jobid = $1;
      $$;
    `);
    const supplemental = await readFile(
      new URL('../supabase/testing/mark-development-hardening.sql', import.meta.url), 'utf8'
    );
    await db.exec('begin;\n' + sql.replace(/^create extension if not exists (pg_net|pg_cron)[^;]*;\r?$/gm, '') +
      supplemental + '\ncommit;');
    const { rows: [result] } = await db.query(`
      select public.wow_operations_health() as health,
        has_table_privilege('authenticated', 'wow_furniture.jobs', 'SELECT') as queue_readable,
        (select count(*)::int from net.local_test_calls) as outbound_calls
    `);
    assert.equal(result.health.ok, true);
    assert.equal(result.health.scheduledDelivery, false);
    assert.equal(result.queue_readable, false);
    assert.equal(result.outbound_calls, 0);
  } finally {
    await db.close();
  }
});
