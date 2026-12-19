import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';
import {createFilesActions} from '../supabase/functions/wow-cloud/modules/files.mjs';

test('PostgreSQL enforces private files, membership, moderated writes, retries, receipts and message expiration',async()=>{
  const db=await createProviderTestDatabase();
  const paths=new Map(),uu=randomUUID;
  try{
    for(const module of ['files','chat'])await db.exec(await readFile(new URL('../supabase/modules/'+module+'.sql',import.meta.url),'utf8'));
    const upgrade=await readFile(new URL('../supabase/modules/chat-business.sql',import.meta.url),'utf8');
    await db.exec(upgrade);await db.exec(upgrade);
    const handoff=await readFile(new URL('../supabase/modules/chat-draft-handoff.sql',import.meta.url),'utf8');
    await db.exec(handoff);await db.exec(handoff);
    const delivery=await readFile(new URL('../supabase/modules/chat-delivery-receipts.sql',import.meta.url),'utf8');
    await db.exec(delivery);await db.exec(delivery);
    const moduleRpc=async(fn,action,data)=>{
      const result=await db.query('select public.'+fn+'($1,$2::jsonb) as result',[action,JSON.stringify(data)]);
      return result.rows[0].result;
    };
    const deps={moduleRpc,storage:{async put(path,bytes,mime){paths.set(path,{bytes,mime});},async sign(path,ttl){assert(paths.has(path));return 'https://local.invalid/'+ttl+'/'+path;},async remove(path){paths.delete(path);}}};
    const act={...createChatActions(deps),...createFilesActions(deps)};
    const [w,w2]=[uu(),uu()];
    await db.query('insert into public.wow_workspaces(id,name) values ($1,$2),($3,$4)',[w,'Studio',w2,'Other studio']);
    async function account(name,wid=w,role='custom'){
      const userId=uu(),sessionId=uu();await db.query('insert into auth.users(id) values($1)',[userId]);
      await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values ($1,$2,$3,$4,$5,$6,ARRAY['chat.view','chat.edit','chat.delete','files.view','files.edit','files.delete'])",[userId,wid,name+'@test.invalid',name,name,role]);
      await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
      await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values ($1,$2,1)',[sessionId,userId]);
      const call=(action,body={})=>act[action]({actor:{userId,sessionId},body});return {userId,sessionId,call};
    }
    const owner=await account('owner',w,'owner'),member=await account('member'),outsider=await account('outsider'),other=await account('other',w2,'owner');
    const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WZkAAAAASUVORK5CYII=';
    const blob=(requestId=uu())=>({requestId,name:'lamp.png',mime:'image/png',data:png});
    const access=promise=>assert.rejects(promise,e=>e.message==='ACCESS_DENIED');
    const [init,peerInit]=await Promise.all([owner.call('chat.init'),member.call('chat.init')]);assert.equal(init.me.id,owner.userId);assert.equal(peerInit.me.id,member.userId);
    assert((await member.call('chat.rooms')).rooms.some(r=>r.kind==='direct'&&r.peer.owner));
    const folder=await owner.call('files.folder.create',{name:'Receipts'});
    const input={...blob(),folderId:folder.id};
    const {file}=await owner.call('files.upload',input);assert.equal((await owner.call('files.upload',input)).file.id,file.id);
    const fullFiles=await owner.call('files.list');assert.equal(fullFiles.count,1);
    assert((await owner.call('files.list',{_known:fullFiles._deltaState}))._delta.unchanged);
    await owner.call('files.rename',{fileId:file.id,name:'lamp-new.png'});
    assert.equal((await owner.call('files.list',{_known:fullFiles._deltaState}))._delta.upsert[0].name,'lamp-new.png');
    for(const user of [member,other]){
      assert.equal((await user.call('files.list')).count,0);
      await access(user.call('files.open',{fileId:file.id,userId:owner.userId}));
      await access(user.call('files.delete',{ids:[file.id]}));
      await access(user.call('files.upload',{...blob(),folderId:folder.id}));
    }
    assert.match((await owner.call('files.share',{fileId:file.id})).url,/\/300\//);
    await owner.call('files.folder.delete',{folderId:folder.id});assert.equal((await owner.call('files.list')).files[0].folderId,null);
    await owner.call('files.archive',{ids:[file.id],archived:true});assert.equal((await owner.call('files.list')).count,0);assert.equal((await owner.call('files.list',{archived:true})).count,1);
    const {roomId}=await owner.call('chat.group',{name:'Bench',members:[member.userId]});
    await access(outsider.call('chat.feed',{roomId}));
    await access(outsider.call('chat.upload',{...blob(),roomId}));
    await access(member.call('chat.member',{roomId,targetId:outsider.userId,operation:'add'}));
    const shareFile={roomId,fileId:file.id,requestId:uu(),text:''};
    await access(owner.call('chat.send',shareFile)); // Archived files are never offered.
    await owner.call('files.archive',{ids:[file.id],archived:false});
    await access(member.call('chat.send',{...shareFile,requestId:uu()}));
    await access(other.call('chat.send',{...shareFile,requestId:uu()}));
    const objectsBefore=paths.size,shared=await owner.call('chat.send',shareFile);
    assert.deepEqual(await owner.call('chat.send',shareFile),shared);assert.equal(paths.size,objectsBefore);
    const sharedFeed=(await member.call('chat.feed',{roomId,kind:'image'})).messages.find(m=>m.id===shared.id);
    assert.equal(sharedFeed.asset.source,'files');assert.equal(sharedFeed.asset.name,'lamp-new.png');
    assert.equal(sharedFeed.asset.path,undefined);
    const status=async()=>(await owner.call('chat.feed',{roomId})).messages.find(m=>m.id===shared.id).receipt;
    const acknowledge=(who,state)=>who.call('chat.receipts',{state,messageIds:[shared.id]});
    assert.equal(await status(),'sent');
    await acknowledge(owner,'read');await acknowledge(outsider,'delivered');await acknowledge(other,'read');
    assert.equal(await status(),'sent','own, non-member and other-tenant acknowledgements have no effect');
    await acknowledge(member,'delivered');assert.equal(await status(),'delivered');
    await acknowledge(member,'read');await acknowledge(member,'delivered');assert.equal(await status(),'read');
    assert.throws(()=>member.call('chat.receipts',{state:'seen',messageIds:[shared.id]}),/INVALID_REQUEST/);
    const searchByName=()=>member.call('chat.feed',{roomId,query:'lamp-NEW'});
    assert.deepEqual((await searchByName()).messages.map(m=>m.id),[shared.id],'find an authorized My Files drawing by its name');
    const readShared={roomId,messageId:shared.id};
    assert.match((await member.call('chat.asset',readShared)).url,/files/);
    await access(outsider.call('chat.asset',readShared));
    await access(member.call('chat.forward',{roomId,sourceRoomId:roomId,messageId:shared.id,requestId:uu()}));
    await owner.call('files.archive',{ids:[file.id],archived:true});
    await access(member.call('chat.asset',readShared));
    assert.deepEqual((await searchByName()).messages,[],'archived drawings leave filename search');
    assert.equal((await member.call('chat.feed',{roomId})).messages.find(m=>m.id===shared.id).asset,null);
    const upload={...blob(),roomId};const {asset}=await member.call('chat.upload',upload);
    const first={roomId,text:'Photo @owner',assetId:asset.id,requestId:uu()};
    const {id}=await member.call('chat.send',first);assert.equal((await member.call('chat.send',first)).id,id);
    await assert.rejects(member.call('chat.send',{...first,text:'changed'}),/IDEMPOTENCY_MISMATCH/);
    const mention={roomId,text:'@owner please confirm',mentionIds:[owner.userId],requestId:uu()};
    const ping=await member.call('chat.send',mention);
    assert.deepEqual((await owner.call('chat.feed',{roomId})).messages.find(m=>m.id===ping.id).mentions,[owner.userId]);
    for(const invalid of [{mentionIds:[outsider.userId]}, {mentionIds:[other.userId]}, {text:'No handle in the text'}])
      await assert.rejects(member.call('chat.send',{...mention,...invalid,requestId:uu()}),/INVALID_MENTION/);
    assert((await owner.call('chat.feed',{roomId,mentioned:true})).messages.some(m=>m.id===id));
    await access(outsider.call('chat.asset',{roomId,messageId:id}));
    assert.match((await owner.call('chat.asset',{roomId,messageId:id})).url,/\/60\/chat/);
    const notifications=await db.query('select recipient_id from wow_collab.chat_notifications where message_id=$1',[id]);assert.deepEqual(notifications.rows,[{recipient_id:owner.userId}]);
    await owner.call('chat.read',{roomId,messageId:id});assert.equal((await member.call('chat.info',{roomId,messageId:id})).readers[0].name,'owner');
    await owner.call('chat.react',{roomId,messageId:id,emoji:'❤️'});await owner.call('chat.star',{roomId,messageId:id,active:true});
    assert.equal((await owner.call('chat.feed',{roomId,starred:true})).messages[0].reactions['❤️'],1);
    assert.equal((await member.call('chat.feed',{roomId,starred:true})).messages.length,0);
    await member.call('chat.edit',{roomId,messageId:id,text:'Edited photo'});await access(owner.call('chat.edit',{roomId,messageId:id,text:'no'}));
    const {id:reply}=await owner.call('chat.send',{roomId,replyId:id,text:'Thanks',requestId:uu()});
    await member.call('chat.typing',{roomId,typing:true});assert.equal((await owner.call('chat.feed',{roomId})).typing[0].id,member.userId);
    await member.call('chat.prefs',{roomId,wallpaper:'plain',markWallpaper:'night'});
    assert.equal((await member.call('chat.feed',{roomId})).prefs.markWallpaper,'night');
    assert.equal((await owner.call('chat.feed',{roomId})).prefs.markWallpaper,'off');
    await member.call('chat.prefs',{roomId,wallpaper:'warm'});assert.equal((await member.call('chat.feed',{roomId})).prefs.markWallpaper,'off','legacy changes also clear the Mark pattern');
    const initialPrefs=(await member.call('chat.feed',{roomId})).prefs;
    assert.equal(initialPrefs.followUp,'none');assert.equal(initialPrefs.draftRevision,'0');
    await member.call('chat.prefs',{roomId,followUp:'measurements',userId:owner.userId});
    assert.equal((await member.call('chat.rooms')).rooms.find(r=>r.id===roomId).followUp,'measurements');
    assert.equal((await owner.call('chat.feed',{roomId})).prefs.followUp,'none');
    await access(outsider.call('chat.prefs',{roomId,followUp:'delivery'}));
    assert.throws(()=>member.call('chat.prefs',{roomId,followUp:'arbitrary'}),/INVALID_REQUEST/);
    const autosave=(text,revision)=>member.call('chat.draft',{roomId,text,draftRevision:revision});
    const taggedDraft=await member.call('chat.draft',{roomId,text:'@owner partial',mentionIds:[owner.userId],draftRevision:initialPrefs.draftRevision});
    assert.deepEqual((await member.call('chat.feed',{roomId})).prefs.draftMentions,[{id:owner.userId,username:'owner'}]);
    assert.deepEqual((await owner.call('chat.feed',{roomId})).prefs.draftMentions,[]);
    const saved=await autosave('partial',taggedDraft.draftRevision);
    assert.equal(saved.saved,true);
    const posted={roomId,text:'partial completed',draftRevision:saved.draftRevision,requestId:uu()};
    await member.call('chat.send',posted);
    const cleared=(await member.call('chat.feed',{roomId})).prefs;
    assert.equal(cleared.draft,'','posting the finished message clears its matching earlier autosave');
    const stale=await autosave('old device',saved.draftRevision);assert.equal(stale.saved,false);
    const nextDevice=await autosave('different device draft',cleared.draftRevision);
    assert.equal(nextDevice.saved,true);
    await member.call('chat.send',posted);
    await member.call('chat.send',{roomId,text:'different device draft',draftRevision:saved.draftRevision,requestId:uu()});
    assert.equal((await member.call('chat.feed',{roomId})).prefs.draft,'different device draft','replay and another device with an obsolete version preserve the newer draft even with identical text');
    const guard={roomId,draftRevision:nextDevice.draftRevision,draftWriteId:uu()};
    assert.equal((await member.call('chat.draft',{...guard,text:'partial local draft'})).saved,true);
    const handoffSend={...guard,text:'completed local message',requestId:uu()};
    await member.call('chat.send',handoffSend);
    const afterGuard=(await member.call('chat.feed',{roomId})).prefs;
    assert.equal(afterGuard.draft,'','the matching in-flight save may finish first');
    const race={roomId,draftRevision:afterGuard.draftRevision,draftWriteId:uu()};
    await member.call('chat.send',{...race,text:'send arrives first',requestId:uu()});
    assert.equal((await member.call('chat.draft',{...race,text:'must stay cleared'})).saved,false);
    const otherWrite={roomId,draftRevision:(await member.call('chat.feed',{roomId})).prefs.draftRevision,draftWriteId:uu(),text:'identical text'};
    await member.call('chat.draft',otherWrite);
    await member.call('chat.send',{...otherWrite,draftWriteId:uu(),requestId:uu()});
    await member.call('chat.send',handoffSend);
    assert.equal((await member.call('chat.feed',{roomId})).prefs.draft,otherWrite.text,'a different writer and an old receipt both preserve the next draft');
    await member.call('chat.draft',{roomId,text:'private draft'});assert.equal((await owner.call('chat.feed',{roomId})).prefs.draft,'');
    const hidden=await owner.call('chat.send',{roomId,text:'Hide this',requestId:uu()});
    const previousFeed=await member.call('chat.feed',{roomId});await member.call('chat.hide',{roomId,messageId:hidden.id});
    const hiddenDelta=await member.call('chat.feed',{roomId,_known:previousFeed._deltaState});assert(hiddenDelta._delta.removed.includes(hidden.id));
    await access(member.call('chat.info',{roomId,messageId:hidden.id}));
    assert((await owner.call('chat.feed',{roomId})).messages.some(m=>m.id===hidden.id));
    const withFile={...blob(),roomId,text:'Photo for @owner',mentionTargets:[{id:owner.userId,username:'owner'}]};
    const firstFile=await member.call('chat.sendFile',withFile);assert.equal((await member.call('chat.sendFile',withFile)).id,firstFile.id);
    assert.deepEqual((await owner.call('chat.feed',{roomId})).messages.find(m=>m.id===firstFile.id).mentions,[owner.userId]);
    await db.query("update wow_collab.messages set created_at=now()-interval '2 hours' where id=$1",[firstFile.id]);
    await access(member.call('chat.edit',{roomId,messageId:firstFile.id,text:'late'}));await access(member.call('chat.delete',{roomId,messageId:firstFile.id}));
    await owner.call('chat.delete',{roomId,messageId:firstFile.id});
    const dm=(await member.call('chat.rooms')).rooms.find(r=>r.kind==='direct').id;
    await access(outsider.call('chat.forward',{roomId:(await outsider.call('chat.direct',{targetId:owner.userId})).roomId,sourceRoomId:roomId,messageId:id,requestId:uu()}));
    const {id:forwarded}=await member.call('chat.forward',{roomId:dm,sourceRoomId:roomId,messageId:id,requestId:uu()});assert.match((await owner.call('chat.asset',{roomId:dm,messageId:forwarded})).url,/chat/);
    await access(member.call('chat.send',{roomId:dm,replyId:reply,text:'Cross-room reply',requestId:uu()}));
    const allowed=async mid=>(await db.query('select public.wow_chat_push_allowed($1,$2,$3,$4) as allowed',[w,member.userId,roomId,mid])).rows[0].allowed;
    assert.equal(await allowed(reply),true);await member.call('chat.prefs',{roomId,muted:true});assert.equal(await allowed(reply),false);
    const quiet=await owner.call('chat.send',{roomId,text:'quiet',requestId:uu()});assert.equal((await db.query('select count(*)::integer n from wow_collab.chat_notifications where message_id=$1',[quiet.id])).rows[0].n,0);
    await owner.call('chat.prefs',{roomId,disappearing:'24h'});const {id:expired}=await owner.call('chat.send',{roomId,text:'Temporary',requestId:uu()});
    await db.query("update wow_collab.messages set expires_at=now()-interval '1 second' where id=$1",[expired]);
    assert.equal((await member.call('chat.feed',{roomId,query:'Temporary'})).messages.length,0);
    await access(member.call('chat.info',{roomId,messageId:expired}));await member.call('chat.clear',{roomId});
    assert.equal((await member.call('chat.feed',{roomId})).messages.length,0);await access(member.call('chat.asset',{roomId,messageId:id}));
    await owner.call('chat.member',{roomId,targetId:member.userId,operation:'ban'});
    await access(member.call('chat.feed',{roomId}));await access(member.call('chat.asset',{roomId,messageId:id}));
    await member.call('chat.init');assert(!(await member.call('chat.rooms')).rooms.some(r=>r.id===roomId));
    await access(member.call('chat.feed',{roomId,_known:previousFeed._deltaState}));
    await owner.call('chat.member',{roomId,targetId:member.userId,operation:'unban'});assert((await member.call('chat.rooms')).rooms.some(r=>r.id===roomId));
    await owner.call('chat.room.delete',{roomId});await access(owner.call('chat.feed',{roomId}));
    const noRights=await db.query("select has_function_privilege('anon','public.wow_files_service(text,jsonb)','execute') f,has_function_privilege('authenticated','public.wow_chat_service(text,jsonb)','execute') c,has_table_privilege('anon','wow_collab.messages','select') m");
    assert.deepEqual(noRights.rows[0],{f:false,c:false,m:false});
    await owner.call('files.delete',{ids:[file.id]});await access(owner.call('files.open',{fileId:file.id}));assert(![...paths.keys()].some(k=>k.startsWith('files/')));
    await db.query("update public.wow_accounts set permissions=ARRAY['chat.view'] where id=$1",[member.userId]);
    await assert.rejects(member.call('chat.rooms'),/SESSION_REVOKED/);
  }catch(e){throw new Error([e.message,e.where,e.internalQuery,e.stack].filter(Boolean).join('\n'));}
  finally{await db.close();}
});

test('full release keeps exact picked handles and lets authorized managers retire ineligible memberships',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const read=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  const handoff='modules/chat-draft-handoff.sql',upgrades=['modules/chat-business.sql','modules/chat-production.sql'];
  const manifest=JSON.parse(await read('release.json'));
  // Exercise the historical upgrade twice before applying the later quota replacement.
  const capacity='modules/chat-capacity-767.sql';
  for(const path of manifest.migrations.slice(1).filter(path=>path!==capacity&&!upgrades.includes(path)&&path!==handoff))await db.exec(await read(path));
  for(let pass=0;pass<2;pass++)for(const path of upgrades)await db.exec(await read(path));
  await db.exec(await read(handoff));
  await db.exec(await read(capacity));
  const query=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const [installed]=await query(`select
    pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure) like '%wow_storage_company.object_present(wow_collab.asset_path(b))%' storage,
    pg_get_functiondef('wow_notify.payload(text,text,uuid,uuid)'::regprocedure) like '%wow_workflow.push_payload(p_source::uuid,p_workspace,p_recipient)%' workflow,
    has_function_privilege('service_role','public.wow_chat_service(text,jsonb)','execute') service,
    has_function_privilege('anon','public.wow_chat_service(text,jsonb)','execute') anon,
    has_function_privilege('authenticated','wow_collab.message_mentions(wow_collab.rooms,uuid,text,jsonb)','execute') helper`);
  assert.deepEqual(installed,{storage:true,workflow:true,service:true,anon:false,helper:false});
  const moduleRpc=async(fn,action,data)=>(await query('select public.'+fn+'($1,$2::jsonb) result',[action,JSON.stringify(data)]))[0].result;
  const actions=createChatActions({moduleRpc,storage:{}});
  const workspace=randomUUID(),elsewhere=randomUUID();
  await query("insert into public.wow_workspaces(id,name) values($1,'Joinery'),($2,'Another shop')",[workspace,elsewhere]);
  async function account(username,role='custom',wid=workspace){
    const actor={userId:randomUUID(),sessionId:randomUUID()};
    await query('insert into auth.users(id) values($1)',[actor.userId]);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',[actor.sessionId,actor.userId]);
    await query(`insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions)
      values($1,$2,$3,$4,$4,$5,array['chat.view','chat.edit','manufacturing.view'])`,
      [actor.userId,wid,actor.userId+'@example.invalid',username,role]);
    await query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[actor.sessionId,actor.userId]);
    return {id:actor.userId,call:(action,body={})=>actions['chat.'+action]({actor,body})};
  }
  const owner=await account('owner','owner'),moderator=await account('supervisor'),sender=await account('sender');
  const worker=await account('bench'),colleague=await account('colleague'),external=await account('other','owner',elsewhere);
  const {roomId}=await owner.call('group',{name:'Workshop',groupType:'manufacturing',members:[moderator.id,sender.id,worker.id,colleague.id]});
  const member=(caller,targetId,operation)=>caller.call('member',{roomId,targetId,operation});
  const roster=async(caller,id)=>(await caller.call('members',{roomId})).members.find(m=>m.id===id);
  const denied=p=>assert.rejects(p,/ACCESS_DENIED/);
  await member(owner,moderator.id,'promote');

  const picked={roomId,text:'@bench and @colleague',mentionIds:[worker.id],mentionTargets:[{id:worker.id,username:'bench'}]};
  const posted={...picked,requestId:randomUUID()},initial=await sender.call('send',posted);
  const tagged=await sender.call('draft',picked);assert.equal(tagged.saved,true);
  assert.deepEqual((await sender.call('feed',{roomId})).prefs.draftMentions,picked.mentionTargets);
  // Both recipients are still current and both body tokens still match. Only their association has changed.
  await query("update public.wow_accounts set username='old-bench' where id=$1",[worker.id]);
  await query("update public.wow_accounts set username='bench' where id=$1",[colleague.id]);
  await query("update public.wow_accounts set username='colleague' where id=$1",[worker.id]);
  for(const [action,fields] of [['send',{requestId:randomUUID()}],['edit',{messageId:initial.id}],['draft',{}]])
    await assert.rejects(sender.call(action,{...picked,...fields}),/INVALID_MENTION/);
  assert.deepEqual(await sender.call('send',posted),initial,'a lost acknowledgment for an existing send does not generate new mentions');
  const corrected={...picked,mentionTargets:[{id:worker.id,username:'colleague'}]};
  await sender.call('edit',{...corrected,messageId:initial.id});
  assert.deepEqual((await sender.call('feed',{roomId})).messages.find(m=>m.id===initial.id).mentions.sort(),[worker.id,colleague.id].sort());
  const plain=await sender.call('send',{roomId,text:'@bench',requestId:randomUUID()});
  assert.deepEqual((await sender.call('feed',{roomId})).messages.find(m=>m.id===plain.id).mentions,[colleague.id]);
  await query("update public.wow_accounts set username='bench@shop' where id=$1",[colleague.id]);
  await sender.call('draft',{roomId,text:'Ask @bench@shop',mentionTargets:[{id:colleague.id,username:'bench@shop'}]});
  assert.deepEqual((await sender.call('feed',{roomId})).prefs.draftMentions,[{id:colleague.id,username:'bench@shop'}]);
  const address=await sender.call('send',{roomId,text:'mail@bench@shop',requestId:randomUUID()});
  assert.deepEqual((await sender.call('feed',{roomId})).messages.find(m=>m.id===address.id).mentions,[]);

  const productionVisible=async()=>(await owner.call('rooms')).rooms.find(r=>r.id===roomId).productionAllowed;
  assert.equal(await productionVisible(),true);
  await query("update public.wow_accounts set permissions=array['manufacturing.view'] where id=$1",[worker.id]);
  assert.equal(await productionVisible(),false);
  assert.deepEqual(await roster(moderator,worker.id),{id:worker.id,name:'bench',role:'member',state:'active',eligible:false});
  assert.equal(await roster(sender,worker.id),undefined);
  await denied(member(sender,worker.id,'remove'));await denied(member(owner,worker.id,'promote'));
  await denied(member(moderator,owner.id,'remove'));await denied(member(owner,owner.id,'ban'));
  await denied(member(owner,external.id,'remove'));
  await member(moderator,worker.id,'ban');await denied(member(owner,worker.id,'unban'));await denied(member(owner,worker.id,'add'));
  assert.equal(await productionVisible(),true);
  assert.equal((await sender.call('feed',{roomId})).messages.at(-1).text,'');
  await query("update public.wow_accounts set status='suspended' where id=$1",[moderator.id]);
  assert.equal(await productionVisible(),false);
  assert.deepEqual(await roster(owner,moderator.id),{id:moderator.id,name:'supervisor',role:'moderator',state:'active',eligible:false});
  await member(owner,moderator.id,'remove');assert.equal(await productionVisible(),true);
});

test('Edge rejects mixed production transfers before a send, upload or forward',async()=>{
  let calls=0;const actions=createChatActions({moduleRpc:async()=>{calls++;},storage:{put:async()=>{calls++;}}});
  const actor={userId:randomUUID(),sessionId:randomUUID()},ref={invoiceId:4,ticketId:'workshop'};
  for(const [action,extra] of [['send',{assetId:null}],['send',{fileId:null}],['send',{productionRef:null}],['sendFile',{}],['forward',{}]]){
    const body={roomId:randomUUID(),requestId:randomUUID(),messageId:'1',sourceRoomId:randomUUID(),productionRef:ref,...extra};
    await assert.rejects(async()=>actions['chat.'+action]({actor,body}),/INVALID_REQUEST/);
  }
  assert.equal(calls,0);
});
