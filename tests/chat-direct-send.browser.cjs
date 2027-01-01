'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {launch}=require('./fixtures/chat-reentry.cjs');

let browser;
before(async()=>{browser=await launch();});
after(async()=>{await browser?.close();});

// Exercise the real workspace without an offline outbox masking transport timing.
// A feed refresh can acknowledge a message before the POST returns.
async function mount(t){
  const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,reducedMotion:'reduce'});
  t.after(()=>page.close());
  page.setDefaultTimeout(8000);
  await page.route('https://direct.test/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html>
    <html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>.wf-chat-feed{max-height:260px;overflow:auto}button{min-width:44px;min-height:44px}svg{width:18px;height:18px}</style>
    <main id="mainContent"><section id="page-chat" class="page active"><div class="wf-ops-body"></div></section></main></html>`}));
  await page.goto('https://direct.test/');
  for(const script of ['files/core','chat/core','chat/voice-notes','chat/camera','chat/workspace'])
    await page.addScriptTag({path:path.join(__dirname,'../modules',script+'.js')});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),role:'owner'};
    const room={id:crypto.randomUUID(),kind:'team',name:'Workshop',unread:0};
    const own={roomId:room.id,authorId:me.id,author:'Me',createdAt:new Date().toISOString()};
    const messages=[{...own,id:'1',text:'Ready'}];
    window.testState={sent:[],files:[],prefs:{draft:'',draftRevision:'1',readId:'1'},feeds:0,mics:0};
    const s=testState;
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{}});
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio)s.mics++;
      return {getTracks:()=>[{stop(){}}]};
    };
    // Force an asynchronous final chunk, independent of the host's microphones and codecs.
    window.MediaRecorder=class {
      static isTypeSupported(type){return type.startsWith('audio/webm');}
      constructor(){this.mimeType='audio/webm';this.state='inactive';}
      start(){this.state='recording';}
      stop(){
        this.state='inactive';
        setTimeout(()=>{
          this.ondataavailable?.({data:new Blob(['fixture'],{type:this.mimeType})});
          this.onstop?.();
        },50);
      }
    };
    const api={getSession:()=>({currentAccount:me,workspaceId:'fixture',sessionVersion:1}),can:()=>true,
      async request(action,payload){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:[room]};
        if(action==='chat.members')return {members:[]};
        if(action==='chat.feed'){s.feeds++;return {messages:messages.slice(),prefs:{...s.prefs},readByPeer:'1'};}
        if(action==='chat.send'){
          s.sent.push(payload);
          const id=String(messages.length+1);
          messages.push({...own,id,text:payload.text,requestId:payload.requestId});
          if(s.sent.length===1)await new Promise(resolve=>s.finish=resolve);
          return {id};
        }
        if(action==='chat.sendFile'){
          s.files.push(payload);
          messages.push({...own,id:'3',text:payload.text,requestId:payload.requestId});
          return {id:'3'};
        }
        if(action==='chat.draft')return {saved:true,draftRevision:'2'};
        return {};
      }};
    window.chat=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'en',params:{roomId:room.id}});
  });
  await page.locator('[data-msg="1"]').waitFor();
  return {page,input:page.locator('.wf-chat-composer textarea'),button:page.locator('.wf-chat-primary-action')};
}

test('rapid taps before and just after a verified echo send once without starting the microphone',async t=>{
  const {page,input,button}=await mount(t);
  await input.fill('only once');
  await button.tap();
  await page.waitForFunction(()=>!!testState.finish);
  await button.tap();
  // Click synchronously when the echoed row appears so test load cannot outlast the double-tap interval.
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const tap=()=>{
      if(!document.querySelector('[data-msg="2"]'))return;
      observer.disconnect();
      clearTimeout(deadline);
      document.querySelector('.wf-chat-primary-action').click();
      resolve();
    };
    const observer=new MutationObserver(tap);
    const deadline=setTimeout(()=>{observer.disconnect();reject(Error('Verified echo did not render'));},8000);
    observer.observe(document.body,{childList:true,subtree:true});
    window.dispatchEvent(new Event('online'));
    tap();
  }));
  assert.equal(await input.inputValue(),'');
  await page.evaluate(()=>testState.finish());
  await page.waitForFunction(()=>testState.feeds>=3);
  assert.deepEqual(await page.evaluate(()=>testState.sent.map(p=>p.text)),['only once']);
  assert.equal(await page.evaluate(()=>testState.mics),0);
});

test('neither a verified echo nor a late send receipt clears the next draft',async t=>{
  const {page,input,button}=await mount(t);
  await input.fill('first draft');
  await button.tap();
  await page.waitForFunction(()=>!!testState.finish);
  await input.fill('newer draft');
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.locator('[data-msg="2"]').waitFor();
  assert.equal(await input.inputValue(),'newer draft');
  await page.evaluate(()=>testState.finish());
  await page.waitForFunction(()=>testState.feeds>=3);
  assert.equal(await input.inputValue(),'newer draft');
  assert.deepEqual(await page.evaluate(()=>testState.sent.map(p=>p.text)),['first draft']);
  assert.equal(await page.evaluate(()=>testState.mics),0);
});

test('a remote draft arriving while the microphone is held cannot be included in a voice message',async t=>{
  const {page,button,input}=await mount(t);
  // The primary action is shared with Send. Hold the active voice button
  // at its current center once the feed and foreground composer are ready.
  await page.bringToFront();
  await page.waitForFunction(()=>!document.hidden && testState.feeds>0);
  const mic=button.and(page.locator('.wf-chat-voice-trigger[data-action="voice"]:enabled'));
  // Let the first feed and fonts settle before pressing. No synthetic event
  // or retry: the first real pointer down must reach the live microphone.
  await page.evaluate(()=>document.fonts.ready);
  await mic.scrollIntoViewIfNeeded();
  await mic.hover();
  await page.waitForFunction(()=>{
    const el=document.querySelector('.wf-chat-primary-action.wf-chat-voice-trigger[data-action="voice"]:enabled');
    if(!el||document.hidden)return false;
    const {left,top,width,height}=el.getBoundingClientRect();
    return width>0&&height>0&&el.contains(document.elementFromPoint(left+width/2,top+height/2));
  });
  const box=await mic.boundingBox();
  assert.ok(box,'voice control has a visible hit area');
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.locator('.wf-chat-slide-hint').waitFor();
  assert.match(await page.locator('.wf-chat-held-info').innerText(),/Release to send/);
  const before=await page.evaluate(()=>{
    Object.assign(testState.prefs,{draft:'private unsent note',draftRevision:'2'});
    window.dispatchEvent(new Event('online'));
    return testState.feeds;
  });
  await page.waitForFunction(n=>testState.feeds>n,before);
  assert.equal(await input.inputValue(),'');
  await page.mouse.up();
  await page.waitForFunction(()=>testState.files.length>0);
  assert.deepEqual(await page.evaluate(()=>testState.files.map(p=>p.text)),['']);
  assert.equal(await page.evaluate(()=>testState.sent.length),0);
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value===testState.prefs.draft);
  assert.equal(await input.inputValue(),'private unsent note');
});

async function simulateCamera(page){
  await page.evaluate(()=>{
    const create=document.createElement.bind(document);
    document.createElement=(name,...args)=>{
      if(name!=='video')return create(name,...args);
      const preview=create('canvas');
      preview.width=preview.videoWidth=160;preview.height=preview.videoHeight=120;
      Object.defineProperty(preview,'srcObject',{set(stream){
        if(stream)queueMicrotask(()=>preview.dispatchEvent(new Event('loadeddata')));
      }});
      return preview;
    };
  });
}

test('opening the camera while a text is awaiting confirmation cannot send the same text as a caption',async t=>{
  const {page,button,input}=await mount(t);
  await simulateCamera(page);
  await input.fill('message in transit');
  await button.tap();
  await page.waitForFunction(()=>!!testState.finish);
  const camera=page.locator('.wf-chat-camera-trigger');
  await camera.evaluate(node=>node.click());
  assert.equal(await page.locator('.wf-chat-camera[open]').count(),0);
  assert.equal(await input.inputValue(),'message in transit');
  await page.evaluate(()=>testState.finish());
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='');
  await camera.click();
  await page.waitForSelector('.wf-chat-camera[data-stage=live]');
  await page.locator('[data-camera=shutter]').click();
  await page.waitForSelector('.wf-chat-camera[data-stage=review]');
  assert.equal(await page.locator('.wc-caption').inputValue(),'');
  await page.locator('[data-camera=use]').click();
  await page.waitForFunction(()=>testState.files.length>0);
  assert.deepEqual(await page.evaluate(()=>[...testState.sent,...testState.files].map(p=>p.text)),['message in transit','']);
});

test('holding Enter to take a photo cannot activate Send on the newly focused review button',async t=>{
  const {page}=await mount(t);
  await simulateCamera(page);
  await page.locator('.wf-chat-camera-trigger').click();
  await page.waitForSelector('.wf-chat-camera[data-stage=live]');
  await page.locator('[data-camera=shutter]').focus();
  await page.keyboard.down('Enter');
  await page.waitForSelector('.wf-chat-camera[data-stage=review]');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await page.locator('.wf-chat-camera[data-stage=review]').count(),1);
  assert.equal(await page.evaluate(()=>testState.files.length),0);
  await page.locator('[data-camera=use]').click();
  await page.waitForFunction(()=>testState.files.length===1);
});
