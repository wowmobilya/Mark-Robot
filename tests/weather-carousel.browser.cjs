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
      if (offline) return route.fulfill({status:503});
      return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
        current:{temperature_2m:7.2,weather_code:0,is_day:0},
        daily:{time:Array.from({length:7},(_,i)=>'2026-12-0'+(i+1)),
          rain_sum:[0,0,6,0,9,2,0],showers_sum:[0,0,1.5,0,0,0,0],weather_code:[0,3,63,85,95,82,48]}
      }});
    });
    await page.goto('https://weather-fixture.invalid/');
    const now = new Date('2026-12-01T22:00:00Z');
    await page.clock.install({time:now});
    for (const file of ['ui-identity.css','dashboard-visuals.css','robot-face.css']) await page.addStyleTag({content:await load(file)});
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
    assert.deepEqual(errors,[]);
    console.log('Weather carousel verified with cached, localized data.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
