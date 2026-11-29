-- Private tenant-scoped workflow data. Only the authenticated Edge service exposes projections.
begin;
create schema if not exists wow_workflow;
revoke all on schema wow_workflow from public,anon,authenticated;
create table if not exists wow_workflow.departments(
 wid uuid primary key references public.wow_workspaces on delete cascade, revision integer not null, items jsonb not null);
create table if not exists wow_workflow.definitions(
 wid uuid not null references public.wow_workspaces on delete cascade,id uuid not null,title text not null,
 revision integer not null,draft jsonb not null,published integer not null default 0,active_trigger text, primary key(wid,id));
create unique index if not exists workflow_one_invoice_start on wow_workflow.definitions(wid) where active_trigger='invoiceTicket';
create table if not exists wow_workflow.versions(
 wid uuid not null,id uuid not null,revision integer not null,title text not null,graph jsonb not null,
 primary key(wid,id,revision),foreign key(wid,id) references wow_workflow.definitions on delete cascade);
create table if not exists wow_workflow.recipes(
 wid uuid not null references public.wow_workspaces on delete cascade,product jsonb not null,variant text not null,
 revision integer not null,recipe jsonb not null,primary key(wid,product,variant,revision));
create table if not exists wow_workflow.runs(
 wid uuid not null,id uuid not null default gen_random_uuid(),definition uuid not null,version integer not null,
 source_kind text not null,source_id jsonb not null,source_revision bigint not null,input jsonb not null,
 state text not null default 'preparing' check(state in('preparing','active','needsReview','completed','cancelled')),
 revision integer not null default 1,path jsonb not null default '[]',current_index integer not null default -1,
 materials jsonb,review_code text,created_at timestamptz not null default now(),primary key(wid,id),unique(wid,source_kind,source_id),
 foreign key(wid,definition,version) references wow_workflow.versions);
create index if not exists workflow_pending on wow_workflow.runs(created_at,id) where state='preparing';
create index if not exists workflow_workspace_runs on wow_workflow.runs(wid,created_at desc,id);
create table if not exists wow_workflow.source_history(
 wid uuid not null,run_id uuid not null,source_revision bigint not null,input jsonb not null,materials jsonb,path jsonb not null,
 primary key(wid,run_id,source_revision),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create table if not exists wow_workflow.inbox(
 wid uuid not null,id uuid not null default gen_random_uuid(),run_id uuid not null,node text not null,
 recipient uuid not null references public.wow_accounts,kind text not null,label text not null,state text not null,
 fallback boolean not null default false,created_at timestamptz not null default now(),primary key(wid,id),
 unique(wid,run_id,node,recipient),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create index if not exists workflow_my_inbox on wow_workflow.inbox(wid,recipient,created_at desc,id);
create table if not exists wow_workflow.events(
 seq bigint generated always as identity primary key,wid uuid not null,run_id uuid not null,node text,kind text not null,
 actor uuid,at timestamptz not null default now(),foreign key(wid,run_id) references wow_workflow.runs on delete cascade);
create index if not exists workflow_run_events on wow_workflow.events(wid,run_id,seq);
create table if not exists wow_workflow.receipts(
 wid uuid not null references public.wow_workspaces on delete cascade,actor uuid not null,request_id uuid not null,
 fingerprint bytea not null,result jsonb not null,primary key(wid,actor,request_id));

create or replace function wow_workflow.eligible(w uuid)
returns setof public.wow_accounts language sql stable set search_path='' as $$
 select a.* from public.wow_accounts a join public.wow_workspaces ws on ws.id=a.workspace_id join auth.users u on u.id=a.id
 where a.workspace_id=w and a.role<>'customer' and a.status='active' and a.deleted_at is null and ws.status='active'
 and (a.expires_at is null or a.expires_at>now()) and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)
$$;
create or replace function wow_workflow.catalog(w uuid)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',btrim(m->>'id'),'label',case when jsonb_typeof(m->'name')='string' then left(btrim(m->>'name'),160) else '' end,'unit',case when jsonb_typeof(m->'unit')='string' and length(btrim(m->>'unit')) between 1 and 48 then btrim(m->>'unit') else '' end) order by ord),'[]')
 from public.wow_records rec cross join lateral jsonb_array_elements(case when jsonb_typeof(rec.payload#>'{materialLibrary,materials}')='array'
 then rec.payload#>'{materialLibrary,materials}' else '[]' end) with ordinality entry(m,ord)
 where rec.workspace_id=w and rec.store='settings' and rec.record_id='"main"' and rec.deleted_at is null
 and jsonb_typeof(m->'id') in ('string','number') and length(btrim(m->>'id')) between 1 and 128
$$;
-- Count supplementary characters twice to match JavaScript's UTF-16 ID
-- length. Record IDs are opaque, including leading/trailing whitespace.
create or replace function wow_workflow.record_id_ok(v jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case jsonb_typeof(v)
 when 'number' then (v#>>'{}')::numeric between -9007199254740991 and 9007199254740991
                     and (v#>>'{}')::numeric=trunc((v#>>'{}')::numeric)
 when 'string' then length(v#>>'{}') between 1 and 180 and
   length(v#>>'{}')+length(regexp_replace(v#>>'{}',U&'[^\+010000-\+10FFFF]','','g'))<=180
   and (v#>>'{}') !~ U&'[\0001-\001F]'
 else false end
$$;
create or replace function wow_workflow.ticket_lines(ticket jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('lineId',case when jsonb_typeof(line->'id')='string' and length(line->>'id') between 1 and 128 then line->>'id' end,
 'productId',case when wow_workflow.record_id_ok(line#>'{item,productId}') then line#>'{item,productId}' end,
 'variantKey','base','label',case when jsonb_typeof(line#>'{item,name}')='string' then left(line#>>'{item,name}',160) else '' end,
 'quantity',case when jsonb_typeof(line#>'{item,qty}') in('string','number') and (line#>>'{item,qty}')~'^[1-9][0-9]{0,15}$' then line#>>'{item,qty}' end,'unit','pc') order by ord),'[]')
 from jsonb_array_elements(case when jsonb_typeof(ticket->'lines')='array' then ticket->'lines' else '[]' end)
 with ordinality t(line,ord) where ord<=501
$$;
create or replace function wow_workflow.make_input(w uuid,kind text,source jsonb,rev bigint,lines jsonb,overrides jsonb,previous jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare pinned jsonb;cat jsonb;input jsonb;
begin
 select coalesce(jsonb_agg(latest.recipe),'[]') into pinned from
 (select distinct line->'productId' as pid,line->>'variantKey' as variant from jsonb_array_elements(lines) line) p
 cross join lateral (select chosen.recipe from (
 select old recipe,1 priority from jsonb_array_elements(previous->'recipes') old where old->'productId'=p.pid and old->>'variantKey'=p.variant
 union all (select r.recipe,2 from wow_workflow.recipes r where r.wid=w and r.product=p.pid and r.variant=p.variant order by r.revision desc limit 1)
 ) chosen order by chosen.priority limit 1) latest;
 select coalesce(jsonb_agg(c),'[]') into cat from jsonb_array_elements(wow_workflow.catalog(w)) c where c->>'id' in
 (select component->>'catalogId' from jsonb_array_elements(pinned || coalesce((select jsonb_agg(o->'recipe') from jsonb_array_elements(overrides) o),'[]'))
 recipe cross join lateral jsonb_array_elements(recipe->'components') component);
 input=jsonb_build_object('workspaceId',w,'sourceKind',kind,'sourceId',source,'sourceRevision',rev,'lines',lines,'recipes',pinned,'catalog',cat,'overrides',overrides);
 return input;
end $$;
create or replace function wow_workflow.capture(w uuid,def uuid,kind text,source jsonb,rev bigint,lines jsonb,overrides jsonb,actor uuid)
returns uuid language plpgsql set search_path='' as $$
declare v wow_workflow.versions; run_id uuid;input jsonb;
begin
 select history.* into v from wow_workflow.definitions d join wow_workflow.versions history on (history.wid,history.id,history.revision)=(d.wid,d.id,d.published)
 where d.wid=w and d.id=def and d.active_trigger=kind for share of d;
 if not found then raise exception 'CONFLICT';end if;
 input=wow_workflow.make_input(w,kind,source,rev,lines,overrides,'{}');
 insert into wow_workflow.runs(wid,definition,version,source_kind,source_id,source_revision,input,state)
 values(w,def,v.revision,kind,source,rev,case when octet_length(input::text)<=1500000 then input else '{}' end,
 case when jsonb_array_length(lines)>500 or octet_length(input::text)>1500000 then 'needsReview' else 'preparing' end)
 on conflict(wid,source_kind,source_id) do nothing returning id into run_id;
 if run_id is not null then insert into wow_workflow.events(wid,run_id,kind,actor) values(w,run_id,'captured',actor);
 else select r.id into run_id from wow_workflow.runs r where r.wid=w and r.source_kind=kind and r.source_id=source and r.definition=def;
 if run_id is null then raise exception 'CONFLICT';end if;end if;
 return run_id;
end $$;
create or replace function wow_workflow.cancel(w uuid,rid uuid,who uuid)
returns void language plpgsql set search_path='' as $$
begin
 update wow_workflow.runs set state='cancelled',revision=revision+1 where wid=w and id=rid and state in('preparing','active','needsReview');
 if found then
 update wow_workflow.inbox set state='cancelled' where wid=w and run_id=rid and state='open';
 insert into wow_workflow.events(wid,run_id,kind,actor) values(w,rid,'cancelled',who);end if;
end $$;
create or replace function wow_workflow.observe_invoice() returns trigger language plpgsql security definer set search_path='' as $$
declare def uuid; ticket jsonb=new.payload->'manufacturingTicket'; rid uuid;
begin
 if current_setting('wow.workflow_sync_origin',true) is distinct from 'live' then return null;end if;
 if new.deleted_at is not null then
 select id into rid from wow_workflow.runs where wid=new.workspace_id and source_kind='invoiceTicket' and source_id=new.record_id;
 if found then perform wow_workflow.cancel(new.workspace_id,rid,new.updated_by);end if;return null;end if;
 if ticket->'version' is distinct from '1'::jsonb or jsonb_typeof(ticket->'id') is distinct from 'string'
 or ticket->'invoiceId' is distinct from new.record_id or jsonb_typeof(ticket->'lines') is distinct from 'array' then return null;end if;
 if jsonb_array_length(ticket->'lines')=0 or (tg_op='UPDATE' and old.payload#>'{manufacturingTicket,id}'=ticket->'id') then return null;end if;
 select id into def from wow_workflow.definitions where wid=new.workspace_id and active_trigger='invoiceTicket';
 if not found then return null;end if;
 if not exists(select 1 from wow_workflow.eligible(new.workspace_id) a where a.id=new.updated_by and (a.role='owner' or 'manufacturing.edit'=any(a.permissions))) then return null;end if;
 if exists(select 1 from wow_workflow.runs where wid=new.workspace_id and source_kind='invoiceTicket' and source_id=new.record_id) then return null;end if;
 perform wow_workflow.capture(new.workspace_id,def,'invoiceTicket',new.record_id,new.revision,wow_workflow.ticket_lines(ticket),'[]',new.updated_by);
 return null;
end $$;
-- Tag only the canonical, permission-checked sync.commit transaction. Bootstrap,
-- restore, direct maintenance writes and historical records never create production runs.
do $patch$
declare body text=pg_get_functiondef('public.wow_service(text,jsonb)'::regprocedure);
 marker text=$before$  if p_action='sync.commit' then
    if jsonb_array_length(p_data->'operations')$before$;
 replacement text=$after$  if p_action='sync.commit' then
    perform set_config('wow.workflow_sync_origin',coalesce(p_data->>'origin','live'),true);
    if jsonb_array_length(p_data->'operations')$after$;
begin
 if strpos(body,replacement)=0 then
   if strpos(body,marker)=0 then raise exception 'WORKFLOW_SYNC_HOOK_NOT_FOUND';end if;
   execute replace(body,marker,replacement);
 end if;
end $patch$;
drop trigger if exists wow_workflow_invoice on public.wow_records;
create trigger wow_workflow_invoice after insert or update on public.wow_records for each row when(new.store='invoices') execute function wow_workflow.observe_invoice();
create or replace function wow_workflow.observe_gallery_change() returns trigger language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs; actual jsonb; captured jsonb;
begin
 select * into r from wow_workflow.runs where wid=new.workspace_id and source_kind='galleryAcceptance' and source_id=to_jsonb(new.id) for update;
 if not found or r.state not in('preparing','active','needsReview') then return null;end if;
 if new.status='cancelled' then perform wow_workflow.cancel(r.wid,r.id,null);return null;end if;
 select coalesce(jsonb_agg(jsonb_build_array(product_id,quantity::text) order by product_id),'[]') into actual
 from public.wow_gallery_lines where order_id=new.id and quantity>0;
 select coalesce(jsonb_agg(jsonb_build_array(l->'productId',l->>'quantity') order by l->'productId'),'[]') into captured from jsonb_array_elements(r.input->'lines') l;
 if actual<>captured and r.review_code is distinct from 'SOURCE_CHANGED' then
 update wow_workflow.runs set state='needsReview',review_code='SOURCE_CHANGED',revision=revision+1 where wid=r.wid and id=r.id;
 update wow_workflow.inbox set state='cancelled' where wid=r.wid and run_id=r.id and state='open';
 insert into wow_workflow.events(wid,run_id,kind) values(r.wid,r.id,'sourceChanged');
 end if;return null;
end $$;
drop trigger if exists wow_workflow_gallery_change on public.wow_gallery_orders;
create trigger wow_workflow_gallery_change after update of status,version on public.wow_gallery_orders for each row
 execute function wow_workflow.observe_gallery_change();

-- Present-stage authorization is independent of the person who started the run.
create or replace function wow_workflow.recipients(w uuid,selectors jsonb,node_type text)
returns table(id uuid) language sql stable set search_path='' as $$
 select distinct a.id from wow_workflow.eligible(w) a where (a.role='owner' or
 (a.permissions @> array['tasks.view'] and (node_type='notify' or a.permissions @> array['tasks.edit'])
 and (node_type<>'materialReview' or a.permissions && array['materials.view','manufacturing.view']))) and exists(
 select 1 from jsonb_array_elements(selectors) s where (s->>'kind'='owner' and a.role='owner')
 or (s->>'kind'='account' and s->>'id'=a.id::text)
 or (s->>'kind'='department' and exists(select from wow_workflow.departments d cross join lateral jsonb_array_elements(d.items) dept
 where d.wid=w and dept->>'id'=s->>'id' and dept->'accountIds' ? a.id::text)))
$$;
create or replace function wow_workflow.advance(w uuid,rid uuid,who uuid) returns void language plpgsql set search_path='' as $$
declare r wow_workflow.runs; step jsonb; pos integer; n integer;
begin
 select * into strict r from wow_workflow.runs where wid=w and id=rid for update;
 pos=r.current_index;
 loop
 pos=pos+1;step=r.path->pos;
 if step is null then raise exception 'INVALID_WORKFLOW';end if;
 if (step->>'type' in('task','materialReview') and exists(select from wow_workflow.events e where e.wid=w and e.run_id=rid and e.node=step->>'id' and e.kind='completed'))
 or (step->>'type'='notify' and exists(select from wow_workflow.inbox i where i.wid=w and i.run_id=rid and i.node=step->>'id' and i.state='notice'))
 then continue;end if;
 insert into wow_workflow.events(wid,run_id,node,kind,actor) values(w,rid,step->>'id','entered',who);
 if step->>'type' in ('task','materialReview','notify') then
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state)
 select w,rid,step->>'id',a.id,step->>'type',step->>'label',case when step->>'type'='notify' then 'notice' else 'open' end
 from wow_workflow.recipients(w,step->'recipients',step->>'type') a
 on conflict(wid,run_id,node,recipient) do update set state=excluded.state,fallback=false where wow_workflow.inbox.state='cancelled';
 get diagnostics n=row_count;
 if n=0 then
 -- A disabled assignee cannot receive private work. Escalate visibly to currently active company owners.
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state,fallback)
 select w,rid,step->>'id',a.id,step->>'type',step->>'label',case when step->>'type'='notify' then 'notice' else 'open' end,true
 from wow_workflow.eligible(w) a where a.role='owner'
 on conflict(wid,run_id,node,recipient) do update set state=excluded.state,fallback=true where wow_workflow.inbox.state='cancelled';
 get diagnostics n=row_count;
 insert into wow_workflow.events(wid,run_id,node,kind) values(w,rid,step->>'id','assignmentFallback');
 end if;
 if n=0 or step->>'type'<>'notify' then
 update wow_workflow.runs set state=case when n=0 then 'needsReview' else 'active' end,current_index=pos,revision=revision+1 where wid=w and id=rid;return;end if;
 elsif step->>'type'='finish' then
 update wow_workflow.runs set state='completed',current_index=pos,revision=revision+1 where wid=w and id=rid;return;
 end if;end loop;
end $$;

-- Worker RPCs are not registered as browser actions. Inputs are price-free and immutable.
create or replace function public.wow_workflow_jobs(p_workspace uuid,p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item),'[]') from (select jsonb_build_object('id',r.id,'workspaceId',r.wid,'revision',r.revision,'input',r.input,'graph',v.graph) item
 from wow_workflow.runs r join wow_workflow.versions v on (v.wid,v.id,v.revision)=(r.wid,r.definition,r.version)
 join public.wow_workspaces ws on ws.id=r.wid and ws.status='active' where r.state='preparing' and (p_workspace is null or r.wid=p_workspace)
 and (p_id is null or r.id=p_id) order by r.created_at,r.id limit 4) page
$$;
create or replace function public.wow_workflow_ready(p_workspace uuid,p_id uuid,p_revision integer,p_materials jsonb,p_path jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r wow_workflow.runs;
begin
 perform 1 from public.wow_workspaces where id=p_workspace and status='active' for share;
 if not found then return '{}';end if;
 select * into r from wow_workflow.runs where wid=p_workspace and id=p_id for update;
 if not found or r.state<>'preparing' or r.revision is distinct from p_revision then return '{}';end if;
 if p_path is null or jsonb_typeof(p_path)<>'array' or jsonb_array_length(p_path) not between 2 and 64 or p_materials is null then
 update wow_workflow.runs set state='needsReview',review_code='SNAPSHOT_NEEDS_REVIEW',revision=revision+1 where wid=r.wid and id=r.id;
 insert into wow_workflow.events(wid,run_id,kind) values(r.wid,r.id,'snapshotNeedsReview');
 else
 update wow_workflow.runs set materials=p_materials,path=p_path where wid=r.wid and id=r.id;
 perform wow_workflow.advance(r.wid,r.id,null);end if;return '{}';
end $$;
create or replace function wow_workflow.summary(r wow_workflow.runs,title text) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'definitionId',r.definition,'definitionRevision',r.version,'title',title,'sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision,
 'state',r.state,'reviewCode',r.review_code,'revision',r.revision,'currentNode',case when r.current_index>=0 then (r.path->r.current_index)-'recipients' end,'createdAt',r.created_at)
$$;
-- A damaged snapshot must not introduce a different workspace/source into
-- otherwise valid tenant totals. The run row owns the authoritative identity.
create or replace function wow_workflow.current_materials(r wow_workflow.runs)
returns jsonb language sql immutable set search_path='' as $$
 select case when r.review_code is distinct from 'SOURCE_CHANGED' and r.materials @>
 jsonb_build_object('workspaceId',r.wid,'sourceKind',r.source_kind,'sourceId',r.source_id,'sourceRevision',r.source_revision)
 then r.materials end
$$;
create or replace function wow_workflow.source(w uuid,kind text,source jsonb) returns jsonb language plpgsql set search_path='' as $$
declare t jsonb;rev bigint; lines jsonb;
begin
 if kind='invoiceTicket' then
 select payload->'manufacturingTicket',revision into t,rev from public.wow_records
 where workspace_id=w and store='invoices' and record_id=source and deleted_at is null for share;
 if not found or t->'version' is distinct from '1'::jsonb or t->'invoiceId' is distinct from source or jsonb_typeof(t->'lines') is distinct from 'array' then raise exception 'NOT_FOUND';end if;
 lines=wow_workflow.ticket_lines(t);
 elsif kind='galleryAcceptance' then
 select version into rev from public.wow_gallery_orders where workspace_id=w and id=(source#>>'{}')::uuid and archived_at is null
 and (status='manufacturing' or (status in('ready','delivered') and exists(select from wow_workflow.runs r where r.wid=w
 and r.source_kind='galleryAcceptance' and r.source_id=source and r.review_code='SOURCE_CHANGED'))) for share;
 if not found then raise exception 'NOT_FOUND';end if;
 select coalesce(jsonb_agg(jsonb_build_object('lineId','product-'||encode(sha256(convert_to(product_id::text,'UTF8')),'hex'),'productId',product_id,
 'variantKey','base','label',left(name,160),'quantity',quantity::text,'unit','pc') order by position,product_id),'[]') into lines
 from public.wow_gallery_lines where order_id=(source#>>'{}')::uuid and quantity>0;
 else raise exception 'INVALID_REQUEST';end if;
 if jsonb_array_length(lines) not between 1 and 500 then raise exception 'INVALID_REQUEST';end if;
 return jsonb_build_object('sourceKind',kind,'sourceId',source,'sourceRevision',rev,'lines',lines);
end $$;
-- Wake the existing token-authenticated Edge worker even when storage maintenance
-- is disabled and no browser or push subscriber is connected. Schedule only
-- while pending work exists; service credentials and destination stay in Vault.
create table if not exists wow_workflow.worker_clock(singleton boolean primary key check(singleton),last_wake timestamptz);
insert into wow_workflow.worker_clock values(true,null) on conflict do nothing;
create or replace function wow_workflow.wake() returns bigint language plpgsql security definer set search_path='' as $$
declare worker record;request_id bigint;
begin
 if not exists(select from wow_workflow.runs r join public.wow_workspaces ws on ws.id=r.wid and ws.status='active' where r.state='preparing') then return null;end if;
 select * into worker from wow_ops.storage_worker();
 if worker.endpoint is null then return null;end if;
 update wow_workflow.worker_clock set last_wake=clock_timestamp() where singleton and (last_wake is null or last_wake<clock_timestamp()-interval '45 seconds');
 if not found then return null;end if;
 select net.http_post(url:=worker.endpoint,headers:=jsonb_build_object('Content-Type','application/json','X-Wow-Worker-Token',worker.worker_token),
   body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;return request_id;
end $$;
select cron.schedule('wow-workflow-reconcile','* * * * *','select wow_workflow.wake();');
create or replace function public.wow_workflow_service(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 ctx jsonb;w uuid;a jsonb;perm jsonb;owner boolean;can_start boolean;can_material boolean;can_tasks boolean;can_see boolean;
 mut boolean;req uuid;fp bytea;prior wow_workflow.receipts;result jsonb;key_id uuid;expected integer;off integer;
 d wow_workflow.definitions; v wow_workflow.versions; r wow_workflow.runs; task wow_workflow.inbox; dept wow_workflow.departments;
 rec jsonb;cat jsonb;payload jsonb;items jsonb;kind text;source jsonb;rid uuid;current_rev integer;lines jsonb;entry jsonb;
begin
 mut=p_action in('departments.save','definition.save','definition.publish','recipe.save','run.start','task.complete','run.cancel');
 ctx=public.wow_actor(p_user,p_session,null,false,mut);
 w=(ctx->>'workspaceId')::uuid;a=ctx->'account';perm=a->'permissions';owner=a->>'role'='owner';
 can_start=owner or (perm ? 'manufacturing.view' and perm ? 'manufacturing.edit');can_see=owner or perm ? 'manufacturing.view';
 can_material=owner or perm ? 'materials.view' or perm ? 'manufacturing.view';can_tasks=owner or (perm ? 'tasks.view' and perm ? 'tasks.edit');
 if a->>'role'='customer' or not(owner or can_see or perm ? 'tasks.view' or perm ? 'materials.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action in('departments.save','definition.save','definition.publish','recipe.save','draft') and not owner then raise exception 'ACCESS_DENIED';end if;
 if p_action in('definitions','source.preview','run.start','run.cancel') and not can_start then raise exception 'ACCESS_DENIED';end if;
 if p_action in('run','runs') and not can_see then raise exception 'ACCESS_DENIED';end if;
 if p_action in('recipes','materials') and not can_material then raise exception 'ACCESS_DENIED';end if;
 if p_action='task.complete' and not can_tasks then raise exception 'ACCESS_DENIED';end if;
 if p_action='inbox' and not(owner or perm ? 'tasks.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action in('source.preview','run.start') and p_data->>'sourceKind'='galleryAcceptance' and not(owner or perm ? 'orders.view') then raise exception 'ACCESS_DENIED';end if;
 if p_action='status' then
 select * into dept from wow_workflow.departments where wid=w;
 return jsonb_build_object('workspaceId',w,'canDesign',owner,'canViewRuns',can_see,'canViewInbox',(owner or perm ? 'tasks.view'),'backgroundConfigured',exists(select from wow_ops.storage_worker()) and exists(select from cron.job where jobname='wow-workflow-reconcile' and active and command='select wow_workflow.wake();' and schedule='* * * * *'),'canStart',can_start,'canViewMaterials',can_material,'canEditTasks',can_tasks,
 'channels',jsonb_build_object('inApp',true,'push',false,'email',false,'whatsapp',false,'phone',false),'departmentRevision',coalesce(dept.revision,0),
 'departments',case when owner then coalesce(dept.items,'[]') else '[]' end,
 'accounts',case when owner then (select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'name',x.name,'role',x.role) order by x.name,x.id),'[]') from wow_workflow.eligible(w) x) else '[]' end);
 end if;
 if mut then
 req=(p_data->>'requestId')::uuid;if req is null then raise exception 'INVALID_REQUEST';end if;
 fp=sha256(convert_to(jsonb_build_array(p_action,p_data-'verifiedGraph')::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(w::text||p_user::text||req::text,0));
 select * into prior from wow_workflow.receipts where wid=w and actor=p_user and request_id=req;
 if found then if fp<>prior.fingerprint then raise exception 'IDEMPOTENCY_MISMATCH';end if;return prior.result;end if;
 end if;
 key_id=(p_data->>'id')::uuid;expected=(p_data->>'expectedRevision')::integer;off=coalesce((p_data->>'offset')::integer,0);
 if p_action='departments.save' then
 perform pg_advisory_xact_lock(hashtextextended('workflow-defs:'||w,0));
 select * into dept from wow_workflow.departments where wid=w for update;
 if coalesce(dept.revision,0)<>expected then raise exception 'CONFLICT';end if;
 if exists(select from jsonb_array_elements(p_data->'departments') dp cross join lateral jsonb_array_elements_text(dp->'accountIds') aid
 where not exists(select from wow_workflow.eligible(w) x where x.id::text=aid)) then raise exception 'INVALID_REQUEST';end if;
 insert into wow_workflow.departments values(w,expected+1,p_data->'departments') on conflict(wid) do update set revision=excluded.revision,items=excluded.items;
 result=jsonb_build_object('revision',expected+1);
 elsif p_action='definitions' then
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',case when owner then x.title else live.title end,'revision',case when owner then x.revision else x.published end,
 'publishedRevision',x.published,'publishedTitle',live.title,'publishedTrigger',live.graph->>'trigger',
 'graph',case when owner then x.draft else jsonb_build_object('trigger',x.active_trigger) end) order by x.id),'[]') into items
 from wow_workflow.definitions x left join wow_workflow.versions live on (live.wid,live.id,live.revision)=(w,x.id,x.published)
 where x.wid=w and (owner or x.published>0);return jsonb_build_object('items',items);
 elsif p_action in('draft','definition.save','definition.publish') then
 perform pg_advisory_xact_lock(hashtextextended('workflow-defs:'||w,0));
 select * into d from wow_workflow.definitions where wid=w and id=key_id for update;
 if p_action='draft' then if not found then raise exception 'NOT_FOUND';end if;return jsonb_build_object('graph',d.draft,'revision',d.revision);end if;
 if coalesce(d.revision,0)<>expected then raise exception 'CONFLICT';end if;
 if p_action='definition.save' then
 if d.id is null and (select count(*) from wow_workflow.definitions where wid=w)>=100 then raise exception 'PAYLOAD_TOO_LARGE';end if;
 insert into wow_workflow.definitions(wid,id,title,revision,draft) values(w,key_id,p_data->>'title',expected+1,p_data->'graph')
 on conflict(wid,id) do update set title=excluded.title,revision=excluded.revision,draft=excluded.draft returning * into d;
 else
 if d.id is null then raise exception 'NOT_FOUND';end if;
 if p_data->'verifiedGraph' is distinct from d.draft then raise exception 'CONFLICT';end if;
 if exists(select from jsonb_array_elements(d.draft->'nodes') node cross join lateral jsonb_array_elements(node->'recipients') sel
 where not exists(select from wow_workflow.recipients(w,jsonb_build_array(sel),node->>'type'))) then raise exception 'INVALID_RECIPIENTS';end if;
 if d.draft->>'trigger'='invoiceTicket' and exists(select from wow_workflow.definitions x where x.wid=w and x.id<>d.id and x.active_trigger='invoiceTicket') then raise exception 'CONFLICT';end if;
 insert into wow_workflow.versions values(w,d.id,d.revision,d.title,d.draft) on conflict do nothing;
 update wow_workflow.definitions set published=revision,active_trigger=d.draft->>'trigger' where wid=w and id=d.id returning * into d;
 end if;result=jsonb_build_object('id',d.id,'revision',d.revision,'publishedRevision',d.published);
 elsif p_action='recipes' then
 select coalesce(jsonb_agg(s.recipe),'[]') into items from(select distinct on(product,variant) recipe from wow_workflow.recipes where wid=w order by product,variant,revision desc) s;
 return jsonb_build_object('catalog',wow_workflow.catalog(w),'items',items);
 elsif p_action='recipe.save' then
 rec=p_data->'recipe';cat=wow_workflow.catalog(w);
 if not exists(select from public.wow_records x where x.workspace_id=w and x.store='products' and x.record_id=rec->'productId' and x.deleted_at is null) then raise exception 'NOT_FOUND';end if;
 if exists(select from jsonb_array_elements(rec->'components') c where ((select count(*) from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId')<>1 or not exists(select from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId' and m->>'unit'=c->>'unit'))) then raise exception 'INVALID_MATERIAL';end if;
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(w,rec->'productId',rec->'variantKey')::text,0));
 select coalesce(max(revision),0) into current_rev from wow_workflow.recipes where wid=w and product=rec->'productId' and variant=rec->>'variantKey';
 if current_rev<>expected then raise exception 'CONFLICT';end if;
 rec=rec||jsonb_build_object('workspaceId',w,'revision',expected+1);
 insert into wow_workflow.recipes values(w,rec->'productId',rec->>'variantKey',expected+1,rec);
 result=jsonb_build_object('revision',expected+1);
 elsif p_action in('source.preview','run.start') then
 kind=p_data->>'sourceKind';source=p_data->'sourceId';key_id=(p_data->>'definitionId')::uuid;
 if not exists(select from wow_workflow.definitions where wid=w and id=key_id and active_trigger=kind)
 and not exists(select from wow_workflow.runs prior_run join wow_workflow.versions pinned
   on (pinned.wid,pinned.id,pinned.revision)=(prior_run.wid,prior_run.definition,prior_run.version)
   where kind='galleryAcceptance' and prior_run.wid=w and prior_run.definition=key_id and prior_run.source_kind=kind
     and prior_run.source_id=source and pinned.graph->>'trigger'=kind) then raise exception 'NOT_FOUND';end if;
 if kind='manual' then lines=p_data->'lines';
 else payload=wow_workflow.source(w,kind,source);lines=payload->'lines';
 if p_action='source.preview' then return payload;end if;
 if (p_data->>'sourceRevision')::bigint<>(payload->>'sourceRevision')::bigint then raise exception 'CONFLICT';end if;end if;
 if kind='manual' and exists(select from jsonb_array_elements(lines) l where not exists(select from public.wow_records x where x.workspace_id=w
 and x.store='products' and x.record_id=l->'productId' and x.deleted_at is null)) then raise exception 'INVALID_PRODUCT';end if;
 if jsonb_array_length(coalesce(p_data->'overrides','[]'::jsonb))>0 then
 cat=wow_workflow.catalog(w);
 if exists(select from jsonb_array_elements(p_data->'overrides') o where not exists(select from jsonb_array_elements(lines) l where l->>'lineId'=o->>'lineId'
 and l->'productId'=o#>'{recipe,productId}' and l->>'variantKey'=o#>>'{recipe,variantKey}') or exists(select from jsonb_array_elements(o#>'{recipe,components}') c
 where ((select count(*) from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId')<>1 or not exists(select from jsonb_array_elements(cat) m where m->>'id'=c->>'catalogId' and m->>'unit'=c->>'unit')))) then raise exception 'INVALID_MATERIAL';end if;end if;
 select * into r from wow_workflow.runs where wid=w and source_kind=kind and source_id=source;
 if found and r.definition=key_id and kind='galleryAcceptance' and r.state='needsReview' and r.review_code='SOURCE_CHANGED'
 and (p_data->>'sourceRevision')::bigint>r.source_revision then
 insert into wow_workflow.source_history values(w,r.id,r.source_revision,r.input,r.materials,r.path);
 -- Amendment edits replace only their own line. An omitted field retains prior
 -- matching overrides; an explicit empty list deliberately clears them all.
 if p_data->'overrides'='[]'::jsonb then items='[]';
 else
 select coalesce(jsonb_agg(o order by pos),'[]') into items from jsonb_array_elements(r.input->'overrides') with ordinality old(o,pos)
 where exists(select from jsonb_array_elements(lines) l where l->>'lineId'=o->>'lineId'
   and l->'productId'=o#>'{recipe,productId}' and l->>'variantKey'=o#>>'{recipe,variantKey}')
 and not exists(select from jsonb_array_elements(coalesce(p_data->'overrides','[]')) edited where edited->>'lineId'=o->>'lineId');
 items=items||coalesce(p_data->'overrides','[]');
 end if;
 payload=wow_workflow.make_input(w,kind,source,(p_data->>'sourceRevision')::bigint,lines,items,r.input);
 if octet_length(payload::text)>1500000 then raise exception 'PAYLOAD_TOO_LARGE';end if;
 update wow_workflow.runs set input=payload,state='preparing',review_code=null,source_revision=(p_data->>'sourceRevision')::bigint,materials=null,
 path='[]',current_index=-1,revision=revision+1 where wid=w and id=r.id;
 insert into wow_workflow.events(wid,run_id,kind,actor) values(w,r.id,'sourceAmended',p_user);rid=r.id;
 elsif found then
 if r.definition<>key_id or r.source_revision<>(p_data->>'sourceRevision')::bigint or coalesce(r.input->'overrides','[]')<>coalesce(p_data->'overrides','[]')
 or (kind='manual' and r.input->'lines'<>lines) then raise exception 'CONFLICT';end if;rid=r.id;
 else rid=wow_workflow.capture(w,key_id,kind,source,(p_data->>'sourceRevision')::bigint,lines,coalesce(p_data->'overrides','[]'),p_user);end if;
 result=jsonb_build_object('runId',rid);
 elsif p_action in('runs','inbox') then
 if p_action='runs' then
 select coalesce(jsonb_agg(item),'[]') into items from (select wow_workflow.summary(x,ver.title) item from wow_workflow.runs x join wow_workflow.versions ver
 on (ver.wid,ver.id,ver.revision)=(x.wid,x.definition,x.version) where x.wid=w order by x.created_at desc,x.id limit 41 offset off) page;
 else
 perform wow_workflow.refresh_inbox(w,p_user);
 select coalesce(jsonb_agg(item),'[]') into items from (select jsonb_build_object('id',i.id,'runId',x.id,'title',ver.title,'nodeId',i.node,'label',i.label,
 'type',i.kind,'state',i.state,'revision',x.revision,'createdAt',i.created_at,'fallback',i.fallback) item
 from wow_workflow.inbox i join wow_workflow.runs x on (x.wid,x.id)=(i.wid,i.run_id) join wow_workflow.versions ver
 on (ver.wid,ver.id,ver.revision)=(x.wid,x.definition,x.version)
 cross join lateral (select n from jsonb_array_elements(x.path) n where n->>'id'=i.node) step
 where i.wid=w and i.recipient=p_user and (i.kind<>'materialReview' or can_material)
 and ((i.fallback and owner and not exists(select from wow_workflow.recipients(w,step.n->'recipients',i.kind))) or exists(select from wow_workflow.recipients(w,step.n->'recipients',i.kind) eligible where eligible.id=p_user))
 and (i.state<>'open' or (x.state='active' and x.path->x.current_index->>'id'=i.node))
 order by (i.state='open') desc,i.created_at desc,i.id limit 41 offset off) page;
 end if;return jsonb_build_object('items',items-40,'hasMore',jsonb_array_length(items)>40);
 elsif p_action in('run','run.cancel') then
 select * into r from wow_workflow.runs where wid=w and id=key_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if p_action='run.cancel' then
 if r.revision<>expected or r.state not in('preparing','active','needsReview') then raise exception 'CONFLICT';end if;
 perform wow_workflow.cancel(w,r.id,p_user);result=jsonb_build_object('runId',r.id);
 else
 select * into v from wow_workflow.versions where (wid,id,revision)=(w,r.definition,r.version);
 return jsonb_build_object('run',wow_workflow.summary(r,v.title)||jsonb_build_object('path',(select coalesce(jsonb_agg(n-'recipients' order by pos),'[]') from jsonb_array_elements(r.path) with ordinality f(n,pos)),
 'currentIndex',r.current_index,'history',(select coalesce(jsonb_agg(jsonb_build_object('nodeId',e.node,'kind',e.kind,'at',e.at)||case when owner then jsonb_build_object('actorId',e.actor) else '{}' end order by e.seq),'[]') from wow_workflow.events e where e.wid=w and e.run_id=r.id)),
 'materials',wow_workflow.current_materials(r));
 end if;
 elsif p_action='task.complete' then
 select * into task from wow_workflow.inbox where wid=w and id=key_id and recipient=p_user;
 if not found then raise exception 'NOT_FOUND';end if;
 select * into r from wow_workflow.runs where wid=w and id=task.run_id for update;
 if task.state<>'open' or r.state<>'active' or r.revision<>expected or task.node is distinct from (r.path->r.current_index->>'id') then raise exception 'CONFLICT';end if;
 if not((task.fallback and owner and not exists(select from wow_workflow.recipients(w,r.path->r.current_index->'recipients',task.kind))) or exists(select from wow_workflow.recipients(w,r.path->r.current_index->'recipients',task.kind) x where x.id=p_user)) then raise exception 'ACCESS_DENIED';end if;
 update wow_workflow.inbox set state='done' where wid=w and run_id=r.id and node=task.node and state='open';
 insert into wow_workflow.events(wid,run_id,node,kind,actor) values(w,r.id,task.node,'completed',p_user);
 perform wow_workflow.advance(w,r.id,p_user);result=jsonb_build_object('runId',r.id);
 elsif p_action='materials' then
 with page as materialized (
 select coalesce(wow_workflow.current_materials(x)-'lines',jsonb_build_object('workspaceId',w,'sourceKind',x.source_kind,'sourceId',x.source_id,'sourceRevision',x.source_revision,
 'requirements','[]'::jsonb,'unresolved',jsonb_build_array(jsonb_build_object('code',case when x.state='preparing' then 'WORKFLOW_PREPARING' when x.materials is not null and x.review_code is null then 'INVALID_SNAPSHOT' else coalesce(x.review_code,'SNAPSHOT_NEEDS_REVIEW') end)))) item
 from wow_workflow.runs x where x.wid=w and (case when p_data ? 'runIds' then p_data->'runIds' ? x.id::text else x.state in ('preparing','active','needsReview') end)
 order by x.id limit 101), sizes as (select count(*) n,coalesce(sum(octet_length(item::text)),0) bytes from page)
 select case when n<=100 and bytes<=4000000 then (select coalesce(jsonb_agg(item),'[]') from page) end into items from sizes;
 if items is null then raise exception 'PAYLOAD_TOO_LARGE';end if;
 if p_data ? 'runIds' and jsonb_array_length(p_data->'runIds')<>jsonb_array_length(items) then raise exception 'NOT_FOUND';end if;
 return jsonb_build_object('snapshots',items);
 elsif p_action='scope' then return jsonb_build_object('workspaceId',w);
 else raise exception 'INVALID_REQUEST';end if;
 insert into wow_workflow.receipts values(w,p_user,req,fp,result);
 if p_action in ('definition.save','definition.publish','recipe.save','departments.save') then
 insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details) values(w,p_user,'workflow',coalesce(key_id::text,rec->>'variantKey'),p_action,
 jsonb_build_object('revision',result->'revision'));end if;
 return result;
end $$;

-- If the original assignees lose access while a task is open, newly eligible
-- people (or the active owners on fallback) can pick it up from their own inbox.
create or replace function wow_workflow.refresh_inbox(w uuid,who uuid) returns void language sql set search_path='' as $$
 insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state,fallback)
 select w,r.id,s.step->>'id',who,s.step->>'type',s.step->>'label','open',not selected.mine
 from wow_workflow.runs r cross join lateral(select r.path->r.current_index step)s cross join lateral
 (select coalesce(bool_or(x.id=who),false) mine,count(*) total from wow_workflow.recipients(w,s.step->'recipients',s.step->>'type') x)selected
 where r.wid=w and r.state='active' and s.step->>'type' in('task','materialReview')
 and (selected.mine or (selected.total=0 and exists(select from wow_workflow.eligible(w) a where a.id=who and a.role='owner')))
 -- Hold the current run generation through the upsert. An amendment, cancellation
 -- or completion takes the conflicting run lock before closing assignments.
 order by r.id for share of r
 on conflict(wid,run_id,node,recipient) do update set state='open',fallback=excluded.fallback
 where wow_workflow.inbox.state='cancelled' or (wow_workflow.inbox.state='open' and wow_workflow.inbox.fallback is distinct from excluded.fallback)
$$;
do $$
declare n text;begin
 foreach n in array array['departments','definitions','versions','recipes','runs','inbox','events','receipts','source_history','worker_clock'] loop
 execute format('alter table wow_workflow.%I enable row level security',n);end loop;end $$;
revoke all on all tables in schema wow_workflow from public,anon,authenticated;
revoke all on all functions in schema wow_workflow from public,anon,authenticated;
revoke all on function public.wow_workflow_jobs(uuid,uuid),public.wow_workflow_ready(uuid,uuid,integer,jsonb,jsonb),public.wow_workflow_service(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_workflow_jobs(uuid,uuid),public.wow_workflow_ready(uuid,uuid,integer,jsonb,jsonb),public.wow_workflow_service(uuid,uuid,text,jsonb) to service_role;
commit;
