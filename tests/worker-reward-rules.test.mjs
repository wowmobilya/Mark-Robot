import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const root=new URL('../supabase/',import.meta.url);
const {createProviderTestDatabase}=await import(new URL('testing/provider-fixtures.mjs',root));
const {createCompanyJoin}=await import(new URL('functions/wow-cloud/modules/company-join.mjs',root));

test('Owner-confirmed reward rules do not touch payroll',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const file=path=>readFile(new URL(path,root),'utf8');
  const migrations=JSON.parse(await file('release.json')).migrations.slice(1);
  const modulePath='modules/worker-reward-rules.sql';
  assert.ok(migrations.includes(modulePath));
  for(const path of migrations)await db.exec(await file(path));
  await db.exec(await file(modulePath));
  const query=async (sql,...params)=>(await db.query(sql,params)).rows;
  const rpc=async (fn,action,data)=>(await query('select public.'+fn+'($1,$2::jsonb) as res',action,JSON.stringify(data)))[0].res;
  const {actions}=createCompanyJoin({moduleRpc:rpc});
  const edge=(actor,op,data={})=>{
    const action='workerRewards.'+op;
    return actions[action]({actor,body:{action,...data}});
  };
  const company=randomUUID(),other=randomUUID();
  for(const id of [company,other])await query('insert into wow_workspaces(id,name) values($1::uuid,$1::uuid::text)',id);
  async function login(workspace,role){
    const userId=randomUUID(),sessionId=randomUUID(),email=userId+'@wow.invalid';
    await query('insert into auth.users(id,email) values($1,$2)',userId,email);
    await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    if(!workspace){
      await query('insert into wow_platform_owners(user_id) values($1)',userId);
      return {userId,sessionId};
    }
    await query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',
      userId,workspace,email,userId.slice(0,8),role);
    await rpc('wow_device_session','session.open',{userId,sessionId,installationHash:'1'.repeat(64)});
    return {userId,sessionId};
  }
  const owner=await login(company,'owner'),admin=await login(),outsider=await login(other,'owner');
  const worker=await login(company,'sales'),peer=await login(company,'manager'),third=await login(company,'warehouse');
  const foreignWorker=await login(other,'sales'),customer=await login(company,'customer');
  const accountId=worker.userId;
  const write=(params={})=>({confirmed:true,requestId:randomUUID(),...params});
  const rules=()=>edge(owner,'rules');
  const save=data=>edge(owner,'saveRules',data);
  const initial=await rules();
  const config={enabled:true,lateMinutes:10,latePoints:5,absencePoints:10,errorPoints:1,qualityPoints:20,exemptAccountIds:[peer.userId]};
  const opts=write({...config,expectedVersion:0});
  const event=(kind,params={})=>write({expectedVersion:1,accountId,kind,minutes:kind==='late'?10:0,day:initial.today,note:'Verified by owner',...params});
  const submit=data=>edge(owner,'recordEvent',data);
  const balance=async(account=accountId)=>(await edge(owner,'detail',{accountId:account})).points;
  const raw=(op,data={},actor=owner)=>rpc('wow_worker_reward_rules',op,{...actor,...data});
  const count=async(table)=>(await query('select count(*)::int as n from '+table))[0].n;
  const check=async(data,reason,delta=0)=>assert.deepEqual(await submit(data),{ok:true,reason,delta});
  await t.test('Inert installation, tenant isolation, RLS and session checks',async()=>{
    assert.deepEqual([initial.enabled,initial.rewardsEnabled,initial.version,initial.effectiveFrom],[false,false,0,null]);
    assert.deepEqual(initial.accounts.map(a=>a.accountId).sort(),[accountId,peer.userId,third.userId].sort());
    assert.equal(await count('wow_rewards.rule_receipts'),0);
    assert.equal(await count('wow_rewards.ledger'),0);
    assert.equal((await query("select relrowsecurity from pg_class where oid='wow_rewards.rule_receipts'::regclass"))[0].relrowsecurity,true);
    for(const role of ['anon','authenticated','service_role']){
      await db.exec('set role '+role);
      try{
        await assert.rejects(query('select * from wow_rewards.rule_receipts'),/permission denied/);
        if(role!=='service_role')await assert.rejects(rules(),/permission denied/);
        else assert.equal((await rules()).version,0);
      }finally{await db.exec('reset role');}
    }
    for(const actor of [admin,worker,peer,customer])for(const [op,data] of [['rules',{}],['saveRules',opts],['recordEvent',event('late')]])
      await assert.rejects(edge(actor,op,data),/ACCESS_DENIED/);
    await assert.rejects(raw('rules',{sessionId:worker.sessionId}),/AUTH_REQUIRED/);
    await assert.rejects(raw('rules',{workspaceId:other}),/ACCESS_DENIED/);
    await assert.rejects(save(opts),/REWARDS_DISABLED/);
    await edge(owner,'enable',write({enabled:true}));
    await edge(owner,'delegate',write({accountId:peer.userId,expectedDelegateId:null}));
    await assert.rejects(edge(peer,'saveRules',opts),/ACCESS_DENIED/);
    await assert.rejects(edge(peer,'recordEvent',event('late')),/ACCESS_DENIED/);
    assert.equal((await edge(outsider,'rules')).accounts.length,1);
  });
  await t.test('Confirmed and versioned configuration only, rejected shadow input',async()=>{
    for(const invalid of [{latePoints:-1},{qualityPoints:1001},{errorPoints:'10'},{absencePoints:2.5},{lateMinutes:0},{enabled:'true'},
      {sessionId:worker.sessionId},{workspaceId:other},{confirmed:false},{exemptAccountIds:[accountId,accountId]}])
      await assert.rejects(save({...opts,...invalid}),/INVALID_REQUEST/);
    for(const bad of [foreignWorker,customer,owner])await assert.rejects(save({...opts,exemptAccountIds:[bad.userId]}),/ACCESS_DENIED/);
    await assert.rejects(raw('saveRules',{...opts,enabled:'true'}),/INVALID_REQUEST/);
    await assert.rejects(raw('saveRules',{...opts,confirmed:false}),/CONFIRMATION_REQUIRED/);
    assert.deepEqual(await save(opts),{ok:true,version:1});assert.deepEqual(await save(opts),{ok:true,version:1});
    await assert.rejects(save({...opts,qualityPoints:80}),/CONFLICT/);
    await assert.rejects(save({...opts,requestId:randomUUID()}),/CONFLICT/);
    assert.equal((await rules()).effectiveFrom,initial.today);
    assert.equal((await edge(outsider,'rules')).version,0);
    assert.equal(await balance(),0);
  });
  await t.test('No retroactive events, no imported salary data, no cross-company or forged delta',async()=>{
    for(const invalid of [{day:'2020-01-01'},{day:'2999-01-01'},{day:'2027-02-30'},{note:' '},{minutes:1441},{kind:'deduction'},
      {delta:50},{confirmed:false},{accountId:null},{excused:1},{note:'x'.repeat(241)}])
      await assert.rejects(submit(event('late',invalid)),/INVALID_REQUEST/);
    for(const actor of [owner,foreignWorker,customer])await assert.rejects(submit(event('late',{accountId:actor.userId})),/ACCESS_DENIED/);
    await assert.rejects(raw('recordEvent',event('late',{excused:false,delta:50})),/INVALID_REQUEST/);
    await assert.rejects(submit(event('late',{expectedVersion:0})),/CONFLICT/);
  });
  await t.test('Quality +20, late at 10 min -5, absence -10, verified error -1, daily slots across keys',async()=>{
    const first=event('quality');
    await check(first,'applied',20);await check(first,'applied',20);
    await assert.rejects(submit({...first,note:'Changed'}),/CONFLICT/);
    await check(event('quality'),'duplicate');
    await check(event('late'),'applied',-5);await check(event('late',{minutes:60}),'duplicate');
    await check(event('unexcusedAbsence'),'applied',-10);await check(event('verifiedError'),'applied',-1);
    assert.equal(await balance(),4);
    assert.equal(await count('wow_fin.attendance'),0);assert.equal(await count('wow_fin.slips'),0);
  });
  await t.test('Excused, exempt, below threshold and insufficient once only, no carry-over',async()=>{
    const thirdId=third.userId;
    await check(event('quality',{accountId:peer.userId}),'exempt');
    await check(event('late',{minutes:9,accountId:thirdId}),'belowThreshold');
    await check(event('unexcusedAbsence',{accountId:thirdId,excused:true}),'excused');
    await check(event('verifiedError',{accountId:thirdId}),'insufficient');
    await check(event('quality',{accountId:thirdId}),'applied',20);
    for(const kind of ['late','unexcusedAbsence','verifiedError'])await check(event(kind,{accountId:thirdId}),'duplicate');
    assert.equal(await balance(thirdId),20);
    await save(write({...config,expectedVersion:1,exemptAccountIds:[],absencePoints:0}));
    await check(event('quality',{accountId:peer.userId,expectedVersion:2}),'duplicate');
    await check(event('unexcusedAbsence',{accountId:peer.userId,expectedVersion:2}),'disabled');
  });
  await t.test('No deduction against reserved balance or on disabled rules, migration replay retains history',async()=>{
    await edge(owner,'award',write({accountId:peer.userId,delta:100,note:'Fixture only'}));
    const detail=await edge(peer,'detail',{accountId:peer.userId});
    await edge(peer,'claim',write({points:100,expectedEventId:detail.lastEventId}));
    await check(event('late',{accountId:peer.userId,expectedVersion:2}),'insufficient');
    assert.equal(await balance(peer.userId),100);
    await save(write({...config,enabled:false,expectedVersion:2}));
    await assert.rejects(submit(event('verifiedError',{accountId:peer.userId,expectedVersion:3})),/REWARDS_DISABLED/);
    await db.exec(await file(modulePath));assert.equal((await rules()).version,3);
    assert.equal(await balance(),4);
  });
});

