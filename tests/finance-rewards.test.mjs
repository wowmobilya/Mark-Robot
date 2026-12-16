import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {validateFinanceAction} from '../supabase/functions/wow-cloud/modules/finance.mjs';

const profile={name:'Same name',model:'monthly',rate:'750',currency:'TRY',box:'main:TRY'};
const worker=randomUUID(),claim=randomUUID();
const payment={employee:worker,box:'main:TRY',expected:'750'};
const bonus={rewardClaimId:claim,rewardUsd:50};
const validate=(action,body)=>validateFinanceAction(action,{commandId:randomUUID(),...body});

test('payroll validates paired reward fields and preserves omission in old commands',()=>{
 const pay=fields=>validate('payroll.pay',{day:'2026-01-01',period:'2026-01',employees:[{...payment,...fields}]}).employees[0];
 const save=fields=>validate('payroll.employee',{id:worker,profile:{...profile,...fields}}).profile;
 assert.deepEqual(pay({}),{...payment,amount:null});
 assert.deepEqual(pay(bonus),{...payment,...bonus,amount:null});
 for(const fields of [{rewardClaimId:claim},{rewardUsd:50},{...bonus,rewardClaimId:null},
  ...[0,-1,0.5,'50',null,1e12].map(rewardUsd=>({...bonus,rewardUsd}))])assert.throws(()=>pay(fields),/INVALID_FINANCE_INPUT/);
 assert.equal(Object.hasOwn(save({}),'rewardAccountId'),false);
 assert.equal(save({rewardAccountId:null}).rewardAccountId,null);
 assert.throws(()=>save({rewardAccountId:''}),/INVALID_FINANCE_INPUT/);
});

test('a linked employee receives one USD reward atomically with the final TRY instalment',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const load=async name=>db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
 const query=async(sql,...params)=>(await db.query(sql,params)).rows;
 const w=randomUUID(),other=randomUUID();
 await load('platform-companies');await load('finance');
 await query("insert into public.wow_workspaces(id,name) values($1,'Payroll'),($2,'Elsewhere')",w,other);
 const [{day,yesterday}]=await query("select (now() at time zone 'Europe/Istanbul')::date::text as day, ((now() at time zone 'Europe/Istanbul')::date-1)::text as yesterday");
 const period=yesterday.slice(0,7);
 async function login(role,permissions=[],workspace=w){
  const userId=randomUUID(),sessionId=randomUUID();
  await query('insert into auth.users(id) values ($1)',userId);
  await query(`insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions)
   values ($1,$2,$3,$4,'Same name',$5,$6)`,userId,workspace,userId+'@wow.invalid',userId,role,permissions);
  await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
  await query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',sessionId,userId);
  return {userId,sessionId};
 }
 const owner=await login('owner'),viewer=await login('sales',['payroll.view']);
 const editor=await login('manager',['payroll.view','payroll.edit']),staff=await login('custom',['payroll.view','payroll.edit']);
 const accountId=staff.userId,customer=await login('customer'),foreign=await login('sales',[],other);
 const rpc=async(actor,action,body)=>(await query('select public.wow_finance_service($1,$2) as r',
  action,JSON.stringify({...actor,...validate(action,body)})))[0].r;
 const list=(actor,tab,filter={})=>rpc(actor,'payroll.list',{period,tab,...filter});
 const save=(actor,version,fields={},id=worker)=>rpc(actor,'payroll.employee',{id,version,profile:{...profile,...fields}});
 const fund=(currency,amount)=>rpc(owner,'finance.transaction',{day,kind:'income',amount,box:'main:'+currency,currency,description:'Fixture'});
 const pay=(actor,fields={},options={})=>rpc(actor,'payroll.pay',{day,period,employees:[{...payment,...fields}],...options});
 const balances=()=>query("select wow_fin.balance($1,'main:TRY') as base,wow_fin.balance($1,'main:USD') as bonus",w);
 const slip=async()=>(await list(viewer,'slips')).items[0];
 const link={rewardAccountId:accountId};
 await save(owner,0);await fund('TRY','1000');
 const suspended=await login('sales');
 await query("update public.wow_accounts set status='suspended' where id=$1",suspended.userId);
 for(const rewardAccountId of [owner.userId,foreign.userId,customer.userId,suspended.userId])
  await assert.rejects(save(owner,1,{rewardAccountId}),/INVALID_REWARD_ACCOUNT/);
 await assert.rejects(save(editor,1,link),/ACCESS_DENIED/);
 await save(owner,1,link);
 await assert.rejects(save(owner,0,link,randomUUID()),/INVALID_REWARD_ACCOUNT/);
 await assert.rejects(save(editor,2,{rewardAccountId:null}),/ACCESS_DENIED/);
 await save(editor,2);
 assert.equal((await list(owner,'resources')).items[0].rewardAccountId,accountId);
 assert.deepEqual((await list(owner,'slips')).rewardRequests,[]);
 await assert.rejects(pay(owner,bonus),/INVALID_REWARD_CLAIM/);
 await save(owner,3,{rewardAccountId:null});
 await load('worker-rewards');
 // Seed an earned, pending tier directly so this test exercises the actual settlement function.
 await query(`insert into wow_rewards.ledger(workspace_id,request_id,actor_id,action,account_id,enabled,delta,note,
  earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions,cycle_points)
  values ($1,gen_random_uuid(),$2,'enable',null,true,0,'',0,0,0,0,0,0,0,0),
         ($1,gen_random_uuid(),$2,'award',$3,null,100,'Private',0,0,0,100,0,0,0,100)`,w,owner.userId,accountId);
 await query(`insert into wow_rewards.claims(workspace_id,id,account_id,expected_event,points,amount_usd)
  select workspace_id,$1,account_id,id,100,50 from wow_rewards.ledger where account_id=$2`,claim,accountId);
 assert.equal((await list(owner,'resources')).rewardRequests[0].employee,null);
 await assert.rejects(pay(owner,bonus),/INVALID_REWARD_ACCOUNT/);
 await save(owner,4,link);
 for(const tab of ['resources','slips'])assert.equal(Object.hasOwn(await list(viewer,tab),'rewardRequests'),false);
 assert.equal(Object.hasOwn(await list(editor,'resources'),'rewardRequests'),false);
 assert.equal(Object.hasOwn((await list(editor,'resources')).items[0],'rewardAccountId'),false);
 assert.deepEqual((await list(viewer,'resources',{search:accountId})).items,[]);
 const [request]=(await list(editor,'slips')).rewardRequests;
 assert.deepEqual(request,{claimId:claim,accountId,name:profile.name,amountUsd:50,points:100,requestedAt:request.requestedAt,employee:worker});
 await assert.rejects(pay(staff,bonus),/INVALID_REWARD_ACCOUNT/);
 await assert.rejects(pay(viewer,bonus),/ACCESS_DENIED/);
 await assert.rejects(pay(editor,bonus,{day:yesterday}),/INVALID_PAY_DATE/);
 await assert.rejects(pay(editor,{...bonus,amount:'300'}),/INVALID_SALARY_AMOUNT/);
 const first=await pay(editor,{amount:'300'});
 const final={...bonus,expected:'450'};
 await assert.rejects(pay(editor,{...final,rewardUsd:100}),/CONFLICT/);
 await assert.rejects(pay(editor,{...final,rewardClaimId:randomUUID()}),/CONFLICT/);
 await assert.rejects(pay(editor,final),/INVALID_INSUFFICIENT_BALANCE/);
 assert.deepEqual(await balances(),[{base:'700.00',bonus:'0.00'}]);
 assert.equal((await slip()).remaining,'450.00');
 assert.deepEqual((await list(editor,'slips')).rewardRequests,[request]);
 await fund('USD','60');
 const commandId=randomUUID();
 const result=await pay(editor,final,{commandId});
 assert.deepEqual(await pay(editor,final,{commandId}),result);
 await assert.rejects(pay(editor,{...final,rewardUsd:100},{commandId}),/IDEMPOTENCY_MISMATCH/);
 assert.deepEqual(await balances(),[{base:'250.00',bonus:'10.00'}]);
 assert.deepEqual((await list(editor,'slips')).rewardRequests,[]);
 const s=await slip();
 assert.deepEqual([s.paid,s.frozen,s.paidAmount,s.net,s.rewardUsd],[true,true,'750.00','750.00',50]);
 const [reward]=(await list(editor,'ledger',{kind:'reward'})).items;
 assert.deepEqual([reward.box,reward.amount,reward.salaryEntry],['main:USD','-50.00',result.payments[0]]);
 assert.deepEqual(await query('select salary_entry from wow_rewards.claims where id=$1',claim),[{salary_entry:result.payments[0]}]);
 assert.deepEqual(await query("select paid_usd::int from wow_rewards.ledger where action='paid'"),[{paid_usd:50}]);
 assert.equal((await list(editor,'ledger')).items.every(row=>row.rewardLocked),true);
 for(const id of [first.payments[0],result.payments[0],reward.id])
  await assert.rejects(rpc(owner,'payroll.reverse',{id,day,reason:'Test'}),/INVALID_REWARD_REVERSAL/);
 const [{payload}]=await query("select payload from public.wow_records where record_id=to_jsonb($1::text)",'cashbox-entry/finance/'+reward.id);
 assert.equal(payload.note,'payroll');
 for(const secret of [worker,claim,accountId,profile.name])assert.ok(!JSON.stringify(payload).includes(secret));
});
