-- Device-scoped recovery from the same fanout jobs as the native push worker.
-- Only the trusted Edge handler receives previewKey and the verified payloads.
begin;
create index if not exists wow_push_jobs_catchup_idx on public.wow_push_jobs(subscription_id,id);
create index if not exists wow_push_management_binding_idx on public.wow_push_subscriptions(binding_id) where active;

create or replace function public.wow_management_catchup(p_binding uuid,p_after bigint,p_time bigint,p_proof text)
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
 where d.binding_id=p_binding and d.account_role='owner'
   and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/wowmanagement:')
   and d.auth_key is not null and exists(select from public.wow_push_control where singleton and enabled);
 if not found or not wow_apps.management_alert_allowed(sub.account_id,'subscribe') then return null;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_after::text||chr(10)||p_time::text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.catchup.v1'||chr(10)||sub.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return null;end if;

 select w.name into company from public.wow_workspaces w where w.id=sub.workspace_id;
 -- Advance over filtered jobs too, so a page with no remaining previews can
 -- still lead to a later page. A retry never mutates worker leases or receipts.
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
      or evt.kind in ('call','call.cancel','founder.call','founder.cancel') or not wow_apps.management_alert_allowed(sub.account_id,evt.kind)
   then continue;end if;
   verified:=null;
   if evt.record_store in ('invoices','payments','settings') and evt.recipient_id is null
      and wow_apps.permitted(sub.account_id,'@business') then
     verified:=evt.details;
   elsif evt.record_store='test' and evt.actor_id=sub.account_id then
     verified:='{}';
   elsif evt.recipient_id=sub.account_id and (evt.kind<>'device.request'
      or wow_apps.worker_alert_channel(sub.account_id,sub.device_id,sub.endpoint)) then
     verified:=wow_notify.payload(evt.kind,evt.record_id->>'id',evt.workspace_id,sub.account_id);
   end if;
   if verified is null or (evt.kind='founder.message' and verified->>'destination' is distinct from 'management') then continue;end if;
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
revoke all on function public.wow_management_catchup(uuid,bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.wow_management_catchup(uuid,bigint,bigint,text) to service_role;
commit;
