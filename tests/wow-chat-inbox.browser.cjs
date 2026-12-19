'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {launch} = require('./fixtures/chat-reentry.cjs');

const root = path.resolve(__dirname, '..');
const row = '.wf-chat-room[data-room-id]';
const avatar = '.wf-chat-avatar img';
const badge = '.wf-chat-company-badge';

async function fixture(t, scenario, language='ar', host='chat') {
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
    if (url.startsWith('blob:')) return route.continue();
    if (url === 'https://inbox.test/') return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ar" dir="rtl" '+(host==='chat'?'data-wf-chat-app':'data-mark-app="'+host+'"')+'><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div class="wf-ops-body" id="mount"></div></section></main></html>'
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
  await page.evaluate(({scenario, language}) => {
    document.documentElement.lang=language;
    document.documentElement.dir=language==='ar'?'rtl':'ltr';
    document.documentElement.dataset.theme=language==='ar'?'dark':'light';
    window.WFMarkChatApp = document.documentElement.hasAttribute('data-wf-chat-app');
    window.WFWorkspaceUI = document.documentElement.dataset.markApp;
    window.WOW_CLOUD_CONFIG = {projectUrl: location.origin};
    const me = {id: crypto.randomUUID(), name: 'Worker', role: 'owner'};
    const session = {authenticated: true, userId: me.id, currentAccount: me, workspaceId: 'workshop', sessionVersion: 1, authGeneration: 1};
    const saved = scenario.startsWith('offline-');
    if (saved) {
      Object.assign(me, {role: scenario==='offline-owner'?'owner':'sales', status:'active', sessionVersion:1, permissions:['chat.view']});
      Object.assign(session, {authenticated:false, mode:'remote', offlineVerified:true, offlineExpiresAt:Date.now()+60000,
        authGeneration:'saved-1-fixture', grantSeal:'fixture', allowedApps:['chat']});
      if (scenario==='offline-expired') session.offlineExpiresAt=Date.now()-1;
      if (scenario==='offline-denied') session.allowedApps=['accounting'];
      if (scenario==='offline-unsealed') delete session.grantSeal;
      if (scenario==='offline-unsigned') delete session.offlineVerified;
      if (scenario==='offline-wrong-user') session.userId=crypto.randomUUID();
      if (scenario==='offline-old-epoch') session.sessionVersion=2;
      if (scenario==='offline-customer') me.role='customer';
    }
    const group = name => ({id: crypto.randomUUID(), name, kind: 'group', role: 'owner', unread: 0});
    const cached = group('Private cached group');
    const model = window.inbox = {
      rooms: [group('Workshop')], online: !saved && scenario !== 'avatar', bound: true,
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
        {...group('عام'),last:{incoming:true,text:'رسالة جماعية'}},
        {...group('أرشيف'),kind:'direct',last:incoming,archived:true,unread:3}
      ];
    }
    if (scenario === 'roster') model.rooms.push(group('Stable'), group('Removed'));
    if(scenario==='long')model.rooms=Array.from({length:180},(_,i)=>({...group('Room '+i),avatar:crypto.randomUUID()}));
    if (scenario === 'avatar') model.rooms[0].avatar = crypto.randomUUID();
    if (scenario === 'peer'||scenario==='call-picture') model.rooms = [{
      id: crypto.randomUUID(), kind: 'direct', unread: 0,
      peer: {id: crypto.randomUUID(), name: 'Contact', owner: true, username: 'contact', avatar: crypto.randomUUID()}
    }];
    if(scenario==='call-picture'){
      const canvas=document.createElement('canvas');canvas.width=84;canvas.height=61;
      canvas.getContext('2d').fillRect(5,6,36,36);
      model.blob=new Promise(resolve=>canvas.toBlob(resolve));
      model.sent=[];model.ringtone=false;
      window.WowCallPicture={postMessage:row=>model.sent.push(JSON.parse(row))};
      window.WFPush={getSnapshot:()=>({nativeRingtone:model.ringtone}),subscribe:cb=>{
        model.bind=()=>{model.ringtone=true;cb(WFPush.getSnapshot());};return ()=>{};
      }};
    }
    Object.defineProperty(navigator, 'onLine', {configurable: true, get: () => model.online});
    const gate = new Promise(resolve => { model.release = resolve; });
    model.controller = WFChat.mount({lang: language, params:scenario==='back'?{roomId:cached.id}:{}, container: document.querySelector('#mount'), api: {
      can: key => key!=='chat.edit'||!model.readOnly,
      getSession: () => session,
      isRevalidating: () => scenario==='offline-revalidating',
      getCacheIdentity: () => model.bound ? 'inbox_fixture' : null,
      readCached: async action => {
        if (action !== 'chat.rooms') return null;
        model.reads++;
        if (saved) {
          if (scenario==='offline-unbound') model.bound=false;
          return {rooms:[cached]};
        }
        if (scenario === 'late') await gate;
        return ['late', 'chat.init', 'chat.rooms', 'back'].includes(scenario) ? {rooms: [cached]} : null;
      },
      localChatAvatars: {get: async () => { model.localMisses++; return model.blob||null; }},
      request: async (action, payload) => {
        model.requests.push(action);
        if (saved && action==='chat.init') {
          await gate;
          model.bound=false;
          throw Object.assign(Error('denied'), {status:403,code:'ACCESS_DENIED'});
        }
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
  }, {scenario,language});
  return page;
}

for(const role of ['owner','employee'])test('standalone Chat previews a signed offline '+role+' inbox before init and retires it on denial',async t=>{
  const page=await fixture(t,'offline-'+role);
  await page.locator(row).getByText('Private cached group').waitFor();
  assert.equal(await page.evaluate(()=>inbox.requests.includes('chat.rooms')),false);
  assert.equal(await page.evaluate(()=>inbox.requests.includes('chat.init')),true);
  await page.evaluate(()=>inbox.release());
  await page.locator(row).waitFor({state:'detached',timeout:1000});
  assert.doesNotMatch(await page.locator('#mount').textContent(),/Private cached group/);
});

for(const reason of ['expired','denied','unsealed','unsigned','wrong-user','old-epoch','customer','unbound','revalidating','embedded']){
  test('Chat keeps the offline preview private when '+reason,async t=>{
    const page=await fixture(t,'offline-'+reason,'ar',reason==='embedded'?'mark':'chat');
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert.equal(await page.evaluate(()=>inbox.reads),1);
    assert.equal(await page.locator(row).count(),0);
    assert.doesNotMatch(await page.locator('#mount').textContent(),/Private cached group/);
  });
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
  const replies=page.locator('[data-inbox-filter=replyQueue] .wow-filter-count');
  await filter('replyQueue');
  assert.equal(await replies.innerText(),'2');
  assert.equal(await page.locator(row).count(),2);
  await search.fill('احْمَد 125');
  assert.equal(await count.innerText(),'1');
  assert.equal(await replies.innerText(),'1');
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
  assert(await replies.isHidden());
  assert.equal(await page.locator(row+' strong').innerText(),'صورة');
  assert.equal(await page.evaluate(()=>inbox.requests.includes('chat.feed')),false);
  await search.press('Enter');
  await page.locator('.wf-chat-head .wf-chat-back').waitFor();
  assert.equal(await page.evaluate(()=>inbox.requests.filter(a=>a==='chat.feed').length),1);
});

test('draft badge follows typing and clearing, filter paging and permissions', async t=>{
  const page=await fixture(t,'search');
  const draftTab=page.locator('[data-inbox-filter=chatDrafts]');
  const count=draftTab.locator('.wow-filter-count');
  await page.locator(row).first().tap();
  const field=page.locator('.wf-chat-composer textarea');
  await field.fill('saved text');
  await page.waitForFunction(()=>document.querySelector('[data-inbox-filter=chatDrafts] .wow-filter-count')?.textContent==='1');
  await field.fill('  ');
  await page.waitForFunction(()=>document.querySelector('[data-inbox-filter=chatDrafts] .wow-filter-count')?.hidden);
  await field.fill('new private note');
  await page.locator('.wf-chat-head .wf-chat-back').tap();
  await count.waitFor();
  const inRail=()=>draftTab.evaluate(tab=>{
    const box=tab.getBoundingClientRect(),rail=tab.parentElement.getBoundingClientRect();
    return box.left>=rail.left-1&&box.right<=rail.right+1;
  });
  for(let i=0;i<10&&!await inRail();i++)await page.locator('.wow-filter-step').tap();
  assert(await inRail());
  await draftTab.tap();
  assert.equal(await draftTab.getAttribute('aria-pressed'),'true');
  assert.equal(await count.innerText(),'1');
  assert.equal(await page.locator(row).count(),1);
  assert(!(await page.locator('.wow-filter-rail').innerText()).includes('private note'));
  await page.evaluate(()=>{inbox.readOnly=true;window.dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await page.locator('[data-inbox-filter=replyQueue],[data-inbox-filter=chatDrafts]').count(),0);
  assert.equal(await page.locator('[data-inbox-filter=allChats]').getAttribute('aria-pressed'),'true');
});

for(const language of ['en','fr','tr','ru'])test('large inbox counts fit phone, tablet and desktop sizes in '+language,async t=>{
  const page=await fixture(t,'search',language);
  await page.locator(row).first().waitFor();
  await page.evaluate(()=>{
    inbox.rooms=Array.from({length:101},()=>({...inbox.rooms[0],id:crypto.randomUUID(),unread:1}));
    inbox.reconnect();
  });
  await page.waitForFunction(()=>document.querySelector('[data-inbox-filter=replyQueue] .wow-filter-count')?.textContent==='99+');
  assert.match(await page.locator('[data-inbox-filter=replyQueue]').getAttribute('aria-label'),/ · 101$/);
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:844});
    const badges=page.locator('.wow-filter-count:not([hidden])');
    assert.deepEqual(await badges.allTextContents(),['99+','99+']);
    assert(await badges.evaluateAll(nodes=>nodes.every(badge=>{
      const b=badge.parentElement;
      return b.clientHeight>=44&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1;
    })));
  }
});

for(const host of ['mark','accounting','showroom'])test(host+' uses the shared chat inbox without standalone routing',async t=>{
  const page=await fixture(t,'search','ar',host);
  await page.locator(row).first().waitFor();
  assert.equal(await page.evaluate(()=>window.WFMarkChatApp),false);
  const key=page.locator('[data-inbox-filter=replyQueue]');
  await key.tap();
  assert.equal(await page.locator(row).count(),2);
  await page.locator('.wf-chat-room-search input').fill('احْمَد 125');
  assert.equal(await page.locator('.wow-match-count').innerText(),'1');
  assert.equal(await key.locator('.wow-filter-count').innerText(),'1');
  assert.equal(await page.locator(row).count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
});

test('a confirmed native binding receives only a cropped direct contact thumbnail and forgets a removed photo',async t=>{
  const page=await fixture(t,'call-picture');
  await page.waitForFunction(()=>document.querySelector('.wf-chat-avatar img')?.naturalWidth>0);
  assert.deepEqual(await page.evaluate(()=>inbox.sent),[]);
  await page.evaluate(()=>inbox.bind());
  await page.waitForFunction(()=>inbox.sent.length===1);
  const photo=await page.evaluate(async()=>{
    const item=inbox.sent[0],image=new Image();
    image.src='data:image/jpeg;base64,'+item.image;
    await image.decode();
    return [Object.keys(item).sort(),item.room===inbox.rooms[0].id,item.name,image.naturalWidth,image.naturalHeight];
  });
  assert.deepEqual(photo,[['image','name','room'],true,'Contact',192,192]);
  await page.evaluate(()=>{inbox.rooms[0].peer.avatar=null;inbox.reconnect();});
  await page.waitForFunction(()=>inbox.sent.some(row=>row.image===''));
});

test('long inbox requests nearby faces and keeps the visible row in place during a live reorder',async t=>{
  const page=await fixture(t,'long');
  await page.waitForFunction(()=>inbox.avatars.length>=2);
  assert(await page.evaluate(()=>inbox.avatars.length<30));
  const point=await page.evaluate(()=>{
    const list=document.querySelector('.wf-chat-rooms');
    list.scrollTop=3000;
    const r=list.getBoundingClientRect();
    const held=Array.from(list.querySelectorAll('[data-room-id]')).find(btn=>btn.getBoundingClientRect().top>=r.top+10);
    inbox.rooms.unshift(inbox.rooms.pop());
    inbox.rooms[0].unread=5;
    inbox.reconnect();
    return {id:held.dataset.roomId,y:held.getBoundingClientRect().top};
  });
  await page.locator('.wf-chat-badge').filter({hasText:'5'}).first().waitFor({state:'attached'});
  const held=page.locator('[data-room-id="'+point.id+'"]');
  assert(Math.abs(await held.evaluate(btn=>btn.getBoundingClientRect().top)-point.y)<2);
  await held.locator('img[src]').first().waitFor({state:'attached'});
  assert(await page.evaluate(()=>inbox.avatars.length<60));
});
