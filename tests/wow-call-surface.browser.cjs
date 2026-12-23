const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('WOW CHAT restores interrupted audio and matched native camera exactly once on return',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true});
 page.setDefaultTimeout(5000);
 // The WebView bridge is origin-scoped. Intercept every request locally.
 await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html data-wf-chat-app dir="rtl" lang="ar"><body></body></html>'}));
 await page.route('**/chat/wow-faces.svg*',r=>r.fulfill({path:path.join(__dirname,'../chat/wow-faces.svg'),contentType:'image/svg+xml'}));
 await page.route('**/chat/icon-192.png*',r=>r.fulfill({path:path.join(__dirname,'../chat/icon-192.png'),contentType:'image/png'}));
 await page.goto('https://markrobot.wowfurniture.com.tr/');
 for(const file of ['chat/access.css','modules/chat/styles.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'..',file)});
 for(const file of ['core','call-ui'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat',file+'.js')});
 await page.evaluate(async()=>{
  const me=crypto.randomUUID(),peer=crypto.randomUUID(),stream=await navigator.mediaDevices.getUserMedia({audio:true,video:true});
  const call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:me,kind:'video',status:'active',startedAt:new Date().toISOString(),
    participants:[{id:me,status:'joined'},{id:peer,status:'joined',name:'لينا'}]};
  window.state={call,connected:true,quality:'good',muted:false,localStream:stream,localCamera:'on'};
  window.session={userId:me,authenticated:true};
  window.stats={parks:0,restores:[],polls:0,plays:0,hints:[]};
  window.nativeEvent=(name,options={})=>dispatchEvent(new CustomEvent('mark-native-'+name,{detail:{actorId:me,callId:call.id,roomId:call.roomId,camera:true,...options}}));
  window.setHidden=hidden=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
   Object.defineProperty(document,'visibilityState',{configurable:true,value:hidden?'hidden':'visible'});
   document.dispatchEvent(new Event('visibilitychange'));
  };
  window.MarkCallAudioPort={postMessage(message){
   this.onmessage({data:JSON.stringify({id:JSON.parse(message).id,value:{status:'handled',ready:true,speaker:false}})});
  }};
  window.WFCallVideoEffects={supported:()=>true};
  window.WFCallManager={create(options){window.events=options;return {
   canResumeMedia(id){return id===state.call?.id&&!window.stale;},
   async setEffects(settings){state.effects=settings;options.onState(state);},
   networkPulse(id,changed){stats.hints.push(changed);},async poll(){stats.polls++;},stop(){},parkCamera(){stats.parks++;},async unparkCamera(camera){stats.restores.push(camera);},
   micToggle(){state.muted=!state.muted;options.onState(state);}
  };}};
  window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>session,can:()=>true}});
  events.onState(state);events.onRemote(peer,stream.clone());
 });
 const playing=flag=>page.waitForFunction(yes=>document.querySelector('dialog').dataset.audioPlaying===String(yes),flag);
 await playing(true);
 await page.evaluate(()=>{
  const audio=document.querySelector('.wf-calling-videos audio'),play=audio.play.bind(audio);
  audio.play=()=>{stats.plays++;return play();};
  setHidden(true);nativeEvent('task-detached');nativeEvent('task-attached');audio.pause();
 });
 await playing(false);
 assert.deepEqual(await page.evaluate(()=>stats.restores),[]);
 await page.evaluate(()=>{setHidden(false);dispatchEvent(new Event('pageshow'));});
 await playing(true);
 assert.deepEqual(await page.evaluate(()=>[stats.plays,stats.parks,stats.restores]),[1,1,[true]]);
 // WebView can pause a renderer without delivering pause, or miss visibilitychange altogether.
 await page.waitForFunction(()=>[...document.querySelectorAll('.wf-call-stage video')].filter(v=>v.srcObject&&!v.paused).length===2);
 await page.evaluate(()=>{
  stats.videoPlays=0;
  for(const video of document.querySelectorAll('.wf-call-stage video')){
   const play=video.play.bind(video);video.play=()=>{stats.videoPlays++;return play();};
  }
  window.interruptPlayers=async()=>{
   const audio=document.querySelector('.wf-calling-videos audio');
   const silent=new Promise(resolve=>audio.addEventListener('pause',e=>{e.stopImmediatePropagation();resolve();},{capture:true,once:true}));
   audio.pause();
   for(const video of document.querySelectorAll('.wf-call-stage video'))video.pause();
   await silent;
  };
  window.mediaCounts=()=>[stats.plays,stats.videoPlays];
 });
 await page.evaluate(async()=>{setHidden(true);await interruptPlayers();nativeEvent('call-resumed');});
 assert.deepEqual(await page.evaluate(()=>mediaCounts()),[1,0]);
 await page.evaluate(()=>{setHidden(false);dispatchEvent(new Event('pageshow'));nativeEvent('call-resumed');});
 assert.deepEqual(await page.evaluate(()=>mediaCounts()),[2,2],'resume both existing muted videos and the previously authorized audio once');
 const flowing=()=>page.waitForFunction(()=>[...document.querySelectorAll('.wf-calling-videos audio,.wf-call-stage video')].every(el=>!!el.srcObject&&!el.paused&&(el.tagName!=='VIDEO'||el.muted)));
 await flowing();
 await page.evaluate(async()=>{
  await interruptPlayers();
  nativeEvent('call-resumed',{roomId:crypto.randomUUID()});
  session.authenticated=false;nativeEvent('call-resumed');session.authenticated=true;
 });
 assert.deepEqual(await page.evaluate(()=>mediaCounts()),[2,2]);
 await page.evaluate(()=>{nativeEvent('call-resumed');nativeEvent('call-resumed');});
 await flowing();
 assert.deepEqual(await page.evaluate(()=>mediaCounts()),[3,4]);
 assert.deepEqual(await page.evaluate(()=>{
  nativeEvent('call-pulse',{actorId:'stale',networkChanged:true});
  nativeEvent('call-pulse',{roomId:'stale',networkChanged:true});
  session.authenticated=false;nativeEvent('call-pulse',{networkChanged:true});session.authenticated=true;
  nativeEvent('call-pulse',{networkChanged:true});
  return stats.hints;
 }),[true]);
 const frozenPulse=await page.evaluate(()=>{
  setHidden(true);
  const now=performance.now(),wall=Date.now;
  Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
  const polls=stats.polls;
  Date.now=()=>wall()+4000;
  nativeEvent('call-pulse');nativeEvent('call-pulse');
  Date.now=wall;delete performance.now;
  const delta=stats.polls-polls;setHidden(false);return delta;
 });
 assert.equal(frozenPulse,1,'wall time carries a native pulse through a frozen renderer clock');
 const beforeMute=await page.evaluate(()=>stats.plays);
 // A route reset after a phone interruption must never undo an explicit pause.
 await page.evaluate(()=>{
  document.querySelector('[data-call-control=speaker]').click();
  setHidden(true);nativeEvent('call-route',{ready:false});nativeEvent('call-route',{ready:true});
 });
 await page.waitForFunction(()=>document.querySelector('.wf-calling-videos audio').dataset.audioReady==='true'&&!document.querySelector('[data-call-control=speaker]').disabled);
 assert.deepEqual(await page.evaluate(()=>[stats.plays,document.querySelector('.wf-calling-videos audio').muted]),[beforeMute,true]);
 await page.evaluate(()=>setHidden(false));
 await playing(false);
 await page.evaluate(()=>document.querySelector('[data-call-control=speaker]').click());
 await playing(true);
 const checks=await page.evaluate(()=>{
  setHidden(true);nativeEvent('task-attached');nativeEvent('task-detached');setHidden(false);
  setHidden(true);nativeEvent('task-attached');session.authenticated=false;setHidden(false);session.authenticated=true;
  setHidden(true);
  const polls=stats.polls,now=performance.now()+3600,wall=Date.now;
  Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
  Date.now=()=>wall()-86400000;
  nativeEvent('call-pulse');nativeEvent('call-pulse');
  Date.now=wall;delete performance.now;
  const extraPolls=stats.polls-polls;setHidden(false);
  return [stats.restores,extraPolls];
 });
 assert.deepEqual(checks,[[true],1]);
 // A task or audio-route callback can precede the server's membership response.
 // No browser replay or native camera capture while that response is pending.
 const beforeRecheck=await page.evaluate(()=>stats.plays);
 await page.evaluate(async()=>{
  window.stale=true;
  setHidden(true);nativeEvent('task-detached');nativeEvent('task-attached');
  await interruptPlayers();
  setHidden(false);dispatchEvent(new Event('pageshow'));
  nativeEvent('call-resumed');events.onState(state);
 });
 assert.deepEqual(await page.evaluate(()=>[stats.plays,stats.restores]),[beforeRecheck,[true]],'stale native attach');
 await page.evaluate(async()=>{
  nativeEvent('call-route',{ready:false});nativeEvent('call-route',{ready:true});
  // Let the entire asynchronous route selection chain settle before checking play().
  await new Promise(resolve=>requestAnimationFrame(resolve));
 });
 assert.deepEqual(await page.evaluate(()=>[stats.plays,stats.restores]),[beforeRecheck,[true]],'stale native route');
 await page.evaluate(()=>{window.stale=false;events.onState(state);events.onState(state);});
 await playing(true);
 assert.deepEqual(await page.evaluate(()=>[stats.plays,stats.restores]),[beforeRecheck+1,[true,true]],'one verified recovery');
 // A detach supersedes an unconfirmed attach, even when membership later renews.
 await page.evaluate(()=>{
  window.stale=true;nativeEvent('task-detached');nativeEvent('task-attached');nativeEvent('task-detached');
  window.stale=false;events.onState(state);
 });
 assert.deepEqual(await page.evaluate(()=>stats.restores),[true,true]);
 await page.evaluate(()=>{state.connected=false;events.onState(state);});
 const status=page.locator('.wf-call-link-state');
 assert.match(await status.textContent(),/إعادة الاتصال/);
 assert.equal(await page.locator('dialog').getAttribute('data-call-quality'),null);
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 assert.equal(await status.evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
 await page.locator('.wf-call-collapse').tap();
 const bar=page.locator('.wf-call-restore');
 await bar.locator('[data-call-compact="mic"]').tap();
 assert.equal(await bar.locator('[data-call-compact="mic"]').getAttribute('aria-pressed'),'true');
 assert.match(await bar.locator('.wf-call-restore-state').textContent(),/^انقطع الاتصال.*إعادة الاتصال/);
 await bar.locator('button:first-child').press('Enter');
 await page.evaluate(()=>{state.connected=true;state.quality='poor';state.audioPriority=true;events.onState(state);});
 for(const [width,height] of [[320,568],[844,390],[820,1180],[1366,768]]){
  await page.setViewportSize({width,height});
  const box=await status.boundingBox();
  assert(box&&box.x>=0&&box.x+box.width<=width&&box.y>=0&&box.y+box.height<=height);
 }
 assert.match(await status.textContent(),/أولوية الصوت/);
 assert.match(await bar.locator('button:first-child').getAttribute('aria-label'),/أولوية الصوت/);
 await page.evaluate(()=>{state.audioPriority=false;events.onState(state);});
 assert.match(await status.textContent(),/^الشبكة ضعيفة/);
 assert.doesNotMatch(await status.textContent(),/أولوية الصوت/);
 assert.match(await bar.locator('button:first-child').getAttribute('aria-label'),/الشبكة ضعيفة/);
 // Backgrounds stay opt-in and can be switched without replacing the active call.
 await page.setViewportSize({width:390,height:844});
 await page.locator('[data-call-control=effects]').tap();
 const choices=page.locator('.wf-scene-cards');
 assert.deepEqual(await choices.locator('button').evaluateAll(nodes=>nodes.map(n=>n.value)),['off','blur','oasis','library','loft','coast']);
 assert.equal(await choices.locator('[aria-pressed=true]').getAttribute('value'),'off');
 const card=choices.locator('[value=oasis]');
 assert.equal(await card.getAttribute('aria-pressed'),'false');
 assert.equal(await card.innerText(),'فناء أخضر');
 assert.match(await card.locator('i').evaluate(el=>getComputedStyle(el).backgroundImage),/\/assets\/call-backgrounds\/oasis-thumb\.webp/);
 await card.tap();await page.waitForFunction(()=>state.effects?.background==='oasis');
 assert.equal(await card.getAttribute('aria-pressed'),'true');
 await page.locator('.wf-scene-cards [value=off]').tap();
 await page.waitForFunction(()=>state.effects?.background==='off');
 await page.locator('[data-call-control=effects]').tap();
 const beforeHold=await page.evaluate(()=>stats.plays);
 await page.evaluate(()=>{nativeEvent('call-route',{ready:false});setHidden(true);document.querySelector('.wf-calling-videos audio').pause();setHidden(false);});
 assert.deepEqual(await page.evaluate(()=>[stats.plays,document.querySelector('.wf-calling-videos audio').muted]),[beforeHold,true]);
 await page.evaluate(async()=>{
  state.call={...state.call,id:crypto.randomUUID(),kind:'audio',status:'ringing'};state.connected=false;
  state.muted=false;events.onState(state);
  const logo=new Image();logo.src='/chat/icon-192.png?v=822';await logo.decode();
 });
 const avatar=page.locator('.wf-call-avatar');
 assert(await avatar.isVisible());
 const stage=page.locator('.wf-call-stage');
 assert.match(await stage.evaluate(node=>getComputedStyle(node,'::before').maskImage),/wow-faces/);
 assert.equal(await avatar.innerText(),'لينا');
 assert.equal(await avatar.evaluate(node=>getComputedStyle(node,'::after').content),'none');
 assert.equal(await stage.evaluate(node=>getComputedStyle(node,'::before').animationName),'none');
 for(const [width,height] of [[320,568],[390,844],[844,390],[820,1180],[1366,768]]){
  await page.setViewportSize({width,height});
  const box=await avatar.boundingBox(),title=await page.locator('.wf-calling-header strong').boundingBox();
  assert(Math.abs(box.x+box.width/2-width/2)<1&&box.y>0&&box.y+box.height<title.y);
  if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-voice-'+width+'.png')});
 }
 await page.emulateMedia({reducedMotion:'no-preference'});
 assert.equal(await stage.evaluate(node=>getComputedStyle(node,'::before').animationName),'wowCallRipple');
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{
  const [me,peer]=state.call.participants;
  state.call={...state.call,id:crypto.randomUUID(),callerId:peer.id,participants:[{...me,status:'invited'},peer]};
  state.localStream=null;events.onState(state);
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('dialog').getAttribute('data-mark-incoming'),'1');
 if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-incoming.png')});
 await avatar.evaluate(async node=>{
  const img=new Image();img.src='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="blue"/></svg>';await img.decode();node.append(img);
 });
 assert.equal(await avatar.evaluate(node=>getComputedStyle(node,'::after').content),'none');
 assert(await avatar.locator('img').isVisible());
 assert.match(await stage.evaluate(node=>getComputedStyle(node,'::before').maskImage),/wow-faces/);
 assert.equal(await page.evaluate(()=>{events.onState({busy:true,call:null});return view.hasActiveCall();}),true);
 await page.evaluate(()=>view.dispose());
});
