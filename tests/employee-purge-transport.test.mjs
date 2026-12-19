import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import cloud from '../modules/platform/cloud/wow-cloud-client.js';
import policy from '../accounts-policy.js';

const config={enabled:true,endpoint:'https://test.supabase.co/functions/v1/wow-cloud',publishableKey:'public-test-key'};
const action='accounts.purgeEmployee';
function fixture(){
  const workspaceId=crypto.randomUUID(),sessionId=crypto.randomUUID();
  const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
  const owner={id:crypto.randomUUID(),name:'Owner',username:'owner',role:'owner',status:'active',permissions:policy.presets('owner'),sessionVersion:4};
  const employee={id:crypto.randomUUID(),name:'Worker',username:'worker1',role:'sales',status:'deleted',permissions:policy.presets('sales'),sessionVersion:2};
  const identity={revision:8,accounts:[owner,employee],currentAccount:owner,configured:true,allowedApps:['management'],audit:[]};
  const input={action,accountId:employee.id,confirmed:true,confirmUsername:employee.username,expectedRevision:8};
  const mutations=[],network=[],options={allowed:true};
  const handler=createHandler({policy,requireApp:async(actor,app)=>({allowed:options.allowed&&app==='management'}),
    auth:{getUser:async()=>({id:owner.id}),createUser:async()=>{mutations.push('createUser');}},
    rpc:async(name,payload)=>{
      if(name==='session.snapshot')return structuredClone({workspaceId,identity});
      mutations.push({name,payload});
      assert.equal(name,action);
      if(options.reject)throw options.reject;
      if(!options.noCommit){identity.accounts=[owner];identity.revision++;}
      return {workspaceId,identity,internal:'private'};
    }});
  const raw=async changes=>handler(new Request(config.endpoint,{method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify({...input,...changes})}));
  const client=cloud.create({config,mode:'remote',fetch:async(url,init)=>{
    const body=JSON.parse(init.body);
    network.push({body,redirect:init.redirect});
    if(body.action==='auth.signIn')return Response.json({ok:true,workspaceId,identity,session:{
      access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600}});
    if(options.offline)throw new TypeError('offline');
    const response=await handler(new Request(url,init));
    if(body.action===action&&options.loseReceipt)throw new TypeError('lost response');
    return response;
  }});
  const login=()=>client.signIn({username:'owner',password:'Fixture-only-pass-123'});
  const purge=()=>client.purgeEmployee(employee.id,employee.username,8);
  return {owner,employee,identity,workspaceId,sessionId,input,options,mutations,network,raw,client,login,purge};
}

test('edge requires the authenticated owner, management, scoped employee, fresh revision and both confirmations',async()=>{
  const f=fixture();
  async function rejects(changes,code){
    const response=await f.raw(changes);
    assert.equal((await response.json()).error?.code,code);
    assert.equal(f.mutations.length,0);
  }
  await rejects({confirmed:false},'CONFIRMATION_REQUIRED');
  await rejects({confirmed:1},'CONFIRMATION_REQUIRED');
  for(const confirmUsername of [undefined,'','Worker1','worker1 ',['worker1']])await rejects({confirmUsername},'CONFIRMATION_REQUIRED');
  for(const expectedRevision of [undefined,7,'8'])await rejects({expectedRevision},'IDENTITY_CONFLICT');
  await rejects({accountId:f.owner.id},'ACCESS_DENIED');
  await rejects({accountId:crypto.randomUUID()},'ACCOUNT_NOT_FOUND');
  await rejects({workspaceId:crypto.randomUUID()},'INVALID_REQUEST');
  await rejects({userId:f.owner.id},'INVALID_REQUEST');
  for(const role of ['owner','customer','unknown']){f.employee.role=role;await rejects({},'ACCESS_DENIED');}
  f.employee.role='sales';f.owner.role='manager';await rejects({},'ACCESS_DENIED');
  f.owner.role='owner';f.owner.status='suspended';await rejects({},'ACCESS_DENIED');
  f.owner.status='active';f.options.allowed=false;await rejects({},'APP_ACCESS_DENIED');
});

test('only the targeted account and server actor/session epoch reach a single purge transaction',async()=>{
  const f=fixture();await f.login();
  const first=f.purge();
  await assert.rejects(f.purge(),{code:'CONFLICT'});
  const state=await first;
  assert.equal(state.revision,9);assert.deepEqual(state.accounts.map(row=>row.id),[f.owner.id]);
  assert.deepEqual(f.mutations,[{name:action,payload:{userId:f.owner.id,sessionId:f.sessionId,accountId:f.employee.id,
    expectedRevision:8,expectedSessionVersion:4,confirmed:true,confirmUsername:'worker1'}}]);
  assert.deepEqual(f.network.at(-1),{body:f.input,redirect:'error'});
  await assert.rejects(f.purge(),{code:'ACCESS_DENIED'});
  assert.equal(f.mutations.length,1);
});

test('client rejects stale, incomplete and generic mutation attempts before network dispatch',async()=>{
  const f=fixture();await f.login();
  await assert.rejects(f.client.purgeEmployee(f.employee.id,'worker1',7),{code:'IDENTITY_CONFLICT'});
  await assert.rejects(f.client.purgeEmployee(f.employee.id,'worker1 ',8),{code:'CONFIRMATION_REQUIRED'});
  await assert.rejects(f.client.request(action,f.input),{code:'CONFIRMATION_REQUIRED'});
  assert.equal(f.network.length,1);
});

test('lost response is reconciled only by reading the new owner snapshot',async()=>{
  const f=fixture();f.employee.status='active';await f.login();f.options.loseReceipt=true;
  const state=await f.purge();
  assert.equal(state.revision,9);
  assert.deepEqual(f.network.map(row=>row.body.action),['auth.signIn',action,'session.snapshot']);
  assert.equal(f.mutations.length,1);
});

test('no successful removal without a committed identity receipt, no automatic mutation replay',async()=>{
  const f=fixture();await f.login();f.options.noCommit=true;
  await assert.rejects(f.purge(),{code:'EMPLOYEE_PURGE_UNCONFIRMED'});
  assert.equal(f.mutations.length,1);
  assert.equal(f.client.getSnapshot().accounts.length,2);
  assert.equal(f.network.at(-1).body.action,'session.snapshot');
});

test('an ambiguous outcome blocks a further purge until a successful refresh',async()=>{
  const f=fixture();await f.login();f.options.offline=true;
  await assert.rejects(f.purge(),{code:'EMPLOYEE_PURGE_UNCONFIRMED'});
  f.options.offline=false;
  await assert.rejects(f.purge(),{code:'EMPLOYEE_PURGE_UNCONFIRMED'});
  assert.equal(f.network.filter(row=>row.body.action===action).length,1);
  await f.client.refresh();
  assert.equal(f.mutations.length,0);
  assert.equal((await f.purge()).revision,9);
});

test('an explicit provider refusal cannot trigger another mutation',async()=>{
  const f=fixture();await f.login();f.options.reject={code:'EMPLOYEE_AUTH_UNAVAILABLE',status:503};
  await assert.rejects(f.purge(),{code:'EMPLOYEE_AUTH_UNAVAILABLE'});
  assert.equal(f.mutations.length,1);assert.equal(f.client.getSnapshot().accounts.length,2);
});

test('a reserved login returns USERNAME_TAKEN without provisioning another auth account',async()=>{
  const f=fixture();await f.login();
  await assert.rejects(f.client.createAccount({name:'New employee',username:' WORKER1 ',role:'sales',password:'Fixture-only-pass-123'}),
    {code:'USERNAME_TAKEN',status:409});
  assert.equal(f.mutations.length,0);
});
