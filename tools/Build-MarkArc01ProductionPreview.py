'''Create AR previews from the already verified machining STEP archives.'''
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

import cadquery as cq

root=Path(__file__).resolve().parents[1]
production=root/'workshop-models/MUATAZ-ARC-01/production'
builder=root/'tools/Build-MarkArc01Ar.py'

def build(width,blender,depth=1020,height=780):
    combined=(depth,height)!=(1020,780)
    identifier=f'{width}-D{depth}-H{height}' if combined else str(width)
    stem=f'muataz-arc-01-w{identifier.lower()}'
    source=production/f'MUATAZ-ARC-01-W{identifier}.zip'
    reports=json.loads((production/'verified-reports.json').read_text(encoding='utf-8'))
    with source.open('rb') as handle:
        if hashlib.file_digest(handle,'sha256').hexdigest()!=reports[identifier]['sha256']:
            raise ValueError('Production archive checksum differs')
    with tempfile.TemporaryDirectory(prefix=f'mark-arc01-ar-{width}-') as folder, ZipFile(source) as bundle:
        model=json.loads(bundle.read('data/manifest.json'))
        assert all(model['nominal_dimensions_mm'][key]==size for key,size in [('width',width),('depth',depth),('height',height)])
        stage=next(item for item in model['stages'] if item['id']=='06_finished')
        work=Path(folder)
        meshes=work/'verified-meshes.zip'
        prefix='MUATAZ-ARC-01/'
        with ZipFile(meshes,'w') as preview:
            checks=[]
            definitions={}
            for piece in model['parts']:
                if piece['group'] not in stage['visible_groups']:
                    continue
                definition=piece['definition_id']
                if definition not in definitions:
                    step=work/'source.step'
                    step.write_bytes(bundle.read(piece['step_path'].replace(chr(92),'/')))
                    definitions[definition]=cq.importers.importStep(str(step)).val()
                shape=definitions[definition].translate(piece['individual_step_origin_world_mm'])
                stl=work/'part.stl'
                cq.exporters.export(shape,str(stl),tolerance=.4,angularTolerance=.12)
                data=stl.read_bytes()
                piece['mesh_path']=piece['mesh_path'].replace(chr(92),'/')
                preview.writestr(prefix+piece['mesh_path'],data)
                checks.append({'path':piece['mesh_path'],'sha256':hashlib.sha256(data).hexdigest()})
            preview.writestr(prefix+'data/manifest.json',json.dumps(model,ensure_ascii=False))
            preview.writestr(prefix+'PACKAGE_CONTENTS.json',json.dumps({'files':checks}))
        subprocess.run([str(blender),'-b','--factory-startup','--python-exit-code','2','--python',str(builder),
                        '--',str(meshes),str(production/'preview'),stem],check=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,choices=[2600,2675,2800],required=True)
    parser.add_argument('--depth',type=int,default=1020)
    parser.add_argument('--height',type=int,default=780)
    parser.add_argument('--blender',type=Path,required=True)
    args=parser.parse_args()
    build(args.width,args.blender,args.depth,args.height)
