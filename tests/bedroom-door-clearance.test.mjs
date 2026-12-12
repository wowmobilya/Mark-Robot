import test from 'node:test';
import assert from 'node:assert/strict';
import {doorConflict,allDoorsConflict} from '../modules/cad/bedroom-door-clearance.mjs';
import {buildConfiguredWardrobeRuns,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';

function fixture(corner=false,configure=()=>{}){
  const spec=defaultWardrobe();
  if(corner)spec.returnWing=defaultReturnWing();
  configure(spec);
  const {localParts}=buildConfiguredWardrobeRuns(spec);
  return {spec,localParts,wall:'main',index:2,openedByWall:{main:new Set(),return:new Set()}};
}

test('ordinary parallel doors, a pair on one opening, and an empty bay operate independently',()=>{
  const options=fixture();
  assert.equal(allDoorsConflict(options),null);
  options.openedByWall.main.add(1);
  assert.equal(doorConflict(options),null);
  const pair=fixture(false,s=>{s.bays[2].doors=2;});
  assert.equal(doorConflict(pair),null);
  const open=fixture(false,s=>{s.bays[2].doors=0;});
  assert.equal(doorConflict(open),null);
});

test('corner sweeps intersect mid-travel, but the right sequence clears both runs',()=>{
  const options=fixture(true);
  const expected={wall:'main',index:2,otherWall:'return',otherIndex:0,reason:'door'};
  assert.deepEqual(allDoorsConflict(options),expected);
  assert.equal(doorConflict(options),null);
  options.openedByWall.return.add(0);
  assert.deepEqual(doorConflict(options),expected);
  assert.equal(doorConflict({...options,index:0}),null);
  options.openedByWall.return.clear();
  options.openedByWall.main.add(2);
  assert.equal(doorConflict({...options,wall:'return',index:0}),null);
  assert.equal(allDoorsConflict(options),null);
  assert.equal(allDoorsConflict({...options,allDoors:true}),null);
});

test('opposing pulls on the same divider collide only as the second face swings out',()=>{
  const options=fixture(false,s=>{s.bays[0].hingeSide='right';});
  assert.equal(doorConflict({...options,index:0}),null);
  options.openedByWall.main.add(0);
  assert.deepEqual(doorConflict({...options,index:1}),{wall:'main',index:1,otherWall:'main',otherIndex:0,reason:'door'});
  assert.equal(doorConflict(options),null);
});

test('bifold follower follows its moving seam instead of swinging from the right jamb',()=>{
  const options=fixture(true,s=>Object.assign(s.bays[2],{doors:2,doorMotion:'bifold'}));
  assert.equal(allDoorsConflict(options),null);
  options.openedByWall.return.add(0);
  assert.equal(doorConflict(options)?.reason,'door');
});

test('the perpendicular carcass remains a solid obstacle even if the return has no doors',()=>{
  const options=fixture(true,s=>{
    s.bays[2].hingeSide='right';
    for(const bay of s.returnWing.bays)bay.doors=0;
  });
  assert.equal(doorConflict(options),null);
  // Deliberately offset a fitted leaf past the end filler into the return.
  options.localParts.main.find(p=>p.id==='bay-3-door-1').pose.origin[0]+=95;
  assert.deepEqual(doorConflict(options),{wall:'main',index:2,otherWall:'return',otherIndex:0,reason:'carcass'});
});
