'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr';
const root=path.resolve(__dirname,'..');
for(const [engine,webAndroid,iosInstalled=false] of [[chromium,false],[webkit,false],[chromium,true],[webkit,false,true]])test(engine.name()+(iosInstalled?' iPhone home screen':webAndroid?' browser':'')+' • fresh WOW CHAT starts at company login on a phone',async t=>{
  const android=engine===chromium,installed=iosInstalled||(android&&!webAndroid);
  const shot=engine.name()+(iosInstalled?'-installed':webAndroid?'-dark':'');
  const browser=await engine.launch(android?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    serviceWorkers:'block',reducedMotion:'reduce',locale:'ar',
    userAgent:webAndroid?'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537.36':android?'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.0 WowChatAndroid/1':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
  page.setDefaultTimeout(16000);
  const errors=[],requests=[],badPreloads=[];
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(/^\/chat\/(?:chat\/|modules\/|accounts-|modern-ui)/.test(path))badPreloads.push(path);
  });
  const workspaceId='60000000-0000-4000-8000-000000000068';
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'فريق الاختبار',username:'chat_employee',status:'active',sessionVersion:1,permissions:['chat.view','chat.edit']};
  if(webAndroid)actor.permissions.push('assistant.view','finance.view','invoices.view','payments.view','tasks.view','products.view');
  const room={id:'00000000-0000-4000-8000-000000000002',kind:'group',role:'owner',name:'فريق التصميم',unread:1,last:{id:'64',text:'مقاسات الغرفة جاهزة',at:new Date().toISOString()}};

  const longList=webAndroid||iosInstalled;
  let receipt='sent',lastMessage='المقاس ١٢٠ × ٦٠ سم';
  const generated=[];
  const moreRooms=['أحمد ٢٤','فريق المشتريات','هدى','خدمة العملاء','سارة','المخزن','عمر','المحاسبة','رشا','تنسيق الطلبات','مازن','قسم التسليم','نور','المعرض'].map((name,i)=>({
    ...room,id:'00000000-0000-4000-8000-0000000000'+(10+i),kind:i%2?'group':'direct',name,unread:i===1?3:0,
    last:{...room.last,text:i%2?'اجتماع الفريق':'رسالة جديدة',mentionedMe:i===1}
  }));
  const history=Array.from({length:30},(_,i)=>({id:String(i+1),roomId:room.id,authorId:actor.id,
    author:actor.name,text:i===29?'متى موعد التسليم؟':'مراجعة نموذج '+(i+1),createdAt:new Date(Date.now()-(32-i)*60000).toISOString()}));
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.protocol==='blob:')return route.continue();
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})});
    if(url.pathname==='/fixture'){
      const {action}=route.request().postDataJSON();
      requests.push(action);
      if(action==='auth.customerOptions'){
        if(requests.filter(x=>x===action).length===1)return route.fulfill({json:{ok:true,recoveryEnabled:false,registrationEnabled:false}});
        return route.fulfill({json:{ok:true,recoveryEnabled:true,registrationEnabled:false}});
      }
      const respond=data=>route.fulfill({json:{ok:true,...data}});
      if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))return respond({workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
        session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}});
      if(action==='chat.proforma.list')return respond({orders:[{id:7,number:'PF-107',loadDate:'2026-12-20',lines:1,qty:4,ready:2}],more:false});
      if(action==='chat.proforma.detail')return respond({id:7,number:'PF-107',canEdit:false,showPrices:false,lines:[
        {key:'a'.repeat(64),name:'Pera',color:'Beige',qty:4,ready:2,revision:1,hasPhoto:true}
      ]});
      if(action==='chat.proforma.photo')return respond({image:'data:image/webp;base64,'+
        require('node:fs').readFileSync(path.join(root,'assets/cad-home/sofas/pera.webp')).toString('base64')});
      if(action==='finance.list')return respond({items:[{id:'inv1',reference:'TEST-237',customer:'Authorized fixture',day:'2026-10-10',remaining:'240.00',currency:'TRY',status:'pending'}],more:false});
      if(action==='assistant.status')return respond({provider:{configured:true},sources:{chat:true}});
      if(action==='assistant.inspect')return respond({fingerprint:'wow-test-only',rows:[
        {source:'chat',ref:'S1',record:'64',text:'المقاس ١٢٠ × ٦٠ سم'},
        {source:'chat',ref:'S2',record:'63',text:'ملاحظات خاصة خارج الاختيار'},
        {source:'chat',ref:'S3',record:'30',text:'متى موعد التسليم؟'}
      ]});
      if(action==='assistant.generate'){
        generated.push(route.request().postDataJSON());
        return respond({fingerprint:'wow-test-only',answer:{notes:[{refs:['S1'],summary:'المطلوب تأكيد المقاس قبل التصنيع.'}]}});
      }
      if(action==='chat.init')return respond({me:actor});
      if(action==='chat.rooms')return respond({rooms:longList?[...moreRooms,room]:[room]});
      if(action==='chat.members')return respond({members:[actor]});
      if(action==='chat.feed')return respond({messages:[...(longList?history:[]),{id:'64',receipt,roomId:room.id,authorId:longList?actor.id:'60000000-0000-4000-8000-000000000083',author:longList?actor.name:'هند',text:lastMessage,createdAt:room.last.at}],prefs:{draft:'',readId:'64',wallpaper:'plain'}});
      return respond({registrationEnabled:false,recoveryEnabled:false});
    }
    if(route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  if(android&&!webAndroid)await page.addInitScript(()=>{
    window.permissionChecks=[];
    window.updateChecks=[];
    window.WowChatUpdatesPort={postMessage:value=>updateChecks.push(value)};
    const state={notifications:false,microphone:true,camera:false,location:false,fullScreen:false};
    window.WowChatAccess={postMessage(value){
      const [id,key]=value.split(':');permissionChecks.push(key);
      if(key==='notifications'||key==='location')state[key]=true;
      setTimeout(()=>this.onmessage?.({data:id+':'+JSON.stringify(state)}),25);
    }};
  });
  // The Windows WebKit runner has no media devices. Simulate available inputs
  // for this first-run interaction, with no real microphone or camera access.
  if(!android)await page.addInitScript(()=>{
    window.mediaSetupCalls=0;
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
      window.mediaSetupCalls++;throw new DOMException('No access','NotAllowedError');
    }}});
    Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:'prompt'})}});
  });
  if(iosInstalled)await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
  if(webAndroid)await page.addInitScript(()=>localStorage.setItem('wf_theme','dark'));
  // Simulate an upgrade from a previously acknowledged standalone release on Android.
  if(android&&installed)await page.addInitScript(scope=>localStorage.setItem('wf_release_notes_seen_v1.chat.603.'+JSON.stringify(scope),'1'),[workspaceId,actor.id]);
  await page.goto(origin+'/chat/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.wfAccountState==='locked');
  await page.locator('#wfAccountLoginUsername').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  // The first permission sheet is optional, device-scoped and belongs to the native shell on Android.
  const welcome=page.locator('#wfPermissionWelcome[open]');
  if(webAndroid||!android){
    await welcome.waitFor();
    assert.equal(await welcome.locator('[data-welcome-select]').count(),3);
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'permissions-'+shot+'.png')});
    await welcome.locator('[data-welcome-action=later]').tap();
    await welcome.waitFor({state:'detached'});
    if(!android)assert.equal(await page.evaluate(()=>window.mediaSetupCalls),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf-device-welcome-v1.chat'+(navigator.standalone?'.installed':''))),'1');
  }else assert.equal(await welcome.count(),0);
  if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'wow-'+shot+'.png')});
  assert.deepEqual(badPreloads,[],'the preloader must never request duplicate /chat/modules or /chat/chat assets');
  assert.equal(await page.locator('.wf-login-chat-icon').evaluate(async img=>{await img.decode();return img.naturalWidth}),192);
  const primary=async button=>assert.deepEqual(await button.evaluate(el=>{
    const css=getComputedStyle(el);return [css.backgroundColor,css.color];
  }),['rgb(135, 79, 60)','rgb(255, 255, 255)']);
  await primary(page.locator('.wf-account-login-submit'));
  assert.equal(await page.title(),'واو شات');
  assert.equal(requests.includes('auth.customerOptions'),false,'a normal login does not probe email recovery');
  if(webAndroid||iosInstalled){
    const actions=page.locator('.wf-login-visitor .wf-customer-auth-actions button').last();
    const recoverCustomer=async()=>{
      const before=requests.filter(x=>x==='auth.customerOptions').length;
      await actions.tap();
      const recovery=page.locator('#wowRecovery[open]');
      await recovery.waitFor();
      assert.equal(requests.filter(x=>x==='auth.customerOptions').length,before,'account recovery waits for an explicit customer choice');
      await recovery.getByRole('button',{name:'لديّ حساب زبون'}).tap();
      await recovery.waitFor({state:'detached'});
    };
    await recoverCustomer();
    await page.locator('.wf-login-visitor .wf-customer-auth [role=status]').filter({hasText:'غير مفعّلة'}).waitFor({timeout:4200});
    assert.equal(await page.locator('#wfAccountLoginUsername').isVisible(),true);
    await recoverCustomer();
    await page.locator('.wf-customer-auth-form input[type=email]').waitFor({timeout:4200});
    await actions.tap();
    await page.locator('#wfAccountLoginUsername').waitFor({timeout:4200});
    assert.equal(requests.filter(x=>x==='auth.customerOptions').length,2);
    assert.equal(requests.includes('auth.customerRecover'),false);
  }
  const connection=page.locator('#wfAccountLoginStatus');
  const userField=page.locator('#wfAccountLoginUsername');
  await userField.fill('test-reconnect');
  const beforeSignIn=requests.length;
  await page.context().setOffline(true);
  await page.waitForFunction(()=>document.getElementById('wfAccountLoginStatus').textContent.includes('غير متصل'));
  await page.context().setOffline(false);
  await page.waitForFunction(()=>!document.getElementById('wfAccountLoginStatus').textContent);
  assert.equal(await userField.inputValue(),'test-reconnect');
  assert.equal(await connection.textContent(),'');
  assert.equal(requests.slice(beforeSignIn).some(action=>action==='auth.signIn'),false);
  await userField.fill('');
  assert.equal(await page.locator('.wf-login-brand-name').textContent(),'واو شات');
  assert.equal(await page.evaluate(()=>WFAccountAccess.isRemote()),true);
  assert.equal(await page.locator('#page-dashboard').isVisible(),false);
  assert.equal(await page.evaluate(()=>wfInstallIdentity.status().installed),installed);
  assert.equal(await page.locator('#wfAccountLock [data-wf-install-guide]').isVisible(),!installed);
  if(webAndroid){
    await page.locator('#wfAccountLock [data-wf-install-guide]').tap();
    const apk=page.locator('#wfInstallGuide a[download]');
    const version=require('../wow-chat-updates/current.json');
    assert.equal(await apk.getAttribute('href'),'/wow-chat-updates/releases/wow-chat-'+version.versionCode+'.apk');
    assert.equal(await apk.getAttribute('download'),'WOW-CHAT-'+version.versionName+'.apk');
    await page.keyboard.press('Escape');
    await page.locator('#wfInstallGuide').waitFor({state:'hidden'});
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#wowEntryOptions').tap();
  assert.equal(await page.locator('#wfAccountLoginForm').isVisible(),false);
  await page.locator('.wf-entry-modes button').last().tap();
  await page.locator('.wf-join-form input').first().fill('Draft user');
  await page.locator('#wowJoinPassword').fill('fixture-password');
  await page.locator('#wowEntryOptions').tap();
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#wfAccountLoginForm').isVisible(),true);
  for(const [width,height] of [[320,568],[360,640],[844,390],[568,320],[768,1024],[1366,768],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>Math.abs(visualViewport.width-w)<1&&Math.abs(parseFloat(document.getElementById('wfAccountLock').style.getPropertyValue('--entry-vw'))-w)<1,width);
    await page.waitForFunction(h=>Math.abs(visualViewport.height-h)<2,height);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
    const box=await page.locator('#wfAccountLock').evaluate(g=>[g.scrollHeight-g.clientHeight,g.scrollWidth-g.clientWidth,...['.wf-account-login-submit','.wow-entry-nav'].map(q=>g.querySelector(q).getBoundingClientRect().bottom-g.getBoundingClientRect().bottom)]);
    if(Math.max(...box)>1){
      await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR||require('os').tmpdir(),'layout-'+engine.name()+width+'.png')});
      assert.fail(JSON.stringify({width,height,box}));
    }
  }
  await page.fill('#wfAccountLoginUsername',actor.username);
  await page.fill('#wfAccountLoginPassword','Fixture-only-password');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  try{
    await page.locator('#page-chat.active .wf-chat-room').first().waitFor({timeout:6500});
    const card=page.locator('#wowSetupCard');
    await card.waitFor({timeout:4000});
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().dirty),false);
    assert.equal(await page.locator('#wowJoinPassword').inputValue(),'');
    await primary(card.locator('.wow-setup-start'));
    for(const reduce of [false,true]){
      await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
      await page.evaluate(()=>{window.wowDialogResult=WFAccountAccess.requestLock();});
      const modal=page.locator('dialog.wow-sign-out[open]');
      await modal.waitFor();
      assert.equal(await modal.locator('h2').textContent(),'تسجيل الخروج');
      assert.equal(await modal.locator('.wow-lid').evaluate(n=>getComputedStyle(n).animationName),reduce?'none':'wow-lid');
      await modal.locator('.btn-s').tap();
      await page.evaluate(()=>window.wowDialogResult);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'ready');
      assert.equal(await modal.count(),0);
    }

    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'setup-'+shot+'.png')});
    if(webAndroid){
      for(const [width,height] of [[320,568],[568,320],[740,360],[844,390],[390,844]]){
        await page.setViewportSize({width,height});
        await page.waitForFunction(w=>Math.abs(visualViewport.width-w)<1,width);
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const fits=await page.evaluate(()=>{
          const box=sel=>document.querySelector(sel).getBoundingClientRect();
          const first=box('.wf-chat-room'),setup=box('#wowSetupCard'),dock=box('.wf-chat-dock');
          return first.bottom<=dock.top+1&&setup.bottom<=first.top+1&&setup.right<=innerWidth+1&&setup.left>=-1;
        });
        assert.ok(fits,'setup, first room and dock at '+width+'x'+height);
      }
    }
    if(android&&!webAndroid){
      const dialog=page.locator('#wfChatAccess[open]');
      assert.deepEqual(await page.evaluate(()=>permissionChecks),[]);
      await card.locator('.wow-setup-start').tap();
      await dialog.waitFor({timeout:2800});
      await primary(dialog.locator(':scope > button').first());
      await page.waitForFunction(()=>permissionChecks.includes('location'));
      assert.deepEqual(await page.evaluate(()=>permissionChecks),['status','notifications','camera','location']);
      await page.locator('#wfChatAccess[aria-busy=false]').waitFor();
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'wow-consent.png')});
      await dialog.locator('header button').tap();
    }
    else {
      if(iosInstalled){
        await page.waitForTimeout(3800);
        assert.equal(await page.locator('dialog[open]').count(),0);
        await card.locator('.wow-setup-details').tap();
        await page.locator('#wfChatAccess[open] header button').tap({timeout:3500});
      }else await card.locator('.wow-setup-dismiss').tap();
    }
    await card.waitFor({state:'detached'});
    const menu=page.locator('.wf-chat-inbox-options');
    const notes=page.locator('dialog.wf-release-notes[open]');
    if(installed&&android){
      await notes.waitFor({timeout:8500});
      assert.match(await notes.locator('.wf-release-version').textContent(),/واو شات/);
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'notes-'+shot+'.png')});
      await page.evaluate(()=>document.querySelector('#page-chat .wf-chat').classList.add('wf-calling-active'));
      await notes.waitFor({state:'hidden',timeout:1000});
      await page.evaluate(()=>document.querySelector('#page-chat .wf-chat').classList.remove('wf-calling-active'));
      await notes.waitFor({timeout:7500});
      await notes.locator('.wf-release-done').tap();
    }
    await menu.locator('summary').first().tap({timeout:3000});
    await menu.getByRole('button',{name:/ما الجديد/}).tap();
    await primary(notes.locator('.wf-release-done'));
    const editions=require('../release-notes.js');
    const chatCopy=editions.notesFor(editions.standaloneReleases.chat,'main','ar');
    assert.equal(await notes.locator('.wf-release-intro').textContent(),chatCopy.intro);
    assert((await notes.locator('.wf-release-version').textContent()).includes(chatCopy.version));
    await notes.locator('.wf-release-check').tap();
    if(installed&&android){
      await notes.waitFor({state:'hidden'});
      assert.deepEqual(await page.evaluate(()=>updateChecks),['check']);
      await menu.locator('summary').first().tap({timeout:3000});
      await menu.getByRole('button',{name:/البحث عن تحديث/}).tap();
      assert.deepEqual(await page.evaluate(()=>updateChecks),['check','check']);
    }else{
      await notes.getByText(/تعذّر التحقق/).waitFor({timeout:2500});
      await notes.locator('.wf-release-done').tap();
    }
    assert.equal(await menu.evaluate(node=>node.open),false);
    await menu.locator('summary').first().tap({timeout:3000});
    await menu.getByRole('button',{name:'إعدادات الدردشة',exact:true}).tap();
    await page.locator('[data-setting="wow-pattern"]').tap();
    const choices=page.locator('.wow-paper-options');
    await choices.waitFor({timeout:3000});
    assert.equal(await choices.locator('[aria-pressed=true]').getAttribute('value'),'Soft');
    for(const option of ['Bold','Soft','None','Normal']){
      await choices.locator('[value="'+option+'"]').tap({timeout:3000});
      assert.equal(await choices.locator('[aria-pressed=true]').getAttribute('value'),option);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.wowPattern),option.toLowerCase());
      if(option==='None')await page.waitForFunction(()=>getComputedStyle(document.querySelector('.wf-chat-side'),'::before').opacity==='0',null,{timeout:1250});
    }
    await page.locator('.wow-paper-status').filter({hasText:'حُفظ على هذا الجهاز'}).waitFor({timeout:1800});
    assert(await page.evaluate(()=>Object.keys(localStorage).some(k=>/^wow_paper_[0-9a-f]{64}$/.test(k)&&localStorage.getItem(k)==='Normal')));
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'paper-'+shot+'.png')});
    if(!longList)await choices.locator('[value=Soft]').tap();
    const hash=require('node:crypto').createHash('sha256').update(JSON.stringify(['wow-paper-v1',workspaceId,actor.id])).digest('hex');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),'wow_paper_'+hash),longList?'Normal':'Soft');
    await page.locator('.wf-chat-settings-back').first().tap();
    await page.locator('.wf-chat-settings-back').first().tap();
    await menu.locator('summary').first().tap({timeout:3000});
    await menu.getByRole('button',{name:'تسجيل الخروج'}).waitFor({timeout:3000});
    assert.equal(await menu.locator('[data-mark-chat-install]').isVisible(),!installed);
    const operations=menu.getByRole('button',{name:'عمليات الشركة',exact:true});
    assert.equal(await operations.isVisible(),webAndroid);
    if(webAndroid){
      await operations.tap();
      const balance=page.locator('[data-company-shortcut="invoice-balances"]');
      await balance.waitFor({timeout:3500});
      assert.equal(requests.includes('finance.list'),false);
      assert.equal(await page.locator('[data-company-shortcut="products"]').count(),1);
      assert.equal(await page.locator('[data-company-shortcut="payroll"]').count(),0);
      await balance.tap();
      await page.getByText('TEST-237',{exact:true}).waitFor({timeout:3500});
      assert.equal(requests.filter(k=>k==='finance.list').length,1);
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'wow-invoices.png')});
      await page.locator('.wf-chat-settings-back').first().tap();
      await page.locator('.wf-chat-settings-back').first().tap();
    }else await menu.locator('summary').first().tap();
    const bot=page.locator('.wf-chat-cloud-trigger:visible');
    assert.equal(await bot.count(),webAndroid?1:0);
    if(webAndroid){
      const previous=requests.filter(k=>k.startsWith('assistant.')).length;
      await bot.tap({timeout:3500});
      const panel=page.locator('dialog[data-assistant-mode=device]');
      await panel.waitFor({timeout:3500});
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'device-'+shot+'.png')});
      await panel.locator('.wf-chat-cloud-suggestions button').nth(1).tap();
      const question=panel.locator('textarea');
      assert.match(await question.inputValue(),/استخرج المهام/);
      await question.fill('استخرج المهام\nأرسل عرض السعر\nراجع مقاسات الطاولة\nتم تسليم الطلب');
      await panel.locator('.wf-chat-cloud-ask').tap();
      const response=panel.locator('[data-role=mark]');
      // Attachment can precede the first rendered reply while the suggestion grid is still active.
      await response.waitFor({state:'visible',timeout:2000});
      await page.waitForFunction(()=>document.querySelector('dialog[data-assistant-mode=device] [data-role=mark]')?.innerText.includes('عرض السعر'),null,{timeout:2000});
      assert.match(await response.innerText(),/عرض السعر/);
      assert.doesNotMatch(await response.innerText(),/تم تسليم/);
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'tasks-'+shot+'.png')});
      await panel.locator('.wf-chat-cloud-close').tap();
      assert.equal(requests.filter(k=>k.startsWith('assistant.')).length,previous);
    }
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'inbox-'+shot+'.png')});
    const paper=await page.locator('.wf-chat-side').evaluate(n=>{
      const css=getComputedStyle(n,'::before');return [css.maskImage||css.webkitMaskImage,css.pointerEvents,parseFloat(css.opacity)];
    });
    assert.match(paper[0],/wow-faces\.svg/);
    assert.equal(paper[1],'none');assert(paper[2]>.02&&paper[2]<.12);
    const shortcuts=page.locator('.wf-chat-sidebar-tools .wf-calling-start:has(.wf-calling-label-text)');
    assert.equal(await shortcuts.count(),2);
    await primary(shortcuts.first());await primary(shortcuts.last());
    if(webAndroid||iosInstalled){
      const dock=page.locator('.wf-chat-dock');
      const select=async id=>{
        await dock.locator('[data-tab="'+id+'"]').tap({timeout:3200});
        await dock.locator('[aria-current=page][data-tab="'+id+'"]').waitFor({timeout:3200});
      };
      const duration=()=>dock.evaluate(n=>parseFloat(getComputedStyle(n,'::before').transitionDuration));
      // The app-wide accessibility reset uses 0.01 ms to preserve transition events.
      assert.ok(await duration()<=0.00001);
      await page.emulateMedia({reducedMotion:'no-preference'});
      assert.ok(await duration()>.1);
      for(const focusPage of [true,false]){
        await select('calls');
        const history=page.locator('.wf-call-directory-page');
        await history.waitFor({state:'visible',timeout:3200});
        const consumed=await history.evaluate((el,focusPage)=>{
          el.focus();if(!focusPage)el.blur();
          return !document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
        },focusPage);
        assert.equal(consumed,true,'Android Back closes only call history');
        await dock.locator('[aria-current=page][data-tab=rooms]').waitFor({timeout:3200});
        assert.equal(await history.count(),0);
      }
      await select('more');
      const board=page.locator('[data-setting=proforma]');
      assert.equal(await board.count(),webAndroid?1:0);
      if(webAndroid){
        await board.tap();
        await page.locator('.wf-proforma [data-pf-action=order]').tap();
        const photo=page.locator('.wf-proforma .pf-zoom');
        await photo.tap();assert.equal(await photo.getAttribute('aria-expanded'),'true');
        assert.equal(await page.locator('.wf-proforma :is(.pf-price,[data-pf-action=adjust])').count(),0);
        await photo.tap();
      }
      await select('rooms');
      assert.equal(await page.locator('.wf-proforma').count(),0);
      await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,370)));
      assert.equal(await dock.locator('[aria-current=page]').count(),1);
      assert.equal(await dock.locator('[data-tab=status] [data-wow-glyph]').count(),1);
      assert.equal(await dock.locator('[data-wow-glyph]').count(),4);
      await page.emulateMedia({reducedMotion:'reduce'});
      for(const dir of ['ltr','rtl']){
        await dock.evaluate((n,d)=>n.dir=d,dir);
        await select('calls');
        const {delta,expected}=await dock.evaluate(async n=>{
          // aria-current changes during the tap. Even the 0.01ms transition
          // can still expose the previous transform until WebKit paints.
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const cs=getComputedStyle(n,'::before');
          const left=id=>n.querySelector('[data-tab="'+id+'"]').getBoundingClientRect().left;
          return {delta:new DOMMatrixReadOnly(cs.transform).m41,expected:left('calls')-left('rooms')};
        });
        assert.ok(dir==='rtl'?delta<0:delta>0,'dock follows '+dir+' direction, offset '+delta);
        assert.ok(Math.abs(delta-expected)<1,'dock highlight aligns with calls in '+dir+': '+delta+' vs '+expected);
        await select('rooms');
      }
      await dock.evaluate(n=>n.removeAttribute('dir'));
    }
    if(longList){
      const list=page.locator('.wf-chat-side>.wow-progress');
      const filters=page.locator('.wf-chat-filters');
      const selectFilter=key=>filters.locator('[data-inbox-filter="'+key+'"]').tap();
      await list.waitFor({timeout:3100});
      assert.equal(await list.getAttribute('data-direction'),'down');
      assert.equal(await filters.locator('.wow-unread-count').innerText(),'2');
      assert.equal(await list.evaluate(node=>node.getBoundingClientRect().left<25&&node.getBoundingClientRect().bottom<document.querySelector('.wf-chat-dock').getBoundingClientRect().top),true);
      await list.tap();
      await page.locator('.wf-chat-side>.wow-progress[data-direction=up]').waitFor({timeout:2300});
      await list.tap();
      await page.locator('.wf-chat-side>.wow-progress[data-direction=down]').waitFor({timeout:2300});
      await selectFilter('mentioned');
      assert.equal(await page.locator('.wf-chat-room').count(),1);
      await list.waitFor({state:'hidden'});
      await selectFilter('privateChats');
      assert.equal(await page.locator('.wf-chat-room').count(),7);
      await selectFilter('unread');await selectFilter('allChats');
      const search=page.locator('.wf-chat-room-search input');
      await search.fill('24 احمَد');assert.equal(await page.locator('.wf-chat-room').count(),1);
      await search.fill('دون نتيجة');
      await page.locator('.wow-clear-filters').tap();
      assert.equal(await search.inputValue(),'');assert.equal(await page.locator('.wf-chat-room').count(),15);
    }
    await page.context().setOffline(true);
    await page.locator('.wf-chat-connection-line').waitFor({timeout:3000});
    await page.context().setOffline(false);
    const search=page.locator('.wf-chat-sidebar-tools input[type=search]').first();
    await search.fill('مقاسات الغرفة');
    await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-room').length===1,null,{timeout:1800});
    assert.equal(await page.locator('.wf-chat-room').count(),1);
    await search.fill('');
    const entry=page.locator('[data-room-id="'+room.id+'"]').first();
    await entry.tap({timeout:3000});
    await page.locator('[data-msg="64"]').first().waitFor({timeout:4000});
    if(longList){
      const button=page.locator('.wf-chat-thread>.wow-progress'),feed=page.locator('.wf-chat-feed');
      await page.locator('.wf-chat-thread>.wow-progress[data-direction=up]').waitFor({timeout:3000});
      assert.equal(await page.locator('.wow-receipt-advanced').count(),0);
      await button.tap();await page.waitForFunction(()=>document.querySelector('.wf-chat-feed').scrollTop===0);
      await feed.evaluate(n=>n.scrollTop=(n.scrollHeight-n.clientHeight)*.35);
      await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.wf-chat-thread .wow-ring').getAttribute('stroke-dashoffset'))-65)<1);
      assert.equal(await button.getAttribute('data-direction'),'down');
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'progress-'+shot+'.png')});
      await button.tap();
      // WebKit can reach the scroll limit before the button finishes moving.
      await page.waitForFunction(()=>{
        const f=document.querySelector('.wf-chat-feed');
        const last=f?.querySelector('[data-msg="64"]'),control=f?.parentElement.querySelector('.wow-progress');
        return last&&control&&Math.abs(f.scrollHeight-f.clientHeight-f.scrollTop)<2&&
          last.getBoundingClientRect().bottom<=control.getBoundingClientRect().top;
      });
      assert.ok(await feed.evaluate(f=>f.querySelector('[data-msg="64"]').getBoundingClientRect().bottom<=f.parentElement.querySelector('.wow-progress').getBoundingClientRect().top));
      // The transition belongs to the first read render. A subsequent presence
      // refresh can replace that row before Playwright inspects it.
      await page.evaluate(()=>{
        const selector='[data-msg="64"][data-receipt=read]';
        const observer=new MutationObserver(records=>{
          // Two renders can complete in a single task. Inspect the actual
          // insertion records before falling back to the surviving row.
          const row=records.flatMap(r=>Array.from(r.addedNodes)).map(el=>
            el.matches?.(selector)?el:el.querySelector?.(selector)
          ).find(Boolean)||document.querySelector(selector);
          if(!row)return;
          window.firstReadTransition=row.querySelectorAll('.wow-receipt-advanced').length;
          observer.disconnect();
        });
        observer.observe(document.querySelector('.wf-chat-thread'),{childList:true,subtree:true,attributes:true,attributeFilter:['data-receipt']});
      });
      receipt='read';
      await page.locator('[data-msg="64"][data-receipt=read]').waitFor({timeout:13000});
      assert.equal(await page.evaluate(()=>window.firstReadTransition),1);
      await page.locator('.wf-chat-head .wf-chat-more-tools summary').first().tap();
      await page.locator('.wow-pin-action').tap({timeout:3500});
      await page.locator('.wf-chat-room [data-wow-glyph=pin]').waitFor({state:'attached',timeout:2600});
      assert.equal(await page.locator('.wf-chat-room').first().getAttribute('data-room-id'),room.id);
    }
    if(webAndroid){
      const head=page.locator('.wf-chat-head');
      await head.locator('.wf-chat-more-tools summary').first().tap();
      await head.getByRole('button',{name:'حضّرني للمكالمة'}).tap({timeout:3000});
      const center=page.locator('.wf-chat-work-center');
      const analyze=center.locator('.wf-chat-work-footer .wf-chat-work-primary');
      await center.getByText('المقاس ١٢٠ × ٦٠ سم').waitFor({timeout:4000});
      assert.equal(await center.locator('[data-work-action][aria-pressed=true]').getAttribute('data-work-action'),'call-brief');
      assert.equal(await center.locator('[data-work-action]').count(),28);
      assert.equal(await analyze.isEnabled(),false);
      assert(await center.locator('.wf-chat-work-excerpt span').first().evaluate(n=>n.clientWidth>160&&n.scrollWidth<=n.clientWidth+1));
      await center.locator('input[type=checkbox]').first().check();
      assert.equal(generated.length,0);
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'brief-'+shot+'.png')});
      await analyze.tap();
      await center.getByText('المطلوب تأكيد المقاس قبل التصنيع.').waitFor({timeout:4200});
      assert.equal(generated.length,1);
      assert.deepEqual(generated[0].refs,['S1']);
      assert.match(generated[0].focus,/Call brief/);
      assert.doesNotMatch(JSON.stringify(generated[0]),/المقاس|ملاحظات خاصة/);
      await page.locator('.wf-chat-settings-back').first().tap();
    }
    const compose=page.locator('.wf-chat-send-tools textarea').first();
    const callsBeforeBrief=requests.filter(k=>k.startsWith('assistant.')).length;
    const source=page.locator('[data-msg="64"] .wf-chat-bubble').first();
    await source.dispatchEvent('contextmenu',{pointerType:'mouse'});
    const actions=page.locator('.wf-chat-menu-actions');
    if(longList){
      await actions.getByRole('button',{name:'تحديد',exact:true}).tap({timeout:2300});
      await page.locator('[data-msg="30"] .wf-chat-bubble').first().tap({timeout:2300});
      await page.locator('.wf-chat-selection .wow-review-open').tap({timeout:2500});
    }else await actions.locator('.wow-review-open').tap({timeout:2300});
    const review=page.locator('.wow-brief');
    await review.waitFor({timeout:3200});
    assert.equal(await review.locator('.wow-brief-card').count(),longList?2:1);
    assert.equal(await review.locator('bdi').first().innerText(),'120 × 60 cm = 1200 × 600 mm');
    const localSummary=review.locator('.wow-brief-local');
    assert.equal(await localSummary.count(),webAndroid?1:0);
    if(webAndroid){
      await localSummary.tap();
      const extract=review.locator('.wow-brief-extract');
      assert.match(await extract.innerText(),/المقاس/);
      assert.doesNotMatch(await extract.innerText(),/ملاحظات خاصة/);
      await localSummary.tap();assert.equal(await extract.innerText(),'');
    }
    assert.equal(await review.locator('[data-brief-action]').count(),webAndroid?2:0);
    assert.equal(requests.filter(k=>k.startsWith('assistant.')).length,callsBeforeBrief);
    if(longList){
      await review.locator('[data-brief-filter=questions]').tap();
      assert.equal(await review.locator('article:visible').count(),1);
      await review.locator('article:visible [aria-pressed]').tap();
      await review.locator('[data-brief-filter=remaining]').tap();
      assert.equal(await review.locator('article:visible').count(),1);
      await review.locator('[data-brief-filter=messages]').tap();
      assert.equal(await review.locator('progress').evaluate(n=>n.value),1);
    }
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'review-'+shot+'.png')});
    for(const [width,height] of webAndroid?[[320,568],[844,390],[768,1024],[1366,768],[390,844]]:[[390,844]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>Math.abs(visualViewport.width-w)<1,width);
      assert(await review.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
    }
    if(webAndroid){
      await review.locator('[data-brief-action=conflicts]').tap();
      const active=page.locator('.wf-chat-work-excerpts');
      await active.waitFor({timeout:3100});
      assert.equal(await active.locator('input').count(),2);
      assert.equal(await active.locator('input:checked').count(),0);
      assert.equal(await active.getByText('ملاحظات خاصة خارج الاختيار').count(),0);
      await active.locator('input').last().check();
      await page.locator('.wf-chat-work-footer .wf-chat-work-primary:visible').tap();
      await page.locator('.wf-chat-work-output:visible').waitFor({timeout:3600});
      assert.deepEqual(generated[1].refs,['S3']);
      assert.match(generated[1].focus,/conflicting/);
      await page.locator('.wf-chat-work-back').tap();
      assert.equal(await review.locator('progress').evaluate(n=>n.value),1);
    }
    await review.locator('[data-brief-source]').last().tap();
    await page.locator('[data-msg="64"][data-notice-target]').waitFor({timeout:3000});
    if(longList)await page.locator('.wf-chat-selection').getByRole('button',{name:'إلغاء',exact:true}).tap();
    assert.equal(await compose.inputValue(),'');
    if(!longList){
      const bubble=page.locator('[data-msg="64"] .wf-chat-bubble').first();
      const swipe=async()=>{
        await bubble.dispatchEvent('pointerdown',{pointerId:8,isPrimary:true,pointerType:'touch',clientX:22,clientY:200});
        await bubble.dispatchEvent('pointerup',{pointerId:8,isPrimary:true,pointerType:'touch',clientX:113,clientY:204});
      };
      await swipe();
      const ideas=page.locator('.wow-draft-ideas');
      await ideas.locator('button').first().waitFor({timeout:2300});
      assert.equal(await ideas.locator('button').count(),2);
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'ideas-'+shot+'.png')});
      await ideas.locator('button').first().tap();
      assert.equal(await compose.inputValue(),'120 × 60 cm = 1200 × 600 mm');
      assert.equal(await ideas.locator('button').count(),0);
      await compose.fill('');
      await ideas.locator('button').last().tap();
      assert.equal(await compose.inputValue(),'ممكن صورة توضّح مكان القياس؟');
      await compose.fill('مسودة لا تتغير');
      assert.equal(await ideas.locator('button').count(),0);
      await page.locator('.wf-chat-draft-info button').last().tap();
      assert.equal(await compose.inputValue(),'مسودة لا تتغير');
      await compose.fill('');
      assert.equal(requests.some(r=>r.startsWith('assistant.')),false);
    }
    await primary(page.locator('.wf-chat-send-tools .wf-chat-primary-action').first());
    await compose.fill('اختبار لون الإرسال');
    await primary(page.locator('.wf-chat-send-tools .wf-collab-primary').first());
    if(!longList)await compose.fill('');
    await page.locator('.wf-chat-back').first().tap();
    if(longList){
      await page.locator('[data-inbox-filter=chatDrafts]').tap();
      assert.equal(await page.locator('.wf-chat-room').count(),1);
      await page.locator('[data-inbox-filter=pinnedChats]').tap();
      assert.equal(await page.locator('.wf-chat-room').count(),1);
      await page.locator('[data-inbox-filter=allChats]').tap();
      await page.locator('.wf-chat-side>.wow-progress[data-direction=down]').waitFor({timeout:2400});
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'pinned-'+shot+'.png')});
    }
    await entry.tap();
    await page.locator('[data-msg="64"]').first().waitFor();
    if(!longList){
      await source.dispatchEvent('contextmenu',{pointerType:'mouse'});
      await actions.locator('.wow-review-open').tap({timeout:2500});
      await review.waitFor({timeout:2500});
      assert.equal(await review.locator('progress').evaluate(n=>n.value),0);
      lastMessage='تعديل المقاس بعد المراجعة';
      await page.evaluate(()=>window.dispatchEvent(new Event('online')));
      await review.waitFor({state:'detached',timeout:7600});
      await page.locator('[data-msg="64"]').getByText(lastMessage).waitFor({timeout:2500});
      assert.equal(requests.some(r=>r.startsWith('assistant.')),false);
    }
  }catch(error){
    t.diagnostic(JSON.stringify({requests,errors,ui:await page.evaluate(()=>[document.documentElement.dataset.wfAccountState,document.querySelector('.page.active')?.id,WFAppUpdates.getSafety(),document.body.innerText.slice(0,340)])}));
    throw error;
  }
  assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().workspaceId),workspaceId);
  await page.evaluate(()=>showPage('dashboard'));
  assert.equal(await page.locator('#page-chat.active').isVisible(),true);
  assert.equal(await page.locator('#page-dashboard').isVisible(),false);
  if(!longList){
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.wowPattern==='soft'||document.querySelector('#wfAccountLoginUsername')?.getClientRects().length,null,{timeout:16000});
    if(await page.locator('#wfAccountLoginUsername').isVisible()){
      await page.fill('#wfAccountLoginUsername',actor.username);
      await page.fill('#wfAccountLoginPassword','Fixture-only-password');
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
    }
    await page.waitForFunction(()=>document.documentElement.dataset.wowPattern==='soft',null,{timeout:8000});
  }
  assert.equal(requests.includes('chat.send'),false);
  assert.deepEqual(errors,[]);
});
