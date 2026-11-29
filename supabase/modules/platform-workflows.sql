-- Explicit founder manufacturing authority, without a tenant account session.
begin;
create table if not exists wow_workflow.management_access(
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 wid uuid not null references public.wow_workspaces(id) on delete cascade,
 action text not null,at timestamptz not null default now()
);
create index if not exists workflow_management_access_scope on wow_workflow.management_access(wid,at desc);
alter table wow_workflow.management_access enable row level security;
revoke all on wow_workflow.management_access from public,anon,authenticated,service_role;

create or replace function public.wow_platform_workflow_service(
 p_user uuid,p_session uuid,p_workspace uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.wow_workspaces;ctx jsonb;result jsonb;off integer;items jsonb;mut boolean;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_workspace is null or p_action is null or p_data is null or jsonb_typeof(p_data)<>'object'
 or p_action not in('scope','status','context','definitions','draft','recipes','runs','run','materials','recalculate.input',
   'departments.save','definition.save','definition.publish','recipe.save','source.preview','run.start',
   'run.cancel','run.recalculate','run.advance','automation.save') then raise exception 'INVALID_REQUEST';end if;
 mut=p_action in('departments.save','definition.save','definition.publish','recipe.save','run.start',
   'run.cancel','run.recalculate','run.advance','automation.save');
 if mut then select * into w from public.wow_workspaces where id=p_workspace for update;
 else select * into w from public.wow_workspaces where id=p_workspace for share;end if;
 if w.id is null then raise exception 'NOT_FOUND';end if;
 if w.status<>'active' then raise exception 'ACCESS_DENIED';end if;
 -- Recheck after acquiring the target lock; a revoked founder cannot cross it.
 perform public.wow_platform_require(p_user,p_session);
 if p_action='context' then
   if exists(select 1 from jsonb_object_keys(p_data) k where k<>'offset') then raise exception 'INVALID_REQUEST';end if;
   off=coalesce((p_data->>'offset')::integer,0);
   if off<0 or off>10000 then raise exception 'INVALID_REQUEST';end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',q.record_id,'name',q.label)),'[]') into items from (
     select r.record_id,case when jsonb_typeof(r.payload->'name')='string' then left(r.payload->>'name',160) else '' end label
     from public.wow_records r where r.workspace_id=w.id and r.store='products' and r.deleted_at is null
       and wow_workflow.record_id_ok(r.record_id)
     order by r.record_id limit 200 offset off
   ) q;
   result=jsonb_build_object('workspaceId',w.id,'name',w.name,'products',items,'offset',off,
     'hasMore',exists(select 1 from public.wow_records r where r.workspace_id=w.id and r.store='products'
       and r.deleted_at is null and wow_workflow.record_id_ok(r.record_id) order by r.record_id offset off+200));
 else
   ctx=jsonb_build_object('workspaceId',w.id,'authority','founder',
     'account',jsonb_build_object('id',p_user,'role','founder','permissions','[]'::jsonb));
   result=wow_workflow.execute(p_user,ctx,p_action,p_data);
 end if;
 -- This receipt stores scope and action only, never commercial records or text.
 insert into wow_workflow.management_access(actor,wid,action) values(p_user,w.id,p_action);
 return result;
end $$;
revoke all on function public.wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
