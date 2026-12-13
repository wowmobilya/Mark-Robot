'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {launch} = require('./fixtures/chat-reentry.cjs');

const root = path.resolve(__dirname, '..');
const row = '.wf-chat-room[data-room-id]';
const avatar = '.wf-chat-avatar img';
const badge = '.wf-chat-company-badge';

async function fixture(t, scenario) {
  const browser = await launch();
  const page = await browser.newPage({
    viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(3500);
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === 'https://inbox.test/') return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div class="wf-ops-body" id="mount"></div></section></main></html>'
    });
    if (url === 'https://inbox.test/storage/v1/object/sign/mark-robot-private/face.png') return route.fulfill({
      contentType: 'image/png',
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
    });
    return route.abort();
  });
  await page.goto('https://inbox.test/');
  for (const file of ['modules/chat/styles.css','chat/access.css']) await page.addStyleTag({path:path.join(root,file)});
  for (const file of ['modules/files/core.js', 'modules/chat/core.js', 'modules/chat/sticker-catalog.js', 'modules/chat/stickers.js', 'modules/chat/workspace.js']) {
    await page.addScriptTag({path: path.join(root, file)});
  }
  await page.evaluate(scenario => {
    window.WFMarkChatApp = true;
    window.WOW_CLOUD_CONFIG = {projectUrl: location.origin};
    const me = {id: crypto.randomUUID(), name: 'Worker', role: 'owner'};
    const session = {authenticated: true, userId: me.id, currentAccount: me, workspaceId: 'workshop', sessionVersion: 1, authGeneration: 1};
    const group = name => ({id: crypto.randomUUID(), name, kind: 'group', role: 'owner', unread: 0});
    const cached = group('Private cached group');
    const model = window.inbox = {
      rooms: [group('Workshop')], online: scenario !== 'avatar', bound: true,
      reads: 0, requests: [], avatars: [], localMisses: 0,
      reconnect() { this.online = true; window.dispatchEvent(new Event('online')); }
    };
    if (scenario === 'back') model.rooms=[cached];
    if (scenario === 'search') {
      const incoming={incoming:true, id:'3', text:'المقاس ١٢٥'};
      model.rooms=[
        {...group('أحمد'),kind:'direct',last:incoming},
        {...group('فريق'),last:{...incoming,mentionedMe:true}},
        {...group('صورة'),kind:'direct',last:{text:'😍 [WOW]',incoming:false}},
        {...group('رسالة عابرة'),kind:'direct',last:{...incoming,expiresAt:'2099-01-01T00:00:00Z'}},
        {...group('عمل'),kind:'direct',last:{...incoming,production:{available:false}}},
        {...group('عام'),last:{incoming:true,text:'رسالة جماعية'}}
      ];
    }
    if (scenario === 'roster') model.rooms.push(group('Stable'), group('Removed'));
    if (scenario === 'avatar') model.rooms[0].avatar = crypto.randomUUID();
    if (scenario === 'peer') model.rooms = [{
      id: crypto.randomUUID(), kind: 'direct', unread: 0,
      peer: {id: crypto.randomUUID(), name: 'Contact', owner: true, username: 'contact', avatar: crypto.randomUUID()}
    }];
    Object.defineProperty(navigator, 'onLine', {configurable: true, get: () => model.online});
    const gate = new Promise(resolve => { model.release = resolve; });
    model.controller = WFChat.mount({lang: 'ar', params:scenario==='back'?{roomId:cached.id}:{}, container: document.querySelector('#mount'), api: {
      can: () => true,
      getSession: () => session,
      getCacheIdentity: () => model.bound ? 'inbox_fixture' : null,
      readCached: async action => {
        if (action !== 'chat.rooms') return null;
        model.reads++;
        if (scenario === 'late') await gate;
        return ['late', 'chat.init', 'chat.rooms', 'back'].includes(scenario) ? {rooms: [cached]} : null;
      },
      localChatAvatars: {get: async () => { model.localMisses++; return null; }},
      request: async (action, payload) => {
        model.requests.push(action);
        if (scenario==='back'&&action==='chat.init') await gate;
        if (action === scenario) {
          await gate;
          if (action === 'chat.init') {
            // The transport can quarantine the cache identity before reporting a denial.
            model.bound = false;
            throw Object.assign(Error('denied'), {status: 403, code: 'ACCESS_DENIED'});
          }
          throw Object.assign(Error('denied'), {code: 'PERMISSION_DENIED'});
        }
        if (action === 'chat.init') return {me};
        if (action === 'chat.rooms') return {rooms: structuredClone(model.rooms)};
        if (action === 'chat.feed') return {messages: [], prefs: {draft: '', draftRevision: '1', readId: '0'}};
        if (action === 'chat.asset') {
          model.avatars.push(payload);
          return {url: location.origin + '/storage/v1/object/sign/mark-robot-private/face.png', mime: 'image/png',
            expiresAt: new Date(Date.now() + 60000).toISOString()};
        }
        return {};
      }
    }});
  }, scenario);
  return page;
}

test('a live inbox can finish before the device read and a late preview cannot replace it', async t => {
  const page = await fixture(t, 'late');
  const rows = page.locator(row);
  await rows.getByText('Workshop').waitFor();
  assert.equal(await page.evaluate(() => inbox.reads), 1);
  await page.evaluate(async () => {
    inbox.release();
    await new Promise(requestAnimationFrame);
  });
  assert.deepEqual(await rows.locator('strong').allTextContents(), ['Workshop']);
  assert.doesNotMatch(await page.locator('#mount').textContent(), /Private cached group/);
});

for (const action of ['chat.init', 'chat.rooms']) {
  test('cached inbox disappears on ' + action + ' denial without waiting for a poll', async t => {
    const page = await fixture(t, action);
    await page.locator(row).getByText('Private cached group').waitFor();
    assert(await page.evaluate(action => inbox.requests.includes(action), action));
    await page.evaluate(() => inbox.release());
    await page.locator(row).waitFor({state: 'detached', timeout: 1000});
    assert.doesNotMatch(await page.locator('#mount').textContent(), /Private cached group/);
    assert.equal(await page.evaluate(action => inbox.requests.filter(a => a === action).length, action), 1);
  });
}

test('reordering the roster preserves the focused button and untouched content, removing revoked rooms', async t => {
  const page = await fixture(t, 'roster');
  const rows = page.locator(row);
  const stable = rows.filter({hasText: 'Stable'});
  await stable.focus();
  await stable.evaluate(button => {
    inbox.focused = button;
    inbox.label = button.querySelector('strong');
    const [first, second] = inbox.rooms;
    first.unread = 7;
    inbox.rooms = [second, first];
    inbox.reconnect();
  });
  await rows.locator('.wf-chat-badge').filter({hasText: '7'}).waitFor();
  assert.deepEqual(await rows.locator('strong').allTextContents(), ['Stable', 'Workshop']);
  assert(await stable.evaluate(button => document.activeElement === button && button === inbox.focused &&
    button.querySelector('strong') === inbox.label));
});

test('offline avatar miss retries on reconnect without losing the retained row', async t => {
  const page = await fixture(t, 'avatar');
  const image = page.locator(row).locator(avatar);
  await page.waitForFunction(() => inbox.localMisses > 0 && inbox.controller.canAutoUpdateInbox());
  assert.equal(await image.getAttribute('src'), null);
  assert.equal(await page.evaluate(() => inbox.avatars.length), 0);
  await page.locator(row).evaluate(button => { inbox.retained = button; inbox.reconnect(); });
  await page.waitForFunction(selector => document.querySelector(selector)?.naturalWidth === 1, row + ' ' + avatar);
  assert(await page.locator(row).evaluate(button => button === inbox.retained));
  assert.deepEqual(await page.evaluate(() => inbox.avatars.map(a => [a.purpose, a.roomId === inbox.rooms[0].id])), [['room', true]]);
});

test('removing a peer owner badge and avatar updates the open header and the inbox together', async t => {
  const page = await fixture(t, 'peer');
  const contact = page.locator(row);
  const header = page.locator('.wf-chat-room-title');
  await contact.tap();
  await page.waitForFunction(() => inbox.requests.includes('chat.feed'));
  for (const host of [contact, header]) {
    await host.locator(badge).waitFor({state: 'attached'});
    await host.locator(avatar + '[src]').waitFor({state: 'attached'});
  }
  await page.evaluate(() => {
    Object.assign(inbox.rooms[0].peer, {owner: false, avatar: null});
    inbox.reconnect();
  });
  for (const host of [contact, header]) {
    await host.locator(badge).waitFor({state: 'detached'});
    assert.equal(await host.locator(avatar).count(), 0);
    assert.match(await host.textContent(), /Contact/);
  }
});

test('leaving a cached deep link while signing in never reopens the room on a late sync',async t=>{
  const page=await fixture(t,'back');
  const back=page.locator('.wf-chat-head .wf-chat-back');
  await back.click();
  await page.evaluate(()=>inbox.release());
  await page.waitForFunction(()=>inbox.requests.includes('chat.rooms'));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.locator('.wf-chat').getAttribute('data-screen'),'rooms');
  assert.equal(await page.evaluate(()=>inbox.requests.filter(a=>a==='chat.feed').length),1);
});

test('reply queue, localized sticker search and keyboard navigation stay scoped to the visible inbox',async t=>{
  const page=await fixture(t,'search');
  await page.locator(row).first().waitFor();
  const search=page.locator('.wf-chat-room-search input');
  const filter=key=>page.locator('[data-inbox-filter="'+key+'"]').tap();
  const count=page.locator('.wow-match-count');
  await filter('replyQueue');
  assert.equal(await page.locator(row).count(),2);
  await search.fill('احْمَد 125');
  assert.equal(await count.innerText(),'1');
  await search.press('ArrowDown');
  assert(await page.locator(row).first().evaluate(n=>n===document.activeElement));
  await page.keyboard.press('ArrowUp');
  assert(await search.evaluate(n=>n===document.activeElement));
  await search.press('Escape');
  assert.equal(await search.inputValue(),'');
  assert.equal(await page.locator(row).count(),2);
  await filter('allChats');
  await search.fill('١٢٥');
  assert.equal(await count.innerText(),'2');
  await page.locator('.wow-search-reset').tap();
  assert.equal(await page.locator(row).count(),6);
  await search.fill('حبيتها');
  assert.equal(await count.innerText(),'1');
  assert.equal(await page.locator(row+' strong').innerText(),'صورة');
  assert.equal(await page.evaluate(()=>inbox.requests.includes('chat.feed')),false);
  await search.press('Enter');
  await page.locator('.wf-chat-head .wf-chat-back').waitFor();
  assert.equal(await page.evaluate(()=>inbox.requests.filter(a=>a==='chat.feed').length),1);
});
