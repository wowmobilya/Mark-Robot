const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');

const webkitPresentation=process.env.BROWSER_ENGINE==='webkit';
function launchPresentationBrowser(){
 if(webkitPresentation)return webkit.launch({headless:true});
 return chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
}
test('Android picture-in-picture shows only verified call video and covers the ended workspace',async t=>{
 const browser=await launchPresentationBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:180}});
 await page.setContent('<main>Company workspace</main><dialog class="wf-calling-panel"><header>Caller name</header><div class="wf-call-stage"><video></video></div></dialog>');
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 const [workspace,panel,heading,video]=['main','dialog','header','video'].map(selector=>page.locator(selector));
 assert.equal(await workspace.isVisible(),true);
 await page.evaluate(()=>{
  document.documentElement.dataset.wfAccountState='ready';
  document.documentElement.toggleAttribute('data-mark-native-pip',true);
  const call=document.querySelector('dialog');
  call.dataset.markSystemPip='1';
  call.showModal();
 });
 assert.equal(await video.isVisible(),true);
 assert.equal(await heading.isVisible(),false);
 assert.equal(await workspace.isVisible(),false);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
 assert.equal(await video.isVisible(),false);
 await panel.evaluate(element=>element.close());
 assert.equal(await workspace.isVisible(),false);
 await page.evaluate(()=>document.documentElement.removeAttribute('data-mark-native-pip'));
 assert.equal(await workspace.isVisible(),true);
});
async function installPresentationMedia(page){
 if(!webkitPresentation)return;
 // WebKit exercises native layout, hit-testing and controls with synthetic tracks.
 // Chromium uses its native fake capture devices and HTMLMediaElement playback.
 await page.evaluate(()=>{
  function stream(withVideo){
   const track=kind=>Object.assign(new EventTarget(),{kind,id:crypto.randomUUID(),enabled:true,muted:false,readyState:'live',getSettings(){return {};},stop(){this.readyState='ended';}});
   const audio=track('audio'),video=withVideo?track('video'):null;
   let tracks=video?[audio,video]:[audio];
   return Object.assign(new EventTarget(),{id:crypto.randomUUID(),getAudioTracks:()=>tracks.filter(t=>t.kind==='audio'),getVideoTracks:()=>tracks.filter(t=>t.kind==='video'),
    getTracks:()=>tracks.slice(),addTrack:track=>tracks.push(track),removeTrack:track=>{tracks=tracks.filter(t=>t!==track);},clone:()=>stream(withVideo)});
  }
  window.callPresentationStream=stream;
  window.RTCPeerConnection ||= class PresentationPeer {};
  const devices=Object.assign(new EventTarget(),{getUserMedia:async options=>stream(!!options.video)});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:devices});
  const attached=new WeakMap();
  Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,get(){return attached.get(this)||null;},set(value){attached.set(this,value);}});
  Object.defineProperty(HTMLMediaElement.prototype,'readyState',{configurable:true,get(){return attached.get(this)?4:0;}});
  HTMLMediaElement.prototype.play=async function(){};
 });
}

async function capture(page,name){
 if(!process.env.CALL_SCREENSHOTS_DIR)return;
 await fs.mkdir(process.env.CALL_SCREENSHOTS_DIR,{recursive:true});
 await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,name+'.png')});
}
async function screenGeometry(page,width,height){
 const dialog=page.locator('dialog.wf-calling-panel[open]'),box=await dialog.boundingBox();
 for(const [key,value] of Object.entries({x:0,y:0,width,height}))assert(Math.abs(box[key]-value)<1,'call canvas '+key+' covers the '+width+'×'+height+' viewport: '+JSON.stringify(box));
 const controls=await dialog.locator('button:visible').evaluateAll(buttons=>buttons.map(button=>{
   const rect=button.getBoundingClientRect(),svg=button.querySelector('svg'),icon=svg?.getBoundingClientRect();
   return {kind:button.dataset.callControl,name:button.getAttribute('aria-label')||button.textContent,hasIcon:!!svg,x:rect.x,y:rect.y,width:rect.width,height:rect.height,
     right:rect.right,bottom:rect.bottom,iconWidth:icon?.width,iconHeight:icon?.height};
 }));
 for(const control of controls){
  assert(control.width>=44&&control.height>=44,control.name+' has a 44px touch target');
  assert(control.x>=0&&control.y>=0&&control.right<=width+1&&control.bottom<=height+1,control.name+' stays reachable inside the viewport');
  if(control.kind==='hand')assert(control.iconWidth>=30&&control.iconWidth<=35&&control.iconHeight>=30&&control.iconHeight<=35,'the hand is deliberately larger');
  else if(control.hasIcon)assert(control.iconWidth>=22&&control.iconWidth<=24&&control.iconHeight>=22&&control.iconHeight<=24,control.name+' uses the consistent icon size');
 }
 const actions=await dialog.locator('.wf-calling-actions').boundingBox();
 if(await dialog.locator('[data-call-control="output"]').count()){
  assert.equal(await dialog.locator('.wf-calling-actions [data-call-control="output"]').count(),1);
  assert.equal(await dialog.locator('.wf-calling-actions [data-call-control="speaker"]').count(),0);
 }
 assert(actions.y>height*.6,'call actions stay within lower thumb reach');
 assert(actions.y+actions.height<=height-8,'call actions clear the bottom edge');
 const captions=await dialog.locator('.wf-calling-button').evaluateAll(buttons=>buttons.map(button=>({
   text:button.textContent.trim(),caption:button.querySelector('.wf-call-control-label').textContent.trim()
 })));
 for(const item of captions)assert.equal(item.text,item.caption,'each control has exactly one caption without a stray duplicate');
 if(await dialog.evaluate(el=>el.classList.contains('wf-video-call'))){
  const centers=await dialog.locator('.wf-calling-actions svg').evaluateAll(icons=>icons.map(icon=>{const box=icon.getBoundingClientRect();return box.y+box.height/2;}));
  assert(Math.max(...centers)-Math.min(...centers)<1,'video control icons share one horizontal baseline');
 }
}

test('native Chromium audio and video offers require DTLS-SRTP before any media is connected',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto('https://voice.test/');
 const media=await page.evaluate(async()=>{
   const pc=new RTCPeerConnection();
   try{
     for(const kind of ['audio','video'])pc.addTransceiver(kind,{direction:'sendrecv'});
     const offer=await pc.createOffer(),sections=offer.sdp.split(/(?=^m=)/m).slice(1);
     return sections.map(section=>({kind:section.match(/^m=(\w+)/)[1],
       secure:/^m=(?:audio|video) \d+ UDP\/TLS\/RTP\/SAVPF /m.test(section),
       fingerprint:/^a=fingerprint:sha-256 (?:[\dA-F]{2}:){31}[\dA-F]{2}/im.test(section)}));
   }finally{pc.close();}
 });
 assert.deepEqual(media,[{kind:'audio',secure:true,fingerprint:true},{kind:'video',secure:true,fingerprint:true}]);
});

test('native Chromium replaces only the interrupted audio sender after an explicit microphone retry',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 t.after(()=>browser.close());const page=await browser.newPage();
 await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto('https://voice.test/');await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-manager.js')});
 const result=await page.evaluate(async()=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID(),roomId=crypto.randomUUID(),callId=crypto.randomUUID();
  const call={id:callId,roomId,callerId:me,kind:'video',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  const nativeCapture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),captures=[],pcs=[];
  navigator.mediaDevices.getUserMedia=async options=>{captures.push(options);return nativeCapture(options);};
  const NativePC=RTCPeerConnection;
  window.RTCPeerConnection=class extends NativePC{constructor(conf){super(conf);pcs.push(this);}};
  window.WFCallRealtime={create:options=>({async connect(){options.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),
   request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const manager=WFCallManager.create({api});
  try{
   await manager.selectRoom({id:roomId});await manager.start({id:roomId},'video');await manager.poll();
   const stream=manager.getState().localStream,old=stream.getAudioTracks()[0],video=stream.getVideoTracks()[0];
   const senders=pcs[0].getSenders(),sender=senders.find(s=>s.track===old),cameraSender=senders.find(s=>s.track===video);
   manager.micToggle();
   // stop() does not dispatch ended; simulate the device-loss event on the actual captured track.
   old.stop();old.dispatchEvent(new Event('ended'));
   const before=[manager.getState().localMicrophone,captures.length,sender.track===old];
   await manager.retryMicrophone();const next=stream.getAudioTracks()[0];
   return {before,audioOnly:captures.length===2&&!!captures[1].audio&&captures[1].video===false,
    state:manager.getState().localMicrophone,newSender:next!==old&&sender.track===next&&next.readyState==='live',
    muted:manager.getState().muted&&!next.enabled,sameVideo:video===stream.getVideoTracks()[0]&&video===cameraSender.track&&video.readyState==='live'};
  }finally{manager.stop();}
 });
 assert.deepEqual(result,{before:['unavailable',1,true],audioOnly:true,state:'ready',newSender:true,muted:true,sameVideo:true});
});

test('native Chromium flips between two distinct capture devices on the same video sender with the microphone intact',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream=device-count=2','--use-fake-ui-for-media-stream']});
 t.after(()=>browser.close());const page=await browser.newPage();
 await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto('https://voice.test/');await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-manager.js')});
 const result=await page.evaluate(async()=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID(),roomId=crypto.randomUUID(),callId=crypto.randomUUID();
  const call={id:callId,roomId,callerId:me,kind:'video',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  const nativeCapture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),captures=[],pcs=[];
  navigator.mediaDevices.getUserMedia=async options=>{captures.push(options);return nativeCapture(options);};
  const NativePC=RTCPeerConnection;
  window.RTCPeerConnection=class extends NativePC{constructor(conf){super(conf);pcs.push(this);}};
  window.WFCallRealtime={create:options=>({async connect(){options.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),
   request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const manager=WFCallManager.create({api});
  try{
   await manager.selectRoom({id:roomId});await manager.start({id:roomId},'video');await manager.poll();
   const stream=manager.getState().localStream,old=stream.getAudioTracks()[0],video=stream.getVideoTracks()[0];
   const senders=pcs[0].getSenders(),sender=senders.find(s=>s.track===old),cameraSender=senders.find(s=>s.track===video);
   const cameraId=()=>stream.getVideoTracks()[0].getSettings().deviceId,first=cameraId();
   await manager.switchCamera();
   const second=cameraId(),middle=stream.getVideoTracks()[0],firstSender=cameraSender.track===middle;
   await manager.switchCamera();
   return {twoDevices:first!==second&&cameraId()===first,oldEnded:video.readyState==='ended'&&middle.readyState==='ended',
    videoOnly:captures.length===3&&captures.slice(1).every(o=>o.audio===false&&o.video.deviceId?.exact),
    sameSender:firstSender&&cameraSender.track===stream.getVideoTracks()[0],micUnchanged:sender.track===old&&old.readyState==='live',
    camera:manager.getState().localCamera};

  }finally{manager.stop();}
 });
 assert.deepEqual(result,{twoDevices:true,oldEnded:true,videoOnly:true,sameSender:true,micUnchanged:true,camera:'on'});
});

async function outgoingMediaPage(t,status,group=false,kind='audio'){
 const browser=await launchPresentationBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:568}});page.setDefaultTimeout(2500);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}));
 await page.goto('https://voice.test/');await installPresentationMedia(page);
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await page.addStyleTag({content:'body{margin:0;font-family:Arial,sans-serif}'});
 for(const name of ['call-manager','call-ui'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat/'+name+'.js')});
 await page.evaluate(async({status,group,kind})=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID(),current={id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:me,kind,status,
   participants:[{id:me,status:'joined'},{id:peer,status:status==='active'?'joined':'invited',name:'Lina'}]};
  const devices=navigator.mediaDevices,native=devices.getUserMedia.bind(devices);window.captures=[];
  devices.getUserMedia=async options=>{
   captures.push(options);
   if(window.holdCapture)await new Promise((resolve,reject)=>{window.rejectCapture=()=>reject(Error('capture dismissed'));});
   const stream=await native(options);
   if(options.audio)window.input=stream.getAudioTracks()[0];if(options.video)window.camera=stream.getVideoTracks()[0];return stream;
  };
  window.hardwareMute=value=>{Object.defineProperty(input,'muted',{configurable:true,value});input.dispatchEvent(new Event(value?'mute':'unmute'));};
  window.endMicrophone=()=>{input.stop();input.dispatchEvent(new Event('ended'));};
  if(group){
   current.participants.push({id:crypto.randomUUID(),status:'joined',name:'Tarek'});
   window.groupSenders=[];
   window.RTCPeerConnection=class{
    constructor(){this.senders=[];this.connectionState='new';}
    getSenders(){return this.senders;}
    addTrack(track){
     const sender={track,async replaceTrack(next){
      if(window.holdSecond&&this===groupSenders[1])await new Promise(resolve=>{window.finishSecond=resolve;});
      this.track=next;
     }};
     this.senders.push(sender);groupSenders.push(sender);return sender;
    }
    close(){this.connectionState='closed';}
   };
  }
  window.WFCallRealtime={create:()=>({async connect(){},isConnected:()=>true,
   presence:()=>group?current.participants.map(p=>({key:p.id})):[],broadcast:async()=>{},stop(){}})};
  const newcomer=crypto.randomUUID();window.invites=[];
  const api={can:()=>true,getSession:()=>({userId:me,authenticated:true}),realtimeCredentials:async()=>({}),
   request:async(name,body)=>{
    if(name==='chat.call.people')return {people:[{id:peer,name:'Existing QA peer'},{id:newcomer,name:'Samir QA'}]};
    if(name==='chat.call.invite'){invites.push(body);current.participants.push({id:body.targetId,status:'invited',name:'Samir QA'});return {ok:true};}
    return name==='chat.call.inbox'?{calls:[]}:name==='chat.call.history'?{history:[]}:structuredClone(current);}};
  window.view=WFChatCallUI.mount({container:document.body,api});await view.startRoom({id:current.roomId,kind:'direct'},kind);await view.refresh();
 },{status,group,kind});
 return {page,full:page.locator('dialog'),compact:page.locator('.wf-call-restore')};
}

test('active audio and video invite only the selected additional person to the existing call',async t=>{
 for(const kind of ['audio','video']){
  const {page}=await outgoingMediaPage(t,'active',false,kind);
  const trigger=page.locator('[data-call-control=addPerson]');
  if(!await trigger.isVisible())await page.locator('[data-call-control=more]').click();
  await trigger.click();const sheet=page.locator('.wf-call-invite-sheet[open]');await sheet.getByRole('searchbox').fill('Samir');
  await sheet.getByRole('button',{name:'Samir QA'}).waitFor();assert.equal(await sheet.getByText('Existing QA peer').count(),0);
  await sheet.getByRole('button',{name:'Samir QA'}).click();await sheet.waitFor({state:'hidden'});
  const sent=await page.evaluate(()=>invites);assert.equal(sent.length,1);assert.ok(sent[0].roomId&&sent[0].callId&&sent[0].targetId);
 }
});

async function checkCompactRecovery(compact,language,video=false){
 const boxes=await compact.locator('button:visible').evaluateAll(buttons=>buttons.map(button=>{
  const {left,right,top,bottom,width,height}=button.getBoundingClientRect();
  return {name:button.dataset.callCompact||'restore',left,right,top,bottom,width,height};
 }));
 assert.deepEqual(boxes.map(box=>box.name),['restore','output',...(video?['camera']:[]),'retryMic','mic','end']);
 // The new speaker button can wrap controls onto a second row on a 320px phone.
 for(const [i,box] of boxes.entries()){
  assert(box.width>=44&&box.height>=44&&box.left>=0&&box.right<=320&&box.top>=0&&box.bottom<=568,language+' reachable compact controls '+JSON.stringify(boxes));
  for(const other of boxes.slice(0,i)){
   assert(box.right<=other.left||other.right<=box.left||box.bottom<=other.top||other.bottom<=box.top,
    language+' compact controls overlap '+other.name+' and '+box.name);
  }
 }
}

test('camera controls allow privacy before answer and reconnect an interrupted camera from the compact bar',async t=>{
 const {page,full,compact}=await outgoingMediaPage(t,'ringing',false,'video');
 const mark=full.locator('.wf-call-mark');
 assert.equal(await mark.getAttribute('aria-hidden'),'true');
 for(const theme of ['light','dark']){
  await page.evaluate(value=>document.documentElement.dataset.theme=value,theme);
  assert.ok(await mark.evaluate(el=>getComputedStyle(el).maskImage.includes('mark-face.svg')&&getComputedStyle(el).backgroundColor===getComputedStyle(el.parentElement).color));
  const artwork=full.getByRole('button',{name:'Camera off',exact:true}).locator('svg');
  assert.equal(await artwork.getAttribute('focusable'),'false');
  assert.ok(await artwork.evaluate(el=>getComputedStyle(el).stroke===getComputedStyle(el.parentElement).color));
 }
 await full.getByRole('button',{name:'Camera off',exact:true}).click();assert.equal(await page.evaluate(()=>camera.enabled),false);
 await full.getByRole('button',{name:'Camera on',exact:true}).click();assert.equal(await page.evaluate(()=>camera.enabled),true);
 await page.evaluate(()=>{window.originalCamera=camera;Object.defineProperty(camera,'muted',{configurable:true,value:true});camera.dispatchEvent(new Event('mute'));});
 await full.getByRole('button',{name:'Reconnect camera',exact:true}).waitFor();await full.getByRole('button',{name:'Minimize call'}).click();
 await compact.getByRole('button',{name:'Reconnect camera',exact:true}).click();
 await compact.getByRole('button',{name:'Camera off',exact:true}).waitFor();
 for(const language of ['en','ar']){
  await page.evaluate(lang=>{
   document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';view.updateLanguage();Object.defineProperty(input,'muted',{configurable:true,value:true});input.dispatchEvent(new Event('mute'));
  },language);
  await checkCompactRecovery(compact,language,true);
 }
 assert.deepEqual(await page.evaluate(()=>[captures.length,captures[1].audio,camera!==originalCamera,originalCamera.readyState,input.readyState]),[2,false,true,'ended','live']);
 await page.evaluate(()=>view.dispose());
});

test('microphone controls recover an outgoing caller before answer in the full and compact views',async t=>{
 const {page,full,compact}=await outgoingMediaPage(t,'ringing');
 for(const minimized of [false,true]){
  if(minimized)await full.getByRole('button',{name:'Minimize call'}).click();
  const view=minimized?compact:full;
  await page.evaluate(()=>endMicrophone());
  const retry=view.getByRole('button',{name:'Reconnect microphone',exact:true});assert.equal(await retry.isVisible(),true);
  await retry.click();await view.getByRole('button',{name:'Mute',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>input.readyState),'live');assert((await view.innerText()).includes('Ringing'));
 }
 assert.deepEqual(await page.evaluate(()=>captures.map(options=>options.video)),[false,false,false]);await page.evaluate(()=>view.dispose());
});

test('microphone controls allow immediate mute when old input resumes during a pending retry and discard its stale error',async t=>{
 const {page,full,compact}=await outgoingMediaPage(t,'active');
 await page.evaluate(()=>{window.holdCapture=true;hardwareMute(true);});
 await full.getByRole('button',{name:'More',exact:true}).click();
 await full.getByRole('button',{name:'Reconnect microphone'}).click();await page.evaluate(()=>hardwareMute(false));
 const mute=full.getByRole('button',{name:'Mute',exact:true});assert.equal(await mute.isEnabled(),true);
 await mute.click();assert.equal(await page.evaluate(()=>input.enabled),false);
 await full.getByRole('button',{name:'Minimize call'}).click();await compact.getByRole('button',{name:'Unmute',exact:true}).click();
 assert.equal(await page.evaluate(()=>input.enabled),true);
 await compact.getByRole('button',{name:'Mute',exact:true}).click();assert.equal(await page.evaluate(()=>input.enabled),false);
 await page.evaluate(()=>rejectCapture());await compact.getByRole('button',{name:/Return to call/}).click();
 assert.equal((await full.innerText()).includes('Could not reconnect'),false);assert.equal(await page.evaluate(()=>captures.length),2);
 await page.evaluate(()=>view.dispose());
});

test('microphone controls retain mute for the remaining group sender during partial replacement',async t=>{
 const {page,full,compact}=await outgoingMediaPage(t,'active',true);
 await page.waitForFunction(()=>groupSenders.length===2);
 await page.evaluate(()=>{window.originalInput=input;window.holdSecond=true;hardwareMute(true);});
 await full.getByRole('button',{name:'More',exact:true}).click();
 await full.getByRole('button',{name:'Reconnect microphone'}).click();await page.waitForFunction(()=>!!window.finishSecond);
 await page.evaluate(()=>{Object.defineProperty(originalInput,'muted',{configurable:true,value:false});originalInput.dispatchEvent(new Event('unmute'));});
 const sending=()=>page.evaluate(()=>groupSenders.map(sender=>sender.track.enabled));
 assert.deepEqual(await sending(),[false,true]);
 for(const [language,direction,minimize,restore] of [['ar','rtl','تصغير المكالمة','فتح شاشة المكالمة'],['en','ltr','Minimize call','Return to call']]){
  await page.evaluate(({language,direction})=>{document.documentElement.lang=language;document.documentElement.dir=direction;view.updateLanguage();},{language,direction});
  await screenGeometry(page,320,568);await capture(page,'partial-microphone-full-320-'+language);
  await full.getByRole('button',{name:minimize}).click();
  await checkCompactRecovery(compact,language);
  await capture(page,'partial-microphone-compact-320-'+language);
  await compact.getByRole('button',{name:new RegExp(restore)}).click();
 }
 assert.equal(await full.getByRole('button',{name:'Reconnect microphone'}).isDisabled(),true);
 await full.getByRole('button',{name:'Mute',exact:true}).click();assert.deepEqual(await sending(),[false,false]);
 await full.getByRole('button',{name:'Minimize call'}).click();await compact.getByRole('button',{name:'Unmute',exact:true}).click();
 assert.deepEqual(await sending(),[false,true]);await compact.getByRole('button',{name:'Mute',exact:true}).click();
 await page.evaluate(()=>finishSecond());await compact.getByRole('button',{name:'Reconnect microphone'}).waitFor({state:'hidden'});
 assert.deepEqual(await sending(),[false,false]);assert.equal(await page.evaluate(()=>groupSenders.every(s=>s.track===input)),true);
 await page.evaluate(()=>view.dispose());
});

test('global call pictures and notices follow the current caller through recovery and hangup',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html',body:'<html lang="en"><body><main>Dashboard</main></body></html>'}));
 await page.route('https://voice.test/photo.svg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="blue"/></svg>'}));
 await page.goto('https://voice.test/');
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID(),roomId=crypto.randomUUID();
  window.photoRequests=[];
  window.WFCallManager={create(callbacks){
   window.emit=callbacks.onState;window.problem=callbacks.onError;
   return {poll:async()=>{},start:async()=>{throw Error('VOICE_MINUTES_EXHAUSTED');},stop(){}};
  }};
  const api={can:()=>true,getSession:()=>({userId:me}),getCallPhotos:(room,ids,current)=>new Promise(resolve=>{
   photoRequests.push({room,ids,current,finish:()=>resolve(new Map([[peer,'https://voice.test/photo.svg']]))});
  })};
  window.view=WFChatCallUI.mount({container:document.body,api,lang:'en'});
  window.failStart=()=>view.startPrivate({id:roomId,kind:'direct'},'audio');
  window.invite=()=>{window.call={id:crypto.randomUUID(),roomId,callerId:peer,status:'ringing',kind:'audio',participants:[
   {id:me,status:'invited'},{id:peer,status:'joined',name:'Lina Ahmad'}]};emit({call});};
  window.accept=()=>{window.call={...call,status:'active',participants:call.participants.map(p=>({...p,status:'joined'}))};emit({call,connected:true});};
 });
 const banner=page.locator('.wf-calling>.wf-calling-notice'),inCall=page.locator('.wf-call-dock>.wf-calling-notice'),photo=page.locator('.wf-call-avatar img');
 await page.evaluate(async()=>{await failStart();emit({call:null});});
 assert.equal(await banner.innerText(),'The company has used its available call minutes.');
 await page.evaluate(()=>invite());
 assert.equal(await page.locator('.wf-call-avatar').innerText(),'Lina Ahmad');
 assert.deepEqual(await page.evaluate(()=>[photoRequests.length,photoRequests[0].room===call.roomId,photoRequests[0].ids.join()===call.callerId]),[1,true,true]);
 await page.evaluate(()=>{problem('NotAllowedError');emit({call:{...call}});});
 assert.match(await inCall.innerText(),/microphone/i);
 await page.evaluate(()=>{photoRequests[0].finish();accept();});
 await page.waitForFunction(()=>document.querySelector('.wf-call-avatar img')?.naturalWidth===10);
 const heldAudioNotice='Incoming audio is paused. Choose an audio output before playing it.';
 assert.equal(await inCall.innerText(),heldAudioNotice,'successful acceptance clears the permission failure and shows the private-audio guidance');
 await page.evaluate(()=>{problem('NETWORK');emit({call,connected:true,muted:true});});
 assert.equal(await inCall.innerText(),'Offline','a local mute has not confirmed network recovery');
 await page.evaluate(()=>{window.call={...call};emit({call,connected:true});});
 assert.equal(await inCall.innerText(),heldAudioNotice,'a successful server status clears the old network failure');
 assert.equal(await page.evaluate(()=>photoRequests.length),1,'status polls reuse call pictures');
 await page.evaluate(()=>{problem('NETWORK');emit({call:null});});
 assert.equal(await banner.innerText(),'Call ended');
 assert.equal(await photo.count(),0);
 await page.evaluate(()=>{invite();emit({call:null});invite();photoRequests[1].finish();});
 assert.equal(await page.evaluate(()=>photoRequests[1].current()),false);
 assert.equal(await inCall.isVisible(),false);assert.equal(await photo.count(),0,'the previous call cannot supply this caller picture');
 await page.evaluate(()=>view.dispose());
});

test('focused incoming, connected, compact and restored calls on mobile and desktop',async t=>{
 const browser=await launchPresentationBrowser();t.after(()=>browser.close());
 const repo=path.resolve(__dirname,'..'),shell=await fs.readFile(path.join(repo,'index.html'),'utf8');
 const shellStyles=await Promise.all(Array.from(shell.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi),async match=>{
   if(match[1])return match[1];
   if(!match[2]||match[2].includes(':'))return '';
   return fs.readFile(path.join(repo,match[2].split('?')[0]),'utf8');
 }));
 for(const [width,height] of [[320,640],[390,844],[844,390],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width===390});page.setDefaultTimeout(5000);
   await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html class="wf-section-mode" lang="ar" dir="rtl" data-theme="light"><head><meta charset="utf-8"></head><body>
     <nav class="navbar"><span class="wf-nav-wordmark">WOW</span><div class="wf-header-controls"><button type="button" id="headerSettingsBtn" aria-label="الإعدادات">⚙</button></div></nav>
     <main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page wf-module-page"><div class="wf-ops-body"><section class="wf-chat">
       <div class="wf-chat-side"><div class="wf-chat-sidebar-tools"><header class="wf-chat-inbox-heading"><button type="button" class="wf-chat-exit wf-chat-icon" aria-label="العودة للرئيسية">‹</button><h3>المحادثات</h3></header></div></div><div id="test-chat"></div>
     </section></div></section><section id="page-dashboard" class="page" hidden><h1>لوحة التحكم</h1></section></main></body></html>`}));
   await page.route('https://voice.test/chat/icon-192.png*',r=>r.fulfill({path:path.join(repo,'chat/icon-192.png')}));
   await page.route('https://voice.test/assets/**',r=>r.fulfill({path:path.join(repo,new URL(r.request().url()).pathname)}));
   await page.goto('https://voice.test/');
   await page.addStyleTag({content:shellStyles.join('\n')});
   await page.addScriptTag({path:path.join(__dirname,'../modules/chat/core.js')});
   await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
   await installPresentationMedia(page);
   await page.evaluate(async synthetic=>{
     const me=crypto.randomUUID(),peer=crypto.randomUUID();
     window.vibrations=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{vibrations.push(pattern);return true;}});
     window.fixtureStream=synthetic?window.callPresentationStream(true):await navigator.mediaDevices.getUserMedia({audio:true,video:true});
     const videoTrack=fixtureStream.getVideoTracks()[0],settings=videoTrack.getSettings.bind(videoTrack);
     videoTrack.getSettings=()=>({...settings(),facingMode:window.cameraFlips%2?'environment':'user'});
     window.outputSelections=0;
     const device=(deviceId,label)=>({kind:'audiooutput',deviceId,label,groupId:'fixture'});
     window.outputs=[device('default','Default'),device('fixture-output-1','External speaker'),device('fixture-output-2','Handset receiver')];
     Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>outputs});
     Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:async()=>outputs[++outputSelections]});
     Object.defineProperty(HTMLMediaElement.prototype,'sinkId',{configurable:true,get(){return this.dataset.fixtureSink||'';}});
     HTMLMediaElement.prototype.setSinkId=async function(value){this.dataset.fixtureSink=value;};
     window.attachments=[];
     const nativeSource=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'srcObject');
     Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{...nativeSource,set(stream){
       if(stream)attachments.push({stream,muted:this.muted,sink:this.sinkId});
       nativeSource.set.call(this,stream);
     }});
     const state={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'video',status:'ringing',
       participants:[{id:me,status:'invited'},{id:peer,name:'لينا أحمد الزهراني',status:'joined'}]},busy:false,muted:false};
     let callbacks;
     window.emit=()=>callbacks.onState(state);
     window.fixtureState=state;
     window.reportNetworkFailure=()=>callbacks.onError('CALL_CONNECTION_FAILED');
     window.managerStarts=0;window.managerStops=0;
     window.WFCallVideoEffects={supported:()=>true};window.appliedEffects=[];
     window.WFCallManager={create(options){managerStarts++;callbacks=options;return {poll:async()=>{},selectRoom:async()=>{},stop(){managerStops++;},
       accept(){state.call.status='active';state.call.participants[0].status='joined';state.localStream=fixtureStream;state.localCamera='on';emit();},
       micToggle(){state.muted=!state.muted;fixtureStream.getAudioTracks()[0].enabled=!state.muted;emit();},
       cameraToggle(){const track=fixtureStream.getVideoTracks()[0];track.enabled=!track.enabled;state.localCamera=track.enabled?'on':'off';emit();},
       switchCamera(){window.cameraFlips=(window.cameraFlips||0)+1;emit();},
       async teamCue(key){
        window.signals=(window.signals||0)+1;
        if(window.delayCue)await new Promise(resolve=>window.releaseCue=resolve);
        if(window.dropCue)return;
        state.cues=[{id:me,key}];emit();
       },
       async setEffects({background,skin}){appliedEffects.push({background,skin});if(window.holdScene)await new Promise((resolve,reject)=>{window.finishScene=resolve;window.rejectScene=reject;window.holdScene=false;});state.effects={background,skin};emit();},
       finish(){state.call=null;emit();},decline(){state.call=null;emit();}
     };}};
     window.markConnected=()=>{state.connected=true;state.mediaEncrypted=true;state.remoteCameras={[peer]:'on'};state.call.startedAt=new Date().toISOString();window.peerStream=fixtureStream.clone();callbacks.onRemote(peer,peerStream);emit();};
     window.peerCamera=value=>{state.remoteCameras[peer]=value;emit();};
     window.reconnectRemote=()=>{callbacks.onRemote(peer,null);window.peerStream=fixtureStream.clone();callbacks.onRemote(peer,peerStream);};
     window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>({userId:me}),can:()=>true}});emit();
     window.detachChat=view.attach(document.querySelector('.wf-chat'),document.querySelector('#test-chat'));
     window.leaveChat=()=>{
       detachChat();const chat=document.querySelector('#page-chat'),dashboard=document.querySelector('#page-dashboard');
       chat.classList.remove('active');chat.hidden=true;dashboard.hidden=false;dashboard.classList.add('active');
       document.documentElement.classList.remove('wf-section-mode');
     };
     document.querySelector('.wf-chat-exit').onclick=leaveChat;
   },webkitPresentation);
   const dialog=page.getByRole('dialog',{name:'لينا أحمد الزهراني'});await dialog.waitFor();
   assert.equal(await dialog.locator('.wf-call-media-security').isVisible(),false);
   assert.equal(await dialog.locator('.wf-call-avatar').innerText(),'لينا أحمد الزهراني','the no-photo avatar displays the full registered name');
   assert.equal(await dialog.evaluate(node=>!!node.closest('#page-chat')),false,'incoming call is mounted outside the chat route');
   assert.equal(await page.evaluate(()=>vibrations.some(v=>Array.isArray(v)&&v.length>1)),true,'foreground incoming call vibrates when supported');
   await screenGeometry(page,width,height);
   await dialog.getByRole('button',{name:'قبول'}).click();assert.equal(await page.evaluate(()=>fixtureState.call.status),'active');
   assert.equal(await page.evaluate(()=>vibrations.some(v=>v===0)),true,'answer stops vibration immediately');
   const waitingCamera=await dialog.locator('.wf-call-preview video').boundingBox();
   assert.equal(Math.round(waitingCamera.width),width,'local camera fills the screen while the peer connects');
   assert.equal(Math.round(waitingCamera.height),height);
   await page.waitForFunction(()=>document.querySelector('.wf-call-preview video').readyState>=2);
   if(width===390)await capture(page,'call-video-local-390x844');
   await page.evaluate(()=>markConnected());
   assert.equal(await dialog.locator('.wf-call-media-security').isVisible(),true);
   await dialog.locator('.wf-call-preview video').waitFor();await dialog.locator('.wf-calling-videos video').waitFor();
   await screenGeometry(page,width,height);
   const remoteVideo=dialog.locator('.wf-calling-videos video'),remoteAudio=dialog.locator('.wf-calling-videos audio'),remoteBox=await remoteVideo.boundingBox();
   assert.equal(await page.evaluate(()=>attachments.find(item=>item.stream===peerStream)?.muted),true,'the first remote attachment is already muted before autoplay can run');
   assert.equal(Math.round(remoteBox.width),width,'remote video reaches both viewport edges');
   assert.equal(Math.round(remoteBox.height),height,'remote video fills the viewport behind the controls');
   assert.equal(await remoteVideo.evaluate(el=>getComputedStyle(el).objectFit),'cover');
   const previewBox=await dialog.locator('.wf-call-preview').boundingBox();
   assert(previewBox.width<width*.4,'local preview becomes a separate corner tile after a remote video arrives');
   const stageButtons=dialog.locator('.wf-calling-actions >button');
   const dockGeometry=()=>stageButtons.evaluateAll(items=>items.map(item=>{
    const {left,top,right,bottom,width,height}=item.getBoundingClientRect();return {left,top,right,bottom,width,height};
   }));
   const initialDock=await dockGeometry();
   assert.equal(initialDock.length,5);
   assert(initialDock.every(b=>b.width>=44&&b.height>=44&&b.left>=0&&b.top>=0&&b.right<=width+1&&b.bottom<=height+1));
   assert(initialDock.slice(1).every((b,index)=>b.right<=initialDock[index].left),'RTL dock targets never overlap');
   await dialog.locator('[data-call-control=mic]').focus();
   await page.evaluate(()=>{
    window.initialStageButtons=[...document.querySelectorAll('.wf-calling-actions >button')];
    fixtureState.quality='fair';emit();fixtureState.quality='good';emit();
   });
   assert(await dialog.locator('[data-call-control=mic]').evaluate(node=>node===document.activeElement),'connection status preserves keyboard focus');
   assert(await stageButtons.evaluateAll(items=>items.every((node,index)=>node===initialStageButtons[index])),'connection status keeps the action nodes mounted');
   if(width===390){
     await page.evaluate(()=>document.documentElement.toggleAttribute('data-wf-chat-app',true));
     const mic=dialog.locator('[data-call-control=mic]');
     await mic.click();
     assert.equal(await mic.getAttribute('aria-pressed'),'true');
     await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-call-control=mic] .wf-call-control-icon')).backgroundColor==='rgb(255, 229, 226)');
     await capture(page,'wow-muted');
     await mic.click();
     assert.equal(await mic.getAttribute('aria-pressed'),'false');
     const hand=dialog.locator('[data-call-control=hand]'),cue=dialog.locator('.wf-team-cue-status');
     await page.evaluate(()=>{window.delayCue=true;});
     await hand.tap();
     assert.equal(await page.locator('.wf-team-cue-sheet').count(),0);
     assert.equal(await hand.getAttribute('aria-busy'),'true');
     await hand.evaluate(el=>el.click());
     assert.equal(await page.evaluate(()=>signals),1);
     await page.evaluate(()=>{delayCue=false;releaseCue();});
     assert.match(await cue.innerText(),/رفعت يدك لطلب الكلام/);
     assert.equal(await hand.getAttribute('aria-pressed'),'true');
     await hand.evaluate(el=>el.click());
     assert.equal(await page.evaluate(()=>signals),1);
     await capture(page,'hand-video-raised-ar');
     await page.evaluate(()=>{fixtureState.cues=[];window.dropCue=true;emit();});
     await hand.press('Enter');
     assert.equal(await hand.getAttribute('aria-pressed'),'false');
     assert.match(await cue.innerText(),/تعذّر إرسال الإشارة/);
     await page.evaluate(()=>{dropCue=false;});
     await dialog.locator('[data-call-control=teamCue]').click();
     assert.equal(await page.locator('[data-team-cue=hand]').count(),0);
     await page.locator('[data-team-cue=repeat]').click();
     assert.match(await dialog.locator('.wf-team-cue-status').textContent(),/أعد من فضلك/);
     await page.evaluate(()=>{fixtureState.cues=[];emit();});
     const effects=dialog.locator('[data-call-control=effects]');await effects.click();
     const range=dialog.getByRole('slider'),background=dialog.locator('.wf-scene-cards');
     await range.focus();
     await page.evaluate(()=>{
      const slider=document.querySelector('.wf-call-utilities input[type=range]');
      window.sliderBeforeNetwork=slider;slider.value='40';slider.dispatchEvent(new Event('input',{bubbles:true}));
      fixtureState.quality='fair';emit();fixtureState.quality='good';emit();
     });
     assert.equal(await range.inputValue(),'40');
     assert(await range.evaluate(node=>node===sliderBeforeNetwork&&node===document.activeElement));
     await range.dispatchEvent('change');
     assert.deepEqual(await background.getByRole('button').evaluateAll(items=>items.map(item=>item.value)),
       ['off','blur','oasis','library','loft','coast']);
     assert.equal(await dialog.locator('[data-call-control=waveform],.wf-voice-trigger').count(),0);
     await background.locator('[value="library"]').tap();
     assert.equal(await background.locator('[value="library"]').getAttribute('aria-pressed'),'true');
     assert.deepEqual(await page.evaluate(()=>appliedEffects),[{background:'off',skin:40},{background:'library',skin:40}]);
     await capture(page,'scene-cards');
     await background.evaluate(deck=>{
       window.holdScene=true;
       for(const key of ['blur','oasis','coast'])deck.querySelector('[value='+key+']').click();
       window.scenePending=getComputedStyle(deck.querySelector('[aria-pressed=true]'),'::after').content;
       window.finishScene();
     });
     assert.match(await page.evaluate(()=>window.scenePending),/…/);
     await page.waitForFunction(()=>appliedEffects.at(-1).background==='coast');
     await page.waitForFunction(()=>document.querySelector('.wf-scene-deck').getAttribute('aria-busy')==='false');
     assert.match(await background.locator('[value=coast]').evaluate(n=>getComputedStyle(n,'::after').content),/✓/);
     assert.deepEqual(await page.evaluate(()=>appliedEffects.slice(2).map(x=>x.background)),['blur','coast']);
     await background.evaluate(deck=>{
       window.holdScene=true;
       for(const key of ['library','loft'])deck.querySelector('[value='+key+']').click();
       window.rejectScene(new Error('Superseded background unavailable'));
     });
     await page.waitForFunction(()=>appliedEffects.at(-1).background==='loft'&&document.querySelector('.wf-scene-deck').getAttribute('aria-busy')==='false');
     assert.equal(await background.locator('[aria-pressed=true]').getAttribute('value'),'loft');
     await page.keyboard.press('Escape');
     await background.waitFor({state:'hidden'});
     assert(await effects.evaluate(el=>document.activeElement===el));
     await effects.press('Enter');
     assert(await background.locator('[value=loft]').evaluate(el=>document.activeElement===el));
     for(const [w,h,theme] of [[320,568,'dark'],[568,320,'light'],[800,1280,'dark'],[1280,800,'light'],[1440,900,'dark']]){
       await page.setViewportSize({width:w,height:h});
       await page.emulateMedia({reducedMotion:'reduce',colorScheme:theme});
       await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);
       // WebKit can commit the layout viewport before its hit-test viewport on rotation.
       // Sample the next painted layout without polling the buttons or relaxing their bounds.
       await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h&&
         (!visualViewport||(Math.round(visualViewport.width)===w&&Math.round(visualViewport.height)===h)),[w,h]);
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       const targets=await dialog.locator('.wf-scene-deck :is(button,input)').evaluateAll(items=>items.map(n=>{
        const r=n.getBoundingClientRect();
        return [n.value,r.width,r.height,n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),n.scrollWidth<=n.clientWidth+1];
       }));
       assert.equal(targets.length,8,'all six scenes, intensity and close are present');
       assert(targets.every(([,w,h,visible,fit])=>w>=44&&h>=44&&visible&&fit),JSON.stringify({w,h,targets}));
       await capture(page,'scene-cards-'+w+'-'+theme);
     }
     await page.setViewportSize({width,height});
     await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'light'});
     await page.evaluate(()=>{document.documentElement.dataset.theme='light';document.documentElement.removeAttribute('data-wf-chat-app');});
     await background.locator('[value=off]').click();
     await range.evaluate(node=>{node.value='0';node.dispatchEvent(new Event('change',{bubbles:true}));});
     await dialog.locator('.wf-scene-tools button').tap();
     assert.equal(await effects.getAttribute('aria-expanded'),'false');
     await capture(page,'call-video-390x844');
     const localTile=dialog.locator('.wf-call-preview'),remoteTile=remoteVideo.locator('..');
     await page.evaluate(()=>{window.videoNodes=[document.querySelector('.wf-call-preview video'),document.querySelector('.wf-calling-videos video')];});
     assert.equal(await localTile.getAttribute('data-call-pip'),'true');
     await localTile.click();assert.equal(Math.round((await localTile.boundingBox()).width),width,'tapping the small self view makes it the main view');
     assert.equal(await dialog.getAttribute('data-main-view'),'local');assert.equal(await remoteTile.getAttribute('role'),'button');
     const before=await remoteTile.boundingBox();assert(before.width<width*.5,'the peer is now in the small view');
     const from={x:before.x+before.width/2,y:before.y+before.height/2};
     await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(width-from.x,from.y+155,{steps:12});await page.mouse.up();
     const after=await remoteTile.boundingBox();
     assert(after.width<width*.5&&Math.hypot(after.x-before.x,after.y-before.y)>30,'dragging moves the preview without accidentally swapping it');
     assert(after.x>=0&&after.y>=0&&after.x+after.width<=width+1&&after.y+after.height<=height+1,'the floating view stays on screen');
     await page.mouse.click(after.x+after.width/2,after.y+after.height/2);
     assert.equal(await dialog.getAttribute('data-main-view'),'remote','a deliberate new tap immediately after dragging still swaps');
     await localTile.press('Space');assert.equal(await dialog.getAttribute('data-main-view'),'local');
     await capture(page,'call-swapped-after-drag-390-ar');
     await page.evaluate(()=>{fixtureState.connected=false;emit();fixtureState.connected=true;emit();});
     assert.equal(Math.round((await localTile.boundingBox()).width),width,'reconnection preserves the chosen main view');
     for(const [axis,expected] of Object.entries(after))assert(Math.abs((await remoteTile.boundingBox())[axis]-expected)<2,'reconnection preserves preview '+axis);
     await remoteTile.press('Enter');assert.equal(Math.round((await remoteVideo.boundingBox()).width),width,'keyboard activation swaps back');
     assert(await page.evaluate(()=>videoNodes[0]===document.querySelector('.wf-call-preview video')&&videoNodes[0].srcObject===fixtureStream&&videoNodes[1]===document.querySelector('.wf-calling-videos video')&&videoNodes[1].srcObject===peerStream),'swapping and moving retain both media elements and streams');
     await page.evaluate(()=>peerCamera('off'));
     assert.equal(await remoteVideo.isVisible(),false);assert.equal(await remoteTile.getAttribute('data-camera-status'),'off');
     assert.equal(await remoteTile.locator('.wf-call-camera-placeholder .wf-call-camera-status:visible').count(),1,'the peer camera-off icon replaces the picture');
     assert.equal(await remoteAudio.evaluate(el=>el.srcObject===peerStream),true,'peer camera off preserves incoming audio');
     await capture(page,'call-camera-off-390x844');
     await page.evaluate(()=>peerCamera('on'));await remoteVideo.waitFor();
   }
   await dialog.getByRole('button',{name:'اختيار مخرج الصوت'}).click();
   assert.equal(await page.evaluate(()=>outputSelections),1);
   assert.equal(await remoteAudio.getAttribute('data-fixture-sink'),'fixture-output-1','native output selection uses setSinkId');
   assert.equal(await remoteVideo.evaluate(el=>el.muted),true,'the picture stays silent on every selected output');
   const mediaStable=await page.evaluate(()=>{
     const local=document.querySelector('.wf-call-preview video'),remote=document.querySelector('.wf-calling-videos video'),stream=remote.srcObject;
     fixtureState.connected=false;emit();
     const interrupted=document.querySelector('.wf-calling-header>span').textContent;
     reportNetworkFailure();const lost=document.querySelector('.wf-calling-header>span').textContent;
     fixtureState.connected=true;emit();
     if(!interrupted.includes('إعادة الاتصال')||!lost.includes('انقطع الاتصال'))return false;
     return remote===document.querySelector('.wf-calling-videos video')&&stream===remote.srcObject&&local===document.querySelector('.wf-call-preview video')&&local.srcObject===fixtureStream;
   });assert(mediaStable,'a transient connecting state retains the same camera, media elements and streams');
   await dialog.getByRole('button',{name:'كتم صوت الطرف الآخر'}).click();
   assert.equal(await remoteAudio.evaluate(el=>el.muted),true);
   await dialog.getByRole('button',{name:'تشغيل صوت الطرف الآخر'}).click();
   assert.equal(await remoteAudio.evaluate(el=>el.muted),false);
   await dialog.getByRole('button',{name:'تبديل الكاميرا'}).click();
   assert.equal(await page.evaluate(()=>cameraFlips),1);
   assert.equal(await dialog.locator('.wf-call-preview video').evaluate(el=>getComputedStyle(el).transform),'none','rear camera is not mirrored');
   await page.evaluate(()=>{fixtureState.quality='poor';fixtureState.audioPriority=true;emit();});
   const signal=dialog.locator('.wf-call-link-state');
   assert.match(await signal.textContent(),/الشبكة ضعيفة.*أولوية الصوت/);
   assert.equal(await dialog.locator('.wf-calling-header [aria-live=polite]').textContent(),'الشبكة ضعيفة');
   await page.evaluate(()=>{fixtureState.quality='good';fixtureState.audioPriority=false;emit();});
   assert.match(await signal.textContent(),/تحسّن الاتصال/);
   assert.equal(await remoteAudio.evaluate(el=>el.srcObject===peerStream&&!el.muted),true);
   await page.evaluate(()=>{fixtureState.quality='fair';emit();});
   await dialog.getByText(/إشارة متوسطة/).waitFor();
   const mute=dialog.getByRole('button',{name:'كتم الصوت'});
   if(width===390){
    const point=await mute.boundingBox();
    await page.mouse.move(point.x+point.width/2,point.y+point.height/2);await page.mouse.down();
    await page.evaluate(()=>{fixtureState.quality='good';emit();});
    await page.mouse.up();
   }else await mute.click();
   await dialog.getByRole('button',{name:'تشغيل الميكروفون'}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'تشغيل الميكروفون'}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),false);
   await dialog.getByText(/الميكروفون مكتوم/).waitFor();
   await dialog.getByRole('button',{name:'إيقاف الكاميرا'}).click();
   assert.equal(await dialog.locator('.wf-call-preview video').isVisible(),false);assert.equal(await dialog.locator('.wf-call-preview .wf-call-camera-status:visible').count(),1,'disabling the local camera leaves an identifiable camera-off view');
   assert.equal(await dialog.locator('[data-call-control=flip]').isDisabled(),true);
   assert.deepEqual(await dockGeometry(),initialDock,'camera state preserves all five touch targets');
   assert(await stageButtons.evaluateAll(items=>items.every((node,index)=>node===initialStageButtons[index])),'camera off updates the dock in place');
   if(width===390)await capture(page,'call-camera-off-pip-390-ar');
   await dialog.getByRole('button',{name:'تصغير المكالمة'}).click();assert.equal(await dialog.isVisible(),false);
   assert.equal(await page.evaluate(()=>fixtureStream.getVideoTracks()[0].readyState),'live');
   const bar=page.locator('.wf-call-restore'),barBox=await bar.boundingBox();
   assert(barBox.y>=0&&barBox.y<height*.15&&barBox.x>=0&&barBox.x+barBox.width<=width+1,'compact call bar stays at the top and within the viewport');
   for(const box of await bar.locator('button:visible').evaluateAll(items=>items.map(item=>{const r=item.getBoundingClientRect();return {w:r.width,h:r.height};})))assert(box.w>=44&&box.h>=44,'compact bar keeps each action reachable');
   const restore=page.getByRole('button',{name:/فتح شاشة المكالمة/});assert.equal(await restore.evaluate(el=>el===document.activeElement),true);
   const chatExit=page.locator('.wf-chat-exit'),exitBox=await chatExit.boundingBox();
   assert(exitBox&&exitBox.y>=barBox.y+barBox.height-1,'chat navigation stays below the compact call bar');
   if(width===320||width===844)await capture(page,'call-compact-chat-'+width+'x'+height+'-ar');
   if(width===390){
     await page.evaluate(()=>{fixtureState.call.startedAt=new Date(Date.now()-65000).toISOString();emit();});
     await capture(page,'call-compact-chat-390-ar');await chatExit.click();
     assert.equal(await bar.isVisible(),true);assert.equal(await page.locator('#page-dashboard').isVisible(),true);
     const navBox=await page.locator('.navbar').boundingBox();assert(navBox&&navBox.y>=barBox.y+barBox.height-1,'program navigation stays below the compact call bar');
     await page.evaluate(()=>{window.actionBeforeTick=document.querySelector('.wf-calling-actions button');});
     const timer=await bar.innerText(),elapsed=timer.match(/\d+:\d{2}/)?.[0];assert(elapsed,'compact bar displays elapsed call time');
     await page.waitForFunction(previous=>{const value=document.querySelector('.wf-call-restore')?.textContent.match(/\d+:\d{2}/)?.[0];return value&&value!==previous;},elapsed,{timeout:4000});
     assert(await page.evaluate(()=>actionBeforeTick===document.querySelector('.wf-calling-actions button')),'the timer updates its text without rebuilding the call controls');
     await page.evaluate(()=>{fixtureState.connected=false;emit();});
     assert.match(await bar.innerText(),/إعادة الاتصال/);
     await page.evaluate(()=>{fixtureState.connected=true;emit();});
     assert.match(await bar.innerText(),/متصل/);
     assert(await page.evaluate(()=>managerStarts===1&&managerStops===0&&videoNodes[0]===document.querySelector('.wf-call-preview video')&&videoNodes[1]===document.querySelector('.wf-calling-videos video')&&videoNodes[0].srcObject===fixtureStream&&videoNodes[1].srcObject===peerStream),'navigation and elapsed-time updates retain the call manager and both media elements and streams');
     await capture(page,'call-compact-390x844');
     const mic=bar.locator('[data-call-compact="mic"]'),beforePress=await mic.boundingBox();
     await page.mouse.move(beforePress.x+beforePress.width/2,beforePress.y+beforePress.height/2);await page.mouse.down();
     await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-call-compact="mic"] svg')).transform!=='none',null,{timeout:1500});
     assert.deepEqual(await mic.boundingBox(),beforePress,'the press animates the glyph and keeps the compact touch target fixed');
     await page.mouse.move(0,height-1);await page.mouse.up();
     await page.emulateMedia({reducedMotion:'reduce'});
     await page.mouse.move(beforePress.x+beforePress.width/2,beforePress.y+beforePress.height/2);await page.mouse.down();
     assert.equal(await mic.locator('svg').evaluate(icon=>getComputedStyle(icon).transform),'none');
     await page.mouse.move(0,height-1);await page.mouse.up();
   }
   await page.locator('.wf-call-restore').getByRole('button',{name:'تشغيل الميكروفون'}).click();
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),true);
   assert.equal(await dialog.isVisible(),false,'compact mute does not restore the full call');
   await restore.click();await dialog.waitFor();await dialog.getByRole('button',{name:'تشغيل الكاميرا'}).click();
   assert.equal(await dialog.locator('.wf-call-preview').isVisible(),true);
   await page.evaluate(()=>{fixtureState.call.kind='audio';emit();});assert.equal(await dialog.getByRole('button',{name:'إيقاف الكاميرا'}).count(),0);
   await dialog.getByRole('button',{name:'اختيار مخرج الصوت'}).click();
   assert.equal(await remoteAudio.getAttribute('data-fixture-sink'),'fixture-output-2','voice and video both route incoming audio');
   await page.evaluate(()=>reconnectRemote());
   assert.equal(await remoteAudio.getAttribute('data-fixture-sink'),'fixture-output-2','the selected output is applied to a replacement peer stream');
   await dialog.getByRole('button',{name:'كتم الصوت'}).click();
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),false,'voice mutes the local media track');
   await dialog.getByRole('button',{name:'تشغيل الميكروفون'}).click();
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),true);
   await screenGeometry(page,width,height);
   const avatar=await dialog.locator('.wf-call-avatar').boundingBox();assert(avatar&&Math.abs(avatar.width-avatar.height)<1,'audio call keeps a round identity avatar');
   assert(Math.abs(avatar.x+avatar.width/2-width/2)<1,'audio avatar is centered in RTL');
   if(width===390)await capture(page,'call-audio-390x844');
   await page.evaluate(()=>{fixtureState.call.participants.push({id:crypto.randomUUID(),name:'Lina',status:'joined'},{id:crypto.randomUUID(),name:'Tarek',status:'invited'});emit();});
   const group=page.getByRole('dialog',{name:/Lina/});await group.getByText(/المشاركون 3\/4/).waitFor();
   assert.equal(await group.locator('.wf-calling-videos .wf-calling-tile:visible').count(),3);
   await group.getByText(/Tarek ·/).waitFor();await group.getByRole('button',{name:'تصغير المكالمة'}).click();
   await page.evaluate(()=>{const panel=document.querySelector('dialog.wf-calling-panel'),show=panel.showModal.bind(panel);window.reopened=0;panel.showModal=()=>{reopened++;return show();};});
   await bar.getByRole('button',{name:'إنهاء'}).click();assert.equal(await page.evaluate(()=>reopened),0,'compact hangup does not reopen the full call');
   assert.equal(await group.isVisible(),false);assert.equal(await restore.isVisible(),false);
   await page.getByText('انتهت المكالمة',{exact:true}).waitFor();
   assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('wf-call-minimized')),false,'ending releases the compact-bar inset');
   if(width===390)assert(Math.abs((await page.locator('.navbar').boundingBox()).y)<1,'ending releases the top bar space for app navigation');
   await page.evaluate(()=>{view.dispose();fixtureStream.getTracks().forEach(t=>t.stop());});
   assert.equal(await bar.count(),0,'disposing the call surface removes its compact bar');await page.close();
 }
});

test('remote audio waits for explicit output selection, survives stream changes privately and retires pending routes',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 t.after(()=>browser.close());
 const page=await browser.newPage();page.setDefaultTimeout(5000);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}));
 await page.goto('https://voice.test/');await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(async()=>{
   const source=await navigator.mediaDevices.getUserMedia({audio:true});
   const output={kind:'audiooutput',deviceId:'test-receiver',label:'Handset receiver',groupId:'handset'};
   let me=crypto.randomUUID();const peer=crypto.randomUUID();
   const f=window.routeFixture={selections:0,output,choice:output,available:[output],attempts:[],attachments:[],failure:null};
   let callbacks;
   Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>{
     if(f.failure==='enumerate')throw new DOMException('Denied','NotAllowedError');return f.available;
   }});
   Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:async()=>{
     f.selections++;if(f.failure==='picker')throw new DOMException('Cancelled','NotAllowedError');return f.choice;
   }});
   Object.defineProperty(HTMLMediaElement.prototype,'sinkId',{configurable:true,get(){return this.dataset.sink||'';}});
   HTMLMediaElement.prototype.setSinkId=function(id){
     if(id===''&&!f.deferSystem){this.dataset.sink='';return Promise.resolve();}
     return new Promise((resolve,reject)=>f.attempts.push({
       element:this,id,mutedAtStart:this.muted,accept:()=>{this.dataset.sink=id;resolve();},
       fail:()=>reject(new DOMException('Unavailable','NotFoundError'))
     }));
   };
   const descriptor=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'srcObject');
   Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{...descriptor,set(stream){
     if(stream)f.attachments.push({element:this,muted:this.muted,sink:this.sinkId});
     descriptor.set.call(this,stream);
   }});
   window.WFCallManager={create(options){callbacks=options;return {poll:async()=>{},stop(){}};}};
   f.mount=()=>{f.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>({userId:me}),can:()=>true},lang:'en'});};
   f.begin=()=>{f.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),kind:'audio',status:'active',callerId:me,
     participants:[{id:me,status:'joined'},{id:peer,status:'joined',name:'Caller'}]};callbacks.onState({call:f.call,connected:true});};
   f.replace=()=>{callbacks.onRemote(peer,null);callbacks.onRemote(peer,source);};
   f.closed=()=>callbacks.onState({call:null});f.dispose=()=>{f.view.dispose();};
   f.switchAccount=()=>{f.dispose();me=crypto.randomUUID();f.mount();f.begin();f.replace();};
   f.mount();f.begin();f.replace();
 });
 const dialog=page.getByRole('dialog',{name:'Caller'}),output=dialog.locator('[data-call-control="output"]');
 const remote=dialog.locator('.wf-calling-videos audio');
 const expectHeld=async()=>{await page.waitForFunction(()=>document.querySelector('dialog[open]')?.dataset.audioOutput==='held');assert.equal(await remote.evaluate(v=>v.muted),true);};
 await expectHeld();assert.equal(await page.evaluate(()=>routeFixture.selections),0,'the default never opens a picker or trusts a receiver label without a choice');
 await page.evaluate(()=>{routeFixture.failure='picker';});await output.click();await expectHeld();
 assert.equal(await page.evaluate(()=>routeFixture.attempts.length),0,'cancelled selection never starts routing');
 const fallback=dialog.locator('[data-call-output-confirm]');await fallback.waitFor();
 assert.equal(await remote.evaluate(v=>v.muted),true,'a rejected picker keeps audio suspended until explicit fallback consent');
 await fallback.click();await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 assert.equal(await dialog.getAttribute('data-audio-output'),'system');
 await page.evaluate(()=>{routeFixture.failure=null;});await output.click();
 await page.waitForFunction(()=>routeFixture.attempts.length===1);
 assert.equal(await remote.evaluate(v=>v.muted),true,'a chosen ID cannot unmute while the sink switch is pending');
 await page.evaluate(()=>routeFixture.attempts[0].fail());await expectHeld();
 await output.click();await page.waitForFunction(()=>routeFixture.attempts.length===2);
 await page.evaluate(()=>routeFixture.attempts[1].accept());await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 assert.equal(await dialog.getAttribute('data-audio-output'),'selected');
 assert.equal(await remote.evaluate(v=>v.sinkId),'test-receiver');
 await page.evaluate(()=>routeFixture.replace());await page.waitForFunction(()=>routeFixture.attempts.length===3);
 assert.equal(await remote.evaluate(v=>v.muted),true,'replacement stream cannot leak through a fresh element using default output');
 await page.evaluate(()=>routeFixture.attempts[2].accept());await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 await page.evaluate(()=>{routeFixture.available=[];navigator.mediaDevices.dispatchEvent(new Event('devicechange'));});await expectHeld();
 await page.evaluate(()=>{routeFixture.closed();routeFixture.available=[routeFixture.output];routeFixture.begin();routeFixture.replace();});await expectHeld();
 assert.equal(await page.evaluate(()=>routeFixture.attempts.length),3,'new calls must not inherit the previous choice');
 await output.click();await page.waitForFunction(()=>routeFixture.attempts.length===4);
 await page.evaluate(()=>{routeFixture.switchAccount();routeFixture.attempts[3].accept();});
 await expectHeld();
 assert.equal(await page.evaluate(()=>routeFixture.attempts[3].element.muted),true,'a stale output promise cannot start playback on a retired element');
 await output.click();await page.waitForFunction(()=>routeFixture.attempts.length===5);
 const nextOutput='other-receiver';
 await page.evaluate(id=>{
   navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
   routeFixture.choice={...routeFixture.output,deviceId:id};routeFixture.available.push(routeFixture.choice);
 },nextOutput);
 await output.click();
 assert.equal(await page.evaluate(()=>routeFixture.attempts.length),5,'a superseded hardware switch must settle before another can switch the same live element');
 await page.evaluate(()=>routeFixture.attempts[4].accept());await page.waitForFunction(()=>routeFixture.attempts.length===6);
 assert.equal(await remote.evaluate(v=>v.muted),true,'the obsolete physical switch completes in silence');
 await page.evaluate(()=>routeFixture.attempts[5].accept());await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 assert.equal(await remote.evaluate(v=>v.sinkId),nextOutput);
 await page.evaluate(()=>{
   Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:undefined});
   routeFixture.available=[{kind:'audioinput',deviceId:'input',label:'Input microphone'},{kind:'audiooutput',deviceId:'default',label:'Default'},{kind:'audiooutput',deviceId:'communications',label:'Communications'},routeFixture.output];
   navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
 });await expectHeld();await output.click();
 const listChoice=dialog.locator('[data-call-output-device]');
 await listChoice.waitFor();assert.equal(await listChoice.count(),1,'the in-app output list offers exposed specific outputs only');
 assert.match(await listChoice.innerText(),/Handset receiver/);assert.equal(await remote.evaluate(v=>v.muted),true,'listing permission-exposed devices never chooses one');
 await listChoice.click();await page.waitForFunction(()=>routeFixture.attempts.length===7);
 assert.equal(await remote.evaluate(v=>v.muted),true);await page.evaluate(()=>routeFixture.attempts[6].accept());
 await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 assert.equal(await remote.evaluate(v=>v.sinkId),'test-receiver');
 for(const failure of [null,'enumerate']){
   await page.evaluate(mode=>{routeFixture.failure=mode;routeFixture.available=[];navigator.mediaDevices.dispatchEvent(new Event('devicechange'));},failure);
   await expectHeld();await output.click();await dialog.locator('[data-call-output-confirm]').waitFor();
   assert.equal(await listChoice.count(),0);assert.equal(await remote.evaluate(v=>v.muted),true,'empty or denied enumeration keeps playback held behind system confirmation');
 }
 await page.evaluate(()=>{routeFixture.deferSystem=true;});await dialog.locator('[data-call-output-confirm]').click();
 await page.waitForFunction(()=>routeFixture.attempts.length===8);
 assert.equal(await remote.evaluate(v=>v.muted),true,'a pending return to system audio cannot play through the old specific sink');
 assert.equal(await output.isDisabled(),true);assert.equal(await dialog.locator('[data-call-control="speaker"]').isDisabled(),true);
 await page.evaluate(()=>{navigator.mediaDevices.dispatchEvent(new Event('devicechange'));routeFixture.attempts[7].accept();});await expectHeld();
 await output.click();await dialog.locator('[data-call-output-confirm]').click();
 await page.waitForFunction(()=>!document.querySelector('.wf-calling-videos audio').muted);
 assert.equal(await page.evaluate(()=>routeFixture.attempts.length),8,'a fresh explicit confirmation can use the already-restored default without invoking a blocked sink API');
 assert.equal(await dialog.getAttribute('data-audio-output'),'system');
 assert.equal(await remote.evaluate(v=>v.sinkId),'','explicit system-output confirmation retires the previously selected sink');
 assert.equal(await page.evaluate(()=>routeFixture.attempts.every(a=>a.mutedAtStart&&a.element instanceof HTMLAudioElement)),true);
 assert.equal(await page.evaluate(()=>routeFixture.attachments.every(a=>a.muted)),true,'all remote attachments were silent before autoplay');
 await page.evaluate(()=>routeFixture.dispose());
});

test('system output requires consent and audio controls stay readable in five languages at narrow phone width',async t=>{
 const browser=await launchPresentationBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:568}});page.setDefaultTimeout(5000);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><body></body></html>'}));
 await page.goto('https://voice.test/');
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await page.addStyleTag({content:'body{margin:0;font-family:Arial,sans-serif}'});
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 if(webkitPresentation)await page.context().grantPermissions(['microphone']);
 if(webkitPresentation&&!await page.evaluate(()=>!!navigator.mediaDevices?.getUserMedia)){
  t.diagnostic('This WebKit build has no microphone capture. It tests routing state and layout with simulated media; Chromium exercises native playback.');
  await installPresentationMedia(page);
  await page.evaluate(()=>{
   const playback=new WeakMap(),state=element=>{
    if(!playback.has(element))playback.set(element,{at:null,elapsed:0});
    return playback.get(element);
   };
   Object.defineProperty(HTMLMediaElement.prototype,'paused',{configurable:true,get(){return state(this).at===null;}});
   Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,get(){const {at,elapsed}=state(this);return elapsed+(at===null?0:(performance.now()-at)/1000);}});
   HTMLMediaElement.prototype.play=async function(){
    const current=state(this);if(current.at!==null||!this.srcObject?.getAudioTracks().length)return;
    current.at=performance.now();queueMicrotask(()=>this.dispatchEvent(new Event('playing')));
   };
   HTMLMediaElement.prototype.pause=function(){
    const current=state(this);if(current.at===null)return;
    current.elapsed+=(performance.now()-current.at)/1000;current.at=null;
    queueMicrotask(()=>this.dispatchEvent(new Event('pause')));
   };
  });
 }
 await page.evaluate(async()=>{
  Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:undefined});
  Object.defineProperty(HTMLMediaElement.prototype,'setSinkId',{configurable:true,value:undefined});
  const me=crypto.randomUUID(),peer=crypto.randomUUID();let callbacks;
  window.remoteStream=await navigator.mediaDevices.getUserMedia({audio:true});
  window.fixtureState={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:me,kind:'audio',status:'active',participants:[{id:me,status:'joined'},{id:peer,name:'Lina',status:'joined'}]},connected:true,muted:false};
  window.loseMicrophone=()=>{fixtureState.localMicrophone='unavailable';callbacks.onState(fixtureState);};
  window.WFCallManager={create(options){callbacks=options;return {poll:async()=>{},stop(){},
   micToggle(){fixtureState.muted=!fixtureState.muted;callbacks.onState(fixtureState);},
   async retryMicrophone(){fixtureState.retryingMicrophone=true;callbacks.onState(fixtureState);
    await new Promise(resolve=>{window.finishMicRetry=resolve;});
    fixtureState.retryingMicrophone=false;fixtureState.localMicrophone='ready';callbacks.onState(fixtureState);},
   finish(){fixtureState.call=null;callbacks.onState(fixtureState);}};}};
  window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>({userId:me}),can:()=>true}});callbacks.onState(fixtureState);
  callbacks.onRemote(peer,remoteStream);
  window.stageLateAudio=()=>{
   const carrier=window.callPresentationStream?callPresentationStream(false):new MediaStream();
   for(const track of carrier.getAudioTracks())carrier.removeTrack(track);
   callbacks.onRemote(peer,carrier);
   window.attachLateAudio=()=>{carrier.addTrack(remoteStream.getAudioTracks()[0]);callbacks.onRemote(peer,carrier);};
  };
 });
 const labels={ar:['كتم الصوت','تشغيل الميكروفون','كتم صوت الطرف الآخر','تصغير المكالمة','فتح شاشة المكالمة'],en:['Mute','Unmute','Mute incoming audio','Minimize call','Return to call'],
  tr:['Sessize al','Mikrofonu aç','Karşı tarafın sesini kapat','Aramayı küçült','Aramaya dön'],fr:['Couper micro','Activer micro','Couper le son reçu','Réduire l’appel','Revenir à l’appel'],
  ru:['Микрофон выкл.','Микрофон вкл.','Выключить звук собеседника','Свернуть звонок','Вернуться к звонку']};
 const microphones={ar:['الميكروفون غير متاح','إعادة توصيل الميكروفون'],en:['Microphone unavailable','Reconnect microphone'],
  tr:['Mikrofon kullanılamıyor','Mikrofonu yeniden bağla'],fr:['Micro indisponible','Reconnecter le micro'],ru:['Микрофон недоступен','Подключить микрофон']};
 for(const language of ['en','ar','tr','fr','ru']){
  const [mute,unmute,incoming,minimize,restore]=labels[language],[lostMic,retryMic]=microphones[language];
  await page.evaluate(language=>{document.documentElement.lang=language;view.updateLanguage();},language);
  const dialog=page.getByRole('dialog',{name:'Lina'});await screenGeometry(page,320,568);
  assert.equal(await dialog.getAttribute('dir'),language==='ar'?'rtl':'ltr');
  const avatar=await dialog.locator('.wf-call-avatar').boundingBox();assert(Math.abs(avatar.x+avatar.width/2-160)<1,'avatar follows '+language+' direction');
  if(language==='en'){
   const output=dialog.locator('[data-call-control="output"]'),confirmation=dialog.locator('[data-call-output-confirm]'),remote=dialog.locator('.wf-calling-videos audio');
   assert.equal(await dialog.getAttribute('data-audio-output'),'held');assert.equal(await remote.evaluate(el=>el.muted),true);
   await output.click();await confirmation.waitFor();
   assert.match(await dialog.innerText(),/speaker/i,'the fallback discloses that the device may use a speaker');
   assert.equal(await remote.evaluate(el=>el.muted),true,'opening system-output guidance does not authorize sound');
   assert.equal(await confirmation.innerText(),'Play through current device output');
   await remote.evaluate(el=>{
    const nativePlay=el.play.bind(el);el.play=function(){
     if(!el.muted&&!window.allowPlayback)return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
     if(!el.muted)window.retryWasActivated=navigator.userActivation?.isActive;return nativePlay();
    };
   });await confirmation.click();
   await page.waitForFunction(()=>document.querySelector('dialog[open]').dataset.audioOutput==='system'&&!document.querySelector('.wf-calling-videos audio').muted);
   await dialog.locator('[data-call-control="more"]').click();
   const retryPlay=dialog.getByRole('button',{name:'Play incoming audio',exact:true});await retryPlay.waitFor();
   assert.equal(await dialog.getAttribute('data-audio-playing'),'false','unmuted routing does not prove play() succeeded');
   await page.evaluate(()=>{window.allowPlayback=true;});await retryPlay.click();
   await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='true');
   assert.equal(await page.evaluate(()=>retryWasActivated),true,'retry invokes play directly in a user gesture');
   assert.equal(await retryPlay.count(),0);
   await remote.evaluate(el=>el.pause());await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='false');
   await retryPlay.waitFor();await retryPlay.click();await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='true');
   assert.equal(await remote.evaluate(el=>el.paused||el.muted),false);
   // WebKit may resume live media before the next automation round-trip.
   // Sample the actual pause event after the UI handler, then allow native play.
   const pausedState=await remote.evaluate(el=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('No native pause event')),4000);
    el.addEventListener('pause',()=>{
     clearTimeout(timer);
     const panel=el.closest('dialog'),button=panel.querySelector('[data-call-control="speaker"]');
     resolve([el.paused,panel.dataset.audioPlaying,button?.getAttribute('aria-label'),!!button?.getClientRects().length]);
    },{once:true});
    el.pause();
   }));
   assert.deepEqual(pausedState,[true,'false','Play incoming audio',true]);
   await remote.evaluate(el=>el.play());await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='true');
   assert.equal(await retryPlay.count(),0);
   await remote.evaluate(async el=>{
    const [track]=el.srcObject.getAudioTracks();
    // Simulate loss of incoming media while the browser independently pauses its renderer.
    Object.defineProperty(track,'muted',{configurable:true,value:true});
    track.dispatchEvent(new Event('mute'));
    const paused=new Promise(resolve=>el.addEventListener('pause',resolve,{once:true}));
    el.pause();await paused;
    delete track.muted;track.dispatchEvent(new Event('unmute'));
   });
   // WebKit may resume a live stream after unmute and emit playing. Read the
   // renderer and UI in one turn so a genuine transition cannot split assertions.
   await page.waitForFunction(()=>{
    const panel=document.querySelector('dialog[open]'),audio=panel.querySelector('.wf-calling-videos audio');
    const retry=panel.querySelector('[data-call-control="speaker"]')?.getAttribute('aria-label')==='Play incoming audio';
    return panel.dataset.audioPlaying===String(!audio.paused&&!audio.muted)&&retry===audio.paused;
   });
   // Model an OS interruption that remains paused until a user gesture.
   // Keep the real native stream and original play method for the retry.
   await remote.evaluate(el=>{
    const previous=el.play;
    Object.defineProperty(el,'paused',{configurable:true,get:()=>true});
    el.play=function(){delete el.paused;el.play=previous;return previous.call(el);};
    el.dispatchEvent(new Event('pause'));
   });
   assert.equal(await dialog.getAttribute('data-audio-playing'),'false','a paused renderer cannot be reported as audible');
   assert.equal(await retryPlay.count(),1,'an interrupted renderer offers one-tap playback');
   await retryPlay.click();await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='true');
   assert.equal(await remote.evaluate(el=>el.paused||el.muted),false);
   const playback=dialog.locator('[data-call-control="speaker"]');await playback.click();assert.equal(await remote.evaluate(el=>el.muted),true);
   await remote.evaluate(async el=>{el.pause();await el.play();});assert.equal(await remote.evaluate(el=>el.muted),true);
   assert.equal(await dialog.getAttribute('data-audio-playing'),'false','native playing must not override an intentional mute');
   await playback.click();assert.equal(await remote.evaluate(el=>el.muted),false);
   assert.equal(await page.evaluate(()=>fixtureState.muted),false,'changing incoming audio does not change the microphone');
   await page.evaluate(()=>stageLateAudio());
   await page.waitForFunction(()=>document.querySelector('.wf-calling-videos audio').dataset.audioReady==='true');
   assert.equal(await remote.evaluate(el=>el.srcObject?.getAudioTracks().length||0),0);
   await page.evaluate(()=>attachLateAudio());
   await page.waitForFunction(()=>document.querySelector('dialog').dataset.audioPlaying==='true'&&
    document.querySelector('.wf-calling-videos audio').currentTime>0);
   assert.equal(await dialog.locator('.wf-calling-videos video').evaluate(el=>el.muted),true);

  }
  await dialog.getByRole('button',{name:incoming,exact:true}).waitFor();
  await dialog.getByRole('button',{name:mute,exact:true}).click();assert.equal(await page.evaluate(()=>fixtureState.muted),true);
  await dialog.getByRole('button',{name:unmute,exact:true}).click();assert.equal(await page.evaluate(()=>fixtureState.muted),false);
  await dialog.getByRole('button',{name:minimize,exact:true}).click();assert.equal(await dialog.isVisible(),false);
  if(language==='en'){
   const active=await page.locator('.wf-calling-videos audio').evaluate(async el=>{
    const before=el.currentTime;await new Promise(resolve=>setTimeout(resolve,250));
    return !el.muted&&!el.paused&&el.currentTime>before;
   });
   assert.equal(active,true,'approved incoming audio must keep advancing in the compact call');
  }
  const compact=page.locator('.wf-call-restore'),returnButton=compact.getByRole('button',{name:new RegExp(restore)});
  assert.match(await returnButton.getAttribute('aria-label'),/Lina/);
  await page.evaluate(()=>loseMicrophone());
  assert((await returnButton.getAttribute('aria-label')).includes(lostMic));
  const compactRetry=compact.getByRole('button',{name:retryMic,exact:true});
  const target=await compactRetry.boundingBox();assert(target.width>=44&&target.height>=44);
  await compactRetry.click();assert.equal(await compactRetry.isDisabled(),true);
  await page.evaluate(()=>finishMicRetry());await compact.getByRole('button',{name:mute,exact:true}).waitFor();
  await returnButton.click();await dialog.waitFor();await page.evaluate(()=>loseMicrophone());
  assert((await dialog.getByRole('status').innerText()).includes(lostMic));await screenGeometry(page,320,568);
  if(['ar','en'].includes(language))await capture(page,'microphone-retry-320-'+language);
  const fullRetry=dialog.getByRole('button',{name:retryMic,exact:true});await fullRetry.click();
  assert.equal(await fullRetry.isDisabled(),true);await page.evaluate(()=>finishMicRetry());
  await dialog.getByRole('button',{name:mute,exact:true}).waitFor();
 }
 await page.evaluate(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')));
 await page.waitForFunction(()=>document.querySelector('dialog[open]').dataset.audioOutput==='held'&&document.querySelector('.wf-calling-videos audio').muted);
 await page.locator('dialog .wf-call-collapse').click();
 assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('wf-call-minimized')),true);
 assert.equal(await page.evaluate(()=>{
  const renderers=Array.from(document.querySelectorAll('.wf-calling-videos video,.wf-calling-videos audio'));
  view.dispose();remoteStream.getTracks().forEach(track=>track.stop());
  return renderers.length===2&&renderers.every(el=>el.muted&&el.paused&&!el.srcObject&&!el.isConnected);
 }),true,'disposal detaches and silences both media renderers');
 assert.equal(await page.locator('.wf-call-restore').count(),0);
 assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('wf-call-minimized')),false,'disposal while minimized releases app navigation');
});

test('foreground ringtone is gesture-unlocked, louder with bounded harmonics, and stops for mute, hide, answer or decline',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}));
 await page.goto('https://voice.test/');
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await page.evaluate(()=>{
  window.ringProbe={contexts:[],oscillators:[],vibrations:[],intervals:new Map(),serial:0,visibility:'visible'};
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>ringProbe.visibility});
  Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{ringProbe.vibrations.push(pattern);return true;}});
  window.setInterval=(fn,delay)=>{const id=++ringProbe.serial;ringProbe.intervals.set(id,{fn,delay});return id;};
  window.clearInterval=id=>ringProbe.intervals.delete(id);
  window.AudioContext=class {
   constructor(){this.state='suspended';this.currentTime=0;this.destination={};ringProbe.contexts.push(this);}
   resume(){this.state='running';return Promise.resolve();}
   close(){this.state='closed';return Promise.resolve();}
   createGain(){const node={events:[],connect(){return this;},disconnect(){}};
    node.gain=Object.fromEntries(['setValueAtTime','linearRampToValueAtTime','exponentialRampToValueAtTime','cancelScheduledValues'].map(method=>[method,(value,at)=>node.events.push({method,value,at})]));return node;}
   createOscillator(){const node={frequency:{value:0},stops:[],connect(gain){this.gain=gain;return gain;},disconnect(){},start(at){this.startAt=at;},stop(at){this.stops.push(at);}};ringProbe.oscillators.push(node);return node;}
  };
  // The production push snapshot's feedback is a status string, not sound prefs.
  window.WFPush={getSnapshot:()=>({feedback:'enabled'})};
  window.setRingPrefs=preferences=>{localStorage.setItem('wf-device-feedback-v1',JSON.stringify(preferences));dispatchEvent(new Event('wf-device-feedback'));};
  setRingPrefs({sound:true,vibration:true,volume:100});
  window.ringTimerCount=()=>[...ringProbe.intervals.values()].filter(timer=>timer.delay===3100).length;
  window.ringTick=()=>{for(const timer of [...ringProbe.intervals.values()])if(timer.delay===3100)timer.fn();};
  window.ringSummary=()=>ringProbe.oscillators.map(node=>({hz:node.frequency.value,start:node.startAt,stops:node.stops,
   peak:Math.max(0,...node.gain.events.filter(event=>event.method==='linearRampToValueAtTime').map(event=>event.value))}));
  const me=crypto.randomUUID(),peer=crypto.randomUUID();let callbacks;
  window.newIncoming=()=>{window.fixtureState={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'audio',status:'ringing',participants:[{id:me,status:'invited'},{id:peer,name:'Lina',status:'joined'}]},busy:false};callbacks?.onState(fixtureState);};
  newIncoming();
  window.startOutgoing=()=>{fixtureState.call={...fixtureState.call,id:crypto.randomUUID(),callerId:me,status:'ringing',
   participants:[{id:me,status:'joined'},{id:peer,status:'invited'}]};callbacks.onState(fixtureState);};
  window.connectOutgoing=()=>{fixtureState.call={...fixtureState.call,status:'active'};callbacks.onState(fixtureState);};
  window.WFCallManager={create(options){callbacks=options;return {poll:async()=>{},stop(){},
    accept(){fixtureState.busy=true;callbacks.onState(fixtureState);return new Promise(resolve=>{window.completeAnswer=()=>{fixtureState.busy=false;fixtureState.call.status='active';fixtureState.call.participants[0].status='joined';callbacks.onState(fixtureState);resolve();};});},
    decline(){fixtureState.busy=true;callbacks.onState(fixtureState);return new Promise(resolve=>{window.completeDecline=()=>{fixtureState.call=null;callbacks.onState(fixtureState);resolve();};});},
    finish(){fixtureState.call=null;callbacks.onState(fixtureState);}
  };}};
  window.callFixtureApi={getSession:()=>({userId:me}),can:()=>true};
 });
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{window.view=WFChatCallUI.mount({container:document.body,api:callFixtureApi});newIncoming();});
 assert.equal(await page.evaluate(()=>ringProbe.contexts.length),0,'incoming calls do not create audio before a user gesture');
 assert.equal(await page.evaluate(()=>ringTimerCount()),1);
 await page.getByRole('button',{name:'Enable call ringtone',exact:true}).evaluate(button=>button.click());
 assert.equal(await page.evaluate(()=>ringProbe.contexts.length),0,'a synthetic click cannot unlock the ringtone');
 await page.getByRole('button',{name:'Enable call ringtone',exact:true}).click();
 const phrase=await page.evaluate(()=>ringSummary());assert.equal(phrase.length,12,'one gesture starts four notes with three harmonics, once');
 for(let index=0;index<phrase.length;index+=3){
  const note=phrase.slice(index,index+3),peak=note.reduce((total,node)=>total+node.peak,0);
  assert(peak>.55&&peak<=.560001,'maximum summed peak keeps headroom below full scale');
  assert.equal(note[1].hz,note[0].hz*2);assert.equal(note[2].hz,note[0].hz*3);
  if(index+3<phrase.length)assert(Math.max(...note.map(node=>node.stops[0]))<phrase[index+3].start,'separate notes do not overlap');
 }
 await page.evaluate(()=>setRingPrefs({sound:true,vibration:true,volume:35}));
 const quieter=await page.evaluate(()=>ringSummary().slice(-12));
 assert(Math.abs(quieter.slice(0,3).reduce((sum,node)=>sum+node.peak,0)-.196)<.00001,'chosen 35% volume scales the entire chord');
 assert(quieter[0].peak>.055,'the new fundamental at the default volume is stronger than the old tone');
 await page.evaluate(()=>setRingPrefs({sound:false,vibration:false,volume:100}));
 const mutedCount=await page.evaluate(()=>ringProbe.oscillators.length);
 assert.equal(await page.evaluate(()=>ringProbe.vibrations.at(-1)),0,'disabling vibration cancels the current pattern');
 assert.equal(await page.evaluate(()=>ringProbe.oscillators.every(node=>node.stops.at(-1)===ringProbe.contexts[0].currentTime)),true,'mute cancels already scheduled notes immediately');
 await page.evaluate(()=>{ringProbe.contexts[0].currentTime=3.1;ringTick();setRingPrefs({sound:true,vibration:false,volume:0});ringTick();});
 assert.equal(await page.evaluate(()=>ringProbe.oscillators.length),mutedCount,'mute and zero volume schedule no sound');
 await page.evaluate(()=>setRingPrefs({sound:true,vibration:false,volume:100}));
 const beforeRepeat=await page.evaluate(()=>ringProbe.oscillators.length);
 await page.evaluate(()=>{ringProbe.contexts[0].currentTime=6.2;ringTick();ringTick();});
 assert.equal(await page.evaluate(()=>ringProbe.oscillators.length),beforeRepeat+12,'duplicate pulse calls cannot stack the phrase');
 await page.evaluate(()=>{ringProbe.visibility='hidden';document.dispatchEvent(new Event('visibilitychange'));});
 assert.equal(await page.evaluate(()=>ringTimerCount()),0,'hidden pages stop the foreground ringer');
 assert.equal(await page.evaluate(()=>ringProbe.oscillators.every(node=>node.stops.at(-1)<=6.2)),true);
 await page.evaluate(()=>{ringProbe.visibility='visible';document.dispatchEvent(new Event('visibilitychange'));});
 assert.equal(await page.evaluate(()=>ringTimerCount()),1,'visible unanswered call resumes one ringer only');
 await page.getByRole('button',{name:'Answer',exact:true}).click();
 assert.equal(await page.evaluate(()=>fixtureState.busy),true,'fixture holds the answer operation pending');
 assert.equal(await page.evaluate(()=>ringTimerCount()),0,'answer tap silences before media permission or network work finishes');
 assert.equal(await page.evaluate(()=>ringProbe.oscillators.every(node=>node.stops.at(-1)<=6.2)),true);
 await page.evaluate(()=>completeAnswer());
 await page.getByRole('button',{name:'Hang up',exact:true}).click();
 await page.evaluate(()=>newIncoming());assert.equal(await page.evaluate(()=>ringTimerCount()),1);
 await page.getByRole('button',{name:'Decline',exact:true}).click();
 assert.equal(await page.evaluate(()=>ringTimerCount()),0,'decline tap silences before the network response');
 await page.evaluate(()=>completeDecline());
 await page.evaluate(()=>{
  newIncoming();setRingPrefs({sound:true,vibration:true,volume:100});startOutgoing();
 });
 assert.deepEqual(await page.evaluate(()=>ringSummary().slice(-4).map(node=>node.hz)),[440,880,440,880]);
 assert.equal(await page.evaluate(()=>ringProbe.vibrations.at(-1)),0,'outgoing tone does not vibrate');
 await page.evaluate(()=>connectOutgoing());
 assert.equal(await page.evaluate(()=>ringTimerCount()),0,'answering stops the outgoing tone');
 await page.evaluate(()=>view.dispose());
 assert.equal(await page.evaluate(()=>ringProbe.intervals.size),0,'disposing clears both ringtone and call polling');
 assert.equal(await page.evaluate(()=>ringProbe.contexts[0].state),'closed');
});

test('a login gesture primes native Web Audio for a later incoming call and its ringing stops on disposal',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=user-gesture-required']});t.after(()=>browser.close());
 const page=await browser.newPage();page.setDefaultTimeout(5000);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="en"><body><button id="login">Sign in</button></body></html>'}));
 await page.goto('https://voice.test/');
 await page.addScriptTag({path:path.join(__dirname,'../modules/platform/push/wow-device-feedback.js')});
 const login=page.getByRole('button',{name:'Sign in'});
 await login.evaluate(button=>button.click());
 assert.equal(await page.evaluate(()=>WFDeviceFeedback.getAudioContext()),null,'automatic navigation never opens an audio context');
 await login.click();
 await page.waitForFunction(()=>WFDeviceFeedback.getAudioContext()?.state==='running');
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  const ctx=WFDeviceFeedback.getAudioContext(),meter=ctx.createAnalyser(),samples=new Float32Array(512);
  meter.fftSize=samples.length;
  // Monitor the same native gain nodes which the ringtone connects to the output.
  const create=ctx.createGain.bind(ctx);window.scheduledGains=0;
  ctx.createGain=()=>{const gain=create();gain.connect(meter);scheduledGains++;return gain;};
  window.peak=()=>{meter.getFloatTimeDomainData(samples);return samples.reduce((max,value)=>Math.max(max,Math.abs(value)),0);};
  const me=crypto.randomUUID(),other=crypto.randomUUID();let onState;
  window.WFCallManager={create(callbacks){onState=callbacks.onState;return {poll:async()=>{},stop(){}};}};
  window.view=WFChatCallUI.mount({container:document.body,api:{can:()=>true,getSession:()=>({userId:me})}});
  window.incoming=()=>onState({busy:false,call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),kind:'audio',status:'ringing',
   callerId:other,participants:[{id:me,status:'invited'},{id:other,name:'Lina',status:'joined'}]}});
  incoming();
 });
 // WFDeviceFeedback plays seven notes with three partials per note.
 const incomingGains=7*3;
 assert.equal(await page.evaluate(()=>scheduledGains),incomingGains,'one complete incoming chime schedules on the first snapshot');
 assert.equal(await page.getByRole('button',{name:'Enable call ringtone'}).count(),0);
 await page.waitForFunction(()=>peak()>.01);
 await page.evaluate(()=>view.dispose());
 await page.waitForFunction(()=>peak()<.0001);
 const tail=await page.evaluate(async()=>{
  let loudest=0;const until=performance.now()+2350;
  while(performance.now()<until){await new Promise(resolve=>setTimeout(resolve,20));loudest=Math.max(loudest,peak());}
  return {loudest,state:WFDeviceFeedback.getAudioContext().state,gains:scheduledGains};
 });
 assert(tail.loudest<.0001,'later scheduled notes are silent after disposal');
 assert.equal(tail.state,'running','the settings audio context remains available after a call surface is disposed');
 assert.equal(tail.gains,incomingGains,'disposal must prevent another chime');
});
test('Android ringing is handed to the call channel once per invitation and a trusted primary route gesture opens the scoped picker',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);
 const origin='https://markrobot.wowfurniture.com.tr/';
 await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<html lang="ar" style="font-family:system-ui,sans-serif"><body></body></html>'}));
 await page.goto(origin);await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID();window.audioPackets=[];
  window.MarkCallAudioPort={postMessage(raw){const msg=JSON.parse(raw);audioPackets.push(msg);
   queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id:msg.id,value:{status:msg.action==='ring'?'suppressed':'handled',ready:true,speaker:msg.action==='chooseOutput',label:msg.action==='chooseOutput'?'Speaker':'Receiver'}})}));}};
  window.WFCallManager={create(callbacks){window.emit=callbacks.onState;return {poll:async()=>{},stop(){},micToggle(){window.fixtureMuted=!window.fixtureMuted;callbacks.onState({call,muted:window.fixtureMuted});}};}};
  window.view=WFChatCallUI.mount({container:document.body,api:{can:()=>true,getSession:()=>({authenticated:true,userId:me})},lang:'ar'});
  window.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'audio',status:'ringing',participants:[{id:me,status:'invited'},{id:peer,status:'joined',name:'لينا أحمد'}]};
  emit({call});emit({call});
 });
 assert.equal(await page.evaluate(()=>audioPackets.filter(p=>p.action==='ring'&&p.callId===call.id&&p.roomId===call.roomId).length),1);
 assert.equal(await page.locator('.wf-calling-panel').getAttribute('data-mark-audio-active'),'0');
 await page.evaluate(()=>{call={...call,status:'active',participants:call.participants.map(p=>({...p,status:'joined'}))};emit({call,connected:true});});
 const panel=page.locator('.wf-calling-panel'),button=panel.locator('.wf-calling-actions [data-call-control="output"]');
 await button.waitFor();await page.waitForFunction(()=>audioPackets.some(p=>p.action==='routeState'));
 assert.equal(await panel.getAttribute('data-mark-output'),'1');assert.equal(await panel.getAttribute('data-mark-incoming'),'0');
 assert.equal(await panel.getAttribute('data-mark-audio-active'),'1');
 assert.equal(await page.evaluate(()=>audioPackets.filter(p=>p.action==='stopRing').length),1);
 await page.waitForFunction(()=>document.querySelector('.wf-calling-actions [data-call-control="output"]')?.getAttribute('aria-pressed')==='false');
 const actionKeys=await panel.locator('.wf-calling-actions button').evaluateAll(nodes=>nodes.map(n=>n.dataset.callControl));
 assert.deepEqual(actionKeys,['output','camera','mic','more','share','hangup']);
 assert.equal(await panel.locator('[data-call-control="share"]').isDisabled(),true);
 assert.equal(await panel.locator('[data-call-control="camera"]').isDisabled(),true);
 const boxes=await panel.locator('.wf-calling-actions button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y];}));
 assert(boxes[0][0]>boxes[1][0]&&boxes[1][0]>boxes[2][0]&&boxes[0][1]===boxes[2][1]&&boxes[3][1]>boxes[0][1]);
 const more=panel.locator('[data-call-control="more"]');assert.equal(await panel.locator('.wf-call-utilities').isVisible(),false);
 await more.click();assert.equal(await panel.locator('.wf-call-utilities').isVisible(),true);await more.click();
 await capture(page,'audio-active-ar-390');
  await more.click();
  assert.equal(await panel.locator('.wf-voice-trigger,[data-call-control=waveform]').count(),0);
  assert.equal(await panel.locator('[data-call-control=speaker]').count(),1);
 await panel.locator('[data-call-control="mic"]').click();assert.equal(await page.evaluate(()=>fixtureMuted),true);await more.click();
 await button.evaluate(el=>el.click());assert.equal(await page.evaluate(()=>audioPackets.some(p=>p.action==='chooseOutput')),false);
 await button.click();await page.waitForFunction(()=>audioPackets.some(p=>p.action==='chooseOutput'&&p.callId===call.id)&&document.querySelector('dialog').dataset.audioOutput==='system');
 await page.waitForFunction(()=>document.querySelector('.wf-calling-actions [data-call-control="output"]').getAttribute('aria-pressed')==='true');
 await page.evaluate(()=>dispatchEvent(new CustomEvent('mark-native-call-route',{detail:{callId:call.id,ready:true,label:'Receiver',speaker:false}})));
 assert.equal(await button.getAttribute('aria-pressed'),'false');
 await page.evaluate(()=>dispatchEvent(new CustomEvent('mark-native-call-route',{detail:{callId:call.id,ready:true,label:'Legacy route'}})));
 assert.equal(await button.getAttribute('aria-pressed'),null);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('mark-native-call-route',{detail:{callId:crypto.randomUUID(),ready:false}})));assert.equal(await panel.getAttribute('data-audio-output'),'system');
 await page.evaluate(()=>dispatchEvent(new CustomEvent('mark-native-call-route',{detail:{callId:call.id,ready:false}})));assert.equal(await panel.getAttribute('data-audio-output'),'held');
 await page.evaluate(()=>{emit({call:null});call={...call,id:crypto.randomUUID(),callerId:call.participants[0].id,status:'ringing'};emit({call});});
 assert.equal(await button.isDisabled(),true);await capture(page,'audio-outgoing-ar-390');
 await page.evaluate(()=>emit({call:null}));await panel.waitFor({state:'hidden'});await page.evaluate(()=>view.dispose());
});

test('an active Arabic voice call offers video in the dock and both consent choices fit a narrow screen',async t=>{
 const browser=await launchPresentationBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const origin='https://markrobot.wowfurniture.com.tr/';
 await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><body></body></html>'}));
 await page.goto(origin);
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  window.me=crypto.randomUUID();window.peer=crypto.randomUUID();window.upgrades=[];
  window.RTCPeerConnection||=class{};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw Error('Unexpected camera capture in consent UI');}}});
  window.WFCallManager={create(callbacks){
   window.emit=callbacks.onState;
   return {poll:async()=>{},stop(){},switchMode(mode){upgrades.push(mode);},decideVideo(id,accept){upgrades.push([id,accept]);}};
  }};
  window.view=WFChatCallUI.mount({container:document.body,api:{can:()=>true,getSession:()=>({userId:me})},lang:'ar'});
  window.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:me,kind:'audio',status:'active',
   canUpgradeVideo:true,participants:[{id:me,status:'joined'},{id:peer,status:'joined',name:'ليلى'}]};
  emit({call,connected:true});
 });
 const panel=page.locator('dialog[open]'),video=panel.locator('.wf-calling-actions [data-call-control="camera"]');
 await video.click();
 assert.deepEqual(await page.evaluate(()=>upgrades),['video']);
 const id=await page.evaluate(()=>{
  const id=crypto.randomUUID();call.videoUpgrade={id,status:'pending',targetId:me,requestedBy:peer,expiresAt:new Date(Date.now()+60000).toISOString()};emit({call,connected:true});return id;
 });
 assert(await video.isDisabled());
 for(const [key,value] of [['videoStay',false],['videoAccept',true]]){
  const action=panel.locator('[data-call-control="'+key+'"]'),box=await action.boundingBox();
  assert(box&&box.x>=0&&box.x+box.width<=321&&box.y>=0&&box.y+box.height<=641);
  await action.click();
  assert.deepEqual(await page.evaluate(()=>upgrades.at(-1)),[id,value]);
 }
 await page.evaluate(()=>{emit({call:null});view.dispose();});
});
