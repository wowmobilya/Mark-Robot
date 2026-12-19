import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

test('founder storage controls isolate reservations, preserve billing, and inherit changed plans only on reset',async t=>{
 const db=await createProviderTestDatabase();
 t.after(()=>db.close());
 const read=f=>readFile(new URL('../supabase/'+f,import.meta.url),'utf8');
 const manifest=JSON.parse(await read('release.json'));
 // Exercise the historical installer on its supported schema. Release 767
 // retires the chat quota fragment this installer intentionally checks.
 const chatCapacity='modules/chat-capacity-767.sql';
 for(const file of manifest.migrations.slice(1)){
   if(file===chatCapacity)break;
   await db.exec(await read(file));
 }
 const migration=await read('modules/company-storage-controls.sql');
 await db.exec(migration);
 const run=async(sql,...args)=>(await db.query(sql,args)).rows[0];
 async function owner(){
   const wid=uuid(),userId=uuid(),sessionId=uuid(),email=userId+'@fixture.invalid';
   await run('insert into public.wow_workspaces(id,name) values($1,$2)',wid,'Storage '+wid);
   await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
   await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
   await run("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,'owner')",
     userId,wid,email,'test_'+userId.slice(0,8));
   await run("select public.wow_device_session('session.open',$1)",JSON.stringify({userId,sessionId,installationHash:'1'.repeat(64)}));
   return {wid,userId,sessionId};
 }
 const founder=await owner(),other=await owner(),workspaceId=other.wid,planId=uuid();
 await run('insert into public.wow_platform_owners(user_id) values($1)',founder.userId);
 const rpc=async(action,data,actor=founder)=>(await run('select public.wow_platform_limits($1,$2,$3,$4::jsonb) r',
   actor.userId,actor.sessionId,'platform.'+action,JSON.stringify(data))).r;
 const get=(wid=workspaceId)=>rpc('limits.get',{workspaceId:wid});
 const set=(version,storageBytes,planStorageBytes=null,extra={},actor=founder)=>rpc('limits.set',
   {workspaceId,storageControls:{version,storageBytes,planStorageBytes},...extra},actor);
 const media=(who,n,path=uuid())=>run("insert into public.wow_media_uploads(workspace_id,account_id,record_id,storage_path,content_type,size) values($1,$2,'1',$3,'image/png',$4) on conflict do nothing",who.wid,who.userId,path,n);
 for(const role of ['anon','authenticated','service_role']){
   const rights=await run(`select has_function_privilege($1,'public.wow_platform_limits(uuid,uuid,text,jsonb)','EXECUTE') as rpc,
     has_function_privilege($1,'wow_limits.set_company_storage(uuid,uuid,jsonb)','EXECUTE') as setter,
     has_table_privilege($1,'wow_limits.company_storage','SELECT,INSERT,UPDATE,DELETE') as store,
     (select relrowsecurity from pg_class where oid='wow_limits.company_storage'::regclass) as rls`,role);
   assert.deepEqual(rights,{rpc:role==='service_role',setter:false,store:false,rls:true});
 }
 assert.deepEqual((await get()).storageControls,{storageBytes:null,planStorageBytes:null,version:0});
 await assert.rejects(set(0,1,null,{},other),/ACCESS_DENIED/);
 await assert.rejects(set(0,1,null,{},{...founder,sessionId:other.sessionId}),/ACCESS_DENIED/);
 await assert.rejects(set(0,1,null,{workspaceId:uuid()}),/COMPANY_NOT_FOUND/);
 for(const invalid of [-1,1.5,'5',Number.MAX_SAFE_INTEGER+1,true,{}])await assert.rejects(set(0,invalid),/INVALID_LIMITS/);
 for(const invalid of [{version:1},{planId},{callControls:{}},{founderGuide:{}},{storageControls:{version:0,storageBytes:null}},
   {storageControls:{version:0,planStorageBytes:null,storageBytes:8,enabled:true}}]){
   await assert.rejects(set(0,1,null,invalid),/INVALID_LIMITS/);
 }
 await assert.rejects(rpc('limits.get',{workspaceId,storageControls:{}}),/INVALID_LIMITS/);
 assert.equal((await set(0,0)).effectiveStorageBytes,0);
 await assert.rejects(media(other,1),/STORAGE_LIMIT_REACHED/);
 await media(founder,55);
 assert.equal((await get(founder.wid)).usedBytes,55);
 assert.equal((await get(founder.wid)).effectiveStorageBytes,null);
 assert.equal((await set(0,0)).storageControls.version,1);
 await assert.rejects(set(0,30),/CONFLICT/);
 assert.equal((await set(1,100)).storageControls.version,2);
 const path=uuid();
 await media(other,28,path);
 const request={userId:other.userId,sessionId:other.sessionId,requestId:uuid(),mime:'image/jpeg',size:72,category:'issue',caption:'',sha256:'b'.repeat(64)};
 await run("select public.wow_chat_status('prepare',$1)",JSON.stringify(request));
 assert.equal((await get()).usedBytes,100);
 await assert.rejects(media(other,1),/STORAGE_LIMIT_REACHED/);
 assert.equal((await set(2,30)).usedBytes,100);
 await media(other,28,path);
 await run('update public.wow_media_uploads set ready=true where storage_path=$1',path);
 await assert.rejects(media(other,1),/STORAGE_LIMIT_REACHED/);
 const plan=await rpc('plans.save',{id:planId,name:'Storage',deviceLimit:3,storageBytes:120,version:0});
 assert.equal(plan.plan.storageBytes,120);
 const assigned=await rpc('limits.set',{workspaceId,planId,expiresAt:null,version:0,doubleBundle:true,extraDevices:2});
 assert.equal(assigned.effectiveStorageBytes,30);
 assert.equal(assigned.storageControls.planStorageBytes,240);
 await assert.rejects(set(3,null),/CONFLICT/);
 const reset=await set(3,null,240);
 assert.equal(reset.effectiveStorageBytes,240);
 assert.equal(reset.version,assigned.version);
 assert.equal(reset.addOnMonthlyUSD,assigned.addOnMonthlyUSD);
 assert.equal(reset.effectiveDeviceLimit,5);
 await media(other,140);
 await assert.rejects(media(other,1),/STORAGE_LIMIT_REACHED/);
 const high=await set(4,Number.MAX_SAFE_INTEGER,240);
 assert.equal(high.effectiveStorageBytes,Number.MAX_SAFE_INTEGER);
 assert.equal(high.storageControls.version,5);
 assert.equal(high.plan.storageBytes,120);
 assert.equal((await get()).usedBytes,240);
 await db.exec(migration);
 await db.exec(await read(chatCapacity));
 assert.deepEqual((await get()).storageControls,high.storageControls);
 const calls=await rpc('limits.set',{workspaceId,callControls:{enabled:false,version:0,voiceMinutes:null,videoMinutes:0}});
 assert.deepEqual(calls.storageControls,high.storageControls);
 assert.equal(calls.callControls.enabled,false);
 assert.equal((await run("select count(*)::int n from public.wow_platform_company_audit where action='storage_limits_updated' and workspace_id=$1",workspaceId)).n,5);

 // Allocate metadata only. Exercise each real service above its former fixed personal byte ceiling.
 const MiB=1024*1024;
 const asset=(service,action,details)=>run('select public.wow_'+service+'_service($1,$2) r',action,
   JSON.stringify({userId:other.userId,sessionId:other.sessionId,...details}));
 const file=(bytes=8*MiB)=>({mime:'image/png',kind:'image',digest:'e'.repeat(64),requestId:uuid(),name:'asset.png',bytes,originalBytes:bytes});
 const reserveFile=()=>asset('files','reserve',file());
 const reserveChat=()=>asset('chat','reserve',{...file(),purpose:'profile'});
 const reserveGallery=()=>asset('gallery','gallery.image.prepare',{commandId:uuid(),digest:'d'.repeat(64),purpose:'presentation',type:'png',size:4*MiB});
 for(let i=0;i<33;i++){await reserveFile();await reserveChat();if(i<17)await reserveGallery();}
 const bytes=240+(33*16+17*4)*MiB;
 assert.equal((await get()).usedBytes,bytes);
 assert.equal((await asset('files','list',{})).r.quota,Number.MAX_SAFE_INTEGER);
 await set(5,bytes,240);
 for(const reserve of [reserveFile,reserveChat,reserveGallery])await assert.rejects(reserve(),/STORAGE_LIMIT_REACHED/);
 assert.equal((await get()).usedBytes,bytes);
 await set(6,null,240);
 for(const reserve of [reserveFile,reserveGallery])await assert.rejects(reserve(),/INVALID_STORAGE_QUOTA/);
 await assert.rejects(reserveChat(),{message:'STORAGE_LIMIT_REACHED'});
 assert.equal((await get()).usedBytes,bytes);
 await run('delete from auth.sessions where id=$1',founder.sessionId);
 await assert.rejects(set(7,300,240),/ACCESS_DENIED/);
});
