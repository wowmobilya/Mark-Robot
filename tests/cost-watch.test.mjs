import {test} from 'node:test';
import {createHandler} from '../supabase/functions/mark-cost-watch/service.mjs';
import {z} from '../supabase/node_modules/zod/index.js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

test('cost watch warns before renewal and before quota exhaustion without repeating a band',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const q=async(text,args)=>(await db.query(text,args)).rows[0];
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const module of ['platform-companies','provider-usage','hosting-billing','cost-watch']){
  await db.exec(await readFile(new URL('../supabase/modules/'+module+'.sql',import.meta.url),'utf8'));
 }
 // Anchor all dates to the billing clock, even when the test runner uses UTC.
 await db.exec(`set timezone='Europe/Istanbul';
  insert into wow_ops.hosting_billing_provider(singleton,period_start,period_end,due_date,verified_at,plan,subtotal,estimated_tax,currency,spend_cap_enabled)
  values(true,current_date-20,current_date+8,current_date+8,now(),'Pro',25,5,'USD',true);
  insert into mark_cost.invoices(provider,reference,issued_on,amount,currency,state,observed_at,source)
  values('supabase',sha256('previous'),current_date-20,30,'USD','paid',now(),'dashboard');
  update mark_cost.worker set turn_at=now(), cf_state='current', mail='failed', mail_result='domain';`);
 for(const [days,pct,reminders,bands] of [[8,79.99,0,0],[7,80,1,1],[6,94.99,1,1],[2,95,1,2],[1,99.99,2,2],[0,100,2,3]]){
  await q('update wow_ops.hosting_billing_provider set due_date=current_date+$1::int,estimated_tax=$2',[days,days<=2?5.01:5]);
  await q('update mark_cost.worker set turn_bytes=($1::numeric*10000000000)::bigint',[pct]);
  await db.exec('select mark_cost.detect();select mark_cost.detect();');
  const seen=await q(`select count(*) filter(where provider='supabase' and kind='due')::int as due,
     count(*) filter(where provider='supabase' and kind='increase')::int as increase,
     count(*) filter(where provider='cloudflare' and kind='quota')::int as quota from mark_cost.warnings`);
  assert.deepEqual(seen,{due:reminders,increase:days<=2?1:0,quota:bands},'day '+days+' at '+pct+'%');
 }
});

test('private invoice scope, monotonic evidence, fixed worker, one-time delivery and early warnings',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const sql=async(q,args)=>(await db.query(q,args)).rows[0];
 const load=async m=>db.exec(await readFile(new URL('../supabase/modules/'+m+'.sql',import.meta.url),'utf8'));
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch','cost-watch','cost-watch-schedule'])await load(m);
 const uid=randomUUID(),sid=randomUUID(),member=randomUUID(),sid2=randomUUID();
 await sql('insert into auth.users(id,email_confirmed_at) values($1,now()),($2,now())',[uid,member]);
 await sql('insert into auth.sessions(id,user_id) values($1,$2),($3,$4)',[sid,uid,sid2,member]);
 await sql('insert into public.wow_platform_owners(user_id) values($1)',[uid]);
 await sql("update mark_cost.worker set mailbox='only@example.org',recipient=sha256(convert_to($1,'UTF8'))",[uid]);
 const sign=async(id,session)=>{
  await db.exec('reset role');await sql("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,session_id:session})]);
  await db.exec('set role authenticated');
 };
 const watch=async()=>(await sql('select public.wow_billing_watch() as data')).data;
 await db.exec('set role anon');await assert.rejects(watch(),/permission denied/);
 await sign(member,sid2);await assert.rejects(watch(),/ACCESS_DENIED/);
 await sign(uid,sid2);await assert.rejects(watch(),/ACCESS_DENIED/);
 await sign(uid,sid);assert.equal((await watch()).providers.length,6);
 await assert.rejects(sql('select * from mark_cost.worker'),/permission denied/);
 await assert.rejects(sql("select public.mark_cost_worker('claim',gen_random_uuid(),'{}')"),/permission denied/);
 await db.exec('reset role');
 const invoice=(a,s="paid",sec=0)=>sql("select mark_cost.record_invoice('supabase','private-id',current_date-20,null,$1,'USD',$2,now()+$3*interval '1 second','dashboard') as saved",[a,s,sec]);
 assert.equal((await invoice(20)).saved,true);
 assert.equal((await invoice(26,'paid',2)).saved,false);
 assert.equal((await invoice(20,'open',2)).saved,false);
 assert.equal((await invoice(20,'paid',-10)).saved,false);
 await db.exec(`insert into wow_ops.hosting_billing_provider(singleton,period_start,period_end,due_date,verified_at,plan,subtotal,estimated_tax,currency,spend_cap_enabled)
 values(true,current_date-20,current_date+5,current_date+5,now(),'Pro',21,2,'USD',false);
 insert into wow_limits.provider_usage values(true,current_date-20,current_date+5,now(),'[{"key":"egress_gb","used":96,"limit":100}]');
 update public.wow_push_control set project_origin='https://sldthbnigivpsqixccah.supabase.co' where singleton;`);
 const work=async(op,ticket,data={})=>(await sql("select public.mark_cost_worker($1,$2,$3) as data",[op,ticket,JSON.stringify(data)])).data;
 async function wake(){
  const r=await sql('select mark_cost.wake() id');assert.ok(r.id);
  assert.equal((await sql('select mark_cost.wake() id')).id,null);
  const {token,url}=await sql("select headers->>'x-watch-ticket' token,url from net.local_test_calls order by id desc limit 1");
  assert.equal(url,'https://sldthbnigivpsqixccah.supabase.co/functions/v1/mark-cost-watch');
  assert.equal((await work('claim',randomUUID())).accepted,false);
  assert.equal((await work('claim',token)).accepted,true);
  assert.equal((await work('claim',token)).accepted,false);return token;
 }
 const token=await wake();
 const report={turnBytes:0,cfBilling:'denied',invoices:[],resend:null,resendState:'unavailable',canMail:true};
 const first=await work('observe',token,report);
 assert.ok(first.batch);assert.equal(first.to,'only@example.org');
 for(const k of ['increase','due','cap','quota','forecast','missing'])assert.ok(first.warnings.some(r=>r.kind===k),k);
 assert.equal((await work('observe',token,report)).accepted,false);
 assert.equal((await work('finish',token,{batch:first.batch,state:'failed'})).accepted,true);
 await sql("update mark_cost.worker set wake_at=now()-interval '1 hour'");
 const next=await wake();
 assert.equal((await work('observe',next,report)).batch,first.batch);
 assert.equal((await work('finish',next,{batch:first.batch,state:'sent'})).accepted,true);
 assert.equal((await work('finish',next,{batch:first.batch,state:'sent'})).accepted,false);
 await sql("update mark_cost.worker set wake_at=now()-interval '1 hour'");
 const once=await wake();
 assert.equal((await work('observe',once,report)).batch,undefined);
 await sign(uid,sid);const r=await watch();assert.equal(r.mail,'sent');assert.equal(r.turn.bytes,0);
 assert.equal(r.providers.find(p=>p.provider==='cloudflare').observedAt,null,'TURN must not timestamp an unverified bill');
 assert.equal(r.invoices[0].amount,20);assert.equal(r.invoices[0].status,'paid');
 assert.doesNotMatch(JSON.stringify(r),/private-id|nonce|ticket|reference|@/);
 await assert.rejects(sql('select * from mark_cost.personal'),/permission denied/);
 await db.exec('reset role');
 const record=(status,days,amount,ref,service='software',dest='only@example.org',label='Cloud Studio',age=1)=>sql(`
   select mark_cost.record_personal(encode(sha256(convert_to($1,'UTF8')),'hex'),encode(sha256(convert_to($2,'UTF8')),'hex'),
    encode(sha256(convert_to($3,'UTF8')),'hex'),$4,(now() at time zone 'Europe/Istanbul')::date-1,
     date_trunc('day',now())-interval '1 hour' * $5,$6,$7,case when $7::numeric is null then null else 'USD' end,
     (now() at time zone 'Europe/Istanbul')::date+$8::int) saved`,[dest,service,ref,label,age,status,amount,days]);
 await assert.rejects(record('paid',5,80,'r1','software','other@example.org'),/OWNER_UNAVAILABLE/);
 await assert.rejects(record('paid',5,80,'r1','software','only@example.org','https://link'),/check constraint/);
 await assert.rejects(record('paid',5,null,'r1'),/check constraint/);
 assert.equal((await record('paid',5,80,'r1')).saved,true);
 assert.equal((await record('paid',5,80,'r1')).saved,false);
 await assert.rejects(record('paid',5,75,'r1'),/CONFLICTING_EVIDENCE/);
 await record('renewal',1,16,'r2','another');
 await record('ending',1,null,'r3','another','only@example.org','Second app',0);
 await db.exec('select mark_cost.detect();select mark_cost.detect()');
 assert.equal((await sql("select count(*)::int n from mark_cost.warnings where provider='personal'")).n,1);
 await sign(uid,sid);
 const privateView=await watch();assert.equal(privateView.personal.length,3);
 assert.equal(privateView.invoices.length,1);
 assert.equal(privateView.personal.find(i=>i.status==='renewal').nextOn,null);
 assert.ok(privateView.alerts.some(i=>i.provider==='personal'&&i.kind==='review'));
 assert.doesNotMatch(JSON.stringify(privateView),/owner_key|service_key|reference|@/);
 await db.exec('reset role');
 await sql('insert into public.wow_platform_owners(user_id) values($1)',[member]);
 await sign(member,sid2);const separate=await watch();
 assert.equal(separate.personal,undefined);assert(!separate.alerts.some(w=>w.provider==='personal'));
 await db.exec('reset role');
 const statement=(acct,amount,used,seconds)=>sql(`select mark_cost.record_statement(
   encode(sha256(convert_to('only@example.org','UTF8')),'hex'),encode(sha256(convert_to($1,'UTF8')),'hex'),'cloudflare',
   now()+$4*interval '1 second',true,current_date+5,date_trunc('month',now() at time zone 'UTC')::date,
   $2,$3,0,1000,10,null) saved`,[acct,amount,used,seconds]);
 assert.equal((await statement('tenant_a',0,0,-9)).saved,true);
 await assert.rejects(statement('tenant_b',10,888,-7),/PROVIDER_MISMATCH/);
 assert.equal((await statement('tenant_a',10,300,-18)).saved,false);
 await assert.rejects(statement('tenant_a',-1,300,-7),/check constraint/);
 assert.equal((await statement('tenant_a',8,810,-3)).saved,true);
 await db.exec("select mark_cost.detect(); select mark_cost.detect()");
 assert.equal((await sql("select count(*)::int n from mark_cost.warnings where owner_key is not null and provider='cloudflare'")).n,4);
 await sign(uid,sid);const visible=await watch();
 assert.equal(visible.statements[0].amount,8);assert.equal(visible.statements[0].usedGB,810);
 assert.equal(visible.invoices.length,1);assert.doesNotMatch(JSON.stringify(visible),/tenant_a|account_key/);
 await assert.rejects(sql("select * from mark_cost.statements"),/permission denied/);
 await sign(member,sid2);assert.equal((await watch()).statements,undefined);
 await db.exec('reset role');
 const {period,pin}=await sql("select to_char(now() at time zone 'UTC','YYYY-MM-01') period,encode(sha256(convert_to('tenant_a','UTF8')),'hex') pin");
 const observe=async fields=>{
  await db.exec("reset role;update mark_cost.worker set wake_at=now()-interval '1 hour'");
  const result=await work('observe',await wake(),{...report,turnPeriod:period,cfBilling:'current',canMail:false,...fields});
  assert.equal(result.accepted,true);
  await sign(uid,sid);
  return watch();
 };
 const realtime={state:'current',accountPin:pin,period,amount:9.75};
 const readings={turnState:'ok',turnBytes:120,turnAudioBytes:24,turnVideoBytes:82,realtime};
 const all=await observe(readings);
 assert.equal(all.turn.bytes,120);assert.equal(all.turnCheck.audioBytes,24);assert.equal(all.turnCheck.videoBytes,82);
 assert.equal(all.realtime.amount,9.75);assert.equal(all.statements[0].amount,8);
 assert.equal(all.invoices.length,1);assert(!JSON.stringify(all).includes(pin));
 await sign(member,sid2);assert.equal((await watch()).realtime,undefined);
 await observe(readings);await db.exec('reset role');
 const increases=async()=>(await sql("select count(*)::int n from mark_cost.warnings where owner_key is not null and provider='cloudflare' and kind='increase'")).n;
 assert.equal(await increases(),2);
 await db.exec("update mark_cost.worker set turn_at=now()-interval '40 days';delete from mark_cost.warnings where provider='cloudflare' and kind='missing'");
 const noData=await observe({turnState:'no_samples',turnBytes:null,realtime:{...realtime,accountPin:'a'.repeat(64),amount:99}});
 assert.equal(noData.turn,null);assert.equal(noData.turnCheck.state,'no_samples');assert.equal(noData.realtime.state,'unavailable');
 assert(!noData.alerts.some(x=>x.kind==='missing'&&x.provider==='cloudflare'));
 await db.exec('reset role');assert.equal(await increases(),2);
 assert.equal((await observe({...readings,turnPeriod:'2001-01-01'})).turn,null);
 assert.equal((await observe({...readings,turnState:'denied'})).turnCheck.state,'denied');
 assert.equal((await observe({...readings,turnVideoBytes:121})).turnCheck.videoBytes,null);
 await db.exec('reset role;delete from auth.sessions;');await sign(uid,sid);await assert.rejects(watch(),/ACCESS_DENIED/);
});

test('only confirmed active risks are re-armed on sender recovery, without another push or destination change',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const q=async(text,args)=>(await db.query(text,args)).rows[0];
 await db.exec("set timezone='Europe/Istanbul';create schema if not exists wow_ops;create schema if not exists wow_limits;");
 const load=async m=>db.exec(await readFile(new URL('../supabase/modules/'+m+'.sql',import.meta.url),'utf8'));
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch','cost-watch-schedule'])await load(m);
 const uid=randomUUID();
 await q('insert into auth.users(id,email_confirmed_at) values($1,now())',[uid]);
 await q('insert into public.wow_platform_owners(user_id) values($1)',[uid]);
 await q("update mark_cost.worker set mailbox='only@example.org',recipient=sha256(convert_to($1,'UTF8'))",[uid]);
 await db.exec(`insert into wow_ops.hosting_billing_provider(singleton,period_start,period_end,due_date,verified_at,plan,subtotal,estimated_tax,currency,spend_cap_enabled)
  values(true,current_date-22,current_date+6,current_date+6,now(),'Pro',25,5,'USD',true);
  update public.wow_push_control set project_origin='https://sldthbnigivpsqixccah.supabase.co' where singleton`);
 const rpc=async(op,ticket,data={})=>(await q("select public.mark_cost_worker($1,$2,$3) r",[op,ticket,JSON.stringify(data)])).r;
 const cycle=async(check,verified,cfBilling='current')=>{
  await db.exec("update mark_cost.worker set wake_at=now()-interval '1 hour';select mark_cost.wake()");
  const {ticket}=await q("select headers->>'x-watch-ticket' ticket from net.local_test_calls order by id desc limit 1");
  assert.equal((await rpc('claim',ticket)).checkDomain,check);
  const report={turnBytes:0,cfBilling,invoices:[],resend:{},resendState:'current',canMail:true,domainVerified:verified};
  return {ticket,...await rpc('observe',ticket,report)};
 };
 const first=await cycle(false,false,'denied');
 assert.ok(first.warnings.some(w=>w.provider==='cloudflare'&&w.kind==='missing'));
 assert.ok(first.warnings.some(w=>w.provider==='supabase'&&w.kind==='due'));
 await rpc('finish',first.ticket,{batch:first.batch,state:'failed',outcome:'domain'});
 // Simulate an older worker that discarded its rejected reservation ID.
 await q("update mark_cost.warnings set batch=$1,mail_for=null,created_at=now()-interval '9 hours'",[first.batch]);
 await q("update mark_cost.worker set reserved_at=now()-interval '8 hours'");
 await load('cost-watch');await load('cost-watch');
 assert.equal((await q('select count(*)::int n from mark_cost.warnings where batch is not null')).n,0);
 assert.equal((await cycle(true,'true')).batch,undefined);
 assert.equal((await cycle(true,false)).batch,undefined);
 await q("update mark_cost.worker set mailbox='other@example.org'");
 assert.equal((await cycle(true,true)).batch,undefined);
 await q("update mark_cost.worker set mailbox='only@example.org',mail_result='domain'");
 const recovered=await cycle(true,true);
 assert.ok(recovered.batch);assert.notEqual(recovered.batch,first.batch);
 assert.deepEqual(recovered.warnings,[{provider:'supabase',kind:'due'}]);
 assert.equal((await q("select count(*)::int n from mark_cost.warnings where created_at>now()-interval '6 hours'")).n,0);
 await rpc('finish',recovered.ticket,{batch:recovered.batch,state:'failed',outcome:'domain',verified:true});
 assert.equal((await cycle(false,true)).batch,undefined,'cooldown even for a contradictory verified state');
 await q("update mark_cost.worker set domain_retry_at=now()-interval '1 minute'");
 const retried=await cycle(true,true);
 assert.deepEqual(retried.warnings,recovered.warnings);
 await rpc('finish',retried.ticket,{batch:retried.batch,state:'sent'});
 assert.equal((await cycle(false,false)).batch,undefined);
 assert.equal((await q('select count(*)::int n from mark_cost.warnings where delivered_at is not null')).n,1);
});

test('monthly relay projection uses UTC elapsed time and never counts the previous month or first day',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch']){
  await db.exec(await readFile(new URL('../supabase/modules/'+m+'.sql',import.meta.url),'utf8'));
 }
 // Bind the clock only in the in-memory test database.
 const src=(await db.query("select pg_get_functiondef('mark_cost.detect()'::regprocedure) def")).rows[0].def;
 await db.exec(src.replaceAll('now()', "current_setting('test.clock')::timestamptz"));
 for(const [instant,reading,gb,expected] of [
  ['2026-12-01 00:12','2026-11-30 23:59',999,0],
  ['2026-12-01 23:59','2026-12-01 23:59',400,0],
  ['2026-12-10 00:00','2026-12-09 20:00',500,0],
  ['2026-12-10 00:00','2026-12-10 00:00',200,0],
  ['2026-12-10 00:00','2026-12-10 00:00',310,1],
  ['2026-12-10 00:00','2026-12-10 00:00',490,1]
 ]){
  await db.query("select set_config('test.clock',$1,false)",[instant+'+00']);
  await db.query('update mark_cost.worker set turn_at=$1,turn_bytes=$2',[reading+'+00',gb*1e9]);
  await db.exec('select mark_cost.detect()');
  assert.equal((await db.query("select count(*)::int n from mark_cost.warnings where provider='cloudflare' and kind='forecast'")).rows[0].n,expected);
 }
});

test('Resend forecast waits for reliable UTC resets and distinguishes old invoices still due',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch'])
  await db.exec(await readFile(new URL('../supabase/modules/'+m+'.sql',import.meta.url),'utf8'));
 const src=(await db.query("select pg_get_functiondef('mark_cost.detect()'::regprocedure) def")).rows[0].def;
 await db.exec(src.replaceAll('now()', "current_setting('test.clock')::timestamptz"));
 await db.exec("insert into mark_cost.invoices values('github',sha256('open invoice'),date '2026-09-01',date '2026-12-11',25,'USD','issued',now(),'dashboard')");
 for(const [hour,daily,monthly,reset,expected] of [
  [4,40,10,'2027-01-01',0],[8,20,40,'2026-12-25',0],[8,40,30,'2027-01-01',1],
  [9,45,41,'2027-01-01',2],[10,50,41,'2027-01-01',2]
 ]){
  const time='2026-12-10 '+String(hour).padStart(2,'0')+':00+00';
  await db.query("select set_config('test.clock',$1,false)",[time]);
  await db.query("update mark_cost.worker set resend_state='current',resend_at=$1,quota=$2",[time,JSON.stringify({
   daily:{used:daily,limit:100,resets_at:'2026-12-11T00:00:00Z'},
   monthly:{used:monthly,limit:100,resets_at:reset+'T00:00:00Z'}})]);
  await db.exec('select mark_cost.detect();select mark_cost.detect()');
  const row=(await db.query("select count(*) filter(where provider='resend' and kind='forecast')::int as forecasts,count(*) filter(where provider='github' and kind='due')::int as due from mark_cost.warnings")).rows[0];
  assert.deepEqual(row,{forecasts:expected,due:1});
 }
});

test('headless worker cycle stores one charge and mails only the pinned owner on a real change',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const one=async(sql,args)=>(await db.query(sql,args)).rows[0];
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch'])
  await db.exec(await readFile(new URL('../supabase/modules/'+m+'.sql',import.meta.url),'utf8'));
 const owner=randomUUID(),account='abc12300'.repeat(4),address='owner@example.org';
 await one('insert into auth.users(id,email_confirmed_at) values($1,now())',[owner]);
 await one('insert into public.wow_platform_owners(user_id) values($1)',[owner]);
 await one("update mark_cost.worker set mailbox=$1,recipient=sha256(convert_to($2,'UTF8'))",[address,owner]);
 await one("update public.wow_push_control set project_origin='https://sldthbnigivpsqixccah.supabase.co' where singleton");
 await one(`select mark_cost.record_statement(encode(sha256(convert_to($1,'UTF8')),'hex'),
  encode(sha256(convert_to($2,'UTF8')),'hex'),'cloudflare',now(),true,current_date+21,
  date_trunc('month',now() at time zone 'UTC')::date,0,0,0,1000,10,null)`,[address,account]);
 const now=new Date(),midnight=new Date(now.toISOString().slice(0,10)+'T00:00:00Z');
 const tomorrow=new Date(midnight.getTime()+86400000).toISOString();
 const q={used:3,limit:100,resets_at:tomorrow};
 const history={invoice_id:'inv123',type:'charge',amount:3.2,amount_to_pay:0,currency:'USD',status:'paid',occurred_at:midnight.toISOString()};
 const sum=egressBytes=>[{sum:{egressBytes}}];
 const url='https://12345678901234567890.supabase.co',sent=[],alerts=[];
 let amount=0,fail=false;
 const fetchImpl=async(path,init)=>{
  const body=init.body?JSON.parse(init.body):null;
  if(path===url+'/rest/v1/rpc/mark_cost_worker'){
   const ack=await one('select public.mark_cost_worker($1,$2,$3) ack',[body.op,body.ticket,JSON.stringify(body.data)]);
   if(ack.ack.warnings)alerts.push(ack.ack.warnings);
   return Response.json(ack.ack);
  }
  if(path===url+'/rest/v1/rpc/mark_cost_push')return Response.json({accepted:true,devices:[]});
  if(path==='https://api.resend.com/usage')return Response.json({object:'usage',emails:{daily:q,monthly:{...q,limit:3000}}});
  if(path==='https://api.resend.com/emails'){sent.push(body);return Response.json({id:randomUUID()});}
  if(path.endsWith('/graphql'))return Response.json({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:sum(128),audio:sum(32),video:sum(64)}]}}});
  if(path.endsWith('/billing/history?page=1&per_page=50'))return Response.json({success:true,errors:[],result:[history]});
  if(path.endsWith('/billable-usage')){
   if(fail)return new Response(null,{status:403});
   return Response.json({success:true,errors:[],messages:[],result:[{
    BillingAccountId:account,BillingCurrency:'USD',BillingPeriodStart:midnight.toISOString().slice(0,8)+'01T00:00:00Z',
    ChargePeriodStart:midnight.toISOString(),ChargePeriodEnd:tomorrow,SubscriptionId:'subscription',
    ServiceFamilyName:'Realtime',ServiceName:'Realtime - Bandwidth in Real-Time GBs',ChargeCategory:'Usage',
    ChargeClass:null,ConsumedUnit:'GB',PricingUnit:'GB',CumulatedContractedCost:amount
   }]});
  }
  throw Error('unexpected network route');
 };
 const handler=createHandler({url,env:{WOW_CF_ACCOUNT_ID:account,WOW_CF_ANALYTICS_TOKEN:'mock',RESEND_API_KEY:'mock'},
   serviceKey:'test',z,fetchImpl});
 async function cycle(){
  await db.exec("update mark_cost.worker set wake_at=now()-interval '1 hour';select mark_cost.wake()");
  const {token}=await one("select headers->>'x-watch-ticket' token from net.local_test_calls order by id desc limit 1");
  const run=()=>handler(new Request(url,{method:'POST',headers:{'x-watch-ticket':token}}));
  assert.equal((await run()).status,204);
  assert.equal((await run()).status,403);
 }
 await cycle();
 const before=sent.length;
 amount=0.53;await cycle();await cycle();
 assert.equal(sent.length,before+1);
 assert(alerts.at(-1).some(w=>w.kind==='increase'&&w.provider==='cloudflare'));
 assert.deepEqual(sent.at(-1).to,[address]);assert.doesNotMatch(sent.at(-1).text,/inv123|abc123/);
 const row=await one('select turn_bytes,turn_check,realtime_spend,cf_state,mail from mark_cost.worker');
 assert.equal(row.realtime_spend.amount,amount);assert.equal(row.turn_check.audioBytes,32);
 assert.equal(row.turn_check.videoBytes,64);assert.equal(row.cf_state,'current');assert.equal(row.mail,'sent');
 assert.equal((await one('select count(*)::int n from mark_cost.invoices')).n,1);
 // A second reference cannot duplicate or silently overwrite a manually verified document.
 await db.exec("update mark_cost.invoices set source='dashboard' where provider='cloudflare'");
 history.invoice_id='other_reference';
 await cycle();
 assert.equal((await one('select count(*)::int n from mark_cost.invoices')).n,1);
 assert.equal((await one('select cf_state from mark_cost.worker')).cf_state,'partial');
 fail=true;await cycle();assert.equal((await one('select realtime_spend value from mark_cost.worker')).value.state,'denied');
});
