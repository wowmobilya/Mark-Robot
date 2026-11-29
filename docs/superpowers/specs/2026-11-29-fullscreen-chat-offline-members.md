# Fullscreen chat and remembered offline member access

## Authorized scope

The owner supplied WhatsApp conversation, attachment, audio-call and video-call references and requested matching modern arrangement and icons within WOW / Mark Robot. They then explicitly expanded offline support to the whole program and employee accounts, asking for autonomous implementation with the strongest agents. Existing implementation/publication authorization remains in force; no additional design gate is needed.

Baseline: main `9efea47c85f869985d714794714d56b46b88fdfb` (release 280). Preserve Mark branding, existing voice, data model, five languages, account isolation, explicit logout and real revocation.

## Experience

- Chat occupies the visible viewport, replacing the global navigation only while chat is active. It has its own exit and conversation back actions, a clear search field, round avatars, message preview, time and unread counts.
- Preserve actual business-chat actions, but keep the conversation header compact and move secondary controls into accessible menus. Attachments use coherent SVG icons and a colorful bounded bottom sheet.
- One-to-one video fills the call viewport; readable floating identity and a bottom capsule hold working controls. Voice calls show a large round identity and labeled circular controls. Preserve group calls, minimize/restore, mute/camera behavior and truthful audio-output labels.
- Minimum normal touch target is 44px. Verify RTL and other supported languages, light/dark, mobile portrait/landscape, desktop and keyboard resizing. No decorative unavailable features or unverified encryption claim.
- The owner subsequently requested profile-photo settings and explicitly corrected initials to the **full registered name** when no photo exists. Keep the fallback readable, responsive and consistent across profile, inbox and calls.
- The message composer stays inline above the native keyboard. Preserve a custom keyboard preference elsewhere without opening a duplicate chat editor. Use real bounded tactile feedback where supported, visible pressed/recording state, swipe-to-reply, and reduced-motion handling.
- Calling a known person starts from one tap, with only necessary device permission prompts. Show real connecting/connected/reconnecting/ended and microphone states, retain stable media elements, and route audio only to a device that the platform actually exposes. Prime foreground ringtone audio on a prior trusted interaction; do not claim background continuous PWA ringing or guaranteed earpiece control on every browser.
- Final scope extension: persisted yes/no polls with a clear question, real per-member voting, animated aggregate bars and accessible controls. Messages and vote metadata use Supabase database; photo/audio/video/PDF attachments use Storage references; live media remains on WebRTC/relay. Keep repeated requests idempotent and authorized per room, and do not inflate call traffic with attachment data.

## Offline contract

Previously verified remembered employees and remote owners may reopen their own device's saved program data without Internet while their signed grant is valid. Preserve the effective permissions, account/workspace/session epoch, bounded expiry and device-key possession. A new unverified account still needs an initial online verification. Connectivity errors must not sign out an otherwise valid account.

The normal business database can reopen only a previously completed, same-account and same-epoch projection. Pending changes remain atomic with their outbox and are sent only after live reauthentication. A changed or missing binding must not be initialized or overwritten by offline access. Network-dependent operations retain their real limitations, and unvisited remote data is identified as unavailable offline.

Use the existing offline signer, public pin and private module store. Add a purpose-bound member grant endpoint without database schema or permission changes. Explicit logout, denial, grant expiry and account changes remain enforced; never replay commands across identities.

## Approach and delivery

Extend existing vanilla JavaScript/CSS components and existing signed offline infrastructure. A replacement chat system would discard mature message behavior; a CSS-only patch cannot provide offline employee startup. These are implementation decisions under the owner's delegation.

Deliver via the established GitHub PR/quality/Pages path on the current `markrobot.wowfurniture.com.tr` domain. Deploy the compatible Edge extension only after tests and source comparison with the active function. Verify the exact published asset versions and real provider deployment state. Use synthetic messages/accounts/media in tests, never send customer communications.
