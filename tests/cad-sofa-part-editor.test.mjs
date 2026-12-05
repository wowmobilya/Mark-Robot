import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {catalog,createCatalogPart} from '../cad-parts-catalog.mjs';
import {configureSofaPart} from '../cad-sofa-part-editor.mjs';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';

const list=catalog.filter(p=>['seating','upholstery'].includes(p.group));
const get=id=>list.find(p=>p.id===id);
test('every seat and upholstery catalog entry preserves its actual stock outline by default',()=>{
  for(const entry of list){
    const base=createCatalogPart(entry.id,{},'ar');
    assert.deepEqual(configureSofaPart(core,entry,base),core.validatePart(base));
  }
});
test('each seat profile has a working geometry control and keeps its overall dimensions',()=>{
  const sample={wing:65,dog:80,triangle:45,taper:18,trap:24,wedge:50,crown:40,arch:52,saddle:58,rocker:117,ellipse:3.4};
  for(const e of list){
    const stock=createCatalogPart(e.id),v=sample[e.profile];
    const changed=configureSofaPart(core,e,stock,v?{shape:v}:{profile:'chamfer',amount:4});
    assert.deepEqual(core.size(changed),core.size(stock),e.id);
    assert.notDeepEqual(core.partVertices(changed),core.partVertices(stock),e.id);
    assert.doesNotThrow(()=>makeCadAssemblyGlb([changed],core),e.id);
  }
});
test('notched rail and radiused deck survive document save, DXF and assembly export',()=>{
  const e=get('front-seat-rail'),base=createCatalogPart(e.id,{width:800,height:115,thickness:25},'en');
  const rail=configureSofaPart(core,e,base,{profile:'notch',offset:100,cutWidth:65,amount:22,mirror:true,quantity:'4',grade:'18-ply birch',finish:'plywood'});
  assert.equal(rail.thickness,25);assert.equal(rail.material,'18-ply birch');assert.equal(rail.quantity,4);
  assert.equal(rail.finish,'plywood');assert.equal(core.area(rail),800*115-65*22);
  assert(rail.points.some(([x,y])=>x===635&&y===22));assert(rail.points.some(([x,y])=>x===700&&y===22));
  const deck=get('seat-deck'),pad=configureSofaPart(core,deck,createCatalogPart(deck.id),{profile:'rounded',amount:25});
  const p={...core.emptyProject('Cut profiles'),parts:[rail,pad]};
  const saved=core.parseProject(core.exportProject(p));assert.deepEqual(saved.parts,[rail,pad]);
  const dxf=core.exportDxf(saved);assert.match(dxf,/\r\n42\r\n/);
  const imported=core.importDxf(dxf);assert.deepEqual(imported.parts[0].points,rail.points);assert.equal(imported.parts[1].radius,25);
  assert.doesNotThrow(()=>makeCadAssemblyGlb(saved.parts,core));
  for(const options of [{profile:'notch',offset:750,cutWidth:60,amount:20},{profile:'notch',amount:115},{profile:'rounded',amount:60},{quantity:1.5},{quantity:0},{grade:'x'.repeat(161)}]){
    assert.throws(()=>configureSofaPart(core,e,base,options));
  }
});
