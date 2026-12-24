-- Extend the existing post-commit owner queue to customer and product records.
-- Apply after the Accounting catch-up and management push modules.
begin;
do $patch$
declare
  guard text;
  body text;
  anchor text;
  expanded text;
begin
  select pg_get_constraintdef(oid) into strict guard
    from pg_constraint
    where conrelid='public.wow_push_events'::regclass
      and conname='wow_push_events_source_check';
  if strpos(guard,'''catalog.product''')=0 then
    if left(guard,7)<>'CHECK (' or right(guard,1)<>')' or strpos(guard,'''proforma''')=0 then
      raise exception 'UNEXPECTED_PUSH_SOURCE_GUARD';
    end if;
    alter table public.wow_push_events drop constraint wow_push_events_source_check;
    execute 'alter table public.wow_push_events add constraint wow_push_events_source_check check (('||
      substr(guard,8,length(guard)-8)||') or '||
      $g$(recipient_id is null and actor_id is not null and record_revision>0 and action in ('created','deleted')
        and ((record_store='products' and kind='catalog.product') or
             (record_store='companies' and kind='catalog.customer'))))$g$;
  end if;

  body:=pg_get_functiondef('public.wow_push_enqueue(uuid,uuid,jsonb,text)'::regprocedure);
  anchor:=$a$e->>'store'='settings' and e->>'kind' in ('expense','receipt') and e->>'id' like 'cashbox-entry/%'$a$;
  expanded:=anchor||$a$ or
        e->>'action' in ('created','deleted') and (
          e->>'store'='products' and e->>'kind'='catalog.product' or
          e->>'store'='companies' and e->>'kind'='catalog.customer')$a$;
  if strpos(body,'''catalog.product''')=0 then
    if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_ENQUEUE';end if;
    execute replace(body,anchor,expanded);
  end if;

  body:=pg_get_functiondef('public.wow_push_worker(text,jsonb)'::regprocedure);
  anchor:=$a$event.record_store in ('invoices','payments','settings') and sub.account_role='owner'$a$;
  expanded:=$a$(event.record_store in ('invoices','payments','settings')
       or event.kind in ('catalog.product','catalog.customer') and wow_apps.permitted(sub.account_id,'accounting'))
       and sub.account_role='owner'$a$;
  if strpos(body,'''catalog.product''')=0 then
    if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_PUSH_WORKER';end if;
    execute replace(body,anchor,expanded);
  end if;

  body:=pg_get_functiondef('public.wow_business_catchup(text,text,text,jsonb)'::regprocedure);
  anchor:=$a$e.record_store in ('invoices','payments','settings')$a$;
  expanded:=$a$(e.record_store in ('invoices','payments','settings') or
        (p_app='accounting' and e.kind in ('catalog.product','catalog.customer')))$a$;
  if strpos(body,'''catalog.product''')=0 then
    if array_length(string_to_array(body,anchor),1) is distinct from 2 then raise exception 'UNEXPECTED_ACCOUNTING_CATCHUP';end if;
    execute replace(body,anchor,expanded);
  end if;
end $patch$;
commit;
