# Release 283: preserve drafts, replies and call intent

The owner authorized a new user-focused review, useful missing features, fixes and publication. This design records implementation choices made under that authorization. It builds on release 282 and the existing vanilla JavaScript, scoped encrypted IndexedDB and Supabase/WebRTC contracts.

## Evidence and intent

Native browser review reproduced four user-facing gaps: an ordinary unsent offline text disappears across browser-process restart; replying from an older history page destroys the quote before dispatch; an empty reply acknowledgement clears the editor; and an ended microphone track or delayed decline response leaves misleading call controls/ringing.

The release should preserve the user's unsubmitted work and exact intent, show actual call-device state, and avoid duplicate or unintended operations.

## Decisions

- Persist ordinary unsent text, mention choices and the original server draft revision in a dedicated encrypted, account/room-scoped store. Keep local compare-and-set identity so stale writes or old sends cannot destroy a newer draft. Do not place unsent work in an evictable page cache or external folder mirror.
- Consume only the exact admitted local draft version atomically with durable send enqueue. Retain a sent marker even when the text came from a server draft, so an older cached feed cannot resurrect it after an offline restart. An unsuccessful enqueue retains the text. Local restoration cannot silently overwrite a newer remote draft; use the existing conflict choice. No automatic message submission.
- Keep a historical reply's authorized source available until the send is accepted. A malformed acknowledgement retains text, quote and immutable retry identity. Permissions, content revision and scope checks still apply.
- Detect actual microphone-track end, announce interruption in the full and compact call controls, and provide a deliberate retry using audio-only capture. Replace peer senders only for the originating live call, preserve mute intent and release abandoned tracks.
- Fence a locally declined call from asynchronous inbox/push results while continuing to discover other call IDs. Do not weaken membership checks or swallow unrelated calls.

## Approaches considered

A memory-only draft or plaintext localStorage would not satisfy restart durability and confidentiality. Reusing server autosave would still fail without a connection. A dedicated encrypted local checkpoint with guarded replay is the selected approach. The current call manager already owns capture and sender lifetimes, so recovery belongs there rather than in a second independent stream controller.

## Constraints and success

Preserve the original Mark identity and voice, existing five-language RTL/LTR UI, role/session boundaries, first-login requirements and signed offline deadlines. Do not promise native OS incoming-call UI or forced handset routing from a PWA. No customer calls/messages, production data edits, new runtime dependency or schema migration is planned.

Success requires actual browser restart recovery, unchanged send idempotency and no draft resurrection; valid historical reply and rejected malformed receipt behavior; interrupted/recovered microphone and declined-call race regressions; all required exact-head CI jobs; and exact published-byte verification after deployment.

## Additional owner request: camera, audio, coturn and closed-app delivery

The owner explicitly prioritizes fixing video camera and call speaker behavior, routing via coturn, and receiving a real notification when the app is closed and the phone is locked. Extend the release with demonstrated camera-facing/muted-track and blocked-playback recovery fixes. When an authenticated server configuration supplies self-hosted coturn, keep that provider exclusive and enforce relay-only policy through initial connection and restart. Show actual provider/readiness; do not label managed Cloudflare TURN as coturn. No accessible production coturn host has been established in the available context, so deployment of that infrastructure remains conditional on an actual target.

Audit the existing VAPID/pg_net/service-worker path and fix reproduced gaps. Verify provider acceptance separately from OS receipt; physical phone lock-screen behavior requires the owner device and cannot be claimed from injected browser events. Preserve all previous account, role and browser-security boundaries.
