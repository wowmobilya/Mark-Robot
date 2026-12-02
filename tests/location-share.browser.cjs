'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://location.test';
const workspace='60000000-0000-4000-8000-000000000068',user='60000000-0000-4000-8000-000000000069';
async function fixture(t,{language='en',role='customer',authenticated=true}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:700},hasTouch:true});
  const provider=[];await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://api.bigdatacloud.net'){
      provider.push(url.href);return route.fulfill({json:{lookupSource:'coordinates',latitude:Number(url.searchParams.get('latitude')),longitude:Number(url.searchParams.get('longitude')),countryName:'Türkiye',principalSubdivision:'Bursa',city:'İnegöl',locality:'Kemalpaşa',postcode:'16400'}});
    }
    if(url.origin!==origin)throw Error('Unexpected external request');
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="'+language+'" data-wf-account-state="ready"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/install-guide.css"><link rel="stylesheet" href="/app-permissions.css"><link rel="stylesheet" href="/location-share.css"></head><body><aside id="sidebar"></aside><main id="page-settings"><div class="tabs"></div></main><button id="personal" onclick="WFLocationShare.openDeviceSettings(this)">Device settings</button><button id="open" data-wf-location-share></button><script src="/device-dialog.js"></script><script src="/app-permissions.js"></script><script src="/location-share.js"></script></body></html>'});
    if(['device-dialog.js','location-share.js','install-guide.css','location-share.css','app-permissions.js','app-permissions.css'].includes(url.pathname.slice(1)))return route.fulfill({path:path.join(root,url.pathname.slice(1))});
    return route.abort();
  });
  await page.addInitScript(({workspace,user,role,authenticated})=>{
    window.calls=[];window.geoCalls=[];window.locationState={generation:0,location:null};window.rejectShare=false;window.serverNow=Date.now.bind(Date);
    window.identity={authenticated,workspaceId:workspace,userId:user,authGeneration:1,sessionVersion:1,role,currentAccount:{id:user,status:'active',role,sessionVersion:1}};
    window.WFCloud={getSnapshot:()=>identity,async request(action,data,options){
      options?.assertAuthorized?.();calls.push({action,data:JSON.parse(JSON.stringify(data||{}))});
      if(action==='location.share'){
        if(data.generation!==locationState.generation)throw Object.assign(Error(),{code:'CONFLICT'});
        if(Date.parse(data.sampledAt)>serverNow()||Date.parse(data.sampledAt)<serverNow()-300000)throw Object.assign(Error(),{code:'INVALID_SAMPLE_TIME'});const now=new Date(serverNow()).toISOString();locationState.location={...data,sharedAt:now,expiresAt:new Date(serverNow()+86400000).toISOString()};
        if(rejectShare)throw Object.assign(Error(),{code:'NETWORK'});
      }
      if(action==='location.revoke'){locationState.generation++;locationState.location=null;}
      options?.assertAuthorized?.();return JSON.parse(JSON.stringify({...locationState,serverCheckedAt:new Date(serverNow()).toISOString()}));
    }};
    window.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:identity.authenticated?identity.currentAccount:null})},isRemote:()=>true,can:key=>key==='settings.view'&&identity.currentAccount?.role==='owner'};
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(success,failure,options){geoCalls.push({success,failure,options});}}});
    window.resolveLocation=()=>geoCalls.at(-1).success({timestamp:Date.now(),coords:{latitude:40.08,longitude:29.51,accuracy:12}});
    window.logout=()=>{identity.authenticated=false;identity.authGeneration++;document.documentElement.dataset.wfAccountState='locked';dispatchEvent(new Event('wf-cloud-session-change'));};
  },{workspace,user,role,authenticated});
  await page.goto(origin);return {page,provider};
}
const button=(page,key)=>page.locator('#wfLocationShare [data-location-action="'+key+'"]');
async function open(page){await page.locator('#open').click();await page.waitForFunction(()=>document.querySelector('[data-location-action="capture"]')&&!document.querySelector('[data-location-action="capture"]').disabled);}
async function acquire(page){await button(page,'capture').click();await page.evaluate(()=>resolveLocation());await page.locator('.wf-location-preview .wf-location-card').waitFor();}

test('location requires separate capture, optional locality lookup, review and confirmed send; deletion uses server generation',async t=>{
  const {page,provider}=await fixture(t);await open(page);
  assert.equal(await page.evaluate(()=>geoCalls.length),0);assert.equal(provider.length,0);
  assert.deepEqual(await page.evaluate(()=>calls.map(c=>c.action)),['location.mine']);
  await acquire(page);assert.equal(provider.length,0);
  assert.equal(await page.evaluate(()=>calls.filter(c=>c.action==='location.share').length),0);
  assert.match(await page.locator('.wf-location-preview').innerText(),/40\.080000, 29\.510000/);
  assert.deepEqual(await page.evaluate(()=>geoCalls[0].options),{enableHighAccuracy:true,maximumAge:0,timeout:15000});
  await button(page,'lookup').click();await page.waitForFunction(()=>document.querySelector('[data-location-address="city"]').value==='İnegöl');
  assert.equal(provider.length,1);assert.match(provider[0],/latitude=40.08/);
  assert.equal(await page.locator('[data-location-address="region"]').inputValue(),'Bursa');
  assert.equal(await page.locator('[data-location-address="street"]').inputValue(),'');
  await page.locator('[data-location-address="street"]').fill('Fixture street 42');
  await button(page,'send').click();await page.waitForFunction(()=>document.querySelector('.wf-location-feedback').textContent.includes('received'));
  const sent=await page.evaluate(()=>calls.find(c=>c.action==='location.share').data);
  assert.equal(sent.generation,0);assert.match(sent.requestId,/^[\da-f-]{36}$/);assert.equal(sent.address.city,'İnegöl');assert.equal(sent.address.street,'Fixture street 42');
  assert.equal('accountId'in sent,false);assert.equal('workspaceId'in sent,false);
  await button(page,'revoke').click();await page.waitForFunction(()=>locationState.generation===1);
  assert.equal(await page.locator('.wf-location-current .wf-location-card').count(),0);
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{action:'location.revoke',data:{generation:0}});
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,'coordinates and address are never written to Web Storage');
});

test('location denial, timeout, and a late result after closing do not share or contact a provider',async t=>{
  const {page,provider}=await fixture(t);await open(page);
  for(const [code,copy]of [[1,'not allowed'],[3,'did not arrive']]){
    await button(page,'capture').click();await page.evaluate(code=>geoCalls.at(-1).failure({code}),code);
    assert.match(await page.locator('.wf-location-feedback').innerText(),new RegExp(copy));
    assert.equal(await button(page,'send').isVisible(),false);
  }
  await button(page,'capture').click();await page.keyboard.press('Escape');await page.evaluate(()=>resolveLocation());
  assert.equal(await page.locator('#wfLocationShare').count(),0);
  assert.equal(await page.evaluate(()=>calls.filter(c=>c.action==='location.share').length),0);assert.equal(provider.length,0);
});

test('locking the account clears the location dialog and ignores an outstanding device result',async t=>{
  const {page,provider}=await fixture(t);await open(page);await button(page,'capture').click();
  await page.evaluate(()=>{logout();resolveLocation();});assert.equal(await page.locator('#wfLocationShare').count(),0);
  assert.equal(provider.length,0);assert.equal(await page.evaluate(()=>WFLocationShare.openDeviceSettings(document.querySelector('#personal'))),false);
  await page.locator('#open').click();assert.match(await page.locator('.wf-location-feedback').innerText(),/Sign in/);
  assert.equal(await page.evaluate(()=>geoCalls.length),1);assert.equal(await button(page,'capture').isDisabled(),true);
});

test('uncertain delivery is checked with a read, without automatic location collection or resend',async t=>{
  const {page}=await fixture(t);await open(page);await acquire(page);await page.evaluate(()=>rejectShare=true);
  await button(page,'send').click();await page.waitForFunction(()=>document.querySelector('.wf-location-feedback').textContent.includes('could not confirm'));
  assert.equal(await button(page,'send').isVisible(),false);await button(page,'refresh').click();
  await page.locator('.wf-location-current .wf-location-card').waitFor();
  assert.equal(await page.evaluate(()=>calls.filter(c=>c.action==='location.share').length),1);assert.equal(await page.evaluate(()=>geoCalls.length),1);
  await button(page,'revoke').click();assert.equal(await page.evaluate(()=>locationState.location),null);
});

test('the dialog localizes all five languages and stays within a 320 px screen',async t=>{
  const {page}=await fixture(t);
  for(const [lang,title]of [['ar','موقعي للإدارة'],['en','My location for management'],['tr','Yönetimle konum paylaşımı'],['fr','Ma position pour la direction'],['ru','Моё местоположение для руководства']]){
    await page.evaluate(lang=>document.documentElement.lang=lang,lang);await open(page);await acquire(page);
    const dialog=page.locator('#wfLocationShare');assert.equal(await dialog.locator('h2').innerText(),title);
    assert.equal(await dialog.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.equal(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
    const box=await dialog.boundingBox();assert(box.x>=0&&box.x+box.width<=321);
    await page.keyboard.press('Escape');assert.equal(await page.locator('#open').evaluate(node=>node===document.activeElement),true);
  }
});

test('management verifies workspace, renders supplied address as text, and makes no automatic map requests',async t=>{
  const {page,provider}=await fixture(t);await page.evaluate(({workspace,user})=>{
    window.listMode='valid';window.listData={serverCheckedAt:new Date().toISOString(),workspaceId:workspace,offset:0,total:1,items:[{accountId:user,name:'<img src=x onerror=alert(1)>',username:'fixture',latitude:40.08,longitude:29.51,accuracy:12,sampledAt:new Date().toISOString(),sharedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+60000).toISOString(),address:{region:'Bursa',city:'İnegöl',street:'<script>alert(1)</script>'}}]};
    WFLocationShare.openList({workspaceId:workspace,companyName:'Fixture company',trigger:document.getElementById('open'),request:async()=>({...listData,workspaceId:listMode==='valid'?workspace:'70000000-0000-4000-8000-000000000001'})});
  },{workspace,user});
  await page.locator('#wfSharedLocations .wf-location-card').waitFor();
  assert.equal(await page.locator('#wfSharedLocations img,#wfSharedLocations script').count(),0);
  assert.match(await page.locator('#wfSharedLocations').innerText(),/Bursa/);assert.match(await page.locator('.wf-location-map').getAttribute('href'),/40.08%2C29.51/);assert.equal(provider.length,0);
  await page.evaluate(()=>listMode='wrong');await page.locator('#wfSharedLocations > .wf-device-panel > .wf-location-button').click();
  await page.waitForFunction(()=>document.querySelector('#wfSharedLocations .wf-location-feedback').textContent.includes('could not complete'));
  assert.equal(await page.locator('#wfSharedLocations .wf-location-card').count(),0);
});

test('owner finds device controls in Settings in all five languages without requesting location on open',async t=>{
  const {page,provider}=await fixture(t,{role:'owner'});
  const settings=page.locator('#page-settings #wf-settings-tab-device-privacy'),hub=page.locator('#wfDevicePrivacy');
  const tools=hub.locator('.wf-device-privacy-actions > button');
  for(const [lang,title] of [['ar','الجهاز والخصوصية'],['en','Device & privacy'],['tr','Cihaz ve gizlilik'],['fr','Appareil et confidentialité'],['ru','Устройство и конфиденциальность']]){
    await page.evaluate(lang=>document.documentElement.lang=lang,lang);
    assert.equal(await page.locator('#sidebar button').count(),0);
    await page.getByRole('button',{name:title,exact:true}).tap();
    assert.equal(await hub.locator('h2').innerText(),title);
    assert.equal(await hub.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.equal(await tools.count(),3);
    assert.equal(await tools.evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().height>=44)),true);
    assert.equal(await hub.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
    await page.keyboard.press('Escape');
    assert.equal(await settings.evaluate(node=>document.activeElement===node),true);
  }
  assert.deepEqual(await page.evaluate(()=>[calls.length,geoCalls.length]),[0,0]);assert.equal(provider.length,0);
});

test('personal device route lets a staff member choose permissions or their own location and closes on account lock',async t=>{
  const {page,provider}=await fixture(t,{role:'sales'}),hub=page.locator('#wfDevicePrivacy');
  assert.equal(await page.locator('#wf-settings-tab-device-privacy').isVisible(),false);
  await page.locator('#personal').tap();assert.equal(await hub.locator('.wf-location-owner-list').count(),0);
  const permissions=hub.locator('[data-wf-app-permissions]');await permissions.tap();
  await hub.locator('#wfAppPermissions').waitFor();await page.keyboard.press('Escape');
  assert.equal(await permissions.evaluate(node=>document.activeElement===node),true);
  assert.deepEqual(await page.evaluate(()=>[calls.length,geoCalls.length]),[0,0]);
  await hub.locator('[data-wf-location-share]').tap();await hub.locator('#wfLocationShare').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.map(call=>call.action)),['location.mine']);
  await page.evaluate(()=>logout());assert.equal(await hub.count(),0);
  assert.equal(await page.locator('#wfLocationShare').count(),0);assert.equal(await page.evaluate(()=>geoCalls.length),0);assert.equal(provider.length,0);
});

test('owner management locations disappear immediately when local authorization is revoked',async t=>{
  const {page}=await fixture(t,{role:'owner'});await page.locator('#wf-settings-tab-device-privacy').click();
  const ownerList=page.locator('#wfDevicePrivacy .wf-location-owner-list');await ownerList.click();await page.locator('#wfSharedLocations').waitFor();
  await page.evaluate(()=>logout());assert.equal(await page.locator('#wfSharedLocations').count(),0);
});

test('mixed-account or stale-session restoration cannot read or share another account location',async t=>{
  const {page}=await fixture(t);
  for(const fault of ['account','session','cloud']){
    await page.evaluate(({fault,user})=>{
      identity.currentAccount.id=fault==='cloud'?'70000000-0000-4000-8000-000000000001':user;
      WFAccountAccess.service.getSnapshot=()=>({currentAccount:{...identity.currentAccount,id:fault==='account'?'70000000-0000-4000-8000-000000000001':user,sessionVersion:fault==='session'?2:1}});
      dispatchEvent(new Event('wf-cloud-session-change'));
    },{fault,user});
    await page.locator('#open').click();assert.equal(await button(page,'capture').isDisabled(),true);
    assert.equal(await page.evaluate(()=>calls.length),0);assert.equal(await page.evaluate(()=>geoCalls.length),0);
    await page.keyboard.press('Escape');
  }
});

test('fresh samples and expiry follow the authenticated server clock on fast and slow devices',async t=>{
  const {page}=await fixture(t);
  for(const skew of [172800000,-172800000]){
    await page.evaluate(skew=>{Date.now=()=>serverNow()+skew;},skew);
    await open(page);await acquire(page);await button(page,'send').click();
    await page.locator('.wf-location-current .wf-location-card').waitFor();
    const timing=await page.evaluate(()=>{
      const sent=calls.filter(row=>row.action==='location.share').at(-1).data;
      return {age:serverNow()-Date.parse(sent.sampledAt),skew:Date.now()-serverNow()};
    });
    assert(timing.age>=0&&timing.age<5000,'the server would admit this freshly acquired sample');
    assert(Math.abs(timing.skew-skew)<100);assert(await button(page,'revoke').isVisible());
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{locationState.location.expiresAt=new Date(serverNow()-1000).toISOString();});
    await open(page);
    assert.equal(await page.locator('.wf-location-current .wf-location-card').count(),0,'an expired record stays hidden even on a slow device');
    await button(page,'capture').click();
    await page.evaluate(()=>geoCalls.at(-1).success({timestamp:Date.now()-65000,coords:{latitude:40.08,longitude:29.51,accuracy:12}}));
    assert.equal(await button(page,'send').isVisible(),false,'changing the clock offset cannot make an old device sample fresh');
    await page.keyboard.press('Escape');
  }
  assert.equal(await page.evaluate(()=>calls.filter(row=>row.action==='location.share').length),2);
});

test('a locality response must contain finite matching coordinates before altering the suggested address',async t=>{
  const {page}=await fixture(t);let response;
  await page.route('https://api.bigdatacloud.net/**',route=>route.fulfill({json:response}));
  await open(page);await acquire(page);
  const city=page.locator('[data-location-address="city"]');await city.fill('Entered by applicant');
  for(const override of [{latitude:undefined},{longitude:null},{latitude:'40.08'},{longitude:'not numeric'},{latitude:41}]){
    response={lookupSource:'coordinates',latitude:40.08,longitude:29.51,city:'Unmatched',countryName:'Unmatched',...override};
    const returned=page.waitForResponse(res=>res.url().startsWith('https://api.bigdatacloud.net/'));
    await button(page,'lookup').click();await returned;
    await page.waitForFunction(()=>document.querySelector('#wfLocationShare')?.getAttribute('aria-busy')==='false');
    assert.match(await page.locator('.wf-location-feedback').innerText(),/could not complete/i);
    assert.equal(await city.inputValue(),'Entered by applicant');
    assert.equal(await page.locator('[data-location-address="country"]').inputValue(),'');
    assert.equal(await page.evaluate(()=>calls.some(row=>row.action==='location.share')),false);
  }
});

test('management clears revoked and failed refreshes, and drops an outstanding response after the page is hidden',async t=>{
  const {page}=await fixture(t);
  await page.clock.install();
  await page.evaluate(({workspace,user})=>{
    window.testVisible=true;window.listMode='shared';window.reads=0;
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>testVisible?'visible':'hidden'});
    window.visibility=visible=>{testVisible=visible;document.dispatchEvent(new Event('visibilitychange'));};
    WFLocationShare.openList({workspaceId:workspace,trigger:document.getElementById('open'),request:async({offset})=>{
      reads++;
      const now=serverNow(),row={accountId:user,name:'Fixture owner',username:'fixture',
        latitude:40.08,longitude:29.51,accuracy:12,sampledAt:new Date(now-2500).toISOString(),
        sharedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+86400000).toISOString(),address:{city:'İnegöl'}};
      const items=listMode==='revoked'?[]:[row];
      if(listMode==='error')throw Error('unavailable');
      if(listMode==='pending')await new Promise(resolve=>{window.completeRead=resolve;});
      return {workspaceId:workspace,offset,total:items.length,items,serverCheckedAt:new Date(now).toISOString()};
    }});
  },{workspace,user});
  const cards=page.locator('#wfSharedLocations .wf-location-card');
  await cards.waitFor();
  async function tick(mode){
    await page.evaluate(mode=>{window.listMode=mode;},mode);
    await page.clock.fastForward(15010);
  }
  await tick('revoked');assert.equal(await cards.count(),0);
  assert.equal(await page.locator('.wf-location-map').count(),0);assert.equal(await page.evaluate(()=>reads),2);
  await tick('shared');await cards.waitFor();await tick('error');assert.equal(await cards.count(),0);
  assert.match(await page.locator('#wfSharedLocations .wf-location-feedback').innerText(),/could not complete/i);
  await tick('shared');await cards.waitFor();await tick('pending');
  assert.equal(await cards.count(),0,'stale details are cleared while authorization and current shares are refreshed');
  await page.evaluate(()=>{visibility(false);completeRead();});
  await page.clock.fastForward(30010);
  assert.equal(await cards.count(),0);assert.equal(await page.evaluate(()=>reads),6,'hidden pages do not fetch or repaint stale data');
  await page.evaluate(()=>{window.listMode='revoked';visibility(true);});
  assert.equal(await cards.count(),0);assert.equal(await page.evaluate(()=>reads),7);
  assert.equal(await page.evaluate(()=>geoCalls.length),0);
});
