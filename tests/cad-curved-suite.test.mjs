import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildCurvedSuite,curvedFloorPlan,curvedSuiteDefaults,fitCurvedRadius,recommendCurvedRoomFit,parseCurvedMeasure} from '../cad-curved-suite.mjs';
import {seatingFootprint} from '../cad-room-ar.mjs';

const key=key=>key;

test('curved dimensions accept Arabic and Persian digits with explicit metric units',()=>{
  for(const input of ['5400','٥٤٠٠ مم','۵۴۰ cm','٥٫٤ م','5,4 m','٥٬٤٠٠','540 см'])
    assert.equal(parseCurvedMeasure(input),5400);
  assert.equal(parseCurvedMeasure('١٢٫٥ سم'),125);
  for(const input of ['','3 ft','5.4 m × 4 m','١٬٢٣ مم','1,200','1e3','-500','2 م²'])
    assert.throws(()=>parseCurvedMeasure(input),/arcInvalidDimensions/);
});

test('curved living room uses four distinct seating units and round-trips their depths and parts',()=>{
  const model=buildCurvedSuite(core,key);
  const units=new Map(model.parts.map(part=>[part.furnitureUnit.id,part.furnitureUnit.seats]));
  assert.deepEqual([...units.values()],[3,2,1,1]);
  assert.equal(model.outlineParts.length,4);
  assert.equal(model.parts.filter(part=>part.id.includes('-foot-')).length,16);
  assert.equal(model.parts.some(part=>/table/i.test(part.id)),false);
  assert.ok(model.units.three.rise>400);
  for(const outline of model.outlineParts)assert.ok(core.area(outline)>300000);
  const project={...core.emptyProject('Orbit'),parts:model.parts};
  assert.deepEqual(core.parseProject(core.exportProject(project)).parts,project.parts);
});

test('dimension, upholstery, height and pillow controls affect the same validated 3D part set',()=>{
  const input={...curvedSuiteDefaults,scope:'three',three:{width:2900,depth:1400,radius:2950},pillows:0,
    seatHeight:495,backHeight:425,seatFoam:140,fabric:'boucle'};
  const set=buildCurvedSuite(core,key,input);
  const seat=set.parts.find(part=>part.id.includes('seat-foam'));
  assert.equal(set.outlineParts.length,1);
  assert.equal(set.units.three.width,2900);
  assert.equal(seat.thickness,140);
  assert.equal(seat.pose.origin[2]+seat.thickness,495);
  assert.equal(seat.faceColors.top,'#dfd4bf');
  assert.equal(set.parts.some(part=>part.id.includes('-throw-')),false);
});

test('custom fabric and accent shades survive the exact editable project',()=>{
  const input={...curvedSuiteDefaults,fabric:'custom',fabricColor:'#327b75',pillowColor:'#bf8646'};
  const result=buildCurvedSuite(core,key,input);
  const saved=core.parseProject(core.exportProject({...core.emptyProject('Orbit'),parts:result.parts}));
  assert.equal(saved.parts.find(part=>part.id.endsWith('-base')).faceColors.top,input.fabricColor);
  assert.equal(saved.parts.find(part=>part.id.includes('-throw-')).faceColors.top,input.pillowColor);
  assert.throws(()=>buildCurvedSuite(core,key,{...input,fabricColor:'invalid'}),/arcInvalidDimensions/);
});

test('too-small radius or usable seat depth fail and the fitted radius restores valid geometry',()=>{
  const input={...curvedSuiteDefaults,scope:'three',three:{width:2900,depth:1050,radius:1490}};
  assert.throws(()=>buildCurvedSuite(core,key,input),/arcInvalidDimensions/);
  input.three.radius=1580;
  assert.throws(()=>buildCurvedSuite(core,key,input),/arcInsufficientDepth/);
  input.three.radius=fitCurvedRadius(2900,1050,3);
  const {units:{three}}=buildCurvedSuite(core,key,input);
  assert.ok(three.radialDepth>=735);
  for(const [width,depth] of [[4050,790],[4050,2000],[1890,730]]){
    input.three={width,depth,radius:fitCurvedRadius(width,depth,3)};
    assert.doesNotThrow(()=>buildCurvedSuite(core,key,input));
  }
  assert.throws(()=>fitCurvedRadius(4050,730,3),/arcInsufficientDepth/);
});

test('room fit keeps the current suite or reduces spacing before making any sofa smaller',()=>{
  const fit=(width,depth,clearance)=>recommendCurvedRoomFit(curvedSuiteDefaults,{width,depth,clearance});
  const existing=fit(7200,5400,300);
  assert.equal(existing.kind,'current');
  assert.equal(existing.settings.roomGap,750);
  const rotated=fit(5400,7200,300);
  assert.equal(rotated.kind,'rotate');
  assert.deepEqual(rotated.settings,{...curvedSuiteDefaults,layoutRotation:90});
  assert.deepEqual([rotated.occupiedWidth,rotated.occupiedDepth],[existing.occupiedDepth,existing.occupiedWidth]);
  const pose=buildCurvedSuite(core,key,rotated.settings).outlineParts.map(part=>part.pose.rotation[2]);
  assert.deepEqual(pose,[90,-90,180,0]);
  const spacing=fit(6200,4600,200);
  assert.equal(spacing.kind,'spacing');
  assert.deepEqual(spacing.settings.three,curvedSuiteDefaults.three);
  assert.deepEqual(spacing.settings.two,curvedSuiteDefaults.two);
  assert.deepEqual(spacing.settings.one,curvedSuiteDefaults.one);
  assert.ok(spacing.occupiedWidth+400<=6200&&spacing.occupiedDepth+400<=4600);
  assert.ok(spacing.settings.roomGap<750&&spacing.settings.roomGap>=250);
});

test('room fit proposes valid compact furniture and checks all wall margins',()=>{
  const fit=(width,depth,clearance)=>recommendCurvedRoomFit(curvedSuiteDefaults,{width,depth,clearance});
  const compact=fit(5400,3950,200);
  assert.equal(compact.kind,'compact');
  assert.ok(compact.settings.three.width<2840&&compact.settings.three.width>=1890);
  assert.ok(compact.occupiedWidth+400<=5400&&compact.occupiedDepth+400<=3950);
  const applied=buildCurvedSuite(core,key,compact.settings);
  assert.ok(Object.values(applied.units).every(unit=>unit.radialDepth>=660));
  const bounds=seatingFootprint(applied.parts,core);
  assert.ok(compact.occupiedWidth>=bounds.width&&compact.occupiedDepth>=bounds.depth);
  const rotated=fit(3950,5400,200);
  assert.equal(rotated.kind,'compact');
  assert.equal(rotated.settings.layoutRotation,90);
  assert.deepEqual(rotated.settings.three,compact.settings.three);
  assert.equal(curvedSuiteDefaults.three.width,2840);
  assert.equal(fit(3000,2700,200).kind,'unfit');
  assert.throws(()=>fit(800,5000,300),/arcInvalidDimensions/);
});

test('independent chairs retain distinct dimensions and placement while legacy projects keep a matched pair',()=>{
  const {pairedChairs,oneRight,...legacy}=curvedSuiteDefaults;
  assert.deepEqual(buildCurvedSuite(core,key,legacy),buildCurvedSuite(core,key));
  const split={...curvedSuiteDefaults,pairedChairs:false,
    three:{width:1890,depth:1000,radius:1900},two:{width:2700,depth:1280,radius:2650},
    one:{width:870,depth:900,radius:850},oneRight:{width:1150,depth:1020,radius:1250},roomGap:250};
  const result=buildCurvedSuite(core,key,split);
  const [first,second]=result.outlineParts.slice(2);
  assert.equal(result.units.one.width,870);
  assert.equal(result.units.oneRight.width,1150);
  assert.equal(first.furnitureUnit.id,'arc-unit-2');
  assert.equal(second.furnitureUnit.id,'arc-unit-3');
  assert.equal(first.furnitureUnit.name,'arcOneLeft');
  assert.equal(second.furnitureUnit.name,'arcOneRight');
  const [left,right]=[first,second].map(part=>curvedFloorPlan(core,[part]));
  assert.ok(left.left+left.width<=-1350-split.roomGap);
  assert.ok(right.left>=1350+split.roomGap);
  const proposal=recommendCurvedRoomFit(split,{width:5150,depth:3800,clearance:200});
  assert.equal(proposal.kind,'compact');
  assert.equal(proposal.settings.pairedChairs,false);
  assert.ok(proposal.settings.oneRight.width>proposal.settings.one.width);
  assert.equal(buildCurvedSuite(core,key,proposal.settings).outlineParts.length,4);
  assert.throws(()=>buildCurvedSuite(core,key,{...split,oneRight:{...split.oneRight,radius:610}}),/arcInvalidDimensions/);
});
