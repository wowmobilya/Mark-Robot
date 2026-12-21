-- Account recovery for company users. Never change the internal Auth login address.
begin;
create schema if not exists wow_recovery;
revoke all on schema wow_recovery from public,anon,authenticated,service_role;
create table if not exists wow_recovery.contacts(
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 email_hash text not null check(email_hash ~ '^[0-9a-f]{64}$'),
 verified_at timestamptz not null default now()
);
create index if not exists wow_verify_contact on wow_recovery.contacts(email_hash,workspace_id);
create table if not exists wow_recovery.proofs(
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 session_id uuid, epoch bigint not null, purpose text not null check(purpose in ('verify','reset','change')),
 email_hash text not null, request_id uuid unique not null,
 proof text not null check(proof ~ '^[0-9a-f]{64}$'),
 attempts smallint not null default 0, expires_at timestamptz not null
);
create table if not exists wow_recovery.limits(
 bucket text primary key, started timestamptz not null, last_sent timestamptz not null, total int not null
);
create index if not exists wow_recovery_cleanup on wow_recovery.limits(started);
create index if not exists wow_proof_cleanup on wow_recovery.proofs(expires_at);
alter table wow_recovery.contacts enable row level security;
alter table wow_recovery.proofs enable row level security;
alter table wow_recovery.limits enable row level security;
revoke all on all tables in schema wow_recovery from public,anon,authenticated,service_role;

-- A transferred, retired or customer-converted login must never keep a former mailbox.
create or replace function wow_recovery.retire_contact() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.username<>old.username or new.workspace_id<>old.workspace_id or new.login_email<>old.login_email
  or new.role='customer' or new.status='deleted' or new.deleted_at is not null then
  delete from wow_recovery.proofs where account_id=old.id;
  delete from wow_recovery.contacts where account_id=old.id;
  delete from wow_recovery.limits where bucket='account:'||old.id;
 end if;
 return new;
end $$;
revoke all on function wow_recovery.retire_contact() from public,anon,authenticated,service_role;
drop trigger if exists wow_retire_recovery on public.wow_accounts;
create trigger wow_retire_recovery after update of username,workspace_id,login_email,role,status,deleted_at
 on public.wow_accounts for each row execute function wow_recovery.retire_contact();

-- Only the Edge service calls this function. An address is identified by a digest.
-- Anonymous recovery uses the existing account name and a matching verified mailbox.
create or replace function public.wow_recovery_step(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid;
 wid uuid=(p_data->>'workspaceId')::uuid; rid uuid=(p_data->>'requestId')::uuid;
 addr text=p_data->>'emailHash'; a public.wow_accounts; r wow_recovery.proofs;
 confirmed_at timestamptz; initial_send timestamptz; ctx jsonb; b text; eligible boolean; enrolled boolean; matches uuid[];
 no_match constant jsonb='{"allowed":false}'::jsonb;
begin
 if p_action in ('status','verify','confirm') then
  ctx=public.wow_actor(uid,sid,null,false,false);
  wid=(ctx->>'workspaceId')::uuid;
 elsif p_action='reset' then
  select array_agg(row_id) into matches from (
   select x.id row_id from wow_recovery.contacts c join public.wow_accounts x
   on c.account_id=x.id and c.workspace_id=x.workspace_id
   where c.email_hash=addr and x.username=p_data->>'username' and (wid is null or x.workspace_id=wid)
   limit 2) rows_found;
  if cardinality(matches) is distinct from 1 then return no_match;end if;
  uid=matches[1];sid=null;
 elsif p_action in ('redeem','change') then
  select account_id into uid from wow_recovery.proofs where request_id=rid and session_id is null;
  sid=null;
 elsif p_action='cancel' then
  delete from wow_recovery.proofs where request_id=rid and proof=p_data->>'proof' and purpose in ('verify','reset');
  return no_match;
 else raise exception 'INVALID_REQUEST';end if;
 if uid is null then return no_match;end if;
 if p_action in ('reset','redeem','change') then
  select workspace_id into wid from public.wow_accounts where id=uid;
  perform 1 from public.wow_workspaces where id=wid and status='active' for update;
  if not found then return no_match;end if;
  select * into a from public.wow_accounts where id=uid and workspace_id=wid for update;
 else
  select * into a from public.wow_accounts where id=uid and workspace_id=wid;
 end if;
 eligible=a.id is not null and a.role<>'customer' and a.status='active' and a.deleted_at is null
  and (a.expires_at is null or a.expires_at>now())
  and not exists(select from public.wow_platform_owners where user_id=uid)
  and exists(select from auth.users where id=uid and email=a.login_email and deleted_at is null and (banned_until is null or banned_until<=now()) and not coalesce(is_anonymous,false))
  and not exists(select from public.wow_password_rotations where account_id=uid and outcome in ('pending','unconfirmed'));
 if eligible is not true then return no_match;end if;
 if p_action<>'status' then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,274));end if;
 select exists(select from wow_recovery.contacts where account_id=uid and workspace_id=wid) into enrolled;
 if p_action='status' then
  return jsonb_build_object('allowed',true,'verified',enrolled,'workspaceId',wid,'username',a.username,'sessionVersion',a.session_version);
 end if;
 if p_action in ('verify','reset') then
  if enrolled<>(p_action='reset') or addr is null or addr!~'^[0-9a-f]{64}$' then return no_match;end if;
  if p_action='reset' then
   select c.verified_at into confirmed_at from wow_recovery.contacts c
    where c.account_id=uid and c.workspace_id=wid and c.email_hash=addr;
   if not found then return no_match;end if;
   -- The account and address reservations for the same message share one timestamp.
   select last_sent into initial_send from wow_recovery.limits
    where bucket='account:'||uid and last_sent<confirmed_at;
  end if;
  -- The first reset after confirmation is a new purpose, not a resend.
  -- Both hourly budgets still apply. A later send on either bucket keeps its cooldown.
  delete from wow_recovery.limits where started<now()-interval '1 day';
  delete from wow_recovery.proofs where expires_at<now();
  -- Roll back both reservations if the second bucket is busy.
  begin
   foreach b in array array['account:'||uid,'address:'||addr] loop
    insert into wow_recovery.limits as l values(b,now(),now(),1)
    on conflict(bucket) do update set
     started=case when l.started<=now()-interval '1 hour' then now() else l.started end,
     total=case when l.started<=now()-interval '1 hour' then 1 else l.total+1 end,last_sent=now()
    where (l.last_sent<=now()-interval '60 seconds' or (p_action='reset' and l.last_sent=initial_send))
      and (l.total<5 or l.started<=now()-interval '1 hour');
    if not found then raise sqlstate 'P7010' using message='RECOVERY_COOLDOWN';end if;
   end loop;
  exception when sqlstate 'P7010' then
   return '{"limited":true}'::jsonb;
  end;
  insert into wow_recovery.proofs values(uid,wid,sid,a.session_version,p_action,addr,rid,p_data->>'proof',0,now()+interval '10 minutes')
   on conflict(account_id) do update set workspace_id=excluded.workspace_id,session_id=sid,epoch=a.session_version,
    purpose=p_action,email_hash=addr,request_id=rid,proof=excluded.proof,attempts=0,expires_at=excluded.expires_at;
  if p_action='reset' then
   return jsonb_build_object('allowed',true,'username',a.username,'loginIp',(
    select split_part(to_jsonb(s)->>'ip','/',1) from auth.sessions s join public.wow_sessions live on live.session_id=s.id and live.account_id=s.user_id
    where s.user_id=uid order by live.started_at desc limit 1));
  end if;
  return '{"allowed":true}'::jsonb;
 end if;
 select * into r from wow_recovery.proofs where account_id=uid and request_id=rid and workspace_id=wid for update;
 if not found or r.session_id is distinct from sid or r.epoch<>a.session_version or r.expires_at<=clock_timestamp()
   or r.attempts>=5 or r.purpose<>(case p_action when 'confirm' then 'verify' when 'redeem' then 'reset' else 'change' end)
   or enrolled<>(p_action<>'confirm') then return no_match;end if;
 if r.proof is distinct from p_data->>'proof' then
  -- Do not raise: the attempt counter must commit on a wrong code.
  update wow_recovery.proofs set attempts=attempts+1 where request_id=rid;
  return no_match;
 end if;
 if p_action='confirm' then
  insert into wow_recovery.contacts(account_id,workspace_id,email_hash) values(uid,wid,r.email_hash);
  delete from wow_recovery.proofs where request_id=rid;
  insert into public.wow_audit(workspace_id,actor_id,target_id,action) values(wid,uid,uid::text,'account.recovery_verified');
  return '{"verified":true}'::jsonb;
 end if;
 if not exists(select from wow_recovery.contacts where account_id=uid and workspace_id=wid and email_hash=r.email_hash) then return no_match;end if;
 if p_action='redeem' then
  update wow_recovery.proofs set proof=p_data->>'ticketHash',purpose='change',expires_at=now()+interval '5 minutes',attempts=0 where request_id=rid;
  return '{"allowed":true}'::jsonb;
 end if;
 delete from wow_recovery.proofs where request_id=rid;
 update public.wow_accounts set session_version=session_version+1,updated_at=now() where id=uid and workspace_id=wid;
 return public.wow_password_rotation_begin(uid,uid);
end $$;
revoke all on function public.wow_recovery_step(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_recovery_step(text,jsonb) to service_role;
commit;
