begin;
create index if not exists wow_calls_workspace_caller_created on wow_voice.calls(workspace_id,caller_id,created_at);
create or replace function public.wow_platform_company_usage(p_user uuid,p_session uuid,p_workspace uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  w public.wow_workspaces;
  captured timestamptz:=now();
  period_start timestamptz:=date_trunc('month',captured at time zone 'UTC') at time zone 'UTC';
  report jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);
  if p_workspace is null or p_offset is null or p_offset not between 0 and 10000 then
    raise exception 'INVALID_REQUEST'; end if;
  select * into w from public.wow_workspaces where id=p_workspace;
  if not found then raise exception 'COMPANY_NOT_FOUND'; end if;
  insert into public.wow_platform_inspection_audit(actor_id,workspace_id,section) values(p_user,w.id,'usage');
  with accounts as (
    select a.id,a.name,a.role from public.wow_accounts a where a.workspace_id=w.id and a.deleted_at is null
    order by a.id limit 40 offset p_offset
  ), items as (
    select a.*,f.n as "ownedFileCount",f.bytes as "ownedFileBytes",
      (select count(*) from wow_voice.calls c where c.workspace_id=w.id and c.caller_id=a.id
       and c.created_at>=period_start and c.created_at<=captured) as "callsInitiatedThisMonth"
    from accounts a cross join lateral (
      select count(*) n,coalesce(sum(f.bytes),0) bytes from wow_collab.files f
      where f.workspace_id=w.id and f.owner_id=a.id and f.state<>'removed'
    ) f
  )
  select jsonb_build_object('section','usage','readOnly',true,'capturedAt',captured,'periodStart',period_start,
    'workspace',jsonb_build_object('id',w.id,'name',w.name,'status',w.status),'offset',p_offset,
    'total',(select count(*) from public.wow_accounts a where a.workspace_id=w.id and a.deleted_at is null),
    'items',(select coalesce(jsonb_agg(to_jsonb(i) order by i.id),'[]'::jsonb) from items i),
    'subscription',jsonb_build_object('hasSubscription',s.plan_id is not null,'planId',s.plan_id,
      'planName',p.name,'expiresAt',s.expires_at,'plan',wow_limits.plan_json(p)),
    'usage',jsonb_build_object('storageBytes',wow_limits.storage_used(w.id),'devices',wow_limits.devices_used(w.id),
      'audioSeconds',wow_limits.seconds_used(w.id,'audio',captured),'videoSeconds',wow_limits.seconds_used(w.id,'video',captured)))
    into report from (values(w.id)) v(id)
    left join wow_limits.subscriptions s on s.workspace_id=v.id left join wow_limits.plans p on p.id=s.plan_id;
  return report;
end $$;
revoke all on function public.wow_platform_company_usage(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_company_usage(uuid,uuid,uuid,integer) to service_role;
commit;
