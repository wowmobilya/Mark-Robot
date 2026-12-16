-- Apply after the push RPCs and per-account app permissions. This edition
-- shares the company workspace but never inherits the Full app's activation.
begin;
create or replace function wow_apps.management_alert_allowed(uid uuid, kind text)
returns boolean language sql stable strict set search_path='' as $$
 select exists(select 1 from public.wow_accounts a where a.id=uid and a.role='owner'
   and a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
   and wow_apps.permitted(uid,'management')
   and case
    when kind in ('subscribe','test','device.request') then true
    -- Management may receive team messages, but calls belong to WOW Chat.
    when kind='chat' then wow_apps.permitted(uid,'chat')
    when kind in ('workflow.task','workflow.notice') then wow_apps.permitted(uid,'accounting')
    when kind in ('payment','proforma','expense','receipt') then
     wow_apps.permitted(uid,'accounting') or wow_apps.permitted(uid,'showroom')
    else false end)
$$;
revoke all on function wow_apps.management_alert_allowed(uuid,text) from public,anon,authenticated,service_role;

-- Keep the existing private push RPCs and their locking, lease and session
-- checks. Deny registration and recheck the current grant on every delivery.
do $patch$
declare
 body text;
 anchor text:=$a$input=p_data->'subscription';$a$;
 gate text:=$g$
    if starts_with(input->>'endpoint','https://fcm.googleapis.com/mark-robot/native/wowmanagement:')
       and not wow_apps.management_alert_allowed(uid,'subscribe') then
      raise exception using message='ACCESS_DENIED',errcode='P0001';
    end if;$g$;
begin
 body:=pg_get_functiondef('public.wow_push_api(text,jsonb)'::regprocedure);
 if strpos(body,'wow_apps.management_alert_allowed(')=0 then
   if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_API';end if;
   execute replace(body,anchor,anchor||gate);
 end if;
 anchor:=$a$if coalesce(enabled,false) and sub.id is not null and sub.workspace_id=event.workspace_id$a$;
 gate:=$g$
      and (not starts_with(sub.endpoint,'https://fcm.googleapis.com/mark-robot/native/wowmanagement:')
        or wow_apps.management_alert_allowed(sub.account_id,event.kind))$g$;
 body:=pg_get_functiondef('public.wow_push_worker(text,jsonb)'::regprocedure);
 if strpos(body,'wow_apps.management_alert_allowed(')=0 then
   if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_WORKER';end if;
   execute replace(body,anchor,anchor||gate);
 end if;
end $patch$;
commit;
