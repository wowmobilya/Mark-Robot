"""Joinery export: drilling files, STEP solids and the browser exporter are checked against each other.

Needs ezdxf; the STEP checks need cadquery-ocp and the comparison with the browser needs node.
"""
import base64
import copy
import csv
import functools
import io
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine import export

try:
    import ezdxf
    from ezdxf import recover
except ImportError:
    ezdxf = None
try:
    import OCP
except ImportError:
    OCP = None
NODE = shutil.which("node")

# Runs the shipped browser scripts, and the real joinery engine for specs that ask for a system.
HARNESS = r"""
const fs=require('fs'),vm=require('vm'),path=require('path'),root=process.argv[1];
const context=vm.createContext({console,TextEncoder,Blob,URL,structuredClone});
context.self=context.globalThis=context;
for(const f of ['cnc.js','furniture.js','joinery-engine.js','joinery-export.js','step-browser.js','offline/tools.js','offline/export-archive.js'])
  vm.runInContext(fs.readFileSync(path.join(root,'web',f),'utf8'),context,{filename:f});
(async()=>{
  const out=[];
  for(const job of JSON.parse(fs.readFileSync(0,'utf8'))){
    let spec=job.spec;
    if(job.family){
      const parts=vm.runInContext('makeCaseParts',context)(job.family,...job.size,job.thickness||18);
      spec=JSON.parse(JSON.stringify({name:job.family,parts,material:'MDF',assembly:[],hardware:[],parameters:{joint:job.system}}));
    }
    if(job.system)spec.joinery=JSON.parse(JSON.stringify(context.MarkJoineryEngine.plan(spec)));
    try{
      const blob=context.DesignerOfflineExport(spec);
      out.push({spec,zip:Buffer.from(await blob.arrayBuffer()).toString('base64')});
    }catch(error){out.push({spec,error:error.message});}
  }
  process.stdout.write(JSON.stringify(out));
})();
"""


def browser(jobs):
    result = subprocess.run([NODE, "-e", HARNESS, str(ROOT)], input=json.dumps(jobs), capture_output=True, text=True, encoding="utf-8")
    if result.returncode:
        raise AssertionError(result.stderr)
    rows = json.loads(result.stdout)
    for row in rows:
        if "zip" in row:
            row["files"] = unzip(base64.b64decode(row["zip"]))
    return rows


def unzip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        return {n: z.read(n) for n in z.namelist()}


def bundle(spec):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)/"out.zip"
        export.export_bundle(copy.deepcopy(spec), path)
        return unzip(path.read_bytes())


def rows_of(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"), newline="")))


# An L with every side different: no mirror image of it can be turned into the original.
L = [[-15, 40], [385, 40], [385, 160], [125, 160], [125, 340], [-15, 340]]


def bore(id, part, face, u, v, w, axis, diameter, depth, through=False):
    return {"id": id, "joint": "J1", "part": part, "face": face, "u": u, "v": v, "w": w, "axis": axis,
            "diameter": diameter, "depth": depth, "through": through, "hardware": "262.26.034", "role": "cam"}


def asymmetric():
    parts, bores = [], []
    for i, plane in enumerate(("xy", "xz", "yz")):
        outline = L[::-1] if plane == "xz" else L
        parts.append({"id": plane, "plane": plane, "origin": [500*i, 70, 30], "outline": outline, "thickness": 18})
        for n, (face, u, v, d, z) in enumerate((("top", 25, 75, 15, 13.5), ("top", 340.125, 100, 8, 11), ("top", 60, 300, 5, 18),
                                               ("bottom", 90, 55, 15, 13.5), ("bottom", 300, 130, 10, 6), ("bottom", 20, 250, 5, 9))):
            bores.append(bore(f"{plane}-{n}", plane, face, u, v, 18 if face == "top" else 0, [0, 0, -1 if face == "top" else 1], d, z, z == 18))
        bores.append(bore(f"{plane}-e1", plane, "edge", 385, 70, 7, [-1, 0, 0], 7, 25))
        bores.append(bore(f"{plane}-e2", plane, "edge", 200, 160, 11, [0, -1, 0], 6, 20))
    return {"name": "Asymmetric", "parts": parts, "material": "MDF", "assembly": [], "hardware": [], "joinery": {
        "schema": 1, "system": "minifix", "bores": bores, "miters": [], "warnings": [],
        "joints": [{"id": "J1", "type": "butt", "facePart": "xy", "edgePart": "xz", "length": 10, "fittings": 1, "status": "ok", "reason": None}],
        "hardware": [{"sku": "262.26.034", "label": "=cam", "quantity": 3, "source": "s"}],
        "weight": {"total_kg": 3, "density_kg_m3": 750, "density_source": "x", "parts": [{"part": p, "area_m2": .1, "volume_m3": .001, "kg": 1} for p in ("xy", "xz", "yz")]}}}


def solids(step):
    from OCP.STEPControl import STEPControl_Reader
    from OCP.TopAbs import TopAbs_SOLID
    from OCP.TopExp import TopExp_Explorer
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)/"model.step"
        path.write_bytes(step)
        reader = STEPControl_Reader()
        reader.ReadFile(str(path))
        reader.TransferRoots()
        found, out = TopExp_Explorer(reader.OneShape(), TopAbs_SOLID), []
        while found.More():
            out.append(found.Current())
            found.Next()
    return out


def volume(shape):
    from OCP.BRepGProp import BRepGProp
    from OCP.GProp import GProp_GProps
    props = GProp_GProps()
    (getattr(BRepGProp, "VolumeProperties_s", None) or BRepGProp.VolumeProperties)(shape, props)
    return props.Mass()


def surfaces(shape):
    """World cylinders (centre of the axis inside the solid, direction, diameter) and planar vertices."""
    from OCP.BRepAdaptor import BRepAdaptor_Surface
    from OCP.GeomAbs import GeomAbs_Cylinder
    from OCP.TopAbs import TopAbs_FACE
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopoDS import TopoDS
    as_face = getattr(TopoDS, "Face_s", None) or TopoDS.Face
    faces, out = TopExp_Explorer(shape, TopAbs_FACE), {}
    while faces.More():
        s = BRepAdaptor_Surface(as_face(faces.Current()))
        faces.Next()
        if s.GetType() != GeomAbs_Cylinder:
            continue
        c = s.Cylinder()
        p, d = c.Axis().Location(), c.Axis().Direction()
        ends = []
        for v in (s.FirstVParameter(), s.LastVParameter()):
            ends.append((p.X()+v*d.X(), p.Y()+v*d.Y(), p.Z()+v*d.Z()))
        out[(round(p.X(), 4), round(p.Y(), 4), round(p.Z(), 4), round(c.Radius(), 4))] = (ends, 2*c.Radius())
    return list(out.values())


@functools.lru_cache
def cam_overlap(r, cam=7.5, n=20000):
    """A bolt passage ends at the centre of its 15 mm cam: half chord of the cam times chord of the passage."""
    return sum(math.sqrt(cam*cam-y*y)*2*math.sqrt(r*r-y*y) for y in ((2*(i+.5)/n-1)*r for i in range(n)))*2*r/n


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def seen_from(points, up):
    """What a person sees looking down on `up`: a right-handed picture, built only from world coordinates."""
    right = next(axis for axis in ((1, 0, 0), (0, 1, 0), (0, 0, 1)) if not any(a*b for a, b in zip(axis, up)))
    forward = cross(up, right)
    return [(sum(a*b for a, b in zip(p, right)), sum(a*b for a, b in zip(p, forward)), d) for p, d in points]


def same_by_turning(a, b):
    """True when a can be laid on b by turning and sliding on the table, without flipping it over."""
    def settle(rows):
        x0, y0 = min(r[0] for r in rows), min(r[1] for r in rows)
        return sorted((round(x-x0, 3), round(y-y0, 3), round(d, 3)) for x, y, d in rows)
    target = settle(b)
    for _ in range(4):
        if all(math.dist(p, q) < 0.005 for p, q in zip(settle(a), target)) and len(a) == len(b):
            return True
        a = [(-y, x, d) for x, y, d in a]
    return False


def read_dxf(data):
    doc, audit = recover.read(io.BytesIO(data))
    assert not audit.errors, [e.message for e in audit.errors]
    assert not audit.fixes, [e.message for e in audit.fixes]
    strict = ezdxf.read(io.StringIO(data.decode("ascii"), newline=None))
    assert not strict.audit().errors
    return doc


@unittest.skipUnless(ezdxf, "ezdxf is not installed")
class DrillingFiles(unittest.TestCase):
    def test_layers_units_handles_and_positions(self):
        spec = asymmetric()
        files = bundle(spec)
        self.assertEqual(sorted(n for n in files if n.endswith(".dxf") and n.startswith("drilling")), [
            "drilling/0001-A-top-up.dxf", "drilling/0001-B-bottom-up-mirrored.dxf", "drilling/0002-A-bottom-up.dxf",
            "drilling/0002-B-top-up-mirrored.dxf", "drilling/0003-A-top-up.dxf", "drilling/0003-B-bottom-up-mirrored.dxf"])
        doc = read_dxf(files["drilling/0001-A-top-up.dxf"])
        self.assertEqual((doc.dxfversion, doc.header["$INSUNITS"]), ("AC1015", 4))
        self.assertEqual({e.dxf.layer for e in doc.modelspace()}, {"CUT", "INFO", "DRILL_TOP_D15_Z13_5", "DRILL_TOP_D8_Z11", "DRILL_TOP_D5_Z18_THRU"})
        self.assertIn("TOP FACE UP", doc.modelspace().query("TEXT").first.dxf.text)
        self.assertEqual(sorted((c.dxf.center.x, c.dxf.center.y, c.dxf.radius) for c in doc.modelspace().query("CIRCLE")), [(25, 75, 7.5), (60, 300, 2.5), (340.125, 100, 4)])
        mirrored = read_dxf(files["drilling/0001-B-bottom-up-mirrored.dxf"])
        self.assertEqual(sorted((c.dxf.center.x, c.dxf.center.y) for c in mirrored.modelspace().query("CIRCLE")), [(70, 130), (280, 55), (350, 250)])
        for name, data in files.items():
            if name.startswith("drilling") and name.endswith(".dxf"):
                tags = data.decode("ascii").split("\r\n")
                pairs = list(zip(tags[::2], tags[1::2]))
                handles = [v for c, v in pairs if c in ("5", "105") and v != "FFFFF"]
                self.assertEqual(len(handles), len(set(handles)))
                owners = {v for c, v in pairs if c == "330"} - {"0"}
                self.assertLessEqual(owners, set(handles))
        for i in (1, 2, 3):
            recover.read(io.BytesIO(files[f"outlines/{i:04}.dxf"]))

    def test_tables_guide_and_escaping(self):
        files = bundle(asymmetric())
        drill = rows_of(files["drilling.csv"])
        self.assertEqual(len(drill), 24)
        self.assertEqual(drill[8]["part"], "xz")
        edge = {r["bore"]: r for r in rows_of(files["drilling/edge-bores.csv"])}
        self.assertEqual({k: edge["xy-e1"][k] for k in ("edge_side_seen_in_setup_a", "along_edge_mm", "from_setup_a_face_mm", "from_opposite_face_mm")},
                         {"edge_side_seen_in_setup_a": "right", "along_edge_mm": "30", "from_setup_a_face_mm": "11", "from_opposite_face_mm": "7"})
        self.assertEqual(edge["xz-e1"]["from_setup_a_face_mm"], "7")
        self.assertEqual((edge["xy-e2"]["edge_side_seen_in_setup_a"], edge["xy-e2"]["along_edge_mm"]), ("top", "75"))
        self.assertEqual(rows_of(files["joinery-hardware.csv"])[0]["hardware"], "'=cam")
        guide = files["assembly-guide.html"].decode()
        self.assertNotIn("بانتظار الاعتماد", guide)
        self.assertEqual(guide.count("جرّب على قطعة تالفة"), 1)
        plan = json.loads(files["assembly-plan.json"])
        self.assertEqual((plan["drilling"]["status"], len(plan["drilling"]["computed_locations"]), plan["drilling"]["approved_locations"]), ("computed_from_geometry", 24, []))

    def test_no_joinery_keeps_the_former_bundle(self):
        spec = asymmetric()
        plain = {k: v for k, v in spec.items() if k != "joinery"}
        files = bundle(plain)
        self.assertEqual(set(files), {"model.step", "catalog.html", "assembly-plan.json", "assembly-guide.html", "hardware-bom.csv", "design.json",
                                      "cut-list.csv", "outlines/0001.dxf", "outlines/0002.dxf", "outlines/0003.dxf"})
        self.assertEqual(json.loads(files["assembly-plan.json"])["drilling"], {"status": "unresolved", "approved_locations": []})
        self.assertIn("بانتظار الاعتماد", files["assembly-guide.html"].decode())
        spec["joinery"].update(bores=[], system="unspecified")
        self.assertEqual(set(bundle(spec)), set(files))


BAD = {
    "nan position": lambda j, b: b.update(u=float("nan")),
    "infinite depth": lambda j, b: b.update(depth=float("inf")),
    "text number": lambda j, b: b.update(v="75"),
    "boolean number": lambda j, b: b.update(diameter=True),
    "unknown part": lambda j, b: b.update(part="ghost"),
    "outside": lambda j, b: b.update(u=900),
    "in the notch": lambda j, b: b.update(u=250, v=250),
    "over the edge": lambda j, b: b.update(u=-10),
    "too deep": lambda j, b: b.update(depth=18.5),
    "blind but through": lambda j, b: b.update(depth=18),
    "wrong direction": lambda j, b: b.update(axis=[0, 0, 1]),
    "wrong face height": lambda j, b: b.update(w=0),
    "short axis": lambda j, b: b.update(axis=[0, 0]),
    "duplicate id": lambda j, b: b.update(id="xy-1"),
    "skipped joint": lambda j, b: j["joints"][0].update(status="skipped"),
    "unknown joint": lambda j, b: b.update(joint="J9"),
    "wrong schema": lambda j, b: j.update(schema=2),
    "unknown system": lambda j, b: j.update(system="glue"),
    "not a plan": lambda j, b: j.update(bores={}),
    "too many": lambda j, b: j.update(bores=[b]*20001),
    "edge breaks out into the notch": lambda j, b: j["bores"][7].update(depth=130),
    "edge off the edge": lambda j, b: j["bores"][6].update(u=380),
    "edge near a face": lambda j, b: j["bores"][6].update(w=2),
    "edge through a corner": lambda j, b: j["bores"][6].update(v=42),
    "miter off the part": lambda j, b: j.update(miters=[{"joint": "J1", "part": "xy", "edge": [[0, 0], [9, 0]], "angle": 45, "longFace": "top"}]),
    "negative quantity": lambda j, b: j["hardware"][0].update(quantity=-1),
    "weight sum": lambda j, b: j["weight"].update(total_kg=9),
}


class Validation(unittest.TestCase):
    def specs(self):
        for name, change in BAD.items():
            spec = asymmetric()
            change(spec["joinery"], spec["joinery"]["bores"][0])
            yield name, spec

    def test_bad_data_is_rejected_with_a_reason(self):
        export.validate(asymmetric())
        for name, spec in self.specs():
            with self.subTest(name), self.assertRaisesRegex(ValueError, "Invalid joinery: .+"):
                export.validate(spec)

    @unittest.skipUnless(NODE, "node is not installed")
    def test_browser_rejects_the_same_data(self):
        cases = [(n, s) for n, s in self.specs() if n not in ("nan position", "infinite depth")]  # JSON cannot carry these
        for (name, _), row in zip(cases, browser([{"spec": s} for _, s in cases])):
            with self.subTest(name):
                self.assertIn("بيانات الوصل غير صالحة", row.get("error", "accepted"))


FAMILIES = {"cabinet": [850, 400, 1100], "nightstand": [500, 400, 520], "dresser": [900, 450, 800], "wardrobe": [1200, 600, 2100],
            "tv_console": [2000, 350, 550], "bed": [1640, 2040, 900], "sofa_frame": [2000, 800, 780], "armchair_frame": [720, 760, 830]}


@functools.lru_cache(maxsize=1)
def engine_rows():
    jobs = [{"family": f, "size": s, "system": system} for f, s in FAMILIES.items() for system in ("minifix", "insert_m6", "screws", "dowels", "miter45")]
    jobs += [{"family": f, "size": FAMILIES[f], "system": system, "thickness": 30} for f in ("cabinet", "bed") for system in ("minifix", "insert_m6", "miter45")]
    rows = browser(jobs+[{"spec": asymmetric()}])
    for row in rows:
        if "files" not in row:
            raise AssertionError(row["error"])
        row["python"] = bundle(row["spec"])
        row["name"] = row["spec"]["name"]+" "+row["spec"]["joinery"]["system"]
    return rows


@unittest.skipUnless(NODE and ezdxf, "node and ezdxf are required")
class RealEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = engine_rows()

    def test_browser_and_workshop_write_identical_files(self):
        compared = 0
        for row in self.rows:
            ours = {n for n in row["python"] if n.startswith("drilling") or n in ("miter-cuts.csv", "joinery-hardware.csv", "weight.csv")}
            theirs = {n for n in row["files"] if n.startswith("drilling") or n in ("miter-cuts.csv", "joinery-hardware.csv", "weight.csv")}
            self.assertEqual(ours, theirs, row["name"])
            for name in ours:
                self.assertEqual(row["python"][name], row["files"][name], row["name"]+" "+name)
                compared += 1
            self.assertEqual(json.loads(row["python"]["assembly-plan.json"])["drilling"], json.loads(row["files"]["assembly-plan.json"])["drilling"])
            self.assertEqual([(r["width_mm"], r["length_mm"]) and tuple(round(float(r[k]), 3) for k in ("width_mm", "length_mm")) for r in rows_of(row["python"]["cut-list.csv"])],
                             [tuple(round(float(r[k]), 3) for k in ("width_mm", "length_mm")) for r in rows_of(row["files"]["cut-list.csv"])])
        self.assertGreater(compared, 200)

    def test_every_engine_bore_is_in_exactly_one_file(self):
        total = 0
        for row in self.rows:
            bores = row["spec"]["joinery"]["bores"]
            total += len(bores)
            circles = 0
            for name, data in row["python"].items():
                if name.startswith("drilling/") and name.endswith(".dxf"):
                    circles += len(read_dxf(data).modelspace().query("CIRCLE"))
            self.assertEqual(circles, sum(b["face"] != "edge" for b in bores), row["name"])
            edges = rows_of(row["python"]["drilling/edge-bores.csv"]) if "drilling/edge-bores.csv" in row["python"] else []
            self.assertEqual(len(edges), sum(b["face"] == "edge" for b in bores), row["name"])
        self.assertGreater(total, 1000)

    def test_offline_guide_says_its_step_is_plain(self):
        row = next(r for r in self.rows if r["spec"]["joinery"]["bores"])
        self.assertIn("بدون ثقوب", row["files"]["assembly-guide.html"].decode())
        self.assertNotIn(b"CYLINDRICAL_SURFACE", row["files"]["model.step"])
        if OCP:
            self.assertNotIn("بدون ثقوب", row["python"]["assembly-guide.html"].decode())


@unittest.skipUnless(OCP and NODE and ezdxf, "cadquery-ocp, ezdxf and node are required")
class Solids(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = engine_rows()

    def test_volumes_match_the_analytic_volume(self):
        from OCP.BRepCheck import BRepCheck_Analyzer
        for row in self.rows:
            plan = row["spec"]["joinery"]
            if not plan["bores"] and not plan["miters"]:
                continue
            found = solids(row["python"]["model.step"])
            self.assertEqual(len(found), len(row["spec"]["parts"]), row["name"])
            checked = export.check_joinery(row["spec"], export.validate(row["spec"]))
            for shape, part in zip(found, checked["parts"]):
                self.assertTrue(BRepCheck_Analyzer(shape).IsValid())
                p, t = part["poly"], part["t"]
                expected = t*sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1]))/2
                expected -= sum(t*t/2*m["e"]["len"] for m in part["miters"])
                # Two neighbouring bevels share a pyramid in their corner.
                edges = {m["k"] for m in part["miters"]}
                expected += t**3/3*sum((k+1)%4 in edges for k in edges)
                bores = [b for b in plan["bores"] if b["part"] == part["id"]]
                expected -= sum(math.pi*b["diameter"]**2/4*b["depth"] for b in bores)
                expected += sum(cam_overlap(b["diameter"]/2) for b in bores if b["role"] == "bolt-passage")
                self.assertAlmostEqual(volume(shape)/expected, 1, delta=1e-6, msg=row["name"]+" "+part["id"])

    def test_mitred_boards_meet_without_overlap(self):
        from OCP.BRepAlgoAPI import BRepAlgoAPI_Common, BRepAlgoAPI_Fuse
        checked = 0
        for row in self.rows:
            miters = row["spec"]["joinery"]["miters"]
            if not miters:
                continue
            shapes = {p["id"]: s for p, s in zip(row["spec"]["parts"], solids(row["python"]["model.step"]))}
            for joint in {m["joint"] for m in miters}:
                a, b = [shapes[m["part"]] for m in miters if m["joint"] == joint]
                self.assertLess(volume(BRepAlgoAPI_Common(a, b).Shape()), 1e-3, row["name"])
                fused = BRepAlgoAPI_Fuse(a, b).Shape()
                self.assertAlmostEqual(volume(fused), volume(a)+volume(b), delta=1)
                from OCP.BRepExtrema import BRepExtrema_DistShapeShape
                self.assertLess(BRepExtrema_DistShapeShape(a, b).Value(), 1e-6)
                checked += 1
        self.assertGreater(checked, 3)

    def test_each_setup_is_what_a_person_sees_on_that_face(self):
        """Compare the DXF with the drilled solid in world space. The flipped negative must never fit."""
        row = self.rows[-1]
        axes = {"xy": 2, "xz": 1, "yz": 0}
        seen = 0
        for index, (part, shape) in enumerate(zip(row["spec"]["parts"], solids(row["python"]["model.step"])), 1):
            normal, cylinders = axes[part["plane"]], surfaces(shape)
            for name, data in row["python"].items():
                if not name.startswith(f"drilling/{index:04}-"):
                    continue
                top = "-top-up" in name
                level = part["origin"][normal]+(18 if top else 0)
                up = [0, 0, 0]
                up[normal] = 1 if top else -1
                # A through bore opens on both faces but is drilled once, from its entry face.
                bored = [(ends, d) for ends, d in cylinders if abs(ends[0][normal]-ends[1][normal]) > 1 and (top or abs(ends[0][normal]-ends[1][normal]) < 17.9)]
                points = [(end, d) for ends, d in bored for end in ends if abs(end[normal]-level) < 1e-6]
                corners = [([o+c for o, c in zip(part["origin"], self.world(part["plane"], u, v, 18 if top else 0))], 0) for u, v in part["outline"]]
                space = read_dxf(data).modelspace()
                drawn = [(c.dxf.center.x, c.dxf.center.y, 2*c.dxf.radius) for c in space.query("CIRCLE")]
                self.assertEqual(len(drawn), 3)
                drawn += [(x, y, 0) for x, y in space.query("LWPOLYLINE").first.get_points("xy")]
                real = seen_from(points+corners, up)
                self.assertTrue(same_by_turning(drawn, real), name)
                self.assertFalse(same_by_turning([(-x, y, d) for x, y, d in drawn], real), name)
                seen += 1
        self.assertEqual(seen, 6)

    def test_edge_table_leads_to_the_real_bore(self):
        """Follow the table by hand on the upright cabinet side and land on the STEP cylinder."""
        row = next(r for r in self.rows if r["name"] == "cabinet minifix")
        shapes = dict(zip((p["id"] for p in row["spec"]["parts"]), solids(row["python"]["model.step"])))
        parts = {p["id"]: p for p in row["spec"]["parts"]}
        hits = 0
        for r in rows_of(row["python"]["drilling/edge-bores.csv"]):
            part = parts[r["part"]]
            width, height = (max(p[k] for p in part["outline"]) for k in (0, 1))
            along, up = float(r["along_edge_mm"]), float(r["from_setup_a_face_mm"])
            x, y = {"left": (0, along), "right": (width, along), "bottom": (along, 0), "top": (along, height)}[r["edge_side_seen_in_setup_a"]]
            w = part["thickness"]-up if r["setup_a_face"] == "top" else up
            place = [o+c for o, c in zip(part["origin"], self.world(part["plane"], x, y, w))]
            ends = [e for es, d in surfaces(shapes[r["part"]]) if abs(d-float(r["diameter_mm"])) < 1e-6 for e in es]
            self.assertLess(min(math.dist(place, e) for e in ends), 1e-3)
            hits += 1
        self.assertGreater(hits, 8)

    @staticmethod
    def world(plane, u, v, w):
        return {"xy": (u, v, w), "xz": (u, w, v), "yz": (w, u, v)}[plane]


if __name__ == "__main__":
    unittest.main()
