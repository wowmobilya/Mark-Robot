-- Apply after cost-watch. Never enable billing on an existing approval device implicitly.
create table if not exists mark_cost.push_opt_in(
 subscription uuid primary key references public.wow_push_subscriptions(id) on delete cascade,
 binding uuid not null, consented_at timestamptz not null, attempted_at timestamptz,
 accepted_at timestamptz, outcome text
);
create table if not exists mark_cost.push_run(
 singleton boolean primary key default true check(singleton), ticket_hash bytea, owner_hash bytea,
 expires timestamptz not null, phase text not null, chosen uuid[]
);
alter table mark_cost.push_opt_in enable row level security;
alter table mark_cost.push_run enable row level security;
revoke all on mark_cost.push_opt_in,mark_cost.push_run from public,anon,authenticated,service_role;

create or replace function mark_cost.drop_consent() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not new.active or new.binding_id<>old.binding_id or new.session_id<>old.session_id
  or new.account_id<>old.account_id or new.device_id<>old.device_id then
  delete from mark_cost.push_opt_in where subscription=old.id;
 end if;
 return new;
end $$;
revoke all on function mark_cost.drop_consent() from public,anon,authenticated,service_role;
drop trigger if exists mark_cost_detach on public.wow_push_subscriptions;
create trigger mark_cost_detach after update on public.wow_push_subscriptions
 for each row when (old.device_id like 'admin-approval-%') execute function mark_cost.drop_consent();

create or replace function public.wow_billing_push(p_device text,p_enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); sid uuid:=(auth.jwt()->>'session_id')::uuid; device public.wow_push_active_devices;
begin
 perform public.wow_platform_require(uid,sid);
 select d.* into device from public.wow_push_active_devices d
 join mark_cost.worker w on w.recipient=sha256(convert_to(d.account_id::text,'UTF8'))
 where d.account_id=uid and d.session_id=sid and d.device_id=p_device
 and p_device ~ '^admin-approval-[a-f0-9-]{36}$' and d.p256dh is not null and d.auth_key is not null
 and (p_enabled is false or exists(select from public.wow_push_control where singleton and enabled));
 if not found then return '{"ok":true,"available":false,"enabled":false}';end if;
 if p_enabled is true then
  insert into mark_cost.push_opt_in as o(subscription,binding,consented_at)
  values(device.id,device.binding_id,clock_timestamp()) on conflict(subscription) do update
   set binding=excluded.binding,consented_at=excluded.consented_at,attempted_at=null,accepted_at=null,outcome=null
   where o.binding<>excluded.binding;
 elsif p_enabled is false then
  delete from mark_cost.push_opt_in where subscription=device.id and binding=device.binding_id;
 end if;
 return jsonb_build_object('ok',true,'available',true,'enabled',exists(select from mark_cost.push_opt_in
  where subscription=device.id and binding=device.binding_id));
end $$;
revoke all on function public.wow_billing_push(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wow_billing_push(text,boolean) to authenticated;

-- Retain only the hash from an authenticated observation; mail consumes its own ticket independently.
create or replace function mark_cost.push_observation() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.nonce_hash is not null and new.run_at is distinct from old.run_at and old.claimed_at>now()-interval '2 minutes'
    and new.run_at>=old.claimed_at and old.recipient=new.recipient then
  insert into mark_cost.push_run(singleton,ticket_hash,owner_hash,expires,phase)
  values(true,old.nonce_hash,old.recipient,old.claimed_at+interval '2 minutes','ready')
  on conflict(singleton) do update set ticket_hash=excluded.ticket_hash,owner_hash=excluded.owner_hash,
   expires=excluded.expires,phase=excluded.phase,chosen=null;
 end if;
 return new;
end $$;
revoke all on function mark_cost.push_observation() from public,anon,authenticated,service_role;
drop trigger if exists mark_cost_observed on mark_cost.worker;
create trigger mark_cost_observed after update of run_at on mark_cost.worker
 for each row execute function mark_cost.push_observation();

create or replace function public.mark_cost_push(op text,ticket uuid,data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r mark_cost.push_run; devices jsonb; targets uuid[]; v jsonb; e jsonb;
begin
 select * into r from mark_cost.push_run where singleton for update;
 if not found or ticket is null or r.ticket_hash is distinct from sha256(convert_to(ticket::text,'UTF8'))
    or r.expires<=clock_timestamp() or not exists(select from mark_cost.worker where recipient=r.owner_hash)
    then return '{"accepted":false}';end if;
 if op='finish' and r.phase='sending' then
  if jsonb_typeof(data->'outcomes') is distinct from 'array' or length(data::text)>1500 then return '{"accepted":false}';end if;
  for e in select value from jsonb_array_elements(data->'outcomes') loop
   if e->>'state' in ('accepted','expired','rejected','unknown','unavailable') then
    update mark_cost.push_opt_in set outcome=e->>'state',
     accepted_at=case when e->>'state'='accepted' then now() else accepted_at end
     where binding=any(r.chosen) and binding::text=e->>'binding';
   end if;
  end loop;
  update mark_cost.push_run set phase='done',chosen=null,ticket_hash=null where singleton;
  return '{"accepted":true}';
 end if;
 if not coalesce((op='prepare' and r.phase='ready') or (op='recheck' and r.phase='prepared'),false)
   then return '{"accepted":false}';end if;
 -- No recipient parameters. Bindings are rotated by the platform on identity or key changes.
 select jsonb_agg(jsonb_build_object('binding',binding_id,'language',language,'until',active_until,
   'subscription',jsonb_build_object('endpoint',endpoint,'keys',jsonb_build_object('p256dh',p256dh,'auth',auth_key)))),
   array_agg(binding_id) into devices,targets from (
  select d.* from public.wow_push_active_devices d
  join mark_cost.push_opt_in c on c.subscription=d.id and c.binding=d.binding_id
  join public.wow_platform_owners f on f.user_id=d.account_id and f.active
  join auth.users a on a.id=d.account_id and a.email_confirmed_at is not null
   and a.deleted_at is null and (a.banned_until is null or a.banned_until<=now()) and not coalesce(a.is_anonymous,false)
  where sha256(convert_to(d.account_id::text,'UTF8'))=r.owner_hash
  and d.device_id ~ '^admin-approval-[a-f0-9-]{36}$' and (op='prepare' or d.binding_id=any(r.chosen))
  and exists(select from public.wow_push_control where singleton and enabled)
  and exists(select from mark_cost.warnings w where w.created_at>now()-interval '6 hours'
   and (w.kind not in ('missing','forecast','stale','due','review','open','failed')
    or coalesce(w.confirmed_at,w.created_at)>=(select run_at from mark_cost.worker where singleton))
   and (w.owner_key is null or w.owner_key=r.owner_hash)
   and w.created_at>coalesce(c.attempted_at,c.consented_at-interval '6 hours') and w.created_at<=now())
  order by c.attempted_at nulls first,d.id limit 4
 ) eligible;
 if targets is null then
  update mark_cost.push_run set phase='done',ticket_hash=null,chosen=null where singleton;
  return '{"accepted":true,"devices":[]}';
 end if;
 if op='prepare' then
  v:=public.wow_push_worker('config','{}'::jsonb)->'vapid';
  update mark_cost.push_run set phase='prepared',chosen=targets where singleton;
  return jsonb_build_object('accepted',true,'devices',devices,'vapid',v);
 end if;
 -- Mark the exact set attempted before external handoff; never replay an ambiguous send.
 update mark_cost.push_opt_in set attempted_at=now(),outcome='unknown' where binding=any(targets);
 update mark_cost.push_run set phase='sending',chosen=targets where singleton;
 return jsonb_build_object('accepted',true,'allowed',targets);
end $$;
revoke all on function public.mark_cost_push(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mark_cost_push(text,uuid,jsonb) to service_role;
