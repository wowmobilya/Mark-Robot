-- Private chat stores a typed pointer. Prices and the commercial document stay in wow_records.
begin;

create or replace function wow_collab.production_id(v jsonb,allow_number boolean)
returns boolean language sql immutable set search_path='' as $$
 select wow_workflow.record_id_ok(v) and (allow_number or jsonb_typeof(v)='string')
$$;
create or replace function wow_collab.production_ref_valid(ref jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case when jsonb_typeof(ref)='object' then
   ref-array['invoiceId','ticketId','lineId']='{}'::jsonb and wow_collab.production_id(ref->'invoiceId',true)
   and wow_collab.production_id(ref->'ticketId',false) and (not ref ? 'lineId' or wow_collab.production_id(ref->'lineId',false))
 else false end
$$;
alter table wow_collab.rooms add column if not exists group_type text not null default 'general'
 check(group_type='general' or (kind='group' and group_type='manufacturing'));
alter table wow_collab.messages add column if not exists production_ref jsonb
 check(production_ref is null or (wow_collab.production_ref_valid(production_ref) and native_file_id is null and asset_id is null));

create or replace function wow_collab.production_staff(a public.wow_accounts,wid uuid)
returns boolean language sql stable set search_path='' as $$
 select coalesce(a.workspace_id=wid and a.role<>'customer' and a.deleted_at is null and wow_collab.eligible(a)
  and (a.role='owner' or 'manufacturing.view'=any(a.permissions)),false)
$$;

-- On a fresh install platform-apps adds this predicate later. On an upgrade
-- or replay, retain the existing application policy in the same transaction.
do $production_access$
declare original text; updated text;
begin
 if to_regprocedure('wow_apps.permitted(uuid,text)') is not null then
   original:=pg_get_functiondef('wow_collab.production_staff(public.wow_accounts,uuid)'::regprocedure);
   updated:=replace(original,'and wow_collab.eligible(a)',
     $guard$and wow_collab.eligible(a) and wow_apps.permitted(a.id,'accounting')$guard$);
   if updated=original then raise exception 'Missing production eligibility check';end if;
   execute updated;
 end if;
end $production_access$;

create or replace function wow_collab.production_room(rid uuid,uid uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from wow_collab.rooms r
   join wow_collab.members m on m.room_id=r.id and m.state='active'
   left join public.wow_accounts a on a.id=m.account_id
   where r.id=rid and r.active and (r.kind='direct' or (r.kind='group' and r.group_type='manufacturing'))
   group by r.id having bool_or(m.account_id=uid) and bool_and(wow_collab.production_staff(a,r.workspace_id))
   and (r.kind<>'direct' or count(*)=2))
$$;

create or replace function wow_collab.production_group(rid uuid,uid uuid,group_type text)
returns void language plpgsql set search_path='' as $$
begin
 if group_type is null or group_type not in ('general','manufacturing') then raise exception 'INVALID_REQUEST'; end if;
 update wow_collab.rooms r set group_type=$3 where r.id=rid and r.kind='group' and exists(
   select from public.wow_accounts a where a.workspace_id=r.workspace_id and a.id=uid and a.role='owner');
 if not found or (group_type='manufacturing' and not wow_collab.production_room(rid,uid)) then raise exception 'ACCESS_DENIED';end if;
end $$;

-- Expiry maintenance, explicit deletion and future deletion paths all scrub the pointer.
create or replace function wow_collab.clear_deleted_production_ref()
returns trigger language plpgsql set search_path='' as $$
begin new.production_ref:=null;return new;end $$;
drop trigger if exists clear_deleted_production_ref on wow_collab.messages;
create trigger clear_deleted_production_ref before update of deleted on wow_collab.messages for each row
 when (new.deleted and new.production_ref is not null) execute function wow_collab.clear_deleted_production_ref();

create or replace function wow_collab.production_line_valid(line jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(wow_collab.production_id(line->'id',false) and jsonb_typeof(line#>'{item,name}')='string'
   and line->>'status' in ('pending','in_progress','completed') and jsonb_typeof(line->'note')='string'
   and case when jsonb_typeof(line#>'{item,qty}')='number' then (line#>>'{item,qty}')::numeric between 1 and 9007199254740991
     and trunc((line#>>'{item,qty}')::numeric)=(line#>>'{item,qty}')::numeric else false end
   and case when jsonb_typeof(line#>'{item,dimPieces}')='array' then not exists(
     select from jsonb_array_elements(line#>'{item,dimPieces}') piece where jsonb_typeof(piece) not in ('object','array')) else false end
   and case when jsonb_typeof(line->'history')='array' then not exists(
     select from jsonb_array_elements(line->'history') h
     where (h->>'status' in ('pending','in_progress','completed') and jsonb_typeof(h->'note')='string') is not true) else false end,false)
$$;

-- Check the entire saved ticket before selecting a line. A malformed sibling, a duplicate line ID,
-- an old ticket ID, or a string/number mismatch must never yield a plausible progress summary.
create or replace function wow_collab.production_project(doc jsonb,ref jsonb,with_ids boolean)
returns jsonb language plpgsql immutable set search_path='' as $$
declare ticket jsonb:=doc->'manufacturingTicket'; rows jsonb; valid boolean;
begin
 -- Match the commercial invoice lifecycle used by purchasing and annual sales, including legacy flags.
 if exists(select from unnest(array['archived','deleted','isDeleted','cancelled','canceled','voided']) as flags(flag)
     where coalesce(doc->flag,'null'::jsonb) not in ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb))
   or lower(btrim(coalesce(doc->>'status',''))) in ('draft','void','cancelled','canceled')
   or not wow_collab.production_ref_valid(ref) or
  (doc->'id'=ref->'invoiceId' and ticket->'version'='1'::jsonb
   and ticket->'id'=ref->'ticketId' and ticket->'invoiceId'=ref->'invoiceId' and jsonb_typeof(ticket->'invoiceNo')='string'
   and jsonb_typeof(ticket->'lines')='array') is not true then return null;end if;
 select count(*)>0 and count(*)=count(distinct line->'id') and bool_and(wow_collab.production_line_valid(line)),
     jsonb_agg(jsonb_build_object('model',left(line#>>'{item,name}',250),'qty',line#>'{item,qty}','status',line->'status')
       || case when with_ids then jsonb_build_object('id',line->'id') else '{}'::jsonb end order by pos)
       filter(where not ref ? 'lineId' or line->'id'=ref->'lineId')
 into valid,rows from jsonb_array_elements(ticket->'lines') with ordinality as lines(line,pos);
 if not valid or rows is null then return null;end if;
 return jsonb_build_object('available',true,'scope',case when ref ? 'lineId' then 'line' else 'order' end,'number',left(ticket->>'invoiceNo',180),'lines',rows);
end $$;

create or replace function wow_collab.production_order(wid uuid,ref jsonb,with_ids boolean)
returns jsonb language sql stable set search_path='' as $$
 select wow_collab.production_project(q.payload,ref,with_ids) from public.wow_records q
 where q.workspace_id=wid and q.store='invoices' and q.record_id=ref->'invoiceId' and q.deleted_at is null
$$;

create or replace function wow_collab.production_card(rid uuid,viewer uuid,author uuid,ref jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare wid uuid; projection jsonb;
begin
 if ref is null then return null;end if;
 if wow_collab.production_room(rid,viewer) then
   select r.workspace_id into wid from wow_collab.rooms r join wow_collab.members m on m.room_id=r.id
    join public.wow_accounts a on a.id=m.account_id where r.id=rid and m.account_id=author and m.state='active'
    and wow_collab.production_staff(a,r.workspace_id) and (a.role='owner' or 'chat.edit'=any(a.permissions));
   if found then projection:=wow_collab.production_order(wid,ref,false);end if;
 end if;
 return coalesce(projection,'{"available":false}'::jsonb);
end $$;

-- Record identity stays typed, including old numeric invoices.
-- Filter the bounded order-number field before validating candidate tickets.
create or replace function wow_collab.production_orders(wid uuid,term text,skip integer)
returns jsonb language sql stable set search_path='' as $$
 with page as materialized (
  select q.record_id,ref.val, left(q.payload#>>'{manufacturingTicket,invoiceNo}',180) as number
  from public.wow_records q cross join lateral (select jsonb_build_object('invoiceId',q.record_id,'ticketId',q.payload#>'{manufacturingTicket,id}') val) ref
  where q.workspace_id=wid and q.store='invoices' and q.deleted_at is null and q.payload ? 'manufacturingTicket'
   and strpos(lower(left(q.payload#>>'{manufacturingTicket,invoiceNo}',180)),lower(term))>0
   and wow_collab.production_project(q.payload,ref.val,false) is not null
  order by q.record_id limit 26 offset skip)
 select jsonb_build_object('orders',coalesce((select jsonb_agg(jsonb_build_object('number',p.number,'ref',p.val) order by p.record_id)
 from (select * from page order by record_id limit 25)p),'[]'::jsonb),'more',(select count(*)>25 from page))
$$;

-- Extend the installed functions in place to preserve the storage, mentions, drafts and push migrations.
do $upgrade$
declare patch record; definition text; definitions jsonb:='{}'; service regprocedure:='public.wow_chat_service(text,jsonb)'::regprocedure;
begin
 -- Upgrade the previous install as well as an untouched chat schema.
 definition:=pg_get_functiondef(service);
 definition:=replace(definition,$old$if not wow_collab.production_room(rid,uid) or wow_collab.production_order(wid,p_data->'productionRef',false) is null then$old$,
  $new$if not wow_collab.production_room(rid,uid) then$new$);
 definition:=replace(definition,$old$if room.group_type='manufacturing' and ev in ('add','unban')$old$,
  $new$if room.group_type='manufacturing' and ev in ('add','unban','promote')$new$);
 definitions:=jsonb_build_object(service::text,definition);
 for patch in select * from (values
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action not in ('init','rooms'$a$,$b$if p_action not in ('production.orders','production.order','init','rooms'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$when p_action in ('init','rooms','people'$a$,$b$when p_action in ('production.orders','production.order','init','rooms','people'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$p_action not in ('rooms','people','feed'$a$,$b$p_action not in ('production.orders','production.order','rooms','people','feed'$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'emoji',r.emoji,'description',r.description$a$,$b$'groupType',r.group_type,'productionAllowed',wow_collab.production_room(r.id,uid),'emoji',r.emoji,'description',r.description$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$left(last_msg.text_body,140)$a$,$b$case when last_msg.production_ref is null then left(last_msg.text_body,140) else '' end$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'at',last_msg.created_at$a$,$b$'production',last_msg.production_ref is not null,'at',last_msg.created_at$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'created');$a$,
   $b$if p_data ? 'groupType' then perform wow_collab.production_group(rid,uid,p_data->>'groupType');end if;
  insert into wow_collab.messages(room_id,author_id,event) values(rid,uid,'created');$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$update wow_collab.rooms r set title=$a$,
   $b$if p_data ? 'groupType' then perform wow_collab.production_group(rid,uid,p_data->>'groupType');end if;
  update wow_collab.rooms r set title=$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if acct.role='customer' and ev in$a$,
   $b$if room.group_type='manufacturing' and ev in ('add','unban','promote') and not wow_collab.production_staff(acct,wid) then raise exception 'ACCESS_DENIED';end if;
  if acct.role='customer' and ev in$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action='reserve' then
  if p_data$a$,
   $b$if p_action in ('production.orders','production.order') then
  if not wow_collab.production_room(rid,uid) then raise exception 'ACCESS_DENIED';end if;
  if p_action='production.orders' then
   if length(term)>100 or coalesce((p_data->>'offset')::integer,0) not between 0 and 100000 then raise exception 'INVALID_REQUEST';end if;
   return wow_collab.production_orders(wid,term,coalesce((p_data->>'offset')::integer,0));
  end if;
  items:=wow_collab.production_order(wid,p_data->'ref',true);
  if items is null then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  return items;
 end if;
 if p_action='reserve' then
  if p_data$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if p_action in ('send','forward') then
  digest:=$a$,
   $b$if p_action in ('send','forward') then
  if p_data ? 'productionRef' then
   if p_action<>'send' or aid is not null or file_ref is not null or not wow_collab.production_ref_valid(p_data->'productionRef') then raise exception 'INVALID_REQUEST';end if;
   if not wow_collab.production_room(rid,uid) then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  end if;
  digest:=$b$),
  -- A committed identical request returns its original ID under the current authorized room and
  -- author. Only a fresh send needs the underlying ticket to still exist.
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if (select count(*) from wow_collab.messages x where x.author_id=uid and x.created_at>now()-interval '1 minute')$a$,
   $b$if p_data ? 'productionRef' and wow_collab.production_order(wid,p_data->'productionRef',false) is null then raise exception 'INVALID_PRODUCTION_UNAVAILABLE';end if;
  if (select count(*) from wow_collab.messages x where x.author_id=uid and x.created_at>now()-interval '1 minute')$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$'expiresAt',last_msg.expires_at) end) obj$a$,
   $b$'expiresAt',last_msg.expires_at) || case when last_msg.production_ref is not null and
     wow_collab.production_card(r.id,uid,last_msg.author_id,last_msg.production_ref)->>'available'<>'true'
     then '{"incoming":false,"mentionedMe":false}'::jsonb else '{}'::jsonb end end) obj$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$and (not coalesce((p_data->>'mentioned')::boolean,false) or uid=any(x.mentions))$a$,
   $b$and (x.production_ref is null or (not coalesce((p_data->>'mentioned')::boolean,false) and (p_data->>'kind') is distinct from 'links')
    or wow_collab.production_card(rid,uid,x.author_id,x.production_ref)->>'available'='true')
   and (not coalesce((p_data->>'mentioned')::boolean,false) or uid=any(x.mentions))$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'event',m.event,'mentions',m.mentions$a$,
   $b$'event',m.event,'mentions',case when m.production_ref is null or live.card->>'available'='true' then m.mentions else '{}'::uuid[] end$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if source_msg.id is null or source_msg.native_file_id is not null$a$,
   $b$if source_msg.id is null or source_msg.production_ref is not null or source_msg.native_file_id is not null$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if txt='' and aid is null and file_ref is null then$a$,$b$if txt='' and aid is null and file_ref is null and not p_data ? 'productionRef' then$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$text_body,asset_id,native_file_id,reply_id,forwarded,expires_at,mentions)$a$,$b$text_body,asset_id,native_file_id,production_ref,reply_id,forwarded,expires_at,mentions)$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$txt,aid,file_ref,parent_msg.id,$a$,$b$txt,aid,file_ref,p_data->'productionRef',parent_msg.id,$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$and (term='' or strpos(lower(x.text_body),lower(term))>0$a$,
   $b$and (term='' or x.production_ref is null) and (term='' or strpos(lower(x.text_body),lower(term))>0$b$),
  ('public.wow_chat_service(text,jsonb)'::regprocedure,$a$if txt='' and msg.asset_id is null and msg.native_file_id is null then$a$,
   $b$if msg.production_ref is not null and not wow_collab.production_room(rid,uid) then raise exception 'ACCESS_DENIED';end if;
  if txt='' and msg.asset_id is null and msg.native_file_id is null and msg.production_ref is null then$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'text',m.text_body,'asset'$a$,
   $b$'text',case when m.production_ref is null or live.card->>'available'='true' then m.text_body else '' end,'production',live.card,'asset'$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'text',left(q.text_body,160)$a$,
   $b$'text',case when q.production_ref is null then left(q.text_body,160) else '' end$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$'attachment',q.asset_id is not null or q.native_file_id is not null$a$,
   $b$'attachment',q.asset_id is not null or q.native_file_id is not null or q.production_ref is not null$b$),
  ('wow_collab.message_json(wow_collab.messages,uuid,bigint)'::regprocedure,$a$group by e.emoji) q),'{}'))$a$,
   $b$group by e.emoji) q),'{}'))
 from (select wow_collab.production_card(m.room_id,uid,m.author_id,m.production_ref) card offset 0) live$b$),
  ('public.wow_chat_push_allowed(uuid,uuid,uuid,bigint)'::regprocedure,$a$and a.workspace_id=r.workspace_id and wow_collab.eligible(a)$a$,
   $b$and (msg.production_ref is null or wow_collab.production_card(r.id,a.id,msg.author_id,msg.production_ref)->>'available'='true')
 and a.workspace_id=r.workspace_id and wow_collab.eligible(a)$b$)
 ) patches(signature,before_fragment,after_fragment)
 loop
  definition:=coalesce(definitions->>patch.signature::text,pg_get_functiondef(patch.signature));
  if strpos(definition,patch.after_fragment)>0 then continue;end if;
  if (length(definition)-length(replace(definition,patch.before_fragment,'')))/length(patch.before_fragment)<>1 then
    raise exception 'Unexpected installed definition for %; cannot apply production chat migration',patch.signature;
  end if;
  definitions:=definitions||jsonb_build_object(patch.signature::text,replace(definition,patch.before_fragment,patch.after_fragment));
 end loop;
for definition in select value from jsonb_each_text(definitions) loop execute definition;end loop;
end $upgrade$;
revoke all on function wow_collab.production_id(jsonb,boolean),wow_collab.production_ref_valid(jsonb),
 wow_collab.production_staff(public.wow_accounts,uuid),wow_collab.production_room(uuid,uuid),
 wow_collab.production_group(uuid,uuid,text),wow_collab.production_project(jsonb,jsonb,boolean),
 wow_collab.production_order(uuid,jsonb,boolean),wow_collab.production_card(uuid,uuid,uuid,jsonb),
 wow_collab.clear_deleted_production_ref(),wow_collab.production_line_valid(jsonb),
 wow_collab.production_orders(uuid,text,integer) from public,anon,authenticated;
commit;
