'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr';
const root=path.resolve(__dirname,'..');
for(const [edition,engine,locale] of [['management',chromium,'ar'],['chat',chromium,'en'],['management',webkit,'en']]){
  test(edition+' · '+engine.name()+' accepts input before the signed workspace and retains it offline',async t=>{
    const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
    const admin=edition==='management';
    const pack=buildBusinessStartup(root,!admin,new Map(),admin);
    const start=pack.readUInt32BE()+4,index=JSON.parse(pack.subarray(4,start));
    assert(index['/index.html'][2]<750000,'Keep the unlocked workspace tools out of the sign-in parcel');
    for(const f of ['messages.css','calls.css','display.js','messages.js','calls.js'])
      assert.equal(Boolean(index['/modules/founder-contact/'+f+'?v=760']),admin);
    const browser=await engine.launch();t.after(()=>browser.close());
    const agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1 '+(admin?'WowManagementAndroid/1':'WowChatAndroid/1 WowLocalChat/1');
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:740},serviceWorkers:'block',userAgent:agent,locale});
    const errors=[],missing=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(14000);
    await require('./fixtures/seen-shell-prompts.cjs')(page);
    await page.addInitScript(l=>{
      window.updateCalls=[];window.WowAppUpdatesPort={postMessage:v=>window.updateCalls.push(v)};
      localStorage.setItem('wf_lang',l);
      Object.defineProperty(navigator,'onLine',{get:()=>false});
    },locale);
    let release;
    const slow=new Promise(done=>{release=done;});t.after(release);
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin||req.method()!=='GET')return route.abort();
      const file=req.isNavigationRequest()?'/index.html':url.pathname+url.search;
      if(file.startsWith('/__wow_business__/workspace-'))await slow;
      if(!index[file]){
        if(['stylesheet','script'].includes(req.resourceType()))missing.push(file);
        return route.abort();
      }
      const [contentType,offset,length]=index[file];
      await route.fulfill({contentType,body:pack.subarray(start+offset,start+offset+length)});
    });
    await page.goto(origin+(admin?'/':'/chat/'),{waitUntil:'commit'});
    const user=page.locator('#wfAccountLoginUsername');
    await user.tap();await page.keyboard.type('wow799');
    const original=await user.elementHandle();
    assert.equal(await page.evaluate(()=>document.readyState),'loading');
    const tools=()=>page.evaluate(()=>[!!window.WFCloudSync,!!window.WFAppPermissions,!!window.WFInstallGuide]);
    const install=page.locator('#wfAccountLock [data-wf-install-guide]');
    assert.deepEqual(await tools(),[false,false,false]);
    assert.equal(await install.evaluate(button=>button.hidden),true);
    release();
    await page.waitForLoadState('load');
    assert.deepEqual(await tools(),[true,true,true]);
    assert.equal(await install.evaluate(button=>button.hidden),true);
    assert.equal(await original.evaluate(n=>n===document.querySelector('#wfAccountLoginUsername')),true);
    assert.equal(await user.inputValue(),'wow799');
    assert.equal(await page.locator('#wfAccountLock').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'locked');
    assert.equal(await page.evaluate(()=>!!window.WFBusinessRoutes.management),admin);
    assert.equal(await page.evaluate(()=>window.WFAccountAccess.canRoute('dashboard')),false);
    assert.equal(await page.locator('#mainContent').evaluate(el=>getComputedStyle(el).display),'none');
    const effects=await page.evaluate(()=>{
      const page=document.createElement('div');
      page.innerHTML='<h1><svg aria-hidden="true"></svg></h1>';
      document.body.append(page);
      WFNavigationMotion.enterPage(page);
      const count=page.getAnimations().length;
      WFNavigationMotion.enterPage(page);
      const remaining=page.getAnimations({subtree:true}).length;
      page.remove();return [count,remaining];
    });
    assert.deepEqual(effects,[0,0]);
    if(admin){
      assert.equal(await page.evaluate(()=>!!window.WFFounderMessages),true);
      await user.fill('');await user.blur();
      await page.waitForFunction(()=>!document.querySelector('#wfLoginUpdate')?.disabled);
      await page.locator('#wfLoginUpdate').tap();
      assert.deepEqual(await page.evaluate(()=>window.updateCalls),['check']);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(missing,[]);
  });
}
