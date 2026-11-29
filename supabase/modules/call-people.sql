-- Ordinary contact searches retain their full permitted audience. Call searches
-- apply the same active-account and chat access requirements as voice invitations.
begin;
do $migration$
declare
  target regprocedure := 'public.wow_chat_service(text,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(target);
  original text := $a$and (not coalesce((p_data->>'staffOnly')::boolean,false) or a.role<>'customer')$a$;
  replacement text := original || $b$
    and (not coalesce((p_data->>'callableOnly')::boolean,false) or
      (ctx#>>'{account,role}'='owner' or (ctx#>'{account,permissions}') ? 'chat.edit')
      and (a.role='owner' or 'chat.edit'=any(a.permissions)))$b$;
begin
  if strpos(definition,'where a.workspace_id=wid and wow_collab.peer(uid,a)')=0 then
    raise exception 'Unexpected contact directory scope';
  end if;
  if strpos(definition,replacement)>0 then return;end if;
  if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
    raise exception 'Unexpected installed chat directory definition';
  end if;
  execute replace(definition,original,replacement);
end
$migration$;
commit;
