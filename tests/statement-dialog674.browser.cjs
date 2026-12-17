'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://workspace.test';

async function workspace(t,engine,app){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:568},locale:'ar',hasTouch:true,
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto(origin+'/'+app+'/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
    name:'Demo',username:'demo_account',password:'Local-Only-Owner-670'
  }));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    S.invoices=[{id:'sample',companyId:'c',companyName:'شركة تجريبية',invNo:'REF-101',grandTotal:20,items:[]}];
    showPage('invoices');
  });
  await page.locator('#page-invoices.active').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);
  return {page,errors};
}
const back=require('fs').readFileSync(path.resolve(root,'flutter/mark_business/lib/src/workspace.dart'),'utf8').split("const _dismissSurface = r'''")[1].split("'''")[0];
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
test(app+' statement prevents stale totals, restores focus and dismisses only one surface',async t=>{
 const {page:p,errors}=await workspace(t,engine,app);
 await p.evaluate(()=>{S.companies=[{id:'c',name:'عميل تجريبي'},{id:'b',name:'عنوان آخر'}];wfOpenStatement('c')});
 await p.locator('#wfsaClient').waitFor();
 for(const width of [320,520,820,1280]){
  await p.setViewportSize({width,height:520});
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  assert(await p.locator('#wfsa .wsa-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1&&getComputedStyle(e.parentElement).overflowX==='hidden'),'width '+width);
 }
 await p.locator('#wfsaFrom').fill('2026-12-01');
 await p.locator('#wfsaFrom').blur();
 await p.locator('#wfsaTo').fill('2026-11-01');
 await p.locator('#wfsaTo').blur();
 assert.equal(await p.locator('#wfsa .wsa-kpis').count(),0);
 assert(await p.locator('#wfsa [data-action=pdf]').isDisabled());
 await p.locator('#wfsaClient').selectOption('b');
 assert.equal(await p.locator('#wfsa .wsa-client').count(),0);
 await p.locator('#wfsaTo').fill('2026-12-02');
 await p.locator('#wfsaTo').blur();
 assert.match(await p.locator('#wfsa .wsa-client').innerText(),/عنوان آخر/);
 await p.locator('#wfsa [data-tab=invoices]').click();
 await p.keyboard.press('ArrowLeft');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.tab),'payments');
 await p.evaluate(()=>document.activeElement.blur());
 assert.equal(await p.evaluate(back),true);
 assert.equal(await p.locator('#wfsa').isVisible(),false);
 assert.equal(await p.locator('#wfsa').innerText(), '');
 assert.deepEqual(errors,[]);
});
}
