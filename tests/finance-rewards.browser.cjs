'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const {rowAction,tools}=require('./fixtures/payroll-actions.cjs');
const root=path.resolve(__dirname,'..');
const C=require('../modules/finance/core.js');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

// Load the accounting shell and its real CSS. Keep every request local, including test writes.
for(const engine of [chromium,webkit])test(engine.name()+' WOW payroll links, consent, privacy and salary-only settlement',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,serviceWorkers:'block',timezoneId:'Europe/Istanbul',locale:'ar'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://desk.test')return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(p);await p.goto('https://desk.test/accounting/');
 await p.locator('#mkWork').waitFor({timeout:20000});await p.locator('#wfStartupCover').waitFor({state:'hidden',timeout:20000});
 await p.evaluate(async ids=>{
  await WFFinanceEntry.loadCore();
  window.WFFinanceEntry={provide(mount){window.stageFinance=mount;}};
  const people=ids.slice(0,2).map((id,i)=>({id,name:'سليم',kind:'employee',status:'active',currency:'TRY',rate:'100',model:'monthly',version:3,
   notes:'Keep me',box:'main:TRY',cycleDay:5,cycleLocked:true,rewardAccountId:i?null:ids[2]}));
  const rows={resources:people,boxes:[{id:'main:TRY',currency:'TRY',system:true},{id:'main:USD',currency:'USD',system:true}],
   slips:people.map(e=>({employee:e.id,name:e.name,period:'2026-12',cycleDay:5,currency:'TRY',model:'monthly',base:'100',eligible:true,
    additions:'0',advances:'0',deductions:'0',paidAmount:'0',net:'100',remaining:'100'}))};
  const requests=people.map((e,i)=>({accountId:ids[i+2],claimId:ids[i+4],employee:i?null:e.id,name:'طلب سليم',points:500,amountUsd:i?20:25,requestedAt:'2026-12-15T16:00:00Z'}));
  window.writes=[];
  window.enter=async({tab,lang,role,paid=false,mixed=false})=>{
   window.handle?.dispose();
   const area=document.getElementById('page-payroll');
   document.querySelectorAll('.page.active').forEach(e=>e.classList.remove('active'));
   area.dir=document.body.dir=document.documentElement.dir=lang==='ar'?'rtl':'ltr';area.classList.add('active');
   const api={getSession:()=>({role,userId:role==='self'?ids[2]:ids[6]}),can:op=>role!=='viewer'||op==='payroll.view',request:async(action,data)=>{
    if(action==='payroll.list'){
     const items=structuredClone(rows[data.tab]||[]);
     if(paid&&data.tab==='slips')items.forEach((r,i)=>Object.assign(r,{paid:true,frozen:true,payment:ids[6],paidAmount:'100',remaining:'0',currency:i?'EUR':'TRY'},
      mixed&&i?{rewardTry:2000}:{rewardUsd:i?20:25}));
     const pending=structuredClone(requests);
     if(mixed&&!paid){
      if(data.tab==='slips')Object.assign(items[0],{currency:'USD',box:'main:USD'});
      delete pending[0].amountUsd;
      Object.assign(pending[0],{currency:'TRY',amountTry:2000,points:100});
      pending[1].currency='USD';
      // Neither ambiguous nor unknown currencies may be offered for payment.
      pending.push({...pending[0],claimId:ids[7],amountUsd:50},{...pending[1],claimId:ids[8],currency:'EUR'});
     }
     return {items,currencyCodes:['SAR'],rewardRequests:paid?[]:pending};
    }
    writes.push({action,data});return {posted:true};
   }};
   window.handle=await stageFinance({route:'payroll',container:area.querySelector('.wf-ops-body'),lang,api,params:{tab}});
  };
 },Array.from({length:9},(_,i)=>uuid(i+1)));
 await p.addScriptTag({path:path.join(root,'modules/finance/workspace.js')});
 const enter=(role='owner',tab='slips',lang='ar',paid=false,mixed=false)=>p.evaluate(opts=>enter(opts),{role,tab,lang,paid,mixed});
 const dlg=p.locator('.wf-fin-dialog'),cards=p.locator('.wf-fin-reward'),actions=p.locator('.wf-fin-row-actions');
 const submit=dlg.locator('[type=submit]'),pay=()=>rowAction(actions.first(),'pay'),reward=dlg.locator('input[name^=reward_]');
 const send=async()=>{await submit.tap();await dlg.waitFor({state:'hidden'});return p.evaluate(()=>writes.at(-1).data);};
 const capture=async(el,name)=>{
  if(process.env.WOW_REWARD_TEST_DIR&&engine===chromium){
   if(!name.endsWith('confirm'))await el.evaluate(e=>e.scrollIntoView({block:'end',behavior:'instant'}));
   await el.screenshot({path:path.join(process.env.WOW_REWARD_TEST_DIR,'payroll-'+name+'.png')});
  }
 };
 for(const [width,lang,theme] of [[320,'ar','light'],[390,'tr','dark'],[820,'fr','dark'],[1366,'ru','light'],[1280,'en','dark']]){
  await p.setViewportSize({width,height:800});
  await p.emulateMedia({reducedMotion:theme==='dark'?'reduce':'no-preference'});
  await p.evaluate(v=>document.documentElement.dataset.theme=v,theme);
  await enter('owner','slips',lang);
  assert.equal(await cards.count(),2);
  const list=p.locator('.wf-fin-rewards');
  assert(await list.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(lang==='ar'||lang==='en')await capture(list,lang);
  await pay();await dlg.waitFor();
  assert.equal(await reward.count(),1);assert.equal(await reward.isChecked(),false);
  assert(await dlg.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert((await dlg.locator('.wf-fin-reward-choice').boundingBox()).height>=44);
  await reward.focus();await p.keyboard.press('Space');assert(await reward.isChecked());
  if(lang==='ar'||lang==='en')await capture(dlg,lang+'-confirm');
  await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
 }
 await p.setViewportSize({width:360,height:740});await enter();
 const link=cards.last().locator('button');
 await link.tap();const select=dlg.locator('[name=employee]'),confirm=dlg.locator('[name=confirmLink]');
 assert.equal(await select.inputValue(),'');assert(await confirm.isDisabled());
 await select.selectOption(uuid(2));await confirm.check();await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>writes.length),0);
 await link.tap();await select.selectOption(uuid(2));await confirm.check();
 const linked=await send();
 assert.equal(linked.id,uuid(2));assert.equal(linked.profile.rewardAccountId,uuid(4));assert.equal(linked.version,3);
 assert.equal(linked.profile.notes,'Keep me');assert.equal(linked.profile.cycleDay,5);
 await enter('owner','resources');await rowAction(actions.first(),'edit');
 const account=dlg.locator('select[name=rewardAccountId]');
 assert.equal(await account.inputValue(),uuid(3));assert.equal((await send()).profile.rewardAccountId,uuid(3));
 await rowAction(actions.last(),'edit');await account.selectOption(uuid(4));
 assert.equal((await send()).profile.rewardAccountId,uuid(4));
 await enter('editor','resources');await rowAction(actions.first(),'edit');
 assert.equal(await account.count(),0);assert(!Object.hasOwn((await send()).profile,'rewardAccountId'));
 await enter('self');await pay();await dlg.waitFor();assert.equal(await reward.count(),0);await p.keyboard.press('Escape');
 await enter('viewer');assert.equal(await cards.count(),0);
 assert.doesNotMatch(await p.locator('.wf-fin-table thead').textContent(),/USD/);
 assert.doesNotMatch(await p.locator('.wf-fin').innerText(),/طلب سليم/);
 await enter('editor');assert.equal(await cards.count(),2);assert.equal(await link.count(),0);
 await p.locator('.wf-fin-actions').getByRole('button',{name:C.t('ar','hideAmounts'),exact:true}).tap();
 assert.doesNotMatch(await cards.first().innerText(),/USD|500|٥٠٠/);
 await enter();await pay();
 const amount=dlg.locator('[name=amount]'),day=dlg.locator('[name=day]');
 await reward.check();await amount.fill('50');assert(await amount.evaluate(e=>!e.checkValidity()));
 await reward.uncheck();assert(await amount.evaluate(e=>e.checkValidity()));
 const partial=(await send()).employees[0];
 assert.equal(partial.amount,'50');assert(!Object.hasOwn(partial,'rewardClaimId'));assert(!Object.hasOwn(partial,'rewardUsd'));
 await pay();await reward.check();const today=await day.inputValue();
 await day.fill('2020-01-01');assert(await day.evaluate(e=>!e.checkValidity()));
 await day.fill(today);const full=(await send()).employees[0];
 assert.equal(full.rewardClaimId,uuid(5));assert.equal(full.rewardUsd,25);assert.equal(full.box,'main:TRY');
 await tools(p);await p.locator('.wf-fin-actions').getByText(C.t('ar','payAll'),{exact:true}).tap();
 assert.equal(await reward.count(),1);await reward.check();
 const group=(await send()).employees;
 assert.equal(group.length,2);assert.equal(group[0].rewardUsd,25);assert(!Object.hasOwn(group[1],'rewardUsd'));
 await enter('owner','slips','en',false,true);
 assert.equal(await cards.count(),2);
 assert.match(await cards.first().innerText(),/2,000 TRY/);
 assert.match(await cards.last().innerText(),/20 USD/);
 await pay();await dlg.waitFor();
 assert.equal(await reward.isChecked(),false);
 assert.match(await dlg.innerText(),/main TRY cashbox/);
 await reward.check();
 const lira=(await send()).employees[0];
 assert.equal(lira.rewardClaimId,uuid(5));assert.equal(lira.rewardTry,2000);
 assert(!Object.hasOwn(lira,'rewardUsd'));assert.equal(lira.box,'main:USD');assert.equal(lira.expected,'100.00');
 await enter('owner','slips','ar',true);
 assert.equal(await actions.first().locator('button').count(),1);
 await actions.first().locator('button').first().tap();assert.match(await dlg.innerText(),/USD/);assert.match(await dlg.innerText(),/TRY/);
 await p.keyboard.press('Escape');
 await enter('owner','slips','en',true);
 await p.evaluate(()=>{
  Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' AndroidBusiness/1'});
  window.flutter_inappwebview={callHandler:async()=>{window.printed=document.querySelector('.wf-fin-print-frame').contentDocument.body.textContent;return true;}};
  URL.createObjectURL=blob=>{blob.text().then(text=>window.exported=text);return 'blob:fixture';};
  HTMLAnchorElement.prototype.click=()=>{};
 });
 const action=label=>p.locator('.wf-fin-actions').getByRole('button',{name:label,exact:true}).tap();
 const outputs=async()=>{
  await p.evaluate(()=>{window.exported=null;window.printed=null;});
  await tools(p);await action(C.t('en','csv'));await action('Print / PDF');await submit.tap();
  await p.waitForFunction(()=>window.exported&&window.printed);
  return p.evaluate(()=>[window.exported,window.printed]);
 };
 for(const masked of [false,true]){
  if(masked)await action(C.t('en','hideAmounts'));
  const totals=await p.locator('.wf-fin-summary').innerText();
  const table=await p.locator('.wf-fin-table').textContent();
  assert.match(table,/WOW reward \(USD\)/);
  assert.match(totals,masked?/••••/:/45 USD/);
  if(!masked){assert.match(totals,/100 TRY/);assert.match(totals,/100 EUR/);assert.match(table,/25 USD/);}
  const [csv,print]=await outputs();
  assert.match(csv,/WOW reward \(USD\)/);assert.match(print,/WOW reward \(USD\)/);
  assert.match(csv,masked?/"••••"$/ : /"45"$/);
  assert.match(print,masked?/Total WOW rewards · ••••/:/Total WOW rewards · 45 USD/);
  if(masked){
   assert.doesNotMatch(table+totals+print,/\b(25|20|45) USD/);
   assert.doesNotMatch(csv,/"(25|20|45)"/);
  }else{
   assert.match(csv,/"TRY".*"25"/);assert.match(csv,/"EUR".*"20"/);
   assert.match(csv,/"Total WOW rewards".*"USD".*"45"/);assert.doesNotMatch(print,/45 (EUR|TRY)/);
  }
 }
 await enter('owner','slips','en',true,true);
 assert.equal(await actions.last().locator('button').count(),1);
 await actions.last().locator('button').first().tap();
 assert.match(await dlg.innerText(),/2,000 TRY/);assert.match(await dlg.innerText(),/100 EUR/);
 await p.keyboard.press('Escape');
 for(const masked of [false,true]){
  if(masked)await action(C.t('en','hideAmounts'));
  const totals=await p.locator('.wf-fin-summary').innerText();
  const table=await p.locator('.wf-fin-table').textContent();
  assert.match(table,/WOW reward \(TRY\)/);assert.match(table,/WOW reward \(USD\)/);
  const [csv,print]=await outputs();
  if(masked){
   assert.doesNotMatch(table+totals+print,/\b(25 USD|2,?000 TRY)/);
   assert.doesNotMatch(csv,/"(25|2000)"/);
   assert.match(print,/Total WOW rewards · •••• \+ ••••/);
  }else{
   assert.match(totals,/25 USD \+ 2,000 TRY/);
   assert.match(print,/Total WOW rewards · 25 USD \+ 2,000 TRY/);
   assert.match(csv,/"Total WOW rewards".*"USD".*"25"/);
   assert.match(csv,/"Total WOW rewards".*"TRY".*"2000"/);
  }
 }
 const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
 for(const {action,data} of await p.evaluate(()=>writes)){
  const normalized=validateFinanceAction(action,data);
  if(data.employees)for(const key of ['rewardClaimId','rewardUsd','rewardTry']){
   assert.equal(normalized.employees[0][key],data.employees[0][key]);
  }
  else assert.equal(normalized.profile.rewardAccountId,data.profile.rewardAccountId);
 }
 assert.deepEqual(errors,[]);
});
