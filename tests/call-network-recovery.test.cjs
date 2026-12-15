const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

test('room call history loads during signaling setup and rejects delayed results and events from an earlier visit',async()=>{
 const me='11111111-1111-4111-8111-111111111111',a={id:'22222222-2222-4222-8222-222222222222'},b={id:'33333333-3333-4333-8333-333333333333'};
 const channels=[],queries=[],history=[];
 const context={RTCPeerConnection:class{},navigator:{onLine:true},WFCallRealtime:{create(options){
  let connect;channels.push({options,release:()=>connect()});return {connect:()=>new Promise(resolve=>{connect=resolve;}),stop(){}};
 }}};
 vm.runInNewContext(source,context);
 const manager=context.WFCallManager.create({api:{getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),
  request(action,params,mode){
   if(action!=='chat.call.history')return Promise.resolve({});
   return new Promise(resolve=>queries.push({id:params.roomId,fresh:mode?.refresh,release:label=>resolve({history:[label]})}));
  }},onHistory:rows=>history.push([...rows])});
 const visits=[manager.selectRoom(a),manager.selectRoom(b),manager.selectRoom({...a})];
 assert.deepEqual(queries.map(r=>r.id),[a.id,b.id,a.id]);
 channels[0].options.onBroadcast({type:'end',callId:me});assert.equal(queries.length,3);
 channels[2].options.onBroadcast({type:'end',callId:me});assert.equal(queries[3].fresh,true);
 for(const [i,label] of [[3,'finished'],[2,'earlier same visit'],[0,'retired visit'],[1,'other room']])queries[i].release(label);
 channels.forEach(r=>r.release());await Promise.all(visits);
 assert.deepEqual(history.filter(r=>r.length),[['finished']]);manager.stop();
});

const source=readFileSync(join(__dirname,'../modules/chat/call-manager.js'),'utf8');
const flush=async()=>{for(let n=0;n<16;n++)await Promise.resolve();};
async function fixture(iceMetadata=()=>({})){
 let now=1000000,sequence=0,iceRequests=0,iceRequestHook;
 const me='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 const roomId='33333333-3333-4333-8333-333333333333',callId='44444444-4444-4444-8444-444444444444';
 const tasks=new Map(),listeners=new Map(),channels=new Map(),connections=[],errors=[],states=[],requests=[];
 const track={kind:'audio',enabled:true,readyState:'live',stop(){this.readyState='ended';}};
 const tracks=[track];
 const stream={getTracks:()=>tracks.slice(),getAudioTracks:()=>tracks.slice(),getVideoTracks:()=>[],
  addTrack:t=>tracks.push(t),removeTrack:t=>tracks.splice(tracks.indexOf(t),1)};
 const call={id:callId,roomId,callerId:me,kind:'audio',status:'active',participants:[{id:me,status:'joined'},{id:other,status:'joined'}]};
 class PeerConnection{
  constructor(configuration){this.configuration=configuration;this.connectionState='new';this.iceConnectionState='new';
   this.signalingState='stable';this.remoteDescription=null;this.restarts=0;this.configurations=[];this.senders=[];connections.push(this);}
  addTrack(track){this.senders.push({track});queueMicrotask(()=>this.onnegotiationneeded?.());}
  async setLocalDescription(description){this.localDescription=description||{type:this.remoteDescription?.type==='offer'?'answer':'offer',sdp:'fixture SDP'};this.signalingState=this.localDescription.type==='offer'?'have-local-offer':'stable';}
  async setRemoteDescription(description){this.remoteDescription=description;this.signalingState='stable';}
  async addIceCandidate(){}
  getSenders(){return this.senders;}
  restartIce(){this.restarts++;this.onnegotiationneeded?.();}
  setConfiguration(configuration){assert.notEqual(this.connectionState,'closed');this.configuration=configuration;this.configurations.push(configuration);}
  close(){this.connectionState='closed';this.iceConnectionState='closed';}
  setState(state){this.connectionState=state;this.iceConnectionState=state;this.onconnectionstatechange?.();this.oniceconnectionstatechange?.();}
 }
 const context={URL,Map,Set,Promise,JSON,console,crypto:require('node:crypto').webcrypto,Date:class extends Date{static now(){return now;}},isSecureContext:true,RTCPeerConnection:PeerConnection,
  document:{hidden:false,
   addEventListener:(name,fn)=>listeners.set('document:'+name,fn),
   removeEventListener:(name,fn)=>{if(listeners.get('document:'+name)===fn)listeners.delete('document:'+name);}},
  navigator:{onLine:true,connection:{type:'wifi',
   addEventListener:(name,fn)=>listeners.set('connection:'+name,fn),
   removeEventListener:(name,fn)=>{if(listeners.get('connection:'+name)===fn)listeners.delete('connection:'+name);}},
   mediaDevices:{getUserMedia:async()=>stream}},
  setTimeout:(fn,delay)=>{const id=++sequence;tasks.set(id,{fn,at:now+delay});return id;},clearTimeout:id=>tasks.delete(id),
  addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);},
  WFCallRealtime:{create(options){
   const channel={connected:false,signals:[],receive:options.onBroadcast,connect:async()=>{channel.connected=true;options.onStatus?.('connected');options.onPresence?.(channel.presence());},
    isConnected:()=>channel.connected,presence:()=>channel.connected?[{key:me},{key:other}]:[],
    broadcast:async frame=>{if(!channel.connected)throw Object.assign(new Error('REALTIME_DISCONNECTED'),{code:'REALTIME_DISCONNECTED'});channel.signals.push(frame);},
    stop:()=>{channel.connected=false;},setConnected(value){channel.connected=value;options.onStatus?.(value?'connected':'disconnected');options.onPresence?.(channel.presence());}};
   channels.set(options.topic,channel);return channel;
  }}};
 vm.runInNewContext(source,context);
 const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async(action,body)=>{
  requests.push(action);
  if(action==='chat.call.ice'){iceRequests++;await iceRequestHook?.();return {iceServers:[{urls:'turns:fixture.invalid:443?transport=tcp',username:'fixture-'+iceRequests,credential:'ephemeral-fixture'}],relayReady:true,expiresIn:7200,...iceMetadata(iceRequests)};}
  if(action==='chat.call.history')return {history:[]};
  return call;
 }};
 const manager=context.WFCallManager.create({api,onError:code=>errors.push(code),onState:state=>states.push(state)});
 await manager.selectRoom({id:roomId});await manager.start({id:roomId});await manager.poll();await flush();
 assert.equal(connections.length,1);
 const pc=connections[0];pc.remoteDescription={type:'answer',sdp:'fixture answer'};pc.signalingState='stable';pc.setState('connected');await flush();
 async function tick(ms){
  const end=now+ms;
  for(let guard=0;guard<500;guard++){
   const next=[...tasks.entries()].filter(([,task])=>task.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next)break;const [id,task]=next;now=task.at;tasks.delete(id);task.fn();await flush();
  }
  now=end;await flush();
 }
 return {api,me,other,manager,pc,context,track,errors,states,requests,listeners,tick,flush,callChannel:channels.get('wow-call:'+callId),iceRequests:()=>iceRequests,onIceRequest:fn=>{iceRequestHook=fn;}};
}

test('a voice call cannot capture or attach a camera through any mode-switch entry point',async()=>{
 const f=await fixture();
 let captures=0;
 f.context.navigator.mediaDevices.getUserMedia=async()=>{captures++;throw Error('unexpected capture');};
 for(const change of [()=>f.manager.cameraToggle(),()=>f.manager.switchMode('video'),()=>f.manager.switchCamera()]){
  await assert.rejects(change(),{code:'VIDEO_CALL_REQUIRED'});
 }
 assert.equal(captures,0);
 assert.equal(f.pc.getSenders().some(sender=>sender.track.kind==='video'),false);
 assert.equal(f.manager.getState().connected,true);
 f.manager.stop();
});

test('video upgrade requires authoritative consent, ignores stale decisions and preserves the live audio sender',async()=>{
 const f=await fixture(),base=f.manager.getState().call,audio=f.pc.getSenders()[0];
 let row={...base,canUpgradeVideo:true,videoUpgrade:null},requests=0,captures=0;
 f.context.navigator.mediaDevices.getUserMedia=async()=>{captures++;throw Error('unexpected capture');};
 f.api.request=async(action,body)=>{
  if(action==='chat.call.upgradeRequest'){
   requests++;row={...row,videoUpgrade:{id:body.requestId,status:'pending',requestedBy:f.me,targetId:f.other,expiresAt:'2099-01-01T00:00:00Z'}};
  }
  return row;
 };
 await f.manager.poll();
 await Promise.all([f.manager.switchMode('video'),f.manager.switchMode('video')]);
 assert.equal(requests,1);
 const pending=row.videoUpgrade;
 await assert.rejects(f.manager.decideVideo(pending.id,true),{code:'VIDEO_UPGRADE_EXPIRED'});
 const oldDescription=f.pc.remoteDescription;
 await f.callChannel.receive({type:'signal',callId:row.id,from:f.other,to:f.me,description:{type:'offer',sdp:'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n'}});
 assert.equal(f.pc.remoteDescription,oldDescription);
 row={...row,videoUpgrade:{...pending,status:'declined'}};
 await f.manager.poll();
 assert.equal(f.manager.getState().call.kind,'audio');
 row={...row,videoUpgrade:{...pending,id:require('node:crypto').randomUUID(),status:'pending',targetId:f.me,requestedBy:f.other}};
 await f.manager.poll();
 await assert.rejects(f.manager.decideVideo(pending.id,true),{code:'VIDEO_UPGRADE_EXPIRED'});
 let completeStatus;
 f.api.request=async(action,body)=>{
  if(action==='chat.call.status')return new Promise(resolve=>{completeStatus=()=>resolve(row);});
  assert.equal(action,'chat.call.upgradeDecide');assert.equal(body.accept,true);assert.equal(body.requestId,row.videoUpgrade.id);
  return {...row,kind:'video',canUpgradeVideo:false,videoUpgrade:{...row.videoUpgrade,status:'accepted'}};
 };
 const stale=f.manager.poll();
 const offer='v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n';
 await f.callChannel.receive({type:'signal',callId:row.id,from:f.other,to:f.me,videoUpgradeId:row.videoUpgrade.id,description:{type:'offer',sdp:offer}});
 assert.equal(f.pc.remoteDescription,oldDescription);
 await f.manager.decideVideo(row.videoUpgrade.id,true);await f.flush();
 assert.equal(f.pc.remoteDescription.sdp,offer);
 assert(f.callChannel.signals.some(frame=>frame.description?.type==='answer'&&frame.videoUpgradeId===row.videoUpgrade.id));
 completeStatus();await stale;
 assert.equal(f.manager.getState().call.kind,'video');assert.equal(f.manager.getState().call.id,base.id);
 assert.equal(f.manager.getState().connected,true);assert.equal(f.manager.getState().localCamera,'off');
 assert.equal(captures,0);assert.equal(f.pc.getSenders()[0],audio);assert.equal(audio.track.readyState,'live');
 f.api.request=async()=>({});f.manager.stop();
});

test('persistent failed ICE retries are bounded and report actual failure without inventing connectivity',async()=>{
 const f=await fixture();f.pc.setState('failed');await f.tick(30000);
 assert.equal(f.pc.restarts,3,'Recovery must continue even if the browser stays in failed state');
 assert.equal(f.manager.getState().connected,false);
 assert.deepEqual(f.errors,['CALL_CONNECTION_FAILED']);
 await f.tick(60000);assert.equal(f.pc.restarts,3);f.manager.stop();
});

test('a signaling outage preserves the retry budget and reconnect restarts with fresh TURN credentials',async()=>{
 const f=await fixture(),before=f.iceRequests();f.callChannel.setConnected(false);f.pc.setState('failed');
 await f.tick(15000);assert.equal(f.pc.restarts,0);assert.equal(f.iceRequests(),before);
 f.callChannel.setConnected(true);await f.tick(400);
 assert.equal(f.pc.restarts,1);assert.equal(f.iceRequests(),before+1);
 assert.equal(f.pc.configuration.iceServers[0].username,'fixture-'+(before+1));
 f.pc.setState('connected');await f.tick(30000);assert.equal(f.pc.restarts,1);assert.deepEqual(f.errors,[]);f.manager.stop();
});

test('ICE failure recovers when only the ICE state changes, and cleanup cancels pending retries',async()=>{
 const f=await fixture();f.pc.connectionState='connecting';f.pc.iceConnectionState='failed';f.pc.oniceconnectionstatechange?.();
 await f.tick(400);assert.equal(f.pc.restarts,1);
 f.manager.stop();await f.tick(60000);assert.equal(f.pc.restarts,1);assert.equal(f.track.readyState,'ended');assert.equal(f.listeners.size,0);
});

test('offline time consumes no retries and coming online resumes the existing call',async()=>{
 const f=await fixture();f.context.navigator.onLine=false;f.pc.setState('disconnected');
 await f.tick(20000);assert.equal(f.pc.restarts,0);
 f.context.navigator.onLine=true;f.listeners.get('online')?.();await f.tick(2000);
 assert.equal(f.pc.restarts,1);assert(f.manager.getState().call);f.pc.setState('connected');
 await f.tick(30000);assert.equal(f.pc.restarts,1);assert.equal(f.manager.getState().connected,true);f.manager.stop();
});

test('a genuine new network permits one bounded recovery round after retries were exhausted',async()=>{
 const f=await fixture();f.pc.setState('failed');await f.tick(30000);assert.equal(f.pc.restarts,3);
 f.context.navigator.onLine=false;f.listeners.get('offline')?.();f.callChannel.setConnected(false);
 await f.tick(5000);assert.equal(f.pc.restarts,3);
 f.context.navigator.onLine=true;f.listeners.get('online')?.();f.callChannel.setConnected(true);
 await f.tick(400);assert.equal(f.pc.restarts,4,'An actual offline to online transition starts a fresh retry round');
 await f.tick(30000);assert.equal(f.pc.restarts,6,'The new network still has a three-attempt budget');
 for(let n=0;n<3;n++){
  f.listeners.get('online')?.();f.callChannel.setConnected(false);f.callChannel.setConnected(true);await f.manager.poll();
 }
 await f.tick(30000);assert.equal(f.pc.restarts,6,'Duplicate online events, polls and socket reconnects cannot replenish the budget');
 assert.equal(f.manager.getState().connected,false);assert(f.manager.getState().call);f.manager.stop();
});

test('a TURN refresh from the previous network cannot spend or exceed the new recovery budget',async()=>{
 const f=await fixture();let release;
 const hold=new Promise(resolve=>{release=resolve;});f.onIceRequest(()=>hold);
 f.pc.setState('failed');await f.tick(400);assert.equal(f.pc.restarts,0);
 f.context.navigator.onLine=false;f.listeners.get('offline')?.();f.callChannel.setConnected(false);
 f.context.navigator.onLine=true;f.listeners.get('online')?.();f.callChannel.setConnected(true);
 f.onIceRequest(null);release();await f.flush();await f.tick(400);
 assert.equal(f.pc.restarts,1,'Only a recovery attempt belonging to the current network can restart ICE');
 await f.tick(30000);assert.equal(f.pc.restarts,3);f.manager.stop();
});

test('Wi-Fi to cellular refreshes a still-connected call without replacing the peer or media',async()=>{
 const f=await fixture(),before=f.iceRequests();
 const connection=f.context.navigator.connection;
 const change=f.listeners.get('connection:change');
 connection.type='unknown';change();
 connection.type='wifi';change();
 await f.tick(400);assert.equal(f.pc.restarts,0);
 connection.type='cellular';change();
 await f.tick(400);assert.equal(f.pc.restarts,1);
 assert.equal(f.iceRequests(),before+1);
 assert.equal(f.manager.getState().connected,true);
 assert.equal(f.pc.getSenders()[0].track,f.track);
 assert.equal(f.track.readyState,'live');
 f.pc.setState('connected');f.manager.stop();
});

test('authorized relay-only configuration is kept on peer creation, renewal and a downgraded response',async()=>{
 for(const relay of [{relayProvider:'coturn'},{iceTransportPolicy:'relay',relayProvider:'cloudflare'}]){
  const f=await fixture(count=>count<3?relay:{iceTransportPolicy:'all',relayProvider:null});
  try{
   assert.equal(f.pc.configuration.iceTransportPolicy,'relay');
   f.pc.setState('failed');await f.tick(400);assert.equal(f.pc.configurations[0].iceTransportPolicy,'relay');
   assert.equal(f.pc.configuration.iceServers[0].username,'fixture-2');
   await f.tick(8200);assert.equal(f.pc.configuration.iceTransportPolicy,'relay');
   assert.equal(f.pc.configuration.iceServers[0].username,'fixture-2');
  }finally{f.manager.stop();}
 }
 const legacy=await fixture();try{assert.notEqual(legacy.pc.configuration.iceTransportPolicy,'relay');}finally{legacy.manager.stop();}
});

test('foreground recovery detects a route change missed in the background without stopping the microphone',async()=>{
 const f=await fixture();
 f.context.document.hidden=true;f.context.navigator.connection.type='cellular';
 f.listeners.get('document:visibilitychange')();await f.tick(1000);
 assert.equal(f.pc.restarts,0);
 f.context.document.hidden=false;f.listeners.get('document:visibilitychange')();await f.tick(1000);
 assert.equal(f.pc.restarts,1);
 assert.equal(f.track.readyState,'live');
 f.pc.setState('connected');f.listeners.get('pageshow')();await f.tick(500);
 assert.equal(f.pc.restarts,1);
 f.manager.stop();assert.equal(f.listeners.has('document:visibilitychange'),false);
});

test('video adapts per sender after sustained loss and restores original constraints without touching audio',async()=>{
 const f=await fixture(),writes=[];
 let loss=.13,params={encodings:[{maxFramerate:14,active:true}]};
 f.pc.senders.push({track:{kind:'video',enabled:true},getParameters:()=>structuredClone(params),setParameters:async next=>{writes.push(next);params=next;}});
 f.pc.getStats=async()=>new Map([['stream',{type:'remote-inbound-rtp',kind:'video',fractionLost:loss}]]);
 const sample=async()=>{await f.tick(8100);await f.manager.poll();await f.flush();};
 try{
  await sample();assert.equal(writes.length,0);
  await sample();assert.deepEqual(params.encodings,[{maxFramerate:12,maxBitrate:260000,active:true}]);
  assert.equal(f.manager.getState().audioPriority,true);
  assert.equal(f.states.at(-1).audioPriority,true);
  const video=f.pc.senders.at(-1).track;
  video.enabled=false;assert.equal(f.manager.getState().audioPriority,false);
  video.enabled=true;assert.equal(f.manager.getState().audioPriority,true);
  loss=.01;await sample();await sample();assert.equal(writes.length,1);
  await sample();assert.deepEqual(params.encodings,[{maxFramerate:14,active:true}]);assert.equal(f.track.enabled,true);
  assert.equal(f.manager.getState().audioPriority,false);
 }finally{f.manager.stop();}
});

const sampleLink=async f=>{
 await f.tick(8100);await f.manager.poll();await f.flush();return f.manager.getState().quality;
};
const pairStats=(rtt,id='active')=>new Map([
 ['transport',{type:'transport',selectedCandidatePairId:id}],
 ['retired',{type:'candidate-pair',id:'retired',state:'succeeded',nominated:true,currentRoundTripTime:1.7}],
 [id,{type:'candidate-pair',id,state:'succeeded',currentRoundTripTime:rtt}]
]);

test('a replacement stats request can recover quality and old readings cannot clobber it',async()=>{
 const f=await fixture(),late=[];
 f.pc.getStats=()=>new Promise((resolve,reject)=>late.push({resolve,reject}));
 try{
  await sampleLink(f);
  f.pc.getStats=async()=>pairStats(.08);
  assert.equal(await sampleLink(f),'good','only the active transport pair counts');
  const count=f.states.length;
  late[0].resolve(pairStats(1));await f.flush();
  assert.equal(f.states.length,count);
  assert.equal(await sampleLink(f),'good');
  f.pc.getStats=()=>new Promise((resolve,reject)=>late.push({resolve,reject}));
  await sampleLink(f);
  f.context.document.hidden=true;f.listeners.get('document:visibilitychange')();
  f.pc.getStats=async()=>pairStats(.4);
  f.context.document.hidden=false;f.listeners.get('document:visibilitychange')();await f.flush();
  assert.equal(f.manager.getState().quality,'fair');
  late[1].reject(Error('retired stats'));await f.flush();
  assert.equal(f.manager.getState().quality,'fair');
  assert.deepEqual(f.errors,[]);
 }finally{f.manager.stop();}
});

test('old ICE readings and bad streaks do not carry across reconnects or new network routes',async()=>{
 const f=await fixture(),writes=[];
 const sender={track:{kind:'video',enabled:true},getParameters:()=>({encodings:[{}]}),setParameters:async row=>writes.push(row)};
 f.pc.senders.push(sender);
 let release;
 try{
  f.pc.getStats=async()=>pairStats(.9);
  assert.equal(await sampleLink(f),'poor');
  f.pc.getStats=()=>new Promise(resolve=>{release=resolve;});
  await sampleLink(f);
  f.pc.setState('disconnected');f.pc.setState('connected');
  release(pairStats(1));await f.flush();
  assert.equal(f.manager.getState().quality,'unknown');
  f.pc.getStats=async()=>pairStats(.9);
  await sampleLink(f);assert.equal(writes.length,0);
  f.pc.getStats=()=>new Promise(resolve=>{release=resolve;});
  await sampleLink(f);
  f.context.navigator.connection.type='cellular';f.listeners.get('connection:change')();await f.flush();
  f.pc.getStats=async()=>pairStats(.9);
  await sampleLink(f);assert.equal(writes.length,0);
  release(pairStats(.01));await f.flush();
  assert.equal(f.manager.getState().quality,'poor');
  await sampleLink(f);assert.equal(writes.length,1);
  assert.equal(f.manager.getState().audioPriority,true);
  f.pc.setState('disconnected');assert.equal(f.manager.getState().audioPriority,false);
 }finally{f.manager.stop();}
});

test('priority requires a real sender change and an active session when the write completes',async()=>{
 const f=await fixture();
 let resolve,writes=0,params={encodings:[{maxFramerate:10,maxBitrate:180000}]};
 const sender={track:{kind:'video',enabled:true},getParameters:()=>structuredClone(params),
  setParameters:()=>{writes++;return new Promise(done=>{resolve=done;});}};
 f.pc.senders.push(sender);f.pc.getStats=async()=>pairStats(1);
 try{
  await sampleLink(f);await sampleLink(f);
  assert.equal(writes,0,'existing stricter limits are left alone');
  assert.equal(f.manager.getState().audioPriority,false);
  params={encodings:[{}]};await sampleLink(f);await sampleLink(f);
  assert.equal(writes,1);assert.equal(f.manager.getState().audioPriority,false);
  await f.manager.finish();const count=f.states.length;
  resolve();await f.flush();
  assert.equal(f.states.length,count);assert.equal(f.manager.getState().audioPriority,false);
 }finally{f.manager.stop();}
});

test('a new selected pair starts a fresh loss baseline and requires its own congestion streak',async()=>{
 const f=await fixture(),writes=[];
 let pair='wifi',rtt=.9,received=300,lost=100;
 f.pc.senders.push({track:{kind:'video',enabled:true},getParameters:()=>({encodings:[{}]}),setParameters:async p=>writes.push(p)});
 f.pc.getStats=async()=>pairStats(rtt,pair).set('in',{type:'inbound-rtp',kind:'audio',id:'in',packetsLost:lost,packetsReceived:received});
 try{
  assert.equal(await sampleLink(f),'poor');
  pair='cell';lost+=200;rtt=.1;
  assert.equal(await sampleLink(f),'good');
  received+=100;rtt=.8;
  assert.equal(await sampleLink(f),'poor');
  pair='backup';await sampleLink(f);assert.equal(writes.length,0);
  await sampleLink(f);assert.equal(writes.length,1);
 }finally{f.manager.stop();}
});

test('checking ICE and rejected sender updates cannot indicate that audio has priority',async()=>{
 const f=await fixture();
 let probes=0,writes=0;
 f.pc.getStats=async()=>{probes++;return pairStats(.9);};
 f.pc.senders.push({track:{kind:'video',enabled:true},getParameters:()=>({encodings:[{}]}),
  setParameters:async()=>{writes++;throw Error('sender refused');}});
 try{
  f.pc.iceConnectionState='checking';f.pc.oniceconnectionstatechange();
  assert.equal(await sampleLink(f),'unknown');assert.equal(probes,0);
  f.pc.iceConnectionState='connected';f.pc.oniceconnectionstatechange();
  await sampleLink(f);await sampleLink(f);
  assert.equal(writes,1);assert.equal(f.manager.getState().audioPriority,false);
  assert.deepEqual(f.errors,[]);
 }finally{f.manager.stop();}
});

test('team cues require a live joined participant, carry no text, expire and never start a capture',async()=>{
 const f=await fixture(),id=f.manager.getState().call.id;
 const cue={type:'teamCue',callId:id,from:f.other,key:'repeat'};
 try{
  await f.callChannel.receive({...cue,from:require('node:crypto').randomUUID()});
  await f.callChannel.receive({...cue,key:'other'});
  assert.equal(f.manager.getState().cues.length,0);
  await f.callChannel.receive(cue);
  assert.equal(f.manager.getState().cues[0].key,'repeat');
  await f.manager.teamCue('hand');await f.manager.teamCue('ready');
  const messages=f.callChannel.signals.filter(s=>s.type==='teamCue');
  assert.equal(messages.length,1);assert.equal(messages[0].key,'hand');
  assert.equal(f.manager.getState().cues.length,2);assert.equal(f.track.enabled,true);
  await f.tick(7100);assert.equal(f.manager.getState().cues.length,1);
  await f.tick(13000);assert.equal(f.manager.getState().cues.length,0);
 }finally{f.manager.stop();}
});

test('return after lock rearms exhausted ICE once on the same network and coalesces duplicate wake events',async()=>{
 const f=await fixture(),visible=f.listeners.get('document:visibilitychange');
 try{
  f.context.document.hidden=true;visible();f.pc.setState('failed');await f.tick(30000);
  assert.equal(f.pc.restarts,3);
  f.context.document.hidden=false;visible();visible();f.listeners.get('pageshow')();await f.tick(400);
  assert.equal(f.pc.restarts,4);await f.tick(30000);
  assert.equal(f.pc.restarts,6);
  f.context.document.hidden=true;visible();f.context.document.hidden=false;visible();await f.tick(30000);
  assert.equal(f.pc.restarts,6);
  f.pc.setState('connected');f.context.document.hidden=true;visible();f.context.document.hidden=false;visible();
  await f.tick(9000);assert.equal(f.pc.restarts,6);assert.equal(f.track.readyState,'live');
 }finally{f.manager.stop();}
});

test('wake renews once after an in-flight heartbeat when the WebView timer froze during lock',async()=>{
 const f=await fixture(),visible=f.listeners.get('document:visibilitychange'),request=f.api.request;
 let release,renewals=0;
 f.api.request=async(action,data)=>{
  if(action==='chat.call.heartbeat'&&++renewals===1)await new Promise(resolve=>{release=resolve;});
  return request(action,data);
 };
 try{
  await f.tick(15000);
  const poll=f.manager.poll();await f.flush();assert.equal(renewals,1);
  const frozen=f.context.Date.now();f.context.performance={now:()=>frozen};
  f.context.document.hidden=true;visible();await f.tick(22000);
  f.context.document.hidden=false;visible();f.listeners.get('pageshow')({persisted:true});
  assert.equal(renewals,1,'do not race the unsettled request');
  release();await poll;await f.flush();
  assert.equal(renewals,2,'do not wait another 14 seconds for membership renewal');
  await f.manager.poll();assert.equal(renewals,2);
  await f.tick(15000);await f.manager.poll();assert.equal(renewals,3);
  assert.equal(f.track.readyState,'live');assert.equal(f.pc.restarts,0);
 }finally{f.manager.stop();}
});

test('a stalled status read during lock cannot block heartbeats or rewind a newer call snapshot',async()=>{
 for(const outcome of ['stale','rejected']){
  const f=await fixture(),request=f.api.request;
  let reads=0,beats=0,release;
  try{
   f.api.request=async(action,body)=>{
    if(action==='chat.call.status'){
     reads++;
     if(reads===1)return new Promise((resolve,reject)=>{release=()=>outcome==='stale'?resolve(null):reject(Error('late status'));});
    }
    if(action==='chat.call.heartbeat')beats++;
    return request(action,body);
   };
   f.context.document.hidden=true;f.listeners.get('document:visibilitychange')();
   const stalled=f.manager.poll();await f.flush();assert.equal(reads,1);
   const frozen=f.context.Date.now();f.context.performance={now:()=>frozen};
   await f.tick(3500);await f.manager.poll();assert.equal(beats,0);
   await f.tick(11500);await Promise.all([f.manager.poll(),f.manager.poll()]);
   assert.equal(beats,1,'one renewal despite simultaneous pulses');
   await f.tick(3500);await f.manager.poll();assert.equal(reads,1,'do not stack pending reads');
   await f.tick(11000);await f.manager.poll();assert.equal(beats,2);
   release();await stalled;await f.flush();
   assert.equal(f.track.readyState,'live');assert.equal(f.pc.restarts,0);
   assert.equal(f.manager.getState().call.status,'active');assert.deepEqual(f.errors,[]);
   await f.manager.poll();assert.equal(reads,2,'ordinary status checks resume after the late read settles');
  }finally{f.manager.stop();}
 }
});

test('a blocked status request cannot delay local teardown after session rotation',async()=>{
 const f=await fixture(),req=f.api.request;
 let release;
 try{
  f.api.request=async(action,body)=>{
   if(action==='chat.call.status')await new Promise(resolve=>{release=resolve;});
   return req(action,body);
  };
  const pending=f.manager.poll();await f.flush();
  f.api.getSession=()=>({userId:f.me,authenticated:true,sessionVersion:2});
  await f.manager.poll();assert.equal(f.track.readyState,'ended');
  release();await pending;assert.equal(f.manager.getState().call,null);
 }finally{f.manager.stop();}
});

test('a failed renewal, reversed clock and stalled statistics cannot suppress membership checks',async()=>{
 const f=await fixture(),request=f.api.request;
 let attempts=0,stats=0;
 f.pc.getStats=()=>{stats++;return new Promise(()=>{});};
 f.api.request=async(action,data)=>{
  if(action==='chat.call.heartbeat'&&++attempts===1)throw Error('offline');
  return request(action,data);
 };
 try{
  await f.tick(15000);await f.manager.poll();assert.equal(attempts,1);
  await f.tick(3500);await f.manager.poll();assert.equal(attempts,2);
  await f.tick(3500);await f.manager.poll();assert.equal(attempts,2);
  await f.tick(-86400000);await f.manager.poll();assert.equal(attempts,3);
  await f.tick(15000);await f.manager.poll();assert.equal(attempts,4);assert.equal(stats,2);
  for(let i=0;i<12;i++){await f.tick(15000);await f.manager.poll();}
  assert.equal(stats,2,'at most one spare stats request per peer even when neither settles');
  assert.equal(attempts,16);assert.equal(f.track.readyState,'live');
 }finally{f.manager.stop();}
});

test('a hidden thaw recovers a missed Wi-Fi handoff once without opening the muted mic',async()=>{
 const f=await fixture();
 try{
  f.manager.micToggle();f.context.document.hidden=true;
  f.listeners.get('document:visibilitychange')();
  const freeze=f.listeners.get('document:freeze'),resume=f.listeners.get('document:resume');
  freeze();resume();await f.tick(500);assert.equal(f.pc.restarts,0);
  freeze();f.context.navigator.connection.type='cellular';
  resume();resume();f.listeners.get('connection:change')();await f.tick(500);
  assert.equal(f.pc.restarts,1);assert.equal(f.track.enabled,false);
  f.pc.setState('connected');f.context.document.hidden=false;
  f.listeners.get('document:visibilitychange')();await f.tick(500);
  assert.equal(f.pc.restarts,1);assert.equal(f.track.enabled,false);
 }finally{f.manager.stop();}
 assert.equal(f.listeners.size,0);
});

test('hidden thaw waits for connectivity and drops an expired session before retrying',async()=>{
 const f=await fixture();
 try{
  f.context.document.hidden=true;
  const freeze=f.listeners.get('document:freeze'),resume=f.listeners.get('document:resume');
  freeze();f.context.navigator.onLine=false;resume();await f.tick(1000);
  assert.equal(f.pc.restarts,0);
  f.context.navigator.onLine=true;f.listeners.get('online')();await f.tick(500);
  assert.equal(f.pc.restarts,1);
  freeze();f.api.getSession=()=>({authenticated:true,userId:f.me,sessionVersion:2});
  resume();await f.tick(8000);
  assert.equal(f.track.readyState,'ended');assert.equal(f.pc.restarts,1);
  assert.equal(f.manager.getState().call,null);
 }finally{f.manager.stop();}
});

test('wake under the same user but a changed session closes media before polling or reopening the route',async()=>{
 const f=await fixture(),count=f.requests.length;
 f.pc.setState('failed');f.api.getSession=()=>({authenticated:true,userId:f.me,sessionVersion:2});
 f.listeners.get('pageshow')({persisted:true});await f.tick(8000);
 assert.equal(f.track.readyState,'ended');assert.equal(f.pc.restarts,0);
 assert.equal(f.manager.getState().call,null);f.manager.stop();assert.equal(f.requests.length,count);
});

test('recent receive loss drives the indicator and sustained outgoing audio loss limits only video',async()=>{
 const f=await fixture(),writes=[];
 let received=10000,lost=0,audioLoss=0;
 f.pc.senders.push({track:{kind:'video',enabled:true},getParameters:()=>({encodings:[{}]}),setParameters:async next=>writes.push(next)});
 f.pc.getStats=async()=>new Map([
  ['in',{id:'mic',type:'inbound-rtp',kind:'audio',packetsReceived:received,packetsLost:lost}],
  ['remote',{type:'remote-inbound-rtp',kind:'audio',fractionLost:audioLoss}],
  ['remoteVideo',{type:'remote-inbound-rtp',kind:'video',fractionLost:0}]
 ]);
 const sample=async()=>{await f.tick(8100);await f.manager.poll();await f.flush();return f.manager.getState().quality;};
 try{
  assert.equal(await sample(),'good');lost=50;received+=100;assert.equal(await sample(),'poor');
  received+=100;assert.equal(await sample(),'good');assert.equal(writes.length,0);
  audioLoss=.2;assert.equal(await sample(),'poor');await sample();
  assert.equal(writes[0].encodings[0].maxFramerate,12);assert.equal(f.track.enabled,true);
 }finally{f.manager.stop();}
});

test('a scoped native watch runs a suspended retry once and preserves mute, timing and retry limits',async()=>{
 const f=await fixture(),id=f.manager.getState().call.id;
 let wall=f.context.Date.now();
 f.context.performance={now:()=>1000};f.context.Date.now=()=>wall;
 const pulse=async(changed=false)=>{f.manager.networkPulse(id,changed);await f.flush();};
 try{
  f.manager.micToggle();assert.equal(f.track.enabled,false);
  await pulse(true);f.context.navigator.connection.type='cellular';
  f.listeners.get('connection:change')();await f.tick(500);
  assert.equal(f.pc.restarts,0,'healthy handover does not renegotiate');
  f.pc.setState('disconnected');
  wall+=1799;await pulse();assert.equal(f.pc.restarts,0);
  wall+=1;f.manager.networkPulse('old-call',true);await f.flush();assert.equal(f.pc.restarts,0);
  await pulse();await pulse(true);assert.equal(f.pc.restarts,1);
  await f.tick(1800);assert.equal(f.pc.restarts,1,'late renderer callback was cancelled');
  for(let i=0;i<5;i++){wall+=8100;await pulse();}
  assert.equal(f.pc.restarts,3);assert.deepEqual(f.errors,['CALL_CONNECTION_FAILED']);
  f.callChannel.setConnected(false);await pulse(true);assert.equal(f.pc.restarts,3);
  f.callChannel.setConnected(true);wall+=400;await pulse();
  assert.equal(f.pc.restarts,4);assert.equal(f.track.enabled,false);
  f.pc.setState('connected');wall+=9000;await pulse();assert.equal(f.pc.restarts,4);
 }finally{f.manager.stop();}
});

test('native hints recover missed ICE events without waking a revoked session or spending retries offline',async()=>{
 const f=await fixture(),id=f.manager.getState().call.id;
 const pulse=async()=>{f.manager.networkPulse(id,true);await f.flush();};
 try{
  f.pc.iceConnectionState='failed';
  f.context.navigator.onLine=false;await pulse();assert.equal(f.pc.restarts,0);
  f.context.navigator.onLine=true;await pulse();await pulse();assert.equal(f.pc.restarts,1);
  f.api.getSession=()=>({authenticated:false});await f.tick(12000);await pulse();
  assert.equal(f.pc.restarts,1);
 }finally{f.manager.stop();}
});

test('frozen media clock still protects speech after repeated 5% audio loss and restores exact video limits',async()=>{
 const f=await fixture(),writes=[];
 let audio=.0,video=.05,wall=f.context.Date.now(),encoding={maxBitrate:750000,maxFramerate:25};
 const initial={...encoding};
 f.context.performance={now:()=>500};f.context.Date.now=()=>wall;
 f.pc.senders.push({track:{kind:'video',enabled:true},getParameters:()=>({encodings:[{...encoding}]}),
  setParameters:async p=>{encoding=p.encodings[0];writes.push(encoding);}});
 f.pc.getStats=async()=>new Map([
  ['a',{type:'remote-inbound-rtp',kind:'audio',fractionLost:audio}],
  ['v',{type:'remote-inbound-rtp',kind:'video',fractionLost:video}]
 ]);
 const step=async()=>{wall+=8000;await f.manager.poll();await f.flush();};
 try{
  await step();await step();assert.equal(writes.length,0);
  audio=.05;video=0;await step();assert.equal(writes.length,0);
  await step();assert.deepEqual(encoding,{maxBitrate:260000,maxFramerate:12});
  assert.equal(f.track.enabled,true);
  audio=0;await step();await step();assert.equal(writes.length,1);
  await step();assert.equal(writes.length,2);assert.deepEqual(encoding,initial);
 }finally{f.manager.stop();}
});

function installVoiceEffects(f){
 const graphs=[],sender=f.pc.senders[0];
 sender.replaceTrack=async track=>{sender.track=track;};
 const node=()=>({connect:n=>n,frequency:{},Q:{},gain:{cancelScheduledValues(){},setTargetAtTime(){}}});
 f.context.MediaStream=class {};
 f.context.AudioWorkletNode=class {constructor(){return {...node(),parameters:new Map([['pitchSemitones',{}]])};}};
 f.context.AudioContext=class {
  constructor(){
   this.state='running';this.resumes=0;this.currentTime=0;this.audioWorklet={addModule:async()=>{}};
   this.output={...f.track,readyState:'live',muted:false};graphs.push(this);
  }
  addEventListener(name,fn){if(name==='statechange')this.changed=fn;}
  removeEventListener(name,fn){if(fn===this.changed)this.changed=null;}
  createMediaStreamSource(){return node();}
  createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[this.output]}};}
  createBiquadFilter(){return node();}
  createGain(){return node();}
  resume(){this.resumes++;if(this.resumes===2)return new Promise(()=>{});this.state='running';this.changed?.();return Promise.resolve();}
  async close(){this.state='closed';}
 };
 return {graphs,sender};
}

test('interrupted voice processing recovers on a gesture without leaking raw audio or undoing mute',async()=>{
 const f=await fixture(),{graphs,sender}=installVoiceEffects(f);
 try{
  await f.manager.setVoicePreset(9,85);const graph=graphs[0];
  assert.equal(sender.track,graph.output);
  graph.state='interrupted';graph.changed();graph.changed();
  assert.equal(graph.resumes,2);assert.equal(f.manager.getState().localMicrophone,'unavailable');
  await f.manager.retryMicrophone();assert.equal(graph.resumes,3);assert.equal(f.manager.getState().localMicrophone,'ready');
  f.manager.micToggle();graph.state='suspended';graph.changed();f.listeners.get('pageshow')({persisted:true});
  assert.equal(graph.resumes,3);assert.equal(sender.track.enabled,false);
  f.manager.micToggle();assert.equal(graph.resumes,4);
  graph.state='closed';graph.changed();await f.manager.retryMicrophone();
  assert.equal(graph.changed,null);assert.equal(sender.track,graphs[1].output);assert.notEqual(sender.track,f.track);
  assert.equal(f.manager.getState().voicePreset,9);assert.equal(f.manager.getState().voiceStrength,85);
 }finally{f.manager.stop();}
 assert.equal(graphs.at(-1).changed,null);
});

test('microphone replacement preserves voice processing and applies the latest mute before transmitting',async()=>{
 const f=await fixture(),{graphs,sender}=installVoiceEffects(f),next={...f.track};
 try{
  await f.manager.setVoicePreset(9,85);f.track.stop();
  f.context.navigator.mediaDevices.getUserMedia=async constraints=>{
   assert.equal(constraints.video,false);return {getTracks:()=>[next],getAudioTracks:()=>[next]};
  };
  let release;
  sender.replaceTrack=async track=>{
   assert.notEqual(track,next);assert.equal(track.enabled,false);
   sender.track=track;await new Promise(resolve=>{release=resolve;});
  };
  const retry=f.manager.retryMicrophone();await f.flush();
  assert.equal(sender.track,graphs[1].output);assert.equal(next.enabled,false);
  f.manager.micToggle();release();await retry;
  assert.equal(graphs[0].state,'closed');assert.equal(sender.track.enabled,false);
  assert.equal(next.enabled,false);assert.equal(f.manager.getState().muted,true);
  assert.equal(f.manager.getState().voicePreset,9);assert.equal(f.manager.getState().voiceStrength,85);
  assert.equal(f.manager.micToggle(),true);
  assert.equal(sender.track,graphs[1].output);assert.equal(sender.track.enabled,true);assert.equal(next.enabled,true);
 }finally{f.manager.stop();}
 assert.equal(next.readyState,'ended');assert.equal(graphs[1].state,'closed');
});

test('failed processed microphone replacement closes the candidate without forwarding raw speech',async()=>{
 const f=await fixture(),{graphs,sender}=installVoiceEffects(f),next={...f.track};
 try{
  await f.manager.setVoicePreset(11,75);f.track.stop();
  f.context.navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[next],getAudioTracks:()=>[next]});
  sender.replaceTrack=async track=>{assert.notEqual(track,next);throw Error('rejected');};
  await assert.rejects(f.manager.retryMicrophone(),/rejected/);
  assert.equal(graphs[1].state,'closed');assert.equal(next.readyState,'ended');
  assert.equal(sender.track,graphs[0].output);
  assert.equal(f.manager.getState().localMicrophone,'unavailable');assert.equal(f.manager.getState().voicePreset,11);
 }finally{f.manager.stop();}
});

test('retained WebView polls notice silent audio interruptions without resuming a muted call',async()=>{
 const f=await fixture(),{graphs,sender}=installVoiceEffects(f);
 try{
  await f.manager.setVoicePreset(9,85);const graph=graphs[0];
  f.context.document.hidden=true;f.listeners.get('document:visibilitychange')();
  f.context.navigator.mediaDevices.getUserMedia=async()=>assert.fail('background poll opened the microphone');
  graph.state='suspended';await f.manager.poll();await f.manager.poll();
  assert.equal(graph.resumes,2,'only one automatic attempt per interruption');
  graph.state='running';await f.manager.poll();
  graph.state='interrupted';await f.manager.poll();assert.equal(graph.resumes,3);
  assert.equal(f.manager.getState().localMicrophone,'ready');assert.equal(sender.track,graph.output);
  f.manager.micToggle();graph.state='suspended';await f.manager.poll();
  assert.equal(graph.resumes,3);assert.equal(sender.track.enabled,false);
  assert.equal(f.manager.micToggle(),true);assert.equal(graph.resumes,4);
 }finally{f.manager.stop();}
});

test('stalled voice initialization releases the staged microphone on timeout or hangup and accepts a later retry',async()=>{
 for(const hangup of [false,true]){
  const f=await fixture(),{graphs,sender}=installVoiceEffects(f),tracks=[];
  try{
   await f.manager.setVoicePreset(9,85);f.track.stop();
   const context=f.context.AudioContext;
   let release;
   f.context.AudioContext=class extends context{resume(){return new Promise(resolve=>{release=resolve;});}};
   f.context.navigator.mediaDevices.getUserMedia=async()=>{
    const track={...f.track,readyState:'live'};tracks.push(track);
    return {getTracks:()=>[track],getAudioTracks:()=>[track]};
   };
   const retry=assert.rejects(f.manager.retryMicrophone(),{code:hangup?'CALL_CANCELLED':'VOICE_EFFECTS_FAILED'});
   await f.flush();assert.equal(tracks[0].enabled,false);assert.equal(f.manager.getState().retryingMicrophone,true);
   if(hangup)await f.manager.finish();
   else await f.tick(8001);
   await retry;
   assert.equal(tracks[0].readyState,'ended');assert.equal(graphs[1].state,'closed');
   assert.equal(f.manager.getState().retryingMicrophone,false);
   if(!hangup){
    assert.equal(sender.track,graphs[0].output);
    f.context.AudioContext=context;
    await f.manager.retryMicrophone();assert.equal(sender.track,graphs[2].output);
    assert.equal(f.manager.getState().localMicrophone,'ready');
   }
   const states=f.states.length;release();await f.flush();
   assert.equal(f.states.length,states);assert.equal(graphs[1].state,'closed');
  }finally{f.manager.stop();}
 }
});

test('a stuck gesture allows a later explicit graph repair without recapturing or unmuting',async()=>{
 const f=await fixture(),{graphs,sender}=installVoiceEffects(f);
 try{
  await f.manager.setVoicePreset(9,85);const old=graphs[0];
  f.context.navigator.mediaDevices.getUserMedia=async()=>assert.fail('should retain the live microphone');
  old.resume=()=>new Promise(()=>{});old.state='interrupted';old.changed();
  await f.manager.retryMicrophone();await f.manager.retryMicrophone();assert.equal(graphs.length,1);
  await f.tick(8100);await f.manager.poll();assert.equal(graphs.length,1,'no automatic rebuild');
  f.manager.micToggle();await f.manager.retryMicrophone();
  assert.equal(graphs.length,2);assert.equal(old.state,'closed');
  assert.equal(sender.track,graphs[1].output);assert.equal(sender.track.enabled,false);
  assert.equal(f.manager.getState().voiceStrength,85);assert.equal(f.manager.getState().muted,true);
 }finally{f.manager.stop();}
});

test('jitter and recent concealed speech adjust only remote playout, then restore the previous target',async()=>{
 const f=await fixture(),audio={track:{kind:'audio',readyState:'live'},jitterBufferTarget:null};
 const video={track:{kind:'video',readyState:'live'},jitterBufferTarget:20};
 f.pc.getReceivers=()=>[video,audio];
 let jitter=.01,concealed=90000,total=1500000,received=5000;
 f.pc.getStats=async()=>new Map([['in',{type:'inbound-rtp',id:'speech',kind:'audio',jitter,packetsReceived:received+=100,
  packetsLost:0,totalSamplesReceived:total+=10000,concealedSamples:concealed}]]);
 try{
  assert.equal(await sampleLink(f),'good');assert.equal(audio.jitterBufferTarget,null);
  concealed+=1000;assert.equal(await sampleLink(f),'poor');assert.equal(audio.jitterBufferTarget,100);
  await sampleLink(f);await sampleLink(f);assert.equal(audio.jitterBufferTarget,100);
  assert.equal(await sampleLink(f),'good');assert.equal(audio.jitterBufferTarget,null);
  jitter=.035;assert.equal(await sampleLink(f),'fair');assert.equal(audio.jitterBufferTarget,65);
  jitter=.085;assert.equal(await sampleLink(f),'poor');assert.equal(audio.jitterBufferTarget,100);
  assert.equal(video.jitterBufferTarget,20);assert.equal(f.track.enabled,true);
  f.pc.setState('disconnected');assert.equal(audio.jitterBufferTarget,null);
  f.pc.setState('connected');Object.freeze(audio);
  assert.equal(await sampleLink(f),'poor');assert.equal(audio.jitterBufferTarget,null);
 }finally{f.manager.stop();}
});

test('speech effects keep quiet samples linear and bound both polarities of loud transients',async()=>{
 const f=await fixture(),{graphs}=installVoiceEffects(f);
 f.context.AudioContext.prototype.createWaveShaper=function(){return this.shape={connect:node=>node};};
 try{
  await f.manager.setVoicePreset(9,150);
  const curve=graphs[0].shape.curve;
  assert.equal(curve[2048],0);assert.equal(curve[2560],.5);
  assert(curve.at(-1)<.93&&curve.at(-1)>.9);
  for(let n=1;n<curve.length;n++){
   assert(curve[n]>=curve[n-1]);assert(Math.abs(curve[n]+curve[curve.length-1-n])<1e-6);
  }
 }finally{f.manager.stop();}
});

test('a frozen call waits for a fresh server check, without dropping a live microphone on timeout',async()=>{
 const f=await fixture(),id=f.states.at(-1).call.id,request=f.api.request;
 assert.equal(f.manager.canResumeMedia(id),true);
 f.context.document.hidden=true;f.listeners.get('document:visibilitychange')();
 f.context.performance={now:()=>1000000};
 await f.tick(45000);
 f.api.request=async()=>{throw Object.assign(Error('slow'),{status:504});};
 f.context.document.hidden=false;f.listeners.get('document:visibilitychange')();await flush();
 assert.equal(f.manager.canResumeMedia(id),false);
 assert.equal(f.track.readyState,'live');
 f.api.request=request;await f.manager.poll();
 assert.equal(f.manager.canResumeMedia(id),true);
 f.manager.stop();
});
test('an old heartbeat after lock cannot authorize replay, or revive a revoked participant',async()=>{
 const f=await fixture(),id=f.states.at(-1).call.id,request=f.api.request;
 await f.tick(15000);
 let release;
 f.api.request=async(...args)=>{await new Promise(resolve=>{release=resolve;});return request(...args);};
 const response=f.manager.poll();
 await f.tick(41000);
 release();await response;
 assert.equal(f.manager.canResumeMedia(id),false);
 f.api.request=async(...args)=>({...await request(...args),participants:[{id:f.me,status:'invited'}]});
 await f.manager.poll();
 assert.equal(f.manager.canResumeMedia(id),false);
 assert.equal(f.track.readyState,'ended');
 f.manager.stop();
});
