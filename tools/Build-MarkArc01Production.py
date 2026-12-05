'''Rebuild ARC 01 width variants from the original exact CAD program.'''
import argparse
import csv
import hashlib
import html
import itertools
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
archive = root / 'workshop-models/MUATAZ-ARC-01/MUATAZ-ARC-01-complete-package.zip'

def parameterize(source, width):
    # Width is taken by the long rails and seat spans. The two side assemblies
    # move as units so stock gauges and bore diameters are preserved.
    source = source.replace('# Load-bearing rectangular timber frame.',
        f'WIDTH={width}\nD=WIDTH-2700\ndef edge(x):return x+(D/2 if x>0 else -D/2)\ndef spread(x):return x*(2400+D)/2400\n# Load-bearing rectangular timber frame.', 1)
    updates = {
        'box(2400,65,150,':'box(2400+D,65,150,',
        'box(2200,60,45,':'box(2200+D,60,45,',
        "[('W03',-1167.5),('W04',1167.5)]":"[('W03',edge(-1167.5)),('W04',edge(1167.5))]",
        'side*1167.5':'edge(side*1167.5)',
        'enumerate([-600,0,600],5)':'enumerate(map(spread,[-600,0,600]),5)',
        'enumerate([-1020,-340,340,1020]':'enumerate(map(spread,[-1020,-340,340,1020])',
        "[('P01',-1260),('P02',-1150),('P03',1150),('P04',1260)]":"[('P01',edge(-1260)),('P02',edge(-1150)),('P03',edge(1150)),('P04',edge(1260))]",
        'cx=side*1205':'cx=edge(side*1205)',
        'side*1175':'edge(side*1175)', 'side*1161':'edge(side*1161)', 'side*1152':'edge(side*1152)',
        'enumerate([-1120,0,1120])':'enumerate([edge(-1120),0,edge(1120)])',
        'enumerate([-1000,-750,-500,-250,0,250,500,750,1000],1)':'enumerate(map(spread,[-1000,-750,-500,-250,0,250,500,750,1000]),1)',
        'box(2340,80,3,':'box(2340+D,80,3,',
        "'WEBBING_CROSS_2340x80'":"f'WEBBING_CROSS_{2340+D}x80'",
        '[2520,195,18]':'[2520+D,195,18]',
        'sx=2700/b':'sx=WIDTH/b',
        'enumerate([-555,555])':'enumerate([-555-D/4,555+D/4])',
        'box(1090,740,190)':'box(1090+D/2,740,190)',
        'box(1080,155,300)':'box(1080+D/2,155,300)',
        'box(2500,115,170)':'box(2500+D,115,170)',
        "[('L',-1275,450),('B',0,2100),('R',1275,450)]":"[('L',edge(-1275),450),('B',0,2100+D),('R',edge(1275),450)]",
        'box(2440,810,150)':'box(2440+D,810,150)',
        'box(2350,790,2,':'box(2350+D,790,2,',
        '[2350,790]':'[2350+D,790]', '[2390,830]':'[2390+D,830]',
        'rect(2330,700)':'rect(2330+D,700)', '[2330,700]':'[2330+D,700]', '[2390,760]':'[2390+D,760]',
        'box(2460,22,24)':'box(2460+D,22,24)',
        "[('T02',-1222),('T03',1222)]":"[('T02',edge(-1222)),('T03',edge(1222))]",
        '[1090,740,190]':'[1090+D/2,740,190]', '[1080,155,300]':'[1080+D/2,155,300]',
        "'width':2700":" 'width':WIDTH",
    }
    for old,new in updates.items():
        if old not in source:
            raise ValueError(f'Original ARC 01 source changed: {old}')
        source=source.replace(old,new)
    # Translate each bridge end contour before reconnecting its straight spans.
    source,n=re.subn(r'(?m)^bridge_wire=.*$',lambda line:re.sub(r'(-?\d+(?:\.\d+)?)(?=,\d+(?:\.\d+)?[),])',
        lambda value:'edge('+value[0]+')',line[0]),source)
    if n!=1:
        raise ValueError('Original bridge not found')
    return source

def cutting_drawings(work,model):
    import cadquery as cq
    folder=work/'drawings'/'part-sheets'
    folder.mkdir()
    rows=[]
    for item in model['definitions']:
        if item['category'] not in {'wood','plywood','base','trim'}:
            continue
        ident=item['definition_id']
        shape=cq.importers.importStep(str(work/item['step_path'])).val()
        dimensions=' × '.join(f'{value:.3f}' for value in item['dimensions_mm'])
        for label,axis in [('XY',(0,0,1)),('XZ',(0,-1,0)),('YZ',(1,0,0))]:
            svg=cq.exporters.getSVG(shape,{'width':1000,'height':650,'projectionDir':axis,'showAxes':False})
            title=html.escape(f'{ident} · {label} · {dimensions} mm')
            svg=re.sub(r'(<svg\b[^>]*>)',lambda match:match[1]+f'<title>{title}</title><text x="30" y="28" font-size="16">{title}</text>',svg,count=1,flags=re.S)
            (folder/f'{ident}-{label}.svg').write_text(svg,encoding='utf-8')
        rows.append(f'<li>{html.escape(ident)} · {dimensions} mm · '+ ' · '.join(f'<a href="part-sheets/{ident}-{view}.svg">{view}</a>' for view in ('XY','XZ','YZ'))+'</li>')
    (work/'drawings'/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>ARC 01 workshop drawings</title><h1>ARC 01 workshop drawings</h1><p>Dimensions in millimetres. Use the STEP geometry and drilling schedules for machining coordinates.</p><ul>'+''.join(rows)+'</ul>',encoding='utf-8')

def verify_machining(work,model):
    import cadquery as cq
    import ezdxf
    holes=model['machining_holes']
    connections=model['connections']
    if len(holes)!=116 or not connections:
        raise ValueError('Incomplete machining')
    by_joint={connection['connection_id']:connection for connection in connections}
    for key,group in itertools.groupby(sorted(holes,key=lambda hole:hole['connection_id']),key=lambda hole:hole['connection_id']):
        joint=by_joint[key]
        if joint['joint_type'].startswith('steel_L'):
            continue  # This bracket intentionally uses two perpendicular axes.
        batch=list(group)
        if any(hole['center_world_mm']!=batch[0]['center_world_mm'] or hole['axis_world']!=batch[0]['axis_world'] or hole['diameter_mm']!=batch[0]['diameter_mm'] for hole in batch):
            raise ValueError(f'Non-coaxial joint: {key}')
    if any(hole['removed_volume_mm3']<=0 for hole in holes):
        raise ValueError('A drill misses material')
    for path in (work/'drawings'/'dxf').glob('*.dxf'):
        document=ezdxf.readfile(path)
        if document.header['$INSUNITS']!=4 or not document.modelspace().query('*[layer=="PROFILE_CUT"]') or document.audit().errors:
            raise ValueError(f'Invalid cutting file: {path}')
    with (work/'drawings'/'drilling.csv').open('w',encoding='utf-8-sig',newline='') as stream:
        writer=csv.writer(stream)
        writer.writerow(['part','joint','diameter_mm','depth_mm','entry_x_mm','entry_y_mm','entry_z_mm','direction_x','direction_y','direction_z'])
        for part in model['parts']:
            for hole in part['machining_features']:
                writer.writerow([part['part_id'],hole['connection_id'],hole['diameter_mm'],hole['depth_mm'],*hole['entry_local_mm'],*hole['drill_direction_local']])
    (work/'drawings'/'connections.json').write_text(json.dumps(connections,ensure_ascii=False,indent=2),encoding='utf-8')

def signatures(model):
    return {(hole['part_id'],hole['connection_id'],hole['diameter_mm'],tuple(hole['axis_world'])):hole['depth_mm']
            for hole in model['machining_holes']}

def contacts(verification):
    return {tuple(sorted(contact['parts'])) for contact in verification['geometric_face_contacts']}

def compare_interface(model,verification,baseline,baseline_verification,width):
    prior=signatures(baseline)
    revised=signatures(model)
    if prior.keys()!=revised.keys() or any(abs(prior[key]-revised[key])>.03 for key in prior):
        raise ValueError('A bore changed gauge, axis or engagement depth')
    if contacts(verification)!=contacts(baseline_verification):
        raise ValueError('Structural contact pairs changed')
    inspected=next(part for part in model['parts'] if part['part_id']=='U01')
    for nominal,actual in zip((width,1020,630),inspected['dimensions_mm']):
        if abs(nominal-actual)>.03:
            raise ValueError('Incorrect exterior dimensions')
    return len(contacts(verification))

def build(width,output):
    if not isinstance(width,int) or not 2600<=width<=2800:
        raise ValueError('Supported width is 2600–2800 mm at the original depth and height')
    with archive.open('rb') as handle:
        if hashlib.file_digest(handle,'sha256').hexdigest()!='9f582261a04f80523fe9b5c394911e001c2b86e45d181aec893a8919565ae807':
            raise ValueError('The source package differs from the verified ARC 01 P01 bundle')
    with tempfile.TemporaryDirectory(prefix=f'mark-arc01-{width}-') as scratch:
        work=Path(scratch)
        with ZipFile(archive) as package:
            baseline=json.loads(package.read('MUATAZ-ARC-01/data/manifest.json'))
            baseline_verification=json.loads(package.read('MUATAZ-ARC-01/data/structural_geometry_check.json'))
            for file in ('source_builder.py','annotate_exports.py','verify_geometry.py'):
                path=work/'cad'/file
                path.parent.mkdir(exist_ok=True)
                source=package.read(f'MUATAZ-ARC-01/cad/{file}').decode()
                if file=='source_builder.py':
                    source=parameterize(source,width)
                path.write_text(source,encoding='utf-8')
        subprocess.run([sys.executable,str(work/'cad'/'source_builder.py')],check=True,
                       env={**os.environ,'PYTHONUTF8':'1'})
        model=json.loads((work/'data'/'manifest.json').read_text(encoding='utf-8'))
        verification=json.loads((work/'data'/'structural_geometry_check.json').read_text(encoding='utf-8'))
        if verification['status']!='passed' or model['nominal_dimensions_mm']['width']!=width:
            raise ValueError('Engineering checks failed')
        contact_count=compare_interface(model,verification,baseline,baseline_verification,width)
        cutting_drawings(work,model)
        verify_machining(work,model)
        report={'source':'P01','variant':f'P01-W{width}','dimensions_mm':model['nominal_dimensions_mm'],
                'structural_parts_checked':verification['structural_piece_count'],'bore_count':len(model['machining_holes']),'contact_pairs':contact_count,
                'placed_STEP_tolerance_mm':verification['STEP_placed_bounds_tolerance_mm'],
                'geometric_check':'passed','physical_fit_and_load_test':'required'}
        (work/'data'/'manufacturing-verification.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        output.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=output.parent,suffix='.tmp',delete=False) as handle:
            staged=Path(handle.name)
        try:
            with ZipFile(staged,'w',compression=ZIP_DEFLATED) as result:
                for path in sorted(work.rglob('*')):
                    if path.is_file() and ('meshes' not in path.parts and '__pycache__' not in path.parts):
                        result.write(path,path.relative_to(work))
            os.replace(staged,output)
        finally:
            staged.unlink(missing_ok=True)
        print(json.dumps(report),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,required=True,help='Whole millimetres, 2600–2800; fit checks run before packaging')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    build(args.width,args.output)
