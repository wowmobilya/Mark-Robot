# Smart Entry and Furniture Chat Implementation Plan

> **For agentic workers:** Use subagent-driven development with isolated file ownership, a reproduced failing case before a fix, and independent review before publication.

**Goal:** Fit the current login and redesigned keyboard to the visible device, add upward setup panels, then ship useful private business-chat capabilities and reliable notifications.

**Architecture:** Retain the native application, actual identity boundaries and existing cloud actions. Entry and keyboard coordinate through a gate attribute/event; chat extends its established member preferences and send/search contracts. Root publishes two bounded increments.

**Tech Stack:** Existing vanilla JavaScript/CSS, Supabase Edge/PostgreSQL, Node and Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-smart-entry-and-business-chat.md`

## Global constraints

- Preserve original Mark identity/voice, real form/input nodes and company/account isolation.
- No clipping as a substitute for fitting; no real messages/calls as tests.
- User delegated implementation choices and explicitly authorized publication; no further planning approval is needed.
- Root alone edits versioned HTML/service-worker/release metadata or deploys.

## Task 1 — adaptive Mark keyboard

**Owner:** keyboard specialist in its isolated worktree.

**Files:** `touch-keyboard.js`, `touch-keyboard.css`, `tests/touch-keyboard.browser.cjs`, focused new keyboard tests if needed.

**Produces:** gate `data-wf-keyboard-open`, keyboard `data-docked`, numeric row-count variable and `wf-touch-keyboard-visibility` event as specified. Gate controls placement; keyboard controls internal fit.

- [ ] Add failing full-key visibility and same-screen direct-submit regressions.
- [ ] Implement single language button, compact adaptable layout, nonmodal gate dock, and safe dismissal/submit lifecycle.
- [ ] Verify existing editing semantics plus all keys in Arabic/French, numeric, tools and language popovers; commit owned files and report evidence.

## Task 2 — current login fit and upward QR panels

**Owner:** entry/product specialist in its isolated worktree.

**Files:** `accounts-access.js`, `accounts-access.css`, optional new `login-viewport.js`, `tests/accounts-login.browser.cjs`, focused new entry tests if needed.

**Consumes:** Task 1 gate attribute and event; may copy its reviewed files temporarily for combined testing without committing them. If a new controller is added, tell root its script order.

- [ ] Capture the measured full-shell overflow in regressions with actual onboarding/footer and long French copy.
- [ ] Reflow original controls and allocate keyboard space using visible viewport dimensions; preserve meaningful instructions through existing panels.
- [ ] Add upward panel open/close/focus/camera lifecycle without replacing underlying inputs.
- [ ] Verify every active control and real sign-in hit point, rotation, errors/cancel/recovery and QR, then commit owned files.

## Task 3 — private business chat and notifications

**Owner:** business-chat specialist, separately isolated from entry work.

**Files:** existing native chat workspace/styles, chat Edge/SQL modules and focused tests; explicit additive migration if needed. No release metadata or production mutations.

- [ ] Pin normal-link, filename-search and stale-sent-draft reproductions.
- [ ] Implement safe editable furniture replies and private per-member follow-up stages, respecting current draft sequence and permissions.
- [ ] Improve notifications only where actual code/evidence supports a concrete gap; test muted, duplicate, active-room and cross-account scenarios.
- [ ] Provide targeted additive migration/dependency list and synthetic browser/PostgreSQL evidence; commit implementation.

## Review focus

- Docked direct submission must clear all password mirrors and send once.
- Hidden recovery/bootstrap states and dynamic feedback cannot be forced visible or clipped.
- Closing a QR sheet stops its camera and returns focus without opening another keyboard.
- Chat sends cannot erase a newer draft from another device or revive a sent partial draft.
- Room notification/follow-up data must remain scoped and obey mute/privacy settings.

## Root integration and publication

- [ ] Review isolated diffs and actual screenshots, resolve concrete findings.
- [ ] Integrate entry changes as Release 273; update caches and exact CI lists; all current-head jobs green before merge.
- [ ] Integrate business chat as Release 274 after 273; rehearse any additive migration against baseline and deploy matching Edge if changed.
- [ ] Check main CI, Pages and actual public file bytes after each publication.
- [ ] Update PR evidence and the 08:00 read-only report with the actual completed/pending state; report actual changes to the owner.
