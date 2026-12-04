import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildCurvedSuite,curvedSuiteDefaults,fitCurvedRadius} from '../cad-curved-suite.mjs';

const key=key=>key;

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

test('too-small radius or usable seat depth fail and the fitted radius restores valid geometry',()=>{
  const input={...curvedSuiteDefaults,scope:'three',three:{width:2900,depth:1050,radius:1490}};
  assert.throws(()=>buildCurvedSuite(core,key,input),/arcInvalidDimensions/);
  input.three.radius=1580;
  assert.throws(()=>buildCurvedSuite(core,key,input),/arcInsufficientDepth/);
  input.three.radius=fitCurvedRadius(2900,1050,3);
  const {units:{three}}=buildCurvedSuite(core,key,input);
  assert.ok(three.radialDepth>=735);
});
