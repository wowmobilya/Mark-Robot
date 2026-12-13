const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

const root = path.resolve(__dirname, '..', 'modules', 'chat');

async function setup(t, locale = 'ar') {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath: process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: {width: 390, height: 760},
    timezoneId: 'UTC',
    hasTouch: true,
    reducedMotion: 'reduce'
  });
  await page.setContent('<main id="page-chat"><button id="open">Contents</button></main>');
  await page.addScriptTag({path: path.join(root, 'core.js')});
  await page.addStyleTag({path: path.join(root, 'thread-reader.css')});
  await page.addScriptTag({path: path.join(root, 'thread-reader.js')});
  await page.evaluate(locale => {
    window.rows = [];
    window.roomId = 'room-a';
    window.jumps = [];
    window.allowJump = true;
    window.reader = WFChatThreadReader.create({
      lang: () => locale,
      snapshot: () => roomId && {roomId, messages: rows},
      jump: id => { if (!allowJump) return false; jumps.push(id); return true; }
    });
    document.querySelector('#open').onclick = event => reader.open(event.currentTarget);
  }, locale);
  return page;
}

function message(id, part = {}) {
  return {id, roomId: 'room-a', author: 'Îpek', text: '', createdAt: '2026-10-09T16:40:00Z', ...part};
}

async function ids(dialog) {
  return dialog.locator('[data-reader-message]').evaluateAll(nodes => nodes.map(node => node.dataset.readerMessage));
}

test('conversation contents combines type, day and text filters and jumps to an exact loaded message', async t => {
  const page = await setup(t);
  await page.evaluate(rows => { window.rows = rows; }, [
    message('1', {author: 'معتز', text: 'رسالة اليوم https://example.org/page', starred: true, createdAt: '2026-10-10T19:00:00Z'}),
    message('2', {asset: {kind: 'image', name: 'بيانات المعرض.png'}, createdAt: '2026-10-10T17:00:00Z'}),
    message('3', {asset: {kind: 'video', name: 'test.webm'}}),
    message('4', {asset: {kind: 'audio', name: 'Test voice.ogg'}}),
    message('5', {asset: {kind: 'pdf', name: 'sample.pdf'}}),
    message('6', {poll: {question: 'موعد الورشة؟'}}),
    message('7', {text: 'https://www.openstreetmap.org/?mlat=4.000000&mlon=1.000000#map=17/4.000000/1.000000'}),
    message('8', {production: {available: true}, text: 'Private production'}),
    message('9', {roomId: 'room-b', text: 'Other room'}),
    message('10', {hidden: true, text: 'Hidden line'}),
    message('11', {event: 'call', text: 'System event'}),
    message('12', {deleted: true, text: 'Deleted line'}),
    message('13', {expiresAt: '2025-01-01T00:00:00Z', text: 'Expired line'})
  ]);
  await page.locator('#open').tap();
  const dialog = page.getByRole('dialog', {name: 'محتويات المحادثة'});
  assert.equal(await dialog.getAttribute('dir'), 'rtl');
  assert.deepEqual(await ids(dialog), ['1', '2', '3', '4', '5', '6', '7']);
  await dialog.locator('[data-reader-kind]').selectOption('links');
  assert.deepEqual(await ids(dialog), ['1']);
  await dialog.locator('[data-reader-day]').selectOption('2026-10-9');
  assert.deepEqual(await ids(dialog), []);
  await dialog.getByRole('button', {name: 'امسح الفلاتر'}).click();
  for (const [kind, id] of [['starred', '1'], ['image', '2'], ['video', '3'], ['audio', '4'], ['files', '5'], ['polls', '6']]) {
    await dialog.locator('[data-reader-kind]').selectOption(kind);
    assert.deepEqual(await ids(dialog), [id]);
  }
  await dialog.getByRole('button', {name: 'امسح الفلاتر'}).click();
  await dialog.getByRole('searchbox').fill('المعرض');
  assert.deepEqual(await ids(dialog), ['2']);
  await page.evaluate(() => { window.allowJump = false; });
  await dialog.locator('[data-reader-message="2"]').tap();
  assert.match(await dialog.getByRole('status').textContent(), /متاحة/);
  await page.evaluate(() => { window.allowJump = true; });
  await dialog.locator('[data-reader-message="2"]').tap();
  assert.equal(await dialog.count(), 0);
  assert.deepEqual(await page.evaluate(() => jumps), ['2']);
});

test('reader removes expired rows, closes on room change and never exposes excluded content', async t => {
  const page = await setup(t, 'en');
  await page.evaluate(rows => { window.rows = rows; }, [
    message('x', {text: 'Visible until expiry'}),
    message('cross', {roomId: 'room-b', text: 'Private cross-room content'})
  ]);
  await page.locator('#open').click();
  const dialog = page.getByRole('dialog', {name: 'Conversation contents'});
  assert.deepEqual(await ids(dialog), ['x']);
  await page.evaluate(() => {
    rows[0].expiresAt = new Date(Date.now() + 120).toISOString();
    reader.refresh();
  });
  await dialog.getByText('No loaded messages match these filters.').waitFor();
  assert.doesNotMatch(await dialog.textContent(), /until expiry|cross-room/);
  await page.evaluate(() => { window.roomId = 'room-b'; reader.refresh(); });
  assert.equal(await dialog.count(), 0);
  assert.doesNotMatch(await page.locator('body').textContent(), /until expiry|cross-room/);
  assert.deepEqual(await page.evaluate(() => jumps), []);
});

test('reader loads more matches on demand and respects short layouts, locale and reduced motion', async t => {
  const page = await setup(t, 'tr');
  await page.setViewportSize({width: 320, height: 370});
  const rows = Array.from({length: 45}, (_, index) => message(String(index), {
    author: 'İpek',
    text: 'Message number ' + index,
    createdAt: new Date(Date.UTC(2026, 9, 9, 13, index)).toISOString()
  }));
  await page.evaluate(rows => { window.rows = rows; }, rows);
  await page.locator('#open').click();
  const dialog = page.getByRole('dialog', {name: 'Sohbet içeriği'});
  const bounds = await dialog.boundingBox();
  assert(bounds.width <= 320 && bounds.height <= 370);
  assert.equal(await dialog.evaluate(node => getComputedStyle(node).animationName), 'none');
  assert.equal((await ids(dialog)).length, 36);
  assert.equal((await ids(dialog))[0], '44');
  await dialog.getByRole('combobox', {name: 'Sıra'}).selectOption('oldest');
  assert.equal((await ids(dialog))[0], '0');
  await dialog.getByRole('searchbox').fill('ipek');
  assert.equal((await ids(dialog)).length, 36);
  await dialog.getByRole('button', {name: 'Daha fazla sonuç göster'}).click();
  assert.equal((await ids(dialog)).length, 45);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.readerMessage), '36');
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open');
});

test('reader combines exact senders, recent dates, phrases, attachments and link websites and copies only permitted text', async t => {
  const page = await setup(t, 'en');
  await page.clock.install({time: new Date('2026-10-10T20:00:00Z')});
  await page.evaluate(rows => {
    window.rows = rows;
    window.copiedMatches = [];
    Object.defineProperty(navigator, 'clipboard', {value: {
      writeText: async value => { window.copiedMatches.push(value); }
    }});
  }, [
    message('ready', {author: 'Sam', authorId: 'first', text: 'Ready shipment', createdAt: '2026-10-10T19:00:00Z'}),
    message('reversed', {author: 'Sam', authorId: 'second', text: 'Shipment already ready', createdAt: '2026-10-10T18:00:00Z'}),
    message('picture', {asset: {kind: 'image', name: 'Internal photo.png'}, createdAt: '2026-10-08T17:00:00Z'}),
    message('file', {asset: {kind: 'pdf', name: 'Internal file.pdf'}, createdAt: '2026-10-07T16:00:00Z'}),
    message('voice', {asset: {kind: 'audio', name: 'Private voice.ogg'}, createdAt: '2026-09-25T15:00:00Z'}),
    message('older', {text: 'September note', createdAt: '2026-09-01T15:00:00Z'}),
    message('link', {text: 'Open https://docs.example.com/billing?key=private-key'}),
    message('second-link', {text: 'See https://assets.example.com/model'}),
    message('ephemeral', {text: 'Do not export disappearing text', expiresAt: '2026-10-10T21:00:00Z'}),
    message('sensitive', {roomId: 'room-b', text: 'No cross-room text'}),
    message('location', {text: 'https://www.openstreetmap.org/?mlat=4.000000&mlon=1.000000'})
  ]);
  await page.locator('#open').click();
  const dialog = page.getByRole('dialog', {name: 'Conversation contents'});
  const reset = dialog.getByRole('button', {name: 'Reset filters'});
  const sender = dialog.getByRole('combobox', {name: 'Sender', exact: true});
  const type = dialog.getByRole('combobox', {name: 'Message type'});
  const date = dialog.getByRole('combobox', {name: 'Date', exact: true});
  const search = dialog.getByRole('searchbox');
  const copy = dialog.getByRole('button', {name: 'Copy matching plain text'});
  await sender.selectOption('id:second');
  assert.deepEqual(await ids(dialog), ['reversed'], 'same-name senders are distinct');
  await reset.click();
  await date.selectOption('@today');
  assert.deepEqual(await ids(dialog), ['ready', 'reversed']);
  await date.selectOption('@week');
  assert.deepEqual(new Set(await ids(dialog)), new Set(['ready', 'reversed', 'link', 'second-link', 'ephemeral', 'location', 'picture', 'file']));
  await date.selectOption('@month');
  assert((await ids(dialog)).includes('voice') && !(await ids(dialog)).includes('older'));
  await reset.click();
  await search.fill('ready shipment');
  assert.deepEqual(await ids(dialog), ['ready', 'reversed']);
  await dialog.getByRole('checkbox', {name: 'Exact phrase'}).check();
  assert.deepEqual(await ids(dialog), ['ready']);
  await copy.click();
  assert.deepEqual(await page.evaluate(() => copiedMatches), ['Ready shipment']);
  await reset.click();
  await type.selectOption('attachments');
  assert.deepEqual(await ids(dialog), ['picture', 'file', 'voice']);
  assert(await copy.isDisabled());
  await type.selectOption('links');
  const websites = dialog.getByRole('combobox', {name: 'Link website'});
  assert.doesNotMatch(await websites.textContent(), /private-key|openstreetmap/);
  await websites.selectOption('docs.example.com');
  assert.deepEqual(await ids(dialog), ['link']);
  assert(await copy.isDisabled());
  await reset.click();
  await copy.click();
  assert.deepEqual(await page.evaluate(() => copiedMatches), ['Ready shipment', 'Ready shipment\n\nShipment already ready\n\nSeptember note']);
  await sender.selectOption('id:second');
  await page.evaluate(() => {rows.find(row => row.id === 'reversed').deleted = true; reader.refresh();});
  assert.equal(await sender.inputValue(), '@unavailable');
  assert.deepEqual(await ids(dialog), []);
  assert(await copy.isDisabled(), 'removing a selected sender does not widen the clipboard selection');
});

test('local reader navigates all loaded matches with visible highlights, stable selection and no stale jumps', async t => {
  const page = await setup(t, 'en');
  await page.setViewportSize({width: 320, height: 568});
  await page.evaluate(items => { window.rows = items; }, Array.from({length: 43}, (_, index) =>
    message(String(index + 1), {text: 'Long passage '.repeat(25) + 'CAFÉ ' + index,
      createdAt: new Date(Date.UTC(2026, 9, 9, 13, index)).toISOString()})));
  await page.locator('#open').tap();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('searchbox');
  await field.fill('Cafe');
  const selected = dialog.locator('[aria-current=true]');
  const current = () => selected.getAttribute('data-reader-message');
  assert.equal(await current(), '43');
  assert.equal(await selected.locator('mark').textContent(), 'CAFÉ');
  assert.equal(await selected.evaluate(el => el.scrollHeight <= el.clientHeight + 1), true);
  await field.press('ArrowUp');
  assert.equal(await current(), '1', 'previous wraps past the first 36 results');
  assert.equal(await field.evaluate(el => document.activeElement === el), true);
  await dialog.getByRole('button', {name: 'Next match'}).tap();
  assert.equal(await current(), '43');
  await field.press('ArrowDown');
  assert.equal(await current(), '42');
  await page.setViewportSize({width: 667, height: 320});
  const bounds = await dialog.locator('.wf-thread-reader-list').boundingBox();
  assert(bounds.height >= 100 && bounds.y + bounds.height <= 320, 'results stay usable in landscape');
  assert.equal(await current(), '42');
  await page.evaluate(item => { rows.push(item); reader.refresh(); }, message('44', {text: 'Cafe', createdAt: '2026-10-11T00:00:00Z'}));
  assert.equal(await current(), '42', 'a new arrival must not steal the chosen result');
  assert.match(await dialog.getByRole('status').textContent(), /3 \/ 44/);
  await page.evaluate(() => { rows.find(row => row.id === '42').text = 'Edited'; });
  await field.press('Enter');
  assert.deepEqual(await page.evaluate(() => jumps), [], 'do not jump to a stale match');
  assert.equal(await current(), '44');
  await field.press('Enter');
  assert.deepEqual(await page.evaluate(() => jumps), ['44']);
  assert.equal(await dialog.count(), 0);
});

test('Arabic search matches original digits and vowel marks, including attachment names and sticker titles', async t => {
  const page = await setup(t);
  for (const file of ['sticker-catalog.js', 'stickers.js']) await page.addScriptTag({path: path.join(root, file)});
  await page.evaluate(items => { window.rows = items; }, [
    message('text', {author: 'مُعْتَز', text: 'فاتُورة ۱۲۳ <img src=x>'}),
    message('file', {text: 'مرفق', asset: {kind: 'pdf', name: 'فاتورة ١٢٣.pdf'}}),
    message('wink', {text: '😉 [WOW]'}),
    message('location', {text: 'https://www.openstreetmap.org/?mlat=4.000000&mlon=1.000000'})
  ]);
  await page.locator('#open').tap();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('searchbox');
  await search.fill('فاتورة 123');
  assert.deepEqual(await ids(dialog), ['text', 'file']);
  assert.deepEqual(await dialog.locator('mark').allTextContents(), ['فاتُورة', '۱۲۳', 'فاتورة', '١٢٣']);
  assert.equal(await dialog.locator('img').count(), 0, 'message markup stays plain text');
  await search.fill('تورة');
  assert.deepEqual(await dialog.locator('mark').allTextContents(), ['فاتُورة', 'فاتورة'],
    'preserve joined Arabic glyphs on partial matches in WebKit');
  await search.fill('معتز');
  assert.equal(await dialog.locator('mark').textContent(), 'مُعْتَز');
  await search.fill('');
  await dialog.locator('[data-reader-kind]').selectOption('stickers');
  const title = await page.evaluate(() => WFChatStickers.title(WFChatStickers.find('😉 [WOW]'), 'ar'));
  await search.fill(title);
  assert.deepEqual(await ids(dialog), ['wink']);
  assert.equal(await dialog.locator('.wf-thread-reader-copy').isDisabled(), true);
  await search.fill('');
  await dialog.locator('[data-reader-kind]').selectOption('location');
  assert.deepEqual(await ids(dialog), ['location']);
  assert.doesNotMatch(await dialog.textContent(), /openstreetmap|mlat|mlon/);
  await page.evaluate(() => { window.roomId = 'room-b'; });
  await search.press('Enter');
  assert.equal(await dialog.count(), 0);
  assert.deepEqual(await page.evaluate(() => jumps), []);
});
