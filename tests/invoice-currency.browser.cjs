'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
for(const engine of [chromium,webkit])test('Accounting · saved currency, edit, switch, preview and save · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ar',
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/accounting/');
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.locator('#wowHomeDock').waitFor();

  await p.context().setOffline(true);
  const seed = await p.evaluate(async()=>{
    const customer={id:'a',name:'Test buyer',type:'external'};
    const invoice={id:'old',companyId:'a',companyName:customer.name,companyType:'external',currency:'EUR',
      invNo:'WA-700',date:'2026-06-18',regDate:'2026-06-18',createdAt:'2026-06-18T10:00:00Z',
      grandTotal:100,subtotalUSD:100,discountUSD:0,usdTry:30,usdEur:0.8,items:[
        {productId:'p',name:'Desk',priceUSD:50,totalUSD:100,qty:2,cbm:1,packets:1,color:'STANDARD'}
      ]};
    const product={id:'p',name:'Desk',priceA:50,priceUSD:50,type:'coffee_table',cbm:1};
    await wfWriteBatch([{store:'companies',value:customer},{store:'invoices',value:invoice},{store:'products',value:product}]);
    Object.assign(S,{companies:[customer],products:[product],invoices:[invoice],payments:[],usdEur:0.95,usdTry:45});
    updateDash();
    const home=document.querySelector('#dashRecentInv .ih-amt').textContent;
    showPage('invoices');
    const list=document.querySelector('#invListContainer .inv-card-total bdi').textContent;
    editInv('old');
    return {home,list};
  });
  assert.deepEqual(seed,{home:'€80.00',list:'€80.00'});
  const currency=p.locator('#invCurrency');
  const draft=async()=>p.evaluate(()=>({
    total:document.getElementById('sumTotal').textContent,
    table:document.getElementById('invTblTotal').textContent,
    price:S.invItems[0].priceUSD,base:S.invItems[0].totalUSD
  }));
  for(const [code,amount] of [['EUR','€80.00'],['USD','$100.00'],['TRY','₺3,000.00'],['USD','$100.00'],['EUR','€80.00']]){
    await currency.evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},code);
    assert.deepEqual(await draft(),{total:amount,table:amount,price:50,base:100});
  }
  const result=await p.evaluate(async()=>{
    const preview=previewInvoice(false);
    const info=row=>[row.currency,row.usdEur,row.usdTry,row.grandTotal];
    await saveInvoice();
    return {preview:info(preview),saved:info(await dbGet('invoices','old')),activeRates:[S.usdEur,S.usdTry]};
  });
  assert.deepEqual(result,{preview:['EUR',0.8,30,100],saved:['EUR',0.8,30,100],activeRates:[0.95,45]});
  const paid=await p.evaluate(async()=>{
    openPaymentMgmt('old');
    const field=id=>document.getElementById(id);
    field('pmNewCurrency').value='USD';onPmCurrencyChange();
    field('pmNewAmt').value='50';onPmAmtChange();
    const quote=field('pmConvResult').textContent;
    pmAcceptConversion();
    await addPaymentToInv();
    const row=(await dbGetAll('payments')).find(row=>row.invoiceId==='old');
    return {quote,original:row.originalAmount,currency:row.originalCurrency,usd:row.amountUSD,
      paid:WOWStatementCore.invoiceCurrencyAmount(row.amountUSD,S.invoices.find(inv=>inv.id==='old'))};
  });
  assert.deepEqual(paid,{quote:'$50.00 USD  =  €40.00 EUR',original:50,currency:'USD',usd:50,paid:40});
  // The reverse direction must use the accepted rate of the new receipt,
  // not the invoice's historical EUR display rate or a later market tick.
  const reverse=await p.evaluate(async()=>{
    const invoice={...S.invoices.find(inv=>inv.id==='old'),id:'usd-bill',currency:'USD',
      invNo:'WA-701',payments:[],remainingUSD:100,totalPaidUSD:0};
    await dbPut('invoices',invoice);S.invoices.push(invoice);
    openPaymentMgmt(invoice.id);
    const field=id=>document.getElementById(id);
    field('pmNewCurrency').value='EUR';onPmCurrencyChange();
    field('pmNewAmt').value='19';onPmAmtChange();
    const quote=field('pmConvResult').textContent;
    pmAcceptConversion();
    S.usdEur=0.91;
    await addPaymentToInv();
    const row=(await dbGetAll('payments')).find(row=>row.invoiceId===invoice.id);
    return {quote,original:row.originalAmount,currency:row.originalCurrency,usd:row.amountUSD,rate:row.usdEur};
  });
  assert.deepEqual(reverse,{quote:'€19.00 EUR  =  $20.00 USD',original:19,currency:'EUR',usd:20,rate:0.95});
  assert.deepEqual(errors,[]);
});
