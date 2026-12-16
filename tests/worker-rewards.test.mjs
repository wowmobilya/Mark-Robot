import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createCompanyJoin} from '../supabase/functions/wow-cloud/modules/company-join.mjs';

test('company points and immutable rewards',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const file=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
  const modulePath='modules/worker-rewards.sql';
  const migrations=JSON.parse(await file('release.json')).migrations.slice(1);
  assert.ok(migrations.includes(modulePath));
  for(const path of migrations)await db.exec(await file(path));
  await db.exec(await file(modulePath)); // replay
  const query=async (sql,...params)=>(await db.query(sql,params)).rows;
  const rpc=async (fn,action,data)=>(await query('select public.'+fn+'($1,$2::jsonb) as res',action,JSON.stringify(data)))[0].res;
  const run=(actor,op,data={})=>rpc('wow_worker_rewards',op,{...actor,...data});
  const write=(actor,op,data={})=>run(actor,op,{confirmed:true,requestId:randomUUID(),...data});
  const company=randomUUID(),other=randomUUID();
  for(const id of [company,other])await query('insert into wow_workspaces(id,name) values($1::uuid,$1::uuid::text)',id);
  async function login(workspace,role){
    const userId=randomUUID(),sessionId=randomUUID(),email=userId+'@wow.invalid';
    await query('insert into auth.users(id,email) values($1,$2)',userId,email);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    if(!workspace){
      await query('insert into wow_platform_owners(user_id) values($1)',userId);
      return {userId,sessionId,workspaceId:company};
    }
    await query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',
      userId,workspace,email,userId.slice(0,8),role);
    await rpc('wow_device_session','session.open',{userId,sessionId,installationHash:'1'.repeat(64)});
    return {userId,sessionId};
  }
  const owner=await login(company,'owner'),admin=await login(),outsider=await login(other,'owner');
  const worker=await login(company,'sales'),peer=await login(company,'manager'),third=await login(company,'warehouse');
  const foreignWorker=await login(other,'sales'),customer=await login(company,'customer');
  const accountId=worker.userId,award={accountId,delta:10,note:'Excellent work'};
  const detail=(actor=worker)=>run(actor,'detail',{accountId});
  const adjust=(delta,actor=owner)=>write(actor,'award',{...award,delta});
  const {actions}=createCompanyJoin({moduleRpc:rpc});
  const edge=(actor,op,data={})=>{
    const action='workerRewards.'+op;
    return actions[action]({actor,body:{action,...data}});
  };

  await t.test('private, service-only, disabled by default, no worker writes or forged sessions',async ()=>{
    assert.equal((await query("select relrowsecurity from pg_class where oid='wow_rewards.ledger'::regclass"))[0].relrowsecurity,true);
    for(const role of ['anon','authenticated','service_role']){
      await db.exec('set role '+role);
      try{
        await assert.rejects(query('select * from wow_rewards.ledger'),/permission denied/);
        if(role!=='service_role')await assert.rejects(run(owner,'board'),/permission denied/);
        else assert.deepEqual(await run(owner,'board'),{delegateId:null,canAward:true,canManage:true,enabled:false,rows:[],selfId:owner.userId,workspaceId:company});
      }finally{await db.exec('reset role');}
    }
    await assert.rejects(run(customer,'board'),/ACCESS_DENIED/);
    await assert.rejects(run(owner,'board',{sessionId:worker.sessionId}),/AUTH_REQUIRED/);
    for(const workspaceId of [undefined,company]){
      await assert.rejects(run(admin,'board',{workspaceId}),/ACCESS_DENIED/);
      await assert.rejects(write(admin,'enable',{workspaceId,enabled:true}),/ACCESS_DENIED/);
    }
    await assert.rejects(run(outsider,'board',{workspaceId:company}),/ACCESS_DENIED/);
    await assert.rejects(adjust(10),/REWARDS_DISABLED/);
    await assert.rejects(detail(),/REWARDS_DISABLED/);
    for(const op of ['enable','award','paid'])await assert.rejects(write(peer,op,award),/ACCESS_DENIED/);
    await assert.rejects(write(owner,'enable',{enabled:true,confirmed:'true'}),/CONFIRMATION_REQUIRED/);
    await assert.rejects(write(owner,'enable',{enabled:'true'}),/INVALID_REQUEST/);
    assert.deepEqual(await write(owner,'enable',{enabled:true}),{ok:true});
    assert.equal((await run(outsider,'board')).enabled,false);
  });

  await t.test('Edge rejects client-supplied identity and scope and delegates authorization to SQL',async ()=>{
    assert.deepEqual(await edge(worker,'board'),await run(worker,'board'));
    const command={...award,confirmed:true,requestId:randomUUID()};
    for(const invalid of [{workspaceId:other},{userId:owner.userId},{sessionId:owner.sessionId},{confirmed:false}]){
      await assert.rejects(edge(worker,'award',{...command,...invalid}),/INVALID_REQUEST/);
    }
    await assert.rejects(edge(peer,'award',command),/ACCESS_DENIED/);
    await assert.rejects(edge(admin,'board'),/ACCESS_DENIED/);
  });

  await t.test('only eligible local employees, validated signed changes and mandatory memo',async ()=>{
    for(const user of [owner,customer,foreignWorker])await assert.rejects(write(owner,'award',{...award,accountId:user.userId}),/ACCESS_DENIED/);
    for(const delta of [0,1.5,1001,-1001,'10',undefined])await assert.rejects(adjust(delta),/INVALID_REQUEST/);
    for(const note of ['  \n ',undefined,'x'.repeat(241),{}])await assert.rejects(write(owner,'award',{...award,note}),/INVALID_REQUEST/);
    await assert.rejects(write(owner,'award',{...award,requestId:''}),/INVALID_REQUEST/);
    await assert.rejects(write(owner,'award',{...award,confirmed:false}),/CONFIRMATION_REQUIRED/);
    assert.deepEqual(await run(worker,'notice'),{enabled:true,canManage:false,latest:null});
    const once={...award,requestId:randomUUID()};
    await Promise.all([write(owner,'award',once),write(owner,'award',once)]);
    await assert.rejects(write(owner,'award',{...once,delta:8}),/CONFLICT/);
    await assert.rejects(write(admin,'award',once),/ACCESS_DENIED/);
    const d=await detail();
    assert.equal(d.points,10);assert.equal(d.earnedUsd,0);assert.equal(d.history.length,1);
    assert.equal(d.history[0].note,award.note);assert.equal(d.history[0].earnedUsd,0);
    assert.deepEqual((await run(worker,'notice')).latest,d.history[0]);
    assert.equal((await run(peer,'notice',{accountId})).latest,null);
    await assert.rejects(detail(admin),/ACCESS_DENIED/);
    assert.equal(d.canRequest,true);
    assert.deepEqual(await detail(owner),{...d,canRequest:false});
    await assert.rejects(detail(peer),/ACCESS_DENIED/);
    await assert.rejects(detail(outsider),/REWARDS_DISABLED|ACCESS_DENIED/);
    assert.equal((await query("select count(*)::int n from wow_audit where action='rewards.award'"))[0].n,1);
  });

  await t.test('team board has only public values and dense ties, including negative points',async ()=>{
    await write(owner,'award',{...award,accountId:peer.userId});
    await write(owner,'award',{...award,accountId:third.userId,delta:-1});
    const board=await run(worker,'board');
    assert.equal(board.selfId,accountId);assert.equal(board.canManage,false);
    assert.deepEqual(board.rows.map(r=>[r.points,r.rank]),[[10,1],[10,1],[-1,2]]);
    for(const row of board.rows)assert.deepEqual(Object.keys(row).sort(),['accountId','name','points','rank']);
    assert.equal(board.rows.find(r=>r.accountId===board.selfId).rank,1);
    assert.deepEqual((await run(owner,'board')).rows,board.rows);
  });

  await t.test('owner chooses just one assistant with narrow, revocable rights',async ()=>{
    const choose={accountId:peer.userId,expectedDelegateId:null,requestId:randomUUID()};
    for(const user of [owner,customer,foreignWorker])await assert.rejects(write(owner,'delegate',{...choose,accountId:user.userId}),/ACCESS_DENIED/);
    await assert.rejects(write(owner,'delegate',{accountId:peer.userId}),/INVALID_REQUEST/);
    await edge(owner,'delegate',{...choose,confirmed:true});await write(owner,'delegate',choose);
    let board=await run(peer,'board');
    assert.equal(board.canManage,false);assert.equal(board.canAward,true);assert.equal(board.delegateId,peer.userId);
    assert.equal((await run(owner,'board')).delegateId,peer.userId);
    assert.equal('delegateId' in (await run(worker,'board')),false);
    await assert.rejects(write(owner,'delegate',{accountId,expectedDelegateId:null}),/CONFLICT/);
    for(const op of ['enable','delegate','paid'])await assert.rejects(write(peer,op,award),/ACCESS_DENIED/);
    for(const user of [peer,foreignWorker,owner])await assert.rejects(write(peer,'award',{...award,accountId:user.userId}),/ACCESS_DENIED/);
    await adjust(-1,peer);await adjust(1,peer);
    await assert.rejects(detail(peer),/ACCESS_DENIED/);
    assert.equal((await detail()).earnedUsd,0);
    await write(owner,'delegate',{accountId:third.userId,expectedDelegateId:peer.userId});
    await assert.rejects(adjust(10,peer),/ACCESS_DENIED/);
    await adjust(1,third);
    await write(owner,'delegate',{accountId:null,expectedDelegateId:third.userId});
    await write(owner,'delegate',choose); // stale retry cannot revive an old assignment
    assert.equal((await run(owner,'board')).delegateId,null);
    await assert.rejects(adjust(10,third),/ACCESS_DENIED/);
  });

  const ticket=async(points,extra={})=>({points,expectedEventId:(await detail()).lastEventId,requestId:randomUUID(),confirmed:true,...extra});
  await t.test('exclusive tiers, personal choice, request and cancellation, no direct payout',async()=>{
    assert.equal(actions['workerRewards.paid'],undefined);
    await assert.rejects(write(owner,'paid',{accountId,amountUsd:100}),/ACCESS_DENIED/);
    for(const [n,usd] of [[99,0],[100,50],[149,50],[150,100],[249,100],[250,200],[280,200]]){
      await adjust(n-(await detail()).points);
      const d=await detail();
      assert.equal(d.cyclePoints,n);assert.equal(d.rewardUsd,usd);assert.equal(d.earnedUsd,usd);
      assert.equal(d.paidUsd,0);assert.equal(d.claim,null);
      if(n===99||n===149||n===249)await assert.rejects(edge(worker,'claim',await ticket(n+1)),/INSUFFICIENT_REWARDS/);
    }
    const req=await ticket(150);
    for(const invalid of [{accountId},{amountUsd:1},{expectedEventId:'x'},{points:75},{points:'150'},{confirmed:false}])
      await assert.rejects(edge(worker,'claim',{...req,...invalid}),/INVALID_REQUEST/);
    for(const actor of [owner,admin,customer])await assert.rejects(edge(actor,'claim',req),/ACCESS_DENIED/);
    await assert.rejects(edge(worker,'claim',await ticket(100,{expectedEventId:randomUUID()})),/CONFLICT/);
    await edge(worker,'claim',req);await edge(worker,'claim',req);
    await assert.rejects(edge(worker,'claim',{...req,points:100}),/CONFLICT/);
    await assert.rejects(edge(worker,'claim',await ticket(250)),/CONFLICT/);
    let d=await detail();assert.equal(d.claim.amountUsd,100);assert.equal(d.claim.points,150);
    assert.equal(d.cyclePoints,280);assert.equal(d.points,280);assert.equal(d.paidUsd,0);
    await assert.rejects(adjust(-131),/CONFLICT/);
    await adjust(5);assert.equal((await detail()).claim.amountUsd,100);
    const undo={claimId:req.requestId,confirmed:true,requestId:randomUUID()};
    await assert.rejects(edge(peer,'withdraw',undo),/CONFLICT/);
    await edge(worker,'withdraw',undo);await edge(worker,'withdraw',undo);
    await edge(worker,'claim',req);
    assert.equal((await detail()).claim,null);
    assert.equal((await detail()).rewardUsd,200);
    for(const role of ['anon','authenticated','service_role']){
      await db.exec('set role '+role);
      try{
        await assert.rejects(query('select * from wow_rewards.claims'),/permission denied/);
        await assert.rejects(query('select wow_rewards.pending($1)',company),/permission denied/);
      }finally{await db.exec('reset role');}
    }
  });

  await t.test('real employee request flows to payroll, no duplicate, surplus preserves rank',async()=>{
    const finance=async(action,b)=>rpc('wow_finance_service',action,{...owner,commandId:randomUUID(),...b});
    const [{day}]=await query("select (now() at time zone 'Europe/Istanbul')::date::text as day");
    const period=day.slice(0,7),employee=randomUUID();
    await finance('finance.transaction',{day,kind:'income',amount:'1000',box:'main:USD',currency:'USD',description:'Test'});
    await finance('payroll.employee',{id:employee,version:0,kind:'employee',profile:{name:'Worker',active:true,status:'active',model:'monthly',rate:'300',currency:'USD',box:'main:USD',rewardAccountId:accountId,cycleDay:1}});
    const req=await ticket(250);
    await edge(worker,'claim',req);
    const list=await finance('payroll.list',{period,tab:'slips'});
    assert.equal(list.rewardRequests.length,1);
    assert.equal(list.rewardRequests[0].employee,employee);
    const command={day,period,commandId:randomUUID(),employees:[{employee,cycleDay:1,expected:'300',box:'main:USD',rewardClaimId:req.requestId,rewardUsd:200}]};
    await finance('payroll.pay',command);await finance('payroll.pay',command);
    const d=await detail();assert.equal(d.claim,null);assert.equal(d.paidUsd,200);assert.equal(d.cyclePoints,35);
    assert.equal(d.history[0].redeemedPoints,250);assert.equal(d.points,285);
    assert.deepEqual((await finance('payroll.list',{period,tab:'slips'})).rewardRequests,[]);
    await assert.rejects(write(worker,'withdraw',{claimId:req.requestId}),/CONFLICT/);
    await adjust(65);assert.equal((await detail()).rewardUsd,50);
    await adjust(650);assert.equal((await detail()).promotions,1);
    await adjust(-1000);await adjust(1000);assert.equal((await detail()).promotions,1);
    assert.equal((await detail()).history[0].promotions,0);
  });

  await t.test('legacy earnings are preserved and never converted twice',async()=>{
    const old=randomUUID();
    await query(`insert into wow_rewards.ledger(id,workspace_id,request_id,actor_id,action,account_id,delta,note,earned_usd,paid_usd,promotions,points,total_earned,total_paid,total_promotions)
      values($1,$2,$3,$4,'award',$5,27,'test',200,0,0,27,200,0,0)`,old,company,randomUUID(),owner.userId,third.userId);
    const d=await run(third,'detail',{accountId:third.userId});
    assert.equal(d.cyclePoints,7);assert.equal(d.legacyDueUsd,200);assert.equal(d.rewardUsd,0);
    await write(third,'claim',{points:0,expectedEventId:old});
    assert.equal((await run(third,'detail',{accountId:third.userId})).claim.amountUsd,200);
  });

  await t.test('disable hides and freezes data; re-enable retains ledger and history',async ()=>{
    const before=await detail();
    const toggle={enabled:false,requestId:randomUUID()};
    await write(owner,'enable',toggle);
    await assert.rejects(adjust(1),/REWARDS_DISABLED/);
    await assert.rejects(write(owner,'paid',{accountId,amountUsd:100}),/ACCESS_DENIED/);
    await assert.rejects(write(owner,'delegate',{accountId,expectedDelegateId:null}),/REWARDS_DISABLED/);
    assert.deepEqual((await run(worker,'board')).rows,[]);
    assert.equal((await run(worker,'notice')).latest,null);
    await assert.rejects(detail(),/REWARDS_DISABLED/);
    await write(owner,'enable',{enabled:true});await write(owner,'enable',toggle);
    assert.deepEqual(await detail(),before);
    await query("update wow_accounts set status='suspended' where id=$1",peer.userId);
    await assert.rejects(write(owner,'delegate',{accountId:peer.userId,expectedDelegateId:null}),/ACCESS_DENIED/);
    await assert.rejects(run(peer,'board'),/ACCOUNT_UNAVAILABLE/);
    assert.equal((await run(owner,'board')).rows.length,2);
    await query('update wow_sessions set closed_at=now() where session_id=$1',owner.sessionId);
    await assert.rejects(adjust(1),/SESSION_REVOKED/);
  });
});
