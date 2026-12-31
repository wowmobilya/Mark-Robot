-- New TRY claims are opt-in per company and per client. No retroactive conversion.
-- Run after worker-rewards, finance and worker-reward-rules.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '25s';
create table if not exists wow_rewards.try_enabled(
 workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade
);
-- Opt in per workspace only after its payroll clients understand both currencies.
-- No automatic conversion. Omitted currency stays compatible unless explicitly guarded.
alter table wow_rewards.try_enabled add column if not exists require_claim_currency boolean not null default false;
-- Explicitly opt in to new TRY claims only. Keep historic USD tickets payable in USD.
alter table wow_rewards.try_enabled add column if not exists try_only boolean not null default false;
alter table wow_rewards.try_enabled enable row level security;
revoke all on table wow_rewards.try_enabled from public,anon,authenticated,service_role;

alter table wow_rewards.claims add column if not exists amount_try bigint not null default 0;
alter table wow_rewards.ledger
 add column if not exists paid_try bigint not null default 0,
 add column if not exists unlocked_try bigint not null default 0,
 add column if not exists claim_ref uuid;
-- Keep all original guards on point values, amounts and action types.
do $constraints$
begin
 if not exists(select from pg_constraint where conrelid='wow_rewards.claims'::regclass and conname='claim_money_v2') then
  alter table wow_rewards.claims drop constraint claims_check,
   add constraint claim_money_v2 check (
    (amount_try=0 and ((points,amount_usd) in ((100,50),(150,100),(250,200)) or
       (points=0 and amount_usd>0 and amount_usd%100=0)))
    or (amount_usd=0 and (points,amount_try) in ((100,2000),(150,5000),(250,10000))));
 end if;
 if not exists(select from pg_constraint where conrelid='wow_rewards.ledger'::regclass and conname='ledger_money_v2') then
  alter table wow_rewards.ledger drop constraint ledger_check3,
   add constraint ledger_money_v2 check(
     (action in ('enable','delegate'))=(account_id is null)
     and (action='delegate' or (delegate_id is null and expected_delegate_id is null))
     and (action='enable')=(enabled is not null)
     and (action='award')=(delta<>0) and (action='award')=(note<>'')
     and (action='paid')=(paid_usd>0 or paid_try>0)
     and (claim_ref is null or action='paid')
     and (paid_try=0 or (paid_usd=0 and claim_ref is not null and
       (redeemed_points,paid_try) in ((100,2000),(150,5000),(250,10000))))
     and (unlocked_try=0 or (action='award' and unlocked_usd=0 and unlocked_try in (2000,5000,10000)))),
   add constraint ledger_paid_claim_fk foreign key(workspace_id,claim_ref)
     references wow_rewards.claims(workspace_id,id) deferrable initially deferred;
 end if;
end $constraints$;
create unique index if not exists ledger_one_payment_per_claim on wow_rewards.ledger(workspace_id,claim_ref) where claim_ref is not null;
create index if not exists ledger_paid_try_totals on wow_rewards.ledger(workspace_id,account_id) include(paid_try) where paid_try>0;

create or replace function wow_rewards.tier_try(p bigint) returns integer language sql immutable set search_path='' as $$
 select case when p>=250 then 10000 when p>=150 then 5000 when p>=100 then 2000 else 0 end
$$;
create or replace function wow_rewards.claim_money(c wow_rewards.claims) returns jsonb language sql stable strict set search_path='' as $$
 select case when c.amount_try>0 then jsonb_build_object('currency','TRY','amountTry',c.amount_try)
                                    else jsonb_build_object('currency','USD','amountUsd',c.amount_usd) end
$$;
create or replace function wow_rewards.pending(w uuid) returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('claimId',c.id,'accountId',c.account_id,'name',a.name,
    'points',c.points,'requestedAt',c.requested_at)||wow_rewards.claim_money(c) order by c.requested_at,c.id),'[]'::jsonb)
  from wow_rewards.claims c join public.wow_accounts a on a.id=c.account_id and a.workspace_id=c.workspace_id
  where c.workspace_id=w and c.paid_at is null and c.cancelled_at is null and wow_rewards.active(w)
    and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
    and a.role not in ('owner','customer') and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active)
$$;

-- Match currency and value under the same row lock as the salary transaction.
create or replace function wow_rewards.settle(w uuid, actor uuid, account_id uuid, claim_id uuid,
  amount_usd bigint, salary_entry uuid, amount_try bigint) returns void language plpgsql set search_path='' as $$
declare
  c wow_rewards.claims; last_row wow_rewards.ledger; remaining bigint; credit bigint;
begin
  if actor=$3 or $6 is null or not wow_rewards.active(w) then raise exception 'ACCESS_DENIED';end if;
  select * into c from wow_rewards.claims x where x.workspace_id=w and x.account_id=$3 and x.id=$4
    and x.paid_at is null and x.cancelled_at is null for update;
  if not found or c.amount_usd is distinct from $5 or c.amount_try is distinct from $7 or not exists(
    select from public.wow_accounts a where a.workspace_id=w and a.id=$3 and a.role not in ('owner','customer')
      and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
      and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active))
    then raise exception 'CONFLICT';end if;
  -- A scalar account parameter avoids a backward global sequence scan for
  -- workers with a large share of old events. Keep the workspace predicate.
  select * into last_row from wow_rewards.ledger l where l.workspace_id=w and l.account_id=(select $3) order by l.seq desc limit 1;
  remaining:=wow_rewards.cycle(last_row)-c.points;
  if last_row.id is null or (c.points>0 and remaining<0)
    or (c.points=0 and c.amount_usd<>last_row.total_earned-last_row.total_paid) then raise exception 'CONFLICT';end if;
  credit:=case when c.points=0 then 0 else c.amount_usd end;
  update wow_rewards.claims set salary_entry=$6,paid_at=clock_timestamp() where workspace_id=w and id=c.id;
  insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,delta,note,
    earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions,cycle_points,redeemed_points,peak_points,paid_try,claim_ref)
  values(w,gen_random_uuid(),actor,'paid',$3,0,'',credit,c.amount_usd,0,last_row.points,
    last_row.total_earned+credit,last_row.total_paid+c.amount_usd,last_row.total_promotions,remaining,c.points,
    coalesce(last_row.peak_points,greatest(last_row.points,last_row.total_earned/100*10)),c.amount_try,c.id);
  insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
    values(w,actor,$3::text,'rewards','rewards.paid');
end $$;
-- Keep old internal callers constrained to dollars. Never bypass the claim check.
create or replace function wow_rewards.settle(w uuid, actor uuid, account_id uuid, claim_id uuid,
 amount_usd bigint, salary_entry uuid) returns void language sql set search_path='' as $$
 select wow_rewards.settle($1,$2,$3,$4,$5,$6,0::bigint)
$$;

create or replace function wow_rewards.event(e wow_rewards.ledger)
returns jsonb language sql stable strict set search_path='' as $$
 select jsonb_build_object('id',e.id,'delta',e.delta,'note',e.note,'points',e.points,
   'promotions',e.promotions,'createdAt',e.created_at,'cyclePoints',e.cycle_points,'redeemedPoints',e.redeemed_points)
 ||case when e.unlocked_try>0 then jsonb_build_object('earnedTry',e.unlocked_try)
        else jsonb_build_object('earnedUsd',case when e.cycle_points is null then e.earned_usd else e.unlocked_usd end) end
 ||case when e.paid_try>0 then jsonb_build_object('paidTry',e.paid_try,'currency','TRY')
        when e.paid_usd>0 then jsonb_build_object('paidUsd',e.paid_usd,'currency','USD')
        else jsonb_build_object('paidUsd',0) end
 ||case when e.claim_ref is not null then jsonb_build_object('claimId',e.claim_ref) else '{}'::jsonb end
$$;
revoke all on function wow_rewards.tier_try(bigint),wow_rewards.claim_money(wow_rewards.claims),
 wow_rewards.pending(uuid),wow_rewards.event(wow_rewards.ledger),
 wow_rewards.settle(uuid,uuid,uuid,uuid,bigint,uuid,bigint),
 wow_rewards.settle(uuid,uuid,uuid,uuid,bigint,uuid)
 from public,anon,authenticated,service_role;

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
  try_on boolean; require_currency boolean; only_try boolean; want_try boolean:=false; total_try bigint:=0; quote_try bigint:=0;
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
  select cfg.require_claim_currency,cfg.try_only into require_currency,only_try
    from wow_rewards.try_enabled cfg where cfg.workspace_id=wid;
  try_on:=found;
  if p_data ? 'currency' then
    if p_action<>'claim' or jsonb_typeof(p_data->'currency') is distinct from 'string'
       or p_data->>'currency' not in ('USD','TRY') then raise exception 'INVALID_REQUEST';end if;
    want_try:=(p_data->>'currency'='TRY');
  end if;
  -- Keep account lookups for LIMIT 1/50 as scalar subqueries (InitPlan).
  -- With skewed histories PostgreSQL can otherwise scan tens of thousands
  -- of unrelated rows via ledger_pkey instead of worker_rewards_latest.
  if p_action='notice' then
    if active and not manager then
      select wow_rewards.event(l) into latest from wow_rewards.ledger l
        where l.workspace_id=wid and l.account_id=(select uid) order by l.seq desc limit 1;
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
      if manager or p_data ?| array['accountId','amountUsd','amountTry','salaryEntry','paidTry','paidUsd']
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
        if ticket.account_id<>uid or ticket.expected_event<>expected or ticket.points<>requested or (ticket.amount_try>0)<>want_try then raise exception 'CONFLICT';end if;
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
    -- The matching claim, withdrawal and ledger replays already returned.
    -- wow_actor holds the company write lock. Check both indexed ticket keys
    -- before allowing a different operation to consume an existing request ID.
    if exists(select from wow_rewards.claims c where c.workspace_id=wid and c.id=rid)
       or exists(select from wow_rewards.claims c where c.workspace_id=wid and c.cancel_id=rid)
      then raise exception 'CONFLICT';end if;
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
    select * into prior from wow_rewards.ledger l where l.workspace_id=wid and l.account_id=(select target)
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
        -- Replays are handled above. In TRY-only workspaces even an explicit USD
        -- request and a new legacy dollar redemption must fail before reservation.
        -- Never convert accumulated entitlements or an existing ticket.
        if only_try and not want_try then raise exception 'INVALID_REWARD_CURRENCY';end if;
        if require_currency and requested>0 and not (p_data ? 'currency') then
          raise exception 'INVALID_REWARD_CURRENCY';
        end if;
        if want_try and (not try_on or requested=0) then raise exception 'INVALID_REWARD_CURRENCY';end if;
        if ticket.id is not null or prior.id is distinct from expected then raise exception 'CONFLICT';end if;
        if (requested=0 and earned<=paid) or (requested>0 and cycle<requested) then raise exception 'INSUFFICIENT_REWARDS';end if;
        insert into wow_rewards.claims(workspace_id,id,account_id,expected_event,points,amount_usd,amount_try)
          values(wid,rid,uid,expected,requested,
            case when want_try then 0 when requested=0 then earned-paid else wow_rewards.tier(requested) end,
            case when want_try then wow_rewards.tier_try(requested) else 0 end);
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
      select coalesce(sum(l.paid_try),0) into total_try from wow_rewards.ledger l
        where l.workspace_id=wid and l.account_id=target and l.paid_try>0;
      if try_on then quote_try:=wow_rewards.tier_try(cycle-reserved);quote:=0;end if;
      select jsonb_agg(x.event order by x.seq desc) into entries from (
        select l.seq,wow_rewards.event(l) as event from wow_rewards.ledger l
          where l.workspace_id=wid and l.account_id=(select target) order by l.seq desc limit 50
      ) x;
      return jsonb_build_object('accountId',target,'name',worker_name,'points',balance,
        'canRequest',uid=target and wow_apps.permitted(uid,'chat') is true,
        'cyclePoints',cycle,'peakPoints',peak,'lastEventId',prior.id,'rewardUsd',quote,'legacyDueUsd',case when only_try then 0 else earned-paid end,
        'claim',case when ticket.id is not null then jsonb_build_object('claimId',ticket.id,'points',ticket.points,
          'requestedAt',ticket.requested_at)||wow_rewards.claim_money(ticket) end,
        'earnedUsd',earned+case when ticket.id is null then quote when reserved>0 then ticket.amount_usd else 0 end,
        'paidUsd',paid,'paidTry',total_try,'promotions',levels,'history',coalesce(entries,'[]'),
        'earnedTry',total_try+case when ticket.id is null then quote_try else ticket.amount_try end)
      ||case when only_try then jsonb_build_object('rewardTryOnly',true,'preservedLegacyUsd',earned-paid) else '{}'::jsonb end
      ||case when try_on then jsonb_build_object('rewardCurrencies',jsonb_build_array('TRY'),'rewardTry',quote_try)
             else '{}'::jsonb end;
    end if;
    balance:=balance+change;
    cycle:=cycle+change;
    if reserved>0 and cycle<reserved then raise exception 'CONFLICT';end if;
    if wow_rewards.tier(cycle-reserved)>quote then unlocked:=wow_rewards.tier(cycle-reserved);end if;
    new_levels:=greatest(0,balance/1000-levels);
  end if;
  insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,enabled,delegate_id,expected_delegate_id,
    delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions,cycle_points,unlocked_usd,peak_points,unlocked_try)
  values(wid,rid,uid,p_action,target,new_setting,new_delegate,expected_delegate,change,memo,0,0,new_levels,
    balance,earned,paid,levels+new_levels,cycle,case when try_on then 0 else unlocked end,greatest(peak,balance),
    case when try_on and unlocked>0 then wow_rewards.tier_try(cycle-reserved) else 0 end);
  -- The ledger keeps the full attribution. Never mirror private reasons or
  -- financial details into the account activity feed.
  insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
    values(wid,uid,coalesce(target,new_delegate,wid)::text,'rewards','rewards.'||p_action);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.wow_worker_rewards(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_worker_rewards(text,jsonb) to service_role;
create or replace function wow_fin.reward_locked(w uuid,k text,info jsonb) returns boolean language sql stable set search_path='' as $$
 select case when k='reward' then true when k='salary' then exists(
  select from wow_fin.slips sl where sl.workspace=w and sl.employee=(info->>'employee')::uuid
  and sl.period=((info->>'period')||'-01')::date and sl.active and sl.details ?| array['rewardUsd','rewardTry'])
 else false end
$$;
create or replace function wow_fin.reward_requests(w uuid) returns jsonb language plpgsql stable set search_path='' as $$
begin
 if to_regprocedure('wow_rewards.pending(uuid)') is null then return '[]'::jsonb;end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('claimId',q.item->'claimId','accountId',q.item->'accountId',
  'name',q.item->'name','points',q.item->'points','requestedAt',q.item->'requestedAt',
  'employee',r.id,'currency',q.item->'currency')||case when q.item->>'currency'='TRY'
   then jsonb_build_object('amountTry',q.item->'amountTry') else jsonb_build_object('amountUsd',q.item->'amountUsd') end order by q.ord),'[]'::jsonb)
  from jsonb_array_elements(wow_rewards.pending(w)) with ordinality q(item,ord)
  left join wow_fin.resources r on r.workspace=w and r.kind='employee' and r.profile->>'rewardAccountId'=q.item->>'accountId');
end $$;

-- Keep unrelated finance extensions installed after the original payroll module.
do $payroll$
declare
 def text:=replace(pg_get_functiondef('public.wow_finance_service(text,jsonb)'::regprocedure),chr(13),'');
 old_part text; new_part text;
begin
 for old_part,new_part in values
  ($old$reward_account uuid;reward_usd bigint;$old$, $new$reward_account uuid;reward_usd bigint;reward_try bigint;reward_field text;$new$),
  ($old$reward_usd=null;
   if row ? 'rewardClaimId' or row ? 'rewardUsd' then
    if jsonb_typeof(row->'rewardClaimId') is distinct from 'string' or jsonb_typeof(row->'rewardUsd') is distinct from 'number'
       or row->>'rewardUsd' !~ '^[1-9][0-9]{0,11}$'$old$, $new$reward_usd=null;reward_try=null;
   if row ?| array['rewardClaimId','rewardUsd','rewardTry'] then
    reward_field=case when row ? 'rewardTry' then 'rewardTry' else 'rewardUsd' end;
    if (row ? 'rewardTry')=(row ? 'rewardUsd') or jsonb_typeof(row->'rewardClaimId') is distinct from 'string'
       or jsonb_typeof(row->reward_field) is distinct from 'number'
       or (reward_field='rewardTry' and row->>reward_field not in ('2000','5000','10000'))
       or row->>reward_field !~ '^[1-9][0-9]{0,11}$'$new$),
  ($old$or sal ? 'rewardUsd' then$old$, $new$or sal ?| array['rewardUsd','rewardTry'] then$new$),
  ($old$wow_rewards.settle(uuid,uuid,uuid,uuid,bigint,uuid)$old$, $new$wow_rewards.settle(uuid,uuid,uuid,uuid,bigint,uuid,bigint)$new$),
  ($old$reward_usd=(row->>'rewardUsd')::bigint;$old$, $new$reward_usd=coalesce((row->>'rewardUsd')::bigint,0);reward_try=coalesce((row->>'rewardTry')::bigint,0);$new$),
  ($old$::uuid,reward_usd,entry);$old$, $new$::uuid,reward_usd,entry,reward_try);$new$),
  ($old$'box','main:USD','amount',-reward_usd$old$, $new$'box',case when reward_try>0 then 'main:TRY' else 'main:USD' end,'amount',-(reward_usd+reward_try)$new$),
  ($old$jsonb_build_object('rewardUsd',reward_usd)$old$, $new$jsonb_build_object(reward_field,reward_usd+reward_try)$new$)
 loop
  old_part:=replace(old_part,chr(13),'');new_part:=replace(new_part,chr(13),'');
  if (length(def)-length(replace(def,new_part,'')))/length(new_part)=1 then continue;end if;
  if (length(def)-length(replace(def,old_part,'')))/length(old_part)<>1 then
   raise exception 'Unexpected finance service definition for reward payments';
  end if;
  def:=replace(def,old_part,new_part);
 end loop;
 execute def;
end $payroll$;
commit;
