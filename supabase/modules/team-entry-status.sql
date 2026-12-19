-- Apply after employee-phone-767. Report only the verified issuer's role and
-- eligible staff in the issuer's own workspace. Claims and opens stay opaque.
begin;
set local lock_timeout='3s';
do $patch$
declare
 signature regprocedure:='public.wow_team_entry(text,jsonb)'::regprocedure;
 body text; src text;
 checks text:=$checks$
 -- The management grant already excludes non-owners. This early rejection
 -- distinguishes that case without moving or bypassing any grant or lock.
 if p_action='issue' and exists(select from public.wow_accounts caller where caller.id=uid and caller.role<>'owner')
   then raise exception 'OWNER_REQUIRED';end if;
 perform wow_apps.require_access(uid,'management');
 ctx=public.wow_actor(uid,sid,null,false,false);wid=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}' is distinct from 'owner' then raise exception 'ACCESS_DENIED';end if;
 select * into a from public.wow_accounts where id=target and workspace_id=wid for update;
 if a.id is null or a.role not in ('manager','sales','carpentry','assembly','warehouse','custom')
   or exists(select from public.wow_platform_owners where user_id=target and active)
   then raise exception 'ACCESS_DENIED';end if;
 if a.status is distinct from 'active' or a.deleted_at is not null then
   if p_action='issue' then raise exception 'EMPLOYEE_INACTIVE';end if;
   raise exception 'ACCESS_DENIED';
 end if;
 if a.expires_at<=now() then
   if p_action='issue' then raise exception 'EMPLOYEE_EXPIRED';end if;
   raise exception 'ACCESS_DENIED';
 end if;
 if exists(select from public.wow_account_installations where account_id=target and blocked) then
   if p_action='issue' then raise exception 'EMPLOYEE_DEVICE_BLOCKED';end if;
   raise exception 'ACCESS_DENIED';
 end if;
 if exists(select from wow_worker_access.policies where account_id=target and mode='single')
   then raise exception 'DEVICE_SINGLE_ONLY';end if;
 -- Match the same Auth UUID and confirmed address, returning the canonical
 -- Auth spelling for the exact principal checks performed by the Edge handler.
 select u.email into mail from auth.users u where u.id=a.id and lower(u.email)=lower(a.login_email) and u.deleted_at is null
   and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false);
 if mail is null then
   if p_action='issue' then raise exception 'EMPLOYEE_AUTH_UNAVAILABLE';end if;
   raise exception 'ACCESS_DENIED';
 end if;
$checks$;
 start_at integer; end_at integer;
begin
 if has_function_privilege('anon',signature,'EXECUTE') or has_function_privilege('authenticated',signature,'EXECUTE')
   or not has_function_privilege('service_role',signature,'EXECUTE') then
   raise exception 'TEAM_STATUS_UNEXPECTED_GRANTS';
 end if;
 select replace(prosrc,chr(13),'') into body from pg_proc where oid=signature;
 checks:=replace(checks,chr(13),'');
 if md5(body)='b0db6c9be11ea3d8a03084d62fc8d990' then return;end if;
 -- Refuse to overwrite a different RPC revision or a pre-767 installation.
 if md5(body)<>'438f92e4c4b4efb8b0fc72d01b00d85c' then raise exception 'TEAM_STATUS_UNEXPECTED_DEFINITION';end if;
 src:=replace(pg_get_functiondef(signature),chr(13),'');
 start_at:=strpos(src,E'\n perform wow_apps.require_access(uid,''management'');');
 end_at:=strpos(src,' -- Do not replace a live conventional pairing');
 if start_at=0 or end_at<=start_at then raise exception 'TEAM_STATUS_UNEXPECTED_DEFINITION';end if;
 execute overlay(src placing checks from start_at for end_at-start_at);
end $patch$;

-- Keep remote employee recovery aligned with the local account service.
-- Replace only the status branch inside the existing locked owner transaction.
do $restore$
declare
 signature regprocedure:='public.wow_service(text,jsonb)'::regprocedure;
 body_hash text; src text;
 prior text:=$old$key_text=case when p_action='accounts.restore' then 'active' else p_data->>'status' end;$old$;
 revised text:=$new$key_text=case when p_action='accounts.restore' then 'active' else p_data->>'status' end;
      if target.role in ('manager','sales','carpentry','assembly','warehouse','custom')
        and not exists(select from public.wow_platform_owners where user_id=target_uid and active) then
        if p_action='accounts.restore' then
          if target.status<>'deleted' then raise exception 'INVALID_STATUS';end if;
          key_text='suspended';
        end if;
        if key_text='deleted' or p_action='accounts.restore' then
          -- Stale conventional grants otherwise prevent an immediate team QR
          -- after reactivation. Retain invite throttling and all device policy.
          delete from public.wow_pairing_codes where account_id=target_uid;
          update wow_worker_access.team_invites set expires_at=clock_timestamp(),
            phone_hash=null,claim_id=null,claim_app=null,busy_until=null where account_id=target_uid;
        end if;
      end if;$new$;
begin
 if has_function_privilege('anon',signature,'EXECUTE') or has_function_privilege('authenticated',signature,'EXECUTE')
   or not has_function_privilege('service_role',signature,'EXECUTE') then
   raise exception 'EMPLOYEE_RESTORE_UNEXPECTED_GRANTS';
 end if;
 select md5(replace(prosrc,chr(13),'')) into body_hash from pg_proc where oid=signature;
 if body_hash in ('a09247c40e5dc65d93ce99685e96b4fa','dcc3c573769426959595bfeb57d93787') then return;end if;
 -- Both verified restore variants after employee-purge.sql has installed
 -- its owner-only dispatch. Replaying the release must leave that hook intact.
 if body_hash in ('acd76c97608441418219dbfbc2a87bf6','12e1d4fe3fb5accaef2893d9cd7a6d76') then return;end if;
 src:=pg_get_functiondef(signature);
 revised:=replace(revised,chr(13),'');
 if strpos(src,E'\r\n')>0 then revised:=replace(revised,E'\n',E'\r\n');end if;
 -- The two known release variants differ in their unrelated chat hooks.
 if body_hash not in ('5dd4a3eb224db414f971b0a0bd24fdb9','73ce5fa6e15e33448a9b5893d70007f0')
    or length(src)-length(replace(src,prior,''))<>length(prior) then
   raise exception 'EMPLOYEE_RESTORE_UNEXPECTED_DEFINITION';
 end if;
 execute replace(src,prior,revised);
end $restore$;
commit;
