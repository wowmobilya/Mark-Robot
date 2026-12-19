import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createLocationActions} from '../supabase/functions/wow-cloud/modules/location-share.mjs';

const origin='https://location.fixture.invalid';
const iso=(time=Date.now())=>new Date(time).toISOString();
const sample=(extra={})=>({generation:0,requestId:randomUUID(),latitude:0,longitude:-1.25,accuracy:6.5,
  sampledAt:iso(Date.now()-3000),address:{country:'Türkiye',district:'İnegöl',region:'Bursa',street:'Örnek Sokak',details:'Fixture only'},...extra});

test('location RPCs enforce consent ordering, expiry, and membership through the Edge handler and real SQL',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  for(const name of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(name));
  const home=randomUUID(),other=randomUUID(),actors=new Map();
  for(const id of [home,other])await db.query('insert into wow_workspaces(id,name) values($1,$2)',[id,id]);
  async function actor(workspace,role){
    const userId=randomUUID(),sessionId=randomUUID(),login=userId.slice(0,8);
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,login+'@fixture.invalid']);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',[userId,workspace,login+'@fixture.invalid',login,role]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
    actors.set(token,userId);return {userId,sessionId,token,login};
  }
  async function signInAgain(account){
    account.sessionId=randomUUID();
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[account.sessionId,account.userId]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) select $1,id,session_version from wow_accounts where id=$2',[account.sessionId,account.userId]);
    account.token='fixture.'+Buffer.from(JSON.stringify({session_id:account.sessionId})).toString('base64url')+'.fixture';
    actors.set(account.token,account.userId);
  }
  const customer=await actor(home,'customer'),owner=await actor(home,'owner'),elsewhere=await actor(other,'owner'),founder=await actor(other,'owner');
  await db.query('insert into wow_platform_owners(user_id) values($1)',[founder.userId]);
  const remote=createRestDependencies({url:origin,serviceKey:'sb_secret_fixture',fetch:async(raw,options)=>{
    const url=new URL(raw);assert.equal(url.origin,origin);
    if(url.pathname==='/auth/v1/user'){
      const id=actors.get(options.headers.authorization?.replace(/^Bearer /,''));
      return id?Response.json({id,is_anonymous:false}):Response.json({message:'invalid'},{status:401});
    }
    if(url.pathname==='/rest/v1/rpc/wow_books_scope'){
      const body=JSON.parse(options.body);
      return Response.json((await db.query('select public.wow_books_scope($1,$2) as value',[body.p_user,body.p_session])).rows[0].value);
    }
    assert.equal(url.pathname,'/rest/v1/rpc/wow_location_service');
    const body=JSON.parse(options.body);
    try{
      const {rows}=await db.query('select public.wow_location_service($1,$2,$3,$4::jsonb) result',[body.p_user,body.p_session,body.p_action,JSON.stringify(body.p_data)]);
      return Response.json(rows[0].result);
    }catch(error){return Response.json({code:error.code,message:error.message,details:error.detail},{status:400});}
  }});
  const app=createHandler({...remote,origins:[origin],moduleActions:createLocationActions(remote)});
  async function call(who,action,body={},status=200){
    const response=await app(new Request(origin+'/functions/v1/wow-cloud',{method:'POST',
      headers:{'content-type':'application/json',origin,...(who?{authorization:'Bearer '+who.token}:{})},body:JSON.stringify({action,...body})}));
    const value=await response.json();assert.equal(response.status,status,action+' '+(value.error?.code||'ok'));
    assert.equal(response.headers.get('cache-control'),'no-store');
    if(status!==200)assert.deepEqual(Object.keys(value.error).filter(key=>key!=='retryAfter').sort(),['code','message']);
    if(status!==200)return value;
    // Each response carries the DB time for device clock calibration. It can
    // legitimately change between otherwise identical, idempotent responses.
    const {serverCheckedAt,...stable}=value;
    assert.equal(typeof serverCheckedAt,'string');
    assert(Math.abs(Date.now()-Date.parse(serverCheckedAt))<10000,'server-supplied time must be fresh and parseable');
    return stable;
  }
  const share=sample();
  await t.test('only service RPC can read data and no public action sees another account',async()=>{
    const result=await db.query("select has_function_privilege('anon','public.wow_location_service(uuid,uuid,text,jsonb)','execute') anon,has_function_privilege('authenticated','public.wow_location_service(uuid,uuid,text,jsonb)','execute') member,has_schema_privilege('authenticated','wow_location','usage') schema,has_table_privilege('anon','wow_location.shares','select') raw,has_function_privilege('service_role','public.wow_location_service(uuid,uuid,text,jsonb)','execute') service");
    assert.deepEqual(result.rows[0],{anon:false,member:false,schema:false,raw:false,service:true});
    for(const action of ['location.mine','location.share','location.revoke','location.list','platform.locations.list'])await call(null,action,{},401);
    assert.deepEqual(await call(customer,'location.mine'),{ok:true,generation:0,location:null});
    for(const wrong of [{accountId:owner.userId},{workspaceId:other},{role:'owner'},{userId:owner.userId}])await call(customer,'location.share',{...share,...wrong},422);
    await call(customer,'location.list',{},403);await call(owner,'platform.locations.list',{workspaceId:other},403);
    await call(founder,'platform.locations.list',{},422);await call(founder,'platform.locations.list',{workspaceId:randomUUID()},404);
  });
  await t.test('share, retry, isolation, disabled accounts, and address validation',async()=>{
    for(const invalid of [{latitude:91},{longitude:null},{accuracy:-1},{sampledAt:iso(Date.now()+60000)},{sampledAt:iso(Date.now()-301000)},
      {sampledAt:'2026-02-31T00:00:00.000Z'},{generation:-1},{requestId:'bad'},
      {address:null},{address:[]},{address:{admin:true}},{address:{city:'x'.repeat(121)}},{address:{postalCode:'😀'.repeat(33)}},{address:{street:'invalid\ncontrol'}},{address:{details:42}}]){
      await call(customer,'location.share',{...share,...invalid},422);
    }
    const [result,retry]=await Promise.all([call(customer,'location.share',share),call(customer,'location.share',share)]);
    assert.deepEqual(retry,result);
    assert.deepEqual(result.location.address,share.address);assert.equal(result.location.latitude,0);
    assert.equal(Date.parse(result.location.expiresAt)-Date.parse(result.location.sharedAt),86400000);
    assert.deepEqual(await call(customer,'location.share',share),result);
    for(const change of [{latitude:2},{address:{city:'Other'}},{sampledAt:iso()}])
      assert.equal((await call(customer,'location.share',{...share,...change},409)).error.code,'IDEMPOTENCY_MISMATCH');
    assert.equal((await call(customer,'location.share',sample({sampledAt:iso()}),429)).error.code,'RATE_LIMITED');
    assert.equal((await call(customer,'location.share',sample({sampledAt:iso(Date.parse(share.sampledAt)-1)}),409)).error.code,'CONFLICT');
    assert.deepEqual(await call(owner,'location.mine'),{ok:true,generation:0,location:null});
    const company=await call(owner,'location.list'),platform=await call(founder,'platform.locations.list',{workspaceId:home});
    assert.deepEqual(company,platform);assert.equal(company.items[0].accountId,customer.userId);assert.equal(company.total,1);
    assert.deepEqual(company.items[0].address,share.address);assert.equal(company.workspaceId,home);
    assert.deepEqual((await call(elsewhere,'location.list')).items,[]);
    assert.deepEqual((await call(owner,'location.list',{offset:40})).items,[]);
    await call(owner,'location.list',{workspaceId:other},422);
    await db.query("update wow_accounts set status='suspended' where id=$1",[customer.userId]);
    assert.equal((await call(owner,'location.list')).total,0);await call(customer,'location.mine',{},403);
    await db.query("update wow_accounts set status='active' where id=$1",[customer.userId]);
    await db.query("update wow_workspaces set status='suspended' where id=$1",[home]);
    assert.equal((await call(founder,'platform.locations.list',{workspaceId:home})).total,0);
    await db.query("update wow_workspaces set status='active' where id=$1",[home]);
    await signInAgain(customer);await signInAgain(owner);
  });
  await t.test('revoke blocks earlier samples, retries and late requests without deleting fresh consent',async()=>{
    const revoked={ok:true,generation:1,location:null};
    const fences=await Promise.all([call(customer,'location.revoke',{generation:0}),call(customer,'location.revoke',{generation:0})]);
    assert.deepEqual(fences,[revoked,revoked]);
    assert.equal((await call(owner,'location.list')).total,0);
    assert.equal((await call(customer,'location.share',share,409)).error.code,'CONFLICT');
    assert.equal((await call(customer,'location.share',{...share,generation:1},409)).error.code,'CONFLICT');
    assert.equal((await call(customer,'location.share',{...share,generation:1,requestId:randomUUID()},409)).error.code,'CONFLICT');
    assert.equal((await call(customer,'location.share',{...share,generation:1,sampledAt:iso()},409)).error.code,'CONFLICT');
    const stored=(await db.query('select latitude,longitude,accuracy,address from wow_location.shares where account_id=$1',[customer.userId])).rows[0];
    assert(Object.values(stored).every(value=>value===null));
    await db.query("update wow_location.shares set shared_at=now()-interval '11 seconds',revoked_at=now()-interval '2 seconds' where account_id=$1",[customer.userId]);
    const fresh=sample({generation:1,sampledAt:iso(Date.now()-500),address:{city:'İnegöl'}});
    const next=await call(customer,'location.share',fresh);
    assert.deepEqual((await call(customer,'location.revoke',{generation:0})).location,next.location);
    assert.deepEqual((await call(customer,'location.mine')).location,next.location);
    const state=await call(elsewhere,'location.revoke',{generation:0});assert.equal(state.generation,1);
    await call(elsewhere,'location.share',sample(),409);assert.equal((await call(elsewhere,'location.mine')).location,null);
  });
  await t.test('soft deletion forgets location and receipts permanently; restoring the account starts without a sample',async()=>{
    const member=await actor(other,'customer');
    const before=sample();
    await call(member,'location.share',before);
    assert.equal((await call(elsewhere,'location.list')).total,1);
    await db.query("update wow_accounts set status='deleted',deleted_at=now() where id=$1",[member.userId]);
    const row=(await db.query('select generation,latitude,longitude,accuracy,address,sampled_at,shared_at,expires_at from wow_location.shares where account_id=$1',[member.userId])).rows[0];
    assert.equal(Number(row.generation),1);
    assert(Object.entries(row).filter(([key])=>key!=='generation').every(([,value])=>value===null));
    assert.equal((await db.query('select from wow_location.receipts where account_id=$1',[member.userId])).rows.length,0);
    await db.query("update wow_accounts set status='active',deleted_at=null where id=$1",[member.userId]);
    await signInAgain(member);
    assert.equal((await call(elsewhere,'location.list')).total,0);
    assert.deepEqual(await call(member,'location.mine'),{ok:true,generation:1,location:null});
    await call(member,'location.share',before,409);
    const first=await actor(other,'customer');
    const pending=sample();
    await db.query("update wow_accounts set status='deleted',deleted_at=now() where id=$1",[first.userId]);
    await db.query("update wow_accounts set status='active',deleted_at=null where id=$1",[first.userId]);
    await signInAgain(first);
    assert.deepEqual(await call(first,'location.mine'),{ok:true,generation:1,location:null});
    await call(first,'location.share',pending,409);
    await db.query('delete from wow_sessions where account_id=$1',[member.userId]);
    await db.query('delete from wow_accounts where id=$1',[member.userId]);
    assert.equal((await db.query('select from wow_location.shares where account_id=$1',[member.userId])).rows.length,0);
  });
  await t.test('24-hour expiry hides the entire sample immediately and the scheduled sweep erases it',async()=>{
    await db.query("update wow_location.shares set expires_at=now()-interval '1 second' where account_id=$1",[customer.userId]);
    assert.equal((await call(customer,'location.mine')).location,null);assert.equal((await call(owner,'location.list')).total,0);
    assert.equal((await call(founder,'platform.locations.list',{workspaceId:home})).total,0);
    const {rows}=await db.query("select command from cron.job where jobname='wow-location-expiry'");
    assert.equal(rows.length,1);await db.exec(rows[0].command);
    const remaining=(await db.query('select latitude,longitude,accuracy,address,sampled_at,shared_at,generation from wow_location.shares where account_id=$1',[customer.userId])).rows[0];
    assert.equal(Number(remaining.generation),1);delete remaining.generation;assert(Object.values(remaining).every(value=>value===null));
    await db.query("update wow_sessions set closed_at=now() where session_id=$1",[customer.sessionId]);
    await call(customer,'location.mine',{},401);
    await db.query("update wow_platform_owners set active=false where user_id=$1",[founder.userId]);
    await call(founder,'platform.locations.list',{workspaceId:home},403);
  });
});
