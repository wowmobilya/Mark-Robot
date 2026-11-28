-- One explicit device sample per person. No history, realtime publication, or push delivery.
begin;
create schema if not exists wow_location;
revoke all on schema wow_location from public,anon,authenticated;
create table if not exists wow_location.shares(
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  account_id uuid not null references public.wow_accounts(id) on delete cascade,
  generation bigint not null default 0 check(generation>=0),
  request_id uuid,
  latitude double precision check(latitude between -90 and 90),
  longitude double precision check(longitude between -180 and 180),
  accuracy double precision check(accuracy between 0 and 40100000),
  address jsonb,
  revoked_at timestamptz,
  sampled_at timestamptz,
  shared_at timestamptz,
  expires_at timestamptz,
  primary key(workspace_id,account_id),
  check((num_nonnulls(request_id,latitude,longitude,accuracy,address,expires_at)=0) or
        (num_nonnulls(request_id,latitude,longitude,accuracy,address,sampled_at,shared_at,expires_at)=8))
);
create index if not exists location_company_recent on wow_location.shares(workspace_id,shared_at desc,account_id) where expires_at is not null;
create index if not exists location_expiry on wow_location.shares(expires_at) where expires_at is not null;
-- Receipts contain no coordinates. They outlive the five-minute admission window for samples.
create table if not exists wow_location.receipts(
  workspace_id uuid not null,account_id uuid not null,request_id uuid not null,expires_at timestamptz not null,
  primary key(workspace_id,account_id,request_id),
  foreign key(workspace_id,account_id) references wow_location.shares(workspace_id,account_id) on delete cascade
);
create index if not exists location_receipt_expiry on wow_location.receipts(expires_at);
alter table wow_location.shares enable row level security;
alter table wow_location.receipts enable row level security;
revoke all on wow_location.shares,wow_location.receipts from public,anon,authenticated;

-- Account deletion is a reversible status change in WOW. Removing the account's
-- previous sample here prevents a later account restore from restoring consent.
create or replace function wow_location.forget_deleted_account()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Fence a previously prepared first share as well as an existing sample.
  insert into wow_location.shares as prior(workspace_id,account_id,generation,revoked_at)
    values(old.workspace_id,old.id,1,clock_timestamp())
    on conflict(workspace_id,account_id) do update set generation=prior.generation+1,revoked_at=excluded.revoked_at,
      request_id=null,latitude=null,longitude=null,accuracy=null,address=null,expires_at=null,sampled_at=null,shared_at=null;
  delete from wow_location.receipts where workspace_id=old.workspace_id and account_id=old.id;
  return new;
end $$;
revoke all on function wow_location.forget_deleted_account() from public,anon,authenticated,service_role;
drop trigger if exists wow_location_forget_deleted on public.wow_accounts;
create trigger wow_location_forget_deleted after update of status,deleted_at on public.wow_accounts
  for each row when ((new.status='deleted' or new.deleted_at is not null)
                 and old.status<>'deleted' and old.deleted_at is null)
  execute function wow_location.forget_deleted_account();

create or replace function wow_location.sample(s wow_location.shares,cutoff timestamptz)
returns jsonb language sql stable set search_path='' as $$
  select case when s.expires_at>cutoff then jsonb_build_object('latitude',s.latitude,'longitude',s.longitude,
    'accuracy',s.accuracy,'address',s.address,'sampledAt',s.sampled_at,'sharedAt',s.shared_at,'expiresAt',s.expires_at) end
$$;
revoke all on function wow_location.sample(wow_location.shares,timestamptz) from public,anon,authenticated;

create or replace function public.wow_location_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  ctx jsonb; wid uuid; page_offset integer; rows jsonb; row_count integer; cutoff timestamptz;
  current_share wow_location.shares; gen bigint; req uuid; sample_time timestamptz;
  lat double precision; lon double precision; radius double precision; supplied_address jsonb;
begin
  if p_action='platform.locations.list' then
    perform public.wow_platform_require(p_user,p_session);
    wid=(p_data->>'workspaceId')::uuid;
    if wid is null then raise exception 'INVALID_REQUEST';end if;
    if not exists(select 1 from public.wow_workspaces where id=wid) then raise exception 'COMPANY_NOT_FOUND';end if;
  else
    ctx=public.wow_actor(p_user,p_session,null,false,false);
    wid=(ctx->>'workspaceId')::uuid;
    if not exists(select 1 from public.wow_accounts where id=p_user and workspace_id=wid and deleted_at is null) then raise exception 'ACCOUNT_UNAVAILABLE';end if;
    if p_action='location.list' and ctx->'account'->>'role' is distinct from 'owner' then raise exception 'ACCESS_DENIED';end if;
  end if;
  if p_action in ('location.list','platform.locations.list') then
    page_offset=coalesce((p_data->>'offset')::integer,0);
    if page_offset<0 or page_offset>2147483600 then raise exception 'INVALID_REQUEST';end if;
    cutoff=clock_timestamp();
    with visible as materialized (
      select s.account_id,s.shared_at,wow_location.sample(s,cutoff) ||
        jsonb_build_object('accountId',a.id,'name',a.name,'username',a.username) as item
      from wow_location.shares s join public.wow_accounts a on a.id=s.account_id and a.workspace_id=s.workspace_id
      join public.wow_workspaces w on w.id=s.workspace_id join auth.users u on u.id=a.id
      where s.workspace_id=wid and s.expires_at>cutoff and w.status='active'
        and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>cutoff)
        and u.deleted_at is null and (u.banned_until is null or u.banned_until<=cutoff) and not coalesce(u.is_anonymous,false)
    ), page as (select * from visible order by shared_at desc,account_id limit 40 offset page_offset)
    select (select count(*) from visible),coalesce(jsonb_agg(item order by shared_at desc,account_id),'[]'::jsonb)
      into row_count,rows from page;
    return jsonb_build_object('workspaceId',wid,'offset',page_offset,'total',row_count,'items',rows,'serverCheckedAt',cutoff);
  end if;
  if p_action not in ('location.mine','location.share','location.revoke') or p_action is null then raise exception 'INVALID_REQUEST';end if;
  if p_action='location.mine' then
    select * into current_share from wow_location.shares where workspace_id=wid and account_id=p_user;
    cutoff=clock_timestamp();
    return jsonb_build_object('generation',coalesce(current_share.generation,0),'location',wow_location.sample(current_share,cutoff),'serverCheckedAt',cutoff);
  end if;
  if jsonb_typeof(p_data->'generation') is distinct from 'number' or p_data->>'generation' !~ '^[0-9]{1,16}$' then raise exception 'INVALID_REQUEST';end if;
  gen=(p_data->>'generation')::bigint;
  insert into wow_location.shares(workspace_id,account_id) values(wid,p_user) on conflict do nothing;
  select * into strict current_share from wow_location.shares where workspace_id=wid and account_id=p_user for update;
  cutoff=clock_timestamp();
  if p_action='location.revoke' then
    if gen>current_share.generation then raise exception 'CONFLICT';end if;
    if gen=current_share.generation then
      -- Advancing even an empty row cancels shares already in flight on another device.
      update wow_location.shares set generation=generation+1,revoked_at=cutoff,request_id=null,latitude=null,longitude=null,accuracy=null,address=null,expires_at=null
        where workspace_id=wid and account_id=p_user returning * into current_share;
    end if;
  else
    if gen<>current_share.generation then raise exception 'CONFLICT';end if;
    if jsonb_typeof(p_data->'latitude') is distinct from 'number' or jsonb_typeof(p_data->'longitude') is distinct from 'number'
      or jsonb_typeof(p_data->'accuracy') is distinct from 'number' or jsonb_typeof(p_data->'sampledAt') is distinct from 'string'
      or p_data->>'sampledAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$'
      or jsonb_typeof(p_data->'requestId') is distinct from 'string' then raise exception 'INVALID_REQUEST';end if;
    begin
      req=(p_data->>'requestId')::uuid;lat=(p_data->>'latitude')::double precision;lon=(p_data->>'longitude')::double precision;
      radius=(p_data->>'accuracy')::double precision;sample_time=(p_data->>'sampledAt')::timestamptz;
    exception when data_exception then raise exception 'INVALID_REQUEST';end;
    if lat not between -90 and 90 or lon not between -180 and 180 or radius not between 0 and 40100000 then raise exception 'INVALID_REQUEST';end if;
    supplied_address=coalesce(p_data->'address','{}'::jsonb);
    if jsonb_typeof(supplied_address) is distinct from 'object' then raise exception 'INVALID_REQUEST';end if;
    if exists(select 1 from jsonb_each(supplied_address) e where
      e.key not in ('country','region','city','district','street','postalCode','details') or jsonb_typeof(e.value)<>'string'
      or length(e.value#>>'{}')>case e.key when 'street' then 200 when 'postalCode' then 32 when 'details' then 300 else 120 end
      or e.value#>>'{}' ~ '[[:cntrl:]]' or e.value#>>'{}' ~ U&'[\202A-\202E\2066-\2069]') then raise exception 'INVALID_REQUEST';end if;
    if current_share.request_id=req then
      if (lat,lon,radius,sample_time,supplied_address) is distinct from
        (current_share.latitude,current_share.longitude,current_share.accuracy,current_share.sampled_at,current_share.address) then raise exception 'IDEMPOTENCY_MISMATCH';end if;
    else
      if sample_time<cutoff-interval '5 minutes' or sample_time>cutoff then raise exception 'INVALID_SAMPLE_TIME';end if;
      if sample_time<=current_share.sampled_at or sample_time<=current_share.revoked_at or exists(select 1 from wow_location.receipts where workspace_id=wid and account_id=p_user and request_id=req)
        then raise exception 'CONFLICT';end if;
      if current_share.shared_at>cutoff-interval '10 seconds' then
        raise exception using message='RATE_LIMITED',detail=jsonb_build_object('retryAfter',ceil(extract(epoch from current_share.shared_at+interval '10 seconds'-cutoff)))::text;
      end if;
      insert into wow_location.receipts values(wid,p_user,req,cutoff+interval '24 hours');
      update wow_location.shares set request_id=req,latitude=lat,longitude=lon,accuracy=radius,sampled_at=sample_time,address=supplied_address,
        shared_at=cutoff,expires_at=cutoff+interval '24 hours' where workspace_id=wid and account_id=p_user returning * into current_share;
    end if;
  end if;
  return jsonb_build_object('generation',current_share.generation,'location',wow_location.sample(current_share,cutoff),'serverCheckedAt',clock_timestamp());
end $$;
revoke all on function public.wow_location_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_location_service(uuid,uuid,text,jsonb) to service_role;

create or replace function wow_location.prune()
returns void language plpgsql security definer set search_path='' as $$
begin
  update wow_location.shares set request_id=null,latitude=null,longitude=null,accuracy=null,address=null,expires_at=null,sampled_at=null,shared_at=null
    where expires_at<=clock_timestamp() or (expires_at is null and shared_at<=clock_timestamp()-interval '24 hours');
  delete from wow_location.receipts where expires_at<=clock_timestamp();
end $$;
revoke all on function wow_location.prune() from public,anon,authenticated;
do $$ begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('wow-location-expiry','*/5 * * * *','select wow_location.prune()');
  end if;
end $$;
commit;
