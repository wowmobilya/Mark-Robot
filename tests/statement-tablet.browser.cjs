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
  const page=await browser.newPage({viewport:{width:768,height:1024},locale:'ar',hasTouch:true,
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
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
  test(app+' tablet keeps statement actions readable in portrait and landscape',async t=>{
    const {page,errors}=await workspace(t,engine,app);
    await page.evaluate(()=>{S.companies=[{id:'c',name:'بيت الأثاث'}]});
    for(const lang of ['fr','ru','tr','ar','en']){
      await page.evaluate(lang=>{setLang(lang);wfOpenStatement('c')},lang);
      await page.locator('#wfsaClient').waitFor();
      for(const [width,height] of [[702,960],[768,1024],[1024,768],[1180,460]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        const sizes=await page.locator('#wfsa .wsa-head .wsa-actions button').evaluateAll(buttons=>buttons.map(b=>{
          const r=b.getBoundingClientRect();
          return {label:b.textContent.trim(),w:r.width,h:r.height,overflow:b.scrollWidth-b.clientWidth,
            hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
        }));
        assert.equal(sizes.length,4);
        assert.ok(sizes.every(x=>x.w>=44&&x.h>=44&&x.h<=48&&x.overflow<=1&&x.hit),
          JSON.stringify({lang,width,sizes}));
      }
      await page.locator('#wfsa .wsa-head [data-action=close]').tap();
    }
    assert.deepEqual(errors,[]);
  });
}
