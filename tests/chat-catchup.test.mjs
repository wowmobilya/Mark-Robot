import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {chatCatchup} from '../supabase/functions/wow-cloud/chat-catchup.mjs';

const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const key=Buffer.alloc(16,71).toString('base64url');
const now=()=>Math.floor(Date.now()/1000);
function sign(binding,after,time,history=false){
  const secret=createHash('sha256').update('mark.robot.native.catchup.v1\n'+key).digest();
  const message=[binding,after,time].join('\n')+(history?'\nhistory-v1':'');
  return createHmac('sha256',secret).update(message).digest('hex');
}
function request(binding,after='0',time=now(),history=false){
  return new Request('https://example.invalid/functions/v1/wow-chat-catchup',{method:'POST',headers:{
    'X-Mark-Binding':binding,'X-Mark-After':after,'X-Mark-Time':String(time),'X-Mark-Proof':sign(binding,after,time,history),
    ...(history?{'X-Mark-History':'1'}:{})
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
  const read=(binding=bindingId,after='0',time=now(),proof,history=false)=>
    value(history?'select public.wow_chat_catchup_history($1,$2,$3,$4)':'select public.wow_chat_catchup($1,$2,$3,$4)',
      [binding,after,time,proof??sign(binding,after,time,history)]);
  const edge=(id=bindingId)=>chatCatchup(request(id),{chatCatchup:read});
  const history=(after='0',id=bindingId)=>chatCatchup(request(id,after,now(),true),{chatCatchup:read});
  async function backdate(){
    await db.exec("update wow_push_subscriptions set bound_at=now()-interval '5 days';"+
      "update wow_push_jobs set created_at=now()-interval '3 days',status='sent';"+
      "update wow_push_events set created_at=now()-interval '3 days';"+
      "update wow_collab.messages set created_at=now()-interval '3 days';"+
      "update wow_collab.chat_notifications set created_at=now()-interval '3 days';"+
      "delete from wow_collab.chat_notifications where created_at<now()-interval '1 day'");
  }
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
  await isolate('history is service-only and cannot be enabled or disabled on a captured signature',async()=>{
    for(const role of ['anon','authenticated','service_role']){
      const canRun=fn=>value('select has_function_privilege($1,$2,\'EXECUTE\')',[role,fn]);
      assert.equal(await canRun('public.wow_chat_catchup_history(uuid,bigint,bigint,text)'),role==='service_role');
      assert.equal(await canRun('wow_notify.chat_catchup_page(uuid,bigint,bigint,text,boolean)'),false);
      assert.equal(await canRun('wow_notify.chat_missed_history(uuid,uuid,uuid)'),false);
    }
    await db.exec('set local role service_role');
    assert.equal((await history()).status,200);
    for(const id of [full.bindingId,management.bindingId,uuid()])assert.equal((await history('0',id)).status,403);
    for(const mode of [true,false]){
      const altered=request(bindingId,'0',now(),mode);
      if(mode)altered.headers.delete('X-Mark-History');
      else altered.headers.set('X-Mark-History','1');
      assert.equal((await chatCatchup(altered,{chatCatchup:read})).status,403);
    }
    for(const [header,data] of [['X-Mark-History','2'],['X-Mark-After','1'],['X-Mark-Binding',staff.bindingId]]){
      const altered=request(bindingId,'0',now(),true);
      altered.headers.set(header,data);
      assert.equal((await chatCatchup(altered,{chatCatchup:read})).status,header==='X-Mark-History'?400:403);
    }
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
  await isolate('83 retained three-day-old messages paginate with stable original IDs and no duplicate on resume',async()=>{
    await rows("with sent as (insert into wow_collab.messages(room_id,author_id,text_body) "+
      "select $1,$2,'private preview' from generate_series(1,83) returning id) "+
      'insert into wow_collab.chat_notifications(workspace_id,room_id,message_id,recipient_id) select $3,$1,id,$4 from sent',
      [roomId,worker,workspace,owner]);
    for(const count of [32,32,19])assert.equal(await value('select wow_notify.handoff(32)'),count);
    await backdate();
    assert.deepEqual((await read()).items,[]);
    const original=await rows('select event_id,id::text as cursor_id from wow_push_jobs where subscription_id=$1 order by id',[subscriptionId]);
    assert.equal(original.length,83);
    const seen=[];
    let after='0';
    for(const count of [32,32,19]){
      const response=await history(after);
      assert.equal(response.status,200);
      const text=await response.text();
      for(const secret of [key,'private preview',roomId,workspace,owner,worker])assert.ok(!text.includes(secret));
      const page=JSON.parse(text);
      assert.equal(page.items.length,count);
      for(const notice of page.items){
        assert.equal(notice.activity,'chat');
        assert.equal((await decrypt(notice))[1],'private preview');
        assert.ok(Number(notice.expiresAtMs)>Date.now());
        seen.push(notice.eventId);
      }
      assert.equal(page.next,original[seen.length-1].cursor_id);
      assert.equal(page.more,seen.length<83);
      after=page.next;
    }
    assert.deepEqual(seen,original.map(o=>o.event_id));
    assert.equal(new Set(seen).size,83);
    assert.deepEqual(await (await history(after)).json(),{next:after,more:false,items:[]});
    assert.deepEqual((await (await history()).json()).items.map(i=>i.eventId),seen.slice(0,32));
  });
  await isolate('history rechecks read, mute, binding, message lifetime, subscription deadline and cancellation',async()=>{
    const first=await send();
    const second=await send();
    await backdate();
    const alerts=async()=>(await (await history()).json()).items;
    assert.equal((await alerts()).length,2);
    await rows('update wow_collab.members set muted=true where account_id=$1',[owner]);
    assert.deepEqual(await alerts(),[]);
    await rows('update wow_collab.members set muted=false,read_id=$2 where account_id=$1',[owner,first]);
    assert.equal((await alerts()).length,1);
    await rows("update wow_collab.messages set expires_at=now()-interval '1 hour' where id=$1",[second]);
    assert.deepEqual(await alerts(),[]);
    await rows("update wow_collab.messages set expires_at=now()+interval '5 minutes' where id=$1",[second]);
    const deadline=minutes=>value("select floor(extract(epoch from now()+$1*interval '1 minute')*1000)::text",[minutes]);
    assert.equal((await alerts())[0].expiresAtMs,await deadline(5));
    await rows("update wow_push_subscriptions set expires_at=now()+interval '3 minutes',bound_at=now()-interval '4 days'");
    assert.equal((await alerts())[0].expiresAtMs,await deadline(3));
    await rows("update wow_push_subscriptions set bound_at=now()-interval '2 days'");
    assert.deepEqual(await alerts(),[]);
    await rows("update wow_push_subscriptions set bound_at=now()-interval '4 days'");
    await rows("update wow_collab.messages set deleted=true where id=$1",[second]);
    assert.deepEqual(await alerts(),[]);
    await rows("update wow_collab.messages set deleted=false where id=$1",[second]);
    assert.equal((await alerts()).length,1);
    await rows("update wow_push_jobs set status='cancelled'");
    assert.deepEqual(await alerts(),[]);
  });
  await isolate('an old test job remains restricted to its issuing account and installation',async()=>{
    await rows("with e as (insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details) "+
      "select $1,a,'test',to_jsonb(a),0,'test','test','{}' from unnest($2::uuid[]) a returning id) "+
      'insert into wow_push_jobs(event_id,subscription_id) select id,$3 from e',[workspace,[owner,worker],subscriptionId]);
    await backdate();
    assert.deepEqual((await read()).items,[]);
    assert.equal((await (await history()).json()).items.length,1);
    assert.deepEqual((await (await history('0',staff.bindingId)).json()).items,[]);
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
  await isolate('three-day missed calls are notices only, filtered again after answer or access changes',async()=>{
    const call=await rpc('wow_voice_service','start',{userId:worker,sessionId:workerSid,roomId,kind:'audio'});
    const alerts=async()=>(await (await history()).json()).items;
    assert.deepEqual(await alerts(),[]);
    await backdate();
    await rows("update wow_voice.calls set created_at=now()-interval '3 days',ring_until=now()-interval '70 hours',status='missed' where id=$1",[call.id]);
    assert.deepEqual((await read()).items,[]);
    const missed=await alerts();
    assert.deepEqual(missed.map(i=>[i.kind,i.activity]),[['notice','missed']]);
    assert.deepEqual((await decrypt(missed[0]))[2],{roomId,peerId:worker});
    await rows('update wow_collab.members set muted=true where account_id=$1',[owner]);
    assert.deepEqual(await alerts(),[]);
    await rows('update wow_collab.members set muted=false where account_id=$1',[owner]);
    await rows("update wow_voice.participants set invite_until=now()-interval '70 hours' where account_id=$1",[owner]);
    const guest=await alerts();
    assert.equal(guest.length,1);
    assert.equal((await decrypt(guest[0])).length,2);
    await rows("update wow_voice.participants set joined_at=now()-interval '71 hours' where account_id=$1",[owner]);
    assert.deepEqual(await alerts(),[]);
    await rows("update wow_voice.participants set invite_until=null,joined_at=null,status='declined' where account_id=$1",[owner]);
    assert.deepEqual(await alerts(),[]);
  });
  await isolate('staff access is rechecked after an individual Chat grant is revoked',async()=>{
    await send(owner);
    assert.equal((await read(staff.bindingId)).items.length,1);
    await rows("insert into wow_apps.member_limits(workspace_id,account_id,owner_denied,changed_by) values($1,$2,'{chat}',$3)",[workspace,worker,owner]);
    assert.equal(await read(staff.bindingId),null);
    assert.equal((await history('0',staff.bindingId)).status,403);
  });
  for(const [label,statement] of [
    ['push disabled','update wow_push_control set enabled=false'],
    ['chat disabled',"insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) select id,'chat',false,'{}',1,now() from wow_workspaces"],
    ['closed session','update wow_sessions set closed_at=now()'],
    ['expired provider session',"update auth.sessions set not_after=now()-interval '1 minute'"],
    ['rotated credential',"update wow_push_subscriptions set auth_key=repeat('X',22)"],
    ['suspended workspace',"update wow_workspaces set status='suspended'"]
  ])await isolate(label,async()=>{
    await rows(statement);
    assert.equal(await read(),null);
    assert.equal((await history()).status,403);
  });
});
