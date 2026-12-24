'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const seen = require('./fixtures/seen-shell-prompts.cjs');
const base = path.resolve(__dirname, '..');

for (const engine of [chromium, webkit]) {
  test(engine.name() + ' owner reviews a local CSV and switches company without writes', async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 320, height: 620 }, hasTouch: true, locale: 'ar', serviceWorkers: 'block', reducedMotion: 'reduce' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://bank.test' || route.request().method() !== 'GET') return route.abort();
      if (url.pathname.endsWith('/wow-cloud-config.js')) {
        return route.fulfill({ contentType: 'text/javascript', body: 'window.WOW_CLOUD_CONFIG={enabled:false};' });
      }
      const file = path.resolve(base, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(base + path.sep)) return route.abort();
      try { await route.fulfill({ path: file }); } catch { await route.fulfill({ status: 404, body: '' }); }
    });
    await seen(page);
    await page.goto('https://bank.test/accounting/');
    await page.locator('#wfStartupCover').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => Boolean(window.WFFinanceEntry) && window.WFBusinessApp === 'accounting');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      await WFFinanceEntry.loadCore();
      window.WFFinanceEntry = { provide(mount) { window.mountFinance = mount; } };
      window.bankReads = [];
      window.qaAccount = { role: 'owner', workspaceId: 'sandbox', userId: 'qa-owner' };
      const boxes = [
        { id: 'bank-qa', accountKind: 'bank', name: 'حساب اختبار', currency: 'USD' },
        { id: 'box-qa', accountKind: 'cash', name: 'صندوق اختبار', currency: 'USD' }
      ];
      const ledger = [{ id: 'qa-movement', box: 'bank-qa', scope: 'finance', kind: 'income', day: '2026-12-24', amount: '25.00', currency: 'USD', reference: 'QA-01' }];
      const api = {
        can: () => true,
        getSession: () => window.qaAccount,
        request: async (action, filter) => {
          window.bankReads.push([action, filter]);
          if (action !== 'finance.list') throw Error('Unexpected write in review');
          if (filter.tab === 'ledger' && filter.box && window.pauseBankRead) await window.pauseBankRead;
          return { items: { boxes, ledger, resources: [], invoices: [] }[filter.tab] || [] };
        }
      };
      window.openFinanceForBank = async () => {
        window.renderedBankDesk?.dispose();
        document.querySelectorAll('.page.active').forEach(node => node.classList.remove('active'));
        let pane = document.getElementById('bank-test-finance');
        if (!pane) {
          // The shell's registry owns the real section for the current
          // access session. The test mounts the same Finance module with
          // an independent owner fixture while reusing the shell styles.
          pane = document.createElement('section');
          pane.id = 'bank-test-finance';
          pane.append(document.createElement('div'));
          pane.firstElementChild.className = 'wf-ops-body';
          document.body.append(pane);
        }
        pane.classList.add('active');
        window.renderedBankDesk = await mountFinance({ api, container: pane.querySelector('.wf-ops-body'), route: 'finance', lang: 'ar', params: { tab: 'ledger' } });
      };
    });
    if (!await page.evaluate(() => Boolean(window.WFBankReconciliation))) {
      await page.addScriptTag({ path: path.join(base, 'modules/finance/bank-reconciliation.js') });
      await page.addStyleTag({ path: path.join(base, 'modules/finance/bank-reconciliation.css') });
    }
    await page.addScriptTag({ path: path.join(base, 'modules/finance/workspace.js') });
    await page.evaluate(() => openFinanceForBank());
    const open = page.locator('#bank-test-finance button').filter({ hasText: /^تسوية كشف البنك$/ });
    await open.evaluate(button => button.click());
    const dialog = page.locator('dialog.wf-fin-bank-dialog[open]');
    await dialog.waitFor();
    await page.waitForFunction(() => document.querySelector('.wf-bank-form select')?.value === 'bank-qa');
    assert.equal(await dialog.getAttribute('dir'), 'rtl');
    assert.equal(await dialog.locator('.wf-bank-form select').first().locator('option').count(), 2);
    const csv = 'date,amount,currency,reference,description\n2026-12-24,25.00,USD,QA-01,"<img src=x>"\n2026-12-24,-25.00,USD,QA-02,سحب';
    const file = dialog.locator('input[type=file]');
    await file.setInputFiles({ name: 'qa.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const submit = dialog.locator('button[type=submit]');
    await submit.tap();
    await dialog.locator('.wf-bank-record').first().waitFor();
    assert.deepEqual(await dialog.locator('.wf-bank-record .wf-bank-state').allTextContents(), ['حركة مرشّحة', 'غير مطابق']);
    assert.equal(await dialog.locator('.wf-bank-record img').count(), 0);
    assert.match(await dialog.locator('.wf-bank-record').first().innerText(), /<img src=x>/);
    const geometry = await dialog.evaluate(node => ({
      width: node.scrollWidth,
      visible: node.clientWidth,
      touch: node.querySelector('button[type=submit]').getBoundingClientRect().height
    }));
    assert.ok(geometry.width <= geometry.visible + 1 && geometry.touch >= 44, JSON.stringify(geometry));
    if (process.env.WOW_BANK_SHOTS && engine === chromium) {
      await dialog.screenshot({ path: path.join(process.env.WOW_BANK_SHOTS, 'bank-review-phone-fixture.png'), animations: 'disabled' });
    }
    await page.setViewportSize({ width: 777, height: 1098 });
    assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    if (process.env.WOW_BANK_SHOTS && engine === chromium) {
      await dialog.screenshot({ path: path.join(process.env.WOW_BANK_SHOTS, 'bank-review-tablet-fixture.png'), animations: 'disabled' });
    }
    await page.evaluate(() => {
      window.pauseBankRead = new Promise(resolve => { window.resumeBankRead = resolve; });
    });
    await submit.tap();
    await page.waitForFunction(() => bankReads.filter(([, filter]) => filter.tab === 'ledger' && filter.box).length === 2);
    await page.evaluate(() => {
      qaAccount = { ...qaAccount, workspaceId: 'other-sandbox', role: 'staff' };
      dispatchEvent(new Event('wf-cloud-session-change'));
      resumeBankRead();
    });
    await page.waitForFunction(() => {
      const dialog = document.querySelector('dialog.wf-fin-bank-dialog[open]');
      return !dialog || (dialog.querySelector('.wf-bank-feedback').textContent.includes('تغيّرت صلاحية المالية.') &&
        !dialog.querySelector('.wf-bank-record') && !dialog.querySelector('input[type=file]').value);
    });
    assert.equal(await dialog.locator('.wf-bank-record').count(), 0);
    await page.evaluate(() => openFinanceForBank());
    assert.equal(await open.count(), 0);
    assert.deepEqual(await page.evaluate(() => bankReads.filter(([action]) => action !== 'finance.list')), []);
    assert.deepEqual(errors, []);
  });
}
