import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,generateKeyPairSync,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {formatDelivery} from '../supabase/functions/wow-cloud/founder-contact-push.mjs';
import {createAndroidFcm} from '../supabase/functions/wow-cloud/android-fcm.mjs';
import {sendEncryptedPush} from '../supabase/functions/wow-cloud/push-worker.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const auth=Buffer.alloc(16,7).toString('base64url');
const fcm='https://fcm.googleapis.com/mark-robot/native/';
const web='https://fcm.googleapis.com/fcm/send/';
const until=()=>new Date(Date.now()+40000).toISOString();

test('founder contact queues only the correct enrolled recipient, validates pairing and cancels revoked jobs',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const module=name=>read('supabase/modules/'+name+'.sql');
 for(const m of JSON.parse(await read('supabase/release.json')).migrations.slice(1)){
   if(m==='modules/founder-contact.sql')break;
   await db.exec(await read('supabase/'+m));
 }
 await db.exec(await module('founder-contact'));
 const migration=await module('founder-contact-push');
 await db.exec(migration);await db.exec(migration);
 const run=(sql,...args)=>db.query(sql,args);
 const value=async(sql,...args)=>(await run('select '+sql+' as result',...args)).rows[0].result;
 async function account(){
   const user=uuid(),session=uuid(),wid=uuid(),mail=user+'@fixture.invalid';
   await run("insert into public.wow_workspaces(id,name) values($1,$2)",wid,'Sensitive company '+wid);
   await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',user,mail);
   await run('insert into auth.sessions(id,user_id) values($1,$2)',session,user);
   await run("insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,'Private name','owner')",user,wid,mail,'t'+user.slice(0,10));
   await run('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',session,user);
   await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",wid);
   return {user,session,wid};
 }
 const admin=await account(),owner=await account(),other=await account();
 await run('insert into wow_platform_owners(user_id) values($1)',admin.user);
 await run('update wow_push_control set enabled=true');
 const bind=async(a,channel,key=auth)=>{
   const device=(channel==='admin'?'admin-approval-':'')+uuid(),endpoint=(channel==='admin'||channel==='site'?web:fcm+channel)+uuid();
   return (await run(`insert into wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key)
      values($1,$2,$3,1,$4,$5,encode(sha256(convert_to($5,'UTF8')),'hex'),$6,$7) returning binding_id as id`,
      a.wid,a.user,a.session,device,endpoint,endpoint.startsWith(web)?'A'.repeat(87):null,key)).rows[0].id;
 };
 const management=await bind(owner,'wowmanagement:'),platform=await bind(admin,'admin');
 for(const [actor,channel] of [[owner,'wowchat:'],[owner,''],[owner,'admin'],[owner,'site'],[other,'wowmanagement:'],[admin,'wowmanagement:'],[admin,'site']])await bind(actor,channel);
 await bind(owner,'wowmanagement:',null);
 const rpc=(actor,action,data)=>value('public.wow_founder_contact($1,$2,$3,$4)',actor.user,actor.session,
   (actor===admin?'platform.':'')+'founder.'+action,JSON.stringify(data));
 const worker=(name,data)=>value('public.wow_push_worker($1,$2)',name,JSON.stringify(data||{}));
 const claim=async(kind,expected,contactId)=>{
   const {jobs}=await worker('claim');assert.equal(jobs.length,1,kind);
   const [job]=jobs,{event,recipient}=await worker('prepare',job);
   assert.equal(event.kind,kind);assert.equal(event.details.contactId,contactId);
   assert.equal(recipient.bindingId,expected);
   assert.equal((await worker('recheck',job)).allowed,true);
   const payload=formatDelivery(event,recipient);
   assert.equal(payload.params.contactId,contactId);
   assert.equal(payload.params.workspaceId,expected===platform?owner.wid:undefined);
   assert.doesNotMatch(JSON.stringify([payload,event]),/Sensitive company|Private name|private text|candidate:|offer|answer|sessionVersion/);
   return job;
 };
 const post={requestId:uuid(),text:'private text'};
 const adminMessage=await rpc(owner,'message.send',post);
 await rpc(owner,'message.send',post);
 const adminJob=await claim('founder.message',platform,adminMessage.message.id);
 await run("update wow_platform_owners set active=false");
 assert.equal((await worker('recheck',adminJob)).allowed,false);
 await run("update wow_platform_owners set active=true");
 const receipt=await rpc(admin,'message.send',{...post,workspaceId:owner.wid});
 const ownerJob=await claim('founder.message',management,receipt.message.id);
 const time=Math.floor(Date.now()/1000);
 const proof=createHmac('sha256',createHash('sha256').update('mark.robot.native.catchup.v1\n'+auth).digest())
   .update(management+'\n0\n'+time).digest('hex');
 const recovery=()=>value('public.wow_management_catchup($1,0,$2,$3)',management,time,proof);
 const offer='v=0\nm=audio 9 UDP/TLS/RTP/SAVPF 111\nm=video 9 UDP/TLS/RTP/SAVPF 96\na=candidate:private';
 for(const [actor,recipient,device] of [[admin,owner,management],[owner,admin,platform]]){
   const args={requestId:uuid(),offer,kind:'video',...(actor===admin?{workspaceId:owner.wid}:{})};
   const {call}=await rpc(actor,'call.start',args);
   const job=await claim('founder.call',device,call.id);
   assert.deepEqual((await recovery()).items.map(x=>x.event.kind),['founder.message']);
   await rpc(recipient,'call.reject',{callId:call.id});
   assert.equal((await worker('recheck',job)).allowed,false);
   await claim('founder.cancel',device,call.id);
 }
 assert.deepEqual((await recovery()).items.map(x=>x.event.kind),['founder.message']);
 await run("update wow_apps.access set enabled=false where app_id='management' and workspace_id=$1",owner.wid);
 assert.equal((await worker('recheck',ownerJob)).allowed,false);
 assert.equal(await recovery(),null);
 await run("update wow_apps.access set enabled=true where app_id='management' and workspace_id=$1",owner.wid);
 const more=await rpc(admin,'message.send',{...post,requestId:uuid(),workspaceId:owner.wid});
 const pending=await claim('founder.message',management,more.message.id);
 await run("update wow_sessions set closed_at=now() where session_id=$1",owner.session);
 assert.equal((await worker('recheck',pending)).allowed,false);
 assert.equal(await recovery(),null);
 assert.equal(await value("exists(select from wow_push_events where record_store='founder-contact' and details<>'{}'::jsonb)"),false);
 for(const role of ['anon','authenticated','service_role'])for(const name of [
   'push_channel(text,text,text,text)','push_payload(text,text,uuid,uuid)','enqueue_push()'])
   assert.equal(await value("has_function_privilege($1,$2,'EXECUTE')",role,'wow_founder_contact.'+name),false);
});

function delivery(kind,destination,contactId=uuid(),workspaceId=uuid()){
 const details={destination,workspaceId,contactId,mediaKind:'video',expiresAt:until(),
  text:'sensitive message',offer:'sensitive offer',previewSender:'sensitive name'};
 const recipient={language:'en',validUntil:until(),bindingId:uuid(),workspaceId,
   deviceId:'admin-approval-'+uuid(),companyName:'sensitive company'};
 return formatDelivery({id:uuid(),kind,details},recipient);
}

test('only signed Management notices include a private contact target, sealed and bound without content',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const account={project_id:'mark-robot-39899',client_email:'push@mark-robot-39899.iam.gserviceaccount.com',
   private_key:privateKey.export({type:'pkcs8',format:'pem'})};
 const requests=[];
 const sender=createAndroidFcm({serviceAccount:JSON.stringify(account),fetch:async(url,request)=>{
   if(url.includes('oauth2'))return Response.json({access_token:'fixture',token_type:'Bearer',expires_in:3600});
   requests.push(JSON.parse(request.body).message);
   return Response.json({name:'projects/mark-robot-39899/messages/fixture'});
 }});
 const token='wowmanagement:'+uuid();
 const send=(payload,overrides={})=>sender.send({token,payload,previewKey:auth,beforeSend:async()=>true,...overrides});
 const payload=delivery('founder.message','management');
 for(const options of [{token:uuid()},{token:'wowchat:'+uuid()},{previewKey:null},{beforeSend:async()=>false}])
   assert.equal((await send(payload,options)).status,'cancelled');
 assert.equal((await send(delivery('founder.call','platform'))).status,'cancelled');
 assert.equal(requests.length,0);
 const contactId=uuid();
 for(const kind of ['founder.message','founder.call','founder.cancel']){
   assert.equal((await send(delivery(kind,'management',contactId))).status,'sent');
   const sent=requests.at(-1),data=sent.data;
   assert.equal(sent.android.restricted_package_name,'tr.com.wowfurniture.wowmanagement');
   assert.equal(data.kind,'notice');assert.equal(data.activity,kind);assert.equal(data.contactId,contactId);
   assert.equal(data.mediaKind,kind==='founder.message'?undefined:'video');
   const key=await crypto.subtle.importKey('raw',Buffer.from(auth,'base64url'),'AES-GCM',false,['decrypt']);
   const [iv,sealed]=data.preview.split('.').map(x=>Buffer.from(x,'base64url'));
   const decode=binding=>crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:Buffer.from(binding+'\n'+data.eventId)},key,sealed);
   const plain=JSON.parse(new TextDecoder().decode(await decode(data.bindingId)));
   assert.deepEqual(plain[2],{activity:kind,contactId,...(data.mediaKind?{mediaKind:'video'}:{}),expiresAtMs:data.expiresAtMs});
   assert.doesNotMatch(JSON.stringify([sent,plain]),/sensitive|workspaceId|sessionVersion|deviceId|roomId|callerName/);
   await assert.rejects(decode(uuid()));
 }
});

test('Admin Web Push uses the scoped URL and foreground message, ignores malformed notices and retires a cancelled call',async()=>{
 const handlers={},shown=[],opened=[],posted=[],clients=[];
 const self={location:{href:'https://app.invalid/platform/sw.js'},addEventListener:(type,fn)=>{handlers[type]=fn;},
   registration:{
     async showNotification(title,n){shown.push({...n,title,close(){this.closed=true;}});},
     async getNotifications({tag}){return shown.filter(n=>n.tag===tag&&!n.closed);}
   },
   clients:{async matchAll(){return clients;},async openWindow(url){opened.push(url);}}
 };
 vm.runInNewContext(await read('platform/sw.js'),{self,URL});
 async function fire(type,data){
   const tasks=[];
   handlers[type]({...data,waitUntil:p=>tasks.push(p)});
   await Promise.all(tasks);
 }
 const push=data=>fire('push',{data:{json:()=>data}});
 const contactId=uuid(),wid=uuid(),payload=delivery('founder.call','platform',contactId,wid);
 const topics=[],sent=[];
 const transport=(payload,allowed=true)=>sendEncryptedPush({payload,subscription:{endpoint:web+uuid()},
   beforeSend:async()=>allowed,generateRequestDetails:(sub,body,options)=>{
     topics.push(options.topic);sent.push(JSON.parse(body));return {method:'POST',endpoint:sub.endpoint,headers:{},body:new Uint8Array(8)};
   },fetch:async()=>new Response(null,{status:201})});
 assert.equal((await transport(delivery('founder.message','management'))).status,'cancelled');
 assert.equal((await transport(payload,false)).status,'cancelled');
 assert.equal((await transport(payload)).status,'sent');
 assert.doesNotMatch(JSON.stringify(sent),/sensitive|bindingId|deviceId|sessionVersion|userId/);
 for(const bad of [{route:'chat'},{language:'other'},{params:{...payload.params,workspaceId:'../'}},
   {params:{...payload.params,contactId:'x'}},{kind:'chat'},{validUntil:new Date(0).toISOString()}])
   await push({...payload,...bad});
 assert.equal(shown.length,0);
 await push({...payload,title:'sensitive company',body:'sensitive message'});
 assert.equal(shown.length,1);
 assert.equal(shown[0].body,'Private video call');
 const cancel=delivery('founder.cancel','platform',contactId,wid);
 assert.equal((await transport(cancel)).status,'sent');
 assert.equal(topics.at(-2),topics.at(-1));
 await push(cancel);
 assert.equal(shown[0].closed,true);
 assert.equal(shown.length,1);
 const message=delivery('founder.message','platform',uuid(),wid);
 await push(message);
 clients.push({url:'https://app.invalid/chat/',postMessage(){assert.fail('wrong app');}});
 await fire('notificationclick',{notification:shown[1]});
 assert.deepEqual(opened,['https://app.invalid/platform/#founder-contact/'+wid+'/'+message.params.contactId+'/founder.message']);
 clients.push({url:'https://app.invalid/platform/?adminLang=ar',postMessage:data=>posted.push(data),async focus(){}});
 const incoming=delivery('founder.call','platform',uuid(),wid);
 await push(incoming);
 await fire('notificationclick',{notification:shown[2]});
 assert.deepEqual(JSON.parse(JSON.stringify(posted)),[{type:'wow-founder-open',workspaceId:wid,contactId:incoming.params.contactId,kind:'founder.call'}]);
 assert.equal(opened.length,1);
});
