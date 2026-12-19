import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

test('worker device approval preserves application grants, company boundaries and the primary session', async t => {
  const db = await createProviderTestDatabase();
  t.after(() => db.close());
  const file = name => readFile(new URL('../supabase/' + name, import.meta.url), 'utf8');
  const migrations = JSON.parse(await file('release.json')).migrations.slice(1);
  // The pairing and installation migrations both define wow_device_session.
  // Reapply in release order to exercise the real chain of wrappers.
  const service = () => result("select pg_get_functiondef('public.wow_service(text,jsonb)'::regprocedure) as value");
  const restore = 'modules/team-entry-status.sql', purge = 'modules/employee-purge.sql';
  const team = () => result("select pg_get_functiondef('public.wow_team_entry(text,jsonb)'::regprocedure) as value");
  let installed, teamAtRestore;
  for (let pass = 0; pass < 2; pass++) {
    for (const migration of migrations) {
      await db.exec(await file(migration));
      if (migration === restore) teamAtRestore = await team();
      if (pass && migration === restore) assert.equal(await service(), installed);
    }
    const definition = await service();
    assert.equal(definition.split("if p_action='accounts.purgeEmployee'").length, 2);
    assert.match(definition, /key_text='suspended';/);
    if (pass) assert.equal(definition, installed);
    installed = definition;
  }

  async function result(sql, params) {
    return (await db.query(sql, params)).rows[0].value;
  }
  const open = data => result("select wow_device_session('session.open',$1::jsonb) as value", [JSON.stringify(data)]);
  const renew = data => result('select wow_session_refresh($1::jsonb) as value', [JSON.stringify(data)]);
  const snapshot = data => result("select wow_service('session.snapshot',$1::jsonb) as value", [JSON.stringify(data)]);
  const manage = (actor, op, data = {}) => result('select wow_worker_devices($1,$2::jsonb) as value',
    [op, JSON.stringify({...actor, ...data})]);

  const company = randomUUID(), other = randomUUID();
  for (const id of [company, other]) {
    await db.query('insert into wow_workspaces(id,name) values($1::uuid,$1::uuid::text)', [id]);
  }
  async function providerSession(userId, digit) {
    const sessionId = randomUUID();
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)', [sessionId, userId]);
    return {userId, sessionId, installationHash: digit.repeat(64), expectedSessionVersion: 1};
  }
  async function account(workspace, role) {
    const userId = randomUUID(), email = userId + '@wow.invalid';
    await db.query('insert into auth.users(id,email) values($1,$2)', [userId, email]);
    await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',
      [userId, workspace, email, userId.slice(0,8), role]);
    const primary = await providerSession(userId, '1');
    await open(primary);
    return primary;
  }
  const owner = await account(company, 'owner');
  const worker = await account(company, 'sales');
  const outsider = await account(other, 'owner');
  const accountId = worker.userId;
  const login = async digit => ({...await providerSession(accountId, digit), workerPasswordLogin: true});
  const policy = (mode, expectedMode) => manage(owner, 'policy', {accountId, mode, expectedMode});
  const issueQr = () => result("select wow_device_pairing('issue',$1::jsonb) as value",
    [JSON.stringify({...owner, accountId, digest: 'a'.repeat(64)})]);

  assert.equal((await manage(owner, 'list')).workers[0].mode, 'manual');
  await assert.rejects(open(await login('2')), /DEVICE_ALREADY_BOUND/);
  await assert.rejects(manage(worker, 'list'), /ACCESS_DENIED/);
  await assert.rejects(manage(outsider, 'policy', {accountId, mode:'approval', expectedMode:'manual'}), /ACCESS_DENIED/);
  await assert.rejects(manage(owner, 'policy', {accountId:owner.userId, mode:'single', expectedMode:'manual'}), /ACCESS_DENIED/);
  await policy('approval', 'manual');
  await assert.rejects(policy('single', 'manual'), /CONFLICT/);
  await assert.rejects(open(await providerSession(accountId, '2')), /DEVICE_ALREADY_BOUND/);

  const attempt = await login('2');
  const pending = await open(attempt);
  assert.equal(pending.deviceApprovalPending, true);
  assert.ok(pending.requestId);
  assert.deepEqual(await open(await login('2')), pending);
  await assert.rejects(renew(attempt), /SESSION_REVOKED/);
  await assert.rejects(snapshot(attempt), /SESSION_REVOKED/);
  const inbox = await manage(owner, 'list', {pendingOnly:true});
  assert.deepEqual(inbox.workers, []);
  assert.deepEqual(inbox.requests.map(row => row.id), [pending.requestId]);
  assert.equal(inbox.requests[0].accountId, accountId);
  assert.ok(!JSON.stringify(inbox).includes(attempt.installationHash));
  assert.deepEqual((await manage(outsider, 'list')).requests, []);
  const approval = {requestId: pending.requestId};
  for (const actor of [worker, outsider]) {
    await assert.rejects(manage(actor, 'approve', approval), /ACCESS_DENIED/);
    await assert.rejects(manage(actor, 'reject', approval), /ACCESS_DENIED/);
  }

  await db.query(`insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,owner_denied,changed_by)
    values($1,$2,array['chat'],array['accounting'],$3)`, [company, accountId, owner.userId]);
  const before = (await renew(worker)).identity;
  await manage(owner, 'approve', approval);
  await manage(owner, 'approve', approval);
  await assert.rejects(manage(owner, 'reject', approval), /CONFLICT/);
  assert.equal((await manage(owner, 'list')).workers[0].pairedCount, 1);
  await assert.rejects(renew(attempt), /SESSION_REVOKED/);
  const secondary = await login('2');
  const after = (await open(secondary)).identity;
  assert.deepEqual(after.allowedApps, before.allowedApps);
  assert.deepEqual(after.restrictedApps, before.restrictedApps);
  assert.ok(after.allowedApps.includes('showroom'));
  for (const app of ['chat','accounting']) assert.ok(after.restrictedApps.includes(app));

  const rejected = await open(await login('3'));
  await manage(owner, 'reject', {requestId:rejected.requestId});
  await assert.rejects(open(await login('3')), /DEVICE_REQUEST_REJECTED/);
  const expired = await open(await login('4'));
  await db.query("update wow_worker_access.requests set expires_at=clock_timestamp()-interval '1 second' where id=$1",
    [expired.requestId]);
  await assert.rejects(manage(owner, 'approve', {requestId:expired.requestId}), /CONFLICT/);
  assert.deepEqual((await manage(owner, 'list')).requests, []);

  // Simulate another paired session that predates installation tracking.
  const legacy = await login('2');
  await open(legacy);
  await db.query('delete from wow_worker_access.devices where session_id=$1', [legacy.sessionId]);
  for (const [index, actor] of [worker, secondary, legacy].entries()) {
    await db.query(`insert into wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,
      endpoint,endpoint_hash,p256dh,auth_key) values($1,$2,$3,1,$4,$5,$6,repeat('a',87),repeat('b',22))`,
    [company, accountId, actor.sessionId, actor.sessionId, 'https://push.invalid/' + index, String(index).repeat(64)]);
  }
  const cancelled = await open(await login('5'));
  await issueQr();
  await policy('single', 'approval');
  await assert.rejects(manage(owner, 'approve', {requestId:cancelled.requestId}), /CONFLICT/);
  await assert.rejects(issueQr(), /DEVICE_SINGLE_ONLY/);
  assert.equal(await result('select exists(select from wow_pairing_codes where account_id=$1) as value', [accountId]), false);
  assert.equal((await manage(owner, 'list')).workers[0].pairedCount, 0);
  await assert.rejects(open(await login('2')), /DEVICE_SINGLE_ONLY/);
  for (const actor of [secondary, legacy]) {
    await assert.rejects(renew(actor), /SESSION_REVOKED/);
    await assert.rejects(snapshot(actor), /SESSION_REVOKED/);
  }
  const pushes = await db.query('select session_id from wow_push_subscriptions where active and account_id=$1', [accountId]);
  assert.deepEqual(pushes.rows, [{session_id:worker.sessionId}]);
  await db.query("update wow_sessions set started_at=now()-interval '9 hours' where session_id=$1", [worker.sessionId]);
  assert.equal((await renew(worker)).identity.currentAccount.id, accountId);

  // The later company migration scopes the team name. An out-of-order
  // restore must refuse it, without concealing the service guard test below.
  const scopedTeam = await team();
  assert.match(scopedTeam, /wow_books[.]visibility/);
  await assert.rejects(db.exec(await file(restore)), /TEAM_STATUS_UNEXPECTED_DEFINITION/);
  await db.exec('rollback');
  assert.equal(await team(), scopedTeam);
  // Reproduce the earlier team RPC in this isolated test database only.
  await db.exec(teamAtRestore);

  // A real hook embedded in an unrecognized function must not pass replay.
  const changed = installed.replace("key_text='suspended';", "key_text='suspended'; /* fixture drift */");
  await db.exec(changed);
  for (const [migration, error] of [[restore, /EMPLOYEE_RESTORE_UNEXPECTED_DEFINITION/], [purge, /UNEXPECTED_EMPLOYEE_SERVICE/]]) {
    await assert.rejects(db.exec(await file(migration)), error);
    await db.exec('rollback');
    assert.equal(await service(), changed);
  }
});
