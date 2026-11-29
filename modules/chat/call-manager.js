/* Standalone WOW callManager: WebRTC mesh (max 4) + private Supabase
   Realtime Broadcast/Presence. No changes to existing chat messages. */
(function(root){
 'use strict';
 if(root.WFCallManager)return;
 const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
 const fail=code=>Object.assign(new Error(code),{code});
 const valid=id=>typeof id==='string'&&UUID.test(id);
 const videoLimits={width:{ideal:640,max:960},height:{ideal:360,max:540},frameRate:{ideal:15,max:24}};
 function create({api,invitation,onState=()=>{},onRemote=()=>{},onPresence=()=>{},onHistory=()=>{},onError=()=>{}}){
  if(!api?.realtimeCredentials||!root.WFCallRealtime||!root.RTCPeerConnection)throw fail('CALLS_UNSUPPORTED');
  let alive=true,room=null,channel=null,callChannel=null,call=null,local=null,ice=null,iceLoading=null,muted=false;
   let relayReady=null,iceExpiresAt=0,facingMode='user',cameraChanging=false,quality='unknown',qualityAt=0;
  let peers=new Map(),joining=false,busy=false,polling=false,mediaToken=0,heartAt=0,connectedAck=false;
  let networkOffline=root.navigator?.onLine===false;
  const networkConnection=root.navigator?.connection;
  const networkType=()=>{
   const type=networkConnection?.type;
   return type&&type!=='none'&&type!=='unknown'?type:null;
  };
  let lastNetworkType=networkType();
  const getMe=()=>api.getSession?.()?.userId||api.getSession?.()?.currentAccount?.id;
  const me=getMe();
  if(!valid(me))throw fail('CALLS_AUTH_REQUIRED');
  let notified=valid(invitation?.roomId)&&valid(invitation?.callId)?invitation:null;
  const request=(name,data={})=>api.request('chat.call.'+name,data);
  const failed=pc=>['failed','disconnected'].includes(pc.connectionState)||['failed','disconnected'].includes(pc.iceConnectionState);
  const connected=()=>[...peers.values()].some(peer=>peer.pc.connectionState==='connected'&&!failed(peer.pc));
  const emit=()=>{if(alive)onState({call,muted,localStream:local,peers:[...peers.keys()],connected:connected(),relayReady,quality,busy});};
  const message=err=>{if(alive&&!['REALTIME_DISCONNECTED','REALTIME_ACK_TIMEOUT','REALTIME_CONNECTION_FAILED','REALTIME_JOIN_TIMEOUT'].includes(err?.code))onError(err?.code||err?.name||'CALL_FAILED');};
  const channelFor=(topic,onBroadcast,onPres)=>root.WFCallRealtime.create({
    topic,credentials:()=>api.realtimeCredentials(),onBroadcast,onPresence:onPres||(()=>{}),
    onStatus:state=>{
     if(state==='denied'&&call)finish(false).catch(()=>{});
     else if(state==='connected'&&call?.status==='active')syncPeers().catch(message);
    }
  });
  function disconnectPeer(uid,p){
   peers.delete(uid);
   if(p.restartTimer!==null&&p.restartTimer!==undefined)root.clearTimeout(p.restartTimer);
   p.pc.onnegotiationneeded=null;p.pc.onicecandidate=null;p.pc.ontrack=null;p.pc.onconnectionstatechange=null;p.pc.oniceconnectionstatechange=null;
   try{p.pc.close();}catch(_){}onRemote(uid,null);
  }
  function cleanup(){
   mediaToken++;
   for(const [uid,p] of peers)disconnectPeer(uid,p);
   if(local){for(const tr of local.getTracks())tr.stop();local=null;}
   callChannel?.stop();callChannel=null;call=null;ice=null;iceLoading=null;iceExpiresAt=0;relayReady=null;quality='unknown';qualityAt=0;
   muted=false;connectedAck=false;heartAt=0;facingMode='user';cameraChanging=false;busy=false;emit();
  }
  const callValid=c=>c&&valid(c.id)&&valid(c.roomId)&&['ringing','active'].includes(c.status);
  function accepted(c){return c?.participants?.filter(p=>p.status==='joined'&&valid(p.id))||[];}
  function incoming(c){return c?.callerId!==me&&!c.participants?.some(p=>p.id===me&&p.status==='joined');}
  async function fetchHistory(){
   if(!room||!alive)return;const id=room.id;
   try{const response=await request('history',{roomId:id});if(alive&&room?.id===id)onHistory(response.history||[]);}catch(_){}
  }
  async function joinRoom(next){
   if(!alive)return;
   const id=next?.id;
   if(room?.id===id)return;
   channel?.stop();channel=null;room=next||null;
   onPresence([]);onHistory([]);if(!room||!valid(room.id))return;
   channel=channelFor('wow-call-room:'+room.id,data=>{
    if(data?.callId&&valid(data.callId)&&['ring','accept','decline','end','leave'].includes(data.type))
      poll().catch(message);
   },states=>{if(alive)onPresence(states.map(x=>({id:x.key,online:true})));});
   await channel.connect().catch(message);
   fetchHistory();
  }
  async function publishRoom(type,c=call){
   if(!c||!channel||room?.id!==c.roomId)return;
   await channel.broadcast({type,callId:c.id,roomId:c.roomId}).catch(()=>{});
  }
  async function openCallChannel(){
   if(!call||call.status!=='active'||callChannel||!local)return;
   const callId=call.id;
   callChannel=channelFor('wow-call:'+callId,payload=>signal(payload).catch(message),()=>{
    if(alive&&call?.id===callId)syncPeers().catch(message);
   });
   try{
    await callChannel.connect();
    if(!alive||call?.id!==callId)return;
    await callChannel.broadcast({type:'hello',callId,from:me});
    await syncPeers();
   }catch(error){callChannel?.stop();callChannel=null;message(error);}
  }
  async function sendSignal(to,data){
   if(!callChannel||!call?.id||!callChannel.isConnected())throw fail('REALTIME_DISCONNECTED');
   return callChannel.broadcast({type:'signal',callId:call.id,from:me,to,...data});
  }
  async function loadIce(callId,refresh=false){
   if(!refresh&&ice&&(!iceExpiresAt||Date.now()<iceExpiresAt-60000))return ice;
   if(iceLoading?.callId===callId)return iceLoading.promise;
   const token=mediaToken,entry={callId,promise:null};
   entry.promise=(async()=>{
    const next=await request('ice',{callId});
    if(!alive||token!==mediaToken||call?.id!==callId)throw fail('CALL_CANCELLED');
    ice=next;relayReady=next.relayReady===true;
    iceExpiresAt=Number.isFinite(next.expiresIn)&&next.expiresIn>0?Date.now()+next.expiresIn*1000:0;
    return next;
   })();
   iceLoading=entry;
   try{return await entry.promise;}finally{if(iceLoading===entry)iceLoading=null;}
  }
  function recoverPeer(uid,peer,delay=350){
   if(!alive||!call||peers.get(uid)!==peer||peer.pc.connectionState==='closed')return;
   peer.recoveryPending=true;
   if(peer.restartTimer!==null||peer.recovering)return;
   const token=mediaToken,callId=call.id;
   const current=()=>alive&&token===mediaToken&&call?.id===callId&&peers.get(uid)===peer;
   peer.restartTimer=root.setTimeout(async()=>{
    peer.restartTimer=null;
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
     peer.pc.setConfiguration?.({iceServers:next.iceServers||[]});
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
   },delay);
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
   const conf={iceServers:result.iceServers||[]};
   const pc=new root.RTCPeerConnection(conf);
   const peer={pc,polite:me.localeCompare(peerId)>0,makingOffer:false,ignoreOffer:false,
    answerPending:false,pending:[],retry:0,recoveryRound:0,restartTimer:null,recovering:false,recoveryPending:false,failureReported:false,renegotiate:false,ready:false};
   peers.set(peerId,peer);
   pc.onicecandidate=event=>{
    if(!event.candidate||token!==mediaToken||call?.id!==callId)return;
    sendSignal(peerId,{candidate:event.candidate.toJSON()}).catch(message);
   };
   pc.ontrack=event=>{if(!alive||!call)return;
    const stream=event.streams?.[0]||new root.MediaStream([event.track]);
    onRemote(peerId,stream);
   };
   pc.onconnectionstatechange=pc.oniceconnectionstatechange=()=>{
    if(!alive||call?.id!==callId)return;
    if(pc.connectionState==='connected'&&!failed(pc)){
     peer.ready=true;peer.retry=0;peer.recoveryPending=false;peer.failureReported=false;
     if(peer.restartTimer!==null){root.clearTimeout(peer.restartTimer);peer.restartTimer=null;}
     if(!connectedAck){connectedAck=true;request('connected',{callId}).catch(()=>{});}
    }else if(failed(pc)){
     quality='unknown';recoverPeer(peerId,peer,pc.connectionState==='disconnected'||pc.iceConnectionState==='disconnected'?1800:350);
    }else if(pc.connectionState==='closed'){onRemote(peerId,null);}
    emit();
   };
   pc.onnegotiationneeded=async()=>{
    try{
     if(!alive||call?.id!==callId||peer.makingOffer)return;
     if(!callChannel?.isConnected()){peer.renegotiate=true;return;}
     // Both devices add tracks as soon as they join. Give the first offer to
     // one device so rolling back a simultaneous offer cannot lose its ICE candidates.
     if(peer.polite&&!pc.remoteDescription)return;
     peer.makingOffer=true;
     await pc.setLocalDescription();
     if(pc.localDescription)await sendSignal(peerId,{description:{type:pc.localDescription.type,sdp:pc.localDescription.sdp}});
     peer.renegotiate=false;
    }catch(error){message(error);}finally{peer.makingOffer=false;}
   };
   for(const tr of local.getTracks())pc.addTrack(tr,local);
   emit();return peer;
  }
  async function syncPeers(){
   if(!call||call.status!=='active'||!callChannel?.isConnected()||!local)return;
   for(const [uid,peer] of peers){
    if(peer.recoveryPending||failed(peer.pc))recoverPeer(uid,peer);
    else if(peer.renegotiate)peer.pc.onnegotiationneeded?.();
   }
   const present=callChannel.presence();
   const online=new Set(present.map(p=>p.key));
   // Presence is advisory only. SQL decides actual call membership.
   for(const p of accepted(call))if(p.id!==me&&online.has(p.id)){
    const peer=await buildPeer(p.id);
    if(peer?.pc.signalingState==='have-local-offer'&&peer.pc.localDescription){
     await sendSignal(p.id,{description:{type:'offer',sdp:peer.pc.localDescription.sdp}}).catch(()=>{});
    }
   }
  }
  async function signal(frame){
   if(!frame||frame.type!=='signal'||!call||frame.callId!==call.id||
     frame.to!==me||!valid(frame.from)||frame.from===me||
     !accepted(call).some(p=>p.id===frame.from))return;
   const peer=await buildPeer(frame.from);if(!peer)return;
   const pc=peer.pc;
   try{
    if(frame.description){
     const description=frame.description;
     if(!['offer','answer'].includes(description.type)||typeof description.sdp!=='string'||description.sdp.length>24000)return;
     const collision=description.type==='offer'&&(peer.makingOffer||pc.signalingState!=='stable');
     peer.ignoreOffer=!peer.polite&&collision;if(peer.ignoreOffer)return;
     peer.answerPending=description.type==='answer';
     await pc.setRemoteDescription(description);
     peer.answerPending=false;
     for(const candidate of peer.pending.splice(0))await pc.addIceCandidate(candidate).catch(()=>{});
     if(description.type==='offer'){
      await pc.setLocalDescription();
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
   }catch(error){message(error);}
  }
  async function acquire(kind,token){
   if(!root.navigator?.mediaDevices?.getUserMedia)throw fail('MICROPHONE_UNAVAILABLE');
   const stream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},
    video:kind==='video'?videoLimits:false});
   if(!alive||mediaToken!==token){for(const tr of stream.getTracks())tr.stop();throw fail('CALL_CANCELLED');}
   local=stream;emit();return stream;
  }
  async function start(target,kind='audio'){
   if(!alive||call||busy||!target||!valid(target.id)||!['audio','video'].includes(kind))throw fail('CALL_BUSY');
   if(!root.isSecureContext||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_HTTPS_REQUIRED');
   busy=true;const token=++mediaToken;emit();
   try{
    await acquire(kind,token);
    const row=await request('start',{roomId:target.id,kind});
    if(!alive||token!==mediaToken){
     if(valid(row?.id))await request('end',{callId:row.id}).catch(()=>{});
     throw fail('CALL_CANCELLED');
    }
    call={...row,kind};busy=false;emit();await publishRoom('ring');
    if(room?.id!==row.roomId)poll().catch(()=>{});
    return row;
   }catch(error){if(token===mediaToken){cleanup();message(error);}throw error;}
  }
  async function accept(){
   if(!callValid(call)||!call.participants?.some(p=>p.id===me&&p.status==='invited')||busy)return;
   if(!root.isSecureContext)throw fail('CALLS_HTTPS_REQUIRED');
   busy=true;const cid=call.id,token=++mediaToken;emit();
   try{
    await acquire(call.kind,token);
    const row=await request('accept',{callId:cid});
    if(!alive||call?.id!==cid||token!==mediaToken){
     await request('leave',{callId:cid}).catch(()=>{});throw fail('CALL_CANCELLED');
    }
    call=row;busy=false;emit();await publishRoom('accept');await openCallChannel();
   }catch(error){
    if(token===mediaToken){
     // Keep the invitation available if permission was declined before acceptance.
     if(!local&&call?.id===cid){busy=false;emit();}else cleanup();
     message(error);
    }
    throw error;
   }
  }
  async function decline(){
   const row=call;if(!row)return;cleanup();
   await request('decline',{callId:row.id}).catch(message);await publishRoom('decline',row);fetchHistory();
  }
  async function finish(all=false){
   const row=call;if(!row)return;cleanup();
   await request(all||row.callerId===me?'end':'leave',{callId:row.id}).catch(message);
   await publishRoom('end',row);fetchHistory();
  }
  async function refreshCall(){
   if(!call||busy)return;const cid=call.id;
   // A heartbeat rechecks the same session and room membership and returns
   // the full server snapshot, just like status. Use that snapshot on renewal.
   const renew=local&&call.status==='active'&&Date.now()-heartAt>14000;
   if(renew)heartAt=Date.now();
   try{
    const row=await request(renew?'heartbeat':'status',{callId:cid});
    if(!alive||call?.id!==cid)return;
    if(!callValid(row)||!row.participants?.some(p=>p.id===me&&['invited','joined'].includes(p.status))){cleanup();fetchHistory();return;}
    call=row;
    const joined=new Set(accepted(row).map(p=>p.id));
    for(const [uid,peer] of peers)if(!joined.has(uid))disconnectPeer(uid,peer);
    emit();
    if(call.status==='active'&&local)await openCallChannel();
    // Ringing can become active during the status request. Send its first
    // heartbeat immediately, including when the call channel took time to join.
    if(!renew&&local&&call.status==='active'&&Date.now()-heartAt>14000){
     heartAt=Date.now();request('heartbeat',{callId:cid}).catch(message);
    }
   }catch(error){
    if(call?.id===cid&&([401,403].includes(error?.status)||['AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED','ACCESS_DENIED','VOICE_CALL_UNAVAILABLE'].includes(error?.code))){
     cleanup();if(renew&&error?.code==='VOICE_CALL_UNAVAILABLE')fetchHistory();
    }
    message(error);
   }
  }
  async function poll(){
   if(!alive||polling||busy)return;
   const session=api.getSession?.();
   if(!session?.authenticated||getMe()!==me){if(call||local)cleanup();return;}
   polling=true;const pending=notified;
   try{
    if(call){await refreshCall();if(call?.status==='active'&&connected()&&Date.now()-qualityAt>7500){
      qualityAt=Date.now();await sampleQuality();
     }}
    else if(notified){
     const target=notified;
     const row=await request('status',{callId:target.callId});
     if(notified===target)notified=null;
     if(alive&&!call&&api.getSession?.()?.authenticated&&getMe()===me&&callValid(row)&&
       row.id===target.callId&&row.roomId===target.roomId&&row.callerId!==me&&row.participants?.some(p=>p.id===me&&p.status==='invited')){
      call=row;emit();
     }
    }else{
     const result=await request('inbox');
     if(!alive||call)return;
     const requestCall=(result.calls||[]).find(c=>c.participantStatus==='invited'&&c.callerId!==me);
     if(requestCall){
      const row=await request('status',{callId:requestCall.id});
      if(!alive||call||!callValid(row)||row.callerId===me||
         !row.participants?.some(p=>p.id===me&&p.status==='invited'))return;
      call=row;emit();
     }
    }
   }catch(error){
    if(notified===pending&&notified&&([401,403,404].includes(error?.status)||['ACCESS_DENIED','VOICE_CALL_UNAVAILABLE'].includes(error?.code)))notified=null;
    message(error);
   }finally{polling=false;if(notified&&notified!==pending)poll().catch(message);}
  }
  async function notifyInvitation(invite){
   if(!alive||call||!valid(invite?.roomId)||!valid(invite?.callId))return;
   notified={roomId:invite.roomId,callId:invite.callId};
   await poll();
  }
  async function sampleQuality(){
   const activePeers=[...peers.values()].filter(peer=>peer.pc.connectionState==='connected');
   if(!activePeers.length){quality='unknown';emit();return;}
   let worstRtt=0,worstLoss=0,measured=false;
   for(const peer of activePeers){
    if(typeof peer.pc.getStats!=='function')continue;
    try{
     const stats=await peer.pc.getStats();
     for(const report of stats.values()){
      if(report.type==='candidate-pair'&&report.state==='succeeded'&&report.nominated&&
         Number.isFinite(report.currentRoundTripTime)){
       worstRtt=Math.max(worstRtt,report.currentRoundTripTime);measured=true;
      }
      if(report.type==='inbound-rtp'&&Number.isFinite(report.packetsLost)&&Number.isFinite(report.packetsReceived)){
       const total=report.packetsLost+report.packetsReceived;
       if(total>20){worstLoss=Math.max(worstLoss,report.packetsLost/total);measured=true;}
      }
     }
    }catch(_){}
   }
   quality=!measured?'unknown':worstRtt>.6||worstLoss>.08?'poor':worstRtt>.25||worstLoss>.03?'fair':'good';
   emit();
  }
  function micToggle(){
   if(!local)return false;muted=!muted;
   for(const tr of local.getAudioTracks())tr.enabled=!muted;emit();return !muted;
  }
  async function cameraToggle(){
   if(!call||!local||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_UNSUPPORTED');
   if(call.kind!=='video')throw fail('VIDEO_CALL_REQUIRED');
   const track=local.getVideoTracks()[0];
   if(track&&track.readyState!=='ended'&&track.enabled){
    track.enabled=false;emit();return false;
   }
   if(track&&track.readyState!=='ended'){track.enabled=true;emit();return true;}
   const token=mediaToken;
   const stream=await root.navigator.mediaDevices.getUserMedia({video:videoLimits,audio:false});
   if(!alive||!call||token!==mediaToken){stream.getTracks().forEach(t=>t.stop());throw fail('CALL_CANCELLED');}
   const next=stream.getVideoTracks()[0];local.addTrack(next);
   for(const p of peers.values()){
    const sender=p.pc.getSenders().find(s=>s.track?.kind==='video');
    if(sender)await sender.replaceTrack(next);
    else p.pc.addTrack(next,local);
   }
   emit();return true;
  }
  async function switchCamera(){
   if(cameraChanging||!call||!local||!root.navigator?.mediaDevices?.getUserMedia)throw fail('CALLS_UNSUPPORTED');
   if(call.kind!=='video')throw fail('VIDEO_CALL_REQUIRED');
   const previous=local.getVideoTracks().find(tr=>tr.readyState==='live'&&tr.enabled);
   if(!previous)return false;
   cameraChanging=true;const token=mediaToken,callId=call.id;
   const target=facingMode==='user'?'environment':'user';
   let stream=null;
   try{
    stream=await root.navigator.mediaDevices.getUserMedia({audio:false,
     video:{...videoLimits,facingMode:{ideal:target}}});
    const next=stream.getVideoTracks()[0];
    if(!next||!alive||token!==mediaToken||call?.id!==callId||!local?.getVideoTracks().includes(previous))
     throw fail('CALL_CANCELLED');
    const senders=[...peers.values()].flatMap(p=>p.pc.getSenders().filter(s=>s.track===previous));
    const changed=[];
    try{for(const sender of senders){await sender.replaceTrack(next);changed.push(sender);}}
    catch(error){await Promise.allSettled(changed.map(sender=>sender.replaceTrack(previous)));throw error;}
    local.addTrack(next);local.removeTrack(previous);previous.stop();facingMode=target;
    emit();return true;
   }finally{
    if(stream)for(const track of stream.getTracks())if(!local?.getTracks().includes(track))track.stop();
    cameraChanging=false;
   }
  }
  async function switchMode(kind){
   if(!['audio','video'].includes(kind)||!call)return;
   if(kind==='video'&&!local?.getVideoTracks().some(t=>t.readyState==='live'&&t.enabled))await cameraToggle();
   if(kind==='audio'&&local?.getVideoTracks().some(t=>t.enabled))await cameraToggle();
  }
  function stop(){
   alive=false;root.removeEventListener?.('online',resume);root.removeEventListener?.('offline',offline);networkConnection?.removeEventListener?.('change',networkChanged);channel?.stop();channel=null;
   const prev=call;cleanup();
   if(prev&&(prev.callerId===me||accepted(prev).some(p=>p.id===me)))request(prev.callerId===me?'end':'leave',{callId:prev.id}).catch(()=>{});
  }
  function resume(forceNewRoute=false){
   if(!alive||root.navigator?.onLine===false)return;
   const newNetwork=networkOffline||forceNewRoute===true;networkOffline=false;
   if(newNetwork)lastNetworkType=networkType()||lastNetworkType;
   if(!call)return;
   for(const [uid,peer] of peers)if(newNetwork||peer.recoveryPending||failed(peer.pc)){
    if(newNetwork){
     peer.retry=0;peer.recoveryRound++;peer.failureReported=false;
     if(peer.restartTimer!==null){root.clearTimeout(peer.restartTimer);peer.restartTimer=null;}
    }
    recoverPeer(uid,peer);
   }
   poll().catch(message);
  }
  function offline(){if(alive&&root.navigator?.onLine===false)networkOffline=true;}
  function networkChanged(){
   const nextType=networkType();
   // Throughput and round-trip updates can also emit change on the same route.
   if(nextType&&nextType!==lastNetworkType)resume(true);
  }
  networkConnection?.addEventListener?.('change',networkChanged);
  root.addEventListener?.('online',resume);
  root.addEventListener?.('offline',offline);
  emit();
  return Object.freeze({selectRoom:joinRoom,start,accept,decline,finish,poll,notifyInvitation,micToggle,cameraToggle,switchCamera,switchMode,stop,
   getState:()=>({call,muted,localStream:local,peers:[...peers.keys()],connected:connected(),relayReady,quality,busy})});
 }
 root.WFCallManager=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports={create};
})(globalThis);
