begin;

-- Native endpoints are registered by the same authenticated Edge and SQL path
-- as browser endpoints. The transport is attested by the Edge, never by a
-- value copied from the client. Keep all mappings out of the public API.
create table if not exists wow_notify.unified_devices (
  subscription_id uuid primary key references public.wow_push_subscriptions(id) on delete cascade
);
alter table wow_notify.unified_devices enable row level security;
revoke all on wow_notify.unified_devices from public,anon,authenticated,service_role;

do $patch$
declare
 body text;
 old_check text=$old$input->>'endpoint' !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'$old$;
 native_check text=$native$(coalesce(p_data->>'unifiedPushOrigin','') ~ '^https://([a-z0-9-]+\.)+[a-z][a-z0-9-]+$' and
   starts_with(input->>'endpoint',(p_data->>'unifiedPushOrigin')||'/') and
   substr(input->>'endpoint',length(p_data->>'unifiedPushOrigin')+1) ~ '^/up[A-Za-z0-9_-]{8,62}(\?up=1)?$')$native$;
 marker text=$marker$return jsonb_build_object('subscribed',true,$marker$;
begin
 body=pg_get_functiondef('public.wow_push_api(text,jsonb)'::regprocedure);
 if strpos(body,'wow_notify.unified_devices')=0 then
   if strpos(body,old_check)=0 or strpos(body,marker)=0 then raise exception 'UNEXPECTED_PUSH_SUBSCRIBE_DEFINITION';end if;
   body=replace(body,old_check,'('||old_check||' and not '||native_check||')');
   execute replace(body,marker,'if '||native_check||' then insert into wow_notify.unified_devices values(sub_id) on conflict do nothing;end if; '||marker);
 end if;
end $patch$;

-- Stop ringing only on native installations eligible for the original
-- invitation. In a group, answering silences the respondent's other devices
-- while the remaining invited participants may continue ringing.
create or replace function wow_voice.queue_native_ring_end() returns trigger
language plpgsql security definer set search_path='' as $$
declare c wow_voice.calls;notice_id uuid;target_ids uuid[];
begin
 select * into c from wow_voice.calls where id=new.call_id;
 if c.id is null or c.ring_until<=now() then return new;end if;
 select array_agg(d.id) into target_ids
 from public.wow_push_events ring join public.wow_push_jobs j on j.event_id=ring.id
 join wow_notify.unified_devices native on native.subscription_id=j.subscription_id
 join public.wow_push_active_devices d on d.id=native.subscription_id
 where ring.record_store='voice' and ring.kind='call' and ring.workspace_id=c.workspace_id
 and ring.recipient_id=new.account_id and ring.record_id=jsonb_build_object('id',c.id,'recipient',new.account_id)
 and d.account_id=new.account_id and d.workspace_id=c.workspace_id and d.bound_at<=c.created_at;
 if target_ids is null then return new;end if;
 insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details)
 values(c.workspace_id,new.account_id,'voice',jsonb_build_object('id',c.id,'recipient',new.account_id),0,'call.cancel','updated','{}')
 on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into notice_id;
 if notice_id is not null then
   insert into public.wow_push_jobs(event_id,subscription_id) select notice_id,unnest(target_ids)
   on conflict(event_id,subscription_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function wow_voice.queue_native_ring_end() from public,anon,authenticated,service_role;
drop trigger if exists wow_native_ring_end on wow_voice.participants;
create trigger wow_native_ring_end after update of status on wow_voice.participants
for each row when(old.status='invited' and new.status<>'invited') execute function wow_voice.queue_native_ring_end();

do $patch$
declare
 definition text;body text;pos integer;
 branch text=$branch$
 if p_kind='call.cancel' then
   select jsonb_build_object('callId',c.id,'roomId',c.room_id,'expiresAt',c.ring_until) into notice
   from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id
   join wow_collab.rooms r on r.id=c.room_id and r.workspace_id=c.workspace_id and r.active
   join wow_collab.members m on m.room_id=r.id and m.account_id=p.account_id and m.state='active'
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.workspace_id=p_workspace and c.id::text=p_source and p.account_id=p_recipient
   and p.status<>'invited' and c.caller_id<>p_recipient and c.ring_until>now()
   and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,r)
   and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions));
   return notice;
 end if;
$branch$;
begin
 select pg_get_constraintdef(oid) into strict definition from pg_constraint
 where conrelid='public.wow_push_events'::regclass and conname='wow_push_events_source_check';
 if strpos(definition,'''call.cancel''')=0 then
   if left(definition,7)<>'CHECK (' or right(definition,1)<>')' then raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';end if;
   alter table public.wow_push_events drop constraint wow_push_events_source_check;
   execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
   substr(definition,8,length(definition)-8)||') or '||
   $guard$(kind='call.cancel' and record_store='voice' and action='updated' and actor_id is null
   and recipient_id is not null and details='{}'::jsonb and jsonb_typeof(record_id)='object'
   and record_id ?& array['id','recipient'] and record_id-'id'-'recipient'='{}'::jsonb
   and jsonb_typeof(record_id->'id')='string' and record_id->>'recipient'=recipient_id::text))$guard$;
 end if;
 body=replace(pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure),E'\r\n',E'\n');
 if strpos(body,'''call.cancel''')=0 then
   pos=strpos(body,E'\nbegin\n');
   if pos=0 then raise exception 'UNEXPECTED_PUSH_PAYLOAD_DEFINITION';end if;
   execute overlay(body placing branch from pos+7 for 0);
 end if;
end $patch$;
commit;
