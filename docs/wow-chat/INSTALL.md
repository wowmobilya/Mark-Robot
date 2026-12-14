# Installation and verification

Run from the repository root with Node 24 and npm. The two lockfiles pin the web and database fixtures. No production account or invoice is needed.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix supabase --ignore-scripts --no-audit --no-fund
npx playwright install chromium webkit
node scripts/build-release-notes.mjs --check
node scripts/verify-release.mjs
node --test tests/chat-proforma.test.mjs tests/chat-proforma-edge.test.mjs tests/chat-prep-assistant.test.cjs tests/call-network-recovery.test.cjs tests/call-camera-state.test.cjs
node --test --test-concurrency=2 tests/chat-phone-files.browser.cjs tests/chat-proforma.browser.cjs tests/wow-chat-resume.browser.cjs tests/wow-call-surface.browser.cjs
```

Repeat the browser command with BROWSER_ENGINE=webkit in the environment. The shared quality workflow installs dependencies and runs both browser jobs. The example environment file documents test flags only. Mobile credentials never belong in this checkout.

## Release order

1. Verify both the upgrade and the clean schema fixture. On a server already at 231 apply only `supabase/modules/chat-proforma-v2.sql`. Stop on lock timeout and check the migration ledger before retrying.
2. Deploy the matching wow-cloud function with existing bindings. Verify unauthorized calls are rejected and grants are enforced in the isolated test fixture.
3. Build the private native packages using their own instructions. Compare the Android certificate with the prior update, compute SHA-256 and update the Android manifest and both download pages. Never replace an existing signer silently.
4. Generate release notes, run the release checks, then publish the web assets. On rollback restore compatible frontend assets and leave the server upgrade in place. Never replay stale readiness or restore revoked grants as part of rollback.
5. Verify the public file hash and install on a test device. Save one attachment per category, then a duplicate. Revoke access during preview and check that nothing new is exported. Simulate network loss and locked return during a two-party call. Keep physical-device results separate from simulations.
