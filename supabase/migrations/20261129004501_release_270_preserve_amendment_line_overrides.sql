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
