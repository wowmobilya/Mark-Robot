'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const source=path.join(__dirname,'../modules/platform/cloud/wow-cloud-sync.js');
const sync=fs.existsSync(source)?require(source):{};
// The database and server can still copy records when the WebView lacks this API.
const copy=globalThis.structuredClone;
const key=(store,id)=>JSON.stringify([store,typeof id,id]);

// A serial IndexedDB transaction fixture: writes stay private until completion,
// requests can enqueue further requests, and any abort rolls every store back.
function database(initial={}){
  const rows=new Map(Object.entries(initial).map(([name,values])=>[name,new Map(values.map(value=>[value.id,copy(value)]))]));
  const queued=[];let active=false,failure=null,holdNext=null;
  const names={contains:name=>rows.has(name),[Symbol.iterator]:function*(){yield* rows.keys();}};
  const db={name:'test-business',objectStoreNames:names,createObjectStore(name){rows.set(name,new Map());return {};},
    transaction(names,mode='readonly'){
      names=Array.isArray(names)?names:[names];for(const name of names)if(!rows.has(name))throw Error('missing '+name);
      let draft,pending=[],begun=false,ended=false,scheduled=false;
      const tx={error:null,oncomplete:null,onabort:null,onerror:null,
        abort(){if(ended)return;ended=true;pending=[];setImmediate(()=>{tx.onabort?.();release();});},
        objectStore(name){assert(names.includes(name));
          const request=work=>{if(ended)throw Error('TransactionInactiveError');const req={};pending.push(()=>{try{req.result=work();req.onsuccess?.();}catch(error){req.error=error;tx.error=error;req.onerror?.();tx.onerror?.();tx.abort();}});schedule();return req;};
          return {get:id=>request(()=>copy(draft.get(name).get(id))),getAll:()=>request(()=>copy([...draft.get(name).values()])),
            count:()=>request(()=>draft.get(name).size),clear:()=>request(()=>draft.get(name).clear()),
            put:value=>request(()=>{if(failure===name){failure=null;throw Object.assign(Error('quota'),{name:'QuotaExceededError'});}if(!value||value.id===undefined)throw Error('DataError');draft.get(name).set(value.id,copy(value));return value.id;}),
            delete:id=>request(()=>draft.get(name).delete(id)),
            openKeyCursor(){return this.openCursor();},
            openCursor(){let offset=0,entries;const req={};const advance=()=>{pending.push(()=>{entries??=[...draft.get(name)].sort((a,b)=>String(a[0]).localeCompare(String(b[0])));const entry=entries[offset++];req.result=entry?{key:entry[0],primaryKey:entry[0],value:copy(entry[1]),continue:advance}:null;req.onsuccess?.();});schedule();};advance();return req;}
          };
        }};
      function release(){active=false;startNext();}
      function schedule(){if(!begun||scheduled||ended)return;scheduled=true;setImmediate(()=>{scheduled=false;if(ended)return;if(pending.length){pending.shift()();schedule();return;}ended=true;if(mode==='readwrite')for(const name of names)rows.set(name,draft.get(name));tx.oncomplete?.();release();});}
      queued.push(()=>{const begin=()=>{begun=true;draft=new Map(names.map(name=>[name,new Map([...rows.get(name)].map(([id,row])=>[id,copy(row)]))]));schedule();};if(holdNext){const hold=holdNext;holdNext=null;hold.then(begin);}else begin();});startNext();return tx;
    }};
  function startNext(){if(active||!queued.length)return;active=true;queued.shift()();}
  return {db,rows:name=>copy([...rows.get(name).values()]),get:(name,id)=>copy(rows.get(name).get(id)),failPut:name=>{failure=name;},pauseNextTransaction(){let release;holdNext=new Promise(resolve=>{release=resolve;});return release;}};
}
function server(){
  const rows=new Map(),ledger=[],batches=new Map(),calls=[];let cursor=0,hold=null,rejectNext=null;
  function put(store,id,value,deleted=false){const previous=rows.get(key(store,id)),change={store,id,revision:(previous?.revision||0)+1,deleted,...(deleted?{}:{value:copy(value)})};rows.set(key(store,id),change);ledger.push({...change,changeCursor:++cursor});return change;}
  async function request(action,payload){calls.push({action,payload:copy(payload)});if(rejectNext){const error=rejectNext;rejectNext=null;throw error;}if(hold){const wait=hold;hold=null;await wait;}
    if(action==='sync.push'){
      if(batches.has(payload.batchId))return copy(batches.get(payload.batchId));
      const conflicts=payload.operations.filter(op=>(rows.get(key(op.store,op.id))?.revision||0)!==op.baseRevision).map(op=>({store:op.store,id:op.id,actualRevision:rows.get(key(op.store,op.id))?.revision||0,expectedRevision:op.baseRevision}));
      if(conflicts.length)throw Object.assign(Error('CONFLICT'),{code:'CONFLICT',status:409,conflicts});
      const changes=payload.operations.map(op=>put(op.store,op.id,op.value,op.kind==='delete'));
      const reply={ok:true,batchId:payload.batchId,changes,commitRevision:cursor};batches.set(payload.batchId,copy(reply));return reply;
    }
    if(action==='sync.pull'){const found=ledger.filter(row=>row.changeCursor>payload.cursor).slice(0,payload.limit),next=found.at(-1)?.changeCursor??cursor;return {ok:true,changes:found.map(({changeCursor,...row})=>copy(row)),cursor:next,hasMore:ledger.some(row=>row.changeCursor>next)};}
    if(action==='sync.inspect')return {ok:true,changes:payload.records.map(({store,id})=>copy(rows.get(key(store,id))||{store,id,revision:0,deleted:true}))};
    if(action==='media.upload')return {ok:true,record:{id:payload.id,storagePath:'test/'+payload.id+'/'+payload.data.length,kind:payload.kind,size:payload.size,updatedAt:payload.updatedAt}};
    if(action==='media.download')return {ok:true,url:'https://files.example/'+encodeURIComponent(payload.storagePath),contentType:'image/png'};
    throw Error('unknown action '+action);
  }
  return {request,calls,put,rows,batches,fail:error=>{rejectNext=error;},pause(){let release;hold=new Promise(resolve=>{release=resolve;});return release;}};
}
function harness(initial={},options={}){
  assert.equal(typeof sync.create,'function','cloud sync module must exist');
  const business=database(Object.fromEntries(['companies','products','invoices','payments','settings','media'].map(name=>[name,initial[name]||[]])));sync.upgrade(business.db);
  const remote=options.remote||server(),listeners=new Set(),scheduled=new Map();let nextTimer=0,visible=true,online=true,clock=10000;
  let identity={mode:options.mode||'local',authenticated:options.authenticated!==false,workspaceId:'workspace-a',userId:'owner-a',role:options.mode==='remote'?'sales':'owner',status:'active',sessionVersion:1};
  const invalidations=[],commits=[];
  const client={getSnapshot:()=>copy(identity),cacheName:()=>business.db.name,isRemote:()=>identity.mode==='remote',isLinkedOwner:()=>identity.mode==='local',subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},request:remote.request,invalidateSession(reason){invalidations.push(reason);identity.authenticated=false;for(const fn of listeners)fn(copy(identity));}};
  const engine=sync.create({getDB:async()=>business.db,client,crypto:webcrypto,now:()=>clock,isOnline:()=>online,isVisible:()=>visible,
    setTimeout(fn,ms){const id=++nextTimer;scheduled.set(id,{fn,ms});return id;},clearTimeout:id=>scheduled.delete(id),onRemoteCommit:event=>commits.push(event),fetch:options.fetch||(async()=>({ok:true,blob:async()=>new Blob([new Uint8Array([1,2,3])],{type:'image/png'})}))});
  return {...business,engine,remote,client,invalidations,commits,scheduled,advance:ms=>{clock+=ms;},
    setIdentity(patch){Object.assign(identity,patch);for(const fn of listeners)fn(copy(identity));},setVisible:value=>{visible=value;},setOnline:value=>{online=value;}};
}
async function localBatch(h,operations,{abort=false,origin}={}){
  return new Promise((resolve,reject)=>{
    const names=h.engine.writeStores([...new Set(operations.map(op=>op.store))]);const tx=h.db.transaction(names,'readwrite');let error;
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(error||tx.error||Error('aborted'));let remaining=operations.length;
    for(const op of operations){const request=op.kind==='delete'?tx.objectStore(op.store).delete(op.id):tx.objectStore(op.store).put(op.value);request.onsuccess=()=>{if(--remaining)return;h.engine.enqueue(tx,operations,{origin,onError:cause=>{error=cause;},onQueued(){if(abort)tx.abort();}});};}
  });
}
const record=(store,id,value)=>({store,id,kind:'put',value:{id,...value}});

test('record status follows the persisted queue and only a validated receipt marks a revision synced',async t=>{
  const h=harness({}, {mode:'remote'});
  await h.engine.start({initialPull:true});
  t.after(()=>h.engine.stop());
  const lookedUp=()=>h.engine.recordStatuses('invoices',[11,'11','not-recorded']);
  assert.deepEqual(await lookedUp(),new Map());
  h.setOnline(false);
  await localBatch(h,[record('invoices',11,{invNo:'A-11'})]);
  await assert.rejects(localBatch(h,[record('invoices','11',{invNo:'B-11'})],{abort:true}));
  const priorCalls=h.remote.calls.length;
  assert.deepEqual(await lookedUp(),new Map([[11,'queued']]));
  assert.equal(h.remote.calls.length,priorCalls,'status reads do not contact the server');

  h.setOnline(true);
  const release=h.remote.pause();
  const sending=h.engine.syncNow();
  while(!h.remote.calls.slice(priorCalls).some(call=>call.action==='sync.push')){
    await new Promise(resolve=>setImmediate(resolve));
  }
  assert.deepEqual(await lookedUp(),new Map([[11,'sending']]));
  // The displayed revision may have advanced while the older request
  // is in flight. Its newer edit is still queued until sent itself.
  await localBatch(h,[record('invoices',11,{invNo:'A-11 updated'})]);
  assert.deepEqual(await lookedUp(),new Map([[11,'queued']]));
  release();
  await sending;
  assert.deepEqual(await lookedUp(),new Map([[11,'synced']]));
  h.setIdentity({workspaceId:'workspace-b'});
  assert.deepEqual(await lookedUp(),new Map());
});

test('durable local writes and a rejected batch show their own status without inferring success',async t=>{
  const h=harness();
  await h.engine.start({seedExisting:false});
  t.after(()=>h.engine.stop());
  h.remote.put('invoices','first',{id:'first',invNo:'SERVER'});
  await localBatch(h,[record('invoices','first',{invNo:'LOCAL'}),record('payments','p',{})]);
  await localBatch(h,[record('invoices','later',{invNo:'LATER'})]);
  const readInvoices=()=>h.engine.recordStatuses('invoices',['first','later']);
  assert.deepEqual(await readInvoices(),new Map([['first','local'],['later','local']]));
  await h.engine.syncNow();
  assert.deepEqual(await readInvoices(),new Map([['first','review'],['later','local']]));
  assert.deepEqual(await h.engine.recordStatuses('payments',['p']),new Map([['p','review']]));
  h.setIdentity({authenticated:false});
  assert.deepEqual(await readInvoices(),new Map());
});

test('outbox enqueue shares the business transaction and both roll back on failure',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  h.failPut(sync.STORES[0]);await assert.rejects(localBatch(h,[record('products',1,{name:'Table'})]));
  assert.equal(h.get('products',1),undefined);assert.equal(h.rows(sync.STORES[0]).length,0);
  await localBatch(h,[record('products',1,{name:'Table'})]);assert.equal(h.rows(sync.STORES[0]).length,1);
  await assert.rejects(localBatch(h,[record('products',2,{name:'Chair'})],{abort:true}));assert.equal(h.get('products',2),undefined);
});

test('numeric and string ids stay distinct, with chained revisions across offline batches',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  await localBatch(h,[record('products',7,{name:'Numeric'}),record('products','7',{name:'String'})]);
  await localBatch(h,[record('products',7,{name:'Updated'})]);await h.engine.syncNow();
  const pushes=h.remote.calls.filter(row=>row.action==='sync.push');assert.equal(pushes.length,2);
  assert.deepEqual(pushes[0].payload.operations.map(op=>[typeof op.id,op.baseRevision]),[['number',0],['string',0]]);
  assert.equal(pushes[1].payload.operations[0].baseRevision,1);
  assert.equal(h.remote.rows.get(key('products',7)).value.name,'Updated');assert.equal(h.remote.rows.get(key('products','7')).value.name,'String');
  assert.equal(h.rows(sync.STORES[0]).length,0);
});

test('whole-batch conflicts retain local edits and all pending operations without partial remote writes',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('products','p',{id:'p',name:'Remote'});
  await localBatch(h,[record('products','p',{name:'Local'}),record('companies','c',{name:'Customer'})]);await h.engine.syncNow();
  assert.equal(h.get('products','p').name,'Local');assert.equal(h.get('companies','c').name,'Customer');
  assert.equal(h.remote.rows.has(key('companies','c')),false);assert.equal(h.rows(sync.STORES[0]).length,1);
  assert(h.rows(sync.STORES[2]).length>0);assert.equal(h.engine.getSnapshot().connection,'conflict');
});

test('pull does not overwrite a local edit committed while the request is in flight',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('products','p',{id:'p',name:'Remote'});
  const release=h.remote.pause(),running=h.engine.syncNow();while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  await localBatch(h,[record('products','p',{name:'Local'})]);release();await running;
  assert.equal(h.get('products','p').name,'Local');assert.equal(h.rows(sync.STORES[0]).length,1);
  assert(h.rows(sync.STORES[2]).some(row=>row.reason==='REMOTE_CHANGE'));
});

test('tombstones retain revisions and retries use the same batch id after a lost response',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});await localBatch(h,[record('products','p',{name:'Table'})]);
  const original=h.client.request;let lost=true;h.client.request=async(action,payload,options)=>{const reply=await original(action,payload,options);if(action==='sync.push'&&lost){lost=false;throw Object.assign(Error('connection lost'),{code:'NETWORK_ERROR'});}return reply;};
  await h.engine.syncNow();const batch=h.rows(sync.STORES[0])[0];assert(batch);await h.engine.syncNow();
  const pushes=h.remote.calls.filter(row=>row.action==='sync.push');assert.equal(pushes[0].payload.batchId,pushes[1].payload.batchId);assert.equal(h.remote.rows.get(key('products','p')).revision,1);
  h.remote.put('products','p',null,true);await h.engine.syncNow();assert.equal(h.get('products','p'),undefined);
  await localBatch(h,[record('products','p',{name:'Recreated'})]);await h.engine.syncNow();assert.equal(h.remote.rows.get(key('products','p')).revision,3);
});

test('verified owner bootstrap queues all six stores before pulling remote data',async()=>{
  const initial={companies:[{id:'c',name:'Company'}],products:[{id:'p',image:'wfmedia:m'}],invoices:[{id:1}],payments:[{id:2}],settings:[{id:'main',companyName:'WOW'}],media:[{id:'m',data:'data:image/png;base64,AQID',kind:'image',size:3}]};
  const h=harness(initial);await h.engine.start({seedExisting:true});
  assert(h.rows(sync.STORES[0]).length>0);await h.engine.syncNow();
  assert.deepEqual([...new Set(h.remote.calls.filter(row=>row.action==='sync.push').flatMap(row=>row.payload.operations.map(op=>op.store)))].sort(),Object.keys(initial).sort());
  assert.equal(h.remote.calls.find(row=>row.action==='media.upload').payload.data,initial.media[0].data);
  assert.equal(h.get('media','m').data,initial.media[0].data);
  await h.engine.start({seedExisting:true});assert.equal(h.rows(sync.STORES[0]).length,0);
});

test('legacy WebView starts with remote records and preserves binary outbox types and own JSON keys',async()=>{
  const h=harness({},{mode:'remote'});h.setIdentity({role:'owner'});
  const product=JSON.parse('{"id":"p","__proto__":{"unsafe":true},"constructor":"data","items":[1,null]}');
  h.remote.put('products','p',product);
  try{
    globalThis.structuredClone=undefined;
    const state=await h.engine.start({initialPull:true,resumeComplete:true});
    assert.equal(state.connection,'idle');
    const stored=h.get('products','p');
    assert.deepEqual(stored,product);assert.equal(stored.unsafe,undefined);
    const data=new Blob([new Uint8Array([1,2,3])],{type:'image/png'});
    await localBatch(h,[record('media','m',{data,kind:'image',size:3})]);
    await h.engine.syncNow();
    assert.equal(h.remote.calls.find(row=>row.action==='media.upload').payload.data,'data:image/png;base64,AQID');
    const bytes=new Uint8Array([2,4,6,8]),updated=new Date(1234);
    await localBatch(h,[record('products','q',{updated,bytes,view:new DataView(bytes.buffer,1,2),tail:bytes.subarray(2)})]);
    const saved=h.rows(sync.STORES[0])[0].operations[0].value;
    assert.deepEqual(saved.updated,updated);assert.deepEqual(saved.bytes,bytes);
    assert.equal(saved.view.byteLength,2);assert.equal(saved.view.getUint8(0),4);
    assert.equal(saved.view.buffer,saved.bytes.buffer);assert.equal(saved.tail.buffer,saved.bytes.buffer);
    assert.deepEqual(saved.tail,bytes.subarray(2));
  }finally{globalThis.structuredClone=copy;h.engine.stop();}
});

test('a stuck signed GET or body times out, releases the lease and permits a clean first pull',async()=>{
  for(const stall of ['headers','body']){
    let signal,entered,stalled=true;
    const pending=new Promise(resolve=>{entered=resolve;});
    const hang=()=>{entered();return new Promise(()=>{});};
    const h=harness({},{mode:'remote',fetch:async(url,options)=>{
      signal=options.signal;
      assert.equal(options.credentials,'omit');assert.equal(options.method,'GET');
      if(stalled&&stall==='headers')return hang();
      return {ok:true,blob:async()=>stalled?hang():new Blob(['ok'],{type:'image/png'})};
    }});
    h.remote.put('media','m',{id:'m',storagePath:'work/media.png'});
    const failure=assert.rejects(h.engine.start({initialPull:true}),{code:'NETWORK'});
    await pending;
    const deadline=[...h.scheduled.values()].find(item=>item.ms===15000);
    assert(deadline);deadline.fn();await failure;
    assert.equal(signal.aborted,true);assert.equal(h.get('media','m'),undefined);
    assert.equal(h.rows(sync.STORES[1]).some(row=>row.id.startsWith('lease:')),false);
    assert.equal([...h.scheduled.values()].includes(deadline),false);
    assert.deepEqual(h.invalidations,[]);stalled=false;
    await h.engine.start({initialPull:true});
    assert.equal(h.get('media','m').data,'data:image/png;base64,b2s=');
    assert.equal([...h.scheduled.values()].some(item=>item.ms===15000),false);
    h.engine.stop();
  }
});

test('signed media transport errors stay distinct from denial and invalid image data',async()=>{
  for(const [code,fetch] of [
    ['NETWORK',async()=>{throw new TypeError('fetch failed');}],
    ['NETWORK',async()=>({ok:true,blob:async()=>{throw new TypeError('body interrupted');}})],
    ['SERVICE_UNAVAILABLE',async()=>({ok:false,status:503})],
    ['MEDIA_DOWNLOAD_FAILED',async()=>({ok:false,status:403})],
    ['UNSUPPORTED_MEDIA',async()=>({ok:true,blob:async()=>new Blob(['html'],{type:'text/html'})})]
  ]){
    const h=harness({},{mode:'remote',fetch});
    h.remote.put('media','m',{id:'m',storagePath:'work/media.png'});
    await assert.rejects(h.engine.start({initialPull:true}),{code});
    assert.equal(h.get('media','m'),undefined);assert.deepEqual(h.invalidations,[]);
    assert.equal(h.remote.calls.filter(row=>row.action==='media.download').length,1);
    if(code==='MEDIA_DOWNLOAD_FAILED')assert.equal(h.scheduled.size,0,'do not poll a missing object');
    assert.equal([...h.scheduled.values()].some(item=>item.ms===15000),false);
    h.engine.stop();
  }
});

test('media Blobs are uploaded explicitly and projected media pulls hydrate local image bytes',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  const guarded=new Set();
  h.client.request=(action,payload,options)=>{
    if(typeof options?.assertAuthorized==='function'){options.assertAuthorized();guarded.add(action);}
    return h.remote.request(action,payload);
  };
  await localBatch(h,[record('media','m',{data:new Blob([new Uint8Array([1,2,3])],{type:'image/png'}),kind:'image',size:3})]);await h.engine.syncNow();
  assert.equal(h.remote.calls.find(row=>row.action==='media.upload').payload.data,'data:image/png;base64,AQID');
  const pushed=h.remote.calls.find(row=>row.action==='sync.push').payload.operations[0].value;assert.equal(pushed.data,undefined);assert(pushed.storagePath);
  h.remote.put('media','other',{id:'other',storagePath:'work/media/hash.png',kind:'image',size:3});await h.engine.syncNow();
  assert.equal(h.get('media','other').data,'data:image/png;base64,AQID');
  assert.deepEqual([...guarded].sort(),['media.download','media.upload','sync.pull','sync.push']);
});

test('an account change during queued Blob preparation cancels its upload and keeps the original batch',async t=>{
  const h=harness({}, {mode:'remote'});h.setIdentity({authGeneration:1});await h.engine.start({initialPull:true});
  await localBatch(h,[record('media','m',{data:new Blob(['fixture'],{type:'image/png'}),size:7})]);
  const before=h.remote.calls.length,original=Blob.prototype.arrayBuffer;
  let entered,release;
  const reading=new Promise(resolve=>{entered=resolve;}),paused=new Promise(resolve=>{release=resolve;});
  t.mock.method(Blob.prototype,'arrayBuffer',async function(){entered();await paused;return original.call(this);});
  const run=h.engine.syncNow();await reading;
  h.setIdentity({userId:'second-account',authGeneration:2});release();await run;
  assert.equal(h.remote.calls.length,before);
  assert.equal(h.rows(sync.STORES[0])[0].status,'pending');h.engine.stop();
});

test('owner auth loss keeps atomic capture bound to the original workspace and never sends to another',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.setIdentity({authenticated:false});
  await localBatch(h,[record('products','p',{name:'Offline'})]);await h.engine.syncNow();assert.equal(h.remote.calls.length,0);assert.equal(h.rows(sync.STORES[0]).length,1);
  h.setIdentity({authenticated:true,workspaceId:'other'});await h.engine.syncNow();assert.equal(h.remote.calls.length,0);assert.equal(h.engine.linkedScope().workspaceId,'workspace-a');
  h.setIdentity({workspaceId:'workspace-a'});await h.engine.syncNow();assert.equal(h.rows(sync.STORES[0]).length,0);
});

test('remote authorization loss locks the remote session and retains pending work',async()=>{
  const h=harness({}, {mode:'remote'});await h.engine.start({seedExisting:false});await localBatch(h,[record('products','p',{name:'Worker edit'})]);
  h.remote.fail(Object.assign(Error('revoked'),{code:'SESSION_REVOKED',status:401}));await h.engine.syncNow();
  assert.equal(h.invalidations.length,1);assert.equal(h.rows(sync.STORES[0]).length,1);assert.equal(h.engine.getSnapshot().connection,'auth-required');
  await assert.rejects(h.engine.start({seedExisting:true}),{code:'REMOTE_SEED_FORBIDDEN'});
});

test('chat-only access pauses business work without revoking the account and resumes its original outbox',async()=>{
  const h=harness({}, {mode:'remote'});
  let allowed=['chat','accounting'];h.client.appAllowed=id=>allowed.includes(id);
  await h.engine.start({initialPull:true});await localBatch(h,[record('products','p',{name:'Pending'})]);
  const before=h.remote.calls.length,outbox=h.rows(sync.STORES[0]);
  allowed=['chat'];h.setIdentity({allowedApps:allowed});await h.engine.syncNow();
  assert.equal(h.engine.getSnapshot().connection,'paused');assert.equal(h.engine.getSnapshot().lastError,'APP_ACCESS_DENIED');
  assert.equal(h.engine.canWriteLocally(),false);assert.equal(h.scheduled.size,0);
  await assert.rejects(localBatch(h,[record('products','blocked',{name:'Blocked'})]),{code:'APP_ACCESS_DENIED'});
  assert.equal(h.get('products','blocked'),undefined);assert.deepEqual(h.rows(sync.STORES[0]),outbox);
  assert.equal(h.remote.calls.length,before);assert.deepEqual(h.invalidations,[]);
  allowed=['chat','accounting'];h.setIdentity({allowedApps:allowed});await h.engine.syncNow();
  assert.equal(h.engine.getSnapshot().connection,'idle');assert.equal(h.engine.canWriteLocally(),true);
  assert.deepEqual(h.rows(sync.STORES[0]),[]);assert.deepEqual(h.invalidations,[]);
});

test('a pull that completes after the last business grant is removed cannot populate the local cache',async()=>{
  const h=harness({}, {mode:'remote'});
  let allowed=['chat','showroom'];h.client.appAllowed=id=>allowed.includes(id);
  await h.engine.start();
  h.remote.put('products','p',{id:'p',name:'Private'});
  const release=h.remote.pause(),running=h.engine.syncNow();
  while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  allowed=['chat'];h.setIdentity({allowedApps:allowed});release();await running;
  assert.equal(h.get('products','p'),undefined);assert.equal(h.engine.getSnapshot().connection,'paused');
  assert.deepEqual(h.invalidations,[]);assert.equal(h.scheduled.size,0);
  allowed=['chat','showroom'];h.setIdentity({allowedApps:allowed});await h.engine.syncNow();
  assert.equal(h.get('products','p').name,'Private');assert.equal(h.engine.getSnapshot().connection,'idle');
});

test('an app refusal is recoverable while other forbidden responses still revoke the session',async()=>{
  const h=harness({}, {mode:'remote'});await h.engine.start({initialPull:true});
  await localBatch(h,[record('products','p',{name:'Pending'})]);
  const outbox=h.rows(sync.STORES[0]);
  h.remote.fail(Object.assign(Error('App denied'),{code:'APP_ACCESS_DENIED',status:403}));await h.engine.syncNow();
  assert.deepEqual(h.invalidations,[]);assert.equal(h.client.getSnapshot().authenticated,true);
  assert.equal(h.engine.getSnapshot().connection,'paused');assert.deepEqual(h.rows(sync.STORES[0]),outbox);
  h.remote.fail(Object.assign(Error('Forbidden'),{code:'ACCESS_DENIED',status:403}));await h.engine.syncNow();
  assert.deepEqual(h.invalidations,['ACCESS_DENIED']);assert.equal(h.engine.getSnapshot().connection,'auth-required');
  assert.deepEqual(h.rows(sync.STORES[0]),outbox);
});

test('runner is single flight, pauses offline/hidden, and keeps only one timer',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.setOnline(false);await h.engine.syncNow();assert.equal(h.remote.calls.length,0);
  h.setOnline(true);h.setVisible(false);await h.engine.syncNow();assert.equal(h.remote.calls.length,0);
  h.setVisible(true);const release=h.remote.pause();const first=h.engine.syncNow(),second=h.engine.syncNow();while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.remote.calls.length,1);release();await Promise.all([first,second]);
  h.engine.afterCommit();h.engine.afterCommit();assert(h.scheduled.size<=1);h.engine.stop();assert.equal(h.scheduled.size,0);
});

test('saves during pull trigger one prompt follow-up even after the debounce would have elapsed',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  const release=h.remote.pause(),running=h.engine.syncNow();
  while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.remote.calls[0].action,'sync.pull');
  for(const id of ['a','b']){
    await localBatch(h,[record('products',id,{name:id})]);
    h.engine.afterCommit();
  }
  h.advance(500);
  assert.equal(h.engine.syncNow(),running);
  assert.equal(h.remote.calls.length,1);
  release();await running;
  assert.deepEqual([...h.scheduled.values()].map(t=>t.ms),[150]);
  const [[id,timer]]=h.scheduled;h.scheduled.delete(id);timer.fn();await h.engine.syncNow();
  assert.deepEqual(h.remote.calls.map(c=>c.action),['sync.pull','sync.push','sync.push','sync.pull']);
  assert.equal(h.engine.getSnapshot().pending,0);
  assert.deepEqual([...h.scheduled.values()].map(t=>t.ms),[30000]);
  h.engine.stop();
});

test('saves already drained by the active push do not add a redundant poll',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  await localBatch(h,[record('products','a',{name:'A'})]);
  const release=h.remote.pause(),running=h.engine.syncNow();
  while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  await localBatch(h,[record('products','b',{name:'B'})]);h.engine.afterCommit();
  release();await running;
  assert.deepEqual(h.remote.calls.map(c=>c.action),['sync.push','sync.push','sync.pull']);
  assert.deepEqual([...h.scheduled.values()].map(t=>t.ms),[30000]);
  h.engine.stop();
});

test('a save during an unsuccessful pull respects backoff, offline and stop',async()=>{
  for(const outcome of ['network','offline','stop']){
    const h=harness();await h.engine.start({seedExisting:false});
    let rejectPull;
    h.client.request=()=>new Promise((resolve,reject)=>{rejectPull=reject;});
    const running=h.engine.syncNow();
    while(!rejectPull)await new Promise(resolve=>setImmediate(resolve));
    await localBatch(h,[record('products','a',{name:'A'})]);h.engine.afterCommit();
    if(outcome==='offline')h.setOnline(false);
    if(outcome==='stop')h.engine.stop();
    rejectPull(Object.assign(Error('network'),{code:'NETWORK'}));await running;
    assert.equal(h.rows(sync.STORES[0]).length,1);
    assert.deepEqual([...h.scheduled.values()].map(t=>t.ms),outcome==='network'?[2000]:[]);
    h.engine.stop();
  }
});

test('multiple operations on one typed record enqueue only its final transaction value',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  await localBatch(h,[record('products',1,{name:'First'}),record('products',1,{name:'Final'}),record('products','1',{name:'String'})]);
  await h.engine.syncNow();const ops=h.remote.calls.find(row=>row.action==='sync.push').payload.operations;
  assert.equal(ops.length,2);assert.equal(ops.find(op=>op.id===1).value.name,'Final');assert.equal(ops.find(op=>op.id==='1').value.name,'String');
});

test('an acknowledged older write cannot overwrite a newer queued local edit',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});await localBatch(h,[record('products','p',{name:'Old'})]);
  const release=h.remote.pause(),running=h.engine.syncNow();while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  await localBatch(h,[record('products','p',{name:'New'})]);release();await running;
  assert.equal(h.get('products','p').name,'New');assert.equal(h.remote.rows.get(key('products','p')).value.name,'New');
});

test('a restarted owner engine loads the durable binding without an authenticated network session',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.engine.stop();h.setIdentity({authenticated:false});
  h.engine=sync.create({getDB:async()=>h.db,client:h.client,crypto:webcrypto,setTimeout:()=>1,clearTimeout(){}});
  await h.engine.start({seedExisting:false});await localBatch(h,[record('products','offline',{name:'Retained'})]);
  assert.equal(h.engine.linkedScope().workspaceId,'workspace-a');assert.equal(h.rows(sync.STORES[0]).length,1);assert.equal(h.remote.calls.length,0);
  h.engine.stop();
});

test('a signed offline employee reopens only the completed scoped projection and queues edits until live verification',async()=>{
  const h=harness({}, {mode:'remote'});
  h.remote.put('products','saved',{id:'saved',name:'Saved table'});
  await h.engine.start({initialPull:true});h.engine.stop();
  const before=h.remote.calls.length;
  h.setIdentity({authenticated:false,offlineVerified:true,offlineExpiresAt:20000,grantSeal:'signed-member-grant'});
  await h.engine.start({initialPull:true});
  assert.equal(h.get('products','saved').name,'Saved table');
  assert.equal(h.engine.getSnapshot().connection,'offline');
  await localBatch(h,[record('products','draft',{name:'Prepared offline'})]);
  assert.equal(h.rows(sync.STORES[0]).length,1);
  await h.engine.syncNow();h.engine.afterCommit();
  assert.equal(h.remote.calls.length,before,'an online network flag cannot send under an offline grant');
  assert.equal(h.scheduled.size,0);
  h.setIdentity({authenticated:true,offlineVerified:false});
  await h.engine.syncNow();
  assert.equal(h.remote.rows.get(key('products','draft')).value.name,'Prepared offline');
  assert.equal(h.rows(sync.STORES[0]).length,0);
  h.engine.stop();
});

function accountingHost(t){
  const events=new EventTarget();
  for(const [name,value] of Object.entries({WFBusinessApp:'accounting',WFAccountAccess:undefined,
    addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events)})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});
    t.after(()=>{if(prior)Object.defineProperty(globalThis,name,prior);else delete globalThis[name];});
  }
  return type=>events.dispatchEvent(new Event(type));
}

test('primary accounting resumes its signed completed copy after 400 days and replays a durable sale once',async t=>{
  accountingHost(t);
  const h=harness({}, {mode:'remote'});
  h.remote.put('products','p',{id:'p',name:'Primary stock'});
  await h.engine.start({initialPull:true});h.engine.stop();
  const before=h.remote.calls.length;
  h.advance(400*86400000);h.setOnline(false);
  h.setIdentity({authenticated:false,offlineVerified:true,offlineAccounting:true,offlineExpiresAt:null,grantSeal:'signed-accounting',
    currentAccount:{bookAccess:'both'}});
  await h.engine.start({initialPull:true});
  assert.equal(h.get('products','p').name,'Primary stock');
  assert.equal(h.engine.canWriteLocally(),true);
  await localBatch(h,[record('invoices','sale',{total:115}),record('payments','receipt',{invoice:'sale',amount:115})]);
  const queued=h.rows(sync.STORES[0])[0];
  h.engine.stop();h.advance(400*86400000);
  await h.engine.start({initialPull:true});h.setOnline(true);await h.engine.syncNow();
  assert.equal(h.remote.calls.length,before);
  assert.equal(h.rows(sync.STORES[0])[0].batchId,queued.batchId);
  h.setIdentity({authenticated:true,offlineVerified:false,connection:'online'});
  await h.engine.syncNow();await h.engine.syncNow();
  assert.deepEqual(h.remote.calls.filter(x=>x.action==='sync.push').map(x=>x.payload.batchId),[queued.batchId]);
  assert.equal(h.remote.rows.get(key('invoices','sale')).value.total,115);
  assert.equal(h.remote.rows.get(key('payments','receipt')).value.amount,115);
  assert.equal(h.rows(sync.STORES[0]).length,0);
  h.engine.stop();
});

test('primary durable grant requires the accounting surface, seal, verified marker, explicit null expiry and primary access',async t=>{
  accountingHost(t);
  const h=harness({}, {mode:'remote'});
  await h.engine.start({initialPull:true});h.engine.stop();
  const before=h.remote.calls.length;
  h.advance(400*86400000);
  for(const patch of [{grantSeal:''},{offlineVerified:false},{offlineAccounting:false},{offlineExpiresAt:undefined},
    {offlineExpiresAt:20000},{currentAccount:{bookAccess:'second'}},{currentAccount:{bookAccess:'none'}},{app:'showroom'}]){
    globalThis.WFBusinessApp=patch.app||'accounting';
    h.setIdentity({authenticated:false,offlineVerified:true,offlineAccounting:true,offlineExpiresAt:null,grantSeal:'signed-accounting',
      currentAccount:{bookAccess:'first'},...patch});
    await assert.rejects(h.engine.start({initialPull:true}));
    assert.equal(h.engine.canWriteLocally(),false);
    h.engine.stop();
  }
  assert.equal(h.remote.calls.length,before);
});

test('warm primary reconnect waits for one shared permission check before upload and respects revoked access',async t=>{
  const emit=accountingHost(t);
  for(const access of ['both','second','none','showroom-only']){
    const h=harness({}, {mode:'remote'});
    let pending=false,checks=0,release;
    const check=new Promise(resolve=>{release=resolve;});
    globalThis.WFAccountAccess={service:h.client,isRevalidating:()=>pending,
      refresh(){checks++;return check;},whenRevalidated:()=>check};
    await h.engine.start({initialPull:true});
    const before=h.remote.calls.length;
    h.setOnline(false);emit('offline');h.advance(400*86400000);
    await localBatch(h,[record('invoices','order',{total:62})]);h.engine.afterCommit();
    pending=true;h.setOnline(true);emit('online');
    const [[id,wake]]=h.scheduled;
    assert.equal(wake.ms,0);
    h.scheduled.delete(id);wake.fn();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(checks,1);assert.equal(h.remote.calls.length,before);
    const first=h.engine.syncNow(),second=h.engine.syncNow();
    if(access==='showroom-only')h.client.appAllowed=app=>app==='showroom';
    h.setIdentity({lastVerifiedAt:20000,connection:'online',currentAccount:{bookAccess:access==='showroom-only'?'both':access}});
    pending=false;release();await Promise.all([first,second]);await h.engine.syncNow();
    if(access==='both'){
      assert.equal(h.remote.calls.filter(x=>x.action==='sync.push').length,1);
      assert.equal(h.rows(sync.STORES[0]).length,0);
    }else{
      assert.equal(h.remote.calls.length,before);
      assert.equal(h.rows(sync.STORES[0]).length,1);
      assert.equal(h.engine.canWriteLocally(),false);
    }
    h.engine.stop();
  }
});

test('primary reconnect reuses the batch ID if the network changed while a sale acknowledgement was in flight',async t=>{
  const emit=accountingHost(t);
  const h=harness({}, {mode:'remote'});
  await h.engine.start({initialPull:true});
  await localBatch(h,[record('invoices','sale',{total:72}),record('payments','receipt',{amount:72})]);
  const id=h.rows(sync.STORES[0])[0].batchId;
  const release=h.remote.pause(),first=h.engine.syncNow();
  while(!h.remote.calls.some(x=>x.action==='sync.push'))await new Promise(resolve=>setImmediate(resolve));
  h.setOnline(false);emit('offline');
  release();await first;
  assert.equal(h.remote.batches.size,1);
  assert.equal(h.rows(sync.STORES[0])[0].batchId,id);
  let checks=0;
  h.client.refresh=async()=>{checks++;h.setIdentity({lastVerifiedAt:30000,connection:'online'});};
  h.setOnline(true);emit('online');emit('focus');await h.engine.syncNow();
  assert.equal(checks,1);
  assert.deepEqual(h.remote.calls.filter(x=>x.action==='sync.push').map(x=>x.payload.batchId),[id,id]);
  assert.equal(h.remote.rows.get(key('invoices','sale')).revision,1);
  assert.equal(h.remote.rows.get(key('payments','receipt')).revision,1);
  assert.equal(h.rows(sync.STORES[0]).length,0);h.engine.stop();
});

test('temporary primary permission check failure keeps the queue writable and retries automatically',async t=>{
  const emit=accountingHost(t);
  const h=harness({}, {mode:'remote'});
  await h.engine.start({initialPull:true});
  const before=h.remote.calls.length;
  h.setOnline(false);emit('offline');await localBatch(h,[record('payments','p1',{amount:21})]);
  h.client.refresh=async()=>{throw Object.assign(Error('NETWORK'),{code:'NETWORK'});};
  h.setOnline(true);emit('online');await h.engine.syncNow();
  assert.equal(h.remote.calls.length,before);assert.equal(h.engine.canWriteLocally(),true);
  assert.equal(h.rows(sync.STORES[0]).length,1);
  const retry=[...h.scheduled.values()].find(task=>task.ms===2000);
  assert.ok(retry);
  await localBatch(h,[record('payments','p2',{amount:34})]);
  h.client.refresh=async()=>h.setIdentity({lastVerifiedAt:30000,connection:'online'});
  retry.fn();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.client.getSnapshot().lastVerifiedAt,30000);
  await h.engine.syncNow();
  assert.equal(h.remote.calls.filter(x=>x.action==='sync.push').length,2);
  assert.equal(h.rows(sync.STORES[0]).length,0);h.engine.stop();
});

test('offline employee startup rejects missing, incomplete and changed cached bindings without modifying data',async()=>{
  for(const condition of ['missing','incomplete','epoch','identity','expired']){
    const h=harness({products:[{id:'private',name:'Keep existing bytes'}]},{mode:'remote'});
    if(condition==='incomplete')await h.engine.start();
    else if(condition!=='missing'){
      h.remote.put('products','saved',{id:'saved',name:'Previously authorized'});
      await h.engine.start({initialPull:true});
    }
    h.engine.stop();
    const before=copy(h.rows(sync.STORES[1])),products=copy(h.rows('products')),calls=h.remote.calls.length;
    h.setIdentity({authenticated:false,offlineVerified:true,offlineExpiresAt:condition==='expired'?9999:20000,grantSeal:'signed-member-grant',
      ...(condition==='epoch'?{sessionVersion:2}:{}),...(condition==='identity'?{userId:'different-worker'}:{})});
    await assert.rejects(h.engine.start({initialPull:true}),condition);
    assert.deepEqual(h.rows(sync.STORES[1]),before,condition+' does not initialize or retire a cached binding');
    assert.deepEqual(h.rows('products'),products,condition+' does not overwrite old projection');
    assert.equal(h.remote.calls.length,calls,condition+' makes no server call');
    h.engine.stop();
  }
});

test('an interrupted first employee pull is not accepted as a completed offline copy',async()=>{
  const h=harness({}, {mode:'remote'});
  for(let n=0;n<120;n++)h.remote.put('products',n,{id:n,name:'Product '+n});
  const request=h.client.request;let pulls=0;
  h.client.request=async(action,payload,options)=>{
    if(action==='sync.pull'&&++pulls===2)throw Object.assign(Error('Network interrupted'),{code:'NETWORK_ERROR'});
    return request(action,payload,options);
  };
  await assert.rejects(h.engine.start({initialPull:true}));h.engine.stop();
  h.setIdentity({authenticated:false,offlineVerified:true,offlineExpiresAt:20000,grantSeal:'signed-member-grant'});
  await assert.rejects(h.engine.start({initialPull:true}),{code:'REMOTE_OFFLINE_COPY_REQUIRED'});
  assert.equal(h.rows('products').length,100,'partial bytes stay retained but are not exposed through startup');
  await assert.rejects(localBatch(h,[record('products','blocked',{name:'An incomplete copy cannot accept changes'})]));
  assert.equal(h.get('products','blocked'),undefined);
  h.engine.stop();
});

test('remote startup waits for the final page across bounded sync runs',async()=>{
  const h=harness({}, {mode:'remote'});
  for(let n=0;n<21;n++)h.remote.put('products',n,{id:n,name:'Product '+n});
  h.client.request=(action,payload)=>h.remote.request(action,action==='sync.pull'?{...payload,limit:1}:payload);
  await h.engine.start({initialPull:true});
  assert.equal(h.remote.calls.filter(c=>c.action==='sync.pull').length,21);
  assert.equal(h.rows('products').length,21);
  assert.equal(h.engine.canWriteLocally(),true);
  h.engine.stop();
});

test('a newly authenticated tab can use its completed remote copy if the pull loses connectivity',async()=>{
  const h=harness({}, {mode:'remote'});h.remote.put('products','p',{id:'p',name:'Table'});
  await h.engine.start({initialPull:true});h.engine.stop();
  const fresh=sync.create({getDB:async()=>h.db,client:h.client,crypto:webcrypto,isOnline:()=>true,isVisible:()=>true,
    setTimeout:()=>1,clearTimeout(){}});
  h.remote.fail(Object.assign(Error('NETWORK'),{code:'NETWORK'}));
  await fresh.start({initialPull:true});
  assert.equal(fresh.canWriteLocally(),true);assert.equal(h.get('products','p').name,'Table');
  await localBatch({...h,engine:fresh},[record('products','draft',{name:'Saved offline'})]);
  assert.equal(h.rows(sync.STORES[0]).length,1);
  await fresh.syncNow();assert.equal(h.remote.rows.get(key('products','draft')).value.name,'Saved offline');
  fresh.stop();h.setIdentity({sessionVersion:2});
  h.remote.fail(Object.assign(Error('NETWORK'),{code:'NETWORK'}));
  await assert.rejects(fresh.start({initialPull:true}),{code:'NETWORK'});
  assert.equal(fresh.canWriteLocally(),false);fresh.stop();
});

test('expiring an offline employee grant aborts local edits atomically',async()=>{
  const h=harness({}, {mode:'remote'});await h.engine.start({initialPull:true});h.engine.stop();
  h.setIdentity({authenticated:false,offlineVerified:true,offlineExpiresAt:10050,grantSeal:'signed-member-grant'});
  await h.engine.start({initialPull:true});h.advance(51);
  await assert.rejects(localBatch(h,[record('products','expired',{name:'No longer authorized'})]));
  assert.equal(h.get('products','expired'),undefined);assert.equal(h.rows(sync.STORES[0]).length,0);
  h.engine.stop();
});

test('explicit keep-local resolution rebases dependent batches against fresh revisions and preserves history',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('products','p',{id:'p',name:'Server'});
  await localBatch(h,[record('products','p',{name:'Local one'}),record('invoices','invoice-77',{invNo:'WOW-77'})]);
  await localBatch(h,[record('products','p',{name:'Local two'})]);await h.engine.syncNow();
  const first=h.rows(sync.STORES[0])[0],second=h.rows(sync.STORES[0])[1];
  await h.engine.resolveConflict(first.batchId,{strategy:'local'});
  const rebased=h.rows(sync.STORES[0]);assert.equal(rebased.length,1);assert.notEqual(rebased[0].batchId,first.batchId);assert.notEqual(rebased[0].batchId,second.batchId);
  assert.equal(rebased[0].operations.find(row=>row.store==='products').baseRevision,1);assert.equal(rebased[0].operations.find(row=>row.store==='products').value.name,'Local two');
  assert(h.rows(sync.STORES[2]).some(row=>row.resolved&&row.originalBatches.length===2));
  await h.engine.syncNow();assert.equal(h.remote.rows.get(key('products','p')).value.name,'Local two');
  assert.equal(h.remote.rows.get(key('invoices','invoice-77')).value.invNo,'WOW-77');assert.equal(h.engine.getSnapshot().conflicts,0);
});

test('explicit server resolution preserves discarded batches and keeps unrelated work queued',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('products','p',{id:'p',name:'Server'});
  await localBatch(h,[record('products','p',{name:'Local'}),record('invoices','new-invoice',{invNo:'X-2'})]);
  await localBatch(h,[record('products','p',{name:'Local newer'})]);await localBatch(h,[record('companies','independent',{name:'Untouched'})]);await h.engine.syncNow();
  const first=h.rows(sync.STORES[0])[0];await h.engine.resolveConflict(first.batchId,{strategy:'server'});
  assert.equal(h.get('products','p').name,'Server');assert.equal(h.get('invoices','new-invoice'),undefined);assert.equal(h.get('companies','independent').name,'Untouched');
  assert.equal(h.rows(sync.STORES[0]).length,1);const saved=await h.engine.exportConflict(first.batchId);
  assert.equal(saved.batches.length,2);assert.equal(saved.batches[0].operations.find(row=>row.store==='invoices').value.invNo,'X-2');
  await h.engine.syncNow();assert(h.remote.rows.has(key('companies','independent')));
});

test('conflict resolution refuses stale verification if a local edit arrived during server inspection',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('products','p',{id:'p',name:'Server'});await localBatch(h,[record('products','p',{name:'Local'})]);await h.engine.syncNow();
  const batch=h.rows(sync.STORES[0])[0],oldCalls=h.remote.calls.length,release=h.remote.pause();
  const resolving=h.engine.resolveConflict(batch.batchId,{strategy:'server'});while(h.remote.calls.length===oldCalls)await new Promise(resolve=>setImmediate(resolve));
  await localBatch(h,[record('products','p',{name:'New edit'})]);release();
  await assert.rejects(resolving,{code:'SYNC_QUEUE_CHANGED'});assert.equal(h.get('products','p').name,'New edit');assert.equal(h.rows(sync.STORES[0]).length,2);
});

test('workers cannot choose conflict overwrite resolutions',async()=>{
  const h=harness({}, {mode:'remote'});await h.engine.start({seedExisting:false});
  await assert.rejects(h.engine.resolveConflict('unknown',{strategy:'local'}),{code:'OWNER_REQUIRED'});
});

test('a shared IndexedDB lease prevents duplicate runners across two page instances',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  const second=sync.create({getDB:async()=>h.db,client:h.client,crypto:webcrypto,now:()=>10000,setTimeout:()=>1,clearTimeout(){}});
  await second.start({seedExisting:false});const release=h.remote.pause(),first=h.engine.syncNow();
  while(!h.remote.calls.length)await new Promise(resolve=>setImmediate(resolve));
  await second.syncNow();assert.equal(h.remote.calls.length,1);release();await first;second.stop();
});

test('push acknowledgements never advance the independent paginated pull cursor',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  for(let id=1;id<=120;id++)h.remote.put('products',id,{id,name:'Server '+id});
  await localBatch(h,[record('products','local',{name:'Local'})]);await h.engine.syncNow();
  const pulls=h.remote.calls.filter(row=>row.action==='sync.pull');assert.equal(pulls[0].payload.cursor,0);assert.equal(pulls.length,2);
  assert.equal(h.rows('products').length,121);assert.equal(h.get('products',1).name,'Server 1');
});

test('a media revision mismatch does not advance pull or cache bytes under the wrong revision',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.remote.put('media','m',{id:'m',storagePath:'old/path.png',kind:'image',size:3});
  const original=h.client.request;let mismatch=true;h.client.request=async(action,payload,options)=>{if(action==='media.download'&&mismatch){mismatch=false;throw Object.assign(Error('changed'),{code:'MEDIA_REVISION_MISMATCH',status:409});}return original(action,payload,options);};
  await h.engine.syncNow();assert.equal(h.get('media','m'),undefined);assert.equal(h.engine.getSnapshot().lastSyncAt,null);
  h.remote.put('media','m',{id:'m',storagePath:'new/path.png',kind:'image',size:3});await h.engine.syncNow();
  assert.equal(h.get('media','m').storagePath,'new/path.png');assert.equal(h.get('media','m').data,'data:image/png;base64,AQID');
});

test('remote sessions cannot attach the sync engine to an unscoped owner database',async()=>{
  const h=harness({products:[{id:'private',cost:500}]},{mode:'remote'});h.client.cacheName=()=> 'verified-worker-cache';
  await assert.rejects(h.engine.start({seedExisting:false}),{code:'REMOTE_DATABASE_SCOPE_MISMATCH'});
  assert.equal(h.get('products','private').cost,500);assert.equal(h.rows(sync.STORES[0]).length,0);assert.equal(h.remote.calls.length,0);
});

test('deterministically unsupported binary values remain visible as blocked work rather than retrying silently',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});await localBatch(h,[record('products','p',{customBinary:new Blob(['private bytes'])})]);
  await h.engine.syncNow();const batch=h.rows(sync.STORES[0])[0];assert.equal(batch.status,'conflict');assert.equal(batch.error,'UNSUPPORTED_MEDIA');
  const count=h.remote.calls.filter(row=>row.action==='sync.push').length;await h.engine.syncNow();assert.equal(h.remote.calls.filter(row=>row.action==='sync.push').length,count);
  const exported=await h.engine.exportConflict(batch.batchId);const binary=exported.batches[0].operations[0].value.customBinary;
  assert.equal(binary.__wowType,'Blob');assert.equal(binary.data,'data:application/octet-stream;base64,cHJpdmF0ZSBieXRlcw==');
});

test('signing out during an image download cancels applying its pending pull',async()=>{
  let entered,release;const started=new Promise(resolve=>{entered=resolve;}),hold=new Promise(resolve=>{release=resolve;});
  const h=harness({}, {mode:'remote',fetch:async()=>{entered();await hold;return {ok:true,blob:async()=>new Blob(['image'],{type:'image/png'})};}});
  await h.engine.start({seedExisting:false});h.remote.put('media','m',{id:'m',storagePath:'path.png',kind:'image',size:5});
  const running=h.engine.syncNow();await started;h.setIdentity({authenticated:false});release();await running;
  assert.equal(h.get('media','m'),undefined);assert.equal(h.engine.getSnapshot().connection,'auth-required');
});

test('duplicate invoice validation stays blocked and an explicit retry uses the owner correction without renumbering',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});await localBatch(h,[record('invoices','i',{invNo:'DUP-1'})]);
  h.remote.fail(Object.assign(Error('duplicate number'),{code:'DUPLICATE_INVOICE_NUMBER',status:409}));await h.engine.syncNow();
  const blocked=h.rows(sync.STORES[0])[0];assert.equal(blocked.status,'conflict');
  await localBatch(h,[record('invoices','i',{invNo:'CHOSEN-2'})]);await h.engine.resolveConflict(blocked.batchId,{strategy:'local'});await h.engine.syncNow();
  assert.equal(h.remote.rows.get(key('invoices','i')).value.invNo,'CHOSEN-2');assert.equal(h.rows(sync.STORES[0]).length,0);
  assert.equal((await h.engine.exportConflict(blocked.batchId)).batches[0].operations[0].value.invNo,'DUP-1');
});

test('owner verification during initial local database loading still attaches and seeds after loading completes',async()=>{
  const h=harness({products:[{id:'p',name:'Existing'}]},{authenticated:false}),release=h.pauseNextTransaction();
  const starting=h.engine.start({seedExisting:true});await new Promise(resolve=>setImmediate(resolve));
  h.setIdentity({authenticated:true});release();await starting;
  for(let i=0;i<20&&!h.engine.linkedScope();i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.engine.linkedScope()?.workspaceId,'workspace-a');
  // Wait for the same idempotent local startup to finish any seed transaction.
  await h.engine.start({seedExisting:true});assert(h.rows(sync.STORES[0]).length>0);
});

test('local startup with another cloud account stays usable and retains the original scoped outbox',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});h.setIdentity({workspaceId:'other-workspace'});
  await h.engine.start({seedExisting:true});await localBatch(h,[record('products','p',{name:'Local retained'})]);
  assert.equal(h.engine.getSnapshot().connection,'scope-mismatch');assert.equal(h.engine.linkedScope().workspaceId,'workspace-a');
  await h.engine.syncNow();assert.equal(h.remote.calls.length,0);assert.equal(h.rows(sync.STORES[0]).length,1);
});

test('a failed owner bootstrap blocks network pulls until legacy records are safely queued',async()=>{
  const h=harness({products:[{id:'p',name:'Existing owner data'}]});h.remote.put('products','p',{id:'p',name:'Other remote data'});h.failPut(sync.STORES[0]);
  await assert.rejects(h.engine.start({seedExisting:true}));assert.equal(h.get('products','p').name,'Existing owner data');
  h.setIdentity({authenticated:true});await h.engine.syncNow();assert.equal(h.remote.calls.length,0);assert.equal(h.get('products','p').name,'Existing owner data');
  await h.engine.start({seedExisting:true});await h.engine.syncNow();assert.equal(h.get('products','p').name,'Existing owner data');assert.equal(h.engine.getSnapshot().connection,'conflict');
});

test('a changed employee permission version reloads old records from zero, removes broader fields and quarantines unsent work',async()=>{
  const h=harness({}, {mode:'remote'}),request=h.client.request;
  h.remote.put('products','p',{id:'p',name:'Desk',unitCost:30});
  h.remote.put('payments','pay',{id:'pay',amount:90});
  h.client.request=async(action,payload,options)=>{
    const version=h.client.getSnapshot().sessionVersion,reply=await request(action,payload,options);
    if(action==='sync.pull'&&version!==2){
      reply.changes=reply.changes.filter(change=>change.store!=='payments');
      for(const change of reply.changes)if(change.value)delete change.value.unitCost;
    }
    return reply;
  };
  await h.engine.start({initialPull:true});
  assert.deepEqual(h.get('products','p'),{id:'p',name:'Desk'});assert.equal(h.get('payments','pay'),undefined);
  await localBatch(h,[record('products','offline',{name:'Unsent edit'})]);
  const oldBatch=h.rows(sync.STORES[0])[0];h.engine.stop();h.setIdentity({sessionVersion:2});
  await h.engine.start({initialPull:true});
  assert.equal(h.get('products','p').unitCost,30);assert.equal(h.get('payments','pay').amount,90);
  assert.equal(h.get('products','offline'),undefined);assert.equal(h.remote.rows.has(key('products','offline')),false);
  assert.equal(h.engine.getSnapshot().pending,0);assert.equal(h.engine.getSnapshot().quarantined,1);
  assert.deepEqual(h.rows(sync.STORES[2]).find(row=>row.reason==='PERMISSIONS_CHANGED').original,oldBatch);
  assert.deepEqual(await h.engine.listConflicts(),[]);await assert.rejects(h.engine.exportConflict(oldBatch.batchId),{code:'CONFLICT_NOT_FOUND'});
  h.engine.stop();h.setIdentity({sessionVersion:3});await h.engine.start({initialPull:true});
  assert.deepEqual(h.get('products','p'),{id:'p',name:'Desk'});assert.equal(h.get('payments','pay'),undefined);
  assert.equal(h.engine.getSnapshot().quarantined,1);assert.equal(h.engine.linkedScope().sessionVersion,3);
  assert.deepEqual(h.remote.calls.filter(call=>call.action==='sync.pull').map(call=>call.payload.cursor),[0,0,0]);
  await localBatch(h,[record('products','new',{name:'New permission version'})]);await h.engine.syncNow();
  assert.deepEqual(h.remote.calls.filter(call=>call.action==='sync.push').map(call=>call.payload.operations[0].id),['new']);
});

test('upgrading an employee database without a stored permission version is atomic and preserves the original pending batch',async()=>{
  const h=harness({payments:[{id:'old',amount:250}]},{mode:'remote'}),[outbox,meta,conflicts]=sync.STORES;
  const scope=JSON.stringify(['remote','workspace-a','owner-a']);
  const binding={id:'binding',schemaVersion:1,mode:'remote',workspaceId:'workspace-a',userId:'owner-a',scope,deviceId:'legacy'};
  const pending={id:'batch:1',batchId:'legacy-edit',scope,deviceId:'legacy',status:'pending',operations:[{store:'payments',id:'old',kind:'put',value:{id:'old',amount:250},baseRevision:0}]};
  await new Promise((resolve,reject)=>{
    const tx=h.db.transaction([outbox,meta],'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore(meta).put(binding);tx.objectStore(meta).put({id:'scope:'+scope,scope,cursor:70,nextOrdinal:2});tx.objectStore(outbox).put(pending);
  });
  h.failPut(conflicts);await assert.rejects(h.engine.start({initialPull:true}));
  assert.deepEqual(h.get(meta,'binding'),binding);assert.deepEqual(h.get(outbox,pending.id),pending);assert.equal(h.get('payments','old').amount,250);assert.equal(h.remote.calls.length,0);
  await h.engine.start({initialPull:true});
  assert.equal(h.get('payments','old'),undefined);assert.equal(h.get(meta,'scope:'+scope),undefined);
  assert.deepEqual(h.rows(conflicts)[0].original,pending);assert.equal(h.rows(outbox).length,0);
  assert.deepEqual(h.remote.calls.map(call=>[call.action,call.payload.cursor]),[['sync.pull',0]]);
});

test('a stale tab cannot restore a broader projected response, enqueue an edit or downgrade the saved binding',async()=>{
  const h=harness({}, {mode:'remote'});
  await h.engine.start({initialPull:true});h.remote.put('payments','bill',{id:'bill',amount:70});
  const before=h.remote.calls.length,release=h.remote.pause(),oldRun=h.engine.syncNow();
  while(h.remote.calls.length===before)await new Promise(resolve=>setImmediate(resolve));
  const freshClient={...h.client,getSnapshot:()=>({...h.client.getSnapshot(),authenticated:true,sessionVersion:2}),
    subscribe:()=>()=>{},request:async(action,payload)=>{
      const reply=await h.remote.request(action,payload);
      if(action==='sync.pull')reply.changes=reply.changes.filter(change=>change.store!=='payments');
      return reply;
    }};
  const fresh=sync.create({getDB:async()=>h.db,client:freshClient,crypto:webcrypto,setTimeout:()=>1,clearTimeout(){}});
  await fresh.start({initialPull:true});release();await oldRun;
  assert.equal(h.get('payments','bill'),undefined);assert.deepEqual(h.invalidations,['SESSION_REVOKED']);
  h.setIdentity({authenticated:true});await assert.rejects(localBatch(h,[record('payments','stale',{amount:1})]),{code:'SESSION_REVOKED'});
  assert.equal(h.get('payments','stale'),undefined);await assert.rejects(h.engine.start(),{code:'SESSION_REVOKED'});
  assert.equal(h.get(sync.STORES[1],'binding').sessionVersion,2);fresh.stop();h.engine.stop();
});

test('owner bootstraps and restores retain their origin through retries, while worker edits can only be live',async()=>{
  const h=harness({products:[{id:'p',name:'Existing'}]});await h.engine.start({seedExisting:true});
  await localBatch(h,[record('companies','restored',{name:'Restore'})],{origin:'restore'});
  await localBatch(h,[record('products','new',{name:'Live'})]);
  assert.deepEqual(h.rows(sync.STORES[0]).map(row=>row.origin),['bootstrap','restore','live']);
  const original=h.client.request;let drop=true;
  h.client.request=async(action,payload,options)=>{
    const reply=await original(action,payload,options);
    if(drop&&action==='sync.push'){drop=false;throw Object.assign(Error('lost acknowledgement'),{code:'NETWORK'});}return reply;
  };
  await h.engine.syncNow();await h.engine.syncNow();
  const pushes=h.remote.calls.filter(call=>call.action==='sync.push').map(call=>call.payload);
  assert.deepEqual(pushes.map(batch=>batch.origin),['bootstrap','bootstrap','restore','live']);assert.deepEqual(pushes[0],pushes[1]);
  const worker=harness({}, {mode:'remote'});await worker.engine.start();
  for(const origin of ['bootstrap','restore'])await assert.rejects(localBatch(worker,[record('products','p',{name:'Uncommitted'})],{origin}),{code:'INVALID_SYNC_ORIGIN'});
  assert.equal(worker.get('products','p'),undefined);assert.equal(worker.rows(sync.STORES[0]).length,0);
  await localBatch(worker,[record('products','p',{name:'Worker edit'})]);await worker.engine.syncNow();
  assert.equal(worker.remote.calls.find(call=>call.action==='sync.push').payload.origin,'live');
});

test('a live owner correction stays live when it resolves a bootstrap conflict, including after an owner session version change',async()=>{
  const h=harness({products:[{id:'p',name:'Bootstrap'}]});
  h.remote.put('products','p',{id:'p',name:'Server'});await h.engine.start({seedExisting:true});
  await localBatch(h,[record('products','p',{name:'Owner correction'})]);
  const binding=h.engine.linkedScope().scopeKey;h.setIdentity({sessionVersion:2});await h.engine.start();
  assert.equal(h.engine.linkedScope().scopeKey,binding);assert.equal(h.engine.getSnapshot().quarantined,0);
  await h.engine.syncNow();const held=h.rows(sync.STORES[0])[0];await h.engine.resolveConflict(held.batchId,{strategy:'local'});
  await h.engine.syncNow();assert.equal(h.remote.calls.filter(call=>call.action==='sync.push').at(-1).payload.origin,'live');
  assert.equal(h.remote.rows.get(key('products','p')).value.name,'Owner correction');
});

test('a delayed sync authorization failure cannot revoke a newer login for the same employee and permissions',async()=>{
  const h=harness({}, {mode:'remote'});h.setIdentity({authGeneration:1});await h.engine.start();
  const request=h.client.request;let arrived,release;
  const pending=new Promise(resolve=>{arrived=resolve;}),hold=new Promise(resolve=>{release=resolve;});
  h.client.request=async()=>{arrived();await hold;throw Object.assign(Error('Old login expired'),{code:'SESSION_REVOKED',status:401});};
  const running=h.engine.syncNow();await pending;
  h.setIdentity({authGeneration:2});h.client.request=request;release();await running;
  assert.equal(h.client.getSnapshot().authenticated,true);assert.deepEqual(h.invalidations,[]);
  await h.engine.syncNow();assert.equal(h.engine.getSnapshot().connection,'idle');
});

test('invoice delivery requires the displayed buyer and invoice to match acknowledged records',async()=>{
  const h=harness();await h.engine.start({seedExisting:false});
  const refs=[{store:'invoices',id:7,matches:row=>row.invNo==='F-7'},{store:'companies',id:'7',matches:row=>row.email==='buyer@example.test'}];
  await localBatch(h,[record('invoices',7,{invNo:'F-7'}),record('companies','7',{email:'buyer@example.test'})]);
  await assert.rejects(h.engine.confirmedRevisions(refs),/SYNC_REQUIRED/);
  await h.engine.syncNow();assert.deepEqual(await h.engine.confirmedRevisions(refs),[1,1]);
  await assert.rejects(h.engine.confirmedRevisions([refs[0],{...refs[1],matches:()=>false}]),/SYNC_REQUIRED/);
  h.remote.put('companies','7',{id:'7',email:'buyer-changed@example.test'});await h.engine.syncNow();
  await assert.rejects(h.engine.confirmedRevisions(refs),/SYNC_REQUIRED/);
});

test('business update resumes only a completed copy of the same authorized revision and refreshes in the background',async()=>{
  const h=harness({}, {mode:'remote'}),options={initialPull:true,resumeComplete:true};
  h.remote.put('products','p',{id:'p',name:'First'});
  await h.engine.start(options);h.engine.stop();
  const count=h.remote.calls.length;
  assert.equal(h.get('products','p').name,'First');
  h.remote.put('products','p',{id:'p',name:'Next'});
  const timers=new Map();
  const fresh=sync.create({getDB:async()=>h.db,client:h.client,crypto:webcrypto,isOnline:()=>true,isVisible:()=>true,
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms;},clearTimeout:ms=>timers.delete(ms)});
  await fresh.start(options);
  assert.equal(h.remote.calls.length,count);
  assert.equal(h.get('products','p').name,'First');
  assert.equal(fresh.canWriteLocally(),true);
  timers.get(0)();await fresh.syncNow();
  assert.equal(h.get('products','p').name,'Next');fresh.stop();
  h.setIdentity({sessionVersion:2});
  h.remote.fail(Object.assign(Error('NETWORK'),{code:'NETWORK'}));
  await assert.rejects(fresh.start(options),{code:'NETWORK'});
  assert.equal(fresh.canWriteLocally(),false);fresh.stop();
});

test('parallel image hydration has three slots and a failed read cannot commit part of a page',async()=>{
  let peak=0,active=0,rejectFirst=true;
  const h=harness({},{fetch:async url=>{
    active++;peak=Math.max(peak,active);
    try{
      await new Promise(resolve=>setTimeout(resolve,8));
      if(rejectFirst&&url.endsWith('0.png'))throw new TypeError('network');
      return {ok:true,blob:async()=>new Blob([url.at(-5)],{type:'image/png'})};
    }finally{active--;}
  }});
  await h.engine.start({seedExisting:false});
  for(let i=0;i<7;i++)h.remote.put('media','m'+i,{id:'m'+i,storagePath:'work/'+i+'.png'});
  await h.engine.syncNow();
  assert.equal(peak,3);assert.equal(active,0);assert.equal(h.commits.length,0);
  for(let i=0;i<7;i++)assert.equal(h.get('media','m'+i),undefined);
  rejectFirst=false;await h.engine.syncNow();
  assert.equal(peak,3);
  for(let i=0;i<7;i++)assert.equal(h.get('media','m'+i).data,'data:image/png;base64,'+btoa(String(i)));
  h.engine.stop();
});

// Separate device databases and authenticated clients. Only the transport's
// ledger is shared. Apply the production read/write policy at its boundary.
async function accountingSession(t,remote,role){
  const policy=require('../accounts-policy.js'),data=require('../accounts-data-policy.js');
  const h=harness({},{mode:'remote',remote});
  const account={id:role+'-a',role,status:'active',bookAccess:'both',permissions:policy.presets(role)};
  h.db.name='WowFurnitureRemoteDB_v1_workspace-a_'+account.id;
  h.setIdentity({role,userId:account.id,currentAccount:account,authGeneration:1,connection:'online'});
  h.client.appAllowed=app=>app==='accounting';
  h.client.request=async(action,payload,options)=>{
    const auth=h.client.getSnapshot();
    if(!auth.authenticated||auth.workspaceId!=='workspace-a'||auth.userId!==account.id)
      throw Object.assign(Error('Unauthorized session'),{code:'ACCESS_DENIED',status:403});
    if(action==='sync.push')for(const op of payload.operations){
      const before=remote.rows.get(key(op.store,op.id))?.value;
      data.validateWrite(account,{...op,type:op.kind},before,op.value);
    }
    const reply=await remote.request(action,payload,options);
    for(const change of reply.changes||[])if(!change.deleted)
      change.value=data.projectRead(account,change.store,change.value);
    return reply;
  };
  t.after(()=>h.engine.stop());
  await h.engine.start({initialPull:true});
  // A fresh scoped database can announce a projection reset on first attach.
  assert(h.commits.every(event=>event.projectionReset===true&&!event.changes.length));
  h.commits.length=0;
  return h;
}

test('two accounting sessions converge after offline edits and notify the receiver once per change, including deletion',async t=>{
  accountingHost(t);
  const remote=server(),owner=await accountingSession(t,remote,'owner'),manager=await accountingSession(t,remote,'manager');
  assert.notEqual(owner.db,manager.db);
  assert.notEqual(owner.client,manager.client);
  const item=(id,name)=>record('products',id,{name,type:'coffee_table'});
  const notice=(id,deleted=false)=>({stores:['products'],changes:[{store:'products',id,deleted}]});
  const [outbox]=sync.STORES;
  await localBatch(owner,[item('p','Oak')]);await owner.engine.syncNow();
  assert.equal(manager.get('products','p'),undefined);
  await manager.engine.syncNow();await manager.engine.syncNow();
  assert.deepEqual(manager.get('products','p'),owner.get('products','p'));
  assert.deepEqual(manager.commits,[notice('p')]);

  // Restart the second session against its completed, signed local copy.
  manager.engine.stop();manager.setOnline(false);
  manager.setIdentity({authenticated:false,offlineVerified:true,offlineAccounting:true,offlineExpiresAt:null,
    grantSeal:'signed-accounting',connection:'offline',authGeneration:2});
  await manager.engine.start({initialPull:true});
  const calls=remote.calls.length;
  await localBatch(manager,[item('p','Walnut')]);manager.engine.afterCommit();
  const queued=manager.rows(outbox)[0];
  assert.equal(queued.operations[0].baseRevision,1);
  assert.equal(manager.get('products','p').name,'Walnut');
  manager.engine.stop();await manager.engine.start({initialPull:true});
  manager.setOnline(true);await manager.engine.syncNow();
  assert.equal(remote.calls.length,calls,'network recovery alone cannot authorize a cached grant');
  assert.equal(manager.rows(outbox)[0].batchId,queued.batchId);
  assert.equal(owner.get('products','p').name,'Oak');

  await localBatch(owner,[item('q','Maple')]);await owner.engine.syncNow();
  const ownerEvents=owner.commits.length;
  manager.setIdentity({authenticated:true,offlineVerified:false,connection:'online',authGeneration:3});
  await manager.engine.syncNow();await manager.engine.syncNow();
  assert.equal(remote.calls.filter(call=>call.action==='sync.push'&&call.payload.batchId===queued.batchId).length,1);
  assert.deepEqual(manager.rows(outbox),[]);
  assert.equal(manager.get('products','q').name,'Maple');
  assert.deepEqual(manager.commits.filter(event=>event.changes.some(change=>change.id==='q')),[notice('q')]);
  await owner.engine.syncNow();await owner.engine.syncNow();
  assert.equal(owner.get('products','p').name,'Walnut');
  assert.deepEqual(owner.commits.slice(ownerEvents),[notice('p')]);

  const managerEvents=manager.commits.length;
  await localBatch(owner,[{kind:'delete',store:'products',id:'p'}]);await owner.engine.syncNow();
  assert.equal(manager.get('products','p').name,'Walnut');
  await manager.engine.syncNow();await manager.engine.syncNow();
  assert.equal(manager.get('products','p'),undefined);
  assert.equal(manager.get('products','q').name,'Maple');
  assert.deepEqual(manager.commits.slice(managerEvents),[notice('p',true)]);
  assert.equal(remote.rows.get(key('products','p')).revision,3);
  assert.equal(remote.rows.get(key('products','p')).deleted,true);
  for(const session of [owner,manager]){
    const before=session.commits.length;
    await Promise.all([session.engine.syncNow(),session.engine.syncNow()]);
    assert.equal(session.commits.length,before,'empty polls must not invalidate active views');
    assert.equal(session.engine.getSnapshot().conflicts,0);
  }
});

test('an accounting session switching workspaces rejects a delayed peer pull and cannot reuse its old cache',async t=>{
  accountingHost(t);
  const remote=server(),owner=await accountingSession(t,remote,'owner'),manager=await accountingSession(t,remote,'manager');
  await localBatch(owner,[record('products','p',{name:'Workspace A',type:'coffee_table'})]);
  await owner.engine.syncNow();
  const release=remote.pause(),before=remote.calls.length;
  const request=manager.client.request;
  let arrived;
  const started=new Promise(resolve=>{arrived=resolve;});
  manager.client.request=(...args)=>{const response=request(...args);arrived();return response;};
  const pulling=manager.engine.syncNow();
  try{
    await Promise.race([started,pulling]);
    assert.equal(remote.calls[before]?.action,'sync.pull');
    manager.setIdentity({workspaceId:'workspace-b',authGeneration:2});
  }finally{release();}
  await pulling;
  assert.equal(manager.get('products','p'),undefined);
  assert.deepEqual(manager.commits,[]);
  assert.equal(manager.engine.canWriteLocally(),false);
  manager.engine.stop();
  await assert.rejects(manager.engine.start({initialPull:true}),{code:'REMOTE_DATABASE_SCOPE_MISMATCH'});
  assert.equal(remote.calls.length,before+1);
  assert.equal(owner.get('products','p').name,'Workspace A');
  assert.equal(manager.get('products','p'),undefined);
});

test('accounting saves keep a due reconnect and a fixed first wake during an edit burst',async t=>{
  const emit=accountingHost(t);
  const h=harness();
  t.after(()=>h.engine.stop());
  await h.engine.start();
  h.setOnline(false);emit('offline');
  await localBatch(h,[record('invoices','sale',{total:32})]);h.engine.afterCommit();
  assert.equal(h.scheduled.size,0);
  h.setOnline(true);emit('online');
  const [[wake,timer]]=h.scheduled;
  assert.equal(timer.ms,0);
  await localBatch(h,[record('payments','receipt',{invoiceId:'sale',amount:12})]);h.engine.afterCommit();
  assert.deepEqual([...h.scheduled.keys()],[wake],'the local save must not postpone reconnect');
  h.scheduled.delete(wake);timer.fn();await h.engine.syncNow();
  assert.equal(h.remote.batches.size,2);
  assert.equal(h.engine.getSnapshot().pending,0);
  await localBatch(h,[record('products',1,{name:'A'})]);h.engine.afterCommit();
  const [[first,dispatch]]=h.scheduled;
  assert.equal(dispatch.ms,0);
  for(let id=2;id<=4;id++){
    h.advance(40);
    await localBatch(h,[record('products',id,{name:'B'})]);h.engine.afterCommit();
    assert.deepEqual([...h.scheduled.keys()],[first]);
  }
  h.scheduled.delete(first);dispatch.fn();await h.engine.syncNow();
  assert.equal(h.remote.batches.size,6);
  assert.equal(h.remote.calls.filter(c=>c.action==='sync.push').length,6);
  assert.equal(h.rows(sync.STORES[0]).length,0);
});

test('a committed accounting save sends before the next pull page',async t=>{
  accountingHost(t);
  const h=harness({}, {mode:'remote'});
  t.after(()=>h.engine.stop());
  await h.engine.start({initialPull:true});
  for(let id=0;id<101;id++)h.remote.put('products','remote-'+id,{id:'remote-'+id});
  const from=h.remote.calls.length;
  const release=h.remote.pause();
  const pulling=h.engine.syncNow();
  while(h.remote.calls.length===from)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.remote.calls.at(-1).action,'sync.pull');
  await localBatch(h,[record('invoices','local-sale',{invNo:'QA-SALE'})]);
  h.engine.afterCommit();
  assert.equal(await h.engine.recordStatuses('invoices',['local-sale']).then(states=>states.get('local-sale')),'queued');
  release();
  await pulling;
  assert.deepEqual(h.remote.calls.slice(from).map(call=>call.action),['sync.pull']);
  const [[wake,dispatch]]=h.scheduled;
  assert.equal(dispatch.ms,0);
  h.scheduled.delete(wake);
  dispatch.fn();
  await h.engine.syncNow();
  assert.deepEqual(h.remote.calls.slice(from).map(call=>call.action),['sync.pull','sync.push','sync.pull']);
  assert.equal(h.remote.batches.size,1);
  assert.equal(h.rows('products').length,101);
  assert.equal((await h.engine.recordStatuses('invoices',['local-sale'])).get('local-sale'),'synced');
});

test('accounting local edits preserve the existing network backoff after a failed read',async t=>{
  accountingHost(t);
  const h=harness();
  t.after(()=>h.engine.stop());
  await h.engine.start();
  h.remote.fail(Object.assign(Error('offline'),{code:'NETWORK'}));
  await h.engine.syncNow();
  const [[retry,task]]=h.scheduled;
  assert.equal(task.ms,2000);
  await localBatch(h,[record('invoices','i',{total:20})]);h.engine.afterCommit();
  assert.deepEqual([...h.scheduled.keys()],[retry]);
  assert.deepEqual(h.remote.calls.map(c=>c.action),['sync.pull']);
  h.advance(2000);h.scheduled.delete(retry);task.fn();await h.engine.syncNow();
  assert.equal(h.remote.batches.size,1);
  assert.equal(h.engine.getSnapshot().pending,0);
});

test('offline accounting coalesces pending reads without rescanning history or counting after stop',async t=>{
  const emit=accountingHost(t),h=harness({},{mode:'remote'});
  t.after(()=>h.engine.stop());
  await h.engine.start({initialPull:true});
  const calls=h.remote.calls.length;
  h.setOnline(false);emit('offline');
  const transaction=h.db.transaction;
  const reads=[];
  h.db.transaction=function(names,mode){
    if(mode==='readonly'&&names.includes(sync.STORES[0]))reads.push(names);
    return transaction.call(this,names,mode);
  };
  for(let i=0;i<32;i++)await localBatch(h,[record('invoices',i,{total:i+1})]);
  for(let i=0;i<32;i++)h.engine.afterCommit();
  for(let i=0;i<20&&h.engine.getSnapshot().pending!==32;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.engine.getSnapshot().pending,32);
  assert.equal(reads.length,1);
  assert.ok(reads[0].includes(sync.STORES[1]),'remote read keeps the metadata binding guard');
  assert.ok(!reads[0].includes(sync.STORES[2]),'local enqueue does not modify conflict history');
  await localBatch(h,[record('payments','p',{amount:14})]);
  const release=h.pauseNextTransaction();
  h.engine.afterCommit();await new Promise(resolve=>setImmediate(resolve));
  h.engine.stop();release();
  for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.engine.getSnapshot().pending,32);
  assert.equal(h.rows(sync.STORES[0]).length,33);
  assert.equal(h.remote.calls.length,calls);
  assert.equal(h.scheduled.size,0);
});
