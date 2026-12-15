-- Install after worker-device-approval.sql and the shared push modules.
-- A pending login may wake eligible company-owner devices. It never supplies
-- device or employee details to the notification provider.
begin;
do $patch$
declare
 definition text; body text; pos integer;
 branch text:=$branch$  if p_kind='device.request' then
    if p_source is null or p_source !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then return null;end if;
    return (select jsonb_build_object('route','notifications','expiresAt',r.expires_at)
    from wow_worker_access.requests r
    join wow_worker_access.policies p on p.account_id=r.account_id and p.workspace_id=r.workspace_id and p.mode='approval'
    join public.wow_accounts u on u.id=r.account_id and u.workspace_id=r.workspace_id and u.session_version=r.version
      and u.role not in ('owner','customer') and u.status='active' and u.deleted_at is null
      and (u.expires_at is null or u.expires_at>now())
    join public.wow_account_installations b on b.account_id=r.account_id and not b.blocked and b.digest<>r.digest
    join public.wow_workspaces w on w.id=r.workspace_id and w.status='active'
    join public.wow_accounts a on a.workspace_id=w.id and a.id=p_recipient
    where r.id=p_source::uuid and r.workspace_id=p_workspace and a.role='owner'
      and r.decision is null and r.expires_at>clock_timestamp() and wow_apps.permitted(u.id,'@files')
      and not exists(select from public.wow_platform_owners f where f.user_id=u.id and f.active)
      and not exists(select from public.wow_paired_installations i where i.account_id=r.account_id and i.digest=r.digest)
      and a.status='active' and a.deleted_at is null and wow_apps.permitted(a.id,'@business'));
  end if;
$branch$;
begin
 select pg_get_constraintdef(oid) into strict definition from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if strpos(definition,'''device.request''')=0 then
  if left(definition,7)<>'CHECK (' or right(definition,1)<>')' then raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';end if;
  alter table public.wow_push_events drop constraint wow_push_events_source_check;
  execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
   substr(definition,8,length(definition)-8)||') or '||
   $guard$(record_store='worker-device' and kind='device.request' and action='created' and actor_id is null
   and recipient_id is not null and details='{}'::jsonb and jsonb_typeof(record_id)='object'
   and record_id ?& array['id','recipient'] and record_id-'id'-'recipient'='{}'::jsonb
   and jsonb_typeof(record_id->'id')='string' and record_id->>'recipient'=recipient_id::text
   and jsonb_typeof(record_id->'recipient')='string'))$guard$;
 end if;
 body:=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'''device.request''')=0 then
  -- Other push modules may be installed selectively. Preserve their entire
  -- dispatcher and handle only this new owner-only event at entry.
  pos:=strpos(body,E'\nbegin\n');
  if pos=0 then raise exception 'UNEXPECTED_PUSH_PAYLOAD_DEFINITION';end if;
  execute overlay(body placing branch from pos+7 for 0);
 end if;
end $patch$;

-- The owner and @business checks apply to every destination. A Chat-only
-- endpoint additionally requires an active Chat grant. Never infer that grant
-- from general ownership or a web subscription on the same account.
create or replace function wow_apps.worker_alert_channel(uid uuid,device text,endpoint text)
returns boolean language sql stable strict set search_path='' as $$
 select not starts_with(device,'admin-approval-') and
   (not starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/wowchat:')
    or wow_apps.permitted(uid,'chat'))
$$;
revoke all on function wow_apps.worker_alert_channel(uuid,text,text) from public,anon,authenticated,service_role;

-- wow_notify.payload receives the recipient but not the actual subscription.
-- Repeat the endpoint check on the shared prepare/recheck path to catch a
-- permission change after enqueue or even after the worker leased the job.
do $dispatch$
declare
 body text:=pg_get_functiondef('public.wow_push_worker(text,jsonb)'::regprocedure);
 marker text:=$m$verified=wow_notify.payload(event.kind,event.record_id->>'id',event.workspace_id,sub.account_id);$m$;
 guarded text:=$g$if event.kind<>'device.request' or (sub.bound_at<=event.created_at
          and wow_apps.worker_alert_channel(sub.account_id,sub.device_id,sub.endpoint)) then
          verified=wow_notify.payload(event.kind,event.record_id->>'id',event.workspace_id,sub.account_id);
        end if;$g$;
begin
 if strpos(replace(body,E'\r\n',E'\n'),replace(guarded,E'\r\n',E'\n'))>0 then return;end if;
 if (length(body)-length(replace(body,marker,'')))/length(marker)<>1 then
   raise exception 'UNEXPECTED_PUSH_WORKER_DISPATCH';
 end if;
 execute replace(body,marker,guarded);
end $dispatch$;

create or replace function wow_apps.worker_request_alert() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then
  update public.wow_push_jobs j set status='cancelled',last_error='REQUEST_CLOSED',lease_token=null,lease_until=null
   from public.wow_push_events e where e.id=j.event_id and e.workspace_id=old.workspace_id
    and e.record_store='worker-device' and e.record_id->>'id'=old.id::text and j.status in ('pending','leased');
  return null;
 end if;
 if new.decision is not null or new.expires_at<=clock_timestamp() then return null;end if;
 with devices as materialized (
  select d.id,d.account_id from public.wow_push_active_devices d where d.workspace_id=new.workspace_id
   and d.account_role='owner' and d.bound_at<=new.created_at and wow_apps.permitted(d.account_id,'@business')
   and wow_apps.worker_alert_channel(d.account_id,d.device_id,d.endpoint)
 ), events as (
  insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
   select new.workspace_id,o.account_id,'worker-device',jsonb_build_object('id',new.id,'recipient',o.account_id),
    0,'device.request','created','{}',new.created_at from (select distinct account_id from devices) o
   on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id,recipient_id
 )
 insert into public.wow_push_jobs(event_id,subscription_id)
  select e.id,d.id from events e join devices d on d.account_id=e.recipient_id
  on conflict(event_id,subscription_id) do nothing;
 return null;
end $$;
revoke all on function wow_apps.worker_request_alert() from public,anon,authenticated,service_role;
drop trigger if exists worker_request_alert on wow_worker_access.requests;
create trigger worker_request_alert after insert or update of decision or delete on wow_worker_access.requests
 for each row execute function wow_apps.worker_request_alert();
commit;
