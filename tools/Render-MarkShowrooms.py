"""Render the catalogue room photographs from the shipped linen sofa and room builder.

blender -b -P tools/Render-MarkShowrooms.py -- [nordic loft coastal gallery library japandi studio]
Requires Node.js and the Blender Cycles renderer. Output is written one room at a time.
"""
import json
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "mark-designer/web"
sys.path.insert(0, str(ROOT / "mark-designer/engine"))
from catalog_daylight import gpu

TYPES = ("nordic", "loft", "coastal", "gallery", "library", "japandi", "studio")
BUILD = """
import fs from 'node:fs';
import {furnishRoom} from './mark-designer/web/showroom-geometry.mjs';
import {loadShowroomMaps} from './mark-designer/web/showroom-maps.mjs';
const [type,dimensions,origin,to]=process.argv.slice(1), dir='mark-designer/web/';
const src=fs.readFileSync(dir+'examples/linen-sofa.glb');
const load=name=>fs.readFileSync(dir+'showroom-materials/'+name);
const maps=await loadShowroomMaps(type,load);
const blob=furnishRoom(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),type,JSON.parse(dimensions),JSON.parse(origin),maps);
fs.writeFileSync(to,Buffer.from(await blob.arrayBuffer()));
"""


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def base_material(name, color, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return mat


def slab(name, center, size, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    obj.data.materials.append(material)
    return obj


def light(name, pos, target, power, size, color, kind="AREA"):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = color
    if kind == "AREA":
        data.shape = "DISK"
        data.size = size
    else:
        data.angle = math.radians(size)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = pos
    point_at(obj, target)


# Environment rotation, sky level, sun strength, apparent sun angle, open-side fill.
DAYLIGHT = {
    "nordic": (.64, .58, 2.15, 6.0, 250), "loft": (.47, .49, 2.8, 2.7, 205),
    "coastal": (.83, .66, 2.1, 6.7, 320), "gallery": (.70, .53, 2.35, 5.0, 305),
    "library": (.55, .45, 2.1, 4.5, 200), "japandi": (.80, .54, 1.9, 7.0, 245),
    "studio": (.82, .60, 1.8, 8.0, 370),
}

def setup_room(kind):
    scene = bpy.context.scene
    rotation, sky, sun, sun_angle, fill = DAYLIGHT[kind]
    world = bpy.data.worlds.new("Indirect skylight")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    tree=world.node_tree
    tex=tree.nodes.new("ShaderNodeTexEnvironment")
    tex.image=bpy.data.images.load(str(ROOT/"tools/showroom-render-assets/green_point_park_1k.hdr"))
    orientation=tree.nodes.new("ShaderNodeMapping")
    orientation.inputs["Rotation"].default_value[2]=rotation
    tree.links.new(tree.nodes.new("ShaderNodeTexCoord").outputs["Generated"],orientation.inputs[0])
    tree.links.new(orientation.outputs[0],tex.inputs[0])
    tree.links.new(tex.outputs[0],bg.inputs["Color"])
    bg.inputs["Strength"].default_value=sky

    # Open the solid WebGL daylight panel for physically traced window shadows.
    wall = bpy.data.objects.get("Plaster")
    glass = bpy.data.objects.get("Daylight")
    if wall is None or (glass is None and kind != "studio"):
        raise ValueError("Expected the authored wall and window mesh")
    plaster = wall.data.materials[0]
    def corners(obj):
        pts = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
        return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]
    wall_min, wall_max = corners(wall)
    if kind=="studio":
        y=(wall_min[1]+wall_max[1])/2
        # The broad studio key is off-camera. Keep both visible plaster walls uninterrupted.
        x0,x1,z0,z1=-3.0,-1.5,.7,2.7
        slab("Studio wall extension",(1.9,y+.03,2.4),(12,.06,4.8),plaster)
    else:
        left, right = corners(glass)
        for name in ("Plaster", "Daylight", "Window reveal"):
            obj = bpy.data.objects.get(name)
            if obj:
                bpy.data.objects.remove(obj, do_unlink=True)
        y = (wall_min[1] + wall_max[1])/2
        x0, x1, z0, z1 = left[0], right[0], left[2], right[2]
        for xlo, xhi, zlo, zhi in [(-9,x0,-.15,5),(x1,9,-.15,5),(x0,x1,-.15,z0),(x0,x1,z1,5)]:
            slab("Window return",((xlo+xhi)/2,y,(zlo+zhi)/2),(xhi-xlo,.11,zhi-zlo),plaster)
        # A thin pleated voile filters the real outdoor panorama and sunlight.
        voile=base_material("Woven sheer",(.88,.85,.78),.92)
        vt=voile.node_tree
        vt.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value=.035
        vt.nodes.get("Principled BSDF").inputs["Roughness"].default_value=1.0
        mix=vt.nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value={"gallery":.42,"loft":.10,"library":.13,"coastal":.27}.get(kind,.23)
        vt.links.new(vt.nodes.new("ShaderNodeBsdfTransparent").outputs[0],mix.inputs[1])
        vt.links.new(vt.nodes.get("Principled BSDF").outputs[0],mix.inputs[2])
        vt.links.new(mix.outputs[0],vt.nodes.get("Material Output").inputs["Surface"])
        n=160
        points=[(x0+(x1-x0)*i/n,y-.18+.027*math.cos(i*math.tau/11),z) for i in range(n+1) for z in (z0-.035,z1+.03)]
        mesh=bpy.data.meshes.new("Voile folds")
        mesh.from_pydata(points,[],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)])
        curtain=bpy.data.objects.new("Translucent window sheer",mesh)
        scene.collection.objects.link(curtain);mesh.materials.append(voile)
        for p in mesh.polygons:p.use_smooth=True
        # Both side panels are thin woven sheets, lit through the weave on their reverse face.
        for obj in scene.objects:
            if obj.name.startswith("Window linen") and obj.type=="MESH":
                obj.data.materials.clear();obj.data.materials.append(voile)
                for face in obj.data.polygons:face.use_smooth=True

    # Extend the crop beyond the web cutaway, using those exact floor tiles.
    for obj in list(scene.objects):
        if obj.type!="MESH" or obj.name.split(".")[0] not in ("Floor","Subfloor"):continue
        for dx,dy in [(0,-4.4),(5.4,0),(5.4,-4.4)]:
            dup=obj.copy();scene.collection.objects.link(dup)
            mat=obj.matrix_world.copy();mat.translation+=Vector((dx,dy,0));dup.matrix_world=mat

    sun_pos=(-3.6,5.7,4.8) if kind!="studio" else (2.8,-3.6,3.7)
    sun_color=(1,.87,.74) if kind in ("loft","library") else (1,.94,.86)
    light("Morning through opening",sun_pos,(0,-.7,.1),sun,sun_angle,sun_color,"SUN")
    if kind!="studio":
        light("Window sky",((x0+x1)/2,y+.14,(z0+z1)/2),(0,-1,.25),180,1.8,(.85,.91,1))
    light("Open side daylight",(3.8,-1.65,3.8),(0,.2,.6),fill,4.0,(1,.965,.91))
    light("Front bounce",(-1.3,-4.2,2.4),(-.2,.3,.8),75,3.5,(.91,.95,1))
    if kind=="gallery":
        for z in (.82,1.23,1.64,2.05):
            light("Warm shelf bounce",(-.36,1.89,z-.035),(-.36,2.18,z-.21),6,.74,(1,.70,.39))
    # Soften hard profile edges only in the lighting normal. Source dimensions stay intact.
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.name.startswith(("Room", "Showroom")):
            continue
        bs = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"),None)
        if bs is None:
            continue
        if "Shelf light" in mat.name:
            bs.inputs["Emission Color"].default_value=(1,.66,.38,1)
            bs.inputs["Emission Strength"].default_value=3
        if "Cut glass tumbler" in mat.name:
            bs.inputs["Base Color"].default_value=(.95,.99,.98,1)
            bs.inputs["Transmission Weight"].default_value=1
            bs.inputs["Alpha"].default_value=1
            bs.inputs["Roughness"].default_value=.07
            bs.inputs["IOR"].default_value=1.48
        if any(label in mat.name for label in ("sideboard","worktable","library table","ash tea table","alcove","Alcove","Library shelf","display plinth","Ash blade")) and bs.inputs["Base Color"].is_linked:
            source=bs.inputs["Base Color"].links[0].from_socket
            hue=mat.node_tree.nodes.new("ShaderNodeHueSaturation")
            hue.inputs["Saturation"].default_value=.48
            mat.node_tree.links.new(source,hue.inputs["Color"])
            mat.node_tree.links.new(hue.outputs["Color"],bs.inputs["Base Color"])
        if "Handwoven" in mat.name:
            bs.inputs["Sheen Weight"].default_value=.44
            bs.inputs["Specular IOR Level"].default_value=.13
        if any(label in mat.name for label in ("Plaster","Side wall")) and bs.inputs["Base Color"].is_linked:
            source=bs.inputs["Base Color"].links[0].from_socket
            tint=mat.node_tree.nodes.new("ShaderNodeMixRGB")
            tint.inputs[0].default_value=.70
            tint.inputs[2].default_value=(.72,.71,.67,1)
            mat.node_tree.links.new(source,tint.inputs[1]);mat.node_tree.links.new(tint.outputs[0],bs.inputs["Base Color"])
        if "upholster" in mat.name.lower() or "linen" in mat.name.lower() or "woven" in mat.name.lower():
            bs.inputs["Sheen Weight"].default_value = .28
        if not bs.inputs["Normal"].is_linked:
            bevel=mat.node_tree.nodes.new("ShaderNodeBevel")
            bevel.inputs["Radius"].default_value=.002
            bevel.samples=3
            mat.node_tree.links.new(bevel.outputs["Normal"],bs.inputs["Normal"])

    camdata = bpy.data.cameras.new("Architectural camera")
    camera = bpy.data.objects.new("Architectural camera",camdata)
    scene.collection.objects.link(camera)
    scene.camera = camera
    positions={"nordic":(.98,-5.17,1.44),"loft":(2.12,-5.14,1.36),"coastal":(.49,-5.19,1.49),
               "gallery":(.16,-5.30,1.25),"library":(2.22,-5.21,1.47),"japandi":(1.24,-5.15,1.21),
               "studio":(1.75,-4.75,1.27)}
    camera.location=positions[kind]
    camdata.lens=38 if kind=="studio" else 37
    point_at(camera,(.10,.15,.76 if kind in ("japandi","studio") else .83))
    camdata.dof.use_dof=True
    camdata.dof.focus_distance=(camera.location-Vector((0,0,.55))).length
    camdata.dof.aperture_fstop=6.3
    scene.render.engine="CYCLES"
    gpu(scene)
    scene.cycles.samples=48
    scene.cycles.adaptive_threshold=.035
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=7
    scene.render.resolution_x=1152
    scene.render.resolution_y=768
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="WEBP"
    scene.render.image_settings.quality=90
    scene.view_settings.view_transform="AgX"
    scene.view_settings.look="AgX - Medium High Contrast"
    return scene


def main():
    kinds=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else TYPES
    if not kinds:kinds=TYPES
    if not set(kinds)<=set(TYPES):raise ValueError("Unknown showroom")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(WEB/"examples/linen-sofa.glb"))
    pts=[obj.matrix_world@Vector(p) for obj in bpy.context.scene.objects if obj.type=="MESH" for p in obj.bound_box]
    lower=[min(p[i] for p in pts) for i in range(3)]
    upper=[max(p[i] for p in pts) for i in range(3)]
    dim=[upper[i]-lower[i] for i in range(3)]
    mid=[(upper[i]+lower[i])/2 for i in range(3)]
    dims=json.dumps(dict(x=dim[0],y=dim[2],z=dim[1]))
    center=json.dumps(dict(x=mid[0],y=mid[2],z=-mid[1]))
    output=WEB/"showroom-renders"
    output.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="mark-showrooms-") as temp:
        for kind in kinds:
            model=Path(temp)/f"{kind}.glb"
            subprocess.run(["node","--input-type=module","--eval",BUILD,kind,dims,center,str(model)],cwd=ROOT,check=True,timeout=60)
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.ops.import_scene.gltf(filepath=str(model))
            scene=setup_room(kind)
            photo=output/(kind+".webp")
            draft=output/(kind+".partial.webp")
            scene.render.filepath=str(draft)
            bpy.ops.render.render(write_still=True)
            draft.replace(photo)
            print("Saved room photograph",photo,flush=True)

main()
