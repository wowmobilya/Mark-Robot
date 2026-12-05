"""Render the nominal ARC 01 in its architectural villa setting.
blender -b -P tools/Render-ArcVilla.py -- [--proof]
The assembled P01 model and its textile/seam materials are retained from the workshop source.
"""
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "mark-designer/web"
MAPS = WEB / "showroom-materials"
sys.path.insert(0, str(ROOT / "mark-designer/engine"))
from catalog_daylight import gpu

rng = random.Random(8591)
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'workshop-models/MUATAZ-ARC-01/render/muataz_arc_01.blend'))
scene = bpy.context.scene
for ob in list(scene.objects):
    if ob.type in ('CAMERA', 'LIGHT') or ob.name in ('studio_floor', 'studio_cyclorama'):
        bpy.data.objects.remove(ob, do_unlink=True)

def material(name, color, rough=.5, metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m,p

def surface(name,color,rough=.5,metal=0):
    return material(name,color,rough,metal)[0]

def map_surface(name, asset, tint, amount, repeat, rough, relief):
    m,p=material(name,tint,rough);n=m.node_tree.nodes;l=m.node_tree.links
    tex=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='SCALE'
    mapping.inputs[3].default_value=1/repeat;l.new(tex.outputs['Object'],mapping.inputs[0])
    suffix='diff_1k' if asset=='wood_floor_deck' else 'color'
    texel=n.new('ShaderNodeTexImage');texel.image=bpy.data.images.load(str(MAPS/(asset+'_'+suffix+'.jpg')) if asset=='wood_floor_deck' else str(MAPS/(asset+'-'+suffix+'.jpg')),check_existing=True)
    texel.projection='BOX';texel.projection_blend=.12;l.new(mapping.outputs[0],texel.inputs['Vector'])
    mix=n.new('ShaderNodeMixRGB');mix.blend_type='MIX';mix.inputs[0].default_value=amount;mix.inputs[1].default_value=(*tint,1);l.new(texel.outputs['Color'],mix.inputs[2]);l.new(mix.outputs[0],p.inputs['Base Color'])
    bump=n.new('ShaderNodeBump');bump.inputs['Distance'].default_value=relief;bump.inputs['Strength'].default_value=.24;l.new(texel.outputs[0],bump.inputs['Height']);l.new(bump.outputs[0],p.inputs['Normal'])
    return m

def box(name, pos, size, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
    if bevel:
        m=o.modifiers.new('Rounded join','BEVEL');m.width=bevel;m.segments=3
        n=o.modifiers.new('Surface normals','WEIGHTED_NORMAL')
    return o

def cylinder(name,pos,radius,depth,mat,scale_y=1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=72,radius=radius,depth=depth,location=pos)
    o=bpy.context.object;o.name=name;o.scale.y=scale_y;o.data.materials.append(mat)
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    be=o.modifiers.new('Edge bevel','BEVEL');be.width=.004;be.segments=3
    return o

def vessel(name,pos,profile,mat):
    seg=56;v=[];faces=[]
    for z,r in profile:
        for i in range(seg):
            a=2*math.pi*i/seg;v.append((r*math.cos(a),r*math.sin(a),z))
    for k in range(len(profile)-1):
        for i in range(seg):
            j=(i+1)%seg;faces.append((k*seg+i,k*seg+j,(k+1)*seg+j,(k+1)*seg+i))
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],faces);me.materials.append(mat)
    o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);o.location=pos
    for p in me.polygons:p.use_smooth=True
    return o

def line(name,pts,r,mat):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;c.resolution_u=5
    s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for k,pt in zip(s.bezier_points,pts):k.co=pt;k.handle_left_type=k.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c);scene.collection.objects.link(o);c.materials.append(mat)
    return o

def illum(name,pos,target,power,color,w,h=None):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='RECTANGLE';data.size=w;data.size_y=h or w
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    return o

plaster=map_surface('Limewashed mineral wall','white_plaster_02',(.59,.54,.48),.18,2,.81,.001)
marble=map_surface('Honed pale marble','marble_rock_02',(.39,.35,.32),.62,1.15,.30,.0007)
rug=map_surface('Natural woven wool','poly_wool_herringbone',(.22,.19,.15),.27,.23,.91,.004)
black=surface('Blackened bronze',(.032,.028,.024),.32,.52);solid=surface('Ebony plinth',(.017,.015,.014),.72)
walnut,p=material('Oiled walnut',(.13,.069,.035),.39);n=walnut.node_tree.nodes;l=walnut.node_tree.links
t=n.new('ShaderNodeTexCoord');scale=n.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.inputs[1].default_value=(24,3.2,2);l.new(t.outputs['Object'],scale.inputs[0])
noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=2.5;noise.inputs['Detail'].default_value=4;l.new(scale.outputs[0],noise.inputs[0]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(.036,.018,.011,1);r.color_ramp.elements[1].color=(.20,.105,.063,1);l.new(noise.outputs[0],r.inputs[0]);l.new(r.outputs[0],p.inputs['Base Color'])
ivory=surface('Bone porcelain',(.74,.69,.60),.29);clay=surface('Chestnut stoneware',(.24,.098,.063),.41)
paper=surface('Warm book cloth',(.48,.44,.37),.84);green=surface('Olive leaf',(.09,.13,.046),.57)
lamp,lp=material('Warm opal shade',(1,.76,.45),.28);lp.inputs['Emission Color'].default_value=(1,.69,.42,1);lp.inputs['Emission Strength'].default_value=2.2
metal=surface('Brushed champagne',(.38,.24,.11),.31,.76)
# Stone slabs carry individual offsets, separated by 1.5 mm shadow joints.
for j in range(-3,3):
    for i in range(-3,3):
        box('Marble slab',(i*1.55+(j%2)*.25,j*1.05,-.035),(1.5485,1.0485,.07),marble,.001)
box('Woven living-room rug',(0,-.72,.012),(3.68,2.85,.025),rug,.013)
# The original furniture stands on the same rug datum. No individual part transforms are changed.
for o in list(scene.objects):
    if o.type in ('MESH','CURVE') and o.name.split('_')[0] not in ('Marble slab','Woven living-room rug') and not o.name.startswith(('Marble slab','Woven living-room rug')) and o.parent is None:
        o.location.z+=.025

box('Rear plaster wall',(0,2.68,1.58),(9,.14,3.2),plaster)
box('Window flank',(-4.25,.2,1.58),(.12,5.1,3.2),plaster)
box('Ceiling',(0,-.2,3.13),(9,6.6,.08),plaster)
box('Gallery baseboard',(0,2.56,.06),(8.5,.04,.12),plaster,.005)
# Built-in joinery on the back wall, with working hidden shelf luminaires.
box('Recess in walnut wall',(.56,2.52,1.4),(3.68,.18,2.5),solid,.012)
for x in (-1.26,1.08,2.38):
    box('Vertical walnut stile',(x,2.35,1.42),(.048,.35,2.52),walnut,.005)
for z in (.48,.96,1.48,2.01,2.67):
    box('Walnut shelf',(.56,2.34,z),(3.68,.42,.047),walnut,.005)
    if z>.5:
        box('Recessed light channel',(.56,2.42,z-.031),(3.59,.018,.011),lamp,.001)
        illum('Shelf wash',(.56,2.30,z-.043),(.56,2.57,z-.18),26,(1,.69,.40),3.45,.09)
for i in range(6):
    box('Sideboard door',(-.98+i*.615,2.15,.258),(.607,.105,.435),walnut,.004)
box('Sideboard stone cap',(.56,2.19,.50),(3.75,.50,.045),marble,.006)

# Ribbed cabinetry and individually bound books add small-scale cues.
for i in range(116):
    box('Tambour profile',(-1.26+i*.032,2.091,.263),(.009,.012,.404),walnut,.003)
def books(x,y,z,num,vertical):
    for i in range(num):
        w=rng.uniform(.023,.047);h=rng.uniform(.17,.285);m=rng.choice((clay,paper,ivory,solid))
        if vertical:
            ob=box('Clothbound volume',(x+w/2,y,z+h/2),(w,.15,h),m,.002);x+=w+.002
        else:
            ob=box('Stacked folio',(x,y,z+w/2),(.30,.17,w),m,.002);ob.rotation_euler.z=rng.uniform(-.09,.09);z+=w
for x,z,tall,count in [(-.98,.505,True,7),(.01,1.50,False,3),(1.40,.99,True,5),(.5,.99,True,4),(1.70,2.04,False,3)]:books(x,2.25,z,count,tall)
for x,z,h,rad,m in [(-.45,2.04,.27,.092,ivory),(.78,2.04,.15,.11,clay),(1.87,1.51,.27,.12,ivory),(-.87,1.51,.16,.13,solid),(.22,.51,.32,.135,clay),(2.02,.51,.31,.12,solid)]:
    vessel('Hand-thrown shelf vessel',(x,2.24,z),[(0,.66*rad),(.13*h,rad),(.6*h,rad),(.88*h,.57*rad),(h,.54*rad),(h,.45*rad),(.92*h,.45*rad)],m)
# Recessed ceiling and narrow bronze slots.
box('Rear ceiling pelmet',(0,2.51,2.97),(8.4,.25,.14),walnut,.012)
box('Pelmet light strip',(0,2.39,3.026),(8.2,.025,.016),lamp)
illum('Indirect ceiling glow',(0,2.29,2.99),(0,2.55,3.12),55,(1,.74,.50),7,.06)
for x in (-2.65,1.85):
    box('Recessed ceiling track',(x,.74,3.081),(.047,2.6,.015),black)
    for y in (-.35,.25,.9,1.6):cylinder('Ceiling spot',(x,y,3.069),.018,.011,lamp)
# Full-height right hand glazing and soft, realistically spaced linen pleats.
sheer,sp=material('Voile linen',(.81,.78,.69),.91);nd=sheer.node_tree.nodes;ln=sheer.node_tree.links
mix=nd.new('ShaderNodeMixShader');mix.inputs[0].default_value=.39;ln.new(nd.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1]);ln.new(sp.outputs[0],mix.inputs[2]);ln.new(mix.outputs[0],next(n for n in nd if n.type=='OUTPUT_MATERIAL').inputs[0])
for y in (-2.3,-.7,.9,2.50):box('Slim bronze window mullion',(3.59,y,1.56),(.065,.035,3.08),black)
for segment,(start,end) in enumerate([(-2.5,-.82),(-.81,.90),(.91,2.54)]):
    vs=[];fs=[];count=138
    for i in range(count+1):
        y=start+(end-start)*i/count
        for k in range(4):
            z=.037+k*1.008;x=3.44+.047*math.sin(72*y+.08*k)+.013*math.sin(20*y+k*.11)
            vs.append((x,y,z))
    for i in range(count):
        for k in range(3):
            a=4*i+k;fs.append((a,a+1,a+5,a+4))
    me=bpy.data.meshes.new('Voile');me.from_pydata(vs,[],fs);me.materials.append(sheer);ob=bpy.data.objects.new('Ripple-fold window voile',me);scene.collection.objects.link(ob)
    for f in me.polygons:f.use_smooth=True
# Low designer tables, quiet accessories and a reading lamp.
cylinder('Travertine pedestal',(-.23,-1.19,.17),.28,.27,marble,.78)
cylinder('Travertine tabletop',(-.23,-1.19,.33),.55,.065,marble,.76)
cylinder('Bronze table leg',(.44,-1.01,.24),.075,.43,black)
cylinder('Bronze secondary table',(.44,-1.01,.475),.32,.036,black,.9)
# A slightly open art monograph, its two page blocks bridged by a curved spine.
book_ink=surface('Ink on ivory paper',(.16,.145,.12),.88)
book_pages=surface('Ivory paper edges',(.65,.60,.50),.86)
box('Book cover',(-.23,-1.23,.371),(.41,.26,.009),solid,.004)
for side in (-1,1):
    block=box('Book pages',(-.23+side*.099,-1.23,.386),(.197,.25,.021),book_pages,.002)
    block.rotation_euler.y=side*.035
    for row in range(6):
        box('Printed lines',(-.23+side*.106,-1.305+row*.009,.401),(.108+(row%3)*.012,.0015,.0007),book_ink)
box('Book plate',(-.337,-1.202,.401),(.133,.097,.0008),clay)
vessel('Shallow serving bowl',(.44,-1.00,.494),[(0,.035),(.01,.05),(.045,.11),(.05,.11),(.045,.10),(.018,.036)],clay)
cylinder('Lamp plinth',(-1.70,.03,.055),.18,.095,marble)
cylinder('Lamp stem',(-1.70,.03,.57),.012,1.04,metal)
vessel('Dome table lamp',(-1.70,.03,1.075),[(0,.18),(.017,.18),(.08,.152),(.126,.11),(.15,.035),(.151,0)],lamp)
# Relief canvas built from overlapping paper forms; original art for this room.
box('Oak picture frame',(-2.45,2.53,1.64),(1.22,.055,1.49),walnut,.006)
box('Canvas',(-2.45,2.493,1.64),(1.17,.026,1.44),ivory,.003)
for x,z,sx,sz,mat in [(-2.50,1.68,.32,.47,clay),(-2.38,1.45,.25,.34,solid),(-2.62,1.96,.19,.18,paper)]:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=(x,2.46,z));o=bpy.context.object;o.scale=(sx,.006,sz);o.data.materials.append(mat)
# A few olive branches cast delicate shadows; leaves are curved, tapered simple meshes.
vessel('Floor urn',(-2.75,1.12,0),[(0,.11),(.05,.18),(.25,.22),(.38,.18),(.49,.09),(.50,.08),(.48,.07)],paper)
for b in range(10):
    origin=Vector((-2.75,1.12,.45));tip=origin+Vector((rng.uniform(-.39,.43),rng.uniform(-.21,.28),rng.uniform(.63,1.13)))
    mid=origin.lerp(tip,.56)+Vector((rng.uniform(-.08,.08),0,.06));line('Olive stem',[origin,mid,tip],.0028,walnut)
    for j in range(10):
        u=.22+j*.077;start=origin.lerp(tip,u);d=Vector((rng.uniform(-.07,.07),rng.uniform(-.06,.06),rng.uniform(.015,.07)));end=start+d
        side=Vector((d.y,-d.x,.002)).normalized()*.010;midleaf=(start+end)*.5
        me=bpy.data.meshes.new('Olive leaf');me.from_pydata([start,midleaf+side,midleaf+Vector((0,0,.004)),end,midleaf-side],[],[(0,1,2),(1,3,2),(3,4,2),(4,0,2)]);me.materials.append(green)
        o=bpy.data.objects.new('Olive leaf',me);scene.collection.objects.link(o)
scene.world=bpy.data.worlds.new('Daylight');scene.world.use_nodes=True
bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.69,.78,.92,1);bg.inputs[1].default_value=.18
illum('Broad right window',(3.75,-.15,2.1),(0,.0,.54),660,(1,.95,.87),3.55,2.65)
illum('Front soft daylight',(-1.3,-3.25,2.52),(0,.40,.67),95,(.84,.91,1),3.5,2)
bpy.ops.object.light_add(type='SUN',location=(4,-2,5));sun=bpy.context.object;sun.data.energy=1.45;sun.data.angle=.12;sun.data.color=(1,.865,.67);sun.rotation_euler=Vector((-1,.38,-.67)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(-1.08,-5.65,1.55));camera=bpy.context.object;camera.rotation_euler=(Vector((.20,.40,1.18))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.lens=33;scene.camera=camera
scene.render.engine='CYCLES';gpu(scene);proof='--proof' in sys.argv
scene.cycles.samples=10 if proof else 86;scene.cycles.use_denoising=True;scene.cycles.max_bounces=7;scene.cycles.transparent_max_bounces=8
scene.render.resolution_x=1600;scene.render.resolution_y=1000;scene.render.resolution_percentage=45 if proof else 100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-.32;scene.render.film_transparent=False;scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=92
scene.render.use_sequencer=False;scene.use_nodes=False
out=(Path(tempfile.gettempdir())/'mark-arc-villa-proof.webp') if proof else (WEB/'showroom-renders/wow-sofa-villa.webp')
scene.render.filepath=str(out);bpy.ops.render.render(write_still=True);print('VILLA RENDER',out,flush=True)
