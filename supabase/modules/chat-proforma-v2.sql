-- Readiness v2. Keep the existing, narrow RPC and preserve the invoice ledger.
-- Requires chat-proforma.sql, deployed first. Safe to reapply.
begin;
set local lock_timeout='3s';

create table if not exists wow_pf.retired (
 wid uuid not null references public.wow_workspaces(id) on delete cascade,
 signature text not null, generation uuid not null default gen_random_uuid(),
 primary key(wid,signature)
);
alter table wow_pf.retired enable row level security;
revoke all on wow_pf.retired from public,anon,authenticated,service_role;

-- Empty dates sort last. A matching expression index lets the default page
-- and subsequent seek pages stop after finding 26 eligible candidates.
create or replace function wow_pf.due(doc jsonb)
returns text language sql immutable set search_path='' as $$
 select case when doc->>'loadDate'~'^\d{4}-\d\d-\d\d$' then doc->>'loadDate' else '9999-99-99' end
$$;
create index if not exists wow_pf_loading_idx on public.wow_records(workspace_id,wow_pf.due(payload),record_id)
 where store='invoices' and deleted_at is null;

-- An invalid quantity needs review. It must not hide the document or
-- contribute a plausible partial total. Inactive documents remain excluded.
create or replace function wow_pf.listable(doc jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(wow_workflow.record_id_ok(doc->'id') and btrim(doc->>'id')=doc->>'id'
   and jsonb_typeof(doc->'invNo') in ('string','number') and nullif(btrim(doc->>'invNo'),'') is not null
   and not exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided','draft','isDraft','delivered',
      'shipped','shippedAt','invalid','isQuote','archivedAt','deletedAt','cancelledAt','canceledAt','deliveredAt']) k
     where coalesce(doc->k,'null'::jsonb) not in ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb,'"false"'::jsonb,'"0"'::jsonb))
   and not exists(select from unnest(array['status','type','invoiceType','documentType','kind']) k
     where lower(btrim(coalesce(doc->>k,''))) in ('draft','void','voided','cancelled','canceled','deleted','delivered','shipped',
       'archived','invalid','quote','quotation','estimate','returned','rejected')),false)
$$;

create or replace function wow_pf.valid_item(it jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(jsonb_typeof(it)='object' and jsonb_typeof(coalesce(it->'name',it#>'{productSnapshot,name}'))='string'
   and nullif(btrim(coalesce(it->>'name',it#>>'{productSnapshot,name}')),'') is not null
   and wow_pf.quantity(it) is not null,false)
$$;

create or replace function wow_pf.valid_items(doc jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case when jsonb_typeof(doc->'items')='array' then jsonb_array_length(doc->'items')>0
    and not exists(select from jsonb_array_elements(doc->'items') it where not wow_pf.valid_item(it))
   else false end
$$;


-- A new row has a stable lineId; older invoices may have only a product.
-- Reordering other products cannot change this signature. For indistinguishable
-- older siblings a change in multiplicity rejects all ambiguous assignments.
create or replace function wow_pf.specs(doc jsonb)
returns table(pos bigint, signature text, item jsonb, qty integer)
language sql immutable set search_path='' as $$
 with raw_lines as materialized (
  select n,it,wow_pf.quantity(raw) as units,sha256(convert_to(jsonb_build_array('proforma-v2',doc->'id',doc->'companyId',doc->'invNo',
    it->'lineId',it->'id',it->'productId',it->'itemId',it->'name',it->'type',it->'color',it->'dimensions',
    it->'dimPieces',it->'dims',it->'dimL',it->'dimW',it->'dimH',it->'unit',it->'packets',it->'packetCount',
    it->'variant',it->'variantId',it->'model',it->'code',it->'sku',it->'colorHex',it->'collection',it->'size',it->'material',it->'fabric',it->'finish',it->'note',it->'workshopNote',
    wow_pf.quantity(raw))::text,'UTF8')) as spec
 from jsonb_array_elements(case when jsonb_typeof(doc->'items')='array' then doc->'items' else '[]'::jsonb end) with ordinality as items(raw,n)
 cross join lateral (select case when jsonb_typeof(raw->'productSnapshot')='object'
      then ((raw->'productSnapshot')-array['priceUSD','totalUSD','qty','quantity'])||raw else raw end it) merged
 where wow_pf.valid_item(raw)
 ), ranked as (
  select *,row_number() over(partition by spec order by n) as occurrence,
    count(*) over(partition by spec) as copies from raw_lines
 )
 select n,encode(sha256(spec||int8send(occurrence)||int8send(copies)),'hex'),it,units from ranked
$$;

create or replace function wow_pf.token(sig text,epoch uuid)
returns text language sql immutable set search_path='' as $$
 select case when epoch is null then sig else encode(sha256(decode(sig,'hex')||uuid_send(epoch)),'hex') end
$$;
create or replace function wow_pf.current_lines(w uuid,doc jsonb)
returns table(pos bigint,line_key text,item jsonb,qty integer)
language sql stable set search_path='' as $$
 select s.pos,wow_pf.token(s.signature,r.generation),s.item,s.qty
 from wow_pf.specs(doc) s left join wow_pf.retired r on r.wid=w and r.signature=s.signature
$$;

-- Retire a removed physical version in the same transaction as the invoice
-- edit. This also handles removal followed by recreation before *any* read,
-- including quantity A -> B -> A and lines with no previous progress row.
create or replace function wow_pf.retire_lines()
returns trigger language plpgsql security definer set search_path='' as $$
declare replacement jsonb;
begin
 if not wow_pf.listable(old.payload) or jsonb_typeof(old.payload->'items') is distinct from 'array' then return null;end if;
 -- The workspace itself can be disappearing. Its epochs have no successor.
 if tg_op='DELETE' and not exists(select from public.wow_workspaces where id=old.workspace_id) then return null;end if;
 if tg_op='UPDATE' and new.workspace_id=old.workspace_id and new.store=old.store
   and new.record_id=old.record_id and new.deleted_at is null and wow_pf.listable(new.payload) then
   if old.payload->'items'=new.payload->'items' and old.payload->'invNo'=new.payload->'invNo'
      and old.payload->'companyId' is not distinct from new.payload->'companyId' then return null;end if;
   -- Compare valid rows even during review. A malformed sibling must not
   -- clear independent checkpoints, while missing arrays retire every key.
   if jsonb_typeof(new.payload->'items')='array' then replacement:=new.payload;end if;
 end if;
 with removed as materialized (
   select a.signature,wow_pf.token(a.signature,r.generation) as previous
    from wow_pf.specs(old.payload) a left join wow_pf.retired r on r.wid=old.workspace_id and r.signature=a.signature
    where not exists(select from wow_pf.specs(replacement) b where b.signature=a.signature)
 ), reset as (
   delete from wow_pf.progress p using removed k where p.wid=old.workspace_id and p.invoice_id=old.record_id and p.line_key=k.previous
 )
 insert into wow_pf.retired(wid,signature) select old.workspace_id,k.signature from removed k
 on conflict(wid,signature) do update set generation=excluded.generation;
 return null;
end $$;
drop trigger if exists wow_pf_retire_lines on public.wow_records;
create trigger wow_pf_retire_lines after update of payload,deleted_at,record_id,store,workspace_id or delete on public.wow_records
 for each row when(old.store='invoices' and old.deleted_at is null) execute function wow_pf.retire_lines();

-- Migrate only provable v1 matches. The old key includes the exact ordinal
-- and specification. V2 hashes are domain-separated and never fall back to v1.
with docs as materialized (
 select r.workspace_id w,r.record_id inv,r.payload d from
   (select distinct wid,invoice_id from wow_pf.progress) p
   join public.wow_records r on r.workspace_id=p.wid and r.store='invoices' and r.record_id=p.invoice_id
  where r.deleted_at is null and wow_pf.listable(r.payload) and jsonb_typeof(r.payload->'items')='array'
), matched as (
 select w,inv,a.line_key as legacy,b.line_key as current_key from docs
 cross join lateral wow_pf.lines(d) a join lateral wow_pf.current_lines(w,d) b on b.pos=a.pos
)
update wow_pf.progress p set line_key=m.current_key from matched m
 where p.wid=m.w and p.invoice_id=m.inv and p.line_key=m.legacy
   and not exists(select from wow_pf.progress z where z.wid=p.wid and z.invoice_id=p.invoice_id and z.line_key=m.current_key);

-- An effective downgrade is permanent until explicitly granted again. The
-- revision bump invalidates owner editors that still show the older policy.
create or replace function wow_pf.prune(w uuid,removed uuid default null)
returns void language plpgsql set search_path='' as $$
declare before_grants jsonb; after_grants jsonb;
begin
 select viewers into before_grants from wow_pf.policy where wid=w for update;
 if not found or before_grants='{}'::jsonb then return;end if;
 select coalesce(jsonb_object_agg(g.key,jsonb_build_object(
    'edit',g.value->'edit'='true'::jsonb and a.permissions@>array['manufacturing.view','manufacturing.edit'],
    'prices',g.value->'prices'='true'::jsonb and a.permissions@>array['invoices.view'])),'{}'::jsonb)
 into after_grants from jsonb_each(before_grants) g join public.wow_accounts a
   on a.id=g.key::uuid and a.workspace_id=w
 where a.id is distinct from removed and a.role<>'owner' and wow_pf.eligible(a);
 if before_grants is distinct from after_grants then
   update wow_pf.policy set viewers=after_grants,revision=revision+1 where wid=w;
 end if;
end $$;
create or replace function wow_pf.recheck_account()
returns trigger language plpgsql security definer set search_path='' as $$
declare drop_id uuid;
begin
 if not exists(select from wow_pf.policy where wid=old.workspace_id and viewers ? old.id::text) then return null;end if;
 -- Do not let renewal of a previously expired account silently restore access.
 if tg_op='DELETE' or old.expires_at<=now() or old.role is distinct from new.role or old.workspace_id is distinct from new.workspace_id
    or old.deleted_at is not null or old.status<>'active' then drop_id:=old.id;end if;
 perform wow_pf.prune(old.workspace_id,drop_id);
 return null;
end $$;
create or replace function wow_pf.recheck_app()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.app_id in ('chat','accounting') then perform wow_pf.prune(new.workspace_id);end if;
 return null;
end $$;
drop trigger if exists wow_pf_limit_grants on public.wow_accounts;
create trigger wow_pf_limit_grants after update of role,permissions,workspace_id,status,expires_at,deleted_at or delete
 on public.wow_accounts for each row execute function wow_pf.recheck_account();
drop trigger if exists wow_pf_limit_apps on wow_apps.access;
create trigger wow_pf_limit_apps after insert or update of enabled,blocked_roles
 on wow_apps.access for each row execute function wow_pf.recheck_app();
do $$declare w uuid;
begin
 for w in select wid from wow_pf.policy where viewers<>'{}'::jsonb order by wid loop perform wow_pf.prune(w);end loop;
end $$;

create or replace function public.wow_chat_proforma_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid; w uuid; actor public.wow_accounts;
 cfg wow_pf.policy; authorized jsonb; writer boolean; priced boolean; roster jsonb; args jsonb:=p_data-array['userId','sessionId'];
 cursor_data jsonb:=args->'cursor';start_due text:='';start_id jsonb:='null'::jsonb;
 needle text; skip integer; inv jsonb:=args->'invoiceId'; doc jsonb; product jsonb; answer jsonb;
 k text:=args->>'key'; rev integer; target integer; units integer; count_granted integer;
begin
 if (p_action in ('settings','configure','list','detail','set','photo') and jsonb_typeof(p_data)='object') is not true then
   raise exception 'INVALID_REQUEST';end if;
 perform wow_apps.require_access(uid,'chat');
 perform wow_apps.require_access(uid,'accounting');
 -- The normal workspace lock serializes changes with account revocation, policy
 -- changes and invoice sync. Read-only actions take its shared counterpart.
 w:=(public.wow_actor(uid,sid,null,false,p_action in ('set','configure'))->>'workspaceId')::uuid;
 select a.* into actor from public.wow_accounts a where a.workspace_id=w and a.id=uid;
 if not wow_pf.eligible(actor) then raise exception 'ACCESS_DENIED';end if;
 select * into cfg from wow_pf.policy p where p.wid=w;

 if p_action in ('settings','configure') then
   if actor.role is distinct from 'owner' then raise exception 'ACCESS_DENIED';end if;
   if p_action='configure' then
     if (args-array['revision','grants']='{}'::jsonb and jsonb_typeof(args->'revision')='number'
       and args->>'revision'~'^[0-9]{1,10}$' and args->'revision'<='2147483647'::jsonb and jsonb_typeof(args->'grants')='array') is not true
       then raise exception 'INVALID_REQUEST';end if;
     if coalesce(cfg.revision,0)<>(args->>'revision')::integer then raise exception 'CONFLICT';end if;
     count_granted:=jsonb_array_length(args->'grants');
     if count_granted>500 then raise exception 'INVALID_REQUEST';end if;
     -- Collapse by UUID and compare counts to reject duplicates, unknown users,
     -- other companies, unrecognized flags, and any grant above the role ceiling.
     select coalesce(jsonb_object_agg(a.id::text,g-'id'),'{}'::jsonb) into roster
     from jsonb_array_elements(args->'grants') g join public.wow_accounts a on a.id::text=g->>'id' and a.workspace_id=w
     where a.role<>'owner' and wow_pf.eligible(a) and g-array['id','edit','prices']='{}'::jsonb
       and jsonb_typeof(g->'edit')='boolean' and jsonb_typeof(g->'prices')='boolean'
       and (g->'edit'='false'::jsonb or a.permissions@>array['manufacturing.view','manufacturing.edit'])
       and (g->'prices'='false'::jsonb or 'invoices.view'=any(a.permissions));
     if (select count(*) from jsonb_object_keys(roster))<>count_granted then raise exception 'ACCESS_DENIED';end if;
     insert into wow_pf.policy as p (wid,revision,viewers) values(w,1,roster)
      on conflict(wid) do update set viewers=excluded.viewers,revision=p.revision+1
       where p.revision=(args->>'revision')::integer returning * into cfg;
     if not found then raise exception 'CONFLICT';end if;
     insert into public.wow_audit(workspace_id,actor_id,target_type,action,details)
      values(w,uid,'chat_proforma','chat_proforma_policy',jsonb_build_object('revision',cfg.revision,'count',count_granted));
   elsif args<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,
         'canEdit',caps.editable,'canPrice',caps.billable,
         'view',coalesce(cfg.viewers ? a.id::text,false),
         'edit',caps.editable and coalesce(cfg.viewers->(a.id::text)->'edit'='true'::jsonb,false),
         'prices',caps.billable and coalesce(cfg.viewers->(a.id::text)->'prices'='true'::jsonb,false)) order by a.name,a.id),'[]')
    into roster from public.wow_accounts a
     cross join lateral (select a.permissions@>array['manufacturing.view','manufacturing.edit'] editable,
      a.permissions@>array['invoices.view'] billable) caps
    where a.workspace_id=w and a.role<>'owner' and wow_pf.eligible(a);
   return jsonb_build_object('revision',coalesce(cfg.revision,0),'people',roster);
 end if;

 authorized:=cfg.viewers->(uid::text);
 if actor.role<>'owner' and authorized is null then raise exception 'ACCESS_DENIED';end if;
 writer:=actor.role='owner' or (authorized->'edit'='true'::jsonb and actor.permissions@>array['manufacturing.view','manufacturing.edit']);
 priced:=actor.role='owner' or (authorized->'prices'='true'::jsonb and actor.permissions@>array['invoices.view']);
 if p_action='list' then
   if (args-array['query','offset','cursor']='{}'::jsonb and jsonb_typeof(args->'query')='string'
    and length(args->>'query')<=100 and jsonb_typeof(args->'offset')='number' and args->>'offset'~'^[0-9]{1,6}$') is not true then
    raise exception 'INVALID_REQUEST';end if;
   needle:=lower(btrim(args->>'query'));skip:=(args->>'offset')::integer;
   if skip>100000 then raise exception 'INVALID_REQUEST';end if;
   if args ? 'cursor' then
     if jsonb_typeof(cursor_data) is distinct from 'object' then raise exception 'INVALID_REQUEST';end if;
     if (cursor_data-array['due','id']='{}'::jsonb and wow_workflow.record_id_ok(cursor_data->'id')
       and jsonb_typeof(cursor_data->'due')='string' and cursor_data->>'due'~'^(\d{4}-\d\d-\d\d)?$') is not true
       then raise exception 'INVALID_REQUEST';end if;
     start_due:=coalesce(nullif(cursor_data->>'due',''),'9999-99-99');start_id:=cursor_data->'id';skip:=0;
   end if;
   with page as materialized (
     select r.record_id,r.payload,left(r.payload->>'invNo',180) as number,wow_pf.due(r.payload) as due
      from public.wow_records r
      where r.workspace_id=w and r.store='invoices' and r.deleted_at is null
       and (wow_pf.due(r.payload),r.record_id)>(start_due,start_id)
       and (needle='' or strpos(lower(left(r.payload->>'invNo',180)),needle)>0)
       and wow_pf.listable(r.payload)
      order by wow_pf.due(r.payload),r.record_id limit 26 offset skip
   ), visible as materialized (
     select *,wow_pf.valid_items(payload) as valid from page order by due,record_id limit 25
   ), totals as (
     select x.*,t.* from visible x
     cross join lateral (select count(*) as lines,sum(l.qty) as qty,coalesce(sum(s.ready),0) as ready
       from wow_pf.current_lines(w,case when x.valid then x.payload end) l
       left join wow_pf.progress s on s.wid=w and s.invoice_id=x.record_id and s.line_key=l.line_key) t
   )
   select jsonb_build_object('more',(select count(*)>25 from page),'orders',coalesce(jsonb_agg(
     jsonb_build_object('id',record_id,'number',number,'loadDate',case when due='9999-99-99' then '' else due end)
       || case when valid then jsonb_build_object('lines',lines,'qty',qty,'ready',ready)
               else jsonb_build_object('lines',case when jsonb_typeof(payload->'items')='array' then jsonb_array_length(payload->'items') else 0 end,
                   'review',true,'qty',0,'ready',0) end
      order by due,record_id),'[]')) into answer from totals;
   if answer->'more'='true'::jsonb then
      answer:=answer||jsonb_build_object('nextCursor',jsonb_build_object('id',answer#>'{orders,24,id}','due',answer#>'{orders,24,loadDate}'));
   end if;
   return answer;
 end if;
 if not wow_workflow.record_id_ok(inv) then raise exception 'INVALID_REQUEST';end if;
 if p_action='set' and writer is not true then raise exception 'ACCESS_DENIED';end if;
 if p_action='detail' and args-'invoiceId'<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
 if p_action='photo' and (args-array['invoiceId','key','mediaVersion']<>'{}'::jsonb
    or (args ? 'mediaVersion' and (jsonb_typeof(args->'mediaVersion')='string' and args->>'mediaVersion'~'^[a-f0-9]{64}$') is not true))
    then raise exception 'INVALID_REQUEST';end if;
 if p_action='set' and (args-array['invoiceId','key','ready','revision']='{}'::jsonb
    and jsonb_typeof(args->'revision')='number' and args->>'revision'~'^[0-9]{1,10}$' and args->'revision'<='2147483647'::jsonb
    and jsonb_typeof(args->'ready')='number' and args->>'ready'~'^[0-9]{1,10}$') is not true then raise exception 'INVALID_REQUEST';end if;
 select r.payload into doc from public.wow_records r where r.workspace_id=w and r.store='invoices'
   and r.record_id=inv and r.payload->'id'=inv and r.deleted_at is null and wow_pf.listable(r.payload) for share;
 if doc is null then raise exception 'CONFLICT';end if;
 if not wow_pf.valid_items(doc) then
   if p_action<>'detail' then raise exception 'CONFLICT';end if;
   return jsonb_build_object('id',inv,'number',left(doc->>'invNo',180),
     'loadDate',coalesce(nullif(wow_pf.due(doc),'9999-99-99'),''),'review',true,'canEdit',false,'showPrices',false,'lines','[]'::jsonb);
 end if;
 if p_action in ('photo','set') then
   if (jsonb_typeof(args->'key')='string' and k~'^[0-9a-f]{64}$') is not true then raise exception 'INVALID_REQUEST';end if;
   select l.item,l.qty into product,units from wow_pf.current_lines(w,doc) l where l.line_key=k;
   if not found then raise exception 'CONFLICT';end if;
   if p_action='photo' then
     answer:=wow_pf.photo(w,inv,product);
     if answer is null then raise exception 'ACCESS_DENIED';end if;
     if args ? 'mediaVersion' and args->>'mediaVersion'<>encode(sha256(convert_to(answer::text,'UTF8')),'hex')
       then raise exception 'CONFLICT';end if;
     return answer;
   end if;
   if (args->>'ready')::bigint>units then raise exception 'INVALID_REQUEST';end if;
   target:=(args->>'ready')::integer;rev:=(args->>'revision')::integer;
   -- Keep zero as a versioned checkpoint so replay cannot reset another device's edit.
   if rev=0 then
     insert into wow_pf.progress(wid,invoice_id,line_key,ready,revision,changed_by)
       values(w,inv,k,target,1,uid) on conflict do nothing;
   else
     update wow_pf.progress s set ready=target,revision=s.revision+1,changed_by=uid,changed_at=now()
       where s.wid=w and s.invoice_id=inv and s.line_key=k and s.revision=rev;
   end if;
   if not found then raise exception 'CONFLICT';end if;
   insert into public.wow_audit(workspace_id,actor_id,target_type,target_id,action,details)
    values(w,uid,'chat_proforma',k,'chat_proforma_ready',jsonb_build_object('revision',rev+1,'ready',target));
 end if;
 -- A version refers to the currently authorized image, never its storage path.
 with live as materialized (
   select l.*,encode(sha256(convert_to(wow_pf.photo(w,inv,l.item)::text,'UTF8')),'hex') as media_version
   from wow_pf.current_lines(w,doc) l
 )
 select jsonb_build_object('id',inv,'number',left(doc->>'invNo',180),
    'loadDate',case when doc->>'loadDate'~'^\d{4}-\d{2}-\d{2}$' then doc->>'loadDate' else '' end,
    'canEdit',writer,'showPrices',priced,'lines',jsonb_agg(
      jsonb_build_object('key',l.line_key,'name',left(l.item->>'name',180),
       'color',case when jsonb_typeof(l.item->'color')='string' then left(l.item->>'color',120) else '' end,
       'dimensions',wow_pf.dimensions(l.item),'qty',l.qty,'ready',coalesce(s.ready,0),'revision',coalesce(s.revision,0),
       'by',coalesce(a.name,''),'at',coalesce(to_jsonb(s.changed_at)#>>'{}',''),
       'hasPhoto',l.media_version is not null)
      || case when l.media_version is not null then jsonb_build_object('mediaVersion',l.media_version)
         else '{}'::jsonb end
      || case when priced then jsonb_strip_nulls(jsonb_build_object(
       'priceUSD',case when jsonb_typeof(l.item->'priceUSD')='number' then l.item->'priceUSD' end,
       'totalUSD',case when jsonb_typeof(l.item->'totalUSD')='number' then l.item->'totalUSD' end))
       else '{}'::jsonb end order by l.pos))
 into answer from live l left join wow_pf.progress s on s.wid=w and s.invoice_id=inv and s.line_key=l.line_key
 left join public.wow_accounts a on a.workspace_id=w and a.id=s.changed_by and a.deleted_at is null;
 return answer;
end $$;
revoke all on all functions in schema wow_pf from public,anon,authenticated,service_role;
revoke all on function public.wow_chat_proforma_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_chat_proforma_service(text,jsonb) to service_role;
commit;
