// Run from a Mark-Robot checkout: node --test path/to/worker-rewards-currency.test.mjs
// All users, payroll movements, flags and credentials here are synthetic PGlite fixtures.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as id} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const local=new URL('../supabase/', import.meta.url);
const base=existsSync(new URL('release.json',local))?local:pathToFileURL(resolve('supabase')+'/');
const load=p=>readFile(new URL(p,base),'utf8');
const {createProviderTestDatabase}=await import(new URL('testing/provider-fixtures.mjs',base));
const {createCompanyJoin}=await import(new URL('functions/wow-cloud/modules/company-join.mjs',base));
const {createFinanceActions,validateFinanceAction}=await import(new URL('functions/wow-cloud/modules/finance.mjs',base));
const {createRestDependencies}=await import(new URL('functions/wow-cloud/rest.mjs',base));
const migration='modules/worker-rewards-currency.sql';
const noGrant=/permission denied/;
const noClaim=/INVALID_|ACCESS_DENIED|NOT_ENABLED|DISABLED|UNAVAILABLE|CONFLICT|NOT_ALLOWED|UNSUPPORTED/;
const invalidPay=/CONFLICT|INVALID_|IDEMPOTENCY_MISMATCH/;
const absent=(o,key)=>assert.equal(Object.hasOwn(o,key),false,'unexpected '+key);
function expectAmount(obj,currency,amount,prefix='amount'){
 assert.equal(obj.currency,currency);
 const field=currency==='TRY'?'Try':'Usd';
 assert.equal(obj[prefix+field],amount,prefix+field);
 absent(obj,prefix+(field==='Try'?'Usd':'Try'));
}

test('currency rollout through real local Edge validators, rewards and payroll RPCs',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const rows=async(sql,...args)=>(await db.query(sql,args)).rows;
 const one=async(...args)=>(await rows(...args))[0];
 const rpc=async(fn,action,data)=>(await one('select public.'+fn+'($1,$2::jsonb) as r',action,JSON.stringify(data))).r;
 const {actions}=createCompanyJoin({moduleRpc:rpc});
 const release=JSON.parse(await load('release.json'));
 assert.ok(release.migrations.indexOf(migration)>release.migrations.indexOf('modules/worker-reward-rules.sql'));
 for(const file of release.migrations.slice(1))if(file!==migration)await db.exec(await load(file));
 const {day,period,previous}=await one("select d::text as day,to_char(d-1,'YYYY-MM') as period,to_char(d-1-interval '1 month','YYYY-MM') as previous from (select (now() at time zone 'Europe/Istanbul')::date d) r");
 const createWorkspace=async()=>{const w=id();await rows('insert into public.wow_workspaces(id,name) values($1::uuid,$1::text)',w);return w};
 async function login(w,role,permissions=[]){
  const userId=id(),sessionId=id(),mail=userId+'@example.invalid';
  await rows('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,mail);
  await rows('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
  await rows('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
   userId,w,mail,userId.slice(0,12),role,permissions);
  await rpc('wow_device_session','session.open',{userId,sessionId,installationHash:'1'.repeat(64)});
  return {userId,sessionId};
 }
 const edge=async(actor,op,data={})=>{
  const action='workerRewards.'+op;
  return actions[action]({actor,body:{action,...data}});
 };
 const write=(actor,op,data={})=>edge(actor,op,{confirmed:true,requestId:id(),...data});
 const raw=(actor,op,data)=>rpc('wow_worker_rewards',op,{...actor,confirmed:true,requestId:id(),...data});
 const fin=(actor,act,data)=>rpc('wow_finance_service',act,{...actor,...validateFinanceAction(act,{commandId:id(),...data})});
 async function company(salary='TRY'){
  const w=await createWorkspace(),employee=id(),box='main:'+salary;
  const owner=await login(w,'owner'),worker=await login(w,'sales',['chat.view','chat.edit']);
  const editor=await login(w,'manager',['payroll.view','payroll.edit']),viewer=await login(w,'sales',['payroll.view']);
  const accountId=worker.userId;
  const award=delta=>write(owner,'award',{accountId,delta,note:'Fixture'});
  const detail=(actor=worker)=>edge(actor,'detail',{accountId});
  const toggle=enabled=>rows(enabled?'insert into wow_rewards.try_enabled(workspace_id) values($1) on conflict do nothing':'delete from wow_rewards.try_enabled where workspace_id=$1',w);
  const fund=(currency,n)=>fin(owner,'finance.transaction',{day,kind:'income',amount:String(n),box:'main:'+currency,currency,description:'Fixture'});
  const balance=()=>one("select wow_fin.balance($1,'main:TRY')::int as tl,wow_fin.balance($1,'main:USD')::int as usd",w);
  const list=(actor=editor,tab='slips',filter={})=>fin(actor,'payroll.list',{tab,period,...filter});
  const payment=(extra={},commandId=id(),per=period)=>({day,period:per,commandId,employees:[{employee,box,expected:'750',...extra}]});
  const pay=async(extra,commandId,per,actor=editor)=>fin(actor,'payroll.pay',payment(extra,commandId,per));
  const request=async(points,currency)=>({points,expectedEventId:(await detail()).lastEventId,requestId:id(),...(currency===undefined?{}:{currency})});
  const claim=data=>write(worker,'claim',data);
  const withdraw=claimId=>write(worker,'withdraw',{claimId});
  await fin(owner,'payroll.employee',{id:employee,version:0,profile:{name:'Test employee',model:'monthly',rate:'750',currency:salary,box,rewardAccountId:accountId}});
  await write(owner,'enable',{enabled:true});
  return {w,employee,owner,worker,editor,viewer,accountId,award,detail,toggle,fund,balance,list,payment,pay,request,claim,withdraw};
 }

 // Seed actual existing USD records before loading the migration, no invented conversion.
 const old=await company(),unpaid=await company();
 await old.award(100);
 const first=await old.request(100);
 await old.claim(first);
 await old.fund('TRY',750);await old.fund('USD',50);
 const oldPayment={rewardClaimId:first.requestId,rewardUsd:50},oldCommand=id();
 const receipt=await old.pay(oldPayment,oldCommand,previous);
 await unpaid.award(150);const waiting=await unpaid.request(150);await unpaid.claim(waiting);
 const oldTicket=(await unpaid.detail()).claim;
 const oldPaid=(await old.detail()).history[0];
 assert.equal(oldTicket.amountUsd,100);assert.equal(oldPaid.paidUsd,50);
 const upgrade=await load(migration);
 await db.exec(upgrade);
 await db.exec(upgrade);

 await t.test('replaying migration keeps historic USD and the original payroll receipt',async()=>{
  const d=await old.detail(),u=await unpaid.detail();
  assert.equal(d.history[0].id,oldPaid.id);assert.equal(d.history[0].paidUsd,50);
  assert.equal(d.paidUsd,50);assert.equal(d.paidTry,0);
  assert.equal(u.claim.claimId,oldTicket.claimId);assert.equal(u.claim.requestedAt,oldTicket.requestedAt);
  expectAmount(u.claim,'USD',100);
  assert.deepEqual(await old.pay(oldPayment,oldCommand,previous),receipt);
  assert.deepEqual(await old.balance(),{tl:0,usd:0});
  assert.equal((await one('select count(*)::int n from wow_rewards.try_enabled')).n,0);
  absent(d,'rewardCurrencies');absent(u,'rewardCurrencies');
 });
 await t.test('private tables and helpers are inaccessible to clients; company gate is scoped',async()=>{
  for(const relation of ['try_enabled','ledger','claims']){
   assert.ok((await one('select relrowsecurity from pg_class where oid=$1::regclass','wow_rewards.'+relation)).relrowsecurity);
   for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    try{
     await assert.rejects(rows('select 1 from wow_rewards.'+relation+' limit 1'),noGrant);
     await assert.rejects(rows('insert into wow_rewards.try_enabled(workspace_id) values($1)',old.w),noGrant);
     await assert.rejects(old.detail(),noGrant);
    }finally{await db.exec('reset role')}
   }
  }
  const exposed=await rows("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='wow_rewards' and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))");
  assert.deepEqual(exposed,[]);
  await old.toggle(true);assert.deepEqual((await old.detail()).rewardCurrencies,['TRY']);
  absent(await unpaid.detail(),'rewardCurrencies');
  await assert.rejects(old.detail(unpaid.owner),/ACCESS_DENIED/);
  await assert.rejects(old.detail(old.viewer),/ACCESS_DENIED/);
  await assert.rejects(old.detail({...old.worker,sessionId:id()}),/AUTH|SESSION|ACCESS_DENIED/);
  const board=await edge(old.worker,'board');
  for(const row of board.rows)assert.deepEqual(Object.keys(row).sort(),['accountId','name','points','rank']);
 });
 await t.test('pending pre-upgrade ticket remains USD after enable, and must use the dollar box',async()=>{
  await unpaid.toggle(true);expectAmount((await unpaid.detail()).claim,'USD',100);
  expectAmount((await unpaid.list()).rewardRequests[0],'USD',100);
  await unpaid.fund('TRY',6000);
  await assert.rejects(unpaid.pay({rewardClaimId:waiting.requestId,rewardTry:5000}),invalidPay);
  await assert.rejects(unpaid.pay({rewardClaimId:waiting.requestId,rewardUsd:100}),/INVALID_INSUFFICIENT_BALANCE/);
  assert.deepEqual(await unpaid.balance(),{tl:6000,usd:0});
  await unpaid.fund('USD',100);await unpaid.pay({rewardClaimId:waiting.requestId,rewardUsd:100});
  assert.deepEqual(await unpaid.balance(),{tl:5250,usd:0});
  const d=await unpaid.detail();assert.equal(d.history[0].claimId,waiting.requestId);expectAmount(d.history[0],'USD',100,'paid');
  assert.equal(d.paidUsd,100);assert.equal(d.paidTry,0);
 });
 await t.test('old clients, invalid currency, changed-currency replay, gate closure and withdrawal',async()=>{
  const x=await company();await x.award(250);
  const tryReq=await x.request(100,'TRY');
  await assert.rejects(x.claim(tryReq),noClaim);
  await assert.rejects(raw(x.worker,'claim',tryReq),noClaim);
  assert.equal((await x.detail()).claim,null);
  await x.toggle(true);
  for(const currency of ['EUR','try','TRY ',null,false,1,[]]){
   await assert.rejects(x.claim({...tryReq,currency}),noClaim);
   await assert.rejects(raw(x.worker,'claim',{...tryReq,currency}),noClaim);
  }
  for(const extra of [{workspaceId:x.w},{accountId:x.accountId},{amountTry:2000},{amountUsd:50},{confirmed:false}]){
   await assert.rejects(x.claim({...tryReq,...extra}),noClaim);
  }
  const oldRequest=await x.request(100);
  await x.claim(oldRequest);expectAmount((await x.detail()).claim,'USD',50);
  await assert.rejects(x.claim({...oldRequest,currency:'TRY'}),/CONFLICT|MISMATCH/);
  await x.withdraw(oldRequest.requestId);
  const explicit=await x.request(150,'USD');
  await x.claim(explicit);expectAmount((await x.detail()).claim,'USD',100);
  await x.withdraw(explicit.requestId);
  await x.claim(tryReq);await x.claim(tryReq);
  // Re-applying schema changes must neither switch off an opted-in tenant
  // nor assign a different currency to a live reservation.
  const reserved=await x.detail();
  await db.exec(upgrade);
  assert.deepEqual(await x.detail(),reserved);
  assert.deepEqual(reserved.rewardCurrencies,['TRY']);
  await assert.rejects(x.claim({...tryReq,currency:'USD'}),/CONFLICT|MISMATCH/);
  await assert.rejects(x.claim({...tryReq,requestId:id()}),/CONFLICT/);
  await x.toggle(false);
  const d=await x.detail();absent(d,'rewardCurrencies');expectAmount(d.claim,'TRY',2000);
  await x.withdraw(tryReq.requestId);
  assert.equal((await x.detail()).claim,null);
  await assert.rejects(x.claim({...tryReq,requestId:id()}),noClaim);
 });
 await t.test('one request ID cannot identify a claim, a withdrawal and a points operation in the same company',async()=>{
  const x=await company();await x.toggle(true);await x.award(250);
  const ticket=await x.request(100,'TRY');
  const cancel=requestId=>write(x.worker,'withdraw',{requestId,claimId:ticket.requestId});
  const bonus=requestId=>write(x.owner,'award',{requestId,accountId:x.accountId,delta:10,note:'Fixture'});
  await x.claim(ticket);
  await assert.rejects(cancel(ticket.requestId),/CONFLICT/);
  await assert.rejects(bonus(ticket.requestId),/CONFLICT/);
  const pending=await x.detail();
  assert.equal(pending.claim.claimId,ticket.requestId);
  assert.equal(pending.points,250);
  const bonusId=id(),cancelId=id();
  await bonus(bonusId);
  await assert.rejects(cancel(bonusId),/CONFLICT/);
  await cancel(cancelId);
  await assert.rejects(bonus(cancelId),/CONFLICT/);
  for(const requestId of [cancelId,bonusId]){
   await assert.rejects(x.claim({...await x.request(100,'TRY'),requestId}),/CONFLICT/);
  }
  // Late replays acknowledge each committed operation without reversing the withdrawal.
  await x.claim(ticket);await cancel(cancelId);await bonus(bonusId);
  const after=await x.detail();
  assert.equal(after.points,260);assert.equal(after.claim,null);
  const other=await company();await other.award(100);
  await other.claim({...await other.request(100),requestId:cancelId});
  expectAmount((await other.detail()).claim,'USD',50);
 });
 await t.test('detail keeps numeric USD fields on empty accounts, unlocked TRY and pending TRY claims',async()=>{
  const x=await company();
  for(const flag of [false,true]){
   await x.toggle(flag);
   const empty=await x.detail();
   for(const k of ['earnedUsd','paidUsd','paidTry','earnedTry'])assert.equal(empty[k],0,k);
  }
  for(const role of ['anon','authenticated','service_role']){
   const rights=await one("select has_table_privilege($1,'wow_rewards.try_enabled','SELECT,INSERT,UPDATE,DELETE') permitted",role);
   assert.equal(rights.permitted,false);
  }
  await x.award(150);
  const unlocked=await x.detail();
  assert.equal(unlocked.history[0].earnedTry,5000);absent(unlocked.history[0],'earnedUsd');
  assert.equal(unlocked.rewardUsd,0);assert.equal(unlocked.rewardTry,5000);
  await x.claim(await x.request(150,'TRY'));
  for(const d of [unlocked,await x.detail()]){
   assert.equal(d.earnedUsd,0);assert.equal(d.paidUsd,0);assert.equal(d.earnedTry,5000);assert.equal(d.paidTry,0);
  }
 });
 await t.test('optional currency acknowledgement is scoped to new point claims, not old receipts',async()=>{
  const x=await company(),other=await company();
  await x.toggle(true);await other.toggle(true);
  await x.award(250);await other.award(100);
  const previous=await x.request(100);
  await x.claim(previous);
  await rows('update wow_rewards.try_enabled set require_claim_currency=true where workspace_id=$1',x.w);
  await db.exec(upgrade);
  assert.equal((await one('select require_claim_currency from wow_rewards.try_enabled where workspace_id=$1',x.w)).require_claim_currency,true);
  // A retry after enabling the guard cannot lose or redenominate an old receipt.
  await x.claim(previous);expectAmount((await x.detail()).claim,'USD',50);
  await assert.rejects(x.claim({...previous,currency:'TRY'}),/CONFLICT/);
  await x.withdraw(previous.requestId);await x.claim(previous);
  assert.equal((await x.detail()).claim,null);
  const missing=await x.request(150),before=await x.detail();
  await assert.rejects(x.claim(missing),/INVALID_REWARD_CURRENCY/);
  await assert.rejects(raw(x.worker,'claim',missing),/INVALID_REWARD_CURRENCY/);
  assert.deepEqual(await x.detail(),before);assert.equal((await x.list()).rewardRequests.length,0);
  await other.claim(await other.request(100));
  expectAmount((await other.detail()).claim,'USD',50);
  for(const [currency,amount] of [['TRY',5000],['USD',100]]){
   const priced=await x.request(150,currency);
   await x.claim(priced);await x.claim(priced);
   expectAmount((await x.detail()).claim,currency,amount);
   await x.withdraw(priced.requestId);
  }
  // Removing the TRY opt-in returns only this workspace to its original contract.
  await x.toggle(false);await x.claim(await x.request(100));
  expectAmount((await x.detail()).claim,'USD',50);
 });
 await t.test('operator activation refuses the wrong company and pending requests, then remains idempotent',async()=>{
  const x=await company(),other=await company();
  await db.exec(await load('management/enable-rewards-try-only.sql'));
  const activate=(name=x.w)=>one('select pg_temp.enable_rewards_try_only($1,$2) as changed',x.w,name);
  await assert.rejects(activate(other.w),/TARGET_MISMATCH/);
  await x.award(100);
  const existing=await x.request(100);await x.claim(existing);
  await assert.rejects(activate(),/PENDING_REVIEW/);
  expectAmount((await x.detail()).claim,'USD',50);
  await x.withdraw(existing.requestId);
  assert.equal((await activate()).changed,true);assert.equal((await activate()).changed,false);
  const before=await x.detail();
  assert.equal(before.rewardTryOnly,true);absent(await other.detail(),'rewardTryOnly');
  await assert.rejects(x.claim(await x.request(100,'USD')),/INVALID_REWARD_CURRENCY/);
  assert.deepEqual(await x.detail(),before);
  await x.claim(await x.request(100,'TRY'));
  assert.equal((await activate()).changed,false);
  expectAmount((await x.detail()).claim,'TRY',2000);
 });
 await t.test('TRY-only is company-scoped, preserves USD receipts and rejects ambiguous redemptions before reservation',async()=>{
  const x=await company('USD'),other=await company();
  await x.award(250);await other.award(100);
  const usd=await x.request(100,'USD');
  await x.claim(usd);
  await rows("insert into wow_rewards.try_enabled(workspace_id,try_only) values($1,true)",x.w);
  await db.exec(upgrade);
  await x.claim(usd);
  expectAmount((await x.detail()).claim,'USD',50);
  await x.fund('USD',800);await x.pay({rewardClaimId:usd.requestId,rewardUsd:50},id(),previous);
  assert.deepEqual(await x.balance(),{tl:0,usd:0});
  const before=await x.detail();
  assert.deepEqual(before.rewardCurrencies,['TRY']);assert.equal(before.rewardTryOnly,true);
  assert.equal(before.paidUsd,50);assert.equal(before.rewardTry,5000);
  for(const currency of [undefined,'USD',null,'TRY ','TL',{},'try']){
   const bad=await x.request(150,currency);
   await assert.rejects(x.claim(bad),/INVALID_(REWARD_CURRENCY|REQUEST)/);
   await assert.rejects(raw(x.worker,'claim',bad),/INVALID_(REWARD_CURRENCY|REQUEST)/);
  }
  assert.deepEqual(await x.detail(),before);assert.deepEqual((await x.list()).rewardRequests,[]);
  await other.claim(await other.request(100));expectAmount((await other.detail()).claim,'USD',50);
  const tl=await x.request(150,'TRY');await x.claim(tl);await x.claim(tl);
  await assert.rejects(x.claim({...tl,currency:'USD'}),/CONFLICT/);
  await x.fund('TRY',5000);await x.fund('USD',750);
  for(const usd of [100,5000])await assert.rejects(x.pay({rewardClaimId:tl.requestId,rewardUsd:usd}),invalidPay);
  assert.deepEqual(await x.balance(),{tl:5000,usd:750});expectAmount((await x.detail()).claim,'TRY',5000);
  const receipt=id(),payment={rewardClaimId:tl.requestId,rewardTry:5000};
  const done=await x.pay(payment,receipt);assert.deepEqual(await x.pay(payment,receipt),done);
  assert.deepEqual(await x.balance(),{tl:0,usd:0});
  const after=await x.detail();assert.equal(after.paidTry,5000);assert.equal(after.paidUsd,50);
  assert.equal(after.claim,null);assert.equal(after.cyclePoints,0);
 });
 await t.test('TRY-only cannot create a new zero-point USD claim or convert the historic balance',async()=>{
  const x=await company();
  await rows("insert into wow_rewards.ledger(id,workspace_id,request_id,actor_id,action,account_id,delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions) values($1,$2,$3,$4,'award',$5,27,'Fixture',200,0,0,27,200,0,0)",id(),x.w,id(),x.owner.userId,x.accountId);
  await rows("insert into wow_rewards.try_enabled(workspace_id,try_only,require_claim_currency) values($1,true,true)",x.w);
  const old=await x.detail();assert.equal(old.legacyDueUsd,0);assert.equal(old.preservedLegacyUsd,200);
  for(const currency of [undefined,'USD','TRY'])await assert.rejects(x.claim(await x.request(0,currency)),/INVALID_/);
  assert.deepEqual(await x.detail(),old);
  await x.toggle(false);assert.equal((await x.detail()).legacyDueUsd,200);
 });
 await t.test('a required claim currency never blocks an existing zero-point USD entitlement',async()=>{
  const x=await company();await x.toggle(true);
  await rows('update wow_rewards.try_enabled set require_claim_currency=true where workspace_id=$1',x.w);
  await rows("insert into wow_rewards.ledger(id,workspace_id,request_id,actor_id,action,account_id,delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions) values($1,$2,$3,$4,'award',$5,27,'Fixture',200,0,0,27,200,0,0)",id(),x.w,id(),x.owner.userId,x.accountId);
  const legacy=await x.request(0);await x.claim(legacy);await x.claim(legacy);
  expectAmount((await x.detail()).claim,'USD',200);
  await x.fund('TRY',750);await x.fund('USD',200);await x.pay({rewardClaimId:legacy.requestId,rewardUsd:200});
  assert.deepEqual(await x.balance(),{tl:0,usd:0});
  assert.equal((await x.detail()).paidUsd,200);
 });
 await t.test('zero-point legacy earnings always remain dollars',async()=>{
  const x=await company();await x.toggle(true);
  await rows("insert into wow_rewards.ledger(id,workspace_id,request_id,actor_id,action,account_id,delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions) values($1,$2,$3,$4,'award',$5,27,'Fixture',200,0,0,27,200,0,0)",id(),x.w,id(),x.owner.userId,x.accountId);
  const d=await x.detail();assert.equal(d.legacyDueUsd,200);
  const tr=await x.request(0,'TRY');
  await assert.rejects(x.claim(tr),noClaim);await assert.rejects(raw(x.worker,'claim',tr),noClaim);
  const legacy=await x.request(0);await x.claim(legacy);expectAmount((await x.detail()).claim,'USD',200);
  await x.fund('TRY',750);await x.fund('USD',200);
  await x.pay({rewardClaimId:legacy.requestId,rewardUsd:200});
  const after=await x.detail();assert.equal(after.legacyDueUsd,0);assert.equal(after.cyclePoints,7);
 });
 for(const [points,amount,salary] of [[100,2000,'TRY'],[150,5000,'TRY'],[250,10000,'USD']]){
  await t.test(points+' points, '+amount+' TRY and '+salary+' salary: reversible failure then one locked payout',async()=>{
   const x=await company(salary);await x.toggle(true);await x.award(points);
   const ticket=await x.request(points,'TRY');
   await x.claim(ticket);
   const claimId=ticket.requestId,valid={rewardClaimId:claimId,rewardTry:amount};
   await x.toggle(false);
   const before=await x.detail();
   expectAmount(before.claim,'TRY',amount);assert.equal(before.claim.claimId,claimId);
   const requests=(await x.list()).rewardRequests;
   assert.equal(requests.length,1);expectAmount(requests[0],'TRY',amount);
   assert.equal(requests[0].employee,x.employee);assert.equal(requests[0].claimId,claimId);
   absent(await x.list(x.viewer),'rewardRequests');
   await x.fund(salary,1000);
   await x.fund('USD',300);
   await assert.rejects(x.pay(valid,id(),period,x.viewer),/ACCESS_DENIED/);
   await assert.rejects(x.pay({...valid,rewardClaimId:id()}),invalidPay);
   await assert.rejects(x.pay({...valid,rewardTry:amount===2000?5000:2000}),invalidPay);
   await assert.rejects(x.pay({rewardClaimId:claimId,rewardUsd:points===100?50:points===150?100:200}),invalidPay);
   await assert.rejects(x.pay({...valid,amount:'300'}),invalidPay);
   for(const malformed of [{rewardTry:amount},{rewardClaimId:claimId},{...valid,rewardUsd:50},{...valid,rewardTry:'2000'},{...valid,rewardTry:0},{...valid,rewardTry:1.25}]){
    assert.throws(()=>validateFinanceAction('payroll.pay',x.payment(malformed)),invalidPay);
    await assert.rejects(rpc('wow_finance_service','payroll.pay',{...x.editor,...x.payment(malformed)}),invalidPay);
   }
   const balances=await x.balance();
   await assert.rejects(x.pay(valid),/INVALID_INSUFFICIENT_BALANCE/);
   assert.deepEqual(await x.balance(),balances);
   assert.deepEqual(await x.detail(),before);
   assert.equal((await x.list()).items[0].remaining,'750.00');
   assert.equal((await x.list(x.editor,'ledger',{kind:'reward'})).items.length,0);
   // A previous instalment must also be locked after the final reward is paid.
   const partial=await x.pay({amount:'300'});
   await x.fund('TRY',amount+10);
   const final={...valid,expected:'450'},cmd=id(),payment=await x.pay(final,cmd);
   assert.deepEqual(await x.pay(final,cmd),payment);
   await assert.rejects(x.pay({...final,rewardTry:amount===2000?5000:2000},cmd),/IDEMPOTENCY_MISMATCH/);
   assert.deepEqual(await x.balance(),salary==='TRY'?{tl:260,usd:300}:{tl:10,usd:550});
   const d=await x.detail();
   assert.equal(d.claim,null);assert.equal(d.cyclePoints,0);assert.equal(d.points,points);
   assert.equal(d.paidUsd,0);assert.equal(d.paidTry,amount);assert.equal(d.earnedUsd,0);assert.equal(d.earnedTry,amount);
   assert.equal(d.history[0].claimId,claimId);expectAmount(d.history[0],'TRY',amount,'paid');
   const notice=(await edge(x.worker,'notice')).latest;
   assert.deepEqual(notice,d.history[0]);
   const slip=(await x.list(x.viewer)).items[0];
   assert.equal(slip.rewardTry,amount);absent(slip,'rewardUsd');assert.equal(slip.paid,true);
   const entries=(await x.list(x.editor,'ledger',{kind:'reward'})).items;
   assert.equal(entries.length,1);assert.equal(entries[0].box,'main:TRY');assert.equal(entries[0].amount,'-'+amount+'.00');
   assert.equal(entries[0].salaryEntry,payment.payments[0]);
   assert.equal((await x.list(x.editor,'ledger')).items.every(row=>row.rewardLocked),true);
   for(const entry of [partial.payments[0],payment.payments[0],entries[0].id])await assert.rejects(fin(x.owner,'payroll.reverse',{id:entry,day,reason:'Fixture'}),/INVALID_REWARD_REVERSAL/);
   const payload=(await one('select payload from public.wow_records where workspace_id=$1 and record_id=to_jsonb($2::text)',x.w,'cashbox-entry/finance/'+entries[0].id)).payload;
   assert.equal(payload.note,'payroll');
   for(const secret of [x.accountId,x.employee,claimId])assert.ok(!JSON.stringify(payload).includes(secret));
   await x.toggle(true);assert.equal((await x.detail()).paidTry,amount);
   // Delayed transport replay must not restore an already paid request.
   await x.claim(ticket);assert.equal((await x.detail()).claim,null);
   await assert.rejects(x.withdraw(claimId),/CONFLICT/);
   assert.equal((await x.list(x.editor,'ledger',{kind:'reward'})).items.length,1);
  });
 }
 await t.test('lost claim and payroll responses reconcile to one payment across the REST boundary',async()=>{
  const x=await company('USD');await x.toggle(true);await x.award(150);
  await x.fund('USD',750);await x.fund('TRY',5000);
  const ticket=await x.request(150,'TRY'),cmd=id();
  const sends=[],drop=new Set(['claim','payroll.pay']);
  const provider=createRestDependencies({url:'https://fixture.invalid',serviceKey:'local-only',
   fetch:async(url,{body})=>{
    const fn=new URL(url).pathname.split('/').at(-1);
    assert.ok(['wow_worker_rewards','wow_finance_service'].includes(fn));
    const {p_action:action,p_data:data}=JSON.parse(body);
    sends.push(action);
    const committed=await rpc(fn,action,data);
    return drop.delete(action)?new Response('{"incomplete":'):Response.json(committed);
   }});
  const rewards=createCompanyJoin(provider).actions,finance=createFinanceActions(provider);
  const request=()=>rewards['workerRewards.claim']({actor:x.worker,body:{action:'workerRewards.claim',confirmed:true,...ticket}});
  const read=()=>rewards['workerRewards.detail']({actor:x.worker,body:{action:'workerRewards.detail',accountId:x.accountId}});
  const pay=()=>finance['payroll.pay']({actor:x.editor,body:x.payment({rewardClaimId:ticket.requestId,rewardTry:5000},cmd)});
  const unclear={code:'SERVICE_UNAVAILABLE',status:503};
  await assert.rejects(request(),unclear);
  assert.deepEqual(sends,['claim']);
  const reserved=await read();
  assert.equal(reserved.claim.claimId,ticket.requestId);expectAmount(reserved.claim,'TRY',5000);
  assert.deepEqual(await request(),{ok:true});
  await assert.rejects(pay(),unclear);
  assert.deepEqual(sends,['claim','detail','claim','payroll.pay']);
  const settled=await read();
  assert.equal(settled.claim,null);assert.equal(settled.paidTry,5000);assert.equal(settled.paidUsd,0);
  const original=(await x.list(x.editor,'ledger',{kind:'reward'})).items;
  assert.equal(original.length,1);
  const recovered=await pay();
  assert.deepEqual(recovered.payments,[original[0].salaryEntry]);
  assert.deepEqual(await x.balance(),{usd:0,tl:0});
  assert.deepEqual((await x.list(x.editor,'ledger',{kind:'reward'})).items,original);
  assert.deepEqual(await read(),settled);
 });
 await t.test('one worker with pre-upgrade USD and later TRY retains both totals past the 50 event page',async()=>{
  await old.toggle(true);await old.award(100);
  const second=await old.request(100,'TRY');
  await old.claim(second);await old.fund('TRY',2750);
  await old.pay({rewardClaimId:second.requestId,rewardTry:2000});
  const current=await old.detail();
  assert.equal(current.paidUsd,50);assert.equal(current.paidTry,2000);
  for(let i=0;i<50;i++)await old.award(1);
  // Newer entries from another workspace and another employee must not
  // displace the requested employee's own 50 most recent events.
  await unpaid.award(5);
  await write(old.owner,'award',{accountId:old.editor.userId,delta:7,note:'Other employee'});
  await old.award(1);
  await old.toggle(false);
  const after=await old.detail();
  assert.equal(after.history.length,50);assert.equal(after.history.some(e=>e.paidTry||e.paidUsd),false);
  assert.equal(after.paidUsd,50);assert.equal(after.paidTry,2000);
  assert.equal(after.legacyDueUsd,0);assert.equal(after.cyclePoints,51);
  assert.deepEqual(after.history.map(e=>e.cyclePoints),Array.from({length:50},(_,i)=>51-i));
  assert.equal(after.lastEventId,after.history[0].id);
  assert.deepEqual((await edge(old.worker,'notice')).latest,after.history[0]);
  assert.deepEqual((await old.detail(old.owner)).history,after.history);
  const board=await edge(old.worker,'board');
  assert.deepEqual(board.rows.map(r=>[r.accountId,r.points,r.rank]),[
   [old.accountId,after.points,1],[old.editor.userId,7,2],[old.viewer.userId,0,3]
  ]);
  for(const row of board.rows)assert.deepEqual(Object.keys(row).sort(),['accountId','name','points','rank']);
  await db.exec(upgrade);
  assert.deepEqual(await old.detail(),after);
 });
});
