'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const source=require('node:fs').readFileSync(require.resolve('../modules/chat/call-manager.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const startedAt='2026-01-20T02:03:04.000Z';
const failure=(code,status=0)=>Object.assign(Error(code),{code,status});

// Active mesh fixture. Only authenticated call rows carry authoritative timestamps.
async function active(t,kind='audio'){
 const me=randomUUID(),other=randomUUID(),roomId=randomUUID(),peers=[],reports=[],errors=[];
 const session={userId:me,authenticated:true,workspaceId:randomUUID(),sessionId:randomUUID()};
 const handlers={};
 let now=1000,row;
 class Peer{
  constructor(){peers.push(this);this.connectionState='new';this.senders=[];}
  getSenders(){return this.senders;}
  addTrack(track){this.senders.push({track});}
  close(){this.connectionState='closed';}
  connect(){
   this.iceConnectionState=this.connectionState='connected';
   this.oniceconnectionstatechange?.();this.onconnectionstatechange?.();
  }
 }
 const sandbox={isSecureContext:true,RTCPeerConnection:Peer,performance:{now:()=>now},
  navigator:{onLine:true,mediaDevices:{async getUserMedia(){
   const tracks=(kind==='video'?['audio','video']:['audio']).map(kind=>({kind,enabled:true,readyState:'live',stop(){this.readyState='ended';}}));
   return {getTracks:()=>tracks,getVideoTracks:()=>tracks.filter(t=>t.kind==='video'),getAudioTracks:()=>tracks.filter(t=>t.kind==='audio')};
  }}},
  WFCallRealtime:{create:()=>({connect:async()=>{},stop(){},isConnected:()=>true,
   broadcast:async()=>{},presence:()=>[{key:me},{key:other}]})}};
 vm.runInNewContext(source,sandbox);
 const api={getSession:()=>session,realtimeCredentials:async()=>({}),async request(action,{callId}={}){
  if(action==='chat.call.history')return {history:[]};
  if(action==='chat.call.ice')return {iceServers:[]};
  if(action==='chat.call.connected')reports.push(callId);
  const handle=handlers[action.slice('chat.call.'.length)];
  return handle?handle(structuredClone(row)):structuredClone(row);
 }};
 const manager=sandbox.WFCallManager.create({api,onError:key=>errors.push(key)});
 t.after(()=>manager.stop());
 async function begin(){
  row={id:randomUUID(),status:'active',kind,roomId,callerId:me,startedAt:null,
   participants:[{id:me,status:'joined'},{id:other,status:'joined'}]};
  await manager.start({id:roomId},kind);await manager.poll();await flush();
 }
 await manager.selectRoom({id:roomId});await begin();
 return {manager,reports,handlers,session,errors,begin,get row(){return row;},get pc(){return peers.at(-1);},
  async renew(){now+=15000;await manager.poll();await flush();}};
}

for(const type of ['audio','video']){
 test(type+' retries only after renewal proves a missing start, preserving media and server time',async t=>{
  const f=await active(t,type),pc=f.pc;
  f.handlers.connected=row=>{
   if(f.reports.length===1)throw failure('NETWORK');
   return {...row,startedAt};
  };
  f.pc.connect();await flush();f.pc.connect();await f.manager.poll();
  assert.deepEqual(f.reports,[f.row.id]);assert.equal(f.manager.getState().call.startedAt,null);
  await f.renew();await f.renew();f.pc.connect();
  assert.deepEqual(f.reports,[f.row.id,f.row.id]);assert.equal(f.pc,pc);
  assert.equal(f.manager.getState().call.startedAt,startedAt);
  assert.deepEqual(f.errors,[]);
 });
}
test('a lost response after server commit never resubmits on renewal',async t=>{
 const f=await active(t);
 f.handlers.connected=()=>{f.row.startedAt=startedAt;throw failure('NETWORK');};
 f.pc.connect();await flush();await f.renew();await f.renew();f.pc.connect();
 assert.deepEqual(f.reports,[f.row.id]);assert.equal(f.manager.getState().call.startedAt,startedAt);
});
test('an outstanding report does not block renewal or contaminate the next call',async t=>{
 const f=await active(t),id=f.row.id;
 let release;
 f.handlers.connected=()=>new Promise(resolve=>{release=resolve;});
 f.pc.connect();await f.renew();await f.renew();
 assert.deepEqual(f.reports,[id]);
 await f.manager.finish();delete f.handlers.connected;await f.begin();
 release({...f.row,id,status:'completed',startedAt});await flush();
 assert.equal(f.manager.getState().call.id,f.row.id);assert.equal(f.manager.getState().call.startedAt,null);
 f.pc.connect();assert.deepEqual(f.reports,[id,f.row.id]);
});
test('a heartbeat already in flight at failure cannot authorize another write',async t=>{
 const f=await active(t);
 let reject,release;
 f.handlers.connected=()=>new Promise((_,no)=>{reject=no;});
 f.handlers.heartbeat=row=>new Promise(resolve=>{release=()=>resolve(row);});
 f.pc.connect();const renewal=f.renew();await flush();
 reject(failure('NETWORK'));await flush();release();await renewal;
 assert.deepEqual(f.reports,[f.row.id]);
 delete f.handlers.heartbeat;delete f.handlers.connected;
 await f.renew();assert.deepEqual(f.reports,[f.row.id,f.row.id]);
});
test('no start without live media, prior approval of membership and a matching authenticated response',async t=>{
 const f=await active(t);
 await f.renew();assert.deepEqual(f.reports,[]);
 f.handlers.connected=row=>({...row,id:randomUUID(),startedAt});
 f.pc.connect();await flush();assert.equal(f.manager.getState().call.startedAt,null);
 f.pc.connectionState='disconnected';await f.renew();assert.equal(f.reports.length,1);
 f.pc.connect();f.session.workspaceId=randomUUID();await f.renew();
 assert.equal(f.reports.length,1);assert.equal(f.manager.getState().call,null);
});
test('start report budget is bounded across repeated connection events and successful renewals',async t=>{
 const f=await active(t);
 f.handlers.connected=()=>{throw failure('SERVICE_UNAVAILABLE',503);};
 f.pc.connect();await flush();
 for(let i=0;i<7;i++){await f.renew();f.pc.connect();}
 assert.equal(f.reports.length,3);assert.deepEqual(f.errors,['SERVICE_UNAVAILABLE']);
 assert.equal(f.manager.getState().call.startedAt,null);
});
for(const error of [failure('APP_ACCESS_DENIED',403),failure('VOICE_CALL_UNAVAILABLE',409)]){
 test(error.code+' stops capture and does not repeat the report',async t=>{
  const f=await active(t),audio=f.pc.getSenders()[0].track;
  f.handlers.connected=()=>{throw error;};
  f.pc.connect();await flush();assert.equal(f.manager.getState().call,null);
  assert.equal(audio.readyState,'ended');assert.deepEqual(f.errors,[error.code]);
  assert.equal(f.reports.length,1);
 });
}
