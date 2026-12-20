'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const source=name=>path.join(__dirname,'..','modules','finance',name);
for(const engine of [chromium,webkit])test(engine.name()+' finance touch, deferred reads and reconnect',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:360,height:680},locale:'ar',hasTouch:true,reducedMotion:engine===webkit?'reduce':'no-preference'});
 p.setDefaultTimeout(4000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url()==='https://desk.test/'?r.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><body><main id="desk"></main></body></html>'}):r.abort());
 await p.goto('https://desk.test/');await p.addStyleTag({path:source('styles.css')});
 await p.evaluate(()=>{
  const modules=new Map();window.WFModules={register:d=>modules.set(d.id,d)};
  window.reset=()=>{window.pending=[];window.calls=[];window.writes=[];window.hold='';window.fault='';};
  reset();
  const rows={boxes:[{id:'main:USD',currency:'USD',system:true,balance:'25'}],
   resources:[{id:'vendor',kind:'vendor',name:'Vendor'},{id:'cat',kind:'category',name:'Rent',direction:'expense'},
    {id:'emp',kind:'employee',name:'Worker',status:'active',model:'daily',rate:'25',currency:'USD',cycleDay:10}],
   ledger:[{id:'row',scope:'finance',box:'main:USD',amount:'-10.00',kind:'expense',day:'2026-12-10',description:'Previous',currency:'USD',attachments:['asset']}],
   legacy:[{table:'suppliers',sourceId:'old',id:'123',name:'Old'}]};
  const api={can:()=>true,getSession:()=>({role:'owner'}),getConnection:()=>({online:false}),
   subscribeConnection:callback=>{window.connection=callback;},subscribeReceipts:callback=>{window.receipt=callback;},
   request:async(action,data)=>{
    const key=action.endsWith('.list')?data.tab:action;
    calls.push(key);
    if(hold===key)await new Promise(resolve=>pending.push(resolve));
    if(fault===key)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
    if(action.endsWith('.list'))return {items:rows[data.tab]||[]};
    if(key==='finance.attachment')return {file:{mime:'image/png',data:'AQ==',name:'file'}};
    if(key.endsWith('.legacy.detail'))return {record:{name:'Old'}};
    writes.push({action,data});return {posted:true};
   }};
  window.release=()=>{window.hold='';pending.splice(0).forEach(resolve=>resolve());};
  window.enter=async(route,tab)=>{window.handle?.dispose();reset();window.handle=await modules.get(route).mount({route,lang:'ar',params:{tab},api,container:document.querySelector('#desk')});};
 });
 for(const file of ['core.js','workspace.js'])await p.addScriptTag({path:source(file)});
 const open=(route,tab)=>p.evaluate(([r,s])=>enter(r,s),[route,tab]);
 const dialog=p.locator('dialog[open],.wf-staff-create'),buttons=p.locator('.wf-fin-actions > button');
 const close=async()=>{await dialog.locator('header > button').tap();await dialog.waitFor({state:'hidden'});};
 await t.test('a cancelled attachment or archived row cannot replace a new draft',async()=>{
  for(const [tab,key] of [['ledger','finance.attachment'],['legacy','finance.legacy.detail']]){
   await open('finance',tab);await p.evaluate(k=>window.hold=k,key);
   const actions=p.locator('.wf-fin-row-actions button');
   await (tab==='ledger'?actions.last():actions.first()).tap();
   await p.waitForFunction(()=>pending.length===1);
   if(await dialog.count())await close();
   if(tab==='legacy')await p.locator('[data-desk-group=treasuryDesk]').tap();
   await buttons.first().tap();
   const edit=dialog.locator(tab==='ledger'?'[name=description]':'[name=name]').first();
   await edit.fill('Draft entered during a slow read');
   await p.evaluate(async()=>{release();await new Promise(requestAnimationFrame);});
   assert.equal(await edit.count(),1);assert.equal(await edit.inputValue(),'Draft entered during a slow read');
   await close();
  }
 });
 await t.test('reconnecting does not clear unsubmitted search or lose keyboard focus',async()=>{
  await open('finance','ledger');await p.context().setOffline(true);
  await p.locator('.wf-fin-filter summary').tap();
  const search=p.locator('.wf-fin-filter [name=search]');await search.fill('Typed');
  await p.evaluate(()=>window.calls=[]);await p.context().setOffline(false);
  await p.evaluate(()=>connection({online:true}));await p.waitForFunction(()=>calls.includes('ledger'));
  assert.equal(await search.inputValue(),'Typed');assert.ok(await search.evaluate(el=>document.activeElement===el));
 });
 await t.test('failed filter cannot leave old records under a new query',async()=>{
  await open('finance','ledger');await p.locator('.wf-fin-filter summary').tap();
  await p.locator('.wf-fin-filter [name=search]').fill('Changed query');
  await p.evaluate(()=>window.fault='ledger');await p.locator('.wf-fin-filter [type=submit]').tap();
  await p.waitForFunction(()=>document.querySelector('.wf-fin-status').textContent.includes('NETWORK'));
  assert.equal(await p.locator('.wf-fin-body tbody tr').count(),0);
 });
 await t.test('rapid refresh is coalesced and last quick operation wins while loading',async()=>{
  await open('finance','boxes');
  await p.evaluate(()=>{window.hold='ledger';document.querySelector('[data-finance-action=purchase]').click();});
  await p.waitForFunction(()=>pending.length===1);
  await p.evaluate(()=>{
   const refresh=[...document.querySelectorAll('.wf-fin-actions > button')].find(el=>el.textContent===WFFinanceCore.t('ar','refresh'));
   for(let i=0;i<6;i++)refresh.click();
   document.querySelector('[data-finance-action=operating]').click();
  });
  await p.evaluate(()=>release());
  assert.equal(await p.evaluate(()=>calls.filter(k=>k==='ledger').length),1);
  await dialog.waitFor();assert.equal(await dialog.locator('[name=category]').getAttribute('required'),'');
  await close();
 });
 await t.test('repeated submit and a late write do not hide a second form',async()=>{
  await open('finance','ledger');await p.evaluate(()=>window.hold='finance.transaction');
  await buttons.first().tap();await dialog.locator('[name=amount]').fill('18');
  await dialog.locator('[name=description]').fill('First');await dialog.locator('form').evaluate(f=>{for(let i=0;i<8;i++)f.requestSubmit();});
  await p.waitForFunction(()=>pending.length===1);await close();
  await buttons.nth(1).tap();const description=dialog.locator('[name=description]');await description.fill('Second');
  await p.evaluate(()=>release());await p.waitForFunction(()=>writes.length===1);
  assert.equal(await description.inputValue(),'Second');await close();
  await p.waitForFunction(()=>calls.filter(k=>k==='ledger').length===2);
  assert.equal(await p.evaluate(()=>writes.length),1);
 });
 await t.test('touch all 23 desk tabs offline, restore connection with forms open and close immediately',async()=>{
  const sections={
   finance:[['treasuryDesk',['boxes','ledger','quotes']],['salesDesk',['resources','customers','invoices','barcodes']],['reviewDesk',['reports','statement','audit','legacy']]],
   payroll:[['wagesDesk',['slips','attendance','resources']],['reviewDesk',['ledger','statement','audit','legacy']]],
   metals:[['metalsDesk',['holdings','quotes','ledger']],['reviewDesk',['audit','legacy']]]
  };
  const operations={
   'finance.boxes':[0,2],'finance.ledger':[0,1,2],'finance.quotes':[0,1],'finance.resources':[0,1],
   'finance.barcodes':[0],'finance.reports':[0],'payroll.attendance':['الحضور','حضور جماعي'],'payroll.resources':['إضافة موظف'],
   'metals.holdings':[0,1,2],'metals.quotes':[0,1],'metals.ledger':[0,1]
  };
  let visited=0,opened=0;
  for(const [route,groups] of Object.entries(sections)){
   await p.context().setOffline(true);await open(route,groups[0][1][0]);
   for(const [group,tabs] of groups){
    await p.locator('[data-desk-group='+group+']').tap();
    for(const [i,tab] of tabs.entries()){
     await p.locator('.wf-fin-tabs button').nth(i).tap();
     await p.waitForFunction(name=>document.querySelector('[data-finance-desk]').dataset.financeTab===name,tab);
     visited++;
     for(const action of operations[route+'.'+tab]||[]){
      if(route==='payroll'&&action==='حضور جماعي'){
       // Reconnection repaints the toolbar after the previous dialog closes.
       await p.waitForFunction(()=>calls.filter(key=>key==='attendance').length>=2&&
        document.querySelector('.wf-fin-body').getAttribute('aria-busy')==='false');
       assert.equal(await p.locator('[data-fin-tools]').getAttribute('aria-expanded'),'false');
       await require('./fixtures/payroll-actions.cjs').tools(p);
      }
      // Production sections open a page and can precede the attendance dialogs.
      const trigger=typeof action==='string'?buttons.and(p.getByRole('button',{name:action,exact:true})):buttons.nth(action);
      await trigger.tap();await dialog.waitFor();
      if(route==='payroll'&&tab==='resources')assert.equal(await dialog.evaluate(el=>el.matches('section.wf-staff-create')),true);
      await p.context().setOffline(false);
      await p.evaluate(()=>connection({online:true}));
      await close();opened++;
      await p.context().setOffline(true);await p.evaluate(()=>connection({online:false}));
     }
     assert.equal(await dialog.count(),0);
     assert.equal(await p.evaluate(()=>writes.length),0);
    }
   }
  }
  await p.context().setOffline(false);
  assert.equal(visited,23);assert.equal(opened,21);
 });
 assert.deepEqual(errors,[]);
});
