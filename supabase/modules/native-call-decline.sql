begin;
-- The API accepts only an event scoped device proof. Account, session and call
-- are selected internally from a live registered recipient and its actual job.
create or replace function public.wow_native_decline(p_event uuid,p_binding uuid,p_proof text) returns void
language plpgsql security definer set search_path='' as $$
declare device record; expected bytea;
begin
 if p_proof is null or p_proof !~ '^[0-9a-f]{64}$' then return;end if;
 select d.account_id,d.session_id,d.workspace_id,d.auth_key,e.record_id->>'id' as call_id into device
 from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id
 join public.wow_push_active_devices d on d.id=j.subscription_id
 where e.id=p_event and e.kind='call' and e.record_store='voice' and e.recipient_id=d.account_id
 and e.workspace_id=d.workspace_id and d.binding_id=p_binding and d.bound_at<=e.created_at
 and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/') and d.auth_key is not null
 and e.created_at>now()-interval '60 seconds';
 if not found then return;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_event::text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.decline.v1'||chr(10)||device.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return;end if;
 if wow_notify.payload('call',device.call_id,device.workspace_id,device.account_id) is null then return;end if;
 perform public.wow_voice_service('decline',jsonb_build_object('userId',device.account_id,'sessionId',device.session_id,'callId',device.call_id));
end $$;
revoke all on function public.wow_native_decline(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_native_decline(uuid,uuid,text) to service_role;
commit;
