-- The first eligible recipient device to acknowledge a message determines its aggregate status.
begin;
alter table wow_collab.messages add column if not exists device_received_at timestamptz,
 add column if not exists recipient_seen_at timestamptz;
create or replace function wow_collab.ack_messages(p_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 ctx jsonb; observed boolean; ids bigint[]; stamp timestamptz:=clock_timestamp();
begin
 ctx:=public.wow_actor(uid,sid,null,false,false);
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view') then
  raise exception using message='ACCESS_DENIED'; end if;
 if coalesce(p_data->>'state','') not in ('delivered','read') or jsonb_typeof(p_data->'messageIds') is distinct from 'array' then
  raise exception using message='INVALID_REQUEST';end if;
 if jsonb_array_length(p_data->'messageIds') not between 1 and 50 then raise exception using message='INVALID_REQUEST';end if;
 select array_agg(distinct elem::bigint) into ids from jsonb_array_elements_text(p_data->'messageIds') v(elem);
 observed:=p_data->>'state'='read';
 update wow_collab.messages msg
 set device_received_at=coalesce(msg.device_received_at,stamp),recipient_seen_at=case when observed then coalesce(msg.recipient_seen_at,stamp) else msg.recipient_seen_at end
 from wow_collab.rooms room join wow_collab.members member on member.room_id=room.id
 where msg.id=any(ids) and msg.room_id=room.id and msg.event is null and msg.author_id<>uid
 and (msg.device_received_at is null or (observed and msg.recipient_seen_at is null))
 and room.workspace_id=(ctx->>'workspaceId')::uuid and room.active and member.account_id=uid and member.state='active'
 and wow_collab.room_allowed(uid,ctx#>>'{account,role}',room) and wow_collab.visible(msg,member.cleared_id,uid);
 -- Never reveal whether an inaccessible or expired message exists.
 return '{"ok":true}'::jsonb;
end $$;
revoke all on function wow_collab.ack_messages(jsonb) from public,anon,authenticated;

do $migration$
declare
 code text;prior text;replacement text;
begin
 code:=pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure);
 prior:='if p_action not in (';
 replacement:='if p_action=''receipts'' then return wow_collab.ack_messages(p_data);end if;'||chr(10)||' '||prior;
 if strpos(code,replacement)=0 then
  if (length(code)-length(replace(code,prior,'')))<>length(prior) then raise exception 'Missing or ambiguous chat action entry';end if;
  execute replace(code,prior,replacement);
 end if;
 code:=pg_get_functiondef('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure);
 prior:='''requestId'',case when m.author_id=uid then m.request_id end';
 replacement:='''receipt'',case when m.author_id=uid then case when m.recipient_seen_at is not null then ''read'' when m.device_received_at is not null then ''delivered'' else ''sent'' end end,'||prior;
 if strpos(code,replacement)=0 then
  if strpos(code,prior)=0 then raise exception 'Missing chat message projection';end if;
  execute replace(code,prior,replacement);
 end if;
end $migration$;
commit;
