begin;
alter table public.wow_push_subscriptions drop constraint wow_push_transport_keys_check;
alter table public.wow_push_subscriptions add constraint wow_push_transport_keys_check check (
  case when starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/') then
    length(substr(endpoint,length('https://fcm.googleapis.com/mark-robot/native/')+1)) between 32 and 2048
    and endpoint ~ '^https://fcm\.googleapis\.com/mark-robot/native/[a-zA-Z0-9_:-]+$'
    and p256dh is null and (auth_key is null or auth_key ~ '^[A-Za-z0-9_-]{22}$')
  else p256dh is not null and auth_key is not null end
);
-- The existing live recipient, room, message and read/visibility checks are retained.
do $push$
declare
  source text:=pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure);
  marker text:=$m$'roomId',n.room_id$m$;
  enriched text:=$m$'previewSender',(select left(author.name,80) from public.wow_accounts author where author.id=m.author_id and author.workspace_id=p_workspace),'previewText',left(m.text_body,180),'roomId',n.room_id$m$;
begin
  if strpos(source,enriched)>0 then return;end if;
  if (length(source)-length(replace(source,marker,'')))/length(marker)<>1 then raise exception 'Unexpected installed notification function';end if;
  execute replace(source,marker,enriched);
end $push$;
commit;
