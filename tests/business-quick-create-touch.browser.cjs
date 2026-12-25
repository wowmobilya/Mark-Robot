'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const seen = require('./fixtures/seen-shell-prompts.cjs');
const root = path.resolve(__dirname, '..');
const origin = 'https://workspace.test';

for (const engine of [chromium, webkit]) for (const app of ['accounting', 'showroom']) {
  test(engine.name() + ' ' + app + ' offline dock and Quick Create keeps touch controls reachable through rotation', async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport:{width:1600,height:1000}, hasTouch:true, isMobile:true, locale:'ar',
      serviceWorkers:'block', reducedMotion:'reduce'
    });
    page.setDefaultTimeout(22000);
    // Exercise the fast cached-shell path. The original entry document must
    // finish dispatching DOMContentLoaded before the workspace replaces it.
    const fastShell = engine === chromium && app === 'showroom';
    let shellReadyBeforeLaunch = false;
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
      if (fastShell && url.pathname === '/modules/business-apps/launch.js') {
        const ready = await page.waitForFunction(async () => Boolean(await window.wowBusinessEntryRequest));
        await ready.dispose();
        shellReadyBeforeLaunch = true;
      }
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({path:file}); } catch { await route.fulfill({status:404,body:''}); }
    });
    await seen(page);
    await page.goto(origin + '/' + app + '/');
    if (fastShell) assert.ok(shellReadyBeforeLaunch, 'exercise shell-first startup');
    await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    const add = page.locator('#wowHomeDock .wow-create');
    const sheet = page.locator('#wowQuickCreate:is([open],[data-quick-open])');
    await add.waitFor();
    if(app==='accounting'){
      // Model a cold foreground check held by the service. A single trusted
      // tap must survive the check without opening a form or recording anything.
      await page.setViewportSize({width:engine===chromium?390:777,height:844});
      async function holdCheck(){
        await page.evaluate(()=>{
          const access=WFAccountAccess;
          const saved={isRevalidating:access.isRevalidating,whenRevalidated:access.whenRevalidated,
            get:access.service.getSnapshot};
          // The unauthenticated fixture has intentionally disabled Cloud.
          // Give the dock a stable account scope without granting any new actions.
          const service=access.service;
          access.service={...service,getSnapshot:()=>({...saved.get(),currentAccount:{id:'test-account'},
            workspaceId:'test-company',authGeneration:1,sessionVersion:1})};
          let finish;
          const pending=new Promise(resolve=>{finish=resolve});
          access.isRevalidating=()=>true;
          access.whenRevalidated=()=>pending;
          window.finishDockCheck=()=>{
            Object.assign(access,{isRevalidating:saved.isRevalidating,whenRevalidated:saved.whenRevalidated});
            dispatchEvent(new Event('wf-account-access-change'));
            finish();
          };
          window.restoreDockFixture=()=>{access.service=service};
        });
      }
      await holdCheck();
      await add.tap();
      assert.equal(await sheet.count(),0,'no unauthorized preview');
      const started=Date.now();
      await page.evaluate(()=>finishDockCheck());
      await sheet.waitFor({timeout:4000});
      console.log(engine.name(),'one tap, first Quick Add after verification',Date.now()-started,'ms');
      await page.keyboard.press('Escape');
      await sheet.waitFor({state:'hidden'});
      await page.evaluate(()=>restoreDockFixture());

      await holdCheck();
      await page.locator('#wowHomeDock [data-wow-route="invoices"]').tap();
      await page.evaluate(()=>finishDockCheck());
      await page.locator('#page-invoices.active').waitFor({timeout:4000});
      await page.evaluate(()=>{restoreDockFixture();showPage('dashboard',false);});
      await add.waitFor();
    }
    await page.context().setOffline(true);
    const counts = () => page.evaluate(() => Promise.all(['products','companies','invoices'].map(async key => (await dbGetAll(key)).length)));
    const dock = page.locator('#wowHomeDock');
    const jump = dock.locator('#wowJump');
    await jump.waitFor();
    for (const [width, height] of [[320,568],[390,844],[740,360],[1138,712],[712,1138],[1600,1000]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => {
        const root = document.documentElement;
        root.style.setProperty('--wow-safe-bottom','34px');
        root.style.setProperty('--wow-safe-left','24px');
      });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
      const check = await dock.evaluate(el => {
        const b = el.getBoundingClientRect();
        const controls = [...el.querySelectorAll('button:not([hidden])')];
        return {
          inset:parseFloat(getComputedStyle(el).bottom), safe:innerHeight - b.bottom >= 33, left:b.left, right:b.right,
          count:controls.length,
          blocked:controls.filter(c => {
            const rect = c.getBoundingClientRect(), label = c.lastElementChild;
            return rect.width < 44 || rect.height < 44 || !label.textContent ||
              label.scrollWidth > label.clientWidth + 1 ||
              !c.contains(document.elementFromPoint(rect.left + rect.width/2,rect.top + rect.height/2));
          }).map(c => c.textContent)
        };
      });
      assert.ok(check.safe && check.count >= 5 && !check.blocked.length && check.left >= 23 &&
        check.right <= width && Math.abs(check.inset - 34) <= 1, JSON.stringify({width,height,check}));
      if (width === 1138 || width === 712) {
        const initial = await jump.boundingBox();
        await jump.tap();
        await page.waitForFunction(() => document.getElementById('wowJump').dataset.direction === 'up');
        await page.waitForFunction(() => getComputedStyle(document.querySelector('#wowJump span'), '::before').opacity === '1');
        const ink = await jump.evaluate(b => {
          const css = getComputedStyle(b.firstElementChild, '::before');
          return [css.opacity, css.transitionDuration];
        });
        assert.equal(ink[0], '1');
        assert.ok(parseFloat(ink[1]) <= .001, 'Reduced motion allows the shell’s 0.01ms reset');
        const after = await jump.boundingBox();
        assert.ok(Math.abs(initial.y - after.y) <= 4 && Math.abs(initial.height - after.height) <= 1, JSON.stringify({initial, after}));
        if (process.env.WOW_DOCK_SHOTS) {
          await page.screenshot({path:path.join(process.env.WOW_DOCK_SHOTS, app + '-' + engine.name() + '-' + width + '.png')});
        }
        await jump.tap();
        await page.waitForFunction(() => scrollY === 0);
      }
    }
    await page.evaluate(() => {
      const root = document.documentElement;
      root.style.removeProperty('--wow-safe-bottom');
      root.style.removeProperty('--wow-safe-left');
    });
    const before = await counts();
    await add.tap();
    await sheet.waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const [width,height] of [[1600,1000],[1000,1600],[1138,712],[712,1138],[740,360],[640,320]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      // Accounting deliberately closes the anchored fan on viewport change.
      // Reopen from the rotated dock and check each target at its new location.
      if(app==='accounting'&&await sheet.count()===0){await add.tap();await sheet.waitFor();}
      const status = await sheet.evaluate(el => {
        const r = el.getBoundingClientRect();
        const doc = document.documentElement;
        const content = el.querySelector('div');
        const controls = [...el.querySelectorAll('button')];
        return {
          compact:r.width<=619&&r.width<=innerWidth+1&&
            Math.abs(r.left+r.width/2-innerWidth/2)<=1&&controls.length<=6&&
            !!el.querySelector('.wow-arc>button[data-quick-action]'),
          full:r.width >= doc.clientWidth - 2 && r.height >= doc.clientHeight - 2,
          overflow:content.scrollWidth - content.clientWidth,
          count:controls.length,
          blocked:controls.filter(b => {
            const box = b.getBoundingClientRect();
            return box.height < 43 || box.width < 43 || box.left < -1 || box.top < -1 ||
              box.bottom > innerHeight + 1 || box.right > innerWidth + 1 ||
              !b.contains(document.elementFromPoint(box.left + box.width/2, box.top + box.height/2));
          }).map(b => b.textContent)
        };
      });
      assert.ok(status.count > 1 && (app==='accounting'?status.compact:status.full) && status.overflow <= 1 && !status.blocked.length, JSON.stringify({width,height,status}));
    }
    // The showroom has the original full-height scrollable list.
    // The accounting fan uses bounded pages instead of overflowing rows.
    if(app==='showroom'){
    // Even if accessibility zoom or safe areas exhaust the available height,
    // only the choices should scroll. Back must still be immediately reachable.
    await page.evaluate(() => document.documentElement.style.setProperty('--wow-safe-bottom','110px'));
    const choices = sheet.locator(':scope > div');
    // WebKit can finish a rotation after the first scripted scroll.
    await page.waitForFunction(() => {
      const list = document.querySelector('#wowQuickCreate:is([open],[data-quick-open]) > div');
      return list && list.scrollHeight > list.clientHeight + 1;
    });
    await page.waitForFunction(() => {
      const list = document.querySelector('#wowQuickCreate:is([open],[data-quick-open]) > div');
      if (!list || list.scrollHeight <= list.clientHeight) return false;
      if (list.scrollTop > 0 && list.scrollHeight - list.clientHeight - list.scrollTop < 2) return true;
      list.scrollTop = list.scrollHeight;
      return false;
    });
    assert.ok(await choices.evaluate(el => {
      const last = [...el.querySelectorAll('button')].pop();
      const r = last.getBoundingClientRect();
      return r.top >= el.getBoundingClientRect().top - 1 &&
        r.bottom <= el.getBoundingClientRect().bottom + 1 &&
        last.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2));
    }));
    }else{
      const arc=sheet.locator('.wow-arc');
      assert.ok(await arc.isVisible());
      assert.ok(await arc.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    const close = sheet.locator('header button').first();
    assert.ok(await close.evaluate(b => {
      const r = b.getBoundingClientRect();
      return r.top >= 0 && b.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2));
    }));
    await close.tap();
    await sheet.waitFor({state:'hidden'});
    await page.evaluate(() => document.documentElement.style.removeProperty('--wow-safe-bottom'));
    await page.setViewportSize({width:1600,height:1000});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await add.tap();
    await sheet.waitFor();
    await page.keyboard.press('Escape');
    await sheet.waitFor({state:'hidden'});
    await add.tap();
    const target = app === 'showroom' ? 'select-client-type' : 'add-product';
    await sheet.locator('[data-quick-action="' + target + '"]').tap();
    await page.locator('#page-' + target + '.active').waitFor();
    await page.locator('.page.active .sct-back-btn:visible').first().tap();
    await add.waitFor();
    assert.deepEqual(await counts(), before);
    assert.deepEqual(errors, []);
  });
}
