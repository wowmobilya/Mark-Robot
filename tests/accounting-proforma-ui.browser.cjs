'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · Accounting proforma · RTL editor, print controls, close, back and save offline',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const p=await browser.newPage({hasTouch:true,viewport:{width:820,height:950},serviceWorkers:'block',locale:'ar',reducedMotion:engine===webkit?'reduce':'no-preference'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(12000);
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://workspace.test')return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(p);
 await p.goto('https://workspace.test/accounting/');
 await p.locator('#mkWork').waitFor();await p.locator('#wfStartupCover').waitFor({state:'hidden'});
 await p.evaluate(()=>document.fonts.ready);
 const snap=async label=>{
  if(!process.env.WF_PROFORMA_SHOTS)return;
  await p.screenshot({path:path.join(process.env.WF_PROFORMA_SHOTS,engine.name()+'-'+label+'.png'),animations:'disabled'});
 };
 await p.evaluate(()=>showPage('select-invoice-type'));
 await p.locator('#page-select-invoice-type.active').waitFor();
 await snap('820-invoice-types');
 await p.context().setOffline(true);
await p.evaluate(async()=>{
 const customer={id:'a',name:'شركة الأفق للتجارة',type:'external',country:'تركيا',city:'إسطنبول',buyerName:'مشترٍ تجريبي'};
 const invoice={id:'old',companyId:'a',companyName:customer.name,companyType:'external',currency:'USD',
  invNo:'WA-700',date:'2026-06-18',regDate:'2026-06-18',loadDate:'2026-07-02',createdAt:'2026-06-18T10:00:00Z',
  grandTotal:100,subtotalUSD:100,discountUSD:0,usdTry:30,usdEur:0.8,items:[
  {productId:'p',name:'طاولة قهوة خشبية',priceUSD:50,totalUSD:100,qty:2,cbm:1,packets:1,color:'STANDARD'}]};
 const product={id:'p',name:'طاولة قهوة خشبية',priceA:50,priceUSD:50,type:'coffee_table',cbm:1};
 await wfWriteBatch([{store:'companies',value:customer},{store:'invoices',value:invoice},{store:'products',value:product}]);
 Object.assign(S,{companies:[customer],products:[product],invoices:[invoice],payments:[],usdEur:0.95,usdTry:45});
 showPage('invoices');editInv('old');
});
await p.locator('#page-create-invoice.active').waitFor();await p.waitForTimeout(250);

 const rootPage=p.locator('#page-create-invoice.active'),preview=rootPage.locator('.wf-invoice-primary-actions>.btn-p');
 const loading=rootPage.locator('#invLoadDate'),save=rootPage.locator('.wf-invoice-primary-actions>.btn-g');
 const review=rootPage.locator('#wfProformaReview');
 const date=(n)=>review.locator('.wf-pf-days button').nth(n);
 const stored=()=>p.evaluate(async()=>(await dbGet('invoices','old')).loadDate);
 const contrast=el=>{
  const css=getComputedStyle(el);
  const light=c=>{
   const vals=c.startsWith('color(srgb')?c.slice(11,-1).split(' ').map(Number):c.match(/[0-9.]+/g).map(n=>Number(n)/255);
   const [r,g,b]=vals.map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
   return r*.2126+g*.7152+b*.0722;
  };
  const a=light(css.color),b=light(css.backgroundColor);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 };
 await review.waitFor();
 for(const width of [320,360,390,712,820,1280]){
  await p.setViewportSize({width,height:width<400?844:990});
  await p.evaluate(()=>document.fonts.ready);
  assert.ok(await rootPage.evaluate(el=>document.documentElement.scrollWidth<=innerWidth+1&&
   [...el.querySelectorAll('.wf-invoice-primary-actions,.wf-invoice-context,.inv-builder,#wfInvoiceEssentials .fg,#mkInvoiceSchedule .fg,#wfProformaReview button')].filter(e=>e.offsetWidth)
    .every(e=>e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1)),String(width));
  const box=await rootPage.locator('.wf-invoice-primary-actions :is(button.btn,#shareMainBtn)').evaluateAll(els=>els.map(el=>{
   const rect=el.getBoundingClientRect(),icon=el.querySelector('svg').getBoundingClientRect();
   return rect.height>=44&&rect.width>=44&&icon.left>=rect.left&&icon.right<=rect.right&&icon.top>=rect.top&&icon.bottom<=rect.bottom;
  }));
  assert.deepEqual(box,[true,true,true],String(width));
  assert.ok(await preview.evaluate(contrast)>=4.5,'preview '+width);
  if([360,712,820,1280].includes(width))await snap(width+'-invoice-edit');
 }
 await p.setViewportSize({width:712,height:920});
 const options=rootPage.locator('.wf-invoice-option').first();
 await options.locator('summary').tap();
 assert.equal(await options.getAttribute('open'),'');
 await options.locator('summary').tap();
 assert.equal(await options.getAttribute('open'),null);
 const details=rootPage.locator('#invStep1>.inv-step-hdr');
 await details.tap();assert.equal(await review.isVisible(),false);
 await details.tap();await review.waitFor();
 const notes=rootPage.locator('#invNotes');
 await rootPage.locator('.wf-invoice-option').last().locator('summary').tap();
 await notes.fill('ملاحظة تجريبية غير محفوظة');
 await date(1).tap();assert.equal(await loading.inputValue(),'2026-07-03');
 assert.equal(await date(1).getAttribute('aria-pressed'),'true');
 assert.equal(await stored(),'2026-07-02');
 await preview.tap();await p.locator('#pdfModal.open').waitFor();
 await p.locator('#pdfModal.open button[onclick*="openPrintOptionsModal"]').tap();
 const print=p.locator('#printOptionsModal.open'),defaultLayout=print.locator('#wfInvoiceLayout button:disabled');
 await defaultLayout.waitFor();
 for(const theme of ['light','dark']){
  await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
  assert.ok(await defaultLayout.evaluate(contrast)>=4.5,'default layout '+theme);
  await snap('712-print-'+theme);
 }
 await p.evaluate(()=>document.documentElement.dataset.theme='light');
 await p.evaluate(()=>goBack());await print.waitFor({state:'detached'});
 assert.ok(await p.locator('#pdfModal.open').isVisible());
 await p.evaluate(()=>goBack());await p.locator('#pdfModal.open').waitFor({state:'detached'});
 assert.equal(await loading.inputValue(),'2026-07-03');
 assert.equal(await p.evaluate(()=>S.invItems[0].qty),2);
 await preview.tap();await p.locator('#pdfModal.open').waitFor();
 await p.locator('#pdfModal.open button[onclick*="openPrintOptionsModal"]').tap();
 await print.waitFor();
 await p.evaluate(()=>history.back());await print.waitFor({state:'detached'});
 assert.ok(await p.locator('#pdfModal.open').isVisible());
 await p.evaluate(()=>history.back());await p.locator('#pdfModal.open').waitFor({state:'detached'});
 assert.equal(await loading.inputValue(),'2026-07-03');
 assert.equal(await p.evaluate(()=>S.invItems[0].qty),2);
 await rootPage.locator('.sct-back-btn').tap();
 await p.locator('#wfDraftKeep').tap();
 await p.locator('#wfDraftReturn').waitFor({state:'detached'});
 assert.equal(await notes.inputValue(),'ملاحظة تجريبية غير محفوظة');
 assert.equal(await loading.inputValue(),'2026-07-03');
 await rootPage.locator('.sct-back-btn').tap();
 await p.locator('#wfDraftLeave').tap();
 await p.locator('#page-invoices.active').waitFor();
 assert.equal(await stored(),'2026-07-02');
 await p.evaluate(()=>editInv('old'));
 await date(2).tap();assert.equal(await loading.inputValue(),'2026-07-18');
 await save.tap();
 await p.waitForFunction(async()=>(await dbGet('invoices','old'))?.loadDate==='2026-07-18');
 assert.equal(await p.evaluate(async()=>(await dbGet('invoices','old')).grandTotal),100);
 assert.deepEqual(errors,[]);
});
