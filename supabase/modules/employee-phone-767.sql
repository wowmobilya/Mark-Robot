-- WOW 767. The trusted Edge service derives employeePhoneHash for the
-- employee's shared Android installation. Keep each provider session separate.
begin;
set local lock_timeout='3s';

-- A family is anchored to an existing primary or explicitly approved pairing.
-- Releasing that installation automatically removes all associated aliases.
create table if not exists wow_worker_access.employee_phones (
 account_id uuid not null references public.wow_account_installations(account_id) on delete cascade,
 phone_hash text not null unique check(phone_hash ~ '^[0-9a-f]{64}$'),
 device_digest text not null check(device_digest ~ '^[0-9a-f]{64}$'),
 paired_digest text check(paired_digest is null or paired_digest=device_digest),
 primary key(account_id,phone_hash),unique(account_id,device_digest),
 foreign key(account_id,paired_digest) references public.wow_paired_installations(account_id,digest) on delete cascade
);
create table if not exists wow_worker_access.employee_phone_apps (
 account_id uuid not null, phone_hash text not null,
 app_digest text not null unique check(app_digest ~ '^[0-9a-f]{64}$'),
 device_digest text not null check(device_digest ~ '^[0-9a-f]{64}$'),
 paired_digest text check(paired_digest is null or paired_digest=device_digest),
 primary key(account_id,app_digest),
 foreign key(account_id,phone_hash) references wow_worker_access.employee_phones(account_id,phone_hash) on delete cascade,
 foreign key(account_id,paired_digest) references public.wow_paired_installations(account_id,digest) on delete cascade
);
alter table wow_worker_access.employee_phones enable row level security;
alter table wow_worker_access.employee_phone_apps enable row level security;
revoke all on wow_worker_access.employee_phones,wow_worker_access.employee_phone_apps from public,anon,authenticated,service_role;
alter table wow_worker_access.devices add column if not exists app_digest text check(app_digest ~ '^[0-9a-f]{64}$');

-- Called with the employee account already locked. The original proof remains
-- the identity for a known session or pre-existing approved installation.
-- Only a new password/approved login may join another app to the family.
create or replace function wow_worker_access.employee_installation(data jsonb,allow_join boolean)
returns text language plpgsql stable security invoker set search_path='' as $$
declare
 uid uuid:=(data->>'userId')::uuid; sid uuid:=(data->>'sessionId')::uuid;
 raw_proof text:=data->>'installationHash'; family text:=data->>'employeePhoneHash';
 app wow_worker_access.employee_phone_apps; current_device wow_worker_access.devices;
 primary_proof text; candidate text;
begin
 if data?'employeePhoneHash' and (jsonb_typeof(data->'employeePhoneHash') is distinct from 'string'
    or family !~ '^[0-9a-f]{64}$' or jsonb_typeof(data->'installationHash') is distinct from 'string'
    or raw_proof !~ '^[0-9a-f]{64}$') then raise exception 'DEVICE_PROOF_REQUIRED';end if;
 select * into app from wow_worker_access.employee_phone_apps where account_id=uid and app_digest=raw_proof;
 select * into current_device from wow_worker_access.devices where session_id=sid and account_id=uid;
 if current_device.app_digest is not null and current_device.app_digest is distinct from raw_proof
   then raise exception 'DEVICE_ALREADY_BOUND';end if;
 if family is null and app.account_id is null then return raw_proof;end if;
 if not exists(select from auth.sessions s join auth.users u on u.id=s.user_id
     where s.id=sid and s.user_id=uid and (s.not_after is null or s.not_after>now())
     and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
     and not coalesce(u.is_anonymous,false)) then raise exception 'AUTH_REQUIRED';end if;
 if family is not null and app.account_id is not null and family<>app.phone_hash
   then raise exception 'DEVICE_ALREADY_BOUND';end if;

 select digest into primary_proof from public.wow_account_installations where account_id=uid;
 if primary_proof is null then return raw_proof;end if;
 if raw_proof=primary_proof or exists(select from public.wow_paired_installations where account_id=uid and digest=raw_proof)
   then return raw_proof;end if;
 if app.account_id is not null then
   candidate:=app.device_digest;
 elsif allow_join and current_device.session_id is null and not exists(select from public.wow_sessions where session_id=sid) then
   select device_digest into candidate from wow_worker_access.employee_phones where account_id=uid and phone_hash=family;
 end if;
 if candidate is null then return raw_proof;end if;
 if candidate<>primary_proof and not exists(select from public.wow_paired_installations where account_id=uid and digest=candidate)
   then raise exception 'DEVICE_ALREADY_BOUND';end if;
 return candidate;
end $$;

-- Called only after the original session, permission and device checks succeed.
-- Neither pending approval requests nor failed logins create a family.
create or replace function wow_worker_access.bind_employee_phone(data jsonb,proof text)
returns void language plpgsql security invoker set search_path='' as $$
declare
 uid uuid:=(data->>'userId')::uuid; sid uuid:=(data->>'sessionId')::uuid;
 raw_proof text:=data->>'installationHash'; family text:=data->>'employeePhoneHash';
 primary_proof text; secondary text;
begin
 if family is null then
   select phone_hash into family from wow_worker_access.employee_phone_apps where account_id=uid and app_digest=raw_proof;
   if family is null then return;end if;
 end if;
 select digest into primary_proof from public.wow_account_installations where account_id=uid and not blocked;
 if primary_proof is null or not exists(
   select from public.wow_sessions s join public.wow_accounts a on a.id=s.account_id
   where s.session_id=sid and s.account_id=uid and s.closed_at is null and s.session_version=a.session_version)
   then raise exception 'SESSION_REVOKED';end if;
 if proof<>primary_proof then
   if not exists(select from public.wow_paired_installations where account_id=uid and digest=proof)
     then raise exception 'DEVICE_ALREADY_BOUND';end if;
   secondary:=proof;
 end if;
 -- Never change an existing anchor. Older separately approved apps retain
 -- their own approved digest and remain removable under single-device policy.
 if not exists(select from wow_worker_access.employee_phones where account_id=uid and phone_hash=family) then
   insert into wow_worker_access.employee_phones(account_id,phone_hash,device_digest,paired_digest)
     values(uid,family,proof,secondary);
 end if;
 if not exists(select from wow_worker_access.employee_phone_apps where account_id=uid and
      app_digest=raw_proof and phone_hash=family and device_digest=proof) then
   insert into wow_worker_access.employee_phone_apps(account_id,phone_hash,app_digest,device_digest,paired_digest)
     values(uid,family,raw_proof,proof,secondary);
 end if;
 update wow_worker_access.devices set app_digest=raw_proof
  where session_id=sid and account_id=uid and digest=proof and app_digest is null;
exception when unique_violation then raise exception 'DEVICE_ALREADY_BOUND';
end $$;
revoke all on function wow_worker_access.employee_installation(jsonb,boolean),
 wow_worker_access.bind_employee_phone(jsonb,text) from public,anon,authenticated,service_role;

-- These narrowly guarded replacements retain the deployed authentication,
-- password/session-version, pairing grant, membership and plan checks.
do $patch$
declare c record; src text;
begin
 for c in select * from (values
  ('public.wow_device_session(text,jsonb)'::regprocedure,
   $old$if b.blocked then raise exception 'DEVICE_BLOCKED';end if;
 if b.account_id is not null and proof is distinct from b.digest then$old$,
   $new$if b.blocked then raise exception 'DEVICE_BLOCKED';end if;
 if a.role in ('manager','sales','carpentry','assembly','warehouse','custom') then
   proof:=wow_worker_access.employee_installation(p_data,p_action='session.open' and
     ((p_data->'workerPasswordLogin'='true'::jsonb and p_data->>'expectedSessionVersion' is not null)
      or p_data->>'pairingDigest' is not null));
 end if;
 if b.account_id is not null and proof is distinct from b.digest then$new$),
  ('public.wow_device_session(text,jsonb)'::regprocedure,
   $old$result:=wow_worker_access.paired_session(p_action,p_data);$old$,
   $new$result:=wow_worker_access.paired_session(p_action,case when proof is distinct from p_data->>'installationHash'
   then jsonb_set(p_data,'{installationHash}',to_jsonb(proof)) else p_data end);$new$),
  ('public.wow_device_session(text,jsonb)'::regprocedure,
   $old$insert into wow_worker_access.devices(session_id,account_id,digest) values(sid,uid,proof)
     on conflict(session_id) do nothing;$old$,
   $new$insert into wow_worker_access.devices(session_id,account_id,digest) values(sid,uid,proof)
     on conflict(session_id) do nothing;
   if a.role in ('manager','sales','carpentry','assembly','warehouse','custom') then
     perform wow_worker_access.bind_employee_phone(p_data,proof);
   end if;$new$),
  ('public.wow_session_refresh(jsonb)'::regprocedure,
   $old$if binding.blocked then raise exception 'DEVICE_BLOCKED';end if;
   if binding.digest is distinct from proof and not exists$old$,
   $new$if binding.blocked then raise exception 'DEVICE_BLOCKED';end if;
   if a.role in ('manager','sales','carpentry','assembly','warehouse','custom') then
     proof:=wow_worker_access.employee_installation(p_data,false);
   end if;
   if binding.digest is distinct from proof and not exists$new$),
  ('public.wow_team_entry(text,jsonb)'::regprocedure,
   $old$values(target,uid,sid,g.version,wid,temp_digest,g.expires_at,device);$old$,
   $new$values(target,uid,sid,g.version,wid,temp_digest,g.expires_at,wow_worker_access.employee_installation(p_data,true));$new$),
  ('public.wow_team_entry(text,jsonb)'::regprocedure,
   $old$'expectedSessionVersion',g.version,'installationHash',device,'pairingDigest',temp_digest));$old$,
   $new$'expectedSessionVersion',g.version,'installationHash',device,'pairingDigest',temp_digest)
   ||case when p_data?'employeePhoneHash' then jsonb_build_object('employeePhoneHash',p_data->'employeePhoneHash')
          else '{}'::jsonb end);$new$)
 ) as patches(signature,old_text,new_text)
 loop
  if has_function_privilege('anon',c.signature,'EXECUTE') or has_function_privilege('authenticated',c.signature,'EXECUTE')
    or not has_function_privilege('service_role',c.signature,'EXECUTE') then
    raise exception 'PHONE_767_UNEXPECTED_GRANTS %',c.signature;
  end if;
  src:=replace(pg_get_functiondef(c.signature),chr(13),'');
  c.old_text:=replace(c.old_text,chr(13),'');
  c.new_text:=replace(c.new_text,chr(13),'');
  if strpos(src,c.new_text)>0 then continue;end if;
  if length(src)-length(replace(src,c.old_text,''))<>length(c.old_text)
   then raise exception 'PHONE_767_UNEXPECTED_DEFINITION %',c.signature;end if;
  execute replace(src,c.old_text,c.new_text);
 end loop;
end $patch$;
commit;
