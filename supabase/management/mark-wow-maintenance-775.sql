begin;
-- Scoped maintenance for existing Mark/WOW installations. No policy or table grants.
-- Stop quickly rather than queueing behind a busy writer.
set local lock_timeout = '900ms';
set local statement_timeout = '15s';
do $maintenance$
declare f record;
begin
  if exists(select 1 from pg_namespace n where n.nspname in ('public','extensions')
    and (has_schema_privilege('anon',n.oid,'CREATE') or has_schema_privilege('authenticated',n.oid,'CREATE'))) then
    raise exception 'Review non-private schema creation permissions';
  end if;
  -- Pin the existing lookup order. Exclude extension-owned routines, temporary overrides
  -- and routines which already define a search path.
  for f in select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind='f' and p.proconfig is null
      and not exists(select from pg_depend d where d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e')
      and p.proname=any(array[
        'acc_audit_trigger',
        'acc_calc_net_salary',
        'acc_dashboard_stats',
        'acc_generate_barcode',
        'acc_process_cashbox_transfer',
        'acc_sync_barcode_type',
        'acc_sync_employee_cashbox',
        'acc_sync_invoice_items',
        'acc_sync_metal_prices',
        'acc_sync_metal_tx',
        'acc_sync_metal_type',
        'acc_sync_rates',
        'acc_sync_settings_currency',
        'acc_sync_transaction_attachments',
        'acc_sync_transfer_rate',
        'acc_update_cashbox_balance',
        'acc_update_customer_statement',
        'acc_update_entity_statement',
        'acc_update_metal_quantity',
        'acc_update_timestamp',
        'cleanup_expired_chat_messages',
        'cleanup_expired_otp',
        'cleanup_push_subscriptions',
        'create_otp',
        'create_private_room_for_admin',
        'galeri_get_section',
        'galeri_stats',
        'galeri_update_product_count',
        'galeri_update_timestamp',
        'get_server_info',
        'get_total_unread',
        'get_unread_count',
        'get_user_unread_count',
        'login_user',
        'notify_private_chat',
        'register_user',
        'reserve_stock',
        'reset_password',
        'restore_stock',
        'send_chat_notification',
        'send_group_chat_notification',
        'set_updated_at',
        'update_chat_last_message',
        'update_orders_timestamp',
        'update_timestamp',
        'update_user_profile',
        'verify_otp'
      ])
  loop
    execute format('alter function %s set search_path = pg_catalog, public, extensions, pg_temp', f.signature);
  end loop;
  -- Revoke only direct client invocation of trigger-only functions.
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('handle_new_user','send_chat_notification','send_group_chat_notification')
      and p.pronargs=0 and p.prorettype='trigger'::regtype and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon, authenticated',f.signature);
  end loop;
end
$maintenance$;
-- Non-unique indexes for the exact foreign keys flagged in this installation.
create index if not exists ix_access_app_id on wow_apps.access (app_id);
create index if not exists ix_member_limits_account_id on wow_apps.member_limits (account_id);
create index if not exists ix_requests_actor on wow_assist.requests (actor);
create index if not exists ix_deliveries_wid_app_event_key on wow_chat_rules.deliveries (wid,app,event_key);
create index if not exists ix_chat_assets_room_id on wow_collab.chat_assets (room_id);
create index if not exists ix_chat_notifications_recipient_id on wow_collab.chat_notifications (recipient_id);
create index if not exists ix_chat_notifications_room_id on wow_collab.chat_notifications (room_id);
create index if not exists ix_chat_notifications_workspace_id on wow_collab.chat_notifications (workspace_id);
create index if not exists ix_chat_presence_workspace_id on wow_collab.chat_presence (workspace_id);
create index if not exists ix_files_folder_id_owner_id on wow_collab.files (folder_id,owner_id);
create index if not exists ix_folders_workspace_id on wow_collab.folders (workspace_id);
create index if not exists ix_hidden_message_id on wow_collab.hidden (message_id);
create index if not exists ix_messages_reply_id on wow_collab.messages (reply_id);
create index if not exists ix_poll_votes_account_id on wow_collab.poll_votes (account_id);
create index if not exists ix_reactions_account_id on wow_collab.reactions (account_id);
create index if not exists ix_rooms_creator on wow_collab.rooms (creator);
create index if not exists ix_stars_message_id on wow_collab.stars (message_id);
create index if not exists ix_requests_account_id on wow_customer.requests (account_id);
create index if not exists ix_attendance_workspace_advance_entry on wow_fin.attendance (workspace,advance_entry);
create index if not exists ix_capture_windows_actor on wow_fin.capture_windows (actor);
create index if not exists ix_imports_actor on wow_fin.imports (actor);
create index if not exists ix_journal_actor on wow_fin.journal (actor);
create index if not exists ix_receipts_actor on wow_fin.receipts (actor);
create index if not exists ix_salary_holds_workspace_release_entry on wow_fin.salary_holds (workspace,release_entry);
create index if not exists ix_team_ledger_actor on wow_fin.team_ledger (actor);
create index if not exists ix_messages_founder_id on wow_founder_contact.messages (founder_id);
create index if not exists ix_messages_owner_id on wow_founder_contact.messages (owner_id);
create index if not exists ix_plans_updated_by on wow_limits.plans (updated_by);
create index if not exists ix_subscription_requests_app on wow_limits.subscription_requests (app);
create index if not exists ix_subscriptions_plan_id on wow_limits.subscriptions (plan_id);
create index if not exists ix_shares_account_id on wow_location.shares (account_id);
create index if not exists ix_invoice_deliveries_author on wow_mail.invoice_deliveries (author);
create index if not exists ix_messages_approved_by on wow_mail.messages (approved_by);
create index if not exists ix_messages_author on wow_mail.messages (author);
create index if not exists ix_statements_author on wow_mail.statements (author);
create index if not exists ix_announcements_workspace_id on wow_notify.announcements (workspace_id);
create index if not exists ix_incidents_acknowledged_by on wow_ops.incidents (acknowledged_by);
create index if not exists ix_notifications_recipient_id on wow_ops.notifications (recipient_id);
create index if not exists ix_notifications_workspace_id on wow_ops.notifications (workspace_id);
create index if not exists ix_progress_wid_source_store_invoice_id on wow_pf.progress (wid,source_store,invoice_id);
create index if not exists ix_intents_actor_id on wow_purge.intents (actor_id);
create index if not exists ix_claims_account_id on wow_rewards.claims (account_id);
create index if not exists ix_ledger_account_id on wow_rewards.ledger (account_id);
create index if not exists ix_receipts_account_id on wow_status.receipts (account_id);
create index if not exists ix_restrictions_account_id on wow_status.restrictions (account_id);
create index if not exists ix_messages_sender on wow_support.messages (sender);
create index if not exists ix_receipts_reader on wow_support.receipts (reader);
create index if not exists ix_calls_caller_id on wow_voice.calls (caller_id);
create index if not exists ix_employee_phone_apps_account_id_paired_digest on wow_worker_access.employee_phone_apps (account_id,paired_digest);
create index if not exists ix_employee_phone_apps_account_id_phone_hash on wow_worker_access.employee_phone_apps (account_id,phone_hash);
create index if not exists ix_employee_phones_account_id_paired_digest on wow_worker_access.employee_phones (account_id,paired_digest);
create index if not exists ix_policies_workspace_id on wow_worker_access.policies (workspace_id);
create index if not exists ix_team_invites_workspace_id on wow_worker_access.team_invites (workspace_id);
create index if not exists ix_automation_wid_gallery_definition on wow_workflow.automation (wid,gallery_definition);
create index if not exists ix_inbox_recipient on wow_workflow.inbox (recipient);
create index if not exists ix_management_access_actor on wow_workflow.management_access (actor);
create index if not exists ix_push_notices_recipient on wow_workflow.push_notices (recipient);
create index if not exists ix_runs_wid_definition_version on wow_workflow.runs (wid,definition,version);

commit;
