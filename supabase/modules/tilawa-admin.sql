-- Requires the separately maintained Tilawa accounts, review and access migrations.
-- Founder authorization is checked with the real JWT and live session on every RPC.
-- No company, workspace, role or caller-supplied actor is accepted.
create table if not exists tilawa.console_events(
  seq bigint generated always as identity primary key,
  event text not null,
  target text not null,
  actor uuid,
  created_at timestamptz not null default statement_timestamp()
);
create table if not exists tilawa.console_reads(
  actor uuid primary key, through_seq bigint not null
);
alter table tilawa.console_events enable row level security;
alter table tilawa.console_reads enable row level security;
revoke all on tilawa.console_events,tilawa.console_reads from public,anon,authenticated,service_role;
revoke all on sequence tilawa.console_events_seq_seq from public,anon,authenticated,service_role;


-- Capture registrations and requests, not heartbeat traffic or identifiers in push payloads.
create or replace function tilawa.console_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare kind text; subject text;
begin
  if tg_table_name='accounts' then
    if new.state not in ('pending','student') or
       (tg_op='UPDATE' and (new.state,new.role,new.display_name) is not distinct from (old.state,old.role,old.display_name))
       or exists(select from tilawa.account_access x where x.account_id=new.id and (x.deleted or x.blocked)) then
      return new;
    end if;
    kind:=new.state; subject:=new.id;
  elsif tg_table_name='channels' then
    if new.title is null or (tg_op='UPDATE' and old.title is not null) then return new; end if;
    kind:='publish'; subject:=new.id;
  else
    if new.token_digest is null or (tg_op='UPDATE' and old.token_digest is not null) then return new; end if;
    kind:='register'; subject:=new.id;
  end if;
  insert into tilawa.console_events(event,target) values(kind,subject);
  return new;
end $$;
revoke all on function tilawa.console_event() from public,anon,authenticated,service_role;
create or replace trigger console_registration after insert or update of state,role,display_name on tilawa.accounts
  for each row execute function tilawa.console_event();
create or replace trigger console_publication after insert or update of title on tilawa.channels
  for each row execute function tilawa.console_event();
create or replace trigger console_room after insert or update of token_digest on tilawa.rooms
  for each row execute function tilawa.console_event();

-- Old rooms may pre-date the host map. Never infer ownership from the room name.
create or replace view tilawa.console_rooms with (security_invoker=true) as
with ids as (
  select id from tilawa.channels where title is not null
  union select id from tilawa.rooms where token_digest is not null
  union select channel_id from tilawa.host_sessions where expires>now()
)
select k.id,c.title as name, c.title is not null and (r.id is null or r.token_digest is not null) and tilawa.room_open(k.id) as listed,
       greatest(c.created_at,r.created_at,z.updated_at,to_timestamp(h.issued/1000.0)) as at,
       coalesce(tilawa.room_open(k.id) and (r.id is null or r.token_digest is not null)
         and h.account_id=z.account_id and h.expires>now() and h.revision=a.revision and a.state='approved',false) as live,
       coalesce(z.account_id,h.account_id) as account_id,
       md5(jsonb_build_array(k.id,c.stamp,r.changed,h.issued,z.account_id,h.account_id,z.updated_at at time zone 'UTC')::text) as revision
from ids k left join tilawa.channels c on c.id=k.id left join tilawa.rooms r on r.id=k.id
left join tilawa.room_access z on z.channel_id=k.id left join tilawa.host_sessions h on h.channel_id=k.id
left join tilawa.accounts a on a.id=h.account_id
where not coalesce(z.closed,false);
revoke all on tilawa.console_rooms from public,anon,authenticated,service_role;

create or replace function tilawa.console_close(room_key text, owner_key text) returns void
language plpgsql security invoker set search_path='' as $$
declare ms bigint := floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
  insert into tilawa.room_access(channel_id,account_id,closed,updated_at)
    values(room_key,owner_key,true,now()) on conflict(channel_id)
    do update set closed=true,updated_at=now();
  update tilawa.channels set title=null,stamp=greatest(ms,stamp+1) where id=room_key;
  update tilawa.rooms set token_digest=null,changed=greatest(ms,changed+1) where id=room_key;
  delete from tilawa.room_requests where channel_id=room_key;
  delete from tilawa.host_sessions where channel_id=room_key;
end $$;
revoke all on function tilawa.console_close(text,text) from public,anon,authenticated,service_role;

-- All interactive decisions go through the combined check to prevent a previous
-- review client from re-approving a blocked account.
revoke all on function public.tilawa_admin_review(text,jsonb) from public,anon,authenticated,service_role;
create or replace function public.tilawa_admin(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  founder uuid:=auth.uid(); sid uuid:=(auth.jwt()->>'session_id')::uuid;
  op text:=payload->>'op'; key_id text:=payload->>'id'; rev text:=payload->>'revision';
  status_filter text:=coalesce(payload->>'filter','all'); term text:=lower(btrim(coalesce(payload->>'query','')));
  page_start integer; result jsonb; rows_json jsonb;
  person tilawa.accounts; info tilawa.account_access; room_row record;
  hi bigint; seen_seq bigint; newest_other bigint; newer bigint; waiting bigint;
  invalid constant jsonb:='{"ok":false}'; stale constant jsonb:='{"ok":true,"status":"stale"}';
  missing constant jsonb:='{"ok":true,"status":"missing"}';
begin
  if founder is null or sid is null then raise insufficient_privilege using message='ACCESS_DENIED'; end if;
  perform public.wow_platform_require(founder,sid);
  if action is distinct from 'platform.tilawaAdmin' or jsonb_typeof(payload) is distinct from 'object'
    or jsonb_typeof(payload->'op') is distinct from 'string' or pg_column_size(payload)>2048 then return invalid; end if;
  if op in ('overview','usage','alerts') and payload-'op'<>'{}'::jsonb then return invalid; end if;
  if op='overview' then
    select jsonb_build_object('ok',true,'at',statement_timestamp(),'accounts',count(*),
      'students',count(*) filter(where a.role='student'),
      'pending',count(*) filter(where a.state='pending' and not coalesce(x.blocked,false)),
      'approved',count(*) filter(where a.state='approved' and not coalesce(x.blocked,false)),
      'blocked',count(*) filter(where x.blocked),'rooms',(select count(*) from tilawa.console_rooms))
      into result from tilawa.accounts a left join tilawa.account_access x on x.account_id=a.id
      where not coalesce(x.deleted,false);
    return result;
  elsif op='usage' then
    select jsonb_build_object('ok',true,'tilawa',wow_limits.tilawa_summary() ||
      jsonb_build_object('listedChannels',(select count(*) from tilawa.console_rooms where listed)),
      'serverActivity',jsonb_build_object(
         'authorizedRooms',(select count(*) from tilawa.console_rooms where live),
         'registered24h',(select count(*) from tilawa.console_events where event='register' and created_at>statement_timestamp()-interval '24 hours')),
       'meterLimits',jsonb_build_object('sessions',count(*),'reports',coalesce(sum(reports),0),
      'maxReports',100000,'maxSessions',10000)) into result
      from tilawa.stream_samples where month_at=date_trunc('month',statement_timestamp() at time zone 'UTC')::date;
    return result;
  elsif op='alerts' then
    select count(*) into waiting from tilawa.accounts a left join tilawa.account_access x on x.account_id=a.id
      where a.state='pending' and not coalesce(x.blocked or x.deleted,false);
    select coalesce(max(seq),0) into hi from tilawa.console_events;
    select through_seq into seen_seq from tilawa.console_reads where actor=founder;
    select count(*),max(seq) into newer,newest_other from (select seq from tilawa.console_events where seq>coalesce(seen_seq,0) and seq<=hi
       and actor is distinct from founder order by seq desc limit 100) n;
    return jsonb_build_object('ok',true,'pending',waiting,'new',newer,'through',hi::text,'external',coalesce(newest_other,0)::text);
  elsif op='read' then
    if payload-array['op','through']<>'{}'::jsonb or coalesce(payload->>'through','') !~ '^[0-9]{1,18}$' then return invalid; end if;
    select coalesce(max(seq),0) into hi from tilawa.console_events;
    insert into tilawa.console_reads as s(actor,through_seq) values(founder,least(hi,(payload->>'through')::bigint))
      on conflict(actor) do update set through_seq=greatest(s.through_seq,excluded.through_seq);
    return '{"ok":true}';
  end if;
  if op in ('accounts','rooms','events') then
    if coalesce(payload->>'page','0') !~ '^[0-9]{1,5}$'
      or (payload ? 'page' and jsonb_typeof(payload->'page')<>'number')
      or (op<>'accounts' and payload-array['op','page']<>'{}'::jsonb) then return invalid; end if;
    page_start:=coalesce((payload->>'page')::integer,0)*20;
    if op='accounts' then
      if payload-array['op','page','query','filter']<>'{}'::jsonb or char_length(term)>60
        or (payload ? 'query' and jsonb_typeof(payload->'query')<>'string')
        or (payload ? 'filter' and jsonb_typeof(payload->'filter')<>'string')
        or status_filter not in ('all','student','pending','approved','blocked','denied') then return invalid; end if;
      select jsonb_agg(to_jsonb(b) order by b.at desc,b.id) into rows_json from (
        select a.id,a.display_name as name,a.role,a.state,a.revision::text as revision,a.updated_at as at,
          coalesce(x.blocked,false) as blocked,x.last_seen as seen
        from tilawa.accounts a left join tilawa.account_access x on x.account_id=a.id
        where not coalesce(x.deleted,false)
          and (status_filter='all' or (status_filter='blocked' and x.blocked)
            or (status_filter=a.state and not coalesce(x.blocked,false)))
          and (term='' or strpos(lower(a.display_name),term)>0 or strpos(a.id,term)>0)
        order by a.updated_at desc,a.id limit 21 offset page_start
      ) b;
    elsif op='rooms' then
      select jsonb_agg(to_jsonb(b) order by b.at desc,b.id) into rows_json from (
        select id,name,at,live,listed,revision from tilawa.console_rooms order by at desc,id limit 21 offset page_start
      ) b;
    else
      select jsonb_agg(to_jsonb(b)-'seq' order by b.seq desc) into rows_json from (
        select seq,event,target as id,created_at as at from tilawa.console_events order by seq desc limit 21 offset page_start
      ) b;
    end if;
    rows_json:=coalesce(rows_json,'[]'::jsonb);
    return jsonb_build_object('ok',true,'items',rows_json-20,'more',jsonb_array_length(rows_json)>20);
  end if;
  if op not in ('approve','deny','revoke','block','unblock','delete','device','close')
    or payload-array['op','id','revision']<>'{}'::jsonb
    or jsonb_typeof(payload->'id') is distinct from 'string' or key_id !~ '^d18f0[0-9a-f]{27}$'
    or jsonb_typeof(payload->'revision') is distinct from 'string' then return invalid; end if;
  if op='close' then
    if rev !~ '^[0-9a-f]{32}$' then return invalid; end if;
    perform pg_advisory_xact_lock(17426355,hashtext(key_id));
    perform 1 from tilawa.room_access where channel_id=key_id for update;
    perform pg_advisory_xact_lock(17426354,113082);
    perform pg_advisory_xact_lock(17426354,113083);
    perform pg_advisory_xact_lock(17426354,113086);
    select * into room_row from tilawa.console_rooms where id=key_id;
    if not found then return missing; end if;
    if room_row.revision<>rev then return stale; end if;
    perform tilawa.console_close(key_id,room_row.account_id);
  else
    if rev !~ '^[1-9][0-9]{0,17}$' then return invalid; end if;
    -- Match tilawa_access lock order. Recheck after waiting for the writer.
    select * into info from tilawa.account_access where account_id=key_id for update;
    if not found then
      insert into tilawa.account_access(account_id) select id from tilawa.accounts where id=key_id on conflict do nothing;
      select * into info from tilawa.account_access where account_id=key_id for update;
    end if;
    if info.account_id is null or info.deleted then return missing; end if;
    select * into person from tilawa.accounts where id=key_id for update;
    if not found then return missing; end if;
    if person.revision::text<>rev then return stale; end if;
    if op='device' then
      insert into tilawa.console_events(event,target,actor) values(op,key_id,founder);
      return jsonb_build_object('ok',true,'status','ok','ip',host(info.last_ip),'device',info.device,'seen',info.last_seen);
    elsif op in ('approve','deny','revoke') then
      if info.blocked then return stale; end if;
      result:=public.tilawa_admin_review('platform.tilawaReview',payload);
      if result->>'status' is distinct from 'ok' then return result; end if;
      if op='revoke' then delete from tilawa.host_sessions where account_id=key_id; end if;
    else
      if (op='block' and info.blocked) or (op='unblock' and not info.blocked) then return stale; end if;
      if op='delete' then
        -- Retain a disabled key, not an active profile. Close owned rooms atomically.
        for room_row in select channel_id from tilawa.room_access where account_id=key_id and not closed order by channel_id for update loop
          perform tilawa.console_close(room_row.channel_id,key_id);
        end loop;
        update tilawa.account_access set blocked=true,deleted=true,last_ip=null,device=null,last_seen=null where account_id=key_id;
        update tilawa.accounts set display_name='∅',state='student',role='student',revision=revision+1,updated_at=now() where id=key_id;
      else
        update tilawa.account_access set blocked=(op='block') where account_id=key_id;
        update tilawa.accounts set state=case when role='student' then 'student' else 'pending' end,
          revision=revision+1,updated_at=now() where id=key_id;
      end if;
    end if;
  end if;
  insert into tilawa.console_events(event,target,actor) values(op,key_id,founder);
  return '{"ok":true,"status":"ok"}';
end $$;
revoke all on function public.tilawa_admin(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.tilawa_admin(text,jsonb) to authenticated;
