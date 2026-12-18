'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

const origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='60000000-0000-4000-8000-000000000068';
const owner={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'owner',name:'Fixture',username:'fixture',
  status:'active',sessionVersion:1,permissions:[]};
let browser,asset,gate;

before(async()=>{
  // Use the same parser-inserted workspace and early identity scripts as the Android package.
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const root=path.resolve(__dirname,'..'),lazy=new Map();
  const pack=buildBusinessStartup(root,false,lazy),base=4+pack.readUInt32BE();
  const index=JSON.parse(pack.subarray(4,base));
  asset=key=>{
    if(!Object.hasOwn(index,key))return null;
    const [contentType,offset,size]=index[key];
    return {contentType,body:typeof offset==='string'?lazy.get(offset):pack.subarray(base+offset,base+offset+size)};
  };
  const config=fs.readFileSync(path.join(root,'modules/platform/cloud/wow-cloud-config.js'),'utf8');
  const fixture={enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',publishableKey:'fixture',workspaceId};
  gate=asset('/index.html').body.toString().replace(config,()=>`window.WOW_CLOUD_CONFIG=${JSON.stringify(fixture)};`);
  assert.ok(gate.includes(fixture.endpoint));
  browser=await chromium.launch();
});
after(()=>browser?.close());

async function open(t,app,scenario){
  const p=await browser.newPage({serviceWorkers:'block',locale:'ar',isMobile:true,hasTouch:true,
    viewport:{width:360,height:740},userAgent:'Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 MarkBusiness/1.1 AndroidBusiness/1'});
  t.after(()=>p.close());
  p.setDefaultTimeout(20000);
  const errors=[],events=[],pulls=[];
  let pairs=0,mediaReads=0;
  p.on('pageerror',e=>errors.push(e.message));
  await p.exposeFunction('observeOpening',event=>events.push(event));
  await p.addInitScript(({workspaceId,userId})=>{
    window.flutter_inappwebview={callHandler:async()=>true};
    window.WowOwnerLogin={postMessage(message){
      if(message==='discover')queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({workspaceId,userId,tokenHash:'a'.repeat(64)})}));
    }};
    // Observe across reloads too, so a later success cannot hide a failed screen or a data flash.
    new MutationObserver(records=>{
      const root=document.documentElement;
      if(!root||!records.some(r=>r.target===root))return;
      if(root.dataset.wfStartup==='failed'||records.some(r=>r.target===root&&r.attributeName==='data-wf-startup'&&r.oldValue==='failed'))
        window.observeOpening('failed');
      if(root.dataset.wfAccountState==='ready'&&!root.classList.contains('wf-booting')&&document.querySelector('.page.active'))
        window.observeOpening('opened');
    }).observe(document,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['data-wf-startup','data-wf-account-state','class']});
  },{workspaceId,userId:owner.id});
  await p.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==origin)return route.abort();
    if(request.method()==='GET'){
      if(url.pathname==='/picture')return ++mediaReads===1?route.fulfill({status:404,body:''}):route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')});
      if(url.pathname==='/'+app+'/')return route.fulfill({contentType:'text/html',body:gate});
      const file=asset(url.pathname+url.search);
      return file?route.fulfill(file):route.abort();
    }
    if(request.method()!=='POST'||url.pathname!=='/fixture')return route.abort();
    const {action,cursor}=request.postDataJSON(),ok=data=>route.fulfill({json:{ok:true,...data}});
    if(action==='auth.devicePair'||action==='session.snapshot'||action==='auth.refresh'){
      if(action==='auth.devicePair')pairs++;
      return ok({workspaceId,identity:{revision:4,currentAccount:owner,accounts:[owner],audit:[],
        allowedApps:['management','showroom','accounting','chat']},
        session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}});
    }
    if(action==='media.download')return ok({url:origin+'/picture'});
    if(action!=='sync.pull')return ok({registrationEnabled:false,recoveryEnabled:false});
    pulls.push(cursor);
    if(pulls.length===1){
      if(scenario==='once')return route.abort('internetdisconnected');
      if(scenario==='hidden')await p.evaluate(()=>{
        Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
        document.dispatchEvent(new Event('visibilitychange'));
        setTimeout(()=>{delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));},500);
      });
      // Cross the original 12 s opening deadline, keeping the request inside its own timeout.
      if(scenario==='slow')await new Promise(resolve=>setTimeout(resolve,12500));
    }
    if(scenario==='denied'&&cursor>0)
      return route.fulfill({status:403,json:{ok:false,error:{code:'APP_ACCESS_DENIED'}}});
    const changes=[{store:'settings',id:'main',revision:1,deleted:false,value:{id:'main',companyName:'Private fixture company'}}];
    if(scenario==='media')changes.push({store:'media',id:'logo',revision:1,deleted:false,value:{id:'logo',storagePath:'company/logo.png'}});
    return ok({changes:cursor===0?changes:[],cursor:1,hasMore:scenario==='denied'});
  });
  await p.goto(origin+'/'+app+'/',{waitUntil:'domcontentloaded'});
  if(scenario==='media'){
    const button=p.locator('html[data-wf-startup=waiting] #wfStartupRetry:enabled');
    await button.waitFor();
    assert.equal(await p.evaluate(()=>window.WFCloudSyncEngine.canWriteLocally()),false);
    await p.waitForTimeout(2400);
    assert.equal(mediaReads,1,'no perpetual retry of a missing image');
    await button.evaluate(el=>{el.click();el.click();el.click();});
  }
  if(scenario==='denied'){
    await p.waitForFunction(()=>document.querySelector('html[data-wf-account-state=locked] #wfAccountLoginUsername')||
      window.WFCloudSyncEngine?.getSnapshot().lastError==='APP_ACCESS_DENIED');
    assert.deepEqual(pulls,[0,1],'the second page revoked access after a partial pull');
    assert.equal(events.includes('opened'),false,'no partial company data may be displayed');
    assert.equal(await p.evaluate(()=>!!window.WFCloudSyncEngine?.canWriteLocally()),false);
    assert.doesNotMatch(await p.locator('body').innerText(),/Private fixture company/);
  }else{
    await p.locator('html[data-wf-account-state=ready]:not(.wf-booting) .page.active').first().waitFor();
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    assert.ok(pulls.length>0);
    if(['once','hidden','media'].includes(scenario))assert.deepEqual(pulls.slice(0,2),[0,0],'retry from the uncommitted cursor');
    assert.equal(await p.evaluate(()=>window.WFCloudSyncEngine.canWriteLocally()),true);
    assert.equal(await p.evaluate(()=>S.settings.companyName),'Private fixture company');
    assert.equal(events.includes('failed'),false,'recover without flashing the failure overlay');
  }
  assert.equal(pairs,1,'never replay the owner proof');
  assert.deepEqual(errors,[]);
}

test('showroom opens after native owner pairing and an authorized first pull',t=>open(t,'showroom','ok'));
for(const app of ['showroom','accounting']){
  test(app+' resumes after the first sync request fails once',t=>open(t,app,'once'));
  test(app+' resumes a first pull interrupted by backgrounding',t=>open(t,app,'hidden'));
  test(app+' keeps partial data locked when access is revoked',t=>open(t,app,'denied'));
}
test('showroom keeps a slow first pull on the opening screen',t=>open(t,'showroom','slow'));


test('showroom retries a missing image manually without replacing the session',t=>open(t,'showroom','media'));
