import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {IDBFactory} from 'fake-indexeddb';
const require=createRequire(import.meta.url),Folder=require('../modules/platform/offline/device-folder.js'),Store=require('../modules/platform/offline/store.js');
const deferred=()=>{let release;const promise=new Promise(resolve=>{release=resolve;});return {promise,release};};
function fixture(){
  const saved=new Map(),files=new Map(),timers=new Map();let permission='granted',pickerCalls=0,directoryCalls=0,closeCalls=0,abortCalls=0,n=0,writeGate=null;
  const directory={name:'Mark Robot',async queryPermission(){return permission;},requestPermission(){throw Error('automatic permission prompt');},async getFileHandle(name){
    directoryCalls++;return {async createWritable(){let value;return {async write(blob){value=blob;if(writeGate)await writeGate.promise;},async close(){closeCalls++;files.set(name,value);},async abort(){abortCalls++;}};}};
  }};
  const parent={name:'Documents',async getDirectoryHandle(name,options){assert.equal(name,'Mark Robot');assert.equal(options.create,true);return directory;}};
  const repo={get:async id=>saved.get(id),put:async row=>{saved.set(row.id,row);},remove:async id=>{saved.delete(id);}};
  const folder=Folder.create({repository:repo,pickDirectory:()=>{pickerCalls++;return Promise.resolve(parent);},now:()=>20000,
    setTimeout(fn){timers.set(++n,fn);return n;},clearTimeout(id){timers.delete(id);}});
  let allowed=true;
  const context={key:'opaque-account-A',guard(){if(!allowed)throw Object.assign(Error('AUTH_REQUIRED'),{code:'AUTH_REQUIRED'});},
    build:async()=>({fileName:'saved-opaque.mrc',blob:new Blob(['opaque encrypted bytes']),assertCurrent:async()=>context.guard()})};
  return {folder,repo,saved,files,context,directory,parent,timers,counts:()=>({pickerCalls,directoryCalls,closeCalls,abortCalls}),
    revoke(){allowed=false;},permission(value){permission=value;},delayWrite(value){writeGate=value;}};
}
test('folder copy requires an explicit selection, creates the real named child and automatically coalesces later writes',async()=>{
  const h=fixture();await h.folder.use(h.context);h.folder.markDirty();assert.equal(h.counts().pickerCalls,0);assert.equal(h.timers.size,0);
  const selection=h.folder.pick();assert.equal(h.counts().pickerCalls,1,'picker starts synchronously in the initiating action');
  await h.folder.select(h.context,await selection);assert.equal(h.folder.snapshot().status,'ready');assert.equal(h.files.size,1);
  h.folder.markDirty();h.folder.markDirty();h.folder.markDirty();assert.equal(h.timers.size,1);assert.equal(h.counts().pickerCalls,1);
  await h.folder.flush();assert.equal(h.counts().closeCalls,2);
  await h.folder.disable(h.context);assert.equal(h.saved.size,0);assert.equal(h.files.size,1,'stopping does not pretend to delete existing encrypted files');h.folder.dispose();
});
test('a remembered handle with revoked permission never prompts or writes in the background',async()=>{
  const h=fixture();h.saved.set(h.context.key,{id:h.context.key,handle:h.directory,savedAt:100});h.permission('prompt');
  await h.folder.use(h.context);h.folder.markDirty();await h.folder.flush();
  assert.equal(h.folder.snapshot().status,'permission');assert.deepEqual(h.counts(),{pickerCalls:0,directoryCalls:0,closeCalls:0,abortCalls:0});h.folder.dispose();
});
test('account switch during encryption or file write prevents a late encrypted copy from being committed',async()=>{
  for(const phase of ['build','write']){
    const h=fixture(),gate=deferred();await h.folder.use(h.context);await h.folder.select(h.context,await h.folder.pick());
    const before=h.counts().closeCalls;
    if(phase==='build'){const build=h.context.build;h.context.build=async()=>{await gate.promise;return build();};}else h.delayWrite(gate);
    h.folder.markDirty();const pending=h.folder.flush();
    await new Promise(resolve=>setTimeout(resolve,0));h.revoke();h.folder.reset();gate.release();await pending;
    assert.equal(h.counts().closeCalls,before);assert.equal(h.folder.snapshot().enabled,false);
    const next={...h.context,key:'opaque-account-B',guard(){},build:async()=>({fileName:'B.mrc',blob:new Blob(['other']),assertCurrent:async()=>{}})};
    await h.folder.use(next);assert.equal(h.folder.snapshot().enabled,false,'another principal never inherits the folder handle');h.folder.dispose();
  }
});
test('unsupported browsers retain an honest state without creating or selecting a visible folder',async()=>{
  const folder=Folder.create({repository:{get:async()=>null},pickDirectory:null});
  assert.equal(folder.snapshot().supported,false);assert.throws(()=>folder.pick(),{code:'DEVICE_FOLDER_UNSUPPORTED'});folder.dispose();
});
test('mirror bytes seal the index with the existing nonextractable key and contain only currently authorized page projections',async()=>{
  const store=Store.create({indexedDB:new IDBFactory(),crypto:webcrypto,uuid:randomUUID}),identity={owner:'tenant-A/account-A',scope:'epoch-1',cloudVersion:1,localVersion:1,verifiedAt:1};
  const b=await store.bind(identity),guard=()=>{};
  const write=(id,action,required,value,kind='page')=>store.writeCache(b,{id,action,required,family:'chat',kind,bytes:200,cachedAt:1},value,{budget:100000,version:0},guard);
  const page={messages:[{text:'private visible message'}],prefs:{wallpaper:'plain',draft:'private server draft',draftMentions:[{id:'draft-author'}],draftRevision:'42'},_deltaState:{revision:'draft metadata hash'}};
  await write('chat-page','chat.feed',['chat.view'],page);
  await write('payroll-page','payroll.list',['payroll.view'],{salary:'excluded payroll'});
  await write('legacy-no-proof','chat.init',undefined,{name:'excluded old projection'});
  await write('binary','files.open',['files.view'],{blob:new Blob(['excluded binary'])},'blob');
  const allowed=row=>row.action==='chat.feed'&&row.required?.every(p=>p==='chat.view');
  const copy=await store.mirrorSnapshot(b,allowed,guard),bytes=new Uint8Array(await copy.blob.arrayBuffer());
  assert.equal(copy.count,1);assert.doesNotMatch(new TextDecoder().decode(bytes),/private visible|tenant-A|account-A|excluded|chat\.feed|encryption|CryptoKey/);
  assert.match(copy.fileName,/^saved-v3\.[a-f0-9]{64}\.mrc$/);assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'MRC1');
  const db=await store.open(),keys=await new Promise((resolve,reject)=>{const req=db.transaction('cryptoKeys').objectStore('cryptoKeys').get('device');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  assert.equal(keys.encryption.extractable,false);await assert.rejects(webcrypto.subtle.exportKey('raw',keys.encryption));
  const id=await store.mirrorKey(b),aad=new TextEncoder().encode(JSON.stringify(['WOW private modules v3','mirror',b.owner,b.seal,id]));
  const clear=await webcrypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(4,16),additionalData:aad},keys.encryption,bytes.slice(16));
  const size=new DataView(clear).getUint32(0),header=JSON.parse(new TextDecoder().decode(new Uint8Array(clear,4,size)));
  assert.equal(header.data.entries.length,1);assert.equal(header.data.entries[0].action,'chat.feed');
  assert.equal(header.data.format,'MarkRobot-local-copy-v1');assert.deepEqual(Object.keys(header.data).sort(),['blob','createdAt','entries','format']);
  const row=header.data.entries[0],body=new Uint8Array(clear,4+size),rowAad=new TextEncoder().encode(JSON.stringify(['WOW private modules v3','cache',b.owner,b.seal,row.id]));
  const inner=await webcrypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(row.iv),additionalData:rowAad},keys.encryption,body.slice(row.offset,row.offset+row.bytes));
  const innerSize=new DataView(inner).getUint32(0),exported=JSON.parse(new TextDecoder().decode(new Uint8Array(inner,4,innerSize))).data;
  assert.deepEqual(exported,{messages:page.messages,prefs:{wallpaper:'plain'}});
  assert.deepEqual((await store.read(b,'chat-page','chat',guard)).value,page);
  await store.revoke(b,'ACCESS_CHANGED');await assert.rejects(copy.assertCurrent(),{code:'SCOPE_CHANGED'});await assert.rejects(store.mirrorSnapshot(b,allowed,guard),{code:'SCOPE_CHANGED'});db.close();
});
