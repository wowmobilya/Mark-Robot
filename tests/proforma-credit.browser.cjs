const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const markShellPromptsSeen = require('./fixtures/seen-shell-prompts.cjs');
const root = path.resolve(__dirname, '..');

async function app(t) {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:360,height:740}, hasTouch:true, serviceWorkers:'block', reducedMotion:'reduce'});
  await markShellPromptsSeen(page);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://proforma.test') return route.abort();
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { return await route.fulfill({path:file}); }
    catch { return route.fulfill({status:404,body:''}); }
  });
  await page.goto('https://proforma.test/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  page.setDefaultTimeout(5000);
  return page;
}

const ledger=require('../modules/business-apps/ledger.js');
const core=require('../account-statement-core.js');
const customer={id:11,name:'Fixture'};
const day='2026-12-01';
const classic={id:7,invNo:'CREDIT-7',companyId:11,companyName:'Fixture',date:day,regDate:day,
  currency:'USD',usdTry:40,usdEur:.92,companyType:'external',depositDate:day,
  items:[{name:'Fixture item',qty:1,priceUSD:50,totalUSD:50,packets:1,cbm:0,weight:0}],
  subtotalUSD:50,discountUSD:10,grandTotal:40,depositUSD:5000,totalPaidUSD:5000,remainingUSD:0,payments:[]};

test('one net credit per customer, including duplicate legacy deposits, settlements and refunds',()=>{
  for(const bad of [NaN,null,undefined,'','oops',Infinity]) {
    assert.equal(ledger.balance(bad,5000,'ar').credit,false);
    assert.equal(ledger.balance(bad,5000,'ar').amountUSD,null);
  }
  const deposit={id:99,invoiceId:7,date:day,kind:'deposit',amountUSD:5000};
  const refund={id:100,invoiceId:7,date:day,amountUSD:-10};
  for(const [payments,credit] of [[[],4960],[[deposit],4960],[[deposit,refund],4950]]){
    const state={companies:[customer],invoices:[{...classic,payments,totalPaidUSD:40+credit}],payments};
    const initial=structuredClone(state);
    for(let i=0;i<3;i++){
      const summary=ledger.summary(state,day,true);
      assert.equal(summary.credit,credit);
      assert.equal(summary.received,5000);
      assert.equal(summary.due,0);
      assert.equal(core.build(state,11,{to:day}).totals.credit,credit);
    }
    assert.deepEqual(state,initial);
    state.invoices[0].grandTotal+=100;
    assert.equal(ledger.summary(state,day).credit,credit-100);
  }
  assert.equal(ledger.balance(.1+.2,.3,'ar').amountUSD,0);
  assert.equal(ledger.balance(1.005,1,'en').dueUSD,.01);
});

test('live editor, invoice cards, payment panel, actual print summary, amount in words and QR agree',async t=>{
  const page=await app(t);
  const data=await page.evaluate(({classic,customer})=>{
    setLang('ar');
    showPage('create-invoice');
    Object.assign(S,{companies:[customer],invoices:[classic],payments:[],invItems:classic.items,invCurrency:'USD',
      currentInvPayments:[],kdvEnabled:false,invTabFilter:'all',usdTry:37,usdEur:.94});
    const el=id=>document.getElementById(id);
    el('sumDiscount').value=10;
    const summary=(deposit,tax=false)=>{
      S.kdvEnabled=tax;S.settings.kdvRate=20;
      el('sumDeposit').value=deposit;
      updateSummary();
      return [el('sumBalanceLabel').textContent,el('sumRemaining').textContent];
    };
    const editor=[summary(5000),summary(40),summary(30),summary(5000,true),summary(5000)];
    renderInvList();
    const card=el('invListContainer').querySelector('.inv-card-pay-footer').textContent;
    renderPayHistory(7);
    const panel=[el('pmBalanceLabel').textContent,el('pmRemain').textContent];
    const qr=[];
    const original=renderQrHtmlSync;
    const rows=[];
    try{
      renderQrHtmlSync=value=>{qr.push(value);return '';};
      for(const lang of ['ar','en','tr','fr','ru']){
        for(const [currency,amount] of [['USD',4960],['TRY',198400],['EUR',4563.2]]){
          const inv={...classic,currency};
          qr.length=0;
          const html=buildInvoiceHTML(inv,lang);
          const doc=new DOMParser().parseFromString(html,'text/html');
          const labels=WFBusinessLedger.labels(lang);
          const upper=s=>s.toLocaleUpperCase(lang);
          const label=[...doc.querySelectorAll('span')].find(e=>upper(e.textContent.trim())===upper(labels.credit));
          rows.push({currency,lang,amount,label:labels.credit,printed:label?.nextElementSibling?.textContent,
            words:upper(doc.body.textContent).includes(upper(numberToWords(amount,currency,lang))),
            qr:qr.some(q=>q.includes(labels.credit)&&q.includes(amount.toFixed(2)))});
        }
      }
    }finally{renderQrHtmlSync=original;}
    return {editor,card,panel,rows};
  },{classic,customer});
  assert.deepEqual(data.editor.map(x=>x[1]),['$4,960.00','$0.00','$10.00','$4,952.00','$4,960.00']);
  assert.equal(data.editor[0][0],'رصيد لصالح العميل');
  assert.equal(data.editor[1][0],data.editor[2][0]);
  assert.notEqual(data.editor[2][0],data.editor[0][0]);
  assert.match(data.card,/رصيد لصالح العميل\s+\$4,960\.00/);
  assert.equal(data.panel[0],'رصيد لصالح العميل');
  assert.match(data.panel[1],/4,960\.00|٤٬٩٦٠٫٠٠/);
  for(const row of data.rows){
    assert.equal(row.printed?.slice(1).replaceAll(',',''),row.amount.toFixed(2),JSON.stringify(row));
    assert.equal(row.words,true,JSON.stringify(row));
    assert.equal(row.qr,true,JSON.stringify(row));
  }
});

test('payment edits, repeated saved previews and Excel export reconcile foreign receipts',async t=>{
  const page=await app(t);
  const result=await page.evaluate(async ({classic,customer})=>{
    setLang('ar');
    const receipt={id:101,invoiceId:7,date:classic.date,amount:200000,currency:'TRY',usdTry:40};
    const original={...classic,depositUSD:0,totalPaidUSD:0,remainingUSD:40};
    Object.assign(S,{companies:[customer],invoices:[original],payments:[],invTabFilter:'all',usdTry:37});
    const saved=invoicePaymentChange(original,receipt,null).merge(original,receipt);
    S.invoices=[saved];S.payments=[receipt];
    const reopened=invoicePaymentChange(saved,null,null).merge(saved,null);
    const snapshot=JSON.stringify(saved);
    const removed=invoicePaymentChange(saved,null,101).merge(saved,null);
    for(let i=0;i<2;i++) previewSaved(saved.id,false);
    const html=buildInvoiceHTML(_lastPreviewInv,'ar');
    const set=await wfBuildPageSet(html,saved.invNo,'ar');
    try{
      const model=wfExcelReadPageLayout(set,'ar',saved.invNo,_lastPreviewInv);
      const workbook=wfMakeExcelWorkbook(model);
      const cells=model.sheets.flatMap(sheet=>sheet.atoms);
      const roles=Object.fromEntries(cells.filter(c=>c.role).map(c=>[c.role,{formula:c.formula,value:c.value}]));
      const amounts=cells.filter(c=>c.sourceColumn===3&&c.value===5000).length;
      return {reopened,removed,roles,amounts,bytes:workbook.size,unchanged:JSON.stringify(saved)===snapshot,
        payments:_lastPreviewInv.payments.length,hasCredit:html.includes('رصيد لصالح العميل $4,960.00')};
    }finally{set.dispose();}
  },{classic,customer});
  assert.equal(result.reopened.payments.length,1);
  assert.equal(result.reopened.totalPaidUSD,5000);
  assert.equal(result.removed.remainingUSD,40);
  assert.equal(result.unchanged,true);
  assert.equal(result.payments,1);
  assert.equal(result.hasCredit,true);
  assert.ok(result.bytes>1000);
  assert.ok(result.amounts>=1);
  assert.equal(result.roles.credit.value,4960);
  assert.match(result.roles.credit.formula,/ABS\(ROUND/);
  assert.match(result.roles.balanceLabel.formula,/^IF\(.+<0,"رصيد لصالح العميل","المبلغ المستحق"\)$/);
  assert.match(result.roles.paid.formula,/SUM\(/);
});

test('saving the classic deposit and editing the invoice writes one credit to the local account',async t=>{
  const page=await app(t);
  const first=await page.evaluate(async ({customer,classic})=>{
    setLang('ar');
    const buyer={...customer,type:'external'};
    await dbPut('companies',buyer);
    S.companies=[buyer];
    showPage('create-invoice');
    selectInvTypeAndContinue('external');
    document.getElementById('invCoSel').value=String(customer.id);
    onCoSelect();
    Object.assign(S,{invItems:[{...classic.items[0],productId:31}],invCurrency:'USD',currentInvPayments:[],kdvEnabled:false,printLang:'ar',invPayMethod:'bank_transfer'});
    document.getElementById('sumDiscount').value=10;
    document.getElementById('sumDeposit').value=5000;
    await Promise.all([saveInvoice(),saveInvoice()]);
    const [inv]=await dbGetAll('invoices');
    return {id:inv?.id,credit:WFBusinessLedger.summary(S).credit,grand:inv?.grandTotal,paid:inv?.totalPaidUSD};
  },{customer,classic});
  assert.equal(first.grand,40);
  assert.equal(first.paid,5000);
  assert.equal(first.credit,4960);
  await page.evaluate(id=>{S.products=[{id:31,name:'Fixture item',priceA:85,type:'coffee_table'}];editInv(id);},first.id);
  await page.waitForFunction(()=>document.getElementById('sumDeposit').value==='5000'&&document.getElementById('invCoSel').value==='11');
  const edited=await page.evaluate(async id=>{
    document.getElementById('sumDiscount').value=5;
    await saveInvoice();
    const invoices=await dbGetAll('invoices'),payments=await dbGetAll('payments');
    previewSaved(id,true);
    return {price:invoices[0].items[0].priceUSD,method:invoices[0].payMethod,count:invoices.length,receipts:payments.length,credit:WFBusinessLedger.summary({companies:S.companies,invoices,payments}).credit};
  },first.id);
  assert.deepEqual(edited,{price:50,method:'bank_transfer',count:1,receipts:0,credit:4955});
  const summary=page.locator('.wf-preview-summary');
  await summary.evaluate(element=>{element.open=true;});
  await page.waitForFunction(()=>document.querySelector('.wf-preview-facts').textContent.includes('4,955.00'));
  assert.match(await summary.textContent(),/رصيد لصالح العميل/);
});

test('idle storage maintenance cannot overwrite a newer invoice or resurrect a deleted row',async t=>{
  const p=await app(t);
  const saved=await p.evaluate(async ({classic,customer})=>{
    await dbPut('companies',customer);
    const oldRow={...classic,companyId:customer.id};
    const live={...oldRow,discountUSD:5,grandTotal:45};
    await dbPut('invoices',live);
    S.companies=[customer];
    S.invoices=[oldRow,{...oldRow,id:8}];
    const writes=[];
    const previous=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(['companies','products','invoices','settings'].includes(this.name))writes.push(this.name);
      return previous.apply(this,args);
    };
    try{
      let idle;
      const originalIdle=window.requestIdleCallback;
      window.requestIdleCallback=fn=>{idle=fn;};
      WF_STORAGE_MAINTENANCE_SCHEDULED=false;
      wfScheduleStorageMaintenance();
      if(originalIdle)window.requestIdleCallback=originalIdle;
      else delete window.requestIdleCallback;
      await idle();
      const invoice=await dbGet('invoices',classic.id);
      return {discount:invoice.discountUSD,deleted:!(await dbGet('invoices',8)),writes};
    }finally{IDBObjectStore.prototype.put=previous;}
  },{classic,customer});
  assert.deepEqual(saved,{discount:5,deleted:true,writes:[]});
});
