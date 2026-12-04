const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const base = path.resolve(__dirname, '..');
const load = file => fs.readFile(path.join(base, file), 'utf8');

(async () => {
  const browser = process.env.BROWSER_ENGINE === 'webkit' ? await webkit.launch() :
    await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const index = await load('index.html');
    const overview = index.slice(index.indexOf('<section class="page active" id="page-dashboard">'), index.indexOf('<div id="wfDashRates">'));
    assert.ok(overview.includes('id="greetingCard"'));
    const context = await browser.newContext({viewport:{width:320,height:640}, locale:'en-US', timezoneId:'America/Los_Angeles', reducedMotion:'reduce'});
    const page = await context.newPage(), errors = [], requested = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'calendar-fixture.invalid' && /^\/assets\/country-flags\/[a-z]{2}\.svg$/.test(url.pathname)) {
        return route.fulfill({contentType:'image/svg+xml',path:path.join(base,url.pathname.slice(1))});
      }
      if (url.href === 'https://calendar-fixture.invalid/') return route.fulfill({contentType:'text/html',
        body:'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><nav id="wf-nav-main"></nav><main id="mainContent">' + overview + '</section></main></html>'});
      const reply = (json,status=200) => route.fulfill({json,status,headers:{'Access-Control-Allow-Origin':'*'}});
      if (url.hostname === 'www.gov.uk') {
        requested.push(url.href);
        const shared = {date:'2027-01-01',title:'New Year’s Day'};
        return reply({'england-and-wales':{events:[shared]},scotland:{events:[shared,{date:'2027-01-04',title:'2nd January'}]},'northern-ireland':{events:[shared]}});
      }
      if (url.hostname === 'calendrier.api.gouv.fr') {
        requested.push(url.href);
        return reply({'2027-01-01':'1er janvier'});
      }
      if (url.hostname === 'api.holibase.org') {
        requested.push(url.href);
        assert.equal(route.request().headers().referer, undefined);
        assert.equal(route.request().headers().cookie, undefined);
        if (url.pathname.includes('/SY/')) return reply({holidays:[{date:'2027-03-09',name:'عيد الفطر',category:'public',scope:'national',is_estimated:true}]});
        if (url.pathname.includes('/US/') && requested.filter(value=>value.includes('/US/')).length === 1) return reply({},503);
        return reply({holidays:[]});
      }
      return route.abort();
    });
    await page.goto('https://calendar-fixture.invalid');
    const before = new Date('2027-05-15T09:59:55Z');
    await page.clock.install({time:before});
    await page.clock.pauseAt(new Date(before.getTime()+100));
    for (const file of ['ui-identity.css','dashboard-visuals.css','robot-face.css','install-guide.css','operations-workspace.css','section-headings.css','turkey-calendar.css','country-picker.css','home-quick-tools.css']) await page.addStyleTag({content:await load(file)});
    await page.addStyleTag({content:'.page:not(.active){display:none}'});
    await page.addScriptTag({content:`window.showPage=(id,push=true)=>{
      if(!window.WFAccountPolicy.canRoute({role:'owner',status:'active'},id))return false;
      document.querySelectorAll('.page').forEach(node=>node.classList.toggle('active',node.id==='page-'+id));
      if(push)history.pushState({page:id},'', '#'+id);
    };`});
    for (const file of ['accounts-policy.js','device-dialog.js','operations-workspace.js','robot-face.js','greeting-carousel.js','country-picker.js','turkey-calendar.js']) await page.addScriptTag({content:await load(file)});

    const card = page.locator('#wfTurkeyCalendar'), calendar = page.locator('#page-holidays');
    const tools = page.locator('#wfHomeQuickTools');
    await tools.evaluate(node => {node.hidden=false;node.querySelector('button').hidden=false;});
    assert.ok((await tools.boundingBox()).y < (await card.boundingBox()).y);
    await tools.evaluate(node => {node.hidden=true;});
    const face = page.locator('#wfGreetingRobot'), pager = page.locator('.wf-smart-page[aria-current=page]');
    assert.equal(await face.locator('svg.wf-robot-face').count(), 1);
    assert.equal(await pager.getAttribute('aria-controls'), 'wfGreetingRobot');
    assert.ok((await card.innerText()).includes('Saturday'));
    assert.ok((await card.innerText()).includes('Starts today at 13:00'));
    assert.equal(await card.locator('.wf-calendar-countdown').innerText(), 'in 1 minute');
    assert.equal(await card.locator('.wf-calendar-next-name').isHidden(), true);
    const bounds = await page.locator('.wf-greeting-faces').boundingBox(), footer = await card.boundingBox();
    assert.ok(footer.y >= bounds.y + bounds.height - 1);
    await page.clock.runFor(5000);
    assert.ok((await card.innerText()).includes('In effect since 13:00'));
    assert.equal(await card.locator('.wf-calendar-countdown').innerText(), 'tomorrow');
    assert.match(await card.locator('.wf-calendar-next-name').innerText(), /Eid al-Adha/);

    for (const [width, theme] of [[320,'dark'],[390,'light'],[1366,'light']]) {
      await page.setViewportSize({width,height:760});
      await page.evaluate(theme => {
        document.documentElement.dataset.theme=theme;
        document.documentElement.lang='ar';
        document.documentElement.dir='rtl';
      }, theme);
      const [calendarIcon, countdown, backArrow] = await Promise.all(['.wf-calendar-icon','.wf-calendar-countdown','.wf-calendar-arrow'].map(selector=>card.locator(selector).boundingBox()));
      assert.ok(calendarIcon.x > countdown.x && countdown.x > backArrow.x);
      assert.ok(countdown.x + countdown.width <= calendarIcon.x + 1);
      assert.ok((await card.boundingBox()).height >= 44);
      assert.equal(await card.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
      assert.equal(await card.locator('.wf-calendar-icon').evaluate(node=>getComputedStyle(node).transitionDuration),'0s');
    }
    await page.setViewportSize({width:320,height:640});

    await card.focus();
    await page.keyboard.press('Enter');
    assert.equal(await calendar.evaluate(node=>node.matches('section.active')), true);
    assert.match(page.url(), /#holidays$/);
    assert.equal(await page.locator('dialog[open]').count(),0);
    const settings = calendar.locator('.wf-calendar-settings');
    const selectedCountry = settings.locator('select').first(), selectedYear = settings.locator('select').last();
    assert.equal(await selectedCountry.isVisible(),false);
    assert.equal(await selectedCountry.locator('option').count(),249);
    assert.equal(requested.length,0);
    for (const [locale,title] of [['ar','العطل الرسمية في تركيا'],['tr','Türkiye’de resmî tatiller'],['fr','Jours fériés en Turquie'],['ru','Государственные праздники Турции'],['en','Public holidays in Türkiye']]) {
      await page.evaluate(locale => {document.documentElement.lang=locale; document.documentElement.dir=locale==='ar'?'rtl':'ltr';}, locale);
      const heading = calendar.getByRole('heading',{name:title});
      await heading.waitFor();
      assert.equal(await calendar.getAttribute('dir'), locale==='ar'?'rtl':'ltr');
      assert.equal(await selectedYear.inputValue(), '2027');
      assert.equal(await calendar.locator('li[aria-current=date] time').getAttribute('datetime'), '2027-05-15');
      assert.equal(await calendar.locator('li:has(time[datetime="2027-05-19"]) strong').count(), 2);
      assert.equal(await calendar.evaluate(node=>node.scrollWidth<=node.clientWidth), true);
    }
    await settings.locator('summary').click();
    await selectedYear.selectOption('2028');
    assert.equal(await selectedYear.inputValue(),'2028');
    assert.ok((await calendar.locator('li:has(time[datetime="2028-02-26"])').innerText()).includes('Eid al-Fitr'));
    await selectedYear.selectOption('2027');
    const chooseCountry = async name => {
      await settings.locator('.wf-country-picker-trigger').click();
      const picker = page.locator('#wfCountryPickerDialog');
      await picker.getByRole('searchbox').fill(name);
      const choice = picker.locator('.wf-country-picker-choice').first();
      if (name === 'United Kingdom') {
        assert.match(await choice.locator('img').getAttribute('src'),/\/gb\.svg$/);
        await page.waitForFunction(() => document.querySelector('.wf-country-picker-choice img')?.naturalWidth > 0);
      }
      await choice.click();
    };
    await chooseCountry('United Kingdom');
    await calendar.getByText('2nd January',{exact:true}).waitFor();
    assert.match(await calendar.locator('.wf-calendar-source a').getAttribute('href'), /^https:\/\/www\.gov\.uk\//);
    assert.equal(await calendar.getByText('Scotland',{exact:true}).count(),1);
    await chooseCountry('France');
    await calendar.getByText('1er janvier',{exact:true}).waitFor();
    await chooseCountry('Syria');
    await calendar.getByText('Estimated',{exact:true}).waitFor();
    assert.match(await calendar.locator('.wf-calendar-source a').innerText(), /python-holidays/);
    await chooseCountry('United Kingdom');
    await calendar.getByText('2nd January',{exact:true}).waitFor();
    assert.equal(requested.filter(url=>url.includes('gov.uk')).length,1);
    await settings.getByRole('button',{name:/Use device region/}).click();
    assert.equal(await selectedCountry.inputValue(),'US');
    await calendar.getByRole('button',{name:'Try again'}).click();
    await calendar.getByText('No dates are published in this source for this country and year.').waitFor();
    await chooseCountry('Turkiye');
    await page.goBack();
    assert.equal(await calendar.isVisible(), false);
    assert.equal(await card.evaluate(node=>node===document.activeElement), true);
    assert.equal(await pager.getAttribute('aria-controls'), 'wfGreetingRobot');

    // A backgrounded page skips timer work and recomputes the local day immediately on return.
    await page.evaluate(() => {
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.fastForward(24 * 3600 * 1000);
    assert.equal(await card.locator('time').getAttribute('datetime'), '2027-05-15');
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await card.locator('time').getAttribute('datetime'), '2027-05-16');
    await page.clock.setSystemTime(new Date('2029-01-03T00:00:00Z'));
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await card.click();
    assert.equal(await selectedYear.inputValue(), '2029');
    assert.ok((await calendar.locator('.wf-calendar-coverage').innerText()).includes('Only fixed-date holidays'));
    await calendar.getByRole('button',{name:'Back'}).click();
    assert.equal(await calendar.isVisible(),false);
    assert.equal(await card.evaluate(node=>node.scrollWidth<=node.clientWidth), true);
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Türkiye calendar browser checks passed in five languages.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
