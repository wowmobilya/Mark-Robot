# WOW release 267: secure administration and modern conversations

## Intent

The owner requested implementation and publication: secure password administration, stronger encryption, modern WhatsApp-like conversations, reliable voice/video on different Wi-Fi and cellular networks, responsive iPhone/Android/tablet/desktop behavior, a broader review, and a report explaining use of the existing paid server. The owner repeatedly requested immediate execution and specialist agents. Implementation choices below are engineering decisions, not additional preferences attributed to the owner.

## Architecture and boundaries

Extend the existing static application and Supabase backend. Preserve company identity, navigation, the five languages (Arabic, English, Turkish, French and Russian), tenant authorization, and existing offline work. The current Supabase organization is Pro. Hosting encryption at rest and TLS are distinct from application or end-to-end encryption.

Existing user passwords remain one-way hashes. WOW Admin may assign a new password to a selected eligible company account; only that newly entered value can be revealed or copied while assigning it. Passwords never enter SQL, audit payloads, persistent client storage, inspection responses, or logs. A founder-only, live-session-validated backend revokes the target's sessions before updating Supabase Auth. Provider uncertainty must not be reported as success or as proof that the password is unchanged.

The company inspection remains read-only. A separate account password dialog loads paginated account identities, shows the company and target, requires matching 12–128-code-point passwords and explicit confirmation, and clears secrets on submission, dismissal, navigation, language change and logout.

Modernize the actual chat implementation: existing replies, reactions, forwarding, attachments, voice notes and calls remain real features. Improve unread positioning, receipt labels, message grouping, search/navigation, narrow-screen layout and composer behavior. Do not imply online presence without a supporting API, or end-to-end encryption without a key-management implementation.

Encrypt the collaboration offline database with browser Web Crypto AES-GCM, fresh random IVs, authenticated scope binding, non-extractable keys, and recoverable migration of existing rows. A browser-held key does not protect against same-origin malicious code or an unlocked browser profile. The independent legacy business database and exported backups require separate inspection before changing their atomic read/write format.

For calls, inspect real ICE/TURN configuration and reconnection behavior. Supabase handles authorized signaling and metadata; do not assume its paid database plan includes a media relay. Implement safe client/server corrections that can be verified, and identify unavailable provider credentials or physical-network acceptance precisely.

## Alternatives considered

1. Extend existing modules and interfaces: selected because current chat already has substantial working features and tested tenant boundaries.
2. Replace chat/auth/storage wholesale: would introduce migration and compatibility risks without a concrete benefit for this release.
3. Store recoverable user passwords or label server-readable chat as end-to-end encrypted: incompatible with the security goal and excluded.

## Acceptance

- Security-sensitive changes have focused negative authorization, migration, failure and cleanup tests.
- Browser fixtures cover mobile, tablet, desktop, RTL and long labels; Chromium and WebKit are used where available. Physical cellular/Safari acceptance is reported separately.
- Source/transaction and browser gates pass on the exact reviewed revision before production publication.
- Database migrations are additive and checked against the live schema. No real customer password is reset and no real customer message or call is generated for testing.
- The final report distinguishes completed work, existing features, verified deployment, operational limits and optional paid capabilities.
