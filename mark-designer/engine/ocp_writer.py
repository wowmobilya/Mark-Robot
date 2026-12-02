"""OpenCascade solid writer for workshop exports; uses the extrusion normal of each sheet."""
from pathlib import Path
from tempfile import TemporaryDirectory
from OCP.gp import gp_Pnt, gp_Vec
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon,BRepBuilderAPI_MakeFace
from OCP.BRepPrimAPI import BRepPrimAPI_MakePrism
from OCP.STEPControl import STEPControl_Writer,STEPControl_AsIs
from OCP.IFSelect import IFSelect_RetDone

def step(parts,title):
    writer=STEPControl_Writer()
    for name, outline, thick, plane, origin in parts:
        axes={"xy":(0,1,2),"xz":(0,2,1),"yz":(1,2,0)}[plane]
        wire=BRepBuilderAPI_MakePolygon()
        for u,v in outline:
            pos=list(origin);pos[axes[0]]+=u;pos[axes[1]]+=v
            wire.Add(gp_Pnt(*pos))
        wire.Close()
        vec=[0,0,0];vec[axes[2]]=thick
        solid=BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(wire.Wire()).Face(),gp_Vec(*vec)).Shape()
        if writer.Transfer(solid, STEPControl_AsIs)!=IFSelect_RetDone: raise ValueError("Failed to transfer solid")
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/"assembly.step"
        if writer.Write(str(path))!=IFSelect_RetDone: raise ValueError("Failed to write STEP")
        return path.read_text("ascii")
