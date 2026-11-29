-- Keep each approved provider request stable across a mixed-version worker rollout.
begin;
alter table wow_mail.messages add column if not exists approved_sender text
 check(approved_sender in ('WOW FURNITURE <info@wowfurniture.com.tr>','Mark Robot <info@wowfurniture.com.tr>'));
-- Add first, then set the default so existing consented PDF jobs retain their original format.
alter table wow_mail.statements add column if not exists mail_format text check(mail_format='mark-mail-v2');
alter table wow_mail.statements alter column mail_format set default 'mark-mail-v2';
alter table wow_mail.invoice_deliveries add column if not exists mail_format text check(mail_format='mark-mail-v2');
alter table wow_mail.invoice_deliveries alter column mail_format set default 'mark-mail-v2';

do $upgrade$
declare change record; definition text; target regprocedure;
begin
 if not exists(select from pg_trigger where tgrelid='wow_mail.messages'::regclass and tgname='wow_mail_freeze_email_format'
     and tgfoid='wow_mail.version_email_payload()'::regprocedure and tgenabled in ('O','A')) then
   raise exception 'Missing approved correspondence version trigger';
 end if;
 for change in select * from (values
  ('public.wow_communications_service(text,jsonb)',
   $old$p_data->>'providerFrom'<>'WOW FURNITURE <info@wowfurniture.com.tr>'$old$,
   $new$coalesce(p_data->>'providerFrom','') not in ('WOW FURNITURE <info@wowfurniture.com.tr>','Mark Robot <info@wowfurniture.com.tr>')$new$),
  ('public.wow_communications_worker(text,jsonb)',
   $old$and (p_data->>'id' is null or x.id=(p_data->>'id')::uuid)$old$,
   $new$and (x.send_payload->>'format' is distinct from 'mark-mail-v2' or p_data->>'mailFormat'='mark-mail-v2')
    and (p_data->>'id' is null or x.id=(p_data->>'id')::uuid)$new$),
  ('public.wow_communications_worker(text,jsonb)',
   $old$m.archived_at is null and (m.recipient->>'email' is distinct from p_data->>'to' or p_data->>'from'<>'WOW FURNITURE <info@wowfurniture.com.tr>')$old$,
   $new$p_data->>'from' is distinct from coalesce(m.approved_sender,m.send_payload->>'from','WOW FURNITURE <info@wowfurniture.com.tr>')
     or (m.archived_at is null and m.recipient->>'email' is distinct from p_data->>'to')$new$),
  ('public.wow_statement_worker(text,jsonb)',
   $old$where s.status='queued' and s.scheduled_at<=now()$old$,
   $new$where s.status='queued' and (s.channel<>'email' or s.mail_format is null or s.mail_format=p_data->>'mailFormat') and s.scheduled_at<=now()$new$),
  ('public.wow_statement_worker(text,jsonb)',
   $old$'destination',j.destination,'label',j.label$old$,
   $new$'destination',j.destination,'mailFormat',j.mail_format,'label',j.label$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$do update set id=excluded.id,invoice_revision=excluded.invoice_revision$old$,
   $new$do update set id=excluded.id,mail_format=excluded.mail_format,invoice_revision=excluded.invoice_revision$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$from wow_mail.invoice_deliveries d where d.status='queued'$old$,
   $new$from wow_mail.invoice_deliveries d where d.status='queued'
       and (d.channel<>'email' or d.mail_format is null or d.mail_format=p_data->>'mailFormat')$new$),
  ('public.wow_mark_invoice(text,jsonb)',
   $old$'workspace',j.workspace,'channel',j.channel,'destination',dest$old$,
   $new$'workspace',j.workspace,'mailFormat',j.mail_format,'channel',j.channel,'destination',dest$new$)
 ) changes(fn,original,replacement) loop
  target=change.fn::regprocedure;definition=pg_get_functiondef(target);
  if strpos(definition,change.replacement)>0 then continue;end if;
  if (length(definition)-length(replace(definition,change.original,'')))/length(change.original)<>1 then
   raise exception 'Unexpected installed mail definition %',target;
  end if;
  execute replace(definition,change.original,change.replacement);
 end loop;
end $upgrade$;

create or replace function wow_mail.version_email_payload()
returns trigger language plpgsql security invoker set search_path='' as $$
declare format text;
begin
 new.approved_sender=new.send_payload->>'from';
 case new.approved_sender
  when 'Mark Robot <info@wowfurniture.com.tr>' then format='mark-mail-v2';
  when 'WOW FURNITURE <info@wowfurniture.com.tr>' then format='wow-mail-v1';
  else raise exception 'INVALID_EMAIL_CONFIG';
 end case;
 new.send_payload=new.send_payload||jsonb_build_object('format',format,'language',new.language);
 new.send_digest=encode(extensions.digest(convert_to(new.send_payload::text,'UTF8'),'sha256'),'hex');
 return new;
end $$;
revoke all on function wow_mail.version_email_payload() from public,anon,authenticated;
commit;
