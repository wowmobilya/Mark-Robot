import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const auth=Buffer.alloc(16,3).toString('base64url');
function sign(binding,after,time,key=auth){
  const secret=createHash('sha256').update('mark.robot.native.catchup.v1\n'+key).digest();
  return createHmac('sha256',secret).update([binding,after,time].join('\n')).digest('hex');
}

test('Management catch-up on the deployed push schema',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const rows=async(q,args=[])=>(await db.query(q,args)).rows;
  const value=async(q,args)=>Object.values((await rows(q,args))[0])[0];
  const rpc=(name,op,arg)=>value('select public.'+name+'($1,$2::jsonb)',[op,JSON.stringify(arg)]);
  for(const file of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(file));
  await db.exec(await load('modules/management-catchup.sql')); // Migration must be repeatable.
  const workspace=uuid(),owner=uuid(),sender=uuid(),ownerSid=uuid(),senderSid=uuid();
  await rows("insert into wow_workspaces(id,name) values($1,'Isolated')",[workspace]);
  await rows("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[workspace]);
  for(const [userId,sessionId,role] of [[owner,ownerSid,'owner'],[sender,senderSid,'sales']]){
    const email=userId+'@example.invalid';
    await rows('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await rows('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await rows('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,email,userId.slice(0,8),role,role==='owner'?[]:['chat.view','chat.edit']]);
    await rpc('wow_device_session','session.open',{userId,sessionId,installationHash:'1'.repeat(64)});
  }
  await db.exec("update wow_push_control set enabled=true; insert into vault.secrets(name,secret) values('wow_push_vapid_public',repeat('A',87))");
  async function register(prefix){
    const endpoint='https://fcm.googleapis.com/mark-robot/native/'+prefix+'private-fixture-token-'+uuid();
    return rpc('wow_service','push.subscribe',{userId:owner,sessionId:ownerSid,expectedSessionVersion:1,deviceId:uuid(),language:'ar',
      endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,keys:{auth}}});
  }
  const {bindingId,subscriptionId}=await register('wowmanagement:');
  const full=await register('');
  const roomId=await value('select wow_collab.direct_room($1,$2,$3)',[workspace,owner,sender]);
  const now=Math.floor(Date.now()/1000);
  const fetch=({binding=bindingId,after='0',time=now,proof=sign(binding,after,time)}={})=>
    value('select public.wow_management_catchup($1,$2,$3,$4)',[binding,after,time,proof]);
  async function isolate(label,fn){
    await t.test(label,async()=>{
      await db.exec('begin');
      try{await fn();}finally{await db.exec('rollback');}
    });
  }

  await isolate('service role only, bound proof for cursor and time, active Management endpoint only',async()=>{
    const privilege=role=>value("select has_function_privilege($1,'public.wow_management_catchup(uuid,bigint,bigint,text)','EXECUTE')",[role]);
    assert.equal(await privilege('anon'),false);
    assert.equal(await privilege('authenticated'),false);
    assert.equal(await privilege('service_role'),true);
    await db.exec('set local role service_role');
    assert.deepEqual(await fetch(),{next:'0',items:[],more:false,previewKey:auth});
    for(const invalid of [{after:'-1'},{time:now-310},{time:now+310},{binding:full.bindingId},{binding:uuid()},
      {proof:'invalid'},{proof:sign(bindingId,0,now,'different')},{after:'1',proof:sign(bindingId,0,now)},
      {time:now+5,proof:sign(bindingId,0,now)}])assert.equal(await fetch(invalid),null);
  });

  await isolate('read-only pages advance over cancelled and stale events without duplicating deliveries',async()=>{
    await rows("select setval(pg_get_serial_sequence('public.wow_push_jobs','id'),9007199254740992)");
    await rows(`with events as (
      insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details,created_at)
       select $1,$2,'test',to_jsonb(n),0,'test','test','{}',case when n=2 then now()-interval '25 hours'
        when n=3 then (select bound_at from wow_push_subscriptions where id=$3)-interval '1 second' else now() end
       from generate_series(1,35) n returning id,record_id
    ) insert into wow_push_jobs(event_id,subscription_id,status)
      select id,$3,case when record_id::int=1 then 'cancelled' else 'sent' end from events order by record_id::int`,[workspace,owner,subscriptionId]);
    const ids=await rows('select id::text as cursor_id,event_id from wow_push_jobs where subscription_id=$1 order by id',[subscriptionId]);
    const first=await fetch();
    assert.equal(first.next,ids[31].cursor_id);
    assert.equal(first.more,true);
    assert.deepEqual(await fetch(),first);
    const second=await fetch({after:first.next});
    assert.equal(second.more,false);
    assert.deepEqual(first.items.concat(second.items).map(item=>item.event.id),ids.slice(3).map(item=>item.event_id));
    assert.deepEqual(await fetch({after:second.next}),{next:ids.at(-1).cursor_id,items:[],more:false,previewKey:auth});
    await rows("update wow_push_jobs set status='cancelled' where id<=$1",[first.next]);
    assert.deepEqual(await fetch(),{next:first.next,items:[],more:true,previewKey:auth});
    await rows("update wow_push_subscriptions set active=false where id=$1",[subscriptionId]);
    assert.equal(await fetch(),null);
  });

  await isolate('pending staff device approvals require the current channel and live request',async()=>{
    await rpc('wow_worker_devices','policy',{userId:owner,sessionId:ownerSid,accountId:sender,expectedMode:'manual',mode:'approval'});
    await rows(`insert into wow_worker_access.requests(account_id,workspace_id,version,digest,device_label,created_at)
      values($1,$2,1,repeat('3',64),'Private device',now())`,[sender,workspace]);
    await rows("update wow_push_jobs set status='sent'");
    const {items}=await fetch();
    assert.deepEqual(items.map(i=>i.event.kind),['device.request']);
    assert.deepEqual(Object.keys(items[0].event.details).sort(),['expiresAt','route']);
    assert.equal(items[0].recipient.validUntil,items[0].event.details.expiresAt);
    const device=items[0].recipient.deviceId;
    await rows("update wow_push_subscriptions set device_id='admin-approval-private' where id=$1",[subscriptionId]);
    assert.deepEqual((await fetch()).items,[]);
    await rows('update wow_push_subscriptions set device_id=$1 where id=$2',[device,subscriptionId]);
    assert.deepEqual((await fetch()).items,items);
    await rows("update wow_worker_access.requests set decision='reject'");
    assert.deepEqual((await fetch()).items,[]);
  });

  await isolate('only invoices reach Management while Chat has its own inbox and revocation removes the invoice',async()=>{
    await rpc('wow_chat_service','send',{roomId,userId:sender,sessionId:senderSid,requestId:uuid(),text:'Synthetic'});
    await rows('select wow_notify.handoff(20)');
    await rows("insert into wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'invoices','7',$2::jsonb,1,$3)",[workspace,JSON.stringify({id:7,invNo:'P7',grandTotal:700}),owner]);
    await rows("select public.wow_push_enqueue($1,$2,$3::jsonb,'live')",[workspace,owner,JSON.stringify([{store:'invoices',id:7,revision:1,kind:'proforma',action:'created',details:{amount:700,currency:'USD',customer:'synthetic'}}])]);
    const expected=[];let otherChat=false;
    for(const job of (await rpc('wow_push_worker','claim',{})).jobs){
      const {event,recipient}=await rpc('wow_push_worker','prepare',job);
      if(recipient?.bindingId===bindingId)expected.push({event,recipient});
      if(recipient?.bindingId===full.bindingId&&event.kind==='chat')otherChat=true;
    }
    assert.equal(otherChat,true);assert.deepEqual(expected.map(i=>i.event.kind),['proforma']);
    assert.deepEqual((await fetch()).items,expected);
    await rows("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'chat',false,'{}',1,now())",[workspace]);
    assert.deepEqual((await fetch()).items,expected);
    await rows("delete from wow_apps.access where app_id='chat'");
    await rows('delete from wow_collab.chat_notifications where recipient_id=$1',[owner]);
    assert.deepEqual((await fetch()).items,expected);
    await rows("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) select $1,k,false,'{}',1,now() from unnest(array['showroom','accounting']) k",[workspace]);
    assert.deepEqual((await fetch()).items,[]);
  });

  await isolate('Management never rings or recovers missed calls while the same owner can receive them in Chat',async()=>{
    const chat=await register('wowchat:');
    const call=await rpc('wow_voice_service','start',{userId:sender,sessionId:senderSid,roomId,kind:'audio'});
    assert.equal(call.status,'ringing');
    const rings=[];
    for(const job of (await rpc('wow_push_worker','claim',{})).jobs){
      const prepared=await rpc('wow_push_worker','prepare',job);
      if(prepared.event?.kind==='call')rings.push(prepared.recipient.bindingId);
    }
    assert(rings.includes(chat.bindingId));
    assert(!rings.includes(bindingId));
    assert.deepEqual((await fetch()).items,[]);
    await rows("update wow_voice.calls set ring_until=now()-interval '1 second' where id=$1",[call.id]);
    assert.deepEqual((await fetch()).items,[]);
  });

  for(const [label,statement] of [
    ['disabled delivery','update wow_push_control set enabled=false'],
    ['revoked grant',"update wow_apps.access set enabled=false where app_id='management'"],
    ['closed session','update wow_sessions set closed_at=now()'],
    ['expired provider session',"update auth.sessions set not_after=now()-interval '1 minute'"],
    ['rotated binding',"update wow_push_subscriptions set auth_key=repeat('X',22)"],
    ['suspended workspace',"update wow_workspaces set status='suspended'"]
  ])await isolate(label,async()=>{await rows(statement);assert.equal(await fetch(),null);});
});
