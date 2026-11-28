# Release 268: clear entry, device tools and location sharing

## Authorized outcome

The owner has explicitly authorized implementation and publication of the next update and asked to avoid further planning questions. Release 267 is already live. Release 268 modernizes the existing application, preserving its Mark identity, company branding, account authorization and stored drafts.

## Entry experience

The sign-in form remains the primary action. Owner activation, employee joining and device pairing are separate, named actions with distinct icons. QR readers classify a code before continuing; a code for another purpose offers an explicit correctly labeled transition. They never approve membership, change identity or consume a privileged token merely because it was scanned.

Mark's original facial shapes remain the identity. Only the decorative square is removed on the sign-in surface. Animation reflects interaction state, respects reduced motion, and does not read password contents. Language selection uses an accessible in-app dialog with all five existing names and flags. Existing company branding, autofill, native input and password-manager contracts remain intact.

## Keyboard and device tools

The keyboard button is called Mark keyboard. It opens an in-app choice between the device keyboard and Mark's on-screen keyboard. A phone continues to use its device keyboard by default. A wide touch display may use Mark by default; a non-touch desktop keeps hardware typing unless the user explicitly selects Mark. Closing the keyboard commits its existing draft semantics and does not reopen it through focus restoration.

The installation guide detects the current platform and actual installation/prompt state. iPhone/iPad instructions follow Apple's required user action. Company entry points never advertise the platform administrator identity as the company app. The permission center reports capabilities without prompting on open; actions request only the capability that the user selects. Owned camera/microphone test tracks are disposed immediately, including late permission results. Notification permission and working account push subscription are distinct states.

## Location sharing

Location is an optional, authenticated, one-time action. The dialog identifies the recipients: the company owner and authorized Mark platform administration. It requests the current position only after the user's action, previews coordinates, accuracy and capture time, then sends only after confirmation. It does not watch in the background, collect before sign-in, or persist coordinates in browser storage or logs.

The server derives workspace and account identity from the authenticated session. Only the latest sample per account is visible, for at most 24 hours, and its owner can revoke it. A version/nonce fence prevents an older in-flight send from undoing revocation. Owner views are limited to their workspace; platform views require existing founder authentication. Reads exclude expired/revoked samples. The UI distinguishes a device-reported location from a verified physical presence.

## Verification and release

Check real sign-in and tool integration across five languages, RTL/LTR, narrow portrait, phone landscape, tablet and desktop; verify reduced motion, keyboard navigation, modal focus, camera disposal and late asynchronous results. Preserve server authentication, QR proof/expiry, application-update and offline cache gates. Run the existing source, unit/PostgreSQL and browser gates plus meaningful new regressions. Obtain independent review, publish the exact verified tree through GitHub CI, then compare live public assets with that tree. Runtime provider activation remains separate from UI capability claims.

## Additional authorized 268 features

Subsequent owner instructions added actual server resource readings, device observations, hosting invoice reminder settings, prayer audio and Türkiye dates, restrained motion, and original Mark speech consistency. Metrics report measured values or an explicit unavailable state; no advertised hosting capacity or renewal date is invented. Device labels report browser-exposed evidence, not a guessed iPhone model. Billing dates are founder-maintained, revisioned, and interpreted in Istanbul civil time.

Prayer timing preserves calculation conventions independently of recording selection. Four attributed regional recordings load on demand, with a visible Cairo/Fajr limitation. Türkiye fixed public holidays and Diyanet religious dates for 2026–2028 are labeled, including half-days and unsupported-year limits.

The original Mark greeting remains unchanged. Nine administrative state clips use the original provider voice ID and model settings and are pinned by file digest. Variable numbers remain in the written report when no original-voice runtime provider is configured. Approximate local speech is explicit and session-only. Speech text simplifies exact zero decimals and reads supported currency names without changing stored or displayed financial amounts. Private reports require the current account/session scope and are purged on lock, permission loss or account change. The local reference model and every cold-worker bootstrap stay compatible with the current application cache.

The subsequent request for automatic business-aware translation is assigned to release269 so the completed release268 can be published immediately. It requires separate reviewed domain dictionaries, per-company settings, protected literals/manual edits, and explicit server-provider capability. No translation-provider activation is claimed in268.
