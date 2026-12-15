-- Private order status mail. Only a deployer can bind a workspace to the WOW sender.
-- Changing an audience revokes queued work. No backfill, email override or manual resend.
begin;
create table if not exists wow_mail.order_settings(
 workspace uuid primary key references public.wow_workspaces(id) on delete cascade,
 mode text not null default 'off' check(mode in ('off','all','selected')),
 customer_ids uuid[] not null default '{}',language text not null default 'ar' check(language in ('ar','tr','en','fr','ru')),
 version int not null default 0,owner_id uuid,owner_epoch bigint,updated_at timestamptz not null default now(),
 check(case when mode='selected' then cardinality(customer_ids) between 1 and 100 else cardinality(customer_ids)=0 end)
);
create table if not exists wow_mail.order_jobs(
 order_id uuid primary key references public.wow_gallery_orders(id) on delete cascade,
 workspace uuid not null references wow_mail.order_settings(workspace) on delete cascade,
 customer_id uuid not null,revision int not null,email_hash bytea,created_at timestamptz not null default now(),
 state text not null check(state in ('queued','sending','accepted','failed','delivered','skipped','uncertain')),
 next_at timestamptz,ticket_hash bytea unique,lease_until timestamptz,claimed boolean not null default false,
 attempts int not null default 0,polls int not null default 0,provider_id uuid unique,dispatched_at timestamptz
);
-- Upgrade v705 in place. Preserve accepted messages, provider ids and owner choices.
alter table wow_mail.order_settings
 add column if not exists stages text[] not null default array['pending'] check (
  cardinality(stages) between 1 and 4 and stages <@ array['pending','manufacturing','ready','delivered']),
 add column if not exists include_items boolean not null default true;
alter table wow_mail.order_jobs
 add column if not exists id uuid not null default gen_random_uuid(),
 add column if not exists order_version bigint not null default 1 check(order_version>0),
 add column if not exists stage text not null default 'pending' check(stage in ('pending','manufacturing','ready','delivered'));
do $upgrade$
begin
 if exists(select from pg_constraint where conrelid='wow_mail.order_jobs'::regclass and conname='order_jobs_pkey'
   and pg_get_constraintdef(oid)='PRIMARY KEY (order_id)') then
  alter table wow_mail.order_jobs drop constraint order_jobs_pkey,add primary key(id);
 end if;
end $upgrade$;
create unique index if not exists wow_order_mail_event on wow_mail.order_jobs(order_id,order_version);
create index if not exists wow_order_jobs_due on wow_mail.order_jobs(next_at) where next_at is not null;
create index if not exists wow_order_jobs_dispatch on wow_mail.order_jobs(dispatched_at) where dispatched_at is not null;
create index if not exists wow_order_jobs_scope on wow_mail.order_jobs(workspace,created_at desc);
alter table wow_mail.order_settings enable row level security;
alter table wow_mail.order_jobs enable row level security;
revoke all on wow_mail.order_settings,wow_mail.order_jobs from public,anon,authenticated,service_role;

-- A sample is requested explicitly by the deployer. No public enqueue function,
-- customer identifiers, order data, raw email, automatic retries or shared stats.
create table if not exists wow_mail.order_samples(
 id uuid primary key,mail_hash bytea not null,ticket_hash bytea unique,lease_until timestamptz not null,
 state text not null default 'queued' check(state in ('queued','claimed','sending','accepted','failed','uncertain')),
 requested_at timestamptz not null default now(),provider_id uuid unique
);
alter table wow_mail.order_samples enable row level security;
revoke all on wow_mail.order_samples from public,anon,authenticated,service_role;

-- Only the same verified Auth mailbox used by this active customer is eligible.
create or replace function wow_mail.order_email(w uuid,uid uuid) returns text
language sql stable set search_path='' as $$
 select nullif(wow_mail.email(a.login_email),'') from public.wow_accounts a join auth.users u on u.id=a.id
 where a.workspace_id=w and a.id=uid and a.role='customer' and a.status='active' and a.deleted_at is null
 and (a.expires_at is null or a.expires_at>now()) and lower(u.email)=lower(a.login_email)
 and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now()) and wow_apps.permitted(a.id,'showroom')
 and public.wow_gallery_can(jsonb_build_object('account',public.wow_profile(a)),'myorders.view')
$$;
create or replace function public.wow_order_mail_settings(p_user uuid,p_session uuid,p_workspace uuid,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 ctx jsonb;rule wow_mail.order_settings;chosen uuid[];steps text[];writing boolean:=p_input?'mode';
 q text:=left(lower(btrim(coalesce(p_input->>'search',''))),60);
 start_at int:=greatest(0,least(1000000,coalesce((p_input->>'offset')::int,0)));
 customers jsonb;tot int;stats jsonb;
begin
 ctx:=public.wow_actor(p_user,p_session,null,true,writing);
 if (ctx->>'workspaceId')::uuid is distinct from p_workspace or ctx#>>'{account,role}' is distinct from 'owner'
   or not exists(select from public.wow_accounts a where a.id=p_user and a.role='owner' and a.workspace_id=p_workspace
    and a.deleted_at is null and wow_apps.permitted(a.id,'showroom')) then raise exception 'ACCESS_DENIED';end if;
 select * into rule from wow_mail.order_settings where workspace=p_workspace;
 if not found then
  if writing then raise exception 'ACCESS_DENIED';end if;
  return jsonb_build_object('workspaceId',p_workspace,'available',false);
 end if;
 if writing then
  if not (p_input ?& array['stages','includeItems']) or (p_input->>'version')::int is distinct from rule.version then raise exception 'CONFLICT';end if;
  if jsonb_typeof(p_input->'customerIds') is distinct from 'array' or jsonb_array_length(p_input->'customerIds')>100
    or coalesce(p_input->>'mode','') not in ('off','selected','all')
    or coalesce(p_input->>'language','') not in ('ar','en','tr','fr','ru') then raise exception 'INVALID_INPUT';end if;
  if jsonb_typeof(p_input->'stages') is distinct from 'array' or jsonb_typeof(p_input->'includeItems') is distinct from 'boolean'
   then raise exception 'INVALID_INPUT';end if;
  steps:=array(select step from unnest(array['pending','manufacturing','ready','delivered']) with ordinality as s(step,idx)
   where (p_input->'stages') ? step order by idx);
  if cardinality(steps)=0 or cardinality(steps)<>jsonb_array_length(p_input->'stages') then raise exception 'INVALID_INPUT';end if;
  chosen:=array(select distinct value::uuid from jsonb_array_elements_text(p_input->'customerIds'));
  if cardinality(chosen)<>jsonb_array_length(p_input->'customerIds') or (p_input->>'mode'='selected')<>(cardinality(chosen)>0)
    then raise exception 'INVALID_INPUT';end if;
  if exists(select from unnest(chosen) v where wow_mail.order_email(p_workspace,v) is null) then raise exception 'INVALID_INPUT';end if;
  update wow_mail.order_settings set mode=p_input->>'mode',language=p_input->>'language',customer_ids=chosen,
    stages=steps,include_items=(p_input->>'includeItems')::boolean,version=version+1,updated_at=now(),owner_id=p_user,owner_epoch=(select session_version from public.wow_accounts where id=p_user)
    where workspace=p_workspace and version=rule.version returning * into rule;
  if not found then raise exception 'CONFLICT';end if;
  update wow_mail.order_jobs set state='skipped',next_at=null,ticket_hash=null,lease_until=null,email_hash=null
   where workspace=p_workspace and state='queued' and revision<>rule.version;
 end if;
 -- Show a stale owner grant as disabled until the current owner approves again.
 if rule.mode<>'off' and not exists(select from public.wow_accounts a join auth.users u on u.id=a.id
   where a.workspace_id=p_workspace and a.id=rule.owner_id and a.role='owner' and a.status='active'
   and a.deleted_at is null and a.session_version=rule.owner_epoch and (a.expires_at is null or a.expires_at>now())
   and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
   and wow_apps.permitted(a.id,'showroom')) then
  rule.mode:='off';rule.customer_ids:='{}';
 end if;
 with people as materialized (
  select a.id,left(a.name,100) as name,wow_mail.order_email(p_workspace,a.id) as email from public.wow_accounts a
  where a.workspace_id=p_workspace and a.role='customer' and a.deleted_at is null and a.status='active'
  and (q='' or strpos(lower(a.name),q)>0 or strpos(lower(a.login_email),q)>0)
 ), valid as (select * from people where email is not null)
 select (select count(*) from valid),coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,
 'email',left(t.email,1)||'•••@'||split_part(t.email,'@',2)) order by t.name,t.id)
 from (select * from valid order by name,id offset start_at limit 25)t),'[]'::jsonb) into tot,customers;
 select jsonb_build_object('queued',count(*) filter(where state in ('queued','sending')),
  'accepted',count(*) filter(where state='accepted'),'delivered',count(*) filter(where state='delivered'),
  'failed',count(*) filter(where state in ('failed','uncertain')),'skipped',count(*) filter(where state='skipped'))
 into stats from wow_mail.order_jobs where workspace=p_workspace and created_at>=now()-interval '30 days';
 return jsonb_build_object('workspaceId',p_workspace,'available',true,'version',rule.version,'mode',rule.mode,
 'stages',rule.stages,'includeItems',rule.include_items,'language',rule.language,'customerIds',rule.customer_ids,'customers',customers,'total',tot,'stats',stats);
end $$;

create or replace function wow_mail.capture_order() returns trigger language plpgsql security definer set search_path='' as $$
declare rule wow_mail.order_settings; recipient text;
begin
 if tg_op='UPDATE' and old.status is not distinct from new.status and old.archived_at is not distinct from new.archived_at then return new;end if;
 if tg_op='INSERT' and (new.status<>'pending' or new.version<>1) then return new;end if;
 select * into rule from wow_mail.order_settings where workspace=new.workspace_id and mode<>'off'
  and exists(select from public.wow_accounts a where a.workspace_id=new.workspace_id and a.id=owner_id and a.session_version=owner_epoch and a.role='owner' and a.deleted_at is null and a.status='active')
  and (mode='all' or new.account_id=any(customer_ids)) for share;
 if tg_op='UPDATE' then
  -- Invalidate even a leased earlier event, including when skipping a stage or cancelling.
  update wow_mail.order_jobs set state='skipped',next_at=null,ticket_hash=null,lease_until=null,email_hash=null
   where order_id=new.id and workspace=new.workspace_id and state='queued';
  if old.status is not distinct from new.status or old.version>=new.version or old.archived_at is not null then return new;end if;
 end if;
 if rule.workspace is null or not (new.status=any(rule.stages)) or new.archived_at is not null then return new;end if;
 recipient:=wow_mail.order_email(new.workspace_id,new.account_id);
 insert into wow_mail.order_jobs(order_id,order_version,stage,workspace,customer_id,revision,email_hash,state,next_at)
 values(new.id,new.version,new.status,new.workspace_id,new.account_id,rule.version,sha256(convert_to(recipient,'UTF8')),
 case when recipient is null then 'skipped' else 'queued' end,case when recipient is not null then now() end)
 on conflict(order_id,order_version) do nothing;
 return new;
exception when others then
 -- An unavailable mail subsystem must never roll back a customer's purchase.
 raise warning 'Order notification unavailable (%)',sqlstate;return new;
end $$;
drop trigger if exists wow_order_confirmation on public.wow_gallery_orders;
create trigger wow_order_confirmation after insert or update of status,archived_at on public.wow_gallery_orders for each row execute function wow_mail.capture_order();

-- Exactly one short-lived ticket per claim. A lost POST result is never replayed.
create or replace function public.wow_order_mail_worker(p_ticket uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sample wow_mail.order_samples;job wow_mail.order_jobs;rule wow_mail.order_settings;ord public.wow_gallery_orders;
 recipient text;customer_name text;lines jsonb;outcome text:=p_data->>'state';provider uuid;
begin
 select * into job from wow_mail.order_jobs where ticket_hash=sha256(convert_to(p_ticket::text,'UTF8'))
 and lease_until>clock_timestamp() for update;
 if not found then
  select * into sample from wow_mail.order_samples where ticket_hash=sha256(convert_to(p_ticket::text,'UTF8'))
   and lease_until>clock_timestamp() for update;
  if not found then return '{}';end if;
  if p_action='claim' and sample.state='queued' then
   update wow_mail.order_samples set state='claimed' where id=sample.id;
   return jsonb_build_object('action','preview');
  elsif p_action='prepare' and sample.state='claimed' then
   select w.mailbox into recipient from mark_cost.worker w join public.wow_platform_owners f
  on sha256(convert_to(f.user_id::text,'UTF8'))=w.recipient and f.active
  join auth.users u on u.id=f.user_id and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<now()) and not coalesce(u.is_anonymous,false)
  where w.singleton and w.mailbox is not null and sha256(convert_to(lower(w.mailbox),'UTF8'))=sample.mail_hash;
   if recipient is null then
    update wow_mail.order_samples set state='failed',ticket_hash=null where id=sample.id;
    return '{}';
   end if;
   update wow_mail.order_samples set state='sending' where id=sample.id;
   return jsonb_build_object('id',sample.id,'to',recipient,'preview',true);
  elsif p_action='defer' and sample.state='claimed' then
   update wow_mail.order_samples set state='failed',ticket_hash=null where id=sample.id;
  elsif p_action='finish' and sample.state='sending' and outcome in ('failed','uncertain','accepted') then
   provider:=case when outcome='accepted' then (p_data->>'providerId')::uuid end;
   if outcome='accepted' and provider is null then return '{}';end if;
   update wow_mail.order_samples set state=outcome,ticket_hash=null,provider_id=provider where id=sample.id;
  else return '{}';end if;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='claim' and not job.claimed and job.state in ('queued','accepted') then
  update wow_mail.order_jobs set claimed=true where id=job.id;
  if job.state='accepted' then return jsonb_build_object('action','poll','providerId',job.provider_id);end if;
  return jsonb_build_object('action','send');
 end if;
 if not job.claimed then return '{}';end if;
 if p_action='prepare' and job.state='queued' then
  select * into rule from wow_mail.order_settings where workspace=job.workspace and version=job.revision and job.stage=any(stages)
    and (mode='all' or (mode='selected' and job.customer_id=any(customer_ids)));
  select * into ord from public.wow_gallery_orders where id=job.order_id and workspace_id=job.workspace
    and account_id=job.customer_id and archived_at is null and status=job.stage and version>=job.order_version;
  recipient:=wow_mail.order_email(job.workspace,job.customer_id);
  if ord.id is null or rule.workspace is null or recipient is null or job.email_hash is distinct from sha256(convert_to(recipient,'UTF8'))
   or job.created_at<now()-interval '4 hours'
   or not exists(select from public.wow_accounts a join auth.users u on u.id=a.id
    join public.wow_workspaces w on w.id=a.workspace_id
    where a.workspace_id=job.workspace and w.status='active' and a.id=rule.owner_id and a.role='owner'
     and a.status='active' and a.session_version=rule.owner_epoch and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
     and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
     and wow_apps.permitted(a.id,'showroom'))
   or exists(select from wow_ops.settings where workspace_id=job.workspace and enabled=false)
  then
   update wow_mail.order_jobs set state='skipped',next_at=null,email_hash=null,ticket_hash=null,lease_until=null where id=job.id;
   return '{}';
  end if;
  select left(a.name,72) into customer_name from public.wow_accounts a where id=job.customer_id and workspace_id=job.workspace;
  select jsonb_agg(jsonb_build_object('name',left(l.name,120),'quantity',l.quantity) order by l.position,l.product_id) into lines
   from (select * from public.wow_gallery_lines where rule.include_items and order_id=ord.id and quantity>0 and not hidden order by position,product_id limit 41) l;
  -- Serialize the final quota reservation, separately from the founder alert channel.
  perform pg_advisory_xact_lock(hashtextextended('wow-order-mail',0));
  if (select count(*) from wow_mail.order_jobs where dispatched_at>now()-interval '24 hours')>=80
    or (select count(*) from wow_mail.order_jobs where dispatched_at>now()-interval '1 hour')>=20
    or (select count(*) from wow_mail.order_jobs where customer_id=job.customer_id and dispatched_at>now()-interval '1 hour')>=5 then
   update wow_mail.order_jobs set next_at=now()+interval '20 minutes',ticket_hash=null,lease_until=null where id=job.id;
   return '{}';
  end if;
  update wow_mail.order_jobs set state='sending',dispatched_at=now(),email_hash=null,next_at=null where id=job.id;
  return jsonb_build_object('id',job.id,'stage',job.stage,'includeItems',rule.include_items,'language',rule.language,'to',recipient,'company','WOW Furniture',
    'customer',customer_name,'number',left(ord.number,80),'items',coalesce(lines,'[]'));
 elsif p_action='defer' and job.state='queued' then
  update wow_mail.order_jobs set ticket_hash=null,lease_until=null,next_at=now()+interval '10 minutes' where id=job.id;
 elsif p_action='finish' and job.state='sending' and outcome in ('failed','uncertain','accepted') then
  provider:=case when outcome='accepted' then (p_data->>'providerId')::uuid end;
  if outcome='accepted' and provider is null then return '{}';end if;
  update wow_mail.order_jobs set state=outcome,ticket_hash=null,lease_until=null,provider_id=provider,
   next_at=case when outcome='accepted' then now()+interval '1 minute' end where id=job.id;
 elsif p_action='poll' and job.state='accepted' and outcome in ('accepted','delivered','failed') then
  update wow_mail.order_jobs set state=outcome,ticket_hash=null,lease_until=null,
   next_at=case when outcome='accepted' and polls<3 then now()+interval '10 minutes' end where id=job.id;
 else return '{}';end if;
 return jsonb_build_object('ok',true);
end $$;

create or replace function wow_mail.wake_order() returns bigint language plpgsql set search_path='' as $$
declare secret uuid:=gen_random_uuid();origin text;rid bigint; target uuid;
begin
 update wow_mail.order_samples set state=case when state='sending' then 'uncertain' else 'failed' end,
  ticket_hash=null where ticket_hash is not null and lease_until<now();
 update wow_mail.order_jobs set state='uncertain',ticket_hash=null,lease_until=null where state='sending' and lease_until<now();
 update wow_mail.order_jobs set state='failed',ticket_hash=null,email_hash=null,lease_until=null,next_at=null
  where state='queued' and (lease_until is null or lease_until<now()) and (attempts>=8 or created_at<now()-interval '4 hours');
 update wow_mail.order_jobs set next_at=null,ticket_hash=null,lease_until=null
  where state='accepted' and polls>=3 and lease_until<now();
 select id into target from wow_mail.order_jobs where next_at<=now() and (lease_until is null or lease_until<now())
  and state in ('queued','accepted') order by next_at limit 1 for update skip locked;
 if not found then return null;end if;
 select project_origin into origin from public.wow_push_control where singleton;
 if origin is distinct from 'https://sldthbnigivpsqixccah.supabase.co' then raise exception 'UNEXPECTED_PROJECT';end if;
 update wow_mail.order_jobs set ticket_hash=sha256(convert_to(secret::text,'UTF8')),claimed=false,lease_until=now()+interval '50 seconds',
  attempts=attempts+(state='queued')::int,polls=polls+(state='accepted')::int where id=target;
 select net.http_post(url:=origin||'/functions/v1/mark-subscriptions',headers:=jsonb_build_object(
  'content-type','application/json','x-wow-order-ticket',secret),body:='{}'::jsonb,timeout_milliseconds:=26000) into rid;
 return rid;
end $$;
revoke all on function wow_mail.wake_order(),wow_mail.capture_order(),wow_mail.order_email(uuid,uuid),
 public.wow_order_mail_settings(uuid,uuid,uuid,jsonb),public.wow_order_mail_worker(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wow_order_mail_settings(uuid,uuid,uuid,jsonb),public.wow_order_mail_worker(uuid,text,jsonb) to service_role;
commit;
