-- Install after company-books.sql. Isolated in-app activity for the second book.
-- No push outbox, first-company data, actor names, notes, prices or account IDs
-- enter the event projection. Existing receipts are not replayed at installation.
begin;
set local lock_timeout='4s';

-- No shared sequence. Numbers must not reveal activity in other tenants.
-- The head is transactional, so aborted commands never inflate unread counts.
create table if not exists wow_books.alert_heads(
 workspace uuid primary key references wow_books.companies(workspace) on delete cascade,
 latest bigint not null check(latest>0)
);
create table if not exists wow_books.alert_events(
 workspace uuid not null,
 id bigint not null check(id>0),
 command_id uuid not null,
 occurred_at timestamptz not null default clock_timestamp(),
 primary key(workspace,id),
 unique(workspace,command_id),
 foreign key(workspace,command_id) references wow_books.receipts(workspace,command_id) on delete cascade
);
create table if not exists wow_books.alert_preferences(
 workspace uuid not null references wow_books.companies(workspace) on delete cascade,
 account_id uuid not null references public.wow_accounts(id) on delete cascade,
 seen bigint not null default 0 check(seen>=0),
 muted boolean not null default false,
 primary key(workspace,account_id)
);
create index if not exists wow_books_alert_member_idx on wow_books.alert_preferences(account_id);
alter table wow_books.alert_heads enable row level security;
alter table wow_books.alert_events enable row level security;
alter table wow_books.alert_preferences enable row level security;
revoke all on wow_books.alert_heads,wow_books.alert_events,wow_books.alert_preferences
 from public,anon,authenticated,service_role;

-- The existing gateway inserts a receipt before posting the financial legs.
-- One event follows that receipt in the same transaction. This covers both
-- legs of a local transfer, and repeats never enter the trigger.
create or replace function wow_books.record_alert() returns trigger
 language plpgsql security definer set search_path='' as $$
declare next_id bigint;
begin
 -- Membership changes remain in the private owner audit.
 if new.action not in ('books.create','books.profile','books.box','books.sale','books.purchase','books.transfer')
   then return new;end if;
 insert into wow_books.alert_heads as h(workspace,latest) values(new.workspace,1)
   on conflict(workspace) do update set latest=h.latest+1 returning latest into next_id;
 insert into wow_books.alert_events(workspace,id,command_id) values(new.workspace,next_id,new.command_id);
 return new;
end $$;
revoke all on function wow_books.record_alert() from public,anon,authenticated,service_role;
drop trigger if exists wow_books_record_alert on wow_books.receipts;
create trigger wow_books_record_alert after insert on wow_books.receipts
 for each row execute function wow_books.record_alert();

create or replace function public.wow_book_alerts_service(p_action text,p_data jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 u uuid=(p_data->>'userId')::uuid;
 sid uuid=(p_data->>'sessionId')::uuid;
 ctx jsonb; w uuid; company_id uuid; company_name text;
 cursor_key text; cursor_value bigint=0;
 highest bigint; read_to bigint; silence boolean; result_items jsonb='[]';
begin
 if p_action is null or p_action not in ('books.alerts','books.badge','books.seen','books.mute')
   then raise exception 'INVALID_FINANCE_INPUT';end if;
 perform wow_apps.require_access(u,'accounting');
 -- Background badge reads must not extend the user's session.
 ctx=public.wow_actor(u,sid,(p_data->>'expectedSessionVersion')::bigint,p_action in ('books.seen','books.mute'),false);
 w=(ctx->>'workspaceId')::uuid;
 if w is null or ctx#>>'{account,role}'='customer' or
    (ctx#>>'{account,role}' is distinct from 'owner' and
      coalesce(wow_books.visibility(w,u),'first') not in ('second','both'))
   then raise exception 'ACCESS_DENIED';end if;
 select c.id,c.name,coalesce(h.latest,0) into company_id,company_name,highest
 from wow_books.companies c left join wow_books.alert_heads h on h.workspace=c.workspace
 where c.workspace=w;
 if not found then raise exception 'ACCESS_DENIED';end if;

 if p_action='books.seen' or (p_action='books.alerts' and p_data?'after') then
   cursor_key=case when p_action='books.seen' then 'through' else 'after' end;
   if jsonb_typeof(p_data->cursor_key) is distinct from 'string'
       or p_data->>cursor_key !~ '^(0|[1-9][0-9]{0,18})$'
       then raise exception 'INVALID_FINANCE_INPUT';end if;
   if (p_data->>cursor_key)::numeric>9223372036854775807 then raise exception 'INVALID_FINANCE_INPUT';end if;
   cursor_value=(p_data->>cursor_key)::bigint;
 end if;
 if p_action='books.seen' and cursor_value>0 then
   if cursor_value>highest or not exists(select from wow_books.alert_events where workspace=w and id=cursor_value)
     then raise exception 'INVALID_FINANCE_INPUT';end if;
   insert into wow_books.alert_preferences as pref(workspace,account_id,seen) values(w,u,cursor_value)
     on conflict(workspace,account_id) do update set seen=excluded.seen where pref.seen<excluded.seen;
 elsif p_action='books.mute' then
   if jsonb_typeof(p_data->'muted') is distinct from 'boolean' then raise exception 'INVALID_FINANCE_INPUT';end if;
   insert into wow_books.alert_preferences as pref(workspace,account_id,muted) values(w,u,(p_data->>'muted')::boolean)
     on conflict(workspace,account_id) do update set muted=excluded.muted where pref.muted is distinct from excluded.muted;
 end if;
 select seen,muted into read_to,silence from wow_books.alert_preferences where workspace=w and account_id=u;
 if p_action<>'books.badge' then
   -- Join only the newest 50 events. Trade classification requires posted legs,
   -- which did not yet exist when the receipt trigger ran.
   select coalesce(jsonb_agg(jsonb_build_object('id',e.id::text,'at',e.occurred_at,'action',r.action,
       'trade',r.action='books.transfer' and exists(
          select from wow_books.entries l where l.workspace=w and l.operation_id=e.command_id
            and l.paired_entry is not null and l.kind in ('sale','purchase')))
       order by e.id desc),'[]') into result_items
   from (select a.id,a.occurred_at,a.command_id from wow_books.alert_events a
     where a.workspace=w and a.id<=highest and a.id>case when p_action='books.alerts' then cursor_value else 0 end
     order by a.id desc limit 50) e
   join wow_books.receipts r on r.workspace=w and r.command_id=e.command_id;
 end if;
 return jsonb_build_object('companyId',company_id,'name',company_name,'unread',greatest(0,highest-coalesce(read_to,0)),
    'muted',coalesce(silence,false),'latest',highest::text,'items',result_items);
end $$;
revoke all on function public.wow_book_alerts_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_book_alerts_service(text,jsonb) to service_role;
commit;
