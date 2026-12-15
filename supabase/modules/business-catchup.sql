-- The standalone apps have no provider binding. Read existing events without
-- claiming jobs, modifying the gallery handoff, or extending session leases.
begin;
create index if not exists wow_business_finance_page on public.wow_push_events(workspace_id,created_at,id)
 where recipient_id is null and record_store in ('invoices','payments','settings');
create index if not exists wow_business_workflow_page on public.wow_push_events(workspace_id,recipient_id,created_at,id)
 where record_store='workflow';
create index if not exists wow_business_gallery_page on public.wow_gallery_notification_outbox(workspace_id,recipient_id,created_at,id);

-- The push transport has independent delivery TTLs. Build private, read-only
-- history checks from the installed source guards so their permission, state,
-- version and fingerprint predicates stay intact. Fail closed on schema drift.
do $install$
declare
 source text;
 guard text;
begin
 select prosrc into strict source from pg_catalog.pg_proc
 where oid='public.wow_gallery_notice_payload(uuid,uuid)'::regprocedure;
 guard:=$filter$n.created_at>now()-interval '72 hours'$filter$;
 if strpos(source,guard)=0 then raise exception 'GALLERY_HISTORY_GUARD_CHANGED';end if;
 execute format($fn$create or replace function wow_notify.business_gallery_history(
   notice_id uuid,recipient uuid,session_start timestamptz)
   returns jsonb language sql stable strict security invoker set search_path='' as %L$fn$,
   replace(source,guard,'n.created_at between session_start and now()'));

 select prosrc into strict source from pg_catalog.pg_proc
 where oid='wow_workflow.push_payload(uuid,uuid,uuid)'::regprocedure;
 guard:=$filter$n.created_at>now()-interval '24 hours'$filter$;
 if strpos(source,guard)=0 then raise exception 'WORKFLOW_HISTORY_GUARD_CHANGED';end if;
 execute format($fn$create or replace function wow_notify.business_workflow_history(
   p_id uuid,p_workspace uuid,p_recipient uuid,session_start timestamptz)
   returns jsonb language sql stable strict security invoker set search_path='' as %L$fn$,
   replace(source,guard,'n.created_at between session_start and now()'));
end $install$;
revoke all on function wow_notify.business_gallery_history(uuid,uuid,timestamptz),
 wow_notify.business_workflow_history(uuid,uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

drop function if exists public.wow_business_catchup(text,text,text);
create or replace function public.wow_business_catchup(p_app text,p_after text,p_language text,p_session jsonb)
returns jsonb language plpgsql stable strict security definer set search_path='' as $$
declare
 claims jsonb:=p_session;
 history boolean:=coalesce(p_session->'history'='true'::jsonb,false);
 uid uuid;
 sid uuid;
 account record;
 evt record;
 cursor_at timestamptz:='-infinity';
 cursor_id uuid:='00000000-0000-0000-0000-000000000000';
 next_cursor text:=p_after;
 scanned integer:=0;
 has_more boolean:=false;
 verified jsonb;
 delivery_until timestamptz;
 items jsonb:='[]';
begin
 -- Only the server supplies the verified user and session. In particular,
 -- no identity or workspace can be supplied via the cursor or user metadata.
 if p_app not in ('accounting','showroom') or p_language not in ('ar','en','tr','fr','ru')
    or claims->>'role' is distinct from 'authenticated'
    or coalesce(claims->>'is_anonymous','false')<>'false'
    or coalesce(claims->>'exp','') !~ '^[0-9]{10}$'
    or coalesce(claims->>'sub','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    or coalesce(claims->>'session_id','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 then return null;end if;
 uid:=(claims->>'sub')::uuid;
 sid:=(claims->>'session_id')::uuid;
 if p_after<>'' then
   if p_after !~ '^[0-9]{16}:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return null;end if;
   cursor_at:=to_timestamp(left(p_after,10)::bigint)+right(left(p_after,16),6)::int*interval '1 microsecond';
   cursor_id:=right(p_after,36)::uuid;
 end if;

 select a.workspace_id,a.role,a.session_version,w.name,
   -- Employees renew their short interactive lease on the same verified
   -- provider session. Enforce the new lease below without losing its history.
   greatest(x.created_at,b.bound_at,
     case when not history then now()-interval '24 hours' end,
     case when not history or a.role='owner' or x.created_at is null then s.started_at end) as since,
   least(to_timestamp((claims->>'exp')::bigint),x.not_after,a.expires_at,plan.expires_at,
     case when a.role<>'owner' then least(s.started_at+interval '8 hours',s.last_active_at+interval '30 minutes') end) as until_at
 into account
 from auth.sessions x join auth.users u on u.id=x.user_id
 join public.wow_sessions s on s.session_id=x.id and s.account_id=x.user_id
 join public.wow_accounts a on a.id=s.account_id and a.session_version=s.session_version
 join public.wow_workspaces w on w.id=a.workspace_id
 left join wow_limits.subscriptions plan on plan.workspace_id=w.id
 left join public.wow_account_installations b on b.account_id=a.id
 left join wow_worker_access.devices d on d.session_id=s.session_id and d.account_id=a.id
 where x.id=sid and x.user_id=uid and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
   and not coalesce(u.is_anonymous,false) and s.closed_at is null and a.deleted_at is null
   and a.status='active' and w.status='active' and b.blocked is not true
   and (exists(select from public.wow_platform_owners where user_id=uid and active)
     or (b.account_id is not null and (a.role in ('owner','customer') or d.digest=b.digest
       or (exists(select from public.wow_paired_installations where account_id=uid and digest=d.digest)
           and not exists(select from wow_worker_access.policies where account_id=uid and mode='single')))))
   and not exists(select from public.wow_password_rotations where account_id=uid and outcome in ('pending','unconfirmed'))
   and wow_apps.permitted(uid,p_app) and wow_apps.role_usable(a,p_app)
   and public.wow_push_eligible(a.role,a.permissions)
   and exists(select from public.wow_push_control where singleton and enabled);
 if not found or account.until_at<=now() then return null;end if;

 -- Bound each source independently before merging. A gallery handoff can
 -- create a second event, so only its original recipient outbox is scanned.
 for evt in
   (select e.created_at,e.id,e.kind,e.action,e.details,null::text as source
    from public.wow_push_events e
    where account.role='owner' and e.workspace_id=account.workspace_id and e.recipient_id is null
      and e.record_store in ('invoices','payments','settings')
      and (e.record_store<>'settings' or (p_app='accounting' and e.record_id#>>'{}' like 'cashbox-entry/%'))
      and e.created_at between account.since and now() and (e.created_at,e.id)>(cursor_at,cursor_id)
    order by e.created_at,e.id limit 33)
   union all
   (select e.created_at,e.id,e.kind,e.action,null::jsonb,e.record_id->>'id'
    from public.wow_push_events e
    where p_app='accounting' and e.workspace_id=account.workspace_id and e.recipient_id=uid
      and e.record_store='workflow' and e.kind in ('workflow.task','workflow.notice')
      and e.created_at between account.since and now() and (e.created_at,e.id)>(cursor_at,cursor_id)
      and exists(select from public.wow_push_jobs j where j.event_id=e.id and j.status not in ('cancelled','dead'))
      and not exists(select from public.wow_push_jobs j where j.event_id=e.id and j.last_error='WORKFLOW_PUSH_DISABLED')
    order by e.created_at,e.id limit 33)
   union all
   (select n.created_at,n.id,n.kind,'created',null::jsonb,n.id::text
    from public.wow_gallery_notification_outbox n
    where p_app='showroom' and n.workspace_id=account.workspace_id and n.recipient_id=uid
      and n.created_at between account.since and now() and (n.created_at,n.id)>(cursor_at,cursor_id)
    order by n.created_at,n.id limit 33)
   order by created_at,id limit 33
 loop
   if scanned=32 then has_more:=true;exit;end if;
   scanned:=scanned+1;
   next_cursor:=(extract(epoch from evt.created_at)*1000000)::bigint::text||':'||evt.id::text;
   if evt.details is not null then
     verified:=evt.details;
   elsif not history then
     verified:=wow_notify.payload(evt.kind,evt.source,account.workspace_id,uid);
   elsif p_app='showroom' and evt.kind in ('order.created','order.updated','stock.updated') then
     verified:=wow_notify.business_gallery_history(evt.id,uid,account.since);
     if verified->>'workspaceId' is distinct from account.workspace_id::text
       or verified->>'kind' is distinct from evt.kind then continue;end if;
   elsif p_app='accounting' and evt.kind in ('workflow.task','workflow.notice')
     and evt.source ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
     verified:=wow_notify.business_workflow_history(evt.source::uuid,account.workspace_id,uid,account.since);
     if verified->>'kind' is distinct from evt.kind then continue;end if;
     verified:=verified-'kind';
   else continue;end if;
   if verified is null then continue;end if;
   delivery_until:=least(account.until_at,case when not history then evt.created_at+interval '24 hours' end);
   if delivery_until<=now() then continue;end if;
   items:=items||jsonb_build_array(jsonb_build_object(
     'event',jsonb_build_object('id',evt.id,'kind',evt.kind,'action',evt.action,'details',verified,'createdAt',evt.created_at),
     'recipient',jsonb_build_object('workspaceId',account.workspace_id,'userId',uid,'companyName',account.name,
       'deviceId','business-'||p_app,'sessionVersion',account.session_version,'language',p_language,'validUntil',delivery_until)));
 end loop;
 return jsonb_build_object('next',next_cursor,'more',has_more,'items',items);
end $$;
revoke all on function public.wow_business_catchup(text,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wow_business_catchup(text,text,text,jsonb) to service_role;
commit;
