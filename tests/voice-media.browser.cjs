'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,
   args:['--no-sandbox','--allow-loopback-in-peer-connection','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 try{
   const page=await browser.newPage();
   const origin='http://localhost:18789';
   const manager=fs.readFileSync(path.resolve(__dirname,'../modules/chat/call-manager.js'),'utf8');
   await page.route(origin+'/**',route=>{
     const url=new URL(route.request().url());
     if(url.pathname==='/manager.js')return route.fulfill({contentType:'text/javascript',body:manager});
     return route.fulfill({contentType:'text/html',body:url.pathname==='/'?
       '<iframe name="caller" src="/caller"></iframe><iframe name="callee" src="/callee"></iframe><iframe name="third" src="/third"></iframe><iframe name="fourth" src="/fourth"></iframe>':'<script src="/manager.js"></script>'});
   });
   await page.goto(origin);
   // Only the signaling transport and authorized server responses are simulated.
   // Media capture, codec negotiation, DTLS/ICE, tracks and RTP stats are native Chromium.
   const testRelay=process.env.WOW_TEST_TURN_ICE?JSON.parse(process.env.WOW_TEST_TURN_ICE):null;
   await page.evaluate(testRelay=>{
     const topics=new Map(),ids=[crypto.randomUUID(),crypto.randomUUID()],room=crypto.randomUUID();
     let current=null;
     window.addGroupPeers=()=>{for(const frame of [frames.third,frames.fourth]){ids.push(crypto.randomUUID());setup(frame,ids.length-1);}};
     window.dropParticipant=id=>{current.participants.find(p=>p.id===id).status='left';};
     window.setup=(peer,index)=>{
       const me=ids[index],newId=()=>crypto.randomUUID();peer.userId=me;peer.events=[];
       peer.received=[];peer.errors=[];peer.connections=[];
       peer.encryptedInbound=async pc=>{
         const report=await pc.getStats(),rtp=[...report.values()].filter(stat=>stat.type==='inbound-rtp'&&stat.packetsReceived>0);
         return rtp.length>0&&rtp.every(stat=>{
           const link=report.get(stat.transportId);
           return link?.dtlsState==='connected'&&!!link.srtpCipher&&!/NULL/i.test(link.srtpCipher)&&
             !!report.get(link.localCertificateId)?.fingerprint&&!!report.get(link.remoteCertificateId)?.fingerprint;
         });
       };
       const Native=peer.originalPeerConnection||peer.RTCPeerConnection;peer.originalPeerConnection=Native;
       peer.RTCPeerConnection=class extends Native{
         constructor(config){super(testRelay?{...config,iceTransportPolicy:'relay'}:config);peer.connections.push(this);}
       };
       peer.WFCallRealtime={create({topic,onBroadcast,onPresence}){
         let listeners=topics.get(topic);
         if(!listeners){listeners=new Map();topics.set(topic,listeners);}
         const presence=()=>[...listeners.keys()].map(key=>({key}));
         const notify=()=>{for(const subscriber of listeners.values())setTimeout(()=>subscriber.onPresence(presence()),0);};
         return {
           connect:async()=>{listeners.set(me,{onBroadcast,onPresence});notify();},
           isConnected:()=>listeners.has(me),presence,
           broadcast:async payload=>{for(const [uid,s] of listeners)if(uid!==me)setTimeout(()=>s.onBroadcast(structuredClone(payload)),0);},
           stop:()=>{listeners.delete(me);notify();}
         };
       }};
       const api={getSession:()=>({userId:me,authenticated:true}),realtimeCredentials:async()=>({}),
         async request(name,data){
           const action=name.slice('chat.call.'.length);peer.events.push(action);
           if(['status','heartbeat'].includes(action)&&peer.denyStatus)throw Object.assign(new Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});
           if(action==='start'&&peer.deferStart)await new Promise(resolve=>{peer.resumeStart=resolve;});
           switch(action){
             case 'start':current={id:newId(),roomId:room,callerId:me,kind:data.kind,status:'ringing',
               participants:ids.map(id=>({id,status:id===me?'joined':'invited'}))};break;
             case 'accept':current.status='active';current.participants.find(p=>p.id===me).status='joined';break;
             case 'inbox':return {calls:current?.status==='ringing'?[{...structuredClone(current),participantStatus:'invited'}]:[]};
             case 'end':case 'leave':current.status='completed';break;
             case 'history':return {history:[]};
             case 'ice':return {iceServers:testRelay?[testRelay]:[]};
             case 'status':case 'connected':case 'heartbeat':break;
             default:throw Error('Unexpected call action');
           }
           return structuredClone(current);
         }};
       peer.manager=peer.WFCallManager.create({api,onRemote:(id,stream)=>{if(stream)peer.received.push(stream);},
         onError:error=>peer.errors.push(error)});
       peer.room={id:room};
     };
     setup(frames.caller,0);setup(frames.callee,1);
   },testRelay);
   const a=page.frame({name:'caller'}),b=page.frame({name:'callee'});
   await Promise.all([a,b].map(f=>f.evaluate(()=>manager.selectRoom(room))));
   for(const mode of ['audio','video']){
     await a.evaluate(kind=>manager.start(room,kind),mode);
     await b.waitForFunction(()=>manager.getState().call?.status==='ringing');
     await b.evaluate(()=>manager.accept());
     for(const f of [a,b]){
       const deadline=Date.now()+20000;let received=false;
       while(!received&&Date.now()<deadline){
         received=await f.evaluate(async kind=>{
           const pc=connections.at(-1);
           if(pc?.connectionState!=='connected')return false;
           const stats=Array.from((await pc.getStats()).values()).filter(s=>s.type==='inbound-rtp'&&s.packetsReceived>0);
           return stats.some(s=>s.kind==='audio')&&(kind==='audio'||stats.some(s=>s.kind==='video'&&s.framesDecoded>0));
         },mode);
         if(!received)await new Promise(resolve=>setTimeout(resolve,150));
       }
       assert.equal(received,true,'both peers must receive actual '+mode+' RTP');
       const encrypted=await f.evaluate(async()=>({ui:manager.getState().mediaEncrypted,secure:await encryptedInbound(connections.at(-1))}));
       assert.deepEqual(encrypted,{ui:true,secure:true},'every live RTP stream negotiated SRTP with a DTLS certificate at each end');
       if(testRelay){
         const types=await f.evaluate(async()=>{
           const pc=connections.at(-1);
           const selected=pc.getSenders()[0]?.transport?.iceTransport?.getSelectedCandidatePair?.();
           if(selected)return [selected.local.type,selected.remote.type];
           const stats=await pc.getStats();
           const transport=[...stats.values()].find(stat=>stat.type==='transport'&&stat.selectedCandidatePairId);
           const pair=stats.get(transport?.selectedCandidatePairId)||[...stats.values()].find(s=>s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded');
           return [stats.get(pair?.localCandidateId)?.candidateType,stats.get(pair?.remoteCandidateId)?.candidateType];
         });
         assert.deepEqual(types,['relay','relay']);
       }
       assert.equal(await f.evaluate(()=>manager.micToggle()),false);
       assert.equal(await f.evaluate(()=>manager.getState().localStream.getAudioTracks()[0].enabled),false);
       await f.evaluate(()=>manager.micToggle());
     }
     if(mode==='video'){
       assert.equal(await a.evaluate(()=>manager.cameraToggle()),false);
       await b.waitForFunction(()=>Object.values(manager.getState().remoteCameras).includes('off'));
       assert.equal(await b.evaluate(()=>connections.at(-1).getReceivers().find(r=>r.track.kind==='video').track.enabled),true);
       assert.equal(await a.evaluate(()=>manager.cameraToggle()),true);
       await b.waitForFunction(()=>Object.values(manager.getState().remoteCameras).includes('on'));
       for(const peer of [a,b])assert.equal(await peer.evaluate(()=>manager.getState().mediaEncrypted),true);
     }
     // Five foreground polls include the ordinary 14-second keepalive window.
     const actions=await a.evaluate(async()=>{
       // The call manager schedules renewals on its monotonic clock.
       const base=performance.now(),start=events.length;
       try{
         for(let tick=1;tick<=5;tick++){
           performance.now=()=>base+tick*3500;
           await manager.poll();
         }
       }finally{delete performance.now;}
       return events.slice(start).filter(action=>action==='status'||action==='heartbeat');
     });
     assert.equal(actions.length,5,'each active poll needs one authenticated server snapshot');
     assert(actions.includes('heartbeat'),'the heartbeat still renews the live call');
     const tracks=await a.evaluateHandle(()=>manager.getState().localStream.getTracks());
     await a.evaluate(()=>manager.finish());
     await b.waitForFunction(()=>!manager.getState().call);
     assert.equal(await tracks.evaluate(list=>list.every(t=>t.readyState==='ended')),true);
     assert.equal(await a.evaluate(()=>manager.getState().mediaEncrypted),false);
     await tracks.dispose();
     for(const f of [a,b])assert.equal(await f.evaluate(()=>connections.at(-1).connectionState),'closed');
     console.log(mode+': native RTP exchanged by both peers'+(testRelay?' via a verified relay candidate pair':'')+'; hangup released tracks.');
   }
   for(const f of [a,b])assert.deepEqual(await f.evaluate(()=>errors),[]);
   await a.evaluate(()=>manager.start(room,'audio'));
   await b.waitForFunction(()=>manager.getState().call?.status==='ringing');
   const denied=await b.evaluate(async()=>{
     const devices=navigator.mediaDevices,original=devices.getUserMedia;
     devices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError');};
     try{await manager.accept();return false;}catch{return manager.getState().call?.status==='ringing'&&!manager.getState().busy;}
     finally{devices.getUserMedia=original;}
   });
   assert.equal(denied,true,'microphone refusal leaves invitation available for retry');
   await b.evaluate(()=>manager.accept());
   await a.waitForFunction(()=>connections.at(-1)?.connectionState==='connected');
   await page.evaluate(()=>dropParticipant(frames.callee.userId));
   await a.evaluate(()=>manager.poll());
   assert.equal(await a.evaluate(()=>connections.at(-1).connectionState),'closed');
   const activeTracks=await a.evaluateHandle(()=>manager.getState().localStream.getTracks());
   await a.evaluate(async()=>{
     window.denyStatus=true;const renewal=performance.now()+60000;
     try{performance.now=()=>renewal;await manager.poll();}finally{delete performance.now;}
   });
   assert.equal(await a.evaluate(()=>events.at(-1)),'heartbeat');
   assert.equal(await a.evaluate(()=>manager.getState().call),null);
   assert.equal(await activeTracks.evaluate(ts=>ts.every(t=>t.readyState==='ended')),true);
   await activeTracks.dispose();await b.evaluate(()=>manager.poll());
   await a.evaluate(()=>{window.denyStatus=false;window.deferStart=true;window.lateStart=manager.start(room,'audio').catch(e=>e.code);});
   await a.waitForFunction(()=>typeof resumeStart==='function');
   const endsBefore=await a.evaluate(()=>events.filter(e=>e==='end').length);
   await a.evaluate(()=>{manager.stop();resumeStart();});
   assert.equal(await a.evaluate(()=>lateStart),'CALL_CANCELLED');
   assert.equal(await a.evaluate(()=>events.filter(e=>e==='end').length),endsBefore+1);
   console.log('Permission retry, membership removal, revoked session and late start cancellation passed.');
   await page.evaluate(()=>addGroupPeers());
   const group=[a,b,page.frame({name:'third'}),page.frame({name:'fourth'})];
   // Earlier tests deliberately disposed the first manager, so create it again in a fresh frame.
   await page.evaluate(()=>{frames.caller.deferStart=false;setup(frames.caller,0);});
   await Promise.all(group.map(frame=>frame.evaluate(()=>manager.selectRoom(room))));
   await a.evaluate(()=>manager.start(room,'video'));
   for(const frame of group.slice(1))await frame.waitForFunction(()=>manager.getState().call?.status==='ringing');
   for(const frame of group.slice(1))await frame.evaluate(()=>manager.accept());
   const groupDeadline=Date.now()+20000;
   let counts=[];
   do {
     counts=await Promise.all(group.map(frame=>frame.evaluate(async()=>{
       await manager.poll();
       const pcs=connections.filter(pc=>pc.connectionState==='connected');
       const receiving=await Promise.all(pcs.map(async pc=>{
         const stats=[...(await pc.getStats()).values()].filter(s=>s.type==='inbound-rtp'&&s.packetsReceived>0);
         return stats.some(s=>s.kind==='audio')&&stats.some(s=>s.kind==='video'&&s.framesDecoded>0);
       }));
       return receiving.filter(Boolean).length;
     })));
     if(counts.every(n=>n>=3))break;
     await new Promise(resolve=>setTimeout(resolve,200));
   }while(Date.now()<groupDeadline);
   assert.deepEqual(counts,[3,3,3,3],'four participants must each receive three audio and video streams');
   for(const frame of group){
     const protectedMedia=await frame.evaluate(async()=>{
       const pcs=connections.filter(pc=>pc.connectionState==='connected');
       return {indicator:manager.getState().mediaEncrypted,links:await Promise.all(pcs.map(encryptedInbound))};
     });
     assert.deepEqual(protectedMedia,{indicator:true,links:[true,true,true]},'each of the three active media links has a negotiated cipher and both DTLS certificates');
   }
   const groupTracks=await Promise.all(group.map(frame=>frame.evaluateHandle(()=>manager.getState().localStream.getTracks())));
   try{
     await a.evaluate(()=>manager.finish());
     for(const [index,frame] of group.entries()){
       await frame.waitForFunction(()=>manager.getState().call===null);
       assert.equal(await frame.evaluate(()=>manager.getState().mediaEncrypted),false);
       assert.equal(await frame.evaluate(()=>connections.every(pc=>pc.connectionState==='closed')),true);
       assert.equal(await groupTracks[index].evaluate(tracks=>tracks.length===2&&tracks.every(track=>track.readyState==='ended')),true);
     }
   }finally{await Promise.all(groupTracks.map(handle=>handle.dispose()));}
   console.log('Four participants exchanged protected audio/video on all twelve inbound paths.');


 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
