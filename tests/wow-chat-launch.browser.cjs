'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr';
const root=path.resolve(__dirname,'..');
for(const [engine,webAndroid] of [[chromium,false],[webkit,false],[chromium,true]])test(engine.name()+(webAndroid?' browser':'')+' • fresh WOW CHAT starts at company login on a phone',async t=>{
  const android=engine===chromium;
  const browser=await engine.launch(android?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    serviceWorkers:'block',reducedMotion:'reduce',locale:'ar',
    userAgent:webAndroid?'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537.36':android?'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.0 WowChatAndroid/1':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
  page.setDefaultTimeout(16000);
  const errors=[],requests=[];
  const workspaceId='60000000-0000-4000-8000-000000000068';
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'فريق الاختبار',username:'chat_employee',status:'active',sessionVersion:1,permissions:['chat.view','chat.edit']};
  const room={id:'00000000-0000-4000-8000-000000000002',kind:'group',role:'owner',name:'فريق التصميم',unread:1,last:{id:'64',text:'مقاسات الغرفة جاهزة',at:new Date().toISOString()}};

  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})});
    if(url.pathname==='/fixture'){
      const {action}=route.request().postDataJSON();
      requests.push(action);
      const respond=data=>route.fulfill({json:{ok:true,...data}});
      if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))return respond({workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
        session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}});
      if(action==='chat.init')return respond({me:actor});
      if(action==='chat.rooms')return respond({rooms:[room]});
      if(action==='chat.members')return respond({members:[actor]});
      if(action==='chat.feed')return respond({messages:[{id:'64',roomId:room.id,authorId:actor.id,author:actor.name,text:room.last.text,createdAt:room.last.at}],prefs:{draft:'',readId:'64',wallpaper:'plain'}});
      return respond({registrationEnabled:false,recoveryEnabled:false});
    }
    if(route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  if(webAndroid)await page.addInitScript(()=>localStorage.setItem('wf_theme','dark'));
  await page.goto(origin+'/chat/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.wfAccountState==='locked');
  await page.locator('#wfAccountLoginUsername').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'wow-'+engine.name()+(webAndroid?'-dark':'')+'.png')});
  assert.equal(await page.locator('.wf-login-chat-icon').evaluate(async img=>{await img.decode();return img.naturalWidth}),192);
  assert.equal(await page.locator('.wf-account-login-submit').evaluate(el=>getComputedStyle(el).backgroundColor),webAndroid?'rgb(245, 246, 248)':'rgb(38, 39, 45)');
  assert.equal(await page.title(),'WOW CHAT');
  assert.equal(await page.locator('.wf-login-brand-name').textContent(),'WOW CHAT');
  assert.equal(await page.evaluate(()=>WFAccountAccess.isRemote()),true);
  assert.equal(await page.locator('#page-dashboard').isVisible(),false);
  assert.equal(await page.locator('#wfAccountLock [data-wf-install-guide]').isVisible(),!android||webAndroid);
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
  await page.fill('#wfAccountLoginUsername',actor.username);
  await page.fill('#wfAccountLoginPassword','Fixture-only-password');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  try{
    await page.locator('#page-chat.active .wf-chat-room').first().waitFor({timeout:6500});
    await page.locator('dialog[data-mark-guide] button').last().tap({timeout:4000});
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'inbox-'+engine.name()+(webAndroid?'-dark':'')+'.png')});
    const entry=page.locator('[data-room-id="'+room.id+'"]').first();
    await entry.tap({timeout:3000});
    await page.locator('[data-msg="64"]').first().waitFor({timeout:4000});
    await page.locator('.wf-chat-back').first().tap();
    await entry.tap();
    await page.locator('[data-msg="64"]').first().waitFor();
  }catch(error){
    t.diagnostic(JSON.stringify({requests,errors,ui:await page.evaluate(()=>[document.documentElement.dataset.wfAccountState,document.querySelector('.page.active')?.id,document.body.innerText.slice(0,340)])}));
    throw error;
  }
  assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().workspaceId),workspaceId);
  await page.evaluate(()=>showPage('dashboard'));
  assert.equal(await page.locator('#page-chat.active').isVisible(),true);
  assert.equal(await page.locator('#page-dashboard').isVisible(),false);
  assert.equal(requests.includes('chat.send'),false);
  assert.deepEqual(errors,[]);
});
