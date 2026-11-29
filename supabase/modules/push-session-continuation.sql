-- An opted-in device must still receive a call while the app is closed. Push
-- eligibility is not an interactive access-token/offline authorization grant.
-- Protected reads, answering and media still require fresh live authorization.
begin;
create or replace view public.wow_push_active_devices with(security_invoker=true) as
select s.*,a.role as account_role,
  least(s.expires_at,a.expires_at,aus.not_after) as active_until
from public.wow_push_subscriptions s
join public.wow_accounts a on a.id=s.account_id and a.workspace_id=s.workspace_id
join public.wow_workspaces w on w.id=s.workspace_id
join public.wow_sessions ws on ws.session_id=s.session_id and ws.account_id=s.account_id
join auth.sessions aus on aus.id=s.session_id and aus.user_id=s.account_id
join auth.users au on au.id=s.account_id
where s.active and w.status='active' and a.status='active' and a.deleted_at is null
and public.wow_push_eligible(a.role,a.permissions) and a.session_version=s.session_version
and (a.expires_at is null or a.expires_at>now()) and (s.expires_at is null or s.expires_at>now())
and ws.closed_at is null and ws.session_version=a.session_version and (aus.not_after is null or aus.not_after>now())
and au.deleted_at is null and (au.banned_until is null or au.banned_until<=now()) and not coalesce(au.is_anonymous,false);
revoke all on public.wow_push_active_devices from public,anon,authenticated;
grant select on public.wow_push_active_devices to service_role;
comment on view public.wow_push_active_devices is
 'Opted-in push devices with live account, provider session, epoch and subscription checks. Interactive idle windows do not disable background call delivery.';
commit;
