# Release 271 — manufacturing control, furniture CAD and workflow delivery

Baseline: `974eeed1db97f25cf85542968cc88823869aeeaf` (Release 270).

## Result and scope

The company workspace and founder administration now share the same white touch workflow canvas. Stages are circular, connections have live destination feedback, and pan/zoom/fit and keyboard alternatives retain the graph and viewport. Model lines and material totals preserve their source identities and decimal quantities. An explicit repair reviews missing recipes without silently replacing prior accepted snapshots. The chosen showroom workflow captures future final manufacturing acceptance once; withdrawing acceptance holds the same run until reviewed resumption.

Founder administration exposes manufacturing through home, settings and company tools. A company must be selected explicitly. Every operation freshly verifies the real founder and target company, keeps that founder as the audit actor, and does not create or impersonate a tenant owner. The existing six-item navigation remains intact. Temporary disconnection and in-place language changes preserve drafts; real authority changes clear private content.

Furniture CAD is a separate section with panel, circle and closed-polygon geometry, dimension editing in millimetres, touch placement, furniture templates, project save/open and material-area summaries. A reviewed handoff creates an unsaved recipe draft using exact square-metre amounts and typed model identifiers. Existing accepted recipes require explicit replacement review. A failed destination load retains the drawing and selected model/materials so the user can retry.

Workflow device notifications now use the existing authenticated encrypted outbox and worker. Only current eligible recipients and opted-in devices are considered. Generation, source fingerprint, current permission, company state and subscription are checked again immediately before sending. A true-to-false company choice atomically cancels pending and leased workflow deliveries; later opt-in cannot revive them. Generic notification copy contains no order, customer, material or commercial detail.

The CAD guide includes the established Mark voice and face. Its original audio asset was decoded and browser playback verified. Subjective accent quality has not been independently verified and no perfect dialect claim is made.

## Verification evidence

- Source gate: Release 271, 248 referenced assets, 174 parsed scripts. This check does not imply a deployment or browser run.
- Focused actual Edge/PostgreSQL, founder, material repair and encrypted-worker scenarios: **35 passed, 0 failed, 0 skipped** after the opt-out and module-replay fixes.
- Service-worker install and upgrade scenarios: **24 passed, 0 failed, 0 skipped**. Both HTML documents resolve their own complete local script/style dependencies. Changed assets fetch new bytes; unchanged core and original voice-profile bytes reuse their installed version.
- CAD and integrated founder/company browser entrypoints: **22 passed, 0 failed, 0 skipped** on actual Playwright WebKit after fixing handoff retries and deferred-language navigation. These cases include offline departure, reconnect failure/retry, a new draft during a delayed directory read, latest-response ordering expired founder authority and pending-save departure guards.
- CAD nominal DXF export/import was independently parsed with ezdxf 1.4.5 in millimetres and inches, with zero audit errors or repairs.
- Complete Node/PostgreSQL gate: **2,006 passed, 0 failed, 0 skipped**. Combined actual WebKit manufacturing/CAD/workflow/help gate: **61 passed, 0 failed, 0 skipped**. The final deferred-language navigation correction passed the additional focused browser gate; exact remote commit CI and deployed asset checks are recorded in the release PR after completion.

Browser fixtures use synthetic routed accounts and abort unrelated network traffic. PostgreSQL fixtures execute the actual business schema and Edge service with provider-owned Auth/Storage/Vault/Cron/Net surfaces substituted. Encrypted push fixtures decrypt synthetic provider traffic. These are not physical-phone or actual provider-delivery claims.

## Independent review and upgrade rehearsal

Separate workflow, manufacturing, CAD and release specialists reviewed the implementation. Reproduced defects were fixed with regression coverage, including stale material units, target-context misclassification, draft loss, notification opt-out resurrection, readiness-helper replacement and an offline cache version mismatch.

The upgrade rehearsal loaded all 52 migrations from the exact Release 270 baseline, created a historical completed run/event, and applied only the selected three-module increment twice. The historical projection was byte-equivalent, its event remained, no old notification was created and founder/private function grants remained restricted. The installed gallery service changed only by the two intended trusted-final-transaction markers.

## Publication order

**Completed publication:** [PR67](https://github.com/wowmobilya/Mark-Robot/pull/67) merged to `a94a0f630f5a09350700f04fd74d929c37435fbf`, with final tree `bba049ad0abbdde0fdef5590540807de04cfdf5c`. PR quality `46214522708`, main quality `46218644420` and Pages `46218644198` all passed. Independent public fetching matched 33/33 checked assets. The migrations were recorded as `20261129030148`, `20261129030153` and `20261129030158`; Edge version 28 is active and all 50 deployed source files match. Bundle SHA-256: `a477c656c3829be0efbf942a70b5f490aa0aeb73c8f4bbf2dd897d01ccf0ec8b`. This publication did not use real orders or customer messages as test data.

The verified sequence was:

1. Publish and review the exact source tree, with current-head source/PostgreSQL, Chromium and WebKit CI.
2. Apply `supabase/modules/visual-workflows.sql`, then `platform-workflows.sql`, then `workflow-push.sql` through named additive migrations. Do not replay historical gallery or push modules.
3. Deploy the complete `wow-cloud` dependency bundle, retaining its existing application-authenticated `verify_jwt=false` configuration.
4. Publish matching frontend Release 271, then compare public assets and original audio with source bytes. Preserve the existing production schema and data throughout.

## Explicit product boundaries

- In-app assignment and opted-in device Web Push are implemented. Workflow email, SMS/WhatsApp and automated telephone delivery are not configured channels in this release.
- CAD supports nominal two-dimensional closed contours and circles through DXF, plus its editable `.markcad.json` project format. It does not claim native DWG/STEP support, cutter compensation, CAM toolpaths or direct machine control.
- CAD material transfer accepts reviewed area units only; it never silently converts timber length, piece counts or volume into area.
- Material quantities are requirements from accepted recipes and source lines. They are not invented stock availability or automatic physical stock deduction.
- Drawings stay in the current authorized workspace memory until an explicit project download. The browser controls whether a download is accepted; the app does not claim cloud CAD storage.
