# Furniture CAD projects and exchange formats

Mark draws nominal two-dimensional furniture parts in millimetres. X increases to the right and Y upwards. The part origin is the lower-left corner of its bounding box. The canvas supports moving parts, dragging the upper-right size handle, panning, fitting, zooming, undo and redo. The dimensions panel provides equivalent exact numeric editing. The arrow keys move the selected part by 1 mm, Shift increases the step to 10 mm, and arrows move the camera in pan mode. Touch movement is rounded to 0.1 mm. Entered dimensions retain their numeric precision.

## Editable project

**Save project** starts a browser download of a UTF-8 `.markcad.json` file. **Open project** restores its project name, geometry, coordinates, material labels and quantities. Save this file to resume working after leaving. New and Open ask before replacing unsaved edits. A temporary connection loss preserves the open drawing while the authorized identity remains the same. Identity changes and disposal release the canvas, selection, undo history and pending file or recipe work. The workspace does not use web storage, a drawing server or a global project cache.

Every version 1 project has `format: "mark-furniture-cad"`, `version: 1`, `units: "mm"`, a `name`, and an array of `parts`. Each part has an opaque unique string ID, name, free-text material, integer quantity from 1 to 9,999, origin and one geometry type.

| Type | Millimetre geometry |
| --- | --- |
| Panel | Width and height |
| Rounded panel | Width, height and circular fillet radius up to half the smaller dimension |
| Circle | Diameter |
| Closed outline | Straight edges between vertex offsets relative to the part origin |

Geometry is validated at project open, edit and export. A closed outline must be simple, have nonzero area and contain at least three vertices. The project supports 256 distinct parts, 128 vertices per outline, 8,192 outline vertices in total and files up to 2,000,000 bytes. Dimensions run from 0.000001 to 1,000,000 mm, with coordinates and extents bounded to ±1,000,000 mm.

## DXF exchange

Export emits text DXF in millimetres using AC1015 entities, CIRCLE for a circle and closed LWPOLYLINE for each other part. Circular rectangle fillets use the DXF bulge field and preserve the nominal radius. Each distinct part is exported once. Save the editable project to keep quantities, part and material names. DXF positions follow the drawing, including intentional overlaps.

Import accepts model-space CIRCLE and closed LWPOLYLINE on the XY plane, with straight edges or the counterclockwise axis-aligned quarter-circle fillet pattern emitted by Mark. Each accepted entity becomes a separate part with quantity one and an unassigned material. Independent nested contours also count as separate parts. Import reads only model geometry in ENTITIES. Blocks require exploded supported geometry. Imported millimetre, centimetre, metre, inch and foot drawings are converted using their declared units. Missing or zero INSUNITS requires an explicit selection. Any other unit code or unsupported entity prevents the entire import. The existing drawing stays available. Supported imports append at their original coordinates.

Open contours, free-form arcs, splines, insertions, meshes, widths, elevated or non-XY geometry and binary drawings require another CAD editor to prepare a supported file. The exported geometry describes the design outline. Tool compensation, cut order, holes, nesting, sheet stock, kerf and CNC machine instructions are outside this format.

## Material quantities and model recipes

Net area equals the analytical nominal area of each part times its quantity. The takeoff groups free-text material labels. It measures part area, excluding stock, waste and edge banding. A rectangle with four circular fillets has area `width × height − (4 − π) × radius²`. Circles use `π × radius²`. Closed straight outlines use the shoelace formula.

An authorized recipe adapter can supply model and area-unit material choices. The user explicitly maps each drawing material to a catalog material and selects the model. For an unsaved drawing, **Save project and open recipe** starts a download of the full editable project before opening the review. A saved drawing opens the review directly. The review draft groups repeated catalog choices and rounds their total area up to a whole square millimetre before converting to a decimal square-metre string with at most six decimal places. The manufacturer's recipe editor owns validation and acceptance.

## Official format references

- [Autodesk HEADER section and INSUNITS values](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DXF/files/GUID-A85E8E67-27CD-4C59-BE61-4DC9FADBE74A.htm)
- [Autodesk LWPOLYLINE group codes, closed flag and bulge](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-748FC305-F3F2-4F74-825A-61F04D757A50.htm)
- [Autodesk CIRCLE group codes](https://help.autodesk.com/cloudhelp/2021/ENU/AutoCAD-DXF/files/GUID-8663262B-222C-414D-B133-4A8506A27C18.htm)
