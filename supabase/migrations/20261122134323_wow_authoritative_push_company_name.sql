CREATE OR REPLACE FUNCTION public.wow_push_worker(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare job public.wow_push_jobs; sub public.wow_push_active_devices; event public.wow_push_events; jobs jsonb='[]'; token text; vapid_public text; vapid_private text; subject text; outcome text; delay_seconds integer; enabled boolean; verified jsonb; delivery_until timestamptz;
begin
  select c.enabled into enabled from public.wow_push_control c where singleton;
  if p_action='config' then
    select decrypted_secret into token from vault.decrypted_secrets where name='wow_push_worker_token';
    select decrypted_secret into vapid_public from vault.decrypted_secrets where name='wow_push_vapid_public';
    select decrypted_secret into vapid_private from vault.decrypted_secrets where name='wow_push_vapid_private';
    select decrypted_secret into subject from vault.decrypted_secrets where name='wow_push_vapid_subject';
    if length(coalesce(token,''))<32 or length(coalesce(vapid_public,''))<>87 or length(coalesce(vapid_private,''))<>43 then raise exception using message='PUSH_NOT_CONFIGURED',errcode='P0001'; end if;
    return jsonb_build_object('workerTokenHash',encode(extensions.digest(convert_to(token,'UTF8'),'sha256'),'hex'),
      'vapid',jsonb_build_object('publicKey',vapid_public,'privateKey',vapid_private,'subject',subject));
  end if;
  if p_action='wake' then
    -- A completed worker can immediately drain the next bounded page. The
    -- trigger's one-second coalescing must not strand a burst until Cron.
    update public.wow_push_control set last_wake_at=null where singleton;
    perform public.wow_push_wake();return '{}';
  end if;
  if p_action='claim' then
    if not coalesce(enabled,false) then return jsonb_build_object('jobs','[]'::jsonb);end if;
    if to_regprocedure('wow_notify.handoff(integer)') is not null then perform wow_notify.handoff(16);end if;
    -- Invalid recipients are cancelled on preparation of this bounded lease page.
    update public.wow_push_jobs set status='failed',last_error='RETRY_LIMIT',lease_token=null,lease_until=null
      where id in (select j.id from public.wow_push_jobs j where j.attempts>=12 and
       (j.status='pending' or j.status='leased' and j.lease_until<=now()) order by j.id for update skip locked limit 40);
    for job in select * from public.wow_push_jobs where attempts<12 and
      (status='pending' and next_attempt_at<=now() or status='leased' and lease_until<=now()) order by next_attempt_at,id for update skip locked limit 20 loop
      update public.wow_push_jobs set status='leased',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' where id=job.id returning * into job;
      jobs=jobs||jsonb_build_array(jsonb_build_object('jobId',job.id::text,'leaseToken',job.lease_token));
    end loop;
    return jsonb_build_object('jobs',jobs);
  end if;
  select * into job from public.wow_push_jobs where id=(p_data->>'jobId')::bigint and lease_token=(p_data->>'leaseToken')::uuid and status='leased' for update;
  if job.id is null then return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;end if;
  if p_action in ('prepare','recheck') then
    select * into sub from public.wow_push_active_devices where id=job.subscription_id;
    select * into event from public.wow_push_events where id=job.event_id;
    if coalesce(enabled,false) and sub.id is not null and sub.workspace_id=event.workspace_id and event.created_at>now()-interval '24 hours' then
      if event.record_store in ('invoices','payments','settings') and sub.account_role='owner' and event.recipient_id is null then
        verified=event.details;
      elsif event.record_store='test' and event.actor_id=sub.account_id then verified='{}';
      elsif event.recipient_id=sub.account_id and to_regprocedure('wow_notify.payload(text,text,uuid,uuid)') is not null then
        verified=wow_notify.payload(event.kind,event.record_id->>'id',event.workspace_id,sub.account_id);
      end if;
    end if;
    if verified is null then
      update public.wow_push_jobs set status='cancelled',last_error='RECIPIENT_UNAVAILABLE',lease_token=null,lease_until=null where id=job.id;
      return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;
    end if;
    if job.lease_until<=now() then
      update public.wow_push_jobs set status=case when attempts>=12 then 'failed' else 'pending' end,last_error='LEASE_EXPIRED',
        next_attempt_at=now()+interval '15 seconds',lease_token=null,lease_until=null where id=job.id;
      return case when p_action='recheck' then jsonb_build_object('allowed',false) else jsonb_build_object('cancelled',true) end;
    end if;
    if p_action='recheck' then return jsonb_build_object('allowed',true);end if;
    delivery_until=least(event.created_at+interval '24 hours',sub.active_until,(verified->>'expiresAt')::timestamptz);
    return jsonb_build_object('event',jsonb_build_object('id',event.id,'kind',event.kind,'action',event.action,'details',verified,'createdAt',event.created_at),
      'subscription',jsonb_build_object('endpoint',sub.endpoint,'keys',jsonb_build_object('p256dh',sub.p256dh,'auth',sub.auth_key),'expirationTime',case when sub.expires_at is not null then extract(epoch from sub.expires_at)*1000 end),
      'recipient',jsonb_build_object('workspaceId',sub.workspace_id,'companyName',(select w.name from public.wow_workspaces w where w.id=sub.workspace_id),'userId',sub.account_id,'deviceId',sub.device_id,'language',sub.language,
        'bindingId',sub.binding_id,'sessionVersion',sub.session_version,'validUntil',delivery_until));
  end if;
  if p_action='finish' then
    outcome=p_data->>'status';if outcome not in ('sent','retry','dead','failed','cancelled') then raise exception using message='INVALID_PUSH_RESULT',errcode='P0001';end if;
    if outcome='retry' and job.attempts>=12 then outcome='failed';end if;
    delay_seconds=least(3600,greatest(15,coalesce((p_data->>'retryAfter')::integer,least(1800,(15*power(2,greatest(0,job.attempts-1)))::integer)))+(job.id%7)::integer);
    update public.wow_push_jobs set status=case when outcome='retry' then 'pending' else outcome end,
      next_attempt_at=case when outcome='retry' then now()+make_interval(secs=>delay_seconds) else next_attempt_at end,
      last_http_status=(p_data->>'httpStatus')::integer,last_error=left(p_data->>'errorCode',80),lease_token=null,lease_until=null,
      sent_at=case when outcome='sent' then now() else sent_at end where id=job.id;
    if outcome='dead' then update public.wow_push_subscriptions set active=false,last_error='ENDPOINT_GONE',updated_at=now() where id=job.subscription_id;end if;
    return jsonb_build_object('accepted',true);
  end if;
  raise exception using message='UNKNOWN_ACTION',errcode='P0001';
end $function$;
