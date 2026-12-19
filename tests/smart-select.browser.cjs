'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

for (const engine of [chromium, webkit]) {
  if (process.env.BROWSER_ENGINE && process.env.BROWSER_ENGINE !== engine.name()) continue;
  test('WOW form choices preserve values, labels and cash form events on ' + engine.name(), async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ hasTouch: true, viewport: {width:320,height:620}, reducedMotion:'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.setContent(`<html lang="ar" dir="rtl" data-theme="dark">
      <label class="wf-fin-field"><span>الموظف</span><select name="employee" class="fc"></select></label>
      <select id="multi" class="fc" multiple><option>A</option></select>
      <select id="direct" class="fc" data-native-select><option>B</option></select></html>`);
    await page.evaluate(() => {
      window.WFBusinessApp = 'accounting';
      const select = document.querySelector('select');
      window.received = [];
      for (const key of ['input','change']) select.addEventListener(key, e => received.push(e.type));
      for (let i=0;i<143;i++) select.add(new Option('أحمد '+i, String(i)));
      select.add(new Option('İZMİR <b>5</b>', 'other'));
      select.options[5].disabled = true;
      select.options[6].hidden = true;
      select.selectedIndex = 130;
    });
    await page.addStyleTag({path:path.resolve(__dirname,'../smart-select.css')});
    await page.addScriptTag({path:path.resolve(__dirname,'../smart-select.js')});
    const control=page.locator('[name=employee]'), dialog=page.locator('#wfSmartChoice'), input=dialog.locator('input');
    await control.tap();
    assert.equal(await dialog.locator('h2').innerText(),'الموظف');
    assert.equal(await dialog.locator('[aria-pressed=true]').innerText(),'أحمد 130');
    assert.equal(await dialog.locator('.wc-row').count(),60);
    assert.equal(await dialog.locator('.wc-row:disabled').count(),1);
    await dialog.locator('.wc-more').tap();
    assert.equal(await dialog.locator('.wc-row').count(),120);
    await input.fill('احمد ١١٧');
    assert.equal(await dialog.locator('.wc-row').count(),1);
    await input.press('Enter');
    assert.equal(await control.inputValue(),'117');
    assert.deepEqual(await page.evaluate(() => received),['input','change']);
    await control.press('Alt+ArrowDown');
    await input.fill('izmir');
    assert.equal(await dialog.locator('.wc-row').innerText(),'İZMİR <b>5</b>');
    assert.equal(await dialog.locator('.wc-row b').count(),0);
    await input.fill('unmatched');
    assert.equal(await dialog.locator('.wc-empty').innerText(),'لا توجد نتائج');
    await dialog.locator('.wc-reset').tap();
    await page.keyboard.press('Escape');
    assert.equal(await dialog.count(),0);
    assert.equal(await control.inputValue(),'117');
    await control.click();
    await dialog.locator('[aria-pressed=true]').click();
    assert.deepEqual(await page.evaluate(() => received),['input','change']);
    await control.click();
    await control.evaluate(s => { s.disabled = true; });
    await dialog.waitFor({ state:'detached' });
    await page.evaluate(() => { for(const el of document.querySelectorAll('#multi,#direct')) el.click(); });
    assert.equal(await dialog.count(),0);
    assert.deepEqual(errors,[]);
  });
}
