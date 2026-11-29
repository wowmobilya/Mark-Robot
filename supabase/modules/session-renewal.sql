-- Release 282: remembered devices renew a bounded authorization window only
-- after Edge has exchanged a provider refresh credential and verified its user.
-- This is deliberately separate from ordinary bearer-authenticated snapshots.
begin;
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
commit;
