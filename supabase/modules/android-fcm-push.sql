begin;
-- Only FCM v1 uses an opaque Google token. Web Push always retains its two
-- encryption keys. The Edge validates native tokens before invoking this RPC.
alter table public.wow_push_subscriptions alter column p256dh drop not null;
alter table public.wow_push_subscriptions alter column auth_key drop not null;
alter table public.wow_push_subscriptions drop constraint if exists wow_push_transport_keys_check;
alter table public.wow_push_subscriptions add constraint wow_push_transport_keys_check check (
  case when starts_with(endpoint,'https://fcm.googleapis.com/mark-robot/native/') then
    length(substr(endpoint,length('https://fcm.googleapis.com/mark-robot/native/')+1)) between 32 and 2048
    and endpoint ~ '^https://fcm\.googleapis\.com/mark-robot/native/[a-zA-Z0-9_:-]+$'
    and p256dh is null and auth_key is null
  else p256dh is not null and auth_key is not null end
);
create or replace function wow_notify.mark_fcm_device() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into wow_notify.unified_devices(subscription_id) values(new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function wow_notify.mark_fcm_device() from public,anon,authenticated,service_role;
drop trigger if exists wow_fcm_native_device on public.wow_push_subscriptions;
create trigger wow_fcm_native_device after insert or update on public.wow_push_subscriptions
for each row when(new.active and starts_with(new.endpoint,'https://fcm.googleapis.com/mark-robot/native/'))
execute function wow_notify.mark_fcm_device();
commit;
