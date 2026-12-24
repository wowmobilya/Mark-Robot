'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · cash history follows the selected leg including reversals',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block',locale:'ar',reducedMotion:engine===webkit?'reduce':'no-preference'});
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

 await p.locator('#page-cashboxes .cash-statement').waitFor({state:'attached'});
 await p.evaluate(async()=>{
   const {makeEntry}=await import('/cashboxes.mjs');
   const pair=makeEntry({type:'transfer',amount:'250',currency:'USD',target:'TRY',received:'8500',note:'تحويل إلى صندوق الليرة'},'pair','2026-12-21');
   const undo={...pair,id:'cashbox-entry/reverse',date:'2026-12-22',note:'عكس التحويل السابق',legs:pair.legs.map(leg=>({...leg,units:-leg.units}))};
   const entries=[
     pair,undo,
     makeEntry({type:'receipt',amount:'1250.75',currency:'USD',note:'دفعة عن طلبية طاولات'},'cash','2026-12-24'),
     makeEntry({type:'expense',amount:'80',currency:'USD',note:'تكلفة شحن الطلبية'},'cost','2026-12-23'),
     {id:'cashbox-entry/zero',type:'opening',date:'2026-12-18',note:'رصيد بداية الفترة',legs:[{currency:'USD',units:0}]},
     makeEntry({type:'expense',amount:'27',currency:'EUR',note:'<b>abc</b> '.repeat(12)},'long','2026-12-15'),
   ];
   const payments=[
     {id:'refund',date:'2026-12-20',receiptType:'cash',amount:-30,currency:'USD',note:'ردّ جزء من الدفعة'},
     {id:'card',date:'2026-12-20',receiptType:'card',amount:10,currency:'USD'}
   ];
   const read=window.wfReadRaw;
   window.wfReadRaw=async(store,method,id)=>{
     if(store==='settings'&&method==='getAllKeys')return entries.map(r=>r.id);
     if(store==='settings'&&method==='get'&&String(id).startsWith('cashbox-entry/'))return entries.find(r=>r.id===id);
     if(method==='getAll'&&store==='payments')return payments;
     if(method==='getAll'&&store==='invoices')return [];
     return read(store,method,id);
   };
   showPage('cashboxes');
 });
 await p.context().setOffline(true);
 const box=p.locator('#page-cashboxes.active .cashboxes'), list=box.locator('ol.cash-statement');
 const rows=list.locator('.cash-line'), currency=box.locator('[name=currency]');
 const amounts=()=>rows.evaluateAll(items=>items.map(el=>[el.dataset.flow,el.querySelector('.cash-value').textContent]));
 await rows.first().waitFor();
 assert.deepEqual(await amounts(),[['out','−8,500.00 TRY'],['in','+8,500.00 TRY']]);
 await currency.selectOption('USD');
 await rows.nth(5).waitFor();
 assert.deepEqual(await amounts(),[['in','+1,250.75 USD'],['out','−80.00 USD'],['in','+250.00 USD'],['out','−250.00 USD'],['out','−30.00 USD'],['neutral','0.00 USD']]);
 assert.match(await box.locator('.cashbox-overview output').innerText(),/1,140.75/);
 for(const width of [320,390,780,1280]){
   await p.setViewportSize({width,height:910});
   await p.evaluate(()=>document.fonts.ready);
   assert.ok(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&Array.from(el.querySelectorAll('.cash-change,.cash-value')).every(n=>n.scrollWidth<=n.clientWidth+1)));
   if(width===780&&process.env.CASH_PREVIEW&&engine===chromium){
     await list.scrollIntoViewIfNeeded();
     await list.screenshot({path:process.env.CASH_PREVIEW,animations:'disabled'});
   }
 }
 for(const theme of ['light','dark']){
   await p.evaluate(theme=>{if(S.theme!==theme)toggleTheme()},theme);
   const colors=await rows.locator('.cash-value').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color));
   assert.equal(colors[0],colors[2]);assert.equal(colors[1],colors[3]);assert.equal(new Set(colors).size,3);
 }
 await currency.selectOption('EUR');
 await list.locator('summary').tap();
 assert.equal(await list.locator('small').innerText(),'<b>abc</b> '.repeat(12));
 assert.equal(await list.locator('small b').count(),0);
 await currency.selectOption('SYP');
 await p.waitForFunction(()=>document.querySelector('ol.cash-statement')?.textContent.includes('لا توجد'));
 assert.equal(await rows.count(),0);
 assert.deepEqual(errors,[]);
});
