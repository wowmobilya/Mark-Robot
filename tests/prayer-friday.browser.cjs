const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('the Arabic smart card fits five actual prayer times at 320px and opens the Friday section',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'});
  await page.route('https://prayer-friday.test/',route=>route.fulfill({contentType:'text/html',body:`<html lang="ar" dir="rtl">
    <meta name="viewport" content="width=device-width"><style>
      :root{--card:#fff;--text:#172e38;--text2:#49606c;--border:#bbcbce;--brand-primary:#3f7c94;--wash:#eaf3f7;color-scheme:light;font:16px Tahoma,Arial,sans-serif}
      body{margin:12px;background:#f0f6f8}.page:not(.active){display:none}
    </style><nav id="wf-nav-main"></nav><main id="mainContent"><section id="page-dashboard" class="page active">
    <div class="wf-greeting-flip"><div class="wf-greeting-faces"></div><div class="wf-smart-pager" style="--wf-smart-pages:6">
    ${Array.from({length:6},(_,i)=>i===5?'<button class="wf-smart-page" aria-controls="wfPrayer" aria-current="page" aria-label="مواقيت الصلاة"></button>':'<button class="wf-smart-page"></button>').join('')}
    <button class="wf-smart-playback" aria-label="تشغيل"><svg viewBox="0 0 24 24" class="wf-smart-play-icon"><path d="M8 4l12 8-12 8z"/></svg></button></div></div>
    </section></main></html>`}));
  await page.goto('https://prayer-friday.test/');
  await page.clock.install({time:new Date('2026-12-04T07:00:00Z')});
  const config={lat:41.008,lon:28.978,method:'Turkey',school:'Shafi',mode:'off'};
  await page.evaluate(config=>{
    const root=document.documentElement;
    root.dataset.wfAccountState='ready';
    root.style.setProperty('--ui-accent','#3f7c94');
    window.actor='prayer-test';window.choices=[];
    window.WFAccountAccess={actor:()=>({id:actor}),canRoute:()=>true};
    window.WFAccountPolicy={permissionForRoute:id=>id==='prayer-times'?'reports.view':null};
    window.showPage=(id,pushHistory=true)=>{
      for(const section of document.querySelectorAll('.page'))section.classList.toggle('active',section.id==='page-'+id);
      if(pushHistory)history.pushState({page:id},'','#'+id);
    };
    window.WFFridaySources={forZone:zone=>zone==='Europe/Istanbul'?'TR':null};
    window.WFFridaySermon={open:location=>choices.push(location)};
    localStorage.setItem('wf.prayer.v1.'+JSON.stringify(['',actor]),JSON.stringify(config));
  },config);
  for(const file of ['operations-workspace.js','vendor/tz-lookup/tz.js','vendor/adhan/adhan.umd.min.js','country-picker.js','prayer-card.js']){
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  }
  for(const file of ['dashboard-visuals.css','prayer-card.css'])await page.addStyleTag({path:path.resolve(__dirname,'..',file)});
  const face=page.locator('#wfPrayer');
  const sermon=face.getByRole('button',{name:'خطبة الجمعة'});
  await face.evaluate(node=>{node.inert=false;node.setAttribute('aria-hidden','false');});
  const schedule=face.locator('.wf-prayer-home-times');
  assert.equal(await schedule.locator('time[datetime]').count(),5);
  assert.equal(await schedule.locator('.wf-prayer-home-icon svg').count(),5);
  assert.equal(await schedule.locator('[aria-current="time"] dt').innerText(),'الظهر');
  assert.equal(await schedule.locator('[aria-current="time"]').evaluate(tile=>getComputedStyle(tile).boxShadow),'none');
  const mosqueIcon=schedule.locator('[aria-current="time"] .wf-prayer-home-icon');
  assert.deepEqual(await mosqueIcon.evaluate(icon=>[getComputedStyle(icon).backgroundColor,getComputedStyle(icon).borderTopColor]),['rgb(46, 98, 120)','rgb(165, 220, 232)']);
  assert.equal(await schedule.locator('[aria-current="time"]').evaluate(tile=>getComputedStyle(tile).backgroundColor),
    await schedule.locator('div:not([aria-current])').first().evaluate(tile=>getComputedStyle(tile).backgroundColor));
  assert.ok(await face.evaluate(node=>{
    const bounds=node.getBoundingClientRect();
    return [...node.querySelectorAll('button:not([hidden]), .wf-prayer-home-times > div')].every(child=>{
      const box=child.getBoundingClientRect();
      return box.bottom<=bounds.bottom&&box.left>=bounds.left&&box.right<=bounds.right;
    });
  }));
  assert.deepEqual(await schedule.locator('time').evaluateAll(times=>times.map(time=>time.dateTime)),await page.evaluate(config=>{
    const method=adhan.CalculationMethod[config.method]();method.madhab=adhan.Madhab[config.school];
    const today=new adhan.PrayerTimes(new adhan.Coordinates(config.lat,config.lon),new Date(2026,11,4,12),method);
    return ['fajr','dhuhr','asr','maghrib','isha'].map(prayer=>today[prayer].toISOString());
  },config));
  await schedule.locator('time').first().click();
  assert.equal(await page.locator('#page-dashboard.active').count(),1);
  if(process.env.PRAYER_CARD_SCREENSHOT)await page.locator('.wf-greeting-flip').screenshot({path:process.env.PRAYER_CARD_SCREENSHOT});
  await sermon.click();
  assert.deepEqual(await page.evaluate(()=>choices),[{country:'TR',region:'إسطنبول',date:'2026-12-04'}]);
  assert.equal(await page.locator('.wf-prayer-settings').count(),0);
  const section=page.locator('#page-prayer-times');
  const launch=face.locator('#wfPrayerOpen');
  await launch.click();
  await section.locator('h1').waitFor();
  assert.equal(await section.getAttribute('dir'),'rtl');
  assert.equal(await section.locator('.wf-prayer-times dd').count(),5);
  assert.equal(await section.locator('dialog').count(),0);
  assert.equal(await section.locator('.wf-prayer-listen-now').isVisible(),true);
  assert.equal(await section.locator('.wf-prayer-page-options').evaluate(details=>details.open),false);
  assert.ok(await section.evaluate(node=>node.scrollWidth<=node.clientWidth));
  await section.locator('.wf-prayer-page-options > summary').click();
  await section.locator('.wf-prayer-place > summary').click();
  await section.locator('.wf-country-picker-trigger').click();
  const countryPicker=page.locator('#wfCountryPickerDialog');
  assert.equal(await countryPicker.isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await countryPicker.isVisible(),false);
  await section.getByRole('button',{name:'خطبة الجمعة',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>choices),Array(2).fill({country:'TR',region:'إسطنبول',date:'2026-12-04'}));
  await section.locator('.sct-back-btn').click();
  assert.equal(await launch.evaluate(node=>node===document.activeElement),true);
  const time=await page.evaluate(config=>{
    const today=new Date('2026-12-04T09:00:00Z');
    const m=adhan.CalculationMethod.Turkey();m.madhab=adhan.Madhab.Shafi;
    return new adhan.PrayerTimes(new adhan.Coordinates(config.lat,config.lon),today,m).dhuhr.getTime();
  },config);
  const highlight=()=>face.getAttribute('data-prayer-urgency');
  for(const [minutes,state,color] of [[25,'normal','#3f7c94'],[13,'near','#946017'],[4,'soon','#a94328']]){
    await page.clock.setSystemTime(time-minutes*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.equal(await highlight(),state);
    assert.equal(await face.evaluate(node=>getComputedStyle(node).getPropertyValue('--prayer-accent').trim()),color);
  }
  const countdown=face.locator('.wf-prayer-home-countdown');
  const clock=countdown.locator('bdi');
  assert.match(await countdown.innerText(),/اضبط موعد الجمعة في مسجدك/);
  assert.equal(await clock.isVisible(),false);
  await launch.click();
  await section.locator('.wf-prayer-page-options > summary').click();
  const mosqueTime=section.getByLabel('موعد صلاة الجمعة في مسجدك');
  await mosqueTime.fill('13:30');
  await section.locator('.btn-p').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wf.prayer.v1.'+JSON.stringify(['',window.actor]))).fridayTime),'13:30');
  await section.locator('.sct-back-btn').click();
  assert.equal(await countdown.getAttribute('data-friday'),'counting');
  assert.match(await countdown.innerText(),/حتى صلاة الجمعة/);
  assert.ok(await clock.isVisible());
  assert.ok(await countdown.evaluate(node=>node.getBoundingClientRect().bottom<node.closest('#wfPrayer').getBoundingClientRect().bottom));
  if(process.env.PRAYER_FRIDAY_COUNTDOWN_SCREENSHOT)await page.locator('.wf-greeting-flip').screenshot({path:process.env.PRAYER_FRIDAY_COUNTDOWN_SCREENSHOT});
  await page.clock.setSystemTime(Date.parse('2026-12-04T10:29:58Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.match(await clock.innerText(),/00:00:02/);
  await page.clock.fastForward(2500);
  assert.equal(await countdown.getAttribute('data-friday'),'');
  assert.match(await countdown.innerText(),/الوقت المتبقي/);
  assert.equal(await sermon.isVisible(),true);
  await page.clock.setSystemTime(new Date('2026-12-05T07:00:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.equal(await sermon.isVisible(),false);
  assert.equal(await countdown.getAttribute('data-friday'),'');
  await page.clock.setSystemTime(new Date('2026-12-04T07:00:00Z'));
  await page.evaluate(()=>{window.actor=null;window.dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await sermon.isVisible(),false);
  assert.equal(await schedule.isVisible(),false);
  assert.equal(await schedule.locator('time[datetime]').count(),0);
  assert.match(await face.innerText(),/حدد موقعك لحساب المواقيت/);
});
