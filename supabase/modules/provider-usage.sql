-- Billing usage is reported at the provider's billing-cycle and resource scopes.
-- No credentials, plan rates, tenant attribution, or account identifiers are stored.
begin;
create table if not exists wow_limits.provider_usage (
  singleton boolean primary key default true check(singleton),
  period_start date not null,
  period_end date not null check(period_end>period_start),
  verified_at timestamptz not null,
  metrics jsonb not null check(jsonb_typeof(metrics)='array')
);
alter table wow_limits.provider_usage enable row level security;
revoke all on wow_limits.provider_usage from public,anon,authenticated,service_role;

-- Called by a trusted importer after reading the organization's official usage
-- page. Month boundaries refer to the billing cycle, not the UTC calendar month.
create or replace function public.wow_record_provider_usage(p_period_start date,p_period_end date,
 p_verified_at timestamptz,p_metrics jsonb) returns boolean
 language plpgsql security definer set search_path='' as $$
declare item jsonb; k text; expected_unit text; seen text[]:='{}';
begin
 if p_period_start is null or p_period_end is null or p_verified_at is null
   or not isfinite(p_period_start) or not isfinite(p_period_end) or not isfinite(p_verified_at)
   or p_period_end-p_period_start not between 1 and 35
   or (p_verified_at at time zone 'UTC')::date not between p_period_start and p_period_end-1
   or p_verified_at>clock_timestamp()+interval '5 minutes'
   or jsonb_typeof(p_metrics) is distinct from 'array' then raise exception 'INVALID_REQUEST';end if;
 if jsonb_array_length(p_metrics) not between 1 and 20 then raise exception 'INVALID_REQUEST';end if;
 for item in select value from jsonb_array_elements(p_metrics) loop
   k:=item->>'key';
   expected_unit:=case
     when k in ('egress_gb','cached_egress_gb','database_disk_gb','file_storage_gb','log_ingestion_gb','log_query_gb') then 'GB'
     when k in ('mau','sso_mau','third_party_mau') then 'users'
     when k='realtime_peak_connections' then 'connections'
     when k='realtime_messages' then 'messages'
     when k='edge_invocations' then 'requests'
     when k='image_transformations' then 'images'
     when k='compute_hours' then 'hours' end;
   if expected_unit is null or k=any(seen) or jsonb_typeof(item) is distinct from 'object'
     or item->>'unit' is distinct from expected_unit
     or item->>'scope' is distinct from (case when k='database_disk_gb' then 'project' else 'organization' end)
     or jsonb_typeof(item->'used') is distinct from 'number'
     or not (item?'limit') or jsonb_typeof(item->'limit') not in ('number','null')
     or (item->>'used')::numeric not between 0 and 9007199254740991
     or (item->>'limit')::numeric not between 0 and 9007199254740991
     or (item-array['key','unit','scope','used','limit'])<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
   seen:=array_append(seen,k);
 end loop;
 insert into wow_limits.provider_usage(singleton,period_start,period_end,verified_at,metrics)
   values(true,p_period_start,p_period_end,p_verified_at,p_metrics)
   on conflict(singleton) do update set period_start=excluded.period_start,period_end=excluded.period_end,
     verified_at=excluded.verified_at,metrics=excluded.metrics where excluded.verified_at>wow_limits.provider_usage.verified_at;
 return found;
end $$;
revoke all on function public.wow_record_provider_usage(date,date,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.wow_record_provider_usage(date,date,timestamptz,jsonb) to service_role;

create or replace function wow_limits.provider_usage_snapshot() returns jsonb
 language sql stable set search_path='' as $$
 select jsonb_build_object('provider','supabase','source','billing_dashboard','periodStart',s.period_start,
   'periodEnd',s.period_end,'verifiedAt',s.verified_at,
   'stale',now()-s.verified_at>interval '24 hours' or (now() at time zone 'UTC')::date>=s.period_end,
   'metrics',(select jsonb_agg(m.metric||jsonb_build_object('remaining',
     case when jsonb_typeof(m.metric->'limit')='number' then greatest(0,(m.metric->>'limit')::numeric-(m.metric->>'used')::numeric) end)
     order by m.ordinality) from jsonb_array_elements(s.metrics) with ordinality as m(metric,ordinality)))
 from wow_limits.provider_usage s where s.singleton;
$$;
revoke all on function wow_limits.provider_usage_snapshot() from public,anon,authenticated,service_role;
commit;
