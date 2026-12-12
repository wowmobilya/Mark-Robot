'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const fixture={reference:'INV-17',customer:'Example',day:'2026-12-01',remaining:'89.90',currency:'USD',status:'overdue'};

async function setup(t){
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:568}});
  page.setDefaultTimeout(8000);
  await page.setContent('<main></main>');
  await page.addStyleTag({path:path.resolve(__dirname,'../modules/chat/company-operations.css')});
  await page.addScriptTag({path:path.resolve(__dirname,'../modules/chat/company-invoices.js')});
  await page.evaluate(()=>{
    window.calls=[];window.permit=true;
    window.start=(lang='en')=>{
      window.controller=new AbortController();
      window.stopInvoices=WFChatCompanyInvoices.mount({
        body:document.querySelector('main'),lang:()=>lang,signal:controller.signal,allowed:()=>permit,
        api:{request:(action,payload,{signal})=>new Promise((resolve,reject)=>calls.push({action,payload,signal,resolve,reject}))}
      });
    };
  });
  return page;
}

test('invoice reads use the finance contract, search stays on page and unknown values stay safe',async t=>{
  const page=await setup(t);
  const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
  await page.evaluate(()=>start());
  assert.match(await page.locator('[role=status]').textContent(),/Loading/);
  const first=await page.evaluate(()=>calls.map(({action,payload})=>({action,payload})));
  assert.deepEqual(first,[{action:'finance.list',payload:{tab:'invoices',offset:0,limit:25}}]);
  assert.equal(validateFinanceAction(first[0].action,first[0].payload).tab,'invoices');
  await page.evaluate(row=>calls[0].resolve({items:[row,{...row,reference:'INV-X',customer:'<img src=x>',remaining:null,status:'untrusted'}],more:true}),fixture);
  const list=page.locator('ul');
  assert.match(await list.textContent(),/89\.90 USD/);
  assert.match(await list.textContent(),/Overdue/);
  assert.match(await list.textContent(),/Needs review/);
  assert.doesNotMatch(await list.textContent(),/untrusted|0\.00/);
  assert.equal(await list.locator('img').count(),0);
  assert.equal(await list.locator('time').first().getAttribute('datetime'),fixture.day);
  await page.locator('input').fill('example');
  assert.equal(await list.locator('li').count(),1);
  await page.locator('input').fill('wrong');
  assert.match(await page.locator('main').textContent(),/No matches/);
  assert.equal(await page.evaluate(()=>calls.length),1);
  await page.getByText('Next',{exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>calls[1].payload),{tab:'invoices',offset:25,limit:25});
  await page.evaluate(()=>calls[1].resolve({items:[],more:false}));
  assert.match(await page.locator('main').textContent(),/No invoices/);
  await page.getByText('Previous',{exact:true}).click();
  await page.evaluate(()=>calls[2].reject(Error('private-server-detail')));
  assert.doesNotMatch(await page.locator('main').textContent(),/private-server-detail/);
  await page.getByText('Retry',{exact:true}).click();
  await page.evaluate(()=>calls[3].reject({code:'ACCESS_DENIED'}));
  assert.match(await page.locator('main').textContent(),/access denied/);
  assert.equal(await page.locator('button:visible').count(),0);
});

test('no unauthorized read or late invoice after revocation, closure or remount',async t=>{
  const page=await setup(t);
  await page.evaluate(()=>{permit=false;start();});
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.evaluate(row=>{permit=true;start();permit=false;calls[0].resolve({items:[row]});},fixture);
  assert.equal(await page.locator('main').textContent(),'');
  await page.evaluate(row=>{permit=true;start();calls[1].resolve({items:[row]});},fixture);
  assert.match(await page.locator('main').textContent(),/INV-17/);
  await page.evaluate(()=>{permit=false;dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await page.locator('main').textContent(),'');
  await page.evaluate(row=>{
    permit=true;start();controller.abort();start();calls[2].resolve({items:[row]});
  },fixture);
  assert.equal(await page.evaluate(()=>calls[2].signal.aborted),true);
  assert.doesNotMatch(await page.locator('main').textContent(),/INV-17/);
  await page.evaluate(row=>{stopInvoices();stopInvoices();calls[3].resolve({items:[row]});},fixture);
  assert.equal(await page.locator('main').textContent(),'');
});

test('compact invoice pages support five languages and RTL',async t=>{
  const page=await setup(t);
  for(const language of ['ar','en','tr','fr','ru']){
    await page.evaluate(({row,language})=>{
      start(language);calls.at(-1).resolve({items:[{...row,customer:'A'.repeat(100)}],more:false});
    },{row:fixture,language});
    assert.equal(await page.locator('section').getAttribute('dir'),language==='ar'?'rtl':'ltr');
    assert.equal(await page.locator('li').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.evaluate(()=>stopInvoices());
  }
});
