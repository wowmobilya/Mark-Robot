'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));

async function selected(page,index){
  await page.waitForFunction(i=>{
    const track=document.querySelector('#mkWork .mk-reel-track');
    const chosen=document.querySelector('#mkWork .mk-reel-tab[aria-pressed=true]');
    return track?.clientWidth && chosen?.getAttribute('aria-controls')==='mkOverview-'+i &&
      Math.abs(Math.abs(track.scrollLeft)-track.clientWidth*i)<=2;
  },index,{timeout:4000});
  assert.equal(await page.locator('#mkWork .mk-reel-tab[aria-pressed=true]').count(),1);
}
async function swipeLeftToRight(page){
  const track=page.locator('#mkWork .mk-reel-track');
  await track.scrollIntoViewIfNeeded();
  const r=await track.boundingBox();
  const cdp=await page.context().newCDPSession(page);
  try{
    const drag=(type,fraction)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:fraction==null?[]:[{x:r.x+fraction*r.width,y:r.y+r.height*.35,radiusX:3,radiusY:3,id:1}]});
    await drag('touchStart',.14);
    for(const f of [.24,.4,.55,.72,.83,.88])await drag('touchMove',f);
    await settle(page);
    await drag('touchEnd');
  }finally{await cdp.detach()}
}
async function drawer(page){
  await page.locator('#desktopSidebarToggle').tap();
  const close=page.locator('#sidebar.open #wfSidebarClose');
  await close.waitFor();
  await settle(page);
  // During the translated frame Chromium may report 43.999992px for the
  // 44px close target. Measure the open drawer after its own entrance ends.
  await close.evaluate(btn=>Promise.all(btn.closest('#sidebar').getAnimations()
    .filter(a=>a.effect.getTiming().iterations===1)
    .map(a=>a.finished.catch(()=>{}))));
  assert.ok(await close.evaluate(btn=>{
    const r=btn.getBoundingClientRect();
    const title=document.getElementById('wfSidebarBrand').getBoundingClientRect();
    const search=document.getElementById('wfSidebarSearchToggle').getBoundingClientRect();
    const company=document.getElementById('wfAccountContext').getBoundingClientRect();
    return r.width>=44&&r.height>=44&&r.bottom<=search.top+1&&
      Math.abs(r.top+r.height/2-title.top-title.height/2)<12&&
      r.left>=title.left&&r.right<=title.right&&r.top>=title.top&&r.bottom<=title.bottom&&
      btn.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&
      company.width>=44&&Math.abs(company.left+company.right-title.left-title.right)<=2&&
      (company.left>=r.right||company.right<=r.left);
  }),'close control aligns with brand and stays above search');
  const last=page.locator('#sidebar .wf-group-toggle:visible').last();
  if(await last.getAttribute('aria-expanded')!=='true')await last.tap();
  await page.waitForFunction(()=>{
    const active=document.querySelector('#sidebar .wf-group-toggle[aria-expanded=true]');
    const nav=document.querySelector('#wf-nav-main');
    if(!active||!nav)return false;
    const view=nav.getBoundingClientRect(),group=active.parentElement.getBoundingClientRect();
    return group.top>=view.top-2&&group.bottom<=view.bottom+2&&group.height>active.offsetHeight+10;
  },undefined,{timeout:3500});
  assert.equal(await last.getAttribute('aria-expanded'),'true');
  await close.tap();
  await page.locator('#sidebar.open').waitFor({state:'hidden'});
}

for(const engine of [chromium,webkit])test('Accounting dashboard · offline reel, folds and drawer · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    locale:'ar',serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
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
  const reel=page.locator('#mkWork .mk-reel'),tabs=reel.locator('.mk-reel-tab');
  const summary=reel.locator('.mk-reel-track'),queue=page.locator('#mkWork .mk-queue');
  await reel.locator('#mkOverview-0').getByText(/250\.00/).first().waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  assert.equal(await tabs.count(),3);
  const positions=page.locator('#mkWork .mk-positions');
  const openPosition=positions.locator('[data-queue=open]');
  assert.match(await openPosition.locator('bdi').textContent(),/650\.00/);
  await positions.locator('[data-queue=credits]').tap();
  await queue.locator('[data-mk-mode=credits][aria-pressed=true]').waitFor();
  await openPosition.tap();
  await queue.locator('[data-mk-mode=open][aria-pressed=true]').waitFor();
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  const categories=page.locator('#mkWork .mk-category');
  await categories.nth(1).tap();await categories.nth(2).tap();await categories.first().tap();
  await settle(page);
  assert.equal(await categories.first().getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#mkWork .mk-tools [hidden]:visible').count(),0);
  assert.ok(await page.locator('#mkWork .mk-category .mk-choice-ink').count() <= (engine===webkit?0:1));
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));

  await selected(page,0);
  const plot=page.locator('#mkWork .mk-plot'), bars=plot.locator('.mk-bar');
  const amount=plot.locator('.mk-plot-live bdi');
  assert.equal(await bars.count(),7);
  assert.match(await amount.textContent(),/900\.00/);
  await bars.first().tap();
  assert.match(await amount.textContent(),/\b0\.00/);
  await bars.first().press('End');
  assert.equal(await bars.last().getAttribute('aria-pressed'),'true');
  assert.match(await amount.textContent(),/900\.00/);
  if(engine===chromium){
    const r=await plot.locator('.mk-bars').boundingBox();
    const cdp=await page.context().newCDPSession(page);
    try{
      for(const x of [.94,.8,.51,.27,.06])await cdp.send('Input.dispatchTouchEvent',{type:x===.94?'touchStart':'touchMove',
        touchPoints:[{x:r.x+x*r.width,y:r.y+r.height/2,id:1}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await settle(page);
      assert.equal(await bars.first().getAttribute('aria-pressed'),'true');
    }finally{await cdp.detach()}
    await swipeLeftToRight(page);await selected(page,1)
  }
  await tabs.nth(0).tap();await selected(page,0);
  if(engine===chromium)assert.equal(await bars.first().getAttribute('aria-pressed'),'true','selected day survives returning to the graph');
  await tabs.nth(1).tap();await selected(page,1);
  if(engine===webkit){
    assert.ok(await reel.evaluate(el=>matchMedia('(prefers-reduced-motion: reduce)').matches&&
      !el.querySelector('.mk-tab-leaf')?.getAnimations().length),'no leaf flip in reduced motion');
  }
  assert.equal(await plot.locator('.mk-donut strong').textContent(),'1');
  assert.deepEqual(await plot.locator('.mk-breakdown dd').allTextContents(),['0','0','1']);
  assert.match(await reel.locator('#mkOverview-1 .mk-figure').first().textContent(),/650\.00/);
  await tabs.nth(2).tap();await selected(page,2);
  assert.deepEqual(await reel.locator('#mkOverview-2 .mk-figure > bdi').allTextContents(),['1','1']);
  assert.match(await amount.textContent(),/250\.00/);
  await reel.locator('.mk-fold').tap();assert.ok(await summary.isHidden());assert.ok(await plot.isHidden());
  await reel.locator('.mk-fold').tap();await selected(page,2);
  await tabs.first().tap();await tabs.nth(2).tap();await selected(page,2);
  const all=page.locator('#mkWork .mk-fold-all');
  await all.tap();
  await summary.waitFor({state:'hidden'});
  assert.ok(await queue.locator('.mk-list').isHidden());
  assert.equal(await page.locator('#wfHomeLayout .mk-fold[aria-expanded=true]').count(),0);
  await all.tap();
  await selected(page,2);
  assert.equal(await page.locator('#wfHomeLayout .mk-fold[aria-expanded=false]').count(),0);
  await queue.locator('.mk-fold').tap();
  assert.ok(await queue.locator('.mk-list').isHidden());
  await reel.locator('#mkOverview-2 .mk-figure').last().tap();
  await queue.locator('[data-mk-mode=receipts][aria-pressed=true]').waitFor();
  assert.match(await queue.locator('.mk-list').textContent(),/الفيحاء/);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await tabs.nth(2).press('Home');await selected(page,0);
  await tabs.nth(0).press('ArrowLeft');await selected(page,1);
  await page.evaluate(()=>{
    S.invoices[0].grandTotal=987654321.58;
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await reel.locator('#mkOverview-1 .mk-figure').first().getByText(/987,654,071\.58/).waitFor();
  for(const [width,height] of [[320,640],[778,1164]]){
    await page.setViewportSize({width,height});await settle(page);
    await tabs.nth(1).tap();await selected(page,1);
    assert.ok(await reel.evaluate(el=>document.documentElement.scrollWidth<=innerWidth+1&&
      [...el.querySelectorAll('.mk-figure,.mk-reel-tab,.mk-reel-page')].every(tile=>tile.scrollWidth<=tile.clientWidth+2)),
      'large amounts fit at '+width);
    await drawer(page);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>{toggleTheme();setLang('en')});
  await tabs.filter({hasText:'Today'}).waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  await tabs.first().tap();await selected(page,0);
  await tabs.first().press('ArrowRight');await selected(page,1);
  await tabs.nth(2).tap();await selected(page,2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.evaluate(()=>{
    const access=window.WFAccountAccess;
    window.WFAccountAccess={...access,can:key=>key==='payments.view'?false:access.can(key)};
    dispatchEvent(new Event('wf-account-access-change'));
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await page.waitForFunction(()=>document.querySelectorAll('#mkWork .mk-reel-tab').length===2);
  assert.equal(await reel.locator('#mkOverview-2,.mk-figure-note').count(),0);
  assert.equal(await positions.count(),0);
  await page.evaluate(()=>{
    const access=window.WFAccountAccess;
    window.WFAccountAccess={...access,can:key=>key==='reports.view'?false:access.can(key)};
    dispatchEvent(new Event('wf-account-access-change'));
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await reel.waitFor({state:'detached'});
  await plot.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
});
