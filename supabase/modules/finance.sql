-- Apply after wow-schema.sql. No role visible to a browser has access to these relations.
begin;
create schema if not exists wow_fin;
revoke all on schema wow_fin from public,anon,authenticated;
insert into public.wow_permission_catalog(permission,owner_only)
select s||'.'||c,false from unnest(array['finance','payroll','metals']) s cross join unnest(array['view','edit','delete','print','export']) c
on conflict do nothing;

create table if not exists wow_fin.resources(
 workspace uuid not null references public.wow_workspaces(id), kind text not null check(kind in ('box','vendor','category','barcode','employee')),
 id uuid not null, version integer not null check(version>0), profile jsonb not null, primary key(workspace,kind,id));
create unique index if not exists wow_fin_employee_reward_account on wow_fin.resources(workspace,(profile->>'rewardAccountId'))
 where kind='employee' and profile->>'rewardAccountId' is not null;
create table if not exists wow_fin.journal(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null, scope text not null check(scope in ('finance','payroll','metals')),
 kind text not null, day date not null, detail jsonb not null, actor uuid not null references public.wow_accounts(id),
 reversed_entry uuid, metal text check(metal in ('gold','silver')), grams numeric(20,4) not null default 0, created_at timestamptz not null default now(),
 primary key(workspace,id), unique(workspace,reversed_entry), foreign key(workspace,reversed_entry) references wow_fin.journal(workspace,id));
create index if not exists wow_fin_journal_day on wow_fin.journal(workspace,day,id);
create index if not exists wow_fin_pay_period on wow_fin.journal(workspace,(detail->>'employee'),(detail->>'period')) where kind='salary';
-- SIX ISO 4217 List One, 2026-09-17. A cash currency, never a metal, fund or placeholder.
create or replace function wow_fin.cash_currency(c text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(c=any(string_to_array('USD TRY EUR SYP AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SZL THB TJS TMT TND TOP TTD TWD TZS UAH UGX UYU UZS VED VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG',' ')),false)
$$;
create table if not exists wow_fin.legs(
 workspace uuid not null,entry uuid not null,box text not null,currency text not null,
 amount numeric(20,2) not null check(amount<>0 and abs(amount)<=999999999999.99),
 primary key(workspace,entry,box),foreign key(workspace,entry) references wow_fin.journal(workspace,id));
-- Replace the legacy four-code constraint in the same transaction, including on installed databases.
do $$ begin
 if not exists(select from pg_catalog.pg_constraint where conrelid='wow_fin.legs'::regclass and conname='legs_iso4217_currency') then
  alter table wow_fin.legs drop constraint if exists legs_currency_check;
  alter table wow_fin.legs add constraint legs_iso4217_currency check(wow_fin.cash_currency(currency));
 end if;
end $$;
create index if not exists wow_fin_box_legs on wow_fin.legs(workspace,box);
create table if not exists wow_fin.quotes(
 workspace uuid not null references public.wow_workspaces(id), id uuid not null,base text not null,counter text not null,
 rate numeric(28,8) not null check(rate>0),observed timestamptz not null,recorded timestamptz not null default now(),
 source text not null,method text not null,unit text not null,raw numeric(28,8) not null check(raw>0),primary key(workspace,id));
create index if not exists wow_fin_quotes_pair on wow_fin.quotes(workspace,base,counter,observed desc);
create table if not exists wow_fin.attendance(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null, employee uuid not null, day date not null,kind text not null,
 version int not null,entry jsonb not null,active boolean not null default true,advance_entry uuid,primary key(workspace,id),
 foreign key(workspace,advance_entry) references wow_fin.journal(workspace,id));
create unique index if not exists wow_fin_shift on wow_fin.attendance(workspace,employee,day)
 where active and kind in ('present','absent','half','late');
create index if not exists wow_fin_att_month on wow_fin.attendance(workspace,employee,day) where active;
create index if not exists wow_fin_self_history on wow_fin.attendance(workspace,employee,(entry->>'_pieceAccount'),day desc,id desc)
 where active and kind='piece' and entry ? 'selfPiecework';
-- Private, append-only account between a leader and their team. These are
-- never company movements, payroll receipts, or replayable archive commands.
-- A day permit authenticates the original capture window, not the current
-- price or permission. Both are still verified before posting a delayed row.
create table if not exists wow_fin.capture_windows(
 workspace uuid not null references public.wow_workspaces(id) on delete cascade,
 actor uuid not null references public.wow_accounts(id) on delete cascade,
 price_version uuid not null, capture_day date not null, permit uuid not null default gen_random_uuid(),
 primary key(workspace,actor,price_version,capture_day));
create table if not exists wow_fin.team_ledger(
 seq bigint generated always as identity, workspace uuid not null references public.wow_workspaces(id),
 id uuid not null, leader uuid not null, employee uuid not null check(employee<>leader),
 actor uuid not null references public.wow_accounts(id), beneficiary uuid not null check(beneficiary<>actor),
 leader_name text not null, employee_name text not null, section jsonb not null, currency text not null check(wow_fin.cash_currency(currency)),
 day date not null, kind text not null check(kind in ('rate','earn','payment','advance','void')),
 model text check(model in ('monthly','daily','piece')), rate numeric(12,2) check(rate>0),
 quantity int check(quantity between 1 and 999999), amount numeric(18,2) not null check(amount>=0),
 target uuid, request jsonb not null, created_at timestamptz not null default now(),
 primary key(workspace,id), unique(workspace,target), foreign key(workspace,target) references wow_fin.team_ledger(workspace,id),
 check((kind='void')=(target is not null)),check((kind='rate')=(amount=0)));
create index if not exists wow_fin_team_month on wow_fin.team_ledger(workspace,leader,day desc,seq desc);
create index if not exists wow_fin_team_person_seq on wow_fin.team_ledger(workspace,leader,employee,seq desc);
create index if not exists wow_fin_team_latest on wow_fin.team_ledger(workspace,leader,seq desc);
create index if not exists wow_fin_team_prices on wow_fin.team_ledger(workspace,leader,employee,day desc,seq desc) where kind='rate';

create table if not exists wow_fin.slips(
 workspace uuid not null,employee uuid not null,period date not null,entry uuid not null,details jsonb not null,active boolean not null default true,
 primary key(workspace,entry),foreign key(workspace,entry) references wow_fin.journal(workspace,id));
create unique index if not exists wow_fin_one_payment on wow_fin.slips(workspace,employee,period) where active;
create index if not exists wow_fin_employee_slips on wow_fin.slips(workspace,employee);
-- salary holds: begin
-- The journal header freezes the same salary snapshot used by normal payments.
-- Only release_entry has a cash leg. Retain allocations after release so a paid
-- reservation can never turn back into ordinary available salary.
create table if not exists wow_fin.salary_holds(
 workspace uuid not null, entry uuid not null, seq bigint generated always as identity,
 employee uuid not null, period date not null, day date not null, currency text not null,
 amount numeric(14,2) not null check(amount>0 and amount<=999999999999.99),
 release_entry uuid, primary key(workspace,entry),
 foreign key(workspace,entry) references wow_fin.journal(workspace,id),
 foreign key(workspace,release_entry) references wow_fin.journal(workspace,id),
 check(release_entry is distinct from entry));
create index if not exists wow_fin_holds_period on wow_fin.salary_holds(workspace,employee,period);
create index if not exists wow_fin_holds_open on wow_fin.salary_holds(workspace,employee,seq desc) where release_entry is null;
alter table wow_fin.salary_holds enable row level security;
revoke all on wow_fin.salary_holds from public,anon,authenticated;
revoke all on sequence wow_fin.salary_holds_seq_seq from public,anon,authenticated;

-- The last open command survives archive replay even when sequence numbers
-- differ. A second payout cannot accidentally consume an equal new balance.
create or replace function wow_fin.held_summary(w uuid,emp uuid,p date) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
  'heldTotal',coalesce(sum(h.amount) filter(where h.release_entry is null),0.00)::text,
  'heldThrough',max(h.day) filter(where h.release_entry is null),
  'heldVersion',(select last_hold.entry from wow_fin.salary_holds last_hold
   where last_hold.workspace=w and last_hold.employee=emp and last_hold.release_entry is null
   order by last_hold.seq desc limit 1))
 ||case when p is null then '{}'::jsonb else jsonb_build_object(
  'held',coalesce(sum(h.amount) filter(where h.period=p and h.release_entry is null),0.00)::text,
  'released',coalesce(sum(h.amount) filter(where h.period=p and h.release_entry is not null),0.00)::text) end
 from wow_fin.salary_holds h where h.workspace=w and h.employee=emp and (h.release_entry is null or h.period=p)
$$;
revoke all on function wow_fin.held_summary(uuid,uuid,date) from public,anon,authenticated;
-- salary holds: end
create table if not exists wow_fin.receipts(
 seq bigint generated by default as identity, workspace uuid not null references public.wow_workspaces(id),
 id uuid not null,scope text not null,action text not null,request jsonb not null,result jsonb not null,actor uuid not null references public.wow_accounts(id),
 at timestamptz not null default now(),primary key(workspace,id),unique(seq));
create index if not exists wow_fin_receipts_scope on wow_fin.receipts(workspace,scope,seq);
create table if not exists wow_fin.attachments(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,scope text not null, name text not null,mime text not null,
 bytes bytea not null check(octet_length(bytes) between 12 and case when mime='application/pdf' then 4194304 else 786432 end),primary key(workspace,id));

-- A large local archive is uploaded in bounded pieces, then previewed/applied as one database transaction.
create table if not exists wow_fin.imports(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,actor uuid not null references public.wow_accounts(id),
 scope text not null,total int not null check(total between 1 and 100000),received int not null default 0,bytes bigint not null default 0,
 expires timestamptz not null default now()+interval '24 hours',primary key(workspace,id));
create table if not exists wow_fin.import_chunks(
 workspace uuid not null,stage uuid not null,start_index int not null,commands jsonb not null,
 primary key(workspace,stage,start_index),foreign key(workspace,stage) references wow_fin.imports(workspace,id) on delete cascade);

-- Imported snapshots remain historical evidence. Link typed references; never charge their balances a second time.
create table if not exists wow_fin.legacy_rows(
 workspace uuid not null references public.wow_workspaces(id),id uuid not null,scope text not null,family text not null,source_id jsonb not null,
 record jsonb not null,version int not null default 1,target jsonb,imported timestamptz not null default now(),
 primary key(workspace,id),unique(workspace,family,source_id),unique(workspace,family,target));
create index if not exists wow_fin_legacy_scope on wow_fin.legacy_rows(workspace,scope,family,id);

create or replace function wow_fin.can(ctx jsonb,cap text) returns boolean language sql immutable set search_path='' as $$
 select ctx->'account'->>'role'='owner' or ((ctx->'account'->'permissions') ? cap and
 (ctx->'account'->'permissions') ? (split_part(cap,'.',1)||'.view')) $$;
create or replace function wow_fin.derived(seed text) returns uuid language sql immutable set search_path='' as $$
 select overlay(overlay(md5(seed) placing '5' from 13 for 1) placing '8' from 17 for 1)::uuid $$;
create or replace function wow_fin.num(v text) returns numeric language sql immutable set search_path='' as $$
 select case when v ~ '^-?[0-9]{1,16}([.][0-9]{1,16})?$' then v::numeric end $$;
create or replace function wow_fin.day(v text) returns date language plpgsql immutable set search_path='' as $$
begin
 if left(v,10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return left(v,10)::date;end if;return null;
exception when datetime_field_overflow or invalid_datetime_format then return null;
end $$;

create or replace view wow_fin.boxes as
select w.id workspace,'main:'||c id,c currency,jsonb_build_object('name',c,'currency',c,'active',true,'threshold','0','system',true) profile,0 version
from public.wow_workspaces w cross join unnest(array['USD','TRY','EUR','SYP']) c
union all select workspace,id::text,profile->>'currency',profile,version from wow_fin.resources where kind='box';

-- Toplevel cash receipts win over historical invoice snapshots, just as in WOWStatementCore.collectPayments.
create or replace view wow_fin.payment_records as
with candidates as (
 select r.workspace_id workspace,r.record_id::text origin,r.payload p,0 priority,0::bigint ord
 from public.wow_records r where r.store='payments' and r.deleted_at is null
 union all
 select r.workspace_id,r.record_id::text,p.value||jsonb_build_object('invoiceId',coalesce(nullif(p.value->'invoiceId','null'),r.record_id)),1,p.ordinality
 from public.wow_records r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'payments')='array' then r.payload->'payments' else '[]'::jsonb end)
 with ordinality p(value,ordinality) where r.store='invoices' and r.deleted_at is null and jsonb_typeof(p.value)='object'
), eligible as (
 select c.*,coalesce('id:'||nullif(p->>'id',''),'snapshot:'||origin||':'||ord) as key from candidates c
 where coalesce(p->>'deleted','false')<>'true' and coalesce(p->>'isDeleted','false')<>'true' and coalesce(p->>'voided','false')<>'true'
)
select distinct on(workspace,key) workspace,key,p from eligible order by workspace,key,priority,origin,ord;

create or replace view wow_fin.cash as
select l.workspace,l.entry::text entry,j.scope,j.kind,j.day,l.box,l.currency,l.amount,j.detail,j.reversed_entry::text reversed_entry
from wow_fin.legs l join wow_fin.journal j on j.workspace=l.workspace and j.id=l.entry
union all
select r.workspace_id,r.record_id#>>'{}','wow',coalesce(r.payload->>'type','movement'),wow_fin.day(r.payload->>'date'),
 'main:'||(t->>'currency'),t->>'currency',round(wow_fin.num(t->>'units')/100,2),
 jsonb_build_object('description',r.payload->>'note','reference',r.record_id),null
from public.wow_records r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'legs')='array' then r.payload->'legs' else '[]'::jsonb end) t
where r.store='settings' and r.deleted_at is null and (r.record_id#>>'{}') like 'cashbox-entry/%'
 and (r.record_id#>>'{}') not like 'cashbox-entry/finance/%' and (t->>'units') ~ '^-?[0-9]{1,15}$' and (t->>'currency') in ('TRY','USD','EUR','SYP')
union all
select p.workspace,p.key,'wow','invoice',wow_fin.day(coalesce(p.p->>'date',p.p->>'paymentDate',p.p->>'createdAt')),
 'main:'||a.cur,a.cur,round(a.amount,2),jsonb_build_object('description',p.p->>'note','reference',p.p->'invoiceId',
 'party',case when c.record_id is not null then jsonb_build_object('type','customer','id',c.record_id) end),null
from wow_fin.payment_records p
left join public.wow_records i on i.workspace_id=p.workspace and i.store='invoices' and i.record_id=p.p->'invoiceId' and i.deleted_at is null
left join public.wow_records c on c.workspace_id=p.workspace and c.store='companies' and c.record_id=coalesce(i.payload->'companyId',p.p->'companyId',p.p->'customerId') and c.deleted_at is null
cross join lateral(
 select case when p.p->>'originalAmount' is not null and coalesce(p.p->>'originalCurrency','')<>'' then p.p->>'originalCurrency'
   when p.p->>'amountBasis'='USD' then 'USD' else p.p->>'currency' end currency,
 wow_fin.num(case when p.p->>'originalAmount' is not null and coalesce(p.p->>'originalCurrency','')<>'' then p.p->>'originalAmount' else p.p->>'amount' end) amount
) o cross join lateral (select case when upper(o.currency)='TL' then 'TRY' else upper(o.currency) end cur,o.amount) a
where p.p->>'receiptType'='cash' and a.amount is not null and a.cur in ('TRY','USD','EUR','SYP');

create or replace function wow_fin.box_currency(w uuid,b text) returns text language plpgsql stable set search_path='' as $$
declare cur text;
begin select currency into cur from wow_fin.boxes where workspace=w and id=b and coalesce((profile->>'active')::boolean,false);
 if cur is null then raise exception using message='INVALID_CASHBOX';end if;return cur;
end $$;
create or replace function wow_fin.balance(w uuid,b text) returns numeric language sql stable set search_path='' as $$
 select round(coalesce(sum(amount),0),2) from wow_fin.cash where workspace=w and box=b $$;

-- Generic WOW sync and the native finance module share one cash projection.
-- Keep historical owner bootstrap/restore distinct from a new live withdrawal.
create or replace function wow_fin.sync_cash_snapshot(w uuid) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_object_agg(b.box,b.balance::text),'{}'::jsonb) from
  (select c.box,round(sum(c.amount),2) balance from wow_fin.cash c where c.workspace=w group by c.box) b
$$;
create or replace function wow_fin.sync_cash_validate(w uuid,previous jsonb) returns void
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from wow_fin.cash c where c.workspace=w group by c.box
  having round(sum(c.amount),2)<least(0,coalesce((previous->>c.box)::numeric,0))) then
  raise exception using message='INVALID_INSUFFICIENT_BALANCE',errcode='P0001';
 end if;
end $$;

-- The primary WOW Cashboxes page reads this append-only representation. No private payroll or counterparty metadata leaves this schema.
create or replace function wow_fin.cash_mirror(w uuid,e uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id','cashbox-entry/finance/'||j.id::text,'date',j.day,
    'type',case when count(*)=2 then 'transfer' when sum(l.amount)<0 then 'expense' when j.kind='opening' then 'opening' else 'receipt' end,
    'note',case when j.scope='finance' then coalesce(j.detail->>'description',j.detail->>'reference',j.kind) else j.scope end,
    'legs',jsonb_agg(jsonb_build_object('currency',l.currency,'units',round(l.amount*100))
                     order by (l.amount<0) desc,l.box))
 from wow_fin.journal j join wow_fin.legs l on l.workspace=j.workspace and l.entry=j.id
 -- Expose only the supported side of a mixed transfer to the four-currency legacy ledger.
 where j.workspace=w and j.id=e and l.currency in ('USD','TRY','EUR','SYP') group by j.workspace,j.id
$$;

-- The shared worker receives amounts from the committed cash legs. Employee,
-- payroll, counterparty, commodity and document data stay in the private module.
create or replace function wow_fin.notice_text(v text,cap integer) returns text language sql immutable set search_path='' as $$
 select nullif(left(btrim(translate(regexp_replace(v,'[[:cntrl:]]','','g'),U&'\202A\202B\202C\202D\202E\2066\2067\2068\2069','')),cap),'')
$$;
create or replace function wow_fin.enqueue_cash(w uuid,u uuid,e uuid,mirror jsonb) returns void language plpgsql set search_path='' as $$
declare
 entry wow_fin.journal; debit jsonb=mirror->'legs'->0; credit jsonb=mirror->'legs'->1;
 event_kind text; event_action text='created'; movement text=mirror->>'type'; payload jsonb; previous wow_fin.legs;
begin
 select * into strict entry from wow_fin.journal where workspace=w and id=e;
 -- Only the server restore transaction sets importing. Requests cannot suppress their own live postings.
 if current_setting('wow_fin.importing',true)='yes' or entry.kind='opening' or
    (entry.reversed_entry is not null and (current_setting('wow_fin.correcting',true)=entry.reversed_entry::text or
       exists(select from wow_fin.journal orig where orig.workspace=w and orig.id=entry.reversed_entry and orig.kind='opening'))) then return;end if;
 event_kind=case movement when 'transfer' then 'expense' else movement end;
 payload=jsonb_build_object('movement',movement,'date',entry.day,'amount',abs((debit->>'units')::numeric)/100,'currency',debit->>'currency');
 if credit is not null then
  payload=payload||jsonb_build_object('receivedAmount',abs((credit->>'units')::numeric)/100,'receivedCurrency',credit->>'currency');
 end if;
 if entry.scope='finance' then
  payload=payload||jsonb_strip_nulls(jsonb_build_object(
   'reference',wow_fin.notice_text(entry.detail->>'reference',80),
   'note',wow_fin.notice_text(coalesce(nullif(entry.detail->>'note',''),entry.detail->>'description'),180),
   'actorName',wow_fin.notice_text((select a.name from public.wow_accounts a where a.id=u and a.workspace_id=w),80)));
  if entry.kind in ('income','expense') and entry.detail->>'replaces' is not null then
   event_action='updated';
   select * into strict previous from wow_fin.legs l where l.workspace=w and l.entry=(entry.detail->>'replaces')::uuid;
   if previous.currency in ('USD','TRY','EUR','SYP') then
    payload=payload||jsonb_build_object('previousAmount',abs(previous.amount),'previousCurrency',previous.currency);
   end if;
  end if;
 end if;
 perform public.wow_push_enqueue(w,u,jsonb_build_array(jsonb_build_object(
   'store','settings','id',mirror->'id','revision',1,'kind',event_kind,'action',event_action,'details',payload)),'live');
end $$;

create or replace function wow_fin.guard_mirror() returns trigger language plpgsql set search_path='' as $$
declare generated boolean;
begin
 if tg_op in ('UPDATE','DELETE') and old.store='settings' and (old.record_id#>>'{}') like 'cashbox-entry/finance/%' then
  raise exception using message='ACCESS_DENIED';end if;
 if tg_op='DELETE' then return old;end if;
 generated=new.store='settings' and (new.record_id#>>'{}') like 'cashbox-entry/finance/%';
 if generated and (tg_op<>'INSERT' or new.revision<>1 or new.deleted_at is not null or not exists(
  select from wow_fin.journal j where j.workspace=new.workspace_id and j.actor=new.updated_by
   and ('cashbox-entry/finance/'||j.id::text)=(new.record_id#>>'{}') and new.payload=wow_fin.cash_mirror(j.workspace,j.id))) then raise exception using message='ACCESS_DENIED';end if;
 return new;
end $$;
drop trigger if exists wow_fin_mirror on public.wow_records;
create trigger wow_fin_mirror before insert or update or delete on public.wow_records for each row execute function wow_fin.guard_mirror();

create or replace function wow_fin.post(w uuid,u uuid,eid uuid,s text,k text,d date,info jsonb,postings jsonb,
 commodity text default null,weight numeric default 0,original uuid default null) returns uuid
language plpgsql set search_path='' as $$
declare leg jsonb;cur text;val numeric;mirror jsonb;rid jsonb;change_id bigint;
begin
 if eid is null or d is null or jsonb_array_length(postings) not between 1 and 2 then raise exception using message='INVALID_POSTING';end if;
 if commodity is not null and coalesce((select sum(grams) from wow_fin.journal where workspace=w and metal=commodity),0)+weight<0 then
  raise exception using message='INVALID_METAL_HOLDINGS';end if;
 insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,reversed_entry,metal,grams) values(w,eid,s,k,d,info,u,original,commodity,weight);
 for leg in select value from jsonb_array_elements(postings) loop
  if original is null then cur=wow_fin.box_currency(w,leg->>'box');
  else select b.currency into cur from wow_fin.boxes b where b.workspace=w and b.id=leg->>'box';end if;
  val=wow_fin.num(leg->>'amount');
  if cur is null or val is null or val=0 or val<>round(val,2) or abs(val)>999999999999.99 then raise exception using message='INVALID_POSTING';end if;
  if val<0 and (original is null or coalesce(current_setting('wow_fin.correcting',true),'')<>original::text) and wow_fin.balance(w,leg->>'box')+val<0 then raise exception using message='INVALID_INSUFFICIENT_BALANCE';end if;
  insert into wow_fin.legs values(w,eid,leg->>'box',cur,val);
 end loop;
 rid=to_jsonb('cashbox-entry/finance/'||eid::text);
 mirror=wow_fin.cash_mirror(w,eid);
 -- Private-only postings are already recorded atomically above. No malformed legacy rows or pushes.
 if mirror is null then return eid;end if;
 insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by)
 values(w,'settings',rid,mirror,1,u) returning wow_records.change_id into change_id;
 update public.wow_workspaces set data_revision=change_id where id=w;
 perform wow_fin.enqueue_cash(w,u,eid,mirror);
 return eid;
end $$;

-- Reopening even an earlier instalment would leave the claim settled against an unpaid slip.
create or replace function wow_fin.reward_locked(w uuid,k text,info jsonb) returns boolean language sql stable set search_path='' as $$
 select case when k='reward' then true when k='salary' then exists(
  select from wow_fin.slips sl where sl.workspace=w and sl.employee=(info->>'employee')::uuid
  and sl.period=((info->>'period')||'-01')::date and sl.active and sl.details ? 'rewardUsd')
 else false end
$$;

create or replace function wow_fin.reverse_entry(w uuid,u uuid,eid uuid,orig uuid,s text,d date,reason text) returns uuid language plpgsql set search_path='' as $$
declare j wow_fin.journal;legs jsonb;
begin
 select * into j from wow_fin.journal where workspace=w and id=orig and scope=s;
 if j.id is null or j.reversed_entry is not null or exists(select from wow_fin.journal where workspace=w and reversed_entry=orig) or d<j.day then
  raise exception using message='INVALID_REVERSAL';end if;
 if s='payroll' and wow_fin.reward_locked(w,j.kind,j.detail) then raise exception using message='INVALID_REWARD_REVERSAL';end if;
 if j.kind in ('salaryHold','releaseHold') then raise exception using message='INVALID_REVERSAL';end if;
 if j.kind='metalOpening' then
  if coalesce((select sum(grams) from wow_fin.journal where workspace=w and metal=j.metal),0)-j.grams<0 then raise exception using message='INVALID_METAL_HOLDINGS';end if;
  insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,reversed_entry,metal,grams)
  values(w,eid,s,'reversal',d,j.detail||jsonb_build_object('reason',reason,'originalKind',j.kind),u,orig,j.metal,-j.grams);return eid;end if;
 select jsonb_agg(jsonb_build_object('box',l.box,'amount',(-l.amount)::text) order by l.box) into legs from wow_fin.legs l where l.workspace=w and l.entry=orig;
 perform wow_fin.post(w,u,eid,s,'reversal',d,j.detail||jsonb_build_object('reason',reason,'originalKind',j.kind),legs,j.metal,-j.grams,orig);
 if j.scope='payroll' and j.kind='salary' and not exists(select from wow_fin.journal payout where payout.workspace=w and payout.kind='salary' and
   payout.detail->>'employee'=j.detail->>'employee' and payout.detail->>'period'=j.detail->>'period' and not exists(select from wow_fin.journal undo where undo.workspace=w and undo.reversed_entry=payout.id)) then
  update wow_fin.slips sl set active=false where sl.workspace=w and sl.employee=(j.detail->>'employee')::uuid and sl.period=((j.detail->>'period')||'-01')::date and sl.active
   and not exists(select from wow_fin.salary_holds h where h.workspace=w and h.employee=sl.employee and h.period=sl.period);
 end if;
 return eid;
end $$;

-- The period key is the first day of the anchor's month. Clamp both endpoints
-- independently so February never shifts the following March boundary.
create or replace function wow_fin.cycle_start(month_key date,anchor int) returns date
language sql immutable strict set search_path='' as $$
 select least(month_key+(anchor-1),(month_key+interval '1 month')::date-1)
$$;

create or replace function wow_fin.salary(w uuid,emp uuid,p date) returns jsonb language plpgsql stable set search_path='' as $$
declare profile jsonb; paid jsonb; model text;rate numeric; shifts numeric=0;hrs numeric=0; additions numeric=0;deductions numeric=0;
 advances numeric=0;base numeric;breakdown jsonb;settled numeric;last_payment uuid;anchor int;first_day date;after_last date;
 holds jsonb=wow_fin.held_summary(w,emp,p);
begin
 select s.details||jsonb_build_object('paid',true,'payment',s.entry) into paid from wow_fin.slips s where s.workspace=w and s.employee=emp and s.period=p and s.active;
 if paid is not null then
  -- Legacy frozen slips always covered a calendar month.
  paid=jsonb_build_object('cycleDay',1,'cycleFrom',p,'cycleTo',(p+interval '1 month')::date-1)||paid;
  select coalesce(-sum(l.amount),0),(array_agg(j.id order by j.created_at desc,j.id desc))[1] into settled,last_payment from wow_fin.journal j
  join wow_fin.legs l on l.workspace=j.workspace and l.entry=j.id where j.workspace=w and j.kind='salary' and j.detail->>'employee'=emp::text and j.detail->>'period'=to_char(p,'YYYY-MM')
  and not exists(select from wow_fin.journal undo where undo.workspace=w and undo.reversed_entry=j.id);
  settled=settled+(holds->>'released')::numeric;
  return paid||holds||jsonb_build_object('frozen',true,'paid',settled>=(paid->>'net')::numeric,'paidAmount',settled::text,
   'remaining',greatest(0,(paid->>'net')::numeric-settled-(holds->>'held')::numeric)::text,'payment',last_payment);
 end if;
 select r.profile into profile from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id=emp;
 if profile is null then raise exception using message='INVALID_EMPLOYEE';end if;
 anchor=coalesce((profile->>'cycleDay')::int,1);
 first_day=wow_fin.cycle_start(p,anchor);
 after_last=wow_fin.cycle_start((p+interval '1 month')::date,anchor);
 model=profile->>'model';rate=(profile->>'rate')::numeric;
 select coalesce(sum(case when kind in ('present','late') then 1 when kind='half' then 0.5 else 0 end),0),
  coalesce(sum((entry->>'hours')::numeric) filter(where kind in ('present','late','half')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind in ('piece','overtime','bonus')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind in ('absent','half','late','deduction')),0),
  coalesce(sum((entry->>'value')::numeric) filter(where kind='advance'),0)
 into shifts,hrs,additions,deductions,advances from wow_fin.attendance a
 where a.workspace=w and a.employee=emp and a.active and a.day>=first_day and a.day<after_last;
 select coalesce(jsonb_object_agg(b.kind,jsonb_build_object('count',b.n,'amount',b.total::text,'hours',b.hours::text,'quantity',b.qty::text)),'{}') into breakdown
 from (select a.kind,count(*) n,sum((entry->>'value')::numeric) total,sum((entry->>'hours')::numeric) hours,sum((entry->>'quantity')::numeric) qty
  from wow_fin.attendance a where a.workspace=w and a.employee=emp and a.active and a.day>=first_day and a.day<after_last group by a.kind) b;
 base=round(case model when 'monthly' then rate when 'daily' then rate*shifts when 'hourly' then rate*hrs else 0 end,2);
 return holds||jsonb_build_object('employee',emp,'name',profile->>'name','model',model,'currency',profile->>'currency','box',profile->'box',
 'cycleDay',anchor,'cycleFrom',first_day,'cycleTo',after_last-1,
 'period',to_char(p,'YYYY-MM'),'eligible',coalesce((profile->>'active')::boolean,false) and profile->>'status'='active' and
  (profile->>'start' is null or (profile->>'start')::date<after_last),
 'base',base::text,'additions',additions::text,'deductions',deductions::text,'advances',advances::text,
 'net',greatest(0,base+additions-deductions-advances)::text,'shortfall',greatest(0,deductions+advances-base-additions)::text,
 'days',shifts::text,'hours',hrs::text,'breakdown',breakdown,'paid',false,'frozen',false,'paidAmount','0.00','remaining',greatest(0,base+additions-deductions-advances)::text);
end $$;

-- Public section labels are frozen on a work entry, not looked up from today's employee profile.
create or replace function wow_fin.piece_labels(p jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
begin
 if p->>'selfPiecework' is null then return '{}'::jsonb;end if;
 if p->>'selfPiecework' in ('cnc','paint') then return jsonb_build_object('selfPiecework',p->'selfPiecework');end if;
 if p->>'selfPiecework'<>'custom' or jsonb_typeof(p->'sectionName') is distinct from 'string'
    or jsonb_typeof(p->'unitName') is distinct from 'string' or length(btrim(p->>'sectionName')) not between 1 and 80
    or length(btrim(p->>'unitName')) not between 1 and 40 or (p->>'sectionName') ~ '[[:cntrl:]]' or (p->>'unitName') ~ '[[:cntrl:]]'
 then raise exception using message='INVALID_FINANCE_INPUT';end if;
 return jsonb_build_object('selfPiecework','custom','sectionName',btrim(p->>'sectionName'),'unitName',btrim(p->>'unitName'));
end $$;

-- A piecework grant permits a small model picker only. Never project the
-- product payload, costing rows, model files, descriptions or pricing.
create or replace function wow_fin.piece_product_live(pid jsonb,p jsonb) returns boolean
language sql immutable set search_path='' as $$
 select case jsonb_typeof(pid)
   when 'string' then length(pid#>>'{}') between 1 and 180 and btrim(pid#>>'{}')=pid#>>'{}' and pid#>>'{}' !~ '[[:cntrl:]]'
   when 'number' then pid#>>'{}' ~ '^-?[0-9]+$' and abs((pid#>>'{}')::numeric)<=9007199254740991
   else false end
  and jsonb_typeof(p->'name')='string' and btrim(p->>'name')<>'' and p->>'name' !~ '[[:cntrl:]]'
  and coalesce(p->>'active','true')<>'false' and coalesce(p->>'archived','false')<>'true'
  and coalesce(p->>'deleted','false')<>'true' and coalesce(p->>'isDeleted','false')<>'true'
  and coalesce(p->>'status','') not in ('archived','deleted','inactive')
$$;

create or replace function wow_fin.piece_product(w uuid,pid jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare prod public.wow_records; materials jsonb; img text; picture text; header bytea; tag uuid;
begin
 select r.* into prod from public.wow_records r where r.workspace_id=w and r.store='products'
  and r.record_id=pid and r.deleted_at is null and wow_fin.piece_product_live(r.record_id,r.payload);
 if prod.record_id is null then raise exception using message='CONFLICT';end if;
 select coalesce(jsonb_agg(q.label order by q.seq),'[]'::jsonb) into materials from (
  select btrim(left(btrim(v->>'name'),120)) label,min(ord) seq from jsonb_array_elements(
   case when jsonb_typeof(prod.payload#>'{costing,materials}')='array' then prod.payload#>'{costing,materials}' else '[]'::jsonb end
  ) with ordinality t(v,ord) where jsonb_typeof(v->'name')='string' and btrim(v->>'name')<>'' and v->>'name' !~ '[[:cntrl:]]'
  group by 1 order by 2 limit 100) q;
 img=coalesce(nullif(prod.payload->>'image',''),prod.payload->>'imageUrl');
 if left(img,8)='wfmedia:' and length(img) between 9 and 188 then
  select r.payload->>'storagePath' into picture from public.wow_media_links l join public.wow_records r
   on r.workspace_id=l.workspace_id and r.store='media' and r.deleted_at is null and r.record_id#>>'{}'=l.media_key
   where l.workspace_id=w and l.store='products' and l.record_id=pid and l.media_key=substr(img,9)
    and r.payload->>'kind'='image' and jsonb_typeof(r.payload->'size')='number'
    and r.payload->>'size' ~ '^[1-9][0-9]{0,6}$' and r.payload->'size'<='8388608'::jsonb
    and r.payload->>'storagePath' ~ ('^'||w::text||'/'||encode(sha256(convert_to(r.record_id::text,'UTF8')),'hex')||'/[a-f0-9]{64}[.]'||
     case r.payload->>'contentType' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end||'$');
  if picture is not null and to_regclass('public.wow_gallery_assets') is not null then
   if exists(select from public.wow_gallery_assets g where g.path=picture and (g.lifecycle<>'active' or not g.ready)) then picture=null;end if;
  end if;
 elsif octet_length(img)<=524288 and img ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]{16,}={0,2}$'
    and length(split_part(img,',',2))%4=0 then
  header=decode(left(split_part(img,',',2),16),'base64');
  if (img like 'data:image/jpeg;%' and substr(header,1,3)=decode('ffd8ff','hex'))
   or (img like 'data:image/png;%' and substr(header,1,8)=decode('89504e470d0a1a0a','hex'))
   or (img like 'data:image/webp;%' and substr(header,1,4)=decode('52494646','hex') and substr(header,9,4)=decode('57454250','hex'))
  then picture=img;end if;
 end if;
 tag=wow_fin.derived(jsonb_build_array(w,pid,prod.revision,picture)::text);
 return jsonb_build_object('id',pid,'name',btrim(left(btrim(prod.payload->>'name'),180)),'workspaceId',w,
    'image',picture,'materials',materials,'productVersion',tag);
end $$;

create or replace function wow_fin.section_fields(p jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare f jsonb=p->'fields'; e jsonb; labels text[]='{}'; norm text;
begin
 if f is null then return jsonb_build_object('model','auto','photo',true,
   'materials',case when p->>'selfPiecework'='paint' then 'required' else 'hidden' end,'note','optional','extra','[]'::jsonb);end if;
 if jsonb_typeof(f) is distinct from 'object' or coalesce(f->>'model','') not in ('auto','hidden','optional','required')
   or coalesce(f->>'materials','') not in ('hidden','optional','required') or coalesce(f->>'note','') not in ('hidden','optional','required')
   or jsonb_typeof(f->'photo') is distinct from 'boolean' or (f->>'model'='hidden' and f->>'photo'='true')
   or jsonb_typeof(f->'extra') is distinct from 'array' then raise exception using message='INVALID_FINANCE_INPUT';end if;
 if f-array['model','materials','note','photo','extra']<>'{}' or jsonb_array_length(f->'extra')>8
   then raise exception using message='INVALID_FINANCE_INPUT';end if;
 for e in select value from jsonb_array_elements(f->'extra') loop
  norm=lower(regexp_replace(e->>'label','[[:space:]]+','','g'));
  if jsonb_typeof(e->'label') is distinct from 'string' or length(e->>'label') not between 1 and 60 or e->>'label'<>btrim(e->>'label')
   or e->>'label' ~ '[[:cntrl:]]' or norm='' or norm=any(labels) or coalesce(e->>'type','') not in ('number','text')
   or jsonb_typeof(e->'required') is distinct from 'boolean' or e-array['label','type','required']<>'{}'
   then raise exception using message='INVALID_FINANCE_INPUT';end if;
  labels=array_append(labels,norm);
 end loop;
 return f;
end $$;

create or replace function wow_fin.section_answers(fields jsonb,args jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare e jsonb; answer jsonb; val text; out_values jsonb='[]'; submitted jsonb=coalesce(args->'extraValues','[]'::jsonb);
begin
 if jsonb_typeof(submitted) is distinct from 'array' then raise exception using message='INVALID_FINANCE_INPUT';end if;
 if jsonb_array_length(submitted)>8 then raise exception using message='INVALID_FINANCE_INPUT';end if;
 for e in select value from jsonb_array_elements(fields->'extra') loop
  select v into answer from jsonb_array_elements(submitted) v where v->'label'=e->'label';
  if answer is null and e->>'required'='false' then continue;end if;
  val=btrim(answer->>'value');
  if jsonb_typeof(answer->'value') is distinct from 'string' or length(val) not between 1 and 240
    or val ~ '^[[:space:]]*$' or answer-array['label','value']<>'{}'
    or (e->>'type'='number' and val !~ '^(0|[1-9][0-9]{0,11})([.][0-9]{1,3})?$')
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
  out_values=out_values||jsonb_build_array(jsonb_build_object('label',e->'label','type',e->'type','value',val));
 end loop;
 if jsonb_array_length(submitted)<>jsonb_array_length(out_values) then raise exception using message='INVALID_FINANCE_INPUT';end if;
 return case when out_values='[]' then '{}'::jsonb else jsonb_build_object('extraValues',out_values) end;
end $$;

-- Old entries may have no model or consumption list. Corrections must use
-- the original model and per-piece quantities, even if the model was removed.
create or replace function wow_fin.work_details(p jsonb,qty integer) returns jsonb
language plpgsql immutable set search_path='' as $$
declare details jsonb='{}'; item jsonb; used jsonb='[]'; names text[]='{}'; label text; normalized text; kg text;
begin
 if p ?| array['productId','productName','productVersion','materials'] then
  if wow_fin.piece_product_live(p->'productId',jsonb_build_object('name',p->'productName')) is not true
    or length(p->>'productName')>180 or coalesce(p->>'productVersion','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$'
    or jsonb_typeof(p->'materials') is distinct from 'array' then raise exception using message='INVALID_FINANCE_INPUT';end if;
  if jsonb_array_length(p->'materials')>100 or exists(select from jsonb_array_elements(p->'materials') m
    where jsonb_typeof(m)<>'string' or length(btrim(m#>>'{}')) not between 1 and 120 or m#>>'{}' ~ '[[:cntrl:]]')
  then raise exception using message='INVALID_FINANCE_INPUT';end if;
  details=jsonb_build_object('productId',p->'productId','productName',p->'productName','productVersion',p->'productVersion','materials',p->'materials');
 end if;
 if p ? 'materialsUsed' then
  if jsonb_typeof(p->'materialsUsed') is distinct from 'array'
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
  if jsonb_array_length(p->'materialsUsed') not between 1 and 30 then raise exception using message='INVALID_FINANCE_INPUT';end if;
  for item in select value from jsonb_array_elements(p->'materialsUsed') loop
   label=btrim(item->>'name');kg=item->>'kgPerPiece';
   normalized=lower(regexp_replace(label,'[[:space:]]+','','g'));
   if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'name') is distinct from 'string'
     or length(label) not between 1 and 120 or label ~ '[[:cntrl:]]' or normalized='' or normalized=any(names)
     or jsonb_typeof(item->'kgPerPiece') is distinct from 'string' or kg !~ '^(0|[1-9][0-9]{0,5})([.][0-9]{1,3})?$'
     or kg !~ '[1-9]' then raise exception using message='INVALID_FINANCE_INPUT';end if;
   names=array_append(names,normalized);
   used=used||jsonb_build_array(jsonb_build_object('name',label,'kgPerPiece',kg,'totalKg',(kg::numeric*qty)::text));
  end loop;
  details=details||jsonb_build_object('materialsUsed',used);
 end if;
 if p ? 'extraValues' then
  if jsonb_typeof(p->'extraValues') is distinct from 'array' or jsonb_array_length(p->'extraValues')>8 then
   raise exception using message='INVALID_FINANCE_INPUT';end if;
  for item in select value from jsonb_array_elements(p->'extraValues') loop
   if jsonb_typeof(item->'label') is distinct from 'string' or length(item->>'label') not between 1 and 60
     or coalesce(item->>'type','') not in ('text','number') or jsonb_typeof(item->'value') is distinct from 'string'
     or length(item->>'value') not between 1 and 240 or item-array['label','type','value']<>'{}'
     or (item->>'type'='number' and item->>'value' !~ '^(0|[1-9][0-9]{0,11})([.][0-9]{1,3})?$')
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
  end loop;
  details=details||jsonb_build_object('extraValues',p->'extraValues');
 end if;
 return details;
end $$;

create or replace function wow_fin.attend(w uuid,u uuid,command uuid,r jsonb,remove_row boolean default false) returns void language plpgsql set search_path='' as $$
declare key uuid=(r->>'id')::uuid;old wow_fin.attendance;emp uuid;d date;k text;prof jsonb;val numeric=0;nominal numeric;
 hrs numeric;late numeric;qty numeric;rate numeric;cash text;advance uuid;shift boolean;period_key date;piece_rate numeric;work jsonb;
begin
 select * into old from wow_fin.attendance a where a.workspace=w and a.id=key;
 if coalesce(old.version,0)<>(r->>'version')::int or old.active=false or (remove_row and old.id is null) then raise exception using message='CONFLICT';end if;
 if remove_row then emp=old.employee;d=old.day;k=old.kind;
 else emp=(r->>'employee')::uuid;d=(r->>'day')::date;k=r->>'kind';end if;
 if old.id is not null and (old.employee<>emp or old.day<>d) then raise exception using message='INVALID_ATTENDANCE';end if;
 select profile into prof from wow_fin.resources where workspace=w and kind='employee' and id=emp;
 -- Only a leader's own complete work form creates a team piece. The public
 -- attendance path cannot supply these tags, including when converting a shift.
 if not remove_row then
  if old.kind='piece' then
   r=r-'teamLeaderId';
   if old.entry ? 'teamLeaderId' then r=r||jsonb_build_object('teamLeaderId',old.entry->'teamLeaderId');end if;
  elsif k='piece' and prof ? 'teamLeaderId' then
   if prof->'teamLeaderId' is distinct from to_jsonb(emp) or r->'teamLeaderId' is distinct from to_jsonb(emp)
      or not r ? 'selfPiecework' or old.id is not null then raise exception using message='ACCESS_DENIED';end if;
  elsif r ? 'teamLeaderId' then raise exception using message='INVALID_ATTENDANCE';end if;
 end if;
 if not remove_row and (old.entry ? 'selfPiecework' or r ? 'selfPiecework') then
  if k is distinct from 'piece' or coalesce(r->>'quantity','') !~ '^[1-9][0-9]{0,5}([.]0{1,3})?$' then
   raise exception using message='INVALID_ATTENDANCE';end if;
  if old.id is not null then
   if not (old.entry ? 'selfPiecework') or (r->>'unit' is not null and (r->>'unit')::numeric<>(old.entry->>'unit')::numeric)
   then raise exception using message='INVALID_ATTENDANCE';end if;
   r=(r-array['sectionName','unitName','selfPiecework','productId','productName','productVersion','materials','materialsUsed','extraValues'])
    ||wow_fin.piece_labels(old.entry)||wow_fin.work_details(old.entry,(r->>'quantity')::numeric::int)
    ||jsonb_build_object('_pieceAccount',old.entry->'_pieceAccount');
  else
   if prof->>'selfPiecework' is null or wow_fin.piece_labels(r)<>wow_fin.piece_labels(prof)
     or prof->>'rewardAccountId' is null or prof->>'model' is distinct from 'piece'
     or (r->>'unit')::numeric is distinct from (prof->>'rate')::numeric
     or (u::text<>prof->>'rewardAccountId' and current_setting('wow_fin.importing',true) is distinct from 'yes')
   then raise exception using message='ACCESS_DENIED';end if;
   work=wow_fin.work_details(r,(r->>'quantity')::numeric::int);
   if work->'materialsUsed' is distinct from r->'materialsUsed' then raise exception using message='INVALID_FINANCE_INPUT';end if;
   r=r||work||jsonb_build_object('_pieceAccount',prof->'rewardAccountId');
  end if;
 end if;
 period_key=date_trunc('month',d)::date;
 if d<wow_fin.cycle_start(period_key,coalesce((prof->>'cycleDay')::int,1)) then period_key=(period_key-interval '1 month')::date;end if;
 if exists(select from wow_fin.slips s where s.workspace=w and s.employee=emp and s.period=period_key and s.active) then
  raise exception using message='INVALID_PAID_PERIOD';end if;
 if old.advance_entry is not null then
  perform wow_fin.reverse_entry(w,u,wow_fin.derived(command::text||key::text||'undo'),old.advance_entry,'payroll',d,'Attendance correction');end if;
 if remove_row then update wow_fin.attendance set active=false,version=version+1,advance_entry=null where workspace=w and id=key;return;end if;
 if not coalesce((prof->>'active')::boolean,false) or prof->>'status' is distinct from 'active' or
    (prof->>'start' is not null and d<(prof->>'start')::date) then raise exception using message='INVALID_EMPLOYEE';end if;
 shift=k in ('present','half','absent','late');
 if shift and exists(select from wow_fin.attendance a where a.workspace=w and a.employee=emp and a.day=d and a.active and a.id<>key and a.kind in ('present','late','half','absent')) then
  raise exception using message='CONFLICT';end if;
 hrs=(r->>'hours')::numeric;late=(r->>'lateHours')::numeric;qty=(r->>'quantity')::numeric;rate=(prof->>'rate')::numeric;
 if hrs>24 or late>24 or (k='late' and late<=0) or (k='overtime' and hrs<=0) or (k='piece' and qty<=0) then raise exception using message='INVALID_ATTENDANCE';end if;
 if k in ('present','late','half') and hrs=0 then hrs=(prof->>'hours')::numeric*(case when k='half' then 0.5 else 1 end);end if;
 nominal=case prof->>'model' when 'monthly' then rate/(prof->>'days')::numeric/(prof->>'hours')::numeric when 'daily' then rate/(prof->>'hours')::numeric when 'hourly' then rate end;
 if k='piece' then
  piece_rate=coalesce((r->>'unit')::numeric,case when old.kind='piece' then (old.entry->>'unit')::numeric end);
  if piece_rate is null and old.kind='piece' then
   -- A rounded historical amount cannot safely supply an exact unit price.
   if qty is distinct from (old.entry->>'quantity')::numeric then raise exception using message='INVALID_ATTENDANCE';end if;
  else
   piece_rate=coalesce(piece_rate,case when prof->>'model'='piece' then rate end);
   if piece_rate is null or piece_rate<=0 then raise exception using message='INVALID_ATTENDANCE';end if;
   r=r||jsonb_build_object('unit',piece_rate::text);
  end if;
 end if;
 val=case k when 'absent' then case when prof->>'model'='monthly' then (prof->>'absence')::numeric else 0 end
  when 'half' then case when prof->>'model'='monthly' then rate/(prof->>'days')::numeric/2 else 0 end
  when 'late' then late*(prof->>'lateRate')::numeric
  when 'overtime' then hrs*coalesce(nullif((prof->>'overtimeRate')::numeric,0),nominal*(prof->>'multiplier')::numeric)
  when 'piece' then coalesce(qty*piece_rate,(old.entry->>'value')::numeric)
  when 'bonus' then (r->>'amount')::numeric when 'deduction' then (r->>'amount')::numeric when 'advance' then (r->>'amount')::numeric else 0 end;
 val=round(val,2);
 if val is null or val<0 or (k in ('overtime','piece','bonus','advance','deduction') and val<=0) then raise exception using message='INVALID_ATTENDANCE';end if;
 if k='advance' then
  cash=coalesce(r->>'box',prof->>'box');
  if wow_fin.box_currency(w,cash)<>prof->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
  advance=wow_fin.derived(command::text||key::text||'advance');
  perform wow_fin.post(w,u,advance,'payroll','advance',d,jsonb_build_object('employee',emp,'attendance',key),
    jsonb_build_array(jsonb_build_object('box',cash,'amount',-val)));
 end if;
 insert into wow_fin.attendance(workspace,id,employee,day,kind,version,entry,advance_entry) values(w,key,emp,d,k,coalesce(old.version,0)+1,
 r||jsonb_build_object('value',val::text,'hours',hrs::text,'currency',prof->>'currency'),advance)
 on conflict(workspace,id) do update set kind=excluded.kind,version=excluded.version,entry=excluded.entry,advance_entry=excluded.advance_entry;
end $$;

create or replace function wow_fin.payment_usd(p jsonb,i jsonb) returns numeric language sql immutable set search_path='' as $$
 select round(coalesce(wow_fin.num(p->>'amountUSD'),case when p->>'amountBasis'='USD' or coalesce(p->>'currency','USD')='USD' then wow_fin.num(p->>'amount')
 else wow_fin.num(p->>'amount')/nullif(coalesce(wow_fin.num(p->>k),wow_fin.num(p->'rates'->>k),wow_fin.num(i->>k),wow_fin.num(i->'rates'->>k)),0) end),2)
 from (select case upper(p->>'currency') when 'TL' then 'usdTry' when 'TRY' then 'usdTry' when 'EUR' then 'usdEur' when 'SYP' then 'usdSyp' end k) key $$;

create or replace function wow_fin.query_rows(w uuid,ctx jsonb,s text,b jsonb) returns setof jsonb language plpgsql stable set search_path='' as $$
declare tab text=b->>'tab';start_day date=(b->>'from')::date;end_day date=(b->>'to')::date;month_day date=coalesce(((b->>'period')||'-01')::date,date_trunc('month',current_date)::date);
 page_size integer=greatest(1,least(200,coalesce((b->>'limit')::int,50)))+1; page_start integer=greatest(0,coalesce((b->>'offset')::int,0));
begin
 if tab='boxes' then
  return query select x.profile||jsonb_build_object('id',x.id,'version',x.version,'balance',case when wow_fin.can(ctx,'finance.view') then coalesce(bal.balance,0)::text end)
   from wow_fin.boxes x left join(select c.box,round(sum(c.amount),2) balance from wow_fin.cash c where c.workspace=w and wow_fin.can(ctx,'finance.view') group by c.box) bal on bal.box=x.id
   where x.workspace=w order by x.currency,x.id limit page_size offset page_start;
 elsif tab='legacy' then
  if ctx->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',h.id,'version',h.version,'table',h.family,'sourceId',h.source_id,'name',coalesce(h.record->>'name',h.record->>'description',h.record->>'invoice_number',h.record->>'name_tr',h.record->>'metal_type'),
    'day',h.record->>'date','target',h.target) from wow_fin.legacy_rows h
   where h.workspace=w and h.scope=s and (b->>'legacyTable' is null or h.family=b->>'legacyTable')
   and position(lower(coalesce(b->>'search','')) in lower(h.record::text||' '||h.source_id::text))>0 order by h.family,h.source_id,h.id limit page_size offset page_start;
 elsif tab='barcodes' then
  return query select r.profile||jsonb_build_object('id',r.id,'kind','barcode','version',r.version) from wow_fin.resources r where r.workspace=w and r.kind='barcode'
   and position(lower(coalesce(b->>'search','')) in lower(r.profile::text))>0 order by r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='resources' then
  return query select visible.profile||jsonb_build_object('id',r.id,'kind',r.kind,'version',r.version)||
   case when r.kind='employee' and r.profile ? 'selfPiecework' then jsonb_build_object('fields',wow_fin.section_fields(r.profile))
    else '{}'::jsonb end||
   case when r.kind='employee' then jsonb_build_object('cycleDay',coalesce((r.profile->>'cycleDay')::int,1),
    'cycleLocked',exists(select from wow_fin.slips sl where sl.workspace=w and sl.employee=r.id))||wow_fin.held_summary(w,r.id,null) else '{}'::jsonb end
   from wow_fin.resources r cross join lateral (select case when ctx->'account'->>'role'='owner' then r.profile
    else r.profile-'rewardAccountId' end profile) visible where r.workspace=w and
  ((s='payroll' and r.kind='employee') or (s='finance' and r.kind in ('box','category','vendor'))) and (b->>'resource' is null or r.kind=b->>'resource')
  and position(lower(coalesce(b->>'search','')) in lower(visible.profile::text))>0 order by r.kind,r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='customers' then
  if not wow_fin.can(ctx,'customers.view') then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',r.record_id,'name',r.payload->>'name','phone',r.payload->>'phone','company',r.payload->>'company') from public.wow_records r
   where r.workspace_id=w and r.store='companies' and r.deleted_at is null and position(lower(coalesce(b->>'search','')) in lower(coalesce(r.payload->>'name','')))>0 order by r.payload->>'name',r.record_id limit page_size offset page_start;
 elsif tab='invoices' then
  if not wow_fin.can(ctx,'invoices.view') or not wow_fin.can(ctx,'payments.view') then raise exception using message='ACCESS_DENIED';end if;
  return query select jsonb_build_object('id',r.record_id,'reference',r.payload->>'invNo','customer',r.payload->>'companyName','companyId',r.payload->'companyId',
   'day',wow_fin.day(coalesce(r.payload->>'regDate',r.payload->>'date',r.payload->>'createdAt')),'due',d.due,'currency','USD','total',t.total::text,
   'paid',case when not p.unknown then f.paid::text end,'remaining',case when not p.unknown then (t.total-f.paid)::text end,
   'status',case when r.payload->>'deleted'='true' or r.payload->>'isDeleted'='true' or r.payload->>'voided'='true' or r.payload->>'cancelled'='true' or r.payload->>'canceled'='true' then 'void'
   when lower(r.payload->>'status') in ('cancelled','canceled','draft','void') then r.payload->>'status'
   when p.unknown or t.total is null then 'review' when f.paid>=t.total then 'paid' when d.due<current_date then 'overdue' else 'pending' end)
  from public.wow_records r cross join lateral(select wow_fin.num(coalesce(r.payload->>'grandTotal',r.payload->>'grandTotalUSD')) total,
   coalesce(wow_fin.num(coalesce(r.payload->>'depositUSD',r.payload->>'deposit')),0) deposit) t
  cross join lateral(select coalesce(wow_fin.day(r.payload->>'paymentDueDate'),wow_fin.day(r.payload->>'dueDate')) due) d
  cross join lateral(select coalesce(sum(z.usd),0) paid,coalesce(sum(z.usd) filter(where z.deposit),0) deposited,count(*) filter(where z.usd is null)>0 unknown
   from (select wow_fin.payment_usd(q.p,r.payload) usd,(q.p->>'isDeposit'='true' or q.p->>'kind'='deposit' or q.p->>'type'='deposit') deposit
   from wow_fin.payment_records q where q.workspace=w and q.p->'invoiceId'=r.record_id) z) p
  cross join lateral(select p.paid+case when t.deposit<0 then t.deposit else greatest(0,t.deposit-greatest(p.deposited,0)) end paid) f
  where r.workspace_id=w and r.store='invoices' and r.deleted_at is null and (b->'party' is null or b->'party'='null' or b->'party'->'id'=r.payload->'companyId')
  order by r.payload->>'regDate' desc nulls last,r.record_id limit page_size offset page_start;
 elsif tab='statement' then
  return query with cash as (
   select c.*,case when c.scope in ('finance','wow') or wow_fin.can(ctx,c.scope||'.view') then c.detail else '{}'::jsonb end visible
   from wow_fin.cash c where c.workspace=w and (s='finance' or c.scope=s)
    and (b->>'box' is null or c.box=b->>'box') and (b->>'currency' is null or c.currency=b->>'currency') and (end_day is null or c.day<=end_day)
  ), match as (
   select c.* from cash c where (b->'party' is null or b->'party'='null' or c.visible->'party'=b->'party') and (b->>'employee' is null or c.visible->>'employee'=b->>'employee')
  ), lines as (
   select m.currency,start_day as day,'' id,'' box,'openingBalance' kind,'' description,'' reference,sum(m.amount) amount from match m
    where m.day<start_day group by m.currency
   union all select m.currency,m.day,m.entry,m.box,m.kind,coalesce(m.visible->>'description',m.visible->>'note',''),coalesce(m.visible->>'reference',''),m.amount
    from match m where start_day is null or m.day>=start_day
  ), running as (
   select l.*,sum(l.amount) over(partition by l.currency order by l.day nulls last,l.id,l.box rows unbounded preceding) balance from lines l
  ) select jsonb_build_object('id',r.id,'day',r.day,'kind',r.kind,'description',r.description,'reference',r.reference,'box',r.box,'currency',r.currency,
    'inflow',case when r.kind<>'openingBalance' then greatest(0,r.amount)::text end,'outflow',case when r.kind<>'openingBalance' then greatest(0,-r.amount)::text end,'balance',r.balance::text)
    from running r order by r.currency,r.day nulls last,r.id,r.box limit page_size offset page_start;
 elsif tab in ('ledger','reports') then
  return query with filtered as (
   select x.*,case when x.scope in ('finance','wow') or wow_fin.can(ctx,x.scope||'.view') then x.detail else '{}'::jsonb end visible
   from (select c.* from wow_fin.cash c where c.workspace=w union all
    select j.workspace,j.id::text,j.scope,j.kind,j.day,null::text,null::text,null::numeric,j.detail||jsonb_build_object('grams',j.grams::text,'metal',j.metal),j.reversed_entry::text
    from wow_fin.journal j where j.workspace=w and s='metals' and j.scope='metals' and not exists(select from wow_fin.legs l where l.workspace=w and l.entry=j.id)
   ) x where x.workspace=w and (s='finance' or x.scope=s)
   and (start_day is null or x.day>=start_day) and (end_day is null or x.day<=end_day)
   and (b->>'box' is null or x.box=b->>'box') and (b->>'currency' is null or x.currency=b->>'currency') and (coalesce(b->>'kind','')='' or x.kind=b->>'kind')
  ), matching as (
   select f.* from filtered f where (b->>'category' is null or f.visible->>'category'=b->>'category') and
   (b->'party' is null or b->'party'='null' or f.visible->'party'=b->'party') and (b->>'employee' is null or f.visible->>'employee'=b->>'employee')
   and (b->>'metal' is null or f.visible->>'metal'=b->>'metal') and position(lower(coalesce(b->>'search','')) in lower(f.visible::text||' '||f.entry))>0
  ), result as (
   select f.day sort_day,f.entry sort_id,f.box sort_box,(f.visible||jsonb_build_object('id',f.entry,'scope',f.scope,'kind',f.kind,'day',f.day,'box',f.box,'currency',f.currency,
    'amount',f.amount::text,'reversed',f.reversed_entry is not null or exists(select from wow_fin.journal j where j.workspace=w and j.reversed_entry::text=f.entry))
    ||case when f.scope='payroll' and wow_fin.can(ctx,'payroll.view') and wow_fin.reward_locked(w,f.kind,f.visible)
       then '{"rewardLocked":true}'::jsonb else '{}'::jsonb end
    ||case when f.scope='payroll' and f.kind='releaseHold' then '{"holdLocked":true}'::jsonb else '{}'::jsonb end) item from matching f where tab='ledger'
   union all select date_trunc('month',f.day)::date,'',f.box,jsonb_build_object('month',to_char(f.day,'YYYY-MM'),'box',f.box,'currency',f.currency,
    'category',f.visible->>'category','kind',f.kind,'inflow',coalesce(sum(f.amount) filter(where f.amount>0),0)::text,
    'outflow',coalesce(-sum(f.amount) filter(where f.amount<0),0)::text,'net',sum(f.amount)::text,'count',count(*))
   from matching f where tab='reports' group by date_trunc('month',f.day)::date,to_char(f.day,'YYYY-MM'),f.box,f.currency,f.visible->>'category',f.kind
  ) select result.item from result order by sort_day desc nulls last,sort_id,sort_box,item::text limit page_size offset page_start;
 elsif tab in ('quotes','fx') then
  return query select jsonb_build_object('id',q.id,'base',q.base,'counter',q.counter,'rate',q.rate::text,'at',q.observed,'source',q.source,
    'method',q.method,'unit',q.unit,'raw',q.raw::text,'stale',q.observed<now()-interval '3 days')
   from wow_fin.quotes q where q.workspace=w and (s='metals' and tab<>'fx')=(q.base in ('gold','silver')) and (b->>'base' is null or q.base=b->>'base')
   and (b->>'currency' is null or q.counter=b->>'currency') and (start_day is null or q.observed::date>=start_day) and (end_day is null or q.observed::date<=end_day) order by q.observed desc,q.recorded desc,q.id limit page_size offset page_start;
 elsif tab='holdings' then
  return query select jsonb_build_object('metal',m,'grams',coalesce(hold.grams,0)::text,'valuations',coalesce(val.items,'[]'::jsonb))
  from unnest(array['gold','silver']) m cross join lateral (select sum(j.grams) grams from wow_fin.journal j where j.workspace=w and j.metal=m) hold
  cross join lateral(select jsonb_agg(jsonb_build_object('currency',q.counter,'rate',q.rate::text,'value',round(coalesce(hold.grams,0)*q.rate,2)::text,
    'at',q.observed,'source',q.source,'method',q.method,'stale',q.observed<now()-interval '3 days') order by q.counter) items
   from (select distinct on(q.counter) q.* from wow_fin.quotes q where q.workspace=w and q.base=m order by q.counter,q.observed desc,q.recorded desc,q.id) q) val order by m limit page_size offset page_start;
 elsif tab='attendance' then
  return query select (a.entry-'_pieceAccount')||jsonb_build_object('id',a.id,'version',a.version,'name',r.profile->>'name') from wow_fin.attendance a join wow_fin.resources r on r.workspace=w and r.kind='employee' and r.id=a.employee
  where a.workspace=w and a.active and (b->>'employee' is null or a.employee=(b->>'employee')::uuid)
  and (b->>'period' is null or (a.day>=wow_fin.cycle_start(month_day,coalesce((r.profile->>'cycleDay')::int,1))
   and a.day<wow_fin.cycle_start((month_day+interval '1 month')::date,coalesce((r.profile->>'cycleDay')::int,1))))
  and (start_day is null or a.day>=start_day) and (end_day is null or a.day<=end_day) order by a.day desc,r.profile->>'name',a.id limit page_size offset page_start;
 elsif tab='slips' then
  return query select wow_fin.salary(w,r.id,month_day) from wow_fin.resources r where r.workspace=w and r.kind='employee' and (b->>'employee' is null or r.id=(b->>'employee')::uuid) order by r.profile->>'name',r.id limit page_size offset page_start;
 elsif tab='audit' then
  return query select jsonb_build_object('id',r.id,'action',r.action,'actor',a.name,'at',r.at,'scope',s) from wow_fin.receipts r join public.wow_accounts a on a.id=r.actor
   where r.workspace=w and r.scope=s and (start_day is null or r.at::date>=start_day) and (end_day is null or r.at::date<=end_day) order by r.seq desc limit page_size offset page_start;
 else raise exception using message='INVALID_FINANCE_QUERY';end if;
end $$;

create or replace function wow_fin.reward_account_active(w uuid,aid uuid) returns boolean language plpgsql stable set search_path='' as $$
begin
 if to_regclass('public.wow_platform_owners') is not null then
  if exists(select from public.wow_platform_owners f where f.user_id=aid and f.active) then return false;end if;
 end if;
 return exists(select from public.wow_accounts a where a.workspace_id=w and a.id=aid
  and a.role not in ('owner','customer') and a.status='active' and a.deleted_at is null
  and (a.expires_at is null or a.expires_at>now()));
end $$;

-- Finance may be installed before the optional worker rewards module.
create or replace function wow_fin.reward_requests(w uuid) returns jsonb language plpgsql stable set search_path='' as $$
begin
 if to_regprocedure('wow_rewards.pending(uuid)') is null then return '[]'::jsonb;end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('claimId',q.item->'claimId','accountId',q.item->'accountId',
  'name',q.item->'name','amountUsd',q.item->'amountUsd','points',q.item->'points','requestedAt',q.item->'requestedAt',
  'employee',r.id) order by q.ord),'[]'::jsonb)
  from jsonb_array_elements(wow_rewards.pending(w)) with ordinality q(item,ord)
  left join wow_fin.resources r on r.workspace=w and r.kind='employee' and r.profile->>'rewardAccountId'=q.item->>'accountId');
end $$;

-- A manager doing this work cannot edit their own payroll or use a
-- teammate's payroll to circumvent the single-payee rule. Former workers
-- stay excluded from corrections to their own historical employment.
create or replace function wow_fin.own_piecework(w uuid,u uuid,emp uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id=emp
   and r.profile ? 'selfPiecework' and r.profile->>'rewardAccountId'=u::text)
 or exists(select from wow_fin.resources r join wow_fin.resources actor
   on actor.workspace=r.workspace and actor.kind='employee'
    and actor.profile->>'teamLeaderId'=r.profile->>'teamLeaderId'
   where r.workspace=w and r.kind='employee' and r.id=emp and actor.profile->>'rewardAccountId'=u::text)
 or exists(select from wow_fin.attendance a where a.workspace=w and a.employee=emp
   and a.kind='piece' and a.entry ? 'selfPiecework' and a.entry->>'_pieceAccount'=u::text)
$$;

create or replace function wow_fin.worker_item(p jsonb) returns jsonb language sql immutable set search_path='' as $$
 select wow_fin.piece_labels(p)||wow_fin.work_details(p,(p->>'quantity')::numeric::int)
  ||case when p ? 'teamLeaderId' then jsonb_build_object('teamLeaderId',p->'teamLeaderId') else '{}'::jsonb end
  ||jsonb_build_object('id',p->'id','day',p->'day','quantity',p->'quantity',
    'unit',p->'unit','value',p->'value','currency',p->'currency','note',p->'note')
$$;

-- Separate worker calls from the payroll list/edit grants. Reuse attendance, its
-- period lock, the canonical archive format, and the workspace command receipt.
create or replace function wow_fin.worker_piecework(act text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 u uuid=(p->>'userId')::uuid; sid uuid=(p->>'sessionId')::uuid; writing boolean=act='workerPiecework.record';
 ctx jsonb; w uuid; emp wow_fin.resources; prof jsonb; ticket uuid; command uuid; row_data jsonb; answer jsonb;
 previous wow_fin.receipts; args jsonb=p-array['userId','sessionId','app','commandId']; history jsonb;
 capture_day_utc date=(now() at time zone 'UTC')::date; permit_id uuid; capture_date date;
 fields jsonb; available boolean; needs_product boolean; selected jsonb; picker jsonb; search_term text; start_at int;
begin
 ctx=public.wow_actor(u,sid,null,writing,writing);
 w=(ctx->>'workspaceId')::uuid;
 if coalesce(p->>'app','') not in ('chat','accounting','showroom','mark')
    or to_regprocedure('wow_apps.permitted(uuid,text)') is null then raise exception using message='ACCESS_DENIED';end if;
 if not wow_apps.permitted(u,p->>'app') then raise exception using message='ACCESS_DENIED';end if;
 if (not writing and p ? 'commandId') or (act='workerPiecework.summary' and args<>'{}'::jsonb)
  then raise exception using message='INVALID_FINANCE_INPUT';end if;
 select * into emp from wow_fin.resources e where e.workspace=w and e.kind='employee' and e.profile->>'rewardAccountId'=u::text;
 prof=emp.profile;
 if emp.id is null or prof->>'selfPiecework' is null or prof->>'model' is distinct from 'piece'
   or (prof ? 'teamLeaderId' and prof->'teamLeaderId' is distinct from to_jsonb(emp.id))
   or prof->>'active' is distinct from 'true' or prof->>'status' is distinct from 'active'
   or coalesce((prof->>'start')::date,current_date)>current_date+1
   or not wow_fin.reward_account_active(w,u) or coalesce(wow_fin.num(prof->>'rate'),0)<=0 then
  if act<>'workerPiecework.summary' then raise exception using message='ACCESS_DENIED';end if;
  return '{"enabled":false}'::jsonb;
 end if;
 fields=wow_fin.section_fields(prof);
 if act in ('workerPiecework.product','workerPiecework.products') and fields->>'model'='hidden' then
  raise exception using message='ACCESS_DENIED';end if;
 if act='workerPiecework.products' then
  search_term=lower(btrim(coalesce(args->>'search','')));start_at=coalesce((args->>'offset')::int,0);
  if args-array['search','offset']<>'{}' or length(search_term)>100 or start_at not between 0 and 10000000
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.record_id,'name',q.label,'barcode',q.code) order by q.is_exact desc,q.record_id),'[]'::jsonb)
   into picker from (
    select r.record_id,t.label,t.code,(search_term<>'' and lower(t.code)=search_term) as is_exact from public.wow_records r cross join lateral (
     select btrim(left(btrim(r.payload->>'name'),180)) label,
       case when jsonb_typeof(r.payload->'barcode') in ('number','string') and r.payload->>'barcode' !~ '[[:cntrl:]]'
        then left(btrim(r.payload->>'barcode'),180) else '' end code) t
    where r.workspace_id=w and r.store='products' and r.deleted_at is null and wow_fin.piece_product_live(r.record_id,r.payload)
     and (search_term='' or position(search_term in lower(t.label))>0 or position(search_term in lower(t.code))>0)
    order by is_exact desc,r.record_id limit 26 offset start_at) q;
  return jsonb_build_object('items',case when jsonb_array_length(picker)>25 then picker-25 else picker end,
    'more',jsonb_array_length(picker)>25);
 elsif act='workerPiecework.product' then
  if args-'productId'<>'{}' or not args ? 'productId' then raise exception using message='INVALID_FINANCE_INPUT';end if;
  selected=wow_fin.piece_product(w,args->'productId');
  if fields->>'photo'='false' then selected=selected||'{"image":null}';end if;
  if fields->>'materials'='hidden' then selected=selected||'{"materials":[]}';end if;
  return selected;
 end if;
 ticket=wow_fin.derived(jsonb_build_array(w,u,emp.id,emp.version,prof->'currency',prof->'rate',wow_fin.piece_labels(prof),fields)::text);
 available=fields->>'model'<>'hidden' and exists(select from public.wow_records r where r.workspace_id=w and r.store='products'
  and r.deleted_at is null and wow_fin.piece_product_live(r.record_id,r.payload));
 needs_product=fields->>'model'='required' or (fields->>'model'='auto' and available);
 if not writing then
  select coalesce(jsonb_agg(wow_fin.worker_item(q.entry) order by q.day desc,q.seq desc),'[]'::jsonb) into history from (
   select a.day,r.seq,a.entry from wow_fin.attendance a join wow_fin.receipts r on r.workspace=a.workspace and r.id=a.id
   where a.workspace=w and a.employee=emp.id and a.active and a.kind='piece'
     and a.entry ? 'selfPiecework' and a.entry->>'_pieceAccount'=u::text
   order by a.day desc,r.seq desc limit 30) q;
  select c.permit into permit_id from wow_fin.capture_windows c where c.workspace=w and c.actor=u
    and c.price_version=ticket and c.capture_day=capture_day_utc;
  if permit_id is null then
   insert into wow_fin.capture_windows(workspace,actor,price_version,capture_day) values(w,u,ticket,capture_day_utc)
     on conflict do nothing;
   select c.permit into permit_id from wow_fin.capture_windows c where c.workspace=w and c.actor=u
     and c.price_version=ticket and c.capture_day=capture_day_utc;
  end if;
  return jsonb_build_object('offlineVersion',permit_id,'captureDay',capture_day_utc)||wow_fin.piece_labels(prof)||
    case when prof ? 'teamLeaderId' then jsonb_build_object('teamLeaderId',emp.id,'teamSize',
     (select count(*) from wow_fin.resources e where e.workspace=w and e.kind='employee'
       and e.profile->>'teamLeaderId'=emp.id::text and e.profile @> wow_fin.piece_labels(prof)
       and e.profile->>'active'='true' and e.profile->>'status'='active'
       and wow_fin.reward_account_active(w,(e.profile->>'rewardAccountId')::uuid))) else '{}'::jsonb end
    ||jsonb_build_object('enabled',true,'version',ticket,'rate',prof->>'rate',
    'fields',fields,'productsAvailable',available,'productRequired',needs_product,
    'currency',prof->>'currency','items',history);
 end if;
 command=(p->>'commandId')::uuid;
 if command is null or args-array['day','quantity','note','version','productId','productVersion','materialsUsed','extraValues']<>'{}'::jsonb
    or jsonb_typeof(args->'quantity') is distinct from 'number' or args->>'quantity' !~ '^[1-9][0-9]{0,5}$'
    or coalesce(args->>'day','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or jsonb_typeof(args->'note') is distinct from 'string' or length(args->>'note')>500
    or jsonb_typeof(args->'version') is distinct from 'string' then raise exception using message='INVALID_FINANCE_INPUT';end if;
 select * into previous from wow_fin.receipts r where r.workspace=w and r.id=command;
 if previous.id is not null then
  if previous.actor<>u or previous.action<>'payroll.attendance' or previous.result->'pieceworkRequest' is distinct from args
    or previous.request#>>'{rows,0,employee}' is distinct from emp.id::text then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  return previous.result->'item';
 end if;
 capture_date=(args->>'day')::date;
 if args->>'version' is distinct from ticket::text then
  if not exists(select from wow_fin.capture_windows c where c.workspace=w and c.actor=u and c.price_version=ticket
    and c.capture_day between capture_date-1 and capture_date+1 and c.permit::text=args->>'version')
    then raise exception using message='CONFLICT';end if;
 elsif capture_date<capture_day_utc-1 then raise exception using message='INVALID_ATTENDANCE';end if;
 if capture_date>capture_day_utc+1 or capture_date<(prof->>'start')::date then
  raise exception using message='INVALID_ATTENDANCE';end if;
 if (fields->>'note'='required' and args->>'note' ~ '^[[:space:]]*$')
    or (fields->>'note'='hidden' and args->>'note'<>'')
    or (fields->>'materials'='required' and not args ? 'materialsUsed')
    or (fields->>'materials'='hidden' and args ? 'materialsUsed')
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
 row_data=wow_fin.piece_labels(prof)||jsonb_build_object('id',command,'employee',emp.id,'version',0,'kind','piece',
  'day',args->>'day','quantity',args->>'quantity','unit',prof->>'rate','note',args->>'note',
  'hours','0','lateHours','0','amount',null,'box',null)||wow_fin.section_answers(fields,args);
 if prof ? 'teamLeaderId' then row_data=row_data||jsonb_build_object('teamLeaderId',emp.id);end if;
 if args ?| array['productId','productVersion'] then
  if fields->>'model'='hidden' then raise exception using message='ACCESS_DENIED';end if;
  selected=wow_fin.piece_product(w,args->'productId');
  if args->'productVersion' is distinct from selected->'productVersion' then raise exception using message='CONFLICT';end if;
  row_data=row_data||jsonb_build_object('productId',selected->'id','productName',selected->'name','productVersion',selected->'productVersion',
    'materials',case when fields->>'materials'='hidden' then '[]'::jsonb else selected->'materials' end);
 elsif needs_product then raise exception using message='CONFLICT';end if;
 if args ? 'materialsUsed' then
  row_data=row_data||wow_fin.work_details(jsonb_build_object('materialsUsed',args->'materialsUsed'),(args->>'quantity')::int);
  if exists(select from jsonb_array_elements(args->'materialsUsed') m where m-array['name','kgPerPiece']<>'{}')
   then raise exception using message='INVALID_FINANCE_INPUT';end if;
 end if;
 perform wow_fin.attend(w,u,command,row_data);
 select wow_fin.worker_item(a.entry)
  into answer from wow_fin.attendance a where a.workspace=w and a.id=command;
 insert into wow_fin.receipts(workspace,id,scope,action,request,result,actor)
  values(w,command,'payroll','payroll.attendance',jsonb_build_object('rows',jsonb_build_array(row_data)),
   jsonb_build_object('count',1,'pieceworkRequest',args,'item',answer),u);
 insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details)
  values(w,u,'payroll',command::text,act,'{"module":"payroll"}'::jsonb);
 return answer;
end $$;

-- One workspace lock protects roster changes, price selection, duplicate
-- checks and reversals. The owner's archive is independent of current grants.
create or replace function wow_fin.team_payroll(act text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 u uuid=(p->>'userId')::uuid; sid uuid=(p->>'sessionId')::uuid; writing boolean=act='workerPiecework.teamRecord';
 ctx jsonb; w uuid; reviewing boolean; boss wow_fin.resources; section_key jsonb; cur text; assigned boolean;
 first_day date=wow_fin.day((p->>'period')||'-01'); next_month date; today date=(now() at time zone 'UTC')::date;
 roster jsonb='{}'; person jsonb; emp uuid=(p->>'employeeId')::uuid; acct uuid; ticket uuid; latest bigint;
 command uuid=(p->>'commandId')::uuid; args jsonb=p-array['userId','sessionId','app','commandId']; previous wow_fin.team_ledger;
 d date=wow_fin.day(p->>'day'); k text=p->>'kind'; mode text; price numeric; qty int; val numeric=0; reversed uuid;
 members jsonb; items jsonb; offline_items jsonb; production numeric; lead_name text;
begin
 ctx=public.wow_actor(u,sid,null,writing,writing);
 w=(ctx->>'workspaceId')::uuid;
 reviewing=ctx#>>'{account,role}'='owner';
 if coalesce(p->>'app','') not in ('chat','accounting','showroom','mark')
    or to_regprocedure('wow_apps.permitted(uuid,text)') is null then raise exception using message='ACCESS_DENIED';end if;
 if wow_apps.permitted(u,p->>'app') is not true or (reviewing and (writing or p->>'leaderId' is null))
   or (not reviewing and p->>'leaderId' is not null) then raise exception using message='ACCESS_DENIED';end if;
 if first_day is null or first_day<date '1900-01-01' or length(p->>'period')<>7
   or (not writing and (command is not null or args-array['period','leaderId','employeeId']<>'{}'::jsonb))
   then raise exception using message='INVALID_FINANCE_INPUT';end if;
 next_month=(first_day+interval '1 month')::date;
 if reviewing then
  select * into boss from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id=(p->>'leaderId')::uuid;
 else
  select * into boss from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.profile->>'rewardAccountId'=u::text;
 end if;
 section_key=wow_fin.piece_labels(boss.profile);
 assigned=coalesce(boss.profile->>'teamLeaderId'=boss.id::text and section_key<>'{}'::jsonb,false);
 if boss.id is null or (not reviewing and (not assigned or boss.profile->>'model' is distinct from 'piece'
   or boss.profile->>'active' is distinct from 'true' or boss.profile->>'status' is distinct from 'active'
   or (boss.profile->>'start')::date>today+1 or not wow_fin.reward_account_active(w,u)
   or coalesce(wow_fin.num(boss.profile->>'rate'),0)<=0)) then raise exception using message='ACCESS_DENIED';end if;
 cur=boss.profile->>'currency';lead_name=boss.profile->>'name';
 if reviewing then
  -- If the leader was moved, the old month retains its own currency and names.
  select l.currency,l.leader_name into cur,lead_name from wow_fin.team_ledger l
    where l.workspace=w and l.leader=boss.id and l.day>=first_day and l.day<next_month order by l.day desc,l.seq desc limit 1;
  if not found then
   if not assigned and not exists(select from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id)
    and not exists(select from wow_fin.attendance a where a.workspace=w and a.employee=boss.id and a.entry->>'teamLeaderId'=boss.id::text)
    then raise exception using message='ACCESS_DENIED';end if;
   cur=boss.profile->>'currency';lead_name=boss.profile->>'name';
  end if;
 end if;
 if assigned and cur=boss.profile->>'currency' then
  select coalesce(jsonb_object_agg(r.id,jsonb_build_object('name',r.profile->>'name','version',r.version,
   'account',r.profile->>'rewardAccountId','start',r.profile->>'start','active',coalesce(
     r.profile->>'active'='true' and r.profile->>'status'='active' and r.profile->>'model'='piece'
     and coalesce((r.profile->>'start')::date,today)<=today+1
     and wow_fin.reward_account_active(w,(r.profile->>'rewardAccountId')::uuid),false))),'{}'::jsonb)
   into roster from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id<>boss.id
     and r.profile->>'teamLeaderId'=boss.id::text and r.profile @> section_key;
 end if;
 select l.seq into latest from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id order by l.seq desc limit 1;
 select coalesce(sum((a.entry->>'value')::numeric),0.00) into production from wow_fin.attendance a where a.workspace=w
   and a.employee=boss.id and a.day>=first_day and a.day<next_month and a.active and a.kind='piece'
   and a.entry->>'teamLeaderId'=boss.id::text and a.entry->>'currency'=cur
   and (reviewing or (a.entry->>'_pieceAccount'=u::text and a.entry @> section_key));
 ticket=wow_fin.derived(jsonb_build_array(w,boss.id,boss.version,p->>'period',roster,latest,production)::text);
 if writing then
  person=roster->emp::text;
  acct=(person->>'account')::uuid;
  if acct is null or acct=u or person->>'active' is distinct from 'true' then raise exception using message='ACCESS_DENIED';end if;
  if command is null or coalesce(k,'') not in ('rate','earn','payment','advance','void')
    or args-array['period','employeeId','version','day','note','kind']-
      (case k when 'rate' then array['model','rate'] when 'earn' then array['quantity']
       when 'void' then array['targetId'] else array['amount'] end)<>'{}'::jsonb
    or jsonb_typeof(p->'note') is distinct from 'string' or length(p->>'note')>500
    or d is null or length(p->>'day')<>10 or d<first_day or d>=next_month or d>today+1
    or d<(person->>'start')::date or d<(boss.profile->>'start')::date
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
  -- Check idempotency after current authorization but before the version:
  -- the original write necessarily changed that version.
  select * into previous from wow_fin.team_ledger l where l.workspace=w and l.id=command;
  if found then
   if previous.actor<>u or previous.leader<>boss.id or previous.beneficiary<>acct
     or previous.section<>section_key or previous.currency<>cur or previous.request<>args
    then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
   return jsonb_build_object('id',command);
  end if;
  if p->>'version' is distinct from ticket::text then raise exception using message='CONFLICT';end if;
  if exists(select from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id and l.day>=first_day
    and l.day<next_month and l.currency<>cur) then raise exception using message='INVALID_CURRENCY';end if;
  if k in ('rate','payment','advance') then
   if jsonb_typeof(case when k='rate' then p->'rate' else p->'amount' end) is distinct from 'string'
     or coalesce(p->>'rate',p->>'amount','') !~ '^(0|[1-9][0-9]{0,9})([.][0-9]{1,2})?$'
    then raise exception using message='INVALID_FINANCE_INPUT';end if;
   val=coalesce(p->>'rate',p->>'amount')::numeric;
   if val<=0 then raise exception using message='INVALID_FINANCE_INPUT';end if;
   if k='rate' then
    mode=p->>'model';price=val;val=0;
    if coalesce(mode,'') not in ('monthly','daily','piece') then raise exception using message='INVALID_FINANCE_INPUT';end if;
   end if;
  elsif k='earn' then
   select l.model,l.rate into mode,price from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id
    and l.employee=emp and l.kind='rate' and l.actor=u and l.beneficiary=acct and l.currency=cur and l.section=section_key
    and l.day<=d order by l.day desc,l.seq desc limit 1;
   if price is null or jsonb_typeof(p->'quantity') is distinct from 'number' or p->>'quantity' !~ '^[1-9][0-9]{0,5}$'
    or (mode<>'piece' and p->>'quantity'<>'1') then raise exception using message='INVALID_FINANCE_INPUT';end if;
   qty=(p->>'quantity')::int;val=qty*price;
   if mode in ('monthly','daily') and exists(select from wow_fin.team_ledger l
     where l.workspace=w and l.leader=boss.id and l.employee=emp and l.kind='earn' and l.model=mode
      and l.day>=first_day and l.day<next_month and (mode='monthly' or l.day=d)
      and not exists(select from wow_fin.team_ledger x where x.workspace=w and x.target=l.id))
     then raise exception using message='CONFLICT';end if;
  else
   select * into previous from wow_fin.team_ledger l where l.workspace=w and l.id=(p->>'targetId')::uuid
    and l.leader=boss.id and l.employee=emp and l.actor=u and l.beneficiary=acct and l.currency=cur and l.section=section_key
    and l.day>=first_day and l.day<next_month and l.kind in ('earn','payment','advance');
   if not found or exists(select from wow_fin.team_ledger x where x.workspace=w and x.target=previous.id)
    then raise exception using message='CONFLICT';end if;
   reversed=previous.id;val=previous.amount;mode=previous.model;price=previous.rate;qty=previous.quantity;
  end if;
  insert into wow_fin.team_ledger(workspace,id,leader,employee,actor,beneficiary,leader_name,employee_name,
    section,currency,day,kind,model,rate,quantity,amount,target,request)
   values(w,command,boss.id,emp,u,acct,lead_name,person->>'name',section_key,cur,d,k,mode,price,qty,val,reversed,args);
  return jsonb_build_object('id',command);
 end if;
 -- Keep a former member's account visible to the owner only. A newly
 -- linked account cannot inherit the former worker's rate or statement.
 with movements as (
  select l.employee,l.beneficiary,l.employee_name,l.actor,l.section,l.seq,l.id,l.day,l.kind,l.model,l.rate,
    l.quantity,l.amount,l.target,l.request->'note' as note,x.id is not null as cancelled from wow_fin.team_ledger l
   left join wow_fin.team_ledger x on x.workspace=l.workspace and x.target=l.id
   where l.workspace=w and l.leader=boss.id and l.currency=cur and l.day>=first_day and l.day<next_month
     and (reviewing or (l.actor=u and l.section=section_key and roster->l.employee::text->>'account'=l.beneficiary::text))
 ), totals as (
  select m.employee,coalesce(sum(m.amount) filter(where not m.cancelled and m.kind='earn'),0.00) earned,
    coalesce(sum(m.amount) filter(where not m.cancelled and m.kind in ('payment','advance')),0.00) paid
   from movements m group by m.employee
 ), people as (
  select a.key::uuid as id,a.value as info from jsonb_each(roster) a
  union all
  select m.employee,jsonb_build_object('name',m.employee_name,'active',false,
     'section',m.section,'account',m.beneficiary,'actor',m.actor)
   from (select distinct on (b.employee) * from movements b where reviewing and not (roster ? b.employee::text)
    order by b.employee,b.day desc,b.seq desc) m
 ), summary as (
  select a.id,a.info->>'name' as name,jsonb_build_object('id',a.id,'name',a.info->>'name','active',a.info->'active',
   'model',price.model,'rate',price.rate::text,'openingModel',opening.model,'openingRate',opening.rate::text,
   'lastCommandId',(select l.id from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id and l.employee=a.id
     and l.beneficiary=(a.info->>'account')::uuid and l.actor=coalesce(a.info->>'actor',boss.profile->>'rewardAccountId')::uuid
     and l.currency=cur and l.section=coalesce(a.info->'section',section_key) order by l.seq desc limit 1),
   'earned',coalesce(t.earned,0.00)::text,'paid',coalesce(t.paid,0.00)::text,
   'balance',(coalesce(t.earned,0.00)-coalesce(t.paid,0.00))::text) as info
   from people a left join totals t on t.employee=a.id
   left join lateral (
    select l.model,l.rate from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id and l.employee=a.id
     and l.actor=coalesce(a.info->>'actor',boss.profile->>'rewardAccountId')::uuid and l.beneficiary=(a.info->>'account')::uuid
     and l.currency=cur and l.section=coalesce(a.info->'section',section_key) and l.kind='rate' and l.day<next_month
     order by l.day desc,l.seq desc limit 1) price on true
   left join lateral (
    select l.model,l.rate from wow_fin.team_ledger l where l.workspace=w and l.leader=boss.id and l.employee=a.id
     and l.actor=coalesce(a.info->>'actor',boss.profile->>'rewardAccountId')::uuid and l.beneficiary=(a.info->>'account')::uuid
     and l.currency=cur and l.section=coalesce(a.info->'section',section_key) and l.kind='rate' and l.day<first_day
     order by l.day desc,l.seq desc limit 1) opening on true
 )
 select coalesce(jsonb_agg(s.info order by s.name,s.id),'[]'::jsonb),
   coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'employeeId',m.employee,'kind',m.kind,'model',m.model,
    'rate',m.rate::text,'quantity',m.quantity,'amount',m.amount::text,'day',m.day,'note',m.note,'voided',m.cancelled)
    ||case when m.target is not null then jsonb_build_object('targetId',m.target) else '{}'::jsonb end
    order by m.day desc,m.seq desc) from movements m where m.employee=emp),'[]'::jsonb)
   ,case when emp is null and (select count(*) from movements)<=1000 then
     coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'employeeId',m.employee,'kind',m.kind,'model',m.model,
       'rate',m.rate::text,'quantity',m.quantity,'amount',m.amount::text,'day',m.day,'note',m.note,'voided',m.cancelled)
       ||case when m.target is not null then jsonb_build_object('targetId',m.target) else '{}'::jsonb end
       order by m.day desc,m.seq desc) from movements m),'[]'::jsonb) end
   into members,items,offline_items from summary s;
 if emp is not null and not (members @> jsonb_build_array(jsonb_build_object('id',emp)))
  then raise exception using message='ACCESS_DENIED';end if;
 return jsonb_build_object('leaderId',boss.id,'leaderName',lead_name,'currency',cur,'period',p->>'period',
   'scopeVersion',wow_fin.derived(jsonb_build_array(w,boss.id,boss.version,section_key,cur,roster)::text),
   'offlineItems',offline_items,'version',ticket,'readOnly',reviewing,'production',production::text,'members',members,'items',items);
end $$;

-- salary holds: begin
-- Called only after the service has locked the actor's workspace, checked
-- payroll.edit and resolved command receipts, including during archive import.
create or replace function wow_fin.payroll_hold(w uuid,u uuid,cmd uuid,act text,b jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 emp uuid=(b->>'employee')::uuid; d date=wow_fin.day(b->>'day'); per date;
 prof jsonb; sal jsonb; balance jsonb; info jsonb; amount_due numeric;
 expected numeric=wow_fin.num(b->>'expected'); cash text=b->>'box'; cur text;
begin
 select r.profile into prof from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id=emp;
 if prof is null or wow_fin.own_piecework(w,u,emp) or prof->>'rewardAccountId'=u::text then
  raise exception using message='ACCESS_DENIED';end if;
 if d is null or to_char(d,'YYYY-MM-DD')<>b->>'day' or d<date '1900-01-01' or d>(now() at time zone 'Europe/Istanbul')::date then raise exception using message='INVALID_PAY_DATE';end if;
 if length(b->>'note')>500 then raise exception using message='INVALID_FINANCE_INPUT';end if;
 if expected is null or expected<=0 or expected>999999999999.99 or expected<>round(expected,2) then
  raise exception using message='INVALID_SALARY_AMOUNT';end if;
 cur=prof->>'currency';
 if act='payroll.hold' then
  per=wow_fin.day((b->>'period')||'-01');
  if per is null or to_char(per,'YYYY-MM')<>b->>'period' or per<date '1900-01-01' then raise exception using message='INVALID_PAY_DATE';end if;
  if b ? 'box' then raise exception using message='INVALID_FINANCE_INPUT';end if;
  if prof->>'active' is distinct from 'true' or prof->>'status' is distinct from 'active' then raise exception using message='INVALID_SALARY';end if;
  sal=wow_fin.salary(w,emp,per);
  if cur is distinct from b->>'currency' or cur is distinct from sal->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
  if sal->>'cycleDay' is distinct from b->>'cycleDay' or (sal->>'remaining')::numeric is distinct from expected then
   raise exception using message='CONFLICT';end if;
  if (sal->>'eligible')::boolean is not true or (sal->>'paid')::boolean then raise exception using message='INVALID_SALARY';end if;
  if d<(sal->>'cycleFrom')::date or d<(prof->>'start')::date then raise exception using message='INVALID_PAY_DATE';end if;
  amount_due=wow_fin.num(b->>'amount');
  if amount_due is null or amount_due<=0 or amount_due<>round(amount_due,2) or amount_due>expected
   or amount_due+(sal->>'heldTotal')::numeric>999999999999.99 then raise exception using message='INVALID_SALARY_AMOUNT';end if;
  if b ?| array['days','dailyRate'] and (
    coalesce(b->>'days','') !~ '^(0|[1-9][0-9]?)([.][0-9]{1,2})?$'
    or coalesce(b->>'dailyRate','') !~ '^(0|[1-9][0-9]{0,9})([.][0-9]{1,4})?$'
    or wow_fin.num(b->>'days')>31
    or round(wow_fin.num(b->>'days')*wow_fin.num(b->>'dailyRate'),2) is distinct from amount_due)
   then raise exception using message='INVALID_SALARY_AMOUNT';end if;
  info=jsonb_strip_nulls(jsonb_build_object('employee',emp,'period',b->>'period','currency',cur,'amount',amount_due::text,
    'days',b->>'days','dailyRate',b->>'dailyRate','note',b->>'note'));
  insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor) values(w,cmd,'payroll','salaryHold',d,info,u);
  if not (sal->>'frozen')::boolean then
   insert into wow_fin.slips(workspace,employee,period,entry,details) values(w,emp,per,cmd,sal||jsonb_build_object('day',d));
  end if;
  insert into wow_fin.salary_holds(workspace,entry,employee,period,day,currency,amount) values(w,cmd,emp,per,d,cur,amount_due);
 elsif act='payroll.releaseHold' then
  if b->'confirmed' is distinct from 'true'::jsonb or coalesce(b->>'reason','') not in ('resigned','terminated','other')
    or b ? 'amount' then raise exception using message='INVALID_FINANCE_INPUT';end if;
  -- Departing employees keep their entitlement even after deactivation.
  balance=wow_fin.held_summary(w,emp,null);
  if (balance->>'heldTotal')::numeric is distinct from expected or balance->>'heldVersion' is distinct from b->>'heldVersion'
   then raise exception using message='CONFLICT';end if;
  if d<(balance->>'heldThrough')::date then raise exception using message='INVALID_PAY_DATE';end if;
  if wow_fin.box_currency(w,cash) is distinct from cur or exists(
   select from wow_fin.salary_holds h where h.workspace=w and h.employee=emp and h.release_entry is null and h.currency<>cur)
   then raise exception using message='INVALID_CURRENCY';end if;
  info=jsonb_build_object('employee',emp,'reason',b->>'reason','note',b->>'note');
  perform wow_fin.post(w,u,cmd,'payroll','releaseHold',d,info,jsonb_build_array(jsonb_build_object('box',cash,'amount',-expected)));
  update wow_fin.salary_holds h set release_entry=cmd where h.workspace=w and h.employee=emp and h.release_entry is null;
  if not found then raise exception using message='CONFLICT';end if;
 else raise exception using message='INVALID_FINANCE_ACTION';end if;
 return jsonb_build_object('id',cmd)||wow_fin.held_summary(w,emp,per);
end $$;
revoke all on function wow_fin.payroll_hold(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
-- salary holds: end

create or replace function public.wow_finance_service(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 uid uuid=(p_data->>'userId')::uuid;sid uuid=(p_data->>'sessionId')::uuid;ctx jsonb;w uuid;s text=split_part(p_action,'.',1);
 is_read boolean=p_action like '%.list' or p_action like '%.legacy.detail' or p_action in ('finance.archive','finance.attachment');
 checking boolean=p_action like '%.quote.live.check';act text=replace(p_action,'.live.check','.live');cap text;command uuid=(p_data->>'commandId')::uuid;
 input jsonb=p_data-array['userId','sessionId','commandId'];old wow_fin.receipts;res jsonb;rows jsonb;row jsonb;profile jsonb;current_resource wow_fin.resources;
 cur text;dst text;kind text;kid uuid;entry uuid;rev uuid;d date;val numeric;converted numeric;quote wow_fin.quotes;orig wow_fin.journal;cash text;
 gm numeric;rate numeric;observed timestamptz;source text;unit text;method text;raw_rate numeric;employee uuid;per date;sal jsonb;
 reward_account uuid;reward_usd bigint;leader uuid;section_template jsonb;
 n int;lim int;high bigint;hist wow_fin.legacy_rows;st wow_fin.imports;sz int;fx wow_fin.quotes;att wow_fin.attachments;details jsonb;observation jsonb;count_new int=0;count_existing int=0;scope_cmd text;
begin
 if p_action in ('workerPiecework.team','workerPiecework.teamRecord') then return wow_fin.team_payroll(p_action,p_data);end if;
 if p_action in ('workerPiecework.summary','workerPiecework.record','workerPiecework.products','workerPiecework.product')
   then return wow_fin.worker_piecework(p_action,p_data);end if;
 /* wow_apps.guard */ if to_regnamespace('wow_apps') is not null then perform wow_apps.require_access(uid,'accounting');end if;
 if s not in ('finance','payroll','metals') then raise exception using message='INVALID_FINANCE_ACTION';end if;
 if act in ('finance.archive','finance.restore','finance.restore.stage','finance.attach','finance.attachment') then s=p_data->>'scope';end if;
 if coalesce(s,'') not in ('finance','payroll','metals') and not (s='all' and act in ('finance.archive','finance.restore','finance.restore.stage')) then raise exception using message='INVALID_FINANCE_SCOPE';end if;
 ctx=public.wow_actor(uid,sid,null,not is_read,not is_read);
 w=(ctx->>'workspaceId')::uuid;
 cap=case when is_read then 'view' when act like '%.reverse' or act='payroll.remove' then 'delete' else 'edit' end;
 if not wow_fin.can(ctx,s||'.'||cap) then raise exception using message='ACCESS_DENIED';end if;
 if (act in ('payroll.removeSection','payroll.sectionFields') or (act='payroll.employee' and (p_data->'profile') ?| array['rewardAccountId','selfPiecework','sectionName','unitName']))
   and ctx->'account'->>'role' is distinct from 'owner' then
  raise exception using message='ACCESS_DENIED';end if;
 if (act in ('finance.archive','finance.restore','finance.restore.stage','metals.opening') or act like '%.legacy.%') and ctx->'account'->>'role'<>'owner' then raise exception using message='ACCESS_DENIED';end if;
 if act='finance.restore.stage' then
  if p_data->>'workspace'<>w::text then raise exception using message='INVALID_ARCHIVE_WORKSPACE';end if;
  kid=(p_data->>'stage')::uuid;n=(p_data->>'start')::int;lim=jsonb_array_length(p_data->'commands');sz=octet_length((p_data->'commands')::text);
  if n<0 or lim not between 1 and 400 or sz>8388608 then raise exception using message='INVALID_ARCHIVE_CHUNK';end if;
  delete from wow_fin.imports i where i.workspace=w and i.expires<now();
  select * into st from wow_fin.imports i where i.workspace=w and i.id=kid;
  if st.id is null then
   if n<>0 or (select count(*) from wow_fin.imports i where i.workspace=w)>=4 then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
   insert into wow_fin.imports(workspace,id,actor,scope,total) values(w,kid,uid,s,(p_data->>'total')::int) returning * into st;
  end if;
  if st.actor<>uid or st.scope<>s or st.total<>(p_data->>'total')::int then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
  if n<st.received then
   if not exists(select from wow_fin.import_chunks c where c.workspace=w and c.stage=kid and c.start_index=n and c.commands=p_data->'commands') then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  else
   if n<>st.received or n+lim>st.total or st.bytes+sz>134217728 then raise exception using message='INVALID_ARCHIVE_CHUNK';end if;
   insert into wow_fin.import_chunks values(w,kid,n,p_data->'commands');
   update wow_fin.imports set received=n+lim,bytes=bytes+sz where workspace=w and id=kid;
  end if;
  return jsonb_build_object('stage',kid,'next',n+lim);
 end if;
 if act='finance.archive' then
  select coalesce((p_data->>'until')::bigint,max(seq),0) into high from wow_fin.receipts where workspace=w and (scope=s or s='all');
  select coalesce(jsonb_agg(jsonb_build_object('seq',r.seq,'action',r.action,'data',r.request||jsonb_build_object('commandId',r.id)) order by r.seq),'[]') into rows
  from (select p.*,row_number() over(order by p.seq) n,sum(octet_length(p.request::text)) over(order by p.seq) bytes from (
    select * from wow_fin.receipts where workspace=w and (scope=s or s='all') and action<>'finance.restore' and seq>coalesce((p_data->>'after')::bigint,0) and seq<=high
     order by seq limit greatest(1,least(100,coalesce((p_data->>'limit')::int,40)))) p) r where r.n=1 or r.bytes<=7340032;
  return jsonb_build_object('workspace',w,'scope',s,'until',high,'commands',rows);
 elsif act like '%.legacy.detail' then
  select * into hist from wow_fin.legacy_rows h where h.workspace=w and h.scope=s and h.id=(p_data->>'id')::uuid;
  if hist.id is null then raise exception using message='ACCESS_DENIED';end if;return jsonb_build_object('record',hist.record);
 elsif act='finance.attachment' then
  select * into att from wow_fin.attachments a where a.workspace=w and a.id=(p_data->>'id')::uuid and a.scope=s;
  if att.id is null then raise exception using message='ACCESS_DENIED';end if;
  return jsonb_build_object('file',jsonb_build_object('name',att.name,'mime',att.mime,'data',replace(encode(att.bytes,'base64'),E'\n','')));
 elsif act like '%.list' then
  if (p_data->>'tab') not in (select unnest(case s when 'finance' then array['boxes','resources','customers','invoices','ledger','reports','quotes','statement','barcodes','audit','legacy']
    when 'payroll' then array['boxes','resources','attendance','slips','ledger','statement','audit','legacy'] else array['boxes','ledger','quotes','fx','holdings','audit','legacy'] end)) then raise exception using message='ACCESS_DENIED';end if;
  lim=greatest(1,least(200,coalesce((p_data->>'limit')::int,50)));
  select coalesce(jsonb_agg(v),'[]') into rows from (select v from wow_fin.query_rows(w,ctx,s,p_data) v) q;
  return jsonb_build_object('items',case when jsonb_array_length(rows)>lim then rows-lim else rows end,'more',jsonb_array_length(rows)>lim)
    ||case when s='payroll' and wow_fin.can(ctx,'payroll.edit') and (p_data->>'tab'='slips' or
      (p_data->>'tab'='resources' and ctx->'account'->>'role'='owner' and coalesce((p_data->>'offset')::int,0)=0))
      then jsonb_build_object('rewardRequests',wow_fin.reward_requests(w)) else '{}'::jsonb end
    ||case when s='payroll' and p_data->>'tab'='resources' and ctx->'account'->>'role'='owner' and coalesce((p_data->>'offset')::int,0)=0
      then jsonb_build_object('pieceworkAccounts',(select coalesce(jsonb_agg(jsonb_build_object('accountId',a.id,'name',a.name,'employee',r.id)
        order by a.name,a.id),'[]'::jsonb) from public.wow_accounts a left join wow_fin.resources r on r.workspace=w
        and r.kind='employee' and r.profile->>'rewardAccountId'=a.id::text
        where a.workspace_id=w and wow_fin.reward_account_active(w,a.id))) else '{}'::jsonb end
    ||case when p_data->>'tab'='boxes' then '{"isoCash":true}'::jsonb else '{}'::jsonb end;
 end if;
 if command is null then raise exception using message='INVALID_COMMAND_ID';end if;
 select * into old from wow_fin.receipts r where r.workspace=w and r.id=command;
 if old.id is not null then
  if act='finance.restore' and input ? 'commands' then input=input-'commands'||jsonb_build_object('commandsDigest',md5((input->'commands')::text));end if;
  if old.action<>act or old.scope<>s or (old.request-case when act like '%.quote.live' then 'observation' else '__unused' end)
    <>(input-case when act like '%.quote.live' then 'observation' else '__unused' end) then raise exception using message='IDEMPOTENCY_MISMATCH';end if;
  return case when checking then jsonb_build_object('receipt',old.result) else old.result end;
 end if;
 if checking then return jsonb_build_object('receipt',null);end if;
 if act like '%.legacy.record' then
  if exists(select from wow_fin.legacy_rows h where h.workspace=w and h.family=p_data->>'table' and h.source_id=p_data->'sourceId') then raise exception using message='CONFLICT';end if;
  insert into wow_fin.legacy_rows(workspace,id,scope,family,source_id,record) values(w,command,s,p_data->>'table',p_data->'sourceId',p_data->'record');res=jsonb_build_object('id',command);
 elsif act like '%.legacy.link' then
  select * into hist from wow_fin.legacy_rows h where h.workspace=w and h.scope=s and h.id=(p_data->>'id')::uuid;
  if hist.id is null or hist.version<>(p_data->>'version')::int then raise exception using message='CONFLICT';end if;
  kind=case hist.family when 'customers' then 'companies' when 'invoices' then 'invoices' when 'cashboxes' then 'box'
   when 'suppliers' then 'vendor' when 'employees' then 'employee' when 'categories' then 'category' when 'barcodes' then 'barcode' end;
  if kind in ('companies','invoices') then
   if not exists(select from public.wow_records r where r.workspace_id=w and r.store=kind and r.record_id=p_data->'target' and r.deleted_at is null) then raise exception using message='INVALID_ARCHIVE_TARGET';end if;
  elsif kind='box' then perform wow_fin.box_currency(w,p_data->>'target');
  elsif kind is null or not exists(select from wow_fin.resources r where r.workspace=w and r.kind=kind and r.id::text=p_data->>'target') then raise exception using message='INVALID_ARCHIVE_TARGET';end if;
  if exists(select from wow_fin.legacy_rows h where h.workspace=w and h.family=hist.family and h.id<>hist.id and h.target=p_data->'target') then raise exception using message='CONFLICT';end if;
  update wow_fin.legacy_rows set target=p_data->'target',version=version+1 where workspace=w and id=hist.id;res=jsonb_build_object('id',hist.id,'version',hist.version+1);
 elsif act='metals.opening' then
  if exists(select from wow_fin.journal j where j.workspace=w and j.metal=p_data->>'metal' and not exists(select from wow_fin.journal u where u.workspace=w and u.reversed_entry=j.id) and j.reversed_entry is null) then raise exception using message='INVALID_OPENING_BALANCE';end if;
  gm=(p_data->>'grams')::numeric;if gm<=0 then raise exception using message='INVALID_METAL_HOLDINGS';end if;
  insert into wow_fin.journal(workspace,id,scope,kind,day,detail,actor,metal,grams) values(w,command,s,'metalOpening',(p_data->>'day')::date,input,uid,p_data->>'metal',gm);
  res=jsonb_build_object('id',command);
 elsif act in ('finance.resource','payroll.employee') then
  kind=p_data->>'kind';kid=(p_data->>'id')::uuid;profile=p_data->'profile';
  if kind is null or (s='payroll')<>(kind='employee') or kind not in ('employee','vendor','category','box','barcode') then raise exception using message='INVALID_RESOURCE';end if;
  select * into current_resource from wow_fin.resources r where r.workspace=w and r.kind=kind and r.id=kid;
  if coalesce(current_resource.version,0)<>(p_data->>'version')::int then raise exception using message='CONFLICT';end if;
  if kind='employee' then
   if wow_fin.own_piecework(w,uid,kid) then raise exception using message='ACCESS_DENIED';end if;
   if profile ? 'rewardAccountId' then
    reward_account=(profile->>'rewardAccountId')::uuid;
    if reward_account is null then profile=profile-'rewardAccountId';
    else
     if not wow_fin.reward_account_active(w,reward_account) or exists(select from wow_fin.resources r
       where r.workspace=w and r.kind='employee' and r.id<>kid and r.profile->>'rewardAccountId'=reward_account::text) then
      raise exception using message='INVALID_REWARD_ACCOUNT';end if;
     profile=profile||jsonb_build_object('rewardAccountId',reward_account);
    end if;
   elsif current_resource.profile->>'rewardAccountId' is not null then
    profile=profile||jsonb_build_object('rewardAccountId',current_resource.profile->'rewardAccountId');
   end if;
   -- A legacy client must neither revoke an existing grant accidentally nor
   -- transfer it to a newly linked account.
   details=case when profile ? 'selfPiecework' then wow_fin.piece_labels(profile)
    when profile->>'rewardAccountId'=current_resource.profile->>'rewardAccountId' then wow_fin.piece_labels(current_resource.profile)
    else '{}'::jsonb end;
   if current_resource.profile->>'teamLeaderId'=kid::text and
     (coalesce((profile->>'start')::date,current_date)>current_date+1 or details<>wow_fin.piece_labels(current_resource.profile) or profile->'rewardAccountId' is distinct from current_resource.profile->'rewardAccountId'
      or profile->>'active' is distinct from 'true' or profile->>'status' is distinct from 'active'
      or profile->>'model' is distinct from 'piece' or coalesce(wow_fin.num(profile->>'rate'),0)<=0)
     and exists(select from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.id<>kid
        and r.profile->>'teamLeaderId'=kid::text) then raise exception using message='CONFLICT';end if;
   profile=(profile-array['selfPiecework','sectionName','unitName','fields','teamLeaderId'])||details;
   if profile ? 'selfPiecework' then
    -- Only the owner's atomic section operation can set fields. Joining the
    -- section (including an older client save) inherits its current template.
    select r.profile into section_template from wow_fin.resources r
      where r.workspace=w and r.kind='employee' and r.profile @> details order by r.id limit 1;
    profile=profile||jsonb_build_object('fields',wow_fin.section_fields(coalesce(section_template,profile)));
    if section_template ? 'teamLeaderId' then
     profile=profile||jsonb_build_object('teamLeaderId',section_template->'teamLeaderId');
    end if;
    if profile->>'model' is distinct from 'piece' or coalesce(wow_fin.num(profile->>'rate'),0)<=0
      or profile->>'rewardAccountId' is null then raise exception using message='INVALID_EMPLOYEE';end if;
   end if;
   if profile ? 'cycleDay' and (jsonb_typeof(profile->'cycleDay')<>'number' or profile->>'cycleDay' !~ '^([1-9]|[12][0-9]|3[01])$') then
    raise exception using message='INVALID_CYCLE_DAY';end if;
   profile=profile||jsonb_build_object('cycleDay',coalesce((profile->>'cycleDay')::int,(current_resource.profile->>'cycleDay')::int,1));
   if (profile->>'cycleDay')::int<>coalesce((current_resource.profile->>'cycleDay')::int,1)
    and exists(select from wow_fin.slips sl where sl.workspace=w and sl.employee=kid) then raise exception using message='INVALID_PAID_PERIOD';end if;
  end if;
  if coalesce((profile->>'active')::boolean,true)=false and not wow_fin.can(ctx,s||'.delete') then raise exception using message='ACCESS_DENIED';end if;
  if kind in ('box','employee','barcode') and not wow_fin.cash_currency(profile->>'currency') then raise exception using message='INVALID_CURRENCY';end if;
  if kind='box' then
   profile=profile||jsonb_build_object('accountKind',coalesce(profile->>'accountKind',current_resource.profile->>'accountKind','cash'));
   if profile->>'accountKind' not in ('cash','bank','custody') then raise exception using message='INVALID_RESOURCE';end if;
  end if;
  if kind='box' and current_resource.id is not null and (current_resource.profile->>'currency'<>profile->>'currency' or (p_data->>'opening')::numeric<>0) then raise exception using message='INVALID_OPENING_BALANCE';end if;
  if kind='box' and not (profile->>'active')::boolean and wow_fin.balance(w,kid::text)<>0 then raise exception using message='INVALID_CASHBOX_BALANCE';end if;
  if kind='employee' and current_resource.id is not null and current_resource.profile->>'currency'<>profile->>'currency' and
   (exists(select from wow_fin.attendance a where a.workspace=w and a.employee=kid) or exists(select from wow_fin.slips l where l.workspace=w and l.employee=kid)
    or (current_resource.profile->>'teamLeaderId'=kid::text and exists(select from wow_fin.team_ledger l
       where l.workspace=w and l.leader=kid and l.section=wow_fin.piece_labels(current_resource.profile)
       and l.currency=current_resource.profile->>'currency' and l.actor::text=current_resource.profile->>'rewardAccountId'))) then
   raise exception using message='INVALID_CURRENCY';end if;
  if kind='employee' and profile->>'box' is not null and wow_fin.box_currency(w,profile->>'box')<>profile->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
  if kind='employee' and profile->>'avatar' is not null and not exists(select from wow_fin.attachments a where a.workspace=w and a.id=(profile->>'avatar')::uuid and a.scope='payroll' and a.mime like 'image/%') then raise exception using message='INVALID_ATTACHMENT';end if;
  if p_data->>'legacy' is not null then
   if ctx->'account'->>'role'<>'owner' or current_resource.id is not null then raise exception using message='ACCESS_DENIED';end if;
   update wow_fin.legacy_rows h set target=to_jsonb(kid),version=version+1 where h.workspace=w and h.id=(p_data->>'legacy')::uuid and h.scope=s and h.target is null and
    h.family=case kind when 'box' then 'cashboxes' when 'vendor' then 'suppliers' when 'category' then 'categories' when 'employee' then 'employees' when 'barcode' then 'barcodes' end;
   if not found then raise exception using message='INVALID_ARCHIVE_TARGET';end if;end if;
  insert into wow_fin.resources values(w,kind,kid,coalesce(current_resource.version,0)+1,profile)
  on conflict on constraint resources_pkey do update set version=excluded.version,profile=excluded.profile;
  if kind='box' and current_resource.id is null and (p_data->>'opening')::numeric>0 then
   perform wow_fin.post(w,uid,command,'finance','opening',(p_data->>'day')::date,jsonb_build_object('description',profile->>'name'),jsonb_build_array(jsonb_build_object('box',kid,'amount',p_data->>'opening')));end if;
  res=jsonb_build_object('id',kid,'version',coalesce(current_resource.version,0)+1);
 elsif act='finance.attach' then
  if s not in ('finance','payroll') then raise exception using message='INVALID_ATTACHMENT';end if;
  if (select coalesce(sum(octet_length(a.bytes)),0) from wow_fin.attachments a where a.workspace=w)+length(p_data->'file'->>'data')*3/4>67108864 then raise exception using message='INVALID_ATTACHMENT_QUOTA';end if;
  insert into wow_fin.attachments values(w,command,s,p_data->'file'->>'name',p_data->'file'->>'mime',decode(p_data->'file'->>'data','base64'));res=jsonb_build_object('id',command);
 elsif act='finance.transaction' then
  if not wow_fin.cash_currency(p_data->>'currency') then raise exception using message='INVALID_CURRENCY';end if;
  cur=wow_fin.box_currency(w,p_data->>'box');d=(p_data->>'day')::date;rate=1;
  if cur<>p_data->>'currency' then
   select * into fx from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'fxQuote')::uuid and q.base=p_data->>'currency' and q.counter=cur and q.observed::date<=d;
   if fx.id is null then raise exception using message='INVALID_QUOTE';end if;rate=fx.rate;
  elsif p_data->>'fxQuote' is not null then raise exception using message='INVALID_QUOTE';end if;
  if p_data->>'category' is not null and not exists(select from wow_fin.resources r where r.workspace=w and r.kind='category' and r.id=(p_data->>'category')::uuid and
    (r.profile->>'active')::boolean and r.profile->>'direction' in ('both',p_data->>'kind')) then raise exception using message='INVALID_CATEGORY';end if;
  if p_data->'party'->>'type'='customer' and (not wow_fin.can(ctx,'customers.view') or not exists(select from public.wow_records r where r.workspace_id=w and r.store='companies' and r.record_id=p_data->'party'->'id' and r.deleted_at is null)) then raise exception using message='INVALID_CUSTOMER';end if;
  if p_data->'party'->>'type'='vendor' and not exists(select from wow_fin.resources r where r.workspace=w and r.kind='vendor' and r.id=(p_data->'party'->>'id')::uuid and (r.profile->>'active')::boolean) then raise exception using message='INVALID_VENDOR';end if;
  if exists(select from jsonb_array_elements_text(p_data->'attachments') a where not exists(select from wow_fin.attachments f where f.workspace=w and f.scope=s and f.id=a::uuid)) then raise exception using message='INVALID_ATTACHMENT';end if;
  d=(p_data->>'day')::date;kind=p_data->>'kind';val=round((p_data->>'amount')::numeric*rate,2);if val<=0 then raise exception using message='INVALID_POSTING';end if;
  if p_data->>'replaces' is not null then
   rev=(p_data->>'replaces')::uuid;
   if not exists(select from wow_fin.journal j where j.workspace=w and j.id=rev and j.kind in ('income','expense')) then raise exception using message='INVALID_REVERSAL';end if;
   select * into orig from wow_fin.journal j where j.workspace=w and j.id=rev;
   perform set_config('wow_fin.correcting',rev::text,true);
   perform wow_fin.reverse_entry(w,uid,wow_fin.derived(command::text||'correction'),rev,s,orig.day,'Correction');perform set_config('wow_fin.correcting','',true);end if;
  perform wow_fin.post(w,uid,command,s,kind,d,input||jsonb_build_object('originalAmount',p_data->>'amount','originalCurrency',p_data->>'currency','fxRate',rate::text,'fxSource',fx.source),jsonb_build_array(jsonb_build_object('box',p_data->>'box','amount',case when kind='expense' then -val else val end)));
  if rev is not null and exists(select from wow_fin.legs l where l.workspace=w and l.entry=rev and wow_fin.balance(w,l.box)<0) then raise exception using message='INVALID_INSUFFICIENT_BALANCE';end if;res=jsonb_build_object('id',command);
 elsif act like '%.quote.manual' or act like '%.quote.live' then
  if (s='metals')<>((p_data->>'base') in ('gold','silver')) or not wow_fin.cash_currency(p_data->>'counter')
    or (s='finance' and not wow_fin.cash_currency(p_data->>'base')) or p_data->>'base'=p_data->>'counter' then raise exception using message='INVALID_QUOTE';end if;
  observation=p_data->'observation';method=case when act like '%.live' then 'live' else 'manual' end;
  if method='live' then
   if observation is null then raise exception using message='INVALID_QUOTE';end if;
   raw_rate=(observation->>'raw')::numeric;observed=(observation->>'at')::timestamptz;source=observation->>'source';unit=observation->>'unit';
  else raw_rate=(p_data->>'rate')::numeric;observed=(p_data->>'at')::timestamptz;source=p_data->>'source';unit=case when s='metals' then 'gram' else 'currency' end;end if;
  if observed>now()+interval '5 minutes' or raw_rate<=0 or coalesce(source,'')='' then raise exception using message='INVALID_QUOTE';end if;
  rate=round(case when unit='troy_ounce' then raw_rate/31.1034768 else raw_rate end,8);
  if method='live' and current_setting('wow_fin.importing',true)='yes' then method='imported';end if;
  insert into wow_fin.quotes values(w,command,p_data->>'base',p_data->>'counter',rate,observed,now(),source,method,unit,raw_rate);
  res=jsonb_build_object('id',command,'rate',rate::text,'at',observed,'source',source);
 elsif act='finance.transfer' then
  d=(p_data->>'day')::date;val=(p_data->>'amount')::numeric;cur=wow_fin.box_currency(w,p_data->>'fromBox');dst=wow_fin.box_currency(w,p_data->>'toBox');
  if p_data->>'fromBox'=p_data->>'toBox' then raise exception using message='INVALID_TRANSFER';end if;
  if cur=dst then if p_data->>'quote' is not null then raise exception using message='INVALID_QUOTE';end if;converted=val;
  else select * into quote from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'quote')::uuid and q.base=cur and q.counter=dst and q.observed::date<=d;
   if quote.id is null then raise exception using message='INVALID_QUOTE';end if;converted=round(val*quote.rate,2);end if;
  if converted<=0 then raise exception using message='INVALID_TRANSFER';end if;
  perform wow_fin.post(w,uid,command,s,'transfer',d,input||jsonb_build_object('received',converted::text,'rate',coalesce(quote.rate,1)::text,'source',quote.source),
   jsonb_build_array(jsonb_build_object('box',p_data->>'fromBox','amount',-val),jsonb_build_object('box',p_data->>'toBox','amount',converted)));
  res=jsonb_build_object('id',command,'received',converted::text);
 elsif act='metals.trade' then
  d=(p_data->>'day')::date;cash=p_data->>'box';cur=wow_fin.box_currency(w,cash);kind=p_data->>'kind';gm=(p_data->>'grams')::numeric;
  select * into quote from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'quote')::uuid and q.base=p_data->>'metal' and q.observed::date<=d;
  if quote.id is null or gm<=0 then raise exception using message='INVALID_QUOTE';end if;
  if quote.counter=cur then
   if p_data->>'fxQuote' is not null then raise exception using message='INVALID_QUOTE';end if;rate=1;
  else
   select * into fx from wow_fin.quotes q where q.workspace=w and q.id=(p_data->>'fxQuote')::uuid and q.base=quote.counter and q.counter=cur and q.observed::date<=d;
   if fx.id is null then raise exception using message='INVALID_QUOTE';end if;rate=fx.rate;end if;
  val=round(gm*quote.rate*rate,2);if val<=0 then raise exception using message='INVALID_POSTING';end if;
  perform wow_fin.post(w,uid,command,s,kind,d,input||jsonb_build_object('rate',quote.rate::text,'source',quote.source,'observed',quote.observed,'priceCurrency',quote.counter,'fxRate',rate::text,'fxSource',fx.source),jsonb_build_array(jsonb_build_object('box',cash,
  'amount',case when kind='buy' then -val else val end)),quote.base,case when kind='buy' then gm else -gm end);res=jsonb_build_object('id',command,'total',val::text);
 elsif act in ('payroll.removeSection','payroll.sectionFields') then
  details=wow_fin.piece_labels(p_data);
  if details='{}'::jsonb or jsonb_typeof(p_data->'employees') is distinct from 'array'
     or jsonb_array_length(p_data->'employees') not between 1 and 2000 then raise exception using message='INVALID_FINANCE_INPUT';end if;
  select jsonb_agg(v order by v->>'id') into rows from jsonb_array_elements(p_data->'employees') v;
  if rows is distinct from (select jsonb_agg(jsonb_build_object('id',r.id,'version',r.version) order by r.id::text)
    from wow_fin.resources r where r.workspace=w and r.kind='employee' and r.profile @> details) then
   raise exception using message='CONFLICT';end if;
  if act='payroll.sectionFields' then
   if not (p_data ? 'fields') then raise exception using message='INVALID_FINANCE_INPUT';end if;
   row=wow_fin.section_fields(p_data);
   if p_data ? 'teamLeaderId' then
    leader=(p_data->>'teamLeaderId')::uuid;
    if leader is not null and not exists(select from wow_fin.resources e where e.workspace=w and e.kind='employee'
      and e.id=leader and coalesce((e.profile->>'start')::date,current_date)<=current_date+1 and e.profile @> details and e.profile->>'active'='true' and e.profile->>'status'='active'
      and e.profile->>'model'='piece' and wow_fin.num(e.profile->>'rate')>0
      and wow_fin.reward_account_active(w,(e.profile->>'rewardAccountId')::uuid)) then raise exception using message='INVALID_EMPLOYEE';end if;
   end if;
   update wow_fin.resources r set profile=(case when not p_data ? 'teamLeaderId' then r.profile
     when leader is null then r.profile-'teamLeaderId' else r.profile||jsonb_build_object('teamLeaderId',leader) end)
      ||jsonb_build_object('fields',row),version=r.version+1
     where r.workspace=w and r.kind='employee' and r.profile @> details;
  else
   update wow_fin.resources r set profile=r.profile-array['selfPiecework','sectionName','unitName','fields','teamLeaderId'],version=r.version+1
     where r.workspace=w and r.kind='employee' and r.profile @> details;
  end if;
  res=jsonb_build_object('count',jsonb_array_length(rows));
 elsif act='payroll.attendance' then
  for row in select value from jsonb_array_elements(p_data->'rows') loop
   if wow_fin.own_piecework(w,uid,(row->>'employee')::uuid)
     or (row ?| array['selfPiecework','teamLeaderId'] and current_setting('wow_fin.importing',true) is distinct from 'yes')
     then raise exception using message='ACCESS_DENIED';end if;
   perform wow_fin.attend(w,uid,command,row);
  end loop;res=jsonb_build_object('count',jsonb_array_length(p_data->'rows'));
 elsif act='payroll.remove' then
  if exists(select from wow_fin.attendance a where a.workspace=w and a.id=(p_data->>'id')::uuid
     and wow_fin.own_piecework(w,uid,a.employee)) then raise exception using message='ACCESS_DENIED';end if;
  perform wow_fin.attend(w,uid,command,p_data,true);res=jsonb_build_object('id',p_data->>'id');
 elsif act in ('payroll.hold','payroll.releaseHold') then
  res=wow_fin.payroll_hold(w,uid,command,act,p_data);
 elsif act='payroll.pay' then
  per=((p_data->>'period')||'-01')::date;d=(p_data->>'day')::date;rows='[]'::jsonb;
  if d<per then raise exception using message='INVALID_PAY_DATE';end if;
  for row in select value from jsonb_array_elements(p_data->'employees') loop
   employee=(row->>'employee')::uuid;
   if wow_fin.own_piecework(w,uid,employee) then raise exception using message='ACCESS_DENIED';end if;
   cash=row->>'box';sal=wow_fin.salary(w,employee,per);
   -- Old clients previewed only calendar months. A queued payment must match
   -- the previewed interval as well as its amount, even for fixed salaries.
   if coalesce((row->>'cycleDay')::int,1)<>(sal->>'cycleDay')::int then raise exception using message='CONFLICT';end if;
   if d<(sal->>'cycleFrom')::date then raise exception using message='INVALID_PAY_DATE';end if;
   if (sal->>'paid')::boolean then raise exception using message='INVALID_PAID_PERIOD';end if;
   if not (sal->>'eligible')::boolean or (sal->>'net')::numeric<=0 then raise exception using message='INVALID_SALARY';end if;
   if (sal->>'remaining')::numeric<>(row->>'expected')::numeric then raise exception using message='CONFLICT';end if;
   if wow_fin.box_currency(w,cash)<>sal->>'currency' then raise exception using message='INVALID_CURRENCY';end if;
   val=coalesce((row->>'amount')::numeric,(sal->>'remaining')::numeric);
   if val<=0 or val>(sal->>'remaining')::numeric then raise exception using message='INVALID_SALARY_AMOUNT';end if;
   reward_usd=null;
   if row ? 'rewardClaimId' or row ? 'rewardUsd' then
    if jsonb_typeof(row->'rewardClaimId') is distinct from 'string' or jsonb_typeof(row->'rewardUsd') is distinct from 'number'
       or row->>'rewardUsd' !~ '^[1-9][0-9]{0,11}$' then raise exception using message='INVALID_REWARD_CLAIM';end if;
    if d is distinct from (now() at time zone 'Europe/Istanbul')::date then raise exception using message='INVALID_PAY_DATE';end if;
    if (sal->>'eligible')::boolean is not true or val is distinct from (sal->>'remaining')::numeric or sal ? 'rewardUsd' then
     raise exception using message='INVALID_SALARY_AMOUNT';end if;
    select (r.profile->>'rewardAccountId')::uuid into reward_account from wow_fin.resources r
     where r.workspace=w and r.kind='employee' and r.id=employee and (r.profile->>'active')::boolean and r.profile->>'status'='active';
    if reward_account=uid or not wow_fin.reward_account_active(w,reward_account) then raise exception using message='INVALID_REWARD_ACCOUNT';end if;
    if to_regprocedure('wow_rewards.settle(uuid,uuid,uuid,uuid,bigint,uuid)') is null then raise exception using message='INVALID_REWARD_CLAIM';end if;
    reward_usd=(row->>'rewardUsd')::bigint;
   end if;
   entry=wow_fin.derived(command::text||employee::text);
   perform wow_fin.post(w,uid,entry,s,'salary',d,jsonb_build_object('employee',employee,'period',p_data->>'period','note',p_data->>'note'),jsonb_build_array(jsonb_build_object('box',cash,'amount',-val)));
   if not (sal->>'frozen')::boolean then insert into wow_fin.slips(workspace,employee,period,entry,details) values(w,employee,per,entry,sal||jsonb_build_object('box',cash,'day',d));end if;
   if reward_usd is not null then
    -- Both legs and the claim commit with the payroll receipt or roll back together.
    perform wow_rewards.settle(w,uid,reward_account,(row->>'rewardClaimId')::uuid,reward_usd,entry);
    perform wow_fin.post(w,uid,wow_fin.derived(entry::text||'reward'),s,'reward',d,
     jsonb_build_object('employee',employee,'period',p_data->>'period','salaryEntry',entry),
     jsonb_build_array(jsonb_build_object('box','main:USD','amount',-reward_usd)));
    update wow_fin.slips sl set details=sl.details||jsonb_build_object('rewardUsd',reward_usd)
     where sl.workspace=w and sl.employee=employee and sl.period=per and sl.active;
    if not found then raise exception using message='INVALID_PAID_PERIOD';end if;
   end if;
   rows=rows||jsonb_build_array(entry);
  end loop;res=jsonb_build_object('payments',rows);
 elsif act in ('finance.reverse','payroll.reverse','metals.reverse') then
  kid=(p_data->>'id')::uuid;
  if s='payroll' and exists(select from wow_fin.attendance a where a.workspace=w and a.advance_entry=kid and a.active) then raise exception using message='INVALID_ATTENDANCE_REVERSAL';end if;
  if s='payroll' and exists(select from wow_fin.journal j where j.workspace=w and j.id=kid and j.scope='payroll'
    and wow_fin.own_piecework(w,uid,(j.detail->>'employee')::uuid)) then raise exception using message='ACCESS_DENIED';end if;
  perform wow_fin.reverse_entry(w,uid,command,kid,s,(p_data->>'day')::date,p_data->>'reason');res=jsonb_build_object('id',command);
 elsif act='finance.restore' then
  if p_data->>'workspace'<>w::text then raise exception using message='INVALID_ARCHIVE_WORKSPACE';end if;
  kid=(p_data->>'stage')::uuid;
  if kid is not null and not exists(select from wow_fin.imports i where i.workspace=w and i.id=kid and i.actor=uid and i.scope=s and i.total=i.received and i.expires>now()) then raise exception using message='INVALID_ARCHIVE_STAGE';end if;
  begin
   perform set_config('wow_fin.importing','yes',true);
   for row in select e.value from (
    select 0 start_index,p_data->'commands' commands where kid is null union all
    select c.start_index,c.commands from wow_fin.import_chunks c where c.workspace=w and c.stage=kid
   ) c cross join lateral jsonb_array_elements(c.commands) with ordinality e(value,ord) order by c.start_index,e.ord loop
    scope_cmd=case when row->>'action'='finance.attach' then row->'data'->>'scope' else split_part(row->>'action','.',1) end;
    if (scope_cmd<>s and s<>'all') or row->>'action' in ('finance.restore','finance.restore.stage','finance.archive','finance.attachment') or row->>'action' like '%.list' or row->>'action' like '%.legacy.detail' or row->>'action' like '%.check' then raise exception using message='INVALID_ARCHIVE_COMMAND';end if;
    if exists(select from wow_fin.receipts r where r.workspace=w and r.id=(row->'data'->>'commandId')::uuid) then count_existing=count_existing+1;else count_new=count_new+1;end if;
    perform public.wow_finance_service(row->>'action',(row->'data')||jsonb_build_object('userId',uid,'sessionId',sid));
   end loop;
   perform set_config('wow_fin.importing','',true);
   if (p_data->>'preview')::boolean then raise exception using errcode='ZF001',message='preview';end if;
  exception when sqlstate 'ZF001' then null;end;
  res=jsonb_build_object('new',count_new,'existing',count_existing,'preview',(p_data->>'preview')::boolean);
  if (p_data->>'preview')::boolean then return res;end if;
  if kid is not null then delete from wow_fin.imports where workspace=w and id=kid;end if;
 else raise exception using message='INVALID_FINANCE_ACTION';end if;
 insert into wow_fin.receipts(workspace,id,scope,action,request,result,actor) values(w,command,s,act,case when act='finance.restore' and input ? 'commands' then input-'commands'||jsonb_build_object('commandsDigest',md5((input->'commands')::text)) else input end,res,uid);
 insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details) values(w,uid,s,command::text,act,jsonb_build_object('module',s));
 return res;
end $$;

do $$ declare r record;begin
 for r in select tablename from pg_catalog.pg_tables where schemaname='wow_fin' loop
  execute format('alter table wow_fin.%I enable row level security',r.tablename);end loop;end $$;
revoke all on all tables in schema wow_fin from public,anon,authenticated;
revoke all on all sequences in schema wow_fin from public,anon,authenticated;
revoke all on all functions in schema wow_fin from public,anon,authenticated;
revoke all on function public.wow_finance_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_finance_service(text,jsonb) to service_role;
commit;
