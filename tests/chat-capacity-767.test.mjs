import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
const migration='modules/chat-capacity-767.sql';
const MiB=1024**2,GiB=1024**3;
const error=message=>({message});

test('767 | founder-managed chat storage is independent from plan and company controls',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const release=JSON.parse(await read('release.json'));
  for(const file of release.migrations.slice(1)){
    if(file===migration)break;
    await db.exec(await read(file));
  }
  const query=async(sql,...args)=>(await db.query(sql,args)).rows[0];
  const patch=await read(migration);
  const sharedBefore=await query("select pg_get_functiondef('wow_limits.admit()'::regprocedure) as admission, pg_get_functiondef('wow_limits.storage_used(uuid)'::regprocedure) as usage");
  await db.exec(patch);
  await db.exec(patch);
  assert.deepEqual(await query("select pg_get_functiondef('wow_limits.admit()'::regprocedure) as admission, pg_get_functiondef('wow_limits.storage_used(uuid)'::regprocedure) as usage"),sharedBefore);
  for(const role of ['anon','authenticated','service_role']){
    const permissions=await query(`select
      has_function_privilege($1,'public.wow_platform_limits(uuid,uuid,text,jsonb)','execute') as admin,
      has_function_privilege($1,'public.wow_chat_service(text,jsonb)','execute') as classic,
      has_function_privilege($1,'public.wow_chat_parts_service(text,jsonb)','execute') as parts,
      has_function_privilege($1,'wow_limits.set_chat_storage(uuid,uuid,jsonb)','execute') as setter,
      has_function_privilege($1,'wow_limits.chat_storage_controls(uuid)','execute') as getter,
      has_function_privilege($1,'wow_limits.admit_chat_storage()','execute') as admission,
      has_table_privilege($1,'wow_limits.chat_capacity','select,insert,update,delete') as direct,
      (select relrowsecurity from pg_class where oid='wow_limits.chat_capacity'::regclass) as rls`,role);
    const trusted=role==='service_role';
    assert.deepEqual(permissions,{admin:trusted,classic:trusted,parts:trusted,setter:false,getter:false,admission:false,direct:false,rls:true});
  }

  const workspaceId=uuid(),sibling=uuid();
  await query("insert into public.wow_workspaces(id,name) values ($1,'Studio'),($2,'Sibling')",workspaceId,sibling);
  async function account(name,wid=workspaceId,role='custom',permissions=['chat.view','chat.edit']){
    const userId=uuid(),sessionId=uuid();
    await query('insert into auth.users(id) values($1)',userId);
    await query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)",userId,wid,name+'@test.invalid',name,role,permissions);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    await query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',sessionId,userId);
    return {userId,sessionId};
  }
  const founder=await account('founder',sibling,'owner'),owner=await account('owner',workspaceId,'owner');
  const peer=await account('peer'),viewer=await account('viewer',workspaceId,'custom',['chat.view']);
  const outsider=await account('outsider');
  await query('insert into public.wow_platform_owners(user_id) values($1)',founder.userId);
  const platform=async(action,payload,who=founder)=>(await query(
    'select public.wow_platform_limits($1,$2,$3,$4::jsonb) as result',
    who.userId,who.sessionId,'platform.'+action,JSON.stringify(payload))).result;
  const get=(id=workspaceId)=>platform('limits.get',{workspaceId:id});
  const set=(version,storageBytes,who=founder,extra={})=>platform('limits.set',
    {workspaceId,chatStorageControls:{version,storageBytes},...extra},who);
  const audit=async()=>(await query("select count(*) as n from public.wow_platform_company_audit where workspace_id=$1 and action='chat_storage_limits_updated'",workspaceId)).n;
  const call=async(who,action,data)=>(await query(
    action==='begin'?'select public.wow_chat_parts_service($1,$2) as result':'select public.wow_chat_service($1,$2) as result',
    action,JSON.stringify({...data,...who}))).result;
  const {roomId}=await call(owner,'group',{name:'Workshop',members:[peer.userId,viewer.userId]});
  const meta=(bytes=8*MiB)=>({roomId,requestId:uuid(),purpose:'message',name:'report.pdf',
    mime:'application/pdf',kind:'pdf',bytes,digest:'a'.repeat(64)});
  const multipart=(bytes=3*GiB)=>({...meta(bytes),headDigest:'b'.repeat(64),tailDigest:'c'.repeat(64),priorDigest:null});
  const before=await get();
  assert.deepEqual(before.chatStorageControls,{version:0,storageBytes:null});
  assert.equal(before.chatUsedBytes,0);
  for(const actor of [viewer,outsider,founder]){
    await assert.rejects(call(actor,'begin',multipart()),error('ACCESS_DENIED'));
    await assert.rejects(call(actor,'reserve',meta()),error('ACCESS_DENIED'));
  }
  await assert.rejects(set(0,0,owner),error('ACCESS_DENIED'));
  await assert.rejects(set(0,0,{...founder,sessionId:owner.sessionId}),error('ACCESS_DENIED'));
  await assert.rejects(set(0,0,founder,{workspaceId:uuid()}),error('COMPANY_NOT_FOUND'));
  await assert.rejects(platform('limits.get',{workspaceId,chatStorageControls:{}}),error('INVALID_LIMITS'));
  for(const bad of [-1,1.5,'1',Number.MAX_SAFE_INTEGER+1,true,{},[],undefined]){
    await assert.rejects(set(0,bad),error('INVALID_LIMITS'));
  }
  for(const extra of [{storageControls:{}},{planId:uuid()},{callControls:{}},{founderGuide:{}},
    {chatStorageControls:{version:0,storageBytes:null,extra:true}},{chatStorageControls:{version:null,storageBytes:0}}]){
    await assert.rejects(set(0,1,founder,extra),error('INVALID_LIMITS'));
  }
  assert.equal(await audit(),0);

  // These are logical reservations. No large objects are allocated or sent to Storage.
  const large=multipart(),small=meta();
  await db.exec('set role service_role');
  const file=await call(owner,'begin',large);
  const ordinary=await call(owner,'reserve',small);
  const total=large.bytes+small.bytes;
  assert.equal((await get()).chatUsedBytes,total);
  const stopped=await set(0,0);
  assert.deepEqual(stopped.chatStorageControls,{version:1,storageBytes:0});
  assert.deepEqual(stopped.storageControls,before.storageControls);
  assert.equal(stopped.usedBytes,total);
  assert.equal(stopped.chatUsedBytes,total);
  assert.deepEqual((await set(0,0)).chatStorageControls,stopped.chatStorageControls);
  await assert.rejects(set(0,total),error('CONFLICT'));
  await assert.rejects(call(owner,'reserve',meta(1)),error('CHAT_STORAGE_LIMIT_REACHED'));
  await assert.rejects(call(peer,'begin',multipart()),error('CHAT_STORAGE_LIMIT_REACHED'));
  assert.deepEqual(await call(owner,'begin',large),file);
  assert.deepEqual(await call(owner,'reserve',small),ordinary);
  assert.equal((await call(owner,'finish',{roomId,assetId:ordinary.id})).asset.id,ordinary.id);
  const sent=await call(owner,'send',{roomId,assetId:ordinary.id,requestId:uuid()});
  assert.ok(sent.id);
  const profile={...meta(1),roomId:null,purpose:'profile',kind:'image',name:'avatar.png',mime:'image/png'};
  await call(founder,'reserve',profile);
  assert.equal((await get(sibling)).chatUsedBytes,1);
  assert.equal((await get(sibling)).chatStorageControls.storageBytes,null);
  await db.exec('reset role');
  assert.equal(await audit(),1);

  // Quotas are workspace-wide and count pending uploads until confirmed GC.
  const reserved=meta(123);
  const exact=total+reserved.bytes;
  assert.deepEqual((await set(1,exact)).chatStorageControls,{version:2,storageBytes:exact});
  await call(peer,'reserve',reserved);
  await assert.rejects(call(owner,'reserve',meta(1)),error('CHAT_STORAGE_LIMIT_REACHED'));
  assert.equal((await get()).chatUsedBytes,exact);
  const id=(await call(peer,'reserve',reserved)).id;
  await query("update wow_collab.chat_assets set state='trash' where id=$1",id);
  await assert.rejects(call(owner,'reserve',meta(1)),error('CHAT_STORAGE_LIMIT_REACHED'));
  await call(owner,'gcAck',{assetId:id});
  assert.equal((await get()).chatUsedBytes,total);
  await db.exec(patch);
  assert.deepEqual((await get()).chatStorageControls,{version:2,storageBytes:exact});
  const restored=await set(2,null);
  assert.deepEqual(restored.chatStorageControls,{version:3,storageBytes:null});
  assert.equal(await audit(),3);
  await assert.rejects(set(0,null),error('CONFLICT'));

  // A total-company override and an assigned plan each remain effective.
  // A chat administrator cannot change a subscription by changing chat bytes.
  const storageControls={version:0,storageBytes:total,planStorageBytes:null};
  const global=await platform('limits.set',{workspaceId,storageControls});
  assert.equal(global.effectiveStorageBytes,total);
  assert.deepEqual(global.chatStorageControls,restored.chatStorageControls);
  await assert.rejects(call(owner,'begin',multipart()),error('STORAGE_LIMIT_REACHED'));
  await assert.rejects(call(peer,'reserve',meta(1)),error('STORAGE_LIMIT_REACHED'));
  const planId=uuid(),planBytes=2*GiB;
  await platform('plans.save',{id:planId,name:'Team',deviceLimit:3,storageBytes:planBytes,version:0});
  const assigned=await platform('limits.set',{workspaceId,planId,expiresAt:null,version:0,doubleBundle:true,extraDevices:2});
  assert.equal(assigned.effectiveStorageBytes,total);
  const reset=await platform('limits.set',{workspaceId,storageControls:{version:1,storageBytes:null,planStorageBytes:2*planBytes}});
  const generous=await set(3,Number.MAX_SAFE_INTEGER);
  assert.equal(generous.effectiveStorageBytes,2*planBytes);
  for(const field of ['plan','version','effectiveDeviceLimit','addOnMonthlyUSD','storageControls','callControls']){
    assert.deepEqual(generous[field],reset[field]);
  }
  const remaining=2*planBytes-total;
  await call(peer,'begin',multipart(remaining));
  assert.equal((await get()).chatUsedBytes,2*planBytes);
  await assert.rejects(call(peer,'reserve',meta(1)),error('STORAGE_LIMIT_REACHED'));
  await assert.rejects(call(owner,'begin',multipart()),error('STORAGE_LIMIT_REACHED'));
  assert.equal((await get()).usedBytes,2*planBytes);
  await query("update wow_limits.subscriptions set expires_at=now()-interval '1 second' where workspace_id=$1",workspaceId);
  await assert.rejects(call(owner,'begin',multipart()),error('SUBSCRIPTION_EXPIRED'));

  // No byte ceiling on the other company. Rate controls still stop both protocols.
  await query(`insert into wow_collab.chat_assets(workspace_id,owner_id,request_id,purpose,name,kind,mime,bytes,digest)
    select $1,$2,gen_random_uuid(),'profile','avatar.png','image','image/png',1,repeat('b',64)
    from generate_series(1,199)`,sibling,founder.userId);
  await assert.rejects(call(founder,'reserve',{...profile,requestId:uuid()}),error('RATE_LIMITED'));
  const colleague=await account('colleague',sibling);
  const room=await call(founder,'group',{name:'Sales',members:[colleague.userId]});
  await assert.rejects(call(founder,'begin',{...multipart(),roomId:room.roomId}),error('RATE_LIMITED'));
  await query('delete from auth.sessions where id=$1',founder.sessionId);
  await assert.rejects(set(4,null),error('ACCESS_DENIED'));
  assert.equal(await audit(),4);
});
