import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createCompanyJoin} from '../supabase/functions/wow-cloud/modules/company-join.mjs';

test('password login with owner approval never returns a pending session or invalidates the primary',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
  const config=JSON.parse(await read('release.json')),origin=config.productionOrigin;
  for(const file of config.migrations.slice(1))await db.exec(await read(file));
  const workspaceId=uuid(),sessions=new Map(),users=new Map(),proof=()=>randomBytes(32).toString('hex');
  await db.query("insert into public.wow_workspaces(id,name) values ($1,'Device fixture')",[workspaceId]);
  const auth={
    async signIn(email,password){
      const user=users.get(email);
      if(!user||user.password!==password)throw Object.assign(Error('AUTH_REQUIRED'),{status:401});
      const id=uuid();
      await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[id,user.id]);
      const access_token='fixture.'+Buffer.from(JSON.stringify({sub:user.id,session_id:id})).toString('base64url')+'.test';
      const identity={id:user.id,email};sessions.set(access_token,identity);
      return {user:identity,access_token,refresh_token:uuid()};
    },
    async getUser(key){return sessions.get(key);},
    async signOut(key){sessions.delete(key);}
  };
  const remote=createRestDependencies({url:'https://fixture.invalid',serviceKey:'fixture',fetch:async(url,opts)=>{
    const fn=url.split('/').pop(),{p_action,p_data}=JSON.parse(opts.body);
    assert.ok(['wow_service','wow_worker_devices','wow_device_session','wow_worker_rewards'].includes(fn));
    try{return Response.json((await db.query('select public.'+fn+'($1,$2::jsonb) result',[p_action,JSON.stringify(p_data)])).rows[0].result);}
    catch(e){return Response.json({code:e.code,message:e.message,details:e.detail},{status:400});}
  }});
  const join=createCompanyJoin({moduleRpc:remote.moduleRpc,auth,origins:[origin]}),use=createRequire(import.meta.url);
  const handle=createHandler({origins:[origin],policy:use('../accounts-policy.js'),dataPolicy:use('../accounts-data-policy.js'),
    costCore:use('../product-cost-core.js'),auth,rpc:remote.rpc,deviceSession:remote.deviceSession,
    loginVersion:async id=>(await db.query('select public.wow_password_login_version($1) as version',[id])).rows[0].version,
    moduleActions:join.actions,publicActions:join.publicActions});
  async function call(body,key,expected=200){
    const res=await handle(new Request(origin+'/wow-cloud',{method:'POST',headers:{origin,
      'user-agent':'Android fixture Chrome/120','content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:JSON.stringify(body)}));
    const data=await res.json();assert.equal(res.status,expected,body.action+' '+(data.error?.code||res.status));return data;
  }
  async function add(role){
    const id=uuid(),username='fixture_'+role,email=username+'@fixture.invalid',password=proof(),installationProof=proof();
    users.set(email,{id,password});
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email]);
    await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[id,workspaceId,email,username,role,role==='owner'?[]:['chat.view','chat.edit']]);
    const body={action:'auth.signIn',workspaceId,username,password,installationProof};
    return {id,body,key:(await call(body)).session.access_token};
  }
  const owner=await add('owner'),worker=await add('custom');
  const other={...worker.body,installationProof:proof()};
  const policy={action:'workerDevices.policy',accountId:worker.id,mode:'approval',expectedMode:'manual',confirmed:true};
  await call(policy,worker.key,403);
  await call({...policy,userId:owner.id},worker.key,422);
  await call(policy,owner.key);
  const list=async()=> (await call({action:'workerDevices.list',pendingOnly:true},owner.key)).requests;
  await call({...other,password:proof()},null,401);assert.deepEqual(await list(),[]);
  const denied=await call(other,null,403);
  assert.equal(denied.error.code,'DEVICE_APPROVAL_PENDING');assert.equal(denied.session,undefined);
  assert.equal(sessions.size,2);
  assert.equal((await call(other,null,403)).error.matchCode,denied.error.matchCode);
  const rows=await list();assert.equal(rows.length,1);assert.equal(rows[0].digest,undefined);
  assert.equal(rows[0].id.slice(0,6).toUpperCase(),denied.error.matchCode);
  const accept={action:'workerDevices.approve',requestId:rows[0].id,confirmed:true};
  await call(accept,worker.key,403);await call({...accept,confirmed:false},owner.key,422);
  await call(accept,owner.key);await call(accept,owner.key);
  const second=(await call(other)).session.access_token;assert.notEqual(worker.key,second);
  for(const key of [worker.key,second])assert.equal((await call({action:'session.snapshot'},key)).identity.currentAccount.id,worker.id);
  await call({...policy,mode:'single',expectedMode:'approval'},owner.key);
  assert.equal((await call(other,null,403)).error.code,'DEVICE_SINGLE_ONLY');
  assert.equal((await call({action:'session.snapshot'},worker.key)).identity.currentAccount.id,worker.id);
  const employeePhone=proof(),original=await call({...worker.body,employeePhone});
  assert.equal(JSON.stringify(original).includes(employeePhone),false);
  const siblings=await Promise.all([proof(),proof()].map(installationProof=>call({...worker.body,employeePhone,installationProof})));
  const keys=[original,...siblings].map(r=>r.session.access_token);
  assert.equal(new Set(keys).size,3);
  for(const key of keys)assert.equal((await call({action:'session.snapshot'},key)).identity.currentAccount.id,worker.id);
  assert.equal((await call({...other,employeePhone:proof()},null,403)).error.code,'DEVICE_SINGLE_ONLY');
  const enable={action:'workerRewards.enable',requestId:uuid(),confirmed:true,enabled:true};
  await call(enable,owner.key);
  const award={action:'workerRewards.award',accountId:worker.id,delta:150,note:'Teamwork',confirmed:true,requestId:uuid()};
  await call(award,owner.key);await call(award,owner.key);
  assert.equal((await call({action:'workerRewards.notice'},worker.key)).latest.earnedUsd,100);
  await call({...award,requestId:uuid()},worker.key,403);
});
