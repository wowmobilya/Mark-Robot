-- Rewards are opt-in. All state is derived from append-only entries, including
-- enable/disable decisions. No money moves and no account roles are changed.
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
create index if not exists worker_rewards_latest on wow_rewards.ledger(workspace_id,account_id,seq desc);
create index if not exists worker_rewards_settings on wow_rewards.ledger(workspace_id,action,seq desc)
  where account_id is null;
alter table wow_rewards.ledger enable row level security;
revoke all on wow_rewards.ledger from public,anon,authenticated,service_role;
revoke all on all sequences in schema wow_rewards from public,anon,authenticated,service_role;

create or replace function wow_rewards.event(e wow_rewards.ledger)
returns jsonb language sql stable strict set search_path='' as $$
  select jsonb_build_object('id',e.id,'delta',e.delta,'note',e.note,'points',e.points,
    'earnedUsd',e.earned_usd,'paidUsd',e.paid_usd,'promotions',e.promotions,'createdAt',e.created_at)
$$;
revoke all on function wow_rewards.event(wow_rewards.ledger) from public,anon,authenticated,service_role;

create or replace function public.wow_worker_rewards(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
  wid uuid; target uuid; rid uuid;
  writing boolean:=p_action in ('enable','delegate','award','paid');
  manager boolean; can_award boolean; assistant_id uuid; new_delegate uuid; expected_delegate uuid; ctx jsonb; active boolean; new_setting boolean;
  worker_name text; latest jsonb; entries jsonb;
  prior wow_rewards.ledger; change integer:=0; memo text:=''; payment bigint:=0;
  balance bigint:=0; earned bigint:=0; paid bigint:=0; levels bigint:=0;
  new_usd bigint:=0; new_levels bigint:=0;
begin
  if p_action is null or p_action not in ('board','notice','detail','enable','delegate','award','paid')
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
  select coalesce((select l.enabled from wow_rewards.ledger l where l.workspace_id=wid
    and l.account_id is null and l.action='enable' order by l.seq desc limit 1),false) into active;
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
    if manager is not true and (p_action<>'award' or can_award is not true) then raise exception 'ACCESS_DENIED';end if;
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
    elsif p_action='paid' then
      if jsonb_typeof(p_data->'amountUsd') is distinct from 'number' or p_data->>'amountUsd' !~ '^[1-9][0-9]{0,13}00$'
        then raise exception 'INVALID_REQUEST';end if;
      payment:=(p_data->>'amountUsd')::bigint;
    end if;
  end if;

  if writing then
    select * into prior from wow_rewards.ledger l where l.workspace_id=wid and l.request_id=rid;
    if found then
      -- A replay of a committed operation never re-enables or re-awards.
      if prior.actor_id<>uid or prior.action<>p_action or prior.account_id is distinct from target
        or prior.delegate_id is distinct from new_delegate or prior.expected_delegate_id is distinct from expected_delegate
        or prior.enabled is distinct from new_setting or prior.delta<>change or prior.note<>memo or prior.paid_usd<>payment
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
    end if;
    if p_action='detail' then
      select jsonb_agg(x.event order by x.seq desc) into entries from (
        select l.seq,wow_rewards.event(l) as event from wow_rewards.ledger l
          where l.workspace_id=wid and l.account_id=target order by l.seq desc limit 50
      ) x;
      return jsonb_build_object('accountId',target,'name',worker_name,'points',balance,'earnedUsd',earned,
        'paidUsd',paid,'promotions',levels,'history',coalesce(entries,'[]'));
    end if;
    if payment>earned-paid then raise exception 'INSUFFICIENT_REWARDS';end if;
    balance:=balance+change;
    -- The cumulative awards are high-water marks. Negative adjustments lower
    -- ranking but neither claw back earned amounts nor pay twice on a recross.
    new_usd:=greatest(0,(balance/10)*100-earned);
    new_levels:=greatest(0,balance/1000-levels);
  end if;
  insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,enabled,delegate_id,expected_delegate_id,
    delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions)
  values(wid,rid,uid,p_action,target,new_setting,new_delegate,expected_delegate,change,memo,new_usd,payment,new_levels,
    balance,earned+new_usd,paid+payment,levels+new_levels);
  -- The ledger keeps the full attribution. Never mirror private reasons or
  -- financial details into the account activity feed.
  insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
    values(wid,uid,coalesce(target,new_delegate,wid)::text,'rewards','rewards.'||p_action);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.wow_worker_rewards(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_worker_rewards(text,jsonb) to service_role;
commit;
