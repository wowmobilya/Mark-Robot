'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const origin = 'https://recovery.test/';
const email = 'nour@example.test';
const assets = new Set([
  '/chat/brand.css', '/chat/fonts/alexandria.woff2', '/chat/fonts/manrope.woff2',
  '/management/icon-192.png', '/modules/account-recovery/dialog.css', '/modules/account-recovery/dialog.js'
]);

// Run the production dialog in isolation. No app service, user session or mailbox is contacted.
async function fixture(t, browser, phone = false) {
  const lang = phone ? 'ar' : 'en';
  const page = await browser.newPage({
    locale: lang, reducedMotion: 'reduce', colorScheme: phone ? 'light' : 'dark',
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === origin) return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><html data-wf-account-state="ready">' +
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<link rel="stylesheet" href="/chat/brand.css"><link rel="stylesheet" href="/modules/account-recovery/dialog.css">' +
        '<script defer src="/modules/account-recovery/dialog.js"></script><body><button id="opener">WOW</button></body></html>'
    });
    if (url.origin + '/' === origin && !url.search && assets.has(url.pathname)) {
      return route.fulfill({ path: path.join(__dirname, '..', url.pathname) });
    }
    errors.push('Unexpected request from recovery dialog');
    return route.abort();
  });
  await page.clock.install();
  await page.goto(origin);
  await page.evaluate(lang => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.dataset.theme = lang === 'ar' ? 'light' : 'dark';
    document.querySelector('#opener').focus();
    const state = { authenticated: true, workspaceId: 'company-a', authGeneration: 1,
      currentAccount: { id: 'employee', role: 'sales', username: 'nour', sessionVersion: 1 } };
    const calls = [];
    const status = { configured: true, required: true, reauthenticate: false };
    const fail = code => { throw Object.assign(new Error('Service detail must stay private'), { code }); };
    let counter = 0;
    const request = () => ({ accepted: true, requestId: 'request-' + ++counter });
    const client = {
      getSnapshot: () => state, isRemote: () => true,
      async recoveryStatus() { calls.push('status'); return status; },
      async recoverySend({ email, locale, currentPassword }) {
        calls.push(['send', email, locale]);
        if (status.reauthenticate && currentPassword !== 'fixture-current') fail('REAUTH_REQUIRED');
        return request();
      },
      async recoveryConfirm({ requestId, code }) {
        calls.push(['confirm', requestId, code]);
        if (code !== '012345') fail('INVALID_CODE');
        status.required = false;
        return { verified: true };
      },
      async recoveryStart({ username, email, locale }) {
        calls.push(['start', username, email, locale]);
        return request();
      },
      async recoveryCode({ requestId, code }) {
        calls.push(['code', requestId, code]);
        return { ticket: 'fixture-ticket' };
      },
      async recoveryFinish({ requestId, ticket, newPassword }) {
        calls.push(['finish', requestId, ticket === 'fixture-ticket', newPassword === 'fixture-new-password']);
        return { changed: true };
      }
    };
    function signOut() {
      calls.push('signOut');
      state.authenticated = false;
      html.dataset.wfAccountState = 'locked';
      WFRecovery.clear();
    }
    const account = () => WFRecovery.account({ client, lang, signOut });
    const forgot = () => WFRecovery.forgot({ client, lang, username: 'nour', customer: () => calls.push('customer') });
    window.mock = { calls, status, client, state, account, forgot, fail };
  }, lang);

  const dialog = page.locator('#wowRecovery');
  const field = name => dialog.locator('[name="' + name + '"]');
  const submit = () => dialog.locator('.wfr-primary').click();
  const step = async name => {
    await page.locator('#wowRecovery[open][data-step=' + name + ']').waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    assert.equal(await dialog.evaluate(el => el.matches(':modal')), true);
    assert.equal(await dialog.getAttribute('dir'), phone ? 'rtl' : 'ltr');
    const overflow = await dialog.locator('.wfr-view').evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(overflow <= 1, name + ' overflows by ' + overflow + 'px');
  };
  const privateState = async () => {
    assert.equal(page.url(), origin);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
    assert.doesNotMatch(await page.content(), /fixture-ticket|fixture-new-password|fixture-current|request-\d+|Service detail/);
  };
  const preview = async name => {
    const folder = process.env.WOW_RECOVERY_PREVIEW;
    if (folder && browser.browserType() === chromium) {
      await dialog.locator('img').evaluate(img => img.decode());
      await page.screenshot({ path: path.join(folder, name + '-recovery.png'), animations: 'disabled' });
    }
  };
  return { page, dialog, field, submit, step, privateState, preview, calls: () => page.evaluate(() => mock.calls) };
}

for (const engine of [chromium, webkit]) {
  test('WOW account recovery · ' + engine.name(), async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());

    await t.test('mandatory RTL enrollment, resend and Arabic PIN, once per account', async t => {
      const { page, dialog, field, submit, step, preview, privateState, calls } = await fixture(t, browser, true);
      await page.evaluate(() => mock.account());
      await step('email');
      assert.equal(await dialog.locator('.wfr-who').innerText(), 'nour');
      await page.keyboard.press('Escape');
      await page.touchscreen.tap(5, 5);
      await step('email');
      await field('email').fill(email);
      await preview('entry');
      await submit();
      await step('code');
      const otp = field('otp');
      const resend = dialog.locator('.wfr-more button').last();
      assert.equal(await otp.getAttribute('autocomplete'), 'one-time-code');
      assert.equal(await otp.getAttribute('inputmode'), 'numeric');
      assert.equal(await resend.isDisabled(), true);
      await otp.fill('٠١٢');
      assert.equal(await dialog.locator('.wfr-primary').isDisabled(), true);
      await preview('code');
      await otp.fill('٩٩٩٩٩٩');
      await submit();
      await dialog.locator('[role=alert]').waitFor();
      await privateState();
      await page.clock.fastForward(61000);
      await resend.click();
      assert.equal(await otp.inputValue(), '');
      await page.setViewportSize({ width: 320, height: 360 });
      await step('code');
      await otp.fill('٠١٢٣٤٥');
      assert.deepEqual(await dialog.locator('.wfr-pin span').allTextContents(), Array.from('012345'));
      await submit();
      await step('done');
      assert.equal(await dialog.locator('h2').innerText(), 'تم تأكيد بريدك');
      await submit();
      await page.evaluate(() => { mock.account(); mock.state.authGeneration++; mock.account(); });
      assert.equal(await dialog.count(), 0);
      assert.deepEqual(await calls(), ['status', ['send', email, 'ar'], ['confirm', 'request-1', '999999'],
        ['send', email, 'ar'], ['confirm', 'request-2', '012345'], 'status']);
      await privateState();
    });

    await t.test('failed reauthentication clears password and allows sign-out without bypass', async t => {
      const { page, dialog, field, submit, step, privateState, calls } = await fixture(t, browser);
      await page.evaluate(() => { mock.status.reauthenticate = true; mock.account(); });
      await step('email');
      assert.equal(await dialog.evaluate(el => getComputedStyle(el).colorScheme), 'dark');
      await field('email').fill(email);
      await field('current').fill('fixture-invalid');
      await submit();
      await dialog.locator('[role=alert]').waitFor();
      assert.equal(await field('current').inputValue(), '');
      assert.equal(await field('email').inputValue(), email);
      await privateState();
      await field('current').fill('fixture-current');
      await submit();
      await step('code');
      await page.keyboard.press('Escape');
      await dialog.locator('.wfr-secondary').click();
      assert.equal(await dialog.count(), 0);
      assert.deepEqual(await calls(), ['status', ['send', email, 'en'], ['send', email, 'en'], 'signOut']);
      await privateState();
    });

    await t.test('customer fallback, private reset response and successful password change', async t => {
      const { page, dialog, field, submit, step, privateState, calls } = await fixture(t, browser);
      await page.evaluate(() => mock.forgot());
      await step('email');
      await dialog.locator('.wfr-more button').click();
      assert.equal(await dialog.count(), 0);
      assert.deepEqual(await calls(), ['customer']);
      await page.evaluate(() => mock.forgot());
      assert.equal(await field('username').inputValue(), 'nour');
      await field('email').fill(email);
      await submit();
      await step('code');
      assert.match(await dialog.locator('#wowRecoveryHint').innerText(), /If the details match/);
      await field('otp').fill('۱۲۳۴۵۶');
      await submit();
      await step('new');
      await field('password').fill('fixture-new-password');
      await field('repeat').fill('fixture-mismatch');
      await submit();
      await dialog.locator('[role=alert]').waitFor();
      await privateState();
      await field('repeat').fill('fixture-new-password');
      await submit();
      await step('done');
      assert.equal(await dialog.locator('h2').innerText(), 'Password saved');
      await submit();
      assert.equal(await dialog.count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'opener');
      assert.deepEqual(await calls(), ['customer', ['start', 'nour', email, 'en'], ['code', 'request-1', '123456'],
        ['finish', 'request-1', true, true]]);
      await privateState();
    });

    await t.test('customer, local, revoked and stale account responses cannot open enrollment', async t => {
      const { page, dialog, calls } = await fixture(t, browser);
      await page.evaluate(() => {
        mock.state.currentAccount.role = 'customer';
        mock.account();
        mock.state.currentAccount.role = 'owner';
        mock.client.isRemote = () => false;
        mock.account();
        mock.client.isRemote = () => true;
        mock.client.recoveryStatus = () => new Promise(resolve => { mock.resolve = resolve; });
        mock.account();
        mock.state.workspaceId = 'company-b';
        mock.client.recoveryStatus = async () => { mock.calls.push('revoked'); mock.fail('SESSION_REVOKED'); };
        mock.account();
        mock.resolve(mock.status);
      });
      assert.deepEqual(await calls(), ['revoked']);
      assert.equal(await dialog.count(), 0);
    });
  });
}
