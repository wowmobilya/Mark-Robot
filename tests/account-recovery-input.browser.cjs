'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const origin = 'https://recovery.test/';
const assets = new Set([
  '/chat/brand.css', '/chat/fonts/alexandria.woff2', '/chat/fonts/manrope.woff2',
  '/management/icon-192.png', '/modules/account-recovery/dialog.css', '/modules/account-recovery/dialog.js'
]);

async function fixture(t, browser, { phone = true, startAtEmail = false } = {}) {
  const page = await browser.newPage({
    locale: 'ar', reducedMotion: 'reduce', serviceWorkers: 'block',
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: phone, hasTouch: phone
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === origin) return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><html lang="ar" dir="rtl" data-wf-account-state="locked">' +
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<link rel="stylesheet" href="/chat/brand.css"><link rel="stylesheet" href="/modules/account-recovery/dialog.css">' +
        '<script defer src="/modules/account-recovery/dialog.js"></script><body></body></html>'
    });
    if (url.origin + '/' === origin && !url.search && assets.has(url.pathname)) {
      return route.fulfill({ path: path.join(__dirname, '..', url.pathname) });
    }
    errors.push('Unexpected network request');
    return route.abort();
  });
  await page.clock.install();
  await page.goto(origin);
  await page.evaluate(() => {
    const calls = window.calls = [];
    const client = {
      async recoveryStart({ username, email }) {
        calls.push(['start', username, email]);
        return { accepted: true, requestId: 'fixture-' + calls.length };
      },
      async recoveryCode({ requestId }) {
        calls.push(['code', requestId]);
        return { ticket: 'fixture-ticket' };
      },
      async recoveryFinish({ requestId, ticket }) {
        calls.push(['finish', requestId, ticket === 'fixture-ticket']);
        throw Object.assign(new Error('private transport detail'), { code: 'NETWORK' });
      }
    };
    window.openReset = () => WFRecovery.forgot({ client, lang: 'ar', username: 'nour' });
    const clip = window.clip = { reads: 0, writes: [], mode: 'ok', value: '', handled: null };
    function result(value) {
      if (clip.mode === 'delay') return new Promise((resolve, reject) => {
        clip.finish = () => resolve(value);
        clip.deny = () => reject(new DOMException('Denied', 'NotAllowedError'));
      });
      if (clip.mode === 'deny') throw new DOMException('Denied', 'NotAllowedError');
      return value;
    }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      async readText() { ++clip.reads; return result(clip.value); },
      async writeText(value) { clip.writes.push(value); return result(); }
    } });
    // Give both long-press paste and Ctrl+V private test data. Never read the system
    // clipboard or allow a missed preventDefault() to insert its contents.
    document.addEventListener('paste', event => {
      const transfer = new DataTransfer();
      transfer.setData('text/plain', clip.value);
      Object.defineProperty(event, 'clipboardData', { value: transfer });
    }, true);
    document.addEventListener('paste', event => {
      clip.handled = event.defaultPrevented;
      event.preventDefault();
    });
  });

  const dialog = page.locator('#wowRecovery');
  const otp = dialog.locator('[name=otp]');
  const paste = dialog.locator('.wfr-clipboard button').first();
  const copy = dialog.locator('.wfr-clipboard button').last();
  const message = dialog.locator('.wfr-error');
  const submit = dialog.locator('.wfr-primary');
  const open = async () => {
    await page.evaluate(() => openReset());
    await dialog.locator('[name=email]').fill('nour@example.test');
    await submit.click();
    await otp.waitFor();
  };
  const check = async expected => {
    assert.equal(await otp.inputValue(), expected);
    const boxes = Array.from({ length: 6 }, (_, i) => expected[i] || '');
    assert.deepEqual(await dialog.locator('.wfr-pin span').allTextContents(), boxes);
    assert.equal(await copy.isEnabled(), expected.length === 6);
    assert.equal(await submit.isEnabled(), expected.length === 6);
  };
  const startDelayed = async button => {
    await otp.fill('123456');
    await page.evaluate(() => {
      Object.assign(clip, { mode: 'delay', value: '654321', finish: null, deny: null });
    });
    await button.tap();
    assert.equal(await page.evaluate(() => typeof clip.finish), 'function');
  };
  if (startAtEmail) await page.evaluate(() => openReset());
  else await open();
  return { page, dialog, otp, paste, copy, message, open, check, startDelayed, submit };
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + ' | Arabic recovery input and retry behavior', async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());

    for (const method of ['paste event', 'paste button', 'Ctrl+V']) {
      await t.test(method + ' accepts only six digits and preserves existing input on rejection', async t => {
        const { page, otp, paste, check } = await fixture(t, browser, { phone: method !== 'Ctrl+V' });
        const cases = [
          ['012-345', '012345'], ['\u200f٠١٢\u00a0٣٤٥\u200e', '012345'],
          ['\u2066۰۹۸-۷۶۵\u2069', '098765'], ['\u061c 01 ٢٣ ۴۵ ', '012345'],
          ['0123456'], ['١٢٣٤٥٦٧٨'], ['12345'], ['رمزك ١٢٣٤٥٦'], ['012345abc'], ['12.3456'], [''],
          ['1234567', '987654', '987654']
        ];
        for (const [value, expected = '87', initial = '٨٧'] of cases) {
          await otp.fill(initial);
          await page.evaluate(value => { clip.value = value; clip.handled = null; }, value);
          if (method === 'paste button') await paste.tap();
          else {
            if (method === 'Ctrl+V') await otp.press('Control+v');
            else await otp.dispatchEvent('paste', { bubbles: true, cancelable: true });
            assert.equal(await page.evaluate(() => clip.handled), true, 'Paste must cancel default insertion');
          }
          await check(expected);
        }
        assert.equal(await page.evaluate(() => clip.reads), method === 'paste button' ? cases.length : 0);
      });
    }

    await t.test('input-only paste fallback rejects incomplete, mixed and excess digits', async t => {
      const { otp, check } = await fixture(t, browser);
      await otp.fill('١٧');
      for (const [raw, expected] of [['123', '17'], ['ID 123456', '17'], ['1234567', '17'], ['۰۱۲-۳۴۵', '012345']]) {
        await otp.evaluate((el, raw) => {
          el.value = raw;
          el.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }));
        }, raw);
        await check(expected);
      }
    });

    await t.test('unavailable and denied clipboard preserve manual input and allow manual paste', async t => {
      const { page, otp, paste, copy, message, check } = await fixture(t, browser);
      for (const mode of ['deny', 'unavailable']) {
        await page.evaluate(mode => {
          clip.mode = mode;
          if (mode === 'unavailable') Object.defineProperty(navigator, 'clipboard', { value: undefined });
        }, mode);
        await otp.fill('۱۲۳');
        await paste.tap();
        await check('123');
        assert.match(await message.textContent(), /لصق/);
        await page.evaluate(() => { clip.value = '٦٥٤٣٢١'; });
        await otp.dispatchEvent('paste', { bubbles: true, cancelable: true });
        await check('654321');
        assert.equal(await message.textContent(), '');
        await copy.tap();
        assert.match(await message.textContent(), /نسخ/);
        await check('654321');
      }
    });

    await t.test('copy feedback reflects actual result and denial selects all six digits', async t => {
      const { page, otp, copy, message, check } = await fixture(t, browser);
      await otp.fill('٠١٢٣٤٥');
      await page.evaluate(() => { clip.mode = 'delay'; });
      await copy.tap();
      assert.deepEqual(await page.evaluate(() => clip.writes), ['012345']);
      assert.equal(await copy.textContent(), 'نسخ الرمز');
      await page.evaluate(() => clip.finish());
      assert.equal(await copy.textContent(), 'تم النسخ');
      await page.evaluate(() => { clip.mode = 'deny'; });
      await copy.tap();
      assert.equal(await copy.textContent(), 'نسخ الرمز');
      assert.match(await message.textContent(), /نسخ/);
      await page.evaluate(() => { clip.mode = 'ok'; });
      await copy.tap();
      assert.equal(await copy.textContent(), 'تم النسخ');
      assert.equal(await message.textContent(), '');
      await otp.fill('۴۵۶۷۸۹');
      assert.equal(await copy.textContent(), 'نسخ الرمز');
      await page.evaluate(() => { clip.mode = 'deny'; });
      await copy.tap();
      await check('456789');
      assert.equal(await copy.textContent(), 'نسخ الرمز');
      assert.match(await message.textContent(), /نسخ/);
      assert.deepEqual(await otp.evaluate(el => [document.activeElement === el, el.selectionStart, el.selectionEnd]), [true, 0, 6]);
    });

    await t.test('late clipboard results never replace edits or show stale feedback', async t => {
      const { page, otp, paste, copy, message, check, startDelayed } = await fixture(t, browser);
      for (const button of [paste, copy]) {
        for (const outcome of ['finish', 'deny']) {
          await startDelayed(button);
          await otp.fill('09');
          await page.evaluate(outcome => clip[outcome](), outcome);
          await check('09');
          assert.equal(await message.textContent(), '');
          assert.equal(await copy.textContent(), 'نسخ الرمز');
        }
      }
    });

    await t.test('Back and clear isolate pending clipboard operations from reopened dialog', async t => {
      const { page, dialog, otp, paste, copy, message, open, check, startDelayed } = await fixture(t, browser);
      for (const close of ['back', 'clear']) {
        for (const button of [paste, copy]) {
          await startDelayed(button);
          if (close === 'back') await dialog.locator('.wfr-secondary').tap();
          else await page.evaluate(() => WFRecovery.clear());
          assert.equal(await dialog.count(), 0);
          await open();
          await otp.fill('47');
          await page.evaluate(close => close === 'back' ? clip.finish() : clip.deny(), close);
          await check('47');
          assert.equal(await message.textContent(), '');
          assert.equal(await copy.textContent(), 'نسخ الرمز');
        }
      }
    });

    await t.test('invalid email keeps focus and never sends a request', async t => {
      const { page, dialog, message, submit } = await fixture(t, browser, { startAtEmail: true });
      const email = dialog.locator('[name=email]');
      for (const value of ['missing-at', 'nour@example', 'nour..nour@example.test']) {
        await email.fill(value);
        await submit.tap();
        assert.deepEqual(await page.evaluate(() => calls), []);
        assert.equal(await email.evaluate(el => el === document.activeElement), true);
        assert.match(await message.textContent(), /البريد/);
      }
    });

    await t.test('editing and resubmitting identical details resumes the same request and countdown', async t => {
      const { page, dialog, otp, submit } = await fixture(t, browser);
      await otp.fill('123');
      await dialog.getByRole('button', { name: 'تعديل البريد' }).tap();
      await page.clock.fastForward(30000);
      assert.equal(await dialog.locator('[name=username]').inputValue(), 'nour');
      assert.equal(await dialog.locator('[name=email]').inputValue(), 'nour@example.test');
      await submit.tap();
      await otp.waitFor();
      const resend = dialog.getByRole('button', { name: /إعادة الإرسال/ });
      assert.equal(await resend.isDisabled(), true);
      await page.clock.fastForward(31000);
      assert.equal(await resend.isEnabled(), true);
      await otp.fill('012345');
      await submit.tap();
      await dialog.locator('[name=password]').waitFor();
      assert.deepEqual(await page.evaluate(() => calls), [
        ['start', 'nour', 'nour@example.test'], ['code', 'fixture-1']
      ]);
    });

    await t.test('a changed username or email cannot reuse the previous request', async t => {
      const { page, dialog, otp, submit } = await fixture(t, browser);
      for (const [field, value] of [['username', 'sara'], ['email', 'sara@example.test']]) {
        await dialog.getByRole('button', { name: 'تعديل البريد' }).tap();
        await dialog.locator('[name=' + field + ']').fill(value);
        await submit.tap();
        await otp.waitFor();
      }
      await otp.fill('012345');
      await submit.tap();
      assert.deepEqual(await page.evaluate(() => calls), [
        ['start', 'nour', 'nour@example.test'], ['start', 'sara', 'nour@example.test'],
        ['start', 'sara', 'sara@example.test'], ['code', 'fixture-3']
      ]);
    });

    await t.test('interrupted final save shows uncertainty and never repeats the write', async t => {
      const { page, dialog, otp, submit, message } = await fixture(t, browser);
      await otp.fill('012345');
      await submit.tap();
      for (const field of ['password', 'repeat']) {
        await dialog.locator('[name=' + field + ']').fill('fixture-new-password');
      }
      await submit.tap();
      await page.clock.fastForward(65000);
      assert.match(await message.textContent(), /لم يتأكد الحفظ/);
      assert.doesNotMatch(await dialog.textContent(), /private transport detail/);
      assert.equal(await dialog.locator('input[type=password]').count(), 0);
      assert.deepEqual(await page.evaluate(() => calls), [
        ['start', 'nour', 'nour@example.test'], ['code', 'fixture-1'], ['finish', 'fixture-1', true]
      ]);
    });
  });
}
