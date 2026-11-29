# Fullscreen Chat and Offline Members Implementation Plan

> **For agentic workers:** Use the already assigned parallel implementation owners and a whole-change review before publication. No further approval pause: implementation and publication are explicitly authorized.

**Goal:** Match the supplied chat/call references and let verified remembered employees reopen their authorized saved work offline.

**Architecture:** Preserve the native chat and WebRTC manager; change presentation in their existing modules. Extend the signed offline grant to remote members and teach the existing business sync engine to open a completed scoped projection without network replay.

**Tech Stack:** Static vanilla JS/CSS, IndexedDB, Web Crypto ES256, existing Supabase Edge function, Node test runner and synthetic Playwright fixtures.

**Spec:** `docs/superpowers/specs/2026-11-29-fullscreen-chat-offline-members.md`

## Global constraints

- Keep WOW / Mark Robot identity and the existing Syrian voice unchanged.
- New UI copy covers Arabic, English, Turkish, French and Russian.
- No real customer sends, calls, uploads or account modifications in verification.
- Offline access cannot grant a different role, initialize an unverified identity, bypass logout or replay without live authorization.
- Root owns release metadata, business sync integration, review and deployment. Specialists have disjoint chat, call and auth/grant files.

## Review focus

- Returning from fullscreen chat restores the app shell and keyboard-visible composer.
- Video controls remain usable on short landscape screens and camera state is honest.
- A cold offline employee cannot see another account, tenant, epoch or unfinished projection.
- An online event alone never replays queued work under an offline grant.
- Delayed failure or cross-tab account change cannot log out a newer session or restore a retired grant.

## Task 1: Chat presentation

Files: `modules/chat/workspace.js`, `modules/chat/styles.css`, focused chat browser fixtures.

- [x] Reproduce global-shell offsets and overloaded header/attachment layout.
- [x] Implement self-contained chat header/exit, clean list and consistent attachment icons while retaining current action hooks.
- [x] Verify real bounds, back action, keyboard resizing, RTL/light/dark and supported actions in synthetic browser fixtures.

## Task 2: Call presentation

Files: `modules/chat/call-ui.js`, `modules/chat/call-ui.css`, `tests/call-screen.browser.cjs`.

- [x] Replace competing padded call layouts with coherent voice/video compositions.
- [x] Preserve actual media actions and minimize/restore; mirror only a front-facing local camera.
- [x] Verify fullscreen video, control geometry, incoming/active/group state and media continuity using fake devices.

## Task 3: Remembered offline member identity

Files: `modules/platform/cloud/wow-cloud-client.js`, `modules/platform/offline/*`, `accounts-access.js`, `supabase/functions/wow-cloud/modules/offline-grant.mjs`, auth/offline regression tests.

- [x] Reproduce transient employee refresh logout and missing cold member access.
- [x] Issue and verify purpose-bound device grants, expose `authenticated:false, offlineVerified:true` with the signed current account, and restore only the same remembered identity.
- [x] Preserve explicit logout/revocation/expiry and keep live requests bearer-gated.
- [x] Verify issuer/verifier, genuine offline cold reopen, account/tenant/epoch mismatch, stale tab and temporary-network cases.

## Task 4: Main business startup and queue

Files: `modules/platform/cloud/wow-cloud-sync.js`, `index.html`, `tests/wow-cloud-sync.test.cjs`.

- [x] Add failing tests for cold offline reopen of an already completed remote projection, local queued edits, no premature replay, missing/changed/unfinished binding rejection.
- [x] Distinguish permission to use local projection from permission to contact the server; record completed pulls durably and require the saved binding before offline access.
- [x] Load offline store/grant dependencies before the cloud client and select saved startup for a verified offline remote snapshot.
- [x] Run sync and account regression tests; prove actual local data/outbox behavior rather than source-shape assertions alone.

## Task 5: Release and publication

Files: root/platform HTML asset references, `sw.js`, `release-notes.js`, QA record.

- [ ] Align all changed asset URLs and release 281 identity; register accurate five-language notes.
- [ ] Review the combined diff and run relevant browser/auth/sync tests, release verification and required CI gates.
- [ ] Compare active Edge source, deploy only the compatible change, then publish through a reviewed branch/PR after successful exact-head quality checks.
- [ ] Verify the Pages result and current public bytes; report tested behavior and remaining physical-device/network limits accurately.
