'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium, webkit } = require('playwright');
const origin = 'https://markrobot.wowfurniture.com.tr';
const workspaceId = '60000000-0000-4000-8000-000000000068';
const root = path.resolve(__dirname,'..');
const shotDir = process.env.CHAT_SCREENSHOT_DIR;
async function fixture(t, engine, {width,height,dark,mobile,onSignIn,lang='ar'}) {
  const browser = await engine.launch(engine===chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',
    reducedMotion:dark?'reduce':'no-preference',locale:lang,colorScheme:dark?'dark':'light'});
  page.setDefaultTimeout(10000);
  const errors = [], joins = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', async route=>{
    const request = route.request(), url = new URL(request.url());
    if(url.protocol==='blob:'&&url.origin===origin)return route.continue();
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})});
    if(url.pathname==='/platform/')return route.fulfill({contentType:'text/html',body:'<main>Owner activation fixture</main>'});
    if(url.pathname==='/fixture') {
      const {action,...payload}=request.postDataJSON();
      if(action==='auth.signIn'&&onSignIn)return onSignIn(route,payload);
      if(action==='auth.companyJoin'){
        joins.push(payload);
        return route.fulfill({json:{ok:true,state:'pending',id:payload.requestId}});
      }
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
    }
    if(request.method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await page.addInitScript(({dark,lang})=>{
    localStorage.setItem('wf_theme',dark?'dark':'light');
    localStorage.setItem('wf_lang',lang);
    window.cameraRequests=0;
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
      async getUserMedia(){window.cameraRequests++; throw new DOMException('Denied','NotAllowedError');}
    }});
  },{dark,lang});
  await page.goto(origin+'/chat/',{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  const activate=target=>mobile?target.tap():target.click();
  const options=page.locator('#wowEntryOptions');
  const screenshot=async name=>{
    if(!shotDir)return;
    await fs.mkdir(shotDir,{recursive:true});
    await page.screenshot({path:path.join(shotDir,'wow-entry-'+engine.name()+'-'+width+'-'+name+'.png')});
  };
  return {page,activate,options,screenshot,errors,joins};
}
// Exercise the shipped decoder using a local QR bitmap without asking for a real camera.
async function qrBitmap(page,text) {
  const png = await page.evaluate(async value=>{
    const lib=await WFOwnerInvite.loadQrTools();
    const svg=new lib.BrowserQRCodeSvgWriter().write(value,660,660,new Map([[0,'M']]));
    const img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=660;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,660,660);ctx.drawImage(img,0,0);
    return canvas.toDataURL().split(',')[1];
  },text);
  return {name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
}

async function fits(panel){
  const box=await panel.evaluate(async el=>{
    await Promise.allSettled(el.getAnimations().map(a=>a.finished));
    const r=el.getBoundingClientRect();
    return {left:r.left,top:r.top,right:innerWidth-r.right,bottom:innerHeight-r.bottom,overflow:el.scrollWidth-el.clientWidth};
  });
  assert.ok(box.left>=-1 && box.right>=-1 && box.top>=-1 && box.bottom>=-1 && box.overflow<=1,JSON.stringify(box));
}
const layouts=[
  {engine:chromium,width:320,height:568,mobile:true,dark:false},
  {engine:webkit,width:568,height:320,mobile:true,dark:true},
  {engine:webkit,width:768,height:1024,mobile:true,dark:false},
  {engine:chromium,width:1366,height:768,mobile:false,dark:true,lang:'en'}
];
for(const layout of layouts)test(`WOW CHAT • ${layout.engine.name()} ${layout.width}×${layout.height} • login, join, device and owner entry`,async t=>{
  const {page,activate,options,screenshot,errors,joins}=await fixture(t,layout.engine,layout);
  const user=page.locator('#wfAccountLoginUsername');
  const panel=page.locator('#wfEntrySheet-companyQr');
  const open=async()=>{
    await activate(options);
    await panel.waitFor();
    await fits(panel);
  };
  const paste=async url=>{
    await panel.locator('input[type=url]:not([readonly])').fill(url);
    if(layout.mobile)await activate(panel.locator(':scope >label+button'));
    else await panel.locator('input[type=url]:not([readonly])').press('Enter');
  };
  const close=async()=>{
    await activate(panel.locator('.wf-entry-sheet-close'));
    await panel.waitFor({state:'hidden'});
    await user.waitFor();
  };

  await user.fill('fixture_employee');
  await user.press('Enter');
  assert.equal(await page.locator('#wfAccountLoginPassword').evaluate(el=>el===document.activeElement),true);
  await page.locator('#wfAccountLoginPassword').blur();
  await open();
  await screenshot('options');
  await activate(page.locator('.wf-login-session-info>summary'));
  const guide=page.locator('#wfEntrySheet-entrySession');
  await guide.waitFor();
  await fits(guide);await screenshot('guide');
  assert.equal(await panel.isVisible(),false);
  await activate(guide.locator('.wf-entry-sheet-close'));
  await panel.waitFor();
  assert.equal(await page.evaluate(()=>cameraRequests),0);
  await activate(panel.locator('.wf-entry-camera'));
  await panel.locator(':scope >[role=status]').waitFor();
  assert.equal(await page.evaluate(()=>cameraRequests),1);
  const noCamera=await panel.locator(':scope >[role=status]').innerText();
  await paste('https://invalid.test/?wf-cloud=employee');
  await panel.locator(':scope >[role=status]').waitFor();
  assert.notEqual(await panel.locator(':scope >[role=status]').innerText(),noCamera);
  assert.equal(await panel.locator('.wf-qr-continue').isVisible(),false);
  assert.equal(page.url(),origin+'/chat/');
  const proof=Buffer.from(JSON.stringify({tokenHash:'a'.repeat(64),workspaceId,userId:'f8a1a6ab-d3b8-4f6c-87fb-f641cd843cba'})).toString('base64url');
  const pairing=origin+'/?wf-cloud=employee&workspace='+workspaceId+'#wf-device-pair='+proof;
  await paste(pairing);
  await panel.locator('.wf-qr-continue').waitFor();
  assert.equal(page.url(),origin+'/chat/');
  assert.equal(await panel.locator('input[type=url]:not([readonly])').inputValue(),'');
  await screenshot('device');
  await close();
  await open();
  assert.equal(await panel.locator('.wf-qr-continue').isVisible(),false);
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  await user.waitFor();
  assert.equal(await user.inputValue(),'fixture_employee');

  await open();
  const modes=panel.locator('.wf-entry-modes button');
  const companyLink=origin+'/?wf-cloud=employee&workspace='+workspaceId+'&join=1';
  await paste(companyLink);
  await page.waitForURL(origin+'/chat/'+new URL(companyLink).search);
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  const form=panel.locator('.wf-join-form');
  await form.waitFor();await fits(panel);await screenshot('join');
  const name=form.locator('[autocomplete=name]');
  await name.fill('Fixture Applicant');
  const username=form.locator('[autocomplete=username]');
  const password=form.locator('[autocomplete=new-password]');
  await name.press('Enter');
  assert.equal(await username.evaluate(el=>el===document.activeElement),true);
  await username.fill('bad name!');
  await username.press('Enter');
  assert.equal(await password.evaluate(el=>el===document.activeElement),true);
  await password.fill('tiny');
  assert.equal(await password.evaluate(el=>el.validity.valid),false);
  await activate(form.locator('.wf-login-visibility'));
  assert.equal(await password.getAttribute('type'),'text');
  await activate(modes.first());
  await activate(modes.last());
  assert.equal(await name.inputValue(),'Fixture Applicant');
  assert.equal(await password.inputValue(),'');
  assert.equal(await password.getAttribute('type'),'password');
  assert.equal(await username.inputValue(),'bad name!');
  await password.fill('Fixture-only-password-517');
  const send=form.locator('button[type=submit]');
  await activate(send);
  assert.equal(await username.getAttribute('aria-invalid'),'true');
  assert.equal(joins.length,0);
  await username.fill('fixture_applicant');
  assert.notEqual(await username.getAttribute('aria-invalid'),'true');
  if(layout.width===320){
    await page.context().setOffline(true);
    await page.waitForFunction(()=>!navigator.onLine);
    await activate(send);
    await form.locator('[role=status]').waitFor();
    assert.equal(joins.length,0);
    await page.context().setOffline(false);
    await page.waitForFunction(()=>navigator.onLine);
  }
  await activate(send);
  const review=panel.locator('.wf-join-qr input[readonly]');
  await review.waitFor();
  assert.equal(joins.length,1);
  assert.equal(joins[0].workspaceId,workspaceId);
  assert.equal(joins[0].username,'fixture_applicant');
  const invite=new URL(await review.inputValue());
  assert.equal(invite.origin+invite.pathname,origin+'/');
  assert.equal(invite.searchParams.get('reviewJoin'),joins[0].requestId);
  assert.equal(invite.href.includes(joins[0].claimToken),false);
  assert.equal(invite.href.includes(joins[0].password),false);
  await panel.locator('.wf-join-qr svg').waitFor();
  await fits(panel);await screenshot('pending');
  await close();
  await open();
  await activate(modes.first());
  await screenshot('owner');
  const ownerURL=origin+'/platform/?setup='+workspaceId+'#invite='+'e'.repeat(64);
  const current=page.url();
  await paste(ownerURL.replace('/platform/','/chat/platform/'));
  assert.equal(page.url(),current);
  await panel.locator(':scope >[role=status]').waitFor();
  if(layout.mobile && layout.dark){
    await panel.locator('.wow-qr-image input[type=file]').setInputFiles(await qrBitmap(page,ownerURL));
  }else await paste(ownerURL);
  await page.waitForURL(ownerURL);
  await page.getByText('Owner activation fixture').waitFor();
  assert.deepEqual(errors,[]);
});

test('WOW CHAT • invalid login correction and native owner handoff use one request per action',async t=>{
  const attempts=[];
  let finishSignIn;
  const response=new Promise(resolve=>{finishSignIn=resolve;});
  const {page,activate,options,errors}=await fixture(t,chromium,{mobile:true,dark:false,width:390,height:844,
    async onSignIn(route,payload){
      attempts.push(payload.username);
      await response;
      return route.fulfill({status:401,json:{ok:false,code:'INVALID_CREDENTIALS'}});
    }});
  const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
  const submit=page.locator('#wfAccountLoginForm [type=submit]');
  await user.fill('   ');
  await password.fill('Fixture-only-password-517');
  await activate(submit);
  assert.equal(await user.getAttribute('aria-invalid'),'true');
  assert.equal(await user.evaluate(el=>document.activeElement===el),false);
  assert.equal(attempts.length,0);
  await user.fill('fixture_corrected');
  const request=page.waitForRequest(req=>req.url()===origin+'/fixture'&&req.postDataJSON().action==='auth.signIn');
  await activate(submit);
  await request;
  try{
    assert.equal(await submit.isDisabled(),true);
    assert.equal(await options.isDisabled(),true);
    assert.equal(await user.isEditable(),false);
    assert.equal(await password.inputValue(),'');
    await page.locator('#wfAccountLoginForm').evaluate(form=>form.requestSubmit());
  }finally{finishSignIn();}
  await page.locator('#wfAccountLoginForm:not([aria-busy=true]) button[type=submit]:enabled').waitFor();
  assert.deepEqual(attempts,['fixture_corrected']);
  assert.equal(await user.isEditable(),true);
  assert.notEqual(await user.getAttribute('aria-invalid'),'true');
  assert.equal(await user.inputValue(),'');
  assert.equal(await password.inputValue(),'');
  assert.equal(await user.evaluate(el=>document.activeElement===el),false);

  // Only a fixture port is available. Nothing is passed to an external app.
  await page.evaluate(()=>{
    window.ownerHandoffs=[];
    window.WowChatOwnerEntry={postMessage(url){ownerHandoffs.push(url);this.onmessage({data:'failed'});}};
  });
  await activate(options);
  const panel=page.locator('#wfEntrySheet-companyQr');
  const link=panel.locator('input[type=url]:not([readonly])');
  const ownerURL=origin+'/platform/?setup='+workspaceId+'#invite='+'d'.repeat(64);
  for(const raw of [ownerURL.replace('/platform/','/chat/platform/'),ownerURL]){
    await link.fill(raw);
    await activate(panel.locator(':scope >label+button'));
    await panel.locator(':scope >[role=status]').waitFor();
    assert.equal(await link.inputValue(),'');
    assert.equal(await panel.locator('.wf-qr-continue').isVisible(),false);
  }
  assert.deepEqual(await page.evaluate(()=>ownerHandoffs),[ownerURL]);
  assert.equal(page.url(),origin+'/chat/');
  assert.equal((await panel.innerText()).includes('d'.repeat(64)),false);
  assert.deepEqual(errors,[]);
});


for(const engine of [chromium,webkit])test('WOW identity • '+engine.name()+' • language, direction and full-screen pattern',async t=>{
  const {page,activate,errors}=await fixture(t,engine,{width:360,height:740,dark:false,mobile:true});
  const name=page.locator('.wf-login-brand-name');
  for(const [lang,label] of Object.entries({en:'WOW CHAT',tr:'WOW SOHBET',fr:'WOW TCHAT',ru:'ВАУ ЧАТ',ar:'واو شات'})){
    await activate(page.locator('#wfAccountLanguage'));
    await activate(page.locator('.wf-login-language-option[data-lang="'+lang+'"]'));
    await page.waitForFunction(l=>document.title===l,label);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await name.textContent(),label);
    assert.equal(await name.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    assert.equal(await page.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),label);
    assert.equal(await page.evaluate(()=>WFAppIdentity.current().name),label);
    assert.equal(await page.evaluate(()=>wfInstallIdentity.status().name),label);
    assert.equal(await page.evaluate(()=>document.querySelector('#wfAccountLock').scrollHeight<=innerHeight+1),true);
    assert.equal(await name.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
  }
  const wall=await page.locator('#wfAccountLock').evaluate(n=>{
    const css=getComputedStyle(n,'::before');
    return [css.maskImage||css.webkitMaskImage,css.pointerEvents,css.inset];
  });
  assert.match(wall[0],/wow-faces/);assert.deepEqual(wall.slice(1),['none','0px']);
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test('WOW CHAT • sad login face follows invalid input and rejected credentials • '+engine.name(),async t=>{
  let attempts=0;
  const dark=engine===webkit;
  const {page,activate,screenshot,errors}=await fixture(t,engine,{mobile:true,width:390,height:844,dark,
    onSignIn(route){attempts++;return route.fulfill({status:401,json:{ok:false,code:'INVALID_CREDENTIALS'}});}
  });
  const mascot=page.locator('#wfAccountLock .wf-login-face[data-chat] .wow-mascot');
  const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
  const submit=page.locator('#wfAccountLoginForm [type=submit]');
  const check=async sad=>{
    await page.waitForFunction(sad=>{
      const m=document.querySelector('#wfAccountLock .wf-login-face[data-chat] .wow-mascot');
      return (m.parentElement.dataset.pose==='error')===sad &&
        getComputedStyle(m,'::after').opacity===(sad?'1':'0');
    },sad,{timeout:3500});
    assert.equal(await mascot.getAttribute('aria-hidden'),'true');
    const status=page.locator('#wfAccountLoginStatus');
    assert.equal(await status.getAttribute('aria-live'),'polite');
    if(sad){
      assert((await status.textContent()).trim().length>0);
      assert.equal(await mascot.locator('.wow-lid').isVisible(),false);
      const state=await mascot.evaluate(async m=>{
        const css=getComputedStyle(m,'::after');
        const overlay=new Image();overlay.src=css.backgroundImage.split('"')[1];await overlay.decode();
        return [overlay.naturalWidth,getComputedStyle(m).animationName,css.transitionDuration];
      });
      assert.equal(state[0],192);
      if(dark){assert.equal(state[1],'none');assert(parseFloat(state[2])<.001);}
    }
  };
  await check(false);
  await activate(submit);await check(true);assert.equal(attempts,0);
  await user.fill('demo');await check(false);
  await password.fill('login-fixture-only');await activate(submit);await check(true);
  assert.equal(attempts,1);
  await mascot.evaluate(m=>Promise.all(m.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.equal(await user.evaluate(el=>document.activeElement===el),false);
  await screenshot('sad');
  await user.tap();
  const original=await mascot.elementHandle();
  for(const [width,height] of [[844,390],[360,420],[320,310],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({width,height})=>{
      const gate=document.querySelector('#wfAccountLock');
      const mark=gate.querySelector('.wf-login-face[data-chat] .wow-mascot');
      const box=mark.getBoundingClientRect();
      return gate.style.getPropertyValue('--entry-vh')===height+'px'&&box.width>=32&&
        box.top>=0&&box.bottom<=height&&box.left>=0&&box.right<=width;
    },{width,height},{timeout:3500});
    assert(await mascot.evaluate((el,prev)=>el===prev,original));
    assert.equal(await mascot.count(),1);
    assert(await user.evaluate(el=>document.activeElement===el));
    await check(true);
    const fits=await page.locator('#wfAccountLoginStatus').evaluate(el=>{
      const bounds=el.getBoundingClientRect();
      return bounds.bottom<=innerHeight+1&&bounds.top>=0&&el.scrollWidth<=el.clientWidth+1;
    });
    assert(fits,'error must be visible at '+width+'×'+height);
    await screenshot('retry-'+width);
    if(width===844){
      await user.blur();
      await page.locator('#wfAccountLock[data-entry-keyboard=false] .wf-login-hero .wow-mascot').waitFor();
      await check(true);
      await user.focus();
    }
  }
  await original.dispose();
  assert.equal(await user.inputValue(),'');
  assert.equal(await password.inputValue(),'');
  assert.equal(await password.getAttribute('type'),'password');
  assert(await user.evaluate(el=>document.activeElement===el));
  await user.fill('demo2');await check(false);
  await password.fill('correcting');
  const eye=page.locator('#wfAccountLoginForm .wf-login-visibility');
  const remember=page.locator('#wfAccountLoginForm input[type=checkbox]');
  await activate(remember);await activate(eye);
  assert.equal(await password.getAttribute('type'),'text');
  await activate(submit);await check(true);
  assert.equal(await user.inputValue(),'');
  assert.equal(await password.inputValue(),'');
  assert.equal(await password.getAttribute('type'),'password');
  assert.equal(await eye.getAttribute('aria-pressed'),'false');
  assert.equal(await remember.isChecked(),false);
  await user.fill('changed');await check(false);
  assert.equal(attempts,2);
  assert.deepEqual(errors,[]);
});

test('WOW CHAT • connection failure keeps the username and clears the password',async t=>{
  const {page,activate,errors}=await fixture(t,chromium,{mobile:true,width:360,height:740,dark:false,
    onSignIn:route=>route.abort('internetdisconnected')
  });
  const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
  await user.fill('fixture_user');await password.fill('fixture-password-only');
  await activate(page.locator('#wfAccountLoginForm [type=submit]'));
  await page.locator('#wfAccountLock .wf-login-face[data-pose=error]').waitFor();
  assert.equal(await user.inputValue(),'fixture_user');
  assert.equal(await password.inputValue(),'');
  assert.equal(await password.evaluate(el=>document.activeElement===el),false);
  assert.deepEqual(errors,[]);
});
