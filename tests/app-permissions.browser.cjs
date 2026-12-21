'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict');
const {browser,fixture} = require('./device-tools-fixture.cjs');
const trigger = '[data-wf-app-permissions]', dialog = '#wfAppPermissions';
function instrument() {
  window.calls = []; window.stopped = 0; window.requests = 0; window.locationRequests = 0;
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async ({name})=>{
    if(name==='geolocation')window.locationRequests++;
    if (name !== 'microphone') throw new TypeError('unknown descriptor');
    return {state:'denied'};
  }}});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:constraints=>{
    window.calls.push(constraints);
    return new Promise((resolve,reject)=>{
      window.deliver = () => resolve({getTracks:()=>[{kind:constraints.video?'video':'audio',readyState:'live',stop(){window.stopped++;}}]});
      window.refuse = (name) => reject(Object.assign(new Error(),{name}));
    });
  }}});
  Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission(){window.requests++;}}});
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:()=>window.locationRequests++,watchPosition:()=>window.locationRequests++}});
  window.WFCloud = {getSnapshot:()=>({authenticated:true})};
  window.WFAccountAccess = {can:()=>true};
  window.WFPush = {getSnapshot:()=>({status:'ready',canEnable:true}),subscribe:()=>()=>{}};
  window.WFLocationShare = {state:()=>({authenticated:true,available:true,recipientLabel:'Company management'}),open:()=>window.locationRequests++};
  window.showPage = page=>{window.route=page;};
}
test('opening permissions, querying state and signing in never request camera, microphone, location or notifications',async t => {
  const page = await fixture(await browser(t),{setup:instrument,ua:'iPhone'});
  await page.locator(trigger).click();
  const d = page.locator(dialog), alerts = d.locator('[data-permission="notifications"]'), location = d.locator('[data-permission="location"]');
  await d.getByText('Blocked on device').waitFor();
  assert.equal(await d.locator('[data-permission="camera"] .wf-permission-state').innerText(),'Permission status unavailable');
  assert.match(await alerts.innerText(),/Home Screen.*Sign in/s);
  assert.equal(await alerts.locator('button').isVisible(),false); assert.equal(await location.locator('button').isVisible(),false);
  assert.doesNotMatch(await alerts.innerText(),/enabled on this device/);
  assert.deepEqual(await page.evaluate(()=>[calls.length,requests,locationRequests]),[0,0,0]);
  await page.keyboard.press('Escape'); assert.equal(await page.locator(trigger).evaluate(n=>n===document.activeElement),true);
  await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='ready';});
  await page.locator(trigger).click();
  assert.equal(await location.count(),0);
  assert.equal(await page.evaluate(()=>locationRequests),0);
  await alerts.getByRole('button',{name:'Set up account notifications'}).click();
  assert.equal(await page.evaluate(()=>window.route),'notifications'); assert.equal(await page.evaluate(()=>requests),0);
});
test('user-triggered individual media checks stop all acquired tracks even after closing; rejected requests can be retried',async t => {
  const page = await fixture(await browser(t),{setup:instrument});
  await page.locator(trigger).click();
  const d = page.locator(dialog), camera = d.getByRole('button',{name:'Test camera'}), microphone = d.getByRole('button',{name:'Test microphone'});
  await camera.click(); assert.equal(await camera.isDisabled(),true);
  await page.keyboard.press('Escape'); await page.locator(trigger).click();
  assert.equal(await camera.isDisabled(),true); await page.evaluate(()=>deliver());
  await page.waitForFunction(()=>window.stopped===1);
  assert.equal(await d.getByText(/Check passed/).count(),0,'late results must not update a new dialog');
  await microphone.click(); await page.evaluate(()=>refuse('NotAllowedError'));
  await d.getByText(/Check permissions for this site/).waitFor();
  await microphone.click(); await page.evaluate(()=>deliver()); await d.getByText('Check passed. Capture has stopped.').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),[{video:true,audio:false},{video:false,audio:true},{video:false,audio:true}]);
  assert.equal(await page.evaluate(()=>window.stopped),2);
  assert.equal(await page.evaluate(()=>window.requests+window.locationRequests),0);
});
test('localized permission actions stay inside the lock and fit narrow widths',async t => {
  const page = await fixture(await browser(t),{setup:instrument}); await page.setViewportSize({width:320,height:518});
  for (const [lang,title] of [['ar','أذونات التطبيق'],['en','App permissions'],['tr','Uygulama izinleri'],['fr','Autorisations de l’application'],['ru','Разрешения приложения']]) {
    await page.evaluate(lang=>document.documentElement.lang=lang,lang);
    await page.getByRole('button',{name:title}).click();
    const d = page.locator(dialog); assert.equal(await d.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.equal(await d.locator('h2').innerText(),title);assert.equal(await d.locator('section').count(),5);
    assert.equal(await d.evaluate(n=>n.scrollWidth <= n.clientWidth && !!n.closest('#wfAccountLock')),true);
    await d.locator('.wf-device-close').click();
  }
});
test('nested form dialogs keep text controls in their tab order and restore focus to their launcher',async t => {
  const page = await fixture(await browser(t),{setup:instrument});
  await page.locator(trigger).click();
  await page.evaluate(()=>{
    const launch = document.querySelector('#wfAppPermissions [data-permission="camera"] button');
    const child = WFDeviceUI.dialog(launch,'nestedForm','en','Close',()=>{});
    child.title.textContent = 'Address';
    const input = document.createElement('input'); input.type='text';
    const disabled = document.createElement('input'); disabled.disabled=true;
    const hidden = document.createElement('textarea'); hidden.hidden=true;
    child.panel.append(input,disabled,hidden); child.close.focus();
  });
  const child = page.locator('#nestedForm');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await child.locator('input:not(:disabled)').evaluate(n=>n===document.activeElement),true);
  await page.keyboard.press('Tab');
  assert.equal(await child.locator('.wf-device-close').evaluate(n=>n===document.activeElement),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator(dialog).isVisible(),true); assert.equal(await child.count(),0);
  assert.equal(await page.locator(dialog+' [data-permission="camera"] button').evaluate(n=>n===document.activeElement),true);
});
test('an unanswered media prompt times out and late tracks never complete a newer test',async t => {
  const page=await fixture(await browser(t),{setup:instrument});
  await page.clock.install();await page.locator(trigger).click();
  const d=page.locator(dialog),camera=d.getByRole('button',{name:'Test camera'});
  await camera.click();await page.evaluate(()=>{window.first=window.deliver;});
  await page.clock.fastForward(31000);
  assert.equal(await camera.isDisabled(),false);assert(await d.getByText(/did not respond/).isVisible());
  await camera.click();await page.evaluate(()=>window.first());
  assert.equal(await page.evaluate(()=>window.stopped),1);
  assert.equal(await camera.isDisabled(),true);assert.equal(await d.getByText(/Check passed/).count(),0);
  await page.evaluate(()=>window.deliver());await d.getByText(/Check passed/).waitFor();
  assert.equal(await camera.isDisabled(),false);assert.equal(await page.evaluate(()=>window.stopped),2);
});

test('company and admin permission actions open the file chooser, preserve save bytes, request location on click and launch device settings',async t=>{
  const engine=await browser(t);
  for(const url of ['/','/platform/']){
    const page=await fixture(engine,{url,setup:()=>{
      window.nativeActions=[];
      window.MarkDeviceFiles={postMessage:value=>nativeActions.push(JSON.parse(value))};
      window.located=0;
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
        getCurrentPosition(ok){window.located++;ok({coords:{latitude:40.08,longitude:29.51,accuracy:25}});}
      }});
    }});
    await page.locator(trigger).click();
    const d=page.locator(dialog);
    assert.equal(await page.evaluate(()=>located),0);
    const chooser=page.waitForEvent('filechooser');
    await d.locator('[data-permission="files"] button').click();
    await (await chooser).setFiles({name:'sizes.pdf',mimeType:'application/pdf',buffer:Buffer.from('PDF')});
    const tools=page.locator('#mark-device-panel');
    await tools.getByRole('button',{name:'Download',exact:true}).click();
    await page.waitForFunction(()=>nativeActions.some(action=>action.action==='save'&&action.name==='sizes.pdf'&&action.bytes==='UERG'));
    await tools.getByRole('button',{name:'Close'}).click();
    await page.locator(trigger).click();
    await d.locator('[data-permission="personal-location"] button').click();
    await tools.getByRole('link',{name:'Open in Maps'}).waitFor();
    assert.equal(await page.evaluate(()=>located),1);
    await tools.getByRole('button',{name:'Close'}).click();
    await page.locator(trigger).click();
    await d.getByRole('button',{name:'Open app permission settings'}).click();
    assert.equal(await page.evaluate(()=>nativeActions.at(-1).action),'appSettings');
    await page.close();
  }
});

test('new business phone bridge requires a real click and serializes attempts without opening a second web dialog',async t=>{
  const engine=await browser(t);
  for (const app of ['accounting','showroom']) {
    const page=await fixture(engine,{ua:'Android MarkBusiness/1.1 AndroidBusiness/1 BusinessPermissions/1',standalone:true,setup:()=>{
      window.WFBusinessApp='accounting';history.replaceState(null,'','/accounting/');
      window.calls=[];
      window.flutter_inappwebview={callHandler(...args){
        calls.push(args);return new Promise(resolve=>{window.done=resolve;});
      }};
    }});
    await page.evaluate(app=>{window.WFBusinessApp=app;document.querySelector('[data-wf-app-permissions]').click();},app);
    assert.deepEqual(await page.evaluate(()=>calls),[]);
    await page.locator(trigger).click({clickCount:2});
    assert.deepEqual(await page.evaluate(()=>calls),[['businessPermissions']]);
    assert.equal(await page.locator(dialog).count(),0);
    await page.evaluate(()=>done(false));
    await page.locator(trigger).click();
    assert.equal(await page.evaluate(()=>calls.length),2);
    await page.evaluate(()=>done(true));
    await page.close();
  }
});

function installedSetup() {
  const app=document.location.pathname==='/'?(navigator.userAgent.includes('chat')?'chat':
    navigator.userAgent.includes('showroom')?'showroom':'accounting'):document.location.pathname.split('/')[1];
  if(app==='chat')window.WFMarkChatApp=true;
  else window.WFBusinessApp=app;
  history.replaceState(null,'','/'+app+'/'+(navigator.userAgent.includes('linked')?'?call=1':''));
  if (navigator.userAgent.includes('signed')) {
    window.WFCloud={getSnapshot:()=>({authenticated:true})};
    window.WOWChatSetup={open(...args){
      window.setupArguments=args;
      const d=document.createElement('dialog');d.id='wfChatAccess';document.body.append(d);d.showModal();
    }};
    document.addEventListener('DOMContentLoaded',()=>{
      document.documentElement.dataset.wfAccountState='ready';
      if (navigator.userAgent.includes('oncall'))document.body.classList.add('wf-calling-active');
    });
  }
  if (!navigator.userAgent.includes('signed')) document.addEventListener('DOMContentLoaded',()=>document.documentElement.classList.add('wf-booting'));
  window.requested=0;window.granted=navigator.userAgent.includes('granted');
  Object.defineProperty(window,'Notification',{configurable:true,value:{permission:granted?'granted':'default',requestPermission(){requested++;}}});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia(){requested++;throw Error('test');}}});
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:granted?'granted':'prompt'})}});
}
test('mobile PWAs offer only relevant permissions in five languages and defer per app without asking the OS',async t=>{
  const engine=await browser(t);
  for(const [device,app,lang] of [['iPhone','chat','ar'],['Android','accounting','en'],['iPad','showroom','fr'],['Android','chat','ru'],['Android','showroom','tr']]){
    const page=await fixture(engine,{setup:installedSetup,standalone:true,ua:device+' '+app,lang});
    const d=page.locator(dialog);
    await d.waitFor({timeout:4000});
    await page.setViewportSize({width:320,height:510});
    assert.equal(await d.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.equal(await d.locator('[data-permission=microphone]').count(),Number(app==='chat'));
    assert.equal(await d.locator('[data-permission=camera]').count(),1);
    assert.equal(await d.locator('[data-permission=notifications] button').isVisible(),false);
    assert.equal(await d.locator('.wf-permission-battery').count(),Number(device==='Android'));
    assert.equal(await d.evaluate(n=>n.scrollWidth<=n.clientWidth && !!n.closest('#wfAccountLock')),true);
    assert.equal(await page.evaluate(()=>requested),0);
    await d.locator('.wf-device-secondary').click();
    await page.goto('https://device-tools.test/');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.equal(await d.count(),0);
    assert.equal(await page.evaluate(()=>requested),0);
    await page.close();
  }
});
test('signed-in installed Chat uses its own review without auto-enable or a second permission sheet',async t=>{
  const page=await fixture(await browser(t),{setup:installedSetup,standalone:true,ua:'iPhone chat signed'});
  await page.locator('#wfChatAccess[open]').waitFor({timeout:4000});
  assert.deepEqual(await page.evaluate(()=>[setupArguments,requested,WFAppPermissions.initialChatOffer()]),[[],0,true]);
  assert.equal(await page.locator(dialog).count(),0);
  await page.evaluate(()=>document.querySelector('#wfChatAccess').close());
  assert.equal(await page.evaluate(()=>WFAppPermissions.initialChatOffer()),false);
});
test('ordinary tabs, native hosts, deep links and fully granted installations receive no startup prompt',async t=>{
  const engine=await browser(t);
  for(const ua of ['Android tab','Android linked','Android wv','Android MarkBusiness/1.1','Android WowPermissions/1 chat','Android MarkRobotAndroid/1','Android WowManagementAndroid/1','Android WowFullAndroid/1','Android signed chat oncall','iPhone granted','desktop']){
    const page=await fixture(engine,{setup:installedSetup,standalone:!ua.includes('tab'),ua});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.equal(await page.locator(dialog+',#wfChatAccess').count(),0,ua);
    assert.equal(await page.evaluate(()=>requested),0);
    await page.close();
  }
});

const welcomeSelector='#wfPermissionWelcome[open]';
async function startSetup(page,surface='chat'){
  await page.evaluate(surface=>{
    window.WFMarkChatApp=surface==='chat';
    if(surface==='accounting'||surface==='showroom')window.WFBusinessApp=surface;
    const form=document.createElement('form');
    form.id='wfAccountLoginForm';form.innerHTML='<input name="username"><button type="button">Log in</button>';
    document.querySelector('#wfAccountLock').append(form);
  },surface);
  await page.addScriptTag({path:require.resolve('../modules/platform/permission-welcome.js')});
}
function setupDevice(){
  window.calls=[];
  Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async({name})=>({state:'prompt'})}});
  Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'default',requestPermission:async()=>{
    calls.push('notifications');return 'granted';
  }}});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async({video})=>{
    calls.push(video?'camera':'microphone');
    if(video)throw new DOMException('denied','NotAllowedError');
    return {getTracks:()=>[{stop(){calls.push('stop');}}]};
  }}});
  window.WFPush={enable:()=>calls.push('bind')};
}
test('Android web startup shows optional battery steps in the active language without changing grants',async t=>{
  const engine=await browser(t);
  for(const [lang,app,title] of [
    ['ar','chat','البطارية والعمل في الخلفية'],
    ['en','accounting','Battery and background activity'],
    ['tr','mark','Pil ve arka plan etkinliği'],
    ['fr','showroom','Batterie et activité en arrière-plan'],
    ['ru','chat','Батарея и работа в фоне']
  ]){
    const page=await fixture(engine,{ua:'Android 15',lang,setup:setupDevice});
    page.setDefaultTimeout(4500);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:320,height:510});
    const icon=app==='mark'?'apple-touch-icon.png':app+'/icon-192.png';
    await page.route('**/'+icon+'*',route=>route.fulfill({path:require.resolve('../'+icon)}));
    await startSetup(page,app);
    const panel=page.locator(welcomeSelector),help=panel.locator('.wf-permission-battery');
    const toggle=help.locator('summary');
    assert.equal(await toggle.innerText(),title);
    assert.equal(await panel.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.ok((await panel.locator('h2').evaluate(n=>getComputedStyle(n,'::before').backgroundImage)).includes('/'+icon));
    assert.equal(await help.evaluate(n=>n.open),false);
    const selected=panel.locator('[data-welcome-select]:checked');
    const count=await selected.count();
    await toggle.click();
    await help.locator('li').first().waitFor();
    assert.equal(await help.locator('li').count(),2);
    assert.equal(await help.locator('input,button,a,[data-state]').count(),0);
    if(lang==='en'){
      assert.match(await help.innerText(),/cannot read or change.*browser.*Android Settings.*force stop/s);
    }
    for(const size of [{width:320,height:510},{width:568,height:280}]){
      await page.setViewportSize(size);
      assert.ok(await panel.evaluate(n=>[n,n.querySelector('.wf-welcome-options'),n.querySelector('details')]
        .every(el=>el.scrollWidth<=el.clientWidth+1)));
      await help.locator('p').last().scrollIntoViewIfNeeded();
      assert.ok(await panel.locator('[data-welcome-action=later]').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight));
    }
    await toggle.press('Enter');
    assert.equal(await help.evaluate(n=>n.open),false);
    assert.equal(await selected.count(),count);
    await panel.locator('[data-welcome-action=later]').click();
    assert.deepEqual(await page.evaluate(()=>calls),[]);
    await page.close();
  }
});
test('first phone setup requests only the selected device permissions and a refusal keeps login usable',async t=>{
  const page=await fixture(await browser(t),{ua:'Android 15',lang:'ar',setup:setupDevice});
  page.setDefaultTimeout(4200);
  await startSetup(page);
  const panel=page.locator(welcomeSelector);
  await panel.waitFor();
  assert.equal(await panel.locator('[data-welcome-action=start]').innerText(),'تفعيل جميع الأذونات');
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  await panel.locator('[data-welcome-action=start]').evaluate(b=>b.click());
  assert.deepEqual(await page.evaluate(()=>calls),[],'scripted clicks never ask');
  await panel.locator('[data-welcome-action=start]').click();
  await panel.locator('[data-state=denied]').first().waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['notifications','camera','microphone','stop']);
  await panel.locator('[data-welcome-action=later]').click();
  await page.locator('[name=username]').fill('worker');
  assert.equal(await page.locator('[name=username]').inputValue(),'worker');
  await page.reload();
  await startSetup(page);
  assert.equal(await page.locator(welcomeSelector).count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('wf-device-welcome-v1.chat')),'1');
  await page.reload();
  await startSetup(page,'accounting');
  assert.equal(await panel.locator('[data-welcome-select]').count(),2);
  await panel.locator('[data-welcome-select=notifications]').uncheck();
  assert.equal(await panel.locator('[data-welcome-action=start]').innerText(),'تفعيل المحدّد');
  await panel.locator('[data-welcome-action=start]').click();
  await panel.locator('[data-state=denied]').first().waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['camera']);
});
test('first-run cancellation stops a pending track and does not resume the queue',async t=>{
  const instance=await browser(t);
  for(const mode of ['skip','signin']){
    const page=await fixture(instance,{ua:'iPhone',setup:setupDevice});
    page.setDefaultTimeout(4500);
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=({video})=>new Promise(resolve=>{
        calls.push(video?'camera':'microphone');
        window.finishStream=()=>resolve({getTracks:()=>[{stop(){calls.push('stop');}}]});
      });
    });
    await startSetup(page);
    const panel=page.locator(welcomeSelector);
    await panel.locator('[data-welcome-action=start]').click();
    assert.equal(await panel.locator('.wf-permission-battery').count(),0);
    await page.waitForFunction(()=>!!window.finishStream);
    if(mode==='skip')await panel.locator('[data-welcome-action=later]').click();
    else await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='ready';});
    await panel.waitFor({state:'detached'});
    await page.evaluate(()=>finishStream());
    await page.waitForFunction(()=>calls.includes('stop'));
    assert.deepEqual(await page.evaluate(()=>calls),['camera','stop']);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf-device-welcome-v1.chat')),mode==='skip'?'1':null);
    await page.close();
  }
});
test('no duplicate onboarding on a native phone, desktop, completed setup, or direct invite',async t=>{
  const instance=await browser(t);
  for(const [ua,url,complete] of [['Android 15 WowChatAndroid/1 WowPermissions/1','/'],['Android 14 AndroidBusiness/1','/'],['Desktop','/'],['Android 14','/#invite=abc'],['Android 15','/',true],['iPhone','/','unavailable']]){
    const page=await fixture(instance,{ua,url,setup:setupDevice});
    if(complete==='unavailable')await page.evaluate(()=>{
      Object.defineProperty(navigator,'mediaDevices',{value:undefined});
      Object.defineProperty(window,'Notification',{value:undefined});
    });
    else if(complete)await page.evaluate(()=>{
      Notification.permission='granted';navigator.permissions.query=async()=>({state:'granted'});
    });
    await startSetup(page);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    assert.equal(await page.locator(welcomeSelector).count(),0,ua);
    assert.deepEqual(await page.evaluate(()=>calls),[]);
    await page.close();
  }
});
