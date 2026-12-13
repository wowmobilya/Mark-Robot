const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),{readFileSync}=require('node:fs'),{randomUUID}=require('node:crypto');
const source=readFileSync(require.resolve('../modules/chat/call-manager.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return {promise,resolve,reject};}
class Track extends EventTarget{
  constructor(kind){super();this.kind=kind;this.enabled=true;this.muted=false;this.readyState='live';}
  mute(muted){this.muted=muted;this.dispatchEvent(new Event(muted?'mute':'unmute'));}
  stop(){this.readyState='ended';}
  loseDevice(){this.stop();this.dispatchEvent(new Event('ended'));}
}
class Stream{
  constructor(tracks){this.tracks=tracks;}
  getTracks(){return this.tracks.slice();}
  getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio');}
  getVideoTracks(){return this.tracks.filter(t=>t.kind==='video');}
  addTrack(t){this.tracks.push(t);}
  removeTrack(t){this.tracks=this.tracks.filter(track=>track!==t);}
}
async function fixture({delayAcceptance=false}={}){
  const caller=randomUUID(),callee=randomUUID(),roomId=randomUUID(),callId=randomUUID(),channels=[],frames=[],errors=[];
  let entered,rejectJoin;
  const joining=new Promise(resolve=>{entered=resolve;});
  const call={id:callId,roomId,kind:'video',status:'ringing',callerId:caller,
    participants:[{id:caller,status:'joined'},{id:callee,status:'invited'}]};
  function endpoint(id){
    const pcs=[],captures=[],states=[],streams=new Map();
    class PC{
      constructor(){this.senders=[];this.connectionState='new';this.signalingState='stable';pcs.push(this);}
      addTrack(track){const sender={track,async replaceTrack(next){this.track=next;}};this.senders.push(sender);return sender;}
      getSenders(){return this.senders;}
      close(){this.connectionState='closed';}
    }
    const api={getSession:()=>({userId:id,authenticated:true}),realtimeCredentials:async()=>({}),
      request:async(action)=>{
        if(action==='chat.call.ice')return {iceServers:[]};
        if(action==='chat.call.history')return {history:[]};
        if(action==='chat.call.accept'){call.status='active';call.participants[1].status='joined';}
        return structuredClone(call);
      }};
    const context={RTCPeerConnection:PC,MediaStream:Stream,isSecureContext:true,setTimeout,clearTimeout,
      navigator:{onLine:true,audioSession:{type:'auto'},mediaDevices:{getUserMedia:async options=>{
        captures.push(options);const facing=options.video?.facingMode?.exact||'user';
        return new Stream(['audio','video'].filter(kind=>options[kind]).map(kind=>kind==='video'?cameraTrack(facing,facing):new Track(kind)));
      }}},WFCallRealtime:{create(options){
        const channel={id,options,connected:false,isConnected(){return this.connected;},
          presence(){return channels.filter(c=>c.connected&&c.options.topic===options.topic).map(c=>({key:c.id}));},
          async connect(){
            if(delayAcceptance&&id===callee&&options.topic==='wow-call:'+callId){
              entered();await new Promise((_,reject)=>{rejectJoin=reject;});
            }
            this.connected=true;options.onStatus('connected');
            for(const c of channels.filter(c=>c.connected&&c.options.topic===options.topic))c.options.onPresence(c.presence());},
          async broadcast(frame){frames.push(structuredClone(frame));
            for(const c of channels.filter(c=>c!==this&&c.connected&&c.options.topic===options.topic))c.options.onBroadcast(structuredClone(frame));},
          stop(){this.connected=false;}};
        channels.push(channel);return channel;
      }}};
    vm.runInNewContext(source,context);
    const manager=context.WFCallManager.create({api,onRemote:(uid,stream)=>streams.set(uid,stream),onState:s=>states.push(s),onError:code=>errors.push(code)});
    return {id,api,manager,pcs,captures,states,streams,navigator:context.navigator,mediaDevices:context.navigator.mediaDevices,audioSession:context.navigator.audioSession,get state(){return manager.getState();},
      get channel(){return channels.find(c=>c.id===id&&c.options.topic==='wow-call:'+callId);}};
  }
  const a=endpoint(caller),b=endpoint(callee);
  await a.manager.start({id:roomId},'video');await b.manager.notifyInvitation({roomId,callId});
  const accepting=b.manager.accept();
  if(delayAcceptance){
    await joining;return {a,b,call,roomId,channels,accepting,rejectJoin};
  }
  await accepting;await a.manager.poll();await flush();
  assert.equal(a.pcs.length,1);assert.equal(b.pcs.length,1);
  for(const end of [a,b]){
    const stream=new Stream([new Track('audio'),new Track('video')]);
    for(const track of stream.getTracks())end.pcs[0].ontrack({track,streams:[stream]});
  }
  return {a,b,frames,errors,callId,channels,call,roomId};
}

test('camera off crosses the private signal independently of RTP track muting, including reconnect and out-of-order state',async()=>{
  const {a,b,frames,errors,callId}=await fixture();
  const local=a.state.localStream,video=local.getVideoTracks()[0],remote=b.streams.get(a.id),receiver=remote.getVideoTracks()[0];
  assert.equal(a.state.localCamera,'on');assert.equal(b.state.remoteCameras[a.id],'on');
  const early=frames.find(f=>f.from===a.id&&f.camera?.state==='on');assert(early);
  await a.manager.cameraToggle();await flush();
  assert.equal(a.state.localCamera,'off');assert.equal(b.state.remoteCameras[a.id],'off');
  assert.equal(receiver.enabled,true);assert.equal(receiver.muted,false);assert.equal(remote,b.streams.get(a.id));
  assert.equal(local.getAudioTracks()[0].enabled,true);assert.equal(video.readyState,'live');
  await b.channel.options.onBroadcast(early);
  await b.channel.options.onBroadcast({...early,callId:randomUUID(),camera:{state:'on',revision:999}});
  await b.channel.options.onBroadcast({...early,from:randomUUID(),camera:{state:'on',revision:999}});
  await flush();assert.equal(b.state.remoteCameras[a.id],'off');
  a.channel.connected=false;await a.manager.cameraToggle();assert.equal(a.state.localCamera,'on');assert.equal(b.state.remoteCameras[a.id],'off');
  await a.channel.connect();await flush();assert.equal(b.state.remoteCameras[a.id],'on');
  receiver.mute(true);assert.equal(b.state.remoteCameras[a.id],'unavailable');receiver.mute(false);assert.equal(b.state.remoteCameras[a.id],'on');
  await a.manager.cameraToggle();await flush();receiver.mute(true);assert.equal(b.state.remoteCameras[a.id],'off');
  assert.equal(a.captures.length,1);assert.equal(b.captures.length,1);assert.deepEqual(errors,[]);
  const before=b.states.length;b.manager.stop();receiver.mute(false);assert.equal(b.states.length,before);assert.equal(b.state.call,null);
  assert.equal(Object.keys(b.state.remoteCameras).length,0);assert.equal(callId,early.callId);a.manager.stop();
});

test('encrypted-media indicator requires every joined peer and every live RTP transport',async()=>{
  const {a,b,call}=await fixture();
  try{
    const pc=a.pcs[0],receiver={track:new Track('audio'),transport:{state:'connecting'}};
    pc.connectionState='connected';pc.getReceivers=()=>[receiver];
    assert.equal(a.state.mediaEncrypted,false);
    for(const sender of pc.getSenders())sender.transport={state:'connected'};
    assert.equal(a.state.mediaEncrypted,false,'DTLS must be connected in both directions');
    receiver.transport.state='connected';assert.equal(a.state.mediaEncrypted,true);
    await a.manager.cameraToggle();assert.equal(a.state.mediaEncrypted,true);
    pc.connectionState='disconnected';assert.equal(a.state.mediaEncrypted,false);
    pc.connectionState='connected';
    call.participants.push({id:randomUUID(),status:'joined'});await a.manager.poll();
    assert.equal(a.state.mediaEncrypted,false,'a newly joined group member has no peer transport yet');
    call.participants.at(-1).status='left';await a.manager.poll();
    assert.equal(a.state.mediaEncrypted,true);
    await a.manager.finish();assert.equal(a.state.mediaEncrypted,false);
  }finally{a.manager.stop();b.manager.stop();}
});

test('capture failure, replacement and remote track ending keep audio live and stop tracking retired cameras',async()=>{
  const {a,b,errors}=await fixture();
  const local=a.state.localStream,old=local.getVideoTracks()[0],microphone=local.getAudioTracks()[0];
  old.mute(true);await flush();assert.equal(a.state.localCamera,'unavailable');assert.equal(b.state.remoteCameras[a.id],'unavailable');
  old.mute(false);await flush();assert.equal(b.state.remoteCameras[a.id],'on');
  old.loseDevice();await flush();assert.equal(b.state.remoteCameras[a.id],'unavailable');
  await a.manager.cameraToggle();await flush();
  assert.equal(a.state.localStream,local);assert.equal(local.getVideoTracks().length,1);assert.notEqual(local.getVideoTracks()[0],old);
  assert.equal(a.captures[1].audio,false);assert.equal(a.state.localCamera,'on');assert.equal(b.state.remoteCameras[a.id],'on');
  const stateCount=a.states.length;old.mute(true);assert.equal(a.states.length,stateCount);
  await a.manager.switchCamera();await flush();assert.equal(a.captures[2].audio,false);assert.equal(local.getAudioTracks()[0],microphone);
  assert.equal(microphone.readyState,'live');assert.equal(microphone.enabled,true);
  b.streams.get(a.id).getVideoTracks()[0].loseDevice();assert.equal(b.state.remoteCameras[a.id],'unavailable');
  assert.deepEqual(errors,[]);b.manager.stop();a.manager.stop();
});

test('leaving chat or opening another room retains the active call, its streams and camera revision',async()=>{
  const {a,b,callId,frames,channels}=await fixture();
  const local=a.state.localStream,remote=a.streams.get(b.id),pc=a.pcs[0],callChannel=a.channel;
  await a.manager.selectRoom({id:a.state.call.roomId});await a.manager.cameraToggle();await flush();
  const before=frames.filter(f=>f.from===a.id&&f.camera).at(-1).camera.revision;
  const retiredRoom=channels.find(c=>c.id===a.id&&c.options.topic==='wow-call-room:'+a.state.call.roomId);
  await a.manager.selectRoom(null);const nextRoom=randomUUID();await a.manager.selectRoom({id:nextRoom});
  retiredRoom.options.onStatus('denied');channels.find(c=>c.id===a.id&&c.options.topic==='wow-call-room:'+nextRoom).options.onStatus('denied');
  await a.manager.poll();await flush();
  assert.equal(a.state.call.id,callId);assert.equal(a.state.localCamera,'off');
  assert.equal(a.state.localStream,local);assert.equal(a.streams.get(b.id),remote);
  assert.equal(a.pcs.length,1);assert.equal(a.pcs[0],pc);assert.equal(a.channel,callChannel);assert(callChannel.isConnected());
  assert.equal(local.getAudioTracks()[0].readyState,'live');assert.equal(b.state.remoteCameras[a.id],'off');
  await a.manager.cameraToggle();await flush();assert.equal(b.state.remoteCameras[a.id],'on');
  assert(frames.filter(f=>f.from===a.id&&f.camera).at(-1).camera.revision>before);
  callChannel.options.onStatus('denied');await flush();assert.equal(a.state.call,null);assert.equal(local.getAudioTracks()[0].readyState,'ended');
  b.manager.stop();a.manager.stop();
});

test('a previous call channel finishing its join late cannot disconnect a newly started call',async()=>{
  const {a,b,call,roomId,channels,accepting,rejectJoin}=await fixture({delayAcceptance:true});
  const oldId=call.id,old=channels.find(c=>c.id===b.id&&c.options.topic==='wow-call:'+oldId);
  await b.manager.finish(false);call.id=randomUUID();call.callerId=b.id;
  await b.manager.selectRoom({id:roomId});await b.manager.start({id:roomId},'video');await b.manager.poll();
  const current=channels.find(c=>c.id===b.id&&c.options.topic==='wow-call:'+call.id);
  assert(current?.isConnected());const audio=b.state.localStream.getAudioTracks()[0];
  old.options.onStatus('denied');rejectJoin(new Error('retired join'));await accepting;await flush();
  assert.equal(b.state.call.id,call.id);assert.equal(current.isConnected(),true);assert.equal(audio.readyState,'live');
  b.manager.stop();a.manager.stop();
});

test('a delayed status denial belongs to the old call while an actual current-call denial still closes capture',async()=>{
  const {a,b,call,roomId,errors}=await fixture();await a.manager.selectRoom({id:roomId});
  const entered=deferred(),reply=deferred(),initialRequest=a.api.request;
  a.api.request=async(action,...args)=>{
    if(action==='chat.call.status'||action==='chat.call.heartbeat'){entered.resolve();return reply.promise;}
    return initialRequest(action,...args);
  };
  const check=a.manager.poll();await entered.promise;await a.manager.finish();call.id=randomUUID();
  await a.manager.start({id:roomId},'video');const microphone=a.state.localStream.getAudioTracks()[0];
  const denial=Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});
  reply.reject(denial);await check;
  assert.equal(a.state.call.id,call.id);assert.equal(microphone.readyState,'live');assert.deepEqual(errors,[]);
  await a.manager.poll();assert.equal(a.state.call,null);assert.equal(microphone.readyState,'ended');assert.deepEqual(errors,['ACCESS_DENIED']);
  b.manager.stop();a.manager.stop();
});

test('statistics from a retired connection cannot mark a new call as poor or emit a new-call snapshot',async()=>{
  const {a,b,call,roomId}=await fixture();await a.manager.selectRoom({id:roomId});
  const entered=deferred(),stats=deferred(),pc=a.pcs[0];pc.connectionState='connected';
  pc.getStats=async()=>{entered.resolve();return stats.promise;};
  const sampling=a.manager.poll();await entered.promise;await a.manager.finish();call.id=randomUUID();
  await a.manager.start({id:roomId},'video');const count=a.states.length;
  stats.resolve(new Map([['pair',{type:'candidate-pair',state:'succeeded',nominated:true,currentRoundTripTime:.9}]]));
  await sampling;assert.equal(a.state.call.id,call.id);assert.equal(a.state.quality,'unknown');assert.equal(a.states.length,count);
  b.manager.stop();a.manager.stop();
});

for(const action of ['end','leave','decline']){
  test('a delayed '+action+' failure is reported only while the just-ended call still has no successor',async()=>{
    for(const successor of [false,true]){
      const {a,b,call,roomId,errors}=await fixture();
      const actor=action==='end'?a:b;
      if(action==='decline'){
        await b.manager.finish();call.id=randomUUID();call.status='ringing';call.participants[1].status='invited';
        await b.manager.notifyInvitation({roomId,callId:call.id});assert.equal(b.state.call.id,call.id);
      }
      const failure=deferred(),request=actor.api.request;
      actor.api.request=(name,...args)=>name==='chat.call.'+action?failure.promise:request(name,...args);
      const ending=action==='decline'?actor.manager.decline():actor.manager.finish();
      assert.equal(actor.state.call,null);
      if(successor){
        call.id=randomUUID();call.status='ringing';
        if(action==='end')await actor.manager.start({id:roomId},'video');
        else{call.participants[1].status='invited';await actor.manager.notifyInvitation({roomId,callId:call.id});}
        assert.equal(actor.state.call.id,call.id);
      }
      failure.reject(Object.assign(Error('NETWORK'),{code:'NETWORK'}));await ending;
      assert.deepEqual(errors,successor?[]:['NETWORK']);
      if(successor)assert.equal(actor.state.call.id,call.id);
      a.manager.stop();b.manager.stop();
    }
  });
}

test('a delayed local SDP offer belongs to its original call and never uses the successor channel',async()=>{
  const {a,b,call,roomId,frames}=await fixture(),old=a.pcs[0],entered=deferred(),release=deferred();
  old.remoteDescription={type:'answer'};old.setLocalDescription=async()=>{entered.resolve();await release.promise;old.localDescription={type:'offer',sdp:'fixture-retired-offer'};};
  const negotiation=old.onnegotiationneeded();await entered.promise;
  await a.manager.finish(false);call.id=randomUUID();call.callerId=a.id;
  await a.manager.start({id:roomId},'video');await a.manager.poll();
  release.resolve();await negotiation;await flush();
  assert.equal(a.state.call.id,call.id);assert.equal(frames.some(frame=>frame.description?.sdp==='fixture-retired-offer'),false);
  b.manager.stop();a.manager.stop();
});

test('ended microphone is reported immediately; explicit audio-only recovery preserves mute and video',async t=>{
  const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
  const local=a.state.localStream,old=local.getAudioTracks()[0],camera=local.getVideoTracks()[0];
  const pc=a.pcs[0],sender=pc.getSenders().find(r=>r.track===old);pc.connectionState='connected';
  a.manager.micToggle();
  const count=a.states.length;old.loseDevice();
  assert.equal(a.states.length,count+1);assert.equal(a.state.localMicrophone,'unavailable');assert.equal(a.state.connected,true);
  assert.equal(a.captures.length,1,'loss alone cannot request capture');
  const held=deferred(),replace=sender.replaceTrack.bind(sender),entered=deferred();
  sender.replaceTrack=async next=>{assert.equal(next.enabled,false);entered.resolve();await held.promise;await replace(next);};
  const retry=a.manager.retryMicrophone();await entered.promise;
  const duplicate=a.manager.retryMicrophone();
  assert.equal(a.state.retryingMicrophone,true);assert.equal(a.captures.length,2);
  assert.equal(a.captures[1].video,false);assert(a.captures[1].audio);
  assert.equal(a.state.localMicrophone,'unavailable');
  held.resolve();await Promise.all([retry,duplicate]);const next=local.getAudioTracks()[0];
  assert.notEqual(next,old);assert.equal(local.getAudioTracks().length,1);assert.equal(next, sender.track);
  assert.equal(next.enabled,false);assert.equal(a.state.muted,true);assert.equal(a.state.retryingMicrophone,false);
  assert.equal(a.state.localMicrophone,'ready');assert.equal(local.getVideoTracks()[0],camera);assert.equal(camera.readyState,'live');
  const updated=a.states.length;old.dispatchEvent(new Event('ended'));assert.equal(a.states.length,updated);
});

test('capture cancelled by hangup or account change releases the late microphone and leaves senders untouched',async()=>{
  for(const cancel of ['hangup','successor','account']){
    const {a,b,call,roomId}=await fixture();
    try{
      const old=a.state.localStream.getAudioTracks()[0];old.loseDevice();
      const stream=new Stream([new Track('audio')]),held=deferred(),media=a.mediaDevices;
      const getUserMedia=media.getUserMedia;media.getUserMedia=()=>held.promise;
      const retry=a.manager.retryMicrophone();
      if(cancel==='account')a.api.getSession=()=>({authenticated:true,userId:randomUUID()});
      else await a.manager.finish();
      if(cancel==='successor'){call.id=randomUUID();media.getUserMedia=getUserMedia;await a.manager.start({id:roomId},'video');}
      held.resolve(stream);await assert.rejects(retry,{code:'CALL_CANCELLED'});
      assert.equal(stream.getAudioTracks()[0].readyState,'ended');
      assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='audio').track,old);
      if(cancel==='successor'){assert.equal(a.state.localMicrophone,'ready');assert.equal(a.state.call.id,call.id);}
    }finally{a.manager.stop();b.manager.stop();}
  }
});

test('a failed microphone replacement retains an interrupted state and allows another explicit retry',async t=>{
  const {a,b,call}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
  const third=randomUUID();call.participants.push({id:third,status:'joined'});await a.manager.poll();
  a.channel.options.onBroadcast({type:'signal',callId:call.id,from:third,to:a.id,camera:{state:'on',revision:1}});await flush();
  const local=a.state.localStream,old=local.getAudioTracks()[0],candidate=new Track('audio');
  old.mute(true);const capture=a.mediaDevices.getUserMedia;a.mediaDevices.getUserMedia=async()=>new Stream([candidate]);
  const senders=a.pcs.map(pc=>pc.getSenders().find(s=>s.track===old));assert.equal(senders.length,2);
  const replace=senders[1].replaceTrack;senders[1].replaceTrack=async()=>{throw Error('fixture sender refused');};
  await assert.rejects(a.manager.retryMicrophone(),/fixture sender refused/);
  assert(senders.every(s=>s.track===old));assert.equal(candidate.readyState,'ended');assert.equal(a.state.localMicrophone,'unavailable');
  // If one peer also refuses rollback, a later hardware unmute cannot claim every peer has input.
  const partial=new Track('audio'),firstReplace=senders[0].replaceTrack;
  a.mediaDevices.getUserMedia=async()=>new Stream([partial]);
  senders[0].replaceTrack=async function(next){if(next===old)throw Error('fixture rollback failed');await firstReplace.call(this,next);};
  await assert.rejects(a.manager.retryMicrophone(),/fixture sender refused/);old.mute(false);
  assert.equal(partial.readyState,'ended');assert.equal(senders[0].track,partial);assert.equal(a.state.localMicrophone,'unavailable');
  a.mediaDevices.getUserMedia=capture;senders[0].replaceTrack=firstReplace;senders[1].replaceTrack=replace;await a.manager.retryMicrophone();
  assert(senders.every(s=>s.track===local.getAudioTracks()[0]));assert.equal(a.state.localMicrophone,'ready');
});

test('a pending decline suppresses its own inbox and push invitations while another call remains discoverable',async t=>{
  const {a,b,call,roomId}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
  await b.manager.finish();call.id=randomUUID();call.status='ringing';call.participants[1].status='invited';
  const id=call.id;await b.manager.notifyInvitation({roomId,callId:id});assert.equal(b.state.call.id,id);
  const pending=deferred(),other={...structuredClone(call),id:randomUUID()},request=b.api.request;
  let inbox=[{...call,participantStatus:'invited'}],statusIds=[];
  b.api.request=async(action,body)=>{
    if(action==='chat.call.decline')return pending.promise;
    if(action==='chat.call.inbox')return {calls:inbox};
    if(action==='chat.call.status'){statusIds.push(body.callId);return body.callId===id?structuredClone(call):other;}
    return request(action,body);
  };
  const declining=b.manager.decline();await b.manager.poll();assert.equal(b.state.call,null);
  await b.manager.notifyInvitation({roomId,callId:id});assert.equal(b.state.call,null);
  inbox.push({...other,participantStatus:'invited'});await b.manager.poll();assert.equal(b.state.call.id,other.id);
  pending.resolve({});await declining;assert.equal(b.state.call.id,other.id);assert.deepEqual(statusIds,[other.id]);
});

test('a status read that began before decline cannot revive the invitation or consume a newer push',async t=>{
 const {a,b,call,roomId}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 await b.manager.finish();call.id=randomUUID();call.status='ringing';call.participants[1].status='invited';
 const old=structuredClone(call),next={...old,id:randomUUID()};
 await b.manager.notifyInvitation({roomId,callId:old.id});
 const stale=deferred(),pendingDecline=deferred(),request=b.api.request;
 b.api.request=(action,body)=>action==='chat.call.status'?(body.callId===old.id?stale.promise:Promise.resolve(next)):
   action==='chat.call.decline'?pendingDecline.promise:request(action,body);
 const checking=b.manager.poll(),declining=b.manager.decline(),after=b.states.length;
 await b.manager.notifyInvitation({roomId,callId:next.id});stale.resolve(old);await checking;await flush();
 assert.equal(b.state.call.id,next.id);assert.equal(b.states.slice(after).some(s=>s.call?.id===old.id),false);
 pendingDecline.resolve({});await declining;
});

test('mute changes during sender replacement apply at commit and hangup immediately stops any staged microphone',async()=>{
 for(const hangup of [false,true]){
  const {a,b}=await fixture();try{
   const old=a.state.localStream.getAudioTracks()[0],next=new Track('audio'),entered=deferred(),release=deferred();
   old.loseDevice();a.mediaDevices.getUserMedia=async()=>new Stream([next]);
   const sender=a.pcs[0].getSenders().find(s=>s.track===old);
   sender.replaceTrack=async tr=>{entered.resolve();await release.promise;sender.track=tr;};
   const retry=a.manager.retryMicrophone();await entered.promise;assert.equal(next.enabled,false);
   if(hangup){await a.manager.finish();assert.equal(next.readyState,'ended');}
   else{a.manager.micToggle();assert.equal(a.state.muted,true);}
   release.resolve();
   if(hangup){await assert.rejects(retry,{code:'CALL_CANCELLED'});assert.equal(a.state.call,null);}
   else{await retry;assert.equal(next.enabled,false);assert.equal(sender.track,next);}
  }finally{a.manager.stop();b.manager.stop();}
 }
});

function cameraTrack(deviceId,facingMode){
 const track=new Track('video');track.getSettings=()=>({deviceId,facingMode});return track;
}

test('flipping a rear-first camera requests the actual opposite side and rejects a repeated device',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const local=a.state.localStream,old=local.getVideoTracks()[0],mic=local.getAudioTracks()[0];
 old.getSettings=()=>({facingMode:'environment',deviceId:'rear'});
 const first=cameraTrack('front','user'),same=cameraTrack('front','user'),choices=[first,same],constraints=[];
 a.mediaDevices.getUserMedia=async({video,audio})=>{assert.equal(audio,false);constraints.push(video);return new Stream([choices.shift()]);};
 await a.manager.switchCamera();
 assert.equal(constraints[0].facingMode.exact,'user');assert.equal(old.readyState,'ended');
 await assert.rejects(a.manager.switchCamera(),{code:'CAMERA_SWITCH_UNAVAILABLE'});
 assert.equal(same.readyState,'ended');assert.equal(local.getVideoTracks()[0],first);assert.equal(first.readyState,'live');
 assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='video').track,first);assert.equal(mic.readyState,'live');
});

test('an interrupted live camera can be reconnected with a video-only capture',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const local=a.state.localStream,old=local.getVideoTracks()[0],microphone=local.getAudioTracks()[0];
 old.mute(true);const enabled=await a.manager.cameraToggle();
 assert.equal(enabled,true);assert.equal(a.captures.length,2);assert.equal(a.captures[1].audio,false);
 assert.equal(a.state.localCamera,'on');assert.equal(old.readyState,'ended');
 assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='video').track,local.getVideoTracks()[0]);
 assert.equal(local.getAudioTracks()[0],microphone);
});

test('an exclusive interrupted camera retries once after releasing only its original video capture',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const local=a.state.localStream,old=local.getVideoTracks()[0],mic=local.getAudioTracks()[0],capture=a.mediaDevices.getUserMedia;
 const requests=[];a.mediaDevices.getUserMedia=opts=>{
  requests.push(opts);assert.equal(opts.audio,false);
  if(old.readyState==='live')throw Object.assign(Error('exclusive capture'),{name:'NotReadableError'});
  return capture(opts);
 };
 old.mute(true);assert.equal(await a.manager.cameraToggle(),true);
 assert.equal(requests.length,2);assert.equal(old.readyState,'ended');assert.equal(a.state.localCamera,'on');
 assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='video').track,local.getVideoTracks()[0]);
 assert.equal(local.getAudioTracks()[0],mic);assert.equal(mic.readyState,'live');
});

for(const change of ['off','resumed','account','busy again']){
 test('exclusive camera retry rechecks '+change+' before releasing or reopening capture',async t=>{
  const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
  const local=a.state.localStream,original=local.getVideoTracks()[0],mic=local.getAudioTracks()[0];
  const held=deferred(),busy=Object.assign(Error('busy'),{name:'NotReadableError'});let attempts=0;
  a.mediaDevices.getUserMedia=async({audio})=>{assert.equal(audio,false);if(++attempts===1)return held.promise;throw busy;};
  original.mute(true);const retry=a.manager.cameraToggle();
  if(change==='off')await a.manager.switchMode('audio');
  if(change==='resumed')original.mute(false);
  if(change==='account')a.api.getSession=()=>({userId:b.id,authenticated:true});
  held.reject(busy);
  if(change==='account')await assert.rejects(retry,{code:'CALL_CANCELLED'});
  else if(change==='busy again')await assert.rejects(retry,{code:'CAMERA_UNAVAILABLE'});
  else assert.equal(await retry,change==='resumed');
  assert.equal(attempts,change==='busy again'?2:1);
  if(change==='account')assert.equal(a.state.call,null);
  else{
   assert.equal(local.getAudioTracks()[0],mic);assert.equal(mic.readyState,'live');
   assert.equal(original.readyState,change==='busy again'?'ended':'live');
   assert.equal(a.state.localCamera,{'off':'off','resumed':'on','busy again':'unavailable'}[change]);
  }
 });
}

test('a delayed camera switch after an account change stops capture and never installs its track',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const old=a.state.localStream.getVideoTracks()[0],late=cameraTrack('rear','environment'),held=deferred();
 old.getSettings=()=>({facingMode:'user',deviceId:'front'});a.mediaDevices.getUserMedia=()=>held.promise;
 const switching=a.manager.switchCamera();a.api.getSession=()=>({userId:b.id,authenticated:true});held.resolve(new Stream([late]));
 await assert.rejects(switching,{code:'CALL_CANCELLED'});assert.equal(late.readyState,'ended');
 assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='video').track,old);assert.equal(a.state.call,null);
});

test('exclusive camera devices release only video for a verified alternate and restore the original if it fails',async()=>{
 for(const fails of [false,true]){
  const {a,b}=await fixture();
  try{
   const local=a.state.localStream,old=local.getVideoTracks()[0],microphone=local.getAudioTracks()[0];
   old.getSettings=()=>({facingMode:'user',deviceId:'front'});
   a.mediaDevices.enumerateDevices=async()=>['front','rear'].map(deviceId=>({kind:'videoinput',deviceId}));
   const requests=[];a.mediaDevices.getUserMedia=async({video,audio})=>{
    assert.equal(audio,false);const front=video.deviceId?.exact==='front'||video.facingMode?.exact==='user';
    requests.push(front?'front':'rear');
    if(old.readyState==='live'||fails&&!front)throw Object.assign(Error('busy'),{name:'NotReadableError'});
    return new Stream([front?cameraTrack('front','user'):cameraTrack('rear','environment')]);
   };
   if(fails)await assert.rejects(a.manager.switchCamera(),{code:'CAMERA_SWITCH_UNAVAILABLE'});
   else await a.manager.switchCamera();
   assert.deepEqual(requests,fails?['rear','rear','front']:['rear','rear']);
   const next=local.getVideoTracks()[0];assert.equal(next.getSettings().deviceId,fails?'front':'rear');
   assert.equal(a.pcs[0].getSenders().find(s=>s.track.kind==='video').track,next);assert.equal(next.readyState,'live');
   assert.equal(local.getAudioTracks()[0],microphone);assert.equal(microphone.readyState,'live');
  }finally{a.manager.stop();b.manager.stop();}
 }
});

test('explicit audio-only mode during camera loss or staged replacement immediately disables video and never acquires it',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const local=a.state.localStream,old=local.getVideoTracks()[0],sender=a.pcs[0].getSenders().find(s=>s.track===old);
 old.mute(true);await a.manager.switchMode('audio');assert.equal(a.captures.length,1);assert.equal(old.enabled,false);
 old.mute(false);await a.manager.switchMode('video');assert.equal(old.enabled,true);
 const entered=deferred(),release=deferred(),replace=sender.replaceTrack.bind(sender);
 sender.replaceTrack=async track=>{await replace(track);entered.resolve();await release.promise;};
 const flipping=a.manager.switchCamera();await entered.promise;
 assert.equal(sender.track.enabled,false,'a staged group sender must wait for commit');
 await a.manager.switchMode('audio');assert.equal(old.enabled,false);
 release.resolve();await flipping;assert.equal(local.getVideoTracks()[0].enabled,false);assert.equal(a.state.localCamera,'off');
});

test('fixed-resolution cameras can start video and permission denial leaves capture and the server call unopened',async t=>{
 const {a,b,roomId,call}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 await a.manager.finish();call.id=randomUUID();call.status='ringing';
 let starts=0;const request=a.api.request;a.api.request=(name,...args)=>{if(name==='chat.call.start')starts++;return request(name,...args);};
 const capture=a.mediaDevices.getUserMedia;a.mediaDevices.getUserMedia=async options=>{
  assert.equal(options.video.facingMode.ideal,'user');assert(options.audio);
  if(options.video.width.max<1280||options.video.height.max<720||options.video.frameRate.max<30)
   throw Object.assign(Error('fixed native mode'),{name:'OverconstrainedError'});
  return capture(options);
 };
 await a.manager.start({id:roomId},'video');assert.equal(a.state.localCamera,'on');assert.equal(starts,1);
 await a.manager.finish();call.id=randomUUID();
 a.mediaDevices.getUserMedia=async()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'});};
 await assert.rejects(a.manager.start({id:roomId},'video'),{code:'VIDEO_CAPTURE_FAILED'});
 assert.equal(a.state.localStream,null);assert.equal(a.state.call,null);assert.equal(starts,1);
});

test('a delayed video start or acceptance does not install capture or send a leave under a different session',async()=>{
 for(const action of ['start','accept']){
  const {a,b,roomId,call}=await fixture();const actor=action==='start'?a:b;
  try{
   await actor.manager.finish();call.id=randomUUID();call.status='ringing';call.participants[1].status='invited';
   if(action==='accept')await actor.manager.notifyInvitation({roomId,callId:call.id});
   const entered=deferred(),held=deferred(),request=actor.api.request,after=[];
   actor.api.request=(name,...args)=>{
    if(name==='chat.call.'+action){entered.resolve();return held.promise;}
    after.push(name);return request(name,...args);
   };
   const pending=action==='start'?actor.manager.start({id:roomId},'video'):actor.manager.accept();await entered.promise;
   const stream=actor.state.localStream;
   actor.api.getSession=()=>({authenticated:true,userId:randomUUID()});held.resolve(structuredClone(call));
   await assert.rejects(pending,{code:'CALL_CANCELLED'});assert.equal(actor.state.call,null);
   assert(stream.getTracks().every(track=>track.readyState==='ended'));assert.deepEqual(after,[]);
  }finally{a.manager.stop();b.manager.stop();}
 }
});

test('voice capture requests communications audio and restores the previous type',async()=>{
  const {a,b,roomId}=await fixture();
  assert.equal(a.audioSession.type,'auto');
  await a.manager.finish();
  const capture=a.mediaDevices.getUserMedia;
  a.mediaDevices.getUserMedia=async()=>{
    assert.equal(a.audioSession.type,'play-and-record');
    throw new Error('capture failed');
  };
  await assert.rejects(a.manager.start({id:roomId},'audio'),/capture failed/);
  assert.equal(a.audioSession.type,'auto');
  a.mediaDevices.getUserMedia=capture;
  await a.manager.start({id:roomId},'audio');
  assert.equal(a.audioSession.type,'play-and-record');
  await a.manager.finish();
  assert.equal(a.audioSession.type,'auto');
  a.manager.stop();
  b.manager.stop();
});
test('detached calls preserve audio and the same peer, release capture and restore only an enabled authorized camera',async()=>{
 const {a,b}=await fixture();
 try{
  const pc=a.pcs[0],audio=a.state.localStream.getAudioTracks()[0],first=a.state.localStream.getVideoTracks()[0];
  a.manager.parkCamera();a.manager.parkCamera();await flush();
  assert.equal(first.readyState,'ended');assert.equal(audio.readyState,'live');
  assert.equal(b.state.remoteCameras[a.id],'off');
  await a.manager.unparkCamera(true);await flush();
  assert.equal(a.state.localCamera,'on');assert.equal(a.pcs[0],pc);
  assert.equal(a.state.localStream.getAudioTracks()[0],audio);
  assert.notEqual(a.state.localStream.getVideoTracks()[0],first);
  a.manager.parkCamera();
  const captures=a.captures.length;
  await a.manager.unparkCamera(false);
  assert.equal(a.captures.length,captures);assert.equal(a.state.localCamera,'off');
  await a.manager.cameraToggle();await a.manager.cameraToggle();
  a.manager.parkCamera();const count=a.captures.length;
  await a.manager.unparkCamera(true);assert.equal(a.captures.length,count);
  assert.equal(a.state.localCamera,'off');
 }finally{a.manager.stop();b.manager.stop();}
});

test('audio-only selected while parked overrides native permission to restore the camera',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const mic=a.state.localStream.getAudioTracks()[0];
 a.manager.micToggle();a.manager.parkCamera();
 await a.manager.switchMode('audio');await a.manager.unparkCamera(true);
 assert.equal(a.captures.length,1);assert.equal(a.state.localCamera,'off');
 assert.equal(a.state.muted,true);assert.equal(mic.enabled,false);assert.equal(mic.readyState,'live');
 assert.equal(b.state.remoteCameras[a.id],'off');
});

test('rapid native reattach waits for an interrupted camera switch rollback and restores once',async()=>{
 for(const interrupt of ['none','repark','audio','denied','finish']){
  const {a,b}=await fixture();try{
   const sender=a.pcs[0].getSenders().find(s=>s.track.kind==='video'),old=sender.track;
   const staged=deferred(),release=deferred(),replace=sender.replaceTrack.bind(sender);
   sender.replaceTrack=async track=>{
    await replace(track);
    if(track.getSettings().facingMode==='environment'){staged.resolve(track);await release.promise;}
   };
   const switching=a.manager.switchCamera(),candidate=await staged.promise;
   a.manager.parkCamera();assert.equal(candidate.readyState,'ended');
   const restore=a.manager.unparkCamera(true),duplicate=a.manager.unparkCamera(true);
   if(interrupt==='repark')a.manager.parkCamera();
   if(interrupt==='audio')await a.manager.switchMode('audio');
   if(interrupt==='denied')await a.manager.unparkCamera(false);
   if(interrupt==='finish')await a.manager.finish();
   assert.equal(a.captures.length,2);
   release.resolve();await assert.rejects(switching,{code:'CALL_CANCELLED'});
   await Promise.all([restore,duplicate]);
   if(interrupt!=='none'){
    assert.equal(a.captures.length,2);assert.equal(a.state.localCamera,interrupt==='finish'?'unknown':'off');
    if(interrupt!=='repark')continue;
    await a.manager.unparkCamera(true);
   }
   assert.equal(a.captures.length,3);
   assert.equal(a.state.localCamera,'on');assert.notEqual(sender.track,old);
   assert.equal(sender.track,a.state.localStream.getVideoTracks()[0]);assert.equal(sender.track.readyState,'live');
  }finally{a.manager.stop();b.manager.stop();}
 }
});

test('detaching again while a restoration capture is pending retains the last authorized camera intent',async t=>{
 const {a,b}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const late=deferred(),stale=cameraTrack('first','user'),capture=a.mediaDevices.getUserMedia;
 a.manager.parkCamera();a.mediaDevices.getUserMedia=()=>late.promise;
 const first=a.manager.unparkCamera(true);a.manager.parkCamera();
 a.mediaDevices.getUserMedia=capture;
 const second=a.manager.unparkCamera(true);late.resolve(new Stream([stale]));
 await assert.rejects(first,{code:'CALL_CANCELLED'});await second;
 assert.equal(stale.readyState,'ended');assert.equal(a.state.localCamera,'on');
 assert.equal(a.captures.length,2);assert.equal(a.state.localStream.getAudioTracks()[0].readyState,'live');
});

test('missed camera mute and recovery events converge on a health poll without recapture or repeated signals',async t=>{
 const {a,b,frames}=await fixture();t.after(()=>{a.manager.stop();b.manager.stop();});
 const local=a.state.localStream.getVideoTracks()[0],count=()=>frames.filter(f=>f.from===a.id&&f.camera).length;
 local.muted=true;await a.manager.poll();await flush();
 assert.equal(b.state.remoteCameras[a.id],'unavailable');
 const sent=count();await a.manager.poll();await flush();assert.equal(count(),sent);
 local.muted=false;await a.manager.poll();await flush();
 assert.equal(b.state.remoteCameras[a.id],'on');assert.equal(count(),sent+1);
 await a.manager.switchMode('audio');local.muted=true;await a.manager.poll();
 local.muted=false;await a.manager.poll();await flush();
 assert.equal(a.state.localCamera,'off');assert.equal(b.state.remoteCameras[a.id],'off');
 assert.equal(a.captures.length,1);
});

test('iPhone video selects duplex audio, keeps mono optional and restores the session on hangup',async()=>{
 const {a,b,roomId}=await fixture();
 try{
  await a.manager.finish();a.navigator.userAgent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
  await a.manager.start({id:roomId},'video');
  assert.equal(a.audioSession.type,'play-and-record');assert.equal(a.captures.at(-1).audio.channelCount.ideal,1);
  await a.manager.finish();assert.equal(a.audioSession.type,'auto');
 }finally{a.manager.stop();b.manager.stop();}
});
