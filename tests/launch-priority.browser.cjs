'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const vm = require('node:vm');
const {chromium, webkit} = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://markrobot.wowfurniture.com.tr';

for (const chat of [true, false]) {
  test((chat ? 'Chat' : 'Management') + ' gives the existing lock first paint without losing input', async t => {
    const {buildBusinessStartup} = await import(pathToFileURL(path.join(root, 'scripts/build-business-startup.mjs')));
    const pack = buildBusinessStartup(root, chat, new Map(), !chat);
    const base = 4 + pack.readUInt32BE();
    const files = JSON.parse(pack.subarray(4, base));
    const parcel = Object.keys(files).find(k => /^\/__wow_business__\/workspace-\d+\.js$/.test(k));
    assert.ok(parcel);
    assert.deepEqual(files[parcel + '?entry=1'], files[parcel]);
    const read = ([,pos,len]) => pack.subarray(base+pos, base+pos+len);
    const html = read(files['/index.html']).toString();
    const continuation = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    for (const [state, form, search, hash, priority] of [
      ['locked', true, '', '', true],
      ['locked', false, '', '', false],
      ['ready', true, '', '', false],
      ['locked', true, '?wf-notice=1', '', false],
      ['locked', true, '', '#settings', false]
    ]) {
      const writes = [];
      vm.runInNewContext(continuation, {location:{search,hash}, document:{
        documentElement:{dataset:{wfAccountState:state}},
        querySelector:() => form, write:value => writes.push(value)
      }});
      assert.equal(writes.length,1);
      assert.ok(writes[0].includes('src="' + parcel.slice(1) + (priority ? '?entry=1' : '') + '"'));
    }
    for (const engine of [chromium, webkit]) await t.test(engine.name(), async () => {
      const browser = await engine.launch();
      let release;
      const pending = new Promise(resolve => { release = resolve; });
      try {
        const page = await browser.newPage({
          viewport:{width:360,height:780}, isMobile:true, hasTouch:true, locale:'ar',
          userAgent:'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1 '+
            (chat ? 'WowChatAndroid/1 WowLocalChat/1' : 'WowManagementAndroid/1 WowLocalManagement/1')
        });
        page.setDefaultTimeout(9000);
        const requests = [], errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', async route => {
          const req = route.request(), url = new URL(req.url());
          const file = files[req.isNavigationRequest() ? '/index.html' : url.pathname+url.search];
          if (url.origin !== origin || !file || req.method() !== 'GET') return route.abort();
          if (url.pathname === parcel) {
            requests.push(url.search);
            await pending;
          }
          await route.fulfill({contentType:file[0],body:read(file)});
        });
        await page.goto(origin + (chat ? '/chat/' : '/'), {waitUntil:'commit'});
        const login = page.locator('#wfAccountLoginUsername');
        await login.fill('local-qa');
        assert.equal(await page.evaluate(() => document.readyState), 'loading');
        const submit = page.locator('.wf-account-login-submit');
        const buttonColor = () => submit.evaluate(el => getComputedStyle(el).backgroundColor);
        const earlyColor = await buttonColor();
        if (!chat) assert.equal(earlyColor, 'rgb(151, 95, 75)');
        release();
        await page.waitForLoadState('domcontentloaded');
        assert.deepEqual(requests,['?entry=1']);
        assert.equal(await page.locator('#wfAccountLock').count(),1);
        assert.equal(await login.inputValue(),'local-qa');
        assert.equal(await buttonColor(), earlyColor);
        assert.deepEqual(errors,[]);
      } finally {
        release();
        await browser.close();
      }
    });
  });
}
