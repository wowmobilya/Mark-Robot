import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {planSheets,sheetDxf} from '../cad-sheet-layout.mjs';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';

function envelope(part){
  const transform=rigidTransform(part.pose);
  const points=core.partVertices(part).flatMap(([x,y])=>[0,part.thickness].map(z=>transform.point([x,y,z])));
  return [0,1,2].map(axis=>[Math.min(...points.map(p=>p[axis])),Math.max(...points.map(p=>p[axis]))]);
}
function verifyAssembly(spec){
  const parts=buildWardrobe(spec,'ar');
  const project={...core.emptyProject('خزانة'),parts};
  assert.deepEqual(core.parseProject(core.exportProject(project)),project);
  const boxes=parts.map(envelope);
  for(const [i,size] of [spec.width,spec.depth,spec.height].entries()){
    assert.ok(Math.abs(Math.min(...boxes.map(b=>b[i][0])))<1e-6);
    assert.ok(Math.abs(Math.max(...boxes.map(b=>b[i][1]))-size)<1e-6);
  }
  for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){
    const overlap=boxes[a].every(([lo,hi],i)=>Math.min(hi,boxes[b][i][1])-Math.max(lo,boxes[b][i][0])>1e-6);
    assert.equal(overlap,false,parts[a].id+' intersects '+parts[b].id);
  }
  return parts;
}
test('mixed wardrobe has a precise overall envelope and disjoint individually editable parts',()=>{
  const spec=defaultWardrobe();
  spec.bays[0].doors=0;
  spec.bays[1].weight=1.5;
  spec.bays[1].doors=2;
  const parts=verifyAssembly(spec);
  const part=id=>parts.find(p=>p.id===id);
  assert.equal(part('bay-1-door-1'),undefined);
  assert.equal(part('bay-2-door-2').finish,spec.exteriorFinish);
  assert.equal(part('bay-2-shelf-1').finish,spec.interiorFinish);
  assert.equal(part('bay-1-rail').fabrication,false);
  assert.ok(part('bay-2-shelf-1').width>part('bay-1-shelf-1').width);
  assert.equal(parts.filter(p=>p.id.startsWith('bay-2-drawer-')).length,12);
  assert.equal(new Set(parts.map(p=>p.furnitureUnit.id)).size,1);
  assert.ok(part('bay-2-drawer-1-front').name.includes('درج'));
});
test('open backless case keeps exact depth and all woodland parts nest and export',()=>{
  const spec=defaultWardrobe();spec.back=false;
  for(const bay of spec.bays)bay.doors=0;
  const parts=verifyAssembly(spec);
  assert.ok(!parts.some(p=>p.id==='back'));
  const sheets=planSheets(parts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
  const sheetIds=sheets.flatMap(s=>s.placements.map(piece=>piece.part.id)).sort();
  assert.deepEqual(sheetIds,parts.filter(p=>p.fabrication!==false).map(p=>p.id).sort());
  for(const sheet of sheets)assert.match(sheetDxf(sheet,2800,2440,core),/LWPOLYLINE/);
});
test('recessed plinth has a uniform finish on its exposed perimeter',()=>{
  const spec={...defaultWardrobe(),baseStyle:'recessed',exteriorFinish:'oak',interiorFinish:'matte-ivory'};
  const parts=verifyAssembly(spec);
  const supports=parts.filter(p=>p.id.startsWith('plinth-support-'));
  for(const part of [parts.find(p=>p.id==='plinth-front'),parts.find(p=>p.id==='plinth-back'),supports[0],supports.at(-1)]){
    assert.equal(part.finish,'oak',part.id);
    assert.equal(part.pose.origin[2],0);
  }
  assert.ok(supports.slice(1,-1).every(part=>part.finish==='matte-ivory'));
});
test('maximum configuration fits native project limits and validates as disjoint solids',()=>{
  const spec={...defaultWardrobe(),width:4700,height:3000,bays:Array.from({length:6},()=>({drawers:4,shelves:8,rail:true,doors:2}))};
  const parts=verifyAssembly(spec);
  assert.ok(parts.length<=core.limits.parts);
});
test('rejects impossible geometry and malformed settings rather than exporting it',()=>{
  for(const [change,code] of [
    [s=>{s.height=NaN;},'size'],[s=>{s.bays=[];},'size'],
    [s=>{s.bays[0].drawers=1.5;},'size'],[s=>{s.exteriorFinish='custom';},'size'],
    [s=>{s.bays[1].weight=null;},'size'],[s=>{s.width=350;},'bayWidth'],
    [s=>{s.height=600;s.bays[0].drawers=4;},'bayHeight']
  ]){
    const spec=defaultWardrobe();change(spec);
    assert.throws(()=>buildWardrobe(spec),err=>err instanceof RangeError&&err.code===code);
  }
  const spec=defaultWardrobe();spec.bays[0].shelves=8;
  assert.equal(defaultWardrobe().bays[0].shelves,1);
});
