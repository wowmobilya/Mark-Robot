'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../modules/chat/video-effects.js'),'utf8');
function fixture(fault) {
  const timers=new Map(),raw=new EventTarget(),frames=[];
  Object.assign(raw,{enabled:true,kind:'video',readyState:'live'});
  let next=0,worker,terminated=0,trackStops=0,failures=0;
  const playing={readyState:3,videoWidth:640,videoHeight:360,pause(){},play(){
    if(fault==='play')throw Error('camera unavailable');
    return Promise.resolve();
  }};
  class Canvas {
    getContext(){return {drawImage(){if(fault==='draw')throw Error('draw');}};}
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
  const open=()=>ctx.WFCallVideoEffects.create(raw,{},{onFailure:()=>failures++});
  return {raw,open,verify(stops,failed){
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
  const f=fixture(),effects=await f.open(),change=effects.configure({background:'studio'});
  f.raw.dispatchEvent(new Event('ended'));
  await assert.rejects(change);
  f.raw.dispatchEvent(new Event('ended'));
  effects.close();
  f.verify(1,1);
});

