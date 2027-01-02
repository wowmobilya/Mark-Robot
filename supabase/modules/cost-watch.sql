-- Admin only. No workspace/member grants or payment instruments. This file is
-- applied after hosting-billing, provider-usage, platform-companies and Tilawa.
create schema if not exists mark_cost;
revoke all on schema mark_cost from public,anon,authenticated,service_role;
create table if not exists mark_cost.invoices(
 provider text not null check(provider in ('supabase','cloudflare','resend','openai','github','gemini')),
 reference bytea not null, issued_on date not null, due_on date, amount numeric(18,6) not null check(amount>=0),
 currency text not null check(currency ~ '^[A-Z]{3}$'), state text not null check(state in ('paid','issued','open','void','failed')),
 observed_at timestamptz not null, source text not null check(source in ('api','dashboard','invoice')),
 primary key(provider,reference)
);
create table if not exists mark_cost.worker(
 singleton boolean primary key default true check(singleton),
 mailbox text, recipient bytea, nonce_hash bytea, wake_at timestamptz, claimed_at timestamptz, run_at timestamptz,
 cf_state text, cf_at timestamptz, turn_at timestamptz, turn_bytes bigint,
 resend_state text, resend_at timestamptz, quota jsonb,
 mail text not null default 'unavailable', last_sent timestamptz,
 batch uuid, reserved_at timestamptz, attempts int not null default 0
);
alter table mark_cost.worker add column if not exists mailbox text;
alter table mark_cost.worker add column if not exists turn_check jsonb;
alter table mark_cost.worker add column if not exists turn_verified_at timestamptz;
alter table mark_cost.worker add column if not exists realtime_spend jsonb;
alter table mark_cost.worker add column if not exists realtime_owner bytea;
insert into mark_cost.worker(singleton) values(true) on conflict do nothing;
create table if not exists mark_cost.warnings(
 provider text not null, kind text not null, fingerprint bytea primary key, created_at timestamptz not null default now(),
 batch uuid, delivered_at timestamptz
);
create index if not exists mark_cost_recent on mark_cost.warnings(created_at desc);
alter table mark_cost.worker enable row level security;
alter table mark_cost.warnings enable row level security;
alter table mark_cost.invoices enable row level security;
revoke all on all tables in schema mark_cost from public,anon,authenticated,service_role;

-- PostgreSQL-only operator import. References are hashed, never returned. Do
-- not rewrite an invoice identity with a different amount or currency.
create or replace function mark_cost.record_invoice(p_provider text,p_ref text,p_issued date,p_due date,
 p_amount numeric,p_currency text,p_state text,p_at timestamptz,p_source text)
returns boolean language plpgsql set search_path='' as $$
begin
 if p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,96}$' or not isfinite(p_at)
    or p_at>clock_timestamp()+interval '2 minutes' or not isfinite(p_issued)
    or p_issued>(p_at at time zone 'UTC')::date+1 or p_issued<date '2000-01-01'
    or p_due is not null and (not isfinite(p_due) or p_due<p_issued)
    or p_amount not between 0 and 999999999 or p_amount<>round(p_amount,6) then
   raise exception 'INVALID_INVOICE'; end if;
 insert into mark_cost.invoices as d values(p_provider,sha256(convert_to(p_ref,'UTF8')),p_issued,p_due,p_amount,p_currency,p_state,p_at,p_source)
 on conflict(provider,reference) do update set state=excluded.state,observed_at=excluded.observed_at,
 due_on=coalesce(excluded.due_on,d.due_on),source=excluded.source
 where excluded.observed_at>d.observed_at and excluded.amount=d.amount and excluded.currency=d.currency
  and excluded.issued_on=d.issued_on and (d.state not in ('paid','void') or excluded.state=d.state)
  and not (d.source in ('api','dashboard') and excluded.source='invoice');
 return found;
end $$;

-- Historical evidence for one founder, always kept out of company costs.
-- The operator supplies opaque digests for the service and the source record.
-- A later cancellation supersedes a reminder without deleting the receipt.
create table if not exists mark_cost.personal(
 owner_key bytea not null, service_key bytea not null, reference bytea not null,
 label text not null check(char_length(label) between 1 and 64 and btrim(label)=label
   and label ~ '^[[:alnum:]][[:alnum:] .+()&_-]*$' and label !~* '(https?:|www[.])'),
 event_on date not null, event_at timestamptz not null, observed_at timestamptz not null,
 state text not null check(state in ('paid','ending','ended','failed','renewal','review')),
 amount numeric(18,6), currency text, next_on date,
 primary key(owner_key,reference),
 check((amount is null and currency is null and state<>'paid') or
   (amount is not null and amount between 0 and 999999999 and currency is not null and currency ~ '^[A-Z]{3}$')),
 check(next_on is null or next_on>=event_on),
 check(state not in ('renewal','ending') or next_on is not null),
 check(state not in ('ended','failed') or next_on is null)
);
alter table mark_cost.personal enable row level security;
revoke all on mark_cost.personal from public,anon,authenticated,service_role;
create index if not exists mark_cost_private_time on mark_cost.personal(owner_key,service_key,event_at desc);
alter table mark_cost.warnings add column if not exists owner_key bytea;
alter table mark_cost.worker add column if not exists mail_result text;
-- Keep the original event time (push deduplication) separate from the most
-- recent successful evaluation. Never forward a retry to a changed mailbox.
alter table mark_cost.warnings add column if not exists confirmed_at timestamptz;
alter table mark_cost.warnings add column if not exists mail_for bytea;
alter table mark_cost.worker add column if not exists domain_retry_at timestamptz;
-- Older workers cleared the batch pointer after a permanent 403. Only the
-- sole, provably rejected reservation can be recovered without guessing.
do $reconcile$
declare w mark_cost.worker;
begin
 select * into w from mark_cost.worker where singleton for update;
 if w.mail_result='domain' and w.attempts=3 and w.last_sent is null and w.batch is null
    and w.recipient is not null and w.mailbox is not null and w.reserved_at>now()-interval '24 hours'
    and (select count(distinct batch) from mark_cost.warnings)=1 then
  update mark_cost.warnings set batch=null,mail_for=sha256(w.recipient||convert_to(lower(w.mailbox),'UTF8'))
   where batch is not null and mail_for is null and delivered_at is null and (owner_key is null or owner_key=w.recipient)
    and created_at between w.reserved_at-interval '6 hours' and w.reserved_at;
 end if;
end $reconcile$;
create or replace function mark_cost.record_personal(p_owner text,p_service text,p_reference text,p_label text,
 p_event date,p_when timestamptz,p_state text,p_amount numeric,p_currency text,p_next date)
returns boolean language plpgsql set search_path='' as $$
declare target bytea; item mark_cost.personal;
begin
 if p_owner is null or p_owner !~ '^[0-9a-f]{64}$' or p_service is null or p_service !~ '^[0-9a-f]{64}$'
    or p_reference is null or p_reference !~ '^[0-9a-f]{64}$' or not isfinite(p_when)
    or p_when>clock_timestamp()+interval '2 minutes' or not isfinite(p_event)
    or p_event>(p_when at time zone 'UTC')::date+1 or p_event<date '2000-01-01'
    or p_next is not null and (not isfinite(p_next) or p_next>p_event+3660)
    or p_amount<>round(p_amount,6) then raise exception 'INVALID_EVIDENCE'; end if;
 select w.recipient into target from mark_cost.worker w join public.wow_platform_owners f
  on sha256(convert_to(f.user_id::text,'UTF8'))=w.recipient and f.active
  join auth.users u on u.id=f.user_id and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<now()) and not coalesce(u.is_anonymous,false)
  where w.singleton and sha256(convert_to(lower(w.mailbox),'UTF8'))=decode(p_owner,'hex') for share of w;
 if target is null then raise exception 'OWNER_UNAVAILABLE';end if;
 insert into mark_cost.personal(owner_key,service_key,reference,label,event_on,event_at,observed_at,state,amount,currency,next_on)
 values(target,decode(p_service,'hex'),decode(p_reference,'hex'),p_label,p_event,p_when,now(),p_state,p_amount,p_currency,p_next)
 on conflict(owner_key,reference) do nothing;
 if found then return true;end if;
 select * into strict item from mark_cost.personal where owner_key=target and reference=decode(p_reference,'hex');
 if (item.service_key,item.label,item.event_on,item.event_at,item.state,item.amount,item.currency,item.next_on)
     is distinct from (decode(p_service,'hex'),p_label,p_event,p_when,p_state,p_amount,p_currency,p_next)
 then raise exception 'CONFLICTING_EVIDENCE';end if;
 return false;
end $$;
revoke all on function mark_cost.record_personal(text,text,text,text,date,timestamptz,text,numeric,text,date) from public,anon,authenticated,service_role;

-- The dashboard reading is scoped to the verified founder and pinned account.
-- Its current usage cost cannot produce a paid or issued invoice.
create table if not exists mark_cost.statements(
 owner_key bytea not null, provider text not null check(provider in ('cloudflare','resend')),
 account_key bytea not null, observed_at timestamptz not null, empty boolean not null,
 renewal date, period date, amount numeric(18,6), used_gb numeric(21,9), billable_gb numeric(21,9),
 included_gb numeric(21,9), budget numeric(18,6), free boolean,
 primary key(owner_key,provider),
 check(isfinite(observed_at) and (renewal is null or isfinite(renewal))),
 check(period is null or isfinite(period) and extract(day from period)=1),
 check(used_gb between 0 and 999999999 and billable_gb between 0 and used_gb and included_gb between 0 and 999999999),
 check(amount between 0 and 999999999 and budget between 0 and 999999999),
 check(provider='resend' and free is not null and num_nonnulls(used_gb,billable_gb,included_gb,budget,amount,period)=0
    or provider='cloudflare' and free is null and period is not null and amount is not null and renewal is not null
       and num_nonnulls(used_gb,billable_gb,included_gb)=3)
);
alter table mark_cost.statements enable row level security;
revoke all on mark_cost.statements from public,anon,authenticated,service_role;
create or replace function mark_cost.record_statement(p_owner text,p_account text,p_provider text,p_at timestamptz,
 p_empty boolean,p_renewal date,p_period date,p_amount numeric,p_used numeric,p_billed numeric,p_included numeric,p_budget numeric,p_free boolean)
returns boolean language plpgsql set search_path='' as $$
declare target bytea; previous mark_cost.statements; today date:=(p_at at time zone 'Europe/Istanbul')::date;
begin
 if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_account is null or p_account !~ '^[a-f0-9]{64}$'
   or p_at is null or not isfinite(p_at) or p_at>clock_timestamp()+interval '2 minutes' or p_at<now()-interval '24 hours'
   or p_renewal is not null and (p_renewal<today or p_renewal>today+732)
   or p_period is not null and p_period<>date_trunc('month',p_at at time zone 'UTC')::date
   or p_amount<>round(p_amount,6) or p_budget<>round(p_budget,6)
   or p_used<>round(p_used,9) or p_billed<>round(p_billed,9) or p_included<>round(p_included,9)
   then raise exception 'INVALID_STATEMENT';end if;
 select w.recipient into target from mark_cost.worker w join public.wow_platform_owners f
  on sha256(convert_to(f.user_id::text,'UTF8'))=w.recipient and f.active
  join auth.users a on a.id=f.user_id and a.email_confirmed_at is not null and a.deleted_at is null
   and (a.banned_until is null or a.banned_until<now()) and not coalesce(a.is_anonymous,false)
  where w.singleton and sha256(convert_to(lower(w.mailbox),'UTF8'))=decode(p_owner,'hex') for update of w;
 if target is null then raise exception 'OWNER_UNAVAILABLE';end if;
 select * into previous from mark_cost.statements where owner_key=target and provider=p_provider;
 if previous.account_key<>decode(p_account,'hex') then raise exception 'PROVIDER_MISMATCH';end if;
 if previous.observed_at>=p_at then return false; end if;
 insert into mark_cost.statements(owner_key,provider,account_key,observed_at,empty,renewal,period,amount,used_gb,billable_gb,included_gb,budget,free)
 values(target,p_provider,decode(p_account,'hex'),p_at,p_empty,p_renewal,p_period,p_amount,p_used,p_billed,p_included,p_budget,p_free)
 on conflict(owner_key,provider) do update set observed_at=excluded.observed_at,empty=excluded.empty,renewal=excluded.renewal,
  period=excluded.period,amount=excluded.amount,used_gb=excluded.used_gb,billable_gb=excluded.billable_gb,
  included_gb=excluded.included_gb,budget=excluded.budget,free=excluded.free;
 if (p_amount>coalesce(case when previous.period=p_period then previous.amount end,0)
     or previous.free is true and p_free is false) then
  perform mark_cost.statement_notice(target,p_provider,'increase',coalesce(p_period::text,today::text)||':'||coalesce(round(p_amount,6)::text,'plan'));
 end if;
 return true;
end $$;

create or replace function mark_cost.statement_notice(target bytea,p_provider text,kind text,k text)
returns void language sql set search_path='' as $$
 insert into mark_cost.warnings(provider,kind,fingerprint,owner_key)
 values(p_provider,kind,sha256(target||convert_to(p_provider||':dashboard:'||kind||':'||k,'UTF8')),target)
 on conflict(fingerprint) do update set confirmed_at=now();
$$;
revoke all on function mark_cost.record_statement(text,text,text,timestamptz,boolean,date,date,numeric,numeric,numeric,numeric,numeric,boolean) from public,anon,authenticated,service_role;
revoke all on function mark_cost.statement_notice(bytea,text,text,text) from public,anon,authenticated,service_role;

create or replace function mark_cost.warn(p_provider text,p_kind text,p_key text)
returns void language sql set search_path='' as $$
 insert into mark_cost.warnings(provider,kind,fingerprint)
 values(p_provider,p_kind,sha256(convert_to(p_provider||':'||p_kind||':'||p_key,'UTF8')))
 on conflict(fingerprint) do update set confirmed_at=now();
$$;
create or replace function mark_cost.threshold(p_provider text,p_key text,p_value numeric,p_max numeric)
returns void language plpgsql set search_path='' as $$
declare band int;
begin
 if p_value is null or p_max is null or p_max<=0 then return;end if;
 band:=case when p_value>=p_max then 100 when p_value>=.95*p_max then 95 when p_value>=.8*p_max then 80 end;
 if band is not null then perform mark_cost.warn(p_provider,'quota',p_key||':'||band); end if;
end $$;
create or replace function mark_cost.detect() returns void language plpgsql set search_path='' as $$
declare b wow_ops.hosting_billing_provider; u wow_limits.provider_usage; w mark_cost.worker;
 today date:=(now() at time zone 'Europe/Istanbul')::date;
 month_utc timestamp:=date_trunc('month',now() at time zone 'UTC');
 period text; last_paid numeric; entry record; item jsonb; due int; duration numeric; k text; vol numeric; cap numeric;
begin
 select * into b from wow_ops.hosting_billing_provider where singleton;
 select * into u from wow_limits.provider_usage where singleton;
 select * into w from mark_cost.worker where singleton;
 if b.verified_at is null then perform mark_cost.warn('supabase','missing',to_char(today,'YYYY-MM'));
 else
  period:=b.period_start::text; due:=b.due_date-today;
  if due between 0 and 7 then
   perform mark_cost.warn('supabase','due',period||case when due<=1 then ':1' else ':7' end);
  end if;
  if b.verified_at<now()-interval '24 hours' or today>=b.period_end then
   perform mark_cost.warn('supabase','stale',b.verified_at::text);
  else
   select amount into last_paid from mark_cost.invoices where provider='supabase' and state='paid' and amount>0
    and currency=b.currency and issued_on<=b.period_start order by issued_on desc,amount desc limit 1;
   if b.spend_cap_enabled is false then perform mark_cost.warn('supabase','cap',period);end if;
   if b.subtotal+b.estimated_tax>least(last_paid,b.previous_amount) then
    perform mark_cost.warn('supabase','increase',period||':'||b.currency||':'||round(b.subtotal+b.estimated_tax,3));
   end if;
   if u.verified_at=b.verified_at and u.period_start=b.period_start and u.period_end=b.period_end then
    duration:=extract(epoch from (u.verified_at-(u.period_start::timestamp at time zone 'UTC')))/86400;
    for item in select value from jsonb_array_elements(u.metrics) loop
     k:=item->>'key';vol:=(item->>'used')::numeric;cap:=(item->>'limit')::numeric;
     perform mark_cost.threshold('supabase',period||':'||k,vol,cap);
     if duration>=1 and cap>0 and vol<cap and vol*(u.period_end-u.period_start)/duration>=cap
        and k in ('log_query_gb','log_ingestion_gb','egress_gb','cached_egress_gb','edge_invocations','realtime_messages') then
       perform mark_cost.warn('supabase','forecast',period||':'||k);
     end if;
    end loop;
   end if;
  end if;
 end if;
 for entry in select * from mark_cost.invoices where state in ('failed','open','issued') and amount>0
     and (issued_on>=today-60 or due_on>=today) loop
  if entry.state in ('failed','open') then perform mark_cost.warn(entry.provider,entry.state,encode(entry.reference,'hex'));end if;
  due:=entry.due_on-today;
  if due between 0 and 7 then perform mark_cost.warn(entry.provider,'due',encode(entry.reference,'hex')||case when due<=1 then ':1' else ':7' end);end if;
 end loop;
 for entry in select * from mark_cost.statements where owner_key=w.recipient loop
  due:=entry.renewal-today;
  if due between 0 and 7 then
   perform mark_cost.statement_notice(entry.owner_key,entry.provider,'due',entry.renewal::text||case when due<=1 then ':1' else ':7' end);
  end if;
  if entry.observed_at<now()-interval '24 hours' or
     (entry.period is not null and entry.period<>date_trunc('month',now() at time zone 'UTC')::date) then
   perform mark_cost.statement_notice(entry.owner_key,entry.provider,'stale',entry.observed_at::text);
  else
   for vol,cap,k in select * from (values(entry.amount,entry.budget,'budget'),(entry.used_gb,entry.included_gb,'included')) q loop
    if cap>0 and vol>=cap*.8 then
     perform mark_cost.statement_notice(entry.owner_key,entry.provider,'quota',
       entry.period::text||':'||k||case when vol>=cap then ':100' when vol>=cap*.95 then ':95' else ':80' end);
    end if;
   end loop;
  end if;
 end loop;
 -- One current event per service; a confirmed cancellation ends reminders.
 for entry in select distinct on (service_key) * from mark_cost.personal where owner_key=w.recipient
    order by service_key,event_at desc,case when state in ('ended','ending') then 0 else 1 end,observed_at desc loop
  due:=entry.next_on-today;
  if (entry.state in ('paid','renewal','review') and due between 0 and 7)
     or (entry.state='failed' and entry.event_on between today-1 and today) then
    insert into mark_cost.warnings(provider,kind,fingerprint,owner_key)
    values('personal',case when entry.state='renewal' then 'due' else 'review' end,
      sha256(entry.owner_key||entry.service_key||convert_to(coalesce(entry.next_on,entry.event_on)::text||
       case when due<=1 then ':1' else ':7' end,'UTF8')),entry.owner_key)
    on conflict(fingerprint) do update set confirmed_at=now();
  elsif entry.state in ('paid','renewal','review') and due between -7 and -1 then
    -- An old coverage date is not evidence of either renewal or a debit.
    perform mark_cost.statement_notice(entry.owner_key,'personal','missing',encode(entry.service_key,'hex')||':'||entry.next_on);
  end if;
 end loop;
 if w.resend_state='current' and w.resend_at>=now()-interval '1 hour' then
  for k,item in select key,value from jsonb_each(w.quota) loop
   if (item->>'resets_at')::timestamptz>now() then
    perform mark_cost.threshold('resend',(item->>'resets_at')||':'||(item->>'limit'),(item->>'used')::numeric,(item->>'limit')::numeric);
    -- Forecast only for a provider-confirmed calendar window with time to act.
    duration:=extract(epoch from ((item->>'resets_at')::timestamptz-w.resend_at));
    cap:=(item->>'limit')::numeric;vol:=(item->>'used')::numeric;
    if cap>0 and vol<cap and vol>=cap*.25 and duration>0 and
     ((k='daily' and (item->>'resets_at')::timestamptz at time zone 'UTC'=date_trunc('day',w.resend_at at time zone 'UTC')+interval '1 day'
         and duration<=64800 and vol*86400>=cap*(86400-duration))
      or (k='monthly' and (item->>'resets_at')::timestamptz at time zone 'UTC'=month_utc+interval '1 month'
         and (w.resend_at at time zone 'UTC')>=month_utc+interval '1 day'
         and vol*extract(epoch from (month_utc+interval '1 month'-month_utc))>=cap*extract(epoch from (w.resend_at at time zone 'UTC'-month_utc)))) then
      perform mark_cost.warn('resend','forecast',k||':'||(item->>'resets_at')||':'||cap);
    end if;
   end if;
  end loop;
 end if;
 if coalesce(w.turn_check->>'state','ok')='ok' and w.turn_at>=now()-interval '1 hour' and w.turn_at at time zone 'UTC'>=month_utc then
  -- Partial TURN only. This is an early signal, never a balance calculation.
  period:='turn:'||to_char(month_utc,'YYYY-MM');
  cap:=1000000000000;
  perform mark_cost.threshold('cloudflare',period,w.turn_bytes,cap);
  duration:=extract(epoch from ((w.turn_at at time zone 'UTC')-month_utc))/86400;
  if duration>=1 and w.turn_bytes<cap and
     w.turn_bytes::numeric*((month_utc+interval '1 month')::date-month_utc::date)>=cap*duration then
   perform mark_cost.warn('cloudflare','forecast',period);
  end if;
 end if;
 if coalesce(w.turn_verified_at,w.turn_at,'-infinity'::timestamptz)<now()-interval '2 hours' then
  perform mark_cost.warn('cloudflare','missing',coalesce(w.turn_verified_at::text,w.turn_at::text,'never'));
 end if;
 if w.cf_state is distinct from 'current' then perform mark_cost.warn('cloudflare','missing','billing:'||to_char(today,'YYYY-MM'));end if;
 if w.resend_at is null or w.resend_at<now()-interval '2 hours' then
  perform mark_cost.warn('resend','missing',coalesce(w.resend_at::text,'never'));
 end if;
end $$;
-- A wake creates a short-lived capability which can only be consumed once.
-- The worker never accepts a caller-supplied destination or provider URL.
create or replace function public.mark_cost_worker(op text,ticket uuid,data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w mark_cost.worker; i jsonb; n uuid; pins jsonb; deliver boolean; dest bytea; blocked boolean;
 turn_status text; total bigint; a bigint; v bigint; rt jsonb; cost numeric; baseline numeric;
 dashboard mark_cost.statements; cycle date;
begin
 select * into strict w from mark_cost.worker where singleton for update;
 dest:=sha256(w.recipient||convert_to(lower(w.mailbox),'UTF8'));
 blocked:=w.mail_result is not distinct from 'domain';
 if op='claim' and ticket is not null and w.wake_at>now()-interval '2 minutes'
    and w.nonce_hash=sha256(convert_to(ticket::text,'UTF8')) and w.claimed_at is null then
  update mark_cost.worker set claimed_at=now() where singleton;
  return jsonb_build_object('accepted',true,'checkDomain',blocked and coalesce(w.domain_retry_at<=now(),true));
 end if;
 if ticket is null or w.claimed_at is null or w.claimed_at<now()-interval '2 minutes'
    or w.nonce_hash is distinct from sha256(convert_to(ticket::text,'UTF8')) then return '{"accepted":false}';end if;
 if op='finish' and w.batch is not null and w.batch::text=data->>'batch' and w.run_at>=w.claimed_at then
  if data->>'state'='sent' then
   update mark_cost.warnings set delivered_at=now() where batch=w.batch;
   update mark_cost.worker set mail='sent',mail_result='accepted',last_sent=now(),batch=null,domain_retry_at=null,nonce_hash=null where singleton;
  else
   -- This 403 is definitive. Only this failure can release an unsent
   -- reservation. Timeouts/unknown writes keep their original key and body.
   if data->>'outcome'='domain' then
    update mark_cost.warnings set batch=null,mail_for=coalesce(mail_for,dest)
     where batch=w.batch and delivered_at is null;
   end if;
   update mark_cost.worker set mail='failed',nonce_hash=null,
    domain_retry_at=case when data->>'outcome'='domain' and data->'verified'='true'::jsonb then now()+interval '6 hours' end,
    batch=case when data->>'outcome'='domain' then null else batch end,
    mail_result=case when data->>'outcome' in ('domain','access','rate','rejected','temporary','conflict') then data->>'outcome' else 'uncertain' end,
    attempts=case when data->>'outcome' in ('domain','access','rejected','conflict') then 3 else attempts end where singleton;
  end if;
  return '{"accepted":true}';
 end if;
 if op is distinct from 'observe' or w.run_at>=w.claimed_at or data is null or length(data::text)>65536
     or jsonb_array_length(data->'invoices')>50 then return '{"accepted":false}'; end if;
 for i in select value from jsonb_array_elements(data->'invoices') loop
  -- A dashboard invoice number and a provider ID can refer to the same
  -- document. A matching date and amount alone cannot authorize a merge.
  if exists(select 1 from mark_cost.invoices d where d.provider='cloudflare' and d.source in ('dashboard','invoice')
       and d.currency=i->>'currency' and d.amount=(i->>'amount')::numeric
       and abs(d.issued_on-(i->>'issuedOn')::date)<=1 and d.reference<>sha256(convert_to(i->>'ref','UTF8')))
     and not exists(select 1 from mark_cost.invoices d where d.provider='cloudflare'
       and d.reference=sha256(convert_to(i->>'ref','UTF8'))) then
    data:=data||jsonb_build_object('cfBilling','partial');
    continue;
  end if;
  if not mark_cost.record_invoice('cloudflare',i->>'ref',(i->>'issuedOn')::date,(i->>'dueDate')::date,
   (i->>'amount')::numeric,i->>'currency',i->>'status',now(),'api') then
    data:=data||jsonb_build_object('cfBilling','partial');
  end if;
 end loop;
 -- A successful empty query is evidence of availability, never of zero bytes.
 turn_status:=coalesce(data->>'turnState',case when data->>'turnBytes' is not null then 'ok' else 'unavailable' end);
 if turn_status not in ('ok','no_samples','denied','unavailable') or
    (data ? 'turnState' and (data->>'turnPeriod') is distinct from to_char(now() at time zone 'UTC','YYYY-MM-01')) then
   turn_status:='unavailable';
 end if;
 if turn_status='ok' then
  if jsonb_typeof(data->'turnBytes')='number' and (data->>'turnBytes') ~ '^[0-9]{1,16}$' then
    total:=(data->>'turnBytes')::bigint;
  end if;
  if total is null or total>9007199254740991 then turn_status:='unavailable';total:=null;
  else
    if jsonb_typeof(data->'turnAudioBytes')='number' and (data->>'turnAudioBytes') ~ '^[0-9]{1,16}$' then a:=(data->>'turnAudioBytes')::bigint;end if;
    if jsonb_typeof(data->'turnVideoBytes')='number' and (data->>'turnVideoBytes') ~ '^[0-9]{1,16}$' then v:=(data->>'turnVideoBytes')::bigint;end if;
    if coalesce(a,0)+coalesce(v,0)>total then a:=null;v:=null;end if;
  end if;
 end if;
 -- This API observation never moves a dashboard timestamp or creates an invoice.
 rt:=jsonb_build_object('state',case when data->'realtime'->>'state' in ('partial','no_samples','denied')
   then data->'realtime'->>'state' else 'unavailable' end,'checkedAt',now());
 i:=data->'realtime';
 if i->>'state'='current' and i->>'accountPin' ~ '^[0-9a-f]{64}$' and jsonb_typeof(i->'amount')='number'
   and i->>'period' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
  select * into dashboard from mark_cost.statements where owner_key=w.recipient and provider='cloudflare'
    and account_key=decode(i->>'accountPin','hex');
  if found then
    begin
      cycle:=(i->>'period')::date;cost:=(i->>'amount')::numeric;
    exception when datetime_field_overflow or invalid_datetime_format then cycle:=null;end;
    if cycle between (now() at time zone 'UTC')::date-31 and (now() at time zone 'UTC')::date and cost between 0 and 999999999.99 then
     rt:=jsonb_build_object('state','current','checkedAt',now(),'amount',cost,'period',cycle);
     baseline:=greatest(0,case when dashboard.period=cycle then dashboard.amount end,
       case when w.realtime_owner=w.recipient and w.realtime_spend->>'period'=cycle::text then (w.realtime_spend->>'amount')::numeric end);
     if cost>baseline then
      perform mark_cost.statement_notice(w.recipient,'cloudflare','increase',cycle::text||':'||round(cost,6)::text);
     end if;
     if dashboard.period=cycle and dashboard.budget>0 and cost>=dashboard.budget*.8 then
      perform mark_cost.statement_notice(w.recipient,'cloudflare','quota',cycle::text||':budget'||
        case when cost>=dashboard.budget then ':100' when cost>=dashboard.budget*.95 then ':95' else ':80' end);
     end if;
    end if;
  end if;
 end if;
 blocked:=blocked and (coalesce(w.domain_retry_at>now(),false) or data->'domainVerified' is distinct from 'true'::jsonb
   or data->'canMail' is distinct from 'true'::jsonb);
 deliver:=not blocked and data->'canMail'='true'::jsonb and dest is not null and exists(select 1 from public.wow_platform_owners f
   join auth.users a on a.id=f.user_id where f.active and a.deleted_at is null and (a.banned_until is null or a.banned_until<now())
    and a.email_confirmed_at is not null and not coalesce(a.is_anonymous,false) and
    sha256(convert_to(a.id::text,'UTF8'))=w.recipient);
 update mark_cost.worker set cf_state=data->>'cfBilling',cf_at=case when data->>'cfBilling' in ('current','partial') then now() else cf_at end,
  turn_at=case when total is not null then now() else turn_at end,turn_bytes=coalesce(total,turn_bytes),
  turn_check=jsonb_build_object('state',turn_status,'checkedAt',now(),'audioBytes',a,'videoBytes',v),
  turn_verified_at=case when turn_status in ('ok','no_samples') then now() else turn_verified_at end,
  realtime_spend=rt,realtime_owner=w.recipient,
  resend_state=data->>'resendState',resend_at=case when data->>'resendState'='current' then now() else resend_at end,
  quota=coalesce(nullif(data->'resend','null'),quota),run_at=now(),
  mail=case when blocked then 'failed' when deliver is not true then 'unavailable' when mail_result='domain' then 'ready'
    when mail in ('sent','failed') then mail else 'ready' end,
  mail_result=case when deliver and mail_result='domain' then null else mail_result end where singleton;
 perform mark_cost.detect();
 delete from mark_cost.warnings where created_at<now()-interval '120 days';
 if w.batch is not null and (exists(select from mark_cost.warnings where batch=w.batch and
   (owner_key is not null and owner_key is distinct from w.recipient or mail_for is not null and mail_for is distinct from dest))
   or w.attempts>=3 or w.reserved_at<now()-interval '20 hours') then
  update mark_cost.worker set batch=null,mail='failed' where singleton;
  w.batch:=null;
 end if;
 if deliver and (select count(distinct batch) from mark_cost.warnings where created_at>now()-interval '24 hours')<6 then
  n:=coalesce(w.batch,gen_random_uuid());
  if w.batch is null then
   update mark_cost.warnings set batch=n,mail_for=dest where batch is null and delivered_at is null
    and (owner_key is null or owner_key=w.recipient) and (mail_for is null or mail_for=dest)
    and (coalesce(confirmed_at,created_at)=now() and created_at>now()-interval '7 days'
     or kind='increase' and owner_key=w.recipient and created_at>now()-interval '6 hours' and mail_for is null);
   if not found then
    update mark_cost.worker set nonce_hash=null where singleton;
    return '{"accepted":true}';
   end if;
  end if;
  update mark_cost.worker set batch=n,reserved_at=case when w.batch is null then now() else w.reserved_at end,
   attempts=case when w.batch is null then 1 else attempts+1 end where singleton;
  select jsonb_agg(jsonb_build_object('provider',provider,'kind',kind) order by provider,kind) into pins
   from (select distinct provider,kind from mark_cost.warnings where batch=n) r;
  return jsonb_build_object('accepted',true,'batch',n,'warnings',pins,'to',w.mailbox);
 end if;
 update mark_cost.worker set nonce_hash=null where singleton;
 return '{"accepted":true}';
end $$;
revoke all on function public.mark_cost_worker(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mark_cost_worker(text,uuid,jsonb) to service_role;

create or replace function public.wow_billing_watch() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare w mark_cost.worker; b wow_ops.hosting_billing_provider; result jsonb;
begin
 perform public.wow_platform_require(auth.uid(),(auth.jwt()->>'session_id')::uuid);
 select * into strict w from mark_cost.worker where singleton;
 select * into b from wow_ops.hosting_billing_provider where singleton;
 select jsonb_build_object('ok',true,'checkedAt',now(),'lastRun',w.run_at,'mail',
    case when w.run_at is null or w.run_at<now()-interval '70 minutes' then 'unavailable' else w.mail end,
   'lastSent',w.last_sent,
   'resend',case when w.resend_at is not null then w.quota||jsonb_build_object('observedAt',w.resend_at) end,
   'turnCheck',w.turn_check,
   'turn',case when coalesce(w.turn_check->>'state','ok')='ok' and w.turn_at>=now()-interval '1 hour'
     and w.turn_at at time zone 'UTC'>=date_trunc('month',now() at time zone 'UTC') then jsonb_build_object('bytes',w.turn_bytes,'observedAt',w.turn_at) end,
   'providers',(select jsonb_agg(jsonb_build_object('provider',name,'state',case
     when x.at is null then case when x.status='denied' then 'denied' else 'unavailable' end
     when x.at<now()-(case when x.via='api' then interval '70 minutes' else interval '24 hours' end)
      or name='supabase' and b.period_end<=(now() at time zone 'Europe/Istanbul')::date then 'stale'
     when x.status='denied' then 'denied' when x.status='current' and x.via='api' and name='cloudflare' then 'current'
     else 'partial' end,'observedAt',x.at,'source',case when x.at is not null then x.via end) order by ord)
     from unnest(array['supabase','cloudflare','resend','openai','github','gemini']) with ordinality as p(name,ord)
     left join lateral (select observed_at,source from mark_cost.invoices where provider=name order by observed_at desc limit 1) r on true
     cross join lateral (select case name when 'supabase' then b.verified_at when 'cloudflare' then w.cf_at when 'resend' then w.resend_at end as ts,
      case name when 'cloudflare' then w.cf_state when 'resend' then w.resend_state end as st) z
     cross join lateral (select coalesce(z.ts,r.observed_at) as at,z.st as status,case when z.ts is null then r.source when name='supabase' then 'dashboard' else 'api' end as via) x),
   'invoices',coalesce((select jsonb_agg(jsonb_build_object('provider',provider,'issuedOn',issued_on,'dueDate',due_on,
    'amount',amount,'currency',currency,'status',state) order by issued_on desc,amount desc)
     from (select * from mark_cost.invoices order by issued_on desc,amount desc limit 50) a),'[]'::jsonb),
   'alerts',coalesce((select jsonb_agg(jsonb_build_object('provider',provider,'kind',kind,'createdAt',created_at) order by created_at desc)
     from (select provider,kind,max(created_at) as created_at from mark_cost.warnings where created_at>now()-interval '7 days'
      and (kind not in ('missing','forecast','stale','due','review','open','failed') or coalesce(confirmed_at,created_at)>=w.run_at)
      and (owner_key is null or (owner_key=w.recipient and owner_key=sha256(convert_to(auth.uid()::text,'UTF8'))))
      group by provider,kind order by created_at desc limit 12) a),'[]'::jsonb)
 ) into result;
 if w.recipient=sha256(convert_to(auth.uid()::text,'UTF8')) then
  result:=result||jsonb_build_object('realtime',case when w.realtime_owner=w.recipient then w.realtime_spend end,
   'statements',coalesce((select jsonb_agg(jsonb_build_object(
   'provider',provider,'observedAt',observed_at,'renewal',renewal,'empty',empty,
   'product',case provider when 'cloudflare' then 'realtime' else 'mail' end,'period',period,
   'amount',amount,'usedGB',used_gb,'billableGB',billable_gb,'includedGB',included_gb,'budget',budget,'free',free)
    order by provider) from mark_cost.statements where owner_key=w.recipient),'[]'::jsonb),
   'mailReason',case when w.mail='failed' and w.mail_result='domain' then 'domain' end);
  result:=result||jsonb_build_object('personal',coalesce((select jsonb_agg(jsonb_build_object(
    'label',p.label,'status',p.state,'eventOn',p.event_on,'observedAt',p.observed_at,
    'amount',p.amount,'currency',p.currency,'nextOn',case when p.seq=1 then p.next_on end)
    order by p.event_at desc,p.observed_at desc) from (
     select *,row_number() over(partition by service_key order by event_at desc,
       case when state in ('ended','ending') then 0 else 1 end,observed_at desc) seq
     from mark_cost.personal where owner_key=w.recipient order by event_at desc,observed_at desc limit 50
    ) p),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.wow_billing_watch() from public,anon,authenticated,service_role;
grant execute on function public.wow_billing_watch() to authenticated;
revoke all on all functions in schema mark_cost from public,anon,authenticated,service_role;
-- Only an operator can enable the fixed project origin. The short-lived
-- random ticket is issued server-side; it grants no database access.
create or replace function mark_cost.wake() returns bigint language plpgsql security invoker set search_path='' as $$
declare t uuid:=gen_random_uuid(); rid bigint; origin text;
begin
 select project_origin into origin from public.wow_push_control where singleton;
 if origin is distinct from 'https://sldthbnigivpsqixccah.supabase.co' then raise exception 'UNEXPECTED_PROJECT';end if;
 update mark_cost.worker set nonce_hash=sha256(convert_to(t::text,'UTF8')),wake_at=now(),claimed_at=null
 where singleton and (wake_at is null or wake_at<now()-interval '10 minutes');
 if not found then return null;end if;
 select net.http_post(url:=origin||'/functions/v1/mark-cost-watch',headers:=jsonb_build_object('Content-Type','application/json','x-watch-ticket',t),
    body:='{}'::jsonb,timeout_milliseconds:=22000) into rid;
 return rid;
end $$;
revoke all on function mark_cost.wake() from public,anon,authenticated,service_role;
