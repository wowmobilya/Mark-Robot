import {test} from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {assembleConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing,returnSpec} from '../modules/cad/bedroom-corner.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {zikon808} from '../modules/cad/bedroom-joinery.mjs';
import {fittingInspectionTargets} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {rigidTransform} from '../cad-face-sketch.mjs';

const cabinet=()=>({...defaultWardrobe(),joinery:'zikon-808',exteriorFinish:'matte-ivory',interiorFinish:'matte-ivory'});

test('Zikon assembly stations use the same operations sent to machining, including both wings',()=>{
  const spec={...cabinet(),returnWing:defaultReturnWing()};
  const parts=assembleConfiguredWardrobe(spec,'en',buildWardrobe(spec),buildWardrobe(returnSpec(spec)));
  const plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  assert.equal(plan.joints.length,28);
  assert.equal(plan.joints.filter(joint=>joint.run==='return').length,12);
  for(const joint of plan.joints){
    assert.ok(plan.operations.some(op=>JSON.stringify(op)===JSON.stringify(joint.cam)));
    assert.ok(plan.operations.some(op=>JSON.stringify(op)===JSON.stringify(joint.receiver)));
    assert.ok(plan.edgeOperations.some(op=>JSON.stringify(op)===JSON.stringify(joint.passage)));
    assert.ok(parts.some(part=>part.id===joint.cam.partId));
    assert.ok(parts.some(part=>part.id===joint.receiver.partId));
  }
  assert.ok(plan.joints.every(({cam})=>!cam.partId.includes('-shelf-')));
  assert.equal(buildConfiguredHardware({...spec,joinery:'none'},parts).joints.length,0);
});

test('Zikon STEP shapes retain their material, fit blind bores, and share mesh geometry',()=>{
  const parts=buildWardrobe(cabinet());
  function render(showHardware,showCaps){
    const geometry=makeRealisticWardrobeGlb(parts.map(part=>({
      ...part,previewHardware:showHardware,previewJoineryCaps:showCaps
    })),core,new Map());
    const jsonSize=new DataView(geometry.buffer,geometry.byteOffset,geometry.byteLength).getUint32(12,true);
    return JSON.parse(new TextDecoder().decode(geometry.subarray(20,20+jsonSize)));
  }
  const hidden=render(false,false),exposed=render(true,false),covered=render(true,true);
  const byKind=(scene,kind)=>scene.nodes.filter(node=>node.extras?.accessory==='zikon-'+kind);
  for(const key of ['cam','stud','insert','cap']){
    assert.equal(byKind(hidden,key).length,0);
    const pieces=byKind(covered,key);
    assert.equal(pieces.length,16);
    assert.equal(new Set(pieces.map(piece=>piece.mesh)).size,1);
    assert.ok(pieces.every(piece=>piece.matrix.length===16&&piece.matrix.every(Number.isFinite)));
  }
  assert.equal(byKind(exposed,'cap').length,0);
  const partIndex=parts.findIndex(part=>part.id==='upright-1');
  const stockVertices=glb=>glb.accessors[glb.meshes[partIndex].primitives[0].attributes.POSITION].count;
  assert.ok(stockVertices(exposed)>stockVertices(hidden),'the inspection face has an open bore rather than a face marker');
  const specMesh=(key)=>covered.meshes[byKind(covered,key)[0].mesh].primitives[0];
  assert.equal(covered.materials[specMesh('insert').material].pbrMetallicRoughness.metallicFactor,0);
  assert.equal(covered.materials[specMesh('cap').material].pbrMetallicRoughness.metallicFactor,0);
  const cap=covered.accessors[specMesh('cap').attributes.POSITION];
  assert.ok(Math.abs((cap.max[2]-cap.min[2])*1000-.5)<.001);
  const stud=covered.accessors[specMesh('stud').attributes.POSITION];
  assert.ok(Math.abs((stud.max[2]-stud.min[2])*1000-39.772)<.002);
  const insert=specMesh('insert'),bounds=covered.accessors[insert.attributes.POSITION];
  assert.equal(insert.extras.sourcePart,'S_REAR_2_TOP_INSERT');
  assert.equal(insert.extras.partNumber,3);
  assert.equal(insert.extras.component,zikon808.insert);
  assert.ok(Math.abs(1000*(bounds.max[0]-bounds.min[0])-insert.extras.diameterMm)<.01);
  assert.ok(Math.abs(1000*(bounds.max[2]-bounds.min[2])-insert.extras.lengthMm)<.001);
  assert.equal(insert.extras.seatDiameterMm,8);
});

test('Zikon sleeve inspection targets the middle of its installed socket in both runs',()=>{
  const spec={...cabinet(),returnWing:defaultReturnWing()};
  const parts=assembleConfiguredWardrobe(spec,'en',buildWardrobe(spec),buildWardrobe(returnSpec(spec)));
  const plan=buildConfiguredHardware(spec,parts);
  assert.equal(zikon808.sleeve.marketComparison.compatibility,'unverified');
  assert.equal(plan.items.some(item=>item.code===zikon808.sleeve.marketComparison.sku),false);
  for(const run of ['main','return']){
    const target=fittingInspectionTargets(parts,plan,new Map(),run,0).sleeve;
    assert.equal(target.code,zikon808.insert);
    assert.ok(target.span<100);
    assert.ok(plan.joints.some(({receiver,run:jointRun})=>{
      const panel=parts.find(p=>p.id===receiver.partId);
      const z=receiver.face==='bottom'?5:panel.thickness-5;
      const center=rigidTransform(panel.pose).point([receiver.x,receiver.y,z]);
      return jointRun===run&&target.section.includes(panel.id)&&center.every((v,i)=>Math.abs(target.position[i]-v)<.001);
    }));
  }
});
