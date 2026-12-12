"""Workwear, placement and animation for the original factory scene, in metres.
Licensed source anatomy is documented in assets/cad-factory/SOURCES.md."""
from pathlib import Path
from math import sin, cos, pi, sqrt, radians, atan2, exp
import hashlib
import os
import tempfile
import urllib.request

import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

FEMALE_URL = 'https://www.innerscene.com/api/library/amara-3d-person-standing-office-2a16c294/download'
FEMALE_SHA = '1ab2cc1ef30faa3018ac4dd7389e49bd491757299ccc4002911ae871db71cc51'

def female_reference():
    path=Path(os.getenv('MARK_FACTORY_AMARA_GLB',Path(tempfile.gettempdir())/'mark591-amara.glb'))
    if not path.is_file():
        req=urllib.request.Request(FEMALE_URL,headers={'User-Agent':'Mark-Robot/FactoryAssetBuilder'})
        raw=urllib.request.urlopen(req,timeout=60).read()
        if hashlib.sha256(raw).hexdigest()!=FEMALE_SHA:
            raise ValueError('Amara source checksum changed')
        path.write_bytes(raw)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=FEMALE_SHA:
        raise ValueError('Amara source checksum mismatch')
    return path

def wearable_mesh(ob,sex,role):
    me=ob.data.copy()
    me.transform(ob.matrix_world)
    bm=bmesh.new();bm.from_mesh(me)
    if role=='trousers':
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000012)
        unseen=set(bm.verts)
        while unseen:
            todo=[unseen.pop()];island=[]
            while todo:
                v=todo.pop();island.append(v)
                for e in v.link_edges:
                    other=e.other_vert(v)
                    if other in unseen:unseen.remove(other);todo.append(other)
            if min(v.co.z for v in island)>.3:
                bmesh.ops.delete(bm,geom=island,context='VERTS')
        # Under the vest hem, avoid a competing waistband peeking through on bends.
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>.901],context='VERTS')
        for v in bm.verts:
            amount=min(1,max(0,(v.co.z-.805)/.096))
            v.co.x*=1-.11*amount;v.co.y*=1-.17*amount
    if role.startswith('hand'):
        sign=-1 if role.endswith('left') else 1
        if sex=='m':
            z=.885; wrist=Vector((-.270 if sign<0 else .230,-.057 if sign<0 else -.072,z))
        else:
            z=.847; wrist=Vector((-.197 if sign<0 else .238,-.106 if sign<0 else -.100,z))
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>z or v.co.z<z-.199 or sign*v.co.x<.125],context='VERTS')
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000012)
        unseen=set(bm.verts); patches=[]
        while unseen:
            todo=[unseen.pop()];patch=[]
            while todo:
                v=todo.pop();patch.append(v)
                for e in v.link_edges:
                    other=e.other_vert(v)
                    if other in unseen:unseen.remove(other);todo.append(other)
            patches.append(patch)
        keep=max(patches,key=lambda patch:len(patch))
        bmesh.ops.delete(bm,geom=[v for patch in patches if patch is not keep for v in patch],context='VERTS')
        for v in bm.verts:v.co-=wrist
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000012)
    bm.to_mesh(me);bm.free()
    temp=bpy.data.objects.new('source-workwear-'+role,me)
    bpy.context.scene.collection.objects.link(temp)
    mod=temp.modifiers.new('Deck geometry','DECIMATE')
    budget=1350 if role in ('trousers','boots') else 920
    mod.ratio=min(1,budget/max(1,len(me.polygons)))
    mod.use_collapse_triangulate=True
    bpy.context.view_layer.objects.active=temp
    bpy.ops.object.modifier_apply(modifier=mod.name)
    result=temp.data
    bpy.data.objects.remove(temp,do_unlink=True)
    return result

def dark_workwear_mesh(ob,role,directory):
    mesh=wearable_mesh(ob,'m',role)
    source=ob.data.materials[0]
    shader=next(n for n in source.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    im=shader.inputs['Base Color'].links[0].from_node.image
    image=im.copy();image.scale(512,512)
    data=np.empty(512*512*4,dtype='float32');image.pixels.foreach_get(data)
    rgba=data.reshape(512,512,4)
    value=np.mean(rgba[:,:,:3],axis=2)
    if role=='trousers': tones=.075+value*.215; tint=(.98,.98,1.)
    else: tones=.045+value*.28; tint=(1.,.99,.97)
    srgb=np.clip(tones[:,:,None]*np.array(tint),0,1)
    rgba[:,:,:3]=np.where(srgb<=.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)
    rgba[:,:,3]=1
    tex=bpy.data.images.new('worker-'+role+'-weave',512,512,alpha=False,float_buffer=True)
    tex.pixels.foreach_set(rgba.ravel());tex.file_format='JPEG';tex.filepath_raw=str(directory/(role+'.jpg'));tex.save()
    color=bpy.data.images.load(tex.filepath_raw);color.pack()
    mat=mats['worker-'+('charcoal' if role=='trousers' else 'boot')]
    node=mat.node_tree.nodes.new('ShaderNodeTexImage');node.image=color
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.clear();mesh.materials.append(mat)
    return mesh

def heads(path, sex, directory):
    """Bake the stationary head, brows and gaze. All invisible body geometry is removed."""
    prior=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    imported=set(bpy.data.objects)-prior
    male=sex=='m'
    cx,cy,base=(-.030,-.046,1.510) if male else (.038,-.024,1.415)
    dz=0 if male else .104
    templates=[]
    prepared_images={}
    garments={}
    source_body=next(o for o in imported if o.name in ('man_body','woman_body'))
    for hand in ('hand-left','hand-right'):
        garments[hand]=wearable_mesh(source_body,sex,hand)
    if male:
        garments['trousers']=dark_workwear_mesh(next(o for o in imported if 'casualsuit05' in o.name),'trousers',directory)
        garments['boots']=dark_workwear_mesh(next(o for o in imported if 'shoes01' in o.name),'boots',directory)
    for ob in sorted(imported,key=lambda obj:obj.name):
        if ob.type!='MESH': continue
        name=ob.name.lower()
        key=next((word for word in ('eyebrow','eyelashes','high-poly','short01') if word in name),None)
        if not key and name not in ('man_body','woman_body'):continue
        role=key or 'face'
        mesh=ob.data.copy()
        mesh.transform(ob.matrix_world)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        if role=='face':
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<base or (v.co.z<base+.051 and (abs(v.co.x-cx)>.078 or v.co.y-cy>.084))],context='VERTS')
        elif role=='high-poly':
            # Both MakeHuman eye maps use a small lower-right island for the
            # corneal shell. One source exports it opaque, hiding the iris.
            uv=bm.loops.layers.uv.active
            shell=[f for f in bm.faces if all(l[uv].uv.x>.84 and l[uv].uv.y<.16 for l in f.loops)]
            bmesh.ops.delete(bm,geom=shell,context='FACES')
        # glTF has split vertices at UV seams. Simplifying unwelded triangles tears the face.
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000012)
        for v in bm.verts: v.co += Vector((-cx,-cy,dz))
        bm.to_mesh(mesh)
        bm.free()
        obj=bpy.data.objects.new('source-'+sex+role,mesh)
        bpy.context.scene.collection.objects.link(obj)
        budget={'face':4200,'eyebrow':150,'eyelashes':126,'high-poly':360,'short01':850}[role]
        if len(mesh.polygons)>budget:
            mod=obj.modifiers.new('Mobile silhouette','DECIMATE')
            mod.ratio=budget/len(mesh.polygons)
            mod.use_collapse_triangulate=True
            bpy.context.view_layer.objects.active=obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
        mesh=obj.data
        for m in mesh.materials:
            if m.name.startswith('worker-'): continue
            m.name='worker-'+sex+'-'+role+'-'+m.name
            bs=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if bs:
                bs.inputs['Roughness'].default_value={'face':.65,'high-poly':.26,'short01':.78}.get(role,.55)
                if bs.inputs['Normal'].is_linked:
                    m.node_tree.links.remove(bs.inputs['Normal'].links[0])
                # Only color and coverage need to be embedded at mobile resolution.
            for node in m.node_tree.nodes:
                if node.type!='TEX_IMAGE' or not node.image:continue
                im=node.image
                original_id=im.as_pointer()
                if original_id in prepared_images:
                    node.image=prepared_images[original_id]
                    continue
                if im.name.startswith('worker-'):continue
                diffuse=bs and bs.inputs['Base Color'].is_linked and bs.inputs['Base Color'].links[0].from_node==node
                im.name='worker-'+sex+'-'+role+'-'+str(len(prepared_images))
                limit=1024 if role=='face' and diffuse else 384
                w,h=im.size
                if min(w,h)<1:continue
                if max(w,h)>limit:
                    im.scale(max(1,int(w*limit/max(w,h))),max(1,int(h*limit/max(w,h))))
                if role=='face' and diffuse and not male:
                    # A warm fair complexion on the face and the hands. Use a
                    # soft highlight roll-off to preserve the original detail.
                    pixels=np.empty(len(im.pixels),dtype='float32')
                    im.pixels.foreach_get(pixels)
                    rgb=pixels.reshape(-1,4)[:,:3]
                    lit=rgb**.58 * (1.62,1.70,1.61)
                    rgb[:]=lit/(1+.29*lit)
                    im.pixels.foreach_set(pixels)
                if role=='high-poly' and diffuse:
                    # Keep the iris readable in the ambient-only mobile viewer.
                    w,h=im.size
                    pixels=np.empty(w*h*4,dtype='float32')
                    im.pixels.foreach_get(pixels)
                    rgb=pixels.reshape(h,w,4)[:,:,:3]
                    yy,xx=np.mgrid[:h,:w]
                    for center in (.294,.706):
                        u,v=xx/w-center,yy/h-center
                        iris=np.exp(-((u*u+v*v)/.010)**3)
                        glint=np.exp(-((u+.041)**2+(v-.039)**2)/.00030)
                        rgb[:]=np.clip(rgb*(1+.45*iris[:,:,None])+.75*glint[:,:,None],0,1)
                    im.pixels.foreach_set(pixels)
                if role in ('eyebrow','short01') and diffuse:
                    # Recover fine hair coverage lost at the mobile texture size.
                    pixels=np.empty(len(im.pixels),dtype='float32')
                    im.pixels.foreach_get(pixels)
                    rgba=pixels.reshape(-1,4)
                    rgba[:,3]=np.minimum(1,rgba[:,3]*(1.50 if role=='eyebrow' else 1.25))
                    if role=='eyebrow':
                        rgba[:,:3]=rgba[:,:3]*.68+(.060,.036,.023)
                    im.pixels.foreach_set(pixels)
                alpha=(role!='face')
                im.file_format='PNG' if alpha else 'JPEG'
                im.filepath_raw=str(directory/(im.name.replace('/','-')+('.png' if alpha else '.jpg')))
                im.save()
                baked=bpy.data.images.load(im.filepath_raw,check_existing=False)
                baked.name=im.name+' mobile'
                baked.pack()
                prepared_images[original_id]=baked
                node.image=baked
            if role=='face' and bs:
                tree=m.node_tree
                tone=tree.nodes.new('ShaderNodeVertexColor')
                tone.layer_name='Complexion'
                mix=tree.nodes.new('ShaderNodeMixRGB')
                mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
                tree.links.new(bs.inputs['Base Color'].links[0].from_socket,mix.inputs[1])
                tree.links.new(tone.outputs['Color'],mix.inputs[2])
                tree.links.new(mix.outputs[0],bs.inputs['Base Color'])
        templates.append((role,mesh))
        bpy.data.objects.remove(obj,do_unlink=True)
    for ob in imported:
        bpy.data.objects.remove(ob,do_unlink=True)
    return templates,garments

def add_team(api,directory):
    global Batch, mats
    Batch=api['Batch']
    mats=api['MATERIALS']
    palette={
        'vest':('25262a',.83), 'cuffs':('20232a',.87), 'navy':('232c40',.89),
        'charcoal':('34353a',.90),'pocket':('303135',.84),'welt':('1a1b1f',.71),
        'trousers-seam':('44454a',.84),'reflector':('9d9da1',.53),
        'boot':('222323',.52),'sole':('292929',.83),'hardware':('777a7c',.40),
        'line':('37393d',.90),'scarf-navy':('303b4d',.93),'scarf-stone':('6c6460',.93),
        'muff':('635140',.72),
        'screen':('64878c',.43),'paper':('d0d3c5',.93),'tool':('6c8382',.52),
    }
    for key,(color,roughness) in palette.items():
        api['material']('worker-'+key,color,roughness,.48 if key=='hardware' else 0)
    vest_fabric(api,directory)
    for key in ('vest','cuffs','navy','charcoal','pocket','scarf-navy','scarf-stone'):
        sh=mats['worker-'+key].node_tree.nodes.get('Principled BSDF')
        sh.inputs['Specular IOR Level'].default_value=.19
    logo_material(api,directory)
    male,male_garments=heads(api['ROOT']/'assets/cad-people/scale-person-face.glb','m',directory)
    female,female_garments=heads(female_reference(),'f',directory)
    for description in TEAM:
        make_worker(*description, male if description[2]=='m' else female, male_garments if description[2]=='m' else {**male_garments,**female_garments})
    # Importers can introduce unrelated scene frame ranges.
    bpy.context.scene.frame_start=1; bpy.context.scene.frame_end=121
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_set(1)

def vest_fabric(api,directory):
    # Reproject only the front and rear fabric from the owner's supplied uniform sheet.
    # The small locally packaged map makes subsequent workshop builds independent of Downloads.
    target=api['OUT']/'wow-uniform-vest.jpg'
    if not target.is_file():
        original=Path(os.environ.get('MARK_FACTORY_UNIFORM_REFERENCE',Path.home()/'Downloads'/'WOW FURNITURE Üniforma Modeli.png'))
        photo=bpy.data.images.load(str(original))
        W,H=photo.size; samples=np.empty(W*H*4,dtype='float32')
        photo.pixels.foreach_get(samples)
        source=samples.reshape(H,W,4)[::-1]
        n=512;yy,xx=np.mgrid[0:n,0:n]; yy=yy/(n-1); xx=xx/(n-1)
        fields=[]
        for front in (True,False):
            rows=[152,169,191,224,263,308,358,398,405]
            left=[105,90,70,69,67,66,68,73,76] if front else [566,548,534,532,532,530,529,533,535]
            right=[181,195,216,216,218,219,220,216,210] if front else [645,666,680,680,681,680,682,679,677]
            y=rows[0]+(rows[-1]-rows[0])*yy
            x=np.interp(y,rows,left)+xx*(np.interp(y,rows,right)-np.interp(y,rows,left))
            # Project's actual white logo is reapplied as isolated curved embroidery.
            if front:
                masked=(x>159)&(x<211)&(y>209)&(y<247)
                x=np.where(masked,2*142-x,x)
            else:
                mask=(x>573)&(x<664)&(y>185)&(y<228)
                x=np.where(mask,547+(x%18),x)
            fields.append(source[np.clip(np.rint(y*H/817).astype(int),0,H-1),np.clip(np.rint(x*W/747).astype(int),0,W-1),:3])
        srgb=np.concatenate(fields,axis=1)[::-1]
        lin=np.where(srgb<=.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)
        pixels=np.concatenate([lin,np.ones((*lin.shape[:2],1))],axis=2).astype('float32')
        img=bpy.data.images.new('Original WOW uniform textile',n*2,n,alpha=False,float_buffer=True)
        img.pixels.foreach_set(pixels.ravel());img.file_format='JPEG';img.filepath_raw=str(target);img.save()
    image=bpy.data.images.load(str(target));image.pack()
    mat=mats['worker-vest'];nodes=mat.node_tree.nodes
    node=nodes.new('ShaderNodeTexImage');node.image=image;node.extension='EXTEND'
    mat.node_tree.links.new(node.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])

def dress_uv(body):
    mesh=body.data;vx=mesh.uv_layers.new(name='Fabric')
    for p in mesh.polygons:
        if mesh.materials[p.material_index].name!='worker-vest':continue
        front=p.center.y<0
        for i in p.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            rx=float(np.interp(z,[v[0] for v in VEST],[v[1] for v in VEST]))
            u=max(0,min(1,(x/rx*(1 if front else -1)+1)/2))
            v=max(0,min(1,(z-.87)/.620))
            vx.data[i].uv=((u*.995+.0025)*.5+(0 if front else .5),v)

def logo_material(api,directory):
    # Invert the project's own wordmark into isolated white garment embroidery.
    src=bpy.data.images.load(str(api['ROOT']/'assets/wow-furniture-logo.png'))
    src.scale(384,150)
    raw=np.empty(384*150*4,dtype='float32')
    src.pixels.foreach_get(raw)
    px=raw.reshape((150,384,4))
    alpha=np.clip((1-np.mean(px[:,:,:3],axis=2))/.92,0,1)*px[:,:,3]
    rgb=np.ones_like(px)
    rgb[:,:,:3]=.89
    rgb[:,:,3]=alpha
    im=bpy.data.images.new('worker-WOW-stitch',width=384,height=150,alpha=True)
    rgba=rgb.astype('float32')
    im.pixels.foreach_set(rgba.ravel())
    im.file_format='PNG'; im.filepath_raw=str(directory/'wow-stitch.png'); im.save()
    tex=bpy.data.images.load(im.filepath_raw);tex.pack()
    api['material']('worker-WOW-embroidery','eeeeec',.83)
    mat=mats['worker-WOW-embroidery']; nodes=mat.node_tree.nodes
    sh=nodes.get('Principled BSDF'); node=nodes.new('ShaderNodeTexImage');node.image=tex
    mat.node_tree.links.new(node.outputs['Alpha'],sh.inputs['Alpha'])
    mat.surface_render_method='DITHERED'
    return mat

# Local coordinates of each worker. Front is -Y; feet remain planted.
# Each pose uses shoulder, elbow and hand targets tailored to that workstation.
TEAM=[
    ('stock','Receiving','m',(-9.56,1.34),27,1.02,-.035,False),
    ('router','Operator','m',(9.33,1.17),170,1.045,.018,True),
    ('assembly','Fitter','m',(3.62,-3.76),158,.995,-.020,False),
    ('quality','Inspector','f',(-1.96,-3.74),173,.94,.032,False),
    ('pack','Dispatch','f',(-6.40,-2.85),-83,.97,-.007,False),
]


def mesh_node(batch, parent, pivot=(0,0,0)):
    # Bake geometry relative to its articulated joint while preserving local axes.
    batch.v=[tuple(Vector(v)-Vector(pivot)) for v in batch.v]
    obj=batch.commit()
    obj.parent=parent; obj.location=pivot
    if 'station' in obj:del obj['station']
    return obj

def empty(name,parent=None):
    ob=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent=parent
    return ob

def solid(b,rings,mat,closed=True):
    count=len(rings[0]);verts=[tuple(v) for ring in rings for v in ring]
    faces=[]
    if closed: faces.append(tuple(reversed(range(count))))
    for i in range(len(rings)-1):
        for j in range(count):
            k=(j+1)%count
            faces.append((i*count+j,i*count+k,(i+1)*count+k,(i+1)*count+j))
    if closed:faces.append(tuple((len(rings)-1)*count+j for j in range(count)))
    b.add(verts,faces,'worker-'+mat,range(len(faces)))

def ring(cx,cy,z,rx,ry,n=24,fold=0):
    return [(cx+rx*(1+fold*cos(5*a))*sin(a),cy-ry*(1+fold*cos(5*a))*cos(a),z)
            for a in (i*2*pi/n for i in range(n))]

def limb(b,start,end,radii,mat,n=14,flatten=.84):
    p,q=Vector(start),Vector(end);d=(q-p).normalized()
    u=Vector((1,0,0));u-=d*d.dot(u)
    if u.length<.05:
        u=Vector((0,1,0));u-=d*d.dot(u)
    u.normalize();v=d.cross(u).normalized()
    layers=[]
    for k,(fraction,r) in enumerate(radii):
        centre=p.lerp(q,fraction)
        layers.append([centre+(u*cos(a)+v*sin(a)*flatten)*r*(1+.018*cos(3*a+.4*k)) for a in (i*2*pi/n for i in range(n))])
    solid(b,layers,mat)

def ellipsoid(b,c,rx,ry,rz,mat,n=14):
    x,y,z=c
    solid(b,[ring(x,y,z+rz*sin(a),rx*cos(a),ry*cos(a),n) for a in (-1.48,-1.18,-.8,-.39,0,.39,.8,1.18,1.48)],mat)

def stitch(b,points,r,mat):
    for a,c in zip(points,points[1:]):
        if (Vector(a)-Vector(c)).length>.0005:
            b.rod(a,c,r,'worker-'+mat,6)

VEST=[(.87,.166,.119),(.884,.173,.125),(.906,.175,.126),(.941,.165,.116),
       (1.001,.171,.127),(1.084,.179,.136),(1.10,.172,.129),(1.118,.180,.137),
       (1.194,.195,.147),(1.254,.202,.146),(1.270,.197,.139),(1.288,.203,.148),
       (1.360,.211,.150),(1.407,.219,.138),(1.432,.214,.124),(1.462,.172,.103),
       (1.485,.103,.089),(1.490,.089,.082)]
def torso_surface(x,z,front):
    layer=next(((a,b) for a,b in zip(VEST,VEST[1:]) if a[0]<=z<=b[0]),(VEST[-1],VEST[-1]))
    a,b=layer; t=(z-a[0])/(b[0]-a[0]) if b[0]!=a[0] else 0
    rx=a[1]+(b[1]-a[1])*t;ry=a[2]+(b[2]-a[2])*t
    return (-1 if front else 1)*ry*sqrt(max(.01,1-(x/rx)**2))

def logo_patch(name,parent,grid,width,height,flip=False):
    # A curved patch follows the garment instead of hovering as a flat billboard.
    verts=[];uv=[];quads=[];nu,nv=10,4
    for j in range(nv+1):
        for i in range(nu+1):
            u=i/nu;v=j/nv
            verts.append(grid((u-.5)*width,(v-.5)*height))
            uv.append((1-u if flip else u,v))
    for j in range(nv):
        for i in range(nu):
            k=j*(nu+1)+i;quads.append((k,k+1,k+nu+2,k+nu+1))
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],quads);me.update()
    me.materials.append(mats['worker-WOW-embroidery'])
    layer=me.uv_layers.new()
    for face in me.polygons:
        for i in face.loop_indices:layer.data[i].uv=uv[me.loops[i].vertex_index]
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);o.parent=parent
    return o

def back_or_chest(parent,name,front):
    cx,z,w=(.106,1.326,.084) if front else (0,1.352,.205)
    def surface(dx,dz):
        x=cx+dx; zz=z+dz
        return x,torso_surface(x,zz,front)+(-.0038 if front else .0038),zz
    return logo_patch(name,parent,surface,w,w*.39,not front)

def trousers_and_vest(b,shift):
    solid(b,[ring(0,0,z,rx,ry,28,.005) for z,rx,ry in VEST],'vest')
    solid(b,[ring(0,0,z,rx,ry,26) for z,rx,ry in [(1.454,.115,.096),(1.479,.102,.092),(1.522,.094,.088),(1.530,.092,.087)]],'cuffs')
    # Segmented quilting and raised welt on either side of the central zip.
    for z in (1.102,1.271):
        for front in (True,False):
            path=[(x,torso_surface(x,z,front)+(-.001 if front else .001),z+.002*cos(14*x)) for x in np.linspace(-.169,.169,25)]
            stitch(b,path,.0016,'welt')
    for x in (-.007,.007):
        stitch(b,[(x,torso_surface(x,z,True)-.0015,z) for z,_,_ in VEST if z<1.47],.0023,'welt')
    b.rod((0,-.096,1.464),(0,-.094,1.491),.0038,'worker-hardware',7)
    for side in (-1,1):
        # Hand-warmer pockets with beveled cuff, separate pull and seam.
        x1,x2=side*.084,side*.144
        path=[(x,torso_surface(x,z,True)-.004,z) for x,z in zip(np.linspace(x1,x2,6),np.linspace(.965,1.068,6))]
        stitch(b,path,.0038,'welt')
        x,y,z=path[-1]; b.rod((x,y,z),(x,y-.004,z-.024),.0027,'worker-hardware',6)
    for s in (-1,1):
        # Cargo pocket, outer flap and reflective tab consistent with supplied uniform.
        x=s*.17-.010
        b.box(x,.019,.571,.022,.123,.153,'worker-pocket',.008)
        b.box(x+s*.010,.019,.687,.018,.132,.044,'worker-charcoal',.004)
        b.box(x+s*.019,.021,.692,.003,.104,.012,'worker-reflector')


def scarf(b,material_name):
    # The sewn edge sits in front of the temples and covers both ears. Tuck
    # the lower courses under the collar so the head can turn independently.
    rows=[(1.469,.073,.067,0),(1.522,.076,.068,0),(1.544,.082,.091,0),
          (1.561,.095,.127,.30),(1.596,.098,.131,.54),(1.645,.098,.134,.65),
          (1.691,.098,.137,.61),(1.710,.098,.138,.47),(1.722,.094,.135,.28),
          (1.729,.092,.132,0),(1.749,.087,.124,0),(1.764,.078,.110,0),
          (1.776,.064,.095,0),(1.785,.047,.074,0),(1.791,.012,.028,0)]
    verts=[];faces=[];edges=[[],[]];steps=32
    for z,rx,ry,ap in rows:
        for j in range(steps+1):
            a=ap+(2*pi-2*ap)*j/steps
            fold=.005*sin(a*5+30*z)*max(0,min(1,(1.68-z)/.12))
            x=(rx+fold)*sin(a); y=.006-(ry+fold)*cos(a)
            if material_name=='scarf-stone':
                z_shift=.007*sin(2*a)*exp(-((z-1.715)/.023)**2)
            else:
                z_shift=0
            if a>1.55 and a<4.7:y+=.007*cos(4*a+.22*z)
            v=(x,y,z+z_shift);verts.append(v)
            if j==0:edges[0].append(v)
            if j==steps:edges[1].append(v)
    for i in range(len(rows)-1):
        for j in range(steps):
            k=i*(steps+1)+j;faces.append((k,k+1,k+steps+2,k+steps+1))
    faces.append(tuple(range(len(verts)-steps-1,len(verts)-1)))
    b.add(verts,faces,'worker-'+material_name,range(len(faces)))
    for edge in edges:stitch(b,edge[2:10],.0026,material_name)
    for k in (0,1):
        a=1.24+.17*k
        path=[(rx*sin(a+.13*i),.007-ry*cos(a+.13*i),z) for i,(z,rx,ry,_) in enumerate(rows[1:8])]
        stitch(b,path,.0021,material_name)

POSES={
    'stock':[((-.258,-.091,1.156),(-.145,-.327,1.187)),((.240,-.128,1.140),(.108,-.344,1.202))],
    'router':[((-.255,-.071,1.144),(-.186,-.204,1.012)),((.230,-.192,1.210),(.077,-.438,1.264))],
    'assembly':[((-.25,-.183,1.182),(-.091,-.392,.989)),((.238,-.169,1.200),(.107,-.397,1.075))],
    'quality':[((-.245,-.163,1.190),(-.108,-.375,1.066)),((.225,-.144,1.204),(.083,-.398,1.114))],
    'pack':[((-.235,-.101,1.143),(-.125,-.267,1.008)),((.251,-.084,1.146),(.197,-.312,1.054))],
}
def pointer(obj,axis,amplitude,angle,phase):
    # Repeated five-second keyed action, hands move between a specific pair of work targets.
    base=obj.rotation_euler.copy()
    for i in range(9):
        frame=1+i*15
        t=2*pi*i/8+phase
        obj.rotation_euler=base.copy()
        obj.rotation_euler[axis]+=radians(angle+amplitude*cos(t))
        obj.keyframe_insert(data_path='rotation_euler',frame=frame,group='Task')

# Linear skin tint, jaw width, chin length, bridge depth, malar fullness
# and beard density. Dimensions are metres except the width and density ratios.
PORTRAITS={
    'stock':   ((1.,.93,.86), .10,.003,.004, .001,.48),
    'router':  ((.96,.85,.77),-.04,-.003,-.002,.003,0),
    'assembly':((.87,.73,.63), .15,.005,.002,-.002,.79),
    'quality': ((1.,.91,.96),-.13,.004,.004,-.002,0),
    'pack':    ((.91,.79,.81), .13,-.003,-.002,.004,0),
}

def portrait(mesh,job):
    mesh=mesh.copy()
    mesh.name='worker-'+job+'-portrait'
    tint,jaw,chin,nose,cheek,beard=PORTRAITS[job]
    scarfed=job in ('quality','pack')
    # The two captured heads turn in opposite directions at the neck.
    mouth_x,mouth_z=(-.010,1.604) if scarfed else (.010,1.600)
    lift={'quality':.0066,'pack':.006,'stock':.0042,'router':.0037,'assembly':.0047}[job]
    colors=mesh.color_attributes.new(name='Complexion',type='BYTE_COLOR',domain='POINT')
    for v in mesh.vertices:
        x,y,z=v.co
        side=abs(x)
        front=max(0,min(1,(-y-.015)/.055))
        # Preserve registration with the eyes, brows and hair at the temples.
        jaw_weight=exp(-((z-1.59)/.034)**2)*front
        v.co.x+=x*jaw*jaw_weight
        v.co.z-=chin*exp(-((z-1.57)/.023)**2)*front
        v.co.y-=front*(nose*exp(-(x/.015)**2-((z-1.632)/.016)**2)
                      +cheek*exp(-((side-.046)/.021)**2-((z-1.631)/.014)**2))
        # Lift both sides of the lip seam together with the adjoining cheek.
        lateral=abs(x-mouth_x)
        corner=front*exp(-((lateral-.026)/.016)**2-((z-mouth_z)/.020)**2)
        v.co.z+=lift*corner
        v.co.x+=(x-mouth_x)*.054*corner
        v.co.y-=.0015*front*exp(-((lateral-.035)/.019)**2-((z-1.628)/.016)**2)
        if job=='pack':
            v.co.x*=1-.14*front*exp(-((z-1.626)/.013)**2-(side/.023)**4)
        collar=max(0,min(1,(1.55-z)/.038))
        v.co.x*=1-.29*collar
        v.co.y*=1-.27*collar
        line=1.585+.042*(side/.062)**2
        stubble=max(0,min(1,(line-z)/.012))*max(0,min(1,(z-1.545)/.018))
        upper_lip=exp(-((z-1.605)/.005)**2-(lateral/.025)**4)
        shade=1-beard*front*max(stubble,upper_lip)
        r,g,b=tint
        if scarfed:
            # Restore natural lip and cheek contrast lost in the atlas lift.
            lip=front*exp(-((z-1.603)/.009)**4-(lateral/.023)**4)
            blush=front*exp(-((z-1.635)/.018)**2-((side-.042)/.018)**2)
            r*=1-.16*lip
            g*=1-.48*lip-.15*blush
            b*=1-.40*lip-.10*blush
        else:
            # Darken only the scalp underneath the cropped hair cards.
            root=1.711+.035*front
            shade*=1-.96*max(0,min(1,(z-root)/.014))
        colors.data[v.index].color=(r*shade,g*shade,b*shade,1)
    mesh.update()
    return mesh

def arm(root,name,job,r,phase,hands):
    sign=-1 if r==0 else 1
    shoulder=Vector((sign*.192,0,1.421))
    elbow,wrist=[Vector(v) for v in POSES[job][r]]
    delta=(wrist-elbow).normalized()
    upper=Batch(name+'-upper',(0,0))
    limb(upper,shoulder,elbow,[(-.14,.024),(-.10,.049),(-.04,.071),(0,.079),(.14,.083),(.32,.077),(.55,.070),(.67,.069),(.72,.066),(.78,.070),(.84,.061),(.91,.057),(.96,.063),(1,.062)],'navy')
    upper_node=mesh_node(upper,root,shoulder)
    # Sleeve embroidery is mapped to the outer arm at its real position.
    centre=shoulder.lerp(elbow,.41);centre.x+=sign*.076
    def outward(u,v):
        return tuple(centre-shoulder+Vector((sign*(-u*u*1.7),u*sign,v)))
    logo_patch(name+'-sleeve-wordmark',upper_node,outward,.077,.030,sign<0)
    fore=Batch(name+'-fore',(0,0))
    limb(fore,elbow,wrist,[(0,.064),(.15,.067),(.33,.065),(.45,.060),(.49,.056),(.53,.059),(.65,.055),(.70,.049),(.75,.052),(.8,.044),(.85,.048),(.93,.045),(1,.037)],'navy')
    limb(fore,elbow.lerp(wrist,.86),wrist+delta*.004,[(0,.046),(.86,.041),(1,.040)],'cuffs')
    palm_tip=wrist+delta*.075
    if r==1 and job in ('assembly','pack'):
        p=palm_tip
        if job=='assembly':
            fore.box(p.x,p.y,p.z-.051,.047,.055,.097,'worker-tool',.006)
            fore.box(p.x,p.y-.016,p.z-.067,.065,.080,.042,'worker-sole',.005)
            fore.box(p.x,p.y-.039,p.z+.021,.059,.129,.064,'worker-tool',.009)
            fore.rod((p.x,p.y-.100,p.z+.049),(p.x,p.y-.138,p.z+.049),.013,'worker-hardware',10)
        else:
            fore.box(p.x,p.y,p.z-.016,.044,.065,.075,'worker-sole',.005)
            fore.box(p.x,p.y-.032,p.z+.035,.059,.101,.039,'worker-tool',.006)
            fore.box(p.x,p.y-.079,p.z+.045,.035,.016,.015,'worker-screen',.002)
    if job=='stock' and r==0:
        p=palm_tip
        fore.box(p.x+.093,p.y,p.z-.013,.232,.157,.012,'worker-sole',.004)
        fore.box(p.x+.093,p.y,p.z-.0005,.213,.138,.002,'worker-paper')
        for j in range(4):
            fore.mark(p.x+.087,p.y-.044+j*.025,p.z+.002,.159,.003,'worker-line')
    if job=='quality' and r==0:
        p=palm_tip
        fore.rod((p.x-.004,p.y-.023,p.z+.005),(p.x+.185,p.y-.016,p.z+.005),.0058,'worker-hardware',8)
        for dx in (.035,.142):fore.rod((p.x+dx,p.y-.019,p.z+.005),(p.x+dx,p.y-.054,p.z+.005),.004,'worker-hardware',8)
    fo=mesh_node(fore,upper_node,elbow)
    fo.location=elbow-shoulder
    handmesh=hands['hand-left' if r==0 else 'hand-right'].copy()
    colors=handmesh.color_attributes.new(name='Complexion',type='BYTE_COLOR',domain='POINT')
    for color in colors.data:color.color=(*PORTRAITS[job][0],1)
    hand=bpy.data.objects.new(name+'-hand',handmesh)
    bpy.context.scene.collection.objects.link(hand);hand.parent=fo
    hand.location=wrist-elbow
    palm_rest=Vector((0,0,-1))
    hand.rotation_mode='QUATERNION';hand.rotation_quaternion=palm_rest.rotation_difference(delta)
    amplitude={'stock':(1.2,5.0),'router':(2,5),'assembly':(2.5,6),'quality':(3,4.5),'pack':(2.0,8.0)}[job][r]
    pointer(fo,0,amplitude,0,phase+.55*r)
    if job=='assembly' and r==1:pointer(upper_node,1,2.5,0,phase)
    return fo

def make_worker(job,task,sex,pos,angle,height,shift,earwear,templates,garments):
    root=empty('worker-'+job)
    root.location=(*pos,0);root.rotation_euler.z=radians(angle)
    root.scale=(height*(1.035+shift),height,height)
    root['worker_id']='wow-'+job
    root['station']=job;root['task']=task
    root['uniform']='WOW Furniture';root['headwear']='fitted hijab' if sex=='f' else 'workwear'
    body=Batch('worker-'+job+'-uniform',(0,0))
    trousers_and_vest(body,shift);uniform=mesh_node(body,root);dress_uv(uniform)
    for key in ('trousers','boots'):
        obj=bpy.data.objects.new('worker-'+job+'-'+key,garments[key]);bpy.context.scene.collection.objects.link(obj);obj.parent=root
    back_or_chest(root,'worker-'+job+'-left-chest',True)
    back_or_chest(root,'worker-'+job+'-back-embroidery',False)
    neck=Vector((0,0,1.507))
    hd=empty('worker-'+job+'-head',root)
    hd.location=neck
    hd.scale=(1.0+shift*1.8,.99+shift*.52,1.0-shift*.5)
    # Share eye geometry and skin textures across each set.
    for role,mesh in templates:
        if role=='face':
            mesh=portrait(mesh,job)
        elif role=='eyebrow':
            mesh=mesh.copy()
            inner={'quality':.005,'pack':.0045,'stock':.0024,'router':.0028,'assembly':.003}[job]
            for v in mesh.vertices:
                lateral=abs(v.co.x+(.004 if sex=='f' else -.003))
                v.co.z+=inner*exp(-((lateral-.013)/.020)**2)+.0018*exp(-((lateral-.037)/.015)**2)
                v.co.y-=.0008
        elif role=='short01' and job!='router':
            mesh=mesh.copy()
            for v in mesh.vertices:
                top=max(0,v.co.z-1.72)
                v.co.z+=top*(.20+1.7*v.co.x if job=='assembly' else -.10)
                if job=='assembly':v.co.x+=.18*top
            if job=='stock':
                hair=mesh.materials[0].copy();mesh.materials[0]=hair
                bs=hair.node_tree.nodes.get('Principled BSDF')
                bs.inputs['Emission Color'].default_value=(.085,.078,.07,1)
                bs.inputs['Emission Strength'].default_value=.45
        ob=bpy.data.objects.new('worker-'+job+'-'+role,mesh)
        bpy.context.scene.collection.objects.link(ob);ob.parent=hd;ob.location=-neck
    if sex=='f' or earwear:
        gear=Batch('worker-'+job+'-headwear',(0,0))
        if sex=='f':scarf(gear,'scarf-navy' if job=='quality' else 'scarf-stone')
        else:
            for sign in (-1,1):
                ellipsoid(gear,(sign*.089,.005,1.648),.022,.052,.069,'sole',12)
                ellipsoid(gear,(sign*.106,.005,1.649),.017,.045,.054,'muff',12)
            stitch(gear,[(.102*cos(a),.004,1.649+.149*sin(a)) for a in np.linspace(0,pi,17)],.008,'sole')
        g=mesh_node(gear,hd,neck);g.location=(0,0,0)
    phase={'stock':.3,'router':2.0,'assembly':3.4,'quality':4.2,'pack':5.0}[job]
    hd.rotation_euler.x=radians(9 if job not in ('router','pack') else 4)
    pointer(hd,2,2.4,0,phase+.6)
    for r in (0,1):arm(root,'worker-'+job+('-left' if r==0 else '-right'),job,r,phase,garments)
