drop index if exists public.furniture_products_active_quota_idx;
create index furniture_products_active_quota_idx on public.furniture_products (user_id, session_version, created_at)
where status in ('queued','processing') or status = 'awaiting_upload';
;
