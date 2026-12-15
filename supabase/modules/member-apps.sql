-- One company identity, three application entrances. Both layers can only restrict.
begin;
create table if not exists wow_apps.member_limits(
  workspace_id uuid not null references public.wow_workspaces on delete cascade,
  account_id uuid not null references public.wow_accounts on delete cascade,
  founder_denied text[] not null default '{}',
  owner_denied text[] not null default '{}',
  revision bigint not null default 1,
  changed_at timestamptz not null default now(), changed_by uuid not null,
  primary key(workspace_id,account_id),
  check(founder_denied <@ array['chat','showroom','accounting'] and owner_denied <@ array['chat','showroom','accounting'])
);
alter table wow_apps.member_limits enable row level security;
revoke all on wow_apps.member_limits from public,anon,authenticated,service_role;

create or replace function wow_apps.permitted(uid uuid,app text)
returns boolean language sql stable set search_path='' as $$
 select exists(
   select 1 from public.wow_accounts a
   left join wow_apps.member_limits m on m.workspace_id=a.workspace_id and m.account_id=a.id
   where a.id=uid and a.deleted_at is null and (
     select case when app='@offline' then bool_and(pass) else bool_or(pass) end
     from (
       select wow_apps.allowed(a.workspace_id,a.role,k)
          and not k=any(coalesce(m.founder_denied,'{}'))
          and (a.role='owner' or not k=any(coalesce(m.owner_denied,'{}'))) as pass
       from unnest(case
         when app in ('@offline','@files') then array['mark','showroom','accounting','chat']
         when app='@business' then array['mark','showroom','accounting']
         else array[app] end) as keys(k)
     ) access_paths
   ))
$$;

-- Keep the existing projections and associated module guards intact on upgrade.
do $migration$
declare item record; original text; updated text;
begin
 for item in select * from (values
   ('public.wow_identity(uuid,jsonb)', $a$wow_apps.allowed(wid,p_context#>>'{account,role}',c.app_id)$a$,'wow_apps.permitted(p_user,c.app_id)'),
   ('wow_mail.can(jsonb,text)',$a$wow_apps.allowed((ctx->>'workspaceId')::uuid,ctx#>>'{account,role}','showroom')$a$,$b$wow_apps.permitted((ctx#>>'{account,id}')::uuid,'showroom')$b$),
   ('wow_collab.eligible(public.wow_accounts)','wow_apps.allowed(a.workspace_id,a.role,','wow_apps.permitted(a.id,'),
   ('wow_collab.production_staff(public.wow_accounts,uuid)','wow_apps.allowed(wid,a.role,','wow_apps.permitted(a.id,'),
   ('wow_pf.eligible(public.wow_accounts)','wow_apps.allowed(a.workspace_id,a.role,','wow_apps.permitted(a.id,'),
   ('wow_chat_rules.eligible(public.wow_accounts,uuid,text,text)','wow_apps.allowed(w,a.role,','wow_apps.permitted(a.id,'),
   ('wow_chat_rules.dispatch(uuid,uuid,uuid,text,jsonb,jsonb)','wow_apps.allowed(w,a.role,','wow_apps.permitted(a.id,')
 ) as changes(sig,old_call,new_call)
 loop
   -- Production may be installed later. Its own migration also binds the accounting gate.
   if to_regprocedure(item.sig) is null and (item.sig like 'wow_chat_rules.%' or item.sig like 'wow_pf.%'
     or item.sig='wow_collab.production_staff(public.wow_accounts,uuid)') then continue;end if;
   original:=pg_get_functiondef(item.sig::regprocedure);
   updated:=replace(original,item.old_call,item.new_call);
   if updated=original and position(item.new_call in original)=0 then raise exception 'Unexpected permission projection %',item.sig;end if;
   if updated<>original then execute updated;end if;
 end loop;
end $migration$;

create or replace function wow_apps.role_usable(a public.wow_accounts,app text)
returns boolean language sql stable set search_path='' as $$
  select coalesce(a.role='owner' or case app
      when 'chat' then 'chat.view'=any(a.permissions)
      when 'showroom' then a.permissions && array['customers.view','products.view','invoices.view','gallery.view']
      when 'accounting' then a.permissions && array['finance.view','payments.view','manufacturing.view',
        'costs.view','reports.view','tasks.view','purchasing.view','payroll.view','metals.view',
        'materials.view','settings.view','server.view']
      else true end,false)
$$;

create or replace function wow_apps.member_row(a public.wow_accounts,is_founder boolean)
returns jsonb language sql stable set search_path='' as $$
 with policy as (
   select coalesce(m.founder_denied,'{}') as admin,
     case when a.role='owner' then '{}' else coalesce(m.owner_denied,'{}') end as staff,
     coalesce(m.revision,0) as rev,
     array(select k from unnest(array['chat','showroom','accounting']) as t(k)
       where not wow_apps.allowed(a.workspace_id,a.role,k)) as blocked,
     array(select k from unnest(array['chat','showroom','accounting']) as t(k)
       where not wow_apps.role_usable(a,k)) as missing
   from (values(1)) seed(n) left join wow_apps.member_limits m on m.workspace_id=a.workspace_id and m.account_id=a.id
 )
 select jsonb_build_object('id',a.id,'name',a.name,'username',a.username,'role',a.role,
   'active',a.status='active' and (a.expires_at is null or a.expires_at>now()),
   'denied',case when is_founder then admin else staff end,
   'locked',case when is_founder then blocked else blocked||admin end,
   'missing',missing,'ownerDenied',staff,
   'version',md5(jsonb_build_array(a.workspace_id,a.id,a.role,a.updated_at,rev,blocked,missing,is_founder)::text))
 from policy
$$;

create or replace function wow_apps.manage_members(p_user uuid,p_session uuid,p_workspace uuid,p_account uuid,
 p_denied text[],p_version text,p_offset integer,is_founder boolean)
returns jsonb language plpgsql set search_path='' as $$
declare ctx jsonb; target public.wow_accounts; prior jsonb; total integer; rows jsonb;
begin
 if p_workspace is null or p_offset is null or p_offset not between 0 and 1000000 or
    (p_account is not null and p_offset<>0) or (p_denied is null)<>(p_version is null) or
    (p_denied is not null and (p_account is null or p_version !~ '^[0-9a-f]{32}$' or cardinality(p_denied)>3 or
      not (p_denied <@ array['chat','showroom','accounting']) or cardinality(p_denied)<>(select count(distinct v) from unnest(p_denied) as t(v))))
 then raise exception 'INVALID_INPUT';end if;
 if p_denied is not null then
   perform pg_advisory_xact_lock(hashtextextended('wow-apps/'||p_workspace::text,0));
 end if;
 if is_founder then
   perform public.wow_platform_require(p_user,p_session);
   if p_denied is null then perform from public.wow_workspaces where id=p_workspace for share;
   else perform from public.wow_workspaces where id=p_workspace for update;end if;
   if not found then raise exception 'COMPANY_NOT_FOUND';end if;
 else
   ctx:=public.wow_actor(p_user,p_session,null,true,p_denied is not null);
   if (ctx->>'workspaceId')::uuid is distinct from p_workspace or ctx#>>'{account,role}' is distinct from 'owner'
      or not exists(select from public.wow_accounts where id=p_user and workspace_id=p_workspace and role='owner' and deleted_at is null)
   then raise exception 'ACCESS_DENIED';end if;
 end if;
 if p_account is not null then
   select * into target from public.wow_accounts where workspace_id=p_workspace and id=p_account and deleted_at is null
     and role<>'customer' and (is_founder or role<>'owner') for share;
   if not found then raise exception 'ACCESS_DENIED';end if;
   if p_denied is not null then
     prior:=wow_apps.member_row(target,is_founder);
     if prior->>'version' is distinct from p_version then raise exception 'CONFLICT';end if;
     -- Locked toggles keep their previous values even if a caller submits a new array.
     if exists(select from jsonb_array_elements_text(prior->'locked') b(k)
       where ((prior->'denied') ? b.k) is distinct from (b.k=any(p_denied))) then raise exception 'ACCESS_DENIED';end if;
     insert into wow_apps.member_limits as m(workspace_id,account_id,founder_denied,owner_denied,changed_by)
       values(p_workspace,p_account,case when is_founder then p_denied else '{}' end,
         case when is_founder then '{}' else p_denied end,p_user)
     on conflict(workspace_id,account_id) do update set
       founder_denied=case when is_founder then p_denied else m.founder_denied end,
       owner_denied=case when is_founder then m.owner_denied else p_denied end,
       changed_at=now(),changed_by=p_user,revision=m.revision+1;
     update public.wow_workspaces set control_revision=control_revision+1 where id=p_workspace;
     if p_denied && array['chat','accounting'] and to_regprocedure('wow_pf.prune(uuid,uuid)') is not null then
       perform wow_pf.prune(p_workspace,p_account);
     end if;
   end if;
   return jsonb_build_object('workspaceId',p_workspace,'total',1,'members',jsonb_build_array(wow_apps.member_row(target,is_founder)));
 end if;
 select count(*) into total from public.wow_accounts a where a.workspace_id=p_workspace and a.deleted_at is null
   and a.role<>'customer' and (is_founder or a.role<>'owner');
 select coalesce(jsonb_agg(wow_apps.member_row(page.a,is_founder) order by page.pos),'[]') into rows
 from (select a,row_number() over (order by (a.role='owner') desc,a.name,a.id) pos
   from public.wow_accounts a where a.workspace_id=p_workspace and a.deleted_at is null
   and a.role<>'customer' and (is_founder or a.role<>'owner') order by pos limit 30 offset p_offset) page;
 return jsonb_build_object('workspaceId',p_workspace,'total',total,'members',rows);
end $$;

create or replace function public.wow_platform_member_apps(p_user uuid,p_session uuid,p_workspace uuid,
 p_account uuid default null,p_denied text[] default null,p_version text default null,p_offset integer default 0)
returns jsonb language sql security definer set search_path='' as $$
 select wow_apps.manage_members(p_user,p_session,p_workspace,p_account,p_denied,p_version,p_offset,true)
$$;
create or replace function public.wow_owner_member_apps(p_user uuid,p_session uuid,p_workspace uuid,
 p_account uuid default null,p_denied text[] default null,p_version text default null,p_offset integer default 0)
returns jsonb language sql security definer set search_path='' as $$
 select wow_apps.manage_members(p_user,p_session,p_workspace,p_account,p_denied,p_version,p_offset,false)
$$;
revoke all on all functions in schema wow_apps from public,anon,authenticated,service_role;
revoke all on function public.wow_platform_member_apps(uuid,uuid,uuid,uuid,text[],text,integer),
 public.wow_owner_member_apps(uuid,uuid,uuid,uuid,text[],text,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_member_apps(uuid,uuid,uuid,uuid,text[],text,integer),
 public.wow_owner_member_apps(uuid,uuid,uuid,uuid,text[],text,integer) to service_role;
commit;
