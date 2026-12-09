"""Render Mark CAD gallery GLBs with Blender Cycles.

blender -b --python scripts/render-wardrobe-studio.py -- WORKSPACE OUTPUT [MATCH]
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def softbox(name, position, target, energy, size, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.shape = energy, "RECTANGLE"
    data.size, data.size_y = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)


def backdrop(left, right, back, floor, span):
    radius = span * 0.21
    # The upright and the floor meet through a real, smooth photographic sweep.
    profile = [(back + span * 7, floor)]
    for i in range(25):
        angle = math.pi * i / 48
        profile.append((back + radius * (1 - math.sin(angle)), floor + radius * (1 - math.cos(angle))))
    profile.append((back, floor + span * 5))
    vertices = [(x, y, z) for y, z in profile for x in (left, right)]
    faces = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(profile)-1)]
    mesh = bpy.data.meshes.new("Studio sweep")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("Warm neutral studio", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for face in mesh.polygons:
        face.use_smooth = True
    surface = bpy.data.materials.new("Warm stone matte")
    surface.use_nodes = True
    nodes = surface.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.175, 0.157, 0.137, 1)
    bsdf.inputs["Roughness"].default_value = 0.79
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 125
    tex = nodes.new("ShaderNodeTexCoord")
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.016
    surface.node_tree.links.new(tex.outputs["Object"], noise.inputs["Vector"])
    surface.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    surface.node_tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mesh.materials.append(surface)


def view_angles(item):
    if item["id"] in ("attic-low-back", "attic-low-front"):
        return -32, 13.0
    if item["corner"]:
        return (-36 if item["id"] == "corner-accordion-four" else -32), 9.0
    if item["angle"]:
        return (-30 if item["angle"] == "left" else 30), 8.0
    if item["kind"] == "shape":
        return (21 if item["id"] == "accordion-150" else -16), 7.0
    if item["width"] >= item["height"] * 1.15:
        return -14, 7.0
    if item["width"] < 750:
        return (26 if item["openHinge"] != "right" else -25), 7.0
    return (18 if item["openHinge"] != "right" else -19), 6.5


def camera_for(points, item, aspect):
    low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    center = (low + high) * 0.5
    center.z -= (high.z - low.z) * 0.039
    turn, elevation = map(math.radians, view_angles(item))
    outward = Vector((math.sin(turn)*math.cos(elevation), math.cos(turn)*math.cos(elevation), math.sin(elevation)))
    right = (-outward).cross(Vector((0, 0, 1))).normalized()
    up = right.cross(-outward)
    camera = bpy.data.cameras.new("Product lens")
    camera.lens, camera.sensor_width, camera.sensor_fit = 68, 36, "HORIZONTAL"
    half_width = camera.sensor_width / (2 * camera.lens)
    half_height = half_width / aspect
    distance = 0
    for point in points:
        delta = point - center
        distance = max(distance, delta.dot(outward) + max(abs(delta.dot(right))/(half_width*.88), abs(delta.dot(up))/(half_height*.87)))
    obj = bpy.data.objects.new("Three-quarter product camera", camera)
    scene = bpy.context.scene
    scene.collection.objects.link(obj)
    scene.camera = obj
    obj.location = center + outward*distance
    aim(obj, center)
    return low, high, center


def scene_settings(args):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU" if args.gpu else "CPU"
    scene.cycles.samples = args.samples
    scene.cycles.adaptive_threshold = 0.035 if args.samples >= 32 else 0.055
    scene.cycles.use_denoising = True
    if args.gpu:
        scene.cycles.denoiser = "OPTIX"
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.sample_clamp_indirect = 4
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width*.7)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.quality = 93
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -0.48
    scene.world = bpy.data.worlds.new("Studio fill")
    scene.world.use_nodes = True
    tree = scene.world.node_tree
    background = next((n for n in tree.nodes if n.type == "BACKGROUND"), None)
    if background is None:
        background = tree.nodes.new("ShaderNodeBackground")
        output = next((n for n in tree.nodes if n.type == "OUTPUT_WORLD"), None) or tree.nodes.new("ShaderNodeOutputWorld")
        tree.links.new(background.outputs[0], output.inputs["Surface"])
    background.inputs["Color"].default_value = (0.78, 0.82, 0.88, 1)
    background.inputs["Strength"].default_value = 0.12
    return scene


def render(args, item):
    bpy.ops.wm.read_homefile(use_factory_startup=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    if args.gpu:
        cycles = bpy.context.preferences.addons["cycles"].preferences
        cycles.compute_device_type = "OPTIX"
        cycles.refresh_devices()
        for device in cycles.devices:
            device.use = device.type == "OPTIX"
        if not any(device.use for device in cycles.devices):
            raise RuntimeError("No OptiX device available. Run with --cpu.")
    scene = scene_settings(args)
    bpy.ops.import_scene.gltf(filepath=str(args.workspace / (item["name"] + ".glb")))
    if item["id"].startswith(("attic-low-left", "attic-low-right")):
        # The GLB preview root reverses depth. From the front of this studio
        # that also reverses handedness relative to the dimensioned elevation.
        # Preserve the physical low side when photographing directional roofs.
        for root in [obj for obj in scene.objects if obj.parent is None and obj.type in ("EMPTY", "MESH")]:
            root.scale.x *= -1
        bpy.context.view_layer.update()
    objects = [obj for obj in scene.objects if obj.type == "MESH"]
    if not objects:
        raise ValueError(f"No product geometry for {item['name']}")
    corners = [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]
    low, high, center = camera_for(corners, item, scene.render.resolution_x/scene.render.resolution_y)
    span = max(high.x-low.x, high.z-low.z)
    if abs((high.z-low.z) - item["height"]/1000) > 0.07:
        raise ValueError(f"Unexpected product height for {item['name']}: {high.z-low.z:.3f} m")
    backdrop(center.x-span*7, center.x+span*7, low.y-span*.35, low.z-.0006, span)
    scale = span*span
    def position(dx, dy, dz):
        return center + Vector((dx*span, dy*span, dz*span))
    softbox("Large key", position(-.85, .64, .72), center, 112*scale, (.79*span,.99*span), (1.0,.94,.86))
    softbox("Soft fill", position(.76, .45, .42), center, 21*scale, (.66*span,.93*span), (.92,.96,1.0))
    softbox("Overhead strip", position(.28, -.40, 1.03), center, 42*scale, (.95*span,.29*span), (1.0,.96,.89))
    scene.render.filepath = str(args.output / (item["name"] + ".webp"))
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workspace", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("match", nargs="?", default="")
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--samples", type=int, default=48)
    parser.add_argument("--cpu", dest="gpu", action="store_false")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    args.output.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((args.workspace / "manifest.json").read_text())
    choices = [item for item in manifest if args.match in item["name"]]
    if not choices:
        raise ValueError("No studio models matched")
    for i, item in enumerate(choices, 1):
        target = args.output / (item["name"] + ".webp")
        if target.exists():
            continue
        print(f"Studio {i}/{len(choices)} {item['name']}", flush=True)
        render(args, item)


if __name__ == "__main__":
    main()
