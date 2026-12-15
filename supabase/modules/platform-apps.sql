-- Run last, followed by the generated catalog, before deploying the Edge handlers.
begin;
create schema if not exists wow_apps;
revoke all on schema wow_apps from public,anon,authenticated,service_role;
create table if not exists wow_apps.catalog (
  app_id text primary key check(app_id ~ '^[a-z][a-z0-9-]{0,39}$' and app_id<>'platform'),
  listed boolean not null, initially_enabled boolean not null default false
);
create table if not exists wow_apps.access (
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  app_id text not null references wow_apps.catalog(app_id),
  enabled boolean not null, blocked_roles text[] not null,
  revision integer not null check(revision>0), changed_at timestamptz not null,
  history jsonb not null default '[]', primary key(workspace_id,app_id)
);
alter table wow_apps.catalog enable row level security;
alter table wow_apps.access enable row level security;
revoke all on all tables in schema wow_apps from public,anon,authenticated,service_role;
-- Existing installations keep working between the two additive migrations.
insert into wow_apps.catalog(app_id,listed,initially_enabled)
  select unnest(array['mark','chat','showroom','accounting']),true,true on conflict do nothing;
-- Only the original bundled apps predate per-company activation.
create or replace function wow_apps.bundled(app text) returns boolean
language sql immutable set search_path='' as $$
  select app in ('mark','chat','showroom','accounting')
$$;
-- A registry refresh first unlists everything, then upserts installed apps.
-- Check the final state at commit so normal refreshes preserve activation.
-- Retiring a future app must not grant a different app that reuses its ID.
create or replace function wow_apps.retire() returns trigger
language plpgsql set search_path='' as $$
begin
  if not wow_apps.bundled(new.app_id)
     and exists(select 1 from wow_apps.catalog where app_id=new.app_id and not listed) then
    with revoked as (
      update wow_apps.access a set enabled=false,revision=a.revision+1,changed_at=now(),
        history=jsonb_build_array(jsonb_build_object('at',now(),'enabled',false,'blockedRoles',a.blocked_roles,
          'revision',a.revision+1,'retired',true)) || (a.history-4)
      where a.app_id=new.app_id and a.enabled returning a.workspace_id
    )
    update public.wow_workspaces w set control_revision=w.control_revision+1
      where w.id in (select workspace_id from revoked);
  end if;
  return null;
end $$;
drop trigger if exists wow_app_retire on wow_apps.catalog;
create constraint trigger wow_app_retire after update on wow_apps.catalog
  deferrable initially deferred for each row when (not new.listed)
  execute function wow_apps.retire();
-- Clean up inactive IDs retained by a pre-trigger version of the registry.
update wow_apps.catalog c set listed=false where not c.listed and not wow_apps.bundled(c.app_id)
  and exists(select 1 from wow_apps.access a where a.app_id=c.app_id and a.enabled);

create or replace function wow_apps.allowed(wid uuid, account_role text, app text)
returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from wow_apps.catalog c
    left join wow_apps.access a on a.workspace_id=wid and a.app_id=c.app_id
    where wid is not null and account_role is not null and c.listed and c.app_id=app
      and (app<>'management' or account_role='owner')
      and coalesce(a.enabled,c.initially_enabled and wow_apps.bundled(c.app_id))
      and not (account_role=any(coalesce(a.blocked_roles,'{}'::text[]))))
$$;
-- Replaying this earlier migration must not replace the stricter per-member
-- implementation installed by member-apps.sql.
do $install_policy$
begin
if to_regclass('wow_apps.member_limits') is null then
create or replace function wow_apps.permitted(uid uuid,app text)
returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from public.wow_accounts a where a.id=uid and a.deleted_at is null and
    case when app='@offline' then
      -- Existing offline envelopes contain no per-app restrictions. Only issue one
      -- when it accurately describes the account's access to the bundled surfaces.
      not exists(select 1 from unnest(array['mark','showroom','accounting','chat']) k
        where not wow_apps.allowed(a.workspace_id,a.role,k))
    when app in ('@business','@files') then
      (app='@files' and wow_apps.allowed(a.workspace_id,a.role,'chat'))
        or wow_apps.allowed(a.workspace_id,a.role,'mark') or wow_apps.allowed(a.workspace_id,a.role,'showroom')
        or wow_apps.allowed(a.workspace_id,a.role,'accounting')
    else wow_apps.allowed(a.workspace_id,a.role,app) end)
$$;
elsif position('wow_apps.member_limits' in pg_get_functiondef('wow_apps.permitted(uuid,text)'::regprocedure))=0 then
  raise exception 'Missing member access policy';
end if;
end $install_policy$;
-- Acquired before module locks. Policy changes serialize with ongoing writes in this tenant.
create or replace function wow_apps.require_access(uid uuid,app text)
returns void language plpgsql set search_path='' as $$
declare wid uuid;
begin
  select workspace_id into wid from public.wow_accounts where id=uid;
  if wid is null then raise exception 'ACCESS_DENIED';end if;
  perform pg_advisory_xact_lock_shared(hashtextextended('wow-apps/'||wid::text,0));
  if not wow_apps.permitted(uid,app) then raise exception 'APP_ACCESS_DENIED';end if;
end $$;

-- The gateway selects the namespace. A client cannot override it with an app ID or a workspace.
create or replace function public.wow_app_require(p_user uuid,p_session uuid,p_app text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb;
begin
  perform wow_apps.require_access(p_user,p_app);
  ctx:=public.wow_actor(p_user,p_session,null,false,false);
  return jsonb_build_object('allowed',true,'workspaceId',ctx->'workspaceId','role',ctx#>>'{account,role}');
end $$;
revoke all on function public.wow_app_require(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_app_require(uuid,uuid,text) to service_role;

create or replace function public.wow_platform_apps(p_user uuid,p_session uuid,p_workspace uuid,p_change jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  roles constant text[]:=array['owner','manager','sales','carpentry','assembly','warehouse','customer','custom'];
  item wow_apps.access; app text; denied text[]; version_in integer; enabled_in boolean; stamps jsonb;
  total_by_role jsonb; metrics jsonb; apps jsonb; company_status text;
begin
  perform public.wow_platform_require(p_user,p_session);
  if p_workspace is null then raise exception 'INVALID_REQUEST';end if;
  if p_change is not null then
    if jsonb_typeof(p_change) is distinct from 'object' or
      p_change-array['appId','enabled','blockedRoles','revision','confirmed']<>'{}'::jsonb or
      p_change->'confirmed' is distinct from 'true'::jsonb or
      jsonb_typeof(p_change->'appId') is distinct from 'string' or
      jsonb_typeof(p_change->'enabled') is distinct from 'boolean' or
      jsonb_typeof(p_change->'blockedRoles') is distinct from 'array' or
      jsonb_typeof(p_change->'revision') is distinct from 'number' or
      (p_change->>'revision') !~ '^[0-9]{1,9}$' then raise exception 'INVALID_REQUEST';end if;
    app:=p_change->>'appId'; version_in:=(p_change->>'revision')::integer; enabled_in:=(p_change->>'enabled')::boolean;
    if jsonb_array_length(p_change->'blockedRoles')>cardinality(roles) then raise exception 'INVALID_REQUEST';end if;
    denied:=array(select r from unnest(roles) r where (p_change->'blockedRoles') ? r);
    if (app='management' and enabled_in and denied<>array_remove(roles,'owner')) or
       cardinality(denied)<>jsonb_array_length(p_change->'blockedRoles') or
       (enabled_in and cardinality(denied)=cardinality(roles)) then raise exception 'INVALID_REQUEST';end if;
    perform pg_advisory_xact_lock(hashtextextended('wow-apps/'||p_workspace::text,0));
    perform 1 from wow_apps.catalog where app_id=app and listed for share;
    if not found then raise exception 'INVALID_REQUEST';end if;
    -- Publish a new identity revision on the affected company only. Do not sign
    -- users out of other allowed apps that share their login session.
    update public.wow_workspaces set control_revision=control_revision+1
      where id=p_workspace returning status into company_status;
  else
    select status into company_status from public.wow_workspaces where id=p_workspace for share;
  end if;
  if not found then raise exception 'COMPANY_NOT_FOUND';end if;
  if p_change is not null then
    perform public.wow_platform_require(p_user,p_session);
    select * into item from wow_apps.access where workspace_id=p_workspace and app_id=app for update;
    if coalesce(item.revision,0)<>version_in then raise exception 'CONFLICT';end if;
    stamps:=jsonb_build_array(jsonb_build_object('at',now(),'enabled',enabled_in,'blockedRoles',denied,'revision',version_in+1))
      || (coalesce(item.history,'[]'::jsonb)-4);
    insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at,history)
      values(p_workspace,app,enabled_in,denied,version_in+1,now(),stamps)
      on conflict(workspace_id,app_id) do update set enabled=excluded.enabled,blocked_roles=excluded.blocked_roles,
        revision=excluded.revision,changed_at=excluded.changed_at,history=excluded.history;
    insert into public.wow_platform_company_audit(actor_id,workspace_id,action)
      values(p_user,p_workspace,'app.'||app||'.'||case when enabled_in then 'enabled' else 'disabled' end||'.'||(version_in+1)::text);
  end if;
  select coalesce(jsonb_object_agg(role,n),'{}'::jsonb) into total_by_role
    from (select role,count(*) n from public.wow_accounts where workspace_id=p_workspace and status='active'
      and deleted_at is null and (expires_at is null or expires_at>now()) group by role) q;
  -- Counts only. Never send invoice amounts, conversation content or another tenant's identifiers.
  select jsonb_build_object(
    'mark',(select count(*) from public.wow_records where workspace_id=p_workspace and store='invoices' and deleted_at is null),
    'chat',(select count(*) from wow_collab.rooms where workspace_id=p_workspace and active),
    'showroom',(select count(*) from public.wow_gallery_orders where workspace_id=p_workspace),
    'accounting',(select count(*) from wow_fin.journal where workspace=p_workspace)) into metrics;
  select coalesce(jsonb_agg(jsonb_build_object('appId',c.app_id,'enabled',
     coalesce(a.enabled,c.initially_enabled and wow_apps.bundled(c.app_id)),
     'blockedRoles',coalesce(a.blocked_roles,'{}'::text[]),'revision',coalesce(a.revision,0),
     'history',coalesce(a.history,'[]'::jsonb),'count',metrics->c.app_id) order by c.app_id),'[]'::jsonb)
    into apps from wow_apps.catalog c left join wow_apps.access a on a.workspace_id=p_workspace and a.app_id=c.app_id where c.listed;
  return jsonb_build_object('workspaceId',p_workspace,'status',company_status,'checkedAt',now(),
                            'roles',total_by_role,'apps',apps);
end $$;
revoke all on function public.wow_platform_apps(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_apps(uuid,uuid,uuid,jsonb) to service_role;
create index if not exists wow_rooms_by_company_active on wow_collab.rooms(workspace_id) where active;

-- Keep existing module checks, device binding and permissions. Insert the gate into each
-- installed RPC rather than renaming functions or making a second network request.
do $migration$
declare shape record; original text; updated text;
begin
 for shape in select * from (values
   ('public.wow_chat_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'chat');$g$),
   ('public.wow_voice_service(text,jsonb)', $g$if p_action not in ('end','leave','decline') then perform wow_apps.require_access((p_data->>'userId')::uuid,'chat');end if;$g$),
   ('public.wow_chat_presence_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'chat');$g$),
   ('public.wow_gallery_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'showroom');$g$),
   ('public.wow_finance_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'accounting');$g$),
   ('public.wow_workflow_service(uuid,uuid,text,jsonb)', $g$perform wow_apps.require_access(p_user,'accounting');$g$),
   ('public.wow_operations_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'mark');$g$),
   ('public.wow_files_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'@files');$g$),
   ('public.wow_public_share_service(text,jsonb)', $g$if p_action like 'gallery.share.%' then perform wow_apps.require_access((p_data->>'userId')::uuid,'showroom');end if;$g$),
   ('public.wow_order_sms(text,jsonb)', $g$if p_action in ('preview','reserve') then perform wow_apps.require_access((p_data->>'userId')::uuid,'showroom');end if;$g$),
   ('public.wow_communications_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'@business');$g$),
   ('public.wow_statement_service(text,jsonb)', $g$perform wow_apps.require_access((p_data->>'userId')::uuid,'@business');$g$),
   ('public.wow_mark_invoice(text,jsonb)', $g$if p_action in ('send','status') then perform wow_apps.require_access((p_data->>'userId')::uuid,'@business');end if;$g$),
   -- Settling an already-issued AI lease only records usage. All evidence and
   -- cached-answer paths must recheck the relevant app(s), even on a retry.
   ('public.wow_assistant_service(text,jsonb)', $g$if p_action is distinct from 'settle' then
     perform wow_apps.require_access(uid,case when p_action='botStatus' or spec->>'mode' in ('bot','bot-transcribe','bot-variant') then 'chat'
       when spec->>'mode'='cad' then 'accounting' else 'mark' end);
     if spec->>'mode'='report' then perform wow_apps.require_access(uid,'accounting');end if;
   end if;$g$),
   ('public.wow_service(text,jsonb)', $g$if split_part(p_action,'.',1) in ('sync','media') then perform wow_apps.require_access((p_data->>'userId')::uuid,'@business');end if;$g$),
   ('private_voice.allowed()', $g$if not wow_apps.permitted((select auth.uid()),'chat') then return false;end if;$g$),
   ('wow_notify.payload(text,text,uuid,uuid)', $g$if (p_kind in ('chat','call','call.missed') and not wow_apps.permitted(p_recipient,'chat'))
      or (p_kind in ('order.created','order.updated','stock.updated') and not wow_apps.permitted(p_recipient,'showroom'))
      or (p_kind in ('workflow.task','workflow.notice') and not wow_apps.permitted(p_recipient,'accounting')) then return null;end if;$g$)
 ) as list(signature,guard)
 loop
   if to_regprocedure(shape.signature) is null then
     if shape.signature in ('public.wow_chat_presence_service(text,jsonb)','public.wow_workflow_service(uuid,uuid,text,jsonb)',
       'public.wow_operations_service(text,jsonb)','public.wow_files_service(text,jsonb)','public.wow_public_share_service(text,jsonb)','public.wow_order_sms(text,jsonb)',
       'public.wow_communications_service(text,jsonb)','public.wow_statement_service(text,jsonb)','public.wow_mark_invoice(text,jsonb)',
       'public.wow_assistant_service(text,jsonb)') then continue;end if;
     raise exception 'Required app service is missing: %',shape.signature;
   end if;
   original:=pg_get_functiondef(shape.signature::regprocedure);
   if position('/* wow_apps.guard */' in original)>0 then continue;end if;
   updated:=regexp_replace(original,E'\\nbegin\\M',E'\nbegin\n /* wow_apps.guard */ '||shape.guard||E'\n','i');
   if updated=original then raise exception 'Unrecognized function: %',shape.signature;end if;
   execute updated;
 end loop;
 -- Cross-module projections and background deliveries cannot rely on a
 -- previous Edge check. Patch exactly the installed rules, including v1 guards.
 for shape in select * from (values
   -- Already-approved public links have no employee role. @public is a
   -- server-only sentinel outside the allowed role list. Suspend reads only,
   -- preserving the same ID, publication state and original expiry.
   ('public.wow_public_share_service(text,jsonb)',
    $a$and s.published and w.status='active'$a$,
    $b$and s.published and w.status='active' and wow_apps.allowed(s.workspace_id,'@public','showroom')$b$),
   ('public.wow_order_sms(text,jsonb)',
    $a$if j.expires_at<=now() or j.status='failed'$a$,
    $b$if not wow_apps.allowed(j.workspace_id,'@public','showroom') or j.expires_at<=now() or j.status='failed'$b$),
   ('wow_notify.payload(text,text,uuid,uuid)',
    $a$if (p_kind in ('chat','call','call.missed')$a$,
    $b$if (p_kind='operations' and not wow_apps.permitted(p_recipient,'mark'))
      or (p_kind in ('chat','call','call.missed')$b$),
   ('public.wow_push_worker(text,jsonb)',
    $a$verified=event.details;$a$,
    $b$if wow_apps.permitted(sub.account_id,'@business') then verified=event.details;end if;$b$),
   ('wow_collab.eligible(public.wow_accounts)',
    $a$select a.status='active'$a$,
    $b$select wow_apps.permitted(a.id,'chat') and a.status='active'$b$),
   ('wow_collab.production_staff(public.wow_accounts,uuid)',
    $a$and wow_collab.eligible(a)$a$,
    $b$and wow_collab.eligible(a) and wow_apps.permitted(a.id,'accounting')$b$),
   ('public.wow_assistant_service(text,jsonb)',
    $a$'finance',wow_fin.can(ctx,'finance.view'),'chat',wow_fin.can(ctx,'chat.view')$a$,
    $b$'finance',wow_apps.permitted(uid,'accounting') and wow_fin.can(ctx,'finance.view'),
      'chat',wow_apps.permitted(uid,'chat') and wow_fin.can(ctx,'chat.view')$b$),
   ('wow_mail.can(jsonb,text)',
    $a$select coalesce(ctx->'account'->>'role'<>'customer'$a$,
    $b$select (cap<>'orders.view' or wow_apps.permitted((ctx#>>'{account,id}')::uuid,'showroom'))
      and coalesce(ctx->'account'->>'role'<>'customer'$b$),
   ('wow_mail.authorized(wow_mail.messages)',
    $a$if a.id is null or not exists$a$,
    $b$if a.id is null or not wow_apps.permitted(a.id,'@business') or not exists$b$),
   ('wow_mail.statement_access(jsonb)',
    $a$select wow_mail.can(ctx,'payments.export')$a$,
    $b$select wow_apps.permitted((ctx#>>'{account,id}')::uuid,'@business') and wow_mail.can(ctx,'payments.export')$b$),
   ('wow_mail.invoice_access(jsonb)',
    $a$select wow_mail.can(ctx,'invoices.export')$a$,
    $b$select wow_apps.permitted((ctx#>>'{account,id}')::uuid,'@business') and wow_mail.can(ctx,'invoices.export')$b$)
 ) as patches(signature,token,replacement)
 loop
   if to_regprocedure(shape.signature) is null then continue;end if;
   original:=replace(pg_get_functiondef(shape.signature::regprocedure),E'\r\n',E'\n');
   if position(shape.replacement in original)>0 then continue;end if;
   -- Upgrade older role-only projections in place. Leave public-link
   -- projections role-based as they have no authenticated account.
   updated:=case shape.signature
     when 'wow_collab.eligible(public.wow_accounts)' then
       replace(original,$a$wow_apps.allowed(a.workspace_id,a.role,'chat')$a$,$b$wow_apps.permitted(a.id,'chat')$b$)
     when 'wow_collab.production_staff(public.wow_accounts,uuid)' then
       replace(original,$a$wow_apps.allowed(wid,a.role,'accounting')$a$,$b$wow_apps.permitted(a.id,'accounting')$b$)
     when 'wow_mail.can(jsonb,text)' then
       replace(original,$a$wow_apps.allowed((ctx->>'workspaceId')::uuid,ctx#>>'{account,role}','showroom')$a$,
         $b$wow_apps.permitted((ctx#>>'{account,id}')::uuid,'showroom')$b$)
     else original end;
   if updated=original then updated:=replace(original,shape.token,shape.replacement);end if;
   if updated=original then raise exception 'Unrecognized app projection: %',shape.signature;end if;
   -- Mail helpers that used to be pure expressions now consult tenant state.
   if shape.signature like 'wow_mail.%' then updated:=replace(updated,' IMMUTABLE',' STABLE');end if;
   execute updated;
 end loop;
 original:=pg_get_functiondef('public.wow_identity(uuid,jsonb)'::regprocedure);
 original:=replace(original,$a$wow_apps.allowed(wid,p_context#>>'{account,role}',c.app_id)$a$,'wow_apps.permitted(p_user,c.app_id)');
 if position('''restrictedApps''' in original)=0 then
   updated:=replace(original,$old$'currentAccount',p_context->'account'$old$,
     $new$'restrictedApps',(select coalesce(jsonb_agg(c.app_id order by c.app_id),'[]'::jsonb) from wow_apps.catalog c
       where c.listed and not wow_apps.permitted(p_user,c.app_id)),
       'currentAccount',p_context->'account'$new$);
   if updated=original then raise exception 'Unrecognized identity function';end if;
   original:=updated;
 end if;
 -- Existing v1 deployments already include restrictedApps. Keep the legacy
 -- field and add a positive list so older snapshots cannot enable a new app.
 if position('''allowedApps''' in original)=0 then
   updated:=replace(original,$old$'currentAccount',p_context->'account'$old$,
     $new$'allowedApps',(select coalesce(jsonb_agg(c.app_id order by c.app_id),'[]'::jsonb) from wow_apps.catalog c
       where c.listed and wow_apps.permitted(p_user,c.app_id)),
       'currentAccount',p_context->'account'$new$);
   if updated=original then raise exception 'Unrecognized identity function';end if;
   original:=updated;
 end if;
 execute original;
end $migration$;
revoke all on all functions in schema wow_apps from public,anon,authenticated,service_role;
commit;
