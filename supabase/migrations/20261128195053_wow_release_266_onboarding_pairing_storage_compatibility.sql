set local lock_timeout='5s';
set local statement_timeout='60s';
-- Release 266: modules/founder-activation.sql

create table if not exists public.wow_owner_approval_requests(
 workspace_id uuid primary key references public.wow_workspaces(id),
 owner_id uuid not null unique references public.wow_accounts(id),
 requested_at timestamptz not null default now(),
 approved_at timestamptz, approved_by uuid references public.wow_platform_owners(user_id),
 check ((approved_at is null)=(approved_by is null))
);
alter table public.wow_owner_approval_requests enable row level security;
revoke all on public.wow_owner_approval_requests from public,anon,authenticated;
create table if not exists public.wow_owner_approval_receipts(
 token_hash text primary key check(token_hash ~ '^[0-9a-f]{64}$'),
 owner_id uuid not null references public.wow_owner_approval_requests(owner_id) on delete cascade,
 expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.wow_owner_approval_receipts enable row level security;
revoke all on public.wow_owner_approval_receipts from public,anon,authenticated;
create index if not exists wow_owner_receipt_expiry on public.wow_owner_approval_receipts(expires_at);
-- Install the approval gate in the same transaction that consumes the invitation.
-- Existing installations bootstrapped outside the company control panel keep their setup flow.
create or replace function public.wow_pending_owner_status() returns trigger
language plpgsql set search_path='' as $$
begin
 new.status='suspended';
 return new;
end $$;
revoke all on function public.wow_pending_owner_status() from public,anon,authenticated;
drop trigger if exists wow_pending_owner_status on public.wow_accounts;
create trigger wow_pending_owner_status before insert on public.wow_accounts for each row
 when(new.role='owner' and new.id::text=current_setting('wow.pending_owner_id',true))
 execute function public.wow_pending_owner_status();
create or replace function public.wow_stage_owner_approval() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.wow_platform_company_audit where workspace_id=new.workspace_id and action in ('created','invite_reissued')) then
  if not exists(select from public.wow_accounts where id=new.used_by and workspace_id=new.workspace_id and role='owner' and status='suspended') then
   raise exception 'INVALID_REQUEST';
  end if;
  insert into public.wow_owner_approval_requests(workspace_id,owner_id) values(new.workspace_id,new.used_by);
 end if;
 return new;
end $$;
revoke all on function public.wow_stage_owner_approval() from public,anon,authenticated;
drop trigger if exists wow_stage_owner_approval on public.wow_setup_claims;
create trigger wow_stage_owner_approval after update of used_at on public.wow_setup_claims
 for each row when(old.used_at is null and new.used_at is not null) execute function public.wow_stage_owner_approval();
create or replace function public.wow_owner_enrollment(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;prior record;
begin
 if p_action='approval.login' then
  select a.login_email into prior from public.wow_owner_approval_requests r
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   join public.wow_workspaces w on w.id=r.workspace_id
   where r.owner_id=(p_data->>'userId')::uuid and r.workspace_id=(p_data->>'workspaceId')::uuid
    and r.approved_at is null and w.status='active' and a.role='owner' and a.status='suspended' and a.deleted_at is null;
  if found then return jsonb_build_object('email',prior.login_email);end if;
  return '{}';
 elsif p_action='approval.issue' then
  delete from public.wow_owner_approval_receipts where expires_at<=now();
  insert into public.wow_owner_approval_receipts(token_hash,owner_id)
   select p_data->>'tokenHash',owner_id from public.wow_owner_approval_requests
   where owner_id=(p_data->>'userId')::uuid and workspace_id=(p_data->>'workspaceId')::uuid
   on conflict(token_hash) do nothing;
  return '{}';
 elsif p_action='approval.status' then
  select r.approved_at,a.status into prior from public.wow_owner_approval_receipts t
   join public.wow_owner_approval_requests r on r.owner_id=t.owner_id
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   join public.wow_workspaces w on w.id=r.workspace_id
   where t.token_hash=p_data->>'tokenHash' and t.expires_at>now() and r.workspace_id=(p_data->>'workspaceId')::uuid
    and w.status='active' and a.role='owner' and a.deleted_at is null and (a.expires_at is null or a.expires_at>now());
  if found and prior.approved_at is null and prior.status='suspended' then return jsonb_build_object('state','pending');end if;
  if found and prior.approved_at is not null and prior.status='active' then return jsonb_build_object('state','approved');end if;
  raise exception 'AUTH_REQUIRED';
 elsif p_action='setup.inspect' then
  -- A lost response can be retried with the original invite, username and password.
  select c.workspace_id,a.id,a.login_email,(r.approved_at is null) pending into prior
   from public.wow_setup_claims c join public.wow_owner_approval_requests r on r.workspace_id=c.workspace_id and r.owner_id=c.used_by
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id
   where c.token_hash=p_data->>'claimHash' and c.used_at is not null and c.expires_at>now()
    and a.username=p_data->>'username' and a.role='owner' and a.deleted_at is null;
  if found then return jsonb_build_object('workspaceId',prior.workspace_id,'enrolledUser',prior.id,'email',prior.login_email,'pendingApproval',prior.pending);end if;
 elsif p_action='setup.claim' then
  if exists(select 1 from public.wow_platform_company_audit where workspace_id=(p_data->>'workspaceId')::uuid and action in ('created','invite_reissued')) then
   perform set_config('wow.pending_owner_id',p_data->>'userId',true);
  end if;
 else raise exception 'ACCESS_DENIED';
 end if;
 result=public.wow_service(p_action,p_data);
 if p_action='setup.claim' and exists(select 1 from public.wow_owner_approval_requests
  where workspace_id=(result->>'workspaceId')::uuid and owner_id=(p_data->>'userId')::uuid and approved_at is null) then
  return result || jsonb_build_object('pendingApproval',true);
 end if;
 return result;
end $$;
revoke all on function public.wow_owner_enrollment(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_owner_enrollment(text,jsonb) to service_role;
create table if not exists public.wow_owner_recovery_requests(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.wow_workspaces(id),
 owner_id uuid not null references public.wow_accounts(id),session_version bigint not null,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 minutes',consumed_at timestamptz
);
create index if not exists wow_owner_recovery_scope on public.wow_owner_recovery_requests(workspace_id,created_at);
alter table public.wow_owner_recovery_requests enable row level security;
revoke all on public.wow_owner_recovery_requests from public,anon,authenticated;
create or replace function public.wow_founder_activation(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid=(p_data->>'workspaceId')::uuid;w public.wow_workspaces%rowtype;a public.wow_accounts%rowtype;c public.wow_setup_claims%rowtype;
 expiry timestamptz;mail text;rid uuid;digest text;can_recover boolean;r public.wow_owner_approval_requests%rowtype;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action='company.reissue' then
  -- Match setup.claim lock order: claim(s) first, then the workspace.
  perform 1 from public.wow_setup_claims where workspace_id=wid and used_at is null order by token_hash for update;
 end if;
 select * into w from public.wow_workspaces where id=wid for update;
 if w.id is null then raise exception 'COMPANY_NOT_FOUND';end if;
 select * into a from public.wow_accounts where workspace_id=wid and role='owner' and deleted_at is null order by created_at limit 1;
 select * into r from public.wow_owner_approval_requests where workspace_id=wid and owner_id=a.id;
 select * into c from public.wow_setup_claims where workspace_id=wid and used_at is null order by expires_at desc limit 1;
 select lower(u.email) into mail from auth.users u where u.id=a.id and lower(u.email)=lower(a.login_email) and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()) and u.email not ilike '%@wow.invalid';
 can_recover=mail is not null and w.status='active' and a.status='active' and (a.expires_at is null or a.expires_at>now()) and not exists(select from public.wow_platform_owners where user_id=a.id and active)
  and (select count(*) from public.wow_accounts where workspace_id=wid and role='owner' and deleted_at is null)=1;
 if p_action='company.activation' then
  if r.owner_id is not null and r.approved_at is null and a.status='suspended' and (a.expires_at is null or a.expires_at>now()) then
   return jsonb_build_object('state','awaiting_approval','ownerId',a.id,'name',a.name,'username',a.username,'requestedAt',r.requested_at,'canApprove',w.status='active' and a.status='suspended');
  end if;
  return jsonb_build_object('state',case
   when a.expires_at<=now() then 'owner_expired'
   when a.status='suspended' then 'owner_suspended'
   when a.status in ('revoked','deleted') then 'owner_unavailable'
   when a.status='active' then 'active'
   when exists(select from public.wow_accounts where workspace_id=wid) then 'owner_unavailable'
   when c.token_hash is null then 'unissued'
   when c.expires_at<=now() then 'expired' else 'pending' end,'expiresAt',case when a.id is null then c.expires_at end,'canRecover',can_recover);
 elsif p_action='company.approveOwner' then
  if r.owner_id is null or r.owner_id is distinct from (p_data->>'ownerId')::uuid or w.status<>'active' or a.expires_at<=now() then raise exception 'ACCESS_DENIED';end if;
  if r.approved_at is null then
   update public.wow_accounts set status='active',session_version=session_version+1,updated_at=now()
    where id=r.owner_id and workspace_id=wid and role='owner' and status='suspended' and deleted_at is null and (expires_at is null or expires_at>now())
     and exists(select from auth.users u where u.id=r.owner_id and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()));
   if not found then raise exception 'ACCESS_DENIED';end if;
   update public.wow_owner_approval_requests set approved_at=now(),approved_by=p_user where workspace_id=wid;
   insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'owner_approved');
  elsif a.status<>'active' then raise exception 'ACCESS_DENIED';
  end if;
  return jsonb_build_object('state','active');
 elsif p_action='company.reissue' then
  if w.status<>'active' or exists(select from public.wow_accounts where workspace_id=wid) then raise exception 'ALREADY_CONFIGURED';end if;
  digest=p_data->>'claimHash';expiry=(p_data->>'expiresAt')::timestamptz;
  if digest is null or digest !~ '^[a-f0-9]{64}$' or expiry is null or expiry<=now() or expiry>now()+interval '61 minutes' then raise exception 'INVALID_REQUEST';end if;
  if c.token_hash=digest and c.expires_at>now() then return jsonb_build_object('workspaceId',wid,'expiresAt',c.expires_at);end if;
  update public.wow_setup_claims set expires_at=now() where workspace_id=wid and used_at is null and expires_at>now();
  insert into public.wow_setup_claims(token_hash,workspace_id,expires_at) values(digest,wid,expiry);
  insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'invite_reissued');
  return jsonb_build_object('workspaceId',wid,'expiresAt',expiry);
 elsif p_action='company.recover' then
  if not can_recover or p_data->'confirmed' is distinct from 'true'::jsonb then raise exception 'ACCESS_DENIED';end if;
  if exists(select from public.wow_owner_recovery_requests where workspace_id=wid and created_at>now()-interval '5 minutes') then raise exception 'RATE_LIMITED';end if;
  update public.wow_owner_recovery_requests set consumed_at=now() where workspace_id=wid and consumed_at is null;
  insert into public.wow_owner_recovery_requests(workspace_id,owner_id,session_version) values(wid,a.id,a.session_version) returning id into rid;
  insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'owner_recovery_requested');
  return jsonb_build_object('requestId',rid,'email',mail);
 end if;
 raise exception 'ACCESS_DENIED';
end $$;
create or replace function public.wow_owner_recovery_consume(p_request uuid,p_owner uuid,p_email text) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.wow_owner_recovery_requests%rowtype;
begin
 select * into r from public.wow_owner_recovery_requests where id=p_request and owner_id=p_owner and consumed_at is null and expires_at>now() for update;
 if not found then return false;end if;
 update public.wow_accounts a set session_version=a.session_version+1 where a.id=p_owner and a.workspace_id=r.workspace_id and a.session_version=r.session_version and a.status='active' and a.role='owner' and a.deleted_at is null and lower(a.login_email)=lower(p_email) and (a.expires_at is null or a.expires_at>now())
 and exists(select from public.wow_workspaces where id=r.workspace_id and status='active') and exists(select from auth.users u where u.id=p_owner and lower(u.email)=lower(a.login_email) and u.email_confirmed_at is not null and u.email not ilike '%@wow.invalid' and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()))
 and not exists(select from public.wow_platform_owners where user_id=p_owner and active);
 if not found then return false;end if;
 update public.wow_sessions set closed_at=now() where account_id=p_owner and closed_at is null;
 update public.wow_owner_recovery_requests set consumed_at=now() where id=r.id;
 return true;
end $$;
revoke all on function public.wow_founder_activation(uuid,uuid,text,jsonb),public.wow_owner_recovery_consume(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.wow_founder_activation(uuid,uuid,text,jsonb),public.wow_owner_recovery_consume(uuid,uuid,text) to service_role;
-- Release 266: modules/company-storage-folders.sql

create schema if not exists wow_storage_company;
revoke all on schema wow_storage_company from public,anon,authenticated;
-- S3-compatible object keys are ASCII. Keep the original display name in wow_workspaces.
create or replace function wow_storage_company.slug(display_name text) returns text
language plpgsql immutable strict set search_path='' as $slug$
declare
 label text:=normalize(display_name,NFKD);
 pair text[];
begin
 foreach pair slice 1 in array array[
   ['حسين','Hussein'],['الجاسم','al-Jassem'],['محمد','Mohammad'],['مارك','Mark'],['ربوت','Robot'],['روبوت','Robot'],
   ['ش','sh'],['خ','kh'],['غ','gh'],['ث','th'],['ذ','dh'],['ظ','z'],['ؤ','w'],['ئ','y'],['ة','a'],
   ['ß','ss'],['Æ','AE'],['æ','ae'],['Œ','OE'],['œ','oe'],['ı','i'],['Ł','L'],['ł','l']
 ] loop label:=replace(label,pair[1],pair[2]);end loop;
 label:=translate(label,'ابتجحدرزسصضطعفقكلمنهويىء','abtjhdrzssdtafqklmnhwyaa');
 -- Remove canonical combining marks after decomposing accented Turkish and European letters.
 label:=regexp_replace(label,U&'[\0300-\036f\064b-\065f\0670]','','g');
 label:=trim(both '-' from regexp_replace(label,'[^a-zA-Z0-9]+','-','g'));
 return coalesce(nullif(rtrim(left(label,80),'-'),''),'Company');
end $slug$;
create or replace function wow_storage_company.folder_key(wid uuid, display_name text) returns text
language sql immutable strict set search_path='' as $$
 select 'companies/'||wow_storage_company.slug(display_name)||'--'||wid::text
$$;
create table if not exists wow_storage_company.folder_history(
 folder text primary key,
 workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
 activated_at timestamptz not null default now()
);
create index if not exists wow_storage_company_folder_owner on wow_storage_company.folder_history(workspace_id,folder);
alter table wow_storage_company.folder_history enable row level security;
revoke all on wow_storage_company.folder_history from public,anon,authenticated;
create or replace function wow_storage_company.remember() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into wow_storage_company.folder_history(folder,workspace_id) values(wow_storage_company.folder_key(new.id,new.name),new.id)
 on conflict(folder) do update set activated_at=now();
 return new;
end $$;
drop trigger if exists wow_remember_storage_folder on public.wow_workspaces;
create trigger wow_remember_storage_folder after insert or update of name on public.wow_workspaces
for each row execute function wow_storage_company.remember();
insert into wow_storage_company.folder_history(folder,workspace_id)
select wow_storage_company.folder_key(id,name),id from public.wow_workspaces on conflict(folder) do nothing;
create or replace function wow_storage_company.folder(wid uuid) returns text
language sql stable set search_path='' as $$
 select wow_storage_company.folder_key(id,name) from public.wow_workspaces where id=wid
$$;
create or replace function wow_storage_company.folders(wid uuid) returns setof text
language sql stable set search_path='' as $$
 select folder from wow_storage_company.folder_history where workspace_id=wid
$$;
create or replace function wow_storage_company.owner(path text) returns uuid
language plpgsql immutable strict set search_path='' as $$
declare
 parts text[]:=string_to_array(path,'/');
 wid text;
 outer_id text;
 uuid_pattern constant text:='^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
begin
 if length(path)>1024 or path~'[[:cntrl:]]' or strpos(path,chr(92))>0 or parts && array['','.','..'] then return null;end if;
 if parts[1]='companies' then
   if cardinality(parts)<3 or parts[2]!~'^[a-zA-Z0-9][a-zA-Z0-9_-]{0,100}--[0-9a-f-]{36}$' then return null;end if;
   outer_id:=right(parts[2],36);
   if outer_id!~uuid_pattern then return null;end if;
   parts:=parts[3:cardinality(parts)];
   if parts=array['.keep'] then return outer_id::uuid;end if;
 end if;
 if cardinality(parts)>=3 and parts[1] in ('chat','files') then wid:=parts[2];
 elsif cardinality(parts)>=2 then wid:=parts[1];
 else return null;end if;
 if wid!~uuid_pattern or (outer_id is not null and outer_id<>wid) then return null;end if;
 return wid::uuid;
end $$;
create or replace function wow_storage_company.canonical(path text) returns text
language sql immutable strict set search_path='' as $$
 select case when wow_storage_company.owner(path) is null then null
   when starts_with(path,'companies/') then nullif(substr(path,length(split_part(path,'/',2))+12),'.keep')
   else path end
$$;
create or replace function public.wow_company_storage_resolve(p_path text,p_mode text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 wid uuid:=wow_storage_company.owner(p_path);
 current_key text;
 existing text[];
begin
 if wid is null or wow_storage_company.canonical(p_path) is distinct from p_path or p_mode not in ('read','write','maintenance') or p_mode is null then
   raise exception 'INVALID_STORAGE_PATH';
 end if;
 current_key:=wow_storage_company.folder(wid)||'/'||p_path;
 if current_key is null then raise exception 'COMPANY_NOT_FOUND';end if;
 select array_agg(keys.key order by (keys.key=current_key) desc,keys.key) into existing
 from (select p_path as key union all select f||'/'||p_path from wow_storage_company.folders(wid) f) keys
 join storage.objects o on o.bucket_id='mark-robot-private' and o.name=keys.key;
 return jsonb_build_object('path',coalesce(existing[1],current_key))
   ||case when p_mode='maintenance' then jsonb_build_object('paths',coalesce(existing,array[]::text[])) else '{}'::jsonb end;
end $$;
revoke all on function public.wow_company_storage_resolve(text,text) from public,anon,authenticated;
grant execute on function public.wow_company_storage_resolve(text,text) to service_role;
-- A destination must be older than the longest issued signed URL (300 seconds)
-- before a worker may retire the original. Its bytes are verified on every retirement.
create or replace function public.wow_company_storage_jobs() returns jsonb
language sql stable security definer set search_path='' as $$
 with active as materialized (
   select w.id,wow_storage_company.folder_key(w.id,w.name) folder from public.wow_workspaces w
   where not exists(select from wow_purge.intents pending where pending.workspace_id=w.id)
 ), candidates as (
   select a.id,null::text source,a.folder||'/.keep' destination from active a
   where not exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=a.folder||'/.keep')
   union all
   select a.id,o.name,a.folder||'/'||coalesce(wow_storage_company.canonical(o.name),'.keep') from active a
   cross join lateral (
     select a.id::text root union all select 'chat/'||a.id::text union all select 'files/'||a.id::text
     union all select f from wow_storage_company.folders(a.id) f where f<>a.folder
   ) old
   join storage.objects o on o.bucket_id='mark-robot-private'
     and o.name collate "C">=old.root||'/' and o.name collate "C"<old.root||'0'
   where wow_storage_company.owner(o.name)=a.id
 ), batch as (
   select c.*,d.name is not null as ready from candidates c
   left join storage.objects d on d.bucket_id='mark-robot-private' and d.name=c.destination
   join wow_storage_company.folder_history h on h.folder=split_part(c.destination,'/',1)||'/'||split_part(c.destination,'/',2)
   where d.name is null or (c.source is not null and greatest(d.created_at,h.activated_at) < now()-interval '6 minutes')
   order by (d.name is not null),c.id,c.source nulls first limit 5
 )
 select jsonb_build_object('jobs',coalesce(jsonb_agg(jsonb_build_object(
   'workspaceId',id,'source',source,'destination',destination,'readyToRetire',ready)), '[]'::jsonb)) from batch
$$;
revoke all on function public.wow_company_storage_jobs() from public,anon,authenticated;
grant execute on function public.wow_company_storage_jobs() to service_role;
revoke all on all functions in schema wow_storage_company from public,anon,authenticated;
-- Release 266: modules/company-storage-consumers.sql
-- Install after the company folder registry and the confirmed-company purge.
-- All application row handles and logical keys remain stable.
alter table wow_purge.intents add column if not exists requires_linked_confirmation boolean not null default true;
create or replace function wow_storage_company.object_present(logical_key text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select from (
      select logical_key as path
      union all
      select h.root||'/'||logical_key
      from wow_storage_company.folders(wow_storage_company.owner(logical_key)) h(root)
    ) keys
    join storage.objects o on o.bucket_id='mark-robot-private' and o.name collate "C"=keys.path collate "C"
  )
$$;
create or replace function wow_storage_company.purge_batch(wid uuid)
returns table(path text,marker boolean) language sql stable security definer set search_path='' as $$
  with roots as (
    select wid::text as root,false as named
    union all select 'chat/'||wid::text,false
    union all select 'files/'||wid::text,false
    union all select h.root,true from wow_storage_company.folders(wid) h(root)
  )
  select page.name, roots.named and page.name=roots.root||'/.keep' as marker
  from roots cross join lateral (
    select o.name from storage.objects o where o.bucket_id='mark-robot-private'
      and o.name collate "C" >= (roots.root||'/') collate "C"
      and o.name collate "C" < (roots.root||'0') collate "C"
      and wow_storage_company.owner(o.name)=wid
    order by o.name collate "C" limit 20
  ) page
  order by marker, page.name collate "C" limit 20
$$;
revoke all on function wow_storage_company.object_present(text),wow_storage_company.purge_batch(uuid)
 from public,anon,authenticated,service_role;
-- Transform only known source fragments so independently updated business logic and grants
-- are preserved. Fail this migration atomically if a future source version needs review.
do $compat$
declare
  change record;
  definition text;
begin
  for change in select * from (values
    ('public.wow_files_service(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.file_path(f))$before$,$after$wow_storage_company.object_present(wow_collab.file_path(f))$after$),
    ('public.wow_chat_service(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=wow_collab.asset_path(b))$before$,$after$wow_storage_company.object_present(wow_collab.asset_path(b))$after$),
    ('public.wow_storage_maintenance(text,jsonb)'::regprocedure,$before$exists(select from storage.objects o where o.bucket_id='mark-robot-private' and o.name=target.path)$before$,$after$wow_storage_company.object_present(target.path)$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$ pending boolean;$before$,$after$ pending boolean;
 has_content boolean;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$select exists(select from wow_purge.intents where workspace_id=wid) into pending;$before$,$after$select coalesce(bool_or(i.requires_linked_confirmation),false) into pending from wow_purge.intents i where i.workspace_id=wid;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$ select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket_id,'path',name) order by name),'[]') into objects
 from (select bucket_id,name from storage.objects
       where bucket_id='mark-robot-private' and
        (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%')
       order by name limit 20) batch;
 -- Unexpected workspace paths require manual inspection. Never remove another tenant's objects.
 select exists(select from storage.objects where wid::text=any(string_to_array(name,'/')) and
   not (bucket_id='mark-robot-private' and (name like wid::text||'/%' or name like 'chat/'||wid::text||'/%' or name like 'files/'||wid::text||'/%'))) into unknown_storage;
$before$,$after$ select coalesce(jsonb_agg(jsonb_build_object('bucket','mark-robot-private','path',b.path) order by b.path),'[]'::jsonb),
        coalesce(bool_or(not b.marker),false)
   into objects,has_content
 from wow_storage_company.purge_batch(wid) b;
 -- Guards against unknown key shapes, cross-tenant aliases and misplaced objects. This
 -- conservative fallback deliberately checks unowned objects outside the standard roots.
 select exists(select from storage.objects o
   where (wid::text=any(string_to_array(o.name,'/'))
          or (split_part(o.name,'/',1)='companies' and right(split_part(o.name,'/',2),38)='--'||wid::text))
     and not (o.bucket_id='mark-robot-private' and wow_storage_company.owner(o.name) is not distinct from wid
       and (split_part(o.name,'/',1)<>'companies' or
          exists(select from wow_storage_company.folders(wid) f(root) where f.root=split_part(o.name,'/',1)||'/'||split_part(o.name,'/',2)))))
   into unknown_storage;
$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$linked=pending or cardinality(account_ids)>0 or jsonb_array_length(objects)>0;$before$,$after$linked=pending or cardinality(account_ids)>0 or has_content;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$or fk.ns='wow_purge' then continue;$before$,$after$or fk.ns='wow_purge' or (fk.ns='wow_storage_company' and fk.rel='folder_history') then continue;$after$),
    ('wow_purge.company(uuid,uuid,text,jsonb)'::regprocedure,$before$insert into wow_purge.intents(workspace_id,actor_id) values(wid,p_user) on conflict(workspace_id) do nothing;$before$,$after$insert into wow_purge.intents as i(workspace_id,actor_id,requires_linked_confirmation)
   values(wid,p_user,linked) on conflict(workspace_id) do update
   set requires_linked_confirmation=i.requires_linked_confirmation or excluded.requires_linked_confirmation;$after$)
  ) patch(signature,old_fragment,new_fragment)
  loop
    definition=pg_get_functiondef(change.signature);
    if strpos(definition,change.new_fragment)>0 then continue; end if;
    if strpos(definition,change.old_fragment)=0 or
       strpos(substr(definition,strpos(definition,change.old_fragment)+length(change.old_fragment)),change.old_fragment)>0 then
      raise exception 'Unexpected source for %; refusing partial storage compatibility patch',change.signature;
    end if;
    execute replace(definition,change.old_fragment,change.new_fragment);
  end loop;
end $compat$;
-- Release 266: modules/device-pairing.sql
-- Apply after account-installations.sql and platform-primary-owner-device.sql.

create table if not exists public.wow_pairing_codes (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 issuer uuid not null, issuer_session uuid not null, version bigint not null, workspace_id uuid not null,
 digest text not null unique, expires_at timestamptz not null, installation text
);
create table if not exists public.wow_paired_installations (
 account_id uuid references public.wow_account_installations(account_id) on delete cascade,
 digest text not null, primary key(account_id,digest)
);
alter table public.wow_pairing_codes enable row level security;
alter table public.wow_paired_installations enable row level security;
revoke all on public.wow_pairing_codes,public.wow_paired_installations from public,anon,authenticated;
create or replace function wow_limits.devices_used(wid uuid)
returns bigint language sql stable set search_path='' as $$
 select greatest(count(*) - case when coalesce(bool_or(a.role='owner'),false) then 1 else 0 end,0)
 + (select count(*) from public.wow_paired_installations p join public.wow_accounts b on b.id=p.account_id where b.workspace_id=wid and b.deleted_at is null)
 from public.wow_account_installations i join public.wow_accounts a on a.id=i.account_id
 where a.workspace_id=wid and a.deleted_at is null;
$$;
create or replace function public.wow_device_pairing(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid:=(p_data->>'accountId')::uuid; uid uuid:=(p_data->>'userId')::uuid;
 sid uuid:=(p_data->>'sessionId')::uuid; ctx jsonb; a public.wow_accounts; g public.wow_pairing_codes;
 h text:=p_data->>'digest'; device text:=p_data->>'installation'; email text;
begin
 if h is null or h !~ '^[0-9a-f]{64}$' then raise exception 'ACCESS_DENIED';end if;
 if p_action='claim' then
  select * into g from public.wow_pairing_codes where digest=h and expires_at>clock_timestamp() and installation is null for update;
  if g.account_id is null or device is null or device !~ '^[0-9a-f]{64}$' or target is distinct from g.account_id then raise exception 'ACCESS_DENIED';end if;
  uid=g.issuer;sid=g.issuer_session;
 elsif p_action<>'issue' then raise exception 'ACCESS_DENIED';end if;
 ctx=public.wow_actor(uid,sid,null,false,false);
 select * into a from public.wow_accounts where id=target and workspace_id=(ctx->>'workspaceId')::uuid and status='active' and deleted_at is null;
 if ctx->'account'->>'role' is distinct from 'owner' or a.id is null or a.role='customer' or (a.role='owner' and a.id<>uid)
  or (a.id<>uid and exists(select from public.wow_platform_owners where user_id=a.id and active))
  or (a.expires_at is not null and a.expires_at<=now()) then raise exception 'ACCESS_DENIED';end if;
 if p_action='issue' then
  insert into public.wow_pairing_codes values(a.id,uid,sid,a.session_version,a.workspace_id,h,now()+interval '2 minutes',null)
  on conflict(account_id) do update set issuer=excluded.issuer,issuer_session=excluded.issuer_session,version=excluded.version,
    workspace_id=excluded.workspace_id,digest=excluded.digest,expires_at=excluded.expires_at,installation=null;
  insert into public.wow_audit(workspace_id,actor_id,action,target_id) values(a.workspace_id,uid,'device.pairing_issued',a.id::text);
  return jsonb_build_object('workspaceId',a.workspace_id);
 end if;
 if a.workspace_id is distinct from (p_data->>'workspaceId')::uuid or a.session_version<>g.version then raise exception 'ACCESS_DENIED';end if;
 select u.email into email from auth.users u where u.id=a.id and u.email=a.login_email and u.deleted_at is null and not coalesce(u.is_anonymous,false);
 if email is null then raise exception 'ACCESS_DENIED';end if;
 update public.wow_pairing_codes set installation=device where digest=h;
 return jsonb_build_object('email',email);
end $$;
do $$ begin
 if to_regprocedure('public.wow_primary_device_session(text,jsonb)') is null then
  alter function public.wow_device_session(text,jsonb) rename to wow_primary_device_session;
 end if;
end $$;
create or replace function public.wow_device_session(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=(p_data->>'userId')::uuid; device text:=p_data->>'installationHash'; grant_hash text:=p_data->>'pairingDigest';
 a public.wow_accounts; binding public.wow_account_installations; g public.wow_pairing_codes; sub wow_limits.subscriptions; cap integer; result jsonb;
begin
 if p_action not in('session.open','session.snapshot') then raise exception 'ACCESS_DENIED';end if;
 if grant_hash is null and not exists(select from public.wow_paired_installations where account_id=uid and digest=device) then
  return public.wow_primary_device_session(p_action,p_data);
 end if;
 select * into a from public.wow_accounts where id=uid;
 perform 1 from public.wow_workspaces where id=a.workspace_id for share;
 select * into a from public.wow_accounts where id=uid for update;
 select * into binding from public.wow_account_installations where account_id=uid;
 if binding.blocked or a.id is null or coalesce((p_data->>'founderOnly')::boolean,false) or p_data->>'activationWorkspace' is not null then raise exception 'ACCESS_DENIED';end if;
 if grant_hash is not null then
  delete from public.wow_pairing_codes where digest=grant_hash and installation=device and account_id=uid and version=a.session_version
    and workspace_id=a.workspace_id and expires_at>clock_timestamp() returning * into g;
  if g.account_id is null or p_action<>'session.open' then raise exception 'ACCESS_DENIED';end if;
  perform public.wow_actor(g.issuer,g.issuer_session,null,false,false);
  if binding.account_id is null or binding.digest=device then return public.wow_primary_device_session(p_action,p_data);end if;
  perform pg_advisory_xact_lock(hashtextextended('wow-plan-phone:'||a.workspace_id::text,0));
  insert into public.wow_paired_installations values(uid,device) on conflict do nothing;
  if found then
   select * into sub from wow_limits.subscriptions where workspace_id=a.workspace_id;
   select device_limit into cap from wow_limits.plans where id=sub.plan_id;
   if sub.expires_at<=now() then raise exception 'SUBSCRIPTION_EXPIRED';end if;
   if cap is not null and wow_limits.devices_used(a.workspace_id)>cap+coalesce(sub.extra_devices,0) then raise exception 'DEVICE_LIMIT_REACHED';end if;
  end if;
 elsif not exists(select from public.wow_paired_installations where account_id=uid and digest=device) then raise exception 'ACCESS_DENIED';end if;
 result=public.wow_service(p_action,p_data);
 return result;
end $$;
revoke all on function public.wow_device_pairing(text,jsonb),public.wow_device_session(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_device_pairing(text,jsonb),public.wow_device_session(text,jsonb) to service_role;
