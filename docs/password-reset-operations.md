# Password assignment and uncertain provider outcomes

WOW does not store or return users' passwords. A founder can assign a new password to an eligible owner or worker of the selected company. The request must contain explicit confirmation, and the server validates the founder's current Auth session and application session, the target company and account, and the account's eligibility. Customer accounts, the founder's own account, and all other platform-founder accounts are excluded from this founder action.

The database stores only a receipt for each account's most recent credential rotation: account, company, actor, random operation ID, session epoch, outcome and timestamps. Passwords go only from the protected Edge handler to Supabase Auth. They must not be included in database queries, support tickets, request logs, audit details or screenshots.

## Result contract

| Result | Meaning and next action |
| --- | --- |
| HTTP 200, `changed:true` | Auth acknowledged the exact target account and the receipt was finalized. Existing server sessions have been revoked. |
| `INVALID_PASSWORD` | Auth definitively rejected the proposed password. The receipt is finalized as `rejected`; an authorized caller can submit a different password. Previously revoked sessions are not restored. |
| `PASSWORD_RESET_PENDING` | The account already has a `pending` or `unconfirmed` rotation. No new Auth password write is attempted. An authorized founder sees this status; unauthenticated sign-in still receives the generic authentication error. |
| `PASSWORD_RESET_UNCONFIRMED` | A provider response or receipt finalization could not be confirmed. Do not report that the password changed and do not automatically retry the password write. Reconcile the receipt as described below. |

When an error includes `sessionsRevoked:true`, the server has a correctly scoped revocation receipt. An unbound or malformed receipt does not justify that flag. Closing server sessions does not erase disconnected data or immediately invalidate an already issued offline grant: such a grant remains subject to its existing expiration and reconnect checks.

The ordinary self-service password-change path preserves its verified current session for existing clients when the provider acknowledges success or definitively rejects the password. Preservation requires the exact original session and begin epoch to remain live. A concurrent account suspension, role change or independent session revocation remains authoritative. An uncertain provider outcome closes the current session as well.

## Deployment order and rollback

1. Inspect the live definitions and the compatibility fragments in `supabase/modules/platform-account-password.sql`. Apply the reviewed migration transaction only when the current `wow_service`, `wow_owner_recovery_consume` and `wow_customer_auth_service` definitions match. An unfamiliar definition aborts the whole migration.
2. Let credential writes already issued by the previous Edge version finish, using available Auth request metadata to investigate any unresolved request. Installing the guard cannot retroactively fence a provider write that was already in flight, and a client timeout does not prove that it has ended. Deploy the matching complete `wow-cloud` bundle. The migration deliberately rejects newly arriving old Edge password-change and recovery protocols before they mutate anything. During this short SQL-to-Edge gap, those operations can return a temporary service error. Do not leave an old Edge deployment serving the migration indefinitely.
3. Deploy the frontend that uses the new founder action and handles pending/unconfirmed results. Keep the existing self-service success contract for older clients.
4. Verify health, unauthenticated denial, authorization boundaries and the exact deployed source. Any live password acceptance test must use an explicitly authorized disposable fixture account, never a customer password.

After an account has been rotated, an old Edge version that omits the server-captured login epoch cannot open a new application session for that account. This is intentional protection against late requests. Prefer a forward fix over rolling Edge back. Do not remove rotation rows, reset epochs, restore old sessions, or reapply an older function definition as a rollback shortcut. Re-running the complete reviewed migration is idempotent; re-running only an older foundational module can remove a required guard.

## Operator reconciliation

Both `pending` and `unconfirmed` need this procedure. `pending` can mean an Edge process was interrupted before it could record the outcome. `unconfirmed` means Edge observed an uncertain provider result. Neither is evidence that the provider write failed.

1. Using an authorized database-management session, read only the receipt for the exact company/account. For a parameterized query:

   ```sql
   select account_id, workspace_id, actor_id, operation_id,
          session_version, outcome, started_at, finished_at
   from public.wow_password_rotations
   where workspace_id = $1::uuid and account_id = $2::uuid;
   ```

2. Correlate this single in-flight operation with the Supabase Auth request and audit records, or ask Supabase support to establish its outcome. Use the target Auth user UUID, operation start time in UTC, endpoint and method (`PUT /auth/v1/admin/users/<target>` for an administrative assignment or `PUT /auth/v1/user` for a self/recovery update), and provider request/trace identifiers where present. The application's operation UUID identifies the database receipt; do not assume that it is also a provider request ID. Ask for confirmation that the specific provider request has finished, whether its password update transaction committed, and whether any retry or unfinished execution remains. Inspect only the metadata necessary for that correlation. Never print provider access/refresh tokens, API keys, password inputs or password hashes.
3. Finalize only on definitive evidence. A matching acknowledged successful response for that exact request and target, or provider confirmation that its update committed and the request ended, supports `changed`. A matching definitive rejection or provider confirmation that the request ended without committing supports `rejected`. A timeout, time elapsed, `updated_at`, a generic audit event without exact request correlation, or merely signing in successfully with a candidate password is insufficient: an earlier delayed write could still overwrite a later password.
4. Invoke the existing protected finalizer with the original receipt's actor, workspace, account and operation ID, and the evidenced outcome. This function is available only to the service role or an authorized database operator; it is not exposed as an application action:

   ```sql
   select public.wow_password_rotation_complete(
     $1::uuid,  -- original receipt actor_id
     $2::uuid,  -- receipt workspace_id
     $3::uuid,  -- receipt account_id
     $4::uuid,  -- receipt operation_id
     $5::text   -- 'changed' or 'rejected', from definitive provider evidence
   );
   ```

   Verify the returned company/account/operation IDs and `completed:true`. This operation never changes the Auth password. Repeating the same completed receipt and outcome is idempotent. A different receipt, mismatched actor or contradictory completed outcome is rejected. If a newer receipt now exists, stop and investigate it separately.

5. Record the non-secret provider evidence and operation UUID in the incident record. Confirm that the receipt is finalized. An authorized account owner can then sign in, recover access, or perform a new explicitly requested password assignment through the normal application flow.

If the provider cannot establish that the original write has finished, leave the account fenced and escalate with the correlated metadata. There is no automatic expiry, blind password retry, manual receipt deletion or unconditional unlock. These would reintroduce the late-write race that the fence prevents.

## Local verification

`tests/platform-account-password.test.mjs` executes the real migration and Edge routes against an isolated PostgreSQL fixture and a fake Auth transport. It covers stale login completion, concurrent rotations and recovery, old Edge protocols, receipt scope/idempotency, self-session preservation and independent revocation, provider policy rejection and uncertain outcomes. The complete release/entrypoint tests additionally verify repeatable installation and privileged RPC isolation. None of those tests contacts live Auth or changes a real account.
