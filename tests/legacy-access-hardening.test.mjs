import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

test('targeted legacy access change keeps stored objects, unrelated gallery policies and reversible ACL boundaries',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const migration=await readFile(new URL('../supabase/modules/legacy-client-access.sql',import.meta.url),'utf8');
  await db.exec(`
    insert into storage.buckets(id,name,public) values ('chat-media','chat-media',true),('user-files','user-files',true),('wow-files','wow-files',true),('galeri-images','galeri-images',true);
    insert into storage.objects(bucket_id,name) values('chat-media','fixture'),('user-files','fixture'),('wow-files','fixture'),('galeri-images','fixture');
    create policy fixture_legacy on storage.objects for all to public using(bucket_id in ('chat-media','user-files','wow-files','galeri-images')) with check(bucket_id in ('chat-media','user-files','wow-files','galeri-images'));
    create table public.acc_employees(id bigserial primary key,name text);
    alter table public.acc_employees enable row level security;
    create policy legacy_policy on public.acc_employees for all using(true) with check(true);
    grant all on public.acc_employees,public.acc_employees_id_seq to public,anon,authenticated,service_role;
    create view public.acc_employee_summary as select count(*) n from public.acc_employees;
    create function public.acc_dashboard_stats() returns bigint language sql as $$select count(*) from public.acc_employees$$;
    grant execute on function public.acc_dashboard_stats() to anon,authenticated,service_role;
    grant select on public.acc_employee_summary to public,anon,authenticated,service_role;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
  `);
  const roleRows=async role=>{
    await db.exec('set role '+role);
    try{return (await db.query('select bucket_id from storage.objects order by bucket_id')).rows.map(r=>r.bucket_id);}
    finally{await db.exec('reset role');}
  };
  const grants=async()=>(await db.query("select has_table_privilege('anon','acc_employee_summary','select') a,has_table_privilege('authenticated','acc_employee_summary','select') m,has_table_privilege('service_role','acc_employee_summary','select') s")).rows[0];
  const states=async()=>(await db.query("select id,public from storage.buckets where id<>'mark-robot-private' order by id")).rows;
  const initial=await states(),acl=await grants();
  await db.exec(migration.replace(/commit;\s*$/i,'rollback;'));
  assert.deepEqual(await states(),initial);assert.deepEqual(await grants(),acl);
  await db.exec(migration);await db.exec(migration);
  for(const role of ['anon','authenticated'])assert.deepEqual(await roleRows(role),['galeri-images']);
  assert.deepEqual(await grants(),{a:false,m:false,s:true});
  const policy=await db.query("select permissive,qual,with_check from pg_policies where schemaname='public' and tablename='acc_employees' and policyname='wow_legacy_account_private'");
  assert.deepEqual(policy.rows,[{permissive:'RESTRICTIVE',qual:'false',with_check:'false'}]);
  assert.deepEqual((await db.query("select reloptions from pg_class where oid='acc_employee_summary'::regclass")).rows[0].reloptions,['security_invoker=true']);
  assert.deepEqual(await states(),initial.map(b=>({...b,public:b.id==='galeri-images'})));
  assert.equal((await db.query('select count(*) n from storage.objects')).rows[0].n,4);
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    try{
      await assert.rejects(db.exec("insert into public.acc_employees(name) values('fixture')"),{code:'42501'});
      await assert.rejects(db.query('select n from public.acc_employee_summary'),{code:'42501'});
      await assert.rejects(db.query('select public.acc_dashboard_stats()'),{code:'42501'});
      await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('chat-media','fixture2')"),{code:'42501'});
      assert.deepEqual((await db.query("select has_sequence_privilege(current_user,'acc_employees_id_seq','usage,update,select') ok")).rows,[{ok:false}]);
    }finally{await db.exec('reset role');}
  }
  await db.exec('set role service_role');
  try{
    await db.exec("insert into public.acc_employees(name) values('service test')");
    assert.equal((await db.query('select n from public.acc_employee_summary')).rows[0].n,1);
    assert.equal((await db.query('select public.acc_dashboard_stats() n')).rows[0].n,1);
    await db.exec("insert into storage.objects(bucket_id,name) values('chat-media','service fixture')");
    assert.equal((await db.query('select count(*) n from storage.objects')).rows[0].n,5);
  }finally{await db.exec('reset role');}
});

test('ordinary legacy definer RPCs lose browser EXECUTE and existing Auth triggers and unrelated overloads still work',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const migration=await readFile(new URL('../supabase/modules/legacy-client-access.sql',import.meta.url),'utf8');
  const names=[
    'login_user(text,text,text)','reset_password(text,text,text)','update_user_profile(bigint,text,text,text,text)',
    'register_user(text,text,text,text,text)','reserve_stock(jsonb)','restore_stock(jsonb)','create_private_room_for_admin(text,text)',
    'cleanup_expired_chat_messages()','cleanup_push_subscriptions()','log_activity(uuid,text,text,text)','update_last_seen(uuid)',
    'get_total_unread(text)','get_unread_count(text)','get_user_unread_count(text)','get_server_info()',
    'create_otp(text,text)','verify_otp(text,text,text)','generate_verification_code(text,text)','verify_code(text,text,text)'
  ];
  for(const name of names){
    // Every fixture function returns a constant. Only the real grants and dispatcher boundary are exercised.
    await db.exec('create function public.'+name+' returns boolean language sql security definer as $$ select true $$;');
    await db.exec('grant execute on function public.'+name+' to anon,authenticated,service_role;');
  }
  await db.exec(`
    create function public.is_admin() returns boolean language sql security definer as $$ select false $$;
    create function public.login_user(text) returns boolean language sql as $$ select false $$;
    create table public.fixture_user_events(user_id uuid);
    create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
      begin insert into public.fixture_user_events values(new.id);return new;end $$;
    create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
  `);
  const inspect=async()=> (await db.query(`select sig,
    has_function_privilege('anon',sig,'EXECUTE') a,has_function_privilege('authenticated',sig,'EXECUTE') m,
    has_function_privilege('service_role',sig,'EXECUTE') s from unnest($1::text[]) sig`,[names])).rows;
  const before=await inspect();assert(before.every(x=>x.a&&x.m&&x.s));
  await db.exec(migration.replace(/commit;\s*$/i,'rollback;'));assert.deepEqual(await inspect(),before);
  await db.exec(migration);await db.exec(migration);
  assert((await inspect()).every(x=>!x.a&&!x.m&&x.s));
  for(const role of ['anon','authenticated','service_role']){
    await db.exec('set role '+role);
    try{
      assert.deepEqual((await db.query("select public.is_admin() helper,public.login_user('fixture') overload")).rows,[{helper:false,overload:false}]);
      if(role==='service_role')assert.equal((await db.query('select public.get_server_info() ok')).rows[0].ok,true);
      else await assert.rejects(db.query('select public.get_server_info()'),{code:'42501'});
    }finally{await db.exec('reset role');}
  }
  await db.exec("insert into auth.users(id) values('90000000-0000-4000-8000-000000000268')");
  assert.equal((await db.query('select count(*) n from public.fixture_user_events')).rows[0].n,1);
});
