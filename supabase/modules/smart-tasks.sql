-- Apply after wow-schema.sql. Set the two Vault secrets before enabling real inference.
begin;

create schema if not exists wow_smart;
revoke all on schema wow_smart from public, anon, authenticated;
grant usage on schema wow_smart to anon,authenticated;

create table if not exists public.smart_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wow_accounts(id) on delete cascade,
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  session_version bigint not null check (session_version > 0),
  request_id uuid not null,
  device_os text not null check (device_os in ('android','ios','windows','macos','web','linux','unknown')),
  task_type text not null check (task_type in ('room_render','decor_suggestion')),
  input_data jsonb not null check (
    jsonb_typeof(input_data) = 'object' and jsonb_typeof(input_data->'prompt') is not distinct from 'string'
    and (input_data - 'prompt') = '{}'::jsonb
    and length(btrim(input_data->>'prompt')) between 1 and 2000
    and octet_length(input_data::text) <= 16384
  ),
  output_url text,
  output_text text check (output_text is null or length(btrim(output_text)) between 1 and 8000),
  status text not null default 'queued' check (status in ('queued','processing','completed','failed')),
  error_code text check (error_code is null or error_code ~ '^[A-Z0-9_]{1,64}$'),
  attempt_count integer not null default 0 check (attempt_count between 0 and 3),
  lease_token uuid,
  lease_until timestamptz,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,request_id),
  check (
    (status = 'processing' and lease_token is not null and lease_until is not null)
    or (status <> 'processing' and lease_token is null and lease_until is null)
  ),
  check (
    (status = 'completed' and error_code is null and (
      (task_type = 'room_render' and output_url is not null and output_text is null)
      or (task_type = 'decor_suggestion' and output_url is null and output_text is not null)
    ))
    or (status <> 'completed' and output_url is null and output_text is null)
  )
);
create index if not exists smart_tasks_owner_created on public.smart_tasks(user_id,created_at desc,id);
create index if not exists smart_tasks_scheduled on public.smart_tasks(available_at,id) where status = 'queued';
create index if not exists smart_tasks_leased on public.smart_tasks(lease_until,id) where status = 'processing';
create unique index if not exists smart_tasks_result_object on public.smart_tasks(output_url) where output_url is not null;

alter table public.smart_tasks enable row level security;
revoke all on public.smart_tasks from public, anon, authenticated, service_role;
grant select on public.smart_tasks to authenticated;

create or replace function wow_smart.session_id() returns uuid
language sql stable set search_path='' as $$
  select case when claim ~ '^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$'
    then claim::uuid end
  from (select auth.jwt()->>'session_id' as claim) v;
$$;

create or replace function wow_smart.design_allowed(p_role text,p_permissions text[]) returns boolean
language sql immutable set search_path='' as $$
  select p_role='owner' or p_permissions @> array['assistant.view','manufacturing.view']::text[];
$$;

-- Auth and WOW account state are verified at read time, including Postgres Changes.
create or replace function wow_smart.visible(p_user uuid,p_workspace uuid,p_version bigint) returns boolean
language sql stable security definer set search_path='' as $$
  select p_user is not distinct from (select auth.uid()) and exists(
    select from public.wow_accounts a
    join public.wow_workspaces w on w.id=a.workspace_id
    join public.wow_sessions s on s.account_id=a.id and s.session_id=(select wow_smart.session_id())
    join auth.sessions x on x.id=s.session_id and x.user_id=a.id
    join auth.users u on u.id=a.id
    where a.id=p_user and a.workspace_id=p_workspace and a.session_version=p_version
      and a.status='active' and w.status='active' and (a.expires_at is null or a.expires_at>now())
      and wow_smart.design_allowed(a.role,a.permissions)
      and s.closed_at is null and s.session_version=a.session_version
      and (a.role='owner' or (s.started_at>now()-interval '8 hours' and s.last_active_at>now()-interval '30 minutes'))
      and (x.not_after is null or x.not_after>now())
      and not coalesce(u.is_anonymous,false) and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
  );
$$;

drop policy if exists smart_tasks_select_own on public.smart_tasks;
create policy smart_tasks_select_own on public.smart_tasks for select to authenticated
using (user_id=(select auth.uid()) and wow_smart.visible(user_id,workspace_id,session_version));

-- A new permissive SELECT elsewhere must not bypass this feature's policy.
drop policy if exists smart_tasks_isolate on public.smart_tasks;
create policy smart_tasks_isolate on public.smart_tasks as restrictive for select to anon,authenticated
using (user_id=(select auth.uid()) and wow_smart.visible(user_id,workspace_id,session_version));

do $$ begin
  if not exists(select from pg_catalog.pg_publication where pubname='supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists(select from pg_catalog.pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='smart_tasks') then
    alter publication supabase_realtime add table public.smart_tasks;
  end if;
end $$;

-- output_url is an internal key. The owning client asks Storage for a short-lived URL.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('smart-task-results','smart-task-results',false,12582912,array['image/png','image/jpeg','image/webp'])
on conflict(id) do nothing;
do $$ begin
  if exists(select from storage.buckets where id='smart-task-results' and public) then
    raise exception 'SMART_TASK_BUCKET_MUST_BE_PRIVATE';
  end if;
end $$;

create or replace function wow_smart.read_result(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.smart_tasks t
    where t.output_url=p_path and t.status='completed' and t.user_id=(select auth.uid())
      and wow_smart.visible(t.user_id,t.workspace_id,t.session_version));
$$;

drop policy if exists smart_task_result_owner on storage.objects;
create policy smart_task_result_owner on storage.objects for select to authenticated
using (bucket_id='smart-task-results' and wow_smart.read_result(name));
drop policy if exists smart_task_result_read_guard on storage.objects;
create policy smart_task_result_read_guard on storage.objects as restrictive for select to anon,authenticated
using (bucket_id<>'smart-task-results' or wow_smart.read_result(name));
drop policy if exists smart_task_result_insert_guard on storage.objects;
create policy smart_task_result_insert_guard on storage.objects as restrictive for insert to anon,authenticated
with check (bucket_id<>'smart-task-results');
drop policy if exists smart_task_result_update_guard on storage.objects;
create policy smart_task_result_update_guard on storage.objects as restrictive for update to anon,authenticated
using (bucket_id<>'smart-task-results') with check (bucket_id<>'smart-task-results');
drop policy if exists smart_task_result_delete_guard on storage.objects;
create policy smart_task_result_delete_guard on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id<>'smart-task-results');

create or replace function public.enqueue_smart_task(
  p_request_id uuid,p_device_os text,p_task_type text,p_input_data jsonb
) returns public.smart_tasks language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  context jsonb;
  wid uuid;
  epoch bigint;
  payload jsonb;
  existing public.smart_tasks;
begin
  context := public.wow_actor(actor,wow_smart.session_id(),null,false,false);
  if context->'account'->>'role'<>'owner'
    and not ((context->'account'->'permissions') ?& array['assistant.view','manufacturing.view']) then
    raise exception 'ACCESS_DENIED';
  end if;
  wid := (context->>'workspaceId')::uuid;
  epoch := (context->'account'->>'sessionVersion')::bigint;
  if p_request_id is null or p_device_os is null or p_device_os not in ('android','ios','windows','macos','web','linux','unknown')
    or p_task_type is null or p_task_type not in ('room_render','decor_suggestion')
    or p_input_data is null or octet_length(p_input_data::text)>16384 or jsonb_typeof(p_input_data)<>'object'
    or (p_input_data-'prompt')<>'{}'::jsonb or jsonb_typeof(p_input_data->'prompt') is distinct from 'string'
    or length(btrim(p_input_data->>'prompt')) not between 1 and 2000 then
    raise exception 'INVALID_SMART_TASK' using errcode='22023';
  end if;
  payload := jsonb_build_object('prompt',btrim(p_input_data->>'prompt'));

  -- Serialize per actor to make simultaneous submissions obey the quota.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,439002));
  select * into existing from public.smart_tasks where user_id=actor and request_id=p_request_id;
  if found then
    if existing.workspace_id<>wid or existing.session_version<>epoch or existing.task_type<>p_task_type
      or existing.input_data<>payload then raise exception 'SMART_TASK_REQUEST_CONFLICT'; end if;
    return existing;
  end if;
  if (select count(*) from public.smart_tasks t where t.user_id=actor and
       t.created_at>=now()-interval '24 hours')>=8
    or (select count(*) from public.smart_tasks t where t.user_id=actor and t.session_version=epoch
       and t.status in ('queued','processing'))>=2 then raise exception 'SMART_TASK_RATE_LIMIT'; end if;
  insert into public.smart_tasks(user_id,workspace_id,session_version,request_id,device_os,task_type,input_data)
    values(actor,wid,epoch,p_request_id,p_device_os,p_task_type,payload) returning * into existing;
  return existing;
end $$;

-- The job survives device suspension. Only account, entitlement and epoch revocation stop it.
create or replace function wow_smart.worker_allowed(p_user uuid,p_workspace uuid,p_version bigint) returns boolean
language sql stable set search_path='' as $$
  select exists(
    select from public.wow_accounts a
    join public.wow_workspaces w on w.id=a.workspace_id
    join auth.users u on u.id=a.id
    where a.id=p_user and a.workspace_id=p_workspace and a.session_version=p_version
      and a.status='active' and w.status='active' and (a.expires_at is null or a.expires_at>now())
      and wow_smart.design_allowed(a.role,a.permissions)
      and not coalesce(u.is_anonymous,false) and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
  );
$$;

-- Webhook sends only the id after commit. A failed wake never rolls back a user submission.
create or replace function wow_smart.wake(p_task_id uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare
  worker_secret text;
  worker_url text;
  request_id bigint;
begin
  if p_task_id is null and not exists(select from public.smart_tasks
    where (status='queued' and available_at<=now()) or (status='processing' and lease_until<=now())) then return null; end if;
  select decrypted_secret into worker_secret from vault.decrypted_secrets where name='smart_tasks_worker_secret';
  select decrypted_secret into worker_url from vault.decrypted_secrets where name='smart_tasks_worker_url';
  if worker_url is distinct from 'https://sldthbnigivpsqixccah.supabase.co/functions/v1/smart-task-worker'
    or coalesce(length(worker_secret),0)<32 or length(worker_secret)>256 then return null; end if;
  select net.http_post(url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','x-smart-worker-secret',worker_secret),
    body:=case when p_task_id is null then '{}'::jsonb else jsonb_build_object('task_id',p_task_id) end,
    timeout_milliseconds:=12000) into request_id;
  return request_id;
exception when others then
  return null;
end $$;

create or replace function wow_smart.after_enqueue() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform wow_smart.wake(new.id);
  return null;
end $$;

drop trigger if exists smart_tasks_webhook on public.smart_tasks;
create trigger smart_tasks_webhook after insert on public.smart_tasks
for each row execute function wow_smart.after_enqueue();

create or replace function public.claim_smart_task(p_task_id uuid default null)
returns setof public.smart_tasks language plpgsql security definer set search_path='' as $$
begin
  if not pg_try_advisory_xact_lock(439002,1) then return; end if;
  -- Bound housekeeping. Exhausted and revoked rows reach a terminal state even without a client.
  with expired as (
    select t.id,case when t.attempt_count>=3 then 'WORKER_TIMEOUT' else 'TASK_ACCESS_REVOKED' end as failure
    from public.smart_tasks t
    where (t.status='processing' and t.lease_until<=now() and t.attempt_count>=3)
      or (t.status in ('queued','processing') and not wow_smart.worker_allowed(t.user_id,t.workspace_id,t.session_version))
    order by t.created_at limit 32 for update skip locked
  )
  update public.smart_tasks t set status='failed',error_code=e.failure,lease_token=null,lease_until=null,updated_at=now()
  from expired e where t.id=e.id;

  if (select count(*) from public.smart_tasks where status='processing' and lease_until>now())>=3 then return; end if;
  return query
  with candidate as (
    select t.id from public.smart_tasks t
    where (p_task_id is null or t.id=p_task_id) and t.attempt_count<3
      and ((t.status='queued' and t.available_at<=now()) or (t.status='processing' and t.lease_until<=now()))
      and wow_smart.worker_allowed(t.user_id,t.workspace_id,t.session_version)
    order by t.available_at,t.id limit 1 for update skip locked
  )
  update public.smart_tasks t set status='processing',attempt_count=t.attempt_count+1,
    lease_token=gen_random_uuid(),lease_until=now()+interval '120 seconds',error_code=null,updated_at=now()
  from candidate c where t.id=c.id returning t.*;
end $$;

create or replace function public.finish_smart_task(
  p_task_id uuid,p_lease_token uuid,p_output_path text default null,p_output_text text default null,
  p_error_code text default null,p_retryable boolean default false
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  task public.smart_tasks;
  prefix text;
  next_status text;
  failure text := p_error_code;
  accepted boolean := true;
begin
  select * into task from public.smart_tasks
    where id=p_task_id and lease_token=p_lease_token and status='processing' and lease_until>now() for update;
  if not found then return false; end if;
  if not wow_smart.worker_allowed(task.user_id,task.workspace_id,task.session_version) then
    accepted := p_output_path is null and p_output_text is null;
    failure := 'TASK_ACCESS_REVOKED';
    p_retryable := false;
    p_output_path := null;
    p_output_text := null;
  end if;
  if failure is null then
    prefix := task.user_id::text||'/'||task.id::text||'/'||task.lease_token::text;
    if (task.task_type='room_render' and (p_output_path is null or p_output_path not in (
        prefix||'.png',prefix||'.jpg',prefix||'.webp') or p_output_text is not null))
      or (task.task_type='decor_suggestion' and (p_output_path is not null or p_output_text is null
        or length(btrim(p_output_text)) not between 1 and 8000)) or p_retryable then
      raise exception 'INVALID_SMART_TASK_OUTPUT' using errcode='22023';
    end if;
    next_status := 'completed';
  else
    if failure !~ '^[A-Z0-9_]{1,64}$' or p_output_path is not null or p_output_text is not null then
      raise exception 'INVALID_SMART_TASK_FAILURE' using errcode='22023';
    end if;
    next_status := case when p_retryable and task.attempt_count<3 then 'queued' else 'failed' end;
  end if;
  update public.smart_tasks set status=next_status,error_code=failure,output_url=p_output_path,
    output_text=p_output_text,lease_token=null,lease_until=null,updated_at=now(),
    available_at=case when next_status='queued' then now()+interval '15 seconds'*task.attempt_count else available_at end
  where id=task.id;
  perform wow_smart.wake();
  return accepted;
end $$;

revoke all on all functions in schema wow_smart from public, anon, authenticated, service_role;
grant execute on function wow_smart.visible(uuid,uuid,bigint),wow_smart.read_result(text) to anon,authenticated;
revoke all on function public.enqueue_smart_task(uuid,text,text,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.claim_smart_task(uuid),public.finish_smart_task(uuid,uuid,text,text,text,boolean)
  from public,anon,authenticated,service_role;
grant execute on function public.enqueue_smart_task(uuid,text,text,jsonb) to authenticated;
grant execute on function public.claim_smart_task(uuid),public.finish_smart_task(uuid,uuid,text,text,text,boolean) to service_role;

select cron.schedule('wow-smart-task-recovery','* * * * *','select wow_smart.wake();');
commit;
