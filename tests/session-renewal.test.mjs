import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler,sha256,failure} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';

const require=createRequire(import.meta.url);
const policy=require('../accounts-policy.js'),dataPolicy=require('../accounts-data-policy.js'),costCore=require('../product-cost-core.js');
const token=actor=>'fixture.'+Buffer.from(JSON.stringify({session_id:actor.sessionId})).toString('base64url')+'.signature';
const request=(body,bearer)=>new Request('https://fixture.invalid/functions/v1/wow-cloud',{
  method:'POST',headers:{'content-type':'application/json',...(bearer?{authorization:'Bearer '+bearer}:{})},body:JSON.stringify(body)
});

test('verified refresh renews an expired bound employee lease through the complete installed SQL guards',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  for(const name of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(name));
  const scalar=async(sql,params=[]) => (await db.query(sql,params)).rows[0];
  const times=async a=>scalar('select started_at,last_active_at,closed_at,session_version from public.wow_sessions where session_id=$1',[a.sessionId]);
  const snapshot=async a=>scalar("select public.wow_device_session('session.snapshot',$1) result",[a]);
  const renew=async a=>(await scalar('select public.wow_session_refresh($1) result',[a])).result;
  async function account({role='sales',bound=true,expired=true,founder=false}={}){
    const userId=randomUUID(),sessionId=randomUUID(),workspaceId=randomUUID(),installationHash=randomBytes(32).toString('hex');
    await db.query('insert into public.wow_workspaces(id,name) values($1,$2)',[workspaceId,workspaceId]);
    await db.query('insert into auth.users(id,email) values($1,$2)',[userId,userId+'@fixture.invalid']);
    await db.query("insert into auth.sessions(id,user_id,created_at) values($1,$2,now()-interval '45 days')",[sessionId,userId]);
    await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',[userId,workspaceId,userId+'@fixture.invalid',userId.slice(0,8),role]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    if(bound)await db.query('insert into public.wow_account_installations(account_id,digest) values($1,$2)',[userId,installationHash]);
    if(founder)await db.query('insert into public.wow_platform_owners(user_id) values($1)',[userId]);
    if(expired)await db.query("update public.wow_sessions set started_at=now()-interval '45 days',last_active_at=now()-interval '45 days' where session_id=$1",[sessionId]);
    return {userId,sessionId,installationHash,workspaceId};
  }
  for(const [name,age] of [['idle',"started_at=now()-interval '2 hours',last_active_at=now()-interval '31 minutes'"],['absolute',"started_at=now()-interval '9 hours',last_active_at=now()-interval '1 minute'"],['long closed browser',"started_at=now()-interval '45 days',last_active_at=now()-interval '45 days'"]])await t.test(name+' window renews without creating or reopening a session',async()=>{
    const a=await account();await db.query('update public.wow_sessions set '+age+' where session_id=$1',[a.sessionId]);
    await assert.rejects(snapshot(a),/SESSION_EXPIRED/);
    await assert.rejects(scalar("select public.wow_service('session.touch',$1) result",[a]),/SESSION_EXPIRED/);
    const before=await times(a),providerBefore=await scalar('select created_at from auth.sessions where id=$1',[a.sessionId]);
    const result=await renew(a),after=await times(a);
    assert.equal(result.identity.currentAccount.id,a.userId);assert.equal(result.identity.currentAccount.role,'sales');
    assert.equal(result.workspaceId,a.workspaceId);assert.equal(after.session_version,before.session_version);assert.equal(after.closed_at,null);
    assert(after.started_at>before.started_at);assert(after.last_active_at>before.last_active_at);
    assert.deepEqual(await scalar('select created_at from auth.sessions where id=$1',[a.sessionId]),providerBefore);
    await snapshot(a);await renew(a);assert.deepEqual(await times(a),after,'a repeated valid refresh is not activity');
    assert.equal((await scalar('select count(*)::int n from public.wow_sessions where account_id=$1',[a.userId])).n,1);
  });
  await t.test('a still-valid legacy session and an owner preserve existing snapshot semantics and clocks',async()=>{
    for(const options of [{expired:false},{expired:false,bound:false},{role:'owner',bound:false},{role:'sales',founder:true,bound:false}]){
      const a=await account(options);if(options.bound===false)a.installationHash=null;
      const before=await times(a);const result=await renew(a);assert.equal(result.identity.currentAccount.id,a.userId);
      if(!options.founder)assert.deepEqual(await times(a),before);
    }
  });
  await t.test('an existing paired installation can renew without creating another binding',async()=>{
    const a=await account(),paired=randomBytes(32).toString('hex');
    await db.query('insert into public.wow_paired_installations(account_id,digest) values($1,$2)',[a.userId,paired]);
    const result=await renew({...a,installationHash:paired});assert.equal(result.identity.currentAccount.id,a.userId);
    assert.equal((await scalar('select count(*)::int n from public.wow_paired_installations where account_id=$1',[a.userId])).n,1);
  });
  const denied=async(name,change,error,input={})=>t.test(name+' cannot revive access or alter clocks',async()=>{
    const a=await account();await change(a);const before=await times(a);
    await assert.rejects(renew({...a,...input}),error);assert.deepEqual(await times(a),before);
  });
  await denied('closed session',a=>db.query('update public.wow_sessions set closed_at=now() where session_id=$1',[a.sessionId]),/SESSION_REVOKED/);
  await denied('missing WOW session',a=>db.query('delete from public.wow_sessions where session_id=$1',[a.sessionId]),/SESSION_REVOKED/);
  await denied('stale epoch',a=>db.query('update public.wow_sessions set session_version=2 where session_id=$1',[a.sessionId]),/SESSION_REVOKED/);
  await denied('wrong epoch claim',async()=>{},/SESSION_REVOKED/,{expectedSessionVersion:99});
  await denied('missing primary binding',a=>db.query('delete from public.wow_account_installations where account_id=$1',[a.userId]),/SESSION_REVOKED/);
  await denied('missing device proof',async()=>{},/DEVICE_PROOF_REQUIRED/,{installationHash:null});
  await denied('wrong device proof',async()=>{},/DEVICE_ALREADY_BOUND/,{installationHash:'b'.repeat(64)});
  await denied('blocked device',a=>db.query('update public.wow_account_installations set blocked=true where account_id=$1',[a.userId]),/DEVICE_BLOCKED/);
  await denied('founder-only mismatch',async()=>{},/ACCESS_DENIED/,{founderOnly:true});
  await denied('activation claim',async()=>{},/AUTH_REQUIRED/,{activationWorkspace:randomUUID()});
  await denied('pairing claim',async()=>{},/AUTH_REQUIRED/,{pairingDigest:'a'.repeat(64)});
  await denied('expired provider session',a=>db.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[a.sessionId]),/AUTH_REQUIRED/);
  await denied('missing provider session',a=>db.query('delete from auth.sessions where id=$1',[a.sessionId]),/AUTH_REQUIRED/);
  await denied('banned provider user',a=>db.query("update auth.users set banned_until=now()+interval '1 day' where id=$1",[a.userId]),/AUTH_REQUIRED/);
  await denied('deleted provider user',a=>db.query('update auth.users set deleted_at=now() where id=$1',[a.userId]),/AUTH_REQUIRED/);
  await denied('anonymous provider user',a=>db.query('update auth.users set is_anonymous=true where id=$1',[a.userId]),/AUTH_REQUIRED/);
  await denied('expired account',a=>db.query("update public.wow_accounts set expires_at=now()-interval '1 second' where id=$1",[a.userId]),/ACCOUNT_UNAVAILABLE/);
  await denied('suspended account',a=>db.query("update public.wow_accounts set status='suspended' where id=$1",[a.userId]),/ACCOUNT_UNAVAILABLE/);
  await denied('suspended workspace',a=>db.query("update public.wow_workspaces set status='suspended' where id=$1",[a.workspaceId]),/ACCOUNT_UNAVAILABLE/);
  for(const outcome of ['pending','unconfirmed'])await denied(outcome+' password rotation',a=>db.query('insert into public.wow_password_rotations(account_id,workspace_id,actor_id,operation_id,session_version,preserved_session,outcome) values($1,$2,$1,$3,1,$4,$5)',[a.userId,a.workspaceId,randomUUID(),a.sessionId,outcome]),/PASSWORD_RESET_PENDING/);
  await t.test('only service_role can invoke the internal renewal RPC',async()=>{
    const acl=await scalar("select has_function_privilege('anon','public.wow_session_refresh(jsonb)','execute') anon,has_function_privilege('authenticated','public.wow_session_refresh(jsonb)','execute') authenticated,has_function_privilege('service_role','public.wow_session_refresh(jsonb)','execute') service");
    assert.deepEqual(acl,{anon:false,authenticated:false,service:true});
  });
});

test('Edge renews only after provider refresh and live user verification, ignoring body actor and epoch claims',async()=>{
  const actor={userId:randomUUID(),sessionId:randomUUID()},proof='a'.repeat(64),calls=[];
  const jwt=token(actor),identity={currentAccount:{id:actor.userId,role:'sales',sessionVersion:1}};
  const handler=createHandler({policy,dataPolicy,costCore,
    auth:{refresh:async credential=>{assert.equal(credential,'fixture-refresh');calls.push('refresh');return {access_token:jwt,refresh_token:'rotated'};},
      getUser:async bearer=>{assert.equal(bearer,jwt);calls.push('verify');return {id:actor.userId};}},
    deviceSession:()=>assert.fail('refresh cannot open a session'),
    renewSession:async data=>{calls.push('renew');assert.deepEqual(data,{...actor,installationHash:await sha256(actor.userId+':'+proof),founderOnly:false});return {workspaceId:'workspace',identity};},
    rpc:async(action,data)=>{assert.equal(action,'session.snapshot');assert.deepEqual(data,actor);calls.push('snapshot');return {workspaceId:'workspace',identity};}
  });
  const response=await handler(request({action:'auth.refresh',refreshToken:'fixture-refresh',installationProof:proof,userId:'forged',sessionId:'forged',expectedSessionVersion:999,installationHash:'forged',activationWorkspace:'forged',pairingDigest:'forged'}));
  assert.equal(response.status,200);assert.equal((await response.json()).session.refresh_token,'rotated');assert.deepEqual(calls,['refresh','verify','renew']);
  calls.length=0;assert.equal((await handler(request({action:'session.snapshot',renew:true},jwt))).status,200);assert.deepEqual(calls,['verify','snapshot']);
  calls.length=0;assert.equal((await handler(request({action:'session.refresh'},jwt))).status,400);assert.deepEqual(calls,[]);
});

test('provider or live verification rejection never reaches renewal and transient provider errors remain recoverable',async()=>{
  const actor={userId:randomUUID(),sessionId:randomUUID()};
  for(const stage of ['refresh','verify'])for(const status of [401,503,429]){
    const handler=createHandler({policy,dataPolicy,costCore,deviceSession:()=>assert.fail('no session'),renewSession:()=>assert.fail('no renewal'),
      auth:{refresh:async()=>{if(stage==='refresh')throw failure(status===401?'AUTH_REQUIRED':'SERVICE_UNAVAILABLE',status);return {access_token:token(actor),refresh_token:'rotated'};},
        getUser:async()=>{throw failure(status===401?'AUTH_REQUIRED':'SERVICE_UNAVAILABLE',status);}}
    });
    assert.equal((await handler(request({action:'auth.refresh',refreshToken:'fixture'}))).status,status);
  }
});

test('REST renewal targets only the fixed service-only RPC and never forwards a client bearer credential',async()=>{
  let call;const remote=createRestDependencies({url:'https://fixture.invalid',serviceKey:'sb_secret_fixture',fetch:async(url,options)=>{call={url,options};return Response.json({workspaceId:'fixture'});}});
  const data={userId:randomUUID(),sessionId:randomUUID(),installationHash:'a'.repeat(64)};await remote.renewSession(data);
  assert.equal(call.url,'https://fixture.invalid/rest/v1/rpc/wow_session_refresh');assert.deepEqual(JSON.parse(call.options.body),{p_data:data});
  assert.equal(call.options.headers.apikey,'sb_secret_fixture');assert.equal(call.options.headers.authorization,undefined);
  assert.throws(()=>remote.moduleRpc('wow_session_refresh','run',data),/SERVER_CONFIGURATION/);
});
