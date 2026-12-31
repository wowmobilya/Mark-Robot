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
  let holdForTest = false;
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
    if(url.pathname==='/wow-chat-status'){
      if(req.headers().authorization!=='Bearer fixture'||req.postDataJSON()?.action!=='chat.status.list')
        errors.push('Unexpected status request scope');
      return route.fulfill({json:{ok:true,items:[]}});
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
          return ok({...row, earnedUsd:200, paidUsd:0, promotions:0, history:[event],
            ...(holdForTest?{cyclePoints:102,claim:{points:100,amountUsd:50,createdAt:event.createdAt}}:{})});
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
  return {id,calls,writes,errors,setHold(value){holdForTest=value;}};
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
  const {id,calls,writes,errors,setHold} = await fixture(page, app, role, lang);
  const numbers=await rewardNumbers(page,lang);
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
      // Touch tablets use the same bottom navigation as phones.
      const dock = page.locator('.wf-chat[data-compact-chat] .wf-chat-dock');
      const rewards = dock.locator('[data-tab=rewards]');
      await rewards.waitFor();
      await page.locator('[data-reward-notice]').getByRole('button',{name:'My progress'}).tap();
      await panel.getByText(eventMemo, {exact:true}).waitFor();
      await action('back').tap();
      await action('close').tap();
      await dock.locator('[data-tab=status]').tap();
      await page.locator('#wow-chat-status [data-action=add]').waitFor();
      await page.locator('#wow-chat-status [data-action=close]').tap();
      await rewards.tap();
      await panel.locator('.wr-standings').waitFor();
    } else if (app === 'chat') {
      if (role === 'delegate') {
        await page.locator('[data-reward-notice]').waitFor();
        await page.locator('[data-reward-dismiss]').tap();
        await page.locator('[data-reward-notice]').waitFor({state:'hidden'});
      }
      const tab = page.locator('.wf-chat-dock [data-tab=rewards]');
      await page.locator('.wf-chat:not([data-inbox-loading]) .wf-chat-room-search input').waitFor();
      await tab.tap({trial:true});
      await preview('dock');
      assert.deepEqual(await page.locator('.wf-chat-dock button').evaluateAll(nodes=>nodes.map(n=>n.dataset.tab)),
        ['rooms','status','calls','rewards','more']);
      assert.ok(await page.locator('.wf-chat-dock button').evaluateAll(nodes=>nodes.every(n=>{
        const box=n.getBoundingClientRect(),label=n.querySelector('span').getBoundingClientRect();
        return box.width>=44 && box.height>=44 && label.width<=box.width+1;
      })));
      await tab.tap();
      await page.locator('.wf-chat-dock [data-tab=rewards][aria-current=page]').waitFor();
      if(role==='owner'){
        await panel.locator('.wr-mood').waitFor();
        assert.equal(await panel.locator('.wr-mood').evaluate(n=>getComputedStyle(n).animationName),'none');
      }else await panel.locator('.wr-standings').waitFor();
      await action('close').tap();
      await page.locator('.wf-chat-dock [data-tab=rooms][aria-current=page]').waitFor();
      await page.locator('[data-tab=more]').tap();
      await page.locator('[data-setting=chats]').waitFor();
      assert.equal(await page.locator('[data-setting=rewards]').count(),0);
      await tab.tap();
    } else {
      // Accounting keeps Settings in the sidebar on touch tablets.
      await page.locator('html:not(.wf-booting) #desktopSidebarToggle').tap();
      const settings = page.locator('#sidebar.open [data-wf-section=settings] .wf-group-toggle');
      await settings.waitFor();
      if (await settings.getAttribute('aria-expanded') === 'false') await settings.tap();
      await page.locator('#wfSidebarSubscription').tap();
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
      await search.tap();
      assert.equal(await search.evaluate(el => el === document.activeElement && !el.readOnly), true);
      assert.equal(await page.locator('#wfTouchKeyboard[open]').count(), 0);
      await search.fill(value);
    };
    await setQuery('Samir');
    await roster.getByText('Samir',{exact:true}).waitFor();
    assert.doesNotMatch(await roster.innerText(), /Nadia/);
    await setQuery('');
    await roster.getByText('Hassan',{exact:true}).waitFor();
    await preview('board');
    if(app==='chat'){
      assert.equal(await panel.locator('.wr-mood,.wr-aside,.wr-rules,.wr-rosterTitle').count(),0);
      assert.equal(await panel.locator('.wr-avatar').count(),5);
      assert.equal(await order.isVisible(),false);
      await action('group').tap();
    }
    if (role === 'owner') {
      await order.selectOption('low');
      assert.equal((await ids()).at(-1),workerId);
      await order.selectOption('high');
      assert.equal((await ids())[0],workerId);
      if(app==='chat')await action('mine').tap();
      const assistant = panel.locator('[name=delegateId]');
      await assistant.selectOption(delegateId);
      await action('delegate').tap();
      const change = await confirm('delegate');
      assert.equal(change.accountId, delegateId);
      assert.equal(change.expectedDelegateId, null);
      assert.equal(await assistant.inputValue(), delegateId);
      if(app==='chat')await action('standings').tap();
      await row(workerId).tap();
      await panel.getByText(eventMemo, {exact:true}).waitFor();
      if (rtl) {
        await panel.getByText(numbers[27]+' من '+numbers[100]+' نقطة', {exact:true}).waitFor();
        await panel.locator('.wr-track').getByText(numbers[50]+' دولار', {exact:true}).waitFor();
      }
      await preview('detail');
      assert.equal(await panel.locator('img[src=x]').count(),0);
      assert.equal(await panel.locator('[role=progressbar]').first().getAttribute('aria-valuenow'),'27');
      await panel.locator('[data-value="5"][data-reward-action=preset]').tap();
      const estimate=panel.locator('.wr-projection .wr-estimate bdi');
      assert.ok((await estimate.first().innerText()).startsWith(numbers[32]+' '));
      assert.ok((await estimate.last().innerText()).includes(numbers[68]));
      await action('quality').tap();
      const reason=panel.locator('[name=note]'),memo=await reason.inputValue();
      assert.ok(memo.trim());
      assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
      await action('minus').tap();
      assert.equal(await reason.inputValue(),'','clear only automatic reasons when the sign changes');
      assert.equal(await action('award').isEnabled(),false);
      await reason.evaluate(n=>{n.value='Reviewed by manager';n.dispatchEvent(new Event('input',{bubbles:true}));});
      await action('plus').tap();
      await action('minus').tap();
      assert.equal(await reason.inputValue(),'Reviewed by manager');
      await reason.fill('');
      assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
      await action('correction').tap();
      assert.notEqual(await reason.inputValue(),memo);
      assert.equal(await action('award').isEnabled(),true);
      await fit();
      if(app==='chat'){
        const draft=await reason.inputValue();
        await page.context().setOffline(true);
        await page.locator('#wfWorkerRewards[data-offline]').waitFor();
        assert.equal(await action('refresh').isDisabled(),true);
        await page.context().setOffline(false);
        await page.locator('#wfWorkerRewards:not([data-offline])').waitFor();
        assert.equal(await reason.inputValue(),draft);
        setHold(true);
        await action('refresh').tap();
        await panel.locator('.wr-payPanel .wr-receipt').waitFor();
        await panel.locator('[data-value="-5"][data-reward-action=preset]').tap();
        await action('correction').tap();
        assert.equal(await action('award').isDisabled(),true);
        assert.equal(await panel.locator('.wr-holdLimit').isVisible(),true);
        await panel.locator('[data-value="-1"][data-reward-action=preset]').tap();
        assert.equal(await action('award').isEnabled(),true);
        setHold(false);
      }
      await action('back').tap();
      await search.waitFor();
      if(app==='chat'){
        const give=row(workerId).locator('.wr-grant');
        assert.equal(await give.isVisible(),true);
        await give.tap();
        await panel.locator('[data-value="5"][data-reward-action=preset]').tap();
        await action('quality').tap();
        await action('award').tap();
        await panel.locator('.wr-review[data-direction=gain]').waitFor();
        assert.equal(await panel.getAttribute('data-tab-home'),null);
        assert.equal(await page.evaluate(()=>WFWorkerRewardEntry.closeHome()),false);
        await preview('grant-confirm');
        await page.context().setOffline(true);
        await page.locator('#wfWorkerRewards[data-offline]').waitFor();
        assert.equal(await action('confirm').isVisible(),false);
        await action('confirm').evaluate(button=>button.click());
        assert.equal(writes.length,2);
        await page.context().setOffline(false);
        await action('confirm').waitFor();
        assert.equal(writes.length,2,'reconnection cannot replay a grant');
        const grant=await confirm('award');
        assert.equal(grant.accountId,workerId);
        assert.equal(grant.delta,5);
        assert.equal(grant.note,memo);
        await panel.locator('.wr-adjustment').waitFor();
        await action('back').tap();
        await search.waitFor();
      }
      if(app==='chat')await action('mine').tap();
      await action('enable').tap();
      assert.equal((await confirm('enable')).enabled,false);
      await search.waitFor({state:'hidden'});
      assert.equal(writes.length,app==='chat'?4:3);
    } else {
      assert.equal(await action('enable').count(),0);
      assert.equal(await action('delegate').count(),0);
      await order.selectOption('near');
      await panel.getByText('Samir',{exact:true}).waitFor();
      assert.equal(await panel.getByText('Musa',{exact:true}).isVisible(),false);
      await order.selectOption('high');
      await panel.getByText('Musa',{exact:true}).waitFor();
      assert.equal(await row(id).locator('.wr-grant').count(),0);
      if (role === 'employee') {
        assert.equal(await panel.locator('.wr-grant').count(),0);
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
        await panel.locator('[data-value="5"][data-reward-action=preset]').tap();
        assert.equal(await panel.locator('.wr-projection .wr-estimate bdi').count(),2,'only points and rank for delegate');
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

test('Chat dock keeps calls, status and rewards reachable across locales and sync changes', {timeout:60000}, async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  for(const lang of ['fr','ru','tr','en']){
    const page=await browser.newPage({viewport:{width:320,height:640},hasTouch:true,isMobile:true,locale:lang,serviceWorkers:'block'});
    page.setDefaultTimeout(7000);
    const {errors}=await fixture(page,'chat','owner',lang);
    await page.addInitScript(()=>{
      window.nativeScreens=[];
      window.MarkNativeChatPort={postMessage:data=>window.nativeScreens.push(JSON.parse(data).screen)};
    });
    await page.goto(origin+'/chat/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
    await page.locator('#wfAccountLoginUsername').fill('fixture_login');
    await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
    await page.locator('#wfAccountLoginForm [type=submit]').tap();
    await page.locator('.wf-chat:not([data-inbox-loading]) .wf-chat-room-search input').waitFor();
    const dock=page.locator('.wf-chat-dock'),status=dock.locator('[data-tab=status]');
    await dock.locator('[data-tab=rewards]').waitFor();
    await status.tap({trial:true});
    const labels=await dock.locator('button').evaluateAll(nodes=>nodes.map(n=>{
      const box=n.getBoundingClientRect(),label=n.querySelector('span').getBoundingClientRect();
      return {text:n.textContent,w:box.width,h:box.height,target:box.width>=44&&box.height>=44,fits:label.width<=box.width+1};
    }));
    assert.equal(labels.length,5);
    assert.equal(await page.evaluate(()=>window.nativeScreens.some(screen=>screen!=='hide')),false);
    assert.ok(labels.every(label=>label.target&&label.fits),JSON.stringify(labels));
    await dock.locator('[data-tab=calls]').tap();
    await page.locator('.wf-call-directory-page').waitFor();
    const listed=page.waitForRequest(req=>req.url()===origin+'/wow-chat-status'&&req.postDataJSON()?.action==='chat.status.list');
    await status.tap();
    await listed;
    const active=page.locator('#wow-chat-status');
    await active.locator('[data-action=add]').waitFor();
    assert.equal(await active.getAttribute('lang'),lang);
    assert.equal(await status.getAttribute('aria-current'),'page');
    await page.keyboard.press('Escape');
    await dock.locator('[data-tab=rooms][aria-current=page]').waitFor();
    await page.context().setOffline(true);
    await page.waitForFunction(()=>navigator.onLine===false);
    await dock.locator('[data-tab=status]:enabled').waitFor();
    await page.context().setOffline(false);
    await dock.locator('[data-tab=status]:enabled').waitFor();
    await page.setViewportSize({width:1280,height:800});
    await status.waitFor();
    await dock.locator('[data-tab=rewards]').press('Enter');
    await page.locator('#wfWorkerRewards .wr-mood').waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

// Arabic UI uses 0–9 even if the browser defaults to Arabic-Indic digits.
async function rewardNumbers(page,lang){
  return page.evaluate(locale=>{
    const formatter=new Intl.NumberFormat(locale,{numberingSystem:'latn'});
    return Object.fromEntries([1,2,10,27,32,50,68,87,100].map(value=>[value,formatter.format(value)]));
  },lang);
}

// Exercise the private profile without booting the product five more times per engine.
// The entry point still checks the account, scope and abort signal for every read.
async function rewardProfile(page, lang, loaded=[], latestPayment=null) {
  await page.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname;
    if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html></html>'});
    if(!['/assets/wow-furniture-logo.svg','/assets/wow-reward-100.jpg','/assets/wow-reward-50.jpg','/assets/wow-reward-ivory.webp'].includes(file))return route.abort();
    loaded.push(file);return route.fulfill({path:path.join(root,file)});
  });
  await page.goto(origin+'/');
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">');
  for (const name of ['worker-rewards', 'worker-reward-entry']) {
    await page.addStyleTag({path:path.join(root, name+'.css')});
    await page.addScriptTag({path:path.join(root, name+'.js')});
  }
  await page.evaluate(({lang,workspaceId,workerId,eventMemo,latestPayment}) => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (lang === 'tr') html.dataset.wfMotion = 'reduced';
    const rows = [
      {accountId:'leader',name:'A',points:1001,rank:1},
      {accountId:'co-leader',name:'B',points:1001,rank:1},
      {accountId:workerId,name:'Farid',points:1000,rank:2},
      {accountId:'peer',name:'C',points:1000,rank:2},
      {accountId:'starter',name:'D',points:2,rank:3},
      {accountId:'debt',name:'E',points:-1,rank:4}
    ];
    const history = [
      {delta:2,points:1000,earnedUsd:100,promotions:1,note:eventMemo+' إنجَــاز '+ 'X'.repeat(195)},
      {delta:10,points:998,note:'Delivery'},
      {delta:-7,points:988,note:'Correction'},
      {delta:0,points:995,paidUsd:100}
    ].map((r,i)=>({id:'event-'+i,createdAt:new Date(Date.UTC(2026,10,20-i)).toISOString(),...r}));
    if(latestPayment)history.unshift({id:'payment-try',delta:0,points:1000,paidTry:latestPayment,currency:'TRY',
      createdAt:'2026-12-01T12:00:00.000Z'});
    const state = window.profileFixture = {active:true,calls:[],rows,
      detail:{accountId:workerId,points:1000,peakPoints:1000,cyclePoints:13,earnedUsd:100,paidUsd:100,promotions:1,history}};
    const quoteTry=points=>points>=250?10000:points>=150?5000:points>=100?2000:0;
    const client = {async request(action,data,options) {
      state.calls.push(action);
      if (!options.authenticated || options.signal.aborted || !state.active) throw Error('Invalid request');
      if (action === 'workerRewards.notice') return {enabled:true,latest:history[0]};
      if (action === 'workerRewards.board') {
        if(state.defer)await new Promise(resolve=>{state.release=resolve;});
        return {enabled:true,workspaceId,rows,selfId:workerId};
      }
      if (action === 'workerRewards.detail' && data.accountId === workerId) {
        if(state.holdDetail)await new Promise(resolve=>{state.resumeDetail=resolve;});
        if(state.detail.rewardTryOnly){
          const {cyclePoints,claim}=state.detail;
          const rewardTry=quoteTry(cyclePoints-(claim?.points||0));
          return {...state.detail,rewardTry,earnedTry:claim?.amountTry??rewardTry};
        }
        return state.detail;
      }
      if(action==='workerRewards.claim'&&data.confirmed&&data.expectedEventId===state.detail.lastEventId){
        state.sent=data;
        if(state.detail.rewardTryOnly&&(data.currency!=='TRY'||![100,150,250].includes(data.points)))throw Error('INVALID_REWARD_CURRENCY');
        const money=state.detail.rewardTryOnly?{currency:'TRY',amountTry:quoteTry(data.points)}:{amountUsd:({100:50,150:100,250:200})[data.points]};
        state.detail.claim={claimId:data.requestId,...money,points:data.points,
          requestedAt:'2026-12-16T09:45:00.000Z'};
        return {ok:true};
      }
      if(action==='workerRewards.withdraw'&&data.confirmed&&data.claimId===state.detail.claim?.claimId){
        state.withdrawn=data;
        state.detail.claim=null;
        return {ok:true};
      }
      throw Error('Unexpected request '+action);
    }};
    window.WFAccountAccess = {appAllowed:surface=>surface==='chat' && state.active};
    state.session = {key:'isolated',workspaceId,actor:{id:workerId,role:'sales'},client};
    window.WFWorkerRewardEntry.connect({surface:'chat',lang:()=>lang,session:()=>state.active?state.session:null});
  }, {lang,workspaceId,workerId,eventMemo,latestPayment});
}

// The board's 1,000 lifetime points and the ledger's historic earnings are not spendable balances.
async function checkWallet(page,available,usd){
  const card=page.locator('.wr-mine .wr-balanceCard');
  const points=card.locator('.wr-walletPoints'),amount=card.locator('.wr-walletAmount');
  await points.waitFor();
  const expected=await page.evaluate(([points,usd])=>{
    const fmt=new Intl.NumberFormat(document.documentElement.lang,{numberingSystem:'latn'});
    return [fmt.format(points),fmt.format(usd)];
  },[available,usd]);
  const number=text=>text.replace(/[\u061c\u200e\u200f\u2066-\u2069]/gu,'').match(/[-−]?[\p{N}]+/u)?.[0];
  assert.equal(number(await points.innerText()),number(expected[0]));
  if(usd>0){
    await amount.waitFor();
    assert.equal(number(await amount.innerText()),number(expected[1]));
  }else if(await amount.isVisible()){
    assert.equal(number(await amount.innerText())??expected[1],expected[1]);
  }
  assert.equal(await card.locator('[data-reward-action=hide]:visible').count(),1);
  assert.ok(await card.evaluate(el=>{
    const content=el.closest('.wr-content');
    return el.offsetWidth<=content.clientWidth+1&&content.scrollWidth<=content.clientWidth+1&&
      [...el.querySelectorAll('.wr-walletPoints,.wr-walletAmount')].every(node=>node.scrollWidth<=node.clientWidth+1);
  }),'The balance card and monetary values must fit without horizontal scrolling');
}

for(const engine of [chromium,webkit])test('personal balance card protects late details and supports an existing request without new claim access '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,locale:'en',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5500);
  await rewardProfile(page,'en');
  await page.locator('[data-reward-notice]').waitFor();
  await page.evaluate(()=>{
    const s=profileFixture;
    s.holdDetail=true;
    Object.assign(s.detail,{lastEventId:'open',cyclePoints:285,canRequest:false,
      claim:{claimId:'existing',points:100,amountUsd:50,requestedAt:'2026-12-16T09:45:00.000Z'}});
    document.documentElement.setAttribute('data-wf-chat-app','');
    window.WFMarkChatApp=true;WFWorkerRewardEntry.chatItem().onSelect();
  });
  const panel=page.locator('#wfWorkerRewards'),card=panel.locator('.wr-mine .wr-balanceCard');
  const act=id=>panel.locator('[data-reward-action="'+id+'"]');
  await act('mine').tap();
  await page.waitForFunction(()=>!!profileFixture.resumeDetail);
  assert.equal(await card.locator('.wr-person').innerText(),'Farid');
  assert.equal(await act('claim').count(),0);
  assert.doesNotMatch((await card.locator('.wr-walletPoints,.wr-walletAmount').allInnerTexts()).join(''),/[0-9]/);
  await act('hide').tap();
  await page.evaluate(()=>{profileFixture.holdDetail=false;profileFixture.resumeDetail();});
  await act('withdraw').waitFor({state:'attached'});
  assert.equal(await panel.locator('.wr-mine :is([data-reward-private],.wr-walletPoints,.wr-walletAmount,.wr-receipt,[role=progressbar]):visible').count(),0);
  assert.doesNotMatch(await card.innerText(),/185|285|\$50/);
  await act('hide').tap();await act('withdraw').waitFor();
  await checkWallet(page,185,50);
  assert.equal(await act('claim').count(),0);
  assert.equal(await card.evaluate(el=>el.getAnimations().length),0);
  await page.context().setOffline(true);
  await page.locator('#wfWorkerRewards[data-offline]').waitFor();
  assert.equal(await act('withdraw').isVisible(),false);
  assert.doesNotMatch(await panel.innerText(),/185|285|Private memo/);
  assert.equal(await panel.locator('.wr-receipt:visible').count(),0);
  await page.context().setOffline(false);await act('withdraw').waitFor();
  await checkWallet(page,185,50);
  await act('withdraw').tap();await act('confirm').tap();
  await panel.locator('.wr-mine .wr-payPanel').waitFor();
  await checkWallet(page,285,200);
  assert.equal(await act('withdraw').count(),0);
  assert.equal(await act('claim').count(),0);
  assert.equal(await panel.locator('[data-reward-action=selectTier]:enabled').count(),0);
  for(const balance of [99,0,-12]){
    await page.evaluate(value=>Object.assign(profileFixture.detail,{cyclePoints:value,canRequest:true,lastEventId:'balance'+value}),balance);
    await act('refresh').tap();await panel.locator('.wr-mine .wr-payPanel').waitFor();
    await checkWallet(page,balance,0);
    assert.equal(await act('claim').count(),0);
    assert.equal(await panel.locator('[data-reward-action=selectTier]:enabled').count(),0);
    assert.equal(await card.locator('[role=progressbar]').count(),1);
  }
  const reads=await page.evaluate(()=>{
    profileFixture.detail.cyclePoints=null;
    return profileFixture.calls.filter(k=>k==='workerRewards.detail').length;
  });
  await act('refresh').tap();
  await page.waitForFunction(n=>profileFixture.calls.filter(k=>k==='workerRewards.detail').length>n,reads);
  assert.equal(await act('claim').count(),0);
  assert.doesNotMatch((await card.locator('.wr-walletPoints,.wr-walletAmount').allInnerTexts()).join(''),/1,?000|\$200|NaN/);
  assert.deepEqual(await page.evaluate(()=>profileFixture.calls.filter(k=>/\.(claim|withdraw)$/.test(k))),['workerRewards.withdraw']);
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test('personal payday request can reserve a smaller tier and be withdrawn '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true,isMobile:true,locale:'ar'});
  page.setDefaultTimeout(4500);
  await rewardProfile(page,'ar');
  const act=id=>page.locator('[data-reward-action="'+id+'"]');
  await page.locator('[data-reward-notice]').waitFor();
  await page.evaluate(()=>{
    Object.assign(profileFixture.detail,{cyclePoints:170,canRequest:true,lastEventId:'latest'});
    window.WFMarkChatApp=true;WFWorkerRewardEntry.chatItem().onSelect();
  });
  await act('mine').tap();await act('claim').waitFor();
  await checkWallet(page,170,100);
  assert.equal(await act('selectTier').nth(2).isDisabled(),true);
  assert.equal(await act('selectTier').nth(1).getAttribute('aria-pressed'),'true');
  await act('selectTier').first().tap();
  const fmt=await page.evaluate(()=>new Intl.NumberFormat('ar',{numberingSystem:'latn'}).format(70));
  assert.ok((await page.locator('.wr-tierHint').innerText()).includes(fmt));
  if(process.env.WORKER_PREVIEW)await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'request-'+engine.name()+'.png')});
  await act('claim').tap();await act('confirm').tap();await act('withdraw').waitFor();
  const sent=await page.evaluate(()=>profileFixture.sent);
  await checkWallet(page,70,50);
  assert.equal(sent.points,100);assert.equal(sent.amountUsd,undefined);assert.equal(sent.accountId,undefined);
  assert.equal(await act('claim').count(),0);assert.equal(await act('paid').count(),0);
  await act('withdraw').tap();await act('confirm').tap();await act('claim').waitFor();
  await checkWallet(page,170,100);
  assert.equal(await page.evaluate(()=>profileFixture.detail.cyclePoints),170);
  for(const amount of [50,200]){
    await page.evaluate(amount=>{profileFixture.detail.history[0].earnedUsd=amount;},amount);
    await act('profile').tap();await act('viewActivity').first().tap();await page.locator('.wr-trailMark').first().tap();
    const notes=page.locator('.wr-moment .wr-note');
    await notes.first().waitFor();
    assert.equal(await notes.count(),amount===200?2:1);
    assert.equal(await notes.first().getAttribute('src'),'/assets/wow-reward-'+Math.min(amount,100)+'.jpg');
    await notes.evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));
    if(process.env.WORKER_PREVIEW){
      await page.locator('.wr-bill').evaluateAll(nodes=>nodes.forEach(n=>n.getAnimations().forEach(a=>a.finish())));
      await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'envelope-'+amount+'-'+engine.name()+'.png')});
    }
    await act('overview').tap();await act('back').tap();await act('mine').tap();
  }
});

for(const engine of [chromium,webkit])test('lira payment notice and mixed reward history retain their currencies '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  for(const lang of ['ar','tr']){
    const page=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,locale:lang,reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await rewardProfile(page,lang,[],5000);
    const notice=page.locator('[data-reward-notice][data-reward-kind=payment]');
    await notice.waitFor();
    const money=await notice.locator('.wf-reward-values bdi').innerText();
    assert.match(money,/₺|TRY|ليرة/);
    assert.match(money,/5[.,٬]?000/);
    assert.doesNotMatch(money,/USD|دولار|\$/);
    await notice.locator('.wf-reward-actions button').first().tap();
    const panel=page.locator('#wfWorkerRewards');
    await panel.locator('[data-reward-action=viewActivity]').tap();
    await panel.locator('[data-reward-history-filter]').selectOption('payment');
    const payments=panel.locator('.wr-event .wr-eventValue');
    assert.equal(await payments.count(),2);
    assert.match(await payments.first().innerText(),/₺5[.,٬]?000/);
    assert.match(await payments.last().innerText(),/100.*(?:USD|دولار|\$)|(?:USD|\$).*100/);
    await panel.locator('.wr-event .wr-trailOpen').first().tap();
    assert.match(await panel.locator('.wr-moment[data-kind=paid]').innerText(),/₺5[.,٬]?000/);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

for(const engine of [chromium,webkit])test('personal payday offers only TRY tiers and sends explicit currency on confirmed claims '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true,isMobile:true,locale:'ar',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4500);
  await rewardProfile(page,'ar');
  await page.locator('[data-reward-notice]').waitFor();
  const expectedEventId='90000000-0000-4000-8000-000000000083';
  await page.evaluate(lastEventId=>{
    Object.assign(profileFixture.detail,{cyclePoints:285,canRequest:true,lastEventId,rewardTryOnly:true,
      rewardCurrencies:['TRY'],rewardUsd:0,legacyDueUsd:0,preservedLegacyUsd:50,earnedUsd:150,paidUsd:100,paidTry:0});
    document.documentElement.setAttribute('data-wf-chat-app','');
    window.WFMarkChatApp=true;WFWorkerRewardEntry.chatItem().onSelect();
  },expectedEventId);
  const panel=page.locator('#wfWorkerRewards'),act=id=>panel.locator('[data-reward-action="'+id+'"]');
  const wallet=panel.locator('.wr-walletAmount'),receipt=panel.locator('.wr-receiptText bdi');
  const writes=()=>page.evaluate(()=>profileFixture.calls.filter(k=>/\.(claim|withdraw)$/.test(k)));
  const expectValue=async(locator,value,money=false)=>{
    const text=await locator.innerText();
    if(money)assert.match(text,/₺|TRY|ليرة/);
    assert.doesNotMatch(text,/\$|USD|دولار|NaN|[−-]\s*\d/);
    // Only discard thousands separators. A stray decimal must fail the test.
    assert.deepEqual(text.replace(/[,٬](?=\d{3}\b)/g,'').match(/\d+/g),[String(value)],text);
  };
  const expectLira=(locator,amount)=>expectValue(locator,amount,true);
  const expectedWrites=[],ids=new Set();
  function freshId(id){
    assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert(!ids.has(id));ids.add(id);
  }
  await act('mine').tap();await act('claim').waitFor();
  assert.equal(await act('selectTier').count(),3);
  await expectLira(wallet,10000);
  for(const width of [320,360]){
    await page.setViewportSize({width,height:760});
    const clipped=await panel.locator('.wr-content,.wr-walletAmount,.wr-tierChoices button').evaluateAll(nodes=>
      nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
    assert.deepEqual(clipped,[],'TRY values must fit the phone at '+width+'px');
  }
  for(const [points,amount] of [[100,2000],[150,5000],[250,10000]]){
    const tier=panel.locator('.wr-tierChoices [data-points="'+points+'"]');
    await expectLira(tier.locator('bdi'),amount);
    await expectValue(tier.locator('small'),points);
    await tier.tap();
    assert.equal(await act('claim').count(),1);
    await expectLira(act('claim'),amount);
    assert.doesNotMatch(await panel.locator('.wr-payPanel').innerText(),/\$|USD|دولار/);
    await act('claim').tap();
    await expectLira(receipt,amount);
    assert.equal(await panel.locator('.wr-receipt .wr-note').count(),0);
    assert.deepEqual(await writes(),expectedWrites);
    await act('confirm').tap();await act('withdraw').waitFor();
    const sent=await page.evaluate(()=>profileFixture.sent);
    freshId(sent.requestId);
    assert.deepEqual(sent,{points,currency:'TRY',expectedEventId,confirmed:true,requestId:sent.requestId});
    expectedWrites.push('workerRewards.claim');
    assert.deepEqual(await writes(),expectedWrites);
    assert.equal(await act('claim').count(),0);
    await expectLira(wallet,amount);
    await expectValue(panel.locator('.wr-walletPoints'),285-points);
    await act('withdraw').tap();await expectLira(receipt,amount);
    assert.deepEqual(await writes(),expectedWrites);
    await act('confirm').tap();await act('claim').waitFor();
    const withdrawn=await page.evaluate(()=>profileFixture.withdrawn);
    freshId(withdrawn.requestId);
    assert.deepEqual(withdrawn,{claimId:sent.requestId,confirmed:true,requestId:withdrawn.requestId});
    expectedWrites.push('workerRewards.withdraw');
    assert.deepEqual(await writes(),expectedWrites);
    await expectLira(wallet,10000);
    await expectValue(panel.locator('.wr-walletPoints'),285);
  }
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test('personal choice, privacy and payout review survive reconnect '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  for(const [lang,width,height] of [['ar',360,760],['tr',320,640],['fr',810,860],['en',920,440],['ru',1280,900]]){
    const errors=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,locale:lang,deviceScaleFactor:lang==='ar'?3:1,reducedMotion:lang==='tr'?'reduce':'no-preference'});
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5500);
    await rewardProfile(page,lang);
    const panel=page.locator('#wfWorkerRewards');
    const act=id=>panel.locator('[data-reward-action="'+id+'"]');
    const pick=n=>panel.locator('[data-points="'+n+'"]');
    const checkFit=async()=>assert.ok(await panel.locator('.wr-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1),lang+' '+width);
    const shot=async id=>{
      if(!process.env.WORKER_PREVIEW)return;
      await panel.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getTiming().iterations)).map(a=>a.finished.catch(()=>{}))));
      await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'wallet-'+engine.name()+'-'+lang+'-'+id+'.png')});
    };
    await page.locator('[data-reward-notice]').waitFor();
    await page.evaluate(()=>{
      const s=profileFixture;
      document.documentElement.setAttribute('data-wf-chat-app','');
      if(document.documentElement.lang==='ar')s.rows[2].name='أحمد الشامي';
      Object.assign(s.detail,{cyclePoints:285,canRequest:true,lastEventId:'cycle1'});
      s.holdDetail=true;
      window.WFMarkChatApp=true;WFWorkerRewardEntry.chatItem().onSelect();
    });
    await act('mine').tap();
    await page.waitForFunction(()=>!!profileFixture.resumeDetail);
    await act('standings').tap();await act('mine').tap();
    await page.evaluate(()=>{profileFixture.holdDetail=false;profileFixture.resumeDetail();});
    await act('claim').waitFor();
    assert.equal(await page.evaluate(()=>profileFixture.calls.filter(k=>k==='workerRewards.detail').length),1);
    const card=panel.locator('.wr-mine .wr-balanceCard');
    assert.equal(await card.locator('.wr-person').innerText(),lang==='ar'?'أحمد الشامي':'Farid');
    await checkWallet(page,285,200);
    assert.equal(await panel.locator('.wr-mine [role=progressbar]:visible').count(),1);
    assert.equal(await panel.locator('.wr-mine :is(.wr-metrics,.wr-trail,.wr-planner):visible').count(),0);
    await checkFit();await shot('choices');
    await pick(100).tap();
    await page.context().setOffline(true);
    await page.locator('#wfWorkerRewards[data-offline]').waitFor();
    await page.context().setOffline(false);await act('claim').waitFor();
    assert.equal(await pick(100).getAttribute('aria-pressed'),'true');
    await act('claim').tap();
    assert.equal(await panel.locator('.wr-receipt .wr-note').first().getAttribute('src'),'/assets/wow-reward-50.jpg');
    await act('cancel').tap();
    assert.equal(await pick(100).getAttribute('aria-pressed'),'true');
    await page.evaluate(()=>Object.assign(profileFixture.detail,{lastEventId:'cycle2',cyclePoints:287}));
    await act('refresh').tap();await act('claim').waitFor();
    assert.equal(await act('claim').isDisabled(),true);
    assert.equal(await panel.locator('.wr-tierChoices [aria-pressed=true]').count(),0);
    await pick(250).tap();await act('claim').tap();
    const receipt=panel.locator('.wr-receipt');
    assert.equal(await receipt.locator('.wr-note').count(),2);
    await receipt.locator('.wr-note').evaluateAll(notes=>Promise.all(notes.map(img=>img.decode())));
    const leftover=await page.evaluate(locale=>new Intl.NumberFormat(locale,{numberingSystem:'latn'}).format(37),lang);
    assert.ok((await panel.locator('.wr-summary').last().innerText()).includes(leftover));
    if(lang==='tr')assert.equal(await receipt.locator('.wr-envelope').evaluate(el=>el.getAnimations().length),0);
    await checkFit();await shot('confirm');
    await act('confirm').evaluate(el=>{el.click();el.click();});await act('withdraw').waitFor();
    assert.equal(await page.evaluate(()=>profileFixture.calls.filter(k=>k==='workerRewards.claim').length),1);
    await checkWallet(page,37,200);
    assert.equal(await panel.locator('.wr-requested').getAttribute('datetime'),'2026-12-16T09:45:00.000Z');
    await checkFit();await shot('pending');
    await act('profile').tap();await act('hide').tap();await act('back').tap();
    await panel.locator('.wr-mine .wr-payPanel').waitFor({state:'attached'});
    assert.equal(await panel.locator('.wr-mine :is(.wr-payPanel,.wr-destination,.wr-personalGoals,.wr-receipt):visible').count(),0);
    await act('standings').tap();await act('mine').tap();
    await act('hide').tap();await act('withdraw').waitFor();
    await act('withdraw').tap();await act('cancel').tap();await act('withdraw').waitFor();
    assert.equal(await page.evaluate(()=>profileFixture.calls.filter(k=>k==='workerRewards.withdraw').length),0);
    assert.deepEqual(errors,[]);await page.close();
  }
});

test('Chat ranking switch is bounded, supports both directions and leaves vertical scrolling alone',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  for(const lang of ['ar','en','fr','tr','ru']){
    const page=await browser.newPage({viewport:{width:320,height:640},hasTouch:true,isMobile:true,locale:lang});
    page.setDefaultTimeout(4000);
    await rewardProfile(page,lang);
    await page.locator('[data-reward-notice]').waitFor();
    await page.evaluate(()=>{window.WFMarkChatApp=true;WFWorkerRewardEntry.chatItem().onSelect();});
    const toggle=page.locator('.wr-segments');
    await page.locator('.wr-standings').waitFor();
    const cdp=await page.context().newCDPSession(page);
    const forward=lang==='ar'?-1:1;
    async function slide(direction,vertical=false){
      const rect=await toggle.boundingBox();
      const x=rect.x+rect.width*(direction===1 ? .25 : .75),y=rect.y+rect.height/2;
      const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await send('touchStart',[{x,y}]);
      for(let i=1;i<=5;i++)await send('touchMove',[{x:x+direction*i*(vertical?1:22),y:y+(vertical?i*11:0)}]);
      await send('touchEnd',[]);
    }
    await slide(forward,true);await slide(-forward);
    assert.equal(await toggle.getAttribute('data-selected'),'standings');
    await slide(forward);
    await page.locator('.wr-mine [role=progressbar]').first().waitFor();
    await slide(forward);
    assert.equal(await toggle.getAttribute('data-selected'),'mine');
    if(lang==='tr')assert.equal(await toggle.evaluate(e=>getComputedStyle(e,'::before').transitionDuration),'0s');
    await slide(-forward);
    assert.equal(await toggle.getAttribute('data-selected'),'standings');
    assert.equal(await page.locator('.wr-standings .wr-row').count(),6);
    assert.ok(await toggle.evaluate(e=>Array.from(e.children).every(b=>b.clientHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
    assert.deepEqual(await page.evaluate(()=>profileFixture.calls),['workerRewards.notice','workerRewards.board','workerRewards.detail']);
    await page.close();
  }
});

for (const engine of [chromium,webkit]) test('instant chat standings are read-only and scoped to the verified session '+engine.name(), async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  await rewardProfile(page,'ar');
  await page.locator('[data-reward-notice]').waitFor();
  const panel=page.locator('#wfWorkerRewards'),home=page.locator('#wfWorkerRewards[data-tab-home=true]'),
    rows=panel.locator('.wr-row'),profile=panel.locator('[data-reward-action=profile]');
  const open=()=>page.evaluate(()=>WFWorkerRewardEntry.chatItem().onSelect());
  const close=()=>page.evaluate(()=>WFWorkerRewardEntry.closeHome());
  await page.evaluate(()=>{profileFixture.defer=true;});
  await open();
  assert.equal(await home.isVisible(),true);
  assert.equal(await panel.locator('.wr-rules').isVisible(),true);
  assert.doesNotMatch(await panel.innerText(),/تحميل|Farid|Private memo/);
  await page.evaluate(()=>profileFixture.release());
  await profile.waitFor();
  assert.equal(await close(),true);
  await page.context().setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await open();
  assert.equal(await rows.count(),6);
  assert.equal(await profile.count(),0);
  assert.equal(await panel.locator('button.wr-row,[data-reward-action=award],[data-reward-action=enable]').count(),0);
  assert.match(await panel.innerText(),/بدون اتصال/);
  assert.doesNotMatch(await panel.innerText(),/Private memo/);
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await panel.locator('[data-reward-search]').fill('Farid');
  assert.equal(await rows.count(),1);
  assert.deepEqual(await page.evaluate(()=>profileFixture.calls),['workerRewards.notice','workerRewards.board']);
  await page.context().setOffline(false);
  await page.waitForFunction(()=>profileFixture.calls.length===3);
  assert.equal(await rows.count(),1);
  assert.equal(await profile.count(),0);
  await page.evaluate(()=>{profileFixture.defer=false;profileFixture.release();});
  await profile.waitFor();
  assert.equal(await rows.count(),1);
  await profile.tap();
  await panel.locator('.wr-trail').waitFor();
  assert.equal(await home.count(),0);
  assert.equal(await close(),false);
  await panel.locator('[data-reward-action=back]').tap();
  assert.equal(await close(),true);
  await page.context().setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await page.evaluate(()=>{
    profileFixture.session={...profileFixture.session,key:'new-generation'};
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await open();
  assert.equal(await home.isVisible(),true);
  assert.equal(await rows.count(),0);
  assert.doesNotMatch(await panel.innerText(),/Farid|Private memo/);
  assert.equal(await close(),true);
  assert.equal(await page.evaluate(()=>Object.values(localStorage).join('').includes('Farid')),false);
});

for (const engine of [chromium,webkit]) test('interactive reward profile and ledger '+engine.name(), {timeout:55000}, async t => {
  const browser = await engine.launch();
  t.after(()=>browser.close());
  for (const [lang,width,height,tie] of [
    ['ar',320,568,'مركز مشترك'], ['en',390,844,'Shared rank'], ['tr',740,380,'Ortak sıra'],
    ['fr',810,1080,'Ex æquo'], ['ru',1366,768,'Общее место']
  ]) {
    const reduced = lang==='ar' || lang==='tr',errors=[];
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:lang==='ar'?'reduce':'no-preference'});
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(4500);
    await rewardProfile(page,lang);
    const numbers=await rewardNumbers(page,lang);
    const panel=page.locator('#wfWorkerRewards'),notice=page.locator('[data-reward-notice]');
    const action=id=>panel.locator('[data-reward-action="'+id+'"]');
    const fit=async locator=>assert.ok(await locator.evaluate(el=>el.scrollWidth<=el.clientWidth+1),lang+' fits '+width);
    const expand=notice.locator('[data-reward-expand]');
    await expand.tap();
    assert.equal(await expand.getAttribute('aria-expanded'),'true');
    assert.equal(await notice.getAttribute('data-reward-kind'),'level');
    assert.equal(await notice.locator('.wf-reward-values > bdi').count(),2);
    assert.equal(await notice.locator('.wf-reward-emblem > span').evaluate(el=>getComputedStyle(el).animationName!=='none'),!reduced);
    await fit(notice);
    await notice.locator('.wf-reward-actions button').first().tap();
    await panel.locator('.wr-trail').waitFor();
    assert.equal(await notice.count(),0);
    assert.equal(await page.locator('img[src=x]').count(),0);
    assert.equal(await panel.locator('.wr-rankLine').innerText(),tie+' #'+numbers[2]);
    assert.equal(await panel.locator('[data-obtained=true]').count(),3);
    await action('thousand').tap();
    assert.equal(await panel.locator('.wr-badgeText').isVisible(),true);
    await action('thousand').tap();
    assert.equal(await panel.locator('.wr-badgeText').isVisible(),false);
    await fit(panel.locator('.wr-content'));
    await action('hide').tap();
    assert.equal(await panel.locator('[data-reward-private]:visible,.wr-destination:visible').count(),0);
    assert.doesNotMatch(await panel.innerText(),/Private memo/);
    await action('hide').tap();
    await action('viewActivity').tap();
    const trail=panel.locator('.wr-trail'),filter=trail.locator('[data-reward-history-filter]');
    const search=trail.locator('[data-reward-history-search]');
    assert.equal(await trail.evaluate(el=>el===document.activeElement),true);
    await fit(trail);
    const net=await page.evaluate(lang=>new Intl.NumberFormat(lang,{numberingSystem:'latn',signDisplay:'exceptZero'}).format(5),lang);
    assert.equal(await trail.locator('[data-total=net] bdi').innerText(),net);
    await trail.locator('.wr-trailMark').first().tap();
    assert.equal(await panel.locator('.wr-moment').getAttribute('data-kind'),'positive');
    assert.equal(await panel.locator('.wr-ribbon').count(),2);
    assert.equal(await panel.locator('.wr-addressee').textContent(),'Farid');
    assert.equal(await panel.locator('.wr-imprint').getAttribute('src'),'/assets/wow-furniture-logo.svg');
    assert.equal(await panel.locator('.wr-note').getAttribute('src'),'/assets/wow-reward-100.jpg');
    assert.equal(await panel.locator('.wr-bill').evaluate(el=>getComputedStyle(el).animationName!=='none'),!reduced);
    assert.equal(await panel.locator('.wr-due').count(),1);
    assert.equal(await action('replay').isVisible(),!reduced);
    if (reduced) assert.equal(await panel.locator('.wr-confetti').count(),0);
    else {
      const pieces=await action('replay').evaluate(btn=>{
        btn.click();btn.click();return document.querySelectorAll('.wr-confetti').length;
      });
      assert.ok(pieces>0 && pieces<=14);
    }
    await fit(panel.locator('.wr-moment'));
    await action('overview').tap();
    assert.ok(await trail.locator('.wr-trailMark').first().evaluate(el=>el===document.activeElement));
    for (const [kind,count] of [['gain',2],['loss',1],['payment',1],['milestone',1],['all',4]]) {
      await filter.selectOption(kind);
      assert.equal(await trail.locator('.wr-event').count(),count);
      if(kind==='payment'||kind==='loss'){
        await trail.locator('.wr-event button').tap();
        assert.equal(await panel.locator('.wr-moment').getAttribute('data-kind'),kind==='loss'?'negative':'paid');
        assert.equal(await action('replay').count(),0);
        assert.equal(await panel.locator('.wr-envelope').count(),0);
        await action('back').tap();
        assert.equal(await filter.inputValue(),kind);
      }
    }
    await search.fill('انجاز');
    assert.equal(await trail.locator('.wr-event').count(),1);
    await filter.selectOption('loss');
    assert.equal(await trail.locator('.wr-event').count(),0);
    assert.deepEqual(await page.evaluate(()=>profileFixture.calls),['workerRewards.notice','workerRewards.board','workerRewards.detail']);

    // Previously crossed 1,000. At 987, regaining 13 gives no new reward or promotion.
    await page.evaluate(()=>{
      const {detail,rows}=profileFixture;
      detail.cyclePoints=0;detail.points=rows[2].points=987;rows[2].rank=3;rows[4].rank=4;rows[5].rank=5;
      detail.history.unshift({id:'adjust',delta:-13,points:987,note:'Adjustment'});
    });
    await action('refresh').tap();
    const planner=panel.locator('.wr-planner'),slider=planner.locator('input'),forecast=planner.locator('.wr-estimate bdi');
    assert.equal(await panel.locator('[role=progressbar]').first().getAttribute('aria-valuenow'),'0');
    assert.equal(await panel.locator('[data-obtained=true]').count(),3);
    await planner.locator('summary').tap();
    assert.equal(await slider.inputValue(),'100');
    assert.ok((await forecast.last().innerText()).includes(numbers[50]));
    await slider.fill('13');
    assert.equal(await forecast.count(),3);
    assert.equal(await forecast.nth(1).innerText(),'#'+numbers[2]);
    assert.ok((await forecast.last().innerText()).startsWith(numbers[87]+' '));
    await slider.fill('14');
    assert.equal(await forecast.nth(1).innerText(),'#'+numbers[1]);
    await action('back').tap();
    await action('podium').tap();
    assert.equal(await panel.locator('.wr-row').count(),4);
    await action('recoveryGroup').tap();
    assert.equal(await panel.locator('.wr-row').count(),1);
    await action('reset').tap();
    assert.equal(await panel.locator('.wr-row').count(),6);
    await page.evaluate(()=>{
      const {rows}=profileFixture;
      rows[2].points=0;rows[2].rank=4;rows[4].rank=3;
      Object.assign(profileFixture.detail,{points:0,earnedUsd:0,paidUsd:0,promotions:0,history:[]});
    });
    await action('profile').tap();
    await trail.waitFor();
    assert.equal(await trail.locator('.wr-event').count(),0);
    assert.equal(await action('viewActivity').count(),0);
    await planner.locator('summary').tap();
    await action('promotion').tap();
    assert.equal(await slider.inputValue(),'1000');
    assert.equal(await forecast.last().innerText(),'+'+numbers[1]);
    await page.evaluate(()=>{
      const {rows,detail}=profileFixture;
      detail.cyclePoints=detail.points=rows[2].points=-12;rows[2].rank=5;rows[5].rank=4;
      detail.history.push({id:'loss',delta:-12,points:-12,note:'Correction'});
    });
    await action('refresh').tap();
    await planner.locator('summary').tap();
    assert.equal(await slider.inputValue(),'112');
    assert.equal(await action('promotion').count(),0,'1,012 points exceeds the projection limit');
    assert.equal(await panel.locator('[role=progressbar]').first().getAttribute('aria-valuenow'),'0');
    await action('hide').tap();
    await action('refresh').tap();
    await panel.locator('.wr-concealed').waitFor();
    assert.equal(await action('hide').getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('[data-reward-private]:visible,.wr-destination:visible').count(),0);
    await page.evaluate(()=>{profileFixture.active=false;window.dispatchEvent(new Event('wf-cloud-session-change'));});
    await panel.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

for (const engine of [chromium,webkit]) test('a personalized envelope opens only its own earned event '+engine.name(), async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  for(const stale of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const loaded=[];
    await rewardProfile(page,'ar',loaded);
    await page.locator('[data-reward-envelope]').waitFor();
    await page.evaluate(stale=>{
      const {rows,detail}=profileFixture;
      rows[2].name='أحمد الشامي';
      if(stale)detail.history[0]={...detail.history[0],id:'another-event'};
    },stale);
    await page.locator('[data-reward-envelope]').tap();
    if(stale){
      await page.locator('.wr-trail').waitFor();
      assert.equal(await page.locator('.wr-envelope').count(),0);
    }else{
      await page.locator('.wr-addressee').waitFor();
      assert.equal(await page.locator('.wr-addressee').innerText(),'أحمد الشامي');
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('.wr-envelope img')].map(i=>i.decode())));
      assert.equal(new Set(loaded).size,3);
      const replay=page.locator('[data-reward-action=replay]');
      await replay.tap();await replay.tap();
      await page.locator('[data-reward-action=overview]').tap();
      await page.locator('.wr-trail').waitFor();
      assert.equal(await page.locator('.wr-envelope').count(),0);
    }
    assert.deepEqual(await page.evaluate(()=>profileFixture.calls),['workerRewards.notice','workerRewards.board','workerRewards.detail']);
    await page.close();
  }
});
