'use strict';
// Real offline business shell, local demo records and the application's PDF renderer.
// Only the platform handoff and the system print dialog are simulated.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://print-fixture.test';
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const screenshot=async(page,key)=>{
  const dir=process.env.WOW_PRINT_QA;
  if(dir)await page.screenshot({path:path.join(dir,key+'-'+engine.name()+'.png'),animations:'disabled'});
};

async function fixture(t){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'ar',hasTouch:true,isMobile:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  if(process.env.WOW_PRINT_DEBUG)page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180));});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.protocol==='blob:')return route.continue();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto(origin+'/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({name:'Demo',username:'print_fixture',password:'Local-only-fixture-772'}));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    const date=WOWStatementCore.today();
    S.companies=[{id:'company',name:'شركة الاختبار',type:'external',country:'FR',city:'Paris'}];
    S.invoices=[{id:'sample',companyId:'company',companyType:'external',companyName:S.companies[0].name,
      invNo:'DEMO-101',currency:'USD',date,regDate:date,printLang:'ar',subtotalUSD:120,discountUSD:0,grandTotal:120,
      totalPaidUSD:0,remainingUSD:120,payments:[],totalCBM:0.15,totalPackets:1,
      items:[{name:'طاولة جانبية',qty:2,priceUSD:60,totalUSD:120,dimensions:'48 × 45 × 55',packets:1,cbm:0.075}]}];
    S.payments=[];
    showPage('invoices');
    const access=window.WFAccountAccess;
    window.denied=new Set(['invoices.export','payments.export']);
    window.refused=[];
    for(const name of ['can','allow']){
      const original=access[name];
      access[name]=function(key,...args){
        if(denied.has(key)){refused.push(key);return false;}
        return original.call(access,key,...args);
      };
    }
    window.receipts=[];window.dialogs=[];
    window.flutter_inappwebview={callHandler:async(handler,url,name,permission)=>{
      if(handler!=='wowPrintDocument')return false;
      const blob=await (await fetch(url)).blob();
      const bytes=new Uint8Array(await blob.arrayBuffer());
      const head=new TextDecoder().decode(bytes.slice(0,1000)),tail=new TextDecoder().decode(bytes.slice(-64));
      receipts.push({url,name,permission,contentType:blob.type,size:bytes.length,
        header:head.slice(0,5),pages:/\/Type\s*\/Pages\s*\/Count\s+[1-9]/.test(head),eof:tail.trim().endsWith('%%EOF')});
      return true;
    }};
  });
  await page.locator('#page-invoices.active .inv-card').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);
  return {page,errors};
}

async function checkPDF(page,count,permission,name){
  await page.waitForFunction(n=>receipts.length>=n||document.querySelector('#wfPrintReady[open]'),count);
  const ready=page.locator('#wfPrintReady[open] [data-wow-print]');
  if(await ready.isVisible())await ready.tap();
  await page.waitForFunction(n=>receipts.length>=n,count);
  const list=await page.evaluate(()=>receipts);
  assert.equal(list.length,count);
  const result=list.at(-1);
  assert.equal(result.permission,permission);
  assert.equal(result.name,name);
  assert.ok(result.url.startsWith('blob:'+origin+'/'));
  assert.equal(result.contentType,'application/pdf');
  assert.equal(result.header,'%PDF-');assert.ok(result.pages&&result.eof&&result.size>1000);
}

test(engine.name()+' offline print from invoice cards, invoice preview and both statement surfaces',async t=>{
  const {page,errors}=await fixture(t);
  const card=page.locator('#page-invoices.active .inv-card').first();
  await card.locator('.inv-card-hdr').tap();
  const print=card.locator('.inv-card-actions [data-wow-print="invoices.print"]');
  await print.waitFor();
  await screenshot(page,'invoice-card');
  const tray=card.locator('[data-wow-tray]');
  const layout=()=>tray.evaluate(el=>{
    const buttons=[...el.querySelectorAll('button')].filter(b=>b.offsetHeight);
    const del=el.querySelector('[onclick^="delete"]');
    return {height:el.clientHeight,scroll:el.scrollHeight,
      overflow:buttons.filter(b=>b.clientWidth+1<b.scrollWidth||b.clientHeight+1<b.scrollHeight||b.offsetHeight<44).map(b=>[b.textContent.trim(),b.clientWidth,b.scrollWidth,b.clientHeight,b.scrollHeight,b.offsetHeight]),
      last:buttons.every(b=>b.getBoundingClientRect().top<=del.getBoundingClientRect().top),
      fit:buttons.every(b=>b.clientWidth+1>=b.scrollWidth&&b.clientHeight+1>=b.scrollHeight&&b.offsetHeight>=44)};
  });
  const normal=await layout();
  assert.ok(normal.last&&normal.fit&&normal.scroll<=normal.height+1,JSON.stringify(normal));
  await page.setViewportSize({width:320,height:375});
  const compact=await layout();
  assert.ok(compact.last&&compact.fit&&compact.scroll>compact.height,JSON.stringify(compact));
  await tray.evaluate(el=>{el.scrollTop=el.scrollHeight;});
  assert.ok(await tray.evaluate(el=>el.querySelector('[onclick^="delete"]').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1));
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(async()=>{
    denied.add('invoices.print');await printSavedInvoice('sample');denied.delete('invoices.print');
  });
  assert.equal(await page.evaluate(()=>refused.includes('invoices.print')&&receipts.length===0),true);
  await print.tap();
  await checkPDF(page,1,'invoices.print','WOW-Proforma.pdf');
  const shortcut=card.locator('button[onclick^="previewSaved("]');
  const back=card.locator('.wow-face-head button:last-child');
  if(await back.isVisible())await back.tap();
  await shortcut.tap();
  const preview=page.locator('#pdfModal button[onclick="printInvoice()"]');
  await preview.waitFor();
  await screenshot(page,'invoice-preview');
  await preview.tap();await checkPDF(page,2,'invoices.print','WOW-Proforma.pdf');
  await page.evaluate(async()=>{
    denied.add('invoices.print');await printInvoice();denied.delete('invoices.print');
  });
  assert.equal(await page.evaluate(()=>receipts.length),2);
  await page.evaluate(()=>{closeModal('pdfModal');wfOpenStatement('company');});
  const statement=page.locator('#wfsa [data-action="print"]');
  await statement.waitFor();
  await screenshot(page,'statement-actions');
  await page.evaluate(()=>denied.add('payments.print'));
  await statement.evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>refused.includes('payments.print')&&receipts.length===2),true);
  await page.evaluate(()=>denied.delete('payments.print'));
  await statement.tap();
  await checkPDF(page,3,'payments.print','WOW-Statement.pdf');
  await page.locator('#wfsa [data-action="preview"]').tap();
  const statementPreview=page.locator('.wsa-previewbar [data-preview="print"]');
  await statementPreview.waitFor();
  await screenshot(page,'statement-preview');
  await statementPreview.tap();
  await checkPDF(page,4,'payments.print','WOW-Statement.pdf');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.locator('.wsa-previewbar [data-preview="close"]').tap();
  await page.locator('#wfsa [data-action="close"]').tap();
  await page.evaluate(()=>{denied.delete('invoices.export');wfShareSavedInvoice('sample');});
  const share=page.locator('#wf13Print:enabled');
  await share.waitFor();
  await screenshot(page,'invoice-share');
  await share.tap();
  await checkPDF(page,5,'invoices.print','WOW-Proforma.pdf');
  await page.evaluate(()=>closeUnifiedShareModal());

  // Browser fallback must print the prepared document, never the app shell.
  await page.evaluate(()=>{
    delete window.flutter_inappwebview;
    const proto=HTMLIFrameElement.prototype,native=Object.getOwnPropertyDescriptor(proto,'contentWindow').get;
    Object.defineProperty(proto,'contentWindow',{configurable:true,get(){
      const view=native.call(this);
      if(view)view.print=()=>{
        dialogs.push({pages:view.document.querySelectorAll('.wf-pdf-page').length,images:view.document.images.length,invoice:view.document.body.innerText.includes('DEMO-101')});
        view.dispatchEvent(new Event('afterprint'));
      };
      return view;
    }});
  });
  await page.evaluate(()=>printSavedInvoice('sample'));
  await page.waitForFunction(()=>dialogs.length>0);
  await page.evaluate(()=>wfOpenStatement('company'));
  await statement.tap();
  await page.waitForFunction(()=>dialogs.length===2);
  const state=await page.evaluate(()=>({dialogs,count:receipts.length}));
  assert.equal(state.count,5);assert.equal(state.dialogs.length,2);
  assert.ok(state.dialogs[0].invoice&&state.dialogs[0].pages>0);
  assert.ok(state.dialogs[1].images>0);
  assert.deepEqual(errors,[]);
});
