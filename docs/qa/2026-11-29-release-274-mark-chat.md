# Release 274 — Mark Chat

## Release intent

The owner authorized continuing implementation and publication. This release connects the existing company chat to current manufacturing orders and improves its everyday touch, voice, notification and draft behavior. It also adds one-time location sharing, optional button vibration, a first-use Mark guide and the shared developer story. It does not claim feature parity with every external messenger.

Release 273 is already published: PR [69](https://github.com/wowmobilya/Mark-Robot/pull/69), main `2820404e681c6338567e742dbb433275685ee27c`, tree `7c2d2680ec97b12ca21074d6059ca584eab8d586`. Its PR quality run `46227160932`, main quality run `46227575217` and Pages run `46227574885` passed. Public HTTP responses matched 37/37 reviewed files. The first failed 273 run was corrected and superseded; it was not treated as approval.

## User-visible behavior

- **Work-linked conversations:** eligible staff conversations can attach a whole production order or one line. The table shows the current model, quantity and pending/in-progress/completed state, without prices or customer contact fields. Mark's summary counts these actual visible lines.
- **Group purposes and membership:** an owner can designate a manufacturing group. Every active participant must qualify. An authorized manager can identify and remove an existing member who lost eligibility; the manager receives only the identity and membership information necessary for that action.
- **Daily chat tools:** editable quick replies, private follow-up stages, a member picker for exact @mentions, long press for message actions, horizontal swipe to prepare a reply, searchable authorized native-file names and a fresh incoming-message banner. Existing read, mute and archive behavior remains authoritative.
- **Voice notes:** play/pause/seek, one playback at a time, 1×/1.5×/2× speed, measured waveform when decoding is available, recording pause/resume where supported, local review and explicit send or discard. The recording duration limit stages a review instead of sending automatically.
- **Location:** a deliberate tap requests one device position. The preview names the destination conversation and shows coordinates, approximate accuracy and capture time. Insertion preserves the current draft; sharing still requires Send. No background tracking, map tiles, address lookup or use of the separate management-location channel occurs during preview. A card is rendered only for a complete canonical OpenStreetMap location URL.
- **Appearance and introduction:** Mark-pattern day/night/system wallpapers, original robot-eye geometry with one reduced-motion-aware wink, and a guide containing work, gestures, voice and location help. The first guide view includes the shared biography and the existing developer portrait.
- **Developer credit:** the owner's supplied account of more than eight years of experimentation and late-night work is attributed to **المهندس معتز بالله حاج شعبان**. The story is shared by chat, company About and founder profile, in five languages. The existing portrait bytes are unchanged.
- **Device feedback:** button vibration starts off, is separate from notification vibration, requires a trusted click and honors visibility and capability checks. Existing sound, volume and notification preferences survive device rebinding. Unsupported browsers display the limitation.

## Privacy and recovery review

The first independent review held the release. The following reported transitions were corrected and then tested on integrated `e6426e7`:

| Transition | Resulting behavior |
| --- | --- |
| Source archived, payload-deleted, cancelled, void or draft | The shared server projection returns no production details. Picker, feed and push eligibility agree. |
| Permission, membership or group-purpose loss | Current production labels, captions and caption-derived mentions are concealed. The composer keeps a generic blocked attachment rather than silently sending the caption as ordinary text. |
| Picker left open while an order changes | Visible details revalidate during refresh/resume and immediately before selection. Offline details are concealed. |
| Reply, selection or action menu retains a message | Operations resolve the current authorized, unexpired row. Removed/expired targets retire their UI. Production reply excerpts are generic from the start. |
| Committed send loses its HTTP acknowledgement | An identical authorized request can return its opaque original message ID even if the source has disappeared. The composer correlates the current account, room and request ID. |
| Caption edited while a production receipt is uncertain | The unresolved operation cannot be resent under a changed caption. New wording remains protected until the author explicitly chooses ordinary text or another order. |
| Protected caption during typing or room exit | It is held in the current session rather than written through ordinary draft autosave. Re-entry has a generic blocked attachment. Ordinary file, edit and location actions cannot silently remove that protection. |
| Another device saves a newer draft | A clean composer restores the authoritative draft and revision. Dirty text is retained with explicit recovery choices. |
| Selected username is reassigned | The selected account UUID and exact username token must still match. Deleting the only selected handle omits mention fields, allowing normal draft/save/send. |
| Production references reach an inappropriate action | File and forward actions reject them before durable serialization and at Edge. Offline feed stubs omit source details, captions and their mention metadata. |

No customer, staff, real order, real location or external communications provider was used for testing. The guide is explanatory UI, not a fabricated colleague or server message.

## Verification before publication

Root source verification reported Release 274, 258 referenced assets and 180 parsed scripts. The actual offline manifest passed its strict public-shell fixture with 356 exact URLs. The new chat modules load before the workspace; shared story loads before both profile consumers; page and worker use the same updated device-feedback dependency.

Root verification included:

- 48/48 targeted Node/PostgreSQL checks for transactions, exact mentions, native files, production source projections, private offline transport, device preferences and shared/workflow push.
- 18/18 integrated Chromium checks including the actual stylesheet set, Arabic 320-pixel chat, the location/composer boundary, stale targets, captions, shared-draft recovery, production picker and native file/media behavior.
- 24 WebKit feature cases: 22 passed; two native recording cases explicitly skipped because the Linux WebKit build has no `MediaRecorder`. Playback, cancellation, permissions, location, haptics, guide and story passed.
- Direct review of the mobile chat/location and voice/recording screenshots, original Mark face geometry, shared profile and existing portrait.

The independent reviewer reran the exact final integration: **46/46 backend/transport, 15/15 Chromium and 15/15 WebKit**, with zero failed or skipped tests in that review set. No P0/P1/P2 blocker remained in the reviewed scope. These overlapping suites are not summed as a count of unique tests.

### Exact installed-schema rehearsal

Root read the currently installed `wow_chat_service(text,jsonb)` and `wow_notify.payload(text,text,uuid,uuid)` definitions without reading application records. Their MD5 identifiers were `2d193f21005881cf69f335439b2ae944` and `2d8c5d4e4cb0a9e615fe75e6dddf8696` respectively. Those exact definitions were installed into a local in-memory full-schema database. The new migration pair was applied twice there.

Both passes retained the company-storage authorization, workflow push branch and service-only RPC execution. Anonymous and authenticated roles retained no chat-service execution grant. This rehearsal made no production mutation. The initially written rehearsal assertion expected the production guard directly in the push payload; inspection confirmed it is in the delegated `wow_chat_push_allowed` function, and the corrected gate checks that actual call chain.

## Deployment contract

Apply only the two additive, idempotent migrations in this order, after the existing workflow-push migration:

1. `modules/chat-business.sql`
2. `modules/chat-production.sql`

Do not replay the original `chat.sql` over the live service: later company-storage and push changes must be preserved. The migrations check the installed fragments before replacement and fail on an unexpected definition.

The prepared Edge bundle contains 51 files. Relative to live `wow-cloud` version 28, only `modules/chat.mjs`, `modules/delta.mjs`, `push-events.mjs` and the new `modules/chat-production.mjs` differ. The other 47 files retain exact bytes, including line endings. The existing custom authentication and `verify_jwt: false` deployment setting remain. The verified version-28 source bundle is retained for recovery, with bundle SHA-256 `a477c656c3829be0efbf942a70b5f490aa0aeb73c8f4bbf2dd897d01ccf0ec8b`.

Publication gates are the actual PR-head CI, ordered database upgrades, matching Edge deployment, expected-head merge, main CI, Pages and direct public-byte comparison. Their final IDs and results belong in the PR publication record; completing code or the source check alone is not publication evidence.

## Practical limits

Browser fixtures are not physical-phone tests. Hardware vibration, OS permission screens and real push delivery are not asserted as verified. Microphone, geolocation and vibration behavior depends on the browser and device. Existing calls remain subject to the company's configured relay/provider availability; this release does not configure automated telephone, SMS, WhatsApp or email delivery. Original Mark voice and face assets are retained. Previously shipped CAD remains the supported 2D/DXF workspace, not native DWG/STEP or machine control.
