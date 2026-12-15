-- Deploy after platform-apps, platform-app-catalog and tenant-limits.
-- Requests never create identities, grant permissions, or update plans.
begin;
create table if not exists wow_limits.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  kind text not null check (kind in ('new','renew','access')),
  app text not null references wow_apps.catalog(app_id),
  workspace_id uuid references public.wow_workspaces(id) on delete cascade,
  requester_id uuid references public.wow_accounts(id) on delete cascade,
  company_name text, applicant_name text, contact text, source_hash text,
  previous_plan uuid, previous_expiry timestamptz,
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  created_at timestamptz not null default now(), reviewed_at timestamptz, reviewer_id uuid,
  check ((state='pending')=(reviewed_at is null) and (state='pending')=(reviewer_id is null)),
  check (kind='new' and requester_id is null and (workspace_id is not null)=(state='approved')
           and company_name is not null and applicant_name is not null and contact is not null
         or kind<>'new' and requester_id is not null and workspace_id is not null
           and company_name is null and applicant_name is null and contact is null and source_hash is null)
);
-- The anonymous requester retains the only copy of the random capability.
-- No contact lookup, claim secret or password is needed to read a reply.
alter table wow_limits.subscription_requests add column if not exists receipt_hash text;
alter table wow_limits.subscription_requests add column if not exists device_claim_hash text;
alter table wow_limits.subscription_requests add column if not exists owner_authorized boolean not null default false;
-- Short-lived, sealed FCM destination. Never selected for an inbox or a reply.
alter table wow_limits.subscription_requests add column if not exists reply_notice text;
create unique index if not exists wow_requests_receipt on wow_limits.subscription_requests(receipt_hash)
  where receipt_hash is not null;
alter table wow_limits.subscription_requests enable row level security;
revoke all on wow_limits.subscription_requests from public,anon,authenticated,service_role;
create index if not exists wow_requests_review on wow_limits.subscription_requests(state,created_at desc,id desc);
create index if not exists wow_requests_member on wow_limits.subscription_requests(requester_id,workspace_id,app,created_at desc);
create index if not exists wow_requests_workspace on wow_limits.subscription_requests(workspace_id);
create unique index if not exists wow_requests_member_key on wow_limits.subscription_requests(requester_id,request_id);
create unique index if not exists wow_requests_pending_member on wow_limits.subscription_requests(requester_id,app,kind)
  where state='pending' and requester_id is not null;
create unique index if not exists wow_requests_intake_key on wow_limits.subscription_requests(request_id,contact) where kind='new';
create index if not exists wow_requests_intake_time on wow_limits.subscription_requests(created_at desc) where kind='new';
create index if not exists wow_requests_contact on wow_limits.subscription_requests(contact,created_at desc) where kind='new';

-- Match the routes that make each installation usable (business-apps/routes.js
-- and accounts-policy.js), in addition to catalog, company and role policy.
create or replace function wow_limits.member_app_access(a public.wow_accounts, app text)
returns boolean language sql stable set search_path='' as $$
  select a.deleted_at is null and a.status='active' and a.role<>'customer'
    and (a.expires_at is null or a.expires_at>now()) and wow_apps.permitted(a.id,app)
    and wow_apps.role_usable(a,app)
$$;
revoke all on function wow_limits.member_app_access(public.wow_accounts,text) from public,anon,authenticated,service_role;

-- A founder may explicitly approve the named owner when approving an in-app
-- subscription. Consume that decision only with the exact original one-use
-- claim, inside the existing locked enrollment transaction. Ordinary QR links,
-- reissues and earlier approvals retain the separate founder review.
create or replace function wow_limits.apply_owner_decision()
returns trigger language plpgsql security definer set search_path='' as $$
declare req wow_limits.subscription_requests;
begin
  select r.* into req from wow_limits.subscription_requests r
    join public.wow_setup_claims c on c.workspace_id=r.workspace_id and c.token_hash=r.device_claim_hash
    where r.workspace_id=new.workspace_id and r.kind='new' and r.state='approved'
      and r.owner_authorized and r.receipt_hash is not null
      and c.used_by=new.owner_id and c.used_at=now() and c.expires_at>now();
  if not found then return new; end if;
  if current_setting('wow.owner_app_receipt',true) is distinct from req.receipt_hash
    or not exists(select from public.wow_platform_owners p join auth.users u on u.id=p.user_id
       where p.user_id=req.reviewer_id and p.active and u.deleted_at is null
         and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()) for share of p)
    or not exists(select from public.wow_platform_company_audit audit where audit.actor_id=req.reviewer_id
        and audit.workspace_id=req.workspace_id and audit.action='created' and audit.at=req.reviewed_at)
    or not exists(select from public.wow_workspaces w join wow_limits.subscriptions s on s.workspace_id=w.id
       where w.id=req.workspace_id and w.status='active' and s.plan_id is not null
         and (s.expires_at is null or s.expires_at>now()) for share of s)
    or wow_apps.allowed(req.workspace_id,'owner',req.app) is not true then
    raise exception 'ACCESS_DENIED';
  end if;
  update public.wow_accounts a set status='active',session_version=session_version+1,updated_at=now()
    where a.id=new.owner_id and a.workspace_id=new.workspace_id and a.role='owner'
      and normalize(a.name)=normalize(req.applicant_name) and a.status='suspended' and a.deleted_at is null
      and (a.expires_at is null or a.expires_at>now()) and exists(select from auth.users u where u.id=a.id
        and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()));
  if not found then raise exception 'ACCESS_DENIED'; end if;
  new.approved_at:=now();new.approved_by:=req.reviewer_id;
  insert into public.wow_platform_company_audit(actor_id,workspace_id,action)
    values(req.reviewer_id,new.workspace_id,'owner_approved');
  return new;
end $$;
revoke all on function wow_limits.apply_owner_decision() from public,anon,authenticated,service_role;
drop trigger if exists wow_apply_owner_decision on public.wow_owner_approval_requests;
create trigger wow_apply_owner_decision before insert on public.wow_owner_approval_requests
  for each row execute function wow_limits.apply_owner_decision();

create or replace function public.wow_subscription_requests(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
  wid uuid:=(p_data->>'workspaceId')::uuid; nonce uuid:=(p_data->>'requestId')::uuid;
  app_key text:=p_data->>'app'; wanted text:=p_data->>'kind';
  company text:=btrim(p_data->>'companyName'); applicant text:=btrim(p_data->>'name');
  address text:=lower(btrim(p_data->>'contact')); source_key text:=p_data->>'sourceHash';
  r wow_limits.subscription_requests; acct public.wow_accounts; w public.wow_workspaces;
  sub wow_limits.subscriptions; access_ok boolean; plan_name text; result jsonb; ctx jsonb;
  filter_state text:=coalesce(p_data->>'state','pending'); start_at int:=coalesce((p_data->>'offset')::int,0);
  target text; claim text:=p_data->>'claimHash'; terms jsonb;
  receipt text:=p_data->>'receiptHash'; device_claim text:=p_data->>'deviceClaimHash';
  deliver boolean:=p_data->'deliverToDevice' is not distinct from 'true'::jsonb;
  authorize boolean:=p_data->'authorizeOwner' is not distinct from 'true'::jsonb;
  invitation public.wow_setup_claims;
  packet text:=p_data->>'replyNotice';
begin
  if packet is not null and (app_key is distinct from 'management' or receipt is null
      or length(packet) not between 100 and 3600 or packet !~ '^[A-Za-z0-9+/=]+$'
      or p_action not in ('subscription.reply','subscription.apply')) then raise exception 'INVALID_INPUT'; end if;
  if p_action='subscription.reply' then
    if uid is not null or sid is not null or wid is not null or nonce is null
      or coalesce(receipt,'') !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
    result:=jsonb_build_object('id',nonce,'state','pending');
    select * into r from wow_limits.subscription_requests q where q.receipt_hash=receipt
      and q.request_id=nonce and q.kind='new' and q.app=app_key and q.created_at>now()-interval '14 days';
    if not found then return result; end if;
    if r.state='pending' then
      if packet is not null then
        update wow_limits.subscription_requests set reply_notice=packet
          where id=r.id and state='pending' and receipt_hash=receipt;
      end if;
      return result;
    end if;
    if r.state='rejected' then return jsonb_build_object('id',nonce,'state','rejected'); end if;
    select * into invitation from public.wow_setup_claims c
      where c.token_hash=r.device_claim_hash and c.workspace_id=r.workspace_id;
    if not found then return jsonb_build_object('id',nonce,'state','invitation'); end if;
    if invitation.used_at is not null then
      if exists(select from public.wow_accounts a join public.wow_owner_approval_requests o
          on o.owner_id=a.id and o.workspace_id=a.workspace_id where a.id=invitation.used_by
          and a.workspace_id=r.workspace_id and a.role='owner' and o.approved_at is not null
          and wow_limits.member_app_access(a,app_key)) then
        return jsonb_build_object('id',nonce,'state','active','workspaceId',r.workspace_id);
      end if;
      return jsonb_build_object('id',nonce,'state','submitted');
    end if;
    if invitation.expires_at<=now() or not exists(select from public.wow_workspaces c
        join wow_limits.subscriptions s on s.workspace_id=c.id where c.id=r.workspace_id and c.status='active'
        and s.plan_id is not null and (s.expires_at is null or s.expires_at>now()))
      or exists(select from public.wow_accounts a where a.workspace_id=r.workspace_id)
      or wow_apps.allowed(r.workspace_id,'owner',app_key) is not true then
      return jsonb_build_object('id',nonce,'state','expired');
    end if;
    result:=jsonb_build_object('id',nonce,'state','approved','workspaceId',r.workspace_id,'expiresAt',invitation.expires_at);
    if r.owner_authorized then
      result:=result||jsonb_build_object('ownerAuthorized',true,'ownerName',r.applicant_name);
    end if;
    return result;
  end if;
  if p_action='subscription.apply' then
    if uid is not null or sid is not null or wid is not null or nonce is null
       or (receipt is null)<>(device_claim is null)
       or (receipt is not null and (receipt !~ '^[a-f0-9]{64}$' or device_claim !~ '^[a-f0-9]{64}$'))
       or coalesce(length(company),0) not between 2 and 100 or coalesce(length(applicant),0) not between 2 and 80
       or coalesce(length(address),0) not between 5 and 160 or coalesce(source_key,'') !~ '^[a-f0-9]{64}$'
       or not exists(select from wow_apps.catalog c where c.app_id=app_key and c.listed)
      then raise exception 'INVALID_INPUT'; end if;
    -- A public receipt reflects only the submitted nonce, even for a resolved
    -- request. No lookup result, company existence, or review status escapes.
    result:=jsonb_build_object('id',nonce,'state','pending');
    perform pg_advisory_xact_lock(hashtextextended('wow-subscription-intake',0));
    if exists(select from wow_limits.subscription_requests q where q.kind='new' and ((receipt is not null and q.receipt_hash=receipt) or (q.contact=address
      and (q.request_id=nonce or (q.state='pending' and q.app=app_key and lower(q.company_name)=lower(company)))))) then
      return result;
    end if;
    if (select count(*) from wow_limits.subscription_requests q where q.kind='new'
          and q.created_at>now()-interval '1 hour' and q.source_hash=source_key)>=8
       or (select count(*) from wow_limits.subscription_requests q where q.kind='new'
          and q.created_at>now()-interval '1 hour')>=120 then raise exception 'RATE_LIMITED'; end if;
    if (select count(*) from wow_limits.subscription_requests q where q.kind='new'
          and q.created_at>now()-interval '1 day' and q.contact=address)>=4 then raise exception 'RATE_LIMITED'; end if;
    update wow_limits.subscription_requests set reply_notice=null
      where reply_notice is not null and created_at<=now()-interval '14 days';
    insert into wow_limits.subscription_requests(request_id,kind,app,company_name,applicant_name,contact,source_hash,receipt_hash,device_claim_hash,reply_notice)
      values(nonce,'new',app_key,company,applicant,address,source_key,receipt,device_claim,packet);
    return result;
  end if;

  if p_action in ('subscription.status','subscription.request') then
    ctx:=public.wow_actor(uid,sid,null,false,false);
    if wid is null or wid is distinct from (ctx->>'workspaceId')::uuid then raise exception 'ACCESS_DENIED'; end if;
    select * into acct from public.wow_accounts where id=uid and workspace_id=wid and deleted_at is null and role<>'customer';
    if not found then raise exception 'ACCESS_DENIED'; end if;
    if not exists(select from wow_apps.catalog c where c.app_id=app_key and c.listed) then raise exception 'INVALID_INPUT'; end if;
    access_ok:=wow_limits.member_app_access(acct,app_key);
    select * into sub from wow_limits.subscriptions where workspace_id=wid;
    if p_action='subscription.status' then
      select name into plan_name from wow_limits.plans where id=sub.plan_id;
      select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'kind',q.kind,'app',q.app,'state',q.state,
        'createdAt',q.created_at,'reviewedAt',q.reviewed_at) order by q.created_at desc,q.id desc),'[]')
        into result from (select id,kind,app,state,created_at,reviewed_at from wow_limits.subscription_requests
          where workspace_id=wid and requester_id=uid and app=app_key
          order by (state='pending') desc,created_at desc,id desc limit 10) q;
      return jsonb_build_object('subscription',jsonb_build_object('plan',plan_name,'expiresAt',sub.expires_at,
        'active',sub.plan_id is not null and (sub.expires_at is null or sub.expires_at>now()),'hasAccess',access_ok),
        'requests',result);
    end if;
    if wanted is null or wanted not in ('renew','access') or nonce is null then raise exception 'INVALID_INPUT'; end if;
    perform pg_advisory_xact_lock(hashtextextended('wow-subscription-member/'||uid::text,0));
    select * into r from wow_limits.subscription_requests where requester_id=uid and request_id=nonce;
    if found then
      if (r.workspace_id,r.app,r.kind) is distinct from (wid,app_key,wanted) then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
    else
      select * into r from wow_limits.subscription_requests where workspace_id=wid and requester_id=uid
        and app=app_key and kind=wanted and state='pending';
      if not found then
        if wanted='access' and access_ok then raise exception 'ACCESS_ALREADY_GRANTED'; end if;
        if (select count(*) from wow_limits.subscription_requests where requester_id=uid
            and created_at>now()-interval '1 hour')>=8 then raise exception 'RATE_LIMITED'; end if;
        insert into wow_limits.subscription_requests(request_id,workspace_id,requester_id,kind,app,previous_plan,previous_expiry)
          values(nonce,wid,uid,wanted,app_key,sub.plan_id,sub.expires_at) returning * into r;
      end if;
    end if;
    return jsonb_build_object('id',r.id,'state',r.state);
  end if;

  perform public.wow_platform_require(uid,sid);
  if p_action='platform.subscriptionRequests.list' then
    if filter_state not in ('pending','approved','rejected') or start_at not between 0 and 1000000 then raise exception 'INVALID_INPUT'; end if;
    return jsonb_build_object('total',(select count(*) from wow_limits.subscription_requests where state=filter_state),
      'requests',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'workspaceId',q.workspace_id,
        'kind',q.kind,'app',q.app,'companyName',coalesce(q.company_name,c.name),'name',coalesce(q.applicant_name,a.name),
        'inApp',q.kind='new' and q.receipt_hash is not null and q.created_at>now()-interval '13 days 23 hours',
        'requesterId',q.requester_id,'username',a.username,'role',a.role,'contact',q.contact,'state',q.state,
        'createdAt',q.created_at,'reviewedAt',q.reviewed_at) order by q.created_at desc,q.id desc),'[]')
        from (select * from wow_limits.subscription_requests where state=filter_state order by created_at desc,id desc
          limit 30 offset start_at) q
        left join public.wow_workspaces c on c.id=q.workspace_id
        left join public.wow_accounts a on a.id=q.requester_id and a.workspace_id=q.workspace_id));
  end if;
  if p_action='platform.subscriptionRequests.provision' then
    if coalesce(claim,'') !~ '^[a-f0-9]{64}$' or p_data ? 'setupToken'
        or jsonb_typeof(p_data->'subscription') is distinct from 'object' then raise exception 'INVALID_INPUT'; end if;
    select * into r from wow_limits.subscription_requests where id=(p_data->>'id')::uuid for update;
    if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
    if r.kind<>'new' then raise exception 'INVALID_INPUT'; end if;
    if authorize and not deliver then raise exception 'INVALID_INPUT'; end if;
    if deliver then
      if r.receipt_hash is null or r.device_claim_hash is null or r.created_at<=now()-interval '13 days 23 hours'
        then raise exception 'CONFLICT'; end if;
      claim:=r.device_claim_hash;
    end if;
    perform pg_advisory_xact_lock(hashtextextended(claim,0));
    if r.state='pending' then
      if exists(select from public.wow_setup_claims where token_hash=claim) then raise exception 'CONFLICT'; end if;
      result:=wow_limits.create_company_with_plan(uid,sid,jsonb_build_object('name',r.company_name,
        'claimHash',claim,'expiresAt',p_data->>'expiresAt','subscription',p_data->'subscription'));
      wid:=(result->>'workspaceId')::uuid;
      terms:=result->'subscription';
      -- Only a founder-approved request for this owner application can activate it on creation.
      if r.app='management' and wid is not null and terms is not null then
        perform public.wow_platform_apps(uid,sid,wid,jsonb_build_object('appId','management','revision',0,
          'confirmed',true,'enabled',true,'blockedRoles',jsonb_build_array('manager','sales','carpentry','assembly','warehouse','customer','custom')));
      end if;
      if wid is null or terms is null or not wow_apps.allowed(wid,'owner',r.app) then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
      update wow_limits.subscription_requests set state='approved',reviewer_id=uid,reviewed_at=now(),
        workspace_id=wid,owner_authorized=authorize,reply_notice=null where id=r.id;
    else
      -- Never invoke the creation path for a replay. The original activation
      -- must still be unused and belong to this exact transaction and founder.
      if r.state<>'approved' or r.reviewer_id is distinct from uid or r.owner_authorized<>authorize then raise exception 'REQUEST_ALREADY_REVIEWED'; end if;
      wid:=r.workspace_id;
      select s.creation_terms into terms from public.wow_setup_claims c
        join public.wow_platform_company_audit audit on audit.workspace_id=c.workspace_id
          and audit.actor_id=uid and audit.action='created' and audit.at=r.reviewed_at
        join wow_limits.subscriptions s on s.workspace_id=c.workspace_id
        where c.token_hash=claim and c.workspace_id=wid and c.used_at is null and c.expires_at>now()
        for share of c;
      if terms is null or not (terms @> (p_data->'subscription')) then raise exception 'REQUEST_ALREADY_REVIEWED'; end if;
    end if;
    result:=jsonb_build_object('id',r.id,'state','approved','workspaceId',wid,'subscription',terms);
    if deliver then
      select * into strict invitation from public.wow_setup_claims where token_hash=claim and workspace_id=wid;
      result:=result||jsonb_build_object('deliveredToDevice',true,'expiresAt',invitation.expires_at);
      if authorize then result:=result||jsonb_build_object('ownerAuthorized',true); end if;
    end if;
    -- Only the transaction changing pending -> decided can take the encrypted envelope.
    if r.state='pending' and r.reply_notice is not null and r.created_at>now()-interval '14 days' then
      result:=result||jsonb_build_object('replyNotice',r.reply_notice,'noticeBinding',r.receipt_hash);
    end if;
    return result;
  end if;
  if p_action is distinct from 'platform.subscriptionRequests.review' then raise exception 'INVALID_INPUT'; end if;
  target:=case p_data->>'decision' when 'approve' then 'approved' when 'reject' then 'rejected' end;
  if target is null or (target='approved' and wid is null) then raise exception 'INVALID_INPUT'; end if;
  select * into r from wow_limits.subscription_requests where id=(p_data->>'id')::uuid for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if r.state<>'pending' then
    if r.state=target and (target='rejected' or wid=r.workspace_id) then return jsonb_build_object('id',r.id,'state',r.state); end if;
    raise exception 'REQUEST_ALREADY_REVIEWED';
  end if;
  if r.workspace_id is not null and wid is not null and r.workspace_id<>wid then raise exception 'ACCESS_DENIED'; end if;
  if target='approved' then
    select * into w from public.wow_workspaces where id=wid and status='active' for share;
    if not found then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
    select * into sub from wow_limits.subscriptions where workspace_id=wid and plan_id is not null
      and (expires_at is null or expires_at>now()) for share;
    if not found then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
    if r.kind='new' then
      if w.created_at<r.created_at or lower(btrim(w.name))<>lower(r.company_name)
        or not wow_apps.allowed(wid,'owner',r.app) then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
    else
      select * into acct from public.wow_accounts where id=r.requester_id and workspace_id=wid
        and deleted_at is null and status='active' and role<>'customer' and (expires_at is null or expires_at>now()) for share;
      if not found then raise exception 'ACCESS_DENIED'; end if;
      if r.kind='access' and not wow_limits.member_app_access(acct,r.app) then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
      if r.kind='renew' and sub.plan_id is not distinct from r.previous_plan
        and (r.previous_expiry is null or sub.expires_at<=r.previous_expiry) then raise exception 'SUBSCRIPTION_NOT_ACTIVE'; end if;
    end if;
  end if;
  update wow_limits.subscription_requests set state=target,reviewer_id=uid,reviewed_at=now(),
    workspace_id=case when target='approved' then wid else workspace_id end,reply_notice=null where id=r.id;
  result:=jsonb_build_object('id',r.id,'state',target);
  if r.kind='new' and r.reply_notice is not null and r.created_at>now()-interval '14 days' then
    result:=result||jsonb_build_object('replyNotice',r.reply_notice,'noticeBinding',r.receipt_hash);
  end if;
  return result;
end $$;
revoke all on function public.wow_subscription_requests(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_subscription_requests(text,jsonb) to service_role;
commit;
