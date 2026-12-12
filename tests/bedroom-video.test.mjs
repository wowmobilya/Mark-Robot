import test from 'node:test';
import assert from 'node:assert/strict';
import {watchVideoRender} from '../modules/cad/bedroom-video.mjs';

function fixture(){
  const pending=new Map(),controller=new AbortController();
  let now=0;
  const watchdog=watchVideoRender(controller,{
    setTimeout(fn,ms){const id=Symbol();pending.set(id,{fn,at:now+ms});return id;},
    clearTimeout(id){pending.delete(id);}
  });
  return {...watchdog,controller,pending,advance(ms){
    now+=ms;for(const {fn,at} of pending.values())if(at<=now)fn();
  }};
}

test('slow 4K capture continues past three minutes while frames advance and cleans up on success',()=>{
  const w=fixture();
  w.advance(150000);w.progress(1);
  for(let i=2;i<=96;i++){w.advance(3000);w.progress(i);}
  assert.equal(w.controller.signal.aborted,false);
  assert.equal(w.pending.size,2);
  w.dispose();w.advance(1000000);w.progress(97);
  assert.equal(w.pending.size,0);
  assert.equal(w.controller.signal.aborted,false);
});

test('idle or stalled renders stop even if the same frame is reported repeatedly',()=>{
  const scene=fixture();scene.advance(180000);
  const render=fixture();render.progress(2);render.advance(89000);
  render.progress(2);render.progress(1);render.advance(1000);
  for(const w of [scene,render]){
    assert.equal(w.controller.signal.reason.message,'VIDEO_TIMEOUT');
    assert.equal(w.pending.size,0);
  }
});

test('a long export has a hard limit and manual cancellation always wins',()=>{
  const w=fixture();
  for(let i=1;i<10;i++){w.advance(60000);w.progress(i);}
  assert.equal(w.controller.signal.aborted,false);
  w.advance(60000);assert.equal(w.controller.signal.reason.message,'VIDEO_TIMEOUT');
  const cancelled=fixture();cancelled.controller.abort();cancelled.progress(1);
  assert.equal(cancelled.pending.size,0);
  assert.equal(cancelled.controller.signal.reason.name,'AbortError');
});
