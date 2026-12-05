# Run Blender in background mode with this script to regenerate the ARC 01 phone assets.
import hashlib
import json
import math
import struct
import sys
from pathlib import Path
import zipfile

import bpy
from mathutils import Matrix
from pxr import Usd, UsdGeom

root = Path(__file__).resolve().parents[1]
package = root / 'workshop-models' / 'MUATAZ-ARC-01'
options=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
output=Path(options[1]) if len(options)==3 else package / 'preview'
output.mkdir(parents=True,exist_ok=True)
source=Path(options[0]) if len(options)==3 else package / 'MUATAZ-ARC-01-complete-package.zip'
stem=options[2] if len(options)==3 else 'muataz-arc-01'
project_mesh="--project" in options
with zipfile.ZipFile(source) as archive:
    prefix = 'MUATAZ-ARC-01/'
    manifest = json.loads(archive.read(prefix+'data/manifest.json'))
    entries = json.loads(archive.read(prefix+'PACKAGE_CONTENTS.json'))['files']
    expected = {entry['path']: entry['sha256'] for entry in entries}
    stage = next(stage for stage in manifest['stages'] if stage['id'] == '06_finished')
    pieces = manifest['parts'] if project_mesh else [part for part in manifest['parts'] if part['group'] in stage['visible_groups']]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1
    materials = {}
    swatches = {
        'ivory_fabric': (0.70, 0.61, 0.49),
        'dark_finished_beech': (0.082, 0.043, 0.023),
        'walnut_finish': (0.23, 0.111, 0.049),
        'charcoal_undercloth': (0.043, 0.043, 0.041),
        'charcoal_deck_felt': (0.07, 0.064, 0.056),
        'charcoal_nonwoven': (0.045, 0.044, 0.042),
    }
    import tempfile
    with tempfile.TemporaryDirectory() as work:
        for part in pieces:
            if part['mesh_coordinates'] != 'assembled_absolute':
                raise ValueError('Expected assembled absolute mesh coordinates')
            name = part['mesh_path']
            data = archive.read(prefix+name)
            if hashlib.sha256(data).hexdigest() != expected[name]:
                raise ValueError(f'Invalid source checksum: {name}')
            stl = Path(work) / (part['part_id']+'.stl')
            stl.write_bytes(data)
            bpy.ops.wm.stl_import(filepath=str(stl), global_scale=.001, forward_axis='Y', up_axis='Z')
            obj = bpy.context.object
            obj.name = part['part_id']
            obj.data.transform(obj.matrix_world)
            obj.matrix_world = Matrix.Identity(4)
            material_name = part['material']
            if material_name not in materials:
                material = bpy.data.materials.new(material_name)
                material.use_nodes = True
                material.diffuse_color = (*swatches.get(material_name, {'foam':(.82,.72,.42),'padding':(.75,.74,.68),'webbing':(.15,.20,.16),'hardware':(.35,.29,.22)}.get(part['group'],(.48,.31,.16))),1)
                shader = material.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Base Color'].default_value = material.diffuse_color
                shader.inputs['Roughness'].default_value = .9 if 'fabric' in material_name else .72
                materials[material_name] = material
            obj.data.materials.append(materials[material_name])
            if material_name == 'ivory_fabric':
                for polygon in obj.data.polygons:
                    polygon.use_smooth = True

glb = output / (stem+('-project.glb' if project_mesh else '.glb'))
usdz = output / (stem+'.usdz')
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_texcoords=False, export_animations=False)
if project_mesh:
    payload = glb.read_bytes()
    gltf = json.loads(payload[20:20+struct.unpack_from('<I',payload,12)[0]])
    assert sorted(node['name'] for node in gltf['nodes']) == sorted(part['part_id'] for part in pieces)
    assert all(not any(key in node for key in ('matrix','translation','rotation','scale','children')) for node in gltf['nodes'])
    print('Editable assembly:',len(pieces),'original mesh parts,',glb.stat().st_size,'bytes')
    sys.exit(0)
bpy.ops.wm.usd_export(filepath=str(usdz), convert_orientation=True, export_global_forward_selection='NEGATIVE_Z',
                      export_global_up_selection='Y', meters_per_unit=1, export_animation=False, root_prim_path='/ARC01')

def check(label, lower, upper):
    estimated = dict(zip(('width','height','depth'), (upper[i]-lower[i] for i in range(3))))
    for axis, size in estimated.items():
        if not math.isclose(size, manifest['nominal_dimensions_mm'][axis]/1000, abs_tol=.002):
            raise ValueError(f'{label} has incorrect {axis}: {size} m')
    if abs(lower[1]) > .002:
        raise ValueError(f'{label} does not rest on the ground: {lower[1]} m')
    return estimated

data = glb.read_bytes()
size = struct.unpack_from('<I',data,12)[0]
gltf = json.loads(data[20:20+size])
positions = [gltf['accessors'][primitive['attributes']['POSITION']]
             for mesh in gltf['meshes'] for primitive in mesh['primitives']]
assert all(not any(key in node for key in ('matrix','translation','rotation','scale')) for node in gltf['nodes'])
print('GLB', check('GLB',[min(p['min'][i] for p in positions) for i in range(3)],
                      [max(p['max'][i] for p in positions) for i in range(3)]))
usd = Usd.Stage.Open(str(usdz))
assert UsdGeom.GetStageUpAxis(usd) == 'Y' and UsdGeom.GetStageMetersPerUnit(usd) == 1
bounds = UsdGeom.BBoxCache(Usd.TimeCode.Default(), [UsdGeom.Tokens.default_]).ComputeWorldBound(usd.GetDefaultPrim()).ComputeAlignedBox()
print('USDZ', check('USDZ', bounds.GetMin(), bounds.GetMax()))
print('Pieces',len(pieces),'triangles',sum(len(o.data.polygons) for o in bpy.context.scene.objects))
