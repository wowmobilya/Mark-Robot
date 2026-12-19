import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {IDBFactory,IDBKeyRange,IDBObjectStore} from 'fake-indexeddb';

const require=createRequire(import.meta.url);
const Store=require('../modules/platform/offline/store.js');
const part=4*1024*1024;
function fixture(){
  const indexedDB=new IDBFactory(),roomId=randomUUID(),clock={ms:1000};
  const identity={owner:'owner-a',scope:'company-a/session-a',verifiedAt:clock.ms,localVersion:1,cloudVersion:1};
  const store=()=>Store.create({indexedDB,IDBKeyRange,now:()=>clock.ms});
  const db=store(),commandKey=randomUUID();
  const draft={action:'chat.sendFile',origin:'chat.view',required:['chat.view','chat.edit'],family:'chat',rooms:[roomId],
    commandKey,fileName:'private-test.mp4',fingerprint:'caption-fingerprint',bytes:360};
  const fields={requestId:commandKey,roomId,mime:'video/mp4',name:draft.fileName,text:'private example'};
  return {store,db,roomId,clock,identity,draft,fields,
    stage:(b,file=media(),guard,progress)=>db.stageChatFile(b,roomId,file,guard,progress),
    post:(b,transfer)=>db.enqueue(b,draft,{fields,transfer},4096)};
}
function media(){
  const file=new Blob([new Uint8Array(part).fill(37),new Uint8Array(part).fill(49),'tail'],{type:'video/mp4'});
  file.arrayBuffer=()=>assert.fail('whole-file arrayBuffer');
  return file;
}
async function inspect(db,name='payload',method='getAllKeys'){
  const disk=await db.open();
  return new Promise((resolve,reject)=>{
    const r=disk.transaction(name).objectStore(name)[method]();
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
async function change(db,fn){
  const disk=await db.open();
  return new Promise((resolve,reject)=>{
    const t=disk.transaction('payload','readwrite');
    t.oncomplete=resolve;t.onabort=()=>reject(t.error);
    fn(t.objectStore('payload'));
  });
}

test('sealed chat upload retains stable ordered part hashes, restarts, renews lease and atomically retires bytes',async()=>{
  const h=fixture(),b=await h.db.bind(h.identity),file=media(),progress=[];
  const transfer=await h.stage(b,file,undefined,(n,size)=>progress.push([n,size]));
  assert.deepEqual(progress,[part,part*2,file.size].map(n=>[n,file.size]));
  const tree=createHash('sha256');
  for(let n=0;n<file.size;n+=part)tree.update(createHash('sha256').update(await file.slice(n,n+part).bytes()).digest());
  assert.equal(transfer.digest,tree.digest('hex'));
  assert.deepEqual(await h.db.list(b),[]);
  const job=await h.post(b,transfer);
  assert.equal(job.status,'pending');
  await h.db.dropChatStage(b,transfer.id);
  const staged=await inspect(h.db,'payload','getAll');
  assert.equal(staged.length,4);
  assert(staged.every(row=>row.value.ciphertext instanceof ArrayBuffer&&row.value.iv.length===12));
  assert.doesNotMatch(JSON.stringify([staged,await inspect(h.db,'jobs','getAll'),await inspect(h.db,'bindings','getAll')]),/private example|private-test|tail/);
  assert(!JSON.stringify(job).includes(transfer.digest));
  (await h.db.open()).close();
  const restored=h.store(),binding=await restored.bind(h.identity);
  const {row,payload}=await restored.claim(binding,60000);
  assert.deepEqual(payload.transfer,transfer);
  assert.equal(payload.blob,undefined);
  await assert.rejects(restored.draftChatBlob(binding,row.id),{code:'DRAFT_UNAVAILABLE'});
  const other=h.store(),otherBinding=await other.bind(h.identity);
  for(const i of [1,2,0]){
    h.clock.ms+=42000;
    const blob=await restored.readChatPart(binding,row,i,60000);
    assert.equal(blob.size,Math.min(part,file.size-part*i));
    assert.deepEqual(await blob.slice(0,4).bytes(),await file.slice(i*part,i*part+4).bytes());
    assert.equal((await other.claim(otherBinding,60000)).due,h.clock.ms+60000);
  }
  await assert.rejects(restored.readChatPart(binding,row,3,60000),{code:'DEVICE_DRAFT_DAMAGED'});
  h.clock.ms+=61000;
  await assert.rejects(restored.readChatPart(binding,row,0,60000),{code:'LEASE_LOST'});
  const next=await other.claim(otherBinding,60000);
  await assert.rejects(restored.readChatPart(binding,row,0,60000),{code:'LEASE_LOST'});
  assert.equal(await restored.settle(binding,row,{status:'posted'}),null);
  assert.equal((await inspect(other)).length,4);
  await other.settle(otherBinding,next.row,{status:'posted',result:{id:'45'}});
  assert.equal((await restored.job(binding,job.id)).status,'posted');
  assert.deepEqual(await inspect(restored),[]);
});

test('repeated admission does not replace an existing upload, change rooms, or admit an unsealed stage',async()=>{
  const h=fixture(),b=await h.db.bind(h.identity);
  const first=await h.stage(b),second=await h.stage(b);
  assert.notEqual(first.id,second.id);assert.equal(first.digest,second.digest);
  await assert.rejects(h.post(b,{...first,bytes:first.bytes-1}),{code:'DRAFT_UNAVAILABLE'});
  const other=randomUUID();
  await assert.rejects(h.db.enqueue(b,{...h.draft,rooms:[other]},{fields:{...h.fields,roomId:other},transfer:first},4096),{code:'DRAFT_UNAVAILABLE'});
  const [a,c]=await Promise.all([h.post(b,first),h.post(b,second)]);
  assert.equal(a.id,c.id);
  await h.db.dropChatStage(b,first.id);await h.db.dropChatStage(b,second.id);
  assert.equal((await inspect(h.db)).length,4);
  const {row}=await h.db.claim(b,60000);
  await h.db.settle(b,row,{status:'failed',errorCode:'INVALID_STORAGE_QUOTA'});
  const blob=await h.db.draftChatBlob(b,a.id);
  assert.equal(blob.size,first.bytes);assert.equal(blob.type,h.fields.mime);
  assert.equal(await blob.slice(-4).text(),'tail');
  await h.db.discard(b,a.id);
  assert.deepEqual(await inspect(h.db),[]);
  assert.deepEqual(await h.db.list(b),[]);
  await assert.rejects(h.post(b,first),{code:'DRAFT_UNAVAILABLE'});
});

test('cancel, disk-full and abandoned pre-admission stages leave no half-admitted message',async()=>{
  const h=fixture(),b=await h.db.bind(h.identity);
  let cancelled=false;
  const guard=()=>{if(cancelled)throw Store.failure('SCOPE_CHANGED',401);};
  await assert.rejects(h.stage(b,media(),guard,()=>{cancelled=true;}),{code:'SCOPE_CHANGED'});
  assert.deepEqual(await inspect(h.db),[]);
  const add=IDBObjectStore.prototype.add;
  try{
    IDBObjectStore.prototype.add=function(item,...args){
      if(this.name==='payload'&&item.id.at(-1)===1)throw new DOMException('disk full','QuotaExceededError');
      return add.call(this,item,...args);
    };
    await assert.rejects(h.stage(b),{code:'DEVICE_STORAGE_FULL'});
  }finally{IDBObjectStore.prototype.add=add;}
  assert.deepEqual(await inspect(h.db),[]);
  const staged=await h.stage(b);
  h.clock.ms+=70*60*1000;
  const reopened=h.store(),fresh=await reopened.bind(h.identity);
  assert.deepEqual(await inspect(reopened),[]);
  assert.deepEqual(await reopened.list(fresh),[]);
  await assert.rejects(h.post(b,staged),{code:'DRAFT_UNAVAILABLE'});
});

test('revocation, loss of room membership and a different identity fence all large file reads',async()=>{
  const h=fixture(),b=await h.db.bind(h.identity);
  const job=await h.post(b,await h.stage(b)),{row}=await h.db.claim(b,60000);
  const stranger=await h.db.bind({...h.identity,owner:'other-user'});
  await assert.rejects(h.db.readChatPart(stranger,row,2,60000),{code:'DRAFT_UNAVAILABLE'});
  await h.stage(b);
  await h.db.removeRoom(b,h.roomId);
  assert.equal((await inspect(h.db)).length,4);
  assert.equal((await h.db.list(b))[0].status,'quarantined');
  await assert.rejects(h.db.readChatPart(b,row,0,60000),{code:'ROOM_ACCESS_CHANGED'});
  await assert.rejects(h.db.draftChatBlob(b,job.id),{code:'DRAFT_UNAVAILABLE'});
  await h.db.revoke(b,'SESSION_REVOKED');
  await assert.rejects(h.db.readChatPart(b,row,2,60000),{code:'SCOPE_CHANGED'});
  const newScope=await h.db.bind({...h.identity,scope:'new',verifiedAt:3000,cloudVersion:2});
  await assert.rejects(h.db.draftChatBlob(newScope,job.id),{code:'DRAFT_UNAVAILABLE'});
  await h.db.discard(newScope,job.id);
  assert.deepEqual(await inspect(h.db),[]);
});

test('a swapped or missing encrypted part can never be read as valid attachment data',async()=>{
  const h=fixture(),b=await h.db.bind(h.identity);
  await h.post(b,await h.stage(b));
  const {row}=await h.db.claim(b,60000);
  const stored=(await inspect(h.db,'payload','getAll')).filter(x=>Array.isArray(x.id));
  await change(h.db,s=>{
    s.put({...stored[1],id:stored[0].id});s.delete(stored[2].id);
  });
  await assert.rejects(h.db.readChatPart(b,row,0,60000),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  await assert.rejects(h.db.readChatPart(b,row,2,60000),{code:'DEVICE_DRAFT_DAMAGED'});
});

test('authorized downloaded parts respect their disk budget independently from page entries, bytes and queue space',async()=>{
  const h=fixture(),db=Store.create({indexedDB:new IDBFactory(),limits:{cacheEntries:2}});
  const b=await db.bind(h.identity);
  const page=(id,roomId)=>db.writeCache(b,{id,kind:'page',action:roomId?'chat.feed':'files.list',roomId,
    bytes:500,family:roomId?'chat':'files'},{messages:[]},{version:0,budget:1000});
  const partRow=(id,roomId=h.roomId)=>({id,roomId,kind:'blob',bytes:700,family:'chat',largeChatPart:true});
  const content={blob:new Blob(['fixture'])};
  assert.equal(await page('feed',h.roomId),'stored');
  const {row}=await db.read(b,'feed','chat');
  const source={id:row.id,contentStamp:row.stamp},opts={version:0,budget:1400,source};
  const cache=id=>db.writeCache(b,partRow(id),content,opts);
  const read=async id=>(await db.read(b,id,'chat',undefined,source)).value?.blob;
  const transfer=await db.stageChatFile(b,h.roomId,media());
  await db.enqueue(b,h.draft,{fields:h.fields,transfer},4096);
  assert.equal(await db.writeCache(b,partRow('a'),content,{...opts,source:null}),'omitted');
  assert.equal(await db.writeCache(b,partRow('a',randomUUID()),content,opts),'changed');
  assert.equal(await cache('a'),'stored');
  assert.equal(await cache('b'),'stored');
  assert.equal(await page('file'),'stored');
  assert.equal(await db.cacheUsage(),1000);
  assert.equal(await db.cacheUsage(true),1400);
  assert.equal(await (await read('a')).text(),'fixture');
  assert.equal((await db.read(b,'a','chat')).sourceChanged,true);
  assert.equal(await cache('c'),'stored');
  assert.equal((await inspect(db,'cache')).length,4);
  assert.equal(await db.cacheUsage(),1000);
  assert.equal(await db.cacheUsage(true),1400);
  assert.equal(await (await read('c')).text(),'fixture');
  const all=IDBObjectStore.prototype.getAll;
  let scans=0;
  try{
    IDBObjectStore.prototype.getAll=function(...args){
      if(this.name==='cache')scans++;
      return all.apply(this,args);
    };
    opts.budget=14000;
    for(let n=0;n<18;n++)assert.equal(await cache('chunk-'+n),'stored');
  }finally{IDBObjectStore.prototype.getAll=all;}
  assert.equal(scans,0);
  assert.equal(await db.cacheUsage(true),14000);
  assert.equal((await inspect(db,'cache')).length,22);
  assert.equal(await (await read('c')).text(),'fixture');
  assert((await db.read(b,'file','files')).value);
  assert.equal((await inspect(db)).length,4);
  await db.removeRoom(b,h.roomId);
  assert.equal(await db.cacheUsage(true),0);
  assert.equal(await db.cacheUsage(),500);
  assert.equal((await db.read(b,'c','chat',undefined,source)).sourceChanged,true);
  assert.equal(await cache('late'),'changed');
});

async function promoted(){
  const h=fixture(),b=await h.db.bind(h.identity),transfer=await h.stage(b);
  await h.post(b,transfer);
  const {row}=await h.db.claim(b,60000);
  const assetId=randomUUID(),id=Store.key(b.owner,'chat-media',h.roomId,'45',assetId);
  const target={id,budget:transfer.bytes+row.chatStage.count*512};
  const outcome={status:'posted',result:{id:'45',asset:{id:assetId}}};
  return {...h,b,transfer,row,target,outcome,partId:index=>Store.key(id,'part',index)};
}

async function rememberRoom(db,b,h){
  const version=await db.version(b,'chat');
  const page={id:'feed',roomId:h.roomId,kind:'page',family:'chat',action:'chat.feed',bytes:512};
  const value={messages:[{...h.outcome.result,roomId:h.roomId}]};
  assert.equal(await db.writeCache(b,page,value,{version,budget:1024}),'stored');
  const {row}=await db.read(b,page.id,'chat');
  return {id:row.id,contentStamp:row.stamp,version};
}

test('posting can transfer ownership of existing encrypted parts to one authenticated media entry',async()=>{
  const h=await promoted(),{db,b,row,target,outcome}=h;
  const before=await inspect(db);
  const posted=await db.settle(b,row,outcome,undefined,target);
  assert.equal(posted.status,'posted');assert.equal(posted.chatStage,undefined);
  assert.deepEqual(await inspect(db),before.filter(Array.isArray));
  assert.deepEqual(await inspect(db,'content'),[]);
  assert.equal((await inspect(db,'cache')).length,1);
  assert.equal(await db.cacheUsage(true),target.budget);
  assert.equal(await db.settle(b,row,outcome,undefined,target),null);
  (await db.open()).close();
  const reopened=h.store(),fresh=await reopened.bind(h.identity);
  const read=(i,source)=>reopened.read(fresh,h.partId(i),'chat',undefined,source);
  assert.equal((await read(0)).sourceChanged,true);
  const source=await rememberRoom(reopened,fresh,h);
  assert.equal(await (await read(2,source)).value.blob.text(),'tail');
  assert.equal((await read(0,source)).value.blob.size,part);
  assert.equal((await read(3,source)).value,undefined);
  assert.equal((await read(1,{...source,contentStamp:randomUUID()})).sourceChanged,true);
  const different=Store.key(target.id.replace('45','46'),'part',0);
  assert.equal((await reopened.read(fresh,different,'chat',undefined,source)).value,undefined);
  const manifest=(await inspect(reopened,'cache','getAll')).find(r=>r.sentStage);
  assert(!JSON.stringify(manifest).includes(h.outcome.result.asset.id));
  const disk=await reopened.open();
  const replace=item=>new Promise((resolve,reject)=>{
    const tx=disk.transaction('cache','readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('cache').put(item);
  });
  await replace({...manifest,proof:'modified'});
  await assert.rejects(read(1,source),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  await replace(manifest);
  await reopened.removeRoom(fresh,h.roomId);
  assert.equal((await read(0,source)).sourceChanged,true);
  assert.deepEqual(await inspect(reopened),[]);
  assert.equal(await reopened.cacheUsage(true),0);
});

test('optional sent media cannot delay receipts after quota failure, insufficient budget or unsafe target',async()=>{
  for(const scenario of ['quota','budget','expired','mismatch','wrongAsset']){
    const {db,b,row,target,outcome}=await promoted();
    if(scenario==='budget')target.budget--;
    if(scenario==='expired')outcome.result.expiresAt='2027-04-05T00:00:00Z';
    if(scenario==='mismatch')outcome.result.id='46';
    if(scenario==='wrongAsset')outcome.result.keepAssetId=randomUUID();
    const add=IDBObjectStore.prototype.add;
    let simulated=false;
    try{
      if(scenario==='quota')IDBObjectStore.prototype.add=function(item,...args){
        if(this.name==='cache'&&item.sentStage){simulated=true;throw new DOMException('full','QuotaExceededError');}
        return add.call(this,item,...args);
      };
      const result=await db.settle(b,row,outcome,undefined,target);
      assert.equal(result.status,'posted');
      assert.equal(result.result.id,outcome.result.id);
      if(scenario==='quota')assert(simulated);
    }finally{IDBObjectStore.prototype.add=add;}
    assert.deepEqual(await inspect(db),[]);
    assert.equal(await db.cacheUsage(true),0);
  }
});

test('eviction and account revocation retire promoted parts and never touch other queued drafts',async()=>{
  for(const action of ['evict','revoke','budget']){
    const h=await promoted(),{db,b,row,target,outcome}=h;
    await db.settle(b,row,outcome,undefined,target);
    const other=await h.stage(b);
    await db.enqueue(b,{...h.draft,commandKey:randomUUID()},{fields:h.fields,transfer:other},4096);
    if(action==='budget'){
      const source=await rememberRoom(db,b,h);
      const record={id:'later',kind:'blob',largeChatPart:true,roomId:h.roomId,family:'chat',bytes:1024};
      assert.equal(await db.writeCache(b,record,{blob:new Blob(['other'])},{source,version:source.version,budget:1024}),'stored');
    }else if(action==='revoke')await db.revoke(b,'SESSION_REVOKED');
    else await db.evict(b);
    const remaining=await inspect(db);
    assert.equal(remaining.length,4);
    assert(remaining.filter(Array.isArray).every(id=>id[3]===other.id));
  }
});
