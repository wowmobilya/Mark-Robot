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

-- The founder's sales report is populated privately at deployment. Neither normal
-- plan-list requests nor the static site contain the document.
create table if not exists wow_limits.founder_cost_report (
  singleton boolean primary key default true check(singleton),
  html text not null check(octet_length(html) between 1 and 524288),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_cost_report enable row level security;
revoke all on wow_limits.founder_cost_report from public,anon,authenticated,service_role;

create table if not exists wow_limits.founder_cost_report_translations (
  language text primary key check(language in ('en','tr','fr','ru')),
  html text not null check(octet_length(html) between 1 and 524288),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_cost_report_translations enable row level security;
revoke all on wow_limits.founder_cost_report_translations from public,anon,authenticated,service_role;

create table if not exists wow_limits.founder_guides (
  id uuid primary key,
  filename text not null check(length(filename) between 1 and 128),
  category text not null check(length(category) between 1 and 64),
  content_type text not null check(content_type in ('application/pdf','text/plain;charset=utf-8','text/markdown;charset=utf-8')),
  content bytea not null check(octet_length(content) between 1 and 1048576),
  updated_at timestamptz not null default now()
);
alter table wow_limits.founder_guides enable row level security;
revoke all on wow_limits.founder_guides from public,anon,authenticated,service_role;

-- The built-in report is trusted deployment content. Uploaded files can never
-- replace it or become executable markup in the founder's application.
create or replace view wow_limits.founder_guide_files as
 select id::text, filename, category, content_type, content, updated_at from wow_limits.founder_guides
 union all select 'cost-report','Mark-Robot-Cost-Report-AR.html','pricing','text/html;charset=utf-8',
   convert_to(html,'UTF8'),updated_at from wow_limits.founder_cost_report;
revoke all on wow_limits.founder_guide_files from public,anon,authenticated,service_role;

create or replace function wow_limits.founder_guides_action(action_name text,doc jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare op text:=doc->>'operation'; target text:=doc->>'id'; filename_in text;
 category_in text; mime text; data bytea; input_size integer; existing wow_limits.founder_guides;
 file_count integer; file_bytes bigint; result jsonb;
 lang text:=lower(split_part(replace(coalesce(doc->>'language','ar'),'_','-'),'-',1));
begin
 if jsonb_typeof(doc) is distinct from 'object' then raise exception 'INVALID_REQUEST';end if;
 if op='add' and action_name='platform.plans.save' then
   if target is null or target !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or jsonb_typeof(doc->'filename') is distinct from 'string'
      or jsonb_typeof(doc->'base64') is distinct from 'string'
      or (doc?'category' and jsonb_typeof(doc->'category') is distinct from 'string')
      then raise exception 'INVALID_REQUEST';end if;
   target:=lower(target);filename_in:=btrim(doc->>'filename');category_in:=coalesce(btrim(doc->>'category'),'general');
   if length(filename_in) not between 1 and 128 or length(category_in) not between 1 and 64
      or (filename_in||category_in)~'[[:cntrl:]]' or filename_in~'[/\\:*?"<>|]'
      or position(chr(8238) in filename_in)>0 or left(filename_in,1)='.' then raise exception 'INVALID_REQUEST';end if;
   mime:=case lower(substring(filename_in from '[.]([[:alnum:]]+)$')) when 'pdf' then 'application/pdf'
     when 'txt' then 'text/plain;charset=utf-8' when 'md' then 'text/markdown;charset=utf-8' end;
   input_size:=length(doc->>'base64');
   if mime is null or input_size not between 4 and 1398104 then raise exception 'INVALID_REQUEST';end if;
   begin
     data:=decode(doc->>'base64','base64');
     if octet_length(data) not between 1 and 1048576 then raise exception 'INVALID_REQUEST';end if;
     if mime='application/pdf' then
       if substring(data from 1 for 5)<>convert_to('%PDF-','UTF8') then raise exception 'INVALID_REQUEST';end if;
     else perform convert_from(data,'UTF8');end if;
   exception when data_exception then raise exception 'INVALID_REQUEST';end;
   perform pg_advisory_xact_lock(hashtextextended('wow-founder-guide-storage',0));
   select * into existing from wow_limits.founder_guides where id=target::uuid;
   if found then
     if (existing.filename,existing.category,existing.content) is distinct from (filename_in,category_in,data)
       then raise exception 'CONFLICT';end if;
   else
     select count(*),coalesce(sum(octet_length(content)),0) into file_count,file_bytes from wow_limits.founder_guides;
     if file_count>=40 or file_bytes+octet_length(data)>10485760 then raise exception 'STORAGE_LIMIT_REACHED';end if;
     insert into wow_limits.founder_guides(id,filename,category,content_type,content)
       values(target::uuid,filename_in,category_in,mime,data);
   end if;
 elsif op in ('read','list') and action_name='platform.plans.list' then
   if op='read' and (target is null or length(target)>36) then raise exception 'INVALID_REQUEST';end if;
 else raise exception 'INVALID_REQUEST';end if;
 with localized as (
   select g.id,case when tr.language is null then g.filename else replace(g.filename,'-AR.','-'||upper(tr.language)||'.') end filename,
     g.category,g.content_type,coalesce(convert_to(tr.html,'UTF8'),g.content) content,
     coalesce(tr.updated_at,g.updated_at) updated_at,coalesce(tr.language,'ar') language
   from wow_limits.founder_guide_files g left join wow_limits.founder_cost_report_translations tr
     on g.id='cost-report' and tr.language=lang
   where op='list' or g.id=target
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'category',f.category,
   'contentType',f.content_type,'sizeBytes',octet_length(f.content),'sha256',encode(sha256(f.content),'hex'),
   'updatedAt',f.updated_at)||case when f.id='cost-report' then jsonb_build_object('language',f.language,
       'supportedLanguages',array['ar']||(select coalesce(array_agg(language order by language),array[]::text[]) from wow_limits.founder_cost_report_translations))
       else '{}'::jsonb end||case when op='read' then jsonb_build_object('base64',replace(encode(f.content,'base64'),chr(10),'')) else '{}'::jsonb end
   order by (f.id='cost-report') desc,f.updated_at desc,f.id),'[]'::jsonb)
   into result from localized f;
 if op='list' then return jsonb_build_object('files',result);end if;
 if jsonb_array_length(result)=0 then raise exception 'NOT_FOUND';end if;
 return jsonb_build_object('file',result->0);
end $$;
revoke all on function wow_limits.founder_guides_action(text,jsonb) from public,anon,authenticated,service_role;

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

-- Read on explicit founder request only. Use the same UTC clock, lease cutoff
-- and audio-to-video split as admission. No participant or room identifiers.
-- Optional independent media telemetry. Never merge these counts into WOW calls or company quotas.
create or replace function wow_limits.tilawa_summary()
returns jsonb language plpgsql stable security invoker set search_path='' as $usage$
declare result jsonb;
begin
 if to_regprocedure('tilawa.stream_summary()') is not null then
   execute 'select tilawa.stream_summary()' into result;
 end if;
 return result;
exception when invalid_schema_name or undefined_table or undefined_function or insufficient_privilege then return null;
end $usage$;
revoke all on function wow_limits.tilawa_summary() from public,anon,authenticated,service_role;

create or replace function wow_limits.call_subscription_usage()
returns jsonb language sql stable set search_path='' as $report$
 with bounds as (
   select statement_timestamp() as sampled,
     date_trunc('month',statement_timestamp() at time zone 'UTC') at time zone 'UTC' as first_at
 ), activity as materialized (
   select c.workspace_id,
     count(*) filter (where c.started_at<=b.sampled and least(c.ended_at,c.expires_at,b.sampled)>greatest(b.first_at,c.started_at)) connected,
     count(*) filter (where c.started_at is null and c.created_at>=b.first_at and
       (c.status in ('missed','declined') or c.ended_at<=b.sampled or c.expires_at<=b.sampled)) unanswered
   from wow_voice.calls c cross join bounds b
   where c.created_at between b.first_at-interval '2 hours' and b.sampled
   group by c.workspace_id
 ), usage as materialized (
   select w.id, w.name, w.status='active' and coalesce(cc.enabled,true) as enabled,
     s.plan_id is not null as subscribed, coalesce(s.expires_at<=b.sampled,false) as expired,
     coalesce(cc.voice_minutes,p.voice_minutes*case when s.double_bundle then 2 else 1 end) as voice_limit,
     coalesce(cc.video_minutes,p.video_minutes*case when s.double_bundle then 2 else 1 end) as video_limit,
     case when a.connected>0 then round(wow_limits.seconds_used(w.id,'audio',b.sampled)) else 0 end as voice,
     case when a.connected>0 then round(wow_limits.seconds_used(w.id,'video',b.sampled)) else 0 end as video,
     coalesce(a.connected,0) as connected, coalesce(a.unanswered,0) as unanswered
   from public.wow_workspaces w cross join bounds b
   left join activity a on a.workspace_id=w.id
   left join wow_limits.subscriptions s on s.workspace_id=w.id
   left join wow_limits.plans p on p.id=s.plan_id
   left join wow_limits.company_calls cc on cc.workspace_id=w.id
 ), ranked as (
   select * from usage order by voice+video desc,subscribed desc,id limit 100
 )
 select jsonb_build_object(
   'capturedAt',b.sampled,'periodStart',b.first_at,
   'periodEnd',((b.first_at at time zone 'UTC')+interval '1 month') at time zone 'UTC',
   'tilawa',wow_limits.tilawa_summary(),
   'companyCount',u.n,'nearCount',u.near_count,'reachedCount',u.reached_count,'truncated',u.n>100,'voiceSeconds',u.voice,'videoSeconds',u.video,
   'connectedCount',u.connected,'unconnectedCount',u.unanswered,
   'rows',coalesce((select jsonb_agg(jsonb_build_object(
      'workspaceId',r.id,'name',r.name,'enabled',r.enabled,'subscribed',r.subscribed,'expired',r.expired,
      'voiceLimit',r.voice_limit,'videoLimit',r.video_limit,'voiceSeconds',r.voice,'videoSeconds',r.video
    ) order by r.voice+r.video desc,r.subscribed desc,r.id) from ranked r),'[]'::jsonb)
 ) from bounds b cross join (
   select count(*) n, coalesce(sum(voice),0) voice,coalesce(sum(video),0) video,
          coalesce(sum(connected),0) connected,coalesce(sum(unanswered),0) unanswered,
          count(*) filter (where peak>=0.8 and peak<1) near_count,
          count(*) filter (where peak>=1) reached_count
   from usage cross join lateral (select greatest(
     voice/nullif(voice_limit::numeric*60,0),video/nullif(video_limit::numeric*60,0)
   ) as peak) pressure
 ) u;
$report$;
revoke all on function wow_limits.call_subscription_usage() from public,anon,authenticated,service_role;

create or replace function public.wow_platform_limits(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid; settings wow_limits.company_calls; payload jsonb; result jsonb; switched boolean;
 voice_cap integer;video_cap integer;expected integer;
 period_start timestamptz:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform public.wow_platform_require(p_user,p_session);
 if p_action='platform.plans.list' and p_data->'includeSubscriptionUsage'='true'::jsonb then
   result:=wow_limits.call_subscription_usage();
   if p_data->'includeServerUsage'='true'::jsonb then
     -- The home and assistant need totals only. Keep company names out.
     return jsonb_build_object('serverUsage',wow_limits.provider_usage_snapshot(),
       'subscriptionUsage',result-array['rows','truncated']);
   end if;
   return jsonb_build_object('subscriptionUsage',result);
 end if;
 if p_action='platform.plans.list' and p_data->'includeServerUsage'='true'::jsonb then
   return jsonb_build_object('serverUsage',wow_limits.provider_usage_snapshot());
 end if;
 if p_data?'founderGuide' then
   return wow_limits.founder_guides_action(p_action,p_data->'founderGuide');
 end if;
 if p_action='platform.plans.list' and p_data->'includeFounderCostReport'='true'::jsonb then
   result:=wow_limits.company_calls_base(p_user,p_session,p_action,p_data);
   return result||jsonb_build_object('founderCostReport',(select jsonb_build_object(
     'filename','Mark-Robot-Cost-Report-AR.html','contentType','text/html;charset=utf-8',
     'html',r.html,'sha256',encode(sha256(convert_to(r.html,'UTF8')),'hex'),'updatedAt',r.updated_at
   ) from wow_limits.founder_cost_report r where r.singleton));
 end if;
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

-- A replay on a video-capable installation must retain the split meter from
-- call-video-upgrade.sql. Only the earlier meter needs the lease cutoff below.
do $lease$
begin
 if position('video_started_at' in pg_get_functiondef(to_regprocedure('wow_limits.seconds_used(uuid,text,timestamptz,uuid)')))>0 then
   return;
 end if;
create or replace function wow_limits.seconds_used(wid uuid,media_kind text,at_time timestamptz default now(),omitted uuid default null)
returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(greatest(0,extract(epoch from least(c.ended_at,c.expires_at,at_time)
   - greatest(c.started_at,date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')))),0)
 from wow_voice.calls c where c.workspace_id=wid and c.kind=media_kind and c.started_at is not null
   and c.started_at<at_time and c.expires_at>(date_trunc('month',at_time at time zone 'UTC') at time zone 'UTC')
   and (omitted is null or c.id<>omitted);
$$;
end $lease$;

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
