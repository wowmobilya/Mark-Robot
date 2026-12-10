import assert from 'node:assert/strict';
import test from 'node:test';
import core from '../cad-core.js';
import {planSheets,sheetDrills} from '../cad-sheet-layout.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {cutInspection,wardrobeShopPlan} from '../modules/cad/bedroom-shop-plan.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

test('panel workcards share exact back and edge datums with CNC and identify mating parts',()=>{
  const spec={...defaultWardrobe(),joinery:'zikon-808',joineryShelves:true};
  const parts=buildWardrobe(spec),{joints,issues}=buildConfiguredHardware(spec,parts);
  assert.deepEqual(issues,[]);
  const cards=wardrobeShopPlan(core,parts,spec,joints);
  const upright=cards.find(card=>card.part.id==='upright-4');
  const expected=sheetDrills({placements:[{part:upright.part,x:0,y:0}]},upright.width).find(op=>op.face==='bottom');
  assert.deepEqual(upright.operations.find(op=>op.setup==='back').entry,[expected.setupX,expected.setupY,0]);
  assert.ok(upright.mates.some(mate=>mate.id==='top'));
  const shelf=cards.find(card=>card.part.id.includes('-shelf-'));
  const right=shelf.operations.find(op=>op.edge==='xMax');
  assert.deepEqual([right.entry[0],...right.axis],[shelf.width,-1,0,0]);
  assert.ok(shelf.bands.length);
  const files=unzipSync(workshopZip(core,parts,spec,'<Zikon & Cabinet>','ar'));
  assert.ok(files['CNC-Panels/back-front.dxf']);
  assert.ok(!files['CNC-Panels/back-back.dxf']);
  assert.ok(files['CNC-Panels/upright-4-back.dxf']);
  assert.match(strFromU8(files['CNC-Panels/upright-4-back.dxf']),/MINIFIX_BOTTOM_D15_Z13\.5/);
  assert.match(strFromU8(files['Machining-setups.csv']),/"upright-4","1","back","","\d+","[\d.]+","0","0","0","1","15","13\.5"/);
  const print=strFromU8(files['Workshop-cards.html']);
  assert.match(print,/<html lang="ar" dir="rtl">/);
  assert.match(print,/&lt;Zikon &amp; Cabinet&gt;/);
  assert.ok(!print.includes('<Zikon'));
});

test('purchased fronts and rods are never sent to the saw and wing parts keep separate codes',()=>{
  const spec=defaultWardrobe();
  spec.bays[0].leafMaterials=Array.from({length:spec.bays[0].doors},(_,i)=>i===0?'smoked-glass':'wood');
  spec.returnWing=defaultReturnWing();
  const parts=buildConfiguredWardrobe(spec,'en');
  const cards=wardrobeShopPlan(core,parts,spec),files=unzipSync(workshopZip(core,parts,spec,'L'));
  const door=cards.find(card=>card.part.finish==='smoked-glass');
  assert.equal(door.cut,false);
  assert.equal(door.stage,'doors');
  assert.ok(cards.some(card=>card.run==='return'&&card.part.id==='wing-back'));
  assert.ok(files['CNC-Panels/wing-back-front.dxf']);
  for(const card of cards.filter(card=>!card.cut))assert.ok(!files[`CNC-Panels/${card.part.id}-front.dxf`]);
  assert.match(strFromU8(files['Panel-workcards.csv']),/"wing-back","return","back"/);
});

test('sheet planning identifies the oversized panel after deducting trim without rotating decorated stock',()=>{
  const parts=buildWardrobe(defaultWardrobe()),[base]=parts;
  assert.throws(()=>planSheets(parts,{width:base.width+18,height:2600,kerf:3,margin:10,rotateMdf:true},core),error=>{
    assert.equal(error.message,'badGeometry');
    assert.deepEqual(error.unfitPart,{id:base.id,name:base.name,...core.size(base)});
    return true;
  });
});

test('cut inspection uses equal rectangle diagonals and the true diagonal edge of an angled cabinet',()=>{
  const spec=defaultWardrobe(),normal=wardrobeShopPlan(core,buildWardrobe(spec),spec);
  const base=normal.find(card=>card.part.id==='base');
  const rectangular=cutInspection(core,base);
  assert.equal(rectangular.diagonal,Math.hypot(base.width,base.height));
  assert.equal(rectangular.edges.length,4);
  assert.ok(rectangular.edges[0].band);
  const angled={...spec,endAngle:'left',bays:[{doors:0,drawers:0,shelves:4,rail:false}]};
  const parts=buildWardrobe(angled),shaped=wardrobeShopPlan(core,parts,angled).find(card=>card.part.id==='base');
  const cut=cutInspection(core,shaped),front=cut.edges[0];
  assert.equal(cut.diagonal,null);
  assert.ok(front.length>shaped.width);
  assert.ok(front.band);
  const files=unzipSync(workshopZip(core,parts,angled,'Angled'));
  assert.match(strFromU8(files['Cut-inspection.csv']),/"base","main","1","outline","[\d.]+","[\d.]+","","1"/);
});
