# Progress — 2026-11-29 Mark manufacturing continuation

Plan: docs/superpowers/plans/2026-11-29-mark-manufacturing-continuation.md
Baseline: 974eeed1db97f25cf85542968cc88823869aeeaf (release 270)

- User renewed full implementation/publication authorization and requested overnight continuation and 08:00 Europe/Istanbul report.
- Three independent baseline reviews completed; concrete UI and backend repros are in the design spec.
- Exact previous CAD request was not retrievable. User renewed separate CAD requirement; bounded furniture-CAD defaults are explicit engineering decisions.
- Release 271 was published through [PR67](https://github.com/wowmobilya/Mark-Robot/pull/67), merged as `a94a0f630f5a09350700f04fd74d929c37435fbf`. Main quality run `46218644420` and Pages run `46218644198` passed at that exact revision. Independent public fetching matched all 33 checked assets to source.
- Report automation at 08:00 remains enabled and read-only, updated to include current scope.
- Task 1: implemented. Circular touch stages, live valid/invalid connectors, localized branches, zoom/fit/pan, camera retention, cancellation, keyboard alternatives, scoped draft retention and exact source/material attribution.
- Task 2: implemented. Explicit missing-recipe repair, pinned accepted values, withdrawn-source hold, trusted future showroom acceptance, revision-guarded managerial completion and price-free assignment context.
- Task 3: implemented. Separate furniture CAD, millimetre geometry, templates, quantity/area summary, bounded DXF import/export, explicit project save/open and reviewed model-recipe handoff. Original Mark CAD guidance uses the existing shared voice and face.
- Task 4: implemented and published. Explicit founder company selection, audited private execution without tenant impersonation, workflow/CAD navigation, current-authority fencing, actual opted-in workflow Web Push, service-worker release integration and five-language release notes.
- Independent audit reproduced and resolved: obsolete pinned material unit after an explicit override; missing entity misclassified as lost company access; old push deliveries revived by off/on; installed push-readiness helper overwritten by module replay; unchanged core URLs mismatched between founder shell and cache.
- Integrated browser testing reproduced and resolved: offline/language transitions losing a draft; premature CAD handoff before authorization; failed destination load clearing selected CAD model/materials. Retry now retains the scoped drawing and its reviewed choices.
- Exact roll-forward rehearsal loaded all 52 Release 270 migrations, seeded a historical completed run/event, then applied only visual-workflows, platform-workflows and workflow-push twice. Historical values stayed unchanged, no old push was backfilled, and gallery changes were limited to the two trusted-transaction markers.
- Release 271 focused real Edge/PostgreSQL/worker gates: 35 passed; cache install/upgrade gates: 24 passed. Complete Node/PostgreSQL gate: 2,006 passed; combined actual WebKit gate: 61 passed. Final review additionally reproduced deferred-language navigation failing while offline; the correction and lifecycle regressions passed the 22-case CAD/founder/entrypoint WebKit gate. Final PR-head quality run `46214522708` passed all three jobs before publication.
- No real customer messages, production orders or machine-cutting commands were used as test fixtures.
- Final independent lifecycle review repeated the offline-navigation and pending-operation regressions successfully; no remaining concrete P0/P1/P2 was found in the reviewed release scope.

## Verified backend publication

The named Release 271 migrations were applied in order as `20261129030148`, `20261129030153` and `20261129030158`. `wow-cloud` version 28 is active with its established custom-auth configuration. All 50 live source files matched the repository; bundle SHA-256 is `a477c656c3829be0efbf942a70b5f490aa0aeb73c8f4bbf2dd897d01ccf0ec8b`. Read-only checks confirmed workflow table RLS, the required notification guards, readiness and restricted founder service grants. No new workflow security-advisor warning appeared.

## Next authorized increment — Release 272

After renewing authority, the owner requested two additional specialist agents. An independent security specialist and a product integration specialist reviewed explicit personal CAD cloud copies through the existing My Files service. [PR68](https://github.com/wowmobilya/Mark-Robot/pull/68) is the coordinated publication branch; its current-head CI and deployment evidence must be checked before reporting Release 272 as published.

The change adds explicit save/list/open without shared editing, overwrites, offline upload queues or a backend migration. Six review findings were reproduced and fixed: deployed storage path wrapping, invalid candidate isolation, download aborts, CORS compression handling, both quota codes and a confirmed fresh-copy path after a definitively retired save attempt. Uncertain retries preserve their original bytes and identity.

The integrated local gate passed 36 WebKit scenarios and 25 CAD Node/PostgreSQL scenarios. The independent security review passed 33 targeted checks, including Chromium and actual file SQL/Edge fixtures, with no remaining P0/P1/P2 in its reviewed source. All fixtures used synthetic accounts and storage. See `2026-11-29-release-272-cad-private-copies.md` for scope and release evidence; remote results and actual publication are recorded in PR68.
