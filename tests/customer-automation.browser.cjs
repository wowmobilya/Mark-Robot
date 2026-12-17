'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const file = name => path.resolve(__dirname, '..', name);

for (const [engine, lang, width, theme] of [
  [chromium, 'ar', 320, 'dark'], [webkit, 'en', 820, 'light'], [chromium, 'tr', 1366, 'light'],
  [chromium, 'ru', 380, 'light'], [webkit, 'fr', 1024, 'dark']
]) test([engine.name(), lang, width, theme].join(' '), async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const touch = width < 1000;
  const page = await browser.newPage({viewport:{width, height:800}, hasTouch:touch,
    reducedMotion:lang === 'ar' ? 'reduce' : 'no-preference'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  const network = [];
  await page.route('**/*', route => { network.push(route.request().url()); return route.abort(); });
  await page.setContent(`<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"
    data-wow-edition="management" data-mark-app="accounting" data-theme="${theme}">
    <section class="wf-owner-section" id="wfSubscriptionDialog" data-app-manager open>
    <div class="wf-sub-body"></div></section></html>`);
  for (const css of ['ui-motion.css', 'subscription-workspace.css', 'modules/communications/customer-automation.css'])
    await page.addStyleTag({path:file(css)});
  await page.addScriptTag({path:file('modules/communications/customer-automation.js')});
  await page.evaluate(lang => {
    const customers = Array.from({length:11}, (_, i) => ({customerId:i === 0 ? 0 : 'id-' + i,
      name:i === 0 ? 'Fixture <img>' : 'Customer ' + i, phone:'+9055500000' + String(i).padStart(2, '0'),
      blocked:false, whatsapp:false, sms:false}));
    window.fixture = {calls:[], active:false, stop:new AbortController(), data:{
      revision:0, whatsapp:false, sms:false, providers:{whatsapp:false, sms:true}, customers
    }};
    const f = window.fixture;
    window.WOWCustomerAutomation.mount({body:document.querySelector('.wf-sub-body'), lang,
      signal:f.stop.signal, active:() => f.active,
      api:{async request(action, payload) {
        f.calls.push({action, payload});
        if (f.hold) await new Promise(resolve => { f.release = resolve; });
        if (f.error) throw Object.assign(new Error('private failure'), {code:f.error});
        if (action === 'customerAutomation.set') {
          if (payload.revision !== f.data.revision || payload.changes.length > 1) throw Error('stale');
          for (const change of payload.changes) {
            if (change.customerId === 101 && f.large) f.lastAllowed = change.whatsapp;
            else Object.assign(customers.find(c => c.customerId === change.customerId), change);
          }
          f.data.revision++;
          f.data.whatsapp = payload.whatsapp;
          f.data.sms = payload.sms;
        } else if (action !== 'customerAutomation.get') throw Error('unexpected action');
        const result = structuredClone(f.data);
        if (f.large) {
          result.truncated = !payload.search;
          if (payload.search) result.customers = payload.search === 'Last'
            ? [{...result.customers[0], name:'Last', customerId:101, whatsapp:f.lastAllowed === true}] : [];
        }
        return result;
      }}});
    f.active = true;
  }, lang);
  const click = el => touch ? el.tap() : el.click();
  const calls = () => page.evaluate(() => fixture.calls);
  const details = page.locator('.wow-customer-automation');
  const summary = details.locator(':scope > summary');
  const setup = details.locator('.wca-setup');
  const search = details.getByRole('searchbox');
  const sms = details.locator('[data-channel=sms]');
  const whatsapp = details.locator('[data-channel=whatsapp]');
  const first = details.locator('.wca-person').first();
  const permission = key => first.locator('[data-permission=' + key + ']');
  const accept = first.locator('.wca-prompt button').first();
  assert.deepEqual(await calls(), []);
  if (touch) await click(summary);
  else { await summary.focus(); await page.keyboard.press('Enter'); }
  await search.waitFor();
  assert.deepEqual(await calls(), [{action:'customerAutomation.get', payload:{}}]);
  assert.equal(await whatsapp.isDisabled(), true);
  assert.match(await whatsapp.innerText(), /Meta/);
  assert.equal(await setup.locator('a').count(), 1);
  await click(setup.locator('summary'));
  assert.match(await setup.innerText(), /Coexistence/);
  await click(setup.locator('summary'));
  assert.equal((await calls()).length, 1);
  assert.equal(await permission('whatsapp').isDisabled(), true);
  assert.equal(await details.locator('img').count(), 0);
  assert.equal(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  assert.equal(await details.locator('.wca-actions button').evaluateAll(nodes =>
    nodes.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)), true);
  if (lang === 'ar') assert.equal(await details.locator('.wca-track').first().evaluate(el =>
    getComputedStyle(el, '::before').transitionDuration), '0s');
  await click(details.locator('.wca-pager button').last());
  assert.equal(await details.locator('.wca-person').count(), 3);
  await search.fill('Fixture');
  await click(permission('sms'));
  assert.equal((await calls()).length, 1);
  assert.equal(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await click(first.locator('.wca-prompt button').last());
  assert.equal((await calls()).length, 1);
  await click(permission('sms'));
  await click(accept);
  assert.deepEqual((await calls()).at(-1).payload, {revision:0, whatsapp:false, sms:false,
    changes:[{customerId:0, phone:'+905550000000', whatsapp:false, sms:true, blocked:false}]});
  assert.equal(await search.inputValue(), 'Fixture');
  await click(permission('blocked'));
  assert.equal(await permission('sms').isDisabled(), true);
  assert.equal((await calls()).at(-1).payload.changes[0].sms, false);
  await click(permission('blocked'));
  assert.equal(await permission('sms').getAttribute('aria-pressed'), 'false');
  await page.evaluate(() => { fixture.hold = true; });
  await sms.evaluate(el => { el.click(); el.click(); });
  assert.equal(await sms.isDisabled(), true);
  assert.equal((await calls()).length, 5);
  await page.evaluate(() => { fixture.hold = false; fixture.release(); });
  await details.locator('[data-channel=sms][aria-checked=true]').waitFor();
  await click(sms);
  assert.equal((await calls()).at(-1).payload.sms, false);
  await page.evaluate(() => { fixture.error = 'CONFLICT'; });
  await click(sms);
  const reload = details.locator('.wca-panel > button');
  await reload.waitFor();
  assert.equal(await search.count(), 0);
  assert.doesNotMatch(await details.innerText(), /private failure/);
  await page.evaluate(() => { fixture.error = ''; fixture.data.providers.whatsapp = true; });
  await click(reload);
  assert.equal((await calls()).at(-1).action, 'customerAutomation.get');
  assert.equal(await setup.count(), 0);
  await click(whatsapp);
  await search.fill('905550000010');
  await click(permission('whatsapp'));
  await click(accept);
  assert.equal((await calls()).at(-1).payload.changes[0].customerId, 'id-10');
  await click(summary);
  await page.evaluate(() => { fixture.large = true; fixture.hold = true; });
  await click(summary);
  await page.waitForFunction(() => fixture.calls.at(-1).action === 'customerAutomation.get');
  await click(summary);
  await click(summary);
  await page.evaluate(() => { fixture.hold = false; fixture.release(); });
  await details.locator('.wca-search').waitFor();
  await search.fill('Nobody');
  await search.press('Enter');
  await first.waitFor({state:'detached'});
  await click(details.locator('.wca-search button').last());
  assert.deepEqual((await calls()).at(-1).payload, {});
  await search.fill('Last');
  await click(details.locator('.wca-search button').first());
  await click(permission('whatsapp'));
  await click(accept);
  assert.deepEqual((await calls()).at(-1), {action:'customerAutomation.get', payload:{search:'Last'}});
  assert.equal(await permission('whatsapp').getAttribute('aria-pressed'), 'true');
  await click(summary);
  await page.evaluate(() => { fixture.data.providers = {whatsapp:false, sms:false}; });
  await click(summary);
  await click(setup.locator('summary'));
  const guides = await setup.locator('a').evaluateAll(links => links.map(link => [link.href, link.target, link.rel, link.referrerPolicy]));
  assert.deepEqual(guides, [
    ['https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started', '_blank', 'noopener noreferrer', 'no-referrer'],
    ['https://www.iletimerkezi.com/toplu-sms-fiyatlari', '_blank', 'noopener noreferrer', 'no-referrer']
  ]);
  assert.match(await setup.innerText(), /\+90 5/);
  assert.equal(await setup.locator('input').count(), 0);
  assert.equal(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  assert.equal(await sms.isDisabled(), true);
  assert.equal(await whatsapp.isDisabled(), false);
  assert.deepEqual(network, []);
  await page.evaluate(() => { fixture.hold = true; });
  await click(whatsapp);
  await page.evaluate(() => { fixture.active = false; fixture.release(); });
  await reload.waitFor();
  assert.equal(await first.count(), 0);
  await page.evaluate(() => fixture.stop.abort());
  assert.equal(await details.count(), 0);
  assert.deepEqual(errors, []);
});
