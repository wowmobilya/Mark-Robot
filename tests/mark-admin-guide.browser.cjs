'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
async function fixture(t,mode='local',lang='ar',width=360,engine=chromium,useAppDefault=false){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:740},hasTouch:true,serviceWorkers:'block',
    colorScheme:lang==='ar'?'dark':'light',reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(/^\/assets\/robot-voice-preview\/[a-z]+\.mp3$/.test(u.pathname))return r.fulfill({path:path.join(root,u.pathname)});
    if(u.pathname==='/platform/')return r.fulfill({contentType:'text/html',body:`<!doctype html>
      <html data-wf-mark-admin lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}" data-theme="${lang==='ar'?'dark':'light'}">
      <meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1">
      <style>dialog{width:min(34rem,calc(100% - 24px));box-sizing:border-box}</style>
      <body><main><div id=content><dialog class="ms-dialog mg-window"><button class="ms-close">×</button><div id=host class="mg-host"></div></dialog></div></main>`});
    if(/^\/assets\/mark-server-guide\/ar-[123]\.mp3$/.test(u.pathname)){
      if(mode==='corrupt'&&u.pathname.endsWith('ar-3.mp3'))return r.fulfill({body:'bad audio'});
      return r.fulfill({path:path.join(root,u.pathname)});
    }
    if(u.pathname==='/platform/admin-icon-180.png')return r.fulfill({path:path.join(root,'platform/admin-icon-180.png')});
    return r.abort();
  });
  await p.goto('https://markrobot.wowfurniture.com.tr/platform/');
  for(const file of ['ui-identity.css','platform/dashboard.css','platform/admin-controls.css','platform/assistant/panel.css','platform/assistant/guide-call.css'])
    await p.addStyleTag({path:path.join(root,file)});
  await p.addScriptTag({path:path.join(root,'platform/assistant/guide-call.js')});
  await p.addScriptTag({path:path.join(root,'mark-voice-profile.js')});
  if(mode==='ownerReal'){
    await p.evaluate(()=>{window.WFAndroidEdition={management:true};});
    await p.addStyleTag({path:path.join(root,'management/robot-drafts.css')});
    await p.addScriptTag({path:path.join(root,'management/robot-drafts.js')});
  }
  await p.evaluate(({mode,lang,useAppDefault})=>{
    // Existing installations can keep original-only answers regardless of the new default.
    if(!useAppDefault)localStorage.setItem('wow.guide.replyVoice.'+(mode.startsWith('owner')?'owner.temporary':'founder'),'original');
    if(mode==='adminDevice'||mode==='ownerDevice'){
      window.actions=[];
      window.WowRobotWatch={postMessage:kind=>{
        actions.push([kind,WFMarkGuideCall.watchAllowed(kind),WFMarkGuideCall.watchAllowed(kind)]);
        queueMicrotask(()=>WowRobotWatch.onmessage?.({data:kind==='output'?'opened':'posted'}));
      }};
    }
    const fake=window.fake={utterances:[],listens:[],sent:[],native:[],active:true,aborts:0,stops:0,online:true};
    Object.defineProperty(navigator,'onLine',{get:()=>fake.online});
    const fakeGlobal=(k,value)=>Object.defineProperty(window,k,{value,configurable:true});
    class Listen{
      start(){fake.listens.push(this);this.onstart();}
      abort(){fake.aborts++;this.onend();}
      say(transcript){this.onresult({results:[{isFinal:true,0:{transcript}}]});}
    }
    if(['local','greet','clips','corrupt','owner'].includes(mode))Listen.prototype.processLocally=false;
    if(['greet','clips','corrupt','owner'].includes(mode)){
      fake.clips=[];fake.closed=0;fake.halted=0;
      if(mode==='greet')window.WFMarkVoice={
        async adminClip(locale,key,signal){fake.clip=[locale,key];fake.warm=signal;return {key};},
        async audioBytes(clip,signal){if(signal===fake.warm&&clip.key==='idle')return new ArrayBuffer(12);}
      };
      fakeGlobal('AudioContext',class{
        async resume(){}
        async decodeAudioData(buffer){return buffer;}
        async close(){fake.closed++;}
        createGain(){return {gain:{},connect(){},disconnect(){}};}
        createAnalyser(){return {getByteTimeDomainData(data){fake.samples=(fake.samples||0)+1;data.fill(fake.level??128);}};}
        createBufferSource(){
          return fake.source={connect(){},disconnect(){},stop(){fake.halted++;},start(...args){fake.clips.push(args);}};
        }
      });
    }
    fakeGlobal('SpeechRecognition',mode==='text'?undefined:Listen);
    fakeGlobal('webkitSpeechRecognition',undefined);
    fakeGlobal('SpeechSynthesisUtterance',class{constructor(text){this.text=text;}});
    fakeGlobal('speechSynthesis',{
      getVoices:()=>[{lang,localService:true}],speak:u=>fake.utterances.push(u),
      cancel(){fake.stops++;fake.utterances.at(-1)?.onend();}
    });
    if(mode==='ownerDevice'||mode==='adminDevice')window.WowRobotCalls={postMessage(){}};
    if(['ownerDevice','adminDevice','native','ownerVoice'].includes(mode)){
      window.MarkAdminVoice={postMessage:value=>fake.native.push(JSON.parse(value))};
      fake.reply=(type,extra={},id=fake.native.at(-1).requestId)=>MarkAdminVoice.onmessage({data:JSON.stringify({type,...extra,requestId:id})});
    }
    if(mode.startsWith('owner'))document.body.append(document.querySelector('dialog'));
    fake.drafts=[];fake.removed=0;
    if(mode!=='ownerReal')window.WOWRobotDrafts={
      mount({host,language,draft,active}){
        if(!active())throw Error('inactive');
        const text=document.createElement('textarea');
        text.value=draft.text||'';text.className='fixture-edit';host.append(text);
        fake.drafts.push({language,draft,stopped:fake.native.at(-1)?.end});fake.isOpen=active;
        return {dispose(){fake.removed++;text.remove();}};
      }
    };
    document.querySelector('dialog').showModal();
    window.view=WFMarkGuide.mount({host:document.querySelector('#host'),mode:mode.startsWith('owner')?'owner':mode,language:lang,active:()=>fake.active,
      async ask(data,signal){
        fake.sent.push(data);fake.signal=signal;
        if(fake.speech&&data.voice)return {answer:'قياس',speech:fake.speech};
        if(fake.wait)return new Promise(resolve=>{fake.finish=resolve;});
        if(fake.unavailable)throw Error('internal service details');
        if(fake.draft)return {answer:'review',draft:fake.draft};
        if(data.question==='شرح المكالمات')return {answer:WFMarkGuide.callsText,clip:'calls'};
        return {answer:'<b>ok</b> '+data.question};
      },
      local:question=>'local '+question});
  },{mode,lang,useAppDefault});
  await p.evaluate(()=>document.fonts.ready);
  assert(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1));
  assert(await p.evaluate(()=>{
    const bounds=s=>document.querySelector(s).getBoundingClientRect(),a=bounds('.mg-call'),b=bounds('.ms-close');
    return (!a.width||a.right<=b.left||a.left>=b.right)&&bounds('dialog').height>=innerHeight-1&&bounds('.mg-form').bottom<=innerHeight+1;
  }));
  return p;
}
const action=(p,key)=>p.locator('[data-guide="'+key+'"]').tap();
const phase=(p,key)=>p.locator('[data-phase="'+key+'"]').waitFor();
test('two hands-free turns, written replies without synthetic speech, mute and stale callbacks',async t=>{
  const p=await fixture(t);
  assert.equal(await p.evaluate(()=>fake.listens.length),0);
  await action(p,'call');await phase(p,'listening');
  assert.equal(await p.evaluate(()=>fake.listens[0].processLocally),true);
  assert.equal(await p.evaluate(()=>document.querySelector('.mg-meter').getAnimations({subtree:true}).length),0);
  await p.evaluate(()=>fake.listens[0].say('أول'));await phase(p,'listening');
  assert.match(await p.locator('.mg-status').textContent(),/الرد مكتوب/);
  await p.evaluate(()=>fake.listens[1].say('ثاني'));await phase(p,'listening');
  assert.deepEqual(await p.evaluate(()=>fake.sent[1].history),[{question:'أول',answer:'<b>ok</b> أول'}]);
  assert.equal(await p.locator('.mg-answer b').count(),0);
  await action(p,'mute');await phase(p,'muted');
  await p.evaluate(()=>fake.listens[2].say('stale'));
  assert.equal(await p.evaluate(()=>fake.sent.length),2);
  await action(p,'audio');await action(p,'mute');await phase(p,'listening');
  await p.evaluate(()=>fake.listens[3].say('ثالث'));await p.locator('.mg-answer').nth(2).waitFor();
  await phase(p,'listening');assert.equal(await p.evaluate(()=>fake.utterances.length),0);
  await action(p,'end');await phase(p,'ended');
  assert.equal(await p.evaluate(()=>fake.aborts),5);
});
test('provider requires explicit per-call consent and denial stays on text',async t=>{
  const p=await fixture(t,'provider','en',810);
  await action(p,'call');await action(p,'cancel');
  assert.equal(await p.evaluate(()=>fake.listens.length),0);
  await action(p,'call');await action(p,'allow');await phase(p,'listening');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await phase(p,'ended');
  await action(p,'call');await p.locator('.mg-consent').waitFor();
  assert.equal(await p.evaluate(()=>fake.listens.length),1);
  await action(p,'allow');await p.evaluate(()=>fake.listens.at(-1).onerror({error:'not-allowed'}));await phase(p,'denied');
});
test('native request fencing, offline recognition fallback, no device speech and stop',async t=>{
  const p=await fixture(t,'native','tr',390);
  await action(p,'call');
  assert.equal(await p.evaluate(()=>fake.native[0].action),'listen');
  await p.evaluate(()=>fake.reply('error',{code:'unsupported'}));
  await action(p,'allow');
  assert.equal(await p.evaluate(()=>fake.native.at(-1).action),'listenPhone');
  await p.evaluate(()=>{fake.reply('listening');fake.reply('transcript',{text:'Eski'},fake.native[0].requestId);fake.reply('transcript',{text:'Yeni'});});
  await p.waitForFunction(()=>fake.native.filter(x=>x.action==='listenPhone').length===2);
  assert.equal(await p.locator('.mg-answer').textContent(),'<b>ok</b> Yeni');
  assert.equal(await p.evaluate(()=>fake.native.some(x=>x.action==='speak')),false);
  await p.evaluate(()=>{fake.reply('listening');fake.active=false;});
  await p.locator('.mg-guide').waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>fake.native.at(-1).end),true);
});
test('close while waiting aborts the reply and never speaks after disposal',async t=>{
  const p=await fixture(t,'local','fr',1280);
  await action(p,'call');await p.evaluate(()=>{fake.wait=true;fake.listens[0].say('question');});await phase(p,'thinking');
  await p.evaluate(()=>document.querySelector('dialog').close());
  await p.locator('.mg-guide').waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>fake.signal.aborted),true);
  await p.evaluate(()=>fake.finish({answer:'late'}));
  assert.equal(await p.evaluate(()=>fake.utterances.length),0);
});
test('no microphone, text keyboard, offline local answers and service fallback',async t=>{
  const p=await fixture(t,'text','ru',320,webkit);
  assert.equal(await p.locator('.mg-call').isVisible(),false);
  const input=p.locator('.mg-input');
  await p.evaluate(()=>fake.online=false);await input.fill('вопрос');await input.press('Enter');
  assert.match(await p.locator('.mg-answer').textContent(),/local вопрос/);
  assert.equal(await p.evaluate(()=>fake.sent.length),0);
  await p.evaluate(()=>{fake.online=true;fake.unavailable=true;});await input.fill('второй');await action(p,'send');
  assert.match(await p.locator('.mg-answer').last().textContent(),/local второй/);
  assert.deepEqual(await p.evaluate(()=>fake.sent[0].history),[]);
  assert.equal(await p.evaluate(()=>fake.utterances.length),0);
});
test('Arabic greeting plays the verified prefix once per call and stops on mute, end and disposal',async t=>{
  const p=await fixture(t,'greet','ar');
  assert.deepEqual(await p.evaluate(()=>[fake.clip,fake.clips]),[['ar','idle'],[]]);
  await action(p,'call');await phase(p,'speaking');
  assert.deepEqual(await p.evaluate(()=>fake.clips),[[0,0,0.73]]);
  assert.equal(await p.evaluate(()=>fake.samples||0),0);
  assert.equal(await p.evaluate(()=>fake.listens.length),0);
  await p.evaluate(()=>fake.source.onended());await phase(p,'listening');
  await action(p,'end');await action(p,'call');await action(p,'mute');await phase(p,'muted');
  await action(p,'mute');await phase(p,'listening');await action(p,'end');
  await action(p,'call');await phase(p,'speaking');await action(p,'end');
  await action(p,'call');await phase(p,'speaking');await p.evaluate(()=>view.dispose());
  assert.deepEqual(await p.evaluate(()=>[fake.clips.length,fake.closed,fake.halted,fake.warm.aborted]),[4,4,4,true]);
});
test('hidden page stops microphone and ignores stale transcripts',async t=>{
  const p=await fixture(t);
  await action(p,'call');await phase(p,'listening');
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true});
    document.dispatchEvent(new Event('visibilitychange'));fake.listens[0].say('stale');
  });
  assert.deepEqual(await p.evaluate(()=>[fake.aborts,fake.sent.length]),[1,0]);
});
test('only pinned Arabic call recordings play with matching text, interrupt and disable work',async t=>{
  const p=await fixture(t,'clips');
  await action(p,'call');await phase(p,'listening');
  await p.evaluate(()=>fake.listens.at(-1).say('شرح المكالمات'));await phase(p,'speaking');
  const metadata=require('../assets/mark-server-guide/metadata.json');
  assert.equal(await p.locator('.mg-answer').textContent(),metadata.clips.map(c=>c.script).join('\n'));
  await p.evaluate(()=>{fake.source.onended();fake.source.onended();fake.source.onended();});
  await phase(p,'listening');
  assert.deepEqual(await p.evaluate(()=>fake.clips),[[0],[0],[0]]);
  await p.evaluate(()=>fake.listens.at(-1).say('شرح المكالمات'));await phase(p,'speaking');
  await action(p,'stop');await phase(p,'listening');
  await action(p,'audio');
  await p.evaluate(()=>fake.listens.at(-1).say('شرح المكالمات'));await phase(p,'listening');
  assert.deepEqual(await p.evaluate(()=>[fake.clips.length,fake.utterances.length]),[4,0]);
});
test('a mismatched file blocks the whole recording and falls back to written text',async t=>{
  const p=await fixture(t,'corrupt');await action(p,'call');await phase(p,'listening');
  await p.evaluate(()=>fake.listens.at(-1).say('شرح المكالمات'));await phase(p,'listening');
  assert.deepEqual(await p.evaluate(()=>[fake.clips.length,fake.utterances.length]),[0,0]);
  assert.match(await p.locator('.mg-status').textContent(),/الرد مكتوب/);
});
test('voice amplitude drives the original face only during playback and stops on reduced motion or interruption',async t=>{
  const p=await fixture(t,'greet','ar',320);
  await p.emulateMedia({reducedMotion:'no-preference'});
  const smile=await p.locator('.mg-mouth').getAttribute('d');
  await p.evaluate(()=>fake.level=151);await action(p,'call');
  await p.waitForFunction(s=>document.querySelector('.mg-mouth').getAttribute('d')!==s,smile);
  await p.evaluate(()=>fake.level=128);
  await p.waitForFunction(s=>document.querySelector('.mg-mouth').getAttribute('d')===s,smile);
  await p.evaluate(()=>fake.level=150);
  await p.waitForFunction(s=>document.querySelector('.mg-mouth').getAttribute('d')!==s,smile);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(s=>document.querySelector('.mg-mouth').getAttribute('d')===s,smile);
  const count=await p.evaluate(()=>fake.samples);
  await action(p,'stop');await phase(p,'listening');
  await p.evaluate(()=>fake.listens.at(-1).say('سؤال'));await phase(p,'listening');
  assert.equal(await p.evaluate(()=>fake.samples),count);
  assert.equal(await p.locator('.mg-mouth').getAttribute('d'),smile);
  await p.setViewportSize({width:320,height:360});
  await p.waitForFunction(()=>document.querySelector('.mg-form').getBoundingClientRect().bottom<=innerHeight+1);
  assert(await p.locator('.mg-input').isVisible());
});
test('management uses its independent full-screen host and never plays admin answers',async t=>{
  const p=await fixture(t,'owner');
  assert.equal(await p.locator('.mg-name strong').textContent(),'واو ربوت');
  await action(p,'call');await phase(p,'listening');
  await p.evaluate(()=>fake.listens.at(-1).say('شرح المكالمات'));await phase(p,'listening');
  assert.deepEqual(await p.evaluate(()=>fake.clips),[]);
});
test('first native permission sheet may cover the webview, hidden transcripts never submit',async t=>{
  const p=await fixture(t,'native');
  await action(p,'call');
  assert(await p.evaluate(()=>view.awaitingPermission()));
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true});
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'));
  });
  assert(await p.evaluate(()=>view.awaitingPermission()));
  await p.evaluate(()=>fake.reply('transcript',{text:'hidden'}));
  assert.deepEqual(await p.evaluate(()=>[view.awaitingPermission(),fake.sent.length,fake.native.at(-1).end]),[false,0,true]);
});
test('owner quick drafts are local, editable offline and preserve composer text and transcript',async t=>{
  const p=await fixture(t,'owner','ar',320);
  const input=p.locator('.mg-input');
  await input.fill('سؤال سابق');await input.press('Enter');await p.locator('.mg-answer').waitFor();
  await p.evaluate(()=>fake.online=false);
  assert.equal(await p.locator('.mg-proforma').isVisible(),false);
  await action(p,'quick');assert.equal(await p.locator('.mg-choices button').count(),4);
  await p.keyboard.press('Escape');assert.equal(await p.locator('.mg-proforma').isVisible(),false);
  await input.fill('نص لم يُرسل');await action(p,'quick');await action(p,'proforma');
  await p.locator('.fixture-edit').fill('draft content');
  assert.equal(await input.isVisible(),false);
  assert.equal(await p.locator('.mg-log .mg-answer').count(),1);
  assert.deepEqual(await p.evaluate(()=>[fake.sent.length,fake.drafts[0].draft.kind,fake.isOpen()]),[1,'proforma',true]);
  await p.keyboard.press('Escape');await p.locator('.mg-review').waitFor({state:'detached'});
  assert.equal(await input.inputValue(),'نص لم يُرسل');
  assert.equal(await p.evaluate(()=>fake.isOpen()),false);
  await action(p,'quick');await action(p,'employee');assert.equal(await p.locator('.fixture-edit').inputValue(),'');
  await action(p,'dismiss');
  assert.deepEqual(await p.evaluate(()=>[fake.sent.length,fake.drafts[1].draft.kind,fake.removed]),[1,'message',2]);
  assert.equal(await p.locator('.mg-log .mg-answer').count(),1);
});
test('voice draft stops native input before mounting, never sends edits or draft turn as history',async t=>{
  const p=await fixture(t,'ownerVoice','tr',390);
  await action(p,'call');
  await p.evaluate(()=>{
    fake.draft={kind:'message',text:'private message'};fake.reply('listening');fake.reply('transcript',{text:'private prompt'});
  });
  const editor=p.locator('.fixture-edit');await editor.waitFor();
  assert.equal(await editor.inputValue(),'private message');
  assert.equal(await p.evaluate(()=>fake.drafts[0].stopped),true);
  await editor.fill('private revision');await editor.press('Enter');
  assert.equal(await p.evaluate(()=>fake.sent.length),1);
  await action(p,'dismiss');await p.evaluate(()=>fake.draft=null);
  const input=p.locator('.mg-input');await input.fill('separate help');await input.press('Enter');
  await p.locator('.mg-answer').nth(1).waitFor();
  assert.deepEqual(await p.evaluate(()=>fake.sent[1].history),[]);
  assert.equal(await p.evaluate(()=>fake.native.filter(x=>x.action==='listen').length),1);
  await action(p,'quick');await action(p,'employee');await p.evaluate(()=>fake.active=false);
  await p.locator('.mg-guide').waitFor({state:'detached'});
  assert.deepEqual(await p.evaluate(()=>[fake.removed,fake.isOpen()]),[2,false]);
});
test('owner drafts reject unknown kinds and remain inaccessible in admin mode',async t=>{
  for(const mode of ['local','owner']){
    const p=await fixture(t,mode,'en',810);
    if(mode==='local')assert.equal(await p.locator('.mg-shortcuts').count(),0);
    await p.evaluate(mode=>fake.draft={kind:mode==='owner'?'other':'message',text:'private'},mode);
    await p.locator('.mg-input').fill('question');await p.locator('.mg-input').press('Enter');
    await phase(p,mode==='owner'?'draftError':'ready');
    assert.equal(await p.evaluate(()=>fake.drafts.length),0);
    assert(!await p.locator('.mg-guide').innerText().then(text=>text.includes('private')));
  }
});
test('real owner editor is scrollable at 320px, shows no saved text after dismissal',async t=>{
  const p=await fixture(t,'ownerReal','ar',320);
  await p.setViewportSize({width:320,height:436});
  await action(p,'quick');await action(p,'proforma');
  const field=key=>p.locator('[data-draft-field="'+key+'"]');
  await field('recipient').fill('عميل');
  await field('currency').selectOption('USD');
  await field('name').fill('طاولة');await field('qty').fill('2');await field('price').fill('25');
  await p.locator('[data-draft-total]').scrollIntoViewIfNeeded();
  assert(await p.locator('.mg-stage').evaluate(el=>el.scrollTop>0&&el.scrollWidth<=el.clientWidth+1));
  await action(p,'dismiss');
  assert.equal(await p.locator('.mg-draft').count(),0);
  await p.evaluate(()=>fake.draft={kind:'message',recipient:'عميل جديد',text:'نص للتحرير'});
  const input=p.locator('.mg-input');await input.fill('اقترح رسالة');await input.press('Enter');
  await field('text').waitFor();
  assert.equal(await field('text').inputValue(),'نص للتحرير');
  await field('text').fill('تغيير خاص');await action(p,'dismiss');
  await action(p,'quick');await action(p,'employee');assert.equal(await field('text').inputValue(),'');
  assert.equal(await p.evaluate(()=>fake.sent.length),1);
});

test('only a native-approved call survives screen lock, end and stale callbacks are fenced',async t=>{
  const p=await fixture(t,'ownerVoice','tr',390);
  await p.evaluate(()=>window.WowRobotCalls={postMessage(){}});
  await action(p,'call');
  const begin=await p.evaluate(()=>fake.native[0]);
  assert.equal(begin.action,'begin');
  assert.deepEqual(await p.evaluate(key=>[view.awaitingPermission(),WFMarkGuide.callActive(key),WFMarkGuide.callActive('stale'),fake.native.length],begin.requestId),[true,true,false,1]);
  await p.evaluate(key=>{
    window.dispatchEvent(new Event('blur'));
    fake.reply('begun',{background:true},key);
    fake.reply('begun',{background:true},key);
    fake.reply('listening');
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'));
    fake.reply('transcript',{text:'active turn'});
  },begin.requestId);
  await p.waitForFunction(()=>fake.native.filter(x=>x.action==='listen').length===2);
  assert.deepEqual(await p.evaluate(key=>[fake.sent.length,view.allowBackground(),WFMarkGuide.callActive(key)],begin.requestId),[1,true,true]);
  await p.evaluate(key=>{
    const turn=fake.native.at(-1).requestId;
    fake.reply('ended',{},key);fake.reply('transcript',{text:'late'},turn);fake.reply('begun',{background:true},key);
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
  },begin.requestId);
  assert.deepEqual(await p.evaluate(key=>[fake.sent.length,view.allowBackground(),WFMarkGuide.callActive(key),fake.native.at(-1).end],begin.requestId),[1,false,false,true]);
  await action(p,'call');
  await p.evaluate(old=>{fake.reply('begun',{background:true},old);fake.reply('begun',{background:false});fake.reply('listening');Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));},begin.requestId);
  assert.equal(await p.evaluate(()=>fake.native.at(-1).end),true);
});
test('background draft releases the mic, waits for return and opens once',async t=>{
  const p=await fixture(t,'ownerVoice','tr',390);
  await p.evaluate(()=>window.WowRobotCalls={postMessage(){}});
  await action(p,'call');
  await p.evaluate(()=>{
    fake.reply('begun',{background:true});fake.reply('listening');
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    fake.draft={kind:'message',text:'visible on return'};fake.reply('transcript',{text:'private'});
  });
  await p.waitForFunction(()=>fake.native.at(-1).end);
  assert.deepEqual(await p.evaluate(()=>[fake.drafts.length,view.allowBackground()]),[0,false]);
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await p.locator('.fixture-edit').inputValue(),'visible on return');
  assert.equal(await p.evaluate(()=>fake.drafts.length),1);
});
test('chime only on a completed answer and switch off without another submission',async t=>{
  const p=await fixture(t,'ownerVoice','ar',390);
  await p.evaluate(()=>{
    fake.tones=0;
    AudioContext.prototype.createOscillator=new Proxy(AudioContext.prototype.createOscillator,{apply(fn,obj,args){fake.tones++;return Reflect.apply(fn,obj,args);}});
  });
  const send=async text=>{await p.locator('.mg-input').fill(text);await action(p,'send');};
  await send('test');assert.equal(await p.evaluate(()=>fake.tones),2);
  await action(p,'tone');await send('again');
  assert.deepEqual(await p.evaluate(()=>[fake.tones,fake.sent.length]),[2,2]);
});

for(const mode of ['ownerDevice','adminDevice'])test('Spoken replies wait for explicit selection and completion '+mode,async t=>{
  const p=await fixture(t,mode,'ar',320);
  assert.equal(await p.locator('.mg-name strong').textContent(),mode==='ownerDevice'?'واو ربوت':'مارك ربوت');
  await action(p,'info');
  const phone=p.locator('[data-sound=device]');
  assert.equal(await phone.getAttribute('aria-pressed'),'false');
  await phone.click();
  assert.equal(await phone.getAttribute('aria-pressed'),'true');
  assert(await p.evaluate(()=>document.querySelector('.mg-guide').scrollWidth<=innerWidth+1));
  await action(p,'call');
  await p.evaluate(()=>{fake.reply('begun',{background:true,speakLocal:true});fake.reply('listening');fake.reply('transcript',{text:'سؤال'});});
  await phase(p,'speaking');
  const first=await p.evaluate(()=>fake.native.at(-1));
  assert.equal(first.action,'speakLocal');assert.match(first.text,/سؤال/);
  assert.equal(await p.evaluate(()=>fake.sent[0].voice),undefined);
  await p.evaluate(()=>fake.reply('speaking'));
  assert.equal(await p.locator('.mg-guide').getAttribute('data-local-voice'),'active');
  await action(p,'mute');
  assert.equal(await p.evaluate(()=>fake.native.at(-1).action),'speakLocal');
  await p.evaluate(()=>fake.reply('spoken'));
  await phase(p,'muted');
  await action(p,'mute');
  await p.waitForFunction(()=>fake.native.filter(c=>c.action==='listen').length===2);
  await p.evaluate(old=>{fake.reply('spoken',{},old);fake.reply('listening');fake.reply('transcript',{text:'متابعة'});},first.requestId);
  await phase(p,'speaking');
  assert.equal(await p.evaluate(()=>fake.sent[1].history[0].question),'سؤال');
  await p.evaluate(()=>fake.reply('speechUnavailable'));
  await p.waitForFunction(()=>fake.native.filter(c=>c.action==='listen').length===3);
  await p.evaluate(()=>fake.reply('listening'));
  assert.match(await p.locator('.mg-status').first().textContent(),/تعذّر/);
  await p.evaluate(()=>fake.reply('transcript',{text:'التالي'}));await phase(p,'speaking');
  const id=await p.evaluate(()=>fake.native.at(-1).requestId);
  await action(p,'end');await p.evaluate(id=>fake.reply('spoken',{},id),id);
  assert.equal(await p.evaluate(()=>fake.native.at(-1).end),true);
});

for(const mode of ['adminDevice','ownerDevice'])test('Generated Arabic voice plays a real MP3 before listening again '+mode,async t=>{
  const p=await fixture(t,mode,'ar',360,chromium,true);
  await p.addScriptTag({path:path.join(root,'voice-loudness.js')});
  const sample=require('node:fs').readFileSync(path.join(root,'assets/robot-voice-preview/verse.mp3'));
  await p.evaluate(mp3=>{
    fake.speech=mp3;
    const start=AudioBufferSourceNode.prototype.start;
    fake.sources=[];
    AudioBufferSourceNode.prototype.start=function(...args){fake.sources.push(this.buffer.duration);return start.apply(this,args);};
  },sample.toString('base64'));
  await action(p,'info');assert.equal(await p.locator('[data-sound=verse]').getAttribute('aria-pressed'),'true');await action(p,'listenSample');
  await p.waitForFunction(()=>fake.sources.length===1);
  assert.equal(await p.evaluate(()=>fake.sent.length),0);
  await action(p,'info');await action(p,'call');
  await p.evaluate(()=>{fake.reply('begun',{background:true,speakLocal:true});fake.reply('listening');fake.reply('transcript',{text:'سؤال'});});
  await phase(p,'speaking');
  await p.waitForFunction(()=>fake.sources.length===2);
  assert.equal(await p.evaluate(()=>fake.sent[0].voice),'verse');
  assert(await p.evaluate(()=>fake.sources.every(n=>n>4)&&fake.native.filter(c=>c.action==='listen').length===1));
  await p.waitForFunction(()=>fake.native.filter(c=>c.action==='listen').length===2,null,{timeout:16000});
  await p.evaluate(()=>{fake.reply('listening');fake.reply('transcript',{text:'توقف'});});
  await phase(p,'speaking');await action(p,'end');await phase(p,'ended');
  assert(await p.evaluate(()=>fake.native.at(-1).end&&!fake.utterances.length));
});

test('Widget activates only one native call, never on a draft or after closing',async t=>{
  const p=await fixture(t,'adminDevice');
  assert.equal(await p.evaluate(()=>WFMarkGuideCall.startTypingFromWidget()&&document.activeElement.matches('.mg-input')),true);
  await p.locator('.mg-input').fill('keep this');
  const talk=()=>p.evaluate(()=>WFMarkGuideCall.startFromWidget());
  assert.ok(await talk());
  assert.equal(await p.evaluate(()=>fake.native.length),0);
  await p.locator('.mg-input').fill('');
  assert.ok(await talk());assert.ok(await talk());
  assert.deepEqual(await p.evaluate(()=>fake.native.map(x=>x.action)),['begin']);
  await p.evaluate(()=>view.dispose());assert.equal(await talk(),false);
});

for(const mode of ['adminDevice','ownerDevice'])test('Watch alerts require a scoped one-shot event, audio picker is separate '+mode,async t=>{
  const p=await fixture(t,mode,'ar',320);
  assert.equal(await p.evaluate(()=>WFMarkGuideCall.watchAllowed('ready')),false);
  await action(p,'info');
  await p.locator('[data-device=watch]').tap();
  await p.locator('[data-device=test]').tap();
  await p.locator('[data-device=output]').tap();
  assert.deepEqual(await p.evaluate(()=>actions),[['test',true,false],['output',true,false]]);
  await action(p,'info');
  await p.evaluate(()=>fake.wait=true);
  await p.locator('.mg-input').fill('example private message');await action(p,'send');
  await p.waitForFunction(()=>fake.finish!==undefined);
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
    fake.finish({answer:'private answer'});
  });
  await p.waitForFunction(()=>actions.length===3,null,{timeout:3000});
  assert.deepEqual(await p.evaluate(()=>actions.at(-1)),['ready',true,false]);
  assert.equal(await p.evaluate(()=>fake.native.some(x=>x.action==='begin')),false);
  await p.evaluate(()=>view.dispose());
  assert.equal(await p.evaluate(()=>WFMarkGuideCall.watchAllowed('test')),false);
});

for(const mode of ['native','ownerVoice'])test('Standalone hang-up commands release the active call locally, including in background '+mode,async t=>{
  const p=await fixture(t,mode,'ar',390);
  await p.evaluate(()=>window.WowRobotCalls={postMessage(){}});
  for(const text of ['سكّر','لو سمحت أغلق المكالمة','أغلق!','يا واو ربوت سكر الخط','Hang up','Kapat']){
    await action(p,'call');
    await p.evaluate(text=>{
      fake.reply('begun',{background:true});fake.reply('listening');
      Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));
      const id=fake.native.at(-1).requestId;
      fake.reply('transcript',{text});fake.reply('transcript',{text:'late'},id);
      delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
    },text);
    await phase(p,'ended');
    assert.deepEqual(await p.evaluate(()=>[fake.sent.length,fake.native.at(-1).end,view.allowBackground()]),[0,true,false]);
  }
  await action(p,'call');
  await p.evaluate(()=>{fake.reply('begun',{background:true});fake.reply('listening');fake.reply('transcript',{text:'اكتب للموظف سكّر الباب'});});
  assert.equal(await p.evaluate(()=>fake.sent[0].question),'اكتب للموظف سكّر الباب');
});
