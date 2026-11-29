'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..'),origin='https://mark-recording.test';
const scripts=['mark-voice-profile.js','voice-loudness.js','mark-voice.js','offline-voice.js','robot-face.js','speech-controls.js'];
async function fixture(t){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined}:{});t.after(()=>browser.close());
  const page=await browser.newPage(),requests=[];let corrupt=false;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());assert.equal(url.origin,origin);
    if(url.protocol==='blob:')return route.continue();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<html lang="ar" data-wf-account-state="ready"><body><header class="navbar"></header><main id="mainContent"><section class="page active"><div class="wf-greeting-faces"></div></section></main>'+scripts.map(file=>'<script src="/'+file+'"></script>').join('')+'</body></html>'});
    if(url.pathname==='/assets/robot-identity/ar.mp3'){
      requests.push(url.href);if(corrupt)return route.fulfill({body:'fixture corrupted audio',contentType:'audio/mpeg'});
      return route.fulfill({path:path.join(base,url.pathname),contentType:'audio/mpeg'});
    }
    if(scripts.includes(url.pathname.slice(1)))return route.fulfill({path:path.join(base,url.pathname)});
    return route.abort();
  });
  await page.addInitScript(()=>{
    window.identity={id:'test',role:'owner',status:'active',sessionVersion:1};
    window.settings={speechRate:1.15,speechVolume:0.5,speechEnabled:true};
    window.WFAccountAccess={isRemote:()=>false,can:()=>true,service:{getSnapshot:()=>({configured:true,currentAccount:identity})}};
    window.WFRobotSettings={getPreferences:()=>settings,useApproximation:()=>false};
    const Native=window.Audio;window.audioEntries=[];
    window.Audio=class extends Native {constructor(...args){super(...args);audioEntries.push(this);}};
  });
  await page.goto(origin);
  await page.evaluate(()=>{
    const face=document.getElementById('wfGreetingRobot');face.setAttribute('aria-hidden','false');face.inert=false;
    window.normalized=0;const helper=WFVoiceLoudness;
    window.WFVoiceLoudness={...helper,async prepareMarkBuffer(buffer,options){
      const result=await helper.prepareMarkBuffer(buffer,options);normalized++;
      if(window.holdNormalization)await new Promise(resolve=>{window.finishNormalization=resolve;});
      return result;
    }};
  });
  return {page,requests,damage(){corrupt=true;}};
}
test('the original greeting starts on a trusted gesture, applies shared loudness once, and keeps native pitch and user volume',async t=>{
  const {page,requests}=await fixture(t);
  const button=page.locator('.wf-robot-speak');assert.equal(requests.length,0);
  await button.click();
  await page.waitForFunction(()=>WFProgramSpeech.getState().state==='speaking'&&audioEntries[0].currentTime>.05,null,{timeout:15000,polling:80});
  const observed=await page.evaluate(()=>{const a=audioEntries[0];return [normalized,a.volume,a.playbackRate,a.preservesPitch,a.duration,a.src.startsWith('blob:')];});
  assert.equal(requests.length,1);assert.deepEqual(observed.slice(0,4),[1,.5,1.15,true]);
  assert.ok(observed[4]>15&&observed[4]<16);assert.equal(observed[5],true);
  await page.locator('#wfSpeechControlsToggle').click();
  const pausedAt=await page.evaluate(()=>audioEntries[0].currentTime);
  assert.ok(pausedAt>0);assert.equal(await page.evaluate(()=>audioEntries[0].paused),true);
  await page.evaluate(()=>WFProgramSpeech.setRate(.9));
  await page.locator('#wfSpeechControlsToggle').click();
  await page.waitForFunction(time=>audioEntries[0].currentTime>time+.03,pausedAt,{polling:80});
  assert.deepEqual(await page.evaluate(()=>[normalized,audioEntries[0].playbackRate,audioEntries[0].preservesPitch]),[1,.9,true]);
  await page.evaluate(()=>{settings.speechVolume=0;dispatchEvent(new Event('wf-robot-preferences'));});
  assert.equal(await page.evaluate(()=>audioEntries[0].paused&&!audioEntries[0].getAttribute('src')),true);
  assert.equal(await button.isDisabled(),true);
});
test('identity verification, mute and an account change during normalization prevent late playback',async t=>{
  const {page,requests,damage}=await fixture(t);const button=page.locator('.wf-robot-speak');
  await page.evaluate(()=>{settings.speechEnabled=false;dispatchEvent(new Event('wf-robot-preferences'));});
  assert.equal(await button.isDisabled(),true);assert.equal(requests.length,0);
  await page.evaluate(()=>{settings.speechEnabled=true;window.holdNormalization=true;dispatchEvent(new Event('wf-robot-preferences'));});
  await button.click();await page.waitForFunction(()=>!!window.finishNormalization,null,{polling:80});
  await page.evaluate(()=>{
    identity={...identity,id:'switched-user'};dispatchEvent(new Event('wf-account-access-change'));finishNormalization();
  });
  assert.equal(await page.evaluate(()=>audioEntries[0].paused&&!audioEntries[0].getAttribute('src')&&!WFProgramSpeech.getState().active),true);
  damage();await button.click();
  await page.waitForFunction(()=>WFProgramSpeech.getState().state==='failed',null,{polling:80});
  assert.equal(await page.evaluate(()=>normalized),1);
  assert.equal(await page.evaluate(()=>audioEntries[1].paused&&!audioEntries[1].getAttribute('src')),true);
});
