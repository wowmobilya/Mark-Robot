-- Remove one managed login without deleting or reassigning historical actor IDs.
-- This migration itself never retires a user. The only entry is the existing service RPC.
begin;
set local lock_timeout='3s';

-- A private, non-reversible seal. Deleting a whole company still uses its own guarded path.
create table if not exists wow_purge.employees (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 retired_at timestamptz not null default clock_timestamp()
);
alter table wow_purge.employees enable row level security;
revoke all on wow_purge.employees from public,anon,authenticated,service_role;

-- Keep the Auth FK for every existing, future and soft-deleted login. Only a sealed
-- archive row can have a null principal. The FK is validated before the old one goes.
do $fk$
begin
 if not exists(select from pg_attribute where attrelid='public.wow_accounts'::regclass
               and attname='auth_principal' and not attisdropped) then
   alter table public.wow_accounts add column purged_at timestamptz,
    add column auth_principal uuid generated always as (case when purged_at is null then id end) stored,
    add constraint wow_employee_tombstone check (purged_at is null or (
      status='deleted' and deleted_at is not null and role='custom' and permissions='{}'
      and login_email='purged:'||id::text and username='~'||id::text
      and name='—' and note='' and department='' and expires_at is null));
   alter table public.wow_accounts add constraint wow_accounts_auth_principal_fk
     foreign key(auth_principal) references auth.users(id) on delete restrict;
   alter table public.wow_accounts drop constraint wow_accounts_id_fkey;
 end if;
 if not exists(select from pg_constraint where conrelid='public.wow_accounts'::regclass
    and conname='wow_accounts_auth_principal_fk' and confrelid='auth.users'::regclass and confdeltype='r' and convalidated)
   then raise exception 'UNEXPECTED_ACCOUNT_FK';end if;
end $fk$;

-- Runs after wow_accounts_guard. That guard continues to reject ordinary changes
-- to login_email, ID and workspace, and increments the workspace revision.
create or replace function wow_purge.seal_employee() returns trigger
language plpgsql security definer set search_path='' as $fn$
begin
 if tg_op<>'INSERT' and old.purged_at is not null then
   if tg_op='DELETE' and current_setting('wow_purge.workspace',true)=old.workspace_id::text
     and exists(select from wow_purge.intents where workspace_id=old.workspace_id) then return old;end if;
   raise exception 'ACCOUNT_NOT_FOUND';
 end if;
 if tg_op='DELETE' then return old;end if;
 if new.purged_at is not null then
   if tg_op<>'UPDATE' or not exists(select from wow_purge.employees e
      where e.account_id=new.id and e.retired_at=new.purged_at) then raise exception 'ACCESS_DENIED';end if;
   new.login_email='purged:'||new.id::text;
 end if;
 return new;
end $fn$;
revoke all on function wow_purge.seal_employee() from public,anon,authenticated,service_role;
drop trigger if exists wow_employee_seal on public.wow_accounts;
create trigger wow_employee_seal before insert or update or delete on public.wow_accounts
 for each row execute function wow_purge.seal_employee();

create or replace function wow_purge.employee(uid uuid,sid uuid,data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
 ctx jsonb; wid uuid; tid uuid=(data->>'accountId')::uuid; a public.wow_accounts;
 stamp timestamptz; owned boolean;
begin
 perform wow_apps.require_access(uid,'management');
 ctx=public.wow_actor(uid,sid,(data->>'expectedSessionVersion')::bigint,true,true);
 wid=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}' is distinct from 'owner' or tid is null or tid=uid
    or data ? 'workspaceId' and data->>'workspaceId' is distinct from wid::text then raise exception 'ACCESS_DENIED';end if;
 if data->'expectedRevision' is distinct from ctx->'revision' or
    data->'expectedSessionVersion' is distinct from ctx#>'{account,sessionVersion}' then raise exception 'IDENTITY_CONFLICT';end if;
 select * into a from public.wow_accounts where workspace_id=wid and id=tid and purged_at is null for update;
 if not found then raise exception 'ACCOUNT_NOT_FOUND';end if;
 if a.role not in ('manager','sales','carpentry','assembly','warehouse','custom')
    or exists(select from public.wow_platform_owners where user_id=tid)
    or exists(select from public.wow_owner_approval_requests where owner_id=tid)
    or exists(select from wow_customer.profiles where account_id=tid) then raise exception 'ACCESS_DENIED';end if;
 if data->'confirmed' is distinct from 'true'::jsonb or data->'confirmUsername' is distinct from to_jsonb(a.username)
    then raise exception 'CONFIRMATION_REQUIRED';end if;
 -- Same synthetic address format as wow-cloud accounts.create, with no external sign-in identity.
 perform 1 from auth.users u where u.id=tid and u.email=a.login_email and not coalesce(u.is_anonymous,false)
    and u.email ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@wow[.]invalid$' for update;
 if not found then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';end if;
 if to_regclass('auth.identities') is not null then
   if exists(select from auth.identities where user_id=tid and provider is distinct from 'email')
     then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';end if;
 end if;
 -- Do not orphan privately owned objects or touch their contents.
 if exists(select from pg_attribute where attrelid='storage.objects'::regclass and attname='owner_id' and not attisdropped) then
   select exists(select from storage.objects where owner_id=tid::text or owner=tid) into owned;
   if owned then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';end if;
 end if;
 if exists(select from public.wow_push_subscriptions where account_id=tid and workspace_id<>wid)
    or exists(select from wow_worker_access.requests where account_id=tid and workspace_id<>wid)
    or exists(select from public.wow_client_device_observations where account_id=tid and workspace_id<>wid)
    then raise exception 'ACCESS_DENIED';end if;

 insert into wow_purge.employees(account_id) values(tid) returning retired_at into stamp;
 update public.wow_accounts set status='deleted',deleted_at=stamp,purged_at=stamp,
    session_version=session_version+1,username='~'||tid::text,name='—',role='custom',
    permissions='{}',department='',note='',expires_at=null where id=tid and workspace_id=wid;
 if not found then raise exception 'ACCOUNT_NOT_FOUND';end if;
 delete from public.wow_push_jobs j using public.wow_push_subscriptions s
   where j.subscription_id=s.id and s.account_id=tid and s.workspace_id=wid;
 delete from public.wow_push_subscriptions where account_id=tid and workspace_id=wid;
 delete from public.wow_pairing_codes where workspace_id=wid and (account_id=tid or issuer=tid);
 delete from wow_worker_access.team_invites where workspace_id=wid and (account_id=tid or issuer=tid);
 delete from wow_worker_access.policies where account_id=tid and workspace_id=wid;
 -- CASCADE removes paired installations, requests, phone families, app aliases and device bindings.
 delete from public.wow_account_installations where account_id=tid;
 delete from public.wow_client_device_observations where account_id=tid and workspace_id=wid;
 delete from public.wow_sessions where account_id=tid;
 delete from public.wow_password_rotations where account_id=tid and workspace_id=wid;
 delete from public.wow_login_limits where account_id=tid and workspace_id=wid;
 delete from wow_apps.member_limits where account_id=tid and workspace_id=wid;
 delete from wow_collab.chat_presence where account_id=tid and workspace_id=wid;
 delete from wow_collab.profiles where account_id=tid;
 -- On the provider refresh tokens cascade from sessions and identities from users.
 -- Unknown restrictive references must leave the entire operation unchanged.
 delete from auth.sessions where user_id=tid;
 delete from auth.users where id=tid and email=a.login_email;
 if not found then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';end if;
 insert into public.wow_audit(workspace_id,actor_id,target_id,action)
   values(wid,uid,tid::text,'accounts.purgeEmployee');
 return public.wow_identity(uid,public.wow_actor(uid,sid,null,false,false));
exception when foreign_key_violation then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';
end $fn$;
revoke all on function wow_purge.employee(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- Preserve the installed service implementation, ACLs and unrelated release hooks.
do $install$
declare
 sig regprocedure; src text; old_hash text; before_text text; after_text text;
begin
 if md5(replace((select prosrc from pg_proc where oid='public.wow_guard_account()'::regprocedure),chr(13),''))
   <>'16b1a4ac2599b524d54925126f9a8c5f' then raise exception 'UNEXPECTED_ACCOUNT_GUARD';end if;
 for sig,before_text,after_text in select * from (values
   ('public.wow_identity(uuid,jsonb)'::regprocedure,
    $a$a.workspace_id=wid and (is_owner or a.id=p_user)$a$,
    $b$a.workspace_id=wid and a.purged_at is null and (is_owner or a.id=p_user)$b$),
   ('public.wow_service(text,jsonb)'::regprocedure,
    $a$lock_workspace=p_action in ($a$,
    $b$if p_action='accounts.purgeEmployee' then return wow_purge.employee(uid,sid,p_data);end if;
  lock_workspace=p_action in ($b$)
 ) v loop
   if has_function_privilege('anon',sig,'EXECUTE') or has_function_privilege('authenticated',sig,'EXECUTE') or
      (sig='public.wow_service(text,jsonb)'::regprocedure and not has_function_privilege('service_role',sig,'EXECUTE')) then raise exception 'UNEXPECTED_EMPLOYEE_GRANTS';end if;
   select pg_get_functiondef(sig),md5(replace(prosrc,chr(13),'')) into src,old_hash from pg_proc where oid=sig;
   -- A matching fragment alone cannot authorize a changed RPC. Check the
   -- complete installed identity or service variant, independent of CRLF.
   if old_hash in ('5d0cb9a5984028387ff3fe1ada023f73','acd76c97608441418219dbfbc2a87bf6','12e1d4fe3fb5accaef2893d9cd7a6d76')
      and strpos(replace(src,chr(13),''),replace(after_text,chr(13),''))>0 then continue;end if;
   if old_hash not in ('ee9a7e8cbe1883a2d2b2349c0dd97957','a09247c40e5dc65d93ce99685e96b4fa','dcc3c573769426959595bfeb57d93787')
      or length(src)-length(replace(src,before_text,''))<>length(before_text)
      then raise exception 'UNEXPECTED_EMPLOYEE_SERVICE';end if;
   execute replace(src,before_text,after_text);
 end loop;
end $install$;
commit;
