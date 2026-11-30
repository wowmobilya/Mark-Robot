begin;
alter table wow_voice.participants add column if not exists invite_until timestamptz;

-- Guests receive a call capability only. No row is ever added to chat membership.
create or replace function private_voice.live_guest(cid uuid,uid uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id
   join public.wow_accounts a on a.id=p.account_id and a.workspace_id=c.workspace_id
   where c.id=cid and p.account_id=uid and p.invite_until is not null
   and c.status='active' and c.expires_at>now() and (p.status='joined' or p.status='invited' and p.invite_until>now())
   and a.role<>'customer' and wow_collab.eligible(a)
   and (a.role='owner' or 'chat.view'=any(a.permissions) and 'chat.edit'=any(a.permissions)))
$$;
revoke all on function private_voice.live_guest(uuid,uuid) from public,anon,authenticated;

create or replace function private_voice.invitable(cid uuid,uid uuid,target public.wow_accounts) returns boolean
language sql stable set search_path='' as $$
 select target.role<>'customer' and wow_collab.peer(uid,target) and
   (target.role='owner' or 'chat.view'=any(target.permissions) and 'chat.edit'=any(target.permissions))
   and not exists(select from wow_voice.participants p join public.wow_accounts a on a.id=p.account_id
       where p.call_id=cid and p.status in ('invited','joined') and not wow_collab.can_message(a.role,target.role))
$$;
revoke all on function private_voice.invitable(uuid,uuid,public.wow_accounts) from public,anon,authenticated;

create or replace function pg_temp.replace_voice_once(src text,old text,new_part text) returns text
language plpgsql as $$
begin
 src:=replace(src,chr(13)||chr(10),chr(10));
 old:=replace(old,chr(13)||chr(10),chr(10));
 new_part:=replace(new_part,chr(13)||chr(10),chr(10));
 if (length(src)-length(replace(src,old,'')))/length(old)<>1 then raise exception 'Unexpected voice definition at %',left(old,80);end if;
 return replace(src,old,new_part);
end $$;
do $upgrade$
declare f text:=pg_get_functiondef('public.wow_voice_service(text,jsonb)'::regprocedure);
 a text:=pg_get_functiondef('private_voice.allowed()'::regprocedure);
begin
 f:=replace(f,chr(13),'');a:=replace(a,chr(13),'');
 if strpos(f,'private_voice.invitable(')=0 then
 f:=pg_temp.replace_voice_once(f,$s$'connected','history') then$s$,$s$'connected','history','people','invite') then$s$);
 f:=pg_temp.replace_voice_once(f,'c.ring_until<=now() and p.status=', 'coalesce(p.invite_until,c.ring_until)<=now() and p.status=');
 f:=pg_temp.replace_voice_once(f,$s$'participantStatus',p.status,'expiresAt',c.expires_at$s$,$s$'participantStatus',p.status,'callOnly',p.invite_until is not null,
      'expiresAt',case when p.status='invited' then least(coalesce(p.invite_until,c.ring_until),c.expires_at) else c.expires_at end$s$);
 f:=pg_temp.replace_voice_once(f,$s$join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
     where c.workspace_id=wid$s$,$s$left join wow_collab.members m on m.room_id=r.id and m.account_id=uid and m.state='active'
     where c.workspace_id=wid$s$);
 f:=pg_temp.replace_voice_once(f,$s$and c.status in ('ringing','active') and wow_collab.room_allowed(uid,actor_role,r)$s$,$s$and c.status in ('ringing','active') and ((m.account_id is not null and wow_collab.room_allowed(uid,actor_role,r)) or private_voice.live_guest(c.id,uid))$s$);
 f:=pg_temp.replace_voice_once(f,$s$if cal.id is null or not exists($s$,$s$if cal.id is null or not exists(select from wow_collab.rooms room where room.id=cal.room_id and room.active and room.workspace_id=wid)
   or not private_voice.live_guest(cal.id,uid) and not exists($s$);
 f:=pg_temp.replace_voice_once(f,$s$or cal.ring_until<=now() then$s$,$s$or coalesce((select p.invite_until from wow_voice.participants p where p.call_id=cid and p.account_id=uid),cal.ring_until)<=now() then$s$);
 f:=pg_temp.replace_voice_once(f,$s$'expiresAt',cal.expires_at,'participants',participants$s$,$s$'expiresAt',cal.expires_at,'callOnly',exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.invite_until is not null),'participants',participants$s$);
 -- Lock in the same order as call.start, serializing capacity and busy checks.
 f:=pg_temp.replace_voice_once(f,'select * into cal from wow_voice.calls c
   where c.id=cid',$s$if p_action='invite' then perform pg_advisory_xact_lock(hashtext('wow-voice:'||wid::text));end if;
 select * into cal from wow_voice.calls c
   where c.id=cid$s$);
 f:=pg_temp.replace_voice_once(f,$s$ if p_action in ('accept','decline') then$s$,$s$
 if p_action in ('people','invite') then
   if cal.room_id is distinct from (p_data->>'roomId')::uuid or cal.status<>'active' or actor_role='customer'
    or not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=uid and p.status='joined' and p.invite_until is null)
   then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   if p_action='people' then
     select coalesce(jsonb_agg(jsonb_build_object('id',person.id,'name',person.name) order by person.name,person.id),'[]')
     into items from (select a.id,a.name from public.wow_accounts a where a.workspace_id=wid
       and private_voice.invitable(cid,uid,a) and strpos(lower(a.name),lower(left(coalesce(p_data->>'query',''),80)))>0
       and not exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=a.id)
       order by a.name,a.id limit 30) person;
     return jsonb_build_object('people',items);
   end if;
   if not exists(select from public.wow_accounts a where a.id=(p_data->>'targetId')::uuid and a.workspace_id=wid and private_voice.invitable(cid,uid,a))
    then raise exception using message='ACCESS_DENIED',errcode='P0001';end if;
   if exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=(p_data->>'targetId')::uuid and p.status in ('invited','joined') and p.invite_until is not null)
     then return jsonb_build_object('ok',true);end if;
   if exists(select from wow_voice.participants p where p.call_id=cid and p.account_id=(p_data->>'targetId')::uuid)
    or (select count(*) from wow_voice.participants p where p.call_id=cid and p.status in ('joined','invited'))>=4
     then raise exception using message='VOICE_PARTICIPANTS_UNAVAILABLE',errcode='P0001';end if;
   if exists(select from wow_voice.participants p join wow_voice.calls c on c.id=p.call_id where c.workspace_id=wid
     and p.account_id=(p_data->>'targetId')::uuid and c.status in ('ringing','active') and c.expires_at>now() and p.status in ('joined','invited'))
    then raise exception using message='VOICE_BUSY',errcode='P0001';end if;
   insert into wow_voice.participants(call_id,account_id,status,invite_until) values(cid,(p_data->>'targetId')::uuid,'invited',least(cal.created_at+interval '2 hours',now()+interval '40 seconds'));
   return jsonb_build_object('ok',true);
 end if;
 if p_action in ('accept','decline') then$s$);
 execute f;
 end if;
 if strpos(a,'private_voice.live_guest(')=0 then
 a:=pg_temp.replace_voice_once(a,$s$join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
   join public.wow_accounts a on a.id=principal_id and a.workspace_id=c.workspace_id$s$,$s$left join wow_collab.members m on m.room_id=r.id and m.account_id=principal_id and m.state='active'
   join public.wow_accounts a on a.id=principal_id and a.workspace_id=c.workspace_id$s$);
 a:=pg_temp.replace_voice_once(a,$s$and wow_collab.room_allowed(principal_id,a.role,r));$s$||chr(10)||'exception',
   $s$and ((m.account_id is not null and wow_collab.room_allowed(principal_id,a.role,r)) or private_voice.live_guest(c.id,principal_id)));$s$||chr(10)||'exception');
 execute a;
 end if;
end $upgrade$;
commit;
