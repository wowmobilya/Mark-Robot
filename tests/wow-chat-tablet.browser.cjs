'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { prepare } = require('./fixtures/chat-reentry.cjs');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;

for (const lang of ['ar', 'en']) {
  test('WOW Chat touch tablet keeps one pane and preserves a usable conversation and draft with large text • ' + lang, async t => {
    const browser = await engine.launch(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH } : {});
    t.after(() => browser.close());
    const page = await browser.newPage({
      hasTouch: true, isMobile: true, screen: { width:777, height:1164 }, reducedMotion: 'reduce', viewport: { width: 720, height: 1024 }
    });
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      window.WFMarkChatApp = true;
      localStorage.setItem('wf.chat.pinInbox.v1','1');
      document.addEventListener('DOMContentLoaded', () => document.documentElement.dataset.wfChatApp = '');
    });
    await prepare(page, { lang, employee: true });
    await page.locator('[data-msg="64"]').waitFor();
    const field = page.locator('.wf-chat-composer textarea');
    const draft = lang === 'ar' ? 'رسالة' : 'Draft';
    await field.fill(draft);
    const toggle=page.locator('.wf-chat-pane-toggle'),pin=page.locator('.wf-chat-pane-pin');
    for(const [width,height] of [[777,1164],[1164,777],[800,1280],[1280,800],[1366,854],[390,844],[844,390],[777,1164]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.documentElement.style.fontSize='21px');
      await page.locator('.wf-chat[data-compact-chat] .wf-chat-main').waitFor();
      assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
      assert.equal(await toggle.isVisible() || await pin.isVisible(),false);
      assert((await page.locator('.wf-chat-main').boundingBox()).width >= width - 4);
      assert.equal(await field.inputValue(),draft);
    }
    await page.locator('.wf-chat-head .wf-chat-back').tap();
    await page.locator('.wf-chat-side').waitFor();
    assert.equal(await page.locator('.wf-chat-main').isVisible(),false);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf.chat.pinInbox.v1')),'1');
  });
  test('WOW Chat desktop preserves a usable conversation and draft with large text • ' + lang, async t => {
    const browser = await engine.launch(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH } : {});
    t.after(() => browser.close());
    const page = await browser.newPage({
      hasTouch: false, isMobile: false, reducedMotion: 'reduce', viewport: { width: 720, height: 1024 }
    });
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      window.WFMarkChatApp = true;
      document.addEventListener('DOMContentLoaded', () => document.documentElement.dataset.wfChatApp = '');
    });
    await prepare(page, { lang, employee: true });
    await page.locator('[data-msg="64"]').waitFor();
    const field = page.locator('.wf-chat-composer textarea');
    const draft = lang === 'ar' ? 'رسالة' : 'Draft';
    await field.fill(draft);
    const toggle=page.locator('.wf-chat-pane-toggle'),pin=page.locator('.wf-chat-pane-pin');
    assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
    await toggle.click();await pin.click();
    assert.equal(await pin.getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf.chat.pinInbox.v1')),'1');
    await toggle.click();
    assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
    await toggle.click();await pin.click();
    await page.setViewportSize({width:390,height:800});
    assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
    assert.equal(await toggle.isVisible(),false);
    assert.equal(await field.inputValue(),draft);
    for (const [width, height, size] of [[720, 1024, 24], [834, 1194, 22], [1024, 768, 24], [1280, 800, 20], [960, 320, 24], [768, 1024, 16]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(size => {
        document.documentElement.style.fontSize = size + 'px';
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, size);
      const side = await page.locator('.wf-chat-side').boundingBox();
      const main = await page.locator('.wf-chat-main').boundingBox();
      assert(main.width >= width * .54, width + 'px conversation shrank to ' + main.width);
      assert.equal(side.x > main.x, lang === 'ar');
      assert((await field.boundingBox()).width >= 145, width + 'px typing area');
      assert.equal(await field.inputValue(), draft);
      const rooms = page.locator('.wf-chat-rooms');
      assert((await rooms.boundingBox()).height >= 88, width + 'px inbox must fit a full row');
      if (height <= 320) {
        const firstRoom = rooms.locator('.wf-chat-room').first();
        const composer = await field.boundingBox();
        await firstRoom.scrollIntoViewIfNeeded();
        const row = await firstRoom.boundingBox();
        assert(row.y >= 0 && row.y + row.height <= height + 1, 'clipped room after sidebar scroll');
        assert.deepEqual(await field.boundingBox(), composer);
      }
      assert(await page.locator('.wf-chat-side,.wf-chat-main,.wf-chat-sidebar-tools,.wf-chat-composer')
        .evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth + 1)), width + 'px horizontal overflow');
    }
  });
}
