set local lock_timeout = '3s';
-- SOURCE: wow-schema.sql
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
      'recipient',jsonb_build_object('workspaceId',sub.workspace_id,'userId',sub.account_id,'deviceId',sub.device_id,'language',sub.language,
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
-- SOURCE: modules/files.sql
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
-- SOURCE: modules/chat.sql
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
create or replace function wow_collab.message_json(m wow_collab.messages,uid uuid,cutoff bigint) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',m.id::text,'roomId',m.room_id,'authorId',m.author_id,'author',(select wow_collab.person(a)->>'name' from public.wow_accounts a where a.id=m.author_id),
  'requestId',case when m.author_id=uid then m.request_id end,'text',m.text_body,'asset',(select wow_collab.asset_meta(b) from wow_collab.chat_assets b where b.id=m.asset_id and b.state='ready'),
  'createdAt',m.created_at,'editedAt',m.edited_at,'expiresAt',m.expires_at,'forwarded',m.forwarded,'event',m.event,'mentions',m.mentions,
  'reply',(select jsonb_build_object('id',q.id::text,'text',left(q.text_body,160),'author',wow_collab.person(a)->>'name','attachment',q.asset_id is not null,'expiresAt',q.expires_at)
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
 items jsonb; people jsonb; prefs jsonb; result jsonb; term text:=coalesce(p_data->>'query','');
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
    'attachment',last_msg.asset_id is not null,'at',last_msg.created_at,'expiresAt',last_msg.expires_at) end) obj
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
   and (p_data->>'kind' is null or b.kind=p_data->>'kind' or (p_data->>'kind'='files' and b.kind in ('document','archive','other','pdf')) or (p_data->>'kind'='links' and x.text_body ~* 'https?://'))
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
   if source_msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
   aid:=source_msg.asset_id; txt:=source_msg.text_body; expiry:=least(expiry,source_msg.expires_at);
  else
   if mid is not null then select * into parent_msg from wow_collab.messages x where x.room_id=rid and x.id=mid and wow_collab.visible(x,member.cleared_id,uid);
    if parent_msg.id is null then raise exception using message='ACCESS_DENIED'; end if; end if;
   if aid is not null and not exists(select from wow_collab.chat_assets b where b.id=aid and b.owner_id=uid and b.room_id=rid and b.purpose='message' and b.state='ready' and not b.linked) then raise exception using message='ACCESS_DENIED'; end if;
  end if;
  if txt='' and aid is null then raise exception using message='INVALID_MESSAGE'; end if;
  select coalesce(array_agg(a.id),'{}') into mentioned_ids from public.wow_accounts a join wow_collab.members m on a.id=m.account_id where
    m.room_id=rid and m.state='active' and wow_collab.eligible(a) and a.username=any(array(select hit[2] from regexp_matches(lower(txt),'(^|[^[:alnum:]_.-])@([[:alnum:]_.-]+)','g') hit));
  insert into wow_collab.messages(room_id,author_id,request_id,request_hash,text_body,asset_id,reply_id,forwarded,expires_at,mentions)
   values(rid,uid,key_id,digest,txt,aid,parent_msg.id,p_action='forward',expiry,mentioned_ids) returning * into msg;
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
  if txt='' and msg.asset_id is null then raise exception using message='INVALID_MESSAGE'; end if;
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
-- SOURCE: modules/finance.sql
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
-- SOURCE: modules/gallery.sql
-- Native catalog publication, inventory, retail orders and purchaser-owned resale.
-- Apply after wow-schema.sql. All calls enter through the existing WOW Auth session.
insert into public.wow_permission_catalog(permission,owner_only)
select section||'.'||cap,false from (values
 ('gallery',array['view','edit','delete','print','export']),('orders',array['view','edit','delete','print','export']),
 ('myorders',array['view','edit','print','export'])
) s(section,caps) cross join lateral unnest(caps) cap on conflict(permission) do nothing;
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
 'l',left(x->>'l',24),'w',left(x->>'w',24),'h',left(x->>'h',24),'weight',left(coalesce(x->>'weight',x->>'kg'),24)) order by n)
 from jsonb_array_elements(case when jsonb_typeof(p.payload->'dims')='array' then p.payload->'dims' else '[]' end) with ordinality d(x,n) where n<=50),'[]'::jsonb),
 'weight',left(coalesce(p.payload->>'totalWeight',p.payload->>'weight',''),24))
 from public.wow_records p left join public.wow_gallery_listings g on g.workspace_id=p.workspace_id and g.product_id=p.record_id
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
   return public.wow_gallery_page(items,lim)||jsonb_build_object('presentation',settings);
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
     update public.wow_gallery_orders set status=target_status,updated_at=now(),version=version+1,admin_note=coalesce(p_data->>'adminNote',admin_note),customer_note=coalesce(p_data->>'customerNote',customer_note),
       delivered_at=case when target_status='delivered' then coalesce(delivered_at,now()) else null end,archived_at=case when archive then now() else archived_at end
       where id=oid returning * into ord;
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
-- SOURCE: modules/assistant.sql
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
  if mode in ('search','checks') then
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
-- SOURCE: modules/operations.sql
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
-- SOURCE: modules/notifications.sql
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
-- SOURCE: modules/maintenance.sql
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
-- SOURCE: modules/customer-auth.sql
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
-- SOURCE: modules/public-share.sql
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
-- SOURCE: modules/communications.sql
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
