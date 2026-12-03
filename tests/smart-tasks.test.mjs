import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createProviderTestDatabase } from '../supabase/testing/provider-fixtures.mjs';

const migration = await readFile(new URL('../supabase/modules/smart-tasks.sql', import.meta.url), 'utf8');
const bucket = 'smart-task-results';

async function fixture(t) {
  const db = await createProviderTestDatabase();
  t.after(() => db.close());
  // Supabase exposes Auth helpers to these roles and enables Storage RLS by default.
  await db.exec(`
    grant usage on schema auth, storage to anon, authenticated;
    grant select, insert, update, delete on storage.objects to authenticated;
    create policy fixture_existing_storage_access on storage.objects for all to authenticated using (true) with check (true);
  `);
  await db.exec(migration);
  await db.exec(migration);
  const workspace = randomUUID();
  const otherWorkspace = randomUUID();
  await db.query("insert into public.wow_workspaces(id,name) values ($1,'WOW'),($2,'OTHER')", [workspace, otherWorkspace]);

  async function addAccount(name, wid, role = 'owner', permissions = []) {
    const id = randomUUID();
    const sid = randomUUID();
    const email = `${name}@example.com`;
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, email]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)', [sid, id]);
    await db.query(`insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions)
      values($1,$2,$3,$4,$4,$5,$6)`, [id, wid, email, name, role, permissions]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)', [sid, id]);
    return { id, sid };
  }

  // Run API calls inside a transaction so a rejected statement also resets the role and JWT.
  function as(role, account, sql, params = []) {
    return db.transaction(async tx => {
      await tx.exec(`set local role ${role}`);
      if (account) {
        await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({
          sub: account.id, session_id: account.sid,
        })]);
      }
      return (await tx.query(sql, params)).rows;
    });
  }

  const client = (account, sql, params) => as('authenticated', account, sql, params);
  const worker = (sql, params) => as('service_role', null, sql, params);
  const enqueue = async (account, request, type, prompt) => (await client(account,
    'select * from public.enqueue_smart_task($1,$2,$3,$4::jsonb)',
    [request, 'android', type, JSON.stringify({ prompt })]))[0];
  const claim = async id => (await worker('select * from public.claim_smart_task($1)', [id]))[0];
  const finish = async (id, lease, path = null, output = null, error = null, retry = false) => (await worker(
    'select public.finish_smart_task($1,$2,$3,$4,$5,$6) as accepted', [id, lease, path, output, error, retry]))[0].accepted;
  return { db, workspace, otherWorkspace, addAccount, client, enqueue, claim, finish };
}

test('smart tasks enqueue once, respect workspace account access, and dispatch via the webhook', async t => {
  const { db, workspace, otherWorkspace, addAccount, client, enqueue } = await fixture(t);
  const owner = await addAccount('owner', workspace);
  const coworker = await addAccount('designer', workspace, 'sales', ['assistant.view','manufacturing.view']);
  const customer = await addAccount('customer', workspace, 'customer');
  const outside = await addAccount('outside', otherWorkspace);
  await db.query("select vault.create_secret($1,'smart_tasks_worker_secret')", ['fixture-secret'.repeat(3)]);
  await db.query("select vault.create_secret($1,'smart_tasks_worker_url')", [
    'https://sldthbnigivpsqixccah.supabase.co/functions/v1/smart-task-worker',
  ]);
  const request = randomUUID();
  const task = await enqueue(owner, request, 'decor_suggestion', '  Walnut entryway  ');
  assert.equal((await enqueue(owner, request, 'decor_suggestion', 'Walnut entryway')).id, task.id);
  assert.deepEqual(task.input_data, { prompt: 'Walnut entryway' });
  assert.equal(task.workspace_id, workspace);
  assert.deepEqual((await db.query('select body from net.local_test_calls')).rows, [{ body: { task_id: task.id } }]);
  assert.equal((await db.query("select count(*)::int as n from cron.job where jobname='wow-smart-task-recovery'")).rows[0].n, 1);
  assert.equal((await db.query("select count(*)::int as n from pg_publication_tables where pubname='supabase_realtime' and tablename='smart_tasks'")).rows[0].n, 1);

  await assert.rejects(enqueue(owner, request, 'decor_suggestion', 'Different prompt'), /SMART_TASK_REQUEST_CONFLICT/);
  await assert.rejects(enqueue(owner, randomUUID(), 'decor_suggestion', ''), /INVALID_SMART_TASK/);
  await assert.rejects(enqueue(customer, randomUUID(), 'decor_suggestion', 'A kitchen'), /ACCESS_DENIED/);
  const ownRows = 'select id from public.smart_tasks where id=$1';
  assert.deepEqual(await client(owner, ownRows, [task.id]), [{ id: task.id }]);
  assert.deepEqual(await client(coworker, ownRows, [task.id]), []);
  assert.deepEqual(await client(outside, ownRows, [task.id]), []);
  assert.equal((await enqueue(coworker, request, 'decor_suggestion', 'My own task')).user_id, coworker.id);
  await assert.rejects(client(owner, "update public.smart_tasks set status='failed'"), /permission denied/);
  await assert.rejects(client(owner, 'select * from public.claim_smart_task($1)', [task.id]), /permission denied/);
  await enqueue(owner, randomUUID(), 'room_render', 'Second active task');
  await assert.rejects(enqueue(owner, randomUUID(), 'room_render', 'Third active task'), /SMART_TASK_RATE_LIMIT/);
  await db.query('update public.wow_accounts set session_version=2 where id=$1', [owner.id]);
  assert.deepEqual(await client(owner, ownRows, [task.id]), []);
});

test('smart results require a current lease and stay private to the task owner', async t => {
  const { db, workspace, addAccount, client, enqueue, claim, finish } = await fixture(t);
  const owner = await addAccount('renderer', workspace);
  const peer = await addAccount('peer', workspace);
  const task = await enqueue(owner, randomUUID(), 'room_render', 'A bedroom with a walnut headboard');
  const first = await claim(task.id);
  assert.equal(first.attempt_count, 1);
  assert.equal(first.status, 'processing');
  assert.equal(await claim(task.id), undefined);
  assert.equal(await finish(task.id, first.lease_token, null, null, 'PROVIDER_UNAVAILABLE', true), true);
  assert.equal(await claim(task.id), undefined);

  await db.query("update public.smart_tasks set available_at=now()-interval '1 second' where id=$1", [task.id]);
  const second = await claim(task.id);
  assert.equal(second.attempt_count, 2);
  assert.notEqual(second.lease_token, first.lease_token);
  assert.equal(await finish(task.id, first.lease_token), false);
  await assert.rejects(finish(task.id, second.lease_token, `${peer.id}/wrong.png`), /INVALID_SMART_TASK_OUTPUT/);

  const path = `${owner.id}/${task.id}/${second.lease_token}.webp`;
  const storageRead = 'select name from storage.objects where bucket_id=$1 and name=$2';
  const storageInsert = 'insert into storage.objects(bucket_id,name) values($1,$2)';
  assert.equal((await db.query('select public from storage.buckets where id=$1', [bucket])).rows[0].public, false);
  await assert.rejects(client(owner, storageInsert, [bucket, path]), /row-level security/);
  await db.query(storageInsert, [bucket, path]);
  assert.deepEqual(await client(owner, storageRead, [bucket, path]), []);
  assert.equal(await finish(task.id, second.lease_token, path), true);
  assert.equal(await finish(task.id, second.lease_token, path), false);
  assert.deepEqual(await client(owner, storageRead, [bucket, path]), [{ name: path }]);
  assert.deepEqual(await client(peer, storageRead, [bucket, path]), []);
  assert.deepEqual(await client(owner, 'select status,output_url,lease_token from public.smart_tasks where id=$1', [task.id]), [
    { status: 'completed', output_url: path, lease_token: null },
  ]);
  await db.query('update public.wow_sessions set closed_at=now() where session_id=$1', [owner.sid]);
  assert.deepEqual(await client(owner, storageRead, [bucket, path]), []);
});
