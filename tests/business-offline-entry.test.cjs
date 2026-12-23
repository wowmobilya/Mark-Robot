'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const launch=read('modules/business-apps/launch.js');
test('both Android WebViews receive the operating system network state',()=>{
  for(const app of ['accounting','showroom']){
    const manifest=read('flutter/mark'+app+'/android/app/src/main/AndroidManifest.xml');
    assert.match(manifest,/<uses-permission android:name="android\.permission\.ACCESS_NETWORK_STATE"\s*\/>/);
  }
});
const valid='<!doctype html><script id="wf-owner-activation-bootstrap">window.WFBusinessApp=location.pathname.split("/")[1];</script>';

function fixture(app,reply,{legacy=false}={}){
  const html=read(app+'/index.html'),calls=[],writes=[],events={},retry={hidden:true};
  const doc={
    documentElement:{isConnected:true,dataset:{markApp:app}},readyState:'loading',
    querySelector(){return {removeAttribute(){}};},getElementById(){return retry;},
    open(){},write(content){writes.push(content);},close(){}
  };
  const context=vm.createContext({
    document:doc,location:{search:'?proof=private',hash:'#secret',reload(){calls.push('retry');}},
    addEventListener:(event,cb)=>{events[event]=cb;},
    fetch:async(url,options)=>{calls.push({url,options});return reply();},
    setTimeout,clearTimeout,AbortController
  });
  context.window=context;
  if(!legacy){
    const inline=html.match(/<script>([\s\S]+?)<\/script>/);
    assert.ok(inline&&inline.index<html.indexOf('src="/modules/business-apps/launch.js?'));
    vm.runInContext(inline[1],context);
    assert.equal(calls.length,1,'download starts before the external launcher arrives');
  }
  vm.runInContext(launch,context);
  assert.equal(calls.length,1);
  assert.equal(context.wowBusinessEntryRequest,undefined);
  const [{url,options}]=calls;
  assert.equal(url,'/index.html');
  assert.equal(options.headers['X-WOW-Business-Shell'],'1');
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal(options.redirect,'error');
  assert.equal(options.cache,'no-cache');
  return {calls,writes,retry,root:doc.documentElement,start:()=>events.DOMContentLoaded()};
}
for(const app of ['accounting','showroom']){
  test(app+' starts one public shell request without waiting for image, font or load events',async()=>{
    for(const legacy of [false,true]){
      const f=fixture(app,()=>new Response(valid,{headers:{'Content-Type':'text/html; charset=utf-8'}}),{legacy});
      await f.start();
      assert.deepEqual(f.writes,[], 'do not replace the document from DOMContentLoaded');
      await new Promise(resolve=>setTimeout(resolve,0));
      assert.deepEqual(f.writes,[valid]);
      assert.equal(f.calls.length,1);
      assert.equal(f.retry.hidden,true);
    }
  });
  test(app+' never replaces a newer document after the shell resolves',async()=>{
    const f=fixture(app,()=>new Response(valid,{headers:{'Content-Type':'text/html'}}));
    await f.start();
    f.root.isConnected=false;
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.deepEqual(f.writes,[]);
    assert.equal(f.calls.length,1);
  });
  test(app+' keeps the recovery action on unavailable, untrusted or malformed shells',async()=>{
    for(const reply of [
      ()=>{throw new Error('offline');},
      ()=>new Response(valid,{status:403,headers:{'Content-Type':'text/html'}}),
      ()=>new Response(valid,{headers:{'Content-Type':'text/plain'}}),
      ()=>new Response('<html>Sign in to Wi-Fi</html>',{headers:{'Content-Type':'text/html'}})
    ]){
      const f=fixture(app,reply);
      await f.start();
      assert.deepEqual(f.writes,[]);
      assert.equal(f.retry.hidden,false);
      f.retry.onclick();
      assert.equal(f.calls[1],'retry');
    }
  });
}
