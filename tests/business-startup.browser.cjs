'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr';
let data;
async function startup(){
  if(data)return data;
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const lazy=new Map();
  const pack=buildBusinessStartup(path.resolve(__dirname,'..'),false,lazy),base=4+pack.readUInt32BE();
  const index=JSON.parse(pack.subarray(4,base));
  // The offline copy must match the version requested by the lazy finance loader.
  const loader=fs.readFileSync(path.join(__dirname,'../modules/finance/entry.js'),'utf8');
  const matches=Array.from(loader.matchAll(/['"](workspace\.js\?v=\d+)['"]/g));
  assert.equal(matches.length,1,'finance loader has exactly one versioned workspace');
  const financeWorkspace='modules/finance/'+matches[0][1];
  assert(index['/cashboxes.mjs?v=843']);
  assert(!Object.keys(index).some(url=>/^\/(cad-(?:workspace|core|entry|photo-ui)|mark-designer-entry)\./.test(url)),'designer is reserved for the full Mark shell');
  const parcel=Object.keys(index).find(url=>url.startsWith('/__wow_business__/workspace-'));
  const [,offset,size]=index[parcel];
  assert(!pack.subarray(base+offset,base+offset+size).includes('cad-runtime-scripts'));
  for(const file of [financeWorkspace,'modules/finance/core.js?v=783',
    'assets/wow-reward-50.jpg','assets/wow-reward-100.jpg','assets/wow-reward-ivory.webp','assets/wow-furniture-logo.svg',
    'vendor/zxing-browser.min.js?v=26','vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs'])assert(index['/'+file],file);
  assert(lazy.size>500);
  assert(pack.length<8000000,'Keep deferred tools out of the Flutter startup buffer');
  const boots=Object.entries(index).filter(([url,entry])=>url.startsWith('/__wow_business__/boot-')&&entry[2]>=128*1024);
  assert(boots.length>0);
  for(const [url,[,key,length]] of boots){
    const bytes=lazy.get(key);
    assert.equal(bytes?.length,length,url);
    assert.equal(key,'wow-static/'+require('node:crypto').createHash('sha256').update(bytes).digest('hex')+'.js');
  }
  for(const url of ['/vendor/pdfjs/pdf.worker.min.mjs','/vendor/pdfjs/pdf.min.mjs',
    '/vendor/zxing-browser.min.js?v=26','/assets/wow-reward-100.jpg','/developer-portrait.jpg',
    '/accounting/icon-512.png','/showroom/icon-512.png','/'+financeWorkspace]){
    const file=url.split('?')[0],body=fs.readFileSync(path.join(__dirname,'..',file));
    const key='wow-static/'+require('node:crypto').createHash('sha256').update(body).digest('hex')+path.extname(file);
    assert.equal(index[url][1],key,url);
    assert(lazy.get(key)?.equals(body),url);
    if(file.endsWith('/icon-512.png'))assert.deepEqual(index[file+'?v=626'],index[file]);
  }
  for(const url of ['/assets/mark-face.svg','/app-icon-192.png?v=224','/assets/mark-section/chat.webp',
    '/product-labels.css?v=733','/modules/chat/emoji-data-18.json','/assets/gallery/wow-ambient-v1.mp3',
    '/vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf','/vendor/mediapipe-call-1/vision_bundle.mjs']){
    assert.match(index[url][1],/^wow-static\/[0-9a-f]{64}\./);
  }
  for(const url of ['/product-labels.css?v=734','/app-icon-192.png?v=224&token=private','/api','/platform/index.html'])assert(!index[url]);
  assert(!index['/sw.js']&&!index['/business-updates/accounting.json']);
  return data=key=>{
    if(!Object.hasOwn(index,key))return null;
    const [contentType,offset,length]=index[key];
    if(typeof offset==='string'){
      const body=lazy.get(offset);assert.equal(body?.length,length,key);return {contentType,body};
    }
    return {contentType,body:pack.subarray(base+offset,base+offset+length)};
  };
}
test('only the Accounting APK omits Management owner-bar selectors',async()=>{
  const root=path.resolve(__dirname,'..');
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const selector='.wf-owner-bar:has(strong[aria-expanded=true])';
  const original=fs.readFileSync(path.join(root,'management/dashboard.css'),'utf8');
  const generic=await startup();
  const regular=indexedWorkspace(generic);
  assert.equal(regular.includes(selector),original.includes(selector));
  const bytes=buildBusinessStartup(root,false,new Map(),false,true);
  const base=4+bytes.readUInt32BE();
  const index=JSON.parse(bytes.subarray(4,base));
  const key=Object.keys(index).find(url=>url.startsWith('/__wow_business__/workspace-'));
  const [,offset,length]=index[key];
  const accounting=bytes.subarray(base+offset,base+offset+length).toString();
  assert.ok(!accounting.includes(selector));
  assert.ok(accounting.includes('#wfSubscriptionDialog'));
  assert.ok(accounting.includes('data-wf-group-open'));
  function indexedWorkspace(read){
    const release=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/data-release="(\d+)"/)[1];
    return read('/__wow_business__/workspace-'+release+'.js').body.toString();
  }
});
for(const [app,engine] of [['accounting',chromium],['showroom',webkit]]){
  test(app+' accepts input and retry before workspace scripts finish, then keeps the original form',async t=>{
    const get=await startup();
    const b=await engine.launch();t.after(()=>b.close());
    const p=await b.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:393,height:852}});
    p.setDefaultTimeout(20000);
    const errors=[],attempts=[];
    p.on('pageerror',err=>errors.push(err.message));
    const workspaceId='60000000-0000-4000-8000-000000000068';
    const config=fs.readFileSync(path.join(__dirname,'../modules/platform/cloud/wow-cloud-config.js'),'utf8');
    const fixture='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})+';';
    const gate=get('/index.html').body.toString();
    assert.match(gate,/face\.replaceChildren\(image\)/);
    assert.match(gate,/html\[data-mark-app\] \.wf-startup-face\{inline-size/);
    assert.doesNotMatch(gate,/#wfStartupCover\{background:#212930/);
    assert.ok(gate.includes(config),'the real cloud configuration is preserved');
    assert.ok(Buffer.byteLength(gate)<750000,'sign-in document stays within the startup byte budget');
    assert(!gate.includes('wfBusinessArtwork'),'no duplicate inline brand payloads');
    const expectedIcon='/'+app+'/icon-192.png'+(app==='accounting'?
      new URL(JSON.parse(fs.readFileSync(path.join(__dirname,'../accounting/manifest.webmanifest'),'utf8')).icons.find(i=>i.sizes==='192x192').src,origin).search:'');
    assert.equal(get(expectedIcon).contentType,'image/png');
    assert.doesNotMatch(gate,/<link rel="stylesheet"/,'no render-blocking section styles on the sign-in path');
    // Pause the private database after sign-in. Opening it can take several
    // frames on a phone, while the dashboard is still deliberately hidden.
    await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
      const open=window.initDB;
      const gate=new Promise(resolve=>{window.resumeWorkspace=resolve;});
      window.initDB=async function(...args){
        if(document.documentElement.dataset.wfAccountState==='ready')await gate;
        return open.apply(this,args);
      };
    },{once:true,capture:true}));
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    t.after(release);
    await p.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==origin)return r.abort();
      if(u.pathname==='/fixture'){
        const {action,username}=req.postDataJSON();
        if(action==='sync.pull')return r.fulfill({json:{ok:true,changes:[],cursor:0,hasMore:false}});
        if(action==='auth.signIn'){
          attempts.push(username);
          if(username!=='fixture_ok')return r.fulfill({status:401,json:{ok:false,code:'INVALID_CREDENTIALS'}});
          const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'Fixture',username,status:'active',sessionVersion:1,permissions:['reports.view','invoices.view','products.view','finance.view']};
          return r.fulfill({json:{ok:true,workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
            session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
        }
        return r.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
      }
      if(u.pathname==='/'+app+'/')return r.fulfill({contentType:'text/html',body:gate.replace(config,()=>fixture)});
      if(u.pathname.startsWith('/__wow_business__/workspace-'))await pending;
      const saved=get(u.pathname+u.search);
      return saved?r.fulfill(saved):r.abort();
    });
    await p.goto(origin+'/'+app+'/',{waitUntil:'commit'});
    const user=p.locator('#wfAccountLoginUsername'),pass=p.locator('#wfAccountLoginPassword');
    const submit=p.locator('#wfAccountLoginForm [type=submit]');
    const logo=p.locator('#wfAccountLock .wow-mascot img').first();
    await logo.waitFor({state:'attached'});
    const drawn=await logo.evaluate(async img=>{await img.decode();return [img.src,img.naturalWidth,img.naturalHeight]});
    assert.deepEqual(drawn,[origin+expectedIcon,192,192]);
    assert.deepEqual(await p.locator('link[rel=preload][as=image][href*="icon-192.png"]').evaluateAll(els=>els.map(e=>e.href)),[origin+expectedIcon]);
    await p.locator('#wowEntryOptions').tap();
    await p.locator('#wfSubscriptionTab').tap();
    await p.locator('#wfSubscriptionEntry [name=companyName]').waitFor();
    assert.equal(await p.evaluate(()=>document.readyState),'loading');
    await p.keyboard.press('Escape');
    await user.fill('fixture_wrong');await pass.fill('fixture-only');
    assert.equal(await p.evaluate(()=>document.readyState),'loading');
    await submit.tap();
    await p.locator('.wf-login-face[data-rejected]').waitFor();
    assert.equal(await user.inputValue(),'');assert.equal(await pass.inputValue(),'');
    await user.fill('fixture_ok');
    const original=await user.elementHandle();
    if(app==='accounting'){
      await pass.fill('fixture-only');await submit.tap();
      await p.waitForFunction(()=>window.WFAccountAccess.service.getSnapshot().authenticated===true);
      assert.equal(await submit.isDisabled(),true);
      assert.equal(await p.locator('html').getAttribute('data-wf-account-state'),'locked');
    }
    release();
    await p.waitForLoadState('domcontentloaded');
    assert.equal(await original.evaluate(n=>n===document.querySelector('#wfAccountLoginUsername')),true);
    assert.equal(await user.inputValue(),'fixture_ok');
    assert.equal(await p.locator('#wfAccountLock').count(),1);
    if(app!=='accounting'){await pass.fill('fixture-only');await submit.tap();}
    await p.locator('html[data-wf-account-state=ready].wf-booting').waitFor({state:'attached'});
    assert.equal(await p.locator('#wfAccountLock').isVisible(),false);
    assert.equal(await p.locator('#wfStartupCover').isVisible(),true,'cover the transition to the dashboard');
    assert.equal(await p.locator('#wfStartupRetry').isVisible(),false);
    await p.evaluate(()=>window.resumeWorkspace());
    await p.locator('html[data-wf-account-state=ready]:not(.wf-booting) .page.active').first().waitFor();
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    assert.deepEqual(attempts,['fixture_wrong','fixture_ok']);
    assert.deepEqual(errors,[]);
  });
  test(app+' can open the signed public UI without any network and keeps the company locked',async t=>{
    const get=await startup();
    const b=await engine.launch();t.after(()=>b.close());
    const errors=[],missing=[];
    const p=await b.newPage({userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 MarkBusiness/1.1 AndroidBusiness/1',isMobile:true,hasTouch:true,viewport:{width:380,height:800}});
    await p.addInitScript(()=>{
      window.swCalls={register:0,retired:0};
      Object.defineProperty(navigator,'serviceWorker',{value:{controller:null,addEventListener(){},
        register:async()=>{swCalls.register++;throw Error('unnecessary worker')},
        getRegistration:async()=>({scope:location.origin+'/',active:{scriptURL:location.origin+'/sw.js'},unregister:async()=>{swCalls.retired++;return true}})
      }});
    });
    p.setDefaultTimeout(15000);
    p.on('pageerror',err=>errors.push(err.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      const saved=u.origin===origin&&r.request().method()==='GET'&&get(u.pathname==='/'+app+'/'?'/index.html':u.pathname+u.search);
      if(saved)return r.fulfill(saved);
      if(u.origin===origin&&/\.(?:js|mjs|css|wasm|json|svg|png|jpg|webp|woff2|mp3|webmanifest)$/.test(u.pathname))missing.push(u.pathname+u.search);
      return r.abort('internetdisconnected');
    });
    await p.goto(origin+'/'+app+'/',{waitUntil:'commit'});
    const field=p.locator('#wfAccountLoginForm input[autocomplete=username]');
    await field.fill('offline-fixture');
    assert.equal(await field.inputValue(),'offline-fixture');
    await p.context().setOffline(true);
    const password=p.locator('#wfAccountLoginPassword');
    await password.fill('not-a-real-account');
    await p.locator('#wfAccountLoginForm [type=submit]').tap();
    await p.waitForFunction(()=>document.querySelector('#wfAccountLoginStatus').textContent.trim()&&
      !document.querySelector('#wfAccountLoginForm').hasAttribute('aria-busy'));
    assert.equal(await field.inputValue(),'offline-fixture');
    assert.equal(await password.inputValue(),'');
    assert.equal(await p.locator('.wf-login-face[data-rejected]').count(),0);
    await p.context().setOffline(false);
    await p.locator('#wfAccountLock .wow-entry-options').tap();
    await p.locator('#wfEntrySheet-companyQr').waitFor();
    assert.deepEqual(await p.evaluate(async()=>{
      await window.WFFinanceEntry.loadCore();
      await import('/cashboxes.mjs?v=843');
      return [window.WFBusinessApp,window.WFCloudClient.isRemoteMode(),document.documentElement.dataset.wfAccountState,!!window.WFFinanceCore];
    }),[app,true,'locked',true]);
    await p.waitForFunction(()=>swCalls.retired===1);
    await p.evaluate(async()=>{window.dispatchEvent(new Event('online'));await window.WFAppUpdates.check()});
    assert.deepEqual(await p.evaluate(()=>swCalls),{register:0,retired:1});
    assert.deepEqual(missing,[]);
    assert.deepEqual(errors,[]);
  });
}

// Exercise the web entry directly. Unlike the APK's inlined lock, its
// deferred account script can stall during the reload following an update.
for(const engine of [chromium,webkit]){
  test('accounting update reload offers retry at 6500 ms and recovers when the held script arrives '+engine.name(),async t=>{
    const root=path.resolve(__dirname,'..'),workspaceId='60000000-0000-4000-8000-000000000068';
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,
      viewport:{width:360,height:740},locale:'en',reducedMotion:'reduce'});
    const errors=[];
    let phase='initial entry';
    page.on('pageerror',err=>errors.push({phase,name:err.name,message:err.message}));
    // Playwright's virtual clock masks the navigation timing entry used by
    // the reload guard. Observe the requested delay and let the real timer fire.
    await page.addInitScript(()=>{
      const schedule=window.setTimeout;
      window.setTimeout=function(callback,delay,...args){
        if(document.currentScript?.id==='wf-startup-cover')window.coverDelay=delay;
        return schedule.call(window,callback,delay,...args);
      };
    });
    let hold=false,release;
    const pending=new Promise(resolve=>{release=resolve;});
    t.after(release);
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/modules/platform/cloud/wow-cloud-config.js'){
        const config={enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'};
        return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify(config)+';'});
      }
      if(url.pathname==='/fixture'){
        const action=request.postDataJSON().action;
        if(action==='auth.signIn'){
          const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'Fixture',username:'fixture_ok',
            status:'active',sessionVersion:1,permissions:['reports.view','invoices.view','products.view','finance.view']};
          return route.fulfill({json:{ok:true,workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
            session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
        }
        return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false,changes:[],cursor:0,hasMore:false}});
      }
      if(hold&&url.pathname==='/accounts-access.js')await pending;
      const file=path.resolve(root,'.'+(url.pathname==='/accounting/'?'/index.html':url.pathname));
      if(request.method()!=='GET'||!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort();
      return route.fulfill({path:file});
    });
    const user=page.locator('#wfAccountLoginUsername'),cover=page.locator('#wfStartupCover');
    const title=cover.locator('#wfStartupTitle'),retry=cover.locator('#wfStartupRetry');
    // Business entry mounts before the full shell has settled. A visible
    // username alone is not a completed lock layout. Wait for its scheduled
    // controls to paint before replacing this document or signing in.
    async function lockedEntry(){
      await user.waitFor();
      await cover.waitFor({state:'hidden'});
      await page.waitForLoadState('load');
      await page.evaluate(async()=>{
        await window.WFAccountAccess.ready;
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      });
      assert.equal(await page.locator('html').getAttribute('data-wf-account-state'),'locked');
    }
    await page.goto(origin+'/accounting/');
    await lockedEntry();
    await page.evaluate(()=>{
      localStorage.setItem('wf_lang','en');
      sessionStorage.setItem('wf_app_update_reload_v1',JSON.stringify({key:'from-release:720',at:Date.now()}));
    });
    phase='reload';
    hold=true;
    const blocked=page.waitForRequest(req=>new URL(req.url()).pathname==='/accounts-access.js');
    await page.reload({waitUntil:'commit'});
    await blocked;
    await title.filter({hasText:'Applying the update'}).waitFor({timeout:5000});
    assert.equal(await page.evaluate(()=>window.coverDelay),6500);
    assert.equal(await page.locator('html').getAttribute('data-wf-startup'),'update');
    assert.equal(await retry.isVisible(),false);
    await retry.waitFor({timeout:9000});
    assert.equal(await page.locator('html').getAttribute('data-wf-startup'),'failed');
    assert.equal(await title.textContent(),'WOW Accounting could not open');
    assert.equal(await retry.isVisible(),true);
    assert.equal(await retry.textContent(),'Try again');
    assert.equal(await retry.isEnabled(),true);
    assert.equal(await page.locator('#page-dashboard.active').isVisible(),false);
    phase='deferred entry';
    release();
    await lockedEntry();
    phase='sign in';
    await user.fill('fixture_ok');
    await page.locator('#wfAccountLoginPassword').fill('fixture-only');
    await page.locator('#wfAccountLoginForm [type=submit]').tap();
    await page.locator('html[data-wf-account-state=ready]:not(.wf-booting) #page-dashboard.active').waitFor();
    assert.equal(await cover.isVisible(),false);
    assert.deepEqual(errors,[]);
  });
}

// The fake company signs a real device grant in memory. No production
// account, key, API or network is used during an offline cold start.
for(const [app,engine,limited] of [['accounting',chromium],['showroom',webkit],['mark',chromium],['mark',webkit],
  ['showroom',chromium,true],['accounting',webkit,true]]){
  test(app+' '+engine.name()+(limited?' with only one permitted app':'')+' reopens a signed employee workspace offline and keeps routes usable',async t=>{
    const {webcrypto,createHash,randomUUID}=require('node:crypto');
    const {createOfflineGrantActions}=await import('../supabase/functions/wow-cloud/modules/offline-grant.mjs');
    const {permissionKeys}=require('../accounts-policy.js');
    const keys=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const signingKey=await webcrypto.subtle.exportKey('jwk',keys.privateKey);
    const {crv,kty,x,y}=signingKey;
    const offlineGrantPin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
    const endpoint=origin+'/fixture',workspaceId=randomUUID(),sessionId=randomUUID();
    const actor={id:randomUUID(),role:'custom',name:'Fixture',username:'fixture_ok',status:'active',sessionVersion:1,
      permissions:['customers.view','products.view','invoices.view','finance.view','reports.view','communications.view']};
    const main=app==='mark',basePath=main?'/':'/'+app+'/';
    if(main)actor.permissions.push('gallery.view','myorders.view','files.view','payroll.view');
    const snapshot={workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[],revision:1}};
    if(limited){
      snapshot.identity.allowedApps=[app];
      snapshot.identity.restrictedApps=['mark','chat',app==='accounting'?'showroom':'accounting'];
    }
    const issue=createOfflineGrantActions({rpc:async()=>snapshot,offlineSessionTimes:async()=>({started_at:new Date(),last_active_at:new Date()}),
      origins:[origin],endpoint,permissionKeys,signingKey,now:Date.now})['offline.memberGrant'];
    const config=fs.readFileSync(path.join(__dirname,'../modules/platform/cloud/wow-cloud-config.js'),'utf8');
    const fixture='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint,workspaceId,offlineGrantPin,publishableKey:'test'})+';';
    const get=main?null:await startup(),root=path.resolve(__dirname,'..');
    const gate=main?fs.readFileSync(path.join(root,'index.html'),'utf8'):get('/index.html').body.toString().replace(config,()=>fixture);
    const b=await engine.launch();t.after(()=>b.close());
    const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:800},serviceWorkers:'block'});
    let online=true,grants=0,primed;
    const readyCopies=new Promise(resolve=>{primed=resolve;});
    const reads=[],draft={id:randomUUID(),source:{kind:'company',id:'test'},recipient:{company:'Fixture'},
      subject:'Saved example',body:'Saved text',status:'draft',channel:'email',createdAt:new Date().toISOString()};
    const errors=[];
    ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    await ctx.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==origin)return r.abort();
      if(u.href===endpoint){
        if(!online)return r.abort('internetdisconnected');
        const body=req.postDataJSON(),action=body.action;
        let payload={};
        if(action==='communications.list')payload={items:[draft],more:false};
        if(action==='communications.templates'||action==='communications.contacts'||action==='finance.list')payload={items:[],more:false};
        if(action==='communications.status')primed();
        reads.push([action,body.kind||body.tab||'',body.manage]);
        if(main&&action==='finance.list'&&body.tab==='boxes')payload={items:[{id:'cash',name:'Demo till',currency:'USD',balance:'20'}],more:false};
        if(main&&action==='gallery.snapshot')payload={items:[{productId:7,name:'Demo console',collection:'console',priceMinor:1200,currency:'USD',published:true,stock:5,dims:[]}],hasMore:false};
        if(main&&action==='gallery.personal')payload={items:[],hasMore:false};
        if(main&&action==='payroll.list')payload={items:[],more:false};
        if(main&&action==='files.list')payload={files:[{id:'sample',name:'Demo invoice.pdf',kind:'pdf',bytes:12}],count:1,quota:100,used:12,folders:[]};
        if(action==='offline.memberGrant'){
          payload=await issue({actor:{userId:actor.id,sessionId},body,request:new Request(endpoint,{headers:{origin}})});
          grants++;
        }else if(action==='sync.pull')payload={changes:[],cursor:0,hasMore:false};
        else if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))
          payload={...snapshot,session:{access_token:'qa-access',refresh_token:'qa-refresh',expires_at:Math.floor(Date.now()/1000)+3600}};
        return r.fulfill({json:{ok:true,...payload}});
      }
      if(u.pathname===basePath)return r.fulfill({contentType:'text/html',body:gate});
      if(main){
        if(u.pathname==='/modules/platform/cloud/wow-cloud-config.js')return r.fulfill({contentType:'text/javascript',body:fixture});
        const file=path.resolve(root,'.'+u.pathname);
        if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return r.abort();
        return r.fulfill({path:file});
      }
      const saved=get(u.pathname+u.search);
      return saved?r.fulfill(saved):r.abort('internetdisconnected');
    });
    const first=await ctx.newPage();
    await first.goto(origin+basePath+(main?'?wf-cloud=employee&workspace='+workspaceId:''));
    await first.locator('#wfAccountLoginUsername').fill(actor.username);
    await first.locator('#wfAccountLoginPassword').fill('fixture-only');
    await first.locator('#wfAccountLoginForm [type=submit]').tap();
    const ready='html[data-wf-account-state=ready]:not(.wf-booting) #page-dashboard.active';
    await first.locator(ready).waitFor({timeout:15000});
    assert.equal(grants,1);
    // Never enter the correspondence workspace online. The launch must have
    // prepared the permitted archive in the background before this cold start.
    let timeout;
    try {
      await Promise.race([readyCopies,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Background reads not completed')),15000);})]);
    } finally { clearTimeout(timeout); }
    assert(reads.some(([name])=>name==='communications.list'));
    assert(reads.some(([name,kind])=>name==='communications.contacts'&&kind==='company'));
    assert(!reads.some(([name,kind])=>name==='communications.contacts'&&kind==='order'));
    assert(!reads.some(([name])=>name==='communications.send'));
    if(main){
      assert.equal(await first.evaluate(()=>window.WFBusinessApp||window.WFMarkChatApp||'mark'),'mark');
      for(const action of ['gallery.snapshot','gallery.personal','files.list','finance.list','payroll.list'])
        assert(reads.some(([name])=>name===action),action);
      assert(!reads.some(([name,,manage])=>['gallery.orders','metals.list'].includes(name)||name==='gallery.snapshot'&&manage));
    }
    await first.close();
    online=false;
    await ctx.setOffline(true);
    const cold=await ctx.newPage();
    await cold.goto(origin+basePath);
    await cold.locator(ready).waitFor({timeout:15000});
    assert.deepEqual(await cold.evaluate(()=>[navigator.onLine,WFAccountAccess.service.getSnapshot().offlineVerified]),[false,true]);
    if(limited){
      assert.deepEqual(await cold.evaluate(()=>WFCloud.getSnapshot().allowedApps),[app]);
      assert.equal(await cold.evaluate(()=>WFAccountAccess.can('finance.view')),app==='accounting');
      assert.equal(await cold.evaluate(()=>WFCloud.appAllowed('chat')),false);
      assert.equal(await cold.evaluate(()=>WFCloud.appAllowed('mark')),false);
    }
    await cold.evaluate(()=>{for(const id of ['communications','companies','dashboard','communications'])showPage(id);});
    await cold.locator('#page-communications.active .wf-mail-card h3').filter({hasText:'Saved example'}).waitFor({timeout:7000});
    assert.equal(await cold.locator('#page-communications .wf-mail-card').count(),1);
    if(main){
      for(const [id,text] of [['finance','Demo till'],['files','Demo invoice.pdf'],['gallery','Demo console']]){
        await cold.evaluate(id=>showPage(id),id);
        await cold.locator('#page-'+id+'.active').getByText(text,{exact:true}).first().waitFor({timeout:6000});
      }
    }
    for(const id of ['companies','products','invoices','notifications','dashboard']){
      await cold.evaluate(id=>showPage(id),id);
      await cold.locator('#page-'+id+'.active').waitFor({timeout:5000});
      assert.equal(new URL(cold.url()).pathname,basePath,'Keep navigation and export scope for '+id);
      if(app&&id==='companies')assert.equal(await cold.evaluate(()=>{
        const start=history.length;
        for(let i=0;i<5;i++)showPage('companies');
        return history.length-start;
      }),0,'Repeated navigation to the same section should not add back steps');
    }
    assert.equal(grants,1);
    assert.deepEqual(errors,[]);
  });
}
