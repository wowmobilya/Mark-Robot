"""Generate the locally bundled sofa gallery images with Blender 5.3 and Node.

Run from the repository root with optional model IDs after the double dash:
    blender -b --factory-startup --python-exit-code 1 -P tools/sofa-cards/render.py -- city

Omit the model IDs to regenerate every card. Use --masks-only to keep existing renders. Geometry follows the catalog
poses and sizes, with rounded upholstery, welt and wrinkles for presentation.
Do not use these visual envelopes for production cuts.
"""
from pathlib import Path
import json
import math
import subprocess
import sys
import bpy
import numpy as np
from mathutils import Euler, Vector

OUT = Path(__file__).resolve().parents[2] / 'assets/cad-home/sofas'
OUT.mkdir(parents=True, exist_ok=True)
PI = math.pi
SCULPT_CAMERAS = dict(pera=(14, 12), venezia=(-24, 19), bodrum=(29, 14),
                      capri=(-28, 18), sedir=(24, 27), riviera=(8, 25), elegant=(-8, 24))
requested = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
masks_only = '--masks-only' in requested
if masks_only:
    requested.remove('--masks-only')

# Use the same CAD assembly, dimensions, poses and colors as the interactive designer.
CATALOG = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e', """
    import core from './cad-core.js';
    import {models, startSofa, buildSofa} from './modules/cad/sofa-design.mjs';
    import {sculptMesh} from './modules/cad/sofa-sculpt.mjs';
    import {partPose, rigidTransform} from './cad-face-sketch.mjs';
    const requested = JSON.parse(process.argv[1]), sculpted = JSON.parse(process.argv[2]);
    const result = {};
    for (const {id} of models) {
        if (requested.length && !requested.includes(id)) continue;
        const spec = startSofa(id);
        const {units, bounds, parts} = buildSofa(core, name => name, spec);
        if (sculpted.includes(id)) {
            const shells = [];
            for (const p of parts) {
                const metal = p.finish === 'brushed-aluminium', pillow = p.id.includes('-throw-');
                const skid = p.id.includes('-foot-') && !metal;
                if (p.id.includes('-core-') || (!p.id.includes('-skin-') && !pillow && !metal && !skid)) continue;
                const pose = partPose(p), {vector} = rigidTransform(pose);
                const surface = sculptMesh(p);
                shells.push({
                    id:p.id, origin:pose.origin, axes:[[1,0,0],[0,1,0],[0,0,1]].map(vector),
                    metal, pillow, skid, color:p.faceColors?.top, dimensions:[p.width || p.diameter,p.height || p.diameter,p.thickness],
                    diameter:p.diameter, positions:surface && Array.from(surface.positions),
                    indices:surface && Array.from(surface.indices)
                });
            }
            result[id] = {color:spec.color, pillow:spec.pillowColor, bounds, shells};
            continue;
        }
        result[id] = {color:spec.color, pillow:spec.pillowColor, bounds,
                      pieces:units.map((u,i) => ({...spec.units[i], ...u}))};
    }
    console.log(JSON.stringify(result));
    """, json.dumps(requested), json.dumps(list(SCULPT_CAMERAS))
], cwd=Path(__file__).resolve().parents[2]))


def material(code, kind='fabric', factor=1):
    mat = bpy.data.materials.new(code)
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    shader = nodes['Principled BSDF']
    rgb = tuple(factor*((int(code[i:i+2], 16)/255+.055)/1.055)**2.4 for i in (0, 2, 4))
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = .79 if kind == 'fabric' else .46
    if kind == 'brass':
        shader.inputs['Metallic'].default_value = 1
        shader.inputs['Roughness'].default_value = .255
        anisotropy = shader.inputs.get('Anisotropic') or shader.inputs.get('Anisotropic IOR Level')
        if anisotropy is not None:
            anisotropy.default_value = .28
        return mat
    if kind == 'plain':
        return mat
    noise = nodes.new('ShaderNodeTexNoise')
    tex = nodes.new('ShaderNodeTexCoord')
    scale = nodes.new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    link(tex.outputs['Object'], scale.inputs[0])
    link(scale.outputs[0], noise.inputs['Vector'])
    is_fabric = kind in ('fabric', 'boucle')
    scale.inputs[1].default_value = (380, 380, 380) if is_fabric else (2, 48, 140)
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 2.6
    noise.inputs['Roughness'].default_value = .76
    noise.inputs['Distortion'].default_value = .2
    ramp = nodes.new('ShaderNodeValToRGB')
    for stop, val, mult in zip(ramp.color_ramp.elements, [.25, .75], [.49, 1.51]):
        stop.position = val
        stop.color = (*[c*mult for c in rgb], 1)
    link(noise.outputs[0], ramp.inputs[0])
    link(ramp.outputs[0], shader.inputs['Base Color'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .58 if is_fabric else .14
    bump.inputs['Distance'].default_value = .0016
    link(noise.outputs[0], bump.inputs['Height'])
    link(bump.outputs[0], shader.inputs['Normal'])
    if is_fabric:
        shader.inputs['Sheen Weight'].default_value = .18
        shader.inputs['Sheen Roughness'].default_value = .66
    if kind == 'boucle':
        shader.inputs['Roughness'].default_value = .83
        shader.inputs['Sheen Weight'].default_value = .22
        scale.inputs[1].default_value = (225, 225, 225)
        noise.inputs['Distortion'].default_value = .44
        for knot, val in zip(ramp.color_ramp.elements, [.61, 1.39]):
            knot.color = (*[c*val for c in rgb], 1)
        bump.inputs['Strength'].default_value = .51
        bump.inputs['Distance'].default_value = .00195
    return mat


def mesh(name, verts, faces, mat):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts.tolist(), [], faces)
    geo.materials.append(mat)
    geo.update()
    geo.polygons.foreach_set('use_smooth', np.ones(len(geo.polygons), dtype=np.bool_))
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    return obj


def surround(a, b, radius):
    # Rounded rectangular section with additional samples along straight runs for cloth and arc curvature.
    corners = []
    for j in range(4):
        theta = (np.arange(12)/12+j)*PI/2
        u, v = [1, -1, -1, 1][j], [1, 1, -1, -1][j]
        corners.append(np.stack((u*(a-radius)+radius*np.cos(theta), v*(b-radius)+radius*np.sin(theta)), 1))
        x, y = [(a-radius, b), (-a, b-radius), (radius-a, -b), (a, radius-b)][j]
        end = (-x, y) if j%2 == 0 else (x, -y)
        corners.append(np.linspace((x,y), end, 32, endpoint=False))
    return np.concatenate(corners)


def surfaces(rows, count):
    order = np.arange(rows*count).reshape(rows, count)
    nxt = np.roll(order, -1, axis=1)
    faces = np.stack((order[:-1], nxt[:-1], nxt[1:], order[1:]), 2).reshape(-1, 4).tolist()
    return faces + [order[0,::-1].tolist(), order[-1].tolist()]


def piping(pts, mat, radius=.0026):
    data = bpy.data.curves.new('Welt cord', 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 1
    line = data.splines.new('POLY')
    line.points.add(len(pts)-1)
    line.points.foreach_set('co', np.c_[pts, np.ones(len(pts))].astype(np.float32).ravel())
    line.use_cyclic_u = True
    data.materials.append(mat)
    bpy.context.collection.objects.link(bpy.data.objects.new('Welt', data))


def pillow(a, b, pos, rot, seat, transform):
    # Soft textile envelopes with gathered edges either side of a sewn perimeter.
    n = 68
    u, v = np.meshgrid(np.linspace(-1,1,n+1), np.linspace(-1,1,n+1))
    h = np.maximum(0,(1-u*u)*(1-v*v))
    row = np.arange((n+1)**2).reshape(n+1,n+1)
    idx = np.concatenate((row[0,:-1],row[:-1,-1],row[-1,:0:-1],row[:0:-1,0]))
    faces = np.stack((row[:-1,:-1],row[:-1,1:],row[1:,1:],row[1:,:-1]),2).reshape(-1,4)
    for side in [1,-1]:
        ripple = np.cos(23*u+3*v+np.sin(12*u)) * np.exp(-9*(1-abs(v))) * (1-np.sin(7*u))
        ripple += np.sin(29*v+4*u+1.2*np.sin(8*v+u)) * np.exp(-9*(1-abs(u))) * (1+np.sin(9*v-u))
        puff = h**.50*(.097+.009*ripple-.0045*np.cos(3*u+4*v))
        pts = np.stack((a*u*(.87+.13*v*v),side*puff,b*v*(.875+.125*u*u)+.002*np.sin(5*u+4*v)),2)
        pts = transform(pts.reshape(-1,3),pos,rot)
        pts[:,2] = np.maximum(pts[:,2], seat-.012)
        mesh('Accent pillow',pts,faces[:,::-side].tolist(),accent)
    piping(pts[idx],accent,.0023)


def piece(unit, center, bow):
    seats, yaw = unit['seats'], unit['yaw']
    w = unit['width']/1000
    depth = unit['depth']/1000
    leg = .03 if bow else unit['footHeight']/1000
    seat = unit['seatHeight']/1000
    deck = seat - unit['seatFoam']/1000
    arm = .064 if bow else unit['arm']/1000
    width = w - 2*arm
    if bow:
        radius = unit['radius']/1000
        bow_depth = radius-math.sqrt(radius**2-(w/2)**2)
        depth -= bow_depth
    global_rot = np.asarray(Euler((0,0,math.radians(yaw))).to_matrix())

    def transform(pts, pos, rot=(0,0,0)):
        points = pts @ np.asarray(Euler(rot).to_matrix()).T + pos
        if bow:
            points[:,1] += np.sqrt(radius**2 - points[:,0]**2)-radius+bow_depth/2
        return points @ global_rot.T + (*center, 0)

    def pad(name, dims, pos, rad, bevel, loft=0, rot=(0,0,0), cord=False, mat=None, taper=0):
        mat = mat or cloth
        a,b,c = np.array(dims)/2
        r = min(rad, .98*a, .98*b)
        q = min(bevel, .97*r, .99*c)
        rings = []
        for sign in [-1, 1]:
            half = []
            for t in np.linspace(0, PI/2, 10):
                off = q*(1-math.cos(t))
                xy = surround(a-off, b-off, r-off)
                half.append(np.c_[xy, np.full(len(xy), sign*(c-q+q*math.sin(t)))])
            if loft:
                for v in np.linspace(.945,.015,18):
                    xy = v*half[-1][:,:2]
                    half.append(np.c_[xy, sign*(c+loft*(1-(xy[:,0]/(a-q))**2)*(1-(xy[:,1]/(b-q))**2))])
            rings += half if sign>0 else half[::-1]
        points = np.array(rings)
        x,y,z = points.transpose(2,0,1)
        if loft:
            x *= 1+.012*(1-(y/b)**2)
            y *= 1+.018*(1-(x/a)**2)
            z += loft*(.026*np.sin(x*41+y*25+pos[0])+.019*np.sin(x*68-y*52))
        if taper:
            x *= 1-(1-z/c)*taper
            y *= 1-(1-z/c)*taper
        pts = transform(points.reshape(-1,3), pos, rot)
        bounds.append(pts)
        mesh(name, pts, surfaces(*points.shape[:2]), mat)
        if cord:
            for ring in (len(rings)//2-6, len(rings)//2+5):
                piping(transform(points[ring], pos, rot), thread)

    def scatter(x, sign):
        a = b = .164 if bow else min(.195, unit['backCushionHeight']/2000)
        pos = (x, depth/2-(.407 if bow else .269), seat+b*.775)
        rot = (-.316, .094*sign, .162*sign)
        pillow(a, b, pos, rot, seat, transform)

    if bow:
        for x in (-1,1):
            for y in (-1,1):
                pad('Foot',(.058,.058,leg),(x*.26*w,y*(depth/2-.126),leg/2),.028,.003,mat=wood)
        pad('Walnut sill',(w-.12,depth-.097,.075),(0,.0135,.0675),.041,.006,mat=wood)
        pad('Seat rail',(w-.016,depth-.016,deck-.105),(0,0,(deck+.105)/2),.055,.023,.003)
        pad('Back frame',(w-.016,.14,.49),(0,depth/2-.075,deck+.245),.027,.025,.004)
    else:
        for pos in ([-1,0,1] if width>1.5 else [-1,1]):
            for y in (-1,1):
                pad('Foot',(.06,.06,leg),(pos*(width/2-.03),y*(depth/2-.03),leg/2),.007,.003,mat=wood,taper=.08)
        pad('Seat rail',(width,depth,deck-leg),(0,0,(deck+leg)/2),.025,.021,.002)
        pad('Back frame',(width,.035,.48),(0,depth/2-.016,deck+.24),.016,.01,.001)
        arm_top = seat + unit['armRise']/1000
        for s in (-1,1):
            pad('Arm',(arm,arm_top,depth),(s*(w-arm)/2,0,arm_top/2),
                min(.043,arm*.45),.029,.002,(PI/2,0,0),True)
    pitch = width/seats
    for i in range(seats):
        x = pitch*(i-(seats-1)/2)
        pad('Seat',(pitch-.008,depth-.14,seat-deck-.008),(x,-.07,(seat+deck)/2),.042,.032,.011,cord=True)
        height = .352 if bow else unit['backCushionHeight']/1000
        pad('Back pillow',(pitch-.008,height,.155 if bow else .104),(x,depth/2-(.24 if bow else .095),seat+height/2-.006),
            .046,.042,.016,(PI/2-.065,0,0),True)
    count = unit['pillows']
    edge = width/2 - (.365 if bow else .197)
    for x in ([0] if count == 1 else np.linspace(-edge, edge, count)):
        scatter(x, -1 if x < 0 else 1)


def sculpted_layout(plan, offset):
    metals = {}
    other = {}
    for part in plan['shells']:
        origin = np.asarray(part['origin']) / 1000 - (*offset, 0)
        axes = np.asarray(part['axes'])
        surface = part['positions']
        if part['pillow'] and not surface:
            width, height, depth = np.asarray(part['dimensions']) / 1000
            center = origin + np.array([width, height, depth]) @ axes / 2
            side = 1 if center[0] > 0 else -1

            def pose(points, pos, rotation):
                cloth_pts = points @ np.asarray(Euler(rotation).to_matrix()).T
                # Compress the bottom edge under the pillow's weight.
                cloth_pts[:, 2] -= .058 * np.maximum(0, -cloth_pts[:, 2] / (height/2))
                return cloth_pts @ np.array([axes[0], -axes[2], axes[1]]) + pos

            pillow(width/2, height/2, center, (-.155, side*.103, side*.129), origin[2]-.013, pose)
            continue

        mat = accent if part['pillow'] else cloth
        if part['skid']:
            mat = wood
        elif not part['metal'] and not part['pillow'] and part.get('color') not in (None, plan['color']):
            tint = part['color']
            if tint not in other:
                other[tint] = material(tint.lstrip('#'), 'boucle')
            mat = other[tint]
        if part['metal']:
            tint = part.get('color') or '#bf965a'
            if tint not in metals:
                metals[tint] = material(tint.lstrip('#'), 'brass')
            mat = metals[tint]
        if surface:
            pts = np.array(surface).reshape(-1, 3) / 1000 @ axes + origin
            faces = np.array(part['indices']).reshape(-1, 3).tolist()
        elif 'diameter' not in part:
            # Seat-to-post metal straps are rectangular panels.
            size = np.asarray(part['dimensions']) / 1000
            corners = np.array([[x, y, z] for z in [0, 1] for x, y in [(0, 0), (1, 0), (1, 1), (0, 1)]])
            pts = (corners * size) @ axes + origin
            strap = mesh(part['id'], pts, surfaces(2, 4), mat)
            bevel = strap.modifiers.new('Eased edges', 'BEVEL')
            bevel.width, bevel.segments = (.009 if part['skid'] else .001), 3
            bevel.harden_normals = True
            continue
        else:
            # Roll each foot edge into the flat cap so it catches a narrow reflected highlight.
            radius = part['diameter']/2000
            height = part['dimensions'][2]/1000
            bevel = min(.003, radius*.19, height*.18)
            arc = np.linspace(0, 2*PI, 96, endpoint=False)
            rings = []
            for z, sign in [(0, -1), (height, 1)]:
                band = []
                for t in np.linspace(0, PI/2, 6):
                    r = radius - bevel*(1-math.cos(t))
                    h = z - sign*bevel*(1-math.sin(t))
                    band.append(np.c_[radius+r*np.cos(arc), radius+r*np.sin(arc), np.full(len(arc), h)])
                rings += band if sign == 1 else band[::-1]
            pts = np.concatenate(rings) @ axes + origin
            faces = surfaces(len(rings), len(arc))
        bounds.append(pts)
        mesh(part['id'], pts, faces, mat)


def layout(key):
    plan = CATALOG[key]
    offset = [(plan['bounds'][lo]+plan['bounds'][hi])/2 for lo,hi in [('left','right'),('bottom','top')]]
    if key in SCULPT_CAMERAS:
        sculpted_layout(plan, np.array(offset)/1000)
        return SCULPT_CAMERAS[key]
    for unit in plan['pieces']:
        center = (((unit['left']+unit['right'])/2-offset[0])/1000, ((unit['bottom']+unit['top'])/2-offset[1])/1000)
        piece(unit, center, key=='curved')
    return dict(lounge=(32,15),love=(-26,15),city=(24,14),grand=(-22,18),low=(29,18),curved=(17,22),
                left=(27,28),right=(-27,28),trio=(10,22),u=(12,26),duo=(103,31),facing=(108,32))[key]


def studio(scene, azimuth, elevation):
    a, e = np.radians([azimuth, elevation])
    v = Vector((np.sin(a)*np.cos(e), -np.cos(a)*np.cos(e), np.sin(e)))
    orientation = (-v).to_track_quat('-Z','Y')
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.rotation_euler = orientation.to_euler()
    scene.camera = camera
    # Fit the actual vertices to the card while preserving focal length across layouts.
    pts = np.concatenate(bounds)
    center = Vector((pts.max(0)+pts.min(0))/2)
    local = (pts - np.asarray(center)) @ np.asarray(orientation.to_matrix())
    camera.data.lens = 64
    scale = camera.data.lens/36
    aspect = scene.render.resolution_x / scene.render.resolution_y
    dist = np.max(np.abs(local[:, :2])*scale/.425*[1, aspect] + local[:, 2, None])
    camera.location = center + v*float(dist)
    proj = local[:,:2]*scale / (dist-local[:,2,None])
    camera.data.shift_x, camera.data.shift_y = (proj.max(0)+proj.min(0))/2
    # Seamless curved sweep.
    profile = [(-12,0)] + [(3+1.5*math.sin(t),1.5-1.5*math.cos(t)) for t in np.linspace(0,PI/2,33)] + [(4.5,9)]
    wall = mesh('Cyclorama', np.array([(x,y,z) for y,z in profile for x in [-14,14]]),
                [(i,i+1,i+3,i+2) for i in range(0,2*len(profile)-2,2)],material('c3bdb6','plain'))
    wall.rotation_euler.z = a
    for x,y,z,power,size,color in [
        (-3.4,-2.5,4.5,650,3.2,(1,.975,.955)), (3.8,-3,2.6,220,3.1,(.89,.945,1)),
        (1,2.2,4,575,2.8,(1,.96,.91))]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        light = bpy.context.object
        light.data.energy = power
        light.data.color = color
        light.data.shape = 'DISK'
        light.data.size = size
        light.rotation_euler = (-light.location).to_track_quat('-Z','Y').to_euler()


def render_mask(scene, key):
    # Holdouts remove occluded cloth too, including the fabric behind each pillow.
    for obj in scene.objects:
        if obj.type in ('MESH', 'CURVE') and obj.active_material not in (cloth, thread):
            obj.is_holdout = True
    for mat in (cloth, thread):
        tree = mat.node_tree
        emission = tree.nodes.new('ShaderNodeEmission')
        tree.links.new(emission.outputs[0], tree.nodes['Material Output'].inputs['Surface'])
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = 0
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 100
    scene.render.filepath = str(OUT / (key+'-mask.webp'))
    scene.cycles.samples = 48
    scene.cycles.max_bounces = 0
    scene.cycles.use_denoising = False
    bpy.ops.render.render(write_still=True)


def produce(key, masks_only):
    global cloth, thread, wood, accent, bounds
    bounds = []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Soft fill')
    scene.world.color = (.27,.27,.27)
    scene.render.engine = 'CYCLES'
    pref = bpy.context.preferences.addons['cycles'].preferences
    try:
        pref.compute_device_type = 'OPTIX'
        pref.refresh_devices()
        if any(d.type=='OPTIX' for d in pref.devices):
            for d in pref.devices:
                d.use = d.type=='OPTIX'
            scene.cycles.device = 'GPU'
    except TypeError:
        pass
    scene.cycles.samples = 180
    scene.view_settings.exposure = -1.30 if key in SCULPT_CAMERAS else -1.07
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .014
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 7
    scene.cycles.sample_clamp_indirect = 6
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.render.resolution_x = 800
    scene.render.resolution_y = 560
    scene.render.resolution_percentage = 200 if key == 'elegant' else 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 92
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = str(OUT / (key+'.webp'))
    color = CATALOG[key]['color'][1:]
    cloth = material(color, "boucle" if key in SCULPT_CAMERAS else "fabric")
    thread = material(color,'fabric',.8)
    wood = material('6c412b','wood')
    accent = material(CATALOG[key]['pillow'][1:])
    studio(scene, *layout(key))
    if not masks_only:
        bpy.ops.render.render(write_still=True)
    render_mask(scene, key)


for key in requested or CATALOG:
    produce(key, masks_only)
