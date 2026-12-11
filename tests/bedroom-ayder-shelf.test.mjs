import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {ayderShelfPin,ayderPinAppearance,mesanShelfPin,symShelfPin,symPinAppearance} from '../modules/cad/bedroom-shelf-pin.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {resolveWardrobeFittings} from '../modules/cad/bedroom-fitting-assist.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';

const bay=(pin,shelves=2)=>({weight:1,doors:0,rail:false,drawers:0,shelves,
  hardware:{shelfSupport:pin},fittingModes:{shelfSupport:'manual'}});
const cabinet=(bays)=>({...defaultWardrobe(),interiorFinish:'matte-greige',bays});
function preview(parts){
  const bytes=makeRealisticWardrobeGlb(parts,core,new Map());
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true))));
}

test('SYM purchased peg has a white bearing and metal stem, four mounts per movable shelf and no unmeasured CNC',()=>{
  const spec={...cabinet([bay(mesanShelfPin.id,1),bay(symShelfPin.id,1)]),width:1500,
    returnWing:{width:980,bays:[bay(symShelfPin.id,2)]}};
  const fitted=resolveWardrobeFittings(parseWardrobeDesign(serializeWardrobeDesign(spec)));
  const parts=buildConfiguredWardrobe(fitted),plan=buildConfiguredHardware(fitted,parts);
  assert.deepEqual(plan.issues,[]);
  assert.equal(plan.items.find(p=>p.code===symShelfPin.code).quantity,12);
  assert.equal(plan.items.find(p=>p.code===mesanShelfPin.code).quantity,4);
  const mounts=plan.manualFasteners.filter(p=>p.hardware===symShelfPin.code);
  assert.equal(mounts.length,12);
  assert.equal(mounts.filter(p=>p.run==='return').length,8);
  for(const m of mounts){
    const host=parts.find(p=>p.id===m.partId),shelf=parts.find(p=>p.id===m.shelfPartId);
    assert.ok(!('diameter' in m)&&!('depth' in m));
    assert.ok(Math.abs(host.pose.origin[2]+m.y+symPinAppearance.seatAboveAxis-shelf.pose.origin[2])<.001);
  }
  assert.ok(!plan.operations.some(p=>p.hardware===symShelfPin.code));
  const glb=preview(parts.map(p=>({...p,previewHardware:true})));
  const profiles=glb.meshes.flatMap(m=>m.primitives).filter(p=>p.extras?.accessory?.startsWith('sym-shelf-pin-'));
  assert.ok(profiles.length>=4);
  const metal=type=>glb.materials[profiles.find(p=>p.extras.accessory===type).material].pbrMetallicRoughness.metallicFactor;
  assert.equal(metal('sym-shelf-pin-caps'),0);assert.ok(metal('sym-shelf-pin-stems')>.7);
  const files=unzipSync(workshopZip(core,parts,fitted,'Shelf support')),read=f=>strFromU8(files[f]);
  const pin=JSON.parse(read('SYM-shelf-pins.json'));
  assert.deepEqual([pin.quantity,pin.shelves,pin.barcode],[12,3,'8699463066184']);
  assert.equal(pin.previewMounts.length,12);
  assert.deepEqual(read('Shopping-list.csv').split(/\r?\n/).filter(s=>s.startsWith(symShelfPin.code+',')),[symShelfPin.code+',,12,,']);
  assert.ok(!read('Machining-setups.csv').includes(symShelfPin.code));
  const fixed={...cabinet([bay(symShelfPin.id,1)]),joinery:'zikon-808',joineryShelves:true};
  assert.ok(!buildConfiguredHardware(fixed,buildConfiguredWardrobe(fixed)).items.some(p=>p.code===symShelfPin.code));
});

test('white AYDER A1810 and metal MESAN have independent pin positions and purchase codes across both runs',()=>{
  const spec=cabinet([bay(ayderShelfPin.id),bay(mesanShelfPin.id)]);
  spec.returnWing={width:1000,bays:[bay(ayderShelfPin.id,1)]};
  const restored=parseWardrobeDesign(serializeWardrobeDesign(spec));
  assert.deepEqual(restored,spec);
  const fitted=resolveWardrobeFittings(restored),parts=buildConfiguredWardrobe(fitted),plan=buildConfiguredHardware(fitted,parts);
  assert.deepEqual(plan.issues,[]);
  assert.equal(plan.items.find(i=>i.code==='A1810').quantity,12);
  assert.equal(plan.items.find(i=>i.code===mesanShelfPin.code).quantity,8);
  assert.equal(plan.manualFasteners.length,12);
  assert.equal(plan.manualFasteners.filter(p=>p.run==='return').length,4);
  assert.ok(plan.operations.every(p=>p.hardware!=='A1810'));
  assert.ok(!parts.flatMap(p=>p.drilling??[]).some(h=>h.hardware==='A1810'));
  assert.ok(plan.manual.includes('ayderShelfPinTemplate'));
  assert.ok(plan.sources.includes(ayderShelfPin.source)&&plan.sources.includes(ayderShelfPin.retailer));
  for(const mark of plan.manualFasteners){
    assert.equal(mark.hardware,'A1810');
    assert.equal(mark.diameter,5);
    assert.ok(!('depth' in mark));
    const host=parts.find(p=>p.id===mark.partId),shelf=parts.find(p=>p.id===mark.shelfPartId);
    assert.ok(host.previewShelfMounts.some(p=>p.face===mark.face&&p.x===mark.x&&p.y===mark.y));
    assert.ok(Math.abs(mark.y+host.pose.origin[2]+ayderPinAppearance.seatAboveAxis-shelf.pose.origin[2])<.001);
  }
  // The unknown insertion depth reserves the corresponding opposing column.
  const sharedPins=plan.operations.filter(p=>p.partId==='upright-2'&&p.role==='shelf-pin');
  for(const mark of plan.manualFasteners.filter(p=>p.partId==='upright-2')){
    assert.ok(sharedPins.every(p=>p.face!==mark.face&&Math.hypot(p.x-mark.x,p.y-mark.y)>=5));
  }
});

test('moulded bracket is mounted on both uprights with a nonmetallic material in assembled and exploded previews',()=>{
  const parts=buildConfiguredWardrobe(cabinet([bay(ayderShelfPin.id,1)]));
  for(const exploded of [false,true]){
    const model=preview(parts.map(p=>({...p,previewHardware:true,previewExplodedBores:exploded})));
    const supports=model.meshes.flatMap(m=>m.primitives).filter(p=>p.extras?.accessory==='ayder-shelf-pins');
    assert.deepEqual(new Set(supports.map(p=>p.extras.partId)),new Set(['upright-1','upright-2']));
    for(const p of supports){
      assert.equal(model.materials[p.material].pbrMetallicRoughness.metallicFactor,0);
      assert.ok(model.accessors[p.attributes.POSITION].min.every(Number.isFinite));
    }
  }
  const hidden=preview(parts);
  assert.ok(!hidden.meshes.some(m=>m.primitives.some(p=>p.extras?.accessory==='ayder-shelf-pins')));
});

test('switching from an adjustable shelf to a structural fixed joint removes the AYDER parts',()=>{
  const spec={...cabinet([bay(ayderShelfPin.id)]),joinery:'zikon-808',joineryShelves:true};
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.ok(parts.some(p=>p.shelfRole==='fixed'));
  assert.deepEqual(plan.issues,[]);
  assert.deepEqual(plan.manualFasteners,[]);
  assert.ok(!plan.items.some(i=>i.code==='A1810'));
});

test('mixed wing purchase exports preserve the two rail fittings, manual shelf seats and original Zikon sleeve identity',()=>{
  const spec={...cabinet([{...bay(mesanShelfPin.id,1),rail:true,doors:2,
    hardware:{hinge:'blum-clip-110-screw',shelfSupport:mesanShelfPin.id}}]),width:950,joinery:'zikon-808',
    returnWing:{width:940,bays:[{...bay(ayderShelfPin.id,2),rail:true,railSocket:'hafele-803-05-640'}]}};
  const parts=buildConfiguredWardrobe(spec),files=unzipSync(workshopZip(core,parts,spec,'Mixed'));
  const read=f=>strFromU8(files[f]),json=f=>JSON.parse(read(f));
  const shopping=read('Shopping-list.csv').split(/\r?\n/);
  assert.deepEqual(shopping.filter(s=>s.startsWith('A1810,')),['A1810,,8,,']);
  assert.deepEqual(shopping.filter(s=>s.startsWith('105-51-04,')),['105-51-04,bay-1-rail,2,,']);
  assert.deepEqual(shopping.filter(s=>s.startsWith('803.05.640,')),['803.05.640,wing-bay-1-rail,2,,']);
  assert.deepEqual(shopping.filter(s=>s.startsWith('rail-socket-fixing-screw,')),['rail-socket-fixing-screw,bay-1-rail,4,,']);
  const purchases=json('Purchased-accessories.json');
  const provisional=purchases.find(p=>p.item==='pinned-socket-retaining-screw-to-confirm');
  assert.deepEqual([provisional.partId,provisional.quantity,provisional.status,provisional.sku],
    ['wing-bay-1-rail',2,'verify-on-sample',undefined]);
  const ayder=json('AYDER-shelf-pins.json');
  assert.equal(ayder.retailerSku,'AYDR.A1810.13.BYZ');
  assert.equal(ayder.quantity,8);
  assert.equal(ayder.shelves,2);
  assert.equal(ayder.previewMounts.length,8);
  assert.ok(ayder.previewMounts.every(m=>m.shelfPartId.startsWith('wing-')&&m.run==='return'&&m.diameter===5&&m.depth===undefined));
  assert.equal(json('MESAN-shelf-pins.json').faceOperations.length,4);
  assert.doesNotMatch(read('Blum-hardware.json'),/A1810|ayder/i);
  assert.doesNotMatch(read('Machining-setups.csv'),/A1810|803\.05\.640/);
  const zikon=json('Zikon-808.json');
  assert.deepEqual([zikon.sleeve.partNumber,zikon.sleeve.sourcePart,zikon.sleeve.material,zikon.sleeve.modelDiameter,
    zikon.sleeve.length,zikon.sleeve.seatDiameter],[3,'S_REAR_2_TOP_INSERT','plastic',7.8,10,8]);
  assert.equal(zikon.sleeve.marketComparison.compatibility,'unverified');
  assert.ok(!shopping.some(line=>line.includes('SYM.DUBEL.810')));
});
