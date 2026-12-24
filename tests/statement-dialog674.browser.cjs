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
 if(app==='accounting')await p.locator('#wfsaRange').tap();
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

for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
 test(app+' keeps the statement header reachable and reuses the open form across 5 localized views',{timeout:95000},async t=>{
  const {page:p,errors}=await workspace(t,engine,app);
  await p.evaluate(()=>{
   S.companies=[{id:'c',name:'بيت الأثاث'}];
   S.invoices=Array.from({length:53},(_,i)=>({id:'i'+i,invNo:'A50'+i,date:'2025-04-01',companyId:'c',grandTotal:2040,currency:'USD',
    items:[{name:'W500',priceUSD:2040,qty:1,dimensions:'20 × 15 × 14'}]}));
   S.payments=[{id:'p',invoiceId:'i0',amount:50,amountUSD:50,currency:'USD',method:'cash',date:'2025-04-02',reference:'R1'}];
  });
  for(const [lang,width,height] of [['ar',320,568],['en',740,360],['fr',390,760],['tr',820,770],['ru',1280,760]]){
   await p.setViewportSize({width,height});
   await p.evaluate(lang=>{setLang(lang);wfOpenStatement('c');window.originalField=document.getElementById('wfsaClient')},lang);
   const box=p.locator('#wfsa'),close=box.locator('[data-action=close]');
   const y=(await close.boundingBox()).y;
   if(width<=700){
    assert.equal(await box.locator('#wfsaFrom').isVisible(),false);
    await box.locator('#wfsaFigures').tap();
    assert(await box.locator('.wsa-kpis').isVisible());
    await box.locator('#wfsaFigures').tap();
    await box.locator('#wfsaRange').tap();
    assert(await box.locator('#wfsaFrom').isVisible());
    await box.locator('#wfsaRange').tap();
   }
   await box.evaluate(el=>el.scrollTop=el.scrollHeight);
   await p.waitForFunction(()=>document.querySelector('#wfsa').scrollTop>100);
   assert(Math.abs((await close.boundingBox()).y-y)<1.1,lang+' header');
   assert(await close.evaluate(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
   await box.locator('[data-action=next]').tap();
   assert.equal(await box.locator('.wsa-ledger tbody tr').count(),4);
   assert(await box.locator('#wfsaContent').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.wsa-head').getBoundingClientRect().bottom-1));
   for(const tab of ['payments','invoices','overview','ledger']){
    await box.locator('[data-tab='+tab+']').tap();
    if(tab==='invoices'){
     assert.equal(await box.locator('.wsa-invoice table').count(),0);
     await box.locator('summary').and(p.locator('.wsa-invoice summary')).first().tap();
     await box.locator('.wsa-invoice table').first().waitFor();
     assert.equal(await box.locator('.wsa-invoice table').count(),1);
    }
    assert(await box.evaluate(el=>el.scrollWidth<=el.offsetWidth+1&&
     el.querySelector('.wsa-shell').scrollWidth<=el.querySelector('.wsa-shell').clientWidth+1&&window.originalField===document.querySelector('#wfsaClient')&&
     [...el.querySelectorAll('.wsa-scroll')].every(n=>!n.clientWidth||n.scrollWidth<=n.clientWidth+1)),lang+' '+tab+' compact columns');
   }
   if(lang==='ar'){
    const field=box.locator('#wfsaRange');
    const clicked=await field.evaluate(b=>{
     let events=0;b.addEventListener('click',()=>events++);
     function fire(type,x){b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',button:0,pointerId:81,isPrimary:true,clientX:x}))}
     fire('pointerdown',20);const held=b.hasAttribute('data-wf-pressed');fire('pointermove',42);
     const cancelled=!b.hasAttribute('data-wf-pressed');fire('pointerup',42);
     return {held,cancelled,events};
    });
    assert.deepEqual(clicked,{held:true,cancelled:true,events:0});
    await p.evaluate(()=>{S.invoices[0].grandTotal=3000});
    await box.locator('[data-action=pdf]').tap();
    assert.match(await box.locator('#wfsaMessage').innerText(),/./);
    assert.equal(await box.locator('#wfsaFigures bdi').innerText(),'$109,030.00');
   }
   await close.tap();
  }
  assert.deepEqual(errors,[]);
 });
}

for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
 test(app+' keeps statement commands stationary and clears feedback only when their container scrolls',async t=>{
  const {page:p,errors}=await workspace(t,engine,app);
  await p.setViewportSize({width:390,height:620});
  await p.evaluate(()=>{
   S.companies=[{id:'c',name:'Demo'}];
   S.invoices=Array.from({length:25},(_,i)=>({id:'i'+i,invNo:'A'+i,date:'2025-04-01',companyId:'c',grandTotal:20,currency:'USD',items:[]}));
   wfOpenStatement('c');
  });
  const action=app==='accounting'?'preview':'excel';
  const button=p.locator('#wfsa .wsa-head .wsa-tool[data-action='+action+']');
  await button.waitFor();
  assert(await button.isEnabled());
  await button.hover();
  const before=await button.boundingBox();
  await p.mouse.down();
  try{
   await button.evaluate(b=>Promise.allSettled(b.getAnimations().map(a=>a.finished)));
   const during=await button.boundingBox();
   for(const key of ['x','y','width','height'])assert(Math.abs(during[key]-before[key])<.5,'pressed button '+key);
  }finally{
   await p.mouse.move(3,3);
   await p.mouse.up();
  }
  const result=await button.evaluate(async b=>{
   const box=b.closest('#wfsa'),pressed=()=>b.hasAttribute('data-wf-pressed');
   const send=type=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',button:0,pointerId:81,isPrimary:true}));
   send('pointerdown');
   const held=pressed();
   box.querySelector('#wfsaContent').dispatchEvent(new Event('scroll'));
   const sibling=pressed();
   box.scrollTop=100;
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
   const scrolled=box.scrollTop>0,cleared=!pressed();
   send('pointercancel');
   return {held,sibling,scrolled,cleared};
  });
  assert.deepEqual(result,{held:true,sibling:true,scrolled:true,cleared:true});
  assert.deepEqual(errors,[]);
 });
}
