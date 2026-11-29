# Release 283 Chat Recovery Implementation Plan

> **For agentic workers:** Use subagent-driven development with disjoint file ownership and independent review. User authorization covers implementation and publication without another confirmation.

**Goal:** Preserve unsent work and reply intent, recover a lost microphone explicitly, and prevent rejected calls from ringing again.

**Architecture:** Extend the existing guarded encrypted IndexedDB transport for unsent composer checkpoints. Keep reply validation in the chat workspace and media/rejected-invite lifetimes in the call manager. Preserve all current server contracts.

**Tech Stack:** Vanilla JavaScript/CSS, IndexedDB, Web Crypto, WebRTC, native Chromium/WebKit fixtures, GitHub Actions and Pages.

**Spec:** `docs/superpowers/specs/2026-11-29-release-283-chat-recovery-design.md`

## Global constraints

- Preserve original Mark face/voice and the five supported languages.
- Preserve exact tenant/account/room/session permission checks and signed offline deadlines.
- Do not persist plaintext composer text or export it, credentials or grants to a visible device folder.
- Preserve immutable send request IDs, FIFO order, strict durable admission and original server draft CAS behavior.
- No real recipients or customer operations in tests. No new runtime dependency or public API/backend migration.
- Only root updates release references, cache generations, CI wiring and publication metadata.

## Review focus

- A second tab writes or clears a newer draft while an earlier write/send is pending.
- A browser restarts offline after editing, after explicitly clearing, and after a send is admitted.
- Reply source disappears or permission changes while a request is waiting.
- Microphone recovery completes after hangup, account switch, another retry or a mute choice.
- A declined invitation is returned by a poll started before decline, while another new call arrives.

## Task 1: Preserve reply source and acknowledge accepted sends

**Owner:** chat reviewer/implementer. **Files:** `modules/chat/workspace.js`, `tests/chat-timeline.browser.cjs`.

- [ ] Pin failures for replying from Older and for an empty reply acknowledgement using production workspace code.
- [ ] Keep source-page validation until dispatch/admission; preserve quote, input and nonce on failure; move to the latest timeline after accepted reply.
- [ ] Verify retry, revoked/changed source and room-switch behavior, including Chromium and WebKit.
- [ ] Freeze the workspace edit and hand it to the draft implementer. Independent reviewer checks the scoped diff.

## Task 2: Detect and recover microphone interruption; fence declined invitations

**Owner:** call reviewer/implementer. **Files:** `modules/chat/call-manager.js`, `modules/chat/call-ui.js`, `modules/chat/call-ui.css` only if needed, and focused existing call fixtures.

- [ ] Pin ended-track and delayed-decline/poll failures before fixes.
- [ ] Emit actual capture availability. Offer localized, explicit audio-only retry in full/compact controls; guard sender replacement, mute intent and cleanup by call generation.
- [ ] Fence declined call IDs at each asynchronous presentation boundary; keep different incoming calls discoverable.
- [ ] Run focused manager/presentation suites and independent review. Retain the native RTP/cipher/cleanup CI gate.

## Task 3: Durable encrypted ordinary composer drafts

**Owner:** offline reviewer/implementer. **Files:** `modules/platform/offline/store.js`, `modules/platform/offline/transport.js`, scoped offline tests and `tests/chat-drafts.browser.cjs`; workspace draft seams only after Task 1 freezes.

- [ ] Pin the native browser-process restart loss and guarded ciphertext/CAS cases.
- [ ] Add a dedicated indexed composer store, encrypted with owner/room/seal/purpose context, and guarded chat-view draft operations. Serialize local updates independently of network autosave; fence stale replace/delete/recreate operations.
- [ ] Integrate ordinary text/mentions/base revision restoration and the existing remote-conflict choice. Preserve deliberate empty drafts. Avoid serializing edits, attachments or production captions as ordinary text.
- [ ] Pass local checkpoint identity as internal transport mode only. Replace the exact checkpoint with a sent marker in the same strict transaction as an accepted queued send, including text originating in server draft preferences. Newer input survives and failed admission retains the draft. Obsolete cached feed preferences cannot resurrect sent text.
- [ ] Verify restart offline, post-send restart, newer remote/local drafts, account/room removal, failed quota and no plaintext/mirror leakage in native engines and store regressions. Independent reviewer checks the scoped diff.

## Task 4: Integrate, review and publish

**Owner:** root. **Files:** current release/version/cache references, release notes, both native-browser CI steps and `docs/qa/2026-11-29-release-283-chat-recovery.md`.

- [ ] Record implementation evidence and visually inspect changed controls on narrow RTL/LTR layouts.
- [ ] Wire any new browser fixture into both supported CI engines. Update changed public asset revisions and all release surfaces consistently to 283.
- [ ] Obtain independent scoped/whole-change review and resolve material findings.
- [ ] Run source verification and the required source/SQL/Chromium/WebKit gates on the exact proposed head.
- [ ] Merge the tested head, verify exact-merge Pages deployment and compare changed public assets and app entry URLs byte-for-byte.

## Owner-requested extension — 29 November 2026

- Media specialist owns call manager/UI and call regression tests: confirm actual camera facing, recover interrupted camera capture with explicit action, retain actual audio playback/output status, enforce trusted ICE relay policy.
- TURN/push specialist owns server chat TURN construction and push modules/tests: choose exclusive configured coturn, report provider and relay policy, diagnose actual background delivery. Root owns server entrypoint integration and deployment.
- Reliability specialist independently verifies retained draft/reply changes and fixes demonstrated regressions; scope excludes media/push.
- Root gathers live nonsecret health/push diagnostics, maintains release/cache/CI references, runs complete source gate and required native-browser checks, sends integrated diff to independent reviewer, merges only passing exact source state, verifies public assets and server sources after publication.
- Unavailable coturn host or inaccessible physical phone is a reported remaining dependency; neither justifies fabricated success or silently breaking the existing managed relay.
