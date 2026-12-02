-- Upgrade an existing direct call only after both participants consent.
begin;
alter table wow_voice.calls add column if not exists video_started_at timestamptz;

create table if not exists wow_voice.video_requests (
  revision bigint generated always as identity primary key,
  call_id uuid not null references wow_voice.calls(id) on delete cascade,
  request_id uuid not null,
  requester uuid not null,
  recipient uuid not null check (recipient<>requester),
  outcome text not null default 'pending' check(outcome in ('pending','accepted','declined')),
  expires_at timestamptz not null,
  unique(call_id, request_id)
);
create index if not exists wow_video_request_latest on wow_voice.video_requests(call_id, revision desc);
alter table wow_voice.video_requests enable row level security;
revoke all on wow_voice.video_requests from public,anon,authenticated;

-- Keep the existing UTC month and lease cutoffs. An upgraded call contributes
-- its two disjoint intervals to the existing voice and video counters.
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
  select coalesce(sum(greatest(0,extract(epoch from
    least(segment.until_time,c.ended_at,c.expires_at,at_time) -
    greatest(segment.from_time,date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')))),0)
  from wow_voice.calls c
  cross join lateral (values
    (c.kind,coalesce(c.video_started_at,c.started_at),null::timestamptz,true),
    ('audio',c.started_at,c.video_started_at,c.video_started_at is not null)
  ) segment(kind,from_time,until_time,enabled)
  where c.workspace_id=wid and (omitted is null or c.id<>omitted)
    and c.started_at<at_time and c.expires_at>(date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')
    and segment.enabled and segment.kind=media_kind;
$$;

create or replace function private_voice.video_target(c wow_voice.calls, uid uuid)
returns uuid language sql stable set search_path='' as $$
  select p.account_id from wow_voice.participants p
  where c.status='active' and c.kind='audio' and c.started_at is not null and c.expires_at>now()
    and p.call_id=c.id and p.account_id<>uid and p.status='joined'
    and exists(select from wow_voice.participants self where self.call_id=c.id and self.account_id=uid and self.status='joined')
    and (select count(*) from wow_voice.participants all_p where all_p.call_id=c.id and all_p.status in ('invited','joined'))=2
    and (select count(*) from wow_voice.participants j
      join wow_collab.rooms r on r.id=c.room_id and r.kind='direct' and r.active and r.workspace_id=c.workspace_id
      join wow_collab.members m on m.room_id=r.id and m.account_id=j.account_id and m.state='active'
      join public.wow_accounts a on a.id=j.account_id and a.workspace_id=c.workspace_id
      where j.call_id=c.id and j.status='joined' and j.invite_until is null and wow_collab.eligible(a)
        and wow_collab.room_allowed(a.id,a.role,r)
        and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)))=2;
$$;
create or replace function private_voice.video_snapshot(c wow_voice.calls, uid uuid)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('canUpgradeVideo',private_voice.video_target(c,uid) is not null,'videoUpgrade',(
    select jsonb_build_object('id',v.request_id,'requestedBy',v.requester,'targetId',v.recipient,'expiresAt',v.expires_at,
      'status',case when v.outcome='pending' and v.expires_at<=now() then 'expired' else v.outcome end)
    from wow_voice.video_requests v where v.call_id=c.id and uid in(v.requester,v.recipient)
    order by v.revision desc limit 1));
$$;
create or replace function private_voice.video_change(c wow_voice.calls, uid uuid, action_name text, data jsonb)
returns void language plpgsql set search_path='' as $$
declare target uuid:=private_voice.video_target(c,uid); request uuid:=(data->>'requestId')::uuid;
  latest wow_voice.video_requests; admitted wow_voice.calls; decision_at timestamptz:=clock_timestamp();
begin
  -- The outer service has authenticated the actor and locked the call row.
  if request is null then raise exception 'INVALID_VOICE_REQUEST';end if;
  select * into latest from wow_voice.video_requests v where v.call_id=c.id order by revision desc limit 1;
  if action_name='upgradeRequest' then
    if target is null or c.expires_at<=decision_at then raise exception 'VOICE_CALL_UNAVAILABLE';end if;
    if exists(select from wow_voice.video_requests v where v.call_id=c.id and v.request_id=request)
      or latest.outcome='pending' and latest.expires_at>decision_at then return;end if;
    if (select count(*) from wow_voice.video_requests v where v.call_id=c.id)>=30 then raise exception 'RATE_LIMITED';end if;
    insert into wow_voice.video_requests(call_id,request_id,requester,recipient,expires_at)
      values(c.id,request,uid,target,least(c.created_at+interval '2 hours',decision_at+interval '30 seconds'));
    return;
  end if;
  if jsonb_typeof(data->'accept') is distinct from 'boolean' then raise exception 'INVALID_VOICE_REQUEST';end if;
  if latest.request_id is distinct from request or latest.recipient is distinct from uid then raise exception 'CONFLICT';end if;
  if latest.outcome<>'pending' then return;end if;
  if target is distinct from latest.requester or c.expires_at<=decision_at or latest.expires_at<=decision_at then raise exception 'CONFLICT';end if;
  if (data->>'accept')::boolean then
    -- Updating expires_at deliberately invokes standard serialized admission.
    -- A denied upgrade rolls back its tentative completion, preserving audio.
    update wow_voice.calls set kind='video',video_started_at=now(),expires_at=least(c.created_at+interval '2 hours',now()+interval '50 seconds')
      where id=c.id returning * into admitted;
    if admitted.status<>'active' or admitted.expires_at<=now() then raise exception 'VIDEO_MINUTES_EXHAUSTED';end if;
  end if;
  update wow_voice.video_requests set outcome=case when (data->>'accept')::boolean then 'accepted' else 'declined' end
    where revision=latest.revision;
end $$;
revoke all on function private_voice.video_target(wow_voice.calls,uuid),private_voice.video_snapshot(wow_voice.calls,uuid),
  private_voice.video_change(wow_voice.calls,uuid,text,jsonb) from public,anon,authenticated;

-- Compose with live guest/role/session authorization and the installed history implementation.
do $migration$
declare f text:=pg_get_functiondef('public.wow_voice_service(text,jsonb)'::regprocedure); before_part text; after_part text;
begin
  if strpos(f,'private_voice.video_change(')>0 then return;end if;
  for before_part,after_part in values
    ($a$'connected','history','people','invite') then$a$,$a$'connected','history','people','invite','upgradeRequest','upgradeDecide') then$a$),
    ($a$ if p_action in ('people','invite') then$a$,$a$ if p_action in ('upgradeRequest','upgradeDecide') then
   perform private_voice.video_change(cal,uid,p_action,p_data);
   p_action:='status';
 end if;
 if p_action in ('people','invite') then$a$),
    ($a$'participants',participants);$a$,$a$'participants',participants)||private_voice.video_snapshot(cal,uid);$a$)
  loop
    if (length(f)-length(replace(f,before_part,'')))/length(before_part)<>1 then raise exception 'Unexpected voice definition at %',before_part;end if;
    f:=replace(f,before_part,after_part);
  end loop;
  execute f;
end $migration$;
commit;
