const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const prepareReturningUser=require('./fixtures/seen-shell-prompts.cjs');

test('Mark Robot on Android starts on Home and preserves explicit chat launches',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',userAgent:'Fixture MarkRobotAndroid/0.6.35'});
 await page.addInitScript(()=>{
   window.nativeChatPages=[];
   window.MarkNativeChatPort={postMessage:raw=>nativeChatPages.push(JSON.parse(raw).screen)};
 });
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://android-launch.test')return route.abort();
  const pathname=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://android-launch.test/');
 await page.locator('#page-dashboard.active').waitFor();
 assert.equal(new URL(page.url()).hash,'#dashboard');
 assert.equal(await page.evaluate(()=>typeof WFNativeChatAdapter), 'undefined');
 assert.deepEqual(await page.evaluate(()=>nativeChatPages),[]);
 await page.goto('https://android-launch.test/?entry=direct#chat');
 await page.locator('#page-chat.active').waitFor();
 assert.equal(new URL(page.url()).hash,'#chat');
 await page.goto('https://android-launch.test/chat/');
 await page.waitForFunction(()=>window.WFMarkChatApp===true);
 await page.locator('#page-chat.active').waitFor();
 assert.equal(new URL(page.url()).pathname,'/chat/');
});

test('fresh dashboard keeps robot identity in the card and loads Google only for account connection',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 let googleRequests=0;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='accounts.google.com'){
   googleRequests++;
   return route.fulfill({contentType:'application/javascript',body:'window.google={accounts:{oauth2:{}}};'});
  }
  if(url.origin!=='https://dashboard.test')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://dashboard.test/',{waitUntil:'load'});
 await page.waitForFunction(()=>document.querySelector('#wfGreetingLogoTitle')?.textContent===(document.documentElement.lang==='ar'?'مارك ربوت':'Mark Robot')&&document.querySelector('#wfGreetingLogoImage img')?.complete);
 assert.equal(await page.locator('.navbar #navLogo,.navbar #navTitle').count(),0);
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 assert.equal(await page.locator('.navbar .wf-nav-wordmark>bdi').count(),1);
 assert.equal(await page.locator('#wfCartHeaderButton').count(),1);
 assert.equal(await page.locator('script[src*="statement"]:not([defer])').count(),0);
 const entry=page.locator('#page-dashboard .wf-sales-six-actions button.stat-card').first();
 for(const width of [320,820,1440]){
   await page.setViewportSize({width,height:900});
   const indicator=await entry.evaluate(el=>{
     const style=getComputedStyle(el,'::after');
     return [style.display,style.inlineSize,style.pointerEvents,getComputedStyle(el).minHeight];
   });
   assert.deepEqual(indicator.slice(0,3),['block','6px','none']);
   assert.ok(parseFloat(indicator[3])>=44);
 }
 assert.equal(googleRequests,0);
 await page.evaluate(()=>wfDriveLoadGIS());
 assert.equal(googleRequests,1);
});
test('the startup cover carries update status across reload and yields to the dashboard',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:720},serviceWorkers:'block',reducedMotion:'reduce'});
 let unblock,delayIdentity;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://startup.test')return route.abort();
  if(delayIdentity&&url.pathname==='/accounts-access.js')await delayIdentity;
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://startup.test/',{waitUntil:'load'});
 page.setDefaultTimeout(7000);
 const cover=page.locator('#wfStartupCover');
 await cover.waitFor({state:'hidden'});
 await page.evaluate(()=>{
  localStorage.setItem('wf_lang','ar');
  localStorage.setItem('wf_theme','dark');
  sessionStorage.setItem('wf_app_update_reload_v1',JSON.stringify({key:'from-release:428',at:Date.now()}));
 });
 delayIdentity=new Promise(resolve=>{unblock=resolve;});
 t.after(()=>unblock());
 await page.reload({waitUntil:'commit'});
 // The initial HTML contains the ordinary launch text until the cover script
 // binds the localized status and retry action. A visible node can predate it.
 await page.waitForFunction(()=>typeof window.WFStartupCover?.fail==='function');
 const title=cover.locator('[role=status]');
 await title.waitFor({state:'visible'});
 assert.equal(await title.textContent(),'جارٍ تطبيق التحديث');
 assert.equal(await cover.locator('svg').isVisible(),true);
 assert.equal(await cover.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(245, 246, 248)');
 assert.equal(await cover.locator('.wf-startup-dots span').count(),4);
 const ring=cover.locator('.wf-startup-dots span').first();
 const shape=await ring.evaluate(el=>{const style=getComputedStyle(el);return [style.width,style.borderTopWidth,style.backgroundColor,style.boxShadow];});
 assert.deepEqual(shape.slice(0,3),['14px','3px','rgba(0, 0, 0, 0)']);
 assert.notEqual(shape[3],'none');
 assert.equal(await cover.locator('.wf-startup-dots span').first().evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.equal(await cover.locator('.wf-startup-face').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await cover.locator('button').isVisible(),false);
 await page.evaluate(()=>WFStartupCover.fail());
 assert.equal(await title.textContent(),'تعذّر فتح مارك روبوت');
 assert.equal(await cover.locator('button').isVisible(),true);
 unblock();delayIdentity=null;
 // The held script blocks parsing. Start the same visibility deadline used
 // on first load after the rest of the page has reached the same milestone.
 await page.waitForLoadState('load',{timeout:30000});
 await cover.waitFor({state:'hidden'});
 await page.locator('#page-dashboard.active:visible,#wfAccountLock:not([hidden]):visible').first().waitFor();
});

test('black night palette follows the selected theme without flattening elevated surfaces',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'light'});
 await page.addInitScript(()=>localStorage.setItem('wf_theme','dark'));
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='https://mark-night.test')return route.abort();
   const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://mark-night.test/');
 await page.locator('html[data-theme="dark"]').waitFor({state:'attached'});
 const theme=()=>page.evaluate(()=>{
    const element=document.documentElement;
    const root=getComputedStyle(element);
    return [root.getPropertyValue('--bg').trim(),root.getPropertyValue('--card').trim(),
      getComputedStyle(document.body).backgroundColor,
      getComputedStyle(document.querySelector('#mainContent')).getPropertyValue('--canvas').trim()];
 });
 assert.deepEqual(await theme(),['#000','#15191e','rgb(0, 0, 0)','#000']);
 await page.evaluate(()=>toggleTheme());
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='light'&&getComputedStyle(document.body).backgroundColor!=='rgb(0, 0, 0)');
 assert.notEqual((await theme())[0],'#000');
});

test('Home keeps invoice shortcuts and catalog options usable while business data refreshes',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
 await prepareReturningUser(page);
 await page.addInitScript(()=>localStorage.setItem('wf_lang','en'));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://home-refresh.test')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://home-refresh.test/',{waitUntil:'load'});
 page.setDefaultTimeout(8000);
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 await page.evaluate(()=>{
  S.lang='en';
  document.documentElement.lang='en';
  S.invoices=[{id:'example',invNo:'MR-1001',companyName:'Sample company',grandTotal:75,currency:'USD',items:[]}];
  S.products=[{id:'fixture-a',type:'coffee_table'},{id:'fixture-b',type:'dresser'}];
  // Keep the synthetic rows consistent across storage refreshes. Otherwise
  // a pending fixture-store read can replace the catalog mid-keypress.
  const rows=new Map([['products',S.products],['invoices',S.invoices]]);
  const readRaw=window.wfReadRaw;
  window.wfReadRaw=(store,method,...args)=>method==='getAll'&&rows.has(store)
    ? Promise.resolve(structuredClone(rows.get(store))) : readRaw(store,method,...args);
  window.previewSaved=id=>{window.openedInvoice=id;};
  const initial=WFBusinessOverview.build({companies:[],products:[],invoices:[],payments:[]},{date:'2026-12-05'});
  window.fixtureSnapshot=()=>({...initial,locale:document.documentElement.lang});
  window.wfBusinessOverviewSnapshot=async()=>fixtureSnapshot();
  updateDash();
 });
 const invoice=page.locator('#dashRecentInv').getByRole('button',{name:/MR-1001/});
 await invoice.press('Enter');
 assert.equal(await page.evaluate(()=>window.openedInvoice),'example');
 await page.evaluate(()=>updateDash());
 assert.equal(await invoice.evaluate(node=>document.activeElement===node),true);
 const overview=page.locator('#dashIntelligence>.wf-business-overview');
 const catalog=page.locator('#dashIntelligence .wf-insight-card:has(.wf-catalog-total)');
 const refresh=overview.locator('[data-business-action=refresh]');
 await overview.locator('.wf-business-primary-metrics').waitFor();
 const display=catalog.locator('.view-trigger');
 await display.click();
 const ring=catalog.locator('.view-choices button').nth(3);
 await ring.focus();
 await page.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=()=>new Promise(resolve=>{window.finishHomeSnapshot=resolve;});
  window.savedRefresh=document.querySelector('#dashIntelligence [data-business-action=refresh]');
  updateDash();
 });
 await page.waitForFunction(()=>typeof window.finishHomeSnapshot==='function');
 assert.equal(await display.getAttribute('aria-expanded'),'true');
 assert.equal(await ring.evaluate(node=>document.activeElement===node),true);
 assert.equal(await refresh.evaluate(node=>window.savedRefresh===node),true);
 assert.equal(await overview.locator('.wf-business-primary-metrics').isVisible(),true);
 await page.evaluate(()=>window.finishHomeSnapshot(fixtureSnapshot()));
 await ring.press('Enter');
 const chart=catalog.locator('.overview-chart');
 const originalChart=await chart.evaluate(node=>node.style.backgroundImage);
 assert.match(originalChart,/conic-gradient/);
 await page.evaluate(()=>{
  S.products[0].type='dresser';
  WFProductCategories.refresh();
 });
 await page.waitForFunction(before=>document.querySelector('#dashIntelligence .overview-chart').style.backgroundImage!==before,originalChart);
 assert.equal(await catalog.locator('.overview-chart').count(),1);
 assert.equal(await display.evaluate(node=>document.activeElement===node),true);
 await page.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=async()=>({...fixtureSnapshot(),balances:{...fixtureSnapshot().balances,receivables:123}});
  document.querySelector('#dashIntelligence [data-business-action=refresh]').click();
 });
 await page.waitForFunction(()=>document.querySelector('#dashIntelligence .wf-business-emphasis dd')?.textContent==='$123.00');

 await page.evaluate(()=>{
  window.wfBusinessOverviewSnapshot=()=>new Promise(resolve=>{window.finishLockedSnapshot=resolve;});
  document.querySelector('#dashIntelligence [data-business-action=refresh]').click();
 });
 await page.waitForFunction(()=>typeof window.finishLockedSnapshot==='function');
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
 await overview.locator('.wf-business-primary-metrics').waitFor({state:'detached'});
 assert.equal(await page.locator('#s-total').textContent(),'—');
 await page.evaluate(async()=>{
  const next=fixtureSnapshot();
  window.finishLockedSnapshot({...next,totals:{...next.totals,salesUSD:987}});
  await new Promise(requestAnimationFrame);
 });
 assert.equal(await overview.locator('.wf-business-primary-metrics').count(),0);
 assert.equal(await page.locator('#s-total').textContent(),'—');
});

test('the daily tasks smart-card face opens tasks and synchronizes times without sending task text',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:800},timezoneId:'Europe/Istanbul',hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 await prepareReturningUser(page);
 await page.addInitScript(()=>{
  window.dailyTaskRequests=[];
  window.MarkDailyTasksPort={postMessage(value){
   const message=JSON.parse(value);
   window.dailyTaskRequests.push(message);
   queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id:message.id,status:'ready',scheduled:message.entries?.length})}));
  }};
 });
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://daily-task-home.test')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 // The reminder poll and the task-change debounce must share one clock.
 await page.clock.install({time:new Date('2027-01-12T06:44:00Z')});
 await page.goto('https://daily-task-home.test/',{waitUntil:'domcontentloaded'});
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 await page.evaluate(()=>{
  wfBackupCloseRestoreModal(true);
  document.documentElement.lang='ar'; document.documentElement.dir='rtl';
  S.lang='ar';
  const taskCore=window.WFDailyTasksCore;
  const due=new Date();
  const original=window.wfReadRaw;
  let settings=taskCore.mergeChange({}, {type:'create',at:new Date().toISOString(),task:{id:'task-private',title:'عنوان خاص',notes:'ملاحظات خاصة',dueDate:taskCore.localDay(due),dueTime:'10:00',remind:true,reminderOwner:'fixture-daily-actor'}});
  S.settings={...S.settings,...settings};
  window.wfReadRaw=(store,...args)=>store==='settings'?Promise.resolve({...S.settings,...settings}):original(store,...args);
  const access=window.WFAccountAccess;
  const can=access.can.bind(access);
  access.actor=()=>({id:'fixture-daily-actor'});
  access.can=key=>key.startsWith('tasks.')||can(key);
  window.dispatchEvent(new Event('wf-account-access-change'));
  window.dispatchEvent(new Event('wf-daily-tasks-change'));
  window.finishFixtureTask=()=>{
   settings=taskCore.mergeChange(settings,{type:'update',id:'task-private',expectedRevision:1,patch:{status:'done'},at:new Date().toISOString()});
   S.settings={...S.settings,...settings};
   window.dispatchEvent(new Event('wf-daily-tasks-change'));
  };
 });
 const face=page.locator('#greetingCard[data-wf-daily-face]');
 await page.locator('.wf-smart-page[aria-controls="greetingCard"]').click();
 await face.getByRole('heading',{name:'المهام اليومية'}).waitFor();
 assert.equal(await page.locator('.wf-greeting-flip').getAttribute('data-smart-face'),'greetingCard');
 assert.match(await face.locator('.wf-smart-daily-next').innerText(),/عنوان خاص/);
 const timer=face.getByRole('timer');
 assert.equal(await timer.getAttribute('data-urgency'),'normal');
 assert.equal(await timer.locator('[data-task-clock-part]').count(),3);
 assert.equal(await timer.locator('.wf-smart-clock-days').isHidden(),true);
 const clock=await timer.innerText();
 await page.clock.fastForward(2000);
 assert.notEqual(await timer.innerText(),clock);
 await page.clock.fastForward(2*60000);
 assert.equal(await timer.getAttribute('data-urgency'),'near');
 await page.clock.fastForward(10*60000);
 assert.equal(await timer.getAttribute('data-urgency'),'soon');
 assert.equal(await timer.evaluate(node=>getComputedStyle(node,'::after').animationName),'none');
 assert.equal(await face.evaluate(node=>{
  const bounds=node.getBoundingClientRect(), actions=node.querySelector('.wf-smart-daily-actions').getBoundingClientRect();
  return actions.left>=bounds.left-1&&actions.right<=bounds.right+1&&actions.bottom<=bounds.bottom+1;
 }),true);
 await page.waitForFunction(()=>dailyTaskRequests.some(message=>message.action==='sync'&&message.entries?.length===0));
 assert.equal(await page.evaluate(()=>dailyTaskRequests.some(message=>message.entries?.[0]?.id==='task-private')),false);
 assert.equal(await page.evaluate(()=>{
  const row=WFDailyTasks.getEntries().find(task=>task.id==='task-private');
  return WFDailyTasksReminders.authorize(row,WFDailyTasksReminders.scope());
 }),true);
 await page.clock.runFor(100);
 await page.waitForFunction(()=>dailyTaskRequests.some(message=>message.entries?.[0]?.id==='task-private'));
 const scheduled=await page.evaluate(()=>dailyTaskRequests.find(message=>message.entries?.[0]?.id==='task-private'));
 assert.deepEqual(Object.keys(scheduled.entries[0]).sort(),['at','id']);
 await face.locator('[data-task-metric=today]').click();
 await page.locator('#page-daily-tasks.active').waitFor();
 assert.equal(await page.locator('#wfTaskFilter-due').inputValue(),'today');
 const beforeFinish=await page.evaluate(()=>{
  const count=dailyTaskRequests.length;
  finishFixtureTask();
  return count;
 });
 await page.clock.runFor(100);
 await page.waitForFunction(({count,scope})=>{
  const latest=dailyTaskRequests.slice(count).filter(message=>message.action==='sync').at(-1);
  return latest?.scope===scope&&latest?.entries?.length===0;
 },{count:beforeFinish,scope:scheduled.scope});
 await page.evaluate(()=>showPage('dashboard'));
 await page.locator('.wf-smart-page[aria-controls="greetingCard"]').click();
 assert.equal(await face.getByRole('progressbar').getAttribute('aria-valuenow'),'100');
 const one=await page.evaluate(()=>new Intl.NumberFormat(document.documentElement.lang,{numberingSystem:'latn'}).format(1));
 const count=face.locator('.wf-smart-daily-progress-count');
 await count.waitFor({state:'visible'});
 assert.equal(await count.innerText(),`${one} / ${one}`);
 assert.equal(await timer.isHidden(),true);
 await face.locator('[data-task-new]').click();
 await page.locator('#page-daily-tasks.active .wf-task-editor:modal').waitFor();
 assert.equal(await page.locator('#wfTask-title').evaluate(node=>document.activeElement===node),true);
});

test('task bulk actions and filtered clipboard work from the real mobile daily-task page',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:820},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 await prepareReturningUser(page);
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copiedTaskPlan=value;}},configurable:true});
 });
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://daily-task-tools.test')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://daily-task-tools.test/',{waitUntil:'domcontentloaded'});
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 await page.evaluate(()=>{
  wfBackupCloseRestoreModal(true);
  document.documentElement.lang='ar';document.documentElement.dir='rtl';S.lang='ar';
  const at=new Date().toISOString();
  const core=WFDailyTasksCore;
  let saved=core.mergeChange(S.settings,{type:'create',at,task:{id:'invoice-task',title:'مراجعة الفاتورة',notes:'ملاحظة خاصة',dueDate:'2099-12-09',dueTime:'09:00',reference:{kind:'invoice',id:'i1',label:'123'}}});
  saved=core.mergeChange(saved,{type:'create',at,task:{id:'unlinked-task',title:'فحص القياسات',dueDate:'2099-12-10',dueTime:'11:00'}});
  S.settings=saved;
  const read=window.wfReadRaw,write=window.wfWriteBatch;
  window.fixtureTaskWrites=0;
  window.wfReadRaw=(store,...args)=>store==='settings'?Promise.resolve(saved):read(store,...args);
  window.wfWriteBatch=ops=>{
   if(ops.length!==1||ops[0].store!=='settings'||!ops[0].value?.type)return write(ops);
   ++window.fixtureTaskWrites;
   saved=ops[0].merge(saved,ops[0].value);
   return Promise.resolve([saved]);
  };
  WFDailyTasks.open();
 });
 const tasks=page.locator('#page-daily-tasks.active');
 await tasks.locator('[data-wf-task-filter=link]').selectOption('invoice');
 await tasks.locator('[data-wf-task-filter=sort]').selectOption('smart');
 assert.equal(await tasks.locator('.wf-task-card').count(),1);
 await tasks.locator('[data-wf-task-action=copyPlan]').click();
 await page.waitForFunction(()=>window.copiedTaskPlan=== 'مراجعة الفاتورة — 2099-12-09 09:00');
 await tasks.locator('[data-wf-task-action=selectMode]').click();
 await tasks.locator('[data-wf-task-action=selectVisible]').click();
 await tasks.locator('[data-wf-task-batch=action]').selectOption('reschedule');
 await tasks.locator('[data-wf-task-batch=date]').fill('2099-12-14');
 assert.equal(await tasks.locator('.wf-task-batch').evaluate(node=>node.scrollWidth<=node.clientWidth+1),true);
 await tasks.locator('[data-wf-task-action=batchApply]').click();
 await page.waitForFunction(()=>WFDailyTasks.getEntries().find(row=>row.id==='invoice-task')?.dueDate==='2099-12-14');
 assert.equal(await page.evaluate(()=>WFDailyTasks.getEntries().find(row=>row.id==='unlinked-task').dueDate),'2099-12-10');
 assert.equal(await page.evaluate(()=>fixtureTaskWrites),1);
 await tasks.locator('[data-wf-task-action=duplicate]').click();
 const editor=tasks.locator('.wf-task-editor:modal');
 assert.equal(await editor.locator('[data-wf-task-field=title]').inputValue(),'مراجعة الفاتورة');
 assert.equal(await editor.locator('[data-wf-task-field=dueDate]').inputValue(),'');
 await editor.locator('[data-wf-task-action=close]').click();
 assert.equal(await page.evaluate(()=>fixtureTaskWrites),1);
});
