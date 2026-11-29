-- Founder-only, independent controls. Existing companies inherit their plans until edited.
begin;
create table if not exists wow_limits.company_calls (
  workspace_id uuid primary key references public.wow_workspaces(id) on delete cascade,
  enabled boolean not null default true,
  voice_minutes integer check(voice_minutes between 0 and 100000),
  video_minutes integer check(video_minutes between 0 and 100000),
  version integer not null default 1 check(version>0)
);
alter table wow_limits.company_calls enable row level security;
revoke all on wow_limits.company_calls from public,anon,authenticated;

-- Preserve the deployed plan implementation, including any deployment-specific fixes.
-- A replay after a prior release file restored the plan endpoint refreshes this delegate.
do $migration$
declare baseline text:=pg_get_functiondef('public.wow_platform_limits(uuid,uuid,text,jsonb)'::regprocedure);
begin
 if position('wow_limits.company_calls_base(' in baseline)=0 then
   execute replace(baseline,'FUNCTION public.wow_platform_limits(','FUNCTION wow_limits.company_calls_base(');
 end if;
end $migration$;
revoke all on function wow_limits.company_calls_base(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid; settings wow_limits.company_calls; payload jsonb; result jsonb; switched boolean;
 voice_cap integer;video_cap integer;expected integer;
 period_start timestamptz:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action not in ('platform.limits.get','platform.limits.set') then
   return wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
 end if;
 wid:=(p_data->>'workspaceId')::uuid;
 if p_action='platform.limits.set' and p_data?'callControls' then
   payload:=p_data->'callControls';
   if jsonb_typeof(payload) is distinct from 'object'
     or not (payload ?& array['enabled','voiceMinutes','videoMinutes','version'])
     or jsonb_typeof(payload->'enabled') is distinct from 'boolean'
     or jsonb_typeof(payload->'version') is distinct from 'number'
     or payload->>'version' !~ '^[0-9]{1,9}$'
     or exists (select from jsonb_each(payload) j where j.key in ('voiceMinutes','videoMinutes')
       and (jsonb_typeof(j.value) not in ('number','null') or (j.value#>>'{}') !~ '^[0-9]{1,6}$'))
     or p_data ?| array['planId','expiresAt','extraDevices','doubleBundle'] then raise exception 'INVALID_LIMITS';end if;
   switched:=(payload->>'enabled')::boolean;voice_cap:=(payload->>'voiceMinutes')::integer;
   video_cap:=(payload->>'videoMinutes')::integer;expected:=(payload->>'version')::integer;
   if voice_cap>100000 or video_cap>100000 then raise exception 'INVALID_LIMITS';end if;
   perform 1 from public.wow_workspaces where id=wid for no key update;
   if not found then raise exception 'COMPANY_NOT_FOUND';end if;
   perform pg_advisory_xact_lock(hashtextextended('wow-plan-call:'||wid::text,0));
   select * into settings from wow_limits.company_calls where workspace_id=wid;
   if (coalesce(settings.enabled,true),settings.voice_minutes,settings.video_minutes)
       is distinct from (switched,voice_cap,video_cap) then
     if coalesce(settings.version,0)<>expected then raise exception 'CONFLICT';end if;
     insert into wow_limits.company_calls(workspace_id,enabled,voice_minutes,video_minutes)
       values(wid,switched,voice_cap,video_cap)
       on conflict(workspace_id) do update set enabled=excluded.enabled,voice_minutes=excluded.voice_minutes,
         video_minutes=excluded.video_minutes,version=wow_limits.company_calls.version+1;
     insert into public.wow_platform_company_audit(actor_id,workspace_id,action) values(p_user,wid,'call_limits_updated');
   end if;
   result:=wow_limits.company_calls_base(p_user,p_session,'platform.limits.get',jsonb_build_object('workspaceId',wid));
 else
   result:=wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
 end if;
 select * into settings from wow_limits.company_calls where workspace_id=wid;
 return result||jsonb_build_object('effectiveVoiceMinutes',coalesce(settings.voice_minutes,(result->>'effectiveVoiceMinutes')::integer),
   'effectiveVideoMinutes',coalesce(settings.video_minutes,(result->>'effectiveVideoMinutes')::integer),
   'callControls',jsonb_build_object('enabled',coalesce(settings.enabled,true),'version',coalesce(settings.version,0),
      'voiceMinutes',settings.voice_minutes,'videoMinutes',settings.video_minutes,'periodStart',period_start,
      'periodEnd',((period_start at time zone 'UTC')+interval '1 month') at time zone 'UTC'));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_LIMITS';
end $$;
revoke all on function public.wow_platform_limits(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_platform_limits(uuid,uuid,text,jsonb) to service_role;

-- Stop at the last authorized lease even if cleanup only runs much later.
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(greatest(0,extract(epoch from least(c.ended_at,c.expires_at,at_time)
   - greatest(c.started_at,date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')))),0)
 from wow_voice.calls c where c.workspace_id=wid and c.kind=media_kind and c.started_at is not null
   and c.started_at<at_time and c.expires_at>(date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')
   and (omitted is null or c.id<>omitted);
$$;

create or replace function wow_limits.admit_call() returns trigger language plpgsql security definer set search_path='' as $$
declare settings wow_limits.company_calls; cap integer; leased numeric; available numeric; used_seconds numeric;
 deadline timestamptz; boundary timestamptz:=(date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC';
begin
 if new.status not in ('ringing','active') then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended('wow-plan-call:'||new.workspace_id::text,0));
 select * into settings from wow_limits.company_calls where workspace_id=new.workspace_id;
 select (case when new.kind='audio' then p.voice_minutes else p.video_minutes end)*(case when s.double_bundle then 2 else 1 end),
     s.expires_at into cap,deadline
   from wow_limits.subscriptions s join wow_limits.plans p on p.id=s.plan_id where s.workspace_id=new.workspace_id;
 cap:=coalesce(case when new.kind='audio' then settings.voice_minutes else settings.video_minutes end,cap);
 if settings.enabled is false or deadline<=now() then
   if tg_op='INSERT' then
     if deadline<=now() then raise exception 'SUBSCRIPTION_EXPIRED';else raise exception 'ACCESS_DENIED';end if;
   end if;
   new.status:=case when new.started_at is null then 'missed' else 'completed' end;
   new.ended_at:=least(now(),new.expires_at);new.expires_at:=new.ended_at;return new;
 end if;
 new.expires_at:=least(new.expires_at,deadline);
 if cap is null then return new;end if;
 used_seconds:=wow_limits.seconds_used(new.workspace_id,new.kind,now());
 -- Reserve the remaining seconds of other live, connected calls. Parallel calls
 -- may only renew leases from the same serialized remaining allowance.
 select coalesce(sum(extract(epoch from least(c.expires_at,boundary)-now())),0) into leased
   from wow_voice.calls c where c.workspace_id=new.workspace_id and c.kind=new.kind and c.id<>new.id
    and c.status='active' and c.started_at is not null and c.expires_at>now();
 available:=cap*60-used_seconds-leased;
 if available<=0 then
   if tg_op='INSERT' then
     if new.kind='audio' then raise exception 'VOICE_MINUTES_EXHAUSTED';else raise exception 'VIDEO_MINUTES_EXHAUSTED';end if;
   end if;
   new.status:=case when new.started_at is null then 'missed' else 'completed' end;
   new.ended_at:=now();new.expires_at:=now();
 elsif new.started_at is not null then
   new.expires_at:=least(new.expires_at,now()+make_interval(secs=>available::double precision));
 end if;
 return new;
end $$;
revoke all on function wow_limits.seconds_used(uuid,text,timestamptz,uuid),wow_limits.admit_call() from public,anon,authenticated;
commit;
