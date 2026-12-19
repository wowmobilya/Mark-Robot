import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

import {chatParts} from '../supabase/functions/wow-cloud/modules/chat-parts.mjs';
import {createStorageMaintenance} from '../supabase/functions/wow-cloud/modules/maintenance.mjs';

const read=f=>readFile(new URL('../supabase/'+f,import.meta.url),'utf8');
const migration='modules/chat-parts-766.sql';
const sha=data=>createHash('sha256').update(data).digest('hex');
const manifest=hashes=>sha(Buffer.concat(hashes.map(hash=>Buffer.from(hash,'hex'))));
const chunk=4194304;

test('766 | resumable chat parts, message authorization, quotas and both collectors',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const release=JSON.parse(await read('release.json'));
  for(const file of release.migrations.slice(1)){
    if(file===migration)break;
    await db.exec(await read(file));
  }
  const patch=await read(migration);
  await db.exec(patch);
  await db.exec(patch);
  const query=async(sql,...args)=>(await db.query(sql,args)).rows;
  const one=async(sql,...args)=>(await query(sql,...args))[0];
  const rpc=async(fn,action,data)=>(await one('select public.'+fn+'($1,$2::jsonb) as result',action,JSON.stringify(data))).result;
  const maintenance=(action,data={})=>rpc('wow_storage_maintenance',action,data);
  const wid=randomUUID(),otherWid=randomUUID();
  await query("insert into public.wow_workspaces(id,name) values ($1,'Studio'),($2,'Other')",wid,otherWid);
  const folder=(await one("select wow_storage_company.folder_key($1,'Studio') as name",wid)).name+'/';
  async function account(name,role='custom',workspace=wid){
    const userId=randomUUID(),sessionId=randomUUID();
    await query('insert into auth.users(id) values($1)',userId);
    await query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,array['chat.view','chat.edit','chat.delete'])",userId,workspace,name+'@test.invalid',name,role);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    await query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',sessionId,userId);
    const call=fn=>(action,body={})=>rpc(fn,action,{...body,userId,sessionId});
    return {userId,sessionId,chat:call('wow_chat_service'),parts:call('wow_chat_parts_service')};
  }
  const owner=await account('owner','owner'),peer=await account('peer'),outsider=await account('outsider');
  const other=await account('other','owner',otherWid);
  const {roomId}=await owner.chat('group',{name:'Studio group',members:[peer.userId]});
  const {roomId:target}=await owner.chat('group',{name:'Recipients',members:[outsider.userId]});
  const hashes=['one','two','last'].map(sha);
  const file={roomId,requestId:randomUUID(),name:'sample.mp4',kind:'video',mime:'video/mp4',
    bytes:2*chunk+19,digest:manifest(hashes),headDigest:sha('head'),tailDigest:sha('tail'),priorDigest:sha('prior')};
  const block=(assetId,index)=>({roomId,assetId,index,digest:hashes[index],bytes:index===2?19:chunk});
  const deny=p=>assert.rejects(p,/ACCESS_DENIED/);
  const put=(path,size)=>query("insert into storage.objects(bucket_id,name,metadata) values('mark-robot-private',$1,jsonb_build_object('size',$2::integer))",path,size);
  const remove=path=>query("delete from storage.objects where bucket_id='mark-robot-private' and name=$1",path);
  const status=async id=>one("select state,part_cursor as cursor,(select count(*) from wow_collab.chat_parts where asset_id=$1) as parts from wow_collab.chat_assets where id=$1",id);

  for(const role of ['anon','authenticated','service_role']){
    const row=await one("select has_function_privilege($1,'public.wow_chat_parts_service(text,jsonb)','execute') as rpc,has_table_privilege($1,'wow_collab.chat_parts','select,insert,update,delete') as direct",role);
    assert.deepEqual(row,{rpc:role==='service_role',direct:false});
  }
  for(const actor of [outsider,other])await deny(actor.parts('begin',file));
  for(const bad of [{bytes:2*chunk,priorDigest:null},{headDigest:'bad'},{tailDigest:null},{priorDigest:null},
                     {name:'../sample.mp4'},{name:'sample.exe'},{kind:'other'},{digest:'bad'}]){
    await assert.rejects(owner.parts('begin',{...file,...bad}),/INVALID_MEDIA/);
  }
  await assert.rejects(owner.parts('begin',{...file,bytes:300*1024*1024,priorDigest:null}),/INVALID_STORAGE_QUOTA/);
  const start=await owner.parts('begin',file),id=start.id;
  assert.deepEqual(start,{id,next:0,ready:false});
  assert.deepEqual(await owner.parts('begin',file),start);
  await assert.rejects(owner.parts('begin',{...file,headDigest:sha('changed')}),/IDEMPOTENCY_MISMATCH/);
  await assert.rejects(owner.chat('reserve',{...file,purpose:'message'}),/IDEMPOTENCY_MISMATCH/);
  await deny(owner.chat('finish',{assetId:id,roomId}));
  await deny(owner.chat('send',{roomId,assetId:id,requestId:randomUUID()}));
  const first=block(id,0);
  await deny(peer.parts('prepare',first));
  await deny(owner.parts('prepare',{...first,roomId:target}));
  await assert.rejects(owner.parts('prepare',block(id,1)),/INVALID_REQUEST/);
  await assert.rejects(owner.parts('prepare',{...first,bytes:2}),/INVALID_MEDIA/);
  await assert.rejects(owner.parts('commit',first),/INVALID_REQUEST/);
  const paths=[];
  for(let index=0;index<hashes.length;index++){
    const data=block(id,index);
    const prep=await owner.parts('prepare',data);
    paths.push(['chat',wid,owner.userId,id,data.digest].join('/'));
    assert.deepEqual(prep,{id,next:index,ready:false,path:paths[index],stored:false,present:false,
      headDigest:file.headDigest,tailDigest:file.tailDigest,priorDigest:file.priorDigest,
      name:file.name,kind:file.kind,mime:file.mime,totalBytes:file.bytes});
    await assert.rejects(owner.parts('prepare',{...data,digest:sha('different')}),/IDEMPOTENCY_MISMATCH/);
    await assert.rejects(owner.parts('commit',data),/STORAGE_UNAVAILABLE/);
    const physical=(index===0?'':folder)+prep.path;
    await put(physical,data.bytes-1);
    await assert.rejects(owner.parts('commit',data),/STORAGE_UNAVAILABLE/);
    await remove(physical);
    await put(physical,data.bytes);
    assert.equal((await owner.parts('prepare',data)).present,true);
    const progress={id,next:index+1,ready:index===2};
    assert.deepEqual(await owner.parts('commit',data),progress);
    assert.deepEqual(await owner.parts('commit',data),progress);
    assert.deepEqual(await owner.parts('begin',file),progress);
    assert.equal((await owner.parts('prepare',data)).stored,true);
  }

  const send={assetId:id,roomId,requestId:randomUUID()};
  const {id:messageId}=await owner.chat('send',send);
  assert.equal((await owner.chat('send',send)).id,messageId);
  const feed=await peer.chat('feed',{roomId});
  assert.deepEqual(feed.messages.find(m=>m.id===messageId).asset,
    {id,multipart:true,name:file.name,kind:file.kind,mime:file.mime,bytes:file.bytes});
  const open={roomId,messageId,index:2};
  assert.deepEqual(await peer.chat('asset.open',open),{id,multipart:true,ttl:60});
  const signed={id,digest:hashes[2],path:paths[2],bytes:19,ttl:60};
  assert.deepEqual(await peer.parts('open',open),signed);
  await assert.rejects(peer.parts('open',{...open,index:3}),/INVALID_REQUEST/);
  for(const actor of [outsider,other])await deny(actor.parts('open',open));
  await deny(outsider.parts('open',{...open,roomId:target,assetId:id}));
  const forward=await owner.chat('forward',{roomId:target,messageId,sourceRoomId:roomId,requestId:randomUUID()});
  const forwarded={roomId:target,messageId:forward.id,index:2};
  assert.deepEqual(await outsider.parts('open',forwarded),signed);
  await query("update public.wow_accounts set permissions=array['chat.view'] where id=$1",peer.userId);
  await assert.rejects(peer.parts('open',open),/SESSION_REVOKED/);
  await query("update public.wow_sessions set session_version=(select session_version from public.wow_accounts where id=$1) where account_id=$1",peer.userId);
  await deny(peer.parts('begin',{...file,requestId:randomUUID()}));
  assert.deepEqual(await peer.parts('open',open),signed);
  await peer.chat('hide',open);
  await deny(peer.parts('open',open));
  await owner.chat('member',{roomId,targetId:peer.userId,operation:'ban'});
  await deny(peer.parts('begin',file));
  await owner.chat('delete',open);
  await deny(owner.parts('open',open));
  const age=assetId=>query("update wow_collab.chat_assets set upload_until=now()-interval '1 hour',created_at=now()-interval '2 days',storage_next_review=now()-interval '1 hour' where id=$1",assetId);
  await age(id);
  assert.deepEqual(await owner.chat('gc'),{objects:[]},'forward protects the file');
  await query("update wow_collab.messages set expires_at=now()+interval '20 seconds' where id=$1",forward.id);
  const ttl=(await outsider.parts('open',forwarded)).ttl;
  assert.ok(ttl>0&&ttl<=20);
  await query("update wow_collab.messages set expires_at=now()-interval '1 second' where id=$1",forward.id);
  await deny(outsider.parts('open',forwarded));
  const ack=()=>owner.chat('gcAck',{assetId:id});
  assert.deepEqual(await owner.chat('gc'),{objects:[{id,path:paths[0]}]});
  await ack();
  assert.deepEqual(await status(id),{state:'trash',cursor:3,parts:3});
  await remove(paths[0]);
  await ack();
  await ack();
  assert.deepEqual(await status(id),{state:'trash',cursor:3,parts:2});
  assert.deepEqual(await owner.chat('gc'),{objects:[{id,path:paths[1]}]});
  for(const key of paths.slice(1)){
    await remove(folder+key);
    await ack();
  }
  assert.deepEqual(await status(id),{state:'removed',cursor:3,parts:0});
  await assert.rejects(owner.parts('begin',file),/IDEMPOTENCY_MISMATCH/);

  // A missing confirmation after the physical write must remain discoverable.
  // Contiguous identical chunks use the same immutable path.
  const partial={...file,requestId:randomUUID(),digest:sha('incorrect manifest')};
  const {id:abandoned}=await owner.parts('begin',partial);
  const pending=block(abandoned,0);
  const firstPath=(await owner.parts('prepare',pending)).path;
  await put(folder+firstPath,chunk);
  await owner.parts('commit',pending);
  const repeated={...pending,index:1};
  assert.equal((await owner.parts('prepare',repeated)).present,true);
  await owner.parts('commit',repeated);
  const last=block(abandoned,2),lastPath=(await owner.parts('prepare',last)).path;
  await put(lastPath,last.bytes);
  await assert.rejects(owner.parts('commit',last),/INVALID_MEDIA/);
  assert.deepEqual(await status(abandoned),{state:'pending',cursor:2,parts:3});
  await age(abandoned);
  await owner.parts('prepare',last);
  assert.deepEqual(await owner.chat('gc'),{objects:[]});
  assert.deepEqual((await maintenance('claim')).jobs,[]);
  await age(abandoned);
  await query('update wow_ops.settings set storage_last_scan_at=null where workspace_id=$1',wid);
  const lease=async path=>{
    const {jobs}=await maintenance('claim');
    assert.equal(jobs.length,1);
    assert.deepEqual(await maintenance('prepare',jobs[0]),{status:'ready',path});
    return {...jobs[0],path,outcome:'removed'};
  };
  assert.equal((await maintenance('finish',await lease(firstPath))).status,'retry');
  assert.equal((await status(abandoned)).parts,3);
  await query('update wow_ops.storage_jobs set next_attempt_at=now() where object_id=$1',abandoned);
  const job=await lease(firstPath);
  await remove(folder+firstPath);
  assert.equal((await maintenance('finish',job)).status,'more');
  await assert.rejects(maintenance('finish',job),/INVALID_STORAGE_PATH/);
  assert.equal((await status(abandoned)).parts,1);
  assert.deepEqual((await maintenance('claim')).jobs,[]);
  const activeLease={id:job.id,lease:job.lease};
  assert.deepEqual(await maintenance('prepare',activeLease),{status:'ready',path:lastPath});
  await remove(lastPath);
  assert.equal((await maintenance('finish',{...activeLease,path:lastPath,outcome:'removed'})).status,'removed');
  assert.deepEqual(await status(abandoned),{state:'removed',cursor:2,parts:0});

  const classic={...file,purpose:'message',requestId:randomUUID(),bytes:2*chunk};
  await assert.rejects(owner.chat('reserve',{...classic,bytes:classic.bytes+1}),/chat_assets_bytes_check/);
  const old=await owner.chat('reserve',classic);
  const {asset}=await owner.chat('finish',{assetId:old.id,roomId});
  assert.equal(asset.multipart,undefined);
  assert.equal(asset.bytes,classic.bytes);
  // An override authorizes larger logical files, but the full bytes are
  // reserved once and the existing company storage trigger remains binding.
  const large={...file,requestId:randomUUID(),bytes:3*1024**3,priorDigest:null};
  await query('insert into wow_limits.company_storage(workspace_id,storage_bytes) values ($1,$2)',wid,large.bytes+classic.bytes);
  const big=await owner.parts('begin',large);
  assert.deepEqual(big,await owner.parts('begin',large));
  assert.equal((await one('select wow_limits.storage_used($1) as bytes',wid)).bytes,large.bytes+classic.bytes);
  await assert.rejects(owner.parts('begin',{...file,requestId:randomUUID()}),/STORAGE_LIMIT_REACHED/);

  // Exercise the real Edge protocol on a short final part straddling
  // the trailer. Only Storage itself is represented by fixture objects.
  await query('update wow_limits.company_storage set storage_bytes=storage_bytes+$2 where workspace_id=$1',wid,file.bytes);
  const bytes=[Buffer.alloc(chunk,11),Buffer.alloc(chunk,22),Buffer.alloc(19,33)];
  const digests=bytes.map(sha);
  const payload={roomId,requestId:randomUUID(),name:'drawing.bin',bytes:file.bytes,mime:'application/octet-stream',
    head:bytes[0].subarray(0,4096).toString('base64'),
    tail:Buffer.concat([bytes[1].subarray(-1005),bytes[2]]).toString('base64'),digest:manifest(digests)};
  let writes=0;
  const edge=chatParts({moduleRpc:rpc,storage:{
    async put(path,data,type){
      assert.equal(type,'application/octet-stream');
      assert.equal(sha(data),path.split('/').at(-1));
      await put(folder+path,data.length);
      writes++;
      if(writes===1)throw new Error('response lost after storage write');
    },
    async sign(path){return 'https://private.invalid/'+path;}
  }});
  await db.exec('set role service_role');
  const upload=await edge['parts.begin'](owner,payload);
  await db.exec('reset role');
  const uploadBlock=index=>edge['parts.put'](owner,{roomId,assetId:upload.id,index,data:bytes[index].toString('base64')});
  await assert.rejects(uploadBlock(0),/response lost/);
  for(let index=0;index<bytes.length;index++){
    assert.deepEqual(await uploadBlock(index),{id:upload.id,next:index+1,ready:index===2});
  }
  assert.equal(writes,3);
  const sent=await owner.parts('send',{roomId,requestId:payload.requestId,assetId:upload.id});
  assert.equal(sent.keepAssetId,upload.id);
  const download=await edge['parts.open'](owner,{roomId,messageId:sent.id,index:2});
  assert.equal(download.bytes,19);
  assert.equal(download.digest,digests[2]);
  assert.ok(download.url.endsWith('/'+upload.id+'/'+digests[2]));

  await db.exec('alter table storage.objects add column if not exists updated_at timestamptz default now()');
  const inspect=actor=>one("select public.wow_platform_inspect($1,$2,$3,'storage',0) as inventory",actor.userId,actor.sessionId,wid);
  await deny(inspect(owner));
  await query('insert into public.wow_platform_owners(user_id) values($1)',other.userId);
  const {inventory}=await inspect(other);
  assert.equal(inventory.totalBytes,payload.bytes);
  assert.equal(inventory.items.length,3);
  assert.ok(inventory.items.every(row=>row.source==='chat'&&row.name===payload.name));

  // Exercise the actual worker and SQL. A provider error after a successful
  // block preserves the remaining objects and the quota until a later pass.
  await owner.chat('delete',{roomId,messageId:sent.id});
  await age(upload.id);
  await query('update wow_ops.settings set storage_last_scan_at=null where workspace_id=$1',wid);
  const removals=[];
  const worker=createStorageMaintenance({maintenanceRpc:maintenance,storage:{
    async remove(path){
      removals.push(path.split('/').at(-1));
      if(removals.length===2)throw new Error('temporary storage failure');
      await remove(folder+path);
    }
  }});
  await assert.rejects(worker(),/STORAGE_MAINTENANCE_DEFERRED/);
  assert.deepEqual(removals,digests.slice(0,2));
  assert.deepEqual(await status(upload.id),{state:'trash',cursor:3,parts:2});
  assert.equal((await one('select last_error from wow_ops.storage_jobs where object_id=$1',upload.id)).last_error,'STORAGE_UNAVAILABLE');
  const used=async()=>(await one('select wow_limits.storage_used($1) as bytes',wid)).bytes;
  assert.equal(await used(),large.bytes+classic.bytes+file.bytes);
  await query('update wow_ops.storage_jobs set next_attempt_at=now() where object_id=$1',upload.id);
  await worker();
  assert.deepEqual(removals,[digests[0],digests[1],digests[1],digests[2]]);
  assert.deepEqual(await status(upload.id),{state:'removed',cursor:3,parts:0});
  assert.equal(await used(),large.bytes+classic.bytes);
});

test('766 | a multipart cleanup cannot consume an unbounded number of storage calls',async()=>{
  const job={id:randomUUID(),lease:randomUUID()},prefix=['chat',randomUUID(),randomUUID(),randomUUID()].join('/');
  let calls=0;
  const worker=createStorageMaintenance({
    async maintenanceRpc(action,data){
      if(action==='claim')return {jobs:[job]};
      if(action==='prepare'){
        assert.deepEqual(data,job);
        return {status:'ready',path:prefix+'/'+sha(String(calls))};
      }
      assert.equal(action,'finish');
      assert.equal(data.outcome,'removed');
      return {status:'more'};
    },
    storage:{async remove(){calls++;}}
  });
  await worker();
  assert.equal(calls,64);
});
