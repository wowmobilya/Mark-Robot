'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium, webkit } = require('playwright');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
let browser;
test.before(async () => {
  browser = await engine.launch(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH } : {});
});
test.after(() => browser?.close());
async function fixture(t, os) {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
  });
  t.after(() => page.close());
  await page.route('https://phone.test/chat/', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chat</title><body><dialog><button>تنزيل</button></dialog></body></html>',
    }),
  );
  await page.goto('https://phone.test/chat/');
  await page.addScriptTag({ path: resolve(__dirname, '../modules/chat/phone-files.js') });
  await page.evaluate((os) => {
    window.WFMarkChatApp = true;
    const dialog = document.querySelector('dialog'),
      button = dialog.querySelector('button');
    window.records = [];
    window.controller = new AbortController();
    window.valid = true;
    const bridge = { postMessage: (msg) => records.push(msg) };
    if (os === 'android') window.WowChatDownloads = bridge;
    if (os === 'ios') window.WOWChatExport = bridge;
    dialog.showModal();
    button.onclick = (event) => {
      if (
        !WOWChatPhoneFiles.save({
          event,
          blob: new Blob(['fixture'], { type: 'application/pdf' }),
          name: 'خزانة.pdf',
          host: dialog,
          dialog,
          signal: controller.signal,
          allowed: () => valid && dialog.open,
        })
      )
        records.push('browser');
    };
  }, os);
  return page;
}
test('Android sends one explicit preview, ignores wrong replies and shows the confirmed folder in RTL', async (t) => {
  const page = await fixture(t, 'android');
  await page.locator('button').evaluate((b) => b.click());
  assert.equal(await page.evaluate(() => records.length), 0);
  await page.locator('button').tap();
  await page.waitForFunction(() => records.length === 1);
  const message = await page.evaluate(() => JSON.parse(records[0]));
  assert.match(message.id, /^[a-f0-9]{32}$/);
  assert.equal(message.name, 'خزانة.pdf');
  assert.equal(Buffer.from(message.bytes, 'base64').toString(), 'fixture');
  assert.equal(await page.locator('dialog').getAttribute('data-wow-download'), message.id);
  await page.evaluate(() => WowChatDownloads.onmessage({ data: '{"id":"bad","ok":true,"folder":"Audio"}' }));
  assert(await page.locator('button').isDisabled());
  await page.evaluate(
    (id) => WowChatDownloads.onmessage({ data: JSON.stringify({ id, ok: true, folder: 'Documents' }) }),
    message.id,
  );
  assert.equal(await page.locator('bdi').textContent(), 'WOW CHAT / Documents');
  assert.equal(await page.locator('dialog').getAttribute('data-wow-download'), null);
  assert(await page.locator('button').isEnabled());
});
test('iOS only notifies a token and releases the authorized bytes once', async (t) => {
  const page = await fixture(t, 'ios');
  await page.locator('button').tap();
  await page.waitForFunction(() => records.length);
  const token = await page.evaluate(() => records[0]);
  assert.match(token, /^[a-f0-9]{32}$/);
  const results = await page.evaluate(
    (id) => [WOWChatTakeExport('wrong'), WOWChatTakeExport(id), WOWChatTakeExport(id)],
    token,
  );
  assert.equal(results[0], null);
  assert.equal(results[1].name, 'خزانة.pdf');
  assert.equal(results[2], null);
  await page.evaluate((id) => WOWChatExportDone(id, 'Documents'), token);
  assert.equal(await page.locator('bdi').textContent(), 'WOW CHAT / Documents');
  await page.locator('button').tap();
  await page.waitForFunction(() => records.length === 2);
  assert.equal(
    await page.evaluate(() => {
      controller.abort();
      return WOWChatTakeExport(records[1]);
    }),
    null,
  );
});
test('losing access during conversion cannot publish the attachment; ordinary browsers keep Download', async (t) => {
  const page = await fixture(t, 'android');
  await page.evaluate(() =>
    document.querySelector('button').addEventListener('click', () => (window.valid = false)),
  );
  await page.locator('button').tap();
  await page.waitForFunction(() => !document.querySelector('button').disabled);
  assert.deepEqual(await page.evaluate(() => records), []);
  const web = await fixture(t, 'web');
  await web.locator('button').tap();
  assert.deepEqual(await web.evaluate(() => records), ['browser']);
});
