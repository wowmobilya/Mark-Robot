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
  test(app+' keeps the live smart card above offline dashboard rows and releases the header',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    await p.context().setOffline(true);
    const pin=p.locator('#mkBriefPin'),header=p.locator('nav.navbar');
    const play=pin.locator('.wf-smart-playback');
    const move=async y=>{
      await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
      await p.waitForFunction(down=>document.documentElement.classList.contains('wf-dashboard-scrolled')===down,!!y);
    };
    const tapCurrent=async target=>{
      const box=await target.boundingBox();
      await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    };
    const original=await pin.boundingBox();
    const jump=p.locator('#wowJump');
    await jump.waitFor();
    await p.emulateMedia({reducedMotion:'reduce'});
    await jump.tap();
    await p.waitForFunction(()=>scrollY>100&&document.getElementById('wowJump').dataset.direction==='up');
    await jump.tap();
    await p.waitForFunction(()=>scrollY===0&&!document.documentElement.classList.contains('wf-dashboard-scrolled'));
    await p.emulateMedia({reducedMotion:'no-preference'});

    await move(560);
    await p.waitForFunction(height=>document.querySelector('#mkBriefPin').getBoundingClientRect().height<=height*.951,original.height);
    const top=await pin.boundingBox();
    assert.ok(top.y>=0&&top.y<=12&&top.height>original.height*.88);
    const nav=await header.boundingBox();
    assert.ok(nav.y+nav.height<=0);
    await tapCurrent(play);
    assert.equal(await play.getAttribute('data-autoplay'),'false');
    await p.emulateMedia({reducedMotion:'reduce'});
    for(const [w,h] of [[width,568],[568,320],[740,390],[1366,900]]){
      await p.setViewportSize({width:w,height:h});
      await move(100000);
      await p.waitForFunction(()=>{
        const box=document.querySelector('#mkBriefPin').getBoundingClientRect();
        return box.top>=0&&box.top<=12&&box.bottom<document.querySelector('#wowHomeDock').getBoundingClientRect().top;
      });
      const page=pin.locator('.wf-smart-page:not([aria-current=page])').first();
      const expected=await page.getAttribute('aria-controls');
      await tapCurrent(page);
      assert.equal(await p.locator('#mkWork .wf-greeting-flip').getAttribute('data-smart-face'),expected);
      assert.equal(await play.getAttribute('data-autoplay'),'false');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&scrollY>80));
      await move(0);
      assert.ok((await header.boundingBox()).y>=0);
    }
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
  test(app+' masks the signed-in shortcuts at the smart card edge in both scroll directions',async t=>{
    const {p,errors}=await open(t,engine,app,390);
    const pin=p.locator('#mkBriefPin'),tools=p.locator('#wfHomeQuickTools');
    await pin.waitFor();
    // A guest dashboard doesn't show the three shortcuts that used to paint
    // over the prayer face. Use an actual owner in this local test workspace.
    await p.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
      name:'Demo',username:'demo_account',password:'Local-Owner-Test-657'
    }));
    await tools.waitFor();
    await p.waitForFunction(()=>document.querySelectorAll('#wfHomeQuickTools > button:not([hidden])').length===3);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    const prayer=pin.locator('.wf-smart-page[aria-controls=wfPrayer]');
    await p.clock.setFixedTime(new Date('2026-12-18T08:25:00Z'));
    await p.evaluate(()=>{
      const key='wf.prayer.v1.'+JSON.stringify([window.WFCloud?.getSnapshot?.()?.workspaceId||'',WFAccountAccess.actor().id]);
      localStorage.setItem(key,JSON.stringify({lat:41.008,lon:28.978,method:'Turkey',school:'Shafi',mode:'off'}));
      dispatchEvent(new StorageEvent('storage',{key}));
    });
    await prayer.tap();
    await pin.locator('.wf-prayer-sermon:not([hidden])').waitFor();
    assert.equal(await pin.locator('.wf-prayer-home-times [aria-current=time]').count(),1);
    const card=p.locator('#mkWork .wf-greeting-flip');
    assert.equal(await card.getAttribute('data-smart-face'),'wfPrayer');
    const scroll=async top=>{
      await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),top);
      await p.waitForFunction(down=>document.documentElement.classList.contains('wf-dashboard-scrolled')===down,top>24);
      await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    };
    for(const [width,height] of [[390,845],[320,568],[412,735],[820,1024],[1366,900]]){
      await scroll(0);
      await p.setViewportSize({width,height});
      await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
      const initial=await tools.boundingBox();
      assert.ok(initial.y>=(await pin.boundingBox()).height);
      await scroll(initial.y-105);
      const check=async()=>{
        const state=await p.evaluate(()=>{
          const pin=document.querySelector('#mkBriefPin'),box=pin.getBoundingClientRect();
          const shortcuts=document.querySelector('#wfHomeQuickTools'),row=shortcuts.getBoundingClientRect();
          const dock=document.querySelector('#wowHomeDock').getBoundingClientRect();
          const hits=(x,y)=>document.elementFromPoint(x,y);
          const covered=[...shortcuts.querySelectorAll(':scope > button:not([hidden])')].map(button=>{
            const b=button.getBoundingClientRect();
            return pin.contains(hits(b.x+b.width/2,b.y+b.height/2));
          });
          // WebKit and Chromium reserve a 24px target for the owner's edge tab.
          const boundary=[Math.max(25,row.left+2),row.left+row.width/2,Math.min(innerWidth-25,row.right-2)].every(x=>
            [2,box.top+10,box.bottom-8,box.bottom+3].every(y=>hits(x,y)?.closest('.mk-brief-stop')));
          const guard=pin.parentElement,fade=getComputedStyle(guard,'::after');
          const surface=document.querySelector('#wfPrayer');
          const within=el=>{
            const r=el.getBoundingClientRect(),face=surface.getBoundingClientRect();
            return r.top>=face.top-1&&r.bottom<=face.bottom+1&&r.left>=face.left-1&&r.right<=face.right+1;
          };
          return {covered,boundary,top:box.top,bottom:box.bottom,dock:dock.top,x:Math.max(28,row.left+2),
            cardWidth:box.width,edge:box.left,soft:fade.pointerEvents==='none'&&fade.opacity==='1'&&
              getComputedStyle(guard,'::before').borderBottomWidth==='0px'&&
              (innerWidth>550||getComputedStyle(document.querySelector('#wowHomeDock'),'::before').borderTopWidth==='0px'),
            fadeMask:(fade.maskImage||fade.webkitMaskImage||'').includes('linear-gradient'),
            fits:[...surface.querySelectorAll('button:not([hidden]),strong,.wf-prayer-home-times time,.wf-prayer-remaining')].every(within),
            readable:surface.querySelector('.wf-prayer-heading').offsetHeight<54,
            width:document.documentElement.scrollWidth,screen:innerWidth};
        });
        assert.deepEqual(state.covered,[true,true,true]);
        assert.ok(state.boundary&&state.top>=0&&state.top<=12&&state.bottom+7<state.dock&&state.width<=state.screen+1,JSON.stringify(state));
        assert.ok(state.soft&&state.fadeMask&&state.fits&&state.readable,JSON.stringify(state));
        if(width<550){
          assert.ok(state.cardWidth>=width-20&&state.edge>=7,JSON.stringify(state));
          // Probe the actual gutter. The widened face now owns the old x coordinate.
          await p.touchscreen.tap(state.edge/2,145);
          assert.equal(await card.getAttribute('data-smart-face'),'wfPrayer');
        }
        await p.touchscreen.tap(state.x,state.bottom+2);
        assert.equal(await card.getAttribute('data-smart-face'),'wfPrayer');
        assert.equal(await p.locator('.page.active').getAttribute('id'),'page-dashboard');
      };
      await check();
      await scroll(100000);
      const end=await pin.boundingBox();
      assert.ok(end.y>=0&&end.y<=12);
      await scroll(initial.y-105);
      await check();
      await scroll(0);
      const front=await tools.evaluate(el=>[...el.querySelectorAll(':scope > button:not([hidden])')].every(b=>{
        const rect=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
      }));
      assert.ok(front,'shortcuts return to the touch surface at the top on '+width);
    }
    assert.deepEqual(errors,[]);
  });
}
