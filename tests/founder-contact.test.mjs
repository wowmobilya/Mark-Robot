import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createFounderContactActions} from '../supabase/functions/wow-cloud/modules/founder-contact.mjs';

const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
const offer=['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0','m=audio 9 UDP/TLS/RTP/SAVPF 111',
  'a=ice-ufrag:local','a=ice-pwd:synthetic-test-only-123456',
  'a=fingerprint:sha-256 '+Array(32).fill('AA').join(':'),
  'a=candidate:1 1 udp 2113937151 192.0.2.5 9999 typ relay',''].join('\r\n');
const video=offer+'m=video 9 UDP/TLS/RTP/SAVPF 96\r\n';
const start=(kind='audio')=>({requestId:uuid(),kind,offer:kind==='audio'?offer:video});

test('private founder contact: authenticated owner and platform only, scoped leases and no open grants',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  for(const path of JSON.parse(await read('release.json')).migrations.slice(1)){
    if(path==='modules/founder-contact.sql')break;
    await db.exec(await read(path));
  }
  const migration=await read('modules/founder-contact.sql');
  await db.exec(migration);
  await db.exec(migration);
  const query=(sql,args=[])=>db.query(sql,args);
  const value=async(sql,args=[])=>(await query('select '+sql+' as result',args)).rows[0].result;
  const workspaceId=uuid(),other=uuid();
  await query("insert into public.wow_workspaces(id,name) values($1,'Alpha'),($2,'Beta')",[workspaceId,other]);
  async function member(wid,role='owner'){
    const userId=uuid(),sessionId=uuid(),email=userId+'@fixture.invalid';
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    if(wid){
      await query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$5,$6)',
        [userId,wid,email,'u'+userId.slice(0,12),'Fixture '+role,role]);
      await query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    }
    return {userId,sessionId};
  }
  const owner=await member(workspaceId),employee=await member(workspaceId,'custom'),otherOwner=await member(other),founder=await member();
  await query('insert into public.wow_platform_owners(user_id) values($1)',[founder.userId]);
  const rpc=(actor,action,data)=>value('public.wow_founder_contact($1,$2,$3,$4)',[actor.userId,actor.sessionId,action,JSON.stringify(data)]);
  const actions=createFounderContactActions({founderContactRpc:rpc});
  const run=(actor,op,data={})=>{
    const action=(actor===founder?'platform.':'')+'founder.'+op;
    return actions[action]({actor,body:{action,...data}});
  };
  const admin=(op,data={})=>run(founder,op,data);
  await assert.rejects(run(owner,'call.ice'),/APP_ACCESS_DENIED/);
  for(const wid of [workspaceId,other])
    await query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[wid]);
  assert.equal((await admin('call.ice',{workspaceId})).companyName,'Alpha');
  assert.equal((await run(owner,'call.ice')).ownerName,'Fixture owner');
  await assert.rejects(run(employee,'call.ice'),/ACCESS_DENIED/);
  await assert.rejects(rpc(owner,'platform.founder.call.ice',{workspaceId:other}),/ACCESS_DENIED/);
  await assert.rejects(rpc(owner,'founder.call.ice',{workspaceId:other}),/ACCESS_DENIED/);
  await assert.rejects(run(owner,'call.start',{...start(),workspaceId:other}),/INVALID_INPUT/);
  for(const role of ['anon','authenticated','service_role']){
    assert.equal(await value("has_function_privilege($1,'public.wow_founder_contact(uuid,uuid,text,jsonb)','execute')",[role]),role==='service_role');
    for(const table of ['messages','calls'])
      assert.equal(await value("has_table_privilege($1,$2,'select,insert,update,delete')",[role,'wow_founder_contact.'+table]),false);
    assert.equal(await value("has_schema_privilege($1,'wow_founder_contact','usage')",[role]),false);
  }
  const ice=uid=>value('(select cardinality(issued) from wow_founder_contact.ice_requests where user_id=$1)',[uid]);
  assert.equal(await ice(owner.userId),1);
  assert.equal(await ice(employee.userId),null);
  for(let i=0;i<5;i++)await admin('call.ice',{workspaceId:other});
  await assert.rejects(admin('call.ice',{workspaceId}),/RATE_LIMITED/);
  assert.equal(await ice(founder.userId),6);
  await query("update wow_founder_contact.ice_requests set issued=array_fill(now()-interval '5 minutes',array[29]) where user_id=$1",[founder.userId]);
  await admin('call.ice',{workspaceId});
  await assert.rejects(admin('call.ice',{workspaceId:other}),/RATE_LIMITED/);
  await query("update wow_founder_contact.ice_requests set issued=array_fill(now()-interval '61 minutes',array[30]) where user_id=$1",[founder.userId]);
  await admin('call.ice',{workspaceId});
  assert.equal(await ice(founder.userId),1);
  for(const role of ['anon','authenticated','service_role']){
    assert.equal(await value("has_table_privilege($1,'wow_founder_contact.ice_requests','SELECT,INSERT,UPDATE,DELETE')",[role]),false);
    assert.equal(await value("has_function_privilege($1,'wow_founder_contact.reserve_ice(uuid)','EXECUTE')",[role]),false);
  }
  assert.equal(await value("(select count(*)::int from cron.job where jobname='wow-founder-contact-expiry' and active and command='select wow_founder_contact.expire_calls();')"),1);
  const body={text:'  مرحباً  ',requestId:uuid()};
  const sent=await run(owner,'message.send',body);
  assert.equal(sent.message.senderName,'Fixture owner');
  assert.equal(sent.message.text,'مرحباً');
  assert.deepEqual(await run(owner,'message.send',body),sent);
  await assert.rejects(run(owner,'message.send',{...body,text:'edited'}),/INVALID_INPUT/);
  await assert.rejects(run(employee,'message.list'),/ACCESS_DENIED/);
  await assert.rejects(run(owner,'message.send',{...body,senderName:'Mark Admin'}),/INVALID_INPUT/);
  await assert.rejects(run(owner,'message.send',{...body,text:'x'.repeat(3001)}),/INVALID_INPUT/);
  const reply=await admin('message.send',{workspaceId,requestId:uuid(),text:'Merhaba'});
  assert.equal(reply.message.senderName,'Mark Admin');
  assert.deepEqual((await admin('message.list',{workspaceId})).messages,[sent.message,reply.message]);
  assert.deepEqual((await run(otherOwner,'message.list')).messages,[]);
  await assert.rejects(run(otherOwner,'message.list',{before:sent.message.id}),/INVALID_INPUT/);
  for(let i=0;i<40;i++)await run(i%2?owner:founder,'message.send',{...i%2?{}:{workspaceId},requestId:uuid(),text:String(i)});
  const page=await run(owner,'message.list');
  assert.equal(page.messages.length,40);
  assert.equal(page.messages[0].text,'0');
  assert.deepEqual((await run(owner,'message.list',{before:page.next})).messages,[sent.message,reply.message]);
  for(const bad of [offer.replace('a=candidate:','a=ignore:'),offer+'m=application 9 DTLS/SCTP 5000\r\n',video,'x'.repeat(65537)])
    await assert.rejects(run(owner,'call.start',{...start(),offer:bad}),/INVALID_INPUT/);
  const request=start('video');
  const initiated=await run(owner,'call.start',request);
  const ref={callId:initiated.call.id};
  assert.equal(initiated.call.offer,undefined);
  assert.deepEqual(await run(owner,'call.start',request),initiated);
  assert.equal((await admin('call.inbox')).call.offer,video);
  assert.equal((await run(otherOwner,'call.inbox')).call,null);
  await assert.rejects(run(otherOwner,'call.status',ref),/ACCESS_DENIED/);
  await assert.rejects(admin('call.start',{workspaceId:other,...start()}),/CALL_BUSY/);
  await assert.rejects(run(owner,'call.accept',{...ref,answer:video}),/ACCESS_DENIED/);
  await assert.rejects(admin('call.accept',{...ref,answer:offer}),/INVALID_INPUT/);
  const accepted=await admin('call.accept',{...ref,answer:video});
  assert.equal(accepted.call.status,'active');
  assert.equal(accepted.call.answer,undefined);
  assert.equal((await run(owner,'call.status',ref)).call.answer,video);
  await assert.rejects(admin('call.reject',ref),/CALL_CONFLICT/);
  assert.equal((await run(owner,'call.heartbeat',ref)).call.expiresAt,accepted.call.expiresAt);
  await query("update wow_founder_contact.calls set expires_at=now()-interval '1 second' where id=$1",[ref.callId]);
  assert.equal((await admin('call.heartbeat',ref)).call.status,'ended');
  assert.equal(await value('(select answer is null and offer is null from wow_founder_contact.calls where id=$1)',[ref.callId]),true);
  const inbound=await admin('call.start',{workspaceId,...start()});
  assert.equal((await run(owner,'call.inbox')).call.id,inbound.call.id);
  assert.equal((await run(owner,'call.reject',{callId:inbound.call.id})).call.status,'rejected');
  const crossed=await Promise.allSettled([run(owner,'call.start',start()),admin('call.start',{workspaceId,...start()})]);
  assert.equal(crossed.filter(r=>r.status==='fulfilled').length,1);
  assert.match(crossed.find(r=>r.status==='rejected').reason.message,/CALL_BUSY/);
  const winning=crossed.find(r=>r.status==='fulfilled').value.call;
  assert.equal((await run(winning.fromFounder?founder:owner,'call.hangup',{callId:winning.id})).call.status,'ended');
  const missed=await run(owner,'call.start',start());
  await query("update wow_founder_contact.calls set expires_at=now()-interval '1 second' where id=$1",[missed.call.id]);
  await query('select wow_founder_contact.expire_calls()');
  assert.equal(await value('(select offer is null and answer is null from wow_founder_contact.calls where id=$1)',[missed.call.id]),true);
  assert.equal((await admin('call.inbox')).call,null);
  assert.equal((await run(owner,'call.status',{callId:missed.call.id})).call.status,'missed');
  await query('update public.wow_sessions set closed_at=now() where session_id=$1',[owner.sessionId]);
  await assert.rejects(run(owner,'message.list'),/SESSION_REVOKED/);
  await member(workspaceId);
  await assert.rejects(admin('message.list',{workspaceId}),/ACCESS_DENIED/);
  await query('update public.wow_platform_owners set active=false where user_id=$1',[founder.userId]);
  await assert.rejects(run(otherOwner,'message.list'),/ACCESS_DENIED/);
});
