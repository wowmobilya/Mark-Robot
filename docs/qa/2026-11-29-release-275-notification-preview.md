# Release 275 — notification preview follow-up

Release 274 was deployed in PR70: main `f0dba265e147e4df0febb50e27c97f222923bfa4`, Pages `46229275458`, 56/56 public files matched. Database migrations `20261129052549` and `20261129052630` succeeded. The active `wow-cloud` v29 source matched 51/51 files and health returned HTTP 200 / `ok: true`. Its PR quality run passed; its subsequent main run's WebKit job did not pass, as described below. Release275 keeps those completed features and backend unchanged.

## Production notification preview

The post-deployment read-path review found a second display surface outside the chat workspace. Notification history could render a currently authorized production caption, then retain it after source or manufacturing access changed. The encrypted notification payload remained generic, but that secondary preview had no production revalidation lifecycle.

The preview now branches on every truthy production marker before reading caption, source details, image fields or an asset endpoint. In five languages it directs the user to open the conversation. The existing Open action still resolves the device-scoped event to the exact room and message. Ordinary text/image previews and explicit ordinary replies are preserved.

A regression with throwing private-field accessors failed on merged Release274 and passes with the fix. It covers available and unavailable cards in all five languages and proves neither private text nor media is read. The notification and push set passed 19/19, including normal previews, retry and account-switch cases.

## Deterministic WebKit camera fixture

Merged-main run `46229275423`, WebKit job `141241220077`, reported a camera denial where `tests/qr-onboarding.browser.cjs` expected its simulated permission timeout. Forced garbage collection reproduced the exact failure. Inspection showed that WebKit had collected the `MediaDevices` wrapper holding the test-only assigned method and returned the native method on the next access.

The fixture now installs a stable own `navigator.mediaDevices` object and verifies entry into its pending camera promise before advancing the clock. It includes forced collection, retains the exact timeout-message assertion, and still asserts that a late camera track ends. All five QR cases passed in Chromium and all five passed in WebKit. No runtime scanner code or camera permissions changed. This fixes the test cause rather than masking the failed assertion or rerunning until green.

## Deployment

Client-only follow-up: increment the main/founder release identity to 275 and the notification preview and release-note asset versions. No new SQL migration, Edge deployment, provider activation or customer communication is required. The reviewed 274 features, original Mark identity and voice remain. Current-head CI, expected-head merge, main CI, Pages and direct public-byte comparison are still required; final proof is recorded on the release PR.
