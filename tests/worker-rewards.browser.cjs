'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://markrobot.wowfurniture.com.tr';
const workspaceId = '90000000-0000-4000-8000-000000000082';
const ownerId = '90000000-0000-4000-8000-000000000001';
const workerId = '90000000-0000-4000-8000-000000000002';
const delegateId = '90000000-0000-4000-8000-000000000003';
const peerId = '90000000-0000-4000-8000-000000000004';

const eventMemo = 'Private memo <img src=x>';

async function fixture(page, app, role, lang) {
  const owner = role === 'owner', delegate = role === 'delegate';
  const id = owner ? ownerId : delegate ? delegateId : workerId;
  const actor = {id, name:'Fixture Employee', username:'fixture_login', role:owner ? 'owner' : 'sales',
    sessionVersion:1, status:'active', permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity = {currentAccount:actor, accounts:[actor], audit:[], revision:1, allowedApps:['mark',app]};
  const rows = [
    {accountId:workerId, name:'Nadia', points:27, rank:1},
    {accountId:delegateId, name:'Basil', points:19, rank:2},
    {accountId:peerId, name:'Samir', points:-2, rank:3},
    {accountId:'90000000-0000-4000-8000-000000000006', name:'Hassan', points:-5, rank:4},
    {accountId:'90000000-0000-4000-8000-000000000007', name:'Musa', points:-8, rank:5}
  ];
  const event = {id:'90000000-0000-4000-8000-000000000005', delta:2, note:eventMemo,
    points:owner ? 27 : rows.find(row => row.accountId === id).points, earnedUsd:0, paidUsd:0, promotions:0,
    createdAt:new Date().toISOString()};
  let enabled = !owner, assistant = owner ? null : delegateId;
  const calls = [], writes = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  await page.addInitScript(language => {
    localStorage.setItem('wf_lang', language);
    localStorage.setItem('wf_theme', language === 'ar' ? 'dark' : 'light');
  }, lang);
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.endsWith('/wow-cloud-config.js')) {
      const config = {enabled:true, productionOrigin:origin, endpoint:origin+'/wow-cloud', workspaceId, publishableKey:'fixture'};
      return route.fulfill({contentType:'text/javascript', body:'window.WOW_CLOUD_CONFIG='+JSON.stringify(config)});
    }
    if (url.pathname === '/wow-cloud' || url.pathname === '/mark-subscriptions') {
      const data = req.postDataJSON(), {action} = data;
      const ok = body => route.fulfill({json:{ok:true, ...body}});
      if (['auth.signIn','session.snapshot','session.touch'].includes(action))
        return ok({workspaceId, identity, session:{access_token:'fixture', refresh_token:'fixture', expires_at:Date.now()/1000+3600}});
      if (action === 'sync.pull') return ok({workspaceId, changes:[], cursor:0, hasMore:false});
      if (action === 'subscription.status') return ok({subscription:{plan:'Fixture plan', active:true, hasAccess:true}, requests:[]});
      if (action === 'workerDevices.list') return ok({workers:[], requests:[]});
      if (action.startsWith('workerRewards.')) {
        calls.push(data);
        if (req.headers().authorization !== 'Bearer fixture' || url.pathname !== '/wow-cloud' ||
            ['workspaceId','userId','sessionId','actor'].some(key => key in data)) errors.push('Unexpected reward request scope');
        if (action === 'workerRewards.notice') return ok({enabled, canManage:owner, latest:owner ? null : event});
        if (action === 'workerRewards.board') return ok({workspaceId, enabled, canManage:owner, canAward:owner || delegate,
          rows:enabled ? rows : [], selfId:id, ...(owner || delegate ? {delegateId:assistant} : {})});
        const row = rows.find(item => item.accountId === data.accountId);
        if (action === 'workerRewards.detail' && row && (owner || id === row.accountId))
          return ok({...row, earnedUsd:200, paidUsd:0, promotions:0, history:[event]});
        writes.push(data);
        if (owner && action === 'workerRewards.enable') enabled = data.enabled;
        else if (owner && action === 'workerRewards.delegate') assistant = data.accountId;
        else if (action === 'workerRewards.award' && (owner || delegate) && row && row.accountId !== id)
          row.points += data.delta;
        else {
          errors.push('Forbidden request ' + action);
          return route.fulfill({status:403, json:{ok:false, error:{code:'ACCESS_DENIED'}}});
        }
        return ok({});
      }
      return ok({registrationEnabled:false, recoveryEnabled:false, rooms:[], me:actor, members:[], messages:[],
        items:[], contacts:[], requests:[], total:0});
    }
    const file = path.resolve(root, '.'+url.pathname.replace(/\/$/, '/index.html'));
    if (req.method() !== 'GET' || !file.startsWith(root+path.sep)) return route.abort();
    try { await route.fulfill({path:file}); }
    catch { await route.fulfill({status:404, body:''}).catch(() => {}); }
  });
  return {id,calls,writes,errors};
}

for (const [engine, app, width, lang, role] of [
  [chromium, 'chat', 320, 'ar', 'owner'],
  [webkit, 'accounting', 810, 'en', 'owner'],
  [webkit, 'chat', 810, 'en', 'employee'],
  [chromium, 'chat', 320, 'ar', 'delegate']
]) test(`rewards ${app} ${role} ${engine.name()} ${lang} ${width}`, {timeout:45000}, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const rtl = lang === 'ar';
  const page = await browser.newPage({viewport:{width,height:rtl ? 640 : 900}, hasTouch:true, isMobile:true,
    locale:lang, reducedMotion:rtl ? 'reduce' : 'no-preference', serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  const {id,calls,writes,errors} = await fixture(page, app, role, lang);
  const panel = page.locator('#wfWorkerRewards');
  const roster = panel.locator('.wr-rows');
  const preview = async name => {
    if (process.env.WORKER_PREVIEW) await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,
      'rewards-'+app+'-'+lang+'-'+role+'-'+name+'.png')});
  };
  const action = key => panel.locator('[data-reward-action="'+key+'"]');
  const row = key => panel.locator('[data-reward-account="'+key+'"]');
  const search = panel.locator('[data-reward-search]');
  const order = panel.locator('[data-reward-order]');
  const ids = () => panel.locator('[data-reward-account]').evaluateAll(elements =>
    elements.filter(el => el.getClientRects().length).map(el => el.dataset.rewardAccount));
  const fit = async () => {
    const bounds = await panel.boundingBox();
    assert.ok(bounds && bounds.x >= -1 && bounds.x+ bounds.width <= width+1, 'panel fits viewport');
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth+1), 'no horizontal overflow');
  };
  const confirm = async operation => {
    const before = writes.length;
    await action('confirm').waitFor();
    await fit();
    const receipt = page.waitForResponse(res => res.url() === origin+'/wow-cloud' &&
      res.request().postDataJSON()?.action === 'workerRewards.'+operation);
    await action('confirm').evaluate(button => { button.click(); button.click(); });
    await receipt;
    await action('confirm').waitFor({state:'hidden'});
    assert.equal(writes.length, before+1);
    assert.equal(writes[before].confirmed, true);
    assert.match(writes[before].requestId, /^[a-f0-9-]{36}$/i);
    return writes[before];
  };
  try {
    await page.goto(origin+'/'+app+'/?wf-cloud=employee&workspace='+workspaceId, {waitUntil:'domcontentloaded'});
    // The app entry loads the shared shell after DOMContentLoaded. Keep boot
    // separate from the tighter interaction timeout for the actual form.
    const username = page.locator('#wfAccountLoginUsername');
    await username.waitFor({state:'visible', timeout:30000});
    await username.fill('fixture_login');
    await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
    await page.locator('#wfAccountLoginForm [type=submit]').tap();
    await page.locator('html[data-wf-account-state=ready]').waitFor();
    if (role === 'employee') {
      await page.locator('[data-reward-notice]').getByRole('button',{name:'My progress'}).tap();
      await panel.getByText(eventMemo, {exact:true}).waitFor();
      await action('back').tap();
    } else if (app === 'chat') {
      if (role === 'delegate') {
        await page.locator('[data-reward-notice]').waitFor();
        await page.locator('[data-reward-dismiss]').tap();
        await page.locator('[data-reward-notice]').waitFor({state:'hidden'});
      }
      await page.locator('[data-tab=more]').tap();
      await page.locator('[data-setting=rewards]').tap();
    } else {
      await page.locator('#headerSettingsBtn').tap();
      await page.locator('#wf-settings-tab-subscription').tap();
      await page.locator('#wfSubscriptionDialog [data-worker-rewards-open]').tap();
    }
    await panel.waitFor();
    await fit();
    if (role === 'owner') {
      await action('enable').tap();
      await action('cancel').tap();
      assert.equal(writes.length, 0);
      await action('enable').tap();
      assert.equal((await confirm('enable')).enabled, true);
    }
    await search.waitFor();
    await fit();
    if (rtl) {
      assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
      assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    }
    const setQuery = async value => {
      if (width < 720) return search.fill(value);
      // Tablets default to the app's own keyboard dialog.
      await search.tap();
      const pad = page.locator('#wfTouchKeyboard');
      await pad.waitFor();
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(value);
      await page.keyboard.press('Enter');
      await pad.waitFor({state:'hidden'});
    };
    await setQuery('Samir');
    await roster.getByText('Samir',{exact:true}).waitFor();
    assert.doesNotMatch(await roster.innerText(), /Nadia/);
    await setQuery('');
    await roster.getByText('Hassan',{exact:true}).waitFor();
    await preview('board');
    if (role === 'owner') {
      await order.selectOption('low');
      assert.equal((await ids()).at(-1),workerId);
      await order.selectOption('high');
      assert.equal((await ids())[0],workerId);
      const assistant = panel.locator('[name=delegateId]');
      await assistant.selectOption(delegateId);
      await action('delegate').tap();
      const change = await confirm('delegate');
      assert.equal(change.accountId, delegateId);
      assert.equal(change.expectedDelegateId, null);
      assert.equal(await assistant.inputValue(), delegateId);
      await row(workerId).tap();
      await panel.getByText(eventMemo, {exact:true}).waitFor();
      if (rtl) {
        await panel.getByText('27 من 30 نقطة', {exact:true}).waitFor();
        await panel.getByText('100 دولار', {exact:true}).waitFor();
      }
      await preview('detail');
      assert.equal(await panel.locator('img[src=x]').count(),0);
      await fit();
      await action('back').tap();
      await search.waitFor();
      await action('enable').tap();
      assert.equal((await confirm('enable')).enabled,false);
      await search.waitFor({state:'hidden'});
      assert.equal(writes.length,3);
    } else {
      assert.equal(await action('enable').count(),0);
      assert.equal(await action('delegate').count(),0);
      await order.selectOption('near');
      await panel.getByText('Samir',{exact:true}).waitFor();
      assert.equal(await panel.getByText('Musa',{exact:true}).isVisible(),false);
      await order.selectOption('high');
      await panel.getByText('Musa',{exact:true}).waitFor();
      if (role === 'employee') {
        assert.equal(await row(peerId).count(),0);
        await panel.getByText('Samir',{exact:true}).tap();
        assert.equal(await action('award').count(),0);
      } else {
        await row(workerId).tap();
        await action('award').waitFor();
        assert.equal(await action('paid').count(),0);
        assert.doesNotMatch(await panel.innerText(),/Private memo/);
        const delta = panel.locator('[name=delta]');
        const note = panel.locator('[name=note]');
        await delta.fill('0');
        assert.equal(await action('award').isDisabled(),true);
        await delta.fill('-3');
        assert.equal(await action('award').isDisabled(),true);
        await note.fill('Reviewed deduction');
        await action('award').tap();
        await action('cancel').tap();
        assert.equal(writes.length,0);
        await delta.fill('-3');
        await note.fill('Reviewed deduction');
        await action('award').tap();
        const award = await confirm('award');
        assert.equal(award.accountId, workerId);
        assert.equal(award.delta,-3);
        assert.equal(award.note,'Reviewed deduction');
        await action('award').waitFor();
        await action('back').tap();
      }
      await row(id).tap();
      await panel.getByText(eventMemo, {exact:true}).waitFor();
      await fit();
      assert.equal(await action('award').count(),0);
      assert.equal(await action('paid').count(),0);
      assert.ok(calls.some(data => data.action === 'workerRewards.detail'));
      assert.ok(calls.filter(data => data.action === 'workerRewards.detail').every(data => data.accountId === id));
      assert.equal(writes.length,role === 'employee' ? 0 : 1);
    }
    assert.equal(new Set(writes.map(data => data.requestId)).size, writes.length);
    await page.evaluate(() => document.documentElement.dataset.wfAccountState = 'signed-out');
    await panel.waitFor({state:'detached'});
    assert.equal(await page.locator('[data-reward-notice]').count(),0);
    assert.deepEqual(errors,[]);
  } catch(error) {
    await preview('error');
    console.error({errors,actions:calls.map(data => data.action),panel:(await panel.innerText({timeout:500}).catch(() => '')).slice(0,500)});
    throw error;
  }
});
