-- Live, company-scoped readiness board. No commercial document is copied
-- into chat history, and setting readiness never edits the source invoice.
begin;
create schema if not exists wow_pf;
revoke all on schema wow_pf from public,anon,authenticated,service_role;

create table if not exists wow_pf.policy (
 wid uuid primary key references public.wow_workspaces(id) on delete cascade,
 revision integer not null check(revision>0),
 viewers jsonb not null check(jsonb_typeof(viewers)='object')
);
create table if not exists wow_pf.progress (
 wid uuid not null, source_store text not null default 'invoices' check(source_store='invoices'),
 invoice_id jsonb not null, line_key text not null check(line_key~'^[a-f0-9]{64}$'),
 ready integer not null check(ready>=0), revision integer not null check(revision>0),
 changed_by uuid not null, changed_at timestamptz not null default now(),
 primary key(wid,invoice_id,line_key),
 foreign key(wid,source_store,invoice_id) references public.wow_records(workspace_id,store,record_id) on delete cascade
);
alter table wow_pf.policy enable row level security;
alter table wow_pf.progress enable row level security;
revoke all on all tables in schema wow_pf from public,anon,authenticated,service_role;

create or replace function wow_pf.eligible(a public.wow_accounts)
returns boolean language sql stable set search_path='' as $$
 select coalesce(a.role<>'customer' and a.deleted_at is null and wow_collab.eligible(a)
   and (a.role='owner' or a.permissions && array['manufacturing.view','invoices.view'])
   and wow_apps.allowed(a.workspace_id,a.role,'chat') and wow_apps.allowed(a.workspace_id,a.role,'accounting'),false)
$$;

create or replace function wow_pf.quantity(it jsonb)
returns integer language sql immutable set search_path='' as $$
 select case when length(v)<=24 and v~'^\d+(\.0+)?$' then
   case when v::numeric between 1 and 2147483647 then v::numeric::integer end end
 from (select btrim(coalesce(it->>'qty',it->>'quantity')) v) x
$$;

create or replace function wow_pf.active(doc jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(wow_workflow.record_id_ok(doc->'id') and btrim(doc->>'id')=doc->>'id'
   and jsonb_typeof(doc->'invNo') in ('string','number') and nullif(btrim(doc->>'invNo'),'') is not null
   and not exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided','draft','isDraft','delivered',
      'shipped','shippedAt','invalid','isQuote','archivedAt','deletedAt','cancelledAt','canceledAt','deliveredAt']) k
     where coalesce(doc->k,'null'::jsonb) not in ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb,'"false"'::jsonb,'"0"'::jsonb))
   and not exists(select from unnest(array['status','type','invoiceType','documentType','kind']) k
     where lower(btrim(coalesce(doc->>k,''))) in ('draft','void','voided','cancelled','canceled','deleted','delivered','shipped',
       'archived','invalid','quote','quotation','estimate','returned','rejected'))
   and case when jsonb_typeof(doc->'items')='array' then jsonb_array_length(doc->'items') between 1 and 250
    and not exists(select from jsonb_array_elements(doc->'items') it
      where (jsonb_typeof(it)='object' and jsonb_typeof(coalesce(it->'name',it#>'{productSnapshot,name}'))='string'
        and nullif(btrim(coalesce(it->>'name',it#>>'{productSnapshot,name}')),'') is not null
        and wow_pf.quantity(it) is not null) is not true)
   else false end,false)
$$;

-- Preserve typed invoice and product IDs. Include ordinal for duplicate products
-- and the physical specification, never the price, paid amount or exchange rate.
create or replace function wow_pf.lines(doc jsonb)
returns table(pos bigint, line_key text, item jsonb, qty integer)
language sql immutable set search_path='' as $$
 select n,encode(sha256(convert_to(jsonb_build_array(doc->'id',doc->'companyId',doc->'invNo',n,
    it->'lineId',it->'productId',it->'itemId',it->'name',it->'type',it->'color',it->'dimensions',
    it->'dimPieces',it->'dims',it->'dimL',it->'dimW',it->'dimH',it->'unit',it->'packets',it->'packetCount',
    it->'variant',it->'variantId',it->'model',it->'code',it->'sku',it->'colorHex',it->'collection',it->'size',it->'material',it->'fabric',it->'finish',it->'note',it->'workshopNote',
    wow_pf.quantity(raw))::text,'UTF8')),'hex'),it,wow_pf.quantity(raw)
 from jsonb_array_elements(doc->'items') with ordinality as items(raw,n)
 cross join lateral (select case when jsonb_typeof(raw->'productSnapshot')='object'
      then ((raw->'productSnapshot')-array['priceUSD','totalUSD','qty','quantity'])||raw else raw end it) merged
$$;

-- Reject objects rather than serializing nested prices or notes as text.
create or replace function wow_pf.label(v jsonb)
returns text language sql immutable set search_path='' as $$
 select case when jsonb_typeof(v) in ('string','number') then nullif(btrim(v#>>'{}'),'') end
$$;

create or replace function wow_pf.dimensions(it jsonb)
returns text language sql immutable set search_path='' as $$
 select coalesce(nullif(left(case when jsonb_typeof(it->'dimensions')='string' then it->>'dimensions' end,240),''),
   left((select string_agg(concat_ws(' × ',nullif(coalesce(wow_pf.label(p->'l'),wow_pf.label(p->'length'),wow_pf.label(p->'dimL')),''),
     nullif(coalesce(wow_pf.label(p->'w'),wow_pf.label(p->'width'),wow_pf.label(p->'dimW')),''),nullif(coalesce(wow_pf.label(p->'h'),wow_pf.label(p->'height'),wow_pf.label(p->'dimH')),''))
     ||' '||coalesce(wow_pf.label(p->'unit'),wow_pf.label(it->'unit'),'cm'),' / ' order by n)
     from jsonb_array_elements(case when jsonb_typeof(coalesce(it->'dimPieces',it->'dims'))='array'
        then coalesce(it->'dimPieces',it->'dims') else '[]'::jsonb end) with ordinality as pieces(p,n)
     where n<=12 and p ?| array['l','w','h','length','width','height','dimL','dimW','dimH']),240),
   left(concat_ws(' × ',wow_pf.label(it->'dimL'),wow_pf.label(it->'dimW'),wow_pf.label(it->'dimH')),240),'')
$$;

-- Resolve a photo only through the stored invoice line or its referenced
-- product. Never accept paths, URLs or media keys from the calling client.
create or replace function wow_pf.photo(w uuid,inv jsonb,it jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare src text:='invoices'; rid jsonb:=inv; pic jsonb:=coalesce(it->'image',it->'imageUrl'); img text; media jsonb;
begin
 if pic is null or pic='null'::jsonb or pic='""'::jsonb then
   src:='products';rid:=coalesce(it->'productId',it->'itemId');
   if wow_workflow.record_id_ok(rid) is not true then return null;end if;
   select coalesce(r.payload->'image',r.payload->'imageUrl') into pic from public.wow_records r
    where r.workspace_id=w and r.store=src and r.record_id=rid and r.deleted_at is null;
 end if;
 if jsonb_typeof(pic) is distinct from 'string' then return null;end if;
 img:=pic#>>'{}';
 if octet_length(img)<=524288 and img~'^data:image/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$'
    then return jsonb_build_object('image',img);end if;
 if length(img) not between 9 and 188 or left(img,8)<>'wfmedia:' then return null;end if;
 select jsonb_build_object('workspaceId',w,'mediaId',l.media_key,'storagePath',r.payload->>'storagePath',
    'contentType',r.payload->>'contentType','size',r.payload->'size') into media
 from public.wow_media_links l join public.wow_records r on r.workspace_id=l.workspace_id and r.store='media'
   and r.record_id#>>'{}'=l.media_key and r.deleted_at is null
 where l.workspace_id=w and l.store=src and l.record_id=rid and l.media_key=substr(img,9)
   and r.payload->>'kind'='image' and wow_workflow.record_id_ok(r.record_id)
   and jsonb_typeof(r.payload->'size')='number' and r.payload->>'size'~'^[1-9][0-9]{0,6}$'
   and r.payload->'size'<='8388608'::jsonb
   and r.payload->>'storagePath'~('^'||w::text||'/'||encode(sha256(convert_to(r.record_id::text,'UTF8')),'hex')||'/[a-f0-9]{64}\.'||
     case r.payload->>'contentType' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp'
       when 'image/gif' then 'gif' when 'image/avif' then 'avif' end||'$');
 return media;
end $$;

create or replace function public.wow_chat_proforma_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid; w uuid; actor public.wow_accounts;
 cfg wow_pf.policy; authorized jsonb; writer boolean; priced boolean; roster jsonb; args jsonb:=p_data-array['userId','sessionId'];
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
      on conflict(wid) do update set viewers=excluded.viewers,revision=p.revision+1 returning * into cfg;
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
   if (args-array['query','offset']='{}'::jsonb and jsonb_typeof(args->'query')='string'
    and length(args->>'query')<=100 and jsonb_typeof(args->'offset')='number' and args->>'offset'~'^[0-9]{1,6}$') is not true then
    raise exception 'INVALID_REQUEST';end if;
   needle:=lower(btrim(args->>'query'));skip:=(args->>'offset')::integer;
   if skip>100000 then raise exception 'INVALID_REQUEST';end if;
   with page as materialized (
     select r.record_id,r.payload,left(r.payload->>'invNo',180) as number,
       case when r.payload->>'loadDate'~'^\d{4}-\d{2}-\d{2}$' then r.payload->>'loadDate' end as due
      from public.wow_records r
      where r.workspace_id=w and r.store='invoices' and r.payload->'id'=r.record_id and r.deleted_at is null
       and strpos(lower(left(r.payload->>'invNo',180)),needle)>0 and wow_pf.active(r.payload)
      order by due nulls last,r.record_id limit 26 offset skip
   ), totals as (
     select x.*,t.* from (select * from page order by due nulls last,record_id limit 25) x
     cross join lateral (select count(*) as lines,sum(l.qty) as qty,coalesce(sum(s.ready),0) as ready
       from wow_pf.lines(x.payload) l left join wow_pf.progress s on s.wid=w and s.invoice_id=x.record_id and s.line_key=l.line_key) t
   )
   select jsonb_build_object('more',(select count(*)>25 from page),'orders',coalesce(jsonb_agg(
     jsonb_build_object('id',record_id,'number',number,'loadDate',coalesce(due,''),'lines',lines,'qty',qty,'ready',ready)
      order by due nulls last,record_id),'[]')) into answer from totals;
   return answer;
 end if;
 if not wow_workflow.record_id_ok(inv) then raise exception 'INVALID_REQUEST';end if;
 if p_action='set' and writer is not true then raise exception 'ACCESS_DENIED';end if;
 if p_action='detail' and args-'invoiceId'<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
 if p_action='photo' and args-array['invoiceId','key']<>'{}'::jsonb then raise exception 'INVALID_REQUEST';end if;
 if p_action='set' and (args-array['invoiceId','key','ready','revision']='{}'::jsonb
    and jsonb_typeof(args->'revision')='number' and args->>'revision'~'^[0-9]{1,10}$' and args->'revision'<='2147483647'::jsonb
    and jsonb_typeof(args->'ready')='number' and args->>'ready'~'^[0-9]{1,10}$') is not true then raise exception 'INVALID_REQUEST';end if;
 select r.payload into doc from public.wow_records r where r.workspace_id=w and r.store='invoices'
   and r.record_id=inv and r.payload->'id'=inv and r.deleted_at is null and wow_pf.active(r.payload) for share;
 if doc is null then raise exception 'CONFLICT';end if;
 if p_action in ('photo','set') then
   if (jsonb_typeof(args->'key')='string' and k~'^[0-9a-f]{64}$') is not true then raise exception 'INVALID_REQUEST';end if;
   select l.item,l.qty into product,units from wow_pf.lines(doc) l where l.line_key=k;
   if not found then raise exception 'CONFLICT';end if;
   if p_action='photo' then
     answer:=wow_pf.photo(w,inv,product);
     if answer is null then raise exception 'ACCESS_DENIED';end if;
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
 select jsonb_build_object('id',inv,'number',left(doc->>'invNo',180),
    'loadDate',case when doc->>'loadDate'~'^\d{4}-\d{2}-\d{2}$' then doc->>'loadDate' else '' end,
    'canEdit',writer,'showPrices',priced,'lines',jsonb_agg(
      jsonb_build_object('key',l.line_key,'name',left(l.item->>'name',180),
       'color',case when jsonb_typeof(l.item->'color')='string' then left(l.item->>'color',120) else '' end,
       'dimensions',wow_pf.dimensions(l.item),'qty',l.qty,'ready',coalesce(s.ready,0),'revision',coalesce(s.revision,0),
       'by',coalesce(a.name,''),'at',coalesce(to_jsonb(s.changed_at)#>>'{}',''),
       'hasPhoto',wow_pf.photo(w,inv,l.item) is not null)
      || case when priced then jsonb_strip_nulls(jsonb_build_object(
       'priceUSD',case when jsonb_typeof(l.item->'priceUSD')='number' then l.item->'priceUSD' end,
       'totalUSD',case when jsonb_typeof(l.item->'totalUSD')='number' then l.item->'totalUSD' end))
       else '{}'::jsonb end order by l.pos))
 into answer from wow_pf.lines(doc) l left join wow_pf.progress s on s.wid=w and s.invoice_id=inv and s.line_key=l.line_key
 left join public.wow_accounts a on a.workspace_id=w and a.id=s.changed_by and a.deleted_at is null;
 return answer;
end $$;
revoke all on all functions in schema wow_pf from public,anon,authenticated,service_role;
revoke all on function public.wow_chat_proforma_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_chat_proforma_service(text,jsonb) to service_role;
commit;
