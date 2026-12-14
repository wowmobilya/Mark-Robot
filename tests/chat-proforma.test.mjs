import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=f=>readFile(new URL('../supabase/'+f,import.meta.url),'utf8');
const migration='modules/chat-proforma.sql',upgrade='modules/chat-proforma-v2.sql';
const sha=value=>createHash('sha256').update(value).digest('hex');

test('WOW CHAT pro formas enforce live grants and versioned item progress without editing the ledger',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const manifest=JSON.parse(await read('release.json'));
  for(const f of manifest.migrations.slice(1).filter(f=>f!==migration&&f!==upgrade))await db.exec(await read(f));
  const sql=await read(migration);await db.exec(sql);await db.exec(sql);
  const q=async(sql,params=[])=>(await db.query(sql,params)).rows;
  const wid=uuid(),other=uuid();
  await q("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",[wid,other]);
  const staff=['chat.view','manufacturing.view','manufacturing.edit','invoices.view'];
  async function actor(name,permissions=staff,role='custom',workspace=wid){
    const userId=uuid(),sessionId=uuid();
    await q('insert into auth.users(id) values ($1)',[userId]);
    await q('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await q('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,name+'@fixture.invalid',name,role,permissions]);
    await q('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const rpc=async(action,data={})=>(await q('select public.wow_chat_proforma_service($1,$2::jsonb) result',
      [action,JSON.stringify({...data,userId,sessionId})]))[0].result;
    return Object.assign(rpc,{id:userId,sessionId});
  }
  const owner=await actor('owner',[],'owner'),worker=await actor('worker',staff.slice(0,3)),
    reader=await actor('reader',['chat.view','invoices.view']),manager=await actor('manager'),
    outsider=await actor('outsider',[],'owner',other),otherUser=await actor('foreign',staff,'custom',other),
    customer=await actor('customer',['chat.view','chat.edit'],'customer'),limited=await actor('limited',['chat.view']);
  const put=async(store,payload,workspace=wid,author=owner.id)=>q(
    'insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,$2,$3,$4,1,$5)',
    [workspace,store,JSON.stringify(payload.id),JSON.stringify(payload),author]);
  const seed={id:7,invNo:'PF-007',loadDate:'2026-12-21',companyName:'BUYER_PRIVATE',grandTotal:99429.75,
    items:[{name:'TABLE',qty:4,color:'OAK',dimPieces:[{l:110,w:60,h:75}],priceUSD:99312.25,totalUSD:397249,
      image:'wfmedia:oak',note:'PRIVATE_MEMO',unitPrice:'PRICE_SECRET',productSnapshot:{priceUSD:99111}},
      {name:'CHAIR',qty:'2',productId:'p2',dimensions:'40 × 60',color:'White',priceUSD:99314.5,totalUSD:198629},
      {name:'CHAIR',qty:2,dimensions:'40 × 60',color:'White',image:'https://example.invalid/untrusted',productSnapshot:{priceUSD:99111,totalUSD:198222},dimPieces:[{l:{priceUSD:99111}}]}]};
  await put('invoices',seed);
  await put('invoices',{...seed,id:'7',invNo:'PF-008',loadDate:'2026-12-25'});
  await put('invoices',{...seed,invNo:'OTHER-7',items:[{name:'FOREIGN ITEM',qty:1}]},other,outsider.id);
  for(const [i,patch] of [{archived:true},{cancelled:true},{status:'draft'},{delivered:true},{items:[]},{items:[{qty:'0',name:'A'}]},{shipped:true},{shippedAt:'2026-01-01'},{kind:'returned'},{status:'invalid'},
    {items:[{name:{priceUSD:123},qty:1}]},{items:[{name:'A',qty:2147483648}]},{items:[{name:'A',qty:1.5}]}].entries())
    await put('invoices',{...seed,...patch,id:i+10,invNo:'HIDDEN-'+i});
  const path=wid+'/'+sha(JSON.stringify('oak'))+'/'+sha('example')+'.jpg';
  await put('media',{id:'oak',kind:'image',contentType:'image/jpeg',size:420,storagePath:path});
  await put('products',{id:'p2',name:'SECRET_REFERENCE',image:'wfmedia:oak'});
  const link=async(store,id)=>q("insert into public.wow_media_links(workspace_id,media_key,store,record_id) values($1,'oak',$2,$3)",[wid,store,JSON.stringify(id)]);
  const denied=request=>assert.rejects(request,/ACCESS_DENIED/),conflict=request=>assert.rejects(request,/CONFLICT/);
  const list=(who,query='',offset=0)=>who('list',{query,offset}),detail=(who,invoiceId=7)=>who('detail',{invoiceId});
  const grant=(who,edit=false,prices=false)=>({id:who.id,edit,prices});
  const configure=(revision,...grants)=>owner('configure',{revision,grants});
  // Upgrade a live v1 invoice with two previous edits. Only a verified
  // physical match should be carried forward, including its revision.
  const old=(await detail(owner,'7')).lines;
  await owner('set',{invoiceId:'7',key:old[1].key,ready:1,revision:0});
  await owner('set',{invoiceId:'7',key:old[2].key,ready:1,revision:0});
  const saveItems=async(id,lines)=>q("update public.wow_records set payload=jsonb_set(payload,'{items}',$3::jsonb),revision=revision+1 where workspace_id=$1 and store='invoices' and record_id=$2",
    [wid,JSON.stringify(id),JSON.stringify(lines)]);
  // A malformed sibling at migration time must not discard a valid v1 edit.
  await saveItems('7',[seed.items[0],seed.items[1],{...seed.items[2],qty:'bad'}]);
  const sql2=await read(upgrade);await db.exec(sql2);await db.exec(sql2);
  assert.equal((await detail(owner,'7')).review,true);
  await saveItems('7',[seed.items[0],seed.items[1],{...seed.items[2],qty:6}]);
  const migrated=(await detail(owner,'7')).lines;
  assert.deepEqual(migrated.map(l=>[l.ready,l.revision]),[[0,0],[1,1],[0,0]]);
  assert.notEqual(migrated[1].key,old[1].key);
  await conflict(owner('set',{invoiceId:'7',key:old[1].key,ready:0,revision:1}));
  await saveItems('7',seed.items);
  assert.equal((await detail(owner,'7')).lines[2].ready,0,'a mismatched legacy key never revives');
  const before=await owner('settings');
  assert.equal(before.revision,0);
  assert.deepEqual(before.people.map(a=>a.name),['manager','reader','worker']);
  assert.deepEqual(before.people.find(a=>a.id===reader.id),{id:reader.id,name:'reader',canPrice:true,canEdit:false,view:false,edit:false,prices:false});
  await denied(list(worker));await denied(detail(manager));await denied(list(customer));await denied(list(limited));
  await denied(worker('settings'));await denied(worker('configure',{revision:0,grants:[]}));
  for(const bad of [grant(otherUser),grant(customer),grant(limited),grant(worker,true,true),grant(reader,true)])
    await denied(configure(0,bad));
  await denied(configure(0,grant(worker),grant(worker)));
  const saved=await configure(0,grant(worker,true),grant(manager,true,true),grant(reader));
  assert.equal(saved.revision,1);
  await conflict(configure(0));
  assert.deepEqual(await list(worker,'pf-'),{more:false,orders:[{id:7,number:'PF-007',lines:3,qty:8,ready:0,loadDate:'2026-12-21'},
    {id:'7',number:'PF-008',lines:3,qty:8,ready:1,loadDate:'2026-12-25'}]});
  assert.equal((await list(reader,'pf-007')).orders.length,1);
  assert.equal((await list(reader,'%',0)).orders.length,0);
  assert.equal((await detail(outsider)).lines[0].name,'FOREIGN ITEM');
  assert.equal((await detail(manager,'7')).number,'PF-008');
  const unpriced=result=>assert.doesNotMatch(JSON.stringify(result),/priceUSD|totalUSD|grandTotal|99312|PRIVATE|PRICE_SECRET|mediaId|storagePath|wfmedia:|https:/);
  const review=(await list(worker,'hidden-')).orders;
  assert.equal(review.length,5,'malformed active orders are visible for review, closed orders stay hidden');
  assert.ok(review.every(r=>r.review&&r.qty===0&&r.ready===0));
  for(const r of review){
    const summary=await detail(manager,r.id);
    assert.ok(summary.review&&!summary.canEdit&&!summary.showPrices);assert.deepEqual(summary.lines,[]);unpriced(summary);
    await conflict(owner('set',{invoiceId:r.id,key:old[1].key,ready:0,revision:0}));
  }
  const initial=await detail(worker),first=initial.lines[0];
  assert.ok(initial.canEdit&&!initial.showPrices);unpriced(initial);unpriced(await detail(reader));
  assert.equal(first.dimensions,'110 × 60 × 75 cm');
  assert.equal(first.hasPhoto,false);
  assert.equal(first.revision,0);assert.equal(first.ready,0);assert.equal(first.by,'');assert.equal(first.at,'');
  assert.match(first.key,/^[a-f0-9]{64}$/);
  assert.equal(new Set(initial.lines.map(i=>i.key)).size,3);
  const priced=await detail(manager);
  assert.equal(priced.showPrices,true);assert.equal(priced.lines[0].priceUSD,99312.25);assert.equal(priced.lines[0].totalUSD,397249);
  assert.doesNotMatch(JSON.stringify(priced),/PRIVATE|PRICE_SECRET|grandTotal|SECRET_REFERENCE|99111|198222/);
  assert.ok(!('priceUSD' in priced.lines[2])&&!('totalUSD' in priced.lines[2]));
  await q('set role service_role');
  try{
    assert.deepEqual(await detail(manager),priced);
    await assert.rejects(q('select * from wow_pf.progress'),/permission denied/);
    await assert.rejects(q('select * from wow_pf.retired'),/permission denied/);
  }finally{await q('reset role');}
  const photo=(who,key)=>who('photo',{invoiceId:7,key});
  await denied(photo(worker,first.key));await link('invoices',7);await link('products','p2');
  assert.deepEqual((await detail(worker)).lines.map(i=>i.hasPhoto),[true,true,false]);
  const image={workspaceId:wid,mediaId:'oak',storagePath:path,contentType:'image/jpeg',size:420};
  assert.deepEqual(await photo(worker,first.key),image);
  assert.deepEqual(await photo(reader,initial.lines[1].key),image);
  const token=(await detail(worker)).lines[0].mediaVersion;
  assert.match(token,/^[a-f0-9]{64}$/);
  const verifiedPhoto=()=>worker('photo',{invoiceId:7,key:first.key,mediaVersion:token});
  assert.deepEqual(await verifiedPhoto(),image);
  const changePhoto=async paths=>q("update public.wow_records set payload=payload||$2::jsonb where workspace_id=$1 and store='media'",[wid,JSON.stringify(paths)]);
  for(const patch of [{storagePath:path.replace(wid,other)},{storagePath:path.replace(sha(JSON.stringify('oak')),sha('wrong'))},
      {contentType:'image/svg+xml'},{size:'001'},{size:8388609}]){
    await changePhoto(patch);await denied(photo(worker,first.key));await changePhoto({storagePath:path,contentType:'image/jpeg',size:420});
  }
  await changePhoto({storagePath:path.replace(sha('example'),sha('other'))});
  assert.notEqual((await detail(worker)).lines[0].mediaVersion,token);
  await conflict(verifiedPhoto());
  await changePhoto({storagePath:path});
  await denied(photo(owner,initial.lines[2].key));await conflict(photo(outsider,first.key));
  await assert.rejects(owner('photo',{invoiceId:7,key:first.key,storagePath:path}),/INVALID_REQUEST/);
  const set=(who,ready,revision=0,key=first.key)=>who('set',{invoiceId:7,ready,revision,key});
  await denied(set(reader,4));await conflict(set(outsider,1));
  for(const invalid of [-1,5,2.1,'3',true,null])await assert.rejects(set(worker,invalid),/INVALID_REQUEST/);
  const partial=await set(worker,2);unpriced(partial);
  assert.equal(partial.lines[0].by,'worker');assert.ok(Date.parse(partial.lines[0].at));
  assert.equal(partial.lines[0].ready,2);assert.equal(partial.lines[0].revision,1);
  assert.equal((await list(reader,'pf-007')).orders[0].ready,2);
  await conflict(set(manager,3));await conflict(set(owner,1,7));
  assert.equal((await set(manager,4,1)).lines[0].ready,4);
  assert.equal((await set(owner,0,2)).lines[0].revision,3);
  await conflict(set(worker,1));await set(worker,1,3);
  assert.deepEqual((await q("select payload,revision::int as revision from public.wow_records where workspace_id=$1 and store='invoices' and record_id='7'",[wid]))[0],{payload:seed,revision:1});
  const update=(key,value)=>q("update public.wow_records set payload=jsonb_set(payload,array['items','0',$2],$3), revision=revision+1 where workspace_id=$1 and store='invoices' and record_id='7'",[wid,key,JSON.stringify(value)]);
  await update('priceUSD',501);assert.equal((await detail(worker)).lines[0].ready,1);
  await update('qty',1);await conflict(set(worker,1,4));
  const changed=(await detail(worker)).lines[0];assert.notEqual(changed.key,first.key);assert.equal(changed.ready,0);
  await update('color','BLUE');await conflict(set(worker,1,0,changed.key));
  await q("update public.wow_accounts set permissions=array['chat.view','manufacturing.view'] where id=$1",[manager.id]);
  await assert.rejects(detail(manager),/SESSION_REVOKED/);
  await q('update public.wow_sessions set closed_at=null,session_version=(select session_version from public.wow_accounts where id=$1) where account_id=$1',[manager.id]);
  const demoted=await detail(manager);unpriced(demoted);assert.equal(demoted.canEdit,false);await denied(set(manager,1));
  assert.equal((await owner('settings')).revision,2);
  await q('update public.wow_accounts set permissions=$1 where id=$2',[staff,manager.id]);
  await q('update public.wow_sessions set closed_at=null,session_version=(select session_version from public.wow_accounts where id=$1) where account_id=$1',[manager.id]);
  const restored=await detail(manager);unpriced(restored);assert.equal(restored.canEdit,false);
  await conflict(configure(1,grant(manager,true,true)));
  await configure(2,grant(reader));
  await denied(list(worker));await denied(photo(manager,first.key));await denied(set(worker,1));
  const abc='data:image/png;base64,iVBORw0KGgo=';
  const otherLine={name:'Stand',qty:'2.00',image:abc,dimPieces:[{l:{priceUSD:99111},unit:{note:'PRIVATE'}}]};
  await put('invoices',{id:'legacy',invNo:'PF-LEGACY',items:[otherLine]});
  const legacy=await detail(reader,'legacy');unpriced(legacy);assert.equal(legacy.lines[0].qty,2);
  assert.deepEqual(await reader('photo',{invoiceId:'legacy',key:legacy.lines[0].key}),{image:abc});
  for(let i=0;i<26;i++)await put('invoices',{id:'page-'+i,invNo:'PAGE-'+i,items:[{name:'item',qty:i+1}]});
  const p1=await list(reader,'page-'),p2=await list(reader,'page-',25);
  assert.equal(p1.more,true);assert.equal(p1.orders.length,25);assert.equal(p2.more,false);assert.equal(p2.orders.length,1);
  assert.equal(new Set([...p1.orders,...p2.orders].map(o=>o.id)).size,26);
  assert.deepEqual(p1.nextCursor,{id:p1.orders.at(-1).id,due:''});
  await put('invoices',{id:'page-early',loadDate:'2026-01-01',invNo:'PAGE-EARLY',items:[{name:'early',qty:1}]});
  const seek=await reader('list',{offset:25,query:'page-',cursor:p1.nextCursor});
  assert.deepEqual(seek,p2,'inserting earlier rows between reads does not repeat or skip a result');
  for(const cursor of [{due:'',id:0,add:true},{due:'',id:[]},{due:'later',id:7},[],null]){
    await assert.rejects(reader('list',{offset:0,query:'',cursor}),/INVALID_REQUEST/);
  }
  await assert.rejects(reader('list',{offset:-1,query:''}),/INVALID_REQUEST/);
  await assert.rejects(reader('detail',{invoiceId:7,prices:true}),/INVALID_REQUEST/);
  const events=await q("select details from public.wow_audit where workspace_id=$1 and target_type='chat_proforma'",[wid]);
  assert.equal(events.length,8);assert.doesNotMatch(JSON.stringify(events),/TABLE|PRIVATE|priceUSD|worker/);
  for(const role of ['anon','authenticated','service_role']){
    const row=(await q("select has_function_privilege($1,'public.wow_chat_proforma_service(text,jsonb)','execute') as rpc,has_schema_privilege($1,'wow_pf','usage') as direct,has_table_privilege($1,'wow_pf.progress','select') as progress",[role]))[0];
    assert.deepEqual(row,{rpc:role==='service_role',direct:false,progress:false});
  }
  await q('update public.wow_sessions set closed_at=now() where session_id=$1',[reader.sessionId]);
  await assert.rejects(list(reader),/SESSION_REVOKED/);
  await q("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'accounting',false,'{}',1,now())",[wid]);
  await assert.rejects(list(owner),/APP_ACCESS_DENIED/);
  await q("update wow_apps.access set enabled=true where workspace_id=$1 and app_id='accounting'",[wid]);
  const newPolicy=await owner('settings');
  assert.equal(newPolicy.revision,4);
  assert.ok(newPolicy.people.every(p=>!p.view&&!p.edit&&!p.prices));
  await configure(4,grant(worker,true));
  const lineA={lineId:uuid(),name:'Shelf',qty:2},lineB={name:'Lamp',qty:4,productId:'p3'};
  const lines=[lineA,lineB,...Array.from({length:249},(_,i)=>({name:'Table',qty:1,lineId:uuid(),productId:i}))];
  await put('invoices',{id:'large',invNo:'LARGE',items:lines});
  const big=(await detail(worker,'large')).lines;
  assert.equal(big.length,251);assert.equal((await list(worker,'LARGE')).orders[0].qty,255);
  const change=(line,ready)=>worker('set',{invoiceId:'large',key:line.key,revision:line.revision,ready});
  const [a,b,c]=big;
  await change(a,2);await change(b,3);await change(big.at(-1),1);
  await saveItems('large',[lineB,lineA,...lines.slice(2)]);
  const moved=(await detail(worker,'large')).lines;
  assert.deepEqual(moved.slice(0,2).map(l=>[l.key,l.ready]),[[b.key,3],[a.key,2]]);
  assert.equal(moved.at(-1).ready,1);
  await saveItems('large',[lineA,...lines.slice(2)]);
  const remaining=(await detail(worker,'large')).lines;
  assert.equal(remaining[0].ready,2);assert.equal(remaining.at(-1).ready,1);
  // No reads between writes: even an untouched zero-revision key must expire.
  await saveItems('large',[{...lineA,qty:4},{...lines[2],color:'red'}]);
  await saveItems('large',lines);
  await conflict(change(moved[1],0));await conflict(change(c,1));await conflict(change(moved[0],1));
  const returned=(await detail(owner,'large')).lines;
  assert.ok(returned.every(l=>l.ready===0&&l.revision===0));
  assert.notEqual(returned[0].key,a.key);assert.notEqual(returned[1].key,b.key);
  await change(returned[0],1);
  await conflict(change(returned[0],2));
  assert.equal((await detail(owner,'large')).lines[0].ready,1);
  await q("delete from public.wow_records where workspace_id=$1 and store='invoices' and record_id=to_jsonb('large'::text)",[wid]);
  await put('invoices',{id:'large',invNo:'LARGE',items:lines});
  await conflict(change(returned[1],1));
  // An order in review exposes no partial total and cannot be edited.
  // Its unchanged valid siblings must still resume at the latest checkpoint.
  const reviewRows=[lineA,lineB,{name:'Leg',qty:2}];
  await saveItems('large',reviewRows);
  const [bad,kept,changedDuringReview]=(await detail(worker,'large')).lines;
  await change(kept,1);await change(changedDuringReview,1);
  const invalid={...lineA,qty:'bad'};
  await saveItems('large',[invalid,lineB,reviewRows[2]]);
  assert.equal((await detail(worker,'large')).review,true);
  await conflict(change(kept,1));
  // Even an edit and reversal *during* review must retire the affected line.
  await saveItems('large',[null,lineB,{...reviewRows[2],color:'red'}]);
  await saveItems('large',[42,lineB,reviewRows[2]]);
  await saveItems('large',reviewRows);
  const repaired=(await detail(worker,'large')).lines;
  assert.deepEqual(repaired.map(l=>l.ready),[0,1,0]);
  assert.equal(repaired[1].key,kept.key);assert.equal(repaired[1].revision,1);
  assert.notEqual(repaired[2].key,changedDuringReview.key);
  await conflict(change(bad,1));await conflict(change({...changedDuringReview,revision:1},2));
  await saveItems('large',{invalid:true});await saveItems('large',reviewRows);
  const reset=(await detail(worker,'large')).lines;
  assert.ok(reset.every(l=>l.ready===0));assert.notEqual(reset[1].key,kept.key);
  await change(reset[1],2);
  await q("update public.wow_records set payload=payload-'items',revision=revision+1 where workspace_id=$1 and record_id=to_jsonb('large'::text) and store='invoices'",[wid]);
  await saveItems('large',reviewRows);
  assert.ok((await detail(worker,'large')).lines.every(l=>l.ready===0));
  // Simulate a cascading parent deletion without changing the production FK.
  const gone=uuid();
  await q("insert into public.wow_workspaces(id,name) values($1,'Cascade fixture')",[gone]);
  await db.exec('create table test_pf_child(workspace_id uuid references public.wow_workspaces(id) on delete cascade,record_id jsonb,store text,payload jsonb,deleted_at timestamptz);'+
    'create trigger retire_fixture after delete on test_pf_child for each row execute function wow_pf.retire_lines();');
  await q("insert into test_pf_child values($1,'7','invoices',$2,null)",[gone,JSON.stringify(seed)]);
  await q('delete from public.wow_workspaces where id=$1',[gone]);
  assert.deepEqual(await q('select * from test_pf_child'),[]);
  assert.deepEqual(await q('select * from wow_pf.retired where wid=$1',[gone]),[]);
  await q("update public.wow_accounts set status='suspended' where id=$1",[worker.id]);
  await q("update public.wow_accounts set status='active' where id=$1",[worker.id]);
  const suspended=await owner('settings');
  assert.equal(suspended.revision,6);
  assert.equal(suspended.people.find(p=>p.id===worker.id).view,false);
});