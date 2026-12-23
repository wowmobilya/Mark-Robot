'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../modules/chat/video-effects.js'),'utf8');
function fixture(fault) {
  const timers=new Map(),raw=new EventTarget(),frames=[],drawn=[];
  Object.assign(raw,{enabled:true,kind:'video',readyState:'live'});
  let next=0,worker,terminated=0,trackStops=0,failures=0;
  const playing={readyState:3,videoWidth:640,videoHeight:360,pause(){},play(){
    if(fault==='play')throw Error('camera unavailable');
    return Promise.resolve();
  }};
  class Canvas {
    getContext(){return {drawImage(image){if(fault==='draw')throw Error('draw');drawn.push(image);}};}
    captureStream(){
      if(fault==='capture')throw Error('capture');
      return {getVideoTracks:()=>[{stop(){trackStops++;}}]};
    }
  }
  const bitmap=()=>{const b={closed:0,close(){this.closed++;}};frames.push(b);return b;};
  const ctx={
    URL,performance,HTMLCanvasElement:Canvas,OffscreenCanvas:class {},MediaStream:class {},
    document:{currentScript:{src:'https://example.invalid/modules/chat/video-effects.js'},
      createElement:name=>name==='video'?playing:new Canvas()},
    Worker:class {
      constructor(){worker=this;}
      terminate(){terminated++;}
      postMessage(msg){
        if(msg.type==='init'){queueMicrotask(()=>this.onmessage?.({data:{ready:true}}));return;}
        if(msg.type==='prepare')return;
        if(fault==='send')throw Error('send');
        msg.frame.close();
        const image=bitmap();
        queueMicrotask(()=>this.onmessage?.({data:{image,revision:msg.revision}}));
      }
    },
    async createImageBitmap(){return bitmap();},
    setTimeout(fn,ms){timers.set(++next,{fn,ms});return next;},
    clearTimeout(id){timers.delete(id);}
  };
  vm.runInNewContext(code,ctx);
  const open=()=>ctx.WFCallVideoEffects.create(raw,{background:'blur',skin:0},{onFailure:()=>failures++});
  return {raw,open,bitmap,drawn,
    receive(data){worker.onmessage({data});},
    advance(max,min=0){
      const [id,task]=[...timers].find(([,entry])=>entry.ms>=min&&entry.ms<=max);
      timers.delete(id);task.fn();
    },
    verify(stops,failed){
    assert.equal(terminated,1);assert.equal(trackStops,stops);assert.equal(failures,failed);
    assert.equal(playing.srcObject,null);assert.equal(timers.size,0);
    assert.equal(worker.onmessage,null);assert(frames.every(x=>x.closed===1));
  }};
}
for(const fault of ['draw','capture','send','play']){
  test('video effects clean up after '+fault+' failure',async()=>{
    const f=fixture(fault);
    await assert.rejects(f.open());
    f.verify(0,0);
  });
}
test('end of the camera stream cancels a pending change exactly once',async()=>{
  const f=fixture(),effects=await f.open(),change=effects.configure({background:'oasis',skin:0});
  f.raw.dispatchEvent(new Event('ended'));
  await assert.rejects(change);
  f.raw.dispatchEvent(new Event('ended'));
  effects.close();
  f.verify(1,1);
});


test('a cancelled prepare cannot overwrite a newer scene or stall the previous video',async()=>{
  const f=fixture(),effects=await f.open();
  const first=effects.configure({background:'oasis',skin:0});
  effects.cancelChange();await assert.rejects(first,{code:'CALL_CANCELLED'});
  const second=effects.configure({background:'library',skin:0});
  f.receive({prepared:true,revision:1});
  f.receive({prepared:false,revision:2});
  await assert.rejects(second,/BACKGROUND_UNAVAILABLE/);
  f.receive({cached:'coast'});
  const third=effects.configure({background:'coast',skin:0});
  f.advance(100);
  await third;
  effects.close();f.verify(1,0);
});

test('a stalled background preparation times out without stopping the current camera',async()=>{
  const f=fixture(),effects=await f.open();
  const pending=effects.configure({background:'loft',skin:0});
  f.advance(12000,12000);
  await assert.rejects(pending,/BACKGROUND_UNAVAILABLE/);
  effects.close();f.verify(1,0);
});

test('delayed video output cannot redraw an older camera frame, revision or disabled track',async()=>{
  const f=fixture(),effects=await f.open();
  const newest=f.bitmap(),old=f.bitmap(),previous=f.bitmap(),hidden=f.bitmap();
  f.receive({image:newest,revision:0,time:100});
  f.receive({image:old,revision:0,time:90});
  effects.cancelChange();
  f.receive({image:previous,revision:0,time:110});
  f.raw.enabled=false;
  f.receive({image:hidden,revision:1,time:120});
  assert.equal(f.drawn.length,2);
  assert.equal(f.drawn.at(-1),newest);
  effects.close();f.verify(1,0);
});
