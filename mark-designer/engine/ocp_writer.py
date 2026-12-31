"""OpenCascade solid writer for workshop exports; uses the extrusion normal of each sheet."""
from pathlib import Path
from tempfile import TemporaryDirectory
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt, gp_Vec
from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon,BRepBuilderAPI_MakeFace
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepLib import BRepLib
from OCP.BRepPrimAPI import BRepPrimAPI_MakeCylinder,BRepPrimAPI_MakePrism
from OCP.GProp import GProp_GProps
from OCP.STEPControl import STEPControl_Writer,STEPControl_AsIs
from OCP.IFSelect import IFSelect_RetDone
from OCP.TopAbs import TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS

def static(owner, name):
    # cadquery-ocp up to 7.8 adds _s to static methods, later builds do not.
    return getattr(owner,name+"_s",None) or getattr(owner,name)

as_solid=static(TopoDS,"Solid")
orient=static(BRepLib,"OrientClosedSolid")
volume_properties=static(BRepGProp,"VolumeProperties")

AXES={"xy":(0,1,2),"xz":(0,2,1),"yz":(1,2,0)}

def world(plane, local):
    point=[0,0,0]
    for axis,value in zip(AXES[plane],local):point[axis]=value
    return point

def prism(points, vector):
    wire=BRepBuilderAPI_MakePolygon()
    for point in points:wire.Add(gp_Pnt(*point))
    wire.Close()
    return BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(wire.Wire()).Face(),gp_Vec(*vector)).Shape()

def outward(shape):
    # A prism swept against its face normal is inside out, and a cut would then keep the wrong side.
    solid=as_solid(shape)
    if not orient(solid):raise ValueError("Open solid")
    return solid

def volume(shape):
    props=GProp_GProps();volume_properties(shape,props)
    return props.Mass()

def machined(solid, part, row):
    """Bevel the 45 degree edges and drill every bore of one checked part (see export.check_joinery)."""
    name,_,thick,plane,origin=part
    at=lambda u,v,w:[a+b for a,b in zip(origin,world(plane,(u,v,w)))]
    tools=[]
    for miter in row["miters"]:
        (u,v),(du,dv),(nu,nv)=miter["e"]["a"],miter["e"]["d"],miter["e"]["n"]
        long,short=(thick,0) if miter["longFace"]=="top" else (0,thick)
        length=miter["e"]["len"]
        tools.append(("45 degree cut",thick*thick*length/2,outward(prism([at(u,v,long),at(u,v,short),at(u+nu*thick,v+nv*thick,short)],world(plane,(du*length,dv*length,0))))))
    for bore in row["bores"]:
        frame=gp_Ax2(gp_Pnt(*at(bore["u"],bore["v"],bore["w"])),gp_Dir(*world(plane,bore["axis"])))
        radius,depth=bore["diameter"]/2,bore["depth"]
        tools.append(("bore "+bore["id"],3.141592653589793*radius*radius*depth,BRepPrimAPI_MakeCylinder(frame,radius,depth).Shape()))
    before=volume(solid)
    for what,most,tool in tools:
        cut=BRepAlgoAPI_Cut(solid,tool)
        found=TopExp_Explorer(cut.Shape(),TopAbs_SOLID) if cut.IsDone() else None
        if not found or not found.More():raise ValueError(f"{name}: failed to cut {what}")
        solid=as_solid(found.Current());found.Next()
        after=volume(solid)
        removed=before-after
        # Tools may overlap (a bolt passage ends in its cam). The last term covers integration noise on large boards.
        if found.More() or not most*0.3<removed<=most*1.0001+before*1e-6:raise ValueError(f"{name}: failed to cut {what}")
        before=after
    if not BRepCheck_Analyzer(solid).IsValid():raise ValueError(f"{name}: invalid solid after drilling")
    return solid

def step(parts,title,joinery=None):
    writer=STEPControl_Writer()
    rows={row["id"]:row for row in joinery["machined"]} if joinery else {}
    for part in parts:
        name, outline, thick, plane, origin = part
        axes=AXES[plane]
        points=[]
        for u,v in outline:
            pos=list(origin);pos[axes[0]]+=u;pos[axes[1]]+=v
            points.append(pos)
        solid=prism(points,world(plane,(0,0,thick)))
        if name in rows:solid=machined(outward(solid),part,rows[name])
        if writer.Transfer(solid, STEPControl_AsIs)!=IFSelect_RetDone: raise ValueError("Failed to transfer solid")
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/"assembly.step"
        if writer.Write(str(path))!=IFSelect_RetDone: raise ValueError("Failed to write STEP")
        return path.read_text("ascii")
