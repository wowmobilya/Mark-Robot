-- Founder-entered hosting invoice reminder. No payment method or provider credential.
begin;
create table if not exists wow_ops.hosting_billing(
  singleton boolean primary key default true check(singleton),
  revision bigint not null default 0 check(revision>=0),
  due_date date,
  expected_amount numeric(15,3) check(expected_amount>=0),
  currency text check(currency~'^[A-Z]{3}$'),
  remind_days integer not null default 7 check(remind_days between 0 and 365),
  check((expected_amount is null)=(currency is null)),
  check(due_date is not null or expected_amount is null)
);
alter table wow_ops.hosting_billing enable row level security;
revoke all on wow_ops.hosting_billing from public,anon,authenticated;
insert into wow_ops.hosting_billing(singleton) values(true) on conflict do nothing;

-- Populated from verified organization billing observations, independently of founder reminders.
create table if not exists wow_ops.hosting_billing_provider(
  singleton boolean primary key default true check(singleton),
  period_start date not null,
  period_end date not null check(period_end>period_start),
  due_date date not null,
  verified_at timestamptz not null,
  plan text not null,
  subtotal numeric(15,3) not null check(subtotal>=0),
  estimated_tax numeric(15,3) not null check(estimated_tax>=0),
  currency text not null check(currency~'^[A-Z]{3}$'),
  spend_cap_enabled boolean
);
alter table wow_ops.hosting_billing_provider enable row level security;
revoke all on wow_ops.hosting_billing_provider from public,anon,authenticated;

alter table wow_ops.hosting_billing_provider
  add column if not exists previous_amount numeric(16,3),
  add column if not exists previous_verified_at timestamptz;

create or replace function wow_ops.hosting_provider_projection(p_today date)
returns jsonb language sql stable set search_path='' as $$
  with snapshot as (
    select s.*, greatest(0,(extract(year from p_today)::int-extract(year from due_date)::int)*12+
      extract(month from p_today)::int-extract(month from due_date)::int) as months
    from wow_ops.hosting_billing_provider s where singleton
  ), cycle as (
    select snapshot.*,months+case when (due_date+make_interval(months=>months))::date<p_today then 1 else 0 end as n
    from snapshot
  ) select jsonb_build_object(
    'source',case when n=0 then 'supabase-dashboard' else 'monthly-projection' end,
    'periodStart',case when n=0 then period_start else (period_end+make_interval(months=>n-1))::date end,
    'periodEnd',(period_end+make_interval(months=>n))::date,'dueDate',(due_date+make_interval(months=>n))::date,
    'daysRemaining',(due_date+make_interval(months=>n))::date-p_today,
    'verifiedAt',verified_at,'plan',plan,'subtotal',trim_scale(subtotal)::text,'estimatedTax',trim_scale(estimated_tax)::text,
    'amount',trim_scale(subtotal+estimated_tax)::text,'estimatedAmount',true,'currency',currency,'spendCapEnabled',spend_cap_enabled)
    || case when n=0 and previous_amount<subtotal+estimated_tax and previous_verified_at<verified_at
       then jsonb_build_object('previousAmount',trim_scale(previous_amount)::text,'previousVerifiedAt',previous_verified_at)
       else '{}'::jsonb end
  from cycle
$$;
revoke all on function wow_ops.hosting_provider_projection(date) from public,anon,authenticated;

-- Private operator import. Both dashboard tabs must describe the same current cycle.
-- Never let an older run overwrite a newer observation or renew a stale observation.
create or replace function wow_ops.record_provider_observation(
  p_start date,p_end date,p_verified timestamptz,p_bill jsonb,p_metrics jsonb)
returns boolean language plpgsql security invoker set search_path='' as $import$
declare
  prior wow_ops.hosting_billing_provider;
  baseline numeric; baseline_at timestamptz; total numeric;
begin
  if jsonb_typeof(p_bill) is distinct from 'object'
    or (p_bill-array['plan','currency','dueDate','subtotal','estimatedTax','amount','spendCapEnabled'])<>'{}'::jsonb
    or jsonb_typeof(p_bill->'plan') is distinct from 'string' or p_bill->>'plan' !~ '^[A-Za-z][A-Za-z0-9 +.-]{0,39}$'
    or coalesce(p_bill->>'currency','') !~ '^[A-Z]{3}$'
    or jsonb_typeof(p_bill->'spendCapEnabled') is distinct from 'boolean'
    or p_bill->>'dueDate' is distinct from to_char(p_end,'YYYY-MM-DD')
    or p_verified is null or not isfinite(p_verified) or p_verified<clock_timestamp()-interval '1 hour'
    or p_verified>clock_timestamp()+interval '5 minutes'
    or exists(select 1 from unnest(array['subtotal','estimatedTax','amount']) k
         where coalesce(p_bill->>k,'') !~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,3})?$')
    or jsonb_typeof(p_metrics) is distinct from 'array'
    or not (p_metrics @> '[{"key":"egress_gb"},{"key":"file_storage_gb"},{"key":"edge_invocations"},{"key":"mau"},{"key":"realtime_messages"},{"key":"realtime_peak_connections"}]'::jsonb)
    then raise exception 'INVALID_REQUEST'; end if;
  total:=(p_bill->>'amount')::numeric;
  if total<>(p_bill->>'subtotal')::numeric+(p_bill->>'estimatedTax')::numeric then raise exception 'INVALID_REQUEST'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wow-hosting-observation',0));
  select * into prior from wow_ops.hosting_billing_provider where singleton for update;
  if prior.verified_at>=p_verified or prior.period_start>p_start or prior.period_end>p_end then return false; end if;
  if (prior.period_start,prior.period_end,prior.currency)=(p_start,p_end,p_bill->>'currency') then
    if total>prior.subtotal+prior.estimated_tax then
      baseline:=prior.subtotal+prior.estimated_tax; baseline_at:=prior.verified_at;
    elsif total=prior.subtotal+prior.estimated_tax then
      baseline:=prior.previous_amount; baseline_at:=prior.previous_verified_at;
    end if;
  end if;
  if not public.wow_record_provider_usage(p_start,p_end,p_verified,p_metrics) then return false; end if;
  insert into wow_ops.hosting_billing_provider as dest(singleton,period_start,period_end,due_date,verified_at,plan,
    subtotal,estimated_tax,currency,spend_cap_enabled,previous_amount,previous_verified_at)
  values(true,p_start,p_end,p_end,p_verified,p_bill->>'plan',(p_bill->>'subtotal')::numeric,
    (p_bill->>'estimatedTax')::numeric,p_bill->>'currency',(p_bill->>'spendCapEnabled')::boolean,baseline,baseline_at)
  on conflict(singleton) do update set period_start=excluded.period_start,period_end=excluded.period_end,
    due_date=excluded.due_date,verified_at=excluded.verified_at,plan=excluded.plan,subtotal=excluded.subtotal,
    estimated_tax=excluded.estimated_tax,currency=excluded.currency,spend_cap_enabled=excluded.spend_cap_enabled,
    previous_amount=excluded.previous_amount,previous_verified_at=excluded.previous_verified_at
  where dest.verified_at<excluded.verified_at;
  if not found then raise exception 'CONFLICT'; end if;
  return true;
end $import$;
revoke all on function wow_ops.record_provider_observation(date,date,timestamptz,jsonb,jsonb)
  from public,anon,authenticated,service_role;

create or replace function public.wow_hosting_billing(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  cfg wow_ops.hosting_billing; wanted_date date; wanted_amount numeric; wanted_currency text;
  wanted_days integer:=7; version bigint; checked timestamptz; today date;
begin
  perform public.wow_platform_require(p_user,p_session);
  if jsonb_typeof(p_data) is distinct from 'object' or p_action is null or p_action not in ('get','save','clear')
    then raise exception 'INVALID_REQUEST'; end if;
  if p_action='get' then
    if p_data<>'{}'::jsonb then raise exception 'INVALID_REQUEST'; end if;
    select * into strict cfg from wow_ops.hosting_billing where singleton;
  else
    if jsonb_typeof(p_data->'expectedRevision') is distinct from 'number' or p_data->>'expectedRevision' !~ '^[0-9]{1,16}$'
      then raise exception 'INVALID_REQUEST'; end if;
    version=(p_data->>'expectedRevision')::bigint;
    if p_action='clear' then
      if (p_data-'expectedRevision')<>'{}'::jsonb then raise exception 'INVALID_REQUEST'; end if;
    else
      if (p_data-array['expectedRevision','dueDate','amount','currency','remindDays'])<>'{}'::jsonb
        or jsonb_typeof(p_data->'dueDate') is distinct from 'string'
        or p_data->>'dueDate' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        or jsonb_typeof(p_data->'remindDays') is distinct from 'number' or p_data->>'remindDays' !~ '^[0-9]{1,3}$'
        then raise exception 'INVALID_REQUEST'; end if;
      begin wanted_date=(p_data->>'dueDate')::date;
      exception when data_exception then raise exception 'INVALID_REQUEST'; end;
      wanted_days=(p_data->>'remindDays')::integer;
      if wanted_days>365 then raise exception 'INVALID_REQUEST'; end if;
      if p_data->>'amount' is not null or p_data->>'currency' is not null then
        if jsonb_typeof(p_data->'amount') is distinct from 'string' or p_data->>'amount' !~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,3})?$'
          or jsonb_typeof(p_data->'currency') is distinct from 'string' or p_data->>'currency' !~ '^[A-Z]{3}$'
          then raise exception 'INVALID_REQUEST'; end if;
        wanted_amount=(p_data->>'amount')::numeric;wanted_currency=p_data->>'currency';
      end if;
    end if;
    select * into strict cfg from wow_ops.hosting_billing where singleton for update;
    if version>cfg.revision then raise exception 'CONFLICT'; end if;
    if (cfg.due_date,cfg.expected_amount,cfg.currency,cfg.remind_days) is distinct from
       (wanted_date,wanted_amount,wanted_currency,wanted_days) then
      if cfg.revision<>version then raise exception 'CONFLICT'; end if;
      update wow_ops.hosting_billing set due_date=wanted_date,expected_amount=wanted_amount,currency=wanted_currency,
        remind_days=wanted_days,revision=revision+1 where singleton returning * into cfg;
    end if;
  end if;
  checked=clock_timestamp();today=(checked at time zone 'Europe/Istanbul')::date;
  return jsonb_build_object('billing',jsonb_build_object('provider','Supabase','source',case when cfg.due_date is not null then 'manual-invoice' end,
    'revision',cfg.revision,'dueDate',cfg.due_date,'amount',trim_scale(cfg.expected_amount)::text,'currency',cfg.currency,
    'remindDays',cfg.remind_days,'timeZone','Europe/Istanbul','serverDate',today,'daysRemaining',cfg.due_date-today,'checkedAt',checked)
    || coalesce(wow_ops.hosting_provider_projection(today),'{}'::jsonb));
end $$;
revoke all on function public.wow_hosting_billing(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_hosting_billing(uuid,uuid,text,jsonb) to service_role;
commit;
