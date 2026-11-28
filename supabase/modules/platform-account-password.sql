-- Founder password assignment never sends or stores a password in PostgreSQL.
-- Revoke application sessions before the Edge function updates Supabase Auth.
begin;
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
commit;
