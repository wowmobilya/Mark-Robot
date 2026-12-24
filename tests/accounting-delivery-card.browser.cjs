'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';

for(const engine of [chromium,webkit])test('Delivery date and action stay separate across invoice layouts · '+engine.name(),async t=>{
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
  await page.evaluate(()=>{
    S.companies=[{id:'c',name:'مصنع تجريبي',type:'external'}];
    const today=WOWStatementCore.today();
    S.invoices=[{deliveryDate:today},{deliveryDate:'2021-05-18'},{deliveryDate:today,delivered:true},{}]
      .map((extra,i)=>({id:'i'+i,companyId:'c',companyName:S.companies[0].name,companyType:'external',invNo:'QA-00'+i,
        date:today,regDate:today,currency:'USD',grandTotal:800+i,items:[],...extra}));
    showPage('invoices');
  });
  const grid=page.locator('#invListContainer'),card=grid.locator('.inv-card[data-invoice-id="i0"]');
  await card.locator('.inv-deliver-btn').waitFor();
  for(const [width,lang,theme] of [[778,'ar','light'],[320,'ar','dark'],[668,'fr','light'],[1280,'en','dark']]){
    await page.setViewportSize({width,height:950});
    await page.evaluate(({lang,theme})=>{setLang(lang);if(S.theme!==theme)toggleTheme()},{lang,theme});
    await card.locator('.inv-delivery-badge').waitFor();
    assert.equal(await grid.locator('.inv-deliver-btn').count(),2);
    assert.equal(await grid.locator('.inv-delivery-badge').count(),3);
    const details=card.locator('.wow-invoice-details');
    for(const expanded of [false,true]){
      if(expanded)await details.tap();
      await card.locator('.inv-card-meta').waitFor({state:expanded?'visible':'hidden'});
      const failures=await grid.evaluate(list=>{
        const issues=[];
        for(const btn of list.querySelectorAll('.inv-deliver-btn')){
          const body=btn.closest('.inv-card-body'),badge=body.querySelector('.inv-delivery-badge');
          const date=badge.lastElementChild;
          if(!/\d{4}-\d{2}-\d{2}/.test(date.textContent))issues.push('missing date');
          if(btn.offsetHeight<44||btn.offsetWidth<44)issues.push('undersized action');
          for(const el of [btn,badge,date]){
            if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)issues.push('clipped '+el.className);
          }
          const rects=[...body.children].filter(e=>e.offsetWidth).map(e=>[e.className,e.getBoundingClientRect()]);
          for(const [i,[name,r]] of rects.entries())for(const [other,b] of rects.slice(i+1)){
            if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1)
              issues.push([name,other]);
          }
        }
        return issues;
      });
      assert.deepEqual(failures,[],lang+' '+width+' details '+expanded);
    }
    await details.tap();
    await card.locator('.inv-card-meta').waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);
});
