# Release 283 verification and publication record

## Scope

Continue the preserved release-283 draft/reply work and the owner-approved camera, call audio, TURN and background-notification repair. Base production commit: `c3a5cb13b498d671b28c6ddf261e2870a74f8d50` (release 282).

## Implementation evidence

- Camera switching checks the actual acquired camera, supports rear-first devices, retains live microphone capture and stops abandoned video captures. Camera and microphone recovery preserve call/account ownership and mute/off intent.
- Audio output remains user controlled. A denied native picker offers explicit system-output consent; blocked playback does not show a false playing state. A dedicated audio element continues native playback while the video picture is hidden or the call is minimized. Native pause and temporary incoming-track mute preserve one-tap playback recovery.
- A configured coturn server issues coturn-only temporary credentials and requests relay-only ICE across initial creation and restart. Managed Cloudflare retains the existing direct-first behavior until a real coturn host is configured. The administrator service check distinguishes the configured provider without revealing secrets.
- The Push worker rechecks TTL after eligibility, and the service worker shows the OS notification before window queries and badges, with verified account routing. Chat-only users can explicitly request the existing server self-test with truthful request status.
- Encrypted device drafts and reply intent survive restart and delayed responses. Pending data is scoped to account/room. Online sends remain possible when device IndexedDB is unavailable, with explicit storage failure instead of false durability.
- An owner recovery form preserves an undispatched request when the browser is known offline. Reconnection does not automatically submit the password or replay an uncertain mutation.

## Candidate validation before independent-review fixes

- Full source/SQL release suite: 2168 passed, 0 failures, 0 skips.
- Integrated Chromium chat/call/push routing suite: 61 passed.
- Integrated WebKit draft/reply/push/recovery/release suite: 50 passed, 1 unsupported native folder-handle test skipped.
- Administrator/recovery/release-notes Chromium: 11 passed.
- Media specialist: Node42, Chromium16, WebKit6, all passed.
- Production dependency audit: 0 known vulnerabilities.
- Native owner password-response regression initially timed out under concurrent local test load; isolated rerun and the complete 11-test administrator group passed. No production behavior was changed to mask that timeout.
- Independent review found three additional reproducible issues. The report preserves them and a consolidated fix wave is required before publication.

## Live observations before publication

At the start of this release, `wow-cloud` v37 was ACTIVE. All 51 returned service files exactly matched the deployed base tree; rollback source retained in session scratch. Live health returned HTTP200 and turnConfigured=true. Managed Cloudflare TURN was enabled. No accessible production coturn VPS, hostname or SSH target was provided by the task or prior context.

Push control and the minute retry job were enabled. The checked retry executions succeeded. Two eligible subscriptions existed. The 48-hour sample contained four HTTP201 provider acceptances for owner approval notifications and two HTTP410 expired endpoints marked dead. It contained no incoming-call push jobs. These observations do not establish lock-screen receipt.

No real customer message, call, invoice, or test notification was sent by this release. The connected local browser was unavailable, so the owner's signed-in phone could not be selected or observed. Local headless-shell Chromium denied Notification permission despite a granted Permissions API state; the existing full-Chromium CI closed-window notification gate remains required.

## Final local acceptance

- The follow-up source and SQL suite passed 2173 tests with no failures or skips. After the final one-line media-event correction, the seven voice-call source/SQL cases passed again.
- Source verification passed for release283, 268 referenced assets and 188 parsed scripts.
- Camera and network manager cases: 39 passed. Draft/reentry/timeline browser cases: Chromium48 passed; WebKit47 passed with one unsupported native folder-handle skip.
- The complete call-screen suite passed13 cases in each configured browser run. The WebKit configuration uses native WebKit playback and retains explicitly Chromium-only transport fixtures. Native playback covered pause, trusted retry, spontaneous playback, deliberate mute, a late first audio track, advancing playback while minimized and disposal.
- The independent reviewer reproduced a remaining native pause during temporary incoming-track mute in both browser engines. Separating media-event authorization from track audibility fixed it; the same permanent regression then passed in both engines. The reviewer closed all three original findings and approved the scoped source review.
- Final independent-review hashes: call-ui.js SHA256 `2790b9bcfb73f00bf3aa738efab1ad609aeccf59b09a4fe79467b86d1cc093c6`; call-screen fixture SHA256 `14a20c23e1f28644c8d6e9899354981a520a4e5bea9910a5c6994b038274af8f`.

## Remaining physical and infrastructure acceptance

A real reachable coturn host and private shared-secret installation are required before migrating production media to coturn. Keep credentials out of frontend, repository and chat. Verify selected relay candidates and increasing encrypted RTP between two authorized phones on separate networks. Enable account notifications on the recipient, close the app, lock the phone, place an authorized call and confirm its OS notification. Provider acceptance and synthetic browser Push events are separate evidence, not physical reception.

## Publication

This committed record captures the reviewed prepublication source. Exact commit CI, the resulting Supabase service version, the merge and Pages deployment, and public asset byte verification will be recorded in the release pull request. No live publication claim is inferred from local tests.
