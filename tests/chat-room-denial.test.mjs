import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,webcrypto} from 'node:crypto';
import {createRequire} from 'node:module';
import {IDBFactory} from 'fake-indexeddb';
const require=createRequire(import.meta.url);
const Store=require('../modules/platform/offline/store.js');
const Transport=require('../modules/platform/offline/transport.js');
const denial=(code='ACCESS_DENIED',status=403)=>Object.assign(Error(code),{code,status});
const page=(id)=>({messages:[{id:'1',text:id}],prefs:{}});
const wait=()=>{let release;const promise=new Promise(resolve=>{release=resolve;});return {promise,release};};
async function fixture(t){
  const a=uuid(),b=uuid(),peer=uuid();
  const rooms=[{id:a,kind:'direct',peer:{id:peer}},{id:b,kind:'team'}];
  const f={a,b,peer,rooms,online:true,calls:[],verified:0,revoked:0,
    identity:{owner:uuid(),scope:uuid(),runtime:uuid(),cloudVersion:1,localVersion:1,verifiedAt:1000}};
  const store=Store.create({indexedDB:new IDBFactory(),now:()=>2000,uuid});
  const engine=Transport.create({identity:()=>f.identity,store,can:()=>true,crypto:webcrypto,
    isOnline:()=>f.online,channel:null,now:()=>2000,setTimeout:()=>1,clearTimeout:()=>{},
    onBindingRevoked:()=>f.revoked++,verifySession:async()=>{
      f.verified++;
      if(!f.stale)f.identity={...f.identity,verifiedAt:3000+f.verified};
    },remote:async(action,p,check)=>{
      check();f.calls.push(action);
      if(f.deny===action)throw f.error||denial();
      if(action==='chat.rooms')return f.roster?await f.roster():{rooms};
      if(action==='chat.feed')return f.feed?.(p)||page(p.roomId);
      if(action==='chat.asset')return f.asset;
      if(action==='chat.members')return {members:[]};
      if(action==='chat.call.history')return {history:[]};
      return {me:{id:'fixture'}};
    }});
  engine.start();t.after(()=>engine.dispose());
  const api=engine.view('chat.view');
  await api.request('chat.rooms');
  for(const roomId of [a,b])await api.request('chat.feed',{roomId});
  f.calls.length=0;
  return Object.assign(f,{engine,api});
}
test('revocation retires only the missing room, its drafts and queued sends, including delayed roster reads',async t=>{
  const f=await fixture(t),{api,a,b,rooms}=f;
  const old=wait(),started=wait();
  const jobs=[],events=[];
  api.subscribeRoomRemoval(id=>events.push(id));
  for(const roomId of [a,b]){
    await api.localComposer.put(roomId,null,uuid(),{kind:'edit',text:roomId,revision:'1',mentions:[]});
    f.online=false;
    jobs.push((await api.request('chat.send',{roomId,requestId:uuid(),text:roomId})).queueId);
  }
  f.online=true;
  f.roster=async()=>{started.release();await old.promise;return {rooms};};
  const pending=api.request('chat.rooms',{},{refresh:true});await started.promise;
  f.roster=()=>({rooms:[rooms[1]]});f.deny='chat.feed';
  await assert.rejects(api.request('chat.feed',{roomId:a},{refresh:true}),{code:'ROOM_ACCESS_CHANGED',roomId:a,status:403});
  assert.deepEqual(events,[a]);assert.equal(f.revoked,0);
  f.online=false;old.release();
  assert.deepEqual((await pending).rooms,[rooms[1]]);
  assert.deepEqual((await api.readCached('chat.rooms')).rooms,[rooms[1]]);
  assert.equal(await api.readCached('chat.feed',{roomId:a}),null);
  assert.equal((await api.readCached('chat.feed',{roomId:b})).messages[0].text,b);
  await assert.rejects(api.localComposer.get(a),{code:'ROOM_ACCESS_CHANGED'});
  assert.equal((await api.localComposer.get(b)).value.text,b);
  await assert.rejects(api.request('chat.send',{roomId:a,requestId:uuid(),text:'removed'}),{code:'ROOM_ACCESS_CHANGED'});
  const rows=await api.listOutbox();
  assert.deepEqual(jobs.map(id=>rows.find(row=>row.queueId===id)?.status),['quarantined','pending']);
});
test('feed denial wins over a conflicting roster, while other rooms remain available',async t=>{
  const f=await fixture(t);f.deny='chat.feed';
  await assert.rejects(f.api.request('chat.feed',{roomId:f.a},{refresh:true}),{code:'ROOM_ACCESS_CHANGED'});
  assert.deepEqual(f.calls,['chat.feed','chat.rooms']);
  assert.equal(await f.api.readCached('chat.feed',{roomId:f.a}),null);
  assert.equal((await f.api.readCached('chat.feed',{roomId:f.b})).messages[0].text,f.b);
});
for(const action of ['chat.presence','chat.members','chat.call.history','chat.asset','chat.info']){
  test(action+' denial with fresh membership does not disable the inbox or expose the denied data',async t=>{
    const f=await fixture(t),{a,b,api}=f;
    const stored=['chat.members','chat.call.history'].includes(action);
    if(stored)for(const roomId of [a,b])await api.request(action,{roomId});
    f.deny=action;
    await assert.rejects(api.request(action,{roomId:a,messageId:'1'},{refresh:true}),{code:'ACCESS_DENIED'});
    assert.equal(f.revoked,0);assert.equal(api.cacheAuthorized(),true);
    await api.request('chat.init');assert.equal(f.calls.at(-1),'chat.init');
    assert.equal((await api.readCached('chat.feed',{roomId:b})).messages[0].text,b);
    if(stored){
      assert.equal(await api.readCached(action,{roomId:a}),null);
      assert.ok(await api.readCached(action,{roomId:b}));
    }
    if(action==='chat.asset')assert.equal(await api.readCached('chat.feed',{roomId:a}),null);
    else assert.ok(await api.readCached('chat.feed',{roomId:a}));
  });
}
test('a direct peer avatar denial is scoped only to a verified direct peer',async t=>{
  const f=await fixture(t);f.deny='chat.asset';
  await assert.rejects(f.api.request('chat.asset',{targetId:f.peer,purpose:'profile'}),{code:'ACCESS_DENIED'});
  assert.equal(f.api.cacheAuthorized(),true);
  await assert.rejects(f.api.request('chat.asset',{targetId:uuid(),purpose:'profile'}),{code:'ACCESS_DENIED'});
  assert.equal(f.api.cacheAuthorized(),false);
});
test('avatar rejection retires avatar bytes and the outstanding grant without retiring downloaded messages',async t=>{
  const f=await fixture(t),{a,api,peer}=f;
  const id=uuid(),blob=new Blob(['fixture'],{type:'image/jpeg'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  f.asset={url:'https://fixture.invalid/'+id+'/'+digest,mime:blob.type,digest,expiresAt:new Date(62000).toISOString()};
  f.rooms[0].peer.avatar=id;
  const avatar={purpose:'profile',targetId:peer},params={roomId:a};
  const msg={roomId:a,id:'2',asset:{id:uuid(),kind:'image',bytes:blob.size}};
  f.feed=()=>({messages:[msg],prefs:{}});
  await api.request('chat.feed',params,{refresh:true});
  await api.request('chat.rooms',{},{refresh:true});
  await api.request('chat.asset',{roomId:a,messageId:msg.id});
  await api.localChatMedia.put(msg,params,blob);
  await api.request('chat.asset',avatar);await api.localChatAvatars.put(avatar,id,blob);
  assert.ok(await api.localChatAvatars.get(avatar,id));
  await api.request('chat.asset',avatar);
  f.deny='chat.asset';
  await assert.rejects(api.request('chat.asset',avatar),{code:'ACCESS_DENIED'});
  await api.localChatAvatars.put(avatar,id,blob);
  assert.equal(await api.localChatAvatars.get(avatar,id),null);
  assert.ok(await api.localChatMedia.get(msg,params));
});
test('only current chat views receive a removal from another scoped reader, with unsubscribe and disposal',async t=>{
  const f=await fixture(t),{engine,api,a}=f;
  const events=[];
  assert.equal(engine.view('gallery.view').subscribeRoomRemoval,undefined);
  api.subscribeRoomRemoval(()=>{throw Error('test listener');});
  api.subscribeRoomRemoval(id=>events.push(id));
  api.subscribeRoomRemoval(()=>events.push('unsubscribed'))();
  const gone=engine.view('chat.view');gone.subscribeRoomRemoval(()=>events.push('closed'));gone.dispose();
  f.roster=()=>({rooms:[f.rooms[1]]});f.deny='chat.presence';
  await assert.rejects(engine.view('chat.view').request('chat.presence',{roomId:a}),{code:'ROOM_ACCESS_CHANGED',roomId:a});
  assert.deepEqual(events,[a]);
});
test('late verification cannot affect another account, even if an ID is reused',async t=>{
  const f=await fixture(t),started=wait(),release=wait(),events=[];
  f.deny='chat.presence';f.roster=async()=>{started.release();await release.promise;return {rooms:[]};};
  const pending=f.api.request('chat.presence',{roomId:f.a});await started.promise;
  f.identity={...f.identity,owner:uuid(),scope:uuid(),runtime:uuid()};f.engine.update();
  const next=f.engine.view('chat.view');next.subscribeRoomRemoval(id=>events.push(id));f.roster=null;
  await next.request('chat.rooms');release.release();
  await assert.rejects(pending);assert.deepEqual(events,[]);assert.equal(f.revoked,0);
  assert.equal(next.cacheAuthorized(),true);assert.deepEqual((await next.readCached('chat.rooms')).rooms,f.rooms);
});
test('no stale, partial, malformed or unavailable roster can authorize a scoped recovery',async t=>{
  for(const roster of [()=>null,()=>({rooms:[{}]}),()=>({rooms:[],more:true}),()=>({rooms:[],_delta:true}),
    ()=>({rooms:[],_sync:{source:'device',stale:false}}),()=>({rooms:[],_sync:{source:'server',stale:true}}),
    ()=>{throw denial('NETWORK',0);}]){
    const f=await fixture(t);f.deny='chat.feed';f.roster=roster;
    await assert.rejects(f.api.request('chat.feed',{roomId:f.a},{refresh:true}),{code:'ACCESS_DENIED'});
    assert.equal(f.revoked,1);
    await assert.rejects(f.api.request('chat.init'),{code:'ACCESS_REVALIDATION_REQUIRED'});
  }
});
test('session, app, privacy and write failures cannot be converted to room failures',async t=>{
  for(const [action,error,extra] of [['chat.feed',denial('AUTH_REQUIRED',401)],['chat.feed',denial('APP_ACCESS_DENIED')],
    ['chat.presence',denial(),{enabled:true}],['chat.draft',denial()],['chat.send',denial(),{requestId:uuid(),text:'denied'}]]){
    const f=await fixture(t);f.deny=action;f.error=error;
    await assert.rejects(f.api.request(action,{roomId:f.a,...extra},{refresh:true}));
    assert.equal(f.calls.includes('chat.rooms'),false);
    assert.equal(f.api.cacheAuthorized(),false,action);
  }
});
test('manual chat revalidation requires online server confirmation, coalesces calls, does not replay commands',async t=>{
  const f=await fixture(t),{api}=f;
  assert.equal(f.engine.view('gallery.view').revalidateAccess,undefined);
  await api.revalidateAccess();assert.equal(f.verified,0);
  f.deny='chat.rooms';await assert.rejects(api.request('chat.rooms',{},{refresh:true}));
  f.online=false;await assert.rejects(api.revalidateAccess(),{code:'NETWORK'});assert.equal(f.verified,0);
  f.online=true;f.stale=true;
  await assert.rejects(api.revalidateAccess(),{code:'ACCESS_REVALIDATION_REQUIRED'});
  f.stale=false;f.calls.length=0;
  await Promise.all([api.revalidateAccess(),api.revalidateAccess()]);
  assert.equal(f.verified,2);assert.deepEqual(f.calls,[]);assert.equal(api.cacheAuthorized(),true);
  await api.request('chat.init');assert.deepEqual(f.calls,['chat.init']);
});
