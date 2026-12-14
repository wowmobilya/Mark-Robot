'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const planner=require('../purchase-planner-core.js');
const follow=require('../procurement-followup-core.js');
const supplier='00000000-0000-4000-8000-000000000005';
function sample(){
 const orders=['desk','chair','cancel','copy','duplicate','multiple'].map(id=>planner.prepareOrder({
  id,orderNumber:id==='copy'?'PO-duplicate':'PO-'+id,createdAt:'2025-01-01T03:00:00Z',
  supplier:{name:id==='multiple'?'مصنع':'الخشب'},currency:'TRY',
  lines:[{name:'مكتب',productId:9,quantity:5,unitPrice:id==='chair'?null:7.25}]
 }));
 return follow.mergeChange({id:'main',procurementOrders:{version:1,orders}},
  {orderId:'cancel',expectedRevision:0,event:{type:'cancel',id:'stop',at:'2025-02-01T11:30:00Z'}});
}
for(const engine of [chromium,webkit])test(engine.name()+' links only authorized supplier orders and keeps party on edit and offline reports',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:340,height:710},hasTouch:true,userAgent:'AndroidBusiness/1'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 await p.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><body><main id="desk"></main></body></html>'}));
 await p.goto('https://desk.test/');
 const file=f=>path.resolve(__dirname,'..',f);
 await p.addStyleTag({path:file('modules/finance/styles.css')});
 await p.evaluate(({settings,supplier})=>{
  const defs=new Map();window.WFModules={register:def=>defs.set(def.id,def)};
  window.denied='';window.reads=0;window.writes=[];window.confirmed=[];window.exports=[];window.printed=[];
  window.WFOperations={state:()=>{reads++;return {settings};}};
  window.WFAccountAccess={canRoute:()=>true};
  window.flutter_inappwebview={callHandler:async()=>{printed.push(document.querySelector('.wf-fin-print-frame').contentDocument.body.textContent);return true;}};
  URL.createObjectURL=blob=>{blob.text().then(text=>window.exports.push(text));return 'blob:fixture';};
  HTMLAnchorElement.prototype.click=()=>{};
  const rows={
   boxes:[{id:'main:USD',currency:'USD',system:true},{id:'main:TRY',currency:'TRY',system:true}],
   resources:[{id:supplier,name:'الخشب',kind:'vendor'},...['1','2'].map(id=>({id,name:'مصنع',kind:'vendor'}))],
   ledger:[{id:'00000000-0000-4000-8000-000000000006',scope:'finance',box:'main:USD',amount:'-17.01',
    day:'2025-01-05',kind:'expense',description:'دفعة',currency:'USD',party:{id:supplier,type:'vendor'}}]
  };
  const api={getSession:()=>({role:'owner'}),can:key=>key!==denied,request:async(action,data)=>{
   if(action.endsWith('.list')){
    confirmed.push([data.tab,data.limit]);
    if(data.tab==='ledger'&&data.limit!==100)throw Error('OFFLINE_CACHE_MISS');
    if(data.tab==='ledger'&&window.revokeExport)window.denied='finance.export';
    return {items:rows[data.tab]||[]};
   }
   writes.push({action,data});return {posted:true};
  }};
  window.enter=async action=>{
   window.handle?.dispose();window.handle=await defs.get('finance').mount({route:'finance',
    container:document.querySelector('#desk'),lang:'ar',api,params:{tab:'ledger',action}});
  };
  window.missing=()=>{rows.resources=[];};
  window.cancelOrder=()=>{settings=WFProcurementFollowupCore.mergeChange(settings,
   {orderId:'chair',expectedRevision:0,event:{type:'cancel',id:'cancel-chair',at:'2025-03-01T00:00:00Z'}});};
 },{settings:sample(),supplier});
 for(const name of ['account-statement-core','purchase-planner-core','procurement-followup-core','modules/finance/core','modules/finance/workspace'])
  await p.addScriptTag({path:file(name+'.js')});
 const field=k=>p.locator('dialog [name="'+k+'"]'),submit=p.locator('dialog [type=submit]');
 const save=async()=>{await submit.tap();await p.locator('dialog').waitFor({state:'hidden'});};
 await p.evaluate(()=>{window.denied='purchasing.view';return enter('purchase');});
 assert.equal(await field('purchaseOrder').count(),0);assert.equal(await p.evaluate(()=>reads),0);
 await p.evaluate(()=>{window.denied='';return enter('purchase');});
 assert.deepEqual(await field('purchaseOrder').locator('option').evaluateAll(options=>options.map(o=>o.value)),['','chair','desk']);
 await field('reference').fill('original');
 await field('amount').fill('22');
 await field('purchaseOrder').selectOption('chair');
 assert.match(await p.locator('.wf-fin-total').innerText(),/أسعار غير مكتملة/);
 await field('purchaseOrder').selectOption('desk');
 assert.match(await p.locator('.wf-fin-total').innerText(),/٣٦٫٢٥|36.25/);
 assert.equal(await field('amount').inputValue(),'');
 assert.equal(await field('currency').inputValue(),'TRY');
 assert.equal(await field('reference').inputValue(),'PO-desk');
 await field('purchaseOrder').selectOption('');assert.equal(await field('reference').inputValue(),'original');
 assert.equal(await field('amount').inputValue(),'22');
 await field('purchaseOrder').selectOption('chair');await field('box').selectOption('main:TRY');
 await field('amount').fill('16');await p.evaluate(()=>cancelOrder());await submit.tap();
 assert.equal(await p.evaluate(()=>writes.length),0);
 await field('purchaseOrder').selectOption('desk');await field('box').selectOption('main:TRY');
 assert.equal(await field('amount').inputValue(),'');
 await field('amount').fill('10');
 await p.evaluate(()=>window.denied='purchasing.view');await submit.tap();
 assert.equal(await p.evaluate(()=>writes.length),0);
 await p.evaluate(()=>window.denied='');await save();
 const purchase=await p.evaluate(()=>writes[0].data);
 assert.equal(purchase.purchaseOrder,undefined);
 assert.deepEqual([purchase.reference,purchase.party.id,purchase.amount,purchase.currency],['PO-desk',supplier,'10','TRY']);
 const edit=p.locator('.wf-fin-row-actions').getByText('تعديل',{exact:true});
 await edit.tap();assert.equal(JSON.parse(await field('party').inputValue()).id,supplier);
 await field('note').fill('وصل');await save();
 assert.equal(await p.evaluate(()=>writes[1].data.party.id),supplier);
 await p.context().setOffline(true);
 const csv=p.locator('.wf-fin-actions').getByText(/CSV/);
 await csv.tap();await p.waitForFunction(()=>window.exports.length===1);
 assert.match(await p.evaluate(()=>window.exports[0]),/الخشب/);
 await p.evaluate(()=>window.revokeExport=true);await csv.tap();
 assert.equal(await p.evaluate(()=>denied),'finance.export');assert.equal(await p.evaluate(()=>window.exports.length),1);
 await p.evaluate(()=>{window.revokeExport=false;window.denied='';});
 await p.locator('.wf-fin-actions').getByText(/PDF/).tap();await save();
 await p.waitForFunction(()=>printed.length===1);
 assert.match(await p.evaluate(()=>printed[0]),/الخشب/);
 const resources=await p.evaluate(()=>confirmed.filter(([tab])=>tab==='resources'));
 assert.ok(resources.length>0&&resources.every(([,limit])=>limit===100));
 await p.evaluate(()=>{missing();return enter();});await edit.tap();await save();
 assert.equal(await p.evaluate(()=>writes[2].data.party.id),supplier);
 const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
 for(const {action,data} of await p.evaluate(()=>writes))assert.doesNotThrow(()=>validateFinanceAction(action,data));
 assert.deepEqual(errors,[]);
});
