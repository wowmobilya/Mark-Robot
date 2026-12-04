"""Render a Mark Designer model with Blender. blender -b -P blender_catalog.py -- model.json output.jpg"""
import argparse
import json
import math
import os
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export import PLANES, mesh, validate
from catalog_daylight import gpu, set_room


def srgb(rgb):
    def channel(c):
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(channel(c / 255) for c in rgb) + (1,)


def hex_rgb(value, fallback):
    try:
        if len(value) == 7 and value[0] == "#":
            return tuple(bytes.fromhex(value[1:]))
    except (TypeError, ValueError):
        pass
    return fallback


def surface(kind, color="", seed=0):
    mat = bpy.data.materials.new(kind)
    mat.use_nodes = True
    tree = mat.node_tree
    add = tree.nodes.new
    link = tree.links.new
    bs = tree.nodes.get("Principled BSDF")
    tex = add("ShaderNodeTexCoord")
    vec = add("ShaderNodeVectorMath")
    vec.operation = "MULTIPLY"
    link(tex.outputs["UV"], vec.inputs[0])
    noise = add("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1
    noise.inputs["Detail"].default_value = 4
    noise.inputs["Roughness"].default_value = .64
    noise.inputs["Distortion"].default_value = .35
    # UV is physical metres, measured along and across the contour grain axis.
    palette = [(53, 37, 29), (91, 65, 49), (134, 102, 79)]
    spacing, roughness = (5, 120, 1), .34
    stops = (.25, .51, .77)
    if kind == "oak":
        palette = [(112, 78, 51), (174, 138, 93), (212, 182, 135)]
        spacing = (8, 145, 1)
    elif kind in ("beech","ash","maple","smoked_oak"):
        stock = {"beech":(192,145,112),"ash":(201,177,140),"maple":(220,194,149),"smoked_oak":(91,68,48)}
        mid = stock[kind]
        palette = [tuple(round(c*f) for c in mid) for f in (.77,1,1.13)]
        spacing, roughness = {
            "beech": ((12, 102, 1), .45), "ash": ((5, 159, 1), .43),
            "maple": ((6, 87, 1), .40), "smoked_oak": ((9, 143, 1), .47)
        }[kind]
    elif kind == "birch_plywood":
        palette = [(169, 138, 95), (203, 178, 136), (225, 203, 166)]
        spacing, roughness = (7, 125, 1), .48
        mat["birch_plywood"] = True
    elif kind == "turkish_walnut":
        palette = [(69, 39, 26), (134, 87, 54), (178, 132, 88)]
        noise.inputs["Distortion"].default_value = 1.7
    elif kind == "travertine":
        palette = [(153, 136, 110), (207, 193, 167), (238, 229, 206)]
        spacing, roughness = (22, 95, 1), .46
    elif kind in ("marble", "burgundy_marble"):
        burgundy = kind == "burgundy_marble" or color.lower() == "#742c39"
        body = hex_rgb(color, (115, 41, 52) if burgundy else (218, 217, 211))
        palette = [tuple(round(c*.76) for c in body), body, (235, 217, 203) if burgundy else (119, 125, 123)]
        spacing, roughness = (10, 13, 1), .23
        noise.noise_type = "RIDGED_MULTIFRACTAL"
        noise.inputs["Distortion"].default_value = .55
        stops = (.35, .78, .99)
    elif kind == "mdf":
        solid = hex_rgb(color, (189, 182, 169))
        palette = [solid, solid, solid]
        roughness = .38
    fabrics = {"linen":((204,189,161),(710,480,1),.89), "boucle":((209,201,181),(330,330,1),.96),
               "chenille":((166,122,102),(630,295,1),.88), "velvet":((92,122,110),(450,730,1),.73),
               "twill":((112,125,130),(410,640,1),.85), "microfiber":((158,138,120),(890,910,1),.85),
               "upholstery":((154,163,148),(550,490,1),.9),"foam":((217,219,166),(420,420,1),.96)}
    if kind in fabrics:
        mid, spacing, roughness = fabrics[kind]
        mid = hex_rgb(color,mid)
        palette = [tuple(min(255,round(c*f)) for c in mid) for f in (.79,1,1.12)]
        bs.inputs["Sheen Weight"].default_value = .53 if kind=="velvet" else .25
    elif kind in ("beech","ash","maple","oak","smoked_oak","birch_plywood","american_walnut","turkish_walnut") and color:
        mid = hex_rgb(color,palette[1])
        palette = [tuple(min(255,round(c*f)) for c in mid) for f in (.72,1,1.2)]
    vec.inputs[1].default_value = spacing
    link(vec.outputs["Vector"], noise.inputs["Vector"])
    ramp = add("ShaderNodeValToRGB")
    r = ramp.color_ramp
    r.elements[0].position, r.elements[1].position = stops[0], stops[2]
    r.elements.new(stops[1])
    for element, value in zip(r.elements, palette):
        element.color = srgb(value)
    if kind in ("marble", "burgundy_marble"):
        warp = add("ShaderNodeVectorMath")
        warp.operation = "MULTIPLY_ADD"
        link(noise.outputs["Color"], warp.inputs[0])
        warp.inputs[1].default_value=(.44,.38,0)
        link(vec.outputs["Vector"], warp.inputs[2])
        veins = add("ShaderNodeTexVoronoi")
        veins.feature="DISTANCE_TO_EDGE"
        veins.inputs["Scale"].default_value=1.65
        link(warp.outputs["Vector"],veins.inputs["Vector"])
        for element, position, col in zip(list(r.elements), (.012,.036,.32), (palette[2],palette[1],palette[0])):
            element.position=position
            element.color=srgb(col)
        link(veins.outputs["Distance"],ramp.inputs["Fac"])
    else:
        link(noise.outputs["Fac"], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Specular IOR Level"].default_value = .15
    bump = add("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .13 if kind != "mdf" else .028
    bump.inputs["Distance"].default_value = (.0009 if kind in fabrics else .00013)
    link(noise.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], bs.inputs["Normal"])
    return mat


def grain_axis(poly, transverse):
    # Filled polygon moments keep curved, unequally sampled outlines stable.
    area = sx = sy = xx = yy = xy = 0
    ox, oy = poly[0]
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        x, y, u, v = ax-ox, ay-oy, bx-ox, by-oy
        cross = x*v-y*u
        area += cross
        sx += (x+u)*cross
        sy += (y+v)*cross
        xx += (x*x+x*u+u*u)*cross
        yy += (y*y+y*v+v*v)*cross
        xy += (2*x*y+x*v+u*y+2*u*v)*cross
    cx, cy = sx/(3*area), sy/(3*area)
    angle = .5*math.atan2(xy/(6*area)-2*cx*cy, (xx-yy)/(6*area)-cx*cx+cy*cy)
    if transverse:
        angle += math.pi/2
    return math.cos(angle), math.sin(angle)


def ply_edge():
    name = "Birch plywood | laminated edge"
    material = bpy.data.materials.get(name)
    if material:
        return material
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    bs = nodes.get("Principled BSDF")
    coords = nodes.new("ShaderNodeUVMap")
    coords.uv_map = "Ply edge metres"
    separate = nodes.new("ShaderNodeSeparateXYZ")
    link(coords.outputs["UV"], separate.inputs[0])
    depth = nodes.new("ShaderNodeMath")
    depth.operation = "MULTIPLY"
    depth.inputs[1].default_value = 1 / .0028
    link(separate.outputs["Y"], depth.inputs[0])
    layer = nodes.new("ShaderNodeMath")
    layer.operation = "FRACT"
    link(depth.outputs[0], layer.inputs[0])
    colors = nodes.new("ShaderNodeValToRGB")
    colors.color_ramp.interpolation = "CONSTANT"
    colors.color_ramp.elements[0].color = srgb((176, 141, 100))
    colors.color_ramp.elements[1].position = .50
    colors.color_ramp.elements[1].color = srgb((213, 185, 142))
    link(layer.outputs[0], colors.inputs[0])
    link(colors.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = .60
    return material


def part_object(part, raw, material, index, collection):
    name, outline, gauge, plane, origin = part
    vertices, faces = mesh(part)
    data = bpy.data.meshes.new(name)
    center = Vector(tuple((min(v[i] for v in vertices)+max(v[i] for v in vertices))/2000 for i in range(3)))
    data.from_pydata([Vector(v)/1000-center for v in vertices], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = center
    obj["Mark part ID"] = name
    obj["Thickness (mm)"] = gauge
    obj.data.materials.append(material)
    uv = data.uv_layers.new(name="Physical grain")
    edge_uv = None
    if material.get("birch_plywood"):
        data.materials.append(ply_edge())
        edge_uv = data.uv_layers.new(name="Ply edge metres")
        uv = data.uv_layers["Physical grain"]
        uv.active_render = True
    shared_sheet = plane == "xy" and name.endswith(("-Walnut-End", "-Walnut-Field"))
    transverse = raw.get("grain") == "transverse"
    a,b = ((0,1) if transverse else (1,0)) if shared_sheet else grain_axis(outline, transverse)
    offset = 0 if shared_sheet else index
    # Caps retain contour coordinates. Separate grain coordinates on thickness edges.
    for face in data.polygons:
        if edge_uv and face.index >= 2:
            face.material_index = 1
        for k in face.loop_indices:
            vi = data.loops[k].vertex_index
            u, v = outline[vi % len(outline)]
            if shared_sheet:
                u += origin[0]
                v += origin[1]
            depth = gauge if vi >= len(outline) and face.index >= 2 else 0
            uv.data[k].uv = ((a*u+b*v)/1000+offset*.071, (-b*u+a*v+depth)/1000+offset*.043)
            if edge_uv and face.index >= 2:
                edge_uv.data[k].uv = (0, depth/1000)
    bevel = obj.modifiers.new("Edge highlights", "BEVEL")
    bevel.width = min(.00008 if shared_sheet else .00085, gauge/1000*.06)
    bevel.segments = 3
    if raw.get("catalogSoft") is True:
        extent = [max(v[i] for v in vertices)/1000-min(v[i] for v in vertices)/1000 for i in range(3)]
        bevel.width = min(.045, min(extent)*.22, gauge/1000*.22)
        bevel.segments = 6
    bevel.harden_normals = True
    normals = obj.modifiers.new("Panel normals", "WEIGHTED_NORMAL")
    normals.keep_sharp = True
    return [Vector(v)/1000 for v in vertices]


def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z", "Y").to_euler()


def light(name, pos, target, power, width, height, tint):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.shape, data.size, data.size_y, data.color = power, "RECTANGLE", width, height, tint
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    aim(obj, target)


def render_stage(stage):
    marker = os.getenv("MARK_CATALOG_STAGE")
    if marker:
        Path(marker).write_text(stage, encoding="ascii")


def save_turntable(scene, still_camera, points, center, size, eye, editable):
    rig = bpy.data.objects.new("Turntable · 4 seconds", None)
    scene.collection.objects.link(rig)
    rig.location = center
    rig.empty_display_size = size*.1
    camera = still_camera.copy()
    camera.data = still_camera.data.copy()
    camera.name = "Turntable camera"
    scene.collection.objects.link(camera)
    camera.parent = rig
    camera.location = eye*size*3.2
    radial = max(math.hypot(p.x-center.x,p.y-center.y) for p in points)
    vertical = max(abs(p.z-center.z) for p in points)
    ratio = scene.render.resolution_x/scene.render.resolution_y
    camera.data.ortho_scale = 2.22*max(radial,(radial*abs(eye.z)+vertical*math.hypot(eye.x,eye.y))*ratio)
    scene.frame_start, scene.frame_end, scene.render.fps = 1, 96, 24
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    for frame, radians in [(1,0), (97,2*math.pi)]:
        rig.rotation_euler.z = radians
        rig.keyframe_insert(data_path="rotation_euler", index=2, frame=frame)
    scene.frame_set(1)
    scene.camera = camera
    scene.render.filepath = "//turntable.mp4"
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = None
    bpy.ops.wm.save_as_mainfile(filepath=str(editable), compress=False)
    scene.camera = still_camera
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "IMAGE"


def render_turntable(editable, destination):
    bpy.ops.wm.open_mainfile(filepath=str(editable))
    scene = bpy.context.scene
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX","METAL","HIP","CUDA","ONEAPI"):
        try:
            preferences.compute_device_type = backend
            preferences.refresh_devices()
            devices = [d for d in preferences.devices if d.type==backend]
            if not devices:
                continue
            for device in preferences.devices:
                device.use = device.type==backend
            scene.cycles.device = "GPU"
            break
        except (TypeError,RuntimeError):
            continue
    original_ratio = scene.render.resolution_x/scene.render.resolution_y
    scene.camera.data.ortho_scale *= max(1,(16/9)/original_ratio)
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.cycles.samples = 8
    scene.render.filepath = str(destination)
    scene.render.use_file_extension = False
    def progress(current, *unused):
        render_stage("frame:"+str(current.frame_current))
    bpy.app.handlers.render_post.append(progress)
    try:
        render_stage("frame:0")
        bpy.ops.render.render(animation=True)
    finally:
        bpy.app.handlers.render_post.remove(progress)


def make_scene(spec, path, editable=None):
    render_stage("geometry")
    parts = validate(spec)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.length_unit = "MILLIMETERS"
    furniture = bpy.data.collections.new(spec.get("name") or "Furniture")
    scene.collection.children.link(furniture)
    scene.render.engine = "CYCLES"
    gpu(scene)
    scene.cycles.samples = 36
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG" if path.suffix.lower() == ".png" else "JPEG"
    scene.render.image_settings.quality = 92
    scene.render.filepath = str(path)
    scene.render.use_file_extension = False
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -.65
    world = bpy.data.worlds.new("Daylight room")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.55,.62,.72,1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .36
    scene.world = world
    mats, points = {}, []
    for i, (part,row) in enumerate(zip(parts,spec["parts"])):
        key = row.get("finish"),row.get("finishColor") or ""
        if not key[0]:
            mat_name = str(row.get("material") or spec.get("material") or "").lower()
            if any(word in mat_name for word in ("plywood", "kontrplak", "contreplaqu", "фанер", "كونتر", "ابلكاش", "رقائقي")):
                key = ("birch_plywood",key[1])
            else:
                key = ("oak" if "oak" in mat_name or "بلوط" in mat_name else "mdf" if "mdf" in mat_name and "جوز" not in mat_name and "walnut" not in mat_name else "american_walnut",key[1])
        if key not in mats:
            mats[key] = surface(*key)
        points.extend(part_object(part,row,mats[key],i,furniture))
    render_stage("lighting")
    lo = Vector(tuple(min(v[i] for v in points) for i in range(3)))
    hi = Vector(tuple(max(v[i] for v in points) for i in range(3)))
    mid = (hi+lo)/2
    size = max(*(hi-lo),.1)
    set_room(mid,size,lo.z-.00007)
    def position(x,y,z): return mid+Vector((x,y,z))*size
    light("Window softbox", position(-1.30,-1.45,2.20), mid, 290*size**2, 1.35*size, 1.9*size, (1,.89,.76))
    light("Skylight fill", position(1.35,-.55,1.0), mid, 72*size**2, 1.7*size, 1.35*size, (.82,.9,1))
    light("Grazing edge", position(.3,1.4,1.15),mid,105*size**2,1.50*size,.55*size,(1,.87,.72))
    camera_data=bpy.data.cameras.new("Catalog lens")
    camera=bpy.data.objects.new("Catalog camera",camera_data)
    bpy.context.collection.objects.link(camera)
    eye=Vector((.34,-1,.27)).normalized()
    camera.location=mid+eye*size*3.2
    aim(camera,mid)
    scene.camera=camera
    camera_data.type="ORTHO"
    right=camera.rotation_euler.to_quaternion() @ Vector((1,0,0))
    up=camera.rotation_euler.to_quaternion() @ Vector((0,1,0))
    xs=[(p-mid).dot(right) for p in points]; ys=[(p-mid).dot(up) for p in points]
    ratio=scene.render.resolution_x/scene.render.resolution_y
    camera_data.ortho_scale=max(max(xs)-min(xs),(max(ys)-min(ys))*ratio)*1.21
    camera.location += right*((min(xs)+max(xs))/2)+up*((min(ys)+max(ys))/2)
    camera_data.clip_end=max(100,size*120)
    if editable is not None:
        save_turntable(scene,camera,points,mid,size,eye,editable)
        scene.render.image_settings.file_format = "PNG" if path.suffix.lower()==".png" else "JPEG"
        scene.render.filepath = str(path)
    render_stage("rendering")
    bpy.ops.render.render(write_still=True)
    render_stage("image_written")


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("model",type=Path);parser.add_argument("output",type=Path)
    parser.add_argument("--scene",type=Path,help="Also save the editable Blender studio scene.")
    parser.add_argument("--video",type=Path,help="Also render the four-second Full HD turntable.")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    if args.video and (not args.scene or args.video.suffix.lower()!=".mp4"):parser.error("Video requires a scene and MP4 path.")
    if args.scene and args.scene.suffix.lower()!=".blend":parser.error("Use a .blend scene path.")
    if args.model.stat().st_size>32*1024*1024 or args.output.suffix.lower() not in {".jpg",".jpeg",".png"}:
        parser.error("Use a bounded JSON model and a JPEG or PNG output path.")
    source=json.loads(args.model.read_text(encoding="utf-8-sig"))
    make_scene(source.get("model",source),args.output.resolve(),args.scene.resolve() if args.scene else None)
    if args.video:render_turntable(args.scene.resolve(),args.video.resolve())
