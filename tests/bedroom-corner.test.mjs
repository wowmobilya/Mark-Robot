import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {planSheets,sheetDrills} from '../cad-sheet-layout.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing,returnSpec,placeReturnParts,cornerClearance,locateWardrobeBay} from '../modules/cad/bedroom-corner.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

function fixture(){
  return {...defaultWardrobe(),joinery:'minifix-15',joineryPilotDepth:11,led:true,returnWing:defaultReturnWing()};
}
test('L runs have independent geometry, free frontages and a filled square inside reveal',()=>{
  const spec=fixture(),parts=buildConfiguredWardrobe(spec),local=buildWardrobe(returnSpec(spec)),turn=placeReturnParts(local,spec);
  assert.equal(new Set(parts.map(p=>p.id)).size,parts.length);
  assert.equal(turn.length,local.length);
  assert.deepEqual(buildConfiguredWardrobe(defaultWardrobe()),buildWardrobe(defaultWardrobe()));
  for(const [i,p] of turn.entries()){
    const transform=rigidTransform(p.pose), localTransform=rigidTransform(local[i].pose);
    for(const vertex of core.partVertices(p))for(const z of [0,p.thickness]){
      const pt=[...vertex,z],world=transform.point(pt),[lx,ly,lz]=localTransform.point(pt);
      assert.ok(Math.abs(world[0]-spec.width-cornerClearance-ly)<1e-6);
      assert.ok(Math.abs(world[1]+cornerClearance+lx)<1e-6);
      assert.ok(Math.abs(world[2]-lz)<1e-6);
      assert.ok(world[0]>=spec.width+cornerClearance-1e-6);
      assert.ok(world[1]<=-cornerClearance+1e-6);
    }
  }
  for(let i=1;i<parts.length;i++)assert.ok(parts[i].x>parts[i-1].x+(parts[i-1].width??parts[i-1].diameter));
  const open=placeReturnParts(inspectBay(local,1,{doors:true}),spec);
  const leaf=open.find(p=>p.id==='wing-bay-2-door-1');
  assert.equal(leaf.pose.rotation[2],-180);assert.equal(leaf.wardrobeLocalPose.rotation[2],-90);
  assert.deepEqual(locateWardrobeBay(spec,0,0,leaf.id),{run:'return',index:1});
});
test('corner version 2 preserves selected hardware, independent runs and names; straight designs stay version 1',()=>{
  const spec=fixture();
  spec.returnWing.bays[1].hardware={hinge:'blum-clip-110-inserta'};
  spec.returnWing.bays[0].leafMaterials=['mirror'];
  const design=serializeWardrobeDesign(spec,'غرفتي');
  assert.deepEqual(parseWardrobeDesign(design),spec);
  assert.equal(JSON.parse(design).version,2);assert.equal(JSON.parse(design).name,'غرفتي');
  assert.equal(JSON.parse(serializeWardrobeDesign(defaultWardrobe())).version,1);
  for(const wing of [null,{}, {width:-10,bays:spec.bays}])assert.throws(()=>serializeWardrobeDesign({...spec,returnWing:wing}));
});
test('local redrilling, combined count and actual nested CNC files keep distinct L-run panel IDs',()=>{
  const spec=fixture();
  spec.bays[0].hardware={hinge:'blum-clip-110-inserta'};
  spec.returnWing.bays[1].hardware={hinge:'blum-clip-110-inserta'};
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  assert.ok(plan.operations.some(op=>op.partId==='wing-bay-2-door-1'&&op.role==='hinge-cup'));
  assert.deepEqual(plan.items.find(it=>it.code==='262.26.034'),{code:'262.26.034',quantity:28});
  assert.equal(plan.edgeOperations.length,28);
  const files=unzipSync(workshopZip(core,parts,spec,'L'));
  const assembled=core.parseProject(strFromU8(files['Wardrobe.markcad.json'])).parts;
  assert.deepEqual(buildConfiguredHardware(spec,assembled),plan);
  assert.equal(JSON.parse(strFromU8(files['Corner-assembly.json'])).returnWing.rotationAboutZDegrees,-90);
  assert.deepEqual(parseWardrobeDesign(strFromU8(files['Wardrobe.markwardrobe.json'])),spec);
  assert.match(strFromU8(files['Minifix-edge-bores.csv']),/wing-upright-2/);
  const sheets=planSheets(assembled,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
  let circles=0,wingRows=0;
  for(const [index,sheet] of sheets.entries()){
    if (!sheetDrills(sheet,2800).length) continue;
    const packed=unzipSync(drillSheetPack(sheet,2800,2440,core,index+1));
    wingRows+=strFromU8(packed['drilling.csv']).split(/\r?\n/).filter(row=>row.includes('"wing-')).length;
    for(const [name,data] of Object.entries(packed))if(name.endsWith('.dxf'))circles+=(strFromU8(data).match(/\nCIRCLE\r?\n/g)||[]).length;
  }
  assert.equal(circles,plan.operations.length);
  assert.equal(wingRows,plan.operations.filter(op=>op.partId.startsWith('wing-')).length);
});
import {assembleConfiguredWardrobe,validateConfiguredPartCount} from '../modules/cad/bedroom-corner.mjs';

test('maximum two-wing native design at 256 parts survives export and 257 is rejected before generating panels',()=>{
  const bays=Array.from({length:6},(_,i)=>({weight:1,doors:1,drawers:3,rail:false,shelves:i<2?1:0}));
  const max={...defaultWardrobe(),width:4800,depth:1000,height:3000,bays,returnWing:{width:4800,bays:structuredClone(bays)}};
  assert.equal(validateConfiguredPartCount(max),core.limits.parts);
  const panels=buildConfiguredWardrobe(max);
  assert.equal(panels.length,core.limits.parts);
  const zip=unzipSync(workshopZip(core,panels,max,'Maximum L'));
  assert.equal(core.parseProject(strFromU8(zip['Wardrobe.markcad.json'])).parts.length,256);
  const oversized=structuredClone(max);
  oversized.returnWing.bays[0].shelves++;
  const rejects=fn=>assert.throws(fn,err=>err instanceof RangeError&&err.code==='partLimit');
  rejects(()=>buildConfiguredWardrobe(oversized));
  rejects(()=>assembleConfiguredWardrobe(oversized,'en',[],[]));
  rejects(()=>serializeWardrobeDesign(oversized));
  rejects(()=>parseWardrobeDesign(JSON.stringify({format:'mark-wardrobe-design',version:2,units:'mm',spec:oversized})));
  rejects(()=>workshopZip(core,panels,oversized,'Oversized'));
  rejects(()=>workshopZip(core,[...panels,panels[0]],max,'Extra supplied panel'));
  for(const wing of [null,false,[],{width:'1000',bays},{width:1000,bays:[]},{width:1000,bays:[null]}]){
    assert.throws(()=>buildConfiguredWardrobe({...max,returnWing:wing}),err=>err instanceof RangeError&&err.code==='size');
  }
});
