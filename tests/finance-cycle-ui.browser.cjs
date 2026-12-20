'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const file=name=>path.resolve(__dirname,'../modules/finance',name);
const C=require(file('core.js'));
const {rowAction,tools}=require('./fixtures/payroll-actions.cjs');
test('cycle dates match the server on both boundaries, year rollover and short months',()=>{
 assert.deepEqual(C.payCycle('2026-12',10),{from:'2026-12-10',to:'2027-01-09'});
 assert.equal(C.cycleMonth('2027-01-09',10),'2026-12');
 assert.equal(C.cycleMonth('2027-01-10',10),'2027-01');
 assert.deepEqual(C.payCycle('2024-02',31),{from:'2024-02-29',to:'2024-03-30'});
 assert.equal(C.cycleMonth('2026-02-28',31),'2026-02');
 assert.throws(()=>C.payCycle('2027-01',0));
});
test('a custody transfer changes neither gross expense percentages nor net cash',()=>{
 const [flow]=C.annualCashFlow([
  {currency:'USD',month:'2026-12',inflow:'100',outflow:'100',kind:'transfer'},
  {currency:'USD',month:'2026-12',inflow:'0',outflow:'25',kind:'expense',category:'electricity'}
 ],'2026');
 assert.equal(flow.net,'-25.00');
 assert.deepEqual(flow.breakdown.map(r=>[r.category,r.categoryShare]),[['electricity',1]]);
});
for(const engine of [chromium,webkit])test(engine.name()+' payroll from contract to payslip and manual bank account',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:360,height:720},hasTouch:true,locale:'ar',timezoneId:'Europe/Istanbul'});
 p.setDefaultTimeout(5000);
 await p.route('**/*',r=>r.request().url()==='https://desk.test/'?r.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><main id="desk"></main></html>'}):r.abort());
 await p.goto('https://desk.test/');
 await p.clock.setFixedTime(new Date('2027-01-05T12:00:00Z'));
 await p.addStyleTag({path:file('styles.css')});
 await p.evaluate(()=>{
  const defs=new Map();window.WFModules={register:d=>defs.set(d.id,d)};
  const id='00000000-0000-4000-8000-000000000001';
  const rows={boxes:[{id:'main:USD',currency:'USD',balance:'300',system:true}],
   resources:[{id,name:'علي',kind:'employee',status:'active',cycleDay:10,cycleLocked:true,model:'piece',currency:'USD',rate:'12.35',box:'main:USD'},
    {id:'00000000-0000-4000-8000-000000000002',name:'سابق',kind:'employee',status:'terminated',model:'daily',currency:'TRY',rate:'250'}],
   slips:[{employee:id,name:'علي',period:'2026-12',cycleDay:10,cycleFrom:'2026-12-10',cycleTo:'2027-01-09',currency:'USD',model:'piece',eligible:true,
    base:'0',additions:'24.70',advances:'5',deductions:'0',net:'19.70',paidAmount:'0',remaining:'19.70',breakdown:{}}]};
  window.calls=[];window.writes=[];
  const api={getSession:()=>({role:'owner'}),can:()=>true,request:async(action,data)=>{
    if(action.endsWith('.list')){calls.push(data);return {items:rows[data.tab]||[],currencyCodes:['USD','SYP','TRY','EUR','SAR']};}
    writes.push({action,data});return {posted:true};
  }};
  window.enter=async(route,tab,action)=>{
   window.handle?.dispose();
   window.handle=await defs.get(route).mount({route,container:document.querySelector('#desk'),lang:'ar',api,params:{tab,action}});
  };
 });
 await p.addScriptTag({path:file('core.js')});await p.addScriptTag({path:file('workspace.js')});
 const input=name=>p.locator('dialog [name="'+name+'"]');
 const submit=async()=>{await p.locator('dialog [type=submit]').tap();await p.locator('dialog').waitFor({state:'hidden'});};
 await p.evaluate(()=>enter('payroll','slips'));
 assert.equal(await p.evaluate(()=>calls.find(c=>c.tab==='slips').period),'2026-12');
 assert.match(await p.locator('.wf-fin-cycle').innerText(),/2026-12-10.*2027-01-09/);
 await rowAction(p.locator('.wf-fin-row-actions'),'pay');await submit();
 assert.equal(await p.evaluate(()=>writes.at(-1).data.employees[0].cycleDay),10);
 await tools(p);await p.locator('[data-finance-action="piece"]').tap();
 assert.equal(await input('employee').locator('option').count(),2);
 await input('employee').selectOption({index:1});await input('quantity').fill('٢');
 assert.equal(await input('day').inputValue(),'2027-01-05');await submit();
 assert.equal(await p.evaluate(()=>writes.at(-1).data.rows[0].unit),'12.35');
 if(!await p.locator('.wf-fin-filter select[name=employee]').isVisible())await p.locator('.wf-fin-filter summary').tap();
 await p.locator('.wf-fin-filter select[name=employee]').selectOption({index:1});
 await p.locator('.wf-fin-filter [type=submit]').tap();
 await p.locator('.wf-fin-day').first().waitFor();
 assert.equal(await p.locator('.wf-fin-day').first().getAttribute('title'),'2026-12-10');
 assert.equal(await p.locator('.wf-fin-day').last().getAttribute('title'),'2027-01-09');
 await p.evaluate(()=>enter('payroll','resources'));
 await rowAction(p.locator('.wf-fin-row-actions').first(),'edit');
 assert.equal(await input('cycleDay').inputValue(),'10');assert(await input('cycleDay').isDisabled());
 await p.keyboard.press('Escape');
 await p.evaluate(()=>enter('finance','boxes'));
 await p.locator('.wf-fin-actions > .btn-p').first().tap();
 await input('name').fill('حساب بنك');await input('accountKind').selectOption('bank');
 await input('currency').selectOption('SAR');await input('opening').fill('١٢٠٫٧٥');await submit();
 const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
 for(const {action,data} of await p.evaluate(()=>writes)){
  const request=validateFinanceAction(action,data);
  if(action==='finance.resource'){
   assert.equal(request.profile.accountKind,'bank');assert.equal(request.profile.currency,'SAR');assert.equal(request.opening,'120.75');
  }
 }
});
