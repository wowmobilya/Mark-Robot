'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

async function mount(t,{viewport,lang='en',orders=true,finance=true,admin=false,reducedMotion='no-preference'}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,reducedMotion});
  await page.route('https://company-operations.test/**',route=>route.request().url().endsWith('/assets/mark-face.svg')?
    route.fulfill({path:path.join(root,'assets/mark-face.svg')}):route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="${lang}"${lang==='ar'?' dir="rtl" data-theme="dark"':''}><body><section id="page-chat"><div id="host"></div></section></body></html>`}));
  await page.goto('https://company-operations.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/settings.css','modules/chat/company-operations.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/chat/settings.js','modules/chat/delivery.js','modules/finance/core.js','modules/chat/company-operations-view.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,orders,finance,admin})=>{
    const view=WFChatCompanyOperationsView;
    window.company={orders,finance,admin,connected:true,files:true,delay:false,opened:[],requests:[],pending:[],aborts:0};
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>company.connected});
    const invoices=[
      {id:11,invNo:'MARK-11',deliveryDate:'2020-01-01',total:'SECRET_PRICE'},
      {id:'13',invNo:'MARK-13',deliveryDate:'2099-01-01'},
      {id:17,invNo:'DELIVERED',deliveryDate:'2099-01-01',delivered:true}
    ];
    const finances=[{currency:'EUR',income:'120.25',expense:'5.55',net:'114.70'},{currency:'TRY',income:'12',expense:'40.45',net:'-28.45'}];
    const stamp='2026-12-03T10:00:00.000Z';
    window.settings=WFChatSettings.create({host:document.querySelector('#host'),title:()=>view.text('title',lang),back:()=>'Back',
      renderHome:host=>view.render(host,{
        lang:()=>lang,allowed:()=>true,canOrders:()=>company.orders,canFinance:()=>company.finance,canManage:()=>company.admin,
        readOrders:async()=>{company.requests.push('orders');return {liveAt:stamp,items:WFChatDelivery.pending(invoices,'2026-12-03')};},
        readFinance:async(period,signal)=>{
          company.requests.push(period);
          signal.addEventListener('abort',()=>company.aborts++);
          if(company.delay)return await new Promise(resolve=>company.pending.push(resolve));
          return {liveAt:stamp,items:finances};
        },
        openOrder:id=>company.opened.push(id),openFinance:()=>company.opened.push('finance'),openAccess:()=>company.opened.push('access'),
        shortcuts:()=>company.files?[{id:'files',label:'Files',open:()=>company.opened.push('files')}]:[]
      })
    });
    settings.open();
  },{lang,orders,finance,admin});
  return page;
}

test('phone Arabic order filters show authorized scheduled deliveries and preserve typed invoice IDs',async t=>{
  const page=await mount(t,{viewport:{width:320,height:660},lang:'ar',finance:false});
  const panel=page.locator('.wf-chat-company');
  await panel.getByText('MARK-11',{exact:true}).waitFor();
  assert.equal(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth&&getComputedStyle(node).direction==='rtl'),true);
  assert.equal(await panel.getByText('SECRET_PRICE').count(),0);
  assert.equal(await panel.getByText('DELIVERED').count(),0);
  await panel.getByRole('button',{name:/^قادمة/}).click();
  assert.equal(await panel.getByText('MARK-11',{exact:true}).count(),0);
  const search=panel.getByRole('searchbox',{name:'ابحث برقم الفاتورة'});
  await search.fill('mark-١٣');
  await panel.getByRole('button',{name:'عرض الفاتورة MARK-13'}).click();
  assert.deepEqual(await page.evaluate(()=>company.opened),['13']);
  await search.fill('invalid');
  assert.equal(await panel.getByText('لا توجد مواعيد تسليم ضمن هذا العرض.').isVisible(),true);
  assert.deepEqual(await page.evaluate(()=>company.requests),['orders']);
});

test('finance is read lazily and displays separate currencies and permission controls',async t=>{
  const page=await mount(t,{viewport:{width:1200,height:850},admin:true,reducedMotion:'reduce'});
  const panel=page.locator('.wf-chat-company');
  await panel.getByText('MARK-11',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>company.requests),['orders']);
  await panel.getByRole('button',{name:'Accounting',exact:true}).click();
  const eur=panel.locator('[data-currency=EUR]'),tryCard=panel.locator('[data-currency=TRY]');
  await eur.waitFor();
  assert.equal(await panel.locator('[data-currency]').count(),2);
  assert.equal(await panel.locator('.wf-chat-company-finance').evaluate(node=>getComputedStyle(node).animationName),'none');
  assert.match(await eur.innerText(),/120\.25/);
  assert.match(await tryCard.innerText(),/-28\.45/);
  assert.equal(await panel.getByText('MARK-11',{exact:true}).count(),0);
  const period=panel.getByRole('combobox',{name:'Month'});
  const previous=await period.locator('option').nth(1).getAttribute('value');
  await period.selectOption(previous);
  await page.waitForFunction(value=>company.requests.at(-1)===value,previous);
  await panel.getByRole('button',{name:'Open Accounting',exact:true}).click();
  await panel.getByRole('button',{name:'Viewing permissions',exact:true}).click();
  assert.equal(await panel.getByText('Invoice viewing allows staff to see delivery dates and open invoices.').isVisible(),true);
  await panel.getByRole('button',{name:'Manage employee permissions'}).click();
  const files=panel.getByRole('button',{name:'Files',exact:true});
  await files.focus();
  await page.evaluate(()=>dispatchEvent(new Event('wf-cloud-session-change')));
  assert.equal(await files.evaluate(node=>document.activeElement===node),true);
  await files.click();
  await page.evaluate(()=>{company.admin=false;company.files=false;dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await panel.getByRole('button',{name:'Manage employee permissions'}).count(),0);
  assert.equal(await panel.getByRole('button',{name:'Files',exact:true}).count(),0);
  assert.deepEqual(await page.evaluate(()=>company.opened),['finance','access','files']);
});

test('finance results are removed offline and delayed reads cannot survive grant loss',async t=>{
  const page=await mount(t,{viewport:{width:820,height:1120},orders:false});
  const panel=page.locator('.wf-chat-company');
  await panel.locator('[data-currency=EUR]').waitFor();
  await page.evaluate(()=>{company.delay=true;});
  await panel.getByRole('button',{name:'Refresh data'}).click();
  await page.waitForFunction(()=>company.pending.length===1);
  assert.equal(await panel.locator('[data-currency=EUR]').isVisible(),true);
  assert.equal(await panel.locator('.wf-chat-company-answer').getAttribute('aria-busy'),'true');
  assert.doesNotMatch(await panel.innerText(),/loading/i);
  await page.evaluate(()=>{company.connected=false;dispatchEvent(new Event('offline'));});
  assert.equal(await panel.getByText('Connect to the internet to read current company data.').isVisible(),true);
  assert.equal(await panel.locator('[data-currency]').count(),0);
  await page.evaluate(()=>{company.connected=true;dispatchEvent(new Event('online'));});
  await page.waitForFunction(()=>company.pending.length===2);
  await page.evaluate(()=>{
    company.finance=false;dispatchEvent(new Event('wf-account-access-change'));
    for(const complete of company.pending)complete({items:[{currency:'USD',income:'9999',expense:'0',net:'9999'}]});
  });
  assert.equal(await panel.getByText('Company data is unavailable to this account.').isVisible(),true);
  assert.equal(await panel.getByText('9999',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>company.aborts),2);
});
