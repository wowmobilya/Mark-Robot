-- After subscription-requests, owner-approval-alerts and the shared push modules.
-- An application exists BEFORE any tenant or owner identity is provisioned.
begin;
do $patch$
declare
 guard text; body text; pos integer;
 branch text:=$b$  if p_kind='subscription.request' then
    if p_source is null or p_source !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then return null; end if;
    return (select jsonb_build_object('requestId',r.id)
      from wow_limits.subscription_requests r
      join public.wow_platform_owners f on f.user_id=p_recipient and f.active
      join public.wow_accounts a on a.id=f.user_id and a.workspace_id=p_workspace
        and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
      join public.wow_workspaces w on w.id=p_workspace and w.status='active'
      where r.id=p_source::uuid and r.state='pending' and r.created_at>now()-interval '24 hours');
  end if;
$b$;
 marker text:=$m$if coalesce(enabled,false) and sub.id is not null and sub.workspace_id=event.workspace_id$m$;
 restriction text:=$g$
      and (event.kind<>'subscription.request' or (starts_with(sub.device_id,'admin-approval-')
        and sub.bound_at<=event.created_at and sub.p256dh is not null and sub.auth_key is not null))$g$;
begin
 select pg_get_constraintdef(oid) into strict guard from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if strpos(guard,'''subscription.request''')=0 then
  if left(guard,7)<>'CHECK (' or right(guard,1)<>')' then raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';end if;
  alter table public.wow_push_events drop constraint wow_push_events_source_check;
  execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
   substr(guard,8,length(guard)-8)||') or '||
   $guard$(record_store='subscriptions' and kind='subscription.request' and action='created'
   and actor_id is null and recipient_id is not null and record_revision=0 and details='{}'::jsonb
   and jsonb_typeof(record_id)='object' and record_id ?& array['id','recipient']
   and record_id-'id'-'recipient'='{}'::jsonb and jsonb_typeof(record_id->'id')='string'
   and record_id->>'id' ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
   and jsonb_typeof(record_id->'recipient')='string' and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body:=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'''subscription.request''')=0 then
  pos:=strpos(body,E'\nbegin\n');
  if pos=0 then raise exception 'UNEXPECTED_PUSH_PAYLOAD_DEFINITION';end if;
  execute overlay(body placing branch from pos+7 for 0);
 end if;
 body:=pg_get_functiondef('public.wow_push_worker(text,jsonb)'::regprocedure);
 if strpos(body,'''subscription.request''')=0 then
  if array_length(string_to_array(body,marker),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_WORKER';end if;
  execute replace(body,marker,marker||restriction);
 end if;
end $patch$;

create or replace function wow_notify.filter_admin_push_job() returns trigger
language plpgsql security definer set search_path='' as $$
declare admin_device boolean; event_kind text;
begin
 select starts_with(device_id,'admin-approval-') into admin_device from public.wow_push_subscriptions where id=new.subscription_id;
 select kind into event_kind from public.wow_push_events where id=new.event_id;
 if admin_device and event_kind not in ('owner.approval','subscription.request') then return null;end if;
 if event_kind='subscription.request' and admin_device is not true then return null;end if;
 return new;
end $$;
revoke all on function wow_notify.filter_admin_push_job() from public,anon,authenticated,service_role;

create or replace function wow_limits.request_alert() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then
  if old.state='pending' then
   update public.wow_push_jobs j set status='cancelled',last_error='REQUEST_CLOSED',lease_token=null,lease_until=null
    from public.wow_push_events e where e.id=j.event_id and e.record_store='subscriptions'
      and e.kind='subscription.request' and e.record_id->>'id'=old.id::text and j.status in ('pending','leased');
  end if;
  return null;
 end if;
 if new.state<>'pending' then return null;end if;
 with devices as materialized (
  select d.id,d.workspace_id,d.account_id from public.wow_push_active_devices d
   join public.wow_platform_owners f on f.user_id=d.account_id and f.active
   where starts_with(d.device_id,'admin-approval-') and d.bound_at<=new.created_at
    and d.p256dh is not null and d.auth_key is not null
 ), events as (
  insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
   select a.workspace_id,a.account_id,'subscriptions',jsonb_build_object('id',new.id,'recipient',a.account_id),
      0,'subscription.request','created','{}',new.created_at from (select distinct workspace_id,account_id from devices) a
   on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id,recipient_id,workspace_id
 )
 insert into public.wow_push_jobs(event_id,subscription_id)
  select e.id,d.id from events e join devices d on d.account_id=e.recipient_id and d.workspace_id=e.workspace_id
  on conflict(event_id,subscription_id) do nothing;
 return null;
end $$;
revoke all on function wow_limits.request_alert() from public,anon,authenticated,service_role;
drop trigger if exists subscription_request_alert on wow_limits.subscription_requests;
create trigger subscription_request_alert after insert or update of state or delete on wow_limits.subscription_requests
 for each row execute function wow_limits.request_alert();
commit;
