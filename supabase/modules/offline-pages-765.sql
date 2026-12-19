-- WOW 765. Update only known page projections in installations where the
-- application guards, workflows and company storage changes are already present.
begin;
set local lock_timeout='3s';
set local statement_timeout='45s';
set local search_path=pg_catalog;

do $upgrade$
declare
 fields_body text=$fields$
 select jsonb_build_object('productId',pid,'name',left(coalesce(payload->>'name',''),180),
 'collection',coalesce(nullif(g.collection,''),left(payload->>'type',80),'other'),'badge',coalesce(g.badge,''),
 'priceMinor',coalesce(g.price_minor,case when coalesce(payload->>'priceA',payload->>'priceUSD','') ~ '^[0-9]{1,10}([.][0-9]{1,12})?$'
  then case when round(coalesce(payload->>'priceA',payload->>'priceUSD')::numeric*100) <=99999999999
            then round(coalesce(payload->>'priceA',payload->>'priceUSD')::numeric*100)::bigint end end),
 'currency',case when g.price_minor is null then 'USD' else g.currency end,
 'customPrice',g.price_minor is not null,'published',coalesce(g.published,false),'stock',coalesce(g.stock,0),'version',coalesce(g.version,0),'specs',coalesce(g.specs,'{}'::jsonb),
 'hasImage',payload->>'image' like 'wfmedia:%',
 'dims',coalesce((select jsonb_agg(jsonb_build_object('name',left(coalesce(x->>'name',x->>'label',''),80),
 'l',left(x->>'l',24),'w',left(x->>'w',24),'h',left(x->>'h',24),'weight',left(coalesce(x->>'weight',x->>'kg'),24),
 'specs',coalesce((select jsonb_object_agg(f->>'id',x->'specs'->(f->>'id'))
   from jsonb_array_elements(fields) f
   where f->'visible'='true' and jsonb_typeof(x->'specs'->(f->>'id'))='number'),'{}'::jsonb)) order by n)
 from jsonb_array_elements(case when jsonb_typeof(payload->'dims')='array' and payload->'dims'<>'[]' then payload->'dims'
   when coalesce(payload->>'dimL',payload->>'dimW',payload->>'dimH') is not null
   then jsonb_build_array(jsonb_build_object('l',payload->'dimL','w',payload->'dimW','h',payload->'dimH'))
   else '[]' end) with ordinality d(x,n) where n<=50),'[]'::jsonb),
 'weight',left(coalesce(payload->>'totalWeight',payload->>'weight',''),24))
$fields$;
 fields_oid oid=to_regprocedure('public.wow_gallery_quote_fields(jsonb,jsonb,public.wow_gallery_listings,jsonb)');
 gallery text=pg_get_functiondef('public.wow_gallery_service(text,jsonb)'::regprocedure);
 files text=pg_get_functiondef('public.wow_files_service(text,jsonb)'::regprocedure);
 patch record;
 definition text;
 normalized text;
 before_text text;
 after_text text;
 old_count int;
 new_count int;
 crlf text=chr(13)||chr(10);
begin
 if strpos(gallery,$guard$wow_apps.require_access((p_data->>'userId')::uuid,'showroom')$guard$)=0
    or strpos(files,$guard$wow_apps.require_access((p_data->>'userId')::uuid,'@files')$guard$)=0
    or strpos(files,'wow_storage_company.object_present(wow_collab.file_path(f))')=0
    or strpos(files,$guard$'quota',coalesce(wow_limits.storage_override(wid),268435456)$guard$)=0
    or strpos(files,'if n>=2500 or (wow_limits.storage_override(wid) is null and')=0
    or strpos(gallery,'having (wow_limits.storage_override(wid) is null and')=0
    or strpos(gallery,$guard$set_config('wow.workflow_gallery_acceptance',jsonb_build_object$guard$)=0
    or strpos(gallery,$guard$set_config('wow.workflow_gallery_acceptance','',true)$guard$)=0
 then raise exception 'OFFLINE_765_MISSING_SERVICE_GUARD';end if;

 if fields_oid is null then
   execute 'create function public.wow_gallery_quote_fields(pid jsonb,payload jsonb,g public.wow_gallery_listings,fields jsonb)
     returns jsonb language sql immutable set search_path='''' as '||quote_literal(fields_body);
 elsif not exists(
   select from pg_proc p join pg_language l on l.oid=p.prolang
   where p.oid=fields_oid and l.lanname='sql' and not p.prosecdef and p.provolatile='i'
    and p.prorettype='jsonb'::regtype and not p.proretset and not p.proisstrict
    and p.proconfig=array['search_path=""'] and p.proargnames=array['pid','payload','g','fields']
    and replace(p.prosrc,crlf,chr(10))=replace(fields_body,crlf,chr(10))
 ) then raise exception 'OFFLINE_765_UNEXPECTED_QUOTE_FIELDS';end if;

 -- Never replace an entire service with a base migration. Match each exact
 -- old block once, or an already-upgraded block once, but never both.
 for patch in select * from (values
   ('public.wow_gallery_media_path(uuid,jsonb)'::regprocedure,
    $old$ and p.payload->>'image' = 'wfmedia:'||(m.record_id#>>'{}')$old$,
    $new$ and p.payload->>'image' like 'wfmedia:%' and (m.record_id#>>'{}')=substr(p.payload->>'image',9)$new$),
   ('public.wow_gallery_quote(uuid,jsonb)'::regprocedure,
    $old$ select jsonb_build_object('productId',p.record_id,'name',left(coalesce(p.payload->>'name',''),180),
 'collection',coalesce(nullif(g.collection,''),left(p.payload->>'type',80),'other'),'badge',coalesce(g.badge,''),
 'priceMinor',coalesce(g.price_minor,case when coalesce(p.payload->>'priceA',p.payload->>'priceUSD','') ~ '^[0-9]{1,10}([.][0-9]{1,12})?$'
  then case when round(coalesce(p.payload->>'priceA',p.payload->>'priceUSD')::numeric*100) <=99999999999
            then round(coalesce(p.payload->>'priceA',p.payload->>'priceUSD')::numeric*100)::bigint end end),
 'currency',case when g.price_minor is null then 'USD' else g.currency end,
 'customPrice',g.price_minor is not null,'published',coalesce(g.published,false),'stock',coalesce(g.stock,0),'version',coalesce(g.version,0),'specs',coalesce(g.specs,'{}'::jsonb),
 'hasImage',p.payload->>'image' like 'wfmedia:%',
 'dims',coalesce((select jsonb_agg(jsonb_build_object('name',left(coalesce(x->>'name',x->>'label',''),80),
 'l',left(x->>'l',24),'w',left(x->>'w',24),'h',left(x->>'h',24),'weight',left(coalesce(x->>'weight',x->>'kg'),24),
 'specs',coalesce((select jsonb_object_agg(f->>'id',x->'specs'->(f->>'id'))
   from jsonb_array_elements(presentation.value->'fields') f
   where f->'visible'='true' and jsonb_typeof(x->'specs'->(f->>'id'))='number'),'{}'::jsonb)) order by n)
 from jsonb_array_elements(case when jsonb_typeof(p.payload->'dims')='array' and p.payload->'dims'<>'[]' then p.payload->'dims'
   when coalesce(p.payload->>'dimL',p.payload->>'dimW',p.payload->>'dimH') is not null
   then jsonb_build_array(jsonb_build_object('l',p.payload->'dimL','w',p.payload->'dimW','h',p.payload->'dimH'))
   else '[]' end) with ordinality d(x,n) where n<=50),'[]'::jsonb),
 'weight',left(coalesce(p.payload->>'totalWeight',p.payload->>'weight',''),24))$old$,
    $new$ select public.wow_gallery_quote_fields(p.record_id,p.payload,g,presentation.value->'fields')$new$),
   ('public.wow_gallery_order_json(public.wow_gallery_orders,boolean,boolean)'::regprocedure,
    $old$ 'currency',l.currency,'quantity',l.quantity,'hasImage',l.image_path is not null)||$old$,
    $new$ 'currency',l.currency,'quantity',l.quantity,'hasImage',l.image_path is not null,
 'imageDigest',substring(l.image_path from '/([a-f0-9]{64})[.][a-z0-9]+$'))||$new$),
   ('public.wow_gallery_service(text,jsonb)'::regprocedure,
    $old$   select jsonb_agg(public.wow_gallery_quote(wid,k.record_id) order by k.record_id) into items from
   (select p.record_id from public.wow_records p left join public.wow_gallery_listings g on g.workspace_id=p.workspace_id and g.product_id=p.record_id
    where p.workspace_id=wid and p.store='products' and p.deleted_at is null and (manage or g.published) order by p.record_id limit lim+1 offset start_row) k;$old$,
    $new$   -- Page before touching media. The existing unique workspace/media key supports this join.
   -- Only the content hash leaves SQL, never a storage path or a signed link.
   with page as (
     select p.record_id,p.payload,g as listing
       from public.wow_records p left join public.wow_gallery_listings g on g.workspace_id=p.workspace_id and g.product_id=p.record_id
       where p.workspace_id=wid and p.store='products' and p.deleted_at is null and (manage or g.published)
       order by p.record_id limit lim+1 offset start_row
   )
   select jsonb_agg(public.wow_gallery_quote_fields(k.record_id,k.payload,k.listing,settings->'fields') ||
     jsonb_build_object('imageDigest',substring(m.payload->>'storagePath' from '/([a-f0-9]{64})[.][a-z0-9]+$'))
     order by k.record_id) into items
   from page k left join public.wow_records m on m.workspace_id=wid and m.store='media' and m.deleted_at is null
    and k.payload->>'image' like 'wfmedia:%' and (m.record_id#>>'{}')=substr(k.payload->>'image',9)
    and not exists(select from public.wow_gallery_assets a where a.path=m.payload->>'storagePath' and (a.lifecycle<>'active' or not a.ready));$new$),
   ('public.wow_gallery_service(text,jsonb)'::regprocedure,
    $old$return jsonb_build_object('path',asset.path);$old$,
    $new$return jsonb_build_object('path',asset.path,'digest',asset.digest);$new$),
   ('public.wow_files_service(text,jsonb)'::regprocedure,
    $old$  with matches as materialized (
   select f.* from wow_collab.files f where f.owner_id=uid and f.workspace_id=wid and f.state='ready'
    and (f.archived=coalesce((p_data->>'archived')::boolean,false)) and (folder is null or f.folder_id=folder)
    and (not coalesce((p_data->>'unfiled')::boolean,false) or f.folder_id is null)
    and (p_data->>'kind' is null or f.kind=p_data->>'kind') and strpos(lower(f.name),lower(term))>0
  ), ordered as (
   select m.id,row_number() over(order by
    case when sorting='name' then lower(m.name) end,case when sorting='nameDesc' then lower(m.name) end desc,
    case when sorting='small' then m.bytes end,case when sorting='large' then m.bytes end desc,
    case when sorting='old' then m.created_at end,m.created_at desc,m.id) as rn from matches m
  )
  select jsonb_build_object('files',coalesce((select jsonb_agg(wow_collab.file_json(f) order by o.rn)
   from ordered o join wow_collab.files f on f.id=o.id where o.rn>coalesce((p_data->>'offset')::int,0)
     and o.rn<=coalesce((p_data->>'offset')::int,0)+60),'[]'),'count',(select count(*) from matches),$old$,
    $new$  with matches as materialized (
   select f.id,f.name,f.bytes,f.created_at from wow_collab.files f where f.owner_id=uid and f.workspace_id=wid and f.state='ready'
    and (f.archived=coalesce((p_data->>'archived')::boolean,false)) and (folder is null or f.folder_id=folder)
    and (not coalesce((p_data->>'unfiled')::boolean,false) or f.folder_id is null)
    and (p_data->>'kind' is null or f.kind=p_data->>'kind') and (term='' or strpos(lower(f.name),lower(term))>0)
  ), ordered as (
   select m.id,m.name,m.bytes,m.created_at from matches m order by
    case when sorting='name' then lower(m.name) end,case when sorting='nameDesc' then lower(m.name) end desc,
    case when sorting='small' then m.bytes end,case when sorting='large' then m.bytes end desc,
    case when sorting='old' then m.created_at end,m.created_at desc,m.id
    limit 60 offset greatest(0,coalesce((p_data->>'offset')::int,0))
  )
  select jsonb_build_object('files',coalesce((select jsonb_agg(wow_collab.file_json(f) order by
    case when sorting='name' then lower(o.name) end,case when sorting='nameDesc' then lower(o.name) end desc,
    case when sorting='small' then o.bytes end,case when sorting='large' then o.bytes end desc,
    case when sorting='old' then o.created_at end,o.created_at desc,o.id)
   from ordered o join wow_collab.files f on f.id=o.id),'[]'),'count',(select count(*) from matches),$new$)
 ) as changes(signature,previous,replacement)
 loop
   definition:=pg_get_functiondef(patch.signature);
   normalized:=replace(definition,crlf,chr(10));
   before_text:=replace(patch.previous,crlf,chr(10));
   after_text:=replace(patch.replacement,crlf,chr(10));
   old_count:=(length(normalized)-length(replace(normalized,before_text,'')))/length(before_text);
   new_count:=(length(normalized)-length(replace(normalized,after_text,'')))/length(after_text);
   if old_count=0 and new_count=1 then continue;end if;
   if old_count<>1 or new_count<>0 then
     raise exception 'OFFLINE_765_UNEXPECTED_DEFINITION %',patch.signature;
   end if;
   -- Preserve the installed body's line endings, even with LF guard inserts.
   if strpos(definition,before_text)=0 then
     before_text:=replace(before_text,chr(10),crlf);
     after_text:=replace(after_text,chr(10),crlf);
   end if;
   if strpos(definition,before_text)=0 then raise exception 'OFFLINE_765_MIXED_BLOCK %',patch.signature;end if;
   definition:=replace(definition,before_text,after_text);
   execute definition;
   if pg_get_functiondef(patch.signature) is distinct from definition then
     raise exception 'OFFLINE_765_VERIFY_FAILED %',patch.signature;
   end if;
 end loop;
end $upgrade$;

revoke all on function public.wow_gallery_quote_fields(jsonb,jsonb,public.wow_gallery_listings,jsonb),
 public.wow_gallery_quote(uuid,jsonb),public.wow_gallery_media_path(uuid,jsonb),
 public.wow_gallery_order_json(public.wow_gallery_orders,boolean,boolean) from public,anon,authenticated;

create index if not exists files_ready_page on wow_collab.files(workspace_id,owner_id,archived,created_at desc,id) where state='ready';
do $verify$
begin
 if not exists(
   select from pg_index where indexrelid='wow_collab.files_ready_page'::regclass and indisvalid and indisready
   and pg_get_indexdef(indexrelid)=$index$CREATE INDEX files_ready_page ON wow_collab.files USING btree (workspace_id, owner_id, archived, created_at DESC, id) WHERE (state = 'ready'::text)$index$
 ) then raise exception 'OFFLINE_765_UNEXPECTED_FILES_INDEX';end if;
end $verify$;
commit;
