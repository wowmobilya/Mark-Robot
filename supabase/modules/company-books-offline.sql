-- Install after company-book-notifications. Identity is still derived solely from
-- wow_actor. A client may assert the company it prepared a write for, never select it.
begin;
set local lock_timeout='4s';
do $migration$
declare fn regprocedure; src text; anchor text; guard text;
begin
 for fn,anchor,guard in select * from (values
   ('public.wow_books_service(text,jsonb)'::regprocedure,
    $a$select * into book from wow_books.companies where workspace=w;$a$,
    $b$if p_data?'expectedCompanyId' and (book.id is null or (p_data->>'expectedCompanyId') is distinct from book.id::text)
       then raise exception 'ACCESS_DENIED';end if;$b$),
   ('public.wow_book_alerts_service(text,jsonb)'::regprocedure,
    $a$if not found then raise exception 'ACCESS_DENIED';end if;$a$,
    $b$if p_data?'expectedCompanyId' and (p_data->>'expectedCompanyId') is distinct from company_id::text
       then raise exception 'ACCESS_DENIED';end if;$b$)
 ) as x(proc,needle,addition)
 loop
   src=pg_get_functiondef(fn);
   if position(guard in src)>0 then continue;end if;
   if length(src)-length(replace(src,anchor,''))<>length(anchor)
      then raise exception 'UNEXPECTED_COMPANY_BOOK_FUNCTION %',fn;end if;
   execute replace(src,anchor,anchor||chr(10)||' '||guard);
 end loop;
end $migration$;
commit;
