-- Apply after wow-schema.sql and smart-tasks.sql. Never make either scanner bucket public.
begin;

create schema if not exists wow_furniture;
revoke all on schema wow_furniture from public,anon,authenticated,service_role;
grant usage on schema wow_furniture to anon,authenticated;

create table if not exists public.furniture_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.wow_accounts(id) on delete cascade,
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  session_version bigint not null check (session_version>0),
  request_id uuid not null,
  device_os text not null check (device_os in ('android','ios','windows','macos','web','linux','unknown')),
  capture_mime text not null check (capture_mime in ('image/jpeg','image/png','image/webp')),
  capture_path text not null unique,
  model_path text unique,
  status text not null default 'awaiting_upload' check (status in ('awaiting_upload','queued','processing','completed','failed')),
  error_code text check (error_code is null or error_code ~ '^[A-Z0-9_]{1,64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,request_id),
  check ((status='completed')=(model_path is not null)),
  check ((status='failed')=(error_code is not null))
);
create index if not exists furniture_products_user_recent on public.furniture_products(user_id,created_at desc);
alter table public.furniture_products enable row level security;
revoke all on public.furniture_products from public,anon,authenticated,service_role;
grant select on public.furniture_products to authenticated;
drop policy if exists furniture_products_owner on public.furniture_products;
create policy furniture_products_owner on public.furniture_products for select to authenticated
using (user_id=(select auth.uid()) and wow_smart.visible(user_id,workspace_id,session_version));
drop policy if exists furniture_products_isolation on public.furniture_products;
create policy furniture_products_isolation on public.furniture_products as restrictive for select to anon,authenticated
using (user_id=(select auth.uid()) and wow_smart.visible(user_id,workspace_id,session_version));

create table if not exists wow_furniture.jobs (
  scan_id uuid primary key references public.furniture_products(id) on delete cascade,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  deadline timestamptz not null default now()+interval '25 minutes',
  attempts integer not null default 0,
  lease_token uuid,
  lease_until timestamptz,
  sending_at timestamptz,
  provider_ticket uuid,
  check ((lease_token is null)=(lease_until is null))
);
create index if not exists furniture_jobs_due on wow_furniture.jobs(available_at,lease_until);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('raw-captures','raw-captures',false,8388608,array['image/jpeg','image/png','image/webp']),
  ('furniture-models','furniture-models',false,25165824,array['model/gltf-binary'])
on conflict(id) do nothing;
do $$ begin
  if exists(select from storage.buckets where id in ('raw-captures','furniture-models') and public is distinct from false) then
    raise exception 'SCANNER_BUCKET_MUST_BE_PRIVATE';
  end if;
  if not exists(select from pg_catalog.pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='furniture_products') then
    alter publication supabase_realtime add table public.furniture_products;
  end if;
end $$;

create or replace function wow_furniture.can_upload(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.furniture_products p where p.capture_path=p_path and p.status='awaiting_upload'
    and p.created_at>now()-interval '30 minutes' and p.user_id=(select auth.uid())
    and wow_smart.visible(p.user_id,p.workspace_id,p.session_version));
$$;
create or replace function wow_furniture.can_read_model(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.furniture_products p where p.model_path=p_path and p.status='completed'
    and p.user_id=(select auth.uid()) and wow_smart.visible(p.user_id,p.workspace_id,p.session_version));
$$;
drop policy if exists furniture_capture_upload on storage.objects;
create policy furniture_capture_upload on storage.objects for insert to authenticated
with check (bucket_id='raw-captures' and wow_furniture.can_upload(name));
drop policy if exists furniture_model_read on storage.objects;
create policy furniture_model_read on storage.objects for select to authenticated
using (bucket_id='furniture-models' and wow_furniture.can_read_model(name));
drop policy if exists furniture_object_read_guard on storage.objects;
create policy furniture_object_read_guard on storage.objects as restrictive for select to anon,authenticated
using (bucket_id not in ('raw-captures','furniture-models') or (bucket_id='furniture-models' and wow_furniture.can_read_model(name)));
drop policy if exists furniture_object_insert_guard on storage.objects;
create policy furniture_object_insert_guard on storage.objects as restrictive for insert to anon,authenticated
with check (bucket_id not in ('raw-captures','furniture-models') or (bucket_id='raw-captures' and wow_furniture.can_upload(name)));
drop policy if exists furniture_object_update_guard on storage.objects;
create policy furniture_object_update_guard on storage.objects as restrictive for update to anon,authenticated
using (bucket_id not in ('raw-captures','furniture-models')) with check (bucket_id not in ('raw-captures','furniture-models'));
drop policy if exists furniture_object_delete_guard on storage.objects;
create policy furniture_object_delete_guard on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id not in ('raw-captures','furniture-models'));

create or replace function public.reserve_furniture_scan(p_request_id uuid,p_device_os text,p_mime_type text)
returns public.furniture_products language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  context jsonb := public.wow_actor(actor,wow_smart.session_id(),null,false,false);
  wid uuid := (context->>'workspaceId')::uuid;
  epoch bigint := (context->'account'->>'sessionVersion')::bigint;
  scan_id uuid := gen_random_uuid();
  suffix text;
  product public.furniture_products;
begin
  if not wow_smart.worker_allowed(actor,wid,epoch) then raise exception 'ACCESS_DENIED'; end if;
  suffix := case p_mime_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end;
  if p_request_id is null or suffix is null or p_device_os is null
    or p_device_os not in ('android','ios','windows','macos','web','linux','unknown') then
    raise exception 'INVALID_FURNITURE_CAPTURE' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,439003));
  select * into product from public.furniture_products p where p.user_id=actor and p.request_id=p_request_id;
  if found then
    if product.workspace_id<>wid or product.session_version<>epoch or product.capture_mime<>p_mime_type then
      raise exception 'FURNITURE_SCAN_REQUEST_CONFLICT';
    end if;
    return product;
  end if;
  if (select count(*) from public.furniture_products p where p.user_id=actor and p.created_at>now()-interval '1 day')>=6
    or (select count(*) from public.furniture_products p where p.user_id=actor and p.session_version=epoch
      and (p.status in ('queued','processing') or (p.status='awaiting_upload' and p.created_at>now()-interval '30 minutes')))>=2 then
    raise exception 'FURNITURE_SCAN_RATE_LIMIT';
  end if;
  insert into public.furniture_products(id,user_id,workspace_id,session_version,request_id,device_os,capture_mime,capture_path)
    values(scan_id,actor,wid,epoch,p_request_id,p_device_os,p_mime_type,actor::text||'/'||scan_id::text||'/original.'||suffix)
    returning * into product;
  return product;
end $$;

create or replace function wow_furniture.wake(p_scan_id uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare
  worker_secret text;
  request_id bigint;
begin
  if p_scan_id is null and not exists(select from wow_furniture.jobs where available_at<=now()
     and (lease_until is null or lease_until<=now())) then return null; end if;
  select decrypted_secret into worker_secret from vault.decrypted_secrets where name='furniture_scanner_worker_secret';
  if coalesce(length(worker_secret),0) not between 32 and 256 then return null; end if;
  select net.http_post(url:='https://sldthbnigivpsqixccah.supabase.co/functions/v1/universal-3d-scanner',
    headers:=jsonb_build_object('Content-Type','application/json','x-scanner-secret',worker_secret),
    body:=case when p_scan_id is null then '{}'::jsonb else jsonb_build_object('scan_id',p_scan_id) end,
    timeout_milliseconds:=12000) into request_id;
  return request_id;
exception when others then return null;
end $$;

create or replace function public.submit_furniture_scan(p_scan_id uuid)
returns public.furniture_products language plpgsql security definer set search_path='' as $$
declare product public.furniture_products;
begin
  select * into product from public.furniture_products p where p.id=p_scan_id and p.user_id=(select auth.uid())
    and wow_smart.visible(p.user_id,p.workspace_id,p.session_version) for update;
  if not found then raise exception 'ACCESS_DENIED'; end if;
  if product.status<>'awaiting_upload' then return product; end if;
  if product.created_at<=now()-interval '30 minutes' then raise exception 'FURNITURE_CAPTURE_EXPIRED'; end if;
  if not exists(select from storage.objects o where o.bucket_id='raw-captures' and o.name=product.capture_path
    and o.metadata->>'mimetype'=product.capture_mime and case when o.metadata->>'size' ~ '^[0-9]{1,8}$'
      then (o.metadata->>'size')::integer between 1 and 8388608 else false end) then raise exception 'FURNITURE_CAPTURE_MISSING'; end if;
  insert into wow_furniture.jobs(scan_id) values(p_scan_id);
  update public.furniture_products set status='queued',updated_at=now() where id=p_scan_id returning * into product;
  perform wow_furniture.wake(p_scan_id);
  return product;
end $$;

create or replace function public.claim_furniture_scan(p_scan_id uuid default null)
returns table(id uuid,user_id uuid,capture_path text,capture_mime text,lease_token uuid,provider_ticket uuid)
language plpgsql security definer set search_path='' as $$
begin
  if not pg_try_advisory_xact_lock(439003,1) then return; end if;
  with terminal as (
    select j.scan_id,case when not wow_smart.worker_allowed(p.user_id,p.workspace_id,p.session_version) then 'SCAN_ACCESS_REVOKED'
      when j.deadline<=now() then 'SCAN_PROVIDER_TIMEOUT'
      when j.sending_at is not null and j.provider_ticket is null then 'SCAN_SUBMISSION_UNKNOWN' else 'SCAN_WORKER_TIMEOUT' end code
    from wow_furniture.jobs j join public.furniture_products p on p.id=j.scan_id
    where (j.lease_until is null or j.lease_until<=now()) and (j.deadline<=now()
      or (j.provider_ticket is null and (j.sending_at is not null or j.attempts>=3))
      or not wow_smart.worker_allowed(p.user_id,p.workspace_id,p.session_version))
    order by j.created_at limit 32 for update of j skip locked
  ), failed as (
    update public.furniture_products p set status='failed',error_code=terminal.code,updated_at=now()
      from terminal where p.id=terminal.scan_id returning p.id
  ) delete from wow_furniture.jobs j using failed where j.scan_id=failed.id;

  if (select count(*) from wow_furniture.jobs j where j.lease_until>now())>=3 then return; end if;
  return query
  with candidate as (
    select j.scan_id from wow_furniture.jobs j join public.furniture_products p on p.id=j.scan_id
    where (p_scan_id is null or j.scan_id=p_scan_id) and j.available_at<=now() and j.deadline>now()
      and (j.lease_until is null or j.lease_until<=now()) and (j.provider_ticket is not null or (j.sending_at is null and j.attempts<3))
      and wow_smart.worker_allowed(p.user_id,p.workspace_id,p.session_version)
      and (j.provider_ticket is not null or (select count(*) from wow_furniture.jobs k where k.sending_at is not null or k.lease_until>now())<3)
    order by j.available_at,j.scan_id limit 1 for update of j skip locked
  ), leased as (
    update wow_furniture.jobs j set lease_token=gen_random_uuid(),lease_until=now()+interval '100 seconds',
      attempts=case when j.provider_ticket is null then j.attempts+1 else j.attempts end
      from candidate where j.scan_id=candidate.scan_id returning j.*
  ), products as (
    update public.furniture_products p set status='processing',updated_at=now() from leased
      where p.id=leased.scan_id and p.status<>'processing' returning p.id
  ) select p.id,p.user_id,p.capture_path,p.capture_mime,l.lease_token,l.provider_ticket
    from leased l join public.furniture_products p on p.id=l.scan_id;
end $$;

create or replace function public.begin_furniture_scan_send(p_scan_id uuid,p_lease_token uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update wow_furniture.jobs j set sending_at=now() from public.furniture_products p
  where j.scan_id=p_scan_id and p.id=j.scan_id and j.lease_token=p_lease_token and j.lease_until>now()
    and j.sending_at is null and j.provider_ticket is null
    and wow_smart.worker_allowed(p.user_id,p.workspace_id,p.session_version);
  return found;
end $$;

-- Pending/poll failures release the same ticket; an ambiguous POST never submits again.
create or replace function public.finish_furniture_scan(p_scan_id uuid,p_lease_token uuid,
  p_ticket uuid default null,p_model_path text default null,p_error_code text default null,p_retry boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare job wow_furniture.jobs; product public.furniture_products; failure text := p_error_code;
begin
  select * into job from wow_furniture.jobs where scan_id=p_scan_id and lease_token=p_lease_token and lease_until>now() for update;
  if not found then return false; end if;
  select * into product from public.furniture_products where id=p_scan_id for update;
  if not found then return false; end if;
  if not wow_smart.worker_allowed(product.user_id,product.workspace_id,product.session_version) then
    failure:='SCAN_ACCESS_REVOKED';
  elsif job.deadline<=now() then failure:='SCAN_PROVIDER_TIMEOUT';
  elsif p_ticket is not null then
    if p_model_path is not null or p_error_code is not null or p_retry or job.sending_at is null
      or (job.provider_ticket is not null and job.provider_ticket<>p_ticket) then raise exception 'INVALID_FURNITURE_TICKET'; end if;
    update wow_furniture.jobs set provider_ticket=p_ticket,lease_token=null,lease_until=null,available_at=now()+interval '15 seconds'
      where scan_id=p_scan_id;
    return true;
  elsif p_model_path is not null then
    if job.provider_ticket is null or failure is not null or p_retry
      or p_model_path<>product.user_id::text||'/'||p_scan_id::text||'/'||p_lease_token::text||'.glb' then
      raise exception 'INVALID_FURNITURE_MODEL';
    end if;
    update public.furniture_products set status='completed',model_path=p_model_path,updated_at=now() where id=p_scan_id;
    delete from wow_furniture.jobs where scan_id=p_scan_id;
    return true;
  elsif p_retry and (job.provider_ticket is not null or job.attempts<3) and failure is not null then
    update wow_furniture.jobs set lease_token=null,lease_until=null,available_at=now()+interval '20 seconds',
      sending_at=case when provider_ticket is null then null else sending_at end where scan_id=p_scan_id;
    return true;
  end if;
  if failure is null or failure !~ '^[A-Z0-9_]{1,64}$' then raise exception 'INVALID_FURNITURE_SCAN_FAILURE'; end if;
  update public.furniture_products set status='failed',error_code=failure,updated_at=now() where id=p_scan_id;
  delete from wow_furniture.jobs where scan_id=p_scan_id;
  return p_model_path is null;
end $$;

revoke all on all functions in schema wow_furniture from public,anon,authenticated,service_role;
grant execute on function wow_furniture.can_upload(text),wow_furniture.can_read_model(text) to anon,authenticated;
revoke all on function public.reserve_furniture_scan(uuid,text,text),public.submit_furniture_scan(uuid),
  public.claim_furniture_scan(uuid),public.begin_furniture_scan_send(uuid,uuid),
  public.finish_furniture_scan(uuid,uuid,uuid,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.reserve_furniture_scan(uuid,text,text),public.submit_furniture_scan(uuid) to authenticated;
grant execute on function public.claim_furniture_scan(uuid),public.begin_furniture_scan_send(uuid,uuid),
  public.finish_furniture_scan(uuid,uuid,uuid,text,text,boolean) to service_role;

select cron.schedule('wow-furniture-scan-recovery','* * * * *','select wow_furniture.wake();');
commit;
