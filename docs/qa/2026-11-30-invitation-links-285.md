# Release 285: invitations from Mark Admin

## User-visible behavior

The existing company-creation and invitation-reissue card now produces two links using the same workspace and proof: `/platform/index.html` for a compatible Android app and `/platform/` for the browser. Each link has its own copy action. A radio selection controls the displayed QR, text sharing, image sharing, saved PNG and primary invitation link. Android is the initial selection.

An Android browser on the app route offers a user-clicked app intent with a browser fallback. Continuing in the browser preserves entered owner details and the in-memory proof, removes the app action and replaces the address with the clean browser route. Native Mark Robot containers do not show that choice. Invitation proofs remain in URL fragments and are not persisted by this change.

The website publishes the Digital Asset Links association for the public signing certificate observed in the existing 0.5.0 APK. `_config.yml` explicitly includes `.well-known` in GitHub Pages output.

## Observed local verification

All browser fixtures use synthetic accounts and routed local assets. No genuine invitation was redeemed and no customer message was sent.

| Check | Result |
| --- | --- |
| Release source verification | Release 285; 268 assets and 188 scripts verified |
| Invitation URL, owner-invite and service-worker unit fixtures | 31 passed |
| Release-note and displayed-version consistency fixtures | 2 passed; corrected the admin footer to match release 285 |
| Admin dashboard browser fixtures | 6 passed |
| Owner enrollment browser fixtures | 3 passed |
| Release notes, company-invite install and QR onboarding browser fixtures | 10 passed |
| Repository locale checks | 6 passed |
| Standalone native URL validator | 45 JVM fixtures passed |
| Mobile invitation-card inspection | Inspected at 320 and 390 pixels; five-language overflow checks passed |

Admin fixtures cover real create/reissue UI flows, proof rotation, decoding both QR variants, individual and selected-link copying, text sharing, decoding exported/shared PNG bytes and switching destinations while an image is being generated. Enrollment fixtures cover five languages, Android/native-container presentation, browser continuation, draft preservation, pending approval and the existing approved-company flow. Worker fixtures include both invitation path variants in the cache-privacy checks.

Browser verification used Playwright with a temporary Chromium binary outside the application dependencies. The existing CI workflow remains the release gate; this local record does not assert a CI or production deployment result.

## Native boundary

**No Android APK was built, signed, installed or device-tested.** The inspected version 0.5.0 has no incoming App Links manifest filter or ACTION_VIEW handler. A website deployment cannot add those to an installed APK. The original Android project and its same signing keystore were unavailable in this environment.

`deployment/android-app-links/` contains the narrowly scoped integration instructions and tested URL helper for the original project. Its 45 JVM fixtures verify URL validation only, not an Android build or device handoff. A native update using the original key and a version code above 5, followed by actual device verification, remains necessary for automatic opening in the official app. Until then, the new invitation URLs remain usable through the browser.
