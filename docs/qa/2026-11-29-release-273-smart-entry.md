# Release 273: adaptive company sign-in

## Scope and authority

The owner authorized implementation and publication of the same existing login screen, a compact Mark keyboard with one language button, and upward-opening QR/onboarding panels. This increment changes the company entry surface, not authentication policy or backend schema. Mark's original identity, face and voice assets are unchanged.

Baseline production is `ef7794bda30684784e1dd020b00f56adf96fbd44` (Release 272). Root integrates the isolated keyboard work (`94d2779`) and entry work (`3bc4a46`, `274b567`) through PR 69. The subsequent commercial-chat work remains a separate increment.

## Observed defects and changes

- The former company gate measured 977 px of content at 320×568, and the keyboard could hide its last Arabic/French rows on short landscape screens. The full existing form now reflows around a definite keyboard dock rather than clipping overflowing actions.
- Five language choices now live behind one keyboard button; editing tools, symbols, numbers, previous/next and native-device choice remain available.
- The dock is nonmodal inside the already locked gate, so the original submit action is usable. A captured original form submission clears the keyboard's password mirror and undo history before the unchanged authentication handler runs once.
- Owner activation, employee joining, device QR and session information open in bounded upward sheets. Their original fields remain; closing, switching and Escape restore appropriate focus and release the camera. Employee form drafts survive rotation and reopening.
- Manual QR entry, recovery and approval-pending cancellation were explicitly checked on the shortest landscape layout after two initially failing geometry regressions were corrected.

## Verification before publication

- Root integration: 62/62 Chromium/browser/cache/release-note checks, zero failures or skips, using the combined actual source. This includes sign-in, touch keyboard and QR lifecycle fixtures.
- Keyboard specialist: 24/24 DOM tests, 20/20 Chromium browser tests and 20/20 WebKit tests with the integrated entry surface. Counted every language key, all 55 symbol keys and 15 numeric keys across seven representative sizes.
- Entry specialist: 9/9 base browser checks in each engine, 2/2 follow-up QR regressions in each engine, and 32/32 access units.
- Root reviewed source changes and actual portrait/landscape screenshots. Full-shell measurements found no horizontal or vertical gate scrolling at 320×568 and 568×320 with the dock open. Visible controls were center-hit tested. French and Arabic long layouts, all five app languages, rotation, recovery, failed sign-in, camera lifecycle and active drafts were exercised.
- Source release verification reports Release 273 with 249 referenced assets and 175 parsed scripts. Existing release/cache contracts and offline fixture validation remain required.

All accounts, camera streams and authentication responses used by the browser fixtures are synthetic. These are Chromium/WebKit engine checks, not tests on physical iOS/Android keyboards or proof of every possible screen, zoom or accessibility configuration.

### CI-discovered font-metric correction

The first current-head CI attempt (`46226429375`) passed the source/transaction job but found one real pending-approval layout defect in both browser engines: wider fallback fonts pushed the final utility row below a 320 px landscape viewport. Root reproduced it locally by selecting a wider monospace fallback, without weakening the existing no-scroll/hit-test assertions. The pending layout now uses bounded columns and shares the final row between QR and utility controls. The stronger regression passed Chromium and WebKit. Publication requires the new complete CI attempt; the earlier failed run is not treated as release approval.

## Publication gate

This file records pre-publication evidence. It does not claim production deployment. Root must record the exact current PR head, passing CI, merged main, passing Pages deployment and actual public-file byte comparison in PR 69 before reporting this release as published. No SQL or Edge redeployment is needed for this entry-only increment.
