-- Explicit, owner-confirmed events only. No triggers, historical scans, payroll
-- writes, scheduled tasks or default grants. A disabled installation is inert.
begin;
create table if not exists wow_rewards.rule_receipts (
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  request_id uuid not null,
  actor_id uuid not null,
  version integer not null check(version>0),
  account_id uuid references public.wow_accounts(id) on delete cascade,
  kind text check(kind in ('late','unexcusedAbsence','verifiedError','quality')),
  day date not null,
  command jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key(workspace_id,request_id),
  check ((kind is null)=(account_id is null))
);
-- A rule revision is immutable. A skipped event also consumes its daily slot:
-- a later change in exemptions, funds or thresholds cannot apply it retroactively.
create unique index if not exists reward_rules_revision
  on wow_rewards.rule_receipts(workspace_id,version desc) where kind is null;
create unique index if not exists reward_rules_event
  on wow_rewards.rule_receipts(workspace_id,account_id,day,kind)
  where kind is not null and result->>'reason'<>'duplicate';
alter table wow_rewards.rule_receipts enable row level security;
revoke all on wow_rewards.rule_receipts from public,anon,authenticated,service_role;

create or replace function public.wow_worker_reward_rules(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=(p_data->>'userId')::uuid;
  sid uuid:=(p_data->>'sessionId')::uuid;
  ctx jsonb; wid uuid; rid uuid; target uuid;
  cfg jsonb; rev integer; enabled_on date; today date;
  command jsonb:=p_data-array['userId','sessionId','requestId','confirmed'];
  prior wow_rewards.rule_receipts;
  result_data jsonb; reason text; delta integer:=0; workday date; event_kind text;
  workers jsonb; memo text; item text; minutes integer;
  points bigint; cycle bigint; reserved integer;
  base_enabled boolean;
begin
  if p_action is null or p_action not in ('rules','saveRules','recordEvent') or jsonb_typeof(p_data) is distinct from 'object'
    then raise exception 'INVALID_REQUEST';end if;
  if p_data ? 'workspaceId' or exists(select from public.wow_platform_owners f where f.user_id=uid and f.active)
    then raise exception 'ACCESS_DENIED';end if;
  -- Same workspace lock order as the legacy awards and claims RPC. A write
  -- serializes the rule revision, daily event and any points ledger append.
  ctx:=public.wow_actor(uid,sid,null,p_action<>'rules',p_action<>'rules');
  if ctx#>>'{account,role}' is distinct from 'owner' or wow_apps.permitted(uid,'@files') is not true
    then raise exception 'ACCESS_DENIED';end if;
  wid:=(ctx->>'workspaceId')::uuid;
  today:=(clock_timestamp() at time zone 'Europe/Istanbul')::date;
  base_enabled:=wow_rewards.active(wid);
  select l.version,l.command-'expectedVersion',l.day into rev,cfg,enabled_on
    from wow_rewards.rule_receipts l where l.workspace_id=wid and l.kind is null order by l.version desc limit 1;
  if not found then
    rev:=0;
    cfg:='{"enabled":false,"lateMinutes":10,"latePoints":0,"absencePoints":0,"errorPoints":0,"qualityPoints":0,"exemptAccountIds":[]}';
  end if;
  if p_action='rules' then
    if p_data-array['userId','sessionId']<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
    select coalesce(jsonb_agg(jsonb_build_object('accountId',a.id,'name',a.name) order by a.name,a.id),'[]'::jsonb)
      into workers from public.wow_accounts a
      where a.workspace_id=wid and a.status='active' and a.deleted_at is null
        and (a.expires_at is null or a.expires_at>now()) and a.role not in ('owner','customer')
        and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active);
    return cfg||jsonb_build_object('version',rev,'today',today,'effectiveFrom',case when (cfg->>'enabled')::boolean then enabled_on end,
      'rewardsEnabled',base_enabled,'accounts',workers);
  end if;
  if p_data->'confirmed' is distinct from 'true'::jsonb then raise exception 'CONFIRMATION_REQUIRED';end if;
  rid:=(p_data->>'requestId')::uuid;
  if rid is null or jsonb_typeof(command->'expectedVersion') is distinct from 'number'
    or command->>'expectedVersion' !~ '^[0-9]{1,10}$' then raise exception 'INVALID_REQUEST';end if;
  select * into prior from wow_rewards.rule_receipts l where l.workspace_id=wid and l.request_id=rid;
  if found then
    if prior.actor_id<>uid or prior.command<>command or (prior.kind is null)<>(p_action='saveRules')
      then raise exception 'CONFLICT';end if;
    return prior.result;
  end if;
  if rev<>(command->>'expectedVersion')::integer or exists(select from wow_rewards.ledger l where l.workspace_id=wid and l.request_id=rid)
    then raise exception 'CONFLICT';end if;
  if p_action='saveRules' then
    if command-array['expectedVersion','enabled','lateMinutes','latePoints','absencePoints','errorPoints','qualityPoints','exemptAccountIds']<>'{}'::jsonb
      or jsonb_typeof(command->'enabled') is distinct from 'boolean'
      or jsonb_typeof(command->'exemptAccountIds') is distinct from 'array' then raise exception 'INVALID_REQUEST';end if;
    foreach item in array array['lateMinutes','latePoints','absencePoints','errorPoints','qualityPoints'] loop
      if jsonb_typeof(command->item) is distinct from 'number' or command->>item !~ '^[0-9]{1,4}$'
        or (case when item='lateMinutes' then (command->>item)::integer not between 1 and 1440
          else (command->>item)::integer>1000 end) then raise exception 'INVALID_REQUEST';end if;
    end loop;
    if (command->>'enabled')::boolean and not base_enabled then raise exception 'REWARDS_DISABLED';end if;
    if jsonb_array_length(command->'exemptAccountIds')>1000 then raise exception 'INVALID_REQUEST';end if;
    -- Count distinct eligible UUIDs to reject duplicates and foreign IDs.
    select coalesce(jsonb_agg(a.id order by a.id),'[]'::jsonb) into workers from public.wow_accounts a
      where a.workspace_id=wid and a.status='active' and a.deleted_at is null
        and (a.expires_at is null or a.expires_at>now()) and a.role not in ('owner','customer')
        and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active)
        and a.id in (select value::uuid from jsonb_array_elements_text(command->'exemptAccountIds'));
    if jsonb_array_length(workers)<>jsonb_array_length(command->'exemptAccountIds') then raise exception 'ACCESS_DENIED';end if;
    rev:=rev+1;workday:=today;
    result_data:=jsonb_build_object('ok',true,'version',rev);
  else
    if not base_enabled or (cfg->>'enabled')::boolean is not true then raise exception 'REWARDS_DISABLED';end if;
    if command-array['expectedVersion','kind','day','accountId','minutes','note','excused']<>'{}'::jsonb
      or jsonb_typeof(command->'excused') is distinct from 'boolean'
      or jsonb_typeof(command->'minutes') is distinct from 'number' or command->>'minutes' !~ '^[0-9]{1,4}$'
      or jsonb_typeof(command->'note') is distinct from 'string' or coalesce(command->>'day','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      then raise exception 'INVALID_REQUEST';end if;
    event_kind:=command->>'kind';target:=(command->>'accountId')::uuid;minutes:=(command->>'minutes')::integer;
    workday:=(command->>'day')::date;
    memo:=btrim(regexp_replace(command->>'note','[[:space:]]+',' ','g'));
    if event_kind is null or event_kind not in ('late','unexcusedAbsence','verifiedError','quality') or target is null
      or length(memo) not between 1 and 240 or workday not between enabled_on and today
      or (case when event_kind='late' then minutes not between 1 and 1440 else minutes<>0 end)
      then raise exception 'INVALID_REQUEST';end if;
    perform 1 from public.wow_accounts a where a.id=target and a.workspace_id=wid and a.status='active'
      and a.deleted_at is null and (a.expires_at is null or a.expires_at>now()) and a.role not in ('owner','customer')
      and not exists(select from public.wow_platform_owners f where f.user_id=a.id and f.active) for share;
    if not found then raise exception 'ACCESS_DENIED';end if;
    delta:=case event_kind when 'late' then -(cfg->>'latePoints')::integer
      when 'unexcusedAbsence' then -(cfg->>'absencePoints')::integer
      when 'verifiedError' then -(cfg->>'errorPoints')::integer else (cfg->>'qualityPoints')::integer end;
    if exists(select from wow_rewards.rule_receipts l where l.workspace_id=wid and l.account_id=target
      and l.day=workday and l.kind=event_kind and l.result->>'reason'<>'duplicate') then reason:='duplicate';
    elsif (command->>'excused')::boolean then reason:='excused';
    elsif exists(select from jsonb_array_elements_text(cfg->'exemptAccountIds') e where e.value::uuid=target) then reason:='exempt';
    elsif delta=0 then reason:='disabled';
    elsif event_kind='late' and minutes<(cfg->>'lateMinutes')::integer then reason:='belowThreshold';
    elsif delta<0 then
      select l.points,wow_rewards.cycle(l) into points,cycle from wow_rewards.ledger l
        where l.workspace_id=wid and l.account_id=target order by l.seq desc limit 1;
      select c.points into reserved from wow_rewards.claims c where c.workspace_id=wid and c.account_id=target
        and c.cancelled_at is null and c.paid_at is null;
      if coalesce(points,0)+delta<0 or coalesce(cycle,0)+delta<coalesce(reserved,0) then reason:='insufficient';end if;
    end if;
    if reason is null then
      perform public.wow_worker_rewards('award',jsonb_build_object('userId',uid,'sessionId',sid,'confirmed',true,
        'requestId',rid,'accountId',target,'delta',delta,'note',memo));
      reason:='applied';
    else delta:=0;
    end if;
    result_data:=jsonb_build_object('ok',true,'delta',delta,'reason',reason);
  end if;
  insert into wow_rewards.rule_receipts(workspace_id,request_id,actor_id,version,account_id,kind,day,command,result)
    values(wid,rid,uid,rev,target,event_kind,workday,command,result_data);
  if reason is distinct from 'duplicate' then
    insert into public.wow_audit(workspace_id,actor_id,target_id,target_type,action)
      values(wid,uid,coalesce(target,wid)::text,'rewards','rewards.'||p_action);
  end if;
  return result_data;
exception when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format
  then raise exception 'INVALID_REQUEST';
end $$;
revoke all on function public.wow_worker_reward_rules(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_worker_reward_rules(text,jsonb) to service_role;
commit;
