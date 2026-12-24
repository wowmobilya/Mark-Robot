'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test(engine.name()+' · Accounting compares only matching source observations and authorized invoice payments',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:800,height:1060},hasTouch:true,locale:'ar',reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://workspace.test')return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.addInitScript(()=>localStorage.setItem('wf_market_quotes_v1',JSON.stringify([
    {at:'2026-11-15T00:00:00Z',try:40,eur:.9,source:'market/reference/frankfurter'},
    {at:'2026-11-16T00:00:00Z',try:56,eur:.89,source:'tcmb/sell/tcmb'},
    {at:'2026-11-17T00:00:00Z',try:42,eur:.9,source:'market/reference/frankfurter'},
    {at:'2026-11-18T00:00:00Z',try:48,eur:.88,source:'market/reference/frankfurter'}
  ])));
  await p.goto('https://workspace.test/accounting/');
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.context().setOffline(true);
  await p.evaluate(()=>{
    S.companies=['عميل تجريبي','متجر تجريبي','معرض تجريبي'].map((name,i)=>({name,id:'c'+i,type:'external'}));
    S.invoices=S.companies.map((co,i)=>({id:'i'+i,companyId:co.id,companyName:co.name,invNo:'A-00'+i,
      companyType:'external',date:'2021-01-05',currency:'USD',grandTotal:750,depositUSD:[750,200,0][i],items:[]}));
    S.invoices[2].paymentDueDate='2021-02-01';
    S.payments=[];
    Object.assign(S,{usdTry:42,usdEur:.9,rateUpdatedAt:'2026-11-17',rateTime:'2026-11-17T11:41:00Z',
      rateSource:{id:'market',side:'reference',mode:'feed',via:'frankfurter'}});
    updateRateUI();updateDash();
  });
  const quotes=p.locator('#wfDashRates .curr-item'),status=p.locator('#dashRecentInv .ih-status');
  const directions=()=>quotes.evaluateAll(items=>items.map(el=>el.dataset.quoteTrend));
  assert.deepEqual(await directions(),['up','down','flat','flat','up','down']);
  const changes=await quotes.evaluateAll(items=>items.map(el=>el.querySelector('.wf-quote-trend').textContent.replace(/[^\d+.-]/g,'')));
  assert.deepEqual(changes,['+5','-4.76','0','0','+5','-4.76']);
  assert.deepEqual(await status.evaluateAll(items=>items.map(el=>el.dataset.state)),['overdue','partial','paid']);
  assert.equal(await status.locator('svg').count(),3);
  for(const width of [320,390,800,1280]){
    await p.setViewportSize({width,height:1024});
    assert(await p.locator('#currBar .curr-item,#dashRecentInv .inv-hist').evaluateAll(items=>
      items.every(n=>n.scrollWidth<=n.clientWidth+1&&n.offsetHeight>=44)),String(width));
  }
  for(const dark of [false,true]){
    if(dark)await p.evaluate(()=>toggleTheme());
    const [up,down,flat]=await quotes.evaluateAll(items=>items.slice(0,3).map(el=>
      getComputedStyle(el.querySelector('.wf-quote-trend')).color.match(/\d+/g).map(Number)));
    assert(up[1]>up[0]&&down[0]>down[1]);
    assert.notDeepEqual(up,flat);
    assert.notDeepEqual(down,flat);
  }
  await p.evaluate(()=>{S.rateUpdatedAt='2026-11-15';updateRateUI();});
  assert((await directions()).every(d=>d==='empty'),'no earlier observation');
  await p.evaluate(()=>{S.rateUpdatedAt='2026-11-17';S.rateSource.side='sell';updateRateUI();});
  assert((await directions()).every(d=>d==='empty'),'different price side');
  await p.evaluate(()=>{S.rateSource.side='reference';S.settings.manualUsdTry=42;updateRateUI();});
  assert.deepEqual(await directions(),['empty','empty','flat','flat','empty','empty']);
  await p.evaluate(()=>{
    S.settings.manualUsdTry=null;
    const can=WFAccountAccess.can,canRoute=WFAccountAccess.canRoute;
    WFAccountAccess.can=key=>key!=='payments.view'&&can(key);
    WFAccountAccess.canRoute=key=>key!=='exchange'&&canRoute(key);
    dispatchEvent(new Event('wf-account-access-change'));
  });
  assert((await directions()).every(d=>d==='empty'),'rates permission withdrawn');
  assert.equal(await status.count(),0,'payments permission withdrawn');
  assert.deepEqual(errors,[]);
});
