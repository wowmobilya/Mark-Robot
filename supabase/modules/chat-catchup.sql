-- Read the Chat installation's own outbox. Reuse the fanout and binding
-- indexes installed by management-catchup.sql. No worker lease is consumed.
begin;
-- Match both missed-call branches of wow_notify.payload without extending
-- the live transport TTL. A guest can receive a generic missed notice only.
create or replace function wow_notify.chat_missed_history(p_call uuid,p_workspace uuid,p_recipient uuid)
returns jsonb language sql stable strict set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object('callId',c.id,'roomId',r.id,
   'originalCaller',case when p.invite_until is null then caller.id end))
 from wow_voice.calls c
 join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient
 join wow_collab.rooms r on r.id=c.room_id and r.workspace_id=c.workspace_id and r.active
 join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
 join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
 where c.id=p_call and c.workspace_id=p_workspace and p.account_id<>c.caller_id
   and c.status<>'declined' and p.joined_at is null and p.status in ('left','invited')
   and wow_apps.permitted(a.id,'chat') and wow_collab.eligible(a) and wow_collab.eligible(caller)
   and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions))
   and ((p.invite_until is not null and a.role<>'customer' and p.invite_until<=now())
     or (p.invite_until is null and c.ring_until<=now()
       and wow_collab.room_allowed(a.id,a.role,r)
       and exists(select from wow_collab.members m where m.room_id=r.id and m.account_id=a.id
         and m.state='active' and not m.muted)
       and exists(select from wow_collab.members cm where cm.room_id=r.id and cm.account_id=caller.id and cm.state='active')))
$$;
revoke all on function wow_notify.chat_missed_history(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create or replace function wow_notify.chat_catchup_page(p_binding uuid,p_after bigint,p_time bigint,p_proof text,p_history boolean)
returns jsonb language plpgsql stable strict set search_path='' as $$
declare
 sub public.wow_push_active_devices%rowtype;
 expected bytea;
 evt record;
 cursor_id bigint:=p_after;
 scanned integer:=0;
 has_more boolean:=false;
 verified jsonb;
 delivery_until timestamptz;
 since_at timestamptz;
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
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_after::text||chr(10)||p_time::text||
   case when p_history then chr(10)||'history-v1' else '' end,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.catchup.v1'||chr(10)||sub.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return null;end if;

 select w.name into company from public.wow_workspaces w where w.id=sub.workspace_id;
 since_at:=case when p_history then sub.bound_at else greatest(sub.bound_at,now()-interval '24 hours') end;
 -- The cursor counts filtered jobs too. A page of business events on the
 -- same account must not hide the next page of unread messages.
 for evt in
   select j.id as job_id,j.status as job_status,e.* from (
     select id,status,event_id from public.wow_push_jobs
     where subscription_id=sub.id and id>p_after and created_at>=since_at
     order by id limit 33
   ) j join public.wow_push_events e on e.id=j.event_id order by j.id
 loop
   if scanned=32 then has_more:=true;exit;end if;
   scanned:=scanned+1;
   cursor_id:=evt.job_id;
   if evt.job_status in ('cancelled','dead') or evt.workspace_id<>sub.workspace_id
      or evt.created_at<sub.bound_at or (not p_history and evt.created_at<=now()-interval '24 hours') or evt.created_at>now()
   then continue;end if;
   -- Use the live dispatcher for current room visibility, mute/read state,
   -- unanswered calls and pending owner approvals. Never replay a ring.
   if evt.record_store='test' and evt.kind='test' and evt.actor_id=sub.account_id then
     verified:='{}';
   elsif p_history and evt.created_at<=now()-interval '1 day' and evt.record_store='chat' and evt.kind='chat'
       and evt.recipient_id=sub.account_id and evt.record_id->>'recipient'=sub.account_id::text then
     -- Maintenance removes chat_notifications after one day. Its durable
     -- handoff still ties this message ID to this recipient and installation.
     -- Rebuild only the live preview, using the same current visibility check.
     select jsonb_strip_nulls(jsonb_build_object(
       'previewSender',left(author.name,80),'previewText',left(m.text_body,180),
       'roomId',m.room_id,'messageId',m.id::text,'mentioned',sub.account_id=any(m.mentions),'expiresAt',m.expires_at))
     into verified from wow_collab.messages m
     join public.wow_accounts author on author.id=m.author_id and author.workspace_id=sub.workspace_id
     where m.id=(evt.record_id->>'id')::bigint and m.created_at>=sub.bound_at
       and public.wow_chat_push_allowed(sub.workspace_id,sub.account_id,m.room_id,m.id);
   elsif p_history and evt.recipient_id=sub.account_id and evt.record_store='voice' and evt.kind='call.missed' then
     verified:=wow_notify.chat_missed_history((evt.record_id->>'id')::uuid,evt.workspace_id,sub.account_id);
   elsif evt.recipient_id=sub.account_id and (
       (evt.record_store='chat' and evt.kind='chat')
       or (evt.record_store='voice' and evt.kind='call.missed')
       or (evt.record_store='worker-device' and evt.kind='device.request' and sub.account_role='owner'
           and wow_apps.worker_alert_channel(sub.account_id,sub.device_id,sub.endpoint))) then
     verified:=wow_notify.payload(evt.kind,evt.record_id->>'id',evt.workspace_id,sub.account_id);
   else continue;
   end if;
   if verified is null then continue;end if;
   -- A recovered notice receives a fresh display window only. The account,
   -- message and device-approval deadlines still take precedence.
   delivery_until:=least((case when p_history then now() else evt.created_at end)+interval '24 hours',
     sub.active_until,(verified->>'expiresAt')::timestamptz);
   if delivery_until<=now() then continue;end if;
   items:=items||jsonb_build_array(jsonb_build_object(
     'event',jsonb_build_object('id',evt.id,'kind',evt.kind,'action',evt.action,'details',verified,'createdAt',evt.created_at),
     'recipient',jsonb_build_object('workspaceId',sub.workspace_id,'companyName',company,'userId',sub.account_id,
       'deviceId',sub.device_id,'language',sub.language,'bindingId',sub.binding_id,
       'sessionVersion',sub.session_version,'validUntil',delivery_until)));
 end loop;
 return jsonb_build_object('previewKey',sub.auth_key,'next',cursor_id::text,'more',has_more,'items',items);
end $$;
revoke all on function wow_notify.chat_catchup_page(uuid,bigint,bigint,text,boolean) from public,anon,authenticated,service_role;

create or replace function public.wow_chat_catchup(p_binding uuid,p_after bigint,p_time bigint,p_proof text)
returns jsonb language sql stable strict security definer set search_path='' as $$
 select wow_notify.chat_catchup_page(p_binding,p_after,p_time,p_proof,false)
$$;
revoke all on function public.wow_chat_catchup(uuid,bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.wow_chat_catchup(uuid,bigint,bigint,text) to service_role;

create or replace function public.wow_chat_catchup_history(p_binding uuid,p_after bigint,p_time bigint,p_proof text)
returns jsonb language sql stable strict security definer set search_path='' as $$
 select wow_notify.chat_catchup_page(p_binding,p_after,p_time,p_proof,true)
$$;
revoke all on function public.wow_chat_catchup_history(uuid,bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.wow_chat_catchup_history(uuid,bigint,bigint,text) to service_role;
commit;
