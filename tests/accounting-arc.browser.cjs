'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));

for(const engine of [chromium,webkit])test('Accounting · stable dock, arc, activity and Back · '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:712,height:1067},hasTouch:true,locale:'ar',serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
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
  await page.locator('#mkWork .mk-banner').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const brief=page.locator('#mkBriefCard');
  assert.ok(await brief.evaluate(el=>['::before','::after'].every(side=>getComputedStyle(el,side).content==='none')),
    'no decorative backing cards behind the brief');
  await page.context().setOffline(true);
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  await page.evaluate(()=>{
    const today=WOWStatementCore.today();
    S.companies=[{id:'c',name:'مؤسسة الفيحاء',type:'external'}];
    S.products=[{id:'p',name:'طاولة خشب الجوز',type:'coffee_table',barcode:'602',priceA:900}];
    S.invoices=[{id:'i',companyId:'c',invNo:'WA-203',regDate:today,date:today,currency:'USD',grandTotal:900,items:[{productId:'p',qty:1}]}];
    S.payments=[{id:'a',companyId:'c',invoiceId:'i',date:today,currency:'USD',amountUSD:250,method:'bank'}];
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  const dock=page.locator('#wowHomeDock'),add=dock.locator('.wow-create'),dialog=page.locator('#wowQuickCreate');
  await page.evaluate(()=>{window.WFModules={...WFModules,can:()=>true,open:()=>{throw Error('unexpected write')}};});
  for(const [width,height] of [[712,1067],[1067,712],[390,844],[320,568]]){
    await page.setViewportSize({width,height});await settle(page);
    const initial=await dock.boundingBox();
    const toggle=page.locator('#mkWork .mk-view');
    for(const show of [false,true]){
      await toggle.tap();await settle(page);
      assert.equal(await brief.isVisible(),show);
      const box=await dock.boundingBox();
      assert.ok(Math.abs(box.y-initial.y)<1);
      assert.equal(await page.locator('#wfHomeSection-welcome > :is(#wfTurkeyCalendar,#wfFairCard)').count(),0);
      if(!show)assert.equal(await page.locator('#mkBriefCard :is(#wfTurkeyCalendar,#wfFairCard):visible').count(),0);
    }
    await add.tap();await dialog.waitFor();
    await dialog.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
    const boxes=await dialog.locator('.wow-arc>button').evaluateAll(items=>items.map(el=>el.getBoundingClientRect().toJSON()));
    assert.equal(boxes.length,5);
    for(const [i,a] of boxes.entries()){
      assert.ok(a.width>=44&&a.height>=44&&a.x>=0&&a.right<=width+1);
      for(const other of boxes.slice(i+1))assert.ok(other.left>=a.right-.1||other.right<=a.left+.1);
    }
    for(const item of [boxes[2],await dialog.locator('header button').evaluate(el=>el.getBoundingClientRect().toJSON())])assert.ok(Math.abs(item.x+item.width/2-width/2)<1);
    const more=dialog.locator('.wow-arc-next');
    assert.ok(await more.getAttribute('aria-label'));
    assert.equal(await more.locator('span').last().isVisible(),false);
    await more.tap();await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});await settle(page);
    assert.equal(await add.evaluate(el=>document.activeElement===el),true);
  }
  await page.setViewportSize({width:712,height:1067});await settle(page);
  const detail=page.locator('.mk-activity-open');
  await detail.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));await detail.tap();
  await page.locator('.mk-activity-sheet[open]').waitFor();
  await page.evaluate(()=>dispatchEvent(new Event('wf-cloud-session-change')));
  await page.locator('.mk-activity-sheet').waitFor({state:'detached'});
  await page.evaluate(()=>window.scrollTo({top:640,behavior:'instant'}));await settle(page);
  const card=await page.locator('#mkWork .mk-reel').elementHandle();
  await page.evaluate(()=>{
    window.arcRewrites=0;
    const observer=new MutationObserver(changes=>arcRewrites+=changes.length);
    observer.observe(document.getElementById('wowQuickCreate'),{childList:true,subtree:true});
  });
  await dock.locator('[data-wow-route=invoices]').tap();
  await page.locator('#page-invoices.active').waitFor();
  // In adjustResize both visualViewport and innerHeight are reduced. Cover
  // the first IME frame, stay hidden through blur and restore only at rest.
  const keyboardField=page.locator('#page-invoices.active input:not([type=hidden]):visible').first();
  await page.evaluate(()=>document.documentElement.dataset.wowSafeFrame='');
  const startDock=await dock.boundingBox();
  for(let i=0;i<2;i++){
    await keyboardField.tap();
    assert.ok(await dock.isHidden(),'hide before first resize');
    await page.setViewportSize({width:712,height:955});await settle(page);
    assert.ok(await dock.isHidden());
    await page.setViewportSize({width:712,height:728});await settle(page);
    await keyboardField.evaluate(el=>el.blur());await settle(page);
    await page.setViewportSize({width:712,height:985});await settle(page);
    assert.ok(await dock.isHidden(),'stay hidden through blur during return');
    await page.setViewportSize({width:712,height:1067});
    await dock.waitFor();await settle(page);
    assert.ok(Math.abs((await dock.boundingBox()).y-startDock.y)<1);
  }
  assert.ok(await page.evaluate(()=>getComputedStyle(document.querySelector('nav.navbar'),'::after').content==='none'));
  await page.evaluate(()=>history.back());
  await page.waitForFunction(()=>getCurrentPage()==='dashboard'&&Math.abs(scrollY-640)<2);
  await settle(page);
  await page.evaluate(()=>new Promise(resolve=>{
    if(window.requestIdleCallback)requestIdleCallback(()=>resolve(),{timeout:800});
    else resolve();
  }));
  assert.equal(await page.evaluate(()=>arcRewrites),0,'no hidden arc rewrites during list navigation or Back');
  await add.tap();
  await dialog.locator('[data-quick-action="select-invoice-type"]').waitFor();
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await settle(page);
  assert.ok(await card.evaluate(el=>el===document.querySelector('#mkWork .mk-reel')),
    'Back from an unchanged list keeps the current dashboard intact');
  await dock.locator('[data-wow-route=invoices]').tap();
  await page.locator('#page-invoices.active').waitFor();
  await page.evaluate(()=>dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['payments']}})));
  await page.locator('#page-invoices.active .sct-back-btn').first().tap();
  await page.locator('#page-dashboard.active #mkWork .mk-reel').waitFor();
  assert.ok(await card.evaluate(el=>!el.isConnected),'changed ledger invalidates a resting dashboard');
  assert.deepEqual(errors,[]);
});