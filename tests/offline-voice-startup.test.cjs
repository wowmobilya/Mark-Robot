'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { CACHE, VERSION, createManager } = require('../offline-voice.js');
const origin = 'https://example.test';
const runtime = { url:origin+'/runtime', sha256:'common', bytes:1 };
const voices = ['ar', 'tr'].map(locale=>({
  id:locale+'-voice', locale, bytes:1, sharedBytes:1,
  files:[{ url:origin+'/'+locale, sha256:locale, bytes:1 }]
}));
function marker(voice) { return origin+'/__infinity_voice__/'+voice.id+'.json'; }
function fixture({has,match}={}) {
  const actions=[],changes=[];
  const cache={
    async match(url) {
      actions.push(url);
      if(match)return match(url);
      const voice=voices.find(v=>marker(v)===url);
      if(voice)return new Response(JSON.stringify({version:VERSION,model:voice.files[0].sha256}));
      const asset=[runtime,...voices.flatMap(v=>v.files)].find(v=>v.url===url);
      assert(asset);
      return new Response('a',{headers:{'X-WF-SHA256':asset.sha256,'Content-Length':String(asset.bytes)}});
    },
    async delete(url) { actions.push('delete '+url); }
  };
  const caches={async open(name){assert.equal(name,CACHE);actions.push('open');return cache;}};
  if(has)caches.has=async name=>{assert.equal(name,CACHE);actions.push('has');return has();};
  const manager=createManager({origin,caches,voices,shared:[runtime],onChange:v=>changes.push(v)});
  return {actions,changes,manager};
}
test('first run checks for a voice cache without creating one',async()=>{
  const {actions,manager}=fixture({has:()=>false});
  const state=await manager.refresh();
  assert.deepEqual(actions,['has']);
  assert(state.every(s=>s.state==='not-installed'&&!s.ready));
});
test('absent, stale and malformed markers do not trigger model or runtime reads',async()=>{
  for(const value of [undefined,'bad json',JSON.stringify({version:VERSION+1,model:'ar'}),JSON.stringify({version:VERSION,model:'old'})]){
    const {actions,manager}=fixture({match:()=>value===undefined?undefined:new Response(value)});
    const state=await manager.refresh();
    assert.deepEqual(actions,['open',...voices.map(marker)]);
    assert(state.every(s=>s.state==='not-installed'));
  }
});
test('a complete scan validates the shared runtime only once per refresh',async()=>{
  const {actions,manager}=fixture();
  for(let pass=0;pass<2;pass++){
    assert((await manager.refresh()).every(s=>s.ready));
    assert.deepEqual(actions.splice(0),['open',marker(voices[0]),runtime.url,voices[0].files[0].url,marker(voices[1]),voices[1].files[0].url]);
  }
});
test('a disposed page never continues cache work or emits stale results',async()=>{
  for(const at of ['has','marker']){
    let started,fail;
    const reached=new Promise(done=>{started=done;});
    const block=()=>new Promise((_,reject)=>{fail=reject;started();});
    const {manager,actions,changes}=fixture(at==='has'?{has:block}:{match:block});
    const controller=new AbortController();
    const task=manager.refresh(undefined,{signal:controller.signal});
    await reached;
    controller.abort();
    fail(new Error('Context is stopped'));
    await task;
    assert.deepEqual(actions,at==='has'?['has']:['open',marker(voices[0])]);
    assert.equal(changes.length,0);
  }
});
test('an in-flight marker read cannot undo removal or recheck the removed files',async()=>{
  let start,finish;
  const seen=new Promise(resolve=>{start=resolve;});
  const {manager,changes,actions}=fixture({match:()=>new Promise(resolve=>{start();finish=resolve;})});
  const checking=manager.refresh('ar');
  await seen;
  await manager.remove('ar');
  finish(new Response(JSON.stringify({version:VERSION,model:'ar'})));
  await checking;
  assert.equal(changes.length,1);
  assert.equal(manager.getStatus('ar').state,'not-installed');
  assert(!actions.includes(runtime.url));
});
test('denied storage resolves as unavailable rather than rejecting startup',async()=>{
  const {actions,manager}=fixture({has:()=>{throw new DOMException('blocked','SecurityError');}});
  const current=await manager.refresh();
  assert.deepEqual(actions,['has']);
  assert(current.every(s=>s.reason==='storage-unavailable'&&!s.ready));
});
test('account gate, page disposal and restoration preserve one automatic check',async()=>{
  const listeners={},changes=[],pending=[];
  let observer=null;
  class MutationObserver{
    constructor(callback){this.fn=callback;}
    observe(){observer=this.fn;}
    disconnect(){observer=null;}
  }
  const document={documentElement:{dataset:{wfAccountState:'checking'}}};
  const window={
    isSecureContext:true,caches:{has:()=>new Promise(resolve=>pending.push(resolve))},
    crypto:webcrypto, Worker:class{}, WebAssembly,MutationObserver,
    fetch:()=>assert.fail('unexpected network request'),
    dispatchEvent:e=>changes.push(e.detail),
    addEventListener:(type,cb)=>{listeners[type]=cb;}
  };
  class CustomEvent { constructor(type,options){this.detail=options.detail;} }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../offline-voice.js'),'utf8'),{
    window,document,location:{origin},navigator:{},CustomEvent,crypto:webcrypto,
    WebAssembly,URL,AbortController,Response,Blob,setTimeout,clearTimeout
  });
  const flush=()=>new Promise(done=>setImmediate(done));
  document.documentElement.dataset.wfAccountState='locked';observer();
  listeners.pageshow();
  assert.equal(pending.length,0);
  listeners.pagehide();
  assert.equal(observer,null);
  listeners.pageshow();
  document.documentElement.dataset.wfAccountState='ready';observer();
  assert.equal(observer,null);
  assert.equal(pending.length,1);
  listeners.pagehide();pending.shift()(false);await flush();
  assert.equal(changes.length,0);
  listeners.pageshow();listeners.pageshow();
  assert.equal(pending.length,1);
  pending.shift()(false);await flush();
  assert.equal(changes.length,5);
  assert(changes.every(s=>s.state==='not-installed'));
});
