-- Diagnostic device hints. Client reports are informative, never identity proofs.
-- The platform founder can inspect sessions without touching tenant sessions or devices.
begin;
create table if not exists public.wow_client_device_observations(
 session_id uuid primary key references auth.sessions(id) on delete cascade,
 account_id uuid not null references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 form_factor text not null check(form_factor in ('phone','tablet','desktop','unknown')),
 platform_name text not null check(length(platform_name) between 1 and 80),
 browser_name text not null check(length(browser_name) between 1 and 80),
 browser_agent text not null check(length(browser_agent)<=512),
 screen_width integer check(screen_width between 0 and 10000),
 screen_height integer check(screen_height between 0 and 10000),
 first_reported_at timestamptz not null default now(),
 last_reported_at timestamptz not null default now()
);
-- Upgrade an existing installation without requiring older clients to provide new fields.
alter table public.wow_client_device_observations
 add column if not exists launch_mode text check(launch_mode in ('standalone','browser')),
 add column if not exists model_name text check(length(model_name) between 1 and 80),
 add column if not exists platform_version text check(length(platform_version) between 1 and 32),
 add column if not exists browser_version text check(length(browser_version) between 1 and 32),
 add column if not exists viewport_width integer check(viewport_width between 1 and 10000),
 add column if not exists viewport_height integer check(viewport_height between 1 and 10000),
 add column if not exists pixel_ratio numeric check(pixel_ratio between 0.01 and 16);
create index if not exists wow_client_device_observations_workspace on public.wow_client_device_observations(workspace_id,last_reported_at desc);
alter table public.wow_client_device_observations enable row level security;
revoke all on public.wow_client_device_observations from public,anon,authenticated;
create or replace function public.wow_client_devices_rpc(p_user uuid,p_session uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb; wid uuid; requested uuid; kind text; platform_name text; browser_name text; agent text;
        sw integer;sh integer;vw integer;vh integer;ratio numeric;field text;
        model text;os_version text;app_version text;items jsonb;total_count integer;page_offset integer;
begin
 if p_action='report' then
   ctx=public.wow_actor(p_user,p_session,null,false,false);
   wid=(ctx->>'workspaceId')::uuid;
   kind=p_data->>'formFactor';platform_name=p_data->>'platformName';
   browser_name=p_data->>'browserName';agent=coalesce(p_data->>'userAgent','');
   model=p_data->>'model';os_version=p_data->>'platformVersion';app_version=p_data->>'browserVersion';
   if kind is null or kind not in ('phone','tablet','desktop','unknown')
     or (p_data?'launchMode' and p_data->'launchMode'<>'null'::jsonb and (jsonb_typeof(p_data->'launchMode')<>'string' or p_data->>'launchMode' not in ('standalone','browser')))
     or jsonb_typeof(p_data->'platformName')<>'string' or platform_name is null or platform_name !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'browserName')<>'string' or browser_name is null or browser_name !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'userAgent') not in ('string','null') or length(agent)>512 or jsonb_typeof(p_data->'model') not in ('string','null')
     or model !~ '^[[:alnum:] ._()+/-]{1,80}$'
     or jsonb_typeof(p_data->'platformVersion') not in ('string','null')
     or length(os_version)>32 or (os_version !~ '^[0-9]+(\.[0-9]+){0,5}$' and os_version<>'11+')
     or jsonb_typeof(p_data->'browserVersion') not in ('string','null')
     or length(app_version)>32 or app_version !~ '^[0-9]+(\.[0-9]+){0,5}$'
     then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   foreach field in array array['screenWidth','screenHeight','viewportWidth','viewportHeight'] loop
     if jsonb_typeof(p_data->field) not in ('number','null') or p_data->>field !~ '^[0-9]{1,5}$'
       then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
     if (p_data->>field)::integer>10000 or (field in ('viewportWidth','viewportHeight') and (p_data->>field)::integer<1)
       then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   end loop;
   if jsonb_typeof(p_data->'pixelRatio') not in ('number','null') or p_data->>'pixelRatio' !~ '^[0-9]{1,2}(\.[0-9]{1,2})?$'
     then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   ratio=(p_data->>'pixelRatio')::numeric;
   if ratio not between 0.01 and 16 then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   sw=(p_data->>'screenWidth')::integer;sh=(p_data->>'screenHeight')::integer;
   vw=(p_data->>'viewportWidth')::integer;vh=(p_data->>'viewportHeight')::integer;
   insert into public.wow_client_device_observations as previous
     (session_id,account_id,workspace_id,form_factor,platform_name,browser_name,browser_agent,screen_width,screen_height,
      model_name,platform_version,browser_version,viewport_width,viewport_height,pixel_ratio,launch_mode)
   values(p_session,p_user,wid,kind,platform_name,browser_name,agent,sw,sh,model,os_version,app_version,vw,vh,ratio,p_data->>'launchMode')
   on conflict(session_id) do update set form_factor=excluded.form_factor,platform_name=excluded.platform_name,
     browser_name=excluded.browser_name,browser_agent=excluded.browser_agent,
     screen_width=excluded.screen_width,screen_height=excluded.screen_height,last_reported_at=now(),
     model_name=case when p_data?'model' then excluded.model_name else previous.model_name end,
     platform_version=case when p_data?'platformVersion' then excluded.platform_version else previous.platform_version end,
     browser_version=case when p_data?'browserVersion' then excluded.browser_version else previous.browser_version end,
     viewport_width=case when p_data?'viewportWidth' then excluded.viewport_width else previous.viewport_width end,
     viewport_height=case when p_data?'viewportHeight' then excluded.viewport_height else previous.viewport_height end,
     pixel_ratio=case when p_data?'pixelRatio' then excluded.pixel_ratio else previous.pixel_ratio end,
     launch_mode=case when p_data?'launchMode' then excluded.launch_mode else previous.launch_mode end
   where previous.account_id=p_user
     and previous.workspace_id=wid;
   return jsonb_build_object('recorded',true);
 elsif p_action='list' then
   perform public.wow_platform_require(p_user,p_session);
   requested=(p_data->>'workspaceId')::uuid;
   page_offset=coalesce((p_data->>'offset')::integer,0);
   if requested is null or page_offset<0 or page_offset>10000 or (p_data?'reference' and
     (jsonb_typeof(p_data->'reference')<>'string' or p_data->>'reference' !~ '^[0-9a-f]{32}$')) then raise exception using message='INVALID_REQUEST',errcode='P0001';end if;
   if not exists(select 1 from public.wow_workspaces w where w.id=requested)then raise exception using message='COMPANY_NOT_FOUND',errcode='P0001';end if;
   select count(*) into total_count from public.wow_sessions s join public.wow_accounts a on a.id=s.account_id
     where a.workspace_id=requested and (not(p_data?'reference') or md5('wow-observation:'||s.session_id::text)=p_data->>'reference');
   select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) into items from (
     select s.session_id as id,a.username,a.name,a.role,md5('wow-observation:'||s.session_id::text) as "displayReference",
       o.launch_mode as "launchMode",
       s.started_at as "startedAt",s.last_active_at as "lastActivityAt",s.closed_at as "closedAt",
       -- Provider IP and UA may describe WOW's Edge runtime. Neither is proof of a user's location/device.
       host(su.ip) as "providerIp",su.user_agent as "providerAgent",
       o.form_factor as "reportedDevice",o.platform_name as "reportedPlatform",o.browser_name as "reportedBrowser",
       o.browser_agent as "reportedAgent",o.screen_width as "reportedWidth",o.screen_height as "reportedHeight",
       o.model_name as "reportedModel",o.platform_version as "reportedPlatformVersion",o.browser_version as "reportedBrowserVersion",
       o.viewport_width as "reportedViewportWidth",o.viewport_height as "reportedViewportHeight",o.pixel_ratio as "reportedPixelRatio",
       o.last_reported_at as "reportedAt"
     from public.wow_sessions s
     join public.wow_accounts a on a.id=s.account_id
     left join auth.sessions su on su.id=s.session_id and su.user_id=a.id
     left join public.wow_client_device_observations o on o.session_id=s.session_id and o.account_id=a.id
     where a.workspace_id=requested and (not(p_data?'reference') or md5('wow-observation:'||s.session_id::text)=p_data->>'reference')
     order by s.started_at desc,s.session_id limit 40 offset page_offset) t;
   return jsonb_build_object('readOnly',true,
     'workspace',jsonb_build_object('id',requested),
     'section','devices','offset',page_offset,'total',total_count,
     'ipSource','Supabase Auth server connection; may be WOW Edge egress, not the end-user IP',
     'reportedDeviceConfidence','Client-reported and unverified; an unclosed session is not proof of presence',
     'items',items);
 end if;
 raise exception using message='INVALID_ACTION',errcode='P0001';
end $$;
revoke all on function public.wow_client_devices_rpc(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_client_devices_rpc(uuid,uuid,text,jsonb) to service_role;
commit;
