-- Apply only to the isolated mark-development project after schema recovery.
alter table wow_furniture.jobs enable row level security;
revoke all on table wow_furniture.jobs from public, anon, authenticated;

create index if not exists smart_tasks_workspace_id_idx
  on public.smart_tasks (workspace_id);
create index if not exists furniture_products_workspace_id_idx
  on public.furniture_products (workspace_id);
create index if not exists smart_tasks_active_quota_idx
  on public.smart_tasks (user_id, session_version)
  where status in ('queued', 'processing');
create index if not exists furniture_products_active_quota_idx
  on public.furniture_products (user_id, session_version, created_at)
  where status in ('queued', 'processing') or status = 'awaiting_upload';

-- Development readiness checks the database and isolation directly.
-- The production operations health function remains in modules/operations.sql.
create or replace function public.wow_operations_health() returns jsonb
language sql security definer set search_path='' as $$
  select jsonb_build_object(
    'ok', to_regprocedure('wow_collab.shared_file(uuid,uuid,uuid)') is not null
      and to_regprocedure('public.wow_chat_service(text,jsonb)') is not null
      and to_regclass('public.smart_tasks_workspace_id_idx') is not null
      and to_regclass('public.furniture_products_workspace_id_idx') is not null
      and not exists (select from cron.job where active and jobname like 'wow-%')
      and not exists (
        select from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where c.relkind in ('r','p') and not c.relrowsecurity
          and (left(n.nspname,4) = 'wow_' or
            (n.nspname = 'public' and
              (left(c.relname,4) = 'wow_' or c.relname in ('smart_tasks','furniture_products'))))
      ),
    'service', 'mark-robot',
    'environment', 'development',
    'scheduledDelivery', false,
    'schemaVersion', 1,
    'checkedAt', now()
  );
$$;
revoke all on function public.wow_operations_health() from public, anon, authenticated;
grant execute on function public.wow_operations_health() to service_role;
