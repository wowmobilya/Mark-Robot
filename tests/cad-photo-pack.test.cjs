'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {pathToFileURL,fileURLToPath}=require('node:url');
const root=path.resolve(__dirname,'..');
test('offline pack hashes match normalized files served by deployment',()=>{
  const manifest=fs.readFileSync(path.join(root,'cad-photo-pack.mjs'),'utf8');
  const entries=[...manifest.matchAll(/\['([^']+)',\s*'([0-9a-f]{64})'\]/g)];
  assert.equal(entries.length,11);
  const prefix=manifest.match(/const PREFIX='([^']+)'/)[1];
  const active=prefix+entries.map(([,name,hash])=>hash.slice(0,8)).join('-');
  assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("const activePack='"+active+"'"));
  for(const [,name,expected] of entries){
    const bytes=fs.readFileSync(path.join(root,name));
    const normalized=/\.(?:js|mjs)$/.test(name)?Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')):bytes;
    assert.equal(crypto.createHash('sha256').update(normalized).digest('hex'),expected,name);
  }
});
test('interrupted download resumes verified files and waits for a service worker',async()=>{
  const store=new Map(),requests=new Map();
  const service=new EventTarget();service.controller=null;
  const previous={navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator'),caches:globalThis.caches,fetch:globalThis.fetch};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{serviceWorker:service}});
  globalThis.caches={
    async keys(){return [...store.keys()];},
    async open(name){
      if(!store.has(name))store.set(name,new Map());const items=store.get(name);
      return {async match(key){return items.get(key)?.clone();},async put(key,value){items.set(key,value.clone());}};
    }
  };
  let interrupted=true;
  globalThis.fetch=async url=>{
    const file=fileURLToPath(url),relative=path.relative(root,file).replace(/\\/g,'/');
    requests.set(relative,(requests.get(relative)||0)+1);
    if(relative==='cad-photo-extrusion.mjs'&&interrupted){interrupted=false;throw Error('disconnected');}
    const bytes=fs.readFileSync(file);
    return new Response(/\.(?:js|mjs)$/.test(relative)?Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')):bytes);
  };
  try{
    const pack=await import(pathToFileURL(path.join(root,'cad-photo-pack.mjs')).href);
    assert.equal(await pack.shouldAutoUpgradeCameraPack(),false,'first opening transfers no assets');
    assert.equal(store.size,0);
    const first=pack.installCameraPack();
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(requests.size,0,'download waits for the service worker');
    service.controller={};service.dispatchEvent(new Event('controllerchange'));
    await assert.rejects(first,/disconnected/);
    const cache=[...store.values()][0];
    assert.equal(cache.size,2,'only verified files are retained');
    assert.equal([...cache.keys()].some(key=>key.endsWith('cad-photo-pack-ready.json')),false);
    assert.equal(await pack.isCameraPackReady(),false);
    assert.equal(await pack.shouldAutoUpgradeCameraPack(),true,'an interrupted install opts this device in');
    await Promise.all([pack.installCameraPack(),pack.installCameraPack()]);
    assert.equal(requests.get('cad-photo-worker.js'),1);
    assert.equal(requests.get('cad-photo-contour.mjs'),1);
    assert.equal(requests.get('cad-photo-extrusion.mjs'),2);
    assert.equal(await pack.isCameraPackReady(),true);
    assert.equal([...cache.keys()].some(key=>key.endsWith('cad-photo-pack-ready.json')),true);
    const currentName=[...store.keys()][0],legacyName='mark-cad-pack-2-previous';
    store.delete(currentName);store.set(legacyName,cache);
    const changed=[...cache.keys()].find(key=>key.endsWith('/cad-photo-worker.js'));
    cache.set(changed,new Response('previous worker version'));
    assert.equal(await pack.isCameraPackReady(),false,'legacy complete marker cannot satisfy current pack');
    navigator.onLine=false;
    assert.equal(await pack.shouldAutoUpgradeCameraPack(),false);
    navigator.onLine=true;
    assert.equal(await pack.shouldAutoUpgradeCameraPack(),true);
    requests.clear();
    await Promise.all([pack.installCameraPack(),pack.installCameraPack()]);
    assert.deepEqual([...requests],[['cad-photo-worker.js',1]],'matching legacy bytes are reused, changed bytes fetched once');
    assert.equal(await pack.isCameraPackReady(),true);
    assert.equal(await store.get(legacyName).get(changed).clone().text(),'previous worker version');
  }finally{
    if(previous.navigator)Object.defineProperty(globalThis,'navigator',previous.navigator);else delete globalThis.navigator;
    globalThis.caches=previous.caches;globalThis.fetch=previous.fetch;
  }
});
