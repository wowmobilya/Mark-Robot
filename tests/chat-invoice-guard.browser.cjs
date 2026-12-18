'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
async function setup(t,language='en'){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  await page.setContent('<main></main>');
  const asset=name=>path.resolve(__dirname,'../modules/chat',name);
  await page.addStyleTag({path:asset('company-operations.css')});
  for(const file of ['settings.js','company-invoices.js'])await page.addScriptTag({path:asset(file)});
  await page.evaluate(language=>{
    window.calls=[];window.checking=false;window.granted=true;
    window.changes=stores=>dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores}}));
    window.rights=()=>dispatchEvent(new Event('wf-account-access-change'));
    const host=document.querySelector('main');
    const panel=WFChatSettings.create({host,title:()=>'Company',back:()=>'Back',renderHome:el=>{el.textContent='Home';}});
    const {d,body}=panel.dialog('Invoices','invoice-balances');
    const stop=WFChatCompanyInvoices.mount({
      body,lang:language,allowed:()=>d.open&&granted&&!checking,
      api:{isRevalidating:()=>checking,request:(action,payload,{signal})=>new Promise((resolve,reject)=>calls.push({action,payload,signal,resolve,reject}))}
    });
    d.addEventListener('close',stop,{once:true});
  },language);
  return page;
}

test('WOW Chat separates credit from due and uncertain invoice balances without another read',async t=>{
  const page=await setup(t,'ar');
  await page.evaluate(()=>{
    const row={currency:'USD',status:'paid',remaining:'-4960.00',reference:'A5000'};
    calls[0].resolve({items:[row,{...row,status:'overdue',remaining:'0.01',reference:'B'},
      {...row,status:'void',reference:'C'},{...row,status:'draft',reference:'D'},
      {...row,status:'pending',reference:'E'},{...row,remaining:null,reference:'F'},
      {...row,remaining:'-0.001',reference:'G'},{...row,remaining:'0.00',reference:'H'}]});
  });
  assert.match(await page.locator('main').textContent(),/بتاريخ مستقبلي/);
  assert.equal(await page.locator('.wf-chat-company button:visible').count(),1);
  await page.locator('select').selectOption('credit');
  assert.equal(await page.locator('li').count(),1);
  assert.match(await page.locator('li').textContent(),/رصيد لصالح العميل 4,960\.00 USD/);
  assert.equal(await page.locator('li bdi').getAttribute('dir'),'ltr');
  await page.locator('select').selectOption('review');
  assert.equal(await page.locator('li').count(),3);
  assert.equal(await page.locator('li bdi').count(),0);
  await page.locator('select').selectOption('overdue');
  assert.match(await page.locator('li').textContent(),/0\.01 USD/);
  await page.locator('select').selectOption('paid');
  assert.match(await page.locator('li').textContent(),/0\.00 USD/);
  assert.equal(await page.evaluate(()=>calls.length),1);
});

test('old reads cannot repaint on payment sync, resume, revalidation or removal of access',async t=>{
  const page=await setup(t);
  await page.evaluate(()=>{
    window.show=(i,reference)=>calls[i].resolve({items:[{reference,currency:'USD',status:'pending',remaining:'1.00'}]});
    changes(['products']);show(0,'FIRST');
  });
  assert.match(await page.locator('main').textContent(),/FIRST/);
  await page.evaluate(()=>{changes(['payments']);changes(['invoices']);});
  assert.equal(await page.locator('li').count(),0);
  await page.waitForFunction(()=>calls.length===2);
  assert.equal(await page.evaluate(()=>{
    dispatchEvent(new Event('pagehide'));show(1,'STALE');
    dispatchEvent(new Event('pageshow'));dispatchEvent(new Event('pageshow'));
    return calls[1].signal.aborted&&calls.length===3;
  }),true);
  assert.equal(await page.locator('li').count(),0);
  await page.evaluate(()=>show(2,'NEW'));
  assert.match(await page.locator('main').textContent(),/NEW/);
  await page.evaluate(()=>{checking=true;rights();});
  assert.equal(await page.locator('li').count(),0);
  await page.evaluate(()=>{checking=false;rights();granted=false;rights();show(3,'HIDDEN');});
  assert.equal(await page.evaluate(()=>calls[3].signal.aborted),true);
  assert.equal(await page.locator('[data-settings-view="home"]').count(),1);
  assert.doesNotMatch(await page.locator('main').textContent(),/HIDDEN|NEW|STALE|FIRST/);
});

test('server denial is terminal for this invoice view, including resume and data changes',async t=>{
  const page=await setup(t);
  await page.evaluate(()=>calls[0].reject({code:'PERMISSION_DENIED'}));
  await page.evaluate(()=>{dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'));changes(['payments']);rights();});
  assert.match(await page.locator('[role=status]').textContent(),/access denied/);
  assert.equal(await page.locator('.wf-chat-company :is(button,input,select):visible').count(),0);
  assert.equal(await page.evaluate(()=>calls.length),1);
});
