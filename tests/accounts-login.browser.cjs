'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const markShellPromptsSeen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://entry.test';
const workspace='60000000-0000-4000-8000-000000000068';
const launch=()=>process.env.BROWSER_ENGINE==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const face='.wf-login-face',trigger='#wfAccountLanguage',dialog='#wfAccountLanguageDialog';
const user='#wfAccountLoginUsername',pass='#wfAccountLoginPassword',submit='#wfAccountLoginForm [type=submit]';
async function app(context,remote,options={}){
  let rejectLogin;
  const requested=new Promise(resolve=>{rejectLogin=resolve;});
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
    if(options.driveGate&&url.pathname.endsWith('/google-drive-config.js'))await options.driveGate;
    if(options.holdResume&&url.pathname==='/accounts-access.js'){
      const source=fs.readFileSync(path.join(root,'accounts-access.js'),'utf8');
      return route.fulfill({contentType:'application/javascript',body:source.replace('resumeVerification=fresh()', 'resumeVerification=Promise.resolve(window.__pausedResume).then(fresh)')});
    }
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,endpoint:origin+'/service',workspaceId:workspace,publishableKey:'test'})});
    if(url.pathname==='/service'){
      const action=route.request().postDataJSON()?.action;
      if(options.verifyRecovery&&action.startsWith('recovery.')){
        const data=route.request().postDataJSON();
        if(action==='recovery.status')return route.fulfill({json:{ok:true,configured:true,required:true,reauthenticate:false}});
        if(action==='recovery.send'&&data.email==='tester@example.org')return route.fulfill({json:{ok:true,accepted:true,requestId:'fixture-enroll'}});
        if(action==='recovery.confirm'&&data.requestId==='fixture-enroll'&&data.code==='021345')return route.fulfill({json:{ok:true,verified:true}});
        return route.fulfill({status:422,json:{ok:false,error:{code:'INVALID_CODE'}}});
      }
      if(options.designerEmployee&&['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action)){
        const actor=options.designerEmployee,body=route.request().postDataJSON();
        if(action==='auth.signIn'&&(body.username!==actor.username||body.password!=='Design-Employee-Test-393'))return route.fulfill({status:401,json:{ok:false,error:{code:'BAD_CREDENTIALS'}}});
        return route.fulfill({json:{ok:true,workspaceId:workspace,identity:{currentAccount:actor,accounts:[actor],audit:[]},
          session:{access_token:'fixture-design-access',refresh_token:'fixture-design-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
      }
      if(action==='auth.signIn'&&options.pending)return route.fulfill({json:{ok:true,pendingApproval:true,workspaceId:workspace}});
      if(action==='auth.signIn'){
        const released=new Promise(resolve=>rejectLogin(resolve));await released;
        return route.fulfill({status:401,json:{ok:false,error:{code:'BAD_CREDENTIALS'}}});
      }
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:!!options.recovery}});
    }
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path:file});
  });
  const page=await context.newPage();
  await page.goto(origin+(remote?'/?wf-cloud=employee&workspace='+workspace:'/'),{waitUntil:options.driveGate?'domcontentloaded':'load'});
  if(!remote){
    await page.waitForFunction(()=>window.WFAccountAccess&&document.documentElement.dataset.wfAccountState==='ready');
    await page.evaluate(async()=>{
      window.wfBackupCloseRestoreModal?.();
      await WFAccountAccess.service.bootstrapOwner({name:'Fixture owner',username:'entry_owner',password:'Owner-Entry-Test-268'});
      await WFAccountAccess.service.createAccount({role:'sales',name:'Fixture sales',username:'entry_sales',password:'Sales-Entry-Test-268',permissions:['invoices.view']});
    });
    if(options.keepOwner)return {page,requested};
    await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
  }
  await page.locator(user).waitFor();return {page,requested};
}
async function choose(page,lang){
  await page.locator(trigger).click();await page.locator(dialog+' [data-lang="'+lang+'"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.locator(trigger).evaluate(el=>el===document.activeElement),true);
}
test('mobile startup paints the verified route and its permitted dock together on first visit and reload',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  for(const theme of ['light','dark']){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:theme,serviceWorkers:'block'});
    await markShellPromptsSeen(context);
    await context.addInitScript(theme=>{
      localStorage.setItem('wf_theme',theme);
      const frame=window.requestAnimationFrame.bind(window),pending=[];
      // Keep normal layout, account reads and route activation live. Delay only the
      // contextual menu's queued redraw to reproduce the startup ordering race.
      window.requestAnimationFrame=callback=>{
        if(callback.name==='sync'&&new Error().stack.includes('context-nav.js'))return pending.push(callback);
        return frame(callback);
      };
      window.releaseDockFrames=()=>{window.requestAnimationFrame=frame;pending.splice(0).forEach(fn=>frame(fn));};
      window.dockStartup={emptyFrames:0,first:null};
      function check(){
        const nav=document.getElementById('wowHomeDock'),root=document.documentElement;
        if(nav&&root.dataset.wfAccountState==='ready'&&!root.classList.contains('wf-booting')){
          const shown=el=>el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible';
          const routes=Array.from(nav.querySelectorAll('[data-wow-route]')).filter(shown).map(button=>button.dataset.wowRoute);
          if(shown(nav)&&!routes.length)window.dockStartup.emptyFrames++;
          const page=document.querySelector('.page.active');
          if(!window.dockStartup.first)window.dockStartup.first={visible:shown(nav),routes,theme:root.dataset.theme,page:page&&shown(page)&&page.id};
        }
        if(!window.dockStartup.first)frame(check);
      }
      frame(check);
    },theme);
    const {page}=await app(context,false,{keepOwner:true});
    for(const visit of ['cold','reload']){
      if(visit==='reload')await page.reload();
      await page.waitForFunction(()=>window.dockStartup.first);
      const startup=await page.evaluate(()=>window.dockStartup),hint=JSON.stringify({theme,visit,startup});
      assert.equal(startup.emptyFrames,0,hint);assert.equal(startup.first.visible,true,hint);
      assert.equal(startup.first.page,'page-dashboard',hint);
      assert.equal(startup.first.theme,theme,hint);
      assert.deepEqual(startup.first.routes,['cashboxes','reports','add-product','invoices','global-search'],hint);
      await page.evaluate(()=>window.releaseDockFrames());
    }
    await page.evaluate(()=>window.wfBackupCloseRestoreModal?.());
    await page.locator('#wowHomeDock [data-wow-route="reports"]').click();
    await page.locator('#page-reports.active').waitFor();
    await context.close();
  }
});
test('mobile password control preserves input, selection and masks on leaving or inactivity',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,false);await choose(page,'ar');
  const field=page.locator(pass),eye=page.locator('#wfAccountLoginForm .wf-login-visibility');
  await field.fill('abc12');await field.evaluate(el=>el.setSelectionRange(2,4));
  const rect=await eye.boundingBox();assert.ok(rect.width>=44&&rect.height>=44);
  await eye.tap();assert.equal(await field.getAttribute('type'),'text');
  assert.equal(await eye.getAttribute('aria-pressed'),'true');
  assert.deepEqual(await field.evaluate(el=>[el.selectionStart,el.selectionEnd]),[2,4]);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  assert.equal(await field.getAttribute('type'),'password');assert.equal(await field.inputValue(),'abc12');
  assert.equal(await eye.getAttribute('aria-pressed'),'false');
  await page.clock.install();await eye.tap();await page.clock.fastForward(20000);
  await field.fill('abc123');await page.clock.fastForward(15000);
  assert.equal(await field.getAttribute('type'),'text');
  await page.clock.fastForward(16000);
  assert.equal(await field.getAttribute('type'),'password');assert.equal(await field.inputValue(),'abc123');
  assert.equal(await eye.getAttribute('aria-pressed'),'false');await context.close();
});
test('actual main shell presents Mark, five translated flag choices and accessible entry controls across viewports',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const {page}=await app(context,false);
  assert.equal(await page.locator(face+' svg rect').count(),0);
  const mark=page.locator(face+' .wow-mark-silver');
  assert.equal(await mark.locator('img').getAttribute('src'),'/android-updates/icon-192.png');
  assert.equal(await mark.evaluate(node=>getComputedStyle(node).filter),'grayscale(1)');
  assert.equal(await mark.locator('.wow-login-frown path').count(),4);
  assert.equal(await page.locator('.wf-login-onboarding > details[data-qr-type=company]').count(),1);
  assert.equal(await page.locator('#wowEntryOptions').getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator(user).getAttribute('autocomplete'),'username');
  assert.equal(await page.locator(pass).getAttribute('autocomplete'),'current-password');
  await page.locator(user).fill('entry_sales');await page.locator(pass).fill('Sales-Entry-Test-268');
  assert.equal(await page.locator(face).getAttribute('data-pose'),'password');
  await page.locator('#wfAccountLoginForm .wf-login-visibility').click();assert.equal(await page.locator(pass).getAttribute('type'),'text');
  await page.locator('#wfAccountLoginForm .wf-login-visibility').click();assert.equal(await page.locator(pass).getAttribute('type'),'password');
  for(const [lang,width,height] of [['en',1440,900],['ar',320,568],['fr',390,844],['tr',667,320],['ru',768,1024]]){
    await page.setViewportSize({width,height});await choose(page,lang);
    assert.equal(await page.locator('#wfAccountLock').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    await page.locator(trigger).click();
    assert.equal(await page.locator(dialog+' .wf-login-language-option svg.wf-flag').count(),5);
    assert.equal(await page.locator(dialog+' [aria-pressed=true]').getAttribute('data-lang'),lang);
    assert.equal(await page.locator(dialog).evaluate(el=>el.scrollHeight<=el.clientHeight+1&&[...el.querySelectorAll('button')].every(b=>{
      const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })),true);
    await page.keyboard.press('Escape');await page.locator(dialog).waitFor({state:'hidden'});
    const layout=await page.locator('#wfAccountLock').evaluate(lock=>({
      width:lock.clientWidth,scroll:lock.scrollWidth,
      controls:[...lock.querySelectorAll('#wfAccountLoginForm input,.wf-account-login-submit,.wf-login-language,#wfAccountLoginForm .wf-login-visibility,#wowEntryOptions')].map(n=>n.getBoundingClientRect().toJSON())
    }));
    assert(layout.scroll<=layout.width+1,JSON.stringify({lang,layout}));
    for(const rect of layout.controls)assert(rect.x>=0&&rect.right<=width+1&&rect.height>=44,JSON.stringify({lang,rect,layout}));
    assert.equal(await page.locator(pass).inputValue(),'Sales-Entry-Test-268');
    if(process.env.ENTRY_SCREENSHOTS){
      await page.locator('#wfAccountLock').evaluate(el=>el.scrollTop=0);
      await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'login-'+lang+'-'+width+'.png')});
    }
  }
  await page.locator('html').evaluate(n=>{n.dataset.theme='dark';n.dataset.wfMotion='reduced';});
  assert.equal(await page.locator('.wf-login-face .wow-lid').first().evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('html').evaluate(n=>n.dataset.wfMotion='auto');
  assert.equal(await page.locator('.wf-login-face .wow-lid').first().evaluate(n=>getComputedStyle(n).animationName),'none');
  await choose(page,'ar');
  if(process.env.ENTRY_SCREENSHOTS){await page.setViewportSize({width:320,height:568});await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'login-ar-dark.png')});}
  await page.locator(submit).click();
  await page.waitForFunction(()=>WFAccountAccess.actor()?.username==='entry_sales'&&document.documentElement.dataset.wfAccountState==='ready'&&document.querySelector('.page.active')?.id==='page-invoices');
  assert.equal(await page.evaluate(()=>window.WFAppUpdates.getSafety().dirty),false);
});
test('remote sign-in provides localized validation, server feedback and a live checking pose while credentials stay native',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  const {page,requested}=await app(context,true);await choose(page,'en');
  await page.locator(submit).click();assert.match(await page.locator('#wfAccountLoginStatus').innerText(),/Enter your username/);
  await page.locator(user).fill('synthetic_employee');await page.locator(submit).click();
  assert.match(await page.locator('#wfAccountLoginStatus').innerText(),/Enter your password/);
  await page.locator(pass).fill('Synthetic-Credential-268');await page.locator(submit).click();
  const release=await requested;
  try{
    assert.equal(await page.locator(face).getAttribute('data-pose'),'checking');
    assert.equal(await page.locator('#wfAccountLoginForm').getAttribute('aria-busy'),'true');
    assert.equal(await page.locator(pass).inputValue(),'');
  }finally{release();}
  await page.waitForFunction(()=>document.querySelector('.wf-login-face').dataset.pose==='error');
  assert.match(await page.locator('#wfAccountLoginStatus').innerText(),/username or password/);
  await choose(page,'fr');assert.match(await page.locator('#wfAccountLoginStatus').innerText(),/incorrect/);
  assert.equal(await page.locator('#wfAccountLock').isVisible(),true);
  await page.reload();await page.locator(user).waitFor();
  assert.equal(await page.locator('#wfAccountLock').getAttribute('lang'),'fr');
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  const failedProof=await context.newPage();
  await failedProof.goto(origin+'/?wf-cloud=employee&workspace='+workspace+'#wf-device-pair=invalid');
  await failedProof.locator(user).waitFor();
  assert.equal(new URL(failedProof.url()).hash,'');
  assert.match(await failedProof.locator('#wfAccountLoginStatus').innerText(),/code de connexion/);
  assert.equal(await failedProof.locator(face).getAttribute('data-pose'),'error');
});
for(const behavior of ['unsupported','empty','stalled','formats-stalled'])test('onboarding decodes actual QR pixels with a '+behavior+' native detector',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'en');
  await page.addScriptTag({path:path.join(root,'vendor/zxing-browser.min.js')});
  const reader=page.locator('#wfEntrySheet-companyQr');
  await page.locator('#wowEntryOptions').click();
  await page.evaluate(({workspace,behavior})=>{
    const code=location.origin+'/?wf-cloud=employee&workspace='+workspace+'&join=1';
    const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
    const context=canvas.getContext('2d'),writer=new ZXingBrowser.BrowserQRCodeSvgWriter();
    const svg=writer.write(code,640,640),img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    // Supply real QR pixels through the media element without a physical device.
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,get(){return this.testStream||null;},set(stream){this.testStream=stream;}});
    Object.defineProperty(HTMLMediaElement.prototype,'readyState',{configurable:true,get(){return 4;}});
    HTMLMediaElement.prototype.play=async()=>{};
    Object.defineProperty(HTMLVideoElement.prototype,'videoWidth',{configurable:true,get(){return 640;}});
    Object.defineProperty(HTMLVideoElement.prototype,'videoHeight',{configurable:true,get(){return 640;}});
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(input,...args){return draw.call(this,input instanceof HTMLVideoElement?canvas:input,...args);};
    window.nativeCalls=0;window.releasedTracks=0;
    window.BarcodeDetector=class{
      static getSupportedFormats(){return behavior==='formats-stalled'?new Promise(()=>{}):Promise.resolve(['qr_code']);}
      async detect(){
        window.nativeCalls++;
        if(behavior==='stalled')return new Promise(()=>{});
        if(behavior==='empty')return [];
        throw new DOMException('Fixture native backend','NotSupportedError');
      }
    };
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{}});
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{
      await img.decode();context.fillStyle='white';context.fillRect(0,0,640,640);context.drawImage(img,0,0,640,640);
      return {getTracks:()=>[{stop(){window.releasedTracks++;sessionStorage.setItem('scanResult',JSON.stringify([nativeCalls,releasedTracks]));}}]};
    }});
  },{workspace,behavior});
  await reader.locator('.wf-entry-camera').click();
  await page.waitForURL(url=>url.searchParams.get('join')==='1',{timeout:9000});
  await reader.locator('.wf-join-form').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('workspace'),workspace);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('scanResult'))),
    [behavior==='formats-stalled'?0:behavior==='empty'?4:1,1]);
  assert.equal(await page.locator('#wfAccountLock').isVisible(),true);
});

async function assertEntryFits(page,{keyboard=false}={}){
  const result=await page.locator('#wfAccountLock').evaluate((gate,keyboard)=>{
    const bounds=gate.getBoundingClientRect(),problems=[];
    if(gate.scrollHeight>gate.clientHeight+1||gate.scrollWidth>gate.clientWidth+1||gate.scrollTop>1)
      problems.push('gate '+[gate.clientWidth,gate.clientHeight,gate.scrollWidth,gate.scrollHeight,gate.scrollTop].join('/'));
    const shell=gate.querySelector('.wf-account-login'),pad=gate.querySelector('#wfTouchKeyboard[open]');
    if(keyboard&&!pad)problems.push('Missing open keyboard');
    const nodes=[...shell.querySelectorAll('button,input,summary,a[href]'),...(pad?pad.querySelectorAll('button,input'):[])];
    for(const node of nodes){
      if(node.disabled||!node.checkVisibility({visibilityProperty:true})||node.closest('dialog:not([open]),[hidden]'))continue;
      const closed=node.closest('details:not([open])');if(closed&&!closed.querySelector('summary').contains(node))continue;
      const rect=node.getBoundingClientRect();if(!rect.width||!rect.height)continue;
      const name=node.dataset.key||node.getAttribute('aria-label')||node.name||node.textContent.trim();
      if(rect.left<bounds.left-1||rect.right>bounds.right+1||rect.top<bounds.top-1||rect.bottom>bounds.bottom+1)
        problems.push('outside '+name+' '+[rect.left,rect.top,rect.right,rect.bottom].map(Math.round));
      else{
        const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        if(!node.contains(hit)&&!(node.labels&&[...node.labels].some(label=>label.contains(hit))))
          problems.push('covered '+name+' by '+(hit?.className||hit?.tagName));
      }
    }
    if(pad){const keys=pad.querySelector('.wf-tk-body');if(keys&&keys.scrollHeight>keys.clientHeight+1)problems.push('scrolling keys');}
    return problems;
  },keyboard);
  assert.deepEqual(result,[]);
}
test('the complete company entry fits the visual viewport in both directions without scrolling to any action',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true);
  for(const [width,height,language] of [[320,568,'ar'],[320,568,'fr'],[390,844,'ru'],[568,320,'fr'],[667,320,'ar'],[768,1024,'en'],[1024,768,'tr'],[1440,900,'en']]){
    await page.setViewportSize({width,height});await choose(page,language);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await assertEntryFits(page);
    if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'entry-'+width+'x'+height+'-'+language+'.png')});
  }
});

test('native sign-in keeps the original fields and submit above the device keyboard across mobile and desktop',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  await context.addInitScript(()=>localStorage.setItem('wf_touch_keyboard_mode','wow'));
  const {page}=await app(context,true);await choose(page,'ar');
  await page.evaluate(()=>{window.savedLoginForm=document.querySelector('#wfAccountLoginForm');Object.defineProperty(visualViewport,'height',{configurable:true,get(){return window.fixtureKeyboardHeight||innerHeight;}});});
  for(const [width,height,lang]of [[320,568,'ar'],[390,844,'en'],[430,932,'ar'],[1024,768,'fr']]){
    await page.evaluate(()=>{window.fixtureKeyboardHeight=0;visualViewport.dispatchEvent(new Event('resize'));});
    await page.setViewportSize({width,height});await choose(page,lang);
    await page.locator(user).tap();await page.locator(user).fill('native_employee');
    await page.locator(pass).tap();await page.keyboard.insertText('Native-Only-282');
    await page.evaluate(()=>{window.fixtureKeyboardHeight=400;visualViewport.dispatchEvent(new Event('resize'));});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#wfTouchKeyboard[open],#wfTouchKeyboardEditor').count(),0);
    assert.equal(await page.locator(user).inputValue(),'native_employee');
    assert.equal(await page.locator(pass).getAttribute('type'),'password');
    assert.equal(await page.evaluate(()=>window.savedLoginForm===document.querySelector('#wfAccountLoginForm')),true);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf_touch_keyboard_mode')),'wow','native login leaves the preference for other app fields unchanged');
    const bounds=await page.locator('#wfAccountLock').evaluate(g=>({bottom:g.getBoundingClientRect().bottom,scroll:g.scrollHeight,height:g.clientHeight,controls:[...g.querySelectorAll('#wfAccountLoginUsername,#wfAccountLoginPassword,.wf-account-login-submit')].map(n=>n.getBoundingClientRect().toJSON())}));
    assert.equal(bounds.bottom,400);
    for(const r of bounds.controls)assert.ok(r.top>=0&&r.bottom<=400&&r.left>=0&&r.right<=width&&r.height>=44,JSON.stringify({width,bounds}));
    assert.equal(await page.locator(pass).evaluate(n=>document.activeElement===n),true);
    if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'native-keyboard-'+width+'-'+lang+'.png'),clip:{x:0,y:0,width,height:400}});
    await page.locator(pass).fill('');
  }
  const remember=page.locator('.wf-account-remember input');assert.equal(await remember.isChecked(),true);await remember.uncheck();assert.equal(await remember.isChecked(),false);
  await page.evaluate(()=>{window.fixtureKeyboardHeight=0;visualViewport.dispatchEvent(new Event('resize'));document.activeElement.blur();});
  await page.setViewportSize({width:320,height:568});
  await page.addStyleTag({content:'#wfAccountLock{font-size:200%}#wfAccountLock label,#wfAccountLock button{font-size:inherit!important}'});
  for(const selector of [user,pass,submit]){const field=page.locator(selector);await field.scrollIntoViewIfNeeded();await field.focus();assert.equal(await field.evaluate(n=>document.activeElement===n),true);}
  assert.equal(await page.locator('#wfAccountLock').evaluate(n=>getComputedStyle(n).overflowY),'auto','large text keeps a real scrolling escape');
});

test('the shared QR reader fits a phone, closing releases the camera and restores the trigger and sign-in draft',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'en');
  await page.locator(user).fill('existing-draft');await page.locator(pass).fill('fixture-draft');
  const trigger=page.locator('#wowEntryOptions'),reader=page.locator('#wfEntrySheet-companyQr');
  await trigger.tap();await reader.locator('.wf-entry-sheet-close').waitFor();
  await assertPanelFits(reader);
  await page.evaluate(()=>{
    window.closedTracks=0;window.scanCalls=0;
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{}});
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>({getTracks:()=>[{stop(){closedTracks++;}}]})});
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,set(stream){this.fakeStream=stream;},get(){return this.fakeStream;}});
    HTMLMediaElement.prototype.play=async()=>{};window.BarcodeDetector=class{async detect(){scanCalls++;return [];}};
  });
  await reader.locator('.wf-entry-camera').tap();
  await reader.locator('.wf-entry-stop').waitFor();
  await page.keyboard.press('Escape');await page.waitForFunction(()=>window.closedTracks===1);
  assert.equal(await trigger.evaluate(n=>document.activeElement===n),true);
  await trigger.tap();assert.equal(await reader.locator('video').isVisible(),false);
  await reader.locator('.wf-entry-sheet-close').tap();
  assert.equal(await trigger.getAttribute('aria-expanded'),'false');
  await assertEntryFits(page);
  assert.equal(await page.locator(user).inputValue(),'existing-draft');assert.equal(await page.locator(pass).inputValue(),'fixture-draft');
});

async function assertPanelFits(panel){
  await panel.page().evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const problems=await panel.evaluate(el=>{
    const result=[];
    if(el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1||el.scrollTop>1)
      result.push('sheet '+[el.scrollHeight,el.clientHeight,el.scrollWidth,el.clientWidth,el.scrollTop].join('/'));
    for(const item of [...el.querySelectorAll('input,button,video'),...document.querySelectorAll('#wfTouchKeyboard[open] button')]){
      if(item.disabled||!item.checkVisibility({visibilityProperty:true}))continue;
      const r=item.getBoundingClientRect();if(!r.width||!r.height)continue;
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      if(!item.contains(hit))result.push(item.tagName+' '+(item.textContent||item.name||item.className));
    }return result;
  });assert.deepEqual(problems,[]);
}
test('employee entry uses its original native fields and a scrollable panel when the device keyboard opens',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  await context.addInitScript(()=>localStorage.setItem('wf_touch_keyboard_mode','wow'));
  const {page}=await app(context,true);await choose(page,'fr');
  const join=page.locator('.wf-login-onboarding details[data-qr-type=company]');
  await page.locator('#wowEntryOptions').tap();await join.locator('.wf-entry-modes button').last().tap();
  const input=join.locator('input[autocomplete=name]');await input.tap();await page.keyboard.insertText('Native applicant');
  assert.equal(await page.locator('#wfTouchKeyboard[open],#wfTouchKeyboardEditor').count(),0);
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:350});visualViewport.dispatchEvent(new Event('resize'));});
  const panel=join.locator('.wf-entry-sheet');
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  for(const field of await panel.locator('input:visible,button:visible').all()){
    await field.scrollIntoViewIfNeeded();
    const r=await field.boundingBox();assert.ok(r&&r.y>=-1&&r.y+r.height<=351,JSON.stringify(r));
  }
  assert.equal(await input.inputValue(),'Native applicant');await join.locator('.wf-entry-sheet-close').click();
  assert.equal(await join.evaluate(el=>el.open),false);assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:568});visualViewport.dispatchEvent(new Event('resize'));});
  await page.locator('#wowEntryOptions').tap();await join.locator('.wf-entry-modes button').last().tap();assert.equal(await input.inputValue(),'Native applicant');
});

test('the recovery form and a pending approval with cancellation stay reachable in the shortest landscape',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true,{recovery:true,pending:true});await choose(page,'fr');
  const recover=page.locator('.wf-login-visitor .wf-customer-auth-actions button').last();await recover.tap();
  await page.locator('#wowRecovery .wfr-more button').tap();
  await page.locator('.wf-customer-auth-form input[type=email]').waitFor();
  await assertEntryFits(page);await page.locator('.wf-login-visitor .wf-customer-auth-actions button').tap();
  await page.locator(user).fill('fixture-worker');await page.locator(pass).fill('fixture-secret');await page.locator(submit).tap();
  const cancel=page.locator('.wf-login-secondary:visible');await cancel.waitFor();await assertEntryFits(page);
  // System font fallbacks differ across devices; a wider font must not push utilities out of view.
  await page.addStyleTag({content:'#wfAccountLock *{font-family:monospace!important}'});
  await assertEntryFits(page);
  await cancel.tap();assert.equal(await page.locator('.wf-login-secondary:visible').count(),0);
  await assertEntryFits(page);assert.equal(await page.locator(user).inputValue(),'fixture-worker');
});

test('active QR controls fit short landscape including live camera and its manual link alternative',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'fr');
  await page.evaluate(()=>{
    window.closedTracks=0;
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{}});
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>({getTracks:()=>[{stop(){closedTracks++;}}]})});
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,set(stream){this.fakeStream=stream;},get(){return this.fakeStream;}});
    HTMLMediaElement.prototype.play=async()=>{};window.BarcodeDetector=class{async detect(){return [];}};
  });
  for(let visit=0;visit<3;visit++){
    await page.locator('#wowEntryOptions').tap();
    const panel=page.locator('#wfEntrySheet-companyQr');
    const stopCamera=panel.locator('.wf-entry-stop');
    assert.equal(await stopCamera.count(),1);
    await stopCamera.waitFor({state:'hidden'});
    await panel.locator('.wf-entry-camera').tap();
    await panel.locator('video').waitFor();await assertPanelFits(panel);
    await panel.locator('.wf-entry-sheet-close').tap();
  }
  assert.equal(await page.evaluate(()=>closedTracks),3);await assertEntryFits(page);
});
test('signed-in sidebar keeps controls separate on phones, tablets and desktops in every supported language',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:640},serviceWorkers:'block',reducedMotion:'reduce'});
  const {page}=await app(context,false,{keepOwner:true});
  await page.evaluate(()=>{
    const release=document.querySelector('script[data-surface="main"]').dataset.release;
    localStorage.setItem('wf_release_notes_seen_v1.main.'+release,'1');
  });
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&!document.querySelector('#wfAccountLock:not([hidden])'));
  await page.evaluate(()=>window.wfBackupCloseRestoreModal?.());
  const screenshotDir=process.env.SIDEBAR_SCREENSHOTS;
  if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
  for(const [width,height] of [[320,640],[390,844],[1024,768],[1280,820]]){
    await page.setViewportSize({width,height});
    for(const lang of ['ar','en','tr','fr','ru']){
      await page.evaluate(l=>{setLang(l);closeSidebar();wfSetSidebarCollapsed(false);},lang);
      if(width<=1024)await page.evaluate(()=>wfToggleDesktopSidebar());
      await page.waitForFunction(()=>!document.querySelector('#sidebar').inert&&!document.querySelector('#wfSidebarClose').hidden);
      await page.waitForFunction(()=>{
        const r=document.querySelector('#sidebar').getBoundingClientRect();
        return document.documentElement.dir==='rtl'?Math.abs(r.right-document.documentElement.clientLeft-document.documentElement.clientWidth)<1:Math.abs(r.left-document.documentElement.clientLeft)<1;
      });
      // Language changes animate logical padding as well as the drawer's position.
      await page.waitForFunction(()=>{
        const brand=document.querySelector('#wfSidebarBrand'),box=brand.getBoundingClientRect();
        const logo=document.querySelector('#wfSidebarLogo').getBoundingClientRect();
        const button=document.querySelector('#wfSidebarClose').getBoundingClientRect();
        const name=new Range();name.selectNodeContents(brand.querySelector('strong'));
        return box.width>0 && [logo,...name.getClientRects()].every(b=>b.right<=button.left+1||b.left>=button.right-1||b.bottom<=button.top+1||b.top>=button.bottom-1);
      });
      const geometry=await page.evaluate(()=>{
        const get=q=>document.querySelector(q).getBoundingClientRect();
        const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
        const drawer=get('#sidebar'),close=get('#wfSidebarClose'),logo=get('#wfSidebarLogo');
        const name=new Range();name.selectNodeContents(document.querySelector('#wfSidebarBrand strong'));
        const nav=document.querySelector('#wf-nav-main');
        return {dir:document.documentElement.dir,drawerWidth:drawer.width,navOverflow:nav.scrollWidth-nav.clientWidth,
          nameClash:[...name.getClientRects()].some(box=>overlaps(box,close)),
          logoClash:overlaps(logo,close),touchSize:Math.min(close.width,close.height),
          correctEdge:document.documentElement.dir==='rtl'?Math.abs(drawer.right-document.documentElement.clientLeft-document.documentElement.clientWidth)<1:Math.abs(drawer.left-document.documentElement.clientLeft)<1,
          closeHit:document.elementFromPoint(close.x+close.width/2,close.y+close.height/2)?.closest('button')?.id};
      });
      const label=width+'px '+lang;
      assert.equal(geometry.dir,lang==='ar'?'rtl':'ltr',label);assert.equal(geometry.correctEdge,true,label);
      assert.equal(geometry.nameClash,false,label+' brand text');assert.equal(geometry.logoClash,false,label+' logo');
      assert.ok(geometry.touchSize>=44,label+' close target');assert.equal(geometry.closeHit,'wfSidebarClose',label+' close accessible');
      const minWidth=width<360?260:width<390?280:300;
      assert.ok(geometry.drawerWidth>=minWidth&&geometry.drawerWidth<=320.5,label+' readable, bounded sidebar width '+geometry.drawerWidth);
      assert.ok(geometry.navOverflow<=1,label+' navigation fits without horizontal scrolling');
      if(width<=1024)assert.ok(width-geometry.drawerWidth>=43.5,label+' exposed page has a full touch target');
      const other=page.locator('#sidebar .wf-group-toggle[aria-expanded="false"]:visible').first();
      if(await other.count()){
        // Account rights and the translated side menu update on separate render frames.
        await page.waitForFunction(()=>[...document.querySelectorAll('#sidebar .wf-group-toggle[aria-expanded="false"]')]
          .filter(button=>button.getClientRects().length)
          .every(button=>button.querySelector('.wf-group-hint')?.innerText.trim()));
        assert.ok((await other.locator('.wf-group-hint').innerText()).trim(),label+' authorized section preview');
        await other.focus();await page.keyboard.press('Home');
        assert.ok(await page.locator('#sidebar .wf-group-toggle:visible').first().evaluate(n=>n===document.activeElement),label+' heading keyboard navigation');
      }
      const group=page.locator('#sidebar .wf-group-toggle').first();
      if(await group.getAttribute('aria-expanded')==='false')await group.click();
      assert.equal(await group.getAttribute('aria-expanded'),'true',label+' open navigation group');
      if(width>1024)await page.waitForFunction(()=>{
        const side=document.querySelector('#sidebar').getBoundingClientRect(),main=document.querySelector('#mainContent').getBoundingClientRect();
        return Math.min(side.right,main.right)-Math.max(side.left,main.left)<=1;
      });
      if(screenshotDir&&width!==390)await page.screenshot({path:path.join(screenshotDir,'sidebar-'+lang+'-'+width+'.png')});
      await page.locator('#wfSidebarClose').click();
      await page.waitForFunction(()=>innerWidth<=1024?document.querySelector('#sidebar').inert:document.documentElement.classList.contains('wf-sidebar-collapsed'));
    }
  }
});

test('sidebar shortcuts keep visible catalog icons beside translated labels and in search',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:640},serviceWorkers:'block',reducedMotion:'reduce'});
  const {page}=await app(context,false,{keepOwner:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&!document.querySelector('#wfAccountLock:not([hidden])'));
  await page.evaluate(()=>{
    localStorage.setItem('wf_release_notes_seen_v1.main.'+document.querySelector('script[data-surface=main]').dataset.release,'1');
    window.wfBackupCloseRestoreModal?.();
  });
  const icons=[
    ['#wfSidebarReleaseNotes','wfSidebarReleaseNotes'],
    ['[data-settings-shortcut=website]','website'],
    ['[data-settings-shortcut=support]','support']
  ],labels=new Map();
  const iconSelector='svg.wf-mark-section-icon';
  async function checkIcon(button,route){
    const icon=button.locator(iconSelector);
    await icon.waitFor();
    const actual=await icon.evaluate((svg,key)=>{
      const expected=document.createElement('template');
      expected.innerHTML=WFMarkSectionIcons.svg(key);
      const r=svg.getBoundingClientRect(),parent=svg.closest('button').getBoundingClientRect(),style=getComputedStyle(svg);
      return {w:r.width,h:r.height,inside:r.left>=parent.left-1&&r.right<=parent.right+1,
        visible:style.stroke===style.color&&Number(style.strokeWidth.replace('px',''))>0&&svg.getBBox().width>0,
        correct:svg.isEqualNode(expected.content.firstElementChild)};
    },route);
    assert.ok(actual.w>=18&&actual.w<=24&&actual.h===actual.w&&actual.inside&&actual.visible&&actual.correct,JSON.stringify({route,actual}));
  }
  for(const [width,height,language,theme] of [[320,640,'ar','dark'],[1440,900,'en','light'],[1440,900,'fr','dark']]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await page.evaluate(([lang,color])=>{setLang(lang);document.documentElement.dataset.theme=color;closeSidebar();wfSetSidebarCollapsed(false);if(innerWidth<=1024)wfToggleDesktopSidebar();},[language,theme]);
    const search=page.locator('#wfSidebarSearch');
    for(const [selector,name] of icons){
      const section=page.locator('[data-wf-section='+(name==='support'?'settings':'resources')+'] .wf-group-toggle');
      if(await section.getAttribute('aria-expanded')!=='true')await section.click();
      const row=page.locator(selector);await row.scrollIntoViewIfNeeded();await checkIcon(row,name);
      const caption=(await row.locator(':scope > span').nth(1).innerText()).trim();
      assert.ok(caption&&caption!==labels.get(name),'Shortcut label changes with language');labels.set(name,caption);
      await page.locator('#wfSidebarSearchToggle').click();await search.fill(caption);
      const hit=page.locator('#wfSearchResults button').filter({hasText:caption}).filter({has:page.locator(iconSelector)}).first();
      await checkIcon(hit,name);
      assert.ok((await hit.getAttribute('aria-label')).includes(caption));
      await search.press('Escape');
    }
  }
});

test('products bound the catalog while paging and filtering all records with RTL keyboard controls',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  const {page}=await app(context,false,{keepOwner:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting'));
  const measurement=await page.evaluate(()=>{
    localStorage.setItem('wf_release_notes_seen_v1.main.'+document.querySelector('script[data-surface=main]').dataset.release,'1');
    window.wfBackupCloseRestoreModal?.();
    setLang('ar');
    S.products=Array.from({length:501},(_,index)=>({
      id:'catalog-'+index,name:(index>=473?'winter-stock ':'catalog-stock ')+index,
      type:index%2?'side_table':'coffee_table',priceA:25
    }));
    showPage('products');
    const from=performance.now();renderPr();
    return {renderMs:Math.round((performance.now()-from)*10)/10,nodes:document.querySelector('#prGrid').querySelectorAll('*').length};
  });
  const cards=page.locator('#prGrid .pr-card-new');
  const next=page.getByRole('button',{name:'التالي'}),prev=page.getByRole('button',{name:'السابق'}),range=page.locator('#prRange');
  const firstName=async()=>cards.first().locator('.wf-product-card-heading').innerText();
  const isRange=async(start,end,total)=>{
    const expected=await page.evaluate(([first,last,count])=>{
      const digits=new Intl.NumberFormat('ar',{numberingSystem:'latn'});return (first===last?digits.format(first):digits.format(first)+'–'+digits.format(last))+' من '+digits.format(count)+' منتج';
    },[start,end,total]);
    assert.equal((await range.textContent()).replace(/[\u2066\u2069]/g,''),expected);
  };
  assert.equal(await cards.count(),24);
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  assert.equal(await page.locator('#badge-pr-all').textContent(),'501');
  assert.equal(await page.locator('#badge-pr-coffee').textContent(),'251');
  assert.equal(await prev.isDisabled(),true);
  await isRange(1,24,501);
  for(const control of [prev,next]){
    const box=await control.boundingBox();assert.ok(box.width>=44&&box.height>=44);
  }
  await next.press('Enter');
  assert.equal(await cards.count(),24);assert.match(await firstName(),/catalog-stock 24/);
  assert.equal(await next.evaluate(button=>document.activeElement===button),true);
  await isRange(25,48,501);
  await page.keyboard.press('/');
  const search=page.locator('#prSearch');
  await search.fill('winter-stock');
  await page.waitForFunction(()=>document.querySelector('#prGrid .wf-product-card-heading')?.textContent.includes('winter-stock 473'));
  assert.equal(await cards.count(),24);
  await isRange(1,24,28);
  assert.equal(await page.locator('#badge-pr-all').textContent(),'501','category counts are based on the whole catalog');
  await next.click();
  assert.equal(await cards.count(),4);await isRange(25,28,28);
  const coffee=page.locator('#prStatsBar button[data-category-id=coffee_table]');
  await coffee.press('Space');
  assert.equal(await coffee.getAttribute('aria-pressed'),'true');
  assert.equal(await cards.count(),14);assert.match(await firstName(),/winter-stock 474/);
  await isRange(1,14,14);
  await search.fill('no-such-catalog-product');
  await page.waitForFunction(()=>document.querySelector('#prRange').textContent==='لا توجد نتائج');
  assert.equal(await cards.count(),0);assert.equal(await next.isVisible(),false);

  await page.evaluate(()=>{
    document.getElementById('prSearch').value='';
    S.products=S.products.slice(0,49);
    setPrTab('all');
  });
  await next.press('Enter');await next.press('Enter');
  assert.equal(await cards.count(),1);await isRange(49,49,49);
  assert.equal(await next.isDisabled(),true);
  assert.equal(await next.evaluate(button=>document.activeElement===button),true);
  await page.evaluate(()=>{S.products.pop();renderPr();});
  assert.equal(await cards.count(),24);await isRange(25,48,48);
  await page.evaluate(()=>{
    const previous=WFAccountAccess.actor,actor=previous();
    WFAccountAccess.actor=()=>({...actor,id:'catalog-switch-fixture'});
    try{renderPr();}finally{WFAccountAccess.actor=previous;}
  });
  assert.equal(await cards.count(),24);await isRange(1,24,48);
  for(const [locale,caption] of [['en','Next'],['tr','Sonraki'],['fr','Suivante'],['ru','Далее']]){
    await page.evaluate(lang=>setLang(lang),locale);
    assert.equal(await page.locator('#prNext').textContent(),caption);
  }
  t.diagnostic('501 records, 24 mounted cards, '+measurement.nodes+' grid descendants, '+measurement.renderMs+' ms for one warm catalog render');
});

test('company directory finds late destinations and keeps local employee module restrictions in search and groups',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
  const shell=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const release=shell.match(/data-surface="main" data-release="(\d+)"/)[1];
  await context.addInitScript(version=>localStorage.setItem('wf_release_notes_seen_v1.main.'+version,'1'),release);
  const {page}=await app(context,false,{keepOwner:true});
  const toggle=page.locator('#wfSidebarSearchToggle'),field=page.locator('#wfSidebarSearch'),results=page.locator('#wfSearchResults');
  await page.waitForFunction(()=>document.querySelector('#wfMarkHelpNav')?.dataset.wfDirectoryManaged==='true');
  await page.evaluate(async()=>{
    await WFAccountAccess.service.createAccount({role:'sales',name:'Directory staff',username:'directory_staff',password:'Staff-Directory-390',permissions:['search.view','files.view','invoices.view']});
    setLang('en');wfSetSidebarCollapsed(false);wfBackupCloseRestoreModal?.();
  });
  assert.deepEqual(await page.locator('#wf-nav-main [data-wf-section]').evaluateAll(groups=>groups.map(g=>g.dataset.wfSection)),['home','sales','catalog','production','finance','team','resources','settings']);
  assert.equal(await page.locator('#wf-nav-main .nav-item').evaluateAll(items=>items.every(item=>item.closest('[data-wf-section]'))),true);
  await toggle.click();
  const scope=page.locator('#wfSearchDialog .wf-search-scope');
  await scope.selectOption('production');
  assert.deepEqual(await results.locator('.wf-result-section').allTextContents().then(values=>[...new Set(values)]),['Design and production']);
  await field.fill('عرض تصميمي في الغرفة');
  assert.equal(await results.locator('button[data-page="mark-designer"]').count(),1);
  await field.fill('');await field.press('ArrowDown');await page.keyboard.press('End');
  assert.equal(await results.locator('button:not(:disabled)').last().evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Home');
  assert.equal(await results.locator('button:not(:disabled)').first().evaluate(el=>el===document.activeElement),true);
  await scope.selectOption('');await field.fill('drafting');
  assert.equal(await results.locator('button').count(),1);
  assert.equal(await results.locator('.wf-result-section').innerText(),'Design and production');
  await field.fill('no-such-page-390');assert.equal(await results.getByRole('button').count(),0);
  assert.ok((await results.innerText()).trim());
  await field.press('Escape');assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
  await toggle.click();await field.fill('documents');await field.press('ArrowDown');
  const files=results.locator('[data-page="files"]');
  assert.equal(await files.evaluate(el=>el===document.activeElement),true);
  await files.press('Enter');await page.waitForFunction(()=>document.querySelector('.page.active')?.id==='page-files');
  await page.waitForFunction(()=>document.querySelector('[data-wf-section="resources"] .wf-group-toggle').getAttribute('aria-expanded')==='true');
  assert.equal(await page.locator('[data-wf-module-route="files"]').getAttribute('aria-current'),'page');
  await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
  await page.locator(user).fill('directory_staff');await page.locator(pass).fill('Staff-Directory-390');await page.locator(submit).click();
  await page.waitForFunction(()=>WFAccountAccess.actor()?.username==='directory_staff'&&document.documentElement.dataset.wfAccountState==='ready');
  await page.evaluate(()=>{setLang('en');wfSetSidebarCollapsed(false);});
  await page.waitForFunction(()=>document.querySelector('[data-wf-module-route="files"]').dataset.wfNavUnavailable==='true');
  assert.equal(await page.evaluate(()=>WFAccountAccess.can('files.view')),true);
  await toggle.click();assert.equal(await scope.locator('option[value="production"]').count(),0);
  await field.fill('documents');assert.equal(await results.getByRole('button').count(),0);
  await field.fill('drafting');assert.equal(await results.getByRole('button').count(),0);
  await field.fill('invoices');assert.equal(await results.getByRole('button').count(),1);
  await field.press('Enter');await page.waitForFunction(()=>document.querySelector('.page.active')?.id==='page-invoices'&&document.querySelector('#wfSearchDialog').hidden);
  assert.equal(await page.locator('[data-wf-section="production"]').isVisible(),false);
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>setLang('ar'));
  await page.locator('#page-invoices .wf-section-menu:visible').first().click();
  await toggle.click();
  assert.equal(await scope.getAttribute('aria-label'),'تصفية حسب القسم');
  const dimensions=await scope.boundingBox();
  if(dimensions){assert.ok(dimensions.height>=44);assert.ok(dimensions.x>=0&&dimensions.x+dimensions.width<=391);}
  assert.equal(await scope.locator('option[value="production"]').count(),0);
  await field.press('Escape');assert.equal(await scope.locator('option').count(),0);
});

test('an unavailable optional Drive configuration does not block employee sign-in and is usable when it arrives',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({serviceWorkers:'block'});let release;
  const driveGate=new Promise(resolve=>{release=resolve;});t.after(release);
  const {page}=await app(context,true,{driveGate});await page.locator(user).waitFor();
  assert.equal(await page.evaluate(()=>wfDriveGetClientId()),'');
  release();await page.waitForFunction(()=>wfDriveGetClientId().length>0);
});

test('staff without company settings can open device privacy from their permitted home on phone and desktop',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  const runningRelease=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/app-updates\.js[^>]*data-release="(\d+)"/)[1];
  const key=require('../release-notes.js').seenKey('main',runningRelease);
  await context.addInitScript(key=>localStorage.setItem(key,'1'),key);
  const {page}=await app(context,false,{keepOwner:true});
  const gear=page.locator('#headerSettingsBtn'),entry=page.locator('#wfPersonalDeviceSettings'),privacy=page.locator('#wfDevicePrivacy');
  await page.evaluate(()=>{setLang('en');wfBackupCloseRestoreModal?.();});
  await page.locator('#headerSettingsBtn[aria-label="Settings"]').waitFor();
  assert.equal(await gear.getAttribute('aria-label'),'Settings');
  assert.equal(await entry.count(),0);
  await gear.click();await page.locator('#page-settings.active').waitFor();assert.equal(await privacy.count(),0);
  await page.evaluate(async()=>{
    await WFAccountAccess.service.createAccount({role:'sales',name:'Two sections',username:'privacy_staff',password:'Private-Entry-Test-392',permissions:['invoices.view','products.view']});
    await WFAccountAccess.service.createAccount({role:'manager',name:'Settings staff',username:'settings_staff',password:'Private-Entry-Test-392',permissions:['invoices.view','reports.view','settings.view']});
    await WFAccountAccess.service.createAccount({role:'customer',name:'Portal client',username:'privacy_client',password:'Private-Entry-Test-392',permissions:['gallery.view']});
  });
  const session=page.locator('#wfAccountSession');
  await page.evaluate(()=>window.toggleSidebar());
  await session.waitFor({state:'visible'});
  assert.equal(await session.locator('small').innerText(),'Owner');assert.match(await session.getAttribute('aria-label'),/Switch account/);
  await page.evaluate(()=>window.closeSidebar());
  await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
  await page.locator(user).waitFor();assert.equal(await entry.count(),0);
  await page.locator(user).fill('entry_sales');await page.locator(pass).fill('Sales-Entry-Test-268');await page.locator(submit).click();
  await page.locator('#page-invoices.active').waitFor();
  await page.evaluate(()=>{setLang('en');window.closeSidebar();});
  for(const [width,height,lang] of [[390,844,'en'],[1280,850,'ar']]){
    await page.setViewportSize({width,height});await page.evaluate(code=>setLang(code),lang);
    await page.waitForFunction(()=>document.querySelector('#wfPersonalDeviceSettings')?.textContent===WFLocationShare.deviceLabel(document.documentElement.lang));
    assert.equal(await session.locator('small').textContent(),lang==='en'?'Employee · Sales':'موظف · المبيعات');
    assert.match(await session.getAttribute('aria-label'),lang==='en'?/Lock and switch account/:/قفل وتبديل الحساب/);
    assert.equal(await entry.evaluate(el=>!!el.closest('#page-invoices')&&!el.closest('#sidebar')),true);
    assert.ok(await entry.evaluate(el=>el.getBoundingClientRect().height>=44&&el.getBoundingClientRect().right<=innerWidth+1));
    assert.equal(await page.evaluate(()=>WFAccountAccess.can('settings.view')||WFAccountAccess.canRoute('settings')),false);
    if(width<500)await entry.tap();else {await entry.focus();await page.keyboard.press('Enter');}
    await privacy.locator('.wf-permissions-trigger').waitFor();
    assert.equal(await privacy.locator('.wf-location-owner-list').count(),0);
    assert.equal(await page.locator('#page-settings.active').count(),0);
    await page.keyboard.press('Escape');await privacy.waitFor({state:'detached'});
    assert.equal(await entry.evaluate(el=>el===document.activeElement),true);
  }
  async function switchTo(name){
    await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
    await page.locator(user).fill(name);await page.locator(pass).fill('Private-Entry-Test-392');await page.locator(submit).click();
    await page.waitForFunction(name=>WFAccountAccess.actor()?.username===name&&document.documentElement.dataset.wfAccountState==='ready',name);
  }
  await switchTo('privacy_staff');
  for(const route of ['products','invoices']){
    await page.evaluate(route=>showPage(route),route);
    await page.locator('#page-'+route+' .wf-heading-actions #wfPersonalDeviceSettings').waitFor();
    assert.equal(await page.locator('#wfPersonalDeviceSettings:visible,#headerSettingsBtn:visible').count(),1);
    await entry.click();await privacy.waitFor();await page.keyboard.press('Escape');
  }
  await switchTo('settings_staff');await page.evaluate(()=>{setLang('en');showPage('invoices');});
  assert.equal(await page.evaluate(()=>WFAccountAccess.can('settings.view')),false);
  await entry.getByText('Device & privacy',{exact:true}).waitFor();assert.equal(await entry.getAttribute('aria-haspopup'),'dialog');
  assert.equal(await session.locator('small').textContent(),'Manager');
  await entry.click();await privacy.waitFor();await page.keyboard.press('Escape');
  await page.evaluate(()=>showPage('dashboard'));
  // The invoices shortcut has the same accessible name until the top bar's
  // scheduled frame moves the action to the dashboard gear.
  await gear.and(page.getByRole('button',{name:'Device & privacy',exact:true})).waitFor();
  await entry.waitFor({state:'detached'});
  assert.equal(await entry.count(),0);assert.equal(await gear.getAttribute('aria-haspopup'),'dialog');
  await gear.click();await privacy.waitFor();await page.keyboard.press('Escape');assert.equal(await gear.evaluate(el=>el===document.activeElement),true);
  await switchTo('privacy_client');await page.evaluate(()=>setLang('fr'));
  await entry.getByText('Appareil et confidentialité',{exact:true}).waitFor();
  assert.equal(await session.locator('small').textContent(),'Client');assert.match(await session.getAttribute('aria-label'),/Verrouiller et changer de compte/);
});

test('Arabic employee enters both drawing workspaces without a standalone privacy button and returns to personal settings',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'مصمم تجريبي',username:'design_employee',status:'active',sessionVersion:1,
    permissions:['reports.view','manufacturing.view','invoices.view']};
  const {page}=await app(context,true,{designerEmployee:actor});
  await page.locator(user).fill(actor.username);await page.locator(pass).fill('Design-Employee-Test-393');await page.locator(submit).click();
  await page.waitForFunction(id=>WFAccountAccess.actor()?.id===id&&WFCad.canOpen(),actor.id);
  await page.evaluate(()=>{setLang('ar');showPage('dashboard');wfBackupCloseRestoreModal?.();});
  await page.evaluate(()=>document.getElementById('wfSidebarReleaseNotes').click());
  await page.locator('dialog.wf-release-notes[open] .wf-release-done').tap();
  await page.locator('dialog.wf-release-notes[open]').waitFor({state:'detached'});
  const gear=page.locator('#headerSettingsBtn'),privacy=page.locator('#wfDevicePrivacy');
  await page.waitForFunction(()=>document.querySelector('#headerSettingsBtn').getAttribute('aria-label')==='الجهاز والخصوصية');
  await gear.tap();await privacy.waitFor();await page.keyboard.press('Escape');
  async function openRoute(id){await page.evaluate(route=>WFOperations.open(route),id);await page.locator('#page-'+id+'.active').waitFor({state:'attached'});}
  async function noDrawingGear(){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#wfPersonalDeviceSettings').count(),0);
    assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('settings')),false);
  }
  await openRoute('cad');await page.locator('#page-cad .cad-board').waitFor();
  await noDrawingGear();
  await page.locator('#page-cad [data-cad-action="backToMain"]').tap();
  const dashboard=page.locator('#page-dashboard.active');
  const confirmExit=page.locator('.cad-exit-dialog[open] .cad-exit-actions button').last();
  await dashboard.or(confirmExit).first().waitFor();
  if(await confirmExit.isVisible())await confirmExit.tap();
  await dashboard.waitFor();
  await openRoute('mark-designer');
  const frame=page.frameLocator('dialog[open] iframe[src*="mark-designer/web/index.html"]');
  const designerExit=frame.getByRole('button',{name:'العودة إلى مارك',exact:true});
  await designerExit.waitFor({timeout:8000});await noDrawingGear();
  await designerExit.tap();
  await page.locator('#page-dashboard.active').waitFor({timeout:8000}).catch(async error=>{
    throw Error(error.message+' · '+await page.evaluate(()=>[location.hash,document.querySelector('.page.active')?.id,document.querySelector('dialog[open]')?.getAttribute('aria-label')].join(' ')));
  });
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-section-mode')&&!document.querySelector('dialog[open]'));
  await gear.focus();
  await page.evaluate(()=>WFAccountAccess.whenRevalidated());
  await page.waitForFunction(()=>WFAccountAccess.can('@personal:device'));
  await gear.tap();await privacy.waitFor({timeout:5000});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>showPage('invoices'));
  await page.locator('#page-invoices .wf-heading-actions #wfPersonalDeviceSettings').waitFor();
});
test('dismissing the company drawer clears transient navigation and preserves the current workspace',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
  const {page}=await app(context,false,{keepOwner:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&!document.querySelector('#wfAccountLock:not([hidden])'));
  await page.evaluate(()=>window.wfBackupCloseRestoreModal?.());
  for(const width of [390,1280]){
    await page.setViewportSize({width,height:800});
    await page.evaluate(()=>{
      window.showPage('products');
      if(wfCompactSidebarMedia().matches)wfToggleDesktopSidebar();
      else wfSetSidebarCollapsed(false);
    });
    const drawer=page.locator('#sidebar');
    await page.waitForFunction(()=>!document.querySelector('#sidebar').inert);
    await drawer.locator('#wfSidebarSearchToggle').click();
    await drawer.locator('#wfSidebarSearch').fill('Mark');
    await drawer.locator('#wfSidebarClose').click();
    await page.waitForFunction(()=>document.querySelector('#page-products.active')&&document.querySelector('#wfSearchDialog').hidden);
    assert.equal(await drawer.locator('#wfSidebarSearch').inputValue(),'');
    assert.equal(await drawer.locator('.wf-group-toggle[aria-expanded=true]').count(),0);
  }
});
test('opening the company drawer updates its controls without rescanning the workspace',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:820},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(()=>{
    const query=document.querySelectorAll;
    window.sidebarHeadingScans=0;
    document.querySelectorAll=function(selector){
      if(selector==='.page .sct-back-btn'||selector.startsWith('.page .sct-sticky-title,'))window.sidebarHeadingScans++;
      return query.call(this,selector);
    };
  });
  const {page}=await app(context,false,{keepOwner:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&!document.querySelector('#wfAccountLock:not([hidden])'));
  await page.evaluate(()=>window.wfBackupCloseRestoreModal?.());
  const result=await page.evaluate(async()=>{
    const drawer=document.getElementById('sidebar'),toggle=document.getElementById('desktopSidebarToggle'),close=document.getElementById('wfSidebarClose');
    const initial=window.sidebarHeadingScans,timings=[];
    for(let i=0;i<12;i++){
      const start=performance.now();
      window.toggleSidebar();
      await new Promise(requestAnimationFrame);
      if(drawer.inert||close.hidden||toggle.getAttribute('aria-expanded')!=='true')throw Error('Drawer controls not ready');
      timings.push(performance.now()-start);
      window.closeSidebar();
      await new Promise(requestAnimationFrame);
      if(!drawer.inert||getComputedStyle(close).visibility!=='hidden'||toggle.getAttribute('aria-expanded')!=='false')throw Error('Drawer controls not reset');
    }
    return {scans:window.sidebarHeadingScans-initial,timings:timings.sort((a,b)=>a-b).map(t=>Math.round(t*10)/10)};
  });
  if(process.env.MARK_SIDEBAR_METRICS==='baseline'){t.diagnostic(JSON.stringify(result));return;}
  if(process.env.MARK_SIDEBAR_METRICS)t.diagnostic(JSON.stringify(result));
  assert.equal(result.scans,0);
});

test('returning to the app keeps permitted navigation visible while session access is checked',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const {page}=await app(context,false,{keepOwner:true,holdResume:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&WFAccountAccess.canRoute('invoices'));
  await page.evaluate(()=>{window.wfBackupCloseRestoreModal?.();showPage('invoices');});
  const nav=page.locator('#page-invoices .sct-back-btn').first();
  await nav.waitFor({state:'visible'});
  await page.evaluate(async()=>{
    await WFAccountAccess.whenRevalidated();
    window.__pausedResume=new Promise(resolve=>{window.releaseResume=resolve;});
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    WFAccountAccess.syncControls();
  });
  await page.waitForFunction(()=>WFAccountAccess.isRevalidating());
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await nav.isVisible(),true);
  assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('invoices')),false,'navigation is guarded during the check');
  assert.equal(await page.locator('#page-invoices.active').isVisible(),true);
  await page.evaluate(()=>{releaseResume();return WFAccountAccess.whenRevalidated();});
  assert.equal(await nav.isVisible(),true);
  assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('invoices')),true);
});

test('phone drawer reverses rapidly and resources retain their original actions',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,false,{keepOwner:true});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting'));
  await page.evaluate(()=>{window.wfBackupCloseRestoreModal?.();document.querySelectorAll('dialog[open]').forEach(d=>d.close());});
  const drawer=page.locator('#sidebar');
  for(let i=0;i<8;i++){
    await page.locator('#hamburger').dispatchEvent('click');
    assert.ok(await drawer.evaluate(el=>el.classList.contains('open')));
    await page.locator('#wfSidebarClose').dispatchEvent('click');
    assert.ok(await drawer.evaluate(el=>!el.classList.contains('open')));
  }
  await page.evaluate(()=>wfToggleDesktopSidebar());
  const group=drawer.locator('[data-wf-section=resources]');
  await group.locator('.wf-group-toggle').tap();
  await group.locator('[data-settings-shortcut=website]').waitFor({state:'visible'});
  assert.equal(await group.locator('#wfSidebarReleaseNotes').count(),1);
  await drawer.locator('#wfDevCredit').tap();
  assert.ok(await page.locator('#wfDevDialog').isVisible());
  await page.locator('#wfDevDialog [data-dialog-close]').tap();
});

test('company recovery is modal after an actual cloud login and clipboard operations require a user tap',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'مصمم تجريبي',username:'design_employee',status:'active',sessionVersion:1,
    permissions:['reports.view','manufacturing.view','invoices.view']};
  const {page}=await app(context,true,{designerEmployee:actor,verifyRecovery:true});
  await page.locator(user).fill(actor.username);await page.locator(pass).fill('Design-Employee-Test-393');await page.locator(submit).click();

  const dialog=page.locator('#wowRecovery');await dialog.waitFor({timeout:5000});
  await page.keyboard.press('Escape');assert.ok(await dialog.isVisible());
  await dialog.locator('input[name=email]').fill('tester@example.org');
  await dialog.locator('button[type=submit]').tap();await dialog.locator('.wfr-pin').waitFor({timeout:3000});
  await page.evaluate(()=>{window.pasteReads=0;Object.defineProperty(navigator,'clipboard',{value:{
    readText:async()=>{pasteReads++;return '٠٢١ ٣٤٥';},writeText:async code=>{window.fixtureCopy=code;}
  }});});
  await dialog.locator('.wfr-clipboard button').first().tap();
  assert.equal(await page.evaluate(()=>pasteReads),1);
  assert.equal(await dialog.locator('input[name=otp]').inputValue(),'021345');
  await dialog.locator('.wfr-clipboard button').last().tap();assert.equal(await page.evaluate(()=>fixtureCopy),'021345');
  await dialog.locator('button[type=submit]').tap();await page.locator('#wowRecovery[data-step=done]').waitFor({timeout:3000});
  await dialog.locator('button[type=submit]').tap();await dialog.waitFor({state:'detached'});
});
