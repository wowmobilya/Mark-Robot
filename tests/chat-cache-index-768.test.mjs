import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {IDBFactory,IDBKeyRange,IDBObjectStore} from 'fake-indexeddb';
import Store from '../modules/platform/offline/store.js';

const partBytes=4*1024*1024;
async function fixture(sent=false){
  const clock={ms:1000};
  const db=Store.create({indexedDB:new IDBFactory(),IDBKeyRange,now:()=>clock.ms});
  const b=await db.bind({owner:'owner',scope:'company/session',verifiedAt:1000,localVersion:1,cloudVersion:1});
  const roomId=randomUUID(),asset=randomUUID(),base=Store.key(b.owner,'chat-media',roomId,'45',asset);
  const message={id:'45',roomId,asset:{id:asset}};
  const budget=16*1024*1024;
  if(sent){
    const commandKey=randomUUID(),file=new Blob([new Uint8Array(2*partBytes),'end']);
    const transfer=await db.stageChatFile(b,roomId,file);
    const draft={action:'chat.sendFile',origin:'chat.view',required:['chat.view','chat.edit'],family:'chat',rooms:[roomId],
      commandKey,fileName:'test.mp4',fingerprint:'fingerprint',bytes:360};
    const fields={requestId:commandKey,roomId,mime:'video/mp4',name:draft.fileName,text:''};
    await db.enqueue(b,draft,{fields,transfer},4096);
    const {row}=await db.claim(b,60000);
    await db.settle(b,row,{status:'posted',result:message},undefined,{id:base,budget});
  }
  const version=await db.version(b,'chat');
  const page={id:'feed',roomId,kind:'page',family:'chat',action:'chat.feed',bytes:512};
  assert.equal(await db.writeCache(b,page,{messages:[message]},{version,budget}),'stored');
  const {row}=await db.read(b,page.id,'chat');
  const source={id:row.id,contentStamp:row.stamp,version};
  const probe=(start,count,guard,feed=source,id=base)=>db.inspectChatParts(b,id,start,count,guard,feed);
  async function save(index,size,overhead=512,id=base,limit=budget){
    const record={id:Store.key(id,'part',index),roomId,kind:'blob',family:'chat',largeChatPart:true,bytes:size+overhead};
    let stored;
    assert.equal(await db.writeCache(b,record,{blob:new Blob([new Uint8Array(size)])},
      {budget:limit,version,source,onStored:item=>{stored=item;}}),'stored');
    return stored;
  }
  const disk=await db.open();
  function raw(name,method,...args){
    return new Promise((resolve,reject)=>{
      const tx=disk.transaction(name,'readwrite');
      const req=tx.objectStore(name)[method](...args);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  return {db,b,roomId,base,source,probe,save,raw,page,clock};
}

function monitor(t){
  const calls=[];
  for(const action of ['get','count','getAll','getAllKeys','openCursor']){
    const original=IDBObjectStore.prototype[action];
    t.mock.method(IDBObjectStore.prototype,action,function(...args){
      calls.push([this.name,action]);
      return original.apply(this,args);
    });
  }
  return calls;
}

test('bounded cache preflight checks only keys for occupied slots, including legacy and edited media',async t=>{
  const {base,source,probe,save,raw}=await fixture();
  const legacy=await save(31,23);
  delete legacy.partSize;
  await raw('cache','put',legacy);
  const missing=await save(6,12);
  await raw('content','delete',missing.id);
  await save(8,16,700);
  const edited=Store.key(...JSON.parse(base),'2026-12-19T01:00:00Z');
  await save(8,5,512,edited);
  const calls=monitor(t);
  const sizes=Array(32).fill(0);sizes[31]=23;sizes[8]=16;
  assert.deepEqual(await probe(0,32),{sizes});
  assert.equal(calls.filter(([store])=>store==='cache').length,34);
  assert.deepEqual(await probe(8,2,undefined,source,edited),{sizes:[5,0]});
  assert.deepEqual(await probe(2**31-1,1),{sizes:[0]});
  assert.deepEqual(calls.filter(([store])=>store==='content'||store==='payload'),Array(4).fill(['content','count']));
  assert.ok(calls.every(([,action])=>action==='get'||action==='count'));
  const before=calls.length;
  for(const [start,count] of [[-1,1],[0,0],[0,33],[1,1.5],[2**31-1,2],[NaN,1]]){
    await assert.rejects(probe(start,count),{code:'INVALID_MEDIA'});
  }
  assert.equal(calls.length,before);
});

test('preflight respects current feed, binding, cancellation and cache identity',async()=>{
  const {db,b,base,source,probe,save,raw,page}=await fixture();
  const row=await save(0,15);
  for(const patch of [{roomId:randomUUID()},{owner:'other'},{seal:randomUUID()},{largeChatPart:false},{partSize:0}]){
    await raw('cache','put',{...row,...patch});
    assert.deepEqual(await probe(0,1),{sizes:[0]});
  }
  await raw('cache','put',row);
  const denied={sourceChanged:true};
  assert.deepEqual(await probe(0,1,undefined,null),denied);
  assert.deepEqual(await probe(0,1,undefined,source,base.replace('owner','other')),denied);
  assert.deepEqual(await probe(0,1,undefined,source,base.replace(row.roomId,randomUUID())),denied);
  await assert.rejects(db.inspectChatParts({...b,seal:randomUUID()},base,0,1,undefined,source),{code:'SCOPE_CHANGED'});
  let checks=0;
  await assert.rejects(probe(0,1,()=>{if(++checks===3)throw Store.failure('ACCESS_DENIED');}),{code:'ACCESS_DENIED'});
  const update={version:source.version,previous:source.contentStamp,budget:1024};
  const original=await db.read(b,page.id,'chat');
  assert.equal(await db.writeCache(b,page,original.value,{...update,unchanged:true}),'stored');
  assert.deepEqual(await probe(0,1),{sizes:[15]});
  const next=await db.read(b,page.id,'chat');
  assert.equal(await db.writeCache(b,page,{messages:[]},{...update,previous:next.row.stamp}),'stored');
  assert.deepEqual(await probe(0,1),denied);
});

test('an export can revalidate the current feed and account without opening ciphertext',async t=>{
  const {db,b,roomId,source,raw}=await fixture();
  const calls=monitor(t);
  assert.equal(await db.assertChatPage(b,source,roomId),true);
  assert.deepEqual(calls,[['bindings','get'],['cache','get']]);
  assert.equal(await db.assertChatPage(b,source,randomUUID()),false);
  assert.equal(await db.assertChatPage(b,null,roomId),false);
  assert.equal(await db.assertChatPage(b,source,null),false);
  assert.equal(await db.assertChatPage(b,{...source,contentStamp:randomUUID()},roomId),false);
  await assert.rejects(db.assertChatPage({...b,seal:randomUUID()},source,roomId),{code:'SCOPE_CHANGED'});
  await assert.rejects(db.assertChatPage(b,source,roomId,()=>{throw Store.failure('ACCESS_DENIED');}),{code:'ACCESS_DENIED'});
  await raw('cache','delete',source.id);
  assert.equal(await db.assertChatPage(b,source,roomId),false);
});

test('a missing downloaded part can be stored again and read offline without touching unrelated rows',async()=>{
  const {db,b,base,source,probe,save,raw}=await fixture();
  const sibling=await save(0,21),orphan=await save(1,15);
  const read=feed=>db.read(b,Store.key(base,'part',1),'chat',undefined,feed);
  await raw('content','delete',orphan.id);
  assert.deepEqual(await probe(0,2),{sizes:[21,0]});
  assert.equal((await read({...source,contentStamp:randomUUID()})).sourceChanged,true);
  assert.deepEqual(await raw('cache','get',orphan.id),orphan);
  await raw('cache','put',{...orphan,owner:'other'});
  await read(source);
  assert.equal((await raw('cache','get',orphan.id)).owner,'other');
  await raw('cache','put',orphan);
  assert.equal((await read(source)).value,undefined);
  assert.equal(await raw('cache','get',orphan.id),undefined);
  assert.equal(await raw('bindings','get',['large-chat-cache-bytes']),undefined);
  assert.equal(await db.cacheUsage(true),sibling.bytes);
  const repaired=await save(1,15);
  assert.notEqual(repaired.stamp,orphan.stamp);
  assert.equal((await raw('bindings','get',['large-chat-cache-bytes'])).bytes,sibling.bytes+repaired.bytes);
  assert.deepEqual(await probe(0,2),{sizes:[21,15]});
  assert.deepEqual(await (await read(source)).value.blob.bytes(),new Uint8Array(15));
  assert.deepEqual(await raw('cache','get',sibling.id),sibling);
});

test('only present parts refresh after 30 seconds and survive eviction before older inactive entries',async()=>{
  const {probe,save,raw,clock,base}=await fixture();
  const active=await save(1,8),missing=await save(2,8);
  await raw('content','delete',missing.id);
  clock.ms+=1000;
  const inactive=await save(3,8);
  clock.ms+=29000;
  await probe(1,2);
  assert.deepEqual(await raw('cache','get',active.id),active);
  clock.ms++;
  assert.deepEqual(await probe(1,2),{sizes:[8,0]});
  assert.deepEqual(await raw('cache','get',active.id),{...active,touched:clock.ms});
  assert.deepEqual(await raw('cache','get',missing.id),missing);
  await save(0,8,512,base,2*active.bytes);
  assert.equal(await raw('cache','get',inactive.id),undefined);
  assert.deepEqual(await probe(0,4),{sizes:[8,8,0,0]});
});

test('sent cache authenticates the manifest and checks actual staged keys without reading payloads',async t=>{
  const {db,b,base,source,probe,raw,save,clock}=await fixture(true);
  const manifest=(await raw('cache','getAll')).find(row=>row.sentStage);
  const second=(await raw('payload','getAllKeys')).find(id=>id.at(-1)===1);
  await raw('payload','delete',second);
  clock.ms+=30001;
  assert.deepEqual(await probe(1,1),{sizes:[0]});
  assert.equal((await db.read(b,Store.key(base,'part',1),'chat',undefined,source)).value,undefined);
  assert.deepEqual(await raw('cache','get',manifest.id),manifest);
  const calls=monitor(t);
  assert.deepEqual(await probe(0,4),{sizes:[partBytes,0,3,0]});
  assert.deepEqual(calls.filter(([store])=>store==='payload'||store==='content'),Array(3).fill(['payload','count']));
  assert.deepEqual(await raw('cache','get',manifest.id),{...manifest,touched:clock.ms});
  await save(1,9);
  assert.deepEqual(await probe(1,2),{sizes:[9,3]});
  await raw('cache','put',{...manifest,proof:'damaged'});
  const before=calls.length;
  await assert.rejects(probe(0,3),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  assert.ok(!calls.slice(before).some(([store])=>store==='payload'));
});

test('sent preflight rechecks the manifest after asynchronous proof verification',async t=>{
  const {probe,raw}=await fixture(true);
  const manifest=(await raw('cache','getAll')).find(row=>row.sentStage);
  const original=crypto.subtle.sign;
  t.mock.method(crypto.subtle,'sign',async function(...args){
    const result=await original.apply(this,args);
    if(JSON.parse(new TextDecoder().decode(args[2]))[0]==='sent-stage'){
      await raw('cache','put',{...manifest,stamp:randomUUID()});
    }
    return result;
  });
  assert.deepEqual(await probe(0,3),{sourceChanged:true});
});
