import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

test('work statuses use private storage, company grants and genuine open receipts',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
 for(const file of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(file));
 await db.exec(await read('modules/chat-status.sql')); // Migration replay
 const run=async(sql,...params)=>(await db.query(sql,params)).rows[0];
 const call=async(action,actor,data={})=>(await run('select public.wow_chat_status($1,$2::jsonb) result',
   action,JSON.stringify({...data,...actor}))).result;
 const cleanup=async(limit=50)=>(await run('select public.wow_chat_status_cleanup($1) result',limit)).result.paths;
 const wid=uuid(),other=uuid();
 for(const id of [wid,other])await run('insert into public.wow_workspaces(id,name) values($1,$2)',id,'Status '+id);
 const write=['chat.view','chat.edit'];
 async function account(name,role='custom',permissions=write,workspace=wid){
   const userId=uuid(),sessionId=uuid(),email=userId+'@fixture.invalid';
   await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
   await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
   await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$5,$6,$7)',
     userId,workspace,email,'test_'+userId.slice(0,8),name,role,permissions);
   await run('select public.wow_device_session($1,$2::jsonb) result','session.open',
     JSON.stringify({userId,sessionId,installationHash:'1'.repeat(64)}));
   return {userId,sessionId};
 }
 const owner=await account('Owner','owner',[]),foreign=await account('Other','owner',[],other);
 const author=await account('Author'),staff=await account('Staff'),reader=await account('Reader','custom',['chat.view']);
 const customer=await account('Client','customer'),platform=await account('Platform'),blocked=await account('Blocked');
 const noView=await account('Hidden','custom',[]);
 const defaults={hours:24,enabled:true,staffPost:true};
 await run('insert into public.wow_platform_owners(user_id) values($1)',platform.userId);
 await run("insert into wow_apps.member_limits(workspace_id,account_id,changed_by,owner_denied) values($1,$2,$3,'{chat}')",wid,blocked.userId,owner.userId);
 await t.test('guide edition follows the bound Chat member, manager, session and current rewards setting',async()=>{
   const guide=async actor=>(await run('select public.wow_rewards_guide($1,$2) result',actor.userId,actor.sessionId)).result;
   for(const role of ['anon','authenticated','service_role']){
     const row=await run(`select has_function_privilege($1,'public.wow_rewards_guide(uuid,uuid)','execute') rpc,
        has_table_privilege($1,'wow_rewards.guide_keys','select,insert,update,delete') raw`,role);
     assert.deepEqual(row,{rpc:role==='service_role',raw:false});
   }
   const first=await guide(owner);
   assert.equal(first.role,'owner');assert.equal(first.edition,'728');assert.equal(Buffer.from(first.key,'base64').length,32);
   await db.exec(await read('modules/rewards-guide.sql'));assert.deepEqual(await guide(owner),first);
   await assert.rejects(guide(staff),/ACCESS_DENIED/);
   const set=enabled=>run("select public.wow_worker_rewards('enable',$1::jsonb)",JSON.stringify({...owner,enabled,confirmed:true,requestId:uuid()}));
   await set(true);
   const employee=await guide(staff);
   assert.equal(employee.role,'employee');assert.notEqual(employee.key,first.key);
   for(const u of [noView,customer,platform,blocked])await assert.rejects(guide(u),/ACCESS_DENIED/);
   await assert.rejects(guide({...staff,sessionId:owner.sessionId}),/AUTH_REQUIRED/);
   await set(false);await assert.rejects(guide(staff),/ACCESS_DENIED/);
 });
 const upload=(data={})=>({requestId:uuid(),mime:'image/jpeg',size:72,category:'issue',caption:'عطل',sha256:'a'.repeat(64),...data});
 const store=async(path,data)=>run("insert into storage.objects(bucket_id,name,metadata) values('wow-chat-status',$1,$2)",
   path,JSON.stringify({size:data.size,mimetype:data.mime}));
 async function publish(actor,data=upload()){
   const saved=await call('prepare',actor,data);await store(saved.path,data);
   assert.deepEqual(await call('commit',actor,{id:saved.id}),{id:saved.id});
   return saved;
 }

 await t.test('service-only RPCs, RLS, private bucket and session guards',async()=>{
   for(const role of ['anon','authenticated','service_role']){
     const rights=await run(`select has_function_privilege($1,'public.wow_chat_status(text,jsonb)','execute') rpc,
       has_function_privilege($1,'public.wow_chat_status_cleanup(integer)','execute') gc,
       bool_and(relrowsecurity and not has_table_privilege($1,oid,'select,insert,update,delete')) private
       from pg_class where relnamespace='wow_status'::regnamespace and relkind='r'`,role);
     assert.deepEqual(rights,{rpc:role==='service_role',gc:role==='service_role',private:true});
   }
   await db.exec('set role service_role');
   try{assert.deepEqual(await call('list',reader),{items:[],...defaults,canView:true,canPost:false});}finally{await db.exec('reset role');}
   const bucket=await run("select * from storage.buckets where id='wow-chat-status'");
   assert.equal(bucket.public,false);assert.equal(Number(bucket.file_size_limit),20971520);
   assert.deepEqual(bucket.allowed_mime_types,['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
   for(const user of [blocked,platform,customer,noView])await assert.rejects(call('list',user),/ACCESS_DENIED/);
   await assert.rejects(call('prepare',reader,upload()),/ACCESS_DENIED/);
   await assert.rejects(call('list',{...author,sessionId:staff.sessionId}),/AUTH_REQUIRED/);
   await assert.rejects(call('list',staff,{workspaceId:other}),/INVALID_REQUEST/);
   for(const invalid of [{size:20971521},{size:0},{mime:'image/svg+xml'},{sha256:''},{category:'privileged'},{caption:'x'.repeat(501)},{path:'foreign'}])
     await assert.rejects(call('prepare',author,upload(invalid)),/INVALID_REQUEST/);
 });

 const data=upload(),{id,path}=await call('prepare',author,data),key={id};
 const feedback=(actor,fields={})=>call('feedback',actor,{id,reaction:'like',comment:'ممتاز',...fields});
 await t.test('upload scoped to author, immutable retries, server paths and exact file metadata',async()=>{
   assert.equal(path,'status/'+id+'.jpg');assert.notEqual(id,data.requestId);
   assert.deepEqual(await call('prepare',author,data),{id,path,committed:false});
   for(const change of [{category:'work'},{caption:'new'},{size:71},{mime:'image/png'},{sha256:'b'.repeat(64)}])
     await assert.rejects(call('prepare',author,{...data,...change}),/CONFLICT/);
   assert.deepEqual((await call('list',staff)).items,[]);
   await assert.rejects(call('media',staff,key),/NOT_FOUND/);
   await assert.rejects(feedback(staff),/NOT_FOUND/);
   await assert.rejects(call('commit',staff,key),/ACCESS_DENIED/);
   await assert.rejects(call('commit',author,key),/UPLOAD_REQUIRED/);
   await store(path,{...data,size:data.size+1});
   await assert.rejects(call('commit',author,key),/UPLOAD_REQUIRED/);
   await run('delete from storage.objects where name=$1',path);
   await store(path,data);assert.deepEqual(await call('commit',author,key),key);
   assert.deepEqual(await call('prepare',author,data),{id,path,committed:true});
   assert.equal(Number((await run('select wow_limits.storage_used($1) total',wid)).total),data.size);
 });
 const first=(await call('list',reader)).items[0];
 await t.test('only eligible colleagues see and record views on open, not listing or media requests',async()=>{
   assert.equal(Date.parse(first.expiresAt)-Date.parse(first.createdAt),86400000);
   assert.equal(first.name,'Author');assert.equal(first.seen,false);assert.equal(first.kind,'image');
   assert.equal(first.mine,false);assert.equal(first.canManage,false);assert.equal(first.path,undefined);
   assert.equal((await call('list',author)).items[0].mine,true);assert.equal((await call('list',owner)).items[0].canManage,true);
   assert.deepEqual((await call('list',foreign)).items,[]);
   for(const action of ['media','view','viewers','delete','commit'])await assert.rejects(call(action,foreign,key),/NOT_FOUND/);
   for(const action of ['delete','viewers'])await assert.rejects(call(action,staff,key),/ACCESS_DENIED/);
   await assert.rejects(call('view',reader,key),/MEDIA_REQUIRED/);
   assert.deepEqual(await call('media',reader,key),{path,mime:data.mime,expiresAt:first.expiresAt});
   assert.deepEqual(await call('viewers',owner,key),{seen:[],unseen:[{name:'Owner'},{name:'Reader'},{name:'Staff'}]});
   assert.deepEqual(await call('view',reader,key),{ok:true});
   await assert.rejects(feedback(reader),/ACCESS_DENIED/);
   const roster=await call('viewers',author,key);
   assert.equal(roster.seen[0].name,'Reader');assert.ok(Date.parse(roster.seen[0].viewedAt));
   assert.equal((await call('list',reader)).items[0].seen,true);
   await call('view',reader,key);await call('view',author,key);
   assert.deepEqual(await call('viewers',owner,key),roster);
   await run('update wow_sessions set closed_at=now() where session_id=$1',reader.sessionId);
   await assert.rejects(call('media',reader,key),/SESSION_REVOKED/);
 });
 await t.test('feedback is private to a genuine viewer and the authorized viewer roster',async()=>{
   await assert.rejects(feedback(reader),/SESSION_REVOKED/);
   await assert.rejects(feedback(foreign),/NOT_FOUND/);
   for(const actor of [author,customer,platform,noView,blocked])await assert.rejects(feedback(actor),/ACCESS_DENIED/);
   await assert.rejects(feedback(staff),/MEDIA_REQUIRED/);
   await call('media',staff,key);
   await assert.rejects(feedback(staff),/MEDIA_REQUIRED/);
   await assert.rejects(run("update wow_status.receipts set reaction='like' where item_id=$1 and account_id=$2",id,staff.userId),/status_reaction/);
   await call('view',staff,key);
   for(const change of [{reaction:'heart'},{reaction:false},{reaction:undefined},{comment:undefined},{comment:null},
     {comment:{}},{comment:'👍'.repeat(501)},{accountId:owner.userId},{workspaceId:other}])
     await assert.rejects(feedback(staff,change),/INVALID_REQUEST/);
   const visible=async actor=>(await call('list',actor)).items.find(row=>row.id===id);
   const seenBy=async actor=>(await call('viewers',actor,key)).seen.find(row=>row.name==='Staff');
   const original=await seenBy(author);
   assert.equal(original.reaction,null);assert.equal(original.comment,'');
   const state={reaction:'like',comment:'👍'.repeat(500)};
   await db.exec('set role service_role');
   try{assert.deepEqual(await feedback(staff,state),{ok:true,...state});}finally{await db.exec('reset role');}
   await db.exec(await read('modules/chat-status.sql')); // replay over populated receipts
   const receipt=()=>run('select xmin::text as version,viewed_at from wow_status.receipts where item_id=$1 and account_id=$2',id,staff.userId);
   const saved=await receipt();
   assert.deepEqual(await feedback(staff,state),{ok:true,...state});
   assert.deepEqual(await receipt(),saved);
   assert.equal((await visible(staff)).comment,state.comment);
   assert.equal((await visible(staff)).reaction,state.reaction);
   for(const actor of [owner,author]){
     const own=await visible(actor);
     assert.equal(own.reaction,null);assert.equal(own.comment,'');
     assert.deepEqual(await seenBy(actor),{...original,...state});
   }
   await assert.rejects(call('viewers',staff,key),/ACCESS_DENIED/);
   for(const change of [{reaction:'dislike',comment:'إعادة الفحص'},{reaction:null,comment:'تعليق فقط'},
     {reaction:'like',comment:''},{reaction:null,comment:''}]){
     assert.deepEqual(await feedback(staff,change),{ok:true,...change});
     assert.deepEqual(await seenBy(author),{...original,...change});
   }
   await feedback(staff);
 });
 await t.test('management entitlement, owner settings, isolated workspaces and prospective lifetimes',async()=>{
   await assert.rejects(call('settings',owner),/APP_ACCESS_DENIED/);
   for(const company of [wid,other])await run(`insert into wow_apps.access
     (workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())`,company);
   assert.deepEqual(await call('settings',owner),{...defaults,members:[
     {id:author.userId,name:'Author',canView:true,canPost:true,canEdit:true},
     {id:reader.userId,name:'Reader',canView:true,canPost:false,canEdit:false},
     {id:staff.userId,name:'Staff',canView:true,canPost:true,canEdit:true}
   ]});
   for(const actor of [staff,customer,platform])await assert.rejects(call('configure',actor,defaults),/ACCESS_DENIED/);
   for(const change of [{hours:0},{hours:169},{hours:1.5},{hours:'24'},{enabled:null},{staffPost:1},{workspaceId:other}])
     await assert.rejects(call('configure',owner,{...defaults,...change}),/INVALID_REQUEST/);
   const pending=await call('prepare',author,upload());
   const limited={hours:168,enabled:true,staffPost:false};
   assert.deepEqual(await call('configure',owner,limited),limited);
   await assert.rejects(feedback(staff),/ACCESS_DENIED/);
   assert.deepEqual(await call('settings',foreign),{...defaults,members:[]});
   await assert.rejects(call('prepare',author,upload()),/ACCESS_DENIED/);
   await assert.rejects(call('commit',author,{id:pending.id}),/ACCESS_DENIED/);
   assert.equal((await call('media',staff,key)).expiresAt,first.expiresAt);
   const video=await publish(owner,upload({mime:'video/mp4',size:20971520,category:'notice'}));
   const published=(await call('list',staff)).items.find(i=>i.id===video.id);
   assert.equal(published.kind,'video');assert.equal(Date.parse(published.expiresAt)-Date.parse(published.createdAt),168*3600000);
   const off={hours:1,enabled:false,staffPost:true};
   assert.deepEqual(await call('configure',owner,off),off);
   await assert.rejects(feedback(staff),/ACCESS_DENIED/);
   assert.deepEqual(await call('list',author),{...off,items:[],canView:false,canPost:false});
   for(const action of ['media','view','viewers','commit'])await assert.rejects(call(action,owner,key),/ACCESS_DENIED/);
   await assert.rejects(call('prepare',owner,upload()),/ACCESS_DENIED/);
   await run("insert into wow_apps.member_limits(workspace_id,account_id,changed_by,founder_denied) values($1,$2,$2,'{chat}')",wid,owner.userId);
   await assert.rejects(call('list',owner),/APP_ACCESS_DENIED/);
   assert.deepEqual(await call('configure',owner,defaults),defaults);
   await run('delete from wow_apps.member_limits where account_id=$1',owner.userId);
   await call('commit',owner,{id:video.id});
   assert.equal((await call('media',staff,{id:video.id})).expiresAt,published.expiresAt);
   await run("update wow_status.items set reserved_at=now()-interval '25 hours' where id=$1",video.id);
   assert.deepEqual(await cleanup(),[]); // longer configured lifetime still holds
 });

 await t.test('per-person blocks take effect immediately and never grant missing underlying privileges',async()=>{
   const restrict=(actor,user,canView,canPost)=>call('restrict',actor,{id:user.userId,canView,canPost});
   const pending=await call('prepare',staff,upload());
   for(const invalid of [foreign,owner,platform,blocked,customer,noView])await assert.rejects(restrict(owner,invalid,false,false),/NOT_FOUND/);
   await assert.rejects(restrict(staff,author,false,false),/ACCESS_DENIED/);
   await assert.rejects(restrict(owner,staff,'true',true),/INVALID_REQUEST/);
   assert.deepEqual(await restrict(owner,reader,true,true),{id:reader.userId,canView:true,canPost:false});
   assert.deepEqual(await restrict(owner,staff,false,true),{id:staff.userId,canView:false,canPost:false});
   await assert.rejects(feedback(staff),/ACCESS_DENIED/);
   assert.equal((await call('viewers',owner,key)).seen.some(row=>row.name==='Staff'),false);
   assert.deepEqual(await call('list',staff),{...defaults,items:[],canView:false,canPost:false});
   for(const action of ['media','view','viewers'])await assert.rejects(call(action,staff,key),/ACCESS_DENIED/);
   assert.deepEqual((await call('viewers',author,key)).unseen,[{name:'Owner'}]);
   await assert.rejects(call('commit',staff,{id:pending.id}),/ACCESS_DENIED/);
   await restrict(owner,staff,true,false);
   await assert.rejects(feedback(staff,{reaction:null,comment:''}),/ACCESS_DENIED/);
   assert.equal((await call('list',staff)).canPost,false);
   assert.equal((await call('media',staff,key)).path,path);
   await assert.rejects(call('prepare',staff,upload()),/ACCESS_DENIED/);
   await assert.rejects(call('commit',staff,{id:pending.id}),/ACCESS_DENIED/);
   assert.equal((await call('list',author)).canPost,true);
   await restrict(owner,author,false,false);
   await assert.rejects(feedback(staff),/ACCESS_DENIED/);
   await assert.rejects(call('media',staff,key),/NOT_FOUND/);
   assert.equal((await call('settings',owner)).members.find(m=>m.id===staff.userId).canPost,false);
   await restrict(owner,author,true,true);await restrict(owner,staff,true,true);
   assert.equal((await call('list',staff)).canPost,true);
 });

 await t.test('deletion, expiry, cascade and retries only schedule the corresponding Storage files',async()=>{
   const keep=await publish(foreign);
   const removed=await publish(staff);
   assert.deepEqual(await call('delete',staff,{id:removed.id}),{path:removed.path});
   assert.deepEqual(await call('delete',owner,key),{path});
   assert.deepEqual(await call('delete',owner,key),{path});
   for(const action of ['media','view','viewers','commit'])await assert.rejects(call(action,author,key),/NOT_FOUND/);
   await assert.rejects(call('prepare',author,data),/NOT_FOUND/);
   await assert.rejects(feedback(staff),/NOT_FOUND/);
   const expired=await publish(staff),abandoned=await call('prepare',staff,upload());
   await store(abandoned.path,upload());
   await run("update wow_status.items set expires_at=now()-interval '1 second' where id in ($1,$2)",expired.id,abandoned.id);
   await assert.rejects(call('media',staff,{id:expired.id}),/NOT_FOUND/);
   await assert.rejects(feedback(author,{id:expired.id}),/NOT_FOUND/);
   await assert.rejects(call('commit',staff,{id:abandoned.id}),/NOT_FOUND/);
   const cascade=await publish(author);
   await run('delete from wow_status.items where id=$1',cascade.id); // same trigger as account/workspace cascade
   assert.equal((await cleanup(1)).length,1);
   const paths=[removed.path,path,expired.path,abandoned.path,cascade.path].sort();
   assert.deepEqual((await cleanup()).sort(),paths);
   await run("delete from storage.objects where bucket_id='wow-chat-status' and name=any($1::text[])",paths);
   assert.deepEqual(await cleanup(),[]);
   assert.equal((await call('media',foreign,{id:keep.id})).path,keep.path);
   assert.equal((await call('list',staff)).items.length,1);
 });

 await t.test('twenty reservations per account per rolling day including attempts subsequently deleted',async()=>{
   const user=await account('Uploader');
   const request=upload(),reservation=await call('prepare',user,request);
   for(let i=1;i<20;i++)await call('prepare',user,upload());
   assert.equal((await call('prepare',user,request)).id,reservation.id);
   await call('delete',user,{id:reservation.id});
   await assert.rejects(call('prepare',user,upload()),/QUOTA_EXCEEDED/);
   await run("update wow_status.items set reserved_at=now()-interval '25 hours' where id=$1",reservation.id);
   assert.ok((await call('prepare',user,upload())).id);
 });

 await t.test('confirmed tenant purge revokes status, leaves only its opaque cleanup key and protects other tenants',async()=>{
   const invoke=async(action,data)=>(await run('select public.wow_platform_service($1,$2,$3,$4::jsonb) result',
     platform.userId,platform.sessionId,action,JSON.stringify({workspaceId:other,...data}))).result;
   const preview=await invoke('company.deletePreview');
   assert.equal(preview.allowed,true);assert.equal(preview.hasLinkedData,true);
   const paths=(await call('list',foreign)).items.map(item=>'status/'+item.id+'.jpg');
   assert.equal(paths.length,1);
   assert.deepEqual(await invoke('company.deleteEmpty',{confirmName:preview.name,expectedRevision:preview.revision,
     confirmed:true,acceptsLinkedData:true,confirmWord1:'حذف',confirmWord2:'حذف'}),{workspaceId:other,deleted:true});
   assert.deepEqual(await cleanup(),paths);
   assert.equal((await call('list',owner)).items.length,1);
   await assert.rejects(call('list',foreign),/ACCESS_DENIED|ACCOUNT_UNAVAILABLE|AUTH_REQUIRED/);
 });

 await t.test('company plan admission includes active statuses before upload',async()=>{
   const plan=uuid();
   await run("insert into wow_limits.plans(id,name,storage_bytes,updated_by) values($1,'Fixture limit',1,$2)",plan,platform.userId);
   await run('insert into wow_limits.subscriptions(workspace_id,plan_id) values($1,$2)',wid,plan);
   const data=upload();
   await assert.rejects(call('prepare',owner,data),/STORAGE_LIMIT_REACHED/);
   assert.equal(await run('select id from wow_status.items where request_id=$1',data.requestId),undefined);
 });
});
