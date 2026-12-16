-- Apply after company-call-controls and chat-status. The quota is a logical
-- ceiling on this company's existing reservation counter, never a plan change.
begin;
set local lock_timeout='3s';
create table if not exists wow_limits.company_storage (
 workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
 storage_bytes bigint check(storage_bytes between 0 and 9007199254740991),
 version integer not null default 1 check(version>0)
);
alter table wow_limits.company_storage enable row level security;
revoke all on wow_limits.company_storage from public,anon,authenticated,service_role;

create or replace function wow_limits.storage_override(wid uuid)
returns bigint language sql stable security invoker set search_path='' as $$
 select storage_bytes from wow_limits.company_storage where workspace_id=wid
$$;
create or replace function wow_limits.storage_controls(wid uuid,plan_bytes bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('effectiveStorageBytes',coalesce(s.storage_bytes,plan_bytes),
          'storageControls',jsonb_build_object('version',coalesce(s.version,0),
            'storageBytes',s.storage_bytes,'planStorageBytes',plan_bytes))
 from (values (wid)) as company(id)
 left join wow_limits.company_storage s on s.workspace_id=company.id
$$;

-- Called only from the founder-checked limits RPC. Serialize with reservations
-- and plan assignment. A reset keeps its revision to prevent stale edits.
create or replace function wow_limits.set_company_storage(p_user uuid,p_session uuid,p_data jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 wid uuid; payload jsonb:=p_data->'storageControls'; expected integer; requested bigint;
 current_row wow_limits.company_storage; plan_bytes bigint;
begin
 perform public.wow_platform_require(p_user,p_session);
 if jsonb_typeof(p_data) is distinct from 'object'
    or p_data-array['workspaceId','storageControls']<>'{}'::jsonb
    or jsonb_typeof(p_data->'workspaceId') is distinct from 'string'
    or jsonb_typeof(payload) is distinct from 'object'
    or not (payload ?& array['version','storageBytes','planStorageBytes'])
    or payload-array['version','storageBytes','planStorageBytes']<>'{}'::jsonb
    or jsonb_typeof(payload->'version') is distinct from 'number'
    or payload->>'version' !~ '^[0-9]{1,10}$'
    or jsonb_typeof(payload->'storageBytes') not in ('null','number')
    or payload->>'storageBytes' !~ '^[0-9]{1,16}$'
    or jsonb_typeof(payload->'planStorageBytes') not in ('null','number')
    or payload->>'planStorageBytes' !~ '^[0-9]{1,17}$'
 then raise exception 'INVALID_LIMITS';end if;
 wid:=(p_data->>'workspaceId')::uuid;
 expected:=(payload->>'version')::integer;
 requested:=(payload->>'storageBytes')::bigint;
 if requested>9007199254740991 then raise exception 'INVALID_LIMITS';end if;

 perform 1 from public.wow_workspaces where id=wid for no key update;
 if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 select p.storage_bytes*(case when s.double_bundle then 2 else 1 end) into plan_bytes
   from wow_limits.subscriptions s join wow_limits.plans p on p.id=s.plan_id
   where s.workspace_id=wid for share of p;
 select * into current_row from wow_limits.company_storage where workspace_id=wid;
 if plan_bytes is distinct from (payload->>'planStorageBytes')::bigint
    or (expected<>coalesce(current_row.version,0) and not
      (expected=coalesce(current_row.version,0)-1 and requested is not distinct from current_row.storage_bytes))
 then raise exception 'CONFLICT';end if;
 if requested is distinct from current_row.storage_bytes then
   perform public.wow_platform_require(p_user,p_session);
   insert into wow_limits.company_storage(workspace_id,storage_bytes) values(wid,requested)
     on conflict(workspace_id) do update set storage_bytes=excluded.storage_bytes,
       version=wow_limits.company_storage.version+1;
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action)
     values(p_user,wid,'storage_limits_updated');
 end if;
 return public.wow_platform_limits(p_user,p_session,'platform.limits.get',jsonb_build_object('workspaceId',wid));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_LIMITS';
end $$;
revoke all on function wow_limits.storage_override(uuid),wow_limits.storage_controls(uuid,bigint),
 wow_limits.set_company_storage(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- Extend the installed services in place, preserving their access checks,
-- existing extensions, counts and rate limits. Abort on an unexpected body.
do $patch$
declare change record; body text;
begin
 if exists(select from unnest(array['public.wow_media_uploads','wow_collab.files','wow_collab.chat_assets',
      'public.wow_gallery_assets','wow_mail.statements','wow_support.cases','wow_status.items']) as assets(relation)
    where not exists(select from pg_trigger t where t.tgrelid=assets.relation::regclass
      and t.tgfoid='wow_limits.admit()'::regprocedure and t.tgenabled in ('O','A') and t.tgtype=5))
    then raise exception 'Incomplete storage admission triggers';end if;
 for change in select signature,replace(a,chr(13),'') as old_text,replace(b,chr(13),'') as new_text from (values
   ('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure,
    $old$perform public.wow_platform_require(p_user,p_session);$old$,
    $new$perform public.wow_platform_require(p_user,p_session);
 if p_data?'storageControls' then
   if p_action is distinct from 'platform.limits.set' then raise exception 'INVALID_LIMITS';end if;
   return wow_limits.set_company_storage(p_user,p_session,p_data);
 end if;$new$),
   ('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure,
    $old$return result||jsonb_build_object('effectiveVoiceMinutes',$old$,
    $new$return result||wow_limits.storage_controls(wid,(result->>'effectiveStorageBytes')::bigint)
   ||jsonb_build_object('effectiveVoiceMinutes',$new$),

   -- The AFTER INSERT triggers share a workspace lock. Existing reservations
   -- can finish or be removed even after a reduction. Device limits and
   -- expiration still follow the active plan, including on custom storage.
   ('wow_limits.admit()'::regprocedure,
    $old$if subscription.plan_id is null then return null;end if;$old$,
    $new$if subscription.plan_id is null then
   if tg_table_name<>'wow_push_subscriptions' then
     if wow_limits.storage_override(new.workspace_id) is not null and
       wow_limits.storage_used(new.workspace_id)>wow_limits.storage_override(new.workspace_id)
     then raise exception 'STORAGE_LIMIT_REACHED';end if;
   end if;
   return null;
 end if;$new$),
   ('wow_limits.admit()'::regprocedure,
    $old$elsif plan.storage_bytes is not null and wow_limits.storage_used(new.workspace_id)>plan.storage_bytes*(case when coalesce(subscription.double_bundle,false) then 2 else 1 end) then$old$,
    $new$elsif coalesce(wow_limits.storage_override(new.workspace_id),plan.storage_bytes) is not null and
    wow_limits.storage_used(new.workspace_id)>coalesce(wow_limits.storage_override(new.workspace_id),
      plan.storage_bytes*(case when coalesce(subscription.double_bundle,false) then 2 else 1 end)) then$new$),

   -- Replace only legacy hard-coded aggregate byte ceilings when the founder
   -- has explicitly assigned a total. Never bypass count or upload limits.
   ('public.wow_files_service(text,jsonb)'::regprocedure,
    $old$'used',owner_used,'quota',268435456$old$,
    $new$'used',owner_used,'quota',coalesce(wow_limits.storage_override(wid),268435456)$new$),
   ('public.wow_files_service(text,jsonb)'::regprocedure,
    $old$if n>=2500 or owner_used+(p_data->>'bytes')::int>268435456 or total+(p_data->>'bytes')::int>2147483648 then$old$,
    $new$if n>=2500 or (wow_limits.storage_override(wid) is null and
     (owner_used+(p_data->>'bytes')::int>268435456 or total+(p_data->>'bytes')::int>2147483648)) then$new$),
   ('public.wow_chat_service(text,jsonb)'::regprocedure,
    $old$if used+(p_data->>'bytes')::int>2147483648 or personal+(p_data->>'bytes')::int>268435456 then$old$,
    $new$if wow_limits.storage_override(wid) is null and
     (used+(p_data->>'bytes')::int>2147483648 or personal+(p_data->>'bytes')::int>268435456) then$new$),
   ('public.wow_gallery_service(text,jsonb)'::regprocedure,
    $old$having coalesce(sum(a.size_bytes),0)+(p_data->>'size')::int>268435456
       or coalesce(sum(a.size_bytes) filter(where a.account_id=uid),0)+(p_data->>'size')::int>67108864$old$,
    $new$having (wow_limits.storage_override(wid) is null and
       (coalesce(sum(a.size_bytes),0)+(p_data->>'size')::int>268435456
       or coalesce(sum(a.size_bytes) filter(where a.account_id=uid),0)+(p_data->>'size')::int>67108864))$new$)
 ) as patches(signature,a,b)
 loop
   body:=pg_get_functiondef(change.signature);
   if strpos(body,chr(13)||chr(10))>0 then
     change.old_text:=replace(change.old_text,chr(10),chr(13)||chr(10));
     change.new_text:=replace(change.new_text,chr(10),chr(13)||chr(10));
   end if;
   if strpos(body,change.new_text)>0 then continue;end if;
   if length(body)-length(replace(body,change.old_text,''))<>length(change.old_text)
     then raise exception 'Unexpected storage admission definition in %',change.signature;end if;
   execute replace(body,change.old_text,change.new_text);
 end loop;
end $patch$;
commit;
