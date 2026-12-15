import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
const readSettings={offset:0,search:''};
const lifecycle=['pending','manufacturing','ready','delivered'];
const change=(version,mode,customerIds=[],stages=['pending'],includeItems=true)=>
  ({version,mode,customerIds,language:'ar',stages,includeItems});

test('order mail uses the company owner and committed showroom orders only',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const {migrations,projectRef}=JSON.parse(await read('release.json'));
  for(const path of migrations.slice(1))await db.exec(await read(path));
  const run=(sql,args=[])=>db.query(sql,args);
  const value=async(expr,args)=>(await run('select '+expr+' as result',args)).rows[0].result;
  const shop=uuid(),other=uuid();
  await run("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",[shop,other]);
  async function member(workspace,name,role='customer',confirmed=true){
    const userId=uuid(),sessionId=uuid(),email=name.toLowerCase()+'@example.test';
    const permissions=role==='customer'?['gallery.view','myorders.view','myorders.edit']:
      role==='owner'?[]:['communications.view','communications.edit','communications.export','orders.view'];
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,case when $3 then now() end)',[userId,email,confirmed]);
    await run('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,lower($4),$4,$5,$6)',
      [userId,workspace,email,name,role,permissions]);
    await run('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    if(role==='customer')await run(`insert into wow_customer.profiles(account_id,workspace_id,company,country,calling_code,phone)
      values($1,$2,'Example','TR','+90','5551234567')`,[userId,workspace]);
    return {userId,sessionId};
  }
  const owner=await member(shop,'Owner','owner'),staff=await member(shop,'Staff','sales');
  const ada=await member(shop,'Ada'),bob=await member(shop,'Bob'),unconfirmed=await member(shop,'Unverified','customer',false);
  const otherOwner=await member(other,'OtherOwner','owner'),foreign=await member(other,'Neighbour');
  const gallery=(actor,action,body)=>value('public.wow_gallery_service($1,$2::jsonb)',[action,{...body,...actor}]);
  const place=(actor,commandId=uuid(),quantity=1)=>gallery(actor,'gallery.order.place',{commandId,accepted:true,
    note:'Private note',items:[{productId:1,quantity,priceMinor:3000,currency:'USD'}]});
  const edit=(order,fields,actor=owner,commandId=uuid())=>gallery(actor,'gallery.order.update',{
    commandId,orderId:order.orderId,version:order.version,...fields});
  for(const [workspace,admin] of [[shop,owner],[other,otherOwner]]){
    await run(`insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by)
      values($1,'products','1','{"id":1,"name":"Oak table","priceA":30}',1,$2)`,[workspace,admin.userId]);
    await gallery(admin,'gallery.stock',{commandId:uuid(),rows:[
      {productId:1,version:0,stock:50,published:true,currency:'USD',collection:'',badge:'',specs:{}}]});
  }
  const old=await place(ada);
  await db.exec(await read('modules/order-mail.sql'));
  await run('insert into wow_mail.order_settings(workspace) values($1)',[shop]);
  await run('update public.wow_push_control set project_origin=$1 where singleton',['https://'+projectRef+'.supabase.co']);
  const settings=(actor=owner,input=readSettings,workspace=shop)=>value(
    'public.wow_order_mail_settings($1,$2,$3,$4::jsonb)',[actor.userId,actor.sessionId,workspace,input]);
  const queued=()=>value("(select count(*)::int from wow_mail.order_jobs where state='queued')");
  const events=async order=>(await run('select id,stage,state,order_version from wow_mail.order_jobs where order_id=$1 order by order_version',[order.orderId])).rows;
  const states=async order=>(await events(order)).map(r=>r.state);
  const worker=(ticket,action,data={})=>value('public.wow_order_mail_worker($1,$2,$3::jsonb)',[ticket,action,data]);
  // provider-fixtures turns net.http_post into an in-memory INSERT. Exercise the actual lease logic.
  async function lease(order){
    const id=await value('wow_mail.wake_order()');
    assert.ok(id);
    const ticket=await value("(select headers->>'x-wow-order-ticket' from net.local_test_calls where id=$1)",[id]);
    assert.equal(await value("exists(select from wow_mail.order_jobs where order_id=$2 and ticket_hash=sha256(convert_to($1::text,'UTF8')))",[ticket,order.orderId]),true);
    return ticket;
  }

  await t.test('no client table access or browser RPC access, only the authenticated service gateway',async()=>{
    const tables=['order_settings','order_jobs','order_samples'];
    for(const role of ['anon','authenticated','service_role']){
      await db.exec('set role '+role);
      try{
        for(const table of tables)await assert.rejects(run('select * from wow_mail.'+table),/permission denied/);
        if(role==='service_role')assert.equal((await settings()).mode,'off');
        else {
          await assert.rejects(settings(),/permission denied/);
          await assert.rejects(worker(uuid(),'claim'),/permission denied/);
        }
      }finally{await db.exec('reset role');}
    }
    assert.equal(await value(`(select count(*)::int from pg_class where relnamespace='wow_mail'::regnamespace
      and relname=any($1) and relrowsecurity)`,[tables]),tables.length);
    assert.equal(await value(`exists(select from pg_class c cross join lateral aclexplode(c.relacl) acl
      where c.relnamespace='wow_mail'::regnamespace and c.relname=any($1)
      and acl.grantee in (0,'anon'::regrole,'authenticated'::regrole,'service_role'::regrole))`,[tables]),false);
  });
  await t.test('valid owner session, same company, showroom rights and sender allowlist are all required',async()=>{
    for(const actor of [staff,ada,otherOwner]){
      await assert.rejects(settings(actor),/ACCESS_DENIED/);
      await assert.rejects(settings(actor,change(0,'all')),/ACCESS_DENIED/);
    }
    await assert.rejects(settings({...owner,sessionId:ada.sessionId}),/AUTH_REQUIRED/);
    await assert.rejects(settings(owner,change(0,'all'),other),/ACCESS_DENIED/);
    assert.equal((await settings(otherOwner,readSettings,other)).available,false);
    await assert.rejects(settings(otherOwner,change(0,'all'),other),/ACCESS_DENIED/);
    await run("insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,changed_by) values($1,$2,'{showroom}',gen_random_uuid())",[shop,owner.userId]);
    await assert.rejects(settings(owner,change(0,'all')),/ACCESS_DENIED/);
    await run('delete from wow_apps.member_limits where workspace_id=$1',[shop]);
    const data=await settings();
    assert.equal(data.available,true);
    assert.equal(data.version,0);
    assert.equal(data.mode,'off');
    assert.deepEqual(data.stages,['pending']);
    assert.equal(data.includeItems,true);
    assert.deepEqual(data.customers.map(c=>c.id).sort(),[ada.userId,bob.userId].sort());
    assert.doesNotMatch(JSON.stringify(data),/ada@example|bob@example|Neighbour|Unverified|5551234567/i);
    const match=await settings(owner,{...readSettings,search:'Ada'});
    assert.deepEqual(match.customers.map(c=>c.id),[ada.userId]);
  });

  await t.test('reject older clients and invalid stage settings without changing the saved audience',async()=>{
    const legacy={version:0,mode:'all',customerIds:[],language:'ar'};
    await assert.rejects(settings(owner,legacy),/CONFLICT/);
    for(const stages of [[],['pending','pending'],['cancelled'],['ready','unknown'],['delivered',null]]){
      await assert.rejects(settings(owner,change(0,'all',[],stages)),/INVALID_INPUT/);
    }
    await assert.rejects(settings(owner,change(0,'all',[],lifecycle,'false')),/INVALID_INPUT/);
    assert.equal((await settings()).version,0);
  });

  await t.test('only new eligible selected orders queue once, with real stock rollback and replay',async()=>{
    const disabled=await place(ada);
    for(const ids of [[foreign.userId],[staff.userId],[unconfirmed.userId],[ada.userId,ada.userId],[]]){
      await assert.rejects(settings(owner,change(0,'selected',ids)),/INVALID_INPUT|ACCESS_DENIED/);
    }
    const saved=await settings(owner,change(0,'selected',[ada.userId]));
    assert.equal(saved.version,1);
    assert.deepEqual(saved.customerIds,[ada.userId]);
    await assert.rejects(settings(owner,change(0,'all')),/CONFLICT/);
    await place(bob);
    await place(foreign);
    assert.equal(await queued(),0);
    assert.deepEqual(await states(old),[]);
    assert.deepEqual(await states(disabled),[]);
    const initial=await value('(select count(*) from wow_mail.order_jobs)');
    await assert.rejects(place(ada,uuid(),100),/INVALID_STOCK_QUANTITY/);
    assert.equal(await value('(select count(*) from wow_mail.order_jobs)'),initial);
    const command=uuid(),order=await place(ada,command);
    assert.deepEqual(await place(ada,command),order);
    assert.deepEqual(await states(order),['queued']);
    assert.equal((await settings()).stats.queued,1);
    await gallery(owner,'gallery.order.update',{orderId:order.orderId,commandId:uuid(),version:1,status:'manufacturing'});
    assert.equal((await states(order)).length,1);
    await settings(owner,change(1,'off'));
    await place(ada);
    assert.equal(await queued(),0);
  });
  await t.test('all mode still requires an eligible mailbox and cannot send for a different tenant',async()=>{
    await settings(owner,change(2,'all'));
    assert.deepEqual(await states(await place(unconfirmed)),['skipped']);
    await place(foreign);
    assert.equal(await queued(),0);
    const fresh=await place(bob);
    assert.deepEqual(await states(fresh),['queued']);
    assert.equal(await queued(),1);
    const ticket=await lease(fresh);
    assert.deepEqual(await worker(uuid(),'claim'),{});
    assert.deepEqual(await worker(ticket,'prepare'),{});
    assert.equal((await worker(ticket,'claim')).action,'send');
    assert.deepEqual(await worker(ticket,'claim'),{});
    const payload=await worker(ticket,'prepare');
    assert.deepEqual(await worker(ticket,'prepare'),{});
    assert.equal(payload.id,(await events(fresh))[0].id);
    assert.equal(payload.stage,'pending');
    assert.equal(payload.includeItems,true);
    assert.equal(payload.to,'bob@example.test');
    assert.equal(payload.number,fresh.number);
    assert.equal(payload.language,'ar');
    assert.deepEqual(payload.items,[{name:'Oak table',quantity:1}]);
    assert.doesNotMatch(JSON.stringify(payload),/Private note|price|retail|adminNote|ada@example/i);
    const providerId=uuid();
    await worker(ticket,'finish',{state:'accepted',providerId});
    assert.deepEqual(await states(fresh),['accepted']);
    assert.equal((await settings()).stats.accepted,1);
    assert.equal((await settings()).stats.delivered,0);
    assert.equal(await value('wow_mail.wake_order()'),null);
    await run('update wow_mail.order_jobs set next_at=now() where order_id=$1',[fresh.orderId]);
    const poll=await lease(fresh);
    assert.equal((await worker(poll,'claim')).action,'poll');
    await worker(poll,'poll',{state:'delivered',providerId});
    assert.deepEqual(await states(fresh),['delivered']);
    assert.equal((await settings()).stats.delivered,1);
  });

  await t.test('recheck a claimed message before disclosing order contents or the recipient',async()=>{
    async function suppress(mutate){
      const order=await place(ada),ticket=await lease(order);
      assert.equal((await worker(ticket,'claim')).action,'send');
      await mutate(order);
      assert.deepEqual(await worker(ticket,'prepare'),{});
      assert.deepEqual(await states(order),['skipped']);
    }
    await suppress(order=>gallery(owner,'gallery.order.update',{commandId:uuid(),orderId:order.orderId,version:1,status:'cancelled'}));
    await suppress(order=>gallery(owner,'gallery.order.update',{commandId:uuid(),orderId:order.orderId,version:1,status:'ready'}));
    await suppress(()=>run("update auth.users set email='new@example.test' where id=$1",[ada.userId]));
    await run("update auth.users set email='ada@example.test' where id=$1",[ada.userId]);
    await suppress(()=>run("insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,changed_by) values($1,$2,'{showroom}',gen_random_uuid())",
      [shop,owner.userId]));
    await run('delete from wow_apps.member_limits where workspace_id=$1',[shop]);
    const limited=await member(shop,'Limited');
    const restrictedOrder=await place(limited),leaseId=await lease(restrictedOrder);
    assert.equal((await worker(leaseId,'claim')).action,'send');
    await run("update public.wow_accounts set permissions=array['gallery.view'] where id=$1",[limited.userId]);
    assert.deepEqual(await worker(leaseId,'prepare'),{});
    assert.deepEqual(await states(restrictedOrder),['skipped']);
    assert.ok(!(await settings()).customers.some(c=>c.id===limited.userId));
    await assert.rejects(settings(owner,change(3,'selected',[limited.userId])),/INVALID_INPUT/);
    await suppress(()=>run("update auth.users set banned_until=now()+interval '1 day' where id=$1",[owner.userId]));
    await run('update auth.users set banned_until=null where id=$1',[owner.userId]);
    await suppress(()=>settings(owner,change(3,'off')));
    assert.equal(await queued(),0);
  });

  await t.test('expired send leases are never replayed and expired queue entries are retired',async()=>{
    await settings(owner,change(4,'all'));
    const order=await place(ada),ticket=await lease(order);
    assert.equal((await worker(ticket,'claim')).action,'send');
    assert.equal((await worker(ticket,'prepare')).to,'ada@example.test');
    await run("update wow_mail.order_jobs set lease_until=now()-interval '1 minute' where order_id=$1",[order.orderId]);
    assert.deepEqual(await worker(ticket,'finish',{state:'accepted',providerId:uuid()}),{});
    assert.equal(await value('wow_mail.wake_order()'),null);
    assert.deepEqual(await states(order),['uncertain']);
    const stale=await place(ada);
    await run("update wow_mail.order_jobs set created_at=now()-interval '5 hours' where order_id=$1",[stale.orderId]);
    assert.equal(await value('wow_mail.wake_order()'),null);
    assert.deepEqual(await states(stale),['failed']);
    assert.equal(await queued(),0);
  });

  await t.test('reserve at most five sends per customer per hour, defer the next without disclosing a payload',async()=>{
    const buyer=await member(shop,'Customer');
    for(let i=0;i<5;i++){
      const order=await place(buyer),ticket=await lease(order);
      assert.equal((await worker(ticket,'claim')).action,'send');
      assert.equal((await worker(ticket,'prepare')).to,'customer@example.test');
      assert.deepEqual(await worker(ticket,'finish',{state:'accepted',providerId:uuid()}),{ok:true});
    }
    const deferred=await place(buyer),ticket=await lease(deferred);
    assert.equal((await worker(ticket,'claim')).action,'send');
    assert.deepEqual(await worker(ticket,'prepare'),{});
    assert.deepEqual(await states(deferred),['queued']);
    assert.equal(await value('(select next_at>now() and ticket_hash is null and dispatched_at is null from wow_mail.order_jobs where order_id=$1)',[deferred.orderId]),true);
    await settings(owner,change(5,'off'));
    assert.equal(await queued(),0);
  });

  await t.test('one message per chosen transition, replay safe even after a note changes the order version',async()=>{
    const buyer=await member(shop,'Lina');
    const saved=await settings(owner,change(6,'selected',[buyer.userId],lifecycle,false));
    assert.deepEqual([...saved.stages].sort(),[...lifecycle].sort());
    assert.equal(saved.includeItems,false);
    assert.equal(await queued(),0);
    const ignored=await place(bob);
    await edit(ignored,{status:'manufacturing'});
    assert.deepEqual(await events(ignored),[]);
    let order=await place(buyer);
    await assert.rejects(edit(order,{status:'ready'},buyer),/ACCESS_DENIED/);
    for(const stage of lifecycle){
      if(stage!=='pending'){
        const cmd=uuid(),before=order;
        order=await edit(before,{status:stage},owner,cmd);
        assert.deepEqual(await edit(before,{status:stage},owner,cmd),order);
      }
      const expected=(await events(order)).at(-1);
      assert.equal(expected.stage,stage);
      assert.equal(Number(expected.order_version),order.version);
      assert.equal(expected.state,'queued');
      const ticket=await lease(order);
      assert.equal((await worker(ticket,'claim')).action,'send');
      order=await edit(order,{status:stage,adminNote:'Internal detail'});
      assert.equal(await queued(),1);
      const payload=await worker(ticket,'prepare');
      assert.equal(payload.stage,stage);
      assert.equal(payload.id,expected.id);
      assert.equal(payload.to,'lina@example.test');
      assert.equal(payload.includeItems,false);
      assert.deepEqual(payload.items,[]);
      assert.doesNotMatch(JSON.stringify(payload),/Internal detail|Private note|Oak table|quantity|price/i);
      assert.deepEqual(await worker(ticket,'finish',{state:'accepted',providerId:uuid()}),{ok:true});
    }
    const rows=await events(order);
    assert.deepEqual(rows.map(r=>r.stage),lifecycle);
    assert.equal(new Set(rows.map(r=>r.id)).size,lifecycle.length);
    assert.deepEqual(rows.map(r=>r.state),lifecycle.map(()=>'accepted'));
    const current=await settings();
    await db.exec(await read('modules/order-mail.sql'));
    assert.deepEqual(await events(order),rows);
    assert.deepEqual(await settings(),current);
  });

  await t.test('a subset of stages skips creation and edits, suppresses superseded mail and honors opt-out',async()=>{
    const saved=await settings(owner,change(7,'all',[],['manufacturing','ready']));
    assert.equal(saved.includeItems,true);
    assert.equal(await queued(),0);
    let order=await place(ada);
    order=await edit(order,{adminNote:'Internal detail'});
    assert.deepEqual(await events(order),[]);
    order=await edit(order,{status:'manufacturing'});
    const ticket=await lease(order);
    assert.equal((await worker(ticket,'claim')).action,'send');
    order=await edit(order,{status:'ready'});
    assert.deepEqual(await worker(ticket,'prepare'),{});
    assert.deepEqual(await states(order),['skipped','queued']);
    const next=await lease(order);
    assert.equal((await worker(next,'claim')).action,'send');
    const payload=await worker(next,'prepare');
    assert.equal(payload.stage,'ready');
    assert.equal(payload.includeItems,true);
    assert.deepEqual(payload.items,[{name:'Oak table',quantity:1}]);
    await worker(next,'finish',{state:'accepted',providerId:uuid()});
    await edit(order,{status:'delivered'});
    assert.deepEqual(await states(order),['skipped','accepted']);
    const repeated=await place(bob);
    let step=await edit(repeated,{status:'manufacturing'});
    step=await edit(step,{status:'ready'});
    step=await edit(step,{status:'manufacturing'});
    assert.deepEqual(await states(step),['skipped','skipped','queued']);
    await settings(owner,change(8,'off'));
    await edit(await place(ada),{status:'ready'});
    assert.equal(await queued(),0);
  });

  await t.test('private preview is one-use, founder-bound and entirely separate from customer jobs',async()=>{
    await db.exec(await read('modules/cost-watch.sql'));
    const founder=uuid(),address='founder@example.test',baseline=await settings();
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[founder,address]);
    await run('insert into public.wow_platform_owners(user_id) values($1)',[founder]);
    await run("update mark_cost.worker set mailbox=$1,recipient=sha256(convert_to($2,'UTF8'))",[address,founder]);
    async function preview(){
      const id=uuid(),ticket=uuid();
      await run(`insert into wow_mail.order_samples(id,mail_hash,ticket_hash,lease_until)
        values($1,sha256(convert_to($2,'UTF8')),sha256(convert_to($3,'UTF8')),now()+interval '50 seconds')`,[id,address,ticket]);
      assert.deepEqual(await worker(ticket,'prepare'),{});
      assert.deepEqual(await worker(ticket,'claim'),{action:'preview'});
      assert.deepEqual(await worker(ticket,'claim'),{});
      return {id,ticket};
    }
    const sample=await preview();
    assert.deepEqual(await worker(sample.ticket,'prepare',{to:'ada@example.test'}),{id:sample.id,to:address,preview:true});
    assert.deepEqual(await worker(sample.ticket,'prepare'),{});
    assert.deepEqual(await worker(sample.ticket,'finish',{state:'accepted',providerId:uuid()}),{ok:true});
    assert.deepEqual(await worker(sample.ticket,'claim'),{});
    const revoked=await preview();
    await run('update public.wow_platform_owners set active=false where user_id=$1',[founder]);
    assert.deepEqual(await worker(revoked.ticket,'prepare'),{});
    await run('update public.wow_platform_owners set active=true where user_id=$1',[founder]);
    const redirected=await preview();
    await run("update mark_cost.worker set mailbox='changed@example.test'");
    assert.deepEqual(await worker(redirected.ticket,'prepare'),{});
    assert.equal(await value("(select count(*)::int from wow_mail.order_samples where state='failed' and ticket_hash is null)"),2);
    assert.deepEqual(await settings(),baseline);
  });
});
