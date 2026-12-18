'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('modal keyboard, scoped actions, no arbitrary context, trusted original-clip playback and disposal',async t=>{
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:640}});
  await page.setContent('<html lang="ar"><body><main class="page active" id="page-test"><button id="launch">Open guide</button></main></body></html>');
  const dir=path.join(__dirname,'..');
  await page.addStyleTag({path:path.join(dir,'mark-help.css')});
  await page.addScriptTag({path:path.join(dir,'mark-voice-profile.js')});await page.addScriptTag({path:path.join(dir,'voice-loudness.js')});await page.addScriptTag({path:path.join(dir,'mark-help-copy.js')});
  await page.addScriptTag({path:path.join(dir,'mark-help.js')});
  await page.evaluate(()=>{
    window.trace=[];window.session='one';window.navCount=0;window.busy=false;
    window.AudioContext=class{
      constructor(){this.state='running';}
      async resume(){this.state='running';trace.push('resume');}
      async suspend(){this.state='suspended';trace.push('suspend');}
      async decodeAudioData(){return {numberOfChannels:1,length:32,sampleRate:8000,getChannelData:()=>new Float32Array(32)};}
      async close(){this.state='closed';trace.push('close');}
      createGain(){return {gain:{value:1},connect(){}};}
      createBufferSource(){return {playbackRate:{set value(_){throw Error('Original pitch must stay fixed');}},connect(){},disconnect(){},start(){trace.push('start');},stop(){trace.push('stop');}};}
    };
    window.WFProgramSpeech={getState:()=>({active:busy}),speak(){throw Error('wrong speaker');}};
    window.WFRobotSettings={getPreferences:()=>({speechVolume:.45,speechEnabled:true,speechRate:1.2})};
    window.WFMarkVoice={
      accountScope:()=>session,helpClip:async(l,topic,signal)=>{
        trace.push('clip '+topic);
        if(window.hold)await new Promise(resolve=>{window.release=resolve;});
        return {text:'شرح مسجّل للموضوع'};
      },audioBytes:async()=>new ArrayBuffer(32)
    };
    document.querySelector('#launch').onclick=()=>WFMarkHelp.open({topic:'workflowDesign',code:'CYCLE',private:'SECRET',
      actions:{designer:()=>{navCount++;},unknown:()=>{throw Error();}}});
  });
  const guide=page.getByRole('dialog'), launch=page.locator('#launch');
  await launch.click();await guide.waitFor();
  assert.equal(await guide.getAttribute('dir'),'rtl');
  assert.ok(await guide.locator('.wf-mark-help-recovery').isVisible());
  assert.ok(!(await guide.innerText()).includes('SECRET'));
  assert.deepEqual(await page.evaluate(()=>trace),[]);
  assert.ok((await guide.locator('.wf-mark-help-volume').innerText()).includes(await page.evaluate(()=>new Intl.NumberFormat('ar',{numberingSystem:'latn',style:'percent'}).format(.45))));
  assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));
  await page.keyboard.press('Escape');await guide.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'launch');
  await launch.click();await guide.locator('.wf-mark-help-link').click();
  assert.equal(await page.evaluate(()=>navCount),1);
  await launch.click();await page.evaluate(()=>document.querySelector('.wf-mark-help-listen').click());
  assert.deepEqual(await page.evaluate(()=>trace),[]);
  await guide.locator('.wf-mark-help-listen').click();await guide.getByRole('button',{name:'إيقاف مؤقت'}).click();
  assert.equal(await guide.locator('.wf-mark-help-transcript p').innerText(),'شرح مسجّل للموضوع');
  assert.ok(await guide.locator('.wf-mark-help-transcript p').isVisible());
  await guide.getByRole('button',{name:'تابع الاستماع'}).click();
  assert.deepEqual(await page.evaluate(()=>trace),['resume','clip workflowDesign','start','suspend','resume']);
  await page.evaluate(()=>{busy=true;dispatchEvent(new Event('wf-program-speech-state'));});
  assert.ok(await guide.locator('[role=status]').innerText());
  assert.ok((await page.evaluate(()=>trace)).includes('stop'));
  await page.evaluate(()=>{busy=false;hold=true;});
  await guide.locator('.wf-mark-help-listen').click();
  await page.evaluate(()=>{session='two';dispatchEvent(new Event('wf-cloud-session-change'));release();});
  await guide.waitFor({state:'detached'});
  assert.equal((await page.evaluate(()=>trace)).filter(x=>x==='start').length,1);
  for(const locale of ['en','tr','fr','ru']){
    await page.evaluate(l=>{document.documentElement.lang=l;},locale);
    await launch.click();assert.equal(await guide.getAttribute('dir'),'ltr');
    assert.equal(await guide.locator('.wf-mark-help-listen').isVisible(),false);
    await guide.getByRole('combobox').selectOption('translation');
    assert.equal(await guide.locator('.wf-mark-help-recovery').isVisible(),false);
    await page.keyboard.press('Escape');
  }
});

test('real Web Audio decodes only the catalog-approved bytes and shows their exact transcript',async t=>{
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route('https://mark-help.test/',r=>r.fulfill({contentType:'text/html',body:'<html lang="ar"><body><button id="start">Open</button></body></html>'}));
  await page.goto('https://mark-help.test/');
  const dir=path.join(__dirname,'..');
  await page.addScriptTag({path:path.join(dir,'mark-voice-profile.js')});await page.addScriptTag({path:path.join(dir,'voice-loudness.js')});await page.addScriptTag({path:path.join(dir,'mark-help-copy.js')});await page.addScriptTag({path:path.join(dir,'mark-help.js')});
  // Synthetic silent PCM, never a person’s recording. Verify its catalog digest in the fixture.
  const pcm=Buffer.alloc(44+8000);
  pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16);
  pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);
  pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(8000,40);
  const sha=require('node:crypto').createHash('sha256').update(pcm).digest('hex');
  await page.evaluate(({bytes,sha})=>{
    const clip=Object.freeze({text:'دليل تجريبي ثابت',sha});
    window.WFMarkVoice={accountScope:()=>null,helpClip:async(locale,topic)=>locale==='ar'&&topic==='materials'?clip:null,
      async audioBytes(selected){
        if(selected!==clip)throw Error('unapproved clip');
        const data=new Uint8Array(bytes);if(window.changed)data[40]^=1;
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
        if(digest!==selected.sha)throw Error('VOICE_INTEGRITY');
        return data.buffer;
      }};
    document.querySelector('#start').onclick=()=>WFMarkHelp.open({topic:'materials'});
  },{bytes:[...pcm],sha});
  await page.locator('#start').click();
  await page.locator('.wf-mark-help-listen').click();
  const text=page.locator('.wf-mark-help-transcript p');
  await text.waitFor({state:'visible',timeout:8000});assert.equal(await text.innerText(),'دليل تجريبي ثابت');
  await page.locator('.wf-mark-help-listen').waitFor({state:'visible',timeout:8000});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.changed=true;});
  await page.locator('#start').click();
  await page.locator('.wf-mark-help-listen').click();
  await page.waitForFunction(()=>document.querySelector('.wf-mark-help-status')?.textContent.includes('غير متاح'));
  assert.equal(await text.isVisible(),false);
});

test('released catalog and pinned Mark clip play through the real dialog',async t=>{
  const fs=require('node:fs/promises'), scripts=require('../docs/research/mark-help-arabic-scripts.json');
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const page=await browser.newPage(),loaded=[];page.setDefaultTimeout(6000);
  const assets=new Map([
    ['mark-voice.js','text/javascript'],['voice-loudness.js','text/javascript'],['mark-voice-profile.js','text/javascript'],['mark-help-copy.js','text/javascript'],['mark-help.js','text/javascript'],
    ['assets/mark-help/metadata.json','application/json'],['assets/mark-help/ar-materials.mp3','audio/mpeg'],
    ['assets/mark-face.svg','image/svg+xml']
  ]);
  await page.route('https://mark-help.test/**',async r=>{
    const pathname=new URL(r.request().url()).pathname.slice(1);
    if(!pathname)return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ar"><meta charset="utf-8"><body><button id="open">Open</button><script src="/mark-voice-profile.js"></script><script src="/voice-loudness.js"></script><script src="/mark-voice.js"></script><script src="/mark-help-copy.js"></script><script src="/mark-help.js"></script></body></html>'});
    if(!assets.has(pathname))return r.fulfill({status:404,body:''});
    loaded.push(pathname);return r.fulfill({contentType:assets.get(pathname),body:await fs.readFile(path.join(__dirname,'..',pathname))});
  });
  await page.goto('https://mark-help.test/');
  await page.evaluate(()=>{document.querySelector('#open').onclick=()=>WFMarkHelp.open({topic:'materials'});});
  await page.locator('#open').click();assert.ok(!loaded.includes('assets/mark-help/metadata.json'));
  await page.locator('.wf-mark-help-listen').click();
  const transcript=page.locator('.wf-mark-help-transcript p');
  await page.waitForFunction(()=>document.querySelector('.wf-mark-help-transcript')?.open || document.querySelector('.wf-mark-help-status')?.textContent.includes('غير متاح'),{},{timeout:10000});
  assert.equal(await transcript.innerText(),scripts.scripts.materials);
  assert.ok(await transcript.isVisible());assert.ok(loaded.includes('assets/mark-help/ar-materials.mp3'));
  await page.getByRole('button',{name:'أوقف الصوت'}).click();
  await page.locator('.wf-mark-help-listen').waitFor({state:'visible'});
});

test('CAD guide plays the pinned original clip from the real workspace and closes on company change',async t=>{
  const scripts=require('../docs/research/mark-help-arabic-scripts.json');
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());const page=await browser.newPage(),loaded=[];
  const files=['mark-voice-profile.js','voice-loudness.js','mark-voice.js','mark-help-copy.js','mark-help.js','cad-core.js','cad-copy.js','cad-workspace.js'];
  await page.route('https://cad-guide.invalid/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ar"><meta charset="utf-8"><body><main class="page active" id="page-cad"></main>'+files.map(f=>'<script src="/'+f+'"></script>').join('')+'</body></html>'});
    if(!files.includes(name)&&!['assets/mark-face.svg','assets/mark-help/metadata.json','assets/mark-help/ar-cad.mp3'].includes(name))return route.abort();
    loaded.push(name);return route.fulfill({path:path.join(__dirname,'..',name)});
  });
  await page.goto('https://cad-guide.invalid/');
  await page.evaluate(()=>{
    window.company='first';window.cad=WFCadWorkspace.mount(document.querySelector('main'),{language:'ar',getScope:()=>({companyId:company,userId:'owner',canEdit:true})});
  });
  await page.locator('[data-cad-action="askMark"]').click();
  assert.equal(await page.locator('.wf-mark-help-picker select').inputValue(),'cad');
  assert.equal(loaded.includes('assets/mark-help/ar-cad.mp3'),false);
  await page.locator('.wf-mark-help-listen').click();
  const transcript=page.locator('.wf-mark-help-transcript p');
  await page.waitForFunction(()=>document.querySelector('.wf-mark-help-transcript')?.open||document.querySelector('.wf-mark-help-status')?.textContent.includes('غير متاح'),null,{timeout:10000});
  assert.equal(await transcript.innerText(),scripts.scripts.cad);assert.equal(await transcript.isVisible(),true);
  assert.equal(loaded.includes('assets/mark-help/ar-cad.mp3'),true);
  await page.getByRole('button',{name:'إيقاف مؤقت'}).click();await page.getByRole('button',{name:'تابع الاستماع'}).waitFor();
  await page.evaluate(()=>{company='second';cad.refreshScope();});
  await page.locator('.wf-mark-help').waitFor({state:'detached'});
});

test('the global Mark guide offers its CAD shortcut only for a current authorized CAD scope',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());const page=await browser.newPage();
  await page.addInitScript(()=>{
    window.permitted=false;window.opens=0;
    window.WFAccountAccess={canRoute:key=>key==='cad'};
    window.WFCad={canOpen:()=>window.permitted,open:()=>window.opens++};
  });
  const files=['mark-help-copy.js','mark-help.js','mark-help-entry.js','assets/mark-face.svg'];
  await page.route('https://cad-shortcut.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="en"><body><nav id="wf-nav-main"></nav><main class="page active" id="page-dashboard"></main>'+files.slice(0,3).map(f=>'<script src="/'+f+'"></script>').join('')+'</body></html>'});
    return files.includes(name)?route.fulfill({path:path.join(__dirname,'..',name)}):route.abort();
  });
  await page.goto('https://cad-shortcut.invalid/');
  async function openCadGuide(){await page.locator('#wfMarkHelpNav').click();await page.locator('.wf-mark-help-picker select').selectOption('cad');}
  const link=page.locator('.wf-mark-help-link');
  await openCadGuide();assert.equal(await link.count(),0);await page.keyboard.press('Escape');
  await page.evaluate(()=>{permitted=true;});await openCadGuide();
  await page.evaluate(()=>{permitted=false;});await link.click();assert.equal(await page.evaluate(()=>opens),0);
  await page.evaluate(()=>{permitted=true;});await openCadGuide();await link.click();assert.equal(await page.evaluate(()=>opens),1);
});
