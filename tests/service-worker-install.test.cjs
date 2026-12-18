'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
const base='https://example.test/app/';
const url=value=>new URL(typeof value==='string'?value:value.url,base).href;
function documentAssets(document='index.html'){
  const html=fs.readFileSync(path.join(__dirname,'..',document),'utf8');
  return [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:m?js|css)(?:\?[^"']*)?)["']/g)]
    .map(match=>match[1]).filter(value=>!/^(?:https?:|data:|blob:)/.test(value))
    .map(reference=>({reference,address:new URL(reference,url(document)).href}));
}
function documentAsset(asset,document=asset.startsWith('platform/')?'platform/index.html':'index.html'){
  const pathname=new URL(url(asset)).pathname;
  const matches=[...new Set(documentAssets(document).filter(item=>new URL(item.address).pathname===pathname).map(item=>item.address))];
  assert.equal(matches.length,1,asset+' must have one current URL in '+document);
  assert(new URL(matches[0]).searchParams.has('v'),asset+' must have an explicit release version');
  return matches[0];
}
const music='./assets/gallery/wow-ambient-v1.mp3';
const musicBytes=fs.readFileSync(path.join(__dirname,'..',music));
const response=tag=>({ok:true,tag,clone(){return response(tag);}});
function fixture({fail=()=>false,seed=false,previousName='wow-furniture-v205-test',networkResponse}={}){
  let active=0,maximum=0,skip=0;const calls=[],requests=[],installModes=new Map(),imports=[],handlers={},stores=new Map();
  const previous=new Map();if(seed)stores.set(previousName,previous);
  const cache=name=>({
    async match(request){return stores.get(name)?.get(url(request))?.clone();},
    async put(request,value){stores.get(name).set(url(request),value.clone());},
    async delete(request){return stores.get(name).delete(url(request));},
    async add(request){
      calls.push(url(request));installModes.set(url(request),request.cache);maximum=Math.max(maximum,++active);
      try{await new Promise(resolve=>setImmediate(resolve));if(fail(url(request)))throw new Error('asset unavailable');await this.put(request,response('network:'+url(request)));}
      finally{active--;}
    }
  });
  const context={importScripts(...scripts){imports.push(...scripts.map(url));},URL,Headers,Response,Uint8Array,crypto:webcrypto,Request:class extends Request{constructor(value,options={}){super(url(value),options);}},
    fetch:async(request,options)=>{calls.push(url(request));requests.push({request,options});if(fail(url(request)))throw new Error('network unavailable');return networkResponse?.(request,options)||
      (url(request)===url(music)?new Response(musicBytes,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(musicBytes.length)}}):response('network:'+url(request)));},
    caches:{async keys(){return [...stores.keys()];},async open(name){if(!stores.has(name))stores.set(name,new Map());return cache(name);},async delete(name){return stores.delete(name);},async match(request,options){if(options?.cacheName)return cache(options.cacheName).match(request);for(const data of stores.values())if(data.has(url(request)))return data.get(url(request)).clone();}},
    self:{location:{origin:'https://example.test',href:base+'sw.js'},addEventListener(name,fn){handlers[name]=fn;},skipWaiting(){skip++;return Promise.resolve();},clients:{claim:async()=>{}}},console};
  vm.runInNewContext(source+'\nthis.qa={CACHE_NAME,urlsToCache};',context);
  const seeded=Array.isArray(seed)?seed:seed?context.qa.urlsToCache.filter(value=>value.startsWith('./')&&/[?&]v=/.test(value)):[];
  for(const asset of seeded)previous.set(url(asset),response('previous:'+url(asset)));
  function install(){let pending;handlers.install({waitUntil(value){pending=value;}});return pending;}
  function activate(){let pending;handlers.activate({waitUntil(value){pending=value;}});return pending;}
  function request(asset,options={}){let pending;handlers.fetch({request:{url:url(asset),method:'GET',mode:'cors',headers:new Headers(),...options},respondWith(value){pending=value;}});return pending;}
  return{context,message:event=>handlers.message(event),install,activate,request,calls,requests,installModes,imports,stores,get maximum(){return maximum;},get skip(){return skip;}};
}
test('WOW CHAT downloads and version checks never fall back to HTML or stale cached bytes',async()=>{
  const assets=['/wow-chat-updates/releases/wow-chat-11.apk','/wow-chat-updates/current.json'];
  let offline=false;
  const f=fixture({seed:assets,fail:()=>offline});await f.install();
  for(const asset of assets){
    const options={mode:asset.endsWith('.apk')?'navigate':'cors'};
    offline=false;assert.equal((await f.request(asset,options)).tag,'network:'+url(asset));
    assert.equal(f.requests.at(-1).options.cache,'no-store');
    assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(url(asset)),false);
    offline=true;await assert.rejects(f.request(asset,options),/network unavailable/);
  }
});
test('perspective correction code is available after installation without a network',async()=>{
  let offline=false;
  const f=fixture({fail:()=>offline});await f.install();offline=true;
  for(const file of ['./cad-photo-perspective.mjs','./cad-perspective-worker.js']){
    assert.ok(f.stores.get(f.context.qa.CACHE_NAME).has(url(file)),`${file} was not installed`);
    assert.equal((await f.request(file)).ok,true,`${file} unavailable offline`);
  }
});
test('wardrobe gallery serves its current card offline if a higher resolution is unavailable',async()=>{
  const standard='./assets/cad-home/wardrobes/gallery-mark-custom-matte-greige.webp?v=550';
  const high=standard.replace('/wardrobes/','/wardrobes/hd/');
  let offline=false;
  const f=fixture({fail:()=>offline,networkResponse:request=>url(request)===url(high)?
    new Response('high resolution',{headers:{'Content-Type':'image/webp'}}):undefined});
  await f.install();
  offline=true;
  assert.equal((await f.request(high)).tag,'network:'+url(standard));
  offline=false;
  assert.equal(await (await f.request(high)).text(),'high resolution');
  offline=true;
  assert.equal(await (await f.request(high)).text(),'high resolution');
});
test('all bundled adhan recordings are retained for offline playback across releases',async()=>{
  const {recordings}=require('../prayer-card.js');
  const assets=Object.values(recordings).map(({file})=>'./assets/prayer/'+file+'.mp3');
  const offline={value:false};
  const f=fixture({seed:true,fail:address=>offline.value && assets.some(asset=>url(asset)===address)});
  const prior=f.stores.get('wow-furniture-v205-test');
  prior.set(url(assets[0]),response('previous:recording'));
  await f.install();
  const cached=f.stores.get(f.context.qa.CACHE_NAME);
  for(const asset of assets)assert(cached.has(url(asset)),asset+' is missing from offline cache');
  assert.equal(cached.get(url(assets[0])).tag,'previous:recording');
  offline.value=true;
  for(const asset of assets)assert((await f.request(asset)).ok,asset+' unavailable offline');
});
test('offline installation bounds network work and activates only after the required shell is ready',async()=>{
  const f=fixture(),pending=f.install();assert.equal(f.skip,0);await pending;
  assert(f.maximum<=6,'at most six asset requests at once');assert.equal(f.skip,1);
  const stored=f.stores.get(f.context.qa.CACHE_NAME);
  assert(stored.has(url('./index.html')));assert(stored.has(url('./')));
  assert.equal(f.calls.filter(value=>value===url('./')||value===url('./index.html')).length,1,'fetch the HTML once for both cache aliases');
  const assets=documentAssets('platform/index.html');
  assert(assets.length>50,'check the complete admin shell');
  for(const {reference,address} of assets)assert(stored.has(address),reference+' missing from document-relative precache');
  for(const asset of ['wow-dialog.js','wow-dialog.css','touch-keyboard.js','touch-keyboard.css','purchase-planner.js','invoice-preview.css','label-reprint-history.js','accounts-access.js','accounts-settings.css','modules/platform/cloud/wow-cloud-client.js','modules/platform/cloud/wow-cloud-sync.js','modules/platform/cloud/wow-cloud-settings.js','modules/platform/push/wow-push-device.js','modules/platform/push/wow-push-client.js','modules/platform/push/wow-push-settings.js'])assert(stored.has(documentAsset(asset)),asset+' missing from precache');
  assert(f.imports.length>0,'the push worker must remain imported');
  for(const address of f.imports)assert(stored.has(address),address+' worker import missing from precache');
});
test('updates reuse exactly versioned prior assets and fetch fresh unversioned configuration and HTML',async()=>{
  const f=fixture({seed:true});await f.install();
  assert.equal(f.calls.some(value=>/[?&]v=/.test(value)),false,'unchanged versioned assets do not download twice');
  assert(f.calls.includes(url('./index.html')));assert(f.calls.includes(url('./google-drive-config.js')));
  const stored=f.stores.get(f.context.qa.CACHE_NAME);
  const labels=f.context.qa.urlsToCache.find(asset=>asset.startsWith('./package-labels.js?v='));
  assert.ok(labels);
  assert.match(stored.get(url(labels)).tag,/^previous:/);
});
test('a release 266 installation downloads the current encrypted store, chat and admin assets',async()=>{
  const before=['./modules/chat/call-manager.js?v=6','./modules/chat/realtime-channel.js?v=1',
    './modules/chat/workspace.js?v=9','./modules/chat/styles.css?v=7','./modules/platform/offline/store.js?v=1',
    './modules/platform/offline/transport.js?v=1','./platform/dashboard.js?v=266'];
  const after=['modules/chat/call-manager.js','modules/chat/realtime-channel.js',
    'modules/chat/workspace.js','modules/chat/styles.css','modules/platform/offline/store.js',
    'modules/platform/offline/transport.js','platform/dashboard.js',
    'platform/account-password.js','platform/account-password.css'];
  const f=fixture({seed:before});await f.install();
  for(const asset of after)assert(f.calls.includes(documentAsset(asset)),asset+' must download its current document version');
  for(const asset of before)assert.equal(f.calls.includes(url(asset)),false,'old code must not be downloaded');
});
test('a release 270 upgrade replaces changed workflow, access and push code while reusing unchanged shared cores',async()=>{
  const previous=['accounts-policy.js?v=270','accounts-access.js?v=270','platform/admin-shell.js?v=252','platform/dashboard.js?v=270',
    'workflow-copy.js?v=270','workflow-editor.js?v=270','workflow-workspace.js?v=270','workflow-workspace.css?v=270',
    'mark-voice.js?v=270','mark-help-copy.js?v=270','mark-help.js?v=270','mark-help-entry.js?v=270',
    'modules/platform/push/wow-push-device.js?v=8','modules/platform/push/wow-push-client.js?v=5','modules/platform/push/wow-push-sw.js?v=10'];
  const unchanged=['workflow-core.js?v=270','workflow-materials-core.js?v=270','mark-voice-profile.js?v=270'];
  const added=['workflow-operations-ui.js','cad-core.js','cad-recipe-core.js','cad-copy.js','cad-workspace.js','cad-entry.js','cad-workspace.css',
    'platform/manufacturing-control.js','platform/manufacturing-control.css'];
  const previousName='wow-furniture-v270-cloud',f=fixture({seed:[...previous,...unchanged],previousName});
  await f.install();
  assert.notEqual(f.context.qa.CACHE_NAME,previousName,'changed code must install into a new release cache');
  const current=f.stores.get(f.context.qa.CACHE_NAME);
  for(const old of previous){
    const asset=old.split('?')[0],address=asset.endsWith('/wow-push-sw.js')?
      f.imports.find(value=>new URL(value).pathname===new URL(url(asset)).pathname):documentAsset(asset);
    assert(address,asset+' must remain an explicit shell dependency');
    assert.notEqual(address,url(old),asset+' must not retain its known release 270 URL');
    assert(f.calls.includes(address),asset+' must download instead of copying release 270 bytes');
    assert.match(current.get(address)?.tag||'',/^network:/,asset+' must contain newly fetched bytes');
    assert.equal(f.calls.includes(url(old)),false,old+' must not be fetched');
    assert.equal(current.has(url(old)),false,old+' must not enter the new cache');
  }
  for(const old of unchanged){
    const asset=old.split('?')[0],address=documentAsset(asset);
    assert.equal(address,url(old),asset+' remains unchanged in the company shell');
    assert.equal(documentAsset(asset,'platform/index.html'),address,asset+' must resolve to the same URL from the founder document');
    assert.equal(f.calls.includes(address),false,asset+' must reuse its exact existing bytes');
    assert.match(current.get(address)?.tag||'',/^previous:/);
  }
  for(const asset of added){
    const address=documentAsset(asset);
    assert(f.calls.includes(address),asset+' must be available on the first upgraded launch');
    assert.match(current.get(address)?.tag||'',/^network:/);
  }
  await f.activate();assert.equal(f.stores.has(previousName),false,'successful activation retires the release 270 cache');
});
test('a required script failure retains the old worker, while optional audio failure does not block the shell',async()=>{
  const required=fixture({fail:value=>value.includes('/purchase-planner.js')});
  await assert.rejects(required.install());assert.equal(required.skip,0);
  const optional=fixture({fail:value=>value.includes('/assets/robot-identity/')});
  await optional.install();assert.equal(optional.skip,1);assert(optional.stores.get(optional.context.qa.CACHE_NAME).has(url('./index.html')));
});
test('an update downloads new versions and retains installed speech compatibility imports after activation',async()=>{
  const aliases=[1,2,4].map(version=>'./reference-voice.js?v='+version);
  const unchanged='./vendor/JsBarcode.code128.min.js?v=3.11.5';
  const f=fixture({seed:['./index.html','./speech-controls.js?v=4','./accounts-core.js?v=1','./accounts-access.js?v=1',unchanged,...aliases]});
  await f.install();
  assert(f.calls.includes(documentAsset('speech-controls.js')),'changed code must be downloaded');
  assert(f.calls.includes(documentAsset('purchase-planner.js')),'new modules must be downloaded');
  for(const asset of ['accounts-core.js','accounts-access.js','modules/platform/cloud/wow-cloud-client.js','modules/platform/cloud/wow-cloud-sync.js'])assert(f.calls.includes(documentAsset(asset)),'current owner and cloud code must replace previous '+asset);
  for(const address of f.imports)assert(f.calls.includes(address),'the current push worker must download');
  assert.equal(f.calls.includes(url(unchanged)),false,'only exact unchanged URLs may be reused');
  assert.equal(f.calls.includes(url('./speech-controls.js?v=4')),false);
  await f.activate();
  assert.equal(f.stores.has('wow-furniture-v205-test'),false);
  const current=f.stores.get(f.context.qa.CACHE_NAME);
  for(const alias of aliases)assert.match(current.get(url(alias)).tag,/^previous:/);
  assert.equal(current.has(url('./speech-controls.js?v=4')),false);
});
test('an installed release 214 device downloads the corrected owner startup code instead of reusing its cache',async()=>{
  const prior=['./accounts-access.js?v=5','./modules/platform/cloud/wow-cloud-client.js?v=2','./modules/platform/cloud/wow-cloud-settings.js?v=1'];
  const f=fixture({seed:prior});await f.install();
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const current=[...html.matchAll(/<script\b[^>]*\bsrc="([^\"]+)"/g)].map(match=>'./'+match[1].replace(/^\.\//,''));
  const stored=f.stores.get(f.context.qa.CACHE_NAME);
  for(const old of prior){
    const asset=current.find(value=>value.split('?')[0]===old.split('?')[0]);
    assert(asset,'startup asset must remain in the page');
    assert.match(stored.get(url(asset)).tag,/^network:/,asset+' must replace the known release 214 code');
  }
});
test('failed HTML, CSS or JavaScript installation leaves every previous-cache entry intact',async()=>{
  for(const asset of ['./index.html',documentAsset('invoice-preview.css'),documentAsset('purchase-planner.js')]){
    const f=fixture({seed:['./index.html','./speech-controls.js?v=4','./reference-voice.js?v=1'],fail:value=>value===url(asset)});
    const previous=f.stores.get('wow-furniture-v205-test'),before=[...previous].map(([key,value])=>[key,value.tag]);
    await assert.rejects(f.install());
    assert.equal(f.skip,0,asset+' must not activate the incomplete shell');
    assert.deepEqual([...f.stores.get('wow-furniture-v205-test')].map(([key,value])=>[key,value.tag]),before);
  }
});
test('an installed release 215 device downloads local-owner recovery and connection-state notices',async()=>{
  const prior215=['./modules/platform/cloud/wow-cloud-client.js?v=3','./modules/platform/registry.js?v=1'];
  const f=fixture({seed:prior215});await f.install();
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const current=[...html.matchAll(/<script\b[^>]*\bsrc="([^\"]+)"/g)].map(match=>'./'+match[1].replace(/^\.\//,''));
  const stored=f.stores.get(f.context.qa.CACHE_NAME);
  for(const old of prior215){
    const asset=current.find(value=>value.split('?')[0]===old.split('?')[0]);
    assert(asset,'connection asset remains in the page');
    assert.match(stored.get(url(asset)).tag,/^network:/,'a release 215 cache must download corrected '+asset);
  }
});
test('the released HTML and offline shell use the same existing local script and stylesheet versions',()=>{
  const f=fixture(),root=path.join(__dirname,'..');
  const assets=new Set(f.context.qa.urlsToCache.map(value=>url(value)));
  for(const document of ['index.html','platform/index.html']){
    const references=documentAssets(document);
    assert(references.length>(document==='index.html'?100:50),'check the complete '+document+' shell');
    for(const {reference,address} of references){
      assert(assets.has(address),document+': '+reference+' must use the same document-relative precached version');
      const local=path.resolve(path.dirname(path.join(root,document)),reference.split('?')[0]);
      assert(fs.existsSync(local),document+': '+reference+' must resolve to an existing file');
    }
  }
  for(const asset of f.context.qa.urlsToCache.filter(value=>value.startsWith('./')&&value!=='./'))
    assert(fs.existsSync(path.join(root,asset.split('?')[0])),asset+' must exist before release');
});
test('warm navigation uses exact active-release asset hits without issuing network requests',async()=>{
  const f=fixture();await f.install();f.calls.length=0;
  const asset=documentAsset('modules/platform/cloud/wow-cloud-client.js'),cached=f.stores.get(f.context.qa.CACHE_NAME).get(url(asset));
  assert.equal((await f.request(asset)).tag,cached.tag);assert.equal(f.calls.length,0);
  f.stores.get(f.context.qa.CACHE_NAME).delete(url(asset));
  assert.match((await f.request(asset)).tag,/^network:/);assert.deepEqual(f.calls,[url(asset)]);
});
test('first install can reuse fresh HTTP code while shell, branding and configuration reload',async()=>{
  const f=fixture();await f.install();
  assert.equal(f.installModes.get(documentAsset('accounts-access.js')),'default');
  assert.equal(f.installModes.get(documentAsset('ui-motion.css')),'default');
  for(const asset of ['./index.html','./google-drive-config.js','./assets/mark-face.svg'])
    assert.equal(f.installModes.get(url(asset)),'reload',asset);
});
test('warm branding uses only the active release, with network fallback for evicted assets',async()=>{
  const image='./assets/mark-face.svg',f=fixture({seed:[image]});await f.install();f.calls.length=0;
  assert.equal((await f.request(image)).tag,'network:'+url(image));
  assert.equal(f.calls.length,0);
  f.stores.get(f.context.qa.CACHE_NAME).delete(url(image));
  assert.equal((await f.request(image)).tag,'network:'+url(image));
  assert.deepEqual(f.calls,[url(image)]);
});
test('main and chat reopen use the matching installed shell without waiting on a stalled connection',async()=>{
  let stalled=false;
  const f=fixture({networkResponse:()=>stalled?new Promise(()=>{}):undefined});
  await f.install();f.calls.length=0;stalled=true;
  const current=f.stores.get(f.context.qa.CACHE_NAME).get(url('./index.html'));
  for(const entry of ['./','./index.html','./?wf-cloud=employee&workspace=fixture','./chat/','./chat/index.html']){
    let timer;
    try{
      const saved=await Promise.race([f.request(entry,{mode:'navigate'}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('shell waited for the stalled network: '+entry)),250);})]);
      assert.equal(saved.tag,current.tag,entry+' must reuse only this release shell');
    }finally{clearTimeout(timer);}
  }
  assert.deepEqual(f.calls,[],'opening an installed shell must not issue a foreground network fetch');
});
test('configuration, uncached navigation, unlisted versions and sensitive requests keep the network path',async()=>{
  const f=fixture();await f.install();f.calls.length=0;
  const current=documentAsset('modules/platform/cloud/wow-cloud-client.js');
  await f.request('./modules/platform/cloud/wow-cloud-config.js?v=2');
  await f.request('./index.html',{mode:'navigate',cache:'no-store'});
  await f.request('./modules/platform/cloud/wow-cloud-client.js?v=900');
  await f.request(current,{cache:'no-store'});
  await f.request('https://example.supabase.co/rest/v1/private',{headers:{has:()=>true}});
  await f.request('./sensitive',{headers:{has:key=>key==='authorization'}});
  assert.deepEqual(f.calls,[url('./modules/platform/cloud/wow-cloud-config.js?v=2'),url('./index.html'),url('./modules/platform/cloud/wow-cloud-client.js?v=900'),current,'https://example.supabase.co/rest/v1/private',url('./sensitive')]);
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has('https://example.supabase.co/rest/v1/private'),false);
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(url('./sensitive')),false);
});

test('an evicted main or chat shell does not retain a private or newer network response',async()=>{
  for(const entry of ['./','./chat/'])for(const control of ['private, no-store','public, max-age=0']){
    const f=fixture({networkResponse:()=>({...response('fresh navigation'),headers:{get:key=>key==='cache-control'?control:null}})});
    const result=await f.request(entry,{mode:'navigate'});
    assert.equal(result.tag,'fresh navigation');assert.deepEqual(f.calls,[url('./index.html')]);
    assert(!f.stores.get(f.context.qa.CACHE_NAME)?.has(url('./index.html')));
    assert(!f.stores.get(f.context.qa.CACHE_NAME)?.has(url(entry)));
  }
});

test('withdrawable share HTML and images stay network-only and cannot replay a poisoned cache offline',async()=>{
 let offline=false;
 const f=fixture({fail:value=>offline&&value.includes('/share/')} );await f.install();
 const targets=['https://example.test/share/aaaaaaaa-1111-4111-8111-111111111111/',
  'https://example.test/share/aaaaaaaa-1111-4111-8111-111111111111/image/0123456789abcdef.jpeg'];
 for(const target of targets){
  await f.request(target,{mode:'navigate'});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(target),false,'no publication enters the application cache');
  f.stores.get(f.context.qa.CACHE_NAME).set(target,response('withdrawn copy'));
 }
 offline=true;
 for(const target of targets){const result=await f.request(target,{mode:'navigate'});
  assert.equal(result.ok,false);assert.equal(result.type,'error','no cached snapshot and no app-shell fallback');}
 assert.equal((await f.request('./modules/gallery/core.js?v=1')).ok,true,'ordinary installed code remains available');
});

test('credential callbacks never enter CacheStorage request keys or navigation fallback',async()=>{
 let offline=false;const f=fixture({fail:()=>offline});await f.install();
 for(const key of ['token_hash','access_token','refresh_token','id_token','code','challenge','wf-customer']){
  const target=url('./?'+key+'=fixture-only-proof');
  await f.request(target,{mode:'navigate'});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(target),false,key);
  f.stores.get(f.context.qa.CACHE_NAME).set(target,response('old credential URL'));
  offline=true;assert.equal((await f.request(target,{mode:'navigate'})).type,'error');offline=false;
 }
});

test('a response declaring private or no-store is not manually cached',async()=>{
 for(const control of ['no-store','private, max-age=600','max-age=0, no-store']){
  const f=fixture({networkResponse:request=>({...response('private'),headers:{get:key=>key==='cache-control'?control:null}})});
  await f.install();const target=url('./dynamic-result');await f.request(target);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(target),false,control);
 }
});

test('bundled music uses the warm exact cache offline and serves bounded native byte ranges',async()=>{
 const f=fixture({fail:()=>true}),cache=await f.context.caches.open(f.context.qa.CACHE_NAME);
 assert.equal(musicBytes.length,128832);
 await cache.put(url(music),new Response(musicBytes,{headers:{'Content-Type':'audio/mpeg','Content-Encoding':'gzip','Transfer-Encoding':'chunked','Content-Length':'1'}}));
 const full=await f.request(music);assert.equal(full.status,200);assert.equal(full.headers.get('Content-Type'),'audio/mpeg');
 assert.equal(full.headers.get('Content-Length'),String(musicBytes.length));assert.equal(full.headers.get('Accept-Ranges'),'bytes');
 assert.equal(full.headers.get('Content-Encoding'),null);assert.equal(full.headers.get('Transfer-Encoding'),null);
 assert.deepEqual(Buffer.from(await full.arrayBuffer()),musicBytes);
 for(const [range,start,end] of [['bytes=0-1',0,1],['bytes=128830-',128830,128831],['bytes=-7',128825,128831],['bytes=128830-999999999999999999999',128830,128831],['bytes=-999999999999999999999',0,128831]]){
  const partial=await f.request(music,{headers:new Headers({Range:range})});
  assert.equal(partial.status,206,range);assert.equal(partial.headers.get('Content-Range'),`bytes ${start}-${end}/${musicBytes.length}`);
  assert.equal(partial.headers.get('Content-Length'),String(end-start+1));assert.equal(partial.headers.get('Accept-Ranges'),'bytes');
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()),musicBytes.subarray(start,end+1));
 }
 assert.equal(f.calls.length,0,'warm full/range requests never contact the network');
});

test('music byte range failures are explicit and unsupported or conditional ranges return the complete representation',async()=>{
 const f=fixture({fail:()=>true}),cache=await f.context.caches.open(f.context.qa.CACHE_NAME);
 await cache.put(url(music),new Response(musicBytes));
 for(const range of ['bytes=128832-','bytes=9-3','bytes=-0','bytes=999999999999999999999-']){
  const result=await f.request(music,{headers:new Headers({Range:range})});
  assert.equal(result.status,416,range);assert.equal(result.headers.get('Content-Range'),'bytes */128832');
  assert.equal(result.headers.get('Content-Length'),'0');assert.equal((await result.arrayBuffer()).byteLength,0);
 }
 for(const headers of [{Range:'items=0-1'},{Range:'bytes=0-1,5-6'},{Range:'bytes=bad'},{Range:'bytes=-'},{Range:'bytes=0-1','If-Range':'"different-entity"'}]){
  const result=await f.request(music,{headers:new Headers(headers)});
  assert.equal(result.status,200);assert.equal(result.headers.get('Content-Range'),null);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),musicBytes);
 }
 assert.equal(f.calls.length,0);
});

test('a cold range fetch downloads and caches one full music response, including concurrent requests',async()=>{
 const f=fixture();const [first,second]=await Promise.all([
  f.request(music,{headers:new Headers({Range:'bytes=0-1'})}),f.request(music,{headers:new Headers({Range:'bytes=-2'})})]);
 assert.equal(first.status,206);assert.deepEqual(Buffer.from(await first.arrayBuffer()),musicBytes.subarray(0,2));
 assert.equal(second.status,206);assert.deepEqual(Buffer.from(await second.arrayBuffer()),musicBytes.subarray(-2));
 assert.deepEqual(f.calls,[url(music)]);assert.equal(f.requests[0].request.headers.has('range'),false);
 assert.equal(f.requests[0].request.redirect,'error');
 const stored=await(await f.context.caches.open(f.context.qa.CACHE_NAME)).match(url(music));
 assert.equal(stored.status,200);assert.equal(stored.headers.has('Content-Range'),false);
 assert.deepEqual(Buffer.from(await stored.arrayBuffer()),musicBytes);
 assert.equal((await f.request(music)).status,200);assert.equal(f.calls.length,1);
});

test('offline music misses and unexpected partial network responses never create a false complete cache entry',async()=>{
 for(const options of [{fail:()=>true},{networkResponse:()=>new Response(musicBytes.subarray(0,2),{status:206,headers:{'Content-Range':'bytes 0-1/128832'}})},
  {networkResponse:()=>new Response('missing',{status:404})}]){
  const f=fixture(options),result=await f.request(music,{headers:new Headers({Range:'bytes=0-1'})});
  assert.equal(result.type,'error');assert.equal(f.stores.get(f.context.qa.CACHE_NAME)?.has(url(music))||false,false);
 }
 const f=fixture(),cache=await f.context.caches.open(f.context.qa.CACHE_NAME);
 await cache.put(url(music),new Response(musicBytes.subarray(0,2),{status:206,headers:{'Content-Range':'bytes 0-1/128832'}}));
 const recovered=await f.request(music);assert.equal(recovered.status,200);assert.deepEqual(Buffer.from(await recovered.arrayBuffer()),musicBytes);
 assert.equal((await cache.match(url(music))).status,200);assert.equal(f.calls.length,1);
});

test('music responses are stream-bounded before buffering and are never cached beyond 200 KiB',async()=>{
 const maximum=200*1024;
 for(const declared of [String(maximum+1),null]){
  let pulls=0,cancelled=false;
  const f=fixture({networkResponse:()=>new Response(new ReadableStream({
   pull(controller){pulls++;controller.enqueue(new Uint8Array(65536));},cancel(){cancelled=true;}
  },{highWaterMark:0}),{headers:declared?{'Content-Length':declared}:{}})});
  assert.equal((await f.request(music)).type,'error');assert.equal(cancelled,true);
  assert(pulls<=4,'stop reading once the next chunk crosses the limit');
  if(declared)assert.equal(pulls,0,'reject oversized advertised content before reading');
  assert.equal(f.stores.get(f.context.qa.CACHE_NAME)?.has(url(music))||false,false);
 }
});

test('music HTTP 200 hosting fallbacks and truncated downloads cannot become permanent offline hits',async()=>{
 for(const broken of [()=>new Response('<html>Hosting fallback</html>',{headers:{'Content-Type':'text/html'}}),
  ()=>new Response(musicBytes.subarray(0,854),{headers:{'Content-Type':'audio/mpeg'}})]){
  let available=false;
  const f=fixture({networkResponse:()=>available?new Response(musicBytes):broken()});
  assert.equal((await f.request(music)).type,'error');assert.equal(f.stores.get(f.context.qa.CACHE_NAME)?.has(url(music))||false,false);
  available=true;
  const recovered=await f.request(music,{headers:new Headers({Range:'bytes=0-1'})});assert.equal(recovered.status,206);
  assert.deepEqual(Buffer.from(await recovered.arrayBuffer()),musicBytes.subarray(0,2));assert.equal(f.calls.length,2);
  assert.equal((await f.request(music)).status,200);assert.equal(f.calls.length,2,'only validated recovered bytes stay cache-first');
 }
});

test('music validates its fixed digest for same-length HTTP bodies and existing poisoned cache entries',async()=>{
 const poisoned=Buffer.from(musicBytes);poisoned[512]^=255;
 const cold=fixture({networkResponse:()=>new Response(poisoned,{headers:{'Content-Type':'audio/mpeg'}})});
 assert.equal((await cold.request(music)).type,'error');assert.equal(cold.stores.get(cold.context.qa.CACHE_NAME)?.has(url(music))||false,false);
 for(const offline of [false,true]){
  const f=fixture({fail:()=>offline}),cache=await f.context.caches.open(f.context.qa.CACHE_NAME);
  await cache.put(url(music),new Response(poisoned,{headers:{'Content-Type':'audio/mpeg'}}));
  const result=await f.request(music);assert.equal(f.calls.length,1);
  if(offline){assert.equal(result.type,'error');assert.equal(f.stores.get(f.context.qa.CACHE_NAME).has(url(music)),false);}
  else{assert.equal(result.status,200);assert.deepEqual(Buffer.from(await result.arrayBuffer()),musicBytes);
   assert.deepEqual(Buffer.from(await(await cache.match(url(music))).arrayBuffer()),musicBytes);}
 }
});

test('music cache handling does not widen to authenticated, no-store, navigation, callback or different URLs',async()=>{
 const f=fixture(),cache=await f.context.caches.open(f.context.qa.CACHE_NAME);
 await cache.put(url(music),new Response(musicBytes));
 const cases=[[music,{headers:new Headers({Authorization:'Bearer fixture'})}],[music,{headers:new Headers({apikey:'fixture'})}],
  [music,{cache:'no-store'}],[music,{mode:'navigate'}],[music+'?token_hash=fixture',{}],[music+'?v=other',{}],
  ['https://other.test/app/assets/gallery/wow-ambient-v1.mp3',{}]];
 for(const [asset,options] of cases)await f.request(asset,options);
 assert.deepEqual(f.calls,cases.map(([asset])=>url(asset)));
 for(const control of ['private','no-store']){
  const isolated=fixture({networkResponse:()=>new Response(musicBytes,{headers:{'Cache-Control':control}})});
  assert.equal((await isolated.request(music)).status,200);assert.equal(isolated.stores.get(isolated.context.qa.CACHE_NAME)?.has(url(music))||false,false);
 }
});
test('offline navigation preserves the platform shell and does not replay enrollment or recovery URLs',async()=>{
 let offline=false;const f=fixture({fail:()=>offline});await f.install();offline=true;
 const bare=await f.request('./platform',{mode:'navigate'});
 assert.equal(bare.status,302);assert.equal(bare.headers.get('location'),url('./platform/'));
 const dashboard=await f.request('./platform/',{mode:'navigate'});
 assert.equal(dashboard.tag,'network:'+url('./platform/index.html'));
 for(const page of ['./platform/?setup=fixture','./platform/index.html?setup=fixture','./platform/recover.html?request=fixture']){
  f.stores.get(f.context.qa.CACHE_NAME).set(url(page),response('invalid old copy'));
  assert.equal((await f.request(page,{mode:'navigate'})).type,'error');
 }
});

test('a tab joining an installation can recover the latest checked-file count',async()=>{
 const f=fixture(),messages=[];
 const source={type:'window',postMessage:data=>messages.push(data)};
 const request=()=>f.message({data:{type:'wf-shell-progress-request'},source});
 request();assert.equal(messages.length,0);
 await f.install();request();
 assert.equal(messages.length,1);assert.equal(messages[0].checked,messages[0].total);
 assert.ok(messages[0].total>0);
});

test('a rate-limited public chat config reuses only its installed release and never bypasses denial or no-store',async()=>{
 const config='./modules/platform/cloud/wow-cloud-config.js?v=2';
 let status=429;
 const f=fixture({networkResponse:request=>url(request)===url(config)?new Response(null,{status}):null});
 await f.install();
 const current=f.stores.get(f.context.qa.CACHE_NAME);
 for(status of [429,503,504])assert.equal((await f.request(config)).tag,current.get(url(config)).tag);
 assert.equal((await f.request(config,{cache:'no-store'})).status,504);
 assert.equal((await f.request(config,{headers:new Headers({Authorization:'test'})})).status,504);
 for(status of [401,403,404])assert.equal((await f.request(config)).status,status);
 current.delete(url(config));status=429;
 assert.equal((await f.request(config)).status,429);
});

test('a failed shell-cache read falls back once to the network without writing or replaying credentials',async()=>{
  for(const entry of ['./','./chat/','/accounting/','/showroom/']){
    const f=fixture();
    f.context.caches.match=async()=>{throw Error('CacheStorage unavailable');};
    const result=await f.request(entry,{mode:'navigate'});
    assert.equal(result.tag,'network:'+url('./index.html'));
    assert.deepEqual(f.calls,[url('./index.html')]);
    assert.equal(f.requests[0].options.cache,'no-cache');
    assert.equal(f.stores.size,0);
    const unavailable=fixture({fail:()=>true});
    unavailable.context.caches.match=f.context.caches.match;
    assert.equal((await unavailable.request(entry,{mode:'navigate'})).type,'error');
    assert.equal(unavailable.calls.length,1);
  }
});
