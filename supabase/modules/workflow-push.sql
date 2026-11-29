-- Workflow device delivery is installed after the workflow and existing push modules.
begin;

alter table wow_workflow.inbox add column if not exists push_generation uuid;
create table if not exists wow_workflow.push_notices(
 id uuid primary key,wid uuid not null,inbox_id uuid not null,recipient uuid not null references public.wow_accounts,
 kind text not null check(kind in('workflow.task','workflow.notice')),input_fingerprint bytea not null,
 created_at timestamptz not null default now(),foreign key(wid,inbox_id) references wow_workflow.inbox on delete cascade);
create index if not exists workflow_push_notice_inbox on wow_workflow.push_notices(wid,inbox_id,created_at);
alter table wow_workflow.push_notices enable row level security;
revoke all on wow_workflow.push_notices from public,anon,authenticated,service_role;

create or replace function public.wow_push_eligible(p_role text,p_permissions text[]) returns boolean
language sql immutable set search_path='' as $$
 select p_role='owner' or p_permissions && array['chat.view','gallery.view','orders.view','myorders.view','tasks.view']
$$;

-- Readiness means the installed path and its existing VAPID worker configuration
-- are available. Device subscription and company consent remain separate gates.
create or replace function wow_workflow.push_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.wow_push_control c where c.singleton and c.enabled
 and c.project_origin~'^https://[a-z0-9]{20}\.supabase\.co$'
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_worker_url')=c.project_origin||'/functions/v1/wow-cloud/push-worker'
 and length((select decrypted_secret from vault.decrypted_secrets where name='wow_push_worker_token')) between 32 and 256
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_public')~'^[A-Za-z0-9_-]{87}$'
 and (select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_private')~'^[A-Za-z0-9_-]{43}$'
 and coalesce((select decrypted_secret from vault.decrypted_secrets where name='wow_push_vapid_subject'),'')~'^(https://|mailto:)'
 and exists(select from cron.job where jobname='wow-push-retry' and active and schedule='* * * * *' and command='select public.wow_push_wake();')
 and (select count(*) from pg_trigger where tgenabled in('O','A') and
   ((tgrelid='wow_workflow.inbox'::regclass and tgname in('wow_workflow_push_generation','wow_workflow_push_enqueue'))
   or (tgrelid='wow_workflow.automation'::regclass and tgname='wow_workflow_push_opt_out')))=3)
$$;

-- A reopened inbox row is a new activation even when the source quantities have
-- not changed. Old provider retries cannot inherit this new delivery authority.
create or replace function wow_workflow.push_generation() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
 new.push_generation=case when new.state in('open','notice') then gen_random_uuid() end;
 elsif new.state in('open','notice') and old.state not in('open','notice') then new.push_generation=gen_random_uuid();
 else new.push_generation=old.push_generation;end if;
 return new;
end $$;

create or replace function wow_workflow.enqueue_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs;eid uuid;category text;
begin
 if tg_op='UPDATE' and old.push_generation is not null and
 (new.push_generation is distinct from old.push_generation or new.state not in('open','notice')) then
 update public.wow_push_jobs j set status='cancelled',last_error='WORKFLOW_CHANGED',lease_token=null,lease_until=null
 from public.wow_push_events e where e.id=j.event_id and e.workspace_id=new.wid and e.record_store='workflow'
 and e.record_id->>'id'=old.push_generation::text and j.status in('pending','leased');
 end if;
 if new.state not in('open','notice') or new.push_generation is null or
 (tg_op='UPDATE' and new.push_generation is not distinct from old.push_generation) then return null;end if;
 if not exists(select from wow_workflow.automation a where a.wid=new.wid and a.push_enabled)
 or not wow_workflow.push_ready() then return null;end if;
 if not exists(select from public.wow_push_active_devices d where d.workspace_id=new.wid and d.account_id=new.recipient
 and d.bound_at<=now() and not starts_with(d.device_id,'admin-approval-')) then return null;end if;
 select * into strict r from wow_workflow.runs where wid=new.wid and id=new.run_id;
 category=case when new.kind='notify' then 'workflow.notice' else 'workflow.task' end;
 insert into wow_workflow.push_notices(id,wid,inbox_id,recipient,kind,input_fingerprint)
 values(new.push_generation,new.wid,new.id,new.recipient,category,sha256(convert_to(r.input::text,'UTF8'))) on conflict do nothing;
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details)
 values(new.wid,new.recipient,'workflow',jsonb_build_object('id',new.push_generation,'recipient',new.recipient),0,category,'created','{}')
 on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into eid;
 if eid is not null then
 insert into public.wow_push_jobs(event_id,subscription_id) select eid,d.id from public.wow_push_active_devices d
 where d.workspace_id=new.wid and d.account_id=new.recipient and d.bound_at<=now() and not starts_with(d.device_id,'admin-approval-')
 on conflict(event_id,subscription_id) do nothing;
 end if;return null;
end $$;
drop trigger if exists wow_workflow_push_generation on wow_workflow.inbox;
create trigger wow_workflow_push_generation before insert or update of state on wow_workflow.inbox
 for each row execute function wow_workflow.push_generation();
drop trigger if exists wow_workflow_push_enqueue on wow_workflow.inbox;
create trigger wow_workflow_push_enqueue after insert or update of state on wow_workflow.inbox
 for each row execute function wow_workflow.enqueue_push();

-- Company opt-out permanently withdraws queued delivery authority. A later
-- opt-in authorizes future assignments, without reviving old pending or leased jobs.
create or replace function wow_workflow.cancel_push_on_opt_out() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.wow_push_jobs j set status='cancelled',last_error='WORKFLOW_PUSH_DISABLED',lease_token=null,lease_until=null
 from public.wow_push_events e where e.id=j.event_id and e.workspace_id=old.wid and e.record_store='workflow'
 and j.status in('pending','leased');
 return null;
end $$;
drop trigger if exists wow_workflow_push_opt_out on wow_workflow.automation;
create trigger wow_workflow_push_opt_out after update of push_enabled on wow_workflow.automation
 for each row when (old.push_enabled and not new.push_enabled) execute function wow_workflow.cancel_push_on_opt_out();

-- The existing worker invokes this during both preparation and its immediate
-- pre-send recheck. Only a fixed route and event class leave the database.
create or replace function wow_workflow.push_payload(p_id uuid,p_workspace uuid,p_recipient uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',n.kind,'route','workflows','tab','inbox')
 from wow_workflow.push_notices n join wow_workflow.inbox i on i.wid=n.wid and i.id=n.inbox_id and i.push_generation=n.id
 join wow_workflow.runs r on r.wid=i.wid and r.id=i.run_id
 join wow_workflow.versions v on (v.wid,v.id,v.revision)=(r.wid,r.definition,r.version)
 join wow_workflow.automation cfg on cfg.wid=r.wid and cfg.push_enabled
 join wow_workflow.eligible(p_workspace) a on a.id=p_recipient
 cross join lateral(select f.node from jsonb_array_elements(v.graph->'nodes') f(node) where f.node->>'id'=i.node) s
 where n.id=p_id and n.wid=p_workspace and n.recipient=p_recipient and i.recipient=p_recipient
 and n.created_at>now()-interval '24 hours' and wow_workflow.push_ready()
 and n.input_fingerprint=sha256(convert_to(r.input::text,'UTF8'))
 and ((n.kind='workflow.notice' and i.kind='notify' and i.state='notice' and r.state in('active','completed'))
   or (n.kind='workflow.task' and i.kind in('task','materialReview') and i.state='open' and r.state='active' and r.path->r.current_index->>'id'=i.node))
 and (exists(select from wow_workflow.recipients(r.wid,s.node->'recipients',i.kind) x where x.id=p_recipient)
   or (i.fallback and a.role='owner' and not exists(select from wow_workflow.recipients(r.wid,s.node->'recipients',i.kind))))
$$;

-- Extend the already installed source allowlist and formatter rather than
-- replacing the existing chat, gallery, call, support or announcement branches.
do $patch$
declare definition text;expression text;body text;
 marker text=E'begin\n  if p_kind=';
 replacement text=$body$begin
  -- Workflow notice authorization.
  if p_kind in('workflow.task','workflow.notice') then
    if p_source is null or p_source !~* '^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}$' then return null;end if;
    notice=wow_workflow.push_payload(p_source::uuid,p_workspace,p_recipient);
    if notice->>'kind' is distinct from p_kind then return null;end if;
    return notice-'kind';
  end if;
  if p_kind=$body$;
begin
 select pg_get_constraintdef(oid) into definition from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if definition is null then raise exception 'WORKFLOW_PUSH_SOURCE_GUARD_MISSING';end if;
 if strpos(definition,'''workflow''')=0 then
 if left(definition,7)<>'CHECK (' or right(definition,1)<>')' then raise exception 'WORKFLOW_PUSH_SOURCE_GUARD_CHANGED';end if;
 expression=substr(definition,8,length(definition)-8);
 alter table public.wow_push_events drop constraint wow_push_events_source_check;
 execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||expression||') or '
 ||$guard$(record_store='workflow' and kind in('workflow.task','workflow.notice') and action='created' and actor_id is null and recipient_id is not null
 and details='{}'::jsonb and jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
 and record_id ?& array['id','recipient'] and record_id-'id'-'recipient'='{}'::jsonb and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'-- Workflow notice authorization.')=0 then
 if strpos(body,marker)=0 then raise exception 'WORKFLOW_PUSH_PAYLOAD_HOOK_MISSING';end if;
 execute replace(body,marker,replacement);
 end if;
end $patch$;

revoke all on function wow_workflow.push_ready(),wow_workflow.push_generation(),wow_workflow.enqueue_push(),wow_workflow.cancel_push_on_opt_out(),wow_workflow.push_payload(uuid,uuid,uuid)
 from public,anon,authenticated,service_role;
commit;
