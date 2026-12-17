-- A transaction may only reserve delivery of a *new* live pro forma.
-- There is no public "send to this number" API. The owner must enable
-- both a channel and an exact, consented customer/phone pair.
begin;
create table if not exists wow_mail.customer_rules (
 workspace uuid primary key references public.wow_workspaces(id) on delete cascade,
 revision bigint not null default 0, whatsapp boolean not null default false,
 sms boolean not null default false, changed_by uuid, changed_at timestamptz not null default now()
);
create table if not exists wow_mail.customer_permissions (
 workspace uuid not null references wow_mail.customer_rules on delete cascade,
 customer_id jsonb not null, phone text not null, whatsapp boolean not null,
 sms boolean not null, blocked boolean not null, changed_by uuid not null, changed_at timestamptz not null,
 primary key(workspace,customer_id), check (not blocked or not (sms or whatsapp))
);
alter table wow_mail.customer_rules enable row level security;
alter table wow_mail.customer_permissions enable row level security;
revoke all on wow_mail.customer_rules,wow_mail.customer_permissions from public,anon,authenticated,service_role;
alter table wow_mail.invoice_deliveries add column if not exists automatic boolean not null default false;
alter table wow_mail.invoice_deliveries add column if not exists revoked boolean not null default false;
alter table wow_mail.invoice_deliveries drop constraint if exists invoice_deliveries_channel_check;
alter table wow_mail.invoice_deliveries add constraint invoice_deliveries_channel_check
 check(channel in ('email','whatsapp') or channel='sms' and automatic);
create index if not exists wow_delivery_recent on wow_mail.invoice_deliveries(workspace,created_at desc);
create index if not exists wow_customer_denied on wow_mail.customer_permissions(workspace,phone) where blocked;
create or replace function wow_mail.delivery_phone(value text) returns text language sql immutable set search_path='' as $$
 select coalesce(wow_mail.phone(regexp_replace(regexp_replace(translate(value,'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[ ().-]','','g'),'^00','+')),'')
$$;
create or replace function wow_mail.auto_allowed(w uuid,customer jsonb,num text,ch text)
 returns boolean language sql stable set search_path='' as $$
 select num<>'' and exists(
  select 1 from wow_mail.customer_rules r join wow_mail.customer_permissions c using(workspace)
  where r.workspace=w and c.customer_id=customer and c.phone=num and not c.blocked and
    ((ch='whatsapp' and r.whatsapp and c.whatsapp) or (ch='sms' and r.sms and c.sms and num ~ '^\+905[0-9]{9}$'))
  and not exists(select from wow_mail.customer_permissions b where b.workspace=w and b.phone=num and b.blocked))
$$;
create or replace function public.wow_customer_automation(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid;
 ctx jsonb; w uuid; rules wow_mail.customer_rules; entry jsonb; num text; wa boolean; sm boolean; deny boolean;
 clients jsonb; more boolean; q text=lower(trim(coalesce(p_data->>'search','')));
begin
 if p_action is null or p_action not in ('get','set') or length(q)>80 then raise exception 'INVALID_REQUEST';end if;
 perform wow_apps.require_access(uid,'management');
 ctx=public.wow_actor(uid,sid,null,false,p_action='set');w=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}' is distinct from 'owner' or w::text is distinct from p_data->>'workspaceId'
    or exists(select from public.wow_platform_owners where user_id=uid and active)
    or exists(select from wow_ops.settings where workspace_id=w and not enabled)
    or exists(select from wow_limits.subscriptions where workspace_id=w and expires_at<=now()) then raise exception 'ACCESS_DENIED';end if;
 if p_action='set' then
   if jsonb_typeof(p_data->'whatsapp') is distinct from 'boolean' or jsonb_typeof(p_data->'sms') is distinct from 'boolean'
      or jsonb_typeof(p_data->'changes') is distinct from 'array' or jsonb_array_length(p_data->'changes')>100
      or exists(select 1 from jsonb_array_elements(p_data->'changes') e group by e->'customerId' having count(*)>1) then raise exception 'INVALID_REQUEST';end if;
   insert into wow_mail.customer_rules(workspace) values(w) on conflict do nothing;
   select * into rules from wow_mail.customer_rules where workspace=w for update;
   if rules.revision is distinct from (p_data->>'revision')::bigint then raise exception 'CONFLICT';end if;
   if (not rules.whatsapp and (p_data->>'whatsapp')::boolean and p_data#>'{providers,whatsapp}' is distinct from 'true'::jsonb)
     or (not rules.sms and (p_data->>'sms')::boolean and p_data#>'{providers,sms}' is distinct from 'true'::jsonb)
     then raise exception 'PROVIDER_NOT_CONFIGURED';end if;
   for entry in select value from jsonb_array_elements(p_data->'changes') loop
     if jsonb_typeof(entry->'whatsapp') is distinct from 'boolean' or jsonb_typeof(entry->'sms') is distinct from 'boolean'
       or jsonb_typeof(entry->'blocked') is distinct from 'boolean' then raise exception 'INVALID_REQUEST';end if;
     select wow_mail.delivery_phone(payload->>'phone') into num from public.wow_records
       where workspace_id=w and store='companies' and record_id=entry->'customerId' and deleted_at is null;
     if num is null or num is distinct from entry->>'phone' then raise exception 'CONFLICT';end if;
     wa=(entry->>'whatsapp')::boolean; sm=(entry->>'sms')::boolean; deny=(entry->>'blocked')::boolean;
     if ((wa or sm) and (deny or num='')) or (sm and num !~ '^\+905[0-9]{9}$') then raise exception 'INVALID_REQUEST';end if;
     insert into wow_mail.customer_permissions(workspace,customer_id,phone,whatsapp,sms,blocked,changed_by,changed_at)
     values(w,entry->'customerId',num,wa,sm,deny,uid,now()) on conflict(workspace,customer_id) do update
      set phone=excluded.phone,whatsapp=excluded.whatsapp,sms=excluded.sms,blocked=excluded.blocked,changed_by=uid,changed_at=now();
   end loop;
   update wow_mail.customer_rules set whatsapp=(p_data->>'whatsapp')::boolean,sms=(p_data->>'sms')::boolean,
      revision=revision+1,changed_by=uid,changed_at=now() where workspace=w;
   -- A revoked reservation must not spring back to life after re-enabling.
   update wow_mail.invoice_deliveries d set revoked=true,status=case when status='queued' then 'cancelled' else status end where d.workspace=w and d.automatic and d.status in ('queued','sending')
     and not wow_mail.auto_allowed(w,d.company_id,d.destination,d.channel);
 end if;
 select * into rules from wow_mail.customer_rules where workspace=w;
 with page as (
   select record_id as id,left(coalesce(payload->>'name',''),160) as label,wow_mail.delivery_phone(payload->>'phone') phone
    from public.wow_records where workspace_id=w and store='companies' and deleted_at is null
     and (q='' or strpos(lower(payload->>'name'),q)>0 or strpos(wow_mail.delivery_phone(payload->>'phone'),q)>0)
    order by 2,1 limit 101
 ), listed as (select * from page order by label,id limit 100)
 select coalesce(jsonb_agg(jsonb_build_object('customerId',l.id,'name',l.label,'phone',l.phone,
    'whatsapp',coalesce(p.whatsapp and l.phone=p.phone,false),'sms',coalesce(p.sms and l.phone=p.phone,false),
    'blocked',coalesce(p.blocked,false)) order by l.label,l.id),'[]'::jsonb),(select count(*)>100 from page)
 into clients,more from listed l left join wow_mail.customer_permissions p on p.workspace=w and p.customer_id=l.id;
 return jsonb_build_object('revision',coalesce(rules.revision,0),'whatsapp',coalesce(rules.whatsapp,false),
    'sms',coalesce(rules.sms,false),'customers',clients,'truncated',more);
end $$;
revoke all on function public.wow_customer_automation(text,jsonb),wow_mail.delivery_phone(text),wow_mail.auto_allowed(uuid,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.wow_customer_automation(text,jsonb) to service_role;

create or replace function wow_mail.automate_invoices(w uuid,uid uuid,sid uuid,ops jsonb)
 returns void language plpgsql security definer set search_path='' as $$
declare ctx jsonb; i public.wow_records; c public.wow_records; num text; ch text; remaining integer;
begin
 if not exists(select from wow_mail.customer_rules r where r.workspace=w and (r.sms or r.whatsapp)) then return;end if;
 if not exists(select from jsonb_array_elements(ops) o where o->>'store'='invoices' and o->>'kind'='put' and o->>'baseRevision'='0') then return;end if;
 perform wow_apps.require_access(uid,'@business');
 ctx=public.wow_actor(uid,sid,null,false,false);
 if ctx->>'workspaceId' is distinct from w::text or wow_mail.invoice_access(ctx) is not true or
   exists(select from wow_ops.settings where workspace_id=w and not enabled) or
   exists(select from wow_limits.subscriptions where workspace_id=w and expires_at<=now()) then return;end if;
 perform 1 from wow_mail.customer_rules where workspace=w for update;
 select 100-count(*) into remaining from wow_mail.invoice_deliveries where workspace=w and created_at>now()-interval '24 hours';
 for i in select v.* from jsonb_array_elements(ops) o join public.wow_records v on
     v.workspace_id=w and v.store='invoices' and v.record_id=o->'id' and v.revision=1 and v.deleted_at is null
     and v.updated_by=uid
     where o->>'store'='invoices' and o->>'kind'='put' and o->>'baseRevision'='0'
 loop
   if wow_mail.invoice_eligible(i.payload) is not true or nullif(btrim(i.payload->>'invNo'),'') is null
     or jsonb_typeof(i.payload->'items') is distinct from 'array' or jsonb_typeof(i.payload->'grandTotal') is distinct from 'number'
     or length(i.payload->>'invNo')>120 then continue;end if;
   if jsonb_array_length(i.payload->'items') not between 1 and 250 then continue;end if;
   select * into c from public.wow_records where workspace_id=w and store='companies' and record_id=i.payload->'companyId' and deleted_at is null;
   if c.record_id is null or nullif(btrim(i.payload->>'companyName'),'') is null
     or btrim(i.payload->>'companyName') is distinct from btrim(c.payload->>'name') then continue;end if;
   num=wow_mail.delivery_phone(c.payload->>'phone');
   foreach ch in array array['whatsapp','sms'] loop
     if remaining<=0 then return;end if;
     if not wow_mail.auto_allowed(w,c.record_id,num,ch) then continue;end if;
     insert into wow_mail.invoice_deliveries(workspace,invoice_id,invoice_revision,company_id,company_revision,
         author,session_id,epoch,channel,destination,automatic)
      values(w,i.record_id,i.revision,c.record_id,c.revision,uid,sid,(ctx#>>'{account,sessionVersion}')::bigint,ch,num,true)
      on conflict(workspace,invoice_id,channel) do nothing;
     if found then remaining=remaining-1;end if;
   end loop;
 end loop;
end $$;
revoke all on function wow_mail.automate_invoices(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- Extend the installed procedures, including their existing app and mail-format checks.
-- Fail the migration on ambiguous boundaries. Never replace them with a base schema.
do $install$
declare r record; original text; fn regprocedure;
begin
 for r in select * from (values
 ('public.wow_service(text,jsonb)',
   $src$perform public.wow_push_enqueue(wid,uid,coalesce(p_data->'pushEvents','[]'),coalesce(p_data->>'origin','live'));$src$,
   $dst$perform public.wow_push_enqueue(wid,uid,coalesce(p_data->'pushEvents','[]'),coalesce(p_data->>'origin','live'));
    if coalesce(p_data->>'origin','live')='live' then
      begin perform wow_mail.automate_invoices(wid,uid,sid,p_data->'operations');
      exception when others then raise warning 'Customer notification skipped (%)',sqlstate;
      end;
    end if;$dst$),
 ('public.wow_mark_invoice(text,jsonb)',
   $src$dest=case j.channel when 'email' then wow_mail.email(c.payload->>'email') else wow_mail.phone(c.payload->>'phone') end;$src$,
   $dst$if j.automatic then
         if not j.revoked and wow_mail.auto_allowed(j.workspace,j.company_id,j.destination,j.channel)
          and wow_apps.permitted(j.author,'@business') then
           dest=wow_mail.delivery_phone(c.payload->>'phone');
         end if;
       else
         dest=case j.channel when 'email' then wow_mail.email(c.payload->>'email') else wow_mail.phone(c.payload->>'phone') end;
       end if;$dst$),
 ('public.wow_mark_invoice(text,jsonb)',
   $src$do update set id=excluded.id,mail_format=excluded.mail_format$src$,
   $dst$do update set automatic=false,revoked=false,id=excluded.id,mail_format=excluded.mail_format$dst$)
 ) v(name,a,b) loop
   fn=r.name::regprocedure;original=pg_get_functiondef(fn);
   if strpos(original,r.b)>0 then continue;end if;
   if (length(original)-length(replace(original,r.a,'')))<>length(r.a) then raise exception 'Unexpected function definition %',r.name;end if;
   execute replace(original,r.a,r.b);
 end loop;
end $install$;
commit;
