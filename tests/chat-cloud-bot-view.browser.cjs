'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

async function mount(t,{viewport,lang='en',configured=true,microphone=false,voice=false,deviceSpeech=false,models,defaultModelKey,transcriptionVendor,webSearchConfigured=configured,reducedMotion='no-preference'}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,reducedMotion});
  await page.route('https://cloud-bot.test/**',route=>route.request().url().endsWith('/assets/mark-face.svg')?
    route.fulfill({path:path.join(root,'assets/mark-face.svg')}):route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="${lang}"${lang==='ar'?' dir="rtl" data-theme="dark"':''}><body><main id="host"><button id="trigger">Assistant</button></main></body></html>`}));
  await page.goto('https://cloud-bot.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/cloud-bot.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/cloud-bot-view.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,configured,microphone,voice,deviceSpeech,models,defaultModelKey,transcriptionVendor,webSearchConfigured})=>{
    Object.assign(window,{requests:[],transcriptions:[],failOnce:false,aborted:0,withheld:null,trackStops:0,allowed:true,currentLanguage:lang,
      playbackCalls:[],playbackStopped:0,copied:[]});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>copied.push(text)}});
    if(deviceSpeech){
      window.deviceVoices=[{voiceURI:'network-ar',lang:'ar-SY',localService:false,default:true},{voiceURI:'local-en',lang:'en-US',localService:true}];
      window.deviceReadings=[];window.deviceStops=0;window.deviceMute=false;
      const synthesis=new EventTarget();
      synthesis.getVoices=()=>deviceVoices;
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
    const host=document.querySelector('#host');
    window.panel=WFChatCloudBotView.create({
      host,language:()=>currentLanguage,allowed:()=>allowed,
      status:async()=>({provider:{configured,webSearchConfigured,transcriptionConfigured:microphone,voiceConfigured:voice,models,defaultModelKey,transcriptionVendor}}),
      reply:async(payload,signal)=>{
        requests.push(payload);
        signal.addEventListener('abort',()=>aborted++);
        if(failOnce){failOnce=false;throw Error('Temporary service error.');}
        if(payload.message==='hold')return new Promise(resolve=>{withheld=resolve;});
        return {answer:{text:'Answer <script>plain</script>',references:[
          {url:'https://example.com/sources',title:'Verified resource',startIndex:0,endIndex:6},
          {url:'http://example.com/old',title:'Unsecured source'},
          {url:'javascript:alert(1)',title:'Unsafe source'},
          {url:'https://u:p@example.com/source',title:'Credentials'}
        ],webSearched:payload.webSearch},...(voice&&payload.voiceReply?{speechCapability:'sealed-reply-fixture'}:{})};
      },
      speak:voice?(capability,{signal,onStart})=>{
        playbackCalls.push(capability);onStart();
        return new Promise(resolve=>signal.addEventListener('abort',()=>{playbackStopped++;resolve();},{once:true}));
      }:undefined,
      transcribe:async blob=>{transcriptions.push({type:blob.type,bytes:blob.size});return {text:'Transcribed question'};}
    });
    document.querySelector('#trigger').addEventListener('click',()=>panel.open());
  },{lang,configured,microphone,voice,deviceSpeech,models,defaultModelKey,transcriptionVendor,webSearchConfigured});
  return page;
}

test('daily questions use the separate drawer, per-turn web search, and safe citations',async t=>{
  const page=await mount(t,{viewport:{width:1250,height:900},reducedMotion:'reduce'});
  await page.locator('#trigger').focus();
  await page.keyboard.press('Control+i');
  const drawer=page.getByRole('dialog',{name:'Daily Life Assistant'});
  await drawer.waitFor();
  assert.equal(await drawer.evaluate(node=>getComputedStyle(node).animationName),'none');
  const rect=await drawer.boundingBox();
  assert.ok(rect.x>0&&rect.width<1250&&Math.abs(rect.x+rect.width-1250)<2);
  const input=drawer.getByRole('textbox',{name:'Your question'}),send=drawer.getByRole('button',{name:'Ask Mark'});
  const search=drawer.getByRole('checkbox',{name:'Search the web for this question'});
  await drawer.getByRole('button',{name:'Help me plan my day'}).click();
  assert.equal(await input.inputValue(),'Help me plan my day');
  assert.equal(await page.evaluate(()=>requests.length),0);
  await input.fill('First question');await send.click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await drawer.locator('script').count(),0);
  await input.fill('Check a website');await search.check();await send.click();
  await drawer.getByRole('link',{name:'Verified resource',exact:true}).waitFor();
  assert.equal(await drawer.getByRole('link').count(),2);
  assert.equal(await drawer.getByRole('link',{name:'Verified resource',exact:true}).getAttribute('rel'),'noopener noreferrer');
  assert.equal(await drawer.locator('.wf-chat-cloud-citation').getAttribute('href'),'https://example.com/sources');
  assert.equal(await search.isChecked(),false);
  assert.equal(await page.evaluate(()=>requests.some(item=>Object.hasOwn(item,'modelKey'))),false);
  assert.deepEqual(await page.evaluate(()=>requests.map(({message,webSearch,history})=>({message,webSearch,history}))),[
    {message:'First question',webSearch:false,history:[]},{message:'Check a website',webSearch:true,history:[]}
  ]);
  await input.fill('Follow-up');await send.click();
  await drawer.getByText('Answer <script>plain</script>').last().waitFor();
  assert.equal(await page.evaluate(()=>requests[2].history[2].text),'Check a website');
  await drawer.getByRole('button',{name:'Copy conversation'}).click();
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
  const drawer=page.getByRole('dialog',{name:'مساعد الحياة اليومية'});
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

test('the approved default model is selectable and changing models starts a fresh context boundary',async t=>{
  const page=await mount(t,{viewport:{width:390,height:844},lang:'ar',webSearchConfigured:false,defaultModelKey:'gemini-flash',models:[
    {key:'gemini-flash-lite',label:'Gemini Flash-Lite',vendor:'google'},
    {key:'gemini-flash',label:'Gemini Flash',vendor:'google'}
  ]});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),model=drawer.getByRole('combobox',{name:'النموذج السحابي'});
  const input=drawer.getByRole('textbox',{name:'سؤالك'}),send=drawer.getByRole('button',{name:'اسأل مارك'});
  await model.waitFor();
  assert.equal(await model.inputValue(),'gemini-flash');
  assert.match(await drawer.locator('#wf-chat-cloud-text-consent').innerText(),/Gemini Flash \(Google\)/);
  assert.equal(await drawer.getByRole('link',{name:'شروط Gemini API'}).count(),1);
  assert.equal(await drawer.getByRole('checkbox',{name:'ابحث على الإنترنت لهذا السؤال'}).isEnabled(),false);
  await input.fill('Flash question');await send.click();
  await drawer.getByText('Answer <script>plain</script>',{exact:true}).waitFor();
  await model.selectOption('gemini-flash-lite');
  assert.match(await drawer.locator('#wf-chat-cloud-text-consent').innerText(),/Gemini Flash-Lite \(Google\)/);
  await input.fill('Flash-Lite question');await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-cloud-message[data-role=mark]').length===2);
  await input.fill('Flash-Lite follow-up');await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-cloud-message[data-role=mark]').length===3);
  await model.selectOption('gemini-flash');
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
  await page.getByRole('dialog',{name:'مساعد الحياة اليومية'}).waitFor();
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
  const drawer=page.getByRole('dialog',{name:'مساعد الحياة اليومية'});
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  await drawer.getByRole('button',{name:'حوّل التسجيل إلى نص'}).click();
  const spoken=drawer.getByRole('checkbox',{name:'جهّز الرد بصوت مارك'});
  await drawer.getByText('أضيف نص التسجيل إلى حقل السؤال للمراجعة.').waitFor();
  assert.equal(await spoken.isChecked(),true);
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

test('the standalone launcher stays quiet and provides retry after a genuine network failure',async t=>{
  const page=await mount(t,{viewport:{width:320,height:650}});
  let rejectShell,attempts=0;
  const refused=new Promise(resolve=>{rejectShell=resolve;});
  await page.route('https://cloud-bot.test/chat/',route=>route.fulfill({path:path.join(root,'chat/index.html')}));
  await page.route('https://cloud-bot.test/index.html',async route=>{
    if(++attempts===1){await refused;await route.abort('internetdisconnected');return;}
    await route.fulfill({contentType:'text/html',body:'<!doctype html><div id="wf-owner-activation-bootstrap">Shared shell ready</div>'});
  });
  await page.goto('https://cloud-bot.test/chat/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#state').textContent(),'');
  assert.equal(await page.locator('#retry').isVisible(),false);
  rejectShell();
  await page.locator('#retry').click();
  await page.getByText('Shared shell ready').waitFor();
  assert.equal(attempts,2);
});
