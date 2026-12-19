import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {webcrypto,randomUUID,createHash} from 'node:crypto';
import {IDBFactory} from 'fake-indexeddb';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';
const require=createRequire(import.meta.url);
const Store=require('../modules/platform/offline/store.js'),Transport=require('../modules/platform/offline/transport.js');
const MiB=1024*1024,chunk=4*MiB;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const net=()=>Object.assign(new Error('NETWORK'),{code:'NETWORK',status:0});
function fixture(opt={}){
  const actor={userId:randomUUID(),sessionId:randomUUID()},roomId=randomUUID(),workspace=randomUUID(),id=randomUUID();
  const key=()=>({owner:'test.'+actor.userId,scope:'a',runtime:'runtime-a',cloudVersion:2,localVersion:1,verifiedAt:1});
  const factory=new IDBFactory(),sent=new Map(),stored=new Map(),accepted=[],puts=[],opens=[],initiated=[];
  let time=10000,online=false,visible=true,meta,lost=true,lostPost=true,corrupt=false,blocked=false,deleted=false;
  const progress=()=>({id,next:accepted.length,ready:meta&&accepted.length===Math.ceil(meta.bytes/chunk)});
  const storage={put:async(path,data,type)=>{assert.equal(type,'application/octet-stream');assert(data.length<=chunk);stored.set(path,data);},
    sign:async path=>'https://media.invalid/'+path};
  const moduleRpc=async(rpc,action,p)=>{
    assert.equal(p.roomId,roomId);assert.equal(p.userId,actor.userId);assert.equal(p.sessionId,actor.sessionId);
    if(rpc==='wow_chat_parts_service'&&action==='send'){
      assert.equal(action,'send');assert(progress().ready);assert.equal(p.assetId,id);assert.equal(p.requestId,meta.requestId);
      assert.equal(p.text,'تعليق');assert.equal(p.messageId,'7');
      if(!sent.has(p.requestId))sent.set(p.requestId,{id:'103'});
      if(lostPost){lostPost=false;throw net();}
      return {...sent.get(p.requestId),...(opt.keep?{keepAssetId:id}:{})};
    }
    assert.equal(rpc,'wow_chat_parts_service');
    if(action==='begin'){
      if(meta)assert.deepEqual(p,meta);
      meta=p;initiated.push(progress().next);return progress();
    }
    if(action==='open'){
      assert.equal(p.messageId,'103');const ref=accepted[p.index];opens.push(p.index);
      return {...ref,id,ttl:60};
    }
    const path=['chat',workspace,actor.userId,id,p.digest].join('/');
    assert.equal(p.assetId,id);assert.equal(p.index,accepted.length);
    if(action==='prepare')return {...meta,...progress(),path,stored:false,present:stored.has(path),totalBytes:meta.bytes};
    assert.equal(action,'commit');assert.equal(p.digest,sha(stored.get(path)));assert.equal(p.bytes,stored.get(path).length);
    accepted.push({path,digest:p.digest,bytes:p.bytes});
    if(lost){lost=false;throw net();}
    if(progress().ready)assert.equal(sha(Buffer.concat(accepted.map(a=>Buffer.from(a.digest,'hex')))),meta.digest);
    return progress();
  };
  const actions=createChatActions({storage,moduleRpc});
  const remote=async(action,body,guard)=>{
    guard();if(!online)throw net();
    if(action==='chat.feed')return {messages:deleted?[]:[message()],more:false,prefs:{},typing:[]};
    if(action==='chat.parts.put'){puts.push(body.index);await opt.waitPart?.();}
    if(action==='chat.send'&&!body.assetId){opt.text?.(body.text);return {id:'104'};}
    if(action==='chat.parts.open'&&blocked)throw Object.assign(new Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});
    return actions[action]({actor,body});
  };
  function message(){return {roomId,id:'103',text:'تعليق',seenBy:opt.seen||0,asset:{id,multipart:true,kind:meta.kind,name:meta.name,bytes:meta.bytes,mime:meta.mime}};}
  function restart(){
    const db=Store.create({indexedDB:factory,now:()=>time,crypto:webcrypto,uuid:randomUUID});
    const engine=Transport.create({identity:key,can:()=>true,remote,store:db,crypto:webcrypto,storageManager:{estimate:async()=>({quota:512*MiB,usage:opt.low?511*MiB:80*MiB})},
      channel:null,now:()=>time,random:()=>0.5,isOnline:()=>online,isVisible:()=>visible,setTimeout:()=>1,clearTimeout:()=>{},
      downloadPart:async h=>{
        await opt.onDownload?.();
        const object=stored.get(new URL(h.url).pathname.slice(1));
        return new Blob([corrupt?new Uint8Array(object.length):object]);
      }});
    engine.start();return {engine,api:engine.view('chat.view'),db};
  }
  function body(){
    const sample=Buffer.alloc(chunk*3+9,32);sample.write('%PDF-1.7');sample[chunk+9]=42;sample[chunk*2+77]=43;sample.write('%%EOF',sample.length-8);
    return {roomId,requestId:randomUUID(),name:'Large.pdf',mime:'application/pdf',text:'تعليق',replyId:'7',
      largeFile:new File([sample],'Large.pdf',{type:'application/pdf'})};
  }
  return {roomId,restart,body,puts,opens,initiated,sent,actions,actor,message,advance:()=>time+=120000,
    online:v=>online=v,hide:v=>visible=!v,corrupt:v=>corrupt=v,block:v=>blocked=v,remove:()=>deleted=true};
}
test('offline encrypted attachment survives restart, resumes after lost part/post and reopens after interrupted download',async t=>{
  const f=fixture(),body=f.body(),p={roomId:f.roomId},start=f.restart();
  const receipt=await start.api.request('chat.sendFile',body,{localMediaReceipt:true});
  assert.equal(receipt.queued,true);assert.deepEqual(f.puts,[]);assert.equal((await start.api.listOutbox()).length,1);
  const duplicate=await start.api.request('chat.sendFile',body,{localMediaReceipt:true});
  assert.equal(duplicate.queueId,receipt.queueId);start.engine.dispose();
  f.online(true);const run=f.restart();
  await run.engine.run();assert.deepEqual(f.puts,[0]);assert.equal(f.sent.size,0);
  f.advance();await run.engine.run();assert.deepEqual(f.puts,[0,1,2,3]);assert.equal(f.sent.size,1);
  f.advance();await run.engine.run();assert.deepEqual(f.initiated,[0,1,4]);assert.equal(f.sent.size,1);
  assert.deepEqual(await run.api.listOutbox(),[]);assert.deepEqual(f.puts,[0,1,2,3]);
  const m=(await run.api.request('chat.feed',p)).messages[0];assert.equal(m.asset.kind,'pdf');
  const ctrl=new AbortController();
  await assert.rejects(run.api.localChatMedia.openLarge(m,p,{signal:ctrl.signal,onProgress:()=>ctrl.abort()}),{name:'AbortError'});
  assert.deepEqual(f.opens,[0]);run.engine.dispose();
  const resume=f.restart();
  const copy=await resume.api.localChatMedia.openLarge(m,p);
  assert.deepEqual(f.opens,[0,1,2,3]);assert.equal(copy.type,body.mime);
  assert.equal(sha(new Uint8Array(await copy.arrayBuffer())),sha(new Uint8Array(await body.largeFile.arrayBuffer())));
  resume.engine.dispose();f.online(false);const offline=f.restart();
  assert.equal((await offline.api.localChatMedia.openLarge(m,p)).size,body.largeFile.size);
  assert.deepEqual(f.opens,[0,1,2,3]);
  await assert.rejects(offline.api.localChatMedia.openLarge({...m,expiresAt:new Date(1).toISOString()},p));
  await assert.rejects(offline.api.localChatMedia.openLarge({...m,roomId:randomUUID()},p));
  f.online(true);f.remove();f.advance();
  await offline.api.request('chat.feed',p,{refresh:true});f.online(false);
  await assert.rejects(offline.api.localChatMedia.openLarge(m,p));
  t.diagnostic(JSON.stringify({bytes:copy.size,resumed:f.initiated,uploaded:f.puts,downloads:f.opens,messages:f.sent.size}));
  offline.engine.dispose();
});
test('an altered chunk fails verification, revoked access cannot reuse a partial download',async()=>{
  const f=fixture(),body=f.body(),p={roomId:f.roomId},run=f.restart();
  await run.api.request('chat.sendFile',body,{localMediaReceipt:true});f.online(true);
  for(let i=0;i<3;i++){f.advance();await run.engine.run();}
  const m=(await run.api.request('chat.feed',p)).messages[0];
  f.corrupt(true);await assert.rejects(run.api.localChatMedia.openLarge(m,p),e=>e.code==='INVALID_MEDIA');f.corrupt(false);
  f.block(true);await assert.rejects(run.api.localChatMedia.openLarge(m,p),e=>e.code==='ACCESS_DENIED');
  assert.deepEqual(f.opens,[0]);run.engine.dispose();
});
test('part routes reject malformed samples, invalid indices and paths without publishing',async()=>{
  const f=fixture(),b=f.body(),actor=f.actor;
  await assert.rejects(f.actions['chat.parts.begin']({actor,body:{...b,bytes:10*MiB,digest:'0'.repeat(64),head:'AAAA',tail:'AAAA'}}));
  await assert.rejects(f.actions['chat.parts.open']({actor,body:{roomId:f.roomId,messageId:'-1',index:0}}));
  await assert.rejects(f.actions['chat.parts.put']({actor,body:{roomId:f.roomId,assetId:randomUUID(),index:-1,data:'AA=='}}));
  assert.equal(f.sent.size,0);
});

test('while a file upload is waiting, plain chat text can be delivered independently',async()=>{
  let release,arrive;
  const barrier=new Promise(r=>release=r),started=new Promise(r=>arrive=r),seen=[];
  const f=fixture({waitPart:()=>{arrive();return barrier;},text:t=>seen.push(t)}),run=f.restart();
  await run.api.request('chat.sendFile',f.body(),{localMediaReceipt:true});f.online(true);
  const uploading=run.engine.run();
  try{
    await started;
    await run.api.request('chat.send',{roomId:f.roomId,requestId:randomUUID(),text:'hello'},{localTextReceipt:true});
    await run.engine.run();
    assert.deepEqual(seen,['hello']);assert.equal(f.sent.size,0);
  }finally{release();await uploading;run.engine.dispose();}
});
async function posted(opt){
  const f=fixture(opt),body=f.body(),p={roomId:f.roomId},run=f.restart();
  await run.api.request('chat.sendFile',body,{localMediaReceipt:true});f.online(true);
  for(let i=0;i<3;i++){f.advance();await run.engine.run();}
  const m=(await run.api.request('chat.feed',p)).messages[0];
  return {f,body,p,run,m};
}
test('storage pressure warns and opens online without claiming the file was saved',async()=>{
  const opt={}, {f,body,p,run,m}=await posted(opt);
  opt.low=true;
  let warned=0;
  assert.equal((await run.api.localChatMedia.openLarge(m,p,{onNotSaved:()=>warned++})).size,body.largeFile.size);
  assert.equal(warned,1);
  f.online(false);await assert.rejects(run.api.localChatMedia.openLarge(m,p),{code:'OFFLINE_NOT_CACHED'});
  run.engine.dispose();
});
test('cancel and immediate reopen while a read receipt refreshes the feed',async()=>{
  const opt={}, {f,body,p,run,m}=await posted(opt);
  opt.onDownload=async()=>{delete opt.onDownload;opt.seen=1;f.advance();await run.api.request('chat.feed',p,{refresh:true});};
  const ctrl=new AbortController();
  const first=run.api.localChatMedia.openLarge(m,p,{signal:ctrl.signal});
  ctrl.abort();
  const retry=run.api.localChatMedia.openLarge(m,p);
  await assert.rejects(first,{name:'AbortError'});
  assert.equal((await retry).size,body.largeFile.size);run.engine.dispose();
});
test('confirmed non-disappearing outgoing file opens from its own encrypted parts after a restart',async()=>{
  const {f,body,p,run,m}=await posted({keep:true});
  run.engine.dispose();f.online(false);const again=f.restart();
  const local=await again.api.localChatMedia.openLarge(m,p);
  assert.equal(sha(new Uint8Array(await local.arrayBuffer())),sha(new Uint8Array(await body.largeFile.arrayBuffer())));
  assert.deepEqual(f.opens,[]);again.engine.dispose();
});

test('export verifies each pull, including deletion mid-part, overlapping reads and abort',async t=>{
  const {f,p,run,m}=await posted({keep:true});
  t.after(()=>run.engine.dispose());
  f.online(false);
  const api=run.api.localChatMedia, source=await api.prepareLargeExport(m,p);
  assert.equal(source.size,m.asset.bytes);
  assert.equal(await api.prepareLargeExport({...m,expiresAt:new Date(Date.now()+10000).toISOString()},p),null);
  const a=new AbortController(),b=new AbortController(),n=262144;
  for(const [i,j] of [[1,n],[0,0],[0,n+1],[-1,1]])await assert.rejects(source.read(i,j,a.signal),{code:'INVALID_REQUEST'});
  const read=source.read(0,n,a.signal);
  await assert.rejects(source.read(0,n,a.signal),{code:'INVALID_REQUEST'});
  assert.equal((await read).size,n);
  await assert.rejects(source.read(n,n,b.signal),{code:'INVALID_REQUEST'});
  a.abort();await assert.rejects(source.read(n,n,a.signal),{name:'AbortError'});
  assert.equal((await source.read(0,n,b.signal)).size,n);
  f.online(true);f.advance();await run.api.request('chat.feed',p,{refresh:true});
  assert.equal((await source.read(n,n,b.signal)).size,n);
  f.remove();f.advance();await run.api.request('chat.feed',p,{refresh:true});f.online(false);
  await assert.rejects(source.read(2*n,n,b.signal),{code:'ACCESS_DENIED'});
  assert.deepEqual(f.opens,[]);
});

test('low space resume keeps the whole transfer, including cached middle parts',async t=>{
  const opt={}, {f,p,run,m}=await posted(opt),api=run.api.localChatMedia,ctrl=new AbortController();
  t.after(()=>run.engine.dispose());
  await assert.rejects(api.cacheLarge(m,p,{signal:ctrl.signal,onProgress:x=>{if(x>=3*chunk)ctrl.abort();}}),{name:'AbortError'});
  const db=await run.db.open();
  function all(name){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(name,'readonly'),q=tx.objectStore(name).getAll();
      tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error);
    });
  }
  const page=(await all('cache')).find(r=>r.action==='chat.feed');
  const b=(await all('bindings')).find(r=>r.owner===page.owner);
  const source={id:page.id,contentStamp:page.contentStamp||page.stamp,version:page.version};
  const base=Store.key(b.owner,'chat-media',p.roomId,m.id,m.asset.id);
  f.advance();
  assert.equal(await run.db.writeCache(b,{id:Store.key('unrelated','part',0),roomId:p.roomId,
    kind:'blob',family:'chat',largeChatPart:true,bytes:1536},{blob:new Blob([new Uint8Array(1024)])},
    {budget:40*MiB,version:source.version,source}),'stored');
  f.advance();await run.db.read(b,Store.key(base,'part',0),'chat',undefined,source);
  f.advance();opt.low=true;
  assert.equal(await api.cacheLarge(m,p),true);f.online(false);
  assert.equal((await api.openLarge(m,p)).size,m.asset.bytes);assert.deepEqual(f.opens,[0,1,2,3]);
});
