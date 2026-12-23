import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createCompanyJoin} from '../supabase/functions/wow-cloud/modules/company-join.mjs';

test('verified Edge authorization and idempotent rewards with the deployed module tree',async t=>{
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
    assert.ok(['wow_service','wow_worker_devices','wow_device_session','wow_worker_rewards','wow_worker_reward_rules'].includes(fn));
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
  const readRules={action:'workerRewards.rules'};
  await call(readRules,null,401);
  await call(readRules,worker.key,403);
  const initial=await call(readRules,owner.key);
  assert.equal(initial.enabled,false);
  assert.equal(initial.accounts[0].accountId,worker.id);
  await call({action:'workerRewards.enable',requestId:uuid(),confirmed:true,enabled:true},owner.key);
  const save={action:'workerRewards.saveRules',requestId:uuid(),confirmed:true,enabled:true,lateMinutes:10,latePoints:5,absencePoints:10,errorPoints:2,qualityPoints:20,exemptAccountIds:[],expectedVersion:0};
  await call(save,worker.key,403);
  await call({...save,confirmed:false},owner.key,422);
  assert.equal((await call(save,owner.key)).version,1);
  await call({...save,requestId:uuid()},owner.key,409);
  const params={action:'workerRewards.recordEvent',requestId:uuid(),confirmed:true,expectedVersion:1,accountId:worker.id,kind:'quality',day:initial.today,minutes:0,note:'Fixture quality'};
  await call(params,worker.key,403);
  await call({...params,delta:100},owner.key,422);
  for(let i=0;i<2;i++)assert.equal((await call(params,owner.key)).delta,20);
  assert.equal((await call({...params,requestId:uuid()},owner.key)).reason,'duplicate');
  assert.equal((await call({...params,requestId:uuid(),kind:'late',minutes:10},owner.key)).delta,-5);
  assert.equal((await call({action:'workerRewards.detail',accountId:worker.id},worker.key)).points,15);
  assert.equal((await call({action:'session.snapshot'},worker.key)).identity.currentAccount.id,worker.id);
});
