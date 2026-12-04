const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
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
 assert.equal(await page.locator('.navbar #navLogo,.navbar #navTitle,.navbar .wf-nav-wordmark>bdi').count(),0);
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
 const title=cover.locator('[role=status]');
 await title.waitFor({state:'visible'});
 assert.equal(await title.textContent(),'جارٍ تطبيق التحديث');
 assert.equal(await cover.locator('svg').isVisible(),true);
 assert.equal(await cover.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(21, 40, 49)');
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
  wfBackupCloseRestoreModal(true);
  S.lang='en';
  document.documentElement.lang='en';
  S.invoices=[{id:'example',invNo:'MR-1001',companyName:'Sample company',grandTotal:75,currency:'USD',items:[]}];
  S.products=[{id:'fixture-a',type:'coffee_table'},{id:'fixture-b',type:'dresser'}];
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
