'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');

for(const engine of [chromium,webkit])test('Daily brief keeps stable touch targets, headings and live fair and calendar slides in '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:712,height:1067},hasTouch:true,locale:'ar',
    isMobile:true,reducedMotion:engine===webkit?'reduce':'no-preference',serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://brief.test'||r.request().method()!=='GET')return r.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return r.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return r.abort();
    try{await r.fulfill({path:file})}catch{await r.fulfill({status:404,body:''})}
  });
  await seen(page);
  await page.clock.setFixedTime(new Date('2026-12-24T10:30:00Z'));
  await page.goto('https://brief.test/accounting/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.locator('#mkWork').waitFor();
  const card=page.locator('#mkBriefCard'),track=card.locator('.wf-greeting-faces'),pager=card.locator('.wf-smart-pager');
  const active=()=>track.locator('[aria-hidden=false]:not([inert])').first().getAttribute('id');
  await page.context().setOffline(true);
  await card.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  if(await pager.locator('.wf-smart-playback').getAttribute('data-autoplay')==='true')await pager.locator('.wf-smart-playback').tap();
  await pager.locator('[aria-controls=wfGreetingRobot].wf-smart-page').tap();
  for(const [width,height] of [[320,760],[390,840],[712,1067],[1067,712],[1366,812]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const geometry=()=>page.evaluate(()=>{
      const nav=document.querySelector('nav.navbar'),bar=nav.getBoundingClientRect();
      const slide=document.querySelector('#mkBriefCard').getBoundingClientRect(),skin=getComputedStyle(nav);
      // Mobile WebKit reserves a simulated scrollbar for fixed positioning only.
      // Padding uses the same insets as the painted mast, plus 6px for its controls.
      const scrollbar=Math.abs(document.documentElement.clientWidth-bar.width);
      return {top:bar.top,height:bar.height,brief:slide.top,end:slide.bottom,scrollbar,
       aligned:scrollbar<=4&&Math.abs(slide.left-bar.left-parseFloat(skin.paddingLeft)+6)<=1+scrollbar&&
        Math.abs(bar.right-slide.right-parseFloat(skin.paddingRight)+6)<=1+scrollbar};
    });
    const initial=await geometry();
    assert.ok(initial.aligned&&initial.top===0&&Math.abs(initial.brief-initial.height)<=1,JSON.stringify({width,initial}));
    assert.equal(await page.locator('nav.navbar #wfAccountContext').count(),0);
    assert.ok(await page.locator('#desktopSidebarToggle').isVisible());
    assert.ok(await page.locator('#wfNotificationsButton').isVisible());
    const snap=async label=>{
     if(process.env.WF_BRIEF_SHOTS&&[390,712,1067].includes(width))
      await page.screenshot({path:path.join(process.env.WF_BRIEF_SHOTS,engine.name()+'-'+width+'-brief-'+label+'.png'),animations:'disabled'});
    };
    const atRadius=radius=>page.waitForFunction(value=>{
      const el=document.querySelector('nav.navbar'),cs=getComputedStyle(el,'::before');
      return ['none','normal'].includes(getComputedStyle(el,'::after').content)&&
        !el.style.getPropertyValue('--wf-scroll-progress')&&parseFloat(cs.borderBottomLeftRadius)===value&&parseFloat(cs.borderBottomRightRadius)===value;
    },radius,{timeout:2500});
    await atRadius(0);
    assert.ok(await page.locator('nav.navbar .wf-nav-wordmark>bdi').isHidden());
    assert.ok(await page.locator('#wfRobotTitle').evaluate(el=>el.getBoundingClientRect().width<=1));
    await snap('top');
    await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),initial.end+35);
    await page.waitForFunction(()=>document.querySelector('#mkBriefCard').getBoundingClientRect().bottom<0);
    const down=await geometry();
    assert.ok(Math.abs(down.top)<=down.scrollbar,JSON.stringify({width,down}));assert.equal(down.height,initial.height);
    await atRadius(17);await snap('scroll');
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await page.waitForFunction(()=>scrollY===0);
    await atRadius(0);assert.deepEqual(await geometry(),initial);
    const metrics=await card.evaluate(el=>{
      const q=sel=>el.querySelector(sel).getBoundingClientRect();
      const heading=q('#wfRobotTitle'),status=q('#wfRobotStatus'),date=q('.wf-brief-date'),btn=q('.wf-robot-report');
      const bounds=el.getBoundingClientRect();
      const controls=[...el.querySelectorAll('.wf-smart-pager button,.mk-today button,.wf-robot-report')]
        .map(b=>b.getBoundingClientRect()).filter(r=>r.width);
      return {width:bounds.width,overflow:el.scrollWidth-el.clientWidth,
        spacing:!date.height||(heading.width<=1||heading.bottom<=status.top+1)&&status.bottom<=date.top+1&&date.bottom<=btn.top+1,
        controls:controls.every(r=>r.width>=37&&r.height>=43&&r.left>=bounds.left-1&&r.right<=bounds.right+1),
        date:date.height};
    });
    assert.ok(metrics.overflow<=1&&metrics.controls&&metrics.spacing&&metrics.width>width*.8,JSON.stringify({width,metrics}));
    if(width>=712)assert.ok(metrics.date>0);
  }
  await page.setViewportSize({width:712,height:1067});
  await page.locator('#desktopSidebarToggle').tap();
  await page.locator('#wfSidebarBrand #wfAccountContext').tap();
  await page.locator('dialog.mk-activity-sheet[open] .mk-activity-exit').tap();
  await page.locator('dialog.mk-activity-sheet[open]').waitFor({state:'detached'});
  await page.locator('#wfSidebarClose').tap();
  await page.locator('#sidebar.open').waitFor({state:'detached'});
  const tabs=pager.locator('.wf-smart-page');
  const ids=await tabs.evaluateAll(list=>list.map(b=>b.getAttribute('aria-controls')));
  assert.deepEqual(ids,['greetingCard','tipCardStandalone','wfGreetingWeather','wfGreetingLogo','wfGreetingRobot','wfPrayer','wfBriefFairs','wfBriefCalendar']);
  assert.equal(await page.locator('#wfHomeSection-welcome > :is(#wfFairCard,#wfTurkeyCalendar)').count(),0);
  assert.equal(await track.locator('#wfBriefCalendar > #wfTurkeyCalendar').count(),1);
  assert.equal(await track.locator('#wfBriefFairs > #wfFairCard').count(),1);
  const startHeight=(await card.boundingBox()).height;
  const points=await tabs.evaluateAll(list=>list.map(b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}));
  for(const [i,id] of ids.entries()){
    await page.touchscreen.tap(...points[i]);
    assert.equal(await active(),id);
    assert.ok(Math.abs((await card.boundingBox()).height-startHeight)<1);
    assert.equal(await track.locator(':scope > [aria-hidden=false]:not([inert])').count(),1);
  }
  assert.match(await track.locator('.wf-calendar-next-name').textContent(),/رأس السنة/);
  await tabs.nth(6).tap();
  const fair=track.locator('#wfFairCard');
  assert.equal(await fair.getAttribute('data-event'),'iiff');
  assert.equal(await fair.locator('.wf-fair-digits .wf-fair-part').count(),4);
  await fair.tap();
  const sheet=page.locator('#wfFairSheet');
  await sheet.waitFor();
  assert.ok(await sheet.locator('[data-fair=iiff]').count()>0);
  await page.keyboard.press('Escape');
  await sheet.waitFor({state:'hidden'});
  await tabs.nth(1).tap();
  await pager.locator('.mk-deck-arrow[data-step="1"]').tap();
  assert.equal(await active(),ids[2]);
  await tabs.nth(4).tap();
  await card.locator('.mk-today [aria-controls=wfPrayer]').tap();
  assert.equal(await active(),'wfPrayer');
  await page.evaluate(()=>setLang('en'));
  await card.locator('.wf-brief-date[lang=en]').waitFor({state:'attached'});
  await page.evaluate(()=>{
    const prefs={...WFSmartCardSettings.current(),order:['wfBriefFairs','wfBriefCalendar','wfPrayer'],visible:['wfBriefFairs','wfPrayer'],initial:'wfBriefFairs',autoplay:false};
    dispatchEvent(new CustomEvent('wf-smart-card-change',{detail:{prefs,resetFace:true}}));
  });
  assert.equal(await active(),'wfBriefFairs');
  assert.equal(await tabs.count(),2);
  assert.equal(await tabs.first().getAttribute('title'),'Furniture fairs');
  await page.clock.setFixedTime(new Date('2099-06-10T10:30:00Z'));
  await page.evaluate(()=>dispatchEvent(new Event('pageshow')));
  await page.waitForFunction(()=>document.querySelector('.wf-greeting-flip').dataset.smartFace==='wfPrayer');
  assert.equal(await tabs.count(),1);
  await page.clock.setFixedTime(new Date('2026-12-24T10:30:00Z'));
  await page.evaluate(()=>dispatchEvent(new Event('pageshow')));
  assert.equal(await tabs.count(),2);
  assert.equal(await active(),'wfPrayer');
  assert.deepEqual(errors,[]);
});
