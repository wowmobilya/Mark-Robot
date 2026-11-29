# Practical visual workflow UI — release 270

## Owner's latest direction

The owner explicitly wants a white, modern, responsive, game-like but practical control surface. A beginner must understand how to define where work starts, who receives it, how stages connect and where it finishes. Dragging, dropping and rearranging must affect real validated workflow rules. Provide lightweight motion, distinct short modern sounds for connection/save/alerts, and a visible sound control. Preserve the original Mark face. This is authorized implementation and publication; no additional design approval is needed.

## Implementation ownership

Read `2026-11-29-workflow-contract.md` and `2026-11-29-visual-workflows-design.md` first. Work only in `/workspace/scratch/d2444af969db/mark-robot-270`. Own new `workflow-workspace.js`, `workflow-workspace.css`, gesture/sound helpers if needed, and focused browser tests. Root owns final main/platform entrypoint, release notes, service worker and deployment integration. Coordinate contracts with qr_flow_268 and workflow_core_270. Avoid changing their files.

Expose a clean mount/open API that root can add to company navigation and its settings. Founder administration may link an authorized company's workflow entry point, but must not bypass tenant ownership or invent an operational platform endpoint. Use the existing `WFCloud.request` authenticated transport with current local permission/scope guards before actual transport and before applying responses. Respect owner/settings, manufacturing and task access per server response. Clear private UI on scope/session change.

## Required user journey

1. Welcome/empty state offers editable templates for the supported industries and a general/custom business. Explain in plain language: start, assign, check materials, notify, decide, finish. Do not require knowing programming terminology.
2. Design tab offers a white canvas, draggable rounded/circular stage cards, crisp curved SVG connectors, an obvious add-stage control, and tap-two-points connection mode. Keep a usable ordered/list editing alternative, keyboard controls, 44px touch targets, correct RTL and all five existing app languages. Use a restrained teal/ink palette and the existing original Mark face, not a new mascot.
3. Inspector edits stage label/type and actual owner/account/department recipients. Departments have real stable IDs and membership controls. Show required configuration errors next to the corresponding stage. Distinguish a saved draft from a published version. Provide undo/redo for local editing, preview using the shared core, and explicit Save/Activate actions. Preview clearly simulates and sends nothing. Revision conflicts retain the user's draft instead of silently overwriting.
4. Model recipes tab shows model ID/variant, output/yield and accepted material quantities with units/catalog links. Existing costing materials may seed an editable proposal, but require user acceptance. Never treat costing row IDs as catalog IDs. No stock availability is invented.
5. Work tab starts a manual request or explicitly previews/imports an existing authorized invoice ticket/gallery manufacturing order. Runs show actual server state, current stage and material demand. Tasks/inbox lets the authorized assigned user complete a stage. Canonical imports use the server's preview revision. No real seeded tasks or customer sends in development.
6. Materials view displays per-order and consolidated amounts, unresolved mappings and unknown availability honestly. Use string quantities from the shared exact core; no floating-point recomputation. Physical manufacturing/payment/delivery states remain governed by their canonical controls.

## Motion and audio

Animate connectors or a small traveling progress marker when connecting or previewing, within a short finite duration. No continuous decorative battery-heavy animation; respect `prefers-reduced-motion`. Audio is generated locally through a small Web Audio synthesizer after a user gesture, with a visible on/off preference and quiet distinct patterns for connect/save/warning. Do not autoplay on page load, download audio packs or replace Mark's voice. Success sound plays only after the corresponding successful local connection or authoritative save. Error sounds must not be the only indication of an error. Failed/unavailable AudioContext must never break the action.

## Focused verification

Use synthetic authenticated service responses and no real sends. Cover a touch drag and connection changing graph data, layout at 320/390/768/1440 in RTL/LTR, list/keyboard fallback, real save payload/activate order, saved versus draft revision, two sessions/conflicts, current-scope guard during refresh, unknown channels, material unresolved display, unassigned worker restrictions, sound off/autoplay constraints and reduced motion. Use Chromium and installed actual Playwright WebKit. Keep deterministic fixtures; do not mock away the gestures being tested. Report changed files, commands/results and material limits in `/tmp/mark270-ui-report.md`.
