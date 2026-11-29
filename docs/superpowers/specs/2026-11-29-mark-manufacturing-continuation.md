# Mark manufacturing continuation — release 271 and CAD

## Authorization and intent

The owner explicitly asks to continue all previous and current Mark Robot requests, use independent specialist agents, implement and publish successful increments, and report at 08:00 Europe/Istanbul on 29 November 2026. They delegated design and engineering choices and opted out of further approval pauses. This is not permission to send real customer test messages, delete production records, expose credentials, or replace the approved Mark identity.

The current production baseline is release 270, main `974eeed1db97f25cf85542968cc88823869aeeaf`. This continuation addresses verified gaps instead of repeating the already delivered feature.

## Required experience

- White touch workspace, draggable circular stage symbols with readable labels, live connection preview and valid-target feedback; dropping a connection on a stage commits it. Moving a stage preserves its existing connections. No inferred semantic connection merely because two cards happen to be near each other.
- Explicit fit, zoom, pan, cancel and undo; equivalent tap/keyboard controls. Keep the selected stage visible and retain focus and the camera through redraws. Preserve page scrolling outside deliberate canvas gestures.
- A dedicated manufacturing management section in administration, selecting the company deliberately and exposing its workflow, orders and materials through explicit founder authority and an audit trail. The founder must not be impersonated as a company owner.
- Source-to-task clarity: order/source reference, model, variant and ordered quantity visible on work and assigned-task cards; no prices or private customer contact data in shop-floor projections.
- Per-order material breakdown by captured model line, per-unit recipe/yield and extended exact quantity, with aggregate material totals. Unknown raw stock remains unknown.
- An explicit configurable automatic start for new authorized showroom manufacturing acceptance, after complete line mutations. Preserve manual preview/import for historical orders and multiple existing gallery templates.
- A repair path for missing/invalid recipes in a captured run. Preserve accepted recipes and overrides, source quantities, completed stages and the pinned published graph. Unresolved material review cannot complete.
- Hold work when showroom manufacturing acceptance is withdrawn; resumption uses a reviewed current source revision. Historical delivered notices remain visible after a branch-changing amendment.
- Reusable notification integration may enable opted-in push for selected recipients; channel capability must reflect an actual implemented path. No claim of email, WhatsApp or automatic telephone delivery without a configured verified transport.
- A separate CAD section for furniture work. Exact earlier CAD wording was not recoverable; the user explicitly renewed this independent requirement. Engineering defaults: millimetres, a white drawing canvas, editable dimensioned panel/circle/closed-outline shapes, bounded DXF import/export, furniture templates, part quantities and material areas, and explicit model/recipe linking. Do not label a custom CAD workspace as Autodesk AutoCAD or claim native DWG/STEP support without implementation.
- Mark provides contextual explanations of the selected stage/order and next action. Reuse the original face, canonical Syrian voice profile, exact semantic number formatter and bounded loudness. Written context remains available if matching original generated speech is unavailable.
- Support the existing five interface languages, Arabic RTL, 320 px phones, desktop, reduced motion, same-account temporary disconnection, and real identity/permission change cleanup.

## Architecture decisions

Extend the existing vanilla/SVG workspace, exact decimal materials engine, private SQL workflow service and authenticated background worker. Do not introduce a second set of order totals or a new workflow engine. Use separate additive modules for new founder authorization and workflow notification adapters. Pin graph and source revisions and reuse idempotency receipts.

CAD is a new client module, with pure geometry/import/export functions separate from the touch workspace. Imported unsupported entities/units and open contours must be reported and cannot silently produce a manufacturing-ready output. Parts are nominal design geometry; no implicit tool compensation or drilling approval. Any sheet arrangement is bounded, measurable and conservatively collision-free; do not claim global optimality.

## Independent review evidence

Reviewers reproduced viewport reset and draft loss on offline/online with the real JS in a synthetic DOM; the browser binary was missing. Backend reviewers reproduced missing-recipe dead ends, acceptance-withdrawal drift and historical-notice disappearance using real Edge handlers and the PostgreSQL fixture. Baseline core/material and workflow service tests passed. Browser coverage must run with actual installed engines before publication.

## Release and verification boundaries

Use synthetic operations for development. Deploy reviewed additive SQL and the matching Edge bundle, then frontend after exact-commit required CI. Verify current main and deployment status plus public asset bytes. Preserve customer records and existing company configuration. Founder views must be backed by a freshly validated founder session, explicit target company and scope-fenced responses. Scheduled 08:00 reporting is read-only to avoid a competing deployment.

## References

- W3C dragging alternatives: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- W3C Pointer Events: https://www.w3.org/TR/pointerevents3/
- ERPNext bill of materials: https://docs.frappe.io/erpnext/bill-of-materials
- Transactional outbox: https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
- Existing authoritative workflow/voice contracts in this repository.
