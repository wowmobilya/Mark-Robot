'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const root = path.resolve(__dirname, '..');

const fixture = `<!doctype html>
<html lang="ar" dir="rtl" data-mark-app="accounting">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
 html { --mk-fill:#0f305c;--mk-ink:#244f86;--mk-line:#d7e1ef;--card:#fff;--muted:#3b4d69; }
 body { font:16px Arial; margin:12px; min-height:1800px; background:#f3f7fc; color:#182943; }
 form { display:grid;gap:8px; }
 label { display:grid;align-items:center; }
 [hidden] { display:none!important; }
</style>
<link rel="stylesheet" href="/cashbox-carousel.css">
<section id="page-cashboxes" class="active"><header><h1>الصناديق</h1></header></section>
<script src="/cashbox-carousel.js"></script>
<script>
 window.WFBusinessApp='accounting';
 let qaView=true;
 window.WFAccountAccess={can:gate=>gate==='payments.view'?qaView:true,allow:()=>true};
 window.sampleReads=0;
 window.sampleWrites=[];
 const rows=[
  {id:'cashbox-entry/try',date:'2026-12-24',note:'QA TRY',type:'receipt',legs:[{currency:'TRY',units:125040}]},
  {id:'cashbox-entry/usd',date:'2026-12-24',note:'QA USD',type:'expense',legs:[{currency:'USD',units:-253}]},
  {id:'cashbox-entry/eur',date:'2026-12-24',note:'QA EUR',type:'receipt',legs:[{currency:'EUR',units:4509}]}
 ];
 window.dbGetAllKeysRaw=async()=>{sampleReads++;return rows.map(row=>row.id)};
 let qaPayments=[];
 window.dbGetAll=async kind=>kind==='payments'?qaPayments:[];
 window.fakeCashCommit=()=>{
  rows.push({id:'cashbox-entry/peer',date:'2026-12-25',note:'QA peer USD',type:'receipt',legs:[{currency:'USD',units:305}]});
  qaPayments=[{receiptType:'cash',date:'2026-12-25',currency:'USD',amount:1.03,note:'QA peer payment'}];
  dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['settings']}}));
  dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices','payments']}}));
 };
 window.dbGet=async(kind,key)=>rows.find(row=>row.id===key);
 window.wfNewRecordId=()=> 'qa-transfer';
 window.dbPut=async(store,record)=>{sampleWrites.push([store,record])};
 window.WOWStatementCore={collectPayments:(invoices,payments)=>({groups:new Map(),unattached:payments.map(raw=>({raw}))}),day:value=>value};
 window.expireCashAccess=()=>{qaView=false;dispatchEvent(new Event('wf-account-access-change'))};
 const run=HTMLElement.prototype.scrollBy;
 HTMLElement.prototype.scrollBy=function(config){if(this.matches('[data-cash-carousel-track]'))window.lastCashScroll=config;return run.call(this,config)};
</script>
<script type="module">import {mount} from '/cashboxes.mjs';mount();</script>`;

async function app(t, engine, reducedMotion = 'reduce') {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 710 }, locale: 'ar', isMobile: true, hasTouch: true, reducedMotion });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://cash.test' || route.request().method() !== 'GET') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture });
    const approved = ['cashbox-carousel.js', 'cashbox-carousel.css', 'cashboxes.mjs'];
    const name = url.pathname.slice(1);
    if (!approved.includes(name)) return route.abort();
    return route.fulfill({ path: path.join(root, name), contentType: name.endsWith('.css')?'text/css':'application/javascript' });
  });
  await page.goto('https://cash.test/');
  await page.locator('.cashbox-deck').waitFor();
  return { page, errors };
}

function viewed(page, currency) {
  return page.locator('.cashbox-deck [data-cash-currency="' + currency + '"][aria-current=true]');
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + ' cashbox cards browse independently of the transfer source at phone and tablet widths', async t => {
    const { page, errors } = await app(t, engine);
    const track = page.locator('.cashbox-deck [data-cash-carousel-track]');
    const source = page.locator('form select[name=currency]');
    const target = page.locator('form select[name=target]');
    await viewed(page, 'TRY').waitFor();
    assert.equal(await viewed(page, 'TRY').locator('.cashbox-balance-value').innerText(), '1,250.40');
    await source.selectOption('EUR');
    await page.locator('form select[name=type]').selectOption('transfer');
    await target.selectOption('USD');
    await page.locator('form input[name=amount]').fill('2.10');
    await page.locator('form input[name=received]').fill('2.06');
    await page.getByRole('button', { name: 'الصندوق التالي' }).tap();
    await viewed(page, 'SYP').waitFor();
    assert.equal(await page.evaluate(() => lastCashScroll.behavior), 'instant');
    await track.focus();
    await track.press('ArrowLeft');
    await viewed(page, 'USD').waitFor();
    assert.equal((await viewed(page, 'USD').locator('.cashbox-balance-value').innerText()).replace(/‎/g,''), '-2.53');
    assert.match(await page.locator('.cash-statement').innerText(), /QA USD/);
    assert.equal(await source.inputValue(), 'EUR');
    assert.equal(await target.inputValue(), 'USD');
    assert.equal(await page.locator('form input[name=amount]').inputValue(), '2.10');
    assert.equal(await page.evaluate(() => sampleReads), 1);
    assert.equal(await page.locator('.cashbox-deck [data-cash-index]').innerText(), '3 / 4');
    for (const [width,height] of [[388,914],[777,1098],[1160,720]]) {
      await page.setViewportSize({ width, height });
      await viewed(page, 'USD').waitFor();
      assert.ok(await track.evaluate(node => node.scrollWidth > node.clientWidth));
      const result = await page.getByRole('button', { name: 'الصندوق التالي' }).boundingBox();
      assert.ok(result.width >= 44 && result.height >= 44);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await page.locator('form button[type=submit]').tap();
    await page.waitForFunction(() => sampleWrites.length === 1 && sampleReads === 2);
    assert.deepEqual(await page.evaluate(() => sampleWrites[0][1].legs),
      [{ currency:'EUR',units:-210 },{ currency:'USD',units:206 }]);
    await page.evaluate(() => expireCashAccess());
    await page.locator('.cashbox-deck').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.cash-statement li').count(), 0);
    assert.deepEqual(errors, []);
  });
}

test('Chromium uses native touch swipe and allows vertical page scrolling', async t => {
  const { page, errors } = await app(t, chromium, 'no-preference');
  const session = await page.context().newCDPSession(page);
  const track = page.locator('.cashbox-deck [data-cash-carousel-track]');
  async function swipe(dx,dy) {
    const box = await track.boundingBox();
    const x = box.x + (dx > 0 ? box.width * .2 : box.width * .7);
    const y = box.y + (dy < 0 ? box.height * .85 : box.height * .25);
    await session.send('Input.dispatchTouchEvent', { type:'touchStart',touchPoints:[{x,y}] });
    for(let i=1;i<=10;i++){
      await session.send('Input.dispatchTouchEvent', { type:'touchMove',touchPoints:[{x:x+dx*i/10,y:y+dy*i/10}] });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await session.send('Input.dispatchTouchEvent', { type:'touchEnd',touchPoints:[] });
  }
  await page.locator('form select[name=currency]').selectOption('EUR');
  await page.locator('form select[name=type]').selectOption('transfer');
  await page.locator('form select[name=target]').selectOption('USD');
  await page.locator('form input[name=amount]').fill('36.20');
  await page.locator('form input[name=received]').fill('37.45');
  await page.evaluate(()=>window.scrollTo(0,0));
  await swipe(218,0);
  await viewed(page, 'SYP').waitFor();
  assert.equal(await page.locator('form select[name=currency]').inputValue(), 'EUR');
  assert.equal(await page.locator('form select[name=target]').inputValue(), 'USD');
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await swipe(0,-105);
  await page.waitForFunction(() => window.scrollY > 0);
  assert.equal(await page.locator('.cashbox-deck [data-cash-slide][aria-current=true]').getAttribute('data-cash-currency'), 'SYP');
  await page.locator('form button[type=submit]').tap();
  await page.waitForFunction(()=>sampleWrites.length===1);
  assert.deepEqual(await page.evaluate(()=>sampleWrites[0][1].legs),
    [{currency:'EUR',units:-3620},{currency:'USD',units:3745}]);
  assert.deepEqual(errors, []);
});

test('a one-card or empty deck has no navigation arrows or autoplay', async t => {
  const { page } = await app(t, chromium);
  const result = await page.evaluate(() => {
    const el = document.createElement('section');
    el.innerHTML = '<div data-cash-carousel-track><article data-cash-slide>One</article></div><button data-cash-prev>Previous</button><button data-cash-next>Next</button><span data-cash-index></span>';
    document.body.append(el);
    const nav = WFCashCarousel.mount(el, { emptyText:'Empty' });
    const controls = () => [el.querySelector('[data-cash-prev]').hidden,el.querySelector('[data-cash-next]').hidden];
    const one = [nav.index,controls(),el.querySelector('[data-cash-index]').hidden];
    el.querySelector('[data-cash-slide]').remove();
    nav.refresh();
    const empty = [nav.index,controls(),el.querySelector('[data-cash-index]').textContent];
    nav.destroy();
    return { one,empty };
  });
  assert.deepEqual(result,{one:[0,[true,true],true],empty:[-1,[true,true],'Empty']});
});


test('committed settings and payments refresh an open cashbox once per burst without changing the draft or selection', async t => {
  const { page,errors } = await app(t, chromium);
  await page.getByRole('button',{name:'الصندوق التالي'}).tap();
  assert.equal(await viewed(page,'SYP').locator('.cashbox-balance-value').innerText(),'0.00');
  assert.equal(await viewed(page,'SYP').locator('.cashbox-balance-icon').getAttribute('data-cash-emphasis'),'balance');
  await page.getByRole('button',{name:'الصندوق التالي'}).tap();
  assert.equal((await viewed(page,'USD').locator('.cashbox-balance-value').innerText()).replace(/‎/g,''),'-2.53');
  assert.equal(await viewed(page,'USD').locator('.cashbox-balance-icon').getAttribute('data-cash-emphasis'),'negative');
  await page.locator('form select[name=currency]').selectOption('TRY');
  await page.locator('form select[name=type]').selectOption('transfer');
  await page.locator('form select[name=target]').selectOption('EUR');
  await page.locator('form input[name=amount]').fill('22.30');
  await page.locator('form input[name=received]').fill('0.45');
  await page.locator('form input[name=note]').fill('QA draft behalten');
  await page.evaluate(()=>{
    window.qaOldTargetOption=document.querySelector('form select[name=target] option[value=EUR]');
    dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['products','media']}}));
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>sampleReads),1);
  await page.evaluate(()=>fakeCashCommit());
  await page.waitForFunction(()=>document.querySelector('[data-cash-currency=USD] .cashbox-balance-value')?.textContent==='1.55');
  assert.match(await page.locator('.cash-statement').innerText(),/QA peer payment/);
  assert.equal(await viewed(page,'USD').locator('.cashbox-balance-icon').getAttribute('data-cash-emphasis'),'balance');
  assert.equal(await page.locator('.cashbox-deck [data-cash-index]').innerText(),'3 / 4');
  assert.equal(await page.locator('form select[name=currency]').inputValue(),'TRY');
  assert.equal(await page.locator('form select[name=target]').inputValue(),'EUR');
  assert.equal(await page.locator('form input[name=amount]').inputValue(),'22.30');
  assert.equal(await page.locator('form input[name=received]').inputValue(),'0.45');
  assert.equal(await page.locator('form input[name=note]').inputValue(),'QA draft behalten');
  assert.equal(await page.evaluate(()=>qaOldTargetOption===document.querySelector('form select[name=target] option[value=EUR]')),true);
  assert.equal(await page.evaluate(()=>sampleReads),2);
  assert.equal(await page.evaluate(()=>sampleWrites.length),0);
  await page.evaluate(()=>expireCashAccess());
  await page.locator('.cashbox-deck').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
});
