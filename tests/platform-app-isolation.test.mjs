import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read = path => readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
const denied = /APP_ACCESS_DENIED/;

test('full release database separates company app policies, live sessions and secondary reads',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const {migrations}=JSON.parse(await read('release.json'));
  for(const path of migrations.slice(1))await db.exec(await read(path));
  const migration=await read('modules/platform-apps.sql');
  const catalog=await read('modules/platform-app-catalog.sql');
  const run=(sql,args=[])=>db.query(sql,args);
  const value=async(sql,args)=>(await run('select '+sql+' as result',args)).rows[0].result;
  const asRole=async(role,fn)=>{
    await db.exec('set role '+role);
    try{return await fn();}finally{await db.exec('reset role');}
  };
  const a=uuid(),b=uuid();
  await run("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",[a,b]);
  async function member(workspace,role,grants=[]){
    const userId=uuid(),sessionId=uuid(),name='user'+userId.slice(0,10);
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,name+'@fixture.invalid']);
    await run('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
      [userId,workspace,name+'@fixture.invalid',name,role,grants]);
    await run('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    return {userId,sessionId};
  }
  const owner=await member(a,'owner'),other=await member(b,'owner');
  const grants=['chat.view','chat.edit','manufacturing.view','finance.view','orders.view','communications.view'];
  const staff=await member(a,'sales',grants),peer=await member(b,'sales',grants),reader=await member(a,'sales',['chat.view']);
  const customer=await member(a,'customer',['gallery.view','myorders.view']);
  const founder={userId:uuid(),sessionId:uuid()};
  await run('insert into auth.users(id) values($1)',[founder.userId]);
  await run('insert into auth.sessions(id,user_id) values($1,$2)',[founder.sessionId,founder.userId]);
  await run('insert into public.wow_platform_owners(user_id) values($1)',[founder.userId]);
  const report=(workspace,change=null,actor=founder)=>value('public.wow_platform_apps($1,$2,$3,$4)',
    [actor.userId,actor.sessionId,workspace,change]);
  const update=(appId,enabled,blockedRoles=[],revision=0)=>report(a,{appId,enabled,blockedRoles,confirmed:true,revision});
  const requireApp=(actor,key)=>value('public.wow_app_require($1,$2,$3)',[actor.userId,actor.sessionId,key]);
  const service=(actor,service,action,params={})=>value('public.wow_'+service+'($1,$2::jsonb)',[action,{...params,...actor}]);
  const identity=actor=>service(actor,'service','session.snapshot').then(r=>r.identity);
  const chat=(actor,action,params)=>service(actor,'chat_service',action,params);
  const policy=async(key,workspace=a)=>(await report(workspace)).apps.find(row=>row.appId===key);
  const future='test-warehouse-'+uuid().slice(0,8);

  await t.test('RLS and actual RPC grants separate browser roles, gateway and platform founder',async()=>{
    for(const role of ['anon','authenticated','service_role']){
      await asRole(role,async()=>{
        await assert.rejects(run('select * from wow_apps.catalog'),/permission denied/);
        await assert.rejects(run('update wow_apps.access set enabled=true'),/permission denied/);
        if(role==='service_role'){
          assert.equal((await report(a)).workspaceId,a);
          await assert.rejects(report(a,null,owner),/ACCESS_DENIED/);
          assert.deepEqual(await requireApp(staff,'chat'),{allowed:true,workspaceId:a,role:'sales'});
          await assert.rejects(requireApp({...staff,sessionId:peer.sessionId},'chat'),/AUTH_REQUIRED/);
        }else{
          await assert.rejects(report(a),/permission denied/);
          await assert.rejects(update('chat',false),/permission denied/);
          await assert.rejects(requireApp(staff,'chat'),/permission denied/);
          await assert.rejects(chat(owner,'rooms'),/permission denied/);
        }
      });
    }
    assert.equal(await value("(select bool_and(relrowsecurity) from pg_class where relnamespace='wow_apps'::regnamespace and relkind='r')"),true);
    assert.equal((await policy('chat')).revision,0);
  });

  await t.test('upgrade from restricted-only identity, repeat installation and deny by default',async()=>{
    const old=await value("pg_get_functiondef('public.wow_identity(uuid,jsonb)'::regprocedure)");
    const legacy=old.replace(/'allowedApps',[\s\S]*?'currentAccount',/,"'currentAccount',");
    assert.notEqual(legacy,old);
    await db.exec(legacy);
    assert.equal((await identity(staff)).allowedApps,undefined);
    await db.exec(migration);await db.exec(migration);
    await run('insert into wow_apps.catalog(app_id,listed) values($1,true)',[future]);
    const before=await identity(staff),unaffected=await identity(peer);
    for(const actor of [owner,other,staff,peer])await assert.rejects(requireApp(actor,future),denied);
    assert.ok(before.restrictedApps.includes(future));
    assert.ok(!before.allowedApps.includes(future));
    await update(future,true,['sales']);
    assert.deepEqual(await requireApp(owner,future),{allowed:true,workspaceId:a,role:'owner'});
    await assert.rejects(requireApp(staff,future),denied);
    await assert.rejects(requireApp(other,future),denied);
    assert.equal((await identity(staff)).revision,before.revision+1);
    assert.equal((await identity(peer)).revision,unaffected.revision);
    await assert.rejects(update(future,true),/CONFLICT/);
    assert.equal((await identity(staff)).revision,before.revision+1);
    await update(future,true,[],1);
    assert.ok((await identity(staff)).allowedApps.includes(future));
    await db.exec('begin;update wow_apps.catalog set listed=false;update wow_apps.catalog set listed=true;commit;');
    assert.equal((await policy(future)).revision,2);
    assert.equal((await requireApp(staff,future)).workspaceId,a);
    await db.exec(catalog);
    assert.equal(await policy(future),undefined);
    await assert.rejects(requireApp(staff,future),denied);
    await run('update wow_apps.catalog set listed=true where app_id=$1',[future]);
    await assert.rejects(requireApp(staff,future),denied);
    assert.equal((await policy(future)).history[0].retired,true);
    await assert.rejects(update(future,true,[],2),/CONFLICT/);
    await update(future,true,[],3);
    await assert.rejects(requireApp(peer,future),denied);
    // An app may already have been retired before this migration existed.
    await run('insert into wow_apps.catalog(app_id,listed) values($1,false)',['retired-app']);
    await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'retired-app',true,'{}',1,now())",[a]);
    await db.exec(migration);
    await run("update wow_apps.catalog set listed=true where app_id='retired-app'");
    await assert.rejects(requireApp(owner,'retired-app'),denied);
    assert.equal((await policy('retired-app')).revision,2);
  });

  await t.test('existing app sessions recheck read, write, notification and realtime grants per company',async()=>{
    const {roomId}=await chat(owner,'direct',{targetId:staff.userId});
    const foreign=(await chat(other,'direct',{targetId:peer.userId})).roomId;
    const send=(actor,roomId,text)=>chat(actor,'send',{roomId,text,requestId:uuid(),workspaceId:b});
    const body=await send(owner,roomId,'private-A');
    await send(other,foreign,'private-B');
    await send(staff,roomId,'permitted');
    assert.match(JSON.stringify(await chat(staff,'feed',{roomId})),/private-A/);
    assert.doesNotMatch(JSON.stringify(await chat(peer,'feed',{roomId:foreign})),/private-A/);
    await assert.rejects(chat(peer,'feed',{roomId}),/ACCESS_DENIED/);
    await assert.rejects(send(peer,roomId,'wrong company'),/ACCESS_DENIED/);
    await assert.rejects(chat(owner,'direct',{targetId:peer.userId}),/ACCESS_DENIED/);
    const readOnly=(await chat(owner,'direct',{targetId:reader.userId})).roomId;
    await chat(reader,'feed',{roomId:readOnly});
    await assert.rejects(send(reader,readOnly,'no write grant'),/ACCESS_DENIED/);
    const realtime=async actor=>{
      await run("select set_config('request.jwt.claims',$1,false),set_config('realtime.topic',$2,false)",
        [JSON.stringify({sub:actor.userId,session_id:actor.sessionId}),'wow-call-room:'+roomId]);
      return asRole('authenticated',()=>value('private_voice.allowed()'));
    };
    assert.equal(await realtime(staff),true);
    assert.equal(await realtime(peer),false);
    const notice=()=>value("wow_notify.payload('chat',$1,$2,$3)",[body.id,a,staff.userId]);
    assert.equal((await notice()).messageId,body.id);
    await update('chat',true,['sales']);
    await assert.rejects(chat(staff,'feed',{roomId}),denied);
    await assert.rejects(send(staff,roomId,'revoked'),denied);
    assert.equal(await notice(),null);
    assert.equal(await realtime(staff),false);
    assert.equal(await realtime(owner),true);
    await send(owner,roomId,'owner retained');
    await send(peer,foreign,'other company retained');
    assert.doesNotMatch(JSON.stringify(await chat(owner,'feed',{roomId})),/wrong company|revoked|private-B/);
    assert.equal((await requireApp(staff,'accounting')).allowed,true);
    await update('chat',true,[],1);
    await send(staff,roomId,'re-enabled');
    assert.equal(await realtime(staff),true);
  });

  await t.test('published gallery and order links pause only for company-wide showroom suspension',async()=>{
    const id=uuid(),foreignId=uuid(),job=uuid(),order=uuid(),digest='a'.repeat(64);
    for(const [workspace,publicId] of [[a,id],[b,foreignId]]){
      await run(`insert into public.wow_gallery_public_share(workspace_id,public_id,published,title,image_digest,image_type,image_data)
        values($1,$2,true,'Public gallery',$3,'png',decode(repeat('ab',12),'hex'))`,[workspace,publicId,digest]);
    }
    await run("insert into wow_customer.profiles(account_id,workspace_id,company,country,calling_code,phone) values($1,$2,'Test','TR','+90','5551234567')",[customer.userId,a]);
    await run("insert into public.wow_gallery_orders(id,workspace_id,account_id,number,customer_name) values($1,$2,$3,'SHARED','Customer A')",[order,a,customer.userId]);
    const {version}=await service(owner,'order_sms','preview',{orderId:order});
    await service(owner,'order_sms','reserve',{orderId:order,workspace:a,version,consent:true,id:job,sender:'Test',language:'ar'});
    const meta=publicId=>service({},'public_share_service','public.metadata',{publicId});
    const image=()=>service({},'public_share_service','public.image',{publicId:id,digest,type:'png'});
    const download=()=>service({},'order_sms','download',{id:job});
    const initial=await image();
    assert.equal(initial.digest,digest);
    await update('showroom',true,['sales']);
    assert.equal((await meta(id)).publicId,id);
    assert.equal((await download()).number,'SHARED');
    await update('showroom',false,[],1);
    assert.equal(await meta(id),null);
    assert.equal(await image(),null);
    assert.equal(await download(),null);
    assert.equal((await meta(foreignId)).publicId,foreignId);
    await update('showroom',true,[],2);
    assert.equal((await meta(id)).publicId,id);
    assert.deepEqual(await image(),initial);
    assert.equal((await download()).number,'SHARED');
    await run("update public.wow_order_sms_jobs set expires_at=now()-interval '1 second' where id=$1",[job]);
    assert.equal(await download(),null);
  });

  await t.test('dedicated data cannot be recovered through a different app',async()=>{
    const assistant=(action,params)=>service(owner,'assistant_service',action,params);
    const orders=()=>service(staff,'communications_service','communications.contacts',{kind:'order'});
    const workflow=()=>value("public.wow_workflow_service($1,$2,'scope','{}')",[owner.userId,owner.sessionId]);
    const {roomId}=await chat(owner,'direct',{targetId:staff.userId});
    const production=()=>chat(staff,'production.orders',{roomId});
    const order=uuid();
    await run("insert into public.wow_gallery_orders(id,workspace_id,account_id,number,customer_name) values($1,$2,$3,'REF-A','Customer A')",[order,a,customer.userId]);
    assert.ok((await orders()).items.some(row=>row.id===order));
    assert.equal((await workflow()).workspaceId,a);
    assert.equal((await assistant('status')).sources.finance,true);
    await production();
    await update('accounting',false);
    await assert.rejects(workflow(),denied);
    await assert.rejects(assistant('inspect',{spec:{mode:'report',month:'2026-10'}}),denied);
    assert.equal((await assistant('status')).sources.finance,false);
    await assert.rejects(production(),/ACCESS_DENIED/);
    await assert.rejects(service(staff,'finance_service','finance.list',{tab:'boxes'}),denied);
    await assert.rejects(service(owner,'finance_service','finance.archive',{scope:'all'}),denied);
    await service(peer,'finance_service','finance.list',{tab:'boxes'});
    await update('showroom',false,[],3);
    await assert.rejects(orders(),/ACCESS_DENIED/);
    await assert.rejects(service(customer,'gallery_service','gallery.personal'),denied);
    await assert.rejects(service(owner,'gallery_service','gallery.order.update',{orderId:order}),denied);
    await service(owner,'service','sync.pull',{cursor:0,limit:20});
    await update('mark',false);
    await assert.rejects(service(owner,'service','sync.pull',{cursor:0,limit:20}),denied);
    await assert.rejects(service(owner,'service','media.resolve',{ids:[1]}),denied);
    await assert.rejects(service(owner,'operations_service','operations.snapshot'),denied);
    await assert.rejects(assistant('status'),denied);
    await chat(staff,'rooms');
    await service(owner,'files_service','list');
    await update('chat',false,[],2);
    await assert.rejects(service(owner,'files_service','list'),denied);
    await service(other,'files_service','list');
    await requireApp(owner,future);
    await update('chat',true,[],3);
  });

  await t.test('role change revokes stale session even if the new role has access',async()=>{
    await requireApp(staff,future);
    await run("update public.wow_accounts set role='manager' where id=$1",[staff.userId]);
    await assert.rejects(requireApp(staff,future),/SESSION_REVOKED/);
    await assert.rejects(chat(staff,'rooms'),/SESSION_REVOKED/);
    await chat(peer,'rooms');
    await run('update auth.sessions set not_after=now() where id=$1',[founder.sessionId]);
    await assert.rejects(report(a),/ACCESS_DENIED/);
    await assert.rejects(update('chat',false,[],4),/ACCESS_DENIED/);
  });
});
