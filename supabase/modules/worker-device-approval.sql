-- Install after device-pairing, member-apps and session-renewal. No existing
-- account changes its policy or loses an authorized pairing on installation.
begin;
create schema if not exists wow_worker_access;
revoke all on schema wow_worker_access from public,anon,authenticated,service_role;

create table if not exists wow_worker_access.policies (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 mode text not null check(mode in ('manual','single','approval'))
);
create table if not exists wow_worker_access.requests (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.wow_account_installations(account_id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 version bigint not null,
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 device_label text not null,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '10 minutes',
 decision text check(decision in ('approve','reject','cancel')),
 decided_at timestamptz
);
create index if not exists worker_requests_account on wow_worker_access.requests(account_id,created_at);
create index if not exists worker_requests_pending on wow_worker_access.requests(workspace_id,expires_at) where decision is null;
create unique index if not exists worker_requests_device on wow_worker_access.requests(account_id,digest) where decision is null;
create table if not exists wow_worker_access.devices (
 session_id uuid primary key references public.wow_sessions(session_id) on delete cascade,
 account_id uuid not null references public.wow_account_installations(account_id) on delete cascade,
 digest text not null check(digest ~ '^[0-9a-f]{64}$')
);
create index if not exists worker_device_account on wow_worker_access.devices(account_id);
alter table wow_worker_access.policies enable row level security;
alter table wow_worker_access.requests enable row level security;
alter table wow_worker_access.devices enable row level security;
revoke all on all tables in schema wow_worker_access from public,anon,authenticated,service_role;

-- Guard issuance as well as consumption of owner QR codes. The authoritative
-- session check below also catches a policy change between claim and use.
create or replace function wow_worker_access.check_pairing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from wow_worker_access.policies p join public.wow_accounts a
    on a.id=p.account_id and a.workspace_id=p.workspace_id
    where p.account_id=new.account_id and p.mode='single' and a.role not in ('owner','customer')
      and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active))
 then raise exception 'DEVICE_SINGLE_ONLY';end if;
 return new;
end $$;
drop trigger if exists wow_worker_pairing_policy on public.wow_pairing_codes;
create trigger wow_worker_pairing_policy before insert or update on public.wow_pairing_codes
for each row execute function wow_worker_access.check_pairing();

-- Preserve the installed pairing implementation without renaming or replacing
-- the primary device function. A full replay re-installs the original wrapper.
do $install$
declare src text=pg_get_functiondef('public.wow_device_session(text,jsonb)'::regprocedure);
begin
 if strpos(src,'wow_worker_access.paired_session(')=0 then
   if strpos(src,'public.wow_primary_device_session(')=0 or strpos(src,'public.wow_paired_installations')=0
     then raise exception 'DEVICE_PAIRING_REQUIRED';end if;
   execute replace(src,'FUNCTION public.wow_device_session(','FUNCTION wow_worker_access.paired_session(');
 end if;
end $install$;
revoke all on function wow_worker_access.paired_session(text,jsonb),wow_worker_access.check_pairing()
 from public,anon,authenticated,service_role;

create or replace function public.wow_device_session(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 proof text:=p_data->>'installationHash'; a public.wow_accounts; b public.wow_account_installations;
 wid uuid; policy text; result jsonb; label text; pending uuid;
begin
 if p_action is null or p_action not in('session.open','session.snapshot') then raise exception 'ACCESS_DENIED';end if;
 select workspace_id into wid from public.wow_accounts where id=uid;
 perform from public.wow_workspaces where id=wid for share;
 select * into a from public.wow_accounts where id=uid and workspace_id=wid for update;
 if a.id is null then raise exception 'ACCOUNT_UNAVAILABLE';end if;
 if a.role in ('owner','customer') or exists(select from public.wow_platform_owners where user_id=uid and active)
 then return wow_worker_access.paired_session(p_action,p_data);end if;
 select * into b from public.wow_account_installations where account_id=uid;
 if b.blocked then raise exception 'DEVICE_BLOCKED';end if;
 if b.account_id is not null and proof is distinct from b.digest then
   select mode into policy from wow_worker_access.policies where account_id=uid and workspace_id=wid;
   if policy='single' then raise exception 'DEVICE_SINGLE_ONLY';end if;
   if policy='approval' and p_action='session.open' and p_data->'workerPasswordLogin'='true'::jsonb
     and p_data->>'pairingDigest' is null and p_data->>'activationWorkspace' is null
     and not coalesce((p_data->>'founderOnly')::boolean,false)
     and not exists(select from public.wow_paired_installations where account_id=uid and digest=proof) then
     if proof is null or proof !~ '^[0-9a-f]{64}$' then raise exception 'DEVICE_PROOF_REQUIRED';end if;
     if not exists(select from auth.sessions s join auth.users u on u.id=s.user_id
       where s.id=sid and s.user_id=uid and (s.not_after is null or s.not_after>now())
         and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
         and not coalesce(u.is_anonymous,false)) then raise exception 'AUTH_REQUIRED';end if;
     if a.status<>'active' or a.deleted_at is not null or a.expires_at<=now() or
       not exists(select from public.wow_workspaces where id=wid and status='active')
       then raise exception 'ACCOUNT_UNAVAILABLE';end if;
     if (p_data->>'expectedSessionVersion')::bigint<>a.session_version or
       exists(select from public.wow_sessions where session_id=sid) then raise exception 'SESSION_REVOKED';end if;
     perform public.wow_password_session_guard(uid,(p_data->>'expectedSessionVersion')::bigint);
     if not wow_apps.permitted(uid,'@files') then raise exception 'APP_ACCESS_DENIED';end if;
     -- Authenticate externally, but do not create a WOW session or return a
     -- credential. A sentinel commits the request even though Edge refuses login.
     delete from wow_worker_access.requests where account_id=uid and created_at<now()-interval '1 day';
     update wow_worker_access.requests set decision='cancel',decided_at=now() where account_id=uid and decision is null
       and (expires_at<=clock_timestamp() or version<>a.session_version or workspace_id<>wid);
     select id into pending from wow_worker_access.requests where account_id=uid and digest=proof and decision is null;
     if pending is not null then return jsonb_build_object('deviceApprovalPending',true,'requestId',pending);end if;
     if exists(select from wow_worker_access.requests where account_id=uid and digest=proof and version=a.session_version
       and decision='reject' and decided_at>now()-interval '2 minutes') then raise exception 'DEVICE_REQUEST_REJECTED';end if;
     if (select count(*) from wow_worker_access.requests where account_id=uid and decision is null)>=3
       or (select count(*) from wow_worker_access.requests where account_id=uid and created_at>now()-interval '10 minutes')>=6
       then raise exception 'RATE_LIMITED';end if;
     label:=left(btrim(regexp_replace(coalesce(p_data->>'deviceLabel',''),'[^a-zA-Z0-9 ._()/+-]','','g')),60);
     insert into wow_worker_access.requests(account_id,workspace_id,version,digest,device_label)
       values(uid,wid,a.session_version,proof,label) returning id into pending;
     insert into public.wow_audit(workspace_id,actor_id,target_id,action)
       values(wid,uid,uid::text,'device.requested');
     return jsonb_build_object('deviceApprovalPending',true,'requestId',pending);
   end if;
 end if;
 result:=wow_worker_access.paired_session(p_action,p_data);
 if proof is not null and exists(select from public.wow_account_installations where account_id=uid) then
   -- Never reclassify a known secondary session as the primary.
   if exists(select from wow_worker_access.devices where session_id=sid and digest<>proof)
     then raise exception 'DEVICE_ALREADY_BOUND';end if;
   insert into wow_worker_access.devices(session_id,account_id,digest) values(sid,uid,proof)
     on conflict(session_id) do nothing;
   if p_action='session.open' then
     update wow_worker_access.requests set decision='cancel',decided_at=now()
       where account_id=uid and digest=proof and decision is null;
   end if;
 end if;
 return result;
end $$;

create or replace function public.wow_worker_devices(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 target uuid:=(p_data->>'accountId')::uuid; rid uuid:=(p_data->>'requestId')::uuid;
 ctx jsonb; wid uuid; a public.wow_accounts; b public.wow_account_installations;
 r wow_worker_access.requests; sub wow_limits.subscriptions; cap integer;
 current_mode text; chosen text:=p_data->>'mode'; workers jsonb:='[]'; requests jsonb;
 had_pairings boolean;
begin
 if p_action is null or p_action not in ('list','policy','approve','reject') then raise exception 'INVALID_REQUEST';end if;
 ctx:=public.wow_actor(uid,sid,null,p_action<>'list',false);
 wid:=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}' is distinct from 'owner'
   or (p_data ? 'workspaceId' and (p_data->>'workspaceId')::uuid is distinct from wid)
   or not exists(select from public.wow_accounts where id=uid and workspace_id=wid and role='owner' and deleted_at is null)
   then raise exception 'ACCESS_DENIED';end if;

 if p_action in ('approve','reject') then
   select account_id into target from wow_worker_access.requests where id=rid and workspace_id=wid
     and (target is null or account_id=target);
   if not found then raise exception 'ACCESS_DENIED';end if;
 end if;
 if target is not null or p_action<>'list' then
   select * into a from public.wow_accounts u where u.workspace_id=wid and u.id=target
     and u.deleted_at is null and u.role not in ('owner','customer')
     and not exists(select from public.wow_platform_owners f where f.user_id=u.id and f.active) for update;
   if not found then raise exception 'ACCESS_DENIED';end if;
 end if;
 if p_action='list' then
   if p_data->'pendingOnly' is distinct from 'true'::jsonb then
     select coalesce(jsonb_agg(jsonb_build_object('accountId',u.id,'name',u.name,'username',u.username,
       'mode',coalesce(p.mode,'manual'),'primaryBound',i.account_id is not null,
       'pairedCount',(select count(*) from public.wow_paired_installations where account_id=u.id))
       order by u.name,u.id),'[]') into workers
     from public.wow_accounts u
       left join wow_worker_access.policies p on p.account_id=u.id and p.workspace_id=wid
       left join public.wow_account_installations i on i.account_id=u.id
     where u.workspace_id=wid and u.deleted_at is null and u.role not in ('owner','customer')
       and (target is null or u.id=target)
       and not exists(select from public.wow_platform_owners f where f.user_id=u.id and f.active);
   end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'accountId',q.account_id,'name',u.name,'username',u.username,
      'createdAt',q.created_at,'expiresAt',q.expires_at,'deviceLabel',q.device_label)
      order by q.created_at desc,q.id),'[]') into requests
    from wow_worker_access.requests q
      join public.wow_accounts u on u.id=q.account_id and u.workspace_id=wid and u.session_version=q.version
      join wow_worker_access.policies p on p.account_id=u.id and p.workspace_id=wid and p.mode='approval'
      join public.wow_account_installations i on i.account_id=u.id and not i.blocked
    where q.workspace_id=wid and q.decision is null and q.expires_at>clock_timestamp()
      and (target is null or u.id=target) and u.status='active' and u.deleted_at is null
      and (u.expires_at is null or u.expires_at>now()) and u.role not in ('owner','customer')
      and not exists(select from public.wow_platform_owners f where f.user_id=u.id and f.active)
      and wow_apps.permitted(u.id,'@files');
   return jsonb_build_object('workers',workers,'requests',requests);
 end if;

 select * into b from public.wow_account_installations where account_id=target;
 select coalesce((select mode from wow_worker_access.policies where account_id=target and workspace_id=wid),'manual')
   into current_mode;
 if p_action='policy' then
   if chosen is null or chosen not in ('single','approval','manual') then raise exception 'INVALID_REQUEST';end if;
   if current_mode=chosen then return jsonb_build_object('ok',true);end if;
   if p_data ? 'expectedMode' and p_data->>'expectedMode' is distinct from current_mode then raise exception 'CONFLICT';end if;
   insert into wow_worker_access.policies(account_id,workspace_id,mode) values(target,wid,chosen)
     on conflict(account_id) do update set mode=excluded.mode,workspace_id=excluded.workspace_id;
   update wow_worker_access.requests set decision='cancel',decided_at=now() where account_id=target and decision is null;
   if chosen='single' then
     delete from public.wow_pairing_codes where account_id=target;
     delete from public.wow_paired_installations where account_id=target;
     had_pairings:=found;
     -- Preserve verified primary sessions. Where pairings predate tracking,
     -- an unclassified session must sign in once to prove it is the primary.
     update public.wow_sessions s set closed_at=now()
       where s.account_id=target and s.closed_at is null and coalesce(
         (select d.digest is distinct from b.digest from wow_worker_access.devices d
           where d.account_id=target and d.session_id=s.session_id),had_pairings);
     update public.wow_push_subscriptions s set active=false,updated_at=now()
       where s.account_id=target and s.active and coalesce(
         (select d.digest is distinct from b.digest from wow_worker_access.devices d
           where d.account_id=target and d.session_id=s.session_id),had_pairings);
   end if;
   insert into public.wow_audit(workspace_id,actor_id,target_id,action)
     values(wid,uid,target::text,'device.policy.'||chosen);
   return jsonb_build_object('ok',true);
 end if;

 select * into r from wow_worker_access.requests where id=rid and account_id=target and workspace_id=wid for update;
 if not found then raise exception 'CONFLICT';end if;
 -- A retry of the same already committed decision has no side effects.
 if r.decision=p_action then return jsonb_build_object('ok',true);end if;
 if r.decision is not null or r.expires_at<=clock_timestamp() or r.version<>a.session_version or current_mode<>'approval'
    or a.status<>'active' or a.expires_at<=now() or b.account_id is null or b.blocked or b.digest=r.digest
 then raise exception 'CONFLICT';end if;
 if p_action='approve' then
   perform public.wow_password_session_guard(target,r.version);
   if not wow_apps.permitted(target,'@files') then raise exception 'APP_ACCESS_DENIED';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-phone:'||wid::text,0));
   if r.expires_at<=clock_timestamp() then raise exception 'CONFLICT';end if;
   insert into public.wow_paired_installations(account_id,digest) values(target,r.digest);
   select * into sub from wow_limits.subscriptions where workspace_id=wid;
   if sub.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
   select device_limit into cap from wow_limits.plans where id=sub.plan_id;
   if cap is not null and wow_limits.devices_used(wid)>cap+coalesce(sub.extra_devices,0)
     then raise exception 'DEVICE_LIMIT_REACHED';end if;
 end if;
 update wow_worker_access.requests set decision=p_action,decided_at=now() where id=rid;
 insert into public.wow_audit(workspace_id,actor_id,target_id,action)
   values(wid,uid,target::text,case when p_action='approve' then 'device.approved' else 'device.rejected' end);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.wow_worker_devices(text,jsonb),public.wow_device_session(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_worker_devices(text,jsonb),public.wow_device_session(text,jsonb) to service_role;
commit;
