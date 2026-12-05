import assert from 'node:assert/strict';
import test from 'node:test';
import {cameraRoom} from '../mark-designer/web/camera-room.mjs';
test('a burst of camera drag samples paints only the latest position once per frame',()=>{
 const listeners={},written=[],frames=[];let reads=0;
 const stage={style:{setProperty:(key,value)=>written.push([key,value])},get clientWidth(){reads++;return 200},get clientHeight(){reads++;return 100},hasAttribute:()=>true,setPointerCapture(){},addEventListener:(type,fn)=>listeners[type]=fn};
 const previous=globalThis.requestAnimationFrame;
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 try{
  cameraRoom({stage,move:{},close:{}});
  listeners.pointerdown({pointerId:1,isPrimary:true,button:0,clientX:0,clientY:0});
  for(let i=1;i<=40;i++)listeners.pointermove({pointerId:1,clientX:i,clientY:i});
  listeners.pointerup({pointerId:1});
  assert.equal(reads,2);assert.equal(frames.length,1);assert.equal(written.length,0);
  frames[0]();assert.deepEqual(written,[['--room-x','20%'],['--room-y','40%']]);
 }finally{if(previous)globalThis.requestAnimationFrame=previous;else delete globalThis.requestAnimationFrame;}
});
