-- Edition assets contain only ciphertext. Provision separate keys per audience
-- once, retaining them on migration replay. No direct access from API roles.
create table if not exists wow_rewards.guide_keys (
 edition text not null, audience text not null check(audience in ('owner','employee')),
 material bytea not null check(octet_length(material)=32), primary key(edition,audience)
);
alter table wow_rewards.guide_keys enable row level security;
revoke all on wow_rewards.guide_keys from public,anon,authenticated,service_role;
insert into wow_rewards.guide_keys(edition,audience,material)
 select '728',audience,pg_catalog.sha256(pg_catalog.uuid_send(gen_random_uuid()) ||
    pg_catalog.uuid_send(gen_random_uuid()) || pg_catalog.uuid_send(gen_random_uuid()))
 from (values('owner'),('employee')) as audience_list(audience)
 on conflict(edition,audience) do nothing;

create or replace function public.wow_rewards_guide(p_user_id uuid,p_session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare access_state jsonb; audience_name text; secret text;
begin
 if p_user_id is null or p_session_id is null then raise exception 'ACCESS_DENIED'; end if;
 -- Reuse bound session, account and actual reward switches. Neither a client
 -- role nor a workspace argument can select the manager's edition.
 access_state:=public.wow_worker_rewards('notice',jsonb_build_object('userId',p_user_id,'sessionId',p_session_id));
 if not exists(select from public.wow_accounts a where a.id=p_user_id and wow_status.chat_member(a))
   then raise exception 'ACCESS_DENIED'; end if;
 if access_state->'canManage'='true'::jsonb then audience_name:='owner';
 elsif access_state->'canManage'='false'::jsonb and access_state->'enabled'='true'::jsonb then audience_name:='employee';
 else raise exception 'ACCESS_DENIED'; end if;
 select encode(k.material,'base64') into strict secret from wow_rewards.guide_keys k
  where k.edition='728' and k.audience=audience_name;
 return jsonb_build_object('role',audience_name,'edition','728','key',secret);
end $$;
revoke all on function public.wow_rewards_guide(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wow_rewards_guide(uuid,uuid) to service_role;
