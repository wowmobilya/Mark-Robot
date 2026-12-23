'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

for (const engine of [chromium, webkit]) {
  test(engine.name() + ' verifies employee device status before iPhone QR issuance', async t => {
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({hasTouch:true, serviceWorkers:'block'});
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => route.request().isNavigationRequest()
      ? route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}) : route.abort());
    await page.goto('https://pair.invalid/');
    for (const file of ['owner-invite.js','vendor/zxing-browser.min.js','company-join.js'])
      await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
    await page.evaluate(() => {
      const employee = {id:crypto.randomUUID(),name:'Fixture',username:'staff',status:'active',role:'sales',sessionVersion:1};
      const owner = {id:crypto.randomUUID(),role:'owner',status:'active'};
      const state = {authenticated:true,workspaceId:crypto.randomUUID(),currentAccount:owner,accounts:[employee]};
      window.WFAndroidEdition = {management:true};
      window.WFAccountAccess = {employeeCanOpen:(id,app)=>id===employee.id && app==='chat' && window.mode!=='revoked'};
      window.checked = 0;
      window.issued = 0;
      const client = {
        getSnapshot:()=>state,
        issueTeamPairing:()=>{ throw Error('unexpected Android pairing'); },
        async devices(id) {
          if (id !== employee.id) throw Error('wrong employee');
          checked++;
          if (mode === 'offline') throw Error('connection lost');
          if (mode === 'revoking') window.mode = 'revoked';
          const devices = mode === 'fresh' ? [] : [{
            accountId:mode === 'other' ? owner.id : employee.id, blocked:mode === 'blocked'
          }];
          return {devices,total:devices.length};
        },
        async request(action, data) {
          issued++;
          if (action !== 'device.issuePairing' || data.accountId !== employee.id) throw Error('wrong request');
          const proof = {tokenHash:'b'.repeat(64),workspaceId:state.workspaceId,userId:employee.id};
          const hash = btoa(JSON.stringify(proof)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
          return {url:location.origin+'/?wf-cloud=employee&workspace='+state.workspaceId+'#wf-device-pair='+hash};
        }
      };
      WFCompanyJoin.mountPairing({container:document.querySelector('main'),client,account:employee,lang:'en'});
    });
    const qr = page.locator('.wf-team-qr'), button = page.locator('.wf-team-iphone');
    let checks = 0, issues = 0;
    for (const mode of ['blocked','other','offline','revoking','fresh','allowed']) {
      await page.evaluate(value => { window.mode = value; },mode);
      await button.tap();
      assert.equal(await page.locator('[data-iphone-app]').count(), 0, 'one permitted app needs no picker');
      await page.waitForFunction(() => !document.querySelector('.wf-team-iphone').disabled);
      const allowed = mode === 'fresh' || mode === 'allowed';
      if (allowed) issues++;
      assert.equal(await page.evaluate(() => checked), ++checks, mode);
      assert.equal(await page.evaluate(() => issued), issues, mode);
      assert.equal(await qr.count(), allowed ? 1 : 0, mode);
      if (mode === 'blocked') assert.match(await page.locator('[role=status]').textContent(),/blocked/i);
    }
  });
}

