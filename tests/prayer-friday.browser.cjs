const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('prayer card changes tone near prayer and opens a Friday section using the saved location',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'});
  await page.route('https://prayer-friday.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width"><style>.page:not(.active){display:none}</style><nav id="wf-nav-main"></nav><main id="mainContent"><section id="page-dashboard" class="page active"><div class="wf-greeting-faces"></div></section></main></html>'}));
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
  await page.addStyleTag({path:path.resolve(__dirname,'../prayer-card.css')});
  const face=page.locator('#wfPrayer');
  const sermon=face.getByRole('button',{name:'خطبة الجمعة'});
  await face.evaluate(node=>{node.inert=false;node.setAttribute('aria-hidden','false');});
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
  await page.clock.setSystemTime(new Date('2026-12-05T07:00:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.equal(await sermon.isVisible(),false);
  await page.clock.setSystemTime(new Date('2026-12-04T07:00:00Z'));
  await page.evaluate(()=>{window.actor=null;window.dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await sermon.isVisible(),false);
});
