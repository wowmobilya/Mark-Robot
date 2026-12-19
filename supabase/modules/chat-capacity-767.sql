-- WOW Chat 767. Chat no longer has built-in personal or company byte ceilings.
-- Optional founder policy is independent from the shared plan admission trigger.
begin;
set local lock_timeout='3s';

do $preflight$
declare rpc regprocedure;
begin
 if not exists(select from pg_trigger where tgrelid='wow_collab.chat_assets'::regclass
     and tgfoid='wow_limits.admit()'::regprocedure and tgenabled in ('O','A') and tgtype=5)
     or strpos(pg_get_functiondef('wow_limits.admit()'::regprocedure),'wow_limits.storage_override(new.workspace_id)')=0
     or strpos(pg_get_functiondef('wow_limits.admit()'::regprocedure),'SUBSCRIPTION_EXPIRED')=0
     or strpos(pg_get_functiondef('wow_limits.storage_used(uuid)'::regprocedure),'wow_collab.chat_assets')=0
   then raise exception 'CHAT_767_MISSING_ADMISSION';end if;
 foreach rpc in array array[
   'public.wow_chat_service(text,jsonb)'::regprocedure,
   'public.wow_chat_parts_service(text,jsonb)'::regprocedure,
   'public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure]
 loop
  if has_function_privilege('anon',rpc,'EXECUTE') or has_function_privilege('authenticated',rpc,'EXECUTE')
    or not has_function_privilege('service_role',rpc,'EXECUTE') then
    raise exception 'CHAT_767_UNEXPECTED_GRANTS %',rpc;
  end if;
 end loop;
end $preflight$;

create table if not exists wow_limits.chat_capacity (
 workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
 storage_bytes bigint check(storage_bytes between 0 and 9007199254740991),
 version integer not null default 1 check(version>0)
);
alter table wow_limits.chat_capacity enable row level security;
revoke all on wow_limits.chat_capacity from public,anon,authenticated,service_role;

-- Count exactly the same logical bytes as the shared company counter, including
-- pending uploads and trash awaiting confirmed removal. Never count parts twice.
create or replace function wow_limits.chat_storage_controls(wid uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'chatStorageControls',jsonb_build_object('version',coalesce(c.version,0),'storageBytes',c.storage_bytes),
   'chatUsedBytes',(select coalesce(sum(a.bytes),0) from wow_collab.chat_assets a
                      where a.workspace_id=wid and a.state<>'removed'))
 from (values(wid)) as w(id) left join wow_limits.chat_capacity c on c.workspace_id=w.id
$$;

create or replace function wow_limits.set_chat_storage(p_user uuid,p_session uuid,p_data jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 wid uuid; payload jsonb:=p_data->'chatStorageControls'; expected integer; requested bigint;
 current_row wow_limits.chat_capacity;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(p_data) is distinct from 'object'
    or p_data-array['workspaceId','chatStorageControls']<>'{}'::jsonb
    or jsonb_typeof(p_data->'workspaceId') is distinct from 'string'
    or jsonb_typeof(payload) is distinct from 'object'
    or not (payload ?& array['version','storageBytes'])
    or payload-array['version','storageBytes']<>'{}'::jsonb
    or jsonb_typeof(payload->'version') is distinct from 'number'
    or payload->>'version' !~ '^[0-9]{1,10}$'
    or jsonb_typeof(payload->'storageBytes') not in ('null','number')
    or payload->>'storageBytes' !~ '^[0-9]{1,16}$'
 then raise exception 'INVALID_LIMITS';end if;
 wid:=(p_data->>'workspaceId')::uuid;
 expected:=(payload->>'version')::integer;
 requested:=(payload->>'storageBytes')::bigint;
 if requested>9007199254740991 then raise exception 'INVALID_LIMITS';end if;

 -- Match the lock order used by company storage settings and reservations.
 perform 1 from public.wow_workspaces where id=wid for no key update;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into current_row from wow_limits.chat_capacity where workspace_id=wid;
 if expected<>coalesce(current_row.version,0) and not
    (expected=coalesce(current_row.version,0)-1 and requested is not distinct from current_row.storage_bytes)
   then raise exception 'CONFLICT';end if;
 if requested is distinct from current_row.storage_bytes then
   perform public.wow_platform_require(p_user,p_session);
   insert into wow_limits.chat_capacity(workspace_id,storage_bytes) values(wid,requested)
     on conflict(workspace_id) do update set storage_bytes=excluded.storage_bytes,
       version=wow_limits.chat_capacity.version+1;
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action)
     values(p_user,wid,'chat_storage_limits_updated');
 end if;
 return public.wow_platform_limits(p_user,p_session,'platform.limits.get',jsonb_build_object('workspaceId',wid));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_LIMITS';
end $$;

-- Both reservation protocols insert a single parent. Only a new reservation is
-- admitted here; retries, completion, forwarding and removals remain available.
create or replace function wow_limits.admit_chat_storage()
returns trigger language plpgsql security invoker set search_path='' as $$
declare ceiling_bytes bigint;
begin
 perform 1 from public.wow_workspaces where id=new.workspace_id for no key update;
 select storage_bytes into ceiling_bytes from wow_limits.chat_capacity where workspace_id=new.workspace_id;
 if ceiling_bytes is not null then
   if (select coalesce(sum(a.bytes),0) from wow_collab.chat_assets a
         where a.workspace_id=new.workspace_id and a.state<>'removed')>ceiling_bytes
    then raise exception 'CHAT_STORAGE_LIMIT_REACHED';end if;
 end if;
 return null;
end $$;
revoke all on function wow_limits.chat_storage_controls(uuid),wow_limits.set_chat_storage(uuid,uuid,jsonb),
 wow_limits.admit_chat_storage() from public,anon,authenticated,service_role;
create or replace trigger wow_chat_storage_admission after insert on wow_collab.chat_assets
 for each row execute function wow_limits.admit_chat_storage();

-- Patch only the deployed 766 fragments. Preserve service ACLs, session checks,
-- upload signatures, rate controls and the independent company and plan policy.
do $patch$
declare c record; src text;
begin
 for c in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,
   $old$select coalesce(sum(b.bytes),0),coalesce(sum(b.bytes) filter(where b.owner_id=uid),0) into used,personal from wow_collab.chat_assets b where b.workspace_id=wid and b.state<>'removed';
   if wow_limits.storage_override(wid) is null and
     (used+(p_data->>'bytes')::int>2147483648 or personal+(p_data->>'bytes')::int>268435456) then raise exception using message='INVALID_STORAGE_QUOTA'; end if;$old$,
   $new$-- Storage admission runs on insert in wow_limits.admit_chat_storage and wow_limits.admit.$new$),
  ('public.wow_chat_parts_service(text,jsonb)'::regprocedure,
   $old$if wow_limits.storage_override(wid) is null then
    select coalesce(sum(a.bytes),0),coalesce(sum(a.bytes) filter(where a.owner_id=uid),0)
     into used,personal from wow_collab.chat_assets a where a.workspace_id=wid and a.state<>'removed';
    if used+total>2147483648 or personal+total>268435456 then raise exception 'INVALID_STORAGE_QUOTA';end if;
   end if;$old$,
   $new$-- Storage admission runs on insert in wow_limits.admit_chat_storage and wow_limits.admit.$new$),
  ('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure,
   $old$perform public.wow_platform_require(p_user,p_session);
 if p_data?'storageControls' then$old$,
   $new$perform public.wow_platform_require(p_user,p_session);
 if p_data?'chatStorageControls' then
   if p_action is distinct from 'platform.limits.set' then raise exception 'INVALID_LIMITS';end if;
   return wow_limits.set_chat_storage(p_user,p_session,p_data);
 end if;
 if p_data?'storageControls' then$new$),
  ('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure,
   $old$return result||wow_limits.storage_controls(wid,(result->>'effectiveStorageBytes')::bigint)$old$,
   $new$return result||wow_limits.storage_controls(wid,(result->>'effectiveStorageBytes')::bigint)
   ||wow_limits.chat_storage_controls(wid)$new$)
 ) as patches(signature,old_text,new_text)
 loop
  src:=replace(pg_get_functiondef(c.signature),chr(13),'');
  c.old_text:=replace(c.old_text,chr(13),'');
  c.new_text:=replace(c.new_text,chr(13),'');
  if strpos(src,c.new_text)=0 then
   if length(src)-length(replace(src,c.old_text,''))<>length(c.old_text) then
    raise exception 'CHAT_767_UNEXPECTED_DEFINITION %',c.signature;end if;
   src:=replace(src,c.old_text,c.new_text);
   if c.signature<>'public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure then
    src:=replace(src,'used bigint; personal bigint; ','');
   end if;
   execute src;
  end if;
  if c.signature<>'public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure and
    (strpos(src,'INVALID_STORAGE_QUOTA')>0 or strpos(src,'public.wow_actor(')=0 or
     strpos(src,'insert into wow_collab.chat_assets(')=0 or strpos(src,$rate$created_at>now()-interval '1 hour')>=200$rate$)=0)
    then raise exception 'CHAT_767_UNEXPECTED_RESERVATION %',c.signature;end if;
 end loop;
end $patch$;
commit;
