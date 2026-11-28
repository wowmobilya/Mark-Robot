# Release 268 implementation plan

1. Preserve release 267 production baseline and branch from its merged main tree.
2. Implement the login/language/Mark face shell; separately implement typed QR transitions and install/permission dialogs with clear ownership of files.
3. Replace the keyboard's native preference selector, preserve input/draft semantics and add interaction regressions.
4. Implement one-time location sharing, protected server storage and owner/founder views; cover consent, actor binding, expiry, revocation and stale results.
5. Integrate scripts/styles, tenant manifest handling, translated release notes and cache/release identifiers for 268 on both applications.
6. Review each area independently, exercise integrated narrow/wide and Chromium/WebKit fixtures, and run release/source/database gates.
7. Deploy only additive reviewed backend changes, verify their authorization boundary, publish the exact frontend tree through a passing PR and Pages deployment, and verify public asset bytes.
8. Report the live release and demonstrated checks, with remaining external-provider setup and physical-device/network acceptance stated precisely.
