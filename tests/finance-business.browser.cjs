'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');

for(const engine of [chromium,webkit])test(engine.name()+' accounting workflows, decimal pay, revoked access and isolated print',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:340,height:680},hasTouch:true,userAgent:'Fixture AndroidBusiness/1'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
 await p.route('**/*',r=>r.request().url()==='https://desk.test/'?r.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><title>واو للمحاسبة</title><body><main id="desk"></main></body></html>'}):r.abort());
 await p.goto('https://desk.test/');
 const file=f=>path.resolve(__dirname,'../modules/finance',f);
 await p.addStyleTag({path:file('styles.css')});
 await p.evaluate(()=>{
  const defs=new Map();window.WFModules={register:d=>defs.set(d.id,d)};
  window.writes=[];window.receipts=[];window.denied='';
  const rows={
   boxes:[{id:'main:USD',currency:'USD',system:true},{id:'main:TRY',currency:'TRY',system:true},{id:'00000000-0000-4000-8000-000000000003',currency:'USD',name:'عهدة مسؤول الإنتاج'}],
   resources:[{id:'00000000-0000-4000-8000-000000000001',name:'علي',kind:'employee',model:'piece',currency:'USD',rate:'12.35',box:'main:USD'},
    {id:'00000000-0000-4000-8000-000000000002',name:'آية',kind:'employee',model:'daily',currency:'TRY',rate:'250',box:'main:TRY'},
    {id:'00000000-0000-4000-8000-000000000005',name:'المورّد',kind:'vendor'},{id:'00000000-0000-4000-8000-000000000004',name:'إيجار',kind:'category',direction:'expense'}],
   slips:[{employee:'00000000-0000-4000-8000-000000000001',name:'علي',period:'2026-12',currency:'USD',model:'piece',eligible:true,
    base:'0',additions:'123.50',advances:'20',deductions:'0',net:'103.50',paidAmount:'10',remaining:'93.50',
    breakdown:{piece:{quantity:'10',amount:'123.50',count:2}}}]
  };
  const api={getSession:()=>({role:'owner'}),can:key=>key!==window.denied,request:async(action,data)=>{
   if(action.endsWith('.list'))return {items:rows[data.tab]||[]};
   writes.push({action,data});return {posted:true};
  }};
  window.flutter_inappwebview={callHandler:async(name,route)=>{
   const frame=document.querySelector('iframe.wf-fin-print-frame');
   receipts.push([name,route,frame.dataset.paper,frame.contentDocument.documentElement.dir,frame.contentDocument.body.textContent]);return true;
  }};
  window.enter=async(route,tab,action)=>{
   window.handle?.dispose();
   window.handle=await defs.get(route).mount({route,container:document.querySelector('#desk'),lang:'ar',api,params:{tab,action}});
  };
 });
 await p.addScriptTag({path:file('core.js')});await p.addScriptTag({path:file('workspace.js')});
 const field=k=>p.locator('dialog [name="'+k+'"]'),submit=p.locator('dialog [type=submit]');
 const save=async()=>{await submit.tap();await p.locator('dialog').waitFor({state:'hidden'});};
 await p.evaluate(()=>enter('payroll','attendance','piece'));
 await field('employee').selectOption('00000000-0000-4000-8000-000000000001');await field('quantity').fill('٢٫٥');
 assert.match(await p.locator('.wf-fin-total').innerText(),/30.88|٣٠٫٨٨/);
 await field('unit').fill('1.2345');await save();
 assert.deepEqual(await p.evaluate(()=>[writes[0].action,writes[0].data.rows[0].quantity,writes[0].data.rows[0].unit]),['payroll.attendance','2.5','1.2345']);
 await p.evaluate(()=>enter('payroll','attendance','piece'));
 await field('employee').selectOption('00000000-0000-4000-8000-000000000002');await field('quantity').fill('5');
 assert.equal(await field('unit').evaluate(e=>e.required),true);
 await field('kind').selectOption('advance');
 assert.deepEqual(await field('box').locator('option').evaluateAll(ops=>ops.map(o=>o.value)),['','main:TRY']);
 await field('amount').fill('57.20');await save();
 assert.deepEqual(await p.evaluate(()=>{const r=writes[1].data.rows[0];return [r.kind,r.quantity,r.unit,r.amount,r.box];}),['advance','0',null,'57.20','main:TRY']);
 await p.evaluate(()=>enter('finance','ledger','purchase'));
 await field('party').selectOption({index:1});await field('amount').fill('٨٠');await field('description').fill('خشب');
 await save();
 assert.deepEqual(await p.evaluate(()=>[writes[2].data.party.type,writes[2].data.kind,writes[2].data.amount]),['vendor','expense','80']);
 await p.evaluate(()=>enter('finance','ledger','operating'));
 await field('amount').fill('90');await field('description').fill('المعمل');await field('category').selectOption('00000000-0000-4000-8000-000000000004');
 await p.evaluate(()=>window.denied='finance.edit');await submit.tap();
 assert.equal(await p.evaluate(()=>writes.length),3);
 await p.evaluate(()=>window.denied='');await save();
 assert.equal(await p.evaluate(()=>writes[3].data.category),'00000000-0000-4000-8000-000000000004');
 await p.evaluate(()=>enter('finance','ledger','custody'));
 await field('toBox').selectOption('00000000-0000-4000-8000-000000000003');await field('amount').fill('130');await save();
 assert.deepEqual(await p.evaluate(()=>[writes[4].action,writes[4].data.toBox]),['finance.transfer','00000000-0000-4000-8000-000000000003']);
 await p.evaluate(()=>enter('payroll','slips'));
 await require('./fixtures/payroll-actions.cjs').rowAction(p.locator('.wf-fin-row-actions'),'slip');
 const print=p.getByRole('dialog').getByText(/PDF/);
 await p.evaluate(()=>window.denied='payroll.print');await print.tap();
 assert.equal(await p.evaluate(()=>receipts.length),0);
 await p.evaluate(()=>window.denied='');await print.tap();
 await p.waitForFunction(()=>receipts.length===1);
 const printed=await p.evaluate(()=>receipts[0]);
 assert.deepEqual(printed.slice(0,4),['businessPrint','payroll','A4','rtl']);
 assert.match(printed[4],/عدد القطع/);assert.match(printed[4],/10|١٠/);assert.match(printed[4],/علي/);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
 for(const {action,data} of await p.evaluate(()=>writes))assert.doesNotThrow(()=>validateFinanceAction(action,data),action);
 assert.deepEqual(errors,[]);
});
