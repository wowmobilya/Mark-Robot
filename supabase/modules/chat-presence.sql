-- Per-account chat activity, disclosed only to mutually eligible direct peers.
begin;
create table if not exists wow_collab.chat_presence (
 account_id uuid primary key references public.wow_accounts(id) on delete cascade,
 workspace_id uuid not null references public.wow_workspaces(id),
 show_activity boolean not null default true,
 seen_at timestamptz
);
alter table wow_collab.chat_presence enable row level security;
revoke all on wow_collab.chat_presence from public,anon,authenticated;
create or replace function public.wow_chat_presence_service(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(p_data->>'userId')::uuid; sid uuid:=(p_data->>'sessionId')::uuid;
 rid uuid:=(p_data->>'roomId')::uuid; ctx jsonb; wid uuid; setting boolean; observed timestamptz;
begin
 if p_action not in ('status','privacy') then raise exception using message='INVALID_ACTION'; end if;
 ctx:=public.wow_actor(uid,sid,null,false,false); wid:=(ctx->>'workspaceId')::uuid;
 if ctx#>>'{account,role}'<>'owner' and not ((ctx#>'{account,permissions}') ? 'chat.view') then
  raise exception using message='ACCESS_DENIED';
 end if;
 insert into wow_collab.chat_presence(account_id,workspace_id)
 values(uid,wid) on conflict(account_id) do nothing;
 if p_action='privacy' then
  if jsonb_typeof(p_data->'enabled')<>'boolean' then raise exception using message='INVALID_INPUT'; end if;
  setting:=(p_data->>'enabled')::boolean;
  update wow_collab.chat_presence set show_activity=setting, seen_at=case when setting then now() else null end where account_id=uid and workspace_id=wid;
  return jsonb_build_object('enabled',setting);
 end if;
 update wow_collab.chat_presence set seen_at=case when show_activity then now() else null end
 where account_id=uid and workspace_id=wid returning show_activity into setting;
 if rid is not null and setting then
  select p.seen_at into observed
  from wow_collab.rooms r
  join wow_collab.members own on own.room_id=r.id and own.account_id=uid and own.state='active'
  join wow_collab.members other on other.room_id=r.id and other.account_id<>uid and other.state='active'
  join public.wow_accounts a on a.id=other.account_id and a.workspace_id=wid and wow_collab.peer(uid,a)
  join wow_collab.chat_presence p on p.account_id=a.id and p.workspace_id=wid and p.show_activity
  where r.id=rid and r.workspace_id=wid and r.active and r.kind='direct'
    and wow_collab.room_allowed(uid,ctx#>>'{account,role}',r)
  limit 1;
 end if;
 return jsonb_build_object('enabled',setting,'lastSeenAt',observed);
end $$;
revoke all on function public.wow_chat_presence_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.wow_chat_presence_service(text,jsonb) to service_role;
commit;
