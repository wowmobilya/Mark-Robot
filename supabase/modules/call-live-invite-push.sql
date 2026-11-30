-- Requires call-live-invites and the installed native/call/missed push stack.
begin;
do $migration$
declare f text;target regprocedure;prior text;after_patch text;
begin
 for target,prior,after_patch in values
 ('wow_voice.enqueue_incoming_call()'::regprocedure,
  'c.status<>''ringing'' or c.ring_until<=now()', '(c.status<>''ringing'' and (c.status<>''active'' or new.invite_until is null)) or coalesce(new.invite_until,c.ring_until)<=now()'),
 ('wow_voice.queue_missed_call()'::regprocedure,'c.status<>''ringing'' or new.account_id', '(c.status<>''ringing'' and (c.status<>''active'' or new.invite_until is null)) or new.account_id'),
 ('wow_voice.queue_missed_call()'::regprocedure,'notice_id,d.id,c.ring_until','notice_id,d.id,coalesce(new.invite_until,c.ring_until)'),
 ('wow_voice.enqueue_incoming_call()'::regprocedure,'''call'',''created'',''{}'',c.created_at','''call'',''created'',''{}'',case when new.invite_until is not null then now() else c.created_at end'),
 ('wow_voice.queue_missed_call()'::regprocedure,'''call.missed'',''created'',''{}'',c.created_at','''call.missed'',''created'',''{}'',case when new.invite_until is not null then now() else c.created_at end'),
 ('wow_voice.queue_native_ring_end()'::regprocedure,'c.ring_until<=now()', 'coalesce(new.invite_until,c.ring_until)<=now()')
 loop
  f:=pg_get_functiondef(target);
  if strpos(f,after_patch)>0 then continue;end if;
  if (length(f)-length(replace(f,prior,'')))/length(prior)<>1 then raise exception 'Unexpected notification definition for %',target;end if;
  execute replace(f,prior,after_patch);
 end loop;

 target:='wow_notify.payload(text,text,uuid,uuid)'::regprocedure;
 f:=pg_get_functiondef(target);
 if strpos(f,'Live call-only attendee')=0 then
 prior:=substring(f from '(?i)\mbegin\M');
 if prior is null then raise exception 'Missing notification function body';end if;
 f:=overlay(f placing prior||$branch$
 -- Live call-only attendee. Current accounts and call/recipient/room association are
 -- checked again immediately before transport. No chat membership or media is returned.
 if p_kind in ('call','call.cancel','call.missed') and exists(select from wow_voice.participants p
    where p.call_id=p_source::uuid and p.account_id=p_recipient and p.invite_until is not null) then
   select jsonb_build_object('callId',c.id,'roomId',r.id,'mediaKind',c.kind,'callerName',left(caller.name,80),
       'expiresAt',case when p_kind='call.missed' then p.invite_until+interval '24 hours' else p.invite_until end)
   into notice from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id
   join wow_collab.rooms r on r.id=c.room_id and r.workspace_id=c.workspace_id and r.active
   join public.wow_accounts caller on caller.id=c.caller_id and caller.workspace_id=c.workspace_id
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.id=p_source::uuid and c.workspace_id=p_workspace and p.account_id=p_recipient and p.invite_until is not null
    and a.role<>'customer' and wow_collab.eligible(a) and wow_collab.eligible(caller)
    and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions))
    and ((p_kind='call' and p.status='invited' and private_voice.live_guest(c.id,a.id))
      or (p_kind='call.cancel' and p.status<>'invited' and p.invite_until>now())
      or (p_kind='call.missed' and p.joined_at is null and p.status in ('left','invited')
          and c.status<>'declined' and now() between p.invite_until and p.invite_until+interval '24 hours'));
   return notice;
 end if;
$branch$ from strpos(f,prior) for length(prior));
 execute f;
 end if;
end $migration$;
commit;
