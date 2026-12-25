'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'ar'],[chromium,'fr'],[webkit,'ru']]) test('Owner starts only chosen downloads in parallel '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:777,height:1164},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'مؤسسة الجيل الجديد للصناعات الخشبية والتصميم الداخلي والتجارة الدولية',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  let holdShowroom;
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    const editions={
      '/wow-management-updates/current.json':'wowmanagement','/wow-chat-updates/current.json':'wowchat',
      '/business-updates/accounting.json':'markaccounting','/business-updates/showroom.json':'markshowroom'
    };
    if(holdShowroom&&u.pathname==='/business-updates/showroom.json')await holdShowroom;
    if(editions[u.pathname])return route.fulfill({json:{packageName:'tr.com.wowfurniture.'+editions[u.pathname],
      versionCode:2,versionName:'1.0.2',size:8192,sha256:'f'.repeat(64)}});
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:[]}});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const {action}=req.postDataJSON();
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',expiresAt:'2027-01-05T18:30:00Z',active:true,hasAccess:true},requests:[]}});
      return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
    }
    const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  await page.addInitScript(()=>{
    window.phoneCalls=[];window.jobs={};window.generic=[];
    window.nativeVersions={chat:1,accounting:1,showroom:1,management:1};
    window.nativeApps={chat:'installed',accounting:'installed',showroom:'installed'};
    window.nativeChanges={};
    window.WowAppUpdatesPort={postMessage:msg=>generic.push(msg)};
    window.WowManagementAppsPort={postMessage(message){
      phoneCalls.push(message);
      const [action,app]=message.split(':');
      const send=data=>queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(data)}));
      if(action==='status'){
        const changes=nativeChanges;nativeChanges={};
        return send({action,parallelUpdates:1,apps:nativeApps,versions:nativeVersions,
          names:Object.fromEntries(Object.entries(nativeVersions).map(([app,code])=>[app,'1.0.'+code])),changes});
      }
      if(action==='update')jobs[app]={state:'loading',percent:28,version:2,hash:'f'.repeat(64)};
      if(action==='install'){
        jobs[app].state='confirming';
        setTimeout(()=>{jobs[app].state='failed';},240);
      }
      if(action==='transfers'&&window.holdStatus)return;
      if(['transfers','update','install'].includes(action))send({action:'transfers',jobs});
    }};
  });
  await page.goto(origin+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');
  await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();

  await page.locator('#wfCompanyApps').tap();
  const panel=page.locator('#wfOwnerGroup-apps');
  const buttons=panel.locator('.wf-phone-upgrade');
  const button=id=>panel.locator('[data-phone-app='+id+'] .wf-phone-upgrade');
  const updates=()=>page.evaluate(()=>phoneCalls.filter(s=>s.startsWith('update:')).map(x=>x.split(':')[1]));
  await page.waitForFunction(()=>document.querySelectorAll('#wfOwnerGroup-apps .wf-phone-upgrade').length===4);
  await button('chat').evaluate(el=>el.click());
  assert.deepEqual(await updates(),[]);
  await button('chat').tap();await button('accounting').tap();
  const box=await button('chat').boundingBox();
  await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  assert.deepEqual(await updates(),['chat','accounting']);
  assert.equal(await panel.locator('[aria-busy=true]').count(),2);
  assert.equal(await button('showroom').getAttribute('data-phase'),null);
  assert.deepEqual(await page.evaluate(()=>generic),[]);
  // Simulate a return to the update list with a slow unrelated feed. No update
  // action is valid before the native transfer snapshot, even for a fast feed.
  let release;
  holdShowroom=new Promise(resolve=>{release=resolve;});
  await page.evaluate(()=>{window.holdStatus=true;});
  const fast=page.waitForResponse(res=>res.url().includes('/wow-chat-updates/current.json'));
  await panel.locator('.wf-phone-summary button').tap();
  await fast;
  try{
    await page.waitForTimeout(100);
    assert.equal(await button('chat').isVisible(),false,'unconfirmed action is hidden');
    await page.evaluate(()=>{
      window.holdStatus=false;
      window.WowManagementAppsPort.onmessage({data:JSON.stringify({action:'transfers',jobs})});
    });
    await panel.locator('[data-phone-app=chat] [data-phase=loading]').waitFor({timeout:1800});
    const busyBox=await button('chat').boundingBox();await page.touchscreen.tap(busyBox.x+busyBox.width/2,busyBox.y+busyBox.height/2);
    assert.deepEqual(await updates(),['chat','accounting']);
    assert.equal(await panel.locator('.wf-transfer-summary bdi').first().textContent(),'2');
  }finally{release();}
  await button('showroom').waitFor();
  const screenshot=process.env.WOW_UPDATE_CAPTURE;
  for(const [width,height] of [[777,1164],[1164,777],[320,660]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(100);
    assert.ok(await panel.evaluate(el=>el.clientWidth+1>=el.scrollWidth&&
      [...el.querySelectorAll('.wf-phone-upgrade')].every(b=>b.clientHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
    if(screenshot&&lang==='ar')await page.screenshot({path:path.join(screenshot,engine.name()+'-'+width+'.png')});
  }
  await page.evaluate(()=>{jobs.chat.state='failed';jobs.accounting.state='ready';jobs.accounting.percent=100;});
  await panel.locator('[data-phase=ready]').waitFor();
  assert.equal(await button('chat').getAttribute('data-phase'),'failed');
  assert.deepEqual(await panel.locator('.wf-transfer-summary bdi').allTextContents(),['1','1']);
  assert.deepEqual(await updates(),['chat','accounting']);
  assert.equal(await page.evaluate(()=>phoneCalls.some(v=>v.startsWith('install:'))),false);
  await button('chat').tap();
  await panel.locator('.wf-phone-apps > .wf-phone-upgrade').tap();
  await button('showroom').tap();
  assert.deepEqual(await updates(),['chat','accounting','chat','management','showroom']);
  await button('accounting').tap();
  assert.deepEqual(await page.evaluate(()=>phoneCalls.filter(x=>x.startsWith('install:'))),['install:accounting:2:'+'f'.repeat(64)]);
  await panel.locator('[data-phone-app=accounting] [data-phase=failed]').waitFor();
  await page.evaluate(()=>{jobs.management.state='ready';});
  await panel.locator('.wf-phone-apps > [data-phase=ready]').tap();
  await panel.locator('.wf-phone-apps > [data-phase=failed]').waitFor();
  assert.deepEqual(await page.evaluate(()=>phoneCalls.filter(x=>x.startsWith('install:'))),
    ['install:accounting:2:'+'f'.repeat(64),'install:management:2:'+'f'.repeat(64)]);
  assert.deepEqual(await page.evaluate(()=>generic),[]);
  assert.deepEqual(await updates(),['chat','accounting','chat','management','showroom']);
  await page.evaluate(()=>{
    nativeVersions.accounting=2;
    nativeVersions.showroom=3;
    nativeChanges={accounting:'updated',showroom:'installed'};
    dispatchEvent(new Event('wf-company-packages-changed'));
  });
  const accounting=panel.locator('[data-phone-app=accounting]'),showroom=panel.locator('[data-phone-app=showroom]');
  await assert.doesNotReject(()=>accounting.getByText('1.0.2',{exact:false}).first().waitFor());
  await page.waitForFunction(()=>!document.querySelector('[data-phone-app=accounting] .wf-phone-upgrade'));
  if(lang==='ar'){
    await showroom.getByText(/تم التثبيت.+نسخة الجهاز أحدث/).waitFor();
    assert.match(await accounting.textContent(),/تم التحديث/);
    assert.match(await showroom.textContent(),/تم التثبيت.+نسخة الجهاز أحدث/s);
    assert.match(await panel.locator('.wf-phone-total small').textContent(),/محدّث 1/);
  }
  assert.equal(await page.evaluate(()=>phoneCalls.some(x=>x.startsWith('open:'))),false);
  await page.locator('#wfSubscriptionDialog .wf-sub-head [data-command=back]').tap();
  await page.waitForFunction(()=>!window.WowManagementAppsPort.onmessage);
  const n=await page.evaluate(()=>phoneCalls.length);await page.waitForTimeout(760);
  assert.equal(await page.evaluate(()=>phoneCalls.length),n);
});
