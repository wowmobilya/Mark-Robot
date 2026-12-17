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
    // WebKit also routes in-memory files. Let the browser resolve its own blob.
    if (url.protocol === 'blob:') return route.continue();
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

const customer={id:11,name:'Fixture'};
const day='2026-12-01';
const classic={id:7,invNo:'CREDIT-7',companyId:11,companyName:'Fixture',date:day,regDate:day,
  currency:'USD',usdTry:40,usdEur:.92,companyType:'external',depositDate:day,
  items:[{name:'Fixture item',qty:1,priceUSD:50,totalUSD:50,packets:1,cbm:0,weight:0}],
  subtotalUSD:50,discountUSD:10,grandTotal:40,depositUSD:5000,totalPaidUSD:5000,remainingUSD:0,payments:[]};
// Test only local fixtures. Intercept the handoff before any network activity.
async function customerPage(t){
  const page=await app(t);
  await page.evaluate(({classic,customer})=>{
    window.handOff=[];
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(this.hostname==='wa.me'){
        window.handOff.push({to:this.pathname,body:new URL(this.href).searchParams.get('text'),query:[...new URL(this.href).searchParams.keys()],policy:this.referrerPolicy});
      }else if(this.download)window.handOff.push({name:this.download});
      else click.call(this);
    };
    setLang('ar');
    S.companies=['+90 555 000 11 11','٠٠٩٠ (٥٥٥) ٠٠٠-٢٢٢٢','05550000000','','+90 5550000000?text=BAD'].map((phone,i)=>({...customer,phone,id:customer.id+i,type:'external'}));
    S.invoices=[{...classic,companyId:12,printLang:'ar',invNo:'Q-7 & B=2',notes:'private-note'}];
    S.coTabFilter='all';showPage('companies');renderCo();
    window.forceFiles=share=>{
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>share});
      Object.defineProperty(navigator,'share',{configurable:true,value:share?async data=>window.handOff.push({files:data.files.map(f=>f.name)}):undefined});
    };
  },{classic,customer});
  return page;
}
test('customer WhatsApp uses an exact ID and rejects malformed, changed and unauthorized recipients',async t=>{
  const page=await customerPage(t);
  const btn=id=>page.locator('[data-wf-statement-client="'+id+'"]').locator('..').locator('.wf-wa-action');
  const hit=id=>btn(id).evaluate(el=>el.click());
  assert.equal(await btn(14).count(),0);
  await hit(12);
  await hit(13);await hit(15);
  await page.evaluate(()=>{S.companies[1].phone='+905550003333';});
  await hit(12);
  await page.evaluate(()=>{WFAccountAccess.can=key=>key!=='communications.export';});
  await hit(11);
  await page.evaluate(()=>renderCo());
  assert.equal(await page.locator('#coGrid .wf-wa-action').count(),0);
  assert.deepEqual(await page.evaluate(()=>handOff),[{to:'/905550002222',body:'',query:['text'],policy:'no-referrer'}]);
});
test('pro forma separates WhatsApp from PDF sharing and supports a local PDF without Web Share',async t=>{
  const page=await customerPage(t);
  const panel=page.locator('#wfUnifiedShareOverlay');
  await page.evaluate(()=>{
    forceFiles(false);
    createInvoicePdfFile=async()=>new File(['x'.repeat(1800)],'Invoice.pdf',{type:'application/pdf'});
    wfShareSavedInvoice(7);
  });
  const target=panel.locator('.wf-wa-action');
  await target.waitFor();
  assert.match(await target.textContent(),/905550002222/);
  await target.tap();
  let log=await page.evaluate(()=>handOff);
  assert.equal(log.length,1);
  assert.equal(log[0].to,'/905550002222');
  assert.match(log[0].body,/Q-7 & B=2$/);
  assert.doesNotMatch(log[0].body,/private-note|Fixture/);
  assert.deepEqual(log[0].query,['text']);
  await panel.locator('#wf13PdfOriginal').tap();
  assert.deepEqual(await page.evaluate(()=>handOff[1]),{name:'Invoice.pdf'});
  await page.evaluate(()=>{S.invoices[0].companyId=11;});
  await target.tap();
  assert.equal(await page.evaluate(()=>handOff.length),2);
  await page.evaluate(()=>{closeUnifiedShareModal();forceFiles(true);wfShareSavedInvoice(7);});
  await panel.locator('#wf13PdfOriginal').tap();
  assert.deepEqual(await page.evaluate(()=>handOff[2]),{files:['Invoice.pdf']});
});
test('draft pro forma retains the selected customer and blocks stale handoffs after switching account',async t=>{
  const page=await customerPage(t);
  const selected=await page.evaluate(items=>{
    showPage('create-invoice');selectInvTypeAndContinue('external');
    document.getElementById('invCoSel').value='11';onCoSelect();
    Object.assign(S,{invItems:items,invCurrency:'USD',currentInvPayments:[],kdvEnabled:false,printLang:'ar'});
    const draft=previewInvoice(false);
    openUnifiedShareModal();
    return draft.companyId;
  },classic.items);
  assert.equal(selected,11);
  const button=page.locator('#wfUnifiedShareOverlay .wf-wa-action');
  assert.match(await button.textContent(),/905550001111/);
  await page.evaluate(()=>{WFAccountAccess.actor=()=>({id:'other'});});
  await button.tap();
  assert.equal(await page.evaluate(()=>handOff.length),0);
});

test('mobile file sheet hands off actual proforma PDF and workbook bytes only on explicit taps',async t=>{
  const page=await customerPage(t);
  page.setDefaultTimeout(30000);
  await page.evaluate(()=>{
    forceFiles(false);
    window.WFBusinessApp='accounting';
    Object.defineProperty(navigator,'userAgent',{configurable:true,value:navigator.userAgent+' BusinessShare/1'});
    window.flutter_inappwebview={callHandler:async(method,url,name,permission)=>{
      const blob=await (await fetch(url)).blob();
      const magic=Array.from(new Uint8Array(await blob.slice(0,4).arrayBuffer()));
      handOff.push({method,permission,name,magic,size:blob.size});
      return true;
    }};
    wfShareSavedInvoice(7);
  });
  const panel=page.locator('#wfUnifiedShareOverlay');
  for(const [i,kind] of ['PdfOriginal','PdfReview','ExcelOriginal','ExcelReview'].entries()){
    if(i)await page.evaluate(()=>wfShareSavedInvoice(7));
    const target=panel.locator('#wf13'+kind);
    await target.tap();
    await page.waitForFunction(n=>handOff.length>n||document.querySelector('#wf13ExcelState')?.textContent.includes('جاهز')&&!navigator.userActivation?.isActive,i);
    if(await page.evaluate(()=>handOff.length)===i)await target.tap();
    await panel.waitFor({state:'hidden'});
    const log=await page.evaluate(()=>handOff);
    assert.equal(log.length,i+1);
    const item=log[i];
    assert.equal(item.method,'wowShareDocument');
    assert.equal(item.permission,'invoices.export');
    assert.equal(item.name.includes('_REVIEW.'),kind.endsWith('Review'));
    assert.ok(item.size>1000);
    assert.deepEqual(item.magic,i<2?[37,80,68,70]:[80,75,3,4]);
  }
});
test('cancelling a share never saves a copy and unsupported workbooks require explicit download',async t=>{
  const page=await customerPage(t);
  await page.evaluate(()=>{
    forceFiles(true);
    createInvoicePdfFile=async()=>new File(['x'.repeat(1800)],'Invoice.pdf',{type:'application/pdf'});
    createInvoiceExcelFile=async()=>new File(['x'.repeat(1800)],'Invoice.xlsx',{type:WF_EXCEL_MIME});
    Object.defineProperty(navigator,'canShare',{value:({files})=>files[0].name.endsWith('.pdf')});
    Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('Cancelled','AbortError')}});
    wfShareSavedInvoice(7);
  });
  await page.locator('#wf13PdfOriginal').tap();
  await page.locator('#wf13ExcelOriginal').tap();
  assert.deepEqual(await page.evaluate(()=>handOff),[]);
  assert.equal(await page.locator('[data-delivery=download]').getAttribute('aria-pressed'),'true');
  await page.locator('#wf13ExcelOriginal').tap();
  assert.deepEqual(await page.evaluate(()=>handOff),[{name:'Invoice.xlsx'}]);
});
