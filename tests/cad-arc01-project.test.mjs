import {arcSizes} from '../cad-arc01-sizes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readAssembly,defaults,partDefaults,renderAssembly,validateProject,productionFile,productionIssues,localProductionRequest} from '../cad-arc01-project.mjs';

const root=new URL('../workshop-models/MUATAZ-ARC-01/',import.meta.url);
const model=JSON.parse(readFileSync(new URL('data/manifest.json',root)));
const asset=readFileSync(new URL('preview/muataz-arc-01-project.glb',root));
const assembly=readAssembly(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength));

test('unedited assembly stages select original parts and preserve the exact source vertex bytes',async()=>{
  assert.equal(assembly.gltf.nodes.length,161);
  assert.deepEqual(new Set(assembly.gltf.nodes.map(n=>n.name)),new Set(model.parts.map(p=>p.part_id)));
  for(const stage of model.stages){
    const expected=model.parts.filter(p=>stage.visible_groups.includes(p.group)).map(p=>p.part_id);
    const output=renderAssembly(assembly,model,defaults(model),stage);
    assert.equal(output.count,expected.length);
    const version=readAssembly(await output.file.arrayBuffer());
    assert.deepEqual(new Set(version.gltf.scenes[version.gltf.scene].nodes.map(i=>version.gltf.nodes[i].name)),new Set(expected));
    assert.deepEqual(version.gltf.nodes,assembly.gltf.nodes);
    assert.deepEqual(new Uint8Array(version.binary),new Uint8Array(assembly.binary));
  }
});

test('edited dimensions, material and visibility round trip without altering the base mesh',async()=>{
  const source=model.parts.find(p=>p.part_id==='W01');
  const w01=partDefaults(assembly.gltf,source);
  const original=defaults(model);
  const revision=validateProject({...original,dimensions:[2800,780,1020],edits:{
    W01:{...w01,size:[2400,145,65],material:'Oak',color:'#458272',offset:[0,25,0]},
    W02:{...partDefaults(assembly.gltf,model.parts.find(p=>p.part_id==='W02')),hidden:true}
  }},model);
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(revision)),model),revision);
  const {file}=renderAssembly(assembly,model,revision,model.stages.find(s=>s.id==='01_wood_parts'));
  const {gltf}=readAssembly(await file.arrayBuffer());
  const node=gltf.nodes.find(n=>n.name==='W01');
  assert.ok(Math.abs(node.scale[0]-2800/2700)<1e-10);
  assert.ok(Math.abs(node.scale[1]-145/150)<1e-10);
  assert.equal(gltf.materials[gltf.meshes[node.mesh].primitives[0].material].name,'Oak');
  assert.ok(!gltf.scenes[gltf.scene].nodes.some(i=>gltf.nodes[i].name==='W02'));
  assert.throws(()=>validateProject({...revision,dimensions:[-1,780,1020]},model));
});

test('engineering packages are scoped to verified widths and unmodified construction',()=>{
  const base=defaults(model);
  assert.equal(productionFile(base),'MUATAZ-ARC-01-complete-package.zip');
  for(const width of [2600,2675,2800]){
    const file=productionFile({...base,dimensions:[width,780,1020]});
    assert.equal(file,`production/MUATAZ-ARC-01-W${width}.zip`);
    assert.ok(readFileSync(new URL(file,root)).length>1000000);
  }
  assert.equal(productionFile({...base,dimensions:[2799,780,1020]}),null);
  assert.equal(productionFile({...base,dimensions:[2800,790,1020]}),null);
  assert.equal(productionFile({...base,dimensions:[2800,780,1021]}),null);
  assert.equal(productionFile({...base,edits:{W01:{material:'Oak'}}}),null);
});

test('published checks match the exact manufacturing packages',()=>{
  const base=defaults(model);
  const reports=JSON.parse(readFileSync(new URL('production/verified-reports.json',root)));
  for(const {id,width,height,depth} of arcSizes){
    const report=reports[id];
    const file=productionFile({...base,dimensions:[width,height,depth]});
    assert.equal(createHash('sha256').update(readFileSync(new URL(file,root))).digest('hex'),report.sha256);
    assert.equal(report.dimensions_mm.width,width);
    assert.equal(report.dimensions_mm.depth,depth);
    assert.equal(report.dimensions_mm.height,height);
    assert.equal(report.geometric_check,'passed');
    assert.equal(report.bore_count,116);
    assert.equal(report.structural_parts_checked,31);
    assert.equal(report.contact_pairs,51);
  }
  assert.deepEqual(productionIssues({...base,dimensions:[2799,790,1010],edits:{W01:{}}}),['width','depth','height','parts']);
});

test('mobile request is limited to supported local design bounds',()=>{
  const base=defaults(model);
  assert.deepEqual(localProductionRequest({...base,dimensions:[2700,790,1030]}),
    {format:'markcad-arc01-production-request',source:'P01',units:'mm',width:2700,depth:1030,height:790});
  assert.equal(localProductionRequest({...base,dimensions:[2700,810,1030]}),null);
  assert.equal(localProductionRequest({...base,edits:{W01:{}}}),null);
});

test('foam workshop recipes round-trip for real foam parts in stack order and reject invalid inputs',()=>{
  const project=defaults(model),id=model.parts.find(p=>p.group==='foam').part_id;
  const layers=[{material:'HR 35',mm:80},{material:'VISCO',mm:15.5}];
  const saved=validateProject({...project,foamRecipes:{[id]:layers}},model);
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(saved)),model).foamRecipes[id],layers);
  assert.equal(productionFile(saved),productionFile(project));
  assert.deepEqual(validateProject(project,model).foamRecipes,undefined);
  assert.throws(()=>validateProject({...project,foamRecipes:{W01:layers}},model));
  for(const mm of [0,-5,'22',NaN])assert.throws(()=>validateProject({...project,foamRecipes:{[id]:[{material:'HR',mm}]}},model));
});

test('throw pillows are visual accessories in finished views and preserve original CNC geometry',async()=>{
  const original=defaults(model);
  const revision=validateProject({...original,dimensions:[2600,760,1000],throwPillows:{count:4,size:450,finish:'olive'}},model);
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(revision)),model),revision);
  assert.equal(productionFile(revision),null);assert.equal(localProductionRequest(revision),null);
  assert.deepEqual(productionIssues(revision),['pillows']);
  for(const stage of model.stages){
    const {gltf,binary}=readAssembly(await renderAssembly(assembly,model,revision,stage).file.arrayBuffer());
    const pillows=gltf.scenes[gltf.scene].nodes.map(i=>gltf.nodes[i]).filter(n=>n.extras?.role==='decorative-pillow');
    assert.equal(pillows.length,stage.visible_groups.includes('upholstery')?4:0);
    assert.equal(gltf.buffers[0].byteLength<=binary.byteLength-8,true);
    if(!pillows.length)continue;
    assert.deepEqual(pillows.map(p=>p.extras.seat),['U02','U03','U02','U03']);
    assert.ok(pillows[0].translation[0]<pillows[2].translation[0]);
    assert.equal(Math.abs(pillows[0].translation[0]),pillows[1].translation[0]);
    assert.ok(pillows[0].rotation[0]<0);
    assert.ok(Math.abs(pillows[0].translation[1]-pillows[0].scale[1]*.49-.44*760/780)<1e-8);
    for(const n of pillows){
      const primitive=gltf.meshes[n.mesh].primitives[0],position=gltf.accessors[primitive.attributes.POSITION];
      assert.ok(position.count>2000);assert.match(gltf.materials[primitive.material].name,/olive/);
      const view=gltf.bufferViews[position.bufferView];assert.ok(view.byteOffset>=assembly.binary.byteLength-8);
    }
  }
  const isolated=readAssembly(await renderAssembly(assembly,model,revision,model.stages[0],'U02').file.arrayBuffer());
  assert.equal(isolated.gltf.scenes[0].nodes.length,1);
  assert.throws(()=>validateProject({...original,throwPillows:{count:5,size:350,finish:'clay'}},model));
  const removed=validateProject({...original,throwPillows:{count:0,size:400,finish:'match'}},model);
  assert.deepEqual(removed,original);assert.equal(productionFile(removed),productionFile(original));
});

test('portable ARC project restores independent textiles on inner shell and one of two shared-instance throw pillows',async t=>{
  const {fabricAssignments,mergeFabrics,dressArcFile}=await import('../modules/cad/arc-fabric-assignments.mjs');
  const initial={...defaults(model),throwPillows:{count:2,size:400,finish:'match'}};
  const rows=[{node:'Throw pillow 1',face:'all',fabric:'curly_teddy_natural',tint:'#556755'},{node:'U01',face:'inner',fabric:'velour_velvet',tint:'#c4b4a5'}];
  const saved=validateProject({...initial,...mergeFabrics([],rows)},model),loaded=validateProject(JSON.parse(JSON.stringify(saved)),model);
  assert.deepEqual(loaded.upholstery,rows);
  assert.throws(()=>fabricAssignments([{...rows[0],node:'B01'}]));assert.throws(()=>fabricAssignments([{...rows[0],fabric:'not-real'}]));
  assert.equal(mergeFabrics(rows,[{...rows[1],face:'all'}]).upholstery.length,2);
  t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(url)));
  const {file}=renderAssembly(assembly,model,loaded,model.stages.find(s=>s.id==='06_finished'));
  const {gltf}=readAssembly(await (await dressArcFile(file,loaded.upholstery)).arrayBuffer());
  const nodes=Object.fromEntries(gltf.nodes.map(n=>[n.name,n])),mesh=n=>gltf.meshes[nodes[n].mesh],m=i=>gltf.materials[i];
  assert.notEqual(nodes['Throw pillow 1'].mesh,nodes['Throw pillow 2'].mesh);
  assert.equal(m(mesh('Throw pillow 1').primitives[0].material).extras.markDye,'#556755');
  assert.equal(m(mesh('Throw pillow 2').primitives[0].material).extras?.markDye,undefined);
  const cover=face=>m(mesh('U01').primitives.find(p=>p.extras.markUpholsteryFace===face).material).extras;
  assert.equal(cover('inner').markUpholstery,'velour_velvet');assert.equal(cover('outer')?.markDye,undefined);
});
