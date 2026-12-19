import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import Workshop from '../manufacturing-core.js';

const read=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const readRef={invoiceId:7,ticketId:'work-7'};
const secret=/PRICE_SENTINEL|CUSTOMER_SENTINEL|NOTE_SENTINEL|contact@fixture|776655/;
const staffRights=['chat.view','chat.edit','manufacturing.view'];
function invoice(id=7,ticketId='work-7',number='BENCH-07'){
  const row=Workshop.merge({id,invNo:number,companyName:'CUSTOMER_SENTINEL',email:'contact@fixture.invalid',price:776655,
    items:['Oak desk','Reading chair','Bookcase'].map((name,i)=>({name,qty:i+1,unitPrice:'PRICE_SENTINEL'}))},
    {id,kind:'create',ticketId,at:'2026-02-01T14:00:00Z'});
  row.manufacturingTicket.lines.forEach((line,i)=>Object.assign(line,{status:['completed','in_progress','pending'][i],note:'NOTE_SENTINEL'}));
  return row;
}
test('release schema rechecks live manufacturing participants, typed tickets and per-line state on every disclosure',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const manifest=JSON.parse(await read('release.json'));
  // Exercise the historical upgrade twice before applying the later quota replacement.
  const capacity='modules/chat-capacity-767.sql';
  for(const name of manifest.migrations.slice(1).filter(p=>p!==capacity&&!['modules/chat-business.sql','modules/chat-production.sql','modules/chat-draft-handoff.sql'].includes(p)))await db.exec(await read(name));
  await db.exec(await read('modules/chat-business.sql'));
  const migration=await read('modules/chat-production.sql');await db.exec(migration);await db.exec(migration);
  await db.exec(await read('modules/chat-draft-handoff.sql'));
  await db.exec(await read(capacity));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const rpc=async(fn,action,data)=>(await q('select public.'+fn+'($1,$2::jsonb) as result',[action,JSON.stringify(data)]))[0].result;
  const wid=uuid(),other=uuid();await q("insert into public.wow_workspaces(id,name) values($1,'Test shop'),($2,'Other test shop')",[wid,other]);
  async function actor(name,role='custom',permissions=staffRights,workspace=wid){
    const userId=uuid(),sessionId=uuid();await q('insert into auth.users(id) values ($1)',[userId]);
    await q('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await q('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,name+'@fixture.invalid',name,role,permissions]);
    await q('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const run=(name,action,data)=>rpc(name,action,{...data,userId,sessionId});
    return {userId,sessionId,chat:(action,data={})=>run('wow_chat_service',action,data),prod:(action,data)=>run('wow_chat_service','production.'+action,data)};
  }
  const owner=await actor('owner','owner'),worker=await actor('worker'),reader=await actor('reader','custom',['chat.view','manufacturing.view']),
    clerk=await actor('clerk','sales',['chat.view','chat.edit']),customer=await actor('customer','customer',['chat.view','chat.edit']),outsider=await actor('outsider','owner',[],other);
  const save=async(row)=>q("insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'invoices',$2,$3,1,$4) on conflict(workspace_id,store,record_id) do update set payload=excluded.payload,deleted_at=null,revision=wow_records.revision+1",[wid,JSON.stringify(row.id),JSON.stringify(row),owner.userId]);
  const data=invoice();await save(data);await save(invoice('7','other-ticket','STRING-07'));
  const bad=invoice(8,'duplicate-lines','DUPLICATE');bad.manufacturingTicket.lines[1].id='line-1';await save(bad);
  await save({id:9,invNo:'GALLERY-ONLY',status:'completed',items:[{qty:1}]});
  const deny=p=>assert.rejects(p,/ACCESS_DENIED|INVALID_REQUEST|UNAVAILABLE/);
  // Reinstalling the production module last must not undo per-person accounting restrictions.
  const productionAccess=async()=> (await q('select wow_collab.production_staff(a,$2) as ok from public.wow_accounts a where a.id=$1',[worker.userId,wid]))[0].ok;
  assert.equal(await productionAccess(),true);
  await q("insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,changed_by) values($1,$2,array['accounting'],$3)",[wid,worker.userId,owner.userId]);
  assert.equal(await productionAccess(),false);
  await q('delete from wow_apps.member_limits where workspace_id=$1 and account_id=$2',[wid,worker.userId]);
  assert.equal(await productionAccess(),true);
  const group={name:'Workshop',description:'',emoji:'',members:[worker.userId,reader.userId]};
  const {roomId}=await owner.chat('group',{...group,groupType:'manufacturing'});
  const general=(await owner.chat('group',group)).roomId;
  const dm=(await owner.chat('direct',{targetId:worker.userId})).roomId;
  const customerDm=(await owner.chat('direct',{targetId:customer.userId})).roomId;
  await deny(worker.chat('group',{...group,groupType:'manufacturing'}));
  await deny(owner.chat('group',{...group,members:[clerk.userId],groupType:'manufacturing'}));
  await deny(worker.chat('room.update',{roomId,...group,groupType:'general'}));
  for(const [user,r] of [[owner,general],[owner,customerDm],[customer,customerDm],[clerk,roomId],[outsider,roomId]])await deny(user.prod('orders',{roomId:r}));
  assert.equal((await owner.chat('rooms')).rooms.find(r=>r.id===general).groupType,'general');
  assert.equal((await owner.chat('rooms')).rooms.find(r=>r.id===dm).productionAllowed,true);
  const list=await worker.prod('orders',{roomId});assert.deepEqual(list.orders.map(x=>x.number).sort(),['BENCH-07','STRING-07']);assert.doesNotMatch(JSON.stringify(list),secret);
  const payload={roomId,productionRef:readRef,requestId:uuid(),text:''};
  await deny(reader.chat('send',payload));await deny(worker.chat('send',{...payload,productionRef:{...readRef,price:776655}}));
  await deny(worker.chat('send',{...payload,productionRef:{...readRef,invoiceId:'7'}}));
  await assert.rejects(worker.chat('send',{...payload,productionRef:{...readRef,lineId:'missing'}}),/INVALID_PRODUCTION_UNAVAILABLE/);
  await deny(worker.chat('send',{...payload,fileId:uuid()}));await deny(worker.chat('send',{...payload,assetId:uuid()}));
  const detail=await worker.prod('order',{roomId,ref:{...readRef,lineId:'line-2'}});
  assert.deepEqual(detail,{available:true,scope:'line',number:'BENCH-07',lines:[{id:'line-2',model:'Reading chair',qty:2,status:'in_progress'}]});
  await deny(worker.chat('send',{...payload,roomId:general}));await deny(owner.chat('send',{...payload,roomId:customerDm}));
  const {id}=await worker.chat('send',payload);assert.deepEqual(await worker.chat('send',payload),{id});
  await assert.rejects(worker.chat('send',{...payload,productionRef:{...readRef,lineId:'line-2'}}),/IDEMPOTENCY_MISMATCH/);
  const getCard=async(id,person=reader)=>(await person.chat('feed',{roomId})).messages.find(m=>m.id===id);
  const card=await getCard(id);
  const expected={available:true,scope:'order',number:'BENCH-07',lines:[{model:'Oak desk',qty:1,status:'completed'},{model:'Reading chair',qty:2,status:'in_progress'},{model:'Bookcase',qty:3,status:'pending'}]};
  assert.deepEqual(card.production,expected);assert.doesNotMatch(JSON.stringify(card),secret);
  const one=await owner.chat('send',{...payload,productionRef:{...readRef,lineId:'line-2'},requestId:uuid()});
  assert.deepEqual((await getCard(one.id)).production.lines,[expected.lines[1]]);
  const reply=await worker.chat('send',{roomId,messageId:one.id,text:'Ready to review',requestId:uuid()});
  assert.doesNotMatch(JSON.stringify((await getCard(reply.id)).reply),/BENCH-07|Reading chair|work-7/);
  const rooms=await reader.chat('rooms');assert.doesNotMatch(JSON.stringify(rooms),/BENCH-07|work-7/);
  assert.deepEqual((await reader.chat('feed',{roomId,query:'BENCH-07'})).messages,[]);
  await deny(owner.chat('forward',{roomId:dm,sourceRoomId:roomId,messageId:one.id,requestId:uuid()}));
  const ref=(await q('select production_ref from wow_collab.messages where id=$1',[id]))[0].production_ref;assert.deepEqual(ref,readRef);
  data.manufacturingTicket.lines[1].status='completed';await save(data);
  assert.equal((await getCard(one.id)).production.lines[0].status,'completed');
  const [push]=await q("select wow_notify.payload('chat',$1,$2,$3) as v",[id,wid,reader.userId]);
  assert.equal(push.v.messageId,id);assert.doesNotMatch(JSON.stringify(push),/BENCH-07|Reading chair|work-7|PRICE_SENTINEL/);
  const caption={...payload,requestId:uuid(),text:'@reader https://example.invalid/private-caption'};
  const posted=await worker.chat('send',caption);
  assert.deepEqual((await getCard(posted.id)).mentions,[reader.userId]);
  assert.equal((await reader.chat('rooms')).rooms.find(r=>r.id===roomId).last.mentionedMe,true);
  for(const variant of [
    ...['deleted','isDeleted','canceled','cancelled','voided'].map(flag=>({...data,[flag]:true})),
    ...['DRAFT','Void','CANCELED','Cancelled'].map(status=>({...data,status})),
    {...data,archived:true},
    {...data,manufacturingTicket:{...data.manufacturingTicket,lines:[{...data.manufacturingTicket.lines[0],history:[{status:'made-up',note:''}]}]}},
    {...data,manufacturingTicket:{...data.manufacturingTicket,lines:[{...data.manufacturingTicket.lines[0],item:{...data.manufacturingTicket.lines[0].item,dimPieces:null}}]}},

    {...data,manufacturingTicket:{...data.manufacturingTicket,id:'replacement'}},
    {...data,manufacturingTicket:{...data.manufacturingTicket,invoiceId:'7'}},
    {...data,manufacturingTicket:{...data.manufacturingTicket,lines:[data.manufacturingTicket.lines[0],data.manufacturingTicket.lines[0]]}},
    {...data,manufacturingTicket:{...data.manufacturingTicket,lines:[{...data.manufacturingTicket.lines[0],status:'unknown'}]}},
    {...data,manufacturingTicket:{...data.manufacturingTicket,lines:[{...data.manufacturingTicket.lines[0],item:{name:'Invalid',qty:-1}}]}}
  ]){
    await save(variant);const hidden=await getCard(posted.id);
    assert.deepEqual(hidden.production,{available:false});assert.equal(hidden.text,'');assert.deepEqual(hidden.mentions,[]);
    assert(!(await worker.prod('orders',{roomId})).orders.some(row=>row.ref.invoiceId===7&&row.ref.ticketId===readRef.ticketId));
    await deny(worker.prod('order',{roomId,ref:readRef}));
    await deny(worker.chat('send',{...caption,requestId:uuid()}));
    assert.deepEqual(await worker.chat('send',caption),posted);
    await assert.rejects(worker.chat('send',{...caption,text:'Changed intent'}),/IDEMPOTENCY_MISMATCH/);
    for(const filter of [{kind:'links'},{mentioned:true}])assert(!(await reader.chat('feed',{roomId,...filter})).messages.some(row=>row.id===posted.id));
    const last=(await reader.chat('rooms')).rooms.find(r=>r.id===roomId).last;assert.equal(last.incoming,false);assert.equal(last.mentionedMe,false);
    assert.equal((await q("select wow_notify.payload('chat',$1,$2,$3) v",[posted.id,wid,reader.userId]))[0].v,null);
  }
  await save(data);await q("update public.wow_records set deleted_at=now(),payload=null where workspace_id=$1 and store='invoices' and record_id='7'::jsonb",[wid]);assert.deepEqual((await getCard(id)).production,{available:false});
  await save(data);await owner.chat('room.update',{roomId,...group,groupType:'general'});assert.deepEqual((await getCard(id)).production,{available:false});
  await owner.chat('room.update',{roomId,...group,groupType:'manufacturing'});
  await deny(owner.chat('member',{roomId,targetId:clerk.userId,operation:'add'}));
  const previousStaff=await actor('former-staff');
  await owner.chat('member',{roomId,targetId:previousStaff.userId,operation:'add'});
  await q("update public.wow_accounts set permissions=ARRAY['chat.view','chat.edit'] where id=$1",[previousStaff.userId]);
  await deny(owner.chat('member',{roomId,targetId:previousStaff.userId,operation:'promote'}));
  await owner.chat('member',{roomId,targetId:previousStaff.userId,operation:'remove'});
  const gone=await owner.chat('send',{...payload,requestId:uuid()});
  await owner.chat('delete',{roomId,messageId:gone.id});
  assert.equal((await q('select production_ref from wow_collab.messages where id=$1',[gone.id]))[0].production_ref,null);
  await q("update public.wow_accounts set permissions=ARRAY['chat.view','manufacturing.view'] where id=$1",[worker.userId]);
  assert.deepEqual((await getCard(id)).production,{available:false});
  assert.equal((await q("select public.wow_chat_push_allowed($1,$2,$3,$4) ok",[wid,reader.userId,roomId,id]))[0].ok,false);
  assert.equal((await getCard(one.id)).production.available,true);
  await q("update public.wow_accounts set role='customer',permissions=ARRAY['chat.view','chat.edit'] where id=$1",[worker.userId]);assert.deepEqual((await getCard(id)).production,{available:false});await deny(owner.prod('orders',{roomId:dm}));
  await q("update public.wow_accounts set role='custom',permissions=ARRAY['chat.view','chat.edit','manufacturing.view'] where id=$1",[worker.userId]);
  await owner.chat('member',{roomId,targetId:worker.userId,operation:'remove'});
  assert.deepEqual((await getCard(id)).production,{available:false});
  await q("update public.wow_sessions set closed_at=now() where session_id=$1",[reader.sessionId]);await assert.rejects(reader.prod('orders',{roomId}),/SESSION_REVOKED/);
  for(const role of ['anon','authenticated']){
    const [perm]=await q("select has_function_privilege($1,'public.wow_chat_service(text,jsonb)','EXECUTE') api,has_function_privilege($1,'wow_collab.production_card(uuid,uuid,uuid,jsonb)','EXECUTE') card,has_table_privilege($1,'wow_collab.messages','SELECT') msg",[role]);assert.deepEqual(perm,{api:false,card:false,msg:false});
  }
  assert.match((await q("select pg_get_functiondef('public.wow_chat_service(text,jsonb)'::regprocedure) src"))[0].src,/wow_storage_company.object_present/);
});

test('Edge preserves typed source identity, rejects snapshots, and uses existing verified RPC context',async()=>{
  const {normalizeProductionRef,createProductionActions}=await import('../supabase/functions/wow-cloud/modules/chat-production.mjs');
  const a={invoiceId:'7',ticketId:'work-7',lineId:'line-1'};
  assert.deepEqual(normalizeProductionRef(a),a);assert.deepEqual(normalizeProductionRef(readRef),readRef);
  for(const invalid of [{...a,price:1},{...a,invoiceId:7.3},{...a,lineId:''},{...a,ticketId:null},null,{}])assert.throws(()=>normalizeProductionRef(invalid),/INVALID_REQUEST/);
  const actor={userId:uuid(),sessionId:uuid()},roomId=uuid();
  const actions=createProductionActions({moduleRpc:async(fn,action,data)=>({fn,action,data})});
  const result=await actions['chat.production.order']({actor,body:{roomId,ref:a,userId:uuid(),price:123}});
  assert.deepEqual(result,{fn:'wow_chat_service',action:'production.order',data:{roomId,...actor,ref:a}});
});
