const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

test('smart-card turns immediately through rapid input in RTL and reduced motion', async t => {
  const root = path.resolve(__dirname, '..');
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath: process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());

  for (const [width, touch] of [[390, true], [820, true], [1440, false]]) {
    const page = await browser.newPage({viewport:{width,height:900},hasTouch:touch,serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    await page.addInitScript(() => localStorage.setItem('wf_drive_setup_seen_v21', '1'));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://card.test') return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { return await route.fulfill({path:file}); }
      catch { return route.fulfill({status:404,body:''}); }
    });
    await page.goto('https://card.test/', {waitUntil:'domcontentloaded'});
    await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    await page.locator('.wf-greeting-flip[data-smart-face] .wf-smart-page[aria-current="page"]').waitFor();
    const result = await page.evaluate(async () => {
      const card = document.querySelector('.wf-greeting-flip');
      const track = card.querySelector('.wf-greeting-faces');
      const initialBounds = card.getBoundingClientRect().height;
      const selected = () => card.dataset.smartFace;
      const pick = id => card.querySelector(`.wf-smart-page[aria-controls="${id}"]`).click();
      const expected = ['greetingCard', 'tipCardStandalone', 'wfGreetingLogo'];
      const states = expected.map(id => {
        pick(id);
        return [
          selected(), track.querySelectorAll('[aria-hidden="false"]:not([inert])').length,
          track.querySelectorAll('[data-smart-leaving][aria-hidden="true"][inert]').length
        ];
      });
      const activeAnimations = track.querySelector('#wfGreetingLogo').getAnimations();
      const motion = activeAnimations.map(animation => ({
        duration: animation.effect.getTiming().duration,
        frames: animation.effect.getKeyframes().map(frame => [frame.transform, Number(frame.opacity)])
      }));
      await Promise.allSettled(activeAnimations.map(animation => animation.finished));
      return {states, expected, motion, leftovers:track.querySelectorAll('[data-smart-leaving]').length,
        finalFace:selected(), resized:card.getBoundingClientRect().height !== initialBounds};
    });
    assert.deepEqual(result.states, result.expected.map(id => [id, 1, 1]));
    assert.equal(result.finalFace, result.expected.at(-1));
    assert.equal(result.leftovers, 0);
    assert.equal(result.resized, false);
    assert.deepEqual(result.motion, [{
      duration: 110,
      frames: [['translateX(4px)', .86], ['none', 1]]
    }]);

    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      const card = document.querySelector('.wf-greeting-flip');
      // Capture the entering face in the key event so CI load cannot outlast the animation.
      card.addEventListener('keydown', () => {
        const entering = document.getElementById(card.dataset.smartFace);
        card.rtlEntry = entering.getAnimations()[0]?.effect.getKeyframes()[0].transform;
      }, {once:true});
    });
    const pager = page.locator('.wf-smart-page[aria-current="page"]');
    await pager.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await pager.getAttribute('aria-controls'), 'wfGreetingWeather');
    assert.equal(await pager.evaluate(button => button === document.activeElement), true);
    assert.equal(await page.locator('.wf-greeting-flip').evaluate(card => card.rtlEntry), 'translateX(-4px)');

    const beforeLeave = await page.evaluate(async () => {
      document.querySelector('.wf-smart-page[aria-controls="wfGreetingLogo"]').click();
      const wasTurning = !!document.querySelector('[data-smart-leaving]');
      showPage('products');
      await Promise.resolve();
      return {wasTurning, stillTurning:!!document.querySelector('[data-smart-leaving]')};
    });
    assert.deepEqual(beforeLeave, {wasTurning:true,stillTurning:false});
    const surfaces = await page.evaluate(() => {
      const capture = element => {
        const animation = element.getAnimations()[0];
        return animation && {
          duration: animation.effect.getTiming().duration,
          frames: animation.effect.getKeyframes().map(frame => [frame.transform || 'none', Number(frame.opacity)])
        };
      };
      showPage('companies');
      const route = capture(document.getElementById('page-companies'));
      const sidebar = document.getElementById('sidebar');
      toggleSidebar();
      const menuOpened = sidebar.classList.contains('open');
      const menuAnimations = document.getElementById('wf-nav-main').getAnimations().length;
      closeSidebar();
      const menuClosed = !sidebar.classList.contains('open');
      showPage('settings');
      document.querySelector('#page-settings .tab-btn[onclick*="company"]').click();
      const dialog = document.getElementById('wfSettingsDialog');
      const opened = dialog.open;
      switchTab('bank');
      const inner = capture(document.getElementById('stab-bank'));
      dialog.close();
      showPage('dashboard');
      return {route, inner, menuOpened, menuClosed, menuAnimations, opened};
    });
    assert.equal(surfaces.opened, true);
    assert.deepEqual(surfaces.route, {duration:110, frames:[['none', .94], ['none', 1]]});
    assert.deepEqual(surfaces.inner, {duration:110, frames:[['translateY(4px)', .86], ['none', 1]]});
    assert.equal(surfaces.menuOpened, true);
    assert.equal(surfaces.menuClosed, true);
    assert.equal(surfaces.menuAnimations, 0);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    await page.locator('.wf-smart-page[aria-controls="greetingCard"]').click();
    assert.equal(await pager.getAttribute('aria-controls'), 'greetingCard');
    assert.equal(await page.locator('[data-smart-leaving]').count(), 0);
    assert.equal(await page.locator('#greetingCard').evaluate(face =>
      face.getAnimations().filter(animation => animation.transitionProperty !== 'visibility').length
    ), 0);
    const reducedSurfaces = await page.evaluate(() => {
      showPage('companies');
      const route = document.getElementById('page-companies').getAnimations().length;
      showPage('settings');
      document.querySelector('#page-settings .tab-btn[onclick*="company"]').click();
      const dialog = document.getElementById('wfSettingsDialog');
      switchTab('bank');
      const settings = document.getElementById('stab-bank').getAnimations().length;
      dialog.close();
      return {route, settings};
    });
    assert.deepEqual(reducedSurfaces, {route:0, settings:0});
    assert.deepEqual(errors, []);
    await page.close();
  }
});
