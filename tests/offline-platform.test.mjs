import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {projectDelta,projectPage} from '../supabase/functions/wow-cloud/modules/delta.mjs';
import {createFilesActions} from '../supabase/functions/wow-cloud/modules/files.mjs';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
const require=createRequire(import.meta.url),Store=require('../modules/platform/offline/store.js'),Transport=require('../modules/platform/offline/transport.js');
const uu=randomUUID;
const pause=()=>{let release;const promise=new Promise(r=>{release=r;});return {promise,release};};
const network=()=>Object.assign(Error('NETWORK'),{code:'NETWORK',status:0});
const defaultId=()=>({owner:'owner-A/workspace-A/local-A',scope:'principal-epoch-1',runtime:'run-1',cloudVersion:1,localVersion:1,verifiedAt:1000});
function harness(options={}) {
  const clock=options.clock||{ms:2000},factory=options.factory||new IDBFactory(),timers=new Map(),calls=[];
  let count=0,id=options.id||defaultId(),online=options.online??true,visible=true;
  let allowed=()=>true,handler=options.remote||(()=>({ok:true})),persistCalls=0;
  const store=options.store||Store.create({indexedDB:factory,now:()=>clock.ms,limits:options.limits,uuid:uu});
  const manager={estimate:async()=>({quota:options.quota??8*1024**3,usage:options.usage}),persisted:async()=>false,persist:async()=>{persistCalls++;return true;}};
  const engine=Transport.create({identity:()=>id,can:p=>allowed(p),remote:async(action,p,guard)=>{
    guard();calls.push({action,p:structuredClone(p)});return handler(action,p);
  },store,crypto:webcrypto,storageManager:manager,channel:null,now:()=>clock.ms,random:()=>0.5,isOnline:()=>online,isVisible:()=>visible,
  setTimeout(fn,ms){timers.set(++count,{fn,ms});return count;},clearTimeout:key=>timers.delete(key),
  revalidating:options.revalidating,whenRevalidated:options.whenRevalidated,
  verifySession:async()=>{id={...id,verifiedAt:++clock.ms};}});
  engine.start();
  return {factory,engine,store,calls,clock,timers,view:route=>engine.view(route),setOnline(v){online=v;engine.resumed();},hide(v){visible=!v;engine.resumed();},
    advance(n){clock.ms+=n;},setId(next){id=next;engine.update();},setAllowed(fn){allowed=fn;},remote(fn){handler=fn;},persistCalls:()=>persistCalls};
}
async function rows(store,name) {
  const db=await store.open();
  return new Promise((resolve,reject)=>{const req=db.transaction(name).objectStore(name).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}

test('coalesced reads use normalized query scope, bounded freshness, authorized delta hydration and full recovery',async()=>{
  const h=harness(),api=h.view('chat.view'),roomId=uu(),other=uu(),hold=pause();
  let feed={messages:[{id:'1',text:'one'}],more:false,prefs:{},typing:[]},staleOnce=false;
  h.remote(async(action,p)=>{assert.equal(action,'chat.feed');await hold.promise;
    if (p._known && staleOnce){staleOnce=false;return {_delta:{base:'invalid',field:'messages',unchanged:true}};}
    return projectDelta(feed,'messages',p._known);});
  const a=api.request('chat.feed',{roomId}),b=api.request('chat.feed',{mentioned:false,query:'',roomId});hold.release();
  const result=await Promise.all([a,b]);assert.equal(h.calls.length,1);assert(result.every(r=>r._sync.source==='server'));
  assert.equal((await api.request('chat.feed',{roomId}))._sync.stale,false);assert.equal(h.calls.length,1);
  feed.messages=[{id:'9',text:'new'}];h.advance(5000);
  const changed=await api.request('chat.feed',{roomId});assert.deepEqual(changed.messages,feed.messages);
  assert.match(h.calls.at(-1).p._known.revision,/^[a-f0-9]{64}$/);
  staleOnce=true;await api.request('chat.feed',{roomId},{refresh:true});assert.equal(h.calls.length,4);assert.equal(h.calls.at(-1).p._known,undefined);
  h.setOnline(false);const saved=await api.request('chat.feed',{roomId});
  assert.equal(saved._sync.source,'device');assert.equal(saved._sync.stale,true);assert.deepEqual(saved.messages,feed.messages);
  await assert.rejects(api.request('chat.feed',{roomId:other}),{code:'OFFLINE_NOT_CACHED'});
  await assert.rejects(api.request('chat.feed',{roomId,query:'different'}),{code:'OFFLINE_NOT_CACHED'});
  h.engine.dispose();
});

test('saved presentation reads return immediately without network and respect mutation, revocation and account fences',async()=>{
  const h=harness(),api=h.view('chat.view'),roomId=uu();
  h.remote(()=>({messages:[{id:'1',text:'authorized saved message'}],prefs:{},typing:[]}));
  await api.request('chat.feed',{roomId});h.advance(9000);
  const hold=pause();h.remote(async()=>{await hold.promise;return {messages:[{id:'2',text:'fresh message'}],prefs:{},typing:[]};});
  const refresh=api.request('chat.feed',{roomId});
  const saved=await api.readCached('chat.feed',{roomId});
  assert.equal(saved.messages[0].text,'authorized saved message');assert.equal(saved._sync.stale,true);
  assert.equal(await api.readCached('chat.asset',{assetId:uu()}),null,'signed URLs are not cache preview sources');
  hold.release();await refresh;
  h.remote(()=>({ok:true}));await api.request('chat.edit',{roomId,messageId:'2',text:'edited'});
  assert.equal(await api.readCached('chat.feed',{roomId}),null,'invalidated text is never returned as a preview');
  h.setAllowed(p=>p!=='chat.view');
  assert.equal(api.cacheAuthorized(),false);await assert.rejects(api.readCached('chat.feed',{roomId}),{code:'AUTH_REQUIRED'});
  h.setAllowed(()=>true);h.setId({...defaultId(),owner:'owner-B',scope:'other-account',runtime:'run-B'});
  await assert.rejects(api.readCached('chat.feed',{roomId}),{code:'AUTH_REQUIRED'});
  assert.equal(await h.view('chat.view').readCached('chat.feed',{roomId}),null);
  api.dispose();h.engine.dispose();
});

test('private responses and expiring messages stay out of storage; signed endpoints and assistant requests are live only',async()=>{
  const h=harness(),api=h.view('chat.view'),roomId=uu(),url='https://private.invalid/storage/v1/object/sign/name?token=sensitive';
  h.remote((a,p)=>a==='chat.feed'?{messages:[{id:'1',text:'kept',reply:{text:'ephemeral quote',expiresAt:'2030-01-01'}},
    {id:'2',text:'disappearing',expiresAt:'2030-01-01'}],typing:[{person:'Typing now'}]}:a==='chat.members'?{members:[],extra:{access_token:'sensitive credential'}}:
    a==='chat.rooms'?{rooms:[{id:roomId,last:{text:'preview secret',expiresAt:'2030-01-01'}}]}:{url});
  await api.request('chat.feed',{roomId});await api.request('chat.rooms');await api.request('chat.members',{roomId});
  for(const action of ['chat.asset','chat.people','assistant.ask','assistant.history']) {
    await api.request(action,{});await api.request(action,{});
    assert.equal(h.calls.filter(call=>call.action===action).length,2);
  }
  h.setOnline(false);
  assert.deepEqual((await api.request('chat.feed',{roomId})).messages,[{id:'1',text:'kept',reply:null}]);
  assert.deepEqual((await api.request('chat.feed',{roomId})).typing,[]);
  assert.equal((await api.request('chat.rooms')).rooms[0].last,null);
  await assert.rejects(api.request('chat.members',{roomId}),{code:'OFFLINE_NOT_CACHED'});
  await assert.rejects(api.request('chat.asset',{}),{code:'NETWORK'});
  assert.doesNotMatch(JSON.stringify(await rows(h.store,'content')),/ephemeral quote|disappearing|preview secret|sensitive|Typing now/);
  assert.equal((await rows(h.store,'jobs')).length,0);h.engine.dispose();
});

test('pending financial instructions remain separate from posted balances and conflicts preserve the original draft',async()=>{
  const h=harness(),api=h.view('finance.view'),receipts=[],commandId=uu();
  api.subscribeReceipts(r=>receipts.push(r));h.remote((a)=>a==='finance.list'?{items:[{balance:'11.00'}]}:{ok:true});
  await api.request('finance.list',{tab:'boxes'});h.setOnline(false);
  const p={commandId,amount:'21.00',box:'main:USD'};
  const ack=await api.request('finance.transaction',p);
  assert.deepEqual(ack,{queued:true,commandId,queueId:ack.queueId});assert(!('balance' in ack));
  assert.equal((await api.request('finance.list',{tab:'boxes'})).items[0].balance,'11.00');
  assert.equal((await api.request('finance.transaction',{amount:'21.00',commandId,box:'main:USD'})).queueId,ack.queueId);
  await assert.rejects(api.request('finance.transaction',{...p,amount:'99.00'}),{code:'IDEMPOTENCY_MISMATCH'});
  h.remote(()=>{throw Object.assign(Error('INVALID_INSUFFICIENT_BALANCE'),{code:'INVALID_INSUFFICIENT_BALANCE',status:422});});
  h.setOnline(true);await api.syncNow();
  assert.equal(receipts.length,1);assert.equal(receipts[0].status,'conflict');assert.equal(receipts[0].commandId,commandId);
  assert.equal((await api.listOutbox())[0].status,'conflict');assert.equal((await api.getDraft(ack.queueId)).payload.amount,'21.00');
  await api.syncNow();assert.equal(h.calls.filter(c=>c.action==='finance.transaction').length,1);
  await api.discardDraft(ack.queueId);assert.deepEqual(await api.listOutbox(),[]);h.engine.dispose();
});

test('an immediate text admission remains private to its account and a revoked edit right prevents any queued delivery',async()=>{
  const h=harness(),api=h.view('chat.view');
  const p={requestId:uu(),roomId:uu(),text:'Private held text',draftRevision:'2',draftWriteId:uu()};
  const receipt=await api.request('chat.send',p,{localTextReceipt:true});
  assert.equal(receipt.queued,true);assert.equal(receipt.requestId,p.requestId);assert.equal(h.calls.length,0);
  assert.equal((await api.getDraft(receipt.queueId)).payload.draftWriteId,p.draftWriteId);
  const other=harness({factory:h.factory,id:{...defaultId(),owner:'other/account',runtime:'other-runtime'}});
  const foreign=other.view('chat.view');assert.deepEqual(await foreign.listOutbox(),[]);
  await assert.rejects(foreign.getDraft(receipt.queueId),{code:'DRAFT_UNAVAILABLE'});await other.engine.run();assert.equal(other.calls.length,0);
  h.setAllowed(permission=>permission!=='chat.edit');await h.engine.run();
  assert.equal(h.calls.length,0);assert.equal((await rows(h.store,'jobs'))[0].status,'quarantined');
  assert.deepEqual(await api.listOutbox(),[]);h.engine.dispose();other.engine.dispose();
});

test('a crashed lease holder cannot double-post across tabs and a late acknowledgement cannot win a newer lease',async()=>{
  const h=harness({online:false}),p={requestId:uu(),roomId:uu(),text:'@maker draft',draftRevision:'4',mentionIds:[uu()]},api=h.view('chat.view'),ack=await api.request('chat.send',p);
  assert.equal(h.calls.length,0,'queuing a chat send with its draft version and chosen mention needs no network read');
  const h2=harness({clock:h.clock,factory:h.factory,online:true}),api2=h2.view('chat.view'),started=pause(),finish=pause();
  h.setOnline(true);h.remote(async()=>{started.release();await finish.promise;return {id:'18'};});
  const first=api.syncNow();await started.promise;await api2.syncNow();
  assert.equal(h2.calls.length,0);
  h.advance(61000);h2.remote(()=>({id:'19'}));await api2.syncNow();
  finish.release();await first;
  assert.equal(h2.calls.length,1);assert.deepEqual(h2.calls[0].p,p,'the original revision and mention identity survive replay in another browser tab');
  const final=(await rows(h.store,'jobs'))[0];assert.equal(final.id,ack.queueId);assert.equal(final.status,'posted');
  assert.equal(final.result.id,undefined);assert.equal((await api2.request('chat.send',p)).id,'19');h.engine.dispose();h2.engine.dispose();
});

test('PostgreSQL and the production file Edge handler replay a committed upload after a lost acknowledgement and reload',async()=>{
  const db=await createProviderTestDatabase(),objects=new Map(),workspace=uu(),userId=uu(),sessionId=uu(),actor={userId,sessionId};
  let writes=0,dropped=false;
  try{
    await db.exec(await readFile(new URL('../supabase/modules/files.sql',import.meta.url),'utf8'));
    await db.query('insert into wow_workspaces(id,name) values($1,$2)',[workspace,'offline fixture']);
    await db.query('insert into auth.users(id) values($1)',[userId]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query("insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,'offline@test.invalid','offline','Offline','owner','{}')",[userId,workspace]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const handlers=createFilesActions({moduleRpc:async(fn,action,p)=>(await db.query('select public.wow_files_service($1,$2::jsonb) result',[action,JSON.stringify(p)])).rows[0].result,
      storage:{async put(path,bytes){writes++;objects.set(path,bytes);}}});
    const remote=async(a,p)=>{const result=await handlers[a]({actor,body:p});if(a==='files.upload'&&!dropped){dropped=true;throw network();}return result;};
    const h=harness({remote}),api=h.view('files.view');
    const p={requestId:uu(),name:'invoice.txt',mime:'text/plain',data:btoa('a bounded private file'),originalBytes:22};
    const ack=await api.request('files.upload',p);assert.equal(ack.queued,true);
    assert.equal(h.calls.filter(c=>c.action==='files.upload').length,1);assert.equal(writes,1);
    const payloads=await rows(h.store,'payload');assert.equal(payloads.length,1);assert(payloads[0].value.ciphertext instanceof ArrayBuffer);
    assert.equal(payloads[0].value.fields,undefined);assert.equal((await api.getDraft(ack.queueId)).blob.size,22);h.engine.dispose();
    const restored=harness({clock:h.clock,factory:h.factory,remote}),v=restored.view('files.view'),receipts=[];
    v.subscribeReceipts(r=>receipts.push(r));await v.syncNow();assert.equal(restored.calls.length,0);
    h.advance(2000);await v.syncNow();assert.equal(writes,1);
    assert.equal(receipts[0].queueId,ack.queueId);assert.equal(receipts[0].status,'posted');assert.equal(receipts[0].requestId,p.requestId);
    assert.equal((await v.request('files.list',{})).count,1);const result=await v.request('files.upload',p);assert.equal(result.file.id,receipts[0].result.file.id);
    assert.equal((await rows(restored.store,'payload')).length,0);assert.equal(restored.calls.filter(c=>c.action==='files.upload').length,1);
    assert.deepEqual(restored.calls[0].p,p);restored.engine.dispose();
  }finally{await db.close();}
});

test('strict action/route permissions, isolated account scopes, expiry guards and quarantined recovery after server denial',async()=>{
  const h=harness(),v=h.view('gallery.view'),commandId=uu();
  h.setAllowed(cap=>cap!=='gallery.edit');await assert.rejects(v.request('gallery.snapshot',{manage:true}),{code:'AUTH_REQUIRED'});assert.equal(h.calls.length,0);
  h.setAllowed(()=>true);h.remote(()=>({items:[{id:'private'}]}));await v.request('gallery.snapshot');
  h.setOnline(false);const ack=await v.request('gallery.order.place',{commandId,accepted:true,items:[{productId:7,priceMinor:1200,currency:'USD',quantity:1}]});
  h.setOnline(true);h.remote(()=>{throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});});
  await assert.rejects(v.request('gallery.snapshot',{},{refresh:true}),{code:'ACCESS_DENIED'});
  assert.equal((await rows(h.store,'cache')).length,0);assert.equal((await rows(h.store,'jobs'))[0].status,'quarantined');
  h.setOnline(false);await assert.rejects(v.request('gallery.snapshot'),{code:'ACCESS_REVALIDATION_REQUIRED'});
  h.setId({...defaultId(),owner:'B',scope:'B1',runtime:'B1'});const other=h.view('gallery.view');assert.deepEqual(await other.listOutbox(),[]);
  await assert.rejects(other.getDraft(ack.queueId),{code:'DRAFT_UNAVAILABLE'});await assert.rejects(v.request('gallery.snapshot'),{code:'AUTH_REQUIRED'});
  h.advance(50);h.setId({...defaultId(),scope:'new grants',runtime:'epoch2',cloudVersion:2,verifiedAt:h.clock.ms});
  const next=h.view('gallery.view');assert.equal((await next.listOutbox())[0].status,'quarantined');
  await assert.rejects(next.getDraft(ack.queueId),{code:'DRAFT_REVALIDATION_REQUIRED'});
  h.setOnline(true);h.remote(()=>({ok:true}));const draft=await next.getDraft(ack.queueId);assert.equal(draft.payload.commandId,commandId);
  assert.equal(h.calls.filter(c=>c.action==='gallery.order.place').length,0);h.engine.dispose();
});

test('cached room removal clears its pages, quarantines forwards and fails closed for out-of-order read completions',async()=>{
  const h=harness(),v=h.view('chat.view'),roomId=uu(),hold=pause(),started=pause();
  h.remote((a)=>a==='chat.rooms'?{rooms:[{id:roomId}]}:{messages:[{id:'1',text:'restricted'}]});
  await v.request('chat.rooms');await v.request('chat.feed',{roomId});
  h.setOnline(false);const cmd=await v.request('chat.forward',{roomId,sourceRoomId:roomId,messageId:'1',requestId:uu()});
  h.setOnline(true);h.remote(async(a)=>{if(a==='chat.rooms')return {rooms:[]};started.release();await hold.promise;return {messages:[]};});
  const priorRead=v.request('chat.feed',{roomId},{refresh:true});await started.promise;
  await v.request('chat.rooms',{}, {refresh:true});
  h.setOnline(false);hold.release();await assert.rejects(priorRead,{code:'OFFLINE_NOT_CACHED'});
  await assert.rejects(v.request('chat.feed',{roomId}),{code:'OFFLINE_NOT_CACHED'});
  assert.equal((await v.listOutbox()).find(x=>x.queueId===cmd.queueId).status,'quarantined');h.engine.dispose();
});

test('gallery photos require a sealed page, exact typed product, current signed proof and verified bytes across restarts',async()=>{
  const h=harness(),view=h.view('gallery.view'),ref={productId:7},blob=new Blob(['private image'],{type:'image/webp'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const item={...ref,hasImage:true,imageDigest:digest};
  h.remote((a,p)=>a==='gallery.image'?{url:'https://example.invalid/photo?token=private',digest}:projectPage({items:[item]},p));
  const page=await view.request('gallery.snapshot');
  assert.equal(h.calls[0].p._pageBlocks,1);
  assert.equal(await view.localGalleryMedia.put(ref,digest,blob),false);
  await view.request('gallery.image',ref);
  assert.equal(await view.localGalleryMedia.put(ref,digest,new Blob(['incorrect'],{type:blob.type})),false);
  assert.equal(await view.localGalleryMedia.put(ref,digest,blob),true);
  assert.equal(await view.localGalleryMedia.put(ref,digest,blob),false,'consumed proof');
  page.items[0].productId='7';
  assert.equal(await view.localGalleryMedia.get({productId:'7'},digest),null);
  assert.equal(await view.localGalleryMedia.get(ref,'0'.repeat(64)),null);
  assert.doesNotMatch(JSON.stringify(await rows(h.store,'cache')),new RegExp(digest+'|token=|private image'));
  const other=harness({factory:h.factory,clock:h.clock,online:false}),offline=other.view('gallery.view');
  assert.equal(await offline.localGalleryMedia.get(ref,digest),null,'the digest alone never authorizes an image');
  await offline.request('gallery.snapshot');
  assert.equal(await (await offline.localGalleryMedia.get(ref,digest)).text(),'private image');
  assert.equal(other.calls.length,0);
  await view.request('gallery.image',ref);h.advance(60001);
  assert.equal(await view.localGalleryMedia.put(ref,digest,blob),false,'expired proof');
  h.remote((_a,p)=>projectPage({items:[{...item,imageDigest:'0'.repeat(64)}]},p));
  await view.request('gallery.snapshot',{},{refresh:true});
  assert.equal(await offline.localGalleryMedia.get(ref,digest),null,'cross-tab replacement retires the source');
  assert.equal(await view.localGalleryMedia.get(ref,digest),null);
  other.engine.dispose();h.engine.dispose();
});

test('order photos require matching order membership and live route permissions; quota cannot evict the authorizing page',async()=>{
  const blob=new Blob(['order picture'],{type:'image/png'}),ref={productId:'7',orderId:uu()};
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  for(const cacheEntries of [1,2]){
    const h=harness({limits:{cacheEntries}}),view=h.view('myorders.view');
    h.remote(a=>a==='gallery.image'?{url:'signed',digest}:{items:[{id:ref.orderId,items:[{productId:'7',hasImage:true,imageDigest:digest}]}]});
    await view.request('gallery.personal');await view.request('gallery.image',ref);
    assert.equal(await view.localGalleryMedia.put(ref,digest,blob),cacheEntries===2);
    assert.equal(await view.localGalleryMedia.get({...ref,orderId:uu()},digest),null);
    assert.equal(await view.localGalleryMedia.get({productId:'7'},digest),null);
    h.setOnline(false);assert.equal((await view.request('gallery.personal')).items.length,1);
    assert.equal(!!await view.localGalleryMedia.get(ref,digest),cacheEntries===2);
    h.setAllowed(k=>k!=='myorders.view');
    await assert.rejects(view.localGalleryMedia.get(ref,digest),{code:'AUTH_REQUIRED'});
    h.engine.dispose();
  }
});

test('unchanged block pages refresh freshness without rewriting ciphertext and a subsequent modified block persists offline',async()=>{
  const h=harness(),api=h.view('finance.view'),items=Array.from({length:96},(_,i)=>({id:i,name:'n'.repeat(120),value:i}));
  let last;
  h.remote(async(_,p)=>last=await projectPage({items,hasMore:false},p));
  const params={tab:'boxes',limit:100};
  await api.request('finance.list',params);
  const [first]=await rows(h.store,'content');
  h.advance(20000);await api.request('finance.list',params);
  assert.equal(last._delta.unchanged,true);
  assert.deepEqual((await rows(h.store,'content'))[0],first);
  assert.equal((await rows(h.store,'cache'))[0].cachedAt,h.clock.ms);
  items[14].value=12345;
  await api.request('finance.list',params,{refresh:true});
  assert.deepEqual(Object.keys(last._delta.changed),['1']);
  assert.notDeepEqual((await rows(h.store,'content'))[0],first);
  h.setOnline(false);assert.deepEqual((await api.request('finance.list',params)).items,items);
  h.engine.dispose();
});

test('quota-aware cache admits pages above 1 MiB when space permits and reserves space for queued writes',async()=>{
  const quota=1024**3,body={items:[{description:'x'.repeat(1100000)}]};
  for(const usage of [0,quota-100000]){
    const h=harness({quota,usage,remote:()=>body}),view=h.view('gallery.view');
    assert.equal((await view.request('gallery.snapshot'))._sync.source,'server');
    assert.equal((await rows(h.store,'content')).length,usage===0?1:0);
    h.engine.dispose();
  }
});

test('file preview authorization stays separate from download proof, with export authority required at both steps',async()=>{
  const h=harness(),v=h.view('files.view'),fileId=uu(),blob=new Blob(['private body'],{type:'image/png'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const local={blob,fileName:'one.png',contentType:blob.type,digest};
  h.remote(()=>({url:'signed',name:local.fileName,mime:blob.type,digest,expiresAt:new Date(h.clock.ms+60000).toISOString()}));
  h.setAllowed(k=>k!=='files.export');await v.request('files.open',{fileId,download:false});
  await assert.rejects(v.localFiles.putPreview(fileId,local),{code:'AUTH_REQUIRED'});
  h.setAllowed(()=>true);await assert.rejects(v.localFiles.putPreview(fileId,local),{code:'DOWNLOAD_PROOF_REQUIRED'});
  await v.request('files.open',{fileId,download:false});
  await assert.rejects(v.localFiles.put(fileId,local,true),{code:'DOWNLOAD_PROOF_REQUIRED'});
  await v.localFiles.putPreview(fileId,local);
  await assert.rejects(v.localFiles.putPreview(fileId,local),{code:'DOWNLOAD_PROOF_REQUIRED'});
  assert.equal(await (await v.localFiles.get(fileId)).blob.text(),'private body');
  h.setAllowed(k=>k!=='files.export');
  assert.equal(await v.localFiles.get(fileId),null,'saved previews require current export access');
  h.engine.dispose();
});

test('confirmed downloads alone cache matching bytes; LRU evicts clean data across pages and raw uploads survive eviction',async()=>{
  const h=harness({limits:{cacheEntries:2}}),v=h.view('files.view'),fileId=uu(),blob=new Blob(['private body'],{type:'text/plain'});
  const hash=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  h.remote((a,p)=>a==='files.open'?{url:'https://bucket.invalid/path?token=secret',name:'one.txt',mime:'text/plain',digest:hash,expiresAt:new Date(h.clock.ms+60000).toISOString()}:{files:[],count:0});
  const local={blob,fileName:'one.txt',contentType:'text/plain',digest:hash};
  h.setAllowed(key=>key!=='files.export');
  await v.request('files.open',{fileId,download:false});
  const callsBeforeExport=h.calls.length;
  await assert.rejects(v.request('files.open',{fileId,download:true}),{code:'AUTH_REQUIRED'});
  await assert.rejects(v.request('files.share',{fileId}),{code:'AUTH_REQUIRED'});
  await assert.rejects(v.localFiles.put(fileId,local),{code:'AUTH_REQUIRED'});
  assert.equal(h.calls.length,callsBeforeExport);
  h.setAllowed(()=>true);
  await assert.rejects(v.localFiles.put(fileId,local),{code:'DOWNLOAD_PROOF_REQUIRED'});
  await v.request('files.open',{fileId,download:false});await assert.rejects(v.localFiles.put(fileId,local),{code:'DOWNLOAD_PROOF_REQUIRED'});
  await v.request('files.open',{fileId,download:true});
  await assert.rejects(v.localFiles.put(fileId,{...local,blob:new Blob(['wrong'])}),{code:'FILE_DIGEST_MISMATCH'});
  await v.localFiles.put(fileId,local);assert.equal(await (await v.localFiles.get(fileId)).blob.text(),'private body');
  const text=JSON.stringify(await rows(h.store,'content'));assert.doesNotMatch(text,/token=secret/);
  h.setOnline(false);const received=await v.request('files.upload',{requestId:uu(),name:'upload.txt',mime:'text/plain',data:btoa('only local')});
  assert.equal(received.queued,true);h.setOnline(true);h.advance(31000);await v.request('files.list',{query:'one'});
  h.advance(31000);await v.request('files.list',{query:'two'});
  assert.equal(await v.localFiles.get(fileId),null);assert.equal((await rows(h.store,'payload')).length,1);
  assert.equal((await rows(h.store,'cache')).length,2);h.engine.dispose();
});

test('global queue capacity and an actual failed IndexedDB write cannot acknowledge an unsaved command',async()=>{
  const h=harness({limits:{queueEntries:1},online:false}),v=h.view('chat.view'),p={roomId:uu(),requestId:uu(),text:'kept'};
  const saved=await v.request('chat.send',p);
  await assert.rejects(v.request('chat.send',{...p,requestId:uu()}),{code:'DEVICE_QUEUE_FULL'});
  assert.equal(v.getConnection().storage,'full');assert.equal((await rows(h.store,'payload')).length,1);assert.equal((await v.listOutbox())[0].queueId,saved.queueId);
  const h2=harness(),v2=h2.view('chat.view'),original=IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add=function(...args){if(this.name==='payload')throw new DOMException('full','QuotaExceededError');return original.apply(this,args);};
  try {
    await assert.rejects(v2.request('chat.send',p),{code:'DEVICE_STORAGE_FULL'});
    assert.equal((await rows(h2.store,'jobs')).length,0);assert.equal((await rows(h2.store,'payload')).length,0);
    assert.equal(h2.calls.length,0);assert.equal(v2.getConnection().storage,'full');
  }finally{IDBObjectStore.prototype.add=original;h.engine.dispose();h2.engine.dispose();}
});

test('hidden tabs make no catch-up calls, no idle poll remains, and persistent storage is requested on demand',async()=>{
  const h=harness({online:false,remote:()=>({id:'41'})}),v=h.view('chat.view');await v.request('chat.send',{roomId:uu(),requestId:uu(),text:'pending'});
  h.hide(true);h.setOnline(true);await v.syncNow();assert.equal(h.calls.length,0);assert.equal(h.timers.size,0);assert.equal(h.persistCalls(),0);
  h.hide(false);assert.equal(h.timers.size,1);const [timer,{fn}]=[...h.timers][0];h.timers.delete(timer);fn();await h.engine.run();
  assert.equal(h.calls.length,1);assert.equal(h.timers.size,0);
  assert.equal(await v.requestPersistence(),true);assert.equal(h.persistCalls(),1);h.engine.dispose();
});

test('local quota budget omits a large projection and bounded storage never invents an offline success for live-only actions',async()=>{
  const h=harness({quota:16000}),v=h.view('gallery.view');
  h.remote(()=>({items:['a'.repeat(800)]}));
  assert.equal((await v.request('gallery.snapshot'))._sync.source,'server');h.setOnline(false);
  await assert.rejects(v.request('gallery.snapshot'),{code:'OFFLINE_NOT_CACHED'});
  for(const action of ['gallery.image.upload','gallery.command.review','chat.profile','chat.read','files.rename','finance.archive','communications.send','communications.prepare','communications.delete','finance.attachment','finance.restore','metals.quote.live','assistant.ask']){
    await assert.rejects(v.request(action,{}),{code:'NETWORK'});
  }
  await assert.rejects(v.request('gallery.stock',{commandId:uu(),rows:[{productId:7}]}),{code:'INVALID_GALLERY_INPUT'});
  await assert.rejects(v.request('gallery.order.place',{commandId:uu(),accepted:false,items:[]}),{code:'INVALID_GALLERY_INPUT'});
  assert.deepEqual(await v.listOutbox(),[]);h.engine.dispose();
});

test('explicit download grants are invalid as soon as relevant file metadata is changed or the file is deleted',async()=>{
  const h=harness(),v=h.view('files.view'),fileId=uu(),blob=new Blob(['authorized'],{type:'text/plain'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  h.remote(a=>a==='files.open'?{name:'brief.txt',mime:'text/plain',digest,expiresAt:new Date(h.clock.ms+60000).toISOString(),url:'signed'}:{ok:true});
  await v.request('files.open',{fileId,download:true});await v.request('files.delete',{ids:[fileId]});
  await assert.rejects(v.localFiles.put(fileId,{blob,digest,fileName:'brief.txt',contentType:'text/plain'}),{code:'DOWNLOAD_PROOF_REQUIRED'});
  assert.equal(await v.localFiles.get(fileId),null);h.engine.dispose();
});

test('an old authenticated tab cannot read cached rows or replay after a different tab freezes the same binding',async()=>{
  const h=harness(),other=harness({factory:h.factory,clock:h.clock}),v=h.view('finance.view'),v2=other.view('finance.view');
  h.remote(()=>({items:[{balance:'protected'}]}));await v.request('finance.list',{tab:'boxes'});
  await v2.listOutbox();h.remote(()=>{throw Object.assign(Error('SESSION_REVOKED'),{code:'SESSION_REVOKED',status:401});});
  await assert.rejects(v.request('finance.list',{tab:'boxes'},{refresh:true}),{code:'SESSION_REVOKED'});
  other.setOnline(false);await assert.rejects(v2.request('finance.list',{tab:'boxes'}),{code:'SCOPE_CHANGED'});
  await assert.rejects(v2.request('finance.transaction',{commandId:uu()}),{code:'ACCESS_REVALIDATION_REQUIRED'});
  assert.equal(other.calls.length,0);h.engine.dispose();other.engine.dispose();
});

test('the additive owner-grant schema upgrade preserves an existing command and its payload from v1',async()=>{
  const factory=new IDBFactory(),id=defaultId(),queueId=uu(),commandId=uu();
  const old=await new Promise((resolve,reject)=>{
    const req=factory.open('MarkRobotPrivateModules_v1',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('bindings',{keyPath:'owner'});
      for(const n of ['cache','content','jobs','payload']){const s=req.result.createObjectStore(n,{keyPath:'id'});
        if(n==='jobs'||n==='cache')s.createIndex('owner','owner');if(n==='jobs')s.createIndex('intent','intent',{unique:true});}
    };req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const seal=uu(),fields={commandId,description:'old private expense'};
  await new Promise((resolve,reject)=>{
    const tx=old.transaction(['bindings','jobs','payload','cache','content'],'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('bindings').put({...id,seal,seq:1,versions:{},frozen:false});
    tx.objectStore('cache').put({id:'private legacy search',owner:id.owner,seal,stamp:uu(),family:'chat',kind:'page',bytes:100});
    tx.objectStore('content').put({id:'private legacy search',value:{messages:[{text:'private legacy message'}]}});
    tx.objectStore('jobs').put({id:queueId,owner:id.owner,scope:id.scope,seal,origin:'finance.view',required:['finance.view','finance.edit'],action:'finance.transaction',
      commandKey:commandId,idField:'commandId',intent:JSON.stringify([id.owner,commandId]),fingerprint:'original',family:'money',bytes:100,status:'pending',createdAt:1000,ordinal:1,attempts:0,nextAt:0});
    tx.objectStore('payload').put({id:queueId,value:{fields,blob:null,blobHash:null}});
  });
  old.close();
  // Fail in the second half of a migrated queue transaction. The saved instruction
  // must still be usable on restart, even though earlier cache rows were migrated.
  const original=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){
    if(this.name==='payload')throw new DOMException('full','QuotaExceededError');
    return original.apply(this,args);
  };
  try {await assert.rejects(Store.create({indexedDB:factory}).open(),{code:'DEVICE_STORAGE_FULL'});}
  finally {IDBObjectStore.prototype.put=original;}
  const h=harness({factory,online:false}),v=h.view('finance.view');
  assert.equal((await h.store.open()).version,4);assert((await h.store.open()).objectStoreNames.contains('grantState'));
  assert.equal((await v.listOutbox())[0].queueId,queueId);assert.deepEqual((await v.getDraft(queueId)).payload,fields);
  assert.doesNotMatch(JSON.stringify(await rows(h.store,'payload')),/old private expense/);
  const bound=await h.store.bind(id);
  assert.equal((await h.store.read(bound,'private legacy search','chat')).value.messages[0].text,'private legacy message');
  for(const name of ['content','cache']) assert.doesNotMatch(JSON.stringify(await rows(h.store,name)),/private legacy/);
  h.setOnline(true);await v.syncNow();assert.deepEqual(h.calls,[{action:'finance.transaction',p:fields}]);h.engine.dispose();
});


test('offline contents, filenames, receipts and search terms are sealed; ciphertext cannot be swapped between rows',async()=>{
  const h=harness(),v=h.view('chat.view'),files=h.view('files.view'),roomId=uu(),bindingId=defaultId();
  h.remote(()=>({messages:[{id:'1',text:'confidential-body'}],prefs:{draft:'confidential-server-draft'}}));
  await v.request('chat.feed',{roomId,query:'confidential-search-one'});
  await v.request('chat.feed',{roomId,query:'confidential-search-two'});
  const c=await rows(h.store,'content'),keys=await rows(h.store,'cryptoKeys');
  assert.equal(keys[0].encryption.extractable,false);assert.equal(keys[0].encryption.algorithm.length,256);
  assert.equal(keys[0].index.extractable,false);
  assert.equal(c.length,2);assert(c[0].value.ciphertext instanceof ArrayBuffer);
  assert.notDeepEqual(c[0].value.iv,c[1].value.iv);
  h.setOnline(false);
  const q=await files.request('files.upload',{requestId:uu(),name:'confidential-file.txt',mime:'text/plain',data:btoa('confidential-bytes')});
  const saved=await files.getDraft(q.queueId);assert.equal(saved.fileName,'confidential-file.txt');assert.equal(await saved.blob.text(),'confidential-bytes');
  for(const name of ['cache','content','jobs','payload'])assert.doesNotMatch(JSON.stringify(await rows(h.store,name)),/confidential-/);
  const db=await h.store.open();await new Promise((resolve,reject)=>{
    const tx=db.transaction('content','readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('content').put({...c[0],value:c[1].value});
    tx.objectStore('content').put({...c[1],value:c[0].value});
  });
  const binding=await h.store.bind(bindingId);
  await assert.rejects(h.store.read(binding,JSON.stringify([bindingId.owner,'page','chat.feed',JSON.stringify({before:null,kind:null,mentioned:false,query:'confidential-search-one',roomId,starred:false})]),'chat'),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  h.engine.dispose();
});

test('private storage fails closed when the browser cannot persist a non-extractable key',async()=>{
  const factory=new IDBFactory();
  await assert.rejects(Store.create({indexedDB:factory,crypto:null}).open(),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  const original=IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add=function(...args){
    if(this.name==='cryptoKeys')throw new DOMException('CryptoKey clone failed','DataCloneError');
    return original.apply(this,args);
  };
  const h=harness({factory,online:false}),v=h.view('chat.view');
  try {
    await assert.rejects(v.request('chat.send',{roomId:uu(),requestId:uu(),text:'never write plaintext'}),{code:'DEVICE_STORAGE_UNAVAILABLE'});
    assert.equal(h.calls.length,0);
  } finally {IDBObjectStore.prototype.add=original;h.engine.dispose();}
  const healthy=Store.create({indexedDB:factory});
  assert.deepEqual(await rows(healthy,'payload'),[]);
  assert.deepEqual(await rows(healthy,'jobs'),[]);
});

test('a missing device key leaves encrypted cache and queued commands intact for recovery',async()=>{
  for(const kind of ['cache','jobs']){
    const factory=new IDBFactory(),original=Store.create({indexedDB:factory}),binding=await original.bind(defaultId());
    const text='private recovery fixture',logicalId='cached conversation';
    let queueId;
    if(kind==='cache'){
      await original.writeCache(binding,{id:logicalId,bytes:100,kind:'page',family:'chat'},{text},{budget:1000,version:0});
    }else{
      const queued=await original.enqueue(binding,{commandKey:uu(),fingerprint:'recovery',action:'chat.send',bytes:100},{fields:{text}},1000);
      queueId=queued.id;
    }
    const db=await original.open(),[key]=await rows(original,'cryptoKeys');
    const changeKey=write=>new Promise((resolve,reject)=>{
      const tx=db.transaction('cryptoKeys','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);write(tx.objectStore('cryptoKeys'));
    });
    await changeKey(store=>store.delete('device'));
    const reopened=Store.create({indexedDB:factory});
    await assert.rejects(reopened.open(),{code:'DEVICE_STORAGE_UNAVAILABLE'});
    assert.deepEqual(await rows(original,'cryptoKeys'),[],'a replacement key must not strand existing content');
    await changeKey(store=>store.put(key));
    const restored=await reopened.bind(defaultId());
    const value=kind==='cache'?(await reopened.read(restored,logicalId,'chat')).value.text:(await reopened.draft(restored,queueId)).payload.fields.text;
    assert.equal(value,text);
  }
});

test('online chat uses the server receipt when the encrypted store cannot open',async()=>{
  const factory=new IDBFactory(),original=Store.create({indexedDB:factory}),b=await original.bind(defaultId());
  const first=await original.enqueue(b,{commandKey:uu(),fingerprint:'prior',action:'chat.send',bytes:100},{fields:{text:'existing unsent draft'}},1000);
  const unavailable=Store.create({indexedDB:factory,crypto:null});
  const h=harness({store:unavailable,remote:()=>({id:'42'})}),view=h.view('chat.view'),roomId=uu();
  for(const [action,params] of [
    ['chat.send',{text:'hello'}],
    ['chat.sendFile',{name:'test.bin',mime:'application/octet-stream',data:'AQI='}],
    ['chat.forward',{sourceRoomId:uu(),messageId:'5'}]
  ]){
    const command={roomId,requestId:uu(),...params};
    assert.deepEqual(await view.request(action,command),{id:'42'});
    assert.deepEqual(h.calls.at(-1),{action,p:command});
  }
  await assert.rejects(view.request('chat.send',{roomId,requestId:'invalid',text:'hello'}),{code:'INVALID_COMMAND_ID'});
  await assert.rejects(view.request('chat.sendFile',{roomId,requestId:uu(),data:'invalid'}),{code:'INVALID_MEDIA'});
  await assert.rejects(h.view('finance.view').request('finance.transaction',{commandId:uu()}),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  h.setAllowed(p=>p!=='chat.edit');
  await assert.rejects(view.request('chat.send',{roomId,requestId:uu(),text:'no grant'}),{code:'AUTH_REQUIRED'});
  h.setAllowed(()=>true);
  h.setOnline(false);
  await assert.rejects(view.request('chat.send',{roomId,requestId:uu(),text:'offline'}),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  assert.equal(h.calls.length,3);
  h.setOnline(true);h.remote(()=>{throw network();});
  await assert.rejects(view.request('chat.send',{roomId,requestId:uu(),text:'uncertain'}),{code:'NETWORK'});
  assert.equal(h.calls.length,4,'an unknown network outcome is never retried or reported as queued');
  h.remote(()=>({queued:true,id:'42'}));
  await assert.rejects(view.request('chat.send',{roomId,requestId:uu(),text:'invalid receipt'}),{code:'INVALID_RESPONSE'});
  h.setId({...defaultId(),runtime:'offline-grant',offlineVerified:true});
  await assert.rejects(h.view('chat.view').request('chat.send',{roomId,requestId:uu(),text:'local identity'}),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  assert.equal(h.calls.length,5);
  assert.equal((await original.job(b,first.id)).status,'pending');
  assert.equal((await original.draft(b,first.id)).payload.fields.text,'existing unsent draft');
  assert.equal((await rows(original,'jobs')).length,1);
  h.engine.dispose();
});

test('an unavailable receipt lookup after a normal queued send never triggers a second network submission',async()=>{
  const store=Store.create({indexedDB:new IDBFactory()}),brokenReceipt={...store,job:async()=>{throw Store.failure('DEVICE_STORAGE_UNAVAILABLE');}};
  const h=harness({store:brokenReceipt,remote:()=>({id:'43'})}),view=h.view('chat.view');
  const command={roomId:uu(),requestId:uu(),text:'one submission'};
  await assert.rejects(view.request('chat.send',command),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  assert.deepEqual(h.calls,[{action:'chat.send',p:command}]);
  assert.equal((await rows(store,'jobs'))[0].status,'posted');
  h.engine.dispose();
});

test('the account and session binding authenticate each private command',async()=>{
  const store=Store.create({indexedDB:new IDBFactory()}),a=await store.bind(defaultId());
  const b=await store.bind({...defaultId(),owner:'another user',scope:'another session'});
  const command={commandKey:uu(),action:'chat.send',fingerprint:'test',bytes:200};
  const item=await store.enqueue(a,command,{fields:{text:'author only'},blob:null},2000);
  const db=await store.open();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('jobs','readwrite'),jobs=tx.objectStore('jobs');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    const req=jobs.get(item.id);
    req.onsuccess=()=>jobs.put({...req.result,owner:b.owner,scope:b.scope,seal:b.seal});
  });
  await assert.rejects(store.draft(b,item.id),{code:'DEVICE_STORAGE_UNAVAILABLE'});
});

test('a verified edit or removal stops sibling offline chat queries from resurfacing the old message',async()=>{
  const h=harness(),api=h.view('chat.view'),roomId=uu(),original='previous confidential text';
  let text=original;
  h.remote(action=>action==='chat.rooms'?{rooms:[{id:roomId,last:text==null?null:{id:'5',text}}]}:
    {messages:text==null?[]:[{id:'5',text}],prefs:{},more:false});
  await api.request('chat.rooms',{});
  await api.request('chat.feed',{roomId,query:original});
  await api.request('chat.feed',{roomId});
  text='corrected text';
  await api.request('chat.feed',{roomId},{refresh:true});
  h.setOnline(false);
  assert.equal((await api.request('chat.feed',{roomId})).messages[0].text,text);
  await assert.rejects(api.request('chat.feed',{roomId,query:original}),{code:'OFFLINE_NOT_CACHED'});
  await assert.rejects(api.request('chat.rooms',{}),{code:'OFFLINE_NOT_CACHED'});
  h.setOnline(true);
  await api.request('chat.rooms',{},{refresh:true});await api.request('chat.feed',{roomId,query:text});
  text=null;
  await api.request('chat.rooms',{},{refresh:true});
  h.setOnline(false);
  assert.equal((await api.request('chat.rooms',{})).rooms[0].last,null);
  await assert.rejects(api.request('chat.feed',{roomId,query:'corrected text'}),{code:'OFFLINE_NOT_CACHED'});
  await assert.rejects(api.request('chat.feed',{roomId}),{code:'OFFLINE_NOT_CACHED'});
  h.engine.dispose();
});

test('rolling past the oldest row of a full chat page preserves the newly refreshed offline inbox',async()=>{
  const h=harness(),view=h.view('chat.view'),roomId=uu(),start=9007199254740991n;
  const message=i=>({id:String(start+BigInt(i)),text:'message '+i});
  const all=Array.from({length:50},(_,i)=>message(i+1));
  h.remote((action,p)=>{
    if(action==='chat.rooms')return {rooms:[{id:roomId,last:all.at(-1)}]};
    const filtered=p.query?all.filter(m=>m.text===p.query):all;
    return {messages:filtered.slice(-50),more:filtered.length>50,prefs:{}};
  });
  try{
    await view.request('chat.rooms',{});
    await view.request('chat.feed',{roomId});
    await view.request('chat.feed',{roomId,query:'message 35'});
    all.push(message(51));
    await view.request('chat.rooms',{},{refresh:true});
    await view.request('chat.feed',{roomId},{refresh:true});
    h.setOnline(false);
    assert.equal((await view.request('chat.rooms',{})).rooms[0].last.text,'message 51');
    assert.equal((await view.request('chat.feed',{roomId})).messages[0].text,'message 2');
    assert.equal((await view.request('chat.feed',{roomId,query:'message 35'})).messages.length,1);

    h.setOnline(true);
    all.push(message(52));all.splice(all.findIndex(m=>m.text==='message 35'),1);
    const updated=await view.request('chat.feed',{roomId},{refresh:true});
    assert.equal(updated.more,true);assert(!updated.messages.some(m=>m.text==='message 35'));
    h.setOnline(false);
    await assert.rejects(view.request('chat.feed',{roomId,query:'message 35'}),{code:'OFFLINE_NOT_CACHED'});
  }finally{h.engine.dispose();}
});

test('an unchanged expiring reply stays out of the cache without repeatedly evicting the inbox',async()=>{
  const h=harness(),view=h.view('chat.view'),roomId=uu();
  const m={id:'20',text:'see earlier',reply:{text:'temporary',expiresAt:'2035-01-01T00:00:00Z'}};
  h.remote(action=>action==='chat.rooms'?{rooms:[{id:roomId,last:{id:m.id,text:m.text}}]}:{messages:[m],more:false,prefs:{}});
  try{
    await view.request('chat.rooms',{});await view.request('chat.feed',{roomId});
    await view.request('chat.feed',{roomId},{refresh:true});
    h.setOnline(false);
    assert.equal((await view.request('chat.rooms',{})).rooms[0].id,roomId);
    assert.equal((await view.request('chat.feed',{roomId})).messages[0].reply,null);
  }finally{h.engine.dispose();}
});

test('the server page boundary still retires a previously cached row that becomes ephemeral',async()=>{
  const h=harness(),view=h.view('chat.view'),roomId=uu();
  const messages=Array.from({length:50},(_,i)=>({id:String(i+1),text:'message '+(i+1)}));
  h.remote((action,p)=>{
    const matches=p.query?messages.filter(m=>m.text===p.query):messages;
    return {messages:matches.slice(-50),more:matches.length>50,prefs:{}};
  });
  try{
    await view.request('chat.feed',{roomId,query:'message 2'});
    await view.request('chat.feed',{roomId});
    messages.push({id:'51',text:'new'});messages[1].expiresAt='2035-01-01T00:00:00Z';
    await view.request('chat.feed',{roomId},{refresh:true});
    h.setOnline(false);
    assert.equal((await view.request('chat.feed',{roomId})).messages[0].id,'3');
    await assert.rejects(view.request('chat.feed',{roomId,query:'message 2'}),{code:'OFFLINE_NOT_CACHED'});
  }finally{h.engine.dispose();}
});

test('live production cards, source identities, and captions never enter the cache or outbox',async()=>{
  const h=harness(),api=h.view('chat.view'),roomId=uu();
  let model='PRIVATE_MODEL_1';
  h.remote(action=>action==='chat.feed'?{messages:[{id:'1',text:'CAPTION_SECRET',mentions:['PRIVATE_MENTION'],production:{available:true,number:'PRIVATE_NUMBER',lines:[{model,qty:1,status:'pending'}]}}],prefs:{},typing:[],_deltaState:{rows:{'1':'PRIVATE_HASH'}}}:action==='chat.rooms'?{rooms:[{id:roomId,last:{id:'1',production:true,text:'',mentionedMe:true,incoming:true}}]}:{id:'2'});
  assert.equal((await api.request('chat.feed',{roomId})).messages[0].production.lines[0].model,model);
  model='PRIVATE_MODEL_2';assert.equal((await api.request('chat.feed',{roomId})).messages[0].production.lines[0].model,model);
  await api.request('chat.feed',{roomId,mentioned:true});await api.request('chat.feed',{roomId,kind:'links'});
  const input={requestId:uu(),roomId,text:'',productionRef:{invoiceId:123,ticketId:'PRIVATE_TICKET'}};
  const posted=await api.request('chat.send',input);assert.deepEqual(posted,{id:'2'});
  assert.equal((await api.request('chat.rooms')).rooms[0].last.mentionedMe,true);
  h.setOnline(false);await assert.rejects(api.request('chat.send',{...input,requestId:uu()}));
  const last=(await api.request('chat.rooms')).rooms[0].last;assert.equal(last.mentionedMe,false);assert.equal(last.incoming,false);
  assert.deepEqual((await api.request('chat.feed',{roomId})).messages[0],{id:'1',text:'',mentions:[],production:{available:false}});
  for(const filter of [{mentioned:true},{kind:'links'}])assert.deepEqual((await api.request('chat.feed',{roomId,...filter})).messages,[]);
  for(const [action,body] of [['chat.forward',input],['chat.sendFile',input],['files.upload',input],['chat.send',{...input,fileId:uu()}],
    ['chat.send',{...input,productionRef:null}],['chat.send',{...input,productionRef:{...input.productionRef,price:4}}]])
    await assert.rejects(api.request(action,body),{code:'INVALID_REQUEST'});
  assert.doesNotMatch(JSON.stringify(await rows(h.store,'content')),/PRIVATE_|CAPTION_SECRET/);
  assert.equal((await rows(h.store,'jobs')).length,0);h.engine.dispose();
});

test('call history uses an encrypted exact-room read and requires both chat rights on cached reopen',async()=>{
 const h=harness(),api=h.view('chat.view'),roomId=uu(),callId=uu(),peer=uu();
 const history=[{id:callId,roomId,kind:'audio',status:'completed',callerId:peer,selfJoinedAt:'2026-11-29T10:10:00Z'}];
 h.remote((action,p)=>{assert.equal(action,'chat.call.history');assert.equal(p.roomId,roomId);return {history};});
 assert.deepEqual((await api.request('chat.call.history',{roomId})).history,history);h.engine.dispose();
 const next=harness({factory:h.factory,online:false}),saved=next.view('chat.view');
 try{
  const answer=await saved.request('chat.call.history',{roomId});assert.deepEqual(answer.history,history);assert.equal(answer._sync.stale,true);
  await assert.rejects(saved.request('chat.call.history',{roomId:uu()}),e=>e.code==='OFFLINE_NOT_CACHED');
  next.setAllowed(p=>p!=='chat.edit');await assert.rejects(saved.request('chat.call.history',{roomId}),e=>e.code==='AUTH_REQUIRED');
  assert.equal(next.calls.length,0);
 }finally{next.engine.dispose();}
});

test('composer drafts retain encrypted account, room and edit-version boundaries across reentry and clear',async()=>{
  const h=harness(),v=h.view('chat.view'),r=uu(),s=uu(),first=uu(),clear=uu(),person=uu();
  const draft={kind:'edit',text:'Private unsent @Ada',mentions:[[person,'Ada']],revision:'8'};
  h.remote(()=>({rooms:[{id:r},{id:s}]}));await v.request('chat.rooms');
  h.setOnline(false);
  assert.equal(await v.localComposer.get(r),null);
  await assert.rejects(v.localComposer.put(r,null,uu(),{...draft,text:'https://example.invalid/storage/v1/object/sign/file?token=private'}),{code:'PRIVATE_DATA_ONLINE_ONLY'});
  assert.equal(await v.localComposer.put(r,null,first,draft),true);
  assert.deepEqual(await v.localComposer.get(r),{stamp:first,value:draft});
  assert.equal(await v.localComposer.get(s),null);
  await assert.rejects(v.localComposer.get(uu()),{code:'ROOM_ACCESS_CHANGED'});
  assert.equal((await rows(h.store,'jobs')).length,0);
  const [stored]=await rows(h.store,'composers');assert(stored.value.ciphertext instanceof ArrayBuffer);
  assert.doesNotMatch(JSON.stringify(stored),/Private unsent|Ada/);
  const binding=await h.store.bind(defaultId());await h.store.evict(binding);
  assert.deepEqual(await v.localComposer.get(r),{stamp:first,value:draft});
  const empty={...draft,text:'',mentions:[]};
  assert.equal(await v.localComposer.put(r,first,clear,empty),true);
  assert.equal(await v.localComposer.put(r,first,uu(),draft),false);
  assert.equal(await v.localComposer.put(r,null,uu(),draft),false);
  assert.deepEqual(await v.localComposer.get(r),{stamp:clear,value:empty});
  h.setAllowed(key=>key!=='chat.edit');await assert.rejects(v.localComposer.get(r),{code:'AUTH_REQUIRED'});
  h.setAllowed(()=>true);await assert.rejects(h.view('files.view').localComposer.get(r),{code:'ACCESS_DENIED'});
  h.remote(()=>({rooms:[{id:s}]}));h.setOnline(true);await v.request('chat.rooms',{},{refresh:true});
  await assert.rejects(v.localComposer.put(r,clear,uu(),draft),{code:'ROOM_ACCESS_CHANGED'});
  assert.equal((await rows(h.store,'composers')).length,0);
  assert.equal(await v.localComposer.put(s,null,first,draft),true);
  h.setId({...defaultId(),owner:'another user',scope:'other account',runtime:'other run'});
  await assert.rejects(v.localComposer.get(s),{code:'AUTH_REQUIRED'});
  const other=h.view('chat.view');await other.request('chat.rooms');
  assert.equal(await other.localComposer.get(s),null);
  assert.equal((await rows(h.store,'composers')).length,0);
  h.engine.dispose();
});

test('explicit send and its exact local checkpoint transition together; other edits and failed admissions survive',async()=>{
  const h=harness(),v=h.view('chat.view'),r=uu(),s=uu();h.remote(()=>({rooms:[{id:r},{id:s}]}));await v.request('chat.rooms');h.setOnline(false);
  const value={kind:'edit',text:'Unsent',revision:'8',mentions:[]},first=uu(),newer=uu(),requestId=uu();
  const p={roomId:r,requestId,text:value.text,draftRevision:'8'};
  assert(await v.localComposer.put(r,null,first,value));assert(await v.localComposer.put(r,first,newer,{...value,text:'Newer unsent'}));
  await v.request('chat.send',p,{localTextReceipt:true,composer:{previous:first}});
  assert.equal((await v.localComposer.get(r)).stamp,newer);
  const command={...p,requestId:uu(),text:'Newer unsent'},mode={localTextReceipt:true,composer:{previous:newer}};
  const original=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){if(this.name==='composers')throw new DOMException('fixture full','QuotaExceededError');return original.apply(this,args);};
  try{await assert.rejects(v.request('chat.send',command,mode),{code:'DEVICE_STORAGE_FULL'});}finally{IDBObjectStore.prototype.put=original;}
  assert.equal((await v.listOutbox()).length,1);assert.equal((await v.localComposer.get(r)).stamp,newer);
  const q=await v.request('chat.send',command,mode);
  assert.deepEqual(await v.localComposer.get(r),{stamp:command.requestId,value:{kind:'sent',revision:'8'}});
  assert.deepEqual((await v.getDraft(q.queueId)).payload,command);
  assert.equal(await v.localComposer.put(r,newer,uu(),value),false);
  const fresh=uu();assert(await v.localComposer.put(r,command.requestId,fresh,value));
  await v.request('chat.send',command,mode);assert.equal((await v.localComposer.get(r)).stamp,fresh);
  const fromServer={...p,roomId:s,requestId:uu()};
  await v.request('chat.send',fromServer,{localTextReceipt:true,composer:{previous:null}});
  assert.deepEqual(await v.localComposer.get(s),{stamp:fromServer.requestId,value:{kind:'sent',revision:'8'}});
  h.engine.dispose();
});

test('composer ciphertext is bound to the room and edit stamp, stays outside mirrors and prevents replacement of a lost device key',async()=>{
  const h=harness(),v=h.view('chat.view'),a=uu(),b=uu();h.remote(()=>({rooms:[{id:a},{id:b}]}));await v.request('chat.rooms');
  const draft={kind:'edit',text:'Private held composer',revision:null,mentions:[]};
  await v.localComposer.put(a,null,uu(),draft);await v.localComposer.put(b,null,uu(),{...draft,text:'Another private composer'});
  const binding=await h.store.bind(defaultId());await h.store.evict(binding);
  assert.equal((await h.store.mirrorSnapshot(binding,()=>true)).count,0);
  const db=await h.store.open(),[first,second]=await rows(h.store,'composers');
  const mutate=(name,write)=>new Promise((resolve,reject)=>{const tx=db.transaction(name,'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);write(tx.objectStore(name));});
  await mutate('composers',s=>s.put({...first,value:second.value}));
  await assert.rejects(v.localComposer.get(first.roomId),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  await mutate('composers',s=>s.put({...first,stamp:uu()}));
  await assert.rejects(v.localComposer.get(first.roomId),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  await mutate('composers',s=>s.put(first));await mutate('cryptoKeys',s=>s.delete('device'));
  await assert.rejects(Store.create({indexedDB:h.factory}).open(),{code:'DEVICE_STORAGE_UNAVAILABLE'});
  assert.equal((await rows(h.store,'cryptoKeys')).length,0);assert.equal((await rows(h.store,'composers')).length,2);
  h.engine.dispose();
});

test('malformed message acknowledgements keep each encrypted command retryable under its original identity',async()=>{
  for(const action of ['chat.send','chat.sendFile','chat.forward']){
    const h=harness({online:false}),v=h.view('chat.view'),p={requestId:uu(),roomId:uu(),...(action==='chat.sendFile'?{data:'AQI=',name:'x',mime:'text/plain'}:
      action==='chat.forward'?{sourceRoomId:uu(),messageId:'1'}:{text:'only once'})};
    await v.request(action,p);h.remote(()=>({}));h.setOnline(true);await v.syncNow();
    const [row]=await rows(h.store,'jobs');assert.equal(row.status,'pending');assert.equal(row.errorCode,'INVALID_RESPONSE');
    h.advance(6000);h.remote(()=>({id:'9223372036854775808'}));await v.syncNow();
    assert.equal((await rows(h.store,'jobs'))[0].status,'pending');
    h.advance(12000);h.remote(()=>({id:'9223372036854775807'}));await v.syncNow();
    assert.deepEqual(h.calls.map(c=>c.p),[p,p,p]);assert.equal((await rows(h.store,'jobs'))[0].status,'posted');
    h.engine.dispose();
  }
});

test('an open v3 tab yields its database connection for v4 without changing authorization or discarding a queued command',async()=>{
  const factory=new IDBFactory(),name='existing-v3',owner=defaultId(),source=Store.create({indexedDB:factory,name:'seed'});
  const original=await source.bind(owner),commandKey=uu();
  const command=await source.enqueue(original,{commandKey,action:'chat.send',fingerprint:'prior',bytes:50},{fields:{requestId:commandKey,text:'saved before upgrade'}},1000);
  const names=['bindings','jobs','payload','cryptoKeys'],data=await Promise.all(names.map(n=>rows(source,n)));
  const open=factory.open(name,3);
  open.onupgradeneeded=()=>{
    const db=open.result;db.createObjectStore('bindings',{keyPath:'owner'});
    for(const n of ['cache','content','jobs','payload','cryptoKeys','grantState']){
      const s=db.createObjectStore(n,{keyPath:'id'});if(n==='jobs'||n==='cache')s.createIndex('owner','owner');
      if(n==='jobs')s.createIndex('intent','intent',{unique:true});
    }
  };
  const existing=await new Promise((resolve,reject)=>{open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);});
  let yielded=false;existing.onversionchange=()=>{yielded=true;existing.close();};
  await new Promise((resolve,reject)=>{
    const tx=existing.transaction(names,'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    names.forEach((name,index)=>data[index].forEach(row=>tx.objectStore(name).put(row)));
  });
  const next=Store.create({indexedDB:factory,name}),binding=await next.bind(owner);
  assert(yielded);assert.equal(binding.seal,original.seal);assert.equal((await next.open()).version,4);
  assert.equal((await next.draft(binding,command.id)).payload.fields.text,'saved before upgrade');
});

test('a confirmed room deletion fences the old roster, checkpoints, pending sends and cached pages across tabs before reconnect',async()=>{
  const h=harness(),other=harness({factory:h.factory,clock:h.clock}),v=h.view('chat.view'),tab=other.view('chat.view');
  const removed=uu(),kept=uu(),initial=[{id:removed,name:'Deleted room'},{id:kept,name:'Other room'}];
  let roster=initial,hold=false;const entered=pause(),release=pause();
  const server=async(action,p)=>{
    if(action==='chat.rooms'){
      const result={rooms:[...roster]};if(hold){hold=false;entered.release();await release.promise;}return result;
    }
    if(action==='chat.feed')return {messages:[{id:'1',text:p.roomId===removed?'Removed secret':'Retained history'}],prefs:{}};
    if(action==='chat.room.delete'){roster=[initial[1]];return {ok:true};}
    return {id:'99'};
  };
  h.remote(server);other.remote(server);
  await v.request('chat.rooms');await v.request('chat.feed',{roomId:removed});await v.request('chat.feed',{roomId:kept});
  const value={kind:'edit',text:'Removed checkpoint',revision:'1',mentions:[]},stamp=uu(),next=uu();
  await v.localComposer.put(removed,null,stamp,value);await v.localComposer.put(kept,null,next,{...value,text:'Other checkpoint'});
  other.setOnline(false);const q=await tab.request('chat.send',{roomId:removed,requestId:uu(),text:'Pending removal'});
  const keep=await tab.request('chat.send',{roomId:kept,requestId:uu(),text:'Other pending'});
  hold=true;const oldRead=v.request('chat.rooms',{},{refresh:true});await entered.promise;
  await v.request('chat.room.delete',{roomId:removed});h.setOnline(false);release.release();
  assert.deepEqual((await oldRead).rooms.map(r=>r.id),[kept]);
  await assert.rejects(tab.localComposer.get(removed),{code:'ROOM_ACCESS_CHANGED'});
  await assert.rejects(tab.request('chat.send',{roomId:removed,requestId:uu(),text:'Too late'},{localTextReceipt:true,composer:{previous:stamp}}),{code:'ROOM_ACCESS_CHANGED'});
  await assert.rejects(tab.request('chat.send',{roomId:removed,requestId:uu(),text:'Still revoked'}),{code:'ROOM_ACCESS_CHANGED'});
  assert.equal(await tab.readCached('chat.feed',{roomId:removed}),null);await assert.rejects(tab.request('chat.feed',{roomId:removed}),{code:'OFFLINE_NOT_CACHED'});
  assert.deepEqual((await tab.readCached('chat.rooms')).rooms,[initial[1]]);
  assert.equal((await tab.readCached('chat.feed',{roomId:kept})).messages[0].text,'Retained history');
  assert.equal((await tab.localComposer.get(kept)).stamp,next);
  const jobs=await tab.listOutbox();assert.equal(jobs.find(r=>r.queueId===q.queueId).status,'quarantined');assert.equal(jobs.find(r=>r.queueId===keep.queueId).status,'pending');
  h.engine.dispose();other.engine.dispose();
});
test('opened chat media uses encrypted room-bound bytes with a live delivery proof and an authorized saved feed',async()=>{
 const h=harness(),v=h.view('chat.view'),roomId=uu(),chat={roomId},rowsInRoom=[];
 for(const kind of ['pdf','audio','image','video']){
  const mime={pdf:'application/pdf',audio:'audio/wav',image:'image/png',video:'video/mp4'}[kind];
  const blob=new Blob(['synthetic-private-'+kind],{type:mime}),digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const msg={roomId,id:String(rowsInRoom.length+1),asset:{id:uu(),kind,bytes:blob.size}};rowsInRoom.push(msg);
  h.remote(action=>action==='chat.feed'?{messages:[...rowsInRoom],typing:[],prefs:{}}:{url:'https://bucket.invalid/test?token=secret',digest,mime,expiresAt:new Date(h.clock.ms+60000).toISOString()});
  await v.request('chat.feed',chat,{refresh:true});
  await v.localChatMedia.put(msg,chat,blob);assert.equal(await v.localChatMedia.get(msg,chat),null);
  await v.request('chat.asset',{roomId,messageId:msg.id});
  await v.localChatMedia.put(msg,chat,new Blob(['tamper'],{type:mime}));assert.equal(await v.localChatMedia.get(msg,chat),null);
  await v.localChatMedia.put(msg,chat,blob);assert.equal(await (await v.localChatMedia.get(msg,chat)).text(),'synthetic-private-'+kind);
 }
 h.setOnline(false);const count=h.calls.length;for(const msg of rowsInRoom)assert.ok((await v.localChatMedia.get(msg,chat)).size>0);
 assert.equal(h.calls.length,count);assert.equal(await v.localChatMedia.get({...rowsInRoom[0],expiresAt:new Date().toISOString()},chat),null);
 assert.equal(await v.localChatMedia.get({...rowsInRoom[0],roomId:uu()},chat),null);
 assert.doesNotMatch(JSON.stringify(await rows(h.store,'content')),/synthetic-private|token=secret/);
 h.setAllowed(p=>p!=='chat.view');await assert.rejects(v.localChatMedia.get(rowsInRoom[0],chat));h.engine.dispose();
});

test('opened media follows an authorized history page across pagination and an offline restart with one feed lookup per page',async()=>{
  const h=harness(),v=h.view('chat.view'),roomId=uu(),params={roomId},older={roomId,before:'8'};
  const blob=new Blob(['private picture'],{type:'image/png'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const msg={roomId,id:'7',asset:{id:uu(),kind:'image',mime:blob.type,bytes:blob.size}};
  let latest=[msg];
  h.remote((a,p)=>a==='chat.feed'?{messages:p.before?[msg]:latest,more:!p.before}:
    {url:'signed',mime:blob.type,digest,expiresAt:new Date(h.clock.ms+60000).toISOString()});
  await v.request('chat.feed',params);
  await v.request('chat.asset',{roomId,messageId:msg.id,purpose:'wallpaper'});
  await v.localChatMedia.put(msg,params,blob);
  assert.equal(await v.localChatMedia.get(msg,params),null,'a wallpaper grant cannot authorize a message');
  await v.request('chat.asset',{roomId,messageId:msg.id});
  await v.localChatMedia.put(msg,params,blob);
  latest=[{roomId,id:'8',text:'new message'}];
  await v.request('chat.feed',params,{refresh:true});
  assert.equal(await v.localChatMedia.get(msg,params),null,'rolled-off media needs a current history page');
  await v.request('chat.feed',older);
  assert.equal(await (await v.localChatMedia.get(msg,older)).text(),'private picture');
  v.dispose();h.engine.dispose();
  let pageReads=0;
  const store=Store.create({indexedDB:h.factory,now:()=>h.clock.ms,uuid:uu});
  const other=harness({factory:h.factory,clock:h.clock,online:false,store:{...store,read(...args){
    if(JSON.parse(args[1])[1]==='page')pageReads++;
    return store.read(...args);
  }}});
  const reopened=other.view('chat.view');
  const copies=await Promise.all(Array.from({length:8},()=>reopened.localChatMedia.get(msg,older)));
  assert.ok(copies.every(copy=>copy?.size===blob.size));
  assert.equal(pageReads,1);assert.equal(other.calls.length,0);
  assert.equal(await reopened.localChatMedia.get({...msg,asset:{...msg.asset,id:uu()}},older),null);
  assert.equal(await reopened.localChatMedia.get(msg,params),null);
  other.engine.dispose();
});

test('a roster refresh retains unrelated authorized media, while a message edit, expiry or roster removal retires its copy',async()=>{
  const h=harness(),v=h.view('chat.view'),roomId=uu(),other=uu(),params={roomId};
  const blob=new Blob(['voice note'],{type:'audio/wav'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const msg={roomId,id:'42',text:'first',asset:{id:uu(),kind:'audio',mime:blob.type,bytes:blob.size}};
  let current=msg,rooms=[{id:roomId},{id:other}];
  h.remote(a=>a==='chat.rooms'?{rooms}:a==='chat.feed'?{messages:[current],more:false}:
    {url:'signed',mime:blob.type,digest,expiresAt:new Date(h.clock.ms+60000).toISOString()});
  await v.request('chat.rooms');await v.request('chat.feed',params);
  await v.request('chat.asset',{roomId,messageId:msg.id});await v.localChatMedia.put(msg,params,blob);
  rooms=[{id:roomId}];await v.request('chat.rooms',{},{refresh:true});
  assert.equal(await (await v.localChatMedia.get(msg,params)).text(),'voice note');
  await v.request('chat.react',{roomId,messageId:msg.id,emoji:'👍'});
  assert.equal(await v.localChatMedia.get(msg,params),null,'an invalidated feed cannot authorize playback');
  await v.request('chat.feed',params,{refresh:true});
  assert.equal(await (await v.localChatMedia.get(msg,params)).text(),'voice note');
  assert.equal(h.calls.filter(call=>call.action==='chat.asset').length,1,'revalidating the feed reuses the authorized bytes');
  current={...msg,text:'revised',editedAt:'2026-12-19T09:00:00Z'};
  await v.request('chat.feed',params,{refresh:true});
  assert.equal(await v.localChatMedia.get(msg,params),null);
  assert.equal(await v.localChatMedia.get(current,params),null,'an edit must not inherit the preceding proof');
  await v.request('chat.asset',{roomId,messageId:msg.id});await v.localChatMedia.put(current,params,blob);
  assert.equal(await (await v.localChatMedia.get(current,params)).text(),'voice note');
  const edited=current;current={...current,expiresAt:'2030-01-01T00:00:00Z'};
  await v.request('chat.feed',params,{refresh:true});
  assert.equal(await v.localChatMedia.get(edited,params),null);
  assert.equal(await v.localChatMedia.get(current,params),null);
  rooms=[];await v.request('chat.rooms',{},{refresh:true});
  assert.equal((await rows(h.store,'cache')).filter(row=>row.roomId===roomId).length,0);
  h.engine.dispose();
});

test('a sibling tab invalidating a saved feed while an asset is opening prevents stale playback',async()=>{
  const factory=new IDBFactory(),clock={ms:2000},opening=pause(),resume=pause();
  const store=Store.create({indexedDB:factory,now:()=>clock.ms,uuid:uu});
  const h=harness({clock,factory,store:{...store,async read(...args){
    if(JSON.parse(args[1])[1]==='chat-media'){opening.release();await resume.promise;}
    return store.read(...args);
  }}}),v=h.view('chat.view'),roomId=uu(),params={roomId};
  const blob=new Blob(['hidden video'],{type:'video/mp4'});
  const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
  const msg={roomId,id:'17',asset:{id:uu(),kind:'video',mime:blob.type,bytes:blob.size}};
  h.remote(a=>a==='chat.feed'?{messages:[msg]}:{url:'signed',mime:blob.type,digest,expiresAt:new Date(clock.ms+60000).toISOString()});
  await v.request('chat.feed',params);await v.request('chat.asset',{roomId,messageId:msg.id});
  await v.localChatMedia.put(msg,params,blob);
  const reading=v.localChatMedia.get(msg,params);await opening.promise;
  const other=harness({clock,factory,remote:()=>({messages:[],more:false})});
  await other.view('chat.view').request('chat.feed',params,{refresh:true});
  resume.release();assert.equal(await reading,null);
  h.engine.dispose();other.engine.dispose();
});

test('the full 8 MiB private chat attachment fits the file limit including encryption overhead in the cache budget',async()=>{
 const h=harness(),v=h.view('chat.view'),roomId=uu(),chat={roomId};
 const blob=new Blob([new Uint8Array(8*1024*1024)],{type:'application/pdf'});
 const digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
 const msg={roomId,id:'1',asset:{id:uu(),kind:'pdf',bytes:blob.size}};
 h.remote(action=>action==='chat.feed'?{messages:[msg],typing:[],prefs:{}}:{url:'https://bucket.invalid/test',digest,mime:blob.type,expiresAt:new Date(h.clock.ms+60000).toISOString()});
 await v.request('chat.feed',chat,{refresh:true});await v.request('chat.asset',{roomId,messageId:msg.id});
 await v.localChatMedia.put(msg,chat,blob);h.setOnline(false);
 assert.equal((await v.localChatMedia.get(msg,chat)).size,blob.size);h.engine.dispose();
});

test('offline room avatars require a matching roster, active account and digest-bound download',async()=>{
 const h=harness(),v=h.view('chat.view'),roomId=uu(),asset=uu(),targetId=uu(),profileAsset=uu();
 const blob=new Blob(['private-avatar-bytes'],{type:'image/jpeg'}),digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
 let rooms=[{id:roomId,kind:'direct',avatar:asset,peer:{id:targetId,avatar:profileAsset}}];
 h.remote((action,p)=>action==='chat.rooms'?{rooms}:{url:'https://bucket.invalid/chat/'+(p.purpose==='profile'?profileAsset:asset)+'/'+digest+'?token=secret',digest,mime:blob.type,expiresAt:new Date(h.clock.ms+60000).toISOString()});
 await v.request('chat.rooms',{}, {refresh:true});
 for(const [request,id] of [[{purpose:'room',roomId},asset],[{purpose:'profile',targetId},profileAsset]]){
  await v.localChatAvatars.put(request,id,blob);assert.equal(await v.localChatAvatars.get(request,id),null);
  await v.request('chat.asset',request);
  await v.localChatAvatars.put(request,id,new Blob(['bad'],{type:'image/jpeg'}));assert.equal(await v.localChatAvatars.get(request,id),null);
  await v.localChatAvatars.put(request,id,blob);
  assert.equal(await (await v.localChatAvatars.get(request,id)).text(),'private-avatar-bytes');
 }
 h.setOnline(false);const calls=h.calls.length;
 assert.equal((await v.localChatAvatars.get({purpose:'profile',targetId},profileAsset)).size,blob.size);assert.equal(h.calls.length,calls);
 assert.doesNotMatch(JSON.stringify(await rows(h.store,'content')),/private-avatar-bytes|token=secret/);
 h.setOnline(true);rooms=[];await v.request('chat.rooms',{}, {refresh:true});
 assert.equal(await v.localChatAvatars.get({purpose:'room',roomId},asset),null);
 h.setAllowed(p=>p!=='chat.view');await assert.rejects(v.localChatAvatars.get({purpose:'profile',targetId},profileAsset));
 h.engine.dispose();
});

test('resume during session revalidation wakes the durable queue without another focus',async()=>{
  const gate=pause(),posted=pause();let checking=false;
  const h=harness({online:false,revalidating:()=>checking,whenRevalidated:()=>gate.promise});
  const api=h.view('communications.view'),id=uu();
  const input={commandId:uu(),id,version:0,name:'Notice',language:'en',body:'Private test template'};
  const first=await api.request('communications.template.save',input);
  assert.equal((await api.request('communications.template.save',input)).queueId,first.queueId);
  h.remote((action,p)=>{assert.equal(action,'communications.template.save');assert.equal(p.id,id);return {id};});
  api.subscribeReceipts(posted.release);
  checking=true;h.setOnline(true);
  const fire=()=>{const [key,value]=[...h.timers][0];h.timers.delete(key);value.fn();};
  fire();await new Promise(r=>setImmediate(r));
  assert.equal(h.calls.length,0);checking=false;gate.release();
  await new Promise(r=>setImmediate(r));
  assert.equal(h.timers.size,1);fire();await posted.promise;
  assert.equal(h.calls.length,1);assert.deepEqual(await api.listOutbox(),[]);
  assert.equal((await rows(h.store,'payload')).length,0);h.engine.dispose();
});

test('encrypted finance files retain their IDs through a lost receipt and block a rejected dependent entry',async()=>{
  for(const rejected of [false,true]){
    const h=harness({online:false}),v=h.view('finance.view'),id=uu(),f={commandId:id,scope:'finance',
      file:{name:'private-receipt.pdf',mime:'application/pdf',data:btoa('%PDF-1.4\nfixture\n%%EOF')}};
    await assert.rejects(v.request('finance.attach',{...f,file:{...f.file,data:btoa('bad attachment bytes')}}),{code:'INVALID_ATTACHMENT'});
    const ack=await v.request('finance.attach',f);assert.equal(ack.id,id);assert.equal(ack.queued,true);
    const tx={commandId:uu(),attachments:[id],description:'receipt fixture'};
    assert.equal((await v.request('finance.transaction',tx)).queued,true);
    const raw=JSON.stringify([await rows(h.store,'payload'),await rows(h.store,'jobs')]);
    assert.ok(!raw.includes(f.file.name)&&!raw.includes(f.file.data)&&!raw.includes(tx.description));
    h.engine.dispose();
    const restored=harness({factory:h.factory,clock:h.clock});
    let uploaded=0,posts=0;
    restored.remote((action,p)=>{
      if(action==='finance.attach'){
        assert.deepEqual(p,f);
        if(rejected) throw Object.assign(Error('INVALID_ATTACHMENT_QUOTA'),{status:422,code:'INVALID_ATTACHMENT_QUOTA'});
        if(!uploaded++)throw network();
        return {id};
      }
      assert.equal(action,'finance.transaction');assert.deepEqual(p,tx);posts++;return {id:p.commandId};
    });
    await restored.engine.run();assert.equal(posts,0);
    restored.advance(10000);await restored.engine.run();
    const out=await restored.view('finance.view').listOutbox();
    if(rejected){
      assert.equal(posts,0);assert.deepEqual(out.map(r=>r.status).sort(),['conflict','failed']);
      assert.equal((await rows(restored.store,'payload')).length,2);
    }else{
      assert.equal(uploaded,2);assert.equal(posts,1);assert.deepEqual(out,[]);
    }
    restored.engine.dispose();
  }
});

test('a reply and file release the composer on private durable commit and post in order exactly once',async()=>{
  const h=harness(),v=h.view('chat.view'),roomId=uu(),receipts=[];
  v.subscribeReceipts(r=>receipts.push(r));
  const reply={roomId,requestId:uu(),replyId:'7',text:'Confirmed'},
    file={roomId,requestId:uu(),data:'AQI=',name:'x.txt',mime:'text/plain',text:'Note'};
  const a=await v.request('chat.send',reply,{localTextReceipt:true});
  const b=await v.request('chat.sendFile',file,{localMediaReceipt:true});
  assert.equal(a.queued,true);assert.equal(b.queued,true);
  assert.equal(h.calls.length,0);assert.equal(receipts.length,0);
  assert.equal((await v.getDraft(a.queueId)).payload.replyId,'7');
  assert.equal(Buffer.from(await (await v.getDraft(b.queueId)).blob.arrayBuffer()).toString('base64'),file.data);
  h.remote((action,p)=>({id:p.requestId===file.requestId?'9':'8'}));
  await v.syncNow();await v.syncNow();
  assert.deepEqual(h.calls.map(c=>c.p.requestId),[reply.requestId,file.requestId]);
  assert.deepEqual(h.calls[1].p,file);
  assert.deepEqual(receipts.map(r=>r.status),['posted','posted']);h.engine.dispose();
});
