'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · Accounting proforma · real wait lifecycle, no false percentages or duplicate saves',async t=>{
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

 const tide=p.locator('#wfProformaTide'),preview=p.locator('.wf-invoice-primary-actions>.btn-p');
 const close=p.locator('#pdfModal.open .wf15-preview-icon.close');
 await p.evaluate(()=>{
  window.mode='fast';window.shown=0;window.started=0;
  new MutationObserver(records=>{for(const r of records)for(const el of r.addedNodes)if(el.id==='wfProformaTide')window.shown++})
   .observe(document.body,{childList:true});
  window.wfBuildPageSet=async()=>{
   window.started++;
   if(window.mode==='slow')await new Promise((resolve,reject)=>{
    window.finishFixture=()=>resolve();window.failFixture=()=>reject(new Error('controlled preview failure'));
   });
   const paper=document.createElement('div');paper.className='wf-pdf-page';paper.textContent='Fixture';
   return {pages:[paper]};
  };
 });
 await preview.tap();await p.locator('#invoicePaperWrap [data-wf-canonical]').waitFor({state:'attached'});
 await p.waitForTimeout(360);assert.equal(await p.evaluate(()=>window.shown),0);
 await close.tap();
 await p.evaluate(()=>{window.mode='slow'});
 await preview.tap();await tide.waitFor();
 assert.equal(await tide.count(),1);
 assert.doesNotMatch(await tide.textContent(),/[%٪]/);
 assert.ok(await tide.evaluate(el=>{
  const b=el.getBoundingClientRect();
  return el.getAttribute('role')==='status'&&getComputedStyle(el).pointerEvents==='none'&&
   Math.abs(b.x+b.width/2-innerWidth/2)<3&&Math.abs(b.y+b.height/2-innerHeight/2)<3;
 }));
 const pixels=()=>tide.locator('canvas').evaluate(el=>el.toDataURL());
 const before=await pixels();await p.waitForTimeout(180);
 assert.equal((await pixels())===before,engine===webkit);
 await p.evaluate(()=>finishFixture());await tide.waitFor({state:'detached'});await close.tap();
 await preview.tap();await tide.waitFor();
 await p.evaluate(()=>failFixture());await tide.waitFor({state:'detached'});
 await close.tap();
 await preview.tap();await tide.waitFor();await close.tap();await tide.waitFor({state:'detached'});
 await p.evaluate(()=>finishFixture());
 await p.waitForTimeout(380);assert.equal(await tide.count(),0);
 const save=p.locator('.wf-invoice-primary-actions>.btn-g');
 await p.evaluate(()=>{
  const write=window.wfWriteBatch;
  window.writeCount=0;
  window.wfWriteBatch=async function(operations,...args){
   if(operations.some(op=>op.store==='invoices')){
    window.writeCount++;
    await new Promise(resolve=>{window.finishWrite=resolve});
   }
   return write.call(this,operations,...args);
  };
 });
 await save.tap();await tide.waitFor();
 await save.evaluate(el=>el.click());
 assert.equal(await p.evaluate(()=>writeCount),1);
 await p.evaluate(()=>finishWrite());
 await tide.waitFor({state:'detached'});await p.locator('#page-invoices.active').waitFor();
 assert.equal(await p.evaluate(()=>writeCount),1);
 assert.deepEqual(errors,[]);
});
