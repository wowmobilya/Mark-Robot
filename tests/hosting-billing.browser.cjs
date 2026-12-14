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
  const initial={...empty,source:'supabase-dashboard',estimate:true,estimatedAmount:true,verifiedAt:'2026-11-27T14:00:00.123456+00:00',periodStart:'2026-11-03',periodEnd:'2026-12-02',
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
test('a server refresh never makes an old projected cycle current or guarantees a spending ceiling',async t=>{
  const initial={...empty,source:'monthly-projection',estimatedAmount:true,verifiedAt:'2026-11-25T23:00:00Z',
    dueDate:'2026-12-03',daysRemaining:5,amount:'54',currency:'EUR',spendCapEnabled:true};
  const page=await fixture(t,{initial});
  await page.evaluate(()=>{const guide=document.createElement('div');guide.id='guide';document.body.append(guide);active.attachGuide(guide);});
  for(const selector of [cue,'#settings','#guide']){
    const view=page.locator(selector);
    assert.match(await view.innerText(),/Outdated estimate.*Nov 26, 2026.*Istanbul/s);
    if(selector===cue)continue;
    assert.equal(await view.getByText('On',{exact:true}).count(),0);
    assert.match(await view.innerText(),/Compute, branch compute and optional add-ons/);
    const link=view.getByRole('link',{name:'Review Supabase cost controls'});
    assert.equal(await link.getAttribute('href'),'https://supabase.com/docs/guides/platform/cost-control');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
  }
  await page.evaluate(async()=>{model.amount='0';await active.refresh();});
  assert.equal(await page.locator(cue).getAttribute('data-reading'),'stale');
  assert.doesNotMatch(await page.locator('body').innerText(),/EUR|€/);
  for(const lang of ['ar','fr','tr','ru']){
    await page.evaluate(lang=>draw(lang),lang);
    assert.equal(await page.locator(cue).getAttribute('data-reading'),'stale');
    assert.match(await page.locator(cue).innerText(),/Istanbul/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  assert.equal(await page.evaluate(()=>calls.every(c=>c.action==='get')),true);
});
test('unknown or future verification times hide monetary and cap claims while preserving the reminder',async t=>{
  const initial={...empty,source:'supabase-dashboard',estimatedAmount:true,verifiedAt:'2026-11-28T11:59:00Z',
    dueDate:'2026-12-03',daysRemaining:5,amount:'54',currency:'EUR',spendCapEnabled:true};
  const page=await fixture(t,{initial});
  assert.equal(await page.locator(cue).getAttribute('data-reading'),'estimate');
  await page.getByText('On',{exact:true}).waitFor();
  for(const value of [null,42,'2026-11-29T12:00:00Z','2026-11-28T12:00:00','2026-02-30T12:00:00Z','invalid']){
    await page.evaluate(async value=>{model.verifiedAt=value;await active.refresh();},value);
    for(const selector of [cue,'.platform-hosting-billing']){
      const view=page.locator(selector);
      assert.equal(await view.getAttribute('data-reading'),'unverified');
      assert.match(await view.innerText(),/Unverified snapshot date/);
      assert.match(await view.innerText(),/Dec 3, 2026/);
      assert.doesNotMatch(await view.innerText(),/EUR|€|Last verified|\bOn\b|Prepare your card/);
    }
    assert.equal(await page.getByRole('button',{name:'Save reminder'}).count(),0);
  }
  await page.evaluate(async()=>{fail='NETWORK';await active.refresh();});
  assert.equal(await page.locator(cue).getAttribute('data-state'),'unavailable');
  for(const key of ['due','amount','currency'])assert.equal(await page.locator(input(key)).inputValue(),'');
  assert.equal(await page.evaluate(()=>calls.every(c=>c.action==='get')),true);
});
test('the provider snapshot ages on the server clock even if the device clock is wrong',async t=>{
  const page=await fixture(t,{clock:true,initial:{...empty,source:'monthly-projection',estimatedAmount:true,
    verifiedAt:'2026-11-27T12:00:30Z',dueDate:'2026-12-03',daysRemaining:5,amount:'54',currency:'EUR'}});
  assert.equal(await page.locator(cue).getAttribute('data-reading'),'estimate');
  await page.clock.fastForward(60001);
  assert.equal(await page.locator(cue).getAttribute('data-reading'),'stale');
  assert.equal(await page.evaluate(()=>calls.length),1);
});
test('same-cycle increases and a disabled cap are explicit in five languages and never inferred from bad data',async t=>{
  const initial={...empty,source:'supabase-dashboard',estimatedAmount:true,verifiedAt:'2026-11-28T11:30:00Z',
    dueDate:'2026-12-12',daysRemaining:14,amount:'54.001',currency:'EUR',spendCapEnabled:false,
    previousAmount:'54',previousVerifiedAt:'2026-11-27T08:15:00+00:00'};
  const page=await fixture(t,{initial});
  for(const [language,increased,disabled] of [['en','Invoice estimate increased','Spend cap is off'],
    ['ar','ارتفع تقدير الفاتورة','سقف الإنفاق متوقف'],['tr','Fatura tahmini yükseldi','Harcama sınırı kapalı'],
    ['fr','La facture estimée a augmenté','Plafond désactivé'],['ru','Оценка счёта выросла','Лимит расходов отключён']]){
    await page.evaluate(lang=>draw(lang),language);
    for(const selector of [cue,'#settings']){
      const text=await page.locator(selector).innerText();
      assert.ok(text.includes(increased)&&text.includes(disabled),text);
    }
    assert.equal(await page.evaluate(()=>active.notice().risk),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.evaluate(()=>{draw('en');active.attachGuide(document.body);});
  assert.match(await page.locator('.hosting-invoice-guide').innerText(),/Invoice estimate increased.*Spend cap is off.*54\.001.*Previous estimate this cycle.*54\.00.*Nov 27, 2026/s);
  const set=patch=>page.evaluate(async ({initial,patch})=>{model={...initial,spendCapEnabled:true,...patch};await active.refresh();},{initial,patch});
  for(const patch of [{previousAmount:'54.001'},{previousAmount:'54.002'},{previousAmount:53},{previousAmount:'5e1'},
    {previousVerifiedAt:'invalid'},{previousVerifiedAt:initial.verifiedAt},{previousVerifiedAt:'2026-11-28T11:59:00Z'},
    {source:'monthly-projection'},{verifiedAt:'2026-11-27T11:29:00Z'},{verifiedAt:null}]){
    await set(patch);
    assert.equal(await page.evaluate(()=>active.notice().risk),false);
    assert.doesNotMatch(await page.locator('body').innerText(),/Invoice estimate increased|Spend cap is off|Previous estimate this cycle/);
  }
  await set({spendCapEnabled:false,previousAmount:null});
  assert.match(await page.locator(cue).innerText(),/Spend cap is off/);
  assert.equal(await page.evaluate(()=>calls.every(c=>c.action==='get')),true);
});
test('visible billing polls every ten minutes, recovers after failed reads, pauses when hidden and respects drafts',async t=>{
  const initial={...empty,source:'supabase-dashboard',estimatedAmount:true,verifiedAt:'2026-11-28T11:30:00Z',
    dueDate:'2026-12-12',daysRemaining:14,amount:'54',currency:'EUR',spendCapEnabled:true};
  const page=await fixture(t,{initial,clock:true});
  const tick=()=>page.clock.fastForward(600001);
  const reads=()=>page.evaluate(()=>calls.length);
  await page.evaluate(()=>{home.hidden=true;fail='NETWORK';});
  await tick();assert.equal(await reads(),2);
  assert.equal(await page.locator(cue).getAttribute('data-state'),'unavailable');
  await page.evaluate(()=>{fail=null;model.spendCapEnabled=false;});
  await tick();assert.equal(await reads(),3);
  assert.equal(await page.evaluate(()=>active.notice().risk),true);
  await page.evaluate(()=>{settings.hidden=true;});
  await tick();assert.equal(await reads(),3);
  await page.evaluate(()=>{home.hidden=false;fail='NETWORK';});
  await tick();assert.equal(await reads(),4);
  await page.evaluate(()=>{fail=null;model.spendCapEnabled=true;window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
  assert.equal(await reads(),5);
  assert.equal(await page.evaluate(()=>active.notice().risk),false);
  await page.evaluate(async value=>{settings.hidden=false;model=value;await active.refresh();},empty);
  await page.locator(input('due')).fill('2026-12-05');
  await page.locator(input('due')).blur();
  await tick();
  assert.equal(await reads(),6);
  assert.equal(await page.locator(input('due')).inputValue(),'2026-12-05');
  await page.evaluate(()=>active.dispose());await tick();
  assert.equal(await reads(),6);
  assert.equal(await page.evaluate(()=>calls.every(c=>c.action==='get')),true);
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
