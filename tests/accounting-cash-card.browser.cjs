'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · cash balances from the committed snapshot follow scope and permissions',async t=>{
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
 await p.evaluate(()=>{
   const today=WOWStatementCore.today();
   const entries=[
     {id:'cashbox-entry/a',date:today,type:'opening',legs:[{currency:'USD',units:50025}]},
     {id:'cashbox-entry/b',date:today,type:'transfer',legs:[{currency:'USD',units:-10025},{currency:'TRY',units:400000}]}];
   window.cashSample=()=>WFBusinessOverview.build({companies:[],invoices:[],products:[],payments:[],cashEntries:entries},{date:today});
   window.wfBusinessOverviewSnapshot=async()=>cashSample();
   window.dispatchEvent(new Event('online'));
 });
 const card=p.locator('#mkCashBalances');
 await card.locator('dd').first().waitFor();
 assert.deepEqual(await card.locator('dt').allTextContents(),['USD','TRY']);
 assert.deepEqual(await card.locator('dd').allTextContents(),['400.00','4,000.00']);
 await p.evaluate(()=>{
   const original=WFAccountAccess.can;
   window.restorePermission=()=>{WFAccountAccess.can=original;dispatchEvent(new Event('wf-account-access-change'));};
   WFAccountAccess.can=permission=>permission!=='payments.view'&&original(permission);
   window.oldCashButton=document.querySelector('#mkCashBalances button');
   window.oldCashHost=document.querySelector('#mkCashBalances');
   dispatchEvent(new Event('wf-account-access-change'));oldCashButton.click();
 });
 assert.equal(await card.isVisible(),false);
 assert.equal(await p.evaluate(()=>oldCashHost.textContent),'');
 assert.ok(await p.locator('#page-dashboard.active').isVisible());
 await p.evaluate(()=>restorePermission());
 await card.locator('dd').first().waitFor();
 await p.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=async()=>{
   const data=cashSample();
   data.cashboxes[0].complete=false;return data;
  };
  dispatchEvent(new Event('online'));
 });
 await card.locator('.mk-cash-review').waitFor();
 assert.deepEqual(await card.locator('dd').allTextContents(),['—','4,000.00']);
 await p.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=async()=>WFBusinessOverview.build({companies:[],invoices:[],products:[],payments:[]});
  dispatchEvent(new Event('online'));
 });
 await card.waitFor({state:'hidden'});
 await p.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=async()=>cashSample();
  dispatchEvent(new Event('online'));
 });
 await card.locator('.mk-cash-open').waitFor();
 for(const width of [320,780,1440]){
  await p.setViewportSize({width,height:720});
  assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector('button').getBoundingClientRect().height>=44));
 }
 await p.locator('.mk-reel-nav .mk-fold').tap();
 await card.waitFor({state:'hidden'});
 await p.locator('.mk-reel-nav .mk-fold').tap();
 await card.waitFor();
 await card.locator('[data-cash-next]').tap();
 await p.waitForFunction(()=>document.querySelector('#mkCashBalances [data-cash-slide][aria-current=true]')?.dataset.currency==='TRY');
 assert.ok(await p.locator('#page-dashboard.active').isVisible());
 await card.locator('.mk-cash-open').tap();
 await p.locator('#page-cashboxes.active').waitFor();
 assert.deepEqual(errors,[]);
});
