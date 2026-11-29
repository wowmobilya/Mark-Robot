'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://billing.test';
const empty={provider:'Supabase',source:null,revision:0,dueDate:null,amount:null,currency:null,remindDays:7,
  timeZone:'Europe/Istanbul',serverDate:'2026-11-28',daysRemaining:null,checkedAt:'2026-11-28T12:00:00Z'};
async function fixture(t,{initial=empty,lang='en',error=null,clock=false}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:700}});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());assert.equal(url.origin,origin);
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:
      '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/platform/hosting-billing.css"></head><body><div id="home"></div><div id="settings"></div><script src="/platform/hosting-billing.js"></script></body></html>'});
    if(['/platform/hosting-billing.css','/platform/hosting-billing.js'].includes(url.pathname))return route.fulfill({path:path.join(root,url.pathname)});
    return route.abort();
  });
  if(clock)await page.clock.install({time:new Date('2012-02-01T00:00:00Z')});
  await page.goto(origin);
  await page.evaluate(({initial,lang,error,empty})=>{
    window.model=initial;window.fail=error;window.calls=[];
    Date.now=()=>Date.parse('2010-12-01T00:00:00Z');
    async function request(route,body){
      const action=route.replace('hostingBilling.','');calls.push({action,body});
      if(fail)throw Object.assign(Error(),{publicCode:fail});
      if(action==='save'){
        if(body.expectedRevision!==model.revision)throw Object.assign(Error(),{publicCode:'CONFLICT'});
        model={...model,dueDate:body.dueDate,source:'manual-invoice',amount:body.amount,currency:body.currency,remindDays:body.remindDays,
          daysRemaining:(Date.parse(body.dueDate)-Date.parse(model.serverDate))/86400000,revision:model.revision+1};
      }else if(action==='clear')model={...empty,revision:model.revision+1};
      return {billing:{...model}};
    }
    window.draw=language=>{
      window.active?.dispose();document.documentElement.lang=language;
      document.documentElement.dir=language==='ar'?'rtl':'ltr';
      window.active=WFHostingBilling.mount({settings:document.querySelector('#settings'),home:document.querySelector('#home'),request,language});
    };
    draw(lang);
  },{initial,lang,error,empty});
  await page.waitForFunction(()=>document.querySelector('section').getAttribute('aria-busy')==='false');return page;
}
const cue='.hosting-billing-cue',status='[role=status]',input=name=>'input[name="'+name+'"]';
test('provider estimates show their origin, verified time and tax on home and in the guide',async t=>{
  const initial={...empty,source:'supabase-dashboard',estimate:true,estimatedAmount:true,verifiedAt:'2026-11-27T12:00:00Z',periodStart:'2026-11-03',periodEnd:'2026-12-02',
    dueDate:'2026-12-03',daysRemaining:5,amount:'54',subtotal:'50',estimatedTax:'4',currency:'EUR',plan:'Demo',spendCapEnabled:false};
  const page=await fixture(t,{initial});
  await page.evaluate(()=>{const guide=document.createElement('div');guide.id='guide';document.body.append(guide);active.attachGuide(guide);});
  assert.match(await page.locator(cue).innerText(),/invoice estimate.*Prepare your card balance/is);
  await page.locator('#guide').getByText('Estimated tax').waitFor();
  assert.match(await page.locator('#guide').innerText(),/54.00/);
  assert.match(await page.locator('#guide').innerText(),/Istanbul/);
  assert.equal(await page.getByRole('button',{name:'Save reminder'}).count(),0);
  await page.evaluate(()=>{model.source='monthly-projection';draw('en');});
  await page.locator(cue).getByText(/Monthly projection/).waitFor();
});
test('a founder saves an optional amount and gets an Istanbul-date home cue; removing requires a separate choice',async t=>{
  const page=await fixture(t);assert.match(await page.locator(cue).innerText(),/No payment date/);
  assert.equal(await page.locator(input('due')).inputValue(),'');assert.equal(await page.locator(input('currency')).isDisabled(),true);
  await page.locator(input('due')).fill('2026-12-01');await page.locator(input('amount')).fill('١٢٠٫٥٠');
  await page.getByRole('button',{name:'Save reminder'}).click();assert.match(await page.locator(status).innerText(),/currency code/);
  assert.equal(await page.evaluate(()=>calls.length),1);
  await page.locator(input('currency')).fill('try');await page.getByRole('button',{name:'Save reminder'}).click();
  assert.equal(await page.locator(cue).getAttribute('data-state'),'prepare');
  assert.match(await page.locator(cue).innerText(),/in 3 days/);assert.match(await page.locator(cue).innerText(),/TRY/);
  assert.deepEqual(await page.evaluate(()=>calls.at(-1).body),{expectedRevision:0,dueDate:'2026-12-01',remindDays:7,amount:'120.50',currency:'TRY'});
  await page.locator(cue).click();assert.equal(new URL(page.url()).hash,'#settings');
  await page.getByRole('button',{name:'Remove reminder'}).click();await page.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await page.evaluate(()=>calls.some(c=>c.action==='clear')),false);
  await page.getByRole('button',{name:'Remove reminder'}).click();await page.locator('.hosting-billing-confirm').getByRole('button',{name:'Remove reminder'}).click();
  assert.equal(await page.locator(cue).getAttribute('data-state'),'unset');
  assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
});
test('unverified readings, lost responses and concurrent edits never present a guessed payment date',async t=>{
  const page=await fixture(t,{error:'UNAVAILABLE'});
  assert.equal(await page.getByRole('button',{name:'Save reminder'}).isDisabled(),true);
  assert.match(await page.locator(cue).innerText(),/Could not verify/);
  const reload=page.getByRole('button',{name:'Load saved reminder'});
  await page.evaluate(()=>{fail=null;});await reload.click();
  await page.locator(input('due')).fill('2026-11-28');await page.getByRole('button',{name:'Save reminder'}).click();
  assert.equal(await page.locator(cue).getAttribute('data-state'),'today');
  await page.evaluate(()=>{model.revision++;});await page.locator(input('due')).fill('2026-11-27');
  await page.getByRole('button',{name:'Save reminder'}).click();assert.match(await page.locator(status).innerText(),/reminder changed/);
  assert.equal(await page.locator(input('due')).inputValue(),'2026-11-27');assert.equal(await page.locator(cue).getAttribute('data-state'),'unavailable');
  await reload.click();assert.equal(await page.locator(input('due')).inputValue(),'2026-11-28');
  await page.evaluate(()=>{fail='NETWORK';});await page.getByRole('button',{name:'Save reminder'}).click();
  assert.match(await page.locator(status).innerText(),/could not be confirmed/);assert.equal(await page.locator(cue).getAttribute('data-state'),'unavailable');
  await page.evaluate(()=>{fail='ACCESS_DENIED';});await reload.click();assert.equal(await page.locator(input('due')).inputValue(),'');
  assert.equal(await page.getByRole('button',{name:'Save reminder'}).isDisabled(),true);
});
test('overdue dates stay visible for review in five narrow layouts, and disposed views ignore late responses',async t=>{
  const page=await fixture(t,{initial:{...empty,dueDate:'2026-11-27',source:'manual-invoice',revision:1,daysRemaining:-1}});
  for(const [lang,label] of [['en','Hosting payment reminder'],['ar','موعد دفع الاستضافة'],['tr','Barındırma ödeme hatırlatıcısı'],['fr','Rappel de paiement de l’hébergement'],['ru','Напоминание об оплате хостинга']]){
    await page.evaluate(lang=>draw(lang),lang);assert.equal(await page.locator('h3').innerText(),label);
    assert.equal(await page.locator(cue).getAttribute('data-state'),'past');assert.equal(await page.locator(input('due')).inputValue(),'2026-11-27');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator(cue).count(),1);
  }
  assert.equal(await page.evaluate(()=>calls.every(c=>c.action==='get')),true);
  await page.evaluate(()=>{
    active.dispose();const live=WFHostingBilling.mount({settings,home,language:'en',request:()=>new Promise(resolve=>window.finish=resolve)});
    live.dispose();finish({billing:model});
  });
  assert.equal(await page.locator(cue).count(),0);assert.equal(await page.locator('.platform-hosting-billing').count(),0);
});
test('the Istanbul date crosses midnight on the server-anchored clock without changing the payment date',async t=>{
  const page=await fixture(t,{clock:true,initial:{...empty,checkedAt:'2026-11-28T20:59:59Z',dueDate:'2026-11-30',source:'manual-invoice',remindDays:1,daysRemaining:2}});
  assert.equal(await page.locator(cue).getAttribute('data-state'),'scheduled');
  await page.clock.fastForward(1001);assert.equal(await page.locator(cue).getAttribute('data-state'),'prepare');
  assert.match(await page.locator(cue).innerText(),/in 1 day/);assert.equal(await page.locator(input('due')).inputValue(),'2026-11-30');
  assert.equal(await page.evaluate(()=>calls.length),1);
});

test('a resumed founder view takes the server date while preserving an unsaved billing draft',async t=>{
  const page=await fixture(t,{initial:{...empty,dueDate:'2026-11-29',source:'manual-invoice',daysRemaining:1,revision:1}});
  await page.locator(input('due')).fill('2026-12-05');
  await page.evaluate(()=>{
    Object.assign(model,{serverDate:'2026-11-29',checkedAt:'2026-11-28T21:01:00Z',daysRemaining:0});
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await page.waitForFunction(()=>document.querySelector('.hosting-billing-cue').dataset.state==='today');
  assert.equal(await page.locator(input('due')).inputValue(),'2026-12-05');
  assert.deepEqual(await page.evaluate(()=>calls.map(c=>c.action)),['get','get']);
});
