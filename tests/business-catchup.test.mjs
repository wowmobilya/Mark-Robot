import assert from 'node:assert/strict';
import {createHash,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {formatPushPayload} from '../supabase/functions/wow-cloud/push-events.mjs';

const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
const empty={next:'',more:false,items:[]};

test('Accounting and Showroom missed notices on the provider schema',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const value=async(sql,args)=>Object.values((await rows(sql,args))[0])[0];
  for(const file of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(file));
  await db.exec(await load('modules/business-catchup.sql'));
  await db.exec(await load('modules/business-catchup.sql'));
  await db.exec(await load('modules/accounting-catalog-notifications.sql'));
  const workspace=uuid(),foreign=uuid();
  await rows("insert into wow_workspaces(id,name) values($1,'Company'),($2,'Other')",[workspace,foreign]);
  async function account(role,permissions=[],wid=workspace){
    const userId=uuid(),sessionId=uuid(),email=userId+'@example.invalid';
    await rows('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await rows('insert into auth.sessions(id,user_id,created_at) values($1,$2,now())',[sessionId,userId]);
    await rows('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
      [userId,wid,email,userId.slice(0,8),role,permissions]);
    await value("select wow_device_session('session.open',$1::jsonb)",[JSON.stringify({userId,sessionId,installationHash:'1'.repeat(64)})]);
    return {userId,sessionId};
  }
  const owner=await account('owner'),worker=await account('custom',['gallery.view','tasks.view','tasks.edit','payments.view']);
  const other=await account('owner',[],foreign);
  await value('select wow_push_configure($1::jsonb)',[JSON.stringify({projectUrl:'https://abcdefghijklmnopqrst.supabase.co',
    publicKey:'A'.repeat(87),privateKey:'B'.repeat(43),workerToken:'C'.repeat(32)})]);
  const exp=Math.floor(Date.now()/1000)+3600;
  async function fetch(actor=owner,app='accounting',after='',claims={},language='ar'){
    const jwt={role:'authenticated',sub:actor.userId,session_id:actor.sessionId,exp,...claims};
    await db.exec('set local role service_role');
    const result=await value('select public.wow_business_catchup($1,$2,$3,$4::jsonb)',[app,after,language,JSON.stringify(jwt)]);
    await db.exec('reset role');
    return result;
  }
  async function isolate(label,run){
    await t.test(label,async()=>{
      await db.exec('begin');
      try{await run();}finally{await db.exec('rollback');}
    });
  }
  async function ageSession(actor){
    await rows("update auth.sessions set created_at=now()-interval '10 days' where id=$1",[actor.sessionId]);
    await rows("update wow_account_installations set bound_at=now()-interval '9 days' where account_id=$1",[actor.userId]);
    // The employee has renewed the interactive lease on this same session.
    if(actor===owner)await rows("update wow_sessions set started_at=now()-interval '8 days' where session_id=$1",[actor.sessionId]);
  }
  async function historyPages(actor,app){
    let after='';
    const pages=[];
    for(let i=0;i<10;i++){
      const page=await fetch(actor,app,after,{history:true});
      assert.deepEqual(await fetch(actor,app,after,{history:true}),page,'retries keep the same logical event IDs');
      assert.ok(page.items.length<=32);
      assert.ok(page.next>after);
      pages.push(page);
      after=page.next;
      if(!page.more){
        assert.deepEqual(await fetch(actor,app,after,{history:true}),{...empty,next:after});
        return pages;
      }
    }
    assert.fail('history failed to terminate');
  }
  await isolate('catalog mutations are queued once and caught up only by this company owner in Accounting',async()=>{
    const raw={name:'Sample chair',barcode:'CHAIR7'};
    await rows("insert into wow_records(workspace_id,store,record_id,payload,revision,change_id,updated_by) values($1,'products',$2::jsonb,$3::jsonb,1,nextval('wow_change_sequence'),$4)",
      [workspace,JSON.stringify('chair'),JSON.stringify(raw),worker.userId]);
    const enqueue=events=>value("select public.wow_push_enqueue($1,$2,$3::jsonb,'live')",[workspace,worker.userId,JSON.stringify(events)]);
    const event={store:'products',kind:'catalog.product',action:'created',id:'chair',revision:1,details:{reference:raw.name,barcode:raw.barcode}};
    assert.equal(await enqueue([event]),1);
    assert.equal(await enqueue([event]),0);
    const page=await fetch();
    assert.equal(page.items.length,1);
    assert.equal(page.items[0].event.kind,'catalog.product');
    assert.match(formatPushPayload(page.items[0].event,page.items[0].recipient).title,/📦.*Sample chair/u);
    assert.deepEqual(await fetch(owner,'showroom'),empty);
    assert.deepEqual(await fetch(other,'accounting'),empty);
    assert.deepEqual(await fetch(worker,'accounting'),empty);
  });
  await isolate('only an authenticated, matching session and an allowlisted app are accepted',async()=>{
    for(const role of ['anon','authenticated','service_role']){
      assert.equal(await value("select has_function_privilege($1,'public.wow_business_catchup(text,text,text,jsonb)','execute')",[role]),role==='service_role');
      for(const fn of ['business_gallery_history(uuid,uuid,timestamptz)','business_workflow_history(uuid,uuid,uuid,timestamptz)']){
        assert.equal(await value("select has_function_privilege($1,$2,'execute')",[role,'wow_notify.'+fn]),false);
      }
    }
    assert.equal(await value("select has_table_privilege('authenticated','public.wow_push_events','select')"),false);
    assert.deepEqual(await fetch(),empty);
    for(const claims of [{role:'anon'},{session_id:null},{session_id:'bad'},{session_id:worker.sessionId},{sub:other.userId},
      {sub:null},{exp:exp-7200},{exp:null},{is_anonymous:true}]){
      assert.equal(await fetch(owner,'accounting','',claims),null);
      assert.equal(await fetch(owner,'accounting','',{...claims,history:true}),null);
    }
    for(const app of ['chat','management','mark','@business',''])assert.equal(await fetch(owner,app),null);
    assert.equal(await fetch(owner,'showroom','1:'+uuid()),null);
    assert.equal(await fetch(owner,'accounting','',{},'bad'),null);
  });
  await isolate('both owner apps get invoice and payment, cashbox is accounting only, no job or subscription required',async()=>{
    const events=[['invoices',1,'proforma'],['payments',2,'payment'],['settings','cashbox-entry/3','expense'],['settings','cashbox-entry/4','receipt']]
      .map(([store,id,kind],i)=>({store,id,kind,revision:i+1,action:'created',details:{currency:'USD',amount:50}}));
    for(const e of events){
      await rows("insert into wow_records(workspace_id,store,record_id,revision,updated_by,payload) values($1,$2,$3,$4,$5,'{}')",
        [workspace,e.store,JSON.stringify(e.id),e.revision,owner.userId]);
    }
    for(const count of [4,0])assert.equal(await value("select wow_push_enqueue($1,$2,$3::jsonb,'live')",[workspace,owner.userId,JSON.stringify(events)]),count);
    assert.equal(await value('select count(*)::int from wow_push_jobs'),0);
    const first=await fetch();
    assert.deepEqual(first.items.map(i=>i.event.kind).sort(),['expense','payment','proforma','receipt']);
    assert.deepEqual((await fetch(owner,'showroom')).items.map(i=>i.event.kind).sort(),['payment','proforma']);
    assert.deepEqual(await fetch(worker),empty);
    assert.deepEqual(await fetch(worker,'showroom'),empty);
    assert.deepEqual(await fetch(other),empty);
    // Verify the actual Auth -> Edge -> service RPC -> redacted result boundary.
    const {businessRemote,businessCatchup}=await import('../supabase/functions/wow-cloud/business-catchup.mjs');
    const base='https://fixture.invalid',session={role:'authenticated',sub:owner.userId,session_id:owner.sessionId,exp};
    const authorization='Bearer fixture.'+Buffer.from(JSON.stringify(session)).toString('base64url')+'.fixture';
    const remote=businessRemote({url:base,apikey:'public',serviceKey:'sb_secret_fixture',fetcher:async(url,options)=>{
      if(url.pathname==='/auth/v1/user'){
        assert.equal(options.headers.authorization,authorization);
        return Response.json({id:owner.userId});
      }
      assert.equal(url.pathname,'/rest/v1/rpc/wow_business_catchup');
      assert.equal(options.headers.apikey,'sb_secret_fixture');
      const args=JSON.parse(options.body);
      await db.exec('set local role service_role');
      try{
        return Response.json(await value('select public.wow_business_catchup($1,$2,$3,$4::jsonb)',
          [args.p_app,args.p_after,args.p_language,JSON.stringify(args.p_session)]));
      }finally{await db.exec('reset role');}
    }});
    for(const app of ['accounting','showroom']){
      const response=await businessCatchup(new Request(base,{method:'POST',
        headers:{authorization,apikey:'public','Content-Type':'application/json'},
        body:JSON.stringify({action:'app.'+app+'.catchup',after:'',language:'ar'})}),remote);
      assert.equal(response.status,200);
      const result=await response.json();
      const ids=first.items.filter(i=>app==='accounting'||['payment','proforma'].includes(i.event.kind)).map(i=>i.event.id);
      assert.deepEqual(result.items.map(i=>i.eventId),ids);
      assert.ok(!JSON.stringify(result).includes(owner.userId));
    }
    for(const {event,recipient} of first.items){
      const payload=formatPushPayload(event,recipient);
      assert.equal(payload.userId,owner.userId);
      assert.equal(payload.workspaceId,workspace);
      assert.equal(payload.eventId,event.id);
      assert.equal(payload.bindingId,undefined);
      assert.equal(Date.parse(payload.validUntil),exp*1000);
    }
  });
  await isolate('keyset is exact across equal timestamps, excluding old, future and pre-login events',async()=>{
    await rows(`insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details,created_at)
      select $1,$2,'invoices',to_jsonb(n),1,'proforma','created','{}',case n
        when 1 then now()-interval '25 hours'
        when 2 then (select started_at from wow_sessions where session_id=$3)-interval '1 microsecond'
        when 3 then now()+interval '10 seconds' else now() end from generate_series(1,70) n`,[workspace,owner.userId,owner.sessionId]);
    const ids=(await rows('select id from wow_push_events where record_id::int>3 order by id')).map(x=>x.id);
    const first=await fetch();
    assert.deepEqual(await fetch(),first);
    assert.match(first.next,/^[0-9]{16}:[0-9a-f-]{36}$/);
    const second=await fetch(owner,'accounting',first.next);
    const third=await fetch(owner,'accounting',second.next);
    assert.deepEqual([first.more,second.more,third.more],[true,true,false]);
    assert.deepEqual([first,second,third].flatMap(p=>p.items.map(i=>i.event.id)),ids);
    assert.deepEqual(await fetch(owner,'accounting',third.next),{...empty,next:third.next});
  });
  await isolate('opt-in history pages 81 older financial events across both apps within the original authorized session',async()=>{
    await ageSession(owner);
    await ageSession(worker);
    await rows(`insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details,created_at)
      select $1,$2,'invoices',to_jsonb(n),1,'proforma','created','{}',case n
        when 1 then now()-interval '8 days 1 second'
        when 2 then now()+interval '1 hour' else now()-interval '6 days' end from generate_series(1,83) n`,[workspace,owner.userId]);
    await rows(`insert into wow_push_events(workspace_id,actor_id,record_store,record_id,record_revision,kind,action,details,created_at)
      values($1,$2,'payments','3',1,'payment','created','{}',now()-interval '4 days')`,[foreign,other.userId]);
    const expected=(await rows('select id from wow_push_events where workspace_id=$1 and record_id::int>2 order by id',[workspace])).map(row=>row.id);
    for(const app of ['accounting','showroom']){
      for(const claims of [{},{history:false},{history:'true'},{history:1}]){
        assert.deepEqual(await fetch(owner,app,'',claims),empty,'legacy mode remains capped at 24 hours');
      }
      assert.deepEqual(await fetch(worker,app,'',{history:true}),empty,'finance is owner-only');
      const pages=await historyPages(owner,app);
      assert.deepEqual(pages.map(p=>p.items.length),[32,32,17]);
      const items=pages.flatMap(p=>p.items);
      assert.deepEqual(items.map(i=>i.event.id),expected);
      assert.ok(items.every(i=>Date.parse(i.recipient.validUntil)===exp*1000));
    }
  });
  await isolate('history advances past filtered gallery pages, keeps current listings, and honors lease and binding loss',async()=>{
    await ageSession(worker);
    await rows(`insert into wow_records(workspace_id,store,record_id,revision,updated_by,payload)
      select $1,'products',to_jsonb(n),n,$2,'{}' from generate_series(1,110) n`,[workspace,owner.userId]);
    await rows(`insert into wow_gallery_listings(workspace_id,product_id,published)
      select $1,to_jsonb(n),n>32 from generate_series(1,110) n`,[workspace]);
    await rows(`insert into wow_gallery_notification_outbox(event_id,workspace_id,recipient_id,kind,source_id,event_version,product_id,created_at,handed_off_at)
      select gen_random_uuid(),$1,$2,'stock.updated',to_jsonb(n),1,to_jsonb(n),now()-case
        when n<=32 then interval '7 days' when n=110 then interval '9 days 1 hour' else interval '5 days' end,now()
      from generate_series(1,110) n`,[workspace,worker.userId]);
    const expected=(await rows('select id from wow_gallery_notification_outbox where product_id::int between 33 and 109 order by id')).map(r=>r.id);
    assert.equal(await value('select wow_gallery_notice_payload($1,$2)',[expected[0],worker.userId]),null,'standard gallery TTL stays intact');
    assert.deepEqual(await fetch(worker,'showroom'),empty);
    const pages=await historyPages(worker,'showroom');
    assert.deepEqual(pages.map(p=>p.items.length),[0,32,32,13]);
    assert.deepEqual(pages.flatMap(p=>p.items.map(i=>i.event.id)),expected);
    assert.deepEqual(await fetch(worker,'accounting','',{history:true}),empty);
    await rows('update wow_gallery_listings set version=2');
    assert.deepEqual((await fetch(worker,'showroom',pages[0].next,{history:true})).items,[]);
    await rows('update wow_account_installations set blocked=true');
    assert.equal(await fetch(worker,'showroom',pages[0].next,{history:true}),null);
  });
  await isolate('gallery source is read once, scoped and revalidated even after handoff',async()=>{
    await rows("insert into wow_records(workspace_id,store,record_id,revision,updated_by,payload) values($1,'products','9',1,$2,'{}')",[workspace,owner.userId]);
    await rows("insert into wow_gallery_listings(workspace_id,product_id,published) values($1,'9',true)",[workspace]);
    await rows("select wow_gallery_enqueue_notice($1,$2,'stock.updated','9',1,null,'9',null,null)",[workspace,owner.userId]);
    await rows('select wow_notify.handoff(20)');
    const page=await fetch(worker,'showroom');
    assert.equal(page.items.length,1);
    const {event,recipient}=page.items[0];
    assert.equal(formatPushPayload(event,recipient).kind,'stock.updated');
    assert.deepEqual(await fetch(worker),empty);
    assert.deepEqual(await fetch(owner,'showroom'),empty);
    await db.exec('savepoint permissions');
    await rows("update wow_accounts set permissions=array['products.view','tasks.view'] where id=$1",[worker.userId]);
    assert.equal(await fetch(worker,'showroom'),null); // Permission changes revoke the session.
    await db.exec('rollback to permissions');
    await rows('update wow_gallery_listings set published=false');
    assert.deepEqual(await fetch(worker,'showroom'),{...empty,next:page.next});
  });
  await isolate('workflow authorization is checked again on read, including company opt-out',async()=>{
    const endpoint='https://fcm.googleapis.com/mark-robot/native/private-fixture-token-'+uuid();
    await value("select wow_service('push.subscribe',$1::jsonb)",[JSON.stringify({...worker,expectedSessionVersion:1,deviceId:uuid(),language:'en',
      endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,keys:{auth:Buffer.alloc(16,3).toString('base64url')}}})]);
    const def=uuid(),run=uuid(),graph={nodes:[{id:'task',type:'task',recipients:[{kind:'account',id:worker.userId}]}]};
    await rows("insert into wow_workflow.automation(wid,revision,push_enabled) values($1,1,true)",[workspace]);
    await rows("insert into wow_workflow.definitions(wid,id,title,revision,draft) values($1,$2,'private',1,'{}')",[workspace,def]);
    await rows("insert into wow_workflow.versions values($1,$2,1,'private',$3)",[workspace,def,JSON.stringify(graph)]);
    await rows(`insert into wow_workflow.runs(wid,id,definition,version,source_kind,source_id,source_revision,input,state,current_index,path)
      values($1,$2,$3,1,'manual','1',1,'{}','active',0,$4)`,[workspace,run,def,JSON.stringify(graph.nodes)]);
    await rows(`insert into wow_workflow.inbox(wid,run_id,node,recipient,kind,label,state)
      values($1,$2,'task',$3,'task','private','open')`,[workspace,run,worker.userId]);
    const page=await fetch(worker);
    assert.deepEqual(page.items.map(i=>i.event.kind),['workflow.task']);
    assert.deepEqual(page.items[0].event.details,{route:'workflows',tab:'inbox'});
    assert.deepEqual(await fetch(owner),empty);
    assert.deepEqual(await fetch(worker,'showroom'),empty);
    await rows("update wow_workflow.runs set input='{\"changed\":true}'");
    assert.deepEqual((await fetch(worker)).items,[]);
    await rows("update wow_workflow.runs set input='{}'");
    assert.deepEqual(await fetch(worker),page);
    await ageSession(worker);
    await rows("update wow_push_events set created_at=now()-interval '6 days' where record_store='workflow'");
    await rows("update wow_workflow.push_notices set created_at=now()-interval '6 days'");
    await rows("update wow_workflow.inbox set created_at=now()-interval '6 days'");
    assert.deepEqual(await fetch(worker),empty);
    assert.equal(await value('select wow_workflow.push_payload(id,wid,recipient) from wow_workflow.push_notices'),null);
    const history=()=>fetch(worker,'accounting','',{history:true});
    assert.deepEqual((await history()).items.map(i=>i.event.id),[page.items[0].event.id]);
    await db.exec('savepoint stale');
    await rows("update wow_workflow.runs set input='{\"changed\":true}'");
    assert.deepEqual((await history()).items,[]);
    await db.exec('rollback to stale');
    await rows("update wow_workflow.inbox set state='done'");
    assert.deepEqual((await history()).items,[]);
    await db.exec('rollback to stale');
    await rows("update wow_push_jobs set status='dead'");
    assert.deepEqual((await history()).items,[]);
    await db.exec('rollback to stale');
    await rows('update wow_workflow.automation set push_enabled=false');
    await rows('update wow_workflow.automation set push_enabled=true');
    assert.deepEqual((await fetch(worker)).items,[]);
    assert.deepEqual((await history()).items,[]);
  });
  await isolate('suspended owner',async()=>{
    await account('owner');
    await rows("update wow_accounts set status='suspended' where id=$1",[owner.userId]);
    assert.equal(await fetch(),null);
  });
  for(const [label,sql,actor=owner] of [
    ['disabled push','update wow_push_control set enabled=false'],
    ['suspended workspace',"update wow_workspaces set status='suspended'"],
    ['expired employee',"update wow_accounts set expires_at=now()-interval '1 minute' where role='custom'",worker],
    ['blocked device','update wow_account_installations set blocked=true'],
    ['revoked worker device','delete from wow_worker_access.devices',worker],
    ['revoked session','update wow_sessions set closed_at=now()'],
    ['expired provider session','update auth.sessions set not_after=now()'],
    ['new session epoch','update wow_accounts set session_version=session_version+1'],
    ['idle employee',"update wow_sessions set last_active_at=now()-interval '31 minutes'",worker],
    ['revoked app',"insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) select id,'accounting',false,'{}',1,now() from wow_workspaces"],
    ['revoked member app',"insert into wow_apps.member_limits(workspace_id,account_id,owner_denied,changed_by) select workspace_id,id,array['accounting'],id from wow_accounts",worker]
  ])await isolate(label,async()=>{
    await rows(sql);
    assert.equal(await fetch(actor),null);
    assert.equal(await fetch(actor,'accounting','',{history:true}),null);
  });
});
