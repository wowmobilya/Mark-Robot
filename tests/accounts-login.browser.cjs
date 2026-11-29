'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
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
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,endpoint:origin+'/service',workspaceId:workspace,publishableKey:'test'})});
    if(url.pathname==='/service'){
      const action=route.request().postDataJSON()?.action;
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
  await page.goto(origin+(remote?'/?wf-cloud=employee&workspace='+workspace:'/'));
  if(!remote){
    await page.waitForFunction(()=>window.WFAccountAccess&&document.documentElement.dataset.wfAccountState==='ready');
    await page.evaluate(async()=>{
      window.wfBackupCloseRestoreModal?.();
      await WFAccountAccess.service.bootstrapOwner({name:'Fixture owner',username:'entry_owner',password:'Owner-Entry-Test-268'});
      await WFAccountAccess.service.createAccount({role:'sales',name:'Fixture sales',username:'entry_sales',password:'Sales-Entry-Test-268',permissions:['invoices.view']});
    });
    await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{});
  }
  await page.locator(user).waitFor();return {page,requested};
}
async function choose(page,lang){
  await page.locator(trigger).click();await page.locator(dialog+' [data-lang="'+lang+'"]').click();
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.locator(trigger).evaluate(el=>el===document.activeElement),true);
}
test('actual main shell presents Mark, five translated flag choices and accessible entry controls across viewports',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const {page}=await app(context,false);
  assert.equal(await page.locator(face+' svg rect').count(),0);
  assert.equal(await page.locator(face+' ellipse[rx="34"][ry="50"]').count(),2);
  assert.equal(await page.locator(face+' .wf-login-smile').getAttribute('d'),'M 274 252.72 Q 300 273.72 326 252.72');
  assert.equal(await page.locator('.wf-login-onboarding > details > summary svg').count(),3);
  assert.equal(await page.locator(user).getAttribute('autocomplete'),'username');
  assert.equal(await page.locator(pass).getAttribute('autocomplete'),'current-password');
  await page.locator(user).fill('entry_sales');await page.locator(pass).fill('Sales-Entry-Test-268');
  assert.equal(await page.locator(face).getAttribute('data-pose'),'password');
  await page.locator('.wf-login-visibility').click();assert.equal(await page.locator(pass).getAttribute('type'),'text');
  await page.locator('.wf-login-visibility').click();assert.equal(await page.locator(pass).getAttribute('type'),'password');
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
      controls:[...lock.querySelectorAll('#wfAccountLoginForm input,.wf-account-login-submit,.wf-login-language,.wf-login-visibility,.wf-login-onboarding>details>summary')].map(n=>n.getBoundingClientRect().toJSON())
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
  assert.equal(await page.locator('.wf-login-blink').first().evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('html').evaluate(n=>n.dataset.wfMotion='auto');
  assert.equal(await page.locator('.wf-login-blink').first().evaluate(n=>getComputedStyle(n).animationName),'none');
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
test('onboarding decodes actual camera QR pixels when native detection rejects video frames',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'en');
  await page.addScriptTag({path:path.join(root,'vendor/zxing-browser.min.js')});
  const owner=page.locator('#wfAccountLock details[data-qr-type=owner]');
  await owner.locator('summary').click();
  await page.evaluate(workspace=>{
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
    window.BarcodeDetector=class{async detect(){window.nativeCalls++;throw new DOMException('Fixture native backend','NotSupportedError');}};
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{
      await img.decode();context.fillStyle='white';context.fillRect(0,0,640,640);context.drawImage(img,0,0,640,640);
      return {getTracks:()=>[{stop(){window.releasedTracks++;}}]};
    }});
  },workspace);
  await owner.getByRole('button',{name:'Scan the QR code with camera',exact:true}).click();
  await owner.locator('.wf-qr-continue').waitFor({timeout:9000});
  assert.match(await owner.locator('[role=status]').innerText(),/company invitation QR/);
  assert.equal(await page.evaluate(()=>nativeCalls),1);
  assert.equal(await page.evaluate(()=>releasedTracks),1);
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
  }
});

test('the open Mark keyboard and original company login share the same usable viewport through rotation',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  const {page,requested}=await app(context,true);await choose(page,'fr');
  await page.locator('.wf-login-tools .wf-tk-choice-button').click();
  await page.locator('#wfKeyboardPreferences [data-action="show-keyboard"]').click();
  const pad=page.locator('#wfAccountLock>#wfTouchKeyboard[open][data-docked=true]');
  await pad.waitFor();
  await pad.locator('[data-action=language]').click();await pad.locator('[data-language=ar]').click();
  await pad.locator('[data-key="ض"]').tap();
  for(const [width,height] of [[320,568],[568,320],[667,320],[390,844],[768,1024],[1024,768],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await assertEntryFits(page,{keyboard:true});assert.equal(await page.locator(user).inputValue(),'ض');
    if(process.env.ENTRY_SCREENSHOTS&&[320,568,390,1024].includes(width))
      await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'keyboard-'+width+'x'+height+'.png')});
  }
  await pad.locator('[data-action=next]').tap();
  await pad.locator('[data-key="ض"]').tap();
  assert.equal(await page.locator('#wfTouchKeyboardEditor').getAttribute('type'),'password');
  await page.locator(submit).tap();const release=await requested;
  try{
    assert.equal(await page.locator(pass).inputValue(),'');assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'');
    assert.equal(await page.locator('#wfAccountLock').getAttribute('data-wf-keyboard-open'),null);
  }finally{release();}
  await page.waitForFunction(()=>document.querySelector('.wf-login-face').dataset.pose==='error');
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await assertEntryFits(page,{keyboard:await pad.isVisible()});
});

test('opening a QR panel points upward, closing releases the camera and restores the trigger and sign-in draft',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'en');
  await page.locator(user).fill('existing-draft');await page.locator(pass).fill('fixture-draft');
  const owner=page.locator('.wf-login-onboarding details[data-qr-type=owner]'),company=page.locator('.wf-login-onboarding details[data-qr-type=company]');
  await owner.locator('summary').tap();await owner.locator('.wf-entry-sheet-close').waitFor();
  const bounds=await owner.evaluate(el=>({top:el.querySelector('summary').getBoundingClientRect().top,bottom:el.querySelector('.wf-entry-sheet').getBoundingClientRect().bottom}));
  assert.ok(bounds.bottom<=bounds.top+1,JSON.stringify(bounds));
  await page.evaluate(()=>{
    window.closedTracks=0;window.scanCalls=0;
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>({getTracks:()=>[{stop(){closedTracks++;}}]})});
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,set(stream){this.fakeStream=stream;},get(){return this.fakeStream;}});
    HTMLMediaElement.prototype.play=async()=>{};window.BarcodeDetector=class{async detect(){scanCalls++;return [];}};
  });
  await owner.getByRole('button',{name:'Scan the QR code with camera'}).tap();
  await owner.getByRole('button',{name:'Stop camera'}).waitFor();
  await page.keyboard.press('Escape');await page.waitForFunction(()=>window.closedTracks===1);
  assert.equal(await owner.locator('summary').evaluate(n=>document.activeElement===n),true);
  await owner.locator('summary').tap();await company.locator('summary').tap();
  assert.equal(await owner.evaluate(n=>n.open),false);assert.equal(await company.evaluate(n=>n.open),true);
  await company.locator('.wf-entry-sheet-close').tap();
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
test('employee application and Mark keyboard fit together with the original application inputs during rotation',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true);await choose(page,'fr');
  await page.locator('.wf-login-tools .wf-tk-choice-button').click();await page.locator('[data-keyboard-mode=wow]').click();
  const join=page.locator('.wf-login-onboarding details[data-qr-type=company]');
  await join.locator('summary').tap();await join.getByRole('button',{name:'Demande d’accès'}).tap();
  const input=join.locator('input[autocomplete=name]');await input.tap();
  const pad=page.locator('#wfAccountLock>#wfTouchKeyboard[open][data-docked=true]');await pad.waitFor();
  await pad.locator('[data-key=a]').tap();
  for(const size of [{width:320,height:568},{width:568,height:320}]){
    await page.setViewportSize(size);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await assertPanelFits(join.locator('.wf-entry-sheet'));
    if(process.env.ENTRY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ENTRY_SCREENSHOTS,'employee-qr-'+size.width+'.png')});
  }
  assert.equal(await input.inputValue(),'a');await join.locator('.wf-entry-sheet-close').tap();
  assert.equal(await pad.count(),0);assert.equal(await join.evaluate(el=>el.open),false);
  await join.locator('summary').tap();assert.equal(await input.inputValue(),'a');
  await join.getByRole('button',{name:'Scanner le QR',exact:true}).tap();
  await join.locator('input[type=url]').tap();await pad.waitFor();
  await assertPanelFits(join.locator('.wf-entry-sheet'));
  await page.setViewportSize({width:320,height:568});await assertPanelFits(join.locator('.wf-entry-sheet'));
});

test('the recovery form and a pending approval with cancellation stay reachable in the shortest landscape',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,serviceWorkers:'block'});
  const {page}=await app(context,true,{recovery:true,pending:true});await choose(page,'fr');
  const recover=page.locator('.wf-login-visitor .wf-customer-auth-actions button').last();await recover.tap();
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
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>({getTracks:()=>[{stop(){closedTracks++;}}]})});
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,set(stream){this.fakeStream=stream;},get(){return this.fakeStream;}});
    HTMLMediaElement.prototype.play=async()=>{};window.BarcodeDetector=class{async detect(){return [];}};
  });
  for(const kind of ['owner','company','device']){
    const details=page.locator('.wf-login-onboarding details[data-qr-type='+kind+']');
    await details.locator('summary').tap();
    const panel=details.locator('.wf-entry-sheet');
    await panel.locator('video + button').waitFor({state:'hidden'});
    await panel.getByRole('button',{name:'Scanner le code QR avec la caméra'}).tap();
    await panel.locator('video').waitFor();await assertPanelFits(panel);
    await panel.locator('.wf-entry-sheet-close').tap();
  }
  assert.equal(await page.evaluate(()=>closedTracks),3);await assertEntryFits(page);
});
