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
  [webkit,'accounting',320,['cashboxes','reports','companies','add-product','invoices','global-search']]
];

async function open(t,engine,app,width,device={}){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,locale:'ar',
    reducedMotion:'no-preference',serviceWorkers:'block',...device});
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
  await p.goto(origin+(app?'/'+app+'/':'/'));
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

for(const [,app,,routes] of apps)test(app+' dock applies Android navigation insets only once and preserves browser safe areas',async t=>{
  const webview='Mozilla/5.0 (Linux; Android 14; Mobile; wv) AppleWebKit/537.36 Chrome/137.0 Mobile Safari/537.36 MarkBusiness/1.1 AndroidBusiness/1 BusinessPermissions/1 BusinessLeave/1';
  const {p,errors}=await open(t,chromium,app,390,{isMobile:true,userAgent:webview,reducedMotion:'reduce'});
  const cdp=await p.context().newCDPSession(p);
  const inset=bottom=>cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom}});
  const dock=p.locator('#wowHomeDock');
  const gap=()=>dock.evaluate(el=>Math.round(innerHeight-el.getBoundingClientRect().bottom));
  await home(p,app,routes);
  await p.setViewportSize({width:390,height:778});
  // Android already reserves system navigation outside the WebView. Keep only the 2 px minimum.
  await inset(48);
  await p.locator('#wowJump').tap();
  await p.waitForFunction(()=>scrollY>100&&document.getElementById('wowJump').dataset.direction==='up');
  assert.equal(await gap(),2);
  assert.equal(await dock.evaluate(el=>getComputedStyle(el).direction),'rtl');
  assert.ok(await dock.locator('button:visible').evaluateAll(nodes=>nodes.every(node=>{
    const box=node.getBoundingClientRect();
    return box.width>=44&&box.height>=44&&node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
  })));
  await p.locator('#wowJump').tap();
  await p.waitForFunction(()=>scrollY===0);
  await p.evaluate(()=>{
    const input=document.createElement('textarea');input.value='مسودة';input.id='accountingDockDraft';
    document.querySelector('.page.active').prepend(input);input.focus();
    Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-300});
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await dock.waitFor({state:'hidden'});
  await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
  await dock.waitFor();
  assert.equal(await p.locator('#accountingDockDraft').inputValue(),'مسودة');
  assert.equal(await gap(),2);
  await inset(0);
  await p.setViewportSize({width:778,height:390});
  assert.equal(await gap(),2);
  await cdp.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/137.0 Mobile Safari/537.36'});
  await p.reload();await home(p,app,routes);
  await inset(34);
  // In a browser the safe area replaces the minimum gap instead of adding to it.
  assert.equal(await gap(),34);
  assert.deepEqual(errors,[]);
});

for(const [engine,app,width,routes] of apps){
  test(app+' reflows home and shortcuts at large text in both orientations',async t=>{
    const {p,errors}=await open(t,engine,app,width,{isMobile:true,reducedMotion:'reduce'});
    await home(p,app,routes);
    for(const [w,h,language,scale] of [[320,568,'fr',150],[390,778,'ar',150],[568,320,'tr',150],[844,390,'ru',125],[820,1024,'en',125],[1366,900,'ar',100]]){
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(({language,scale})=>{
        setLang(language);
        const html=document.documentElement;
        html.dataset.theme=language==='ar'?'dark':'light';
        html.style.setProperty('font-size',scale+'%','important');
        html.style.setProperty('-webkit-text-size-adjust',scale+'%','important');
      },{language,scale});
      await p.evaluate(()=>document.fonts.ready);
      await scroll(p,100000);
      const sizes=await p.locator('#wowHomeDock').evaluate(dock=>{
        const bar=dock.getBoundingClientRect(),buttons=[...dock.querySelectorAll('button:not([hidden])')];
        return {
          fits:document.documentElement.scrollWidth<=innerWidth+1&&bar.left>=0&&bar.right<=innerWidth+1&&bar.bottom<=innerHeight+1,
          touch:buttons.every(item=>{
            const r=item.getBoundingClientRect(),label=item.lastElementChild.getBoundingClientRect();
            return r.width>=44&&r.height>=44&&label.left>=r.left-1&&label.right<=r.right+1&&
              item.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          }),
          rows:new Set(buttons.map(button=>Math.round(button.getBoundingClientRect().top))).size,
          font:parseFloat(getComputedStyle(buttons[0]).fontSize)
        };
      });
      assert.ok(sizes.fits&&sizes.touch,JSON.stringify({w,h,language,sizes}));
      if(w===320&&sizes.font>=15)assert.equal(sizes.rows,2);
      if(w>=820)assert.equal(sizes.rows,1);
      await scroll(p,0);
    }
    assert.deepEqual(errors,[]);
  });

  test(app+' keeps the toolbar pinned and interactive while scrolling the brief offline',async t=>{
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
      const banner=await p.locator('#mkWork .mk-banner').boundingBox();
      if(app==='accounting'){
        const top=await header.boundingBox();
        assert.ok(initial.y>=top.y+top.height-1&&initial.y<top.y+top.height+32,JSON.stringify({top,initial}));
        assert.ok(initial.width>=w*.86&&banner.y>=initial.y+initial.height-1,'wide brief opens the dashboard');
      }else{
        assert.ok(banner.y>=0&&banner.y<125&&initial.height<300,JSON.stringify({banner,initial}));
        assert.ok(initial.y>=banner.y+banner.height-1,'work actions precede the daily brief');
      }
      const work=p.locator('#mkWork .mk-banner .mk-primary');
      const reachable=()=>work.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.height>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      if(app==='accounting')await work.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await reachable(),'primary action above the dock at '+w+'x'+h);
      const mode=p.locator('#mkWork .mk-view');
      for(const expanded of ['false','true']){
        await mode.tap();
        assert.equal(await mode.getAttribute('aria-expanded'),expanded);
        assert.ok(await reachable(),'primary action remains reachable when changing modes');
      }
      const page=brief.locator('.wf-smart-page:not([aria-current=page])').first();
      const expected=await page.getAttribute('aria-controls');
      await page.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await page.tap();
      assert.equal(await p.locator('#mkWork .wf-greeting-flip').getAttribute('data-smart-face'),expected);
      await scroll(p,150);
      const top=await brief.boundingBox(),nav=await header.boundingBox();
      assert.ok(Math.abs(top.y+await p.evaluate(()=>scrollY)-initial.y)<2,'card travels with content');
      assert.ok(Math.abs(nav.y)<2&&nav.height>40&&Math.abs(initial.height-top.height)<2,JSON.stringify(nav));
      assert.ok(initial.y>=nav.y+nav.height-1,'first card starts beneath toolbar');
      await scroll(p,100000);
      const end=await brief.boundingBox();
      assert.ok(Math.abs((await header.boundingBox()).y-nav.y)<1);
      assert.equal(await header.evaluate(nav=>{
        const menu=nav.querySelector('#desktopSidebarToggle'),b=menu.getBoundingClientRect();
        return menu.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      }),true,'the pinned menu receives the touch');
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
    // The accounting brief follows the launch controls. Measure its real
    // position so the entire face leaves the viewport at every text size.
    const cardTop=await card.evaluate(el=>scrollY+el.getBoundingClientRect().top);
    const cardBottom=await card.evaluate(el=>scrollY+el.getBoundingClientRect().bottom);
    await scroll(p,cardBottom+80);
    await p.waitForFunction(()=>document.querySelector('#mkBriefCard').getBoundingClientRect().bottom<0);
    // Playwright's virtual frames can finish before the browser delivers
    // IntersectionObserver. Synchronize with visibility before advancing time.
    const visibility=visible=>card.locator('.wf-greeting-faces').evaluate((target,visible)=>new Promise((resolve,reject)=>{
      const observer=new IntersectionObserver(entries=>{
        if(entries.at(-1).isIntersecting!==visible)return;
        observer.disconnect();clearTimeout(limit);resolve();
      });
      const limit=setTimeout(()=>{observer.disconnect();reject(Error('No card visibility change'));},5000);
      observer.observe(target);
    }),visible);
    await visibility(false);
    const before=await active();
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.equal(await active(),before);
    assert.equal(await play.getAttribute('data-autoplay'),'true');
    await scroll(p,Math.max(0,cardTop-100));
    await visibility(true);
    await p.clock.fastForward(prefs.interval*1000+500);
    assert.notEqual(await active(),before);
    await play.tap();
    await play.evaluate(button=>button.blur());
    await p.clock.runFor(300);
    await scroll(p,cardBottom+80);
    await visibility(false);
    await scroll(p,Math.max(0,cardTop-100));
    await visibility(true);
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
    const center=()=>card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await center();
    const prefs=await p.evaluate(()=>WFSmartCardSettings.current());
    assert.equal(await playing(),'true');
    await play.tap();
    assert.equal(await playing(),'false');
    await p.reload();
    await home(p,app,routes);
    await center();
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
    // Read touch coordinates only after the controls are above the fixed dock.
    await scroll(p,await pages.first().evaluate(b=>scrollY+b.getBoundingClientRect().top-innerHeight/2));
    assert.ok(await pages.evaluateAll(list=>list.every(b=>{
      const r=b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })));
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
    const blocked=app==='accounting'?'add-product':'select-invoice-type';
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
    await create.locator('header button').tap();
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
      if(id===blocked)await create.locator('[data-quick-route="'+id+'"]').tap();
      await p.locator('#page-'+id+'.active').waitFor();
      if(app==='accounting'&&['companies','invoices','reports'].includes(id)){
        await dock.locator('[data-wow-route=dashboard]').waitFor();
        assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-wow-route'),id);
        assert.ok(await dock.locator('#wowJump').isHidden());
      }else assert.equal(await p.locator('#wowHomeDock:visible,#bottomNav:visible,#wfContextNav:visible').count(),0,id);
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
    // Issue the session at the test time. Rewinding a live session invalidates it.
    await p.clock.setFixedTime(new Date('2026-12-18T08:25:00Z'));
    // Use a local owner to show both business shortcuts. Chat has its own app.
    await p.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
      name:'Demo',username:'demo_account',password:'Local-Owner-Test-657'
    }));
    await tools.waitFor();
    const expected=app==='accounting'?['cashboxes','manufacturing']:['select-invoice-type','cart'];
    const shown=tools.locator(':scope > button:visible');
    await shown.nth(1).waitFor();
    assert.deepEqual(await shown.evaluateAll(items=>items.map(b=>b.dataset.quickRoute)),expected);
    assert.equal(await tools.locator('#wfMarkChatButton').isVisible(),false);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    const prayer=brief.locator('.wf-smart-page[aria-controls=wfPrayer]');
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
      const beside=app==='showroom'&&width>=820&&face.width<width*.6;
      if(beside)assert.ok(Math.abs(initial.y-face.y)<2&&
        (initial.x>=face.x+face.width||face.x>=initial.x+initial.width));
      else if(app==='accounting'){
        const cards=await card.locator('#wfTurkeyCalendar:visible,#wfFairCard:visible').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().bottom));
        const last=Math.max(face.y+face.height,...cards);
        assert.ok(initial.y>=last-1&&initial.y<=last+12,JSON.stringify({initial,last}));
      }else assert.ok(initial.y>=face.y+face.height&&initial.y<=face.y+face.height+12);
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
        assert.ok(Math.abs(row.y+offset-initial.y)<2&&(beside?Math.abs(box.y-row.y)<2:box.y+box.height<=row.y));
        if(y!==100000){
          const dock=await p.locator('#wowHomeDock').boundingBox();
          const header=await p.locator('nav.navbar').boundingBox();
          if(row.y+row.height>dock.y||row.y<(header?.height||0))await scroll(p,initial.y-(header?.height||0)-12);
          assert.ok(await front(),'shortcut touch surface at '+width+' / '+y);
        }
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

async function seedAttention(){
  const day=WOWStatementCore.today();
  const date=n=>new Date(Date.parse(day+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  const companies=[{id:'client',name:'تجربة واو'},{id:'client2',name:'عميل تجريبي'}];
  const bill=(id,n,extra={})=>({id,companyId:'client',invNo:id,regDate:date(-50),grandTotal:110,currency:'USD',deliveryDate:date(n),...extra});
  const invoices=[bill('D1',-12,{paymentDueDate:date(-8)}),bill('D2',-10,{paymentDueDate:date(0)}),bill('D3',-2),bill('D4',-1),bill('D5',-1),
    bill('Today',0,{dueDate:date(3)}),bill('Finished',-3,{delivered:true,dueDate:date(-1),companyId:'client2'}),
    bill('Void',-7,{cancelled:true,paymentDueDate:date(-4)}),bill('Later',3),bill('Missing',1,{deliveryDate:'',dueDate:''})];
  const payments=[{id:'pay',invoiceId:'D1',companyId:'client',date:day,currency:'USD',amountUSD:20},
    {id:'settled',invoiceId:'Finished',companyId:'client2',date:day,currency:'USD',amountUSD:110}];
  // A delayed refresh can read the fixture between individual invoice writes.
  // Seed the isolated browser database atomically before exposing the rows in memory.
  const records={companies,invoices,payments},connection=await initDB();
  await new Promise((resolve,reject)=>{
    const tx=connection.transaction(Object.keys(records),'readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||new Error('Unable to seed reminder records'));
    for(const [store,rows] of Object.entries(records)){
      const target=tx.objectStore(store);
      for(const row of rows)target.put(row);
    }
  });
  Object.assign(S,records);
  window.dispatchEvent(new Event('wf-cloud-session-change'));
}
for(const [engine,app,width,routes] of apps){
  test(app+' shows only verified late orders and due balances, refreshes offline and respects grants',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await p.locator('.mk-attention').count(),0);
    await p.evaluate(seedAttention);
    const late=p.locator('[data-alert=late]'),due=p.locator('[data-alert=dueNow]'),queue=p.locator('#mkFollowUp');
    await due.waitFor();
    assert.equal(await late.locator('bdi').textContent(),'5');
    assert.equal(await p.locator('.mk-alert .mk-signal[aria-hidden=true] svg').count(),2);
    assert.ok(await late.locator('.mk-accent').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)<0.001));
    assert.match(await due.locator('bdi').textContent(),/\b200\.00\b/);
    await late.tap();
    assert.equal(await queue.locator('.mk-entry').count(),5);
    assert.equal(await queue.locator('.mk-priority').count(),2);
    assert.equal(await queue.locator('h2').innerText(),'طلبيات متأخرة');
    await queue.locator('.mk-find').fill('D3');
    assert.equal(await queue.locator('.mk-entry').count(),1);
    await due.tap();
    assert.equal(await queue.locator('.mk-find').inputValue(),'');
    assert.equal(await queue.locator('h2').innerText(),'مبالغ مستحقة');
    assert.equal(await queue.locator('.mk-entry').count(),2);
    assert.match(await queue.locator('.mk-entry').first().textContent(),/90\.00/);
    assert.match(await queue.locator('.mk-entry').last().textContent(),/مستحق اليوم/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.evaluate(()=>{
      S.payments.push({id:'credit',companyId:'client',currency:'USD',amountUSD:15,date:WOWStatementCore.today()});
      dispatchEvent(new Event('wf-cloud-session-change'));
    });
    assert.equal(await due.locator('bdi').textContent(),'راجع الكشف');
    assert.equal(await queue.locator('.mk-entry .mk-primary').count(),0);
    await p.evaluate(()=>{
      S.payments.pop();
      S.payments.push({id:'d1-rest',companyId:'client',invoiceId:'D1',date:WOWStatementCore.today(),amountUSD:90},
        {id:'d2-rest',companyId:'client',invoiceId:'D2',date:WOWStatementCore.today(),amountUSD:110});
      dispatchEvent(new Event('wf-cloud-data-change'));
    });
    assert.equal(await due.count(),0);
    assert.equal(await late.count(),1);
    await p.evaluate(()=>{
      S.payments.length-=2;
      const access=WFAccountAccess,original=access.can;
      access.can=id=>id!=='payments.view'&&original.call(access,id);
      dispatchEvent(new Event('wf-account-access-change'));
    });
    assert.equal(await due.count(),0);
    assert.equal(await queue.locator('[data-mk-mode=dueNow]').count(),0);
    assert.equal(await late.count(),1);
    await p.evaluate(()=>{
      for(const inv of S.invoices)inv.delivered=true;
      dispatchEvent(new Event('wf-cloud-session-change'));
    });
    assert.equal(await p.locator('.mk-attention').count(),0);
    assert.deepEqual(errors,[]);
  });
}

for(const [engine,app,width,routes] of apps){
  test(app+' saves independent delivery and payment dates offline and clears each reminder at the right time',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await home(p,app,routes);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    const start=async()=>p.evaluate(async()=>{
      await dbPut('products',{id:'sku',name:'Table',priceA:160,priceB:140,barcode:'900'});
      await dbPut('companies',{id:'org',name:'Test Client',type:'external'});
      S.companies=await dbGetAll('companies'); S.products=await dbGetAll('products');
      selectInvTypeAndContinue('external');
      document.getElementById('invCoSel').value='org';onCoSelect();S.invTier='A';S.kdvEnabled=false;
      addItemToInv(S.products[0]);document.getElementById('sumDeposit').value='20';
      return WOWStatementCore.today();
    });
    const day=await start();
    const delivery=p.locator('#invDeliveryDate'),payment=p.locator('#invPaymentDueDate');
    await delivery.waitFor();
    assert.equal(await delivery.inputValue(),'');
    assert.equal(await payment.inputValue(),'');
    const prev=new Date(Date.parse(day+'T00:00:00Z')-864e5).toISOString().slice(0,10);
    await p.locator('#invRegDate').fill(prev);
    await delivery.fill(prev);await payment.fill(day);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.evaluate(()=>Promise.all([saveInvoice(),saveInvoice()]));
    assert.deepEqual(await p.evaluate(async()=>(await dbGetAll('invoices')).map(i=>[i.deliveryDate,i.paymentDueDate,i.loadDate])),[[prev,day,day]]);
    await p.evaluate(()=>showPage('dashboard'));
    const due=p.locator('[data-alert=dueNow]'),late=p.locator('[data-alert=late]');
    await due.waitFor();assert.match(await due.innerText(),/140\.00/);
    assert.equal(await late.count(),1);
    await p.evaluate(()=>editInv(S.invoices[0].id));
    await p.waitForFunction(d=>document.getElementById('invPaymentDueDate').value===d,day);
    assert.equal(await delivery.inputValue(),prev);
    await payment.fill('');
    await p.evaluate(()=>saveInvoice());
    assert.equal(await p.evaluate(async()=>(await dbGetAll('invoices'))[0].paymentDueDate),'');
    await p.evaluate(()=>showPage('dashboard'));
    await late.waitFor();assert.equal(await due.count(),0);
    await p.evaluate(()=>selectInvTypeAndContinue('external'));
    assert.equal(await delivery.inputValue(),'');
    assert.equal(await payment.inputValue(),'');
    assert.deepEqual(errors,[]);
  });
}

// The design workspaces are exclusive to the main application. Check the
// registration and the routing boundary as well as the buttons on screen.
for(const [engine,app,width] of [...apps,[chromium,'chat',390],[webkit,'',820]]){
  test((app||'Mark')+' isolates design tools while preserving the production workflow',async t=>{
    const {p,errors}=await open(t,engine,app,width);
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    await p.waitForFunction(()=>window.WFAccountAccess&&window.WFBusinessRoutes);
    await p.context().setOffline(true);
    await p.emulateMedia({reducedMotion:'reduce'});
    const routes=['cad','mark-designer'];
    const flags=await p.evaluate(routes=>routes.map(id=>[
      WFBusinessRoutes.directory(id),WFAccountAccess.canRoute(id),WFAccountAccess.canRoute('#'+id),
      !!document.getElementById('page-'+id)
    ]),routes);
    assert.deepEqual(flags,routes.map(()=>[!app,!app,!app,!app]));
    if(app){
      const denied=await p.evaluate(()=>{
        const result=[];
        for(const id of ['cad','mark-designer','mark-designer-collection','smart-studio']){
          if(WFAccountAccess.can('@route:'+id))result.push('permitted:'+id);
          if(window.WFBusinessApp&&WFBusinessRoutes.initial(id)===id)result.push('initial:'+id);
          showPage(id);
          if(getCurrentPage()===id)result.push('opened:'+id);
        }
        return result;
      });
      assert.deepEqual(denied,[]);
      await p.evaluate(()=>{location.hash='mark-designer-collection';});
      await p.waitForTimeout(120);
      assert.equal(await p.locator('#page-mark-designer,#page-cad,iframe[src*="mark-designer/web/index"]').count(),0);
      if(app!=='chat'){
        await p.evaluate(()=>showPage('dashboard'));
        await p.locator('#mkWork').waitFor();
        if(app==='accounting'){
          await p.locator('#mkWork [data-tab=factory]').tap();
          await p.locator('#mkWork .mk-production').waitFor();
          assert.deepEqual(await p.evaluate(()=>['manufacturing','product-costs','workflows'].map(id=>WFAccountAccess.canRoute(id))),[true,true,true]);
        }
        assert.equal(await p.locator('#mkWork [data-mk-route=cad],#mkWork [data-mk-route=mark-designer]').count(),0);
        assert.doesNotMatch(await p.locator('body').innerText(),/Mark CAD|Mark Designer|مارك كاد|مارك ديزاينر|التصميم والإنتاج|أزرق كاد/i);
      }
    }
    assert.deepEqual(errors,[]);
  });
}

for(const [engine,app,width,routes] of apps){
  test(app+' keeps the device theme bar in sync through color changes and default reset',async t=>{
    const {p,errors}=await open(t,engine,app,width,{reducedMotion:'reduce',colorScheme:'light'});
    await home(p,app,routes);
    const ocean=app==='showroom',color=ocean?'#427b94':'#181c3d';
    const expectChrome=async value=>p.waitForFunction(v=>
      document.querySelector('meta[name=theme-color]').content===v&&
      document.documentElement.style.getPropertyValue('--wf-mobile-chrome').trim()===v,value,{timeout:4000});
    await expectChrome(color);
    await p.evaluate(()=>showPage('settings'));
    await p.locator('#wf-settings-tab-appearance').tap();
    const palette=p.locator('#stab-appearance .mk-palette');
    await palette.locator('label:has(input[value=forest])').tap();
    await expectChrome('#32634c');
    await palette.locator('.mk-reset-tone').tap();
    await expectChrome(color);
    assert.equal(await palette.locator('input:checked').inputValue(),ocean?'ocean':'management');
    await p.evaluate(()=>showPage('dashboard'));
    await home(p,app,routes);
    await p.reload();
    await home(p,app,routes);
    await expectChrome(color);
    await p.evaluate(()=>{document.documentElement.dataset.theme='dark'});
    await expectChrome('#112532');
    assert.equal(await p.locator('#mkWork .mk-palette').count(),0);
    assert.deepEqual(errors,[]);
  });
}

test('showroom keeps composed searches intact during data refresh and stops at the first extra match',async t=>{
  const {p,errors}=await open(t,chromium,'showroom',360,{reducedMotion:'reduce'});
  await home(p,'showroom',apps[0][3]);
  const field=p.locator('#mkWork .mk-stock .mk-find');
  const rows=p.locator('#mkWork .mk-stock .mk-entry');
  const cdp=await p.context().newCDPSession(p);
  await p.evaluate(()=>{
    S.products=Array.from({length:150},(_,i)=>({name:'Series '+i,id:'p'+i,code:'Series'+i,priceA:11}));
    window.dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['products']}}));
  });
  await rows.first().waitFor();
  assert.equal(await rows.count(),5);
  await p.evaluate(()=>{
    const original=window.WOWBusinessFilter;
    window.searchVisits=0;
    window.WOWBusinessFilter=(kind,query)=>{
      const predicate=original?.(kind,query);
      return product=>{window.searchVisits++;return predicate?predicate(product):product.name.toLowerCase().includes(query);};
    };
  });
  await field.fill('series');
  assert.equal(await p.evaluate(()=>window.searchVisits),6);
  await p.locator('#mkWork .mk-stock .mk-list > button').tap();
  assert.equal(await rows.count(),17);
  assert.equal(new Set(await rows.locator('.mk-details bdi').allTextContents()).size,17);
  await field.fill('Series149');
  assert.equal(await rows.count(),1);
  assert.match(await rows.first().innerText(),/Series 149/);
  for(const [pre,post] of [['zhong','中'],['ah','أه'],['na','नम']]){
    await field.fill('');await field.focus();
    await field.evaluate(el=>{window.compositionField=el;});
    await cdp.send('Input.imeSetComposition',{text:pre,selectionStart:pre.length,selectionEnd:pre.length});
    await p.evaluate(()=>{
      dispatchEvent(new Event('wf-cloud-session-change'));
      for(let i=0;i<3;i++)dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['products']}}));
    });
    assert.ok(await field.evaluate(el=>el===window.compositionField));
    await cdp.send('Input.insertText',{text:post});
    await p.waitForFunction(()=>!window.compositionField.isConnected);
    assert.equal(await field.inputValue(),post);
    assert.ok(await field.evaluate(el=>el===document.activeElement));
  }
  await field.evaluate(el=>{
    window.beforeRecheck=el;
    el.dispatchEvent(new CompositionEvent('compositionstart'));
    dispatchEvent(new Event('wf-account-access-change'));
  });
  await p.waitForFunction(()=>!window.beforeRecheck.isConnected);
  assert.deepEqual(errors,[]);
});

const toolbarState=mode=>mode.evaluate(el=>{
  const {x,y,width,height}=el.getBoundingClientRect();
  const welcome=document.querySelector('#wfHomeSection-welcome')?.getBoundingClientRect();
  return {box:[x,y,width,height],active:el.matches(':active'),count:window.toggleCount,
    scroll:scrollY,maxScroll:document.scrollingElement.scrollHeight-innerHeight,
    briefEnd:welcome?.bottom+scrollY,
    glyph:getComputedStyle(el.querySelector('.mk-glyph')).transform,expanded:el.getAttribute('aria-expanded')};
});
function checkBriefToggle(before,after){
  assert.deepEqual(after.box.slice(2),before.box.slice(2));
  assert.equal(after.box[0],before.box[0]);
  // The brief changes document height. Preserve the button in the viewport
  // unless the browser reaches its scroll limit, typically zero on first fold.
  const shift=after.briefEnd-before.briefEnd;
  assert.ok(shift*(after.expanded==='true'?1:-1)>0);
  const requested=before.scroll+shift;
  const clamped=Math.max(0,Math.min(requested,after.maxScroll));
  assert.ok(Math.abs(after.scroll-clamped)<=1,JSON.stringify({before,after,clamped}));
  assert.ok(Math.abs(after.box[1]-before.box[1]-(requested-clamped))<=1,JSON.stringify({before,after}));
}

// WebKit has no CDP touch-cancel API. Exercise the same release geometry with native taps.
test('accounting keeps the toolbar target anchored after real WebKit taps',async t=>{
  const routes=apps.find(([,app])=>app==='accounting')[3];
  const {p,errors}=await open(t,webkit,'accounting',320,{isMobile:true,viewport:{width:320,height:568}});
  await home(p,'accounting',routes);
  const mode=p.locator('#mkWork .mk-view');
  await p.evaluate(()=>document.fonts.ready);
  await mode.scrollIntoViewIfNeeded();
  for(const reducedMotion of ['no-preference','reduce']){
    await p.emulateMedia({reducedMotion});
    for(const expanded of ['false','true']){
      const before=await toolbarState(mode);
      await mode.tap();
      const after=await toolbarState(mode);
      assert.equal(after.expanded,expanded);
      checkBriefToggle(before,after);
    }
  }
  assert.deepEqual(errors,[]);
});

for(const [,app,,routes] of apps)test(app+' keeps the toolbar target stable through interrupted presses and executes exactly once',async t=>{
  const {p,errors}=await open(t,chromium,app,320,{isMobile:true,viewport:{width:320,height:568}});
  await home(p,app,routes);
  const mode=p.locator('#mkWork .mk-view');
  await mode.scrollIntoViewIfNeeded();
  await mode.evaluate(el=>{
    window.toggleCount=0;
    el.addEventListener('click',()=>window.toggleCount++);
    for(const ancestor of document.getAnimations()){
      if(ancestor.effect?.target?.contains(el)&&ancestor.effect.getTiming().iterations===1)ancestor.finish();
    }
  });
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  const state=()=>toolbarState(mode);
  for(const reducedMotion of ['no-preference','reduce']){
    await p.emulateMedia({reducedMotion});
    for(const action of ['touchCancel','touchEnd','touchEnd']){
      const before=await state(),[x,y,width,height]=before.box;
      await touch('touchStart',{x:x+width/2,y:y+height/2});
      await p.waitForFunction(()=>document.querySelector('#mkWork .mk-view').hasAttribute('data-wf-pressed'));
      await mode.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='transform').forEach(a=>a.finish()));
      const held=await state();
      assert.deepEqual(held.box,before.box);
      assert.equal(held.count,before.count);
      assert.equal(held.glyph!=='none',reducedMotion==='no-preference');
      await touch(action);
      const after=await state();
      assert.equal(await mode.getAttribute('data-wf-pressed'),null);
      assert.ok(width>=44&&height>=44);
      if(app==='accounting'&&action==='touchEnd')checkBriefToggle(before,after);
      else assert.deepEqual(after.box,before.box);
      assert.equal(after.count,before.count+Number(action==='touchEnd'));
      assert.equal(after.expanded!==before.expanded,action==='touchEnd');
    }
  }
  assert.deepEqual(errors,[]);
});

for(const [engine,app,width,routes] of apps) test(app+' adapts invoice commands to five languages without splitting the row',async t=>{
  const {p,errors}=await open(t,engine,app,width,{reducedMotion:app==='showroom'?'reduce':'no-preference'});
  await home(p,app,routes);
  await p.evaluate(()=>{
    const company={id:'c',name:'Nicolas',type:'external'};
    const bill={id:'i',invNo:'A5000',companyId:'c',companyName:company.name,regDate:'2020-01-01',companyType:'external',currency:'USD',items:[],grandTotal:40,payments:[]};
    Object.assign(S,{companies:[company],invoices:[bill],invTabFilter:'all'});
    showPage('select-invoice-type');
  });
  await p.locator('.client-type-step-card:visible').first().tap();
  const commands=p.locator('#page-create-invoice .wf-invoice-primary-actions');
  await commands.waitFor();
  async function inspect(locator,expected,caseName){
    const buttons=await locator.evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect();
      const label=node.querySelector('[data-i18n]')||node;
      return {x:r.x,y:r.y,w:r.width,h:r.height,content:label.innerText.trim(),fits:node.scrollWidth<=node.clientWidth+1&&node.scrollHeight<=node.clientHeight+1&&r.left>=0&&r.right<=innerWidth+1};
    }));
    const context=caseName+' '+JSON.stringify(buttons);
    assert.equal(buttons.length,expected,context);
    assert.ok(buttons.every(b=>b.w>=44&&b.h>=44&&b.fits&&b.content&&Math.abs(b.y-buttons[0].y)<2),context);
    const row=buttons.sort((a,b)=>a.x-b.x);
    assert.ok(row.slice(1).every((b,i)=>b.x>=row[i].x+row[i].w),context);
  }
  for(const lang of ['ar','tr','en','fr','ru']){
    await p.evaluate(l=>{setLang(l);document.documentElement.dataset.theme=['fr','ru'].includes(l)?'dark':'light'},lang);
    await p.evaluate(()=>document.fonts.ready);
    for(const [w,h] of [[320,568],[390,844],[412,915],[740,360],[820,1024],[1366,768]]){
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      await inspect(commands.locator('button:visible'),3,lang+w);
    }
  }
  await p.setViewportSize({width:320,height:640});
  await commands.locator('button[onclick="saveInvoice()"]').focus();
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('onclick')),'previewInvoice()');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'shareMainBtn');
  await p.evaluate(()=>{showPage('invoices');renderInvList()});
  const card=p.locator('#invListContainer .wow-invoice-shortcuts').first();
  await card.waitFor();
  await inspect(card.locator('button:visible'),2,'card');
  await p.locator('#wfPackageLabelsOpen').tap();
  const chooser=p.locator('.wf-package-chooser-title');
  await chooser.waitFor();
  assert.ok((await chooser.boundingBox()).height>=44);
  const initial=await chooser.evaluate(s=>s.parentElement.open);
  await chooser.tap();
  assert.equal(await chooser.evaluate(s=>s.parentElement.open),!initial);
  await chooser.focus();
  await p.keyboard.press('Enter');
  assert.equal(await chooser.evaluate(s=>s.parentElement.open),initial);
  assert.deepEqual(errors,[]);
});

for (const [engine,app,width,routes] of apps) test(app+' smart deck previews adjacent content, respects cancellation, RTL and reduced motion',async t=>{
  const {p,errors}=await open(t,engine,app,width);
  await home(p,app,routes);
  const card=p.locator('#mkBriefCard'),track=card.locator('.wf-greeting-faces');
  const pages=card.locator('.wf-smart-page');
  const ids=await pages.evaluateAll(list=>list.map(b=>b.getAttribute('aria-controls')));
  const current=()=>card.locator('[aria-current=page]').getAttribute('aria-controls');
  const surface=()=>card.boundingBox();
  const down=async(type,x,y,stamp=0)=>track.evaluate((node,[type,x,y,stamp])=>{
    const e=new PointerEvent(type,{bubbles:true,pointerId:54,isPrimary:true,pointerType:'touch',clientX:x,clientY:y});
    Object.defineProperty(e,'timeStamp',{value:stamp});
    node.dispatchEvent(e);
  },[type,x,y,stamp]);
  await pages.nth(1).tap();
  await p.clock.runFor(260);
  const origin=await surface();
  await down('pointerdown',146,160);
  await down('pointermove',238,161,55);
  await p.clock.runFor(32);
  const view=await track.evaluate(el=>[...el.children].filter(n=>getComputedStyle(n).visibility==='visible').map(n=>[n.id,n.inert,n.getBoundingClientRect().x-el.getBoundingClientRect().x]));
  assert.equal(view.length,2,JSON.stringify(view));
  assert(view.some(([id,inert])=>id===ids[2]&&inert));
  assert(view.some(item=>item[2]>80)&&view.some(item=>item[2]<-150),JSON.stringify(view));
  assert.equal(await current(),ids[1]);
  await down('pointercancel',238,161,100);
  await p.waitForFunction(()=>!document.querySelector('#mkBriefCard [data-smart-leaving]'));
  assert.equal(await current(),ids[1]);
  for (const [dx,dy,index] of [[70,3,2],[-80,1,1],[24,86,1],[-9,1,1]]) {
    await down('pointerdown',140,150);
    await down('pointermove',140+dx,150+dy,115);
    await p.clock.runFor(28);
    await down('pointerup',140+dx,150+dy,190);
    assert.equal(await current(),ids[index]);
    const box=await surface();
    assert(Math.abs(origin.y-box.y)<1&&Math.abs(origin.height-box.height)<1,'stable card bounds');
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.clock.runFor(100);
  await down('pointerdown',160,155);
  await down('pointermove',70,156,50);
  await p.clock.runFor(35);
  assert.equal(await track.locator('[data-smart-leaving]').count(),0);
  await down('pointerup',70,156,90);
  assert.equal(await current(),ids[0]);
  assert.equal(await track.locator('[aria-hidden=false]:not([inert])').count(),1);
  await p.setViewportSize({width:620,height:820});
  const next=card.locator('.mk-deck-arrow[data-step="1"]');
  await next.tap();
  assert.equal(await current(),ids[1]);
  assert.equal(await card.locator('.mk-deck-arrow').count(),2);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' offline accounting cards reconcile bank receipts and open the right customer',async t=>{
 const {p,errors}=await open(t,engine,'accounting',360,{reducedMotion:'reduce'});
 await p.locator('#mkBriefCard').waitFor();
 await p.waitForFunction(()=>!!window.WOWStatementCore && typeof S!=='undefined');
 await p.locator('#wfStartupCover').waitFor({state:'hidden'});
 await p.context().setOffline(true);
 await p.evaluate(()=>{
   const day=WOWStatementCore.today();
   S.companies=[{id:'first',name:'First'},{id:'peer',name:'Second'}];
   S.invoices=[{id:'i',companyId:'peer',invNo:'A-42',regDate:day,grandTotal:70,currency:'USD'}];
   S.payments=[{id:'p',companyId:'peer',invoiceId:'i',date:day,currency:'USD',amountUSD:88.75,method:'bank'}];
   window.dispatchEvent(new Event('wf-cloud-session-change'));
 });
 const queue=p.locator('#mkWork .mk-queue'),card=p.locator('#mkWork .mk-metric');
 await queue.locator('[data-mk-mode=receipts]').waitFor();
 await queue.locator('input').fill('unmatched');
 for(const [index,mode,value] of [[1,'receipts','88.75'],[3,'credits','18.75']]){
   await card.nth(index).tap();
   assert.equal(await queue.locator('input').inputValue(),'');
   assert.equal(await queue.locator('[aria-pressed=true]').getAttribute('data-mk-mode'),mode);
   assert((await queue.locator('.mk-details').textContent()).includes('Second'));
   assert((await queue.locator('.mk-amount').textContent()).includes(value));
   assert((await card.nth(index).textContent()).includes(value));
 }
 await queue.locator('.mk-entry button').tap();
 await p.locator('#wfsaClient').waitFor();
 assert.equal(await p.locator('#wfsaClient').inputValue(),'peer');
 assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' keeps the sign-in action visible before business preferences load',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:620},hasTouch:true,reducedMotion:'reduce'});
  await page.route('**/*',route=>route.abort());
  await page.setContent('<!doctype html><html lang="ar" dir="rtl" data-mark-app="showroom"><body><div id="wfAccountLock" data-entry-layout="mobile"><button class="wf-account-login-submit">دخول</button></div></body></html>');
  // Only styles available in the startup pack, before the home page mounts.
  for(const file of ['accounts-access.css','chat/brand.css','chat/access.css','modules/business-apps/apps.css']){
    await page.addStyleTag({path:path.join(base,file)});
  }
  for(const [app,colour] of [['showroom','rgb(66, 123, 148)'],['accounting','rgb(24, 28, 61)']]){
    for(const theme of ['light','dark']){
      const bg=await page.evaluate(({app,theme})=>{
        const html=document.documentElement;
        html.dataset.markApp=app;html.dataset.theme=theme;
        return getComputedStyle(document.querySelector('.wf-account-login-submit')).backgroundColor;
      },{app,theme});
      assert.equal(bg,colour,app+' '+theme+' before tone hydration');
    }
  }
});
