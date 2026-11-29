import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createECDH,createHash,randomBytes,randomUUID} from 'node:crypto';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createWorkflowService} from '../supabase/functions/wow-cloud/modules/visual-workflows.mjs';
import {createPushWorker} from '../supabase/functions/wow-cloud/push-worker.mjs';
import {formatPushPayload} from '../supabase/functions/wow-cloud/push-events.mjs';
const require=createRequire(new URL('../supabase/package.json',import.meta.url));
const webPush=require('web-push'),ece=require('http_ece'),uid=randomUUID;
const request=data=>({requestId:uid(),...data});

test('workflow push copy is generic in five languages and opens only the workflow inbox',()=>{
  for(const language of ['ar','en','tr','fr','ru'])for(const kind of ['workflow.task','workflow.notice']){
    const message=formatPushPayload({id:'event',kind,details:{route:'workflows',tab:'inbox',title:'SECRET MODEL',customer:'PRIVATE CUSTOMER',quantity:998877}},
      {language,workspaceId:'workspace',userId:'worker',deviceId:'device',companyName:'PRIVATE COMPANY'});
    assert.equal(message.route,'workflows');assert.deepEqual(message.params,{tab:'inbox'});
    assert.doesNotMatch(JSON.stringify(message),/SECRET|PRIVATE|998877|customer|quantity/i);
    assert(Buffer.byteLength(JSON.stringify(message))<1200);
    assert.throws(()=>formatPushPayload({id:'event',kind,details:{route:'https://other.invalid',tab:'inbox'}},{language}),/INVALID_NOTICE/);
    assert.throws(()=>formatPushPayload({id:'event',kind,details:{route:'workflows',tab:'design'}},{language}),/INVALID_NOTICE/);
  }
});

test('workflow assignments use the real encrypted outbox with opt-in, generation and fresh eligibility checks',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const read=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  for(const name of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(name));
  await db.exec(await read('modules/workflow-push.sql'));await db.exec(await read('modules/workflow-push.sql'));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows,workspace=uid(),foreign=uid(),devices=new Map();
  await q("insert into wow_workspaces(id,name) values($1,'PRIVATE COMPANY'),($2,'OTHER COMPANY')",[workspace,foreign]);
  async function account(name,role,permissions=[],wid=workspace){
    const userId=uid(),sessionId=uid();await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,name+'@fixture.invalid']);
    await q('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await q('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,wid,name+'@fixture.invalid',name,role,permissions]);
    await q('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);return {userId,sessionId};
  }
  const owner=await account('owner','owner'),worker=await account('worker','custom',['tasks.view','tasks.edit']),
    reader=await account('reader','custom',['tasks.view']),other=await account('other','owner',[],foreign);
  const rpc=async(actor,action,data)=>(await q('select wow_workflow_service($1,$2,$3,$4::jsonb) v',[actor.userId,actor.sessionId,action,JSON.stringify(data)]) )[0].v;
  const service=createWorkflowService({workflowRpc:rpc,
    workflowJobs:async(wid,id)=>(await q('select wow_workflow_jobs($1,$2) v',[wid,id]))[0].v,
    workflowReady:async(wid,id,revision,materials,path)=>(await q('select wow_workflow_ready($1,$2,$3,$4::jsonb,$5::jsonb) v',[wid,id,revision,materials&&JSON.stringify(materials),path&&JSON.stringify(path)]))[0].v});
  const call=(actor,action,data={})=>service.actions['workflow.'+action]({actor,body:{action:'workflow.'+action,...data}});
  const foundation=async(actor,action,data={})=>(await q('select wow_service($1,$2::jsonb) v',[action,JSON.stringify({...actor,...data})]))[0].v;
  async function enroll(actor,language='en'){
    const key=createECDH('prime256v1');key.generateKeys();const auth=randomBytes(16),deviceId=uid(),endpoint='https://fcm.googleapis.com/fcm/send/'+deviceId;
    const result=await foundation(actor,'push.subscribe',{deviceId,language,endpointHash:createHash('sha256').update(endpoint).digest('hex'),subscription:{endpoint,
      keys:{p256dh:key.getPublicKey().toString('base64url'),auth:auth.toString('base64url')},expirationTime:null}});
    const device={actor,key,auth,deviceId,...result};devices.set(endpoint,device);return device;
  }
  function graph(recipient,{noticeOnly=false,department=false}={}){
    const assigned={kind:department?'department':'account',id:recipient};
    return {trigger:'manual',nodes:[{id:'s',type:'start',label:'Start'},
      {id:'work',type:noticeOnly?'notify':'task',label:'SECRET ORDER task',recipients:[assigned]},
      {id:'e',type:'finish',label:'Finish'}],edges:[{from:'s',to:'work'},{from:'work',to:'e'}]};
  }
  async function define(g){const id=uid();await call(owner,'definition.save',request({id,expectedRevision:0,title:'PRIVATE Workflow',graph:g}));
    await call(owner,'definition.publish',request({id,expectedRevision:1}));return id;}
  const def=await define(graph(worker.userId)),source=()=>request({definitionId:def,sourceKind:'manual',sourceId:uid(),sourceRevision:1,lines:[]});
  const token='workflow-local-worker-fixture-00000000000000000000000000';let automationRevision=0;
  async function enable(value){const result=await call(owner,'automation.save',request({expectedRevision:automationRevision,galleryDefinitionId:null,pushEnabled:value}));automationRevision=result.revision;return result;}
  const notices=()=>q('select * from wow_workflow.push_notices order by created_at,id');
  const jobs=()=>q("select j.*,e.kind,e.record_id,e.recipient_id from wow_push_jobs j join wow_push_events e on e.id=j.event_id where e.record_store='workflow' order by j.id");
  let initial;
  await t.test('transport readiness and company choice are explicit; task-only workers can enroll their own devices',async()=>{
    const status=await call(owner,'status');assert.equal(status.automation.pushEnabled,false);assert.equal(status.automation.pushReady,false);assert.equal(status.channels.push,false);
    await assert.rejects(enable(true),/PUSH_NOT_CONFIGURED/);
    await q('select wow_push_configure($1::jsonb)',[JSON.stringify({...webPush.generateVAPIDKeys(),projectUrl:'https://abcdefghijklmnopqrst.supabase.co',workerToken:token})]);
    assert.equal((await call(owner,'status')).automation.pushReady,true);assert.equal((await call(owner,'status')).channels.push,false);
    const installed=(await q("select pg_get_functiondef('wow_workflow.push_ready()'::regprocedure) body"))[0].body;
    await db.exec(await read('modules/visual-workflows.sql'));
    assert.equal((await q("select pg_get_functiondef('wow_workflow.push_ready()'::regprocedure) body"))[0].body,installed);
    assert.equal((await call(owner,'status')).automation.pushReady,true,'replaying workflows preserves installed push readiness');
    await enroll(worker);await enroll(worker,'tr');await enroll(owner);await enroll(reader,'fr');await enroll(other);
    initial=await call(owner,'run.start',source());assert.equal((await jobs()).length,0);assert.equal((await notices()).length,0);
    await assert.rejects(call(worker,'automation.save',request({expectedRevision:0,galleryDefinitionId:null,pushEnabled:true})),/ACCESS_DENIED/);
    await assert.rejects(call(owner,'automation.save',request({expectedRevision:0,galleryDefinitionId:null,pushEnabled:'true'})),/INVALID_REQUEST/);
    assert.equal((await enable(true)).pushEnabled,true);assert.equal((await call(owner,'status')).channels.push,true);
    const kept=await call(owner,'automation.save',request({expectedRevision:automationRevision,galleryDefinitionId:null}));automationRevision=kept.revision;assert.equal(kept.pushEnabled,true);
    assert.equal((await jobs()).length,0,'enabling does not replay old work');
  });
  let deliveryRun,attempts=[],beforeRecheck=null,providerStatus=201;
  const workerRpc=async(action,data={})=>(await q('select wow_push_worker($1,$2::jsonb) v',[action,JSON.stringify(data)]))[0].v;
  const dispatchWorker=createPushWorker({generateRequestDetails:webPush.generateRequestDetails,
    rpc:async(action,data)=>{if(action==='recheck'&&beforeRecheck){const change=beforeRecheck;beforeRecheck=null;await change();}return workerRpc(action,data);},
    fetch:async(endpoint,init)=>{const device=devices.get(endpoint);assert(device,'only a fixture endpoint may receive encrypted bytes');
      const message=JSON.parse(ece.decrypt(Buffer.from(init.body),{version:'aes128gcm',privateKey:device.key,authSecret:device.auth}).toString());
      assert.equal(message.userId,device.actor.userId);assert.equal(message.bindingId,device.bindingId);assert.equal(message.workspaceId,workspace);
      assert.equal(message.route,'workflows');assert.deepEqual(message.params,{tab:'inbox'});assert.doesNotMatch(JSON.stringify(message),/SECRET|PRIVATE|customer|quantity|price|cost/i);
      attempts.push(message);return new Response(null,{status:providerStatus});}});
  const dispatch=async(credential=token)=>{const response=await dispatchWorker(new Request('https://edge.fixture.invalid/push-worker',{method:'POST',headers:{'x-wow-worker-token':credential}}));
    return {status:response.status,...await response.json()};};
  await t.test('committed assignment produces one logical alert per activation and one encrypted job per opted-in device',async()=>{
    const input=source();deliveryRun=await call(owner,'run.start',input);await call(owner,'run.start',input);await service.process();await call(worker,'inbox');await call(worker,'inbox');
    assert.equal((await notices()).length,1);const queued=await jobs();assert.equal(queued.length,2);assert(queued.every(j=>j.recipient_id===worker.userId));
    assert.equal(new Set(queued.map(j=>j.event_id)).size,1);assert.equal((await dispatch('wrong-token-0000000000000000000000000000')).status,401);
    const sent=await dispatch();assert.equal(sent.sent,2);assert.equal(attempts.length,2);assert.equal((await dispatch()).processed,0);
    const privateRights=(await q("select has_table_privilege('authenticated','wow_workflow.push_notices','select') t,has_function_privilege('service_role','wow_workflow.push_payload(uuid,uuid,uuid)','execute') f,has_function_privilege('service_role','wow_workflow.cancel_push_on_opt_out()','execute') c"))[0];
    assert.deepEqual(privateRights,{t:false,f:false,c:false});
  });
  await t.test('rollback removes the assignment, private notice, event, jobs and worker wake together',async()=>{
    const counts=async()=>(await q(`select (select count(*)::int from wow_workflow.runs) runs,
      (select count(*)::int from wow_workflow.push_notices) notices,(select count(*)::int from wow_push_events) events,
      (select count(*)::int from wow_push_jobs) jobs,(select count(*)::int from net.local_test_calls) wakes`))[0];
    const before=await counts();await db.exec('begin');
    try{await call(owner,'run.start',source());const inside=await counts();assert.equal(inside.runs,before.runs+1);
      assert.equal(inside.notices,before.notices+1);assert.equal(inside.events,before.events+1);assert.equal(inside.jobs,before.jobs+2);
      assert.equal(inside.wakes,before.wakes+1);
    }finally{await db.exec('rollback');}
    assert.deepEqual(await counts(),before);assert.equal((await dispatch()).processed,0);
  });
  await t.test('even an internally misrouted job cannot reach an owner or another company',async()=>{
    await q(`insert into wow_push_jobs(event_id,subscription_id)
      select e.id,s.id from wow_push_events e cross join wow_push_subscriptions s
      where e.record_store='workflow' and s.account_id=any($1::uuid[])`,[[owner.userId,other.userId]]);
    const before=attempts.length,denied=await dispatch();assert.equal(denied.cancelled,2);assert.equal(denied.sent,0);assert.equal(attempts.length,before);
  });
  await t.test('company opt-out permanently cancels pending workflow jobs before a later opt-in',async()=>{
    await call(owner,'run.start',source());const history=await notices(),before=attempts.length;
    const protectedJobs=await q(`with seeds as (
      insert into wow_push_events(workspace_id,actor_id,recipient_id,record_store,record_id,record_revision,kind,action,details)
      values($1,$2,null,'test',to_jsonb($3::text),0,'test','test','{}'),
        ($4,null,$5::uuid,'workflow',jsonb_build_object('id',$3::text,'recipient',$5::uuid),0,'workflow.task','created','{}')
      returning id,workspace_id)
      insert into wow_push_jobs(event_id,subscription_id,next_attempt_at)
      select e.id,s.id,now()+interval '1 hour' from seeds e join wow_push_subscriptions s on s.workspace_id=e.workspace_id
      where s.account_id=any($6::uuid[]) returning id`,[workspace,owner.userId,uid(),foreign,other.userId,[owner.userId,other.userId]]);
    try{
      await enable(false);await enable(true);
      assert.equal((await dispatch()).sent,0);assert.equal(attempts.length,before);
      assert.deepEqual(await notices(),history,'opt-out preserves the assignment notice history');
      assert.equal((await jobs()).filter(j=>j.status==='sent').length,2,'sent history remains unchanged');
      assert.equal((await jobs()).filter(j=>j.last_error==='WORKFLOW_PUSH_DISABLED').length,2);
      const untouched=await q('select status from wow_push_jobs where id=any($1::bigint[])',[protectedJobs.map(j=>j.id)]);
      assert.equal(untouched.length,2);assert(untouched.every(j=>j.status==='pending'),'other channels and tenants keep their jobs');
    }finally{await q("update wow_push_jobs set status='cancelled' where id=any($1::bigint[])",[protectedJobs.map(j=>j.id)]);}
  });
  await t.test('company off/on cannot revive a provider retry or an already leased workflow job',async()=>{
    await call(owner,'run.start',source());providerStatus=503;assert.equal((await dispatch()).retry,2);providerStatus=201;
    await q("update wow_push_jobs set next_attempt_at=now() where status='pending'");
    const leases=(await workerRpc('claim')).jobs;assert.equal(leases.length,2);const before=attempts.length;
    await enable(false);await enable(true);
    for(const lease of leases)assert.deepEqual(await workerRpc('recheck',lease),{allowed:false});
    assert.equal((await dispatch()).processed,0);assert.equal(attempts.length,before);
    const cancelled=await q("select status,lease_token,lease_until from wow_push_jobs where id=any($1::bigint[])",[leases.map(j=>j.jobId)]);
    assert(cancelled.every(j=>j.status==='cancelled'&&j.lease_token===null&&j.lease_until===null));
  });
  await t.test('cancellation, repaired activation and immediate opt-out suppress obsolete deliveries',async()=>{
    const cancelled=await call(owner,'run.start',source()),r=(await call(owner,'run',{id:cancelled.runId})).run;
    await call(owner,'run.cancel',request({id:r.id,expectedRevision:r.revision}));assert.equal((await dispatch()).sent,0);
    const repaired=await call(owner,'run.start',source()),before=(await call(owner,'run',{id:repaired.runId})).run;
    const oldLeases=(await workerRpc('claim')).jobs;assert.equal(oldLeases.length,2);
    await call(owner,'run.recalculate',request({id:before.id,expectedRevision:before.revision}));
    for(const lease of oldLeases)assert.equal((await workerRpc('prepare',lease)).cancelled,true);
    const generations=await q('select count(*)::int n from wow_workflow.push_notices n join wow_workflow.inbox i on i.wid=n.wid and i.id=n.inbox_id where i.run_id=$1',[before.id]);assert.equal(generations[0].n,2);
    const count=attempts.length;beforeRecheck=()=>enable(false);const cancelledBeforeSend=await dispatch();assert.equal(cancelledBeforeSend.sent,0);assert.equal(attempts.length,count);
    await enable(true);
  });
  await t.test('provider retries recheck current department recipients and expired device subscriptions',async()=>{
    await call(owner,'departments.save',request({expectedRevision:0,departments:[{id:'workshop',label:'Workshop',accountIds:[worker.userId]}]}));
    const departmentDef=await define(graph('workshop',{department:true}));await call(owner,'run.start',{...source(),definitionId:departmentDef});
    providerStatus=503;assert.equal((await dispatch()).retry,2);providerStatus=201;
    await call(owner,'departments.save',request({expectedRevision:1,departments:[{id:'workshop',label:'Workshop',accountIds:[owner.userId]}]}));
    await q("update wow_push_jobs set next_attempt_at=now() where status='pending'");const count=attempts.length;
    const revoked=await dispatch();assert.equal(revoked.sent,0);assert.equal(revoked.cancelled,2);assert.equal(attempts.length,count);
    await call(owner,'run.start',source());await q("update wow_push_subscriptions set expires_at=now()-interval '1 second' where account_id=$1",[worker.userId]);
    const expired=await dispatch();assert.equal(expired.sent,0);assert.equal(expired.cancelled,2);
  });
  await t.test('notice-only recipients need view permission and completed runs retain deliverable generic notices',async()=>{
    const noticeDef=await define(graph(reader.userId,{noticeOnly:true})),started=await call(owner,'run.start',{...source(),definitionId:noticeDef});
    assert.equal((await call(owner,'run',{id:started.runId})).run.state,'completed');
    const sent=await dispatch();assert.equal(sent.sent,1);assert.equal(attempts.at(-1).kind,'workflow.notice');assert.equal(attempts.at(-1).userId,reader.userId);
  });
});
