const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const load = file => fs.readFile(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH || undefined} : {});
  try {
    const index = await load('index.html');
    const overview = index.slice(index.indexOf('<section class="page active" id="page-dashboard">'), index.indexOf('<div id="wfDashRates">'));
    const page = await browser.newPage({viewport:{width:320,height:700},locale:'ar-SY',reducedMotion:'reduce'});
    const errors = [];
    let requested = 0, offline = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'weather-fixture.invalid') return route.fulfill({contentType:'text/html',
        body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width"><main id="mainContent">' + overview + '</section></main></html>'});
      if (url.hostname !== 'api.open-meteo.com') return route.abort();
      requested++;
      assert.equal(url.searchParams.get('latitude'),'40.08');
      assert.equal(url.searchParams.get('longitude'),'29.51');
      assert.equal(url.searchParams.get('forecast_days'),'7');
      assert.equal(url.searchParams.get('timezone'),'Europe/Istanbul');
      assert.equal(url.searchParams.get('hourly'),'temperature_2m,precipitation_probability,weather_code,is_day');
      if (offline) return route.fulfill({status:503});
      return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
        current:{temperature_2m:7.2,weather_code:0,is_day:0},
        hourly:{time:Array.from({length:48},(_,i)=>'2026-12-0'+(3+Math.floor(i/24))+'T'+String(i%24).padStart(2,'0')+':00'),
          temperature_2m:Array.from({length:48},(_,i)=>Math.round(8+6*Math.sin((i%24-7)*Math.PI/12))),
          precipitation_probability:Array.from({length:48},(_,i)=>i===28?null:i===15?80:20),
          weather_code:Array.from({length:48},(_,i)=>i%24<6?0:i%24===15?63:2),
          is_day:Array.from({length:48},(_,i)=>Number(i%24>=7 && i%24<18))},
        daily:{time:Array.from({length:7},(_,i)=>'2026-12-0'+(i+1)),
          sunrise:Array.from({length:7},(_,i)=>'2026-12-0'+(i+1)+'T07:32'),temperature_2m_max:[8,9,10,11,12,13,14],rain_sum:[0,0,6,0,9,2,0],showers_sum:[0,0,1.5,0,0,0,0],weather_code:[0,3,63,85,95,82,48]}
      }});
    });
    await page.goto('https://weather-fixture.invalid/');
    const now = new Date('2026-12-01T22:00:00Z');
    await page.clock.install({time:now});
    for (const file of ['ui-identity.css','dashboard-visuals.css','robot-face.css']) await page.addStyleTag({content:await load(file)});
    await page.evaluate(()=>{
      window.WFOperations={
        register(definition){
          const page=document.createElement('section'),body=document.createElement('div');page.id='page-'+definition.id;page.hidden=true;
          page.append(body);document.querySelector('main').append(page);
          this.entry={page,body,definition};return this.entry;
        },
        open(){this.entry.page.hidden=false;this.entry.page.classList.add('active');this.entry.definition.onEnter();}
      };
    });
    for (const file of ['robot-face.js','greeting-carousel.js']) await page.addScriptTag({content:await load(file)});
    const openWeather = page.locator('.wf-smart-page[aria-controls=wfGreetingWeather]');
    const weather = page.locator('#wfGreetingWeather'), days = weather.getByRole('listitem');
    assert.equal(requested,0);
    await openWeather.click();
    await weather.locator('[data-weather-icon=moon]').waitFor();
    assert.equal(requested,1);
    assert.equal(await days.count(),7);
    assert.match(await days.nth(2).getAttribute('aria-label'),/أمطار/);
    assert.equal(await days.nth(2).locator('svg').getAttribute('data-weather-icon'),'rain');
    assert.equal(await days.nth(3).locator('svg').getAttribute('data-weather-icon'),'snow');
    assert.equal(await days.nth(4).locator('svg').getAttribute('data-weather-icon'),'storm');
    assert.equal(await days.nth(5).locator('svg').getAttribute('data-weather-icon'),'rain');
    assert.equal(await weather.getByRole('link',{name:'Open-Meteo'}).getAttribute('href'),'https://open-meteo.com/');
    await days.nth(2).getByRole('button').click();
    const detail=page.locator('#page-weather-day');
    assert.match(await detail.innerText(),/أمطار/);
    assert.match(await detail.innerText(),/شروق الشمس/);
    assert.match(await weather.locator('#wfWeatherStatus').innerText(),/ليلًا/);
    assert.equal(requested,1);
    assert.equal(await detail.locator('.wf-weather-hours li').count(),8);
    assert.match(await detail.locator('.wf-weather-plan-note').innerText(),/15:00|١٥:٠٠/);
    assert.equal(await detail.locator('.wf-weather-hours time').first().getAttribute('datetime'),'2026-12-03T00:00');
    assert.equal(await detail.locator('.wf-weather-hours li svg').first().getAttribute('data-weather-icon'),'moon');
    assert.equal(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    if(process.env.WEATHER_SCREENSHOT_DIR){
      await fs.mkdir(process.env.WEATHER_SCREENSHOT_DIR,{recursive:true});
      await detail.screenshot({path:path.join(process.env.WEATHER_SCREENSHOT_DIR,'weather-hourly-planner-320.png')});
      await weather.screenshot({path:path.join(process.env.WEATHER_SCREENSHOT_DIR,'weather-card-320.png')});
    }
    await days.nth(3).getByRole('button').click();
    assert.equal(await detail.locator('.wf-weather-plan-note').count(),0);
    await days.nth(4).getByRole('button').click();
    assert.match(await detail.innerText(),/غير متاحة لهذا اليوم/);
    assert.equal(requested,1);
    await detail.evaluate(el=>{el.classList.remove('active');el.hidden=true;});
    for (const [width, locale, theme, title] of [
      [320,'ar','dark','إينغول، بورصة'],[390,'tr','light','İnegöl, Bursa'],[520,'en','light','İnegöl, Bursa'],
      [640,'fr','dark','İnegöl, Bursa'],[1366,'ru','light','Инегёль, Бурса']
    ]) {
      await page.setViewportSize({width,height:780});
      await page.evaluate(([lang,theme]) => {
        document.documentElement.lang=lang;
        document.documentElement.dir=lang==='ar'?'rtl':'ltr';
        document.documentElement.dataset.theme=theme;
      },[locale,theme]);
      await weather.getByText(title,{exact:true}).waitFor();
      const geometry = await weather.evaluate(node => {
        const view=node.getBoundingClientRect();
        const children=[...node.querySelectorAll('time,.wf-weather-amount,#wfWeatherTemp,.wf-weather-foot')];
        return children.every(child=>{
          const r=child.getBoundingClientRect();
          return r.width>0 && r.height>0 && r.left>=view.left-1 && r.right<=view.right+1 && r.bottom<=view.bottom+1;
        });
      });
      assert.equal(geometry,true,[width,locale,theme].join('/'));
      assert.equal(await weather.locator('.wf-weather-icon').first().evaluate(node=>getComputedStyle(node).animationName),'none');
    }
    await page.evaluate(() => {document.documentElement.lang='en';});
    offline = true;
    await page.clock.fastForward(21*60*1000);
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await weather.getByText(/Last saved forecast/).waitFor();
    assert.equal(await days.count(),7);
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(requested,2);
    // The five-minute failure cooldown must not suppress recovery when the
    // device actually reconnects. Repeated online events share one request.
    offline=false;
    await page.evaluate(()=>{
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('online'));
    });
    await weather.getByText(/Last saved forecast/).waitFor({state:'hidden',timeout:3000});
    assert.equal(requested,3);
    assert.equal(await days.count(),7);

    assert.deepEqual(errors,[]);
    console.log('Weather carousel verified with cached, localized data.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
