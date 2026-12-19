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
async function fixture(t, os, { streaming = false } = {}) {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
    ...(streaming ? { userAgent: 'Mozilla/5.0 (Linux; Android 15) MarkRobotAndroid/1 WowPartExport/1' } : {}),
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
          blob: window.exportBlob || new Blob(['fixture'], { type: 'application/pdf' }),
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

const partBytes = 256 * 1024;
const exportBytes = 19 * 1024 * 1024 + 137;
async function streamFixture(t, streaming = true) {
  const page = await fixture(t, 'android', { streaming });
  await page.evaluate(({ partBytes, exportBytes }) => {
    // Each block has a different pattern so a repeated, reordered or shortened
    // slice cannot pass. Keep only the validation result after each bridge message.
    const blocks = [];
    for (let offset = 0; offset < exportBytes; offset += partBytes) {
      const bytes = new Uint8Array(Math.min(partBytes, exportBytes - offset));
      for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37 + blocks.length * 13) & 255;
      blocks.push(bytes);
    }
    window.exportBlob = new Blob(blocks, { type: 'application/pdf' });
    window.parts = [];
    window.readLengths = [];
    const read = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (blob) {
      readLengths.push(blob.size);
      return read.call(this, blob);
    };
    window.reply = message => WowChatDownloads.onmessage({ data: JSON.stringify(message) });
    window.requestPart = next => reply({ id: records[0].id, next, length: Math.min(partBytes, exportBytes - next) });
    WowChatDownloads.postMessage = raw => {
      const message = JSON.parse(raw);
      if (!Object.hasOwn(message, 'bytes')) {
        records.push(message);
        return;
      }
      const { id, offset, bytes } = message;
      const binary = atob(bytes);
      let valid = id === records[0].id && offset === parts.length * partBytes;
      for (let i = 0; valid && i < binary.length; i++) {
        valid = binary.charCodeAt(i) === ((i * 37 + parts.length * 13) & 255);
      }
      parts.push({ valid, length: binary.length, encoded: bytes.length });
      const next = offset + binary.length;
      if (window.keepRequesting && next < exportBytes) queueMicrotask(() => requestPart(next));
    };
  }, { partBytes, exportBytes });
  await page.locator('button').tap();
  await page.waitForFunction(() => records.length > 0);
  return page;
}

test('Android exports a 19 MiB PDF on demand in bounded slices and waits for the final native receipt', async (t) => {
  const page = await streamFixture(t);
  const header = await page.evaluate(() => records[0]);
  assert.match(header.id, /^[a-f0-9]{32}$/);
  assert.deepEqual(header, { id: header.id, stream: true, size: exportBytes, name: 'خزانة.pdf', type: 'application/pdf' });
  await page.evaluate(() => reply({ id: 'different', next: 0, length: 1 }));
  assert.deepEqual(await page.evaluate(() => readLengths), []);
  await page.evaluate(() => {
    window.keepRequesting = true;
    requestPart(0);
  });
  const count = Math.ceil(exportBytes / partBytes);
  await page.waitForFunction(n => parts.length === n, count);
  const result = await page.evaluate(() => ({ parts, readLengths, records }));
  const lengths = Array(count - 1).fill(partBytes).concat(137);
  assert.deepEqual(result.records, [header]);
  assert.deepEqual(result.readLengths, lengths);
  assert.deepEqual(result.parts, lengths.map(length => ({ valid: true, length, encoded: 4 * Math.ceil(length / 3) })));
  assert(await page.locator('button').isDisabled());
  assert.equal(await page.locator('bdi').count(), 0);
  await page.evaluate(() => reply({ id: records[0].id, ok: true, folder: 'Documents' }));
  assert.equal(await page.locator('bdi').textContent(), 'WOW CHAT / Documents');
  assert(await page.locator('button').isEnabled());
  assert.equal(await page.locator('dialog').getAttribute('data-wow-download'), null);
});

test('aborting a pending Android slice releases the button and ignores late native replies', async (t) => {
  const page = await streamFixture(t);
  await page.evaluate(() => requestPart(0));
  await page.waitForFunction(() => parts.length === 1);
  const result = await page.evaluate(partBytes => {
    const nativeReply = WowChatDownloads.onmessage;
    const { id } = records[0];
    requestPart(partBytes);
    controller.abort();
    nativeReply({ data: JSON.stringify({ id, ok: true, folder: 'Documents' }) });
    return { id, records, readLengths, detached: WowChatDownloads.onmessage === null };
  }, partBytes);
  assert.deepEqual(result.records.slice(1), [{ id: result.id, cancel: true }]);
  assert.deepEqual(result.readLengths, [partBytes, partBytes]);
  assert(result.detached);
  assert(await page.locator('button').isEnabled());
  assert.equal(await page.locator('[data-wow-saved],[data-wow-download]').count(), 0);
  await page.evaluate(() => { window.controller = new AbortController(); });
  await page.locator('button').tap();
  const retry = await page.evaluate(() => ({ id: records.at(-1).id, count: parts.length }));
  assert.notEqual(retry.id, result.id);
  assert.equal(retry.count, 1);
  await page.evaluate(() => controller.abort());
});

test('Android rejects oversized requests and premature completion; old bridges use browser download', async (t) => {
  const page = await streamFixture(t);
  await page.evaluate(length => reply({ id: records[0].id, next: 0, length }), partBytes + 1);
  assert(await page.locator('button').isEnabled());
  assert.deepEqual(await page.evaluate(() => readLengths), []);
  const first = await page.evaluate(() => records);
  assert.deepEqual(first.slice(1), [{ id: first[0].id, cancel: true }]);
  await page.locator('button').tap();
  await page.evaluate(() => reply({ id: records.at(-1).id, ok: true, folder: 'Documents' }));
  assert.equal(await page.locator('bdi').count(), 0);
  assert(await page.locator('button').isEnabled());
  const second = await page.evaluate(() => records.slice(2));
  assert.deepEqual(second.slice(1), [{ id: second[0].id, cancel: true }]);
  const older = await streamFixture(t, false);
  assert.deepEqual(await older.evaluate(() => ({ records, readLengths })), { records: ['browser'], readLengths: [] });
});

test('removing access during a native export prevents the next slice from leaving the browser', async (t) => {
  const page = await streamFixture(t);
  await page.evaluate(() => requestPart(0));
  await page.waitForFunction(() => parts.length === 1);
  await page.evaluate(offset => {
    requestPart(offset);
    window.valid = false;
  }, partBytes);
  await page.waitForFunction(() => !document.querySelector('button').disabled);
  const result = await page.evaluate(() => ({ records, readLengths, delivered: parts.length }));
  assert.deepEqual(result.records.slice(1), [{ id: result.records[0].id, cancel: true }]);
  assert.deepEqual(result.readLengths, [partBytes, partBytes]);
  assert.equal(result.delivered, 1);
  assert.equal(await page.locator('[data-wow-saved],[data-wow-download]').count(), 0);
});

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
