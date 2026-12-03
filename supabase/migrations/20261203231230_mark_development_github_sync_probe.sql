do $development_sync$
begin
  if public.wow_operations_health()->>'environment' is distinct from 'development' then
    raise exception 'This synchronization check is restricted to Mark Development';
  end if;
end $development_sync$;
