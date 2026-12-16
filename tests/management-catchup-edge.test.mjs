import test from 'node:test';
import assert from 'node:assert/strict';
import {managementCatchup} from '../supabase/functions/wow-cloud/management-catchup.mjs';

const url='https://example.invalid/functions/v1/wow-management-catchup';
const binding='a9632cc1-e92c-408c-9a1f-94c2fc5307ca',proof='ab'.repeat(32);
const time=String(Math.floor(Date.now()/1000)),previewKey=Buffer.alloc(16,123).toString('base64url');
const roomId=crypto.randomUUID(),messageId='9007199254740993';
const validUntil=new Date(Date.now()+60000).toISOString();
const request=(headers={},options={})=>new Request(url,{method:'POST',headers:{
  'X-Mark-Binding':binding,'X-Mark-After':'0','X-Mark-Time':time,'X-Mark-Proof':proof,...headers},...options});
const item=(kind='test',details={})=>({
  event:{id:crypto.randomUUID(),kind,details,createdAt:new Date().toISOString()},
  recipient:{bindingId:binding,validUntil,language:'en',companyName:'Internal Co',userId:'private-user',workspaceId:'private-workspace'}
});
const page=(items=[],changes={})=>({next:'32',more:false,previewKey,items,...changes});
const run=(result,headers)=>managementCatchup(request(headers),{managementCatchup:async()=>result});
async function failure(response,status){
  assert.equal(response.status,status);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(await response.text(),'');
}
async function decrypt({eventId,bindingId,preview}){
  const [iv,sealed]=preview.split('.').map(part=>Buffer.from(part,'base64url'));
  const key=await crypto.subtle.importKey('raw',Buffer.from(previewKey,'base64url'),'AES-GCM',false,['decrypt']);
  const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:Buffer.from(bindingId+'\n'+eventId)},key,sealed);
  return JSON.parse(new TextDecoder().decode(plaintext));
}

test('preserves exact bigint cursor and proof, returns an encrypted notice once per event and no service metadata',async()=>{
  const contactId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const chat=item('founder.message',{destination:'management',workspaceId,contactId,expiresAt:validUntil,
    previewSender:'Private sender',previewText:'Private message'});
  chat.recipient.workspaceId=workspaceId;
  const after='9223372036854775806',next='9223372036854775807';
  let args;
  const response=await managementCatchup(request({'X-Mark-After':after}),{
    managementCatchup:async(...values)=>{args=values;return page([chat,chat],{next,more:true,secret:'private-rpc'});}
  });
  assert.deepEqual(args,[binding,after,time,proof]);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const raw=await response.text();
  for(const secret of [previewKey,proof,roomId,messageId,'Private sender','Private message','Internal Co','private-'])
    assert.equal(raw.includes(secret),false);
  const result=JSON.parse(raw),notice=result.items[0];
  assert.deepEqual(result,{next,more:true,items:[{eventId:chat.event.id,kind:'notice',bindingId:binding,
    expiresAtMs:String(Date.parse(validUntil)),preview:notice.preview,activity:'founder.message',contactId}]});
  assert.deepEqual(await decrypt(notice),['WOW','New private message',
    {activity:'founder.message',contactId,expiresAtMs:String(Date.parse(validUntil))}]);
  await assert.rejects(decrypt({...notice,eventId:crypto.randomUUID()}));
  await assert.rejects(decrypt({...notice,bindingId:crypto.randomUUID()}));
});

test('finance, staff and workflow notices use the live encrypted format and the earlier expiry',async()=>{
  const expiresAt=new Date(Date.now()+30000).toISOString();
  const input=[item('payment',{customer:'Private customer',currency:'TRY',amount:109}),
    item('device.request',{route:'notifications',expiresAt}),item('workflow.task',{route:'workflows',tab:'inbox'})];
  const response=await run(page(input));
  const {items}=await response.json();
  assert.deepEqual(items.map(row=>row.eventId),input.map(row=>row.event.id));
  assert.ok(items.every(row=>row.kind==='notice'&&!row.roomId&&!row.callId));
  assert.match((await decrypt(items[0]))[1],/Private customer/);
  assert.equal(items[1].expiresAtMs,String(Date.parse(expiresAt)));
  assert.deepEqual((await decrypt(items[1]))[2],{activity:'device.request'});
  assert.match((await decrypt(items[2]))[0],/New task/);
});

test('expired events never replay and filtered pages can advance to the next batch',async()=>{
  const expired=new Date(Date.now()-4000).toISOString(),old=item();
  old.recipient.validUntil=expired;
  const response=await run(page([old,item('device.request',{route:'notifications',expiresAt:expired})],{more:true}));
  assert.deepEqual(await response.json(),{next:'32',more:true,items:[]});
  assert.deepEqual(await (await run(page([],{next:'32'}),{'X-Mark-After':'32'})).json(),{next:'32',more:false,items:[]});
  const full=await run(page(Array.from({length:32},()=>item())));
  assert.equal((await full.json()).items.length,32);
});

test('invalid request, body, browser origin, noncanonical numbers or stale proof never contact the database',async()=>{
  let calls=0;
  const remote={managementCatchup:async()=>{calls++;return null;}};
  for(const req of [request({origin:'https://example.invalid'}),request({},{method:'GET'}),request({},{body:'secret'}),
    request({'Content-Length':'0'},{body:'secret'}),request({'X-Mark-Proof':proof.toUpperCase()}),
    request({'X-Mark-Proof':'abc'}),request({'X-Mark-Binding':binding.toUpperCase()}),request({'X-Mark-Time':time+'1'}),
    ...['','1.0','+1','-1','01','9223372036854775808'].map(value=>request({'X-Mark-After':value}))])
    await failure(await managementCatchup(req,remote),400);
  for(const offset of [-500,500])await failure(await managementCatchup(request({'X-Mark-Time':String(Number(time)+offset)}),remote),403);
  assert.equal(calls,0);
});

test('empty proxy streams work and a stalled upload cannot hold an RPC open',async()=>{
  let calls=0,cancelled=false;
  const remote={managementCatchup:async()=>{calls++;return page([]);}};
  const empty=await managementCatchup(request({},{body:''}),remote);
  assert.equal(empty.status,200);
  const stalled=new ReadableStream({cancel(){cancelled=true;}});
  await failure(await managementCatchup(request({},{body:stalled,duplex:'half'}),remote),400);
  assert.equal(cancelled,true);
  assert.equal(calls,1);
});

test('revocation, malformed RPC data, cross-binding and unauthorized kinds never return partial previews or advance the cursor',async()=>{
  await failure(await run(null),403);
  await failure(await managementCatchup(request(),{managementCatchup:async()=>{throw Error('Private database details');}}),503);
  const wrong=item();wrong.recipient.bindingId=crypto.randomUUID();
  const malformed=item();malformed.event.id='untrusted';
  const badExpiry=item();badExpiry.recipient.validUntil='bad-date';
  for(const result of [undefined,page([item(),wrong]),page([malformed]),page([badExpiry]),page([item('chat',{})]),
    page([item(),item('call.missed',{roomId,callId:crypto.randomUUID(),originalCaller:crypto.randomUUID()})]),
    ...['founder.call','founder.cancel','chat','call','call.cancel','operations','support.reply','platform.announcement'].map(kind=>page([item(),item(kind)])),
    page(Array(33).fill(item())),page([],{more:1}),page([],{next:'0',more:true}),page([item()],{next:'0'}),
    ...[null,'','abc','B'.repeat(22)].map(key=>page([item()],{previewKey:key})),
    ...[1,'-1','01','9223372036854775808'].map(next=>page([],{next}))])
    await failure(await run(result),503);
  await failure(await run(page([]),{'X-Mark-After':'33'}),503);
});
