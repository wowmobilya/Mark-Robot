"""Export a millimetre panel design to a portable CAD and catalog bundle."""
import argparse
import csv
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


def assembly_package(spec):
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
        writer.writerow([csv_value(x) for x in [h.get("label"),h.get("kind"),h.get("manufacturer"),sku,tech.get("pair_sku"),h.get("quantity"),dims,json.dumps(tech.get("tolerances_mm",{}),ensure_ascii=False),tech.get("material"),tech.get("thread"),tech.get("drive"),source,tech.get("source_page"),"unresolved"]])
        detail=" · ".join(str(v) for v in [h.get("label"),h.get("manufacturer"),sku,dims,tech.get("pair_sku"),source,tech.get("source_page")] if v)
        limits = tech.get("tolerances_mm", {})
        tolerances = [f"{k} −{v.get('minus')} / +{v.get('plus')} mm" for k,v in limits.items() if isinstance(v,dict)] if isinstance(limits,dict) else []
        details.append(" · ".join([detail,*tolerances,*[str(tech[k]) for k in ("material","thread","drive","notes_ar") if tech.get(k)]]))
    table="".join("<tr><td>"+esc(p["id"])+"</td><td>"+esc(p["plane"])+"</td><td dir=ltr>"+esc(", ".join(map(str,p["origin_mm"])))+"</td><td>"+esc(p["outline_file"])+"</td></tr>" for p in package["parts"])
    note="مواضع الحفر بانتظار الاعتماد على القطع. راجع رقم الإكسسوار والرسم الفني قبل تحديدها."
    page='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>body{font:16px system-ui;max-width:880px;margin:2em auto;padding:0 1em}td,th{padding:.35em;border-bottom:1px solid #ccc}li{margin:.35em 0;overflow-wrap:anywhere}</style><title>'+esc(spec["name"])+"</title><h1>"+esc(spec["name"])+"</h1><p>"+note+"</p>"
    page+=section("مجموعات القطع",[g["label"]+" · "+", ".join(g["partIds"]) for g in groups])
    page+="<h2>كشف القطع</h2><table><tr><th>القطعة</th><th>المستوى</th><th>الأصل (مم)</th><th>DXF</th></tr>"+table+"</table>"
    page+=section("التركيب",package["assembly"])+section("فك التجميع",package["disassembly"])+section("الإكسسوارات ومراجعها",details)+section("ملاحظات",package["notes"])+"</html>"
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


def export_bundle(spec,destination,progress=None):
    parts=validate(spec)
    if progress:progress(15)
    dest=Path(destination)
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as f:
        temp=f.name
    try:
        with zipfile.ZipFile(temp,"w",zipfile.ZIP_DEFLATED) as z:
            if isinstance(spec.get("cnc_review"),dict):
                z.writestr("cnc-review.json",json.dumps(spec["cnc_review"],ensure_ascii=False,indent=2))
            z.writestr("model.step",step(parts,spec["name"]))
            if progress:progress(65)
            catalog_page=catalog(spec,parts).replace("</html>",'<p><a href="assembly-guide.html">دليل التركيب والفك وكشف الإكسسوارات</a></p></html>')
            z.writestr("catalog.html",catalog_page)
            for filename,content in assembly_package(spec).items():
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

