import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import '../mark-designer/web/step-browser.js';

const parts=['xy','xz','yz','rotated','mirrored','plain'].map((id,i)=>({
  id,plane:['xy','xz','yz'].includes(id)?id:'xy',origin:[i*400,10,15],thickness:18,
  outline:[[0,0],[245,0],[245,60],[0,60]],
  basis:id==='rotated'?[[.8,.6,0],[-.6,.8,0],[0,0,1]]:id==='mirrored'?[[-1,0,0],[0,1,0],[0,0,1]]:undefined,
  holes:id==='plain'?[]:[{x:20,y:30,diameter:12,kind:'bolt'},{x:150,y:25,diameter:8,kind:'dowel'}]
}));
const step=globalThis.MarkDesignerStep({name:'Bored sofa rails',parts});

test('every physical edge in each panel is shared twice in opposite directions, including analytic bores',()=>{
  assert.equal(step.match(/=CYLINDRICAL_SURFACE\(/g).length,10);
  assert.equal(step.match(/=CIRCLE\(/g).length,20);
  assert.equal(step.match(/=FACE_BOUND\(/g).length,20);
  assert.equal(step.match(/=MANIFOLD_SOLID_BREP\(/g).length,parts.length);
  const edges=new Map([...step.matchAll(/(#\d+)=EDGE_CURVE\(/g)].map(([,id])=>[id,[]]));
  for(const [,edge,sign] of step.matchAll(/=ORIENTED_EDGE\('',\*,\*,(#\d+),\.(T|F)\.\)/g))edges.get(edge).push(sign);
  for(const [id,uses] of edges)assert.deepEqual(uses.sort(),['F','T'],id);
});

test('independent OCCT reader validates manifold solids, analytic faces and net volumes',
  {skip:!process.env.CADQUERY_PYTHON},()=>{
    const dir=mkdtempSync(join(tmpdir(),'mark-step-bores-')),file=join(dir,'rails.step');
    try{
      writeFileSync(file,step);
      const result=execFileSync(process.env.CADQUERY_PYTHON,['-c',[
        'import cadquery as cq, json, sys',
        'solids=cq.importers.importStep(sys.argv[1]).val().Solids()',
        'print(json.dumps([[s.isValid(),s.Volume(),sum(f.geomType()=="CYLINDER" for f in s.Faces())] for s in solids]))'
      ].join('\n'),file],{encoding:'utf8'});
      const rows=JSON.parse(result);assert.equal(rows.length,parts.length);
      for(const [i,[valid,volume,cylinders]] of rows.entries()){
        assert.equal(valid,true);assert.equal(cylinders,2*parts[i].holes.length);
        const area=245*60-parts[i].holes.reduce((s,h)=>s+Math.PI*(h.diameter/2)**2,0);
        assert(Math.abs(volume-18*area)<1e-6);
      }
    }finally{rmSync(dir,{recursive:true,force:true});}
  });
