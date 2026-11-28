-- Harden the legacy accounting client and media buckets identified by the 268 preflight.
-- New finance/chat/files use authenticated wow_* RPCs and mark-robot-private.
-- Every target below is explicitly named. Missing legacy objects on new installations are skipped.
--
-- Production preflight/rollback baseline (metadata only): all 3 named buckets were public;
-- the 4 aggregate views had default reloptions. All 30 relations had direct full table
-- grants for anon, authenticated and service_role, with no explicit column grants.
-- All 26 named table-owned ID sequences had SELECT, UPDATE and USAGE granted to those roles.
-- All 26 tables had RLS enabled. The added table policies deny only client roles.
-- The named invoker and definer routines had EXECUTE for PUBLIC, postgres, anon,
-- authenticated and service_role, all granted by postgres without grant options.
-- No current Mark app code, trigger, database policy or scheduled job calls the
-- 19 direct legacy definer RPCs. Some reference already retired legacy relations.
-- The auth-user trigger and the caller-scoped is_admin() helper are separate objects.
-- Retain a pre-install ACL dump (including sequence ACLs) and the 3 bucket flags with the
-- deployment record. A selective rollback restores previous ACLs/reloptions and flags and
-- removes wow_legacy_media_private and the added wow_legacy_account_private policies.
-- The original storage policies are left intact:
-- chat_media_{public,upload,update,delete}, user_files_{public,upload,update,delete},
-- wow_files_{public,upload,delete}, respectively SELECT, INSERT, UPDATE, DELETE with
-- PUBLIC role, bucket_id equality only and no per-person predicate. No data rows are removed.
begin;
update storage.buckets set public=false
  where id in ('chat-media','user-files','wow-files') and public is true;
drop policy if exists wow_legacy_media_private on storage.objects;
create policy wow_legacy_media_private on storage.objects as restrictive for all to anon,authenticated
  using(bucket_id not in ('chat-media','user-files','wow-files'))
  with check(bucket_id not in ('chat-media','user-files','wow-files'));

do $$
declare
  table_names text[]=array[
    'acc_account_statements','acc_attendance','acc_audit_log','acc_barcodes','acc_cashbox_transfers',
    'acc_cashboxes','acc_categories','acc_customer_statements','acc_customers','acc_employee_statements',
    'acc_employees','acc_exchange_rates','acc_files','acc_invoices','acc_metal_price_history',
    'acc_metal_prices','acc_metal_transactions','acc_metals','acc_notifications','acc_products',
    'acc_rates','acc_settings','acc_supplier_statements','acc_suppliers','acc_transaction_attachments','acc_transactions'
  ];
  view_names text[]=array['acc_cashbox_summary','acc_employee_summary','acc_entity_balance','acc_metals_summary'];
  fn_signatures text[]=array[
    'acc_audit_trigger()','acc_calc_net_salary(bigint,text)','acc_calc_net_salary(text,text)',
    'acc_dashboard_stats()','acc_generate_barcode(text,bigint,text)','acc_generate_barcode(text,bigint)',
    'acc_generate_barcode(text,text,text)','acc_process_cashbox_transfer()','acc_sync_barcode_type()',
    'acc_sync_employee_cashbox()','acc_sync_invoice_items()','acc_sync_metal_prices()','acc_sync_metal_tx()',
    'acc_sync_metal_type()','acc_sync_rates()','acc_sync_settings_currency()','acc_sync_transaction_attachments()',
    'acc_sync_transfer_rate()','acc_update_cashbox_balance()','acc_update_customer_statement()',
    'acc_update_entity_statement()','acc_update_metal_quantity()','acc_update_timestamp()'
  ];
  legacy_definers text[]=array[
    'cleanup_expired_chat_messages()','cleanup_push_subscriptions()','create_otp(text,text)',
    'create_private_room_for_admin(text,text)','generate_verification_code(text,text)','get_server_info()',
    'get_total_unread(text)','get_unread_count(text)','get_user_unread_count(text)',
    'log_activity(uuid,text,text,text)','login_user(text,text,text)','register_user(text,text,text,text,text)',
    'reserve_stock(jsonb)','reset_password(text,text,text)','restore_stock(jsonb)','update_last_seen(uuid)',
    'update_user_profile(bigint,text,text,text,text)','verify_code(text,text,text)','verify_otp(text,text,text)'
  ];
  item text; target regclass; seq regclass; fn regprocedure; is_view boolean; client_role name;
begin
  foreach item in array table_names||view_names loop
    target=to_regclass(format('public.%I',item));
    if target is null then continue;end if;
    is_view=item=any(view_names);
    if not exists(select from pg_class where oid=target and relkind=case when is_view then 'v'::"char" else 'r'::"char" end)
      then raise exception 'LEGACY_RELATION_TYPE_CHANGED';end if;
    if is_view then
      execute format('alter view %s set (security_invoker=true)',target);
    else
      execute format('drop policy if exists wow_legacy_account_private on %s',target);
      execute format('create policy wow_legacy_account_private on %s as restrictive for all to anon,authenticated using(false) with check(false)',target);
      seq=to_regclass(format('public.%I',item||'_id_seq'));
      if seq is not null then
        if not exists(select 1 from pg_depend where classid='pg_class'::regclass and objid=seq
          and refclassid='pg_class'::regclass and refobjid=target and deptype in ('a','i')) then raise exception 'LEGACY_SEQUENCE_OWNER_CHANGED';end if;
        execute format('revoke all privileges on sequence %s from public,anon,authenticated',seq);
        if has_sequence_privilege('anon',seq,'USAGE,SELECT,UPDATE') or has_sequence_privilege('authenticated',seq,'USAGE,SELECT,UPDATE')
          then raise exception 'LEGACY_SEQUENCE_UNEXPECTED_GRANT';end if;
      end if;
    end if;
    execute format('revoke all privileges on table %s from public,anon,authenticated',target);
    foreach client_role in array array['anon','authenticated'] loop
      if has_any_column_privilege(client_role,target,'SELECT,INSERT,UPDATE,REFERENCES') or
        has_table_privilege(client_role,target,'DELETE,TRUNCATE,TRIGGER') then raise exception 'LEGACY_RELATION_UNEXPECTED_GRANT';end if;
    end loop;
  end loop;
  foreach item in array fn_signatures||legacy_definers loop
    fn=to_regprocedure('public.'||item);
    if fn is null then continue;end if;
    execute format('revoke all privileges on function %s from public,anon,authenticated',fn);
    if has_function_privilege('anon',fn,'EXECUTE') or has_function_privilege('authenticated',fn,'EXECUTE')
      then raise exception 'LEGACY_FUNCTION_UNEXPECTED_GRANT';end if;
  end loop;
end $$;
commit;
