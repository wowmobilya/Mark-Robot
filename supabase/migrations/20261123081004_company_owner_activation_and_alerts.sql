create table if not exists public.wow_owner_approval_requests(
 workspace_id uuid primary key references public.wow_workspaces(id),
 owner_id uuid not null unique references public.wow_accounts(id),
 requested_at timestamptz not null default now(),
 approved_at timestamptz, approved_by uuid references public.wow_platform_owners(user_id),
 check ((approved_at is null)=(approved_by is null))
);
alter table public.wow_owner_approval_requests enable row level security;
revoke all on public.wow_owner_approval_requests from public,anon,authenticated;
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
 if p_action='setup.inspect' then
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
alter table public.wow_push_events drop constraint if exists wow_push_events_source_check;
alter table public.wow_push_events add constraint wow_push_events_source_check check (
  (actor_id is not null and recipient_id is null and
    ((record_store='invoices' and kind='proforma') or
     (record_store='payments' and kind='payment') or
     (record_store='settings' and kind in ('expense','receipt')) or
     (record_store='test' and kind='test'))) or
  (recipient_id is not null and actor_id is null and details='{}'::jsonb and
    jsonb_typeof(record_id)='object' and jsonb_typeof(record_id->'id')='string'
    and record_id ?& array['id','recipient'] and record_id->>'recipient'=recipient_id::text
    and ((record_store='chat' and kind='chat')
      or (record_store='gallery' and kind in ('order.created','order.updated','stock.updated'))
      or (record_store='operations' and kind='operations')
      or (record_store='voice' and kind in ('call','call.missed'))
      or (record_store='owner-approval' and kind='owner.approval')
      or (record_store='support' and kind in ('support.ticket','support.reply'))))
);
create or replace function wow_notify.payload(p_kind text,p_source text,p_workspace uuid,p_recipient uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare notice jsonb;
begin
  if p_kind='owner.approval' then
    select jsonb_build_object('workspaceId',r.workspace_id) into notice
    from public.wow_owner_approval_requests r
    join public.wow_accounts applicant on applicant.id=r.owner_id and applicant.workspace_id=r.workspace_id
      and applicant.role='owner' and applicant.status='suspended' and applicant.deleted_at is null
    join public.wow_workspaces company on company.id=r.workspace_id and company.status='active'
    join public.wow_platform_owners founder on founder.user_id=p_recipient and founder.active
    join public.wow_accounts admin on admin.id=founder.user_id and admin.workspace_id=p_workspace
      and admin.status='active' and admin.deleted_at is null and (admin.expires_at is null or admin.expires_at>now())
    where r.owner_id=p_source::uuid and r.approved_at is null;
  elsif p_kind in ('support.ticket','support.reply') then
    select jsonb_build_object('route',case when p_kind='support.ticket' then 'founder-support' else 'member-support' end)
      into notice from wow_support.messages m join wow_support.cases c on c.id=m.case_id
      join public.wow_accounts a on a.id=p_recipient and a.workspace_id=p_workspace and a.status='active' and a.deleted_at is null
      join public.wow_workspaces w on w.id=a.workspace_id and w.status='active'
      left join wow_support.receipts r on r.case_id=c.id and r.reader=p_recipient and r.founder_view=(p_kind='support.ticket')
      where m.id=p_source::uuid and m.sender<>p_recipient and m.seq>coalesce(r.seen,0) and (a.expires_at is null or a.expires_at>now())
        and ((p_kind='support.reply' and m.from_founder and c.author=p_recipient and c.workspace_id=p_workspace)
        or (p_kind='support.ticket' and not m.from_founder and exists(select from public.wow_platform_owners o where o.user_id=p_recipient and o.active)));
  elsif p_kind='chat' then
    select jsonb_strip_nulls(jsonb_build_object('roomId',n.room_id,'messageId',n.message_id::text,'expiresAt',m.expires_at))
      into notice from wow_collab.chat_notifications n join wow_collab.messages m
        on m.id=n.message_id and m.room_id=n.room_id
      where n.message_id=p_source::bigint and n.recipient_id=p_recipient and n.workspace_id=p_workspace
        and public.wow_chat_push_allowed(n.workspace_id,n.recipient_id,n.room_id,n.message_id);
  elsif p_kind in ('call','call.missed') then
    select jsonb_build_object('callId',c.id,'roomId',c.room_id,'mediaKind',c.kind,'callerName',left(caller.name,80),
      'expiresAt',case when p_kind='call' then c.ring_until else c.created_at+interval '24 hours' end)
    into notice from wow_voice.calls c
    join wow_voice.participants p on p.call_id=c.id and p.account_id=p_recipient
    join wow_collab.rooms room on room.id=c.room_id and room.active and room.workspace_id=c.workspace_id
    join wow_collab.members m on m.room_id=c.room_id and m.account_id=p_recipient and m.state='active'
    join public.wow_accounts recipient on recipient.id=p_recipient and recipient.workspace_id=c.workspace_id
    join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
    where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id<>c.caller_id
      and ((p_kind='call' and c.status in ('ringing','active') and p.status='invited' and c.ring_until>now() and c.expires_at>now())
        or (p_kind='call.missed' and c.ring_until<=now() and c.created_at>now()-interval '24 hours'
          and c.status<>'declined' and p.joined_at is null and p.status in ('invited','left')))
      and
      wow_collab.eligible(recipient) and wow_collab.eligible(caller)
      and wow_collab.room_allowed(recipient.id,recipient.role,room)
      and (recipient.role='owner' or
        'chat.view'=any(recipient.permissions) and 'chat.edit'=any(recipient.permissions))
      and exists(select from wow_collab.members cm where cm.room_id=c.room_id and cm.account_id=c.caller_id and cm.state='active');
  elsif p_kind in ('order.created','order.updated','stock.updated') then
    notice=public.wow_gallery_notice_payload(p_source::uuid,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text
      or notice->>'kind' is distinct from p_kind then return null;end if;
  elsif p_kind='operations' then
    notice=public.wow_operations_notice_payload(p_source::bigint,p_recipient);
    if notice->>'workspaceId' is distinct from p_workspace::text then return null;end if;
  end if;
  return notice;
end $$;
revoke all on function wow_notify.payload(text,text,uuid,uuid) from public,anon,authenticated;
create index if not exists wow_owner_approval_waiting on public.wow_owner_approval_requests(requested_at,workspace_id) where approved_at is null;
create or replace function public.wow_platform_owner_alerts(p_user uuid,p_session uuid,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_offset is null or p_offset<0 then raise exception 'INVALID_REQUEST';end if;
 with waiting as (
   select r.workspace_id as id,w.name as company,a.name as applicant,a.username,r.requested_at
   from public.wow_owner_approval_requests r
   join public.wow_accounts a on a.id=r.owner_id and a.workspace_id=r.workspace_id and a.role='owner' and a.status='suspended' and a.deleted_at is null
   join public.wow_workspaces w on w.id=r.workspace_id and w.status='active'
   where r.approved_at is null
 ), page as (select * from waiting order by requested_at,id limit 20 offset p_offset)
 select jsonb_build_object('total',(select count(*) from waiting),'requests',coalesce(jsonb_agg(jsonb_build_object(
   'workspaceId',id,'company',company,'applicant',applicant,'username',username) order by requested_at,id),'[]'::jsonb))
 into result from page;
 return result;
end $$;
revoke all on function public.wow_platform_owner_alerts(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.wow_platform_owner_alerts(uuid,uuid,integer) to service_role;
create or replace function wow_notify.enqueue_owner_approval() returns trigger
language plpgsql security definer set search_path='' as $$
declare recipient record; event_id_new uuid;
begin
 if new.approved_at is not null then return new;end if;
 for recipient in select distinct d.workspace_id,d.account_id from public.wow_push_active_devices d
   join public.wow_platform_owners founder on founder.user_id=d.account_id and founder.active
   where d.bound_at<=new.requested_at
 loop
   insert into public.wow_push_events(workspace_id,recipient_id,record_store,record_id,record_revision,kind,action,details,created_at)
   values(recipient.workspace_id,recipient.account_id,'owner-approval',jsonb_build_object('id',new.owner_id,'recipient',recipient.account_id),
     0,'owner.approval','created','{}',new.requested_at)
   on conflict(workspace_id,record_store,record_id,record_revision,kind) do nothing returning id into event_id_new;
   if event_id_new is not null then
     insert into public.wow_push_jobs(event_id,subscription_id) select event_id_new,d.id from public.wow_push_active_devices d
     where d.workspace_id=recipient.workspace_id and d.account_id=recipient.account_id and d.bound_at<=new.requested_at
     on conflict(event_id,subscription_id) do nothing;
   end if;
 end loop;
 return new;
end $$;
revoke all on function wow_notify.enqueue_owner_approval() from public,anon,authenticated;
drop trigger if exists wow_owner_request_push on public.wow_owner_approval_requests;
create trigger wow_owner_request_push after insert on public.wow_owner_approval_requests for each row execute function wow_notify.enqueue_owner_approval();
-- The admin service worker is a separate subscription from the company app.
-- Keep unrelated tenant payloads out of this scope, even when the founder also owns a company.
create or replace function wow_notify.filter_admin_push_job() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.wow_push_subscriptions s where s.id=new.subscription_id and starts_with(s.device_id,'admin-approval-'))
    and not exists(select from public.wow_push_events e where e.id=new.event_id and e.kind='owner.approval') then return null;end if;
 return new;
end $$;
revoke all on function wow_notify.filter_admin_push_job() from public,anon,authenticated;
drop trigger if exists wow_admin_subscription_scope on public.wow_push_jobs;
create trigger wow_admin_subscription_scope before insert on public.wow_push_jobs for each row execute function wow_notify.filter_admin_push_job();
