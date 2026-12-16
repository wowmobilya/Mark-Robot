-- One invitation for the permitted employee apps. Only digests reach storage.
begin;
create table if not exists wow_worker_access.team_invites(
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 issuer uuid not null, issuer_session uuid not null, issuer_version bigint not null, version bigint not null,
 digest text not null unique check(digest ~ '^[0-9a-f]{64}$'),
 phone_hash text check(phone_hash ~ '^[0-9a-f]{64}$'), expires_at timestamptz not null, apps text[] not null,
 issued_at timestamptz not null default clock_timestamp(), issues integer not null default 1,
 attempts integer not null default 0,
 consumed text[] not null default '{}', claim_id uuid, claim_app text, busy_until timestamptz
);
alter table wow_worker_access.team_invites enable row level security;
revoke all on wow_worker_access.team_invites from public,anon,authenticated,service_role;

-- As with a legacy pairing, returning to manual mode must not revive an old approval.
create or replace function wow_worker_access.cancel_team_invite()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from wow_worker_access.team_invites where account_id=new.account_id;
 return new;
end $$;
revoke all on function wow_worker_access.cancel_team_invite() from public,anon,authenticated,service_role;
drop trigger if exists wow_cancel_team_invite on wow_worker_access.policies;
create trigger wow_cancel_team_invite after insert or update of mode on wow_worker_access.policies
 for each row when (new.mode='single') execute function wow_worker_access.cancel_team_invite();

create or replace function public.wow_team_entry(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid; sid uuid; target uuid; wid uuid; ctx jsonb; a public.wow_accounts;
 g wow_worker_access.team_invites; code text:=p_data->>'digest';
 phone text:=p_data->>'phoneHash'; app text:=p_data->>'app'; device text:=p_data->>'installationHash';
 mail text; allowed text[]; claim uuid; result jsonb; temp_digest text;
begin
 if code is null or code !~ '^[0-9a-f]{64}$' then raise exception 'ACCESS_DENIED';end if;
 if p_action='issue' then
   uid=(p_data->>'userId')::uuid;sid=(p_data->>'sessionId')::uuid;target=(p_data->>'accountId')::uuid;
 elsif p_action in ('claim','open') then
   if phone is null or phone !~ '^[0-9a-f]{64}$' or app is null or app not in ('chat','accounting','showroom')
     then raise exception 'ACCESS_DENIED';end if;
   select * into g from wow_worker_access.team_invites where digest=code;
   if g.account_id is null or g.expires_at<=clock_timestamp() or not (app=any(g.apps)) or app=any(g.consumed)
     or (g.phone_hash is not null and g.phone_hash<>phone) then raise exception 'ACCESS_DENIED';end if;
   uid=g.issuer;sid=g.issuer_session;target=g.account_id;
 else raise exception 'ACCESS_DENIED';end if;

 perform wow_apps.require_access(uid,'management');
 ctx=public.wow_actor(uid,sid,null,false,false);wid=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}' is distinct from 'owner' then raise exception 'ACCESS_DENIED';end if;
 select * into a from public.wow_accounts where id=target and workspace_id=wid for update;
 if a.id is null or a.status<>'active' or a.deleted_at is not null
   or a.role not in ('manager','sales','carpentry','assembly','warehouse','custom')
   or a.expires_at<=now() or exists(select from public.wow_platform_owners where user_id=target and active)
   or exists(select from public.wow_account_installations where account_id=target and blocked)
   then raise exception 'ACCESS_DENIED';end if;
 if exists(select from wow_worker_access.policies where account_id=target and mode='single')
   then raise exception 'DEVICE_SINGLE_ONLY';end if;
 select u.email into mail from auth.users u where u.id=a.id and u.email=a.login_email and u.deleted_at is null
   and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false);
 if mail is null then raise exception 'ACCESS_DENIED';end if;
 -- Do not replace a live conventional pairing or generate Auth credentials that cannot be used.
 if exists(select from public.wow_pairing_codes where account_id=target and expires_at>clock_timestamp())
   then raise exception 'CONFLICT';end if;

 if p_action='issue' then
   select array_agg(k) into allowed from unnest(array['chat','accounting','showroom']) k
     where wow_apps.permitted(target,k) and wow_apps.permitted(uid,k) and wow_apps.role_usable(a,k);
   if allowed is null then raise exception 'APP_ACCESS_DENIED';end if;
   insert into wow_worker_access.team_invites as old(account_id,workspace_id,issuer,issuer_session,issuer_version,version,digest,expires_at,apps)
    values(target,wid,uid,sid,(ctx#>>'{account,sessionVersion}')::bigint,a.session_version,code,clock_timestamp()+interval '2 minutes',allowed)
    on conflict(account_id) do update set issuer=excluded.issuer,issuer_session=excluded.issuer_session,issuer_version=excluded.issuer_version,
      issues=case when old.issued_at<=excluded.issued_at-interval '1 minute' then 1 else old.issues+1 end,
      issued_at=case when old.issued_at<=excluded.issued_at-interval '1 minute' then excluded.issued_at else old.issued_at end,
      attempts=0,
      version=excluded.version,workspace_id=excluded.workspace_id,digest=excluded.digest,
      expires_at=excluded.expires_at,apps=excluded.apps,consumed='{}',phone_hash=null,claim_id=null,claim_app=null,busy_until=null
      where old.issues<12 or old.issued_at<=excluded.issued_at-interval '1 minute';
   if not found then raise exception 'RATE_LIMITED';end if;
   insert into public.wow_audit(workspace_id,actor_id,action,target_id) values(wid,uid,'device.team_invite',target::text);
   return jsonb_build_object('workspaceId',wid,'companyName',(select name from public.wow_workspaces where id=wid),'apps',allowed);
 end if;
 perform wow_apps.require_access(target,app);
 perform wow_apps.require_access(uid,app);
 if not wow_apps.role_usable(a,app) then raise exception 'APP_ACCESS_DENIED';end if;
 select * into g from wow_worker_access.team_invites where digest=code and account_id=target for update;
 if g.account_id is null or g.issuer<>uid or g.issuer_session<>sid or g.workspace_id<>wid or g.version<>a.session_version
   or g.issuer_version is distinct from (ctx#>>'{account,sessionVersion}')::bigint
   or g.expires_at<=clock_timestamp() or not (app=any(g.apps)) or app=any(g.consumed)
   or (g.phone_hash is not null and g.phone_hash<>phone) then raise exception 'ACCESS_DENIED';end if;
 if p_action='claim' then
   if g.busy_until>clock_timestamp() then raise exception 'TEAM_BUSY';end if;
   if g.attempts>=9 then raise exception 'RATE_LIMITED';end if;
   claim=gen_random_uuid();
   update wow_worker_access.team_invites set attempts=attempts+1,phone_hash=phone,claim_id=claim,claim_app=app,busy_until=clock_timestamp()+interval '12 seconds'
     where account_id=target;
   return jsonb_build_object('email',mail,'userId',target,'workspaceId',wid,'claimId',claim,'version',a.session_version);
 end if;
 if g.claim_id is null or g.claim_id is distinct from (p_data->>'claimId')::uuid or g.busy_until<=clock_timestamp()
   or g.claim_app is distinct from app or exists(select from public.wow_sessions where session_id=(p_data->>'sessionId')::uuid)
   or g.phone_hash is distinct from phone or target is distinct from (p_data->>'userId')::uuid
   or device is null or device !~ '^[0-9a-f]{64}$' then raise exception 'ACCESS_DENIED';end if;
 -- Consume a transient approval inside the existing verified pairing transaction.
 -- This keeps subscription caps, worker device policy and revocation checks authoritative.
 temp_digest=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 delete from public.wow_pairing_codes where account_id=target and expires_at<=clock_timestamp();
 if exists(select from public.wow_pairing_codes where account_id=target) then raise exception 'CONFLICT';end if;
 insert into public.wow_pairing_codes(account_id,issuer,issuer_session,version,workspace_id,digest,expires_at,installation)
    values(target,uid,sid,g.version,wid,temp_digest,g.expires_at,device);
 result=public.wow_device_session('session.open',jsonb_build_object('userId',target,'sessionId',p_data->>'sessionId',
   'expectedSessionVersion',g.version,'installationHash',device,'pairingDigest',temp_digest));
 if result#>>'{identity,currentAccount,id}' is distinct from target::text or result->>'workspaceId' is distinct from wid::text
   then raise exception 'ACCESS_DENIED';end if;
 update wow_worker_access.team_invites set consumed=array_append(consumed,app),busy_until=null,claim_id=null,claim_app=null,
   expires_at=case when cardinality(consumed)=0 then clock_timestamp()+interval '10 minutes' else expires_at end
   where account_id=target;
 return result;
end $$;
revoke all on function public.wow_team_entry(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_team_entry(text,jsonb) to service_role;
commit;
