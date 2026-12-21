'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
for(const [engine,locale] of [[chromium,'ar'],[webkit,'en']])test('Management cached shell stays locked and retries missing bootstrap once '+engine.name(),async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const page=await browser.newPage({locale,viewport:{width:360,height:740},hasTouch:true,isMobile:true,serviceWorkers:'block',
 userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.41 WowManagementAndroid/1'});
 await require('./fixtures/seen-shell-prompts.cjs')(page);
 let config=false,documents=0;
 await page.addInitScript(lang=>{
   localStorage.setItem('wf_lang',lang);
   Object.defineProperty(navigator,'onLine',{get:()=>sessionStorage.connected==='1'});
 },locale);
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
   if(u.pathname==='/')documents++;
   if(u.pathname.endsWith('wow-cloud-config.js'))return config?r.fulfill({contentType:'text/javascript',
     body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId:'90000000-0000-4000-8000-000000000082',publishableKey:'fixture'})}):r.abort();
   const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
   if(!file.startsWith(root+path.sep))return r.abort();
   try{await r.fulfill({path:file});}catch{await r.fulfill({status:404,body:''}).catch(()=>{});}
 });
 page.setDefaultTimeout(11500);
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 const retry=page.locator('#wfAccountLock[data-unavailable=true] .wf-login-secondary:visible');
 await page.locator('.wf-app-restricted[open],.wf-login-secondary:visible,#wfAccountLoginUsername:visible').first().waitFor();
 assert.equal(await page.locator('#wfAccountLoginUsername:visible').count(),0);
 assert.equal(await page.locator('.wf-app-restricted[open]').count(),0);
 await retry.first().waitFor();
 assert.ok(await page.locator('#wfAccountLock').getByText(locale==='ar'?'أنت غير متصل بالإنترنت':'You’re offline.',{exact:false}).isVisible());
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'locked');
 assert.equal(await page.locator('.wf-owner-actions button:visible,[data-manage]:visible').count(),0);
 assert.equal(await page.evaluate(()=>window.WFAccountAccess.canRoute('dashboard')),false);
 assert.equal(documents,1);
 config=true;
 await page.evaluate(()=>{sessionStorage.connected='1';window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'));});
 await page.locator('#wfAccountLoginUsername:visible').waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'locked');
 assert.equal(await page.locator('.wf-app-restricted[open]').count(),0);
 assert.equal(await page.locator('#wfAccountLock[data-unavailable=true]').count(),0);
 assert.equal(documents,2);
});
