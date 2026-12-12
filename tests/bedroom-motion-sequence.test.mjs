import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {slidingDrawerScene,wardrobeDoorScene,wardrobeMotionPlanner} from '../modules/cad/bedroom-realistic.mjs';

const left='bay-2-door-1',right='bay-2-door-2',first='bay-2-drawer-1',second='bay-2-drawer-2';
const spec=defaultWardrobe();
spec.bays[1].doors=2;
const parts=buildWardrobe(spec);
function scene(doors,drawers){
  const sliders=slidingDrawerScene(inspectBay(parts,1,{doors,drawers}));
  const {closed,leaves}=wardrobeDoorScene(sliders.parts);
  return {closed,states:new Map([...leaves,...sliders.states])};
}
const shut=scene(false,false),open=scene(true,true),doorsOnly=scene(true,false);
const planner=wardrobeMotionPlanner(shut.closed);
const end=track=>track.start+track.duration;

test('a pair of leaves clears both drawers before extension and waits for both to retract',()=>{
  const opening=planner.plan(open.states,new Map(),0);
  for(const id of [first,second]){
    assert.equal(opening.get(id).start,end(opening.get(left)));
    assert.equal(opening.get(id).start,end(opening.get(right)));
    assert.ok(opening.get(id).start>0);
  }
  const now=end(opening.get(first));
  const closing=planner.plan(new Map([...shut.states].reverse()),opening,now);
  for(const id of [first,second]){
    assert.equal(closing.get(id).start,now);
    assert.equal(closing.get(id).to,0);
    assert.equal(closing.get(left).start,end(closing.get(id)));
    assert.equal(closing.get(right).start,end(closing.get(id)));
  }
  assert.equal(planner.plan(shut.states,closing,now+30).size,0,'repeat draws preserve the running schedule');
});

test('an already moving door or drawer blocks its counterpart for only the remaining travel',()=>{
  const opening=planner.plan(doorsOnly.states,new Map(),100);
  const extend=planner.plan(open.states,opening,155);
  assert.equal(extend.get(first).start,end(opening.get(left)));
  const retract=planner.plan(doorsOnly.states,new Map([...opening,...extend]),700);
  const close=planner.plan(shut.states,new Map([...opening,...retract]),815);
  assert.equal(close.get(left).start,end(retract.get(first)));
  assert.equal(close.get(right).start,end(retract.get(second)));
});

test('rapid reversals cancel pending starts and continue from the current eased pose',()=>{
  const opening=planner.plan(open.states,new Map(),0);
  const early=planner.plan(shut.states,opening,105);
  assert.equal(early.get(first).from,0);
  assert.equal(early.get(first).duration,0);
  assert.equal(early.get(left).start,105);
  assert.equal(early.get(left).from,.75);
  const closing=planner.plan(shut.states,opening,500);
  const reversed=planner.plan(open.states,closing,605);
  assert.equal(reversed.get(left).from,1);
  assert.equal(reversed.get(left).duration,0);
  assert.equal(reversed.get(first).from,.25);
  assert.equal(reversed.get(first).start,605);
  const reopened=planner.plan(open.states,closing,815);
  assert.equal(reopened.get(left).from,.25);
  assert.equal(reopened.get(second).from,0);
  assert.equal(reopened.get(second).start,end(reopened.get(left)));
});

test('exposed fronts, neighbouring bays and the perpendicular wing remain independent',()=>{
  const wing='wing-'+first,wingDoor='wing-'+left,neighbour='bay-1-door-1';
  const independent=wardrobeMotionPlanner([
    ...shut.closed.map(p=>p.id===second+'-front'?{...p,previewExternalDrawer:true}:p),
    {id:wing+'-front',previewSlide:{id:wing}}
  ]);
  const states=new Map([...open.states,[wingDoor,true],[wing,false],[neighbour,true]]);
  const opening=independent.plan(states,new Map(),0);
  assert.equal(opening.get(second).start,0);
  const closing=independent.plan(new Map([...shut.states,[wingDoor,false],[wing,false],[neighbour,false]]),opening,500);
  assert.equal(closing.get(left).start,end(closing.get(first)));
  assert.equal(closing.get(wingDoor).start,500);
  assert.equal(closing.get(neighbour).start,500);
  const exposed=independent.plan(new Map([...shut.states,[second,true]]),new Map(),30);
  assert.equal(exposed.get(second).start,30);
  const interior=independent.plan(new Map([[first,true]]),new Map(),30);
  assert.equal(interior.get(first).start,30);
});

test('a partially opened pair keeps inset drawers in, and snapping finishes both phases immediately',()=>{
  const partial=new Map([...open.states,[right,false]]);
  const blocked=planner.plan(partial,new Map(),40);
  assert.equal(blocked.has(first),false);
  assert.equal(planner.needsDoor(left,open.states),true);
  assert.equal(planner.plan(doorsOnly.states,new Map(),0,false,left).has(left),false);
  const opening=planner.plan(open.states,new Map(),0);
  for(const target of [open,shut]){
    const snapped=planner.plan(target.states,opening,50,true);
    for(const id of [left,right,first,second]){
      assert.equal(snapped.get(id).to,Number(target.states.get(id)));
      assert.equal(end(snapped.get(id)),50);
    }
  }
});
