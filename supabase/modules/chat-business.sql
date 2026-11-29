-- Extend the installed private chat RPC in place. Other releases have already
-- updated its company-storage lookup, which must survive this upgrade.
begin;
alter table wow_collab.members
  add column if not exists follow_up text not null default 'none'
    check (follow_up in ('none','measurements','approval','production','delivery')),
  add column if not exists mark_wallpaper text not null default 'off' check (mark_wallpaper in ('off','auto','day','night')),
  add column if not exists draft_mentions jsonb not null default '[]' check (jsonb_typeof(draft_mentions)='array'),
  add column if not exists draft_revision bigint not null default 0 check (draft_revision>=0);

-- The handle in the body and a chosen UUID must resolve to the same active
-- member. Legacy typed handles still resolve on the server.
create or replace function wow_collab.message_mentions(r wow_collab.rooms, sender uuid, body text, picked jsonb)
returns uuid[] language plpgsql stable set search_path='' as $$
declare hits uuid[]; handles jsonb; ids jsonb; targets jsonb;
begin
  -- Accept the former internal UUID array as well as the current request shape.
  if jsonb_typeof(picked)='object' then ids:=picked->'mentionIds'; targets:=picked->'mentionTargets';
  else ids:=picked; end if;
  select coalesce(array_agg(a.id order by a.id),'{}'),coalesce(jsonb_object_agg(a.id,a.username),'{}') into hits,handles
  from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
  where m.room_id=r.id and m.state='active' and a.workspace_id=r.workspace_id and a.id<>sender
    and a.deleted_at is null and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,r)
    and a.username=any(array(select hit[2] from regexp_matches(lower(body),'(^|[^[:alnum:]_.@-])@([[:alnum:]_.@-]+)','g') hit));
  if ids is not null or targets is not null then
    if r.kind='direct' or jsonb_typeof(ids) is distinct from 'array' then raise exception 'INVALID_MENTION';end if;
    if jsonb_array_length(ids)>99 or exists(select from jsonb_array_elements_text(ids) p(id)
       where (handles ? p.id) is not true) then raise exception 'INVALID_MENTION';end if;
  end if;
  if targets is not null then
    if jsonb_typeof(targets) is distinct from 'array' then raise exception 'INVALID_MENTION';end if;
    if jsonb_array_length(targets)<>jsonb_array_length(ids) or jsonb_array_length(targets)>99
       or (select count(distinct t->>'id') from jsonb_array_elements(targets) t)<>jsonb_array_length(targets)
       or exists(select from jsonb_array_elements(targets) t where
          (ids ? (t->>'id') and t=jsonb_build_object('id',t->>'id','username',handles->(t->>'id'))) is not true)
       then raise exception 'INVALID_MENTION';end if;
  end if;
  return hits;
end $$;
revoke all on function wow_collab.message_mentions(wow_collab.rooms,uuid,text,jsonb) from public,anon,authenticated;

do $migration$
declare
  definition text:=pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure);
  change record;
  original text:=$old$select coalesce(array_agg(a.id),'{}') into mentioned_ids from public.wow_accounts a join wow_collab.members m on a.id=m.account_id where
    m.room_id=rid and m.state='active' and wow_collab.eligible(a) and a.username=any(array(select hit[2] from regexp_matches(lower(txt),'(^|[^[:alnum:]_.-])@([[:alnum:]_.-]+)','g') hit));$old$;
  replacement text:=$new$mentioned_ids:=wow_collab.message_mentions(room,uid,txt,p_data);$new$;
begin
  -- Upgrade services that already installed the first business-chat migration.
  definition:=replace(definition,$old$wow_collab.message_mentions(room,uid,txt,p_data->'mentionIds')$old$,
    $new$wow_collab.message_mentions(room,uid,txt,p_data)$new$);
  definition:=replace(definition,$old$if p_data ? 'mentionIds' then$old$,$new$if p_data ?| array['mentionIds','mentionTargets'] then$new$);
  for change in select * from (values
    ($old$select wow_collab.person(a)||jsonb_build_object('role',m.role,'state',m.state) person,a.name,a.id from wow_collab.members m join public.wow_accounts a on a.id=m.account_id
    where m.room_id=rid and (m.state='active' or (member.role in ('owner','moderator') and m.state='banned')) and wow_collab.eligible(a)$old$,
     $new$select (case when current_member.eligible then wow_collab.person(a) else
      jsonb_build_object('id',a.id,'name',a.name,'eligible',false) end)||jsonb_build_object('role',m.role,'state',m.state) person,a.name,a.id
    from wow_collab.members m join public.wow_accounts a on a.id=m.account_id and a.workspace_id=wid
    cross join lateral(select a.deleted_at is null and wow_collab.eligible(a) and wow_collab.room_allowed(a.id,a.role,room) as eligible) current_member
    where m.room_id=rid and ((current_member.eligible and (m.state='active' or (member.role in ('owner','moderator') and m.state='banned')))
      or (not current_member.eligible and room.kind<>'direct' and m.state='active' and m.account_id<>uid
       and (ctx#>>'{account,role}'='owner' or (ctx#>'{account,permissions}') ? 'chat.edit')
       and ((member.role='owner' and m.role<>'owner') or (member.role='moderator' and m.role='member'))))$new$),
    ($old$select * into acct from public.wow_accounts a where a.id=target and a.workspace_id=wid and wow_collab.eligible(a);$old$,
     $new$select * into acct from public.wow_accounts a where a.id=target and a.workspace_id=wid and
   ((a.deleted_at is null and wow_collab.eligible(a)) or (p_data->>'operation' in ('remove','ban') and exists(
     select from wow_collab.members m where m.room_id=rid and m.account_id=a.id and m.state='active')));$new$),
    ($old$values(rid,uid,ev,wow_collab.person(acct)->>'name');$old$,
     $new$values(rid,uid,ev,case when acct.deleted_at is null and wow_collab.eligible(acct) and wow_collab.room_allowed(acct.id,acct.role,room)
      then wow_collab.person(acct)->>'name' else '' end);$new$),
    ($old$'muted',m.muted,'archived',m.archived,$old$,
     $new$'muted',m.muted,'archived',m.archived,
    'followUp',case when ctx#>>'{account,role}'='customer' then 'none' else m.follow_up end,$new$),
    ($old$'attachment',last_msg.asset_id is not null or last_msg.native_file_id is not null,$old$,
     $new$'incoming',last_msg.author_id<>uid and last_msg.event is null,'mentionedMe',uid=any(last_msg.mentions),
    'attachment',last_msg.asset_id is not null or last_msg.native_file_id is not null,$new$),
    ($old$'draft',member.draft,'wallpaper',member.wallpaper,$old$,
     $new$'draft',member.draft,'draftRevision',member.draft_revision::text,'draftMentions',member.draft_mentions,'markWallpaper',member.mark_wallpaper,
   'followUp',case when ctx#>>'{account,role}'='customer' then 'none' else member.follow_up end,'wallpaper',member.wallpaper,$new$),
    ($old$strpos(lower(b.name),lower(term))>0$old$,
     $new$strpos(lower(coalesce(b.name,wow_collab.shared_file(x.native_file_id,x.author_id,wid)->>'name')),lower(term))>0$new$),
    ($old$elsif p_action='draft' then update wow_collab.members m set draft=txt where m.room_id=rid and m.account_id=uid;$old$,
     $new$elsif p_action='draft' then
   items:='[]'::jsonb;
   if p_data ?| array['mentionIds','mentionTargets'] then
    perform wow_collab.message_mentions(room,uid,txt,p_data);
    select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'username',a.username) order by a.id),'[]') into items
     from public.wow_accounts a where a.workspace_id=wid and a.id=any(array(select jsonb_array_elements_text(p_data->'mentionIds')::uuid));
   end if;
   update wow_collab.members m set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1
    where m.room_id=rid and m.account_id=uid and m.state='active'
    and (not (p_data ? 'draftRevision') or m.draft_revision=(p_data->>'draftRevision')::bigint)
    returning m.draft_revision into cursor_id;
   if found then return jsonb_build_object('saved',true,'draftRevision',cursor_id::text); end if;
   return jsonb_build_object('saved',false);$new$),
    ($old$draft='' where m.room_id=rid and m.account_id=uid;$old$,
     $new$draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1 where m.room_id=rid and m.account_id=uid;$new$),
    ($old$role='member',draft='',typing_until=null$old$,
     $new$role='member',draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1,follow_up='none',mark_wallpaper='off',typing_until=null$new$),
    ($old$update wow_collab.members m set muted=coalesce$old$,
     $new$if p_data ? 'followUp' then
    if ctx#>>'{account,role}'='customer' then raise exception using message='ACCESS_DENIED'; end if;
    if coalesce(p_data->>'followUp','') not in ('none','measurements','approval','production','delivery') then raise exception using message='INVALID_REQUEST'; end if;
   end if;
   if p_data ? 'markWallpaper' and ((p_data->>'wallpaper') is distinct from 'plain' or
      coalesce(p_data->>'markWallpaper','') not in ('off','auto','day','night')) then raise exception 'INVALID_REQUEST';end if;
   update wow_collab.members m set mark_wallpaper=case when p_data ? 'wallpaper' then coalesce(p_data->>'markWallpaper','off') else m.mark_wallpaper end,
    follow_up=coalesce(p_data->>'followUp',m.follow_up),muted=coalesce$new$),
    ($old$update wow_collab.members m set draft=case when m.draft=txt then '' else m.draft end,typing_until=null where m.room_id=rid and m.account_id=uid and p_action='send';$old$,
     $new$if p_action='send' then
   update wow_collab.members m set draft='',draft_mentions='[]'::jsonb,draft_revision=m.draft_revision+1,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'
    and (case when p_data ? 'draftRevision' then m.draft_revision=(p_data->>'draftRevision')::bigint else m.draft=txt end);
  end if;$new$)
  ) fragments(original,replacement)
  loop
    if strpos(definition,change.replacement)>0 then continue; end if;
    if strpos(definition,change.original)=0 or
       strpos(substr(definition,strpos(definition,change.original)+length(change.original)),change.original)>0 then
      raise exception 'Unexpected installed chat service definition; cannot apply business chat upgrade';
    end if;
    definition:=replace(definition,change.original,change.replacement);
  end loop;
  if (length(definition)-length(replace(definition,replacement,'')))/length(replacement)<>2 then
    if (length(definition)-length(replace(definition,original,'')))/length(original)<>2 then
      raise exception 'Unexpected chat mention lookup; cannot patch sending and editing';
    end if;
    definition:=replace(definition,original,replacement);
  end if;
  execute definition;
end $migration$;

-- Apply after the installed push modules. Standalone chat installations do not
-- have a Web Push bridge. Its existing per-recipient mute/read checks remain.
do $push$
declare
  signature regprocedure:=to_regprocedure('wow_notify.payload(text,text,uuid,uuid)');
  original text:=$old$'messageId',n.message_id::text,'expiresAt',m.expires_at$old$;
  replacement text:=$new$'messageId',n.message_id::text,'mentioned',p_recipient=any(m.mentions),'expiresAt',m.expires_at$new$;
  definition text;
begin
  if signature is null then return;end if;
  definition:=pg_get_functiondef(signature);
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed notification payload; cannot add recipient mention';
  end if;
  execute replace(definition,original,replacement);
end $push$;
commit;
