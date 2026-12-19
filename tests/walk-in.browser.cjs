'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const acorn=require('acorn');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(process.env.WALK_INDEX||path.join(root,'index.html'),'utf8');
function source(name){
  let start=html.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  if(html.slice(start-6,start)==='async ')start-=6;
  return html.slice(start,acorn.parseExpressionAt(html,start,{ecmaVersion:'latest'}).end);
}
const fragment=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const styles=Array.from(html.slice(0,html.indexOf('</head>')).matchAll(/<style\b[^>]*>[\s\S]*?<\/style>|<link\s+rel="stylesheet" href="[^"]+\.css[^"]*"[^>]*>/gi),match=>match[0]).join('\n');
const form=fragment('<section class="page" id="page-select-invoice-type">','</section>').replace('class="page"','class="page active"');
const customer=fragment('<select class="fc" id="invCoSel"','</div>');
const fields=['invCountry','invProvince','invRegDate','invLoadDate','invPlate','invTruck','invNotes','sumDiscount','sumDeposit'];
const fixture='<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting" data-theme="light"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'+styles+
  '<link rel="stylesheet" href="walk-in.css"><body><main class="main" id="mainContent">'+form+'</section>'+
  '<section id="page-create-invoice" class="page"><span id="step1Badge"></span>'+customer+
  '<select hidden id="invCurrency"><option>USD</option><option>TRY</option></select><div hidden id="kdvToggleRow"><input id="kdvToggle" type="checkbox"></div>'+
  fields.map(id=>'<input hidden id="'+id+'">').join('')+'</section></main></body></html>';

test('walk-in retail shortcut keeps previews, permissions, counters and IndexedDB writes consistent',async t=>{
  const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='walk-in.invalid')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!(/\.(css|woff2?|ttf|svg|png)$/i.test(file)))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto('https://walk-in.invalid/');
  for(const file of ['account-statement-core.js','modules/business-apps/ledger.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(async()=>{
    window.db=await new Promise((resolve,reject)=>{
      const open=indexedDB.open('retail-fixture',1);
      open.onupgradeneeded=()=>{for(const name of ['invoices','companies','payments','settings'])open.result.createObjectStore(name,{keyPath:'id'});};
      open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
    });
    window.rows=(store,id)=>new Promise((resolve,reject)=>{
      const os=db.transaction(store).objectStore(store);
      const read=id?os.get(id):os.getAll();read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);
    });
    window.dbGet=rows;
    window.S={lang:'ar',companies:[],products:[],invoices:[],payments:[],settings:{nextNoRet:3000},editInvId:null,
      invType:'external',invCurrency:'TRY',invTier:'A',invPayMethod:'cash',usdTry:40,usdEur:.92,printLang:'ar',printOpts:{}};
    window.resetItems=()=>{S.invItems=[{productId:'table',name:'طاولة',qty:2,priceUSD:10,totalUSD:20,cbm:1,packets:2}];S.currentInvPayments=[];};
    resetItems();
    window.TR={en:{t_int_retail:'Retail'},ar:{t_int_retail:'داخلي مفرق'}};
    window.COUNTRY_NAMES={};window.notices=[];window.showToast=msg=>notices.push(msg);
    window.t=x=>x;window.wfEsc=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
    window.wfNewRecordId=()=>crypto.randomUUID();window.wfStatementPaymentUSD=p=>Number(p.amountUSD||0);
    window.WF_MEDIA_STORE='media';window.wfDehydrateClone=window.wfHydrateDBValue=value=>structuredClone(value);
    for(const name of ['wfStorageWriteError','qblUpdateCartUI','updateDash','scheduleInvoicePdfPreparation','wfSyncNoteTemplateState',
      'renderPrSelector','renderInvTable','updateSummary','updateKdvDisplay','selInvTier','updateSumCurrencyBadge','updateStep1Texts'])window[name]=()=>{};
    window.showPage=id=>{
      document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+id));
      if(id==='create-invoice')initCreateInv();
    };
    window.denied=new Set();
    const can=p=>!denied.has(p);
    window.WFAccountAccess={can,allow:can,hasAccounts:()=>true,prepareWrites:ops=>ops,needsInvoiceCosts:()=>false,
      assertCurrentSession(){},finalizeWrite:(op,before,after)=>after,projectRead:(store,value)=>value};
  });
  await page.addScriptTag({content:['wfCompanyCategory','wfInvoiceCategory','wfCategoryLabel','wfCategoryName','wfSelectedCategory',
    'selectInvTypeAndContinue','initCreateInv','selInvType','updateInvNumDisplay','populateCoSelect','onCoSelect','getAutoInvNo','previewInvoice','saveInvoice','wfWriteBatch',
    'wfPublishCommittedSettings','wfPublishCommittedInvoice'].map(source).join('\n')});
  await page.addScriptTag({path:path.join(root,'walk-in.js')});
  const start=page.locator('#wfWalkInStart'),choose=page.locator('#wfWalkIn');
  const state=()=>page.evaluate(async()=>({customers:await rows('companies'),sales:await rows('invoices'),payments:await rows('payments'),settings:await rows('settings')}));
  const blank={customers:[],sales:[],payments:[],settings:[]};
  const reset=()=>page.evaluate(()=>showPage('select-invoice-type'));
  async function sale(){
    await start.tap();
    assert.equal(await page.evaluate(()=>S.invItems.length),0);
    await page.evaluate(()=>resetItems());
  }
  assert.deepEqual(errors,[]);assert(await start.isVisible());
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.client-type-step-card')).every(item=>Number(getComputedStyle(item).opacity)>.95));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.WALK_SCREENSHOT){
    await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:process.env.WALK_SCREENSHOT,fullPage:true,animations:'disabled'});
  }
  await t.test('no create permission, no customer read or no invoice write blocks the first sale',async()=>{
    for(const permission of ['customers.edit','customers.view','invoices.edit']){
      await page.evaluate(p=>{denied.clear();denied.add(p);WFWalkIn.refresh();WFWalkIn.start();},permission);
      assert.equal(await start.isVisible(),false);
      assert.equal(await page.evaluate(()=>S.invType),'external');
    }
    await page.evaluate(()=>{denied.clear();WFWalkIn.refresh();});
    assert.deepEqual(await state(),blank);
  });
  await t.test('preview and cancel do not write a customer, an invoice, a counter or a payment',async()=>{
    await sale();assert.equal(await choose.getAttribute('aria-pressed'),'true');
    const preview=await page.evaluate(()=>previewInvoice(false));
    assert.equal(preview.companyType,'internal_retail');assert.equal(preview.companyName,'زبون عابر');
    assert.equal(preview.totalPaidUSD,0);assert.equal(preview.remainingUSD,20);assert.equal(preview.currency,'TRY');
    await page.evaluate(async()=>{denied.add('customers.edit');await saveInvoice();denied.clear();});
    await reset();assert.deepEqual(await state(),blank);
  });
  await t.test('two purchases share a single retail account, retain separate numbers and do not silently settle cash',async()=>{
    await sale();await page.evaluate(()=>Promise.all([saveInvoice(),saveInvoice()]));
    const first=await state();
    assert.equal(first.sales.length,1);assert.equal(first.customers.length,1);assert.equal(first.settings[0].nextNoRet,3001);
    await page.evaluate(()=>denied.add('customers.edit'));await reset();await sale();await page.evaluate(()=>saveInvoice());
    const second=await state();
    assert.deepEqual(second.customers,first.customers);
    assert.deepEqual(second.sales.map(r=>r.invNo).sort(),['b3000','b3001']);assert.equal(second.settings[0].nextNoRet,3002);
    assert.notEqual(second.sales[0].id,second.sales[1].id);
    for(const inv of second.sales){
      assert.equal(inv.companyId,first.customers[0].id);assert.equal(inv.companyType,'internal_retail');
      assert.equal(inv.grandTotal,20);assert.equal(inv.totalPaidUSD,0);assert.equal(inv.remainingUSD,20);
      assert.deepEqual(inv.payments,[]);
    }
    assert.deepEqual(second.payments,[]);
  });
  await t.test('editing, wholesale and external flows cannot trigger the shortcut',async()=>{
    const before=await state();
    await page.evaluate(()=>{S.editInvId=S.invoices[0].id;showPage('select-invoice-type');WFWalkIn.refresh();});
    assert.equal(await start.isVisible(),false);
    for(const type of ['internal_retail','internal_wholesale','external']){
      const selected=await page.evaluate(kind=>{
        S.editInvId=kind==='internal_retail'?S.invoices[0].id:null;
        S.invType=kind;showPage('create-invoice');invCoSel.value='';WFWalkIn.choose();
        return invCoSel.value;
      },type);
      assert.equal(selected,'');assert.equal(await choose.isVisible(),false);
    }
    assert.deepEqual(await state(),before);
  });
  await t.test('a concurrently created customer aborts the entire batch and leaves the draft visible',async()=>{
    const before=await state();
    await page.evaluate(()=>{S.companies=[];denied.clear();});await reset();await sale();
    await page.evaluate(()=>saveInvoice());
    assert.deepEqual(await state(),before);assert.equal(await page.evaluate(()=>S.companies.length),1);
    assert.equal(await page.evaluate(()=>S.invItems.length),1);
    assert.equal(await page.locator('#page-create-invoice').isVisible(),true);
  });
  assert.deepEqual(errors,[]);
});
