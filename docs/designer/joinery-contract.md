# Mark Designer joinery contract (v1)

Goal: general furniture in Mark Designer gets real, machinable joinery. No decorative or invented data:
every bore has a position, diameter, depth and hardware reference; anything that cannot be made is
reported as skipped with a reason, never drawn anyway.

## Part frame
A part keeps its present shape: `{id, plane, origin:[x,y,z], outline:[[u,v]..], thickness}` in mm.
World axes of local (u,v,w): xy -> (x,y,z), xz -> (x,z,y), yz -> (y,z,x). w runs 0..thickness.
`bottom` is w=0, `top` is w=thickness. Parts must NOT gain holes/bores keys (validators reject them).
Outline may start at any offset, and may be clockwise or concave.

CHIRALITY: xy and yz frames are right-handed. xz is LEFT-handed. With u right and v up, an xy/yz drawing
is seen from `top`, while an xz drawing is seen from `bottom` (its front, y=0). Machine files must state
which physical face is up, and the opposite-face setup is mirrored about the part's vertical centre line.

## API (browser + worker classic script, also usable from Node via globalThis)
`globalThis.MarkJoineryEngine.plan(spec, options?)`. Pure, deterministic, no DOM.
options: `{system, screwSpacingMax, edgeMargin, board}`; system defaults to spec.parameters.joint.
`system`: "minifix" | "insert_m6" | "screws" | "dowels" | "miter45" | "unspecified".

```
{ schema:1, system,
  joints:[{id:"J1", type:"butt"|"miter45", facePart, edgePart, length, fittings, status:"ok"|"skipped", reason:null|code}],
  bores:[{id:"B1", joint:"J1", part, face:"top"|"bottom"|"edge", u, v, w, axis:[du,dv,dw], diameter, depth, through, hardware, role}],
  miters:[{joint, part, edge:[[u,v],[u,v]], angle:45, longFace:"top"|"bottom"}],
  hardware:[{sku, label, quantity, source}],
  weight:{total_kg, density_kg_m3, density_source, parts:[{part, area_m2, volume_m3, kg}]},
  warnings:[{code, part?, joint?, text_ar, text_en}] }
```
(u,v,w) is the bore ENTRY centre on the surface, in the same coordinates as `outline`. axis is a unit vector
pointing into the material. `spec.joinery` holds this plan in saved and exported designs. A plan is recomputed
from geometry on every model(); a stale one is never trusted.

## Fitting rules
- minifix: the Turkish set `samet-18-euro` in web/turkish-boards.json (cam 1080019, bolt 10800231):
  cam Ø15 x 13.5 on a face of the edge part, 34 mm from the joined edge; bolt axis 9 mm from the drilled face;
  Ø8 edge passage reaching the cam; Ø5 x 12 pilot in the face part (must not break through).
  Requires >=18 mm for the cam board. Add Ø8 dowels between cams. Cams go on the hidden face (inside/underside).
- insert_m6: a joint that comes apart many times, set `samet-18-m6-zamak`. Cam 1080019 and the Ø8 x 34 edge passage are the
  minifix ones; bolt 10800211 has an M6 thread and screws into zamak insert 108401 in the face part, bore role `insert`, Ø8 x 13.
  - The cam board must be >=18 mm. The face part keeps 4 mm of wood behind the insert (owner rule `top-stays-closed`), so >=17 mm.
  - At a flush corner of 18 mm boards the insert axis is 9 mm from the edge, as Samet draws it. The Ø10 plastic dowel
    (1080034) would be under the 1.5 x diameter rule there, so it is not used.
  - Always warns `TEST_PIECE_FIRST` and `INSERT_FLANGE`: the catalogue gives neither tolerances nor the flange size.
  - The owner's older models use a Ø10 x 13 insert bolted face to face from below. That is a different joint; face-to-face
    contacts are still reported as `FACE_TO_FACE`.
- screws: 4x40 (015.31.880): Ø4 clearance through the face part, Ø3 pilot in the edge part. Reject if the edge
  board is under 15 mm or the screw would leave the material.
- dowels: Ø8x30, half in each part, minus room so that no bore breaks through the face part.
- miter45: both edge lengths meet at 45 degrees at a box corner. Parts are extended/trimmed to the outer corner;
  reported in `miters`; glued with Ø6 dowels or splines only where they stay inside material. Only true L corners
  of two perpendicular boards with equal thickness; otherwise skipped with a reason.
  - `spec.parts` keeps the butt-jointed outlines. The mitred blank is only in `miters`, one entry per panel per corner.
  - `longFace` is the outside face and keeps full size. The cut runs in from `edge` at 45 degrees, so the other face
    ends one thickness shorter at that edge.
  - Extra fields: `extend_mm` is how far this edge moves out from `outline` (the thickness for the edge part, 0 for the
    face part). `finished:{u:[min,max], v:[min,max], width, height}` is the long face after ALL mitres of that part, in
    `outline` coordinates; cut the blank to this size. It repeats on each entry of the part. `edge` is the finished
    long edge, so it can lie outside `outline`. The joint `length` is the finished length too.
  - Both boards must be rectangles and the two finished edges must have equal length.
  - `miter-dowel` bores have `face:"edge"`, enter on the 45 degree cut and run square to it (axis has a w component).
    Their (u,v) can lie outside `outline`; check them against the mitred blank. They need a 45 degree jig or a tilting head.
  - `fittings:0` with status "ok" is a glue-only mitre (warning `MITER_GLUE_ONLY`): no Ø6 dowel stays inside the
    material below about 19 mm, or the joint is too short.
- Never bore through a thin tip, an acute corner, outside the outline, into another bore, or closer to an edge
  than max(edgeMargin, 1.5 x diameter). Exception: a Ø8 dowel axis may be 9 mm from an edge (centre line of an
  18 mm board, 5 mm of wood left). Paired bores must be coaxial in world coordinates.
