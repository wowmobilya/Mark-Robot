'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test(engine.name()+' payroll creates employees on a page with draft-safe back navigation',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,isMobile:true,serviceWorkers:'block',
  timezoneId:'Europe/Istanbul',locale:'ar',reducedMotion:engine===webkit?'reduce':'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://desk.test')return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(p);await p.goto('https://desk.test/accounting/');
 await p.locator('#mkWork').waitFor({timeout:25000});await p.locator('#wfStartupCover').waitFor({state:'hidden',timeout:25000});
 const account='00000000-0000-4000-8000-000000000001';
 await p.evaluate(async()=>{
  await WFFinanceEntry.loadCore();
  window.WFFinanceEntry={provide(mount){window.stageFinance=mount;}};
 });
 await p.addScriptTag({path:path.join(root,'modules/finance/workspace.js')});
 await p.evaluate(async account=>{
  window.writes=[];
  history.replaceState({page:'payroll'},'','#payroll');
  const area=document.getElementById('page-payroll');
  document.documentElement.classList.add('wf-section-mode');
  document.querySelectorAll('.page.active').forEach(e=>e.classList.remove('active'));
  area.dir=document.body.dir=document.documentElement.dir='rtl';area.classList.add('active');
  const api={getSession:()=>({role:'owner'}),can:()=>true,subscribeConnection:fn=>{window.connection=fn;},request:async(action,data)=>{
   if(action==='payroll.list')return {items:data.tab==='boxes'?['USD','TRY'].map(currency=>({id:'main:'+currency,currency,name:currency,active:true})):[],
    currencyCodes:['USD','TRY','SYP','EUR','SAR'],pieceworkAccounts:[{name:'رامي ياسين',accountId:account}]};
   writes.push({action,data});
   if(window.failSave)throw Error('CONFLICT');
   return {posted:true};
  }};
  window.handle=await stageFinance({route:'payroll',container:area.querySelector('.wf-ops-body'),lang:'ar',api,params:{tab:'resources'}});
 },account);
 const page=p.locator('.wf-staff-create'),open=p.locator('.wf-fin-actions [data-pay-action=employee]');
 const field=name=>page.locator('[name='+name+']'),save=page.locator('[type=submit]');
 const shot=async label=>{
  if(process.env.WOW_EMPLOYEE_SHOTS)await p.screenshot({animations:'disabled',path:path.join(process.env.WOW_EMPLOYEE_SHOTS,engine.name()+'-'+label+'.png')});
 };
 const layout=async()=>assert.deepEqual(await page.evaluate(el=>[el,...el.querySelectorAll('label,button,section,footer')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>n.className)),[]);
 await open.tap();await page.waitFor();
 assert.equal(await p.locator('dialog[open]').count(),0);
 assert.equal(await page.locator('.wf-staff-block').count(),5);
 assert.ok(await page.locator('.wf-staff-photo-editor').isVisible());
 await field('name').fill('رامي ياسين');
 await shot('320-entry');await layout();
 await page.locator('[data-production-back]').tap();
 const notice=page.locator('.wf-staff-discard');
 await notice.waitFor();await notice.locator('button').first().tap();
 assert.equal(await field('name').inputValue(),'رامي ياسين');
 await p.evaluate(()=>connection({online:true}));
 assert.equal(await field('name').inputValue(),'رامي ياسين');
 await field('model').selectOption('piece');
 await field('currency').selectOption('TRY');
 assert.deepEqual(await field('box').locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['','main:TRY']);
 await field('box').selectOption('main:TRY');
 await field('rewardAccountId').selectOption(account);
 await field('selfPiecework').selectOption('custom');
 await field('sectionName').fill('التجميع');
 await field('unitName').fill('خزانة');
 await field('rate').fill('٢٥٫٥٠');
 await p.evaluate(()=>document.documentElement.dataset.theme='dark');
 await field('selfPiecework').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await shot('320-section');await layout();
 await p.setViewportSize({width:1280,height:900});
 await p.evaluate(()=>{document.documentElement.dataset.theme='light';window.scrollTo({top:0,behavior:'instant'});});
 await shot('desktop');await layout();
 await p.setViewportSize({width:360,height:740});
 await p.evaluate(()=>window.failSave=true);
 await save.tap();await page.locator('[role=alert]:not([hidden])').filter({hasText:/./}).first().waitFor();
 assert.equal(await field('name').inputValue(),'رامي ياسين');
 await p.evaluate(()=>window.failSave=false);
 await save.tap();await page.waitFor({state:'hidden'});
 const writes=await p.evaluate(()=>window.writes);
 assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
 const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
 const result=validateFinanceAction(writes[0].action,writes[0].data);
 assert.equal(writes[0].action,'payroll.employee');
 assert.deepEqual([result.profile.name,result.profile.selfPiecework,result.profile.rate,result.profile.box,result.profile.unitName],
   ['رامي ياسين','custom','25.50','main:TRY','خزانة']);
 await open.tap();await field('name').fill('مسودة');
 await p.evaluate(()=>history.back());await notice.waitFor();
 await notice.locator('button').first().tap();
 assert.equal(await field('name').inputValue(),'مسودة');
 await p.keyboard.press('Escape');await notice.waitFor();
 await notice.locator('button').last().tap();await page.waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>writes.length),2);
 await open.tap();await p.evaluate(()=>history.back());await page.waitFor({state:'hidden'});
 assert.ok(await open.isVisible());
 assert.deepEqual(errors,[]);
});
