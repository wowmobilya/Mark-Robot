import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWardrobeWalk} from '../modules/cad/bedroom-walk.mjs';

const room = {left:-3, right:3, front:-4, back:1, height:2.8,
  cabinet:{minX:-1, maxX:1, minZ:-0.3, maxZ:0.3, height:2.1}};
function fixture() {
  const modes = [];
  const scene = {bounds:structuredClone(room), getRoomBounds() {return this.bounds;},
    setWalkMode(value) {modes.push(value);}};
  const surface = {viewer:null, querySelector() {return this.viewer;}};
  const viewer = () => Object.assign(new EventTarget(), {
    style:{touchAction:''}, clientWidth:400, clientHeight:500, getIdealAspect:()=>1, jumpCameraToGoal() {},
    setPointerCapture() {}, hasPointerCapture:()=>false, focus() {}
  });
  const walk = createWardrobeWalk(surface, {getController:()=>scene});
  return {modes, scene, surface, viewer, walk};
}
function eye(viewer) {
  const [theta, phi, radius] = viewer.cameraOrbit.split(' ').map(parseFloat);
  const [x, y, z] = viewer.cameraTarget.split(' ').map(parseFloat);
  return [x + radius * Math.sin(theta) * Math.sin(phi), y + radius * Math.cos(phi),
    z + radius * Math.cos(theta) * Math.sin(phi)].map(n=>Math.round(n * 1e6) / 1e6);
}
function input(viewer, type, props) {
  const event = Object.assign(new Event(type, {cancelable:true}), props);
  viewer.dispatchEvent(event);
  return event;
}

test('walk maintains eye height through a full turn and stops at furniture and room walls', () => {
  const {walk, surface, viewer, modes} = fixture();
  assert.equal(walk.enter(), false);
  const v = surface.viewer = viewer();
  assert.equal(walk.enter(), true);
  const start = eye(v);
  assert.equal(start[1], 1.55);
  walk.turn(90); walk.turn(270);
  assert.deepEqual(eye(v), start);
  walk.step(100);
  assert.equal(eye(v)[2], -0.48);
  walk.step(-100);
  assert.equal(eye(v)[2], -3.82);
  walk.turn(90); walk.step(100);
  assert.equal(eye(v)[0], -2.82);
  walk.turn(-90); walk.step(100);
  assert.equal(eye(v)[2], 0.82);
  walk.exit(); walk.exit();
  assert.deepEqual(modes, [true,false]);
});

test('changing viewers transfers keyboard and gestures once and repairs collisions after resize', () => {
  const {walk, surface, viewer, scene, modes} = fixture();
  const old = surface.viewer = viewer();
  walk.enter();
  const start = eye(old);
  input(old,'keydown',{key:'w'}); assert.ok(eye(old)[2] > start[2]);
  const next = surface.viewer = viewer();
  assert.equal(walk.sync(), true);
  assert.deepEqual(eye(next),eye(old));
  const oldOrbit = old.cameraOrbit;
  input(old,'keydown',{key:'d'}); assert.equal(old.cameraOrbit, oldOrbit);
  const point = (id,x,y)=>({button:0,pointerId:id,clientX:x,clientY:y});
  input(next,'pointerdown',point(1,80,140)); input(next,'pointerdown',point(2,160,140));
  input(next,'pointermove',point(2,200,140));
  assert.ok(eye(next)[2] > eye(old)[2]);
  input(next,'pointercancel',point(1,80,140)); input(next,'pointerup',point(2,200,140));
  const position = eye(next);
  input(next,'pointerdown',point(3,80,140)); input(next,'pointermove',point(3,160,118));
  input(next,'pointerup',point(3,160,118));
  assert.notEqual(next.cameraOrbit, oldOrbit);
  assert.deepEqual(eye(next),position);
  scene.bounds.cabinet.minZ = -3;
  walk.sync();
  assert.ok(eye(next)[2] <= -3.18);
  walk.destroy();
  assert.equal(walk.enter(),false);
  assert.deepEqual(modes,[true,false]);
  assert.equal(next.style.touchAction,'');
});

test('walk enters the clear inside leg of an L while the perpendicular return stops sideways travel', () => {
  const {walk, surface, viewer, scene} = fixture();
  scene.bounds = {...room,cabinet:{minX:-1,maxX:1,minZ:-1.8,maxZ:.3,height:2.1},obstacles:[
    {minX:-1,maxX:1,minZ:-.3,maxZ:.3},{minX:.5,maxX:1,minZ:-1.8,maxZ:-.3}]};
  const v = surface.viewer = viewer();
  walk.enter();walk.step(100);
  assert.equal(eye(v)[2],-.48);
  walk.step(-.45);walk.turn(-90);walk.step(100);
  assert.equal(eye(v)[0],.32);
  walk.destroy();
});
