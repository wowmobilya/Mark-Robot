-- Private contact is independent of team rooms and invite handling.
-- Install after founder-contact, subscription-alerts and Management catch-up.
begin;
set local lock_timeout='3s';

create or replace function wow_founder_contact.push_channel(device text,endpoint text,p256 text,auth text)
returns text language sql immutable security invoker set search_path='' as $$
 select case
   when starts_with(device,'admin-approval-') and p256 is not null and auth is not null
     and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
     and not starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/') then 'platform'
   when not starts_with(device,'admin-approval-') and auth is not null
     and starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/wowmanagement:') then 'management'
 end
$$;

-- Resolve the pairing at both preparation and last-mile recheck. No message
-- content, sender names or call signaling ever enter the queue or payload.
create or replace function wow_founder_contact.push_payload(k text,source text,wid uuid,recipient uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare target record;
begin
 if source is null or source !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then return null;end if;
 if k='founder.message' then
   select m.workspace_id,m.owner_id,m.founder_id,m.from_founder,null::text as media,
     m.created_at+interval '24 hours' as deadline into target
     from wow_founder_contact.messages m where m.id=source::uuid and m.created_at>now()-interval '24 hours';
 elsif k in ('founder.call','founder.cancel') then
   select c.workspace_id,c.owner_id,c.founder_id,c.from_founder,c.kind as media,
     case when k='founder.call' then least(c.expires_at,c.caller_until) else c.created_at+interval '2 minutes' end as deadline
     into target from wow_founder_contact.calls c where c.id=source::uuid and
       ((k='founder.call' and c.status='ringing' and
         wow_founder_contact.live(case when c.from_founder then c.founder_id else c.owner_id end,c.caller_session,c.from_founder))
        or (k='founder.cancel' and c.status<>'ringing'));
 else return null;end if;
 if not found or target.deadline<=now()
    or recipient is distinct from (case when target.from_founder then target.owner_id else target.founder_id end)
    or (target.from_founder and target.workspace_id<>wid)
    or not exists(select from public.wow_accounts a where a.id=recipient and a.workspace_id=wid and a.status='active'
       and a.deleted_at is null and (a.expires_at is null or a.expires_at>now()))
    or not exists(select from wow_founder_contact.participants(target.workspace_id) p
       where p.owner_id=target.owner_id and p.founder_id=target.founder_id)
 then return null;end if;
 return jsonb_strip_nulls(jsonb_build_object('contactId',source,'workspaceId',target.workspace_id,
   'destination',case when target.from_founder then 'management' else 'platform' end,
   'mediaKind',target.media,'expiresAt',target.deadline));
end $$;

-- Recipient enrollment is in their own workspace. A founder never needs an
-- account or push subscription in the company they are contacting.
create or replace function wow_founder_contact.enqueue_push()
returns trigger language plpgsql security definer set search_path='' as $$
declare k text; recipient uuid; channel text; sent_at timestamptz:=new.created_at;
begin
 if tg_table_name='messages' then k:='founder.message';
 elsif tg_op='INSERT' then
   if new.status<>'ringing' then return null;end if;
   k:='founder.call';
 else
   if old.status<>'ringing' or new.status='ringing' or new.created_at<=now()-interval '2 minutes' then return null;end if;
   k:='founder.cancel';sent_at:=clock_timestamp();
 end if;
 recipient:=case when new.from_founder then new.owner_id else new.founder_id end;
 channel:=case when new.from_founder then 'management' else 'platform' end;
 with devices as materialized (
   select d.id,d.workspace_id from public.wow_push_active_devices d
    where d.account_id=recipient and d.bound_at<=new.created_at
      and wow_founder_contact.push_channel(d.device_id,d.endpoint,d.p256dh,d.auth_key)=channel
      and (not new.from_founder or d.workspace_id=new.workspace_id)
 ), events as (
   insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
    select distinct d.workspace_id,recipient,'founder-contact',jsonb_build_object('id',new.id,'recipient',recipient),
       0,k,'created','{}'::jsonb,sent_at from devices d
    on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id,workspace_id
 )
 insert into public.wow_push_jobs(event_id,subscription_id)
   select e.id,d.id from events e join devices d on d.workspace_id=e.workspace_id
   on conflict(event_id,subscription_id) do nothing;
 return null;
end $$;
revoke all on function wow_founder_contact.push_channel(text,text,text,text),
 wow_founder_contact.push_payload(text,text,uuid,uuid),wow_founder_contact.enqueue_push()
 from public,anon,authenticated,service_role;
drop trigger if exists founder_message_delivery on wow_founder_contact.messages;
create trigger founder_message_delivery after insert on wow_founder_contact.messages
 for each row execute function wow_founder_contact.enqueue_push();
drop trigger if exists founder_call_delivery on wow_founder_contact.calls;
create trigger founder_call_delivery after insert or update of status on wow_founder_contact.calls
 for each row execute function wow_founder_contact.enqueue_push();

-- Existing Admin devices remain isolated from operational notifications.
create or replace function wow_notify.filter_admin_push_job() returns trigger
language plpgsql security definer set search_path='' as $$
declare admin_device boolean; event_kind text; destination text;
begin
 select starts_with(device_id,'admin-approval-'),wow_founder_contact.push_channel(device_id,endpoint,p256dh,auth_key)
   into admin_device,destination from public.wow_push_subscriptions where id=new.subscription_id;
 select kind into event_kind from public.wow_push_events where id=new.event_id;
 if event_kind in ('founder.message','founder.call','founder.cancel') then
   if destination is null then return null;end if;
   return new;
 end if;
 if destination='management' and event_kind in ('chat','call','call.cancel','call.missed') then return null;end if;
 if admin_device and event_kind not in ('owner.approval','subscription.request') then return null;end if;
 if event_kind='subscription.request' and admin_device is not true then return null;end if;
 return new;
end $$;
revoke all on function wow_notify.filter_admin_push_job() from public,anon,authenticated,service_role;

do $patch$
declare guard text; body text; anchor text; branch text;
begin
 select pg_get_constraintdef(oid) into strict guard from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if strpos(guard,'''founder-contact''')=0 then
   if left(guard,7)<>'CHECK (' or right(guard,1)<>')' or strpos(guard,'''subscription.request''')=0 then
     raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';end if;
   alter table public.wow_push_events drop constraint wow_push_events_source_check;
   execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
     substr(guard,8,length(guard)-8)||') or '||
     $guard$(record_store='founder-contact' and kind in ('founder.message','founder.call','founder.cancel')
       and action='created' and actor_id is null and recipient_id is not null and record_revision=0 and details='{}'::jsonb
       and jsonb_typeof(record_id)='object' and record_id ?& array['id','recipient']
       and record_id-'id'-'recipient'='{}'::jsonb and jsonb_typeof(record_id->'id')='string'
       and record_id->>'id' ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
       and jsonb_typeof(record_id->'recipient')='string' and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body:=pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure);
 anchor:=$a$if p_kind='subscription.request' then$a$;
 branch:=$b$if p_kind in ('founder.message','founder.call','founder.cancel') then
    return wow_founder_contact.push_payload(p_kind,p_source,p_workspace,p_recipient);
  end if;
  $b$;
 if strpos(body,'wow_founder_contact.push_payload(')=0 then
   if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_PAYLOAD';end if;
   execute replace(body,anchor,branch||anchor);
 end if;
 body:=pg_get_functiondef('public.wow_push_worker(text,jsonb)'::regprocedure);
 anchor:=$a$if verified is null then$a$;
 branch:=$b$if event.record_store='founder-contact' and
       (sub.bound_at>event.created_at or verified->>'destination' is null or verified->>'destination'
          is distinct from wow_founder_contact.push_channel(sub.device_id,sub.endpoint,sub.p256dh,sub.auth_key))
      then verified:=null;end if;
    $b$;
 if strpos(body,'wow_founder_contact.push_channel(')=0 then
   if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_WORKER';end if;
   execute replace(body,anchor,branch||anchor);
 end if;
end $patch$;
commit;
