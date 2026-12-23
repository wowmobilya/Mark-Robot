'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

const root = path.resolve(__dirname, '..');
const host = 'https://portraits.test';
const signed = host + '/storage/v1/object/sign/mark-robot-private/';
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const row = '.wf-chat-room[data-room-id]';

async function mount(t, browser, mode, viewport) {
  const page = await browser.newPage({viewport, hasTouch:true, isMobile:true, reducedMotion:'reduce'});
  const errors = [], images = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  await page.route('**/*', route => {
    const request = route.request(), url = request.url();
    if (url === host + '/') return route.fulfill({
      contentType:'text/html',
      body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"><main id="page-chat" class="page active"><div id="mount" class="wf-ops-body"></div></main></html>'
    });
    if (url.startsWith('blob:')) return route.continue();
    if (request.resourceType() === 'image' && (new URL(url).origin !== host || url.startsWith(host + '/storage/'))) images.push(url);
    if (url === signed + 'valid.png') return route.fulfill({contentType:'image/png', body:pixel});
    if (url === signed + 'broken.png') return route.fulfill({contentType:'image/png', body:'broken'});
    return route.abort();
  });
  await page.goto(host);
  for (const file of ['modules/chat/styles.css', 'chat/access.css', 'chat/brand.css']) {
    await page.addStyleTag({path:path.join(root, file)});
  }
  for (const file of ['modules/files/core.js', 'modules/chat/core.js', 'modules/chat/workspace.js']) {
    await page.addScriptTag({path:path.join(root, file)});
  }
  const rooms = await page.evaluate(({mode, png}) => {
    window.WFMarkChatApp = true;
    window.WOW_CLOUD_CONFIG = {projectUrl:location.origin};
    document.documentElement.dataset.theme = innerWidth < 600 ? 'light' : 'dark';
    const uuid = () => crypto.randomUUID();
    const me = {id:uuid(), name:'المشرف', role:'owner'};
    const direct = (name, photo) => ({
      id:uuid(), kind:'direct', unread:0, peer:{id:uuid(), name, avatar:photo ? uuid() : null}
    });
    const rooms = [
      direct('مريم علي', true), direct('مريم علي', false), direct('عمر سعيد', true),
      direct('نور خالد', true), {id:uuid(), kind:'group', name:'فريق العمل', emoji:'📦', unread:0}
    ];
    const state = window.portraits = {assets:[], reads:[]};
    if (mode === 'directory') {
      state.people = Array.from({length:100}, (_, index) => ({
        id:uuid(), name:'عضو ' + index, username:'person' + index, avatar:uuid()
      }));
    }
    Object.defineProperty(navigator, 'onLine', {configurable:true, get:() => mode === 'online' || mode === 'directory'});
    const api = {
      getSession:() => ({authenticated:true, currentAccount:me, userId:me.id, workspaceId:'fixture'}),
      can:() => true,
      async request(action, payload) {
        if (action === 'chat.init') return {me};
        if (action === 'chat.rooms') return {rooms};
        if (action === 'chat.people') return {people:state.people || rooms.slice(0, 2).map((r, i) => ({...r.peer, username:'contact' + i}))};
        if (action === 'chat.asset') {
          state.assets.push(payload);
          const key = payload.targetId;
          const file = mode === 'directory' || key === rooms[0].peer.id ? 'valid.png' : 'broken.png';
          const origin = key === rooms[3].peer.id ? 'https://foreign.test' : location.origin;
          return {url:origin + '/storage/v1/object/sign/mark-robot-private/' + file,
            mime:'image/png', expiresAt:new Date(Date.now() + 60000).toISOString()};
        }
        return {};
      }
    };
    if (mode === 'cache') api.localChatAvatars = {
      async get(request, asset) {
        state.reads.push([request.targetId, asset]);
        if (asset !== rooms[0].peer.avatar) return null;
        return new Blob([Uint8Array.from(atob(png), c => c.charCodeAt(0))], {type:'image/png'});
      }
    };
    state.chat = WFChat.mount({container:document.getElementById('mount'), api, lang:'ar', params:{}});
    return rooms;
  }, {mode, png:pixel.toString('base64')});
  await page.locator(row).nth(4).waitFor();
  const byIndex = i => page.locator(row + '[data-room-id="' + rooms[i].id + '"]');
  return {page, images, rooms, byIndex};
}

for (const engine of [chromium, webkit]) test('Inbox portraits · ' + engine.name(), async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const viewport of [{width:390, height:844}, {width:1138, height:712}]) {
    await t.test('RTL names, private photos and invalid responses at ' + viewport.width, async t => {
      const {page, images, rooms, byIndex} = await mount(t, browser, 'online', viewport);
      await page.waitForFunction(() => document.querySelector('.wf-chat-avatar img')?.naturalWidth === 1);
      await byIndex(2).locator('.wf-chat-avatar img[src]').waitFor({state:'detached'});
      const photo = byIndex(0).locator('.wf-chat-avatar img');
      assert.equal(await photo.getAttribute('src'), signed + 'valid.png');
      assert.equal(await photo.getAttribute('referrerpolicy'), 'no-referrer');
      assert.equal(await byIndex(1).locator('.wf-chat-avatar img').count(), 0, 'identical names never share a photo');
      for (const i of [1, 2, 3]) {
        const face = byIndex(i).locator('.wf-chat-avatar');
        const name = rooms[i].peer.name;
        assert.equal(await face.getAttribute('aria-hidden'), 'true');
        assert.equal(await face.getAttribute('title'), name);
        assert.equal(await byIndex(i).locator('.wf-chat-company-name strong').innerText(), name);
        const letters = face.locator('.wf-chat-avatar-initials');
        await letters.waitFor();
        assert.match(await letters.innerText(), new RegExp('^' + name[0]));
        const size = await face.boundingBox();
        assert.ok(size.width >= 32 && Math.abs(size.width - size.height) <= 1);
        assert.ok(size.x >= 0 && size.x + size.width <= viewport.width);
      }
      assert.equal(await byIndex(4).locator('.wf-chat-avatar-emoji').innerText(), '📦');
      assert.ok(await byIndex(4).locator('.wf-chat-room-glyph').isVisible());
      assert.equal(await byIndex(3).locator('.wf-chat-avatar img[src]').count(), 0);
      const assets = await page.evaluate(() => portraits.assets);
      assert.deepEqual(assets.map(a => a.targetId).sort(), [0,2,3].map(i => rooms[i].peer.id).sort());
      assert.ok(assets.every(a => a.purpose === 'profile'));
      assert.deepEqual(images.sort(), [signed + 'broken.png', signed + 'valid.png']);
    });
  }
  await t.test('People picker keeps the photo with the correct account', async t => {
    const {page, rooms} = await mount(t, browser, 'online', {width:360, height:740});
    await page.getByRole('button', {name:'محادثة خاصة', exact:true}).first().tap();
    const people = page.locator('dialog[open] .wf-chat-person');
    await people.nth(1).waitFor();
    assert.equal(await people.count(), 2);
    await people.first().locator('.wf-chat-avatar img[src]').waitFor();
    assert.equal(await people.first().locator('.wf-chat-avatar img').getAttribute('src'), signed + 'valid.png');
    assert.equal(await people.nth(1).locator('.wf-chat-avatar img').count(), 0);
    await people.nth(1).locator('.wf-chat-avatar-initials').waitFor();
    assert.equal(await people.nth(1).locator('b').innerText(), rooms[1].peer.name);
    assert.equal(await page.evaluate(id => portraits.assets.some(a => a.targetId === id), rooms[1].peer.id), false);
  });
  await t.test('A 100-person picker loads photos only as they approach the viewport', async t => {
    const {page} = await mount(t, browser, 'directory', {width:390, height:844});
    await page.getByRole('button', {name:'محادثة خاصة', exact:true}).first().tap();
    const people = page.locator('dialog[open] .wf-chat-person');
    await people.nth(99).waitFor({state:'attached'});
    const loaded = i => page.waitForFunction(index =>
      document.querySelectorAll('dialog[open] .wf-chat-person')[index]?.querySelector('.wf-chat-avatar img')?.naturalWidth === 1, i);
    const requested = () => page.evaluate(() => {
      const ids = new Set(portraits.assets.map(a => a.targetId));
      return portraits.people.map((p, i) => ids.has(p.id) ? i : -1).filter(i => i >= 0);
    });
    await loaded(0);
    const initial = await requested();
    assert.ok(initial.includes(0) && !initial.includes(99) && initial.length < 30);
    await people.nth(99).scrollIntoViewIfNeeded();
    await loaded(99);
    const afterScroll = await requested();
    assert.ok(afterScroll.includes(99) && afterScroll.length < 60);
  });
  for (const mode of ['cache','offline']) {
    await t.test('No remote photo requests offline · ' + mode, async t => {
      const {page, byIndex, rooms, images} = await mount(t, browser, mode, {width:768, height:1024});
      if (mode === 'cache') {
        await page.waitForFunction(() => document.querySelector('.wf-chat-avatar img')?.naturalWidth === 1);
        const url = await byIndex(0).locator('.wf-chat-avatar img').getAttribute('src');
        assert.match(url, /^blob:/);
        assert.deepEqual(await page.evaluate(() => portraits.reads), [0,2,3].map(i => [rooms[i].peer.id, rooms[i].peer.avatar]));
      }
      assert.deepEqual(await page.evaluate(() => portraits.assets), []);
      await byIndex(2).locator('.wf-chat-avatar-initials').waitFor();
      assert.deepEqual(images, []);
      await page.evaluate(() => portraits.chat.dispose());
      assert.equal(await page.locator('.wf-chat-avatar').count(), 0);
    });
  }
});

