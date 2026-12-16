-- Private WOW Chat work statuses. The Edge function supplies verified Auth IDs,
-- uploads without overwriting a reservation, and removes files through Storage.
begin;
create schema if not exists wow_status;
revoke all on schema wow_status from public, anon, authenticated, service_role;

do $bucket$
begin
 if to_regclass('storage.buckets') is not null then
   insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
   values ('wow-chat-status','wow-chat-status',false,20971520,
           array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
   on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,
     allowed_mime_types=excluded.allowed_mime_types;
 end if;
end $bucket$;

create table if not exists wow_status.settings (
 workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
 hours integer not null check(hours between 1 and 168),
 enabled boolean not null, staff_post boolean not null
);
alter table wow_status.settings enable row level security;

create table if not exists wow_status.restrictions (
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 account_id uuid not null references public.wow_accounts(id) on delete cascade,
 can_view boolean not null, can_post boolean not null,
 primary key(workspace_id,account_id), check(can_view or not can_post)
);
alter table wow_status.restrictions enable row level security;

create table if not exists wow_status.items (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 author_id uuid not null references public.wow_accounts(id) on delete cascade,
 request_id uuid not null,
 category text not null check(category in ('work','issue','done','notice','idea')),
 caption text not null check(length(caption)<=500),
 mime text not null check(mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),
 bytes integer not null check(bytes between 1 and 20971520),
 content_sha256 text not null check(content_sha256 ~ '^[a-f0-9]{64}$'),
 reserved_at timestamptz not null default now(),
 published_at timestamptz, expires_at timestamptz not null default now()+interval '15 minutes',
 deleted_at timestamptz,
 unique (author_id,request_id)
);
create index if not exists status_author_recent on wow_status.items(author_id,reserved_at);
create index if not exists status_timeline on wow_status.items(workspace_id,published_at desc,id) where deleted_at is null;
create index if not exists status_expiry on wow_status.items(expires_at);

-- A media request permits a subsequent display receipt for that session.
-- Neither listing nor prefetching alone counts as viewing.
create table if not exists wow_status.receipts (
 item_id uuid not null references wow_status.items(id) on delete cascade,
 account_id uuid not null references public.wow_accounts(id) on delete cascade,
 session_id uuid not null, viewed_at timestamptz,
 primary key(item_id,account_id,session_id)
);
create unique index if not exists status_first_view on wow_status.receipts(item_id,account_id) where viewed_at is not null;
-- The unique first display receipt owns the viewer's editable response across
-- sessions. Existing receipts remain valid and cleanup cascades with the item.
-- Rollback: restore the previous RPC first. The nullable columns can stay in
-- place so rolling back the application never destroys existing feedback.
alter table wow_status.receipts
 add column if not exists reaction text constraint status_reaction
   check(reaction is null or (viewed_at is not null and reaction in ('like','dislike'))),
 add column if not exists comment_text text constraint status_comment
   check(comment_text is null or (viewed_at is not null and length(comment_text) between 1 and 500));
alter table wow_status.items enable row level security;
alter table wow_status.receipts enable row level security;

create or replace function wow_status.chat_member(a public.wow_accounts)
returns boolean language sql stable set search_path='' as $$
 select a.status='active' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
   and a.role<>'customer' and (a.role='owner' or 'chat.view'=any(a.permissions))
   and wow_apps.permitted(a.id,'chat')
   and not exists(select from public.wow_platform_owners where user_id=a.id and active)
   and exists(select from auth.users u where u.id=a.id and u.deleted_at is null and not coalesce(u.is_anonymous,false)
               and (u.banned_until is null or u.banned_until<=now()))
$$;

create or replace function wow_status.eligible(a public.wow_accounts)
returns boolean language sql stable set search_path='' as $$
 select wow_status.chat_member(a) and (a.role='owner' or not exists(
    select from wow_status.restrictions r where r.workspace_id=a.workspace_id and r.account_id=a.id and not r.can_view))
$$;

create or replace function wow_status.path(i wow_status.items)
returns text language sql immutable strict set search_path='' as $$
 select 'status/'||i.id::text||'.'||case i.mime when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png' when 'image/webp' then 'webp' when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' end
$$;

-- Preserve the previous plan counters and charge the reservation before upload.
create or replace function wow_limits.storage_used(wid uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce((select sum(size) from public.wow_media_uploads where workspace_id=wid),0)
      + coalesce((select sum(bytes) from wow_collab.files where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(bytes) from wow_collab.chat_assets where workspace_id=wid and state<>'removed'),0)
      + coalesce((select sum(size_bytes) from public.wow_gallery_assets where workspace_id=wid and lifecycle<>'removed'),0)
      + coalesce((select sum(octet_length(pdf)) from wow_mail.statements where workspace_id=wid and pdf is not null),0)
      + coalesce((select sum(octet_length(photo)) from wow_support.cases where workspace_id=wid and photo is not null),0)
      + coalesce((select sum(bytes) from wow_status.items where workspace_id=wid and deleted_at is null and expires_at>now()),0);
$$;
drop trigger if exists wow_status_plan on wow_status.items;
create trigger wow_status_plan after insert on wow_status.items for each row execute function wow_limits.admit();

create or replace function public.wow_chat_status(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 wid uuid; me public.wow_accounts; item wow_status.items; result jsonb;
 req uuid; file_size integer; media_type text:=p_data->>'mime';
 tag text:=p_data->>'category'; note text:=coalesce(p_data->>'caption','');
 lifetime integer:=24;
 config jsonb; management boolean:=p_action in ('settings','configure','restrict');
 target public.wow_accounts; can_view boolean; can_post boolean;
begin
 if p_action is null or p_action not in ('list','prepare','commit','media','view','feedback','viewers','delete','settings','configure','restrict') then
   raise exception 'INVALID_ACTION';
 end if;
 if p_data ?| array['workspaceId','authorId','accountId','path','viewedAt'] then raise exception 'INVALID_REQUEST';end if;
 perform wow_apps.require_access(uid,case when management then 'management' else 'chat' end);
 -- Reserving takes the same workspace lock as plan admission and serializes quota checks.
 wid=(public.wow_actor(uid,sid,null,false,p_action in ('prepare','configure','restrict'))->>'workspaceId')::uuid;
 select * into me from public.wow_accounts where id=uid and workspace_id=wid;
 if management then
   if me.role is distinct from 'owner' or me.deleted_at is not null
      or exists(select from public.wow_platform_owners where user_id=uid and active) then raise exception 'ACCESS_DENIED';end if;
   if p_action='restrict' then
     if jsonb_typeof(p_data->'canView') is distinct from 'boolean' or jsonb_typeof(p_data->'canPost') is distinct from 'boolean'
       then raise exception 'INVALID_REQUEST';end if;
     select * into target from public.wow_accounts a where a.id=(p_data->>'id')::uuid and a.workspace_id=wid
       and a.role<>'owner' and wow_status.chat_member(a) for share;
     if not found then raise exception 'NOT_FOUND';end if;
     can_view=(p_data->>'canView')::boolean;
     can_post=can_view and (p_data->>'canPost')::boolean and coalesce('chat.edit'=any(target.permissions),false);
     insert into wow_status.restrictions(workspace_id,account_id,can_view,can_post) values(wid,target.id,can_view,can_post)
       on conflict(workspace_id,account_id) do update set can_view=excluded.can_view,can_post=excluded.can_post;
     return jsonb_build_object('id',target.id,'canView',can_view,'canPost',can_post);
   elsif p_action='configure' then
     if jsonb_typeof(p_data->'hours') is distinct from 'number' or (p_data->>'hours') !~ '^[1-9][0-9]{0,2}$'
       or jsonb_typeof(p_data->'enabled') is distinct from 'boolean'
       or jsonb_typeof(p_data->'staffPost') is distinct from 'boolean'
       then raise exception 'INVALID_REQUEST';end if;
     lifetime=(p_data->>'hours')::integer;
     if lifetime>168 then raise exception 'INVALID_REQUEST';end if;
     insert into wow_status.settings(workspace_id,hours,enabled,staff_post)
       values(wid,lifetime,(p_data->>'enabled')::boolean,(p_data->>'staffPost')::boolean)
       on conflict(workspace_id) do update set hours=excluded.hours,enabled=excluded.enabled,staff_post=excluded.staff_post;
   end if;
 end if;
 select jsonb_build_object('hours',s.hours,'enabled',s.enabled,'staffPost',s.staff_post) into config
   from wow_status.settings s where s.workspace_id=wid;
 config=coalesce(config,'{"hours":24,"enabled":true,"staffPost":true}'::jsonb);
 if p_action='settings' then
   select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'canView',coalesce(r.can_view,true),
     'canEdit',coalesce('chat.edit'=any(a.permissions),false),
     'canPost',coalesce(r.can_post,true) and coalesce('chat.edit'=any(a.permissions),false)) order by a.name,a.id),'[]'::jsonb)
     into result from public.wow_accounts a left join wow_status.restrictions r on r.workspace_id=wid and r.account_id=a.id
     where a.workspace_id=wid and a.role<>'owner' and wow_status.chat_member(a);
   return config||jsonb_build_object('members',result);
 elsif p_action='configure' then return config;end if;
 if me.id is null or wow_status.chat_member(me) is not true then raise exception 'ACCESS_DENIED';end if;
 can_view=(config->>'enabled')::boolean and wow_status.eligible(me);
 can_post=can_view and (me.role='owner' or ((config->>'staffPost')::boolean and coalesce('chat.edit'=any(me.permissions),false)
   and not exists(select from wow_status.restrictions r where r.workspace_id=wid and r.account_id=uid and not r.can_post)));
 config=config||jsonb_build_object('canView',can_view,'canPost',can_post);
 if not can_view and p_action<>'delete' then
   if p_action='list' then return config||'{"items":[]}'::jsonb;end if;
   raise exception 'ACCESS_DENIED';
 end if;
 if (p_action in ('prepare','commit','feedback') and can_post is not true)
    or (p_action='delete' and me.role<>'owner' and (not wow_status.eligible(me) or not coalesce('chat.edit'=any(me.permissions),false))) then
   raise exception 'ACCESS_DENIED';
 end if;

 if p_action='prepare' then
   if jsonb_typeof(p_data->'size') is distinct from 'number' or (p_data->>'size') !~ '^[1-9][0-9]{0,7}$'
      or media_type is null or media_type not in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')
      or tag is null or tag not in ('work','issue','done','notice','idea') or length(note)>500
      or (p_data ? 'caption' and jsonb_typeof(p_data->'caption')<>'string')
      or coalesce(p_data->>'sha256','') !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_REQUEST';end if;
   req=(p_data->>'requestId')::uuid; file_size=(p_data->>'size')::integer;
   if req is null or file_size>20971520 then raise exception 'INVALID_REQUEST';end if;
   select * into item from wow_status.items where workspace_id=wid and author_id=uid and request_id=req for update;
   if found then
     if (item.mime,item.bytes,item.category,item.caption,item.content_sha256) is distinct from (media_type,file_size,tag,note,p_data->>'sha256')
       then raise exception 'CONFLICT';end if;
     if item.deleted_at is not null or item.expires_at<=clock_timestamp() then raise exception 'NOT_FOUND';end if;
     return jsonb_build_object('id',item.id,'path',wow_status.path(item),'committed',item.published_at is not null);
   end if;
   -- Deleted and abandoned requests also count, so they cannot reset the allowance.
   if (select count(*) from wow_status.items where author_id=uid and reserved_at>now()-interval '24 hours')>=20
      then raise exception 'QUOTA_EXCEEDED';end if;
   insert into wow_status.items(workspace_id,author_id,request_id,mime,bytes,category,caption,content_sha256)
     values(wid,uid,req,media_type,file_size,tag,note,p_data->>'sha256') returning * into item;
   return jsonb_build_object('id',item.id,'path',wow_status.path(item));
 end if;

 lifetime=(config->>'hours')::integer;
 if p_action='list' then
   select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
     'id',i.id,'name',a.name,'createdAt',i.published_at,'expiresAt',i.expires_at,
     'kind',case when i.mime like 'image/%' then 'image' else 'video' end,'category',i.category,'caption',i.caption,
     'seen',v.viewed_at is not null,'mine',i.author_id=uid,'canManage',i.author_id=uid or me.role='owner',
     'reaction',v.reaction,'comment',coalesce(v.comment_text,''))
     order by i.published_at desc,i.id),'[]'::jsonb)) into result
   from wow_status.items i join public.wow_accounts a on a.id=i.author_id and a.workspace_id=wid
   left join wow_status.receipts v on v.item_id=i.id and v.account_id=uid and v.viewed_at is not null
   where i.workspace_id=wid and i.published_at is not null and i.deleted_at is null and i.expires_at>now()
     and wow_status.eligible(a);
   return config||result;
 end if;

 select i.* into item from wow_status.items i where i.id=(p_data->>'id')::uuid and i.workspace_id=wid for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if p_action='delete' then
   if item.author_id<>uid and me.role<>'owner' then raise exception 'ACCESS_DENIED';end if;
   update wow_status.items set deleted_at=now() where id=item.id and deleted_at is null;
   return jsonb_build_object('path',wow_status.path(item));
 end if;
 if item.deleted_at is not null or item.expires_at<=clock_timestamp() then raise exception 'NOT_FOUND';end if;
 if p_action='commit' then
   if item.author_id<>uid then raise exception 'ACCESS_DENIED';end if;
   if item.published_at is null then
     if not exists(select from storage.objects o where o.bucket_id='wow-chat-status' and o.name=wow_status.path(item)
        and o.metadata->>'size'=item.bytes::text and o.metadata->>'mimetype'=item.mime)
        then raise exception 'UPLOAD_REQUIRED';end if;
     update wow_status.items set published_at=now(),expires_at=now()+make_interval(hours=>lifetime) where id=item.id;
   end if;
   return jsonb_build_object('id',item.id);
 end if;
 if item.published_at is null or not exists(select from public.wow_accounts a
    where a.id=item.author_id and a.workspace_id=wid and wow_status.eligible(a)) then raise exception 'NOT_FOUND';end if;

 if p_action='media' then
   if item.author_id<>uid then
     insert into wow_status.receipts(item_id,account_id,session_id) values(item.id,uid,sid) on conflict do nothing;
   end if;
   return jsonb_build_object('path',wow_status.path(item),'mime',item.mime,'expiresAt',item.expires_at);
 elsif p_action='view' then
   if item.author_id<>uid and not exists(select from wow_status.receipts where item_id=item.id and account_id=uid and viewed_at is not null) then
     update wow_status.receipts set viewed_at=clock_timestamp() where item_id=item.id and account_id=uid and session_id=sid;
     if not found then raise exception 'MEDIA_REQUIRED';end if;
   end if;
   return jsonb_build_object('ok',true);
 elsif p_action='feedback' then
   if item.author_id=uid then raise exception 'ACCESS_DENIED';end if;
   if not (p_data ? 'reaction') or (p_data->>'reaction') not in ('like','dislike')
      or jsonb_typeof(p_data->'comment') is distinct from 'string' or length(p_data->>'comment')>500
      then raise exception 'INVALID_REQUEST';end if;
   -- The item lock above serializes view, feedback and deletion. Do not create
   -- a receipt, bump its timestamp, or rewrite an identical retry.
   update wow_status.receipts set reaction=p_data->>'reaction',comment_text=nullif(p_data->>'comment','')
     where item_id=item.id and account_id=uid and viewed_at is not null
       and (reaction,comment_text) is distinct from (p_data->>'reaction',nullif(p_data->>'comment',''));
   if not found and not exists(select from wow_status.receipts where item_id=item.id and account_id=uid and viewed_at is not null)
      then raise exception 'MEDIA_REQUIRED';end if;
   return jsonb_build_object('ok',true,'reaction',p_data->>'reaction','comment',p_data->>'comment');
 end if;

 if item.author_id<>uid and me.role<>'owner' then raise exception 'ACCESS_DENIED';end if;
 select jsonb_build_object(
   'seen',coalesce(jsonb_agg(jsonb_build_object('name',a.name,'viewedAt',v.viewed_at,
     'reaction',v.reaction,'comment',coalesce(v.comment_text,'')) order by v.viewed_at desc,a.id)
     filter(where v.viewed_at is not null),'[]'::jsonb),
   'unseen',coalesce(jsonb_agg(jsonb_build_object('name',a.name) order by a.name,a.id)
     filter(where v.viewed_at is null),'[]'::jsonb)) into result
 from public.wow_accounts a left join wow_status.receipts v on v.account_id=a.id and v.item_id=item.id and v.viewed_at is not null
 where a.workspace_id=wid and a.id<>item.author_id and wow_status.eligible(a);
 return result;
exception when invalid_text_representation then raise exception 'INVALID_REQUEST';
end $$;

-- A cascade removes application access immediately. Retain only the opaque
-- generated key for bounded Storage API cleanup, including late upload retries.
create table if not exists wow_status.removals (
 path text primary key, queued_at timestamptz not null default now()
);
alter table wow_status.removals enable row level security;
create or replace function wow_status.queue_removal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into wow_status.removals(path) values(wow_status.path(old)) on conflict do nothing;
 return old;
end $$;
drop trigger if exists status_removal on wow_status.items;
create trigger status_removal after delete on wow_status.items for each row execute function wow_status.queue_removal();

create or replace function public.wow_chat_status_cleanup(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path='' as $$
declare batch_size integer:=least(100,greatest(1,coalesce(p_limit,50))); result jsonb;
begin
 -- Retain idempotency and quota rows for the full day. Only Storage may remove bytes.
 delete from wow_status.items where id in (
   select id from wow_status.items where expires_at<=now() and reserved_at<=now()-interval '24 hours'
   order by expires_at limit batch_size for update skip locked
 );
 delete from wow_status.removals where path in (
   select r.path from wow_status.removals r where r.queued_at<now()-interval '1 day'
     and not exists(select from storage.objects o where o.bucket_id='wow-chat-status' and o.name=r.path)
   order by r.queued_at limit batch_size
 );
 select jsonb_build_object('paths',coalesce(jsonb_agg(q.path),'[]'::jsonb)) into result
 from (
   select pending.path from (
     select wow_status.path(i) path,least(i.expires_at,i.deleted_at) queued_at from wow_status.items i
       where i.deleted_at is not null or i.expires_at<=now()
     union all select r.path,r.queued_at from wow_status.removals r
   ) pending where exists(select from storage.objects o where o.bucket_id='wow-chat-status' and o.name=pending.path)
   order by pending.queued_at,pending.path limit batch_size
 ) q;
 return result;
end $$;

revoke all on all tables in schema wow_status from public,anon,authenticated,service_role;
revoke all on all functions in schema wow_status from public,anon,authenticated,service_role;
revoke all on function public.wow_chat_status(text,jsonb),public.wow_chat_status_cleanup(integer) from public,anon,authenticated;
grant execute on function public.wow_chat_status(text,jsonb),public.wow_chat_status_cleanup(integer) to service_role;
commit;
