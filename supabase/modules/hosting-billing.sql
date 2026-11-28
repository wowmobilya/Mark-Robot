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
    'remindDays',cfg.remind_days,'timeZone','Europe/Istanbul','serverDate',today,'daysRemaining',cfg.due_date-today,'checkedAt',checked));
end $$;
revoke all on function public.wow_hosting_billing(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_hosting_billing(uuid,uuid,text,jsonb) to service_role;
commit;
