# Mark Designer room fit: upstream evaluation and first integration

Reference: https://github.com/ecy88214/FloorPlan-3D-OpenSource (MIT license, copyright 2026 ecy88214). Reviewed README, dependency manifest and geometry diagnostics. Its SVG floor plan, measured furniture placement and clearance advisories are relevant; its Vue/Three.js stack is separate from our current WebGL/STEP/DXF geometry engine. This first implementation is original code and does not copy external assets or dependencies. If later importing source, preserve upstream license notices and separately audit model/texture rights.

The room tool derives millimetre footprints from the committed assembly mesh, handles 90-degree rotations, checks the rectangular room envelope and the selected wall clearance, and draws projected part envelopes on an SVG plan. It never changes fabrication geometry or exports, stores no room data, and sends no network requests. Doorways, multiple furniture items, arbitrary wall polygons, exact collision and accessible circulation require future separate tests. It is not a structural or safety certification.

Next steps: add versioned room projects scoped to the active workspace, measured walls/openings, multiple furniture assemblies, exact polygon distance and clearance advisories, then synchronized 3D views using the existing mesh pipeline. Keep the camera repair PR independent.

Test: node --test tests/designer-room-fit.test.cjs. Browser acceptance and release-cache verification remain required before deployment.

## Follow-up: measured geometry and assisted placement

Projected convex hulls from the rendered part rings replace rectangular-only silhouettes, preserving concave limitations. Manual placement, center placement and best of two orthogonal orientations report all four wall clearances. Arabic/Persian numerals and decimal comma are accepted without permitting exponent or hex syntax. Neither assisted placement nor preview edits fabrication geometry. Browser tests cover both supported engines on phone and desktop.

### Browser event isolation

Room edits are isolated from manufacturing form input events, preserve existing manufacturing review, and Enter runs the local room check rather than submitting a fabrication export. A delayed identical change event does not invalidate a calculated preview. Added explicit browser regression checks for these conditions.
