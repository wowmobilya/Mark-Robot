import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const digest=()=>randomBytes(32).toString('hex');
const challenge=()=>({requestId:randomUUID(),proof:digest()});
const allowed={allowed:true},denied={allowed:false},limited={limited:true};

test('company account recovery in isolated PostgreSQL',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const load=name=>readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8');
  for(const name of ['platform-companies','founder-activation','customer-auth','platform-account-password']){
    await db.exec(await load(name));
  }
  await db.exec('alter table auth.sessions add column if not exists ip inet');
  const migration=await load('account-recovery');
  await db.exec(migration);
  const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
  const step=(action,data)=>db.transaction(async tx=>{
    await tx.exec('set local role service_role');
    const result=await tx.query('select public.wow_recovery_step($1,$2::jsonb) value',[action,JSON.stringify(data)]);
    return result.rows[0].value;
  });
  const company=randomUUID(),other=randomUUID();
  const resetOK=user=>({allowed:true,username:user.username,loginIp:null});
  await db.query("insert into wow_workspaces(id,name) values($1,'A'),($2,'B')",[company,other]);
  async function session(userId){
    const sessionId=randomUUID();
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) select $1,id,session_version from wow_accounts where id=$2',[sessionId,userId]);
    return {userId,sessionId};
  }
  async function account(workspaceId,role,username=randomUUID(),emailHash=digest()){
    const userId=randomUUID(),login=userId+'@fixture.invalid';
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,login]);
    await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',
      [userId,workspaceId,login,username,role]);
    return {actor:await session(userId),lookup:{workspaceId,username,emailHash}};
  }
  // Advance just the relevant fixture clocks, without a sleep or a live provider.
  const cool=({actor,lookup})=>db.query("update wow_recovery.limits set last_sent=now()-interval '61 seconds' where bucket in ($1,$2)",
    ['account:'+actor.userId,'address:'+lookup.emailHash]);
  const expire=code=>db.query("update wow_recovery.proofs set expires_at=now()-interval '1 second' where request_id=$1",[code.requestId]);
  async function enroll(user){
    const {actor,lookup}=user,code=challenge();
    assert.deepEqual(await step('verify',{...actor,emailHash:lookup.emailHash,...code}),allowed);
    assert.deepEqual(await step('confirm',{...actor,...code}),{verified:true});
    assert.deepEqual(await step('confirm',{...actor,...code}),denied);
    await cool(user);
  }

  await t.test('reapplication preserves private recovery records and service-only RPC grants',async()=>{
    const user=await account(company,'owner');
    await enroll(user);
    await db.exec(migration);
    assert.equal((await step('status',user.actor)).verified,true);
    for(const role of ['anon','authenticated','service_role']){
      const grants=await one(`select has_function_privilege($1,'public.wow_recovery_step(text,jsonb)','execute') as rpc,
        has_schema_privilege($1,'wow_recovery','usage') as direct`,[role]);
      assert.deepEqual(grants,{rpc:role==='service_role',direct:false});
      const tables=await db.query(`select relname,relrowsecurity,has_table_privilege($1,oid,'SELECT,INSERT,UPDATE,DELETE') as direct
        from pg_class where relnamespace='wow_recovery'::regnamespace and relkind='r' order by relname`,[role]);
      assert.deepEqual(tables.rows.map(row=>row.relname),['contacts','limits','proofs']);
      assert.ok(tables.rows.every(row=>row.relrowsecurity&&!row.direct));
    }
  });

  await t.test('mail context uses the matched login IP and drops enrollment on account transfer',async()=>{
    const user=await account(company,'sales'),{actor,lookup}=user,code=challenge();
    await enroll(user);
    await db.query("update auth.sessions set ip='192.0.2.8' where id=$1",[actor.sessionId]);
    assert.deepEqual(await step('reset',{...lookup,...code}),{...resetOK(lookup),loginIp:'192.0.2.8'});
    await db.query('update wow_accounts set username=$1 where id=$2',[randomUUID(),actor.userId]);
    assert.deepEqual(await step('redeem',{...code,ticketHash:digest()}),denied);
    assert.deepEqual(await step('reset',{...lookup,...challenge()}),denied);
    assert.equal((await one('select count(*)::int n from wow_recovery.contacts where account_id=$1',[actor.userId])).n,0);
  });
  await t.test('customer and platform founder are outside company recovery',async()=>{
    const customer=await account(company,'customer'),founder=await account(other,'owner');
    await db.query('insert into wow_platform_owners(user_id) values($1)',[founder.actor.userId]);
    for(const {actor,lookup} of [customer,founder]){
      assert.deepEqual(await step('status',actor),denied);
      assert.deepEqual(await step('verify',{...actor,emailHash:lookup.emailHash,...challenge()}),denied);
      assert.equal(await one('select 1 from wow_recovery.proofs where account_id=$1',[actor.userId]),undefined);
    }
  });

  await t.test('first reset works right after confirming, but repeats still respect the minute limit',async()=>{
    const {actor,lookup}=await account(company,'sales'),code=challenge();
    assert.deepEqual(await step('verify',{...actor,emailHash:lookup.emailHash,...code}),allowed);
    assert.deepEqual(await step('confirm',{...actor,...code}),{verified:true});
    const first=challenge();
    assert.deepEqual(await step('reset',{...lookup,...first}),resetOK(lookup));
    assert.deepEqual(await step('reset',{...lookup,...challenge()}),limited);
    assert.deepEqual(await step('redeem',{...first,ticketHash:digest()}),allowed);
    const counts=await db.query('select total from wow_recovery.limits where bucket in ($1,$2)',
      ['account:'+actor.userId,'address:'+lookup.emailHash]);
    assert.deepEqual(counts.rows.map(r=>r.total),[2,2]);
  });

  await t.test('a shared address busy in a different tenant does not consume an account allowance',async()=>{
    const first=await account(company,'sales'),second=await account(other,'sales',randomUUID(),first.lookup.emailHash);
    await enroll(first);
    assert.deepEqual(await step('verify',{...second.actor,emailHash:second.lookup.emailHash,...challenge()}),allowed);
    assert.deepEqual(await step('reset',{...first.lookup,...challenge()}),limited);
    assert.equal((await one('select total from wow_recovery.limits where bucket=$1',['account:'+first.actor.userId])).total,1);
  });

  await t.test('a shared address used elsewhere before confirmation retains its own cooldown',async()=>{
    const first=await account(company,'sales'),second=await account(other,'sales',randomUUID(),first.lookup.emailHash);
    const code=challenge();
    assert.deepEqual(await step('verify',{...first.actor,emailHash:first.lookup.emailHash,...code}),allowed);
    await cool(first);
    assert.deepEqual(await step('verify',{...second.actor,emailHash:first.lookup.emailHash,...challenge()}),allowed);
    assert.deepEqual(await step('confirm',{...first.actor,...code}),{verified:true});
    assert.deepEqual(await step('reset',{...first.lookup,...challenge()}),limited);
    assert.equal((await one('select total from wow_recovery.limits where bucket=$1',['account:'+first.actor.userId])).total,1);
  });

  await t.test('first reset cannot exceed the hourly budget even when the email is newly confirmed',async()=>{
    const user=await account(company,'owner'),{actor,lookup}=user;
    const last=challenge();
    for(let i=0;i<5;i++){
      if(i)await cool(user);
      assert.deepEqual(await step('verify',{...actor,emailHash:lookup.emailHash,...(i===4?last:challenge())}),allowed);
    }
    assert.deepEqual(await step('confirm',{...actor,...last}),{verified:true});
    assert.deepEqual(await step('reset',{...lookup,...challenge()}),limited);
  });

  await t.test('verification requires the original active account session',async()=>{
    const {actor,lookup}=await account(company,'sales'),code=challenge();
    const second=await session(actor.userId);
    await assert.rejects(step('status',{...actor,sessionId:randomUUID()}),/AUTH_REQUIRED/);
    assert.deepEqual(await step('verify',{...actor,emailHash:lookup.emailHash,...code}),allowed);
    assert.deepEqual(await step('confirm',{...second,...code}),denied);
    await db.query("update wow_sessions set last_active_at=now()-interval '31 minutes' where session_id=$1",[actor.sessionId]);
    await assert.rejects(step('confirm',{...actor,...code}),/SESSION_EXPIRED/);
    await db.query('update wow_accounts set session_version=session_version+1 where id=$1',[actor.userId]);
    await assert.rejects(step('status',second),/SESSION_REVOKED/);
  });

  await t.test('resend replaces only after cooldown, caps attempts, and enforces expiry',async()=>{
    const user=await account(company,'sales'),{actor,lookup}=user;
    const send=code=>step('verify',{...actor,emailHash:lookup.emailHash,...code});
    const first=challenge(),next=challenge();
    assert.deepEqual(await send(first),allowed);
    assert.deepEqual(await send(next),limited);
    assert.equal((await one('select request_id from wow_recovery.proofs where account_id=$1',[actor.userId])).request_id,first.requestId);
    await cool(user);
    assert.deepEqual(await send(next),allowed);
    assert.deepEqual(await step('confirm',{...actor,...first}),denied);
    const mismatch={...actor,...next,proof:digest()};
    for(let i=0;i<5;i++)assert.deepEqual(await step('confirm',mismatch),denied);
    assert.deepEqual(await step('confirm',{...actor,...next}),denied);
    assert.equal((await one('select attempts from wow_recovery.proofs where account_id=$1',[actor.userId])).attempts,5);
    for(let i=3;i<=5;i++){
      const code=challenge();
      await cool(user);
      assert.deepEqual(await send(code),allowed);
      await expire(code);
      assert.deepEqual(await step('confirm',{...actor,...code}),denied);
    }
    await cool(user);
    assert.deepEqual(await send(challenge()),limited);
    assert.equal((await step('status',actor)).verified,false);
  });

  await t.test('reset selects a verified tenant, rejects ambiguity, and expires both stages',async()=>{
    const owner=await account(company,'owner','shared'),worker=await account(other,'sales','shared',owner.lookup.emailHash);
    await enroll(owner);
    assert.deepEqual(await step('reset',{...owner.lookup,workspaceId:other,...challenge()}),denied);
    await enroll(worker);
    assert.deepEqual(await step('reset',{...owner.lookup,workspaceId:null,...challenge()}),denied);
    const code=challenge(),ticketHash=digest();
    assert.deepEqual(await step('reset',{...owner.lookup,...code}),resetOK(owner.lookup));
    assert.equal((await one('select account_id from wow_recovery.proofs where request_id=$1',[code.requestId])).account_id,owner.actor.userId);
    await expire(code);
    assert.deepEqual(await step('redeem',{...code,ticketHash}),denied);
    await cool(worker);
    const fresh=challenge();
    assert.deepEqual(await step('reset',{...worker.lookup,...fresh}),resetOK(worker.lookup));
    assert.deepEqual(await step('redeem',{...fresh,ticketHash}),allowed);
    await expire(fresh);
    assert.deepEqual(await step('change',{requestId:fresh.requestId,proof:ticketHash}),denied);
    assert.equal(await one('select 1 from wow_password_rotations where account_id=$1',[worker.actor.userId]),undefined);
  });

  await t.test('cancelled deliveries and stale account versions cannot complete a reset',async()=>{
    const user=await account(company,'sales'),{actor,lookup}=user;
    await enroll(user);
    const cancelled=challenge(),stale=challenge(),ticketHash=digest();
    assert.deepEqual(await step('reset',{...lookup,...cancelled}),resetOK(lookup));
    await step('cancel',cancelled);
    assert.deepEqual(await step('redeem',{...cancelled,ticketHash}),denied);
    await cool(user);
    assert.deepEqual(await step('reset',{...lookup,...stale}),resetOK(lookup));
    await db.query('update wow_accounts set session_version=session_version+1 where id=$1',[actor.userId]);
    assert.deepEqual(await step('redeem',{...stale,ticketHash}),denied);
  });

  for(const [workspaceId,role] of [[company,'owner'],[other,'sales']]){
    await t.test(role+' verifies, redeems once, and completes a single password rotation',async()=>{
      const user=await account(workspaceId,role),{actor,lookup}=user;
      const {userId}=actor,code=challenge(),ticketHash=digest();
      const ticket={requestId:code.requestId,proof:ticketHash};
      const status=await step('status',actor);
      assert.deepEqual(status,{allowed:true,verified:false,workspaceId,username:lookup.username,sessionVersion:1});
      assert.deepEqual(await step('reset',{...lookup,...code}),denied);
      await enroll(user);
      assert.deepEqual(await step('status',actor),{...status,verified:true});
      await session(userId);
      assert.deepEqual(await step('reset',{...lookup,...code}),resetOK(lookup));
      assert.deepEqual(await step('change',code),denied);
      assert.deepEqual(await step('redeem',{...code,ticketHash}),allowed);
      assert.deepEqual(await step('redeem',{...code,ticketHash}),denied);
      const rotation=await step('change',ticket);
      assert.equal(rotation.workspaceId,workspaceId);
      assert.equal(rotation.accountId,userId);
      assert.equal(rotation.sessionVersion,status.sessionVersion+1);
      assert.deepEqual(await step('change',ticket),denied);
      assert.equal(await one('select 1 from wow_sessions where account_id=$1 and closed_at is null',[userId]),undefined);
      await assert.rejects(one('select wow_password_login_version($1)',[userId]),/PASSWORD_RESET_PENDING/);
      const result=await one("select wow_password_rotation_complete($1,$2,$1,$3,'changed') as receipt",[userId,workspaceId,rotation.operationId]);
      assert.equal(result.receipt.completed,true);
      assert.deepEqual(await step('change',ticket),denied);
      await assert.rejects(step('status',actor),/SESSION_REVOKED/);
      const fresh=await step('status',await session(userId));
      assert.equal(fresh.verified,true);
      assert.equal(fresh.sessionVersion,rotation.sessionVersion+1);
    });
  }
});
