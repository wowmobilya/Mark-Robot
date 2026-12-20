'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {chromium, webkit} = require('playwright');

const source = readFileSync(resolve(__dirname, '../lib/src/workspace.dart'), 'utf8');
const guard = source.split('String _safeWorkspace(bool manual)')[1].split("'''")[1];
for (const engine of [chromium, webkit]) test(engine.name() + ' signed shell and idle locked update safety', async () => {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({hasTouch:true, viewport:{width:360, height:720}});
    await page.route('**/*', route => route.abort());
    await page.setContent('<html dir="rtl" lang="ar" data-wf-account-state="locked"><body>' +
      '<section id="wfAccountLock" role="dialog" aria-modal="true"><input><button>تحديث</button></section></body></html>');
    const safe = (manual = false) => page.evaluate(guard.replace('$manual', String(manual)));
    await page.evaluate(() => {
      window.flags = {visible:true, dialog:true, sessionUnsafe:true, idle:true};
      window.WFAppUpdates = {getSafety: () => flags};
      window.WFAccountAccess = {
        canRoute() {throw new Error('No account access on login');},
        isRevalidating() {return window.checking;}
      };
    });
    assert.equal(await safe(), false);
    await page.evaluate(() => {flags.loginUpdateSafe = true;});
    assert.equal(await safe(), true);
    await page.evaluate(() => {flags.idle = false;});
    assert.equal(await safe(), false);
    assert.equal(await safe(true), true);
    await page.locator('input').tap();
    assert.equal(await safe(true), false);
    await page.locator('input').blur();
    for (const field of ['dirty','busy','editing','camera','speech','downloading']) {
      await page.evaluate(k => flags[k] = true, field);
      assert.equal(await safe(true), false, field);
      await page.evaluate(k => flags[k] = false, field);
    }
    await page.evaluate(() => {window.checking = true;});
    assert.equal(await safe(true), false);
    await page.evaluate(() => {checking = false;document.querySelector('section').hidden = true;});
    assert.equal(await safe(true), false);
    await page.evaluate(() => {
      document.documentElement.dataset.wfAccountState = 'ready';
      window.WFAccountAccess.canRoute = () => !window.denied;
      flags.route = 'dashboard';
    });
    assert.equal(await safe(true), false);
    await page.evaluate(() => {flags.dialog = false;});
    assert.equal(await safe(true), false);
    await page.evaluate(() => {flags.sessionUnsafe = false;});
    assert.equal(await safe(true), true);
    await page.evaluate(() => {window.denied = true;});
    assert.equal(await safe(true), false);
    await page.evaluate(() => {denied = false;flags.route = 'create-invoice';});
    assert.equal(await safe(true), false);
    await page.evaluate(() => {flags.route = 'settings';});
    assert.equal(await safe(true), true);
  } finally { await browser.close(); }
});

test('an obsolete root worker is retired without losing login input or company storage', async () => {
  const http = require('node:http');
  const retire = source.split("const _retireLegacyShell = r'''")[1].split("'''")[0];
  const legacy = '<html data-wf-account-state="locked"><body><section id="wfAccountLock" role="dialog">' +
    '<form><input id="name"><input type="checkbox" checked><button type="submit">Login</button></form></section>' +
    '<script>if(location.pathname==="/accounting/")document.getElementById("name").value="work";' +
    'window.started=' + retire + ';</script></body></html>';
  const worker = "self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')" +
    "event.respondWith(new Response(" + JSON.stringify(legacy) + ",{headers:{'Content-Type':'text/html'}}))})";
  const server = http.createServer((req,res)=>{
    const sw = req.url === '/sw.js';
    res.writeHead(200,{'Content-Type':sw?'text/javascript':'text/html'});
    res.end(sw ? worker : '<button id="wfLoginUpdate">Update</button>');
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    for (const app of ['accounting','showroom']) {
      const page = await browser.newPage();
      await page.goto(origin);
      await page.evaluate(async()=>{
        localStorage.setItem('fixture','kept');
        await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
      });
      await page.goto(origin+'/'+app+'/', {waitUntil:'commit'});
      if(app==='accounting'){
        await page.waitForFunction(async()=>window.started && !await navigator.serviceWorker.getRegistration('/'),null,{timeout:5000});
        assert.equal(await page.locator('#name').inputValue(),'work');
        await page.goto(origin+'/accounting/');
      }
      await page.locator('#wfLoginUpdate').waitFor({timeout:5000});
      assert.equal(await page.evaluate(()=>localStorage.getItem('fixture')),'kept');
      assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),false);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
});
