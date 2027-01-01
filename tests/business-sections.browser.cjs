const {test}=require('node:test');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
async function check(engine,app){
 const browser=await engine.launch();
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',hasTouch:true,reducedMotion:app==='accounting'?'reduce':'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(6000);
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='https://workspace.test') return route.abort();
   if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
   const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(base+path.sep))return route.abort();
   try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(page);
 // Startup loads the whole local shell. Keep its deadline separate from
 // individual interactions, as in the shared-workspaces browser fixtures.
 const startup={timeout:15000};
 await page.goto('https://workspace.test/'+app+'/',startup);
 await page.locator('#mkWork').waitFor(startup);
 await page.locator('#wfStartupCover').waitFor({...startup,state:'hidden'});
 await page.evaluate(()=>document.fonts.ready);
 const seed=()=>page.evaluate(()=>{
   S.companies=[{id:'co',name:'مؤسسة الفيحاء',type:'external'}];
   S.products=[{id:'p',name:'طاولة قهوة من خشب الجوز',barcode:'606',priceA:150,priceB:142,type:'coffee_table'}];
   S.invoices=[{id:'i',companyId:'co',companyName:'مؤسسة الفيحاء',invNo:'WA-001',companyType:'external',currency:'USD',grandTotal:750,remainingUSD:500,date:'2026-11-16',items:[{qty:5,productId:'p'}]}];
 });
 if(app==='accounting'){
   await page.evaluate(()=>{window.fixtureDeleteCalls=0;openDM('WA-001',async()=>{window.fixtureDeleteCalls++})});
   const dialog=page.locator('#deleteModal.open');
   const first=dialog.locator('#dmReviewed'),second=dialog.locator('#dmResponsibility');
   const confirm=dialog.locator('#dmDeleteBtn');
   assert(await dialog.locator('#dmInput').isHidden());
   assert(await second.isHidden());
   assert(await confirm.isDisabled());
   await first.press('Space');
   await second.waitFor();
   assert(await second.evaluate(el=>el===document.activeElement));
   await page.evaluate(()=>executeDM());
   assert.equal(await page.evaluate(()=>window.fixtureDeleteCalls),0);
   await second.press('Space');
   assert(await confirm.isEnabled());
   await first.press('Space');
   assert(await second.isHidden());
   assert(await confirm.isDisabled());
   await first.press('Space');
   assert.equal(await second.isChecked(),false);
   await second.press('Space');
   await confirm.click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>window.fixtureDeleteCalls),1);
 }
 await page.context().setOffline(true);
 await seed();
 for(const [kind,selector] of [['products','#prGrid .pr-card-new'],['invoices','#invListContainer .inv-card']]){
   await page.evaluate(id=>showPage(id),kind);
   const card=page.locator(selector).first();
   const toggle=card.locator('.wow-record-toggle');
   await toggle.waitFor();
   const secondary=card.locator('button[onclick^="delete"]');
   assert(await secondary.isHidden());
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   if(kind==='invoices'){
     const preview=card.locator('[onclick^="previewSaved("]');
     const collect=card.locator('[onclick^="openPaymentMgmt("]');
     assert(await preview.isVisible());
     assert(await collect.isVisible());
     if(app==='accounting'){
       const balance=card.locator('.wow-position[data-state=due]');
       const status=balance.locator('.wow-settlement-label');
       assert(await status.isVisible());
       assert.equal(await card.getAttribute('data-wow-invoice-action'),'collect');
       const color=button=>button.evaluate(b=>getComputedStyle(b).backgroundColor);
       for(const theme of ['light','dark']){
         await page.evaluate(wanted=>{if(S.theme!==wanted)toggleTheme()},theme);
         const ink=await status.evaluate(el=>{
           const css=getComputedStyle(el);
           return [css.getPropertyValue('--wow-balance-ink').trim(),css.getPropertyValue('--wow-balance-bg').trim()];
         });
         assert.deepEqual(ink,theme==='dark'?['#ede0d9','#262220']:['#43302b','#f6edea']);
         assert.notEqual(await color(collect),await color(preview));
       }
       await collect.tap();
       await page.locator('#page-payment-management.active #pmBalanceSummary[data-state=due] .wow-settlement-label').waitFor();
       await page.evaluate(()=>showPage('invoices'));
       await card.waitFor();
     }
   }
   await toggle.tap();
   await secondary.waitFor();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   await toggle.press('Escape');
   await secondary.waitFor({state:'hidden'});
   await page.evaluate(()=>{for(let i=0;i<25;i++)document.querySelector('.page.active .wow-record-toggle').click()});
   await secondary.waitFor();
   const search=page.locator(kind==='invoices'?'#invSearch':'#prSearch');
   const checkInvoices=app==='accounting'&&kind==='invoices';
   if(checkInvoices)await page.evaluate(()=>{
     // Clearing the filter must restore another invoice even if the matching card is unchanged.
     S.invoices.unshift({...S.invoices[0],id:'second',invNo:'WA-002'});
   });
   await search.fill('missing');
   await page.locator('.page.active .wow-no-match button').waitFor();
   await search.fill(kind==='products'?'٦٠٦':'wa ٠٠١');
   await card.waitFor();
   const invoiceIds=()=>page.locator(selector).evaluateAll(rows=>rows.map(c=>c.dataset.invoiceId).sort());
   if(checkInvoices)assert.deepEqual(await invoiceIds(),['i']);
   const previous=await card.elementHandle();
   await page.locator('.page.active .wow-clear').tap();
   await page.waitForFunction(el=>!el.isConnected,previous);
   if(checkInvoices){
     assert.equal(await search.inputValue(),'');
     assert.deepEqual(await invoiceIds(),['i','second']);
   }
   await card.waitFor();
   if(process.env.SECTIONS_SCREENSHOTS)await card.screenshot({path:'work/sections-'+app+'-'+kind+'.png'});
   for(const [width,lang] of [[320,'ar'],[390,'fr'],[768,'tr'],[1280,'ru']]){
     await page.setViewportSize({width,height:844});
     await page.evaluate(l=>setLang(l),lang);
     await toggle.waitFor();
     if(await toggle.getAttribute('aria-expanded')==='true')await toggle.press('Escape');
     assert.equal(await toggle.getAttribute('aria-expanded'),'false');
     // Measure the same localized font and viewport on both sides of the tap.
     // The first frame starts any newly needed font loads after setLang().
     const settleLayout=()=>page.evaluate(async()=>{
       await new Promise(r=>requestAnimationFrame(r));
       await document.fonts.ready;
       await new Promise(r=>requestAnimationFrame(r));
     });
     await settleLayout();
     const closed=(await card.boundingBox()).height;
     const tray=card.locator(kind==='products'?'.pr-card-new-actions':'.inv-card-actions');
     assert.equal(await toggle.getAttribute('aria-controls'),await tray.getAttribute('id'));
     await toggle.tap();
     await secondary.waitFor();
     assert.equal(await toggle.getAttribute('aria-expanded'),'true');
     assert(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),app+' '+kind+' '+width+' overflow');
     const label=app+' '+kind+' '+width+' '+lang;
     const issue=await tray.evaluate(async el=>{
       await Promise.allSettled(el.getAnimations().filter(a=>['wow-record-open','wow-face-in'].includes(a.animationName)).map(a=>a.finished));
       const box=el.getBoundingClientRect(),card=el.closest('.wow-record'),outer=card.getBoundingClientRect();
       const header=card.querySelector('.wow-face-head')?.getBoundingClientRect();
       if(!header||header.bottom>box.top+1)return 'actions overlap header';
       if(box.top<outer.top-1||box.bottom>outer.bottom+1||box.left<outer.left-1||box.right>outer.right+1)return 'card clips tray';
       if(el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1)return 'tray needs internal scrolling';
       for(const button of el.querySelectorAll('button')){
         if(!button.getClientRects().length)continue;
         const r=button.getBoundingClientRect();
         if(r.top<box.top-1||r.bottom>box.bottom+1||r.left<box.left-1||r.right>box.right+1||
           r.height<43.9||r.width<43.9||button.scrollHeight>button.clientHeight+1||button.scrollWidth>button.clientWidth+1)
           return 'cropped or undersized '+button.innerText+' '+r.width+'×'+r.height;
       }
       return '';
     });
     assert.equal(issue,'',label+' '+issue);
     // A tall product picture may already leave enough space for the menu.
     await toggle.press('Escape');
     await secondary.waitFor({state:'hidden'});
     assert.equal(await toggle.getAttribute('aria-expanded'),'false');
     await settleLayout();
     const collapsed=await card.boundingBox();
     if(engine===webkit&&checkInvoices){
       // WebKit can reflow a narrow, localized card after the tray closes.
       assert(await tray.isHidden(),label+' tray is removed from layout');
       assert(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+' collapsed card fits');
       assert(await card.locator('.wow-invoice-shortcuts button').first().isVisible(),label+' primary action is restored');
     }else assert.ok(Math.abs(collapsed.height-closed)<=2,label+' collapse restores card height');
   }
   await page.setViewportSize({width:390,height:844});
   await page.evaluate(()=>setLang('ar'));
 }
 await page.context().setOffline(false);
 await page.evaluate(async()=>{
   const password='Local-Sections-Test-656';
   await WFAccountAccess.service.bootstrapOwner({name:'Owner',username:'fixture_owner',password});
   await WFAccountAccess.service.createAccount({name:'Sales',username:'fixture_sales',password,role:'sales',permissions:['invoices.view','products.view','customers.view']});
 });
 // Store the fixture as the owner before switching roles. A late database
 // refresh must see the same records as the employee, not an empty store.
 await seed();
 await page.evaluate(async()=>{
   for(const table of ['companies','products','invoices'])await dbPut(table,S[table][0]);
 });
 // Signing out locks the old form and reloads the entire app. Synchronize
 // with that navigation before interacting with the new sales session.
 await Promise.all([
   page.waitForEvent('framenavigated',{...startup,predicate:frame=>frame===page.mainFrame()}),
   page.evaluate(()=>WFAccountAccess.service.signOut()).catch(error=>{
     if(!/Execution context was destroyed|destroyed.*navigation/i.test(error.message))throw error;
   })
 ]);
 await page.waitForLoadState('domcontentloaded',startup);
 await page.locator('#wfAccountLoginUsername:enabled').waitFor(startup);
 await page.locator('#wfAccountLoginUsername').fill('fixture_sales');
 await page.locator('#wfAccountLoginPassword').fill('Local-Sections-Test-656');
 await page.locator('#wfAccountLoginForm [type=submit]').click();
 await page.waitForFunction(()=>WFAccountAccess.actor()?.username==='fixture_sales'&&document.documentElement.dataset.wfAccountState==='ready');
 await page.context().setOffline(true);
 await page.evaluate(async()=>{
   for(const table of ['companies','products','invoices'])S[table]=await dbGetAll(table);
 });
 for(const kind of ['companies','products','invoices']){
   await page.evaluate(id=>showPage(id),kind);
   const active=page.locator('#page-'+kind+'.active');
   await active.waitFor();
   assert(await active.locator('.wow-create').isHidden(),kind+' create');
   if(kind!=='companies'){
     const toggle=active.locator('.wow-record-toggle').first();
     await toggle.waitFor();
     await toggle.tap();
     assert.equal(await active.locator('button[onclick^="edit"]:visible,button[onclick^="delete"]:visible,[data-wf-mfg-action]:visible,button[onclick^="addPrToInv("]:visible').count(),0);
   }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',app,engine.name(),'mobile shortcuts, repeated touches, permissions, offline and 4 sizes');
 } finally {await browser.close();}
}
// Run full applications serially even with --test-concurrency=1. A top-level
// Promise.all bypasses that limit and competes for a shared runner's CPU.
for(const [engine,app] of [[chromium,'accounting'],[webkit,'accounting'],[webkit,'showroom']]){
 test(app+' responsive workspaces in '+engine.name(),()=>check(engine,app));
}
