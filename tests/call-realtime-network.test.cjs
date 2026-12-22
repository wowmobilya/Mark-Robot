const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const source=readFileSync(join(__dirname,'../modules/chat/realtime-channel.js'),'utf8');
const flush=async()=>{for(let n=0;n<12;n++)await Promise.resolve();};
function fixture(onStatus){
 let now=0,sequence=0,credentialError=null,changedIdentity=false;
 const tasks=new Map(),listeners=new Map(),sockets=[],statuses=[],broadcasts=[];
 const timer=(fn,delay,repeat=0)=>{const id=++sequence;tasks.set(id,{fn,at:now+delay,repeat});return id;};
 const context={URL,Map,Set,Promise,JSON,console,navigator:{onLine:true},
  setTimeout:(fn,delay)=>timer(fn,delay),clearTimeout:id=>tasks.delete(id),
  setInterval:(fn,delay)=>timer(fn,delay,delay),clearInterval:id=>tasks.delete(id),
  addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);}};
 class Socket{
  constructor(url){this.url=url;this.readyState=0;this.frames=[];this.ackHeartbeat=true;sockets.push(this);}
  open(){this.readyState=1;this.onopen?.();}
  close(){this.readyState=3;this.closed=true;this.onclose?.();}
  send(raw){
   const frame=JSON.parse(raw);this.frames.push(frame);
   if(frame.event==='phx_join'&&this.failJoinSend)throw new Error('Mobile socket closed during send');
   if(frame.event==='phx_join'&&this.joinError){
    this.onmessage?.({data:JSON.stringify({topic:frame.topic,event:'phx_reply',ref:frame.ref,payload:{status:'error',response:this.joinError}})});return;
   }
   if(frame.event==='phx_join'||frame.event==='presence'||frame.event==='heartbeat'&&this.ackHeartbeat)
    this.onmessage?.({data:JSON.stringify({topic:frame.topic,event:'phx_reply',ref:frame.ref,payload:{status:'ok',response:{}}})});
  }
 }
 context.WebSocket=Socket;vm.runInNewContext(source,context);
 const credentials=async()=>{
  if(credentialError)throw Object.assign(new Error(credentialError),{code:credentialError,status:credentialError==='ACCESS_DENIED'?403:503});
  return {userId:'11111111-1111-4111-8111-111111111111',workspaceId:'33333333-3333-4333-8333-333333333333',
   sessionVersion:changedIdentity?2:1,accessToken:'memory-only-test-token',publishableKey:'public-fixture-key',projectUrl:'https://fixture.supabase.invalid'};
 };
 const client=context.WFCallRealtime.create({topic:'wow-call:44444444-4444-4444-8444-444444444444',credentials,
  onStatus:state=>{statuses.push(state);onStatus?.(state,client);},onBroadcast:payload=>broadcasts.push(payload)});
 async function tick(ms){
  const end=now+ms;
  for(let guard=0;guard<1000;guard++){
   const next=[...tasks.entries()].filter(([,task])=>task.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next)break;const [id,task]=next;now=task.at;
   if(task.repeat)task.at+=task.repeat;else tasks.delete(id);
   task.fn();await flush();
  }
  now=end;await flush();
 }
 async function connect(){const pending=client.connect();await flush();sockets.at(-1).open();await pending;return sockets.at(-1);}
 return {client,context,sockets,tasks,statuses,broadcasts,listeners,tick,connect,flush,
  setCredentialError:value=>{credentialError=value;},changeIdentity:()=>{changedIdentity=true;}};
}

test('a transient credential refresh outage reconnects without denying or ending the call',async()=>{
 const f=fixture(),first=await f.connect();f.setCredentialError('NETWORK');
 await f.tick(22000);
 assert(!f.statuses.includes('denied'),'A transport outage is not an authorization rejection');
 assert.equal(first.closed,true);assert.equal(f.client.isConnected(),false);
 f.setCredentialError(null);await f.tick(2000);f.sockets.at(-1).open();await f.flush();
 assert.equal(f.sockets.length,2);assert.equal(f.client.isConnected(),true);
 assert(!f.sockets.some(socket=>socket.url.includes('memory-only-test-token')),'Bearer tokens stay out of websocket URLs');
 f.client.stop();
});

test('a mobile socket with missing heartbeat acknowledgments is retired and replaced',async()=>{
 const f=fixture(),first=await f.connect();first.ackHeartbeat=false;
 await f.tick(28000);assert.equal(first.closed,true);assert.equal(f.client.isConnected(),false);
 await f.tick(2000);f.sockets.at(-1).open();await f.flush();
 assert.equal(f.client.isConnected(),true);assert(!f.statuses.includes('denied'));f.client.stop();
});

test('a stalled websocket handshake has a deadline and online resumes a safe connection',async()=>{
 const f=fixture(),pending=f.client.connect().catch(error=>error.code);await f.flush();
 await f.tick(12000);assert.equal(f.sockets[0].closed,true);assert.equal(await pending,'REALTIME_CONNECTION_FAILED');
 f.context.navigator.onLine=false;await f.tick(2000);
 const count=f.sockets.length;f.context.navigator.onLine=true;f.listeners.get('online')?.();await f.flush();
 assert.equal(f.sockets.length,count+1);f.sockets.at(-1).open();await f.flush();assert.equal(f.client.isConnected(),true);
 f.client.stop();assert.equal(f.listeners.size,0);
});

test('reconnection ignores retired socket events and stops on an actual session change',async()=>{
 const f=fixture(),first=await f.connect(),oldClose=first.onclose;
 first.close();await f.tick(2000);f.sockets.at(-1).open();await f.flush();
 oldClose?.();assert.equal(f.client.isConnected(),true,'A retired socket cannot clear a newer connection');
 f.changeIdentity();await f.tick(22000);assert(f.statuses.includes('denied'));
 const count=f.sockets.length;await f.tick(60000);assert.equal(f.sockets.length,count);assert.equal(f.client.isConnected(),false);
});

test('an explicit access denial closes the private channel without retrying credentials',async()=>{
 const f=fixture();await f.connect();f.setCredentialError('ACCESS_DENIED');await f.tick(22000);
 assert(f.statuses.includes('denied'));const count=f.sockets.length;await f.tick(60000);
 assert.equal(f.sockets.length,count);assert.equal(f.client.isConnected(),false);
});

test('connection state and broadcasts do not trust a socket that is already closed',async()=>{
 const f=fixture(),first=await f.connect();first.readyState=3;
 assert.equal(f.client.isConnected(),false);
 const sent=f.client.broadcast({type:'hello'});await f.flush();
 assert.equal(f.sockets.length,2);f.sockets.at(-1).open();await f.flush();
 const frame=f.sockets.at(-1).frames.find(frame=>frame.event==='broadcast');
 f.sockets.at(-1).onmessage({data:JSON.stringify({topic:frame.topic,event:'phx_reply',ref:frame.ref,payload:{status:'ok',response:{}}})});
 await sent;assert.equal(f.client.isConnected(),true);f.client.stop();
});

test('unknown join rejection retries, while an explicit private-topic denial remains terminal',async()=>{
 const f=fixture(),pending=f.client.connect().catch(error=>error.code);await f.flush();
 f.sockets[0].joinError={reason:'Database temporarily unavailable'};f.sockets[0].open();
 assert.equal(await pending,'REALTIME_ACK_REJECTED');assert(!f.statuses.includes('denied'));
 await f.tick(2000);f.sockets.at(-1).open();await f.flush();assert.equal(f.client.isConnected(),true);f.client.stop();
 const denied=fixture(),rejected=denied.client.connect().catch(error=>error.code);await denied.flush();
 denied.sockets[0].joinError={reason:'You do not have permissions to read from this Topic'};denied.sockets[0].open();
 assert.equal(await rejected,'REALTIME_ACCESS_DENIED');assert(denied.statuses.includes('denied'));
 await denied.tick(60000);assert.equal(denied.sockets.length,1);assert.equal(denied.client.isConnected(),false);
});

test('a synchronous join send failure is handled and leaves no orphan acknowledgment promise',async()=>{
 const f=fixture(),pending=f.client.connect().catch(error=>error.code);await f.flush();
 f.sockets[0].failJoinSend=true;f.sockets[0].open();await pending;
 await f.tick(2000);f.sockets.at(-1).open();await f.flush();assert.equal(f.client.isConnected(),true);f.client.stop();
});

test('synchronous disposal from status callbacks cannot leave a heartbeat or join timer behind',async()=>{
 for(const state of ['connecting','connected']){
  const f=fixture((status,client)=>{if(status===state)client.stop();});
  const pending=f.client.connect();await f.flush();
  if(state==='connected')f.sockets[0].open();
  await assert.rejects(pending,{code:'REALTIME_DISCONNECTED'});
  assert.equal(f.tasks.size,0);assert.equal(f.listeners.size,0);
  assert(f.sockets[0].closed);await f.tick(60000);assert.equal(f.sockets.length,1);
 }
});
test('a failed socket constructor recovers once and malformed presence records are ignored',async()=>{
 const f=fixture(),Socket=f.context.WebSocket;
 f.context.WebSocket=class {constructor(){throw Error('temporary');}};
 await assert.rejects(f.client.connect(),{code:'REALTIME_CONNECTION_FAILED'});
 f.context.WebSocket=Socket;await f.tick(2000);
 const ws=f.sockets[0];ws.open();await f.flush();
 const send=(event,payload)=>ws.onmessage({data:JSON.stringify({topic:ws.frames[0].topic,event,payload})});
 send('presence_state',{a:{metas:[null,{}, {phx_ref:'1'}]}});
 send('presence_diff',{joins:{a:{metas:[null,{phx_ref:'2'}]}},leaves:{a:{metas:'bad'}}});
 assert.equal(f.client.presence()[0].entries.length,2);
 send('presence_diff',{leaves:{a:{metas:[null,{phx_ref:'1'}]}}});
 assert.equal(f.client.presence()[0].entries[0].phx_ref,'2');
 f.client.stop();assert.equal(f.tasks.size,0);
});
