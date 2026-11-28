-- Company-specific authored label settings. No browser grants or unauthenticated translation actions.
begin;
create schema if not exists wow_labels;
revoke all on schema wow_labels from public,anon,authenticated;

create table if not exists wow_labels.settings (
  workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  config jsonb not null default '{"domain":"general","customDomainName":"","onlineEnabled":false,"glossary":[],"protectedTerms":[]}',
  check (jsonb_typeof(config)='object' and octet_length(config::text)<=65536)
);
create table if not exists wow_labels.requests (
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  actor uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null, session_id uuid not null, request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
  revision bigint not null, scope text not null check(scope in ('company','platform')),
  state text not null check(state in ('local','pending','done','failed')),
  started_at timestamptz not null default clock_timestamp(), lease uuid not null default gen_random_uuid(),
  sealed text check(length(sealed)<=24000), expires_at timestamptz, error_code text,
  primary key(workspace_id,actor,request_id)
);
create index if not exists label_usage_workspace on wow_labels.requests(workspace_id,started_at);
create index if not exists label_usage_actor on wow_labels.requests(actor,started_at);
create index if not exists label_expiry on wow_labels.requests(expires_at) where sealed is not null;
alter table wow_labels.settings enable row level security;
alter table wow_labels.requests enable row level security;
revoke all on table wow_labels.settings,wow_labels.requests from public,anon,authenticated;

create or replace function public.wow_label_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  is_platform boolean:=left(p_action,9)='platform.';
  op text:=case when is_platform then substr(p_action,10) else p_action end;
  ctx jsonb; wid uuid; cfg wow_labels.settings; existing wow_labels.requests;
  desired jsonb; rid uuid; fingerprint text; rev bigint; charge boolean; moment timestamptz; day_start timestamptz;
  origin_scope text:=case when is_platform then 'platform' else 'company' end;
begin
  if op not in ('status','configure','reserve','settle','release') then raise exception 'INVALID_REQUEST'; end if;
  if is_platform then
    perform public.wow_platform_require(p_user,p_session);
    wid=(p_data->>'workspaceId')::uuid;
    if not exists(select 1 from public.wow_workspaces w where w.id=wid and w.status='active' for share) then raise exception 'COMPANY_NOT_FOUND'; end if;
  else
    if p_data ? 'workspaceId' then raise exception 'INVALID_REQUEST'; end if;
    ctx=public.wow_actor(p_user,p_session,null,false,false);
    wid=(ctx->>'workspaceId')::uuid;
    if not exists(select 1 from public.wow_accounts a where a.id=p_user and a.workspace_id=wid and a.deleted_at is null)
      or not coalesce(wow_fin.can(ctx,'settings.edit'),false) then raise exception 'ACCESS_DENIED'; end if;
  end if;
  if op='status' then
    select * into cfg from wow_labels.settings where workspace_id=wid;
    return jsonb_build_object('workspaceId',wid,'revision',coalesce(cfg.revision,0),'config',coalesce(cfg.config,
      '{"domain":"general","customDomainName":"","onlineEnabled":false,"glossary":[],"protectedTerms":[]}'::jsonb));
  end if;

  insert into wow_labels.settings(workspace_id) values(wid) on conflict do nothing;
  select * into strict cfg from wow_labels.settings where workspace_id=wid for update;
  rev=(p_data->>'revision')::bigint;
  if rev is distinct from cfg.revision then raise exception 'CONFLICT'; end if;
  if op='configure' then
    desired=p_data->'config';
    if jsonb_typeof(desired) is distinct from 'object' or octet_length(desired::text)>65536
      or (desired-'domain'-'customDomainName'-'onlineEnabled'-'glossary'-'protectedTerms') <> '{}'::jsonb
      or not (desired ?& array['domain','customDomainName','onlineEnabled','glossary','protectedTerms'])
      or (desired->>'domain') not in ('general','furniture-hardware','sofa-manufacturing','kitchens','furniture-retail','bedroom-manufacturing','custom')
      or jsonb_typeof(desired->'domain') is distinct from 'string'
      or jsonb_typeof(desired->'onlineEnabled') is distinct from 'boolean'
      or jsonb_typeof(desired->'customDomainName') is distinct from 'string' or length(desired->>'customDomainName')>80
      or jsonb_typeof(desired->'glossary') is distinct from 'array' or jsonb_typeof(desired->'protectedTerms') is distinct from 'array' then
      raise exception 'INVALID_REQUEST';
    end if;
    if jsonb_array_length(desired->'glossary')>32 or jsonb_array_length(desired->'protectedTerms')>32 then raise exception 'INVALID_REQUEST'; end if;
    if desired is distinct from cfg.config then
      update wow_labels.settings set config=desired,revision=revision+1 where workspace_id=wid returning * into cfg;
      -- A policy change invalidates old encrypted answers immediately. The charge tombstone stays.
      update wow_labels.requests set sealed=null where workspace_id=wid and sealed is not null;
    end if;
    return jsonb_build_object('workspaceId',wid,'revision',cfg.revision,'config',cfg.config);
  end if;

  rid=(p_data->>'requestId')::uuid; fingerprint=p_data->>'requestHash';
  if rid is null or fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_REQUEST'; end if;
  select * into existing from wow_labels.requests where workspace_id=wid and actor=p_user and request_id=rid for update;
  if existing.request_id is not null and (existing.request_hash,existing.session_id,existing.revision,existing.scope)
     is distinct from (fingerprint,p_session,rev,origin_scope) then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
  moment=clock_timestamp();

  if op='reserve' and existing.request_id is null then
    if jsonb_typeof(p_data->'charge') is distinct from 'boolean' then raise exception 'INVALID_REQUEST';end if;
    charge=(p_data->>'charge')::boolean;
    -- Actor locks also serialize a founder operating on more than one tenant. Workspace changes use the row lock above.
    perform pg_advisory_xact_lock(hashtextextended('wow-label-actor/'||p_user::text,0));
    moment=clock_timestamp();
    day_start=date_trunc('day',moment at time zone 'UTC') at time zone 'UTC';
    if charge and (cfg.config->>'onlineEnabled')::boolean is not true then raise exception 'CONFLICT';end if;
    if charge and (exists (select 1 from wow_labels.requests where actor=p_user and state<>'local' and started_at>moment-interval '2 seconds') or
       (select count(*) from wow_labels.requests where actor=p_user and state<>'local' and started_at>=day_start)>=10 or
       (select count(*) from wow_labels.requests where workspace_id=wid and state<>'local' and started_at>=day_start)>=20) then
      raise exception 'RATE_LIMITED';
    end if;
    -- Deterministic lookups have no provider charge; bound retry tombstones separately.
    if not charge and (select count(*) from wow_labels.requests where actor=p_user and state='local' and started_at>=day_start)>=240
      then raise exception 'RATE_LIMITED';end if;
    insert into wow_labels.requests(workspace_id,actor,request_id,session_id,request_hash,revision,scope,state)
      values(wid,p_user,rid,p_session,fingerprint,rev,origin_scope,case when charge then 'pending' else 'local' end) returning * into existing;
    return jsonb_build_object('state',case when charge then 'reserved' else 'local' end,'lease',existing.lease);
  end if;
  if existing.request_id is null then raise exception 'INVALID_REQUEST';end if;
  if op='settle' then
    if existing.state<>'pending' or (p_data->>'lease')::uuid is distinct from existing.lease then raise exception 'CONFLICT';end if;
    if p_data ? 'errorCode' then
      if p_data->>'errorCode' not in ('AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_TIMEOUT','AI_PROVIDER_OUTPUT','AI_PROVIDER_REFUSAL','AI_RESULT_UNAVAILABLE')
        or p_data->>'errorCode' is null then raise exception 'INVALID_REQUEST';end if;
      update wow_labels.requests set state='failed',error_code=p_data->>'errorCode' where workspace_id=wid and actor=p_user and request_id=rid;
    else
      if jsonb_typeof(p_data->'sealed') is distinct from 'string' or length(p_data->>'sealed') not between 40 and 24000
        then raise exception 'INVALID_REQUEST';end if;
      update wow_labels.requests set state='done',sealed=p_data->>'sealed',expires_at=moment+interval '15 minutes'
        where workspace_id=wid and actor=p_user and request_id=rid;
    end if;
    return jsonb_build_object('recorded',true);
  end if;
  if existing.state='local' then return jsonb_build_object('state','local');end if;
  if existing.state='failed' then return jsonb_build_object('state','failed','errorCode',existing.error_code);end if;
  if existing.state='pending' then
    if existing.started_at<moment-interval '1 minute' then raise exception 'AI_RECEIPT_EXPIRED';end if;
    raise exception 'AI_IN_PROGRESS';
  end if;
  if existing.sealed is null or existing.expires_at<=moment then raise exception 'AI_RECEIPT_EXPIRED';end if;
  return jsonb_build_object('state','cached','sealed',existing.sealed);
end $$;
revoke all on function public.wow_label_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_label_service(uuid,uuid,text,jsonb) to service_role;

create or replace function wow_labels.prune() returns void language plpgsql security definer set search_path='' as $$
begin
  update wow_labels.requests set sealed=null where sealed is not null and expires_at<=clock_timestamp();
  delete from wow_labels.requests where state='local' and started_at<clock_timestamp()-interval '2 days';
end $$;
revoke all on function wow_labels.prune() from public,anon,authenticated;
do $$ begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('wow-label-answer-expiry','*/5 * * * *','select wow_labels.prune()');
  end if;
end $$;
commit;
