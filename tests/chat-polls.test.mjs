import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID as uuid} from 'node:crypto';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';
const read=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');

test('real chat feed, poll creation, retry-safe vote changes, access rules and deletion',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  // Exercise the historical upgrade twice before applying the later quota replacement.
  const capacity='modules/chat-capacity-767.sql';
  for(const file of JSON.parse(await read('release.json')).migrations.slice(1).filter(f=>f!==capacity&&f!=='modules/chat-polls.sql'))await db.exec(await read(file));
  const migration=await read('modules/chat-polls.sql');await db.exec(migration);await db.exec(migration);
  await db.exec(await read(capacity));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const actions=createChatActions({moduleRpc:async(name,action,data)=>{
    assert.equal(name,'wow_chat_service');return (await q('select public.wow_chat_service($1,$2::jsonb) result',[action,JSON.stringify(data)]))[0].result;
  },storage:{}});
  const wid=uuid(),external=uuid();
  await q("insert into public.wow_workspaces(id,name) values($1,'Fixture A'),($2,'Fixture B')",[wid,external]);
  async function actor(username,role,workspace=wid,permissions=['chat.view','chat.edit']){
    const userId=uuid(),sessionId=uuid();
    await q('insert into auth.users(id) values ($1)',[userId]);
    await q('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await q('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,username+'@fixture.invalid',username,role,permissions]);
    await q('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    return {userId,run:async(action,body)=>actions['chat.'+action]({actor:{userId,sessionId},body})};
  }
  const owner=await actor('admin','owner'),peer=await actor('operator','custom'),visitor=await actor('guest','custom'),
    readOnly=await actor('reader','custom',wid,['chat.view']),other=await actor('other','owner',external);
  const {roomId}=await owner.run('group',{name:'Poll room',description:'',emoji:'',members:[peer.userId,readOnly.userId]});
  await owner.run('draft',{roomId,text:'Unsent independent message'});
  const creation={roomId,text:'Proceed with the order?',requestId:uuid(),poll:true};
  const {id:messageId}=await owner.run('send',creation);assert.equal((await owner.run('send',creation)).id,messageId);
  await assert.rejects(owner.run('send',{...creation,poll:undefined}),/INVALID_REQUEST/);
  const {poll:ignored,...plain}=creation;
  await assert.rejects(owner.run('send',plain),/IDEMPOTENCY_MISMATCH/);
  const cast=(a,choice,revision)=>a.run('pollVote',{roomId,messageId,choice,revision});
  const results=async a=>(await a.run('feed',{roomId})).messages.find(m=>m.id===messageId)?.poll;
  assert.deepEqual(await results(peer),{yes:0,no:0,mine:null,revision:0});
  const initial=await owner.run('feed',{roomId});assert.equal(initial.prefs.draft,'Unsent independent message');
  assert.deepEqual((await cast(peer,'yes',0)).poll,{yes:1,no:0,mine:'yes',revision:1});
  const delta=await owner.run('feed',{roomId,_known:initial._deltaState});
  assert.deepEqual(delta._delta.upsert.map(m=>[m.id,m.poll.yes,m.poll.mine]),[[messageId,1,null]]);
  assert.deepEqual((await cast(peer,'yes',0)).poll,{yes:1,no:0,mine:'yes',revision:1});
  await cast(owner,'yes',0);await cast(peer,'no',1);
  await assert.rejects(cast(peer,'yes',0),/CONFLICT/);
  assert.deepEqual(await results(peer),{yes:1,no:1,mine:'no',revision:2});
  assert.deepEqual(await results(readOnly),{yes:1,no:1,mine:null,revision:0});
  await assert.rejects(cast(readOnly,'yes',0),/ACCESS_DENIED|PERMISSION_DENIED/);
  for(const account of [visitor,other]){
    await assert.rejects(results(account),/ACCESS_DENIED/);
    await assert.rejects(cast(account,'yes',0),/ACCESS_DENIED/);
    await assert.rejects(account.run('send',{...creation,requestId:uuid()}),/ACCESS_DENIED/);
  }
  const second=(await owner.run('group',{name:'Second room',members:[]})).roomId;
  await assert.rejects(peer.run('pollVote',{roomId:second,messageId,choice:'yes',revision:2}),/ACCESS_DENIED/);
  await assert.rejects(owner.run('edit',{roomId,messageId,text:'Changed question'}),/ACCESS_DENIED/);
  await peer.run('hide',{roomId,messageId});assert.equal(await results(peer),undefined);
  await assert.rejects(cast(peer,'yes',2),/ACCESS_DENIED/);
  await owner.run('delete',{roomId,messageId});assert.equal(await results(owner),undefined);
  await assert.rejects(cast(peer,'yes',2),/ACCESS_DENIED/);
  assert.equal((await q("select has_table_privilege('authenticated','wow_collab.poll_votes','select') allowed"))[0].allowed,false);
});
