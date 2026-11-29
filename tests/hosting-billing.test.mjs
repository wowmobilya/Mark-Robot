import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';
import {createHostingBillingActions} from '../supabase/functions/wow-cloud/modules/hosting-billing.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';

const fromModules=name=>readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8');
const date='2024-02-29', details={expectedRevision:0,dueDate:date,remindDays:5,amount:'102.340',currency:'TRY'};

test('invoice reminder is empty until a founder saves it, persists across sessions and never rolls over',async t=>{
  const f=await communicationsFixture();t.after(()=>f.db.close());
  await f.db.exec(await fromModules('platform-companies'));
  const migration=await fromModules('hosting-billing');await f.db.exec(migration);
  await f.db.query('insert into public.wow_platform_owners(user_id) values($1),($2)',[f.foreign.userId,f.staff.userId]);
  const rpc=async(actor,action,data)=>(await f.db.query('select public.wow_hosting_billing($1,$2,$3,$4) result',
    [actor.userId,actor.sessionId,action,JSON.stringify(data)])).rows[0].result;
  const handlers=createHostingBillingActions({hostingBillingRpc:rpc});
  const send=async(action,body={},actor=f.foreign)=>(await handlers['platform.hostingBilling.'+action]({actor,body})).billing;
  const empty=await send('get');
  assert.deepEqual([empty.provider,empty.dueDate,empty.source,empty.amount,empty.currency,empty.daysRemaining,empty.revision,empty.remindDays],['Supabase',null,null,null,null,null,0,7]);
  for(const [action,body] of [['get',{}],['save',details],['clear',{expectedRevision:0}]]){
    await assert.rejects(send(action,body,f.owner),/ACCESS_DENIED/);
    await assert.rejects(send(action,body,{userId:f.foreign.userId,sessionId:f.owner.sessionId}),/ACCESS_DENIED/);
  }
  const saved=await send('save',details);
  assert.deepEqual([saved.dueDate,saved.source,saved.amount,saved.currency,saved.revision],[date,'manual-invoice','102.34','TRY',1]);
  assert.equal(saved.timeZone,'Europe/Istanbul');
  const serverDay=(await f.db.query("select ($1::timestamptz at time zone 'Europe/Istanbul')::date::text today",[saved.checkedAt])).rows[0].today;
  assert.equal(serverDay,saved.serverDate);
  assert.equal(saved.daysRemaining,(Date.parse(date)-Date.parse(saved.serverDate))/86400000);
  await f.db.exec(migration);
  assert.equal((await send('get',{},f.staff)).dueDate,date);
  assert.equal((await send('save',details,f.staff)).revision,1,'a lost response can be retried');
  await assert.rejects(send('save',{...details,expectedRevision:2}),/CONFLICT/);
  await assert.rejects(send('save',{...details,dueDate:'2027-01-04'},f.staff),/CONFLICT/);
  const cleared=await send('clear',{expectedRevision:1});assert.equal(cleared.dueDate,null);assert.equal(cleared.revision,2);
  assert.equal((await send('clear',{expectedRevision:1})).revision,2);
  await assert.rejects(send('save',details),/CONFLICT/);
  const zero=await send('save',{...details,expectedRevision:2,amount:'0',remindDays:0});assert.equal(zero.amount,'0');assert.equal(zero.remindDays,0);
  const noAmount=await send('save',{dueDate:'2028-02-29',expectedRevision:3,remindDays:365});assert.equal(noAmount.amount,null);assert.equal(noAmount.currency,null);
  for(const [key,value] of [['dueDate','2027-02-29'],['dueDate','0000-01-01'],['remindDays',366],['remindDays',-1],
    ['amount','-1'],['amount','1.0001'],['currency','x'],['currency',null],['amount',null],['extraField','fixture']]){
    const data={...details,expectedRevision:4,[key]:value};
    await assert.rejects(send('save',data),/INVALID_REQUEST/);
    await assert.rejects(rpc(f.foreign,'save',data),/INVALID_REQUEST/);
  }
  await f.db.query('update public.wow_platform_owners set active=false where user_id=$1',[f.foreign.userId]);
  await assert.rejects(send('get'),/ACCESS_DENIED/);
  const {rows:[acl]}=await f.db.query(`select has_schema_privilege('authenticated','wow_ops','usage') schema_access,
    has_table_privilege('authenticated','wow_ops.hosting_billing','select') table_access,
    has_function_privilege('anon','public.wow_hosting_billing(uuid,uuid,text,jsonb)','execute') anon_rpc,
    has_function_privilege('authenticated','public.wow_hosting_billing(uuid,uuid,text,jsonb)','execute') client_rpc,
    has_function_privilege('service_role','public.wow_hosting_billing(uuid,uuid,text,jsonb)','execute') service_rpc,
    (select relrowsecurity from pg_class where oid='wow_ops.hosting_billing'::regclass) rls`);
  assert.deepEqual(acl,{schema_access:false,table_access:false,anon_rpc:false,client_rpc:false,service_rpc:true,rls:true});
});

test('provider snapshot takes precedence and projects calendar dates without treating a renewal as paid',async t=>{
  const f=await communicationsFixture();t.after(()=>f.db.close());
  await f.db.exec(await fromModules('platform-companies'));
  await f.db.exec(await fromModules('hosting-billing'));
  await f.db.exec(`insert into wow_ops.hosting_billing_provider
    (period_start,period_end,due_date,verified_at,plan,subtotal,estimated_tax,currency,spend_cap_enabled)
    values('2024-12-31','2025-01-31','2025-01-31','2025-01-01T12:00:00Z','Test',20,1.5,'USD',true)`);
  const projection=async date=>(await f.db.query('select wow_ops.hosting_provider_projection($1) as state',[date])).rows[0].state;
  const current=await projection('2025-01-31');
  assert.deepEqual([current.source,current.daysRemaining,current.amount,current.estimatedAmount],['supabase-dashboard',0,'21.5',true]);
  for(const [date,start,end,days] of [['2025-02-01','2025-01-31','2025-02-28',27],['2025-03-01','2025-02-28','2025-03-31',30],
    ['2028-02-01','2028-01-31','2028-02-29',28]]){
    const state=await projection(date);
    assert.deepEqual([state.source,state.periodStart,state.periodEnd,state.dueDate,state.daysRemaining],
      ['monthly-projection',start,end,end,days]);
    assert.equal(state.verifiedAt,current.verifiedAt);
  }
  await f.db.query('insert into public.wow_platform_owners(user_id) values($1)',[f.foreign.userId]);
  const rpc=async actor=>(await f.db.query("select public.wow_hosting_billing($1,$2,'get','{}') result",
    [actor.userId,actor.sessionId])).rows[0].result.billing;
  assert.equal((await rpc(f.foreign)).amount,'21.5');
  await assert.rejects(rpc(f.owner),/ACCESS_DENIED/);
});

test('Edge accepts only the three invoice reminder actions and binds the authorized actor to the private RPC',async()=>{
  const actor={userId:'founder-user',sessionId:'verified-session'},calls=[];
  const remote=createRestDependencies({url:'https://host.test',serviceKey:'test-only',fetch:async(url,init)=>{
    calls.push({path:new URL(url).pathname,body:JSON.parse(init.body)});return Response.json({billing:{revision:0}});
  }});
  const actions=createHostingBillingActions(remote);
  assert.deepEqual(Object.keys(actions).sort(),['platform.hostingBilling.clear','platform.hostingBilling.get','platform.hostingBilling.save']);
  await actions['platform.hostingBilling.get']({actor,body:{action:'platform.hostingBilling.get'}});
  assert.deepEqual(calls,[{path:'/rest/v1/rpc/wow_hosting_billing',body:{p_user:actor.userId,p_session:actor.sessionId,p_action:'get',p_data:{}}}]);
  for(const extra of [{accountId:'other'},{workspaceId:'other'},{cardNumber:'fixture'},{sessionId:'other'}]){
    assert.throws(()=>actions['platform.hostingBilling.save']({actor,body:{...details,...extra}}),/INVALID_REQUEST/);
  }
  assert.equal(calls.length,1);
});
