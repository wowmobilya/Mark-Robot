import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestShot} from '../modules/cad/render-direction.mjs';

const live=()=>new AbortController().signal;
test('local direction recognizes photographic intent without installing a model',async()=>{
  let creates=0;
  const unavailable={availability:async()=>'downloadable',create:()=>{creates++;}};
  const shot=await suggestShot('أظهر عروق الخشب','curved',live(),unavailable);
  assert.equal(shot.code,'surface');assert.equal(shot.engine,'preset');assert.equal(creates,0);
  assert.equal((await suggestShot('','assembly',live(),null)).code,'catalog');
});
test('installed device AI can select only a whitelisted camera and light combination',async()=>{
  let prompt,destroyed=0,output='{"shot":"joinery"}';
  const model={availability:async()=>'available',create:async()=>({
    prompt:async(text,options)=>{prompt=text;assert.equal(options.responseConstraint.additionalProperties,false);return output;},
    destroy:()=>destroyed++
  })};
  const shot=await suggestShot('show fasteners','assembly',live(),model);
  assert.equal(shot.engine,'device');assert.equal(shot.code,'joinery');assert.equal(shot.light,88);
  assert(prompt.includes('show fasteners'));assert.equal(destroyed,1);
  for(const bad of ['{"shot":"constructor"}','{"shot":"surface","light":200}','{"shot":["surface"]}','not json']){
    output=bad;
    assert.equal((await suggestShot('catalog','flat',live(),model)).engine,'preset');
  }
  assert.equal(destroyed,5);
});
