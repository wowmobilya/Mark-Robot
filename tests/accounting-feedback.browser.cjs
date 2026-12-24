'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), path=require('node:path');
const {chromium,webkit}=require('playwright');
const file=name=>path.resolve(__dirname,'..',name);

for(const engine of [chromium,webkit]) test('Accounting feedback is local, scoped, interruptible and respects motion preferences in '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ar',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4500);
  await page.route('**/*',route=>{
    const u=route.request().url();
    if(u==='https://feedback.test/')return route.fulfill({contentType:'text/html',body:
      '<!doctype html><html dir="rtl" lang="ar" data-mark-app="accounting"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<style>body{--text:#191e37;--card:#fff;--ui-soft:#eef0f8;--ui-accent:#181c3d;background:white}#wfNotificationsButton{width:48px;height:48px;color:#181c3d}</style>'+
      '<body><nav><button id="headerSettingsBtn" hidden></button></nav><main id="mainContent"><section id="page-dashboard" class="page active">'+
      '<section id="wfTeamLedger"><form class="tl-form"><input name="amount" inputmode="decimal" aria-label="المبلغ"></form></section></section></main></body></html>'});
    if(u==='https://feedback.test/management/icon-192.png')return route.fulfill({path:file('management/icon-192.png')});
    return route.abort();
  });
  await page.goto('https://feedback.test/');
  for(const name of ['notifications-workspace.css','modules/account-recovery/dialog.css','modules/business-apps/apps.css']){
    await page.addStyleTag({path:file(name)});
  }
  await page.evaluate(()=>{
    window.WFBusinessApp='accounting';
    window.actions=[];window.motion=[];
    document.addEventListener('animationstart',e=>motion.push(e.animationName));
    window.showPage=p=>{
      actions.push(p);
      document.querySelector('.page.active').classList.remove('active');
      document.getElementById('page-'+p).classList.add('active');
    };
    window.WFPush={getSnapshot:()=>({entries:[]}),subscribe(fn){
      window.updateCount=n=>fn({entries:Array.from({length:n},(_,i)=>({language:'ar',eventId:'e'+i,title:'تجربة',body:'',timestamp:1700000000000,read:false}))});
    }};
  });
  for(const name of ['notifications-workspace.js','modules/platform/push/wow-push-settings.js','modules/account-recovery/dialog.js']){
    await page.addScriptTag({path:file(name)});
  }
  const shot=async (selector,filename)=>{
    if(engine===chromium&&process.env.WF_ACTIVITY_DIR){
      await page.locator(selector).screenshot({path:path.join(process.env.WF_ACTIVITY_DIR,filename+'.png')});
    }
  };
  const countMotion=name=>page.evaluate(name=>motion.filter(m=>m===name).length,name);
  const waitAnimation=name=>page.waitForFunction(name=>motion.includes(name),name);
  const ring='wf-accounting-ring', tip='wf-accounting-tip', rejected='wf-accounting-code',invalid='wf-accounting-invalid';
  const bell=page.locator('#wfNotificationsButton');
  const idle=()=>page.waitForFunction(()=>!document.querySelector('#wfNotificationsButton[data-wf-ring]'));
  // A new headless Chromium page can have a visible DOM while its animation
  // timeline is still at zero. Deliver the test event after two distinct frames
  // so the 550 ms feedback window starts on an actively rendering surface.
  await bell.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.timeline.currentTime>0);
  const firstFrame=await page.evaluate(()=>document.timeline.currentTime);
  await page.waitForFunction(previous=>document.timeline.currentTime>previous,firstFrame);
  await page.evaluate(()=>updateCount(1));
  await waitAnimation(tip);
  assert.equal(await countMotion(ring),1);
  if(engine===chromium&&process.env.WF_ACTIVITY_DIR){
    await bell.evaluate(n=>n.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=95}));
    await shot('#wfNotificationsButton','notification-bell');
  }
  await idle();
  await page.evaluate(()=>updateCount(1));
  assert.equal(await bell.getAttribute('data-wf-ring'),null);
  await page.evaluate(()=>updateCount(2));
  await idle();
  assert.equal(await countMotion(ring),2);
  await page.evaluate(()=>updateCount(0));
  assert.equal(await bell.getAttribute('data-wf-ring'),null);
  await bell.tap();
  assert.deepEqual(await page.evaluate(()=>actions),['notifications']);
  await idle();
  assert.equal(await countMotion(ring),3);
  await page.evaluate(()=>{showPage('dashboard');document.documentElement.dataset.wfCalm='';updateCount(3)});
  assert.equal(await bell.getAttribute('data-wf-ring'),null);
  await page.evaluate(()=>delete document.documentElement.dataset.wfCalm);
  const amount=page.locator('input[name=amount]');
  await amount.evaluate(n=>n.setAttribute('aria-invalid','true'));
  await waitAnimation(invalid);
  await page.waitForTimeout(250);
  await amount.evaluate(n=>{n.value='0.';n.setAttribute('aria-invalid','true')});
  await page.waitForTimeout(70);
  assert.equal(await countMotion(invalid),1);

  await page.evaluate(()=>{
    window.attempts=0;
    window.result='NETWORK';
    WFRecovery.forgot({lang:'ar',username:'nour',client:{
      recoveryStart:async()=>({accepted:true,requestId:'fixture'}),
      recoveryCode:async()=>{attempts++;if(result)throw Object.assign(Error(),{code:result});return {ticket:'test'};}
    }});
  });
  const otp=page.locator('input[name=otp]'),submit=page.locator('#wowRecovery .wfr-primary');
  await page.locator('#wowRecovery input[name=email]').fill('nour@example.test');await submit.tap();
  await otp.fill('٣٨١٤٢٥');await submit.tap();
  assert.equal(await otp.getAttribute('aria-invalid'),null);
  assert.equal(await countMotion(rejected),0);
  await page.evaluate(()=>window.result='INVALID_CODE');
  await submit.tap();
  await waitAnimation(rejected);
  assert.equal(await otp.inputValue(),'381425');
  assert.equal(await otp.getAttribute('aria-invalid'),'true');
  assert.equal(await otp.getAttribute('aria-describedby'),'wowRecoveryCodeError');
  assert.equal(await otp.evaluate(n=>n===document.activeElement),true);
  assert.equal(await otp.evaluate(n=>getComputedStyle(n).animationName),'none');
  assert.equal(await countMotion(rejected),6);
  await otp.fill('100111');
  assert.equal(await otp.getAttribute('aria-invalid'),null);
  assert.equal(await page.locator('.wfr-pin > span').first().evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.emulateMedia({reducedMotion:'reduce'});
  await submit.tap();
  assert.equal(await otp.getAttribute('aria-invalid'),'true');
  await shot('.wfr-pin','code-rejected');
  assert.equal(await countMotion(rejected),6);
  await page.evaluate(()=>updateCount(4));
  assert.equal(await bell.getAttribute('data-wf-ring'),null);
  await otp.fill('');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{document.documentElement.dataset.markApp='showroom';window.WFBusinessApp='showroom'});
  await otp.fill('100112');await submit.tap();
  assert.equal(await otp.getAttribute('aria-invalid'),null);
  await page.evaluate(()=>window.result=null);
  await submit.tap();
  await page.locator('#wowRecovery[data-step=new]').waitFor();
  assert.equal(await page.evaluate(()=>attempts),5);
  assert.deepEqual(errors,[]);
});
