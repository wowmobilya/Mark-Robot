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
  assert.deepEqual(await p.locator('#wowHomeDock button[data-wow-route]:visible').evaluateAll(buttons=>
    buttons.map(b=>b.dataset.wowRoute)),routes);
  assert.deepEqual(await p.locator('#page-dashboard a[href],#wowHomeDock a[href],#sidebar a[href]').evaluateAll((links,app)=>
    links.filter(a=>a.dataset.mkApp||a.pathname==='/'+(app==='showroom'?'accounting':'showroom')+'/')
      .map(a=>a.pathname),app),[]);
  assert.equal(await p.locator('#bottomNav:visible,#wfContextNav:visible').count(),0);
}

for(const [engine,app,width,routes] of apps){
  test(app+' scrolls the brief and header away offline and restores them on return',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    await p.context().setOffline(true);
    const brief=p.locator('#mkBriefCard'),header=p.locator('nav.navbar');
    const jump=p.locator('#wowJump');
    assert.equal(await p.locator('.mk-brief-rail,.mk-brief-stop,#mkBriefPin').count(),0);
    await p.evaluate(()=>document.fonts.ready);
    await p.emulateMedia({reducedMotion:'reduce'});
    await jump.tap();
    await p.waitForFunction(()=>scrollY>100&&document.getElementById('wowJump').dataset.direction==='up');
    await jump.tap();
    await p.waitForFunction(()=>scrollY===0&&!document.documentElement.classList.contains('wf-dashboard-scrolled'));
    for(const [w,h] of [[width,568],[568,320],[740,390],[1366,900]]){
      await p.setViewportSize({width:w,height:h});
      await scroll(p,0);
      const initial=await brief.boundingBox();
      assert.ok(initial.y>=0&&initial.y<125&&initial.height<300,JSON.stringify(initial));
      const page=brief.locator('.wf-smart-page:not([aria-current=page])').first();
      const expected=await page.getAttribute('aria-controls');
      await page.tap();
      assert.equal(await p.locator('#mkWork .wf-greeting-flip').getAttribute('data-smart-face'),expected);
      await scroll(p,150);
      const top=await brief.boundingBox(),nav=await header.boundingBox();
      assert.ok(Math.abs(top.y+await p.evaluate(()=>scrollY)-initial.y)<2,'card travels with content');
      assert.ok(nav.y+nav.height<=0&&Math.abs(initial.height-top.height)<2);
      await scroll(p,100000);
      const end=await brief.boundingBox();
      assert.ok(end.y+end.height<=1||await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight<420));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await scroll(p,0);
      assert.ok(Math.abs((await brief.boundingBox()).y-initial.y)<2);
      assert.equal(await p.locator('#mkWork .wf-greeting-flip').getAttribute('data-smart-face'),expected);
      assert.ok((await header.boundingBox()).y>=0);
    }
    assert.deepEqual(errors,[]);
  });

  test(app+' suspends automatic changes offscreen without rewriting playback preferences',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    const card=p.locator('#mkWork .wf-greeting-flip'),play=card.locator('.wf-smart-playback');
    const active=()=>card.getAttribute('data-smart-face');
    const prefs=await p.evaluate(()=>WFSmartCardSettings.current());
    await p.context().setOffline(true);
    await scroll(p,650);
    await p.waitForFunction(()=>document.querySelector('#mkBriefCard').getBoundingClientRect().bottom<0);
    const before=await active();
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.equal(await active(),before);
    assert.equal(await play.getAttribute('data-autoplay'),'true');
    await scroll(p,0);
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.notEqual(await active(),before);
    await play.tap();
    await scroll(p,560);
    await scroll(p,0);
    const paused=await active();
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.equal(await active(),paused);
    assert.equal(await play.getAttribute('data-autoplay'),'false');
    assert.deepEqual(await p.evaluate(()=>WFSmartCardSettings.current()),prefs);
    assert.deepEqual(errors,[]);
  });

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
    const pages=card.locator('.wf-smart-page');
    assert.equal(await pages.locator('.mk-glyph[aria-hidden=true] svg').count(),await pages.count());
    assert.ok(await pages.evaluateAll(nodes=>nodes.every(b=>b.title&&b.getAttribute('aria-label'))));
    const targets=await pages.evaluateAll(nodes=>nodes.map(b=>{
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
    },blocked);
    assert.equal(await p.locator('.page.active').getAttribute('id'),'page-dashboard');
    const create=p.locator('dialog#wowQuickCreate');
    await create.waitFor();
    assert.equal(await create.locator('[data-quick-route="'+blocked+'"]').count(),0);
    assert.ok(await create.locator('[data-quick-route]:visible').count()>0);
    await create.evaluate(dialog=>dialog.close());
    await p.evaluate(()=>window.dispatchEvent(new Event('wf-account-access-change')));
    await home(p,app,routes);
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
      if(id===routes[2])await create.locator('[data-quick-route="'+id+'"]').tap();
      await p.locator('#page-'+id+'.active').waitFor();
      assert.equal(await p.locator('#wowHomeDock:visible,#bottomNav:visible,#wfContextNav:visible').count(),0,id);
      await p.evaluate(()=>showPage('dashboard'));
      await dock.waitFor();
    }
    assert.deepEqual(errors,[]);
  });
}

for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
  test(app+' keeps signed-in shortcuts and the prayer face separate in both scroll directions',async t=>{
    const {p,errors}=await open(t,engine,app,390);
    const brief=p.locator('#mkBriefCard'),tools=p.locator('#wfHomeQuickTools');
    await brief.waitFor();
    // A guest dashboard doesn't show the three shortcuts that used to paint
    // over the prayer face. Use an actual owner in this local test workspace.
    await p.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
      name:'Demo',username:'demo_account',password:'Local-Owner-Test-657'
    }));
    await tools.waitFor();
    await p.waitForFunction(()=>document.querySelectorAll('#wfHomeQuickTools > button:not([hidden])').length===3);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    const prayer=brief.locator('.wf-smart-page[aria-controls=wfPrayer]');
    await p.clock.setFixedTime(new Date('2026-12-18T08:25:00Z'));
    await p.evaluate(()=>{
      const key='wf.prayer.v1.'+JSON.stringify([window.WFCloud?.getSnapshot?.()?.workspaceId||'',WFAccountAccess.actor().id]);
      localStorage.setItem(key,JSON.stringify({lat:41.008,lon:28.978,method:'Turkey',school:'Shafi',mode:'off'}));
      dispatchEvent(new StorageEvent('storage',{key}));
    });
    await prayer.tap();
    await brief.locator('.wf-prayer-sermon:not([hidden])').waitFor();
    assert.equal(await brief.locator('.wf-prayer-home-times [aria-current=time]').count(),1);
    const card=p.locator('#mkWork .wf-greeting-flip');
    assert.equal(await card.getAttribute('data-smart-face'),'wfPrayer');
    for(const [width,height] of [[390,845],[320,568],[412,735],[820,1024],[1366,900]]){
      await p.setViewportSize({width,height});
      await scroll(p,0);
      const initial=await tools.boundingBox(),face=await brief.boundingBox();
      assert.ok(initial.y>=face.y+face.height&&initial.y<=face.y+face.height+12);
      assert.ok(initial.height<95,'compact shortcuts');
      if(width<550)assert.ok(face.width>=width-22&&face.x>=5,JSON.stringify(face));
      const fits=await brief.locator('#wfPrayer').evaluate(surface=>{
        const face=surface.getBoundingClientRect();
        return [...surface.querySelectorAll('button:not([hidden]),strong,.wf-prayer-home-times time,.wf-prayer-remaining')].every(el=>{
          const r=el.getBoundingClientRect();
          return r.top>=face.top-1&&r.bottom<=face.bottom+1&&r.left>=face.left-1&&r.right<=face.right+1;
        });
      });
      assert.ok(fits,'Friday prayer controls fit at '+width);
      const front=()=>tools.evaluate(el=>[...el.querySelectorAll(':scope > button:not([hidden])')].every(b=>{
        const r=b.getBoundingClientRect();
        return r.height>=44&&r.width>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      for(const y of [initial.y-95,100000,initial.y-40,0]){
        await scroll(p,y);
        const row=await tools.boundingBox(),box=await brief.boundingBox(),offset=await p.evaluate(()=>scrollY);
        assert.ok(Math.abs(row.y+offset-initial.y)<2&&box.y+box.height<=row.y);
        if(y!==100000)assert.ok(await front(),'shortcut touch surface at '+width+' / '+y);
        assert.equal(await card.getAttribute('data-smart-face'),'wfPrayer');
      }
    }
    assert.deepEqual(errors,[]);
  });
}

async function scroll(p,top){
  await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),top);
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
}
