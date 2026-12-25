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
 await page.addInitScript(()=>localStorage.setItem('wf_lang','ar'));
 await page.goto('https://workspace.test/'+app+'/');
 await page.locator('#mkWork').waitFor();
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(async()=>{
   const password='Local-Device-Test-656';
   await WFAccountAccess.service.bootstrapOwner({name:'Owner',username:'test_owner',password});
   await WFAccountAccess.service.createAccount({name:'Sales',username:'test_sales',password,role:'sales',permissions:['invoices.view','files.view']});
 });
 await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
 await page.locator('#wfAccountLoginUsername').fill('test_sales');
 await page.locator('#wfAccountLoginPassword').fill('Local-Device-Test-656');
 await page.locator('#wfAccountLoginForm [type=submit]').click();
 await page.waitForFunction(()=>WFAccountAccess.actor()?.username==='test_sales'&&document.documentElement.dataset.wfAccountState==='ready');
 assert(!await page.evaluate(()=>WFAccountAccess.can('accounts.edit')));
 await page.evaluate(()=>showPage('invoices',false));
 await page.locator('#page-invoices.active').waitFor();
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.equal(await page.locator('#wfPersonalDeviceSettings').count(),0,'no repeated device settings row on invoices');
 assert.equal(await page.locator('#wfSidebarDeviceSettings').count(),1,'personal settings remain in menu');
 await page.locator('#desktopSidebarToggle:visible,.page.active .wf-section-menu:visible').first().tap();
 const settingsGroup=page.locator('[data-wf-section=settings]');
 const groupToggle=settingsGroup.locator('.wf-group-toggle');
 if(await groupToggle.getAttribute('aria-expanded')==='false')await groupToggle.tap();
 const appPermissions=settingsGroup.locator('#wfSidebarAppPermissions');
 await appPermissions.tap();
 const devicePermissions=page.locator('#wfAppPermissions[open]');
 await devicePermissions.getByRole('heading',{name:'أذونات التطبيق'}).waitFor();
 await devicePermissions.getByRole('button',{name:'إغلاق'}).first().tap();
 await devicePermissions.waitFor({state:'hidden'});
 if(await page.locator('#sidebar.open').isVisible())await page.locator('#wfSidebarClose').tap();

 await page.context().setOffline(true);
 const launch=page.locator('#mark-device-tools'),panel=page.locator('#mark-device-panel');
 const location=panel.locator('[data-device-action=location]');
 const close=panel.locator('[data-device-action=close]');
 const picker=panel.locator('input[type=file]');
 const map=panel.locator('a');
 await page.evaluate(()=>{
   window.locations=[];
   Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,fail){locations.push({ok,fail});}}});
 });
 async function open(){
   await page.locator('#desktopSidebarToggle:visible,.page.active .wf-section-menu:visible').first().tap();
   await page.locator('#sidebar.open').waitFor();
   const group=page.locator('[data-wf-section=resources] .wf-group-toggle');
   if(await group.getAttribute('aria-expanded')==='false') await group.tap();
   const icon=launch.locator(':scope > .nav-icon svg');
   assert.equal(await icon.count(),1);
   assert.equal(await icon.getAttribute('aria-hidden'),'true');
   assert(await icon.isVisible());
   await launch.tap();
   await panel.waitFor();
   assert.equal(await page.locator('#sidebar.open').count(),0);
   assert.equal(await panel.locator(':scope > iframe').count(),0);
 }
 await open();
 assert.equal(await page.evaluate(()=>locations.length),0);
 assert(await panel.locator('[data-device-action=open]').isDisabled());
 await picker.setInputFiles({name:'العميل 106.txt',mimeType:'text/plain',buffer:Buffer.from('محتوى محلي')});
 await panel.locator('[data-device-action=open]').tap();
 await panel.locator('pre').waitFor();
 assert.equal(await panel.locator('pre').textContent(),'محتوى محلي');
 await location.tap();
 await page.evaluate(()=>{for(let n=0;n<12;n++)document.querySelector('[data-device-action=location]').click()});
 assert.equal(await page.evaluate(()=>locations.length),1);
 await page.evaluate(()=>locations[0].fail({code:1}));
 assert.match(await panel.textContent(),/إعدادات الجهاز/);
 assert(await location.isEnabled());
 await location.tap();
 await page.evaluate(()=>locations[1].ok({coords:{latitude:40.08,longitude:29.51,accuracy:25}}));
 assert.match(await panel.textContent(),/40\.080000,29\.510000/);
 assert(await map.isHidden());
 assert.equal(await map.getAttribute('href'),null);
 if(process.env.DEVICE_SCREENSHOTS)await page.screenshot({path:'work/device-'+app+'.png'});
 await page.context().setOffline(false);
 await map.waitFor();
 assert.match(await map.getAttribute('href'),/40\.080000%2C29\.510000/);
 await location.tap();
 await close.tap();
 await panel.waitFor({state:'hidden'});
 await page.context().setOffline(true);
 await open();
 await page.evaluate(()=>locations[2].ok({coords:{latitude:51.51,longitude:29.51,accuracy:25}}));
 assert.doesNotMatch(await panel.textContent(),/51\.510000|العميل|محتوى محلي/);
 assert.equal(await picker.evaluate(el=>el.files.length),0);
 for(const [width,height,lang] of [[320,568,'fr'],[390,844,'ru'],[667,375,'tr'],[820,1024,'en'],[1280,800,'ar']]){
   await page.setViewportSize({width,height});
   await page.evaluate(language=>setLang(language),lang);
   assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().bottom<=innerHeight+1),app+' '+lang+' overflow');
   assert.equal(await location.evaluate(el=>getComputedStyle(el).borderRadius),'14px');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',app,engine.name(),'drawer, files, offline, denied permission, retry, stale location, 5 locales');
 } finally {await browser.close();}
}
Promise.all([check(chromium,'accounting'),check(webkit,'showroom')]).catch(e=>{console.error(e);process.exitCode=1;});
