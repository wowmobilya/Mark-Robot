'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'en']]) test('Management sign-in precedes nonessential modules '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'Fixture Employee Name',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  let verification,release;
  const slowModule=new Promise(resolve=>{ release=resolve; });
  await page.addInitScript(()=>{window.updateCalls=[];window.WowAppUpdatesPort={postMessage:name=>window.updateCalls.push(name)};});
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.pathname==='/modules/gallery/workspace.js')await slowModule;
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:Array.from({length:84},(_,i)=>({
        id:'1717cbbb-2922-423a-bdeb-'+String(i+1).padStart(12,'0'),
        name:i===83?'آخر عضو':('Name'.repeat(12)+' '+i),canView:true,canPost:true,canEdit:true}))}});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const {action}=req.postDataJSON();
      if(verification&&(action==='session.snapshot'||action==='session.touch'))await verification;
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
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const started=Date.now();
  await page.goto(origin+'/',{waitUntil:'commit'});
  try{
    const field=page.locator('#wfAccountLoginUsername');
    await field.waitFor({timeout:7000});
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'locked');
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||0),0);
    const early=page.locator('#wfLoginUpdate');
    await early.waitFor();
    await early.evaluate(el=>{window.earlyUpdate=el;});
    await field.fill('fixture_login');
    assert.equal(await page.locator('.wf-owner-actions button:visible,[data-manage]:visible').count(),0);
    t.diagnostic('Login usable while gallery delayed, ms '+(Date.now()-started));
  }finally{release();}
  await page.waitForLoadState('load');
  const update=page.locator('#wfLoginUpdate');await update.waitFor();
  assert.equal(await update.evaluate(el=>window.earlyUpdate===el&&!el.disabled),true);
  const input=page.locator('#wfAccountLoginUsername');
  assert.equal(await input.inputValue(),'fixture_login');
  await update.tap();assert.deepEqual(await page.evaluate(()=>window.updateCalls),[]);
  await input.fill('');await input.blur();
  await page.waitForFunction(()=>!document.querySelector('#wfLoginUpdate').disabled);
  assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().loginUpdateSafe),true,await page.evaluate(()=>JSON.stringify(WFAppUpdates.getSafety())));
  await update.tap();assert.deepEqual(await page.evaluate(()=>window.updateCalls),['check']);
  await input.fill('fixture_login');await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();
  assert.deepEqual(errors,[]);
});
