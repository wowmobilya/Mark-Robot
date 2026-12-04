"""Local GLB catalogue portrait. Runs only in a factory-startup Blender subprocess."""
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_catalog import aim, light
from catalog_daylight import gpu, set_room


def render(source, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=True)
    scene.frame_set(1)
    points = []
    for obj in list(scene.objects):
        if obj.type in {"CAMERA","LIGHT"}:
            bpy.data.objects.remove(obj,do_unlink=True)
        elif obj.type == "MESH":
            points.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
    if not points or not all(math.isfinite(axis) and abs(axis)<1e8 for p in points for axis in p):
        raise ValueError("Invalid model bounds")
    lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    mid, span = (hi+lo)/2, max(hi-lo)
    if not .0001 < span < 100000:
        raise ValueError("Invalid model extent")
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    gpu(scene)
    scene.world = bpy.data.worlds.new("Window daylight")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get("Background")
    sky.inputs["Color"].default_value = (.62,.69,.78,1)
    sky.inputs["Strength"].default_value = .36
    set_room(mid,span,lo.z-.00005*span)
    for name,location,power,w,h,tint in [
        ("Daylight window",(-1.3,-1.45,2.2),290,1.35,1.9,(1,.9,.8)),
        ("Sky fill",(1.35,-.55,1),72,1.7,1.35,(.82,.9,1)),
        ("Edge",(.3,1.4,1.15),105,1.5,.55,(1,.87,.73))]:
        light(name,mid+Vector(location)*span,mid,power*span**2,w*span,h*span,tint)
    camera_data=bpy.data.cameras.new("Studio lens")
    camera=bpy.data.objects.new("Studio view",camera_data)
    scene.collection.objects.link(camera)
    # glTF front is +Z, corresponding to -Y after Blender's Y-up conversion.
    eye = Vector((.34,-1,.27) if hi.x-lo.x >= hi.y-lo.y else (.95,-.46,.3)).normalized()
    camera.location=mid+eye*(3.2*span)
    aim(camera,mid);scene.camera=camera
    camera_data.type="ORTHO"
    right=camera.rotation_euler.to_quaternion() @ Vector((1,0,0))
    up=camera.rotation_euler.to_quaternion() @ Vector((0,1,0))
    xs=[(p-mid).dot(right) for p in points]
    ys=[(p-mid).dot(up) for p in points]
    camera_data.ortho_scale=max(max(xs)-min(xs),(max(ys)-min(ys))*16/9)*1.2
    camera.location+=right*((max(xs)+min(xs))/2)+up*((max(ys)+min(ys))/2)
    camera_data.clip_start=min(.01,span*.005)
    camera_data.clip_end=max(100,span*120)
    scene.render.resolution_x=1920
    scene.render.resolution_y=1080
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="JPEG"
    scene.render.image_settings.quality=90
    scene.render.filepath=str(output)
    bpy.ops.render.render(write_still=True)


if __name__=="__main__":
    source,output=map(Path,sys.argv[sys.argv.index("--")+1:])
    render(source,output)
