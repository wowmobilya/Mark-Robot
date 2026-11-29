'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('admin robot uses actual server and tenant readings and marks unreachable service without layout overflow',async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({viewport:{width:320,height:760},reducedMotion:'reduce'});
    const at=new Date().toISOString();
    let transport='ready';
    await page.route('https://robot.test/',route=>route.fulfill({contentType:'text/html',
      body:'<meta name="viewport" content="width=device-width, initial-scale=1"><main style="--brand-primary:#3f7c94;--card:#fff;--text:#102030;--text2:#43586a;--input:#fafcfd;--border:#d9e3ea;--ui-accent:#3f7c94"><section id="platform-page-home"><section class="platform-home-hero"></section></section></main>'}));
    await page.route('https://robot.test/service/health',route=>{
      if(transport==='unreachable')return route.abort('connectionrefused');
      const ready=transport==='ready';
      return route.fulfill({status:ready?200:503,json:{ok:ready,service:'mark-robot',checkedAt:at}});
    });
    const legacyRequests=[];await page.route('**/briefing-audio/**',route=>{legacyRequests.push(route.request().url());return route.abort();});
    await page.goto('https://robot.test/');
    await page.addStyleTag({path:path.resolve(__dirname,'../platform/server-robot.css')});
    await page.addStyleTag({path:path.resolve(__dirname,'../platform/home-command-center.css')});
    await page.evaluate(()=>{
      window.briefingCalls=[];
      window.SpeechSynthesisUtterance=class { constructor(text){this.text=text;} };
      window.briefingVoices=[{lang:'en-US',localService:false},{lang:'en-GB',localService:true}];
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>window.briefingVoices,
        speak:utterance=>{utterance.onstart();window.briefingCalls.push({text:utterance.text,lang:utterance.lang});},
        cancel:()=>window.briefingCalls.push('stopped')
      }});
    });
    await page.addScriptTag({path:path.resolve(__dirname,'../platform/robot-briefing.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../platform/server-robot.js')});
    const id='adb5b000-9c21-49b4-92ec-0eb273230ab4';
    await page.evaluate(({id,at})=>{
      window.robotRequests=[];
      window.WFPlatformServerRobot.mount({
        host:document.querySelector('.platform-home-hero'),state:{companies:[{id,name:'Fixture company',status:'active'}],total:1},
        language:'en',endpoint:'/service',
        async request(action,params){
          window.robotRequests.push({action,params});
          if(action==='operationsReport'&&window.reportDown)throw Error('offline');
          if(action==='operationsReport')return {
            checkedAt:at,healthy:false,database:{bytes:315e6,clientConnections:2,maxConnections:75},
            ...(window.legacyReport?{}:{storage:{objectCount:11,knownBytes:125e6,bytes:window.partialObjects?null:125e6,unknownSizes:window.partialObjects?1:0},
              host:{checkedAt:at,logicalCpus:2,memory:{total:2e9,available:1.1e9},disk:{mount:'/data',total:8.2e9,available:4.2e9}}}),
            scheduler:{lastRunAt:at,staleWorkspaces:1},push:{pending:7,overdue:3},activeIncidents:1,
            incidents:[{active:true,code:'PUSH_BACKLOG',lastSeenAt:at}],recentFailures:[{code:'XX000',at},{code:'raw error: internal detail',at}]
          };
          if(action==='limits.get')return {usedUsers:1,planId:'fixture',effectiveStorageBytes:500e6,effectiveDeviceLimit:2,usedBytes:500e6,usedDevices:1,usedVoiceMinutes:12.34,usedVideoMinutes:0};
          throw Error('UNEXPECTED_ACTION');
        }
      });
    },{id,at});
    const robot=page.locator('.platform-server-robot');
    await robot.getByText('Server responded. Some items need attention.').waitFor();
    assert.equal(await robot.getAttribute('data-state'),'attention');
    assert.equal(await robot.locator('.platform-server-robot-head time').getAttribute('datetime'),at);
    assert.equal(await robot.locator('.platform-robot-blink').first().evaluate(node=>getComputedStyle(node).animationName),'none');
    assert.equal(await robot.locator('.platform-server-robot-face').evaluate(node=>getComputedStyle(node).color),'rgb(63, 124, 148)');
    await robot.getByText('Resources and diagnostics',{exact:true}).click();
    const resources=robot.locator('.platform-project-resources');
    await resources.getByText('Project resources').waitFor();
    assert.equal(await resources.locator('dt svg').count(),7);
    assert.equal(await resources.locator('[data-resource=storage] dd').first().innerText(),'125 MB');
    assert.equal(await resources.locator('[data-resource=objects] dd').first().innerText(),'11');
    assert.equal(await resources.locator('[data-resource=memory] dd').first().innerText(),'2 GB');
    assert.match(await resources.locator('[data-resource=filesystem]').innerText(),/Host filesystem \(\/data\).*8.2 GB.*4.2 GB/s);
    assert.equal(await resources.locator('time').getAttribute('datetime'),at);
    await robot.getByText('Health request latency',{exact:true}).waitFor();
    const listen=robot.getByRole('button',{name:'Listen to Mark’s briefing'});
    await listen.click();
    await robot.locator('.platform-robot-briefing [role=status]').getByText(/original Mark recording.*unavailable/).waitFor();
    assert.equal(await page.evaluate(()=>window.briefingCalls.length),0);assert.deepEqual(legacyRequests,[]);
    await robot.locator('dt').filter({hasText:'Pending notifications'}).first().waitFor();

    const jump=robot.locator('.platform-server-robot-jump').last();
    await jump.focus();await page.keyboard.press('Enter');
    assert.equal(await robot.locator('.platform-server-robot-panel h5').last().evaluate(el=>el===document.activeElement),true);
    await robot.getByText('315 MB').waitFor();
    await robot.getByText('2 / 75',{exact:false}).waitFor();
    assert.equal(await robot.locator('.platform-reading-ring').innerText(),'3%');
    await robot.getByText('Overdue notifications',{exact:true}).waitFor();
    await robot.getByText('Recent failures', {exact:true}).click();
    await robot.getByText('PUSH_BACKLOG').waitFor();
    await robot.getByText('Diagnostic summary',{exact:true}).first().click();
    const diagnostic=robot.getByRole('textbox',{name:'Diagnostic summary'});
    const summary=await diagnostic.inputValue();
    assert(summary.includes(at)&&summary.includes('PUSH_BACKLOG')&&!summary.includes('internal detail'));
    await page.evaluate(()=>{
      window.robotClipboard=null;
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        async writeText(value){window.robotClipboard=value;}
      }});
    });
    await robot.getByRole('button',{name:'Copy summary'}).click();
    await robot.getByText('Summary copied.').waitFor();
    assert.equal(await page.evaluate(()=>window.robotClipboard),summary);
    await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied');};});
    await robot.getByRole('button',{name:'Copy summary'}).click();
    await robot.getByText('Select the text and copy it manually.').waitFor();
    assert.equal(await diagnostic.evaluate(node=>node.selectionEnd-node.selectionStart),summary.length);
    await robot.getByLabel('Select a company').selectOption(id);
    await robot.getByText('12.34',{exact:true}).waitFor();
    await robot.getByText('0',{exact:true}).waitFor();
    await robot.getByText('Storage quota remaining · 0 B').waitFor();
    assert.equal(await robot.locator('meter').evaluate(el=>el.value/el.max),1);
    await robot.getByText('Usage has reached the limit').waitFor();
    assert.equal(await robot.getByRole('link',{name:'Open company devices'}).getAttribute('href'),'#company/'+id+'/devices');
    assert.equal(await robot.getByRole('link',{name:'Open usage details'}).getAttribute('href'),'#company/'+id+'/usage');
    assert.deepEqual(await page.evaluate(()=>window.robotRequests[1]),{action:'limits.get',params:{workspaceId:id}});
    for(const width of [320,390,768,1024,1280,1440,1920]){
      await page.setViewportSize({width,height:844});
      const bounds=await robot.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return {fits:r.left>=-1&&r.right<=innerWidth+1,overflow:document.documentElement.scrollWidth>innerWidth,
          panels:getComputedStyle(el.querySelector('.platform-server-robot-sections')).gridTemplateColumns.split(' ').length};
      });
      assert(bounds.fits&&!bounds.overflow&&bounds.panels===(width<=740?1:2),JSON.stringify({width,bounds}));
      await robot.getByText('315 MB').waitFor();
    }
    await page.setViewportSize({width:320,height:760});
    assert.equal(await robot.getByRole('link',{name:/Registered companies/}).getAttribute('href'),'#companies');
    await robot.getByText('What needs attention?').waitFor();
    await page.evaluate(()=>{window.reportDown=true;});
    await robot.getByRole('button',{name:'Refresh server status'}).click();
    await robot.getByText('Server responded. Monitoring could not be refreshed.').waitFor();
    await robot.getByText('Showing the previous readings. Refresh to try again.').waitFor();
    assert.match(await diagnostic.inputValue(),/last available readings/);
    await robot.getByText('315 MB').waitFor();
    transport='unavailable';
    await robot.getByRole('button',{name:'Refresh server status'}).click();
    await robot.getByText('The server reported that it is unavailable').waitFor();
    transport='unreachable';
    await robot.getByRole('button',{name:'Refresh server status'}).click();
    await robot.getByText('Could not reach the server from this device').waitFor();
    assert.match(await resources.locator('time').textContent(),/Previous reading/);
    transport='ready';await page.evaluate(()=>{window.reportDown=false;window.partialObjects=true;});
    await robot.getByRole('button',{name:'Refresh server status'}).click();
    await resources.locator('[data-resource=storage]').getByText('Objects with unknown size · 1').waitFor();
    assert.equal(await resources.locator('[data-resource=storage] dd').first().innerText(),'≥ 125 MB');
    await page.evaluate(()=>window.legacyReport=true);await robot.getByRole('button',{name:'Refresh server status'}).click();
    await resources.locator('[data-resource=cpu]').getByText('Unavailable',{exact:true}).waitFor();
    assert.equal(await resources.locator('[data-resource=objects] dd').first().innerText(),'Unavailable');
    assert.equal(await resources.locator('[data-resource=database] dd').first().innerText(),'315 MB');
  }finally{
    await browser.close();
  }
});

test('original Mark never delegates a missing admin status clip to device voices in any supported locale',async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage();
    await page.addScriptTag({path:path.resolve(__dirname,'../platform/robot-briefing.js')});
    for(const [lang,needle] of [['ar','غير متاح'],['en','unavailable'],['tr','mevcut değil'],['fr','indisponible'],['ru','недоступна']]){
      await page.evaluate(language=>{
        window.spoken=0;Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:()=>window.spoken++}});
        const host=document.createElement('div');document.body.append(host);
        window.stopBriefing=window.WFPlatformRobotBriefing.mount({host,language,read:()=>({state:'ready',readings:['123']})});
      },lang);
      await page.getByRole('button').click();await page.getByRole('status').getByText(needle,{exact:false}).waitFor();
      assert.equal(await page.evaluate(()=>spoken),0);await page.evaluate(()=>stopBriefing());
    }
  }finally{await browser.close();}
});

test('verified Arabic Mark status clips decode, stay scoped to their exact state and never speak changing numbers',async()=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?require('playwright').webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await browser.newPage();const origin='https://mark-voice.test',root=path.resolve(__dirname,'..');
    let corrupt=false,delay=false,resume,started;
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());assert.equal(url.origin,origin);
      if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<section class="platform-server-robot" data-state="ready"><header></header></section><aside></aside><script src="/platform/admin-audio.js"></script><script src="/mark-voice-profile.js"></script><script src="/voice-loudness.js"></script><script src="/mark-voice.js"></script><script src="/platform/robot-briefing.js"></script>'});
      if(url.pathname==='/assets/mark-admin/ar-ready.mp3'&&corrupt)return route.fulfill({contentType:'audio/mpeg',body:'corrupt fixture'});
      if(url.pathname==='/assets/mark-admin/ar-ready.mp3'&&delay){started();await new Promise(ok=>{resume=ok;});}
      if(!['/platform/admin-audio.js','/mark-voice-profile.js','/voice-loudness.js','/mark-voice.js','/platform/robot-briefing.js','/assets/mark-admin/metadata.json'].includes(url.pathname)&&!/^\/assets\/mark-admin\/ar-[A-Za-z]+\.mp3$/.test(url.pathname))return route.abort();
      return route.fulfill({path:path.join(root,url.pathname)});
    });
    await page.goto(origin);
    await page.evaluate(()=>{
      const host=document.querySelector('header'),report=host.parentElement;
      window.spoken=0;Object.defineProperty(window,'speechSynthesis',{value:{speak:()=>window.spoken++}});
      WFPlatformAudio.mount(document.querySelector('aside'),'fixture-founder');
      const AudioEngine=window.AudioContext||window.webkitAudioContext;
      const originalGain=AudioEngine.prototype.createGain;
      AudioEngine.prototype.createGain=function(){return window.briefGain=originalGain.call(this);};
      window.disposeBrief=WFPlatformRobotBriefing.mount({host,language:'ar',read:()=>({state:report.dataset.state,details:['تنبيه'],readings:['الحوادث النشطة · ١٢']})});
    });
    const volume=page.locator('.platform-mark-volume'),voice=page.locator('.platform-mark-voice');
    await volume.fill('60');
    const listen=page.getByRole('button',{name:'استمع إلى ملخص مارك'}),stop=page.getByRole('button',{name:'أوقف القراءة'});
    const note=page.locator('.platform-robot-briefing').getByRole('status'),data=require('../assets/mark-admin/metadata.json');
    for(const [state,clip] of Object.entries(data.clips)){
      await page.locator('.platform-server-robot').evaluate((el,state)=>{el.dataset.state=state;},state);
      await listen.click();await note.getByText(clip.text,{exact:false}).waitFor();
      assert.ok(!(await note.innerText()).includes('١٢'));await stop.click();
    }
    await page.locator('.platform-server-robot').evaluate(el=>el.dataset.state='ready');await listen.click();await note.getByText(data.clips.ready.text,{exact:false}).waitFor();
    await page.getByText('تفاصيل الفحص',{exact:true}).click();await page.getByText('الحوادث النشطة · ١٢',{exact:true}).waitFor();
    assert.ok(Math.abs(await page.evaluate(()=>briefGain.gain.value)-.6)<.00001);
    await volume.fill('25');
    assert.equal(await page.evaluate(()=>briefGain.gain.value),.25);
    await voice.click();
    await listen.waitFor();await note.getByText('صوت مارك مكتوم.',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>briefGain.context.state),'closed');
    await listen.click();assert.equal(await stop.count(),0);
    await voice.click();
    corrupt=true;await listen.click();await note.getByText('غير متاح',{exact:false}).waitFor();
    assert.equal(await stop.count(),0);assert.equal(await page.evaluate(()=>spoken),0);
    corrupt=false;delay=true;const waiting=new Promise(resolve=>{started=resolve;});await listen.click();await waiting;
    await page.locator('.platform-server-robot').evaluate(el=>el.dataset.state='unreachable');resume();await listen.waitFor();
    assert.equal(await note.innerText(),'');assert.equal(await page.getByText('الحوادث النشطة · ١٢',{exact:true}).count(),0);
    await page.evaluate(()=>disposeBrief());assert.equal(await listen.count(),0);
  }finally{await browser.close();}
});
