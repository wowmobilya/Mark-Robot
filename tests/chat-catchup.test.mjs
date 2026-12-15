import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {chatCatchup} from '../supabase/functions/wow-cloud/chat-catchup.mjs';

const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const key=Buffer.alloc(16,71).toString('base64url');
const now=()=>Math.floor(Date.now()/1000);
function sign(binding,after,time){
  const secret=createHash('sha256').update('mark.robot.native.catchup.v1\n'+key).digest();
  return createHmac('sha256',secret).update([binding,after,time].join('\n')).digest('hex');
}
function request(binding,after='0',time=now()){
  return new Request('https://example.invalid/functions/v1/wow-chat-catchup',{method:'POST',headers:{
    'X-Mark-Binding':binding,'X-Mark-After':after,'X-Mark-Time':String(time),'X-Mark-Proof':sign(binding,after,time)
  }});
}
async function decrypt({eventId,bindingId,preview}){
  const [iv,bytes]=preview.split('.').map(part=>Buffer.from(part,'base64url'));
  const aes=await crypto.subtle.importKey('raw',Buffer.from(key,'base64url'),'AES-GCM',false,['decrypt']);
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:Buffer.from(bindingId+'\n'+eventId)},aes,bytes);
  return JSON.parse(new TextDecoder().decode(clear));
}

test('Chat edge rejects unrelated payloads even if the RPC supplies them',async()=>{
  for(const kind of ['call','call.cancel','payment','workflow.notice','order.created','unknown']){
    const response=await chatCatchup(request(uuid()),{chatCatchup:()=>({items:[{event:{kind}}]})});
    assert.equal(response.status,503);
    assert.equal(await response.text(),'');
  }
});

test('Native Chat recovery on the deployed push schema',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const rows=async(q,args=[])=>(await db.query(q,args)).rows;
  const value=async(q,args)=>Object.values((await rows(q,args))[0])[0];
  const rpc=(name,op,arg)=>value('select public.'+name+'($1,$2::jsonb)',[op,JSON.stringify(arg)]);
  for(const file of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(file));
  await db.exec(await load('modules/chat-catchup.sql'));
  const workspace=uuid(),owner=uuid(),worker=uuid(),ownerSid=uuid(),workerSid=uuid();
  await rows("insert into wow_workspaces(id,name) values($1,'Isolated')",[workspace]);
  await rows("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[workspace]);
  for(const [userId,sessionId,role] of [[owner,ownerSid,'owner'],[worker,workerSid,'sales']]){
    const email=userId+'@example.invalid';
    await rows('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await rows('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await rows('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,email,userId.slice(0,8),role,role==='owner'?[]:['chat.view','chat.edit']]);
    await rpc('wow_device_session','session.open',{userId,sessionId,installationHash:'1'.repeat(64)});
  }
  await db.exec("update wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
  function register(userId,sessionId,prefix='wowchat:'){
    const endpoint='https://fcm.googleapis.com/mark-robot/native/'+prefix+'private-fixture-token-'+uuid();
    return rpc('wow_service','push.subscribe',{userId,sessionId,expectedSessionVersion:1,deviceId:uuid(),language:'ar',
      endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,keys:{auth:key}}});
  }
  const {bindingId,subscriptionId}=await register(owner,ownerSid);
  const staff=await register(worker,workerSid),full=await register(owner,ownerSid,''),management=await register(owner,ownerSid,'wowmanagement:');
  const roomId=await value('select wow_collab.direct_room($1,$2,$3)',[workspace,owner,worker]);
  const read=(binding=bindingId,after='0',time=now(),proof=sign(binding,after,time))=>
    value('select public.wow_chat_catchup($1,$2,$3,$4)',[binding,after,time,proof]);
  const edge=(id=bindingId)=>chatCatchup(request(id),{chatCatchup:read});
  const send=async(userId=worker)=>{
    const sent=await rpc('wow_chat_service','send',{roomId,userId,sessionId:userId===owner?ownerSid:workerSid,requestId:uuid(),text:'private preview'});
    await rows('select wow_notify.handoff(20)');
    return sent.id;
  };
  async function isolate(label,fn){
    await t.test(label,async()=>{
      await db.exec('begin');
      try{await fn();}finally{await db.exec('rollback');}
    });
  }

  await isolate('service role only, same key in another app or altered binding, time or cursor is denied',async()=>{
    const privilege=role=>value("select has_function_privilege($1,'public.wow_chat_catchup(uuid,bigint,bigint,text)','EXECUTE')",[role]);
    assert.equal(await privilege('anon'),false);
    assert.equal(await privilege('authenticated'),false);
    assert.equal(await privilege('service_role'),true);
    await db.exec('set local role service_role');
    assert.deepEqual(await read(),{next:'0',items:[],more:false,previewKey:key});
    const clock=now(),signature=sign(bindingId,'0',clock);
    for(const args of [[full.bindingId],[management.bindingId],[uuid()],[bindingId,'-1'],[bindingId,'0',clock-310],
      [bindingId,'0',clock+310],[bindingId,'1',clock,signature],[staff.bindingId,'0',clock,signature],
      [bindingId,'0',clock+3,signature],[bindingId,'0',clock,'0'.repeat(64)]])assert.equal(await read(...args),null);
    assert.equal((await edge(management.bindingId)).status,403);
  });
  await isolate('staff and owner only get their own encrypted messages and the live job ID, with no lease mutation',async()=>{
    const m1=await send(worker),m2=await send(owner);
    const before=await rows('select * from wow_push_jobs order by id');
    for(const [binding,message] of [[bindingId,m1],[staff.bindingId,m2]]){
      const page=await read(binding);
      assert.equal(page.items.length,1);
      const response=await edge(binding),raw=await response.text();
      assert.equal(response.status,200);
      for(const secret of [key,'private preview',roomId,workspace,owner,worker])assert.ok(!raw.includes(secret));
      const {items}=JSON.parse(raw);
      assert.equal(items.length,1);
      assert.equal(items[0].eventId,page.items[0].event.id);
      assert.deepEqual((await decrypt(items[0])).slice(1),['private preview',{roomId,messageId:String(message)}]);
      assert.deepEqual(await read(binding),page);
    }
    assert.deepEqual(await rows('select * from wow_push_jobs order by id'),before);
    const live=[];
    for(const job of (await rpc('wow_push_worker','claim',{})).jobs){
      const {event,recipient}=await rpc('wow_push_worker','prepare',job);
      if(recipient?.bindingId===bindingId)live.push({event,recipient});
    }
    assert.equal(live.length,1);
    assert.deepEqual((await read()).items,live);
  });
  await isolate('read or muted messages and old, cancelled or pre-binding jobs are skipped',async()=>{
    const first=await send();
    await send();
    await rows("update wow_push_jobs set status='sent'");
    assert.equal((await read()).items.length,2);
    await rows('update wow_collab.members set muted=true where account_id=$1',[owner]);
    assert.deepEqual((await read()).items,[]);
    await rows('update wow_collab.members set muted=false,read_id=$2 where account_id=$1',[owner,first]);
    assert.equal((await read()).items.length,1);
    await rows("update wow_push_subscriptions set bound_at=now()+interval '1 second' where id=$1",[subscriptionId]);
    assert.deepEqual((await read()).items,[]);
    await rows("update wow_push_subscriptions set bound_at=now()-interval '3 days' where id=$1",[subscriptionId]);
    await rows("update wow_push_events set created_at=now()-interval '25 hours'");
    assert.deepEqual((await read()).items,[]);
    await rows('update wow_push_events set created_at=now()');
    await rows("update wow_push_jobs set status='cancelled'");
    assert.deepEqual((await read()).items,[]);
  });
  await isolate('business notices are filtered and a full skipped page still advances to the next chat',async()=>{
    await rows("select setval(pg_get_serial_sequence('public.wow_push_jobs','id'),9007199254740992)");
    await rows("insert into wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'invoices','7',$2::jsonb,1,$3)",[workspace,JSON.stringify({id:7,invNo:'P7',grandTotal:700}),owner]);
    await rows("select public.wow_push_enqueue($1,$2,$3::jsonb,'live')",[workspace,owner,JSON.stringify([{store:'invoices',id:7,revision:1,kind:'proforma',action:'created',details:{amount:700,currency:'USD',customer:'synthetic'}}])]);
    assert.deepEqual((await read()).items,[]);
    await rows(`with events as (
      insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details)
      select $1,$2,'test',to_jsonb(n),0,'test','test','{}' from generate_series(1,32) n returning id
    ) insert into wow_push_jobs(event_id,subscription_id,status) select id,$3,'cancelled' from events`,[workspace,owner,subscriptionId]);
    await send();
    const a=await read();
    assert.ok(a.more&&BigInt(a.next)>BigInt(Number.MAX_SAFE_INTEGER));
    assert.deepEqual(a.items,[]);
    const b=await read(bindingId,a.next);
    assert.equal(b.more,false);
    assert.deepEqual(b.items.map(i=>i.event.kind),['chat']);
    assert.deepEqual((await read(bindingId,b.next)).items,[]);
  });
  await isolate('only pending owner device approvals use the current channel',async()=>{
    await rpc('wow_worker_devices','policy',{userId:owner,sessionId:ownerSid,accountId:worker,expectedMode:'manual',mode:'approval'});
    await rows("insert into wow_worker_access.requests(account_id,workspace_id,version,digest,device_label,created_at) values($1,$2,1,repeat('3',64),'Private device',now())",[worker,workspace]);
    const {items}=await (await edge()).json();
    assert.equal(items.length,1);
    assert.deepEqual((await decrypt(items[0]))[2],{activity:'device.request'});
    assert.deepEqual((await read(staff.bindingId)).items,[]);
    await rows("update wow_worker_access.requests set decision='reject'");
    assert.deepEqual((await read()).items,[]);
  });
  await isolate('calls never ring on replay and missed, unanswered calls retain the callback target',async()=>{
    const call=await rpc('wow_voice_service','start',{userId:worker,sessionId:workerSid,roomId,kind:'audio'});
    assert.equal(call.status,'ringing');
    assert.deepEqual((await read()).items,[]);
    await rows("update wow_voice.calls set ring_until=now()-interval '1 second' where id=$1",[call.id]);
    const {items}=await (await edge()).json();
    assert.deepEqual(items.map(i=>[i.kind,i.activity]),[['notice','missed']]);
    assert.deepEqual((await decrypt(items[0]))[2],{roomId,peerId:worker});
  });
  await isolate('staff access is rechecked after an individual Chat grant is revoked',async()=>{
    await send(owner);
    assert.equal((await read(staff.bindingId)).items.length,1);
    await rows("insert into wow_apps.member_limits(workspace_id,account_id,owner_denied,changed_by) values($1,$2,'{chat}',$3)",[workspace,worker,owner]);
    assert.equal(await read(staff.bindingId),null);
  });
  for(const [label,statement] of [
    ['push disabled','update wow_push_control set enabled=false'],
    ['chat disabled',"insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) select id,'chat',false,'{}',1,now() from wow_workspaces"],
    ['closed session','update wow_sessions set closed_at=now()'],
    ['expired provider session',"update auth.sessions set not_after=now()-interval '1 minute'"],
    ['rotated credential',"update wow_push_subscriptions set auth_key=repeat('X',22)"],
    ['suspended workspace',"update wow_workspaces set status='suspended'"]
  ])await isolate(label,async()=>{await rows(statement);assert.equal(await read(),null);});
});
