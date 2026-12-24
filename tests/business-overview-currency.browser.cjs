'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test(engine.name()+' Arabic accounting overview isolates ISO amounts and reads once per page activation',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,locale:'ar',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.abort());
  await page.setContent('<!doctype html><html dir="rtl" lang="ar" data-wf-account-state="ready" data-mark-app="accounting">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><body><main id="mainContent">'+
    '<section class="page active" id="page-dashboard"><div class="wf-dash-sales"><div id="s-total"></div>'+
    '<dl class="sales-currencies"><div><dt>USD</dt><dd></dd></div><div><dt>EUR</dt><dd></dd></div></dl>'+
    '</div><div id="dashIntelligence"></div><div id="mkCashBalances"></div></section>'+
    '<section class="page" id="page-reports"><div id="wfReportsOverview"></div></section></main></body></html>');
  await page.addStyleTag({path:path.join(base,'business-overview.css')});
  await page.evaluate(()=>{
    window.WFBusinessApp='accounting';
    window.WFAccountAccess={can:()=>true,canRoute:()=>true};
  });
  for(const name of ['account-statement-core.js','business-overview.js'])await page.addScriptTag({path:path.join(base,name)});
  await page.evaluate(()=>{
    const date='2026-12-01';
    const invoice={companyId:'c',items:[],date,createdAt:date+'T12:00:00Z',depositUSD:0};
    window.sample=WFBusinessOverview.build({
      companies:[{id:'c'}],products:[],payments:[],invoices:[
        {...invoice,id:'a',currency:'USD',grandTotal:5700},
      ],cashEntries:[
        {id:'cashbox-entry/1',date,type:'opening',legs:[{currency:'EUR',units:-124590}]},
        {id:'cashbox-entry/2',date,type:'opening',legs:[{currency:'TRY',units:10001}]},
        {id:'cashbox-entry/3',date,type:'opening',legs:[{currency:'SYP',units:123456700}]}
      ]
    },{date});
    window.reads=0;
    window.wfBusinessOverviewSnapshot=async()=>{reads++;return sample};
    WFAccountingCashCard.mount(document.getElementById('mkCashBalances'));
    dispatchEvent(new Event('online'));
  });
  const all=selector=>page.locator(selector).allTextContents();
  assert.deepEqual(await all('#s-total bdi[dir=ltr]'),['5,700.00 USD']);
  assert.deepEqual(await all('.sales-currencies dd bdi[dir=ltr]'),['5,700.00','0.00']);
  assert.deepEqual(await all('#mkCashBalances dd bdi[dir=ltr]'),['100.01','-1,245.90','1,234,567.00']);
  for(const host of ['#dashIntelligence','#wfReportsOverview']){
    assert.deepEqual(await all(host+' .wf-business-primary-metrics dd bdi[dir=ltr]'),['5,700.00 USD','0.00 USD','5,700.00 USD']);
    assert.deepEqual(await all(host+' .wf-business-daily bdi[dir=ltr]'),['5,700.00 USD','0.00 USD','0.00 USD']);
    assert.deepEqual(await all(host+' .wf-business-currencies td bdi[dir=ltr]'),[
      '5,700.00 USD','0.00 USD','0.00 TRY','100.01 TRY','0.00 EUR','-1,245.90 EUR','0.00 SYP','1,234,567.00 SYP'
    ]);
  }
  assert.deepEqual(await page.locator('#s-total bdi').evaluate(el=>{
    const css=getComputedStyle(el);return [css.direction,css.unicodeBidi];
  }),['ltr','isolate']);
  const marks=await page.evaluate(async()=>{
    const page=document.getElementById('page-dashboard'),report=document.getElementById('page-reports');
    const flush=()=>new Promise(done=>setTimeout(done,0));
    const result=[reads];page.classList.add('nav-enter');await flush();
    page.classList.remove('nav-enter');await flush();result.push(reads);
    page.classList.remove('active');report.classList.add('active');await flush();result.push(reads);
    report.classList.add('nav-leave');await flush();result.push(reads);
    report.classList.remove('active');page.classList.add('active');await flush();result.push(reads);
    return result;
  });
  assert.deepEqual(marks,[1,1,2,2,3]);
  await page.evaluate(()=>{sample.complete=false;dispatchEvent(new Event('online'))});
  assert.equal(await page.locator('#s-total').textContent(),'—');
  await page.evaluate(()=>{sample.complete=true;document.documentElement.lang='en'});
  assert.equal(await page.locator('#s-total').textContent(),'$5,700.00');
  assert.deepEqual(errors,[]);
});
