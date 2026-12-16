'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const src=path.join(__dirname,'../modules/chat/call-ui.js');
const base='https://markrobot.wowfurniture.com.tr';
const ua='Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.27 WowChatAndroid/1 WowLocalChat/1 WowLockedCall/1';

// Exercise the public renderer entry exactly as Android calls it. Only the
// transport, authenticated session and call manager are test doubles.
async function mount(browser,opts={}){
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,
  serviceWorkers:'block',reducedMotion:'reduce',userAgent:opts.ua||ua});
 p.setDefaultTimeout(4500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',route=>{
  if(route.request().isNavigationRequest())return route.fulfill({contentType:'text/html',
   body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app data-wf-account-state="ready"><body style="background:blue">UNRELATED WORKSPACE</body></html>'});
  return route.abort();
 });
 await p.goto((opts.base||base)+(opts.path||'/chat/#chat'));
 await p.addScriptTag({path:src});
 await p.evaluate(opts=>{
  window.RTCPeerConnection??=class {};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('No device capture in this fixture');}}});
  window.WFMarkChatApp=true;
  const actor=crypto.randomUUID(),peer=crypto.randomUUID();
  window.session={authenticated:true,userId:actor,workspaceId:crypto.randomUUID(),authGeneration:3,
    sessionId:crypto.randomUUID(),sessionVersion:2,currentAccount:{id:actor,sessionVersion:2,status:'active'}};
  window.rights={edit:true,checking:false};
  window.WFAccountAccess={isRevalidating:()=>rights.checking};
  if(!opts.noPort)window.MarkCallAudioPort={postMessage(raw){
   const {id}=JSON.parse(raw);
   queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id,value:{status:'handled',ready:true,speaker:false,label:'Receiver'}})}));
  }};
  window.effects=[];
  window.WFCallManager={create(callbacks){
    window.emit=callbacks.onState;window.remote=callbacks.onRemote;
    return {poll:async()=>{},stop(){},accept:async()=>{effects.push('accept');if(opts.fail)throw Error('Declined by server');},
     finish:async decline=>effects.push(decline?'decline':'end'),
     micToggle(){effects.push('mic');state.muted=!state.muted;emit(state);},
     async cameraToggle(){effects.push('video');const track=state.localStream?.getVideoTracks()[0];if(track)track.enabled=!track.enabled;emit(state);}
    };
  }};
  window.ui=WFChatCallUI.mount({container:document.body,api:{getSession:()=>session,can:()=>rights.edit}});
  window.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),kind:opts.kind||'video',callerId:peer,status:'ringing',
    createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+45000).toISOString(),
    participants:[{id:actor,name:'Local',status:'invited'},{id:peer,name:'Caller',status:'joined'}]};
  window.state={call,connected:false,muted:false};emit(state);
  window.key={eventId:crypto.randomUUID(),callId:call.id,roomId:call.roomId,kind:call.kind};
  window.command=(op,change={})=>WOWLockedCall({...key,op,...change});
  window.join=()=>{
    call.status='active';call.participants[0].status='joined';state.connected=true;
    emit(state);
  };
 },opts);
 return {p,errors};
}

for(const engine of [chromium,webkit])test(engine.name()+' lock renderer scopes invitations, authorization and controls',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const {p,errors}=await mount(browser);
 assert.equal(await p.evaluate(()=>typeof WOWLockedCall),'function');
 const blocked=await p.evaluate(()=>{
  const out=[command('sample'),command('mic'),command('video'),command('end'),command('settings')];
  for(const change of [{roomId:'other'},{callId:'other'},{kind:'audio'},{eventId:''}])out.push(command('accept',change));
  session.authenticated=false;out.push(command('accept'));session.authenticated=true;
  rights.checking=true;out.push(command('accept'));rights.checking=false;
  rights.edit=false;out.push(command('accept'));rights.edit=true;
  state.busy=true;out.push(command('accept'));state.busy=false;
  call.participants[0].status='left';out.push(command('accept'));call.participants[0].status='invited';
  const incoming=call.callerId;call.callerId=session.userId;out.push(command('accept'));call.callerId=incoming;
  return {out,effects};
 });
 assert.deepEqual(blocked.effects,[]);assert.ok(blocked.out.every(item=>item===null));
 const pair=await p.evaluate(()=>[command('accept'),command('accept'),command('video'),command('mic')]);
 assert.ok(pair.every(r=>r.state==='joining'&&!r.mic&&!r.video&&!r.frame));
 assert.deepEqual(await p.evaluate(()=>effects),['accept']);
 await p.evaluate(()=>join());
 assert.equal(await p.evaluate(()=>command('sample').state),'active');
 assert.ok(await p.evaluate(()=>['mic','video','end'].every(op=>
   ['eventId','callId','roomId','kind'].every(k=>command(op,{[k]:k==='kind'?'audio':'other'})===null))));
 await p.evaluate(()=>{rights.checking=true;command('mic');rights.checking=false;rights.edit=false;command('video');rights.edit=true;});
 assert.deepEqual(await p.evaluate(()=>effects),['accept']);
 await p.evaluate(()=>{command('mic');command('video');command('video');});
 assert.deepEqual(await p.evaluate(()=>effects),['accept','mic','video']);
 assert.equal(await p.evaluate(()=>{session.authGeneration++;return command('mic').state;}),'ended');
 assert.equal(await p.evaluate(()=>{session.authGeneration--;return command('accept').state;}),'ended');
 assert.deepEqual(await p.evaluate(()=>effects),['accept','mic','video']);
 assert.equal(await p.evaluate(()=>{ui.dispose();return typeof WOWLockedCall;}),'undefined');
 assert.deepEqual(errors,[]);await p.close();
 const audio=await mount(browser,{kind:'audio'});
 assert.deepEqual(await audio.p.evaluate(()=>{
  command('accept');join();command('video');command('mic');command('end');command('end');return effects;
 }),['accept','mic','end']);
 assert.deepEqual(audio.errors,[]);await audio.p.close();
});

test('bridge is absent in normal chat, outside signed origin, for other routes and without the native port',async t=>{
 const browser=await chromium.launch();t.after(()=>browser.close());
 for(const opts of [{ua:ua.split(' WowLockedCall')[0]},{base:'https://fixture.invalid'},{path:'/'},{noPort:true}]){
  const {p,errors}=await mount(browser,opts);
  assert.equal(await p.evaluate(()=>typeof WOWLockedCall),'undefined');assert.deepEqual(errors,[]);await p.close();
 }
 const failed=await mount(browser,{fail:true});
 await failed.p.evaluate(()=>command('accept'));
 assert.equal(await failed.p.evaluate(()=>command('sample').state),'ended');
 assert.deepEqual(await failed.p.evaluate(()=>effects),['accept']);
});

test('video samples contain only the live remote caller, bounded JPEG frames, no screen or local pixels',async t=>{
 const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});t.after(()=>browser.close());
 const {p,errors}=await mount(browser);
 await p.evaluate(async()=>{
  const paint=color=>{
   const c=document.createElement('canvas');c.width=960;c.height=540;
   const draw=()=>{const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);};
   draw();const stream=c.captureStream(15);setInterval(draw,65);return stream;
  };
  window.stream=paint('#00ff00'); // Remote green. Local preview red. Workspace blue.
  const local=paint('#ff0000'),tone=new AudioContext(),sink=tone.createMediaStreamDestination();
  local.addTrack(sink.stream.getAudioTracks()[0]);
  command('accept');state.localStream=local;join();
 });
 const noRemote=await p.evaluate(()=>command('sample'));
 assert.ok(noRemote.mic&&noRemote.video&&!noRemote.frame);
 await p.evaluate(()=>remote(call.callerId,stream));
 await p.waitForFunction(()=>!!command('sample')?.frame);
 const rendered=await p.evaluate(async()=>{
  const result=command('sample'),image=new Image();image.src=result.frame;await image.decode();
  const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.drawImage(image,0,0);
  return {shape:Object.keys(result).sort(),width:image.width,height:image.height,pixel:[...ctx.getImageData(5,5,1,1).data],
    jpeg:result.frame.startsWith('data:image/jpeg;base64,')&&result.frame.length<150000};
 });
 assert.deepEqual(rendered.shape,['callId','frame','mic','roomId','state','video']);
 assert.ok(rendered.jpeg);assert.equal(rendered.width,480);assert.equal(rendered.height,270);
 const [r,g,b]=rendered.pixel;assert.ok(g>230&&r<18&&b<18,'only remote green can cross the bridge');
 assert.equal(await p.evaluate(()=>command('mic').mic),false);
 assert.equal(await p.evaluate(()=>command('video').video),false);
 assert.deepEqual(await p.evaluate(()=>{
  const track=stream.getVideoTracks()[0],samples=[],sample=()=>samples.push(!!command('sample')?.frame);
  call.participants[1].status='left';sample();call.participants[1].status='joined';
  track.enabled=false;sample();track.enabled=true;
  track.getSettings=()=>({displaySurface:'monitor'});sample();
  stream.addTrack(state.localStream.getVideoTracks()[0].clone());stream.getVideoTracks()[1].enabled=true;sample();
  remote(call.callerId,null);sample();return samples;
 }),[false,false,false,false,false]);
 assert.equal(await p.evaluate(()=>command('end').state),'ended');assert.deepEqual(errors,[]);
});
