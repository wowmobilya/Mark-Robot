'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

async function mount(t,{device=false,viewport,lang='en',configured=true,microphone=false,voice=false,deviceSpeech=false,localDictation=false,imageConfigured=false,variantConfigured=false,models,defaultModelKey,transcriptionVendor,webSearchConfigured=configured,reducedMotion='no-preference',appShell=false,androidHost=false,nativeSpeech=false,failModal=false}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,reducedMotion,userAgent:androidHost?'Mozilla/5.0 (Linux; Android 14; wv) MarkRobotAndroid/0.6.40':undefined});
  const host='<div id="host"><button id="trigger">Assistant</button></div>';
  const shell=appShell?`<main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page"><div class="wf-ops-body"><div class="wf-chat">${host}</div></div></section></main>`:host;
  await page.route('https://cloud-bot.test/**',route=>route.request().url().endsWith('/assets/mark-face.svg')?
    route.fulfill({path:path.join(root,'assets/mark-face.svg')}):route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="${lang}"${lang==='ar'?' dir="rtl" data-theme="dark"':''}><body>${shell}</body></html>`}));
  await page.goto('https://cloud-bot.test/');
  if(device){
    await page.evaluate(()=>document.documentElement.dataset.wfChatApp='');
    for(const file of ['smart-measures.js','device-assistant.js'])await page.addScriptTag({path:path.join(root,'modules/chat',file)});
  }
  const shellStyles=appShell?['modern-ui.css','operations-workspace.css','workspace-surfaces.css']:[];
  for(const file of ['mark-night.css','ui-identity.css',...shellStyles,'modules/chat/styles.css','modules/chat/cloud-bot.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','mark-voice-profile.js','modules/chat/cloud-bot-view.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,configured,microphone,voice,deviceSpeech,localDictation,imageConfigured,variantConfigured,models,defaultModelKey,transcriptionVendor,webSearchConfigured,nativeSpeech,failModal})=>{
    Object.assign(window,{requests:[],transcriptions:[],failOnce:false,aborted:0,withheld:null,trackStops:0,allowed:true,currentLanguage:lang,
      playbackCalls:[],playbackStopped:0,copied:[],modalCalls:0,answerText:'Answer <script>plain</script>'});
    if(failModal)HTMLDialogElement.prototype.showModal=function(){modalCalls++;throw Error('Mock modal failure');};
    if(nativeSpeech){
      window.nativeCalls=[];window.nativeHitChecks=[];
      window.MarkPersonalSpeechPort={postMessage(raw){
        const call=JSON.parse(raw);nativeCalls.push(call);
        if(call.action==='cancel')return;
        const data={id:call.id,status:call.action==='stop'?'result':'started'};
        if(call.action==='stop')data.text='رتّبلي نهاري';
        const marker=call.action==='listen'?'[data-mark-personal-mic]':call.action==='read'?'[data-mark-personal-read]':null;
        const target=marker?document.querySelector(marker):null, rect=target?.getBoundingClientRect();
        queueMicrotask(()=>{
          if(rect){
            const hit=document.elementFromPoint(rect.left+rect.width/2,rect.bottom-3)?.closest(marker)===target;
            nativeHitChecks.push(hit);
            if(!hit)data.status='denied';
          }
          this.onmessage?.({data:JSON.stringify(data)});
        });
      }};
    }
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>copied.push(text)}});
    if(deviceSpeech){
      window.deviceVoices=[{voiceURI:'network-ar',lang:'ar-SY',localService:false,default:true},{voiceURI:'local-en',lang:'en-US',localService:true}];
      window.deviceReadings=[];window.deviceStops=0;window.deviceMute=false;
      const synthesis=new EventTarget();
      window.voiceQueries=0;
      synthesis.getVoices=()=>{voiceQueries++;return deviceVoices;};
      synthesis.speak=utterance=>{deviceReadings.push({voice:utterance.voice.voiceURI,text:utterance.text,volume:utterance.volume});utterance.onstart();};
      synthesis.cancel=()=>deviceStops++;
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:synthesis});
      window.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
      window.WFVoiceLoudness={markPreferences:()=>({speechEnabled:!deviceMute,speechVolume:.55})};
    }
    if(microphone){
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){trackStops++;}}]})}});
      window.MediaRecorder=class {
        static isTypeSupported(){return true;}
        constructor(stream,{mimeType}){this.mimeType=mimeType;this.state='inactive';}
        start(){this.state='recording';}
        stop(){
          this.state='inactive';
          queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(['fixture'],{type:'audio/webm'})});this.onstop?.();});
        }
      };
    }
    if(localDictation){
      window.recognitionCalls=[];
      let installed=localDictation!=='needs-package';
      const LocalRecognition=class {
        static async available(options){recognitionCalls.push(options);return installed?'available':'downloadable';}
        static async install(options){recognitionCalls.push({install:options});installed=true;return true;}
        get processLocally(){return this.local;}
        set processLocally(value){this.local=value;}
        start(){recognitionCalls.push({language:this.lang,local:this.local});}
        stop(){
          const result=Object.assign([{transcript:'رتّبلي نهاري'}],{isFinal:true});
          this.onresult({resultIndex:0,results:[result]});
          this.onend();
        }
        abort(){this.onend();}
      };
      Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:LocalRecognition});
    }
    const host=document.querySelector('#host');
    window.panel=WFChatCloudBotView.create({
      host,language:()=>currentLanguage,allowed:()=>allowed,
      status:async()=>{window.statusCalls=(window.statusCalls||0)+1;return {provider:{configured,webSearchConfigured,transcriptionConfigured:microphone,voiceConfigured:voice,imageConfigured,variantConfigured,models,defaultModelKey,transcriptionVendor}};},
      reply:async(payload,signal)=>{
        requests.push(payload);
        signal.addEventListener('abort',()=>aborted++);
        if(failOnce){failOnce=false;throw Error('Temporary service error.');}
        if(payload.message==='hold')return new Promise(resolve=>{withheld=resolve;});
        return {answer:{text:answerText,references:[
          {url:'https://example.com/sources',title:'Verified resource',startIndex:0,endIndex:6},
          {url:'http://example.com/old',title:'Unsecured source'},
          {url:'javascript:alert(1)',title:'Unsafe source'},
          {url:'https://u:p@example.com/source',title:'Credentials'}
        ],webSearched:payload.webSearch},...(voice&&payload.voiceReply?{speechCapability:'sealed-reply-fixture'}:{})};
      },
      variant:async payload=>{
        window.variantPayload=payload;
        return {answer:payload.image};
      },
      speak:voice?(capability,{signal,onStart})=>{
        playbackCalls.push(capability);onStart();
        return new Promise(resolve=>signal.addEventListener('abort',()=>{playbackStopped++;resolve();},{once:true}));
      }:undefined,
      transcribe:async blob=>{transcriptions.push({type:blob.type,bytes:blob.size});return {text:'Transcribed question'};}
    });
    document.querySelector('#trigger').addEventListener('click',()=>panel.open());
  },{lang,configured,microphone,voice,deviceSpeech,localDictation,imageConfigured,variantConfigured,models,defaultModelKey,transcriptionVendor,webSearchConfigured,nativeSpeech,failModal});
  return page;
}

async function showOptions(drawer,open){
  const settings=drawer.locator('.wf-chat-cloud-settings-button');
  if((await settings.getAttribute('aria-expanded'))!==String(open))await settings.click();
}

test('Android WebView opens the opaque app layer without the top-layer modal or eager voice probes',async t=>{
  const page=await mount(t,{viewport:{width:375,height:780},lang:'ar',localDictation:true,deviceSpeech:true,appShell:true,androidHost:true,failModal:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const trigger=page.locator('#trigger');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const drawer=page.getByRole('dialog',{name:'مارك الشخصي'});
  await drawer.waitFor();
  assert.equal(await drawer.getByText('تطوير المهندس معتز بالله حاج شعبان').count(),1);
  assert.deepEqual(await page.evaluate(()=>[modalCalls,voiceQueries,recognitionCalls.length]),[0,0,0]);
  const appearance=await drawer.evaluate(node=>{
    // A translucent theme token must still produce a solid app surface.
    node.style.setProperty('--card','transparent');
    const {backgroundColor,opacity,animationName}=getComputedStyle(node);
    return {embedded:node.hasAttribute('data-embedded'),backgroundColor,opacity,animationName,modal:node.getAttribute('aria-modal')};
  });
  assert.deepEqual(appearance,{embedded:true,backgroundColor:'rgb(26, 37, 51)',opacity:'1',animationName:'none',modal:'true'});
  assert.equal(await trigger.evaluate(node=>!!node.closest('[inert]')),true);
  await showOptions(drawer,true);
  assert.deepEqual(await page.evaluate(()=>[voiceQueries,recognitionCalls.length]),[0,0]);
  assert.equal(await drawer.getByRole('button',{name:'تحقق من أدوات الصوت على الجهاز'}).count(),0);
  assert.equal(await drawer.getByRole('button',{name:'إملاء على الجهاز'}).count(),0);
  await drawer.getByText('حدّث تطبيق مارك لاستخدام أدوات الصوت المحلية على Android.').waitFor();
  assert.deepEqual(await page.evaluate(()=>[modalCalls,voiceQueries,recognitionCalls.length]),[0,0,0]);
  await showOptions(drawer,false);
  assert.equal(await drawer.getByRole('button',{name:'اسأل مارك'}).isDisabled(),true);
  const nativeProject=process.env.MARK_ANDROID_SOURCE||path.join(root,'android');
  const nativePath=path.join(nativeProject,'app/src/main/java/tr/com/wowfurniture/markrobot/WorkspaceBack.java');
  if(process.env.MARK_ANDROID_SOURCE||fs.existsSync(nativePath)){
    const nativeSource=fs.readFileSync(nativePath,'utf8');
    const nativeBack=nativeSource.match(/DECIDE = """([\s\S]+?)""";/)[1];
    assert.equal(await page.evaluate(nativeBack),'handled');
  }else{
    t.diagnostic('Native source checkout unavailable. Verifying the web Escape handler used by native Back.');
    await page.keyboard.press('Escape');
  }
  await drawer.waitFor({state:'detached'});
  assert.equal(await trigger.evaluate(node=>!node.closest('[inert]')&&node===document.activeElement),true);
  assert.deepEqual(errors,[]);
});

test('Android uses explicit native microphone and local reply reading without WebView voice probes or a Google footer',async t=>{
  const page=await mount(t,{viewport:{width:360,height:780},lang:'ar',androidHost:true,nativeSpeech:true,
    localDictation:true,deviceSpeech:true,models:[{key:'fast',label:'Gemini',vendor:'google'}]});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'مارك الشخصي'});
  const microphone=drawer.getByRole('button',{name:'إملاء على الجهاز'});
  const micSize=await microphone.boundingBox();
  await microphone.click({position:{x:Math.floor(micSize.width/2),y:Math.floor(micSize.height)-3}});
  await page.waitForFunction(()=>nativeHitChecks.length===1);
  assert.deepEqual(await page.evaluate(()=>nativeHitChecks),[true],'Android resolves the original touch against the microphone before it can move');
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  const prompt=drawer.getByRole('textbox',{name:'سؤالك'});
  assert.equal(await prompt.inputValue(),'رتّبلي نهاري');
  assert.deepEqual(await page.evaluate(()=>[requests.length,transcriptions.length,voiceQueries,recognitionCalls.length]),[0,0,0,0]);
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  const read=drawer.locator('[data-mark-personal-read]');
  await read.waitFor();
  await read.click();
  await page.waitForFunction(()=>document.querySelector('dialog.wf-chat-cloud').dataset.activity==='speaking');
  const visibleComposerText=await drawer.locator('.wf-chat-cloud-form').innerText();
  assert.doesNotMatch(visibleComposerText,/Google|Gemini/);
  await showOptions(drawer,true);
  await drawer.getByText(/يُرسل سؤالك والسياق الأخير/).waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.deepEqual(await page.evaluate(()=>nativeCalls.map(call=>[call.action,call.lang])),[
    ['listen','ar'],['stop','ar'],['read','ar'],['cancel','ar']
  ]);
  assert.ok(await page.evaluate(()=>nativeCalls.every(call=>!Object.hasOwn(call,'text'))));
  assert.deepEqual(await page.evaluate(()=>nativeHitChecks),[true,true]);
});

test('a browser top-layer failure recovers in place and Escape restores focus',async t=>{
  const page=await mount(t,{viewport:{width:390,height:760},failModal:true});
  const trigger=page.locator('#trigger');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const drawer=page.getByRole('dialog',{name:'Mark Personal'});
  await drawer.waitFor();
  assert.equal(await page.evaluate(()=>modalCalls),1);
  assert.equal(await drawer.evaluate(node=>node.hasAttribute('data-embedded')),true);
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'detached'});
  assert.equal(await trigger.evaluate(node=>node===document.activeElement),true);
});

test('an already sent question finishes after switching apps while recording stops on hide',async t=>{
  const page=await mount(t,{viewport:{width:390,height:760},androidHost:true,microphone:true});
  const drawer=page.getByRole('dialog',{name:'Mark Personal'});
  await page.locator('#trigger').click();
  await drawer.getByRole('button',{name:'Record a question'}).click();
  await drawer.getByRole('button',{name:'Stop recording'}).waitFor();
  const setHidden=value=>page.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  },value);
  await setHidden(true);
  assert.equal(await page.evaluate(()=>trackStops>0),true);
  await setHidden(false);
  const input=drawer.getByRole('textbox',{name:'Your question'});
  await input.fill('hold');
  await drawer.getByRole('button',{name:'Ask Mark'}).click();
  await page.waitForFunction(()=>typeof withheld==='function');
  await setHidden(true);
  await page.evaluate(()=>withheld({answer:{text:'Ready when you return.'}}));
  await page.waitForFunction(()=>document.querySelector('.wf-chat-cloud-form textarea').value==='');
  assert.equal(await drawer.getByText('Ready when you return.').count(),0);
  assert.deepEqual(await page.evaluate(()=>[requests.length,aborted,transcriptions.length]),[1,0,0]);
  await setHidden(false);
  await drawer.getByText('Ready when you return.').waitFor();
  assert.equal(await drawer.getByText('Ready when you return.').count(),1);
});

test('reply steps only enter the personal checklist on explicit action and are never sent as extra context',async t=>{
  const page=await mount(t,{viewport:{width:820,height:900}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'Mark Personal'});
  await page.evaluate(()=>{answerText='Here is a plan\n1. Check the schedule\n- Pack the bag\n٣. Check the schedule';});
  const input=drawer.getByRole('textbox',{name:'Your question'}),send=drawer.getByRole('button',{name:'Ask Mark'});
  await input.fill('Help with my plan');await send.click();
  const add=drawer.getByRole('button',{name:'Add steps to my tasks'});
  const tasks=drawer.locator('.wf-chat-cloud-tasks');
  await add.waitFor();
  assert.equal(await tasks.getByRole('checkbox',{includeHidden:true}).count(),0);
  await add.click();
  assert.deepEqual(await tasks.locator('li label span').allTextContents(),['Check the schedule','Pack the bag']);
  await add.click();
  assert.equal(await tasks.getByRole('checkbox').count(),2);
  await tasks.getByRole('textbox').fill('Private reminder');
  await tasks.getByRole('button',{name:'Add task'}).click();
  await input.fill('What comes next?');await send.click();
  await page.waitForFunction(()=>requests.length===2);
  assert.equal(await page.evaluate(()=>JSON.stringify(requests[1]).includes('Private reminder')),false);
});

test('daily questions use the separate drawer, per-turn web search, and safe citations',async t=>{
  const page=await mount(t,{viewport:{width:1250,height:900},reducedMotion:'reduce'});
  await page.locator('#trigger').focus();
  await page.keyboard.press('Control+i');
  const drawer=page.getByRole('dialog',{name:'Mark Personal'});
  await drawer.waitFor();
  assert.equal(await drawer.evaluate(node=>getComputedStyle(node).animationName),'none');
  const rect=await drawer.boundingBox();
  assert.ok(rect.x>0&&rect.width<1250&&Math.abs(rect.x+rect.width-1250)<2);
  const input=drawer.getByRole('textbox',{name:'Your question'}),send=drawer.getByRole('button',{name:'Ask Mark'});
  const search=drawer.getByRole('checkbox',{name:'Search the web for this question'});
  await drawer.getByRole('button',{name:'Help me plan my day'}).click();
  assert.match(await input.inputValue(),/Help me plan my day.*available time.*priority order/);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await input.fill('First question');await send.click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await drawer.locator('script').count(),0);
  await input.fill('Check a website');
  await showOptions(drawer,true);await search.check();await showOptions(drawer,false);
  await send.click();
  await drawer.getByRole('link',{name:'Verified resource',exact:true}).waitFor();
  assert.equal(await drawer.getByRole('link').count(),2);
  assert.equal(await drawer.getByRole('link',{name:'Verified resource',exact:true}).getAttribute('rel'),'noopener noreferrer');
  assert.equal(await drawer.locator('.wf-chat-cloud-citation').getAttribute('href'),'https://example.com/sources');
  await showOptions(drawer,true);
  assert.equal(await search.isChecked(),false);
  await showOptions(drawer,false);
  assert.equal(await page.evaluate(()=>requests.some(item=>Object.hasOwn(item,'modelKey'))),false);
  assert.deepEqual(await page.evaluate(()=>requests.map(({message,webSearch,history})=>({message,webSearch,history}))),[
    {message:'First question',webSearch:false,history:[]},{message:'Check a website',webSearch:true,history:[]}
  ]);
  await input.fill('Follow-up');await send.click();
  await drawer.getByText('Answer <script>plain</script>').last().waitFor();
  assert.equal(await page.evaluate(()=>requests[2].history[2].text),'Check a website');
  await showOptions(drawer,true);
  await drawer.getByRole('button',{name:'Copy conversation'}).click();
  await showOptions(drawer,false);
  assert.match(await page.evaluate(()=>copied[0]),/First question[\s\S]*Follow-up/);
  await drawer.getByRole('button',{name:'Copy answer'}).last().click();
  assert.equal(await page.evaluate(()=>copied[1]),'Answer <script>plain</script>');
  await page.keyboard.press('Escape');await drawer.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'trigger');
});

test('failed replies reuse the attempt ID and stopping a request ignores the late reply',async t=>{
  const page=await mount(t,{viewport:{width:820,height:1100}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),input=drawer.getByRole('textbox'),send=drawer.getByRole('button',{name:'Ask Mark'});
  await page.evaluate(()=>{failOnce=true;});
  await input.fill('Retry this');await send.click();
  await drawer.getByText('Temporary service error.').waitFor();
  assert.equal(await input.inputValue(),'Retry this');
  await send.click();await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(()=>requests[0].requestId===requests[1].requestId),true);
  await input.fill('hold');await send.click();
  await drawer.getByRole('button',{name:'Stop request'}).click();
  await page.evaluate(()=>withheld({answer:{text:'Late response'}}));
  assert.equal(await page.evaluate(()=>aborted),1);
  assert.equal(await drawer.getByText('Late response').count(),0);
  assert.equal(await input.inputValue(),'hold');
});

test('the compact Arabic drawer reviews a recording and a transcript before asking',async t=>{
  const page=await mount(t,{viewport:{width:320,height:650},lang:'ar',microphone:true,transcriptionVendor:'google',
    models:[{key:'gemini-flash-lite',label:'Gemini Flash-Lite',vendor:'google'}]});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'مارك الشخصي'});
  assert.equal(await drawer.evaluate(node=>node.scrollWidth<=node.clientWidth&&getComputedStyle(node).direction==='rtl'),true);
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  const transcribe=drawer.getByRole('button',{name:'حوّل التسجيل إلى نص'});
  await transcribe.waitFor();
  assert.equal(await drawer.getByRole('combobox',{name:'النموذج السحابي'}).count(),0);
  const recordingNotice=drawer.locator('#wf-chat-cloud-recording-consent');
  assert.match(await recordingNotice.innerText(),/يُرسل التسجيل إلى Google/);
  assert.equal(await recordingNotice.getByRole('link',{name:'شروط Gemini API'}).count(),0);
  assert.equal(await drawer.locator('audio[src^="blob:"]').count(),1);
  assert.equal(await page.evaluate(()=>transcriptions.length),0);
  await transcribe.click();
  await drawer.getByText('أضيف نص التسجيل إلى حقل السؤال للمراجعة.').waitFor();
  assert.equal(await drawer.getByRole('textbox',{name:'سؤالك'}).inputValue(),'Transcribed question');
  assert.deepEqual(await page.evaluate(()=>transcriptions),[{type:'audio/webm',bytes:7}]);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(()=>requests[0].message),'Transcribed question');
  assert.equal(await page.evaluate(()=>requests[0].modelKey),'gemini-flash-lite');
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).waitFor();
  const tracks=await page.evaluate(()=>trackStops);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  await drawer.waitFor({state:'detached'});
  assert.ok(await page.evaluate(()=>trackStops)>tracks);
});

test('backgrounding Mark Personal pauses the microphone and keeps a finished clip only in the open session',async t=>{
  const page=await mount(t,{viewport:{width:360,height:780},lang:'ar',microphone:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.evaluate(()=>{
    window.fixtureHidden=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>fixtureHidden});
    window.markVisibility=value=>{fixtureHidden=value;document.dispatchEvent(new Event('visibilitychange'));};
    markVisibility(true);markVisibility(false);
  });
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'مارك الشخصي'}),record=drawer.getByRole('button',{name:'سجّل سؤالًا'});
  const finish=drawer.getByRole('button',{name:'أنهِ التسجيل'}),clip=drawer.locator('audio[src^="blob:"]');
  const question=drawer.getByRole('textbox',{name:'سؤالك'});
  await question.fill('مسودة خاصة');
  await record.click();await finish.waitFor();
  const before=await page.evaluate(()=>trackStops);
  await page.evaluate(()=>{markVisibility(true);markVisibility(false);});
  assert.ok(await page.evaluate(()=>trackStops)>before);
  assert.equal(await clip.count(),0);
  assert.equal(await question.inputValue(),'مسودة خاصة');
  await drawer.getByText(/توقّف الميكروفون/).waitFor();
  await record.click();await finish.waitFor();
  await finish.evaluate(button=>{button.click();markVisibility(true);});
  await page.evaluate(()=>markVisibility(false));
  await clip.waitFor();
  await drawer.getByText(/التسجيل جاهز للمراجعة/).waitFor();
  assert.deepEqual(await page.evaluate(()=>[requests.length,transcriptions.length]),[0,0]);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  await drawer.waitFor({state:'detached'});
  await page.locator('#trigger').click();
  assert.equal(await question.inputValue(),'');
  assert.equal(await clip.count(),0);
  assert.deepEqual(errors,[]);
});

test('Mark Personal displays the completed reply on return when it arrives in the background',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('textbox').fill('hold');
  await drawer.getByRole('button',{name:'Ask Mark'}).click();
  await page.evaluate(()=>{
    window.fixtureHidden=true;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>fixtureHidden});
    document.dispatchEvent(new Event('visibilitychange'));
    withheld({answer:{text:'Reply finished during background'}});
  });
  await page.waitForFunction(()=>document.querySelector('dialog.wf-chat-cloud')?.dataset.activity==='idle');
  assert.equal(await drawer.getByText('Reply finished during background').count(),0);
  await page.evaluate(()=>{fixtureHidden=false;document.dispatchEvent(new Event('visibilitychange'));});
  await drawer.getByText('Reply finished during background').waitFor();
  assert.equal(await page.evaluate(()=>requests.length),1);
});

test('the approved default model is selectable and changing models starts a fresh context boundary',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844},lang:'ar',webSearchConfigured:false,defaultModelKey:'gemini-flash',models:[
    {key:'gemini-flash-lite',label:'Gemini Flash-Lite',vendor:'google'},
    {key:'gemini-flash',label:'Gemini Flash',vendor:'google'}
  ]});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),model=drawer.getByRole('combobox',{name:'النموذج السحابي'});
  const input=drawer.getByRole('textbox',{name:'سؤالك'}),send=drawer.getByRole('button',{name:'اسأل مارك'});
  await showOptions(drawer,true);
  await model.waitFor();
  assert.equal(await model.inputValue(),'gemini-flash');
  assert.match(await drawer.locator('#wf-chat-cloud-text-consent').innerText(),/Gemini Flash \(Google\)/);
  assert.equal(await drawer.getByRole('link',{name:'شروط Gemini API'}).count(),1);
  assert.equal(await drawer.getByRole('checkbox',{name:'ابحث على الإنترنت لهذا السؤال'}).count(),0);
  await showOptions(drawer,false);
  await input.fill('Flash question');await send.click();
  await drawer.getByText('Answer <script>plain</script>',{exact:true}).waitFor();
  await showOptions(drawer,true);
  await model.selectOption('gemini-flash-lite');
  assert.match(await drawer.locator('#wf-chat-cloud-text-consent').innerText(),/Gemini Flash-Lite \(Google\)/);
  await showOptions(drawer,false);
  await input.fill('Flash-Lite question');await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-cloud-message[data-role=mark]').length===2);
  await input.fill('Flash-Lite follow-up');await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-cloud-message[data-role=mark]').length===3);
  await showOptions(drawer,true);await model.selectOption('gemini-flash');await showOptions(drawer,false);
  await input.fill('Back to Flash');await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-cloud-message[data-role=mark]').length===4);
  const sent=await page.evaluate(()=>requests.map(({modelKey,history})=>({modelKey,context:history.map(item=>item.text)})));
  assert.deepEqual(sent,[
    {modelKey:'gemini-flash',context:[]},
    {modelKey:'gemini-flash-lite',context:[]},
    {modelKey:'gemini-flash-lite',context:['Flash-Lite question','Answer <script>plain</script>']},
    {modelKey:'gemini-flash',context:[]}
  ]);
});

test('device reading is opt-in, uses only a matching local voice, and stops on close',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844},lang:'ar',deviceSpeech:true});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),read=drawer.getByRole('button',{name:'اقرأ الرد بصوت الجهاز'});
  await drawer.getByRole('textbox').fill('سؤال شخصي');
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  await drawer.getByText('Answer <script>plain</script>',{exact:true}).waitFor();
  assert.equal(await read.count(),0);
  await page.evaluate(()=>{
    deviceVoices.push({voiceURI:'local-ar',lang:'ar-SY',localService:true});
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  });
  await read.waitFor();
  assert.equal(await page.evaluate(()=>deviceReadings.length),0);
  await page.evaluate(()=>{deviceMute=true;});
  await read.click();
  await drawer.getByText('القراءة الصوتية مكتومة في الإعدادات.').waitFor();
  assert.equal(await page.evaluate(()=>deviceReadings.length),0);
  await page.evaluate(()=>{deviceMute=false;});
  await read.click();
  await drawer.getByRole('button',{name:'أوقف القراءة'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>deviceReadings),[{voice:'local-ar',text:'Answer <script>plain</script>',volume:.55}]);
  assert.equal(await page.evaluate(()=>requests.length),1);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  assert.equal(await page.evaluate(()=>deviceStops),1);
});

test('an unconfigured account can write a draft but cannot dispatch it',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780},configured:false});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByText('The assistant model has not been activated on the Mark server yet. You can keep drafting your question here.').waitFor();
  await drawer.getByRole('textbox').fill('Draft stays in the drawer');
  assert.equal(await drawer.getByRole('button',{name:'Ask Mark'}).isEnabled(),false);
  assert.equal(await drawer.getByRole('checkbox').count(),0);
  assert.equal(await page.evaluate(()=>requests.length),0);
});

test('the assistant waits for explicit resend after reconnect and keeps the same receipt',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),input=drawer.getByRole('textbox'),send=drawer.getByRole('button',{name:'Ask Mark'});
  await input.fill('hold');await send.click();
  await drawer.getByRole('button',{name:'Stop request'}).waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
    window.dispatchEvent(new Event('offline'));
    withheld({answer:{text:'Late offline response'}});
  });
  await drawer.getByText('Connection lost.',{exact:false}).waitFor();
  assert.equal(await input.inputValue(),'hold');
  assert.equal(await send.isEnabled(),false);
  assert.equal(await drawer.getByText('Late offline response').count(),0);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
    window.dispatchEvent(new Event('online'));
  });
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-cloud-ask').disabled);
  assert.equal(await page.evaluate(()=>requests.length),1);
  await send.click();
  assert.equal(await page.evaluate(()=>requests[0].requestId===requests[1].requestId),true);
});

test('locale changes preserve the draft and history while only new replies animate',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),input=drawer.getByRole('textbox');
  assert.equal(await drawer.evaluate(node=>getComputedStyle(node).animationName),'wf-chat-cloud-in');
  await input.fill('First question');
  await drawer.getByRole('button',{name:'Ask Mark'}).click();
  const reply=drawer.locator('[data-role=mark]');
  await reply.waitFor();
  assert.equal(await reply.evaluate(node=>getComputedStyle(node).animationName),'wf-chat-cloud-answer');
  await input.fill('مسودة المساعد');
  await page.evaluate(()=>{currentLanguage='ar';panel.updateLanguage();});
  await page.getByRole('dialog',{name:'مارك الشخصي'}).waitFor();
  assert.equal(await input.inputValue(),'مسودة المساعد');
  assert.equal(await reply.count(),1);
  assert.equal(await reply.evaluate(node=>getComputedStyle(node).animationName),'none');
  await page.getByRole('button',{name:'إغلاق المساعد'}).click();
  await page.locator('#trigger').click();
  assert.equal(await input.inputValue(),'');
  assert.equal(await reply.count(),0);
});

test('chat settings return focus to the originating row and retain an open form across locale changes',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844},reducedMotion:'reduce'});
  await page.addStyleTag({path:path.join(root,'modules/chat/settings.css')});
  await page.addScriptTag({path:path.join(root,'modules/chat/settings.js')});
  await page.evaluate(()=>{
    const host=document.querySelector('#host'),trigger=document.querySelector('#trigger');
    window.settings=WFChatSettings.create({
      host,covered:[trigger],title:()=>currentLanguage==='ar'?'إعدادات المحادثة':'Chat settings',
      back:()=>currentLanguage==='ar'?'المحادثات':'Conversations',
      groups:()=>[{items:[{id:'profile',title:'Profile',onSelect(){
        const {body}=settings.dialog('Edit profile');
        const field=document.createElement('input');field.setAttribute('aria-label','Display name');body.append(field);
      }}]}]
    });
    trigger.focus();settings.open();
  });
  await page.getByRole('button',{name:'Profile',exact:true}).click();
  const form=page.getByRole('region',{name:'Edit profile'}),input=form.getByRole('textbox',{name:'Display name'});
  assert.ok(await form.getByRole('heading',{name:'Edit profile'}).evaluate(node=>node===document.activeElement));
  assert.equal(await form.locator('.wf-chat-settings-panel').evaluate(node=>getComputedStyle(node).animationName),'none');
  await input.fill('Pending name');
  await page.evaluate(()=>{currentLanguage='ar';settings.updateLanguage();});
  assert.equal(await input.inputValue(),'Pending name');
  await form.getByRole('button',{name:'إعدادات المحادثة'}).click();
  assert.ok(await page.getByRole('button',{name:'Profile',exact:true}).evaluate(node=>node===document.activeElement));
});

test('the recorded Arabic question requests a spoken reply and playback stops on close',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844},lang:'ar',microphone:true,voice:true});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'مارك الشخصي'});
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  await drawer.getByRole('button',{name:'حوّل التسجيل إلى نص'}).click();
  const spoken=drawer.getByRole('checkbox',{name:'جهّز الرد بصوت مارك'});
  await drawer.getByText('أضيف نص التسجيل إلى حقل السؤال للمراجعة.').waitFor();
  await showOptions(drawer,true);
  assert.equal(await spoken.isChecked(),true);
  await showOptions(drawer,false);
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  const listen=drawer.getByRole('button',{name:'استمع بصوت مارك'});
  await listen.waitFor();
  assert.equal(await page.evaluate(()=>requests[0].voiceReply),true);
  assert.equal(await page.evaluate(()=>playbackCalls.length),0);
  await listen.click();
  await drawer.getByRole('button',{name:'أوقف الصوت'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>playbackCalls),['sealed-reply-fixture']);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  assert.equal(await page.evaluate(()=>playbackStopped),1);
  await page.locator('#trigger').click();
  assert.equal(await listen.count(),0);
});

test('the phone composer and options stay usable inside the workspace stylesheet',async t=>{
  const page=await mount(t,{viewport:{width:320,height:650},lang:'ar',microphone:true,appShell:true,reducedMotion:'reduce'});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await showOptions(drawer,true);
  const search=drawer.getByRole('checkbox',{name:'ابحث على الإنترنت لهذا السؤال'});
  await search.waitFor();
  const toggle=await search.boundingBox();
  assert.equal(toggle.width,20);
  assert.equal(toggle.height,20);
  await showOptions(drawer,false);
  const metrics=await drawer.evaluate(node=>{
    const input=node.querySelector('textarea').getBoundingClientRect();
    const submit=node.querySelector('.wf-chat-cloud-ask').getBoundingClientRect();
    return {inputWidth:input.width,inputHeight:input.height,submitBottom:submit.bottom,wide:node.scrollWidth>node.clientWidth,dir:getComputedStyle(node).direction};
  });
  assert.equal(metrics.wide,false);
  assert.equal(metrics.dir,'rtl');
  assert.ok(metrics.inputWidth>220&&metrics.inputHeight>=44&&metrics.submitBottom<=650);
  await drawer.getByRole('textbox',{name:'سؤالك'}).fill('سؤال شخصي');
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
});

test('personal checklist stays in drawer memory and out of assistant requests',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  const tasks=drawer.locator('.wf-chat-cloud-tasks');
  await tasks.locator('summary').click();
  const item='A local personal task';
  await drawer.getByRole('textbox',{name:'Write a personal task'}).fill(item);
  await drawer.getByRole('button',{name:'Add task'}).click();
  await tasks.getByRole('checkbox',{name:item}).check();
  assert.equal(await page.evaluate(()=>requests.length),0);
  const question=drawer.getByRole('textbox',{name:'Your question'});
  await question.fill('Separate assistant question');
  await drawer.getByRole('button',{name:'Ask Mark'}).click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(item=>JSON.stringify([requests,localStorage,sessionStorage]).includes(item),item),false);
  await drawer.getByRole('button',{name:'Close assistant'}).click();
  await page.locator('#trigger').click();
  await tasks.locator('summary').click();
  assert.equal(await tasks.getByRole('checkbox',{name:item}).isChecked(),true);
  assert.equal(await question.inputValue(),'');
});

test('local dictation keeps Syrian Arabic speech out of the cloud transcription route',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780},lang:'ar',localDictation:true});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('button',{name:'إملاء على الجهاز'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  const question=drawer.getByRole('textbox',{name:'سؤالك'});
  assert.equal(await question.inputValue(),'رتّبلي نهاري');
  assert.deepEqual(await page.evaluate(()=>recognitionCalls),[
    {langs:['ar-SY'],processLocally:true,quality:'dictation'},{language:'ar-SY',local:true}
  ]);
  assert.deepEqual(await page.evaluate(()=>[requests.length,transcriptions.length]),[0,0]);
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(()=>requests[0].message),'رتّبلي نهاري');
});

test('a local speech package needs an explicit gesture and preserves the on-device setting',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780},lang:'ar',localDictation:'needs-package'});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await showOptions(drawer,true);
  const install=drawer.getByRole('button',{name:'فعّل الإملاء على الجهاز'});
  await install.waitFor();
  assert.equal(await page.evaluate(()=>recognitionCalls.some(call=>call.install)),false);
  await install.click();
  await showOptions(drawer,false);
  await drawer.getByRole('button',{name:'إملاء على الجهاز'}).click();
  assert.equal(await page.evaluate(()=>recognitionCalls.find(call=>call.install).install.processLocally),true);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  assert.deepEqual(await page.evaluate(()=>[requests.length,transcriptions.length]),[0,0]);
});

test('an attached image stays local until an explicit send and only the selected turn includes it',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780},imageConfigured:true});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('button',{name:'Attach an image'}).waitFor();
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=14;
    canvas.height=10;
    canvas.getContext('2d').fillRect(0,0,14,10);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const input=drawer.locator('input[type=file]');
  const file={name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  await input.setInputFiles(file);
  await drawer.getByText('Image ready to send with your question').waitFor();
  const attached=drawer.getByRole('img',{name:'Attached image'});
  assert.match(await attached.getAttribute('src'),/^data:image\/jpeg;base64,/);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await drawer.getByRole('button',{name:'Remove image'}).click();
  assert.equal(await drawer.getByText('Image ready to send with your question').isVisible(),false);
  await input.setInputFiles(file);
  await drawer.getByText('Image ready to send with your question').waitFor();
  const question=drawer.getByRole('textbox',{name:'Your question'}),send=drawer.getByRole('button',{name:'Ask Mark'});
  await question.fill('What is shown?');
  await send.click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  const sent=drawer.locator('.wf-chat-cloud-message[data-role=you]').getByRole('img',{name:'Attached image'});
  const preview=await sent.getAttribute('src');
  assert.match(preview,/^data:image\/jpeg;base64,/);
  assert.ok(preview.length<=64_000);
  await question.fill('Follow up');
  await send.click();
  await page.waitForFunction(()=>requests.length===2);
  const [first,second]=await page.evaluate(()=>requests);
  assert.equal(first.image.mimeType,'image/jpeg');
  assert.equal(Buffer.from(first.image.data,'base64').subarray(0,3).toString('hex'),'ffd8ff');
  assert.equal(Object.hasOwn(second,'image'),false);
  assert.equal(JSON.stringify(second.history).includes('data:image'),false);
  await drawer.getByRole('button',{name:'Close assistant'}).click();
  await page.locator('#trigger').click();
  assert.equal(await drawer.getByRole('img',{name:'Attached image'}).count(),0);
});

test('settings have their own view and a reference generates a result inside the private session',async t=>{
  const page=await mount(t,{viewport:{width:360,height:700},variantConfigured:true,reducedMotion:'reduce'});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),question=drawer.getByRole('textbox',{name:'Your question'});
  await drawer.getByRole('button',{name:'Attach an image'}).waitFor();
  await question.fill('Keep the composition and use warmer colors');
  await showOptions(drawer,true);
  await drawer.getByRole('heading',{name:'Mark Personal settings'}).waitFor();
  const sample=drawer.getByRole('link',{name:'Download Mark’s Arabic voice sample'});
  assert.equal(await sample.getAttribute('href'),'/assets/robot-identity/ar.mp3');
  assert.equal(await sample.getAttribute('download'),'Mark-Voice-AR.mp3');
  assert.equal(await question.isVisible(),false);
  const volume=drawer.getByRole('slider',{name:'Reading volume',exact:false});
  await volume.press('Home');await volume.press('ArrowRight');
  assert.equal(await volume.inputValue(),'5');
  await drawer.getByRole('button',{name:'Back to conversation'}).click();
  assert.equal(await question.inputValue(),'Keep the composition and use warmer colors');
  const png=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/png').split(',')[1]);
  await drawer.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  const generate=drawer.getByRole('button',{name:'Create a similar image'});
  await generate.waitFor();
  assert.equal(await page.evaluate(()=>typeof variantPayload),'undefined');
  await generate.click();
  const result=drawer.getByRole('img',{name:'Similar image from Mark'});
  await result.waitFor();
  await result.evaluate(img=>img.decode());
  assert.deepEqual(await page.evaluate(()=>Object.keys(variantPayload).sort()),['image','lang','message','requestId']);
  assert.equal(await page.evaluate(()=>variantPayload.message),'Keep the composition and use warmer colors');
  await drawer.getByRole('button',{name:'Close assistant'}).click();
  await page.locator('#trigger').click();
  assert.equal(await result.count(),0);
});

test('gallery fallback prepares and improves a private image offline without touching the cloud',async t=>{
  const page=await mount(t,{viewport:{width:360,height:700},configured:false});
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{value:false});
    Object.defineProperty(window,'createImageBitmap',{value:undefined});
  });
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('button',{name:'Attach an image'}).waitFor();
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=24;canvas.height=16;
    const g=canvas.getContext('2d');
    g.fillStyle='rgb(54,54,54)';g.fillRect(0,0,24,16);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const input=drawer.locator('input[type=file]');
  await input.setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await drawer.getByText('Photo prepared on your device.').waitFor();
  await input.setInputFiles({name:'damaged.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
  await drawer.getByText('Could not prepare the image.',{exact:false}).waitFor();
  assert.equal(await drawer.getByText('Photo prepared on your device.').isVisible(),true);
  await drawer.getByRole('button',{name:'Improve lighting on device'}).click();
  const local=drawer.getByRole('img',{name:'Lighting-enhanced copy'});
  await local.waitFor();
  assert.ok(await local.evaluate(async img=>{
    await img.decode();
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    ctx.drawImage(img,0,0);
    return ctx.getImageData(0,0,1,1).data[0];
  })>65);
  assert.match(await drawer.getByRole('link',{name:'Download image'}).getAttribute('href'),/^data:image\/jpeg;base64,/);
  assert.equal(await drawer.getByRole('button',{name:'Create a similar image'}).isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>[requests.length,typeof variantPayload]),[0,'undefined']);
});

for(const truncated of [false,true]){
  const problem=truncated?'an incomplete HTML page':'a genuine network failure';
  test('the standalone launcher stays quiet and provides retry after '+problem,async t=>{
    const page=await mount(t,{viewport:{width:320,height:650}});
    let rejectShell,attempts=0;
    const refused=new Promise(resolve=>{rejectShell=resolve;});
    await page.route('https://cloud-bot.test/chat/',route=>route.fulfill({path:path.join(root,'chat/index.html')}));
    await page.route('https://cloud-bot.test/index.html',async route=>{
      const shell='<!doctype html><html><body><div id="wf-owner-activation-bootstrap">Shared shell ready</div>';
      if(++attempts===1){
        await refused;
        if(!truncated)return route.abort('internetdisconnected');
        return route.fulfill({contentType:'text/html',body:shell});
      }
      return route.fulfill({contentType:'text/html',body:shell+'</body></html>'});
    });
    await page.goto('https://cloud-bot.test/chat/',{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#state').textContent(),'');
    assert.equal(await page.locator('#retry').isVisible(),false);
    rejectShell();
    await page.locator('#retry').waitFor({state:'visible'});
    assert.equal(await page.getByText('Shared shell ready').count(),0);
    await page.locator('#retry').click();
    await page.getByText('Shared shell ready').waitFor();
    assert.equal(attempts,2);
  });
}

test('WOW device assistant never forwards private turns or drafts to the cloud, even after reconnect',async t=>{
  const page=await mount(t,{lang:'ar',viewport:{width:390,height:844},device:true,appShell:true});
  const drawer=page.locator('dialog.wf-chat-cloud'),ask=drawer.locator('.wf-chat-cloud-ask'),input=drawer.locator('textarea');
  const modes=drawer.locator('.wow-assistant-modes button');
  await page.locator('#trigger').click();
  assert.equal(await drawer.getAttribute('data-assistant-mode'),'device');
  assert.equal(await page.evaluate(()=>window.statusCalls||0),0);
  for(const [width,height] of [[320,568],[844,390],[768,960],[1366,760],[390,844]]){
    await page.setViewportSize({width,height});
    assert(await drawer.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
    assert(await drawer.locator('.wf-chat-cloud-conversation').evaluate(n=>n.clientHeight>45));
  }
  await page.context().setOffline(true);
  await input.fill('استخرج المهام\nأرسل عرض السعر\nراجع القياسات\nخاص-١٧');
  await ask.click();
  const reply=drawer.locator('[data-role=mark]');
  await reply.waitFor({timeout:4000});
  assert.match(await reply.innerText(),/أرسل عرض السعر/);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await input.fill('مسودة لا تخرج من الهاتف');
  await page.context().setOffline(false);
  await modes.last().click();
  assert.equal(await input.inputValue(),'');
  assert.equal(await reply.count(),0);
  await input.fill('cloud question');await ask.click();
  await reply.waitFor({timeout:4000});
  assert.deepEqual(await page.evaluate(()=>requests.map(r=>[r.message,r.history])),[['cloud question',[]]]);
  await input.fill('cloud draft');await modes.first().click();
  assert.equal(await input.inputValue(),'مسودة لا تخرج من الهاتف');
  assert.doesNotMatch(await drawer.innerText(),/cloud question|cloud draft/);
  await input.fill('حوّل ١٢٠ × ٦٠ سم');await ask.click();
  assert.match(await reply.last().innerText(),/1200 × 600/);
  await modes.last().click();
  assert.equal(await input.inputValue(),'cloud draft');
  await ask.click();
  await page.waitForFunction(()=>requests.length===2);
  assert.doesNotMatch(JSON.stringify(await page.evaluate(()=>requests)),/السعر|القياسات|مسودة|1200|حوّل/);
  await drawer.locator('.wf-chat-cloud-close').click();await page.locator('#trigger').click();
  assert.equal(await drawer.getAttribute('data-assistant-mode'),'device');
  assert.equal(await input.inputValue(),'');assert.equal(await reply.count(),0);
});
test('WOW device mode is usable after failed activation and ignores stale status on rapid mode changes',async t=>{
  const page=await mount(t,{lang:'en',device:true,configured:false,viewport:{width:320,height:568},reducedMotion:'reduce'});
  await page.locator('#trigger').click();
  const modes=page.locator('.wow-assistant-modes button');
  for(let i=0;i<3;i++){await modes.last().click();await modes.first().click();}
  const input=page.locator('.wf-chat-cloud-question textarea');
  await input.fill('Summarize this text\nWidget 156 delivery date: Monday.\n<img src=x onerror=alert(1)>');
  await page.locator('.wf-chat-cloud-ask').click();
  const answer=page.locator('[data-role=mark]');
  assert.match(await answer.innerText(),/Widget 156/);assert.equal(await answer.locator('img').count(),0);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await input.fill('Why is my camera off?');
  await page.evaluate(()=>{window.allowed=false;document.querySelector('.wf-chat-cloud-form').requestSubmit();});
  assert.equal(await answer.count(),1);
});
