'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const apps=[
  [chromium,'showroom',390,['companies','products','select-invoice-type','cart','global-search']],
  [webkit,'accounting',320,['cashboxes','reports','add-product','invoices','global-search']]
];

async function open(t,engine,app,width){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,locale:'ar',
    reducedMotion:'no-preference',serviceWorkers:'block'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.clock.install();
  await p.goto(origin+'/'+app+'/');
  return {p,errors};
}

async function home(p,app,routes){
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.locator('#mkWork .wf-smart-playback .mk-play-label').waitFor({state:'attached'});
  await p.locator('#wowHomeDock').waitFor();
  assert.equal(await p.locator('html').getAttribute('data-mark-app'),app);
  assert.deepEqual(await p.locator('#wowHomeDock button:visible').evaluateAll(buttons=>
    buttons.map(b=>b.dataset.wowRoute)),routes);
  assert.deepEqual(await p.locator('#page-dashboard a[href],#wowHomeDock a[href],#sidebar a[href]').evaluateAll((links,app)=>
    links.filter(a=>a.dataset.mkApp||a.pathname==='/'+(app==='showroom'?'accounting':'showroom')+'/')
      .map(a=>a.pathname),app),[]);
  assert.equal(await p.locator('#bottomNav:visible,#wfContextNav:visible').count(),0);
}

for(const [engine,app,width,routes] of apps){
  test(app+' smart card playback is local, survives reload and responds to rapid touch',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    const card=p.locator('#mkWork .wf-greeting-flip'),play=card.locator('.wf-smart-playback');
    const playing=()=>play.getAttribute('data-autoplay');
    const active=()=>card.getAttribute('data-smart-face');
    const prefs=await p.evaluate(()=>WFSmartCardSettings.current());
    assert.equal(await playing(),'true');
    await play.tap();
    assert.equal(await playing(),'false');
    await p.reload();
    await home(p,app,routes);
    assert.equal(await playing(),'false');
    const paused=await active();
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.equal(await active(),paused);
    await play.tap();
    assert.equal(await playing(),'true');
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.notEqual(await active(),paused);
    await p.reload();
    await home(p,app,routes);
    assert.equal(await playing(),'true');
    assert.deepEqual(await p.evaluate(()=>WFSmartCardSettings.current()),prefs);
    await p.emulateMedia({reducedMotion:'reduce'});
    await card.locator('.wf-smart-playback[data-autoplay=false]').waitFor();
    const dots=card.locator('.wf-smart-page');
    const targets=await dots.evaluateAll(nodes=>nodes.map(b=>{
      const r=b.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2,id:b.getAttribute('aria-controls')};
    }));
    assert.ok(targets.length>=3);
    for(const i of [1,2,0,1,0,2]){
      const {x,y,id}=targets[i];
      await p.touchscreen.tap(x,y);
      assert.equal(await active(),id);
    }
    assert.equal(await card.locator('.wf-smart-page[aria-current=page]').count(),1);
    assert.equal(await card.locator('.wf-greeting-faces > [aria-hidden=false]:not([inert])').count(),1);
    assert.deepEqual(errors,[]);
  });

  test(app+' shortcuts honor revoked access, overlays and dashboard-only navigation',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    const dock=p.locator('#wowHomeDock');
    const blocked=routes[2];
    // Simulate access changing after render but before the next tap. The old
    // button must reject the action even before the UI receives the event.
    await p.evaluate(id=>{
      const access=window.WFAccountAccess,original=access.canRoute;
      access.canRoute=route=>route!==id&&original.call(access,route);
      document.querySelector('#wowHomeDock [data-wow-route="'+id+'"]').click();
      window.dispatchEvent(new Event('wf-account-access-change'));
    },blocked);
    assert.equal(await p.locator('.page.active').getAttribute('id'),'page-dashboard');
    await home(p,app,routes.filter(id=>id!==blocked));
    await p.reload();
    await home(p,app,routes);
    await p.locator('#desktopSidebarToggle').tap();
    await dock.waitFor({state:'hidden'});
    await p.locator('#wfSidebarClose').tap();
    await dock.waitFor();
    await p.locator('#wfHomeEdit').tap();
    await dock.waitFor({state:'hidden'});
    await p.locator('#wfHomeCustomizerClose').tap();
    await dock.waitFor();
    await p.context().setOffline(true);
    for(const id of routes){
      await dock.locator('[data-wow-route="'+id+'"]').tap();
      await p.locator('#page-'+id+'.active').waitFor();
      assert.equal(await p.locator('#wowHomeDock:visible,#bottomNav:visible,#wfContextNav:visible').count(),0,id);
      await p.evaluate(()=>showPage('dashboard'));
      await dock.waitFor();
    }
    assert.deepEqual(errors,[]);
  });
}
