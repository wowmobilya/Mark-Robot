'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const launch=()=>process.env.BROWSER_ENGINE==='webkit'?webkit.launch():chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});

test('server login animation uses real health, frameless robot and preserves form in mobile/RTL',async()=>{
 const browser=await launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  let state='ready',requests=0;
  await page.route('https://wow-login.invalid/**',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname==='/service/health'){
    requests++;
    if(state==='unreachable')return route.abort('connectionrefused');
    const ok=state==='ready';
    return route.fulfill({status:ok?200:503,json:{service:'mark-robot',ok,checkedAt:'2026-11-23T14:00:00.000Z'}});
   }
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:
    '<!doctype html><meta charset="utf-8"><html lang="ar" dir="rtl" style="--brand-primary:#3f7c94;--bg:#eaf2f6;--card:#fff;--input:#f8fbfc;--text:#102c3c;--text2:#516575;--border:#dbe4e8;--ui-accent:#3f7c94;--ui-control:12px">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><main><header><div class="platform-brand"><h1>Mark Admin</h1></div></header>'+
    '<section id="content"><form class="platform-login"><label>الاسم<input autocomplete="username"></label><label>كلمة المرور<input type="password"></label>'+
    '<button type="submit">تسجيل الدخول</button></form></section><p id="status" role="status"></p><nav class="platform-app-actions">Mark Robot</nav></main></html>'});
   return route.abort();
  });
  await page.goto('https://wow-login.invalid/');
  await page.addStyleTag({path:path.resolve(__dirname,'../platform/dashboard.css')});
  await page.addStyleTag({path:path.resolve(__dirname,'../platform/login-experience.css')});
  await page.addScriptTag({path:path.resolve(__dirname,'../platform/login-experience.js')});
  await page.evaluate(()=>{
   window.experience=window.WFPlatformLoginExperience.mount({
    content:document.querySelector('#content'),form:document.querySelector('form'),
    feedback:document.querySelector('#status'),language:'ar',endpoint:'/service'
   });
  });
  const experience=page.locator('.platform-auth-experience');
  await experience.getByText('السيرفر يستجيب').waitFor();
  assert(requests>0,'health requires a real request, not a staged animation');
  assert.equal(await experience.getAttribute('data-phase'),'ready');
  assert.equal(await experience.locator('.platform-auth-face').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await experience.locator('.platform-auth-face').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  assert.equal(await experience.locator('.platform-auth-mouth').count(),1);
  assert.equal(await experience.locator('.platform-auth-nose').count(),1);
  assert.equal(await experience.locator('.platform-auth-blink').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  for(const size of [{width:320,height:568},{width:390,height:844},{width:430,height:932},{width:1024,height:768}]){
   await page.setViewportSize(size);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const values=await page.evaluate(()=>{
    const box=document.querySelector('.platform-login').getBoundingClientRect();
    return {scroll:document.documentElement.scrollWidth,width:innerWidth,
      left:box.left,right:box.right,inputs:[...document.querySelectorAll('.platform-login input')].map(x=>x.getBoundingClientRect().width)};
   });
   assert(values.scroll<=values.width+1,JSON.stringify({size,values}));
   assert(values.left>=-1&&values.right<=values.width+1,JSON.stringify({size,values}));
   assert(values.inputs.every(w=>w>110),JSON.stringify({size,values}));
   assert.equal(await page.locator('.platform-login').getAttribute('data-wf-native-keyboard'),'');
   if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'admin-'+size.width+'.png')});
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('.platform-login input').first().fill('native-founder');
  await page.locator('.platform-login input[type=password]').fill('native-fixture');
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:400});visualViewport.dispatchEvent(new Event('resize'));});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const keyboard=await page.locator('main').evaluate(main=>({height:main.clientHeight,controls:[...main.querySelectorAll('.platform-login input,.platform-login button[type=submit]')].map(n=>n.getBoundingClientRect().toJSON())}));
  assert.equal(keyboard.height,400);
  for(const r of keyboard.controls)assert.ok(r.top>=0&&r.bottom<=400&&r.left>=0&&r.right<=390,JSON.stringify(keyboard));
  assert.equal(await page.locator('.platform-login input').first().inputValue(),'native-founder');
  if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'admin-native-keyboard.png')});
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:844});visualViewport.dispatchEvent(new Event('resize'));document.activeElement.blur();});
  const beforeRetry=requests;
  state='unreachable';
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await experience.getByText('لا يمكن الوصول إلى السيرفر').waitFor();
  state='ready';
  await experience.getByText('السيرفر يستجيب').waitFor({timeout:6000});
  assert.equal(requests,beforeRetry+2);
  state='unreachable';
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await experience.getByText('لا يمكن الوصول إلى السيرفر').waitFor();
  assert.equal(await experience.getAttribute('data-phase'),'unreachable');
  await page.evaluate(()=>{document.querySelector('.platform-login button').disabled=true;});
  await experience.getByText('جارٍ التحقق من بيانات الدخول…').waitFor();
  await page.evaluate(()=>{
   document.querySelector('#status').textContent='فشل الدخول';
   document.querySelector('.platform-login button').disabled=false;
  });
  await experience.getByText('راجع رسالة تسجيل الدخول أدناه').waitFor();
  const beforeDispose=requests;
  await page.evaluate(()=>window.experience.dispose());
  await page.waitForTimeout(1400);
  assert.equal(requests,beforeDispose,'no queued health check after sign-in or closing the panel');
  assert.equal(await page.locator('.platform-auth-experience').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('platform-auth-screen')),false);
 }finally{await browser.close();}
});

test('actual founder entry keeps native credentials visible in full page and keyboard viewports',async t=>{
 const fs=require('node:fs'),root=path.resolve(__dirname,'..'),origin='https://admin-entry.test';
 const browser=await launch();t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname.endsWith('wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,endpoint:origin+'/service',workspaceId:'60000000-0000-4000-8000-000000000068',publishableKey:'test'})});
  if(u.pathname==='/service/health')return route.fulfill({json:{service:'mark-robot',ok:true}});
  if(u.pathname==='/service')return route.fulfill({status:401,json:{ok:false,error:{code:'BAD_CREDENTIALS'}}});
  const file=path.resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));
  return file.startsWith(root+path.sep)&&fs.statSync(file,{throwIfNoEntry:false})?.isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
 });
 const page=await context.newPage();await page.goto(origin+'/platform/');await page.locator('.platform-login').waitFor();
 for(const [width,height,lang]of [[320,568,'ar'],[390,844,'en'],[430,932,'ar'],[820,1060,'ru'],[1024,768,'fr'],[1280,860,'tr']]){
  await page.emulateMedia({colorScheme:width>=820?'dark':'light',reducedMotion:'reduce'});
  await page.setViewportSize({width,height});await page.locator('.platform-auth-language').click();await page.locator('[data-lang-choice="'+lang+'"]').click();
  const form=page.locator('.platform-login');await form.waitFor();
  const inputs=form.locator('input:not([type=checkbox])');
  if(width!==320){
    assert.equal(await inputs.first().inputValue(),'native-founder');
    assert.equal(await inputs.last().inputValue(),'');
  }
  await inputs.first().fill('native-founder');await inputs.last().fill('Fixture-Native-282');
  const fit=await form.evaluate(f=>({controls:[...f.querySelectorAll('input:not([type=checkbox]),button')].map(n=>n.getBoundingClientRect().toJSON()),docWidth:document.documentElement.scrollWidth}));
  assert.ok(fit.docWidth<=width+1);for(const r of fit.controls)assert.ok(r.left>=0&&r.right<=width&&r.top>=0&&r.bottom<=height,JSON.stringify({width,fit}));
  assert.equal(await inputs.first().getAttribute('autocomplete'),'username');assert.equal(await inputs.last().getAttribute('autocomplete'),'current-password');
  assert.equal(await form.locator('.platform-auth-field .platform-auth-symbol svg').count(),2);
  assert.equal(await form.locator('button[type=submit]').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(9, 116, 110)');
  assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
  const eye=form.locator('.platform-password button');
  await eye.tap();assert.equal(await inputs.last().getAttribute('type'),'text');
  await eye.focus();await page.keyboard.press('Enter');assert.equal(await inputs.last().getAttribute('type'),'password');
  assert.equal(await inputs.last().inputValue(),'Fixture-Native-282');
  assert.equal(await page.locator('.platform-auth-stage').getAttribute('data-art'),'ready');
  if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'actual-admin-'+width+'-'+lang+'.png')});
 }
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:400});visualViewport.dispatchEvent(new Event('resize'));});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const form=page.locator('.platform-login');const bounds=await form.evaluate(f=>[...f.querySelectorAll('input:not([type=checkbox]),button')].map(n=>n.getBoundingClientRect().toJSON()));
 for(const r of bounds)assert.ok(r.top>=0&&r.bottom<=400,JSON.stringify(bounds));
 assert.equal(await page.locator('#wfTouchKeyboardEditor').count(),0);
 if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'actual-admin-native-keyboard.png'),clip:{x:0,y:0,width:390,height:400}});
});

test('first phone visit keeps permissions optional and separate from account registration',async t=>{
 const browser=await launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 15) Mobile',reducedMotion:'reduce',serviceWorkers:'block'});
 page.setDefaultTimeout(4200);
 const failures=[];
 page.on('pageerror',e=>failures.push(e.message));
 await page.addInitScript(()=>{
   window.counts={camera:0,tracks:0,push:0,accounts:0};
   const status=new EventTarget();status.state=location.search==='?blocked'?'denied':'prompt';
   Object.defineProperty(navigator,'permissions',{value:{query:async()=>status}});
   Object.defineProperty(navigator,'mediaDevices',{value:location.search==='?unsupported'?{}:{getUserMedia:async opt=>{
     if(opt.audio!==false||!opt.video)throw Error('Unexpected media capture');
     counts.camera++;
     if(location.search==='?delay')await new Promise(resolve=>window.complete=resolve);
     return {getTracks:()=>[{stop:()=>counts.tracks++}]};
   }}});
   window.PushManager=function(){};
   Object.defineProperty(window,'Notification',{configurable:true,value:{
     permission:location.search==='?unsupported'?'granted':'default',requestPermission:async()=>{
       counts.push++;
       if(location.search==='?pending')await new Promise(resolve=>window.complete=resolve);
       return 'denied';
     }
   }});
   window.WFPush={subscribe:()=>{counts.accounts++;}};
 });
 await page.route('https://phone.example/**',r=>{
   const url=new URL(r.request().url());
   if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:
    '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<main><header></header><section id="content"><form class="platform-login"><input autocomplete="username"><button type="submit">دخول</button></form></section></main>'+
    '<link rel="stylesheet" href="/login-experience.css"><script src="/login-experience.js"></script>'+
    '<script>window.entry=WFPlatformLoginExperience.mount({content:document.querySelector("#content"),form:document.querySelector("form")})</script></html>'});
   if(/^\/(login-experience\.(js|css)|admin-icon-192\.png)$/.test(url.pathname))return r.fulfill({path:path.resolve(__dirname,'../platform/'+url.pathname.slice(1))});
   return r.abort();
 });
 const loc=s=>page.locator(s),dialog=loc('dialog.ma-device-prompt');
 await page.goto('https://phone.example/');
 await dialog.waitFor();
 assert.equal(await dialog.locator('[data-permission]').count(),2);
 assert.deepEqual(await page.evaluate(()=>counts),{camera:0,tracks:0,push:0,accounts:0});
 for(const width of [320,390,820]){
   await page.setViewportSize({width,height:width===320?530:810});
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().bottom<=innerHeight));
 }
 await loc('[data-permission=notifications]').tap();
 await loc('[data-permission=notifications][data-state=denied]').waitFor();
 await loc('[data-permission=camera]').tap();
 await loc('[data-permission=camera][data-state=granted]').waitFor();
 assert.deepEqual(await page.evaluate(()=>counts),{camera:1,tracks:1,push:1,accounts:0});
 await loc('.ma-device-continue').tap();
 await loc('input').fill('unchanged');
 await loc('.ma-device-access').tap();await page.keyboard.press('Escape');
 assert.equal(await loc('input').inputValue(),'unchanged');
 await page.reload();await loc('.ma-device-access').waitFor();
 assert.equal(await dialog.isVisible(),false);
 await page.evaluate(()=>localStorage.clear());
 await page.goto('https://phone.example/?delay');
 await loc('[data-permission=camera]').tap();await loc('.ma-device-later').tap();
 await page.evaluate(()=>{entry.dispose();window.complete();});
 await page.waitForFunction(()=>counts.tracks===1);
 assert.equal(await dialog.count(),0);
 const all=loc('.ma-device-all');
 for(const scenario of ['batch','pending','blocked','unsupported']){
   await page.evaluate(()=>localStorage.clear());
   await page.goto('https://phone.example/?'+scenario);
   if(scenario==='unsupported'){
     await loc('.ma-device-access').tap();
     await loc('[data-permission=camera][data-state=missing]').waitFor();
     assert.equal(await all.isVisible(),false);
     assert.deepEqual(await page.evaluate(()=>counts),{camera:0,tracks:0,push:0,accounts:0});
     continue;
   }
   await dialog.waitFor();
   assert.equal(await all.textContent(),'تفعيل جميع الأذونات');
   await all.tap();
   if(scenario==='pending'){
     await page.waitForFunction(()=>window.complete);
     assert.equal(await all.isDisabled(),true);
     await loc('.ma-device-later').tap();await loc('.ma-device-access').tap();
     await page.evaluate(()=>window.complete());
     assert.equal(await all.isEnabled(),true);
   }else{
     await loc('[data-permission=notifications][data-state=denied]').waitFor();
     assert.equal(await all.isVisible(),false);
   }
   const enabled=scenario==='batch'?1:0;
   assert.deepEqual(await page.evaluate(()=>counts),{camera:enabled,tracks:enabled,push:1,accounts:0});
   await loc('.ma-device-continue').tap();
 }
 assert.deepEqual(failures,[]);
});
