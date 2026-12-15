'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const read = name => readFileSync(join(__dirname, '../supabase/modules', name), 'utf8');
const id = n => 'd18f0' + String(n).padStart(27, '0');
const ip = '2001:db8::8', model = 'Android test model';
const action = 'platform.tilawaAdmin';

// Tilawa is independently released. Model its private schema and review RPC,
// while executing Mark's actual session gate and administration migration.
const fixture = `
create schema tilawa;
revoke all on schema tilawa from public,anon,authenticated;
create table tilawa.accounts (
  id text collate "C" primary key check(id ~ '^d18f0[0-9a-f]{27}$'),
  display_name text not null check(char_length(display_name) between 1 and 24),
  role text not null, state text not null,
  check((role='student' and state='student') or
        (role in ('teacher','sheikh') and state in ('pending','approved','denied'))),
  revision bigint not null default 1 check(revision>0), changed bigint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table tilawa.account_access (
  account_id text collate "C" primary key references tilawa.accounts(id),
  blocked boolean not null default false, deleted boolean not null default false,
  last_ip inet, device text, last_seen timestamptz
);
create table tilawa.channels (
  id text collate "C" primary key, title text, stamp bigint not null,
  created_at timestamptz not null default now()
);
create table tilawa.rooms (
  id text collate "C" primary key, token_digest text, changed bigint not null,
  created_at timestamptz not null default now()
);
create table tilawa.room_access (
  channel_id text collate "C" primary key, account_id text references tilawa.accounts(id),
  closed boolean not null default false, updated_at timestamptz not null default now()
);
create table tilawa.host_sessions (
  channel_id text collate "C" primary key, account_id text not null references tilawa.accounts(id) on delete cascade,
  revision bigint not null, issued bigint not null, expires timestamptz not null
);
create table tilawa.room_requests (
  channel_id text collate "C", pub text, nickname text not null, state text not null default 'pending',
  stamp bigint not null, decision bigint, expires bigint not null, applicant text references tilawa.accounts(id), primary key(channel_id,pub)
);
create function tilawa.cancel_access() returns trigger language plpgsql as $$
begin
  if tg_table_name='room_access' then
    delete from tilawa.room_requests where channel_id=new.channel_id;
    delete from tilawa.host_sessions where channel_id=new.channel_id;
  else
    delete from tilawa.room_requests where applicant=new.account_id;
    delete from tilawa.host_sessions where account_id=new.account_id;
  end if;
  return new;
end $$;
create trigger account_cancel after insert or update of blocked,deleted on tilawa.account_access
  for each row when(new.blocked or new.deleted) execute function tilawa.cancel_access();
create trigger room_cancel after insert or update of closed on tilawa.room_access
  for each row when(new.closed) execute function tilawa.cancel_access();
create function tilawa.room_open(room_id text) returns boolean language sql stable as $$
  select not exists(select from tilawa.room_access r
    left join tilawa.accounts a on a.id=r.account_id
    left join tilawa.account_access f on f.account_id=r.account_id
    where r.channel_id=room_id and (r.closed or f.deleted or f.blocked
      or (r.account_id is not null and a.state is distinct from 'approved')))
$$;
create table tilawa.stream_samples(
  month_at date not null, sample_key text not null, first_seen timestamptz, last_seen timestamptz,
  reports integer not null, counters bigint[], baseline bigint[], primary key(month_at,sample_key)
);
create function tilawa.stream_summary() returns jsonb language sql stable as $$
  select jsonb_build_object('seconds',sum(counters[5]-baseline[5])) from tilawa.stream_samples
    where month_at=date_trunc('month',statement_timestamp() at time zone 'UTC')::date
$$;
create table tilawa.channel_photos (
  channel_id text collate "C" primary key references tilawa.channels(id) on delete cascade,
  changed bigint not null, revision text, image bytea
);
create table tilawa.account_reviews (
  account_id text not null references tilawa.accounts(id), revision bigint not null,
  actor uuid not null, decision text not null, reviewed_at timestamptz not null default now(),
  primary key(account_id,revision)
);
create function public.tilawa_admin_review(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=payload->>'op'; item tilawa.accounts;
begin
  perform public.wow_platform_require(auth.uid(),(auth.jwt()->>'session_id')::uuid);
  if action <> 'platform.tilawaReview' or op not in ('approve','deny','revoke') then
    return '{"ok":false}';
  end if;
  update tilawa.accounts set state=case when op='approve' then 'approved' else 'denied' end,
    revision=revision+1, updated_at=now()
    where id=payload->>'id' and revision::text=payload->>'revision'
    and state=case when op='revoke' then 'approved' else 'pending' end returning * into item;
  if not found then return '{"ok":true,"status":"stale"}'; end if;
  insert into tilawa.account_reviews(account_id,revision,actor,decision)
    values(item.id,item.revision,auth.uid(),op);
  return '{"ok":true,"status":"ok"}';
end $$;
revoke all on function public.tilawa_admin_review(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.tilawa_admin_review(text,jsonb) to authenticated;
`;

test('Tilawa administration uses the active founder session and no business workspace', async t => {
  const {createProviderTestDatabase} = await import('../supabase/testing/provider-fixtures.mjs');
  const db = await createProviderTestDatabase();
  t.after(() => db.close());
  const run = (sql,args=[]) => db.query(sql,args);
  const one = async (sql,args) => (await run(sql,args)).rows[0];
  const founder = randomUUID(), member = randomUUID(), sid = randomUUID(), other = randomUUID();
  const sign = async (user=founder,session=sid) => {
    await db.exec('reset role');
    await run("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:user,session_id:session})]);
    await db.exec('set role authenticated');
  };
  const rpc = async (data,route=action) => (await one('select public.tilawa_admin($1,$2::jsonb) as result',
    [route,JSON.stringify(data)])).result;
  const accounts = (filter='all',page=0,query='') => rpc({op:'accounts',filter,page,query});
  const rooms = () => rpc({op:'rooms',page:0});
  const command = (op,row) => rpc({op,id:row.id,revision:row.revision});
  const find = async n => (await accounts('all',0,id(n))).items.find(row=>row.id===id(n));
  const overview = () => rpc({op:'overview'});
  const events = () => rpc({op:'events',page:0});
  await db.exec(read('platform-companies.sql'));
  // An optional second run exercises the real sibling migrations in memory.
  const live = process.env.TILAWA_LIVE_DIR;
  if (live) {
    for (const script of ['catalog/schema.sql','rooms/schema.sql','rooms/migration-auto-publish.sql',
      'rooms/migration-accounts.sql','rooms/migration-admin.sql','rooms/migration-access.sql','meter/schema.sql']) {
      await db.exec(readFileSync(join(live,script),'utf8'));
    }
  } else await db.exec(fixture);
  const summary = read('company-call-controls.sql').match(
    /create or replace function wow_limits\.tilawa_summary\(\)[\s\S]*?\$usage\$;/)[0];
  await db.exec('create schema if not exists wow_limits;'+summary);
  const migration = read('tilawa-admin.sql');
  await db.exec(migration);
  await db.exec(migration);
  await run('insert into auth.users(id) values($1),($2)',[founder,member]);
  await run('insert into auth.sessions(user_id,id) values($1,$2),($3,$4)',[founder,sid,member,other]);
  await run('insert into public.wow_platform_owners(user_id) values($1)',[founder]);
  await db.exec(`
    insert into tilawa.accounts(id,display_name,role,state,changed)
      select 'd18f0'||lpad(n::text,27,'0'), 'Person '||n,
        case when n=23 then 'student' when n=2 then 'sheikh' else 'teacher' end,
        case when n=23 then 'student' else 'pending' end, 1 from generate_series(1,23) n;
  `);
  await db.exec("insert into tilawa.account_access(account_id) select id from tilawa.accounts on conflict do nothing");
  await run('insert into tilawa.account_access(account_id,last_ip,device,last_seen) values($1,$2,$3,now()) '+
    'on conflict(account_id) do update set last_ip=$2,device=$3,last_seen=now()',[id(23),ip,model]);

  await t.test('no anonymous access, spoofed identities, stale sessions or direct review bypass',async()=>{
    for (const role of ['anon','service_role']) {
      await db.exec('reset role;set role '+role);
      await assert.rejects(overview(),/permission denied/);
      await assert.rejects(events(),/permission denied/);
    }
    for (const [user,session] of [[member,other],[member,sid],[founder,other],[founder,null]]) {
      await sign(user,session);
      await assert.rejects(overview(),/ACCESS_DENIED/);
      await assert.rejects(command('device',{id:id(23),revision:'1'}),/ACCESS_DENIED/);
      await assert.rejects(command('approve',{id:id(1),revision:'1'}),/ACCESS_DENIED/);
    }
    await sign();
    await assert.rejects(run('select * from tilawa.account_access'),/permission denied/);
    await assert.rejects(run("select public.tilawa_admin_review('platform.tilawaReview','{}')"),/permission denied/);
    for (const [payload,route] of [[{op:'overview'},'platform.company.list'],[{op:'overview',actor:founder}],
      [{op:'accounts',filter:'other',page:0}],[{op:'accounts',filter:'all',page:-1}],
      [{op:'delete',id:id(1)}],[{op:'unrecognized'}]]) {
      assert.equal((await rpc(payload,route)).ok,false);
    }
  });

  await t.test('counts, deterministic pagination, search and private metadata boundaries',async()=>{
    const summary = await overview();
    assert.equal(summary.ok,true);
    for (const [field,n] of Object.entries({accounts:23,students:1,pending:22,approved:0,blocked:0,rooms:0})) {
      assert.equal(summary[field],n,field);
    }
    assert.ok(Number.isFinite(Date.parse(summary.at)));
    const a = await accounts('pending'), b = await accounts('pending',1);
    assert.equal(a.items.length,20);
    assert.equal(a.more,true);
    assert.equal(b.items.length,2);
    assert.equal(b.more,false);
    assert.equal(new Set([...a.items,...b.items].map(row=>row.id)).size,22);
    const student = await accounts('student');
    assert.deepEqual(student.items.map(row=>row.id),[id(23)]);
    assert.equal((await accounts('all',0,'Person 23')).items.length,1);
    assert.equal((await accounts('all',0,'absent')).items.length,0);
    assert.ok(!('ip' in student.items[0]) && !('device' in student.items[0]));
    assert.doesNotMatch(JSON.stringify([summary,a,b,student,await events()]),/2001:db8|Android test model/);
  });

  await t.test('notification receipts are per founder, monotone and independent of pending approvals',async()=>{
    const alerts = () => rpc({op:'alerts'});
    const before = await alerts();
    assert.equal(before.pending,22);
    assert.equal(before.new,23);
    assert.equal((await rpc({op:'read',through:before.through})).ok,true);
    await rpc({op:'read',through:'0'});
    const after = await alerts();
    assert.equal(after.pending,22);
    assert.equal(after.new,0);
    await db.exec('reset role');
    await run('insert into public.wow_platform_owners(user_id) values($1)',[member]);
    await sign(member,other);
    assert.equal((await alerts()).new,23);
    await db.exec('reset role');
    await run('update public.wow_platform_owners set active=false where user_id=$1',[member]);
    await sign(member,other);
    await assert.rejects(alerts(),/ACCESS_DENIED/);
    await sign();
  });

  await t.test('usage reads only this UTC month and exposes aggregate measurements',async()=>{
    await db.exec('reset role');
    await run("insert into tilawa.stream_samples(month_at,sample_key,first_seen,last_seen,reports,counters,baseline) "+
      "select (date_trunc('month',now() at time zone 'UTC')-n*interval '1 month')::date,repeat('b',64),now(),now(),"+
      "4+n,array[2,6,8,4,60,18],array[0,0,0,0,5,0] from generate_series(0,1) n");
    await sign();
    const usage = await rpc({op:'usage'});
    assert.equal(usage.ok,true);
    assert.equal(usage.tilawa.seconds,55);
    assert.ok(Number.isSafeInteger(usage.serverActivity.authorizedRooms));
    assert.ok(Number.isSafeInteger(usage.serverActivity.registered24h));
    assert.deepEqual(Object.keys(usage.serverActivity).sort(),['authorizedRooms','registered24h']);
    assert.equal(usage.meterLimits.sessions,1);
    assert.equal(usage.meterLimits.reports,4);
    assert.doesNotMatch(JSON.stringify(usage),/b{64}|2001:db8|Android test model/);
  });

  await t.test('review decisions are scoped, audited, and versioned',async()=>{
    const teacher = await find(1), sheikh = await find(2), student = await find(23);
    assert.equal(teacher.role,'teacher');
    assert.equal(sheikh.role,'sheikh');
    assert.equal(typeof teacher.revision,'string');
    assert.notEqual((await command('approve',student)).status,'ok');
    assert.equal((await command('approve',teacher)).status,'ok');
    assert.equal((await command('deny',teacher)).status,'stale');
    assert.equal((await command('deny',sheikh)).status,'ok');
    assert.deepEqual((await accounts('approved')).items.map(row=>row.id),[teacher.id]);
    assert.deepEqual((await accounts('denied')).items.map(row=>row.id),[sheikh.id]);
    assert.equal((await command('revoke',await find(1))).status,'ok');
    assert.equal((await find(1)).state,'denied');
    assert.equal((await command('approve',await find(3))).status,'ok');
    await db.exec('reset role');
    assert.equal((await one('select count(*)::int as n from tilawa.account_reviews where actor=$1',[founder])).n,4);
    await sign();
  });

  await t.test('device lookup requires the current revision and is logged without the address',async()=>{
    const student = await find(23);
    assert.notEqual((await command('device',{...student,revision:'88'})).status,'ok');
    const detail = await command('device',student);
    assert.equal(detail.status,'ok');
    assert.equal(detail.device,model);
    assert.equal(detail.ip,ip);
    assert.ok(Number.isFinite(Date.parse(detail.seen)));
    const logs = await events();
    assert.ok(logs.items.some(row=>row.event==='device'));
    assert.doesNotMatch(JSON.stringify(logs),/2001:db8|Android test model/);
    const unknown = await command('device',await find(3));
    assert.equal(unknown.status,'ok');
    assert.ok(!unknown.ip && !unknown.device);
  });

  async function checkAccess(op,account,room,status) {
    if (!live) return;
    await db.exec('reset role;set role service_role');
    try {
      const row = await one("select public.tilawa_access($1,$2,$3,$4,$5,'New name','student') as data",
        [op,id(account),Date.now(),id(room),'04'+'a'.repeat(128)]);
      assert.equal(row.data.status,status,op);
    } finally {
      await sign();
    }
  }

  async function seedRoom(n,host) {
    await db.exec('reset role');
    await run('insert into tilawa.room_access(channel_id,account_id) values($1,$2)',[id(n),id(host)]);
    await run('insert into tilawa.channels(id,title,stamp) values($1,$2,1)',[id(n),'Room '+n]);
    await run('insert into tilawa.rooms(id,token_digest,changed) values($1,$2,1)',[id(n),'e'.repeat(64)]);
    await run("insert into tilawa.host_sessions(channel_id,account_id,revision,issued,expires) "+
      "select $1,id,revision,1,now()+interval '1 hour' from tilawa.accounts where id=$2",[id(n),id(host)]);
    await run("insert into tilawa.room_requests(channel_id,pub,nickname,stamp,expires,applicant) "+
      "values($1,$2,'Guest',1,9000000000000,$3)",[id(n),'04'+'a'.repeat(128),id(23)]);
    await sign();
  }

  await t.test('close cancels invitations, host and directory access for one room only',async()=>{
    await seedRoom(80,3);
    await seedRoom(81,3);
    const before = await rooms();
    assert.equal(before.items.length,2);
    const target = before.items.find(row=>row.id===id(80));
    assert.equal(target.name,'Room 80');
    assert.equal(target.listed,true);
    assert.equal(target.live,true);
    assert.doesNotMatch(JSON.stringify(before),/e{64}|a{128}|Guest/);
    await db.exec('reset role');
    await run("update tilawa.room_access set updated_at=updated_at+interval '1 minute' where channel_id=$1",[target.id]);
    await sign();
    assert.equal((await command('close',target)).status,'stale');
    assert.equal((await command('close',(await rooms()).items.find(row=>row.id===target.id))).status,'ok');
    assert.deepEqual((await rooms()).items.map(row=>row.id),[id(81)]);
    await checkAccess('join',23,80,'closed');
    await checkAccess('host',3,80,'closed');
    await checkAccess('join',23,81,'ok');
    await db.exec('reset role');
    assert.equal((await one('select title from tilawa.channels where id=$1',[target.id])).title,null);
    assert.equal((await one('select token_digest from tilawa.rooms where id=$1',[target.id])).token_digest,null);
    assert.equal((await one('select closed from tilawa.room_access where channel_id=$1',[target.id])).closed,true);
    for (const table of ['room_requests','host_sessions']) {
      assert.deepEqual((await run('select channel_id from tilawa.'+table)).rows,[{channel_id:id(81)}]);
    }
    await sign();
  });

  await t.test('student block cancels the pending application and unblocking does not restore it',async()=>{
    assert.equal((await command('block',await find(23))).status,'ok');
    await checkAccess('join',23,81,'blocked');
    await checkAccess('account-set',23,81,'blocked');
    await db.exec('reset role');
    assert.equal((await one('select count(*)::int as n from tilawa.room_requests where applicant=$1',[id(23)])).n,0);
    await sign();
    assert.equal((await command('unblock',await find(23))).status,'ok');
    await checkAccess('join',23,81,'ok');
    await db.exec('reset role');
    assert.equal((await one('select count(*)::int as n from tilawa.room_requests where applicant=$1',[id(23)])).n,0);
    await sign();
  });

  await t.test('a block invalidates saved decisions and removes active access until lifted',async()=>{
    const pending = await find(4);
    assert.equal((await command('block',pending)).status,'ok');
    const blocked = await find(4);
    assert.ok(blocked.blocked);
    assert.notEqual(blocked.revision,pending.revision);
    assert.equal((await command('unblock',pending)).status,'stale');
    assert.notEqual((await command('approve',blocked)).status,'ok');
    assert.deepEqual((await accounts('blocked')).items.map(row=>row.id),[pending.id]);
    assert.equal((await overview()).blocked,1);
    assert.equal((await command('unblock',blocked)).status,'ok');
    assert.equal((await find(4)).blocked,false);
    assert.equal((await command('block',await find(3))).status,'ok');
    await checkAccess('host',3,81,'blocked');
    await checkAccess('join',23,81,'closed');
    for (const row of (await rooms()).items) {
      assert.equal(row.live,false);
      assert.equal(row.listed,false);
    }
    await db.exec('reset role');
    assert.equal((await one('select count(*)::int as n from tilawa.host_sessions')).n,0);
    assert.equal((await one('select tilawa.room_open($1) as visible',[id(81)])).visible,false);
    await sign();
    assert.equal((await command('unblock',await find(3))).status,'ok');
    assert.equal((await find(3)).state,'pending');
    await checkAccess('host',3,81,'forbidden');
    assert.equal((await command('approve',await find(3))).status,'ok');
    assert.equal((await command('delete',await find(3))).status,'ok');
    assert.equal((await rooms()).items.length,0);
    await db.exec('reset role');
    assert.equal((await one('select closed from tilawa.room_access where channel_id=$1',[id(81)])).closed,true);
    await sign();
  });

  await t.test('deletion masks the profile, removes connection information, and leaves a denied identifier',async()=>{
    const student = await find(23);
    assert.equal((await command('delete',student)).status,'ok');
    assert.equal(await find(23),undefined);
    await checkAccess('account-set',23,81,'deleted');
    await checkAccess('join',23,81,'deleted');
    assert.equal((await overview()).accounts,21);
    for (const op of ['device','delete','unblock','approve']) {
      assert.notEqual((await command(op,student)).status,'ok');
    }
    await db.exec('reset role');
    const row = await one('select a.display_name,b.deleted,b.last_ip,b.device,b.last_seen from tilawa.accounts a '+
      'join tilawa.account_access b on b.account_id=a.id where a.id=$1',[student.id]);
    assert.notEqual(row.display_name,student.name);
    assert.equal(row.deleted,true);
    assert.equal(row.last_ip,null);
    assert.equal(row.device,null);
    assert.equal(row.last_seen,null);
    assert.equal((await one('select count(*)::int as n from tilawa.room_requests where applicant=$1',[student.id])).n,0);
    await sign();
    const logs = await events();
    assert.ok(logs.items.some(row=>row.event==='delete'));
    assert.doesNotMatch(JSON.stringify(logs),/Person 23|2001:db8|Android test model/);
    await db.exec('reset role');
    await run("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[sid]);
    await sign();
    await assert.rejects(overview(),/ACCESS_DENIED/);
    await assert.rejects(command('block',student),/ACCESS_DENIED/);
  });
});
