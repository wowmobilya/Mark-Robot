-- Only the viewer's existing participant row supplies their own call disposition.
begin;
do $migration$
declare
  target regprocedure := 'public.wow_voice_service(text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(target);
  original text := $a$'status',c.status,'callerId',c.caller_id,'startedAt',c.started_at,'endedAt',c.ended_at,$a$;
  replacement text := original || $b$
     'selfParticipantStatus',p.status,'selfJoinedAt',p.joined_at,'selfLeftAt',p.left_at,$b$;
begin
  if strpos(definition,'join wow_voice.participants p on p.call_id=c.id and p.account_id=uid')=0 then
    raise exception 'Unexpected call history participant scope';
  end if;
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed voice history definition';
  end if;
  execute replace(definition,original,replacement);
end
$migration$;
commit;
