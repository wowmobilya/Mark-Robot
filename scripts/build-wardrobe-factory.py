"""Build the original metric wardrobe workshop. Run: blender -b -P scripts/build-wardrobe-factory.py.
Workshop machinery is original. The people use documented CC0 references. The GLB and poster share this scene."""
from pathlib import Path
from math import sin, cos, pi
import os
import runpy
import tempfile

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'cad-factory'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
MATERIALS = {}


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + .055) / 1.055) ** 2.4


def material(key, hexcolor, rough, metal=0, emission=0, texture=None):
    rgb = tuple(lin(int(hexcolor[i:i+2], 16)/255) for i in (0, 2, 4))
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if emission:
        shader.inputs['Emission Color'].default_value = (*rgb, 1)
        shader.inputs['Emission Strength'].default_value = emission
    if texture:
        image = nodes.new('ShaderNodeTexImage')
        image.image = texture
        m.node_tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
    MATERIALS[key] = m


def surface_texture(kind, directory):
    # Original tileable color fields. Only small baked JPEGs enter the GLB.
    rng = np.random.default_rng(591 if kind == 'oak' else 491)
    n = 384 if kind == 'oak' else 256
    x, y = np.meshgrid(np.arange(n)/n, np.arange(n)/n)
    if kind == 'oak':
        wave = x + .016*np.sin(2*pi*y) + .011*np.sin(4*pi*y+4*np.sin(2*pi*x))
        grain = .20*np.sin(2*pi*(7*wave+.15*np.sin(2*pi*y))) + .16*np.cos(2*pi*33*wave) + .09*np.cos(2*pi*109*wave) + .08*rng.normal(size=(n,n))
        base, span = [176,139,98], [42,39,35]
    else:
        grain = sum(np.sin(2*pi*(a*x+b*y)+p)*v for a,b,p,v in [(2,1,2,.19),(1,3,3,.11),(8,7,0,.08),(9,11,1,.04)])
        grain += .14*rng.normal(size=(n,n))
        base, span = [160,161,151], [20,20,18]
    rgb = np.clip(np.array(base)/255+grain[:,:,None]*np.array(span)/255,0,1)
    pix = np.concatenate((np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4),np.ones((n,n,1))),axis=2)
    img = bpy.data.images.new(kind,n,n,alpha=False,float_buffer=True)
    img.pixels.foreach_set(pix.astype('float32').ravel())
    img.file_format = 'JPEG'
    img.filepath_raw = str(Path(directory)/(kind+'.jpg'))
    img.save()
    baked = bpy.data.images.load(img.filepath_raw)
    baked.pack()
    return baked


class Batch:
    """One local mesh per station. Boxes, rods and sheet stacks share the palette."""
    def __init__(self, name, pos):
        self.name, self.pos = name, pos
        self.v, self.faces, self.tags, self.smooth = [], [], [], []

    def add(self, vertices, faces, mat, smooth=()):
        first = len(self.v)
        self.v.extend(vertices)
        for i, f in enumerate(faces):
            self.faces.append(tuple(first+j for j in f))
            self.tags.append(mat)
            self.smooth.append(i in smooth)

    def box(self, x, y, z, a, b, h, mat, bevel=0):
        # x,y is centre; z is bottom. Three bands catch reflected light at corners.
        u,v = a/2,b/2
        r = min(bevel,u*.35,v*.35,h*.18)
        if r > .0008:
            rect = [(-u+r,-v),(u-r,-v),(u,-v+r),(u,v-r),(u-r,v),(-u+r,v),(-u,v-r),(-u,-v+r)]
            inner = [(xx*(1-r/u),yy*(1-r/v)) for xx,yy in rect]
            rings = [(inner,z),(rect,z+r),(rect,z+h-r),(inner,z+h)]
        else:
            rect = [(-u,-v),(u,-v),(u,v),(-u,v)]
            rings = [(rect,z),(rect,z+h)]
        N=len(rect)
        verts=[(x+xx,y+yy,zz) for ring,zz in rings for xx,yy in ring]
        faces=[tuple(reversed(range(N))),tuple((len(rings)-1)*N+i for i in range(N))]
        for k in range(len(rings)-1):
            for i in range(N):
                j=(i+1)%N
                faces.append((k*N+i,k*N+j,(k+1)*N+j,(k+1)*N+i))
        self.add(verts,faces,mat)

    def mark(self, x, y, z, width, height, mat):
        # Printed graduations and package barcode carry no fictitious solid thickness.
        u, v = width / 2, height / 2
        self.add([(x-u,y-v,z),(x+u,y-v,z),(x+u,y+v,z),(x-u,y+v,z)], [(0,1,2,3)], mat)

    def panel(self, x, y, z, width, height, mat):
        # Front-facing inlays and markings stay in the existing station batch.
        u,v=width/2,height/2
        self.add([(x-u,y,z-v),(x+u,y,z-v),(x+u,y,z+v),(x-u,y,z+v)],[(0,1,2,3)],mat)

    def rod(self, start, end, radius, mat, segments=12):
        p,q = Vector(start),Vector(end)
        axis=(q-p).normalized()
        ref=Vector((0,0,1)) if abs(axis.z)<.92 else Vector((0,1,0))
        a=axis.cross(ref).normalized()*radius
        b=axis.cross(a).normalized()*radius
        verts=[tuple(origin+a*cos(2*pi*i/segments)+b*sin(2*pi*i/segments)) for origin in (p,q) for i in range(segments)]
        faces=[tuple(reversed(range(segments))),tuple(range(segments,segments*2))]
        faces += [(i,(i+1)%segments,segments+(i+1)%segments,segments+i) for i in range(segments)]
        self.add(verts,faces,mat,range(2,2+segments))

    def commit(self):
        mesh=bpy.data.meshes.new(self.name+'_mesh')
        mesh.from_pydata(self.v,[],self.faces)
        mesh.update()
        keys=list(dict.fromkeys(self.tags))
        for k in keys: mesh.materials.append(MATERIALS[k])
        uv=mesh.uv_layers.new(name='UVMap') if any(k in ('oak','concrete') for k in keys) else None
        for poly,k,sm in zip(mesh.polygons,self.tags,self.smooth):
            poly.material_index=keys.index(k)
            poly.use_smooth=sm
            if uv and k in ('oak','concrete'):
                axis=max(range(3),key=lambda j: abs(poly.normal[j]))
                axes=[(1,2),(0,2),(1,0)][axis]
                for i in poly.loop_indices:
                    pt=mesh.vertices[mesh.loops[i].vertex_index].co
                    uv.data[i].uv=(pt[axes[0]]/(1.6 if k=='oak' else 3.7),pt[axes[1]]/(2.7 if k=='oak' else 3.7))
        obj=bpy.data.objects.new(self.name,mesh)
        scene.collection.objects.link(obj)
        obj.location=(*self.pos,0)
        if self.name!='hall': obj['station']=self.name
        return obj


def table(b,x,y,w,d,h,mat='graphite',surface='steel'):
    for sx in (-1,1):
        for sy in (-1,1):
            xx,yy=x+sx*(w/2-.08),y+sy*(d/2-.08)
            b.box(xx,yy,.027,.072,.072,h-.064,mat)
            b.rod((xx,yy,.008),(xx,yy,.038),.067,'rubber')
    b.box(x,y,h-.1,w-.09,d-.08,.07,mat)
    b.box(x,y,h-.03,w,d,.042,surface,.009)


def feet(b,w,d):
    for x in (-w/2,w/2):
        for y in (-d/2,d/2):
            b.rod((x,y,.004),(x,y,.045),.097,'rubber')
            b.rod((x,y,.045),(x,y,.13),.038,'steel',8)


def cabinet(b,x,y,z,w,d,h,color='enamel'):
    b.box(x,y,z,w,d,h,color,.033)
    b.box(x,y-d/2-.002,z+.08,w-.14,.018,h-.16,'graphite',.014)
    n=max(1,int(w/.8))
    for i in range(n):
        xx=x-w/2+(i+.5)*w/n
        b.box(xx,y-d/2-.015,z+.085,w/n-.052,.027,h-.17,color,.014)
        b.box(xx+w/n*.29,y-d/2-.038,z+h*.67,.072,.039,.018,'steel',.004)
        front=y-d/2-.030
        for k in range(5):
            b.panel(xx-w/n*.19,front,z+.161+k*.023,w/n*.31,.011,'graphite')
            b.panel(xx-w/n*.19,front,z+.168+k*.023,w/n*.31,.003,'steel')
        for zz in (z+.16,z+h-.16):
            b.panel(xx-w/n*.45,front,zz,.017,.063,'steel')


def ruler(b,x,y,z,width,divisions):
    b.panel(x,y,z,width,.048,'steel')
    for i in range(1,divisions):
        h=.034 if i%5==0 else .018
        b.panel(x+width*(i/divisions-.5),y-.001,z-.022+h/2,.004,h,'graphite')


def console(b,x,y,z):
    b.box(x,y,z,.37,.22,.34,'graphite',.021)
    b.box(x,y-.116,z+.105,.305,.012,.19,'screen',.01)
    # Cutting layout, job list and progress line on a recessed HMI.
    b.panel(x,y-.123,z+.20,.282,.164,'graphite')
    for dx,dz,w,h in [(-.084,.211,.086,.11),(.005,.243,.080,.046),(.005,.185,.080,.057)]:
        b.panel(x+dx,y-.124,z+dz,w,h,'screen')
    for row,width in enumerate((.058,.042,.065,.047,.032)):
        b.panel(x+.062+width/2,y-.124,z+.257-row*.022,width,.006,'ivory')
    b.panel(x-.039,y-.124,z+.137,.176,.007,'orange')
    b.rod((x-.115,y-.111,z+.061),(x-.115,y-.12,z+.061),.04,'steel',12)
    b.rod((x-.115,y-.112,z+.061),(x-.115,y-.143,z+.061),.028,'orange',12)
    for dx in (0,.082):
        b.rod((x+dx,y-.112,z+.061),(x+dx,y-.128,z+.061),.014,'light',10)


def socket(b,x,y,z):
    for zz,color in [(0,'orange'),(.057,'light'),(.114,'teal')]:
        b.rod((x,y,z+zz),(x,y,z+zz+.05),.041,color)
    b.rod((x,y,z-.16),(x,y,z),.021,'steel')


def rollers(b,x,y,w,d,h,count):
    for sx in (-1,1):
        b.box(x+sx*w/2,y,h-.12,.07,d+.1,.12,'graphite',.01)
    for i in range(count):
        yy=y-d/2+d*i/max(1,count-1)
        b.rod((x-w/2,yy,h-.025),(x+w/2,yy,h-.025),.035,'steel',12)


def pallet(b,x,y,w,d):
    for xx in (-.37,0,.37):
        for yy in (-.35,0,.35):
            b.box(x+xx*w,y+yy*d,.035,.17,.21,.12,'kraft')
    for yy in (-.35,0,.35):
        b.box(x,y+yy*d,.145,w-.012,.15,.040,'kraft')
    for i in range(6):
        b.box(x-w/2+(i+.5)*w/6,y,.185,w/6-.026,d,.043,'oak')
    for xx in (-.37,0,.37):
        b.box(x+xx*w,y,.005,.16,d,.031,'oak')

def stock(b):
    # Supported horizontal cantilever rack; open front exposes stacked sheet edges.
    for x in (-1.55,0,1.55):
        b.box(x,.70,.10,.12,.14,2.82,'teal',.009)
        b.box(x,.16,.035,.21,1.50,.11,'teal',.009)
        for z in (.27,1.04,1.82,2.60):
            b.box(x,.07,z,.088,1.34,.095,'orange',.008)
            b.rod((x,.61,z-.14),(x,-.26,z+.01),.032,'teal',8)
    for x in (-.77,.77):
        for a,c in [(-1,1),(1,-1)]:
            b.rod((x+a*.69,.79,.25),(x+c*.69,.79,2.71),.019,'steel')
    for row,(z,n) in enumerate([(.365,13),(1.135,8),(1.915,7)]):
        for i in range(n):
            w=3.29-(.05 if i%4==0 else 0)
            b.box(-.05+.012*(i%3),.05,z+i*.030,w,1.10,.026,'oak' if row==1 else ('ivory' if row==0 else 'kraft'))
        b.box(-.93,-.505,z+.05,.27,.009,.095,'ivory')
    pallet(b,.23,-1.12,2.70,.67)
    for i in range(4):
        b.box(.23,-1.12,.228+i*.038,2.69,.66,.034,'oak')


def saw(b):
    feet(b,3.27,.83)
    cabinet(b,-.04,.20,.11,3.83,1.31,.68)
    b.box(-.04,.17,.78,4.03,1.40,.09,'steel',.012)
    for x in (-1.77,1.70):
        b.box(x,.28,.86,.27,.52,.51,'teal',.025)
        b.box(x,.28,1.31,.29,.55,.12,'ivory',.013)
    b.box(-.04,.29,1.156,3.58,.37,.22,'enamel',.025)
    b.box(-.04,.098,1.17,3.50,.017,.12,'teal')
    ruler(b,-.04,.088,1.222,3.33,100)
    b.box(-.04,.074,1.07,3.43,.043,.067,'orange',.007)
    for k in range(13):
        b.box(-1.61+k*.255,.07,.92,.17,.08,.158,'rubber',.006)
        b.rod((-1.61+k*.255,.053,1.103),(-1.61+k*.255,.046,1.103),.011,'steel',6)
    for x in (-1.43,-.18,1.10):
        table(b,x,-.98,.69,1.19,.84,'graphite','enamel')
        for yy in (-1.29,-1.01,-.72):
            for dx in (-.19,.19):
                b.rod((x+dx,yy,.846),(x+dx,yy,.858),.023,'steel')
    b.box(-.40,-.48,.873,1.68,.61,.023,'oak')
    b.box(1.65,-.53,.75,.083,.10,.51,'graphite')
    console(b,1.67,-.54,1.23)
    socket(b,-1.82,.38,1.63)


def edge(b):
    feet(b,3.46,.89)
    cabinet(b,.11,.02,.10,3.63,1.13,.72)
    b.box(.14,.08,.81,3.65,1.04,.45,'teal',.036)
    for i in range(3):
        x=-.99+i*1.10
        b.box(x,.06,1.245,1.06,1.05,.18,'ivory',.038)
        b.box(x,-.465,.94,.84,.045,.24,'glass',.016)
        b.panel(x,-.489,1.06,.799,.201,'graphite')
        b.panel(x,-.490,1.06,.771,.174,'glass')
        for dx in (-.38,.38):
            b.box(x+dx,-.444,1.335,.118,.066,.052,'steel',.006)
        b.panel(x,-.491,1.129,.75,.012,'screen')
        b.box(x,-.488,1.18,.26,.025,.027,'steel')
    b.box(.13,-.64,.815,3.84,.26,.065,'steel',.008)
    for i in range(23):
        b.box(-1.66+i*.158,-.70,.873,.102,.12,.028,'rubber',.005)
    # Horizontal roll with visible concentric turns and dark open core.
    b.box(-1.44,-1.01,.09,.11,.11,.58,'graphite')
    for radius,z,mat in [(.48,.68,'steel'),(.44,.72,'kraft'),(.365,.761,'oak'),(.287,.765,'kraft'),(.206,.769,'oak'),(.081,.772,'graphite')]:
        b.rod((-1.44,-1.01,z),(-1.44,-1.01,z+(.04 if z<.75 else .004)),radius,mat,40)
    b.rod((-1.07,-1.29,.75),(-.61,-.76,.88),.015,'kraft')
    b.box(1.62,-.64,.82,.08,.12,.59,'graphite')
    console(b,1.60,-.67,1.34)
    socket(b,1.71,.25,1.68)
    for x in (-.65,.68):
        b.rod((x,.19,1.42),(x,.19,1.66),.09,'steel')


def router(b):
    feet(b,3.22,1.50)
    cabinet(b,0,0,.11,3.62,1.79,.58,'teal')
    b.box(0,0,.69,3.68,1.81,.13,'graphite',.019)
    for i in range(8):
        x=-1.40+i*.40
        b.box(x,0,.82,.374,1.50,.04,'kraft')
        for y in (-.47,0,.47):
            b.box(x,y,.861,.24,.011,.002,'graphite')
    for y in (-.79,.79):
        b.box(0,y,.84,3.42,.065,.072,'steel')
        b.box(.22,y,.91,.34,.22,.64,'enamel',.027)
        b.box(.22,y,1.45,.46,.27,.19,'teal',.018)
    b.box(.23,0,1.53,.34,1.83,.25,'enamel',.028)
    for z in (1.55,1.70): b.rod((.02,-.77,z),(.02,.77,z),.028,'steel')
    b.box(-.019,-.12,1.40,.20,.38,.46,'graphite',.022)
    b.rod((-.06,-.12,1.10),(-.06,-.12,1.43),.102,'steel',24)
    for z in (1.117,1.358):
        b.rod((-.06,-.12,z),(-.06,-.12,z+.038),.112,'teal',16)
    for x in (.11,.33):
        for z in (1.501,1.594):
            b.rod((x,-.924,z),(x,-.936,z),.019,'steel',6)
    ruler(b,0,-.907,.757,3.42,100)
    b.rod((-.06,-.12,1.018),(-.06,-.12,1.10),.035,'graphite')
    b.rod((-.06,-.12,.955),(-.06,-.12,1.021),.014,'steel')
    b.box(-.36,-.16,.864,1.01,.68,.032,'oak')
    for i in range(5):
        x=.79+i*.14
        b.rod((x,.54,.87),(x,.54,.96),.034,'steel')
        b.rod((x,.54,.955),(x,.54,1.02),.011,'graphite')
    # Overhead extraction hose supported on the rear gantry.
    path=[(-.04,-.05,1.77),(.03,.04,2.05),(.32,.10,2.23),(.70,.39,2.24),(1.09,.72,2.12),(1.50,.91,1.98)]
    for p,q in zip(path,path[1:]):
        b.rod(p,q,.081,'graphite',12)
        start,end=Vector(p),Vector(q)
        for k in range(5):
            t=(k+.5)/5
            b.rod(start.lerp(end,t-.025),start.lerp(end,t+.025),.089,'steel',9)
    b.rod((1.50,.91,.67),(1.50,.91,1.98),.082,'steel',12)
    for z in (.83,1.92):b.rod((1.50,.91,z),(1.50,.91,z+.056),.096,'graphite',12)
    b.box(1.49,-1.09,.012,.39,.37,.075,'graphite',.011)
    b.box(1.49,-1.09,.08,.095,.09,.94,'steel')
    console(b,1.49,-1.09,1.01)


def drill(b):
    feet(b,1.62,.83)
    cabinet(b,0,0,.11,2.02,1.28,.70)
    b.box(0,-.05,.81,2.20,1.37,.095,'graphite',.014)
    b.box(0,-.11,.904,1.98,1.15,.038,'steel',.005)
    for x in (-.78,.78):
        b.box(x,.39,.94,.18,.31,.71,'teal',.012)
        b.rod((x,.15,1.12),(x,.15,1.67),.042,'steel')
    b.box(0,.23,1.60,1.84,.46,.25,'enamel',.024)
    b.box(.05,.04,1.42,1.38,.28,.30,'teal',.017)
    ruler(b,.05,-.102,1.50,1.30,45)
    for side in (-1,1):
        for i in range(9):b.panel(side*(.392+i*.028),-.102,1.627,.014,.094,'graphite')
        b.box(side*.633,-.11,1.611,.065,.024,.034,'orange',.004)
    for i in range(9):
        x=-.53+.14*i
        b.rod((x,.025,1.33),(x,.025,1.42),.034,'steel')
        b.rod((x,.025,1.24),(x,.025,1.33),.013,'graphite')
    b.box(0,.48,.944,1.62,.25,.27,'graphite',.016)
    for i in range(9):
        x=-.54+i*.13
        b.rod((x,.348,1.021),(x,.242,1.021),.022,'steel')
    for x in (-.63,.63):
        b.rod((x,-.31,.94),(x,-.31,1.26),.023,'steel')
        b.box(x+.061,-.31,1.235,.18,.064,.038,'orange')
    b.box(0,-.26,.946,1.12,.33,.027,'oak')
    console(b,.92,-.42,.95)
    table(b,-1.55,0,.75,.82,.91,'graphite','steel')
    rollers(b,-1.55,0,.60,.71,.95,6)


def assembly(b):
    table(b,0,.06,3.64,1.36,.83,'teal','oak')
    # Partial wardrobe carcass on bench, open toward the visitor.
    x=-.45; y=.11; z=.85; w=1.54; d=.62; h=1.27; t=.036
    for dx in (-w/2,w/2):
        b.box(x+dx,y,z,t,d,h,'oak')
    for zz in (z,z+.57,z+h-t):
        b.box(x,y,zz,w-t,d,t,'ivory')
    b.box(x,y+d/2+.0085,z+.002,w+t-.006,.017,h-.004,'kraft')
    b.box(x-.19,y,z+.61,.029,d,.61,'oak')
    for xx in (-1.34,.50):
        b.box(xx,-.37,.733,.035,.15,.45,'graphite')
        b.box(xx,-.32,1.14,.075,.21,.048,'orange')
    # Cordless driver, loose fasteners in three labeled bin-shaped trays.
    b.box(.93,.09,.858,.18,.13,.051,'rubber',.01)
    b.box(.92,.09,.902,.076,.08,.15,'teal',.011)
    b.box(.91,.09,1.04,.26,.107,.107,'teal',.014)
    b.rod((.788,.09,1.096),(.70,.09,1.096),.035,'graphite')
    for i in range(3):
        b.box(.79+i*.25,-.38,.854,.20,.23,.082,'orange',.01)
        b.box(.79+i*.25,-.38,.928,.165,.19,.010,'graphite')
    b.box(1.35,.25,.853,.53,.39,.032,'ivory')


def quality(b):
    table(b,-.04,.12,3.24,1.31,.90,'graphite','ivory')
    b.box(-.45,.075,.92,1.62,.71,.032,'oak')
    # Square, marked rule, sliding caliper.
    for x,y,w,d in [(-.95,.03,.044,.46),(-.71,-.17,.53,.045)]:
        b.box(x,y,.956,w,d,.009,'steel')
    b.box(-.13,.145,.955,.63,.034,.008,'steel')
    for k in range(14):
        b.mark(-.408+k*.042,.135,.9634,.003,.009 if k%2 else .017,'graphite')
    b.box(.47,-.135,.922,.39,.018,.009,'steel')
    for x in (.31,.414): b.box(x,-.097,.931,.013,.077,.009,'steel')
    # Job print and angled inspection monitor.
    b.box(.96,.12,.925,.39,.28,.004,'white')
    for j in range(5): b.mark(.945,.04+j*.036,.9295,.25,.004,'graphite')
    b.box(.55,.50,.92,.26,.14,.036,'steel')
    b.box(.55,.50,.95,.042,.04,.20,'steel')
    b.box(.55,.50,1.12,.47,.055,.30,'graphite',.012)
    b.box(.55,.467,1.15,.41,.013,.24,'screen')
    for x in (-1.20,1.20): b.rod((x,.54,.92),(x,.54,1.84),.019,'steel')
    b.box(0,.54,1.82,2.51,.13,.081,'graphite')
    b.box(0,.51,1.816,2.37,.072,.008,'light')


def pack(b):
    pallet(b,-.39,0,2.67,1.45)
    for i in range(6):
        w=2.58 if i<4 else 2.31
        b.box(-.39,.016*(i%2),.228+i*.068,w,1.30,.059,'kraft',.009)
    for x in (-1.13,.34):
        for y in (-.658,.667):
            b.box(x,y,.230,.036,.006,.397,'teal')
        b.box(x,.005,.629,.036,1.328,.006,'teal')
    b.box(-.73,-.24,.6295,.28,.19,.003,'white')
    for i in (0,1,3,4,5,7,8,10,11,13,16):
        b.mark(-.805+.008*i,-.257,.633,.004,.079,'graphite')
    # Hand pallet truck, pump housing, handle and paired forks.
    b.box(.0,-1.18,.09,.73,.22,.09,'orange',.024)
    for x in (-.25,.25):
        b.box(x,-.75,.081,.13,.73,.063,'orange',.014)
        b.rod((x-.052,-.48,.078),(x+.052,-.48,.078),.060,'rubber')
    for x in (-.071,.071): b.rod((x-.048,-1.23,.109),(x+.048,-1.23,.109),.102,'rubber')
    b.rod((0,-1.19,.12),(0,-1.47,.96),.030,'graphite')
    for a,c in [((0,-1.47,.96),(-.15,-1.50,1.03)),((-.15,-1.50,1.03),(-.15,-1.50,1.12)),((-.15,-1.50,1.12),(.15,-1.50,1.12)),((.15,-1.50,1.12),(.15,-1.50,1.03)),((.15,-1.50,1.03),(0,-1.47,.96))]:
        b.rod(a,c,.023,'rubber')

def workshop_hall(b):
    # An open cutaway, with all eight workcells visible from the central aisle.
    b.box(0, 0, -.17, 21.8, 11.7, .17, 'concrete', .055)
    for x in (-5.2, 0, 5.2):
        b.box(x, 0, .0005, .014, 11.62, .002, 'joint')
    for y in (-4.9, 0, 4.9):
        b.box(0, y, .0005, 21.7, .014, .002, 'joint')
    # Twin painted lane markings and sequential chevrons keep the sight line open.
    for y in (-.80, .80):
        b.box(0, y, .004, 20.4, .054, .003, 'mark')
    for x in (-6.6, -.5, 5.5):
        for j in (-1, 1):
            p=(x-.21, j*.19, .009); q=(x+.13, 0, .009)
            b.rod(p, q, .019, 'mark', 6)
    # Clerestory glazing and columns on the rear elevation only.
    b.box(0, 5.79, 0, 21.78, .14, 1.28, 'plaster')
    b.box(0, 5.78, 3.47, 21.78, .16, .15, 'graphite')
    for i in range(12):
        x=-10.55+i*1.92
        b.box(x, 5.78, 1.28, .065, .090, 2.19, 'graphite')
        if i < 11:
            b.box(x+.96, 5.80, 1.30, 1.87, .030, 2.14, 'window')
            b.box(x+.96, 5.75, 2.47, 1.90, .050, .047, 'graphite')
    for i in range(5):
        x=-10.66+i*5.33
        b.box(x, 5.58, 0, .15, .23, 3.63, 'graphite')
        b.box(x, 5.45, .016, .30, .46, .035, 'steel')
    for x in (-7.55, 0, 7.55):
        b.box(x, 5.36, 2.90, 2.75, .21, .11, 'graphite', .012)
        b.box(x, 5.29, 2.894, 2.61, .10, .009, 'light')
    # Rear extraction trunk and vertical service drops for the machining row.
    b.rod((-9.7,5.28,2.84), (9.65,5.28,2.84), .096, 'steel', 16)
    for x in (-2.6,2.6,7.8):
        b.rod((x,5.28,2.84),(x,5.03,2.60),.064,'steel')
        b.rod((x,5.03,2.60),(x,5.03,1.14),.064,'steel')

STATIONS = [
    ('stock', stock, (-7.8, 2.75)), ('saw', saw, (-2.6, 2.75)),
    ('edge', edge, (2.6, 2.75)), ('router', router, (7.8, 2.75)),
    ('drill', drill, (7.8, -2.75)), ('assembly', assembly, (2.6, -2.75)),
    ('quality', quality, (-2.6, -2.75)), ('pack', pack, (-7.8, -2.75)),
]

def make_geometry(directory):
    for key, color, rough, metal, emission in [
        ('enamel', 'd5dcd7', .31, .23, 0), ('teal', '245f61', .35, .34, 0),
        ('graphite', '383e40', .40, .40, 0), ('ivory', 'e8ddca', .38, 0, 0),
        ('white','f0eee8',.71,0,0), ('steel', 'aeb7b7', .30, .82, 0),
        ('rubber','282e2e',.77,0,0), ('orange','e4873c',.35,.10,0),
        ('light','fff3df',.32,.04,.8), ('screen','528e94',.24,.25,.12),
        ('glass','456267',.17,.50,0), ('kraft','af845b',.83,0,0),
        ('plaster','dedbd1',.77,0,0), ('window','c4d6d7',.23,.08,.34),
        ('mark','dbb975',.60,0,0), ('joint','8b8e82',.83,0,0),
    ]:
        material(key,color,rough,metal,emission)
    material('oak','b79468',.50,texture=surface_texture('oak',directory))
    material('concrete','a4a49a',.79,texture=surface_texture('concrete',directory))
    hall=Batch('hall',(0,0))
    workshop_hall(hall); hall.commit()
    for key, constructor, location in STATIONS:
        station=Batch(key,location)
        constructor(station)
        station.commit()

def make_camera():
    data=bpy.data.cameras.new('Workshop overview')
    camera=bpy.data.objects.new(data.name,data)
    scene.collection.objects.link(camera)
    scene.camera=camera
    target=Vector((0,.10,.82))
    camera.location=(8.3,-26.0,18.3)
    camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
    data.type='ORTHO'
    data.ortho_scale=25.8

def studio_light(name, location, target, energy, size, color):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=energy; data.shape='DISK'; data.size=size; data.color=color
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=location
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def render_poster():
    make_camera()
    studio_light('North windows',(-6,0,10),(0,0,0),7500,8.5,(.94,.97,1))
    studio_light('Workshop soft fill',(5,-6,8),(1,0,0),4500,7,(1,.92,.81))
    studio_light('Bay window strip',(3,5.5,6),(1,0,0),3800,5.0,(1,.97,.92))
    world=bpy.data.worlds.new('Daylight')
    scene.world=world
    world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.75,.80,.78,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.36
    # The studio backdrop complements the same dark teal and warm neutral viewer.
    backdrop=Batch('poster ground',(0,0))
    backdrop.box(0,0,-.27,200,200,.098,'plaster')
    backdrop.commit()
    scene.render.engine='CYCLES'
    scene.view_settings.exposure=-.52
    scene.cycles.samples=52
    scene.cycles.adaptive_threshold=.033
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=6
    prefs=bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX','CUDA','HIP','METAL','ONEAPI'):
        try:
            prefs.compute_device_type=backend
            prefs.refresh_devices()
            matching=[d for d in prefs.devices if d.type==backend]
            if not matching: continue
            for device in prefs.devices: device.use=device in matching
            scene.cycles.device='GPU'
            break
        except (ValueError,TypeError,RuntimeError):
            continue
    scene.render.resolution_x=1600
    scene.render.resolution_y=940
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=90
    scene.render.filepath=str(OUT/'wardrobe-line.jpg')
    bpy.ops.render.render(write_still=True)

def render_team_detail(path, directory):
    """Optional presentation triptych, photographed in the working scene."""
    camera=scene.camera
    camera.data.type='PERSP';camera.data.lens=55
    camera.data.sensor_fit='HORIZONTAL'
    scene.render.resolution_x=720;scene.render.resolution_y=840
    scene.render.image_settings.file_format='OPEN_EXR'
    scene.render.image_settings.color_depth='16'
    scene.cycles.samples=56
    shots=[
        ((-8.70,-.49,1.74),(-9.56,1.34,1.37),27),
        ((4.12,-5.86,1.73),(3.60,-3.67,1.30),42),
        ((-8.52,-4.30,1.82),(-6.40,-2.83,1.34),70),
    ]
    images=[]
    for k,(eye,centre,frame) in enumerate(shots):
        scene.frame_set(frame);camera.location=eye
        camera.rotation_euler=(Vector(centre)-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.dof.use_dof=True
        camera.data.dof.focus_distance=(Vector(centre)-camera.location).length
        camera.data.dof.aperture_fstop=7.1
        file=directory/('detail-%s.exr'%k)
        scene.render.filepath=str(file)
        bpy.ops.render.render(write_still=True)
        im=bpy.data.images.load(str(file))
        a=np.empty(im.size[0]*im.size[1]*4,dtype='float32')
        im.pixels.foreach_get(a);images.append(a.reshape(im.size[1],im.size[0],4))
    margin=np.full((840,8,4),.72,dtype='float32');margin[:,:,3]=1
    rgb=np.concatenate((images[0],margin,images[1],margin,images[2]),axis=1)
    h,w,_=rgb.shape;montage=bpy.data.images.new('Factory uniform photo detail',w,h,alpha=False,float_buffer=True)
    montage.pixels.foreach_set(rgb.ravel())
    montage.file_format='JPEG';montage.filepath_raw=str(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=94
    montage.save_render(str(path),scene=scene)

def name_scene_motion(path):
    # Only the name changes. Binary accessors and offsets remain byte-identical.
    import json
    import struct
    b=path.read_bytes(); n=struct.unpack_from('<I',b,12)[0]
    j=json.loads(b[20:20+n])
    if len(j.get('animations',[]))!=1:
        raise RuntimeError('Expected one shared work cycle')
    j['animations'][0]['name']='work-cycle'
    raw=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode('utf-8')
    raw+=bytes([32])*((-len(raw))%4)
    rest=b[20+n:]
    path.write_bytes(struct.pack('<4sIIII',b'glTF',2,20+len(raw)+len(rest),len(raw),0x4E4F534A)+raw+rest)

def main():
    with tempfile.TemporaryDirectory() as directory:
        make_geometry(directory)
        # The crew module shares the workshop's native mesh batching and PBR palette.
        workers=runpy.run_path(str(ROOT/'scripts/build-factory-workers.py'))
        workers['add_team'](globals(),Path(directory))
        path=OUT/'wardrobe-line.glb'
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True,
                                  export_extras=True, export_cameras=False, export_lights=False,
                                  export_vertex_color='NAME', export_vertex_color_name='Complexion',
                                  export_all_vertex_colors=False,
                                  export_animations=True, export_animation_mode='SCENE',
                                  export_anim_scene_split_object=False,
                                  export_nla_strips_merged_animation_name='work-cycle',
                                  export_tangents=False)
        # glTF scene-mode names the global take after the Blender scene.
        name_scene_motion(path)
        render_poster()
        if os.getenv('MARK_FACTORY_TEAM_DETAIL'):
            render_team_detail(Path(os.environ['MARK_FACTORY_TEAM_DETAIL']),Path(directory))

if __name__=='__main__':
    main()
