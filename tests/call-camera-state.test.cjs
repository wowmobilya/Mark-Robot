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
      navigator:{onLine:true,mediaDevices:{getUserMedia:async options=>{
        captures.push(options);return new Stream(['audio','video'].filter(kind=>options[kind]).map(kind=>new Track(kind)));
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
    return {id,api,manager,pcs,captures,states,streams,get state(){return manager.getState();},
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
