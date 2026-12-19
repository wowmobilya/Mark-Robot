'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const file=name=>path.resolve(__dirname,'..',name);
const index=fs.readFileSync(file('index.html'),'utf8');
const dashboard=index.slice(index.indexOf('<section class="page active" id="page-dashboard">'),index.indexOf('<div id="wfDashRates">'));
for(const [engine,width,lang] of [[chromium,320,'ar'],[webkit,820,'tr'],[chromium,1366,'en']]){
  test(engine.name()+' '+width+' '+lang+' weather and prayer use local Turkish districts, honor manual choice, and isolate precise coordinates',async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='local-fixture.invalid')return route.fulfill({contentType:'text/html',body:
        '<!doctype html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme="'+(lang==='ar'?'dark':'light')+'"><meta name="viewport" content="width=device-width"><nav id="wf-nav-main"></nav><main id="mainContent">'+dashboard+'</section></main></html>'});
      if(url.hostname!=='api.open-meteo.com')return route.abort();
      requests.push([+url.searchParams.get('latitude'),+url.searchParams.get('longitude')]);
      return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
        current:{temperature_2m:8,weather_code:0,is_day:1},
        daily:{time:Array.from({length:7},(_,i)=>'2026-12-0'+(i+1)),rain_sum:Array(7).fill(0),showers_sum:Array(7).fill(0)}
      }});
    });
    await page.goto('https://local-fixture.invalid/');
    for(const name of ['ui-identity.css','dashboard-visuals.css','country-picker.css','prayer-card.css'])await page.addStyleTag({path:file(name)});
    await page.addStyleTag({content:'.page:not(.active){display:none}'});
    await page.evaluate(()=>{
      window.user='actor';window.WFAccountAccess={actor:()=>({id:user})};
      window.WFAccountPolicy={permissionForRoute:()=> 'reports.view'};
      window.showPage=id=>{
        for(const section of document.querySelectorAll('.page'))section.classList.toggle('active',section.id==='page-'+id);
      };
      window.permission='prompt';window.captures=0;
      Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:permission})}});
    });
    for(const name of ['operations-workspace.js','vendor/tz-lookup/tz.js','vendor/adhan/adhan.umd.min.js','location-data.js','turkey-cities.js'])
      await page.addScriptTag({path:file(name)});
    const expected=await page.evaluate(()=>{
      const target=WFTurkeyCities.district('Çankaya','Ankara');
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:async(ok,fail)=>{
        captures++;
        if(window.hold)await new Promise(resolve=>window.unblock=resolve);
        if(permission==='foreign')return ok({coords:{latitude:30.044,longitude:31.236}});
        if(permission!=='granted')return fail();
        ok({coords:{latitude:39.91138,longitude:32.85471}});
      }}});
      return [target.latitude,target.longitude];
    });
    for(const name of ['country-picker.js','turkey-location-picker.js','prayer-card.js','robot-face.js','greeting-carousel.js'])
      await page.addScriptTag({path:file(name)});
    await page.locator('.wf-smart-page[aria-controls=wfGreetingWeather]').tap();
    await page.locator('.wf-weather-day-button').first().waitFor();
    assert.ok(await page.locator('#wfGreetingWeather').evaluate(panel=>{
      const bounds=panel.getBoundingClientRect();
      return [...panel.querySelectorAll('.wf-weather-city,.wf-weather-amount,.wf-weather-foot')].every(item=>{
        const box=item.getBoundingClientRect();return box.left>=bounds.left-1&&box.right<=bounds.right+1&&box.bottom<=bounds.bottom+1;
      });
    }));
    assert.equal(await page.evaluate(()=>captures),0);
    await page.locator('.wf-weather-city').tap();
    const weather=page.locator('#page-weather-day'),prayer=page.locator('#page-prayer-times');
    const locate=el=>el.locator('[data-wow-city-locate]'),province=el=>el.locator('[data-city-field=province]'),district=el=>el.locator('[data-city-field=district]');
    async function choose(panel,index,query,label){
      const trigger=panel.locator('.wf-tr-place .wf-country-picker-trigger').nth(index);
      await trigger.tap();
      const dialog=page.locator('#wfCountryPickerDialog');
      await dialog.locator('input').fill(query);
      await dialog.locator('.wf-country-picker-choice').filter({hasText:label}).first().tap();
      await dialog.waitFor({state:'hidden'});
    }
    const sorted=async select=>select.evaluate(el=>{
      const items=[...el.options].slice(1).map(i=>i.value);
      return items.every((name,i)=>!i||items[i-1].localeCompare(name,'tr')<=0);
    });
    if(lang==='ar')assert.match(await weather.locator('.wf-tr-place').innerText(),/المدينة/);
    assert.ok(await sorted(province(weather)));
    assert.equal(await province(weather).locator('option').count(),82);
    if(width===1366)assert.deepEqual(await page.evaluate(()=>{
      const catalog=WFTurkeyCities.list();
      const count=catalog.flatMap(row=>row.districts.map(district=>[row.province,district]));
      return [count.length,count.every(([province,district])=>{
        const location=WFTurkeyLocationPicker.resolve({province,district});
        return location?.province===province&&location.district===district;
      })];
    }),[973,true]);
    await locate(weather).tap();
    await weather.locator('.wf-tr-place [role=status]:not(:empty)').waitFor();
    await page.evaluate(()=>{permission='granted';hold=true;});
    await locate(weather).press('Enter');
    assert.equal(await locate(weather).getAttribute('data-location-action'),'capture');
    assert.equal(await locate(weather).isDisabled(),true);
    await choose(weather,0,'bur',lang==='ar'?'بورصة':'Bursa');assert.ok(await sorted(district(weather)));
    await choose(weather,1,'inegol',lang==='ar'?'إينغول':'İnegöl');
    await page.evaluate(()=>{hold=false;unblock();});
    assert.equal(await province(weather).inputValue(),'Bursa');
    assert.equal(await district(weather).inputValue(),'İnegöl');
    assert.ok(await weather.locator('.wf-tr-place').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    const changeActor=actor=>page.evaluate(id=>{user=id;dispatchEvent(new Event('wf-account-access-change'));},actor);
    await changeActor('second');
    await weather.locator('.wf-weather-detail header').filter({hasText:lang==='ar'?'تشانكايا':'Çankaya'}).waitFor();
    const before=await page.evaluate(()=>captures);
    await changeActor('actor');
    await weather.locator('.wf-weather-detail header').filter({hasText:lang==='ar'?'إينغول':'İnegöl'}).waitFor();
    assert.equal(await page.evaluate(()=>captures),before);
    await locate(weather).tap();
    await weather.locator('.wf-weather-detail header').filter({hasText:lang==='ar'?'تشانكايا':'Çankaya'}).waitFor();
    assert.deepEqual(requests.at(-1),expected);
    assert.ok(requests.every(([lat,lon])=>lat!==39.91138&&lon!==32.85471));
    assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).includes('39.91138')));
    await page.evaluate(()=>WFOperations.open('prayer-times'));
    await prayer.locator('.wf-prayer-preview-meta strong').filter({hasText:lang==='ar'?'تشانكايا':'Çankaya'}).waitFor();
    assert.equal(await prayer.locator('[name=wf-prayer-method]:checked').inputValue(),'Turkey');
    assert.equal(await prayer.locator('.wf-prayer-place input[type=text]').inputValue(),expected.map(x=>Math.round(x*1000)/1000).join(', '));
    await choose(prayer,0,'bur',lang==='ar'?'بورصة':'Bursa');await choose(prayer,1,'inegol',lang==='ar'?'إينغول':'İnegöl');
    assert.ok(await prayer.locator('.wf-tr-place').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    await prayer.locator('footer .btn-p').tap();
    const count=await page.evaluate(()=>captures);
    await page.evaluate(()=>showPage('dashboard'));await prayer.locator('.wf-prayer-settings').waitFor({state:'detached'});
    await page.evaluate(()=>WFOperations.open('prayer-times'));
    await prayer.locator('.wf-prayer-preview-meta strong').filter({hasText:lang==='ar'?'إينغول':'İnegöl'}).waitFor();
    assert.equal(await page.evaluate(()=>captures),count);
    await prayer.locator('.wf-prayer-page-options>summary').tap();
    await prayer.locator('.wf-prayer-place>summary').tap();
    await page.evaluate(()=>{permission='foreign';});
    await locate(prayer).tap();
    await prayer.locator('.wf-prayer-preview-meta small').filter({hasText:'Africa/Cairo'}).waitFor();
    assert.equal(await province(prayer).inputValue(),'');
    assert.deepEqual(errors,[]);
  });
}
