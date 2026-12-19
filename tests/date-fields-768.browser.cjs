'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
for(const browserType of [chromium,webkit])test(browserType.name()+' local date choices preserve payment context and Gregorian year',async t=>{
  const browser=await browserType.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:730},hasTouch:true,locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const origin='https://dates.invalid';
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.clock.setFixedTime(new Date('2026-12-31T21:15:00Z'));
  await page.goto(origin+'/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({name:'Demo',username:'date_test_owner',password:'Local-Test-Date-768'}));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    S.companies=[{id:'c',name:'شركة تجريبية',type:'external'}];
    S.invoices=[{id:'inv',companyId:'c',companyName:S.companies[0].name,companyType:'external',invNo:'REF1',currency:'USD',grandTotal:70,items:[]}];
    openPaymentMgmt('inv');
  });
  const date=page.locator('#pmNewDate'),time=page.locator('#pmNewDatePreview');
  const quick=page.locator('#page-payment-management .wf-date-context button');
  await time.waitFor();
  assert.equal(await date.inputValue(),'2027-01-01');
  await page.locator('#pmNewAmt').fill('50');
  await page.locator('#pmNewNote').fill('مرجع');
  await quick.nth(1).tap();
  assert.equal(await date.inputValue(),'2026-12-31');
  assert.equal(await quick.nth(1).getAttribute('aria-pressed'),'true');
  assert.match(await time.textContent(),/2026/);
  assert.match(await page.locator('#pmSmartNoteText').textContent(),/2026/);
  for(const lang of ['ar','tr','ru','en','fr']) {
    await page.evaluate(lang=>{setLang(lang);document.documentElement.dataset.theme=lang==='ru'?'dark':'light';},lang);
    await date.evaluate(d=>d.scrollIntoView({block:'center',behavior:'instant'}));
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await time.getAttribute('datetime'),'2026-12-31');
    assert.ok(await quick.evaluateAll(nodes=>nodes.length===2&&nodes.every(b=>b.clientHeight>=42&&b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=innerWidth+1)));
    if(process.env.DATE_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.DATE_SCREENSHOTS_DIR,browserType.name()+'-'+lang+'.png')});
  }
  await quick.nth(0).press('Enter');
  assert.equal(await date.inputValue(),'2027-01-01');
  await date.fill('2028-02-29');
  assert.match(await time.textContent(),/2028/);
  assert.equal(await quick.evaluateAll(nodes=>nodes.some(b=>b.getAttribute('aria-pressed')==='true')),false);
  assert.equal(await page.locator('#pmNewAmt').inputValue(),'50');
  assert.equal(await page.locator('#pmNewNote').inputValue(),'مرجع');
  await page.evaluate(()=>{showPage('create-invoice');});
  await page.locator('#page-create-invoice.active').waitFor();
  await page.evaluate(()=>{
    document.getElementById('invRegDate').value='2026-12-28';
    document.getElementById('invLoadDate').value='2027-01-04';
    document.getElementById('invLoadDate').dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.equal(await page.locator('#invLoadDatePreview').getAttribute('datetime'),'2027-01-04');
  assert.equal(await page.locator('#invRegDatePreview').getAttribute('datetime'),'2026-12-28');
  assert.equal(await page.locator('#invPaymentDueDate').inputValue(),'');
  assert.equal(await page.locator('#invDeliveryDate').inputValue(),'');
  assert.deepEqual(errors,[]);
});
