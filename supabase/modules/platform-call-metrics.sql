-- Service-only, read-only totals for the founder. Never include rooms,
-- identities, participants or signaling payloads in the platform feed.
begin;
create index if not exists wow_voice_calls_created_at on wow_voice.calls(created_at);

create or replace function public.wow_platform_call_metrics(p_user uuid,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  captured timestamptz:=statement_timestamp();
  totals jsonb;
begin
  perform public.wow_platform_require(p_user,p_session);

  -- Active calls have a two-hour maximum lease. One indexed rolling window
  -- covers them all. Count a video upgrade once, using the latest call kind.
  -- Expired leases can remain in the log until the next workspace request.
  select jsonb_build_object(
    'capturedAt',captured,
    'activeAudio',count(*) filter(where connected and live and kind='audio'),
    'activeVideo',count(*) filter(where connected and live and kind='video'),
    'ringing',count(*) filter(where status='ringing' and ended_at is null and expires_at>captured and ring_until>captured),
    'audio24h',count(*) filter(where connected and kind='audio'),
    'video24h',count(*) filter(where connected and kind='video'),
    'missed24h',count(*) filter(where status='missed' or
      (status in ('ringing','active') and expires_at<=captured and started_at is null))
  ) into totals
  from (
    select c.kind,c.status,c.started_at,c.ended_at,c.expires_at,c.ring_until,
      c.started_at is not null and c.started_at<=captured as connected,
      c.status='active' and c.ended_at is null and c.expires_at>captured as live
    from wow_voice.calls c
    where c.created_at>=captured-interval '24 hours' and c.created_at<=captured
  ) recent;

  return jsonb_build_object('enabled',public.wow_relay_enabled(),'calls',totals);
end $$;
revoke all on function public.wow_platform_call_metrics(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wow_platform_call_metrics(uuid,uuid) to service_role;
commit;
