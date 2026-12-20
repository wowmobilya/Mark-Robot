import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {IDBFactory} from 'fake-indexeddb';
import {createOfflineGrantActions} from '../supabase/functions/wow-cloud/modules/offline-grant.mjs';
const use=createRequire(import.meta.url),Store=use('../modules/platform/offline/store.js'),
  Grant=use('../modules/platform/offline/grant.js'),{permissionKeys}=use('../accounts-policy.js');
const origin='https://app.fixture.invalid',endpoint='https://service.fixture.invalid',day=86400000;
async function fixture({role='custom',bookAccess='second',apps=['accounting'],lifetime}={}){
  const key=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const signingKey=await webcrypto.subtle.exportKey('jwk',key.privateKey),{crv,kty,x,y}=signingKey;
  const pin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
  const state={time:1800000000000,calls:[]};
  const now=()=>state.time,store=Store.create({indexedDB:new IDBFactory(),crypto:webcrypto,now});
  const account={id:randomUUID(),role,sessionVersion:4,status:'active',permissions:bookAccess==='second'?[]:['finance.view'],
    expiresAt:lifetime?new Date(now()+lifetime).toISOString():null,
    ...(bookAccess?{bookAccess}:{}),...(apps?{offlineApps:apps}:{})};
  const d={user:account.id,workspace:randomUUID(),role,serverEpoch:4,continuationId:randomUUID(),bookAccess:account.bookAccess};
  const identity={currentAccount:account,allowedApps:apps||['mark','chat','showroom','accounting']};
  const issue=createOfflineGrantActions({signingKey,permissionKeys,endpoint,origins:[origin],now,
    rpc:async()=>structuredClone({workspaceId:d.workspace,identity}),
    offlineSessionTimes:async()=>{state.onCheck?.();return {started_at:new Date(now()),last_active_at:new Date(now())};}
  })['offline.memberGrant'];
  const actor={userId:account.id,sessionId:randomUUID()},request=new Request(endpoint,{headers:{origin}});
  const post=async body=>issue({actor,request,body});
  const send=async body=>{state.calls.push(body);return post(body);};
  const remote=accountingOffline=>Grant.remoteCopies({store,crypto:webcrypto,now,config:{accountingOffline,origin,endpoint,pin,permissionKeys}});
  const durable=remote(true),timed=remote(false),guard=()=>{};
  return Object.assign(state,{account,d,identity,post,retire:()=>durable.retire(d),
    enroll:(api=durable)=>api.enroll(d,account,now(),send,guard),read:(api=durable)=>api.read(d,guard),timed});
}
for(const options of [
  {role:'owner',bookAccess:null,apps:null},
  {role:'custom',bookAccess:'second',apps:['accounting']},
  {role:'custom',bookAccess:'both',apps:['chat','accounting']}
])test('accounting saved copies survive a 400 day outage · '+(options.bookAccess||options.role),async()=>{
  const f=await fixture(options);
  const limit=options.role==='owner'?day:1800000;
  assert.equal(await f.enroll(f.timed),f.time+limit);
  assert.equal((await f.read()).claims.v,options.apps?2:1);
  assert.equal(await f.enroll(),Infinity,'upgrades a fresh timed grant');
  assert.equal(await f.enroll(),Infinity);
  assert.equal(f.calls.length,2);
  assert.equal(f.calls[1].accountingOffline,true);
  assert.equal((await f.read(f.timed)).claims.exp*1000,f.time+limit);
  f.time+=400*day;
  const saved=await f.read();
  assert.equal(saved.claims.v,3);assert.equal(saved.claims.exp,null);
  assert.equal(saved.claims.purpose,'accounting-saved-copies');
  assert.deepEqual(saved.account.offlineApps,options.apps||undefined);
  assert.equal(saved.account.bookAccess,options.bookAccess||undefined);
  assert.deepEqual(saved.account.permissions,f.account.permissions);
  await assert.rejects(f.read(f.timed),{code:'OFFLINE_GRANT_INVALID'});
  assert.equal(await f.enroll(f.timed),f.time+limit,'timed refresh remains possible');
  assert.equal((await f.read()).claims.iat,saved.claims.iat,'renewing the ordinary grant preserves the accounting grant');
  await f.retire();assert.equal(await f.read(),null);
});
test('accounting copies honor an actual account expiration without extending it',async()=>{
  const f=await fixture({lifetime:20*day}),end=f.time+20*day;
  assert.equal(await f.enroll(),end);f.time=end-1000;
  assert.equal((await f.read()).claims.exp*1000,end);f.time=end;
  await assert.rejects(f.read(),{code:'OFFLINE_GRANT_INVALID'});
});
test('the opt-in is tied to the device proof and live app/ledger membership',async()=>{
  const f=await fixture();
  await f.enroll(f.timed);
  await assert.rejects(f.post({...f.calls[0],accountingOffline:true}),{status:403});
  await f.enroll();
  const {accountingOffline,...body}=f.calls[1];
  await assert.rejects(f.post(body),{status:403});
  f.onCheck=()=>{f.identity.restrictedApps=['accounting'];};
  await assert.rejects(f.post(f.calls[1]),{status:403});
  const absent=await fixture({apps:['chat'],bookAccess:null});
  assert.equal(await absent.enroll(),absent.time+1800000);
  assert.equal(absent.calls[0].accountingOffline,undefined);
  assert.equal((await absent.read()).claims.v,2);
});
test('a newer first-only scope cannot restore a previous dual grant',async()=>{
  const f=await fixture({bookAccess:'both'});
  await f.enroll();
  delete f.account.bookAccess;f.d.bookAccess=undefined;f.time+=1000;
  await assert.rejects(f.read(),{code:'OFFLINE_GRANT_INVALID'});
  await f.enroll(f.timed);
  assert.equal((await f.read()).claims.v,2);
  f.time+=day;await assert.rejects(f.read(),{code:'OFFLINE_GRANT_INVALID'});
});
