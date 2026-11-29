# Progress — 2026-11-29 Mark manufacturing continuation

Plan: docs/superpowers/plans/2026-11-29-mark-manufacturing-continuation.md
Baseline: 974eeed1db97f25cf85542968cc88823869aeeaf (release 270)

- User renewed full implementation/publication authorization and requested overnight continuation and 08:00 Europe/Istanbul report.
- Three independent baseline reviews completed; concrete UI and backend repros are in the design spec.
- Exact previous CAD request was not retrievable. User renewed separate CAD requirement; bounded furniture-CAD defaults are explicit engineering decisions.
- Production baseline PR66 exact-SHA CI and Pages are green. Release 271 is integrated locally; publication evidence is tracked in the release PR and verification record.
- Report automation at 08:00 remains enabled and read-only, updated to include current scope.
- Task 1: implemented. Circular touch stages, live valid/invalid connectors, localized branches, zoom/fit/pan, camera retention, cancellation, keyboard alternatives, scoped draft retention and exact source/material attribution.
- Task 2: implemented. Explicit missing-recipe repair, pinned accepted values, withdrawn-source hold, trusted future showroom acceptance, revision-guarded managerial completion and price-free assignment context.
- Task 3: implemented. Separate furniture CAD, millimetre geometry, templates, quantity/area summary, bounded DXF import/export, explicit project save/open and reviewed model-recipe handoff. Original Mark CAD guidance uses the existing shared voice and face.
- Task 4: implemented. Explicit founder company selection, audited private execution without tenant impersonation, workflow/CAD navigation, current-authority fencing, actual opted-in workflow Web Push, service-worker release integration and five-language release notes. Final combined release gates and publication follow.
- Independent audit reproduced and resolved: obsolete pinned material unit after an explicit override; missing entity misclassified as lost company access; old push deliveries revived by off/on; installed push-readiness helper overwritten by module replay; unchanged core URLs mismatched between founder shell and cache.
- Integrated browser testing reproduced and resolved: offline/language transitions losing a draft; premature CAD handoff before authorization; failed destination load clearing selected CAD model/materials. Retry now retains the scoped drawing and its reviewed choices.
- Exact roll-forward rehearsal loaded all 52 Release 270 migrations, seeded a historical completed run/event, then applied only visual-workflows, platform-workflows and workflow-push twice. Historical values stayed unchanged, no old push was backfilled, and gallery changes were limited to the two trusted-transaction markers.
- Latest focused real Edge/PostgreSQL/worker gates: 35 passed; cache install/upgrade gates: 24 passed. Complete Node/PostgreSQL gate: 2,006 passed; combined actual WebKit gate: 61 passed. Final review additionally reproduced deferred-language navigation failing while offline; the correction and lifecycle regressions passed the 22-case CAD/founder/entrypoint WebKit gate. Remote current-head CI and actual publication are next.
- No real customer messages, production orders or machine-cutting commands were used as test fixtures.
- Final independent lifecycle review repeated the offline-navigation and pending-operation regressions successfully; no remaining concrete P0/P1/P2 was found in the reviewed release scope.
