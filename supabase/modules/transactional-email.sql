-- Freeze the template version, language and digest when correspondence is first approved.
-- Previously claimed jobs retain the exact provider request covered by their idempotency key.
begin;
create or replace function wow_mail.version_email_payload()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.send_payload := new.send_payload || jsonb_build_object('format','wow-mail-v1','language',new.language);
 new.send_digest := encode(extensions.digest(convert_to(new.send_payload::text,'UTF8'),'sha256'),'hex');
 return new;
end $$;
revoke all on function wow_mail.version_email_payload() from public,anon,authenticated;
drop trigger if exists wow_mail_freeze_email_format on wow_mail.messages;
create trigger wow_mail_freeze_email_format before update of send_payload on wow_mail.messages
 for each row when (old.send_payload is null and new.send_payload is not null and new.channel='email')
 execute function wow_mail.version_email_payload();
commit;
