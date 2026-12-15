-- Read the Chat installation's own outbox. Reuse the fanout and binding
-- indexes installed by management-catchup.sql. No worker lease is consumed.
begin;
create or replace function public.wow_chat_catchup(p_binding uuid,p_after bigint,p_time bigint,p_proof text)
returns jsonb language plpgsql stable strict security definer set search_path='' as $$
declare
 sub public.wow_push_active_devices%rowtype;
 expected bytea;
 evt record;
 cursor_id bigint:=p_after;
 scanned integer:=0;
 has_more boolean:=false;
 verified jsonb;
 delivery_until timestamptz;
 company text;
 items jsonb:='[]';
begin
 if p_after<0 or abs(floor(extract(epoch from now()))-p_time)>300 or p_proof !~ '^[0-9a-f]{64}$' then
   return null;
 end if;
 select d.* into sub from public.wow_push_active_devices d
 join public.wow_accounts a on a.id=d.account_id and a.workspace_id=d.workspace_id
 where d.binding_id=p_binding and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/wowchat:')
   and d.auth_key is not null and wow_collab.eligible(a)
   and exists(select from public.wow_push_control where singleton and enabled);
 if not found then return null;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_after::text||chr(10)||p_time::text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.catchup.v1'||chr(10)||sub.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return null;end if;

 select w.name into company from public.wow_workspaces w where w.id=sub.workspace_id;
 -- The cursor counts filtered jobs too. A page of business events on the
 -- same account must not hide the next page of unread messages.
 for evt in
   select j.id as job_id,j.status as job_status,e.* from (
     select id,status,event_id from public.wow_push_jobs
     where subscription_id=sub.id and id>p_after and created_at>=greatest(sub.bound_at,now()-interval '24 hours')
     order by id limit 33
   ) j join public.wow_push_events e on e.id=j.event_id order by j.id
 loop
   if scanned=32 then has_more:=true;exit;end if;
   scanned:=scanned+1;
   cursor_id:=evt.job_id;
   if evt.job_status in ('cancelled','dead') or evt.workspace_id<>sub.workspace_id
      or evt.created_at<sub.bound_at or evt.created_at<=now()-interval '24 hours' or evt.created_at>now()
   then continue;end if;
   -- Use the live dispatcher for current room visibility, mute/read state,
   -- unanswered calls and pending owner approvals. Never replay a ring.
   if evt.record_store='test' and evt.kind='test' and evt.actor_id=sub.account_id then
     verified:='{}';
   elsif evt.recipient_id=sub.account_id and (
       (evt.record_store='chat' and evt.kind='chat')
       or (evt.record_store='voice' and evt.kind='call.missed')
       or (evt.record_store='worker-device' and evt.kind='device.request' and sub.account_role='owner'
           and wow_apps.worker_alert_channel(sub.account_id,sub.device_id,sub.endpoint))) then
     verified:=wow_notify.payload(evt.kind,evt.record_id->>'id',evt.workspace_id,sub.account_id);
   else continue;
   end if;
   if verified is null then continue;end if;
   delivery_until:=least(evt.created_at+interval '24 hours',sub.active_until,(verified->>'expiresAt')::timestamptz);
   if delivery_until<=now() then continue;end if;
   items:=items||jsonb_build_array(jsonb_build_object(
     'event',jsonb_build_object('id',evt.id,'kind',evt.kind,'action',evt.action,'details',verified,'createdAt',evt.created_at),
     'recipient',jsonb_build_object('workspaceId',sub.workspace_id,'companyName',company,'userId',sub.account_id,
       'deviceId',sub.device_id,'language',sub.language,'bindingId',sub.binding_id,
       'sessionVersion',sub.session_version,'validUntil',delivery_until)));
 end loop;
 return jsonb_build_object('previewKey',sub.auth_key,'next',cursor_id::text,'more',has_more,'items',items);
end $$;
revoke all on function public.wow_chat_catchup(uuid,bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.wow_chat_catchup(uuid,bigint,bigint,text) to service_role;
commit;
