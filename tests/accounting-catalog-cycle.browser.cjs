'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';

for(const engine of [chromium,webkit])test('Accounting catalog cycles through permitted layouts without a picker · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:778,height:1164},hasTouch:true,isMobile:true,
    serviceWorkers:'block',locale:'ar',reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto(origin+'/accounting/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.locator('#mkWork').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);

  const chart=page.locator('#dashIntelligence');
  const reports=page.locator('#wfReportsOverview');
  const next=host=>host.locator('.catalog-cycle [data-step="1"]');
  const previous=host=>host.locator('.catalog-cycle [data-step="-1"]');
  const seed=types=>page.evaluate(types=>{
    S.products=types.map((type,i)=>({id:'test-'+i,name:'منتج '+i,type}));
    wfRenderDashboardIntelligence(0);
  },types);
  await seed([]);
  assert.equal(await chart.locator('.catalog-cycle').count(),0);
  await seed(['coffee_table']);
  await next(chart).tap();
  assert.equal(await chart.getAttribute('data-view'),'list');
  await previous(chart).tap();
  assert.equal(await chart.getAttribute('data-view'),'bars');
  await seed(['coffee_table','dresser','tv_table','coffee_table','coffee_table']);
  const state=()=>page.evaluate(()=>JSON.stringify([S.products,S.prTabFilter,localStorage.getItem('wf.dashboard.overviewStyle')]));
  const before=await state();
  for(const mode of ['ring','strip','list','tiles','bars']){
    await next(chart).tap();
    assert.equal(await chart.getAttribute('data-view'),mode);
    assert.equal(await chart.locator('.wf-catalog-total').locator('b').textContent(),'5');
    assert.equal(await chart.locator('.view-choices:visible').count(),0);
    assert.equal(await chart.locator('.overview-chart').count(),['ring','strip'].includes(mode)?1:0);
  }
  await previous(chart).press('Enter');
  assert.equal(await chart.getAttribute('data-view'),'tiles');
  await page.evaluate(()=>showPage('reports'));
  await page.setViewportSize({width:320,height:720});
  await next(reports).tap();
  assert.equal(await reports.getAttribute('data-view'),'bars');
  assert.equal(await reports.locator('.wf-catalog-summary').evaluate(el=>el.parentElement.open),true);
  await previous(reports).tap();
  assert.equal(await reports.getAttribute('data-view'),'tiles');
  assert.ok(await next(reports).evaluate(el=>el.offsetHeight>=44&&el.getBoundingClientRect().right<=innerWidth));
  assert.equal(await state(),before);
  await page.evaluate(()=>{
    const original=WFAccountAccess;
    window.WFAccountAccess={...original,canRoute:route=>route!=='products'&&original.canRoute(route)};
    window.dispatchEvent(new Event('wf-account-access-change'));
  });
  assert.equal(await page.locator('.catalog-cycle').count(),0);
  assert.deepEqual(errors,[]);
});
