'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto,randomUUID,createHash}=require('node:crypto');
const Cloud=require('../cad-cloud.js');
const MAX=2000000,origin='https://fixture.supabase.co',clock=Date.parse('2026-12-01T12:00:00Z');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const problem=code=>Object.assign(Error(code),{code});
const drawing=JSON.stringify({format:'mark-furniture-cad',version:1,units:'mm',name:'طاولة',parts:[]});

function fixture(options={}){
 let scope='verified-account-1',identity={workspaceId:randomUUID(),userId:randomUUID()},permissions=new Set(['files.view','files.edit','files.export']);
 const files=[],reservations=new Map(),calls=[],downloads=[];
 function file(name='طاولة.markcad.json',bytes=Buffer.from(drawing),extra={}){
  const value={id:randomUUID(),name,bytes:bytes.length,originalBytes:bytes.length,digest:digest(bytes),mime:'text/plain',kind:'document',
   createdAt:new Date(clock).toISOString(),folderId:null,archived:false,...extra};files.push({meta:value,bytes});return value;
 }
 const request=async(action,data,guard)=>{
  await options.beforeTransport?.(action,data);guard.assertAuthorized();calls.push({action,data:structuredClone(data)});
  let result;
  if(action==='files.upload'){
   let stored=reservations.get(data.requestId);
   if(!stored){stored=file(data.name,Buffer.from(data.data,'base64'));reservations.set(data.requestId,stored);}
   result={file:stored};
  }else if(action==='files.list'){
   const matches=files.filter(f=>f.meta.name.toLowerCase().includes(data.query.toLowerCase())&&f.meta.kind===data.kind&&!f.meta.archived);
   result={files:matches.slice(data.offset,data.offset+60).map(f=>f.meta),count:matches.length};
  }else if(action==='files.open'){
   const entry=files.find(f=>f.meta.id===data.fileId);assert(entry,'fixture file exists');
   result={name:entry.meta.name,mime:entry.meta.mime,digest:entry.meta.digest,
    url:origin+'/storage/v1/object/sign/mark-robot-private/files/'+identity.workspaceId+'/'+identity.userId+'/'+entry.meta.id+'/'+entry.meta.digest+'?token=private-token&download='+encodeURIComponent(entry.meta.name),
    expiresAt:new Date(clock+60000).toISOString()};
  }else assert.fail('Unexpected action '+action);
  if(options.reply)result=await options.reply(action,result,data);
  guard.assertAuthorized();return result;
 };
 const fetch=async(url,init)=>{
  downloads.push({url,init});
  if(options.fetch)return options.fetch(url,init);
  const entry=files.find(f=>url.includes('/'+f.meta.id+'/'));assert(entry);
  return new Response(entry.bytes,{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Length':String(entry.bytes.length)}});
 };
 const api=Cloud.create({getScope:()=>scope,getIdentity:()=>({...identity}),can:p=>permissions.has(p),request,
  projectUrl:origin,fetch,crypto:webcrypto,now:()=>clock,...options.adapter});
 return {api,file,files,calls,downloads,permissions,identity:()=>identity,scope(value){scope=value;},switchAccount(){identity={workspaceId:randomUUID(),userId:randomUUID()};scope+='changed';}};
}

test('private copies require verified CAD scope and the current file capabilities',async()=>{
 const f=fixture();assert.equal(f.api.canSave(),true);assert.equal(f.api.canOpen(),true);
 f.permissions.delete('files.export');assert.equal(f.api.canSave(),true);assert.equal(f.api.canOpen(),false);
 await assert.rejects(f.api.list({offset:0}),{code:'ACCESS_DENIED'});
 f.permissions.delete('files.edit');assert.equal(f.api.canSave(),false);
 await assert.rejects(f.api.save({name:'Desk.markcad.json',text:drawing,requestId:randomUUID()}),{code:'ACCESS_DENIED'});
 f.permissions.add('files.edit');f.permissions.add('files.export');f.scope('');
 assert.equal(f.api.canSave(),false);assert.equal(f.api.canOpen(),false);assert.equal(f.calls.length,0);
 const unsafe=fixture({adapter:{projectUrl:'https://fixture.supabase.co/another/path'}});assert.equal(unsafe.api.canOpen(),false);
});

test('save writes exact UTF8 bytes and uncertain retries retain one UUID and immutable payload',async()=>{
 let first=true;
 const f=fixture({reply(action,result){if(action==='files.upload'&&first){first=false;throw problem('NETWORK');}return result;}});
 const input={name:'طاولة.markcad.json',text:drawing,requestId:randomUUID()};
 await assert.rejects(f.api.save(input),{code:'NETWORK'});const saved=await f.api.save(input);
 assert.notEqual(saved.id,input.requestId);assert.equal(saved.id,f.files[0].meta.id);assert.equal(f.files.length,1);
 assert.deepEqual(Object.keys(saved).sort(),['createdAt','id','name']);
 const sent=f.calls.filter(c=>c.action==='files.upload');assert.equal(sent.length,2);assert.deepEqual(sent[0].data,sent[1].data);
 assert.equal(sent[0].data.mime,'text/plain');assert.equal(sent[0].data.folderId,null);
 assert.equal(sent[0].data.originalBytes,Buffer.byteLength(drawing));assert.equal(Buffer.from(sent[0].data.data,'base64').toString('utf8'),drawing);
 for(const change of [{name:'Renamed.markcad.json'},{text:drawing+' '}])await assert.rejects(f.api.save({...input,...change}),{code:'IDEMPOTENCY_MISMATCH'});
 f.switchAccount();await assert.rejects(f.api.save(input),{code:'ACCESS_DENIED'});assert.equal(f.calls.length,2);
});

test('save refuses oversized UTF8, unsafe names, malformed receipts and offline queue acknowledgements',async()=>{
 const f=fixture(),base={name:'Desk.markcad.json',text:drawing,requestId:randomUUID()};
 for(const name of ['Desk.json','../Desk.markcad.json','Desk.markcad.json.exe','Desk\n.markcad.json'])
  await assert.rejects(f.api.save({...base,name}),{code:'INVALID_CAD_FILE'});
 await assert.rejects(f.api.save({...base,text:'ش'.repeat(MAX/2+1)}),{code:'CAD_FILE_TOO_LARGE'});
 await assert.rejects(f.api.save({...base,text:'\ud800'}),{code:'INVALID_CAD_FILE'});
 assert.equal(f.calls.length,0);
 for(const reply of [(_a,r)=>({...r,queued:true}),(_a,r)=>({file:{...r.file,digest:'0'.repeat(64)}}),(_a,r)=>({file:{...r.file,bytes:1}})]){
  const bad=fixture({reply});await assert.rejects(bad.api.save({...base,requestId:randomUUID()}),{code:'INVALID_RESPONSE'});
 }
});

test('list advances raw server pages even when substring matches contain no CAD snapshots',async()=>{
 const f=fixture();for(let i=0;i<60;i++)f.file('Other-'+i+'.markcad.json.backup');const wanted=f.file('Chair.markcad.json');
 assert.deepEqual(await f.api.list({offset:0}),{files:[],nextOffset:60});
 const next=await f.api.list({offset:60});assert.equal(next.nextOffset,null);assert.deepEqual(next.files,[{id:wanted.id,name:wanted.name,bytes:wanted.bytes,createdAt:wanted.createdAt}]);
 assert.deepEqual(f.calls.map(c=>c.data.offset),[0,60]);assert(f.calls.every(c=>c.data.kind==='document'&&c.data.query==='.markcad.json'&&c.data.archived===false));
 await assert.rejects(f.api.list({offset:-1}),{code:'INVALID_REQUEST'});await assert.rejects(f.api.list({offset:2501}),{code:'INVALID_REQUEST'});
 const bad=fixture({reply:()=>({files:[],count:'60'})});await assert.rejects(bad.api.list({offset:0}),{code:'INVALID_RESPONSE'});
});

test('My Files candidates that cannot be opened as CAD do not block eligible siblings',async()=>{
 const f=fixture();f.file('.markcad.json');f.file('Large.markcad.json',Buffer.from(drawing),{bytes:MAX+1});
 const wanted=f.file('Chair.MarkCAD.JSON'),next=await f.api.list({offset:0});
 assert.deepEqual(next,{files:[{id:wanted.id,name:wanted.name,bytes:wanted.bytes,createdAt:wanted.createdAt}],nextOffset:null});
 assert.deepEqual(await f.api.read({id:wanted.id}),{name:wanted.name,text:drawing});
});

test('read authenticates its signed path, streams bounded bytes and verifies the actual SHA256 without exposing a URL',async()=>{
 const f=fixture(),file=f.file();await f.api.list({offset:0});const result=await f.api.read({id:file.id});
 assert.deepEqual(result,{name:file.name,text:drawing});assert.equal(f.downloads.length,1);
 const opts=f.downloads[0].init;assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
 assert.equal(opts.headers,undefined);assert.equal(f.calls.at(-1).data.download,true);
 assert.doesNotMatch(JSON.stringify(result),/token=|storage\/v1/);
});

test('read accepts the deployed company folder wrapper only for the same bound workspace',async()=>{
 for(const mismatch of [false,true]){
  const f=fixture({reply:(a,r)=>a==='files.open'?{...r,url:r.url.replace('/mark-robot-private/',
   '/mark-robot-private/companies/Studio-1--'+(mismatch?randomUUID():f.identity().workspaceId)+'/')}:r});
  const file=f.file();
  if(mismatch){await assert.rejects(f.api.read({id:file.id}),{code:'INVALID_RESPONSE'});assert.equal(f.downloads.length,0);}
  else assert.deepEqual(await f.api.read({id:file.id}),{name:file.name,text:drawing});
 }
});

test('read refuses wrong origins, tenants, owners, IDs, digests, expiry and URL decorations before any download',async()=>{
 const mutations=[r=>({...r,url:r.url.replace('https:','http:')}),r=>({...r,url:r.url.replace('fixture.supabase.co','other.invalid')}),
  r=>({...r,url:r.url.replace('/files/','/chat/')}),r=>({...r,url:r.url.replace(/\/files\/[^/]+\//,'/files/'+randomUUID()+'/')}),
  r=>({...r,url:r.url.replace(/(\/files\/[^/]+\/)\w[^/]+\//,'$1'+randomUUID()+'/')}),
  r=>({...r,url:r.url.replace(/\/[^/]+\/[a-f0-9]{64}\?/, '/'+randomUUID()+'/'+r.digest+'?')}),
  r=>({...r,url:r.url.replace(r.digest,'0'.repeat(64))}),r=>({...r,url:r.url+'&token=another'}),r=>({...r,url:r.url+'&redirect=https://other.invalid'}),
  r=>({...r,url:r.url+'#fragment'}),r=>({...r,url:r.url.replace('https://','https://user:pass@')}),
  r=>({...r,expiresAt:new Date(clock-1).toISOString()}),r=>({...r,expiresAt:new Date(clock+3600000).toISOString()}),
  r=>({...r,name:'Different.html'}),r=>({...r,mime:'text/html'})];
 for(const mutate of mutations){const f=fixture({reply:(action,r)=>action==='files.open'?mutate(r):r}),file=f.file();
  await assert.rejects(f.api.read({id:file.id}),{code:'INVALID_RESPONSE'});assert.equal(f.downloads.length,0);}
});

test('read rejects corrupt, invalid UTF8, misleading length and unbounded streamed responses',async()=>{
 for(const bytes of [Buffer.from(drawing+' '),Uint8Array.of(0xff,0xfe)]){
  const invalidUtf8=bytes[0]===255,f=fixture({fetch:async()=>new Response(bytes,{headers:{'Content-Type':'text/plain'}})}),file=f.file();
  if(invalidUtf8){file.digest=digest(bytes);file.bytes=bytes.length;}
  await assert.rejects(f.api.read({id:file.id}),{code:'INVALID_CAD_FILE'});
 }
 for(const length of [MAX+1,'2','invalid']){
  const f=fixture({fetch:async()=>new Response(drawing,{headers:{'Content-Type':'text/plain','Content-Length':String(length)}})}),file=f.file();
  await assert.rejects(f.api.read({id:file.id}),e=>['CAD_FILE_TOO_LARGE','INVALID_RESPONSE'].includes(e.code));
 }
 let cancelled=false;
 const f=fixture({fetch:async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(MAX));c.enqueue(Uint8Array.of(1));},cancel(){cancelled=true;}}),{headers:{'Content-Type':'text/plain'}})}),file=f.file();
 await assert.rejects(f.api.read({id:file.id}),{code:'CAD_FILE_TOO_LARGE'});assert.equal(cancelled,true);
 const mismatch=fixture({reply:(a,r)=>a==='files.open'?{...r,digest:digest(Buffer.from(drawing+' ')),url:r.url.replace(r.digest,digest(Buffer.from(drawing+' ')))}:r}),listed=mismatch.file();
 await mismatch.api.list({offset:0});await assert.rejects(mismatch.api.read({id:listed.id}),{code:'INVALID_RESPONSE'});assert.equal(mismatch.downloads.length,0);
});

test('CORS-filtered compressed transfer length does not replace the decoded byte count and checksum',async()=>{
 const f=fixture({fetch:async()=>{
  const response=new Response(drawing,{headers:{'Content-Type':'text/plain','Content-Length':'50'}});
  Object.defineProperty(response,'type',{value:'cors'});return response;
 }}),file=f.file();
 await f.api.list({offset:0});assert.deepEqual(await f.api.read({id:file.id}),{name:file.name,text:drawing});
});

test('scope, permission, project-guard and cancellation fences survive token refresh and async upload/read work',async()=>{
 let f=fixture({beforeTransport(){f.switchAccount();}});await assert.rejects(f.api.save({name:'Desk.markcad.json',text:drawing,requestId:randomUUID()}),{code:'ACCESS_DENIED'});assert.equal(f.calls.length,0);
 f=fixture({reply:(_a,r)=>{f.permissions.delete('files.edit');return r;}});
 await assert.rejects(f.api.save({name:'Desk.markcad.json',text:drawing,requestId:randomUUID()}),{code:'ACCESS_DENIED'});assert.equal(f.files.length,1,'a late cancellation cannot pretend to undo a server write');
 const controller=new AbortController();let projectCurrent=true;
 f=fixture({fetch:async()=>{controller.abort();return new Response(drawing,{headers:{'Content-Type':'text/plain'}});}});let file=f.file();
 await assert.rejects(f.api.read({id:file.id},{signal:controller.signal}),{code:'CANCELLED'});
 f=fixture({reply:(action,r)=>{if(action==='files.open')projectCurrent=false;return r;}});file=f.file();
 await assert.rejects(f.api.read({id:file.id},{assertAuthorized(){if(!projectCurrent)throw problem('CANCELLED');}}),{code:'CANCELLED'});assert.equal(f.downloads.length,0);
 f=fixture({fetch:async()=>new Response(new ReadableStream({start(c){c.enqueue(Buffer.from(drawing));},pull(c){f.switchAccount();c.close();}}),{headers:{'Content-Type':'text/plain'}})});file=f.file();
 await assert.rejects(f.api.read({id:file.id}),{code:'ACCESS_DENIED'});
});

test('a refused download aborts its private transfer even before a reader has been acquired',async()=>{
 for(const revoke of [false,true]){
  let downloadSignal;
  const f=fixture({fetch:async(_url,init)=>{
   downloadSignal=init.signal;if(revoke)f.switchAccount();
   return new Response(drawing,{headers:{'Content-Type':'text/plain','Content-Length':String(MAX+1)}});
  }}),file=f.file();
  await assert.rejects(f.api.read({id:file.id}),{code:revoke?'ACCESS_DENIED':'CAD_FILE_TOO_LARGE'});
  assert.equal(downloadSignal.aborted,true);
 }
});
