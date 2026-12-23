'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
async function callFixture(t){
 const {voiceServiceFixture}=await import('./fixtures/voice-service.mjs');
 const db=await voiceServiceFixture();t.after(()=>db.db.close());
 const room=(await db.db.query('select wow_collab.direct_room($1,$2,$3) id',[db.workspace,db.people.worker.id,db.people.owner.id])).rows[0].id;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});t.after(()=>browser.close());
 const context=await browser.newContext(),origin='https://markrobot.wowfurniture.com.tr';
 await context.route('**/*',r=>r.request().url()===origin+'/'?r.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}):r.abort());
 const events=[];
 async function open(who){
  const page=await context.newPage();page.setDefaultTimeout(10000);
  await page.exposeFunction('voiceRpc',async(action,payload)=>{
   const verb=action.replace('chat.call.','');events.push([who,verb]);
   if(verb==='ice'){await db.request(who,'status',payload);return {iceServers:[],expiresIn:3600};}
   return db.request(who,verb,payload);
  });
  await page.goto(origin);for(const f of ['call-manager','call-ui'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat',f+'.js')});
  await page.evaluate(({id,organization,peerIds})=>{
   // The database fixture supplies separate real signed session actors; only the external realtime relay is local.
   const Peer=window.RTCPeerConnection;window.testPeers=[];
   window.RTCPeerConnection=class extends Peer{constructor(config){super(config);window.testPeers.push(this);}};
   window.WFCallRealtime={create(cfg){let channel;return {
    async connect(){await cfg.credentials();channel=new BroadcastChannel(cfg.topic);channel.onmessage=e=>cfg.onBroadcast(e.data);cfg.onStatus('connected');},
    isConnected:()=>!!channel,presence:()=>peerIds.map(key=>({key})),async broadcast(message){channel?.postMessage(message);},stop(){channel?.close();}
   };}};
   window.testActor=id;
   const getSession=()=>({authenticated:true,userId:id,workspaceId:organization,authGeneration:1,sessionVersion:1});
   window.routes=[];window.MarkCallAudioPort={postMessage(raw){const p=JSON.parse(raw);routes.push(p.action);
    const speaker=p.action==='chooseOutput';queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id:p.id,value:{status:'handled',ready:true,speaker,label:speaker?'Speaker':'Receiver'}})}));}};
   const create=WFCallManager.create;window.WFCallManager={create(opts){window.manager=create({...opts,onState(s){window.callState=s;opts.onState(s);}});return manager;}};
   // Freeze only this renderer’s scheduled ticks in the lock test. The native
   // pulse and real call manager must carry the membership check on their own.
   const interval=window.setInterval;
   window.setInterval=(callback,ms,...args)=>interval(()=>{if(!window.freezeTicks)callback(...args);},ms);
   window.ui=WFChatCallUI.mount({container:document.body,lang:'en',api:{can:()=>true,getSession,request:async(action,payload)=>{try{return await voiceRpc(action,payload);}catch(e){const code=String(e.message).match(/SESSION_(?:REVOKED|EXPIRED)|AUTH_REQUIRED|ACCESS_DENIED|VOICE_CALL_UNAVAILABLE/)?.[0];if(code)throw Object.assign(Error(code),{code,status:code==='VOICE_CALL_UNAVAILABLE'?404:code==='ACCESS_DENIED'?403:401});throw e;}},realtimeCredentials:async()=>({userId:id})}});
   window.setInterval=interval;
  },{id:db.people[who].id,organization:db.workspace,peerIds:['owner','worker','third'].map(name=>db.people[name].id)});
  return page;
 }
 return {db,room,open,events};
}
test('employee calls the owner across two signed sessions, transfers actual RTC audio, and selects the owner output',async t=>{
 const {db,room,open,events}=await callFixture(t);
 const a=await open('worker'),b=await open('owner');
 const call=await a.evaluate(room=>manager.start({id:room},'audio'),room);
 await b.evaluate(()=>manager.poll());const incoming=b.locator('dialog[open]');await incoming.waitFor();
 assert.equal(await incoming.locator('header strong').innerText(),'worker');
 assert.equal(await incoming.getAttribute('data-mark-call-active'),'0');
 const stranger=require('crypto').randomUUID();await assert.rejects(db.request('third','accept',{callId:call.id}));
 assert.equal(await b.evaluate(async(foreign)=>{await manager.notifyInvitation({callId:foreign,roomId:foreign});return manager.getState().call.id;},stranger),call.id);
 await incoming.getByRole('button',{name:'Answer',exact:true}).click();await b.waitForFunction(()=>callState.call?.status==='active');
 await a.evaluate(()=>manager.poll());
 for(const p of [a,b])await p.waitForFunction(()=>[...document.querySelectorAll('.wf-calling-videos audio')].some(x=>x.srcObject?.getAudioTracks().some(t=>t.readyState==='live')));
 await b.locator('.wf-calling-actions [data-call-control="output"]').click();await b.waitForFunction(()=>routes.includes('chooseOutput')&&document.querySelector('dialog').dataset.audioOutput==='system');
 await b.waitForFunction(()=>[...document.querySelectorAll('.wf-calling-videos audio')].some(x=>!x.muted&&!x.paused&&x.currentTime>.2));
 const live=await db.request('owner','status',{callId:call.id});assert.equal(live.status,'active');assert.equal(live.callerId,db.people.worker.id);
 assert(!events.some(([,v])=>v==='leave'||v==='end'||v==='decline'));
 await db.db.query('update public.wow_sessions set closed_at=now() where session_id=$1',[db.people.owner.sid]);
 await b.evaluate(()=>manager.poll());await b.waitForFunction(()=>!manager.getState().call);
 assert.equal(await b.evaluate(()=>manager.getState().localStream),null);
 assert.equal(await b.locator('[data-mark-call-active="1"]').count(),0);
 await a.evaluate(()=>manager.finish());assert.equal((await db.request('worker','history',{roomId:room})).history[0].status,'completed');
});

test('a live RTC call recovers a lost start report using the existing heartbeat and the SQL start time',async t=>{
 const {db,room,open,events}=await callFixture(t);
 const pages=await Promise.all([open('worker'),open('owner')]),[caller,owner]=pages;
 for(const page of pages)await page.evaluate(()=>{
  window.freezeTicks=true;
  const rpc=window.voiceRpc;
  window.voiceRpc=async(action,payload)=>{
   if(action==='chat.call.connected'&&!window.droppedStart){
    window.droppedStart=true;throw Error('NETWORK');
   }
   return rpc(action,payload);
  };
 });
 const call=await caller.evaluate(room=>manager.start({id:room},'audio'),room);
 await owner.evaluate(()=>manager.poll());await owner.getByRole('button',{name:'Answer',exact:true}).click();
 await owner.waitForFunction(()=>callState.call?.status==='active');await caller.evaluate(()=>manager.poll());
 for(const page of pages){
  await page.waitForFunction(()=>window.droppedStart&&callState.connected);
  await page.waitForFunction(()=>[...document.querySelectorAll('.wf-calling-videos audio')].some(x=>!x.paused&&x.currentTime>.2));
  assert(await page.evaluate(async()=>[...(await testPeers[0].getStats()).values()].some(r=>
   r.type==='inbound-rtp'&&r.kind==='audio'&&r.packetsReceived>0)));
 }
 const status=()=>db.request('worker','status',{callId:call.id});
 assert.equal((await status()).startedAt,null);
 for(const page of pages){
  await page.evaluate(async()=>{
   const now=performance.now.bind(performance);
   Object.defineProperty(performance,'now',{configurable:true,value:()=>now()+16000});
   await manager.poll();
  });
  await page.waitForFunction(()=>Number.isFinite(Date.parse(callState.call?.startedAt)));
  assert.equal(await page.evaluate(()=>callState.call.startedAt),(await status()).startedAt);
  assert.equal(await page.evaluate(()=>testPeers.length===1&&callState.connected),true);
 }
 assert.equal(events.filter(([,verb])=>verb==='connected').length,1);
 await caller.evaluate(()=>manager.finish(true));
 const history=(await db.request('worker','history',{roomId:room})).history;
 assert.equal(history[0].id,call.id);assert.equal(history[0].status,'completed');
});

for(const kind of ['audio','video'])test('a joined participant adds a third human to a live '+kind+' call without disclosing the original chat',async t=>{
 const {open,db,room,events}=await callFixture(t);
 const fs=require('node:fs/promises');
 await db.db.exec(await fs.readFile(path.join(__dirname,'../supabase/modules/call-live-invites.sql'),'utf8'));
 const [caller,owner,guest]=await Promise.all([open('worker'),open('owner'),open('third')]);
 const cid=(await caller.evaluate(({room,kind})=>manager.start({id:room},kind),{room,kind})).id;
 await owner.evaluate(()=>manager.poll());await owner.getByRole('button',{name:'Answer',exact:true}).click();
 await owner.waitForFunction(()=>callState.call?.status==='active');await caller.evaluate(()=>manager.poll());
 const target=db.people.third.id;
 assert((await caller.evaluate(()=>manager.invitePeople('third'))).some(p=>p.id===target));
 await caller.evaluate(id=>Promise.all([manager.invitePerson(id),manager.invitePerson(id)]),target);
 assert.equal(events.filter(([who,v])=>who==='worker'&&v==='invite').length,1);
 await guest.evaluate(()=>manager.poll());assert.equal(await guest.locator('dialog header strong').innerText(),'worker');
 await guest.getByRole('button',{name:'Answer',exact:true}).click();
 await guest.waitForFunction(()=>callState.call?.status==='active');
 await Promise.all([caller,owner].map(p=>p.evaluate(()=>manager.poll())));
 for(const page of [caller,owner,guest]){
  await page.waitForFunction(()=>callState.peers.length===2&&Array.from(document.querySelectorAll('.wf-calling-videos audio')).filter(e=>e.srcObject?.getAudioTracks().some(t=>t.readyState==='live')).length===2);
  await page.waitForFunction(async media=>{
   const inbound=await Promise.all(window.testPeers.filter(pc=>pc.connectionState==='connected').map(async pc=>[...(await pc.getStats()).values()].filter(r=>r.type==='inbound-rtp')));
   return inbound.length===2&&inbound.every(streams=>streams.some(r=>r.kind==='audio'&&r.packetsReceived>5&&r.bytesReceived>0)&&
     (media==='audio'||streams.some(r=>r.kind==='video'&&r.framesDecoded>2&&r.bytesReceived>0)));
  },kind);
  if(kind==='video')await page.waitForFunction(()=>Array.from(document.querySelectorAll('.wf-calling-videos video')).filter(e=>e.videoWidth>0&&e.readyState>=2).length===2);
 }
 assert.equal((await db.db.query('select count(*)::int n from wow_collab.members where room_id=$1 and account_id=$2',[room,target])).rows[0].n,0);
 assert.equal((await db.request('worker','status',{callId:cid})).participants.filter(p=>p.status==='joined').length,3);
 const hand=guest.locator('[data-call-control=hand]');
 await guest.evaluate(()=>manager.micToggle());
 assert.equal(await guest.evaluate(()=>callState.muted),true);
 await hand.click();
 await guest.waitForFunction(()=>callState.cues.some(c=>c.id===testActor&&c.key==='hand'));
 assert.equal(await guest.locator('.wf-team-cue-sheet[open]').count(),0);
 assert.equal(await hand.getAttribute('aria-pressed'),'true');
 assert.match(await guest.locator('.wf-team-cue-status').innerText(),/Your hand is raised/);
 assert.equal(await guest.evaluate(()=>callState.muted),true);
 assert(await guest.evaluate(()=>callState.localStream.getAudioTracks().every(t=>!t.enabled)));
 for(const page of [caller,owner]){
  await page.waitForFunction(id=>callState.cues.some(c=>c.id===id&&c.key==='hand'),target);
  assert.match(await page.locator('.wf-team-cue-status').innerText(),/would like to speak/);
 }
 await caller.evaluate(()=>manager.finish(true));
});

test('two people upgrade the same live audio connection to video only after consent', async t => {
 const {open,db,room,events}=await callFixture(t);
 const fs=require('node:fs/promises');
 for(const name of ['gallery','platform-companies','tenant-limits','tenant-seats','account-installations','platform-plan-entitlements','company-call-controls','call-live-invites','call-video-upgrade']){
  await db.db.exec(await fs.readFile(path.join(__dirname,'../supabase/modules',name+'.sql'),'utf8'));
 }
 const [caller,recipient]=await Promise.all([open('worker'),open('owner')]);
 const cid=(await caller.evaluate(room=>manager.start({id:room},'audio'),room)).id;
 await recipient.evaluate(()=>manager.poll());
 await recipient.getByRole('button',{name:'Answer',exact:true}).click();
 await recipient.waitForFunction(()=>callState.call?.status==='active');
 await caller.evaluate(()=>manager.poll());
 for(const p of [caller,recipient]){
  await p.waitForFunction(()=>callState.connected&&callState.call.canUpgradeVideo);
  await p.evaluate(()=>{window.originalPeer=testPeers.find(pc=>pc.connectionState==='connected');window.audioSender=originalPeer.getSenders().find(s=>s.track?.kind==='audio');});
 }
 const button=caller.locator('dialog .wf-calling-actions [data-call-control="camera"]');
 await button.click();
 await recipient.locator('[data-call-control="videoStay"]').click();
 await caller.waitForFunction(()=>callState.call.videoUpgrade?.status==='declined');
 assert.equal(await caller.evaluate(()=>callState.call.kind),'audio');
 await button.click();
 await recipient.locator('[data-call-control="videoAccept"]').click();
 for(const p of [caller,recipient]){
  await p.waitForFunction(()=>callState.call.kind==='video');
  assert.equal(await p.evaluate(()=>callState.localStream.getVideoTracks().some(t=>t.enabled)),false);
  assert.equal(await p.locator('.wf-calling-panel').getAttribute('data-mark-camera-active'),'0');
 }
 for(const p of [caller,recipient])await p.evaluate(()=>manager.cameraToggle());
 for(const p of [caller,recipient]){
  await p.waitForFunction(async()=>{const stats=[...(await originalPeer.getStats()).values()];return ['audio','video'].every(kind=>stats.some(s=>s.type==='inbound-rtp'&&s.kind===kind&&s.bytesReceived>0&&(kind!=='video'||s.framesDecoded>2)));});
  assert.equal(await p.evaluate(()=>callState.call.id),cid);
  await p.locator('.wf-call-collapse').click();
  const compact=p.locator('.wf-call-restore');
  assert.equal(await compact.getAttribute('data-mark-call-id'),cid);
  assert.equal(await compact.getAttribute('data-mark-camera-active'),'1');
  assert.equal(await compact.getAttribute('data-mark-call-active'),'1');
  assert.equal(await p.evaluate(()=>originalPeer.getSenders().includes(audioSender)&&audioSender.track?.readyState==='live'&&originalPeer.connectionState==='connected'),true);
 }
 const identity={callId:cid,roomId:room,actorId:db.people.worker.id,camera:true};
 await caller.bringToFront();
 await caller.evaluate(detail=>{
  window.firstCamera=callState.localStream.getVideoTracks()[0];
  window.nativeEvent=(type,scope)=>dispatchEvent(new CustomEvent('mark-native-'+type,{detail:scope}));
  nativeEvent('task-detached',{...detail,actorId:crypto.randomUUID()});
 },identity);
 assert.equal(await caller.evaluate(()=>firstCamera.readyState),'live');
 await caller.evaluate(detail=>nativeEvent('task-detached',detail),identity);
 await caller.waitForFunction(()=>firstCamera.readyState==='ended'&&callState.localCamera==='off');
 await recipient.waitForFunction(()=>Object.values(callState.remoteCameras).includes('off'));
 await caller.evaluate(detail=>{nativeEvent('task-attached',detail);nativeEvent('show-call',detail);},identity);
 await caller.waitForFunction(()=>callState.localCamera==='on'&&document.querySelector('.wf-calling-panel').open);
 const decoded=()=>originalPeer.getStats().then(stats=>Array.from(stats.values()).find(s=>s.type==='inbound-rtp'&&s.kind==='video')?.framesDecoded||0);
 const before=await recipient.evaluate(decoded);
 await recipient.waitForFunction(async count=>[...(await originalPeer.getStats()).values()].some(s=>s.kind==='video'&&s.type==='inbound-rtp'&&s.framesDecoded>count+3),before);
 assert.equal(await caller.evaluate(()=>originalPeer.getSenders().includes(audioSender)&&audioSender.track.readyState==='live'),true);
 assert(!events.some(([,v])=>['leave','end','decline'].includes(v)));
 await caller.evaluate(()=>manager.finish(true));
});

test('one RTC connection carries live video and audio through compact, Android PiP and full screen',async t=>{
 const {open,room,events}=await callFixture(t);
 const [caller,recipient]=await Promise.all([open('worker'),open('owner')]);
 await recipient.addStyleTag({path:path.join(__dirname,'../modules/chat/call-ui.css')});
 await recipient.evaluate(()=>document.documentElement.dataset.wfAccountState='ready');
 await caller.evaluate(room=>manager.start({id:room},'video'),room);
 await recipient.evaluate(()=>manager.poll());
 await recipient.getByRole('button',{name:'Answer',exact:true}).click();
 await recipient.waitForFunction(()=>callState.call?.status==='active');
 await caller.evaluate(()=>manager.poll());
 await recipient.waitForFunction(()=>callState.connected&&document.querySelector('.wf-calling-videos video')?.videoWidth>0);
 await recipient.evaluate(()=>{
  window.connection=testPeers[0];
  window.camera=callState.localStream.getVideoTracks()[0];
  window.picture=document.querySelector('.wf-calling-videos video').srcObject.getVideoTracks()[0];
  window.inbound=async()=>{
   const stats=[...(await connection.getStats()).values()].filter(s=>s.type==='inbound-rtp');
   return [stats.find(s=>s.kind==='video')?.framesDecoded||0,stats.find(s=>s.kind==='audio')?.packetsReceived||0];
  };
 });
 async function advancing(selector){
  await recipient.locator(selector).waitFor();
  const before=await recipient.evaluate(()=>inbound());
  const deadline=Date.now()+10000;
  let after;
  do{
   await new Promise(resolve=>setTimeout(resolve,100));
   after=await recipient.evaluate(()=>inbound());
  }while((after[0]<before[0]+4||after[1]<before[1]+4)&&Date.now()<deadline);
  t.diagnostic(JSON.stringify({selector,before,after}));
  assert(after[0]>=before[0]+4&&after[1]>=before[1]+4,'decoded frames and audio packets advance');
  assert(await recipient.evaluate(selector=>{
   const video=document.querySelector(selector);
   return video.videoWidth>0&&!video.paused&&video.muted&&video.srcObject?.getVideoTracks()[0]===picture&&
    testPeers.length===1&&camera===callState.localStream.getVideoTracks()[0];
  },selector),'the original remote track is playing and the camera was not replaced');
 }
 await recipient.locator('.wf-call-collapse').click();
 await advancing('.wf-call-floating video');
 assert.equal(await recipient.locator('.wf-calling-panel').getAttribute('data-mark-mini-pip'),'1');
 await recipient.evaluate(()=>document.documentElement.toggleAttribute('data-mark-native-pip',true));
 await advancing('.wf-call-floating video');
 await recipient.evaluate(()=>document.documentElement.removeAttribute('data-mark-native-pip'));
 await recipient.locator('.wf-call-floating-restore').click();
 await advancing('.wf-calling-videos video');
 assert(!events.some(([,verb])=>['leave','end','decline'].includes(verb)));
 await caller.evaluate(()=>manager.finish(true));
 await recipient.evaluate(()=>manager.poll());
 await recipient.waitForFunction(()=>!manager.getState().call&&!document.querySelector('.wf-call-floating video').srcObject);
});

test('video call stays live beyond the server lease with both pages hidden and a simulated native pulse',async t=>{
 const {open,db,room,events}=await callFixture(t);
 const pages=await Promise.all([open('worker'),open('owner')]);
 const [a,b]=pages;
 const cid=(await a.evaluate(room=>manager.start({id:room},'video'),room)).id;
 await b.evaluate(()=>manager.poll());
 await b.getByRole('button',{name:'Answer',exact:true}).click();
 await b.waitForFunction(()=>callState.call?.status==='active');await a.evaluate(()=>manager.poll());
 for(const page of pages){
  await page.waitForFunction(()=>callState.connected&&callState.localCamera==='on');
  await page.evaluate(()=>{
   window.originalPeer=testPeers[0];window.originalMic=callState.localStream.getAudioTracks()[0];
   window.counters=async()=>{
    const inbound=[...(await originalPeer.getStats()).values()].filter(s=>s.type==='inbound-rtp');
    return {packets:inbound.find(s=>s.kind==='audio')?.packetsReceived||0,frames:inbound.find(s=>s.kind==='video')?.framesDecoded||0};
   };
   window.visibility=hidden=>{
    window.freezeTicks=hidden;
    if(hidden){
     const stamp=performance.now();
     Object.defineProperty(performance,'now',{configurable:true,value:()=>stamp});
    }else delete performance.now;
    Object.defineProperties(document,{hidden:{configurable:true,value:hidden},visibilityState:{configurable:true,value:hidden?'hidden':'visible'}});
    document.dispatchEvent(new Event('visibilitychange'));
   };
  });
  await page.waitForFunction(async()=>{const c=await counters();return c.packets>6&&c.frames>2;});
 }
 const first=await Promise.all(pages.map(p=>p.evaluate(()=>counters())));
 const mark=events.length;
 // Hold the first status response on one endpoint beyond several renewals.
 // Its eventual stale answer must not unwind the still-active session.
 const extended=process.env.WOW_LONG_CALL==='1';
 if(extended)await a.evaluate(()=>{
  const rpc=voiceRpc;
  window.voiceRpc=async(action,payload)=>{
   if(action==='chat.call.status'&&!window.releaseStatus){
    return new Promise(resolve=>{window.releaseStatus=()=>resolve(null);});
   }
   return rpc(action,payload);
  };
 });
 for(const p of pages)await p.evaluate(()=>visibility(true));
 // Exercise actual media for longer than the server's 50s no-heartbeat cutoff
 // in the extended smoke run. The fixture supplies only the OS events.
 const rounds=extended?17:2;
 for(let i=0;i<rounds;i++){
  await new Promise(resolve=>setTimeout(resolve,4000));
  if(extended&&i===1)await a.evaluate(()=>{
   // Drop only the disconnected timer. The real peer must renegotiate once
   // via the verified Android watch, without waiting for the tab to wake.
   const pc=originalPeer,schedule=window.setTimeout,restart=pc.restartIce.bind(pc);
   window.observedRestarts=0;
   pc.restartIce=()=>{window.observedRestarts++;delete pc.connectionState;restart();};
   Object.defineProperty(pc,'connectionState',{configurable:true,get:()=>'disconnected'});
   window.setTimeout=(fn,delay,...args)=>delay===1800?-1:schedule(fn,delay,...args);
   try{pc.onconnectionstatechange();}finally{window.setTimeout=schedule;}
  });
  await Promise.all(pages.map(page=>page.evaluate(({callId,networkChanged})=>{
   const detail={callId,actorId:window.testActor,roomId:callState.call.roomId,networkChanged};
   dispatchEvent(new CustomEvent('mark-native-call-pulse',{detail}));
  },{callId:cid,networkChanged:extended&&i===1&&page===a})));
 }
 if(extended){
  assert.equal(await a.evaluate(()=>window.observedRestarts),1);
  await a.evaluate(()=>window.releaseStatus());
 }
 const second=await Promise.all(pages.map(p=>p.evaluate(()=>counters())));
 t.diagnostic(JSON.stringify({hiddenSeconds:4*rounds,first,second}));
 for(let i=0;i<2;i++){
  assert(second[i].packets>first[i].packets+20&&second[i].frames>first[i].frames+3);
  if(rounds>2)assert(events.slice(mark).filter(([user,event])=>user===(i?'owner':'worker')&&event==='heartbeat').length>=3);
  await pages[i].evaluate(()=>visibility(false));
  assert(await pages[i].evaluate(()=>callState.connected&&originalPeer===testPeers[0]&&originalMic===callState.localStream.getAudioTracks()[0]&&originalMic.readyState==='live'));
 }
 assert.equal((await db.request('worker','status',{callId:cid})).status,'active');
 assert(!events.some(([,v])=>['leave','end','decline'].includes(v)));
 await a.evaluate(()=>manager.finish(true));await b.evaluate(()=>manager.poll());
 await b.waitForFunction(()=>!manager.getState().call&&originalMic.readyState==='ended');
});
