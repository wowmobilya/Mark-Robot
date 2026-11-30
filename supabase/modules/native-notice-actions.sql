begin;
-- Derive the room, parent message, session and author entirely from the event's
-- current account-bound delivery. The client supplies only approved reply text.
create or replace function public.wow_native_reply(p_event uuid,p_binding uuid,p_proof text,p_text text) returns boolean
language plpgsql security definer set search_path='' as $$
declare device record; notice jsonb; expected bytea; sent jsonb; prior record;
begin
 if p_proof is null or p_proof !~ '^[0-9a-f]{64}$' or nullif(btrim(p_text),'') is null or octet_length(p_text)>4096 then return false;end if;
 select d.account_id,d.session_id,d.workspace_id,d.auth_key,e.record_id->>'id' as parent_id into device
 from public.wow_push_events e join public.wow_push_jobs j on j.event_id=e.id
 join public.wow_push_active_devices d on d.id=j.subscription_id
 where e.id=p_event and e.kind='chat' and e.record_store='chat' and e.recipient_id=d.account_id
 and e.workspace_id=d.workspace_id and d.binding_id=p_binding and d.bound_at<=e.created_at
 and starts_with(d.endpoint,'https://fcm.googleapis.com/mark-robot/native/') and d.auth_key is not null
 and e.created_at>now()-interval '24 hours';
 if not found then return false;end if;
 expected:=extensions.hmac(convert_to(p_binding::text||chr(10)||p_event::text||chr(10)||p_text,'UTF8'),
   extensions.digest(convert_to('mark.robot.native.reply.v1'||chr(10)||device.auth_key,'UTF8'),'sha256'),'sha256');
 if extensions.digest(expected,'sha256')<>extensions.digest(decode(p_proof,'hex'),'sha256') then return false;end if;
 -- Serialize concurrent duplicate deliveries and acknowledge an already-committed
 -- identical send after a lost HTTP response even when unread status has changed.
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 select m.reply_id,m.text_body into prior from wow_collab.messages m where m.author_id=device.account_id and m.request_id=p_event;
 if found then return prior.reply_id::text=device.parent_id and prior.text_body=btrim(p_text);end if;
 notice:=wow_notify.payload('chat',device.parent_id,device.workspace_id,device.account_id);
 if notice is null then return false;end if;
 sent:=public.wow_chat_service('send',jsonb_build_object('userId',device.account_id,'sessionId',device.session_id,
    'roomId',notice->>'roomId','messageId',device.parent_id,'text',p_text,'requestId',p_event));
 return (sent->>'id') ~ '^[1-9][0-9]*$';
end $$;
revoke all on function public.wow_native_reply(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.wow_native_reply(uuid,uuid,text,text) to service_role;

do $patch$
declare body text:=pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure);
 marker text:=$m$'callerName',left(caller.name,80)$m$;
 added text:=$m$'callerName',left(caller.name,80),'originalCaller',caller.id$m$;
begin
 if strpos(body,added)>0 then return;end if;
 if (length(body)-length(replace(body,marker,'')))/length(marker)<>1 then raise exception 'Unexpected installed call source';end if;
 execute replace(body,marker,added);
end $patch$;
commit;
