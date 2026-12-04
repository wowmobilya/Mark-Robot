"""Render the upholstered two-seater catalog sample. All dimensions in metres.

blender -b -P build_linen_example.py -- output-directory [--still-only | --model-only]
"""
from pathlib import Path
import math
import sys
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from catalog_daylight import gpu, set_room, textured

out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES"
gpu(scene)
scene.cycles.use_denoising=True
scene.cycles.samples=72
scene.view_settings.look="AgX - Medium High Contrast"
scene.render.resolution_x,scene.render.resolution_y=1920,1280
scene.render.resolution_percentage=100
fabric=textured("Oat linen · woven cover",(.57,.46,.335),(.92,.82,.64),(565,440,385),.00155,.84)
fabric.node_tree.nodes.get("Principled BSDF").inputs["Sheen Weight"].default_value=.3
thread=textured("Linen edge binding",(.49,.38,.28),(.77,.66,.49),(900,850,760),.00055,.91)
wood=textured("Walnut",(.057,.026,.013),(.19,.09,.044),(6,125,40),.00045,.42)
parts=[]

def signed(v,p):
    return math.copysign(abs(v)**p,v)

def pad(name, center, sizes, mat=fabric, side=0, pitch=0, seam=False):
    w,d,h=sizes
    def point(t,a):
        rr=signed(math.cos(t),.28)
        x=.5*w*rr*signed(math.cos(a),.23)
        y=.5*d*rr*signed(math.sin(a),.23)
        z=.5*h*signed(math.sin(t),.28)
        if side:
            yn=y/d+.5
            z+=.12*(yn-.5)*(z/h+.5)
            x+=side*(.015*math.sin(yn*math.pi)+.025*z/h)
        return (x, y*math.cos(pitch)-z*math.sin(pitch), z*math.cos(pitch)+y*math.sin(pitch))
    ring,n=32,96
    verts=[point(-math.pi/2,0)]
    for i in range(1,ring):
        for j in range(n):
            verts.append(point(math.pi*(i/ring-.5),math.tau*j/n))
    verts.append(point(math.pi/2,0)); top=len(verts)-1
    faces=[]
    for j in range(n):
        k=(j+1)%n
        faces.extend([(0,1+k,1+j),(top,top-n+j,top-n+k)])
        for i in range(ring-2):
            q=1+i*n
            faces.append((q+j,q+k,q+n+k,q+n+j))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
    obj.location=center;obj.data.materials.append(mat)
    for f in mesh.polygons:f.use_smooth=True
    parts.append(obj)
    if seam:
        curve=bpy.data.curves.new("Twin-needle welt","CURVE");curve.dimensions="3D"
        curve.bevel_depth=.0016;curve.bevel_resolution=2
        path=curve.splines.new("POLY");path.points.add(159);path.use_cyclic_u=True
        for j,p in enumerate(path.points):
            x,y,z=point(.61,math.tau*j/160)
            p.co=(x*1.002,y*1.002,z,1)
        edge=bpy.data.objects.new(name+" · piped edge",curve);scene.collection.objects.link(edge)
        edge.location=center;edge.data.materials.append(thread)
        bpy.context.view_layer.objects.active=edge;edge.select_set(True)
        bpy.ops.object.convert(target="MESH");edge.select_set(False)
        parts.append(edge)
    return obj

pad("Recessed walnut rail",(0,0,.126),(2.15,.84,.06),wood)
for x in (-.92,0,.92):
    for y in (-.31,.31):
        bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.057,radius2=.084,depth=.12,location=(x,y,.061),rotation=(0,0,math.pi/4))
        o=bpy.context.object;o.name="Tapered walnut foot";o.data.materials.append(wood)
        bevel=o.modifiers.new("Foot edge","BEVEL");bevel.width=.004;bevel.segments=3
        parts.append(o)
pad("Upholstered base",(0,-.002,.234),(2.26,.958,.208))
pad("Back rail",(0,.398,.52),(2.25,.215,.615),seam=True)
for side in (-1,1):
    pad("Curved arm", (side*1.04,-.005,.475),(.218,.99,.61),side=side,seam=True)
    pad("Loose seat cushion",(side*.467,-.091,.423),(.937,.79,.206),seam=True)
    pad("Angled back cushion",(side*.469,.266,.639),(.953,.181,.352),pitch=-.125,seam=True)
bpy.ops.object.select_all(action="DESELECT")
for o in parts:o.select_set(True)
scene.render.fps=24
def tile_image(name, values, is_color=False):
    """Small original, seamless texture baked from its height function."""
    size=values.shape[0]
    image=bpy.data.images.new(name,width=size,height=size,alpha=False)
    image.colorspace_settings.name="sRGB" if is_color else "Non-Color"
    rgba=np.ones((size,size,4),dtype=np.float32)
    rgba[:,:,:3]=values
    image.pixels.foreach_set(rgba.ravel())
    image.file_format="PNG"
    image.pack()
    return image


def surface_tiles():
    size=128
    ys,xs=np.mgrid[0:size,0:size]*(math.tau/size)
    # Crossing warp and weft, with an alternating over-under relief.
    warp=np.cos(16*xs)
    weft=np.cos(16*ys)
    cloth=.65*(warp+weft)+.35*np.cos(8*xs)*np.cos(8*ys)
    grain=np.cos(26*ys+.65*np.sin(xs)+.28*np.sin(2*xs+3*ys))
    pores=np.cos(40*ys+.9*np.sin(3*xs))*np.cos(xs)
    wood_height=.68*grain+.32*pores
    def normal(name,field,strength):
        dx=(np.roll(field,-1,axis=1)-np.roll(field,1,axis=1))*.5*strength
        dy=(np.roll(field,-1,axis=0)-np.roll(field,1,axis=0))*.5*strength
        vectors=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1)
        vectors/=np.linalg.norm(vectors,axis=-1,keepdims=True)
        return tile_image(name,.5+.5*vectors)
    # sRGB image bytes encode a neutral *linear* grain multiplier. The exported
    # material tint supplies calibrated walnut RGB; no white base is assumed.
    density=.66+.18*grain+.08*pores
    grain_srgb=1.055*density**(1/2.4)-.055
    return (normal("Linen weave 32 mm",cloth,.72),normal("Sawn walnut grain",wood_height,.55),
            tile_image("Walnut fine grain",np.repeat(grain_srgb[:,:,None],3,axis=2),True))


def metric_uv(obj,repeat_m,vertical=False):
    mesh=obj.data
    layer=mesh.uv_layers.active or mesh.uv_layers.new(name="Metric surface")
    for face in mesh.polygons:
        normal=face.normal
        axis=max(range(3),key=lambda i:abs(normal[i]))
        for loop_index in face.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[loop_index].vertex_index].co
            if axis==2: u,v=x,y
            elif vertical: u,v=z,(x if axis==1 else y)
            elif axis==1: u,v=x,z
            else: u,v=y,z
            layer.data[loop_index].uv=(u/repeat_m,v/repeat_m)


def portable_material(source,normal_image,strength,tint=None,color_image=None):
    mat=bpy.data.materials.new(source.name+" · glTF")
    mat.use_nodes=True
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    shader=nodes.get("Principled BSDF")
    original=source.node_tree.nodes.get("Principled BSDF")
    for key in ("Roughness","Sheen Weight","Sheen Roughness"):
        shader.inputs[key].default_value=original.inputs[key].default_value
    color=tuple(tint or source.diffuse_color[:3])+(1,)
    shader.inputs["Base Color"].default_value=color
    if color_image:
        texture=nodes.new("ShaderNodeTexImage");texture.image=color_image
        tinted=nodes.new("ShaderNodeMix");tinted.data_type="RGBA";tinted.blend_type="MULTIPLY"
        tinted.inputs[0].default_value=1
        a,b=(next(port for port in tinted.inputs if port.identifier==key) for key in ("A_Color","B_Color"))
        links.new(texture.outputs["Color"],a);b.default_value=color
        links.new(next(port for port in tinted.outputs if port.identifier=="Result_Color"),shader.inputs["Base Color"])
    texture=nodes.new("ShaderNodeTexImage");texture.image=normal_image
    bump=nodes.new("ShaderNodeNormalMap");bump.inputs["Strength"].default_value=strength
    links.new(texture.outputs["Color"],bump.inputs["Color"])
    links.new(bump.outputs["Normal"],shader.inputs["Normal"])
    return mat


def export_model():
    weave,grain,grain_color=surface_tiles()
    # Approximate the procedural room-render shaders using portable glTF PBR.
    portable={fabric:portable_material(fabric,weave,.43),thread:portable_material(thread,weave,.22),
              wood:portable_material(wood,grain,.29,(.19,.09,.044),grain_color)}
    saved=[]
    for obj in parts:
        original=obj.data.materials[0]
        saved.append((obj,original))
        repeat_m=.24 if original==wood else .016 if original==thread else .032
        metric_uv(obj,repeat_m,vertical=obj.name.startswith("Tapered walnut foot"))
        obj.data.materials[0]=portable[original]
    try:
        bpy.ops.export_scene.gltf(filepath=str(out/"linen-sofa.glb"),export_format="GLB",use_selection=True,export_apply=True)
    finally:
        for obj,original in saved:obj.data.materials[0]=original


export_model()
if "--model-only" in sys.argv:
    sys.exit(0)

rig=bpy.data.objects.new("Showroom turntable",None);scene.collection.objects.link(rig)
for o in parts:o.parent=rig
target=Vector((0,0,.45))
set_room(target,2.3,-.001)
world=bpy.data.worlds.new("Daylight");world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(.78,.84,1,1)
world.node_tree.nodes["Background"].inputs[1].default_value=.18
scene.world=world

def aim(obj,at):
    obj.rotation_euler=(Vector(at)-obj.location).to_track_quat("-Z","Y").to_euler()
def area(name,pos,watts,width,height,color):
    data=bpy.data.lights.new(name,"AREA");data.shape="RECTANGLE"
    data.energy=watts;data.size=width;data.size_y=height;data.color=color
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.location=pos;aim(obj,target)
area("Left window",(-3.4,-2.1,2.8),560,1.35,2.2,(1,.915,.79))
area("Large bounce",(2.8,-2.7,2),80,3,2.2,(.93,.95,1))
area("Cloth rim",(.2,1.3,3.1),130,2.2,.75,(1,.9,.77))
# Side sunlight casts a soft architectural window pattern on the floor and wall.
bpy.ops.object.light_add(type="SUN", location=(-4,-1,3))
sun=bpy.context.object;sun.name="Late morning sun";sun.data.energy=1.7;sun.data.angle=.065
sun.data.color=(1,.9,.76);aim(sun,(0,1,0))
for z in (.97,1.85):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(-2.45,-.2,z))
    bar=bpy.context.object;bar.name="Off-camera window rail";bar.visible_camera=False;bar.dimensions=(.075,4.0,.085)
for y in (-1.65,-.52,.6):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(-2.45,y,1.55))
    bar=bpy.context.object;bar.name="Off-camera window stile";bar.visible_camera=False;bar.dimensions=(.065,.055,3.0)
bpy.ops.object.camera_add(location=(1.64,-4.52,1.41));cam=bpy.context.object;scene.camera=cam
cam.data.lens=53;aim(cam,(0,0,.52))
scene.render.image_settings.file_format="JPEG";scene.render.image_settings.quality=95
scene.render.filepath=str(out/"linen-sofa.jpg")
bpy.ops.render.render(write_still=True)
if "--still-only" not in sys.argv:
    scene.render.resolution_y=1080
    scene.cycles.samples=12;scene.render.use_persistent_data=True
    scene.frame_start,scene.frame_end=1,96
    bpy.context.preferences.edit.keyframe_new_interpolation_type="LINEAR"
    for frame,angle in ((1,0),(97,math.tau)):
        rig.rotation_euler.z=angle;rig.keyframe_insert(data_path="rotation_euler",index=2,frame=frame)
    scene.frame_set(1)
    if hasattr(scene.render.image_settings,"media_type"):scene.render.image_settings.media_type="VIDEO"
    scene.render.image_settings.file_format="FFMPEG";scene.render.ffmpeg.format="MPEG4";scene.render.ffmpeg.codec="H264"
    scene.render.filepath=str(out/"linen-sofa.mp4");bpy.ops.render.render(animation=True)
