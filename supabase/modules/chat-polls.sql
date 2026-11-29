-- Yes/no polls share the chat message, visibility rules and send receipt.
begin;
alter table wow_collab.messages add column if not exists is_poll boolean not null default false;
create table if not exists wow_collab.poll_votes (
  message_id bigint not null references wow_collab.messages(id) on delete cascade,
  account_id uuid not null references public.wow_accounts(id) on delete cascade,
  choice text not null check (choice in ('yes','no')),
  revision integer not null check (revision>0),
  primary key (message_id,account_id)
);
alter table wow_collab.poll_votes enable row level security;
revoke all on wow_collab.poll_votes from public,anon,authenticated;

create or replace function wow_collab.poll_result(mid bigint,uid uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('yes',count(*) filter(where v.choice='yes'),'no',count(*) filter(where v.choice='no'),
   'mine',max(v.choice) filter(where v.account_id=uid),'revision',coalesce(max(v.revision) filter(where v.account_id=uid),0))
 from wow_collab.poll_votes v where v.message_id=mid
$$;
revoke all on function wow_collab.poll_result(bigint,uuid) from public,anon,authenticated;

-- Preserve the installed business, production, storage and messaging amendments.
do $migration$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$'reserve','finish','asset.open','gc','gcAck') then$a$,
   $b$'pollVote','reserve','finish','asset.open','gc','gcAck') then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$if p_action in ('send','forward') then$a$,
   $b$if p_data ? 'poll' and (p_action<>'send' or p_data->'poll'<>'true'::jsonb or
     length(btrim(txt)) not between 1 and 240 or aid is not null or file_ref is not null or
     p_data ? 'productionRef') then raise exception 'INVALID_REQUEST';end if;
 if p_action in ('send','forward') then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$insert into wow_collab.messages(room_id,author_id,request_id,request_hash,$a$,
   $b$insert into wow_collab.messages(room_id,author_id,request_id,request_hash,is_poll,$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$values(rid,uid,key_id,digest,$a$,
   $b$values(rid,uid,key_id,digest,coalesce(p_data->'poll'='true'::jsonb,false),$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$aid:=source_msg.asset_id; txt:=source_msg.text_body;$a$,
   $b$if source_msg.is_poll then raise exception 'ACCESS_DENIED';end if;
   aid:=source_msg.asset_id; txt:=source_msg.text_body;$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $a$if msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='read' then$a$,
   $b$if msg.id is null then raise exception using message='ACCESS_DENIED'; end if;
 if p_action='edit' and msg.is_poll then raise exception 'ACCESS_DENIED';end if;
 if p_action='pollVote' then
   if not msg.is_poll then raise exception 'ACCESS_DENIED';end if;
   if coalesce(p_data->>'choice','') not in ('yes','no') or jsonb_typeof(p_data->'revision') is distinct from 'number'
     or (p_data->>'revision') !~ '^(0|[1-9][0-9]{0,8})$' then raise exception 'INVALID_REQUEST';end if;
   -- Serialize voting with concurrent changes and deletion of this specific poll.
   perform 1 from wow_collab.messages x where x.id=mid and x.room_id=rid and x.is_poll
     and wow_collab.visible(x,member.cleared_id,uid) for update;
   if not found then raise exception 'ACCESS_DENIED';end if;
   select v.choice,v.revision into ev,n from wow_collab.poll_votes v where v.message_id=mid and v.account_id=uid;
   if ev is distinct from p_data->>'choice' then
     if coalesce(n,0)<>(p_data->>'revision')::integer then raise exception 'CONFLICT';end if;
     insert into wow_collab.poll_votes(message_id,account_id,choice,revision) values(mid,uid,p_data->>'choice',coalesce(n,0)+1)
       on conflict(message_id,account_id) do update set choice=excluded.choice,revision=excluded.revision;
   end if;
   return jsonb_build_object('poll',wow_collab.poll_result(mid,uid));
 end if;
 if p_action='read' then$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,
   $a$'editedAt',m.edited_at$a$,
   $b$'poll',case when m.is_poll then wow_collab.poll_result(m.id,uid) end,'editedAt',m.edited_at$b$)
 ) changes(target,original,replacement)
 loop
   definition:=pg_get_functiondef(patch.target);
   if strpos(definition,patch.replacement)>0 then continue;end if;
   if (length(definition)-length(replace(definition,patch.original,'')))/length(patch.original)<>1 then
     raise exception 'Unexpected installed chat definition for poll upgrade: %',patch.target;
   end if;
   execute replace(definition,patch.original,patch.replacement);
 end loop;
end $migration$;
commit;
