const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');

async function capture(page,name){
 if(!process.env.CALL_SCREENSHOTS_DIR)return;
 await fs.mkdir(process.env.CALL_SCREENSHOTS_DIR,{recursive:true});
 await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,name+'.png')});
}
async function screenGeometry(page,width,height){
 const dialog=page.locator('dialog.wf-calling-panel[open]'),box=await dialog.boundingBox();
 for(const [key,value] of Object.entries({x:0,y:0,width,height}))assert(Math.abs(box[key]-value)<1,'call canvas '+key+' covers the viewport');
 const controls=await dialog.locator('button:visible').evaluateAll(buttons=>buttons.map(button=>{
   const rect=button.getBoundingClientRect(),svg=button.querySelector('svg'),icon=svg?.getBoundingClientRect();
   return {name:button.getAttribute('aria-label'),x:rect.x,y:rect.y,width:rect.width,height:rect.height,
     right:rect.right,bottom:rect.bottom,iconWidth:icon?.width,iconHeight:icon?.height};
 }));
 for(const control of controls){
  assert(control.width>=44&&control.height>=44,control.name+' has a 44px touch target');
  assert(control.x>=0&&control.y>=0&&control.right<=width+1&&control.bottom<=height+1,control.name+' stays reachable inside the viewport');
  assert(control.iconWidth>=22&&control.iconWidth<=24&&control.iconHeight>=22&&control.iconHeight<=24,control.name+' uses the consistent icon size');
 }
 const actions=await dialog.locator('.wf-calling-actions').boundingBox();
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
 assert.equal(await inCall.isVisible(),false,'successful acceptance clears the permission failure');
 await page.evaluate(()=>{problem('NETWORK');emit({call,connected:true,muted:true});});
 assert.equal(await inCall.innerText(),'Offline','a local mute has not confirmed network recovery');
 await page.evaluate(()=>{window.call={...call};emit({call,connected:true});});
 assert.equal(await inCall.isVisible(),false,'a successful server status clears the old network failure');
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
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
   args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});t.after(()=>browser.close());
 for(const [width,height] of [[320,640],[390,844],[844,390],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height}});page.setDefaultTimeout(5000);
   await page.route('https://voice.test/',r=>r.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><body><main id="page-chat"><section class="wf-chat"><div id="test-chat"></div></section></main></body></html>'}));
   await page.goto('https://voice.test/');
   for(const css of ['styles.css','call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'../modules/chat',css)});
   await page.addStyleTag({content:'body{margin:0;font-family:Arial,sans-serif}'});
   await page.addScriptTag({path:path.join(__dirname,'../modules/chat/core.js')});
   await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
   await page.evaluate(async()=>{
     const me=crypto.randomUUID(),peer=crypto.randomUUID();
     window.vibrations=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{vibrations.push(pattern);return true;}});
     window.fixtureStream=await navigator.mediaDevices.getUserMedia({audio:true,video:true});
     const videoTrack=fixtureStream.getVideoTracks()[0],settings=videoTrack.getSettings.bind(videoTrack);
     videoTrack.getSettings=()=>({...settings(),facingMode:window.cameraFlips%2?'environment':'user'});
     window.outputSelections=0;
     Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:async()=>({deviceId:'fixture-output-'+(++outputSelections)})});
     HTMLMediaElement.prototype.setSinkId=async function(value){this.dataset.fixtureSink=value;};
     const state={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'video',status:'ringing',
       participants:[{id:me,status:'invited'},{id:peer,name:'لينا أحمد الزهراني',status:'joined'}]},busy:false,muted:false};
     let callbacks;
     window.emit=()=>callbacks.onState(state);
     window.fixtureState=state;
     window.reportNetworkFailure=()=>callbacks.onError('CALL_CONNECTION_FAILED');
     window.WFCallManager={create(options){callbacks=options;return {poll:async()=>{},selectRoom:async()=>{},stop(){},
       accept(){state.call.status='active';state.call.participants[0].status='joined';state.localStream=fixtureStream;emit();},
       micToggle(){state.muted=!state.muted;fixtureStream.getAudioTracks()[0].enabled=!state.muted;emit();},
       cameraToggle(){const track=fixtureStream.getVideoTracks()[0];track.enabled=!track.enabled;emit();},
       switchCamera(){window.cameraFlips=(window.cameraFlips||0)+1;emit();},
       finish(){state.call=null;emit();},decline(){state.call=null;emit();}
     };}};
     window.markConnected=()=>{state.connected=true;state.call.startedAt=new Date().toISOString();callbacks.onRemote(peer,fixtureStream.clone());emit();};
     window.reconnectRemote=()=>{callbacks.onRemote(peer,null);callbacks.onRemote(peer,fixtureStream.clone());};
     window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>({userId:me}),can:()=>true}});emit();
   });
   const dialog=page.getByRole('dialog',{name:'لينا أحمد الزهراني'});await dialog.waitFor();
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
   await dialog.locator('.wf-call-preview video').waitFor();await dialog.locator('.wf-calling-videos video').waitFor();
   await screenGeometry(page,width,height);
   const remoteVideo=dialog.locator('.wf-calling-videos video'),remoteBox=await remoteVideo.boundingBox();
   assert.equal(Math.round(remoteBox.width),width,'remote video reaches both viewport edges');
   assert.equal(Math.round(remoteBox.height),height,'remote video fills the viewport behind the controls');
   assert.equal(await remoteVideo.evaluate(el=>getComputedStyle(el).objectFit),'cover');
   const previewBox=await dialog.locator('.wf-call-preview').boundingBox();
   assert(previewBox.width<width*.4,'local preview becomes a separate corner tile after a remote video arrives');
   if(width===390)await capture(page,'call-video-390x844');
   await dialog.getByRole('button',{name:'اختيار مخرج الصوت'}).click();
   assert.equal(await page.evaluate(()=>outputSelections),1);
   assert.equal(await remoteVideo.getAttribute('data-fixture-sink'),'fixture-output-1','native output selection uses setSinkId');
   const mediaStable=await page.evaluate(()=>{
     const local=document.querySelector('.wf-call-preview video'),remote=document.querySelector('.wf-calling-videos video'),stream=remote.srcObject;
     fixtureState.connected=false;emit();
     const interrupted=document.querySelector('.wf-calling-header>span').textContent;
     reportNetworkFailure();const lost=document.querySelector('.wf-calling-header>span').textContent;
     fixtureState.connected=true;emit();
     if(!interrupted.includes('إعادة الاتصال')||lost!=='انقطع الاتصال')return false;
     return remote===document.querySelector('.wf-calling-videos video')&&stream===remote.srcObject&&local===document.querySelector('.wf-call-preview video')&&local.srcObject===fixtureStream;
   });assert(mediaStable,'a transient connecting state retains the same camera, media elements and streams');
   await dialog.getByRole('button',{name:'كتم صوت الطرف الآخر'}).click();
   assert.equal(await dialog.locator('.wf-calling-videos video').evaluate(el=>el.muted),true);
   await dialog.getByRole('button',{name:'تشغيل صوت الطرف الآخر'}).click();
   assert.equal(await dialog.locator('.wf-calling-videos video').evaluate(el=>el.muted),false);
   await dialog.getByRole('button',{name:'تبديل الكاميرا'}).click();
   assert.equal(await page.evaluate(()=>cameraFlips),1);
   assert.equal(await dialog.locator('.wf-call-preview video').evaluate(el=>getComputedStyle(el).transform),'none','rear camera is not mirrored');
   await page.evaluate(()=>{fixtureState.quality='fair';emit();});
   await dialog.getByText(/إشارة متوسطة/).waitFor();
   await dialog.getByRole('button',{name:'كتم الصوت'}).click();await dialog.getByRole('button',{name:'تشغيل الميكروفون'}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'تشغيل الميكروفون'}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),false);
   await dialog.getByText(/الميكروفون مكتوم/).waitFor();
   await dialog.getByRole('button',{name:'إيقاف الكاميرا'}).click();assert.equal(await dialog.locator('.wf-call-preview').isVisible(),false);
   await dialog.getByRole('button',{name:'تصغير المكالمة'}).click();assert.equal(await dialog.isVisible(),false);
   assert.equal(await page.evaluate(()=>fixtureStream.getVideoTracks()[0].readyState),'live');
   const restore=page.getByRole('button',{name:/فتح شاشة المكالمة/});assert.equal(await restore.evaluate(el=>el===document.activeElement),true);
   await page.locator('.wf-call-restore').getByRole('button',{name:'تشغيل الميكروفون'}).click();
   assert.equal(await page.evaluate(()=>fixtureStream.getAudioTracks()[0].enabled),true);
   await restore.click();await dialog.waitFor();await dialog.getByRole('button',{name:'تشغيل الكاميرا'}).click();
   assert.equal(await dialog.locator('.wf-call-preview').isVisible(),true);
   await page.evaluate(()=>{fixtureState.call.kind='audio';emit();});assert.equal(await dialog.getByRole('button',{name:'إيقاف الكاميرا'}).count(),0);
   await dialog.getByRole('button',{name:'اختيار مخرج الصوت'}).click();
   assert.equal(await remoteVideo.getAttribute('data-fixture-sink'),'fixture-output-2','voice and video both route incoming audio');
   await page.evaluate(()=>reconnectRemote());
   assert.equal(await remoteVideo.getAttribute('data-fixture-sink'),'fixture-output-2','the selected output is applied to a replacement peer stream');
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
   await group.getByText(/Tarek ·/).waitFor();await group.getByRole('button',{name:'إنهاء'}).click();
   assert.equal(await group.isVisible(),false);assert.equal(await restore.isVisible(),false);
   await page.getByText('انتهت المكالمة',{exact:true}).waitFor();
   await page.evaluate(()=>{view.dispose();fixtureStream.getTracks().forEach(t=>t.stop());});await page.close();
 }
});

test('audio controls stay readable and functional in five languages at narrow phone width',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:568}});page.setDefaultTimeout(5000);
 await page.route('https://voice.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><body></body></html>'}));
 await page.goto('https://voice.test/');
 await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await page.addStyleTag({content:'body{margin:0;font-family:Arial,sans-serif}'});
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{configurable:true,value:undefined});
  const me=crypto.randomUUID(),peer=crypto.randomUUID();let callbacks;
  window.fixtureState={call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:me,kind:'audio',status:'active',participants:[{id:me,status:'joined'},{id:peer,name:'Lina',status:'joined'}]},connected:true,muted:false};
  window.WFCallManager={create(options){callbacks=options;return {poll:async()=>{},stop(){},micToggle(){fixtureState.muted=!fixtureState.muted;callbacks.onState(fixtureState);},finish(){fixtureState.call=null;callbacks.onState(fixtureState);}};}};
  window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>({userId:me}),can:()=>true}});callbacks.onState(fixtureState);
 });
 const labels={ar:['كتم الصوت','تشغيل الميكروفون','كتم صوت الطرف الآخر','تصغير المكالمة','فتح شاشة المكالمة'],en:['Mute','Unmute','Mute incoming audio','Minimize call','Return to call'],
  tr:['Sessize al','Mikrofonu aç','Karşı tarafın sesini kapat','Aramayı küçült','Aramaya dön'],fr:['Couper micro','Activer micro','Couper le son reçu','Réduire l’appel','Revenir à l’appel'],
  ru:['Микрофон выкл.','Микрофон вкл.','Выключить звук собеседника','Свернуть звонок','Вернуться к звонку']};
 for(const [language,[mute,unmute,incoming,minimize,restore]] of Object.entries(labels)){
  await page.evaluate(language=>{document.documentElement.lang=language;view.updateLanguage();},language);
  const dialog=page.getByRole('dialog',{name:'Lina'});await screenGeometry(page,320,568);
  assert.equal(await dialog.getAttribute('dir'),language==='ar'?'rtl':'ltr');
  const avatar=await dialog.locator('.wf-call-avatar').boundingBox();assert(Math.abs(avatar.x+avatar.width/2-160)<1,'avatar follows '+language+' direction');
  if(language==='en'){
   await dialog.getByRole('button',{name:'Device audio output'}).click();
   await dialog.getByText('Use your device’s audio controls to choose a speaker or headphones.').waitFor();
   await dialog.getByRole('button',{name:'Device audio output'}).click();
  }
  await dialog.getByRole('button',{name:incoming,exact:true}).waitFor();
  await dialog.getByRole('button',{name:mute,exact:true}).click();assert.equal(await page.evaluate(()=>fixtureState.muted),true);
  await dialog.getByRole('button',{name:unmute,exact:true}).click();assert.equal(await page.evaluate(()=>fixtureState.muted),false);
  await dialog.getByRole('button',{name:minimize,exact:true}).click();assert.equal(await dialog.isVisible(),false);
  await page.getByRole('button',{name:restore+' · Lina',exact:true}).click();await dialog.waitFor();
 }
 await page.evaluate(()=>view.dispose());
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
 await page.evaluate(()=>{completeDecline();view.dispose();});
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
 assert.equal(await page.evaluate(()=>scheduledGains),12,'all four notes schedule immediately on the incoming snapshot');
 assert.equal(await page.getByRole('button',{name:'Enable call ringtone'}).count(),0);
 await page.waitForFunction(()=>peak()>.01);
 await page.evaluate(()=>view.dispose());
 await page.waitForFunction(()=>peak()<.0001);
 const tail=await page.evaluate(async()=>{
  let loudest=0;const until=performance.now()+1400;
  while(performance.now()<until){await new Promise(resolve=>setTimeout(resolve,20));loudest=Math.max(loudest,peak());}
  return {loudest,state:WFDeviceFeedback.getAudioContext().state,gains:scheduledGains};
 });
 assert(tail.loudest<.0001,'later scheduled notes are silent after disposal');
 assert.equal(tail.state,'running','the settings audio context remains available after a call surface is disposed');
 assert.equal(tail.gains,12);
});
