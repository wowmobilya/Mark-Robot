const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

test('returning from Settings keeps the live header buttons and shared dock in their slots', async t => {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const root = path.resolve(__dirname, '..');
  for (const width of [390,820,1440]) {
    const page = await browser.newPage({viewport:{width,height:844},hasTouch:width<1000,serviceWorkers:'block'});
    await page.addInitScript(() => localStorage.setItem('wf_drive_setup_seen_v21','1'));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://header.test') return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { return await route.fulfill({path:file}); }
      catch { return route.fulfill({status:404,body:''}); }
    });
    await page.goto('https://header.test/',{waitUntil:'domcontentloaded'});
    await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    await page.waitForFunction(() => !!window.openSettingsPage && !document.documentElement.classList.contains('wf-booting'));
    assert.equal(await page.locator('#wf-nav-main [data-page=cad] .wf-mark-section-icon').count(),1);
    assert.equal(await page.locator('#wf-nav-main [data-page=mark-designer] .wf-mark-section-icon').count(),1);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()));
    for (const preference of ['no-preference','reduce','app-reduced']) {
      await page.emulateMedia({reducedMotion:preference === 'reduce' ? 'reduce' : 'no-preference'});
      await page.evaluate(value => {
        if (value === 'app-reduced') document.documentElement.dataset.wfMotion = 'reduced';
        else delete document.documentElement.dataset.wfMotion;
      }, preference);
      const result = await page.evaluate(async () => {
        const frame = () => new Promise(requestAnimationFrame);
        const controls = ['desktopSidebarToggle','themeBtn','headerSettingsBtn'].map(id => document.getElementById(id));
        const menu = controls[0], gear = controls[2], dock = document.getElementById('bottomNav');
        const editor = document.getElementById('wfSettingsDialog');
        const originalDockParent = dock.parentElement;
        function buttons() {
          return controls.map(button => {
            const rect = button.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
            return {id:button.id, top:Math.round(rect.y), hit:hit?.closest('button')?.id};
          });
        }
        await frame();
        const baseline = buttons();
        const cardAppearance = getComputedStyle(document.querySelector('#page-dashboard .stat-card')).animationName;
        gear.click();
        await frame();
        await frame();
        const sectionHeading = document.querySelector('#page-settings [data-wf-section-title=settings]');
        const sectionIcon = sectionHeading && getComputedStyle(sectionHeading,'::before').maskImage;
        const tile = document.querySelector('#page-settings .tab-btn[onclick*="company"]');
        tile.click();
        const opened = editor.open && dock.parentElement === editor;
        const titleMotion = editor.querySelector('.wf-settings-dialog-symbol').getAnimations().length;
        const supportsDiscrete = CSS.supports('transition-behavior','allow-discrete');
        const openingDuration = getComputedStyle(editor).transitionDuration;
        editor.close();
        const closingDuration = getComputedStyle(editor).transitionDuration;
        const closedImmediately = !editor.open && getComputedStyle(editor).pointerEvents === 'none';
        tile.click(); // The queued close event belongs to the previous visit.
        await frame();
        const reopened = editor.open && dock.parentElement === editor;
        editor.close();
        goBack();
        const snapshots = [buttons()];
        await Promise.resolve();
        const dockRestored = dock.parentElement === originalDockParent;
        for(let i=0;i<9;i++) { await frame(); snapshots.push(buttons()); }
        for(let i=0;i<3;i++) { gear.click(); goBack(); }
        snapshots.push(buttons());
        return {baseline, snapshots, opened, reopened, dockRestored, titleMotion, sectionIcon,
          cardAppearance, supportsDiscrete, openingDuration, closingDuration, closedImmediately,
          home:document.getElementById('page-dashboard').classList.contains('active'),
          duplicateMenu:document.querySelectorAll('#'+menu.id).length};
      });
      assert(result.opened && result.reopened && result.dockRestored && result.home);
      assert.match(result.sectionIcon,/^url\(["']?data:image\/svg\+xml/);
      assert.equal(result.duplicateMenu,1);
      assert.equal(result.titleMotion, preference === 'no-preference' ? 1 : 0);
      assert.equal(result.cardAppearance, preference === 'no-preference' ? 'wf-content-appear' : 'none');
      assert.equal(result.closedImmediately, true);
      if (result.supportsDiscrete && preference === 'no-preference') {
        assert.equal(result.openingDuration.split(',')[0], '0.25s');
        assert.equal(result.closingDuration.split(',')[0], '0.18s');
      }
      for(const sample of [result.baseline,...result.snapshots]) {
        for(let i=0;i<sample.length;i++) {
          assert.equal(sample[i].hit,sample[i].id,`${engine.name()} ${width} ${preference} ${sample[i].id}`);
          assert(Math.abs(sample[i].top-result.baseline[i].top)<=1,`vertical drift: ${JSON.stringify(sample)}`);
        }
      }
    }
    await page.close();
  }
});
