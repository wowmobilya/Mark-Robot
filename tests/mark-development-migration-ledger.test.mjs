import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { PROVIDER_FIXTURES } from '../supabase/testing/provider-fixtures.mjs';

const require = createRequire(new URL('../supabase/package.json', import.meta.url));
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');
const supabase = new URL('../supabase/', import.meta.url);

test('archived Mark Development migrations match the ledger and replay in order', async () => {
  const ledger = JSON.parse(await readFile(new URL('testing/mark-development-ledger.json', supabase), 'utf8'));
  const release = JSON.parse(await readFile(new URL('release.json', supabase), 'utf8'));
  assert.equal(ledger.projectRef, 'ghpcpfqxdpgufvpplwwc');

  const archive = new URL('migrations/', supabase);
  const filenames = ledger.migrations.map(({ version, name }) => {
    assert.match(version, /^\d{14}$/);
    assert.match(name, /^[a-z0-9_]+$/);
    return version + '_' + name + '.sql';
  });
  assert.equal(new Set(filenames).size, filenames.length);
  assert.deepEqual(filenames, [...filenames].sort());
  assert.deepEqual((await readdir(archive)).filter(name => name.endsWith('.sql')).sort(), filenames);

  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(PROVIDER_FIXTURES);
    await db.exec(`
      create function cron.alter_job(job_id bigint, active boolean)
      returns void language sql as $$
        update cron.job set active = $2 where jobid = $1;
      $$;
    `);
    for (const [index, filename] of filenames.entries()) {
      const sql = await readFile(new URL(filename, archive), 'utf8');
      assert.equal(createHash('md5').update(sql).digest('hex'), ledger.migrations[index].repository_md5, filename);
      assert.ok(!sql.includes(release.projectRef), filename);
      // The hosted Supabase installer supplies both extensions. The fixture supplies their interfaces.
      const replay = sql.replace(/^\s*create extension if not exists (pg_net|pg_cron)[^;]*;\r?$/gim, '');
      try {
        await db.exec('begin;\n' + replay + '\ncommit;');
      } catch (error) {
        throw new Error('Migration replay failed at ' + filename + ' (' + error.code + '): ' + error.message, { cause: error });
      }
    }
    const { rows: [checks] } = await db.query(`
      select public.wow_operations_health() as health,
        to_regprocedure('wow_collab.shared_file(uuid,uuid,uuid)') is not null as native_chat,
        (select relrowsecurity from pg_class where oid = 'wow_furniture.jobs'::regclass) as queue_rls,
        (select count(*)::int from net.local_test_calls) as outbound_calls,
        (select count(*)::int from cron.job where active and jobname like 'wow-%') as active_mark_jobs,
        (select pg_get_expr(indpred, indrelid) from pg_index
         where indexrelid = 'public.furniture_products_active_quota_idx'::regclass) as quota_predicate
    `);
    assert.equal(checks.health.ok, true);
    assert.equal(checks.native_chat, true);
    assert.equal(checks.queue_rls, true);
    assert.equal(checks.outbound_calls, 0);
    assert.equal(checks.active_mark_jobs, 0);
    assert.match(checks.quota_predicate, /OR .*awaiting_upload/);
  } finally {
    await db.close();
  }
});
