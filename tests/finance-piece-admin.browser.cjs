'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

// Load the accounting shell and its real CSS. Keep every request local, including test writes.
for(const engine of [chromium,webkit])test(engine.name()+' owner-managed piecework sections, linking and historical records',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,serviceWorkers:'block',timezoneId:'Europe/Istanbul',locale:'ar'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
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
  const people=['أحمد','علي','مي','رنا','سالم'].map((name,i)=>({id:ids[i],name,kind:'employee',status:'active',active:i!==4,currency:'USD',
   model:'piece',rate:'6.25',version:i+2,cycleDay:1,rewardAccountId:i===0?null:ids[i+5],
   selfPiecework:[null,'cnc','paint','custom','custom'][i],...(i>=3?{sectionName:'التجميع',unitName:'صندوق'}:{})}));
  const accounts=people.map((e,i)=>({accountId:ids[5+i],name:e.name,employee:i===0?null:e.id}));
  people[3].teamLeaderId=people[4].teamLeaderId=people[3].id;
  const member={...people[3],name:'فادي',id:ids[17],rewardAccountId:ids[18],version:8};
  people.push(member);accounts.push({accountId:member.rewardAccountId,name:member.name,employee:member.id});
  people[1].fields={model:'optional',photo:true,materials:'optional',note:'required',extra:[{label:'الطول',type:'number',required:true}]};
  const entry={id:ids[10],employee:ids[1],name:'علي',selfPiecework:'cnc',day:'2026-12-03',kind:'piece',quantity:'3.000',unit:'5.25',value:'15.75',currency:'USD',version:1,note:'سجل سابق'};
  const paint={...entry,id:ids[13],employee:ids[2],name:'مي',selfPiecework:'paint',productId:'008',productName:'خزانة 808',
   productVersion:ids[14],materials:['خشب بلوط','ورنيش مقترح'],materialsUsed:[
    {name:'دولغو',kgPerPiece:'0.125',totalKg:'0.375'},{name:'صون كات',kgPerPiece:'0.001',totalKg:'0.003'}]};
  const rows={resources:people,boxes:[],attendance:[
   {...entry,productName:'طاولة 606',productId:606,productVersion:ids[15],materials:['خشب زان','MDF'],
    extraValues:[{label:'الطول',type:'number',value:'160.5'},{label:'التشطيب',type:'text',value:'خشب مطفي'}]},
   {...entry,id:ids[11],employee:ids[3],name:'رنا',selfPiecework:'custom',sectionName:'قسم سابق',unitName:'خزانة',teamLeaderId:ids[3],
    materialsUsed:[{name:'لاصق',kgPerPiece:'0.05',totalKg:'0.15'}]},paint,
   {...paint,id:ids[16],materialsUsed:Array.from({length:30},(_,i)=>({name:'مادة '+(i+1),kgPerPiece:'999999.999',totalKg:'2999999.997'}))}]};
  window.writes=[];window.teamQueries=[];
  window.enter=async({tab,lang,role,legacy})=>{
   window.handle?.dispose();
   history.replaceState({page:'payroll'},'','#payroll');
   const area=document.getElementById('page-payroll');
   document.querySelectorAll('.page.active').forEach(e=>e.classList.remove('active'));
   area.dir=document.body.dir=document.documentElement.dir=lang==='ar'?'rtl':'ltr';area.classList.add('active');
   window.role=role;
   const api={getSession:()=>({role:window.role,userId:ids[12],workspaceId:ids[11],sessionVersion:window.sessionRev||1}),can:op=>window.role!=='viewer'||op==='payroll.view',request:async(action,data)=>{
    if(action==='workerPiecework.team'){
     teamQueries.push(data);
     return {leaderId:ids[3],leaderName:'رنا',period:data.period,currency:'USD',production:'9000',readOnly:true,version:ids[9],
      members:[{id:ids[17],name:'فادي',active:true,model:'monthly',rate:'1000',earned:'1000',paid:'400',balance:'600'}],items:[]};
    }
    if(action==='payroll.list'){
     const items=structuredClone(rows[data.tab]||[]);
     return {items,currencyCodes:['SAR'],...(!legacy&&data.tab==='resources'?{pieceworkAccounts:accounts}:{})};
    }
    writes.push({action,data});return {posted:true};
   }};
   window.handle=await stageFinance({route:'payroll',container:area.querySelector('.wf-ops-body'),lang,api,params:{tab}});
  };
 },Array.from({length:19},(_,i)=>uuid(i+1)));
 await p.addScriptTag({path:path.join(root,'modules/finance/workspace.js')});
 const enter=(role='owner',tab='resources',lang='ar',legacy=false)=>p.evaluate(opts=>enter(opts),{role,tab,lang,legacy});
 const page=p.locator('.wf-fin-production'),list=p.locator('[data-section-page=sectionsDesk]'),settingsPage=p.locator('[data-section-page=sectionFields]');
 const dlg=p.locator('.wf-fin-dialog,.wf-fin-production:not(:has(~ dialog[open]))'),actions=p.locator('.wf-fin-row-actions'),submit=dlg.locator('[type=submit]');
 const field=key=>dlg.locator('[name="'+key+'"]');
 const account=field('rewardAccountId'),section=field('selfPiecework'),price=field('rate');
 const {rowAction,tools}=require('./fixtures/payroll-actions.cjs');
 const edit=async (n=0)=>{
  const row=actions.nth(n);
  await rowAction(row,await row.locator('[data-pay-action=workerReview]').count()?'workerReview':'edit');
  await dlg.waitFor();
 };
 const send=async()=>{const expanded=await settingsPage.isVisible();await submit.tap();await submit.waitFor({state:'hidden'});if(expanded)await list.waitFor();return p.evaluate(()=>writes.at(-1));};
 const snap=async(name,el=dlg)=>{
  if(!process.env.PIECE_PREVIEW)return;
  const opts={path:path.join(process.env.PIECE_PREVIEW,engine.name()+'-'+name+'.png')};
  if(await el.evaluate(node=>node.matches('.wf-fin-production')))await p.screenshot(opts);else await el.screenshot(opts);
 };
 const layout=async()=>assert.deepEqual(await dlg.evaluate(d=>[...d.querySelectorAll('label,button,.wf-fin-hint'),d].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className)),[]);
 await enter();await edit();
 assert.equal(await account.locator('option').count(),2);
 assert.equal(await section.inputValue(),'');
 await section.selectOption('cnc');assert.equal(await account.evaluate(el=>el.required),true);
 assert.match(await dlg.innerText(),/صلاحية تسجيل الإنتاج/);
 assert.doesNotMatch(await dlg.innerText(),/موديلات الشركة/);
 await dlg.locator('.wf-fin-guide button').tap();
 assert.match(await dlg.innerText(),/موديلات الشركة وصورها ومواد العمل فقط، دون الأسعار أو التكاليف/);
 await dlg.locator('.wf-fin-guide button').tap();
 await price.fill('10000000000');assert.equal(await price.evaluate(el=>el.validity.valid),false);
 await account.selectOption(uuid(6));await price.fill('0');assert.equal(await price.evaluate(el=>el.validity.valid),false);
 await price.fill('٥٫٢٥');assert.equal(await price.inputValue(),'5.25');
 await section.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await layout();await snap('cnc');
 const first=await send();assert.equal(first.action,'payroll.employee');
 assert.equal(first.data.profile.selfPiecework,'cnc');assert.equal(first.data.profile.rate,'5.25');
 assert.equal(first.data.profile.rewardAccountId,uuid(6));assert(!('sectionName' in first.data.profile));
 await edit();await account.selectOption(uuid(6));await section.selectOption('paint');
 assert.equal((await send()).data.profile.selfPiecework,'paint');
 await edit();await account.selectOption(uuid(6));await section.selectOption('custom');
 await field('sectionName').fill('  التنجيد  ');await field('unitName').fill('مقعد');
 await layout();await snap('custom');const custom=(await send()).data.profile;
 assert.equal(custom.selfPiecework,'custom');assert.equal(custom.sectionName,'التنجيد');assert.equal(custom.unitName,'مقعد');
 await edit();await account.selectOption(uuid(6));await section.selectOption('custom:0');
 const reuse=(await send()).data.profile;assert.equal(reuse.sectionName,'التجميع');assert.equal(reuse.unitName,'صندوق');
 await edit(1);assert.equal(await section.inputValue(),'cnc');
 await account.selectOption(uuid(6));assert.equal(await section.inputValue(),'');
 await p.keyboard.press('Escape');
 await edit(1);await section.selectOption('');const off=(await send()).data.profile;
 assert.equal(off.selfPiecework,null);assert.equal(off.rewardAccountId,uuid(7));
 const sections=p.locator('[data-sections-open]');
 const showSections=async()=>{await tools(p);await sections.waitFor();};
 const openList=async()=>{if(!await p.locator('.wf-fin[data-production]').count()){await showSections();await sections.tap();}await list.waitFor();};
 const card=id=>dlg.locator('[data-section="'+id+'"]');
 const remove=async id=>{await openList();await card(id).locator('.wf-fin-section-actions button').last().tap();};
 await openList();assert.equal(await dlg.locator('[data-section]').count(),3);
 assert.equal(await list.locator('header [data-production-back] svg,.wf-fin-section-search svg').count(),2);
 assert.equal(await card('custom').locator('.wf-fin-initial[aria-hidden=true]').count(),3);
 const accountsButton=list.locator('[data-team-accounts]');
 assert.equal(await accountsButton.count(),1);assert.equal(await accountsButton.innerText(),'حسابات الفريق');
 assert.equal(await card('custom').locator('[data-team-accounts]').count(),1);
 assert.equal(await p.locator('dialog[open]').count(),0);
 const search=list.locator('[type=search]');assert.doesNotMatch(await list.innerText(),/أضف الأقسام/);
 await list.locator('header .wf-fin-guide button').tap();assert.match(await list.innerText(),/أضف الأقسام/);
 await list.locator('header .wf-fin-guide button').tap();
 for(const query of ['تجميع','رَنَا','فادي']){
  await search.fill(query);assert.equal(await list.locator('[data-section]:visible').count(),1);assert(await card('custom').isVisible());
 }
 await snap('team-filtered');
 await p.evaluate(()=>{
  window.originalLedger=window.WFTeamLedger;
  window.WFTeamLedger={open(options){window.ownerOptions=options;}};
 });
 const beforeLedger=await p.evaluate(()=>writes.length);
 await accountsButton.focus();await p.keyboard.press('Enter');
 const checkLedger=async app=>{
  const payload=await p.evaluate(async employeeId=>{
   const {ownerOptions:opts}=window;
   const body={period:'2026-12',employeeId,leaderId:employeeId,app:'chat'};
   await opts.request('workerPiecework.team',body);
   const blocked=action=>opts.request(action,body).then(()=>false,e=>e.message==='ACCESS_DENIED');
   const writeBlocked=await blocked('workerPiecework.payment');
   window.role='editor';const restricted=await blocked('workerPiecework.team');window.role='owner';
   window.sessionRev=2;const stale=await blocked('workerPiecework.team');window.sessionRev=1;
   return {readOnly:opts.readOnly,origin:opts.origin===document.querySelector('[data-team-accounts]'),leaderId:opts.leaderId,
    lang:opts.lang,request:teamQueries.at(-1),writeBlocked,restricted,stale};
  },uuid(18));
  assert.deepEqual(payload,{readOnly:true,origin:true,leaderId:uuid(4),lang:'ar',
   request:{app,employeeId:uuid(18),leaderId:uuid(4),period:'2026-12'},writeBlocked:true,restricted:true,stale:true});
  assert.equal(await p.evaluate(()=>writes.length),beforeLedger);
 };
 await checkLedger('accounting');assert.equal(await search.inputValue(),'فادي');
 assert(await accountsButton.evaluate(el=>el===document.activeElement));
 await search.fill('zzzz');assert.equal(await list.locator('[data-section]:visible').count(),0);
 await search.fill('cnc');await card('cnc').locator('button').first().tap();await settingsPage.waitFor();
 assert(await p.evaluate(()=>ownerOptions.signal.aborted&&!ownerOptions.isCurrent()));
 assert.equal(await p.locator('dialog[open]').count(),0);
 await p.goBack();await list.waitFor();assert.equal(await search.inputValue(),'cnc');
 await p.goForward();await settingsPage.waitFor();await p.keyboard.press('Escape');await list.waitFor();
 await list.locator('[data-production-back]').tap();await showSections();assert(!(await page.isVisible()));
 await p.evaluate(()=>{document.documentElement.dataset.markApp='mark';});
 await openList();await search.fill('فادي');await accountsButton.tap();await checkLedger('mark');
 await p.evaluate(()=>{window.handle.dispose();document.documentElement.dataset.markApp='accounting';window.WFTeamLedger=window.originalLedger;});
 assert(await p.evaluate(()=>ownerOptions.signal.aborted&&!ownerOptions.isCurrent()));
 assert.equal(await p.evaluate(()=>teamQueries.length),2);
 if(!await p.evaluate(()=>!!window.WFTeamLedger))await p.addScriptTag({path:path.join(root,'modules/finance/team-ledger.js')});
 if(!await p.locator('link[href*="team-ledger.css"]').count())await p.addStyleTag({path:path.join(root,'modules/finance/team-ledger.css')});
 await enter();
 await openList();await search.fill('فادي');
 const ledger=p.locator('#wfTeamLedger');
 await accountsButton.tap();await ledger.locator('.tl-member').waitFor();
 assert(await p.locator('#page-payroll').evaluate(el=>el.inert));
 await ledger.locator('.tl-member').tap();await p.locator('#wfTeamLedger[data-detail=true]').waitFor();
 assert.equal(await ledger.locator('.tl-form,.tl-actions,.tl-card button').count(),0);
 assert.equal(await p.evaluate(()=>teamQueries.at(-1).employeeId),uuid(18));
 assert.equal(await p.evaluate(()=>teamQueries.at(-1).leaderId),uuid(4));
 if(process.env.PIECE_PREVIEW)await p.screenshot({path:path.join(process.env.PIECE_PREVIEW,engine.name()+'-team-ledger.png')});
 await p.keyboard.press('Escape');await p.locator('#wfTeamLedger[data-detail=false]').waitFor();
 await p.goBack();await ledger.waitFor({state:'detached'});
 assert.equal(await search.inputValue(),'فادي');assert(await accountsButton.evaluate(el=>el===document.activeElement));
 assert.equal(await p.evaluate(()=>writes.length),beforeLedger);
 await accountsButton.tap();await ledger.locator('.tl-member').waitFor();
 await p.evaluate(()=>{window.role='editor';window.dispatchEvent(new Event('wf-cloud-session-change'));});
 await ledger.waitFor({state:'detached'});assert(await p.locator('#page-payroll').evaluate(el=>!el.inert));
 await enter();
 await openList();assert(await p.locator('#page-payroll > header').isHidden());
 assert(await p.evaluate(()=>!document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))));
 await showSections();assert(await p.locator('#page-payroll > header').isVisible());
 await openList();
 assert.equal(await dlg.locator('.wf-fin-sections').evaluate(el=>getComputedStyle(el).display),'grid');
 await layout();await snap('sections');
 assert.equal(await card('custom').locator('li').count(),3);
 assert.match(await card('cnc').innerText(),/عامل منفرد/);
 assert.match(await card('custom').innerText(),/فريق عمل.*النشطون 2 من 3.*رنا.*رئيس الفريق.*سالم.*فادي/s);
 assert.doesNotMatch(await card('custom').innerText(),/6\.25|#0000/);
 await card('custom').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await snap('team');
 await card('cnc').locator('button').first().tap();
 assert.equal(await field('model').inputValue(),'optional');
 assert.deepEqual(await field('model').locator('option').evaluateAll(items=>items.map(option=>option.value)),['auto','required','optional','hidden']);
 assert.equal(await field('model').locator('option[value=auto]').innerText(),'إلزامي عند توفّر موديلات');
 assert.equal(await dlg.locator('select:is([name=materials],[name=note]) option[value=auto]').count(),0);
 assert.equal(await field('extra_1_label').inputValue(),'الطول');
 assert.equal(await dlg.locator('.wf-fin-custom h3 bdi[dir=ltr]').textContent(),'1 / 8');
 await field('model').selectOption('hidden');
 assert(await field('photo').isDisabled());assert(!(await field('photo').isChecked()));
 await field('materials').selectOption('required');await field('note').selectOption('hidden');
 const add=dlg.locator('.wf-fin-custom > button');
 await add.tap();await field('extra_2_label').fill('الط ول');
 assert.equal(await field('extra_2_label').evaluate(el=>el.validity.valid),false);
 await field('extra_2_label').fill('اللون');await layout();await snap('fields');
 for(let i=3;i<=8;i++){await add.tap();await field('extra_'+i+'_label').fill('قيمة '+i);}
 assert(await add.isDisabled());
 for(let i=8;i>=3;i--)await dlg.locator('.wf-fin-custom fieldset button').last().tap();
 const settings=await send();assert.equal(settings.action,'payroll.sectionFields');
 assert(!Object.hasOwn(settings.data,'teamLeaderId'));
 assert.deepEqual(settings.data.employees,[{id:uuid(2),version:3}]);
 assert.equal(settings.data.selfPiecework,'cnc');assert.equal(settings.data.sectionName,null);
 assert.deepEqual(settings.data.fields,{model:'hidden',photo:false,materials:'required',note:'hidden',
  extra:[{label:'الطول',type:'number',required:true},{label:'اللون',type:'text',required:false}]});
 const lead=field('teamLeaderId');
 const configureTeam=async()=>{await openList();await card('custom').locator('button').first().tap();};
 await configureTeam();assert.equal(await lead.inputValue(),uuid(4));
 assert.equal(await field('model').inputValue(),'auto');
 assert.equal(await lead.locator('option').count(),3);
 assert.doesNotMatch(await dlg.innerText(),/يسجل الرئيس وحده/);assert.doesNotMatch(await lead.innerText(),/سالم/);
 await dlg.locator('header .wf-fin-guide button').tap();assert.match(await dlg.innerText(),/يسجل الرئيس وحده/);
 await dlg.locator('header .wf-fin-guide button').tap();
 await lead.selectOption(uuid(18));await snap('change-leader');
 const team=await send();assert.equal(team.data.teamLeaderId,uuid(18));assert.equal(team.action,'payroll.sectionFields');
 assert.equal(team.data.fields.model,'auto');
 assert(!Object.hasOwn(team.data.fields,'teamLeaderId'));
 await configureTeam();await lead.selectOption('');await field('model').selectOption('required');
 const individual=(await send()).data;assert.equal(individual.teamLeaderId,null);assert.equal(individual.fields.model,'required');
 await list.locator('[data-production-back]').tap();await showSections();
 await edit(3);assert(await section.isDisabled());assert(await account.isDisabled());
 assert(await field('start').evaluate(el=>{el.value='2099-01-01';return el.max&&el.max<el.value;}));
 const beforeStart=await p.evaluate(()=>writes.length);await submit.tap();
 assert(await field('start').isVisible());assert.equal(await p.evaluate(()=>writes.length),beforeStart);await p.keyboard.press('Escape');
 await remove('custom');
 const confirm=field('workerConfirm');assert(await submit.isDisabled());
 assert.equal(await dlg.locator('li').count(),3);
 await confirm.check();await p.keyboard.press('Escape');await remove('custom');assert(!(await confirm.isChecked()));assert(await submit.isDisabled());
 await confirm.check();await layout();await snap('remove');
 const drop=await send();assert.equal(drop.action,'payroll.removeSection');
 assert.deepEqual(drop.data.employees,[{id:uuid(4),version:5},{id:uuid(5),version:6},{id:uuid(18),version:8}]);
 assert.equal(drop.data.sectionName,'التجميع');assert.equal(drop.data.unitName,'صندوق');
 assert.equal(typeof drop.data.commandId,'string');
 const count=await p.evaluate(()=>writes.length);
 await openList();await card('paint').locator('button').first().tap();
 await p.evaluate(()=>{window.role='editor';});await submit.tap();
 await dlg.locator('[role=alert]').waitFor();assert.equal(await p.evaluate(()=>writes.length),count);
 await p.keyboard.press('Escape');await enter();
 await remove('cnc');await confirm.check();
 await p.evaluate(()=>{window.role='editor';});await submit.tap();
 await dlg.locator('[role=alert]').waitFor();assert.equal(await p.evaluate(()=>writes.length),count);
 await p.keyboard.press('Escape');
 await enter('editor');assert.equal(await sections.count(),0);assert.equal(await accountsButton.count(),0);await edit(1);assert.equal(await section.count(),0);
 const restricted=(await send()).data.profile;
 for(const key of ['rewardAccountId','sectionName','unitName','selfPiecework','fields'])assert(!Object.hasOwn(restricted,key));
 await enter('owner','resources','ar',true);await edit();assert.equal(await section.count(),0);await p.keyboard.press('Escape');
 await enter('owner','attendance');await openList();await p.keyboard.press('Escape');
 await actions.first().waitFor();assert.equal(await p.locator('.wf-fin').getAttribute('data-finance-tab'),'attendance');
 await p.goForward();await list.waitFor();await p.goBack();await actions.first().waitFor();
 assert.equal(await p.locator('.wf-fin').getAttribute('data-finance-tab'),'attendance');await edit();
 assert.match(await dlg.innerText(),/CNC/);assert.match(await dlg.innerText(),/15.75/);
 assert.match(await dlg.innerText(),/طاولة 606/);assert.match(await dlg.innerText(),/خشب زان/);assert.match(await dlg.innerText(),/عدد الألواح/);
 assert.match(await dlg.innerText(),/الطول.*160\.5/s);assert.match(await dlg.innerText(),/التشطيب.*خشب مطفي/s);
 assert.equal(await dlg.locator('[data-materials-used]').count(),0);
 assert.equal(await dlg.locator('.wf-fin-hint bdi[dir=ltr]').textContent(),'3 × 5.25 = 15.75 USD');
 await snap('review');await p.keyboard.press('Escape');
 await rowAction(actions.first(),'edit');
 assert(await field('kind').isDisabled());assert(await field('unit').evaluate(el=>el.readOnly));assert.equal(await field('unit').inputValue(),'5.25');
 await field('quantity').fill('1.5');assert.equal(await field('quantity').evaluate(el=>el.validity.valid),false);
 await field('quantity').fill('4');const saved=await send();
 assert.equal(saved.action,'payroll.attendance');assert.equal(saved.data.rows[0].unit,'5.25');assert.equal(saved.data.rows[0].quantity,'4');
 assert(!Object.hasOwn(saved.data.rows[0],'extraValues'));
 const records=p.locator('.wf-fin-body .wf-fin-table tbody tr');
 assert.doesNotMatch(await records.first().innerText(),/إنتاج فريق/);
 assert.match(await records.nth(1).innerText(),/إنتاج فريق/);
 assert.equal(await records.locator('strong.wf-fin-team-entry').count(),1);
 await records.nth(1).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await snap('team-entry',records.nth(1));
 await tools(p);await p.locator('[data-finance-action=piece]').tap();
 for(const id of [uuid(4),uuid(18)]){
  await field('employee').selectOption(id);assert(await submit.isDisabled());assert.match(await dlg.innerText(),/يسجل رئيس الفريق/);
  assert(await field('kind').locator('option[value=piece]').isDisabled());
 }
 await field('kind').selectOption('present');assert(!(await submit.isDisabled()));
 assert(await field('kind').locator('option[value=piece]').isDisabled());
 await field('employee').selectOption(uuid(2));assert(!(await field('kind').locator('option[value=piece]').isDisabled()));
 await p.keyboard.press('Escape');
 await rowAction(actions.nth(1),'edit');assert(!(await submit.isDisabled()));await p.keyboard.press('Escape');
 const paintRow=records.nth(2),actual='[data-materials-used]',weights='[data-material-weight]';
 assert.match(await paintRow.innerText(),/خزانة 808/);assert.match(await paintRow.innerText(),/مواد الموديل المقترحة/);
 assert.match(await paintRow.innerText(),/عدد القطع/);assert.match(await paintRow.innerText(),/ورنيش مقترح/);
 assert.equal(await paintRow.locator(weights).count(),2);
 assert.doesNotMatch(await paintRow.locator(actual).innerText(),/ورنيش مقترح/);
 assert.equal(await paintRow.evaluate(row=>row.clientWidth+1>=row.scrollWidth),true);
 await snap('paint-card',paintRow);
 await edit(2);await layout();await snap('paint-review');
 assert.match(await dlg.locator(weights).first().innerText(),/0\.125.*0\.375/s);
 assert.match(await dlg.locator(weights).last().innerText(),/0\.001.*0\.003/s);
 await dlg.locator('button').last().tap();
 const preview=dlg.locator('[data-paint-preview]');
 await field('quantity').fill('0');assert(await preview.isHidden());
 await field('quantity').fill('4');assert.match(await preview.innerText(),/0\.125.*0\.5.*0\.001.*0\.004/s);
 assert.match(await dlg.locator('output.wf-fin-total:not([data-paint-preview])').innerText(),/4 × 5\.25 = 21 USD/);
 await preview.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await layout();await snap('paint-edit');
 const updated=(await send()).data.rows[0];assert.equal(updated.quantity,'4');assert.equal(updated.unit,'5.25');
 for(const key of ['materialsUsed','materials','productId','productVersion','productName'])assert(!Object.hasOwn(updated,key));
 await records.last().locator('summary').tap();await records.last().locator(weights).last().waitFor();
 assert.equal(await records.last().locator(weights).count(),30);
 await rowAction(actions.last(),'edit');await field('quantity').fill('999999');
 assert.equal(await preview.locator(weights).count(),30);
 assert.match((await preview.locator(weights).last().innerText()).replace(/,/g,''),/999998999000\.001/);
 await p.keyboard.press('Escape');
 await enter('viewer','attendance');await edit(1);assert.match(await dlg.innerText(),/قسم سابق/);assert.equal(await dlg.locator('button').count(),1);
 assert.match(await dlg.innerText(),/لاصق.*لكل وحدة.*0\.05.*0\.15/s);
 await p.keyboard.press('Escape');
 for(const [width,lang,theme] of [[390,'ar','dark'],[820,'tr','light'],[1024,'ru','dark'],[1300,'fr','light'],[1366,'en','dark']]){
  await p.setViewportSize({width,height:820});await p.emulateMedia({reducedMotion:theme==='dark'?'reduce':'no-preference'});
  await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;document.documentElement.style.fontSize=theme==='dark'?'120%':'100%';},theme);
  await enter('owner','resources',lang);await edit(2);await section.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  assert.equal(await section.inputValue(),'paint');await layout();await snap(lang+'-'+width);await p.keyboard.press('Escape');
  if(width===390||width===820||width===1366){
   await openList();
   await layout();await snap('sections-'+lang+'-'+width);await card('paint').locator('button').first().tap();
   assert.equal(await field('materials').inputValue(),'required');await layout();await snap('fields-'+lang+'-'+width);await p.keyboard.press('Escape');await list.waitFor();
   await p.keyboard.press('Escape');await showSections();
   await enter('owner','attendance',lang);await edit(2);await layout();await snap('paint-'+lang+'-'+width);await p.keyboard.press('Escape');
  }
 }
 assert.deepEqual(errors,[]);
});
