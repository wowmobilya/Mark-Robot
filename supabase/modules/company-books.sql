-- Optional second accounting book per tenant. Only the authenticated gateway may
-- call these RPCs. The ordinary WOW stores and finance archives never contain
-- second-book customer notes, balances, branding or membership lists.
begin;
set local lock_timeout='4s';
create schema if not exists wow_books;
revoke all on schema wow_books from public,anon,authenticated,service_role;

create table if not exists wow_books.companies(
 workspace uuid primary key references public.wow_workspaces(id) on delete cascade,
 id uuid not null unique default gen_random_uuid(),
 name text not null check(length(name) between 1 and 100),
 logo text not null default '' check(length(logo)<=131072),
 hidden boolean not null default false,
 version bigint not null default 1,
 created_at timestamptz not null default now()
);
create table if not exists wow_books.members(
 workspace uuid not null references wow_books.companies on delete cascade,
 account_id uuid not null references public.wow_accounts on delete cascade,
 access text not null check(access in ('none','first','second','both')),
 write_second boolean not null,
 cross_transfer boolean not null,
 primary key(workspace,account_id),
 check(not write_second or access in ('second','both')),
 check(not cross_transfer or (access='both' and write_second))
);
create index if not exists wow_books_account_idx on wow_books.members(account_id);
create table if not exists wow_books.boxes(
 workspace uuid not null references wow_books.companies on delete cascade,
 id uuid not null default gen_random_uuid(),
 name text not null check(length(name) between 1 and 100),
 currency text not null check(wow_fin.cash_currency(currency)),
 primary key(workspace,id),
 unique(workspace,currency,name)
);
-- Deliberately preserve the actor UUID on ledger entries after staff retirement.
-- Tenant purge cascades via companies even when accounts were removed first.
create table if not exists wow_books.receipts(
 workspace uuid not null references wow_books.companies on delete cascade,
 command_id uuid not null,
 actor uuid not null,
 action text not null,
 fingerprint bytea not null,
 created_at timestamptz not null default now(),
 primary key(workspace,command_id)
);
create table if not exists wow_books.entries(
 workspace uuid not null,
 id uuid not null default gen_random_uuid(),
 operation_id uuid not null,
 box uuid not null,
 kind text not null check(kind in ('sale','purchase','transfer')),
 amount numeric(12,2) not null check(amount<>0 and (kind<>'sale' or amount>0) and (kind<>'purchase' or amount<0)),
 day date not null,
 note text not null check(length(note)<=300),
 paired_entry uuid,
 created_at timestamptz not null default now(),
 primary key(workspace,id),
 foreign key(workspace,box) references wow_books.boxes on delete cascade,
 foreign key(workspace,operation_id) references wow_books.receipts on delete cascade,
 unique(workspace,operation_id,box),
 unique(workspace,paired_entry)
);
create index if not exists wow_books_box_idx on wow_books.entries(workspace,box);
create index if not exists wow_books_history_idx on wow_books.entries(workspace,day desc,created_at desc,id desc);
alter table wow_books.companies enable row level security;
alter table wow_books.members enable row level security;
alter table wow_books.boxes enable row level security;
alter table wow_books.receipts enable row level security;
alter table wow_books.entries enable row level security;
revoke all on all tables in schema wow_books from public,anon,authenticated,service_role;

-- Keep the active restriction distinct from the owner's saved preference.
-- No membership means ordinary legacy app access and no second book.
create or replace function wow_books.visibility(w uuid,u uuid) returns text
 language sql stable set search_path='' as $$
 select case when c.hidden and m.access='both' then 'first'
             when c.hidden and m.access='second' then 'none' else m.access end
 from wow_books.members m join wow_books.companies c using(workspace)
 where m.workspace=w and m.account_id=u
$$;
create or replace function public.wow_books_scope(p_user uuid,p_session uuid) returns jsonb
 language sql stable security definer set search_path='' as $$
 select jsonb_build_object('restricted',exists(
   select from wow_books.members m where m.account_id=p_user and m.access in ('second','none')))
$$;

create or replace function wow_books.device_allowed(uid uuid) returns boolean
 language sql stable set search_path='' as $$
 select exists(select from wow_books.members m where m.account_id=uid and m.access='second'
   and wow_apps.permitted(uid,'accounting'))
$$;

-- Patch only the previously verified projections, preserving current app rules,
-- subscription controls, session handling and account-purge protections.
do $install$
declare sig regprocedure; src text; before_text text; after_text text;
begin
 for sig,before_text,after_text in select * from (values
  -- The approval path checks whether any business app is available. Restricted
  -- staff may still sign in to Accounting without receiving a general Files grant.
  ('public.wow_subscription_requests(text,jsonb)'::regprocedure,
   $a$if p_action in ('subscription.status','subscription.request') then$a$,
   $b$if p_action in ('subscription.status','subscription.request') then
    if exists(select from wow_books.members m where m.account_id=uid and m.access in ('second','none'))
       then raise exception 'ACCESS_DENIED';end if;$b$),
  ('public.wow_device_session(text,jsonb)'::regprocedure,
   $a$wow_apps.permitted(uid,'@files')$a$,
   $b$(wow_apps.permitted(uid,'@files') or wow_books.device_allowed(uid))$b$),
  ('public.wow_worker_devices(text,jsonb)'::regprocedure,
   $a$wow_apps.permitted(target,'@files')$a$,
   $b$(wow_apps.permitted(target,'@files') or wow_books.device_allowed(target))$b$),
  ('public.wow_worker_devices(text,jsonb)'::regprocedure,
   $a$wow_apps.permitted(u.id,'@files')$a$,
   $b$(wow_apps.permitted(u.id,'@files') or wow_books.device_allowed(u.id))$b$),
  ('wow_notify.payload(text,text,uuid,uuid)'::regprocedure,
   $a$r.expires_at>clock_timestamp() and wow_apps.permitted(u.id,'@files')$a$,
   $b$r.expires_at>clock_timestamp() and (wow_apps.permitted(u.id,'@files') or wow_books.device_allowed(u.id))$b$),
  ('public.wow_team_entry(text,jsonb)'::regprocedure,
   $a$'companyName',(select name from public.wow_workspaces where id=wid)$a$,
   $b$'companyName',case when wow_books.visibility(wid,target)='second' then
       (select name from wow_books.companies where workspace=wid)
       else (select name from public.wow_workspaces where id=wid) end$b$),
  ('public.wow_profile(public.wow_accounts)'::regprocedure,
   $a$'updatedAt',a.updated_at)$a$,
   $b$'updatedAt',a.updated_at) || jsonb_strip_nulls(jsonb_build_object(
    'bookAccess',nullif(wow_books.visibility(a.workspace_id,a.id),'first')))$b$),
  ('wow_apps.permitted(uuid,text)'::regprocedure,
   $a$where a.id=uid and a.deleted_at is null and ($a$,
   $b$where a.id=uid and a.deleted_at is null and
     case wow_books.visibility(a.workspace_id,a.id)
       when 'none' then false when 'second' then app='accounting' else true end and ($b$),
  ('wow_apps.role_usable(public.wow_accounts,text)'::regprocedure,
   $a$when 'accounting' then a.permissions &&$a$,
   $b$when 'accounting' then wow_books.visibility(a.workspace_id,a.id) in ('second','both') or a.permissions &&$b$)
 ) v loop
   if has_function_privilege('anon',sig,'execute') or has_function_privilege('authenticated',sig,'execute')
     then raise exception 'UNEXPECTED_BOOK_GRANTS';end if;
   src=replace(pg_get_functiondef(sig),chr(13),'');
   before_text=replace(before_text,chr(13),'');after_text=replace(after_text,chr(13),'');
   if position(after_text in src)>0 then continue;end if;
   if position(before_text in src)=0 then raise exception 'UNRECOGNIZED_BOOK_PROJECTION %',sig;end if;
   execute replace(src,before_text,after_text);
 end loop;
end $install$;

-- Ordinary employee editing must never silently reopen the first company.
create or replace function wow_books.guard_member() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if new.status='deleted' and to_jsonb(new)->>'purged_at' is not null then
   delete from wow_books.members where workspace=new.workspace_id and account_id=new.id;
 elsif exists(select from wow_books.members m where m.workspace=new.workspace_id and m.account_id=new.id
    and ((m.access in ('second','none') and (new.role<>'custom' or cardinality(new.permissions)>0))
       or (m.access<>'first' and new.role in ('owner','customer')))) then
   raise exception 'ACCESS_DENIED';
 elsif not (new.permissions @> array['finance.view','finance.edit']) and
       old.permissions @> array['finance.view','finance.edit'] then
   update wow_books.members set cross_transfer=false where workspace=new.workspace_id and account_id=new.id and cross_transfer;
 end if;
 return new;
end $$;
drop trigger if exists wow_books_guard on public.wow_accounts;
create trigger wow_books_guard before update of role,permissions,status on public.wow_accounts
 for each row execute function wow_books.guard_member();

-- A paired transfer cannot be reversed by the first book's single-entry tool.
create or replace function wow_books.guard_reversal() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if exists(select from wow_fin.journal j where j.workspace=new.workspace and j.id=new.reversed_entry
    and j.kind in ('companyTransfer','companySale','companyPurchase')) then raise exception 'INVALID_REVERSAL';end if;
 return new;
end $$;
drop trigger if exists wow_books_guard_reversal on wow_fin.journal;
create trigger wow_books_guard_reversal before insert or update of reversed_entry on wow_fin.journal
 for each row when (new.reversed_entry is not null) execute function wow_books.guard_reversal();

-- Fresh, actor-scoped post-write projection. Full balances are computed over the
-- ledger, independently of the bounded recent history sent to a phone.
create or replace function wow_books.snapshot(w uuid,u uuid,ctx jsonb,manage_only boolean) returns jsonb
 language plpgsql stable set search_path='' as $$
declare
 is_owner boolean=ctx#>>'{account,role}'='owner';
 mode text=coalesce(wow_books.visibility(w,u),'first');
 book wow_books.companies; member wow_books.members;
 visible boolean; writable boolean; can_transfer boolean;
 boxes jsonb='[]'; first_boxes jsonb='[]'; history jsonb='[]'; staff jsonb='[]';
begin
 select * into book from wow_books.companies where workspace=w;
 select * into member from wow_books.members where workspace=w and account_id=u;
 visible=book.id is not null and (is_owner or mode in ('both','second'));
 writable=visible and not manage_only and (is_owner or coalesce(member.write_second,false));
 can_transfer=writable and (is_owner or (mode='both' and member.cross_transfer and wow_fin.can(ctx,'finance.edit')));
 if visible and not manage_only then
   select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'currency',b.currency,
      'balance',round(coalesce(s.amount,0),2)::text) order by b.name,b.id),'[]') into boxes
   from wow_books.boxes b left join (select e.box,sum(e.amount) amount from wow_books.entries e
       where e.workspace=w group by e.box) s on s.box=b.id where b.workspace=w;
   select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'operationId',e.operation_id,'day',e.day,
       'box',e.box,'amount',e.amount::text,'currency',b.currency,'kind',e.kind,'paired',e.paired_entry is not null,
       'note',case when e.paired_entry is not null and can_transfer is not true then '' else e.note end)
       order by e.day desc,e.created_at desc,e.id desc),'[]') into history
   from (select * from wow_books.entries where workspace=w order by day desc,created_at desc,id desc limit 100) e
   join wow_books.boxes b on b.workspace=w and b.id=e.box;
 end if;
 if can_transfer then
   select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'name',b.profile->>'name','currency',b.currency,
     'balance',round(coalesce(s.amount,0),2)::text) order by b.profile->>'name',b.id),'[]') into first_boxes
   from wow_fin.boxes b left join (select c.box,sum(c.amount) amount from wow_fin.cash c
       where c.workspace=w group by c.box) s on s.box=b.id where b.workspace=w and (b.profile->>'active')::boolean;
 end if;
 if is_owner and visible then
   select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'username',a.username,'version',a.session_version,
      'access',coalesce(m.access,'first'),'writeSecond',coalesce(m.write_second,false),
      'transfer',coalesce(m.cross_transfer,false) and a.permissions @> array['finance.view','finance.edit'],
      'canEditFirst',a.permissions @> array['finance.view','finance.edit']) order by a.name,a.id),'[]') into staff
   from public.wow_accounts a left join wow_books.members m on m.workspace=w and m.account_id=a.id
   where a.workspace_id=w and a.role not in ('owner','customer') and a.deleted_at is null and a.status='active'
     and (a.expires_at is null or a.expires_at>now());
 end if;
 return jsonb_build_object('owner',is_owner,'first',is_owner or mode in ('first','both'),'second',visible,
   'firstName',case when (is_owner or mode in ('first','both')) and wow_fin.can(ctx,'finance.view')
     then (select name from public.wow_workspaces where id=w) end,
   'writeSecond',writable,'transfer',can_transfer,'company',case when visible then
      jsonb_build_object('id',book.id,'name',book.name,'logo',book.logo,'hidden',book.hidden,'version',book.version) end,
   'boxes',boxes,'firstBoxes',first_boxes,'entries',history,'members',staff);
end $$;

create or replace function wow_books.change_member(w uuid,u uuid,p jsonb) returns void
 language plpgsql set search_path='' as $$
declare
 target public.wow_accounts;
 desired text=p->>'access';
 can_write boolean=(p->>'writeSecond')::boolean;
 can_transfer boolean=(p->>'transfer')::boolean;
 restricted boolean=desired in ('second','none');
 prior text;
begin
 select * into target from public.wow_accounts where id=(p->>'accountId')::uuid and workspace_id=w
   and role not in ('owner','customer') and deleted_at is null and status='active'
   and (expires_at is null or expires_at>now()) for update;
 if not found then raise exception 'ACCESS_DENIED';end if;
 if p->>'version' is distinct from target.session_version::text then raise exception 'CONFLICT';end if;
 if desired is null or desired not in ('first','second','both','none') or
   jsonb_typeof(p->'writeSecond') is distinct from 'boolean' or jsonb_typeof(p->'transfer') is distinct from 'boolean'
   or (can_write and desired not in ('second','both')) then raise exception 'INVALID_FINANCE_INPUT';end if;
 if can_transfer and (not can_write or desired<>'both' or not target.permissions @> array['finance.view','finance.edit'])
   then raise exception 'ACCESS_DENIED';end if;

 select m.access into prior from wow_books.members m where m.workspace=w and m.account_id=target.id;
 insert into wow_books.members(workspace,account_id,access,write_second,cross_transfer)
   values(w,target.id,desired,can_write,can_transfer)
   on conflict(workspace,account_id) do update set access=excluded.access,
     write_second=excluded.write_second,cross_transfer=excluded.cross_transfer;
 -- Entering a restricted company revokes all old capabilities. Returning to
 -- first grants only viewing. Never resurrect previous manager privileges.
 update public.wow_accounts set
   role=case when restricted then 'custom' else role end,
   permissions=case when restricted then '{}'::text[] when prior in ('second','none') then array['finance.view'] else permissions end,
   session_version=session_version+1 where workspace_id=w and id=target.id;
 update public.wow_sessions set closed_at=now() where account_id=target.id and closed_at is null;
 insert into public.wow_audit(workspace_id,actor_id,target_id,action,details)
   values(w,u,target.id::text,'books.grant',jsonb_build_object('access',desired,'writeSecond',can_write,'transfer',can_transfer));
end $$;

create or replace function wow_books.post(w uuid,u uuid,cmd uuid,act text,p jsonb,can_cross boolean) returns void
 language plpgsql set search_path='' as $$
declare
 d date=wow_fin.day(p->>'day');
 amount_in numeric=wow_fin.num(p->>'amount');
 memo text=coalesce(p->>'note','');
 src text=p->>'fromBox'; dst text=p->>'toBox'; source_book text=p->>'fromBook'; dest_book text=p->>'toBook';
 src_cur text; dst_cur text; paired uuid; key_type text;
 trade boolean=coalesce(p->'trade'='true'::jsonb,false);
begin
 if d is null or d<date '1900-01-01' or p->>'day' is distinct from to_char(d,'YYYY-MM-DD')
    or jsonb_typeof(p->'amount') is distinct from 'string' or p->>'amount' !~ '^(0|[1-9][0-9]{0,9})([.][0-9]{1,2})?$'
    or amount_in is null or amount_in<=0 or length(memo)>300 or memo ~ '[[:cntrl:]]'
    then raise exception 'INVALID_FINANCE_INPUT';end if;
 if act in ('books.sale','books.purchase') then
   if not exists(select from wow_books.boxes where workspace=w and id=(p->>'box')::uuid) then raise exception 'INVALID_CASHBOX';end if;
   if act='books.purchase' and (select coalesce(sum(e.amount),0) from wow_books.entries e
      where e.workspace=w and e.box=(p->>'box')::uuid)<amount_in then raise exception 'INVALID_INSUFFICIENT_BALANCE';end if;
   insert into wow_books.entries(workspace,operation_id,box,day,kind,amount,note)
     values(w,cmd,(p->>'box')::uuid,d,split_part(act,'.',2),case when act='books.sale' then amount_in else -amount_in end,memo);
   return;
 end if;

 if (p ? 'trade' and jsonb_typeof(p->'trade')<>'boolean') or (trade and source_book=dest_book)
   then raise exception 'INVALID_FINANCE_INPUT';end if;
 if act<>'books.transfer' or src is null or dst is null or source_book is null or dest_book is null
   or source_book not in ('first','second') or dest_book not in ('first','second')
   or (source_book=dest_book and (source_book='first' or src::uuid=dst::uuid))
   then raise exception 'INVALID_CASHBOX';end if;
 if source_book<>dest_book and can_cross is not true then raise exception 'ACCESS_DENIED';end if;
 if source_book='first' then src_cur=wow_fin.box_currency(w,src);
 else select b.currency into src_cur from wow_books.boxes b where b.workspace=w and b.id=src::uuid;end if;
 if dest_book='first' then dst_cur=wow_fin.box_currency(w,dst);
 else select b.currency into dst_cur from wow_books.boxes b where b.workspace=w and b.id=dst::uuid;end if;
 if src_cur is null or src_cur is distinct from dst_cur then raise exception 'INVALID_CASHBOX';end if;
 if source_book='second' and (select coalesce(sum(e.amount),0) from wow_books.entries e
    where e.workspace=w and e.box=src::uuid)<amount_in then raise exception 'INVALID_INSUFFICIENT_BALANCE';end if;

 if source_book<>dest_book then
   -- wow_actor has the same exclusive workspace lock as the finance service.
   -- The first side contains only the local movement, no private counterparty data.
   paired=gen_random_uuid();
   key_type=case when not trade then 'companyTransfer' when source_book='first' then 'companyPurchase' else 'companySale' end;
   perform wow_fin.post(w,u,paired,'finance',key_type,d,jsonb_build_object('reference',key_type),
     jsonb_build_array(jsonb_build_object('box',case when source_book='first' then src else dst end,
         'amount',case when source_book='first' then -amount_in else amount_in end)));
 end if;
 if source_book='second' then
   insert into wow_books.entries(workspace,operation_id,box,day,kind,amount,note,paired_entry)
     values(w,cmd,src::uuid,d,case when trade then 'purchase' else 'transfer' end,-amount_in,memo,paired);
 end if;
 if dest_book='second' then
   insert into wow_books.entries(workspace,operation_id,box,day,kind,amount,note,paired_entry)
     values(w,cmd,dst::uuid,d,case when trade then 'sale' else 'transfer' end,amount_in,memo,paired);
 end if;
end $$;

create or replace function public.wow_books_service(p_action text,p_data jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 u uuid=(p_data->>'userId')::uuid; sid uuid=(p_data->>'sessionId')::uuid;
 ctx jsonb; w uuid; manage_only boolean=coalesce(p_data->'manageOnly'='true'::jsonb,false); is_owner boolean; member wow_books.members; book wow_books.companies;
 cmd uuid=(p_data->>'commandId')::uuid; old wow_books.receipts; fp bytea;
 label text=btrim(p_data->>'name'); image text=coalesce(p_data->>'logo','');
begin
 if p_action is null or p_action not in ('books.read','books.create','books.profile','books.grant','books.box','books.sale','books.purchase','books.transfer')
   then raise exception 'INVALID_FINANCE_INPUT';end if;
 perform wow_apps.require_access(u,'accounting');
 if manage_only then
   perform wow_apps.require_access(u,'management');
   if p_action not in ('books.read','books.create','books.profile','books.grant') then raise exception 'ACCESS_DENIED';end if;
 end if;
 ctx=public.wow_actor(u,sid,(p_data->>'expectedSessionVersion')::bigint,true,p_action<>'books.read');
 w=(ctx->>'workspaceId')::uuid;
 is_owner=ctx#>>'{account,role}'='owner';
 if (manage_only and not is_owner) or w is null or ctx#>>'{account,role}'='customer' then raise exception 'ACCESS_DENIED';end if;
 if p_action='books.read' then return wow_books.snapshot(w,u,ctx,manage_only);end if;
 select * into book from wow_books.companies where workspace=w;
 if not is_owner then
   if p_action in ('books.create','books.profile','books.grant') or book.hidden or book.id is null then raise exception 'ACCESS_DENIED';end if;
   select * into member from wow_books.members where workspace=w and account_id=u;
   if not found or not member.write_second or member.access not in ('second','both') then raise exception 'ACCESS_DENIED';end if;
 end if;
 if cmd is null then raise exception 'INVALID_COMMAND_ID';end if;
 fp=sha256(convert_to((p_data-array['userId','sessionId','expectedSessionVersion','commandId'])::text,'UTF8'));
 select * into old from wow_books.receipts r where r.workspace=w and r.command_id=cmd;
 if found then
   if old.actor<>u or old.action<>p_action or old.fingerprint<>fp then raise exception 'IDEMPOTENCY_MISMATCH';end if;
   return wow_books.snapshot(w,u,ctx,manage_only);
 end if;
 if p_action in ('books.create','books.profile','books.box') and
    (jsonb_typeof(p_data->'name') is distinct from 'string' or length(label) not between 1 and 100 or label ~ '[[:cntrl:]]')
    then raise exception 'INVALID_FINANCE_INPUT';end if;
 if p_action in ('books.create','books.profile') then
   if jsonb_typeof(p_data->'hidden') is distinct from 'boolean' or jsonb_typeof(p_data->'logo') is distinct from 'string'
      or length(image)>131072 or (image<>'' and image !~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$')
      then raise exception 'INVALID_FINANCE_INPUT';end if;
   if p_action='books.create' then
     if book.id is not null then raise exception 'CONFLICT';end if;
     insert into wow_books.companies(workspace,name,logo,hidden) values(w,label,image,(p_data->>'hidden')::boolean);
   else
     if book.id is null or p_data->>'version' is distinct from book.version::text then raise exception 'CONFLICT';end if;
     update wow_books.companies set name=label,logo=image,hidden=(p_data->>'hidden')::boolean,version=version+1 where workspace=w;
   end if;
   update public.wow_workspaces set control_revision=control_revision+1 where id=w;
 elsif book.id is null then raise exception 'CONFLICT';end if;
 insert into wow_books.receipts(workspace,command_id,actor,action,fingerprint) values(w,cmd,u,p_action,fp);
 if p_action='books.grant' then
   perform wow_books.change_member(w,u,p_data);
 elsif p_action='books.box' then
   if not wow_fin.cash_currency(p_data->>'currency') then raise exception 'INVALID_CASHBOX';end if;
   insert into wow_books.boxes(workspace,name,currency) values(w,label,p_data->>'currency') on conflict do nothing;
   if not found then raise exception 'CONFLICT';end if;
 elsif p_action in ('books.sale','books.purchase','books.transfer') then
   perform wow_books.post(w,u,cmd,p_action,p_data,is_owner or
     (member.access='both' and member.cross_transfer and wow_fin.can(ctx,'finance.edit')));
 end if;
 return wow_books.snapshot(w,u,ctx,manage_only);
end $$;
revoke all on all functions in schema wow_books from public,anon,authenticated,service_role;
revoke all on function public.wow_books_service(text,jsonb),public.wow_books_scope(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wow_books_service(text,jsonb),public.wow_books_scope(uuid,uuid) to service_role;
commit;
