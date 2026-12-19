-- Chat 766. One admission and one message per file. The Edge handler verifies
-- the actual bytes of every 4 MiB part before writing to the private bucket.
begin;
set local lock_timeout='3s';

do $shape$
declare old_check text;
begin
 if not exists(select from pg_trigger where tgrelid='wow_collab.chat_assets'::regclass
     and tgfoid='wow_limits.admit()'::regprocedure and tgenabled in ('O','A') and tgtype=5)
   then raise exception 'CHAT_766_MISSING_ADMISSION';end if;
 if not exists(select from pg_attribute where attrelid='wow_collab.chat_assets'::regclass
     and attname='part_signature' and not attisdropped) then
  if btrim((select prosrc from pg_proc where oid='wow_collab.asset_meta(wow_collab.chat_assets)'::regprocedure),E' \r\n\t')
     is distinct from $orig$select jsonb_build_object('id',a.id,'kind',a.kind,'name',a.name,'mime',a.mime,'bytes',a.bytes)$orig$
     or btrim((select prosrc from pg_proc where oid='wow_collab.asset_path(wow_collab.chat_assets)'::regprocedure),E' \r\n\t')
     is distinct from $orig$select 'chat/'||a.workspace_id||'/'||a.owner_id||'/'||a.id||'/'||a.digest$orig$
   then raise exception 'CHAT_766_UNEXPECTED_ASSET_FUNCTION';end if;
  select pg_get_constraintdef(oid) into old_check from pg_constraint where
    conrelid='wow_collab.chat_assets'::regclass and conname='chat_assets_bytes_check';
  if old_check is distinct from 'CHECK (((bytes >= 1) AND (bytes <= 8388608)))'
   then raise exception 'CHAT_766_UNEXPECTED_SIZE_CONSTRAINT';end if;
  alter table wow_collab.chat_assets drop constraint chat_assets_bytes_check,
    alter column bytes type bigint, add column part_signature jsonb,
    add column part_cursor bigint not null default 0;
  alter table wow_collab.chat_assets add constraint chat_assets_bytes_check check (
    (part_signature is null and bytes between 1 and 8388608 and part_cursor=0) or
    (part_signature is not null and jsonb_typeof(part_signature)='object' and purpose='message'
      and bytes between 8388609 and 9007199254740991
      and part_cursor between 0 and ((bytes-1)/4194304)+1
      and (state<>'ready' or part_cursor=((bytes-1)/4194304)+1)));
 end if;
end $shape$;

create table if not exists wow_collab.chat_parts (
 asset_id uuid not null references wow_collab.chat_assets(id) on delete cascade,
 part_no bigint not null check(part_no>=0),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 bytes integer not null check(bytes between 1 and 4194304),
 primary key(asset_id,part_no)
);
create index if not exists chat_parts_digest on wow_collab.chat_parts(asset_id,digest);
alter table wow_collab.chat_parts enable row level security;
revoke all on wow_collab.chat_parts from public,anon,authenticated,service_role;

create or replace function wow_collab.chat_part_path(a wow_collab.chat_assets,sha text)
returns text language sql immutable strict set search_path='' as $$
 select 'chat/'||a.workspace_id||'/'||a.owner_id||'/'||a.id||'/'||sha
$$;

-- Resolve the same logical object across renamed company folders. Never
-- promote a block if the durable object is missing or has the wrong size.
create or replace function wow_collab.chat_part_present(logical_key text,expected integer)
returns boolean language sql stable strict set search_path='' as $$
 select exists(
   select from storage.objects o where o.bucket_id='mark-robot-private'
     and o.name=(select public.wow_company_storage_resolve(logical_key,'read')->>'path')
     and o.metadata->>'size'=expected::text
 )
$$;

-- Both maintenance and the interactive collector handle one typed object
-- per iteration. A prepared but unconfirmed block is collectible as well.
create or replace function wow_collab.asset_path(a wow_collab.chat_assets)
returns text language sql stable set search_path='' as $$
 select wow_collab.chat_part_path(a,case when a.part_signature is not null and a.state='trash'
  then coalesce((select p.digest from wow_collab.chat_parts p where p.asset_id=a.id order by p.part_no limit 1),a.digest)
  else a.digest end)
$$;
create or replace function wow_collab.asset_meta(a wow_collab.chat_assets)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',a.id,'kind',a.kind,'name',a.name,'mime',a.mime,'bytes',a.bytes)
     ||case when a.part_signature is null then '{}'::jsonb else '{"multipart":true}'::jsonb end
$$;
-- True completes the parent, false confirms partial progress, and null
-- rejects the acknowledgement without changing any remaining metadata.
create or replace function wow_collab.chat_gc_complete(wid uuid,aid uuid,expected text)
returns boolean language plpgsql volatile set search_path='' as $$
declare a wow_collab.chat_assets;
begin
 select * into a from wow_collab.chat_assets where workspace_id=wid and id=aid and state='trash' for update;
 if not found or expected is null or expected is distinct from wow_collab.asset_path(a)
   or wow_storage_company.object_present(expected) then return null;end if;
 if a.part_signature is null then return true;end if;
 if wow_ops.chat_asset_referenced(a.id) then return null;end if;
 -- Repeated equal blocks in one file deliberately share a single object.
 delete from wow_collab.chat_parts p where p.asset_id=a.id and p.digest=split_part(expected,'/',5);
 return not exists(select from wow_collab.chat_parts where asset_id=a.id);
end $$;
revoke all on function wow_collab.chat_part_path(wow_collab.chat_assets,text),
 wow_collab.chat_part_present(text,integer), wow_collab.chat_gc_complete(uuid,uuid,text),
 wow_collab.asset_path(wow_collab.chat_assets), wow_collab.asset_meta(wow_collab.chat_assets)
 from public,anon,authenticated,service_role;

-- Patch only known service fragments. In particular the classic 'finish'
-- cannot promote an incomplete parent, nor can its 'reserve' reuse that id.
do $patch$
declare c record; src text;
begin
 for c in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $old$if asset.digest<>p_data->>'digest' or asset.room_id$old$,
   $new$if asset.part_signature is not null or asset.digest<>p_data->>'digest' or asset.room_id$new$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $old$update wow_collab.chat_assets b set state='ready' where b.id=aid$old$,
   $new$update wow_collab.chat_assets b set state='ready' where b.part_signature is null and b.id=aid$new$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $old$return jsonb_build_object('path',wow_collab.asset_path(asset),'mime',asset.mime$old$,
   $new$if asset.part_signature is not null then
   return jsonb_build_object('multipart',true,'id',asset.id,'ttl',ttl);
  end if;
  return jsonb_build_object('path',wow_collab.asset_path(asset),'mime',asset.mime$new$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $old$and not wow_storage_company.object_present(wow_collab.asset_path(b)); return '{}';$old$,
   $new$and case when b.part_signature is null then not wow_storage_company.object_present(wow_collab.asset_path(b))
    else wow_collab.chat_gc_complete(wid,aid,wow_collab.asset_path(b)) end; return '{}';$new$),
  ('public.wow_storage_maintenance(text,jsonb)'::regprocedure,
   $old$elsif j.source='chat' then update wow_collab.chat_assets set state='removed' where id=j.object_id and state='trash';$old$,
   $new$elsif j.source='chat' then
  case wow_collab.chat_gc_complete(wid,j.object_id,target.path)
   when true then update wow_collab.chat_assets set state='removed' where id=j.object_id and state='trash';
   when false then
    -- Preserve the lease for the next prepare. A successful part clears
    -- previous errors and restores the initial backoff for the next part.
    update wow_ops.storage_jobs set attempts=1,last_error=null where id=j.id;
    return '{"status":"more"}'::jsonb;
   else raise exception 'INVALID_STORAGE_PATH';
  end case;$new$),
  ('public.wow_platform_storage_inventory(uuid,uuid,uuid,integer)'::regprocedure,
   $old$and p.logical_path='chat/'||a.workspace_id||'/'||a.owner_id||'/'||a.id||'/'||a.digest$old$,
   $new$and ((a.part_signature is null and p.logical_path=wow_collab.asset_path(a)) or
    (a.part_signature is not null and exists(select from wow_collab.chat_parts cp where cp.asset_id=a.id
      and cp.digest=split_part(p.logical_path,'/',5) and p.logical_path=wow_collab.chat_part_path(a,cp.digest))))$new$)
 ) as patches(signature,old_text,new_text)
 loop
  src:=pg_get_functiondef(c.signature);
  if strpos(replace(src,chr(13),''),replace(c.new_text,chr(13),''))>0 then continue;end if;
  -- Also recognize the first 766 maintenance body on a staged database.
  if c.signature='public.wow_storage_maintenance(text,jsonb)'::regprocedure and strpos(src,c.old_text)=0 then
   src:=replace(src,chr(13),'');
   c.old_text:=replace($old$elsif j.source='chat' then
  if not wow_collab.chat_gc_complete(wid,j.object_id,target.path) then
   update wow_ops.storage_jobs set lease_token=null,lease_until=null,next_attempt_at=now(),last_error=null where id=j.id;
   return '{"status":"retry"}'::jsonb;
  end if;
  update wow_collab.chat_assets set state='removed' where id=j.object_id and state='trash';$old$,chr(13),'');
  end if;
  if length(src)-length(replace(src,c.old_text,''))<>length(c.old_text) then
   raise exception 'CHAT_766_UNEXPECTED_DEFINITION %',c.signature;end if;
  execute replace(src,c.old_text,c.new_text);
 end loop;
end $patch$;

create or replace function public.wow_chat_parts_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $parts$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 rid uuid:=(p_data->>'roomId')::uuid; wid uuid; ctx jsonb; handle jsonb;
 asset wow_collab.chat_assets; piece wow_collab.chat_parts;
 req uuid; key_sha text:=p_data->>'digest'; pos bigint; total bigint; amount integer;
 chunk constant integer:=4194304; expected integer; sig jsonb; mime text; filename text;
 used bigint; personal bigint; logical_key text; present boolean; complete boolean; actual text;
begin
 -- The regular send RPC remains responsible for all writes and idempotency.
 -- Only the exact, non-disappearing message may keep the sender's sealed copy.
 if p_action='send' then
  handle:=public.wow_chat_service('send',p_data);
  if exists(select from wow_collab.messages m join wow_collab.chat_assets a on a.id=m.asset_id
    where m.id=(handle->>'id')::bigint and m.author_id=uid and m.room_id=rid and m.request_id=(p_data->>'requestId')::uuid
      and m.asset_id=(p_data->>'assetId')::uuid and not m.deleted and m.expires_at is null
      and a.part_signature is not null and a.state='ready') then
    handle:=handle||jsonb_build_object('keepAssetId',p_data->>'assetId');
  end if;
  return handle;
 end if;
 if p_action is null or p_action not in ('begin','prepare','commit','open')
    or jsonb_typeof(p_data) is distinct from 'object' or rid is null or uid is null or sid is null
  then raise exception 'INVALID_REQUEST';end if;
 if p_action<>'begin' then
  pos:=(p_data->>'index')::bigint;
  if pos is null or pos<0 or pos>2147483647 then raise exception 'INVALID_REQUEST';end if;
 end if;

 if p_action='open' then
  -- Reuse message visibility, expiry, room clears and the real authorization
  -- path. A forwarded message may point to an asset from a different room.
  handle:=public.wow_chat_service('asset.open',jsonb_build_object(
    'userId',uid,'sessionId',sid,'roomId',rid,'messageId',p_data->>'messageId','purpose','message'));
  if handle->>'multipart' is distinct from 'true' then raise exception 'ACCESS_DENIED';end if;
  select * into asset from wow_collab.chat_assets a where a.id=(handle->>'id')::uuid
   and a.state='ready' and a.part_signature is not null;
  if not found then raise exception 'ACCESS_DENIED';end if;
  select * into piece from wow_collab.chat_parts cp where cp.asset_id=asset.id and cp.part_no=pos;
  if not found then raise exception 'INVALID_REQUEST';end if;
  return jsonb_build_object('id',asset.id,'path',wow_collab.chat_part_path(asset,piece.digest),
    'bytes',piece.bytes,'ttl',(handle->>'ttl')::integer,'digest',piece.digest);
 end if;

 perform wow_apps.require_access(uid,'chat');
 ctx:=public.wow_actor(uid,sid,null,false,true);
 wid:=(ctx->>'workspaceId')::uuid;
 if not coalesce(ctx#>>'{account,role}'='owner' or
    (ctx#>'{account,permissions}') ?& array['chat.view','chat.edit'],false)
    or not exists(select from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id
     where r.id=rid and r.workspace_id=wid and r.active and m.account_id=uid and m.state='active'
       and wow_collab.room_allowed(uid,ctx#>>'{account,role}',r))
  then raise exception 'ACCESS_DENIED';end if;
 if key_sha is null or key_sha !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_MEDIA';end if;

 if p_action='begin' then
  req:=(p_data->>'requestId')::uuid;total:=(p_data->>'bytes')::bigint;
  filename:=p_data->>'name';mime:=p_data->>'mime';
  if req is null or total is null or total not between 8388609 and 9007199254740991
    or length(btrim(coalesce(filename,''))) not between 1 and 180
    or filename~'[[:cntrl:]/]' or strpos(filename,chr(92))>0 or filename~'^\.+$'
    or filename~U&'[\202a-\202e\2066-\2069]'
    or filename ~* '[.](html?|xhtml|svg|xml|js|mjs|exe|com|bat|cmd|sh|ps1|apk|msi|jar|lnk)$'
    or not coalesce(case p_data->>'kind'
       when 'pdf' then mime='application/pdf'
       when 'image' then mime in ('image/jpeg','image/png','image/gif','image/bmp','image/tiff','image/webp','image/heic','image/avif')
       when 'audio' then mime in ('audio/mp4','audio/mpeg','audio/wav','audio/aac','audio/ogg','audio/webm','audio/flac')
       when 'video' then mime in ('video/mp4','video/quicktime','video/webm','video/x-msvideo','video/x-matroska')
       when 'document' then mime in ('text/plain','application/octet-stream')
       when 'archive' then mime in ('application/zip','application/octet-stream')
       when 'other' then mime='application/octet-stream'
       else false end,false)
    or coalesce(p_data->>'headDigest','') !~ '^[0-9a-f]{64}$'
    or coalesce(p_data->>'tailDigest','') !~ '^[0-9a-f]{64}$'
    or (case when total%chunk between 1 and 1023 then coalesce(p_data->>'priorDigest','') !~ '^[0-9a-f]{64}$'
            else (p_data->>'priorDigest') is not null end)
   then raise exception 'INVALID_MEDIA';end if;
  sig:=jsonb_build_object('headDigest',p_data->>'headDigest','tailDigest',p_data->>'tailDigest',
                            'priorDigest',p_data->>'priorDigest');
  select * into asset from wow_collab.chat_assets a where a.owner_id=uid and a.request_id=req for update;
  if found then
   if asset.workspace_id<>wid or asset.room_id is distinct from rid or asset.purpose<>'message'
      or asset.digest<>key_sha or asset.name<>filename or asset.mime<>mime or asset.kind<>p_data->>'kind'
      or asset.bytes<>total or asset.part_signature is distinct from sig or asset.state in ('trash','removed')
     then raise exception 'IDEMPOTENCY_MISMATCH';end if;
   if asset.state='pending' then
    update wow_collab.chat_assets set upload_until=now()+interval '1 day' where id=asset.id;
   end if;
  else
   -- Reserve the full file once. The workspace lock taken by wow_actor
   -- serializes aggregate limits and the existing admission trigger with
   -- classic uploads and plan changes.
   if wow_limits.storage_override(wid) is null then
    select coalesce(sum(a.bytes),0),coalesce(sum(a.bytes) filter(where a.owner_id=uid),0)
     into used,personal from wow_collab.chat_assets a where a.workspace_id=wid and a.state<>'removed';
    if used+total>2147483648 or personal+total>268435456 then raise exception 'INVALID_STORAGE_QUOTA';end if;
   end if;
   if (select count(*) from wow_collab.chat_assets where owner_id=uid and created_at>now()-interval '1 hour')>=200
    then raise exception 'RATE_LIMITED';end if;
   insert into wow_collab.chat_assets(workspace_id,owner_id,room_id,request_id,purpose,name,kind,mime,
     bytes,digest,part_signature,upload_until)
    values(wid,uid,rid,req,'message',filename,p_data->>'kind',mime,total,key_sha,sig,now()+interval '1 day')
    returning * into asset;
  end if;
  return jsonb_build_object('id',asset.id,'next',asset.part_cursor,'ready',asset.state='ready');
 end if;

 select * into asset from wow_collab.chat_assets a where a.id=(p_data->>'assetId')::uuid
  and a.owner_id=uid and a.workspace_id=wid and a.room_id=rid and a.part_signature is not null
  and a.state in ('pending','ready') for update;
 if not found then raise exception 'ACCESS_DENIED';end if;
 amount:=(p_data->>'bytes')::integer;
 if pos>asset.part_cursor or pos>(asset.bytes-1)/chunk then raise exception 'INVALID_REQUEST';end if;
 expected:=least(chunk,asset.bytes-pos*chunk);
 if amount is distinct from expected then raise exception 'INVALID_MEDIA';end if;
 select * into piece from wow_collab.chat_parts p where p.asset_id=asset.id and p.part_no=pos;
 if found then
  if piece.digest<>key_sha or piece.bytes<>amount then raise exception 'IDEMPOTENCY_MISMATCH';end if;
 elsif p_action='prepare' and pos=asset.part_cursor and asset.state='pending' then
  insert into wow_collab.chat_parts(asset_id,part_no,digest,bytes) values(asset.id,pos,key_sha,amount);
 else raise exception 'INVALID_REQUEST';
 end if;
 logical_key:=wow_collab.chat_part_path(asset,key_sha);
 present:=wow_collab.chat_part_present(logical_key,amount);
 if p_action='prepare' then
  if asset.state='pending' then
   update wow_collab.chat_assets set upload_until=now()+interval '1 day' where id=asset.id;
  end if;
  return asset.part_signature||jsonb_build_object('id',asset.id,'next',asset.part_cursor,
    'ready',asset.state='ready','path',logical_key,'stored',pos<asset.part_cursor,'present',present,
    'name',asset.name,'kind',asset.kind,'mime',asset.mime,'totalBytes',asset.bytes);
 end if;
 if not present then raise exception 'STORAGE_UNAVAILABLE';end if;
 if pos=asset.part_cursor then
  complete:=pos=(asset.bytes-1)/chunk;
  if complete then
   select encode(sha256(string_agg(decode(p.digest,'hex'),''::bytea order by p.part_no)),'hex')
     into actual from wow_collab.chat_parts p where p.asset_id=asset.id;
   if actual is distinct from asset.digest then raise exception 'INVALID_MEDIA';end if;
  end if;
  update wow_collab.chat_assets a set part_cursor=pos+1,
      state=case when complete then 'ready' else 'pending' end,
      upload_until=now()+interval '1 day' where a.id=asset.id returning * into asset;
 end if;
 return jsonb_build_object('id',asset.id,'next',asset.part_cursor,'ready',asset.state='ready');
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_REQUEST';
end $parts$;
revoke all on function public.wow_chat_parts_service(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wow_chat_parts_service(text,jsonb) to service_role;
commit;
