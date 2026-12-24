'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));

for(const engine of [chromium,webkit])test('Accounting dashboard touch and drawer · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ar',
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/accounting/');
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  const factory=p.locator('.mk-tabs [data-tab=factory]');
  const daily=p.locator('.mk-tabs [data-tab=daily]');
  await factory.waitFor();
  await p.evaluate(()=>document.fonts.ready);
  // Events and the live brief precede the tabs. Bring the physical touch
  // point into view before sending raw coordinates through the browser.
  await factory.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await settle(p);
  if(engine===chromium){
    const session=await p.context().newCDPSession(p);
    const r=await factory.boundingBox();
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
    const stillConnected=await factory.evaluate(async button=>{
      dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices']}}));
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
      return button.isConnected;
    });
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(stillConnected);
  }else await factory.tap();
  await p.locator('.mk-tabs [data-tab=factory][aria-pressed=true]').waitFor();
  await daily.tap();
  await factory.tap();
  await daily.tap();
  await p.locator('.mk-tabs [data-tab=daily][aria-pressed=true]').waitFor();
  assert.ok(await daily.evaluate(b=>b===document.activeElement));
  await p.locator('#desktopSidebarToggle').tap();
  await p.locator('#sidebar.open [data-wf-section=home] .wf-group-toggle[aria-expanded=false]').waitFor();
  assert.equal(await p.locator('#sidebar.open .wf-group-toggle[aria-expanded=true]').count(),0);
  const last=p.locator('#sidebar .wf-group-toggle:visible').last();
  await last.tap();
  await settle(p);
  assert.equal(await last.getAttribute('aria-expanded'),'true');
  const first=last.locator('..').locator('.nav-item:visible').first();
  await first.scrollIntoViewIfNeeded();
  assert.ok(await first.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }));
  await p.locator('#wfSidebarClose').tap();
  for(const [width,height,lang,scale] of [[320,568,'ar',100],[375,840,'en',200],[768,1024,'tr',125],[1280,760,'fr',100],[1920,1080,'ru',100]]){
    await p.setViewportSize({width,height});
    await p.evaluate(([lang,scale])=>{
      setLang(lang);
      document.documentElement.style.fontSize=scale+'%';
      document.documentElement.dataset.theme=lang==='en'?'dark':'light';
    },[lang,scale]);
    await daily.waitFor();
    await p.evaluate(()=>document.fonts.ready);
    await settle(p);
    const fit=await p.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const tabs=rect('.mk-tabs'),brief=rect('#mkBriefCard');
      return {
        fits:document.documentElement.scrollWidth<=innerWidth+1,
        ordered:brief.bottom<=tabs.top+1||tabs.right<=brief.left+1||brief.right<=tabs.left+1,
        touch:[...document.querySelectorAll('.mk-tabs button,#wowHomeDock button')].filter(b=>b.offsetWidth)
          .every(b=>b.offsetWidth>=44&&b.offsetHeight>=44),
        stable:!matchMedia('(prefers-reduced-motion:reduce)').matches||
          getComputedStyle(document.querySelector('.mk-tabs'),'::after').content==='none'
      };
    });
    assert.ok(Object.values(fit).every(Boolean),JSON.stringify({width,lang,fit}));
  }
  assert.deepEqual(errors,[]);
});
