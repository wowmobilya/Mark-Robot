'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs/promises');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
const origin='https://calendar-fixture.invalid';
const output=process.env.CALENDAR_SCREENSHOTS_DIR;

for(const engine of [chromium,webkit])test(engine.name()+' accounting home opens the holiday shown on its card',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:640},hasTouch:true,isMobile:true,
    locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    const fixture=process.env.CALENDAR_FIXTURE_ASSETS;
    if(fixture&&/^\/turkey-calendar\.(css|js)$/.test(url.pathname))
      return route.fulfill({path:path.join(fixture,path.basename(file))});
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.addInitScript(()=>localStorage.setItem('wf.holidays.country.v1','TR'));
  await page.clock.setFixedTime(new Date('2026-12-19T10:00:00Z'));
  await page.goto(origin+'/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>{
    setLang('ar');document.documentElement.dataset.theme='light';
  });
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('.wf-smart-page[aria-controls=wfBriefCalendar]').tap();
  const home=page.locator('#wfTurkeyCalendar'),calendar=page.locator('#page-holidays.active');
  const selectedYear=calendar.locator('.wf-calendar-settings select').last();
  const target=calendar.locator('li[data-holiday-target]');
  const shot=async name=>{
    if(!output)return;
    await fs.mkdir(output,{recursive:true});
    await page.screenshot({path:path.join(output,engine.name()+'-'+name+'.png')});
  };
  const back=async()=>{
    await calendar.locator('.sct-back-btn').tap();
    await home.waitFor();
  };
  const verifyStamp=async(date,days,locale)=>{
    const expected=await page.evaluate(({days,locale})=>new Intl.RelativeTimeFormat(locale,
      {numberingSystem:'latn',numeric:'auto'}).format(days,'day'),{days,locale});
    assert.equal(await calendar.locator('.wf-calendar-target-when').count(),1);
    assert.equal(await target.locator('.wf-calendar-target-when').textContent(),expected);
    assert.equal(await target.locator('.wf-calendar-target-year').textContent(),date.slice(0,4));
    assert.equal((await target.locator('time').textContent()).split(date.slice(0,4)).length,2);
    assert.ok(await target.locator('.wf-calendar-target-date').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  };
  const reveal=async(date,key,keyboard=false)=>{
    if(keyboard)await home.press('Enter');else await home.tap();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await shot(key);
    assert.equal(await calendar.count(),1,'Calendar must be the active route');
    assert.equal(await selectedYear.inputValue(),date.slice(0,4),key+' year');
    assert.equal(await target.count(),1,key+' selected day');
    assert.equal(await target.locator('time').getAttribute('datetime'),date);
    await page.waitForFunction(()=>{
      const day=document.querySelector('#page-holidays.active li[data-holiday-target]');
      if(!day)return false;
      const box=day.getBoundingClientRect();
      return box.top>=0&&box.bottom<=innerHeight+1&&day.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    });
    await shot(key+'-visible');
  };
  for(const [date,expected] of [['2026-12-19','2027-01-01'],['2026-12-31','2027-01-01'],['2026-08-29','2026-08-30'],['2026-08-30','2026-08-30']]){
    await page.clock.setFixedTime(new Date(date+'T10:00:00Z'));
    await page.evaluate(day=>{
      document.documentElement.dataset.theme=day.includes('31')?'dark':'light';
      window.dispatchEvent(new Event('pageshow'));
    },date);
    await home.locator('time[datetime="'+date+'"]').waitFor({state:'attached'});
    await home.waitFor();
    await shot(date+'-home');
    if(date.startsWith('2026-12')){
      assert.match(await home.locator('.wf-calendar-next-name').textContent(),/رأس السنة/);
      const upcoming=home.locator('.wf-calendar-next-details small');
      await upcoming.waitFor({state:'visible'});
      assert.match(await upcoming.textContent(),/2027/);
    }
    if(date===expected){
      await home.locator('.wf-calendar-today').waitFor({state:'visible'});
      assert.match(await home.locator('.wf-calendar-today').textContent(),/يوم كامل/);
      // The public shell does not have the local celebration mode.
      if(await home.locator('.wf-calendar-holiday-label').count())assert.equal(await home.getAttribute('data-holiday-mode'),'full');
    }
    await reveal(expected,date);
    await verifyStamp(expected,date===expected?0:date==='2026-12-19'?13:1,'ar');
    if(date===expected)assert.equal(await target.getAttribute('aria-current'),'date');
    if(date.startsWith('2026-12')){
      await back();
      await reveal(expected,date+'-reopen',true);
      await calendar.locator('.wf-calendar-settings summary').tap();
      await selectedYear.selectOption('2026');
      assert.equal(await selectedYear.inputValue(),'2026');
      assert.equal(await target.count(),0);
      assert.equal(await calendar.locator('.wf-calendar-target-when').count(),0);
      await calendar.locator('time[datetime="2026-01-01"]').waitFor({state:'attached'});
      await shot(date+'-manual');
    }
    await back();
  }
  await page.clock.setFixedTime(new Date('2026-12-31T10:00:00Z'));
  for(const locale of ['en','tr','fr','ru']){
    await page.evaluate(lang=>{setLang(lang);window.dispatchEvent(new Event('pageshow'));},locale);
    await home.locator('time[datetime="2026-12-31"]').waitFor({state:'attached'});
    assert.match(await home.locator('.wf-calendar-next-details small').textContent(),/2027/);
    await reveal('2027-01-01',locale+'-new-year');
    await verifyStamp('2027-01-01',1,locale);
    await back();
  }
  assert.deepEqual(errors,[]);
});
