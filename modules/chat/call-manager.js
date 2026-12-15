/* Standalone WOW callManager: WebRTC mesh (max 4) + private Supabase
   Realtime Broadcast/Presence. No changes to existing chat messages. */
(function(root){
 'use strict';
 if(root.WFCallManager)return;
 const managerUrl=root.document?.currentScript?.src || root.location?.href || "https://markrobot.wowfurniture.com.tr/modules/chat/call-manager.js";
 const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
 const fail=code=>Object.assign(new Error(code),{code});
 const valid=id=>typeof id==='string'&&UUID.test(id);
 // Optional constraints let the device keep its hardware processing and native clock.
 const audioLimits={echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1}};
 function speechTrack(track){
  try{if(track&&'contentHint' in track)track.contentHint='speech';}catch{}
  return track;
 }
 // Only processed voices pass through this curve. Keep normal speech linear,
 // and leave headroom for peaks after pitch shift and EQ without adding lookahead.
 let voiceCurve;
 function voiceOutput(context,level,sink){
  if(!context.createWaveShaper){level.connect(sink);return;}
  const trim=context.createGain(),shape=context.createWaveShaper();
  trim.gain.value=.5;
  if(!voiceCurve)voiceCurve=Float32Array.from({length:4097},(_,i)=>{
   const signal=(i-2048)/1024,peak=Math.abs(signal);
   return peak<=.72?signal:Math.sign(signal)*(.72+.2*Math.tanh((peak-.72)/.2));
  });
  shape.curve=voiceCurve;
  level.connect(trim).connect(shape).connect(sink);
 }
 const videoLimits={width:{ideal:640},height:{ideal:360},frameRate:{ideal:15}};
 const relayOnly=ice=>ice?.relayProvider==='coturn'||ice?.iceTransportPolicy==='relay';
 const rtcConfig=ice=>({iceServers:ice.iceServers||[],iceTransportPolicy:relayOnly(ice)?'relay':'all'});
 function create({api,invitation,onState=()=>{},onRemote=()=>{},onPresence=()=>{},onHistory=()=>{},onError=()=>{}}){
  if(!api?.realtimeCredentials||!root.WFCallRealtime||!root.RTCPeerConnection)throw fail('CALLS_UNSUPPORTED');
  let alive=true,room=null,channel=null,callChannel=null,call=null,local=null,ice=null,iceLoading=null,muted=false;
  let relayReady=null,iceExpiresAt=0,cameraEnabled=true,cameraChanging=false,quality='unknown',qualityAt=-Infinity,qualityWallAt=-Infinity;
  let peers=new Map(),joining=false,busy=false,polling=null,pendingStatus=null,mediaToken=0,heartAt=-Infinity,startReport=null;
  let heartWallAt=-Infinity,wakePollToken=null;
  // A live audio path may survive a radio change. Only restarting a paused
  // path needs a recent membership snapshot. Count suspension in either clock.
  let verifiedAt=-Infinity,verifiedWall=-Infinity,voiceOnReturn=false;
  function membershipFresh(){
   const elapsed=Date.now()-verifiedWall;
   return elapsed>=0&&elapsed<30000&&!due(verifiedAt,30000);
  }
  let networkOffline=root.navigator?.onLine===false;
  let stopLocalVideoWatch=null,stagedCamera=null,lastCamera='unknown',cameraRevision=0;
  let stopMicrophoneWatch=null,retryingMicrophone=false,stagedMicrophone=null;
  let releaseAudioSession=null;
  let cameraParked=false,resumeCameraSettings=null,cameraEpoch=0,cameraWaiter=null;
  let upgradeBusy=false,upgradeEpoch=0,lastUpgradeHint=-Infinity;
  let voice=null,voiceBusy=false,voicePreset=0,voiceStrength=100;
  let cancelVoiceStartup=null,stagedVoice=null;
  const semitones=[0,-2,2,4,-4,1,-1,3,-3,1.8,-1.25,1.15];
  // Keep the conversational presets gentle and separate their colour with broad EQ.
  const speechColors={
   9:{body:-1.8,resonance:-.6,presence:1.8,air:.5,level:.93},
   11:{body:-.9,resonance:.3,presence:.6,air:.8,level:.96},
   10:{body:1.6,resonance:.6,presence:-.7,air:-.5,level:.94}
  };
  function voiceFilters(context){
   const band=(type,frequency,q)=>{
    const node=context.createBiquadFilter();node.type=type;node.frequency.value=frequency;node.Q.value=q;node.gain.value=0;return node;
   };
   return {body:band('lowshelf',280,.7),resonance:band('peaking',920,.8),presence:band('peaking',2450,.75),air:band('highshelf',5500,.7),level:context.createGain()};
  }
  function colorVoice(graph,index,strength){
   const scale=strength/100;
   const color=speechColors[index],at=graph.context.currentTime;
   graph.processor.parameters.get('pitchSemitones').value=semitones[index]*scale;
   for(const name of ['body','resonance','presence','air','level']){
    const gain=graph.filters[name].gain;gain.cancelScheduledValues(at);const base=name==='level'?1:0;gain.setTargetAtTime(base+((color?.[name]??base)-base)*scale,at,.012);
   }
  }
  
  const declinedInvitations=new Set();
  const networkConnection=root.navigator?.connection;
  const networkType=()=>{
   const type=networkConnection?.type;
   return type&&type!=='none'&&type!=='unknown'?type:null;
  };
  let suspendedCall=null,nativeHandoffAt=-Infinity,lastNetworkType=networkType(),wasHidden=!!root.document?.hidden;
  // Wall-clock corrections must not stall membership renewals or media samples.
  const statsInterval=7500,voiceStartupLimit=8000;
  const clock=()=>root.performance?.now?.()??Date.now();
  const due=(then,interval)=>{const elapsed=clock()-then;return elapsed<0||elapsed>=interval;};
  // A suspended WebView may pause performance.now() while the server clock
  // keeps advancing. A backwards wall clock cannot postpone a renewal.
  const renewalDue=()=>due(heartAt,14000)||Date.now()-heartWallAt>=14000;
  const getMe=()=>api.getSession?.()?.userId||api.getSession?.()?.currentAccount?.id;
  const me=getMe();
  if(!valid(me))throw fail('CALLS_AUTH_REQUIRED');
  function sessionScope(){
   const session=api.getSession?.();
   if(!session?.authenticated||(session.userId||session.currentAccount?.id)!==me)return null;
   return JSON.stringify([me,session.workspaceId,session.authGeneration,session.sessionVersion,session.sessionId,session.currentAccount?.sessionVersion]);
  }
  const initialScope=sessionScope();
  let notified=valid(invitation?.roomId)&&valid(invitation?.callId)?invitation:null;
  const request=(name,data={})=>api.request('chat.call.'+name,data);
  const currentCall=(id,token)=>alive&&call?.id===id&&mediaToken===token;
  const failed=pc=>['failed','disconnected'].includes(pc.connectionState)||['failed','disconnected'].includes(pc.iceConnectionState);
  const connected=()=>[...peers.values()].some(peer=>peer.pc.connectionState==='connected'&&!failed(peer.pc));
  function mediaEncrypted(){
   if(call?.status!=='active')return false;
   const others=accepted(call).filter(person=>person.id!==me);
   return others.length>0&&others.every(person=>{
    const pc=peers.get(person.id)?.pc;
    if(!pc||pc.connectionState!=='connected'||failed(pc))return false;
    // WebRTC SRTP uses the negotiated DTLS transport of each active RTP sender/receiver.
    // If a browser does not expose it, the UI cannot attest its current state.
    const media=[...(pc.getSenders?.()||[]),...(pc.getReceivers?.()||[])].filter(rtp=>rtp.track&&rtp.track.readyState!=='ended');
    return media.length>0&&media.every(rtp=>rtp.transport?.state==='connected');
   });
  }
  function trackCamera(track,localTrack=false){
   if(!track)return 'unknown';
   if(localTrack&&track.enabled===false&&track.readyState!=='ended')return 'off';
   return track.readyState==='ended'||track.muted||track.enabled===false?'unavailable':'on';
  }
  function localCamera(){
   if(call?.kind!=='video'||!local)return 'unknown';
   if(cameraParked)return 'off';
   const tracks=local.getVideoTracks(),track=tracks.find(t=>t.readyState!=='ended')||tracks[0];
   const state=!cameraEnabled&&track?.readyState==='ended'?'off':track?trackCamera(track,true):cameraEnabled?'unavailable':'off';
   if(state==='on')for(const {pc} of peers.values())if(!pc.getSenders().some(sender=>sender.track===track))return 'unavailable';
   return state;
  }
  function remoteCamera(peer){
   if(peer.camera==='off'||peer.camera==='unavailable')return peer.camera;
   if(failed(peer.pc)||peer.pc.connectionState==='closed')return 'unavailable';
   return trackCamera(peer.videoTrack);
  }
  function localMicrophone(){
   if(!local)return 'unknown';
   const tracks=local.getAudioTracks().filter(track=>track.readyState==='live'&&!track.muted);
   if(!tracks.length)return 'unavailable';
   // A live MediaStreamDestination track can still be silent after an OS interruption.
   if(voice&&(voice.context.state&&voice.context.state!=='running'||voice.output.readyState!=='live'||voice.output.muted))return 'unavailable';
   // A failed sender rollback must remain recoverable even if the old input later comes back.
   for(const {pc} of peers.values())if(!pc.getSenders().some(sender=>tracks.includes(sender.track)||voice?.output===sender.track&&sender.track?.readyState==='live'))return 'unavailable';
   return 'ready';
  }
  // Transient cues carry no text and never enter chat history.
  const cueKeys=['hand','repeat','unclear','ready'],cues=new Map();
  let lastCue=-Infinity;
  function clearCue(id){
   const entry=cues.get(id);if(entry)root.clearTimeout(entry.timer);
   cues.delete(id);
  }
  function showCue(id,key){
   if(!cueKeys.includes(key)||Date.now()-(cues.get(id)?.at??-Infinity)<900)return;
   clearCue(id);
   const entry={key,at:Date.now()};
   entry.timer=root.setTimeout(()=>{if(cues.get(id)===entry){cues.delete(id);emit();}},key==='hand'?20000:7000);
   cues.set(id,entry);emit();
  }
  async function teamCue(key){
   const id=call?.id,token=mediaToken;
   if(!cueKeys.includes(key)||!initialScope||sessionScope()!==initialScope||!alive||call?.status!=='active'||
     !accepted(call).some(p=>p.id===me)||!connected()||!callChannel?.isConnected()||Date.now()-lastCue<1000)return;
   lastCue=Date.now();
   await callChannel.broadcast({type:'teamCue',callId:id,from:me,key});
   if(currentCall(id,token)&&sessionScope()===initialScope)showCue(me,key);
  }
  const snapshot=()=>({call,cues:[...cues].map(([id,item])=>({id,key:item.key})),upgradeBusy,muted,voicePreset,voiceStrength,localMicrophone:localMicrophone(),retryingMicrophone,localStream:local,peers:[...peers.keys()],connected:connected(),mediaEncrypted:mediaEncrypted(),relayReady,quality,audioPriority:audioPriority(),busy,
   effects:{...effectSettings,changing:cameraChanging==='effects'},localCamera:localCamera(),remoteCameras:Object.fromEntries(Array.from(peers,([uid,peer])=>[uid,remoteCamera(peer)]))});
  const emit=()=>{if(alive)onState(snapshot());};
  function watchTrack(track,changed){
   for(const event of ['mute','unmute','ended'])track?.addEventListener?.(event,changed);
   return ()=>{for(const event of ['mute','unmute','ended'])track?.removeEventListener?.(event,changed);};
  }
  function publishCamera(uid){
   const state=localCamera();
   if(state==='unknown'||!callChannel?.isConnected())return;
   sendSignal(uid,{camera:{state,revision:cameraRevision}}).catch(()=>{});
  }
  function cameraChanged(){
   const state=localCamera();
   if(state!==lastCamera){
    if(state!=='on')for(const {uplink} of peers.values())if(uplink)uplink.good=uplink.bad=0;
    lastCamera=state;cameraRevision++;
    for(const uid of peers.keys())publishCamera(uid);
   }
   emit();
  }
  function observeLocal(track){
   stopLocalVideoWatch?.();stopLocalVideoWatch=watchTrack(track,cameraChanged);
  }
  function observeMicrophone(track){
   stopMicrophoneWatch?.();stopMicrophoneWatch=watchTrack(track,emit);
  }
  const message=err=>{if(alive&&!['REALTIME_DISCONNECTED','REALTIME_ACK_TIMEOUT','REALTIME_CONNECTION_FAILED','REALTIME_JOIN_TIMEOUT'].includes(err?.code))onError(err?.code||err?.name||'CALL_FAILED');};
  function channelFor(topic,onBroadcast,onPres){
   let subscription;
   subscription=root.WFCallRealtime.create({
    topic,credentials:()=>api.realtimeCredentials(),onBroadcast,onPresence:onPres||(()=>{}),
    onStatus:state=>{
     if(!call||topic!=='wow-call:'+call.id||callChannel!==subscription)return;
     if(state==='denied')finish(false).catch(()=>{});
     else if(state==='connected'&&call.status==='active')syncPeers().catch(message);
    }
   });
   return subscription;
  }
  function disconnectPeer(uid,p){
   peers.delete(uid);clearCue(uid);quality=aggregateQuality();
   p.stopVideoWatch?.();
   cancelRecovery(p);
   clearAudioBuffer(p);
   p.pc.onnegotiationneeded=null;p.pc.onicecandidate=null;p.pc.ontrack=null;p.pc.onconnectionstatechange=null;p.pc.oniceconnectionstatechange=null;
   try{p.pc.close();}catch(_){}onRemote(uid,null);
  }
  function configureAudioSession(kind){
   const session=root.navigator?.audioSession;
   const ios=/iPhone|iPad|iPod/.test(root.navigator?.userAgent)||root.navigator?.platform==='MacIntel'&&root.navigator?.maxTouchPoints>1;
   const type=kind==='audio'||ios&&kind==='video'?'play-and-record':null;
   if(!session||!type)return;
   try{
    const previous=session.type;
    if(previous===type)return;
    session.type=type;
    releaseAudioSession=()=>{
     try{if(session.type===type)session.type=previous;}catch(_){}
    };
   }catch(_){}
  }
  function restoreAudioSession(){
   releaseAudioSession?.();releaseAudioSession=null;
  }
  function cleanup(){
   suspendedCall=null;
   for(const id of cues.keys())clearCue(id);lastCue=-Infinity;
   cameraParked=false;resumeCameraSettings=null;cameraEpoch++;mediaToken++;upgradeEpoch++;upgradeBusy=false;lastUpgradeHint=-Infinity;releaseEffects();
   stopMicrophoneWatch?.();stopMicrophoneWatch=null;stagedMicrophone?.stop();stagedMicrophone=null;retryingMicrophone=false;
   stopLocalVideoWatch?.();stopLocalVideoWatch=null;stagedCamera?.stop();stagedCamera=null;lastCamera='unknown';cameraRevision=0;
   for(const [uid,p] of peers)disconnectPeer(uid,p);
   if(local){for(const tr of local.getTracks())tr.stop();local=null;}
   cancelVoiceStartup?.();cancelVoiceStartup=null;voiceBusy=false;
   if(stagedVoice){closeGraph(stagedVoice);stagedVoice=null;}
   disposeVoice();restoreAudioSession();
   callChannel?.stop();callChannel=null;call=null;ice=null;iceLoading=null;iceExpiresAt=0;relayReady=null;quality='unknown';qualityAt=qualityWallAt=nativeHandoffAt=-Infinity;
   verifiedAt=verifiedWall=-Infinity;voiceOnReturn=false;
   muted=false;startReport=null;heartAt=heartWallAt=-Infinity;wakePollToken=null;pendingStatus=polling=null;cameraEnabled=true;finishCameraChange();busy=false;emit();
  }
  const callValid=c=>c&&valid(c.id)&&valid(c.roomId)&&['ringing','active'].includes(c.status);
  function accepted(c){return c?.participants?.filter(p=>p.status==='joined'&&valid(p.id))||[];}
  function incoming(c){return c?.callerId!==me&&!c.participants?.some(p=>p.id===me&&p.status==='joined');}
  let historyRequest=0;
  async function fetchHistory(fresh=true){
   if(!room||!alive)return;const id=room.id,requestId=++historyRequest;
   try{const response=await api.request('chat.call.history',{roomId:id},fresh?{refresh:true}:undefined);
    if(alive&&room?.id===id&&requestId===historyRequest&&Array.isArray(response.history))onHistory(response.history);
   }catch(_){}
  }
  async function joinRoom(next){
   if(!alive)return;
   const id=next?.id;
   if(room?.id===id)return;
   channel?.stop();channel=null;room=next||null;historyRequest++;
   onPresence([]);onHistory([]);if(!room||!valid(room.id))return;
   const selected=room;
   channel=channelFor('wow-call-room:'+room.id,data=>{
    if(alive&&room===selected&&valid(data?.callId)&&['ring','accept','decline','end','leave'].includes(data.type)){
      poll().catch(message);
      if(['decline','end','leave'].includes(data.type)&&room?.id===id)fetchHistory();
    }
   },states=>{if(alive&&room===selected)onPresence(states.map(x=>({id:x.key,online:true})));});
   fetchHistory(false);await channel.connect().catch(message);
  }
  async function publishRoom(type,c=call){
   if(!c||!channel||room?.id!==c.roomId)return;
   await channel.broadcast({type,callId:c.id,roomId:c.roomId}).catch(()=>{});
  }
  async function openCallChannel(){
   if(!call||call.status!=='active'||callChannel||!local)return;
   const callId=call.id;
   const subscription=channelFor('wow-call:'+callId,payload=>signal(payload).catch(message),()=>{
    if(alive&&call?.id===callId)syncPeers().catch(message);
   });
   callChannel=subscription;
   try{
    await subscription.connect();
    if(!alive||call?.id!==callId||callChannel!==subscription)return;
    await subscription.broadcast({type:'hello',callId,from:me});
    await syncPeers();
   }catch(error){if(callChannel===subscription){subscription.stop();callChannel=null;message(error);}}
  }
  async function sendSignal(to,data){
   if(!callChannel||!call?.id||!callChannel.isConnected())throw fail('REALTIME_DISCONNECTED');
   if(data.description&&call.videoUpgrade?.status==='accepted')data={...data,videoUpgradeId:call.videoUpgrade.id};
   return callChannel.broadcast({type:'signal',callId:call.id,from:me,to,...data});
  }
  async function loadIce(callId,refresh=false){
   if(!refresh&&ice&&(!iceExpiresAt||Date.now()<iceExpiresAt-60000))return ice;
   if(iceLoading?.callId===callId)return iceLoading.promise;
   const token=mediaToken,entry={callId,promise:null};
   entry.promise=(async()=>{
    const next=await request('ice',{callId});
    if(!alive||token!==mediaToken||call?.id!==callId)throw fail('CALL_CANCELLED');
    if((ice?.relayProvider==='coturn'&&next.relayProvider!=='coturn')||(relayOnly(ice)&&!relayOnly(next)))throw fail('RELAY_UNAVAILABLE');
    ice=next;relayReady=next.relayReady===true;
    iceExpiresAt=Number.isFinite(next.expiresIn)&&next.expiresIn>0?Date.now()+next.expiresIn*1000:0;
    return next;
   })();
   iceLoading=entry;
   try{return await entry.promise;}finally{if(iceLoading===entry)iceLoading=null;}
  }
  const recoveryDelay=pc=>pc.connectionState==='disconnected'||pc.iceConnectionState==='disconnected'?1800:350;
  function cancelRecovery(peer){
   if(peer.restartTask)root.clearTimeout(peer.restartTask.timer);
   peer.restartTask=null;
  }
  function recoverPeer(uid,peer,delay=350){
   if(!alive||!call||peers.get(uid)!==peer||peer.pc.connectionState==='closed')return;
   peer.recoveryPending=true;
   if(peer.restartTask||peer.recovering)return;
   const callId=call.id;
   const current=()=>peer.current()&&sessionScope()===initialScope;
   // A native watch tick and the renderer timer race for the same task.
   // Clearing the token before awaiting prevents double ICE refreshes on wake.
   const task=peer.restartTask={at:clock(),wall:Date.now(),delay};
   task.run=async()=>{
    if(peer.restartTask!==task)return;
    cancelRecovery(peer);
    if(!current()||!peer.recoveryPending)return;
    // Do not spend the bounded ICE retry budget while mobile data/signaling is
    // unavailable. Realtime reconnection or the online event resumes recovery.
    if(root.navigator?.onLine===false){networkOffline=true;return;}
    if(!callChannel?.isConnected())return;
    if(peer.retry>=3){
     if(!peer.failureReported){peer.failureReported=true;message(fail('CALL_CONNECTION_FAILED'));}
     emit();return;
    }
    const round=peer.recoveryRound;peer.retry++;peer.recovering=true;
    try{
     let next;
     try{next=await loadIce(callId,true);}
     catch(error){
      if([401,403].includes(error?.status)||['AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED','ACCESS_DENIED'].includes(error?.code))throw error;
      if(!ice||iceExpiresAt&&Date.now()>=iceExpiresAt)throw error;
      next=ice;
     }
     if(!current()||!peer.recoveryPending||round!==peer.recoveryRound)return;
     if(root.navigator?.onLine===false||!callChannel?.isConnected()){peer.retry--;return;}
     resetSample(peer);quality=aggregateQuality();
     peer.pc.setConfiguration?.(rtcConfig(next));
     if(typeof peer.pc.restartIce==='function')peer.pc.restartIce();
     else{
      const offer=await peer.pc.createOffer({iceRestart:true});
      if(!current())return;
      await peer.pc.setLocalDescription(offer);
      await sendSignal(uid,{description:{type:offer.type,sdp:offer.sdp}});
     }
    }catch(error){
     if(current()&&([401,403].includes(error?.status)||['AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED','ACCESS_DENIED'].includes(error?.code))){cleanup();message(error);}
    }finally{
     peer.recovering=false;
     if(current()&&peer.recoveryPending){
      if(round===peer.recoveryRound&&peer.pc.connectionState==='connected'&&!failed(peer.pc)){
       peer.recoveryPending=false;peer.retry=0;
      }else recoverPeer(uid,peer,round===peer.recoveryRound?8000:350);
     }
     emit();
    }
   };
   task.timer=root.setTimeout(task.run,delay);
  }
  // SQL stores one startedAt per call, shared by every participant. Only an
  // authenticated snapshot can acknowledge it. Never derive it from a local clock.
  const hasStart=row=>typeof row?.startedAt==='string'&&Number.isFinite(Date.parse(row.startedAt));
  const deniedCall=error=>[401,403].includes(error?.status)||
   ['AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED','ACCESS_DENIED','APP_ACCESS_DENIED',
    'VOICE_CALL_UNAVAILABLE','SUBSCRIPTION_EXPIRED','VOICE_MINUTES_EXHAUSTED','VIDEO_MINUTES_EXHAUSTED'].includes(error?.code);
  async function reportStart(previous=null){
   if(startReport!==previous||call?.status!=='active'||!local||!initialScope||sessionScope()!==initialScope||
     root.navigator?.onLine===false||!accepted(call).some(p=>p.id===me)||
     ![...peers.values()].some(peer=>peer.current()&&canSample(peer.pc)))return;
   if(hasStart(call)){startReport={startedAt:call.startedAt};return;}
   const attempt=startReport={count:(previous?.count||0)+1},callId=call.id,token=mediaToken;
   const current=()=>currentCall(callId,token)&&sessionScope()===initialScope;
   try{
    const row=await request('connected',{callId});
    if(!current())return;
    if(row?.id===callId&&row.roomId===call.roomId){
     if(['completed','missed','declined'].includes(row.status)){cleanup();fetchHistory();return;}
     if(startReport===attempt&&row.status==='active'&&Array.isArray(row.participants)&&accepted(row).some(p=>p.id===me)&&hasStart(row)){
      attempt.startedAt=row.startedAt;
      // A slow receipt must not roll back a later video upgrade or participant list.
      call={...call,startedAt:row.startedAt};emit();return;
     }
    }
   }catch(error){
    if(!current())return;
    if(deniedCall(error)){cleanup();message(error);return;}
    if(startReport!==attempt)return;
    if(error?.status>=400&&error.status<500&&![408,429].includes(error.status)){message(error);return;}
   }
   // No timer and no immediate replay. Require a subsequent successful renewal
   // that explicitly reports a missing start, with at most two retries per call.
   attempt.recheck=true;
  }
  function reconcileStart(row,previous){
   if(row?.id!==call?.id||row.roomId!==call.roomId||row.status!=='active'||!Array.isArray(row.participants)||
     !accepted(row).some(p=>p.id===me))return;
   if(hasStart(row)){
    startReport={startedAt:row.startedAt};
    if(!hasStart(call)){call={...call,startedAt:row.startedAt};emit();}
    return;
   }
   if(row.startedAt!==null||startReport!==previous)return;
   if(!previous){void reportStart();return;}
   if(previous.count<3)void reportStart(previous);
   else{previous.recheck=false;message(fail('SERVICE_UNAVAILABLE'));}
  }
  async function buildPeer(peerId){
   if(!call||!callChannel?.isConnected()||!local||!valid(peerId)||peerId===me)return null;
   if(peers.has(peerId))return peers.get(peerId);
   if(peers.size>=3)throw fail('VOICE_GROUP_LIMIT');
   if(!accepted(call).some(p=>p.id===peerId))return null;
   const token=mediaToken,callId=call.id;
   const result=await loadIce(callId);
   if(!alive||token!==mediaToken||call?.id!==callId||!accepted(call).some(p=>p.id===peerId))return null;
   if(peers.has(peerId))return peers.get(peerId);
   const pc=new root.RTCPeerConnection(rtcConfig(result));
   const peer={pc,polite:me.localeCompare(peerId)>0,makingOffer:false,ignoreOffer:false,
    answerPending:false,pending:[],retry:0,recoveryRound:0,restartTask:null,recovering:false,recoveryPending:false,failureReported:false,renegotiate:false,ready:false};
   peer.current=()=>currentCall(callId,token)&&peers.get(peerId)===peer&&accepted(call).some(person=>person.id===peerId);
   peers.set(peerId,peer);
   pc.onicecandidate=event=>{
    if(!event.candidate||!peer.current())return;
    sendSignal(peerId,{candidate:event.candidate.toJSON()}).catch(message);
   };
   pc.ontrack=event=>{if(!alive||token!==mediaToken||call?.id!==callId||peers.get(peerId)!==peer)return;
    const announced=event.streams?.[0];
    if(announced)peer.remoteStream=announced;
    else if(!peer.remoteStream)peer.remoteStream=new root.MediaStream([event.track]);
    else if(!peer.remoteStream.getTracks().includes(event.track))peer.remoteStream.addTrack(event.track);
    if(event.track?.kind==='video'){
     peer.stopVideoWatch?.();peer.videoTrack=event.track;
     peer.stopVideoWatch=watchTrack(event.track,()=>{if(alive&&peers.get(peerId)===peer)emit();});
    }
    onRemote(peerId,peer.remoteStream);emit();
   };
   pc.onconnectionstatechange=pc.oniceconnectionstatechange=()=>{
    if(!peer.current())return;
    if(!canSample(pc)){
     resetSample(peer);quality=aggregateQuality();
    }
    if(pc.connectionState==='connected'&&!failed(pc)){
     peer.ready=true;peer.retry=0;peer.recoveryPending=false;peer.failureReported=false;peer.wakeRetryUsed=false;
     cancelRecovery(peer);
     if(!startReport)void reportStart();
    }else if(failed(pc)){
     recoverPeer(peerId,peer,recoveryDelay(pc));
    }else if(pc.connectionState==='closed'){onRemote(peerId,null);}
    emit();
   };
   pc.onnegotiationneeded=async()=>{
    try{
     if(!peer.current()||peer.makingOffer)return;
     if(!callChannel?.isConnected()){peer.renegotiate=true;return;}
     // Both devices add tracks as soon as they join. Give the first offer to
     // one device so rolling back a simultaneous offer cannot lose its ICE candidates.
     if(peer.polite&&!pc.remoteDescription)return;
     peer.makingOffer=true;
     await pc.setLocalDescription();
     if(!peer.current())return;
     if(pc.localDescription)await sendSignal(peerId,{description:{type:pc.localDescription.type,sdp:pc.localDescription.sdp}});
     peer.renegotiate=false;
    }catch(error){if(peer.current())message(error);}finally{peer.makingOffer=false;}
   };
   for(const tr of local.getTracks())pc.addTrack(tr.kind==="audio" && voice ? voice.output : tr,local);
   emit();return peer;
  }
  async function syncPeers(){
   if(!call||call.status!=='active'||!callChannel?.isConnected()||!local)return;
   for(const [uid,peer] of peers){
    if(peer.recoveryPending||failed(peer.pc))recoverPeer(uid,peer);
    else if(peer.renegotiate)peer.pc.onnegotiationneeded?.();
   }
   const callId=call.id,token=mediaToken,present=callChannel.presence();
   const online=new Set(present.map(p=>p.key));
   // Presence is advisory only. SQL decides actual call membership.
   for(const p of accepted(call))if(p.id!==me&&online.has(p.id)){
    if(!currentCall(callId,token))return;
    const peer=await buildPeer(p.id);if(!peer?.current())continue;
    publishCamera(p.id);
    if(peer.pc.signalingState==='have-local-offer'&&peer.pc.localDescription){
     await sendSignal(p.id,{description:{type:'offer',sdp:peer.pc.localDescription.sdp}}).catch(()=>{});
    }
   }
  }
  async function signal(frame){
   if(!frame||!call||frame.callId!==call.id||!valid(frame.from)||frame.from===me||
     !accepted(call).some(p=>p.id===frame.from))return;
   if(frame.type==='teamCue'){
    if(call.status==='active'&&local&&accepted(call).some(p=>p.id===me)&&initialScope&&sessionScope()===initialScope)showCue(frame.from,frame.key);
    return;
   }
   if(frame.type==='upgradeChanged'){
    if(Date.now()-lastUpgradeHint>750){lastUpgradeHint=Date.now();await poll();}
    return;
   }
   if(frame.type==='hello'){await syncPeers();publishCamera(frame.from);return;}
   if(frame.type!=='signal'||frame.to!==me)return;
   const peer=await buildPeer(frame.from);if(!peer||call?.id!==frame.callId||peers.get(frame.from)!==peer)return;
   const pc=peer.pc;
   try{
    if(frame.camera){
     const {state,revision}=frame.camera;
     if(call.kind!=='video'||!['off','on','unavailable'].includes(state)||!Number.isSafeInteger(revision)||revision<0||
       revision<=(peer.cameraRevision??-1))return;
     peer.camera=state;peer.cameraRevision=revision;emit();
    }else if(frame.description){
     const description=frame.description;
     if(!['offer','answer'].includes(description.type)||typeof description.sdp!=='string'||description.sdp.length>24000)return;
     if(call.kind!=='video'&&/^m=video\s/im.test(description.sdp)){
      // The signed-in status request may already be in flight when the first video offer arrives.
      // Keep one bounded offer per peer; only an accepted snapshot for this request can release it.
      if(description.type==='offer'&&valid(frame.videoUpgradeId)&&
        (!pendingUpgrade()||call.videoUpgrade.id===frame.videoUpgradeId)){
       peer.pendingVideo={frame:{type:'signal',from:frame.from,to:me,callId:call.id,
        videoUpgradeId:frame.videoUpgradeId,description:{type:'offer',sdp:description.sdp}},at:Date.now()};
      }
      if(Date.now()-lastUpgradeHint>750){lastUpgradeHint=Date.now();await poll();}
      return;
     }
     const collision=description.type==='offer'&&(peer.makingOffer||pc.signalingState!=='stable');
     peer.ignoreOffer=!peer.polite&&collision;if(peer.ignoreOffer)return;
     peer.answerPending=description.type==='answer';
     await pc.setRemoteDescription(description);if(!peer.current())return;
     peer.answerPending=false;
     for(const candidate of peer.pending.splice(0))await pc.addIceCandidate(candidate).catch(()=>{});
     if(description.type==='offer'){
      await pc.setLocalDescription();if(!peer.current()||!pc.localDescription)return;
      await sendSignal(frame.from,{description:{type:'answer',sdp:pc.localDescription.sdp}});
     }
    }else if(frame.candidate){
     const c=frame.candidate;
     if(typeof c.candidate!=='string'||c.candidate.length>2048||
       (c.sdpMid!=null&&typeof c.sdpMid!=='string')||
       (c.sdpMLineIndex!=null&&(!Number.isInteger(c.sdpMLineIndex)||c.sdpMLineIndex<0)))return;
     if(pc.remoteDescription)await pc.addIceCandidate(c).catch(e=>{if(!peer.ignoreOffer)throw e;});
     else if(peer.pending.length<80)peer.pending.push(c);
    }
   }catch(error){if(peer.current())message(error);}
  }
  async function acquire(kind,token){
   if(!root.navigator?.mediaDevices?.getUserMedia)throw fail('MICROPHONE_UNAVAILABLE');
   if(!initialScope||sessionScope()!==initialScope)throw fail('CALL_CANCELLED');
   configureAudioSession(kind);
   let stream;
   try{
    stream=await root.navigator.mediaDevices.getUserMedia({audio:audioLimits,
     video:kind==='video'?{...videoLimits,facingMode:{ideal:'user'}}:false});
   }catch(error){
    if(token===mediaToken)restoreAudioSession();
    if(kind==='video'&&['NotAllowedError','NotFoundError','NotReadableError','OverconstrainedError'].includes(error?.name))throw fail('VIDEO_CAPTURE_FAILED');
    throw error;
   }
   if(!alive||mediaToken!==token||!initialScope||sessionScope()!==initialScope){for(const tr of stream.getTracks())tr.stop();throw fail('CALL_CANCELLED');}
   local=stream;observeMicrophone(speechTrack(stream.getAudioTracks()[0]));observeLocal(stream.getVideoTracks()[0]);emit();return stream;
  }
  async function start(target,kind='audio'){
   if(!alive||call||busy||!target||!valid(target.id)||!['audio','video'].includes(kind))throw fail('CALL_BUSY');
   if(!root.isSecureContext||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_HTTPS_REQUIRED');
   busy=true;const token=++mediaToken;emit();
   try{
    await acquire(kind,token);
    const before=clock(),wall=Date.now();
    const row=await request('start',{roomId:target.id,kind});
    if(!alive||token!==mediaToken||sessionScope()!==initialScope){
     if(valid(row?.id)&&sessionScope()===initialScope)await request('end',{callId:row.id}).catch(()=>{});
     throw fail('CALL_CANCELLED');
    }
    verifiedAt=before;verifiedWall=wall;
    call={...row,kind};busy=false;emit();await publishRoom('ring');
    if(room?.id!==row.roomId)poll().catch(()=>{});
    return row;
   }catch(error){if(token===mediaToken){cleanup();message(error);}throw error;}
  }
  const pendingInvites=new Map();
  function inviteContext(){
   if(!alive||!initialScope||sessionScope()!==initialScope||call?.status!=='active'||call.callOnly===true||api.getSession?.()?.role==='customer'||
      !accepted(call).some(p=>p.id===me))throw fail('VOICE_CALL_UNAVAILABLE');
   return {callId:call.id,roomId:call.roomId};
  }
  function checkInviteContext(expected){
   const current=inviteContext();
   if(current.callId!==expected.callId||current.roomId!==expected.roomId)throw fail('CALL_CANCELLED');
  }
  async function invitePeople(query=''){
   const context=inviteContext(),result=await request('people',{...context,query:String(query).trim().slice(0,100)});
   checkInviteContext(context);
   const existing=new Set(call.participants?.filter(p=>['joined','invited'].includes(p.status)).map(p=>p.id));
   return (Array.isArray(result?.people)?result.people:[]).filter(p=>valid(p?.id)&&typeof p.name==='string'&&
    p.name.trim()&&!existing.has(p.id)).map(p=>({id:p.id,name:p.name.trim().slice(0,140)}));
  }
  async function invitePerson(targetId){
   const context=inviteContext();
   if(!valid(targetId)||targetId===me||call.participants?.some(p=>p.id===targetId&&['invited','joined'].includes(p.status)))throw fail('VOICE_CALL_UNAVAILABLE');
   const key=context.callId+':'+targetId;
   if(pendingInvites.has(key))return pendingInvites.get(key);
   const sending=(async()=>{
    const result=await request('invite',{...context,targetId});checkInviteContext(context);
    // Only the authoritative participant snapshot may add a sender or peer.
    await poll();return result;
   })();
   pendingInvites.set(key,sending);try{return await sending;}finally{pendingInvites.delete(key);}
  }
  async function accept(){
   if(!callValid(call)||!call.participants?.some(p=>p.id===me&&p.status==='invited')||busy)return;
   if(!root.isSecureContext)throw fail('CALLS_HTTPS_REQUIRED');
   busy=true;const cid=call.id,token=++mediaToken;emit();
   try{
    await acquire(call.kind,token);
    const before=clock(),wall=Date.now();
    const row=await request('accept',{callId:cid});
    if(!alive||call?.id!==cid||token!==mediaToken||sessionScope()!==initialScope){
     if(sessionScope()===initialScope)await request('leave',{callId:cid}).catch(()=>{});throw fail('CALL_CANCELLED');
    }
    verifiedAt=before;verifiedWall=wall;
    call=row;busy=false;emit();await publishRoom('accept');await openCallChannel();
   }catch(error){
    if(token===mediaToken){
     // Keep the invitation available if permission was declined before acceptance.
     if(!local&&call?.id===cid&&sessionScope()===initialScope){busy=false;emit();}else cleanup();
     message(error);
    }
    throw error;
   }
  }
  async function sendCallEnd(action,callId){
   const token=mediaToken;
   try{await request(action,{callId});}catch(error){if(!call&&mediaToken===token)message(error);}
  }
  async function decline(){
   const row=call;if(!row)return;
   declinedInvitations.add(row.id);if(notified?.callId===row.id)notified=null;
   cleanup();
   await sendCallEnd('decline',row.id);await publishRoom('decline',row);fetchHistory();
  }
  async function finish(all=false){
   const row=call;if(!row)return;cleanup();
   await sendCallEnd(all||row.callerId===me?'end':'leave',row.id);
   await publishRoom('end',row);fetchHistory();
  }
  async function refreshCall(owner){
   if(!call||busy)return;const cid=call.id,token=mediaToken,epoch=upgradeEpoch;
   // A heartbeat rechecks the same session and room membership and returns
   // the full server snapshot, just like status. Use that snapshot on renewal.
   const renew=local&&call.status==='active'&&renewalDue();
   function handleError(error){
    if(!currentCall(cid,token))return;
    if(deniedCall(error)){
     cleanup();if(renew&&error?.code==='VOICE_CALL_UNAVAILABLE')fetchHistory();
    }
    message(error);
   }
   const sentAt=clock(),sentWall=Date.now();
   try{
    const reading=!renew&&local&&call.status==='active';
    if(reading)pendingStatus=owner;
    const retry=renew&&startReport?.recheck?startReport:null;
    let row;
    try{row=await request(renew?'heartbeat':'status',{callId:cid});}
    finally{if(pendingStatus===owner)pendingStatus=null;}
    if(polling!==owner||!currentCall(cid,token))return;
    if(sessionScope()!==initialScope){cleanup();return;}
    if(renew){heartAt=sentAt;heartWallAt=sentWall;}
    if(!callValid(row)||row.id!==cid||row.roomId!==call.roomId||
       !row.participants?.some(p=>p.id===me&&(p.status==='joined'||(!local&&p.status==='invited')))){
     cleanup();fetchHistory();return;
    }
    if(epoch!==upgradeEpoch)return;
    verifiedAt=sentAt;verifiedWall=sentWall;
    const previousJoined=new Set(accepted(call).map(p=>p.id));
    const upgraded=applyCallRow(startReport?.startedAt&&!hasStart(row)?{...row,startedAt:startReport.startedAt}:row);
    const joined=new Set(accepted(row).map(p=>p.id));
    for(const [uid,peer] of peers)if(!joined.has(uid))disconnectPeer(uid,peer);
    reconcileStart(row,retry);
    emit();
    if(call.status==='active'&&local&&membershipFresh()&&voice&&!voiceBusy&&!retryingMicrophone){
     const trigger=voiceOnReturn&&!root.document?.hidden?'foreground':'automatic';
     voiceOnReturn=false;
     resumeVoice(trigger);
    }
    if(call.status==='active'&&local){
     if(!callChannel)await openCallChannel();
     else if(upgraded||[...joined].some(uid=>uid!==me&&!previousJoined.has(uid))){
      await callChannel.broadcast({type:'hello',callId:cid,from:me}).catch(()=>{});
      if(currentCall(cid,token))await syncPeers();
     }
    }
    // Ringing can become active during the status request. Send its first
    // heartbeat immediately, including when the call channel took time to join.
    if(currentCall(cid,token)&&!renew&&local&&call.status==='active'&&renewalDue()){
     const first=clock(),firstWall=Date.now();
     const retryFirst=startReport?.recheck?startReport:null;
     const confirmed=await request('heartbeat',{callId:cid});
     if(polling!==owner||!currentCall(cid,token))return;
     if(sessionScope()!==initialScope||!callValid(confirmed)||confirmed.id!==cid||
        confirmed.roomId!==call.roomId||!accepted(confirmed).some(p=>p.id===me)){cleanup();return;}
     heartAt=verifiedAt=first;heartWallAt=verifiedWall=firstWall;reconcileStart(confirmed,retryFirst);
    }
   }catch(error){if(polling===owner)handleError(error);}
  }
  function presentInvitation(row,id,roomId){
   if(!alive||busy||call||!initialScope||sessionScope()!==initialScope||declinedInvitations.has(id)||
     !callValid(row)||row.id!==id||(roomId&&row.roomId!==roomId)||(!valid(row.callerId)||row.callerId===me)||
     !row.participants?.some(p=>p.id===me&&p.status==='invited'))return;
   call=row;emit();
  }
  async function poll(){
   if(!alive)return;
   if(!initialScope||sessionScope()!==initialScope){if(call||local)cleanup();return;}
   if(busy)return;
   // A suspended status read must not consume the next membership renewal.
   // Only a due heartbeat may supersede that read. Never race two heartbeats
   // or start a second status request while the first remains unresolved.
   if(polling&&polling!==pendingStatus)return;
   if(pendingStatus&&!(local&&call?.status==='active'&&renewalDue()))return;
   const owner=polling={},pending=notified;
   try{
    if(call){
     // A retained WebView may miss statechange/mute events while locked.
     // Recover existing processing only. Device capture remains user driven.
     const cid=call.id,token=mediaToken;
     if(call.status==='active'&&voice&&!voiceBusy&&!retryingMicrophone)resumeVoice();
     await refreshCall(owner);
     if(polling===owner&&currentCall(cid,token)&&call.status==='active'&&local&&sessionScope()===initialScope){
      if(call.kind==='video'&&!cameraChanging&&localCamera()!==lastCamera)cameraChanged();
      if(connected()&&(due(qualityAt,statsInterval)||Date.now()-qualityWallAt>=statsInterval)){
       // Browser stats can stall when locked. They must never block the next heartbeat.
       qualityAt=clock();qualityWallAt=Date.now();sampleQuality();
      }
     }
    }else if(notified){
     const target=notified;
     const row=await request('status',{callId:target.callId});
     if(notified===target){notified=null;presentInvitation(row,target.callId,target.roomId);}
    }else{
     const result=await request('inbox');
     if(!alive||busy||call||notified)return;
     const requestCall=(result.calls||[]).find(c=>valid(c.id)&&c.participantStatus==='invited'&&c.callerId!==me&&!declinedInvitations.has(c.id));
     if(requestCall){
      const row=await request('status',{callId:requestCall.id});
      if(!notified)presentInvitation(row,requestCall.id,requestCall.roomId);
     }
    }
   }catch(error){
    if(notified===pending&&notified&&([401,403,404].includes(error?.status)||['ACCESS_DENIED','VOICE_CALL_UNAVAILABLE'].includes(error?.code)))notified=null;
    message(error);
   }finally{
    if(polling!==owner)return;
    polling=null;
    // A wake can race an older renewal. Coalesce wake events and recheck only
    // if that response did not cover the elapsed interval for this call.
    const overdue=wakePollToken===mediaToken&&call?.status==='active'&&local&&root.navigator?.onLine!==false&&renewalDue();
    wakePollToken=null;
    if(overdue||notified&&notified!==pending)poll().catch(message);
   }
  }
  async function notifyInvitation(invite){
   if(!alive||call||!valid(invite?.roomId)||!valid(invite?.callId)||declinedInvitations.has(invite.callId))return;
   notified={roomId:invite.roomId,callId:invite.callId};
   await poll();
  }
  // Protect speech on congested uplinks. Scope caps to a single sending peer
  // and restore its exact limits only after sustained recovery.
  const canSample=pc=>pc.connectionState==='connected'&&!failed(pc)&&pc.iceConnectionState!=='checking'&&pc.iceConnectionState!=='closed';
  const sendingVideo=sender=>sender.track?.kind==='video'&&sender.track.enabled&&!sender.track.muted&&sender.track.readyState!=='ended';
  function audioPriority(){
   return cameraEnabled&&[...peers.values()].some(({pc,uplink})=>uplink?.saved&&canSample(pc)&&
     sendingVideo(uplink.sender)&&pc.getSenders().includes(uplink.sender));
  }
  function resetSample(peer){
   peer.sampling=null;peer.quality=null;peer.pairKey=null;
   resetHistory(peer);
  }
  // A playout hint is scoped to one receiving peer. Do not replace tracks,
  // renegotiate, rewrite SDP or force latency on browsers with automatic buffers.
  function clearAudioBuffer(peer){
   const previous=peer.playout;
   peer.playout=null;
   if(!previous)return;
   try{
    if(previous.receiver.jitterBufferTarget===previous.target)
     previous.receiver.jitterBufferTarget=previous.original;
   }catch{}
  }
  function tuneAudioBuffer(peer,jitter,concealment){
   const severe=jitter>=.055||concealment>=.06;
   const strained=severe||jitter>=.025||concealment>=.025;
   const state=peer.playout;
   if(!strained){
    if(state&&++state.clean>=3)clearAudioBuffer(peer);
    return;
   }
   if(state)state.clean=0;
   try{
    const receiver=peer.pc.getReceivers?.().find(r=>r.track?.kind==='audio'&&r.track.readyState==='live');
    if(!receiver||!('jitterBufferTarget' in receiver))return;
    if(state&&state.receiver!==receiver)clearAudioBuffer(peer);
    const target=severe?100:65;
    if(peer.playout&&peer.playout.target>=target)return;
    const original=peer.playout?peer.playout.original:receiver.jitterBufferTarget;
    if(original!=null&&(!Number.isFinite(original)||original>=target))return;
    receiver.jitterBufferTarget=target;
    peer.playout={receiver,target,original,clean:0};
   }catch{} // Unsupported hint, leave the engine in control.
  }
  function resetHistory(peer){
   clearAudioBuffer(peer);
   peer.counters=null;peer.needsBaseline=true;
   if(peer.uplink)peer.uplink.bad=peer.uplink.good=0;
  }
  function aggregateQuality(){
   const samples=[...peers.values()].filter(p=>p.pc.connectionState==='connected'&&!failed(p)&&p.quality).map(p=>p.quality);
   const worstRtt=Math.max(...samples.map(s=>s.rtt)),worstLoss=Math.max(...samples.map(s=>s.loss));
   if(!samples.length)return 'unknown';
   if(worstRtt>.6||worstLoss>.08||samples.some(s=>s.jitter>=.055||s.concealment>=.06))return 'poor';
   return worstRtt>.25||worstLoss>.03||samples.some(s=>s.jitter>=.025||s.concealment>=.025)?'fair':'good';
  }
  function publishQuality(){
   const next=aggregateQuality();
   if(next!==quality){quality=next;emit();}
  }
  function tuneVideo(peer,rtt,loss,audioLoss){
   if(!cameraEnabled||peer.pc.connectionState!=='connected')return;
   const sender=peer.pc.getSenders?.().find(sendingVideo);
   if(!sender?.getParameters||!sender.setParameters)return;
   if(peer.uplink?.sender!==sender)peer.uplink={sender,bad:0,good:0};
   const link=peer.uplink;
   if(link.busy)return;
   if(!Number.isFinite(rtt)&&!Number.isFinite(loss)){link.good=link.bad=0;return;}
   // Protect speech earlier than video, only from the far end's receive reports.
   link.bad=rtt>.6||loss>.08||audioLoss>=.04?link.bad+1:0;
   link.good=(rtt??0)<.25&&(loss??0)<.03?link.good+1:0;
   const restore=!!link.saved;
   if(restore?link.good<3:link.bad<2)return;
   const params=sender.getParameters();
   if(params.encodings?.length!==1||params.encodings[0].active===false)return;
   const encoding=params.encodings[0],saved={};
   for(const [key,limit] of [['maxBitrate',260000],['maxFramerate',12]]){
    if(restore ? !Object.hasOwn(link.saved,key) : encoding[key]<=limit)continue;
    saved[key]=encoding[key];
    if(!restore)encoding[key]=Math.min(limit,encoding[key]??limit);
    else if(link.saved[key]===undefined)delete encoding[key];
    else encoding[key]=link.saved[key];
   }
   if(!Object.keys(saved).length)return;
   link.busy=true;link.bad=link.good=0;
   try{
    Promise.resolve(sender.setParameters(params)).then(()=>{
     if(!peer.current()||sessionScope()!==initialScope||link!==peer.uplink||!peer.pc.getSenders().includes(sender))return;
     link.saved=restore?null:saved;emit();
    }).catch(()=>{}).finally(()=>{link.busy=false;});
   }catch{link.busy=false;}
  }
  // Cumulative inbound loss hides a fresh outage after a long healthy call.
  // Keep only counters from the previous sample, scoped to this peer and SSRC.
  async function samplePeer(peer){
   if(!peer.pc.getStats||!peer.current()||sessionScope()!==initialScope)return;
   // A missed sampling interval invalidates this reading. getStats cannot be
   // cancelled, so only allow one spare probe per peer until a promise settles.
   if(peer.sampling){resetSample(peer);publishQuality();}
   if(peer.statsPending>=2)return;
   const sample={at:clock(),wall:Date.now()};
   peer.sampling=sample;peer.statsPending=(peer.statsPending||0)+1;
   const current=()=>peer.sampling===sample&&peer.current()&&canSample(peer.pc)&&sessionScope()===initialScope;
   try{
    const stats=await peer.pc.getStats();
    if(!current())return;
    if(due(sample.at,statsInterval)||Date.now()-sample.wall>=statsInterval){resetSample(peer);publishQuality();return;}
    let rtt,sendLoss,audioLoss,loss,jitter,concealment;
    const counters=new Map(),selected=new Set();
    for(const report of stats.values()){
     if(report.type==='transport'&&report.selectedCandidatePairId)selected.add(report.selectedCandidatePairId);
    }
    const pairKey=JSON.stringify([...selected].sort());
    if(peer.pairKey&&pairKey!==peer.pairKey)resetHistory(peer);
    peer.pairKey=pairKey;
    for(const report of stats.values()){
     if(report.type==='candidate-pair'&&report.state==='succeeded'&&(selected.size?selected.has(report.id):report.nominated)&&Number.isFinite(report.currentRoundTripTime)){
      rtt=Math.max(rtt??0,report.currentRoundTripTime);
     }
     if(report.type==='remote-inbound-rtp'&&['audio','video'].includes(report.kind??report.mediaType)&&Number.isFinite(report.fractionLost)){
      sendLoss=Math.max(sendLoss??0,report.fractionLost);
      if((report.kind??report.mediaType)==='audio')audioLoss=Math.max(audioLoss??0,report.fractionLost);
     }
     if(report.type==='inbound-rtp'&&Number.isFinite(report.packetsLost)&&Number.isFinite(report.packetsReceived)){
      const key=report.id??[report.kind,report.ssrc].join(':');
      const previous=peer.counters?.get(key),{packetsReceived:received,packetsLost:lost}=report;
      const audio=(report.kind??report.mediaType)==='audio';
      const {totalSamplesReceived:samples,concealedSamples:hidden}=report;
      counters.set(key,{received,lost,samples,hidden});
      if(audio&&Number.isFinite(report.jitter)&&report.jitter>=0&&(!previous||received>previous.received))
       jitter=Math.max(jitter??0,report.jitter);
      // Absolute concealment counts may include the previous Wi-Fi or mobile path.
      if(audio&&previous&&received>previous.received&&Number.isFinite(samples)&&Number.isFinite(hidden)){
       const count=samples-previous.samples,missing=hidden-previous.hidden;
       if(count>=800&&missing>=0&&missing<=count)concealment=Math.max(concealment??0,missing/count);
      }
      // Ignore lifetime totals that may include losses on the previous route.
      if(peer.needsBaseline)continue;
      const continuous=previous&&received>=previous.received;
      const missing=Math.max(0,lost-(continuous?previous.lost:0));
      const total=received-(continuous?previous.received:0)+missing;
      if(total>20)loss=Math.max(loss??0,missing/total);
     }
    }
    peer.counters=counters;peer.needsBaseline=false;
    tuneAudioBuffer(peer,jitter,concealment);
    tuneVideo(peer,rtt,sendLoss,audioLoss);
    peer.quality=rtt==null&&sendLoss==null&&loss==null&&jitter==null&&concealment==null?null:{jitter,concealment,rtt:rtt??0,loss:Math.max(sendLoss??0,loss??0)};
   }catch{if(!current())return;resetSample(peer);}
   finally{
    peer.statsPending--;
    if(peer.sampling===sample)peer.sampling=null;
   }
   publishQuality();
  }
  function sampleQuality(){
   if(root.navigator?.onLine===false)return;
   for(const peer of peers.values())if(canSample(peer.pc))samplePeer(peer).catch(()=>{});
  }
  function resumeVoice(trigger='automatic'){
   const graph=voice;
   if(!graph||!call||!alive||!initialScope||sessionScope()!==initialScope)return;
   if(graph.context.state==='running'){
    graph.attempted=false;graph.pending=null;graph.attempt=null;return;
   }
   if(muted||!['suspended','interrupted'].includes(graph.context.state))return;
   if(call.status==='active'&&!membershipFresh()){
    if(trigger==='foreground')voiceOnReturn=true;
    return;
   }
   if(trigger==='automatic'&&graph.attempted)return;
   // An automatic resume can remain pending until a fresh user gesture.
   // Permit one foreground attempt and one gesture to supersede it in order.
   if(graph.pending&&(graph.pending==='gesture'||trigger!=='gesture'&&graph.pending==='foreground'))return;
   // Resume only the graph which the user enabled. Never replace it with raw
   // audio on wake, request a device, or restore a microphone muted by the user.
   graph.attempted=true;graph.pending=trigger;
   const attempt=graph.attempt={at:clock()};
   try{
    Promise.resolve(graph.context.resume()).catch(()=>{}).finally(()=>{
     if(graph.attempt!==attempt)return;
     graph.pending=null;
     if(voice===graph&&alive&&sessionScope()===initialScope)emit();
    });
   }catch{if(graph.attempt===attempt)graph.pending=null;}
  }
  function watchVoice(graph){
   const changed=()=>{
    if(graph!==voice||!alive||sessionScope()!==initialScope)return;
    resumeVoice();
    emit();
   };
   const unwatch=watchTrack(graph.output,changed);
   graph.context.addEventListener?.('statechange',changed);
   graph.detach=()=>{unwatch();graph.context.removeEventListener?.('statechange',changed);};
   resumeVoice();
  }
  function closeGraph(graph){
   if(graph.disposed)return;graph.disposed=true;
   graph.detach?.();graph.output.stop();graph.context.close().catch(()=>{});
  }
  // A stalled gesture must not permanently disable the user's retry button.
  // Rebuild only on explicit request and only if the gesture did not restore audio.
  const brokenGraph=graph=>graph&&(graph.context.state==='closed'||graph.output.readyState!=='live'||graph.output.muted||
   graph.context.state!=='running'&&graph.pending==='gesture'&&due(graph.attempt.at,voiceStartupLimit));
  function disposeVoice(){
   if(voice){closeGraph(voice);voice=null;}
   voicePreset=0;voiceStrength=100;
  }
  async function createVoiceGraph(original,check){
   const context=new root.AudioContext({latencyHint:"interactive"});
   // Locking during startup can leave resume() pending indefinitely. Release
   // staged capture and allow a user retry without waiting for the OS promise.
   let timer,cancel;
   const deadline=new Promise((_,reject)=>{
    cancel=()=>reject(fail('CALL_CANCELLED'));cancelVoiceStartup=cancel;
    timer=root.setTimeout(()=>reject(fail('VOICE_EFFECTS_FAILED')),voiceStartupLimit);
   });
   try{
    await Promise.race([context.resume(),deadline]);check();
    const moduleUrl=new URL("../../vendor/soundtouch/soundtouch-processor.js?v=292",managerUrl).href;
    await Promise.race([context.audioWorklet.addModule(moduleUrl),deadline]);check();
    const source=context.createMediaStreamSource(new root.MediaStream([original]));
    const processor=new root.AudioWorkletNode(context,"soundtouch-processor",{outputChannelCount:[2]});
    const sink=context.createMediaStreamDestination(),filters=voiceFilters(context);
    source.connect(processor).connect(filters.body).connect(filters.resonance).connect(filters.presence).connect(filters.air).connect(filters.level);
    voiceOutput(context,filters.level,sink);
    return {context,source,processor,filters,output:speechTrack(sink.stream.getAudioTracks()[0])};
   }catch(error){context.close().catch(()=>{});throw error;}
   finally{
    root.clearTimeout(timer);
    if(cancelVoiceStartup===cancel)cancelVoiceStartup=null;
   }
  }
  async function setVoicePreset(index,strength=100){
   if(!Number.isFinite(strength)||strength<50||strength>150)throw fail("VOICE_EFFECTS_FAILED");
   if(!Number.isInteger(index)||index<0||index>=semitones.length||voiceBusy||retryingMicrophone)return;
   const original=local?.getAudioTracks()[0],session=mediaToken;
   if(!initialScope||sessionScope()!==initialScope||!call||!original||original.readyState!=="live")throw fail("MICROPHONE_UNAVAILABLE");
   const prior=voice;
   const check=()=>{if(sessionScope()!==initialScope||mediaToken!==session||original!==local?.getAudioTracks()[0])throw fail("CALL_CANCELLED");};
   voiceBusy=true;let fresh=null;
   try{
    if(index&&(!voice||brokenGraph(voice))){
     fresh=await createVoiceGraph(original,check);
    }
    check();
    const graph=fresh||voice;
    if(index)colorVoice(graph,index,strength);
    const next=index?graph.output:original;
    next.enabled=!muted;
    const previous=voice?.output||original;
    if(fresh)voice=fresh;
    const changed=[];
    try{
     for(const peer of peers.values()){
      const sender=peer.pc.getSenders().find(s=>s.track?.kind==="audio");
      if(sender&&sender.track!==next){await sender.replaceTrack(next);changed.push(sender);}
     }
     if(sessionScope()!==initialScope||mediaToken!==session)throw fail("CALL_CANCELLED");
    }catch(error){await Promise.allSettled(changed.map(s=>s.replaceTrack(previous)));throw error;}
    if(fresh){watchVoice(fresh);if(prior)closeGraph(prior);}
    if(!index)disposeVoice();voicePreset=index;voiceStrength=index?strength:100;emit();
   }catch(error){
    if(fresh){if(voice===fresh)voice=prior;closeGraph(fresh);}
    if(prior&&mediaToken!==session)closeGraph(prior);
    throw error;
   }finally{if(mediaToken===session)voiceBusy=false;}
  }
  function micToggle(){
   if(!local)return false;muted=!muted;
   for(const tr of local.getAudioTracks())tr.enabled=!muted;if(voice){voice.output.enabled=!muted;if(!muted)resumeVoice('gesture');}emit();return !muted&&localMicrophone()==='ready';
  }
  async function retryMicrophone(){
   if(voiceBusy||retryingMicrophone||localMicrophone()==='ready')return;
   if(!call||!local||!initialScope||sessionScope()!==initialScope)throw fail('CALL_CANCELLED');
   const token=mediaToken,cid=call.id,stream=local;
   const current=()=>currentCall(cid,token)&&local===stream&&sessionScope()===initialScope;
   const previous=stream.getAudioTracks(),undo=[];
   if(voice&&previous.some(t=>t.readyState==='live'&&!t.muted)){
    if(brokenGraph(voice))return setVoicePreset(voicePreset,voiceStrength);
    if(['suspended','interrupted'].includes(voice.context.state)){
     // A user gesture can resume Web Audio when automatic playback is blocked.
     resumeVoice('gesture');return;
    }
   }
   let capture=null,next=null,fresh=null;
   const check=()=>{if(!current())throw fail('CALL_CANCELLED');};
   retryingMicrophone=true;emit();
   try{
    capture=await root.navigator.mediaDevices.getUserMedia({audio:audioLimits,video:false});
    if(!current())throw fail('CALL_CANCELLED');
    next=capture.getAudioTracks()[0];
    if(!next||next.readyState!=='live'||next.muted)throw fail('MICROPHONE_UNAVAILABLE');
    // Stay silent until every current sender accepts the new track and mute intent is applied.
    next.enabled=false;stagedMicrophone=speechTrack(next);
    // A device retry must never silently switch a processed call to raw audio.
    // Prepare the replacement graph while both input and output are silent.
    if(voice){
     fresh=await createVoiceGraph(next,check);check();
     stagedVoice=fresh;fresh.output.enabled=false;
     colorVoice(fresh,voicePreset,voiceStrength);
    }
    const outgoing=fresh?.output||next;
    for(const peer of peers.values()){
     if(!current())throw fail('CALL_CANCELLED');
     const pc=peer.pc,sender=pc.getSenders().find(s=>s.track?.kind==='audio');
     if(sender){
      const old=sender.track;
      try{await sender.replaceTrack(outgoing);}catch(error){if(peer.current())throw error;continue;}
      if(!peer.current())continue;
      if(sender.track!==outgoing)throw fail('MICROPHONE_UNAVAILABLE');
      undo.push(()=>sender.replaceTrack(old));
     }else{
      const added=pc.addTrack(outgoing,stream);
      undo.push(()=>pc.removeTrack(added));
     }
    }
    if(!current())throw fail('CALL_CANCELLED');
    if(next.readyState!=='live'||next.muted)throw fail('MICROPHONE_UNAVAILABLE');
    if(brokenGraph(fresh))throw fail('MICROPHONE_UNAVAILABLE');
    stream.addTrack(next);observeMicrophone(next);
    if(fresh){
     const prior=voice;voice=fresh;fresh=stagedVoice=null;
     watchVoice(voice);closeGraph(prior);
    }
    for(const track of previous){stream.removeTrack(track);track.stop();}
    next.enabled=outgoing.enabled=!muted;
   }catch(error){
    if(fresh){if(stagedVoice===fresh)stagedVoice=null;closeGraph(fresh);}
    if(next&&!stream.getTracks().includes(next))next.stop();
    await Promise.allSettled(undo.map(async restore=>restore()));throw error;
   }finally{
    if(capture)for(const track of capture.getTracks())if(!local?.getTracks().includes(track))track.stop();
    if(stagedMicrophone===next)stagedMicrophone=null;
    if(currentCall(cid,token)){retryingMicrophone=false;if(current())emit();else cleanup();}
   }
  }
  const neutralEffects=()=>({background:'off',skin:0});
  let effects=null,effectSettings=neutralEffects(),effectLoad=null;
  function releaseEffects(){
   effectLoad?.abort();effectLoad=null;effects?.renderer.close();effects?.raw.stop();effects=null;effectSettings=neutralEffects();
  }
  async function processCamera(raw,settings,check){
   const controller=new AbortController();effectLoad=controller;let renderer;
   try{
    renderer=await root.WFCallVideoEffects.create(raw,settings,{signal:controller.signal,onFailure:()=>{if(effects?.raw===raw){cameraChanged();message(fail('VIDEO_EFFECTS_UNAVAILABLE'));}}});
    check();return {raw,renderer};
   }catch(error){renderer?.close();raw.stop();throw error;}
   finally{if(effectLoad===controller)effectLoad=null;}
  }
  function finishCameraChange(){
   cameraChanging=false;cameraWaiter?.resolve();cameraWaiter=null;
  }
  async function setEffects(value){
   const {background,skin}=value||{};
   if(!['off','blur','studio','wow','room1','room2','room3','room4','room5','room6','room7'].includes(background)||!Number.isInteger(skin)||skin<0||skin>100||!call||call.kind!=='video'||!local||cameraChanging||!root.WFCallVideoEffects?.supported())throw fail('VIDEO_EFFECTS_UNAVAILABLE');
   const cid=call.id,token=mediaToken,stream=local,prior=effects,settings={background,skin};
   const current=()=>currentCall(cid,token)&&local===stream&&cameraEnabled&&sessionScope()===initialScope&&!!initialScope;
   const check=()=>{if(!current())throw fail('CALL_CANCELLED');};check();
   const old=stream.getVideoTracks()[0],enabled=background!=='off'||skin>0;
   if(!old||(!prior&&old.readyState!=='live'))throw fail('CAMERA_UNAVAILABLE');
   if(prior&&enabled&&old.readyState==='live'){
    cameraChanging='effects';emit();
    try{
     await prior.renderer.configure(settings);
     if(!currentCall(cid,token)||local!==stream||effects!==prior||sessionScope()!==initialScope)throw fail('CALL_CANCELLED');
     effectSettings=settings;
    }finally{if(currentCall(cid,token)){finishCameraChange();emit();}}
    return;
   }
   if(!prior&&!enabled)return;
   cameraChanging='effects';emit();let candidate;
   try{
    if(enabled){
     const raw=(prior?.raw||old).clone();candidate=await processCamera(raw,settings,check);
     await replaceCamera(candidate.renderer.track,old,current);effects=candidate;candidate=null;
    }else{await replaceCamera(prior.raw.clone(),old,current);effects=null;}
    prior?.renderer.close();prior?.raw.stop();effectSettings=settings;
   }finally{
    candidate?.renderer.close();candidate?.raw.stop();if(currentCall(cid,token)){finishCameraChange();cameraChanged();emit();}
   }
  }
  function setCameraEnabled(enabled){
   if(!enabled){
    effects?.renderer.cancelChange?.();
    // An explicit audio-only selection overrides any earlier restore request.
    resumeCameraSettings=null;
   }
   cameraEnabled=enabled;if(effects)effects.raw.enabled=enabled;
   for(const track of local.getVideoTracks())track.enabled=enabled;
   cameraChanged();return enabled;
  }
  function parkCamera(){
   if(!call||call.kind!=='video'||!local)return;
   cameraEpoch++;
   if(cameraParked)return;
   const wasOn=cameraEnabled&&local.getVideoTracks().some(track=>track.readyState==='live'&&track.enabled);
   cameraParked=true;
   if(wasOn)resumeCameraSettings={...effectSettings};
   else if(!cameraEnabled||cameraChanging!=='retry')resumeCameraSettings=null;
   cameraEnabled=false;stagedCamera?.stop();
   for(const track of local.getVideoTracks())track.stop();
   releaseEffects();cameraChanged();
  }
  async function unparkCamera(mayResume){
   if(!cameraParked)return;
   const epoch=cameraEpoch;
   // Detach invalidates an in-flight flip/effect. Let its sender rollback
   // finish before restoring so a late rollback cannot undo the new camera.
   if(cameraChanging&&mayResume===true&&resumeCameraSettings){
    if(!cameraWaiter){
     const waiter={};waiter.done=new Promise(resolve=>{waiter.resolve=resolve;});cameraWaiter=waiter;
    }
    await cameraWaiter.done;
    if(epoch!==cameraEpoch||!cameraParked)return;
   }
   if(mayResume===true&&resumeCameraSettings&&(root.document?.hidden||!canResumeMedia(call?.id))){
    // A second lock can occur during a camera rollback. Leave the camera off
    // and let the user explicitly retry once the call is verified again.
    cameraParked=false;cameraEnabled=false;cameraChanged();return false;
   }
   cameraParked=false;
   if(!resumeCameraSettings||mayResume!==true){resumeCameraSettings=null;cameraChanged();return;}
   cameraEnabled=true;
   await changeCamera(false,resumeCameraSettings,true);
   if(epoch===cameraEpoch)resumeCameraSettings=null;
  }
  async function cameraToggle(){
   if(cameraParked)return false;
   if(!call||!local||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_UNSUPPORTED');
   if(call.kind!=='video')throw fail('VIDEO_CALL_REQUIRED');
   if(!initialScope||sessionScope()!==initialScope)throw fail('CALL_CANCELLED');
   const state=localCamera(),usable=local.getVideoTracks().some(track=>track.readyState==='live'&&!track.muted);
   if(cameraChanging==='switch'||(usable&&(state==='on'||state==='off')))return setCameraEnabled(!cameraEnabled);
   if(cameraChanging)return false;
   cameraEnabled=true;
   const epoch=cameraEpoch;
   const result=await changeCamera(false,resumeCameraSettings);
   if(epoch===cameraEpoch)resumeCameraSettings=null;
   return result;
  }
  async function replaceCamera(next,previous,current){
   if(!next||next.readyState!=='live'||next.muted)throw fail('CAMERA_UNAVAILABLE');
   // No staged sender may transmit before every current peer accepts the new camera.
   stagedCamera=next;next.enabled=false;
   const changes=[];
   try{
    for(const peer of peers.values()){
     if(!current())throw fail('CALL_CANCELLED');
     const pc=peer.pc,sender=pc.getSenders().find(s=>s.track?.kind==='video');
     if(sender){
      const old=sender.track;
      try{await sender.replaceTrack(next);}catch(error){if(peer.current())throw error;continue;}
      if(!peer.current())continue;
      changes.push(()=>sender.replaceTrack(old));
      if(sender.track!==next)throw fail('CAMERA_UNAVAILABLE');
     }else{
      const added=pc.addTrack(next,local);changes.push(()=>pc.removeTrack(added));
     }
    }
    if(!current())throw fail('CALL_CANCELLED');
    if(next.readyState!=='live'||next.muted)throw fail('CAMERA_UNAVAILABLE');
    local.addTrack(next);if(previous)local.removeTrack(previous);
    next.enabled=cameraEnabled;observeLocal(next);previous?.stop();
   }catch(error){
    next.stop();await Promise.allSettled(changes.map(async undo=>undo()));throw error;
   }finally{if(stagedCamera===next)stagedCamera=null;}
  }
  async function changeCamera(flip,restoreSettings=null,automatic=false){
   if(!call||!local||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_UNSUPPORTED');
   if(call.kind!=='video')throw fail('VIDEO_CALL_REQUIRED');
   if(cameraChanging)throw fail('CALL_BUSY');
   const token=mediaToken,cid=call.id,stream=local,devices=root.navigator.mediaDevices;
   const epoch=cameraEpoch;
   const current=()=>epoch===cameraEpoch&&!cameraParked&&currentCall(cid,token)&&local===stream&&!!initialScope&&sessionScope()===initialScope&&
    (!automatic||!root.document?.hidden&&canResumeMedia(cid));
   const check=()=>{if(!current())throw fail('CALL_CANCELLED');};
   check();
   const previous=stream.getVideoTracks().find(track=>track.readyState==='live')||stream.getVideoTracks()[0];
   if(flip&&(!previous||!cameraEnabled))return false;
   const captured=effects?.raw||previous;const settings=captured?.getSettings?.()||{};
   const facing=settings.facingMode,target=facing==='environment'?'user':'environment';
   const original=settings.deviceId?{deviceId:{exact:settings.deviceId}}:facing?{facingMode:{exact:facing}}:{};
   async function install(selection,verifyChange,retryInterrupted=false){
    check();
    const constraints={audio:false,video:{...videoLimits,...selection}};
    let capture;
    try{capture=await devices.getUserMedia(constraints);}
    catch(error){
     check();
     if(!retryInterrupted||!['NotReadableError','AbortError'].includes(error.name))throw error;
     if(!cameraEnabled)return false;
     if(!previous||stream.getVideoTracks().find(track=>track.readyState==='live')!==previous)throw error;
     if(!previous.muted||!previous.enabled){if(localCamera()==='on')return true;throw error;}
     // An exclusive device cannot reopen while its interrupted capture still holds the camera.
     if(captured!==previous)captured.stop();previous.stop();cameraChanged();check();
     if(!cameraEnabled)return false;
     capture=await devices.getUserMedia(constraints);
    }
    try{
     check();
     const next=capture.getVideoTracks()[0],actual=next?.getSettings?.()||{};
     if(verifyChange){
      const changedId=settings.deviceId&&actual.deviceId&&settings.deviceId!==actual.deviceId;
      const sameId=settings.deviceId&&settings.deviceId===actual.deviceId;
      const changedFacing=!!facing&&actual.facingMode===target;
      if(sameId||(!changedId&&!changedFacing)||(selection.facingMode&&actual.facingMode&&!changedFacing))
       throw fail('CAMERA_SWITCH_UNAVAILABLE');
     }
     if(effects||restoreSettings&&(restoreSettings.background!=='off'||restoreSettings.skin>0)){
      const prior=effects,settings=restoreSettings||effectSettings;
      const candidate=await processCamera(next.clone(),settings,check);
      try{await replaceCamera(candidate.renderer.track,previous,current);effects=candidate;effectSettings=settings;}
      catch(error){candidate.renderer.close();candidate.raw.stop();throw error;}
      prior?.renderer.close();prior?.raw.stop();
     }else await replaceCamera(next,previous,current);
     return true;
    }finally{for(const track of capture.getTracks())if(!stream.getTracks().includes(track))track.stop();}
   }
   cameraChanging=flip?'switch':'retry';
   try{
    if(!flip){
     // The previous camera may have been unplugged. Prefer it if still available.
     const preference=settings.deviceId?{deviceId:{ideal:settings.deviceId}}:{facingMode:{ideal:facing||'user'}};
     return await install(preference,false,true);
    }else{
     let alternate;
     if(settings.deviceId&&devices.enumerateDevices){
      const list=await devices.enumerateDevices().catch(()=>[]);check();
      const inputs=list.filter(device=>device.kind==='videoinput'&&device.deviceId);
      const index=inputs.findIndex(device=>device.deviceId===settings.deviceId);
      if(index>=0&&inputs.length>1)alternate=inputs[(index+1)%inputs.length].deviceId;
     }
     let selection=!facing&&alternate?{deviceId:{exact:alternate}}:{facingMode:{exact:target}};
     async function openAlternate(){
      try{await install(selection,true);}
      catch(error){
       if(!alternate||!selection.facingMode||!['OverconstrainedError','NotFoundError'].includes(error.name))throw error;
       selection={deviceId:{exact:alternate}};await install(selection,true);
      }
     }
     try{await openAlternate();}
     catch(error){
      check();if(!alternate||!['NotReadableError','AbortError'].includes(error.name))throw error;
      // Some phones can open only one camera at a time. Keep the microphone live
      // and restore the original camera if opening the second one still fails.
      if(captured!==previous)captured.stop();previous.stop();cameraChanged();
      try{await install(selection,true);}
      catch(retryError){check();await install(original,false);throw retryError;}
     }
    }
    return true;
   }catch(error){
    check();throw fail(flip?'CAMERA_SWITCH_UNAVAILABLE':'CAMERA_UNAVAILABLE');
   }finally{
    if(currentCall(cid,token)){finishCameraChange();if(initialScope&&sessionScope()===initialScope)cameraChanged();else cleanup();}
   }
  }
  function applyCallRow(row){
   const upgraded=call?.kind==='audio'&&row.kind==='video';
   if(upgraded)cameraEnabled=false;
   call=row;
   for(const peer of peers.values()){
    const pending=peer.pendingVideo;
    if(!pending)continue;
    const same=pending.frame.videoUpgradeId===row.videoUpgrade?.id;
    if(Date.now()-pending.at>45000||same&&['declined','expired'].includes(row.videoUpgrade.status)){peer.pendingVideo=null;continue;}
    if(upgraded){
     peer.pendingVideo=null;
     if(same&&row.videoUpgrade.status==='accepted')signal(pending.frame).catch(message);
    }
   }
   return upgraded;
  }
  function pendingUpgrade(){
   const u=call?.videoUpgrade;
   return u?.status==='pending'&&valid(u.id)?u:null;
  }
  async function changeVideoMode(requestId,accept){
   if(!call||call.kind!=='audio'||!local||call.status!=='active'||!initialScope||sessionScope()!==initialScope)throw fail('VIDEO_CALL_REQUIRED');
   if(upgradeBusy)return;
   const deciding=typeof accept==='boolean',pending=pendingUpgrade();
   if(deciding){
    if(!call.canUpgradeVideo||!pending||pending.id!==requestId||pending.targetId!==me)throw fail('VIDEO_UPGRADE_EXPIRED');
   }else if(!call.canUpgradeVideo||!connected()||pending||!valid(requestId))throw fail('VIDEO_CALL_REQUIRED');
   const callId=call.id,token=mediaToken;
   upgradeBusy=true;emit();
   try{
    const row=await request(deciding?'upgradeDecide':'upgradeRequest',deciding?{callId,requestId,accept}:{callId,requestId});
    if(!currentCall(callId,token)||sessionScope()!==initialScope)throw fail('CALL_CANCELLED');
    if(!callValid(row)||row.id!==callId||row.roomId!==call.roomId||!accepted(row).some(p=>p.id===me))throw fail('VIDEO_CALL_REQUIRED');
    upgradeEpoch++;
    // An older request response must never undo a decision already observed during polling.
    const same=call.videoUpgrade?.id===row.videoUpgrade?.id;
    if(!(call.kind==='video'&&row.kind==='audio')&&!(same&&call.videoUpgrade?.status!=='pending'&&row.videoUpgrade?.status==='pending'))applyCallRow(row);
    callChannel?.broadcast({type:'upgradeChanged',callId,from:me}).catch(()=>{});
   }catch(error){
    if(error?.code!=='CONFLICT')throw error;
    if(currentCall(callId,token))await poll();
    throw fail('VIDEO_UPGRADE_EXPIRED');
   }finally{if(currentCall(callId,token)){upgradeBusy=false;emit();}}
  }
  const switchCamera=()=>changeCamera(true);
  async function switchMode(kind){
   if(!['audio','video'].includes(kind)||!call)return;
   if(kind==='video'&&call.kind==='audio'){
    if(!call.canUpgradeVideo)throw fail('VIDEO_CALL_REQUIRED');
    return changeVideoMode(root.crypto.randomUUID());
   }
   if(kind==='video'&&localCamera()!=='on')await cameraToggle();
   if(kind==='audio'&&call.kind==='video'&&local)setCameraEnabled(false);
  }
  function stop(){
   root.document?.removeEventListener('freeze',freeze);
   root.document?.removeEventListener('resume',thaw);
   alive=false;root.document?.removeEventListener('visibilitychange',wake);root.removeEventListener?.('pageshow',wake);root.removeEventListener?.('online',resume);root.removeEventListener?.('offline',offline);networkConnection?.removeEventListener?.('change',networkChanged);channel?.stop();channel=null;
   const prev=call;cleanup();
   if(prev&&initialScope&&sessionScope()===initialScope&&(prev.callerId===me||accepted(prev).some(p=>p.id===me)))request(prev.callerId===me?'end':'leave',{callId:prev.id}).catch(()=>{});
  }
  const sameHandoff=(now,then)=>now>=then&&now-then<4000;
  function resume(forceNewRoute=false,foreground=false){
   if(!alive||root.navigator?.onLine===false)return;
   // Android can see the new route before the browser updates connection.type.
   const duplicate=forceNewRoute===true&&sameHandoff(Date.now(),nativeHandoffAt);
   const newNetwork=networkOffline||forceNewRoute===true&&!duplicate;networkOffline=false;
   if(newNetwork||duplicate)lastNetworkType=networkType()||lastNetworkType;
   if(!call)return;
   if(!initialScope||sessionScope()!==initialScope){cleanup();return;}
   if(newNetwork||foreground){
    if(polling&&local&&call.status==='active')wakePollToken=mediaToken;
    for(const peer of peers.values())resetSample(peer);
    // A route change schedules an ICE restart. Do not sample its outgoing
    // candidate pair first, especially when a browser probe is already stuck.
    qualityAt=newNetwork?clock():-Infinity;qualityWallAt=newNetwork?Date.now():-Infinity;publishQuality();
   }
   for(const [uid,peer] of peers)if(newNetwork||peer.recoveryPending||failed(peer.pc)){
    // A lock can hide the route change from the browser. Grant at most one
    // extra round on a real return, never on repeated pageshow/online events.
    const returning=foreground&&failed(peer.pc)&&!peer.recovering&&!peer.wakeRetryUsed;
    if(newNetwork||returning&&peer.retry>=3){
     peer.wakeRetryUsed=!newNetwork;
     peer.retry=0;peer.recoveryRound++;peer.failureReported=false;
    }
    if(newNetwork)peer.lastRouteAt=Date.now();
    if(newNetwork||returning)cancelRecovery(peer);
    recoverPeer(uid,peer);
   }
   poll().catch(message);
  }
  const joinedLocally=id=>alive&&!!initialScope&&sessionScope()===initialScope&&call?.status==='active'&&call.id===id&&
   !!local&&accepted(call).some(p=>p.id===me);
  const canResumeMedia=id=>joinedLocally(id)&&membershipFresh();
  function networkPulse(id,changed=false){
   if(!joinedLocally(id)||root.navigator?.onLine===false)return;
   const now=Date.now();
   if(changed){nativeHandoffAt=now;lastNetworkType=networkType()||lastNetworkType;}
   for(const [uid,peer] of peers){
    if(!peer.current())continue;
    // A native handoff is a hint. Keep a working media path intact and
    // coalesce a browser route notification for the same switch.
    if(changed&&!sameHandoff(now,peer.lastRouteAt)){
     peer.lastRouteAt=now;resetSample(peer);
     if(failed(peer.pc)&&!peer.recovering){
      peer.retry=0;peer.recoveryRound++;peer.failureReported=false;peer.wakeRetryUsed=false;
      cancelRecovery(peer);recoverPeer(uid,peer,0);
     }
    }
    if(!peer.restartTask&&!peer.recovering&&!peer.failureReported&&callChannel?.isConnected()&&
       (failed(peer.pc)||peer.recoveryPending))recoverPeer(uid,peer,recoveryDelay(peer.pc));
    const task=peer.restartTask;
    if(task&&(due(task.at,task.delay)||now-task.wall>=task.delay))task.run().catch(message);
   }
   if(changed)publishQuality();
  }
  function offline(){
   if(!alive||root.navigator?.onLine!==false)return;
   networkOffline=true;
   for(const peer of peers.values())resetSample(peer);
   if(call&&sessionScope()===initialScope)publishQuality();
  }
  function networkChanged(){
   const nextType=networkType();
   // Throughput and round-trip updates can also emit change on the same route.
   if(nextType&&nextType!==lastNetworkType)resume(true);
  }
  function wake(event){
   if(root.document?.hidden){wasHidden=true;return;}
   const foreground=wasHidden||event?.persisted===true;wasHidden=false;
   if(!call)return;
   if(!initialScope||sessionScope()!==initialScope){cleanup();return;}
   if(foreground)resumeVoice('foreground');
   if(root.navigator?.onLine===false){offline();return;}
   const type=networkType();
   resume(!!type&&type!==lastNetworkType,foreground);
  }
  // A renderer can thaw while the phone is still locked, with no visibility
  // or route event. Reconcile just the joined call, never start capture here.
  function freeze(){
   suspendedCall=call&&joinedLocally(call.id)?{id:call.id,token:mediaToken}:null;
   if(suspendedCall)wasHidden=true;
  }
  function thaw(){
   const saved=suspendedCall;suspendedCall=null;
   if(!saved||!currentCall(saved.id,saved.token))return;
   if(!initialScope||sessionScope()!==initialScope){cleanup();return;}
   if(!joinedLocally(saved.id))return;
   if(!root.document?.hidden){wake();return;}
   if(root.navigator?.onLine===false){offline();return;}
   const type=networkType();
   resume(!!type&&type!==lastNetworkType);
   networkPulse(saved.id);
  }
  root.document?.addEventListener('freeze',freeze);
  root.document?.addEventListener('resume',thaw);
  root.document?.addEventListener('visibilitychange',wake);
  root.addEventListener?.('pageshow',wake);
  networkConnection?.addEventListener?.('change',networkChanged);
  root.addEventListener?.('online',resume);
  root.addEventListener?.('offline',offline);
  emit();
  return Object.freeze({selectRoom:joinRoom,teamCue,start,invitePeople,invitePerson,accept,decline,finish,poll,notifyInvitation,setVoicePreset,micToggle,retryMicrophone,cameraToggle,parkCamera,unparkCamera,switchCamera,switchMode,decideVideo:changeVideoMode,setEffects,stop,
   canResumeMedia,networkPulse,
   getState:snapshot});
 }
 root.WFCallManager=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports={create};
})(globalThis);
