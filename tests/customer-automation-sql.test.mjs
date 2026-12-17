import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createCustomerAutomation} from '../supabase/functions/wow-cloud/modules/customer-automation.mjs';
import {createMarkInvoice} from '../supabase/functions/wow-cloud/modules/mark-invoice.mjs';
import {createStatementDelivery} from '../supabase/functions/wow-cloud/modules/statement-delivery.mjs';
import {mailFormat} from '../supabase/functions/wow-cloud/modules/email-template.mjs';

const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
const phone='+905551234567';
const on={whatsapp:true,sms:true},off={whatsapp:false,sms:false};
const consent={customerId:7,phone,blocked:false,...on};
const invoice=id=>({id,invNo:'PRO-'+id,companyId:7,companyName:'Fixture buyer',currency:'USD',
  items:[{name:'Desk',qty:1,priceUSD:25,totalUSD:25}],subtotalUSD:25,grandTotal:25,printLang:'en'});
const put=id=>({kind:'put',store:'invoices',baseRevision:0,id});

async function tenant(db){
  const workspace=randomUUID();
  const run=(sql,args)=>db.query(sql,args);
  const value=async(expr,args)=>(await run('select '+expr+' as result',args)).rows[0].result;
  await run('insert into public.wow_workspaces(id,name) values($1,$2)',[workspace,'Fixture shop '+workspace]);
  await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[workspace]);
  async function member(role,permissions=[]){
    const userId=randomUUID(),sessionId=randomUUID(),email=userId+'@fixture.invalid';
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await run('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
      [userId,workspace,email,'fixture'+userId.slice(0,8),role,permissions]);
    await run('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    return {userId,sessionId};
  }
  const owner=await member('owner');
  const insert=(store,payload)=>run('insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,$2,$3::jsonb,$4::jsonb,1,$5)',
    [workspace,store,JSON.stringify(payload.id),JSON.stringify(payload),owner.userId]);
  await insert('companies',{id:7,name:'Fixture buyer',phone:'+90 (555) 123 45 67'});
  const settings=(action,params={},actor=owner)=>value('public.wow_customer_automation($1,$2::jsonb)',
    [action,JSON.stringify({...actor,workspaceId:workspace,providers:on,...params})]);
  const save=(revision,changes,extra={})=>settings('set',{revision,...on,changes,...extra});
  const worker=(action,data)=>value('public.wow_mark_invoice($1,$2::jsonb)',[action,JSON.stringify(data)]);
  const claim=invoiceId=>worker('claim',{workspace,invoiceId,mailFormat});
  const recheck=id=>worker('recheck',{id});
  const dispatch=id=>run('select wow_mail.automate_invoices($1::uuid,$2::uuid,$3::uuid,$4::jsonb)',
    [workspace,owner.userId,owner.sessionId,JSON.stringify([put(id)])]);
  const create=async(id,overrides={})=>{
    await insert('invoices',{...invoice(id),...overrides});
    await dispatch(id);
  };
  const jobs=async id=>(await run('select channel,status,automatic,destination from wow_mail.invoice_deliveries where workspace=$1 and invoice_id=$2::jsonb order by channel',
    [workspace,JSON.stringify(id)])).rows;
  const commit=(id,origin,batchId=randomUUID(),baseRevision=0)=>value("public.wow_service('sync.commit',$1::jsonb)",[JSON.stringify({
    ...owner,expectedSessionVersion:1,origin,batchId,requestHash:'b'.repeat(64),deviceId:'automation-fixture',projected:[],
    operations:[{...put(id),baseRevision,value:invoice(id)}]})]);
  return {workspace,member,owner,settings,save,claim,recheck,dispatch,create,jobs,commit,insert,worker};
}

test('customer automation in a fully migrated, memory-only database',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const {migrations}=JSON.parse(await read('release.json'));
  assert.ok(migrations.includes('modules/customer-automation.sql'));
  for(const path of migrations.slice(1))await db.exec(await read(path));
  await db.exec(await read('modules/customer-automation.sql'));

  await t.test('browser roles cannot use the RPC and only the workspace owner can change consent',async()=>{
    const f=await tenant(db),other=await tenant(db);
    assert.equal((await db.query("select count(*)::int n from pg_class where relnamespace='wow_mail'::regnamespace and relname in ('customer_permissions','customer_rules') and relrowsecurity")).rows[0].n,2);
    const staff=await f.member('custom',['customers.view','invoices.view','invoices.export','communications.view','communications.edit','communications.export']);
    for(const role of ['anon','authenticated','service_role']){
      await db.exec('set role '+role);
      try{
        for(const table of ['customer_rules','customer_permissions','invoice_deliveries']){
          await assert.rejects(db.query('select * from wow_mail.'+table),/permission denied/);
        }
        await assert.rejects(f.dispatch(502),/permission denied/);
        if(role!=='service_role'){
          await assert.rejects(f.settings('get'),/permission denied/);
          await assert.rejects(f.save(0,[consent]),/permission denied/);
          continue;
        }
        for(const actor of [staff,other.owner]){
          await assert.rejects(f.settings('get',{},actor),/ACCESS_DENIED/);
          await assert.rejects(f.settings('set',{revision:0,...on,changes:[consent]},actor),/ACCESS_DENIED/);
        }
        const initial=await f.settings('get');
        assert.equal(initial.revision,0);
        assert.equal(initial.sms,false);
        assert.equal(initial.whatsapp,false);
        assert.deepEqual(initial.customers.map(({customerId,phone,name})=>({customerId,phone,name})),[{customerId:7,phone,name:'Fixture buyer'}]);
        assert.equal((await f.save(0,[consent])).revision,1);
        assert.equal((await other.settings('get')).revision,0);
      }finally{await db.exec('reset role');}
    }
    await db.query("update wow_apps.access set enabled=false where workspace_id=$1 and app_id='management'",[f.workspace]);
    await assert.rejects(f.settings('get'),/APP_ACCESS_DENIED/);
    await assert.rejects(f.save(1,[],off),/APP_ACCESS_DENIED/);
  });

  await t.test('stale edits, mismatched phone, unavailable providers and conflicting consent fail atomically',async()=>{
    const f=await tenant(db);
    await assert.rejects(f.save(0,[consent],{providers:{...on,sms:false}}),/PROVIDER_NOT_CONFIGURED/);
    await assert.rejects(f.save(0,[{...consent,phone:'+905551234568'}]),/CONFLICT/);
    await assert.rejects(f.save(0,[consent,consent]),/INVALID_REQUEST/);
    await assert.rejects(f.save(0,[{...consent,blocked:true}]),/INVALID_REQUEST/);
    assert.equal((await f.settings('get')).revision,0);
    await f.save(0,[consent]);
    await assert.rejects(f.save(0,[],off),/CONFLICT/);
    await f.create(502);
    const disabled=await f.save(1,[],{...off,providers:off});
    assert.equal(disabled.whatsapp,false);
    assert.equal(disabled.sms,false);
    assert.equal((await f.claim(502)).id,undefined);
    await f.create(503);
    assert.deepEqual(await f.jobs(503),[]);
    await f.save(2,[]);
    assert.equal((await f.claim(502)).id,undefined);
    assert.equal((await f.claim(503)).id,undefined);
  });

  await t.test('one new pro forma reaches the two selected transports once via the existing background worker',async()=>{
    const f=await tenant(db),calls=[];
    const moduleRpc=async(name,action,params)=>{
      assert.ok(['wow_mark_invoice','wow_customer_automation'].includes(name));
      return (await db.query('select public.'+name+'($1,$2::jsonb) as result',[action,JSON.stringify(params)])).rows[0].result;
    };
    const send=async(url,req)=>{
      calls.push(url.split('/').at(url.endsWith('/json')?-2:-1));
      if(url.endsWith('/get-sender/json')){
        return Response.json({response:{status:{code:200},senders:{sender:['Fixture']}}});
      }
      if(url.endsWith('/send-sms/json')){
        const {message,sender}=JSON.parse(req.body).request.order;
        assert.equal(sender,'Fixture');
        assert.deepEqual(message.receipents.number,['905551234567']);assert.match(message.text,/PRO-511/);
        return Response.json({response:{status:{code:200},order:{id:'511'}}});
      }
      if(url.endsWith('/media'))return Response.json({id:'113'});
      assert.ok(url.endsWith('/messages'));assert.equal(JSON.parse(req.body).to,phone);
      return Response.json({messages:[{id:'wa-511'}]});
    };
    const delivery=createStatementDelivery({moduleRpc,fetch:send,config:{waEnabled:true,waToken:'fixture',
      waPhone:'111',waVersion:'v22.0',waWorkspace:f.workspace,waInvoiceTemplate:'sample_template',waLocale:'en'}});
    const customerAutomation=createCustomerAutomation({moduleRpc,delivery,fetch:send,config:{enabled:true,
      tenants:JSON.stringify({[f.workspace]:{apiKey:'a'.repeat(32),apiHash:'b'.repeat(64),sender:'Fixture'}})}});
    const worker=createMarkInvoice({moduleRpc,delivery,customerAutomation,renderPdf:async()=>({pdf:btoa('test file')})});
    const action='customerAutomation.set';
    const reply=await customerAutomation.actions[action]({actor:f.owner,
      body:{action,workspaceId:f.workspace,revision:0,...on,changes:[consent]}});
    assert.deepEqual(reply.providers,on);
    await f.commit(511,'live');assert.equal(calls.length,0);
    for(let i=0;i<3;i++)await worker.process({workspace:f.workspace,invoiceId:511});
    assert.deepEqual((await f.jobs(511)).map(x=>x.status),['accepted','accepted']);
    assert.deepEqual(calls.sort(),['get-sender','media','messages','send-sms']);
  });

  await t.test('only newly committed live invoices queue once per consented channel',async()=>{
    const f=await tenant(db);
    await f.create(501);
    await f.save(0,[]);
    await f.create(502);
    await f.save(1,[{...consent,sms:false}]);
    await f.commit(503,'bootstrap');
    await f.commit(504,'restore');
    await f.commit(504,'live',randomUUID(),1);
    await f.create(505,{status:'draft'});
    const batch=randomUUID();
    await f.commit(506,'live',batch);
    assert.deepEqual(await f.jobs(506),[{channel:'whatsapp',status:'queued',automatic:true,destination:phone}]);
    await f.commit(506,'live',batch);
    for(const id of [501,502,503,504,505])assert.deepEqual(await f.jobs(id),[],'invoice '+id);
    assert.deepEqual(await f.jobs(506),[{channel:'whatsapp',status:'queued',automatic:true,destination:phone}]);
    const job=await f.claim(506);
    assert.equal(job.channel,'whatsapp');
    assert.equal((await f.recheck(job.id)).valid,true);
    await f.save(2,[{...consent,...off}]);
    assert.notEqual((await f.recheck(job.id)).valid,true);
    await f.create(507);
    assert.deepEqual(await f.jobs(507),[]);
  });

  await t.test('blocking a buyer stops both a claimed job and its queued sibling',async()=>{
    const f=await tenant(db);
    await f.save(0,[consent]);
    await f.create(502);
    await f.dispatch(502);
    assert.deepEqual(await f.jobs(502),['sms','whatsapp'].map(channel=>({channel,status:'queued',automatic:true,destination:phone})));
    const job=await f.claim(502);
    assert.equal((await f.recheck(job.id)).valid,true);
    const blocked=await f.save(1,[{...consent,...off,blocked:true}]);
    assert.equal(blocked.customers[0].blocked,true);
    assert.notEqual((await f.recheck(job.id)).valid,true);
    assert.equal((await f.claim(502)).id,undefined);
    await f.create(503);
    assert.deepEqual(await f.jobs(503),[]);
    await f.save(2,[{...consent,...off}]);
    assert.equal((await f.claim(502)).id,undefined);
    await f.create(504);
    assert.deepEqual(await f.jobs(504),[]);
  });

  await t.test('a block covers duplicate contacts with the same normalized phone even after reactivation',async()=>{
    const f=await tenant(db);
    await f.insert('companies',{id:8,name:'Alternate buyer',phone:'٠٠٩٠ ٥٥٥ ١٢٣ ٤٥ ٦٧'});
    const alias={...consent,customerId:8};
    await f.save(0,[consent,alias]);
    await f.create(502);
    const job=await f.claim(502);
    assert.equal((await f.recheck(job.id)).valid,true);
    await f.save(1,[{...alias,...off,blocked:true}]);
    await f.create(503);
    assert.deepEqual(await f.jobs(503),[]);
    await f.save(2,[{...alias,...off}]);
    assert.notEqual((await f.recheck(job.id)).valid,true);
    assert.equal((await f.claim(502)).id,undefined);
    await f.create(504);
    assert.equal((await f.jobs(504)).length,2);
  });

  await t.test('changed numbers and revoked sessions cannot reuse a previous authorization',async()=>{
    const f=await tenant(db);
    await f.save(0,[{...consent,whatsapp:false}]);
    await f.create(502);
    const job=await f.claim(502);
    assert.equal(job.channel,'sms');
    assert.equal((await f.recheck(job.id)).valid,true);
    await db.query("update public.wow_records set payload=jsonb_set(payload,'{phone}',to_jsonb($2::text)), revision=revision+1 where workspace_id=$1 and store='companies'",
      [f.workspace,'+905551234568']);
    assert.notEqual((await f.recheck(job.id)).valid,true);
    await f.create(503);
    assert.deepEqual(await f.jobs(503),[]);
    await db.query('update public.wow_accounts set session_version=session_version+1 where id=$1',[f.owner.userId]);
    await assert.rejects(f.settings('get'),/SESSION_REVOKED/);
    await assert.rejects(f.save(1,[],off),/SESSION_REVOKED/);
  });

  await t.test('mismatched buyers are skipped and both channels share the daily reservation limit',async()=>{
    const f=await tenant(db);
    await f.save(0,[consent]);
    await f.create(501,{companyName:'Different buyer'});
    assert.deepEqual(await f.jobs(501),[]);
    for(let id=502;id<552;id++)await f.create(id);
    await f.commit(552,'live');
    const count=await db.query('select count(*)::int n from wow_mail.invoice_deliveries where workspace=$1 and automatic',[f.workspace]);
    assert.equal(count.rows[0].n,100);
    assert.deepEqual(await f.jobs(552),[]);
    const saved=await db.query("select revision from public.wow_records where workspace_id=$1 and store='invoices' and record_id='552'::jsonb",[f.workspace]);
    assert.equal(Number(saved.rows[0].revision),1);
  });
  await t.test('re-enabling SMS preserves revocation and allows only new SMS jobs',async()=>{
    const f=await tenant(db);
    await f.save(0,[consent]);
    await f.commit(610,'live');
    await f.save(1,[],{...on,sms:false});
    await f.save(2,[],on);
    assert.deepEqual((await f.jobs(610)).map(x=>x.status),['cancelled','queued']);
    const j=await f.claim(610);assert.equal(j.channel,'whatsapp');
    assert.equal((await f.recheck(j.id)).valid,true);
    assert.equal((await f.claim(610)).id,undefined);
    await f.commit(611,'live');
    assert.equal((await f.jobs(611)).length,2);
  });
  await t.test('changing a client phone cannot reroute a claimed notice after restoring the old number',async()=>{
    const f=await tenant(db);
    await f.save(0,[consent]);
    await f.commit(620,'live');
    const j=await f.claim(620);
    for(const num of ['+905551234568',phone]){
      await db.query("update public.wow_records set payload=jsonb_set(payload,'{phone}',to_jsonb($2::text)), revision=revision+1 where workspace_id=$1 and store='companies'",[f.workspace,num]);
    }
    assert.notEqual((await f.recheck(j.id)).valid,true);
    assert.equal((await f.claim(620)).id,undefined);
  });
  await t.test('a block is scoped to its company even with identical customer ids and numbers',async()=>{
    const a=await tenant(db), b=await tenant(db);
    await a.save(0,[{...consent,...off,blocked:true}]); await b.save(0,[consent]);
    await a.commit(630,'live');await b.commit(630,'live');
    assert.equal((await a.jobs(630)).length,0);assert.equal((await b.jobs(630)).length,2);
    await assert.rejects(b.settings('get',{},a.owner),/ACCESS_DENIED/);
  });
  await t.test('cancelling a queued invoice suppresses both channels before transmission',async()=>{
    const f=await tenant(db);
    await f.save(0,[consent]); await f.commit(640,'live');const j=await f.claim(640);
    await db.query("update public.wow_records set payload=payload || '{\"cancelled\":true}'::jsonb,revision=revision+1 where workspace_id=$1 and store='invoices'",[f.workspace]);
    assert.notEqual((await f.recheck(j.id)).valid,true);assert.equal((await f.claim(640)).id,undefined);
  });
  await t.test('duplicate submission of same sync batch creates one job per channel even after completion',async()=>{
    const f=await tenant(db);await f.save(0,[consent]);const batch=randomUUID();
    await f.commit(650,'live',batch);
    for(let n=0;n<2;n++){
      const job=await f.claim(650);assert.ok(job.id);
      await f.worker('finish',{id:job.id,status:'accepted',receipt:'fixture-'+n});
    }
    await f.commit(650,'live',batch);
    assert.deepEqual((await f.jobs(650)).map(x=>x.status),['accepted','accepted']);
    assert.equal((await f.claim(650)).id,undefined);
  });
});
