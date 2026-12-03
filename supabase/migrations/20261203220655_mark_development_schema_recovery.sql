do $mark_dev_guard$
begin
  if exists(select from auth.users) or exists(select from public.wow_accounts)
    or exists(select from public.wow_workspaces) or exists(select from vault.secrets) then
    raise exception 'Expected the isolated empty development database with an empty Vault';
  end if;
end $mark_dev_guard$;

-- Source: wow-schema.sql
-- WOW backend v1. Project-agnostic additive migration; existing apps are untouched.
-- Apply through an authorized management connection. Never ship service_role
-- credentials or setup token hashes to the app. The Edge function is the API.


create table if not exists public.wow_workspaces (
  id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 1 and 100),
  status text not null default 'active' check (status in ('active','suspended')),
  control_revision bigint not null default 1 check (control_revision > 0),
  data_revision bigint not null default 0 check (data_revision >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.wow_setup_claims (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  workspace_id uuid not null references public.wow_workspaces(id), expires_at timestamptz not null,
  used_at timestamptz, used_by uuid, created_at timestamptz not null default now(),
  check ((used_at is null) = (used_by is null))
);
create table if not exists public.wow_permission_catalog (
  permission text primary key, owner_only boolean not null default false
);
insert into public.wow_permission_catalog(permission,owner_only)
select section || '.' || action, section in ('settings','accounts','data','server') from (values
 ('customers',array['view','edit','delete']),
 ('products',array['view','edit','delete','print']),
 ('invoices',array['view','edit','delete','print','export']),
 ('manufacturing',array['view','edit','print']),
 ('tasks',array['view','edit','delete']),
 ('labels',array['view','print']),
 ('materials',array['view','edit']),
 ('costs',array['view','edit']),
 ('purchasing',array['view','edit','print','export']),
 ('payments',array['view','edit','delete','print','export']),
 ('reports',array['view']),
 ('archives',array['view','edit']),
 ('history',array['view','edit']),
 ('search',array['view']),
 ('review',array['view']),
 ('gallery',array['view','edit','delete','print','export']),
 ('orders',array['view','edit','delete','print','export']),
 ('myorders',array['view','edit','print','export']),
 ('chat',array['view','edit','delete']),
 ('communications',array['view','edit','delete','export']),
 ('files',array['view','edit','delete','export']),
 ('finance',array['view','edit','delete','print','export']),
 ('payroll',array['view','edit','delete','print','export']),
 ('metals',array['view','edit','delete','print','export']),
 ('assistant',array['view']),
 ('server',array['view','edit']),
 ('settings',array['view','edit']),
 ('accounts',array['view','edit','delete']),
 ('data',array['view','edit','delete','export'])
) as sections(section,actions) cross join lateral unnest(actions) as action
on conflict (permission) do update set owner_only=excluded.owner_only;

create table if not exists public.wow_accounts (
  id uuid primary key references auth.users(id) on delete restrict,
  workspace_id uuid not null references public.wow_workspaces(id),
  login_email text not null unique, username text not null check (length(username) between 3 and 64 and username=lower(btrim(username))),
  name text not null check (length(name) between 1 and 100),
  role text not null,
  permissions text[] not null default '{}',
  department text not null default '' check (length(department)<=80), note text not null default '' check(length(note)<=1000),
  status text not null default 'active' check (status in ('active','suspended','revoked','deleted')),
  session_version bigint not null default 1 check(session_version>0),
  expires_at timestamptz, deleted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(workspace_id,username), check (role<>'owner' or expires_at is null)
);
-- Existing installations have the original inline role check. Validate its replacement
-- before retiring it so all prior memberships remain valid during the upgrade.
do $$
begin
  if not exists(select from pg_constraint where conrelid='public.wow_accounts'::regclass and conname='wow_accounts_supported_role') then
    alter table public.wow_accounts add constraint wow_accounts_supported_role
      check (role in ('owner','manager','sales','carpentry','assembly','warehouse','customer','custom'));
  end if;
end $$;
alter table public.wow_accounts drop constraint if exists wow_accounts_role_check;
create index if not exists wow_accounts_workspace_status_idx on public.wow_accounts(workspace_id,status,role);
create table if not exists public.wow_sessions (
  session_id uuid primary key, account_id uuid not null references public.wow_accounts(id),
  session_version bigint not null check(session_version>0), started_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(), closed_at timestamptz
);
create index if not exists wow_sessions_account_idx on public.wow_sessions(account_id) where closed_at is null;
create table if not exists public.wow_login_limits (
  workspace_id uuid not null references public.wow_workspaces(id), bucket text not null,
  account_id uuid references public.wow_accounts(id), attempts integer not null default 0,
  window_start timestamptz not null default now(), last_attempt_id uuid not null default gen_random_uuid(),
  primary key(workspace_id,bucket), unique(last_attempt_id)
);
create sequence if not exists public.wow_change_sequence as bigint;
create table if not exists public.wow_records (
  workspace_id uuid not null references public.wow_workspaces(id),
  store text not null check(store in ('companies','products','invoices','payments','settings','media')),
  record_id jsonb not null check(jsonb_typeof(record_id) in ('string','number')),
  payload jsonb, revision bigint not null check(revision>0),
  change_id bigint not null default nextval('public.wow_change_sequence'), deleted_at timestamptz,
  updated_at timestamptz not null default now(), updated_by uuid not null references public.wow_accounts(id),
  primary key(workspace_id,store,record_id),
  check ((deleted_at is not null and payload is null) or (deleted_at is null and jsonb_typeof(payload)='object' and payload->'id'=record_id)),
  check (payload is null or octet_length(payload::text)<=1572864)
);
create index if not exists wow_records_changes_idx on public.wow_records(workspace_id,change_id);
create index if not exists wow_records_product_key_idx on public.wow_records(workspace_id,(record_id#>>'{}')) where store='products';
create unique index if not exists wow_records_media_key_idx on public.wow_records(workspace_id,(record_id#>>'{}')) where store='media';
create unique index if not exists wow_records_invoice_number_idx on public.wow_records(workspace_id,lower(btrim(payload->>'invNo')))
where store='invoices' and deleted_at is null and coalesce(btrim(payload->>'invNo'),'')<>'';
create table if not exists public.wow_batches (
  workspace_id uuid not null references public.wow_workspaces(id), account_id uuid not null references public.wow_accounts(id),
  batch_id text not null check(length(batch_id) between 8 and 120), device_id text not null check(length(device_id) between 1 and 120),
  request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'), session_version bigint not null,
  response jsonb not null, created_at timestamptz not null default now(),
  primary key(workspace_id,account_id,batch_id)
);
create table if not exists public.wow_media_uploads (
  workspace_id uuid not null references public.wow_workspaces(id), account_id uuid not null references public.wow_accounts(id),
  record_id jsonb not null, storage_path text primary key,
  content_type text not null, size bigint not null check(size between 1 and 8388608),
  ready boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists wow_media_uploads_account_idx on public.wow_media_uploads(account_id,created_at);
create table if not exists public.wow_media_links (
  workspace_id uuid not null references public.wow_workspaces(id), media_key text not null,
  store text not null, record_id jsonb not null,
  primary key(workspace_id,media_key,store,record_id),
  foreign key(workspace_id,store,record_id) references public.wow_records(workspace_id,store,record_id) on delete cascade
);
create index if not exists wow_media_links_record_idx on public.wow_media_links(workspace_id,store,record_id);
create table if not exists public.wow_audit (
  id bigint generated always as identity primary key, workspace_id uuid not null references public.wow_workspaces(id),
  actor_id uuid references public.wow_accounts(id), target_id text, target_type text not null default 'account',
  action text not null, source text not null default 'server' check(source in ('server','client')),
  reason text not null default '', details jsonb not null default '{}', created_at timestamptz not null default now()
);
create index if not exists wow_audit_workspace_idx on public.wow_audit(workspace_id,id desc);

create or replace function public.wow_profile(a public.wow_accounts) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',a.id,'name',a.name,'username',a.username,'role',a.role,'permissions',to_jsonb(a.permissions),
 'department',a.department,'note',a.note,'status',a.status,'sessionVersion',a.session_version,
 'expiresAt',a.expires_at,'deletedAt',a.deleted_at,'createdAt',a.created_at,'updatedAt',a.updated_at)
$$;
create or replace function public.wow_record(r public.wow_records) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('store',r.store,'id',r.record_id,'revision',r.revision,'deleted',r.deleted_at is not null,'value',r.payload)
$$;

create or replace function public.wow_guard_account() returns trigger language plpgsql security definer set search_path='' as $$
declare p text;
begin
  if tg_op='UPDATE' then
    if new.id<>old.id or new.workspace_id<>old.workspace_id or new.login_email<>old.login_email then
      raise exception using message='IDENTITY_MOVE_DENIED',errcode='P0001';
    end if;
    if new.session_version<old.session_version then raise exception using message='INVALID_SESSION_VERSION',errcode='P0001'; end if;
    -- Dashboard edits must revoke prepared writes just as app edits do.
    if new.role is distinct from old.role or new.permissions is distinct from old.permissions or
       new.status is distinct from old.status or new.expires_at is distinct from old.expires_at then
      new.session_version=greatest(new.session_version,old.session_version+1);
    end if;
    new.updated_at=now();
  end if;
  if tg_op<>'DELETE' then
    if new.role='customer' and not (new.permissions <@ array[
      'gallery.view','gallery.export','myorders.view','myorders.edit','myorders.print','myorders.export',
      'chat.view','chat.edit','chat.delete','files.view','files.edit','files.delete','files.export'
    ]) then raise exception using message='INVALID_PERMISSIONS',errcode='P0001'; end if;
    foreach p in array new.permissions loop
      if not exists(select 1 from public.wow_permission_catalog k where k.permission=p and (new.role='owner' or not k.owner_only)) or
        (new.role<>'owner' and not (split_part(p,'.',1)||'.view'=any(new.permissions))) then
        raise exception using message='INVALID_PERMISSIONS',errcode='P0001';
      end if;
    end loop;
  end if;
  if tg_op in ('UPDATE','DELETE') and old.role='owner' and old.status='active' then
    perform 1 from public.wow_workspaces w where w.id=old.workspace_id for update;
    if (tg_op='DELETE' or new.role<>'owner' or new.status<>'active' or new.workspace_id<>old.workspace_id) and
      not exists(select 1 from public.wow_accounts a where a.workspace_id=old.workspace_id and a.id<>old.id and a.role='owner' and a.status='active') then
      raise exception using message='LAST_OWNER',errcode='P0001';
    end if;
  end if;
  update public.wow_workspaces set control_revision=control_revision+1
    where id=case when tg_op='DELETE' then old.workspace_id else new.workspace_id end;
  return case when tg_op='DELETE' then old else new end;
end $$;
drop trigger if exists wow_accounts_guard on public.wow_accounts;
create trigger wow_accounts_guard before insert or update or delete on public.wow_accounts for each row execute function public.wow_guard_account();

-- Shared transaction authorization. The session id is taken from a token that
-- Edge verified with Auth getUser, never from the incoming JSON body.
create or replace function public.wow_actor(p_user uuid,p_session uuid,p_version bigint default null,p_touch boolean default false,p_lock boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.wow_accounts; s public.wow_sessions; w public.wow_workspaces;
begin
  if not exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id
    where x.id=p_session and x.user_id=p_user and (x.not_after is null or x.not_after>now())
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)) then
    raise exception using message='AUTH_REQUIRED',errcode='P0001';
  end if;
  select * into a from public.wow_accounts where id=p_user;
  if a.id is null then raise exception using message='ACCOUNT_UNAVAILABLE',errcode='P0001'; end if;
  if p_lock then select * into w from public.wow_workspaces where id=a.workspace_id for update;
  else select * into w from public.wow_workspaces where id=a.workspace_id for share; end if;
  select * into a from public.wow_accounts where id=p_user for share;
  if w.status<>'active' or a.status<>'active' or (a.expires_at is not null and a.expires_at<=now()) then
    raise exception using message='ACCOUNT_UNAVAILABLE',errcode='P0001';
  end if;
  select * into s from public.wow_sessions where session_id=p_session and account_id=p_user for update;
  if s.session_id is null or s.closed_at is not null or s.session_version<>a.session_version or
    (p_version is not null and p_version<>a.session_version) then raise exception using message='SESSION_REVOKED',errcode='P0001'; end if;
  if a.role<>'owner' and (s.started_at<=now()-interval '8 hours' or s.last_active_at<=now()-interval '30 minutes') then
    raise exception using message='SESSION_EXPIRED',errcode='P0001';
  end if;
  if p_touch then update public.wow_sessions set last_active_at=now() where session_id=p_session; end if;
  return jsonb_build_object('workspaceId',w.id,'account',public.wow_profile(a),'revision',w.control_revision,'dataRevision',w.data_revision);
end $$;

create or replace function public.wow_identity(p_user uuid,p_context jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare accounts jsonb; audit jsonb; wid uuid=(p_context->>'workspaceId')::uuid; is_owner boolean=p_context->'account'->>'role'='owner';
begin
  select coalesce(jsonb_agg(public.wow_profile(a) order by a.created_at,a.id),'[]') into accounts
  from public.wow_accounts a where a.workspace_id=wid and (is_owner or a.id=p_user);
  select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'actorId',e.actor_id,'targetId',e.target_id,'targetType',e.target_type,
    'action',e.action,'source',e.source,'at',e.created_at,'outcome','success','reason',e.reason) order by e.id desc),'[]') into audit
  from (select * from public.wow_audit x where x.workspace_id=wid and (is_owner or x.actor_id=p_user or x.target_type='account' and x.target_id=p_user::text) order by x.id desc limit 200) e;
  return jsonb_build_object('workspaceId',wid,'identity',jsonb_build_object('configured',true,'revision',p_context->'revision',
    'currentAccount',p_context->'account','accounts',accounts,'audit',audit));
end $$;

create or replace function public.wow_service(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  uid uuid; sid uuid; wid uuid; context jsonb; profile jsonb; a public.wow_accounts; target public.wow_accounts;
  w public.wow_workspaces; setup public.wow_setup_claims; session_row public.wow_sessions; lim public.wow_login_limits;
  batch public.wow_batches; row_record public.wow_records; item jsonb; result jsonb; changes jsonb='[]'; records jsonb='[]'; products jsonb='[]'; uploads jsonb='[]';
  conflicts jsonb='[]'; refs jsonb='[]'; related_invoices jsonb='[]'; old_revision bigint; new_change bigint; head bigint; cursor_value bigint;
  epoch bigint; expected bigint; target_uid uuid; lock_workspace boolean; touch_session boolean; limit_count integer;
  row_count integer=0; total_size bigint=0; more boolean=false; bucket_key text; media_key text; key_text text; reference_cursor jsonb; finance_before jsonb;
begin
  if jsonb_typeof(p_data)<>'object' then raise exception using message='INVALID_REQUEST',errcode='P0001'; end if;
  if p_action in ('push.config','push.subscribe','push.unsubscribe','push.test') then return public.wow_push_api(p_action,p_data); end if;
  -- Enrollment is management-issued, workspace-scoped, expiring, and single use.
  if p_action in ('setup.inspect','setup.claim') then
    select * into setup from public.wow_setup_claims where token_hash=p_data->>'claimHash' for update;
    if setup.token_hash is null or setup.used_at is not null or setup.expires_at<=now() then raise exception using message='SETUP_PROOF_INVALID',errcode='P0001'; end if;
    select * into w from public.wow_workspaces where id=setup.workspace_id for update;
    if w.status<>'active' or exists(select 1 from public.wow_accounts where workspace_id=w.id) then raise exception using message='ALREADY_CONFIGURED',errcode='P0001'; end if;
    if p_action='setup.inspect' then return jsonb_build_object('workspaceId',w.id); end if;
    uid=(p_data->>'userId')::uuid; profile=p_data->'profile';
    if profile->>'role'<>'owner' or (p_data->>'workspaceId')::uuid<>w.id or not exists(select 1 from auth.users where id=uid and email=p_data->>'email' and not is_anonymous) then
      raise exception using message='SETUP_PROOF_INVALID',errcode='P0001';
    end if;
    insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions)
      values(uid,w.id,p_data->>'email',profile->>'username',profile->>'name','owner',array(select jsonb_array_elements_text(profile->'permissions')));
    update public.wow_setup_claims set used_at=now(),used_by=uid where token_hash=setup.token_hash;
    insert into public.wow_audit(workspace_id,actor_id,target_id,action) values(w.id,uid,uid::text,'owner_enrolled');
    return jsonb_build_object('workspaceId',w.id);
  end if;
  if p_action='auth.resolve' then
    if nullif(p_data->>'workspaceId','') is null then
      select count(*),(array_agg(id))[1] into row_count,wid from public.wow_workspaces where status='active';
      if row_count<>1 then raise exception using message='WORKSPACE_REQUIRED',errcode='P0001'; end if;
    else wid=(p_data->>'workspaceId')::uuid; end if;
    if not exists(select 1 from public.wow_workspaces where id=wid and status='active') then raise exception using message='AUTH_REQUIRED',errcode='P0001'; end if;
    select * into a from public.wow_accounts where workspace_id=wid and username=p_data->>'username';
    bucket_key=coalesce(a.id::text,'*unknown*');
    insert into public.wow_login_limits(workspace_id,bucket,account_id) values(wid,bucket_key,a.id) on conflict do nothing;
    select * into lim from public.wow_login_limits where workspace_id=wid and bucket=bucket_key for update;
    if lim.window_start<=now()-interval '15 minutes' then lim.attempts=0; lim.window_start=now(); end if;
    if lim.attempts>=8 then raise exception using message='RATE_LIMITED',detail='{"retryAfter":900}',errcode='P0001'; end if;
    update public.wow_login_limits set attempts=lim.attempts+1,window_start=lim.window_start,last_attempt_id=gen_random_uuid()
      where workspace_id=wid and bucket=bucket_key returning * into lim;
    return jsonb_build_object('email',case when a.status='active' and (a.expires_at is null or a.expires_at>now()) then a.login_email end,
      'userId',a.id,'attemptId',lim.last_attempt_id);
  end if;
  if p_action='auth.failed' then return '{}'; end if;
  if p_action='auth.succeeded' then
    update public.wow_login_limits set attempts=0,window_start=now() where last_attempt_id=(p_data->>'attemptId')::uuid and account_id=(p_data->>'userId')::uuid;
    return '{}';
  end if;
  uid=(p_data->>'userId')::uuid; sid=(p_data->>'sessionId')::uuid;
  if uid is null or sid is null then raise exception using message='AUTH_REQUIRED',errcode='P0001'; end if;
  if p_action='session.close' then
    update public.wow_sessions set closed_at=now() where session_id=sid and account_id=uid;
    update public.wow_push_subscriptions set active=false,updated_at=now() where account_id=uid and session_id=sid;
    return '{}';
  end if;
  if p_action='session.open' then
    if not exists(select 1 from auth.sessions x where x.id=sid and x.user_id=uid and (x.not_after is null or x.not_after>now())) then raise exception using message='AUTH_REQUIRED',errcode='P0001'; end if;
    select * into a from public.wow_accounts where id=uid;
    if a.id is null or a.status<>'active' or (a.expires_at is not null and a.expires_at<=now()) then raise exception using message='ACCOUNT_UNAVAILABLE',errcode='P0001'; end if;
    insert into public.wow_sessions(session_id,account_id,session_version) values(sid,uid,a.session_version) on conflict do nothing;
  end if;
  lock_workspace=p_action in ('sync.commit','accounts.create','accounts.update','accounts.status','accounts.restore','accounts.passwordBegin','accounts.revokeSessions');
  touch_session=p_action in ('session.touch','sync.commit','accounts.create','accounts.update','accounts.status','accounts.restore','accounts.passwordBegin','accounts.revokeSessions','media.stage','activity.record');
  context=public.wow_actor(uid,sid,(p_data->>'expectedSessionVersion')::bigint,touch_session,lock_workspace);
  wid=(context->>'workspaceId')::uuid; epoch=(context->'account'->>'sessionVersion')::bigint;
  if p_action in ('session.open','session.snapshot','session.touch') then return public.wow_identity(uid,context); end if;
  if p_action='account.credentials' then
    select * into a from public.wow_accounts where id=uid;return jsonb_build_object('email',a.login_email);
  end if;
  if p_action in ('sync.prepare','sync.commit') then
    if coalesce(p_data->>'origin','live') not in ('live','bootstrap','restore') then raise exception using message='INVALID_SYNC_ORIGIN',errcode='P0001'; end if;
    if coalesce(p_data->>'origin','live')<>'live' and context->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
    select * into batch from public.wow_batches where workspace_id=wid and account_id=uid and batch_id=p_data->>'batchId';
    if batch.batch_id is not null then
      if batch.request_hash<>p_data->>'requestHash' then raise exception using message='IDEMPOTENCY_MISMATCH',errcode='P0001'; end if;
      if batch.session_version<>epoch then raise exception using message='BATCH_SESSION_CHANGED',errcode='P0001'; end if;
      return case when p_action='sync.prepare' then jsonb_build_object('replay',batch.response) else batch.response end;
    end if;
  end if;
  if p_action='sync.prepare' then
    if jsonb_array_length(p_data->'keys') not between 1 and 100 then raise exception using message='INVALID_BATCH',errcode='P0001'; end if;
    select coalesce(jsonb_agg(public.wow_record(r)),'[]') into records from public.wow_records r
      where r.workspace_id=wid and exists(select 1 from jsonb_array_elements(p_data->'keys') k where k->>'store'=r.store and k->'id'=r.record_id);
    select coalesce(jsonb_agg(public.wow_record(r)),'[]') into products from public.wow_records r
      where r.workspace_id=wid and r.store='products' and r.record_id#>>'{}' in (select jsonb_array_elements_text(p_data->'productIds'));
    select coalesce(jsonb_agg(jsonb_build_object('id',u.record_id,'storagePath',u.storage_path,'ready',u.ready,'accountId',u.account_id,
      'size',u.size,'contentType',u.content_type,'updatedAt',u.created_at)),'[]') into uploads
      from public.wow_media_uploads u where u.workspace_id=wid and
       (exists(select 1 from jsonb_array_elements(p_data->'keys') k where k->>'store'='media' and k->'id'=u.record_id)
        or (u.account_id=uid and u.record_id#>>'{}' in(select jsonb_array_elements_text(coalesce(p_data->'mediaIds','[]')))));
    select coalesce(jsonb_agg(public.wow_record(q)),'[]') into related_invoices from public.wow_records q where q.workspace_id=wid and q.store='invoices' and q.deleted_at is null and
      (q.record_id in (select jsonb_array_elements(coalesce(p_data->'relatedInvoiceIds','[]'))) or exists
        (select 1 from jsonb_array_elements(records) x where x->>'store'='payments' and x->'value'->'invoiceId'=q.record_id));
    return jsonb_build_object('context',context,'records',records,'products',products,'uploads',uploads,'relatedInvoices',related_invoices);
  end if;
  if p_action='sync.commit' then
    if jsonb_array_length(p_data->'operations') not between 1 and 100 or octet_length((p_data->'operations')::text)>6291456 then raise exception using message='INVALID_BATCH',errcode='P0001'; end if;
    if p_data->>'mediaDataRevision' is not null and (p_data->>'mediaDataRevision')::bigint<>(context->>'dataRevision')::bigint then
      raise exception using message='MEDIA_RECHECK_REQUIRED',errcode='P0001';
    end if;
    for item in select value from jsonb_array_elements(p_data->'operations') loop
      select revision into old_revision from public.wow_records where workspace_id=wid and store=item->>'store' and record_id=item->'id';
      old_revision=coalesce(old_revision,0);
      if old_revision<>(item->>'baseRevision')::bigint then conflicts=conflicts||jsonb_build_array(jsonb_build_object('store',item->>'store','id',item->'id','expectedRevision',item->'baseRevision','actualRevision',old_revision)); end if;
    end loop;
    for item in select value from jsonb_array_elements(coalesce(p_data->'guards','[]')) loop
      select revision into old_revision from public.wow_records where workspace_id=wid and store='products' and record_id=item->'id';
      if coalesce(old_revision,0)<>(item->>'revision')::bigint then conflicts=conflicts||jsonb_build_array(jsonb_build_object('store','products','id',item->'id','expectedRevision',item->'revision','actualRevision',coalesce(old_revision,0))); end if;
    end loop;
    for row_record in select * from public.wow_records q where q.workspace_id=wid and q.store='products' and q.record_id#>>'{}' in
      (select jsonb_array_elements_text(coalesce(p_data->'sourceProductIds','[]'))) and not exists
      (select 1 from jsonb_array_elements(coalesce(p_data->'guards','[]')) g where g->'id'=q.record_id) loop
      conflicts=conflicts||jsonb_build_array(jsonb_build_object('store','products','id',row_record.record_id,'expectedRevision',0,'actualRevision',row_record.revision));
    end loop;
    if jsonb_array_length(conflicts)>0 then raise exception using message='CONFLICT',detail=jsonb_build_object('conflicts',conflicts)::text,errcode='P0001'; end if;
    -- Once the finance module is installed, the original cashbox/payment forms
    -- obey the same authoritative balance invariant as its native posting API.
    -- The workspace lock covers this snapshot, the entire batch and validation.
    if coalesce(p_data->>'origin','live')='live' and to_regprocedure('wow_fin.sync_cash_snapshot(uuid)') is not null and exists(
      select 1 from jsonb_array_elements(p_data->'operations') x where x->>'store' in ('payments','invoices') or
        (x->>'store'='settings' and (x->'id'#>>'{}') like 'cashbox-entry/%')) then
      finance_before=wow_fin.sync_cash_snapshot(wid);
    end if;
    for item in select value from jsonb_array_elements(p_data->'operations') loop
      new_change=nextval('public.wow_change_sequence');
      insert into public.wow_records(workspace_id,store,record_id,payload,revision,change_id,deleted_at,updated_by)
      values(wid,item->>'store',item->'id',case when item->>'kind'='delete' then null else item->'value' end,(item->>'baseRevision')::bigint+1,
        new_change,case when item->>'kind'='delete' then now() end,uid)
      on conflict(workspace_id,store,record_id) do update set payload=excluded.payload,revision=excluded.revision,
        change_id=excluded.change_id,deleted_at=excluded.deleted_at,updated_by=excluded.updated_by,updated_at=now();
      delete from public.wow_media_links where workspace_id=wid and store=item->>'store' and record_id=item->'id';
      if item->>'kind'<>'delete' and item->>'store'<>'media' then
        insert into public.wow_media_links(workspace_id,media_key,store,record_id)
          select distinct wid,jsonb_array_elements_text(coalesce(item->'mediaRefs','[]')),item->>'store',item->'id' on conflict do nothing;
      end if;
    end loop;
    if finance_before is not null then perform wow_fin.sync_cash_validate(wid,finance_before);end if;
    update public.wow_workspaces set data_revision=new_change where id=wid;
    perform public.wow_push_enqueue(wid,uid,coalesce(p_data->'pushEvents','[]'),coalesce(p_data->>'origin','live'));
    result=jsonb_build_object('batchId',p_data->>'batchId','changes',p_data->'projected','commitRevision',new_change);
    insert into public.wow_batches(workspace_id,account_id,batch_id,device_id,request_hash,session_version,response)
      values(wid,uid,p_data->>'batchId',p_data->>'deviceId',p_data->>'requestHash',epoch,result);
    insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details)
      values(wid,uid,'batch',p_data->>'batchId','records_committed',jsonb_build_object('count',jsonb_array_length(p_data->'operations'),'deviceId',p_data->>'deviceId'));
    return result;
  end if;
  if p_action='sync.pull' then
    cursor_value=coalesce((p_data->>'cursor')::bigint,0);head=(context->>'dataRevision')::bigint;limit_count=least(100,greatest(1,(p_data->>'limit')::integer));
    if cursor_value>head then raise exception using message='INVALID_CURSOR',errcode='P0001'; end if;
    for row_record in select * from public.wow_records where workspace_id=wid and change_id>cursor_value and change_id<=head order by change_id limit limit_count+1 loop
      if row_count>=limit_count or (row_count>0 and total_size+octet_length(coalesce(row_record.payload::text,''))>2097152) then more=true;exit;end if;
      records=records||jsonb_build_array(public.wow_record(row_record));cursor_value=row_record.change_id;row_count=row_count+1;total_size=total_size+octet_length(coalesce(row_record.payload::text,''));
    end loop;
    if not more then cursor_value=head; end if;
    return jsonb_build_object('context',context,'records',records,'cursor',cursor_value,'hasMore',more);
  end if;
  if p_action='sync.inspect' then
    if context->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
    if jsonb_array_length(p_data->'records') not between 1 and 100 then raise exception using message='INVALID_BATCH',errcode='P0001'; end if;
    for item in select value from jsonb_array_elements(p_data->'records') loop
      select * into row_record from public.wow_records where workspace_id=wid and store=item->>'store' and record_id=item->'id';
      changes=changes||jsonb_build_array(case when row_record.workspace_id is null then jsonb_build_object('store',item->>'store','id',item->'id','revision',0,'deleted',true) else public.wow_record(row_record) end);
    end loop;
    return jsonb_build_object('changes',changes);
  end if;
  if p_action='media.resolve' then
    if jsonb_array_length(p_data->'ids')>300 then raise exception using message='INVALID_MEDIA',errcode='P0001'; end if;
    for row_record in select * from public.wow_records where workspace_id=wid and store='media' and record_id#>>'{}' in (select jsonb_array_elements_text(p_data->'ids')) loop
      total_size=total_size+octet_length(coalesce(row_record.payload::text,''));
      if total_size>2097152 then raise exception using message='MEDIA_LOOKUP_LIMIT',errcode='P0001';end if;
      records=records||jsonb_build_array(public.wow_record(row_record));
    end loop;
    return jsonb_build_object('records',records);
  end if;
  if p_action='media.references' then
    if jsonb_array_length(p_data->'ids') not between 1 and 300 then raise exception using message='INVALID_MEDIA',errcode='P0001'; end if;
    reference_cursor=p_data->'after';
    for row_record in select q.* from public.wow_records q where q.workspace_id=wid and q.deleted_at is null and
      (reference_cursor is null or reference_cursor='null'::jsonb or (q.store,q.record_id)>(reference_cursor->>'store',reference_cursor->'id')) and
      exists(select 1 from public.wow_media_links l where l.workspace_id=wid and l.store=q.store and l.record_id=q.record_id and l.media_key in(select jsonb_array_elements_text(p_data->'ids')))
      order by q.store,q.record_id limit 51 loop
      if row_count>=50 or row_count>0 and total_size+octet_length(coalesce(row_record.payload::text,''))>2097152 then more=true;exit;end if;
      refs=refs||jsonb_build_array(public.wow_record(row_record));row_count=row_count+1;total_size=total_size+octet_length(coalesce(row_record.payload::text,''));
      reference_cursor=jsonb_build_object('store',row_record.store,'id',row_record.record_id);
    end loop;
    return jsonb_build_object('references',refs,'cursor',reference_cursor,'hasMore',more);
  end if;
  if p_action='media.stage' then
    item=p_data->'record';
    if context->'account'->>'role'<>'owner' and not exists(select 1 from jsonb_array_elements_text(context->'account'->'permissions') p where p in ('customers.edit','products.edit','invoices.edit','tasks.edit','materials.edit','purchasing.edit','settings.edit')) then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
    if item->>'storagePath' not like wid::text||'/%' or (item->>'size')::bigint not between 1 and 8388608 then raise exception using message='INVALID_MEDIA',errcode='P0001'; end if;
    if (select count(*) from public.wow_media_uploads where account_id=uid and created_at>now()-interval '1 hour')>=200 then raise exception using message='RATE_LIMITED',detail='{"retryAfter":3600}',errcode='P0001'; end if;
    insert into public.wow_media_uploads(workspace_id,account_id,record_id,storage_path,content_type,size)
      values(wid,uid,item->'id',item->>'storagePath',item->>'contentType',(item->>'size')::bigint) on conflict(storage_path) do nothing;
    if not exists(select 1 from public.wow_media_uploads where workspace_id=wid and storage_path=item->>'storagePath' and record_id=item->'id' and (account_id=uid or context->'account'->>'role'='owner')) then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
    return (select jsonb_build_object('record',jsonb_build_object('id',u.record_id,'storagePath',u.storage_path,'kind','image',
      'size',u.size,'contentType',u.content_type,'updatedAt',u.created_at)) from public.wow_media_uploads u where u.storage_path=item->>'storagePath' and u.workspace_id=wid);
  end if;
  if p_action='media.ready' then
    update public.wow_media_uploads set ready=true,updated_at=case when not ready then now() else updated_at end where workspace_id=wid and (account_id=uid or context->'account'->>'role'='owner') and storage_path=p_data->>'storagePath';
    if not found then raise exception using message='INVALID_MEDIA',errcode='P0001'; end if;
    return (select jsonb_build_object('record',jsonb_build_object('id',u.record_id,'storagePath',u.storage_path,'kind','image',
      'size',u.size,'contentType',u.content_type,'updatedAt',u.created_at)) from public.wow_media_uploads u where u.storage_path=p_data->>'storagePath' and u.workspace_id=wid);
  end if;
  if p_action='activity.record' then
    item=p_data->'event';
    if (select count(*) from public.wow_audit where workspace_id=wid and actor_id=uid and source='client' and created_at>now()-interval '1 minute')>=120 then raise exception using message='RATE_LIMITED',errcode='P0001'; end if;
    insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action,source)
      values(wid,uid,left(item->>'targetId',180),left(item->>'targetType',40),left(item->>'action',80),'client');
    return public.wow_identity(uid,context);
  end if;
  -- Only this branch changes identity. It holds the workspace write lock and
  -- rechecks the live actor version, so a previously fetched role is insufficient.
  if p_action not in ('accounts.create','accounts.update','accounts.status','accounts.restore','accounts.passwordBegin','accounts.revokeSessions') then raise exception using message='UNKNOWN_ACTION',errcode='P0001'; end if;
  target_uid=(p_data->>'accountId')::uuid;
  if context->'account'->>'role'<>'owner' and not (p_action='accounts.passwordBegin' and target_uid=uid and coalesce((p_data->>'keepCurrent')::boolean,false)) then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
  expected=(p_data->>'expectedRevision')::bigint;
  if expected is not null and expected<>(context->>'revision')::bigint then raise exception using message='IDENTITY_CONFLICT',errcode='P0001'; end if;
  if p_action='accounts.create' then
    profile=p_data->'profile';
    -- Edge uses authUserId for the newly created account; userId always denotes
    -- the verified caller and must never be shadowed by the creation payload.
    target_uid=(p_data->>'authUserId')::uuid;
    if target_uid is null or not exists(select 1 from auth.users where id=target_uid and email=p_data->>'email' and not is_anonymous) then raise exception using message='INVALID_ACCOUNT',errcode='P0001'; end if;
    insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions,department,note,expires_at)
      values(target_uid,wid,p_data->>'email',profile->>'username',profile->>'name',profile->>'role',array(select jsonb_array_elements_text(profile->'permissions')),
      coalesce(profile->>'department',''),coalesce(profile->>'note',''),(profile->>'expiresAt')::timestamptz);
  else
    select * into target from public.wow_accounts where id=target_uid and workspace_id=wid for update;
    if target.id is null then raise exception using message='ACCOUNT_NOT_FOUND',errcode='P0001'; end if;
    if target.status='deleted' and p_action<>'accounts.restore' then raise exception using message='INVALID_STATUS',errcode='P0001'; end if;
    if p_action='accounts.update' then
      profile=p_data->'profile';
      if target_uid=uid and (profile->>'role'<>'owner' or profile->>'expiresAt' is not null) then raise exception using message='SELF_PROTECTION',errcode='P0001'; end if;
      update public.wow_accounts set username=profile->>'username',name=profile->>'name',role=profile->>'role',
        permissions=array(select jsonb_array_elements_text(profile->'permissions')),department=coalesce(profile->>'department',''),note=coalesce(profile->>'note',''),expires_at=(profile->>'expiresAt')::timestamptz,
        session_version=session_version+case when role<>profile->>'role' or to_jsonb(permissions)<>profile->'permissions' or expires_at is distinct from (profile->>'expiresAt')::timestamptz then 1 else 0 end,updated_at=now() where id=target_uid;
    elsif p_action in ('accounts.status','accounts.restore') then
      key_text=case when p_action='accounts.restore' then 'active' else p_data->>'status' end;
      if key_text not in ('active','suspended','revoked','deleted') or key_text is null then raise exception using message='INVALID_STATUS',errcode='P0001'; end if;
      if p_action='accounts.status' and target.status=key_text then return public.wow_identity(uid,context); end if;
      if target_uid=uid and key_text<>'active' then raise exception using message='SELF_PROTECTION',errcode='P0001'; end if;
      update public.wow_accounts set status=key_text,session_version=session_version+1,deleted_at=case when key_text='deleted' then now() end,updated_at=now() where id=target_uid;
    else
      if p_action='accounts.revokeSessions' and target_uid=uid then raise exception using message='SELF_PROTECTION',errcode='P0001'; end if;
      update public.wow_accounts set session_version=session_version+1,updated_at=now() where id=target_uid;
      if p_action='accounts.passwordBegin' and target_uid=uid and coalesce((p_data->>'keepCurrent')::boolean,false) then
        update public.wow_sessions set session_version=(select session_version from public.wow_accounts where id=uid) where session_id=sid;
      end if;
    end if;
  end if;
  insert into public.wow_audit(workspace_id,actor_id,target_id,action,reason) values(wid,uid,target_uid::text,p_action,left(coalesce(p_data->>'reason',''),300));
  if p_action='accounts.passwordBegin' then return '{}'; end if;
  context=public.wow_actor(uid,sid,null,false,false);
  return public.wow_identity(uid,context);
exception
  when unique_violation then
    if sqlerrm like '%wow_records_invoice_number_idx%' then raise exception using message='DUPLICATE_INVOICE_NUMBER',errcode='P0001';
    elsif sqlerrm like '%wow_accounts_workspace_id_username_key%' then raise exception using message='USERNAME_TAKEN',errcode='P0001';
    else raise exception using message='DUPLICATE_RECORD',errcode='P0001'; end if;
end $$;

-- The browser has no direct read/write path to raw rows or service RPCs.
do $$ declare t text; begin
  foreach t in array array['wow_workspaces','wow_setup_claims','wow_permission_catalog','wow_accounts','wow_sessions','wow_login_limits',
    'wow_records','wow_batches','wow_media_uploads','wow_media_links','wow_audit'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated',t);
    execute format('grant all on table public.%I to service_role',t);
  end loop;
end $$;
revoke all on sequence public.wow_change_sequence, public.wow_audit_id_seq from public, anon, authenticated;
grant usage, select on sequence public.wow_change_sequence, public.wow_audit_id_seq to service_role;
revoke all on function public.wow_profile(public.wow_accounts), public.wow_record(public.wow_records), public.wow_guard_account(),
  public.wow_actor(uuid,uuid,bigint,boolean,boolean), public.wow_identity(uuid,jsonb), public.wow_service(text,jsonb) from public, anon, authenticated;
grant execute on function public.wow_service(text,jsonb) to service_role;

create or replace view public.wow_control_accounts with (security_invoker=true) as
select a.workspace_id,w.name as workspace,a.id,a.name,a.username,a.role,a.status,a.permissions,a.department,a.expires_at,a.session_version,
  a.created_at,a.updated_at,(select count(*) from public.wow_sessions s where s.account_id=a.id and s.closed_at is null and s.session_version=a.session_version and
    (a.role='owner' or s.started_at>now()-interval '8 hours' and s.last_active_at>now()-interval '30 minutes')) as active_app_sessions
from public.wow_accounts a join public.wow_workspaces w on w.id=a.workspace_id;
create or replace view public.wow_control_records with (security_invoker=true) as
select workspace_id,store,record_id,revision,change_id,payload,deleted_at,updated_at,updated_by from public.wow_records;
create or replace view public.wow_control_metrics with (security_invoker=true) as
select w.id as workspace_id,w.name,w.status,w.control_revision,w.data_revision,
  (select count(*) from public.wow_accounts a where a.workspace_id=w.id and a.status='active') as active_accounts,
  (select count(*) from public.wow_records r where r.workspace_id=w.id and r.deleted_at is null) as live_records,
  (select count(*) from public.wow_records r where r.workspace_id=w.id and r.deleted_at is not null) as tombstones,
  (select coalesce(sum(octet_length(r.payload::text)),0) from public.wow_records r where r.workspace_id=w.id) as record_bytes,
  (select max(created_at) from public.wow_batches b where b.workspace_id=w.id) as last_sync_at from public.wow_workspaces w;
revoke all on public.wow_control_accounts,public.wow_control_records,public.wow_control_metrics from public,anon,authenticated;
grant select on public.wow_control_accounts,public.wow_control_records,public.wow_control_metrics to service_role;
comment on table public.wow_accounts is 'WOW staff identities and live grants. Use the app to change access; never grant workers owner-only capabilities.';
comment on table public.wow_setup_claims is 'Management-issued one-time owner enrollment. Hash only. Expire unused claims; never paste a raw token here.';
comment on table public.wow_records is 'WOW business records with per-record CAS revision, monotonic pull cursor, and retained deletion tombstones.';
comment on view public.wow_control_metrics is 'WOW-only status and usage. No Masarifi objects are included.';

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('mark-robot-private','mark-robot-private',false,8388608,array['image/png','image/jpeg','image/webp','image/gif','image/avif','image/svg+xml']) on conflict(id) do nothing;
do $$ begin if exists(select 1 from storage.buckets where id='mark-robot-private' and public) then raise exception 'WOW_BUCKET_MUST_BE_PRIVATE'; end if; end $$;
-- Restrictive isolation also defeats a future broad permissive storage policy.
drop policy if exists wow_files_server_only on storage.objects;
create policy wow_files_server_only on storage.objects as restrictive for all to anon,authenticated
  using (bucket_id<>'mark-robot-private') with check (bucket_id<>'mark-robot-private');

-- Owner financial Web Push. Payload rows stay private; endpoint encryption and
-- VAPID signing run in the private Edge worker after the business commit.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net;
create extension if not exists pg_cron with schema pg_catalog;
create table if not exists public.wow_push_control (
  singleton boolean primary key default true check(singleton), enabled boolean not null default false,
  project_origin text check(project_origin ~ '^https://[a-z0-9]{20}\.supabase\.co$'),
  last_wake_at timestamptz, last_wake_error text, configured_at timestamptz
);
insert into public.wow_push_control(singleton) values(true) on conflict do nothing;
create table if not exists public.wow_push_subscriptions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces(id),
  account_id uuid not null references public.wow_accounts(id), session_id uuid not null references public.wow_sessions(session_id),
  session_version bigint not null, device_id text not null check(device_id ~ '^[A-Za-z0-9_.:-]{8,120}$'),
  endpoint text not null check(length(endpoint)<=4096), endpoint_hash text not null unique check(endpoint_hash ~ '^[0-9a-f]{64}$'),
  p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}$'), auth_key text not null check(auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  language text not null default 'ar' check(language in ('ar','en','tr','fr','ru')), expires_at timestamptz,
  active boolean not null default true, last_error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists wow_push_device_active_idx on public.wow_push_subscriptions(workspace_id,account_id,device_id) where active;
create index if not exists wow_push_account_idx on public.wow_push_subscriptions(account_id,session_version) where active;
-- Rotate this opaque identifier when an endpoint, encryption key or session is
-- rebound. Already accepted provider messages then fail the device's local check.
alter table public.wow_push_subscriptions add column if not exists binding_id uuid not null default gen_random_uuid();
alter table public.wow_push_subscriptions add column if not exists bound_at timestamptz not null default now();
create table if not exists public.wow_push_events (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces(id),
  actor_id uuid not null references public.wow_accounts(id), record_store text not null check(record_store in ('invoices','payments','settings','test')),
  record_id jsonb not null, record_revision bigint not null check(record_revision>=0),
  kind text not null check(kind in ('proforma','payment','expense','receipt','test')),
  action text not null check(action in ('created','updated','deleted','test')), details jsonb not null check(jsonb_typeof(details)='object' and octet_length(details::text)<=8192),
  created_at timestamptz not null default now(), unique(workspace_id,record_store,record_id,record_revision,kind)
);
create index if not exists wow_push_events_actor_idx on public.wow_push_events(workspace_id,actor_id,created_at desc);
alter table public.wow_push_events add column if not exists recipient_id uuid references public.wow_accounts(id);
create table if not exists public.wow_push_jobs (
  id bigint generated always as identity primary key, event_id uuid not null references public.wow_push_events(id),
  subscription_id uuid not null references public.wow_push_subscriptions(id),
  status text not null default 'pending' check(status in ('pending','leased','sent','dead','failed','cancelled')),
  attempts integer not null default 0 check(attempts between 0 and 12), next_attempt_at timestamptz not null default now(),
  lease_token uuid, lease_until timestamptz, last_http_status integer, last_error text,
  created_at timestamptz not null default now(), sent_at timestamptz, unique(event_id,subscription_id)
);
create index if not exists wow_push_jobs_due_idx on public.wow_push_jobs(next_attempt_at,id) where status in ('pending','leased');
create index if not exists wow_push_jobs_subscription_idx on public.wow_push_jobs(subscription_id) where status in ('pending','leased');

create or replace function public.wow_push_eligible(p_role text,p_permissions text[]) returns boolean
language sql immutable set search_path='' as $$
  select p_role='owner' or p_permissions && array['chat.view','gallery.view','orders.view','myorders.view']
$$;
create or replace view public.wow_push_active_devices with(security_invoker=true) as
select s.*,a.role as account_role,
  least(s.expires_at,a.expires_at,aus.not_after,case when a.role<>'owner' then least(ws.started_at+interval '8 hours',ws.last_active_at+interval '30 minutes') end) as active_until
from public.wow_push_subscriptions s
join public.wow_accounts a on a.id=s.account_id and a.workspace_id=s.workspace_id
join public.wow_workspaces w on w.id=s.workspace_id
join public.wow_sessions ws on ws.session_id=s.session_id and ws.account_id=s.account_id
join auth.sessions aus on aus.id=s.session_id and aus.user_id=s.account_id
join auth.users au on au.id=s.account_id
where s.active and w.status='active' and a.status='active' and public.wow_push_eligible(a.role,a.permissions) and a.session_version=s.session_version
and (a.role='owner' or ws.started_at>now()-interval '8 hours' and ws.last_active_at>now()-interval '30 minutes')
and (a.expires_at is null or a.expires_at>now()) and (s.expires_at is null or s.expires_at>now())
and ws.closed_at is null and ws.session_version=a.session_version and (aus.not_after is null or aus.not_after>now())
and au.deleted_at is null and (au.banned_until is null or au.banned_until<=now()) and not coalesce(au.is_anonymous,false);

-- Existing finance fanout and owner health metrics use this owner-only view.
create or replace view public.wow_push_live_subscriptions with(security_invoker=true) as
select s.* from public.wow_push_subscriptions s join public.wow_push_active_devices d on d.id=s.id where d.account_role='owner';

create or replace function public.wow_push_bind_subscription() returns trigger language plpgsql set search_path='' as $$
begin
  if new.active and (not old.active or (new.session_id,new.session_version,new.p256dh,new.auth_key)
     is distinct from (old.session_id,old.session_version,old.p256dh,old.auth_key)) then
    new.binding_id=gen_random_uuid();new.bound_at=now();
  end if;
  return new;
end $$;
drop trigger if exists wow_push_bind_subscription on public.wow_push_subscriptions;
create trigger wow_push_bind_subscription before update on public.wow_push_subscriptions for each row execute function public.wow_push_bind_subscription();
create or replace function public.wow_push_cancel_subscription() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not new.active or new.binding_id<>old.binding_id then
    update public.wow_push_jobs set status='cancelled',last_error='SUBSCRIPTION_CHANGED',lease_token=null,lease_until=null
      where subscription_id=new.id and status in ('pending','leased');
  end if; return new;
end $$;
drop trigger if exists wow_push_subscription_changed on public.wow_push_subscriptions;
create trigger wow_push_subscription_changed after update on public.wow_push_subscriptions for each row execute function public.wow_push_cancel_subscription();
create or replace function public.wow_push_account_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.session_version<>old.session_version or not public.wow_push_eligible(new.role,new.permissions) or new.status<>'active' then
    update public.wow_push_subscriptions set active=false,last_error='ACCOUNT_CHANGED',updated_at=now() where account_id=new.id and active;
  end if; return new;
end $$;
drop trigger if exists wow_push_account_changed on public.wow_accounts;
create trigger wow_push_account_changed after update on public.wow_accounts for each row execute function public.wow_push_account_changed();

-- pg_net starts requests only after commit. Wake failures leave the durable
-- queue intact and never turn a saved business operation into a network error.
create or replace function public.wow_push_wake() returns bigint language plpgsql security definer set search_path='' as $$
declare token text; target_url text; project_url text; request_id bigint; pending boolean;
begin
  if not exists(select 1 from public.wow_push_control where singleton and enabled) then return null;end if;
  select exists(select 1 from public.wow_push_jobs where status='pending' and next_attempt_at<=now() or status='leased' and lease_until<=now()) into pending;
  if not pending and to_regprocedure('wow_notify.has_pending()') is not null then pending=wow_notify.has_pending();end if;
  if not pending then return null;end if;
  update public.wow_push_control set last_wake_at=clock_timestamp() where singleton and
    (last_wake_at is null or last_wake_at<clock_timestamp()-interval '1 second');
  if not found then return null; end if;
  select decrypted_secret into token from vault.decrypted_secrets where name='wow_push_worker_token';
  select decrypted_secret into target_url from vault.decrypted_secrets where name='wow_push_worker_url';
  select project_origin into project_url from public.wow_push_control where singleton;
  if project_url is null or project_url !~ '^https://[a-z0-9]{20}\.supabase\.co$' or
    target_url is distinct from project_url||'/functions/v1/wow-cloud/push-worker' or length(coalesce(token,''))<32 then
    update public.wow_push_control set last_wake_error='PUSH_NOT_CONFIGURED' where singleton;return null;
  end if;
  select net.http_post(url:=target_url,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',token),body:='{}'::jsonb,timeout_milliseconds:=5000) into request_id;
  update public.wow_push_control set last_wake_error=null where singleton;
  return request_id;
exception when others then
  update public.wow_push_control set last_wake_error='WAKE_'||sqlstate where singleton;return null;
end $$;
create or replace function public.wow_push_queue_wake() returns trigger language plpgsql security definer set search_path='' as $$
begin perform public.wow_push_wake();return null;end $$;
drop trigger if exists wow_push_queue_wake on public.wow_push_jobs;
create trigger wow_push_queue_wake after insert on public.wow_push_jobs for each statement execute function public.wow_push_queue_wake();

create or replace function public.wow_push_enqueue(p_workspace uuid,p_actor uuid,p_events jsonb,p_origin text default 'live') returns integer
language plpgsql security definer set search_path='' as $$
declare e jsonb; new_event_id uuid; event_ids uuid[]='{}'; n integer=0;
begin
  if p_origin not in ('live','bootstrap','restore') or jsonb_typeof(p_events)<>'array' or jsonb_array_length(p_events)>100 then raise exception using message='INVALID_PUSH_EVENT',errcode='P0001'; end if;
  if p_origin<>'live' then
    if not exists(select 1 from public.wow_accounts where id=p_actor and workspace_id=p_workspace and role='owner' and status='active') then raise exception using message='ACCESS_DENIED',errcode='P0001'; end if;
    insert into public.wow_audit(workspace_id,actor_id,target_type,action,details) values(p_workspace,p_actor,'batch','historical_import_suppressed',jsonb_build_object('origin',p_origin));
    return 0;
  end if;
  for e in select value from jsonb_array_elements(p_events) loop
    if not exists(select 1 from public.wow_records r where r.workspace_id=p_workspace and r.store=e->>'store' and r.record_id=e->'id'
      and r.revision=(e->>'revision')::bigint and r.updated_by=p_actor and (r.deleted_at is not null)=(e->>'action'='deleted')) or
      not (e->>'store'='invoices' and e->>'kind'='proforma' or e->>'store'='payments' and e->>'kind'='payment' or
        e->>'store'='settings' and e->>'kind' in ('expense','receipt') and e->>'id' like 'cashbox-entry/%') then
      raise exception using message='INVALID_PUSH_EVENT',errcode='P0001';
    end if;
    insert into public.wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details)
      values(p_workspace,p_actor,e->>'store',e->'id',(e->>'revision')::bigint,e->>'kind',e->>'action',e->'details')
      on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into new_event_id;
    if new_event_id is not null then event_ids=array_append(event_ids,new_event_id);n=n+1;end if;
  end loop;
  insert into public.wow_push_jobs(event_id,subscription_id)
    select e.id,s.id from public.wow_push_events e cross join public.wow_push_live_subscriptions s
    where e.id=any(event_ids) and s.workspace_id=p_workspace on conflict(event_id,subscription_id) do nothing;
  return n;
end $$;

create or replace function public.wow_push_api(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb; uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid; wid uuid; epoch bigint;
  sub public.wow_push_subscriptions; input jsonb; event_id uuid; public_key text; sub_id uuid; binding uuid;
begin
  context=public.wow_actor(uid,sid,(p_data->>'expectedSessionVersion')::bigint,false,true);
  wid=(context->>'workspaceId')::uuid;epoch=(context->'account'->>'sessionVersion')::bigint;
  if p_action='push.unsubscribe' then
    update public.wow_push_subscriptions set active=false,updated_at=now() where workspace_id=wid and account_id=uid
      and session_id=sid and device_id=p_data->>'deviceId' and endpoint_hash=p_data->>'endpointHash' and endpoint=p_data->>'endpoint';
    return jsonb_build_object('unsubscribed',true);
  end if;
  if not exists(select 1 from public.wow_accounts a where a.id=uid and a.workspace_id=wid and public.wow_push_eligible(a.role,a.permissions)) then
    raise exception using message='ACCESS_DENIED',errcode='P0001';
  end if;
  select decrypted_secret into public_key from vault.decrypted_secrets where name='wow_push_vapid_public';
  if not exists(select 1 from public.wow_push_control where singleton and enabled) or length(coalesce(public_key,''))<>87 then raise exception using message='PUSH_NOT_CONFIGURED',errcode='P0001'; end if;
  if p_action='push.config' then return jsonb_build_object('publicKey',public_key);end if;
  if p_action='push.subscribe' then
    input=p_data->'subscription';
    if encode(extensions.digest(convert_to(input->>'endpoint','UTF8'),'sha256'),'hex') is distinct from p_data->>'endpointHash' or
      input->>'endpoint' !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' then
      raise exception using message='INVALID_PUSH_SUBSCRIPTION',errcode='P0001';
    end if;
    select * into sub from public.wow_push_subscriptions where endpoint_hash=p_data->>'endpointHash' for update;
    if sub.id is not null and (sub.account_id<>uid or sub.workspace_id<>wid or sub.device_id<>p_data->>'deviceId') then raise exception using message='SUBSCRIPTION_BOUND_TO_OTHER_IDENTITY',errcode='P0001'; end if;
    update public.wow_push_subscriptions set active=false,last_error='ENDPOINT_ROTATED',updated_at=now()
      where workspace_id=wid and account_id=uid and device_id=p_data->>'deviceId' and endpoint_hash<>p_data->>'endpointHash' and active;
    if not exists(select 1 from public.wow_push_active_devices d where d.id=sub.id) and
      (select count(*) from public.wow_push_active_devices where account_id=uid)>=20 then raise exception using message='RATE_LIMITED',errcode='P0001'; end if;
    insert into public.wow_push_subscriptions as existing(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key,language,expires_at)
      values(wid,uid,sid,epoch,p_data->>'deviceId',input->>'endpoint',p_data->>'endpointHash',input->'keys'->>'p256dh',input->'keys'->>'auth',p_data->>'language',
        case when input->>'expirationTime' is not null then to_timestamp((input->>'expirationTime')::double precision/1000) end)
      on conflict(endpoint_hash) do update set session_id=excluded.session_id,session_version=excluded.session_version,p256dh=excluded.p256dh,auth_key=excluded.auth_key,
        language=excluded.language,expires_at=excluded.expires_at,active=true,last_error=null,updated_at=now()
      where (existing.workspace_id,existing.account_id,existing.device_id)=(excluded.workspace_id,excluded.account_id,excluded.device_id)
      returning existing.id,existing.binding_id into sub_id,binding;
    if sub_id is null then raise exception using message='SUBSCRIPTION_BOUND_TO_OTHER_IDENTITY',errcode='P0001';end if;
    insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action,details) values(wid,uid,sub_id::text,'push_subscription','push_subscribed',jsonb_build_object('deviceId',p_data->>'deviceId'));
    return jsonb_build_object('subscribed',true,'subscriptionId',sub_id,'bindingId',binding,'financial',context->'account'->>'role'='owner');
  end if;
  if p_action='push.test' then
    select id into sub_id from public.wow_push_active_devices where workspace_id=wid and account_id=uid and session_id=sid and device_id=p_data->>'deviceId';
    if sub_id is null then raise exception using message='PUSH_SUBSCRIPTION_REQUIRED',errcode='P0001'; end if;
    if (select count(*) from public.wow_push_events where workspace_id=wid and actor_id=uid and kind='test' and created_at>now()-interval '1 minute')>=5 then
      raise exception using message='RATE_LIMITED',detail='{"retryAfter":60}',errcode='P0001'; end if;
    event_id=gen_random_uuid();
    insert into public.wow_push_events(id,workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details)
      values(event_id,wid,uid,'test',to_jsonb(event_id::text),0,'test','test','{}');
    insert into public.wow_push_jobs(event_id,subscription_id) values(event_id,sub_id);
    return jsonb_build_object('queued',true,'eventId',event_id);
  end if;
  raise exception using message='UNKNOWN_ACTION',errcode='P0001';
exception when unique_violation then raise exception using message='SUBSCRIPTION_BOUND_TO_OTHER_IDENTITY',errcode='P0001';
end $$;

-- This RPC is never exposed as an action on the public client API. The private
-- worker authenticates its separate Vault token before claiming any jobs.
create or replace function public.wow_push_worker(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.wow_push_jobs; sub public.wow_push_active_devices; event public.wow_push_events; jobs jsonb='[]'; token text; vapid_public text; vapid_private text; subject text; outcome text; delay_seconds integer; enabled boolean; verified jsonb; delivery_until timestamptz;
begin
  select c.enabled into enabled from public.wow_push_control c where singleton;
  if p_action='config' then
    select decrypted_secret into token from vault.decrypted_secrets where name='wow_push_worker_token';
    select decrypted_secret into vapid_public from vault.decrypted_secrets where name='wow_push_vapid_public';
    select decrypted_secret into vapid_private from vault.decrypted_secrets where name='wow_push_vapid_private';
    select decrypted_secret into subject from vault.decrypted_secrets where name='wow_push_vapid_subject';
    if length(coalesce(token,''))<32 or length(coalesce(vapid_public,''))<>87 or length(coalesce(vapid_private,''))<>43 then raise exception using message='PUSH_NOT_CONFIGURED',errcode='P0001'; end if;
    return jsonb_build_object('workerTokenHash',encode(extensions.digest(convert_to(token,'UTF8'),'sha256'),'hex'),
      'vapid',jsonb_build_object('publicKey',vapid_public,'privateKey',vapid_private,'subject',subject));
  end if;
  if p_action='wake' then
    -- A completed worker can immediately drain the next bounded page. The
    -- trigger's one-second coalescing must not strand a burst until Cron.
    update public.wow_push_control set last_wake_at=null where singleton;
    perform public.wow_push_wake();return '{}';
  end if;
  if p_action='claim' then
    if not coalesce(enabled,false) then return jsonb_build_object('jobs','[]'::jsonb);end if;
    if to_regprocedure('wow_notify.handoff(integer)') is not null then perform wow_notify.handoff(16);end if;
    -- Invalid recipients are cancelled on preparation of this bounded lease page.
    update public.wow_push_jobs set status='failed',last_error='RETRY_LIMIT',lease_token=null,lease_until=null
      where id in (select j.id from public.wow_push_jobs j where j.attempts>=12 and
       (j.status='pending' or j.status='leased' and j.lease_until<=now()) order by j.id for update skip locked limit 40);
    for job in select * from public.wow_push_jobs where attempts<12 and
      (status='pending' and next_attempt_at<=now() or status='leased' and lease_until<=now()) order by next_attempt_at,id for update skip locked limit 20 loop
      update public.wow_push_jobs set status='leased',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' where id=job.id returning * into job;
      jobs=jobs||jsonb_build_array(jsonb_build_object('jobId',job.id::text,'leaseToken',job.lease_token));
    end loop;
    return jsonb_build_object('jobs',jobs);
  end if;
  select * into job from public.wow_push_jobs where id=(p_data->>'jobId')::bigint and lease_token=(p_data->>'leaseToken')::uuid and status='leased' for update;
  if job.id is null then return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;end if;
  if p_action in ('prepare','recheck') then
    select * into sub from public.wow_push_active_devices where id=job.subscription_id;
    select * into event from public.wow_push_events where id=job.event_id;
    if coalesce(enabled,false) and sub.id is not null and sub.workspace_id=event.workspace_id and event.created_at>now()-interval '24 hours' then
      if event.record_store in ('invoices','payments','settings') and sub.account_role='owner' and event.recipient_id is null then
        verified=event.details;
      elsif event.record_store='test' and event.actor_id=sub.account_id then verified='{}';
      elsif event.recipient_id=sub.account_id and to_regprocedure('wow_notify.payload(text,text,uuid,uuid)') is not null then
        verified=wow_notify.payload(event.kind,event.record_id->>'id',event.workspace_id,sub.account_id);
      end if;
    end if;
    if verified is null then
      update public.wow_push_jobs set status='cancelled',last_error='RECIPIENT_UNAVAILABLE',lease_token=null,lease_until=null where id=job.id;
      return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;
    end if;
    if job.lease_until<=now() then
      update public.wow_push_jobs set status=case when attempts>=12 then 'failed' else 'pending' end,last_error='LEASE_EXPIRED',
        next_attempt_at=now()+interval '15 seconds',lease_token=null,lease_until=null where id=job.id;
      return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;
    end if;
    if p_action='recheck' then return jsonb_build_object('allowed',true);end if;
    delivery_until=least(event.created_at+interval '24 hours',sub.active_until,(verified->>'expiresAt')::timestamptz);
    return jsonb_build_object('event',jsonb_build_object('id',event.id,'kind',event.kind,'action',event.action,'details',verified,'createdAt',event.created_at),
      'subscription',jsonb_build_object('endpoint',sub.endpoint,'keys',jsonb_build_object('p256dh',sub.p256dh,'auth',sub.auth_key),'expirationTime',case when sub.expires_at is not null then extract(epoch from sub.expires_at)*1000 end),
      'recipient',jsonb_build_object('workspaceId',sub.workspace_id,'companyName',(select w.name from public.wow_workspaces w where w.id=sub.workspace_id),'userId',sub.account_id,'deviceId',sub.device_id,'language',sub.language,
        'bindingId',sub.binding_id,'sessionVersion',sub.session_version,'validUntil',delivery_until));
  end if;
  if p_action='finish' then
    outcome=p_data->>'status';if outcome not in ('sent','retry','dead','failed','cancelled') then raise exception using message='INVALID_PUSH_RESULT',errcode='P0001';end if;
    if outcome='retry' and job.attempts>=12 then outcome='failed';end if;
    delay_seconds=least(3600,greatest(15,coalesce((p_data->>'retryAfter')::integer,least(1800,(15*power(2,greatest(0,job.attempts-1)))::integer)))+(job.id%7)::integer);
    update public.wow_push_jobs set status=case when outcome='retry' then 'pending' else outcome end,
      next_attempt_at=case when outcome='retry' then now()+make_interval(secs=>delay_seconds) else next_attempt_at end,
      last_http_status=(p_data->>'httpStatus')::integer,last_error=left(p_data->>'errorCode',80),lease_token=null,lease_until=null,
      sent_at=case when outcome='sent' then now() else sent_at end where id=job.id;
    if outcome='dead' then update public.wow_push_subscriptions set active=false,last_error='ENDPOINT_GONE',updated_at=now() where id=job.subscription_id;end if;
    return jsonb_build_object('accepted',true);
  end if;
  raise exception using message='UNKNOWN_ACTION',errcode='P0001';
end $$;

-- Management-only initialization. Invoke from a transient authorized server
-- initializer, never from a browser. It does not infer or create any owner.
-- An idempotent retry preserves existing keys instead of rotating subscriptions.
create or replace function public.wow_push_configure(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare existing_key text; project_url text=p_data->>'projectUrl'; stored_origin text; job_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('wow-push-configure'));
  -- The transient management initializer passes its own SUPABASE_URL. No
  -- browser input can choose a URL, token, project or VAPID identity.
  if project_url is null or project_url !~ '^https://[a-z0-9]{20}\.supabase\.co$' then raise exception using message='INVALID_PUSH_CONFIGURATION',errcode='P0001';end if;
  select project_origin into stored_origin from public.wow_push_control where singleton for update;
  if stored_origin is not null and stored_origin<>project_url then raise exception using message='INVALID_PUSH_CONFIGURATION',errcode='P0001';end if;
  select decrypted_secret into existing_key from vault.decrypted_secrets where name='wow_push_vapid_public';
  if existing_key is null then
    if coalesce(p_data->>'publicKey','') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p_data->>'privateKey','') !~ '^[A-Za-z0-9_-]{43}$' or
      length(coalesce(p_data->>'workerToken','')) not between 32 and 256 then raise exception using message='INVALID_PUSH_CONFIGURATION',errcode='P0001';end if;
    if exists(select 1 from vault.secrets where name in ('wow_push_vapid_private','wow_push_worker_token','wow_push_worker_url','wow_push_vapid_subject')) then raise exception using message='INVALID_PARTIAL_PUSH_CONFIGURATION',errcode='P0001';end if;
    perform vault.create_secret(p_data->>'publicKey','wow_push_vapid_public','WOW Web Push application server public key');
    perform vault.create_secret(p_data->>'privateKey','wow_push_vapid_private','WOW Web Push private signing key; server only');
    perform vault.create_secret(p_data->>'workerToken','wow_push_worker_token','WOW private push worker credential');
    perform vault.create_secret(project_url||'/functions/v1/wow-cloud/push-worker','wow_push_worker_url','WOW private push worker route');
    perform vault.create_secret('https://markrobot.wowfurniture.com.tr','wow_push_vapid_subject','WOW FURNITURE application identity');
    existing_key=p_data->>'publicKey';
  end if;
  if (select count(*) from vault.secrets where name in ('wow_push_vapid_public','wow_push_vapid_private','wow_push_worker_token','wow_push_worker_url','wow_push_vapid_subject'))<>5 then raise exception using message='INVALID_PARTIAL_PUSH_CONFIGURATION',errcode='P0001';end if;
  if exists(select 1 from cron.job where jobname='wow-push-retry' and (command<>'select public.wow_push_wake();' or schedule<>'* * * * *')) then raise exception using message='INVALID_PUSH_CRON_CONFIGURATION',errcode='P0001';end if;
  select cron.schedule('wow-push-retry','* * * * *','select public.wow_push_wake();') into job_id;
  if (select decrypted_secret from vault.decrypted_secrets where name='wow_push_worker_url') is distinct from project_url||'/functions/v1/wow-cloud/push-worker' then raise exception using message='INVALID_PUSH_CONFIGURATION',errcode='P0001';end if;
  update public.wow_push_control set enabled=true,project_origin=project_url,configured_at=coalesce(configured_at,now()) where singleton;
  return jsonb_build_object('configured',true,'publicKey',existing_key,'cronJobId',job_id);
end $$;

do $$ declare t text; begin
  foreach t in array array['wow_push_control','wow_push_subscriptions','wow_push_events','wow_push_jobs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public,anon,authenticated',t);
    execute format('grant all on table public.%I to service_role',t);
  end loop;
end $$;
revoke all on sequence public.wow_push_jobs_id_seq from public,anon,authenticated;
grant usage,select on sequence public.wow_push_jobs_id_seq to service_role;
revoke all on function public.wow_push_cancel_subscription(),public.wow_push_account_changed(),public.wow_push_wake(),public.wow_push_queue_wake(),
  public.wow_push_enqueue(uuid,uuid,jsonb,text),public.wow_push_api(text,jsonb),public.wow_push_worker(text,jsonb),public.wow_push_configure(jsonb) from public,anon,authenticated;
grant execute on function public.wow_push_worker(text,jsonb),public.wow_push_configure(jsonb) to service_role;
revoke all on public.wow_push_live_subscriptions from public,anon,authenticated;
grant select on public.wow_push_live_subscriptions to service_role;
revoke all on public.wow_push_active_devices from public,anon,authenticated;
grant select on public.wow_push_active_devices to service_role;
revoke all on function public.wow_push_eligible(text,text[]),public.wow_push_bind_subscription() from public,anon,authenticated;
grant execute on function public.wow_push_eligible(text,text[]) to service_role;
create or replace view public.wow_control_push with(security_invoker=true) as
select w.id workspace_id,w.name,
  (select count(*) from public.wow_push_live_subscriptions s where s.workspace_id=w.id) as active_owner_devices,
  (select count(*) from public.wow_push_events e where e.workspace_id=w.id and e.created_at>now()-interval '24 hours') as events_24h,
  (select count(*) from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id where e.workspace_id=w.id and j.status in ('pending','leased')) as pending_deliveries,
  (select count(*) from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id where e.workspace_id=w.id and j.status='sent' and j.sent_at>now()-interval '24 hours') as sent_24h,
  (select count(*) from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id where e.workspace_id=w.id and j.status in ('failed','dead')) as failed_deliveries
from public.wow_workspaces w;
revoke all on public.wow_control_push from public,anon,authenticated;
grant select on public.wow_control_push to service_role;
comment on table public.wow_push_jobs is 'Durable owner financial notifications. Provider acknowledgements are not proof that the OS displayed a notification. Stable event ids support client duplicate suppression.';
comment on view public.wow_control_push is 'WOW owner device and queue health. No endpoints, encryption secrets or VAPID private material are exposed by this view.';



-- Source: modules/platform-companies.sql

create table if not exists public.wow_platform_owners (
 user_id uuid primary key references auth.users(id), active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.wow_platform_company_audit (
 id bigint generated always as identity primary key, actor_id uuid not null references auth.users(id),
 workspace_id uuid not null references public.wow_workspaces(id), action text not null,
 at timestamptz not null default now()
);
alter table public.wow_platform_owners enable row level security;
alter table public.wow_platform_company_audit enable row level security;
-- Immutable deletion receipt has no FK to the deleted tenant. No customer data is stored.
create table if not exists public.wow_platform_company_deletion_log (
 id bigint generated always as identity primary key,
 workspace_id uuid not null unique, company_name text not null,
 actor_id uuid not null references auth.users(id),
 deleted_at timestamptz not null default now()
);
alter table public.wow_platform_company_deletion_log enable row level security;
revoke all on public.wow_platform_company_deletion_log from public,anon,authenticated;
revoke all on public.wow_platform_owners,public.wow_platform_company_audit from public,anon,authenticated;
create or replace function public.wow_platform_require(p_user uuid,p_session uuid)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.wow_platform_owners p join auth.users u on u.id=p.user_id join auth.sessions s on s.user_id=u.id
   where p.user_id=p_user and p.active and s.id=p_session and (s.not_after is null or s.not_after>now())
     and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)) then
   raise exception using message='ACCESS_DENIED',errcode='P0001';
 end if;
end $$;
revoke all on function public.wow_platform_require(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wow_platform_require(uuid,uuid) to service_role;
create or replace function public.wow_platform_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid; company_name text; claim text; expiry timestamptz; target_status text; result jsonb;
 workspace_revision bigint; fk record; occupied boolean; blockers jsonb; protected_name boolean;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action='company.create' then
   company_name=btrim(coalesce(p_data->>'name',''));claim=p_data->>'claimHash';
   begin expiry=(p_data->>'expiresAt')::timestamptz; exception when others then raise exception using message='INVALID_COMPANY',errcode='P0001'; end;
   if length(company_name) not between 1 and 100 or claim is null or claim !~ '^[0-9a-f]{64}$' or expiry is null or expiry<=now() or expiry>now()+interval '24 hours' then
     raise exception using message='INVALID_COMPANY',errcode='P0001';
   end if;
   perform pg_advisory_xact_lock(hashtextextended(claim,0));
   select c.workspace_id into wid from public.wow_setup_claims c
    join public.wow_workspaces w on w.id=c.workspace_id and w.name=company_name
    join public.wow_platform_company_audit a on a.workspace_id=w.id and a.actor_id=p_user and a.action='created'
    where c.token_hash=claim and c.used_at is null and c.expires_at>now();
   if found then return jsonb_build_object('workspaceId',wid);end if;
   insert into public.wow_workspaces(name) values(company_name) returning id into wid;
   insert into public.wow_setup_claims(token_hash,workspace_id,expires_at) values(claim,wid,expiry);
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'created');
   return jsonb_build_object('workspaceId',wid);
 elsif p_action='company.rename' then
   company_name=btrim(coalesce(p_data->>'name',''));wid=(p_data->>'workspaceId')::uuid;
   if length(company_name) not between 1 and 100 then raise exception using message='INVALID_COMPANY',errcode='P0001';end if;
   update public.wow_workspaces set name=company_name,control_revision=control_revision+1 where id=wid and name<>company_name;
   if found then insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'renamed');
   elsif not exists(select from public.wow_workspaces where id=wid) then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
   return jsonb_build_object('workspaceId',wid,'name',company_name);
 elsif p_action='company.status' then
   begin wid=(p_data->>'workspaceId')::uuid; exception when others then raise exception using message='INVALID_COMPANY',errcode='P0001'; end;
   target_status=p_data->>'status';
   if wid is null or target_status is null or target_status not in ('active','suspended') then raise exception using message='INVALID_COMPANY',errcode='P0001';end if;
   update public.wow_workspaces set status=target_status,control_revision=control_revision+1 where id=wid and status<>target_status;
   if not found then
     if not exists(select 1 from public.wow_workspaces where id=wid) then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
     return jsonb_build_object('workspaceId',wid,'status',target_status,'changed',false);
   end if;
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,target_status);
   return jsonb_build_object('workspaceId',wid,'status',target_status,'changed',true);
 elsif p_action in ('company.deletePreview','company.deleteEmpty') then
   begin wid=(p_data->>'workspaceId')::uuid;
   exception when others then raise exception using message='INVALID_COMPANY',errcode='P0001'; end;
   if wid is null then raise exception using message='INVALID_COMPANY',errcode='P0001';end if;
   -- Lock before checking dependents: FK inserts need a key-share lock, and cannot race deletion.
   select w.name,w.control_revision into company_name,workspace_revision
     from public.wow_workspaces w where w.id=wid for update;
   if not found then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
   protected_name=(position('galeri' in lower(company_name))>0 or position('galer' in lower(company_name))>0);
   blockers='[]'::jsonb;
   -- Never cascade-delete a company with any tenant data or related resources.
   for fk in
     select ns.nspname schema_name,src.relname table_name,att.attname column_name
       from pg_catalog.pg_constraint c
       join pg_catalog.pg_class src on src.oid=c.conrelid
       join pg_catalog.pg_namespace ns on ns.oid=src.relnamespace
       join pg_catalog.pg_attribute att on att.attrelid=src.oid and att.attnum=c.conkey[1]
      where c.contype='f' and c.confrelid='public.wow_workspaces'::regclass
        and pg_catalog.array_length(c.conkey,1)=1
   loop
     if fk.schema_name='public' and fk.table_name in ('wow_setup_claims','wow_platform_company_audit') then continue;end if;
     execute pg_catalog.format('select exists(select 1 from %I.%I where %I=$1)',fk.schema_name,fk.table_name,fk.column_name)
       into occupied using wid;
     if occupied then blockers=blockers||pg_catalog.to_jsonb(fk.schema_name||'.'||fk.table_name);end if;
   end loop;
   -- Some storage objects are keyed by path rather than a relational foreign key.
   if pg_catalog.to_regclass('storage.objects') is not null then
     execute 'select exists(select 1 from storage.objects where position($1 in name)>0)' into occupied using wid::text;
     if occupied then blockers=blockers||'"storage.objects"'::jsonb;end if;
   end if;
   if protected_name then blockers=blockers||'"protected.company"'::jsonb;end if;
   if p_action='company.deletePreview' then
     return jsonb_build_object('workspaceId',wid,'name',company_name,'revision',workspace_revision,
       'allowed',pg_catalog.jsonb_array_length(blockers)=0,'blockers',blockers,'permanent',true);
   end if;
   if p_data->'confirmed' is distinct from 'true'::jsonb
      or p_data->>'confirmWord1' is distinct from 'حذف'
      or p_data->>'confirmWord2' is distinct from 'حذف'
      or p_data->>'confirmName' is distinct from company_name
      or p_data->>'expectedRevision' is distinct from workspace_revision::text then
     raise exception using message='CONFIRMATION_REQUIRED',errcode='P0001';
   end if;
   if pg_catalog.jsonb_array_length(blockers)>0 then
     raise exception using message='COMPANY_HAS_DATA',errcode='P0001';
   end if;
   -- Only never-used empty workspaces may be physically deleted. This is one SQL transaction.
   delete from public.wow_setup_claims where workspace_id=wid;
   delete from public.wow_platform_company_audit where workspace_id=wid;
   delete from public.wow_workspaces where id=wid;
   insert into public.wow_platform_company_deletion_log(workspace_id,company_name,actor_id)
     values(wid,company_name,p_user);
   return jsonb_build_object('workspaceId',wid,'deleted',true);
 elsif p_action='company.list' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'status',status,'createdAt',created_at,'accounts',account_count) order by created_at desc,id),'[]'::jsonb)
    into result from (select w.id,w.name,w.status,w.created_at,(select count(*) from public.wow_accounts a where a.workspace_id=w.id and a.deleted_at is null) account_count from public.wow_workspaces w order by w.created_at desc,w.id limit 50 offset greatest(0,coalesce((p_data->>'offset')::integer,0))) w;
   return jsonb_build_object('companies',result,'total',(select count(*) from public.wow_workspaces));
 elsif p_action='company.audit' then
   select coalesce(jsonb_agg(jsonb_build_object('workspaceId',workspace_id,'action',action,'at',at) order by id desc),'[]'::jsonb)
    into result from (select id,workspace_id,action,at from public.wow_platform_company_audit order by id desc limit 200) a;
   return jsonb_build_object('events',result);
 end if;
 raise exception using message='UNKNOWN_ACTION',errcode='P0001';
end $$;
revoke all on function public.wow_platform_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_service(uuid,uuid,text,jsonb) to service_role;




-- Source: modules/founder-activation.sql

create table if not exists public.wow_owner_approval_requests(
 workspace_id uuid primary key references public.wow_workspaces(id),
 owner_id uuid not null unique references public.wow_accounts(id),
 requested_at timestamptz not null default now(),
 approved_at timestamptz, approved_by uuid references public.wow_platform_owners(user_id),
 check ((approved_at is null)=(approved_by is null))
);
alter table public.wow_owner_approval_requests enable row level security;
revoke all on public.wow_owner_approval_requests from public,anon,authenticated;

create table if not exists public.wow_owner_approval_receipts(
 token_hash text primary key check(token_hash ~ '^[0-9a-f]{64}$'),
 owner_id uuid not null references public.wow_owner_approval_requests(owner_id) on delete cascade,
 expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.wow_owner_approval_receipts enable row level security;
revoke all on public.wow_owner_approval_receipts from public,anon,authenticated;
create index if not exists wow_owner_receipt_expiry on public.wow_owner_approval_receipts(expires_at);

-- Install the approval gate in the same transaction that consumes the invitation.
-- Existing installations bootstrapped outside the company control panel keep their setup flow.
create or replace function public.wow_pending_owner_status() returns trigger
language plpgsql set search_path='' as $$
begin
 new.status='suspended';
 return new;
end $$;
revoke all on function public.wow_pending_owner_status() from public,anon,authenticated;
drop trigger if exists wow_pending_owner_status on public.wow_accounts;
create trigger wow_pending_owner_status before insert on public.wow_accounts for each row
 when(new.role='owner' and new.id::text=current_setting('wow.pending_owner_id',true))
 execute function public.wow_pending_owner_status();

create or replace function public.wow_stage_owner_approval() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.wow_platform_company_audit where workspace_id=new.workspace_id and action in ('created','invite_reissued')) then
  if not exists(select from public.wow_accounts where id=new.used_by and workspace_id=new.workspace_id and role='owner' and status='suspended') then
   raise exception 'INVALID_REQUEST';
  end if;
  insert into public.wow_owner_approval_requests(workspace_id,owner_id) values(new.workspace_id,new.used_by);
 end if;
 return new;
end $$;
revoke all on function public.wow_stage_owner_approval() from public,anon,authenticated;
drop trigger if exists wow_stage_owner_approval on public.wow_setup_claims;
create trigger wow_stage_owner_approval after update of used_at on public.wow_setup_claims
 for each row when(old.used_at is null and new.used_at is not null) execute function public.wow_stage_owner_approval();

create or replace function public.wow_owner_enrollment(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;prior record;
begin
 if p_action='approval.login' then
  select a.login_email into prior from public.wow_owner_approval_requests r
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   join public.wow_workspaces w on w.id=r.workspace_id
   where r.owner_id=(p_data->>'userId')::uuid and r.workspace_id=(p_data->>'workspaceId')::uuid
    and r.approved_at is null and w.status='active' and a.role='owner' and a.status='suspended' and a.deleted_at is null;
  if found then return jsonb_build_object('email',prior.login_email);end if;
  return '{}';
 elsif p_action='approval.issue' then
  delete from public.wow_owner_approval_receipts where expires_at<=now();
  insert into public.wow_owner_approval_receipts(token_hash,owner_id)
   select p_data->>'tokenHash',owner_id from public.wow_owner_approval_requests
   where owner_id=(p_data->>'userId')::uuid and workspace_id=(p_data->>'workspaceId')::uuid
   on conflict(token_hash) do nothing;
  return '{}';
 elsif p_action='approval.status' then
  select r.approved_at,a.status into prior from public.wow_owner_approval_receipts t
   join public.wow_owner_approval_requests r on r.owner_id=t.owner_id
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   join public.wow_workspaces w on w.id=r.workspace_id
   where t.token_hash=p_data->>'tokenHash' and t.expires_at>now() and r.workspace_id=(p_data->>'workspaceId')::uuid
    and w.status='active' and a.role='owner' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now());
  if found and prior.approved_at is null and prior.status='suspended' then return jsonb_build_object('state','pending');end if;
  if found and prior.approved_at is not null and prior.status='active' then return jsonb_build_object('state','approved');end if;
  raise exception 'AUTH_REQUIRED';
 elsif p_action='setup.inspect' then
  -- A lost response can be retried with the original invite, username and password.
  select c.workspace_id,a.id,a.login_email,(r.approved_at is null) pending into prior
   from public.wow_setup_claims c join public.wow_owner_approval_requests r on r.workspace_id=c.workspace_id and r.owner_id=c.used_by
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   where c.token_hash=p_data->>'claimHash' and c.used_at is not null and c.expires_at>now()
    and a.username=p_data->>'username' and a.role='owner' and a.deleted_at is null;
  if found then return jsonb_build_object('workspaceId',prior.workspace_id,'enrolledUser',prior.id,'email',prior.login_email,'pendingApproval',prior.pending);end if;
 elsif p_action='setup.claim' then
  if exists(select 1 from public.wow_platform_company_audit where workspace_id=(p_data->>'workspaceId')::uuid and action in ('created','invite_reissued')) then
   perform set_config('wow.pending_owner_id',p_data->>'userId',true);
  end if;
 else raise exception 'ACCESS_DENIED';
 end if;
 result=public.wow_service(p_action,p_data);
 if p_action='setup.claim' and exists(select 1 from public.wow_owner_approval_requests
  where workspace_id=(result->>'workspaceId')::uuid and owner_id=(p_data->>'userId')::uuid and approved_at is null) then
  return result || jsonb_build_object('pendingApproval',true);
 end if;
 return result;
end $$;
revoke all on function public.wow_owner_enrollment(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_owner_enrollment(text,jsonb) to service_role;
create table if not exists public.wow_owner_recovery_requests(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.wow_workspaces(id),
 owner_id uuid not null references public.wow_accounts(id),session_version bigint not null,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 minutes',consumed_at timestamptz
);
create index if not exists wow_owner_recovery_scope on public.wow_owner_recovery_requests(workspace_id,created_at);
alter table public.wow_owner_recovery_requests enable row level security;
revoke all on public.wow_owner_recovery_requests from public,anon,authenticated;
create or replace function public.wow_founder_activation(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid=(p_data->>'workspaceId')::uuid;w public.wow_workspaces%rowtype;a public.wow_accounts%rowtype;c public.wow_setup_claims%rowtype;
 expiry timestamptz;mail text;rid uuid;digest text;can_recover boolean;r public.wow_owner_approval_requests%rowtype;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action='company.reissue' then
  -- Match setup.claim lock order: claim(s) first, then the workspace.
  perform 1 from public.wow_setup_claims where workspace_id=wid and used_at is null order by token_hash for update;
 end if;
 select * into w from public.wow_workspaces where id=wid for update;
 if w.id is null then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into a from public.wow_accounts where workspace_id=wid and role='owner' and deleted_at is null order by created_at limit 1;
 select * into r from public.wow_owner_approval_requests where workspace_id=wid and owner_id=a.id;
 select * into c from public.wow_setup_claims where workspace_id=wid and used_at is null order by expires_at desc limit 1;
 select lower(u.email) into mail from auth.users u where u.id=a.id and lower(u.email)=lower(a.login_email) and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()) and u.email not ilike '%@wow.invalid';
 can_recover=mail is not null and w.status='active' and a.status='active' and (a.expires_at is null or a.expires_at>now()) and not exists(select from public.wow_platform_owners where user_id=a.id and active)
  and (select count(*) from public.wow_accounts where workspace_id=wid and role='owner' and deleted_at is null)=1;
 if p_action='company.activation' then
  if r.owner_id is not null and r.approved_at is null and a.status='suspended' and (a.expires_at is null or a.expires_at>now()) then
   return jsonb_build_object('state','awaiting_approval','ownerId',a.id,'name',a.name,'username',a.username,'requestedAt',r.requested_at,'canApprove',w.status='active' and a.status='suspended');
  end if;
  return jsonb_build_object('state',case
   when a.expires_at<=now() then 'owner_expired'
   when a.status='suspended' then 'owner_suspended'
   when a.status in ('revoked','deleted') then 'owner_unavailable'
   when a.status='active' then 'active'
   when exists(select from public.wow_accounts where workspace_id=wid) then 'owner_unavailable'
   when c.token_hash is null then 'unissued'
   when c.expires_at<=now() then 'expired' else 'pending' end,'expiresAt',case when a.id is null then c.expires_at end,'canRecover',can_recover);
 elsif p_action='company.approveOwner' then
  if r.owner_id is null or r.owner_id is distinct from (p_data->>'ownerId')::uuid or w.status<>'active' or a.expires_at<=now() then raise exception 'ACCESS_DENIED';end if;
  if r.approved_at is null then
   update public.wow_accounts set status='active',session_version=session_version+1,updated_at=now()
    where id=r.owner_id and workspace_id=wid and role='owner' and status='suspended' and deleted_at is null and (expires_at is null or expires_at>now())
     and exists(select from auth.users u where u.id=r.owner_id and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()));
   if not found then raise exception 'ACCESS_DENIED';end if;
   update public.wow_owner_approval_requests set approved_at=now(),approved_by=p_user where workspace_id=wid;
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'owner_approved');
  elsif a.status<>'active' then raise exception 'ACCESS_DENIED';
  end if;
  return jsonb_build_object('state','active');
 elsif p_action='company.reissue' then
  if w.status<>'active' or exists(select from public.wow_accounts where workspace_id=wid) then raise exception 'ALREADY_CONFIGURED';end if;
  digest=p_data->>'claimHash';expiry=(p_data->>'expiresAt')::timestamptz;
  if digest is null or digest !~ '^[a-f0-9]{64}$' or expiry is null or expiry<=now() or expiry>now()+interval '61 minutes' then raise exception 'INVALID_REQUEST';end if;
  if c.token_hash=digest and c.expires_at>now() then return jsonb_build_object('workspaceId',wid,'expiresAt',c.expires_at);end if;
  update public.wow_setup_claims set expires_at=now() where workspace_id=wid and used_at is null and expires_at>now();
  insert into public.wow_setup_claims(token_hash,workspace_id,expires_at) values(digest,wid,expiry);
  insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'invite_reissued');
  return jsonb_build_object('workspaceId',wid,'expiresAt',expiry);
 elsif p_action='company.recover' then
  if not can_recover or p_data->'confirmed' is distinct from 'true'::jsonb then raise exception 'ACCESS_DENIED';end if;
  if exists(select from public.wow_owner_recovery_requests where workspace_id=wid and created_at>now()-interval '5 minutes') then raise exception 'RATE_LIMITED';end if;
  update public.wow_owner_recovery_requests set consumed_at=now() where workspace_id=wid and consumed_at is null;
  insert into public.wow_owner_recovery_requests(workspace_id,owner_id,session_version) values(wid,a.id,a.session_version) returning id into rid;
  insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'owner_recovery_requested');
  return jsonb_build_object('requestId',rid,'email',mail);
 end if;
 raise exception 'ACCESS_DENIED';
end $$;
create or replace function public.wow_owner_recovery_consume(p_request uuid,p_owner uuid,p_email text) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.wow_owner_recovery_requests%rowtype;
begin
 select * into r from public.wow_owner_recovery_requests where id=p_request and owner_id=p_owner and consumed_at is null and expires_at>now() for update;
 if not found then return false;end if;
 update public.wow_accounts a set session_version=a.session_version+1 where a.id=p_owner and a.workspace_id=r.workspace_id and a.session_version=r.session_version and a.status='active' and a.role='owner' and a.deleted_at is null and lower(a.login_email)=lower(p_email) and (a.expires_at is null or a.expires_at>now())
 and exists(select from public.wow_workspaces where id=r.workspace_id and status='active') and exists(select from auth.users u where u.id=p_owner and lower(u.email)=lower(a.login_email) and u.email_confirmed_at is not null and u.email not ilike '%@wow.invalid' and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()))
 and not exists(select from public.wow_platform_owners where user_id=p_owner and active);
 if not found then return false;end if;
 update public.wow_sessions set closed_at=now() where account_id=p_owner and closed_at is null;
 update public.wow_owner_recovery_requests set consumed_at=now() where id=r.id;
 return true;
end $$;
revoke all on function public.wow_founder_activation(uuid,uuid,text,jsonb),public.wow_owner_recovery_consume(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_founder_activation(uuid,uuid,text,jsonb),public.wow_owner_recovery_consume(uuid,uuid,text) to service_role;



-- Source: modules/files.sql
-- Install after wow-schema.sql. Personal files are never part of business sync.

create schema if not exists wow_collab;
revoke all on schema wow_collab from public, anon, authenticated;
insert into public.wow_permission_catalog(permission) values ('files.view'),('files.edit'),('files.delete'),('files.export') on conflict do nothing;

create table if not exists wow_collab.folders (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces,
  owner_id uuid not null references public.wow_accounts, name text not null check(length(name) between 1 and 100),
  unique(id,owner_id), unique(owner_id,name)
);
create table if not exists wow_collab.files (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces,
  owner_id uuid not null references public.wow_accounts, request_id uuid not null, original_spec jsonb not null,
  folder_id uuid, name text not null check(length(name) between 1 and 180),
  kind text not null check(kind in ('image','video','audio','pdf','document','archive','other')),
  mime text not null, bytes integer not null check(bytes between 1 and 8388608),
  original_bytes integer not null check(original_bytes between bytes and 67108864),
  digest text not null check(digest ~ '^[a-f0-9]{64}$'),
  state text not null default 'pending' check(state in ('pending','ready','trash','removed')),
  archived boolean not null default false, downloads bigint not null default 0, created_at timestamptz not null default now(),
  unique(owner_id,request_id), foreign key(folder_id,owner_id) references wow_collab.folders(id,owner_id)
);
create index if not exists files_owner_list on wow_collab.files(owner_id,state,created_at desc,id);
create index if not exists files_workspace_quota on wow_collab.files(workspace_id,state);
alter table wow_collab.files add column if not exists upload_until timestamptz;
alter table wow_collab.folders enable row level security;
alter table wow_collab.files enable row level security;
revoke all on wow_collab.folders,wow_collab.files from public,anon,authenticated;

-- Extend the existing private bucket's MIME list without shrinking legacy image support.
update storage.buckets set allowed_mime_types=array(select distinct x from unnest(
 coalesce(allowed_mime_types,'{}') || array['image/jpeg','image/png','image/webp','image/gif','image/avif',
 'image/bmp','image/tiff','image/heic','video/mp4','video/quicktime','video/webm','video/x-matroska','video/x-msvideo',
 'audio/webm','audio/mp4','audio/mpeg','audio/ogg','audio/wav','audio/flac','audio/aac',
 'application/pdf','application/zip','application/octet-stream','text/plain']) x)
where id='mark-robot-private' and not public;

create or replace function wow_collab.file_path(f wow_collab.files) returns text language sql immutable set search_path='' as $$
 select 'files/'||f.workspace_id||'/'||f.owner_id||'/'||f.id||'/'||f.digest
$$;
create or replace function wow_collab.file_json(f wow_collab.files) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',f.id,'folderId',f.folder_id,'name',f.name,'kind',f.kind,'mime',f.mime,'bytes',f.bytes,
 'originalBytes',f.original_bytes,'digest',f.digest,'archived',f.archived,'downloads',f.downloads,'createdAt',f.created_at)
$$;
create or replace function public.wow_files_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid; ctx jsonb; wid uuid; perm text;
 fid uuid:=(p_data->>'fileId')::uuid; folder uuid:=(p_data->>'folderId')::uuid; item wow_collab.files; spec jsonb;
 ids uuid[]; n integer; total bigint; owner_used bigint; result jsonb; flds jsonb;
 term text:=coalesce(p_data->>'query',''); sorting text:=coalesce(p_data->>'sort','new');
begin
 if p_action not in ('list','folder.create','folder.rename','folder.delete','reserve','finish','open','share','rename','move','archive','delete','gc','gcAck') then
  raise exception using message='INVALID_ACTION'; end if;
 perm:=case when p_action='share' or (p_action='open' and coalesce((p_data->>'download')::boolean,false)) then 'files.export'
   when p_action in ('delete','folder.delete') then 'files.delete'
   when p_action in ('list','open','gc','gcAck') then 'files.view' else 'files.edit' end;
 ctx:=public.wow_actor(uid,sid,null,false,p_action not in ('list','open','share'));
 wid:=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'files.view' and (ctx#>'{account,permissions}') ? perm) then raise exception using message='ACCESS_DENIED'; end if;

 if p_action='list' then
  select coalesce(sum(f.bytes),0) into owner_used from wow_collab.files f where f.owner_id=uid and f.state in ('pending','ready','trash');
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'name',d.name) order by lower(d.name),d.id),'[]') into flds from wow_collab.folders d where d.owner_id=uid;
  with matches as materialized (
   select f.* from wow_collab.files f where f.owner_id=uid and f.workspace_id=wid and f.state='ready'
    and (f.archived=coalesce((p_data->>'archived')::boolean,false)) and (folder is null or f.folder_id=folder)
    and (not coalesce((p_data->>'unfiled')::boolean,false) or f.folder_id is null)
    and (p_data->>'kind' is null or f.kind=p_data->>'kind') and strpos(lower(f.name),lower(term))>0
  ), ordered as (
   select m.id,row_number() over(order by
    case when sorting='name' then lower(m.name) end,case when sorting='nameDesc' then lower(m.name) end desc,
    case when sorting='small' then m.bytes end,case when sorting='large' then m.bytes end desc,
    case when sorting='old' then m.created_at end,m.created_at desc,m.id) as rn from matches m
  )
  select jsonb_build_object('files',coalesce((select jsonb_agg(wow_collab.file_json(f) order by o.rn)
   from ordered o join wow_collab.files f on f.id=o.id where o.rn>coalesce((p_data->>'offset')::int,0)
     and o.rn<=coalesce((p_data->>'offset')::int,0)+60),'[]'),'count',(select count(*) from matches),
   'folders',flds,'used',owner_used,'quota',268435456) into result;
  return result;
 end if;
 if p_action in ('gc','gcAck') then
  -- Durable tombstones survive interrupted clients and failed storage deletion.
  if p_action='gcAck' then
   update wow_collab.files f set state='removed' where f.owner_id=uid and f.id=fid and f.state='trash'
    and not exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.file_path(f)); return '{}'; end if;
  update wow_collab.files f set state='trash' where f.owner_id=uid and f.state='pending' and f.created_at<now()-interval '1 day'
   and coalesce(f.upload_until,f.created_at)<=now();
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'path',q.path)),'[]') into result from
   (select f.id,wow_collab.file_path(f) as path from wow_collab.files f where f.owner_id=uid and f.state='trash' order by f.created_at limit 20) q;
  return jsonb_build_object('objects',result);
 end if;
 if folder is not null and not exists(select from wow_collab.folders d where d.id=folder and d.owner_id=uid and d.workspace_id=wid) then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='folder.create' then
  if (select count(*) from wow_collab.folders d where d.owner_id=uid)>=150 then raise exception using message='RATE_LIMITED'; end if;
  insert into wow_collab.folders(workspace_id,owner_id,name) values(wid,uid,p_data->>'name') returning id into folder;
  return jsonb_build_object('id',folder);
 elsif p_action='folder.rename' then
  update wow_collab.folders d set name=p_data->>'name' where d.id=folder and d.owner_id=uid; return '{}';
 elsif p_action='folder.delete' then
  update wow_collab.files f set folder_id=null where f.owner_id=uid and f.folder_id=folder;
  delete from wow_collab.folders d where d.id=folder and d.owner_id=uid; return '{}';
 elsif p_action='reserve' then
  spec:=p_data - array['userId','sessionId','requestId'];
  select * into item from wow_collab.files f where f.request_id=(p_data->>'requestId')::uuid and f.owner_id=uid;
  if item.id is not null then
   if item.original_spec<>spec or item.state in ('trash','removed') or (item.state='pending' and item.created_at<=now()-interval '1 day')
    then raise exception using message='IDEMPOTENCY_MISMATCH'; end if;
   if item.state='pending' then update wow_collab.files set upload_until=now()+interval '15 minutes' where id=item.id; end if;
  else
   select coalesce(sum(f.bytes),0),coalesce(sum(f.bytes) filter(where f.owner_id=uid),0),count(*) filter(where f.owner_id=uid)
    into total,owner_used,n from wow_collab.files f where f.workspace_id=wid and f.state<>'removed';
   if n>=2500 or owner_used+(p_data->>'bytes')::int>268435456 or total+(p_data->>'bytes')::int>2147483648 then raise exception using message='INVALID_STORAGE_QUOTA'; end if;
   if (select count(*) from wow_collab.files f where f.owner_id=uid and f.created_at>now()-interval '1 hour')>=200 then raise exception using message='RATE_LIMITED'; end if;
   insert into wow_collab.files(workspace_id,owner_id,request_id,original_spec,folder_id,name,kind,mime,bytes,original_bytes,digest)
    values(wid,uid,(p_data->>'requestId')::uuid,spec,folder,p_data->>'name',p_data->>'kind',p_data->>'mime',(p_data->>'bytes')::int,
    (p_data->>'originalBytes')::int,p_data->>'digest') returning * into item;
  end if;
  return jsonb_build_object('id',item.id,'path',wow_collab.file_path(item),'ready',item.state='ready');
 end if;
 if p_action in ('move','archive','delete') then
  ids:=array(select distinct value::uuid from jsonb_array_elements_text(p_data->'ids'));
  if cardinality(ids) not between 1 and 100 or (select count(*) from wow_collab.files f where f.owner_id=uid and f.workspace_id=wid
    and f.id=any(ids) and (f.state='ready' or (p_action='delete' and f.state in ('trash','removed'))))<>cardinality(ids) then raise exception using message='ACCESS_DENIED'; end if;
  if p_action='move' then update wow_collab.files f set folder_id=folder where f.id=any(ids);
  elsif p_action='archive' then update wow_collab.files f set archived=(p_data->>'archived')::boolean where f.id=any(ids);
  else update wow_collab.files f set state='trash' where f.id=any(ids) and f.state='ready'; end if;
  return jsonb_build_object('count',cardinality(ids));
 end if;
 select * into item from wow_collab.files f where f.id=fid and f.owner_id=uid and f.workspace_id=wid;
 if item.id is null or (item.state<>'ready' and not (p_action='finish' and item.state='pending')) then raise exception using message='ACCESS_DENIED'; end if;
 -- Opaque documents and archives are always served as downloads by the signer.
 if p_action='open' and item.kind not in ('image','audio','video','pdf') and ctx#>>'{account,role}'<>'owner'
   and not ((ctx#>'{account,permissions}') ? 'files.export') then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='finish' then
  update wow_collab.files f set state='ready' where f.id=fid; return jsonb_build_object('file',wow_collab.file_json(item));
 elsif p_action='rename' then update wow_collab.files f set name=p_data->>'name' where f.id=fid; return '{}'; end if;
 if p_action='open' and coalesce((p_data->>'download')::boolean,false) then update wow_collab.files f set downloads=downloads+1 where f.id=fid; end if;
 return jsonb_build_object('path',wow_collab.file_path(item),'name',item.name,'mime',item.mime,'ttl',case when p_action='share' then 300 else 60 end);
exception when unique_violation then raise exception using message='CONFLICT';
end $$;
revoke all on function public.wow_files_service(text,jsonb),wow_collab.file_json(wow_collab.files),wow_collab.file_path(wow_collab.files) from public,anon,authenticated;
grant execute on function public.wow_files_service(text,jsonb) to service_role;



-- Source: modules/chat.sql
-- Chat uses private tables and the verified, revocable WOW account session.

create schema if not exists wow_collab;
revoke all on schema wow_collab from public,anon,authenticated;
insert into public.wow_permission_catalog(permission) values ('chat.view'),('chat.edit'),('chat.delete') on conflict do nothing;
create table if not exists wow_collab.rooms (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces,
 kind text not null check(kind in ('team','direct','group')), room_key text, title text not null check(length(title)<=100),
 description text not null default '' check(length(description)<=500), emoji text not null default '', avatar uuid,
 creator uuid not null references public.wow_accounts, active boolean not null default true, created_at timestamptz not null default now(),
 unique(workspace_id,room_key)
);
create table if not exists wow_collab.members (
 room_id uuid not null references wow_collab.rooms, account_id uuid not null references public.wow_accounts,
 role text not null default 'member' check(role in ('owner','moderator','member')), state text not null default 'active' check(state in ('active','removed','banned')),
 read_id bigint not null default 0, cleared_id bigint not null default 0, read_at timestamptz, typing_until timestamptz,
 muted boolean not null default false, archived boolean not null default false, draft text not null default '' check(length(draft)<=8000),
 wallpaper text not null default 'plain' check(wallpaper in ('plain','warm','cool','custom')), wallpaper_asset uuid,
 disappearing text not null default 'off' check(disappearing in ('off','24h','7d','30d')),
 primary key(room_id,account_id)
);
create index if not exists chat_room_for_actor on wow_collab.members(account_id,state,room_id);
create table if not exists wow_collab.profiles (
 account_id uuid primary key references public.wow_accounts, display_name text not null default '' check(length(display_name)<=100),
 status text not null default '' check(length(status)<=160), avatar uuid
);
create table if not exists wow_collab.chat_assets (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces,
 owner_id uuid not null references public.wow_accounts, room_id uuid references wow_collab.rooms, request_id uuid not null,
 purpose text not null check(purpose in ('message','profile','room','wallpaper')), name text not null check(length(name) between 1 and 180),
 kind text not null check(kind in ('image','video','audio','pdf','document','archive','other')), mime text not null,
 bytes integer not null check(bytes between 1 and 8388608), digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 state text not null default 'pending' check(state in ('pending','ready','trash','removed')), linked boolean not null default false,
 created_at timestamptz not null default now(), unique(owner_id,request_id), check((purpose='profile')=(room_id is null))
);
create index if not exists chat_asset_quota on wow_collab.chat_assets(workspace_id,state);
alter table wow_collab.chat_assets add column if not exists upload_until timestamptz;
create table if not exists wow_collab.messages (
 id bigint generated always as identity primary key, room_id uuid not null references wow_collab.rooms,
 author_id uuid not null references public.wow_accounts, request_id uuid, request_hash text, text_body text not null default '' check(length(text_body)<=8000),
 asset_id uuid references wow_collab.chat_assets, reply_id bigint references wow_collab.messages,
 forwarded boolean not null default false, event text, mentions uuid[] not null default '{}',
 deleted boolean not null default false, created_at timestamptz not null default now(), edited_at timestamptz, expires_at timestamptz,
 unique(author_id,request_id)
);
-- The original file remains the sole owner of its bytes and lifecycle.
alter table wow_collab.messages add column if not exists native_file_id uuid;
create index if not exists chat_messages_feed on wow_collab.messages(room_id,id desc) where not deleted;
create index if not exists chat_messages_expiry on wow_collab.messages(expires_at) where not deleted and expires_at is not null;
create index if not exists chat_messages_asset on wow_collab.messages(asset_id) where asset_id is not null and not deleted;
create table if not exists wow_collab.reactions (
 message_id bigint not null references wow_collab.messages, account_id uuid not null references public.wow_accounts, emoji text not null check(length(emoji) between 1 and 16),
 primary key(message_id,account_id)
);
create table if not exists wow_collab.stars (
 message_id bigint not null references wow_collab.messages, account_id uuid not null references public.wow_accounts,
 primary key(account_id,message_id)
);
create table if not exists wow_collab.hidden (
 account_id uuid not null references public.wow_accounts, message_id bigint not null references wow_collab.messages,
 primary key(account_id,message_id)
);
-- Each row identifies exactly one allowed member. The private push worker checks
-- live session, device binding and wow_chat_push_allowed again before dispatch.
create table if not exists wow_collab.chat_notifications (
 workspace_id uuid not null references public.wow_workspaces, room_id uuid not null references wow_collab.rooms,
 message_id bigint not null references wow_collab.messages, recipient_id uuid not null references public.wow_accounts,
 created_at timestamptz not null default now(), primary key(message_id,recipient_id)
);
create index if not exists chat_notifications_age on wow_collab.chat_notifications(created_at);
alter table wow_collab.hidden enable row level security;
alter table wow_collab.chat_notifications enable row level security;
revoke all on wow_collab.hidden,wow_collab.chat_notifications from public,anon,authenticated;
alter table wow_collab.rooms enable row level security;
alter table wow_collab.members enable row level security;
alter table wow_collab.profiles enable row level security;
alter table wow_collab.chat_assets enable row level security;
alter table wow_collab.messages enable row level security;
alter table wow_collab.reactions enable row level security;
alter table wow_collab.stars enable row level security;
revoke all on wow_collab.rooms,wow_collab.members,wow_collab.profiles,wow_collab.chat_assets,wow_collab.messages,wow_collab.reactions,wow_collab.stars from public,anon,authenticated;
revoke all on sequence wow_collab.messages_id_seq from public,anon,authenticated;

create or replace function wow_collab.eligible(a public.wow_accounts) returns boolean language sql stable set search_path='' as $$
 select a.status='active' and (a.expires_at is null or a.expires_at>now()) and (a.role='owner' or 'chat.view'=any(a.permissions))
$$;
create or replace function wow_collab.can_message(p_role text,p_peer_role text) returns boolean language sql immutable set search_path='' as $$
 select p_role='owner' or p_peer_role='owner' or (p_role<>'customer' and p_peer_role<>'customer')
$$;
create or replace function wow_collab.peer(uid uuid,a public.wow_accounts) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.wow_accounts caller where caller.id=uid and caller.workspace_id=a.workspace_id and wow_collab.eligible(a) and
  (a.id=uid or wow_collab.can_message(caller.role,a.role)))
$$;
-- Recheck current roles on reads as well as admission. Older room memberships
-- may have been created before the owner reclassified a staff or customer account.
create or replace function wow_collab.room_allowed(uid uuid,p_role text,r wow_collab.rooms) returns boolean language sql stable set search_path='' as $$
 select case when r.kind<>'direct' then p_role<>'customer' else exists(
   select from wow_collab.members other join public.wow_accounts peer on peer.id=other.account_id
   where other.room_id=r.id and other.account_id<>uid and other.state='active' and peer.workspace_id=r.workspace_id
     and wow_collab.can_message(p_role,peer.role)) end
$$;
create or replace function wow_collab.person(a public.wow_accounts) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',a.id,'name',coalesce((select nullif(p.display_name,'') from wow_collab.profiles p where p.account_id=a.id),a.name),
  'username',a.username,'status',coalesce((select p.status from wow_collab.profiles p where p.account_id=a.id),''),
  'avatar',(select p.avatar from wow_collab.profiles p where p.account_id=a.id),'owner',a.role='owner')
$$;
create or replace function wow_collab.asset_path(a wow_collab.chat_assets) returns text language sql immutable set search_path='' as $$
 select 'chat/'||a.workspace_id||'/'||a.owner_id||'/'||a.id||'/'||a.digest
$$;
create or replace function wow_collab.asset_meta(a wow_collab.chat_assets) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',a.id,'kind',a.kind,'name',a.name,'mime',a.mime,'bytes',a.bytes)
$$;
create or replace function wow_collab.visible(m wow_collab.messages,cutoff bigint,viewer uuid) returns boolean language sql stable set search_path='' as $$
 select m.id>cutoff and not m.deleted and (m.expires_at is null or m.expires_at>now()) and not exists(select from wow_collab.hidden h where h.account_id=viewer and h.message_id=m.id)
$$;
create or replace function wow_collab.shared_file(fid uuid,author uuid,wid uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare result jsonb;
begin
 if fid is null or to_regclass('wow_collab.files') is null then return null; end if;
 select jsonb_build_object('id',f.id,'kind',f.kind,'name',f.name,'mime',f.mime,'bytes',f.bytes,
   'source','files','path',wow_collab.file_path(f)) into result
 from wow_collab.files f join public.wow_accounts a on a.id=f.owner_id and a.workspace_id=f.workspace_id
 where f.id=fid and f.workspace_id=wid and f.owner_id=author and f.state='ready' and not f.archived
 and a.deleted_at is null and wow_collab.eligible(a)
 and (a.role='owner' or array['files.view','files.export']::text[] <@ a.permissions);
 return result;
end $$;
revoke all on function wow_collab.shared_file(uuid,uuid,uuid) from public,anon,authenticated;
create or replace function wow_collab.message_json(m wow_collab.messages,uid uuid,cutoff bigint) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',m.id::text,'roomId',m.room_id,'authorId',m.author_id,'author',(select wow_collab.person(a)->>'name' from public.wow_accounts a where a.id=m.author_id),
  'requestId',case when m.author_id=uid then m.request_id end,'text',m.text_body,'asset',coalesce((select wow_collab.asset_meta(b) from wow_collab.chat_assets b where b.id=m.asset_id and b.state='ready'),case when m.native_file_id is not null then wow_collab.shared_file(m.native_file_id,m.author_id,(select r.workspace_id from wow_collab.rooms r where r.id=m.room_id))-'path' end),
  'createdAt',m.created_at,'editedAt',m.edited_at,'expiresAt',m.expires_at,'forwarded',m.forwarded,'event',m.event,'mentions',m.mentions,
  'reply',(select jsonb_build_object('id',q.id::text,'text',left(q.text_body,160),'author',wow_collab.person(a)->>'name','attachment',q.asset_id is not null or q.native_file_id is not null,'expiresAt',q.expires_at)
   from wow_collab.messages q join public.wow_accounts a on a.id=q.author_id where q.id=m.reply_id and q.room_id=m.room_id and wow_collab.visible(q,cutoff,uid)),
  'starred',exists(select from wow_collab.stars s where s.message_id=m.id and s.account_id=uid),
  'myReaction',(select e.emoji from wow_collab.reactions e where e.message_id=m.id and e.account_id=uid),
  'reactions',coalesce((select jsonb_object_agg(q.emoji,q.n) from (select e.emoji,count(*) n from wow_collab.reactions e where e.message_id=m.id group by e.emoji) q),'{}'))
$$;
create or replace function wow_collab.direct_room(wid uuid,uid uuid,target uuid) returns uuid language plpgsql set search_path='' as $$
declare rid uuid; k text:='dm/'||least(uid,target)||'/'||greatest(uid,target);
begin
 select id into rid from wow_collab.rooms where workspace_id=wid and room_key=k and active;
 if rid is null then
  if exists(select from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id where m.account_id in (uid,target) and r.active and m.state='active' group by m.account_id having count(*)>=250) then raise exception using message='RATE_LIMITED'; end if;
  insert into wow_collab.rooms(workspace_id,kind,room_key,title,creator) values(wid,'direct',k,'',uid) returning id into rid;
  insert into wow_collab.members(room_id,account_id,role) select rid,a.id,case when a.role='owner' then 'owner' else 'member' end from public.wow_accounts a where a.id in (uid,target);
 end if;
 return rid;
end $$;
create or replace function public.wow_chat_push_allowed(p_workspace uuid,p_account uuid,p_room uuid,p_message bigint)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id join public.wow_accounts a on a.id=m.account_id
 join wow_collab.messages msg on msg.room_id=r.id join public.wow_workspaces w on w.id=r.workspace_id
 where r.workspace_id=p_workspace and w.status='active' and r.id=p_room and r.active and m.account_id=p_account and m.state='active'
 and not m.muted and msg.author_id<>p_account and msg.event is null and msg.id=p_message and m.read_id<msg.id and wow_collab.visible(msg,m.cleared_id,p_account)
 and a.workspace_id=r.workspace_id and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,r))
$$;
create or replace function public.wow_chat_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid; wid uuid; ctx jsonb; perm text;
 rid uuid:=(p_data->>'roomId')::uuid; target uuid:=(p_data->>'targetId')::uuid; aid uuid:=(p_data->>'assetId')::uuid;
 mid bigint:=(p_data->>'messageId')::bigint; room wow_collab.rooms; member wow_collab.members; other wow_collab.members; acct public.wow_accounts;
 msg wow_collab.messages; parent_msg wow_collab.messages; source_msg wow_collab.messages; asset wow_collab.chat_assets;
 file_ref uuid:=(p_data->>'fileId')::uuid; shared_file jsonb; items jsonb; people jsonb; prefs jsonb; result jsonb; term text:=coalesce(p_data->>'query','');
 expiry timestamptz; key_id uuid:=(p_data->>'requestId')::uuid; cutoff bigint; mentioned_ids uuid[]; targets uuid[];
 digest text; txt text:=coalesce(p_data->>'text',''); ev text; n integer; used bigint; personal bigint; cursor_id bigint; ttl integer:=60;
begin
 if p_action not in ('init','rooms','people','profile','group','direct','feed','members','member','room.update','room.delete',
 'send','edit','delete','hide','forward','info','react','star','typing','read','draft','prefs','clear','reserve','finish','asset.open','gc','gcAck') then raise exception using message='INVALID_ACTION'; end if;
 perm:=case when p_action in ('delete','room.delete') then 'chat.delete'
 when p_action in ('init','rooms','people','feed','info','members','read','star','hide','prefs','clear','asset.open','gc','gcAck') then 'chat.view' else 'chat.edit' end;
 ctx:=public.wow_actor(uid,sid,null,false,p_action not in ('rooms','people','feed','info','members','asset.open','read','typing','draft','star','react','prefs','clear'));
 wid:=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view' and (ctx#>'{account,permissions}') ? perm) then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='init' then
  select * into acct from public.wow_accounts a where a.workspace_id=wid and a.role='owner' and wow_collab.eligible(a) order by a.created_at,a.id limit 1;
  if acct.id is not null then
   if ctx#>>'{account,role}'<>'customer' then
    select r.id into rid from wow_collab.rooms r where r.workspace_id=wid and r.room_key='team';
    if rid is null then insert into wow_collab.rooms(workspace_id,kind,room_key,title,creator) values(wid,'team','team','',acct.id) returning id into rid; end if;
    insert into wow_collab.members(room_id,account_id,role) values(rid,acct.id,'owner') on conflict do nothing;
    insert into wow_collab.members(room_id,account_id) values(rid,uid) on conflict do nothing;
   end if;
   if acct.id<>uid then perform wow_collab.direct_room(wid,uid,acct.id); end if;
  end if;
  return jsonb_build_object('me',(select wow_collab.person(a) from public.wow_accounts a where a.id=uid));
 elsif p_action='people' then
  select coalesce(jsonb_agg(q.person order by q.n,q.id),'[]') into people from
   (select wow_collab.person(a) person,a.name n,a.id from public.wow_accounts a where a.workspace_id=wid and wow_collab.peer(uid,a)
    and (not coalesce((p_data->>'staffOnly')::boolean,false) or a.role<>'customer')
    and (term='' or strpos(lower(a.username||' '||a.name||' '||(wow_collab.person(a)->>'name')),lower(term))>0)
    order by a.name,a.id limit 100 offset coalesce((p_data->>'offset')::integer,0)) q;
  return jsonb_build_object('people',people);
 elsif p_action='rooms' then
  select coalesce(jsonb_agg(q.obj order by q.last_id desc nulls last,q.id),'[]') into result from (
   select r.id,last_msg.id last_id,jsonb_build_object('id',r.id,'kind',r.kind,'name',coalesce(nullif(r.title,''),peer.person->>'name',''),
    'emoji',r.emoji,'description',r.description,'avatar',r.avatar,'peer',peer.person,'role',m.role,'muted',m.muted,'archived',m.archived,
    'unread',(select count(*) from wow_collab.messages x where x.room_id=r.id and x.author_id<>uid and x.id>m.read_id and wow_collab.visible(x,m.cleared_id,uid)),
    'last',case when last_msg.id is not null then jsonb_build_object('id',last_msg.id::text,'text',left(last_msg.text_body,140),'event',last_msg.event,
    'attachment',last_msg.asset_id is not null or last_msg.native_file_id is not null,'at',last_msg.created_at,'expiresAt',last_msg.expires_at) end) obj
   from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id
   left join lateral (select wow_collab.person(a) person from wow_collab.members p join public.wow_accounts a on a.id=p.account_id
    where r.kind='direct' and p.room_id=r.id and p.account_id<>uid limit 1) peer on true
   left join lateral (select x.* from wow_collab.messages x where x.room_id=r.id and wow_collab.visible(x,m.cleared_id,uid) order by x.id desc limit 1) last_msg on true
   where m.account_id=uid and m.state='active' and r.active and r.workspace_id=wid and wow_collab.room_allowed(uid,ctx#>>'{account,role}',r)) q;
  return jsonb_build_object('rooms',result);
 elsif p_action='direct' then
  if target=uid or not exists(select from public.wow_accounts a where a.id=target and wow_collab.peer(uid,a)) then raise exception using message='ACCESS_DENIED'; end if;
  return jsonb_build_object('roomId',wow_collab.direct_room(wid,uid,target));
 elsif p_action='group' then
  if ctx#>>'{account,role}'='customer' then raise exception using message='ACCESS_DENIED'; end if;
  if (select count(*) from wow_collab.rooms r where r.creator=uid and r.kind='group' and r.active)>=100 then raise exception using message='RATE_LIMITED'; end if;
  targets:=array(select distinct val::uuid from jsonb_array_elements_text(p_data->'members') val where val::uuid<>uid);
  if (select count(*) from wow_collab.rooms r where r.creator=uid and r.kind='group' and r.created_at>now()-interval '1 hour')>=30 or
   exists(select from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id where (m.account_id=uid or m.account_id=any(targets)) and r.active and m.state='active' group by m.account_id having count(*)>=250) then raise exception using message='RATE_LIMITED'; end if;
  if cardinality(targets)>98 or (select count(*) from public.wow_accounts a where a.id=any(targets) and a.role<>'customer' and wow_collab.peer(uid,a))<>cardinality(targets) then raise exception using message='ACCESS_DENIED'; end if;
  insert into wow_collab.rooms(workspace_id,kind,title,description,emoji,creator) values(wid,'group',p_data->>'name',coalesce(p_data->>'description',''),coalesce(p_data->>'emoji',''),uid) returning id into rid;
  insert into wow_collab.members(room_id,account_id,role) values(rid,uid,'owner');
  insert into wow_collab.members(room_id,account_id) select rid,t from unnest(targets) t;
  insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'created');
  return jsonb_build_object('roomId',rid);
 elsif p_action='profile' then
  if aid is not null and not exists(select from wow_collab.chat_assets b where b.id=aid and b.owner_id=uid and b.purpose='profile' and b.state='ready') then raise exception using message='ACCESS_DENIED'; end if;
  insert into wow_collab.profiles(account_id,display_name,status,avatar) values(uid,p_data->>'name',p_data->>'status',aid)
   on conflict(account_id) do update set display_name=excluded.display_name,status=excluded.status,avatar=excluded.avatar;
  update wow_collab.chat_assets b set linked=true where b.id=aid;
  return jsonb_build_object('me',(select wow_collab.person(a) from public.wow_accounts a where a.id=uid));
 elsif p_action in ('gc','gcAck') then
  if p_action='gcAck' then update wow_collab.chat_assets b set state='removed' where b.id=aid and b.workspace_id=wid and b.state='trash'
   and not exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.asset_path(b)); return '{}'; end if;
  delete from wow_collab.chat_notifications q where q.workspace_id=wid and q.created_at<now()-interval '1 day';
  update wow_collab.messages x set deleted=true,text_body='',asset_id=null,mentions='{}' where x.id in
   (select y.id from wow_collab.messages y join wow_collab.rooms r on r.id=y.room_id where r.workspace_id=wid and not y.deleted and (not r.active or y.expires_at<=now()) order by y.id limit 250);
  update wow_collab.chat_assets b set state='trash' where b.id in (select z.id from wow_collab.chat_assets z where z.workspace_id=wid and z.state in ('ready','pending')
   and (z.linked or z.created_at<now()-interval '1 day') and coalesce(z.upload_until,z.created_at)<=now()
   and not exists(select from wow_collab.messages x where x.asset_id=z.id and not x.deleted)
   and not exists(select from wow_collab.profiles p where p.avatar=z.id) and not exists(select from wow_collab.rooms r where r.avatar=z.id and r.active)
   and not exists(select from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id where m.wallpaper_asset=z.id and r.active and m.state='active') limit 30);
  select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'path',j.path)),'[]') into items from
   (select b.id,wow_collab.asset_path(b) path from wow_collab.chat_assets b where b.workspace_id=wid and b.state='trash' order by b.created_at limit 20) j;
  return jsonb_build_object('objects',items);
 end if;

 -- Any action addressing a room must pass this lookup, including attachment signing and forwards.
 if rid is not null then
  select * into room from wow_collab.rooms r where r.id=rid and r.workspace_id=wid and r.active and wow_collab.room_allowed(uid,ctx#>>'{account,role}',r);
  select * into member from wow_collab.members m where m.room_id=rid and m.account_id=uid and m.state='active';
  if room.id is null or member.account_id is null then raise exception using message='ACCESS_DENIED'; end if;
 elsif not ((p_action='asset.open' and p_data->>'purpose'='profile') or (p_action='reserve' and p_data->>'purpose'='profile') or p_action='finish') then raise exception using message='ACCESS_DENIED'; end if;

 if p_action='reserve' then
  if p_data->>'purpose'='room' and (member.role not in ('owner','moderator') or room.kind='direct') then raise exception using message='ACCESS_DENIED'; end if;
  if p_data->>'purpose'<>'message' and p_data->>'kind'<>'image' then raise exception using message='INVALID_MEDIA'; end if;
  select * into asset from wow_collab.chat_assets b where b.owner_id=uid and b.request_id=key_id;
  if asset.id is not null then
   if asset.digest<>p_data->>'digest' or asset.room_id is distinct from rid or asset.purpose<>p_data->>'purpose' or asset.name<>p_data->>'name'
     or asset.state in ('trash','removed') or (asset.state='pending' and asset.created_at<=now()-interval '1 day')
     then raise exception using message='IDEMPOTENCY_MISMATCH'; end if;
   if asset.state='pending' then update wow_collab.chat_assets set upload_until=now()+interval '15 minutes' where id=asset.id; end if;
  else
   select coalesce(sum(b.bytes),0),coalesce(sum(b.bytes) filter(where b.owner_id=uid),0) into used,personal from wow_collab.chat_assets b where b.workspace_id=wid and b.state<>'removed';
   if used+(p_data->>'bytes')::int>2147483648 or personal+(p_data->>'bytes')::int>268435456 then raise exception using message='INVALID_STORAGE_QUOTA'; end if;
   if (select count(*) from wow_collab.chat_assets b where b.owner_id=uid and b.created_at>now()-interval '1 hour')>=200 then raise exception using message='RATE_LIMITED'; end if;
   insert into wow_collab.chat_assets(workspace_id,owner_id,room_id,request_id,purpose,name,kind,mime,bytes,digest)
    values(wid,uid,rid,key_id,p_data->>'purpose',p_data->>'name',p_data->>'kind',p_data->>'mime',(p_data->>'bytes')::int,p_data->>'digest') returning * into asset;
  end if;
  return jsonb_build_object('id',asset.id,'path',wow_collab.asset_path(asset),'ready',asset.state='ready');
 elsif p_action='finish' then
  update wow_collab.chat_assets b set state='ready' where b.id=aid and b.owner_id=uid and b.workspace_id=wid and b.room_id is not distinct from rid and b.state in ('pending','ready') returning * into asset;
  if asset.id is null then raise exception using message='ACCESS_DENIED'; end if;
  return jsonb_build_object('asset',wow_collab.asset_meta(asset));
 elsif p_action='asset.open' then
  if p_data->>'purpose'='profile' then
   select p.avatar into aid from wow_collab.profiles p join public.wow_accounts a on a.id=p.account_id where a.id=target and wow_collab.peer(uid,a);
  elsif p_data->>'purpose'='wallpaper' then aid:=member.wallpaper_asset;
  elsif p_data->>'purpose'='room' then aid:=room.avatar;
  else
   select * into msg from wow_collab.messages m where m.id=mid and m.room_id=rid and wow_collab.visible(m,member.cleared_id,uid);
   aid:=msg.asset_id;
   if msg.expires_at is not null then ttl:=least(ttl,floor(extract(epoch from msg.expires_at-clock_timestamp()))::integer); end if;
  end if;
  if msg.native_file_id is not null then
   shared_file:=wow_collab.shared_file(msg.native_file_id,msg.author_id,wid);
   if shared_file is null or ttl<1 then raise exception using message='ACCESS_DENIED'; end if;
   return shared_file||jsonb_build_object('ttl',ttl);
  end if;
  select * into asset from wow_collab.chat_assets b where b.id=aid and b.workspace_id=wid and b.state='ready';
  if asset.id is null or ttl<1 then raise exception using message='ACCESS_DENIED'; end if;
  return jsonb_build_object('path',wow_collab.asset_path(asset),'mime',asset.mime,'name',asset.name,'ttl',ttl);
 elsif p_action='feed' then
  prefs:=jsonb_build_object('muted',member.muted,'archived',member.archived,'draft',member.draft,'wallpaper',member.wallpaper,
   'wallpaperAsset',member.wallpaper_asset,'disappearing',member.disappearing,'readId',member.read_id::text,'role',member.role);
  select coalesce(jsonb_agg(q.person order by q.name),'[]') into people from (
   select wow_collab.person(a) person,a.name from wow_collab.members m join public.wow_accounts a on a.id=m.account_id where m.room_id=rid
    and m.state='active' and m.account_id<>uid and m.typing_until>now() and wow_collab.eligible(a)) q;
  with page as materialized (select x.* from wow_collab.messages x left join wow_collab.chat_assets b on b.id=x.asset_id where x.room_id=rid and wow_collab.visible(x,member.cleared_id,uid)
   and (p_data->>'before' is null or x.id<(p_data->>'before')::bigint) and (term='' or strpos(lower(x.text_body),lower(term))>0 or strpos(lower(b.name),lower(term))>0)
   and (not coalesce((p_data->>'starred')::boolean,false) or exists(select from wow_collab.stars s where s.message_id=x.id and s.account_id=uid))
   and (not coalesce((p_data->>'mentioned')::boolean,false) or uid=any(x.mentions))
   and (p_data->>'kind' is null or coalesce(b.kind,wow_collab.shared_file(x.native_file_id,x.author_id,wid)->>'kind')=p_data->>'kind' or (p_data->>'kind'='files' and coalesce(b.kind,wow_collab.shared_file(x.native_file_id,x.author_id,wid)->>'kind') in ('document','archive','other','pdf')) or (p_data->>'kind'='links' and x.text_body ~* 'https?://'))
   order by x.id desc limit 51),
   shown as (select id from page order by id desc limit 50)
  select jsonb_build_object('messages',coalesce((select jsonb_agg(wow_collab.message_json(m,uid,member.cleared_id) order by m.id)
   from shown s join wow_collab.messages m on m.id=s.id),'[]'),'more',(select count(*)>50 from page),'prefs',prefs,'typing',people,
   'readByPeer',coalesce((select max(m.read_id)::text from wow_collab.members m where m.room_id=rid and m.account_id<>uid and m.state='active'),'0')) into result;
  return result;
 elsif p_action='members' then
  select coalesce(jsonb_agg(q.person order by q.name,q.id),'[]') into people from
   (select wow_collab.person(a)||jsonb_build_object('role',m.role,'state',m.state) person,a.name,a.id from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
    where m.room_id=rid and (m.state='active' or (member.role in ('owner','moderator') and m.state='banned')) and wow_collab.eligible(a)) q;
  return jsonb_build_object('members',people);
 elsif p_action='member' then
  if room.kind='direct' or member.role not in ('owner','moderator') or target=uid then raise exception using message='ACCESS_DENIED'; end if;
  select * into acct from public.wow_accounts a where a.id=target and a.workspace_id=wid and wow_collab.eligible(a);
  if acct.id is null then raise exception using message='ACCESS_DENIED'; end if;
  select * into other from wow_collab.members m where m.room_id=rid and m.account_id=target;
  ev:=p_data->>'operation';
  if acct.role='customer' and ev in ('add','unban','promote') then raise exception using message='ACCESS_DENIED'; end if;
  if other.role='owner' or (other.role='moderator' and member.role<>'owner') or (ev in ('promote','demote') and member.role<>'owner') then raise exception using message='ACCESS_DENIED'; end if;
  if ev in ('add','unban') and (select count(*) from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id where m.account_id=target and m.state='active' and r.active)>=250 then raise exception using message='RATE_LIMITED'; end if;
  if ev='add' then
   if not wow_collab.peer(uid,acct) or other.state in ('active','banned') or (select count(*) from wow_collab.members m where m.room_id=rid and m.state='active')>=100 then raise exception using message='ACCESS_DENIED'; end if;
   select coalesce(max(x.id),0) into cutoff from wow_collab.messages x where x.room_id=rid;
   insert into wow_collab.members(room_id,account_id,cleared_id,read_id) values(rid,target,cutoff,cutoff) on conflict(room_id,account_id) do update set state='active',role='member',cleared_id=excluded.cleared_id,read_id=excluded.read_id;
  elsif ev='unban' and other.state='banned' then
   select coalesce(max(x.id),0) into cutoff from wow_collab.messages x where x.room_id=rid;
   update wow_collab.members m set state='active',role='member',cleared_id=cutoff,read_id=cutoff where m.room_id=rid and m.account_id=target;
  elsif ev in ('remove','ban') and other.state='active' then update wow_collab.members m set state=case when ev='ban' then 'banned' else 'removed' end,role='member',draft='',typing_until=null,wallpaper_asset=null,wallpaper='plain' where m.room_id=rid and m.account_id=target;
  elsif ev in ('promote','demote') and other.state='active' then update wow_collab.members m set role=case when ev='promote' then 'moderator' else 'member' end where m.room_id=rid and m.account_id=target;
  else raise exception using message='INVALID_CHANGE'; end if;
  insert into wow_collab.messages(room_id,author_id,event,text_body) values(rid,uid,ev,wow_collab.person(acct)->>'name'); return '{}';
 elsif p_action='room.update' then
  if room.kind='direct' or member.role not in ('owner','moderator') then raise exception using message='ACCESS_DENIED'; end if;
  if aid is not null and not exists(select from wow_collab.chat_assets b where b.id=aid and b.purpose='room' and b.room_id=rid and b.state='ready' and (b.owner_id=uid or b.id=room.avatar)) then raise exception using message='ACCESS_DENIED'; end if;
  update wow_collab.rooms r set title=p_data->>'name',description=p_data->>'description',emoji=p_data->>'emoji',avatar=aid where r.id=rid;
  update wow_collab.chat_assets b set linked=true where b.id=aid;
  insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'renamed'); return '{}';
 elsif p_action='room.delete' then
  if room.kind<>'group' or member.role<>'owner' then raise exception using message='ACCESS_DENIED'; end if;
  update wow_collab.rooms set active=false where id=rid; return '{}';
 end if;
 if p_action in ('typing','draft','prefs','clear') then
  if p_action='typing' then update wow_collab.members m set typing_until=case when (p_data->>'typing')::boolean then now()+interval '7 seconds' end where m.room_id=rid and m.account_id=uid;
  elsif p_action='draft' then update wow_collab.members m set draft=txt where m.room_id=rid and m.account_id=uid;
  elsif p_action='clear' then
   select coalesce(max(x.id),0) into cutoff from wow_collab.messages x where x.room_id=rid;
   update wow_collab.members m set cleared_id=greatest(m.cleared_id,cutoff),read_id=greatest(m.read_id,cutoff),draft='' where m.room_id=rid and m.account_id=uid;
  else
   if p_data ? 'wallpaper' and p_data->>'wallpaper'='custom' and not exists(select from wow_collab.chat_assets b where b.id=aid and b.owner_id=uid and b.room_id=rid and b.purpose='wallpaper' and b.state='ready') then raise exception using message='ACCESS_DENIED'; end if;
   update wow_collab.members m set muted=coalesce((p_data->>'muted')::boolean,m.muted),archived=coalesce((p_data->>'archived')::boolean,m.archived),
    disappearing=coalesce(p_data->>'disappearing',m.disappearing),wallpaper=coalesce(p_data->>'wallpaper',m.wallpaper),
    wallpaper_asset=case when p_data ? 'wallpaper' then case when p_data->>'wallpaper'='custom' then aid end else m.wallpaper_asset end where m.room_id=rid and m.account_id=uid;
   update wow_collab.chat_assets b set linked=true where b.id=aid and b.owner_id=uid and b.room_id=rid and b.purpose='wallpaper';
  end if; return '{}';
 end if;
 if p_action in ('send','forward') then
  digest:=md5((p_data-array['userId','sessionId'])::text);
  select * into msg from wow_collab.messages x where x.author_id=uid and x.request_id=key_id;
  if msg.id is not null then
   if msg.request_hash<>digest then raise exception using message='IDEMPOTENCY_MISMATCH'; end if;
   return jsonb_build_object('id',msg.id::text);
  end if;
  if (select count(*) from wow_collab.messages x where x.author_id=uid and x.created_at>now()-interval '1 minute')>=90 then raise exception using message='RATE_LIMITED'; end if;
  expiry:=case member.disappearing when '24h' then now()+interval '1 day' when '7d' then now()+interval '7 days' when '30d' then now()+interval '30 days' end;
  if p_action='forward' then
   select * into source_msg from wow_collab.messages x where x.id=mid and x.room_id=(p_data->>'sourceRoomId')::uuid and x.event is null and exists(
    select from wow_collab.members sm join wow_collab.rooms sr on sr.id=sm.room_id where sm.room_id=x.room_id and sm.account_id=uid and sm.state='active'
     and sr.active and sr.workspace_id=wid and wow_collab.room_allowed(uid,ctx#>>'{account,role}',sr) and wow_collab.visible(x,sm.cleared_id,uid));
   if source_msg.id is null or source_msg.native_file_id is not null then raise exception using message='ACCESS_DENIED'; end if;
   aid:=source_msg.asset_id; txt:=source_msg.text_body; expiry:=least(expiry,source_msg.expires_at);
  else
   if mid is not null then select * into parent_msg from wow_collab.messages x where x.room_id=rid and x.id=mid and wow_collab.visible(x,member.cleared_id,uid);
    if parent_msg.id is null then raise exception using message='ACCESS_DENIED'; end if; end if;
   if aid is not null and not exists(select from wow_collab.chat_assets b where b.id=aid and b.owner_id=uid and b.room_id=rid and b.purpose='message' and b.state='ready' and not b.linked) then raise exception using message='ACCESS_DENIED'; end if;
  end if;
  if file_ref is not null and (p_action<>'send' or aid is not null or wow_collab.shared_file(file_ref,uid,wid) is null) then raise exception using message='ACCESS_DENIED'; end if;
  if txt='' and aid is null and file_ref is null then raise exception using message='INVALID_MESSAGE'; end if;
  select coalesce(array_agg(a.id),'{}') into mentioned_ids from public.wow_accounts a join wow_collab.members m on a.id=m.account_id where
    m.room_id=rid and m.state='active' and wow_collab.eligible(a) and a.username=any(array(select hit[2] from regexp_matches(lower(txt),'(^|[^[:alnum:]_.-])@([[:alnum:]_.-]+)','g') hit));
  insert into wow_collab.messages(room_id,author_id,request_id,request_hash,text_body,asset_id,native_file_id,reply_id,forwarded,expires_at,mentions)
   values(rid,uid,key_id,digest,txt,aid,file_ref,parent_msg.id,p_action='forward',expiry,mentioned_ids) returning * into msg;
  update wow_collab.chat_assets b set linked=true where b.id=aid;
  update wow_collab.members m set draft=case when m.draft=txt then '' else m.draft end,typing_until=null where m.room_id=rid and m.account_id=uid and p_action='send';
  insert into wow_collab.chat_notifications(workspace_id,room_id,message_id,recipient_id)
   select wid,rid,msg.id,m.account_id from wow_collab.members m where m.room_id=rid and public.wow_chat_push_allowed(wid,m.account_id,rid,msg.id)
   on conflict do nothing;
  return jsonb_build_object('id',msg.id::text);
 end if;
 select * into msg from wow_collab.messages x where x.id=mid and x.room_id=rid and wow_collab.visible(x,member.cleared_id,uid);
 if msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='read' then
  update wow_collab.members m set read_id=mid,read_at=now() where m.room_id=rid and m.account_id=uid and m.read_id<mid;
 elsif p_action='edit' then
  if msg.author_id<>uid or msg.event is not null or msg.forwarded or (member.role='member' and msg.created_at<now()-interval '30 minutes') then raise exception using message='ACCESS_DENIED'; end if;
  if txt='' and msg.asset_id is null and msg.native_file_id is null then raise exception using message='INVALID_MESSAGE'; end if;
  select coalesce(array_agg(a.id),'{}') into mentioned_ids from public.wow_accounts a join wow_collab.members m on a.id=m.account_id where
    m.room_id=rid and m.state='active' and wow_collab.eligible(a) and a.username=any(array(select hit[2] from regexp_matches(lower(txt),'(^|[^[:alnum:]_.-])@([[:alnum:]_.-]+)','g') hit));
  update wow_collab.messages set text_body=txt,mentions=mentioned_ids,edited_at=now() where id=mid;
 elsif p_action='delete' then
  if msg.event is not null or (member.role='member' and (msg.author_id<>uid or msg.created_at<now()-interval '60 minutes')) then raise exception using message='ACCESS_DENIED'; end if;
  update wow_collab.messages set deleted=true,text_body='',asset_id=null,mentions='{}' where id=mid;
  delete from wow_collab.reactions where message_id=mid; delete from wow_collab.stars where message_id=mid;
 elsif p_action='hide' then
  insert into wow_collab.hidden(account_id,message_id) values(uid,mid) on conflict do nothing;
 elsif p_action='star' then
  if (p_data->>'active')::boolean then insert into wow_collab.stars values(mid,uid) on conflict do nothing;
  else delete from wow_collab.stars where message_id=mid and account_id=uid; end if;
 elsif p_action='react' then
  if nullif(p_data->>'emoji','') is null then delete from wow_collab.reactions where message_id=mid and account_id=uid;
  else insert into wow_collab.reactions values(mid,uid,p_data->>'emoji') on conflict(message_id,account_id) do update set emoji=excluded.emoji; end if;
 elsif p_action='info' then
  select coalesce(jsonb_agg(jsonb_build_object('name',wow_collab.person(a)->>'name','at',m.read_at) order by m.read_at),'[]') into people
   from wow_collab.members m join public.wow_accounts a on a.id=m.account_id where m.room_id=rid and m.state='active' and m.account_id<>msg.author_id and m.read_id>=mid and m.cleared_id<mid;
  select coalesce(jsonb_agg(jsonb_build_object('name',wow_collab.person(a)->>'name','emoji',e.emoji) order by a.name),'[]') into items
   from wow_collab.reactions e join public.wow_accounts a on a.id=e.account_id where e.message_id=mid;
  return jsonb_build_object('readers',people,'reactions',items);
 else raise exception using message='INVALID_ACTION'; end if;
 return '{}';
end $$;
revoke all on all functions in schema wow_collab from public,anon,authenticated;
revoke all on function public.wow_chat_service(text,jsonb), public.wow_chat_push_allowed(uuid,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.wow_chat_service(text,jsonb),public.wow_chat_push_allowed(uuid,uuid,uuid,bigint) to service_role;



-- Source: modules/voice-calls.sql
-- WOW Mark Robot: audio/video calls isolated from all existing text chat tables.
-- Private Supabase Realtime Broadcast/Presence carries only ephemeral signaling.
-- This migration is additive to the live production schema (the earlier PR219
-- draft is not in main); keep an offline backup before applying.

create schema if not exists wow_voice;
revoke all on schema wow_voice from public,anon,authenticated;
create table if not exists wow_voice.calls (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.wow_workspaces(id),
 room_id uuid not null references wow_collab.rooms(id),
 caller_id uuid not null references public.wow_accounts(id),
 kind text not null check(kind in ('audio','video')),
 status text not null default 'ringing' check(status in ('ringing','active','completed','missed','declined')),
 created_at timestamptz not null default now(),
 ring_until timestamptz not null default (now()+interval '40 seconds'),
 expires_at timestamptz not null default (now()+interval '40 seconds'),
 started_at timestamptz,
 ended_at timestamptz
);
create table if not exists wow_voice.participants (
 call_id uuid not null references wow_voice.calls(id) on delete cascade,
 account_id uuid not null references public.wow_accounts(id),
 status text not null check(status in ('invited','joined','declined','left')),
 joined_at timestamptz,
 left_at timestamptz,
 primary key(call_id,account_id)
);
create index if not exists wow_voice_inbox on wow_voice.participants(account_id,status,call_id);
create index if not exists wow_voice_room_history on wow_voice.calls(room_id,created_at desc);
create index if not exists wow_voice_expiry on wow_voice.calls(status,expires_at);
alter table wow_voice.calls enable row level security;
alter table wow_voice.participants enable row level security;
revoke all on wow_voice.calls,wow_voice.participants from public,anon,authenticated;
-- The functions enforce per-account authorization, never expose base tables.

create or replace function public.wow_voice_service(p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid; sid uuid; wid uuid; ctx jsonb; rid uuid; cid uuid; cal wow_voice.calls;
 requested text; member_role text; actor_role text; n integer; items jsonb; participants jsonb;
begin
 if jsonb_typeof(p_data)<>'object' or p_action not in
 ('start','inbox','status','accept','decline','leave','end','heartbeat','connected','history') then
   raise exception using message='INVALID_VOICE_REQUEST',errcode='P0001';
 end if;
 uid:=(p_data->>'userId')::uuid;sid:=(p_data->>'sessionId')::uuid;
 if uid is null or sid is null then raise exception using message='AUTH_REQUIRED',errcode='P0001';end if;
 ctx:=public.wow_actor(uid,sid,null,false,false);wid:=(ctx->>'workspaceId')::uuid;
 actor_role:=ctx#>>'{account,role}';
 if actor_role<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view'
  and (ctx#>'{account,permissions}') ? 'chat.edit') then
   raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
 -- Server expiration is independent of open browsers and never deletes call history.
 update wow_voice.calls c set status=case when c.status='ringing' then 'missed'
  when c.started_at is not null then 'completed' else 'missed' end,ended_at=now()
 where c.workspace_id=wid and c.status in ('ringing','active') and c.expires_at<=now();

 update wow_voice.participants p set status='left',left_at=now()
 from wow_voice.calls c where c.id=p.call_id and c.workspace_id=wid
   and c.status='active' and c.ring_until<=now() and p.status='invited';

 if p_action='start' then
   rid:=(p_data->>'roomId')::uuid;requested:=p_data->>'kind';
   if rid is null or requested not in ('audio','video') then
     raise exception using message='INVALID_VOICE_REQUEST',errcode='P0001';end if;
   select r.kind,m.role into requested,member_role
   from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
   where r.id=rid and r.workspace_id=wid and r.active and r.kind in ('direct','group')
     and wow_collab.room_allowed(uid,actor_role,r);
   if requested is null or (requested='group' and actor_role='customer') then
     raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   -- Only all currently eligible chat members may be invited; limit mesh calls.
   select count(*) into n from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
    where m.room_id=rid and m.state='active' and wow_collab.eligible(a)
      and (a.role='owner' or ('chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)));
   if n<2 or n>4 or (requested='direct' and n<>2) or
     exists(select from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
      where m.room_id=rid and m.state='active' and (not wow_collab.eligible(a) or
       (a.role<>'owner' and not ('chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)))))
     then raise exception using message='VOICE_PARTICIPANTS_UNAVAILABLE',errcode='P0001';end if;
   perform pg_advisory_xact_lock(hashtext('wow-voice:'||wid::text));
   if exists(select from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id
      where c.workspace_id=wid and c.status in ('ringing','active') and p.status in ('invited','joined') and p.account_id in
        (select m.account_id from wow_collab.members m where m.room_id=rid and m.state='active'))
     then raise exception using message='VOICE_BUSY',errcode='P0001';end if;
   insert into wow_voice.calls(workspace_id,room_id,caller_id,kind)
    values(wid,rid,uid,p_data->>'kind') returning * into cal;
   insert into wow_voice.participants(call_id,account_id,status,joined_at)
    select cal.id,m.account_id,case when m.account_id=uid then 'joined' else 'invited' end,
      case when m.account_id=uid then now() end
    from wow_collab.members m where m.room_id=rid and m.state='active';
   cid:=cal.id;
 elsif p_action='inbox' then
   select coalesce(jsonb_agg(v.item order by v.created_at desc),'[]') into items from (
     select c.created_at,jsonb_build_object('id',c.id,'roomId',c.room_id,'kind',c.kind,'status',c.status,
      'callerId',c.caller_id,'callerName',a.name,'participantStatus',p.status,'expiresAt',c.expires_at) item
     from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id
     join public.wow_accounts a on a.id=c.caller_id
     join wow_collab.rooms r on r.id=c.room_id and r.active and r.workspace_id=wid
     join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
     where c.workspace_id=wid and p.account_id=uid and p.status in ('invited','joined')
      and c.status in ('ringing','active') and wow_collab.room_allowed(uid,actor_role,r)
     order by c.created_at desc limit 4
   ) v;
   return jsonb_build_object('calls',items);
 elsif p_action='history' then
   rid:=(p_data->>'roomId')::uuid;
   if not exists(select from wow_collab.rooms r join wow_collab.members m
    on m.room_id=r.id and m.account_id=uid and m.state='active'
    where r.id=rid and r.workspace_id=wid and r.active and wow_collab.room_allowed(uid,actor_role,r))
    then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   select coalesce(jsonb_agg(j.item order by j.created_at),'[]') into items from (
    select c.created_at,jsonb_build_object('id',c.id,'roomId',c.room_id,'kind',c.kind,
     'status',c.status,'callerId',c.caller_id,'startedAt',c.started_at,'endedAt',c.ended_at,
     'createdAt',c.created_at,'durationSeconds',case when c.started_at is not null
       then greatest(0,extract(epoch from coalesce(c.ended_at,now())-c.started_at)::int) else 0 end) item
    from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id and p.account_id=uid
    where c.room_id=rid and c.workspace_id=wid and c.status not in ('ringing','active')
    order by c.created_at desc limit 30
   ) j;
   return jsonb_build_object('history',items);
 end if;

 -- Every call action re-checks both the signed-in member and the current room.
 cid:=coalesce(cid,(p_data->>'callId')::uuid);
 if cid is null then raise exception using message='INVALID_VOICE_REQUEST',errcode='P0001';end if;
 select * into cal from wow_voice.calls c
   where c.id=cid and c.workspace_id=wid and exists
     (select from wow_voice.participants p where p.call_id=c.id and p.account_id=uid)
   for update;
 if cal.id is null or not exists(
    select from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id
    where r.id=cal.room_id and r.active and r.workspace_id=wid
      and m.account_id=uid and m.state='active' and wow_collab.room_allowed(uid,actor_role,r))
  then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
 if p_action in ('accept','decline') then
   if not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.status='invited')
      or cal.status not in ('ringing','active') or cal.ring_until<=now() then
     raise exception using message='VOICE_CALL_UNAVAILABLE',errcode='P0001';end if;
   update wow_voice.participants p set status=case when p_action='accept' then 'joined' else 'declined' end,
     joined_at=case when p_action='accept' then now() else p.joined_at end,
     left_at=case when p_action='decline' then now() else p.left_at end
     where p.call_id=cid and p.account_id=uid;
   if p_action='accept' then
     update wow_voice.calls c set status='active',expires_at=least(c.created_at+interval '2 hours',now()+interval '50 seconds')
       where c.id=cid;
   end if;
 elsif p_action in ('end','leave') then
   if p_action='end' and uid=cal.caller_id then
      update wow_voice.participants p set status='left',left_at=now()
       where p.call_id=cid and p.status in ('invited','joined');
   else
      update wow_voice.participants p set status='left',left_at=now() where p.call_id=cid and p.account_id=uid and p.status in ('invited','joined');
   end if;
 elsif p_action='connected' then
   if cal.status<>'active' or not exists(
     select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.status='joined')
     then raise exception using message='VOICE_CALL_UNAVAILABLE',errcode='P0001';end if;
   update wow_voice.calls c set started_at=coalesce(c.started_at,now()) where c.id=cid;
 elsif p_action='heartbeat' then
   if cal.status<>'active' or not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.status='joined')
     then raise exception using message='VOICE_CALL_UNAVAILABLE',errcode='P0001';end if;
   update wow_voice.calls c set expires_at=least(c.created_at+interval '2 hours',now()+interval '50 seconds') where c.id=cid;
 elsif p_action<>'start' and p_action<>'status' then
   raise exception using message='INVALID_VOICE_REQUEST',errcode='P0001';
 end if;
 -- Never keep a call active without at least two accepted participants, or after
 -- all invitations have been rejected. A participant can always hang up.
 if p_action in ('decline','end','leave') then
   if (select count(*) from wow_voice.participants p where p.call_id=cid and p.status='joined')<2
     and not exists(select from wow_voice.participants p where p.call_id=cid and p.status='invited') then
      update wow_voice.calls c set status=case when c.started_at is not null then 'completed'
       when p_action='decline' then 'declined' else 'missed' end,ended_at=now() where c.id=cid and c.status in ('ringing','active');
   elsif p_action='end' and uid=cal.caller_id then
      update wow_voice.calls c set status=case when c.started_at is not null then 'completed' else 'missed' end,ended_at=now()
       where c.id=cid and c.status in ('ringing','active');
   end if;
 end if;
 select * into cal from wow_voice.calls c where c.id=cid;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.account_id,'name',a.name,'status',p.status)
   order by p.joined_at nulls last,a.name),'[]') into participants
   from wow_voice.participants p join public.wow_accounts a on a.id=p.account_id where p.call_id=cid;
 return jsonb_build_object('id',cal.id,'roomId',cal.room_id,'callerId',cal.caller_id,'kind',cal.kind,
   'status',cal.status,'createdAt',cal.created_at,'startedAt',cal.started_at,'endedAt',cal.ended_at,
   'expiresAt',cal.expires_at,'participants',participants);
end $$;
revoke all on function public.wow_voice_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_voice_service(text,jsonb) to service_role;

-- RLS authorization for private Broadcast and Presence.
-- These policies authorize the LIVE JWT user/session, never a client-supplied ID
-- or mutable user_metadata. They do not open any other Realtime topic.
create schema if not exists private_voice;
revoke all on schema private_voice from public,anon,authenticated;
grant usage on schema private_voice to authenticated;
-- A private non-API helper is callable only by Realtime RLS; its own body
-- verifies Auth and WOW session, account role, room, and active call.
create or replace function private_voice.allowed()
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
 principal_id uuid:=(select auth.uid()); token jsonb:=(select auth.jwt());
 principal_session uuid; current_topic text:=realtime.topic(); target_room uuid; target_call uuid;
begin
 if principal_id is null or token->>'session_id' is null or
   (current_topic !~ '^wow-call-room:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and current_topic !~ '^wow-call:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')
   then return false;end if;
 principal_session:=(token->>'session_id')::uuid;
 if not exists(select from public.wow_accounts a
  join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
  join public.wow_sessions s on s.account_id=a.id and s.session_id=principal_session and s.closed_at is null and s.session_version=a.session_version
  join auth.sessions z on z.id=principal_session and z.user_id=a.id and (z.not_after is null or z.not_after>now())
  where a.id=principal_id and a.status='active' and a.deleted_at is null
   and (a.expires_at is null or a.expires_at>now())
   and (a.role='owner' or (s.started_at>now()-interval '8 hours' and s.last_active_at>now()-interval '30 minutes'))
   and (a.role='owner' or ('chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions))))
   then return false;end if;
 if left(current_topic,14)='wow-call-room:' then
   target_room:=substring(current_topic from 15)::uuid;
   return exists(select from wow_collab.rooms r
     join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
     join public.wow_accounts a on a.id=principal_id and a.workspace_id=r.workspace_id
     where r.id=target_room and r.active and wow_collab.room_allowed(principal_id,a.role,r));
 end if;
 target_call:=substring(current_topic from 10)::uuid;
 return exists(select from wow_voice.calls c
   join wow_voice.participants p on p.call_id=c.id and p.account_id=principal_id and p.status='joined'
   join wow_collab.rooms r on r.id=c.room_id and r.active
   join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
   join public.wow_accounts a on a.id=principal_id and a.workspace_id=c.workspace_id
   where c.id=target_call and c.status='active' and c.expires_at>now()
    and wow_collab.room_allowed(principal_id,a.role,r));
exception when invalid_text_representation then return false;
end $$;
revoke all on function private_voice.allowed() from public,anon,authenticated;
grant execute on function private_voice.allowed() to authenticated;
do $wow_policies$
begin
 if not exists(select from pg_policies where schemaname='realtime' and tablename='messages'
   and policyname='wow call Realtime receive') then
   create policy "wow call Realtime receive" on realtime.messages for select to authenticated
     using (extension in ('broadcast','presence') and (select private_voice.allowed()));
 end if;
 if not exists(select from pg_policies where schemaname='realtime' and tablename='messages'
   and policyname='wow call Realtime send') then
   create policy "wow call Realtime send" on realtime.messages for insert to authenticated
     with check (extension in ('broadcast','presence') and (select private_voice.allowed()));
 end if;
end $wow_policies$;



-- Source: modules/finance.sql
-- Apply after wow-schema.sql. No role visible to a browser has access to these relations.

create schema if not exists wow_fin;
revoke all on schema wow_fin from public,anon,authenticated;
insert into public.wow_permission_catalog(permission,owner_only)
select s||'.'||c,false from unnest(array['finance','payroll','metals']) s cross join unnest(array['view','edit','delete','print','export']) c
on conflict do nothing;

create table if not exists wow_fin.resources(
 workspace uuid not null references public.wow_workspaces(id), kind text not null check(kind in ('box','vendor','category','barcode','employee')),
 id uuid not null, version integer not null check(version>0), profile jsonb not null, primary key(workspace,kind,id));
create table if not exists wow_fin.journal(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null, scope text not null check(scope in ('finance','payroll','metals')),
 kind text not null, day date not null, detail jsonb not null, actor uuid not null references public.wow_accounts(id),
 reversed_entry uuid, metal text check(metal in ('gold','silver')), grams numeric(20,4) not null default 0, created_at timestamptz not null default now(),
 primary key(workspace,id), unique(workspace,reversed_entry), foreign key(workspace,reversed_entry) references wow_fin.journal(workspace,id));
create index if not exists wow_fin_journal_day on wow_fin.journal(workspace,day,id);
create index if not exists wow_fin_pay_period on wow_fin.journal(workspace,(detail->>'employee'),(detail->>'period')) where kind='salary';
create table if not exists wow_fin.legs(
 workspace uuid not null,entry uuid not null,box text not null,currency text not null check(currency in ('USD','EUR','TRY','SYP')),
 amount numeric(20,2) not null check(amount<>0 and abs(amount)<=999999999999.99),
 primary key(workspace,entry,box),foreign key(workspace,entry) references wow_fin.journal(workspace,id));
create index if not exists wow_fin_box_legs on wow_fin.legs(workspace,box);
create table if not exists wow_fin.quotes(
 workspace uuid not null references public.wow_workspaces(id), id uuid not null,base text not null,counter text not null,
 rate numeric(28,8) not null check(rate>0),observed timestamptz not null,recorded timestamptz not null default now(),
 source text not null,method text not null,unit text not null,raw numeric(28,8) not null check(raw>0),primary key(workspace,id));
create index if not exists wow_fin_quotes_pair on wow_fin.quotes(workspace,base,counter,observed desc);
create table if not exists wow_fin.attendance(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null, employee uuid not null, day date not null,kind text not null,
 version int not null,entry jsonb not null,active boolean not null default true,advance_entry uuid,primary key(workspace,id),
 foreign key(workspace,advance_entry) references wow_fin.journal(workspace,id));
create unique index if not exists wow_fin_shift on wow_fin.attendance(workspace,employee,day)
 where active and kind in ('present','absent','half','late');
create index if not exists wow_fin_att_month on wow_fin.attendance(workspace,employee,day) where active;
create table if not exists wow_fin.slips(
 workspace uuid not null,employee uuid not null,period date not null,entry uuid not null,details jsonb not null,active boolean not null default true,
 primary key(workspace,entry),foreign key(workspace,entry) references wow_fin.journal(workspace,id));
create unique index if not exists wow_fin_one_payment on wow_fin.slips(workspace,employee,period) where active;
create table if not exists wow_fin.receipts(
 seq bigint generated by default as identity, workspace uuid not null references public.wow_workspaces(id),
 id uuid not null,scope text not null,action text not null,request jsonb not null,result jsonb not null,actor uuid not null references public.wow_accounts(id),
 at timestamptz not null default now(),primary key(workspace,id),unique(seq));
create index if not exists wow_fin_receipts_scope on wow_fin.receipts(workspace,scope,seq);
create table if not exists wow_fin.attachments(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,scope text not null, name text not null,mime text not null,
 bytes bytea not null check(octet_length(bytes) between 12 and case when mime='application/pdf' then 4194304 else 786432 end),primary key(workspace,id));

-- A large local archive is uploaded in bounded pieces, then previewed/applied as one database transaction.
create table if not exists wow_fin.imports(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,actor uuid not null references public.wow_accounts(id),
 scope text not null,total int not null check(total between 1 and 100000),received int not null default 0,bytes bigint not null default 0,
 expires timestamptz not null default now()+interval '24 hours',primary key(workspace,id));
create table if not exists wow_fin.import_chunks(
 workspace uuid not null,stage uuid not null,start_index int not null,commands jsonb not null,
 primary key(workspace,stage,start_index),foreign key(workspace,stage) references wow_fin.imports(workspace,id) on delete cascade);

-- Imported snapshots remain historical evidence. Link typed references; never charge their balances a second time.
create table if not exists wow_fin.legacy_rows(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,scope text not null,family text not null,source_id jsonb not null,
 record jsonb not null,version int not null default 1,target jsonb,imported timestamptz not null default now(),
 primary key(workspace,id),unique(workspace,family,source_id),unique(workspace,family,target));
create index if not exists wow_fin_legacy_scope on wow_fin.legacy_rows(workspace,scope,family,id);

create or replace function wow_fin.can(ctx jsonb,cap text) returns boolean language sql immutable set search_path='' as $$
 select ctx->'account'->>'role'='owner' or ((ctx->'account'->'permissions') ? cap and
 (ctx->'account'->'permissions') ? (split_part(cap,'.',1)||'.view')) $$;
create or replace function wow_fin.derived(seed text) returns uuid language sql immutable set search_path='' as $$
 select overlay(overlay(md5(seed) placing '5' from 13 for 1) placing '8' from 17 for 1)::uuid $$;
create or replace function wow_fin.num(v text) returns numeric language sql immutable set search_path='' as $$
 select case when v ~ '^-?[0-9]{1,16}([.][0-9]{1,16})?$' then v::numeric end $$;
create or replace function wow_fin.day(v text) returns date language plpgsql immutable set search_path='' as $$
begin
 if left(v,10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return left(v,10)::date;end if;return null;
exception when datetime_field_overflow or invalid_datetime_format then return null;
end $$;

create or replace view wow_fin.boxes as
select w.id workspace,'main:'||c id,c currency,jsonb_build_object('name',c,'currency',c,'active',true,'threshold','0','system',true) profile,0 version
from public.wow_workspaces w cross join unnest(array['USD','TRY','EUR','SYP']) c
union all select workspace,id::text,profile->>'currency',profile,version from wow_fin.resources where kind='box';

-- Toplevel cash receipts win over historical invoice snapshots, just as in WOWStatementCore.collectPayments.
create or replace view wow_fin.payment_records as
with candidates as (
 select r.workspace_id workspace,r.record_id::text origin,r.payload p,0 priority,0::bigint ord
 from public.wow_records r where r.store='payments' and r.deleted_at is null
 union all
 select r.workspace_id,r.record_id::text,p.value||jsonb_build_object('invoiceId',coalesce(nullif(p.value->'invoiceId','null'),r.record_id)),1,p.ordinality
 from public.wow_records r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'payments')='array' then r.payload->'payments' else '[]'::jsonb end)
 with ordinality p(value,ordinality) where r.store='invoices' and r.deleted_at is null and jsonb_typeof(p.value)='object'
), eligible as (
 select c.*,coalesce('id:'||nullif(p->>'id',''),'snapshot:'||origin||':'||ord) as key from candidates c
 where coalesce(p->>'deleted','false')<>'true' and coalesce(p->>'isDeleted','false')<>'true' and coalesce(p->>'voided','false')<>'true'
)
select distinct on(workspace,key) workspace,key,p from eligible order by workspace,key,priority,origin,ord;

create or replace view wow_fin.cash as
select l.workspace,l.entry::text entry,j.scope,j.kind,j.day,l.box,l.currency,l.amount,j.detail,j.reversed_entry::text reversed_entry
from wow_fin.legs l join wow_fin.journal j on j.workspace=l.workspace and j.id=l.entry
union all
select r.workspace_id,r.record_id#>>'{}','wow',coalesce(r.payload->>'type','movement'),wow_fin.day(r.payload->>'date'),
 'main:'||(t->>'currency'),t->>'currency',round(wow_fin.num(t->>'units')/100,2),
 jsonb_build_object('description',r.payload->>'note','reference',r.record_id),null
from public.wow_records r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'legs')='array' then r.payload->'legs' else '[]'::jsonb end) t
where r.store='settings' and r.deleted_at is null and (r.record_id#>>'{}') like 'cashbox-entry/%'
 and (r.record_id#>>'{}') not like 'cashbox-entry/finance/%' and (t->>'units') ~ '^-?[0-9]{1,15}$' and (t->>'currency') in ('TRY','USD','EUR','SYP')
union all
select p.workspace,p.key,'wow','invoice',wow_fin.day(coalesce(p.p->>'date',p.p->>'paymentDate',p.p->>'createdAt')),
 'main:'||a.cur,a.cur,round(a.amount,2),jsonb_build_object('description',p.p->>'note','reference',p.p->'invoiceId',
 'party',case when c.record_id is not null then jsonb_build_object('type','customer','id',c.record_id) end),null
from wow_fin.payment_records p
left join public.wow_records i on i.workspace_id=p.workspace and i.store='invoices' and i.record_id=p.p->'invoiceId' and i.deleted_at is null
left join public.wow_records c on c.workspace_id=p.workspace and c.store='companies' and c.record_id=coalesce(i.payload->'companyId',p.p->'companyId',p.p->'customerId') and c.deleted_at is null
cross join lateral(
 select case when p.p->>'originalAmount' is not null and coalesce(p.p->>'originalCurrency','')<>'' then p.p->>'originalCurrency'
   when p.p->>'amountBasis'='USD' then 'USD' else p.p->>'currency' end currency,
 wow_fin.num(case when p.p->>'originalAmount' is not null and coalesce(p.p->>'originalCurrency','')<>'' then p.p->>'originalAmount' else p.p->>'amount' end) amount
) o cross join lateral (select case when upper(o.currency)='TL' then 'TRY' else upper(o.currency) end cur,o.amount) a
where p.p->>'receiptType'='cash' and a.amount is not null and a.cur in ('TRY','USD','EUR','SYP');

create or replace function wow_fin.box_currency(w uuid,b text) returns text language plpgsql stable set search_path='' as $$
declare cur text;
begin select currency into cur from wow_fin.boxes where workspace=w and id=b and coalesce((profile->>'active')::boolean,false);
 if cur is null then raise exception using message='INVALID_CASHBOX';end if;return cur;
end $$;
create or replace function wow_fin.balance(w uuid,b text) returns numeric language sql stable set search_path='' as $$
 select round(coalesce(sum(amount),0),2) from wow_fin.cash where workspace=w and box=b $$;

-- Generic WOW sync and the native finance module share one cash projection.
-- Keep historical owner bootstrap/restore distinct from a new live withdrawal.
create or replace function wow_fin.sync_cash_snapshot(w uuid) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_object_agg(b.box,b.balance::text),'{}'::jsonb) from
  (select c.box,round(sum(c.amount),2) balance from wow_fin.cash c where c.workspace=w group by c.box) b
$$;
create or replace function wow_fin.sync_cash_validate(w uuid,previous jsonb) returns void
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from wow_fin.cash c where c.workspace=w group by c.box
  having round(sum(c.amount),2)<least(0,coalesce((previous->>c.box)::numeric,0))) then
  raise exception using message='INVALID_INSUFFICIENT_BALANCE',errcode='P0001';
 end if;
end $$;

-- The primary WOW Cashboxes page reads this append-only representation. No private payroll or counterparty metadata leaves this schema.
create or replace function wow_fin.cash_mirror(w uuid,e uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id','cashbox-entry/finance/'||j.id::text,'date',j.day,
    'type',case when count(*)=2 then 'transfer' when sum(l.amount)<0 then 'expense' when j.kind='opening' then 'opening' else 'receipt' end,
    'note',case when j.scope='finance' then coalesce(j.detail->>'description',j.detail->>'reference',j.kind) else j.scope end,
    'legs',jsonb_agg(jsonb_build_object('currency',l.currency,'units',round(l.amount*100))
                     order by (l.amount<0) desc,l.box))
 from wow_fin.journal j join wow_fin.legs l on l.workspace=j.workspace and l.entry=j.id
 where j.workspace=w and j.id=e group by j.workspace,j.id
$$;

-- The shared worker receives amounts from the committed cash legs. Employee,
-- payroll, counterparty, commodity and document data stay in the private module.
create or replace function wow_fin.notice_text(v text,cap integer) returns text language sql immutable set search_path='' as $$
 select nullif(left(btrim(translate(regexp_replace(v,'[[:cntrl:]]','','g'),U&'\202A\202B\202C\202D\202E\2066\2067\2068\2069','')),cap),'')
$$;
create or replace function wow_fin.enqueue_cash(w uuid,u uuid,e uuid,mirror jsonb) returns void language plpgsql set search_path='' as $$
declare
 entry wow_fin.journal; debit jsonb=mirror->'legs'->0; credit jsonb=mirror->'legs'->1;
 event_kind text; event_action text='created'; movement text=mirror->>'type'; payload jsonb; previous wow_fin.legs;
begin
 select * into strict entry from wow_fin.journal where workspace=w and id=e;
 -- Only the server restore transaction sets importing. Requests cannot suppress their own live postings.
 if current_setting('wow_fin.importing',true)='yes' or entry.kind='opening' or
    (entry.reversed_entry is not null and (current_setting('wow_fin.correcting',true)=entry.reversed_entry::text or
       exists(select from wow_fin.journal orig where orig.workspace=w and orig.id=entry.reversed_entry and orig.kind='opening'))) then return;end if;
 event_kind=case movement when 'transfer' then 'expense' else movement end;
 payload=jsonb_build_object('movement',movement,'date',entry.day,'amount',abs((debit->>'units')::numeric)/100,'currency',debit->>'currency');
 if credit is not null then
  payload=payload||jsonb_build_object('receivedAmount',abs((credit->>'units')::numeric)/100,'receivedCurrency',credit->>'currency');
 end if;
 if entry.scope='finance' then
  payload=payload||jsonb_strip_nulls(jsonb_build_object(
   'reference',wow_fin.notice_text(entry.detail->>'reference',80),
   'note',wow_fin.notice_text(coalesce(nullif(entry.detail->>'note',''),entry.detail->>'description'),180),
   'actorName',wow_fin.notice_text((select a.name from public.wow_accounts a where a.id=u and a.workspace_id=w),80)));
  if entry.kind in ('income','expense') and entry.detail->>'replaces' is not null then
   event_action='updated';
   select * into strict previous from wow_fin.legs l where l.workspace=w and l.entry=(entry.detail->>'replaces')::uuid;
   payload=payload||jsonb_build_object('previousAmount',abs(previous.amount),'previousCurrency',previous.currency);
  end if;
 end if;
 perform public.wow_push_enqueue(w,u,jsonb_build_array(jsonb_build_object(
   'store','settings','id',mirror->'id','revision',1,'kind',event_kind,'action',event_action,'details',payload)),'live');
end $$;

create or replace function wow_fin.guard_mirror() returns trigger language plpgsql set search_path='' as $$
declare generated boolean;
begin
 if tg_op in ('UPDATE','DELETE') and old.store='settings' and (old.record_id#>>'{}') like 'cashbox-entry/finance/%' then
  raise exception using message='ACCESS_DENIED';end if;
 if tg_op='DELETE' then return old;end if;
 generated=new.store='settings' and (new.record_id#>>'{}') like 'cashbox-entry/finance/%';
 if generated and (tg_op<>'INSERT' or new.revision<>1 or new.deleted_at is not null or not exists(
  select from wow_fin.journal j where j.workspace=new.workspace_id and j.actor=new.updated_by
   and ('cashbox-entry/finance/'||j.id::text)=(new.record_id#>>'{}') and new.payload=wow_fin.cash_mirror(j.workspace,j.id))) then raise exception using message='ACCESS_DENIED';end if;
 return new;
end $$;
drop trigger if exists wow_fin_mirror on public.wow_records;
create trigger wow_fin_mirror before insert or update or delete on public.wow_records for each row execute function wow_fin.guard_mirror();

create or replace function wow_fin.post(w uuid,u uuid,eid uuid,s text,k text,d date,info jsonb,postings jsonb,
 commodity text default null,weight numeric default 0,original uuid default null) returns uuid
language plpgsql set search_path='' as $$
declare leg jsonb;cur text;val numeric;mirror jsonb;rid jsonb;change_id bigint;
begin
 if eid is null or d is null or jsonb_array_length(postings) not between 1 and 2 then raise exception using message='INVALID_POSTING';end if;
 if commodity is not null and coalesce((select sum(grams) from wow_fin.journal where workspace=w and metal=commodity),0)+weight<0 then
  raise exception using message='INVALID_METAL_HOLDINGS';end if;
 insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,reversed_entry,metal,grams) values(w,eid,s,k,d,info,u,original,commodity,weight);
 for leg in select value from jsonb_array_elements(postings) loop
  if original is null then cur=wow_fin.box_currency(w,leg->>'box');
  else select b.currency into cur from wow_fin.boxes b where b.workspace=w and b.id=leg->>'box';end if;
  val=wow_fin.num(leg->>'amount');
  if cur is null or val is null or val=0 or val<>round(val,2) or abs(val)>999999999999.99 then raise exception using message='INVALID_POSTING';end if;
  if val<0 and (original is null or coalesce(current_setting('wow_fin.correcting',true),'')<>original::text) and wow_fin.balance(w,leg->>'box')+val<0 then raise exception using message='INVALID_INSUFFICIENT_BALANCE';end if;
  insert into wow_fin.legs values(w,eid,leg->>'box',cur,val);
 end loop;
 rid=to_jsonb('cashbox-entry/finance/'||eid::text);
 mirror=wow_fin.cash_mirror(w,eid);
 insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by)
 values(w,'settings',rid,mirror,1,u) returning wow_records.change_id into change_id;
 update public.wow_workspaces set data_revision=change_id where id=w;
 perform wow_fin.enqueue_cash(w,u,eid,mirror);
 return eid;
end $$;

create or replace function wow_fin.reverse_entry(w uuid,u uuid,eid uuid,orig uuid,s text,d date,reason text) returns uuid language plpgsql set search_path='' as $$
declare j wow_fin.journal;legs jsonb;
begin
 select * into j from wow_fin.journal where workspace=w and id=orig and scope=s;
 if j.id is null or j.reversed_entry is not null or exists(select from wow_fin.journal where workspace=w and reversed_entry=orig) or d<j.day then
  raise exception using message='INVALID_REVERSAL';end if;
 if j.kind='metalOpening' then
  if coalesce((select sum(grams) from wow_fin.journal where workspace=w and metal=j.metal),0)-j.grams<0 then raise exception using message='INVALID_METAL_HOLDINGS';end if;
  insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,reversed_entry,metal,grams)
  values(w,eid,s,'reversal',d,j.detail||jsonb_build_object('reason',reason,'originalKind',j.kind),u,orig,j.metal,-j.grams);return eid;end if;
 select jsonb_agg(jsonb_build_object('box',l.box,'amount',(-l.amount)::text) order by l.box) into legs from wow_fin.legs l where l.workspace=w and l.entry=orig;
 perform wow_fin.post(w,u,eid,s,'reversal',d,j.detail||jsonb_build_object('reason',reason,'originalKind',j.kind),legs,j.metal,-j.grams,orig);
 if j.scope='payroll' and j.kind='salary' and not exists(select from wow_fin.journal payout where payout.workspace=w and payout.kind='salary' and
   payout.detail->>'employee'=j.detail->>'employee' and payout.detail->>'period'=j.detail->>'period' and not exists(select from wow_fin.journal undo where undo.workspace=w and undo.reversed_entry=payout.id)) then
  update wow_fin.slips set active=false where workspace=w and employee=(j.detail->>'employee')::uuid and period=((j.detail->>'period')||'-01')::date and active;
 end if;
 return eid;
end $$;

create or replace function wow_fin.salary(w uuid,emp uuid,p date) returns jsonb language plpgsql stable set search_path='' as $$
declare profile jsonb; paid jsonb; model text;rate numeric; shifts numeric=0;hrs numeric=0; additions numeric=0;deductions numeric=0;
 advances numeric=0;base numeric;breakdown jsonb;settled numeric;last_payment uuid;
begin
 select s.details||jsonb_build_object('paid',true,'payment',s.entry) into paid from wow_fin.slips s where s.workspace=w and s.employee=emp and s.period=p and s.active;
 if paid is not null then
  select coalesce(-sum(l.amount),0),(array_agg(j.id order by j.created_at desc,j.id desc))[1] into settled,last_payment from wow_fin.journal j
  join wow_fin.legs l on l.workspace=j.workspace and l.entry=j.id where j.workspace=w and j.kind='salary' and j.detail->>'employee'=emp::text and j.detail->>'period'=to_char(p,'YYYY-MM')
  and not exists(select from wow_fin.journal undo where undo.workspace=w and undo.reversed_entry=j.id);
  return paid||jsonb_build_object('frozen',true,'paid',settled>=(paid->>'net')::numeric,'paidAmount',settled::text,'remaining',greatest(0,(paid->>'net')::numeric-settled)::text,'payment',last_payment);
 end if;
 select r.profile into profile from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id=emp;
 if profile is null then raise exception using message='INVALID_EMPLOYEE';end if;
 model=profile->>'model';rate=(profile->>'rate')::numeric;
 select coalesce(sum(case when kind in ('present','late') then 1 when kind='half' then 0.5 else 0 end),0),
  coalesce(sum((entry->>'hours')::numeric) filter(where kind in ('present','late','half')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind in ('piece','overtime','bonus')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind in ('absent','half','late','deduction')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind='advance'),0)
 into shifts,hrs,additions,deductions,advances from wow_fin.attendance a
 where a.workspace=w and a.employee=emp and a.active and a.day>=p and a.day<p+interval '1 month';
 select coalesce(jsonb_object_agg(b.kind,jsonb_build_object('count',b.n,'amount',b.total::text,'hours',b.hours::text,'quantity',b.qty::text)),'{}') into breakdown
 from (select a.kind,count(*) n,sum((entry->>'value')::numeric) total,sum((entry->>'hours')::numeric) hours,sum((entry->>'quantity')::numeric) qty
  from wow_fin.attendance a where a.workspace=w and a.employee=emp and a.active and a.day>=p and a.day<p+interval '1 month' group by a.kind) b;
 base=round(case model when 'monthly' then rate when 'daily' then rate*shifts when 'hourly' then rate*hrs else 0 end,2);
 return jsonb_build_object('employee',emp,'name',profile->>'name','model',model,'currency',profile->>'currency','box',profile->'box',
 'period',to_char(p,'YYYY-MM'),'eligible',coalesce((profile->>'active')::boolean,false) and profile->>'status'='active' and
  (profile->>'start' is null or (profile->>'start')::date<p+interval '1 month'),
 'base',base::text,'additions',additions::text,'deductions',deductions::text,'advances',advances::text,
 'net',greatest(0,base+additions-deductions-advances)::text,'shortfall',greatest(0,deductions+advances-base-additions)::text,
 'days',shifts::text,'hours',hrs::text,'breakdown',breakdown,'paid',false,'frozen',false,'paidAmount','0.00','remaining',greatest(0,base+additions-deductions-advances)::text);
end $$;

create or replace function wow_fin.attend(w uuid,u uuid,command uuid,r jsonb,remove_row boolean default false) returns void language plpgsql set search_path='' as $$
declare key uuid=(r->>'id')::uuid;old wow_fin.attendance;emp uuid;d date;k text;prof jsonb;val numeric=0;nominal numeric;
 hrs numeric;late numeric;qty numeric;rate numeric;cash text;advance uuid;shift boolean;
begin
 select * into old from wow_fin.attendance a where a.workspace=w and a.id=key;
 if coalesce(old.version,0)<>(r->>'version')::int or old.active=false or (remove_row and old.id is null) then raise exception using message='CONFLICT';end if;
 if remove_row then emp=old.employee;d=old.day;k=old.kind;
 else emp=(r->>'employee')::uuid;d=(r->>'day')::date;k=r->>'kind';end if;
 if old.id is not null and (old.employee<>emp or old.day<>d) then raise exception using message='INVALID_ATTENDANCE';end if;
 if exists(select from wow_fin.slips s where s.workspace=w and s.employee=emp and s.period=date_trunc('month',d)::date and s.active) then
  raise exception using message='INVALID_PAID_PERIOD';end if;
 if old.advance_entry is not null then
  perform wow_fin.reverse_entry(w,u,wow_fin.derived(command::text||key::text||'undo'),old.advance_entry,'payroll',d,'Attendance correction');end if;
 if remove_row then update wow_fin.attendance set active=false,version=version+1,advance_entry=null where workspace=w and id=key;return;end if;
 select profile into prof from wow_fin.resources where workspace=w and kind='employee' and id=emp;
 if prof is null or not (prof->>'active')::boolean or (prof->>'start' is not null and d<(prof->>'start')::date) then raise exception using message='INVALID_EMPLOYEE';end if;
 shift=k in ('present','half','absent','late');
 if shift and exists(select from wow_fin.attendance a where a.workspace=w and a.employee=emp and a.day=d and a.active and a.id<>key and a.kind in ('present','late','half','absent')) then
  raise exception using message='CONFLICT';end if;
 hrs=(r->>'hours')::numeric;late=(r->>'lateHours')::numeric;qty=(r->>'quantity')::numeric;rate=(prof->>'rate')::numeric;
 if hrs>24 or late>24 or (k='late' and late<=0) or (k='overtime' and hrs<=0) or (k='piece' and qty<=0) then raise exception using message='INVALID_ATTENDANCE';end if;
 if k in ('present','late','half') and hrs=0 then hrs=(prof->>'hours')::numeric*(case when k='half' then 0.5 else 1 end);end if;
 nominal=case prof->>'model' when 'monthly' then rate/(prof->>'days')::numeric/(prof->>'hours')::numeric when 'daily' then rate/(prof->>'hours')::numeric when 'hourly' then rate end;
 val=case k when 'absent' then case when prof->>'model'='monthly' then (prof->>'absence')::numeric else 0 end
  when 'half' then case when prof->>'model'='monthly' then rate/(prof->>'days')::numeric/2 else 0 end
  when 'late' then late*(prof->>'lateRate')::numeric
  when 'overtime' then hrs*coalesce(nullif((prof->>'overtimeRate')::numeric,0),nominal*(prof->>'multiplier')::numeric)
  when 'piece' then qty*coalesce((r->>'unit')::numeric,case when prof->>'model'='piece' then rate end)
  when 'bonus' then (r->>'amount')::numeric when 'deduction' then (r->>'amount')::numeric when 'advance' then (r->>'amount')::numeric else 0 end;
 val=round(val,2);
 if val is null or val<0 or (k in ('overtime','piece','bonus','advance','deduction') and val<=0) then raise exception using message='INVALID_ATTENDANCE';end if;
 if k='advance' then
  cash=coalesce(r->>'box',prof->>'box');
  if wow_fin.box_currency(w,cash)<>prof->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
  advance=wow_fin.derived(command::text||key::text||'advance');
  perform wow_fin.post(w,u,advance,'payroll','advance',d,jsonb_build_object('employee',emp,'attendance',key),
    jsonb_build_array(jsonb_build_object('box',cash,'amount',-val)));
 end if;
 insert into wow_fin.attendance(workspace,id,employee,day,kind,version,entry,advance_entry) values(w,key,emp,d,k,coalesce(old.version,0)+1,
 r||jsonb_build_object('value',val::text,'hours',hrs::text,'currency',prof->>'currency'),advance)
 on conflict(workspace,id) do update set kind=excluded.kind,version=excluded.version,entry=excluded.entry,advance_entry=excluded.advance_entry;
end $$;

create or replace function wow_fin.payment_usd(p jsonb,i jsonb) returns numeric language sql immutable set search_path='' as $$
 select round(coalesce(wow_fin.num(p->>'amountUSD'),case when p->>'amountBasis'='USD' or coalesce(p->>'currency','USD')='USD' then wow_fin.num(p->>'amount')
 else wow_fin.num(p->>'amount')/nullif(coalesce(wow_fin.num(p->>k),wow_fin.num(p->'rates'->>k),wow_fin.num(i->>k),wow_fin.num(i->'rates'->>k)),0) end),2)
 from (select case upper(p->>'currency') when 'TL' then 'usdTry' when 'TRY' then 'usdTry' when 'EUR' then 'usdEur' when 'SYP' then 'usdSyp' end k) key $$;

create or replace function wow_fin.query_rows(w uuid,ctx jsonb,s text,b jsonb) returns setof jsonb language plpgsql stable set search_path='' as $$
declare tab text=b->>'tab';start_day date=(b->>'from')::date;end_day date=(b->>'to')::date;month_day date=coalesce(((b->>'period')||'-01')::date,date_trunc('month',current_date)::date);
 page_size integer=greatest(1,least(200,coalesce((b->>'limit')::int,50)))+1; page_start integer=greatest(0,coalesce((b->>'offset')::int,0));
begin
 if tab='boxes' then
  return query select x.profile||jsonb_build_object('id',x.id,'version',x.version,'balance',case when wow_fin.can(ctx,'finance.view') then coalesce(bal.balance,0)::text end)
   from wow_fin.boxes x left join(select c.box,round(sum(c.amount),2) balance from wow_fin.cash c where c.workspace=w and wow_fin.can(ctx,'finance.view') group by c.box) bal on bal.box=x.id
   where x.workspace=w order by x.currency,x.id limit page_size offset page_start;
 elsif tab='legacy' then
  if ctx->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',h.id,'version',h.version,'table',h.family,'sourceId',h.source_id,'name',coalesce(h.record->>'name',h.record->>'description',h.record->>'invoice_number',h.record->>'name_tr',h.record->>'metal_type'),
    'day',h.record->>'date','target',h.target) from wow_fin.legacy_rows h
   where h.workspace=w and h.scope=s and (b->>'legacyTable' is null or h.family=b->>'legacyTable')
   and position(lower(coalesce(b->>'search','')) in lower(h.record::text||' '||h.source_id::text))>0 order by h.family,h.source_id,h.id limit page_size offset page_start;
 elsif tab='barcodes' then
  return query select r.profile||jsonb_build_object('id',r.id,'kind','barcode','version',r.version) from wow_fin.resources r where r.workspace=w and r.kind='barcode'
   and position(lower(coalesce(b->>'search','')) in lower(r.profile::text))>0 order by r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='resources' then
  return query select r.profile||jsonb_build_object('id',r.id,'kind',r.kind,'version',r.version) from wow_fin.resources r where r.workspace=w and
  ((s='payroll' and r.kind='employee') or (s='finance' and r.kind in ('box','category','vendor'))) and (b->>'resource' is null or r.kind=b->>'resource')
  and position(lower(coalesce(b->>'search','')) in lower(r.profile::text))>0 order by r.kind,r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='customers' then
  if not wow_fin.can(ctx,'customers.view') then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',r.record_id,'name',r.payload->>'name','phone',r.payload->>'phone','company',r.payload->>'company') from public.wow_records r
   where r.workspace_id=w and r.store='companies' and r.deleted_at is null and position(lower(coalesce(b->>'search','')) in lower(coalesce(r.payload->>'name','')))>0 order by r.payload->>'name',r.record_id limit page_size offset page_start;
 elsif tab='invoices' then
  if not wow_fin.can(ctx,'invoices.view') or not wow_fin.can(ctx,'payments.view') then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',r.record_id,'reference',r.payload->>'invNo','customer',r.payload->>'companyName','companyId',r.payload->'companyId',
   'day',wow_fin.day(coalesce(r.payload->>'regDate',r.payload->>'date',r.payload->>'createdAt')),'due',d.due,'currency','USD','total',t.total::text,
   'paid',case when not p.unknown then f.paid::text end,'remaining',case when not p.unknown then (t.total-f.paid)::text end,
   'status',case when r.payload->>'deleted'='true' or r.payload->>'isDeleted'='true' or r.payload->>'voided'='true' or r.payload->>'cancelled'='true' or r.payload->>'canceled'='true' then 'void'
   when lower(r.payload->>'status') in ('cancelled','canceled','draft','void') then r.payload->>'status'
   when p.unknown or t.total is null then 'review' when f.paid>=t.total then 'paid' when d.due<current_date then 'overdue' else 'pending' end)
  from public.wow_records r cross join lateral(select wow_fin.num(coalesce(r.payload->>'grandTotal',r.payload->>'grandTotalUSD')) total,
   coalesce(wow_fin.num(coalesce(r.payload->>'depositUSD',r.payload->>'deposit')),0) deposit) t
  cross join lateral(select coalesce(wow_fin.day(r.payload->>'paymentDueDate'),wow_fin.day(r.payload->>'dueDate')) due) d
  cross join lateral(select coalesce(sum(z.usd),0) paid,coalesce(sum(z.usd) filter(where z.deposit),0) deposited,count(*) filter(where z.usd is null)>0 unknown
   from (select wow_fin.payment_usd(q.p,r.payload) usd,(q.p->>'isDeposit'='true' or q.p->>'kind'='deposit' or q.p->>'type'='deposit') deposit
   from wow_fin.payment_records q where q.workspace=w and q.p->'invoiceId'=r.record_id) z) p
  cross join lateral(select p.paid+case when t.deposit<0 then t.deposit else greatest(0,t.deposit-greatest(p.deposited,0)) end paid) f
  where r.workspace_id=w and r.store='invoices' and r.deleted_at is null and (b->'party' is null or b->'party'='null' or b->'party'->'id'=r.payload->'companyId')
  order by r.payload->>'regDate' desc nulls last,r.record_id limit page_size offset page_start;
 elsif tab='statement' then
  return query with cash as (
   select c.*,case when c.scope in ('finance','wow') or wow_fin.can(ctx,c.scope||'.view') then c.detail else '{}'::jsonb end visible
   from wow_fin.cash c where c.workspace=w and (s='finance' or c.scope=s)
    and (b->>'box' is null or c.box=b->>'box') and (b->>'currency' is null or c.currency=b->>'currency') and (end_day is null or c.day<=end_day)
  ), match as (
   select c.* from cash c where (b->'party' is null or b->'party'='null' or c.visible->'party'=b->'party') and (b->>'employee' is null or c.visible->>'employee'=b->>'employee')
  ), lines as (
   select m.currency,start_day as day,'' id,'' box,'openingBalance' kind,'' description,'' reference,sum(m.amount) amount from match m
    where m.day<start_day group by m.currency
   union all select m.currency,m.day,m.entry,m.box,m.kind,coalesce(m.visible->>'description',m.visible->>'note',''),coalesce(m.visible->>'reference',''),m.amount
    from match m where start_day is null or m.day>=start_day
  ), running as (
   select l.*,sum(l.amount) over(partition by l.currency order by l.day nulls last,l.id,l.box rows unbounded preceding) balance from lines l
  ) select jsonb_build_object('id',r.id,'day',r.day,'kind',r.kind,'description',r.description,'reference',r.reference,'box',r.box,'currency',r.currency,
    'inflow',case when r.kind<>'openingBalance' then greatest(0,r.amount)::text end,'outflow',case when r.kind<>'openingBalance' then greatest(0,-r.amount)::text end,'balance',r.balance::text)
    from running r order by r.currency,r.day nulls last,r.id,r.box limit page_size offset page_start;
 elsif tab in ('ledger','reports') then
  return query with filtered as (
   select x.*,case when x.scope in ('finance','wow') or wow_fin.can(ctx,x.scope||'.view') then x.detail else '{}'::jsonb end visible
   from (select c.* from wow_fin.cash c where c.workspace=w union all
    select j.workspace,j.id::text,j.scope,j.kind,j.day,null::text,null::text,null::numeric,j.detail||jsonb_build_object('grams',j.grams::text,'metal',j.metal),j.reversed_entry::text
    from wow_fin.journal j where j.workspace=w and s='metals' and j.scope='metals' and not exists(select from wow_fin.legs l where l.workspace=w and l.entry=j.id)
   ) x where x.workspace=w and (s='finance' or x.scope=s)
   and (start_day is null or x.day>=start_day) and (end_day is null or x.day<=end_day)
   and (b->>'box' is null or x.box=b->>'box') and (b->>'currency' is null or x.currency=b->>'currency') and (coalesce(b->>'kind','')='' or x.kind=b->>'kind')
  ), matching as (
   select f.* from filtered f where (b->>'category' is null or f.visible->>'category'=b->>'category') and
   (b->'party' is null or b->'party'='null' or f.visible->'party'=b->'party') and (b->>'employee' is null or f.visible->>'employee'=b->>'employee')
   and (b->>'metal' is null or f.visible->>'metal'=b->>'metal') and position(lower(coalesce(b->>'search','')) in lower(f.visible::text||' '||f.entry))>0
  ), result as (
   select f.day sort_day,f.entry sort_id,f.box sort_box,(f.visible||jsonb_build_object('id',f.entry,'scope',f.scope,'kind',f.kind,'day',f.day,'box',f.box,'currency',f.currency,
    'amount',f.amount::text,'reversed',f.reversed_entry is not null or exists(select from wow_fin.journal j where j.workspace=w and j.reversed_entry::text=f.entry))) item from matching f where tab='ledger'
   union all select date_trunc('month',f.day)::date,'',f.box,jsonb_build_object('month',to_char(f.day,'YYYY-MM'),'box',f.box,'currency',f.currency,
    'category',f.visible->>'category','kind',f.kind,'inflow',coalesce(sum(f.amount) filter(where f.amount>0),0)::text,
    'outflow',coalesce(-sum(f.amount) filter(where f.amount<0),0)::text,'net',sum(f.amount)::text,'count',count(*))
   from matching f where tab='reports' group by date_trunc('month',f.day)::date,to_char(f.day,'YYYY-MM'),f.box,f.currency,f.visible->>'category',f.kind
  ) select result.item from result order by sort_day desc nulls last,sort_id,sort_box,item::text limit page_size offset page_start;
 elsif tab in ('quotes','fx') then
  return query select jsonb_build_object('id',q.id,'base',q.base,'counter',q.counter,'rate',q.rate::text,'at',q.observed,'source',q.source,
    'method',q.method,'unit',q.unit,'raw',q.raw::text,'stale',q.observed<now()-interval '3 days')
   from wow_fin.quotes q where q.workspace=w and (s='metals' and tab<>'fx')=(q.base in ('gold','silver')) and (b->>'base' is null or q.base=b->>'base')
   and (b->>'currency' is null or q.counter=b->>'currency') and (start_day is null or q.observed::date>=start_day) and (end_day is null or q.observed::date<=end_day) order by q.observed desc,q.recorded desc,q.id limit page_size offset page_start;
 elsif tab='holdings' then
  return query select jsonb_build_object('metal',m,'grams',coalesce(hold.grams,0)::text,'valuations',coalesce(val.items,'[]'::jsonb))
  from unnest(array['gold','silver']) m cross join lateral (select sum(j.grams) grams from wow_fin.journal j where j.workspace=w and j.metal=m) hold
  cross join lateral(select jsonb_agg(jsonb_build_object('currency',q.counter,'rate',q.rate::text,'value',round(coalesce(hold.grams,0)*q.rate,2)::text,
    'at',q.observed,'source',q.source,'method',q.method,'stale',q.observed<now()-interval '3 days') order by q.counter) items
   from (select distinct on(q.counter) q.* from wow_fin.quotes q where q.workspace=w and q.base=m order by q.counter,q.observed desc,q.recorded desc,q.id) q) val order by m limit page_size offset page_start;
 elsif tab='attendance' then
  return query select a.entry||jsonb_build_object('id',a.id,'version',a.version,'name',r.profile->>'name') from wow_fin.attendance a join wow_fin.resources r on r.workspace=w and r.kind='employee' and r.id=a.employee
  where a.workspace=w and a.active and (b->>'employee' is null or a.employee=(b->>'employee')::uuid) and (b->>'period' is null or date_trunc('month',a.day)::date=month_day)
  and (start_day is null or a.day>=start_day) and (end_day is null or a.day<=end_day) order by a.day desc,r.profile->>'name',a.id limit page_size offset page_start;
 elsif tab='slips' then
  return query select wow_fin.salary(w,r.id,month_day) from wow_fin.resources r where r.workspace=w and r.kind='employee' and (b->>'employee' is null or r.id=(b->>'employee')::uuid) order by r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='audit' then
  return query select jsonb_build_object('id',r.id,'action',r.action,'actor',a.name,'at',r.at,'scope',s) from wow_fin.receipts r join public.wow_accounts a on a.id=r.actor
   where r.workspace=w and r.scope=s and (start_day is null or r.at::date>=start_day) and (end_day is null or r.at::date<=end_day) order by r.seq desc limit page_size offset page_start;
 else raise exception using message='INVALID_FINANCE_QUERY';end if;
end $$;

create or replace function public.wow_finance_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 uid uuid=(p_data->>'userId')::uuid;sid uuid=(p_data->>'sessionId')::uuid;ctx jsonb;w uuid;s text=split_part(p_action,'.',1);
 is_read boolean=p_action like '%.list' or p_action like '%.legacy.detail' or p_action in ('finance.archive','finance.attachment');
 checking boolean=p_action like '%.quote.live.check';act text=replace(p_action,'.live.check','.live');cap text;command uuid=(p_data->>'commandId')::uuid;
 input jsonb=p_data-array['userId','sessionId','commandId'];old wow_fin.receipts;res jsonb;rows jsonb;row jsonb;profile jsonb;current_resource wow_fin.resources;
 cur text;dst text;kind text;kid uuid;entry uuid;rev uuid;d date;val numeric;converted numeric;quote wow_fin.quotes;orig wow_fin.journal;cash text;
 gm numeric;rate numeric;observed timestamptz;source text;unit text;method text;raw_rate numeric;employee uuid;per date;sal jsonb;
 n int;lim int;high bigint;hist wow_fin.legacy_rows;st wow_fin.imports;sz int;fx wow_fin.quotes;att wow_fin.attachments;details jsonb;observation jsonb;count_new int=0;count_existing int=0;scope_cmd text;
begin
 if s not in ('finance','payroll','metals') then raise exception using message='INVALID_FINANCE_ACTION';end if;
 if act in ('finance.archive','finance.restore','finance.restore.stage','finance.attach','finance.attachment') then s=p_data->>'scope';end if;
 if coalesce(s,'') not in ('finance','payroll','metals') and not (s='all' and act in ('finance.archive','finance.restore','finance.restore.stage')) then raise exception using message='INVALID_FINANCE_SCOPE';end if;
 ctx=public.wow_actor(uid,sid,null,not is_read,not is_read);
 w=(ctx->>'workspaceId')::uuid;
 cap=case when is_read then 'view' when act like '%.reverse' or act='payroll.remove' then 'delete' else 'edit' end;
 if not wow_fin.can(ctx,s||'.'||cap) then raise exception using message='ACCESS_DENIED';end if;
 if (act in ('finance.archive','finance.restore','finance.restore.stage','metals.opening') or act like '%.legacy.%') and ctx->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED';end if;
 if act='finance.restore.stage' then
  if p_data->>'workspace'<>w::text then raise exception using message='INVALID_ARCHIVE_WORKSPACE';end if;
  kid=(p_data->>'stage')::uuid;n=(p_data->>'start')::int;lim=jsonb_array_length(p_data->'commands');sz=octet_length((p_data->'commands')::text);
  if n<0 or lim not between 1 and 400 or sz>8388608 then raise exception using message='INVALID_ARCHIVE_CHUNK';end if;
  delete from wow_fin.imports i where i.workspace=w and i.expires<now();
  select * into st from wow_fin.imports i where i.workspace=w and i.id=kid;
  if st.id is null then
   if n<>0 or (select count(*) from wow_fin.imports i where i.workspace=w)>=4 then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
   insert into wow_fin.imports(workspace,id,actor,scope,total) values(w,kid,uid,s,(p_data->>'total')::int) returning * into st;
  end if;
  if st.actor<>uid or st.scope<>s or st.total<>(p_data->>'total')::int then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
  if n<st.received then
   if not exists(select from wow_fin.import_chunks c where c.workspace=w and c.stage=kid and c.start_index=n and c.commands=p_data->'commands') then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  else
   if n<>st.received or n+lim>st.total or st.bytes+sz>134217728 then raise exception using message='INVALID_ARCHIVE_CHUNK';end if;
   insert into wow_fin.import_chunks values(w,kid,n,p_data->'commands');
   update wow_fin.imports set received=n+lim,bytes=bytes+sz where workspace=w and id=kid;
  end if;
  return jsonb_build_object('stage',kid,'next',n+lim);
 end if;
 if act='finance.archive' then
  select coalesce((p_data->>'until')::bigint,max(seq),0) into high from wow_fin.receipts where workspace=w and (scope=s or s='all');
  select coalesce(jsonb_agg(jsonb_build_object('seq',r.seq,'action',r.action,'data',r.request||jsonb_build_object('commandId',r.id)) order by r.seq),'[]') into rows
  from (select p.*,row_number() over(order by p.seq) n,sum(octet_length(p.request::text)) over(order by p.seq) bytes from (
    select * from wow_fin.receipts where workspace=w and (scope=s or s='all') and action<>'finance.restore' and seq>coalesce((p_data->>'after')::bigint,0) and seq<=high
     order by seq limit greatest(1,least(100,coalesce((p_data->>'limit')::int,40)))) p) r where r.n=1 or r.bytes<=7340032;
  return jsonb_build_object('workspace',w,'scope',s,'until',high,'commands',rows);
 elsif act like '%.legacy.detail' then
  select * into hist from wow_fin.legacy_rows h where h.workspace=w and h.scope=s and h.id=(p_data->>'id')::uuid;
  if hist.id is null then raise exception using message='ACCESS_DENIED';end if;return jsonb_build_object('record',hist.record);
 elsif act='finance.attachment' then
  select * into att from wow_fin.attachments a where a.workspace=w and a.id=(p_data->>'id')::uuid and a.scope=s;
  if att.id is null then raise exception using message='ACCESS_DENIED';end if;
  return jsonb_build_object('file',jsonb_build_object('name',att.name,'mime',att.mime,'data',replace(encode(att.bytes,'base64'),E'\n','')));
 elsif act like '%.list' then
  if (p_data->>'tab') not in (select unnest(case s when 'finance' then array['boxes','resources','customers','invoices','ledger','reports','quotes','statement','barcodes','audit','legacy']
    when 'payroll' then array['boxes','resources','attendance','slips','ledger','statement','audit','legacy'] else array['boxes','ledger','quotes','fx','holdings','audit','legacy'] end)) then raise exception using message='ACCESS_DENIED';end if;
  lim=greatest(1,least(200,coalesce((p_data->>'limit')::int,50)));
  select coalesce(jsonb_agg(v),'[]') into rows from (select v from wow_fin.query_rows(w,ctx,s,p_data) v) q;
  return jsonb_build_object('items',case when jsonb_array_length(rows)>lim then rows-lim else rows end,'more',jsonb_array_length(rows)>lim);
 end if;
 if command is null then raise exception using message='INVALID_COMMAND_ID';end if;
 select * into old from wow_fin.receipts r where r.workspace=w and r.id=command;
 if old.id is not null then
  if act='finance.restore' and input ? 'commands' then input=input-'commands'||jsonb_build_object('commandsDigest',md5((input->'commands')::text));end if;
  if old.action<>act or old.scope<>s or (old.request-case when act like '%.quote.live' then 'observation' else '__unused' end)
    <>(input-case when act like '%.quote.live' then 'observation' else '__unused' end) then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  return case when checking then jsonb_build_object('receipt',old.result) else old.result end;
 end if;
 if checking then return jsonb_build_object('receipt',null);end if;
 if act like '%.legacy.record' then
  if exists(select from wow_fin.legacy_rows h where h.workspace=w and h.family=p_data->>'table' and h.source_id=p_data->'sourceId') then raise exception using message='CONFLICT';end if;
  insert into wow_fin.legacy_rows(workspace,id,scope,family,source_id,record) values(w,command,s,p_data->>'table',p_data->'sourceId',p_data->'record');res=jsonb_build_object('id',command);
 elsif act like '%.legacy.link' then
  select * into hist from wow_fin.legacy_rows h where h.workspace=w and h.scope=s and h.id=(p_data->>'id')::uuid;
  if hist.id is null or hist.version<>(p_data->>'version')::int then raise exception using message='CONFLICT';end if;
  kind=case hist.family when 'customers' then 'companies' when 'invoices' then 'invoices' when 'cashboxes' then 'box'
   when 'suppliers' then 'vendor' when 'employees' then 'employee' when 'categories' then 'category' when 'barcodes' then 'barcode' end;
  if kind in ('companies','invoices') then
   if not exists(select from public.wow_records r where r.workspace_id=w and r.store=kind and r.record_id=p_data->'target' and r.deleted_at is null) then raise exception using message='INVALID_ARCHIVE_TARGET';end if;
  elsif kind='box' then perform wow_fin.box_currency(w,p_data->>'target');
  elsif kind is null or not exists(select from wow_fin.resources r where r.workspace=w and r.kind=kind and r.id::text=p_data->>'target') then raise exception using message='INVALID_ARCHIVE_TARGET';end if;
  if exists(select from wow_fin.legacy_rows h where h.workspace=w and h.family=hist.family and h.id<>hist.id and h.target=p_data->'target') then raise exception using message='CONFLICT';end if;
  update wow_fin.legacy_rows set target=p_data->'target',version=version+1 where workspace=w and id=hist.id;res=jsonb_build_object('id',hist.id,'version',hist.version+1);
 elsif act='metals.opening' then
  if exists(select from wow_fin.journal j where j.workspace=w and j.metal=p_data->>'metal' and not exists(select from wow_fin.journal u where u.workspace=w and u.reversed_entry=j.id) and j.reversed_entry is null) then raise exception using message='INVALID_OPENING_BALANCE';end if;
  gm=(p_data->>'grams')::numeric;if gm<=0 then raise exception using message='INVALID_METAL_HOLDINGS';end if;
  insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,metal,grams) values(w,command,s,'metalOpening',(p_data->>'day')::date,input,uid,p_data->>'metal',gm);
  res=jsonb_build_object('id',command);
 elsif act in ('finance.resource','payroll.employee') then
  kind=p_data->>'kind';kid=(p_data->>'id')::uuid;profile=p_data->'profile';
  if kind is null or (s='payroll')<>(kind='employee') or kind not in ('employee','vendor','category','box','barcode') then raise exception using message='INVALID_RESOURCE';end if;
  select * into current_resource from wow_fin.resources r where r.workspace=w and r.kind=kind and r.id=kid;
  if coalesce(current_resource.version,0)<>(p_data->>'version')::int then raise exception using message='CONFLICT';end if;
  if coalesce((profile->>'active')::boolean,true)=false and not wow_fin.can(ctx,s||'.delete') then raise exception using message='ACCESS_DENIED';end if;
  if kind='box' and current_resource.id is not null and (current_resource.profile->>'currency'<>profile->>'currency' or (p_data->>'opening')::numeric<>0) then raise exception using message='INVALID_OPENING_BALANCE';end if;
  if kind='box' and not (profile->>'active')::boolean and wow_fin.balance(w,kid::text)<>0 then raise exception using message='INVALID_CASHBOX_BALANCE';end if;
  if kind='employee' and current_resource.id is not null and current_resource.profile->>'currency'<>profile->>'currency' and
   (exists(select from wow_fin.attendance a where a.workspace=w and a.employee=kid) or exists(select from wow_fin.slips l where l.workspace=w and l.employee=kid)) then
   raise exception using message='INVALID_CURRENCY';end if;
  if kind='employee' and profile->>'box' is not null and wow_fin.box_currency(w,profile->>'box')<>profile->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
  if kind='employee' and profile->>'avatar' is not null and not exists(select from wow_fin.attachments a where a.workspace=w and a.id=(profile->>'avatar')::uuid and a.scope='payroll' and a.mime like 'image/%') then raise exception using message='INVALID_ATTACHMENT';end if;
  if p_data->>'legacy' is not null then
   if ctx->'account'->>'role'<>'owner' or current_resource.id is not null then raise exception using message='ACCESS_DENIED';end if;
   update wow_fin.legacy_rows h set target=to_jsonb(kid),version=version+1 where h.workspace=w and h.id=(p_data->>'legacy')::uuid and h.scope=s and h.target is null and
    h.family=case kind when 'box' then 'cashboxes' when 'vendor' then 'suppliers' when 'category' then 'categories' when 'employee' then 'employees' when 'barcode' then 'barcodes' end;
   if not found then raise exception using message='INVALID_ARCHIVE_TARGET';end if;end if;
  insert into wow_fin.resources values(w,kind,kid,coalesce(current_resource.version,0)+1,profile)
  on conflict on constraint resources_pkey do update set version=excluded.version,profile=excluded.profile;
  if kind='box' and current_resource.id is null and (p_data->>'opening')::numeric>0 then
   perform wow_fin.post(w,uid,command,'finance','opening',(p_data->>'day')::date,jsonb_build_object('description',profile->>'name'),jsonb_build_array(jsonb_build_object('box',kid,'amount',p_data->>'opening')));end if;
  res=jsonb_build_object('id',kid,'version',coalesce(current_resource.version,0)+1);
 elsif act='finance.attach' then
  if s not in ('finance','payroll') then raise exception using message='INVALID_ATTACHMENT';end if;
  if (select coalesce(sum(octet_length(a.bytes)),0) from wow_fin.attachments a where a.workspace=w)+length(p_data->'file'->>'data')*3/4>67108864 then raise exception using message='INVALID_ATTACHMENT_QUOTA';end if;
  insert into wow_fin.attachments values(w,command,s,p_data->'file'->>'name',p_data->'file'->>'mime',decode(p_data->'file'->>'data','base64'));res=jsonb_build_object('id',command);
 elsif act='finance.transaction' then
  cur=wow_fin.box_currency(w,p_data->>'box');d=(p_data->>'day')::date;rate=1;
  if cur<>p_data->>'currency' then
   select * into fx from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'fxQuote')::uuid and q.base=p_data->>'currency' and q.counter=cur and q.observed::date<=d;
   if fx.id is null then raise exception using message='INVALID_QUOTE';end if;rate=fx.rate;
  elsif p_data->>'fxQuote' is not null then raise exception using message='INVALID_QUOTE';end if;
  if p_data->>'category' is not null and not exists(select from wow_fin.resources r where r.workspace=w and r.kind='category' and r.id=(p_data->>'category')::uuid and
    (r.profile->>'active')::boolean and r.profile->>'direction' in ('both',p_data->>'kind')) then raise exception using message='INVALID_CATEGORY';end if;
  if p_data->'party'->>'type'='customer' and (not wow_fin.can(ctx,'customers.view') or not exists(select from public.wow_records r where r.workspace_id=w and r.store='companies' and r.record_id=p_data->'party'->'id' and r.deleted_at is null)) then raise exception using message='INVALID_CUSTOMER';end if;
  if p_data->'party'->>'type'='vendor' and not exists(select from wow_fin.resources r where r.workspace=w and r.kind='vendor' and r.id=(p_data->'party'->>'id')::uuid and (r.profile->>'active')::boolean) then raise exception using message='INVALID_VENDOR';end if;
  if exists(select from jsonb_array_elements_text(p_data->'attachments') a where not exists(select from wow_fin.attachments f where f.workspace=w and f.scope=s and f.id=a::uuid)) then raise exception using message='INVALID_ATTACHMENT';end if;
  d=(p_data->>'day')::date;kind=p_data->>'kind';val=round((p_data->>'amount')::numeric*rate,2);if val<=0 then raise exception using message='INVALID_POSTING';end if;
  if p_data->>'replaces' is not null then
   rev=(p_data->>'replaces')::uuid;
   if not exists(select from wow_fin.journal j where j.workspace=w and j.id=rev and j.kind in ('income','expense')) then raise exception using message='INVALID_REVERSAL';end if;
   select * into orig from wow_fin.journal j where j.workspace=w and j.id=rev;
   perform set_config('wow_fin.correcting',rev::text,true);
   perform wow_fin.reverse_entry(w,uid,wow_fin.derived(command::text||'correction'),rev,s,orig.day,'Correction');perform set_config('wow_fin.correcting','',true);end if;
  perform wow_fin.post(w,uid,command,s,kind,d,input||jsonb_build_object('originalAmount',p_data->>'amount','originalCurrency',p_data->>'currency','fxRate',rate::text,'fxSource',fx.source),jsonb_build_array(jsonb_build_object('box',p_data->>'box','amount',case when kind='expense' then -val else val end)));
  if rev is not null and exists(select from wow_fin.legs l where l.workspace=w and l.entry=rev and wow_fin.balance(w,l.box)<0) then raise exception using message='INVALID_INSUFFICIENT_BALANCE';end if;res=jsonb_build_object('id',command);
 elsif act like '%.quote.manual' or act like '%.quote.live' then
  if (s='metals')<>((p_data->>'base') in ('gold','silver')) then raise exception using message='INVALID_QUOTE';end if;
  observation=p_data->'observation';method=case when act like '%.live' then 'live' else 'manual' end;
  if method='live' then
   if observation is null then raise exception using message='INVALID_QUOTE';end if;
   raw_rate=(observation->>'raw')::numeric;observed=(observation->>'at')::timestamptz;source=observation->>'source';unit=observation->>'unit';
  else raw_rate=(p_data->>'rate')::numeric;observed=(p_data->>'at')::timestamptz;source=p_data->>'source';unit=case when s='metals' then 'gram' else 'currency' end;end if;
  if observed>now()+interval '5 minutes' or raw_rate<=0 or coalesce(source,'')='' then raise exception using message='INVALID_QUOTE';end if;
  rate=round(case when unit='troy_ounce' then raw_rate/31.1034768 else raw_rate end,8);
  if method='live' and current_setting('wow_fin.importing',true)='yes' then method='imported';end if;
  insert into wow_fin.quotes values(w,command,p_data->>'base',p_data->>'counter',rate,observed,now(),source,method,unit,raw_rate);
  res=jsonb_build_object('id',command,'rate',rate::text,'at',observed,'source',source);
 elsif act='finance.transfer' then
  d=(p_data->>'day')::date;val=(p_data->>'amount')::numeric;cur=wow_fin.box_currency(w,p_data->>'fromBox');dst=wow_fin.box_currency(w,p_data->>'toBox');
  if p_data->>'fromBox'=p_data->>'toBox' then raise exception using message='INVALID_TRANSFER';end if;
  if cur=dst then if p_data->>'quote' is not null then raise exception using message='INVALID_QUOTE';end if;converted=val;
  else select * into quote from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'quote')::uuid and q.base=cur and q.counter=dst and q.observed::date<=d;
   if quote.id is null then raise exception using message='INVALID_QUOTE';end if;converted=round(val*quote.rate,2);end if;
  if converted<=0 then raise exception using message='INVALID_TRANSFER';end if;
  perform wow_fin.post(w,uid,command,s,'transfer',d,input||jsonb_build_object('received',converted::text,'rate',coalesce(quote.rate,1)::text,'source',quote.source),
   jsonb_build_array(jsonb_build_object('box',p_data->>'fromBox','amount',-val),jsonb_build_object('box',p_data->>'toBox','amount',converted)));
  res=jsonb_build_object('id',command,'received',converted::text);
 elsif act='metals.trade' then
  d=(p_data->>'day')::date;cash=p_data->>'box';cur=wow_fin.box_currency(w,cash);kind=p_data->>'kind';gm=(p_data->>'grams')::numeric;
  select * into quote from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'quote')::uuid and q.base=p_data->>'metal' and q.observed::date<=d;
  if quote.id is null or gm<=0 then raise exception using message='INVALID_QUOTE';end if;
  if quote.counter=cur then
   if p_data->>'fxQuote' is not null then raise exception using message='INVALID_QUOTE';end if;rate=1;
  else
   select * into fx from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'fxQuote')::uuid and q.base=quote.counter and q.counter=cur and q.observed::date<=d;
   if fx.id is null then raise exception using message='INVALID_QUOTE';end if;rate=fx.rate;end if;
  val=round(gm*quote.rate*rate,2);if val<=0 then raise exception using message='INVALID_POSTING';end if;
  perform wow_fin.post(w,uid,command,s,kind,d,input||jsonb_build_object('rate',quote.rate::text,'source',quote.source,'observed',quote.observed,'priceCurrency',quote.counter,'fxRate',rate::text,'fxSource',fx.source),jsonb_build_array(jsonb_build_object('box',cash,
  'amount',case when kind='buy' then -val else val end)),quote.base,case when kind='buy' then gm else -gm end);res=jsonb_build_object('id',command,'total',val::text);
 elsif act='payroll.attendance' then
  for row in select value from jsonb_array_elements(p_data->'rows') loop perform wow_fin.attend(w,uid,command,row);end loop;res=jsonb_build_object('count',jsonb_array_length(p_data->'rows'));
 elsif act='payroll.remove' then perform wow_fin.attend(w,uid,command,p_data,true);res=jsonb_build_object('id',p_data->>'id');
 elsif act='payroll.pay' then
  per=((p_data->>'period')||'-01')::date;d=(p_data->>'day')::date;rows='[]'::jsonb;
  if d<per then raise exception using message='INVALID_PAY_DATE';end if;
  for row in select value from jsonb_array_elements(p_data->'employees') loop
   employee=(row->>'employee')::uuid;cash=row->>'box';sal=wow_fin.salary(w,employee,per);
   if (sal->>'paid')::boolean then raise exception using message='INVALID_PAID_PERIOD';end if;
   if not (sal->>'eligible')::boolean or (sal->>'net')::numeric<=0 then raise exception using message='INVALID_SALARY';end if;
   if (sal->>'remaining')::numeric<>(row->>'expected')::numeric then raise exception using message='CONFLICT';end if;
   if wow_fin.box_currency(w,cash)<>sal->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
   val=coalesce((row->>'amount')::numeric,(sal->>'remaining')::numeric);
   if val<=0 or val>(sal->>'remaining')::numeric then raise exception using message='INVALID_SALARY_AMOUNT';end if;
   entry=wow_fin.derived(command::text||employee::text);
   perform wow_fin.post(w,uid,entry,s,'salary',d,jsonb_build_object('employee',employee,'period',p_data->>'period','note',p_data->>'note'),jsonb_build_array(jsonb_build_object('box',cash,'amount',-val)));
   if not (sal->>'frozen')::boolean then insert into wow_fin.slips(workspace,employee,period,entry,details) values(w,employee,per,entry,sal||jsonb_build_object('box',cash,'day',d));end if;
   rows=rows||jsonb_build_array(entry);
  end loop;res=jsonb_build_object('payments',rows);
 elsif act in ('finance.reverse','payroll.reverse','metals.reverse') then
  kid=(p_data->>'id')::uuid;
  if s='payroll' and exists(select from wow_fin.attendance a where a.workspace=w and a.advance_entry=kid and a.active) then raise exception using message='INVALID_ATTENDANCE_REVERSAL';end if;
  perform wow_fin.reverse_entry(w,uid,command,kid,s,(p_data->>'day')::date,p_data->>'reason');res=jsonb_build_object('id',command);
 elsif act='finance.restore' then
  if p_data->>'workspace'<>w::text then raise exception using message='INVALID_ARCHIVE_WORKSPACE';end if;
  kid=(p_data->>'stage')::uuid;
  if kid is not null and not exists(select from wow_fin.imports i where i.workspace=w and i.id=kid and i.actor=uid and i.scope=s and i.total=i.received and i.expires>now()) then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
  begin
   perform set_config('wow_fin.importing','yes',true);
   for row in select e.value from (
    select 0 start_index,p_data->'commands' commands where kid is null union all
    select c.start_index,c.commands from wow_fin.import_chunks c where c.workspace=w and c.stage=kid
   ) c cross join lateral jsonb_array_elements(c.commands) with ordinality e(value,ord) order by c.start_index,e.ord loop
    scope_cmd=case when row->>'action'='finance.attach' then row->'data'->>'scope' else split_part(row->>'action','.',1) end;
    if (scope_cmd<>s and s<>'all') or row->>'action' in ('finance.restore','finance.restore.stage','finance.archive','finance.attachment') or row->>'action' like '%.list' or row->>'action' like '%.legacy.detail' or row->>'action' like '%.check' then raise exception using message='INVALID_ARCHIVE_COMMAND';end if;
    if exists(select from wow_fin.receipts r where r.workspace=w and r.id=(row->'data'->>'commandId')::uuid) then count_existing=count_existing+1;else count_new=count_new+1;end if;
    perform public.wow_finance_service(row->>'action',(row->'data')||jsonb_build_object('userId',uid,'sessionId',sid));
   end loop;
   perform set_config('wow_fin.importing','',true);
   if (p_data->>'preview')::boolean then raise exception using errcode='ZF001',message='preview';end if;
  exception when sqlstate 'ZF001' then null;end;
  res=jsonb_build_object('new',count_new,'existing',count_existing,'preview',(p_data->>'preview')::boolean);
  if (p_data->>'preview')::boolean then return res;end if;
  if kid is not null then delete from wow_fin.imports where workspace=w and id=kid;end if;
 else raise exception using message='INVALID_FINANCE_ACTION';end if;
 insert into wow_fin.receipts(workspace,id,scope,action,request,result,actor) values(w,command,s,act,case when act='finance.restore' and input ? 'commands' then input-'commands'||jsonb_build_object('commandsDigest',md5((input->'commands')::text)) else input end,res,uid);
 insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details) values(w,uid,s,command::text,act,jsonb_build_object('module',s));
 return res;
end $$;

do $$ declare r record;begin
 for r in select tablename from pg_catalog.pg_tables where schemaname='wow_fin' loop
  execute format('alter table wow_fin.%I enable row level security',r.tablename);end loop;end $$;
revoke all on all tables in schema wow_fin from public,anon,authenticated;
revoke all on all sequences in schema wow_fin from public,anon,authenticated;
revoke all on all functions in schema wow_fin from public,anon,authenticated;
revoke all on function public.wow_finance_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_finance_service(text,jsonb) to service_role;



-- Source: modules/gallery.sql
-- Native catalog publication, inventory, retail orders and purchaser-owned resale.
-- Apply after wow-schema.sql. All calls enter through the existing WOW Auth session.

insert into public.wow_permission_catalog(permission,owner_only)
select section||'.'||cap,false from (values
 ('gallery',array['view','edit','delete','print','export']),('orders',array['view','edit','delete','print','export']),
 ('myorders',array['view','edit','print','export'])
) s(section,caps) cross join lateral unnest(caps) cap on conflict(permission) do nothing;

-- Verified, display-only Galeri.TR source snapshots. No commerce endpoint consults this table.
create table if not exists public.wow_gallery_source_inventory (
 workspace_id uuid not null references public.wow_workspaces,
 source_id bigint not null,
 title text not null, collection text, category_label text, stock integer, source_price numeric,
 active boolean not null, pieces jsonb not null check(jsonb_typeof(pieces)='array'),
 image_key text check(image_key is null or image_key='inventory-3'), primary key(workspace_id,source_id)
);
alter table public.wow_gallery_source_inventory enable row level security;
revoke all on public.wow_gallery_source_inventory from public,anon,authenticated;

create table if not exists public.wow_gallery_listings (
 workspace_id uuid not null references public.wow_workspaces, product_id jsonb not null check(jsonb_typeof(product_id) in ('number','string')),
 published boolean not null default false, stock integer not null default 0 check(stock between 0 and 1000000),
 price_minor bigint check(price_minor between 0 and 99999999999), currency text not null default 'USD' check(currency in('USD','TRY','EUR','SYP')),
 collection text not null default '',badge text not null default '',specs jsonb not null default '{}' check(jsonb_typeof(specs)='object'),
 version bigint not null default 1,primary key(workspace_id,product_id)
);
create table if not exists public.wow_gallery_presentation (
 workspace_id uuid primary key references public.wow_workspaces,value jsonb not null default '{}',version bigint not null default 1
);
create table if not exists public.wow_gallery_orders (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.wow_workspaces,
 account_id uuid not null references public.wow_accounts,number text not null,customer_name text not null,note text not null default '',
 admin_note text not null default '',customer_note text not null default '',status text not null default 'pending' check(status in('pending','manufacturing','ready','delivered','cancelled')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),delivered_at timestamptz,archived_at timestamptz,version bigint not null default 1,
 unique(workspace_id,number)
);
create index if not exists wow_gallery_order_scope on public.wow_gallery_orders(workspace_id,account_id,created_at desc,id) where archived_at is null;
create index if not exists wow_gallery_staff_orders on public.wow_gallery_orders(workspace_id,created_at desc,id) where archived_at is null;
create table if not exists public.wow_gallery_lines (
 order_id uuid not null references public.wow_gallery_orders,product_id jsonb not null,
 name text not null,collection text not null default '',price_minor bigint not null check(price_minor between 0 and 99999999999),
 currency text not null check(currency in('USD','TRY','EUR','SYP')),quantity integer not null check(quantity between 0 and 1000000),
 image_path text,retail_minor bigint check(retail_minor between 0 and 99999999999),show_base boolean not null default true,
 show_retail boolean not null default true,show_in_print boolean not null default true,hidden boolean not null default false,
 preference_version bigint not null default 0,position integer not null,primary key(order_id,product_id)
);
create table if not exists public.wow_gallery_sales (
 id uuid primary key default gen_random_uuid(),order_id uuid not null,product_id jsonb not null,quantity integer not null check(quantity between 1 and 1000000),
 price_minor bigint not null check(price_minor between 0 and 99999999999),buyer text not null default '',phone text not null default '',note text not null default '',
 created_at timestamptz not null default now(),reversed_at timestamptz,
 foreign key(order_id,product_id) references public.wow_gallery_lines(order_id,product_id)
);
create index if not exists wow_gallery_sale_line on public.wow_gallery_sales(order_id,product_id,created_at desc);
create table if not exists public.wow_gallery_print_profiles (
 workspace_id uuid not null references public.wow_workspaces,account_id uuid not null references public.wow_accounts,
 value jsonb not null default '{}',version bigint not null default 1,primary key(workspace_id,account_id)
);
create table if not exists public.wow_gallery_assets (
 id uuid primary key,workspace_id uuid not null references public.wow_workspaces,account_id uuid not null references public.wow_accounts,
 purpose text not null check(purpose in('presentation','print')),content_type text not null check(content_type in('jpeg','png','webp')),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),size_bytes integer not null check(size_bytes between 12 and 4194304),
 path text not null unique,ready boolean not null default false,created_at timestamptz not null default now()
);
create index if not exists wow_gallery_assets_scope on public.wow_gallery_assets(workspace_id,account_id);
-- Keep the UUID and immutable object path after deletion so a delayed upload
-- cannot reuse an acknowledged object. Trash stays charged until Storage ACKs.
alter table public.wow_gallery_assets
 add column if not exists lifecycle text not null default 'active' check(lifecycle in ('active','trash','removed')),
 -- Existing rows get a full initial grace period because their last edit was
 -- not recorded by earlier releases. Reapplying this module preserves it.
 add column if not exists touched_at timestamptz default now();
create index if not exists wow_gallery_asset_quota on public.wow_gallery_assets(workspace_id,account_id)
 include(size_bytes) where lifecycle<>'removed';
create index if not exists wow_gallery_asset_rate on public.wow_gallery_assets(workspace_id,account_id,created_at);
create index if not exists wow_gallery_order_image on public.wow_gallery_lines(image_path) where image_path is not null;

create or replace function public.wow_gallery_object_path(wid uuid,owner_id uuid,asset_id uuid,extension text) returns text
language sql immutable strict set search_path='' as $$
 select wid::text||'/gallery/'||owner_id::text||'/'||asset_id::text||'.'||extension
$$;
-- Both the previous and current presentation are scanned on an edit. A hidden
-- slide, card, or historical background carries the same lifetime as a visible one.
create or replace function public.wow_gallery_image_ids(settings jsonb) returns text[]
language sql immutable set search_path='' as $$
 select array(select distinct lower(ref) from (
  select settings as item union all select jsonb_path_query(settings,'$.slides[*]')
  union all select jsonb_path_query(settings,'$.cards[*]')
 ) parts cross join lateral unnest(array[item->>'imageId',item->>'logoId',item->>'ogImageId',item->>'backgroundId',item->>'backgroundImageId']) ref
 where ref is not null)
$$;
create index if not exists wow_gallery_profile_images on public.wow_gallery_print_profiles using gin(public.wow_gallery_image_ids(value));
create table if not exists public.wow_gallery_commands (
 workspace_id uuid not null references public.wow_workspaces,account_id uuid not null references public.wow_accounts,request_id uuid not null,
 action text not null,fingerprint bytea not null,result jsonb not null,created_at timestamptz not null default now(),primary key(workspace_id,account_id,request_id)
);

alter table public.wow_gallery_orders add column if not exists customer_note text not null default '';
create table if not exists public.wow_gallery_notification_outbox (
 id uuid primary key default gen_random_uuid(),event_id uuid not null,workspace_id uuid not null references public.wow_workspaces,
 recipient_id uuid not null references public.wow_accounts,kind text not null check(kind in('order.created','order.updated','stock.updated')),
 source_id jsonb not null,event_version bigint not null check(event_version>0),order_id uuid references public.wow_gallery_orders,
 product_id jsonb,order_status text,created_at timestamptz not null default now(),handed_off_at timestamptz,
 unique(workspace_id,kind,source_id,event_version,recipient_id),unique(event_id,recipient_id),
 check ((kind='stock.updated' and order_id is null and product_id is not null and order_status is null)
    or (kind in('order.created','order.updated') and order_id is not null and product_id is null and order_status is not null))
);
create index if not exists wow_gallery_notice_pending on public.wow_gallery_notification_outbox(created_at,id) where handed_off_at is null;
create or replace function public.wow_gallery_can(ctx jsonb,cap text) returns boolean
language sql immutable set search_path='' as $$
 select ctx->'account'->>'role'='owner' or ((ctx->'account'->'permissions') ? cap and
 (ctx->'account'->'permissions') ? (split_part(cap,'.',1)||'.view'))
$$;
-- The shared worker claims these private rows; recheck this helper immediately
-- before sending to each eligible device. A null result means suppress delivery.
create or replace function public.wow_gallery_notice_payload(notice_id uuid,recipient uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object('id',n.id,'eventId',n.event_id,'workspaceId',n.workspace_id,'recipientId',n.recipient_id,
 'kind',n.kind,'version',n.event_version,'orderId',n.order_id,'productId',n.product_id,'route',case n.kind when 'stock.updated' then 'gallery'
 when 'order.created' then 'gallery-orders' else 'my-orders' end))
 from public.wow_gallery_notification_outbox n join public.wow_accounts a on a.id=n.recipient_id and a.workspace_id=n.workspace_id
 join public.wow_workspaces w on w.id=n.workspace_id
 left join public.wow_gallery_orders o on o.id=n.order_id and o.workspace_id=n.workspace_id
 where n.id=notice_id and n.recipient_id=recipient and w.status='active' and a.status='active'
 and (a.expires_at is null or a.expires_at>now()) and n.created_at>now()-interval '72 hours'
 and case n.kind when 'stock.updated' then public.wow_gallery_can(jsonb_build_object('account',public.wow_profile(a)),'gallery.view')
   and exists(select 1 from public.wow_gallery_listings g join public.wow_records p on p.workspace_id=g.workspace_id and p.store='products'
      and p.record_id=g.product_id and p.deleted_at is null where g.workspace_id=n.workspace_id and g.product_id=n.product_id and g.published and g.version=n.event_version)
 when 'order.created' then o.id is not null and o.archived_at is null and o.status<>'cancelled' and o.version>=n.event_version
   and public.wow_gallery_can(jsonb_build_object('account',public.wow_profile(a)),'orders.view')
 else o.id is not null and o.archived_at is null and o.account_id=a.id and o.status=n.order_status and o.version>=n.event_version
   and not exists(select 1 from public.wow_gallery_notification_outbox newer where newer.order_id=o.id and newer.kind=n.kind
       and newer.recipient_id=n.recipient_id and newer.event_version>n.event_version)
   and public.wow_gallery_can(jsonb_build_object('account',public.wow_profile(a)),'myorders.view') end
$$;
create or replace function public.wow_gallery_enqueue_notice(wid uuid,actor uuid,kind_name text,target jsonb,version_no bigint,order_ref uuid,product_ref jsonb,
 buyer_id uuid,order_state text) returns void language plpgsql security definer set search_path='' as $$
declare eid uuid=gen_random_uuid();cap text=case kind_name when 'stock.updated' then 'gallery.view' when 'order.created' then 'orders.view' else 'myorders.view' end;
begin
 insert into public.wow_gallery_notification_outbox(event_id,workspace_id,recipient_id,kind,source_id,event_version,order_id,product_id,order_status)
 select eid,wid,a.id,kind_name,target,version_no,order_ref,product_ref,order_state from public.wow_accounts a where a.workspace_id=wid
 and a.id<>actor and a.status='active' and (a.expires_at is null or a.expires_at>now())
 and (kind_name<>'order.updated' or a.id=buyer_id) and public.wow_gallery_can(jsonb_build_object('account',public.wow_profile(a)),cap)
 on conflict(workspace_id,kind,source_id,event_version,recipient_id) do nothing;
end $$;
create or replace function public.wow_gallery_media_path(wid uuid,pid jsonb) returns text
language sql stable set search_path='' as $$
 select m.payload->>'storagePath' from public.wow_records p join public.wow_records m
 on m.workspace_id=p.workspace_id and m.store='media' and m.deleted_at is null
 and p.payload->>'image' = 'wfmedia:'||(m.record_id#>>'{}')
 where p.workspace_id=wid and p.store='products' and p.record_id=pid and p.deleted_at is null
 and not exists(select from public.wow_gallery_assets a where a.path=m.payload->>'storagePath' and (a.lifecycle<>'active' or not a.ready))
$$;
create or replace function public.wow_gallery_quote(wid uuid,pid jsonb) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('productId',p.record_id,'name',left(coalesce(p.payload->>'name',''),180),
 'collection',coalesce(nullif(g.collection,''),left(p.payload->>'type',80),'other'),'badge',coalesce(g.badge,''),
 'priceMinor',coalesce(g.price_minor,case when coalesce(p.payload->>'priceA',p.payload->>'priceUSD','') ~ '^[0-9]{1,10}([.][0-9]{1,12})?$'
  then case when round(coalesce(p.payload->>'priceA',p.payload->>'priceUSD')::numeric*100) <=99999999999
            then round(coalesce(p.payload->>'priceA',p.payload->>'priceUSD')::numeric*100)::bigint end end),
 'currency',case when g.price_minor is null then 'USD' else g.currency end,
 'customPrice',g.price_minor is not null,'published',coalesce(g.published,false),'stock',coalesce(g.stock,0),'version',coalesce(g.version,0),'specs',coalesce(g.specs,'{}'::jsonb),
 'hasImage',p.payload->>'image' like 'wfmedia:%',
 'dims',coalesce((select jsonb_agg(jsonb_build_object('name',left(coalesce(x->>'name',x->>'label',''),80),
 'l',left(x->>'l',24),'w',left(x->>'w',24),'h',left(x->>'h',24),'weight',left(coalesce(x->>'weight',x->>'kg'),24),
 'specs',coalesce((select jsonb_object_agg(f->>'id',x->'specs'->(f->>'id'))
   from jsonb_array_elements(presentation.value->'fields') f
   where f->'visible'='true' and jsonb_typeof(x->'specs'->(f->>'id'))='number'),'{}'::jsonb)) order by n)
 from jsonb_array_elements(case when jsonb_typeof(p.payload->'dims')='array' and p.payload->'dims'<>'[]' then p.payload->'dims'
   when coalesce(p.payload->>'dimL',p.payload->>'dimW',p.payload->>'dimH') is not null
   then jsonb_build_array(jsonb_build_object('l',p.payload->'dimL','w',p.payload->'dimW','h',p.payload->'dimH'))
   else '[]' end) with ordinality d(x,n) where n<=50),'[]'::jsonb),
 'weight',left(coalesce(p.payload->>'totalWeight',p.payload->>'weight',''),24))
 from public.wow_records p left join public.wow_gallery_listings g on g.workspace_id=p.workspace_id and g.product_id=p.record_id
 left join public.wow_gallery_presentation presentation on presentation.workspace_id=p.workspace_id
 where p.workspace_id=wid and p.store='products' and p.record_id=pid and p.deleted_at is null
$$;
create or replace function public.wow_gallery_order_json(o public.wow_gallery_orders,own_view boolean,staff_view boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',o.id,'number',o.number,'customer',o.customer_name,'status',o.status,'note',o.note,'customerNote',o.customer_note,
 'createdAt',o.created_at,'updatedAt',o.updated_at,'deliveredAt',o.delivered_at,'version',o.version,
 'items',coalesce((select jsonb_agg(jsonb_build_object('productId',l.product_id,'name',l.name,'collection',l.collection,'priceMinor',l.price_minor,
 'currency',l.currency,'quantity',l.quantity,'hasImage',l.image_path is not null)||
 case when own_view then jsonb_build_object('sold',(select coalesce(sum(s.quantity),0) from public.wow_gallery_sales s
 where s.order_id=l.order_id and s.product_id=l.product_id and s.reversed_at is null),'retailMinor',l.retail_minor,'showBase',l.show_base,
 'showRetail',l.show_retail,'showInPrint',l.show_in_print,'hidden',l.hidden,'preferenceVersion',l.preference_version) else '{}'::jsonb end
 order by l.position,l.product_id) from public.wow_gallery_lines l where l.order_id=o.id and l.quantity>0),'[]'::jsonb))||
 case when staff_view then jsonb_build_object('adminNote',o.admin_note) else '{}'::jsonb end
$$;
create or replace function public.wow_gallery_page(items jsonb,lim integer) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_object('items',case when jsonb_array_length(coalesce(items,'[]'))>lim then items-lim else coalesce(items,'[]') end,
 'hasMore',jsonb_array_length(coalesce(items,'[]'))>lim)
$$;

create or replace function public.wow_gallery_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid;
 mut boolean=p_action not in ('gallery.snapshot','gallery.orders','gallery.personal','gallery.sales','gallery.image');
 ctx jsonb;wid uuid;cap text; result jsonb; raw jsonb; entry jsonb; quoted jsonb; settings jsonb;
 items jsonb; pid jsonb; old_qty integer; new_qty integer; stock_delta integer; num_sold bigint; pos integer; delta_stock integer;
 ord public.wow_gallery_orders; line public.wow_gallery_lines; sale public.wow_gallery_sales; listing public.wow_gallery_listings;
 asset public.wow_gallery_assets; receipt public.wow_gallery_commands; command_id uuid; fingerprint bytea;
 oid uuid; asset_id uuid; stored_version bigint; lim integer=least(100,greatest(1,coalesce((p_data->>'limit')::integer,50)));
 start_row integer=greatest(0,coalesce((p_data->>'offset')::integer,0)); manage boolean=coalesce((p_data->>'manage')::boolean,false);
 customer_change boolean=false;staff boolean=p_action='gallery.orders' and p_data->>'scope'='staff'; target_status text; archive boolean=coalesce((p_data->>'archive')::boolean,false);
begin
 ctx=public.wow_actor(uid,sid,null,mut,mut);wid=(ctx->>'workspaceId')::uuid;
 cap=case p_action
 when 'gallery.snapshot' then case when manage then 'gallery.edit' else 'gallery.view' end
 when 'gallery.orders' then case when staff then 'orders.view' else 'myorders.view' end
 when 'gallery.personal' then 'myorders.view' when 'gallery.sales' then 'myorders.view'
 when 'gallery.stock' then 'gallery.edit' when 'gallery.order.place' then 'myorders.edit'
 when 'gallery.order.update' then case when archive then 'orders.delete' else 'orders.edit' end
 when 'gallery.sale' then 'myorders.edit' when 'gallery.sale.reverse' then 'myorders.edit'
 when 'gallery.preferences' then 'myorders.edit' when 'gallery.presentation' then 'gallery.edit'
 when 'gallery.image.prepare' then case p_data->>'purpose' when 'presentation' then 'gallery.edit' when 'print' then 'myorders.edit' end
 when 'gallery.image.commit' then case p_data->>'purpose' when 'presentation' then 'gallery.edit' when 'print' then 'myorders.edit' end
 when 'gallery.command.review' then case p_data->>'priorAction' when 'gallery.stock' then 'gallery.edit' when 'gallery.presentation' then 'gallery.edit'
   when 'gallery.order.place' then 'myorders.edit' when 'gallery.order.update' then 'orders.view' when 'gallery.sale' then 'myorders.edit'
   when 'gallery.sale.reverse' then 'myorders.edit' when 'gallery.preferences' then 'myorders.edit' end
 when 'gallery.image' then 'conditional' end;
 if cap is null then raise exception 'INVALID_GALLERY_ACTION'; end if;
 if cap<>'conditional' and not public.wow_gallery_can(ctx,cap) then raise exception 'ACCESS_DENIED'; end if;
 if p_action='gallery.order.place' and not public.wow_gallery_can(ctx,'gallery.view') then raise exception 'ACCESS_DENIED'; end if;
 if p_action='gallery.command.review' then
   -- A changed form can race a late response. Locking the same workspace makes
   -- either its original receipt or an explicit abandonment authoritative.
   command_id=(p_data->>'priorId')::uuid;
   if command_id is null then raise exception 'INVALID_GALLERY_INPUT';end if;
   select * into receipt from public.wow_gallery_commands c where c.workspace_id=wid and c.account_id=uid and c.request_id=command_id;
   if found then
     if receipt.action='abandoned' then return jsonb_build_object('completed',false);end if;
     if receipt.action<>p_data->>'priorAction' then raise exception 'IDEMPOTENCY_MISMATCH';end if;
     return jsonb_build_object('completed',true,'receipt',receipt.result);
   end if;
   insert into public.wow_gallery_commands(workspace_id,account_id,request_id,action,fingerprint,result)
     values(wid,uid,command_id,'abandoned',sha256(convert_to('abandoned','UTF8')),'{}');
   return jsonb_build_object('completed',false);
 end if;
 if mut and p_action not in('gallery.image.prepare','gallery.image.commit') then
   command_id=(p_data->>'commandId')::uuid;
   if command_id is null then raise exception 'INVALID_GALLERY_INPUT';end if;
   fingerprint=sha256(convert_to((p_data-'userId'-'sessionId'-'commandId')::text,'UTF8'));
   select * into receipt from public.wow_gallery_commands c where c.workspace_id=wid and c.account_id=uid and c.request_id=command_id;
   if found then
     if receipt.action<>p_action or receipt.fingerprint<>fingerprint then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
     return receipt.result;
   end if;
 end if;
 if p_action='gallery.snapshot' then
   select coalesce(value,'{}'::jsonb)||jsonb_build_object('version',version) into settings from public.wow_gallery_presentation where workspace_id=wid;
   settings=coalesce(settings,'{"version":0}'::jsonb);
   if not manage then
     settings=settings||jsonb_build_object('cards',coalesce((select jsonb_agg(v order by n) from jsonb_array_elements(settings->'cards') with ordinality x(v,n) where v->'visible'='true'),'[]'::jsonb),
       'slides',coalesce((select jsonb_agg(v order by n) from jsonb_array_elements(settings->'slides') with ordinality x(v,n) where v->'visible'='true'),'[]'::jsonb),
       'fields',coalesce((select jsonb_agg(v order by n) from jsonb_array_elements(settings->'fields') with ordinality x(v,n) where v->'visible'='true'),'[]'::jsonb));
   end if;
   select jsonb_agg(public.wow_gallery_quote(wid,k.record_id) order by k.record_id) into items from
   (select p.record_id from public.wow_records p left join public.wow_gallery_listings g on g.workspace_id=p.workspace_id and g.product_id=p.record_id
    where p.workspace_id=wid and p.store='products' and p.deleted_at is null and (manage or g.published) order by p.record_id limit lim+1 offset start_row) k;
   if not manage then
     select jsonb_agg(v||jsonb_build_object('specs',coalesce((select jsonb_object_agg(spec.key,spec.value) from jsonb_each(v->'specs') spec
       where exists(select 1 from jsonb_array_elements(settings->'fields') f where f->>'id'=spec.key)),'{}'::jsonb)) order by n)
     into items from jsonb_array_elements(items) with ordinality x(v,n);
   end if;
   return public.wow_gallery_page(items,lim)||jsonb_build_object('presentation',settings,'sourceItems',
     case when start_row=0 then coalesce((select jsonb_agg(jsonb_build_object(
       'sourceId',s.source_id,'title',s.title,'collection',s.collection,'categoryLabel',s.category_label,
       'stock',s.stock,'priceLabel',case when s.source_price is not null then s.source_price::text||' ₺' end,
       'legacyImage',s.image_key,'pieces',s.pieces) order by s.source_id)
       from public.wow_gallery_source_inventory s where s.workspace_id=wid and s.active),'[]'::jsonb) else '[]'::jsonb end);
 elsif p_action in('gallery.orders','gallery.personal') then
   select jsonb_agg(public.wow_gallery_order_json(q.order_row,not staff,staff) order by q.created_at desc,q.id) into items from
   (select o as order_row,o.created_at,o.id from public.wow_gallery_orders o where o.workspace_id=wid and o.archived_at is null and (staff or o.account_id=uid)
    and (coalesce(p_data->>'status','')='' or o.status=p_data->>'status') order by o.created_at desc,o.id limit lim+1 offset start_row) q;
   result=public.wow_gallery_page(items,lim);
   if p_action='gallery.personal' then
     select value||jsonb_build_object('version',version) into settings from public.wow_gallery_print_profiles where workspace_id=wid and account_id=uid;
     result=result||jsonb_build_object('print',coalesce(settings,'{"version":0}'::jsonb));
   end if;
   return result;
 elsif p_action='gallery.sales' then
   oid=(p_data->>'orderId')::uuid;pid=p_data->'productId';
   if not exists(select 1 from public.wow_gallery_orders o join public.wow_gallery_lines l on l.order_id=o.id
      where o.workspace_id=wid and o.account_id=uid and o.id=oid and l.product_id=pid) then raise exception 'ACCESS_DENIED'; end if;
   select jsonb_agg(jsonb_build_object('id',s.id,'quantity',s.quantity,'priceMinor',s.price_minor,'buyer',s.buyer,'phone',s.phone,
     'note',s.note,'createdAt',s.created_at,'reversedAt',s.reversed_at) order by s.created_at desc,s.id) into items
   from(select x.* from public.wow_gallery_sales x where x.order_id=oid and x.product_id=pid order by x.created_at desc,x.id limit lim+1 offset start_row) s;
   return public.wow_gallery_page(items,lim);
 elsif p_action='gallery.image' then
   if p_data->>'assetId' is not null then
     select * into asset from public.wow_gallery_assets a where a.id=(p_data->>'assetId')::uuid and a.workspace_id=wid and a.ready and a.lifecycle='active'
       and a.path=public.wow_gallery_object_path(a.workspace_id,a.account_id,a.id,a.content_type);
     if asset.id is null then raise exception 'ACCESS_DENIED'; end if;
     if asset.purpose='print' then
       if asset.account_id<>uid or not public.wow_gallery_can(ctx,'myorders.view') then raise exception 'ACCESS_DENIED'; end if;
     elsif not public.wow_gallery_can(ctx,'gallery.edit') then
       select value into settings from public.wow_gallery_presentation where workspace_id=wid;
       if not public.wow_gallery_can(ctx,'gallery.view') or not coalesce((settings->>'logoId'=asset.id::text or settings->>'ogImageId'=asset.id::text
         or exists(select 1 from jsonb_array_elements(coalesce(settings->'slides','[]')||coalesce(settings->'cards','[]')) e
           where e->>'imageId'=asset.id::text and e->'visible'='true')),false) then raise exception 'ACCESS_DENIED'; end if;
     end if;
     -- An editor can spend time with an uploaded draft before applying it.
     if asset.purpose='print' or public.wow_gallery_can(ctx,'gallery.edit') then
       update public.wow_gallery_assets set touched_at=now() where id=asset.id and coalesce(touched_at,created_at)<now()-interval '1 day';
     end if;
     return jsonb_build_object('path',asset.path);
   end if;
   pid=p_data->'productId';
   if p_data->>'orderId' is not null then
     select o.* into ord from public.wow_gallery_orders o where o.id=(p_data->>'orderId')::uuid and o.workspace_id=wid and o.archived_at is null;
     if ord.id is null or not (public.wow_gallery_can(ctx,'orders.view') or ord.account_id=uid and public.wow_gallery_can(ctx,'myorders.view')) then raise exception 'ACCESS_DENIED';end if;
     select * into line from public.wow_gallery_lines l where l.order_id=ord.id and l.product_id=pid and l.quantity>0;
     if line.order_id is null or exists(select from public.wow_gallery_assets a where a.path=line.image_path and (a.lifecycle<>'active' or not a.ready))
       then raise exception 'ACCESS_DENIED';end if;
     return jsonb_build_object('path',line.image_path);
   end if;
   if not public.wow_gallery_can(ctx,'gallery.view') or not (public.wow_gallery_can(ctx,'gallery.edit') or exists
     (select 1 from public.wow_gallery_listings g where g.workspace_id=wid and g.product_id=pid and g.published)) then raise exception 'ACCESS_DENIED';end if;
   return jsonb_build_object('path',public.wow_gallery_media_path(wid,pid));
 elsif p_action in('gallery.image.prepare','gallery.image.commit') then
   asset_id=(p_data->>'commandId')::uuid;
   select * into asset from public.wow_gallery_assets a where a.id=asset_id;
   if asset.id is null then
     if p_action<>'gallery.image.prepare' or not (p_data->>'type'=any(array['jpeg','png','webp'])) then raise exception 'INVALID_IMAGE';end if;
     if exists(select from public.wow_gallery_assets a where a.workspace_id=wid and a.lifecycle<>'removed'
       having coalesce(sum(a.size_bytes),0)+(p_data->>'size')::int>268435456
       or coalesce(sum(a.size_bytes) filter(where a.account_id=uid),0)+(p_data->>'size')::int>67108864
       or count(*) filter(where a.account_id=uid)>=256) then raise exception 'INVALID_STORAGE_QUOTA';end if;
     if (select count(*) from (select 1 from public.wow_gallery_assets a where a.workspace_id=wid and a.account_id=uid
       and a.created_at>now()-interval '1 hour' limit 64) recent)>=64 then raise exception 'RATE_LIMITED';end if;
     insert into public.wow_gallery_assets(id,workspace_id,account_id,purpose,content_type,digest,size_bytes,path)
       values(asset_id,wid,uid,p_data->>'purpose',p_data->>'type',p_data->>'digest',(p_data->>'size')::int,
        public.wow_gallery_object_path(wid,uid,asset_id,p_data->>'type')) returning * into asset;
   end if;
   if asset.lifecycle<>'active' or asset.path<>public.wow_gallery_object_path(asset.workspace_id,asset.account_id,asset.id,asset.content_type)
     or asset.workspace_id<>wid or asset.account_id<>uid or asset.purpose<>p_data->>'purpose' or asset.digest<>p_data->>'digest'
     or asset.content_type<>p_data->>'type' or asset.size_bytes<>(p_data->>'size')::int then raise exception 'IDEMPOTENCY_MISMATCH';end if;
   if p_action='gallery.image.prepare' then
     update public.wow_gallery_assets set touched_at=now() where id=asset_id;
     return jsonb_build_object('path',asset.path,'ready',asset.ready);
   end if;
   update public.wow_gallery_assets set ready=true,touched_at=now() where id=asset_id;
   return jsonb_build_object('assetId',asset_id);
 elsif p_action='gallery.stock' then
   for entry in select value from jsonb_array_elements(p_data->'rows') loop
     pid=entry->'productId';quoted=public.wow_gallery_quote(wid,pid);
     if quoted is null then raise exception 'INVALID_PRODUCT';end if;
     if (quoted->>'version')::bigint<>(entry->>'version')::bigint then raise exception 'CONFLICT';end if;
     insert into public.wow_gallery_listings(workspace_id,product_id,published,stock,price_minor,currency,collection,badge,specs)
       values(wid,pid,(entry->>'published')::boolean,(entry->>'stock')::int,(entry->>'priceMinor')::bigint,entry->>'currency',
         entry->>'collection',entry->>'badge',entry->'specs')
       on conflict(workspace_id,product_id) do update set published=excluded.published,stock=excluded.stock,price_minor=excluded.price_minor,
         currency=excluded.currency,collection=excluded.collection,badge=excluded.badge,specs=excluded.specs,version=public.wow_gallery_listings.version+1 returning * into listing;
     if listing.published and (not (quoted->>'published')::boolean or (quoted->>'stock')::integer<>listing.stock) then
       perform public.wow_gallery_enqueue_notice(wid,uid,'stock.updated',pid,listing.version,null,pid,null,null);
     end if;
   end loop;
   result=jsonb_build_object('changed',jsonb_array_length(p_data->'rows'));
 elsif p_action in('gallery.order.place','gallery.order.update') then
   if p_action='gallery.order.place' then
     oid=gen_random_uuid();target_status='pending';
     insert into public.wow_gallery_orders(id,workspace_id,account_id,number,customer_name,note)
      values(oid,wid,uid,'G-'||to_char(now(),'YYYYMMDD')||'-'||upper(left(replace(oid::text,'-',''),14)),ctx->'account'->>'name',p_data->>'note') returning * into ord;
     items=p_data->'items';
   else
     select * into ord from public.wow_gallery_orders o where o.workspace_id=wid and o.id=(p_data->>'orderId')::uuid and o.archived_at is null;
     if ord.id is null then raise exception 'INVALID_ORDER';end if;
     if ord.version<>(p_data->>'version')::bigint then raise exception 'CONFLICT';end if;
     oid=ord.id;target_status=case when archive then 'cancelled' else coalesce(p_data->>'status',ord.status) end;
     customer_change=target_status<>ord.status or coalesce(p_data->>'customerNote',ord.customer_note)<>ord.customer_note;
     items=coalesce(p_data->'items',(select jsonb_agg(jsonb_build_object('productId',l.product_id,'quantity',l.quantity) order by l.position,l.product_id)
       from public.wow_gallery_lines l where l.order_id=oid and l.quantity>0));
   end if;
   -- The actor gate locks the workspace; all stock reservations, order changes and
   -- private resale quantities below are checked against the same committed view.
   for pid in select all_ids.id from (select x->'productId' id from jsonb_array_elements(items) x
     union select l.product_id from public.wow_gallery_lines l where l.order_id=oid and l.quantity>0) all_ids order by all_ids.id loop
     select * into line from public.wow_gallery_lines l where l.order_id=oid and l.product_id=pid;
     old_qty=coalesce(line.quantity,0);
     select v,n::int into entry,pos from jsonb_array_elements(items) with ordinality x(v,n) where v->'productId'=pid;
     new_qty=coalesce((entry->>'quantity')::int,0);customer_change=customer_change or new_qty<>old_qty;
     select coalesce(sum(s.quantity),0) into num_sold from public.wow_gallery_sales s where s.order_id=oid and s.product_id=pid and s.reversed_at is null;
     if num_sold>new_qty or num_sold>0 and target_status not in('ready','delivered') then raise exception 'INVALID_SOLD_QUANTITY';end if;
     stock_delta=(case when target_status='cancelled' then 0 else new_qty end)-(case when ord.status='cancelled' then 0 else old_qty end);
     if stock_delta>0 or line.order_id is null then
       quoted=public.wow_gallery_quote(wid,pid);
       if quoted is null or quoted->'published'<>'true' or quoted->>'priceMinor' is null then raise exception 'INVALID_PRODUCT_UNAVAILABLE';end if;
       if line.order_id is null and entry->>'priceMinor' is not null and ((entry->>'priceMinor')::bigint<>(quoted->>'priceMinor')::bigint
         or entry->>'currency'<>quoted->>'currency') then raise exception 'CONFLICT';end if;
     end if;
     if stock_delta<>0 then
       update public.wow_gallery_listings g set stock=g.stock-stock_delta,version=g.version+1
         where g.workspace_id=wid and g.product_id=pid and (g.stock-stock_delta) between 0 and 1000000;
       if not found then raise exception 'INVALID_STOCK_QUANTITY';end if;
     end if;
     if line.order_id is null then
       insert into public.wow_gallery_lines(order_id,product_id,name,collection,price_minor,currency,quantity,image_path,position)
         values(oid,pid,quoted->>'name',quoted->>'collection',(quoted->>'priceMinor')::bigint,quoted->>'currency',new_qty,public.wow_gallery_media_path(wid,pid),pos);
     else
       update public.wow_gallery_lines l set quantity=new_qty,position=coalesce(pos,l.position) where l.order_id=oid and l.product_id=pid;
     end if;
   end loop;
   if p_action='gallery.order.update' then
     perform set_config('wow.workflow_gallery_acceptance',jsonb_build_object('actor',uid,'orderId',oid)::text,true);
     update public.wow_gallery_orders set status=target_status,updated_at=now(),version=version+1,admin_note=coalesce(p_data->>'adminNote',admin_note),customer_note=coalesce(p_data->>'customerNote',customer_note),
       delivered_at=case when target_status='delivered' then coalesce(delivered_at,now()) else null end,archived_at=case when archive then now() else archived_at end
       where id=oid returning * into ord;
     perform set_config('wow.workflow_gallery_acceptance','',true);
   end if;
   if p_action='gallery.order.place' then
     perform public.wow_gallery_enqueue_notice(wid,uid,'order.created',to_jsonb(oid),ord.version,oid,null,ord.account_id,ord.status);
   elsif customer_change and not archive then
     perform public.wow_gallery_enqueue_notice(wid,uid,'order.updated',to_jsonb(oid),ord.version,oid,null,ord.account_id,ord.status);
   end if;
   result=jsonb_build_object('orderId',oid,'number',ord.number,'version',ord.version,'status',ord.status);
 elsif p_action='gallery.sale' or p_action='gallery.preferences' and p_data->>'target'='line' then
   oid=(p_data->>'orderId')::uuid;pid=p_data->'productId';
   select * into ord from public.wow_gallery_orders o where o.workspace_id=wid and o.account_id=uid and o.id=oid and o.archived_at is null;
   select * into line from public.wow_gallery_lines l where l.order_id=oid and l.product_id=pid and l.quantity>0;
   if ord.id is null or line.order_id is null then raise exception 'ACCESS_DENIED';end if;
   if p_action='gallery.sale' then
     Select coalesce(sum(s.quantity),0) into num_sold from public.wow_gallery_sales s where s.order_id=oid and s.product_id=pid and s.reversed_at is null;
     if ord.status not in('ready','delivered') or num_sold+(p_data->>'quantity')::int>line.quantity then raise exception 'INVALID_SOLD_QUANTITY';end if;
     insert into public.wow_gallery_sales(order_id,product_id,quantity,price_minor,buyer,phone,note)
       values(oid,pid,(p_data->>'quantity')::int,(p_data->>'priceMinor')::bigint,p_data->>'buyer',p_data->>'phone',p_data->>'note') returning * into sale;
     result=jsonb_build_object('saleId',sale.id);
   else
     if line.preference_version<>(p_data->>'version')::bigint then raise exception 'CONFLICT';end if;
     update public.wow_gallery_lines l set retail_minor=(p_data->>'retailMinor')::bigint,show_base=(p_data->>'showBase')::boolean,
       show_retail=(p_data->>'showRetail')::boolean,show_in_print=(p_data->>'showInPrint')::boolean,hidden=(p_data->>'hidden')::boolean,
       preference_version=preference_version+1 where l.order_id=oid and l.product_id=pid;
     result=jsonb_build_object('version',line.preference_version+1);
   end if;
 elsif p_action='gallery.sale.reverse' then
   select s.* into sale from public.wow_gallery_sales s join public.wow_gallery_orders o on o.id=s.order_id
     where o.workspace_id=wid and o.account_id=uid and s.id=(p_data->>'saleId')::uuid;
   if sale.id is null then raise exception 'ACCESS_DENIED';end if;
   update public.wow_gallery_sales set reversed_at=coalesce(reversed_at,now()) where id=sale.id;
   result=jsonb_build_object('saleId',sale.id,'reversed',true);
 elsif p_action='gallery.preferences' then
   select version,value into stored_version,settings from public.wow_gallery_print_profiles where workspace_id=wid and account_id=uid;
   if coalesce(stored_version,0)<>(p_data->>'version')::bigint then raise exception 'CONFLICT';end if;
   if p_data->>'logoId' is not null and not exists(select 1 from public.wow_gallery_assets a where a.id=(p_data->>'logoId')::uuid
     and a.workspace_id=wid and a.account_id=uid and a.purpose='print' and a.ready and a.lifecycle='active') then raise exception 'ACCESS_DENIED';end if;
   update public.wow_gallery_assets a set touched_at=now() where a.workspace_id=wid and a.account_id=uid and a.lifecycle='active'
     and a.id::text=any(public.wow_gallery_image_ids(settings));
   raw=jsonb_build_object('name',p_data->>'name','phone',p_data->>'phone','footer',p_data->>'footer','logoId',p_data->'logoId');
   insert into public.wow_gallery_print_profiles(workspace_id,account_id,value) values(wid,uid,raw)
     on conflict(workspace_id,account_id) do update set value=excluded.value,version=public.wow_gallery_print_profiles.version+1;
   result=jsonb_build_object('version',coalesce(stored_version,0)+1);
 elsif p_action='gallery.presentation' then
   select version,value into stored_version,settings from public.wow_gallery_presentation where workspace_id=wid;
   if coalesce(stored_version,0)<>(p_data->>'version')::bigint then raise exception 'CONFLICT';end if;
   raw=p_data->'value';
   for asset_id in select unnest(public.wow_gallery_image_ids(raw))::uuid loop
     if not exists(select 1 from public.wow_gallery_assets a where a.workspace_id=wid and a.id=asset_id and a.purpose='presentation' and a.ready and a.lifecycle='active') then raise exception 'ACCESS_DENIED';end if;
   end loop;
   update public.wow_gallery_assets a set touched_at=now() where a.workspace_id=wid and a.lifecycle='active'
     and a.id::text=any(public.wow_gallery_image_ids(settings));
   insert into public.wow_gallery_presentation(workspace_id,value) values(wid,raw)
     on conflict(workspace_id) do update set value=excluded.value,version=public.wow_gallery_presentation.version+1;
   result=jsonb_build_object('version',coalesce(stored_version,0)+1);
 end if;
 insert into public.wow_gallery_commands(workspace_id,account_id,request_id,action,fingerprint,result)
 values(wid,uid,command_id,p_action,fingerprint,result);
 insert into public.wow_audit(workspace_id,actor_id,action,target_type,target_id,details)
 values(wid,uid,p_action,'gallery',coalesce(result->>'orderId',result->>'saleId',command_id::text),'{}');
 return result;
end $$;

do $$ declare n text;begin
 foreach n in array array['wow_gallery_listings','wow_gallery_presentation','wow_gallery_orders','wow_gallery_lines','wow_gallery_sales',
 'wow_gallery_print_profiles','wow_gallery_assets','wow_gallery_commands','wow_gallery_notification_outbox'] loop
 execute format('alter table public.%I enable row level security',n);
 execute format('revoke all on public.%I from public,anon,authenticated',n);
 end loop;
end $$;
revoke all on function public.wow_gallery_notice_payload(uuid,uuid), public.wow_gallery_enqueue_notice(uuid,uuid,text,jsonb,bigint,uuid,jsonb,uuid,text),
 public.wow_gallery_object_path(uuid,uuid,uuid,text),public.wow_gallery_image_ids(jsonb),
 public.wow_gallery_can(jsonb,text),public.wow_gallery_media_path(uuid,jsonb),public.wow_gallery_quote(uuid,jsonb),
 public.wow_gallery_order_json(public.wow_gallery_orders,boolean,boolean),public.wow_gallery_page(jsonb,integer),public.wow_gallery_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_gallery_service(text,jsonb),public.wow_gallery_notice_payload(uuid,uuid) to service_role;



-- Source: modules/assistant.sql
-- Apply after wow-schema.sql, finance.sql and chat.sql. All reads enter through verified Edge actors.

create schema if not exists wow_assist;
revoke all on schema wow_assist from public, anon, authenticated;
insert into public.wow_permission_catalog(permission) values ('assistant.view') on conflict do nothing;

-- Durable request tombstones prevent duplicate provider charges, including after answer expiry.
-- No prompt, search term, message body, name, record content or model prose is stored here.
create table if not exists wow_assist.requests (
  workspace uuid not null references public.wow_workspaces(id),
  actor uuid not null references public.wow_accounts(id),
  request_id uuid not null, session_id uuid not null, epoch bigint not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  evidence_hash text not null check (evidence_hash ~ '^[0-9a-f]{64}$'),
  mode text not null check (mode in ('search','checks','report','chat')),
  model text not null check (length(model) between 1 and 128),
  state text not null check (state in ('pending','done','failed')),
  lease uuid not null default gen_random_uuid(),
  started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
  input_tokens integer check (input_tokens >= 0), output_tokens integer check (output_tokens >= 0),
  error_code text,
  primary key(workspace,actor,request_id)
);
create index if not exists wow_ai_daily on wow_assist.requests(workspace,started_at);
alter table wow_assist.requests drop constraint if exists requests_mode_check;
alter table wow_assist.requests add constraint requests_mode_check check (mode in ('search','checks','report','chat','cad'));
create index if not exists wow_ai_failures on wow_assist.requests(workspace,finished_at) where state='failed';
create index if not exists wow_ai_pending on wow_assist.requests(started_at) where state='pending';
create table if not exists wow_assist.answers (
  workspace uuid not null, actor uuid not null, request_id uuid not null,
  sealed text not null check (length(sealed) between 36 and 24000),
  expires_at timestamptz not null,
  primary key(workspace,actor,request_id),
  foreign key(workspace,actor,request_id) references wow_assist.requests
);
create index if not exists wow_ai_expiry on wow_assist.answers(expires_at);
alter table wow_assist.requests enable row level security;
alter table wow_assist.answers enable row level security;
revoke all on wow_assist.requests,wow_assist.answers from public,anon,authenticated;

-- Scalar allowlist is applied BEFORE searching or grouping. Arbitrary nested JSON cannot become a match.
create or replace function wow_assist.field(doc jsonb,k text,lim integer) returns text
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(doc->k) in ('string','number')
    then left(btrim(regexp_replace(doc->>k,'[[:cntrl:]]+',' ','g')),lim) else '' end
$$;
create or replace function wow_assist.documents(w uuid,ctx jsonb,mode text,source text,term text)
returns jsonb language sql stable set search_path='' as $$
  with allowed as (
    select case r.store when 'companies' then 'customers' else r.store end kind,r.record_id,
      case r.store when 'invoices' then wow_assist.field(r.payload,'invNo',140)
           else wow_assist.field(r.payload,'name',140) end title,
      case r.store when 'companies' then wow_assist.field(r.payload,'type',80)
        when 'products' then wow_assist.field(r.payload,'type',80)
        when 'invoices' then coalesce(nullif(wow_assist.field(r.payload,'companyName',120),''),wow_assist.field(r.payload,'buyerName',120)) end detail,
      case when r.store='products' and length(r.payload->>'barcode') between 1 and 96
        then wow_assist.field(r.payload,'barcode',96) else '' end barcode
    from public.wow_records r
    where r.workspace_id=w and r.deleted_at is null and r.store in ('companies','products','invoices')
      and (r.payload->'deleted' is distinct from 'true'::jsonb and r.payload->'isDeleted' is distinct from 'true'::jsonb)
      and (source='all' or r.store=case source when 'customers' then 'companies' else source end)
      and wow_fin.can(ctx,(case r.store when 'companies' then 'customers' else r.store end)||'.view')
  ), marked as (
    select d.*, case when mode='checks' and barcode<>'' then count(*) over(partition by kind,barcode) else 0 end shared_code
    from allowed d
  ), candidates as (
    select d.*,item.reason,
      jsonb_build_object('source',d.kind,'record',left(d.record_id#>>'{}',180),'recordType',jsonb_typeof(d.record_id),
        'title',d.title,'detail',d.detail,'barcode',d.barcode,'finding',item.reason) as row
    from marked d cross join lateral unnest(case when mode='search' then array['match']::text[] else array_remove(array[
      case when d.title='' and d.kind='invoices' then 'missingReference' when d.title='' then 'missingName' end,
      case when d.kind='invoices' and d.detail='' then 'missingCustomer' end,
      case when d.kind='products' and d.detail='' then 'missingType' end,
      case when d.shared_code>1 then 'duplicateBarcode' end
    ],null) end) item(reason)
    where mode='checks' or strpos(lower(d.title||' '||d.detail||' '||d.barcode||' '||left(d.record_id#>>'{}',180)),lower(term))>0
  ), page as (
    select row,row_number() over(order by (reason='duplicateBarcode') desc,(lower(title)=lower(term)) desc,kind,title,record_id,reason) n
    from candidates order by (reason='duplicateBarcode') desc,(lower(title)=lower(term)) desc,kind,title,record_id,reason limit 13
  )
  select jsonb_build_object('rows',coalesce(jsonb_agg(row order by n) filter(where n<=12),'[]'::jsonb),'more',count(*)>12) from page
$$;

create or replace function wow_assist.evidence(ctx jsonb,uid uuid,sid uuid,spec jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  w uuid=(ctx->>'workspaceId')::uuid; mode text=spec->>'mode'; source text=spec->>'source';
  term text=spec->>'query'; month_start date; feed jsonb; evidence jsonb;
begin
  if mode='cad' then
    if w::text is distinct from spec->>'companyWorkspace' or not wow_fin.can(ctx,'manufacturing.view') then
      raise exception using message='ACCESS_DENIED'; end if;
    -- The private drawing stays on the device. The Edge supplies only the hash of the reviewed summary.
    if coalesce(spec->>'contextHash','') !~ '^[a-f0-9]{64}$' then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    evidence=jsonb_build_object('rows',jsonb_build_array(spec->>'contextHash'),'more',false);
  elsif mode in ('search','checks') then
    if source is null or source not in ('all','products','invoices','customers') or
       (mode='search' and (term is null or length(btrim(term)) not between 2 and 80)) then
      raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    if (source<>'all' and not wow_fin.can(ctx,source||'.view')) or
       not (wow_fin.can(ctx,'products.view') or wow_fin.can(ctx,'customers.view') or wow_fin.can(ctx,'invoices.view')) then
      raise exception using message='ACCESS_DENIED'; end if;
    evidence=wow_assist.documents(w,ctx,mode,source,coalesce(term,''));
  elsif mode='report' then
    if not wow_fin.can(ctx,'finance.view') then raise exception using message='ACCESS_DENIED'; end if;
    if coalesce(spec->>'month','') !~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$' then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    month_start=((spec->>'month')||'-01')::date;
    -- Aggregate the authoritative cash projection before pagination. A UI page
    -- of category/box groups is never the total for a whole month.
    select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('source','finance','month',spec->>'month',
      'currency',g.currency,'inflow',g.inflow::text,'outflow',g.outflow::text,'net',g.net::text,
      'entries',g.n::text,'finding',case sign(g.net) when 1 then 'netIn' when -1 then 'netOut' else 'netEven' end) order by g.currency),'[]'::jsonb),'more',false)
      into evidence from (
        select c.currency,coalesce(sum(c.amount) filter(where c.amount>0),0) inflow,
          coalesce(-sum(c.amount) filter(where c.amount<0),0) outflow,sum(c.amount) net,count(*) n
        from wow_fin.cash c where c.workspace=w and c.day>=month_start and c.day<month_start+interval '1 month'
        group by c.currency) g;
  elsif mode='chat' then
    if not wow_fin.can(ctx,'chat.view') then raise exception using message='ACCESS_DENIED'; end if;
    if spec->>'roomId' is null then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    -- chat.feed verifies active room membership, per-viewer hide/clear, deletion and expiry.
    feed=public.wow_chat_service('feed',jsonb_build_object('userId',uid,'sessionId',sid,'roomId',spec->>'roomId'));
    with eligible as (
      select m,ord from jsonb_array_elements(feed->'messages') with ordinality msg(m,ord)
      where m->>'event' is null and btrim(coalesce(m->>'text',''))<>''
      order by ord desc limit 13
    ), recent as (select m,ord from eligible order by ord desc limit 12)
    select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('source','chat','record',m->>'id',
      'title',wow_assist.field(m,'author',100),'text',wow_assist.field(m,'text',360),'at',m->>'createdAt',
      'expiresAt',m->>'expiresAt','truncated',length(m->>'text')>360,'finding','message') order by ord),'[]'::jsonb),
      'more',(feed->>'more')::boolean or (select count(*)>12 from eligible)) into evidence from recent;
  else raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
  return evidence;
end $$;

create or replace function wow_assist.prune() returns void language plpgsql set search_path='' as $$
begin
  delete from wow_assist.answers a where (a.workspace,a.actor,a.request_id) in
    (select e.workspace,e.actor,e.request_id from wow_assist.answers e where e.expires_at<=clock_timestamp() order by e.expires_at limit 1000 for update skip locked);
  update wow_assist.requests r set state='failed',finished_at=clock_timestamp(),error_code='AI_RESULT_UNAVAILABLE'
    where (r.workspace,r.actor,r.request_id) in (select e.workspace,e.actor,e.request_id from wow_assist.requests e
      where e.state='pending' and e.started_at<=clock_timestamp()-interval '1 minute' order by e.started_at limit 1000 for update skip locked);
end $$;

create or replace function public.wow_assistant_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid; w uuid; ctx jsonb; spec jsonb=p_data->'spec';
  rid uuid=(p_data->>'requestId')::uuid; existing wow_assist.requests;
  h text=p_data->>'requestHash'; eh text; evidence jsonb; packet jsonb; cached text;
  utc_start timestamptz=date_trunc('day',clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  model_id text=p_data->>'model'; tok_in integer=(p_data->>'inputTokens')::integer; tok_out integer=(p_data->>'outputTokens')::integer;
  err text=p_data->>'code'; rooms jsonb;
begin
  if p_action='settle' then
    -- A non-browser action uses the opaque, one-use reservation to meter a provider
    -- attempt even if the user signed out while the upstream request was running.
    -- This bookkeeping path can never return content or authorize an AI read.
    select * into existing from wow_assist.requests r where r.actor=uid and r.session_id=sid and r.request_id=rid
      and r.lease=(p_data->>'lease')::uuid for update;
    if not found then raise exception using message='ACCESS_DENIED'; end if;
    if existing.state<>'pending' then return jsonb_build_object('recorded',existing.state='done'); end if;
    if clock_timestamp()>=existing.started_at+interval '1 minute' then err='AI_RESULT_UNAVAILABLE'; end if;
    if (tok_in is not null and tok_in not between 0 and 2000000) or (tok_out is not null and tok_out not between 0 and 2000000)
      or (err is not null and err not in ('AI_PROVIDER_TIMEOUT','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_OUTPUT','AI_RESULT_UNAVAILABLE','AI_PROVIDER_REFUSAL')) then
      raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    if err is null then
      insert into wow_assist.answers values(existing.workspace,uid,rid,p_data->>'sealed',clock_timestamp()+interval '15 minutes');
    end if;
    update wow_assist.requests set state=case when err is null then 'done' else 'failed' end,finished_at=clock_timestamp(),
      input_tokens=tok_in,output_tokens=tok_out,error_code=err
      where workspace=existing.workspace and actor=uid and request_id=rid;
    return jsonb_build_object('recorded',err is null);
  end if;

  if p_action not in ('status','rooms','inspect','reserve','release') then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
  ctx=public.wow_actor(uid,sid,null,true,false);
  w=(ctx->>'workspaceId')::uuid;
  if not wow_fin.can(ctx,'assistant.view') then raise exception using message='ACCESS_DENIED'; end if;
  if p_action='status' then
    return jsonb_build_object('sources',jsonb_build_object('products',wow_fin.can(ctx,'products.view'),'customers',wow_fin.can(ctx,'customers.view'),
      'invoices',wow_fin.can(ctx,'invoices.view'),'finance',wow_fin.can(ctx,'finance.view'),'chat',wow_fin.can(ctx,'chat.view')),
      'dailyLimit',12,'usedToday',(select count(*) from wow_assist.requests r where r.workspace=w and r.actor=uid and r.started_at>=utc_start),
      'lastSuccessAt',(select max(r.finished_at) from wow_assist.requests r where r.workspace=w and r.actor=uid and r.model=model_id and r.state='done'));
  elsif p_action='rooms' then
    if not wow_fin.can(ctx,'chat.view') then raise exception using message='ACCESS_DENIED'; end if;
    rooms=public.wow_chat_service('rooms',jsonb_build_object('userId',uid,'sessionId',sid));
    return jsonb_build_object('rooms',(select coalesce(jsonb_agg(jsonb_build_object('id',r->>'id','name',wow_assist.field(r,'name',100),'kind',r->>'kind') order by ord),'[]'::jsonb)
      from jsonb_array_elements(rooms->'rooms') with ordinality e(r,ord)));
  end if;

  -- Serialize competing admissions without taking an exclusive business-workspace lock.
  if p_action='reserve' then perform pg_advisory_xact_lock(hashtextextended('wow-assistant/'||w::text,0)); end if;
  if p_action<>'inspect' then
    if rid is null or h is null or h !~ '^[0-9a-f]{64}$' then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
    select * into existing from wow_assist.requests r where r.workspace=w and r.actor=uid and r.request_id=rid;
    if found then
      if existing.session_id<>sid or existing.epoch<>(ctx#>>'{account,sessionVersion}')::bigint then raise exception using message='ACCESS_DENIED'; end if;
      if h<>existing.request_hash then raise exception using message='IDEMPOTENCY_MISMATCH'; end if;
    end if;
  end if;
  evidence=wow_assist.evidence(ctx,uid,sid,spec);
  eh=encode(extensions.digest(convert_to(evidence::text,'UTF8'),'sha256'),'hex');
  packet=jsonb_build_object('evidence',evidence,'fingerprint',eh);
  if p_action='inspect' then return packet; end if;
  if eh is distinct from p_data->>'fingerprint' or (existing.request_id is not null and eh<>existing.evidence_hash) then
    raise exception using message='AI_EVIDENCE_CHANGED'; end if;

  if jsonb_typeof(p_data->'selected') is distinct from 'array' then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
  if jsonb_array_length(p_data->'selected') not between 1 and 12 or exists(
    select from jsonb_array_elements_text(p_data->'selected') x where x !~ '^[1-9][0-9]?$' or x::integer>jsonb_array_length(evidence->'rows')
  ) then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;

  if existing.request_id is not null then
    if existing.state='failed' then return jsonb_build_object('state','failed','code',existing.error_code); end if;
    if existing.state='pending' then return jsonb_build_object('state','failed','code',case when
      existing.started_at+interval '1 minute'>clock_timestamp() then 'AI_IN_PROGRESS' else 'AI_RESULT_UNAVAILABLE' end); end if;
    select a.sealed into cached from wow_assist.answers a where a.workspace=w and a.actor=uid and a.request_id=rid and a.expires_at>clock_timestamp();
    if cached is null then return jsonb_build_object('state','failed','code','AI_RECEIPT_EXPIRED'); end if;
    if p_action='release' then return packet||jsonb_build_object('state','cached','sealed',cached); end if;
    return jsonb_build_object('state','cached');
  end if;
  if p_action='release' then raise exception using message='ACCESS_DENIED'; end if;
  if coalesce(model_id,'') !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$' or
     jsonb_array_length(evidence->'rows')=0 then raise exception using message='INVALID_ASSISTANT_INPUT'; end if;
  if (select count(*) from wow_assist.requests r where r.workspace=w and r.started_at>=utc_start)>=60 or
     (select count(*) from wow_assist.requests r where r.workspace=w and r.actor=uid and r.started_at>=utc_start)>=12 then
    raise exception using message='AI_DAILY_LIMIT'; end if;
  if exists(select from wow_assist.requests r where r.workspace=w and r.actor=uid and r.state='pending' and r.started_at>clock_timestamp()-interval '1 minute')
    or (select count(*) from wow_assist.requests r where r.workspace=w and r.state='pending' and r.started_at>clock_timestamp()-interval '1 minute')>=3 then
    raise exception using message='AI_BUSY'; end if;
  if (select count(*) from wow_assist.requests r where r.workspace=w and r.state='failed' and r.finished_at>clock_timestamp()-interval '5 minutes'
    and r.error_code in ('AI_PROVIDER_TIMEOUT','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_OUTPUT','AI_RESULT_UNAVAILABLE'))>=3 then raise exception using message='AI_CIRCUIT_OPEN'; end if;
  insert into wow_assist.requests(workspace,actor,request_id,session_id,epoch,request_hash,evidence_hash,mode,model,state)
    values(w,uid,rid,sid,(ctx#>>'{account,sessionVersion}')::bigint,h,eh,spec->>'mode',model_id,'pending') returning * into existing;
  return packet||jsonb_build_object('state','reserved','lease',existing.lease);
end $$;

revoke all on all functions in schema wow_assist from public,anon,authenticated;
revoke all on function public.wow_assistant_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_assistant_service(text,jsonb) to service_role;
select cron.schedule('wow-assistant-receipts','*/15 * * * *','select wow_assist.prune()');



-- Source: modules/operations.sql
-- Operational automation is a fixed, bounded program. It never edits a ledger,
-- customer, product, invoice, membership, credential or arbitrary source code.

create schema if not exists wow_ops;
revoke all on schema wow_ops from public,anon,authenticated;

create table if not exists wow_ops.settings (
 workspace_id uuid primary key references public.wow_workspaces(id),
 enabled boolean not null default true, revision bigint not null default 1,
 last_tick_at timestamptz, last_result jsonb, updated_at timestamptz not null default now()
);
create table if not exists wow_ops.runs (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.wow_workspaces(id),
 started_at timestamptz not null default now(), finished_at timestamptz,
 status text not null check(status in ('running','healthy','attention','failed','disabled')),
 recovered_leases integer not null default 0, expired_rows integer not null default 0,
 issues integer not null default 0, error_code text
);
create index if not exists wow_ops_runs_workspace_idx on wow_ops.runs(workspace_id,id desc);
create table if not exists wow_ops.incidents (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.wow_workspaces(id),
 code text not null check(code in ('PUSH_BACKLOG','PUSH_FAILURES','PUSH_NOT_CONFIGURED','PUSH_SCHEDULE','RLS_DISABLED')),
 severity text not null check(severity in ('info','warning','critical')), active boolean not null,
 details jsonb not null default '{}', first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(), resolved_at timestamptz,
 acknowledged_at timestamptz, acknowledged_by uuid references public.wow_accounts(id),
 revision bigint not null default 1, unique(workspace_id,code)
);
create index if not exists wow_ops_incidents_workspace_idx on wow_ops.incidents(workspace_id,active,last_seen_at desc);
create table if not exists wow_ops.notifications (
 id bigint generated always as identity primary key, workspace_id uuid not null references public.wow_workspaces(id),
 incident_id uuid not null references wow_ops.incidents(id), revision bigint not null,
 recipient_id uuid not null references public.wow_accounts(id), created_at timestamptz not null default now(),
 handed_off_at timestamptz, unique(incident_id,revision,recipient_id)
);
create index if not exists wow_ops_notifications_pending_idx on wow_ops.notifications(id) where handed_off_at is null;
alter table wow_ops.settings enable row level security;
alter table wow_ops.runs enable row level security;
alter table wow_ops.incidents enable row level security;
alter table wow_ops.notifications enable row level security;
revoke all on all tables in schema wow_ops from public,anon,authenticated;
revoke all on all sequences in schema wow_ops from public,anon,authenticated;

create or replace function wow_ops.observe(p_workspace uuid,p_code text,p_severity text,p_active boolean,p_details jsonb default '{}')
returns void language plpgsql security definer set search_path='' as $$
declare old_row wow_ops.incidents%rowtype; new_row wow_ops.incidents%rowtype;
begin
 select * into old_row from wow_ops.incidents where workspace_id=p_workspace and code=p_code for update;
 if old_row.id is null and not p_active then return; end if;
 insert into wow_ops.incidents(workspace_id,code,severity,active,details)
 values(p_workspace,p_code,p_severity,p_active,p_details)
 on conflict(workspace_id,code) do update set severity=excluded.severity,active=excluded.active,details=excluded.details,
  last_seen_at=case when excluded.active then now() else wow_ops.incidents.last_seen_at end,
  first_seen_at=case when excluded.active and not wow_ops.incidents.active then now() else wow_ops.incidents.first_seen_at end,
  resolved_at=case when not excluded.active then coalesce(wow_ops.incidents.resolved_at,now()) else null end,
  acknowledged_at=case when excluded.active<>wow_ops.incidents.active then null else wow_ops.incidents.acknowledged_at end,
  acknowledged_by=case when excluded.active<>wow_ops.incidents.active then null else wow_ops.incidents.acknowledged_by end,
  revision=wow_ops.incidents.revision+case when excluded.active<>wow_ops.incidents.active then 1 else 0 end
 returning * into new_row;
 -- Only a new/changed incident creates notices; repeated checks do not spam.
 if old_row.id is null or old_row.active<>new_row.active then
  insert into wow_ops.notifications(workspace_id,incident_id,revision,recipient_id)
   select p_workspace,new_row.id,new_row.revision,id from public.wow_accounts
   where workspace_id=p_workspace and role='owner' and status='active'
   on conflict do nothing;
 end if;
end $$;
revoke all on function wow_ops.observe(uuid,text,text,boolean,jsonb) from public,anon,authenticated;

create or replace function public.wow_operations_notice_payload(p_id bigint,p_recipient uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('notificationId',n.id,'workspaceId',n.workspace_id,'recipientId',n.recipient_id,
  'incidentId',i.id,'revision',i.revision,'code',i.code,'severity',i.severity,'active',i.active,'route','server-admin')
 from wow_ops.notifications n join wow_ops.incidents i on i.id=n.incident_id and i.revision=n.revision
 join public.wow_accounts a on a.id=n.recipient_id and a.workspace_id=n.workspace_id
 join public.wow_workspaces w on w.id=n.workspace_id
 where n.id=p_id and n.recipient_id=p_recipient and a.role='owner' and a.status='active'
  and w.status='active' and n.created_at>now()-interval '24 hours'
$$;
revoke all on function public.wow_operations_notice_payload(bigint,uuid) from public,anon,authenticated;
grant execute on function public.wow_operations_notice_payload(bigint,uuid) to service_role;

create or replace function public.wow_operations_tick(p_workspace uuid default null)
returns jsonb language plpgsql security definer set search_path='' set lock_timeout='1s' as $$
declare w record; setting wow_ops.settings%rowtype; run_id bigint; recovered integer; expired integer;
 n integer; active_issues integer; push_ready boolean; schedule_ok boolean; done integer=0;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('mark-robot-operations',0)) then
  return jsonb_build_object('skipped','already-running');
 end if;
 -- Limit each tick and prefer least-recently-checked workspaces, so a growing
 -- deployment does not monopolize a database connection.
 for w in select a.id from public.wow_workspaces a left join wow_ops.settings b on b.workspace_id=a.id
  where a.status='active' and (p_workspace is null or a.id=p_workspace)
  order by b.last_tick_at nulls first,a.id limit 25 loop
  insert into wow_ops.settings(workspace_id) values(w.id) on conflict do nothing;
  select * into setting from wow_ops.settings where workspace_id=w.id for update;
  insert into wow_ops.runs(workspace_id,status) values(w.id,'running') returning id into run_id;
  if not setting.enabled then
   update wow_ops.runs set status='disabled',finished_at=now() where id=run_id;
   update wow_ops.settings set last_tick_at=now(),last_result=jsonb_build_object('status','disabled') where workspace_id=w.id;
   continue;
  end if;
  begin
   recovered=0;expired=0;
   -- Preserve the original attempt budget. Never retry a sent/dead/cancelled job.
   with chosen as (select j.id from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id
    where e.workspace_id=w.id and j.status='leased' and j.lease_until<=now()
    order by j.id for update of j skip locked limit 100)
   update public.wow_push_jobs j set status=case when j.attempts>=12 then 'failed' else 'pending' end,
    lease_until=null,lease_token=null,next_attempt_at=now()+interval '30 seconds',
    last_error=case when j.attempts>=12 then 'RETRY_LIMIT' else 'LEASE_RECOVERED' end
    from chosen where j.id=chosen.id;
   get diagnostics recovered=row_count;
   with chosen as (select token_hash from public.wow_setup_claims where workspace_id=w.id and used_at is null
    and expires_at<now()-interval '30 days' order by expires_at limit 100)
   delete from public.wow_setup_claims c using chosen where c.token_hash=chosen.token_hash;
   get diagnostics expired=row_count;
   select enabled into push_ready from public.wow_push_control where singleton;
   perform wow_ops.observe(w.id,'PUSH_NOT_CONFIGURED','info',not coalesce(push_ready,false));
   select exists(select 1 from cron.job where jobname='wow-push-retry' and active
    and schedule='* * * * *' and command='select public.wow_push_wake();') into schedule_ok;
   if coalesce(push_ready,false) and not schedule_ok then
    -- This exact reviewed schedule is the only schedule the repair can restore.
    perform cron.schedule('wow-push-retry','* * * * *','select public.wow_push_wake();');
    update cron.job set active=true where jobname='wow-push-retry';
    select exists(select 1 from cron.job where jobname='wow-push-retry' and active
     and schedule='* * * * *' and command='select public.wow_push_wake();') into schedule_ok;
   end if;
   perform wow_ops.observe(w.id,'PUSH_SCHEDULE','critical',coalesce(push_ready,false) and not schedule_ok);
   select count(*) into n from (select j.id from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id
    where e.workspace_id=w.id and j.status='pending' and j.next_attempt_at<now()-interval '10 minutes' limit 1000) q;
   perform wow_ops.observe(w.id,'PUSH_BACKLOG','warning',n>0,jsonb_build_object('count',n,'capped',n=1000));
   select count(*) into n from (select j.id from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id
    where e.workspace_id=w.id and j.status='failed' and e.created_at>now()-interval '24 hours' limit 1000) q;
   perform wow_ops.observe(w.id,'PUSH_FAILURES','warning',n>0,jsonb_build_object('count',n,'capped',n=1000));
   select count(*) into n from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
    where c.relkind in ('r','p') and (ns.nspname='public' and c.relname like 'wow\_%' escape '\'
     or ns.nspname like 'wow\_%' escape '\') and not c.relrowsecurity;
   perform wow_ops.observe(w.id,'RLS_DISABLED','critical',n>0,jsonb_build_object('count',n));
   if coalesce(push_ready,false) and exists(select 1 from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id
    where e.workspace_id=w.id and j.status='pending' and j.next_attempt_at<=now()) then perform public.wow_push_wake();end if;
   select count(*) into active_issues from wow_ops.incidents where workspace_id=w.id and active;
   update wow_ops.runs set finished_at=now(),status=case when active_issues>0 then 'attention' else 'healthy' end,
    recovered_leases=recovered,expired_rows=expired,issues=active_issues where id=run_id;
   update wow_ops.settings set last_tick_at=now(),last_result=jsonb_build_object('recoveredLeases',recovered,'expiredRows',expired,
    'issues',active_issues,'status',case when active_issues>0 then 'attention' else 'healthy' end) where workspace_id=w.id;
  exception when others then
   -- Save only SQLSTATE. Messages can contain provider internals or user values.
   update wow_ops.runs set finished_at=now(),status='failed',error_code=sqlstate where id=run_id;
   update wow_ops.settings set last_tick_at=now(),last_result=jsonb_build_object('status','failed','errorCode',sqlstate) where workspace_id=w.id;
  end;
  -- Bounded maintenance of operational history; business/audit data is untouched.
  delete from wow_ops.runs where id in(select id from wow_ops.runs where workspace_id=w.id
   and started_at<now()-interval '90 days' order by id limit 500);
  delete from public.wow_push_jobs where id in(select j.id from public.wow_push_jobs j join public.wow_push_events e on e.id=j.event_id
   where e.workspace_id=w.id and e.created_at<now()-interval '90 days' and j.status in ('sent','dead','cancelled','failed') order by j.id limit 500);
  delete from public.wow_push_events where id in(select e.id from public.wow_push_events e where e.workspace_id=w.id
   and e.created_at<now()-interval '90 days' and not exists(select 1 from public.wow_push_jobs j where j.event_id=e.id) order by e.created_at limit 100);
  delete from wow_ops.notifications where id in(select id from wow_ops.notifications where workspace_id=w.id
   and handed_off_at is not null and created_at<now()-interval '90 days' order by id limit 100);
  done=done+1;
 end loop;
 return jsonb_build_object('checked',done,'checkedAt',now());
end $$;
revoke all on function public.wow_operations_tick(uuid) from public,anon,authenticated;
grant execute on function public.wow_operations_tick(uuid) to service_role;

create or replace function public.wow_operations_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb; wid uuid; uid uuid; setting wow_ops.settings%rowtype; result jsonb; maintenance jsonb;
begin
 uid=(p_data->>'userId')::uuid;
 ctx=public.wow_actor(uid,(p_data->>'sessionId')::uuid,null,true,true);
 wid=(ctx->>'workspaceId')::uuid;
 if ctx->'account'->>'role' is distinct from 'owner' then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
 insert into wow_ops.settings(workspace_id) values(wid) on conflict do nothing;
 if p_action='operations.configure' then
  if jsonb_typeof(p_data->'enabled')<>'boolean' then raise exception using message='INVALID_OPERATION_SETTING',errcode='P0001';end if;
  update wow_ops.settings set enabled=(p_data->>'enabled')::boolean,revision=revision+1,updated_at=now()
   where workspace_id=wid and revision=(p_data->>'revision')::bigint returning * into setting;
  if setting.workspace_id is null then raise exception using message='CONFLICT',errcode='P0001';end if;
  insert into public.wow_audit(workspace_id,actor_id,target_type,action,details) values(wid,uid,'operations','operations.configure',jsonb_build_object('enabled',setting.enabled));
 elsif p_action='operations.check' then
  perform public.wow_operations_tick(wid);
 elsif p_action='operations.acknowledge' then
  update wow_ops.incidents set acknowledged_at=now(),acknowledged_by=uid
   where workspace_id=wid and id=(p_data->>'incidentId')::uuid;
 elsif p_action<>'operations.snapshot' then raise exception using message='UNKNOWN_ACTION',errcode='P0001';end if;
 select jsonb_build_object('enabled',enabled,'revision',revision,'lastTickAt',last_tick_at,'lastResult',last_result,
  'stale',last_tick_at is null or last_tick_at<now()-interval '15 minutes') into result from wow_ops.settings where workspace_id=wid;
 if to_regprocedure('wow_ops.storage_status(uuid)') is not null then maintenance=wow_ops.storage_status(wid);end if;
 return jsonb_build_object('settings',result,'serverTime',now(),
  'storageMaintenance',maintenance,
  'scheduler',exists(select 1 from cron.job where jobname='wow-operations' and active and schedule='*/5 * * * *' and command='select public.wow_operations_tick();'),
  'pushConfigured',coalesce((select enabled from public.wow_push_control where singleton),false),
  'queue',(select coalesce(jsonb_object_agg(status,n),'{}') from (select j.status,count(*) n from public.wow_push_jobs j
   join public.wow_push_events e on e.id=j.event_id where e.workspace_id=wid and (j.status in ('pending','leased') or e.created_at>now()-interval '24 hours') group by j.status) counts),
  'incidents',(select coalesce(jsonb_agg(to_jsonb(i) order by i.active desc,i.last_seen_at desc),'[]') from
   (select id,code,severity,active,details,first_seen_at,last_seen_at,resolved_at,acknowledged_at from wow_ops.incidents where workspace_id=wid order by active desc,last_seen_at desc limit 30) i),
  'runs',(select coalesce(jsonb_agg(to_jsonb(r) order by r.id desc),'[]') from
   (select id,started_at,finished_at,status,recovered_leases,expired_rows,issues,error_code from wow_ops.runs where workspace_id=wid order by id desc limit 30) r));
end $$;
revoke all on function public.wow_operations_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_operations_service(text,jsonb) to service_role;

-- Health checks expose availability only, never workspace data or credentials.
create or replace function public.wow_operations_health() returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object('ok',
  exists(select 1 from cron.job where jobname='wow-operations' and active and schedule='*/5 * * * *' and command='select public.wow_operations_tick();')
  and not exists(select 1 from public.wow_workspaces w left join wow_ops.settings s on s.workspace_id=w.id
   where w.status='active' and coalesce(s.enabled,true) and (s.last_tick_at is null or s.last_tick_at<now()-interval '15 minutes'
    or s.last_result->>'status'='failed')),
  'service','mark-robot','schemaVersion',1,'checkedAt',now())
$$;
revoke all on function public.wow_operations_health() from public,anon,authenticated;
grant execute on function public.wow_operations_health() to service_role;

select cron.schedule('wow-operations','*/5 * * * *','select public.wow_operations_tick();');



-- Source: modules/notifications.sql
-- Apply after the foundation, chat, gallery and operations modules.

create schema if not exists wow_notify;
revoke all on schema wow_notify from public,anon,authenticated;
alter table wow_collab.chat_notifications add column if not exists handed_off_at timestamptz;
create index if not exists chat_notifications_pending on wow_collab.chat_notifications(created_at,message_id,recipient_id) where handed_off_at is null;

alter table public.wow_push_events
  drop constraint if exists wow_push_events_record_store_check,
  drop constraint if exists wow_push_events_kind_check,
  drop constraint if exists wow_push_events_source_check,
  alter column actor_id drop not null;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string' and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text and
    ((record_store='chat' and kind='chat') or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated')) or
     (record_store='operations' and kind='operations')))
);

-- Fresh authorization reads only the authoritative outbox, never caller text.
-- A null result suppresses the leased delivery, including on a provider retry.
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
    into notice from wow_collab.chat_notifications n join wow_collab.messages m on m.id=n.message_id and m.room_id=n.room_id
    where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
      and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
create or replace function wow_notify.has_pending() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from wow_collab.chat_notifications where handed_off_at is null)
      or exists(select 1 from public.wow_gallery_notification_outbox where handed_off_at is null)
      or exists(select 1 from wow_ops.notifications where handed_off_at is null)
$$;

-- Each source receives a bounded slice, even with a backlog on another source.
-- The row lock, handoff timestamp, event and all opted-in devices commit together.
create or replace function wow_notify.handoff(p_limit integer) returns integer
language plpgsql security definer set search_path='' as $$
declare item record; event_uuid uuid; n integer=0; page_size integer=least(32,greatest(1,coalesce(p_limit,16)));
begin
  for item in
    with chat as (
      update wow_collab.chat_notifications n set handed_off_at=now() where (n.message_id,n.recipient_id) in
        (select q.message_id,q.recipient_id from wow_collab.chat_notifications q where q.handed_off_at is null
         order by q.created_at,q.message_id,q.recipient_id for update skip locked limit page_size)
      returning n.workspace_id,n.recipient_id,n.message_id::text as source,n.created_at
    ), gallery as (
      update public.wow_gallery_notification_outbox n set handed_off_at=now() where n.id in
        (select q.id from public.wow_gallery_notification_outbox q where q.handed_off_at is null
         order by q.created_at,q.id for update skip locked limit page_size)
      returning n.workspace_id,n.recipient_id,n.id::text as source,n.created_at,n.kind
    ), ops as (
      update wow_ops.notifications n set handed_off_at=now() where n.id in
        (select q.id from wow_ops.notifications q where q.handed_off_at is null order by q.id for update skip locked limit page_size)
      returning n.workspace_id,n.recipient_id,n.id::text as source,n.created_at
    )
    select c.workspace_id,c.recipient_id,c.source,c.created_at,'chat'::text as store,'chat'::text as kind from chat c union all
    select g.workspace_id,g.recipient_id,g.source,g.created_at,'gallery',g.kind from gallery g union all
    select o.workspace_id,o.recipient_id,o.source,o.created_at,'operations','operations' from ops o
  loop
    n=n+1;
    if item.created_at<=now()-interval '24 hours' or not exists(select 1 from public.wow_push_active_devices d
       where d.workspace_id=item.workspace_id and d.account_id=item.recipient_id and d.bound_at<=item.created_at) then continue;end if;
    if wow_notify.payload(item.kind,item.source,item.workspace_id,item.recipient_id) is null then continue;end if;
    insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
    values(item.workspace_id,item.recipient_id,item.store,jsonb_build_object('id',item.source,'recipient',item.recipient_id),0,
       item.kind,'created','{}',item.created_at)
    on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into event_uuid;
    if event_uuid is not null then
      insert into public.wow_push_jobs(event_id,subscription_id)
        select event_uuid,d.id from public.wow_push_active_devices d where d.workspace_id=item.workspace_id and d.account_id=item.recipient_id
        and d.bound_at<=item.created_at on conflict(event_id,subscription_id) do nothing;
    end if;
  end loop;
  return n;
end $$;
revoke all on all functions in schema wow_notify from public,anon,authenticated;

-- A business commit signals the existing private worker. Its minute Cron also
-- checks these outboxes, including when there are no financial jobs to wake it.
drop trigger if exists wow_shared_push_wake on wow_collab.chat_notifications;
create trigger wow_shared_push_wake after insert on wow_collab.chat_notifications for each statement execute function public.wow_push_queue_wake();
drop trigger if exists wow_shared_push_wake on public.wow_gallery_notification_outbox;
create trigger wow_shared_push_wake after insert on public.wow_gallery_notification_outbox for each statement execute function public.wow_push_queue_wake();
drop trigger if exists wow_shared_push_wake on wow_ops.notifications;
create trigger wow_shared_push_wake after insert on wow_ops.notifications for each statement execute function public.wow_push_queue_wake();



-- Source: modules/voice-call-push.sql
-- Additive Web Push delivery for incoming voice/video calls when the PWA is closed.
-- This migration runs AFTER public notifications.sql and the private wow_voice schema.
-- It reuses the verified existing WOW encrypted push worker / native device binding.

alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind='call')))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind='call' then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',c.ring_until)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient and p.status='invited'
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and c.status='ringing'
      and c.ring_until>now() and c.expires_at>now() and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;
-- Existing push claim/recheck revalidate the call at delivery, so answered,
-- declined, expired or revoked invitations are never sent as fresh calls.
create or replace function wow_voice.enqueue_incoming_call() returns trigger
language plpgsql security definer set search_path='' as $$
declare c wow_voice.calls; notice_id uuid;
begin
 if new.status<>'invited' then return new;end if;
 select * into c from wow_voice.calls where id=new.call_id;
 if c.id is null or c.status<>'ringing' or c.ring_until<=now() then return new;end if;
 if not exists(select from public.wow_push_active_devices d
   where d.workspace_id=c.workspace_id and d.account_id=new.account_id and d.bound_at<=c.created_at) then return new;end if;
 -- One event per ring and recipient. Leave the existing event/job on a retry.
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,
     record_revision,kind,action,details,created_at)
 values(c.workspace_id,new.account_id,'voice',
     jsonb_build_object('id',c.id,'recipient',new.account_id),0,'call','created','{}',c.created_at)
 on conflict(workspace_id,record_store,record_id,record_revision,kind)
 do nothing returning id into notice_id;
 if notice_id is not null then
  insert into public.wow_push_jobs(event_id,subscription_id)
   select notice_id,d.id from public.wow_push_active_devices d
    where d.workspace_id=c.workspace_id and d.account_id=new.account_id and d.bound_at<=c.created_at
   on conflict(event_id,subscription_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function wow_voice.enqueue_incoming_call() from public,anon,authenticated;
drop trigger if exists wow_voice_ring_push on wow_voice.participants;
create trigger wow_voice_ring_push after insert on wow_voice.participants
 for each row execute function wow_voice.enqueue_incoming_call();



-- Source: modules/maintenance.sql
-- Apply after gallery, files, chat, operations and notifications.

alter table wow_ops.settings add column if not exists storage_last_scan_at timestamptz;
alter table public.wow_push_control add column if not exists storage_last_wake_at timestamptz;
alter table wow_collab.chat_assets add column if not exists storage_next_review timestamptz not null default '-infinity';
alter table public.wow_gallery_assets add column if not exists storage_next_review timestamptz not null default '-infinity';

create table if not exists wow_ops.storage_jobs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.wow_workspaces,
 source text not null check(source in ('files','chat','gallery')), object_id uuid not null,
 next_attempt_at timestamptz not null default now(), lease_token uuid, lease_until timestamptz,
 attempts integer not null default 0 check(attempts>=0), completed_at timestamptz,
 last_error text check(last_error in ('STORAGE_UNAVAILABLE','OBJECT_PRESENT','OBJECT_PROTECTED')),
 unique(source,object_id), check((lease_token is null)=(lease_until is null))
);
alter table wow_ops.storage_jobs enable row level security;
revoke all on wow_ops.storage_jobs from public,anon,authenticated;
create index if not exists wow_storage_due on wow_ops.storage_jobs(workspace_id,(coalesce(lease_until,next_attempt_at)),id) where completed_at is null;
create index if not exists wow_storage_completed on wow_ops.storage_jobs(workspace_id,completed_at) where completed_at is not null;
create index if not exists wow_storage_file_pending on wow_collab.files(workspace_id,created_at,id) where state='pending';
create index if not exists wow_storage_file_trash on wow_collab.files(workspace_id,created_at,id) where state='trash';
create index if not exists wow_storage_chat_review on wow_collab.chat_assets(workspace_id,storage_next_review,created_at,id) where state in ('pending','ready');
create index if not exists wow_storage_chat_trash on wow_collab.chat_assets(workspace_id,created_at,id) where state='trash';
create index if not exists wow_storage_gallery_review on public.wow_gallery_assets(workspace_id,storage_next_review,(coalesce(touched_at,created_at)),id) where lifecycle='active';
create index if not exists wow_storage_gallery_trash on public.wow_gallery_assets(workspace_id,created_at,id) where lifecycle='trash';
create index if not exists wow_storage_gallery_media on public.wow_records(workspace_id,(payload->>'storagePath'))
 where store='media' and deleted_at is null and strpos(payload->>'storagePath','/gallery/')>0;
create index if not exists wow_storage_chat_avatar on wow_collab.profiles(avatar) where avatar is not null;
create index if not exists wow_storage_room_avatar on wow_collab.rooms(avatar) where avatar is not null and active;
create index if not exists wow_storage_wallpaper on wow_collab.members(wallpaper_asset,room_id) where wallpaper_asset is not null and state='active';

create or replace function wow_ops.chat_asset_referenced(asset_id uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select from wow_collab.messages m where m.asset_id=$1 and not m.deleted)
  or exists(select from wow_collab.profiles p where p.avatar=$1)
  or exists(select from wow_collab.rooms r where r.avatar=$1 and r.active)
  or exists(select from wow_collab.members m join wow_collab.rooms r on r.id=m.room_id
    where m.wallpaper_asset=$1 and m.state='active' and r.active)
$$;
create or replace function wow_ops.gallery_asset_referenced(a public.wow_gallery_assets) returns boolean
language sql stable set search_path='' as $$
 select exists(select from public.wow_gallery_presentation p where p.workspace_id=a.workspace_id
    and public.wow_gallery_image_ids(p.value) @> array[a.id::text])
  or exists(select from public.wow_gallery_print_profiles p where p.workspace_id=a.workspace_id
    and public.wow_gallery_image_ids(p.value) @> array[a.id::text])
  or exists(select from public.wow_gallery_lines l where l.image_path=a.path)
  or exists(select from public.wow_records m where m.workspace_id=a.workspace_id and m.store='media' and m.deleted_at is null
    and strpos(m.payload->>'storagePath','/gallery/')>0 and m.payload->>'storagePath'=a.path)
$$;

-- The caller holds the same workspace row lock used by all actor transactions.
-- References are tested on bounded candidate pages. Protected rows are rotated
-- out of the page for a day so old live media cannot starve later candidates.
create or replace function wow_ops.storage_scan(wid uuid) returns void
language plpgsql set search_path='' as $$
begin
 update wow_collab.files f set state='trash' where f.id in (
   select q.id from wow_collab.files q where q.workspace_id=wid and q.state='pending'
    and q.created_at<=now()-interval '1 day' and coalesce(q.upload_until,q.created_at)<=now()
   order by q.created_at,q.id limit 30);

 with expired as (
   select m.id from wow_collab.messages m join wow_collab.rooms r on r.id=m.room_id
    where r.workspace_id=wid and not m.deleted and m.expires_at<=now() order by m.expires_at,m.id limit 250
 ), closed_room as (
   select m.id from wow_collab.rooms r join wow_collab.messages m on m.room_id=r.id
    where r.workspace_id=wid and not r.active and not m.deleted order by m.id limit 250
 ), page as (select id from (select id from expired union select id from closed_room) dead order by id limit 250)
 update wow_collab.messages m set deleted=true,text_body='',asset_id=null,mentions='{}' from page where page.id=m.id;
 delete from wow_collab.chat_notifications n where (n.message_id,n.recipient_id) in (
   select q.message_id,q.recipient_id from wow_collab.chat_notifications q where q.workspace_id=wid
   and q.created_at<now()-interval '1 day' order by q.created_at,q.message_id,q.recipient_id limit 100);

 with page as materialized (
   select a.id,wow_ops.chat_asset_referenced(a.id) as protected from wow_collab.chat_assets a
   where a.workspace_id=wid and a.state in ('pending','ready') and a.storage_next_review<=now()
     and (a.linked or a.created_at<=now()-interval '1 day') and coalesce(a.upload_until,a.created_at)<=now()
   order by a.storage_next_review,a.created_at,a.id limit 30)
 update wow_collab.chat_assets a set state=case when page.protected then a.state else 'trash' end,
   storage_next_review=now()+interval '1 day' from page where a.id=page.id;
 with page as materialized (
   select a.id,wow_ops.gallery_asset_referenced(a) as protected from public.wow_gallery_assets a
   where a.workspace_id=wid and a.lifecycle='active' and a.storage_next_review<=now()
     and coalesce(a.touched_at,a.created_at)<=now()-(case when a.ready then interval '7 days' else interval '1 day' end)
   order by a.storage_next_review,coalesce(a.touched_at,a.created_at),a.id limit 30)
 update public.wow_gallery_assets a set lifecycle=case when page.protected then 'active' else 'trash' end,
   storage_next_review=now()+interval '1 day' from page where a.id=page.id;

 -- Include existing trash left by an interrupted client. An outstanding job
 -- or acknowledged tombstone can never generate a second object identity.
 insert into wow_ops.storage_jobs(workspace_id,source,object_id)
 select wid,'files',f.id from wow_collab.files f where f.workspace_id=wid and f.state='trash'
   and not exists(select from wow_ops.storage_jobs j where j.source='files' and j.object_id=f.id)
 order by f.created_at,f.id limit 30 on conflict(source,object_id) do nothing;
 insert into wow_ops.storage_jobs(workspace_id,source,object_id)
 select wid,'chat',a.id from wow_collab.chat_assets a where a.workspace_id=wid and a.state='trash'
   and not exists(select from wow_ops.storage_jobs j where j.source='chat' and j.object_id=a.id)
 order by a.created_at,a.id limit 30 on conflict(source,object_id) do nothing;
 insert into wow_ops.storage_jobs(workspace_id,source,object_id)
 select wid,'gallery',a.id from public.wow_gallery_assets a where a.workspace_id=wid and a.lifecycle='trash'
   and not exists(select from wow_ops.storage_jobs j where j.source='gallery' and j.object_id=a.id)
 order by a.created_at,a.id limit 30 on conflict(source,object_id) do nothing;
 delete from wow_ops.storage_jobs j where j.id in(select q.id from wow_ops.storage_jobs q
   where q.workspace_id=wid and q.completed_at<now()-interval '7 days' order by q.completed_at limit 100);
 update wow_ops.settings set storage_last_scan_at=now() where workspace_id=wid;
end $$;

-- Object addresses come only from immutable, typed application rows. Legacy
-- gallery path corruption fails closed and never grants quota credit.
create or replace function wow_ops.storage_target(j wow_ops.storage_jobs)
returns table(state text,path text,protected boolean) language sql stable set search_path='' as $$
 select f.state,wow_collab.file_path(f),false from wow_collab.files f
  where j.source='files' and f.id=j.object_id and f.workspace_id=j.workspace_id
 union all
 select a.state,wow_collab.asset_path(a),wow_ops.chat_asset_referenced(a.id) from wow_collab.chat_assets a
  where j.source='chat' and a.id=j.object_id and a.workspace_id=j.workspace_id
 union all
 select a.lifecycle,case when a.path=public.wow_gallery_object_path(a.workspace_id,a.account_id,a.id,a.content_type) then a.path end,
  wow_ops.gallery_asset_referenced(a) from public.wow_gallery_assets a
  where j.source='gallery' and a.id=j.object_id and a.workspace_id=j.workspace_id
$$;

create or replace function public.wow_storage_maintenance(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' set lock_timeout='2s' as $$
declare
 work record; workspaces uuid[]='{}'; result jsonb; j wow_ops.storage_jobs; target record;
 allowed boolean; wid uuid; outcome text; retry_code text;
begin
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_MAINTENANCE_INPUT';end if;
 if p_action='claim' then
  if p_data<>'{}'::jsonb then raise exception 'INVALID_MAINTENANCE_INPUT';end if;
  if not pg_try_advisory_xact_lock(hashtextextended('wow-storage-maintenance',0)) then return '{"jobs":[]}'::jsonb;end if;
  for work in select w.id,s.storage_last_scan_at from public.wow_workspaces w left join wow_ops.settings s on s.workspace_id=w.id
   where w.status='active' and coalesce(s.enabled,true) and (s.storage_last_scan_at is null or s.storage_last_scan_at<=now()-interval '9 minutes'
    or exists(select from wow_ops.storage_jobs q where q.workspace_id=w.id and q.completed_at is null and coalesce(q.lease_until,q.next_attempt_at)<=now()))
   order by s.storage_last_scan_at nulls first,w.id limit 4 for update of w skip locked loop
   -- A settings edit may have just committed while this query acquired w.
   if exists(select from wow_ops.settings where workspace_id=work.id and not enabled) then continue;end if;
   workspaces=array_append(workspaces,work.id);
   if work.storage_last_scan_at is null or work.storage_last_scan_at<=now()-interval '9 minutes' then
    insert into wow_ops.settings(workspace_id) values(work.id) on conflict do nothing;
    perform wow_ops.storage_scan(work.id);
   end if;
  end loop;
  with page as (
   select q.id from wow_ops.storage_jobs q where q.workspace_id=any(workspaces) and q.completed_at is null
    and coalesce(q.lease_until,q.next_attempt_at)<=now() order by coalesce(q.lease_until,q.next_attempt_at),q.id limit 12 for update skip locked
  ), claimed as (
   update wow_ops.storage_jobs q set lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=least(q.attempts,1000000)+1
   from page where q.id=page.id returning q.id,q.lease_token)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'lease',lease_token)),'[]') into result from claimed;
  return jsonb_build_object('jobs',result);
 end if;
 if p_action not in ('prepare','finish') or p_action is null or not (p_data ?& array['id','lease']) or
   (p_action='prepare' and p_data-array['id','lease']<>'{}'::jsonb) or
   (p_action='finish' and (p_data-array['id','lease','outcome','path']<>'{}'::jsonb or not (p_data ?& array['outcome','path'])
      or coalesce(p_data->>'outcome','') not in ('removed','retry') or jsonb_typeof(p_data->'path')<>'string'))
   then raise exception 'INVALID_MAINTENANCE_INPUT';end if;
 select q.workspace_id into wid from wow_ops.storage_jobs q where q.id=(p_data->>'id')::uuid;
 if wid is null then return '{"status":"gone"}'::jsonb;end if;
 -- Keep the lock order consistent with claim and the owner settings operation.
 perform 1 from public.wow_workspaces where id=wid for update;
 select w.status='active' and coalesce(s.enabled,true) into allowed from public.wow_workspaces w
  left join wow_ops.settings s on s.workspace_id=w.id where w.id=wid;
 select * into j from wow_ops.storage_jobs q where q.id=(p_data->>'id')::uuid for update;
 if j.id is null or j.completed_at is not null then return '{"status":"gone"}'::jsonb;end if;
 if j.lease_token is null or j.lease_token is distinct from (p_data->>'lease')::uuid or j.lease_until<=now() then raise exception 'INVALID_STORAGE_LEASE';end if;
 if not coalesce(allowed,false) then
  update wow_ops.storage_jobs set lease_token=null,lease_until=null,next_attempt_at=now()+interval '10 minutes' where id=j.id;
  return '{"status":"paused"}'::jsonb;
 end if;
 select * into target from wow_ops.storage_target(j);
 if target.state='removed' then
  -- The interactive client completed the same exact object during this lease.
  delete from wow_ops.storage_jobs where id=j.id;
  return '{"status":"gone"}'::jsonb;
 end if;
 if target.state is distinct from 'trash' or target.path is null or target.protected then
  update wow_ops.storage_jobs set lease_token=null,lease_until=null,next_attempt_at=now()+interval '6 hours',last_error='OBJECT_PROTECTED' where id=j.id;
  return '{"status":"blocked"}'::jsonb;
 end if;
 if p_action='prepare' then return jsonb_build_object('status','ready','path',target.path);end if;
 if p_data->>'path' is distinct from target.path then raise exception 'INVALID_STORAGE_PATH';end if;
 outcome=p_data->>'outcome';
 if outcome='retry' then retry_code='STORAGE_UNAVAILABLE';
 elsif exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=target.path) then retry_code='OBJECT_PRESENT';end if;
 if retry_code is not null then
  update wow_ops.storage_jobs set lease_token=null,lease_until=null,last_error=retry_code,
   next_attempt_at=now()+least(interval '6 hours',interval '5 minutes'*(2^least(j.attempts-1,7))) where id=j.id;
  return '{"status":"retry"}'::jsonb;
 end if;
 if j.source='files' then update wow_collab.files set state='removed' where id=j.object_id and state='trash';
 elsif j.source='chat' then update wow_collab.chat_assets set state='removed' where id=j.object_id and state='trash';
 else update public.wow_gallery_assets set lifecycle='removed' where id=j.object_id and lifecycle='trash';end if;
 update wow_ops.storage_jobs set completed_at=now(),lease_token=null,lease_until=null,last_error=null where id=j.id;
 return '{"status":"removed"}'::jsonb;
end $$;

-- The configured origin is immutable after provisioning. The Vault URL must
-- match this one computed endpoint byte-for-byte before pg_net gets a token.
create or replace function wow_ops.storage_worker() returns table(endpoint text,worker_token text)
language sql stable set search_path='' as $$
 select c.project_origin||'/functions/v1/wow-cloud/push-worker',t.decrypted_secret
 from public.wow_push_control c join vault.decrypted_secrets t on t.name='wow_push_worker_token'
 join vault.decrypted_secrets u on u.name='wow_push_worker_url'
 where c.singleton and c.enabled and c.project_origin ~ '^https://[a-z0-9]{20}\.supabase\.co$'
 and u.decrypted_secret=c.project_origin||'/functions/v1/wow-cloud/push-worker' and length(t.decrypted_secret) between 32 and 256
 and exists(select from vault.decrypted_secrets k where k.name='wow_push_vapid_public' and length(k.decrypted_secret)=87)
 and exists(select from vault.decrypted_secrets k where k.name='wow_push_vapid_private' and length(k.decrypted_secret)=43)
$$;
create or replace function public.wow_storage_wake() returns bigint
language plpgsql security definer set search_path='' as $$
declare worker record; request_id bigint;
begin
 if not exists(select from public.wow_workspaces w left join wow_ops.settings s on s.workspace_id=w.id
   where w.status='active' and coalesce(s.enabled,true)) then return null;end if;
 select * into worker from wow_ops.storage_worker();
 if worker.endpoint is null then return null;end if;
 update public.wow_push_control set storage_last_wake_at=clock_timestamp() where singleton and
  (storage_last_wake_at is null or storage_last_wake_at<=clock_timestamp()-interval '9 minutes');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),
  body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;

create or replace function wow_ops.storage_status(wid uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('lastScanAt',(select storage_last_scan_at from wow_ops.settings where workspace_id=wid),
  'pending',count(*) filter(where j.completed_at is null and j.attempts=0),
  'leased',count(*) filter(where j.completed_at is null and j.lease_until>now()),
  'retrying',count(*) filter(where j.completed_at is null and j.attempts>0 and (j.lease_until is null or j.lease_until<=now())),
  'removed24h',count(*) filter(where j.completed_at>=now()-interval '24 hours'),
  'scheduler',exists(select from cron.job where jobname='wow-storage-maintenance' and active and schedule='*/10 * * * *'
     and command='select public.wow_storage_wake();'),'configured',exists(select from wow_ops.storage_worker()))
 from wow_ops.storage_jobs j where j.workspace_id=wid and (j.completed_at is null or j.completed_at>=now()-interval '24 hours')
$$;
revoke all on function wow_ops.chat_asset_referenced(uuid),wow_ops.gallery_asset_referenced(public.wow_gallery_assets),
 wow_ops.storage_scan(uuid),wow_ops.storage_target(wow_ops.storage_jobs),wow_ops.storage_worker(),wow_ops.storage_status(uuid),
 public.wow_storage_maintenance(text,jsonb),public.wow_storage_wake() from public,anon,authenticated;
grant execute on function public.wow_storage_maintenance(text,jsonb),public.wow_storage_wake() to service_role;
select cron.schedule('wow-storage-maintenance','*/10 * * * *','select public.wow_storage_wake();');



-- Source: modules/customer-auth.sql
-- Customer mailbox enrollment is private, opt-in and separate from staff access.
-- Auth email tokens, passwords and bearer tokens never enter these tables.

create schema if not exists wow_customer;
revoke all on schema wow_customer from public, anon, authenticated;
grant usage on schema wow_customer to service_role;
alter default privileges in schema wow_customer revoke execute on functions from public, anon, authenticated;

create table if not exists wow_customer.settings (
 workspace_id uuid primary key references public.wow_workspaces(id),
 registration_enabled boolean not null default false,
 recovery_enabled boolean not null default false,
 revision bigint not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
create table if not exists wow_customer.profiles (
 account_id uuid primary key references public.wow_accounts(id),
 workspace_id uuid not null references public.wow_workspaces(id),
 company text not null check(length(company)<=100),
 country text not null check(country ~ '^[A-Z]{2}$'),
 calling_code text not null check(calling_code ~ '^\+[1-9][0-9]{0,3}$'),
 phone text not null check(phone ~ '^[0-9]{4,14}$'),
 created_at timestamptz not null default now()
);
create index if not exists wow_customer_profiles_workspace_idx on wow_customer.profiles(workspace_id,account_id);
-- A mailbox-recoverable principal never becomes a managed staff/owner identity.
-- This permanent boundary covers app updates and direct Dashboard role edits,
-- including changes while a provider password request is still in flight.
create or replace function wow_customer.keep_customer_principal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.role<>'customer' and exists(select from wow_customer.profiles where account_id=new.id) then
  raise exception using message='CUSTOMER_PRINCIPAL_ROLE_FIXED',errcode='P0001';
 end if;
 return new;
end $$;
drop trigger if exists wow_customer_principal_role on public.wow_accounts;
create trigger wow_customer_principal_role before update of role on public.wow_accounts
 for each row execute function wow_customer.keep_customer_principal();
create table if not exists wow_customer.requests (
 id uuid primary key, workspace_id uuid not null references public.wow_workspaces(id),
 kind text not null check(kind in ('register','recover')),
 email text not null check(length(email) between 5 and 254), email_hash text not null check(email_hash ~ '^[a-f0-9]{64}$'),
 origin text not null check(length(origin)<=250), profile jsonb not null default '{}',
 challenge_hash text not null check(challenge_hash ~ '^[a-f0-9]{64}$'),
 account_id uuid references public.wow_accounts(id),
 state text not null default 'requested' check(state in ('requested','verified','complete','aborted')),
 delivery text not null default 'pending' check(delivery in ('pending','accepted','failed')),
 attempts integer not null default 0 check(attempts between 0 and 12),
 lease uuid, verified_user uuid, verified_session uuid,
 expires_at timestamptz not null default now()+interval '1 hour',
 created_at timestamptz not null default now(), completed_at timestamptz,
 check(octet_length(profile::text)<=4096)
);
-- Earlier unbound requests cannot be upgraded into valid proofs. Retain their
-- audit metadata, but require a newly issued per-message bound link.
alter table wow_customer.requests add column if not exists challenge_hash text check(challenge_hash ~ '^[a-f0-9]{64}$');
update wow_customer.requests set challenge_hash=repeat('0',64),state=case when state='complete' then state else 'aborted' end where challenge_hash is null;
alter table wow_customer.requests alter column challenge_hash set not null;
create index if not exists wow_customer_requests_workspace_idx on wow_customer.requests(workspace_id,created_at);
create index if not exists wow_customer_requests_expiry_idx on wow_customer.requests(expires_at);
create table if not exists wow_customer.limits (
 workspace_id uuid not null references public.wow_workspaces(id),
 bucket text not null check(length(bucket)<=90), window_start timestamptz not null default now(),
 attempts integer not null default 0 check(attempts>=0), primary key(workspace_id,bucket)
);
create index if not exists wow_customer_limits_age_idx on wow_customer.limits(window_start);

-- Internal communications resolve a recipient only after checking that caller's
-- workspace and order. A stored phone is contact information, not SMS proof.
create or replace function wow_customer.contact(account uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('email',a.login_email,'phone',p.calling_code||p.phone,'company',p.company,'name',a.name)
 from public.wow_accounts a join wow_customer.profiles p on p.account_id=a.id
 join auth.users u on u.id=a.id and lower(u.email)=a.login_email
 where a.id=account and a.role='customer' and a.status='active' and (a.expires_at is null or a.expires_at>now())
  and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  and not coalesce(u.is_anonymous,false) and a.login_email not like '%@wow.invalid'
$$;

-- True/false instead of an exception keeps a refused attempt's rate counter.
create or replace function wow_customer.allow_request(wid uuid, bucket_name text, maximum integer, window_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare row_value wow_customer.limits;
begin
 insert into wow_customer.limits(workspace_id,bucket) values(wid,bucket_name) on conflict do nothing;
 select * into row_value from wow_customer.limits where workspace_id=wid and bucket=bucket_name for update;
 if row_value.window_start<=now()-make_interval(secs=>window_seconds) then
  row_value.window_start=now();row_value.attempts=0;
 end if;
 update wow_customer.limits set attempts=least(maximum+1,row_value.attempts+1),window_start=row_value.window_start
  where workspace_id=wid and bucket=bucket_name;
 return row_value.attempts<maximum;
end $$;

create or replace function wow_customer.prune() returns integer
language plpgsql security definer set search_path='' as $$
declare removed integer;
begin
 delete from wow_customer.requests where id in(select id from wow_customer.requests where expires_at<now()-interval '7 days' order by expires_at limit 500);
 get diagnostics removed=row_count;
 delete from wow_customer.limits where (workspace_id,bucket) in(select workspace_id,bucket from wow_customer.limits where window_start<now()-interval '2 days' order by window_start limit 500);
 return removed;
end $$;

create or replace function public.wow_customer_auth_service(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 wid uuid; uid uuid; sid uuid; request_id uuid; r wow_customer.requests; cfg wow_customer.settings;
 a public.wow_accounts; context jsonb; mail text; permitted boolean; detail jsonb; chosen text;
begin
 if jsonb_typeof(p_data)<>'object' then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
 if p_action in ('customerAuth.snapshot','customerAuth.configure','customerAuth.profile') then
  uid=(p_data->>'userId')::uuid;sid=(p_data->>'sessionId')::uuid;
  context=public.wow_actor(uid,sid,null,p_action='customerAuth.configure',p_action='customerAuth.configure');
  wid=(context->>'workspaceId')::uuid;
  if p_action='customerAuth.profile' then
   uid=coalesce((p_data->>'accountId')::uuid,uid);
   if uid<>(p_data->>'userId')::uuid and context->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   select jsonb_build_object('accountId',c.id,'email',c.login_email,'company',p.company,'country',p.country,'callingCode',p.calling_code,'phone',p.phone)
    into detail from public.wow_accounts c join wow_customer.profiles p on p.account_id=c.id
    where c.id=uid and c.workspace_id=wid and c.role='customer';
   return jsonb_build_object('profile',detail);
  end if;
  if context->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
  insert into wow_customer.settings(workspace_id) values(wid) on conflict do nothing;
  select * into cfg from wow_customer.settings where workspace_id=wid for update;
  if p_action='customerAuth.configure' then
   if (p_data->>'revision')::bigint is distinct from cfg.revision then raise exception using message='IDENTITY_CONFLICT',errcode='P0001';end if;
   if jsonb_typeof(p_data->'registrationEnabled')<>'boolean' or jsonb_typeof(p_data->'recoveryEnabled')<>'boolean' then raise exception using message='INVALID_CUSTOMER_SETTING',errcode='P0001';end if;
   update wow_customer.settings set registration_enabled=(p_data->>'registrationEnabled')::boolean,recovery_enabled=(p_data->>'recoveryEnabled')::boolean,
    revision=revision+1,updated_at=now() where workspace_id=wid returning * into cfg;
   insert into public.wow_audit(workspace_id,actor_id,action,target_type,details) values(wid,uid,'customerAuth.configure','customer-auth',jsonb_build_object('registrationEnabled',cfg.registration_enabled,'recoveryEnabled',cfg.recovery_enabled));
  end if;
  perform wow_customer.prune();
  return jsonb_build_object('workspaceId',wid,'settings',jsonb_build_object('registrationEnabled',cfg.registration_enabled,'recoveryEnabled',cfg.recovery_enabled,'revision',cfg.revision),
   'requests24h',(select count(*) from wow_customer.requests where workspace_id=wid and created_at>now()-interval '24 hours'),
   'accepted24h',(select count(*) from wow_customer.requests where workspace_id=wid and created_at>now()-interval '24 hours' and delivery='accepted'),
   'failed24h',(select count(*) from wow_customer.requests where workspace_id=wid and created_at>now()-interval '24 hours' and delivery='failed'),
   'completed24h',(select count(*) from wow_customer.requests where workspace_id=wid and completed_at>now()-interval '24 hours'));
 end if;

 wid=(p_data->>'workspaceId')::uuid;
 if wid is null or not exists(select from public.wow_workspaces where id=wid and status='active') then
  return jsonb_build_object('allowed',false,'registrationEnabled',false,'recoveryEnabled',false);
 end if;
 -- Every public mutation shares the workspace lock with role changes.
 perform 1 from public.wow_workspaces where id=wid for update;
 select * into cfg from wow_customer.settings where workspace_id=wid;
 if p_action='options' then return jsonb_build_object('registrationEnabled',coalesce(cfg.registration_enabled,false),'recoveryEnabled',coalesce(cfg.recovery_enabled,false));end if;
 if p_action='begin' then
  perform wow_customer.prune();
  if p_data->>'kind' not in ('register','recover') then raise exception using message='INVALID_CUSTOMER_REQUEST',errcode='P0001';end if;
  permitted=case when p_data->>'kind'='register' then cfg.registration_enabled else cfg.recovery_enabled end;
  if permitted is distinct from true then return jsonb_build_object('allowed',false);end if;
  -- One fixed workspace bucket limits distinct-address flooding and stored rows.
  if not wow_customer.allow_request(wid,'requests',90,3600) then return jsonb_build_object('allowed',false,'limited',true);end if;
  if not wow_customer.allow_request(wid,'mail:'||(p_data->>'emailHash'),3,3600) then return jsonb_build_object('allowed',false);end if;
  request_id=(p_data->>'requestId')::uuid;mail=p_data->>'email';
  if request_id is null or length(mail) not between 5 and 254 or mail<>lower(btrim(mail)) or p_data->>'emailHash' !~ '^[a-f0-9]{64}$'
   or coalesce(p_data->>'challengeHash','') !~ '^[a-f0-9]{64}$' then raise exception using message='INVALID_CUSTOMER_REQUEST',errcode='P0001';end if;
  if exists(select from wow_customer.requests where id=request_id) then return jsonb_build_object('allowed',false);end if;
  select * into a from public.wow_accounts where lower(login_email)=mail;
  if p_data->>'kind'='register' and a.id is not null then return jsonb_build_object('allowed',false);end if;
  if p_data->>'kind'='recover' and (a.id is null or a.workspace_id<>wid or a.role<>'customer' or a.status<>'active' or a.expires_at<=now()
    or not exists(select from wow_customer.profiles where account_id=a.id)) then return jsonb_build_object('allowed',false);end if;
  insert into wow_customer.requests(id,workspace_id,kind,email,email_hash,origin,profile,account_id,challenge_hash)
   values(request_id,wid,p_data->>'kind',mail,p_data->>'emailHash',p_data->>'origin',coalesce(p_data->'profile','{}'),a.id,p_data->>'challengeHash');
  return jsonb_build_object('allowed',true);
 end if;

 select * into r from wow_customer.requests where id=(p_data->>'requestId')::uuid and workspace_id=wid for update;
 if r.id is null or r.expires_at<=now() or r.origin is distinct from p_data->>'origin' then return jsonb_build_object('allowed',false);end if;
 permitted=case when r.kind='register' then cfg.registration_enabled else cfg.recovery_enabled end;
 if permitted is distinct from true then return jsonb_build_object('allowed',false);end if;
 if p_action='delivery' then
  if r.state='requested' and p_data->>'delivery' in ('accepted','failed') then update wow_customer.requests set delivery=p_data->>'delivery' where id=r.id;end if;
  return '{}';
 end if;
 if p_action='inspect' then
  if r.state<>'requested' or r.attempts>=12 or not wow_customer.allow_request(wid,'verify',120,900) then return jsonb_build_object('allowed',false);end if;
  update wow_customer.requests set attempts=attempts+1 where id=r.id;
  if r.challenge_hash is distinct from p_data->>'challengeHash' then return jsonb_build_object('allowed',false);end if;
  return jsonb_build_object('allowed',true,'kind',r.kind,'email',r.email);
 end if;
 -- Recheck independently at claim/finish, after the one-time Auth proof call.
 -- An Auth proof for the same mailbox cannot authorize another request's scope.
 if r.challenge_hash is distinct from p_data->>'challengeHash' then return jsonb_build_object('allowed',false);end if;
 uid=(p_data->>'userId')::uuid;sid=(p_data->>'sessionId')::uuid;
 if not exists(select from auth.users u join auth.sessions s on s.user_id=u.id where u.id=uid and s.id=sid
  and lower(u.email)=r.email and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<=now()) and (s.not_after is null or s.not_after>now())) then return jsonb_build_object('allowed',false);end if;
 select * into a from public.wow_accounts where id=uid for update;
 if r.kind='register' and (a.id is not null or exists(select from public.wow_accounts where lower(login_email)=r.email)) then return jsonb_build_object('allowed',false);end if;
 if r.kind='recover' and (a.id is distinct from r.account_id or a.workspace_id<>wid or a.role<>'customer' or a.status<>'active' or a.expires_at<=now()) then return jsonb_build_object('allowed',false);end if;
 if p_action='claim' then
  if r.state<>'requested' then return jsonb_build_object('allowed',false);end if;
  update wow_customer.requests set state='verified',lease=(p_data->>'lease')::uuid,verified_user=uid,verified_session=sid where id=r.id;
  if r.kind='recover' then
   -- Revoke before the non-transactional provider password change, so a lost
   -- provider acknowledgement cannot leave old application sessions usable.
   update public.wow_accounts set session_version=session_version+1 where id=uid;
   update public.wow_sessions set closed_at=now() where account_id=uid and closed_at is null;
  end if;
  return jsonb_build_object('allowed',true);
 end if;
 if p_action='finish' then
  if r.state<>'verified' or r.lease is distinct from (p_data->>'lease')::uuid or r.verified_user is distinct from uid or r.verified_session is distinct from sid then return jsonb_build_object('allowed',false);end if;
  if r.kind='register' then
   chosen=r.profile->>'username';
   if chosen is null or chosen !~ '^[[:alnum:]_.@-]{3,64}$' or chosen<>lower(btrim(chosen)) or length(r.profile->>'name') not between 1 and 100 then raise exception using message='INVALID_CUSTOMER_PROFILE',errcode='P0001';end if;
   insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions,department)
    values(uid,wid,r.email,chosen,r.profile->>'name','customer',array['gallery.view','myorders.view','myorders.edit','chat.view','chat.edit','files.view','files.edit'],left(coalesce(r.profile->>'company',''),80));
   insert into wow_customer.profiles(account_id,workspace_id,company,country,calling_code,phone)
    values(uid,wid,coalesce(r.profile->>'company',''),r.profile->>'country',r.profile->>'callingCode',r.profile->>'phone');
  else
   chosen=a.username;
   update public.wow_accounts set session_version=session_version+1 where id=uid;
   update public.wow_sessions set closed_at=now() where account_id=uid and closed_at is null;
  end if;
  update wow_customer.requests set state='complete',lease=null,completed_at=now() where id=r.id;
  insert into public.wow_audit(workspace_id,actor_id,target_id,action) values(wid,uid,uid::text,case when r.kind='register' then 'customer_registered' else 'customer_password_recovered' end);
  return jsonb_build_object('allowed',true,'username',chosen);
 end if;
 raise exception using message='UNKNOWN_ACTION',errcode='P0001';
exception when unique_violation then raise exception using message='CUSTOMER_REGISTRATION_CONFLICT',errcode='P0001';
end $$;

do $$ declare table_name text;begin
 foreach table_name in array array['settings','profiles','requests','limits'] loop
  execute format('alter table wow_customer.%I enable row level security',table_name);
  execute format('revoke all on table wow_customer.%I from public,anon,authenticated',table_name);
  execute format('grant all on table wow_customer.%I to service_role',table_name);
 end loop;
end $$;
revoke all on all functions in schema wow_customer from public,anon,authenticated;
revoke all on function public.wow_customer_auth_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_customer_auth_service(text,jsonb) to service_role;
select cron.schedule('wow-customer-auth-prune','17 * * * *','select wow_customer.prune()');



-- Source: modules/company-join.sql

create table if not exists public.wow_company_join_requests(
 id uuid primary key,workspace_id uuid not null references public.wow_workspaces(id),proof_hash text not null check(proof_hash~'^[a-f0-9]{64}$'),
 alias uuid not null unique default gen_random_uuid(),username text not null,name text not null,provider_user uuid unique,
 state text not null default 'preparing' check(state in('preparing','pending','approved','rejected')),created_at timestamptz not null default now(),
 decided_at timestamptz,decided_by uuid references public.wow_accounts(id)
);
create index if not exists wow_company_join_inbox on public.wow_company_join_requests(workspace_id,state,created_at);
alter table public.wow_company_join_requests enable row level security;
revoke all on public.wow_company_join_requests from public,anon,authenticated;

create or replace function public.wow_company_join(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;uid uuid;ctx jsonb;r public.wow_company_join_requests%rowtype;rid uuid=(p_data->>'id')::uuid;
 n text=btrim(p_data->>'name');uname text=p_data->>'username';h text=p_data->>'proofHash';choice text=p_data->>'decision';items jsonb;
begin
 if p_action in('prepare','bind') then
  wid=(p_data->>'workspaceId')::uuid;
  if rid is null or h is null or h!~'^[0-9a-f]{64}$' then raise exception 'INVALID_REQUEST';end if;
  perform 1 from public.wow_workspaces w where w.id=wid and w.status='active' and exists(select from public.wow_accounts a where a.workspace_id=w.id and a.role='owner' and a.status='active' and a.deleted_at is null) for update;
  if not found then raise exception 'ACCESS_DENIED';end if;
  select * into r from public.wow_company_join_requests where id=rid for update;
  if r.id is null and p_action='prepare' then
   if length(coalesce(n,'')) not between 1 and 100 or uname is null or length(uname) not between 3 and 64 or lower(btrim(uname))<>uname then raise exception 'INVALID_REQUEST';end if;
   if exists(select from public.wow_accounts where workspace_id=wid and username=uname and deleted_at is null) then raise exception 'USERNAME_TAKEN';end if;
   if (select count(*) from public.wow_company_join_requests where workspace_id=wid and created_at>now()-interval '1 hour')>=60 then raise exception 'RATE_LIMITED';end if;
   insert into public.wow_company_join_requests(id,workspace_id,proof_hash,username,name) values(rid,wid,h,uname,n) returning * into r;
  end if;
  if r.id is null or r.workspace_id<>wid or r.proof_hash<>h or (p_action='prepare' and (r.username,r.name) is distinct from (uname,n)) then raise exception 'ACCESS_DENIED';end if;
  if p_action='bind' and r.state='preparing' then
   uid=(p_data->>'providerUser')::uuid;
   if not exists(select from auth.users u where u.id=uid and u.email=r.alias::text||'@wow.invalid' and u.deleted_at is null and not coalesce(u.is_anonymous,false)) or exists(select from public.wow_accounts where id=uid) then raise exception 'ACCESS_DENIED';end if;
   update public.wow_company_join_requests set state='pending',provider_user=uid where id=r.id returning * into r;
  end if;
  return jsonb_build_object('id',r.id,'state',r.state,'alias',case when r.state='preparing' then r.alias::text||'@wow.invalid' end);
 end if;
 if p_action not in('companyJoin.list','companyJoin.decide') then raise exception 'ACCESS_DENIED';end if;
 uid=(p_data->>'userId')::uuid;
 ctx=public.wow_actor(uid,(p_data->>'sessionId')::uuid,null,p_action='companyJoin.decide',p_action='companyJoin.decide');
 if ctx->'account'->>'role'<>'owner' then raise exception 'ACCESS_DENIED';end if;
 wid=(ctx->>'workspaceId')::uuid;
 if p_action='companyJoin.list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'username',username,'state',state,'createdAt',created_at) order by created_at desc,id),'[]'::jsonb) into items
  from (select * from public.wow_company_join_requests where workspace_id=wid and state<>'preparing' and (rid is null or id=rid) order by created_at desc,id limit 50 offset greatest(0,coalesce((p_data->>'offset')::int,0))) j;
  return jsonb_build_object('requests',items,'total',(select count(*) from public.wow_company_join_requests where workspace_id=wid and state<>'preparing' and (rid is null or id=rid)));
 end if;
 if choice is null or choice not in('approved','rejected') then raise exception 'INVALID_REQUEST';end if;
 select * into r from public.wow_company_join_requests where id=rid and workspace_id=wid for update;
 if r.id is null or r.state='preparing' then raise exception 'ACCESS_DENIED';end if;
 if r.state=choice then return jsonb_build_object('id',r.id,'state',choice);end if;
 if r.state<>'pending' then raise exception 'CONFLICT';end if;
 if choice='approved' then
  if not exists(select from auth.users u where u.id=r.provider_user and u.email=r.alias::text||'@wow.invalid' and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())) then raise exception 'ACCESS_DENIED';end if;
  insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions)
   values(r.provider_user,wid,r.alias::text||'@wow.invalid',r.username,r.name,'customer',array['gallery.view','myorders.view','myorders.edit']);
 end if;
 update public.wow_company_join_requests set state=choice,decided_by=uid,decided_at=now() where id=r.id;
 insert into public.wow_audit(workspace_id,actor_id,action,target_type,target_id) values(wid,uid,'company_join_'||choice,'company_join',r.id::text);
 return jsonb_build_object('id',r.id,'state',choice);
exception when unique_violation then raise exception 'USERNAME_TAKEN';
end $$;
revoke all on function public.wow_company_join(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_company_join(text,jsonb) to service_role;
-- Withdraw legacy self-registration including outstanding proofs. Existing customer recovery remains available.
create or replace function wow_customer.require_company_approval() returns trigger language plpgsql set search_path='' as $$
begin
 if new.kind='register' then raise exception 'JOIN_APPROVAL_REQUIRED';end if;
 return new;
end $$;
drop trigger if exists wow_customer_no_auto_membership on wow_customer.requests;
create trigger wow_customer_no_auto_membership before insert or update of state on wow_customer.requests for each row execute function wow_customer.require_company_approval();



-- Source: modules/public-share.sql
-- An explicitly published brand snapshot. No application row is publicly readable.
-- Apply after gallery.sql. The copied image has an independent bounded lifetime;
-- retiring a private gallery asset never breaks an already approved snapshot.

create table if not exists public.wow_gallery_public_share (
 workspace_id uuid primary key references public.wow_workspaces,
 public_id uuid not null unique default gen_random_uuid(),
 revision bigint not null default 0 check(revision>=0),published boolean not null default false,
 title text not null default '' check(char_length(title)<=140),
 description text not null default '' check(char_length(description)<=300),
 language text not null default 'ar' check(language in('ar','en','tr','fr','ru')),
 image_type text check(image_type in('jpeg','png','webp')),image_digest text,
 image_data bytea check(image_data is null or octet_length(image_data) between 12 and 4194304),
 presentation_version bigint,published_at timestamptz,updated_at timestamptz not null default now(),
 check(not published or title<>'' and image_data is not null and image_digest is not null and image_digest ~ '^[0-9a-f]{64}$' and image_type is not null)
);
alter table public.wow_gallery_public_share enable row level security;
revoke all on public.wow_gallery_public_share from public,anon,authenticated;

create or replace function public.wow_public_share_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 ctx jsonb;wid uuid;uid uuid=(p_data->>'userId')::uuid;sid uuid=(p_data->>'sessionId')::uuid;
 snapshot public.wow_gallery_public_share;p public.wow_gallery_presentation;a public.wow_gallery_assets;
 prior public.wow_gallery_commands;cmd uuid;input jsonb;fingerprint bytea;result jsonb;bytes bytea;title text;description text;
begin
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_SHARE_INPUT';end if;
 if p_action in('public.metadata','public.image') then
  if p_data-array['publicId','digest','type']<>'{}'::jsonb then raise exception 'INVALID_SHARE_INPUT';end if;
  select s.* into snapshot from public.wow_gallery_public_share s join public.wow_workspaces w on w.id=s.workspace_id
   where s.public_id=(p_data->>'publicId')::uuid and s.published and w.status='active';
  if snapshot.workspace_id is null then return null;end if;
  if p_action='public.metadata' then
   return jsonb_build_object('publicId',snapshot.public_id,'title',snapshot.title,'description',snapshot.description,
    'language',snapshot.language,'image',jsonb_build_object('digest',snapshot.image_digest,'type',snapshot.image_type,'size',octet_length(snapshot.image_data)));
  end if;
  if p_data->>'digest' is distinct from snapshot.image_digest or p_data->>'type' is distinct from snapshot.image_type then return null;end if;
  return jsonb_build_object('data',encode(snapshot.image_data,'base64'),'type',snapshot.image_type,
   'digest',snapshot.image_digest,'size',octet_length(snapshot.image_data));
 end if;
 if p_action not in('gallery.share.status','gallery.share.prepare','gallery.share.commit','gallery.share.unpublish') or p_action is null then raise exception 'INVALID_SHARE_ACTION';end if;
 ctx=public.wow_actor(uid,sid,null,p_action<>'gallery.share.status',p_action<>'gallery.share.status');
 if ctx->'account'->>'role'<>'owner' then raise exception 'ACCESS_DENIED';end if;
 wid=(ctx->>'workspaceId')::uuid;
 select * into snapshot from public.wow_gallery_public_share where workspace_id=wid;
 select * into p from public.wow_gallery_presentation where workspace_id=wid;
 if p_action='gallery.share.status' then
  return jsonb_build_object('revision',coalesce(snapshot.revision,0),'published',coalesce(snapshot.published,false),
   'publicId',snapshot.public_id,'publishedAt',snapshot.published_at,'publishedVersion',snapshot.presentation_version,
   'presentationVersion',coalesce(p.version,0),'title',coalesce(p.value->>'ogTitle',''),'description',coalesce(p.value->>'ogDescription',''),
   'hasImage',coalesce(p.value->>'ogImageId','')<>'');
 end if;
 if p_data-array['userId','sessionId','commandId','revision','presentationVersion','language','confirmed','imageData']<>'{}'::jsonb then raise exception 'INVALID_SHARE_INPUT';end if;
 cmd=(p_data->>'commandId')::uuid;if cmd is null then raise exception 'INVALID_SHARE_INPUT';end if;
 input=p_data-array['userId','sessionId','commandId','imageData'];fingerprint=sha256(convert_to(input::text,'UTF8'));
 select * into prior from public.wow_gallery_commands where workspace_id=wid and account_id=uid and request_id=cmd;
 if prior.request_id is not null then
  if prior.action<>(case when p_action='gallery.share.unpublish' then p_action else 'gallery.share.publish' end) or prior.fingerprint<>fingerprint then raise exception 'IDEMPOTENCY_MISMATCH';end if;
  return case when p_action='gallery.share.prepare' then jsonb_build_object('receipt',prior.result) else prior.result end;
 end if;
 if (p_data->>'revision')::bigint is distinct from coalesce(snapshot.revision,0) then raise exception 'CONFLICT';end if;
 if p_action='gallery.share.unpublish' then
  insert into public.wow_gallery_public_share(workspace_id,revision) values(wid,1)
   on conflict(workspace_id) do update set revision=public.wow_gallery_public_share.revision+1,published=false,
    title='',description='',image_type=null,image_digest=null,image_data=null,presentation_version=null,published_at=null,updated_at=now()
   returning * into snapshot;
 else
  if p_data->'confirmed' is distinct from 'true'::jsonb or (p_data->>'presentationVersion')::bigint is distinct from p.version or p.workspace_id is null then raise exception 'CONFLICT';end if;
  if coalesce(p_data->>'language','') not in('ar','en','tr','fr','ru') then raise exception 'INVALID_SHARE_INPUT';end if;
  title=btrim(regexp_replace(coalesce(p.value->>'ogTitle',''),'[[:space:]]+',' ','g'));
  description=btrim(regexp_replace(coalesce(p.value->>'ogDescription',''),'[[:space:]]+',' ','g'));
  if title='' or char_length(title)>140 or char_length(description)>300 or title~'[[:cntrl:]]' or description~'[[:cntrl:]]' then raise exception 'INVALID_SHARE_INPUT';end if;
  select * into a from public.wow_gallery_assets where id=(p.value->>'ogImageId')::uuid and workspace_id=wid
   and purpose='presentation' and ready and lifecycle='active';
  if a.id is null or a.path<>public.wow_gallery_object_path(a.workspace_id,a.account_id,a.id,a.content_type) then raise exception 'INVALID_SHARE_IMAGE';end if;
  if p_action='gallery.share.prepare' then
   return jsonb_build_object('path',a.path,'digest',a.digest,'type',a.content_type,'size',a.size_bytes);
  end if;
  if jsonb_typeof(p_data->'imageData') is distinct from 'string' or length(p_data->>'imageData')>5592408 or (p_data->>'imageData') !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'INVALID_SHARE_IMAGE';end if;
  bytes=decode(p_data->>'imageData','base64');
  if octet_length(bytes)<>a.size_bytes or encode(sha256(bytes),'hex')<>a.digest then raise exception 'INVALID_SHARE_IMAGE';end if;
  insert into public.wow_gallery_public_share(workspace_id,revision,published,title,description,language,image_type,image_digest,image_data,presentation_version,published_at)
   values(wid,1,true,title,description,p_data->>'language',a.content_type,a.digest,bytes,p.version,now())
   on conflict(workspace_id) do update set revision=public.wow_gallery_public_share.revision+1,published=true,title=excluded.title,description=excluded.description,
    language=excluded.language,image_type=excluded.image_type,image_digest=excluded.image_digest,image_data=excluded.image_data,
    presentation_version=excluded.presentation_version,published_at=excluded.published_at,updated_at=now()
   returning * into snapshot;
 end if;
 result=jsonb_build_object('publicId',snapshot.public_id,'revision',snapshot.revision,'published',snapshot.published,'presentationVersion',snapshot.presentation_version);
 insert into public.wow_gallery_commands(workspace_id,account_id,request_id,action,fingerprint,result)
  values(wid,uid,cmd,case when p_action='gallery.share.unpublish' then p_action else 'gallery.share.publish' end,fingerprint,result);
 insert into public.wow_audit(workspace_id,actor_id,action,target_type,target_id,details)
  values(wid,uid,case when snapshot.published then 'gallery.share.publish' else 'gallery.share.unpublish' end,'gallery-share',snapshot.public_id::text,
   jsonb_build_object('revision',snapshot.revision));
 return result;
end $$;
revoke all on function public.wow_public_share_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_public_share_service(text,jsonb) to service_role;



-- Source: modules/communications.sql
-- Private transactional correspondence. Apply after gallery, operations and maintenance.

create schema if not exists wow_mail;
revoke all on schema wow_mail from public,anon,authenticated;
insert into public.wow_permission_catalog(permission,owner_only)
select 'communications.'||cap,false from unnest(array['view','edit','delete','export']) cap on conflict do nothing;

create table if not exists wow_mail.messages(
 id uuid primary key,workspace uuid not null references public.wow_workspaces,
 author uuid not null references public.wow_accounts,source_kind text not null check(source_kind in('company','order')),
 source_id jsonb not null check(jsonb_typeof(source_id) in('number','string')),
 channel text not null check(channel in('email','whatsapp','mail','share')),
 language text not null check(language in('ar','en','tr','fr','ru')),
 subject text not null check(length(subject)<=200),body text not null check(length(body)<=10000 and octet_length(body)<=40000),
 recipient jsonb not null,version bigint not null default 1,
 status text not null default 'draft' check(status in('draft','prepared','queued','sending','retry','accepted','delayed','delivered','bounced','complained','failed','uncertain','cancelled','suppressed')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),archived_at timestamptz,
 approved_by uuid references public.wow_accounts,approved_epoch bigint,approved_at timestamptz,
 send_payload jsonb,send_digest text,provider_id uuid unique,provider_at timestamptz,
 first_attempt_at timestamptz,next_attempt_at timestamptz,attempts int not null default 0,
 lease uuid,lease_until timestamptz,lease_prepared boolean not null default false,last_error text,last_poll_at timestamptz,
 check((lease is null)=(lease_until is null)),check(attempts between 0 and 12)
);
create index if not exists wow_mail_archive on wow_mail.messages(workspace,created_at desc,id) where archived_at is null;
create index if not exists wow_mail_due on wow_mail.messages((coalesce(lease_until,next_attempt_at)),id) where archived_at is null and status in('queued','sending','retry');
create index if not exists wow_mail_limits on wow_mail.messages(workspace,approved_at,approved_by) where approved_at is not null;
create table if not exists wow_mail.receipts(
 workspace uuid not null references public.wow_workspaces,id uuid not null,action text not null,digest text not null,
 target uuid,targets uuid[],created_at timestamptz not null default now(),primary key(workspace,id)
);
create table if not exists wow_mail.templates(
 id uuid primary key,workspace uuid not null references public.wow_workspaces,language text not null check(language in('ar','en','tr','fr','ru')),
 name text not null check(length(name) between 1 and 80),subject text not null check(length(subject)<=200),
 body text not null check(length(body) between 1 and 10000 and octet_length(body)<=40000),version bigint not null default 1,
 deleted boolean not null default false,updated_at timestamptz not null default now()
);
create index if not exists wow_mail_templates_workspace on wow_mail.templates(workspace,language,id) where not deleted;
create table if not exists wow_mail.events(
 id text primary key check(length(id) between 1 and 160),message_id uuid not null references wow_mail.messages,
 kind text not null,observed_at timestamptz not null,received_at timestamptz not null default now()
);
create index if not exists wow_mail_events_message on wow_mail.events(message_id,observed_at desc);
alter table wow_mail.messages enable row level security;
alter table wow_mail.receipts enable row level security;
alter table wow_mail.templates enable row level security;
alter table wow_mail.events enable row level security;
revoke all on all tables in schema wow_mail from public,anon,authenticated;

create or replace function wow_mail.can(ctx jsonb,cap text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(ctx->'account'->>'role'<>'customer' and (ctx->'account'->>'role'='owner' or
 ((ctx->'account'->'permissions') ? cap and (ctx->'account'->'permissions') ? (split_part(cap,'.',1)||'.view'))),false)
$$;
create or replace function wow_mail.email(value text) returns text language sql immutable set search_path='' as $$
 select case when length(btrim(value))<=254 and length(split_part(btrim(value),'@',1))<=64 and
 lower(btrim(value)) ~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?[.](?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$'
 and left(split_part(btrim(value),'@',1),1)<>'.' and right(split_part(btrim(value),'@',1),1)<>'.'
 and not exists(select from unnest(string_to_array(split_part(btrim(value),'@',2),'.')) label where length(label)>63 or left(label,1)='-' or right(label,1)='-')
 and strpos(value,'..')=0 and lower(btrim(value)) not like '%.invalid' then lower(btrim(value)) else '' end
$$;
create or replace function wow_mail.phone(value text) returns text language sql immutable set search_path='' as $$
 select case when regexp_replace(value,'[ ().-]','','g') ~ '^\+[1-9][0-9]{7,14}$'
 then regexp_replace(value,'[ ().-]','','g') else '' end
$$;
create or replace function wow_mail.source(ctx jsonb,kind text,kid jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare w uuid=(ctx->>'workspaceId')::uuid;p jsonb;o public.wow_gallery_orders;a public.wow_accounts;contact jsonb;enrolled boolean=false;
begin
 if kind='company' then
  if not wow_mail.can(ctx,'customers.view') then raise exception using message='ACCESS_DENIED';end if;
  select r.payload into p from public.wow_records r where r.workspace_id=w and r.store='companies' and r.record_id=kid and r.deleted_at is null;
  if p is null then raise exception using message='INVALID_RECIPIENT';end if;
  return jsonb_build_object('kind',kind,'id',kid,'name',left(coalesce(nullif(p->>'buyerName',''),p->>'name',''),100),
   'company',left(coalesce(p->>'name',''),150),'email',wow_mail.email(p->>'email'),'phone',wow_mail.phone(p->>'phone'),'order','','status','');
 elsif kind='order' then
  if not wow_mail.can(ctx,'orders.view') then raise exception using message='ACCESS_DENIED';end if;
  select * into o from public.wow_gallery_orders where workspace_id=w and to_jsonb(id::text)=kid;
  if o.id is null then raise exception using message='INVALID_RECIPIENT';end if;
  select * into a from public.wow_accounts where id=o.account_id and workspace_id=w and status='active' and (expires_at is null or expires_at>now());
  if a.id is null then raise exception using message='INVALID_RECIPIENT';end if;
  if to_regprocedure('wow_customer.contact(uuid)') is not null then
   execute 'select wow_customer.contact($1),exists(select from wow_customer.profiles where account_id=$1)' into contact,enrolled using a.id;
  end if;
  -- A profile-backed customer must pass its authoritative contact helper. An
  -- ineligible registered principal cannot regain contact rights via the legacy path.
  if contact is null and not enrolled then
   select jsonb_build_object('name',a.name,'company','','phone','','email',wow_mail.email(a.login_email)) into contact
    from auth.users u where u.id=a.id and u.email_confirmed_at is not null and lower(u.email)=lower(a.login_email)
    and not coalesce(u.is_anonymous,false) and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now());
  end if;
  return jsonb_build_object('kind',kind,'id',kid,'name',left(coalesce(contact->>'name',o.customer_name),100),
   'company',left(coalesce(contact->>'company',''),150),'email',wow_mail.email(contact->>'email'),'phone',wow_mail.phone(contact->>'phone'),
   'order',o.number,'status',o.status);
 else raise exception using message='INVALID_RECIPIENT';end if;
end $$;
create or replace function wow_mail.visible(ctx jsonb,m wow_mail.messages) returns boolean
language sql stable set search_path='' as $$
 select m.workspace=(ctx->>'workspaceId')::uuid and wow_mail.can(ctx,'communications.view') and
 wow_mail.can(ctx,case m.source_kind when 'company' then 'customers.view' else 'orders.view' end)
$$;
create or replace function wow_mail.item(m wow_mail.messages,full_body boolean default true) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',m.id,'source',jsonb_build_object('kind',m.source_kind,'id',m.source_id),
 'channel',m.channel,'language',m.language,'subject',m.subject,'body',case when full_body then m.body else left(m.body,180) end,
 'recipient',m.recipient,'version',m.version,'status',m.status,'createdAt',m.created_at,'updatedAt',m.updated_at,
 'providerAt',m.provider_at,'attempts',m.attempts,'error',m.last_error,'deleted',m.archived_at is not null)
$$;
create or replace function wow_mail.authorized(m wow_mail.messages) returns boolean
language plpgsql stable set search_path='' as $$
declare a public.wow_accounts;ctx jsonb;fresh jsonb;
begin
 select * into a from public.wow_accounts where id=m.approved_by and workspace_id=m.workspace and status='active'
  and session_version=m.approved_epoch and (expires_at is null or expires_at>now());
 if a.id is null or not exists(select from auth.users u where u.id=a.id and u.deleted_at is null
  and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())) then return false;end if;
 ctx=jsonb_build_object('workspaceId',m.workspace,'account',public.wow_profile(a));
 if not wow_mail.can(ctx,'communications.export') or not wow_mail.can(ctx,'communications.edit') then return false;end if;
 begin fresh=wow_mail.source(ctx,m.source_kind,m.source_id);exception when others then return false;end;
 return coalesce(fresh->>'email','')<>'' and fresh->>'email'=m.recipient->>'email';
end $$;

create or replace function public.wow_communications_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare uid uuid=(p_data->>'userId')::uuid;sid uuid=(p_data->>'sessionId')::uuid;ctx jsonb;w uuid;
 a text=replace(p_action,'communications.','');m wow_mail.messages;prev wow_mail.receipts;tm wow_mail.templates;
 command uuid=(p_data->>'commandId')::uuid;kid uuid=(p_data->>'id')::uuid;recipient jsonb;result jsonb;items jsonb;
 input jsonb=p_data-array['userId','sessionId','commandId','providerFrom'];fingerprint text;cap text;reading boolean;
 page_size int=least(50,greatest(1,coalesce((p_data->>'limit')::int,25)));page_offset int=greatest(0,coalesce((p_data->>'offset')::int,0));
 search text=coalesce(p_data->>'search','');row record;ids uuid[];target uuid;payload jsonb;
begin
 reading=a in('status','contacts','recipient','list','detail','templates','poll.prepare');
 ctx=public.wow_actor(uid,sid,null,true,not reading);w=(ctx->>'workspaceId')::uuid;
 cap=case when reading then 'view' when a in('delete','template.delete','cancel') then 'delete' when a in('send','prepare') then 'export' else 'edit' end;
 if not wow_mail.can(ctx,'communications.'||cap) then raise exception using message='ACCESS_DENIED';end if;
 if a='status' then return jsonb_build_object('pending',(select count(*) from wow_mail.messages x where x.workspace=w and x.archived_at is null and x.status in('queued','sending','retry') and wow_mail.visible(ctx,x)));end if;
 if a='recipient' then return jsonb_build_object('contact',wow_mail.source(ctx,p_data->'source'->>'kind',p_data->'source'->'id'));end if;
 if a='contacts' then
  items='[]';
  if p_data->>'kind'='company' and wow_mail.can(ctx,'customers.view') then
   for row in select r.record_id from public.wow_records r where r.workspace_id=w and r.store='companies' and r.deleted_at is null
     and (search='' or coalesce(r.payload->>'name','') ilike '%'||search||'%' or coalesce(r.payload->>'buyerName','') ilike '%'||search||'%')
     order by r.payload->>'name',r.record_id limit page_size+1 offset page_offset loop
     items=items||jsonb_build_array(wow_mail.source(ctx,'company',row.record_id));end loop;
  elsif p_data->>'kind'='order' and wow_mail.can(ctx,'orders.view') then
   for row in select o.id from public.wow_gallery_orders o join public.wow_accounts x on x.id=o.account_id and x.workspace_id=w and x.status='active' and (x.expires_at is null or x.expires_at>now())
     where o.workspace_id=w and (search='' or o.number ilike '%'||search||'%' or o.customer_name ilike '%'||search||'%')
     order by o.created_at desc,o.id limit page_size+1 offset page_offset loop
     items=items||jsonb_build_array(wow_mail.source(ctx,'order',to_jsonb(row.id::text)));end loop;
  else raise exception using message='ACCESS_DENIED';end if;
  return jsonb_build_object('items',case when jsonb_array_length(items)>page_size then items-page_size else items end,'more',jsonb_array_length(items)>page_size);
 end if;
 if a='list' then
  select coalesce(jsonb_agg(v),'[]') into items from (select wow_mail.item(x,false) v from wow_mail.messages x where x.workspace=w and x.archived_at is null
    and wow_mail.visible(ctx,x) and (coalesce(p_data->>'channel','')='' or x.channel=p_data->>'channel') and
    (coalesce(p_data->>'status','')='' or x.status=p_data->>'status') and
    (search='' or x.subject ilike '%'||search||'%' or x.body ilike '%'||search||'%' or x.recipient->>'name' ilike '%'||search||'%' or x.recipient->>'company' ilike '%'||search||'%')
    order by x.created_at desc,x.id limit page_size+1 offset page_offset) q;
  return jsonb_build_object('items',case when jsonb_array_length(items)>page_size then items-page_size else items end,'more',jsonb_array_length(items)>page_size);
 end if;
 if a='templates' then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'subject',subject,'body',body,'language',language,'version',version) order by name,id),'[]') into items
    from wow_mail.templates where workspace=w and not deleted;
  return jsonb_build_object('items',items);
 end if;
 if a='detail' or a='poll.prepare' then
  select * into m from wow_mail.messages where id=kid and workspace=w;
  if m.id is null or m.archived_at is not null or not wow_mail.visible(ctx,m) then raise exception using message='ACCESS_DENIED';end if;
  if a='detail' then return jsonb_build_object('message',wow_mail.item(m));end if;
  if m.provider_id is null then return jsonb_build_object('message',wow_mail.item(m));end if;
  if m.last_poll_at>now()-interval '30 seconds' then raise exception using message='RATE_LIMITED';end if;
  update wow_mail.messages set last_poll_at=now() where id=m.id;
  return jsonb_build_object('message',wow_mail.item(m),'providerId',m.provider_id,'workspace',w,'digest',m.send_digest);
 end if;
 if command is null then raise exception using message='INVALID_COMMAND_ID';end if;
 fingerprint=encode(extensions.digest(convert_to(input::text,'UTF8'),'sha256'),'hex');
 select * into prev from wow_mail.receipts where workspace=w and id=command;
 if prev.id is not null then
  if prev.action<>a or prev.digest<>fingerprint then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  if prev.target is not null and a not like 'template.%' then
   select * into m from wow_mail.messages where id=prev.target and workspace=w;
   if not wow_mail.visible(ctx,m) then raise exception using message='ACCESS_DENIED';end if;
   return jsonb_build_object('message',wow_mail.item(m),'replayed',true);
  end if;
  return jsonb_build_object('id',prev.target,'ids',to_jsonb(prev.targets),'replayed',true);
 end if;
 if a in('template.save','template.delete') then
  select * into tm from wow_mail.templates where id=kid;
  if tm.id is not null and tm.workspace<>w then raise exception using message='ACCESS_DENIED';end if;
  if coalesce(tm.version,0)<>(p_data->>'version')::bigint or tm.deleted then raise exception using message='CONFLICT';end if;
  if a='template.delete' then
   if tm.id is null then raise exception using message='INVALID_TEMPLATE';end if;
   update wow_mail.templates set deleted=true,subject='',body='',version=version+1,updated_at=now() where id=kid;
  else
   if tm.id is null and (select count(*) from wow_mail.templates where workspace=w and not deleted)>=40 then raise exception using message='INVALID_TEMPLATE_LIMIT';end if;
   insert into wow_mail.templates(id,workspace,language,name,subject,body) values(kid,w,p_data->>'language',p_data->>'name',p_data->>'subject',p_data->>'body')
   on conflict(id) do update set language=excluded.language,name=excluded.name,subject=excluded.subject,body=excluded.body,version=wow_mail.templates.version+1,updated_at=now();
  end if;
  target=kid;result=jsonb_build_object('id',kid);
 elsif a='save' then
  select * into m from wow_mail.messages where id=kid for update;
  if m.id is not null and (m.workspace<>w or not wow_mail.visible(ctx,m)) then raise exception using message='ACCESS_DENIED';end if;
  if coalesce(m.version,0)<>(p_data->>'version')::bigint or m.archived_at is not null or m.status not in('draft','prepared') then raise exception using message='CONFLICT';end if;
  recipient=wow_mail.source(ctx,p_data->'source'->>'kind',p_data->'source'->'id');
  if m.id is null and (select count(*) from wow_mail.messages where workspace=w and archived_at is null)>=100000 then raise exception using message='INVALID_ARCHIVE_LIMIT';end if;
  insert into wow_mail.messages(id,workspace,author,source_kind,source_id,channel,language,subject,body,recipient)
   values(kid,w,uid,p_data->'source'->>'kind',p_data->'source'->'id',p_data->>'channel',p_data->>'language',p_data->>'subject',p_data->>'body',recipient)
   on conflict(id) do update set source_kind=excluded.source_kind,source_id=excluded.source_id,channel=excluded.channel,language=excluded.language,
    subject=excluded.subject,body=excluded.body,recipient=excluded.recipient,status='draft',version=wow_mail.messages.version+1,updated_at=now();
  target=kid;
 elsif a in('send','prepare','cancel') then
  select * into m from wow_mail.messages where id=kid and workspace=w for update;
  if m.id is null or m.archived_at is not null or not wow_mail.visible(ctx,m) then raise exception using message='ACCESS_DENIED';end if;
  if m.version<>(p_data->>'version')::bigint then raise exception using message='CONFLICT';end if;
  if a='cancel' then
   if m.status not in('queued','retry') or m.attempts>0 then raise exception using message='INVALID_CANCELLATION';end if;
   update wow_mail.messages set status='cancelled',version=version+1,updated_at=now() where id=kid;
  else
   if not wow_mail.can(ctx,'communications.edit') or m.status not in('draft','prepared') or m.body='' then raise exception using message='ACCESS_DENIED';end if;
   recipient=wow_mail.source(ctx,m.source_kind,m.source_id);
   if recipient->>'email' is distinct from m.recipient->>'email' or recipient->>'phone' is distinct from m.recipient->>'phone' then raise exception using message='INVALID_RECIPIENT_CHANGED';end if;
   if m.channel in('email','mail') and coalesce(recipient->>'email','')='' or m.channel='whatsapp' and coalesce(recipient->>'phone','')='' then raise exception using message='INVALID_RECIPIENT_CONTACT';end if;
   if a='prepare' then
    if m.channel='email' then raise exception using message='INVALID_CHANNEL';end if;
    update wow_mail.messages set status='prepared',version=version+1,updated_at=now() where id=kid;
   else
    if m.channel<>'email' or p_data->>'providerFrom'<>'WOW FURNITURE <info@wowfurniture.com.tr>' then raise exception using message='INVALID_EMAIL_CONFIG';end if;
    if (select count(*) from wow_mail.messages where workspace=w and approved_at>now()-interval '24 hours')>=100 or
       (select count(*) from wow_mail.messages where workspace=w and approved_by=uid and approved_at>now()-interval '1 hour')>=20 then raise exception using message='RATE_LIMITED';end if;
    payload=jsonb_build_object('from',p_data->>'providerFrom','to',jsonb_build_array(recipient->>'email'),'subject',m.subject,'text',m.body);
    update wow_mail.messages set status='queued',approved_by=uid,approved_epoch=(ctx->'account'->>'sessionVersion')::bigint,approved_at=now(),
     send_payload=payload,send_digest=encode(extensions.digest(convert_to(payload::text,'UTF8'),'sha256'),'hex'),next_attempt_at=now(),version=version+1,updated_at=now() where id=kid;
   end if;
  end if;
  target=kid;
 elsif a='delete' then
  select array_agg(value::uuid) into ids from jsonb_array_elements_text(p_data->'ids');
  if coalesce(array_length(ids,1),0) not between 1 and 50 then raise exception using message='INVALID_MESSAGE_IDS';end if;
  if (select count(*) from wow_mail.messages x where x.id=any(ids) and x.workspace=w and wow_mail.visible(ctx,x))<>array_length(ids,1) then raise exception using message='ACCESS_DENIED';end if;
  if exists(select from wow_mail.messages where id=any(ids) and lease_until>now()) then raise exception using message='CONFLICT';end if;
  update wow_mail.messages set archived_at=coalesce(archived_at,now()),subject='',body='',recipient='{}',send_payload=null,
   status=case when status in('queued','sending','retry') then case when attempts>0 then 'uncertain' else 'cancelled' end else status end,
   lease=null,lease_until=null,version=version+1,updated_at=now() where id=any(ids);
  result=jsonb_build_object('ids',to_jsonb(ids));
 else raise exception using message='INVALID_COMMUNICATION_ACTION';end if;
 insert into wow_mail.receipts(workspace,id,action,digest,target,targets) values(w,command,a,fingerprint,target,ids);
 if target is not null and a not like 'template.%' then select * into m from wow_mail.messages where id=target;result=jsonb_build_object('message',wow_mail.item(m));end if;
 return result;
end $$;

create or replace function public.wow_communications_worker(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare m wow_mail.messages;candidate record;items jsonb='[]';lease_id uuid;fresh jsonb;event_id text;event_status text;observed timestamptz;accepted_id uuid;
begin
 if p_action='claim' then
  for candidate in select x.id from wow_mail.messages x join public.wow_workspaces w on w.id=x.workspace
    left join wow_ops.settings s on s.workspace_id=w.id where w.status='active' and coalesce(s.enabled,true)
    and x.archived_at is null and x.status in('queued','sending','retry') and coalesce(x.lease_until,x.next_attempt_at)<=now()
    and (p_data->>'id' is null or x.id=(p_data->>'id')::uuid)
    order by coalesce(x.lease_until,x.next_attempt_at),x.id for update of x skip locked limit 6 loop
   lease_id=gen_random_uuid();update wow_mail.messages set lease=lease_id,lease_until=now()+interval '90 seconds',lease_prepared=false where id=candidate.id;
   items=items||jsonb_build_array(jsonb_build_object('id',candidate.id,'lease',lease_id));
  end loop;return jsonb_build_object('jobs',items);
 elsif p_action in('prepare','finish') then
  select * into m from wow_mail.messages where id=(p_data->>'id')::uuid;
  if m.id is null then return jsonb_build_object('status','gone');end if;
  perform 1 from public.wow_workspaces where id=m.workspace for update;
  select * into m from wow_mail.messages where id=m.id for update;
  if m.lease is distinct from (p_data->>'lease')::uuid or m.lease is null then return jsonb_build_object('status','gone');end if;
  if p_action='prepare' then
   if m.lease_until<=now() or m.lease_prepared or m.archived_at is not null or m.status not in('queued','sending','retry') then return jsonb_build_object('status','gone');end if;
   if not exists(select from public.wow_workspaces where id=m.workspace and status='active') or exists(select from wow_ops.settings where workspace_id=m.workspace and not enabled) then
    update wow_mail.messages set lease=null,lease_until=null,next_attempt_at=now()+interval '5 minutes' where id=m.id;return jsonb_build_object('status','paused');end if;
   if not wow_mail.authorized(m) then
    update wow_mail.messages set status=case when attempts>0 then 'uncertain' else 'cancelled' end,last_error='AUTHORIZATION_CHANGED',lease=null,lease_until=null,updated_at=now() where id=m.id;
    return jsonb_build_object('status','cancelled');end if;
   if m.attempts>=6 or m.first_attempt_at<now()-interval '23 hours' then
    update wow_mail.messages set status='uncertain',last_error='DELIVERY_UNCERTAIN',lease=null,lease_until=null,updated_at=now() where id=m.id;
    return jsonb_build_object('status','uncertain');end if;
   update wow_mail.messages set status='sending',lease_prepared=true,first_attempt_at=coalesce(first_attempt_at,now()),attempts=attempts+1,updated_at=now() where id=m.id;
   return jsonb_build_object('status','ready','id',m.id,'workspace',m.workspace,'payload',m.send_payload,'digest',m.send_digest,'idempotencyKey','wow-mail/'||m.workspace::text||'/'||m.id::text);
  end if;
  if m.archived_at is not null or m.status not in('sending','retry','queued') then return jsonb_build_object('status','gone');end if;
  if p_data->>'outcome'='accepted' then
   accepted_id=(p_data->>'providerId')::uuid;if accepted_id is null then raise exception using message='INVALID_PROVIDER_RECEIPT';end if;
   if m.provider_id is not null and m.provider_id<>accepted_id then raise exception using message='INVALID_PROVIDER_RECEIPT';end if;
   update wow_mail.messages set provider_id=accepted_id,status='accepted',lease=null,lease_until=null,last_error=null,updated_at=now() where id=m.id;
  elsif p_data->>'outcome'='retry' then
   update wow_mail.messages set status=case when attempts>=6 or first_attempt_at<now()-interval '23 hours' then 'uncertain' else 'retry' end,
    next_attempt_at=now()+make_interval(secs=>least(3600,30*(2^attempts)::int)),last_error='PROVIDER_UNAVAILABLE',lease=null,lease_until=null,updated_at=now() where id=m.id;
  elsif p_data->>'outcome'='failed' then
   update wow_mail.messages set status='failed',last_error='PROVIDER_REJECTED',lease=null,lease_until=null,updated_at=now() where id=m.id;
  else raise exception using message='INVALID_PROVIDER_OUTCOME';end if;
  select * into m from wow_mail.messages where id=m.id;return jsonb_build_object('status',m.status);
 elsif p_action='event' then
  event_id=p_data->>'eventId';event_status=p_data->>'status';observed=(p_data->>'at')::timestamptz;accepted_id=(p_data->>'providerId')::uuid;
  if length(event_id) not between 1 and 160 or event_status not in('accepted','delayed','delivered','bounced','complained','failed','suppressed') or observed>now()+interval '5 minutes' then raise exception using message='INVALID_PROVIDER_EVENT';end if;
  select * into m from wow_mail.messages where id=(p_data->>'id')::uuid and workspace=(p_data->>'workspace')::uuid for update;
  if m.id is null or m.channel<>'email' or m.approved_at is null or m.send_digest is distinct from p_data->>'digest' or
    (m.provider_id is not null and m.provider_id<>accepted_id) then return jsonb_build_object('ok',true);end if;
  if m.archived_at is null and (m.recipient->>'email' is distinct from p_data->>'to' or p_data->>'from'<>'WOW FURNITURE <info@wowfurniture.com.tr>') then return jsonb_build_object('ok',true);end if;
  if exists(select from wow_mail.events where id=event_id) then return jsonb_build_object('ok',true);end if;
  insert into wow_mail.events(id,message_id,kind,observed_at) values(event_id,m.id,event_status,observed);
  -- A late accepted/delayed event cannot erase a delivery or permanent failure.
  if (m.provider_at is null or observed>=m.provider_at) and not (m.status in('delivered','bounced','complained','failed','suppressed') and event_status in('accepted','delayed')) then
   update wow_mail.messages set provider_id=accepted_id,status=event_status,provider_at=observed,lease=null,lease_until=null,last_error=null,updated_at=now() where id=m.id;
  elsif m.provider_id is null then update wow_mail.messages set provider_id=accepted_id where id=m.id;end if;
  delete from wow_mail.events where message_id=m.id and id in(select id from wow_mail.events where message_id=m.id order by observed_at desc,id offset 32);
  return jsonb_build_object('ok',true);
 else raise exception using message='INVALID_COMMUNICATION_ACTION';end if;
end $$;

alter table public.wow_push_control add column if not exists mail_last_wake_at timestamptz;
create or replace function public.wow_communications_wake() returns bigint
language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_mail.messages m join public.wow_workspaces w on w.id=m.workspace
  left join wow_ops.settings s on s.workspace_id=w.id where m.archived_at is null and m.status in('queued','sending','retry')
  and coalesce(m.lease_until,m.next_attempt_at)<=now() and w.status='active' and coalesce(s.enabled,true)) then return null;end if;
 select * into worker from wow_ops.storage_worker();if worker.endpoint is null then return null;end if;
 update public.wow_push_control set mail_last_wake_at=clock_timestamp() where singleton and (mail_last_wake_at is null or mail_last_wake_at<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;
revoke all on all functions in schema wow_mail from public,anon,authenticated;
revoke all on function public.wow_communications_service(text,jsonb),public.wow_communications_worker(text,jsonb),public.wow_communications_wake() from public,anon,authenticated;
grant execute on function public.wow_communications_service(text,jsonb),public.wow_communications_worker(text,jsonb),public.wow_communications_wake() to service_role;
select cron.schedule('wow-customer-correspondence','* * * * *','select public.wow_communications_wake();');



-- Source: modules/offline-owner.sql
-- Edge-only fallback for the separate offline owner signing key.
-- Existing provider Vault grants allow service_role reads; no Vault grants or
-- API schema exposure are added. Provision the named key through management.


create or replace function public.wow_offline_owner_signing_key()
returns jsonb
language sql stable security invoker set search_path='' as $$
  select v.decrypted_secret::jsonb
  from vault.decrypted_secrets v
  where v.name='wow_offline_owner_signing_jwk'
$$;

revoke all on function public.wow_offline_owner_signing_key() from public,anon,authenticated;
grant execute on function public.wow_offline_owner_signing_key() to service_role;
comment on function public.wow_offline_owner_signing_key() is
  'Private Edge credential lookup. Fixed Vault name, no app/module action. Never log or return its value to a browser.';




-- Source: modules/tenant-limits.sql
-- Deploy after platform-companies, files, chat and gallery. Existing workspaces
-- acquire limits only when a platform administrator assigns a subscription.

create schema if not exists wow_limits;
revoke all on schema wow_limits from public, anon, authenticated;
create table if not exists wow_limits.plans (
 id uuid primary key, name text not null check(length(btrim(name)) between 1 and 100),
 device_limit integer check(device_limit >= 0),
 storage_bytes bigint check(storage_bytes between 0 and 9007199254740991),
 version integer not null default 1, updated_by uuid not null references auth.users(id)
);
create unique index if not exists wow_plan_unique_name on wow_limits.plans(lower(name));
create table if not exists wow_limits.subscriptions (
 workspace_id uuid primary key references public.wow_workspaces(id),
 plan_id uuid references wow_limits.plans(id), expires_at timestamptz,
 version integer not null default 1, check(expires_at is null or plan_id is not null and isfinite(expires_at))
);
alter table wow_limits.plans enable row level security;
alter table wow_limits.subscriptions enable row level security;
revoke all on wow_limits.plans,wow_limits.subscriptions from public,anon,authenticated;
create index if not exists wow_media_uploads_workspace_size on public.wow_media_uploads(workspace_id) include(size);
create index if not exists wow_push_enrollments_workspace on public.wow_push_subscriptions(workspace_id,account_id,device_id) where active;

create or replace function wow_limits.storage_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce((select sum(size) from public.wow_media_uploads where workspace_id=wid),0)
      + coalesce((select sum(bytes) from wow_collab.files where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(bytes) from wow_collab.chat_assets where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(size_bytes) from public.wow_gallery_assets where workspace_id=wid and lifecycle<>'removed'),0);
$$;
create or replace function wow_limits.devices_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select count(distinct (account_id,device_id)) from public.wow_push_subscriptions where workspace_id=wid and active;
$$;
create or replace function wow_limits.plan_json(p wow_limits.plans) returns jsonb language sql immutable strict set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'deviceLimit',p.device_limit,'storageBytes',p.storage_bytes,'version',p.version);
$$;

-- An AFTER trigger observes the final ON CONFLICT outcome. Failed admissions
-- roll back the reservation before the Edge handler can upload any bytes.
create or replace function wow_limits.admit() returns trigger language plpgsql security definer set search_path='' as $$
declare subscription wow_limits.subscriptions; plan wow_limits.plans;
begin
 if tg_table_name='wow_push_subscriptions' then
   if not new.active then return null;end if;
   if tg_op='UPDATE' and old.active and (old.workspace_id,old.account_id,old.device_id)=(new.workspace_id,new.account_id,new.device_id) then return null;end if;
 end if;
 perform 1 from public.wow_workspaces where id=new.workspace_id for no key update;
 select * into subscription from wow_limits.subscriptions where workspace_id=new.workspace_id;
 if subscription.plan_id is null then return null;end if;
 if subscription.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
 select * into strict plan from wow_limits.plans where id=subscription.plan_id for share;
 if tg_table_name='wow_push_subscriptions' then
   if plan.device_limit is not null and wow_limits.devices_used(new.workspace_id)>plan.device_limit then raise exception 'DEVICE_LIMIT_REACHED';end if;
 elsif plan.storage_bytes is not null and wow_limits.storage_used(new.workspace_id)>plan.storage_bytes then
   raise exception 'STORAGE_LIMIT_REACHED';
 end if;
 return null;
end $$;
drop trigger if exists wow_plan_admission on public.wow_push_subscriptions;
create trigger wow_plan_admission after insert or update of active,device_id,account_id,workspace_id on public.wow_push_subscriptions for each row execute function wow_limits.admit();
-- File sizes and data paths are immutable in the upload services. Completion,
-- deletion acknowledgements and retries of already reserved bytes remain usable.
drop trigger if exists wow_plan_admission on public.wow_media_uploads;
create trigger wow_plan_admission after insert on public.wow_media_uploads for each row execute function wow_limits.admit();
drop trigger if exists wow_plan_admission on wow_collab.files;
create trigger wow_plan_admission after insert on wow_collab.files for each row execute function wow_limits.admit();
drop trigger if exists wow_plan_admission on wow_collab.chat_assets;
create trigger wow_plan_admission after insert on wow_collab.chat_assets for each row execute function wow_limits.admit();
drop trigger if exists wow_plan_admission on public.wow_gallery_assets;
create trigger wow_plan_admission after insert on public.wow_gallery_assets for each row execute function wow_limits.admit();

create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;pid uuid;label text;device_max integer;byte_max bigint;expiry timestamptz;expected integer;
 plan wow_limits.plans;sub wow_limits.subscriptions;result jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_LIMITS';end if;
 if p_action='platform.plans.list' then
   select coalesce(jsonb_agg(wow_limits.plan_json(p) order by lower(p.name),p.id),'[]') into result from wow_limits.plans p;
   return jsonb_build_object('plans',result);
 end if;
 if p_action not in ('platform.plans.save','platform.limits.set','platform.limits.get') or p_action is null then raise exception 'INVALID_ACTION';end if;
 if p_action<>'platform.limits.get' then
   if jsonb_typeof(p_data->'version') is distinct from 'number' then raise exception 'INVALID_LIMITS';end if;
   expected=(p_data->>'version')::integer;
   if expected<0 then raise exception 'INVALID_LIMITS';end if;
 end if;
 if p_action='platform.plans.save' then
   if not (p_data ?& array['id','name','deviceLimit','storageBytes']) or jsonb_typeof(p_data->'name')<>'string'
     or jsonb_typeof(p_data->'deviceLimit') not in ('number','null') or jsonb_typeof(p_data->'storageBytes') not in ('number','null') then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'id')::uuid;label=btrim(p_data->>'name');device_max=(p_data->>'deviceLimit')::integer;byte_max=(p_data->>'storageBytes')::bigint;
   if pid is null or length(label) not between 1 and 100 or label~'[[:cntrl:]]' or device_max<0 or byte_max not between 0 and 9007199254740991 then raise exception 'INVALID_LIMITS';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-'||pid::text,0));
   select * into plan from wow_limits.plans where id=pid for update;
   if plan.id is not null and (plan.name,plan.device_limit,plan.storage_bytes) is not distinct from (label,device_max,byte_max)
      and expected in (plan.version,plan.version-1) then return jsonb_build_object('plan',wow_limits.plan_json(plan));end if;
   if expected<>coalesce(plan.version,0) then raise exception 'CONFLICT';end if;
   insert into wow_limits.plans(id,name,device_limit,storage_bytes,updated_by) values(pid,label,device_max,byte_max,p_user)
    on conflict(id) do update set name=excluded.name,device_limit=excluded.device_limit,storage_bytes=excluded.storage_bytes,version=wow_limits.plans.version+1,updated_by=p_user
    returning * into plan;
   return jsonb_build_object('plan',wow_limits.plan_json(plan));
 end if;
 wid=(p_data->>'workspaceId')::uuid;
 if p_action='platform.limits.set' then
   perform 1 from public.wow_workspaces where id=wid for no key update;
 else
   perform 1 from public.wow_workspaces where id=wid;
 end if;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into sub from wow_limits.subscriptions where workspace_id=wid;
 if p_action='platform.limits.set' then
   if not (p_data ?& array['planId','expiresAt']) then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'planId')::uuid;expiry=(p_data->>'expiresAt')::timestamptz;
   if expiry is not null and (not isfinite(expiry) or pid is null) then raise exception 'INVALID_LIMITS';end if;
   if pid is not null and not exists(select from wow_limits.plans where id=pid) then raise exception 'PLAN_NOT_FOUND';end if;
   if (sub.plan_id,sub.expires_at) is distinct from (pid,expiry) then
     if expected<>coalesce(sub.version,0) then raise exception 'CONFLICT';end if;
     insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at) values(wid,pid,expiry)
       on conflict(workspace_id) do update set plan_id=excluded.plan_id,expires_at=excluded.expires_at,version=wow_limits.subscriptions.version+1 returning * into sub;
     insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'subscription_updated');
   end if;
 end if;
 select * into plan from wow_limits.plans where id=sub.plan_id;
 return jsonb_build_object('workspaceId',wid,'planId',sub.plan_id,'plan',case when plan.id is not null then wow_limits.plan_json(plan) end,
   'expiresAt',sub.expires_at,'expired',coalesce(sub.expires_at<=now(),false),'version',coalesce(sub.version,0),
   'usedDevices',wow_limits.devices_used(wid),'usedBytes',wow_limits.storage_used(wid));
exception when unique_violation then raise exception 'PLAN_NAME_EXISTS';
 when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then raise exception 'INVALID_LIMITS';
end $$;
revoke all on all functions in schema wow_limits from public,anon,authenticated;
revoke all on function public.wow_platform_limits(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_limits(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/statement-delivery.sql
-- Immutable, consented statement snapshots. Only the server worker can read PDF bytes.

create table if not exists wow_mail.statements(
 id uuid primary key,workspace_id uuid not null references public.wow_workspaces,author uuid not null references public.wow_accounts,
 epoch bigint not null,company_id jsonb not null,channel text not null check(channel in('email','whatsapp')),
 destination text not null,scheduled_at timestamptz not null,zone text not null,created_at timestamptz not null default now(),
 fingerprint text not null,pdf bytea, label text not null,
 status text not null default 'queued' check(status in('queued','sending','accepted','failed','uncertain','cancelled')),
 started_at timestamptz,receipt text
);
alter table wow_mail.statements enable row level security;
revoke all on wow_mail.statements from public,anon,authenticated;
create index if not exists wow_statement_due on wow_mail.statements(scheduled_at) where status='queued';
create index if not exists wow_statement_scope on wow_mail.statements(workspace_id,company_id,created_at desc);
create or replace function wow_limits.storage_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce((select sum(size) from public.wow_media_uploads where workspace_id=wid),0)
      + coalesce((select sum(bytes) from wow_collab.files where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(bytes) from wow_collab.chat_assets where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(size_bytes) from public.wow_gallery_assets where workspace_id=wid and lifecycle<>'removed'),0)
      + coalesce((select sum(octet_length(pdf)) from wow_mail.statements where workspace_id=wid and pdf is not null),0);
$$;
drop trigger if exists wow_plan_admission on wow_mail.statements;
create trigger wow_plan_admission after insert on wow_mail.statements for each row execute function wow_limits.admit();
create or replace function wow_mail.statement_access(ctx jsonb) returns boolean language sql immutable set search_path='' as $$
 select wow_mail.can(ctx,'payments.export') and wow_mail.can(ctx,'invoices.view') and wow_mail.can(ctx,'customers.view')
 and wow_mail.can(ctx,'communications.edit') and wow_mail.can(ctx,'communications.export');
$$;
create or replace function public.wow_statement_service(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid; ctx jsonb;wid uuid;k jsonb=p_data->'companyId'; j wow_mail.statements;
 dest text;channel_name text=p_data->>'channel'; contact jsonb; mark text; snapshot bytea; send_at timestamptz; result jsonb;
begin
 ctx=public.wow_actor(uid,sid,null,true,p_action<>'statement.list');wid=(ctx->>'workspaceId')::uuid;
 if not wow_mail.statement_access(ctx) then raise exception 'ACCESS_DENIED';end if;
 contact=wow_mail.source(ctx,'company',k);
 if p_action='statement.list' then
   select coalesce(jsonb_agg(to_jsonb(s) order by s."scheduledAt" desc),'[]') into result from
    (select id,channel,status,scheduled_at as "scheduledAt",zone from wow_mail.statements where workspace_id=wid and author=uid and company_id=k order by created_at desc limit 50) s;
   return jsonb_build_object('items',result,'contact',contact,'workspaceId',wid);
 end if;
 perform 1 from public.wow_workspaces where id=wid for no key update;
 select * into j from wow_mail.statements where id=(p_data->>'id')::uuid for update;
 if j.id is not null and (j.workspace_id<>wid or j.author<>uid or j.company_id<>k) then raise exception 'ACCESS_DENIED';end if;
 if p_action='statement.cancel' then
   if j.id is null or j.status not in ('queued','cancelled') then raise exception 'CONFLICT';end if;
   update wow_mail.statements set status='cancelled',pdf=null where id=j.id;return jsonb_build_object('status','cancelled');
 end if;
 if p_data->>'expectedWorkspace' is distinct from wid::text then raise exception 'ACCESS_DENIED';end if;
 if p_action<>'statement.schedule' or p_data->'consent' is distinct from 'true'::jsonb or channel_name not in ('email','whatsapp') then raise exception 'INVALID_REQUEST';end if;
 dest=contact->>(case channel_name when 'email' then 'email' else 'phone' end);
 if coalesce(dest,'')='' or dest is distinct from p_data->>'destination' then raise exception 'INVALID_RECIPIENT_CHANGED';end if;
 mark=encode(extensions.digest(convert_to((p_data-array['userId','sessionId'])::text,'UTF8'),'sha256'),'hex');
 if j.id is not null then if mark<>j.fingerprint then raise exception 'CONFLICT';end if;return jsonb_build_object('status',j.status);end if;
 send_at=(p_data->>'scheduledAt')::timestamptz;
 if send_at is null or send_at<=now() or send_at>now()+interval '1 year' or not exists(select from pg_timezone_names where name=p_data->>'zone') then raise exception 'INVALID_SCHEDULE';end if;
 if length(p_data->>'pdf')>2796204 or length(p_data->>'label') not between 1 and 120 then raise exception 'INVALID_STATEMENT';end if;
 snapshot=decode(p_data->>'pdf','base64');if snapshot is null or octet_length(snapshot) not between 12 and 2097152 or substring(snapshot from 1 for 5)<>decode('255044462d','hex') then raise exception 'INVALID_STATEMENT';end if;
 if (select count(*) from wow_mail.statements where workspace_id=wid and status in ('queued','sending'))>=50 or
 (select count(*) from wow_mail.statements where workspace_id=wid and created_at>now()-interval '24 hours')>=100 then raise exception 'RATE_LIMITED';end if;
 insert into wow_mail.statements(id,workspace_id,author,epoch,company_id,channel,destination,scheduled_at,zone,fingerprint,pdf,label)
 values((p_data->>'id')::uuid,wid,uid,(ctx#>>'{account,sessionVersion}')::bigint,k,channel_name,dest,send_at,p_data->>'zone',mark,snapshot,p_data->>'label');
 return jsonb_build_object('status','queued');
end $$;
create or replace function public.wow_statement_worker(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare j wow_mail.statements;ctx jsonb;contact jsonb;
begin
 if p_action='claim' then
   update wow_mail.statements set status='cancelled',pdf=null where status='queued' and scheduled_at<now()-interval '24 hours';
   update wow_mail.statements set status='uncertain',pdf=null where status='sending' and started_at<now()-interval '10 minutes';
   select s.* into j from wow_mail.statements s join public.wow_workspaces w on w.id=s.workspace_id and w.status='active'
    where s.status='queued' and s.scheduled_at<=now() and s.channel in(select jsonb_array_elements_text(p_data->'channels'))
    and not exists(select from wow_ops.settings o where o.workspace_id=w.id and not o.enabled)
    order by s.scheduled_at,s.id for update of s skip locked limit 1;
   if j.id is null then return '{}';end if;
   select jsonb_build_object('workspaceId',j.workspace_id,'account',public.wow_profile(a)) into ctx from public.wow_accounts a
    join auth.users u on u.id=a.id where a.id=j.author and a.workspace_id=j.workspace_id and a.status='active' and a.deleted_at is null
    and a.session_version=j.epoch and (a.expires_at is null or a.expires_at>now()) and u.deleted_at is null and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until<=now());
   if wow_mail.statement_access(ctx) then begin contact=wow_mail.source(ctx,'company',j.company_id);exception when others then contact=null;end;end if;
   if j.destination is distinct from contact->>(case j.channel when 'email' then 'email' else 'phone' end) then
    update wow_mail.statements set pdf=null,status='cancelled' where id=j.id;return '{}';end if;
   update wow_mail.statements set status='sending',started_at=now() where id=j.id;
   return jsonb_build_object('id',j.id,'workspace',j.workspace_id,'channel',j.channel,'destination',j.destination,'label',j.label,'pdf',replace(encode(j.pdf,'base64'),chr(10),''));
 elsif p_action='finish' and p_data->>'status' in('accepted','failed','uncertain') then
   update wow_mail.statements set pdf=null,status=p_data->>'status',receipt=left(p_data->>'receipt',180)
    where id=(p_data->>'id')::uuid and status='sending';return '{}';
 end if;raise exception 'INVALID_ACTION';
end $$;
revoke all on function public.wow_statement_service(text,jsonb),public.wow_statement_worker(text,jsonb),wow_mail.statement_access(jsonb) from public,anon,authenticated;
grant execute on function public.wow_statement_service(text,jsonb),public.wow_statement_worker(text,jsonb) to service_role;
create or replace function public.wow_communications_wake() returns bigint
language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_mail.messages m join public.wow_workspaces w on w.id=m.workspace
  left join wow_ops.settings s on s.workspace_id=w.id where m.archived_at is null and m.status in('queued','sending','retry')
  and coalesce(m.lease_until,m.next_attempt_at)<=now() and w.status='active' and coalesce(s.enabled,true))
  and not exists(select from wow_mail.statements j where j.status='queued' and j.scheduled_at<=now()
    or j.status='sending' and j.started_at<now()-interval '10 minutes') then return null;end if;
 select * into worker from wow_ops.storage_worker();if worker.endpoint is null then return null;end if;
 update public.wow_push_control set mail_last_wake_at=clock_timestamp() where singleton and (mail_last_wake_at is null or mail_last_wake_at<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;



-- Source: modules/order-sms.sql

create table if not exists public.wow_order_sms_jobs(
 id uuid primary key,workspace_id uuid not null references public.wow_workspaces,order_id uuid not null references public.wow_gallery_orders,
 actor_id uuid not null references public.wow_accounts,version bigint not null,recipient_digest bytea not null,sender text not null,language text not null,
 status text not null default 'sending' check(status in ('sending','accepted','failed','uncertain')),
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '1 hour'
);
create index if not exists wow_order_sms_recent on public.wow_order_sms_jobs(workspace_id,created_at);
alter table public.wow_order_sms_jobs enable row level security;
revoke all on public.wow_order_sms_jobs from public,anon,authenticated;
create or replace function public.wow_order_sms(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.wow_order_sms_jobs%rowtype;o public.wow_gallery_orders%rowtype;ctx jsonb;wid uuid;uid uuid;phone text;outcome jsonb;
begin
 if p_action in ('finish','download') then
   select * into j from public.wow_order_sms_jobs where id=(p_data->>'id')::uuid;
   if j.id is null then return null;end if;
   if p_action='finish' then
    update public.wow_order_sms_jobs set status=p_data->>'status' where id=j.id and status='sending' and p_data->>'status' in('accepted','failed','uncertain');return '{}';
   end if;
   if j.expires_at<=now() or j.status='failed' then return null;end if;
   select r.* into o from public.wow_gallery_orders r join public.wow_workspaces w on w.id=r.workspace_id and w.status='active'
    where r.workspace_id=j.workspace_id and r.id=j.order_id and r.version=j.version and r.archived_at is null and r.status<>'cancelled';
   if o.id is null or extensions.digest(wow_customer.contact(o.account_id)->>'phone','sha256') is distinct from j.recipient_digest then return null;end if;
   select jsonb_build_object('number',o.number,'created',o.created_at,'company',w.name,'lines',coalesce((select jsonb_agg(jsonb_build_object(
    'name',l.name,'quantity',l.quantity,'price',case when l.show_base then l.price_minor end,'currency',l.currency) order by l.position)
    from public.wow_gallery_lines l where l.order_id=o.id and not l.hidden and l.show_in_print and l.quantity>0),'[]'::jsonb)) into outcome from public.wow_workspaces w where w.id=j.workspace_id;
   return outcome;
 end if;
 if p_action not in ('preview','reserve') then raise exception 'ACCESS_DENIED';end if;
 uid=(p_data->>'userId')::uuid;
 ctx=public.wow_actor(uid,(p_data->>'sessionId')::uuid,null,p_action='reserve',p_action='reserve');wid=(ctx->>'workspaceId')::uuid;
 if not public.wow_gallery_can(ctx,'orders.edit') or ctx->'account'->>'role'='customer' then raise exception 'ACCESS_DENIED';end if;
 select * into o from public.wow_gallery_orders where id=(p_data->>'orderId')::uuid and workspace_id=wid and archived_at is null and status<>'cancelled';
 if o.id is null then raise exception 'ACCESS_DENIED';end if;
 phone=wow_customer.contact(o.account_id)->>'phone';
 if p_action='preview' then return jsonb_build_object('workspace',wid,'destinationMasked',case when phone is not null then '•••• '||right(phone,4) end,'orderNumber',o.number,'version',o.version);end if;
 if p_data->>'workspace' is distinct from wid::text or p_data->'consent' is distinct from 'true'::jsonb or phone is null or phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'INVALID_RECIPIENT';end if;
 perform pg_advisory_xact_lock(hashtextextended(wid::text,97));
 select * into j from public.wow_order_sms_jobs where id=(p_data->>'id')::uuid;
 if j.id is not null then
  if (j.actor_id,j.workspace_id,j.order_id,j.version,j.sender,j.language) is distinct from (uid,wid,o.id,(p_data->>'version')::bigint,p_data->>'sender',p_data->>'language') then raise exception 'IDEMPOTENCY_MISMATCH';end if;
  return jsonb_build_object('status',case when j.status='sending' then 'uncertain' else j.status end);
 end if;
 if o.version is distinct from (p_data->>'version')::bigint then raise exception 'VERSION_CONFLICT';end if;
 if (select count(*) from public.wow_order_sms_jobs where workspace_id=wid and created_at>now()-interval '1 day')>=100 or
  (select count(*) from public.wow_order_sms_jobs where workspace_id=wid and order_id=o.id and created_at>now()-interval '1 day')>=3 then raise exception 'RATE_LIMITED';end if;
 insert into public.wow_order_sms_jobs(id,workspace_id,order_id,actor_id,version,recipient_digest,sender,language) values((p_data->>'id')::uuid,wid,o.id,uid,o.version,extensions.digest(phone,'sha256'),p_data->>'sender',p_data->>'language');
 return jsonb_build_object('claimed',true,'destination',phone);
end $$;
revoke all on function public.wow_order_sms(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_order_sms(text,jsonb) to service_role;



-- Source: modules/tenant-seats.sql
-- Deploy after tenant-limits.sql. Existing plans retain unlimited seats and
-- unspecified commercial terms. Existing assignments and customer data stay intact.

alter table wow_limits.plans
 add column if not exists user_limit integer check (user_limit between 0 and 1000000),
 add column if not exists price numeric(16,4) check (price >= 0 and price <> 'NaN'::numeric),
 add column if not exists currency text check(currency ~ '^[A-Z]{3}$'),
 add column if not exists duration_days integer check(duration_days between 1 and 36500);
do $$ begin
 if not exists(select from pg_constraint where conrelid='wow_limits.plans'::regclass and conname='wow_plan_price_currency_pair') then
   alter table wow_limits.plans add constraint wow_plan_price_currency_pair check ((price is null)=(currency is null));
 end if;
end $$;

create or replace function wow_limits.plan_json(p wow_limits.plans) returns jsonb language sql immutable strict set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'deviceLimit',p.device_limit,'storageBytes',p.storage_bytes,'version',p.version,
   'userLimit',p.user_limit,'price',trim_scale(p.price)::text,'currency',p.currency,'durationDays',p.duration_days);
$$;
create or replace function wow_limits.users_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select count(*) from public.wow_accounts a where a.workspace_id=wid and a.status='active' and a.deleted_at is null
   and (a.expires_at is null or a.expires_at>now());
$$;

-- Use the same workspace lock as assigning a subscription. AFTER observes
-- the actual INSERT/ON CONFLICT result. Reducing a cap preserves existing seats.
create or replace function wow_limits.admit_user() returns trigger language plpgsql security definer set search_path='' as $$
declare sub wow_limits.subscriptions; cap integer;
begin
 if new.status<>'active' or new.deleted_at is not null or new.expires_at<=now() then return null;end if;
 if tg_op='UPDATE' and old.workspace_id=new.workspace_id and old.status='active'
   and old.deleted_at is null and (old.expires_at is null or old.expires_at>now()) then return null;end if;
 perform 1 from public.wow_workspaces where id=new.workspace_id for no key update;
 select * into sub from wow_limits.subscriptions where workspace_id=new.workspace_id;
 if sub.plan_id is null then return null;end if;
 if sub.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
 select user_limit into strict cap from wow_limits.plans where id=sub.plan_id for share;
 if cap is not null and wow_limits.users_used(new.workspace_id)>cap then raise exception 'USER_LIMIT_REACHED';end if;
 return null;
end $$;
drop trigger if exists wow_plan_user_admission on public.wow_accounts;
create trigger wow_plan_user_admission after insert or update of workspace_id,status,deleted_at,expires_at
 on public.wow_accounts for each row execute function wow_limits.admit_user();
revoke all on function wow_limits.admit_user(),wow_limits.users_used(uuid) from public,anon,authenticated;

create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;pid uuid;label text;device_max integer;byte_max bigint;expiry timestamptz;expected integer;
 seats integer; amount numeric; denomination text; days integer;
 plan wow_limits.plans;sub wow_limits.subscriptions;result jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_LIMITS';end if;
 if p_action='platform.plans.list' then
   select coalesce(jsonb_agg(wow_limits.plan_json(p) order by lower(p.name),p.id),'[]') into result from wow_limits.plans p;
   return jsonb_build_object('plans',result);
 end if;
 if p_action not in ('platform.plans.save','platform.limits.set','platform.limits.get') or p_action is null then raise exception 'INVALID_ACTION';end if;
 if p_action<>'platform.limits.get' then
   if jsonb_typeof(p_data->'version') is distinct from 'number' then raise exception 'INVALID_LIMITS';end if;
   expected=(p_data->>'version')::integer;
   if expected<0 then raise exception 'INVALID_LIMITS';end if;
 end if;
 if p_action='platform.plans.save' then
   if not (p_data ?& array['id','name','deviceLimit','storageBytes']) or jsonb_typeof(p_data->'name')<>'string'
     or jsonb_typeof(p_data->'deviceLimit') not in ('number','null') or jsonb_typeof(p_data->'storageBytes') not in ('number','null') then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'id')::uuid;label=btrim(p_data->>'name');device_max=(p_data->>'deviceLimit')::integer;byte_max=(p_data->>'storageBytes')::bigint;
   if pid is null or length(label) not between 1 and 100 or label~'[[:cntrl:]]' or device_max<0 or byte_max not between 0 and 9007199254740991 then raise exception 'INVALID_LIMITS';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-'||pid::text,0));
   select * into plan from wow_limits.plans where id=pid for update;
   -- Clients from older releases omit these fields. Retain their stored values.
   seats=plan.user_limit;amount=plan.price;denomination=plan.currency;days=plan.duration_days;
   if p_data?'userLimit' then
     if jsonb_typeof(p_data->'userLimit') not in ('number','null') or (p_data->>'userLimit') !~ '^[0-9]{1,7}$' then raise exception 'INVALID_LIMITS';end if;
     seats=(p_data->>'userLimit')::integer;
   end if;
   if p_data?'durationDays' then
     if jsonb_typeof(p_data->'durationDays') not in ('number','null') or (p_data->>'durationDays') !~ '^[0-9]{1,5}$' then raise exception 'INVALID_LIMITS';end if;
     days=(p_data->>'durationDays')::integer;
   end if;
   if p_data?'price' then
     if jsonb_typeof(p_data->'price') not in ('string','null') or (p_data->>'price') !~ '^[0-9]{1,12}([.][0-9]{1,4})?$' then raise exception 'INVALID_LIMITS';end if;
     amount=(p_data->>'price')::numeric;
   end if;
   if p_data?'currency' then
     if jsonb_typeof(p_data->'currency') not in ('string','null') then raise exception 'INVALID_LIMITS';end if;
     denomination=p_data->>'currency';
   end if;
   if seats not between 0 and 1000000 or days not between 1 and 36500 or denomination !~ '^[A-Z]{3}$'
      or (amount is null)<>(denomination is null) then raise exception 'INVALID_LIMITS';end if;
   if plan.id is not null and (plan.name,plan.device_limit,plan.storage_bytes,plan.user_limit,plan.price,plan.currency,plan.duration_days)
      is not distinct from (label,device_max,byte_max,seats,amount,denomination,days)
      and expected in (plan.version,plan.version-1) then return jsonb_build_object('plan',wow_limits.plan_json(plan));end if;
   if expected<>coalesce(plan.version,0) then raise exception 'CONFLICT';end if;
   insert into wow_limits.plans(id,name,device_limit,storage_bytes,user_limit,price,currency,duration_days,updated_by) values(pid,label,device_max,byte_max,seats,amount,denomination,days,p_user)
    on conflict(id) do update set name=excluded.name,device_limit=excluded.device_limit,storage_bytes=excluded.storage_bytes,
      user_limit=excluded.user_limit,price=excluded.price,currency=excluded.currency,duration_days=excluded.duration_days,version=wow_limits.plans.version+1,updated_by=p_user
    returning * into plan;
   return jsonb_build_object('plan',wow_limits.plan_json(plan));
 end if;
 wid=(p_data->>'workspaceId')::uuid;
 if p_action='platform.limits.set' then
   perform 1 from public.wow_workspaces where id=wid for no key update;
 else
   perform 1 from public.wow_workspaces where id=wid;
 end if;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into sub from wow_limits.subscriptions where workspace_id=wid;
 if p_action='platform.limits.set' then
   if not (p_data ?& array['planId','expiresAt']) then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'planId')::uuid;expiry=(p_data->>'expiresAt')::timestamptz;
   if expiry is not null and (not isfinite(expiry) or pid is null) then raise exception 'INVALID_LIMITS';end if;
   if pid is not null and not exists(select from wow_limits.plans where id=pid) then raise exception 'PLAN_NOT_FOUND';end if;
   if (sub.plan_id,sub.expires_at) is distinct from (pid,expiry) then
     if expected<>coalesce(sub.version,0) then raise exception 'CONFLICT';end if;
     insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at) values(wid,pid,expiry)
       on conflict(workspace_id) do update set plan_id=excluded.plan_id,expires_at=excluded.expires_at,version=wow_limits.subscriptions.version+1 returning * into sub;
     insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'subscription_updated');
   end if;
 end if;
 select * into plan from wow_limits.plans where id=sub.plan_id;
 return jsonb_build_object('workspaceId',wid,'planId',sub.plan_id,'plan',case when plan.id is not null then wow_limits.plan_json(plan) end,
   'expiresAt',sub.expires_at,'expired',coalesce(sub.expires_at<=now(),false),'version',coalesce(sub.version,0),
   'usedUsers',wow_limits.users_used(wid),'usedDevices',wow_limits.devices_used(wid),'usedBytes',wow_limits.storage_used(wid));
exception when unique_violation then raise exception 'PLAN_NAME_EXISTS';
 when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then raise exception 'INVALID_LIMITS';
end $$;
revoke all on all functions in schema wow_limits from public,anon,authenticated;
revoke all on function public.wow_platform_limits(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_limits(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/platform-support.sql
-- Private conversation between one signed-in company member and the verified
-- platform founder. Recipient and workspace are always determined on the server.

create schema if not exists wow_support;
revoke all on schema wow_support from public,anon,authenticated;
create table if not exists wow_support.cases (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.wow_workspaces(id),
 author uuid not null references public.wow_accounts(id),request_id uuid not null,
 photo bytea check(octet_length(photo) between 4 and 196608), created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),latest_tenant integer not null default 1,latest_founder integer not null default 0,
 unique(author,request_id)
);
create index if not exists support_author_cases on wow_support.cases(workspace_id,author,created_at desc,id desc);
create index if not exists support_all_cases on wow_support.cases(created_at desc,id desc);
create table if not exists wow_support.messages (
 id uuid primary key default gen_random_uuid(),case_id uuid not null references wow_support.cases(id),
 sender uuid not null references auth.users(id),request_id uuid not null,seq integer not null,
 from_founder boolean not null,text text not null check(length(text) between 1 and 3000),
 created_at timestamptz not null default clock_timestamp(),unique(case_id,seq),unique(case_id,sender,from_founder,request_id)
);
create table if not exists wow_support.receipts (
 case_id uuid not null references wow_support.cases(id),reader uuid not null references auth.users(id),
 founder_view boolean not null,seen integer not null,primary key(case_id,reader,founder_view)
);
alter table wow_support.cases enable row level security;
alter table wow_support.messages enable row level security;
alter table wow_support.receipts enable row level security;
revoke all on all tables in schema wow_support from public,anon,authenticated;

create or replace function wow_limits.storage_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce((select sum(size) from public.wow_media_uploads where workspace_id=wid),0)
      + coalesce((select sum(bytes) from wow_collab.files where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(bytes) from wow_collab.chat_assets where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(size_bytes) from public.wow_gallery_assets where workspace_id=wid and lifecycle<>'removed'),0)
      + coalesce((select sum(octet_length(pdf)) from wow_mail.statements where workspace_id=wid and pdf is not null),0)
      + coalesce((select sum(octet_length(photo)) from wow_support.cases where workspace_id=wid and photo is not null),0);
$$;
drop trigger if exists wow_support_photo_quota on wow_support.cases;
create trigger wow_support_photo_quota after insert on wow_support.cases for each row when(new.photo is not null) execute function wow_limits.admit();

create or replace function wow_support.summary(c wow_support.cases,uid uuid,founder boolean) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',c.id,'companyName',w.name,'authorName',a.name,'text',left(m.text,250),
   'createdAt',c.created_at,'updatedAt',c.updated_at,'hasPhoto',c.photo is not null,
   'unread',(case when founder then c.latest_tenant else c.latest_founder end)>coalesce(r.seen,0))
 from public.wow_workspaces w join public.wow_accounts a on a.id=c.author join wow_support.messages m on m.case_id=c.id and m.seq=1
 left join wow_support.receipts r on r.case_id=c.id and r.reader=uid and r.founder_view=founder where w.id=c.workspace_id;
$$;
create or replace function public.wow_support_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare founder boolean;wid uuid;cid uuid;req uuid;cursor_id uuid;cursor_time timestamptz;cursor_seq integer;
 c wow_support.cases; prior wow_support.messages; body text; img bytea;items jsonb;remaining uuid;unread integer;new_seq integer;
begin
 if p_action is null or p_action not in ('support.list','support.create','support.open','support.reply','platform.support.list','platform.support.open','platform.support.reply') then raise exception 'INVALID_ACTION';end if;
 founder=starts_with(p_action,'platform.');
 if founder then perform public.wow_platform_require(p_user,p_session);
 else wid=(public.wow_actor(p_user,p_session,null,false,p_action='support.create')->>'workspaceId')::uuid;end if;


 if p_action in ('support.list','platform.support.list') then
   cursor_id=(p_data->>'cursor')::uuid;
   if cursor_id is not null then
     select created_at into cursor_time from wow_support.cases where id=cursor_id and (founder or (workspace_id=wid and author=p_user));
     if not found then raise exception 'INVALID_CURSOR';end if;
   end if;
   select coalesce(jsonb_agg(wow_support.summary(t,p_user,founder) order by t.created_at desc,t.id desc),'[]') into items
   from (select s.* from wow_support.cases s where (founder or (s.workspace_id=wid and s.author=p_user))
     and (cursor_id is null or (s.created_at,s.id)<(cursor_time,cursor_id)) order by s.created_at desc,s.id desc limit 31) t;
   if jsonb_array_length(items)>30 then remaining=(items->29->>'id')::uuid;items=items-30;end if;
   select count(*) into unread from wow_support.cases s left join wow_support.receipts r
     on r.case_id=s.id and r.reader=p_user and r.founder_view=founder
   where (founder or (s.workspace_id=wid and s.author=p_user)) and (case when founder then s.latest_tenant else s.latest_founder end)>coalesce(r.seen,0);
   return jsonb_build_object('cases',items,'nextCursor',remaining,'unreadCases',unread);
 end if;
 if p_action in ('support.create','support.reply','platform.support.reply') then
   req=(p_data->>'requestId')::uuid;body=btrim(p_data->>'text');
   if req is null or jsonb_typeof(p_data->'text') is distinct from 'string' or length(body) not between 1 and 3000 then raise exception 'INVALID_MESSAGE';end if;
 end if;
 if p_action='support.create' then
   if p_data->'photo' is not null and p_data->'photo'<>'null'::jsonb then
     if p_data#>>'{photo,mime}' is distinct from 'image/jpeg' or coalesce(length(p_data#>>'{photo,base64}'),0) not between 4 and 262144 then raise exception 'INVALID_PHOTO';end if;
     begin img=decode(p_data#>>'{photo,base64}','base64');exception when others then raise exception 'INVALID_PHOTO';end;
     if octet_length(img) not between 4 and 196608 or substring(img from 1 for 3)<>decode('ffd8ff','hex')
       or substring(img from octet_length(img)-1)<>decode('ffd9','hex') then raise exception 'INVALID_PHOTO';end if;
   end if;
   select * into c from wow_support.cases where author=p_user and request_id=req;
   if found then
     if c.workspace_id<>wid or c.photo is distinct from img or (select text from wow_support.messages where case_id=c.id and seq=1) is distinct from body then raise exception 'IDEMPOTENCY_MISMATCH';end if;
     return jsonb_build_object('caseId',c.id);
   end if;
   if (select count(*) from wow_support.cases where author=p_user and created_at>now()-interval '1 hour')>=20 then raise exception 'RATE_LIMITED';end if;
   insert into wow_support.cases(workspace_id,author,request_id,photo) values(wid,p_user,req,img) returning * into c;
   insert into wow_support.messages(case_id,sender,request_id,seq,from_founder,text) values(c.id,p_user,req,1,false,body);
   return jsonb_build_object('caseId',c.id);
 end if;
 cid=(p_data->>'caseId')::uuid;
 select * into c from wow_support.cases where id=cid and (founder or (workspace_id=wid and author=p_user)) for update;
 if not found then raise exception 'ACCESS_DENIED';end if;
 if p_action in ('support.open','platform.support.open') then
   cursor_id=(p_data->>'cursor')::uuid;
   if cursor_id is not null then
     select seq into cursor_seq from wow_support.messages where case_id=cid and id=cursor_id;
     if not found then raise exception 'INVALID_CURSOR';end if;
   end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'text',m.text,'fromFounder',m.from_founder,'createdAt',m.created_at) order by m.seq),'[]') into items
    from (select * from wow_support.messages where case_id=cid and (cursor_seq is null or seq<cursor_seq) order by seq desc limit 101) m;
   if jsonb_array_length(items)>100 then items=items-0;remaining=(items->0->>'id')::uuid;end if;
   if cursor_id is null then
     insert into wow_support.receipts values(cid,p_user,founder,greatest(c.latest_tenant,c.latest_founder))
       on conflict(case_id,reader,founder_view) do update set seen=greatest(wow_support.receipts.seen,excluded.seen);
   end if;
   return jsonb_build_object('case',wow_support.summary(c,p_user,founder)||jsonb_build_object('photo',case when c.photo is not null then
     jsonb_build_object('mime','image/jpeg','base64',replace(encode(c.photo,'base64'),chr(10),'')) end),'messages',items,'nextCursor',remaining);
 end if;
 select * into prior from wow_support.messages where case_id=cid and sender=p_user and from_founder=founder and request_id=req;
 if found then
   if prior.text<>body then raise exception 'IDEMPOTENCY_MISMATCH';end if;
   return jsonb_build_object('caseId',cid);
 end if;
 if (select count(*) from wow_support.messages where case_id=cid and sender=p_user and created_at>now()-interval '1 minute')>=15 then raise exception 'RATE_LIMITED';end if;
 new_seq=greatest(c.latest_tenant,c.latest_founder)+1;
 insert into wow_support.messages(case_id,sender,request_id,seq,from_founder,text) values(cid,p_user,req,new_seq,founder,body);
 update wow_support.cases set updated_at=clock_timestamp(),latest_tenant=case when not founder then new_seq else latest_tenant end,
    latest_founder=case when founder then new_seq else latest_founder end where id=cid;
 return jsonb_build_object('caseId',cid);
exception when invalid_text_representation then raise exception 'INVALID_REQUEST';
end $$;
revoke all on all functions in schema wow_support from public,anon,authenticated;
revoke all on function public.wow_support_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_support_service(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/platform-support-push.sql
-- Deploy after platform-support and voice-call-push. Recipient bindings stay
-- in their OWN workspace. No message, photo, company name or case identifier
-- is sent to a lock screen. Authorization and unread state are checked again
-- by the existing encrypted Web Push worker immediately before delivery.

alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind='call')
      or (record_store='support' and kind in ('support.ticket','support.reply'))))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind='call' then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',c.ring_until)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient and p.status='invited'
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and c.status='ringing'
      and c.ring_until>now() and c.expires_at>now() and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;

create or replace function wow_support.enqueue_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare rec record; eid uuid; category text;
begin
 category=case when new.from_founder then 'support.reply' else 'support.ticket' end;
 for rec in
   select distinct d.workspace_id,d.account_id from public.wow_push_active_devices d
   join wow_support.cases c on c.id=new.case_id
   where d.account_id<>new.sender and d.bound_at<=new.created_at and
     ((new.from_founder and d.account_id=c.author and d.workspace_id=c.workspace_id)
      or (not new.from_founder and exists(select from public.wow_platform_owners o where o.user_id=d.account_id and o.active)))
 loop
   insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
     values(rec.workspace_id,rec.account_id,'support',jsonb_build_object('id',new.id,'recipient',rec.account_id),0,category,'created','{}',new.created_at)
     on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into eid;
   if eid is not null then
     insert into public.wow_push_jobs(event_id,subscription_id) select eid,d.id from public.wow_push_active_devices d
       where d.account_id=rec.account_id and d.workspace_id=rec.workspace_id and d.bound_at<=new.created_at
       on conflict(event_id,subscription_id) do nothing;
   end if;
 end loop;
 return null;
end $$;
revoke all on function wow_support.enqueue_notice() from public,anon,authenticated;
drop trigger if exists wow_support_push on wow_support.messages;
create trigger wow_support_push after insert on wow_support.messages for each row execute function wow_support.enqueue_notice();



-- Source: modules/platform-relay.sql

create table if not exists public.wow_platform_relay_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table public.wow_platform_relay_settings enable row level security;
revoke all on public.wow_platform_relay_settings from public,anon,authenticated;
insert into public.wow_platform_relay_settings(singleton) values(true) on conflict do nothing;

create or replace function public.wow_relay_enabled() returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from public.wow_platform_relay_settings where singleton),false)
$$;
create or replace function public.wow_platform_relay(p_user uuid,p_session uuid,p_enabled boolean,p_accept_pricing boolean)
 returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_enabled is not null then
   if p_enabled and p_accept_pricing is distinct from true then raise exception 'INVALID_REQUEST'; end if;
   update public.wow_platform_relay_settings set enabled=p_enabled,updated_at=now(),updated_by=p_user where singleton;
 end if;
 return public.wow_relay_enabled();
end $$;
revoke all on function public.wow_relay_enabled(),public.wow_platform_relay(uuid,uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function public.wow_relay_enabled(),public.wow_platform_relay(uuid,uuid,boolean,boolean) to service_role;



-- Source: modules/group-call-push.sql
-- A group can be active while another invited recipient is still ringing.

create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind='call' then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',c.ring_until)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient and p.status='invited'
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and c.status in ('ringing','active')
      and c.ring_until>now() and c.expires_at>now() and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;



-- Source: modules/account-installations.sql
-- First verified application login binds the company's account to an installation.
-- No existing device, user or session is modified by applying this migration.

create table if not exists public.wow_account_installations (
  account_id uuid primary key references public.wow_accounts(id) on delete cascade,
  digest text not null check (digest ~ '^[0-9a-f]{64}$'),
  bound_at timestamptz not null default now(),
  blocked boolean not null default false
);
alter table public.wow_account_installations enable row level security;
revoke all on public.wow_account_installations from public,anon,authenticated;

create or replace function public.wow_device_session(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 a public.wow_accounts; binding public.wow_account_installations; proof text:=p_data->>'installationHash'; result jsonb;
begin
 if p_action not in ('session.open','session.snapshot') then raise exception 'ACCESS_DENIED';end if;
 -- Both the provider session and application account are verified before a binding is committed.
 select * into a from public.wow_accounts where id=uid;
 if a.id is null then raise exception 'ACCOUNT_UNAVAILABLE';end if;
 perform 1 from public.wow_workspaces where id=a.workspace_id for share;
 select * into a from public.wow_accounts where id=uid for update;
 if p_data->>'activationWorkspace' is not null and (a.role<>'owner' or a.workspace_id::text<>p_data->>'activationWorkspace') then raise exception 'ACCESS_DENIED';end if;
 if exists(select from public.wow_platform_owners where user_id=uid and active) then return public.wow_service(p_action,p_data);end if;
 if p_data->'founderOnly'='true'::jsonb then raise exception 'ACCESS_DENIED';end if;
 select * into binding from public.wow_account_installations where account_id=uid;
 if binding.blocked then raise exception 'DEVICE_BLOCKED';end if;
 if binding.account_id is not null and proof is distinct from binding.digest then raise exception 'DEVICE_ALREADY_BOUND';end if;
 if p_action='session.open' and (proof is null or proof !~ '^[0-9a-f]{64}$') then raise exception 'DEVICE_PROOF_REQUIRED';end if;
 result=public.wow_service(p_action,p_data);
 if p_action='session.open' and binding.account_id is null then
   insert into public.wow_account_installations(account_id,digest) values(uid,proof);
   update public.wow_sessions set closed_at=now() where account_id=uid and session_id<>sid and closed_at is null;
   update public.wow_push_subscriptions set active=false,updated_at=now() where account_id=uid and session_id<>sid and active;
 end if;
 return result;
end $$;

create or replace function public.wow_manage_devices(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor jsonb; founder boolean; wid uuid; target uuid:=(p_data->>'accountId')::uuid; a public.wow_accounts;
 entry public.wow_account_installations; rows jsonb; n integer; page_offset integer:=greatest(0,coalesce((p_data->>'offset')::int,0)); op text;
begin
 actor=public.wow_actor(p_user,p_session,null,false,false);
 founder=p_action like 'company.%';
 if founder then perform public.wow_platform_require(p_user,p_session);wid=(p_data->>'workspaceId')::uuid;
 else
   if actor->'account'->>'role'<>'owner' then raise exception 'ACCESS_DENIED';end if;
   wid=(actor->>'workspaceId')::uuid;
 end if;
 op=split_part(p_action,'.',2);
 if op='devices' then
   with visible as (select acct.id "accountId",acct.username,acct.name,acct.role,b.bound_at "boundAt",b.blocked
      from public.wow_account_installations b join public.wow_accounts acct on acct.id=b.account_id
      where acct.workspace_id=wid and (target is null or acct.id=target)
      and not exists(select from public.wow_platform_owners f where f.user_id=acct.id and f.active)),
     page as (select * from visible order by "boundAt" desc,"accountId" limit 30 offset page_offset)
   select coalesce((select jsonb_agg(to_jsonb(p) order by p."boundAt" desc,p."accountId") from page p),'[]'::jsonb),(select count(*) from visible) into rows,n;
   return jsonb_build_object('devices',rows,'total',n);
 end if;
 if op not in ('releaseDevice','deviceStatus') or p_data->'confirmed' is distinct from 'true'::jsonb or target is null or target=p_user then raise exception 'ACCESS_DENIED';end if;
 select * into a from public.wow_accounts where id=target and workspace_id=wid for update;
 if a.id is null or (not founder and a.role='owner') or exists(select from public.wow_platform_owners f where f.user_id=target and f.active)
 then raise exception 'ACCESS_DENIED';end if;
 select * into entry from public.wow_account_installations where account_id=target;
 if entry.account_id is null then raise exception 'DEVICE_NOT_BOUND';end if;
 if p_data->>'expectedBoundAt' is not null and (p_data->>'expectedBoundAt')::timestamptz is distinct from entry.bound_at then raise exception 'CONFLICT';end if;
 if op='releaseDevice' then
   if entry.blocked then raise exception 'DEVICE_BLOCKED';end if;
   delete from public.wow_account_installations where account_id=target;
 else
   if jsonb_typeof(p_data->'blocked') is distinct from 'boolean' then raise exception 'INVALID_REQUEST';end if;
   if entry.blocked=(p_data->>'blocked')::boolean then return jsonb_build_object('blocked',entry.blocked);end if;
   update public.wow_account_installations set blocked=(p_data->>'blocked')::boolean where account_id=target;
 end if;
 update public.wow_accounts set session_version=session_version+1,updated_at=now() where id=target;
 update public.wow_sessions set closed_at=now() where account_id=target and closed_at is null;
 update public.wow_push_subscriptions set active=false,updated_at=now() where account_id=target and active;
 insert into public.wow_audit(workspace_id,actor_id,target_id,action) values(wid,p_user,target::text,
    case when op='releaseDevice' then 'device.released' when (p_data->>'blocked')::boolean then 'device.blocked' else 'device.unblocked' end);
 if founder then insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,op);end if;
 return case when op='releaseDevice' then jsonb_build_object('released',true) else jsonb_build_object('blocked',(p_data->>'blocked')::boolean) end;
end $$;
revoke all on function public.wow_device_session(text,jsonb),public.wow_manage_devices(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_device_session(text,jsonb),public.wow_manage_devices(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/missed-call-push.sql

alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind in ('call','call.missed'))
      or (record_store='support' and kind in ('support.ticket','support.reply'))))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind in ('call','call.missed') then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',case when p_kind='call' then c.ring_until else c.created_at+interval '24 hours' end)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id<>c.caller_id
      and ((p_kind='call' and c.status in ('ringing','active') and p.status='invited' and c.ring_until>now() and c.expires_at>now())
        or (p_kind='call.missed' and c.ring_until<=now() and c.created_at>now()-interval '24 hours'
          and c.status<>'declined' and p.joined_at is null and p.status in ('invited','left')))
      and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;


-- Schedule the check at the end of the invite window. No phone needs to stay
-- awake. Both prepare and recheck consult current membership and participation.
create or replace function wow_voice.queue_missed_call() returns trigger
language plpgsql security definer set search_path='' as $$
declare c wow_voice.calls; notice_id uuid;
begin
 if new.status<>'invited' then return new;end if;
 select * into c from wow_voice.calls where id=new.call_id;
 if c.id is null or c.status<>'ringing' or new.account_id=c.caller_id then return new;end if;
 if not exists(select from public.wow_push_active_devices d where d.workspace_id=c.workspace_id
   and d.account_id=new.account_id and d.bound_at<=c.created_at) then return new;end if;
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
 values(c.workspace_id,new.account_id,'voice',jsonb_build_object('id',c.id,'recipient',new.account_id),0,'call.missed','created','{}',c.created_at)
 on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into notice_id;
 if notice_id is not null then
   insert into public.wow_push_jobs(event_id,subscription_id,next_attempt_at)
   select notice_id,d.id,c.ring_until from public.wow_push_active_devices d where d.workspace_id=c.workspace_id
     and d.account_id=new.account_id and d.bound_at<=c.created_at on conflict(event_id,subscription_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function wow_voice.queue_missed_call() from public,anon,authenticated;
drop trigger if exists wow_voice_missed_push on wow_voice.participants;
create trigger wow_voice_missed_push after insert on wow_voice.participants for each row execute function wow_voice.queue_missed_call();



-- Source: modules/company-directory-index.sql
-- Support the founder directory's stable newest-first pagination.
create index if not exists wow_workspaces_directory_idx
  on public.wow_workspaces (created_at desc, id);

-- Compare Unicode compatibility forms, case and whitespace without changing display names.
-- Map Turkish capital dotted I before lowercasing so İNEGÖL and inegöl match.
create unique index if not exists wow_workspaces_company_name_key
  on public.wow_workspaces ((lower(btrim(regexp_replace(translate(normalize(name, NFKC), 'İ', 'I'), '[[:space:]]+', ' ', 'g')))));


-- Source: modules/platform-brand.sql

-- Reads or updates only the existing settings/main logo. This is the same record synced by the company app.
create or replace function public.wow_platform_brand(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid:=(p_data->>'workspaceId')::uuid; current_row public.wow_records; media public.wow_records; upload public.wow_media_uploads;
 value text; item jsonb:=p_data->'record'; payload jsonb; logo_key text; rev bigint; changed bigint; previous_key text;
begin
 perform public.wow_platform_require(p_user,p_session);
 perform public.wow_actor(p_user,p_session,null,false,false);
 if p_action='read' then perform 1 from public.wow_workspaces where id=wid;
 else perform 1 from public.wow_workspaces where id=wid for update;end if;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into current_row from public.wow_records where workspace_id=wid and store='settings' and record_id='"main"'::jsonb;
 rev=coalesce(current_row.revision,0);value=current_row.payload->>'logo';
 if p_action='read' then
   if current_row.deleted_at is not null then return jsonb_build_object('revision',rev);end if;
   if left(value,8)='wfmedia:' then
     select * into media from public.wow_records where workspace_id=wid and store='media' and record_id=to_jsonb(substr(value,9)) and deleted_at is null;
     if media.payload->>'storagePath' ~ ('^'||wid::text||'/[a-f0-9]{64}/[a-f0-9]{64}\.(png|jpg|jpeg|webp|gif|avif)$') and
       media.payload->>'contentType' in ('image/png','image/jpeg','image/webp','image/gif','image/avif') then
       return jsonb_build_object('revision',rev,'storagePath',media.payload->>'storagePath');
     end if;
   elsif length(value)<=1400000 and value ~ '^data:image/(png|jpeg|webp|avif|gif);base64,[A-Za-z0-9+/]+=*$' then return jsonb_build_object('revision',rev,'image',value);
   elsif value in ('assets/wow-furniture-logo.png','./assets/wow-furniture-logo.png','assets/wow-furniture-logo.svg','./assets/wow-furniture-logo.svg') then return jsonb_build_object('revision',rev,'builtin',true);
   end if;
   return jsonb_build_object('revision',rev);
 end if;
 if p_action not in ('stage','commit') then raise exception 'UNKNOWN_ACTION';end if;
 logo_key=item->>'id';
 if logo_key is null or logo_key !~ '^brand-[a-f0-9]{64}$' or item->>'storagePath' is null or item->>'storagePath' !~ ('^'||wid::text||'/[a-f0-9]{64}/[a-f0-9]{64}\.png$')
   or (item->>'size')::bigint not between 1 and 196608 or current_row.deleted_at is not null then raise exception 'INVALID_MEDIA';end if;
 if value='wfmedia:'||logo_key then return jsonb_build_object('revision',rev,'unchanged',true);end if;
 if rev is distinct from (p_data->>'revision')::bigint then raise exception 'CONFLICT';end if;
 if p_action='stage' then
   insert into public.wow_media_uploads(workspace_id,account_id,record_id,storage_path,content_type,size)
     values(wid,p_user,to_jsonb(logo_key),item->>'storagePath','image/png',(item->>'size')::bigint) on conflict(storage_path) do nothing;
   return jsonb_build_object('staged',true);
 end if;
 update public.wow_media_uploads set ready=true,updated_at=now() where workspace_id=wid and record_id=to_jsonb(logo_key)
  and storage_path=item->>'storagePath' and content_type='image/png' and size=(item->>'size')::bigint returning * into upload;
 if not found then raise exception 'INVALID_MEDIA';end if;
 payload=jsonb_build_object('id',logo_key,'kind','image','contentType','image/png','size',upload.size,'storagePath',upload.storage_path,'updatedAt',upload.created_at);
 insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values(wid,'media',to_jsonb(logo_key),payload,1,p_user)
 on conflict(workspace_id,store,record_id) do update set payload=excluded.payload,deleted_at=null,revision=wow_records.revision+1,updated_at=now(),updated_by=p_user,change_id=nextval('public.wow_change_sequence');
 payload=jsonb_set(coalesce(current_row.payload,'{"id":"main"}'::jsonb),'{logo}',to_jsonb('wfmedia:'||logo_key));
 changed=nextval('public.wow_change_sequence');
 insert into public.wow_records(workspace_id,store,record_id,payload,revision,change_id,updated_by) values(wid,'settings','"main"'::jsonb,payload,rev+1,changed,p_user)
 on conflict(workspace_id,store,record_id) do update set payload=excluded.payload,revision=excluded.revision,change_id=excluded.change_id,updated_by=p_user,updated_at=now();
 if left(value,8)='wfmedia:' and not jsonb_path_exists(payload,'$.** ? (@ == $ref)',jsonb_build_object('ref',value)) then
   previous_key=substr(value,9);delete from public.wow_media_links where workspace_id=wid and store='settings' and record_id='"main"'::jsonb and media_key=previous_key;
 end if;
 insert into public.wow_media_links(workspace_id,media_key,store,record_id) values(wid,logo_key,'settings','"main"'::jsonb) on conflict do nothing;
 update public.wow_workspaces set data_revision=changed where id=wid;
 insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'company.logo');
 return jsonb_build_object('revision',rev+1);
end $$;
revoke all on function public.wow_platform_brand(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_brand(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/platform-plan-entitlements.sql
-- WOW paid entitlements: limits are enforced only after explicit subscription assignment.

alter table wow_limits.plans
 add column if not exists voice_minutes integer check(voice_minutes between 0 and 100000),
 add column if not exists video_minutes integer check(video_minutes between 0 and 100000);
alter table wow_limits.subscriptions
 add column if not exists extra_devices integer not null default 0 check(extra_devices between 0 and 100),
 add column if not exists double_bundle boolean not null default false;
-- Founder remains able to edit every base quota.
create or replace function wow_limits.plan_json(p wow_limits.plans) returns jsonb language sql immutable strict set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'deviceLimit',p.device_limit,'storageBytes',p.storage_bytes,
 'version',p.version,'userLimit',p.user_limit,'price',trim_scale(p.price)::text,'currency',p.currency,
 'durationDays',p.duration_days,'voiceMinutes',p.voice_minutes,'videoMinutes',p.video_minutes);
$$;
-- Count linked staff phones from verified installation bindings, excluding the owner.
-- Push subscriptions alone are not a trustworthy tally of installed phones.
create or replace function wow_limits.devices_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select greatest(count(*) - case when coalesce(bool_or(a.role='owner'),false) then 1 else 0 end,0)
 from public.wow_account_installations i join public.wow_accounts a on a.id=i.account_id
 where a.workspace_id=wid and a.deleted_at is null;
$$;
-- Only media-connected durations count; unanswered calls consume no time.
-- This is the current UTC month and uses the last server-authorized expiry.
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
 with period as (select date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC' as start_at)
 select coalesce(sum(greatest(0,extract(epoch from
  least(coalesce(c.ended_at,least(c.expires_at,at_time)),at_time)-
  greatest(c.started_at,period.start_at)))),0)::numeric
 from wow_voice.calls c cross join period
 where c.workspace_id=wid and c.kind=media_kind and c.started_at is not null
  and c.started_at<at_time and coalesce(c.ended_at,c.expires_at)>period.start_at
  and (omitted is null or c.id<>omitted);
$$;
create or replace function wow_limits.minutes_used(wid uuid,media_kind text) returns numeric language sql stable set search_path='' as $$
 select round(wow_limits.seconds_used(wid,media_kind)/60.0,2);
$$;
-- A transaction-scoped advisory lock serializes simultaneous employee activations.
create or replace function wow_limits.admit_installation() returns trigger language plpgsql security definer set search_path='' as $$
declare wid uuid;role_name text;sub wow_limits.subscriptions;cap integer;
begin
 select a.workspace_id,a.role into wid,role_name from public.wow_accounts a where a.id=new.account_id;
 if wid is null or role_name='owner' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('wow-plan-phone:'||wid::text,0));
 select * into sub from wow_limits.subscriptions where workspace_id=wid;
 if sub.plan_id is null then return null;end if;
 if sub.expires_at<=now() then raise exception using message='SUBSCRIPTION_EXPIRED',errcode='P0001';end if;
 select device_limit into cap from wow_limits.plans where id=sub.plan_id;
 if cap is not null and wow_limits.devices_used(wid)>cap+sub.extra_devices then
  raise exception using message='DEVICE_LIMIT_REACHED',errcode='P0001';end if;
 return null;
end $$;
drop trigger if exists wow_plan_installation_admission on public.wow_account_installations;
create trigger wow_plan_installation_admission after insert on public.wow_account_installations
for each row execute function wow_limits.admit_installation();
-- Call records are from authenticated WebRTC signaling; stop issuing heartbeats at quota.
create or replace function wow_limits.admit_call() returns trigger language plpgsql security definer set search_path='' as $$
declare sub wow_limits.subscriptions;cap_minutes integer;cap_seconds numeric;used_other numeric;elapsed numeric;remaining numeric;msg text;
begin
 select * into sub from wow_limits.subscriptions where workspace_id=new.workspace_id;
 if sub.plan_id is null then return new;end if;
 select case when new.kind='audio' then voice_minutes else video_minutes end into cap_minutes
  from wow_limits.plans where id=sub.plan_id;
 if cap_minutes is null then return new;end if;
 cap_seconds=cap_minutes*(case when sub.double_bundle then 2 else 1 end)*60;
 msg=case when new.kind='audio' then 'VOICE_MINUTES_EXHAUSTED' else 'VIDEO_MINUTES_EXHAUSTED' end;
 perform pg_advisory_xact_lock(hashtextextended('wow-plan-call:'||new.workspace_id::text,0));
 if tg_op='INSERT' then
   if wow_limits.seconds_used(new.workspace_id,new.kind)>=cap_seconds then
     raise exception using message=msg,errcode='P0001';end if;
 elsif new.status='active' and new.started_at is not null then
   used_other=wow_limits.seconds_used(new.workspace_id,new.kind,now(),new.id);
   elapsed=greatest(0,extract(epoch from now()-greatest(new.started_at,
     date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')));
   remaining=cap_seconds-used_other-elapsed;
   if remaining<=0 then
     new.status='completed';new.ended_at=now();new.expires_at=now();
   else
     new.expires_at=least(new.expires_at,now()+make_interval(secs=>greatest(1,floor(remaining)::integer)));
   end if;
 end if;
 return new;
end $$;
drop trigger if exists wow_voice_plan_admission on wow_voice.calls;
create trigger wow_voice_plan_admission before insert or update of status,started_at,expires_at on wow_voice.calls
for each row execute function wow_limits.admit_call();
-- Only the three approved starter packages; no company is auto-enrolled.
update wow_limits.plans as plan
set device_limit=tier.phones, storage_bytes=tier.bytes, voice_minutes=tier.voice, video_minutes=tier.video, version=plan.version+1
from (values
 ('a0e8f0db-7cf8-4d2a-a230-10f4ddc44a01'::uuid,2,4000000000::bigint,500,250),
 ('a0e8f0db-7cf8-4d2a-a230-10f4ddc44a02'::uuid,3,16000000000::bigint,500,250),
 ('a0e8f0db-7cf8-4d2a-a230-10f4ddc44a03'::uuid,6,32000000000::bigint,1000,500)
) as tier(id,phones,bytes,voice,video)
where plan.id=tier.id and (plan.device_limit,plan.storage_bytes,plan.voice_minutes,plan.video_minutes)
 is distinct from (tier.phones,tier.bytes,tier.voice,tier.video);
revoke all on function wow_limits.plan_json(wow_limits.plans),wow_limits.devices_used(uuid),
 wow_limits.seconds_used(uuid,text,timestamptz,uuid),wow_limits.minutes_used(uuid,text),
 wow_limits.admit_installation(),wow_limits.admit_call() from public,anon,authenticated;

create or replace function wow_limits.admit() returns trigger language plpgsql security definer set search_path='' as $$
declare subscription wow_limits.subscriptions; plan wow_limits.plans;
begin
 if tg_table_name='wow_push_subscriptions' then
   if not new.active then return null;end if;
   if tg_op='UPDATE' and old.active and (old.workspace_id,old.account_id,old.device_id)=(new.workspace_id,new.account_id,new.device_id) then return null;end if;
 end if;
 perform 1 from public.wow_workspaces where id=new.workspace_id for no key update;
 select * into subscription from wow_limits.subscriptions where workspace_id=new.workspace_id;
 if subscription.plan_id is null then return null;end if;
 if subscription.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
 select * into strict plan from wow_limits.plans where id=subscription.plan_id for share;
 if tg_table_name='wow_push_subscriptions' then
   if plan.device_limit is not null and wow_limits.devices_used(new.workspace_id)>plan.device_limit+coalesce(subscription.extra_devices,0) then raise exception 'DEVICE_LIMIT_REACHED';end if;
 elsif plan.storage_bytes is not null and wow_limits.storage_used(new.workspace_id)>plan.storage_bytes*(case when coalesce(subscription.double_bundle,false) then 2 else 1 end) then
   raise exception 'STORAGE_LIMIT_REACHED';
 end if;
 return null;
end $$;
create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;pid uuid;label text;device_max integer;byte_max bigint;expiry timestamptz;expected integer;
 seats integer; amount numeric; denomination text; days integer; audio_cap integer; video_cap integer; extra_count integer; double_it boolean; old_extra integer; old_double boolean;
 plan wow_limits.plans;sub wow_limits.subscriptions;result jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_LIMITS';end if;
 if p_action='platform.plans.list' then
   select coalesce(jsonb_agg(wow_limits.plan_json(p) order by lower(p.name),p.id),'[]') into result from wow_limits.plans p;
   return jsonb_build_object('plans',result);
 end if;
 if p_action not in ('platform.plans.save','platform.limits.set','platform.limits.get') or p_action is null then raise exception 'INVALID_ACTION';end if;
 if p_action<>'platform.limits.get' then
   if jsonb_typeof(p_data->'version') is distinct from 'number' then raise exception 'INVALID_LIMITS';end if;
   expected=(p_data->>'version')::integer;
   if expected<0 then raise exception 'INVALID_LIMITS';end if;
 end if;
 if p_action='platform.plans.save' then
   if not (p_data ?& array['id','name','deviceLimit','storageBytes']) or jsonb_typeof(p_data->'name')<>'string'
     or jsonb_typeof(p_data->'deviceLimit') not in ('number','null') or jsonb_typeof(p_data->'storageBytes') not in ('number','null') then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'id')::uuid;label=btrim(p_data->>'name');device_max=(p_data->>'deviceLimit')::integer;byte_max=(p_data->>'storageBytes')::bigint;
   if pid is null or length(label) not between 1 and 100 or label~'[[:cntrl:]]' or device_max<0 or byte_max not between 0 and 9007199254740991 then raise exception 'INVALID_LIMITS';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-'||pid::text,0));
   select * into plan from wow_limits.plans where id=pid for update;
   -- Clients from older releases omit these fields. Retain their stored values.
   seats=plan.user_limit;amount=plan.price;denomination=plan.currency;days=plan.duration_days;audio_cap=plan.voice_minutes;video_cap=plan.video_minutes;
   if p_data?'userLimit' then
     if jsonb_typeof(p_data->'userLimit') not in ('number','null') or (p_data->>'userLimit') !~ '^[0-9]{1,7}$' then raise exception 'INVALID_LIMITS';end if;
     seats=(p_data->>'userLimit')::integer;
   end if;
   if p_data?'durationDays' then
     if jsonb_typeof(p_data->'durationDays') not in ('number','null') or (p_data->>'durationDays') !~ '^[0-9]{1,5}$' then raise exception 'INVALID_LIMITS';end if;
     days=(p_data->>'durationDays')::integer;
   end if;
   if p_data?'price' then
     if jsonb_typeof(p_data->'price') not in ('string','null') or (p_data->>'price') !~ '^[0-9]{1,12}([.][0-9]{1,4})?$' then raise exception 'INVALID_LIMITS';end if;
     amount=(p_data->>'price')::numeric;
   end if;
   if p_data?'currency' then
     if jsonb_typeof(p_data->'currency') not in ('string','null') then raise exception 'INVALID_LIMITS';end if;
     denomination=p_data->>'currency';
   end if;
   if p_data?'voiceMinutes' then
     if jsonb_typeof(p_data->'voiceMinutes') not in ('number','null')
       or (p_data->>'voiceMinutes') is not null and (p_data->>'voiceMinutes') !~ '^[0-9]{1,6}$' then raise exception 'INVALID_LIMITS';end if;
     audio_cap=(p_data->>'voiceMinutes')::integer;
   end if;
   if p_data?'videoMinutes' then
     if jsonb_typeof(p_data->'videoMinutes') not in ('number','null')
       or (p_data->>'videoMinutes') is not null and (p_data->>'videoMinutes') !~ '^[0-9]{1,6}$' then raise exception 'INVALID_LIMITS';end if;
     video_cap=(p_data->>'videoMinutes')::integer;
   end if;
   if audio_cap not between 0 and 100000 or video_cap not between 0 and 100000 then raise exception 'INVALID_LIMITS';end if;
   if seats not between 0 and 1000000 or days not between 1 and 36500 or denomination !~ '^[A-Z]{3}$'
      or (amount is null)<>(denomination is null) then raise exception 'INVALID_LIMITS';end if;
   if plan.id is not null and (plan.name,plan.device_limit,plan.storage_bytes,plan.user_limit,plan.price,plan.currency,plan.duration_days,plan.voice_minutes,plan.video_minutes)
      is not distinct from (label,device_max,byte_max,seats,amount,denomination,days,audio_cap,video_cap)
      and expected in (plan.version,plan.version-1) then return jsonb_build_object('plan',wow_limits.plan_json(plan));end if;
   if expected<>coalesce(plan.version,0) then raise exception 'CONFLICT';end if;
   insert into wow_limits.plans(id,name,device_limit,storage_bytes,user_limit,price,currency,duration_days,voice_minutes,video_minutes,updated_by) values(pid,label,device_max,byte_max,seats,amount,denomination,days,audio_cap,video_cap,p_user)
    on conflict(id) do update set name=excluded.name,device_limit=excluded.device_limit,storage_bytes=excluded.storage_bytes,
      user_limit=excluded.user_limit,price=excluded.price,currency=excluded.currency,duration_days=excluded.duration_days,voice_minutes=excluded.voice_minutes,video_minutes=excluded.video_minutes,version=wow_limits.plans.version+1,updated_by=p_user
    returning * into plan;
   return jsonb_build_object('plan',wow_limits.plan_json(plan));
 end if;
 wid=(p_data->>'workspaceId')::uuid;
 if p_action='platform.limits.set' then
   perform 1 from public.wow_workspaces where id=wid for no key update;
 else
   perform 1 from public.wow_workspaces where id=wid;
 end if;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into sub from wow_limits.subscriptions where workspace_id=wid;
 old_extra=coalesce(sub.extra_devices,0);old_double=coalesce(sub.double_bundle,false);
 extra_count=old_extra;double_it=old_double;
 if p_action='platform.limits.set' then
   if not (p_data ?& array['planId','expiresAt']) then raise exception 'INVALID_LIMITS';end if;
   pid=(p_data->>'planId')::uuid;expiry=(p_data->>'expiresAt')::timestamptz;
   if p_data?'extraDevices' then
     if jsonb_typeof(p_data->'extraDevices')<>'number' or (p_data->>'extraDevices') !~ '^[0-9]{1,3}$' then raise exception 'INVALID_LIMITS';end if;
     extra_count=(p_data->>'extraDevices')::integer;
   end if;
   if p_data?'doubleBundle' then
     if jsonb_typeof(p_data->'doubleBundle')<>'boolean' then raise exception 'INVALID_LIMITS';end if;
     double_it=(p_data->>'doubleBundle')::boolean;
   end if;
   if extra_count not between 0 and 100 or pid is null and (extra_count>0 or double_it) then raise exception 'INVALID_LIMITS';end if;
   if expiry is not null and (not isfinite(expiry) or pid is null) then raise exception 'INVALID_LIMITS';end if;
   if pid is not null and not exists(select from wow_limits.plans where id=pid) then raise exception 'PLAN_NOT_FOUND';end if;
   if (sub.plan_id,sub.expires_at,old_extra,old_double) is distinct from (pid,expiry,extra_count,double_it) then
     if expected<>coalesce(sub.version,0) then raise exception 'CONFLICT';end if;
     insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at,extra_devices,double_bundle)
       values(wid,pid,expiry,extra_count,double_it)
       on conflict(workspace_id) do update set plan_id=excluded.plan_id,expires_at=excluded.expires_at,
         extra_devices=excluded.extra_devices,double_bundle=excluded.double_bundle,
         version=wow_limits.subscriptions.version+1 returning * into sub;
     insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'subscription_updated');
   end if;
 end if;
 select * into plan from wow_limits.plans where id=sub.plan_id;
 return jsonb_build_object('workspaceId',wid,'planId',sub.plan_id,'plan',case when plan.id is not null then wow_limits.plan_json(plan) end,
   'expiresAt',sub.expires_at,'expired',coalesce(sub.expires_at<=now(),false),'version',coalesce(sub.version,0),
   'usedUsers',wow_limits.users_used(wid),'usedDevices',wow_limits.devices_used(wid),'usedBytes',wow_limits.storage_used(wid),
   'extraDevices',coalesce(sub.extra_devices,0),'doubleBundle',coalesce(sub.double_bundle,false),
   'effectiveDeviceLimit',case when plan.device_limit is null then null else plan.device_limit+coalesce(sub.extra_devices,0) end,
   'effectiveStorageBytes',case when plan.storage_bytes is null then null else plan.storage_bytes*(case when coalesce(sub.double_bundle,false) then 2 else 1 end) end,
   'effectiveVoiceMinutes',case when plan.voice_minutes is null then null else plan.voice_minutes*(case when coalesce(sub.double_bundle,false) then 2 else 1 end) end,
   'effectiveVideoMinutes',case when plan.video_minutes is null then null else plan.video_minutes*(case when coalesce(sub.double_bundle,false) then 2 else 1 end) end,
   'usedVoiceMinutes',wow_limits.minutes_used(wid,'audio'),'usedVideoMinutes',wow_limits.minutes_used(wid,'video'),
   'addOnMonthlyUSD',coalesce(sub.extra_devices,0)*10+case when coalesce(sub.double_bundle,false) then 20 else 0 end);
exception when unique_violation then raise exception 'PLAN_NAME_EXISTS';
 when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then raise exception 'INVALID_LIMITS';
end $$;
revoke all on function wow_limits.admit() from public,anon,authenticated;
revoke all on function public.wow_platform_limits(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_limits(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/platform-primary-owner-device.sql
-- Correct exemption: precisely one primary owner device per workspace.
-- Additional owner accounts cannot bypass the paid linked-phone quota.

create or replace function wow_limits.devices_used(wid uuid)
returns bigint language sql stable set search_path='' as $$
 select greatest(count(*) - case when coalesce(bool_or(a.role='owner'),false) then 1 else 0 end,0)
 from public.wow_account_installations i join public.wow_accounts a on a.id=i.account_id
 where a.workspace_id=wid and a.deleted_at is null;
$$;
revoke all on function wow_limits.devices_used(uuid) from public,anon,authenticated;



-- Source: modules/platform-inspection.sql
-- Founder-only diagnostic mirror for WOW tenant programs.
-- Never logs into a tenant account, binds a device, refreshes a tenant token or mutates tenant records.

create table if not exists public.wow_platform_inspection_audit (
 id bigint generated always as identity primary key,
 actor_id uuid not null references auth.users(id),
 workspace_id uuid not null references public.wow_workspaces(id),
 section text not null,
 viewed_at timestamptz not null default now()
);
create index if not exists wow_platform_inspection_audit_scope on public.wow_platform_inspection_audit(workspace_id,viewed_at desc);
alter table public.wow_platform_inspection_audit enable row level security;
revoke all on public.wow_platform_inspection_audit from public,anon,authenticated;

create or replace function public.wow_platform_inspect(
 p_user uuid,p_session uuid,p_workspace uuid,p_section text default 'summary',p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.wow_workspaces; entries jsonb='[]'::jsonb; stats jsonb='{}'::jsonb;
        total_rows bigint=0; store_name text;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_workspace is null or p_section is null or p_section not in
   ('summary','accounts','companies','products','invoices','payments','settings','audit','gallery-orders','gallery-listings','files','calls')
   or p_offset is null or p_offset<0 or p_offset>10000 then
   raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
 select * into w from public.wow_workspaces where id=p_workspace;
 if not found then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
 -- The audit entry is in platform-owned storage, never the tenant's sync or audit tables.
 insert into public.wow_platform_inspection_audit(actor_id,workspace_id,section)
 values(p_user,p_workspace,p_section);
 if p_section='summary' then
   select coalesce(jsonb_object_agg(store,n),'{}'::jsonb) into stats
   from (select r.store,count(*) n from public.wow_records r
         where r.workspace_id=p_workspace and r.deleted_at is null group by r.store) q;
   return jsonb_build_object('readOnly',true,'capturedAt',now(),
     'workspace',jsonb_build_object('id',w.id,'name',w.name,'status',w.status,'createdAt',w.created_at,
       'dataRevision',w.data_revision,'controlRevision',w.control_revision),
     'summary',jsonb_build_object('recordsByType',stats,
       'accounts',(select count(*) from public.wow_accounts a where a.workspace_id=p_workspace and a.deleted_at is null),
       'registeredDevices',(select count(*) from public.wow_account_installations i join public.wow_accounts a on a.id=i.account_id where a.workspace_id=p_workspace and a.deleted_at is null),
       'unclosedSessions',(select count(*) from public.wow_sessions s join public.wow_accounts a on a.id=s.account_id where a.workspace_id=p_workspace and s.closed_at is null),
       'galleryOrders',(select count(*) from public.wow_gallery_orders o where o.workspace_id=p_workspace and o.archived_at is null),
       'files',(select count(*) from wow_collab.files f where f.workspace_id=p_workspace and f.state='ready' and not f.archived),
       'lastRecordUpdate',(select max(r.updated_at) from public.wow_records r where r.workspace_id=p_workspace)));
 elsif p_section='accounts' then
   select count(*) into total_rows from public.wow_accounts a where a.workspace_id=p_workspace and a.deleted_at is null;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select a.id,a.name,a.username,a.role,a.department,a.status,a.permissions,a.expires_at as "expiresAt",
            a.created_at as "createdAt",a.updated_at as "updatedAt",
       (select count(*) from public.wow_account_installations i where i.account_id=a.id) as "devicesCount",
       (select count(*) from public.wow_sessions s where s.account_id=a.id and s.closed_at is null) as "unclosedSessions"
     from public.wow_accounts a where a.workspace_id=p_workspace and a.deleted_at is null
     order by a.created_at desc,a.id limit 40 offset p_offset) q;
 elsif p_section in ('companies','products','invoices','payments','settings') then
   store_name=p_section;
   select count(*) into total_rows from public.wow_records r where r.workspace_id=p_workspace and r.store=store_name and r.deleted_at is null;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select r.record_id as id,r.revision,r.updated_at as "updatedAt",
       -- Settings can contain provider secrets; only metadata is exposed to the diagnostic UI.
       case when store_name='settings' then null else r.payload end as value
     from public.wow_records r where r.workspace_id=p_workspace and r.store=store_name and r.deleted_at is null
     order by r.updated_at desc,r.record_id limit 40 offset p_offset) q;
 elsif p_section='audit' then
   select count(*) into total_rows from public.wow_audit a where a.workspace_id=p_workspace;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select a.id,a.actor_id as "actorId",a.target_type as "targetType",a.target_id as "targetId",a.action,a.source,a.created_at as "createdAt"
     from public.wow_audit a where a.workspace_id=p_workspace order by a.id desc limit 40 offset p_offset) q;
 elsif p_section='gallery-orders' then
   select count(*) into total_rows from public.wow_gallery_orders o where o.workspace_id=p_workspace and o.archived_at is null;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select o.id,o.number,o.status,o.customer_name as "customerName",o.created_at as "createdAt",o.updated_at as "updatedAt",o.version
     from public.wow_gallery_orders o where o.workspace_id=p_workspace and o.archived_at is null
     order by o.created_at desc,o.id limit 40 offset p_offset) q;
 elsif p_section='gallery-listings' then
   select count(*) into total_rows from public.wow_gallery_listings l where l.workspace_id=p_workspace;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select l.product_id as "productId",l.published,l.stock,l.price_minor as "priceMinor",l.currency,l.collection,l.version
     from public.wow_gallery_listings l where l.workspace_id=p_workspace
     order by l.product_id limit 40 offset p_offset) q;
 elsif p_section='files' then
   select count(*) into total_rows from wow_collab.files f where f.workspace_id=p_workspace and f.state='ready' and not f.archived;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select f.id,f.name,f.kind,f.mime,f.bytes,f.created_at as "createdAt"
     from wow_collab.files f where f.workspace_id=p_workspace and f.state='ready' and not f.archived
     order by f.created_at desc,f.id limit 40 offset p_offset) q;
 elsif p_section='calls' then
   select count(*) into total_rows from wow_voice.calls c where c.workspace_id=p_workspace;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into entries from (
     select c.id,c.kind,c.status,c.created_at as "createdAt",c.started_at as "startedAt",c.ended_at as "endedAt"
     from wow_voice.calls c where c.workspace_id=p_workspace order by c.created_at desc,c.id limit 40 offset p_offset) q;
 end if;
 return jsonb_build_object('readOnly',true,'capturedAt',now(),
   'workspace',jsonb_build_object('id',w.id,'name',w.name,'status',w.status),
   'section',p_section,'offset',p_offset,'total',total_rows,'items',entries);
end $$;
revoke all on function public.wow_platform_inspect(uuid,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_inspect(uuid,uuid,uuid,text,integer) to service_role;


-- Source: modules/platform-subscription-summary.sql
-- Read-only, bounded founder subscription summary for cards (one request per displayed page).

create or replace function public.wow_platform_subscription_summary(p_user uuid,p_session uuid,p_workspaces uuid[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);
  if p_workspaces is null or cardinality(p_workspaces)>50 or array_position(p_workspaces,null) is not null then
    raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'workspaceId',q.id,'planId',q.plan_id,'planName',q.plan_name,'durationDays',q.duration_days,
    'expiresAt',q.expires_at,'version',q.version,'hasSubscription',q.plan_id is not null)
    order by q.name,q.id),'[]'::jsonb) into result
  from (
    select w.id,w.name,s.plan_id,s.expires_at,s.version,p.name as plan_name,p.duration_days
    from (select distinct unnest(p_workspaces) id) ids
    join public.wow_workspaces w on w.id=ids.id
    left join wow_limits.subscriptions s on s.workspace_id=w.id
    left join wow_limits.plans p on p.id=s.plan_id
  ) q;
  return jsonb_build_object('subscriptions',result,'checkedAt',now());
end $$;
revoke all on function public.wow_platform_subscription_summary(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.wow_platform_subscription_summary(uuid,uuid,uuid[]) to service_role;



-- Source: modules/platform-device-observations.sql
-- Diagnostic device hints. Client reports are informative, never identity proofs.
-- The platform founder can inspect sessions without touching tenant sessions or devices.

create table if not exists public.wow_client_device_observations(
 session_id uuid primary key references auth.sessions(id) on delete cascade,
 account_id uuid not null references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 form_factor text not null check(form_factor in ('phone','tablet','desktop','unknown')),
 platform_name text not null check(length(platform_name) between 1 and 80),
 browser_name text not null check(length(browser_name) between 1 and 80),
 browser_agent text not null check(length(browser_agent)<=512),
 screen_width integer check(screen_width between 0 and 10000),
 screen_height integer check(screen_height between 0 and 10000),
 first_reported_at timestamptz not null default now(),
 last_reported_at timestamptz not null default now()
);
-- Upgrade an existing installation without requiring older clients to provide new fields.
alter table public.wow_client_device_observations
 add column if not exists launch_mode text check(launch_mode in ('standalone','browser')),
 add column if not exists model_name text check(length(model_name) between 1 and 80),
 add column if not exists platform_version text check(length(platform_version) between 1 and 32),
 add column if not exists browser_version text check(length(browser_version) between 1 and 32),
 add column if not exists viewport_width integer check(viewport_width between 1 and 10000),
 add column if not exists viewport_height integer check(viewport_height between 1 and 10000),
 add column if not exists pixel_ratio numeric check(pixel_ratio between 0.01 and 16);
create index if not exists wow_client_device_observations_workspace on public.wow_client_device_observations(workspace_id,last_reported_at desc);
alter table public.wow_client_device_observations enable row level security;
revoke all on public.wow_client_device_observations from public,anon,authenticated;
create or replace function public.wow_client_devices_rpc(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb; wid uuid; requested uuid; kind text; platform_name text; browser_name text; agent text;
        sw integer;sh integer;vw integer;vh integer;ratio numeric;field text;
        model text;os_version text;app_version text;items jsonb;total_count integer;page_offset integer;
begin
 if p_action='report' then
   ctx=public.wow_actor(p_user,p_session,null,false,false);
   wid=(ctx->>'workspaceId')::uuid;
   kind=p_data->>'formFactor';platform_name=p_data->>'platformName';
   browser_name=p_data->>'browserName';agent=coalesce(p_data->>'userAgent','');
   model=p_data->>'model';os_version=p_data->>'platformVersion';app_version=p_data->>'browserVersion';
   if kind is null or kind not in ('phone','tablet','desktop','unknown')
     or (p_data?'launchMode' and p_data->'launchMode'<>'null'::jsonb and (jsonb_typeof(p_data->'launchMode')<>'string' or p_data->>'launchMode' not in ('standalone','browser')))
     or jsonb_typeof(p_data->'platformName')<>'string' or platform_name is null or platform_name !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'browserName')<>'string' or browser_name is null or browser_name !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'userAgent') not in ('string','null') or length(agent)>512 or jsonb_typeof(p_data->'model') not in ('string','null')
     or model !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'platformVersion') not in ('string','null')
     or length(os_version)>32 or (os_version !~ '^[0-9]+(\.[0-9]+){0,5}$' and os_version<>'11+')
     or jsonb_typeof(p_data->'browserVersion') not in ('string','null')
     or length(app_version)>32 or app_version !~ '^[0-9]+(\.[0-9]+){0,5}$'
     then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   foreach field in array array['screenWidth','screenHeight','viewportWidth','viewportHeight'] loop
     if jsonb_typeof(p_data->field) not in ('number','null') or p_data->>field !~ '^[0-9]{1,5}$'
       then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
     if (p_data->>field)::integer>10000 or (field in ('viewportWidth','viewportHeight') and (p_data->>field)::integer<1)
       then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   end loop;
   if jsonb_typeof(p_data->'pixelRatio') not in ('number','null') or p_data->>'pixelRatio' !~ '^[0-9]{1,2}(\.[0-9]{1,2})?$'
     then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   ratio=(p_data->>'pixelRatio')::numeric;
   if ratio not between 0.01 and 16 then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   sw=(p_data->>'screenWidth')::integer;sh=(p_data->>'screenHeight')::integer;
   vw=(p_data->>'viewportWidth')::integer;vh=(p_data->>'viewportHeight')::integer;
   insert into public.wow_client_device_observations as previous
     (session_id,account_id,workspace_id,form_factor,platform_name,browser_name,browser_agent,screen_width,screen_height,
      model_name,platform_version,browser_version,viewport_width,viewport_height,pixel_ratio,launch_mode)
   values(p_session,p_user,wid,kind,platform_name,browser_name,agent,sw,sh,model,os_version,app_version,vw,vh,ratio,p_data->>'launchMode')
   on conflict(session_id) do update set form_factor=excluded.form_factor,platform_name=excluded.platform_name,
     browser_name=excluded.browser_name,browser_agent=excluded.browser_agent,
     screen_width=excluded.screen_width,screen_height=excluded.screen_height,last_reported_at=now(),
     model_name=case when p_data?'model' then excluded.model_name else previous.model_name end,
     platform_version=case when p_data?'platformVersion' then excluded.platform_version else previous.platform_version end,
     browser_version=case when p_data?'browserVersion' then excluded.browser_version else previous.browser_version end,
     viewport_width=case when p_data?'viewportWidth' then excluded.viewport_width else previous.viewport_width end,
     viewport_height=case when p_data?'viewportHeight' then excluded.viewport_height else previous.viewport_height end,
     pixel_ratio=case when p_data?'pixelRatio' then excluded.pixel_ratio else previous.pixel_ratio end,
     launch_mode=case when p_data?'launchMode' then excluded.launch_mode else previous.launch_mode end
   where previous.account_id=p_user
     and previous.workspace_id=wid;
   return jsonb_build_object('recorded',true);
 elsif p_action='list' then
   perform public.wow_platform_require(p_user,p_session);
   requested=(p_data->>'workspaceId')::uuid;
   page_offset=coalesce((p_data->>'offset')::integer,0);
   if requested is null or page_offset<0 or page_offset>10000 or (p_data?'reference' and
     (jsonb_typeof(p_data->'reference')<>'string' or p_data->>'reference' !~ '^[0-9a-f]{32}$')) then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   if not exists(select 1 from public.wow_workspaces w where w.id=requested)then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
   select count(*) into total_count from public.wow_sessions s join public.wow_accounts a on a.id=s.account_id
     where a.workspace_id=requested and (not(p_data?'reference') or md5('wow-observation:'||s.session_id::text)=p_data->>'reference');
   select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) into items from (
     select s.session_id as id,a.username,a.name,a.role,md5('wow-observation:'||s.session_id::text) as "displayReference",
       o.launch_mode as "launchMode",
       s.started_at as "startedAt",s.last_active_at as "lastActivityAt",s.closed_at as "closedAt",
       -- Provider IP and UA may describe WOW's Edge runtime. Neither is proof of a user's location/device.
       host(su.ip) as "providerIp",su.user_agent as "providerAgent",
       o.form_factor as "reportedDevice",o.platform_name as "reportedPlatform",o.browser_name as "reportedBrowser",
       o.browser_agent as "reportedAgent",o.screen_width as "reportedWidth",o.screen_height as "reportedHeight",
       o.model_name as "reportedModel",o.platform_version as "reportedPlatformVersion",o.browser_version as "reportedBrowserVersion",
       o.viewport_width as "reportedViewportWidth",o.viewport_height as "reportedViewportHeight",o.pixel_ratio as "reportedPixelRatio",
       o.last_reported_at as "reportedAt"
     from public.wow_sessions s
     join public.wow_accounts a on a.id=s.account_id
     left join auth.sessions su on su.id=s.session_id and su.user_id=a.id
     left join public.wow_client_device_observations o on o.session_id=s.session_id and o.account_id=a.id
     where a.workspace_id=requested and (not(p_data?'reference') or md5('wow-observation:'||s.session_id::text)=p_data->>'reference')
     order by s.started_at desc,s.session_id limit 40 offset page_offset) t;
   return jsonb_build_object('readOnly',true,
     'workspace',jsonb_build_object('id',requested),
     'section','devices','offset',page_offset,'total',total_count,
     'ipSource','Supabase Auth server connection; may be WOW Edge egress, not the end-user IP',
     'reportedDeviceConfidence','Client-reported and unverified; an unclosed session is not proof of presence',
     'items',items);
 end if;
 raise exception using message='INVALID_ACTION',errcode='P0001';
end $$;
revoke all on function public.wow_client_devices_rpc(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_client_devices_rpc(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/owner-approval-alerts.sql

alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind in ('call','call.missed'))
      or (record_store='owner-approval' and kind='owner.approval')
      or (record_store='support' and kind in ('support.ticket','support.reply'))))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind='owner.approval' then
    select jsonb_build_object('workspaceId',r.workspace_id) into notice
    from public.wow_owner_approval_requests r
    join public.wow_accounts applicant on applicant.id=r.owner_id and applicant.workspace_id=r.workspace_id
      and applicant.role='owner' and applicant.status='suspended' and applicant.deleted_at is null
    join public.wow_workspaces company on company.id=r.workspace_id and company.status='active'
    join public.wow_platform_owners founder on founder.user_id=p_recipient and founder.active
    join public.wow_accounts admin on admin.id=founder.user_id and admin.workspace_id=p_workspace
      and admin.status='active' and admin.deleted_at is null and (admin.expires_at is null or admin.expires_at>now())
    where r.owner_id=p_source::uuid and r.approved_at is null;
  elsif p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind in ('call','call.missed') then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',case when p_kind='call' then c.ring_until else c.created_at+interval '24 hours' end)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id<>c.caller_id
      and ((p_kind='call' and c.status in ('ringing','active') and p.status='invited' and c.ring_until>now() and c.expires_at>now())
        or (p_kind='call.missed' and c.ring_until<=now() and c.created_at>now()-interval '24 hours'
          and c.status<>'declined' and p.joined_at is null and p.status in ('invited','left')))
      and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;

create index if not exists wow_owner_approval_waiting on public.wow_owner_approval_requests(requested_at,workspace_id) where approved_at is null;

create or replace function public.wow_platform_owner_alerts(p_user uuid,p_session uuid,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_offset is null or p_offset<0 then raise exception 'INVALID_REQUEST';end if;
 with waiting as (
   select r.workspace_id as id,w.name as company,a.name as applicant,a.username,r.requested_at
   from public.wow_owner_approval_requests r
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id and a.role='owner' and a.status='suspended' and a.deleted_at is null
   join public.wow_workspaces w on w.id=r.workspace_id and w.status='active'
   where r.approved_at is null
 ), page as (select * from waiting order by requested_at,id limit 20 offset p_offset)
 select jsonb_build_object('total',(select count(*) from waiting),'requests',coalesce(jsonb_agg(jsonb_build_object(
   'workspaceId',id,'company',company,'applicant',applicant,'username',username) order by requested_at,id),'[]'::jsonb))
 into result from page;
 return result;
end $$;
revoke all on function public.wow_platform_owner_alerts(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_owner_alerts(uuid,uuid,integer) to service_role;

create or replace function wow_notify.enqueue_owner_approval() returns trigger
language plpgsql security definer set search_path='' as $$
declare recipient record; event_id_new uuid;
begin
 if new.approved_at is not null then return new;end if;
 for recipient in select distinct d.workspace_id,d.account_id from public.wow_push_active_devices d
   join public.wow_platform_owners founder on founder.user_id=d.account_id and founder.active
   where d.bound_at<=new.requested_at
 loop
   insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
   values(recipient.workspace_id,recipient.account_id,'owner-approval',jsonb_build_object('id',new.owner_id,'recipient',recipient.account_id),
     0,'owner.approval','created','{}',new.requested_at)
   on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into event_id_new;
   if event_id_new is not null then
     insert into public.wow_push_jobs(event_id,subscription_id) select event_id_new,d.id from public.wow_push_active_devices d
     where d.workspace_id=recipient.workspace_id and d.account_id=recipient.account_id and d.bound_at<=new.requested_at
     on conflict(event_id,subscription_id) do nothing;
   end if;
 end loop;
 return new;
end $$;
revoke all on function wow_notify.enqueue_owner_approval() from public,anon,authenticated;
drop trigger if exists wow_owner_request_push on public.wow_owner_approval_requests;
create trigger wow_owner_request_push after insert on public.wow_owner_approval_requests for each row execute function wow_notify.enqueue_owner_approval();
-- The admin service worker is a separate subscription from the company app.
-- Keep unrelated tenant payloads out of this scope, even when the founder also owns a company.
create or replace function wow_notify.filter_admin_push_job() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.wow_push_subscriptions s where s.id=new.subscription_id and starts_with(s.device_id,'admin-approval-'))
    and not exists(select from public.wow_push_events e where e.id=new.event_id and e.kind='owner.approval') then return null;end if;
 return new;
end $$;
revoke all on function wow_notify.filter_admin_push_job() from public,anon,authenticated;
drop trigger if exists wow_admin_subscription_scope on public.wow_push_jobs;
create trigger wow_admin_subscription_scope before insert on public.wow_push_jobs for each row execute function wow_notify.filter_admin_push_job();



-- Source: modules/platform-announcements.sql
-- Apply after owner-approval-alerts. Only service-role RPCs expose message contents.


create table if not exists wow_notify.announcements (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null,
  request_id uuid not null,
  workspace_id uuid references public.wow_workspaces(id) on delete cascade,
  category text not null check (category in ('general','maintenance','update','security','subscription','service')),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 2500),
  with_push boolean not null,
  confirmation text not null check (confirmation ~ '^[0-9a-f]{64}$'),
  recipient_count integer not null check (recipient_count>0),
  push_jobs integer not null default 0 check (push_jobs>=0),
  created_at timestamptz not null default now(),
  unique(sender,request_id)
);
create table if not exists wow_notify.announcement_recipients (
  announcement_id uuid not null references wow_notify.announcements(id) on delete cascade,
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  account_id uuid not null references public.wow_accounts(id) on delete cascade,
  read_at timestamptz,
  primary key (announcement_id,account_id)
);
create index if not exists announcement_inbox on wow_notify.announcement_recipients(account_id,workspace_id,announcement_id);
create index if not exists announcement_workspace on wow_notify.announcement_recipients(workspace_id);
create index if not exists announcement_sender_time on wow_notify.announcements(sender,created_at);
alter table wow_notify.announcements enable row level security;
alter table wow_notify.announcement_recipients enable row level security;
revoke all on wow_notify.announcements,wow_notify.announcement_recipients from public,anon,authenticated;

create or replace function public.wow_announcement_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  wid uuid; req uuid; cursor_id uuid; cursor_time timestamptz;
  subject text; message text; category_name text; with_push boolean;
  recipients jsonb; confirmation text; recipient_count integer; queued_count integer=0;
  campaign wow_notify.announcements; items jsonb; unread integer; next_cursor uuid;
begin
  if p_action in ('preview','send') then
    perform public.wow_platform_require(p_user,p_session);
    begin
      wid=(p_data->>'workspaceId')::uuid;req=(p_data->>'requestId')::uuid;
    exception when invalid_text_representation then raise exception 'INVALID_ANNOUNCEMENT';end;
    subject=btrim(p_data->>'title');message=btrim(p_data->>'text');category_name=p_data->>'category';
    if jsonb_typeof(p_data->'title') is distinct from 'string' or jsonb_typeof(p_data->'text') is distinct from 'string'
      or jsonb_typeof(p_data->'push') is distinct from 'boolean' or length(subject) not between 1 and 120
      or length(message) not between 1 and 2500 or subject~E'[\r\n]'
      or coalesce(category_name,'') not in ('general','maintenance','update','security','subscription','service')
      or req is null then raise exception 'INVALID_ANNOUNCEMENT';end if;
    with_push=(p_data->>'push')::boolean;

    if p_action='send' then
      perform pg_advisory_xact_lock(hashtextextended('wow-announcement:'||p_user::text,0));
      select * into campaign from wow_notify.announcements a where a.sender=p_user and a.request_id=req;
      if found then
        if campaign.workspace_id is distinct from wid or campaign.category<>category_name or campaign.title<>subject or campaign.body<>message
          or campaign.with_push<>with_push or campaign.confirmation is distinct from p_data->>'confirmation' then raise exception 'IDEMPOTENCY_MISMATCH';end if;
        return jsonb_build_object('id',campaign.id,'recipients',campaign.recipient_count,'pushJobs',campaign.push_jobs,'replayed',true);
      end if;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object('account_id',a.id,'workspace_id',a.workspace_id) order by a.id),'[]'::jsonb),count(*)
      into recipients,recipient_count
      from public.wow_accounts a join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      where a.id<>p_user and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
        and (wid is null or wid=w.id);
    confirmation=encode(sha256(convert_to(jsonb_build_array(p_user,req,wid,category_name,subject,message,with_push,recipients)::text,'UTF8')),'hex');
    if p_action='preview' then return jsonb_build_object('recipients',recipient_count,'confirmation',confirmation);end if;
    if confirmation is distinct from p_data->>'confirmation' or recipient_count=0 then raise exception 'INVALID_CONFIRMATION';end if;
    if (select count(*) from wow_notify.announcements a where a.sender=p_user and a.created_at>now()-interval '1 hour')>=12
      then raise exception 'RATE_LIMITED';end if;

    insert into wow_notify.announcements(sender,request_id,workspace_id,category,title,body,with_push,confirmation,recipient_count)
      values(p_user,req,wid,category_name,subject,message,with_push,confirmation,recipient_count) returning * into campaign;
    insert into wow_notify.announcement_recipients(announcement_id,workspace_id,account_id)
      select campaign.id,r.workspace_id,r.account_id from jsonb_to_recordset(recipients) as r(workspace_id uuid,account_id uuid);
    if with_push then
      with events as (
        insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
          select r.workspace_id,r.account_id,'announcement',jsonb_build_object('id',campaign.id,'recipient',r.account_id),0,
            'platform.announcement','created','{}'::jsonb,campaign.created_at
          from wow_notify.announcement_recipients r where r.announcement_id=campaign.id
            and exists(select from public.wow_push_active_devices d where d.workspace_id=r.workspace_id and d.account_id=r.account_id
              and d.bound_at<=campaign.created_at and d.device_id not like 'admin-approval-%')
          returning id,workspace_id,recipient_id
      )
      insert into public.wow_push_jobs(event_id,subscription_id)
        select e.id,d.id from events e join public.wow_push_active_devices d on d.workspace_id=e.workspace_id and d.account_id=e.recipient_id
          and d.bound_at<=campaign.created_at and d.device_id not like 'admin-approval-%';
      get diagnostics queued_count=row_count;
      update wow_notify.announcements set push_jobs=queued_count where id=campaign.id;
    end if;
    return jsonb_build_object('id',campaign.id,'recipients',recipient_count,'pushJobs',queued_count,'replayed',false);
  end if;

  if p_action is null or p_action not in ('inbox','read') then raise exception 'INVALID_ACTION';end if;
  wid=(public.wow_actor(p_user,p_session,null,false,false)->>'workspaceId')::uuid;
  if p_action='read' then
    begin req=(p_data->>'id')::uuid;exception when invalid_text_representation then raise exception 'INVALID_REQUEST';end;
    update wow_notify.announcement_recipients set read_at=coalesce(read_at,now())
      where announcement_id=req and account_id=p_user and workspace_id=wid;
    if not found then raise exception 'ACCESS_DENIED';end if;
    return jsonb_build_object('read',true);
  end if;

  begin cursor_id=(p_data->>'cursor')::uuid;exception when invalid_text_representation then raise exception 'INVALID_CURSOR';end;
  if cursor_id is not null then
    select a.created_at into cursor_time from wow_notify.announcement_recipients r join wow_notify.announcements a on a.id=r.announcement_id
      where a.id=cursor_id and r.workspace_id=wid and r.account_id=p_user;
    if not found then raise exception 'INVALID_CURSOR';end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'category',d.category,'title',d.title,'body',d.body,'createdAt',d.created_at,
    'read',d.read_at is not null) order by d.created_at desc,d.id desc),'[]'::jsonb) into items
  from (select a.*,r.read_at from wow_notify.announcement_recipients r join wow_notify.announcements a on a.id=r.announcement_id
    where r.workspace_id=wid and r.account_id=p_user and (cursor_id is null or (a.created_at,a.id)<(cursor_time,cursor_id))
    order by a.created_at desc,a.id desc limit 21) d;
  if jsonb_array_length(items)>20 then next_cursor=(items->19->>'id')::uuid;items=items-20;end if;
  select count(*) into unread from wow_notify.announcement_recipients r where r.workspace_id=wid and r.account_id=p_user and r.read_at is null;
  return jsonb_build_object('announcements',items,'unread',unread,'nextCursor',next_cursor);
end $$;
revoke all on function public.wow_announcement_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_announcement_service(uuid,uuid,text,jsonb) to service_role;

-- Authentication, event source and payload are checked again when a delivery is leased.
create or replace function wow_notify.announcement_payload(p_source uuid,p_workspace uuid,p_recipient uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('route','notifications')
  from wow_notify.announcement_recipients r
  join wow_notify.announcements n on n.id=r.announcement_id and n.with_push and n.created_at>now()-interval '24 hours'
  join public.wow_workspaces w on w.id=r.workspace_id and w.status='active'
  join public.wow_accounts a on a.id=r.account_id and a.workspace_id=r.workspace_id and a.status='active' and a.deleted_at is null
    and (a.expires_at is null or a.expires_at>now())
  where r.announcement_id=p_source and r.workspace_id=p_workspace and r.account_id=p_recipient and r.read_at is null;
$$;
revoke all on function wow_notify.announcement_payload(uuid,uuid,uuid) from public,anon,authenticated;

alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind in ('call','call.missed'))
      or (record_store='owner-approval' and kind='owner.approval')
      or (record_store='announcement' and kind='platform.announcement')
      or (record_store='support' and kind in ('support.ticket','support.reply'))))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind='platform.announcement' then
    return wow_notify.announcement_payload(p_source::uuid,p_workspace,p_recipient);
  elsif p_kind='owner.approval' then
    select jsonb_build_object('workspaceId',r.workspace_id) into notice
    from public.wow_owner_approval_requests r
    join public.wow_accounts applicant on applicant.id=r.owner_id and applicant.workspace_id=r.workspace_id
      and applicant.role='owner' and applicant.status='suspended' and applicant.deleted_at is null
    join public.wow_workspaces company on company.id=r.workspace_id and company.status='active'
    join public.wow_platform_owners founder on founder.user_id=p_recipient and founder.active
    join public.wow_accounts admin on admin.id=founder.user_id and admin.workspace_id=p_workspace
      and admin.status='active' and admin.deleted_at is null and (admin.expires_at is null or admin.expires_at>now())
    where r.owner_id=p_source::uuid and r.approved_at is null;
  elsif p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind in ('call','call.missed') then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',case when p_kind='call' then c.ring_until else c.created_at+interval '24 hours' end)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id<>c.caller_id
      and ((p_kind='call' and c.status in ('ringing','active') and p.status='invited' and c.ring_until>now() and c.expires_at>now())
        or (p_kind='call.missed' and c.ring_until<=now() and c.created_at>now()-interval '24 hours'
          and c.status<>'declined' and p.joined_at is null and p.status in ('invited','left')))
      and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;




-- Source: modules/confirmed-company-purge.sql

create schema if not exists wow_purge;
revoke all on schema wow_purge from public,anon,authenticated;

-- A committed intent keeps a multi-batch Storage removal suspended across retries.
create table if not exists wow_purge.intents (
 workspace_id uuid primary key references public.wow_workspaces(id),
 actor_id uuid not null references auth.users(id),
 confirmed_at timestamptz not null default now()
);
alter table wow_purge.intents enable row level security;
revoke all on wow_purge.intents from public,anon,authenticated;

create or replace function wow_purge.guard_pending() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from wow_purge.intents where workspace_id=old.id)
    and (new.status<>'suspended' or new.name<>old.name) then
   raise exception 'COMPANY_DELETION_PENDING';
 end if;
 return new;
end $$;
revoke all on function wow_purge.guard_pending() from public,anon,authenticated;
drop trigger if exists wow_guard_pending_purge on public.wow_workspaces;
create trigger wow_guard_pending_purge before update of name,status on public.wow_workspaces
for each row execute function wow_purge.guard_pending();

create or replace function wow_purge.company(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $purge$
declare
 wid uuid;
 ws public.wow_workspaces;
 fk record;
 occupied boolean;
 linked boolean;
 blocked boolean;
 pending boolean;
 objects jsonb;
 unknown_storage boolean;
 account_ids uuid[];
 auth_ids uuid[];
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action not in ('company.deletePreview','company.deleteEmpty') then raise exception 'UNKNOWN_ACTION'; end if;
 wid=(p_data->>'workspaceId')::uuid;
 select * into ws from public.wow_workspaces where id=wid for update;
 if not found then
   if p_action='company.deleteEmpty' and exists(select from public.wow_platform_company_deletion_log
     where workspace_id=wid and company_name=p_data->>'confirmName' and actor_id=p_user) then
     return jsonb_build_object('workspaceId',wid,'deleted',true);
   end if;
   raise exception 'COMPANY_NOT_FOUND';
 end if;
 select exists(select from wow_purge.intents where workspace_id=wid) into pending;
 select coalesce(array_agg(a.id),'{}'::uuid[]) into account_ids from public.wow_accounts a where a.workspace_id=wid;
 select coalesce(array_agg(a.id),'{}'::uuid[]) into auth_ids
 from public.wow_accounts a join auth.users u on u.id=a.id
 where a.workspace_id=wid and a.login_email=u.email and u.email ~ '^[0-9a-f-]{36}@wow[.]invalid$'
   and not exists(select from public.wow_platform_owners p where p.user_id=a.id);
 -- Keep the founder workspace protected even after an administrator renames it.
 blocked=lower(ws.name) like '%galer%' or exists(select from public.wow_platform_owners where user_id=any(account_ids));
 select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket_id,'path',name) order by name),'[]') into objects
 from (select bucket_id,name from storage.objects
       where bucket_id='mark-robot-private' and
        (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%')
       order by name limit 20) batch;
 -- Unexpected workspace paths require manual inspection. Never remove another tenant's objects.
 select exists(select from storage.objects where wid::text=any(string_to_array(name,'/')) and
   not (bucket_id='mark-robot-private' and (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%'))) into unknown_storage;
 blocked=blocked or unknown_storage or exists(
   select from wow_notify.announcements a join wow_notify.announcement_recipients r on r.announcement_id=a.id
   where a.workspace_id=wid and r.workspace_id is distinct from wid
 ) or exists(select from wow_notify.announcement_recipients where account_id=any(account_ids) and workspace_id is distinct from wid)
   or exists(select from public.wow_client_device_observations where account_id=any(account_ids) and workspace_id is distinct from wid);
 linked=pending or cardinality(account_ids)>0 or jsonb_array_length(objects)>0;
 if not linked then
   for fk in
     select n.nspname ns,r.relname rel,a.attname col from pg_catalog.pg_constraint k
     join pg_catalog.pg_class r on r.oid=k.conrelid join pg_catalog.pg_namespace n on n.oid=r.relnamespace
     join pg_catalog.pg_attribute a on a.attrelid=k.conrelid and a.attnum=k.conkey[1]
     where k.contype='f' and k.confrelid='public.wow_workspaces'::regclass and cardinality(k.conkey)=1
   loop
     if (fk.ns='public' and fk.rel in ('wow_setup_claims','wow_platform_company_audit','wow_platform_inspection_audit'))
        or (fk.ns='wow_ops' and fk.rel in ('settings','runs')) or fk.ns='wow_purge' then continue; end if;
     execute format('select exists(select from %I.%I where %I=$1)',fk.ns,fk.rel,fk.col) into occupied using wid;
     if occupied then linked=true;exit;end if;
   end loop;
 end if;
 if p_action='company.deletePreview' then
   return jsonb_build_object('workspaceId',wid,'name',ws.name,'revision',ws.control_revision,
     'allowed',not blocked,'hasLinkedData',linked,'permanent',true,
     'blockers',case when blocked then jsonb_build_array(case when unknown_storage then 'unknown.storage' else 'protected.company' end) else '[]'::jsonb end);
 end if;
 if blocked then raise exception 'COMPANY_HAS_DATA'; end if;
 if p_data->'confirmed' is distinct from 'true'::jsonb or p_data->>'confirmName' is distinct from ws.name
    or p_data->>'expectedRevision' is distinct from ws.control_revision::text
    or p_data->>'confirmWord1' is distinct from 'حذف'
    or (linked and (p_data->>'confirmWord2' is distinct from 'حذف' or p_data->'acceptsLinkedData' is distinct from 'true'::jsonb)) then
    raise exception 'CONFIRMATION_REQUIRED';
 end if;
 insert into wow_purge.intents(workspace_id,actor_id) values(wid,p_user) on conflict(workspace_id) do nothing;
 update public.wow_workspaces set status='suspended' where id=wid and status<>'suspended';
 if jsonb_array_length(objects)>0 then
   return jsonb_build_object('workspaceId',wid,'deleted',false,'pendingStorage',objects);
 end if;
 -- Abort the entire transaction on an unexpected FK, trigger failure or other error.
 -- Only this transaction and this workspace may pass the last-owner and finance-mirror guards.
 perform set_config('wow_purge.workspace',wid::text,true);
 delete from public.wow_account_installations where account_id=any(account_ids);
 delete from public.wow_audit where workspace_id=wid;
 delete from public.wow_batches where workspace_id=wid;
 delete from public.wow_client_device_observations where workspace_id=wid;
 delete from public.wow_company_join_requests where workspace_id=wid;
 delete from public.wow_gallery_assets where workspace_id=wid;
 delete from public.wow_gallery_commands where workspace_id=wid;
 delete from public.wow_gallery_listings where workspace_id=wid;
 delete from public.wow_gallery_notification_outbox where workspace_id=wid;
 delete from public.wow_gallery_presentation where workspace_id=wid;
 delete from public.wow_gallery_print_profiles where workspace_id=wid;
 delete from public.wow_gallery_public_share where workspace_id=wid;
 delete from public.wow_gallery_sales where order_id in (select id from public.wow_gallery_orders where workspace_id=wid);
 delete from public.wow_gallery_source_inventory where workspace_id=wid;
 delete from public.wow_login_limits where workspace_id=wid;
 delete from public.wow_media_links where workspace_id=wid;
 delete from public.wow_media_uploads where workspace_id=wid;
 delete from public.wow_order_sms_jobs where workspace_id=wid;
 delete from public.wow_owner_approval_requests where workspace_id=wid;
 delete from public.wow_owner_recovery_requests where workspace_id=wid;
 delete from public.wow_platform_company_audit where workspace_id=wid;
 delete from public.wow_platform_inspection_audit where workspace_id=wid;
 delete from public.wow_push_jobs where event_id in (select id from public.wow_push_events where workspace_id=wid) or subscription_id in (select id from public.wow_push_subscriptions where workspace_id=wid);
 delete from public.wow_setup_claims where workspace_id=wid;
 delete from wow_assist.answers where workspace=wid;
 delete from wow_collab.chat_notifications where workspace_id=wid;
 delete from wow_collab.files where workspace_id=wid;
 delete from wow_collab.hidden where message_id in (select id from wow_collab.messages where room_id in (select id from wow_collab.rooms where workspace_id=wid));
 delete from wow_collab.members where room_id in (select id from wow_collab.rooms where workspace_id=wid);
 delete from wow_collab.profiles where account_id=any(account_ids);
 delete from wow_collab.reactions where message_id in (select id from wow_collab.messages where room_id in (select id from wow_collab.rooms where workspace_id=wid));
 delete from wow_collab.stars where message_id in (select id from wow_collab.messages where room_id in (select id from wow_collab.rooms where workspace_id=wid));
 delete from wow_customer.limits where workspace_id=wid;
 delete from wow_customer.profiles where workspace_id=wid;
 delete from wow_customer.requests where workspace_id=wid;
 delete from wow_customer.settings where workspace_id=wid;
 delete from wow_fin.attachments where workspace=wid;
 delete from wow_fin.attendance where workspace=wid;
 delete from wow_fin.import_chunks where workspace=wid;
 delete from wow_fin.legacy_rows where workspace=wid;
 delete from wow_fin.legs where workspace=wid;
 delete from wow_fin.quotes where workspace=wid;
 delete from wow_fin.receipts where workspace=wid;
 delete from wow_fin.resources where workspace=wid;
 delete from wow_fin.slips where workspace=wid;
 delete from wow_limits.subscriptions where workspace_id=wid;
 delete from wow_mail.events where message_id in (select id from wow_mail.messages where workspace=wid);
 delete from wow_mail.receipts where workspace=wid;
 delete from wow_mail.statements where workspace_id=wid;
 delete from wow_mail.templates where workspace=wid;
 delete from wow_notify.announcement_recipients where workspace_id=wid;
 delete from wow_ops.notifications where workspace_id=wid;
 delete from wow_ops.runs where workspace_id=wid;
 delete from wow_ops.settings where workspace_id=wid;
 delete from wow_ops.storage_jobs where workspace_id=wid;
 delete from wow_support.messages where case_id in (select id from wow_support.cases where workspace_id=wid);
 delete from wow_support.receipts where case_id in (select id from wow_support.cases where workspace_id=wid);
 delete from wow_voice.participants where call_id in (select id from wow_voice.calls where workspace_id=wid);
 delete from public.wow_gallery_lines where order_id in (select id from public.wow_gallery_orders where workspace_id=wid);
 delete from public.wow_push_events where workspace_id=wid;
 delete from public.wow_push_subscriptions where workspace_id=wid;
 delete from public.wow_records where workspace_id=wid;
 delete from wow_assist.requests where workspace=wid;
 delete from wow_collab.folders where workspace_id=wid;
 delete from wow_collab.messages where room_id in (select id from wow_collab.rooms where workspace_id=wid);
 delete from wow_fin.imports where workspace=wid;
 delete from wow_fin.journal where workspace=wid;
 delete from wow_mail.messages where workspace=wid;
 delete from wow_notify.announcements where workspace_id=wid;
 delete from wow_ops.incidents where workspace_id=wid;
 delete from wow_support.cases where workspace_id=wid;
 delete from wow_voice.calls where workspace_id=wid;
 delete from public.wow_gallery_orders where workspace_id=wid;
 delete from public.wow_sessions where account_id=any(account_ids);
 delete from wow_collab.chat_assets where workspace_id=wid;
 delete from wow_collab.rooms where workspace_id=wid;
 delete from public.wow_accounts where workspace_id=wid;
 delete from auth.users where id=any(auth_ids);
 delete from wow_purge.intents where workspace_id=wid;
 delete from public.wow_workspaces where id=wid;
 insert into public.wow_platform_company_deletion_log(workspace_id,company_name,actor_id) values(wid,ws.name,p_user);
 return jsonb_build_object('workspaceId',wid,'deleted',true);
end $purge$;
revoke all on function wow_purge.company(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

-- Preserve every other service action and the original service ACL.
do $install$
declare definition text; start_pos integer; end_pos integer; marker text;
begin
 definition=pg_get_functiondef('public.wow_platform_service(uuid,uuid,text,jsonb)'::regprocedure);
 marker=' elsif p_action in (''company.deletePreview'',''company.deleteEmpty'') then';
 start_pos=strpos(definition,marker);
 end_pos=strpos(definition,' elsif p_action=''company.list'' then');
 if start_pos=0 or end_pos<=start_pos then raise exception 'Unexpected platform service definition';end if;
 execute left(definition,start_pos-1)||marker||E'\n   return wow_purge.company(p_user,p_session,p_action,p_data);\n'||substr(definition,end_pos);

 -- A transaction-local marker alone cannot authorize an ordinary caller to bypass a guard.
 marker='if tg_op in (''UPDATE'',''DELETE'') and old.role=';
 definition=pg_get_functiondef('public.wow_guard_account()'::regprocedure);
 if strpos(definition,'wow_purge.intents')=0 then
   if strpos(definition,marker)=0 then raise exception 'Unexpected account guard';end if;
   execute replace(definition,marker,
     'if tg_op=''DELETE'' and current_setting(''wow_purge.workspace'',true)=old.workspace_id::text
        and exists(select from wow_purge.intents where workspace_id=old.workspace_id) then return old;end if;
      '||marker);
 end if;
 marker='if tg_op in (''UPDATE'',''DELETE'') and old.store=';
 definition=pg_get_functiondef('wow_fin.guard_mirror()'::regprocedure);
 if strpos(definition,'wow_purge.intents')=0 then
   if strpos(definition,marker)=0 then raise exception 'Unexpected finance mirror guard';end if;
   execute replace(definition,marker,
     'if tg_op=''DELETE'' and current_setting(''wow_purge.workspace'',true)=old.workspace_id::text then
        if exists(select from wow_purge.intents where workspace_id=old.workspace_id) then return old; end if;
      end if;
      '||marker);
 end if;
end $install$;




-- Source: modules/platform-storage-inventory.sql


-- Exposed only through the service-role inspection RPC after founder verification.
create or replace function public.wow_platform_storage_inventory(p_user uuid,p_session uuid,p_workspace uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $inventory$
declare
 company public.wow_workspaces;
 inventory jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_workspace is null or p_offset is null or p_offset<0 or p_offset>2147483600 then
   raise exception 'INVALID_REQUEST';
 end if;
 select * into company from public.wow_workspaces where id=p_workspace;
 if not found then raise exception 'COMPANY_NOT_FOUND'; end if;
 insert into public.wow_platform_inspection_audit(actor_id,workspace_id,section) values(p_user,p_workspace,'storage');
 with physical as (
   select o.name as path,o.created_at,o.updated_at,o.metadata,
     case when o.name like 'companies/%' then substr(o.name,length(split_part(o.name,'/',2))+12) else o.name end as logical_path
   from storage.objects o
   where o.bucket_id='mark-robot-private' and (
     o.name like p_workspace::text||'/%' or o.name like 'chat/'||p_workspace::text||'/%' or o.name like 'files/'||p_workspace::text||'/%'
     or (o.name like 'companies/%' and right(split_part(o.name,'/',2),38)='--'||p_workspace::text)
   )
 ), scoped as materialized (
   select p.*,case when (p.metadata->>'size') ~ '^[0-9]{1,18}$' then (p.metadata->>'size')::bigint end as bytes
   from physical p where p.logical_path like p_workspace::text||'/%'
     or p.logical_path like 'chat/'||p_workspace::text||'/%' or p.logical_path like 'files/'||p_workspace::text||'/%'
 ), page as (
   select * from scoped order by updated_at desc nulls last,path limit 40 offset p_offset
 ), rows as (
   select p.path, p.created_at as "createdAt",p.updated_at as "updatedAt",p.bytes,
     case when p.logical_path like 'chat/%' then 'chat' when g.id is not null or split_part(p.logical_path,'/',2)='gallery' then 'gallery'
       when p.logical_path like 'files/%' then 'files' else 'media' end as source,
     coalesce(nullif(a.name,''),nullif(f.name,''),case when leaf.filename !~* '^(?:[0-9a-f-]{32,}|[0-9a-f]{64})(?:[.][a-z0-9]{1,10})?$' then leaf.filename end) as name,
     coalesce(nullif(p.metadata->>'mimetype',''),a.mime,f.mime,g.content_type,m.content_type) as mime
   from page p cross join lateral (select regexp_replace(p.logical_path,'^.*/','') filename) leaf
   left join wow_collab.chat_assets a on a.workspace_id=p_workspace and a.id::text=split_part(p.logical_path,'/',4) and p.logical_path='chat/'||a.workspace_id||'/'||a.owner_id||'/'||a.id||'/'||a.digest
   left join wow_collab.files f on f.workspace_id=p_workspace and f.id::text=split_part(p.logical_path,'/',4) and p.logical_path='files/'||f.workspace_id||'/'||f.owner_id||'/'||f.id||'/'||f.digest
   left join public.wow_gallery_assets g on g.workspace_id=p_workspace and g.path in (p.logical_path,p.path)
   left join lateral (select u.content_type from public.wow_media_uploads u where u.workspace_id=p_workspace and u.storage_path in (p.logical_path,p.path) limit 1) m on true
 )
 select jsonb_build_object('readOnly',true,'workspace',jsonb_build_object('id',company.id,'name',company.name),'section','storage','offset',p_offset,
     'total',(select count(*) from scoped),'totalBytes',(select coalesce(sum(bytes),0) from scoped),
     'unknownSizes',(select count(*) from scoped where bytes is null),
     'items',coalesce((select jsonb_agg(to_jsonb(r) order by r."updatedAt" desc nulls last,r.path) from rows r),'[]'::jsonb)) into inventory;
 return inventory;
end $inventory$;
revoke all on function public.wow_platform_storage_inventory(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;

-- Preserve existing inspector sections and service ACLs.
do $install$
declare definition text; marker constant text='perform public.wow_platform_require(p_user,p_session);';
begin
 definition=pg_get_functiondef('public.wow_platform_inspect(uuid,uuid,uuid,text,integer)'::regprocedure);
 if strpos(definition,'public.wow_platform_storage_inventory')=0 then
   if strpos(definition,marker)=0 then raise exception 'Unexpected inspector definition';end if;
   execute replace(definition,marker,'if p_section=''storage'' then return public.wow_platform_storage_inventory(p_user,p_session,p_workspace,p_offset); end if; '||marker);
 end if;
end $install$;



-- Source: modules/company-storage-folders.sql

create schema if not exists wow_storage_company;
revoke all on schema wow_storage_company from public,anon,authenticated;

-- S3-compatible object keys are ASCII. Keep the original display name in wow_workspaces.
create or replace function wow_storage_company.slug(display_name text) returns text
language plpgsql immutable strict set search_path='' as $slug$
declare
 label text:=normalize(display_name,NFKD);
 pair text[];
begin
 foreach pair slice 1 in array array[
   ['حسين','Hussein'],['الجاسم','al-Jassem'],['محمد','Mohammad'],['مارك','Mark'],['ربوت','Robot'],['روبوت','Robot'],
   ['ش','sh'],['خ','kh'],['غ','gh'],['ث','th'],['ذ','dh'],['ظ','z'],['ؤ','w'],['ئ','y'],['ة','a'],
   ['ß','ss'],['Æ','AE'],['æ','ae'],['Œ','OE'],['œ','oe'],['ı','i'],['Ł','L'],['ł','l']
 ] loop label:=replace(label,pair[1],pair[2]);end loop;
 label:=translate(label,'ابتجحدرزسصضطعفقكلمنهويىء','abtjhdrzssdtafqklmnhwyaa');
 -- Remove canonical combining marks after decomposing accented Turkish and European letters.
 label:=regexp_replace(label,U&'[\0300-\036f\064b-\065f\0670]','','g');
 label:=trim(both '-' from regexp_replace(label,'[^a-zA-Z0-9]+','-','g'));
 return coalesce(nullif(rtrim(left(label,80),'-'),''),'Company');
end $slug$;

create or replace function wow_storage_company.folder_key(wid uuid, display_name text) returns text
language sql immutable strict set search_path='' as $$
 select 'companies/'||wow_storage_company.slug(display_name)||'--'||wid::text
$$;
create table if not exists wow_storage_company.folder_history(
 folder text primary key,
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 activated_at timestamptz not null default now()
);
create index if not exists wow_storage_company_folder_owner on wow_storage_company.folder_history(workspace_id,folder);
alter table wow_storage_company.folder_history enable row level security;
revoke all on wow_storage_company.folder_history from public,anon,authenticated;
create or replace function wow_storage_company.remember() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into wow_storage_company.folder_history(folder,workspace_id) values(wow_storage_company.folder_key(new.id,new.name),new.id)
 on conflict(folder) do update set activated_at=now();
 return new;
end $$;
drop trigger if exists wow_remember_storage_folder on public.wow_workspaces;
create trigger wow_remember_storage_folder after insert or update of name on public.wow_workspaces
for each row execute function wow_storage_company.remember();
insert into wow_storage_company.folder_history(folder,workspace_id)
select wow_storage_company.folder_key(id,name),id from public.wow_workspaces on conflict(folder) do nothing;
create or replace function wow_storage_company.folder(wid uuid) returns text
language sql stable set search_path='' as $$
 select wow_storage_company.folder_key(id,name) from public.wow_workspaces where id=wid
$$;
create or replace function wow_storage_company.folders(wid uuid) returns setof text
language sql stable set search_path='' as $$
 select folder from wow_storage_company.folder_history where workspace_id=wid
$$;

create or replace function wow_storage_company.owner(path text) returns uuid
language plpgsql immutable strict set search_path='' as $$
declare
 parts text[]:=string_to_array(path,'/');
 wid text;
 outer_id text;
 uuid_pattern constant text:='^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
begin
 if length(path)>1024 or path~'[[:cntrl:]]' or strpos(path,chr(92))>0 or parts && array['','.','..'] then return null;end if;
 if parts[1]='companies' then
   if cardinality(parts)<3 or parts[2]!~'^[a-zA-Z0-9][a-zA-Z0-9_-]{0,100}--[0-9a-f-]{36}$' then return null;end if;
   outer_id:=right(parts[2],36);
   if outer_id!~uuid_pattern then return null;end if;
   parts:=parts[3:cardinality(parts)];
   if parts=array['.keep'] then return outer_id::uuid;end if;
 end if;
 if cardinality(parts)>=3 and parts[1] in ('chat','files') then wid:=parts[2];
 elsif cardinality(parts)>=2 then wid:=parts[1];
 else return null;end if;
 if wid!~uuid_pattern or (outer_id is not null and outer_id<>wid) then return null;end if;
 return wid::uuid;
end $$;
create or replace function wow_storage_company.canonical(path text) returns text
language sql immutable strict set search_path='' as $$
 select case when wow_storage_company.owner(path) is null then null
   when starts_with(path,'companies/') then nullif(substr(path,length(split_part(path,'/',2))+12),'.keep')
   else path end
$$;

create or replace function public.wow_company_storage_resolve(p_path text,p_mode text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 wid uuid:=wow_storage_company.owner(p_path);
 current_key text;
 existing text[];
begin
 if wid is null or wow_storage_company.canonical(p_path) is distinct from p_path or p_mode not in ('read','write','maintenance') or p_mode is null then
   raise exception 'INVALID_STORAGE_PATH';
 end if;
 current_key:=wow_storage_company.folder(wid)||'/'||p_path;
 if current_key is null then raise exception 'COMPANY_NOT_FOUND';end if;
 select array_agg(keys.key order by (keys.key=current_key) desc,keys.key) into existing
 from (select p_path as key union all select f||'/'||p_path from wow_storage_company.folders(wid) f) keys
 join storage.objects o on o.bucket_id='mark-robot-private' and o.name=keys.key;
 return jsonb_build_object('path',coalesce(existing[1],current_key))
   ||case when p_mode='maintenance' then jsonb_build_object('paths',coalesce(existing,array[]::text[])) else '{}'::jsonb end;
end $$;
revoke all on function public.wow_company_storage_resolve(text,text) from public,anon,authenticated;
grant execute on function public.wow_company_storage_resolve(text,text) to service_role;

-- A destination must be older than the longest issued signed URL (300 seconds)
-- before a worker may retire the original. Its bytes are verified on every retirement.
create or replace function public.wow_company_storage_jobs() returns jsonb
language sql stable security definer set search_path='' as $$
 with active as materialized (
   select w.id,wow_storage_company.folder_key(w.id,w.name) folder from public.wow_workspaces w
   where not exists(select from wow_purge.intents pending where pending.workspace_id=w.id)
 ), candidates as (
   select a.id,null::text source,a.folder||'/.keep' destination from active a
   where not exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=a.folder||'/.keep')
   union all
   select a.id,o.name,a.folder||'/'||coalesce(wow_storage_company.canonical(o.name),'.keep') from active a
   cross join lateral (
     select a.id::text root union all select 'chat/'||a.id::text union all select 'files/'||a.id::text
     union all select f from wow_storage_company.folders(a.id) f where f<>a.folder
   ) old
   join storage.objects o on o.bucket_id='mark-robot-private'
     and o.name collate "C">=old.root||'/' and o.name collate "C"<old.root||'0'
   where wow_storage_company.owner(o.name)=a.id
 ), batch as (
   select c.*,d.name is not null as ready from candidates c
   left join storage.objects d on d.bucket_id='mark-robot-private' and d.name=c.destination
   join wow_storage_company.folder_history h on h.folder=split_part(c.destination,'/',1)||'/'||split_part(c.destination,'/',2)
   where d.name is null or (c.source is not null and greatest(d.created_at,h.activated_at) < now()-interval '6 minutes')
   order by (d.name is not null),c.id,c.source nulls first limit 5
 )
 select jsonb_build_object('jobs',coalesce(jsonb_agg(jsonb_build_object(
   'workspaceId',id,'source',source,'destination',destination,'readyToRetire',ready)), '[]'::jsonb)) from batch
$$;
revoke all on function public.wow_company_storage_jobs() from public,anon,authenticated;
grant execute on function public.wow_company_storage_jobs() to service_role;
revoke all on all functions in schema wow_storage_company from public,anon,authenticated;



-- Source: modules/company-storage-consumers.sql
-- Install after the company folder registry and the confirmed-company purge.
-- All application row handles and logical keys remain stable.
alter table wow_purge.intents add column if not exists requires_linked_confirmation boolean not null default true;

create or replace function wow_storage_company.object_present(logical_key text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select from (
      select logical_key as path
      union all
      select h.root||'/'||logical_key
      from wow_storage_company.folders(wow_storage_company.owner(logical_key)) h(root)
    ) keys
    join storage.objects o on o.bucket_id='mark-robot-private' and o.name collate "C"=keys.path collate "C"
  )
$$;

create or replace function wow_storage_company.purge_batch(wid uuid)
returns table(path text,marker boolean) language sql stable security definer set search_path='' as $$
  with roots as (
    select wid::text as root,false as named
    union all select 'chat/'||wid::text,false
    union all select 'files/'||wid::text,false
    union all select h.root,true from wow_storage_company.folders(wid) h(root)
  )
  select page.name, roots.named and page.name=roots.root||'/.keep' as marker
  from roots cross join lateral (
    select o.name from storage.objects o where o.bucket_id='mark-robot-private'
      and o.name collate "C" >= (roots.root||'/') collate "C"
      and o.name collate "C" < (roots.root||'0') collate "C"
      and wow_storage_company.owner(o.name)=wid
    order by o.name collate "C" limit 20
  ) page
  order by marker, page.name collate "C" limit 20
$$;
revoke all on function wow_storage_company.object_present(text),wow_storage_company.purge_batch(uuid)
 from public,anon,authenticated,service_role;

-- Transform only known source fragments so independently updated business logic and grants
-- are preserved. Fail this migration atomically if a future source version needs review.
do $compat$
declare
  change record;
  definition text;
begin
  for change in select * from (values
    ('public.wow_files_service(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.file_path(f))$before$,$after$wow_storage_company.object_present(wow_collab.file_path(f))$after$),
    ('public.wow_chat_service(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.asset_path(b))$before$,$after$wow_storage_company.object_present(wow_collab.asset_path(b))$after$),
    ('public.wow_storage_maintenance(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=target.path)$before$,$after$wow_storage_company.object_present(target.path)$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$ pending boolean;$before$,$after$ pending boolean;
 has_content boolean;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$select exists(select from wow_purge.intents where workspace_id=wid) into pending;$before$,$after$select coalesce(bool_or(i.requires_linked_confirmation),false) into pending from wow_purge.intents i where i.workspace_id=wid;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$ select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket_id,'path',name) order by name),'[]') into objects
 from (select bucket_id,name from storage.objects
       where bucket_id='mark-robot-private' and
        (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%')
       order by name limit 20) batch;
 -- Unexpected workspace paths require manual inspection. Never remove another tenant's objects.
 select exists(select from storage.objects where wid::text=any(string_to_array(name,'/')) and
   not (bucket_id='mark-robot-private' and (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%'))) into unknown_storage;
$before$,$after$ select coalesce(jsonb_agg(jsonb_build_object('bucket','mark-robot-private','path',b.path) order by b.path),'[]'::jsonb),
        coalesce(bool_or(not b.marker),false)
   into objects,has_content
 from wow_storage_company.purge_batch(wid) b;
 -- Guards against unknown key shapes, cross-tenant aliases and misplaced objects. This
 -- conservative fallback deliberately checks unowned objects outside the standard roots.
 select exists(select from storage.objects o
   where (wid::text=any(string_to_array(o.name,'/'))
          or (split_part(o.name,'/',1)='companies' and right(split_part(o.name,'/',2),38)='--'||wid::text))
     and not (o.bucket_id='mark-robot-private' and wow_storage_company.owner(o.name) is not distinct from wid
       and (split_part(o.name,'/',1)<>'companies' or
          exists(select from wow_storage_company.folders(wid) f(root) where f.root=split_part(o.name,'/',1)||'/'||split_part(o.name,'/',2)))))
   into unknown_storage;
$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$linked=pending or cardinality(account_ids)>0 or jsonb_array_length(objects)>0;$before$,$after$linked=pending or cardinality(account_ids)>0 or has_content;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$or fk.ns='wow_purge' then continue;$before$,$after$or fk.ns='wow_purge' or (fk.ns='wow_storage_company' and fk.rel='folder_history') then continue;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$insert into wow_purge.intents(workspace_id,actor_id) values(wid,p_user) on conflict(workspace_id) do nothing;$before$,$after$insert into wow_purge.intents as i(workspace_id,actor_id,requires_linked_confirmation)
   values(wid,p_user,linked) on conflict(workspace_id) do update
   set requires_linked_confirmation=i.requires_linked_confirmation or excluded.requires_linked_confirmation;$after$)
  ) patch(signature,old_fragment,new_fragment)
  loop
    definition=pg_get_functiondef(change.signature);
    if strpos(definition,change.new_fragment)>0 then continue; end if;
    if strpos(definition,change.old_fragment)=0 or
       strpos(substr(definition,strpos(definition,change.old_fragment)+length(change.old_fragment)),change.old_fragment)>0 then
      raise exception 'Unexpected source for %; refusing partial storage compatibility patch',change.signature;
    end if;
    execute replace(definition,change.old_fragment,change.new_fragment);
  end loop;
end $compat$;



-- Source: modules/company-creation-plan.sql

alter table wow_limits.subscriptions add column if not exists creation_terms jsonb;
-- The first assignment and the setup claim are written in one database transaction.
create or replace function wow_limits.create_company_with_plan(p_user uuid,p_session uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $create$
declare
 choice jsonb=p_data->'subscription'; mode text=choice->>'mode'; plan wow_limits.plans;
 days integer; wid uuid; plan_id uuid; claimed uuid; receipt jsonb; saved jsonb;
 start_at timestamptz=transaction_timestamp(); end_at timestamptz;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(choice) is distinct from 'object' or mode is null or mode not in ('paid','trial')
    or (choice->>'planId') is null or (choice->>'planId') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
    or jsonb_typeof(choice->'durationDays') is distinct from 'number' or (choice->>'durationDays') !~ '^[1-9][0-9]{0,4}$'
    or jsonb_typeof(choice->'planVersion') is distinct from 'number' or (choice->>'planVersion') !~ '^[1-9][0-9]{0,9}$'
    or (p_data->>'claimHash') is null or (p_data->>'claimHash') !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_LIMITS';end if;
 plan_id=(choice->>'planId')::uuid;days=(choice->>'durationDays')::integer;
 if days>36500 then raise exception 'INVALID_LIMITS';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_data->>'claimHash',0));
 select workspace_id into claimed from public.wow_setup_claims where token_hash=p_data->>'claimHash';
 receipt=public.wow_platform_service(p_user,p_session,'company.create',p_data-'subscription');
 wid=(receipt->>'workspaceId')::uuid;
 if claimed is not null then
   select creation_terms into saved from wow_limits.subscriptions where workspace_id=wid;
   if saved is null or saved->>'mode'<>mode or saved->>'planId'<>plan_id::text or saved->>'planVersion'<>choice->>'planVersion' or saved->>'durationDays'<>days::text then raise exception 'CONFLICT';end if;
   return receipt||jsonb_build_object('subscription',saved);
 end if;
 select * into plan from wow_limits.plans p where p.id=plan_id for share;
 if not found then raise exception 'PLAN_NOT_FOUND';end if;
 if plan.version::text<>choice->>'planVersion' then raise exception 'CONFLICT';end if;
 if mode='paid' and plan.duration_days is not null and days<>plan.duration_days then raise exception 'INVALID_LIMITS';end if;
 end_at=start_at+(days*interval '24 hours');
 perform public.wow_platform_limits(p_user,p_session,'platform.limits.set',jsonb_build_object('workspaceId',wid,'planId',plan.id,'expiresAt',end_at,'version',0));
 saved=jsonb_build_object('mode',mode,'planId',plan.id,'planVersion',plan.version,'name',plan.name,'durationDays',days,'startsAt',start_at,'expiresAt',end_at,
   'price',case when mode='trial' then 0 else plan.price end,'currency',plan.currency);
 update wow_limits.subscriptions set creation_terms=saved where workspace_id=wid;
 return receipt||jsonb_build_object('subscription',saved);
end $create$;
revoke all on function wow_limits.create_company_with_plan(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

do $install$
declare def text; marker constant text='if p_action=''company.create'' then';
begin
 def=pg_get_functiondef('public.wow_platform_service(uuid,uuid,text,jsonb)'::regprocedure);
 if strpos(def,'wow_limits.create_company_with_plan')=0 then
   if strpos(def,marker)=0 then raise exception 'Unexpected platform service definition';end if;
   execute replace(def,marker,marker||' if p_data ? ''subscription'' then return wow_limits.create_company_with_plan(p_user,p_session,p_data); end if;');
 end if;
end $install$;


create or replace function public.wow_platform_subscription_summary(p_user uuid,p_session uuid,p_workspaces uuid[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);
  if p_workspaces is null or cardinality(p_workspaces)>50 or array_position(p_workspaces,null) is not null then
    raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'workspaceId',q.id,'planId',q.plan_id,'planName',q.plan_name,'durationDays',q.duration_days,
    'subscriptionType',q.subscription_type,'startsAt',q.starts_at,'expiresAt',q.expires_at,'version',q.version,'hasSubscription',q.plan_id is not null)
    order by q.name,q.id),'[]'::jsonb) into result
  from (
    select w.id,w.name,s.plan_id,s.expires_at,s.version,p.name as plan_name,
      case when s.creation_terms->>'planId'=s.plan_id::text and (s.creation_terms->>'expiresAt')::timestamptz=s.expires_at then s.creation_terms->>'mode' end as subscription_type,
      case when s.creation_terms->>'planId'=s.plan_id::text and (s.creation_terms->>'expiresAt')::timestamptz=s.expires_at then s.creation_terms->>'startsAt' end as starts_at,
      case when s.creation_terms->>'planId'=s.plan_id::text and (s.creation_terms->>'expiresAt')::timestamptz=s.expires_at then (s.creation_terms->>'durationDays')::integer else p.duration_days end as duration_days
    from (select distinct unnest(p_workspaces) id) ids
    join public.wow_workspaces w on w.id=ids.id
    left join wow_limits.subscriptions s on s.workspace_id=w.id
    left join wow_limits.plans p on p.id=s.plan_id
  ) q;
  return jsonb_build_object('subscriptions',result,'checkedAt',now());
end $$;
revoke all on function public.wow_platform_subscription_summary(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.wow_platform_subscription_summary(uuid,uuid,uuid[]) to service_role;



-- Source: modules/device-pairing.sql
-- Apply after account-installations.sql and platform-primary-owner-device.sql.

create table if not exists public.wow_pairing_codes (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 issuer uuid not null, issuer_session uuid not null, version bigint not null, workspace_id uuid not null,
 digest text not null unique, expires_at timestamptz not null, installation text
);
create table if not exists public.wow_paired_installations (
 account_id uuid references public.wow_account_installations(account_id) on delete cascade,
 digest text not null, primary key(account_id,digest)
);
alter table public.wow_pairing_codes enable row level security;
alter table public.wow_paired_installations enable row level security;
revoke all on public.wow_pairing_codes,public.wow_paired_installations from public,anon,authenticated;

create or replace function wow_limits.devices_used(wid uuid)
returns bigint language sql stable set search_path='' as $$
 select greatest(count(*) - case when coalesce(bool_or(a.role='owner'),false) then 1 else 0 end,0)
 + (select count(*) from public.wow_paired_installations p join public.wow_accounts b on b.id=p.account_id where b.workspace_id=wid and b.deleted_at is null)
 from public.wow_account_installations i join public.wow_accounts a on a.id=i.account_id
 where a.workspace_id=wid and a.deleted_at is null;
$$;

create or replace function public.wow_device_pairing(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid:=(p_data->>'accountId')::uuid; uid uuid:=(p_data->>'userId')::uuid;
 sid uuid:=(p_data->>'sessionId')::uuid; ctx jsonb; a public.wow_accounts; g public.wow_pairing_codes;
 h text:=p_data->>'digest'; device text:=p_data->>'installation'; email text;
begin
 if h is null or h !~ '^[0-9a-f]{64}$' then raise exception 'ACCESS_DENIED';end if;
 if p_action='claim' then
  select * into g from public.wow_pairing_codes where digest=h and expires_at>clock_timestamp() and installation is null for update;
  if g.account_id is null or device is null or device !~ '^[0-9a-f]{64}$' or target is distinct from g.account_id then raise exception 'ACCESS_DENIED';end if;
  uid=g.issuer;sid=g.issuer_session;
 elsif p_action<>'issue' then raise exception 'ACCESS_DENIED';end if;
 ctx=public.wow_actor(uid,sid,null,false,false);
 select * into a from public.wow_accounts where id=target and workspace_id=(ctx->>'workspaceId')::uuid and status='active' and deleted_at is null;
 if ctx->'account'->>'role' is distinct from 'owner' or a.id is null or a.role='customer' or (a.role='owner' and a.id<>uid)
  or (a.id<>uid and exists(select from public.wow_platform_owners where user_id=a.id and active))
  or (a.expires_at is not null and a.expires_at<=now()) then raise exception 'ACCESS_DENIED';end if;
 if p_action='issue' then
  insert into public.wow_pairing_codes values(a.id,uid,sid,a.session_version,a.workspace_id,h,now()+interval '2 minutes',null)
  on conflict(account_id) do update set issuer=excluded.issuer,issuer_session=excluded.issuer_session,version=excluded.version,
    workspace_id=excluded.workspace_id,digest=excluded.digest,expires_at=excluded.expires_at,installation=null;
  insert into public.wow_audit(workspace_id,actor_id,action,target_id) values(a.workspace_id,uid,'device.pairing_issued',a.id::text);
  return jsonb_build_object('workspaceId',a.workspace_id);
 end if;
 if a.workspace_id is distinct from (p_data->>'workspaceId')::uuid or a.session_version<>g.version then raise exception 'ACCESS_DENIED';end if;
 select u.email into email from auth.users u where u.id=a.id and u.email=a.login_email and u.deleted_at is null and not coalesce(u.is_anonymous,false);
 if email is null then raise exception 'ACCESS_DENIED';end if;
 update public.wow_pairing_codes set installation=device where digest=h;
 return jsonb_build_object('email',email);
end $$;

do $$ begin
 if to_regprocedure('public.wow_primary_device_session(text,jsonb)') is null then
  alter function public.wow_device_session(text,jsonb) rename to wow_primary_device_session;
 end if;
end $$;
create or replace function public.wow_device_session(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=(p_data->>'userId')::uuid; device text:=p_data->>'installationHash'; grant_hash text:=p_data->>'pairingDigest';
 a public.wow_accounts; binding public.wow_account_installations; g public.wow_pairing_codes; sub wow_limits.subscriptions; cap integer; result jsonb;
begin
 if p_action not in('session.open','session.snapshot') then raise exception 'ACCESS_DENIED';end if;
 if grant_hash is null and not exists(select from public.wow_paired_installations where account_id=uid and digest=device) then
  return public.wow_primary_device_session(p_action,p_data);
 end if;
 select * into a from public.wow_accounts where id=uid;
 perform 1 from public.wow_workspaces where id=a.workspace_id for share;
 select * into a from public.wow_accounts where id=uid for update;
 select * into binding from public.wow_account_installations where account_id=uid;
 if binding.blocked or a.id is null or coalesce((p_data->>'founderOnly')::boolean,false) or p_data->>'activationWorkspace' is not null then raise exception 'ACCESS_DENIED';end if;
 if grant_hash is not null then
  delete from public.wow_pairing_codes where digest=grant_hash and installation=device and account_id=uid and version=a.session_version
    and workspace_id=a.workspace_id and expires_at>clock_timestamp() returning * into g;
  if g.account_id is null or p_action<>'session.open' then raise exception 'ACCESS_DENIED';end if;
  perform public.wow_actor(g.issuer,g.issuer_session,null,false,false);
  if binding.account_id is null or binding.digest=device then return public.wow_primary_device_session(p_action,p_data);end if;
  perform pg_advisory_xact_lock(hashtextextended('wow-plan-phone:'||a.workspace_id::text,0));
  insert into public.wow_paired_installations values(uid,device) on conflict do nothing;
  if found then
   select * into sub from wow_limits.subscriptions where workspace_id=a.workspace_id;
   select device_limit into cap from wow_limits.plans where id=sub.plan_id;
   if sub.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
   if cap is not null and wow_limits.devices_used(a.workspace_id)>cap+coalesce(sub.extra_devices,0) then raise exception 'DEVICE_LIMIT_REACHED';end if;
  end if;
 elsif not exists(select from public.wow_paired_installations where account_id=uid and digest=device) then raise exception 'ACCESS_DENIED';end if;
 result=public.wow_service(p_action,p_data);
 return result;
end $$;
revoke all on function public.wow_device_pairing(text,jsonb),public.wow_device_session(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_device_pairing(text,jsonb),public.wow_device_session(text,jsonb) to service_role;



-- Source: modules/platform-account-password.sql
-- Founder password assignment never sends or stores a password in PostgreSQL.
-- Revoke application sessions before the Edge function updates Supabase Auth.

create table if not exists public.wow_password_rotations (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 actor_id uuid not null,operation_id uuid not null unique,session_version bigint not null,preserved_session uuid,
 outcome text not null check(outcome in ('pending','unconfirmed','changed','rejected')),
 started_at timestamptz not null default clock_timestamp(),finished_at timestamptz
);
alter table public.wow_password_rotations enable row level security;
revoke all on public.wow_password_rotations from public,anon,authenticated;

-- Internal only: the caller already holds the workspace/account locks and has
-- authorized the password mutation. Unknown provider outcomes stay fenced.
create or replace function public.wow_password_rotation_begin(p_actor uuid,p_account uuid,p_preserved_session uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.wow_accounts; op uuid=gen_random_uuid();
begin
 select * into a from public.wow_accounts where id=p_account for update;
 if a.id is null then raise exception 'ACCOUNT_NOT_FOUND';end if;
 if p_preserved_session is not null and (p_actor<>p_account or not exists(select from public.wow_sessions
   where account_id=p_account and session_id=p_preserved_session and closed_at is null and session_version=a.session_version)) then
  raise exception 'ACCESS_DENIED';end if;
 if exists(select from public.wow_password_rotations where account_id=a.id and outcome in ('pending','unconfirmed')) then
  raise exception 'PASSWORD_RESET_PENDING';end if;
 insert into public.wow_password_rotations(account_id,workspace_id,actor_id,operation_id,session_version,preserved_session,outcome)
 values(a.id,a.workspace_id,p_actor,op,a.session_version,p_preserved_session,'pending') on conflict(account_id) do update
 set actor_id=excluded.actor_id,operation_id=excluded.operation_id,session_version=excluded.session_version,
     preserved_session=excluded.preserved_session,outcome='pending',started_at=clock_timestamp(),finished_at=null;
 update public.wow_sessions set closed_at=now() where account_id=a.id and closed_at is null and session_id is distinct from p_preserved_session;
 return jsonb_build_object('workspaceId',a.workspace_id,'accountId',a.id,'operationId',op,'sessionVersion',a.session_version);
end $$;
revoke all on function public.wow_password_rotation_begin(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- Capture before password/OTP verification, never from incoming JSON. A login
-- begun before a rotation cannot later adopt its new application session epoch.
create or replace function public.wow_password_login_version(p_user uuid)
returns bigint language plpgsql stable security definer set search_path='' as $$
declare version bigint;
begin
 if exists(select from public.wow_password_rotations where account_id=p_user and outcome in ('pending','unconfirmed')) then
  raise exception 'PASSWORD_RESET_PENDING';end if;
 select session_version into version from public.wow_accounts where id=p_user and deleted_at is null;
 if version is null then raise exception 'AUTH_REQUIRED';end if;
 return version;
end $$;
revoke all on function public.wow_password_login_version(uuid) from public,anon,authenticated;
grant execute on function public.wow_password_login_version(uuid) to service_role;

create or replace function public.wow_password_session_guard(p_user uuid,p_version bigint)
returns void language plpgsql security definer set search_path='' as $$
declare r public.wow_password_rotations; wid uuid;
begin
 -- Hold the same workspace/account locks through session.open. This also fences
 -- an old Edge request racing the account's first-ever password rotation.
 select workspace_id into wid from public.wow_accounts where id=p_user;
 perform 1 from public.wow_workspaces where id=wid for share;
 perform 1 from public.wow_accounts where id=p_user for share;
 select * into r from public.wow_password_rotations where account_id=p_user;
 if not found then return;end if;
 if r.outcome in ('pending','unconfirmed') then raise exception 'PASSWORD_RESET_PENDING';end if;
 if p_version is null or p_version is distinct from (select session_version from public.wow_accounts where id=p_user) then
  raise exception 'SESSION_REVOKED';end if;
end $$;
revoke all on function public.wow_password_session_guard(uuid,bigint) from public,anon,authenticated,service_role;

-- Finalization is bound to a server-issued receipt, never a browser claim of
-- provider success. Retrying the same confirmed outcome is idempotent.
create or replace function public.wow_password_rotation_complete(
 p_actor uuid,p_workspace uuid,p_account uuid,p_operation uuid,p_outcome text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.wow_password_rotations; version bigint; preserved uuid;
begin
 if p_outcome is null or p_outcome not in ('changed','rejected','unconfirmed') then raise exception 'INVALID_REQUEST';end if;
 perform 1 from public.wow_workspaces where id=p_workspace for update;
 select session_version into version from public.wow_accounts where id=p_account and workspace_id=p_workspace for update;
 select * into r from public.wow_password_rotations where account_id=p_account and workspace_id=p_workspace
   and actor_id=p_actor and operation_id=p_operation for update;
 if not found then raise exception 'ACCESS_DENIED';end if;
 if r.outcome in ('changed','rejected') then
  if r.outcome<>p_outcome then raise exception 'CONFLICT';end if;
 elsif r.outcome is distinct from p_outcome then
  -- A concurrent role/status change or explicit session revocation remains
  -- authoritative. Preserve only the exact live session and epoch we began with.
  if p_outcome in ('changed','rejected') and version=r.session_version and exists(select from public.wow_sessions
    where account_id=p_account and session_id=r.preserved_session and closed_at is null and session_version=r.session_version) then
   preserved=r.preserved_session;
  end if;
  update public.wow_accounts set session_version=session_version+1 where id=p_account;
  update public.wow_sessions set closed_at=now() where account_id=p_account and closed_at is null
    and session_id is distinct from preserved;
  if preserved is not null then
   update public.wow_sessions set session_version=(select session_version from public.wow_accounts where id=p_account)
    where account_id=p_account and session_id=preserved and closed_at is null;
  end if;
  update public.wow_password_rotations set outcome=p_outcome,
   finished_at=case when p_outcome in ('changed','rejected') then clock_timestamp() end where account_id=p_account;
  insert into public.wow_audit(workspace_id,actor_id,target_id,action)
   values(p_workspace,p_actor,p_account::text,'account.password_rotation_'||p_outcome);
 end if;
 return jsonb_build_object('workspaceId',p_workspace,'accountId',p_account,'operationId',p_operation,
   'completed',p_outcome in ('changed','rejected'));
end $$;
revoke all on function public.wow_password_rotation_complete(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_password_rotation_complete(uuid,uuid,uuid,uuid,text) to service_role;

create or replace function public.wow_platform_account_password(
 p_user uuid,p_session uuid,p_workspace uuid,p_account uuid,p_confirmed boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target public.wow_accounts;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_workspace is null or p_account is null or p_confirmed is distinct from true then
   raise exception using message='INVALID_REQUEST',errcode='P0001';end if;

 -- Follow the normal workspace/account lock order and bind the immutable target identity.
 perform 1 from public.wow_workspaces where id=p_workspace and status='active' for update;
 if not found then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
 select * into target from public.wow_accounts where id=p_account and workspace_id=p_workspace for update;
 if not found or target.id=p_user or target.role='customer' or target.status not in ('active','suspended') or
   target.deleted_at is not null or target.expires_at<=now() or
   exists(select 1 from public.wow_platform_owners where user_id=target.id) then
   raise exception using message='ACCESS_DENIED',errcode='P0001';end if;

 -- A still-valid Auth JWT alone is insufficient after application-level revocation.
 perform public.wow_platform_require(p_user,p_session);
 if not exists(select 1 from public.wow_accounts a join public.wow_sessions s on s.account_id=a.id
   join public.wow_workspaces w on w.id=a.workspace_id
   where a.id=p_user and w.status='active' and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
     and s.session_id=p_session and s.closed_at is null and s.session_version=a.session_version
     and (a.role='owner' or (s.started_at>now()-interval '8 hours' and s.last_active_at>now()-interval '30 minutes'))) or
   not exists(select 1 from auth.users u where u.id=target.id and u.email=target.login_email
     and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)) then
   raise exception using message='ACCESS_DENIED',errcode='P0001';end if;

 -- The epoch trigger also deactivates push subscriptions. Account status, approval
 -- and device bindings are preserved. Provider failure must not restore old sessions.
 update public.wow_accounts set session_version=session_version+1 where id=target.id;
 update public.wow_sessions set closed_at=now() where account_id=target.id and closed_at is null;
 insert into public.wow_audit(workspace_id,actor_id,target_id,action)
 values(p_workspace,p_user,target.id::text,'platform.account.password_reset_requested');
 insert into public.wow_platform_company_audit(actor_id,workspace_id,action)
 values(p_user,p_workspace,'account_password_reset_requested');
 return public.wow_password_rotation_begin(p_user,target.id);
end $$;
revoke all on function public.wow_platform_account_password(uuid,uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.wow_platform_account_password(uuid,uuid,uuid,uuid,boolean) to service_role;

-- Recovery shares the provider-write fence while preserving its original
-- owner/workspace/mailbox/version checks and single-use request semantics.
create or replace function public.wow_password_recovery_consume(p_request uuid,p_owner uuid,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;
begin
 select workspace_id into wid from public.wow_accounts where id=p_owner;
 perform 1 from public.wow_workspaces where id=wid for update;
 perform 1 from public.wow_accounts where id=p_owner for update;
 perform set_config('wow.password_recovery_protocol','1',true);
 if not public.wow_owner_recovery_consume(p_request,p_owner,p_email) then return null;end if;
 return public.wow_password_rotation_begin(p_owner,p_owner);
end $$;
revoke all on function public.wow_password_recovery_consume(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_password_recovery_consume(uuid,uuid,text) to service_role;
revoke execute on function public.wow_owner_recovery_consume(uuid,uuid,text) from service_role;

-- Preserve installed wow_service logic and fail on unfamiliar source. The
-- session guard also blocks late old Edge requests that omit the login fence.
do $compat$
declare change record; definition text;
begin
 for change in select * from (values
  ('public.wow_service(text,jsonb)'::regprocedure,$before$  if p_action='session.open' then
$before$,$after$  if p_action='session.open' then
    perform public.wow_password_session_guard(uid,(p_data->>'expectedSessionVersion')::bigint);
$after$),
  ('public.wow_service(text,jsonb)'::regprocedure,$before$  if p_action='accounts.passwordBegin' then return '{}'; end if;$before$,
   $after$  if p_action='accounts.passwordBegin' then
    if p_data->'passwordProtocol' is distinct from '1'::jsonb then raise exception 'SERVICE_UNAVAILABLE';end if;
    return public.wow_password_rotation_begin(uid,target_uid,case when target_uid=uid and coalesce((p_data->>'keepCurrent')::boolean,false) then sid end);
  end if;$after$),
  ('public.wow_owner_recovery_consume(uuid,uuid,text)'::regprocedure,$before$begin
 select * into r from public.wow_owner_recovery_requests$before$,$after$begin
 if current_setting('wow.password_recovery_protocol',true) is distinct from '1' then raise exception 'SERVICE_UNAVAILABLE';end if;
 select * into r from public.wow_owner_recovery_requests$after$),
  ('public.wow_customer_auth_service(text,jsonb)'::regprocedure,$before$  if r.kind='recover' then
   -- Revoke before the non-transactional provider password change, so a lost
   -- provider acknowledgement cannot leave old application sessions usable.
   update public.wow_accounts set session_version=session_version+1 where id=uid;
   update public.wow_sessions set closed_at=now() where account_id=uid and closed_at is null;
  end if;
  return jsonb_build_object('allowed',true);$before$,$after$  if r.kind='recover' then
   if p_data->'passwordProtocol' is distinct from '1'::jsonb then raise exception 'SERVICE_UNAVAILABLE';end if;
   update public.wow_accounts set session_version=session_version+1 where id=uid;
   update public.wow_sessions set closed_at=now() where account_id=uid and closed_at is null;
   return jsonb_build_object('allowed',true,'passwordRotation',public.wow_password_rotation_begin(uid,uid));
  end if;
  return jsonb_build_object('allowed',true);$after$)
 ) patch(signature,old_fragment,new_fragment)
 loop
  definition=pg_get_functiondef(change.signature);
  if strpos(definition,change.new_fragment)>0 then continue;end if;
  if strpos(definition,change.old_fragment)=0 or
   strpos(substr(definition,strpos(definition,change.old_fragment)+length(change.old_fragment)),change.old_fragment)>0 then
   raise exception 'Unexpected wow_service source; refusing partial password-session patch';end if;
  execute replace(definition,change.old_fragment,change.new_fragment);
 end loop;
end $compat$;



-- Source: modules/transactional-email.sql
-- Freeze the template version, language and digest when correspondence is first approved.
-- Previously claimed jobs retain the exact provider request covered by their idempotency key.

create or replace function wow_mail.version_email_payload()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.send_payload := new.send_payload || jsonb_build_object('format','wow-mail-v1','language',new.language);
 new.send_digest := encode(extensions.digest(convert_to(new.send_payload::text,'UTF8'),'sha256'),'hex');
 return new;
end $$;
revoke all on function wow_mail.version_email_payload() from public,anon,authenticated;
drop trigger if exists wow_mail_freeze_email_format on wow_mail.messages;
create trigger wow_mail_freeze_email_format before update of send_payload on wow_mail.messages
 for each row when (old.send_payload is null and new.send_payload is not null and new.channel='email')
 execute function wow_mail.version_email_payload();



-- Source: modules/mark-invoice.sql
-- A deliberate card action reserves each channel once. The worker recreates PDF
-- bytes only from matching saved revisions. No historical invoice is enqueued.

create table if not exists wow_mail.invoice_deliveries (
 id uuid primary key default gen_random_uuid(), workspace uuid not null references public.wow_workspaces on delete cascade,
 invoice_id jsonb not null, invoice_revision bigint not null, company_id jsonb not null, company_revision bigint not null,
 author uuid not null references public.wow_accounts on delete cascade, session_id uuid not null, epoch bigint not null,
 channel text not null check(channel in ('email','whatsapp')), destination text not null,
 status text not null default 'queued' check(status in ('queued','sending','accepted','uncertain','failed','prepare_failed','cancelled')),
 created_at timestamptz not null default now(), started_at timestamptz, receipt text,
 unique(workspace,invoice_id,channel)
);
alter table wow_mail.invoice_deliveries enable row level security;
revoke all on wow_mail.invoice_deliveries from public,anon,authenticated;
create index if not exists wow_invoice_delivery_due on wow_mail.invoice_deliveries(created_at) where status='queued';
create or replace function wow_mail.invoice_access(ctx jsonb) returns boolean language sql immutable set search_path='' as $$
 select wow_mail.can(ctx,'invoices.export') and wow_mail.can(ctx,'customers.view')
    and wow_mail.can(ctx,'communications.edit') and wow_mail.can(ctx,'communications.export');
$$;

create or replace function wow_mail.invoice_eligible(p jsonb) returns boolean language sql immutable set search_path='' as $$
 select p is not null and not exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided']) k
  where p->k='true'::jsonb) and lower(coalesce(p->>'status','')) not in ('draft','void','cancelled','canceled');
$$;
create or replace function public.wow_mark_invoice(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ctx jsonb;wid uuid;uid uuid;sid uuid;i public.wow_records;c public.wow_records;j wow_mail.invoice_deliveries;
 contact jsonb; ch text; dest text; outcome text; states jsonb='{}'; ready jsonb=p_data->'providers'; lines jsonb;
begin
 if p_action='finish' then
   if p_data->>'status' not in ('failed','accepted','uncertain','prepare_failed','cancelled') then raise exception 'INVALID_REQUEST';end if;
   update wow_mail.invoice_deliveries set status=p_data->>'status',receipt=left(p_data->>'receipt',180)
    where id=(p_data->>'id')::uuid and status='sending';
   return '{}';
 end if;
 if p_action in ('claim','recheck') then
   if p_action='claim' then
     update wow_mail.invoice_deliveries set status='uncertain' where status='sending' and started_at<now()-interval '10 minutes';
     update wow_mail.invoice_deliveries set status='cancelled' where status='queued' and created_at<now()-interval '24 hours';
     select * into j from wow_mail.invoice_deliveries d where d.status='queued'
       and (p_data->>'workspace' is null or d.workspace=(p_data->>'workspace')::uuid and d.invoice_id=p_data->'invoiceId')
       order by d.created_at,d.id for update skip locked limit 1;
   else
     select * into j from wow_mail.invoice_deliveries where id=(p_data->>'id')::uuid and status='sending' for update;
   end if;
   if j.id is null then return '{}';end if;
   begin
     ctx=public.wow_actor(j.author,j.session_id,j.epoch,false,false);
   exception when sqlstate 'P0001' then ctx=null;end;
   if ctx->>'workspaceId'=j.workspace::text and wow_mail.invoice_access(ctx)
      and not exists(select from wow_ops.settings where workspace_id=j.workspace and not enabled)
      and not exists(select from wow_limits.subscriptions where workspace_id=j.workspace and expires_at<=now()) then
     select * into i from public.wow_records where workspace_id=j.workspace and store='invoices'
       and record_id=j.invoice_id and revision=j.invoice_revision and deleted_at is null;
     select * into c from public.wow_records where workspace_id=j.workspace and store='companies'
       and record_id=j.company_id and revision=j.company_revision and deleted_at is null;
     if i.payload->'companyId'=c.record_id and wow_mail.invoice_eligible(i.payload) then
       dest=case j.channel when 'email' then wow_mail.email(c.payload->>'email') else wow_mail.phone(c.payload->>'phone') end;
     end if;
   end if;
   if dest is distinct from j.destination then
     update wow_mail.invoice_deliveries set status='cancelled' where id=j.id;return '{}';
   end if;
   if p_action='recheck' then return jsonb_build_object('valid',true);end if;
   update wow_mail.invoice_deliveries set status='sending',started_at=now() where id=j.id;
   select jsonb_agg(jsonb_build_object('name',l->'name','color',l->'color','dimensions',l->'dimensions','qty',l->'qty','priceUSD',l->'priceUSD','totalUSD',l->'totalUSD') order by ord)
    into lines from jsonb_array_elements(i.payload->'items') with ordinality item(l,ord);
   return jsonb_build_object('id',j.id,'workspace',j.workspace,'channel',j.channel,'destination',dest,
     'invoice',jsonb_build_object('issuer',(select name from public.wow_workspaces where id=j.workspace),
       'number',i.payload->>'invNo','buyer',i.payload->>'companyName','contact',i.payload->>'buyerName',
       'date',coalesce(nullif(i.payload->>'regDate',''),nullif(i.payload->>'date',''),left(i.payload->>'createdAt',10),''),
       'issuedAt',i.updated_at,'language',i.payload->>'printLang','currency',coalesce(nullif(i.payload->>'currency',''),'USD'),
       'rate',case i.payload->>'currency' when 'EUR' then i.payload->'usdEur' when 'TRY' then i.payload->'usdTry' else '1'::jsonb end,
       'lines',lines,'subtotal',i.payload->'subtotalUSD','discount',i.payload->'discountUSD','tax',i.payload->'kdvAmtUSD','total',i.payload->'grandTotal',
       'deposit',i.payload->'depositUSD','paid',i.payload->'totalPaidUSD','balance',i.payload->'remainingUSD'));
 end if;
 if p_action not in ('send','status') then raise exception 'INVALID_ACTION';end if;
 uid=(p_data->>'userId')::uuid;sid=(p_data->>'sessionId')::uuid;
 ctx=public.wow_actor(uid,sid,null,true,p_action='send');wid=(ctx->>'workspaceId')::uuid;
 if wid::text is distinct from p_data->>'workspaceId' or not wow_mail.invoice_access(ctx) then raise exception 'ACCESS_DENIED';end if;
 if exists(select from wow_ops.settings where workspace_id=wid and not enabled) then raise exception 'ACCESS_DENIED';end if;
 if exists(select from wow_limits.subscriptions where workspace_id=wid and expires_at<=now()) then raise exception 'SUBSCRIPTION_EXPIRED';end if;
 select * into i from public.wow_records where workspace_id=wid and store='invoices' and record_id=p_data->'invoiceId' and deleted_at is null;
 if i.record_id is null or not wow_mail.invoice_eligible(i.payload) then raise exception 'INVALID_INVOICE';end if;
 select * into c from public.wow_records where workspace_id=wid and store='companies' and record_id=i.payload->'companyId' and deleted_at is null;
 if c.record_id is null then raise exception 'INVALID_RECIPIENT';end if;
 if p_action='send' then
   if i.revision is distinct from (p_data->>'invoiceRevision')::bigint or c.revision is distinct from (p_data->>'companyRevision')::bigint
      or c.record_id is distinct from p_data->'companyId' or i.payload->>'invNo' is distinct from p_data->>'number'
      or i.payload->'grandTotal' is distinct from p_data->'total' then raise exception 'CONFLICT';end if;
   if nullif(btrim(i.payload->>'companyName'),'') is null or nullif(btrim(i.payload->>'invNo'),'') is null
       or jsonb_typeof(i.payload->'items') is distinct from 'array' then raise exception 'INVALID_INVOICE';end if;
   if jsonb_array_length(i.payload->'items') not between 1 and 250 then raise exception 'INVALID_INVOICE';end if;
 end if;
 contact=wow_mail.source(ctx,'company',c.record_id);
 foreach ch in array array['email','whatsapp'] loop
   select * into j from wow_mail.invoice_deliveries d where d.workspace=wid and d.invoice_id=i.record_id and d.channel=ch;
   outcome=j.status;
   -- Only definitive pre-provider cancellations or a corrected unrenderable
   -- invoice can be rearmed by another explicitly authorized card action.
   if p_action='send' and (outcome='cancelled' or outcome='prepare_failed' and j.invoice_revision<>i.revision) then outcome=null;end if;
   if outcome is null then
     dest=contact->>(case ch when 'email' then 'email' else 'phone' end);
     if ready->ch is distinct from 'true'::jsonb then outcome='unconfigured';
     elsif coalesce(dest,'')='' then outcome='missing';
     elsif p_action='send' then
       if (select count(*) from wow_mail.invoice_deliveries where workspace=wid and created_at>now()-interval '24 hours')>=100 then raise exception 'RATE_LIMITED';end if;
       insert into wow_mail.invoice_deliveries(workspace,invoice_id,invoice_revision,company_id,company_revision,author,session_id,epoch,channel,destination)
        values(wid,i.record_id,i.revision,c.record_id,c.revision,uid,sid,(ctx#>>'{account,sessionVersion}')::bigint,ch,dest)
        on conflict(workspace,invoice_id,channel) do update set id=excluded.id,invoice_revision=excluded.invoice_revision,
          company_id=excluded.company_id,company_revision=excluded.company_revision,author=excluded.author,session_id=excluded.session_id,
          epoch=excluded.epoch,destination=excluded.destination,created_at=now(),started_at=null,receipt=null,status='queued'
        where invoice_deliveries.status in ('cancelled','prepare_failed');
       outcome='queued';
     else outcome='ready';end if;
   end if;
   states=states||jsonb_build_object(ch,outcome);
 end loop;
 return jsonb_build_object('channels',states);
end $$;
revoke all on function public.wow_mark_invoice(text,jsonb),wow_mail.invoice_access(jsonb),wow_mail.invoice_eligible(jsonb) from public,anon,authenticated;
grant execute on function public.wow_mark_invoice(text,jsonb) to service_role;
create or replace function public.wow_communications_wake() returns bigint
language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_mail.messages m join public.wow_workspaces w on w.id=m.workspace
  left join wow_ops.settings s on s.workspace_id=w.id where m.archived_at is null and m.status in('queued','sending','retry')
  and coalesce(m.lease_until,m.next_attempt_at)<=now() and w.status='active' and coalesce(s.enabled,true))
  and not exists(select from wow_mail.invoice_deliveries d where d.status='queued' or d.status='sending' and d.started_at<now()-interval '10 minutes')
  and not exists(select from wow_mail.statements j where j.status='queued' and j.scheduled_at<=now()
    or j.status='sending' and j.started_at<now()-interval '10 minutes') then return null;end if;
 select * into worker from wow_ops.storage_worker();if worker.endpoint is null then return null;end if;
 update public.wow_push_control set mail_last_wake_at=clock_timestamp() where singleton and (mail_last_wake_at is null or mail_last_wake_at<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;



-- Source: modules/location-share.sql
-- One explicit device sample per person. No history, realtime publication, or push delivery.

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



-- Source: modules/platform-operations-report.sql
-- A read-only report for the platform founder. Return no tenant data or raw logs.


create or replace function public.wow_platform_operations_report(p_user uuid,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare report jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);
  with monitored as (
    select s.last_tick_at,s.last_result->>'status' as status
    from public.wow_workspaces w left join wow_ops.settings s on s.workspace_id=w.id
    where w.status='active' and coalesce(s.enabled,true)
  ), scheduler as (
    select exists(select from cron.job where jobname='wow-operations' and active and schedule='*/5 * * * *'
      and command='select public.wow_operations_tick();') as configured,
      (select max(finished_at) from wow_ops.runs) as last_run_at,
      (select count(*) from monitored where last_tick_at is null or last_tick_at<now()-interval '15 minutes') as stale,
      (select count(*) from monitored where status='failed') as failing,
      (select count(*) from monitored) as enabled,
      (select count(*) from wow_ops.runs where status='failed' and started_at>=now()-interval '24 hours') as failed_runs
  ), push as (
    select coalesce((select enabled from public.wow_push_control where singleton),false) as configured,
      count(*) filter(where status='pending') as pending,
      count(*) filter(where status='pending' and next_attempt_at<now()-interval '10 minutes') as overdue,
      count(*) filter(where status='failed' and created_at>=now()-interval '24 hours') as failed
    from public.wow_push_jobs
    where status='pending' or (status='failed' and created_at>=now()-interval '24 hours')
  ), object_sizes as (
    select case when metadata->>'size' ~ '^[0-9]{1,18}$' then (metadata->>'size')::bigint end as size
    from storage.objects
  ), objects as (
    select count(*) as entries,count(*)-count(size) as missing,coalesce(sum(size),0) as known_bytes from object_sizes
  ), reviewed_incidents as (
    select i.code,i.severity,i.active,i.first_seen_at,i.last_seen_at,i.resolved_at
    from wow_ops.incidents i join public.wow_workspaces w on w.id=i.workspace_id
    where (w.status='active' or not i.active)
      and i.code in ('PUSH_BACKLOG','PUSH_FAILURES','PUSH_NOT_CONFIGURED','PUSH_SCHEDULE','RLS_DISABLED')
  ), incident_count as (select count(*) as active from reviewed_incidents where active)
  select jsonb_build_object(
    'checkedAt',now(),'healthy',s.configured and s.last_run_at is not null and s.stale=0 and s.failing=0
      and p.configured and p.overdue=0 and i.active=0,
    'database',jsonb_build_object('bytes',pg_database_size(current_database()),'maxConnections',current_setting('max_connections')::integer,
      'clientConnections',(select count(*) from pg_stat_activity where datname=current_database() and backend_type='client backend')),
    'storage',jsonb_build_object('objectCount',o.entries,'unknownSizes',o.missing,'knownBytes',o.known_bytes,
      'bytes',case when o.missing=0 then o.known_bytes end),
    'scheduler',jsonb_build_object('configured',s.configured,'lastRunAt',s.last_run_at,'staleWorkspaces',s.stale,
      'enabledWorkspaces',s.enabled,'failedRuns24h',s.failed_runs),
    'push',jsonb_build_object('configured',p.configured,'pending',p.pending,'overdue',p.overdue,'failed24h',p.failed),
    'activeIncidents',i.active,
    'incidents',(select coalesce(jsonb_agg(jsonb_build_object('code',n.code,'severity',n.severity,'active',n.active,
      'firstSeenAt',n.first_seen_at,'lastSeenAt',n.last_seen_at,'resolvedAt',n.resolved_at)
      order by n.active desc,greatest(n.last_seen_at,n.resolved_at) desc,n.code),'[]'::jsonb)
      from (select * from reviewed_incidents where active or greatest(last_seen_at,resolved_at)>=now()-interval '7 days'
        order by active desc,greatest(last_seen_at,resolved_at) desc,code limit 10) n),
    'recentFailures',(select coalesce(jsonb_agg(jsonb_build_object('at',f.at,'code',f.code) order by f.at desc),'[]'::jsonb)
      from (select coalesce(finished_at,started_at) as at,case when error_code~'^[A-Z0-9]{5}$' then error_code end as code
        from wow_ops.runs where status='failed' and started_at>=now()-interval '24 hours'
        order by at desc,id desc limit 10) f))
  into report from scheduler s cross join push p cross join incident_count i cross join objects o;
  return report;
end $$;
revoke all on function public.wow_platform_operations_report(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wow_platform_operations_report(uuid,uuid) to service_role;




-- Source: modules/legacy-client-access.sql
-- Harden the legacy accounting client and media buckets identified by the 268 preflight.
-- New finance/chat/files use authenticated wow_* RPCs and mark-robot-private.
-- Every target below is explicitly named. Missing legacy objects on new installations are skipped.
--
-- Production preflight/rollback baseline (metadata only): all 3 named buckets were public;
-- the 4 aggregate views had default reloptions. All 30 relations had direct full table
-- grants for anon, authenticated and service_role, with no explicit column grants.
-- All 26 named table-owned ID sequences had SELECT, UPDATE and USAGE granted to those roles.
-- All 26 tables had RLS enabled. The added table policies deny only client roles.
-- The named invoker and definer routines had EXECUTE for PUBLIC, postgres, anon,
-- authenticated and service_role, all granted by postgres without grant options.
-- No current Mark app code, trigger, database policy or scheduled job calls the
-- 19 direct legacy definer RPCs. Some reference already retired legacy relations.
-- The auth-user trigger and the caller-scoped is_admin() helper are separate objects.
-- Retain a pre-install ACL dump (including sequence ACLs) and the 3 bucket flags with the
-- deployment record. A selective rollback restores previous ACLs/reloptions and flags and
-- removes wow_legacy_media_private and the added wow_legacy_account_private policies.
-- The original storage policies are left intact:
-- chat_media_{public,upload,update,delete}, user_files_{public,upload,update,delete},
-- wow_files_{public,upload,delete}, respectively SELECT, INSERT, UPDATE, DELETE with
-- PUBLIC role, bucket_id equality only and no per-person predicate. No data rows are removed.

update storage.buckets set public=false
  where id in ('chat-media','user-files','wow-files') and public is true;
drop policy if exists wow_legacy_media_private on storage.objects;
create policy wow_legacy_media_private on storage.objects as restrictive for all to anon,authenticated
  using(bucket_id not in ('chat-media','user-files','wow-files'))
  with check(bucket_id not in ('chat-media','user-files','wow-files'));

do $$
declare
  table_names text[]=array[
    'acc_account_statements','acc_attendance','acc_audit_log','acc_barcodes','acc_cashbox_transfers',
    'acc_cashboxes','acc_categories','acc_customer_statements','acc_customers','acc_employee_statements',
    'acc_employees','acc_exchange_rates','acc_files','acc_invoices','acc_metal_price_history',
    'acc_metal_prices','acc_metal_transactions','acc_metals','acc_notifications','acc_products',
    'acc_rates','acc_settings','acc_supplier_statements','acc_suppliers','acc_transaction_attachments','acc_transactions'
  ];
  view_names text[]=array['acc_cashbox_summary','acc_employee_summary','acc_entity_balance','acc_metals_summary'];
  fn_signatures text[]=array[
    'acc_audit_trigger()','acc_calc_net_salary(bigint,text)','acc_calc_net_salary(text,text)',
    'acc_dashboard_stats()','acc_generate_barcode(text,bigint,text)','acc_generate_barcode(text,bigint)',
    'acc_generate_barcode(text,text,text)','acc_process_cashbox_transfer()','acc_sync_barcode_type()',
    'acc_sync_employee_cashbox()','acc_sync_invoice_items()','acc_sync_metal_prices()','acc_sync_metal_tx()',
    'acc_sync_metal_type()','acc_sync_rates()','acc_sync_settings_currency()','acc_sync_transaction_attachments()',
    'acc_sync_transfer_rate()','acc_update_cashbox_balance()','acc_update_customer_statement()',
    'acc_update_entity_statement()','acc_update_metal_quantity()','acc_update_timestamp()'
  ];
  legacy_definers text[]=array[
    'cleanup_expired_chat_messages()','cleanup_push_subscriptions()','create_otp(text,text)',
    'create_private_room_for_admin(text,text)','generate_verification_code(text,text)','get_server_info()',
    'get_total_unread(text)','get_unread_count(text)','get_user_unread_count(text)',
    'log_activity(uuid,text,text,text)','login_user(text,text,text)','register_user(text,text,text,text,text)',
    'reserve_stock(jsonb)','reset_password(text,text,text)','restore_stock(jsonb)','update_last_seen(uuid)',
    'update_user_profile(bigint,text,text,text,text)','verify_code(text,text,text)','verify_otp(text,text,text)'
  ];
  item text; target regclass; seq regclass; fn regprocedure; is_view boolean; client_role name;
begin
  foreach item in array table_names||view_names loop
    target=to_regclass(format('public.%I',item));
    if target is null then continue;end if;
    is_view=item=any(view_names);
    if not exists(select from pg_class where oid=target and relkind=case when is_view then 'v'::"char" else 'r'::"char" end)
      then raise exception 'LEGACY_RELATION_TYPE_CHANGED';end if;
    if is_view then
      execute format('alter view %s set (security_invoker=true)',target);
    else
      execute format('drop policy if exists wow_legacy_account_private on %s',target);
      execute format('create policy wow_legacy_account_private on %s as restrictive for all to anon,authenticated using(false) with check(false)',target);
      seq=to_regclass(format('public.%I',item||'_id_seq'));
      if seq is not null then
        if not exists(select 1 from pg_depend where classid='pg_class'::regclass and objid=seq
          and refclassid='pg_class'::regclass and refobjid=target and deptype in ('a','i')) then raise exception 'LEGACY_SEQUENCE_OWNER_CHANGED';end if;
        execute format('revoke all privileges on sequence %s from public,anon,authenticated',seq);
        if has_sequence_privilege('anon',seq,'USAGE,SELECT,UPDATE') or has_sequence_privilege('authenticated',seq,'USAGE,SELECT,UPDATE')
          then raise exception 'LEGACY_SEQUENCE_UNEXPECTED_GRANT';end if;
      end if;
    end if;
    execute format('revoke all privileges on table %s from public,anon,authenticated',target);
    foreach client_role in array array['anon','authenticated'] loop
      if has_any_column_privilege(client_role,target,'SELECT,INSERT,UPDATE,REFERENCES') or
        has_table_privilege(client_role,target,'DELETE,TRUNCATE,TRIGGER') then raise exception 'LEGACY_RELATION_UNEXPECTED_GRANT';end if;
    end loop;
  end loop;
  foreach item in array fn_signatures||legacy_definers loop
    fn=to_regprocedure('public.'||item);
    if fn is null then continue;end if;
    execute format('revoke all privileges on function %s from public,anon,authenticated',fn);
    if has_function_privilege('anon',fn,'EXECUTE') or has_function_privilege('authenticated',fn,'EXECUTE')
      then raise exception 'LEGACY_FUNCTION_UNEXPECTED_GRANT';end if;
  end loop;
end $$;



-- Source: modules/hosting-billing.sql
-- Founder-entered hosting invoice reminder. No payment method or provider credential.

create table if not exists wow_ops.hosting_billing(
  singleton boolean primary key default true check(singleton),
  revision bigint not null default 0 check(revision>=0),
  due_date date,
  expected_amount numeric(15,3) check(expected_amount>=0),
  currency text check(currency~'^[A-Z]{3}$'),
  remind_days integer not null default 7 check(remind_days between 0 and 365),
  check((expected_amount is null)=(currency is null)),
  check(due_date is not null or expected_amount is null)
);
alter table wow_ops.hosting_billing enable row level security;
revoke all on wow_ops.hosting_billing from public,anon,authenticated;
insert into wow_ops.hosting_billing(singleton) values(true) on conflict do nothing;

-- Populated from verified organization billing observations, independently of founder reminders.
create table if not exists wow_ops.hosting_billing_provider(
  singleton boolean primary key default true check(singleton),
  period_start date not null,
  period_end date not null check(period_end>period_start),
  due_date date not null,
  verified_at timestamptz not null,
  plan text not null,
  subtotal numeric(15,3) not null check(subtotal>=0),
  estimated_tax numeric(15,3) not null check(estimated_tax>=0),
  currency text not null check(currency~'^[A-Z]{3}$'),
  spend_cap_enabled boolean
);
alter table wow_ops.hosting_billing_provider enable row level security;
revoke all on wow_ops.hosting_billing_provider from public,anon,authenticated;

create or replace function wow_ops.hosting_provider_projection(p_today date)
returns jsonb language sql stable set search_path='' as $$
  with snapshot as (
    select s.*, greatest(0,(extract(year from p_today)::int-extract(year from due_date)::int)*12+
      extract(month from p_today)::int-extract(month from due_date)::int) as months
    from wow_ops.hosting_billing_provider s where singleton
  ), cycle as (
    select snapshot.*,months+case when (due_date+make_interval(months=>months))::date<p_today then 1 else 0 end as n
    from snapshot
  ) select jsonb_build_object(
    'source',case when n=0 then 'supabase-dashboard' else 'monthly-projection' end,
    'periodStart',case when n=0 then period_start else (period_end+make_interval(months=>n-1))::date end,
    'periodEnd',(period_end+make_interval(months=>n))::date,'dueDate',(due_date+make_interval(months=>n))::date,
    'daysRemaining',(due_date+make_interval(months=>n))::date-p_today,
    'verifiedAt',verified_at,'plan',plan,'subtotal',trim_scale(subtotal)::text,'estimatedTax',trim_scale(estimated_tax)::text,
    'amount',trim_scale(subtotal+estimated_tax)::text,'estimatedAmount',true,'currency',currency,'spendCapEnabled',spend_cap_enabled)
  from cycle
$$;
revoke all on function wow_ops.hosting_provider_projection(date) from public,anon,authenticated;

create or replace function public.wow_hosting_billing(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  cfg wow_ops.hosting_billing; wanted_date date; wanted_amount numeric; wanted_currency text;
  wanted_days integer:=7; version bigint; checked timestamptz; today date;
begin
  perform public.wow_platform_require(p_user,p_session);
  if jsonb_typeof(p_data) is distinct from 'object' or p_action is null or p_action not in ('get','save','clear')
    then raise exception 'INVALID_REQUEST'; end if;
  if p_action='get' then
    if p_data<>'{}'::jsonb then raise exception 'INVALID_REQUEST'; end if;
    select * into strict cfg from wow_ops.hosting_billing where singleton;
  else
    if jsonb_typeof(p_data->'expectedRevision') is distinct from 'number' or p_data->>'expectedRevision' !~ '^[0-9]{1,16}$'
      then raise exception 'INVALID_REQUEST'; end if;
    version=(p_data->>'expectedRevision')::bigint;
    if p_action='clear' then
      if (p_data-'expectedRevision')<>'{}'::jsonb then raise exception 'INVALID_REQUEST'; end if;
    else
      if (p_data-array['expectedRevision','dueDate','amount','currency','remindDays'])<>'{}'::jsonb
        or jsonb_typeof(p_data->'dueDate') is distinct from 'string'
        or p_data->>'dueDate' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        or jsonb_typeof(p_data->'remindDays') is distinct from 'number' or p_data->>'remindDays' !~ '^[0-9]{1,3}$'
        then raise exception 'INVALID_REQUEST'; end if;
      begin wanted_date=(p_data->>'dueDate')::date;
      exception when data_exception then raise exception 'INVALID_REQUEST'; end;
      wanted_days=(p_data->>'remindDays')::integer;
      if wanted_days>365 then raise exception 'INVALID_REQUEST'; end if;
      if p_data->>'amount' is not null or p_data->>'currency' is not null then
        if jsonb_typeof(p_data->'amount') is distinct from 'string' or p_data->>'amount' !~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,3})?$'
          or jsonb_typeof(p_data->'currency') is distinct from 'string' or p_data->>'currency' !~ '^[A-Z]{3}$'
          then raise exception 'INVALID_REQUEST'; end if;
        wanted_amount=(p_data->>'amount')::numeric;wanted_currency=p_data->>'currency';
      end if;
    end if;
    select * into strict cfg from wow_ops.hosting_billing where singleton for update;
    if version>cfg.revision then raise exception 'CONFLICT'; end if;
    if (cfg.due_date,cfg.expected_amount,cfg.currency,cfg.remind_days) is distinct from
       (wanted_date,wanted_amount,wanted_currency,wanted_days) then
      if cfg.revision<>version then raise exception 'CONFLICT'; end if;
      update wow_ops.hosting_billing set due_date=wanted_date,expected_amount=wanted_amount,currency=wanted_currency,
        remind_days=wanted_days,revision=revision+1 where singleton returning * into cfg;
    end if;
  end if;
  checked=clock_timestamp();today=(checked at time zone 'Europe/Istanbul')::date;
  return jsonb_build_object('billing',jsonb_build_object('provider','Supabase','source',case when cfg.due_date is not null then 'manual-invoice' end,
    'revision',cfg.revision,'dueDate',cfg.due_date,'amount',trim_scale(cfg.expected_amount)::text,'currency',cfg.currency,
    'remindDays',cfg.remind_days,'timeZone','Europe/Istanbul','serverDate',today,'daysRemaining',cfg.due_date-today,'checkedAt',checked)
    || coalesce(wow_ops.hosting_provider_projection(today),'{}'::jsonb));
end $$;
revoke all on function public.wow_hosting_billing(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_hosting_billing(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/label-translation.sql
-- Company-specific authored label settings. No browser grants or unauthenticated translation actions.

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



-- Source: modules/visual-workflows.sql
-- Private tenant-scoped workflow data. Only the authenticated Edge service exposes projections.

create schema if not exists wow_workflow;
revoke all on schema wow_workflow from public,anon,authenticated;
create table if not exists wow_workflow.departments(
 wid uuid primary key references public.wow_workspaces on delete cascade, revision integer not null, items jsonb not null);
create table if not exists wow_workflow.definitions(
 wid uuid not null references public.wow_workspaces on delete cascade,id uuid not null,title text not null,
 revision integer not null,draft jsonb not null,published integer not null default 0,active_trigger text, primary key(wid,id));
create unique index if not exists workflow_one_invoice_start on wow_workflow.definitions(wid) where active_trigger='invoiceTicket';
create table if not exists wow_workflow.versions(
 wid uuid not null,id uuid not null,revision integer not null,title text not null,graph jsonb not null,
 primary key(wid,id,revision),foreign key(wid,id) references wow_workflow.definitions on delete cascade);
create table if not exists wow_workflow.automation(
 wid uuid primary key references public.wow_workspaces on delete cascade,revision integer not null,
 gallery_definition uuid,foreign key(wid,gallery_definition) references wow_workflow.definitions);
alter table wow_workflow.automation add column if not exists push_enabled boolean not null default false;
create table if not exists wow_workflow.recipes(
 wid uuid not null references public.wow_workspaces on delete cascade,product jsonb not null,variant text not null,
 revision integer not null,recipe jsonb not null,primary key(wid,product,variant,revision));
create table if not exists wow_workflow.runs(
 wid uuid not null,id uuid not null default gen_random_uuid(),definition uuid not null,version integer not null,
 source_kind text not null,source_id jsonb not null,source_revision bigint not null,input jsonb not null,
 state text not null default 'preparing' check(state in('preparing','active','needsReview','completed','cancelled')),
 revision integer not null default 1,path jsonb not null default '[]',current_index integer not null default -1,
 materials jsonb,review_code text,created_at timestamptz not null default now(),primary key(wid,id),unique(wid,source_kind,source_id),
 foreign key(wid,definition,version) references wow_workflow.versions);
create index if not exists workflow_pending on wow_workflow.runs(created_at,id) where state='preparing';
create index if not exists workflow_workspace_runs on wow_workflow.runs(wid,created_at desc,id);
create table if not exists wow_workflow.source_history(
 wid uuid not null,run_id uuid not null,source_revision bigint not null,input jsonb not null,materials jsonb,path jsonb not null,
 primary key(wid,run_id,source_revision),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create table if not exists wow_workflow.material_history(
 wid uuid not null,run_id uuid not null,revision integer not null,input jsonb not null,materials jsonb,path jsonb not null,
 primary key(wid,run_id,revision),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create table if not exists wow_workflow.inbox(
 wid uuid not null,id uuid not null default gen_random_uuid(),run_id uuid not null,node text not null,
 recipient uuid not null references public.wow_accounts,kind text not null,label text not null,state text not null,
 fallback boolean not null default false,created_at timestamptz not null default now(),primary key(wid,id),
 unique(wid,run_id,node,recipient),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create index if not exists workflow_my_inbox on wow_workflow.inbox(wid,recipient,created_at desc,id);
alter table wow_workflow.inbox add column if not exists source_context jsonb not null default '{}';
create table if not exists wow_workflow.events(
 seq bigint generated always as identity primary key,wid uuid not null,run_id uuid not null,node text,kind text not null,
 actor uuid,at timestamptz not null default now(),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create index if not exists workflow_run_events on wow_workflow.events(wid,run_id,seq);
alter table wow_workflow.events add column if not exists details jsonb not null default '{}';
create table if not exists wow_workflow.receipts(
 wid uuid not null references public.wow_workspaces on delete cascade,actor uuid not null,request_id uuid not null,
 fingerprint bytea not null,result jsonb not null,primary key(wid,actor,request_id));

create or replace function wow_workflow.eligible(w uuid)
returns setof public.wow_accounts language sql stable set search_path='' as $$
 select a.* from public.wow_accounts a join public.wow_workspaces ws on ws.id=a.workspace_id join auth.users u on u.id=a.id
 where a.workspace_id=w and a.role<>'customer' and a.status='active' and a.deleted_at is null and ws.status='active'
 and (a.expires_at is null or a.expires_at>now()) and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)
$$;
create or replace function wow_workflow.catalog(w uuid)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',btrim(m->>'id'),'label',case when jsonb_typeof(m->'name')='string' then left(btrim(m->>'name'),160) else '' end,'unit',case when jsonb_typeof(m->'unit')='string' and length(btrim(m->>'unit')) between 1 and 48 then btrim(m->>'unit') else '' end) order by ord),'[]')
 from public.wow_records rec cross join lateral jsonb_array_elements(case when jsonb_typeof(rec.payload#>'{materialLibrary,materials}')='array'
 then rec.payload#>'{materialLibrary,materials}' else '[]' end) with ordinality entry(m,ord)
 where rec.workspace_id=w and rec.store='settings' and rec.record_id='"main"' and rec.deleted_at is null
 and jsonb_typeof(m->'id') in ('string','number') and length(btrim(m->>'id')) between 1 and 128
$$;
-- Count supplementary characters twice to match JavaScript's UTF-16 ID
-- length. Record IDs are opaque, including leading/trailing whitespace.
create or replace function wow_workflow.record_id_ok(v jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case jsonb_typeof(v)
 when 'number' then (v#>>'{}')::numeric between -9007199254740991 and 9007199254740991
                     and (v#>>'{}')::numeric=trunc((v#>>'{}')::numeric)
 when 'string' then length(v#>>'{}') between 1 and 180 and
   length(v#>>'{}')+length(regexp_replace(v#>>'{}',U&'[^\+010000-\+10FFFF]','','g'))<=180
   and (v#>>'{}') !~ U&'[\0001-\001F]'
 else false end
$$;
create or replace function wow_workflow.ticket_lines(ticket jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('lineId',case when jsonb_typeof(line->'id')='string' and length(line->>'id') between 1 and 128 then line->>'id' end,
 'productId',case when wow_workflow.record_id_ok(line#>'{item,productId}') then line#>'{item,productId}' end,
 'variantKey','base','label',case when jsonb_typeof(line#>'{item,name}')='string' then left(line#>>'{item,name}',160) else '' end,
 'quantity',case when jsonb_typeof(line#>'{item,qty}') in('string','number') and (line#>>'{item,qty}')~'^[1-9][0-9]{0,15}$' then line#>>'{item,qty}' end,'unit','pc') order by ord),'[]')
 from jsonb_array_elements(case when jsonb_typeof(ticket->'lines')='array' then ticket->'lines' else '[]' end)
 with ordinality t(line,ord) where ord<=501
$$;
create or replace function wow_workflow.make_input(w uuid,kind text,source jsonb,rev bigint,lines jsonb,overrides jsonb,previous jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare pinned jsonb;cat jsonb;input jsonb;
begin
 select coalesce(jsonb_agg(latest.recipe),'[]') into pinned from
 (select distinct line->'productId' as pid,line->>'variantKey' as variant from jsonb_array_elements(lines) line) p
 cross join lateral (select chosen.recipe from (
 select old recipe,1 priority from jsonb_array_elements(previous->'recipes') old where old->'productId'=p.pid and old->>'variantKey'=p.variant
 union all (select r.recipe,2 from wow_workflow.recipes r where r.wid=w and r.product=p.pid and r.variant=p.variant order by r.revision desc limit 1)
 ) chosen order by chosen.priority limit 1) latest;
 select coalesce(jsonb_agg(c),'[]') into cat from jsonb_array_elements(wow_workflow.catalog(w)) c where c->>'id' in
 (select component->>'catalogId' from jsonb_array_elements(pinned || coalesce((select jsonb_agg(o->'recipe') from jsonb_array_elements(overrides) o),'[]'))
 recipe cross join lateral jsonb_array_elements(recipe->'components') component);
 input=jsonb_build_object('workspaceId',w,'sourceKind',kind,'sourceId',source,'sourceRevision',rev,'lines',lines,'recipes',pinned,'catalog',cat,'overrides',overrides);
 return input;
end $$;
create or replace function wow_workflow.capture(w uuid,def uuid,kind text,source jsonb,rev bigint,lines jsonb,overrides jsonb,actor uuid)
returns uuid language plpgsql set search_path='' as $$
declare v wow_workflow.versions; run_id uuid;input jsonb;
begin
 select history.* into v from wow_workflow.definitions d join wow_workflow.versions history on (history.wid,history.id,history.revision)=(d.wid,d.id,d.published)
 where d.wid=w and d.id=def and d.active_trigger=kind for share of d;
 if not found then raise exception 'CONFLICT';end if;
 input=wow_workflow.make_input(w,kind,source,rev,lines,overrides,'{}');
 insert into wow_workflow.runs(wid,definition,version,source_kind,source_id,source_revision,input,state)
 values(w,def,v.revision,kind,source,rev,case when octet_length(input::text)<=1500000 then input else '{}' end,
 case when jsonb_array_length(lines)>500 or octet_length(input::text)>1500000 then 'needsReview' else 'preparing' end)
 on conflict(wid,source_kind,source_id) do nothing returning id into run_id;
 if run_id is not null then insert into wow_workflow.events(wid,run_id,kind,actor) values(w,run_id,'captured',actor);
 else select r.id into run_id from wow_workflow.runs r where r.wid=w and r.source_kind=kind and r.source_id=source and r.definition=def;
 if run_id is null then raise exception 'CONFLICT';end if;end if;
 return run_id;
end $$;
create or replace function wow_workflow.cancel(w uuid,rid uuid,who uuid)
returns void language plpgsql set search_path='' as $$
begin
 update wow_workflow.runs set state='cancelled',revision=revision+1 where wid=w and id=rid and state in('preparing','active','needsReview');
 if found then
 update wow_workflow.inbox set state='cancelled' where wid=w and run_id=rid and state='open';
 insert into wow_workflow.events(wid,run_id,kind,actor) values(w,rid,'cancelled',who);end if;
end $$;
-- Every task keeps the order attribution for the generation in which it was
-- assigned. Commercial fields are never projected, even from older inputs.
create or replace function wow_workflow.source_context(r wow_workflow.runs)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision,
 'materialsUnresolved',r.materials is null or r.materials->'unresolved' is distinct from '[]'::jsonb,
 'lineCount',jsonb_array_length(lines),'linesTruncated',jsonb_array_length(lines)>20,'lines',
 (select coalesce(jsonb_agg(jsonb_build_object(
 'lineId',case when jsonb_typeof(l->'lineId')='string' then left(l->>'lineId',128) end,
 'productId',case when wow_workflow.record_id_ok(l->'productId') then l->'productId' end,
 'variantKey',case when jsonb_typeof(l->'variantKey')='string' then left(l->>'variantKey',128) end,
 'label',case when jsonb_typeof(l->'label')='string' then left(l->>'label',160) else '' end,
 'quantity',case when jsonb_typeof(l->'quantity')='string' and l->>'quantity'~'^(0|[1-9][0-9]{0,17})(\.[0-9]{1,6})?$' then l->>'quantity' end,
 'unit',case when jsonb_typeof(l->'unit')='string' then left(l->>'unit',48) end) order by pos),'[]')
 from jsonb_array_elements(lines) with ordinality items(l,pos) where pos<=20))
 from (select case when jsonb_typeof(r.input->'lines')='array' then r.input->'lines' else '[]'::jsonb end lines) safe
$$;
-- The delivery module replaces the initial stub. Replaying this source module
-- must preserve a previously installed transport readiness implementation.
do $install$
begin
 if to_regprocedure('wow_workflow.push_ready()') is null then
 execute $stub$create function wow_workflow.push_ready()
 returns boolean language sql stable set search_path='' as 'select false'$stub$;
 end if;
end $install$;
create or replace function wow_workflow.automation_status(w uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('revision',coalesce(a.revision,0),'galleryDefinitionId',a.gallery_definition,'galleryTitle',v.title,
 'pushEnabled',coalesce(a.push_enabled,false),'pushReady',wow_workflow.push_ready())
 from (select w wid) scope left join wow_workflow.automation a using(wid)
 left join wow_workflow.definitions d on d.wid=w and d.id=a.gallery_definition
 left join wow_workflow.versions v on (v.wid,v.id,v.revision)=(d.wid,d.id,d.published)
$$;
create or replace function wow_workflow.observe_invoice() returns trigger language plpgsql security definer set search_path='' as $$
declare def uuid; ticket jsonb=new.payload->'manufacturingTicket'; rid uuid;
begin
 if current_setting('wow.workflow_sync_origin',true) is distinct from 'live' then return null;end if;
 if new.deleted_at is not null then
 select id into rid from wow_workflow.runs where wid=new.workspace_id and source_kind='invoiceTicket' and source_id=new.record_id;
 if found then perform wow_workflow.cancel(new.workspace_id,rid,new.updated_by);end if;return null;end if;
 if ticket->'version' is distinct from '1'::jsonb or jsonb_typeof(ticket->'id') is distinct from 'string'
 or ticket->'invoiceId' is distinct from new.record_id or jsonb_typeof(ticket->'lines') is distinct from 'array' then return null;end if;
 if jsonb_array_length(ticket->'lines')=0 or (tg_op='UPDATE' and old.payload#>'{manufacturingTicket,id}'=ticket->'id') then return null;end if;
 select id into def from wow_workflow.definitions where wid=new.workspace_id and active_trigger='invoiceTicket';
 if not found then return null;end if;
 if not exists(select 1 from wow_workflow.eligible(new.workspace_id) a where a.id=new.updated_by and (a.role='owner' or 'manufacturing.edit'=any(a.permissions))) then return null;end if;
 if exists(select 1 from wow_workflow.runs where wid=new.workspace_id and source_kind='invoiceTicket' and source_id=new.record_id) then return null;end if;
 perform wow_workflow.capture(new.workspace_id,def,'invoiceTicket',new.record_id,new.revision,wow_workflow.ticket_lines(ticket),'[]',new.updated_by);
 return null;
end $$;
-- Tag only the canonical, permission-checked sync.commit transaction. Bootstrap,
-- restore, direct maintenance writes and historical records never create production runs.
do $patch$
declare body text=pg_get_functiondef('public.wow_service(text,jsonb)'::regprocedure);
 marker text=$before$  if p_action='sync.commit' then
    if jsonb_array_length(p_data->'operations')$before$;
 replacement text=$after$  if p_action='sync.commit' then
    perform set_config('wow.workflow_sync_origin',coalesce(p_data->>'origin','live'),true);
    if jsonb_array_length(p_data->'operations')$after$;
begin
 if strpos(body,replacement)=0 then
   if strpos(body,marker)=0 then raise exception 'WORKFLOW_SYNC_HOOK_NOT_FOUND';end if;
   execute replace(body,marker,replacement);
 end if;
end $patch$;
drop trigger if exists wow_workflow_invoice on public.wow_records;
create trigger wow_workflow_invoice after insert or update on public.wow_records for each row when(new.store='invoices') execute function wow_workflow.observe_invoice();
create or replace function wow_workflow.observe_gallery_change() returns trigger language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs; actual jsonb; captured jsonb;origin jsonb;def uuid;payload jsonb;
begin
 select * into r from wow_workflow.runs where wid=new.workspace_id and source_kind='galleryAcceptance' and source_id=to_jsonb(new.id) for update;
 if not found then
 -- Only the complete, permission-checked gallery command sets this one-order
 -- transaction marker. Historic imports and maintenance writes do not start work.
 origin=nullif(current_setting('wow.workflow_gallery_acceptance',true),'')::jsonb;
 if new.status='manufacturing' and old.status is distinct from 'manufacturing' and new.archived_at is null
 and origin->>'orderId'=new.id::text and exists(select from wow_workflow.eligible(new.workspace_id) a
 where a.id::text=origin->>'actor' and (a.role='owner' or 'orders.edit'=any(a.permissions))) then
 select d.id into def from wow_workflow.automation cfg join wow_workflow.definitions d
 on d.wid=cfg.wid and d.id=cfg.gallery_definition where cfg.wid=new.workspace_id and d.active_trigger='galleryAcceptance' for share of cfg,d;
 if found then
 payload=wow_workflow.source(new.workspace_id,'galleryAcceptance',to_jsonb(new.id));
 perform wow_workflow.capture(new.workspace_id,def,'galleryAcceptance',to_jsonb(new.id),new.version,payload->'lines','[]',(origin->>'actor')::uuid);
 end if;end if;return null;end if;
 if r.state not in('preparing','active','needsReview') then return null;end if;
 if new.status='cancelled' then perform wow_workflow.cancel(r.wid,r.id,null);return null;end if;
 if new.status='pending' then
 if r.review_code is distinct from 'SOURCE_NOT_ACCEPTED' then
 update wow_workflow.runs set state='needsReview',review_code='SOURCE_NOT_ACCEPTED',revision=revision+1 where wid=r.wid and id=r.id;
 update wow_workflow.inbox set state='cancelled' where wid=r.wid and run_id=r.id and state='open';
 insert into wow_workflow.events(wid,run_id,kind) values(r.wid,r.id,'sourceAcceptanceWithdrawn');
 end if;return null;end if;
 select coalesce(jsonb_agg(jsonb_build_array(product_id,quantity::text) order by product_id),'[]') into actual
 from public.wow_gallery_lines where order_id=new.id and quantity>0;
 select coalesce(jsonb_agg(jsonb_build_array(l->'productId',l->>'quantity') order by l->'productId'),'[]') into captured from jsonb_array_elements(r.input->'lines') l;
 if actual<>captured and r.review_code is distinct from 'SOURCE_CHANGED' then
 update wow_workflow.runs set state='needsReview',review_code='SOURCE_CHANGED',revision=revision+1 where wid=r.wid and id=r.id;
 update wow_workflow.inbox set state='cancelled' where wid=r.wid and run_id=r.id and state='open';
 insert into wow_workflow.events(wid,run_id,kind) values(r.wid,r.id,'sourceChanged');
 end if;return null;
end $$;
-- Add the same finalized-command marker to an already deployed gallery service
-- without recreating its tables or changing historical orders.
do $patch$
declare body text=pg_get_functiondef('public.wow_gallery_service(text,jsonb)'::regprocedure);
 before_head text=$before$   if p_action='gallery.order.update' then
     update public.wow_gallery_orders$before$;
 after_head text=$after$   if p_action='gallery.order.update' then
     perform set_config('wow.workflow_gallery_acceptance',jsonb_build_object('actor',uid,'orderId',oid)::text,true);
     update public.wow_gallery_orders$after$;
 before_tail text=$before$       where id=oid returning * into ord;
   end if;$before$;
 after_tail text=$after$       where id=oid returning * into ord;
     perform set_config('wow.workflow_gallery_acceptance','',true);
   end if;$after$;
begin
 if strpos(body,after_head)=0 then
 if strpos(body,before_head)=0 or strpos(body,before_tail)=0 then raise exception 'WORKFLOW_GALLERY_HOOK_NOT_FOUND';end if;
 execute replace(replace(body,before_head,after_head),before_tail,after_tail);
 end if;
end $patch$;
drop trigger if exists wow_workflow_gallery_change on public.wow_gallery_orders;
create trigger wow_workflow_gallery_change after update of status,version on public.wow_gallery_orders for each row
 execute function wow_workflow.observe_gallery_change();

-- Present-stage authorization is independent of the person who started the run.
create or replace function wow_workflow.recipients(w uuid,selectors jsonb,node_type text)
returns table(id uuid) language sql stable set search_path='' as $$
 select distinct a.id from wow_workflow.eligible(w) a where (a.role='owner' or
 (a.permissions @> array['tasks.view'] and (node_type='notify' or a.permissions @> array['tasks.edit'])
 and (node_type<>'materialReview' or a.permissions && array['materials.view','manufacturing.view']))) and exists(
 select 1 from jsonb_array_elements(selectors) s where (s->>'kind'='owner' and a.role='owner')
 or (s->>'kind'='account' and s->>'id'=a.id::text)
 or (s->>'kind'='department' and exists(select from wow_workflow.departments d cross join lateral jsonb_array_elements(d.items) dept
 where d.wid=w and dept->>'id'=s->>'id' and dept->'accountIds' ? a.id::text)))
$$;
create or replace function wow_workflow.advance(w uuid,rid uuid,who uuid) returns void language plpgsql set search_path='' as $$
declare r wow_workflow.runs; step jsonb; pos integer; n integer;
begin
 select * into strict r from wow_workflow.runs where wid=w and id=rid for update;
 pos=r.current_index;
 loop
 pos=pos+1;step=r.path->pos;
 if step is null then raise exception 'INVALID_WORKFLOW';end if;
 if step->>'type'='materialReview' and r.materials->'unresolved' is distinct from '[]'::jsonb
 and exists(select from wow_workflow.events e where e.wid=w and e.run_id=rid and e.node=step->>'id' and e.kind='completed') then
 -- Preserve the earlier completed review, but never let it approve newly
 -- unresolved demand introduced by a source/material amendment.
 update wow_workflow.runs set state='needsReview',review_code='MATERIALS_UNRESOLVED',current_index=pos,revision=revision+1 where wid=w and id=rid;
 insert into wow_workflow.events(wid,run_id,node,kind) values(w,rid,step->>'id','materialReviewNeedsReview');return;
 end if;
 if (step->>'type' in('task','materialReview') and exists(select from wow_workflow.events e where e.wid=w and e.run_id=rid and e.node=step->>'id' and e.kind='completed'))
 or (step->>'type'='notify' and exists(select from wow_workflow.inbox i where i.wid=w and i.run_id=rid and i.node=step->>'id' and i.state='notice'))
 then continue;end if;
 insert into wow_workflow.events(wid,run_id,node,kind,actor) values(w,rid,step->>'id','entered',who);
 if step->>'type' in ('task','materialReview','notify') then
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state,source_context)
 select w,rid,step->>'id',a.id,step->>'type',step->>'label',case when step->>'type'='notify' then 'notice' else 'open' end,wow_workflow.source_context(r)
 from wow_workflow.recipients(w,step->'recipients',step->>'type') a
 on conflict(wid,run_id,node,recipient) do update set state=excluded.state,fallback=false,source_context=excluded.source_context where wow_workflow.inbox.state='cancelled';
 get diagnostics n=row_count;
 if n=0 then
 -- A disabled assignee cannot receive private work. Escalate visibly to currently active company owners.
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state,fallback,source_context)
 select w,rid,step->>'id',a.id,step->>'type',step->>'label',case when step->>'type'='notify' then 'notice' else 'open' end,true,wow_workflow.source_context(r)
 from wow_workflow.eligible(w) a where a.role='owner'
 on conflict(wid,run_id,node,recipient) do update set state=excluded.state,fallback=true,source_context=excluded.source_context where wow_workflow.inbox.state='cancelled';
 get diagnostics n=row_count;
 insert into wow_workflow.events(wid,run_id,node,kind) values(w,rid,step->>'id','assignmentFallback');
 end if;
 if n=0 or step->>'type'<>'notify' then
 update wow_workflow.runs set state=case when n=0 then 'needsReview' else 'active' end,current_index=pos,revision=revision+1 where wid=w and id=rid;return;end if;
 elsif step->>'type'='finish' then
 update wow_workflow.runs set state='completed',current_index=pos,revision=revision+1 where wid=w and id=rid;return;
 end if;end loop;
end $$;

-- Worker RPCs are not registered as browser actions. Inputs are price-free and immutable.
create or replace function public.wow_workflow_jobs(p_workspace uuid,p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item),'[]') from (select jsonb_build_object('id',r.id,'workspaceId',r.wid,'revision',r.revision,'input',r.input,'graph',v.graph) item
 from wow_workflow.runs r join wow_workflow.versions v on (v.wid,v.id,v.revision)=(r.wid,r.definition,r.version)
 join public.wow_workspaces ws on ws.id=r.wid and ws.status='active' where r.state='preparing' and (p_workspace is null or r.wid=p_workspace)
 and (p_id is null or r.id=p_id) order by r.created_at,r.id limit 4) page
$$;
create or replace function public.wow_workflow_ready(p_workspace uuid,p_id uuid,p_revision integer,p_materials jsonb,p_path jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs;
begin
 perform 1 from public.wow_workspaces where id=p_workspace and status='active' for share;
 if not found then return '{}';end if;
 select * into r from wow_workflow.runs where wid=p_workspace and id=p_id for update;
 if not found or r.state<>'preparing' or r.revision is distinct from p_revision then return '{}';end if;
 if p_path is null or jsonb_typeof(p_path)<>'array' or jsonb_array_length(p_path) not between 2 and 64 or p_materials is null then
 update wow_workflow.runs set state='needsReview',review_code='SNAPSHOT_NEEDS_REVIEW',revision=revision+1 where wid=r.wid and id=r.id;
 insert into wow_workflow.events(wid,run_id,kind) values(r.wid,r.id,'snapshotNeedsReview');
 else
 update wow_workflow.runs set materials=p_materials,path=p_path where wid=r.wid and id=r.id;
 perform wow_workflow.advance(r.wid,r.id,null);end if;return '{}';
end $$;
create or replace function wow_workflow.summary(r wow_workflow.runs,title text) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'definitionId',r.definition,'definitionRevision',r.version,'title',title,'sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision,
 'state',r.state,'reviewCode',r.review_code,'revision',r.revision,'currentNode',case when r.current_index>=0 then (r.path->r.current_index)-'recipients' end,'createdAt',r.created_at)||wow_workflow.source_context(r)
$$;
-- A damaged snapshot must not introduce a different workspace/source into
-- otherwise valid tenant totals. The run row owns the authoritative identity.
create or replace function wow_workflow.current_materials(r wow_workflow.runs)
returns jsonb language sql immutable set search_path='' as $$
 select case when coalesce(r.review_code,'') not in('SOURCE_CHANGED','SOURCE_NOT_ACCEPTED') and r.materials @>
 jsonb_build_object('workspaceId',r.wid,'sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision)
 then r.materials end
$$;
create or replace function wow_workflow.source(w uuid,kind text,source jsonb) returns jsonb language plpgsql set search_path='' as $$
declare t jsonb;rev bigint; lines jsonb;
begin
 if kind='invoiceTicket' then
 select payload->'manufacturingTicket',revision into t,rev from public.wow_records
 where workspace_id=w and store='invoices' and record_id=source and deleted_at is null for share;
 if not found or t->'version' is distinct from '1'::jsonb or t->'invoiceId' is distinct from source or jsonb_typeof(t->'lines') is distinct from 'array' then raise exception 'NOT_FOUND';end if;
 lines=wow_workflow.ticket_lines(t);
 elsif kind='galleryAcceptance' then
 select version into rev from public.wow_gallery_orders where workspace_id=w and id=(source#>>'{}')::uuid and archived_at is null
 and (status='manufacturing' or (status in('ready','delivered') and exists(select from wow_workflow.runs r where r.wid=w
 and r.source_kind='galleryAcceptance' and r.source_id=source and r.review_code in('SOURCE_CHANGED','SOURCE_NOT_ACCEPTED')))) for share;
 if not found then raise exception 'NOT_FOUND';end if;
 select coalesce(jsonb_agg(jsonb_build_object('lineId','product-'||encode(sha256(convert_to(product_id::text,'UTF8')),'hex'),'productId',product_id,
 'variantKey','base','label',left(name,160),'quantity',quantity::text,'unit','pc') order by position,product_id),'[]') into lines
 from public.wow_gallery_lines where order_id=(source#>>'{}')::uuid and quantity>0;
 else raise exception 'INVALID_REQUEST';end if;
 if jsonb_array_length(lines) not between 1 and 500 then raise exception 'INVALID_REQUEST';end if;
 return jsonb_build_object('sourceKind',kind,'sourceId',source,'sourceRevision',rev,'lines',lines);
end $$;
-- Wake the existing token-authenticated Edge worker even when storage maintenance
-- is disabled and no browser or push subscriber is connected. Schedule only
-- while pending work exists; service credentials and destination stay in Vault.
create table if not exists wow_workflow.worker_clock(singleton boolean primary key check(singleton),last_wake timestamptz);
insert into wow_workflow.worker_clock values(true,null) on conflict do nothing;
create or replace function wow_workflow.wake() returns bigint language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_workflow.runs r join public.wow_workspaces ws on ws.id=r.wid and ws.status='active' where r.state='preparing') then return null;end if;
 select * into worker from wow_ops.storage_worker();
 if worker.endpoint is null then return null;end if;
 update wow_workflow.worker_clock set last_wake=clock_timestamp() where singleton and (last_wake is null or last_wake<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),
   body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;return request_id;
end $$;
select cron.schedule('wow-workflow-reconcile','* * * * *','select wow_workflow.wake();');
-- Authenticated company/founder wrappers own authority. This executor is private
-- and never accepts browser-supplied context through a public RPC.
create or replace function wow_workflow.execute(p_user uuid,p_context jsonb,p_action text,p_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 ctx jsonb=p_context;w uuid;a jsonb;perm jsonb;owner boolean;founder boolean;manager boolean;can_start boolean;can_material boolean;can_tasks boolean;can_see boolean;
 mut boolean;req uuid;fp bytea;prior wow_workflow.receipts;result jsonb;key_id uuid;expected integer;off integer;
 d wow_workflow.definitions; v wow_workflow.versions; r wow_workflow.runs; task wow_workflow.inbox; dept wow_workflow.departments;
 rec jsonb;cat jsonb;payload jsonb;items jsonb;kind text;source jsonb;rid uuid;current_rev integer;lines jsonb;entry jsonb;auto wow_workflow.automation;
begin
 mut=p_action in('departments.save','automation.save','definition.save','definition.publish','recipe.save','run.start','run.recalculate','run.advance','task.complete','run.cancel');
 w=(ctx->>'workspaceId')::uuid;a=ctx->'account';perm=a->'permissions';owner=coalesce(a->>'role'='owner',false);
 founder=coalesce(ctx->>'authority'='founder' and a->>'role'='founder' and a->>'id'=p_user::text,false);manager=owner or founder;
 if w is null or a is null or perm is null then raise exception 'ACCESS_DENIED';end if;
 can_start=manager or (perm ? 'manufacturing.view' and perm ? 'manufacturing.edit');can_see=manager or perm ? 'manufacturing.view';
 can_material=manager or perm ? 'materials.view' or perm ? 'manufacturing.view';can_tasks=owner or (not founder and perm ? 'tasks.view' and perm ? 'tasks.edit');
 if a->>'role'='customer' or not(manager or can_see or perm ? 'tasks.view' or perm ? 'materials.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action in('departments.save','automation.save','definition.save','definition.publish','recipe.save','draft','run.advance') and not manager then raise exception 'ACCESS_DENIED';end if;
 if p_action in('definitions','source.preview','run.start','run.cancel','run.recalculate','recalculate.input') and not can_start then raise exception 'ACCESS_DENIED';end if;
 if p_action in('run','runs') and not can_see then raise exception 'ACCESS_DENIED';end if;
 if p_action in('recipes','materials') and not can_material then raise exception 'ACCESS_DENIED';end if;
 if p_action='task.complete' and not can_tasks then raise exception 'ACCESS_DENIED';end if;
 if p_action='inbox' and not(owner or perm ? 'tasks.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action in('source.preview','run.start') and p_data->>'sourceKind'='galleryAcceptance' and not(manager or perm ? 'orders.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action='status' then
 select * into dept from wow_workflow.departments where wid=w;
 return jsonb_build_object('workspaceId',w,'canDesign',manager,'canViewRuns',can_see,'canViewInbox',(owner or perm ? 'tasks.view'),'backgroundConfigured',exists(select from wow_ops.storage_worker()) and exists(select from cron.job where jobname='wow-workflow-reconcile' and active and command='select wow_workflow.wake();' and schedule='* * * * *'),'canStart',can_start,'canViewMaterials',can_material,'canEditTasks',can_tasks,
 'channels',jsonb_build_object('inApp',true,'push',coalesce((select cfg.push_enabled from wow_workflow.automation cfg where cfg.wid=w),false) and wow_workflow.push_ready(),
 'email',false,'whatsapp',false,'phone',false),'departmentRevision',coalesce(dept.revision,0),
 'automation',wow_workflow.automation_status(w),'departments',case when manager then coalesce(dept.items,'[]') else '[]' end,
 'accounts',case when manager then (select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'name',x.name,'role',x.role) order by x.name,x.id),'[]') from wow_workflow.eligible(w) x) else '[]' end);
 end if;
 if mut then
 req=(p_data->>'requestId')::uuid;if req is null then raise exception 'INVALID_REQUEST';end if;
 fp=sha256(convert_to(jsonb_build_array(p_action,p_data-'verifiedGraph'-'verifiedInput')::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(w::text||p_user::text||req::text,0));
 select * into prior from wow_workflow.receipts where wid=w and actor=p_user and request_id=req;
 if found then if fp<>prior.fingerprint then raise exception 'IDEMPOTENCY_MISMATCH';end if;return prior.result;end if;
 end if;
 key_id=(p_data->>'id')::uuid;expected=(p_data->>'expectedRevision')::integer;off=coalesce((p_data->>'offset')::integer,0);
 if p_action='automation.save' then
 perform pg_advisory_xact_lock(hashtextextended('workflow-defs:'||w,0));
 select * into auto from wow_workflow.automation where wid=w for update;
 if coalesce(auto.revision,0)<>expected then raise exception 'CONFLICT';end if;
 if p_data ? 'pushEnabled' then
 if jsonb_typeof(p_data->'pushEnabled') is distinct from 'boolean' then raise exception 'INVALID_REQUEST';end if;
 if (p_data->>'pushEnabled')::boolean and not wow_workflow.push_ready() then raise exception 'PUSH_NOT_CONFIGURED';end if;
 end if;
 key_id=(p_data->>'galleryDefinitionId')::uuid;
 if key_id is not null then
 select * into d from wow_workflow.definitions where wid=w and id=key_id for share;
 if not found then raise exception 'NOT_FOUND';end if;
 if d.active_trigger is distinct from 'galleryAcceptance' then raise exception 'INVALID_REQUEST';end if;
 end if;
 insert into wow_workflow.automation(wid,revision,gallery_definition,push_enabled)
 values(w,expected+1,key_id,coalesce((p_data->>'pushEnabled')::boolean,auto.push_enabled,false))
 on conflict(wid) do update set revision=excluded.revision,gallery_definition=excluded.gallery_definition,push_enabled=excluded.push_enabled;
 result=wow_workflow.automation_status(w);
 elsif p_action='departments.save' then
 perform pg_advisory_xact_lock(hashtextextended('workflow-defs:'||w,0));
 select * into dept from wow_workflow.departments where wid=w for update;
 if coalesce(dept.revision,0)<>expected then raise exception 'CONFLICT';end if;
 if exists(select from jsonb_array_elements(p_data->'departments') dp cross join lateral jsonb_array_elements_text(dp->'accountIds') aid
 where not exists(select from wow_workflow.eligible(w) x where x.id::text=aid)) then raise exception 'INVALID_REQUEST';end if;
 insert into wow_workflow.departments values(w,expected+1,p_data->'departments') on conflict(wid) do update set revision=excluded.revision,items=excluded.items;
 result=jsonb_build_object('revision',expected+1);
 elsif p_action='definitions' then
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',case when manager then x.title else live.title end,'revision',case when manager then x.revision else x.published end,
 'publishedRevision',x.published,'publishedTitle',live.title,'publishedTrigger',live.graph->>'trigger',
 'graph',case when manager then x.draft else jsonb_build_object('trigger',x.active_trigger) end) order by x.id),'[]') into items
 from wow_workflow.definitions x left join wow_workflow.versions live on (live.wid,live.id,live.revision)=(w,x.id,x.published)
 where x.wid=w and (manager or x.published>0);return jsonb_build_object('items',items);
 elsif p_action in('draft','definition.save','definition.publish') then
 perform pg_advisory_xact_lock(hashtextextended('workflow-defs:'||w,0));
 select * into d from wow_workflow.definitions where wid=w and id=key_id for update;
 if p_action='draft' then if not found then raise exception 'NOT_FOUND';end if;return jsonb_build_object('graph',d.draft,'revision',d.revision);end if;
 if coalesce(d.revision,0)<>expected then raise exception 'CONFLICT';end if;
 if p_action='definition.save' then
 if d.id is null and (select count(*) from wow_workflow.definitions where wid=w)>=100 then raise exception 'PAYLOAD_TOO_LARGE';end if;
 insert into wow_workflow.definitions(wid,id,title,revision,draft) values(w,key_id,p_data->>'title',expected+1,p_data->'graph')
 on conflict(wid,id) do update set title=excluded.title,revision=excluded.revision,draft=excluded.draft returning * into d;
 else
 if d.id is null then raise exception 'NOT_FOUND';end if;
 if p_data->'verifiedGraph' is distinct from d.draft then raise exception 'CONFLICT';end if;
 if exists(select from jsonb_array_elements(d.draft->'nodes') node cross join lateral jsonb_array_elements(node->'recipients') sel
 where not exists(select from wow_workflow.recipients(w,jsonb_build_array(sel),node->>'type'))) then raise exception 'INVALID_RECIPIENTS';end if;
 if d.draft->>'trigger'='invoiceTicket' and exists(select from wow_workflow.definitions x where x.wid=w and x.id<>d.id and x.active_trigger='invoiceTicket') then raise exception 'CONFLICT';end if;
 insert into wow_workflow.versions values(w,d.id,d.revision,d.title,d.draft) on conflict do nothing;
 update wow_workflow.definitions set published=revision,active_trigger=d.draft->>'trigger' where wid=w and id=d.id returning * into d;
 if d.active_trigger<>'galleryAcceptance' then
 update wow_workflow.automation set gallery_definition=null,revision=revision+1 where wid=w and gallery_definition=d.id;
 end if;
 end if;result=jsonb_build_object('id',d.id,'revision',d.revision,'publishedRevision',d.published);
 elsif p_action='recipes' then
 select coalesce(jsonb_agg(s.recipe),'[]') into items from(select distinct on(product,variant) recipe from wow_workflow.recipes where wid=w order by product,variant,revision desc) s;
 return jsonb_build_object('catalog',wow_workflow.catalog(w),'items',items);
 elsif p_action='recipe.save' then
 rec=p_data->'recipe';cat=wow_workflow.catalog(w);
 if not exists(select from public.wow_records x where x.workspace_id=w and x.store='products' and x.record_id=rec->'productId' and x.deleted_at is null) then raise exception 'NOT_FOUND';end if;
 if exists(select from jsonb_array_elements(rec->'components') c where ((select count(*) from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId')<>1 or not exists(select from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId' and m->>'unit'=c->>'unit'))) then raise exception 'INVALID_MATERIAL';end if;
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(w,rec->'productId',rec->'variantKey')::text,0));
 select coalesce(max(revision),0) into current_rev from wow_workflow.recipes where wid=w and product=rec->'productId' and variant=rec->>'variantKey';
 if current_rev<>expected then raise exception 'CONFLICT';end if;
 rec=rec||jsonb_build_object('workspaceId',w,'revision',expected+1);
 insert into wow_workflow.recipes values(w,rec->'productId',rec->>'variantKey',expected+1,rec);
 result=jsonb_build_object('revision',expected+1);
 elsif p_action in('recalculate.input','run.recalculate') then
 select * into r from wow_workflow.runs where wid=w and id=key_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if r.source_kind='galleryAcceptance' and not(manager or perm ? 'orders.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action='recalculate.input' then
 return jsonb_build_object('revision',r.revision,'input',r.input,'latest',wow_workflow.make_input(w,r.source_kind,r.source_id,r.source_revision,r.input->'lines','[]','{}')||jsonb_build_object('catalog',wow_workflow.catalog(w)));
 end if;
 if r.revision<>expected or r.state not in('active','needsReview') or coalesce(r.review_code,'') in('SOURCE_CHANGED','SOURCE_NOT_ACCEPTED') then raise exception 'CONFLICT';end if;
 if r.source_kind<>'manual' then
 payload=wow_workflow.source(w,r.source_kind,r.source_id);
 if payload->'lines' is distinct from r.input->'lines' then raise exception 'CONFLICT';end if;
 end if;
 payload=p_data->'verifiedInput';
 if payload is null or not(payload @> jsonb_build_object('workspaceId',w,'sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision))
 or payload->'lines' is distinct from r.input->'lines' then raise exception 'CONFLICT';end if;
 if octet_length(payload::text)>1500000 then raise exception 'PAYLOAD_TOO_LARGE';end if;
 insert into wow_workflow.material_history values(w,r.id,r.revision,r.input,r.materials,r.path);
 update wow_workflow.inbox set state='cancelled' where wid=w and run_id=r.id and state='open';
 update wow_workflow.runs set input=payload,materials=null,path='[]',current_index=-1,state='preparing',review_code=null,revision=revision+1 where wid=w and id=r.id;
 insert into wow_workflow.events(wid,run_id,kind,actor) values(w,r.id,'materialsRecalculated',p_user);
 result=jsonb_build_object('runId',r.id);
 elsif p_action in('source.preview','run.start') then
 kind=p_data->>'sourceKind';source=p_data->'sourceId';key_id=(p_data->>'definitionId')::uuid;
 if not exists(select from wow_workflow.definitions where wid=w and id=key_id and active_trigger=kind)
 and not exists(select from wow_workflow.runs prior_run join wow_workflow.versions pinned
   on (pinned.wid,pinned.id,pinned.revision)=(prior_run.wid,prior_run.definition,prior_run.version)
   where kind='galleryAcceptance' and prior_run.wid=w and prior_run.definition=key_id and prior_run.source_kind=kind
     and prior_run.source_id=source and pinned.graph->>'trigger'=kind) then raise exception 'NOT_FOUND';end if;
 if kind='manual' then lines=p_data->'lines';
 else payload=wow_workflow.source(w,kind,source);lines=payload->'lines';
 if p_action='source.preview' then return payload;end if;
 if (p_data->>'sourceRevision')::bigint<>(payload->>'sourceRevision')::bigint then raise exception 'CONFLICT';end if;end if;
 if kind='manual' and exists(select from jsonb_array_elements(lines) l where not exists(select from public.wow_records x where x.workspace_id=w
 and x.store='products' and x.record_id=l->'productId' and x.deleted_at is null)) then raise exception 'INVALID_PRODUCT';end if;
 if jsonb_array_length(coalesce(p_data->'overrides','[]'::jsonb))>0 then
 cat=wow_workflow.catalog(w);
 if exists(select from jsonb_array_elements(p_data->'overrides') o where not exists(select from jsonb_array_elements(lines) l where l->>'lineId'=o->>'lineId'
 and l->'productId'=o#>'{recipe,productId}' and l->>'variantKey'=o#>>'{recipe,variantKey}') or exists(select from jsonb_array_elements(o#>'{recipe,components}') c
 where ((select count(*) from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId')<>1 or not exists(select from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId' and m->>'unit'=c->>'unit')))) then raise exception 'INVALID_MATERIAL';end if;end if;
 select * into r from wow_workflow.runs where wid=w and source_kind=kind and source_id=source;
 if found and r.definition=key_id and kind='galleryAcceptance' and r.state='needsReview' and r.review_code in('SOURCE_CHANGED','SOURCE_NOT_ACCEPTED')
 and (p_data->>'sourceRevision')::bigint>r.source_revision then
 insert into wow_workflow.source_history values(w,r.id,r.source_revision,r.input,r.materials,r.path);
 -- Amendment edits replace only their own line. An omitted field retains prior
 -- matching overrides; an explicit empty list deliberately clears them all.
 if p_data->'overrides'='[]'::jsonb then items='[]';
 else
 select coalesce(jsonb_agg(o order by pos),'[]') into items from jsonb_array_elements(r.input->'overrides') with ordinality old(o,pos)
 where exists(select from jsonb_array_elements(lines) l where l->>'lineId'=o->>'lineId'
   and l->'productId'=o#>'{recipe,productId}' and l->>'variantKey'=o#>>'{recipe,variantKey}')
 and not exists(select from jsonb_array_elements(coalesce(p_data->'overrides','[]')) edited where edited->>'lineId'=o->>'lineId');
 items=items||coalesce(p_data->'overrides','[]');
 end if;
 payload=wow_workflow.make_input(w,kind,source,(p_data->>'sourceRevision')::bigint,lines,items,r.input);
 if octet_length(payload::text)>1500000 then raise exception 'PAYLOAD_TOO_LARGE';end if;
 update wow_workflow.runs set input=payload,state='preparing',review_code=null,source_revision=(p_data->>'sourceRevision')::bigint,materials=null,
 path='[]',current_index=-1,revision=revision+1 where wid=w and id=r.id;
 insert into wow_workflow.events(wid,run_id,kind,actor) values(w,r.id,'sourceAmended',p_user);rid=r.id;
 elsif found then
 if r.definition<>key_id or r.source_revision<>(p_data->>'sourceRevision')::bigint or coalesce(r.input->'overrides','[]')<>coalesce(p_data->'overrides','[]')
 or (kind='manual' and r.input->'lines'<>lines) then raise exception 'CONFLICT';end if;rid=r.id;
 else rid=wow_workflow.capture(w,key_id,kind,source,(p_data->>'sourceRevision')::bigint,lines,coalesce(p_data->'overrides','[]'),p_user);end if;
 result=jsonb_build_object('runId',rid);
 elsif p_action in('runs','inbox') then
 if p_action='runs' then
 select coalesce(jsonb_agg(item),'[]') into items from (select wow_workflow.summary(x,ver.title) item from wow_workflow.runs x join wow_workflow.versions ver
 on (ver.wid,ver.id,ver.revision)=(x.wid,x.definition,x.version) where x.wid=w order by x.created_at desc,x.id limit 41 offset off) page;
 else
 perform wow_workflow.refresh_inbox(w,p_user);
 select coalesce(jsonb_agg(item),'[]') into items from (select jsonb_build_object('id',i.id,'runId',x.id,'title',ver.title,'nodeId',i.node,'label',i.label,
 'type',i.kind,'state',i.state,'revision',x.revision,'createdAt',i.created_at,'fallback',i.fallback)||
 case when i.source_context ? 'sourceKind' then i.source_context else wow_workflow.source_context(x) end item
 from wow_workflow.inbox i join wow_workflow.runs x on (x.wid,x.id)=(i.wid,i.run_id) join wow_workflow.versions ver
 on (ver.wid,ver.id,ver.revision)=(x.wid,x.definition,x.version)
 cross join lateral (select n from jsonb_array_elements(ver.graph->'nodes') n where n->>'id'=i.node) step
 where i.wid=w and i.recipient=p_user and (i.kind<>'materialReview' or can_material)
 and ((i.fallback and owner and not exists(select from wow_workflow.recipients(w,step.n->'recipients',i.kind))) or exists(select from wow_workflow.recipients(w,step.n->'recipients',i.kind) eligible where eligible.id=p_user))
 and (i.state<>'open' or (x.state='active' and x.path->x.current_index->>'id'=i.node))
 order by (i.state='open') desc,i.created_at desc,i.id limit 41 offset off) page;
 end if;return jsonb_build_object('items',items-40,'hasMore',jsonb_array_length(items)>40);
 elsif p_action in('run','run.cancel') then
 select * into r from wow_workflow.runs where wid=w and id=key_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if p_action='run.cancel' then
 if r.revision<>expected or r.state not in('preparing','active','needsReview') then raise exception 'CONFLICT';end if;
 perform wow_workflow.cancel(w,r.id,p_user);result=jsonb_build_object('runId',r.id);
 else
 select * into v from wow_workflow.versions where (wid,id,revision)=(w,r.definition,r.version);
 return jsonb_build_object('run',wow_workflow.summary(r,v.title)||jsonb_build_object('path',(select coalesce(jsonb_agg(n-'recipients' order by pos),'[]') from jsonb_array_elements(r.path) with ordinality f(n,pos)),
 'currentIndex',r.current_index,'history',(select coalesce(jsonb_agg(jsonb_build_object('nodeId',e.node,'kind',e.kind,'at',e.at)||case when manager then jsonb_build_object('actorId',e.actor,'reason',e.details->>'reason') else '{}' end order by e.seq),'[]') from wow_workflow.events e where e.wid=w and e.run_id=r.id)),
 'materials',wow_workflow.current_materials(r));
 end if;
 elsif p_action='run.advance' then
 select * into r from wow_workflow.runs where wid=w and id=key_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if r.state<>'active' or r.revision<>expected or r.path->r.current_index->>'type' not in('task','materialReview') then raise exception 'CONFLICT';end if;
 if length(btrim(coalesce(p_data->>'reason',''))) not between 3 and 300 then raise exception 'INVALID_REQUEST';end if;
 if r.path->r.current_index->>'type'='materialReview' and (wow_workflow.current_materials(r) is null or r.materials->'unresolved' is distinct from '[]'::jsonb) then raise exception 'CONFLICT';end if;
 update wow_workflow.inbox set state='done' where wid=w and run_id=r.id and node=r.path->r.current_index->>'id' and state='open';
 insert into wow_workflow.events(wid,run_id,node,kind,actor,details) values(w,r.id,r.path->r.current_index->>'id','completed',p_user,
 jsonb_build_object('reason',p_data->>'reason','authority',case when founder then 'founder' else 'owner' end));
 perform wow_workflow.advance(w,r.id,p_user);result=jsonb_build_object('runId',r.id);
 elsif p_action='task.complete' then
 select * into task from wow_workflow.inbox where wid=w and id=key_id and recipient=p_user;
 if not found then raise exception 'NOT_FOUND';end if;
 select * into r from wow_workflow.runs where wid=w and id=task.run_id for update;
 if task.state<>'open' or r.state<>'active' or r.revision<>expected or task.node is distinct from (r.path->r.current_index->>'id') then raise exception 'CONFLICT';end if;
 if not((task.fallback and owner and not exists(select from wow_workflow.recipients(w,r.path->r.current_index->'recipients',task.kind))) or exists(select from wow_workflow.recipients(w,r.path->r.current_index->'recipients',task.kind) x where x.id=p_user)) then raise exception 'ACCESS_DENIED';end if;
 if task.kind='materialReview' and (wow_workflow.current_materials(r) is null or r.materials->'unresolved' is distinct from '[]'::jsonb) then raise exception 'CONFLICT';end if;
 update wow_workflow.inbox set state='done' where wid=w and run_id=r.id and node=task.node and state='open';
 insert into wow_workflow.events(wid,run_id,node,kind,actor) values(w,r.id,task.node,'completed',p_user);
 perform wow_workflow.advance(w,r.id,p_user);result=jsonb_build_object('runId',r.id);
 elsif p_action='materials' then
 with page as materialized (
 select coalesce(wow_workflow.current_materials(x)-'lines',jsonb_build_object('workspaceId',w,'sourceKind',x.source_kind,'sourceId',x.source_id,'sourceRevision',x.source_revision,
 'requirements','[]'::jsonb,'unresolved',jsonb_build_array(jsonb_build_object('code',case when x.state='preparing' then 'WORKFLOW_PREPARING' when x.materials is not null and x.review_code is null then 'INVALID_SNAPSHOT' else coalesce(x.review_code,'SNAPSHOT_NEEDS_REVIEW') end)))) item
 from wow_workflow.runs x where x.wid=w and (case when p_data ? 'runIds' then p_data->'runIds' ? x.id::text else x.state in ('preparing','active','needsReview') end)
 order by x.id limit 101), sizes as (select count(*) n,coalesce(sum(octet_length(item::text)),0) bytes from page)
 select case when n<=100 and bytes<=4000000 then (select coalesce(jsonb_agg(item),'[]') from page) end into items from sizes;
 if items is null then raise exception 'PAYLOAD_TOO_LARGE';end if;
 if p_data ? 'runIds' and jsonb_array_length(p_data->'runIds')<>jsonb_array_length(items) then raise exception 'NOT_FOUND';end if;
 return jsonb_build_object('snapshots',items);
 elsif p_action='scope' then return jsonb_build_object('workspaceId',w);
 else raise exception 'INVALID_REQUEST';end if;
 insert into wow_workflow.receipts values(w,p_user,req,fp,result);
 if founder and mut then
 insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,w,'workflow.'||p_action);
 elsif p_action in ('definition.save','definition.publish','recipe.save','departments.save','automation.save','run.advance','run.recalculate') then
 insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details) values(w,p_user,'workflow',coalesce(key_id::text,rec->>'variantKey'),p_action,
 jsonb_build_object('revision',result->'revision'));end if;
 return result;
end $$;
create or replace function public.wow_workflow_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb;mut boolean;
begin
 mut=p_action in('departments.save','automation.save','definition.save','definition.publish','recipe.save','run.start','run.recalculate','run.advance','task.complete','run.cancel');
 ctx=public.wow_actor(p_user,p_session,null,false,mut);
 return wow_workflow.execute(p_user,ctx,p_action,p_data);
end $$;

-- If the original assignees lose access while a task is open, newly eligible
-- people (or the active owners on fallback) can pick it up from their own inbox.
create or replace function wow_workflow.refresh_inbox(w uuid,who uuid) returns void language sql set search_path='' as $$
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state,fallback,source_context)
 select w,r.id,s.step->>'id',who,s.step->>'type',s.step->>'label','open',not selected.mine,wow_workflow.source_context(r)
 from wow_workflow.runs r cross join lateral(select r.path->r.current_index step)s cross join lateral
 (select coalesce(bool_or(x.id=who),false) mine,count(*) total from wow_workflow.recipients(w,s.step->'recipients',s.step->>'type') x)selected
 where r.wid=w and r.state='active' and s.step->>'type' in('task','materialReview')
 and (selected.mine or (selected.total=0 and exists(select from wow_workflow.eligible(w) a where a.id=who and a.role='owner')))
 -- Hold the current run generation through the upsert. An amendment, cancellation
 -- or completion takes the conflicting run lock before closing assignments.
 order by r.id for share of r
 on conflict(wid,run_id,node,recipient) do update set state='open',fallback=excluded.fallback,source_context=excluded.source_context
 where wow_workflow.inbox.state='cancelled' or (wow_workflow.inbox.state='open' and wow_workflow.inbox.fallback is distinct from excluded.fallback)
$$;
do $$
declare n text;begin
 foreach n in array array['departments','definitions','versions','automation','recipes','runs','inbox','events','receipts','source_history','material_history','worker_clock'] loop
 execute format('alter table wow_workflow.%I enable row level security',n);end loop;end $$;
revoke all on all tables in schema wow_workflow from public,anon,authenticated;
revoke all on all functions in schema wow_workflow from public,anon,authenticated,service_role;
revoke all on function public.wow_workflow_jobs(uuid,uuid),public.wow_workflow_ready(uuid,uuid,integer,jsonb,jsonb),public.wow_workflow_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_workflow_jobs(uuid,uuid),public.wow_workflow_ready(uuid,uuid,integer,jsonb,jsonb),public.wow_workflow_service(uuid,uuid,text,jsonb) to service_role;



-- Source: modules/platform-workflows.sql
-- Explicit founder manufacturing authority, without a tenant account session.

create table if not exists wow_workflow.management_access(
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 wid uuid not null references public.wow_workspaces(id) on delete cascade,
 action text not null,at timestamptz not null default now()
);
create index if not exists workflow_management_access_scope on wow_workflow.management_access(wid,at desc);
alter table wow_workflow.management_access enable row level security;
revoke all on wow_workflow.management_access from public,anon,authenticated,service_role;

create or replace function public.wow_platform_workflow_service(
 p_user uuid,p_session uuid,p_workspace uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.wow_workspaces;ctx jsonb;result jsonb;off integer;items jsonb;mut boolean;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_workspace is null or p_action is null or p_data is null or jsonb_typeof(p_data)<>'object'
 or p_action not in('scope','status','context','definitions','draft','recipes','runs','run','materials','recalculate.input',
   'departments.save','definition.save','definition.publish','recipe.save','source.preview','run.start',
   'run.cancel','run.recalculate','run.advance','automation.save') then raise exception 'INVALID_REQUEST';end if;
 mut=p_action in('departments.save','definition.save','definition.publish','recipe.save','run.start',
   'run.cancel','run.recalculate','run.advance','automation.save');
 if mut then select * into w from public.wow_workspaces where id=p_workspace for update;
 else select * into w from public.wow_workspaces where id=p_workspace for share;end if;
 if w.id is null then raise exception 'NOT_FOUND';end if;
 if w.status<>'active' then raise exception 'ACCESS_DENIED';end if;
 -- Recheck after acquiring the target lock; a revoked founder cannot cross it.
 perform public.wow_platform_require(p_user,p_session);
 if p_action='context' then
   if exists(select 1 from jsonb_object_keys(p_data) k where k<>'offset') then raise exception 'INVALID_REQUEST';end if;
   off=coalesce((p_data->>'offset')::integer,0);
   if off<0 or off>10000 then raise exception 'INVALID_REQUEST';end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',q.record_id,'name',q.label)),'[]') into items from (
     select r.record_id,case when jsonb_typeof(r.payload->'name')='string' then left(r.payload->>'name',160) else '' end label
     from public.wow_records r where r.workspace_id=w.id and r.store='products' and r.deleted_at is null
       and wow_workflow.record_id_ok(r.record_id)
     order by r.record_id limit 200 offset off
   ) q;
   result=jsonb_build_object('workspaceId',w.id,'name',w.name,'products',items,'offset',off,
     'hasMore',exists(select 1 from public.wow_records r where r.workspace_id=w.id and r.store='products'
       and r.deleted_at is null and wow_workflow.record_id_ok(r.record_id) order by r.record_id offset off+200));
 else
   ctx=jsonb_build_object('workspaceId',w.id,'authority','founder',
     'account',jsonb_build_object('id',p_user,'role','founder','permissions','[]'::jsonb));
   result=wow_workflow.execute(p_user,ctx,p_action,p_data);
 end if;
 -- This receipt stores scope and action only, never commercial records or text.
 insert into wow_workflow.management_access(actor,wid,action) values(p_user,w.id,p_action);
 return result;
end $$;
revoke all on function public.wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb) to service_role;



-- Source: modules/workflow-push.sql
-- Workflow device delivery is installed after the workflow and existing push modules.


alter table wow_workflow.inbox add column if not exists push_generation uuid;
create table if not exists wow_workflow.push_notices(
 id uuid primary key,wid uuid not null,inbox_id uuid not null,recipient uuid not null references public.wow_accounts,
 kind text not null check(kind in('workflow.task','workflow.notice')),input_fingerprint bytea not null,
 created_at timestamptz not null default now(),foreign key(wid,inbox_id) references wow_workflow.inbox on delete cascade);
create index if not exists workflow_push_notice_inbox on wow_workflow.push_notices(wid,inbox_id,created_at);
alter table wow_workflow.push_notices enable row level security;
revoke all on wow_workflow.push_notices from public,anon,authenticated,service_role;

create or replace function public.wow_push_eligible(p_role text,p_permissions text[]) returns boolean
language sql immutable set search_path='' as $$
 select p_role='owner' or p_permissions && array['chat.view','gallery.view','orders.view','myorders.view','tasks.view']
$$;

-- Readiness means the installed path and its existing VAPID worker configuration
-- are available. Device subscription and company consent remain separate gates.
create or replace function wow_workflow.push_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.wow_push_control c where c.singleton and c.enabled
 and c.project_origin~'^https://[a-z0-9]{20}\.supabase\.co$'
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_worker_url')=c.project_origin||'/functions/v1/wow-cloud/push-worker'
 and length((select decrypted_secret from vault.decrypted_secrets where name='wow_push_worker_token')) between 32 and 256
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_public')~'^[A-Za-z0-9_-]{87}$'
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_private')~'^[A-Za-z0-9_-]{43}$'
 and coalesce((select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_subject'),'')~'^(https://|mailto:)'
 and exists(select from cron.job where jobname='wow-push-retry' and active and schedule='* * * * *' and command='select public.wow_push_wake();')
 and (select count(*) from pg_trigger where tgenabled in('O','A') and
   ((tgrelid='wow_workflow.inbox'::regclass and tgname in('wow_workflow_push_generation','wow_workflow_push_enqueue'))
   or (tgrelid='wow_workflow.automation'::regclass and tgname='wow_workflow_push_opt_out')))=3)
$$;

-- A reopened inbox row is a new activation even when the source quantities have
-- not changed. Old provider retries cannot inherit this new delivery authority.
create or replace function wow_workflow.push_generation() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
 new.push_generation=case when new.state in('open','notice') then gen_random_uuid() end;
 elsif new.state in('open','notice') and old.state not in('open','notice') then new.push_generation=gen_random_uuid();
 else new.push_generation=old.push_generation;end if;
 return new;
end $$;

create or replace function wow_workflow.enqueue_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs;eid uuid;category text;
begin
 if tg_op='UPDATE' and old.push_generation is not null and
 (new.push_generation is distinct from old.push_generation or new.state not in('open','notice')) then
 update public.wow_push_jobs j set status='cancelled',last_error='WORKFLOW_CHANGED',lease_token=null,lease_until=null
 from public.wow_push_events e where e.id=j.event_id and e.workspace_id=new.wid and e.record_store='workflow'
 and e.record_id->>'id'=old.push_generation::text and j.status in('pending','leased');
 end if;
 if new.state not in('open','notice') or new.push_generation is null or
 (tg_op='UPDATE' and new.push_generation is not distinct from old.push_generation) then return null;end if;
 if not exists(select from wow_workflow.automation a where a.wid=new.wid and a.push_enabled)
 or not wow_workflow.push_ready() then return null;end if;
 if not exists(select from public.wow_push_active_devices d where d.workspace_id=new.wid and d.account_id=new.recipient
 and d.bound_at<=now() and not starts_with(d.device_id,'admin-approval-')) then return null;end if;
 select * into strict r from wow_workflow.runs where wid=new.wid and id=new.run_id;
 category=case when new.kind='notify' then 'workflow.notice' else 'workflow.task' end;
 insert into wow_workflow.push_notices(id,wid,inbox_id,recipient,kind,input_fingerprint)
 values(new.push_generation,new.wid,new.id,new.recipient,category,sha256(convert_to(r.input::text,'UTF8'))) on conflict do nothing;
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details)
 values(new.wid,new.recipient,'workflow',jsonb_build_object('id',new.push_generation,'recipient',new.recipient),0,category,'created','{}')
 on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into eid;
 if eid is not null then
 insert into public.wow_push_jobs(event_id,subscription_id) select eid,d.id from public.wow_push_active_devices d
 where d.workspace_id=new.wid and d.account_id=new.recipient and d.bound_at<=now() and not starts_with(d.device_id,'admin-approval-')
 on conflict(event_id,subscription_id) do nothing;
 end if;return null;
end $$;
drop trigger if exists wow_workflow_push_generation on wow_workflow.inbox;
create trigger wow_workflow_push_generation before insert or update of state on wow_workflow.inbox
 for each row execute function wow_workflow.push_generation();
drop trigger if exists wow_workflow_push_enqueue on wow_workflow.inbox;
create trigger wow_workflow_push_enqueue after insert or update of state on wow_workflow.inbox
 for each row execute function wow_workflow.enqueue_push();

-- Company opt-out permanently withdraws queued delivery authority. A later
-- opt-in authorizes future assignments, without reviving old pending or leased jobs.
create or replace function wow_workflow.cancel_push_on_opt_out() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.wow_push_jobs j set status='cancelled',last_error='WORKFLOW_PUSH_DISABLED',lease_token=null,lease_until=null
 from public.wow_push_events e where e.id=j.event_id and e.workspace_id=old.wid and e.record_store='workflow'
 and j.status in('pending','leased');
 return null;
end $$;
drop trigger if exists wow_workflow_push_opt_out on wow_workflow.automation;
create trigger wow_workflow_push_opt_out after update of push_enabled on wow_workflow.automation
 for each row when (old.push_enabled and not new.push_enabled) execute function wow_workflow.cancel_push_on_opt_out();

-- The existing worker invokes this during both preparation and its immediate
-- pre-send recheck. Only a fixed route and event class leave the database.
create or replace function wow_workflow.push_payload(p_id uuid,p_workspace uuid,p_recipient uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',n.kind,'route','workflows','tab','inbox')
 from wow_workflow.push_notices n join wow_workflow.inbox i on i.wid=n.wid and i.id=n.inbox_id and i.push_generation=n.id
 join wow_workflow.runs r on r.wid=i.wid and r.id=i.run_id
 join wow_workflow.versions v on (v.wid,v.id,v.revision)=(r.wid,r.definition,r.version)
 join wow_workflow.automation cfg on cfg.wid=r.wid and cfg.push_enabled
 join wow_workflow.eligible(p_workspace) a on a.id=p_recipient
 cross join lateral(select f.node from jsonb_array_elements(v.graph->'nodes') f(node) where f.node->>'id'=i.node) s
 where n.id=p_id and n.wid=p_workspace and n.recipient=p_recipient and i.recipient=p_recipient
 and n.created_at>now()-interval '24 hours' and wow_workflow.push_ready()
 and n.input_fingerprint=sha256(convert_to(r.input::text,'UTF8'))
 and ((n.kind='workflow.notice' and i.kind='notify' and i.state='notice' and r.state in('active','completed'))
   or (n.kind='workflow.task' and i.kind in('task','materialReview') and i.state='open' and r.state='active' and r.path->r.current_index->>'id'=i.node))
 and (exists(select from wow_workflow.recipients(r.wid,s.node->'recipients',i.kind) x where x.id=p_recipient)
   or (i.fallback and a.role='owner' and not exists(select from wow_workflow.recipients(r.wid,s.node->'recipients',i.kind))))
$$;

-- Extend the already installed source allowlist and formatter rather than
-- replacing the existing chat, gallery, call, support or announcement branches.
do $patch$
declare definition text;expression text;body text;
 marker text=E'begin\n  if p_kind=';
 replacement text=$body$begin
  -- Workflow notice authorization.
  if p_kind in('workflow.task','workflow.notice') then
    if p_source is null or p_source !~* '^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}$' then return null;end if;
    notice=wow_workflow.push_payload(p_source::uuid,p_workspace,p_recipient);
    if notice->>'kind' is distinct from p_kind then return null;end if;
    return notice-'kind';
  end if;
  if p_kind=$body$;
begin
 select pg_get_constraintdef(oid) into definition from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if definition is null then raise exception 'WORKFLOW_PUSH_SOURCE_GUARD_MISSING';end if;
 if strpos(definition,'''workflow''')=0 then
 if left(definition,7)<>'CHECK (' or right(definition,1)<>')' then raise exception 'WORKFLOW_PUSH_SOURCE_GUARD_CHANGED';end if;
 expression=substr(definition,8,length(definition)-8);
 alter table public.wow_push_events drop constraint wow_push_events_source_check;
 execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||expression||') or '
 ||$guard$(record_store='workflow' and kind in('workflow.task','workflow.notice') and action='created' and actor_id is null and recipient_id is not null
 and details='{}'::jsonb and jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
 and record_id ?& array['id','recipient'] and record_id-'id'-'recipient'='{}'::jsonb and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'-- Workflow notice authorization.')=0 then
 if strpos(body,marker)=0 then raise exception 'WORKFLOW_PUSH_PAYLOAD_HOOK_MISSING';end if;
 execute replace(body,marker,replacement);
 end if;
end $patch$;

revoke all on function wow_workflow.push_ready(),wow_workflow.push_generation(),wow_workflow.enqueue_push(),wow_workflow.cancel_push_on_opt_out(),wow_workflow.push_payload(uuid,uuid,uuid)
 from public,anon,authenticated,service_role;



-- Source: modules/chat-business.sql
-- Extend the installed private chat RPC in place. Other releases have already
-- updated its company-storage lookup, which must survive this upgrade.

alter table wow_collab.members
  add column if not exists follow_up text not null default 'none'
    check (follow_up in ('none','measurements','approval','production','delivery')),
  add column if not exists mark_wallpaper text not null default 'off' check (mark_wallpaper in ('off','auto','day','night')),
  add column if not exists draft_mentions jsonb not null default '[]' check (jsonb_typeof(draft_mentions)='array'),
  add column if not exists draft_revision bigint not null default 0 check (draft_revision>=0);

-- The handle in the body and a chosen UUID must resolve to the same active
-- member. Legacy typed handles still resolve on the server.
create or replace function wow_collab.message_mentions(r wow_collab.rooms, sender uuid, body text, picked jsonb)
returns uuid[] language plpgsql stable set search_path='' as $$
declare hits uuid[]; handles jsonb; ids jsonb; targets jsonb;
begin
  -- Accept the former internal UUID array as well as the current request shape.
  if jsonb_typeof(picked)='object' then ids:=picked->'mentionIds'; targets:=picked->'mentionTargets';
  else ids:=picked; end if;
  select coalesce(array_agg(a.id order by a.id),'{}'),coalesce(jsonb_object_agg(a.id,a.username),'{}') into hits,handles
  from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
  where m.room_id=r.id and m.state='active' and a.workspace_id=r.workspace_id and a.id<>sender
    and a.deleted_at is null and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,r)
    and a.username=any(array(select hit[2] from regexp_matches(lower(body),'(^|[^[:alnum:]_.@-])@([[:alnum:]_.@-]+)','g') hit));
  if ids is not null or targets is not null then
    if r.kind='direct' or jsonb_typeof(ids) is distinct from 'array' then raise exception 'INVALID_MENTION';end if;
    if jsonb_array_length(ids)>99 or exists(select from jsonb_array_elements_text(ids) p(id)
       where (handles ? p.id) is not true) then raise exception 'INVALID_MENTION';end if;
  end if;
  if targets is not null then
    if jsonb_typeof(targets) is distinct from 'array' then raise exception 'INVALID_MENTION';end if;
    if jsonb_array_length(targets)<>jsonb_array_length(ids) or jsonb_array_length(targets)>99
       or (select count(distinct t->>'id') from jsonb_array_elements(targets) t)<>jsonb_array_length(targets)
       or exists(select from jsonb_array_elements(targets) t where
          (ids ? (t->>'id') and t=jsonb_build_object('id',t->>'id','username',handles->(t->>'id'))) is not true)
       then raise exception 'INVALID_MENTION';end if;
  end if;
  return hits;
end $$;
revoke all on function wow_collab.message_mentions(wow_collab.rooms,uuid,text,jsonb) from public,anon,authenticated;

do $migration$
declare
  definition text:=pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure);
  change record;
  original text:=$old$select coalesce(array_agg(a.id),'{}') into mentioned_ids from public.wow_accounts a join wow_collab.members m on a.id=m.account_id where
    m.room_id=rid and m.state='active' and wow_collab.eligible(a) and a.username=any(array(select hit[2] from regexp_matches(lower(txt),'(^|[^[:alnum:]_.-])@([[:alnum:]_.-]+)','g') hit));$old$;
  replacement text:=$new$mentioned_ids:=wow_collab.message_mentions(room,uid,txt,p_data);$new$;
begin
  -- Upgrade services that already installed the first business-chat migration.
  definition:=replace(definition,$old$wow_collab.message_mentions(room,uid,txt,p_data->'mentionIds')$old$,
    $new$wow_collab.message_mentions(room,uid,txt,p_data)$new$);
  definition:=replace(definition,$old$if p_data ? 'mentionIds' then$old$,$new$if p_data ?| array['mentionIds','mentionTargets'] then$new$);
  for change in select * from (values
    ($old$select wow_collab.person(a)||jsonb_build_object('role',m.role,'state',m.state) person,a.name,a.id from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
    where m.room_id=rid and (m.state='active' or (member.role in ('owner','moderator') and m.state='banned')) and wow_collab.eligible(a)$old$,
     $new$select (case when current_member.eligible then wow_collab.person(a) else
      jsonb_build_object('id',a.id,'name',a.name,'eligible',false) end)||jsonb_build_object('role',m.role,'state',m.state) person,a.name,a.id
    from wow_collab.members m join public.wow_accounts a on a.id=m.account_id and a.workspace_id=wid
    cross join lateral(select a.deleted_at is null and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,room) as eligible) current_member
    where m.room_id=rid and ((current_member.eligible and (m.state='active' or (member.role in ('owner','moderator') and m.state='banned')))
      or (not current_member.eligible and room.kind<>'direct' and m.state='active' and m.account_id<>uid
       and (ctx#>>'{account,role}'='owner' or (ctx#>'{account,permissions}') ? 'chat.edit')
       and ((member.role='owner' and m.role<>'owner') or (member.role='moderator' and m.role='member'))))$new$),
    ($old$select * into acct from public.wow_accounts a where a.id=target and a.workspace_id=wid and wow_collab.eligible(a);$old$,
     $new$select * into acct from public.wow_accounts a where a.id=target and a.workspace_id=wid and
   ((a.deleted_at is null and wow_collab.eligible(a)) or (p_data->>'operation' in ('remove','ban') and exists(
     select from wow_collab.members m where m.room_id=rid and m.account_id=a.id and m.state='active')));$new$),
    ($old$values(rid,uid,ev,wow_collab.person(acct)->>'name');$old$,
     $new$values(rid,uid,ev,case when acct.deleted_at is null and wow_collab.eligible(acct) and wow_collab.room_allowed(acct.id,acct.role,room)
      then wow_collab.person(acct)->>'name' else '' end);$new$),
    ($old$'muted',m.muted,'archived',m.archived,$old$,
     $new$'muted',m.muted,'archived',m.archived,
    'followUp',case when ctx#>>'{account,role}'='customer' then 'none' else m.follow_up end,$new$),
    ($old$'attachment',last_msg.asset_id is not null or last_msg.native_file_id is not null,$old$,
     $new$'incoming',last_msg.author_id<>uid and last_msg.event is null,'mentionedMe',uid=any(last_msg.mentions),
    'attachment',last_msg.asset_id is not null or last_msg.native_file_id is not null,$new$),
    ($old$'draft',member.draft,'wallpaper',member.wallpaper,$old$,
     $new$'draft',member.draft,'draftRevision',member.draft_revision::text,'draftMentions',member.draft_mentions,'markWallpaper',member.mark_wallpaper,
   'followUp',case when ctx#>>'{account,role}'='customer' then 'none' else member.follow_up end,'wallpaper',member.wallpaper,$new$),
    ($old$strpos(lower(b.name),lower(term))>0$old$,
     $new$strpos(lower(coalesce(b.name,wow_collab.shared_file(x.native_file_id,x.author_id,wid)->>'name')),lower(term))>0$new$),
    ($old$elsif p_action='draft' then update wow_collab.members m set draft=txt where m.room_id=rid and m.account_id=uid;$old$,
     $new$elsif p_action='draft' then
   items:='[]'::jsonb;
   if p_data ?| array['mentionIds','mentionTargets'] then
    perform wow_collab.message_mentions(room,uid,txt,p_data);
    select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'username',a.username) order by a.id),'[]') into items
     from public.wow_accounts a where a.workspace_id=wid and a.id=any(array(select jsonb_array_elements_text(p_data->'mentionIds')::uuid));
   end if;
   update wow_collab.members m set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1
    where m.room_id=rid and m.account_id=uid and m.state='active'
    and (not (p_data ? 'draftRevision') or m.draft_revision=(p_data->>'draftRevision')::bigint)
    returning m.draft_revision into cursor_id;
   if found then return jsonb_build_object('saved',true,'draftRevision',cursor_id::text); end if;
   return jsonb_build_object('saved',false);$new$),
    ($old$draft='' where m.room_id=rid and m.account_id=uid;$old$,
     $new$draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1 where m.room_id=rid and m.account_id=uid;$new$),
    ($old$role='member',draft='',typing_until=null$old$,
     $new$role='member',draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1,follow_up='none',mark_wallpaper='off',typing_until=null$new$),
    ($old$update wow_collab.members m set muted=coalesce$old$,
     $new$if p_data ? 'followUp' then
    if ctx#>>'{account,role}'='customer' then raise exception using message='ACCESS_DENIED'; end if;
    if coalesce(p_data->>'followUp','') not in ('none','measurements','approval','production','delivery') then raise exception using message='INVALID_REQUEST'; end if;
   end if;
   if p_data ? 'markWallpaper' and ((p_data->>'wallpaper') is distinct from 'plain' or
      coalesce(p_data->>'markWallpaper','') not in ('off','auto','day','night')) then raise exception 'INVALID_REQUEST';end if;
   update wow_collab.members m set mark_wallpaper=case when p_data ? 'wallpaper' then coalesce(p_data->>'markWallpaper','off') else m.mark_wallpaper end,
    follow_up=coalesce(p_data->>'followUp',m.follow_up),muted=coalesce$new$),
    ($old$update wow_collab.members m set draft=case when m.draft=txt then '' else m.draft end,typing_until=null where m.room_id=rid and m.account_id=uid and p_action='send';$old$,
     $new$if p_action='send' then
   update wow_collab.members m set draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'
    and (case when p_data ? 'draftRevision' then m.draft_revision=(p_data->>'draftRevision')::bigint else m.draft=txt end);
  end if;$new$)
  ) fragments(original,replacement)
  loop
    if strpos(definition,change.replacement)>0 then continue; end if;
    if strpos(definition,change.original)=0 or
       strpos(substr(definition,strpos(definition,change.original)+length(change.original)),change.original)>0 then
      raise exception 'Unexpected installed chat service definition; cannot apply business chat upgrade';
    end if;
    definition:=replace(definition,change.original,change.replacement);
  end loop;
  if (length(definition)-length(replace(definition,replacement,'')))/length(replacement)<>2 then
    if (length(definition)-length(replace(definition,original,'')))/length(original)<>2 then
      raise exception 'Unexpected chat mention lookup; cannot patch sending and editing';
    end if;
    definition:=replace(definition,original,replacement);
  end if;
  execute definition;
end $migration$;

-- Apply after the installed push modules. Standalone chat installations do not
-- have a Web Push bridge. Its existing per-recipient mute/read checks remain.
do $push$
declare
  signature regprocedure:=to_regprocedure('wow_notify.payload(text,text,uuid,uuid)');
  original text:=$old$'messageId',n.message_id::text,'expiresAt',m.expires_at$old$;
  replacement text:=$new$'messageId',n.message_id::text,'mentioned',p_recipient=any(m.mentions),'expiresAt',m.expires_at$new$;
  definition text;
begin
  if signature is null then return;end if;
  definition:=pg_get_functiondef(signature);
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed notification payload; cannot add recipient mention';
  end if;
  execute replace(definition,original,replacement);
end $push$;



-- Source: modules/chat-production.sql
-- Private chat stores a typed pointer. Prices and the commercial document stay in wow_records.


create or replace function wow_collab.production_id(v jsonb,allow_number boolean)
returns boolean language sql immutable set search_path='' as $$
 select wow_workflow.record_id_ok(v) and (allow_number or jsonb_typeof(v)='string')
$$;
create or replace function wow_collab.production_ref_valid(ref jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case when jsonb_typeof(ref)='object' then
   ref-array['invoiceId','ticketId','lineId']='{}'::jsonb and wow_collab.production_id(ref->'invoiceId',true)
   and wow_collab.production_id(ref->'ticketId',false) and (not ref ? 'lineId' or wow_collab.production_id(ref->'lineId',false))
 else false end
$$;
alter table wow_collab.rooms add column if not exists group_type text not null default 'general'
 check(group_type='general' or (kind='group' and group_type='manufacturing'));
alter table wow_collab.messages add column if not exists production_ref jsonb
 check(production_ref is null or (wow_collab.production_ref_valid(production_ref) and native_file_id is null and asset_id is null));

create or replace function wow_collab.production_staff(a public.wow_accounts,wid uuid)
returns boolean language sql stable set search_path='' as $$
 select coalesce(a.workspace_id=wid and a.role<>'customer' and a.deleted_at is null and wow_collab.eligible(a)
  and (a.role='owner' or 'manufacturing.view'=any(a.permissions)),false)
$$;

create or replace function wow_collab.production_room(rid uuid,uid uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from wow_collab.rooms r
   join wow_collab.members m on m.room_id=r.id and m.state='active'
   left join public.wow_accounts a on a.id=m.account_id
   where r.id=rid and r.active and (r.kind='direct' or (r.kind='group' and r.group_type='manufacturing'))
   group by r.id having bool_or(m.account_id=uid) and bool_and(wow_collab.production_staff(a,r.workspace_id))
   and (r.kind<>'direct' or count(*)=2))
$$;

create or replace function wow_collab.production_group(rid uuid,uid uuid,group_type text)
returns void language plpgsql set search_path='' as $$
begin
 if group_type is null or group_type not in ('general','manufacturing') then raise exception 'INVALID_REQUEST'; end if;
 update wow_collab.rooms r set group_type=$3 where r.id=rid and r.kind='group' and exists(
   select from public.wow_accounts a where a.workspace_id=r.workspace_id and a.id=uid and a.role='owner');
 if not found or (group_type='manufacturing' and not wow_collab.production_room(rid,uid)) then raise exception 'ACCESS_DENIED';end if;
end $$;

-- Expiry maintenance, explicit deletion and future deletion paths all scrub the pointer.
create or replace function wow_collab.clear_deleted_production_ref()
returns trigger language plpgsql set search_path='' as $$
begin new.production_ref:=null;return new;end $$;
drop trigger if exists clear_deleted_production_ref on wow_collab.messages;
create trigger clear_deleted_production_ref before update of deleted on wow_collab.messages for each row
 when (new.deleted and new.production_ref is not null) execute function wow_collab.clear_deleted_production_ref();

create or replace function wow_collab.production_line_valid(line jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(wow_collab.production_id(line->'id',false) and jsonb_typeof(line#>'{item,name}')='string'
   and line->>'status' in ('pending','in_progress','completed') and jsonb_typeof(line->'note')='string'
   and case when jsonb_typeof(line#>'{item,qty}')='number' then (line#>>'{item,qty}')::numeric between 1 and 9007199254740991
     and trunc((line#>>'{item,qty}')::numeric)=(line#>>'{item,qty}')::numeric else false end
   and case when jsonb_typeof(line#>'{item,dimPieces}')='array' then not exists(
     select from jsonb_array_elements(line#>'{item,dimPieces}') piece where jsonb_typeof(piece) not in ('object','array')) else false end
   and case when jsonb_typeof(line->'history')='array' then not exists(
     select from jsonb_array_elements(line->'history') h
     where (h->>'status' in ('pending','in_progress','completed') and jsonb_typeof(h->'note')='string') is not true) else false end,false)
$$;

-- Check the entire saved ticket before selecting a line. A malformed sibling, a duplicate line ID,
-- an old ticket ID, or a string/number mismatch must never yield a plausible progress summary.
create or replace function wow_collab.production_project(doc jsonb,ref jsonb,with_ids boolean)
returns jsonb language plpgsql immutable set search_path='' as $$
declare ticket jsonb:=doc->'manufacturingTicket'; rows jsonb; valid boolean;
begin
 -- Match the commercial invoice lifecycle used by purchasing and annual sales, including legacy flags.
 if exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided']) as flags(flag)
     where coalesce(doc->flag,'null'::jsonb) not in ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb))
   or lower(btrim(coalesce(doc->>'status',''))) in ('draft','void','cancelled','canceled')
   or not wow_collab.production_ref_valid(ref) or
  (doc->'id'=ref->'invoiceId' and ticket->'version'='1'::jsonb
   and ticket->'id'=ref->'ticketId' and ticket->'invoiceId'=ref->'invoiceId' and jsonb_typeof(ticket->'invoiceNo')='string'
   and jsonb_typeof(ticket->'lines')='array') is not true then return null;end if;
 select count(*)>0 and count(*)=count(distinct line->'id') and bool_and(wow_collab.production_line_valid(line)),
     jsonb_agg(jsonb_build_object('model',left(line#>>'{item,name}',250),'qty',line#>'{item,qty}','status',line->'status')
       || case when with_ids then jsonb_build_object('id',line->'id') else '{}'::jsonb end order by pos)
       filter(where not ref ? 'lineId' or line->'id'=ref->'lineId')
 into valid,rows from jsonb_array_elements(ticket->'lines') with ordinality as lines(line,pos);
 if not valid or rows is null then return null;end if;
 return jsonb_build_object('available',true,'scope',case when ref ? 'lineId' then 'line' else 'order' end,'number',left(ticket->>'invoiceNo',180),'lines',rows);
end $$;

create or replace function wow_collab.production_order(wid uuid,ref jsonb,with_ids boolean)
returns jsonb language sql stable set search_path='' as $$
 select wow_collab.production_project(q.payload,ref,with_ids) from public.wow_records q
 where q.workspace_id=wid and q.store='invoices' and q.record_id=ref->'invoiceId' and q.deleted_at is null
$$;

create or replace function wow_collab.production_card(rid uuid,viewer uuid,author uuid,ref jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare wid uuid; projection jsonb;
begin
 if ref is null then return null;end if;
 if wow_collab.production_room(rid,viewer) then
   select r.workspace_id into wid from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id
    join public.wow_accounts a on a.id=m.account_id where r.id=rid and m.account_id=author and m.state='active'
    and wow_collab.production_staff(a,r.workspace_id) and (a.role='owner' or 'chat.edit'=any(a.permissions));
   if found then projection:=wow_collab.production_order(wid,ref,false);end if;
 end if;
 return coalesce(projection,'{"available":false}'::jsonb);
end $$;

-- Record identity stays typed, including old numeric invoices.
-- Filter the bounded order-number field before validating candidate tickets.
create or replace function wow_collab.production_orders(wid uuid,term text,skip integer)
returns jsonb language sql stable set search_path='' as $$
 with page as materialized (
  select q.record_id,ref.val, left(q.payload#>>'{manufacturingTicket,invoiceNo}',180) as number
  from public.wow_records q cross join lateral (select jsonb_build_object('invoiceId',q.record_id,'ticketId',q.payload#>'{manufacturingTicket,id}') val) ref
  where q.workspace_id=wid and q.store='invoices' and q.deleted_at is null and q.payload ? 'manufacturingTicket'
   and strpos(lower(left(q.payload#>>'{manufacturingTicket,invoiceNo}',180)),lower(term))>0
   and wow_collab.production_project(q.payload,ref.val,false) is not null
  order by q.record_id limit 26 offset skip)
 select jsonb_build_object('orders',coalesce((select jsonb_agg(jsonb_build_object('number',p.number,'ref',p.val) order by p.record_id)
 from (select * from page order by record_id limit 25)p),'[]'::jsonb),'more',(select count(*)>25 from page))
$$;

-- Extend the installed functions in place to preserve the storage, mentions, drafts and push migrations.
do $upgrade$
declare patch record; definition text; definitions jsonb:='{}'; service regprocedure:='public.wow_chat_service(text,jsonb)'::regprocedure;
begin
 -- Upgrade the previous install as well as an untouched chat schema.
 definition:=pg_get_functiondef(service);
 definition:=replace(definition,$old$if not wow_collab.production_room(rid,uid) or wow_collab.production_order(wid,p_data->'productionRef',false) is null then$old$,
  $new$if not wow_collab.production_room(rid,uid) then$new$);
 definition:=replace(definition,$old$if room.group_type='manufacturing' and ev in ('add','unban')$old$,
  $new$if room.group_type='manufacturing' and ev in ('add','unban','promote')$new$);
 definitions:=jsonb_build_object(service::text,definition);
 for patch in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action not in ('init','rooms'$a$,$b$if p_action not in ('production.orders','production.order','init','rooms'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$when p_action in ('init','rooms','people'$a$,$b$when p_action in ('production.orders','production.order','init','rooms','people'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$p_action not in ('rooms','people','feed'$a$,$b$p_action not in ('production.orders','production.order','rooms','people','feed'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'emoji',r.emoji,'description',r.description$a$,$b$'groupType',r.group_type,'productionAllowed',wow_collab.production_room(r.id,uid),'emoji',r.emoji,'description',r.description$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$left(last_msg.text_body,140)$a$,$b$case when last_msg.production_ref is null then left(last_msg.text_body,140) else '' end$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'at',last_msg.created_at$a$,$b$'production',last_msg.production_ref is not null,'at',last_msg.created_at$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'created');$a$,
   $b$if p_data ? 'groupType' then perform wow_collab.production_group(rid,uid,p_data->>'groupType');end if;
  insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'created');$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$update wow_collab.rooms r set title=$a$,
   $b$if p_data ? 'groupType' then perform wow_collab.production_group(rid,uid,p_data->>'groupType');end if;
  update wow_collab.rooms r set title=$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if acct.role='customer' and ev in$a$,
   $b$if room.group_type='manufacturing' and ev in ('add','unban','promote') and not wow_collab.production_staff(acct,wid) then raise exception 'ACCESS_DENIED';end if;
  if acct.role='customer' and ev in$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action='reserve' then
  if p_data$a$,
   $b$if p_action in ('production.orders','production.order') then
  if not wow_collab.production_room(rid,uid) then raise exception 'ACCESS_DENIED';end if;
  if p_action='production.orders' then
   if length(term)>100 or coalesce((p_data->>'offset')::integer,0) not between 0 and 100000 then raise exception 'INVALID_REQUEST';end if;
   return wow_collab.production_orders(wid,term,coalesce((p_data->>'offset')::integer,0));
  end if;
  items:=wow_collab.production_order(wid,p_data->'ref',true);
  if items is null then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  return items;
 end if;
 if p_action='reserve' then
  if p_data$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action in ('send','forward') then
  digest:=$a$,
   $b$if p_action in ('send','forward') then
  if p_data ? 'productionRef' then
   if p_action<>'send' or aid is not null or file_ref is not null or not wow_collab.production_ref_valid(p_data->'productionRef') then raise exception 'INVALID_REQUEST';end if;
   if not wow_collab.production_room(rid,uid) then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  end if;
  digest:=$b$),
  -- A committed identical request returns its original ID under the current authorized room and
  -- author. Only a fresh send needs the underlying ticket to still exist.
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if (select count(*) from wow_collab.messages x where x.author_id=uid and x.created_at>now()-interval '1 minute')$a$,
   $b$if p_data ? 'productionRef' and wow_collab.production_order(wid,p_data->'productionRef',false) is null then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  if (select count(*) from wow_collab.messages x where x.author_id=uid and x.created_at>now()-interval '1 minute')$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'expiresAt',last_msg.expires_at) end) obj$a$,
   $b$'expiresAt',last_msg.expires_at) || case when last_msg.production_ref is not null and
     wow_collab.production_card(r.id,uid,last_msg.author_id,last_msg.production_ref)->>'available'<>'true'
     then '{"incoming":false,"mentionedMe":false}'::jsonb else '{}'::jsonb end end) obj$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$and (not coalesce((p_data->>'mentioned')::boolean,false) or uid=any(x.mentions))$a$,
   $b$and (x.production_ref is null or (not coalesce((p_data->>'mentioned')::boolean,false) and (p_data->>'kind') is distinct from 'links')
    or wow_collab.production_card(rid,uid,x.author_id,x.production_ref)->>'available'='true')
   and (not coalesce((p_data->>'mentioned')::boolean,false) or uid=any(x.mentions))$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'event',m.event,'mentions',m.mentions$a$,
   $b$'event',m.event,'mentions',case when m.production_ref is null or live.card->>'available'='true' then m.mentions else '{}'::uuid[] end$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if source_msg.id is null or source_msg.native_file_id is not null$a$,
   $b$if source_msg.id is null or source_msg.production_ref is not null or source_msg.native_file_id is not null$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if txt='' and aid is null and file_ref is null then$a$,$b$if txt='' and aid is null and file_ref is null and not p_data ? 'productionRef' then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$text_body,asset_id,native_file_id,reply_id,forwarded,expires_at,mentions)$a$,$b$text_body,asset_id,native_file_id,production_ref,reply_id,forwarded,expires_at,mentions)$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$txt,aid,file_ref,parent_msg.id,$a$,$b$txt,aid,file_ref,p_data->'productionRef',parent_msg.id,$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$and (term='' or strpos(lower(x.text_body),lower(term))>0$a$,
   $b$and (term='' or x.production_ref is null) and (term='' or strpos(lower(x.text_body),lower(term))>0$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if txt='' and msg.asset_id is null and msg.native_file_id is null then$a$,
   $b$if msg.production_ref is not null and not wow_collab.production_room(rid,uid) then raise exception 'ACCESS_DENIED';end if;
  if txt='' and msg.asset_id is null and msg.native_file_id is null and msg.production_ref is null then$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'text',m.text_body,'asset'$a$,
   $b$'text',case when m.production_ref is null or live.card->>'available'='true' then m.text_body else '' end,'production',live.card,'asset'$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'text',left(q.text_body,160)$a$,
   $b$'text',case when q.production_ref is null then left(q.text_body,160) else '' end$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'attachment',q.asset_id is not null or q.native_file_id is not null$a$,
   $b$'attachment',q.asset_id is not null or q.native_file_id is not null or q.production_ref is not null$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$group by e.emoji) q),'{}'))$a$,
   $b$group by e.emoji) q),'{}'))
 from (select wow_collab.production_card(m.room_id,uid,m.author_id,m.production_ref) card offset 0) live$b$),
  ('public.wow_chat_push_allowed(uuid,uuid,uuid,bigint)'::regprocedure,$a$and a.workspace_id=r.workspace_id and wow_collab.eligible(a)$a$,
   $b$and (msg.production_ref is null or wow_collab.production_card(r.id,a.id,msg.author_id,msg.production_ref)->>'available'='true')
 and a.workspace_id=r.workspace_id and wow_collab.eligible(a)$b$)
 ) patches(signature,before_fragment,after_fragment)
 loop
  definition:=coalesce(definitions->>patch.signature::text,pg_get_functiondef(patch.signature));
  if strpos(definition,patch.after_fragment)>0 then continue;end if;
  if (length(definition)-length(replace(definition,patch.before_fragment,'')))/length(patch.before_fragment)<>1 then
    raise exception 'Unexpected installed definition for %; cannot apply production chat migration',patch.signature;
  end if;
  definitions:=definitions||jsonb_build_object(patch.signature::text,replace(definition,patch.before_fragment,patch.after_fragment));
 end loop;
for definition in select value from jsonb_each_text(definitions) loop execute definition;end loop;
end $upgrade$;
revoke all on function wow_collab.production_id(jsonb,boolean),wow_collab.production_ref_valid(jsonb),
 wow_collab.production_staff(public.wow_accounts,uuid),wow_collab.production_room(uuid,uuid),
 wow_collab.production_group(uuid,uuid,text),wow_collab.production_project(jsonb,jsonb,boolean),
 wow_collab.production_order(uuid,jsonb,boolean),wow_collab.production_card(uuid,uuid,uuid,jsonb),
 wow_collab.clear_deleted_production_ref(),wow_collab.production_line_valid(jsonb),
 wow_collab.production_orders(uuid,text,integer) from public,anon,authenticated;



-- Source: modules/company-call-controls.sql
-- Founder-only, independent controls. Existing companies inherit their plans until edited.

create table if not exists wow_limits.company_calls (
  workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
  enabled boolean not null default true,
  voice_minutes integer check(voice_minutes between 0 and 100000),
  video_minutes integer check(video_minutes between 0 and 100000),
  version integer not null default 1 check(version>0)
);
alter table wow_limits.company_calls enable row level security;
revoke all on wow_limits.company_calls from public,anon,authenticated;

-- The founder's sales report is populated privately at deployment. Neither normal
-- plan-list requests nor the static site contain the document.
create table if not exists wow_limits.founder_cost_report (
  singleton boolean primary key default true check(singleton),
  html text not null check(octet_length(html) between 1 and 524288),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_cost_report enable row level security;
revoke all on wow_limits.founder_cost_report from public,anon,authenticated,service_role;

create table if not exists wow_limits.founder_cost_report_translations (
  language text primary key check(language in ('en','tr','fr','ru')),
  html text not null check(octet_length(html) between 1 and 524288),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_cost_report_translations enable row level security;
revoke all on wow_limits.founder_cost_report_translations from public,anon,authenticated,service_role;

create table if not exists wow_limits.founder_guides (
  id uuid primary key,
  filename text not null check(length(filename) between 1 and 128),
  category text not null check(length(category) between 1 and 64),
  content_type text not null check(content_type in ('application/pdf','text/plain;charset=utf-8','text/markdown;charset=utf-8')),
  content bytea not null check(octet_length(content) between 1 and 1048576),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_guides enable row level security;
revoke all on wow_limits.founder_guides from public,anon,authenticated,service_role;

-- The built-in report is trusted deployment content. Uploaded files can never
-- replace it or become executable markup in the founder's application.
create or replace view wow_limits.founder_guide_files as
 select id::text, filename, category, content_type, content, updated_at from wow_limits.founder_guides
 union all select 'cost-report','Mark-Robot-Cost-Report-AR.html','pricing','text/html;charset=utf-8',
   convert_to(html,'UTF8'),updated_at from wow_limits.founder_cost_report;
revoke all on wow_limits.founder_guide_files from public,anon,authenticated,service_role;

create or replace function wow_limits.founder_guides_action(action_name text,doc jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare op text:=doc->>'operation'; target text:=doc->>'id'; filename_in text;
 category_in text; mime text; data bytea; input_size integer; existing wow_limits.founder_guides;
 file_count integer; file_bytes bigint; result jsonb;
 lang text:=lower(split_part(replace(coalesce(doc->>'language','ar'),'_','-'),'-',1));
begin
 if jsonb_typeof(doc) is distinct from 'object' then raise exception 'INVALID_REQUEST';end if;
 if op='add' and action_name='platform.plans.save' then
   if target is null or target !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or jsonb_typeof(doc->'filename') is distinct from 'string'
      or jsonb_typeof(doc->'base64') is distinct from 'string'
      or (doc?'category' and jsonb_typeof(doc->'category') is distinct from 'string')
      then raise exception 'INVALID_REQUEST';end if;
   target:=lower(target);filename_in:=btrim(doc->>'filename');category_in:=coalesce(btrim(doc->>'category'),'general');
   if length(filename_in) not between 1 and 128 or length(category_in) not between 1 and 64
      or (filename_in||category_in)~'[[:cntrl:]]' or filename_in~'[/\\:*?"<>|]'
      or position(chr(8238) in filename_in)>0 or left(filename_in,1)='.' then raise exception 'INVALID_REQUEST';end if;
   mime:=case lower(substring(filename_in from '[.]([[:alnum:]]+)$')) when 'pdf' then 'application/pdf'
     when 'txt' then 'text/plain;charset=utf-8' when 'md' then 'text/markdown;charset=utf-8' end;
   input_size:=length(doc->>'base64');
   if mime is null or input_size not between 4 and 1398104 then raise exception 'INVALID_REQUEST';end if;
   begin
     data:=decode(doc->>'base64','base64');
     if octet_length(data) not between 1 and 1048576 then raise exception 'INVALID_REQUEST';end if;
     if mime='application/pdf' then
       if substring(data from 1 for 5)<>convert_to('%PDF-','UTF8') then raise exception 'INVALID_REQUEST';end if;
     else perform convert_from(data,'UTF8');end if;
   exception when data_exception then raise exception 'INVALID_REQUEST';end;
   perform pg_advisory_xact_lock(hashtextextended('wow-founder-guide-storage',0));
   select * into existing from wow_limits.founder_guides where id=target::uuid;
   if found then
     if (existing.filename,existing.category,existing.content) is distinct from (filename_in,category_in,data)
       then raise exception 'CONFLICT';end if;
   else
     select count(*),coalesce(sum(octet_length(content)),0) into file_count,file_bytes from wow_limits.founder_guides;
     if file_count>=40 or file_bytes+octet_length(data)>10485760 then raise exception 'STORAGE_LIMIT_REACHED';end if;
     insert into wow_limits.founder_guides(id,filename,category,content_type,content)
       values(target::uuid,filename_in,category_in,mime,data);
   end if;
 elsif op in ('read','list') and action_name='platform.plans.list' then
   if op='read' and (target is null or length(target)>36) then raise exception 'INVALID_REQUEST';end if;
 else raise exception 'INVALID_REQUEST';end if;
 with localized as (
   select g.id,case when tr.language is null then g.filename else replace(g.filename,'-AR.','-'||upper(tr.language)||'.') end filename,
     g.category,g.content_type,coalesce(convert_to(tr.html,'UTF8'),g.content) content,
     coalesce(tr.updated_at,g.updated_at) updated_at,coalesce(tr.language,'ar') language
   from wow_limits.founder_guide_files g left join wow_limits.founder_cost_report_translations tr
     on g.id='cost-report' and tr.language=lang
   where op='list' or g.id=target
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'category',f.category,
   'contentType',f.content_type,'sizeBytes',octet_length(f.content),'sha256',encode(sha256(f.content),'hex'),
   'updatedAt',f.updated_at)||case when f.id='cost-report' then jsonb_build_object('language',f.language,
       'supportedLanguages',array['ar']||(select coalesce(array_agg(language order by language),array[]::text[]) from wow_limits.founder_cost_report_translations))
       else '{}'::jsonb end||case when op='read' then jsonb_build_object('base64',replace(encode(f.content,'base64'),chr(10),'')) else '{}'::jsonb end
   order by (f.id='cost-report') desc,f.updated_at desc,f.id),'[]'::jsonb)
   into result from localized f;
 if op='list' then return jsonb_build_object('files',result);end if;
 if jsonb_array_length(result)=0 then raise exception 'NOT_FOUND';end if;
 return jsonb_build_object('file',result->0);
end $$;
revoke all on function wow_limits.founder_guides_action(text,jsonb) from public,anon,authenticated,service_role;

-- Preserve the deployed plan implementation, including any deployment-specific fixes.
-- A replay after a prior release file restored the plan endpoint refreshes this delegate.
do $migration$
declare baseline text:=pg_get_functiondef('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure);
begin
 if position('wow_limits.company_calls_base(' in baseline)=0 then
   execute replace(baseline,'FUNCTION public.wow_platform_limits(','FUNCTION wow_limits.company_calls_base(');
 end if;
end $migration$;
revoke all on function wow_limits.company_calls_base(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid; settings wow_limits.company_calls; payload jsonb; result jsonb; switched boolean;
 voice_cap integer;video_cap integer;expected integer;
 period_start timestamptz:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action='platform.plans.list' and p_data->'includeServerUsage'='true'::jsonb then
   return jsonb_build_object('serverUsage',wow_limits.provider_usage_snapshot());
 end if;
 if p_data?'founderGuide' then
   return wow_limits.founder_guides_action(p_action,p_data->'founderGuide');
 end if;
 if p_action='platform.plans.list' and p_data->'includeFounderCostReport'='true'::jsonb then
   result:=wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
   return result||jsonb_build_object('founderCostReport',(select jsonb_build_object(
     'filename','Mark-Robot-Cost-Report-AR.html','contentType','text/html;charset=utf-8',
     'html',r.html,'sha256',encode(sha256(convert_to(r.html,'UTF8')),'hex'),'updatedAt',r.updated_at
   ) from wow_limits.founder_cost_report r where r.singleton));
 end if;
 if p_action not in ('platform.limits.get','platform.limits.set') then
   return wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
 end if;
 wid:=(p_data->>'workspaceId')::uuid;
 if p_action='platform.limits.set' and p_data?'callControls' then
   payload:=p_data->'callControls';
   if jsonb_typeof(payload) is distinct from 'object'
     or not (payload ?& array['enabled','voiceMinutes','videoMinutes','version'])
     or jsonb_typeof(payload->'enabled') is distinct from 'boolean'
     or jsonb_typeof(payload->'version') is distinct from 'number'
     or payload->>'version' !~ '^[0-9]{1,9}$'
     or exists (select from jsonb_each(payload) j where j.key in ('voiceMinutes','videoMinutes')
       and (jsonb_typeof(j.value) not in ('number','null') or (j.value#>>'{}') !~ '^[0-9]{1,6}$'))
     or p_data ?| array['planId','expiresAt','extraDevices','doubleBundle'] then raise exception 'INVALID_LIMITS';end if;
   switched:=(payload->>'enabled')::boolean;voice_cap:=(payload->>'voiceMinutes')::integer;
   video_cap:=(payload->>'videoMinutes')::integer;expected:=(payload->>'version')::integer;
   if voice_cap>100000 or video_cap>100000 then raise exception 'INVALID_LIMITS';end if;
   perform 1 from public.wow_workspaces where id=wid for no key update;
   if not found then raise exception 'COMPANY_NOT_FOUND';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-call:'||wid::text,0));
   select * into settings from wow_limits.company_calls where workspace_id=wid;
   if (coalesce(settings.enabled,true),settings.voice_minutes,settings.video_minutes)
       is distinct from (switched,voice_cap,video_cap) then
     if coalesce(settings.version,0)<>expected then raise exception 'CONFLICT';end if;
     insert into wow_limits.company_calls(workspace_id,enabled,voice_minutes,video_minutes)
       values(wid,switched,voice_cap,video_cap)
       on conflict(workspace_id) do update set enabled=excluded.enabled,voice_minutes=excluded.voice_minutes,
         video_minutes=excluded.video_minutes,version=wow_limits.company_calls.version+1;
     insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'call_limits_updated');
   end if;
   result:=wow_limits.company_calls_base(p_user,p_session,'platform.limits.get',jsonb_build_object('workspaceId',wid));
 else
   result:=wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
 end if;
 select * into settings from wow_limits.company_calls where workspace_id=wid;
 return result||jsonb_build_object('effectiveVoiceMinutes',coalesce(settings.voice_minutes,(result->>'effectiveVoiceMinutes')::integer),
   'effectiveVideoMinutes',coalesce(settings.video_minutes,(result->>'effectiveVideoMinutes')::integer),
   'callControls',jsonb_build_object('enabled',coalesce(settings.enabled,true),'version',coalesce(settings.version,0),
      'voiceMinutes',settings.voice_minutes,'videoMinutes',settings.video_minutes,'periodStart',period_start,
      'periodEnd',((period_start at time zone 'UTC')+interval '1 month') at time zone 'UTC'));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_LIMITS';
end $$;
revoke all on function public.wow_platform_limits(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_limits(uuid,uuid,text,jsonb) to service_role;

-- Stop at the last authorized lease even if cleanup only runs much later.
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(greatest(0,extract(epoch from least(c.ended_at,c.expires_at,at_time)
   - greatest(c.started_at,date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')))),0)
 from wow_voice.calls c where c.workspace_id=wid and c.kind=media_kind and c.started_at is not null
   and c.started_at<at_time and c.expires_at>(date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')
   and (omitted is null or c.id<>omitted);
$$;

create or replace function wow_limits.admit_call() returns trigger language plpgsql security definer set search_path='' as $$
declare settings wow_limits.company_calls; cap integer; leased numeric; available numeric; used_seconds numeric;
 deadline timestamptz; boundary timestamptz:=(date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC';
begin
 if new.status not in ('ringing','active') then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended('wow-plan-call:'||new.workspace_id::text,0));
 select * into settings from wow_limits.company_calls where workspace_id=new.workspace_id;
 select (case when new.kind='audio' then p.voice_minutes else p.video_minutes end)*(case when s.double_bundle then 2 else 1 end),
     s.expires_at into cap,deadline
   from wow_limits.subscriptions s join wow_limits.plans p on p.id=s.plan_id where s.workspace_id=new.workspace_id;
 cap:=coalesce(case when new.kind='audio' then settings.voice_minutes else settings.video_minutes end,cap);
 if settings.enabled is false or deadline<=now() then
   if tg_op='INSERT' then
     if deadline<=now() then raise exception 'SUBSCRIPTION_EXPIRED';else raise exception 'ACCESS_DENIED';end if;
   end if;
   new.status:=case when new.started_at is null then 'missed' else 'completed' end;
   new.ended_at:=least(now(),new.expires_at);new.expires_at:=new.ended_at;return new;
 end if;
 new.expires_at:=least(new.expires_at,deadline);
 if cap is null then return new;end if;
 used_seconds:=wow_limits.seconds_used(new.workspace_id,new.kind,now());
 -- Reserve the remaining seconds of other live, connected calls. Parallel calls
 -- may only renew leases from the same serialized remaining allowance.
 select coalesce(sum(extract(epoch from least(c.expires_at,boundary)-now())),0) into leased
   from wow_voice.calls c where c.workspace_id=new.workspace_id and c.kind=new.kind and c.id<>new.id
    and c.status='active' and c.started_at is not null and c.expires_at>now();
 available:=cap*60-used_seconds-leased;
 if available<=0 then
   if tg_op='INSERT' then
     if new.kind='audio' then raise exception 'VOICE_MINUTES_EXHAUSTED';else raise exception 'VIDEO_MINUTES_EXHAUSTED';end if;
   end if;
   new.status:=case when new.started_at is null then 'missed' else 'completed' end;
   new.ended_at:=now();new.expires_at:=now();
 elsif new.started_at is not null then
   new.expires_at:=least(new.expires_at,now()+make_interval(secs=>available::double precision));
 end if;
 return new;
end $$;
revoke all on function wow_limits.seconds_used(uuid,text,timestamptz,uuid),wow_limits.admit_call() from public,anon,authenticated;



-- Source: modules/provider-usage.sql
-- Billing usage is reported at the provider's billing-cycle and resource scopes.
-- No credentials, plan rates, tenant attribution, or account identifiers are stored.

create table if not exists wow_limits.provider_usage (
  singleton boolean primary key default true check(singleton),
  period_start date not null,
  period_end date not null check(period_end>period_start),
  verified_at timestamptz not null,
  metrics jsonb not null check(jsonb_typeof(metrics)='array')
);
alter table wow_limits.provider_usage enable row level security;
revoke all on wow_limits.provider_usage from public,anon,authenticated,service_role;

-- Called by a trusted importer after reading the organization's official usage
-- page. Month boundaries refer to the billing cycle, not the UTC calendar month.
create or replace function public.wow_record_provider_usage(p_period_start date,p_period_end date,
 p_verified_at timestamptz,p_metrics jsonb) returns boolean
 language plpgsql security definer set search_path='' as $$
declare item jsonb; k text; expected_unit text; seen text[]:='{}';
begin
 if p_period_start is null or p_period_end is null or p_verified_at is null
   or not isfinite(p_period_start) or not isfinite(p_period_end) or not isfinite(p_verified_at)
   or p_period_end-p_period_start not between 1 and 35
   or (p_verified_at at time zone 'UTC')::date not between p_period_start and p_period_end-1
   or p_verified_at>clock_timestamp()+interval '5 minutes'
   or jsonb_typeof(p_metrics) is distinct from 'array' then raise exception 'INVALID_REQUEST';end if;
 if jsonb_array_length(p_metrics) not between 1 and 20 then raise exception 'INVALID_REQUEST';end if;
 for item in select value from jsonb_array_elements(p_metrics) loop
   k:=item->>'key';
   expected_unit:=case
     when k in ('egress_gb','cached_egress_gb','database_disk_gb','file_storage_gb','log_ingestion_gb','log_query_gb') then 'GB'
     when k in ('mau','sso_mau','third_party_mau') then 'users'
     when k='realtime_peak_connections' then 'connections'
     when k='realtime_messages' then 'messages'
     when k='edge_invocations' then 'requests'
     when k='image_transformations' then 'images'
     when k='compute_hours' then 'hours' end;
   if expected_unit is null or k=any(seen) or jsonb_typeof(item) is distinct from 'object'
     or item->>'unit' is distinct from expected_unit
     or item->>'scope' is distinct from (case when k='database_disk_gb' then 'project' else 'organization' end)
     or jsonb_typeof(item->'used') is distinct from 'number'
     or not (item?'limit') or jsonb_typeof(item->'limit') not in ('number','null')
     or (item->>'used')::numeric not between 0 and 9007199254740991
     or (item->>'limit')::numeric not between 0 and 9007199254740991
     or (item-array['key','unit','scope','used','limit'])<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
   seen:=array_append(seen,k);
 end loop;
 insert into wow_limits.provider_usage(singleton,period_start,period_end,verified_at,metrics)
   values(true,p_period_start,p_period_end,p_verified_at,p_metrics)
   on conflict(singleton) do update set period_start=excluded.period_start,period_end=excluded.period_end,
     verified_at=excluded.verified_at,metrics=excluded.metrics where excluded.verified_at>wow_limits.provider_usage.verified_at;
 return found;
end $$;
revoke all on function public.wow_record_provider_usage(date,date,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.wow_record_provider_usage(date,date,timestamptz,jsonb) to service_role;

create or replace function wow_limits.provider_usage_snapshot() returns jsonb
 language sql stable set search_path='' as $$
 select jsonb_build_object('provider','supabase','source','billing_dashboard','periodStart',s.period_start,
   'periodEnd',s.period_end,'verifiedAt',s.verified_at,
   'stale',now()-s.verified_at>interval '24 hours' or (now() at time zone 'UTC')::date>=s.period_end,
   'metrics',(select jsonb_agg(m.metric||jsonb_build_object('remaining',
     case when jsonb_typeof(m.metric->'limit')='number' then greatest(0,(m.metric->>'limit')::numeric-(m.metric->>'used')::numeric) end)
     order by m.ordinality) from jsonb_array_elements(s.metrics) with ordinality as m(metric,ordinality)))
 from wow_limits.provider_usage s where s.singleton;
$$;
revoke all on function wow_limits.provider_usage_snapshot() from public,anon,authenticated,service_role;



-- Source: modules/chat-polls.sql
-- Yes/no polls share the chat message, visibility rules and send receipt.

alter table wow_collab.messages add column if not exists is_poll boolean not null default false;
create table if not exists wow_collab.poll_votes (
  message_id bigint not null references wow_collab.messages(id) on delete cascade,
  account_id uuid not null references public.wow_accounts(id) on delete cascade,
  choice text not null check (choice in ('yes','no')),
  revision integer not null check (revision>0),
  primary key (message_id,account_id)
);
alter table wow_collab.poll_votes enable row level security;
revoke all on wow_collab.poll_votes from public,anon,authenticated;

create or replace function wow_collab.poll_result(mid bigint,uid uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('yes',count(*) filter(where v.choice='yes'),'no',count(*) filter(where v.choice='no'),
   'mine',max(v.choice) filter(where v.account_id=uid),'revision',coalesce(max(v.revision) filter(where v.account_id=uid),0))
 from wow_collab.poll_votes v where v.message_id=mid
$$;
revoke all on function wow_collab.poll_result(bigint,uuid) from public,anon,authenticated;

-- Preserve the installed business, production, storage and messaging amendments.
do $migration$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$'reserve','finish','asset.open','gc','gcAck') then$a$,
   $b$'pollVote','reserve','finish','asset.open','gc','gcAck') then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$if p_action in ('send','forward') then$a$,
   $b$if p_data ? 'poll' and (p_action<>'send' or p_data->'poll'<>'true'::jsonb or
     length(btrim(txt)) not between 1 and 240 or aid is not null or file_ref is not null or
     p_data ? 'productionRef') then raise exception 'INVALID_REQUEST';end if;
 if p_action in ('send','forward') then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$insert into wow_collab.messages(room_id,author_id,request_id,request_hash,$a$,
   $b$insert into wow_collab.messages(room_id,author_id,request_id,request_hash,is_poll,$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$values(rid,uid,key_id,digest,$a$,
   $b$values(rid,uid,key_id,digest,coalesce(p_data->'poll'='true'::jsonb,false),$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$aid:=source_msg.asset_id; txt:=source_msg.text_body;$a$,
   $b$if source_msg.is_poll then raise exception 'ACCESS_DENIED';end if;
   aid:=source_msg.asset_id; txt:=source_msg.text_body;$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$if msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='read' then$a$,
   $b$if msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='edit' and msg.is_poll then raise exception 'ACCESS_DENIED';end if;
 if p_action='pollVote' then
   if not msg.is_poll then raise exception 'ACCESS_DENIED';end if;
   if coalesce(p_data->>'choice','') not in ('yes','no') or jsonb_typeof(p_data->'revision') is distinct from 'number'
     or (p_data->>'revision') !~ '^(0|[1-9][0-9]{0,8})$' then raise exception 'INVALID_REQUEST';end if;
   -- Serialize voting with concurrent changes and deletion of this specific poll.
   perform 1 from wow_collab.messages x where x.id=mid and x.room_id=rid and x.is_poll
     and wow_collab.visible(x,member.cleared_id,uid) for update;
   if not found then raise exception 'ACCESS_DENIED';end if;
   select v.choice,v.revision into ev,n from wow_collab.poll_votes v where v.message_id=mid and v.account_id=uid;
   if ev is distinct from p_data->>'choice' then
     if coalesce(n,0)<>(p_data->>'revision')::integer then raise exception 'CONFLICT';end if;
     insert into wow_collab.poll_votes(message_id,account_id,choice,revision) values(mid,uid,p_data->>'choice',coalesce(n,0)+1)
       on conflict(message_id,account_id) do update set choice=excluded.choice,revision=excluded.revision;
   end if;
   return jsonb_build_object('poll',wow_collab.poll_result(mid,uid));
 end if;
 if p_action='read' then$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,
   $a$'editedAt',m.edited_at$a$,
   $b$'poll',case when m.is_poll then wow_collab.poll_result(m.id,uid) end,'editedAt',m.edited_at$b$)
 ) changes(target,original,replacement)
 loop
   definition:=pg_get_functiondef(patch.target);
   if strpos(definition,patch.replacement)>0 then continue;end if;
   if (length(definition)-length(replace(definition,patch.original,'')))/length(patch.original)<>1 then
     raise exception 'Unexpected installed chat definition for poll upgrade: %',patch.target;
   end if;
   execute replace(definition,patch.original,patch.replacement);
 end loop;
end $migration$;



-- Source: modules/session-renewal.sql
-- Release 282: remembered devices renew a bounded authorization window only
-- after Edge has exchanged a provider refresh credential and verified its user.
-- This is deliberately separate from ordinary bearer-authenticated snapshots.

create or replace function public.wow_session_refresh(p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 a public.wow_accounts; w public.wow_workspaces; s public.wow_sessions;
 binding public.wow_account_installations; proof text:=p_data->>'installationHash';
begin
 if jsonb_typeof(p_data) is distinct from 'object' or uid is null or sid is null
   or p_data ? 'pairingDigest' or p_data ? 'activationWorkspace' then
  raise exception 'AUTH_REQUIRED';
 end if;
 if not exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id
   where x.id=sid and x.user_id=uid and (x.not_after is null or x.not_after>now())
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
   and not coalesce(u.is_anonymous,false)) then raise exception 'AUTH_REQUIRED';end if;

 -- Match the existing device-session lock order. Account controls, password
 -- rotation and device release cannot race the timestamp update below.
 select * into a from public.wow_accounts where id=uid;
 if a.id is null then raise exception 'ACCOUNT_UNAVAILABLE';end if;
 select * into w from public.wow_workspaces where id=a.workspace_id for share;
 select * into a from public.wow_accounts where id=uid for update;
 if w.id is null or w.status<>'active' or a.id is null or a.status<>'active'
   or a.deleted_at is not null or (a.expires_at is not null and a.expires_at<=now()) then
  raise exception 'ACCOUNT_UNAVAILABLE';
 end if;
 select * into s from public.wow_sessions where session_id=sid and account_id=uid for update;
 if s.session_id is null or s.closed_at is not null or s.session_version<>a.session_version
   or (p_data->>'expectedSessionVersion' is not null
       and (p_data->>'expectedSessionVersion')::bigint<>a.session_version) then
  raise exception 'SESSION_REVOKED';
 end if;
 perform public.wow_password_session_guard(uid,s.session_version);
 -- Only an expired employee authorization window is renewed. Normal refresh
 -- does not become employee activity; provider session creation is unchanged.
 if a.role<>'owner' and (s.started_at<=now()-interval '8 hours'
   or s.last_active_at<=now()-interval '30 minutes') then
  -- Extending a lease cannot perform first-device enrollment. The legacy
  -- snapshot allows unbound sessions; keep that valid-session behavior but
  -- require an existing approved installation before extending its deadline.
  if not exists(select 1 from public.wow_platform_owners where user_id=uid and active) then
   if proof is null or proof !~ '^[0-9a-f]{64}$' then raise exception 'DEVICE_PROOF_REQUIRED';end if;
   select * into binding from public.wow_account_installations where account_id=uid;
   if binding.account_id is null then raise exception 'SESSION_REVOKED';end if;
   if binding.blocked then raise exception 'DEVICE_BLOCKED';end if;
   if binding.digest is distinct from proof and not exists(select 1 from public.wow_paired_installations
     where account_id=uid and digest=proof) then raise exception 'DEVICE_ALREADY_BOUND';end if;
  end if;
  update public.wow_sessions set started_at=now(),last_active_at=now() where session_id=sid;
 end if;
 -- Keep the installed primary/paired-device and founder checks authoritative.
 -- Any denial rolls back the timestamp update in this same transaction.
 return public.wow_device_session('session.snapshot',p_data);
end $$;
revoke all on function public.wow_session_refresh(jsonb) from public,anon,authenticated;
grant execute on function public.wow_session_refresh(jsonb) to service_role;
comment on function public.wow_session_refresh(jsonb) is
 'Internal Edge-only continuation after successful provider refresh and getUser verification; never exposed as a bearer action.';



-- Source: modules/call-history-participant.sql
-- Only the viewer's existing participant row supplies their own call disposition.

do $migration$
declare
  target regprocedure := 'public.wow_voice_service(text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(target);
  original text := $a$'status',c.status,'callerId',c.caller_id,'startedAt',c.started_at,'endedAt',c.ended_at,$a$;
  replacement text := original || $b$
     'selfParticipantStatus',p.status,'selfJoinedAt',p.joined_at,'selfLeftAt',p.left_at,$b$;
begin
  if strpos(definition,'join wow_voice.participants p on p.call_id=c.id and p.account_id=uid')=0 then
    raise exception 'Unexpected call history participant scope';
  end if;
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed voice history definition';
  end if;
  execute replace(definition,original,replacement);
end
$migration$;



-- Source: modules/call-people.sql
-- Ordinary contact searches retain their full permitted audience. Call searches
-- apply the same active-account and chat access requirements as voice invitations.

do $migration$
declare
  target regprocedure := 'public.wow_chat_service(text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(target);
  original text := $a$and (not coalesce((p_data->>'staffOnly')::boolean,false) or a.role<>'customer')$a$;
  replacement text := original || $b$
    and (not coalesce((p_data->>'callableOnly')::boolean,false) or
      (ctx#>>'{account,role}'='owner' or (ctx#>'{account,permissions}') ? 'chat.edit')
      and (a.role='owner' or 'chat.edit'=any(a.permissions)))$b$;
begin
  if strpos(definition,'where a.workspace_id=wid and wow_collab.peer(uid,a)')=0 then
    raise exception 'Unexpected contact directory scope';
  end if;
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed chat directory definition';
  end if;
  execute replace(definition,original,replacement);
end
$migration$;



-- Source: modules/push-session-continuation.sql
-- An opted-in device must still receive a call while the app is closed. Push
-- eligibility is not an interactive access-token/offline authorization grant.
-- Protected reads, answering and media still require fresh live authorization.

create or replace view public.wow_push_active_devices with(security_invoker=true) as
select s.*,a.role as account_role,
  least(s.expires_at,a.expires_at,aus.not_after) as active_until
from public.wow_push_subscriptions s
join public.wow_accounts a on a.id=s.account_id and a.workspace_id=s.workspace_id
join public.wow_workspaces w on w.id=s.workspace_id
join public.wow_sessions ws on ws.session_id=s.session_id and ws.account_id=s.account_id
join auth.sessions aus on aus.id=s.session_id and aus.user_id=s.account_id
join auth.users au on au.id=s.account_id
where s.active and w.status='active' and a.status='active' and a.deleted_at is null
and public.wow_push_eligible(a.role,a.permissions) and a.session_version=s.session_version
and (a.expires_at is null or a.expires_at>now()) and (s.expires_at is null or s.expires_at>now())
and ws.closed_at is null and ws.session_version=a.session_version and (aus.not_after is null or aus.not_after>now())
and au.deleted_at is null and (au.banned_until is null or au.banned_until<=now()) and not coalesce(au.is_anonymous,false);
revoke all on public.wow_push_active_devices from public,anon,authenticated;
grant select on public.wow_push_active_devices to service_role;
comment on view public.wow_push_active_devices is
 'Opted-in push devices with live account, provider session, epoch and subscription checks. Interactive idle windows do not disable background call delivery.';



-- Source: modules/mark-mail-brand.sql
-- Keep each approved provider request stable across a mixed-version worker rollout.

alter table wow_mail.messages add column if not exists approved_sender text
 check(approved_sender in ('WOW FURNITURE <info@wowfurniture.com.tr>','Mark Robot <info@wowfurniture.com.tr>'));
-- Add first, then set the default so existing consented PDF jobs retain their original format.
alter table wow_mail.statements add column if not exists mail_format text check(mail_format='mark-mail-v2');
alter table wow_mail.statements alter column mail_format set default 'mark-mail-v2';
alter table wow_mail.invoice_deliveries add column if not exists mail_format text check(mail_format='mark-mail-v2');
alter table wow_mail.invoice_deliveries alter column mail_format set default 'mark-mail-v2';

do $upgrade$
declare change record; definition text; target regprocedure;
begin
 if not exists(select from pg_trigger where tgrelid='wow_mail.messages'::regclass and tgname='wow_mail_freeze_email_format'
     and tgfoid='wow_mail.version_email_payload()'::regprocedure and tgenabled in ('O','A')) then
   raise exception 'Missing approved correspondence version trigger';
 end if;
 for change in select * from (values
  ('public.wow_communications_service(text,jsonb)',
   $old$p_data->>'providerFrom'<>'WOW FURNITURE <info@wowfurniture.com.tr>'$old$,
   $new$coalesce(p_data->>'providerFrom','') not in ('WOW FURNITURE <info@wowfurniture.com.tr>','Mark Robot <info@wowfurniture.com.tr>')$new$),
  ('public.wow_communications_worker(text,jsonb)',
   $old$and (p_data->>'id' is null or x.id=(p_data->>'id')::uuid)$old$,
   $new$and (x.send_payload->>'format' is distinct from 'mark-mail-v2' or p_data->>'mailFormat'='mark-mail-v2')
    and (p_data->>'id' is null or x.id=(p_data->>'id')::uuid)$new$),
  ('public.wow_communications_worker(text,jsonb)',
   $old$m.archived_at is null and (m.recipient->>'email' is distinct from p_data->>'to' or p_data->>'from'<>'WOW FURNITURE <info@wowfurniture.com.tr>')$old$,
   $new$p_data->>'from' is distinct from coalesce(m.approved_sender,m.send_payload->>'from','WOW FURNITURE <info@wowfurniture.com.tr>')
     or (m.archived_at is null and m.recipient->>'email' is distinct from p_data->>'to')$new$),
  ('public.wow_statement_worker(text,jsonb)',
   $old$where s.status='queued' and s.scheduled_at<=now()$old$,
   $new$where s.status='queued' and (s.channel<>'email' or s.mail_format is null or s.mail_format=p_data->>'mailFormat') and s.scheduled_at<=now()$new$),
  ('public.wow_statement_worker(text,jsonb)',
   $old$'destination',j.destination,'label',j.label$old$,
   $new$'destination',j.destination,'mailFormat',j.mail_format,'label',j.label$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$do update set id=excluded.id,invoice_revision=excluded.invoice_revision$old$,
   $new$do update set id=excluded.id,mail_format=excluded.mail_format,invoice_revision=excluded.invoice_revision$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$from wow_mail.invoice_deliveries d where d.status='queued'$old$,
   $new$from wow_mail.invoice_deliveries d where d.status='queued'
       and (d.channel<>'email' or d.mail_format is null or d.mail_format=p_data->>'mailFormat')$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$'workspace',j.workspace,'channel',j.channel,'destination',dest$old$,
   $new$'workspace',j.workspace,'mailFormat',j.mail_format,'channel',j.channel,'destination',dest$new$)
 ) changes(fn,original,replacement) loop
  target=change.fn::regprocedure;definition=pg_get_functiondef(target);
  if strpos(definition,change.replacement)>0 then continue;end if;
  if (length(definition)-length(replace(definition,change.original,'')))/length(change.original)<>1 then
   raise exception 'Unexpected installed mail definition %',target;
  end if;
  execute replace(definition,change.original,change.replacement);
 end loop;
end $upgrade$;

create or replace function wow_mail.version_email_payload()
returns trigger language plpgsql security invoker set search_path='' as $$
declare format text;
begin
 new.approved_sender=new.send_payload->>'from';
 case new.approved_sender
  when 'Mark Robot <info@wowfurniture.com.tr>' then format='mark-mail-v2';
  when 'WOW FURNITURE <info@wowfurniture.com.tr>' then format='wow-mail-v1';
  else raise exception 'INVALID_EMAIL_CONFIG';
 end case;
 new.send_payload=new.send_payload||jsonb_build_object('format',format,'language',new.language);
 new.send_digest=encode(extensions.digest(convert_to(new.send_payload::text,'UTF8'),'sha256'),'hex');
 return new;
end $$;
revoke all on function wow_mail.version_email_payload() from public,anon,authenticated;



-- Source: modules/chat-draft-handoff.sql
-- A send can race the same composer's already-dispatched draft save.

alter table wow_collab.members add column if not exists draft_write_id uuid;
do $upgrade$
declare
  target regprocedure:='public.wow_chat_service(text,jsonb)'::regprocedure;
  definition text:=pg_get_functiondef(target);
  part record;
begin
  for part in select * from (values
    ($old$set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1$old$,
     $new$set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1,draft_write_id=(p_data->>'draftWriteId')::uuid$new$),
    ($old$case when p_data ? 'draftRevision' then m.draft_revision=(p_data->>'draftRevision')::bigint else m.draft=txt end$old$,
     $new$case when p_data ? 'draftRevision' then
      m.draft_revision=(p_data->>'draftRevision')::bigint or
      (m.draft_revision-1=(p_data->>'draftRevision')::bigint and m.draft_write_id=(p_data->>'draftWriteId')::uuid)
      else m.draft=txt end$new$),
    ($old$draft_revision=m.draft_revision+1,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'$old$,
     $new$draft_revision=m.draft_revision+1,draft_write_id=null,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'$new$)
  ) fragments(original,replacement)
  loop
    if strpos(definition,part.replacement)>0 then continue;end if;
    if (length(definition)-length(replace(definition,part.original,'')))/length(part.original)<>1 then
      raise exception 'Unexpected installed chat definition for draft handoff: %',target;
    end if;
    definition:=replace(definition,part.original,part.replacement);
  end loop;
  execute definition;
end $upgrade$;



-- Source: modules/native-call-push.sql


-- Native endpoints are registered by the same authenticated Edge and SQL path
-- as browser endpoints. The transport is attested by the Edge, never by a
-- value copied from the client. Keep all mappings out of the public API.
create table if not exists wow_notify.unified_devices (
  subscription_id uuid primary key references public.wow_push_subscriptions(id) on delete cascade
);
alter table wow_notify.unified_devices enable row level security;
revoke all on wow_notify.unified_devices from public,anon,authenticated,service_role;

do $patch$
declare
 body text;
 old_check text=$old$input->>'endpoint' !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'$old$;
 native_check text=$native$(coalesce(p_data->>'unifiedPushOrigin','') ~ '^https://([a-z0-9-]+\.)+[a-z][a-z0-9-]+$' and
   starts_with(input->>'endpoint',(p_data->>'unifiedPushOrigin')||'/') and
   substr(input->>'endpoint',length(p_data->>'unifiedPushOrigin')+1) ~ '^/up[A-Za-z0-9_-]{8,62}(\?up=1)?$')$native$;
 marker text=$marker$return jsonb_build_object('subscribed',true,$marker$;
begin
 body=pg_get_functiondef('public.wow_push_api(text,jsonb)'::regprocedure);
 if strpos(body,'wow_notify.unified_devices')=0 then
   if strpos(body,old_check)=0 or strpos(body,marker)=0 then raise exception 'UNEXPECTED_PUSH_SUBSCRIBE_DEFINITION';end if;
   body=replace(body,old_check,'('||old_check||' and not '||native_check||')');
   execute replace(body,marker,'if '||native_check||' then insert into wow_notify.unified_devices values(sub_id) on conflict do nothing;end if; '||marker);
 end if;
end $patch$;

-- Stop ringing only on native installations eligible for the original
-- invitation. In a group, answering silences the respondent's other devices
-- while the remaining invited participants may continue ringing.
create or replace function wow_voice.queue_native_ring_end() returns trigger
language plpgsql security definer set search_path='' as $$
declare c wow_voice.calls;notice_id uuid;target_ids uuid[];
begin
 select * into c from wow_voice.calls where id=new.call_id;
 if c.id is null or c.ring_until<=now() then return new;end if;
 select array_agg(d.id) into target_ids
 from public.wow_push_events ring join public.wow_push_jobs j on j.event_id=ring.id
 join wow_notify.unified_devices native on native.subscription_id=j.subscription_id
 join public.wow_push_active_devices d on d.id=native.subscription_id
 where ring.record_store='voice' and ring.kind='call' and ring.workspace_id=c.workspace_id
 and ring.recipient_id=new.account_id and ring.record_id=jsonb_build_object('id',c.id,'recipient',new.account_id)
 and d.account_id=new.account_id and d.workspace_id=c.workspace_id and d.bound_at<=c.created_at;
 if target_ids is null then return new;end if;
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details)
 values(c.workspace_id,new.account_id,'voice',jsonb_build_object('id',c.id,'recipient',new.account_id),0,'call.cancel','updated','{}')
 on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into notice_id;
 if notice_id is not null then
   insert into public.wow_push_jobs(event_id,subscription_id) select notice_id,unnest(target_ids)
   on conflict(event_id,subscription_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function wow_voice.queue_native_ring_end() from public,anon,authenticated,service_role;
drop trigger if exists wow_native_ring_end on wow_voice.participants;
create trigger wow_native_ring_end after update of status on wow_voice.participants
for each row when(old.status='invited' and new.status<>'invited') execute function wow_voice.queue_native_ring_end();

do $patch$
declare
 definition text;body text;pos integer;
 branch text=$branch$
 if p_kind='call.cancel' then
   select jsonb_build_object('callId',c.id,'roomId',c.room_id,'expiresAt',c.ring_until) into notice
   from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id
   join wow_collab.rooms r on r.id=c.room_id and r.workspace_id=c.workspace_id and r.active
   join wow_collab.members m on m.room_id=r.id and m.account_id=p.account_id and m.state='active'
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.workspace_id=p_workspace and c.id::text=p_source and p.account_id=p_recipient
   and p.status<>'invited' and c.caller_id<>p_recipient and c.ring_until>now()
   and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,r)
   and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions));
   return notice;
 end if;
$branch$;
begin
 select pg_get_constraintdef(oid) into strict definition from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if strpos(definition,'''call.cancel''')=0 then
   if left(definition,7)<>'CHECK (' or right(definition,1)<>')' then raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';end if;
   alter table public.wow_push_events drop constraint wow_push_events_source_check;
   execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
   substr(definition,8,length(definition)-8)||') or '||
   $guard$(kind='call.cancel' and record_store='voice' and action='updated' and actor_id is null
   and recipient_id is not null and details='{}'::jsonb and jsonb_typeof(record_id)='object'
   and record_id ?& array['id','recipient'] and record_id-'id'-'recipient'='{}'::jsonb
   and jsonb_typeof(record_id->'id')='string' and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'''call.cancel''')=0 then
   pos=strpos(body,E'\nbegin\n');
   if pos=0 then raise exception 'UNEXPECTED_PUSH_PAYLOAD_DEFINITION';end if;
   execute overlay(body placing branch from pos+7 for 0);
 end if;
end $patch$;



-- Source: modules/android-fcm-push.sql

-- Only FCM v1 uses an opaque Google token. Web Push always retains its two
-- encryption keys. The Edge validates native tokens before invoking this RPC.
alter table public.wow_push_subscriptions alter column p256dh drop not null;
alter table public.wow_push_subscriptions alter column auth_key drop not null;
alter table public.wow_push_subscriptions drop constraint if exists wow_push_transport_keys_check;
alter table public.wow_push_subscriptions add constraint wow_push_transport_keys_check check (
  case when starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/') then
    length(substr(endpoint,length('https://fcm.googleapis.com/mark-robot/native/')+1)) between 32 and 2048
    and endpoint ~ '^https://fcm\.googleapis\.com/mark-robot/native/[a-zA-Z0-9_:-]+$'
    and p256dh is null and auth_key is null
  else p256dh is not null and auth_key is not null end
);
create or replace function wow_notify.mark_fcm_device() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into wow_notify.unified_devices(subscription_id) values(new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function wow_notify.mark_fcm_device() from public,anon,authenticated,service_role;
drop trigger if exists wow_fcm_native_device on public.wow_push_subscriptions;
create trigger wow_fcm_native_device after insert or update on public.wow_push_subscriptions
for each row when(new.active and starts_with(new.endpoint,'https://fcm.googleapis.com/mark-robot/native/'))
execute function wow_notify.mark_fcm_device();



-- Source: modules/native-smart-previews.sql

alter table public.wow_push_subscriptions drop constraint wow_push_transport_keys_check;
alter table public.wow_push_subscriptions add constraint wow_push_transport_keys_check check (
  case when starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/') then
    length(substr(endpoint,length('https://fcm.googleapis.com/mark-robot/native/')+1)) between 32 and 2048
    and endpoint ~ '^https://fcm\.googleapis\.com/mark-robot/native/[a-zA-Z0-9_:-]+$'
    and p256dh is null and (auth_key is null or auth_key ~ '^[A-Za-z0-9_-]{22}$')
  else p256dh is not null and auth_key is not null end
);
-- The existing live recipient, room, message and read/visibility checks are retained.
do $push$
declare
  source text:=pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure);
  marker text:=$m$'roomId',n.room_id$m$;
  enriched text:=$m$'previewSender',(select left(author.name,80) from public.wow_accounts author where author.id=m.author_id and author.workspace_id=p_workspace),'previewText',left(m.text_body,180),'roomId',n.room_id$m$;
begin
  if strpos(source,enriched)>0 then return;end if;
  if (length(source)-length(replace(source,marker,'')))/length(marker)<>1 then raise exception 'Unexpected installed notification function';end if;
  execute replace(source,marker,enriched);
end $push$;



-- Source: modules/native-call-decline.sql

-- The API accepts only an event scoped device proof. Account, session and call
-- are selected internally from a live registered recipient and its actual job.
create or replace function public.wow_native_decline(p_event uuid,p_binding uuid,p_proof text) returns void
language plpgsql security definer set search_path='' as $$
declare device record; expected bytea;
begin
 if p_proof is null or p_proof !~ '^[0-9a-f]{64}$' then return;end if;
 select d.account_id,d.session_id,d.workspace_id,d.auth_key,e.record_id->>'id' as call_id into device
 from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id
 join public.wow_push_active_devices d on d.id=j.subscription_id
 where e.id=p_event and e.kind='call' and e.record_store='voice' and e.recipient_id=d.account_id
 and e.workspace_id=d.workspace_id and d.binding_id=p_binding and d.bound_at<=e.created_at
 and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/') and d.auth_key is not null
 and e.created_at>now()-interval '60 seconds';
 if not found then return;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_event::text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.decline.v1'||chr(10)||device.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return;end if;
 if wow_notify.payload('call',device.call_id,device.workspace_id,device.account_id) is null then return;end if;
 perform public.wow_voice_service('decline',jsonb_build_object('userId',device.account_id,'sessionId',device.session_id,'callId',device.call_id));
end $$;
revoke all on function public.wow_native_decline(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_native_decline(uuid,uuid,text) to service_role;



-- Source: modules/native-notice-actions.sql

-- Derive the room, parent message, session and author entirely from the event's
-- current account-bound delivery. The client supplies only approved reply text.
create or replace function public.wow_native_reply(p_event uuid,p_binding uuid,p_proof text,p_text text) returns boolean
language plpgsql security definer set search_path='' as $$
declare device record; notice jsonb; expected bytea; sent jsonb; prior record;
begin
 if p_proof is null or p_proof !~ '^[0-9a-f]{64}$' or nullif(btrim(p_text),'') is null or octet_length(p_text)>4096 then return false;end if;
 select d.account_id,d.session_id,d.workspace_id,d.auth_key,e.record_id->>'id' as parent_id into device
 from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id
 join public.wow_push_active_devices d on d.id=j.subscription_id
 where e.id=p_event and e.kind='chat' and e.record_store='chat' and e.recipient_id=d.account_id
 and e.workspace_id=d.workspace_id and d.binding_id=p_binding and d.bound_at<=e.created_at
 and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/') and d.auth_key is not null
 and e.created_at>now()-interval '24 hours';
 if not found then return false;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_event::text||chr(10)||p_text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.reply.v1'||chr(10)||device.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return false;end if;
 -- Serialize concurrent duplicate deliveries and acknowledge an already-committed
 -- identical send after a lost HTTP response even when unread status has changed.
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 select m.reply_id,m.text_body into prior from wow_collab.messages m where m.author_id=device.account_id and m.request_id=p_event;
 if found then return prior.reply_id::text=device.parent_id and prior.text_body=btrim(p_text);end if;
 notice:=wow_notify.payload('chat',device.parent_id,device.workspace_id,device.account_id);
 if notice is null then return false;end if;
 sent:=public.wow_chat_service('send',jsonb_build_object('userId',device.account_id,'sessionId',device.session_id,
    'roomId',notice->>'roomId','messageId',device.parent_id,'text',p_text,'requestId',p_event));
 return (sent->>'id') ~ '^[1-9][0-9]*$';
end $$;
revoke all on function public.wow_native_reply(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.wow_native_reply(uuid,uuid,text,text) to service_role;

do $patch$
declare body text:=pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure);
 marker text:=$m$'callerName',left(caller.name,80)$m$;
 added text:=$m$'callerName',left(caller.name,80),'originalCaller',caller.id$m$;
begin
 if strpos(body,added)>0 then return;end if;
 if (length(body)-length(replace(body,marker,'')))/length(marker)<>1 then raise exception 'Unexpected installed call source';end if;
 execute replace(body,marker,added);
end $patch$;



-- Source: modules/chat-delivery-receipts.sql
-- The first eligible recipient device to acknowledge a message determines its aggregate status.

alter table wow_collab.messages add column if not exists device_received_at timestamptz,
 add column if not exists recipient_seen_at timestamptz;
create or replace function wow_collab.ack_messages(p_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 ctx jsonb; observed boolean; ids bigint[]; stamp timestamptz:=clock_timestamp();
begin
 ctx:=public.wow_actor(uid,sid,null,false,false);
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view') then
  raise exception using message='ACCESS_DENIED'; end if;
 if coalesce(p_data->>'state','') not in ('delivered','read') or jsonb_typeof(p_data->'messageIds') is distinct from 'array' then
  raise exception using message='INVALID_REQUEST';end if;
 if jsonb_array_length(p_data->'messageIds') not between 1 and 50 then raise exception using message='INVALID_REQUEST';end if;
 select array_agg(distinct elem::bigint) into ids from jsonb_array_elements_text(p_data->'messageIds') v(elem);
 observed:=p_data->>'state'='read';
 update wow_collab.messages msg
 set device_received_at=coalesce(msg.device_received_at,stamp),recipient_seen_at=case when observed then coalesce(msg.recipient_seen_at,stamp) else msg.recipient_seen_at end
 from wow_collab.rooms room join wow_collab.members member on member.room_id=room.id
 where msg.id=any(ids) and msg.room_id=room.id and msg.event is null and msg.author_id<>uid
 and (msg.device_received_at is null or (observed and msg.recipient_seen_at is null))
 and room.workspace_id=(ctx->>'workspaceId')::uuid and room.active and member.account_id=uid and member.state='active'
 and wow_collab.room_allowed(uid,ctx#>>'{account,role}',room) and wow_collab.visible(msg,member.cleared_id,uid);
 -- Never reveal whether an inaccessible or expired message exists.
 return '{"ok":true}'::jsonb;
end $$;
revoke all on function wow_collab.ack_messages(jsonb) from public,anon,authenticated;

do $migration$
declare
 code text;prior text;replacement text;
begin
 code:=pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure);
 prior:='if p_action not in (';
 replacement:='if p_action=''receipts'' then return wow_collab.ack_messages(p_data);end if;'||chr(10)||' '||prior;
 if strpos(code,replacement)=0 then
  if (length(code)-length(replace(code,prior,'')))<>length(prior) then raise exception 'Missing or ambiguous chat action entry';end if;
  execute replace(code,prior,replacement);
 end if;
 code:=pg_get_functiondef('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure);
 prior:='''requestId'',case when m.author_id=uid then m.request_id end';
 replacement:='''receipt'',case when m.author_id=uid then case when m.recipient_seen_at is not null then ''read'' when m.device_received_at is not null then ''delivered'' else ''sent'' end end,'||prior;
 if strpos(code,replacement)=0 then
  if strpos(code,prior)=0 then raise exception 'Missing chat message projection';end if;
  execute replace(code,prior,replacement);
 end if;
end $migration$;



-- Source: modules/call-live-invites.sql

alter table wow_voice.participants add column if not exists invite_until timestamptz;

-- Guests receive a call capability only. No row is ever added to chat membership.
create or replace function private_voice.live_guest(cid uuid,uid uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.id=cid and p.account_id=uid and p.invite_until is not null
   and c.status='active' and c.expires_at>now() and (p.status='joined' or p.status='invited' and p.invite_until>now())
   and a.role<>'customer' and wow_collab.eligible(a)
   and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)))
$$;
revoke all on function private_voice.live_guest(uuid,uuid) from public,anon,authenticated;

create or replace function private_voice.invitable(cid uuid,uid uuid,target public.wow_accounts) returns boolean
language sql stable set search_path='' as $$
 select target.role<>'customer' and wow_collab.peer(uid,target) and
   (target.role='owner' or 'chat.view'=any(target.permissions) and 'chat.edit'=any(target.permissions))
   and not exists(select from wow_voice.participants p join public.wow_accounts a on a.id=p.account_id
       where p.call_id=cid and p.status in ('invited','joined') and not wow_collab.can_message(a.role,target.role))
$$;
revoke all on function private_voice.invitable(uuid,uuid,public.wow_accounts) from public,anon,authenticated;

create or replace function pg_temp.replace_voice_once(src text,old text,new_part text) returns text
language plpgsql as $$
begin
 src:=replace(src,chr(13)||chr(10),chr(10));
 old:=replace(old,chr(13)||chr(10),chr(10));
 new_part:=replace(new_part,chr(13)||chr(10),chr(10));
 if (length(src)-length(replace(src,old,'')))/length(old)<>1 then raise exception 'Unexpected voice definition at %',left(old,80);end if;
 return replace(src,old,new_part);
end $$;
do $upgrade$
declare f text:=pg_get_functiondef('public.wow_voice_service(text,jsonb)'::regprocedure);
 a text:=pg_get_functiondef('private_voice.allowed()'::regprocedure);
begin
 f:=replace(f,chr(13),'');a:=replace(a,chr(13),'');
 if strpos(f,'private_voice.invitable(')=0 then
 f:=pg_temp.replace_voice_once(f,$s$'connected','history') then$s$,$s$'connected','history','people','invite') then$s$);
 f:=pg_temp.replace_voice_once(f,'c.ring_until<=now() and p.status=', 'coalesce(p.invite_until,c.ring_until)<=now() and p.status=');
 f:=pg_temp.replace_voice_once(f,$s$'participantStatus',p.status,'expiresAt',c.expires_at$s$,$s$'participantStatus',p.status,'callOnly',p.invite_until is not null,
      'expiresAt',case when p.status='invited' then least(coalesce(p.invite_until,c.ring_until),c.expires_at) else c.expires_at end$s$);
 f:=pg_temp.replace_voice_once(f,$s$join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
     where c.workspace_id=wid$s$,$s$left join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
     where c.workspace_id=wid$s$);
 f:=pg_temp.replace_voice_once(f,$s$and c.status in ('ringing','active') and wow_collab.room_allowed(uid,actor_role,r)$s$,$s$and c.status in ('ringing','active') and ((m.account_id is not null and wow_collab.room_allowed(uid,actor_role,r)) or private_voice.live_guest(c.id,uid))$s$);
 f:=pg_temp.replace_voice_once(f,$s$if cal.id is null or not exists($s$,$s$if cal.id is null or not exists(select from wow_collab.rooms room where room.id=cal.room_id and room.active and room.workspace_id=wid)
   or not private_voice.live_guest(cal.id,uid) and not exists($s$);
 f:=pg_temp.replace_voice_once(f,$s$or cal.ring_until<=now() then$s$,$s$or coalesce((select p.invite_until from wow_voice.participants p where p.call_id=cid and p.account_id=uid),cal.ring_until)<=now() then$s$);
 f:=pg_temp.replace_voice_once(f,$s$'expiresAt',cal.expires_at,'participants',participants$s$,$s$'expiresAt',cal.expires_at,'callOnly',exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.invite_until is not null),'participants',participants$s$);
 -- Lock in the same order as call.start, serializing capacity and busy checks.
 f:=pg_temp.replace_voice_once(f,'select * into cal from wow_voice.calls c
   where c.id=cid',$s$if p_action='invite' then perform pg_advisory_xact_lock(hashtext('wow-voice:'||wid::text));end if;
 select * into cal from wow_voice.calls c
   where c.id=cid$s$);
 f:=pg_temp.replace_voice_once(f,$s$ if p_action in ('accept','decline') then$s$,$s$
 if p_action in ('people','invite') then
   if cal.room_id is distinct from (p_data->>'roomId')::uuid or cal.status<>'active' or actor_role='customer'
    or not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.status='joined' and p.invite_until is null)
   then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   if p_action='people' then
     select coalesce(jsonb_agg(jsonb_build_object('id',person.id,'name',person.name) order by person.name,person.id),'[]')
     into items from (select a.id,a.name from public.wow_accounts a where a.workspace_id=wid
       and private_voice.invitable(cid,uid,a) and strpos(lower(a.name),lower(left(coalesce(p_data->>'query',''),80)))>0
       and not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=a.id)
       order by a.name,a.id limit 30) person;
     return jsonb_build_object('people',items);
   end if;
   if not exists(select from public.wow_accounts a where a.id=(p_data->>'targetId')::uuid and a.workspace_id=wid and private_voice.invitable(cid,uid,a))
    then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   if exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=(p_data->>'targetId')::uuid and p.status in ('invited','joined') and p.invite_until is not null)
     then return jsonb_build_object('ok',true);end if;
   if exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=(p_data->>'targetId')::uuid)
    or (select count(*) from wow_voice.participants p where p.call_id=cid and p.status in ('joined','invited'))>=4
     then raise exception using message='VOICE_PARTICIPANTS_UNAVAILABLE',errcode='P0001';end if;
   if exists(select from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id where c.workspace_id=wid
     and p.account_id=(p_data->>'targetId')::uuid and c.status in ('ringing','active') and c.expires_at>now() and p.status in ('joined','invited'))
    then raise exception using message='VOICE_BUSY',errcode='P0001';end if;
   insert into wow_voice.participants(call_id,account_id,status,invite_until) values(cid,(p_data->>'targetId')::uuid,'invited',least(cal.created_at+interval '2 hours',now()+interval '40 seconds'));
   return jsonb_build_object('ok',true);
 end if;
 if p_action in ('accept','decline') then$s$);
 execute f;
 end if;
 if strpos(a,'private_voice.live_guest(')=0 then
 a:=pg_temp.replace_voice_once(a,$s$join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
   join public.wow_accounts a on a.id=principal_id and a.workspace_id=c.workspace_id$s$,$s$left join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
   join public.wow_accounts a on a.id=principal_id and a.workspace_id=c.workspace_id$s$);
 a:=pg_temp.replace_voice_once(a,$s$and wow_collab.room_allowed(principal_id,a.role,r));$s$||chr(10)||'exception',
   $s$and ((m.account_id is not null and wow_collab.room_allowed(principal_id,a.role,r)) or private_voice.live_guest(c.id,principal_id)));$s$||chr(10)||'exception');
 execute a;
 end if;
end $upgrade$;



-- Source: modules/call-live-invite-push.sql
-- Requires call-live-invites and the installed native/call/missed push stack.

do $migration$
declare f text;target regprocedure;prior text;after_patch text;
begin
 for target,prior,after_patch in values
 ('wow_voice.enqueue_incoming_call()'::regprocedure,
  'c.status<>''ringing'' or c.ring_until<=now()', '(c.status<>''ringing'' and (c.status<>''active'' or new.invite_until is null)) or coalesce(new.invite_until,c.ring_until)<=now()'),
 ('wow_voice.queue_missed_call()'::regprocedure,'c.status<>''ringing'' or new.account_id', '(c.status<>''ringing'' and (c.status<>''active'' or new.invite_until is null)) or new.account_id'),
 ('wow_voice.queue_missed_call()'::regprocedure,'notice_id,d.id,c.ring_until','notice_id,d.id,coalesce(new.invite_until,c.ring_until)'),
 ('wow_voice.enqueue_incoming_call()'::regprocedure,'''call'',''created'',''{}'',c.created_at','''call'',''created'',''{}'',case when new.invite_until is not null then now() else c.created_at end'),
 ('wow_voice.queue_missed_call()'::regprocedure,'''call.missed'',''created'',''{}'',c.created_at','''call.missed'',''created'',''{}'',case when new.invite_until is not null then now() else c.created_at end'),
 ('wow_voice.queue_native_ring_end()'::regprocedure,'c.ring_until<=now()', 'coalesce(new.invite_until,c.ring_until)<=now()')
 loop
  f:=pg_get_functiondef(target);
  if strpos(f,after_patch)>0 then continue;end if;
  if (length(f)-length(replace(f,prior,'')))/length(prior)<>1 then raise exception 'Unexpected notification definition for %',target;end if;
  execute replace(f,prior,after_patch);
 end loop;

 target:='wow_notify.payload(text,text,uuid,uuid)'::regprocedure;
 f:=pg_get_functiondef(target);
 if strpos(f,'Live call-only attendee')=0 then
 prior:=substring(f from '(?i)\mbegin\M');
 if prior is null then raise exception 'Missing notification function body';end if;
 f:=overlay(f placing prior||$branch$
 -- Live call-only attendee. Current accounts and call/recipient/room association are
 -- checked again immediately before transport. No chat membership or media is returned.
 if p_kind in ('call','call.cancel','call.missed') and exists(select from wow_voice.participants p
    where p.call_id=p_source::uuid and p.account_id=p_recipient and p.invite_until is not null) then
   select jsonb_build_object('callId',c.id,'roomId',r.id,'mediaKind',c.kind,'callerName',left(caller.name,80),
       'expiresAt',case when p_kind='call.missed' then p.invite_until+interval '24 hours' else p.invite_until end)
   into notice from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id
   join wow_collab.rooms r on r.id=c.room_id and r.workspace_id=c.workspace_id and r.active
   join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id=p_recipient and p.invite_until is not null
    and a.role<>'customer' and wow_collab.eligible(a) and wow_collab.eligible(caller)
    and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions))
    and ((p_kind='call' and p.status='invited' and private_voice.live_guest(c.id,a.id))
      or (p_kind='call.cancel' and p.status<>'invited' and p.invite_until>now())
      or (p_kind='call.missed' and p.joined_at is null and p.status in ('left','invited')
          and c.status<>'declined' and now() between p.invite_until and p.invite_until+interval '24 hours'));
   return notice;
 end if;
$branch$ from strpos(f,prior) for length(prior));
 execute f;
 end if;
end $migration$;



-- Source: modules/call-video-upgrade.sql
-- Upgrade an existing direct call only after both participants consent.

alter table wow_voice.calls add column if not exists video_started_at timestamptz;

create table if not exists wow_voice.video_requests (
  revision bigint generated always as identity primary key,
  call_id uuid not null references wow_voice.calls(id) on delete cascade,
  request_id uuid not null,
  requester uuid not null,
  recipient uuid not null check (recipient<>requester),
  outcome text not null default 'pending' check(outcome in ('pending','accepted','declined')),
  expires_at timestamptz not null,
  unique(call_id, request_id)
);
create index if not exists wow_video_request_latest on wow_voice.video_requests(call_id, revision desc);
alter table wow_voice.video_requests enable row level security;
revoke all on wow_voice.video_requests from public,anon,authenticated;

-- Keep the existing UTC month and lease cutoffs. An upgraded call contributes
-- its two disjoint intervals to the existing voice and video counters.
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
  select coalesce(sum(greatest(0,extract(epoch from
    least(segment.until_time,c.ended_at,c.expires_at,at_time) -
    greatest(segment.from_time,date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')))),0)
  from wow_voice.calls c
  cross join lateral (values
    (c.kind,coalesce(c.video_started_at,c.started_at),null::timestamptz,true),
    ('audio',c.started_at,c.video_started_at,c.video_started_at is not null)
  ) segment(kind,from_time,until_time,enabled)
  where c.workspace_id=wid and (omitted is null or c.id<>omitted)
    and c.started_at<at_time and c.expires_at>(date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')
    and segment.enabled and segment.kind=media_kind;
$$;

create or replace function private_voice.video_target(c wow_voice.calls, uid uuid)
returns uuid language sql stable set search_path='' as $$
  select p.account_id from wow_voice.participants p
  where c.status='active' and c.kind='audio' and c.started_at is not null and c.expires_at>now()
    and p.call_id=c.id and p.account_id<>uid and p.status='joined'
    and exists(select from wow_voice.participants self where self.call_id=c.id and self.account_id=uid and self.status='joined')
    and (select count(*) from wow_voice.participants all_p where all_p.call_id=c.id and all_p.status in ('invited','joined'))=2
    and (select count(*) from wow_voice.participants j
      join wow_collab.rooms r on r.id=c.room_id and r.kind='direct' and r.active and r.workspace_id=c.workspace_id
      join wow_collab.members m on m.room_id=r.id and m.account_id=j.account_id and m.state='active'
      join public.wow_accounts a on a.id=j.account_id and a.workspace_id=c.workspace_id
      where j.call_id=c.id and j.status='joined' and j.invite_until is null and wow_collab.eligible(a)
        and wow_collab.room_allowed(a.id,a.role,r)
        and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)))=2;
$$;
create or replace function private_voice.video_snapshot(c wow_voice.calls, uid uuid)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('canUpgradeVideo',private_voice.video_target(c,uid) is not null,'videoUpgrade',(
    select jsonb_build_object('id',v.request_id,'requestedBy',v.requester,'targetId',v.recipient,'expiresAt',v.expires_at,
      'status',case when v.outcome='pending' and v.expires_at<=now() then 'expired' else v.outcome end)
    from wow_voice.video_requests v where v.call_id=c.id and uid in(v.requester,v.recipient)
    order by v.revision desc limit 1));
$$;
create or replace function private_voice.video_change(c wow_voice.calls, uid uuid, action_name text, data jsonb)
returns void language plpgsql set search_path='' as $$
declare target uuid:=private_voice.video_target(c,uid); request uuid:=(data->>'requestId')::uuid;
  latest wow_voice.video_requests; admitted wow_voice.calls; decision_at timestamptz:=clock_timestamp();
begin
  -- The outer service has authenticated the actor and locked the call row.
  if request is null then raise exception 'INVALID_VOICE_REQUEST';end if;
  select * into latest from wow_voice.video_requests v where v.call_id=c.id order by revision desc limit 1;
  if action_name='upgradeRequest' then
    if target is null or c.expires_at<=decision_at then raise exception 'VOICE_CALL_UNAVAILABLE';end if;
    if exists(select from wow_voice.video_requests v where v.call_id=c.id and v.request_id=request)
      or latest.outcome='pending' and latest.expires_at>decision_at then return;end if;
    if (select count(*) from wow_voice.video_requests v where v.call_id=c.id)>=30 then raise exception 'RATE_LIMITED';end if;
    insert into wow_voice.video_requests(call_id,request_id,requester,recipient,expires_at)
      values(c.id,request,uid,target,least(c.created_at+interval '2 hours',decision_at+interval '30 seconds'));
    return;
  end if;
  if jsonb_typeof(data->'accept') is distinct from 'boolean' then raise exception 'INVALID_VOICE_REQUEST';end if;
  if latest.request_id is distinct from request or latest.recipient is distinct from uid then raise exception 'CONFLICT';end if;
  if latest.outcome<>'pending' then return;end if;
  if target is distinct from latest.requester or c.expires_at<=decision_at or latest.expires_at<=decision_at then raise exception 'CONFLICT';end if;
  if (data->>'accept')::boolean then
    -- Updating expires_at deliberately invokes standard serialized admission.
    -- A denied upgrade rolls back its tentative completion, preserving audio.
    update wow_voice.calls set kind='video',video_started_at=now(),expires_at=least(c.created_at+interval '2 hours',now()+interval '50 seconds')
      where id=c.id returning * into admitted;
    if admitted.status<>'active' or admitted.expires_at<=now() then raise exception 'VIDEO_MINUTES_EXHAUSTED';end if;
  end if;
  update wow_voice.video_requests set outcome=case when (data->>'accept')::boolean then 'accepted' else 'declined' end
    where revision=latest.revision;
end $$;
revoke all on function private_voice.video_target(wow_voice.calls,uuid),private_voice.video_snapshot(wow_voice.calls,uuid),
  private_voice.video_change(wow_voice.calls,uuid,text,jsonb) from public,anon,authenticated;

-- Compose with live guest/role/session authorization and the installed history implementation.
do $migration$
declare f text:=pg_get_functiondef('public.wow_voice_service(text,jsonb)'::regprocedure); before_part text; after_part text;
begin
  if strpos(f,'private_voice.video_change(')>0 then return;end if;
  for before_part,after_part in values
    ($a$'connected','history','people','invite') then$a$,$a$'connected','history','people','invite','upgradeRequest','upgradeDecide') then$a$),
    ($a$ if p_action in ('people','invite') then$a$,$a$ if p_action in ('upgradeRequest','upgradeDecide') then
   perform private_voice.video_change(cal,uid,p_action,p_data);
   p_action:='status';
 end if;
 if p_action in ('people','invite') then$a$),
    ($a$'participants',participants);$a$,$a$'participants',participants)||private_voice.video_snapshot(cal,uid);$a$)
  loop
    if (length(f)-length(replace(f,before_part,'')))/length(before_part)<>1 then raise exception 'Unexpected voice definition at %',before_part;end if;
    f:=replace(f,before_part,after_part);
  end loop;
  execute f;
end $migration$;



-- Source: modules/platform-company-usage.sql

create index if not exists wow_calls_workspace_caller_created on wow_voice.calls(workspace_id,caller_id,created_at);
create or replace function public.wow_platform_company_usage(p_user uuid,p_session uuid,p_workspace uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  w public.wow_workspaces;
  captured timestamptz:=now();
  period_start timestamptz:=date_trunc('month',captured at time zone 'UTC') at time zone 'UTC';
  report jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);
  if p_workspace is null or p_offset is null or p_offset not between 0 and 10000 then
    raise exception 'INVALID_REQUEST'; end if;
  select * into w from public.wow_workspaces where id=p_workspace;
  if not found then raise exception 'COMPANY_NOT_FOUND'; end if;
  insert into public.wow_platform_inspection_audit(actor_id,workspace_id,section) values(p_user,w.id,'usage');
  with accounts as (
    select a.id,a.name,a.role from public.wow_accounts a where a.workspace_id=w.id and a.deleted_at is null
    order by a.id limit 40 offset p_offset
  ), items as (
    select a.*,f.n as "ownedFileCount",f.bytes as "ownedFileBytes",
      (select count(*) from wow_voice.calls c where c.workspace_id=w.id and c.caller_id=a.id
       and c.created_at>=period_start and c.created_at<=captured) as "callsInitiatedThisMonth"
    from accounts a cross join lateral (
      select count(*) n,coalesce(sum(f.bytes),0) bytes from wow_collab.files f
      where f.workspace_id=w.id and f.owner_id=a.id and f.state<>'removed'
    ) f
  )
  select jsonb_build_object('section','usage','readOnly',true,'capturedAt',captured,'periodStart',period_start,
    'workspace',jsonb_build_object('id',w.id,'name',w.name,'status',w.status),'offset',p_offset,
    'total',(select count(*) from public.wow_accounts a where a.workspace_id=w.id and a.deleted_at is null),
    'items',(select coalesce(jsonb_agg(to_jsonb(i) order by i.id),'[]'::jsonb) from items i),
    'subscription',jsonb_build_object('hasSubscription',s.plan_id is not null,'planId',s.plan_id,
      'planName',p.name,'expiresAt',s.expires_at,'plan',wow_limits.plan_json(p)),
    'usage',jsonb_build_object('storageBytes',wow_limits.storage_used(w.id),'devices',wow_limits.devices_used(w.id),
      'audioSeconds',wow_limits.seconds_used(w.id,'audio',captured),'videoSeconds',wow_limits.seconds_used(w.id,'video',captured)))
    into report from (values(w.id)) v(id)
    left join wow_limits.subscriptions s on s.workspace_id=v.id left join wow_limits.plans p on p.id=s.plan_id;
  return report;
end $$;
revoke all on function public.wow_platform_company_usage(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_company_usage(uuid,uuid,uuid,integer) to service_role;



-- Source: modules/chat-presence.sql
-- Per-account chat activity, disclosed only to mutually eligible direct peers.

create table if not exists wow_collab.chat_presence (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 show_activity boolean not null default true,
 seen_at timestamptz
);
alter table wow_collab.chat_presence enable row level security;
revoke all on wow_collab.chat_presence from public,anon,authenticated;
create or replace function public.wow_chat_presence_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 rid uuid:=(p_data->>'roomId')::uuid; ctx jsonb; wid uuid; setting boolean; observed timestamptz;
begin
 if p_action not in ('status','privacy') then raise exception using message='INVALID_ACTION'; end if;
 ctx:=public.wow_actor(uid,sid,null,false,false); wid:=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view') then
  raise exception using message='ACCESS_DENIED';
 end if;
 insert into wow_collab.chat_presence(account_id,workspace_id)
 values(uid,wid) on conflict(account_id) do nothing;
 if p_action='privacy' then
  if jsonb_typeof(p_data->'enabled')<>'boolean' then raise exception using message='INVALID_INPUT'; end if;
  setting:=(p_data->>'enabled')::boolean;
  update wow_collab.chat_presence set show_activity=setting, seen_at=case when setting then now() else null end where account_id=uid and workspace_id=wid;
  return jsonb_build_object('enabled',setting);
 end if;
 update wow_collab.chat_presence set seen_at=case when show_activity then now() else null end
 where account_id=uid and workspace_id=wid returning show_activity into setting;
 if rid is not null and setting then
  select p.seen_at into observed
  from wow_collab.rooms r
  join wow_collab.members own on own.room_id=r.id and own.account_id=uid and own.state='active'
  join wow_collab.members other on other.room_id=r.id and other.account_id<>uid and other.state='active'
  join public.wow_accounts a on a.id=other.account_id and a.workspace_id=wid and wow_collab.peer(uid,a)
  join wow_collab.chat_presence p on p.account_id=a.id and p.workspace_id=wid and p.show_activity
  where r.id=rid and r.workspace_id=wid and r.active and r.kind='direct'
    and wow_collab.room_allowed(uid,ctx#>>'{account,role}',r)
  limit 1;
 end if;
 return jsonb_build_object('enabled',setting,'lastSeenAt',observed);
end $$;
revoke all on function public.wow_chat_presence_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_chat_presence_service(text,jsonb) to service_role;



-- Source: modules/platform-usage-meter.sql
-- Count connected time through the last server-authorized lease, including calls swept later.


create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
 with period as (select date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC' as start_at)
 select coalesce(sum(greatest(0,extract(epoch from
  least(c.ended_at,c.expires_at,at_time)-greatest(c.started_at,period.start_at)))),0)::numeric
 from wow_voice.calls c cross join period
 where c.workspace_id=wid and c.kind=media_kind and c.started_at is not null
  and c.started_at<at_time and c.expires_at>period.start_at and (c.ended_at is null or c.ended_at>period.start_at)
  and (omitted is null or c.id<>omitted);
$$;
revoke all on function wow_limits.seconds_used(uuid,text,timestamptz,uuid) from public,anon,authenticated;




-- Source: modules/smart-tasks.sql
-- Apply after wow-schema.sql. Set the two Vault secrets before enabling real inference.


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
  if worker_url is distinct from 'https://ghpcpfqxdpgufvpplwwc.supabase.co/functions/v1/smart-task-worker'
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



-- Source: modules/furniture-scanner.sql
-- Apply after wow-schema.sql and smart-tasks.sql. Never make either scanner bucket public.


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
  select net.http_post(url:='https://ghpcpfqxdpgufvpplwwc.supabase.co/functions/v1/universal-3d-scanner',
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



select cron.alter_job(jobid, active := false)
from cron.job where active and jobname like 'wow-%';
do $mark_dev_verify$
begin
  if to_regprocedure('wow_collab.shared_file(uuid,uuid,uuid)') is null
    or to_regprocedure('public.wow_chat_service(text,jsonb)') is null
    or to_regclass('public.smart_tasks') is null
    or exists (select from cron.job where active and jobname like 'wow-%') then
    raise exception 'Development contracts or outbound-job isolation did not verify';
  end if;
end $mark_dev_verify$;
;
