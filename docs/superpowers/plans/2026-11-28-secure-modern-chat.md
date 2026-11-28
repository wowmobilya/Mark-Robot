# Secure administration and modern conversations implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the assigned implementation and independent review. Track the checkboxes against actual evidence.

**Goal:** Publish a tested WOW update strengthening company-account administration, private offline collaboration storage, and cross-device chat/call behavior.

**Architecture:** Extend the existing static frontend, service-only PostgreSQL RPCs and verified Supabase Edge gateway. Retain existing session and tenant boundaries; new password values go only from the authorized dialog to the Auth provider. Reuse real chat features and update their responsive behavior.

**Tech Stack:** Browser JavaScript/CSS, Web Crypto, IndexedDB, Supabase Auth/Postgres/Edge, Node test runner, PGlite and Playwright.

**Spec:** ../specs/2026-11-28-secure-modern-chat-design.md

## Global constraints

- Preserve Arabic, English, Turkish, French and Russian; Arabic RTL; existing branding/navigation.
- Password length: 12–128 Unicode code points. Never persist or echo a new password.
- No production customer password, message or call mutation in acceptance tests.
- Existing deployment: main 2fd5f34ec16c4dbba0cf288a59af38683cc1a79d, wow-cloud v23; target release267.
- Do not claim end-to-end encryption, universal network compatibility or physical-device acceptance from synthetic tests.

## Review focus

- Company/route/session changes during an account reset cannot reuse a secret or display stale success.
- Provider timeout after session revocation must produce an unconfirmed outcome, not a misleading rollback claim.
- Encryption migration and quota/crypto failures must preserve pending work and must not fall back to persisting plaintext.
- Unread history, older-message pagination and a virtual keyboard must not jump or conceal the user's current message.
- Cellular NAT/firewall restrictions need a configured media relay; successful signaling is not proof of media connectivity.

### Task 1: Founder account password management

**Files:** New `platform/account-password.js`, `platform/account-password.css`, `supabase/modules/platform-account-password.sql`, focused backend/browser tests; integrate `platform/dashboard.js`, `platform/index.html`, `core.mjs`, `rest.mjs`, `platform-companies.mjs` and migration manifest.

**Interface:** `platform.company.setAccountPassword({workspaceId,accountId,newPassword,confirmed:true})` returns matching IDs, `changed:true`, `sessionsRevoked:true` only after provider acknowledgement. Errors may carry `sessionsRevoked:true`; `PASSWORD_RESET_UNCONFIRMED` means no confirmed outcome.

- [x] Write and observe failing backend boundary and UI behavior tests.
- [x] Implement service-only, live-founder authorization and target binding; revoke sessions, then update Auth without forwarding the password to SQL.
- [x] Implement paginated account selection, localized reveal/copy, explicit confirmation and cleanup lifecycle.
- [x] Run focused backend and browser tests, including late responses and provider uncertainty.

### Task 2: Private collaboration cache encryption

**Files:** `modules/platform/offline/store.js`, `tests/offline-platform.test.mjs`, additional focused browser tests if needed.

**Interface:** Keep the existing store API and authenticated scope/epoch behavior; add ciphertext storage and migration internally.

- [x] Reproduce plaintext persistence and add real ciphertext, tamper, migration and failure tests.
- [x] Add authenticated encryption and scoped opaque keys without a plaintext persistence fallback.
- [x] Verify offline queue/retry/receipt semantics, logout/revocation, legacy migration and browser key persistence.
- [x] Record the exact scope and limits of encrypted storage.

### Task 3: Modern responsive chat

**Files:** `modules/chat/workspace.js`, `modules/chat/styles.css`, `tests/chat-layout.browser.cjs` and focused fixtures.

**Interface:** Preserve existing controller/backend calls and route contracts.

- [x] Add failing unread anchoring, responsive composer and accessible receipt tests.
- [x] Implement message hierarchy/grouping, unread navigation, appropriate paging and phone/tablet/desktop layout.
- [x] Verify supported reply/reaction/forward/media/call entrypoints, RTL, long labels and native/custom keyboard behavior.

### Task 4: Calls and broader server review

**Files:** Actual call manager/relay modules and tests identified by inspection; no speculative provider provisioning.

- [x] Inspect existing paid-server capabilities and real relay health without exposing credentials.
- [x] Reproduce and fix concrete network recovery/configuration defects with meaningful tests.
- [x] Review current application access controls, private file access, backup boundaries and critical-path regressions.
- [x] Record external provider or physical-network acceptance requirements accurately.

### Task 5: Integration, independent review and publication

**Files:** Release identity/cache asset lists, `.github/workflows/quality.yml`, release report and necessary integration fixtures.

- [ ] Independently review diffs and run source/transaction tests plus Chromium fixtures; add WebKit coverage for the affected flows.
- [ ] Publish a reviewable branch/PR and verify CI on its exact current SHA.
- [ ] Apply verified additive SQL and matching Edge bundle; verify anonymous rejection, health, grants and deployed source integrity.
- [ ] Merge/publish the frontend after passing gates; verify live version and changed asset bytes.
- [ ] Deliver an Arabic report of completed features, evidence, server benefits and outstanding operational limits.


### Task 6: Domain email and branded transactional delivery

- [x] Add localized, escaped HTML and plain text alternatives; preserve frozen retry payloads and provider idempotency.
- [x] Render the Arabic mobile preview and verify sender/domain configuration boundaries.
- [x] Establish that the connected environment cannot activate DNS, Resend domain verification, Supabase secrets or Auth SMTP without a signed-in provider session.
- [ ] Activate the existing sending domain/provider and verify a specifically authorized real delivery when account access is available.

### Task 7: One-click Mark invoice delivery

- [x] Mount a single action on the actual invoice card and confirm cloud record revisions before submission.
- [x] Generate a localized PDF from authorized saved invoice data, preserving checked amounts, currency, deposit, paid and balance.
- [x] Add a private per-channel queue, isolated attempt IDs, duplicate prevention and a read-only uncertainty check.
- [x] Recheck the recipient and permission immediately before dispatch, including after WhatsApp media upload.
- [x] Verify all five PDF languages with the real Deno imports and Poppler; exercise synthetic provider and production-card browser fixtures.
- [ ] Activate the existing email and official WhatsApp template prerequisites and verify an explicitly authorized real receipt.

### Task 8: Reusable development expertise

- [x] Review GitHub's current custom-agent schema and available expert workflows.
- [x] Add three original repository-specific security, real-time and invoice agent profiles, using the host-selected model and bounded development tools.
- [x] Document that these profiles do not launch background workers or configure external services.


### Task 9: Mark explains every release in both applications

- [x] Reuse the existing unchanged `assets/mark-robot-logo.svg` portrait in a shared, responsive release-notes dialog.
- [x] Supply separate main/admin content in all five languages, with live localization, RTL, dark appearance and reduced motion.
- [x] Wait for a ready safe workspace, retain per-surface/per-version acknowledgement, and provide a manual launcher for restricted roles.
- [x] Guard future releases with a registered notes catalog and tests matching both applications' release identifiers.
- [x] Independently inspect actual main/admin UI, including original identity, narrow screens and legacy/local use.
- [x] Include source/precache integration and Chromium/WebKit CI coverage.

**Local environment qualification:** Notification and native RTP fixtures fail identically on the untouched production baseline using the available standalone Chromium 158 in this container. Keep the assertions and require the matching Playwright browser jobs on GitHub before publication. The closed-world customer SQL fixture and offline-music asset allowlist were updated for the new real RPC and public assets.
