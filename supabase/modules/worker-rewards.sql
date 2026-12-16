-- Rewards are opt-in. Claims reserve a tier. Only the final payroll transaction
-- may append a paid event. No account privileges change.
begin;
create schema if not exists wow_rewards;
revoke all on schema wow_rewards from public,anon,authenticated,service_role;

create table if not exists wow_rewards.ledger (
  seq bigint generated always as identity primary key,
  id uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  request_id uuid not null, actor_id uuid not null,
  action text not null check(action in ('enable','delegate','award','paid')),
  account_id uuid references public.wow_accounts(id) on delete cascade,
  enabled boolean, delegate_id uuid, expected_delegate_id uuid,
  delta integer not null check(delta between -1000 and 1000),
  note text not null check(length(note)<=240),
  earned_usd bigint not null check(earned_usd>=0 and earned_usd%100=0),
  paid_usd bigint not null check(paid_usd>=0 and paid_usd%100=0),
  promotions bigint not null check(promotions>=0),
  -- End-of-event balances keep the latest-state and notice queries indexed.
  points bigint not null,
  total_earned bigint not null check(total_earned>=earned_usd),
  total_paid bigint not null check(total_paid between paid_usd and total_earned),
  total_promotions bigint not null check(total_promotions>=promotions),
  created_at timestamptz not null default clock_timestamp(),
  unique(workspace_id,request_id),
  check ((action in ('enable','delegate'))=(account_id is null)
     and (action='delegate' or (delegate_id is null and expected_delegate_id is null)) and (action='enable')=(enabled is not null)
     and (action='award')=(delta<>0) and (action='award')=(note<>'')
     and (action='paid')=(paid_usd>0))
);
-- Null cycle_points identifies pre-tier rows. Keep every legacy payment
-- and entitlement intact and exclude the points already converted at $100/10.
alter table wow_rewards.ledger
  add column if not exists cycle_points bigint,
  add column if not exists redeemed_points integer not null default 0 check(redeemed_points in(0,100,150,250)),
  add column if not exists unlocked_usd integer not null default 0 check(unlocked_usd in(0,50,100,200)),
  add column if not exists peak_points bigint;
alter table wow_rewards.ledger drop constraint if exists ledger_earned_usd_check,
  drop constraint if exists ledger_paid_usd_check;
alter table wow_rewards.ledger
  add constraint ledger_earned_usd_check check(earned_usd>=0 and earned_usd%50=0),
  add constraint ledger_paid_usd_check check(paid_usd>=0 and paid_usd%50=0);
create index if not exists worker_rewards_latest on wow_rewards.ledger(workspace_id,account_id,seq desc);
create index if not exists worker_rewards_settings on wow_rewards.ledger(workspace_id,action,seq desc)
  where account_id is null;
alter table wow_rewards.ledger enable row level security;
revoke all on wow_rewards.ledger from public,anon,authenticated,service_role;
revoke all on all sequences in schema wow_rewards from public,anon,authenticated,service_role;

create table if not exists wow_rewards.claims(
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  id uuid not null, account_id uuid not null references public.wow_accounts(id) on delete cascade,
  expected_event uuid not null, points integer not null, amount_usd bigint not null,
  requested_at timestamptz not null default clock_timestamp(),
  salary_entry uuid, paid_at timestamptz, cancelled_at timestamptz, cancel_id uuid,
  primary key(workspace_id,id),unique(workspace_id,cancel_id),unique(workspace_id,salary_entry),
  check((points,amount_usd) in ((100,50),(150,100),(250,200)) or
     (points=0 and amount_usd>0 and amount_usd%100=0)),
  check((paid_at is null)=(salary_entry is null) and (cancelled_at is null)=(cancel_id is null)
     and (paid_at is null or cancelled_at is null))
);
create unique index if not exists wow_one_open_claim on wow_rewards.claims(workspace_id,account_id)
  where paid_at is null and cancelled_at is null;
alter table wow_rewards.claims enable row level security;
revoke all on wow_rewards.claims from public,anon,authenticated,service_role;

create or replace function wow_rewards.tier(p bigint) returns integer language sql immutable set search_path='' as $$
  select case when p>=250 then 200 when p>=150 then 100 when p>=100 then 50 else 0 end
$$;
create or replace function wow_rewards.cycle(e wow_rewards.ledger) returns bigint language sql immutable set search_path='' as $$
  select coalesce(e.cycle_points,e.points-(e.total_earned/100)*10,0)
$$;
create or replace function wow_rewards.active(w uuid) returns boolean language sql stable set search_path='' as $$
  select coalesce((select l.enabled from wow_rewards.ledger l where l.workspace_id=w
    and l.account_id is null and l.action='enable' order by l.seq desc limit 1),false)
$$;
-- Only the payroll service may call this private queue. No notes or balances.
create or replace function wow_rewards.pending(w uuid) returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('claimId',c.id,'accountId',c.account_id,'name',a.name,
    'amountUsd',c.amount_usd,'points',c.points,'requestedAt',c.requested_at) order by c.requested_at,c.id),'[]'::jsonb)
  from wow_rewards.claims c join public.wow_accounts a on a.id=c.account_id and a.workspace_id=c.workspace_id
  where c.workspace_id=w and c.paid_at is null and c.cancelled_at is null and wow_rewards.active(w)
    and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
    and a.role not in ('owner','customer') and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active)
$$;
-- Called only from the authenticated payroll.pay transaction, under the same
-- workspace lock as awards. Retry protection is the payroll command receipt.
create or replace function wow_rewards.settle(w uuid, actor uuid, account_id uuid, claim_id uuid,
  amount_usd bigint, salary_entry uuid) returns void language plpgsql set search_path='' as $$
declare
  c wow_rewards.claims; last_row wow_rewards.ledger; remaining bigint; credit bigint;
begin
  if actor=$3 or $6 is null or not wow_rewards.active(w) then raise exception 'ACCESS_DENIED';end if;
  select * into c from wow_rewards.claims x where x.workspace_id=w and x.account_id=$3 and x.id=$4
    and x.paid_at is null and x.cancelled_at is null for update;
  if not found or c.amount_usd is distinct from $5 or not exists(
    select from public.wow_accounts a where a.workspace_id=w and a.id=$3 and a.role not in ('owner','customer')
      and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
      and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active))
    then raise exception 'CONFLICT';end if;
  select * into last_row from wow_rewards.ledger l where l.workspace_id=w and l.account_id=$3 order by l.seq desc limit 1;
  remaining:=wow_rewards.cycle(last_row)-c.points;
  if last_row.id is null or (c.points>0 and remaining<0)
    or (c.points=0 and c.amount_usd<>last_row.total_earned-last_row.total_paid) then raise exception 'CONFLICT';end if;
  credit:=case when c.points=0 then 0 else c.amount_usd end;
  update wow_rewards.claims set salary_entry=$6,paid_at=clock_timestamp() where workspace_id=w and id=c.id;
  insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,delta,note,
    earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions,cycle_points,redeemed_points,peak_points)
  values(w,gen_random_uuid(),actor,'paid',$3,0,'',credit,c.amount_usd,0,last_row.points,
    last_row.total_earned+credit,last_row.total_paid+c.amount_usd,last_row.total_promotions,remaining,c.points,
    coalesce(last_row.peak_points,greatest(last_row.points,last_row.total_earned/100*10)));
  insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
    values(w,actor,$3::text,'rewards','rewards.paid');
end $$;
revoke all on all functions in schema wow_rewards from public,anon,authenticated,service_role;

create or replace function wow_rewards.event(e wow_rewards.ledger)
returns jsonb language sql stable strict set search_path='' as $$
  select jsonb_build_object('id',e.id,'delta',e.delta,'note',e.note,'points',e.points,
    'earnedUsd',case when e.cycle_points is null then e.earned_usd else e.unlocked_usd end,
    'paidUsd',e.paid_usd,'promotions',e.promotions,'createdAt',e.created_at,
    'cyclePoints',e.cycle_points,'redeemedPoints',e.redeemed_points)
$$;
revoke all on function wow_rewards.event(wow_rewards.ledger) from public,anon,authenticated,service_role;

create or replace function public.wow_worker_rewards(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
  wid uuid; target uuid; rid uuid;
  writing boolean:=p_action in ('enable','delegate','award','claim','withdraw');
  manager boolean; can_award boolean; assistant_id uuid; new_delegate uuid; expected_delegate uuid; ctx jsonb; active boolean; new_setting boolean;
  worker_name text; latest jsonb; entries jsonb;
  prior wow_rewards.ledger; change integer:=0; memo text:='';
  ticket wow_rewards.claims; requested integer; expected uuid; claim_uid uuid;
  cycle bigint:=0; peak bigint:=0; reserved integer:=0; quote integer:=0;
  balance bigint:=0; earned bigint:=0; paid bigint:=0; levels bigint:=0;
  unlocked integer:=0; new_levels bigint:=0;
begin
  -- Reject the old manual path even for an owner or an outdated app.
  if p_action='paid' then raise exception 'ACCESS_DENIED';end if;
  if p_action is null or p_action not in ('board','notice','detail','enable','delegate','award','claim','withdraw')
    then raise exception 'INVALID_REQUEST';end if;
  -- There is no cross-workspace entrance to company rewards, including for
  -- platform administrators. Keep the same lock order for all mutations.
  if p_data ? 'workspaceId' or exists(select from public.wow_platform_owners f where f.user_id=uid and f.active)
    then raise exception 'ACCESS_DENIED';end if;
  ctx:=public.wow_actor(uid,sid,null,writing,writing);
  if ctx#>>'{account,role}'='customer' or not wow_apps.permitted(uid,'@files')
    then raise exception 'ACCESS_DENIED';end if;
  wid:=(ctx->>'workspaceId')::uuid;
  manager:=ctx#>>'{account,role}'='owner';
  active:=wow_rewards.active(wid);
  if p_action='notice' then
    if active and not manager then
      select wow_rewards.event(l) into latest from wow_rewards.ledger l
        where l.workspace_id=wid and l.account_id=uid order by l.seq desc limit 1;
    end if;
    return jsonb_build_object('enabled',active,'canManage',manager,'latest',latest);
  end if;
  select l.delegate_id into assistant_id from wow_rewards.ledger l where l.workspace_id=wid
    and l.account_id is null and l.action='delegate' order by l.seq desc limit 1;
  -- wow_actor verified the caller is still an active member; only this person
  -- can act on the latest delegation and only on another employee's points.
  can_award:=manager or coalesce(assistant_id=uid,false);
  if p_action='board' then
    if active then
      select jsonb_agg(jsonb_build_object('accountId',r.id,'name',r.name,'points',r.points,'rank',r.position)
        order by r.position,r.name,r.id) into entries
      from (
        select a.id,a.name,coalesce(last_event.points,0) as points,
          dense_rank() over(order by coalesce(last_event.points,0) desc) as position
        from public.wow_accounts a left join lateral (
          select l.points from wow_rewards.ledger l where l.workspace_id=wid and l.account_id=a.id
          order by l.seq desc limit 1
        ) last_event on true
        where a.workspace_id=wid and a.status='active' and a.deleted_at is null
          and (a.expires_at is null or a.expires_at>now()) and a.role not in ('owner','customer')
          and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active)
      ) r;
    end if;
    return jsonb_build_object('enabled',active,'canManage',manager,'rows',coalesce(entries,'[]'),
      'selfId',uid,'workspaceId',wid,'canAward',can_award)
      ||case when can_award then jsonb_build_object('delegateId',assistant_id) else '{}'::jsonb end;
  end if;
  if writing then
    if p_action in ('claim','withdraw') then
      -- Employees can still withdraw an outstanding request from their
      -- authorized rewards profile if Chat access has since been removed.
      if manager or p_data ?| array['accountId','amountUsd','salaryEntry']
        or (p_action='claim' and wow_apps.permitted(uid,'chat') is not true)
        then raise exception 'ACCESS_DENIED';end if;
    elsif manager is not true and (p_action<>'award' or can_award is not true) then raise exception 'ACCESS_DENIED';end if;
    if p_data->'confirmed' is distinct from 'true'::jsonb then raise exception 'CONFIRMATION_REQUIRED';end if;
    if coalesce(p_data->>'requestId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then raise exception 'INVALID_REQUEST';end if;
    rid:=(p_data->>'requestId')::uuid;
  end if;
  if p_action='enable' then
    if jsonb_typeof(p_data->'enabled') is distinct from 'boolean' then raise exception 'INVALID_REQUEST';end if;
    new_setting:=(p_data->>'enabled')::boolean;
  elsif p_action='delegate' then
    if not (p_data ?& array['accountId','expectedDelegateId']) then raise exception 'INVALID_REQUEST';end if;
    new_delegate:=(p_data->>'accountId')::uuid;
    expected_delegate:=(p_data->>'expectedDelegateId')::uuid;
  elsif p_action in ('claim','withdraw') then
    target:=uid;
    if p_action='claim' then
      if rid::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then raise exception 'INVALID_REQUEST';end if;
      if jsonb_typeof(p_data->'points') is distinct from 'number' or p_data->>'points' not in ('0','100','150','250')
        or p_data->>'expectedEventId' is null then raise exception 'INVALID_REQUEST';end if;
      requested:=(p_data->>'points')::integer; expected:=(p_data->>'expectedEventId')::uuid;
      select * into ticket from wow_rewards.claims c where c.workspace_id=wid and c.id=rid;
      if found then
        if ticket.account_id<>uid or ticket.expected_event<>expected or ticket.points<>requested then raise exception 'CONFLICT';end if;
        return jsonb_build_object('ok',true);
      end if;
    else
      claim_uid:=(p_data->>'claimId')::uuid;
      select * into ticket from wow_rewards.claims c where c.workspace_id=wid and c.cancel_id=rid;
      if found then
        if ticket.account_id<>uid or ticket.id is distinct from claim_uid then raise exception 'CONFLICT';end if;
        return jsonb_build_object('ok',true);
      end if;
    end if;
  else
    target:=(p_data->>'accountId')::uuid;
    if target is null or (manager is not true and
       ((p_action='detail' and target<>uid) or (p_action='award' and target=uid))) then raise exception 'ACCESS_DENIED';end if;
    if p_action='award' then
      if jsonb_typeof(p_data->'delta') is distinct from 'number' or p_data->>'delta' !~ '^-?[1-9][0-9]{0,3}$'
        or jsonb_typeof(p_data->'note') is distinct from 'string' then raise exception 'INVALID_REQUEST';end if;
      change:=(p_data->>'delta')::integer;
      memo:=btrim(regexp_replace(p_data->>'note','[[:space:]]+',' ','g'));
      if abs(change)>1000 or length(memo) not between 1 and 240 then raise exception 'INVALID_REQUEST';end if;
    end if;
  end if;

  if writing then
    select * into prior from wow_rewards.ledger l where l.workspace_id=wid and l.request_id=rid;
    if found then
      -- A replay of a committed operation never re-enables or re-awards.
      if prior.actor_id<>uid or prior.action<>p_action or prior.account_id is distinct from target
        or prior.delegate_id is distinct from new_delegate or prior.expected_delegate_id is distinct from expected_delegate
        or prior.enabled is distinct from new_setting or prior.delta<>change or prior.note<>memo
        then raise exception 'CONFLICT';end if;
      return jsonb_build_object('ok',true);
    end if;
  end if;
  if p_action<>'enable' then
    if not active then raise exception 'REWARDS_DISABLED';end if;
    if p_action='delegate' and expected_delegate is distinct from assistant_id then raise exception 'CONFLICT';end if;
  end if;
  if coalesce(target,new_delegate) is not null then
    select a.name into worker_name from public.wow_accounts a
      where a.workspace_id=wid and a.id=coalesce(target,new_delegate) and a.role not in ('owner','customer')
        and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
        and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active) for share;
    if not found then raise exception 'ACCESS_DENIED';end if;
  end if;
  if target is not null then
    select * into prior from wow_rewards.ledger l where l.workspace_id=wid and l.account_id=target
      order by l.seq desc limit 1;
    if found then
      balance:=prior.points;earned:=prior.total_earned;paid:=prior.total_paid;levels:=prior.total_promotions;
      cycle:=wow_rewards.cycle(prior);
      peak:=coalesce(prior.peak_points,greatest(balance,earned/100*10));
    end if;
    select * into ticket from wow_rewards.claims c where c.workspace_id=wid and c.account_id=target
      and c.cancelled_at is null and c.paid_at is null;
    reserved:=coalesce(ticket.points,0);
    quote:=wow_rewards.tier(cycle-reserved);
    if p_action in ('claim','withdraw') then
      if p_action='claim' then
        if ticket.id is not null or prior.id is distinct from expected then raise exception 'CONFLICT';end if;
        if (requested=0 and earned<=paid) or (requested>0 and cycle<requested) then raise exception 'INSUFFICIENT_REWARDS';end if;
        insert into wow_rewards.claims(workspace_id,id,account_id,expected_event,points,amount_usd)
          values(wid,rid,uid,expected,requested,case when requested=0 then earned-paid else wow_rewards.tier(requested) end);
      else
        if ticket.id is null or ticket.id is distinct from claim_uid then raise exception 'CONFLICT';end if;
        update wow_rewards.claims set cancelled_at=clock_timestamp(),cancel_id=rid
          where workspace_id=wid and id=claim_uid and paid_at is null and cancelled_at is null;
        if not found then raise exception 'CONFLICT';end if;
      end if;
      insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
        values(wid,uid,uid::text,'rewards','rewards.'||p_action);
      return jsonb_build_object('ok',true);
    end if;
    if p_action='detail' then
      select jsonb_agg(x.event order by x.seq desc) into entries from (
        select l.seq,wow_rewards.event(l) as event from wow_rewards.ledger l
          where l.workspace_id=wid and l.account_id=target order by l.seq desc limit 50
      ) x;
      return jsonb_build_object('accountId',target,'name',worker_name,'points',balance,
        'canRequest',uid=target and wow_apps.permitted(uid,'chat') is true,
        'cyclePoints',cycle,'peakPoints',peak,'lastEventId',prior.id,'rewardUsd',quote,'legacyDueUsd',earned-paid,
        'claim',case when ticket.id is not null then jsonb_build_object('claimId',ticket.id,'points',ticket.points,
          'amountUsd',ticket.amount_usd,'requestedAt',ticket.requested_at) end,
        'earnedUsd',earned+case when ticket.id is null then quote when reserved>0 then ticket.amount_usd else 0 end,
        'paidUsd',paid,'promotions',levels,'history',coalesce(entries,'[]'));
    end if;
    balance:=balance+change;
    cycle:=cycle+change;
    if reserved>0 and cycle<reserved then raise exception 'CONFLICT';end if;
    if wow_rewards.tier(cycle-reserved)>quote then unlocked:=wow_rewards.tier(cycle-reserved);end if;
    new_levels:=greatest(0,balance/1000-levels);
  end if;
  insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,enabled,delegate_id,expected_delegate_id,
    delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions,cycle_points,unlocked_usd,peak_points)
  values(wid,rid,uid,p_action,target,new_setting,new_delegate,expected_delegate,change,memo,0,0,new_levels,
    balance,earned,paid,levels+new_levels,cycle,unlocked,greatest(peak,balance));
  -- The ledger keeps the full attribution. Never mirror private reasons or
  -- financial details into the account activity feed.
  insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
    values(wid,uid,coalesce(target,new_delegate,wid)::text,'rewards','rewards.'||p_action);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.wow_worker_rewards(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_worker_rewards(text,jsonb) to service_role;
commit;
