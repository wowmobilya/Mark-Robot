'use strict';
const {test}=require('node:test');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']])test(engine.name()+' '+app+' keeps customer, invoice and receipt categories distinct',async()=>{
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='https://category.test')return route.abort();
   if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(root+path.sep))return route.abort();
   const source=file===path.join(root,'index.html')&&process.env.WOW_CATEGORY_HTML||file;
   try{await route.fulfill({path:source});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto('https://category.test/'+app+'/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);
  const results=await page.evaluate(()=>{
   const client={id:0,name:'Same',type:'internal_wholesale',province:'Bursa'};
   const retail={id:'ret',name:'Same',type:'internal_retail',province:'Ankara'};
   const ext={id:'ext',name:'Same',type:'external',country:'DE'};
   const bill=(id,companyId,companyType)=>({id,companyId,companyType,invNo:'A'+id,companyName:'Same',
    currency:'USD',grandTotal:100,items:[],date:'2026-01-02',regDate:'2026-01-02'});
   S.companies=[client,retail,ext];
   S.invoices=[bill('1',0,'internal_retail'),bill('2','0'),bill('3','ext','external')];
   S.payments=[{id:'p',invoiceId:'1',companyId:0,amountUSD:20,amount:20,currency:'USD',date:'2026-01-02'}];
   const records=()=>JSON.stringify([S.companies,S.invoices,S.payments]);
   const before=records();
   const labels=['external','internal_retail','internal_wholesale'].map(k=>wfCategoryLabel(k,'ar'));
   const types=S.invoices.map(inv=>wfInvoiceCategory(inv));
   const noId=wfInvoiceCategory({companyType:'internal_retail'});
   const found=WOWBusinessFilter('inv',wfCategoryLabel('internal_wholesale'))(S.invoices[1]);
   const ledger=WFBusinessLedger.summary(S,'2026-01-02',true);
   const row=ledger.rows.find(r=>r.id==='1');
   showPage('invoices');
   setInvTab('internal_wholesale');
   const cards=()=>[...document.querySelectorAll('#invListContainer .inv-card')].map(c=>c.dataset.invoiceId);
   const wholesale=cards();
   useCoInInvoice(0);
   const history=cards().sort();
   const current=document.querySelector('#invClientFilterName').textContent;
   S.invType='internal_retail';S.editInvId='1';
   populateCoSelect();
   const picker=document.getElementById('invCoSel');
   picker.value='0';onCoSelect();
   const saved=picker.selectedOptions[0]?.text;
   const type=wfSelectedCategory(client);
   S.editInvId=null;populateCoSelect();
   const fresh=[...picker.options].map(o=>o.value);
   openPaymentMgmt('1');
   const payment=document.querySelector('#payMgmtCompany').textContent;
   return {labels,types,noId,found,wholesale,history,current,saved,type,fresh,payment,unchanged:before===records(),
    receipt:ledger.receipts?.[0]?.companyType,category:row?.companyType,received:ledger.received,due:ledger.due,
    ret:wfCategoryLabel('internal_retail'),whl:wfCategoryLabel('internal_wholesale')};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(results.labels,['خارجي','داخلي مفرق','داخلي جملة']);
  assert.deepEqual(results.types,['internal_retail','internal_wholesale','external']);
  assert.equal(results.noId,'internal_retail');
  assert.equal(results.found,true);
  assert.deepEqual(results.wholesale,['2']);
  assert.deepEqual(results.history,['1','2']);
  assert.ok(results.current.includes(results.whl));
  assert.ok(results.saved.includes(results.ret));
  assert.equal(results.type,'internal_retail');
  assert.ok(results.fresh.includes('ret')&&!results.fresh.includes('0')&&!results.fresh.includes('ext'));
  assert.ok(results.payment.includes(results.ret));
  assert.equal(results.receipt,'internal_retail');
  assert.equal(results.category,'internal_retail');
  assert.equal(results.received,20);
  assert.equal(results.due,280);
  assert.equal(results.unchanged,true);
 }finally{await browser.close();}
});
