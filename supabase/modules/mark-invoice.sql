-- A deliberate card action reserves each channel once. The worker recreates PDF
-- bytes only from matching saved revisions. No historical invoice is enqueued.
begin;
create table if not exists wow_mail.invoice_deliveries (
 id uuid primary key default gen_random_uuid(), workspace uuid not null references public.wow_workspaces on delete cascade,
 invoice_id jsonb not null, invoice_revision bigint not null, company_id jsonb not null, company_revision bigint not null,
 author uuid not null references public.wow_accounts on delete cascade, session_id uuid not null, epoch bigint not null,
 channel text not null check(channel in ('email','whatsapp')), destination text not null,
 status text not null default 'queued' check(status in ('queued','sending','accepted','uncertain','failed','prepare_failed','cancelled')),
 created_at timestamptz not null default now(), started_at timestamptz, receipt text,
 unique(workspace,invoice_id,channel)
);
alter table wow_mail.invoice_deliveries enable row level security;
revoke all on wow_mail.invoice_deliveries from public,anon,authenticated;
create index if not exists wow_invoice_delivery_due on wow_mail.invoice_deliveries(created_at) where status='queued';
create or replace function wow_mail.invoice_access(ctx jsonb) returns boolean language sql immutable set search_path='' as $$
 select wow_mail.can(ctx,'invoices.export') and wow_mail.can(ctx,'customers.view')
    and wow_mail.can(ctx,'communications.edit') and wow_mail.can(ctx,'communications.export');
$$;

create or replace function wow_mail.invoice_eligible(p jsonb) returns boolean language sql immutable set search_path='' as $$
 select p is not null and not exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided']) k
  where p->k='true'::jsonb) and lower(coalesce(p->>'status','')) not in ('draft','void','cancelled','canceled');
$$;
create or replace function public.wow_mark_invoice(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ctx jsonb;wid uuid;uid uuid;sid uuid;i public.wow_records;c public.wow_records;j wow_mail.invoice_deliveries;
 contact jsonb; ch text; dest text; outcome text; states jsonb='{}'; ready jsonb=p_data->'providers'; lines jsonb;
begin
 if p_action='finish' then
   if p_data->>'status' not in ('failed','accepted','uncertain','prepare_failed','cancelled') then raise exception 'INVALID_REQUEST';end if;
   update wow_mail.invoice_deliveries set status=p_data->>'status',receipt=left(p_data->>'receipt',180)
    where id=(p_data->>'id')::uuid and status='sending';
   return '{}';
 end if;
 if p_action in ('claim','recheck') then
   if p_action='claim' then
     update wow_mail.invoice_deliveries set status='uncertain' where status='sending' and started_at<now()-interval '10 minutes';
     update wow_mail.invoice_deliveries set status='cancelled' where status='queued' and created_at<now()-interval '24 hours';
     select * into j from wow_mail.invoice_deliveries d where d.status='queued'
       and (p_data->>'workspace' is null or d.workspace=(p_data->>'workspace')::uuid and d.invoice_id=p_data->'invoiceId')
       order by d.created_at,d.id for update skip locked limit 1;
   else
     select * into j from wow_mail.invoice_deliveries where id=(p_data->>'id')::uuid and status='sending' for update;
   end if;
   if j.id is null then return '{}';end if;
   begin
     ctx=public.wow_actor(j.author,j.session_id,j.epoch,false,false);
   exception when sqlstate 'P0001' then ctx=null;end;
   if ctx->>'workspaceId'=j.workspace::text and wow_mail.invoice_access(ctx)
      and not exists(select from wow_ops.settings where workspace_id=j.workspace and not enabled)
      and not exists(select from wow_limits.subscriptions where workspace_id=j.workspace and expires_at<=now()) then
     select * into i from public.wow_records where workspace_id=j.workspace and store='invoices'
       and record_id=j.invoice_id and revision=j.invoice_revision and deleted_at is null;
     select * into c from public.wow_records where workspace_id=j.workspace and store='companies'
       and record_id=j.company_id and revision=j.company_revision and deleted_at is null;
     if i.payload->'companyId'=c.record_id and wow_mail.invoice_eligible(i.payload) then
       dest=case j.channel when 'email' then wow_mail.email(c.payload->>'email') else wow_mail.phone(c.payload->>'phone') end;
     end if;
   end if;
   if dest is distinct from j.destination then
     update wow_mail.invoice_deliveries set status='cancelled' where id=j.id;return '{}';
   end if;
   if p_action='recheck' then return jsonb_build_object('valid',true);end if;
   update wow_mail.invoice_deliveries set status='sending',started_at=now() where id=j.id;
   select jsonb_agg(jsonb_build_object('name',l->'name','color',l->'color','dimensions',l->'dimensions','qty',l->'qty','priceUSD',l->'priceUSD','totalUSD',l->'totalUSD') order by ord)
    into lines from jsonb_array_elements(i.payload->'items') with ordinality item(l,ord);
   return jsonb_build_object('id',j.id,'workspace',j.workspace,'channel',j.channel,'destination',dest,
     'invoice',jsonb_build_object('issuer',(select name from public.wow_workspaces where id=j.workspace),
       'number',i.payload->>'invNo','buyer',i.payload->>'companyName','contact',i.payload->>'buyerName',
       'date',coalesce(nullif(i.payload->>'regDate',''),nullif(i.payload->>'date',''),left(i.payload->>'createdAt',10),''),
       'issuedAt',i.updated_at,'language',i.payload->>'printLang','currency',coalesce(nullif(i.payload->>'currency',''),'USD'),
       'rate',case i.payload->>'currency' when 'EUR' then i.payload->'usdEur' when 'TRY' then i.payload->'usdTry' else '1'::jsonb end,
       'lines',lines,'subtotal',i.payload->'subtotalUSD','discount',i.payload->'discountUSD','tax',i.payload->'kdvAmtUSD','total',i.payload->'grandTotal',
       'deposit',i.payload->'depositUSD','paid',i.payload->'totalPaidUSD','balance',i.payload->'remainingUSD'));
 end if;
 if p_action not in ('send','status') then raise exception 'INVALID_ACTION';end if;
 uid=(p_data->>'userId')::uuid;sid=(p_data->>'sessionId')::uuid;
 ctx=public.wow_actor(uid,sid,null,true,p_action='send');wid=(ctx->>'workspaceId')::uuid;
 if wid::text is distinct from p_data->>'workspaceId' or not wow_mail.invoice_access(ctx) then raise exception 'ACCESS_DENIED';end if;
 if exists(select from wow_ops.settings where workspace_id=wid and not enabled) then raise exception 'ACCESS_DENIED';end if;
 if exists(select from wow_limits.subscriptions where workspace_id=wid and expires_at<=now()) then raise exception 'SUBSCRIPTION_EXPIRED';end if;
 select * into i from public.wow_records where workspace_id=wid and store='invoices' and record_id=p_data->'invoiceId' and deleted_at is null;
 if i.record_id is null or not wow_mail.invoice_eligible(i.payload) then raise exception 'INVALID_INVOICE';end if;
 select * into c from public.wow_records where workspace_id=wid and store='companies' and record_id=i.payload->'companyId' and deleted_at is null;
 if c.record_id is null then raise exception 'INVALID_RECIPIENT';end if;
 if p_action='send' then
   if i.revision is distinct from (p_data->>'invoiceRevision')::bigint or c.revision is distinct from (p_data->>'companyRevision')::bigint
      or c.record_id is distinct from p_data->'companyId' or i.payload->>'invNo' is distinct from p_data->>'number'
      or i.payload->'grandTotal' is distinct from p_data->'total' then raise exception 'CONFLICT';end if;
   if nullif(btrim(i.payload->>'companyName'),'') is null or nullif(btrim(i.payload->>'invNo'),'') is null
       or jsonb_typeof(i.payload->'items') is distinct from 'array' then raise exception 'INVALID_INVOICE';end if;
   if jsonb_array_length(i.payload->'items') not between 1 and 250 then raise exception 'INVALID_INVOICE';end if;
 end if;
 contact=wow_mail.source(ctx,'company',c.record_id);
 foreach ch in array array['email','whatsapp'] loop
   select * into j from wow_mail.invoice_deliveries d where d.workspace=wid and d.invoice_id=i.record_id and d.channel=ch;
   outcome=j.status;
   -- Only definitive pre-provider cancellations or a corrected unrenderable
   -- invoice can be rearmed by another explicitly authorized card action.
   if p_action='send' and (outcome='cancelled' or outcome='prepare_failed' and j.invoice_revision<>i.revision) then outcome=null;end if;
   if outcome is null then
     dest=contact->>(case ch when 'email' then 'email' else 'phone' end);
     if ready->ch is distinct from 'true'::jsonb then outcome='unconfigured';
     elsif coalesce(dest,'')='' then outcome='missing';
     elsif p_action='send' then
       if (select count(*) from wow_mail.invoice_deliveries where workspace=wid and created_at>now()-interval '24 hours')>=100 then raise exception 'RATE_LIMITED';end if;
       insert into wow_mail.invoice_deliveries(workspace,invoice_id,invoice_revision,company_id,company_revision,author,session_id,epoch,channel,destination)
        values(wid,i.record_id,i.revision,c.record_id,c.revision,uid,sid,(ctx#>>'{account,sessionVersion}')::bigint,ch,dest)
        on conflict(workspace,invoice_id,channel) do update set id=excluded.id,invoice_revision=excluded.invoice_revision,
          company_id=excluded.company_id,company_revision=excluded.company_revision,author=excluded.author,session_id=excluded.session_id,
          epoch=excluded.epoch,destination=excluded.destination,created_at=now(),started_at=null,receipt=null,status='queued'
        where invoice_deliveries.status in ('cancelled','prepare_failed');
       outcome='queued';
     else outcome='ready';end if;
   end if;
   states=states||jsonb_build_object(ch,outcome);
 end loop;
 return jsonb_build_object('channels',states);
end $$;
revoke all on function public.wow_mark_invoice(text,jsonb),wow_mail.invoice_access(jsonb),wow_mail.invoice_eligible(jsonb) from public,anon,authenticated;
grant execute on function public.wow_mark_invoice(text,jsonb) to service_role;
create or replace function public.wow_communications_wake() returns bigint
language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_mail.messages m join public.wow_workspaces w on w.id=m.workspace
  left join wow_ops.settings s on s.workspace_id=w.id where m.archived_at is null and m.status in('queued','sending','retry')
  and coalesce(m.lease_until,m.next_attempt_at)<=now() and w.status='active' and coalesce(s.enabled,true))
  and not exists(select from wow_mail.invoice_deliveries d where d.status='queued' or d.status='sending' and d.started_at<now()-interval '10 minutes')
  and not exists(select from wow_mail.statements j where j.status='queued' and j.scheduled_at<=now()
    or j.status='sending' and j.started_at<now()-interval '10 minutes') then return null;end if;
 select * into worker from wow_ops.storage_worker();if worker.endpoint is null then return null;end if;
 update public.wow_push_control set mail_last_wake_at=clock_timestamp() where singleton and (mail_last_wake_at is null or mail_last_wake_at<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;
commit;
