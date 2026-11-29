-- A send can race the same composer's already-dispatched draft save.
begin;
alter table wow_collab.members add column if not exists draft_write_id uuid;
do $upgrade$
declare
  target regprocedure:='public.wow_chat_service(text,jsonb)'::regprocedure;
  definition text:=pg_get_functiondef(target);
  part record;
begin
  for part in select * from (values
    ($old$set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1$old$,
     $new$set draft=txt,draft_mentions=items,draft_revision=m.draft_revision+1,draft_write_id=(p_data->>'draftWriteId')::uuid$new$),
    ($old$case when p_data ? 'draftRevision' then m.draft_revision=(p_data->>'draftRevision')::bigint else m.draft=txt end$old$,
     $new$case when p_data ? 'draftRevision' then
      m.draft_revision=(p_data->>'draftRevision')::bigint or
      (m.draft_revision-1=(p_data->>'draftRevision')::bigint and m.draft_write_id=(p_data->>'draftWriteId')::uuid)
      else m.draft=txt end$new$),
    ($old$draft_revision=m.draft_revision+1,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'$old$,
     $new$draft_revision=m.draft_revision+1,draft_write_id=null,typing_until=null
    where m.room_id=rid and m.account_id=uid and m.state='active'$new$)
  ) fragments(original,replacement)
  loop
    if strpos(definition,part.replacement)>0 then continue;end if;
    if (length(definition)-length(replace(definition,part.original,'')))/length(part.original)<>1 then
      raise exception 'Unexpected installed chat definition for draft handoff: %',target;
    end if;
    definition:=replace(definition,part.original,part.replacement);
  end loop;
  execute definition;
end $upgrade$;
commit;
