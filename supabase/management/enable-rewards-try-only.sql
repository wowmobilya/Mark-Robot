-- Operator only. Creating this session-local helper does not activate any workspace.
-- Resolve and verify one intended workspace separately. Execute inside a short
-- READ COMMITTED transaction. Never expose this operation through the client API.
create or replace function pg_temp.enable_rewards_try_only(target uuid,expected_name text)
returns boolean language plpgsql security invoker set search_path='' as $gate$
declare
  actual_name text;
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'INVALID_ACTIVATION_ISOLATION';
  end if;
  -- wow_actor takes this same lock before any claim or payroll write. Query the
  -- pending queue only after acquiring it, so a concurrent commit is visible.
  select name into actual_name from public.wow_workspaces
   where id=target and status='active' for update;
  if not found or expected_name is null or actual_name is distinct from expected_name then
    raise exception 'TARGET_MISMATCH';
  end if;
  if not wow_rewards.active(target) then raise exception 'REWARDS_DISABLED';end if;
  if exists(select from wow_rewards.try_enabled where workspace_id=target and try_only and require_claim_currency) then
    return false;
  end if;
  if exists(select from wow_rewards.claims where workspace_id=target and paid_at is null and cancelled_at is null) then
    raise exception 'PENDING_REVIEW';
  end if;
  insert into wow_rewards.try_enabled(workspace_id,require_claim_currency,try_only)
    values(target,true,true) on conflict(workspace_id) do update
    set require_claim_currency=true,try_only=true;
  return true;
end
$gate$;
