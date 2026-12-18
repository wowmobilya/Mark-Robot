'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const script = path.resolve(__dirname, '../modules/business-apps/sections.js');

for (const [engine, app, lang] of [[chromium, 'accounting', 'en'], [webkit, 'showroom', 'ar']]) {
  test(app + ' preserves scroll return across unrelated renders and avoids redundant DOM writes', async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const p = await browser.newPage({ viewport: { width: 390, height: 720 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    await p.setContent(`<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-wf-account-state="ready">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>main{height:6000px}.wow-reading{position:fixed;bottom:10px;height:48px;width:48px}</style>
      <main id="mainContent">
        <section class="page active" id="page-products">
          <div class="co-page-sticky">
            <div class="co-toolbar-row"><input class="wf-smart-search" id="prSearch"></div>
            <div class="co-stats-bar" id="prStats"></div>
          </div>
          <div id="prGrid"></div>
        </section>
        <section class="page" id="page-companies"></section>
      </main></html>`);
    await p.evaluate(app => {
      window.WFWorkspaceUI = {};
      window.WFBusinessApp = app;
      window.WFMarkSectionIcons = { svg: () => '' };
      window.WFAccountAccess = { canRoute: () => true, can: () => true, cartKey: () => 'demo' };
      window.S = { products: [] };
      window.settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, app);
    await p.addScriptTag({ path: script });
    const reading = p.locator('.wow-reading');
    await p.evaluate(async () => {
      await settle();
      scrollTo(0, 4000);
      await settle();
      scrollTo(0, 3900);
      await settle();
    });
    await reading.waitFor({timeout:3000});
    const writes = await p.evaluate(async () => {
      const button = document.querySelector('.wow-reading');
      let count = 0;
      const changes = new MutationObserver(batch => { count += batch.length; });
      changes.observe(button, { attributes:true });
      for(let i=1;i<=12;i++) {
        scrollTo(0, 3900-i*10);
        await settle();
      }
      changes.disconnect();
      return count;
    });
    await p.evaluate(()=>{
      const el=document.createElement('div');
      el.className='modal-ov open';document.querySelector('#mainContent').append(el);
    });
    await p.waitForFunction(()=>document.querySelector('.wow-reading').hasAttribute('data-wow-covered'));
    await p.locator('.modal-ov').evaluate(el=>el.remove());
    await p.waitForFunction(()=>!document.querySelector('.wow-reading').hasAttribute('data-wow-covered'));
    await reading.tap();
    await p.evaluate(async () => {
      await settle();
      document.querySelector('#page-companies').classList.add('wow-has-empty');
      await settle();
    });
    const preserved = await reading.evaluate(el => !el.hidden && el.classList.contains('is-return'));
    let reads = 0;
    if(app === 'showroom') {
      reads = await p.evaluate(async () => {
        let accesses = 0;
        const products = Array.from({ length:5000 }, (_,i) => ({
          get id() { accesses++; return String(i); }, priceA:10
        }));
        S.products = products;
        const grid = document.querySelector('#prGrid');
        grid.innerHTML = Array.from({length:24},(_,i) =>
          '<div class="pr-card-new" data-product-id="'+(4999-i)+'"><div class="pr-card-new-img"></div><div class="pr-card-new-actions"></div></div>').join('');
        await settle();
        const reads = accesses;
        window.WOWStatementCore = { cents: n => n*100 };
        window.getTierPrice = p => p.priceA;
        window.qblAddToInvoice = ({currentProduct}) => { window.submitted = currentProduct; return true; };
        const button = grid.querySelector('.wow-add-cart');
        button.click();
        if(window.submitted !== products.at(-1)) throw Error('wrong product');
        window.submitted = null;
        products.pop();
        button.click();
        if(window.submitted) throw Error('removed product added');
        return reads;
      });
    }
    t.diagnostic(JSON.stringify({ writes, preserved, reads }));
    assert.equal(writes, 0);
    assert.equal(preserved, true);
    assert.ok(reads <= 5000);
    await reading.tap();
    await p.evaluate(() => settle());
    assert.equal(await p.evaluate(() => scrollY), 3780);
    await p.evaluate(async () => {
      scrollTo(0, 3500);
      await settle();
    });
    await reading.tap();
    await p.evaluate(async () => {
      document.querySelector('#page-products').classList.remove('active');
      document.querySelector('#page-companies').classList.add('active');
      await settle();
    });
    assert.equal(await reading.isHidden(), true);
    assert.deepEqual(errors, []);
  });
}
