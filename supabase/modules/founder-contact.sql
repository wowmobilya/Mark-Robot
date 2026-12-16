-- Apply after platform-companies, platform-apps and the application catalog.
-- Authenticated Edge supplies the user/session. Neither endpoint supplies a peer.
begin;
create schema if not exists wow_founder_contact;
revoke all on schema wow_founder_contact from public,anon,authenticated,service_role;

create table if not exists wow_founder_contact.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  owner_id uuid not null references public.wow_accounts(id) on delete cascade,
  founder_id uuid not null references auth.users(id) on delete cascade,
  from_founder boolean not null,
  request_id uuid not null,
  text text not null check(length(text) between 1 and 3000),
  created_at timestamptz not null default clock_timestamp(),
  check (owner_id<>founder_id),
  unique(workspace_id,owner_id,founder_id,from_founder,request_id)
);
create index if not exists founder_message_thread on wow_founder_contact.messages
  (workspace_id,owner_id,founder_id,created_at desc,id desc);

create table if not exists wow_founder_contact.calls (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.wow_workspaces(id) on delete cascade,
  owner_id uuid not null references public.wow_accounts(id) on delete cascade,
  founder_id uuid not null references auth.users(id) on delete cascade,
  from_founder boolean not null,
  request_id uuid not null,
  kind text not null check(kind in ('audio','video')),
  status text not null default 'ringing' check(status in ('ringing','active','rejected','missed','ended')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  caller_session uuid not null, callee_session uuid,
  caller_until timestamptz not null, callee_until timestamptz,
  offer text, answer text, offer_hash bytea not null,
  check(owner_id<>founder_id),
  check((status='ringing')=(offer is not null)),
  check((status='active')=(answer is not null)),
  check(status<>'active' or (callee_session is not null and callee_until is not null)),
  check(octet_length(offer)<=65536 and octet_length(answer)<=65536),
  unique(workspace_id,owner_id,founder_id,from_founder,request_id)
);
create unique index if not exists founder_busy on wow_founder_contact.calls(founder_id)
  where status in ('ringing','active');
create unique index if not exists owner_busy on wow_founder_contact.calls(owner_id)
  where status in ('ringing','active');
create index if not exists founder_call_limit on wow_founder_contact.calls
  (workspace_id,owner_id,founder_id,from_founder,created_at desc);
alter table wow_founder_contact.messages enable row level security;
alter table wow_founder_contact.calls enable row level security;
revoke all on wow_founder_contact.messages,wow_founder_contact.calls from public,anon,authenticated,service_role;

-- Both push delivery and interactive calls use this exact, fail-closed pairing.
create or replace function wow_founder_contact.participants(wid uuid)
returns table(owner_id uuid,founder_id uuid,company_name text,owner_name text,founder_name text)
language sql stable set search_path='' as $$
  with owners as (
    select a.id,a.name,count(*) over() n from public.wow_accounts a
    where a.workspace_id=wid and a.role='owner' and a.status='active'
      and a.deleted_at is null and (a.expires_at is null or a.expires_at>now())
  ), founders as (
    select p.user_id,count(*) over() n from public.wow_platform_owners p where p.active
  )
  select o.id,f.user_id,w.name,o.name,coalesce(nullif(trim(profile.name),''),'Mark Admin')
  from public.wow_workspaces w cross join owners o cross join founders f
  join auth.users u on u.id=f.user_id
  join auth.users v on v.id=o.id
  left join public.wow_accounts profile on profile.id=f.user_id and profile.deleted_at is null
  where w.id=wid and w.status='active' and o.n=1 and f.n=1 and o.id<>f.user_id
    and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
    and v.deleted_at is null and not coalesce(v.is_anonymous,false) and (v.banned_until is null or v.banned_until<=now())
    and wow_apps.permitted(o.id,'management')
$$;

create or replace function wow_founder_contact.live(uid uuid,sid uuid,platform boolean)
returns boolean language sql stable set search_path='' as $$
  select exists(select from auth.sessions s where s.id=sid and s.user_id=uid and (s.not_after is null or s.not_after>now()))
    and (platform or exists(select from public.wow_sessions s join public.wow_accounts a on a.id=s.account_id
      where s.session_id=sid and s.account_id=uid and s.closed_at is null and s.session_version=a.session_version))
$$;

-- Also callable by a scheduled job as the database owner when there is no polling.
create or replace function wow_founder_contact.expire_calls()
returns void language sql set search_path='' as $$
  update wow_founder_contact.calls c set status=case when c.status='ringing' then 'missed' else 'ended' end,
      offer=null,answer=null,expires_at=least(c.expires_at,clock_timestamp())
  where c.status in ('ringing','active') and (
    c.expires_at<=clock_timestamp()
    or not exists(select from wow_founder_contact.participants(c.workspace_id) p
                   where p.founder_id=c.founder_id and p.owner_id=c.owner_id)
    or not wow_founder_contact.live(case when c.from_founder then c.founder_id else c.owner_id end,c.caller_session,c.from_founder)
    or (c.status='active' and not wow_founder_contact.live(case when c.from_founder then c.owner_id else c.founder_id end,
      c.callee_session,not c.from_founder)))
$$;
revoke all on function wow_founder_contact.participants(uuid),wow_founder_contact.live(uuid,uuid,boolean),
  wow_founder_contact.expire_calls() from public,anon,authenticated,service_role;

-- Bound credential requests across devices and companies, before the Edge
-- provider is contacted. Store at most the last hour of requests per actor.
create table if not exists wow_founder_contact.ice_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 issued timestamptz[] not null default '{}' check(cardinality(issued)<=30)
);
alter table wow_founder_contact.ice_requests enable row level security;
revoke all on wow_founder_contact.ice_requests from public,anon,authenticated,service_role;

create or replace function wow_founder_contact.reserve_ice(uid uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare history timestamptz[]; stamp timestamptz; recent integer;
begin
 insert into wow_founder_contact.ice_requests(user_id) values(uid) on conflict do nothing;
 select issued into strict history from wow_founder_contact.ice_requests where user_id=uid for update;
 stamp:=clock_timestamp();
 select coalesce(array_agg(v),'{}'),count(*) filter(where v>stamp-interval '1 minute')
   into history,recent from unnest(history) as entries(v) where v>stamp-interval '1 hour';
 if recent>=6 or cardinality(history)>=30 then raise exception 'RATE_LIMITED';end if;
 update wow_founder_contact.ice_requests set issued=array_append(history,stamp) where user_id=uid;
end $$;
revoke all on function wow_founder_contact.reserve_ice(uuid) from public,anon,authenticated,service_role;

-- Remove expired offers and answers even if both participants disconnect.
select cron.schedule('wow-founder-contact-expiry','* * * * *','select wow_founder_contact.expire_calls();');

create or replace function public.wow_founder_contact(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  platform boolean:=starts_with(p_action,'platform.');
  op text:=case when platform then substr(p_action,10) else p_action end;
  context_data jsonb; wid uuid; peer record; meta jsonb;
  rid uuid; cid uuid; cursor_row wow_founder_contact.messages; msg wow_founder_contact.messages;
  item wow_founder_contact.calls; reply jsonb; outgoing boolean;
  stamp timestamptz; until_at timestamptz; sdp text; message_text text;
begin
  if p_user is null or p_session is null or op is null or op not in
    ('founder.message.send','founder.message.list','founder.call.ice','founder.call.start','founder.call.inbox',
     'founder.call.status','founder.call.heartbeat','founder.call.accept','founder.call.reject','founder.call.hangup')
    or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'INVALID_INPUT';end if;
  if platform then
    perform public.wow_platform_require(p_user,p_session);
  else
    if p_data?'workspaceId' then raise exception 'ACCESS_DENIED';end if;
    context_data:=public.wow_actor(p_user,p_session,null,false,false);
    if (context_data#>>'{account,role}') is distinct from 'owner' then raise exception 'ACCESS_DENIED';end if;
    wid:=(context_data->>'workspaceId')::uuid;
    perform wow_apps.require_access(p_user,'management');
  end if;
  if op in ('founder.call.start','founder.call.ice','founder.message.list','founder.message.send') then
    if platform then wid:=(p_data->>'workspaceId')::uuid;end if;
  else
    if p_data?'workspaceId' then raise exception 'ACCESS_DENIED';end if;
    if op='founder.call.inbox' then
      select c.id,c.workspace_id into cid,wid from wow_founder_contact.calls c where c.status='ringing'
        and c.from_founder<>platform and (case when platform then c.founder_id else c.owner_id end)=p_user;
      if not found then return jsonb_build_object('call',null);end if;
    else
      cid:=(p_data->>'callId')::uuid;
      select c.workspace_id into wid from wow_founder_contact.calls c where c.id=cid
        and (case when platform then c.founder_id else c.owner_id end)=p_user;
      if not found then raise exception 'ACCESS_DENIED';end if;
    end if;
  end if;
  if platform then perform pg_advisory_xact_lock_shared(hashtextextended('wow-apps/'||wid::text,0));end if;
  select * into peer from wow_founder_contact.participants(wid);
  if not found or (case when platform then peer.founder_id else peer.owner_id end) is distinct from p_user then
    raise exception 'ACCESS_DENIED';end if;
  meta:=jsonb_build_object('workspaceId',wid,'companyName',peer.company_name,'ownerName',peer.owner_name,'founderName',peer.founder_name);
  if op='founder.call.ice' then perform wow_founder_contact.reserve_ice(p_user);return meta;end if;
  if op in ('founder.message.send','founder.call.start') then
    rid:=(p_data->>'requestId')::uuid;
    if rid is null then raise exception 'INVALID_INPUT';end if;
  end if;

  if op='founder.message.list' then
    if p_data->>'before' is not null then
      select * into cursor_row from wow_founder_contact.messages m where m.id=(p_data->>'before')::uuid
        and m.workspace_id=wid and m.owner_id=peer.owner_id and m.founder_id=peer.founder_id;
      if not found then raise exception 'INVALID_INPUT';end if;
    end if;
    with page as (
      select m.* from wow_founder_contact.messages m
      where m.workspace_id=wid and m.owner_id=peer.owner_id and m.founder_id=peer.founder_id
        and (cursor_row.id is null or (m.created_at,m.id)<(cursor_row.created_at,cursor_row.id))
      order by m.created_at desc,m.id desc limit 41
    ), visible as (select * from page order by created_at desc,id desc limit 40)
    select jsonb_build_object('messages',coalesce(jsonb_agg(jsonb_build_object(
      'id',v.id,'text',v.text,'fromFounder',v.from_founder,'createdAt',v.created_at,
      'senderName',case when v.from_founder then peer.founder_name else peer.owner_name end)
         order by v.created_at,v.id),'[]'::jsonb),
      'next',case when (select count(*) from page)>40 then (select id from visible order by created_at,id limit 1) end)
      into reply from visible v;
    return meta||reply;
  elsif op='founder.message.send' then
    message_text:=btrim(p_data->>'text',E' \n\t\r');
    if jsonb_typeof(p_data->'text') is distinct from 'string' or length(message_text) not between 1 and 3000
      then raise exception 'INVALID_INPUT';end if;
    perform pg_advisory_xact_lock(hashtextextended('founder-message/'||wid::text,0));
    select * into msg from wow_founder_contact.messages m where m.workspace_id=wid and m.owner_id=peer.owner_id
      and m.founder_id=peer.founder_id and m.from_founder=platform and m.request_id=rid;
    if not found then
      if (select count(*) from wow_founder_contact.messages m where m.workspace_id=wid and m.owner_id=peer.owner_id
        and m.founder_id=peer.founder_id and m.from_founder=platform and m.created_at>now()-interval '1 minute')>=30
        then raise exception 'RATE_LIMITED';end if;
      insert into wow_founder_contact.messages(workspace_id,owner_id,founder_id,from_founder,request_id,text)
        values(wid,peer.owner_id,peer.founder_id,platform,rid,message_text) returning * into msg;
    elsif msg.text<>message_text then raise exception 'INVALID_INPUT';end if;
    return jsonb_build_object('message',jsonb_build_object('id',msg.id,'text',msg.text,'fromFounder',platform,
      'createdAt',msg.created_at,'senderName',case when platform then peer.founder_name else peer.owner_name end));
  end if;

  -- The founder is the shared participant across companies. Serialize simultaneous
  -- attempts, including crossed calls, before allocating either participant's slot.
  if op='founder.call.start' then
    perform pg_advisory_xact_lock(hashtextextended('founder-call/'||peer.founder_id::text,0));
  end if;
  perform wow_founder_contact.expire_calls();
  if op='founder.call.start' then
    sdp:=p_data->>'offer';
    if (p_data->>'kind') is null or p_data->>'kind' not in ('audio','video') or sdp is null
      or octet_length(sdp)>65536 or not starts_with(sdp,'v=0')
      or strpos(sdp,E'\na=candidate:')=0 or strpos(sdp,E'\nm=audio ')=0 or strpos(sdp,E'\nm=application ')>0
      or (strpos(sdp,E'\nm=video ')>0)<>(p_data->>'kind'='video') then raise exception 'INVALID_INPUT';end if;
    select * into item from wow_founder_contact.calls c where c.workspace_id=wid and c.owner_id=peer.owner_id
      and c.founder_id=peer.founder_id and c.from_founder=platform and c.request_id=rid for update;
    if not found then
      if exists(select from wow_founder_contact.calls c where c.status in ('ringing','active')
        and (c.founder_id=peer.founder_id or c.owner_id=peer.owner_id)) then raise exception 'CALL_BUSY';end if;
      if (select count(*) from wow_founder_contact.calls c where c.workspace_id=wid and c.owner_id=peer.owner_id
        and c.founder_id=peer.founder_id and c.from_founder=platform and c.created_at>now()-interval '1 minute')>=5
        then raise exception 'RATE_LIMITED';end if;
      until_at:=clock_timestamp()+interval '45 seconds';
      insert into wow_founder_contact.calls(workspace_id,owner_id,founder_id,from_founder,request_id,kind,
        expires_at,caller_session,caller_until,offer,offer_hash)
      values(wid,peer.owner_id,peer.founder_id,platform,rid,p_data->>'kind',
        until_at,p_session,until_at,sdp,sha256(convert_to(sdp,'UTF8'))) returning * into item;
    elsif item.offer_hash<>sha256(convert_to(sdp,'UTF8')) or item.kind<>p_data->>'kind' then
      raise exception 'CALL_CONFLICT';end if;
  else
    select * into item from wow_founder_contact.calls c where c.id=cid and c.workspace_id=wid
      and c.owner_id=peer.owner_id and c.founder_id=peer.founder_id for update;
    if not found then raise exception 'ACCESS_DENIED';end if;
  end if;
  stamp:=clock_timestamp();
  outgoing:=item.from_founder=platform;
  if item.status in ('ringing','active') and item.expires_at<=stamp then
    update wow_founder_contact.calls set status=case when item.status='ringing' then 'missed' else 'ended' end,
      offer=null,answer=null where id=item.id returning * into item;
  end if;
  if op='founder.call.inbox' and item.status<>'ringing' then return jsonb_build_object('call',null);end if;
  if (outgoing and item.caller_session<>p_session)
    or (not outgoing and item.callee_session is not null and item.callee_session<>p_session)
    then raise exception 'ACCESS_DENIED';end if;
  if op in ('founder.call.accept','founder.call.reject') and outgoing then raise exception 'ACCESS_DENIED';end if;
  if item.status in ('ringing','active') then
    until_at:=stamp+interval '28 seconds';
    if op='founder.call.accept' then
      sdp:=p_data->>'answer';
      if sdp is null or octet_length(sdp)>65536 or not starts_with(sdp,'v=0')
        or strpos(sdp,E'\na=candidate:')=0 or strpos(sdp,E'\nm=audio ')=0 or strpos(sdp,E'\nm=application ')>0
        or (strpos(sdp,E'\nm=video ')>0)<>(item.kind='video') then raise exception 'INVALID_INPUT';end if;
      if item.status='ringing' then
        update wow_founder_contact.calls set status='active',callee_session=p_session,
          caller_until=until_at,callee_until=until_at,expires_at=until_at,offer=null,answer=sdp
          where id=item.id returning * into item;
      elsif item.answer is distinct from sdp then raise exception 'CALL_CONFLICT';end if;
    elsif op='founder.call.heartbeat' and item.status='active' then
      update wow_founder_contact.calls set
        caller_until=case when outgoing then until_at else caller_until end,
        callee_until=case when not outgoing then until_at else callee_until end,
        expires_at=least(until_at,case when outgoing then callee_until else caller_until end)
        where id=item.id returning * into item;
    elsif op in ('founder.call.hangup','founder.call.reject') then
      if (op='founder.call.reject' and item.status<>'ringing')
        or (op='founder.call.hangup' and not outgoing and item.status='ringing') then raise exception 'CALL_CONFLICT';end if;
      update wow_founder_contact.calls set status=case when op='founder.call.reject' then 'rejected' else 'ended' end,
        expires_at=stamp,offer=null,answer=null where id=item.id returning * into item;
    end if;
  end if;
  reply:=meta||jsonb_build_object('id',item.id,'kind',item.kind,'fromFounder',item.from_founder,'outgoing',outgoing,
    'status',item.status,'createdAt',item.created_at,'expiresAt',item.expires_at);
  if not outgoing and item.status='ringing' and op in ('founder.call.inbox','founder.call.status') then
    reply:=reply||jsonb_build_object('offer',item.offer);
  elsif outgoing and item.status='active' and op='founder.call.status' then
    reply:=reply||jsonb_build_object('answer',item.answer);
  end if;
  return jsonb_build_object('call',reply);
end $$;
revoke all on function public.wow_founder_contact(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_founder_contact(uuid,uuid,text,jsonb) to service_role;
commit;
