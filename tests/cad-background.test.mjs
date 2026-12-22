import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStillGeometry} from '../modules/cad/bedroom-photo.mjs';
import {loadCadRuntime} from '../modules/cad/runtime-loader.mjs';

function setGlobal(t,key,value){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
}
function createWorker(t,send){
  const pool=[];
  setGlobal(t,'Worker',class{
    constructor(url,options){
      assert.match(url.pathname,/bedroom-still-worker\.mjs$/);
      assert.equal(options.type,'module');
      pool.push(this);
    }
    postMessage(data){send(this,data);}
    terminate(){this.closed=(this.closed||0)+1;}
  });
  return pool;
}

test('photo worker returns the geometry and camera bounds and closes its handlers',async t=>{
  const room={preset:'daylight'},geometry=new Uint8Array([1,2,3]);
  const pool=createWorker(t,(worker,data)=>{
    assert.equal(data.room,room);
    worker.onmessage({data:{geometry,bounds:{width:300},finish:'walnut'}});
  });
  const output=await buildStillGeometry([],[],room,new AbortController().signal,()=>assert.fail());
  assert.equal(output,geometry);
  assert.deepEqual(room.bounds,{width:300});
  assert.equal(room.finish,'walnut');
  assert.equal(pool[0].closed,1);
  assert.equal(pool[0].onmessage,null);
  assert.equal(pool[0].onerror,null);
});

test('cancelled photo never redoes expensive work on the main thread',async t=>{
  const controller=new AbortController();
  const pool=createWorker(t,()=>{});
  const work=buildStillGeometry([],[],null,controller.signal,()=>assert.fail());
  controller.abort();
  await assert.rejects(work,{name:'AbortError'});
  await assert.rejects(buildStillGeometry([],[],null,controller.signal,()=>assert.fail()),{name:'AbortError'});
  assert.equal(pool.length,1);
  assert.equal(pool[0].closed,1);
});

test('incompatible workers fall back once and failed geometry is never published',async t=>{
  let count=0;
  const run=()=>buildStillGeometry([],[],null,new AbortController().signal,()=>++count);
  const pool=createWorker(t,worker=>worker.onerror({preventDefault(){}}));
  assert.equal(await run(),1);
  assert.equal(pool[0].closed,1);
  const failures=createWorker(t,worker=>worker.onmessage({data:{error:true}}));
  await assert.rejects(run(),/PHOTO_RENDER/);
  assert.equal(failures[0].closed,1);
  assert.equal(count,1);
});

test('CAD timeout releases stalled resources and a new request can retry',async t=>{
  const timers=new Map(),nodes=[];
  setGlobal(t,'setTimeout',(callback,delay)=>{assert.equal(delay,30000);timers.set(callback,true);return callback;});
  setGlobal(t,'clearTimeout',callback=>timers.delete(callback));
  setGlobal(t,'location',{origin:'https://cad.invalid'});
  const template={
    dataset:{},parentNode:{querySelectorAll:()=>[],insertBefore:node=>nodes.push(node)},
    content:{querySelectorAll:query=>[{getAttribute:()=>query.startsWith('script')?'cad-workspace.js':'cad-workspace.css'}]}
  };
  setGlobal(t,'document',{
    baseURI:location.origin,getElementById:()=>template,
    createElement:()=>Object.assign(new EventTarget(),{remove(){this.removed=true;}}),
    head:{append:node=>nodes.push(node)}
  });
  const first=loadCadRuntime();
  assert.equal(loadCadRuntime(),first);
  assert.equal(timers.size,2);
  for(const callback of timers.keys())callback();
  await assert.rejects(first,/CAD_RUNTIME_UNAVAILABLE/);
  assert.ok(nodes.every(node=>node.removed));
  assert.equal(timers.size,0);
  const next=loadCadRuntime();
  setGlobal(t,'WFCadWorkspace',{});
  for(const node of nodes.slice(2))node.dispatchEvent(new Event('load'));
  await next;
  assert.equal(template.dataset.cadRuntimeReady,'true');
  assert.equal(timers.size,0);
});

