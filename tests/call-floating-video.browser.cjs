const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const playwright=require('playwright');

const engine=process.env.BROWSER_ENGINE||'chromium';
const repo=path.resolve(__dirname,'..');

async function startFixture(t,native=true){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{})});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:native?'reduce':'no-preference'});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 t.after(()=>assert.deepEqual(errors,[]));
 // Intercept the whole native origin. No account, permission prompt, signaling or network access.
 const url='https://markrobot.wowfurniture.com.tr/';
 await page.route('**/*',route=>route.request().url()===url?route.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app data-wf-account-state="ready"><body><main><button id="start">Start fixture</button><section id="room"><div id="feed"></div></section></main></body></html>'}):route.abort());
 await page.goto(url);
 for(const file of ['chat/brand.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(repo,file)});
 for(const file of ['modules/chat/core.js','modules/chat/call-ui.js'])await page.addScriptTag({path:path.join(repo,file)});
 await page.evaluate(native=>{
  const f=window.fixture={captures:0,starts:0,stops:0};
  // WebKit on Windows has no media stack. Keep layout and pointer events native there.
  f.synthetic=!(window.AudioContext&&HTMLCanvasElement.prototype.captureStream);
  if(f.synthetic){
   const attached=new WeakMap();
   Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,get(){return attached.get(this)||null;},set(value){attached.set(this,value);}});
   HTMLMediaElement.prototype.play=async()=>{};
   window.RTCPeerConnection ||= class {};
   window.MediaStream=class extends EventTarget{
    constructor(tracks){super();this.tracks=tracks;}
    getTracks(){return this.tracks.slice();}
    getVideoTracks(){return this.tracks.filter(t=>t.kind==='video');}
    getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio');}
   };
  }
  if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:new EventTarget()});
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{f.captures++;throw Error('Unexpected capture');}});
  function stream(){
   if(f.synthetic){
    const tracks=['audio','video'].map(kind=>Object.assign(new EventTarget(),{id:crypto.randomUUID(),kind,readyState:'live',enabled:true,muted:false,getSettings:()=>({}),stop(){this.readyState='ended';}}));
    return new MediaStream(tracks);
   }
   const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
   canvas.width=240;canvas.height=320;f.canvas=canvas;
   let n=0;
   setInterval(()=>{context.fillStyle=n++%2?'#227799':'#114466';context.fillRect(0,0,canvas.width,canvas.height);},50);
   const result=canvas.captureStream(20);
   result.addTrack(f.audioContext.createMediaStreamDestination().stream.getAudioTracks()[0]);
   return result;
  }
  if(native)window.MarkCallAudioPort={postMessage(message){
   const {id}=JSON.parse(message);
   this.onmessage({data:JSON.stringify({id,value:{status:'handled',ready:true}})});
  }};
  else{
   // A controlled browser API tests rejections and late completions without opening an OS window.
   document.documentElement.lang='en';document.documentElement.dir='ltr';
   Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{value:undefined});
   Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{value:async()=>[]});
   Object.defineProperty(navigator,'mediaSession',{value:{setActionHandler(action,handler){if(action==='enterpictureinpicture')f.auto=handler;}}});
   Object.defineProperty(document,'pictureInPictureEnabled',{value:true});
   Object.defineProperty(document,'pictureInPictureElement',{get:()=>f.current||null});
   document.exitPictureInPicture=async()=>{f.current=null;};
   HTMLVideoElement.prototype.requestPictureInPicture=async function(){
    if(f.reject)throw new DOMException('Denied','NotAllowedError');
    if(f.defer)await new Promise(resolve=>{f.complete=resolve;});
    f.current=this;
   };
  }
  const me=crypto.randomUUID(),peer=crypto.randomUUID();
  const session={authenticated:true,userId:me,workspaceId:crypto.randomUUID(),authGeneration:1,sessionVersion:1};
  window.WFCallManager={create(options){
   f.starts++;f.callbacks=options;
   return {poll:async()=>{},selectRoom:async()=>{},stop(){f.stops++;}};
  }};
  document.querySelector('#start').onclick=()=>{
   if(!f.synthetic)f.audioContext=new AudioContext();
   f.local=stream();f.remote=stream();
   f.tracks=[...f.local.getTracks(),...f.remote.getTracks()];
   f.view=WFChatCallUI.mount({container:document.body,api:{can:()=>true,getSession:()=>session}});
   f.detach=f.view.attach(document.querySelector('#room'),document.querySelector('#feed'));
   f.state={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'video',status:'active',
    expiresAt:new Date(Date.now()+60000).toISOString(),participants:[{id:me,status:'joined'},{id:peer,status:'joined',name:'Caller'}]},
    connected:true,localStream:f.local,localCamera:'on',remoteCameras:{[peer]:'on'}};
   f.camera=enabled=>{
    for(const s of [f.local,f.remote])s.getVideoTracks()[0].enabled=enabled;
    f.state.localCamera=f.state.remoteCameras[peer]=enabled?'on':'off';
    f.callbacks.onState(f.state);
   };
   f.callbacks.onState(f.state);
   f.callbacks.onRemote(peer,f.remote);
   f.audio=document.querySelector('.wf-calling-videos audio');
  };
 },native);
 await page.locator('#start').click();
 if(!native){
  await page.locator('[data-call-control="output"]').click();
  await page.locator('[data-call-output-confirm]').click();
 }
 await page.waitForFunction(()=>fixture.audio&&!fixture.audio.muted&&(fixture.synthetic||!fixture.audio.paused));
 if(await page.evaluate(()=>fixture.synthetic))t.diagnostic('Synthetic media only. Real DOM, controls and hit testing.');
 return page;
}

async function assertPlayback(page,video){
 assert.ok(await video.isVisible(),'video visible');
 assert.ok(await video.evaluate(node=>{
  const f=window.fixture;
  return node.srcObject?.getVideoTracks()[0]===f.remote.getVideoTracks()[0]&&node.muted&&
   f.audio.isConnected&&f.audio.srcObject===f.remote&&!f.audio.muted&&
   document.querySelectorAll('audio').length===1&&f.starts===1&&!f.stops&&!f.captures&&
   f.tracks.every(track=>track.enabled&&track.readyState==='live');
 }),'same peer picture, one audio renderer, original live tracks and manager');
 if(await page.evaluate(()=>!fixture.synthetic)){
  const before=await video.evaluate(node=>({picture:node.currentTime,sound:fixture.audio.currentTime}));
  await page.waitForFunction(({node,before})=>node.videoWidth>0&&!node.paused&&node.currentTime>before.picture&&
   !fixture.audio.paused&&fixture.audio.currentTime>before.sound,{node:await video.elementHandle(),before});
 }
}

test('active video stays draggable between chats, restores and protects the workspace in Android PiP',async t=>{
 const page=await startFixture(t);
 const panel=page.locator('dialog.wf-calling-panel'),full=panel.locator('.wf-calling-videos video');
 const floating=page.locator('.wf-call-floating'),video=floating.locator('video'),restore=page.locator('.wf-call-floating-restore');
 const bar=page.locator('.wf-call-restore');
 await assertPlayback(page,full);
 await panel.locator('.wf-call-collapse').tap();
 await floating.waitFor();
 await page.evaluate(()=>{fixture.detach();document.querySelector('#room').remove();});
 assert.equal(await panel.isVisible(),false);
 assert.equal(await video.evaluate(v=>v.srcObject.getAudioTracks().length),0,'floating player cannot output duplicate audio');
 await assertPlayback(page,video);
 const box=await restore.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 const to={x:x<195?315:75,y:y<422?640:200};
 if(engine==='chromium'){
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await cdp.detach();
 }else{
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:12});
  await page.mouse.up();
 }
 const moved=await restore.boundingBox();
 assert.ok(moved&&Math.hypot(moved.x-box.x,moved.y-box.y)>50,'drag moves the window without restoring');
 await restore.press(moved.y>400?'ArrowUp':'ArrowDown');
 await page.waitForFunction(y=>Math.abs(document.querySelector('.wf-call-floating-restore').getBoundingClientRect().y-y)>2,moved.y);
 await page.setViewportSize({width:640,height:320});
 await page.waitForFunction(()=>{
  const rect=document.querySelector('.wf-call-floating').getBoundingClientRect();
  return rect.width>=44&&rect.height>=44&&rect.left>=0&&rect.top>=0&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1;
 });
 await restore.click();
 await panel.waitFor();
 assert.equal(await floating.isVisible(),false);
 await assertPlayback(page,full);
 await panel.evaluate(dialog=>dialog.dispatchEvent(new Event('cancel',{cancelable:true})));
 await floating.waitFor();
 await assertPlayback(page,video);
 await page.evaluate(()=>{fixture.small=document.querySelector('.wf-call-floating video');fixture.camera(false);});
 await bar.waitFor();
 assert.equal(await video.isVisible(),false,'camera off hides the last frame');
 assert.ok(await page.evaluate(()=>!fixture.small.srcObject));
 await page.evaluate(()=>fixture.camera(true));
 await floating.waitFor();
 await assertPlayback(page,video);
 assert.equal(await panel.getAttribute('data-mark-mini-pip'),'1');
 await page.evaluate(()=>{document.documentElement.dataset.markNativePip='1';});
 assert.equal(await page.locator('main').isVisible(),false);
 assert.equal(await bar.isVisible(),false,'compact controls stay private');
 await assertPlayback(page,video);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
 assert.equal(await video.isVisible(),false);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='ready';});
 await video.waitFor();
 await page.evaluate(()=>{fixture.small=document.querySelector('.wf-call-floating video');fixture.callbacks.onState({call:null});});
 assert.equal(await page.locator('main').isVisible(),false,'workspace remains shielded while Android leaves PiP');
 assert.equal(await page.locator('video:visible').count(),0);
 assert.ok(await page.evaluate(()=>!fixture.audio.srcObject&&!fixture.small.srcObject));
 await page.evaluate(()=>{document.documentElement.removeAttribute('data-mark-native-pip');fixture.view.dispose();
  fixture.tracks.forEach(track=>track.stop());return fixture.audioContext?.close();});
 assert.equal(await floating.count(),0);
 assert.equal(await page.locator('main').isVisible(),true);
});

test('browser PiP can retry a denied request and closes late results after hangup',async t=>{
 const page=await startFixture(t,false);
 await page.locator('.wf-call-collapse').click();
 const floating=page.locator('.wf-call-floating'),system=floating.locator('.wf-call-floating-system'),status=floating.locator('[role=status]');
 await assertPlayback(page,floating.locator('video'));
 if(await page.evaluate(()=>!fixture.synthetic)){
  await page.evaluate(()=>{fixture.canvas.width=320;fixture.canvas.height=200;});
  await page.waitForFunction(()=>{
   const box=document.querySelector('.wf-call-floating').getBoundingClientRect();
   return box.width>box.height;
  });
 }
 assert.ok(await system.getAttribute('aria-label'));
 await page.evaluate(()=>{fixture.reject=true;});
 await system.click();
 await status.waitFor();
 await assertPlayback(page,floating.locator('video'));
 await page.evaluate(()=>{fixture.reject=false;});
 await system.click();
 assert.ok(await page.evaluate(()=>fixture.current===document.querySelector('.wf-call-floating video')));
 assert.equal(await status.isVisible(),false);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
 await page.waitForFunction(()=>!fixture.current&&!fixture.auto);
 assert.equal(await floating.isVisible(),false);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='ready';});
 await floating.waitFor();
 await page.evaluate(()=>{
  fixture.defer=true;
  fixture.pending=fixture.auto();
 });
 await page.waitForFunction(()=>!!fixture.complete);
 await page.evaluate(async()=>{
  fixture.callbacks.onState({call:null});
  fixture.complete();
  await fixture.pending;
 });
 assert.ok(await page.evaluate(()=>!fixture.current&&!fixture.auto),'a late response cannot re-open ended video');
 await page.evaluate(()=>fixture.view.dispose());
});
