'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · Accounting unified search works offline and rechecks page permissions',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block',locale:'ar',reducedMotion:engine===webkit?'reduce':'no-preference'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(12000);
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://workspace.test')return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(p);
 await p.goto('https://workspace.test/accounting/');
 await p.locator('#mkWork').waitFor();await p.locator('#wfStartupCover').waitFor({state:'hidden'});
 await p.evaluate(()=>document.fonts.ready);
 await p.context().setOffline(true);
 await p.evaluate(()=>{
  S.companies=[{id:'client',name:'مُؤَسَّسة الفيحاء',phone:'+90 (532) 123 4567',city:'دمشق'}];
  S.invoices=[{id:'invoice',companyId:'client',companyName:'مؤسسة الفيحاء',invNo:'WA-001',companyType:'external',currency:'USD',grandTotal:750,remainingUSD:500,date:'2026-11-16',items:[]}];
 });
 const page=p.locator('#page-global-search.active'),input=page.locator('#wfGlobalSearchInput'),close=page.locator('.wf-global-close'),tools=page.locator('.wf-global-tool'),titles=page.locator('.wf-global-result h2');
 await p.locator('#desktopSidebarToggle').tap();
 await p.locator('#wfSidebarSearchToggle').tap();
 await p.locator('#wfSidebarSearch').fill('WA-٠٠١');
 await p.locator('#wfSearchInRecords').tap();
 await titles.first().waitFor();
 assert.equal(await input.inputValue(),'WA-٠٠١');
 assert.deepEqual(await titles.allTextContents(),['WA-001']);
 await p.evaluate(()=>{S.invoices=[];dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices']}}));});
 await titles.first().waitFor({state:'detached'});
 await input.fill('عميل');
 await tools.first().waitFor();
 await input.press('ArrowDown');
 assert.ok(await tools.first().evaluate(el=>el===document.activeElement));
 await p.keyboard.press('Escape');
 assert.ok(await input.evaluate(el=>el===document.activeElement));
 await p.evaluate(()=>{
  const stale=document.querySelector('.wf-global-tool');
  const allow=WFAccountAccess.canRoute;
  window.restoreSearchAccess=()=>{WFAccountAccess.canRoute=allow;dispatchEvent(new Event('wf-account-access-change'));};
  WFAccountAccess.canRoute=k=>k!=='companies'&&allow(k);
  stale.click();dispatchEvent(new Event('wf-account-access-change'));
 });
 await tools.first().waitFor({state:'detached'});
 assert.ok(await page.isVisible());
 await p.evaluate(()=>restoreSearchAccess());
 await tools.first().waitFor();
 await input.fill('۰۵۳۲ ١٢٣ ٤٥٦٧');
 await titles.first().waitFor();
 assert.deepEqual(await titles.allTextContents(),['مُؤَسَّسة الفيحاء']);
 await p.evaluate(()=>{
  const allow=WFAccountAccess.can;
  window.restoreRecordRead=()=>{WFAccountAccess.can=allow;dispatchEvent(new Event('wf-account-access-change'));};
  WFAccountAccess.can=k=>k!=='customers.view'&&allow(k);
  dispatchEvent(new Event('wf-account-access-change'));
 });
 await titles.first().waitFor({state:'detached'});
 await p.evaluate(()=>restoreRecordRead());
 await input.fill('موسسه الفیحاء');
 await titles.first().waitFor();
 assert.deepEqual(await titles.allTextContents(),['مُؤَسَّسة الفيحاء']);
 await input.fill('الفيحاء');
 await titles.first().waitFor();
 assert.deepEqual(await titles.allTextContents(),['مُؤَسَّسة الفيحاء']);
 await input.press('Escape');
 assert.equal(await input.inputValue(),'');
 await close.tap();
 await p.locator('#page-dashboard.active').waitFor();
 await p.keyboard.press('Control+k');
 await input.waitFor();
 await input.fill('الرواتب');
 await tools.first().waitFor();
 for(const width of [320,780,1440]){
  await p.setViewportSize({width,height:720});
  assert.ok(await page.evaluate(el=>document.documentElement.scrollWidth<=innerWidth+1&&
    [...el.querySelectorAll('.wf-global-entry button,.wf-global-tool')].every(btn=>btn.getBoundingClientRect().height>=44&&btn.getBoundingClientRect().width>=44)),String(width));
 }
 await tools.first().click();
 await p.locator('#page-payroll.active').waitFor();
 assert.deepEqual(errors,[]);
});
