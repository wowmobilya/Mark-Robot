# Release 281 — chat, calls, saved sessions and polls

## Scope and implementation

The owner authorized development and publication, then supplied an exact composer reference and expanded the scope during implementation. The chat preserves the existing company, room, message and call systems. It uses the whole viewport, a native inline composer, one microphone/Send slot, real camera/file actions, full registered-name fallbacks, profile photo settings, touch feedback, swipe replies, and a compact attachment tray.

Calls open directly for a known participant. Stable media elements survive transient connection changes, incoming sound uses a previously trusted audio context, and controls reflect actual microphone, camera and connection state. Audio-output selection uses the browser's actual supported device picker. Profile pictures are fetched only for authorized call participants and retired when the call/account changes.

Previously verified remembered employees and remote owners can reopen authorized saved modules and a completed business projection. Local edits and outbox entries commit atomically. Live credentials are required before replay, including after asynchronous media conversion and token refresh. An update waits when the current account cannot resume safely after reload. A temporary offline transition retains the account's existing push enrollment.

Yes/no polls use the existing private message, request receipt, feed and delta. Votes are private rows with one current choice per participant; expected revisions prevent stale retries from replacing a newer choice. Pending poll questions remain in the encrypted existing outbox. Creating a poll can queue offline; voting requires a live connection. No file contents or live media are added to vote traffic.

The compact Mark Chat header shortcut opens the existing authorized chat module. Actual unread alerts supply a count capped visually at 99+, and missed calls change the icon. Confirmed reads, account changes and permission loss retire the appropriate state. Room unread state supplies only a dot when an exact alert count is unavailable. It adds no polling and never starts a call from a missed-call shortcut.

## Review findings resolved

- Warm employee/owner writes previously failed before reaching the local transaction when session refresh lost the network. The public writer now admits only the same valid identity and completed exact scope after a transient failure; normal field permissions and transactional binding checks remain enforced.
- Non-JSON gateway outages could discard a valid saved grant. HTTP outage responses now preserve saved access, while malformed successful authentication and real denials remain failures.
- First business pulls larger than 20 pages now finish across bounded runs. Reopening a previously completed matching projection survives a later transient pull failure.
- An account switch during delayed Blob conversion could attach old bytes to a new bearer. Captured generation/scope guards now cover queued upload, push, pull, inspection and signed downloads.
- A call's stale network banner could remain after recovery or hide the ended state. Confirmed recovery, a new call and termination now retire the appropriate warning.
- The old avatar loader dropped consumers and requests above six concurrent lookups. A bounded queue fans out results and revalidates each recipient. Late images cannot overwrite a selected/removed profile preview.
- The attachment tray's focus handling could dismiss a mouse action before click. Focus departure now closes the tray without suppressing valid controls.

## Verification and evidence

Synthetic fixtures use the real production modules, not customer accounts or messages. Node/PGlite checks exercise the installed release schema, role and room boundaries, private table ACL, idempotency, account changes, expiry, encrypted IndexedDB storage, grants, completed projections, atomic writes and eventual replay.

The native Chromium offline scenario closes the previous employee tab, opens a new tab offline using a test-only cached shell, reads a saved room, saves a draft across another reload, reconnects with live credentials, sends the original request once, and rejects reopening after explicit logout. It uses native IndexedDB, WebCrypto and Web Locks with an isolated fixture identity.

The browser fixtures exercise Arabic, English, Turkish, French and Russian at 320, 360, 390, 430, 667 landscape, 768, 1024 and 1440px. Visual review covers the supplied 48px composer geometry, a resized visual viewport, light/dark modes, voice review, profile Save, attachment bounds and full-screen calls. A native AudioContext/AnalyserNode test observes incoming sound before any Answer tap, verifies that synthetic clicks do not prime audio, and verifies silence after disposal. Recording/file access is exercised through browser file inputs and fake media devices.

The final full local Node run passed **2,064 of 2,064 tests**, with no skips or failures. The initial run exposed a service-worker fixture's hard-coded previous cloud-client asset URL; it now resolves the active document URL, preserving the cache/no-network assertion. The final poll/release-notes browser run passed all five tests, and the final header/call-entrypoint run passed both tests. The header fixture covers six responsive/language/theme cases and mounts the actual chat module. The dependency audit found zero vulnerabilities. Final source, transaction and normal Chromium/WebKit checks are enforced on the actual pull-request commit before merging.

The first CI WebKit shard exposed a cross-runtime test expectation: the browser rendered the localized Arabic alert count as `٢`, while the Node ICU runtime expected `2`. The fixture now derives its expected numeric text from the same browser locale implementation. It retains exact visible-count assertions; the correctly localized application output did not change.

Local Chromium is the available `@sparticuz/chromium` executable. Its notification permission implementation rejects the native closed-app push fixture, and its native two-peer audio RTP assertion did not establish media transport. These assertions are **not disabled**; the normal Chromium CI job remains a release gate. Physical iPhone/Android, a real headset route and a two-phone cross-network call were not exercised by these synthetic checks.

## Backend rollout

Before deployment, all 51 active `wow-cloud` version 32 source files matched the baseline repository sources. The active version/hash was checked again before replacement.

Applied `release_281_chat_polls` from `supabase/modules/chat-polls.sql`. The migration preserves installed chat amendments using single-occurrence guards in one transaction. A read-only live check confirmed the poll column, aggregate projection and vote route, RLS on `poll_votes`, and no direct `anon` or `authenticated` table write permission.

Deployed `wow-cloud` **version 33**, preserving custom authentication and `verify_jwt:false`. All 51 returned source files matched the submitted bundle. Bundle SHA-256: `d73c496de14fbafbf140fef1e122b8aa4ed3cb444b4bd3e8e51a1ae394c49ff5`. Anonymous requests to `offline.memberGrant` and `chat.pollVote` both returned HTTP 401 `AUTH_REQUIRED`. The existing `send-push` function was not changed.

## Real limits

- A new device/account and new offline enrollment need an initial online remembered sign-in. Offline data is the previously saved authorized copy, not unseen server data.
- Employee grants retain the existing maximum 30-minute server idle deadline, eight-hour session deadline and earlier account expiry. Remote owner grants have a 24-hour maximum. Offline edits cannot extend server permission. Logout, revocation, another remembered account on the same browser, and expiry still fence access.
- Internet is required for live calls, delivery to other people, new provider data and voting. Queued supported writes send after verified reconnection.
- A closed PWA uses system Web Push notifications. Operating-system notification, Focus and battery settings control delivery and sound. This is not a claim of native continuous background ringing or guaranteed hardware earpiece selection on all browsers.
- The full registered name is a presentation fallback; it does not manufacture a profile photo. Touch vibration requires platform support and respects saved preferences and reduced motion.

Published through PR #77 at `https://markrobot.wowfurniture.com.tr`. All three quality jobs passed on head `0ab6e46a1e1f822a8a07705d835ab4f6595efd87` in run `46267537540`. Pages run `46268143923` deployed merge `c6bf32b7c81c72ce48f14259cd964035a505e8eb`, whose tree matches the tested PR tree. All 24 checked public client assets byte-matched the local tested files.
