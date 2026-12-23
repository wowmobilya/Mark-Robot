'use strict';
// Isolated HTTPS origin. Only the two real client scripts execute, with no production requests.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const root = path.resolve(__dirname,'..');
const {chromium, webkit} = require('node:module').createRequire(path.join(root,'package.json'))('playwright');

const scripts = path.resolve(__dirname,'../modules/platform/cloud');
const origin = 'https://upgrade.invalid', endpoint = origin + '/wow-cloud';
const records = JSON.stringify({orders:[{id:'fixture', amount:312}], chat:['رسالة تجريبية']});

async function exercise(browser, app, scenario) {
  const owner = app === 'management', role = owner ? 'owner' : 'sales';
  const workspaceId = randomUUID(), userId = randomUUID();
  const key = owner ? 'wf_wow_cloud_remote_owner_v1' :
    'wf_wow_member_v1:' + JSON.stringify([endpoint, workspaceId]);
  const url = origin + (owner ? '/?wf-cloud=owner&workspace=' + workspaceId : '/' + app + '/');
  const context = await browser.newContext({serviceWorkers:'block'});
  const account = {id:userId, name:'Fixture', username:'fixture', status:'active', role,
    permissions:['products.view'], sessionVersion:1, expiresAt:null, bookAccess:'first'};
  let networkOffline = false;
  let proof, refreshToken = 'fixture-legacy-' + randomUUID(), revoked = false;
  const calls = [], problems = [];
  await context.route('**/*', async route => {
    const req = route.request();
    if (req.url() === url && req.method() === 'GET')
      return route.fulfill({contentType:'text/html', body:'<!doctype html><title>Session test</title>'});
    if (req.url() !== endpoint || req.method() !== 'POST') {
      problems.push('unexpected request');
      return route.abort();
    }
    const body = req.postDataJSON();
    calls.push(body.action);
    if(networkOffline) return route.abort('internetdisconnected');
    if (body.action === 'auth.signOut') return route.fulfill({json:{ok:true}});
    if (!['auth.signIn','auth.refresh'].includes(body.action)) {
      problems.push('unexpected action ' + body.action);
      return route.abort();
    }
    if (!proof || body.installationProof !== proof) {
      problems.push('missing or changed installation proof');
      return route.fulfill({status:403, json:{ok:false, error:{code:'DEVICE_PROOF_REQUIRED'}}});
    }
    if (body.action === 'auth.refresh' && body.refreshToken !== refreshToken)
      problems.push('stale or undecoded credential');
    if (revoked || problems.length)
      return route.fulfill({status:401, json:{ok:false, error:{code:'SESSION_REVOKED'}}});
    refreshToken = 'fixture-rotated-' + randomUUID();
    return route.fulfill({json:{ok:true, workspaceId,
      identity:{configured:true, revision:1, currentAccount:account, accounts:[account], audit:[]},
      session:{access_token:'fixture-access', refresh_token:refreshToken, expires_at:Math.floor(Date.now()/1000)+3600}}});
  });

  let page;
  const state = () => page.evaluate(() => WFCloud.getSnapshot());
  const stored = () => page.evaluate(key => localStorage.getItem(key), key);
  async function open(mode) {
    if (page) {
      assert.equal(await page.evaluate(() => localStorage.getItem('fixture-records')), records);
      await page.close();
    }
    page = await context.newPage();
    page.on('pageerror', err => problems.push(err.message));
    await page.goto(url);
    await page.evaluate(({app, origin, endpoint, workspaceId, mode}) => {
      window.WOW_CLOUD_CONFIG = {enabled:true, endpoint, productionOrigin:origin, publishableKey:'fixture', workspaceId};
      if (app === 'management') window.WFAndroidEdition = {management:true};
      else if (app === 'chat') window.WFMarkChatApp = true;
      else window.WFBusinessApp = app;
    }, {app, origin, endpoint, workspaceId, mode});
    await page.addScriptTag({path:path.join(root,'modules/platform/cloud/installation.js')});
    if (mode === 'seed') {
      // v817 durable storage shape before the first v818 launch.
      const now = Date.now();
      const row = owner ? {version:2, mode:'owner', endpoint, workspaceId, userId, cloudVersion:1, refreshToken,
        continuationId:randomUUID(), verifiedAt:now, expiresAt:now+30*86400000} :
        {kind:'member', tag:randomUUID(), userId, role, cloudVersion:1, bookAccess:'first', refreshToken, started:now, active:now};
      proof = await page.evaluate(async ({row, key, owner, endpoint, workspaceId, records}) => {
        if (!localStorage.getItem('fixture-records')) {
          localStorage.setItem('fixture-records', records);
          await new Promise((resolve, reject) => {
            const db = indexedDB.open('fixture-records', 1);
            db.onupgradeneeded = () => db.result.createObjectStore('records').put(records, 'orders');
            db.onerror = () => reject(db.error);
            db.onsuccess = () => { db.result.close(); resolve(); };
          });
        }
        if (!owner) localStorage.setItem('wf_wow_employee_home_v1:' + endpoint, workspaceId);
        localStorage.setItem(key, JSON.stringify(row));
        return WFInstallation.proof();
      }, {row, key, owner, endpoint, workspaceId, records});
      assert.match(proof, /^[0-9a-f]{64}$/);
      return;
    }
    if (mode === 'late-write') await page.evaluate(key => {
      window.faults = 0;
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (k===key && this===localStorage && !window.faults && v.includes('wow-sealed-v1:')) {
          window.faults++;
          Storage.prototype.setItem=set;
          throw new DOMException('Concurrent quota change','QuotaExceededError');
        }
        return set.call(this,k,v);
      };
    }, key);
    await page.addScriptTag({path:path.join(scripts,'wow-cloud-client.js')});
    await page.evaluate(async () => { await WFCloud.ready; });
    assert.deepEqual(problems, []);
    assert.equal(await page.evaluate(() => localStorage.getItem('fixture-records')), records);
  }
  async function checkDatabases() {
    const result = await page.evaluate(async () => {
      const read = (name, store, key) => new Promise((resolve, reject) => {
        const db = indexedDB.open(name);
        db.onerror = () => reject(db.error);
        db.onupgradeneeded = () => db.transaction.abort();
        db.onsuccess = () => {
          const row = db.result.transaction(store).objectStore(store).get(key);
          row.onsuccess = () => resolve(row.result);
          row.onerror = () => reject(row.error);
          db.result.close();
        };
      });
      const key = await read('wow-device-session-v1','keys','refresh');
      return {extractable:key.extractable, algorithm:key.algorithm.name, length:key.algorithm.length,
        records:await read('fixture-records','records','orders')};
    });
    assert.deepEqual(result, {extractable:false, algorithm:'AES-GCM', length:256, records});
  }
  async function checkSession() {
    const current = await state();
    assert.ok(current.authenticated, current.lastError || current.connection);
    assert.equal(current.userId, userId);
    assert.equal(current.workspaceId, workspaceId);
    assert.equal(current.role, role);
    assert.match(JSON.parse(await stored()).refreshToken, /^wow-sealed-v1:.+$/);
    const stores = await page.evaluate(() => JSON.stringify([localStorage,sessionStorage,WFCloud.getSnapshot()]));
    assert.doesNotMatch(stores, /fixture-(legacy|rotated|access)/);
    assert.deepEqual(problems, []);
  }
  async function resume() {
    await page.evaluate(() => {
      dispatchEvent(new Event('online'));
      dispatchEvent(new Event('focus'));
      dispatchEvent(new Event('pageshow'));
    });
    await page.waitForFunction(key => WFCloud.getSnapshot().authenticated &&
      localStorage.getItem(key)?.includes('wow-sealed-v1:'), key, {timeout:5000});
    await checkSession();
  }
  async function readFault() {
    await page.evaluate(key => {
      window.faults = 0;
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function(k) {
        if (k===key && this===localStorage && !window.faults) {
          window.faults++;
          Storage.prototype.getItem=get;
          throw new DOMException('Temporary storage failure','SecurityError');
        }
        return get.call(this,k);
      };
    },key);
  }
  try {
    await open('seed');
    const seed = await stored();
    if (scenario === 'quota') {
      // No simulation. Use the real quota of this isolated origin. Retain only
      // 16 code units, less than the extra size of the authenticated envelope.
      const limit = await page.evaluate(() => {
        let lo=0,hi=8*1024*1024;
        const put=n=>localStorage.setItem('fixture-padding','x'.repeat(n));
        while (lo+1<hi) {
          const n=(lo+hi)>>1;
          try {put(n);lo=n;}
          catch(e){if(e.name!=='QuotaExceededError')throw e;hi=n;}
        }
        put(lo-16);
        return lo;
      });
      assert(limit>1e6 && limit<8*1024*1024-1);
      await open();
      assert.equal((await state()).authenticated,false);
      assert.equal((await state()).lastError,'SESSION_STORAGE_UNAVAILABLE');
      assert.equal(await stored(),seed);
      assert.equal(await page.evaluate(()=>WFCloud.canResumeAfterReload()),false);
      assert.deepEqual(calls,[],'do not spend a legacy token while storage is full');
      await page.evaluate(()=>localStorage.removeItem('fixture-padding'));
      await resume();
      assert.deepEqual(calls,['auth.refresh']);
    } else if (scenario === 'read-retry') {
      await open();
      await checkSession();
      networkOffline=true;
      await open();
      assert.equal((await state()).lastError,'NETWORK');
      assert.equal((await state()).authenticated,false);
      networkOffline=false;
      assert.equal(calls.length,2);
      await readFault();
      await resume();
      assert.equal(await page.evaluate(()=>window.faults),1);
      assert.equal(calls.length,3,'one refresh after connectivity returns');
    } else {
      await open('late-write');
      assert.equal(await page.evaluate(()=>window.faults),1);
      assert.equal(await stored(),seed);
      assert.deepEqual(calls,['auth.refresh']);
      assert.equal(await page.evaluate(()=>WFCloud.canResumeAfterReload()),false);
      if (scenario==='logout') {
        await page.evaluate(()=>WFCloud.signOut());
        await page.evaluate(()=>dispatchEvent(new Event('online')));
        assert.equal(await stored(),null);
        await open();
        assert.equal((await state()).authenticated,false);
        assert.deepEqual(calls,['auth.refresh','auth.signOut']);
        await checkDatabases();
        return;
      }
      if (scenario==='other-tab-logout') {
        const peer=await context.newPage();
        await peer.goto(url);
        await peer.evaluate(key=>localStorage.removeItem(key),key);
        await peer.close();
        await page.evaluate(()=>dispatchEvent(new Event('online')));
        assert.equal((await state()).authenticated,false);
        assert.equal(await stored(),null);
        assert.deepEqual(calls,['auth.refresh']);
        await checkDatabases();
        return;
      }
      await resume();
      assert.deepEqual(calls,['auth.refresh'],'do not send a second network rotation to retry a local write');
    }
    assert.equal(await page.evaluate(()=>WFCloud.canResumeAfterReload()),true);
    await checkDatabases();
    await open();
    await checkSession();
    revoked=true;
    await open();
    assert.equal((await state()).authenticated,false);
    assert.equal((await state()).lastError,'SESSION_REVOKED');
    assert.equal(await stored(),null);
    await checkDatabases();
    assert.deepEqual(problems,[]);
  } finally {await context.close();}
}

for (const engine of [chromium,webkit]) {
  test(engine.name()+' upgrade survives storage faults while preserving revocation', async t => {
    const browser=await engine.launch();
    try {
      for (const app of ['chat','management','accounting','showroom']) {
        for (const scenario of ['quota','read-retry','late-write','logout','other-tab-logout']) {
          await t.test(app+' '+scenario,()=>exercise(browser,app,scenario));
        }
      }
    } finally {await browser.close();}
  });
}

