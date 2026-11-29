# Mark manufacturing continuation Implementation Plan

> **For agentic workers:** Use the relevant execution, debugging and verification skills. Tasks below have separate file ownership and isolated branches; independent implementation may proceed concurrently under the owner's explicit request for specialist agents. Integrate and review each slice before publication.

**Goal:** Finish touch workflow operation, reliable manufacturing routing and material repair, a dedicated administration control surface, and a useful independent CAD section.

**Architecture:** Extend the current vanilla app and private PostgreSQL workflow service. Reuse exact material calculations, existing auth/permissions, pinned revisions and the shared Mark identity. New CAD geometry is isolated from UI and integrates through explicit accepted model recipes.

**Tech Stack:** JavaScript, SVG, PostgreSQL, existing Supabase Edge modules, node:test/PGlite and Chromium/WebKit fixtures.

**Spec:** `docs/superpowers/specs/2026-11-29-mark-manufacturing-continuation.md`

## Global Constraints

- Preserve company isolation, original voice/face, five languages and actual source values.
- White touch canvas, readable labels, drop-to-connect feedback and non-drag alternatives.
- No customer test sends, invented raw-stock balances, guessed provider credentials or native DWG/STEP claims.
- Fresh founder authority and explicit company target for administration; no owner impersonation.
- Missing recipe repair must be explicit, versioned and preserve existing accepted snapshots.
- Same-account temporary offline state must not discard drafts; actual scope changes must purge private content.

## Review Focus

- Drop/cancel at non-unit zoom, scrolled mobile canvas, second pointer and reconnecting with a draft.
- Two visually identical tasks from different orders, obsolete permissions, and source-line changes.
- Missing recipe repaired after work has started, accepted overrides and completed stages.
- Multiple existing gallery templates and withdraw/reaccept cycles without duplicate production.
- Malformed/unsupported DXF, uncertain units, open contours, overly large input and no silent manufacturing export.

## Task 1 — touch workspace and contextual operational detail

**Files:** workflow-editor.js, workflow-workspace.js, workflow-operations-ui.js, workflow-copy.js, workflow-workspace.css, tests/workflow-workspace.browser.cjs and focused new fixtures.

**Interfaces:** Preserve WFFlowWorkspace.mount(host, options). Add optional adapter only through validated options for request/scope/product data where needed; default remains existing company behavior. Material repair uses `workflow.run.recalculate` with `{id, expectedRevision, requestId, lineOverrides?}` after an explicit review. Automatic gallery selection uses `workflow.automation.save` with `{expectedRevision, galleryDefinitionId, requestId}`.

- [x] Reproduce camera reset and offline draft loss with meaningful tests.
- [x] Implement camera retention, fit/zoom/pan, rAF gesture updates, cancel/Escape and live connection feedback with localized decision labels.
- [x] Add circular stage symbols and polished white canvas without sacrificing readable labels or tap targets.
- [x] Preserve drafts during same-session disconnection and guard route departure; purge on authority change.
- [x] Display order/model attribution, contextual Mark explanation, material repair and automatic gallery controls using service projections.
- [ ] Run focused Chromium and WebKit fixtures; record results and commit only owned files.

## Task 2 — trusted manufacturing source and material review

**Files:** supabase/modules/visual-workflows.sql, supabase/modules/gallery.sql, supabase/functions/wow-cloud/modules/visual-workflows.mjs, tests/visual-workflows-service.test.mjs and new focused tests.

**Interfaces:** Add `run.recalculate` as above, `automation.save` plus status automation metadata. Extend inbox with bounded price-free source and line context. Keep public workflow service signature and existing receipts compatible. Expose private shared execution only if required for root's explicit founder adapter; coordinate before factoring auth.

- [x] Add failing regressions for missing recipe repair, incomplete review, withdrawn acceptance and retained historical notices.
- [x] Implement explicit source-stable material repair, preserving accepted prior values and audit history; block unresolved material review completion.
- [x] Hold withdrawn gallery work and allow reviewed resumption.
- [x] Add explicit selected automatic gallery definition, default none, and trusted final-transaction capture on future manufacturing acceptance.
- [x] Add task/source projections without exposing commercial data.
- [x] Run core and real Edge/PostgreSQL tests and commit only owned files.

## Task 3 — independent furniture CAD section

**Files:** New cad-core.js, cad-workspace.js, cad-workspace.css, cad-copy.js, tests/cad-core.test.cjs, tests/cad-workspace.browser.cjs and bounded assets/vendor modules only if justified.

**Interfaces:** `WFCadCore` pure geometry/import/export API; `WFCadWorkspace.mount(host, options)` lifecycle with `dispose`, `updateLanguage`, `hasUnsavedChanges`. Explicit callbacks expose authorized product/material choices and recipe handoff; no direct cross-company writes. Root integrates navigation and admin mounting.

- [x] Inspect prior available CNC/CAD artifacts and official format references; choose only independently verified reusable pieces.
- [x] Define and test millimetre geometry, constraints, exact import unit handling, DXF round-trip and unsupported-entity reporting.
- [x] Build polished touch drawing, selection/edit dimensions, undo, fit/zoom, templates and part/material summary.
- [x] Implement nominal DXF/project exports and explicit recipe handoff, preserving user drafts and scope.
- [x] Run pure geometry and routed browser fixtures; document supported formats and limitations; commit owned files.

## Task 4 — administration, notification integration and release

**Files:** New manufacturing-control modules and founder service adapter; existing platform shell, app navigation, service/action routing, push adapters, release/cache manifests and tests.

- [x] Add explicit founder-scoped company selection and manufacturing control with audited operations and response fencing.
- [x] Integrate the shared workflow and CAD sections into the existing navigation/settings and Mark contextual help.
- [x] Add workflow push only through eligible current selected recipients, opted-in devices, durable outbox and authenticated worker; keep unsupported channels truthful.
- [ ] Review combined changes independently; run source gate, complete Node/PostgreSQL gate and required current-SHA browser CI.
- [ ] Deploy additive backend and matching frontend increment; verify actual production assets and report precise remaining provider/physical-device dependencies.
