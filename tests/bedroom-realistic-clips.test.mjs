import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {slidingDrawerScene,wardrobeDoorScene,makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
function model(parts){
  const bytes=makeRealisticWardrobeGlb(parts,core,new Map(),true);
  const n=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
}
test('individual drawers share the closed mesh and use distinct native translation clips',()=>{
  const parts=buildWardrobe(design()),closed=slidingDrawerScene(parts);
  const open=slidingDrawerScene(inspectBay(parts,1,{drawers:1}));
  assert.deepEqual(open.parts,closed.parts);
  assert.equal(open.states.get('bay-2-drawer-1'),true);
  assert.equal(open.states.get('bay-2-drawer-2'),false);
  const gltf=model(closed.parts),targets=new Set();
  for(const n of [1,2]){
    const id='bay-2-drawer-'+n;
    const clip=gltf.animations.find(a=>a.name==='mark-leaf-'+id);
    assert.ok(clip.channels.length>=5);
    for(const {target} of clip.channels){
      assert.equal(target.path,'translation');
      assert.ok(!targets.has(target.node));
      targets.add(target.node);
      const mesh=gltf.nodes[target.node].mesh;
      assert.ok((closed.parts[mesh]?.id??gltf.meshes[mesh].name).startsWith(id+'-'));
    }
  }
});
function design(){
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-greige'};
  spec.bays[0].doors=2;spec.bays[0].weight=1.17;
  return spec;
}
test('mirrored native clips share a canonical multi-bay mesh when opened in any order',()=>{
  const parts=buildWardrobe(design()),closed=wardrobeDoorScene(parts),opened=wardrobeDoorScene(inspectBay(inspectBay(parts,0,{doors:true}),2,{doors:true}));
  assert.deepEqual(opened.closed,closed.closed);
  assert.deepEqual([...opened.states],[['1',true],['2',false],['3',true]]);
  const gltf=model(closed.closed);const clip=gltf.animations.find(a=>a.name==='mark-hinge-1');
  assert.equal(clip.channels.length,2);assert.notEqual(clip.samplers[0].output,clip.samplers[1].output);
  for(const ch of clip.channels){
    const pivot=gltf.nodes[ch.target.node],leaf=gltf.nodes[pivot.children[0]];
    assert.deepEqual(pivot.translation.map(x=>x===0?0:-x),leaf.translation);
    assert.ok(gltf.nodes[0].children.includes(ch.target.node));
    assert.equal(gltf.meshes[leaf.mesh].primitives[1].extras.accessory,'display-pull');
  }
});
test('top LED is an optional emissive visual per bay and purchased aluminium remains metallic',()=>{
  const spec=design();spec.led=true;spec.bays[0].leafMaterials=['aluminium','wood'];
  const parts=buildWardrobe(spec),base=JSON.stringify(parts),gltf=model(parts);
  const top=gltf.meshes[parts.findIndex(p=>p.id==='top')],lamp=top.primitives.find(p=>p.extras?.accessory==='display-led');
  assert.ok(lamp);assert.equal(gltf.accessors[lamp.indices].count,6*spec.bays.length);
  assert.deepEqual(gltf.materials[lamp.material].emissiveFactor,[1,.78,.5]);
  const leaf=gltf.meshes[parts.findIndex(p=>p.id==='bay-1-door-1')],metal=gltf.materials[leaf.primitives[0].material];
  assert.equal(metal.name,'brushed-aluminium');assert.equal(metal.pbrMetallicRoughness.metallicFactor,.8);
  assert.equal(JSON.stringify(parts),base);
  spec.led=false;assert.ok(!model(buildWardrobe(spec)).materials.some(m=>m.emissiveFactor));
});
