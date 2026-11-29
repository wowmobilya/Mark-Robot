'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('the complete founder shell applies each founder’s saved mute and volume to Mark’s guides and server briefings',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  const origin='https://mark-founder.test',root=path.resolve(__dirname,'..');
  const founders=['4e65fc75-092b-4327-a68c-9023e72f13a2','62a0541b-d1c5-41c0-89f3-89c15b9359a8'];
  let founder=founders[0];
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'application/javascript',body:"window.WOW_CLOUD_CONFIG={workspaceId:'fixture',endpoint:'/service',publishableKey:'fixture'}"});
    if(url.pathname==='/service'){
      const {action}=route.request().postDataJSON();
      const readings={
        'auth.signIn':{session:{access_token:'fixture',expires_at:Math.floor(Date.now()/1000)+900},identity:{currentAccount:{id:founder,status:'active',sessionVersion:1}}},
        'platform.company.list':{total:0,companies:[]},'platform.plans.list':{plans:[]},
        'platform.support.list':{cases:[],unreadCases:0},'platform.company.subscriptionSummaries':{subscriptions:[]}
      };
      if(Object.hasOwn(readings,action))return route.fulfill({json:{ok:true,...readings[action]}});
      return route.fulfill({status:503,json:{ok:false}});
    }
    const file=path.resolve(root,'.'+(url.pathname==='/platform/'?'/platform/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort();
    return route.fulfill({path:file});
  });
  async function login(){
    if(page.url()===origin+'/platform/#settings')await page.reload();
    else await page.goto(origin+'/platform/#settings');
    await page.locator('#lang').selectOption('ar',{force:true});
    const form=page.locator('form.platform-login');
    await form.locator('input[autocomplete=username]').fill('fixture');
    await form.locator('input[type=password]').fill('synthetic fixture');
    await form.locator('button[type=submit]').click();
    await page.locator('.platform-audio-widget').waitFor();
  }
  const volume=page.locator('.platform-mark-volume'),voice=page.locator('.platform-mark-voice');
  const prefs=()=>page.evaluate(()=>WFVoiceLoudness.markPreferences());
  await login();
  assert.equal(await page.evaluate(()=>typeof window.WFRobotSettings),'undefined');
  assert.equal(await voice.count(),1,'the production founder widget renders its speech preference');
  await volume.fill('45');
  assert.deepEqual(await prefs(),{speechEnabled:true,speechVolume:.45,speechRate:1});
  await voice.click();assert.equal((await prefs()).speechEnabled,false);
  await login();assert.deepEqual(await prefs(),{speechEnabled:false,speechVolume:.45,speechRate:1});
  founder=founders[1];await login();
  assert.deepEqual(await prefs(),{speechEnabled:true,speechVolume:1,speechRate:1});
  founder=founders[0];await login();assert.equal(await volume.inputValue(),'45');
  await page.evaluate(()=>{
    const proto=(window.AudioContext||window.webkitAudioContext).prototype,create=proto.createGain;
    proto.createGain=function(){const gain=create.call(this);window.observedMarkGain=gain;return gain;};
  });
  const openGuide=async()=>{
    assert.equal(await page.locator('#wfMarkHelpPlatform').count(),0);
    await page.evaluate(()=>window.WFMarkHelp.open({}));
    const guide=page.locator('.wf-mark-help');
    await guide.locator('select').selectOption('onboarding');
    await guide.locator('.wf-mark-help-listen').click();return guide;
  };
  let guide=await openGuide();
  assert.equal(await guide.locator('.wf-mark-help-transcript').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.observedMarkGain===undefined),true);
  await guide.locator('.wf-mark-help-close').click();
  await voice.click();
  guide=await openGuide();
  await guide.locator('.wf-mark-help-transcript p').waitFor();
  assert.ok(Math.abs(await page.evaluate(()=>observedMarkGain.gain.value)-.45)<.00001);
  // A live settings update uses the same control handler even while the guide is modal.
  await voice.evaluate(control=>control.click());
  await page.waitForFunction(()=>observedMarkGain.context.state==='closed');
  await guide.locator('.wf-mark-help-close').click();
  await voice.click();
  await page.locator('.platform-section-link[href="#home"]').click();
  await page.locator('.platform-robot-briefing button').click();
  await page.waitForFunction(()=>window.observedMarkGain?.context.state==='running');
  assert.ok(Math.abs(await page.evaluate(()=>observedMarkGain.gain.value)-.45)<.00001);
  await volume.evaluate(control=>{control.value='25';control.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await page.evaluate(()=>observedMarkGain.gain.value),.25);
  await voice.evaluate(control=>control.click());
  await page.waitForFunction(()=>observedMarkGain.context.state==='closed');
});
