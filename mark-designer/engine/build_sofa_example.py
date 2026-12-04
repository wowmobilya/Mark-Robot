"""Build the Mark crescent sofa example and render its studio media with Blender."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
output.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons["cycles"].preferences
for backend in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
    try:
        prefs.compute_device_type = backend
        prefs.refresh_devices()
        if any(d.type == backend for d in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == backend
            scene.cycles.device = "GPU"
            break
    except (TypeError, RuntimeError):
        continue

def material(name, color, roughness, cloth=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    tree = mat.node_tree
    bs = tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1)
    bs.inputs["Roughness"].default_value = roughness
    if cloth:
        bs.inputs["Sheen Weight"].default_value = .32
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 460
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .19
        bump.inputs["Distance"].default_value = .0015
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
    return mat

fabric = material("Sage boucle", (.31, .385, .255), .84, True)
clay = material("Clay accent weave", (.47,.215,.13), .79, True)
ivory = material("Natural linen", (.73,.62,.46), .87, True)
base = material("Smoked walnut plinth", (.12,.067,.043), .46)
welt = material("Olive welt", (.19,.241,.15), .83)
radius = 1.65

def coordinate(theta, r, z):
    return (r * math.sin(theta), r * math.cos(theta) - radius, z)

def curved_pad(name, start, end, inner, outer, bottom, top, rounding, mat):
    # Sweep a rounded upholstery section along the actual circular footprint.
    vertices, faces = [], []
    around, cross = max(14, round((end-start)*44)), 40
    for i in range(around+1):
        a = start + (end-start)*i/around
        for j in range(cross):
            p = 2*math.pi*j/cross
            def signed(v): return math.copysign(abs(v)**rounding, v)
            r = (outer+inner)/2 + (outer-inner)/2*signed(math.cos(p))
            z = (top+bottom)/2 + (top-bottom)/2*signed(math.sin(p))
            vertices.append(coordinate(a, r, z))
    for i in range(around):
        for j in range(cross):
            k = (j+1)%cross
            faces.append((i*cross+j,i*cross+k,(i+1)*cross+k,(i+1)*cross+j))
    faces.extend([tuple(reversed(range(cross))),tuple(around*cross+j for j in range(cross))])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices)==4
    mod = obj.modifiers.new("Soft finished ends", "BEVEL")
    mod.width = min(.027,(top-bottom)/6)
    mod.segments = 4
    mod = obj.modifiers.new("Upholstery normals", "WEIGHTED_NORMAL")
    return obj

def piping(start,end,r,z):
    curve = bpy.data.curves.new("Stitched seam", "CURVE")
    curve.dimensions="3D"
    curve.bevel_depth=.0027
    curve.bevel_resolution=2
    line=curve.splines.new("POLY")
    line.points.add(40)
    for i,point in enumerate(line.points):
        point.co=(*coordinate(start+(end-start)*i/40,r,z),1)
    obj=bpy.data.objects.new("Seat piping",curve)
    scene.collection.objects.link(obj)
    obj.data.materials.append(welt)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)

for i in range(3):
    start,end = (-.93 + i*.62+.002, -.93+(i+1)*.62-.002)
    curved_pad("Recessed plinth",start+.025,end-.025,1.305,1.95,.015,.145,.30,base)
    curved_pad("Upholstered deck",start,end,1.23,2.045,.12,.315,.44,fabric)
    curved_pad("Crescent seat",start+.001,end-.001,1.205,1.954,.292,.467,.53,fabric)
    piping(start+.024,end-.024,1.213,.41)
    curved_pad("Wraparound back",start,end,1.81,2.08,.26,.772,.59,fabric)
# Small sculpted back cushions with softened corners and individualized tilt.
for theta, mat, tilt in [(-.61,ivory,-.13),(.59,clay,.16)]:
    bpy.ops.mesh.primitive_cube_add(size=1,location=coordinate(theta,1.76,.616))
    obj=bpy.context.object
    obj.name=mat.name+" cushion"
    obj.dimensions=(.415,.18,.39)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler=(-.22,tilt,-theta)
    bevel=obj.modifiers.new("Rounded cushion edges","BEVEL")
    bevel.width=.085
    bevel.segments=8
    obj.modifiers.new("Soft face normals","WEIGHTED_NORMAL")
    obj.data.materials.append(mat)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(output/"studio-sofa.glb"),export_format="GLB",use_selection=True,export_apply=True)

stone = material("Studio limestone",(.42,.36,.30),.84)
bpy.ops.mesh.primitive_plane_add(size=200)
bpy.context.object.data.materials.append(stone)
world=bpy.data.worlds.new("Soft daylight")
world.use_nodes=True
world.node_tree.nodes["Background"].inputs["Color"].default_value=(.79,.84,.98,1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value=.28
scene.world=world
target=Vector((0,-.17,.37))
def aim(obj):
    obj.rotation_euler=(target-obj.location).to_track_quat("-Z","Y").to_euler()
def light(name,pos,power,size,color):
    data=bpy.data.lights.new(name,"AREA")
    data.energy=power
    data.size=size
    data.color=color
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=pos
    aim(obj)
light("Window",(-3,-2,4.4),440,3.2,(1,.9,.78))
light("Fill",(2,-2,2.7),145,2.6,(.84,.92,1))
light("Rim",(.8,2.1,3.4),350,2.3,(1,.89,.75))
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type="ORTHO"
camera.data.ortho_scale=4.4
scene.camera=camera
scene.render.resolution_x,scene.render.resolution_y=1920,1080
scene.render.resolution_percentage=100
def pose(angle):
    camera.location=target+Vector((math.sin(angle)*5,-math.cos(angle)*5,2.22))
    aim(camera)
pose(.32)
scene.render.image_settings.file_format="JPEG"
scene.render.image_settings.quality=92
scene.render.filepath=str(output/"studio-sofa.jpg")
bpy.ops.render.render(write_still=True)
scene.frame_start,scene.frame_end,scene.render.fps=1,96,24
scene.render.use_persistent_data=True
# A circle sampled at each frame keeps camera speed uniform.
for frame in range(1,97):
    pose(.32+(frame-1)*math.tau/96)
    camera.keyframe_insert(data_path="location",frame=frame)
    camera.keyframe_insert(data_path="rotation_euler",frame=frame)
scene.frame_set(1)
scene.cycles.samples=8
if hasattr(scene.render.image_settings,"media_type"):
    scene.render.image_settings.media_type="VIDEO"
scene.render.image_settings.file_format="FFMPEG"
scene.render.ffmpeg.format="MPEG4"
scene.render.ffmpeg.codec="H264"
scene.render.filepath=str(output/"studio-sofa.mp4")
bpy.ops.render.render(animation=True)
