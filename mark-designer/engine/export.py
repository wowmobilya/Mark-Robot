"""Export a millimetre panel design to a portable CAD and catalog bundle."""
import argparse
import csv
from decimal import Decimal, ROUND_HALF_UP
import html
import io
import json
import math
import os
from pathlib import Path
import tempfile
import zipfile

PLANES = {"xy": (0, 1, 2), "xz": (0, 2, 1), "yz": (1, 2, 0)}


def number(x):
    if type(x) not in (int, float) or not math.isfinite(x) or abs(x) > 1e7:
        raise ValueError("Invalid millimetre coordinate")
    return float(x)


def vector(values, size):
    if not isinstance(values, list) or len(values) != size:
        raise ValueError(f"Expected {size} coordinates")
    return tuple(map(number, values))


def cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def intersects(a, b, c, d):
    if any(max(a[k], b[k]) < min(c[k], d[k]) or max(c[k], d[k]) < min(a[k], b[k]) for k in (0, 1)):
        return False
    return cross(a,b,c)*cross(a,b,d) <= 0 and cross(c,d,a)*cross(c,d,b) <= 0


def validate(spec):
    if not isinstance(spec.get("name"), str) or not spec["name"].strip():
        raise ValueError("Model name required")
    rows = spec.get("parts")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 256:
        raise ValueError("Expected 1 to 256 physical pieces")
    parts = []
    ids = set()
    for row in rows:
        name = row["id"]
        if not isinstance(name,str) or not name.strip() or name in ids:
            raise ValueError("Each physical piece requires a unique id")
        ids.add(name)
        if set(row) & {"holes","bores","cutouts","pockets","rotation"}:
            raise ValueError(f"{name}: unsupported machining or rotation")
        plane = row["plane"]
        if plane not in PLANES:
            raise ValueError(f"{name}: invalid plane")
        t = number(row["thickness"])
        origin = vector(row["origin"],3)
        p = [vector(v,2) for v in row["outline"]]
        if p and p[0] == p[-1]:
            p.pop()
        if not 3 <= len(p) <= 512 or len(set(p)) != len(p) or t <= 0:
            raise ValueError(f"{name}: invalid polygon or thickness")
        edges = list(zip(p, p[1:] + p[:1]))
        for i,(a,b) in enumerate(edges):
            c = p[(i+2)%len(p)]
            if cross(a,b,c)==0 and sum((a[k]-b[k])*(c[k]-b[k]) for k in (0,1))>0:
                raise ValueError(f"{name}: reversed edge")
            for j in range(i+2,len(edges)):
                if (i,j)!=(0,len(edges)-1) and intersects(a,b,*edges[j]):
                    raise ValueError(f"{name}: crossing outline")
        area = sum(a[0]*b[1]-b[0]*a[1] for a,b in edges)
        if abs(area)<1e-8:
            raise ValueError(f"{name}: zero area")
        if area<0:
            p.reverse()
        parts.append((name,p,t,plane,origin))
    if not isinstance(spec.get("assembly",[]),list) or any(not isinstance(s,str) for s in spec.get("assembly",[])):
        raise ValueError("Assembly instructions must be a list of strings")
    check_joinery(spec,parts)
    return parts


def mesh(part):
    _,p,t,plane,o = part
    axes = PLANES[plane]
    vertices = []
    for w in (0,t):
        for u,v in p:
            point=list(o)
            for axis,offset in zip(axes,(u,v,w)):
                point[axis]+=offset
            vertices.append(point)
    n=len(p)
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend([i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n))
    if plane=="xz":
        faces=[face[::-1] for face in faces]
    return vertices,faces


def step_text(value):
    return "'" + "".join(c.replace("'","''") if 32<=ord(c)<127 and c!="\\" else "\\X2\\"+c.encode("utf-16-be").hex().upper()+"\\X0\\" for c in value) + "'"


def step(parts, title):
    rows=[]
    def add(body):
        rows.append(f"#{len(rows)+1}={body};")
        return f"#{len(rows)}"
    app=add("APPLICATION_CONTEXT('configuration controlled 3d designs of mechanical parts and assemblies')")
    add(f"APPLICATION_PROTOCOL_DEFINITION('international standard','config_control_design',1994,{app})")
    context=add(f"MECHANICAL_CONTEXT('',{app},'mechanical')")
    product=add(f"PRODUCT('model',{step_text(title)},'',({context}))")
    version=add(f"PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('1','',{product},.NOT_KNOWN.)")
    design=add(f"DESIGN_CONTEXT('',{app},'design')")
    definition=add(f"PRODUCT_DEFINITION('design','',{version},{design})")
    shape=add(f"PRODUCT_DEFINITION_SHAPE('','',{definition})")
    mm=add("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))")
    rad=add("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))")
    sr=add("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())")
    tol=add(f"UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),{mm},'distance_accuracy_value','')")
    space=add(f"(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(({tol})) GLOBAL_UNIT_ASSIGNED_CONTEXT(({mm},{rad},{sr})) REPRESENTATION_CONTEXT('','3D'))")
    bodies=[]
    for part in parts:
        vertices,faces=mesh(part)
        points=[add("CARTESIAN_POINT('',("+",".join(format(x,'.15E') for x in v)+"))") for v in vertices]
        refs=[]
        for face in faces:
            loop=add("POLY_LOOP('',("+",".join(points[i] for i in face)+"))")
            bound=add(f"FACE_OUTER_BOUND('',{loop},.T.)")
            refs.append(add(f"FACE('',({bound}))"))
        shell=add("CLOSED_SHELL('',("+",".join(refs)+"))")
        bodies.append(add(f"FACETED_BREP({step_text(part[0])},{shell})"))
    rep=add("FACETED_BREP_SHAPE_REPRESENTATION('',("+",".join(bodies)+f"),{space})")
    add(f"SHAPE_DEFINITION_REPRESENTATION({shape},{rep})")
    from datetime import datetime,timezone
    now=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
    return "\n".join(["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('Mark Designer'),'2;1');",f"FILE_NAME('model.step','{now}',('Mark Designer'),('WOW Furniture'),'Mark Designer','Mark Designer','');","FILE_SCHEMA(('CONFIG_CONTROL_DESIGN'));","ENDSEC;","DATA;",*rows,"ENDSEC;","END-ISO-10303-21;",""])


def dxf(outline):
    pairs=[(0,"SECTION"),(2,"HEADER"),(9,"$ACADVER"),(1,"AC1015"),(9,"$INSUNITS"),(70,4),(0,"ENDSEC"),(0,"SECTION"),(2,"ENTITIES"),(0,"LWPOLYLINE"),(5,"100"),(100,"AcDbEntity"),(8,"0"),(100,"AcDbPolyline"),(90,len(outline)),(70,1)]
    for x,y in outline:
        pairs.extend([(10,x),(20,y)])
    pairs.extend([(0,"ENDSEC"),(0,"EOF")])
    return "".join(f"{code}\n{value}\n" for code,value in pairs)


# ---- joinery ----------------------------------------------------------------------------------------------
# Workshop files for spec["joinery"] (docs/designer/joinery-contract.md). web/joinery-export.js builds the same
# files in the browser and tests/test_joinery_export.py compares both byte by byte: change them together.
#
# Setup A shows the outline exactly as drawn, setup B is the other face, mirrored about the vertical centre line.
# xy and yz frames are right-handed, so the drawing is seen from `top`; xz is left-handed and seen from `bottom`.
DRAWN_FACE = {"xy":"top", "yz":"top", "xz":"bottom"}
FACE_AR = {"xy":{"top":"الوجه الأعلى","bottom":"الوجه الأسفل"},"xz":{"top":"الوجه الخلفي","bottom":"الوجه الأمامي"},"yz":{"top":"الوجه الأيمن","bottom":"الوجه الأيسر"}}
SIDE_AR = {"left":"اليسار","right":"اليمين","bottom":"الأسفل","top":"الأعلى","slanted":"حافة مائلة"}
JOINERY_SYSTEMS = ("minifix","insert_m6","screws","dowels","miter45","unspecified")
JOINERY_LIMITS = {"joints":5000,"bores":20000,"miters":1000,"hardware":200,"warnings":20000}
ROLE_AR = {"cam":"كامة","bolt-passage":"ممر البرغي","bolt-pilot":"تثبيت البرغي","insert":"لبوس M6","dowel":"وتد","screw-clearance":"مرور البرغي","screw-pilot":"تثبيت البرغي","miter-dowel":"وتد زاوية 45"}
# Samet catalogue 2020, p. 116, "Mounting Steps" (workshop-skills.json, samfix-order).
CAM_STEPS = ["احفر الكامة وممر البرغي في لوح، وثقب التثبيت في اللوح الآخر.","ركّب اللبوس في ثقبه إن وُجد، ثم لف البرغي في مكانه.","ضع الكامة في ثقبها والسهم نحو البرغي.","أدخل رأس البرغي في الكامة حتى يلتصق اللوحان.","لف الكامة نحو علامة القفل. غطاؤها يُطلب منفصلاً."]
TOL = 0.02
HALF = math.sqrt(0.5)
JOINERY_NOTE = "مواضع الحفر محسوبة من أبعاد القطع، وملفاتها في مجلد drilling. جرّب على قطعة تالفة قبل تشغيل الكمية."
STEP_PLAIN_NOTE = "ملف model.step يعرض القطع بدون ثقوب وبدون قص 45 درجة. اعتمد ملفات drilling للحفر."


def bad(detail):
    raise ValueError("Invalid joinery: "+detail)


def esc(value):
    return html.escape("" if value is None else str(value), quote=True)


def fmt(n, places=4):
    # Same rounding as JavaScript toFixed: exact binary value, ties away from zero.
    s = format(Decimal(n).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP), "f")
    s = s.rstrip("0").rstrip(".") if "." in s else s
    return "0" if s == "-0" else s


def is_number(v):
    return type(v) in (int, float)


def joinery_csv(rows):
    def cell(v):
        # Numbers are produced here, never typed by a user, so a negative coordinate stays a number.
        if is_number(v):
            return fmt(v)
        s = "" if v is None else str(v)
        return '"'+("'" if s.lstrip().startswith(("=","+","-","@")) else "")+s.replace('"','""')+'"'
    return ("\ufeff"+"\r\n".join(",".join(map(cell,row)) for row in rows)+"\r\n").encode("utf-8")


def edges_of(poly):
    rows = []
    for a,b in zip(poly, poly[1:]+poly[:1]):
        length = math.hypot(b[0]-a[0], b[1]-a[1])
        d = ((b[0]-a[0])/length, (b[1]-a[1])/length)
        rows.append({"a":a,"b":b,"len":length,"d":d,"n":(-d[1],d[0])})
    return rows


def inside(poly, u, v):
    hit = False
    for a,b in zip(poly, poly[1:]+poly[:1]):
        if (a[1]>v) != (b[1]>v) and u < (b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0]:
            hit = not hit
    return hit


def edge_distance(e, u, v):
    s = max(0, min(e["len"], (u-e["a"][0])*e["d"][0]+(v-e["a"][1])*e["d"][1]))
    return math.hypot(u-e["a"][0]-s*e["d"][0], v-e["a"][1]-s*e["d"][1])


def edge_side(e):
    if abs(e["n"][0]) > 0.9999:
        return "left" if e["n"][0] > 0 else "right"
    if abs(e["n"][1]) > 0.9999:
        return "bottom" if e["n"][1] > 0 else "top"
    return "slanted"


def along_edge(e, u, v):
    # Measured from the left corner, or from the lower corner of a vertical edge, as seen in setup A.
    s = (u-e["a"][0])*e["d"][0]+(v-e["a"][1])*e["d"][1]
    return s if e["d"][0] > 1e-6 or (abs(e["d"][0]) <= 1e-6 and e["d"][1] > 0) else e["len"]-s


def segment_hits_box(p, q, l0, l1, r):
    # Clips p-q against the open box l0..l1 x -r..r (Liang-Barsky).
    lo,hi = 0,1
    for s,d,low,high in ((p[0],q[0]-p[0],l0,l1),(p[1],q[1]-p[1],-r,r)):
        if abs(d) < 1e-12:
            if s <= low or s >= high:
                return False
            continue
        t1,t2 = (low-s)/d,(high-s)/d
        lo,hi = max(lo,min(t1,t2)),min(hi,max(t1,t2))
    return hi-lo > 1e-9


def finish_outline(p):
    """A mitred board runs to the outer corner, so its cut size can exceed the designed outline by one thickness."""
    u0,v0,u1,v1 = p["box"]
    area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p["poly"],p["poly"][1:]+p["poly"][:1]))/2
    if abs(area-(u1-u0)*(v1-v0)) > TOL*max(u1-u0,v1-v0):
        bad(f"mitred part {p['index']} is not rectangular")
    box = [u0,v0,u1,v1]
    for what,_,(a,b) in p["cuts"]:
        k = 0 if abs(a[0]-b[0]) <= TOL else 1 if abs(a[1]-b[1]) <= TOL else None
        if k is None:
            bad(what+" is not an edge of its part")
        low = abs(a[k]-p["box"][k]) < abs(a[k]-p["box"][k+2])
        growth = p["box"][k]-a[k] if low else a[k]-p["box"][k+2]
        if abs(growth) > TOL and abs(growth-p["t"]) > TOL:
            bad(what+" is not an edge of its part")
        if abs(growth) > TOL:
            box[k if low else k+2] = a[k]
    u0,v0,u1,v1 = p["box"] = tuple(box)
    p["poly"] = [(u0,v0),(u1,v0),(u1,v1),(u0,v1)]
    p["edges"] = edges_of(p["poly"])


def joinery_text(v, what, required=False):
    if v is None or v == "":
        if required:
            bad(what+" is missing")
    elif not isinstance(v,str) or len(v) > 500:
        bad(what+" must be a short text")


def joinery_number(v, what, low, high):
    if not is_number(v) or not math.isfinite(v) or v < low or v > high:
        bad(f"{what} is not a number between {fmt(low)} and {fmt(high)}")
    return float(v)


def joinery_list(plan, key):
    rows = plan.get(key)
    rows = [] if rows is None else rows
    if not isinstance(rows,list) or len(rows) > JOINERY_LIMITS[key] or any(not isinstance(r,dict) for r in rows):
        bad(f"{key} must be a list of at most {JOINERY_LIMITS[key]}")
    return rows


def check_joinery(spec, parts):
    """Resolve and strictly check spec["joinery"] against the validated parts; None when there is none."""
    plan = spec.get("joinery")
    if plan is None:
        return None
    if not isinstance(plan,dict) or not is_number(plan.get("schema")) or plan["schema"] != 1:
        bad("schema 1 expected")
    if plan.get("system") not in JOINERY_SYSTEMS:
        bad("unknown system")
    rows = {}
    for i,(name,poly,t,plane,_) in enumerate(parts,1):
        us,vs = zip(*poly)
        rows[name] = {"id":name,"plane":plane,"index":i,"poly":poly,"edges":edges_of(poly),"box":(min(us),min(vs),max(us),max(vs)),
                      "t":t,"drawn":DRAWN_FACE[plane],"bores":[],"miters":[],"cuts":[]}
    def part_of(name, what):
        p = rows.get(name) if isinstance(name,str) else None
        if p is None:
            bad(what+" names an unknown part")
        return p
    joints = {}
    for j in joinery_list(plan,"joints"):
        joinery_text(j.get("id"),"joint id",True)
        if j["id"] in joints:
            bad("duplicate joint "+j["id"])
        if j.get("status") not in ("ok","skipped"):
            bad(f"joint {j['id']} status")
        joinery_text(j.get("reason"),f"joint {j['id']} reason")
        part_of(j.get("facePart"),"joint "+j["id"])
        part_of(j.get("edgePart"),"joint "+j["id"])
        joints[j["id"]] = j
    def accepted(name, what):
        j = joints.get(name) if isinstance(name,str) else None
        if j is None or j["status"] != "ok":
            bad(what+" needs an accepted joint")
    for i,m in enumerate(joinery_list(plan,"miters"),1):
        what = f"miter {i}"
        p = part_of(m.get("part"),what)
        accepted(m.get("joint"),what)
        if not is_number(m.get("angle")) or m["angle"] != 45:
            bad(what+" angle must be 45")
        if m.get("longFace") not in ("top","bottom"):
            bad(what+" long face")
        edge = m.get("edge")
        if not isinstance(edge,list) or len(edge) != 2:
            bad(what+" edge")
        if any(not isinstance(v,list) or len(v) != 2 for v in edge):
            bad(what+" needs two coordinates")
        p["cuts"].append((what,m,[[joinery_number(n,what,-1e7,1e7) for n in v] for v in edge]))
    for p in rows.values():
        if p["cuts"]:
            finish_outline(p)
    for p,(what,m,(a,b)) in [(p,cut) for p in rows.values() for cut in p["cuts"]]:
        near = lambda x,y: math.hypot(x[0]-y[0],x[1]-y[1]) <= TOL
        k = next((k for k,e in enumerate(p["edges"]) if (near(e["a"],a) and near(e["b"],b)) or (near(e["a"],b) and near(e["b"],a))),None)
        if k is None:
            bad(what+" is not an edge of its part")
        if any(o["k"] == k for o in p["miters"]):
            bad(what+" repeats an edge")
        p["miters"].append({"k":k,"e":p["edges"][k],"joint":m["joint"],"longFace":m["longFace"]})
    seen = set()
    for b in joinery_list(plan,"bores"):
        joinery_text(b.get("id"),"bore id",True)
        if b["id"] in seen:
            bad("duplicate bore "+b["id"])
        seen.add(b["id"])
        what = "bore "+b["id"]
        p = part_of(b.get("part"),what)
        accepted(b.get("joint"),what)
        joinery_text(b.get("hardware"),what+" hardware")
        joinery_text(b.get("role"),what+" role")
        t = p["t"]
        u,v = [joinery_number(b.get(k),f"{what} {k}",-1e7,1e7) for k in "uv"]
        w = joinery_number(b.get("w"),what+" w",-TOL,t+TOL)
        diameter = joinery_number(b.get("diameter"),what+" diameter",0.5,100)
        r,depth = diameter/2,joinery_number(b.get("depth"),what+" depth",0.1,5000)
        if not isinstance(b.get("axis"),list) or len(b["axis"]) != 3:
            bad(what+" axis")
        axis = [joinery_number(n,what+" axis",-1.001,1.001) for n in b["axis"]]
        if type(b.get("through")) is not bool:
            bad(what+" through must be true or false")
        row = {"id":b["id"],"joint":b["joint"],"face":b.get("face"),"hardware":b.get("hardware"),"role":b.get("role"),
               "u":u,"v":v,"w":w,"axis":axis,"diameter":diameter,"depth":depth,"through":b["through"],"edge":None,"miter":None}
        if row["face"] in ("top","bottom"):
            top = row["face"] == "top"
            if abs(w-(t if top else 0)) > TOL or axis[2]*(-1 if top else 1) < 0.9999:
                bad(what+" does not enter its face squarely")
            if abs(depth-t) > TOL if b["through"] else depth > t-0.5:
                bad(what+" depth does not fit the board")
            if not inside(p["poly"],u,v) or any(edge_distance(e,u,v) < r-TOL for e in p["edges"]):
                bad(what+" leaves the outline")
        elif row["face"] == "edge":
            if b["through"]:
                bad(what+" cannot pass through from an edge")
            for k,e in enumerate(p["edges"]):
                m = next((o for o in p["miters"] if o["k"] == k),None)
                up = 0 if m is None else 1 if m["longFace"] == "top" else -1
                q = 1 if m is None else HALF
                inset = 0 if m is None else t-w if up > 0 else w
                s = (u-e["a"][0])*e["d"][0]+(v-e["a"][1])*e["d"][1]
                if s < 0 or s > e["len"] or abs((u-e["a"][0])*e["n"][0]+(v-e["a"][1])*e["n"][1]-inset) > TOL:
                    continue
                if q*(axis[0]*e["n"][0]+axis[1]*e["n"][1]+axis[2]*up) < 0.9999:
                    continue
                row["edge"],row["miter"] = k,m
                break
            if row["edge"] is None:
                bad(what+" does not enter an edge squarely")
            flat = math.hypot(axis[0],axis[1])
            d,end = (axis[0]/flat,axis[1]/flat),r*abs(axis[2])
            reach = [((x-u)*d[0]+(y-v)*d[1],(y-v)*d[0]-(x-u)*d[1]) for x,y in p["poly"]]
            l0,l1 = TOL-end,depth*flat+end-TOL
            if any(segment_hits_box(x,y,l0,l1,r-TOL) for x,y in zip(reach,reach[1:]+reach[:1])):
                bad(what+" leaves the outline")
            if not inside(p["poly"],u+d[0]*(l0+l1)/2,v+d[1]*(l0+l1)/2):
                bad(what+" leaves the outline")
            reach_w,w1 = r*flat,w+depth*axis[2]
            if min(w,w1)-reach_w < -TOL or max(w,w1)+reach_w > t+TOL:
                bad(what+" leaves the board thickness")
        else:
            bad(what+" face")
        # The bevel removes a wedge that the plain outline test cannot see.
        for m in p["miters"]:
            e = m["e"]
            s = (u-e["a"][0])*e["d"][0]+(v-e["a"][1])*e["d"][1]
            if s < -r or s > e["len"]+r:
                continue
            up = 1 if m["longFace"] == "top" else -1
            n = (e["n"][0]*HALF,e["n"][1]*HALF,up*HALF)
            first = (u-e["a"][0])*n[0]+(v-e["a"][1])*n[1]+(w-(t if up > 0 else 0))*n[2]
            tilt = sum(x*y for x,y in zip(n,axis))
            if min(first,first+depth*tilt)-r*math.sqrt(max(0,1-tilt*tilt)) < -TOL:
                bad(what+" breaks through the 45 degree cut")
        p["bores"].append(row)
    for i,h in enumerate(joinery_list(plan,"hardware"),1):
        what = f"hardware {i}"
        joinery_text(h.get("sku"),what+" sku")
        joinery_text(h.get("label"),what+" label",True)
        joinery_text(h.get("source"),what+" source")
        joinery_number(h.get("quantity"),what+" quantity",0,1e6)
    for m in joinery_list(plan,"warnings"):
        joinery_text(m.get("code"),"warning code")
        joinery_text(m.get("text_ar"),"warning text")
        joinery_text(m.get("text_en"),"warning text")
    weight = plan.get("weight")
    if weight is not None:
        if not isinstance(weight,dict) or not isinstance(weight.get("parts"),list) or len(weight["parts"]) > 256:
            bad("weight")
        joinery_number(weight.get("total_kg"),"total weight",0,1e6)
        joinery_number(weight.get("density_kg_m3"),"density",1,30000)
        joinery_text(weight.get("density_source"),"density source")
        total = 0
        for row in weight["parts"]:
            if not isinstance(row,dict):
                bad("weight")
            part_of(row.get("part"),"weight")
            joinery_number(row.get("area_m2"),"weight area",0,1e6)
            joinery_number(row.get("volume_m3"),"weight volume",0,1e6)
            total += joinery_number(row.get("kg"),"part weight",0,1e6)
            if row.get("density_kg_m3") is not None:
                joinery_number(row["density_kg_m3"],"density",1,30000)
        if abs(total-weight["total_kg"]) > 0.01*max(1,len(weight["parts"])):
            bad("total weight differs from its parts")
    machined = [p for p in rows.values() if p["bores"] or p["miters"]]
    return {"plan":plan,"parts":list(rows.values()),"machined":machined,"bored":any(p["bores"] for p in machined)}


def setups(p):
    u0,_,u1,_ = p["box"]
    rows = []
    for name,face in (("A",p["drawn"]),("B","bottom" if p["drawn"] == "top" else "top")):
        flip = name == "B"
        at = (lambda u,v: (u0+u1-u,v)) if flip else (lambda u,v: (u,v))
        holes = []
        for b in p["bores"]:
            if b["face"] == face:
                x,y = at(b["u"],b["v"])
                holes.append({**b,"x":x,"y":y})
        if flip and not holes:
            continue
        file = f"drilling/{p['index']:04}-{name}-{face}-up{'-mirrored' if flip else ''}.dxf"
        rows.append({"name":name,"face":face,"file":file,"at":at,"holes":holes,"outline":[at(*v) for v in p["poly"]]})
    return rows


def layer_name(hole):
    size = lambda n: fmt(n,3).replace(".","_")
    return f"DRILL_{hole['face'].upper()}_D{size(hole['diameter'])}_Z{size(hole['depth'])}{'_THRU' if hole['through'] else ''}"


def drilling_dxf(p, setup):
    """AutoCAD 2000 drawing with every symbol table and unique handles."""
    counter = 0
    out = []
    x0,y0,x1,y1 = p["box"]
    def h():
        nonlocal counter
        counter += 1
        return format(counter,"X")
    def put(*tags):
        for code,value in zip(tags[::2],tags[1::2]):
            out.extend((str(code),fmt(value) if is_number(value) else value))
    outline = "CUT" if setup["name"] == "A" else "OUTLINE_REF"
    layers = [("0",7),(outline,7),("INFO",8)]
    if p["miters"]:
        layers.append(("MITER45_REF",6))
    for hole in setup["holes"]:
        name = layer_name(hole)
        if all(l[0] != name for l in layers):
            layers.append((name,1+(len(layers)-2)%5))
    title = f"PART {p['index']:04} SETUP {setup['name']} {setup['face'].upper()} FACE UP{' MIRRORED' if setup['name'] == 'B' else ''} MM"
    def table(name, entries, extra=None):
        owner = h()
        put(0,"TABLE",2,name,5,owner,330,"0",100,"AcDbSymbolTable",70,len(entries))
        if extra:
            put(100,extra)
        for record,tags,*code in entries:
            put(0,name,code[0] if code else 5,h(),330,owner,100,"AcDbSymbolTableRecord",100,record,*tags)
        put(0,"ENDTAB")
    put(999,"Mark Designer "+title,0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1015",9,"$DWGCODEPAGE",3,"ANSI_1252",9,"$HANDSEED",5,"FFFFF",
        9,"$INSUNITS",70,4,9,"$MEASUREMENT",70,1,9,"$EXTMIN",10,x0,20,y0,30,0,9,"$EXTMAX",10,x1,20,y1,30,0,0,"ENDSEC",0,"SECTION",2,"CLASSES",0,"ENDSEC",0,"SECTION",2,"TABLES")
    size = max(x1-x0,y1-y0)
    table("VPORT",[("AcDbViewportTableRecord",(2,"*Active",70,0,10,0,20,0,11,1,21,1,12,(x0+x1)/2,22,(y0+y1)/2,13,0,23,0,14,10,24,10,15,10,25,10,16,0,26,0,36,1,17,0,27,0,37,0,40,size*1.1,41,1.5,42,50,43,0,44,0,50,0,51,0,71,0,72,1000,73,1,74,3,75,0,76,0,77,0,78,0))])
    table("LTYPE",[("AcDbLinetypeTableRecord",(2,n,70,0,3,"",72,65,73,0,40,0)) for n in ("ByBlock","ByLayer","Continuous")])
    table("LAYER",[("AcDbLayerTableRecord",(2,n,70,0,62,color,6,"Continuous")) for n,color in layers])
    table("STYLE",[("AcDbTextStyleTableRecord",(2,"Standard",70,0,40,0,41,1,50,0,71,0,42,2.5,3,"txt",4,""))])
    table("VIEW",[])
    table("UCS",[])
    table("APPID",[("AcDbRegAppTableRecord",(2,"ACAD",70,0))])
    table("DIMSTYLE",[("AcDbDimStyleTableRecord",(2,"Standard",70,0),105)],"AcDbDimStyleTable")
    model,paper = format(counter+2,"X"),format(counter+3,"X")
    table("BLOCK_RECORD",[("AcDbBlockTableRecord",(2,n,340,"0")) for n in ("*Model_Space","*Paper_Space")])
    put(0,"ENDSEC",0,"SECTION",2,"BLOCKS")
    for n,owner in (("*Model_Space",model),("*Paper_Space",paper)):
        put(0,"BLOCK",5,h(),330,owner,100,"AcDbEntity",8,"0",100,"AcDbBlockBegin",2,n,70,0,10,0,20,0,30,0,3,n,1,"")
        put(0,"ENDBLK",5,h(),330,owner,100,"AcDbEntity",8,"0",100,"AcDbBlockEnd")
    put(0,"ENDSEC",0,"SECTION",2,"ENTITIES")
    def entity(kind, layer):
        put(0,kind,5,h(),330,model,100,"AcDbEntity",8,layer)
    entity("LWPOLYLINE",outline)
    put(100,"AcDbPolyline",90,len(setup["outline"]),70,1)
    for x,y in setup["outline"]:
        put(10,x,20,y)
    for m in p["miters"]:
        a,b = setup["at"](*m["e"]["a"]),setup["at"](*m["e"]["b"])
        entity("LINE","MITER45_REF")
        put(100,"AcDbLine",10,a[0],20,a[1],30,0,11,b[0],21,b[1],31,0)
    for hole in setup["holes"]:
        entity("CIRCLE",layer_name(hole))
        put(100,"AcDbCircle",10,hole["x"],20,hole["y"],30,0,40,hole["diameter"]/2)
    # The label stays inside the part box, so the drawing extents remain the blank itself.
    height = min(12,(x1-x0)/(len(title)*1.1),(y1-y0)/3)
    entity("TEXT","INFO")
    put(100,"AcDbText",10,x0+height,20,(y0+y1)/2,30,0,40,height,1,title,100,"AcDbText")
    put(0,"ENDSEC",0,"SECTION",2,"OBJECTS")
    root,groups = h(),h()
    put(0,"DICTIONARY",5,root,330,"0",100,"AcDbDictionary",281,1,3,"ACAD_GROUP",350,groups)
    put(0,"DICTIONARY",5,groups,330,root,100,"AcDbDictionary",281,1)
    put(0,"ENDSEC",0,"EOF")
    return "\r\n".join(out)+"\r\n"


def edge_row(p, b):
    e = p["edges"][b["edge"]]
    drawn = p["t"]-b["w"] if p["drawn"] == "top" else b["w"]
    return {"side":edge_side(e),"along":along_edge(e,b["u"],b["v"]),"length":e["len"],"from_drawn":drawn,"from_other":p["t"]-drawn,
            "angle":45 if b["miter"] else 90,"number":b["edge"]+1}


def bore_file(files, b):
    return next((s for s in files if s["face"] == b["face"]),None)


def drilling_csv(checked):
    rows = [["part","bore","joint","face","setup_file","x_mm","y_mm","from_left_mm","from_bottom_mm","u_mm","v_mm","w_mm","axis_u","axis_v","axis_w","diameter_mm","depth_mm","through","hardware","role"]]
    for p in checked["machined"]:
        files = setups(p)
        for b in p["bores"]:
            setup = bore_file(files,b)
            at = setup["at"](b["u"],b["v"]) if setup else None
            rows.append([p["id"],b["id"],b["joint"],b["face"],setup["file"] if setup else "drilling/edge-bores.csv",
                         *((at[0],at[1],at[0]-p["box"][0],at[1]-p["box"][1]) if at else ("","","","")),
                         b["u"],b["v"],b["w"],*b["axis"],b["diameter"],b["depth"],"yes" if b["through"] else "no",b["hardware"],b["role"]])
    return joinery_csv(rows)


def edge_csv(checked):
    rows = [["part","bore","joint","edge_number","edge_side_seen_in_setup_a","edge_length_mm","along_edge_mm","measured_from","from_setup_a_face_mm","from_opposite_face_mm","setup_a_face","angle_to_edge_deg","diameter_mm","depth_mm","hardware","role"]]
    for p in checked["machined"]:
        for b in p["bores"]:
            if b["edge"] is not None:
                e = edge_row(p,b)
                rows.append([p["id"],b["id"],b["joint"],e["number"],e["side"],e["length"],e["along"],"lower corner" if e["side"] in ("left","right") else "left corner",
                             e["from_drawn"],e["from_other"],p["drawn"],e["angle"],b["diameter"],b["depth"],b["hardware"],b["role"]])
    return joinery_csv(rows)


def miter_csv(checked):
    rows = [["part","joint","edge_side_seen_in_setup_a","edge_length_mm","angle_deg","long_face","short_face_set_back_mm","thickness_mm","start_u_mm","start_v_mm","end_u_mm","end_v_mm"]]
    for p in checked["machined"]:
        for m in p["miters"]:
            e = m["e"]
            rows.append([p["id"],m["joint"],edge_side(e),e["len"],45,m["longFace"],p["t"],p["t"],*e["a"],*e["b"]])
    return joinery_csv(rows)


def weight_csv(weight):
    return joinery_csv([["part","area_m2","volume_m3","density_kg_m3","weight_before_drilling_kg"],
                        *([r["part"],fmt(r["area_m2"]),fmt(r["volume_m3"],7),fmt(weight["density_kg_m3"] if r.get("density_kg_m3") is None else r["density_kg_m3"]),fmt(r["kg"],3)] for r in weight["parts"]),
                        ["TOTAL","","","",fmt(weight["total_kg"],3)],["density_source",weight.get("density_source"),"","",""]])


def spread_labels(values, step_size):
    pos = []
    for v in values:
        pos.append(max(v,pos[-1]+step_size) if pos else v)
    limit = max(values[-1],values[0]+(len(values)-1)*step_size)
    for i in range(len(pos)-1,-1,-1):
        pos[i] = min(pos[i],limit)
        limit = pos[i]-step_size
    return pos


def sheet_drawing(p, setup):
    x0,y0,x1,y1 = p["box"]
    width,height = x1-x0,y1-y0
    fs = max(width,height)/48
    f = lambda n: fmt(n,2)
    X = lambda x: x-x0
    Y = lambda y: y1-y
    unique = lambda values: sorted({float(f(v)) for v in values})
    points = lambda ring: " ".join(f(X(x))+","+f(Y(y)) for x,y in ring)
    line = lambda cls,a,b,c,d: f'<line class="{cls}" x1="{f(a)}" y1="{f(b)}" x2="{f(c)}" y2="{f(d)}"/>'
    out = [f'<polygon class="part" points="{points(setup["outline"])}"/>']
    at = setup["at"]
    for m in p["miters"]:
        e = m["e"]
        a,b = at(*e["a"]),at(*e["b"])
        n = (e["n"][0]*(-1 if setup["name"] == "B" else 1)*p["t"],e["n"][1]*p["t"])
        out.append(line("miter",X(a[0]),Y(a[1]),X(b[0]),Y(b[1])))
        out.append(line("hidden" if m["longFace"] == setup["face"] else "bevel",X(a[0]+n[0]),Y(a[1]+n[1]),X(b[0]+n[0]),Y(b[1]+n[1])))
    for b in p["bores"]:
        if b["edge"] is None:
            continue
        r,(du,dv,_) = b["diameter"]/2,b["axis"]
        flat = math.hypot(du,dv)
        s = (-dv/flat*r,du/flat*r)
        end = (b["u"]+du*b["depth"],b["v"]+dv*b["depth"])
        ring = ((b["u"]+s[0],b["v"]+s[1]),(end[0]+s[0],end[1]+s[1]),(end[0]-s[0],end[1]-s[1]),(b["u"]-s[0],b["v"]-s[1]))
        out.append(f'<polygon class="hidden" points="{points(at(*q) for q in ring)}"/>')
        if setup["name"] == "A":
            # Right and top edges are labelled outside, away from the face holes; the dimensions use the other two sides.
            dx,dy = du/flat,dv/flat
            outside = dx < -0.7 or dy < -0.7
            inset = 0 if b["miter"] is None else p["t"]-b["w"] if b["miter"]["longFace"] == "top" else b["w"]
            start,gap = ((b["u"]-dx*inset,b["v"]-dy*inset),-1) if outside else (end,1)
            out.append(f'<text class="edge" text-anchor="middle" x="{f(X(start[0])+gap*dx*fs*1.6)}" y="{f(Y(start[1])-gap*dy*fs*0.9+fs*0.35)}">{esc(b["id"])}</text>')
    holes = setup["holes"]
    xs = unique([0,width,*(h["x"]-x0 for h in holes)])
    ys = unique([0,height,*(h["y"]-y0 for h in holes)])
    xl,yl,drop = spread_labels(xs,fs*1.15),spread_labels(ys,fs*1.15),fs*2
    for x,label in zip(xs,xl):
        top = min([height,*(Y(h["y"]) for h in holes if float(f(h["x"]-x0)) == x)])
        out.append(line("dim",x,top,x,height+fs*0.6)+line("dim",x,height+fs*0.6,label,height+drop))
        out.append(f'<text class="d" text-anchor="end" transform="translate({f(label+fs*0.35)} {f(height+drop+fs*0.3)}) rotate(-90)">{f(x)}</text>')
    for y,label in zip(ys,yl):
        right = max([0,*(X(h["x"]) for h in holes if float(f(h["y"]-y0)) == y)])
        out.append(line("dim",right,height-y,-fs*0.6,height-y)+line("dim",-fs*0.6,height-y,-drop,height-label))
        out.append(f'<text class="d" text-anchor="end" x="{f(-drop-fs*0.3)}" y="{f(height-label+fs*0.35)}">{f(y)}</text>')
    for h in holes:
        x,y,r = X(h["x"]),Y(h["y"]),h["diameter"]/2
        out.append(f'<circle class="{"thru" if h["through"] else "hole"}" cx="{f(x)}" cy="{f(y)}" r="{f(r)}"/>')
        out.append(f'<text x="{f(x+r+fs*0.25)}" y="{f(y-r*0.5-fs*0.2)}">{esc(h["id"])}</text>')
    left,right = -drop-fs*5,max(width,xl[-1])+fs*3
    top,bottom = min(0,height-yl[-1])-fs*1.5,height+drop+fs*5
    box = " ".join(map(f,(left,top,right-left,bottom-top)))
    return f'<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="{box}" style="font-size:{f(fs)}px">'+"".join(out)+"</svg>"


def sheet_table(head, rows):
    return "<table><thead><tr>"+"".join("<th>"+esc(v)+"</th>" for v in head)+"</tr></thead><tbody>"+"".join("<tr>"+"".join("<td><bdi>"+esc(v)+"</bdi></td>" for v in row)+"</tr>" for row in rows)+"</tbody></table>"


def joinery_summary(checked):
    plan,out,f = checked["plan"],[],lambda n: fmt(n,2)
    if plan.get("hardware"):
        out.append("<h2>إكسسوارات الوصل</h2>"+sheet_table(["الرمز","القطعة","العدد","المصدر"],[[h.get("sku"),h["label"],fmt(h["quantity"]),h.get("source")] for h in plan["hardware"]]))
    if any(b["role"] == "cam" for p in checked["parts"] for b in p["bores"]):
        out.append("<h2>ترتيب تركيب الكامات</h2><ol>"+"".join(f"<li>{esc(v)}</li>" for v in CAM_STEPS)+"</ol>")
    miters = [[p["id"],SIDE_AR[edge_side(m["e"])],f(m["e"]["len"]),"45°",FACE_AR[p["plane"]][m["longFace"]],f(p["t"])] for p in checked["machined"] for m in p["miters"]]
    if miters:
        out.append("<h2>قص 45 درجة</h2>"+sheet_table(["القطعة","الحافة كما في الرسم أ","الطول (مم)","الزاوية","الوجه الطويل","تراجع الوجه القصير (مم)"],miters)+"<p>قص المحيط أولاً على المقاس المذكور، وهو يصل إلى الزاوية الخارجية، ثم اقطع الحافة بزاوية 45 درجة.</p>")
    weight = plan.get("weight")
    if weight:
        out.append("<h2>الوزن قبل الحفر وبدون إكسسوارات</h2>"+sheet_table(["القطعة","الوزن (كغ)"],[*([r["part"],fmt(r["kg"],2)] for r in weight["parts"]),["المجموع",fmt(weight["total_kg"],2)]])+f'<p>الكثافة المستخدمة <bdi>{fmt(weight["density_kg_m3"])} kg/m³</bdi> {esc(weight.get("density_source"))}</p>')
    skipped = [j for j in plan.get("joints") or [] if j["status"] == "skipped"]
    if skipped:
        def reason(j):
            return " ".join(w["text_ar"] for w in plan.get("warnings") or [] if w.get("joint") == j["id"] and w.get("text_ar")) or j.get("reason")
        out.append("<h2>وصلات بدون حفر</h2>"+sheet_table(["الوصلة","القطعتان","السبب"],[[j["id"],j["facePart"]+" · "+j["edgePart"],reason(j)] for j in skipped]))
    quiet,notes = {j["id"] for j in skipped},{}
    for w in plan.get("warnings") or []:
        if w.get("text_ar") and w.get("joint") not in quiet:
            at = notes.setdefault(w["text_ar"],[])
            if w.get("joint") or w.get("part"):
                at.append(str(w.get("joint") or w.get("part")))
    if notes:
        out.append("<h2>راجع قبل التصنيع</h2>"+sheet_table(["الملاحظة","الموضع"],[[note,", ".join(at)] for note,at in notes.items()]))
    return "".join(out)


def drilling_sheets(spec, checked):
    f = lambda n: fmt(n,2)
    pages = []
    for p in checked["machined"]:
        names = FACE_AR[p["plane"]]
        x0,y0,x1,y1 = p["box"]
        size = f"{f(x1-x0)} × {f(y1-y0)} × {f(p['t'])}"
        for s in setups(p):
            page = f'<section><h2><bdi>{esc(p["id"])}</bdi></h2><p><bdi>{size} mm</bdi> · الرسم {"أ" if s["name"] == "A" else "ب"} · نحو الأعلى: {names[s["face"]]} · <bdi>{esc(s["file"])}</bdi></p>'
            if s["name"] == "B":
                page += "<p>اقلب القطعة من اليمين إلى اليسار. الحافة السفلية تبقى في مكانها.</p>"
            page += sheet_drawing(p,s)
            if s["holes"]:
                page += "<h3>ثقوب الوجه</h3>"+sheet_table(["الثقب","القطر","العمق","من اليسار","من الأسفل","الغرض","الرمز","الوصلة"],[[h["id"],"Ø"+f(h["diameter"]),"نافذ" if h["through"] else f(h["depth"]),f(h["x"]-x0),f(h["y"]-y0),ROLE_AR.get(h["role"]) or h["role"],h["hardware"],h["joint"]] for h in s["holes"]])
            edge = [(b,edge_row(p,b)) for b in p["bores"] if b["edge"] is not None] if s["name"] == "A" else []
            if edge:
                page += "<h3>ثقوب الحافة</h3>"+sheet_table(["الثقب","الحافة","على طول الحافة","من "+names[p["drawn"]],"القطر","العمق","الزاوية","الغرض","الوصلة"],[[b["id"],SIDE_AR[e["side"]],f(e["along"]),f(e["from_drawn"]),"Ø"+f(b["diameter"]),f(b["depth"]),f"{e['angle']}°",ROLE_AR.get(b["role"]) or b["role"],b["joint"]] for b,e in edge])
            pages.append(page+"</section>")
    style = "@page{size:A4;margin:12mm}body{font:14px/1.6 system-ui;color:#222;max-width:900px;margin:0 auto;padding:16px}h1{font-size:22px;margin:0}h2{font-size:17px;margin:18px 0 4px}h3{font-size:14px;margin:12px 0 2px}h2,h3{break-after:avoid}table{border-collapse:collapse;width:100%}td{overflow-wrap:anywhere}th,td{border-bottom:1px solid #ddd;padding:3px 6px;text-align:start;font-variant-numeric:tabular-nums}tr{break-inside:avoid}thead{display:table-header-group}section{break-before:page;margin-top:40px}svg{display:block;width:100%;height:auto;max-height:150mm;margin:8px 0}svg *{vector-effect:non-scaling-stroke}.part{fill:#f7f5f1;stroke:#222;stroke-width:1.6}.hole{fill:#fff;stroke:#0b57a4;stroke-width:1.4}.thru{fill:#0b57a4;fill-opacity:.25;stroke:#0b57a4;stroke-width:1.4}.hidden{fill:none;stroke:#777;stroke-width:1;stroke-dasharray:5 3}.miter{stroke:#b3261e;stroke-width:3}.bevel{stroke:#b3261e;stroke-width:1}.dim{stroke:#9a9a9a;stroke-width:.6}text{fill:#0b57a4}.d{fill:#222}.edge{fill:#666}@media print{body{padding:0;max-width:none}section{margin:0}}"
    return ('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(spec["name"])+"</title><style>"+style+"</style></head><body><h1>"+esc(spec["name"])+"</h1><p>"
            +(JOINERY_NOTE if checked["bored"] else "")+" القياسات بالملّيمتر من الزاوية السفلية اليسرى لكل رسم. الخط المتقطع ثقب داخل الحافة، والخط الأحمر قص 45 درجة.</p>"+joinery_summary(checked)+"".join(pages)+"</body></html>")


def joinery_files(spec, checked):
    """Every joinery file of the bundle except STEP."""
    files = {s["file"]:drilling_dxf(p,s) for p in checked["machined"] for s in setups(p)}
    if checked["bored"]:
        files["drilling.csv"] = drilling_csv(checked)
        if any(b["edge"] is not None for p in checked["machined"] for b in p["bores"]):
            files["drilling/edge-bores.csv"] = edge_csv(checked)
    if any(p["miters"] for p in checked["machined"]):
        files["miter-cuts.csv"] = miter_csv(checked)
    plan = checked["plan"]
    if plan.get("hardware"):
        files["joinery-hardware.csv"] = joinery_csv([["sku","hardware","quantity","source"],*([h.get("sku"),h["label"],h["quantity"],h.get("source")] for h in plan["hardware"])])
    if plan.get("weight"):
        files["weight.csv"] = weight_csv(plan["weight"])
    files["drilling-sheets.html"] = drilling_sheets(spec,checked)
    return files


def bore_locations(checked):
    return [{"bore":b["id"],"part":p["id"],"face":b["face"],"u":b["u"],"v":b["v"],"w":b["w"],"diameter_mm":b["diameter"],"depth_mm":b["depth"],
             "file":(bore_file(files,b) or {"file":"drilling/edge-bores.csv"})["file"]} for p,files in [(p,setups(p)) for p in checked["machined"]] for b in p["bores"]]


def assembly_package(spec, checked=None, step_note=""):
    supplied = spec.get("joineryGuide")
    guide = supplied if isinstance(supplied, dict) else {}
    ids = {p["id"] for p in spec["parts"]}
    groups = []
    for row in guide.get("groups", []):
        if isinstance(row, dict) and isinstance(row.get("partIds"), list):
            members = [i for i in row["partIds"] if isinstance(i, str) and i in ids]
            if members:
                groups.append({"label": str(row.get("label", "")), "partIds": members})
    def lines(key):
        values = guide.get(key, spec.get(key, []))
        return [v for v in values if isinstance(v, str)] if isinstance(values, list) else []
    # The model's selected hardware remains authoritative even when a guide is attached.
    hardware = []
    verified = {(h["manufacturer"],h["reference"]): h.get("technical") for h in guide.get("hardware", []) if isinstance(h,dict) and isinstance(h.get("manufacturer"),str) and isinstance(h.get("reference"),str) and h.get("manufacturer") and h.get("reference")}
    for selected in spec.get("hardware", []):
        if isinstance(selected,dict):
            h = dict(selected)
            tech = verified.get((str(h.get("manufacturer","")),str(h.get("reference",""))))
            if isinstance(tech,dict):
                h["technical"] = tech
            hardware.append(h)
    package = {"schema_version":1, "model":spec["name"], "language":guide.get("language","ar"),
               "groups":groups, "parts":[{"id":p["id"],"plane":p["plane"],"origin_mm":p["origin"],
               "section_thickness_mm":p["thickness"],"outline_file":f"outlines/{i:04}.dxf"} for i,p in enumerate(spec["parts"],1)],
               "assembly":lines("assembly"), "disassembly":lines("disassembly"), "notes":lines("notes"),
               "hardware":hardware,"drilling":{"status":"unresolved","approved_locations":[]}}
    drilled = {}
    if checked and checked["bored"]:
        package["drilling"] = {"status":"computed_from_geometry","approved_locations":[],"computed_locations":bore_locations(checked)}
        drilled = {b["hardware"] for p in checked["machined"] for b in p["bores"] if b["hardware"]}
    esc=lambda x: html.escape(str(x), quote=True)
    def section(label,entries):
        return ("<h2>"+label+"</h2><ol>"+"".join("<li>"+esc(v)+"</li>" for v in entries)+"</ol>") if entries else ""
    def csv_value(value):
        v=str(value) if value is not None else ""
        return "'"+v if v.lstrip().startswith(("=","+","-","@")) else v
    out=io.StringIO(newline="");writer=csv.writer(out)
    writer.writerow(["hardware","kind","manufacturer","sku","paired_sku","quantity_as_specified","measurements_mm","tolerances_mm_json","material","thread","drive","source_url","source_page","drilling_status"])
    details=[]
    for h in hardware:
        tech=h.get("technical") if isinstance(h.get("technical"),dict) else {}
        sku=tech.get("sku") or h.get("reference","")
        source=tech.get("source_url","")
        measurements=h.get("measurements_mm") if isinstance(h.get("measurements_mm"),dict) else {}
        dims=", ".join(f"{k} = {v} mm" for k,v in measurements.items())
        writer.writerow([csv_value(x) for x in [h.get("label"),h.get("kind"),h.get("manufacturer"),sku,tech.get("pair_sku"),h.get("quantity"),dims,json.dumps(tech.get("tolerances_mm",{}),ensure_ascii=False),tech.get("material"),tech.get("thread"),tech.get("drive"),source,tech.get("source_page"),"computed_from_geometry" if sku and sku in drilled else "unresolved"]])
        detail=" · ".join(str(v) for v in [h.get("label"),h.get("manufacturer"),sku,dims,tech.get("pair_sku"),source,tech.get("source_page")] if v)
        limits = tech.get("tolerances_mm", {})
        tolerances = [f"{k} −{v.get('minus')} / +{v.get('plus')} mm" for k,v in limits.items() if isinstance(v,dict)] if isinstance(limits,dict) else []
        details.append(" · ".join([detail,*tolerances,*[str(tech[k]) for k in ("material","thread","drive","notes_ar") if tech.get(k)]]))
    table="".join("<tr><td>"+esc(p["id"])+"</td><td>"+esc(p["plane"])+"</td><td dir=ltr>"+esc(", ".join(map(str,p["origin_mm"])))+"</td><td>"+esc(p["outline_file"])+"</td></tr>" for p in package["parts"])
    note="مواضع الحفر بانتظار الاعتماد على القطع. راجع رقم الإكسسوار والرسم الفني قبل تحديدها."
    if checked and checked["bored"]:
        note=JOINERY_NOTE
    page='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>body{font:16px system-ui;max-width:880px;margin:2em auto;padding:0 1em}td,th{padding:.35em;border-bottom:1px solid #ccc}li{margin:.35em 0;overflow-wrap:anywhere}</style><title>'+esc(spec["name"])+"</title><h1>"+esc(spec["name"])+"</h1><p>"+note+"</p>"
    page+=section("مجموعات القطع",[g["label"]+" · "+", ".join(g["partIds"]) for g in groups])
    page+="<h2>كشف القطع</h2><table><tr><th>القطعة</th><th>المستوى</th><th>الأصل (مم)</th><th>DXF</th></tr>"+table+"</table>"
    page+=section("التركيب",package["assembly"])+section("فك التجميع",package["disassembly"])+section("الإكسسوارات ومراجعها",details)+section("ملاحظات",package["notes"])
    if checked:
        page+="<style>td{overflow-wrap:anywhere}</style>"+joinery_summary(checked)+'<p><a href="drilling-sheets.html">رسومات القطع والحفر</a></p>'+("<p>"+step_note+"</p>" if step_note else "")
    page+="</html>"
    return {"assembly-plan.json":json.dumps(package,ensure_ascii=False,indent=2),"assembly-guide.html":page,"hardware-bom.csv":out.getvalue().encode("utf-8-sig")}


def catalog(spec,parts):
    polygons=[]
    for part in parts:
        vertices,faces=mesh(part)
        for indices in faces:
            points=[vertices[i] for i in indices]
            projected=[((x-y)*0.8660254,(x+y)*0.5-z) for x,y,z in points]
            depth=sum(x+y+z for x,y,z in points)/len(points)
            polygons.append((depth,projected,part[0]))
    all_points=[v for _,poly,_ in polygons for v in poly]
    xs,ys=zip(*all_points)
    width,height=max(xs)-min(xs),max(ys)-min(ys)
    margin=max(width,height)*0.04
    view=f"{min(xs)-margin} {min(ys)-margin} {width+2*margin} {height+2*margin}"
    drawing="".join('<polygon fill="#c9ab88" stroke="#483b2d" stroke-width="1" vector-effect="non-scaling-stroke" points="'+' '.join(f"{x},{y}" for x,y in poly)+'"><title>'+html.escape(label)+'</title></polygon>' for _,poly,label in sorted(polygons))
    material=html.escape(str(spec.get("material", "")))
    def finish_cells(piece):
        return "".join("<td>"+html.escape(str(piece.get(key, "")))+"</td>" for key in ("finish","finishColor","grain"))
    rows="".join(f"<tr><td>{html.escape(name)}</td><td>{max(x for x,y in p)-min(x for x,y in p):g}</td><td>{max(y for x,y in p)-min(y for x,y in p):g}</td><td>{t:g}</td><td>{material}</td>{finish_cells(piece)}</tr>" for (name,p,t,_,_),piece in zip(parts,spec["parts"]))
    steps="".join("<li>"+html.escape(s)+"</li>" for s in spec.get("assembly",[]))
    return f'''<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>{html.escape(spec["name"])}</title><style>body{{font:16px system-ui;max-width:840px;margin:2em auto;color:#252e30}}svg{{height:330px;width:100%}}table{{width:100%;border-collapse:collapse}}th,td{{border-bottom:1px solid #ddd;text-align:start;padding:.4em}}</style><h1>{html.escape(spec["name"])}</h1><p>Mark Designer · WOW Furniture</p><svg viewBox="{view}">{drawing}</svg><h2>قائمة القطع بالملّيمتر</h2><table><tr><th>القطعة</th><th>العرض</th><th>الطول</th><th>السماكة</th><th>الخامة</th><th>التشطيب</th><th>اللون</th><th>اتجاه العروق</th></tr>{rows}</table><h2>ترتيب التجميع</h2><ol>{steps}</ol></html>'''


def solid_writer():
    """The OpenCascade writer that cuts bores and bevels, or None where OpenCascade is not installed."""
    try:
        if __package__:
            from .ocp_writer import step as solid
        else:
            from ocp_writer import step as solid
    except ImportError:
        return None
    return solid


def export_bundle(spec,destination,progress=None):
    parts=validate(spec)
    checked=check_joinery(spec,parts)
    if checked and not checked["machined"]:checked=None
    designed=parts
    if checked:
        # Mitred boards are cut to the outer corner before the bevel.
        cut={p["id"]:p["poly"] for p in checked["machined"] if p["miters"]}
        parts=[(name,cut.get(name,p),*rest) for name,p,*rest in parts]
    solid=solid_writer() if checked else None
    if progress:progress(15)
    dest=Path(destination)
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as f:
        temp=f.name
    try:
        with zipfile.ZipFile(temp,"w",zipfile.ZIP_DEFLATED) as z:
            if isinstance(spec.get("cnc_review"),dict):
                z.writestr("cnc-review.json",json.dumps(spec["cnc_review"],ensure_ascii=False,indent=2))
            z.writestr("model.step",solid(parts,spec["name"],checked) if solid else step(designed,spec["name"]))
            if progress:progress(65)
            catalog_page=catalog(spec,parts).replace("</html>",'<p><a href="assembly-guide.html">دليل التركيب والفك وكشف الإكسسوارات</a></p></html>')
            z.writestr("catalog.html",catalog_page)
            for filename,content in assembly_package(spec,checked,"" if solid else STEP_PLAIN_NOTE).items():
                z.writestr(filename,content)
            for filename,content in (joinery_files(spec,checked) if checked else {}).items():
                z.writestr(filename,content)
            z.writestr("design.json",json.dumps(spec,ensure_ascii=False,indent=2))
            out=io.StringIO(newline="")
            writer=csv.writer(out)
            writer.writerow(["piece","outline_file","width_mm","length_mm","thickness_mm","model_material","finish","finish_color","grain"])
            for i,(name,p,t,_,_) in enumerate(parts,1):
                file=f"outlines/{i:04}.dxf"
                z.writestr(file,dxf(p))
                safe="'"+name if name.lstrip().startswith(("=","+","-","@")) else name
                if progress:progress(70+int(25*i/len(parts)))
                piece=spec["parts"][i-1]
                attributes=[str(value) for value in (spec.get("material",""),piece.get("finish",""),piece.get("finishColor",""),piece.get("grain",""))]
                attributes=["'"+v if v.lstrip().startswith(("=","+","-","@")) else v for v in attributes]
                writer.writerow([safe,file,max(x for x,y in p)-min(x for x,y in p),max(y for x,y in p)-min(y for x,y in p),t,*attributes])
            z.writestr("cut-list.csv",out.getvalue().encode("utf-8-sig"))
        os.replace(temp,dest)
    finally:
        Path(temp).unlink(missing_ok=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec",type=Path)
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    export_bundle(json.loads(args.spec.read_text(encoding="utf-8-sig")),args.output)

