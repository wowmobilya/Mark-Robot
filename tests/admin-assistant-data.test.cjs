'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scope={window:{}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../platform/assistant/company-data.js'),'utf8'),scope);
const {create}=scope.window.WFMarkCompanyData;
const iso=ms=>new Date(Date.now()+ms).toISOString();
const id=randomUUID(),other=randomUUID();
function row(id){return {id,name:'دار الخشب',accounts:7,status:'active'};}
function setup(){
  const data={
    'company.list':{companies:[row(id),row(other)],total:2},
    'company.inspect':{workspace:row(id),readOnly:true,capturedAt:iso(0),summary:{
      accounts:7,registeredDevices:3,unclosedSessions:0,files:20,galleryOrders:4,lastRecordUpdate:iso(-2200)
    }},
    'company.apps.get':{workspaceId:id,status:'active',checkedAt:iso(0),roles:{owner:1,sales:6},apps:[
      {appId:'chat',enabled:true,revision:1,blockedRoles:['sales'],history:[],count:8},
      {appId:'inventory',enabled:false,revision:0,blockedRoles:[],history:[],count:null}
    ]},
    'company.subscriptionSummaries':{checkedAt:iso(0),subscriptions:[
      {workspaceId:id,planName:'Plus',hasSubscription:true,subscriptionType:'paid',expiresAt:iso(86400000)}
    ]},
    'limits.get':{workspaceId:id,usedUsers:7,usedDevices:2,usedBytes:0,usedVoiceMinutes:1.78,
      usedVideoMinutes:0,effectiveDeviceLimit:10,planId:randomUUID(),version:12}
  };
  const s={data,active:true,requests:[],before:async()=>{}};
  const request=async(action,params)=>{
    s.requests.push([action,structuredClone(params)]);
    await s.before(action);
    assert.ok(Object.hasOwn(data,action));
    return {ok:true,...structuredClone(data[action])};
  };
  const validateApps=(r,workspaceId)=>{
    assert.equal(r.workspaceId,workspaceId);
    if(r.apps.some(a=>typeof a.enabled!=='boolean'))throw Error('INVALID_RESPONSE');
    return r;
  };
  s.api=create({request,live:()=>s.active,validateApps});
  return s;
}
test('company reads are scoped, aggregate and coalesced only while pending',async()=>{
  const {api,data,requests}=setup();
  data['company.inspect'].summary.accounts=0;
  data['company.inspect'].summary.extra='private';
  data['company.inspect'].items=[{username:'private'}];
  data['company.subscriptionSummaries'].subscriptions[0].note='private';
  const [x,y]=await Promise.all([api.read(id),api.read(id)]);
  assert.deepEqual(requests,[
    ['company.inspect',{workspaceId:id,section:'summary',offset:0}],
    ['company.apps.get',{workspaceId:id}],
    ['company.subscriptionSummaries',{workspaceIds:[id]}]
  ]);
  assert.equal(x,y);
  assert.equal(x.partial,false);
  assert.equal(x.company.accounts,0);
  assert.equal(x.summary.registeredDevices,3);
  assert.equal(x.summary.unclosedSessions,0);
  assert.equal(x.summary.files,20);
  assert.equal(x.checkedAt,data['company.inspect'].capturedAt);
  assert.equal(x.subscription.checkedAt,data['company.subscriptionSummaries'].checkedAt);
  assert.equal(x.subscription.planName,'Plus');
  assert.equal(x.apps.apps[1].count,null);
  assert.ok(!JSON.stringify(x).includes('private'));
  data['company.apps.get'].apps[0].count=9;
  assert.equal((await api.read(id)).apps.apps[0].count,9);
  assert.equal(requests.length,6);
});
test('directory pagination follows server rows without conflating page size, totals or duplicate names',async()=>{
  const {api,data,requests}=setup();
  data['company.list']={companies:Array.from({length:50},()=>row(randomUUID())),total:51};
  data['company.list'].companies[0].private=true;
  const first=await api.list();
  assert.equal(first.offset,0);assert.equal(first.nextOffset,50);
  assert.equal(first.companies.length,50);assert.equal(first.total,51);
  assert.equal(first.companies[0].private,undefined);
  data['company.list'].companies=[row(other)];
  assert.equal((await api.list(first.nextOffset)).nextOffset,null);
  assert.deepEqual(requests,[['company.list',{offset:0}],['company.list',{offset:50}]]);
  data['company.list']={total:0,companies:[]};
  assert.equal((await api.list()).nextOffset,null);
  for(const bad of [{companies:[]},{companies:[row(id)],total:0},{companies:[row(id),row(id)],total:2},
    {companies:Array.from({length:51},()=>row(randomUUID())),total:51},{companies:[],total:20},
    {companies:[{...row(id),accounts:'9'}],total:1}]){
    data['company.list']=bad;await assert.rejects(api.list(),/INVALID_RESPONSE/);
  }
});
test('scope mismatch rejects the combined read including additional subscription rows',async()=>{
  for(const mutate of [
    d=>d['company.inspect'].workspace.id=other,
    d=>d['company.apps.get'].workspaceId=other,
    d=>d['company.subscriptionSummaries'].subscriptions[0].workspaceId=other,
    d=>d['company.subscriptionSummaries'].subscriptions.push({workspaceId:other,hasSubscription:false})
  ]){
    const {data,api}=setup();mutate(data);
    await assert.rejects(api.read(id),/SCOPE_MISMATCH/);
  }
});
test('stale, malformed and contradictory responses cannot be presented as current',async()=>{
  const {data,api}=setup();
  data['company.apps.get'].apps[0].enabled=1;
  await assert.rejects(api.read(id),/INVALID_RESPONSE/);
  data['company.apps.get'].apps[0].enabled=true;
  data['company.apps.get'].status='suspended';
  await assert.rejects(api.read(id),/STATE_CHANGED/);
  data['company.apps.get'].checkedAt=iso(-180000);
  await assert.rejects(api.apps(id),/STALE_READING/);
  const partial=await api.read(id);
  assert.equal(partial.apps,null);assert.equal(partial.partial,true);
  data['company.inspect'].capturedAt=iso(120000);
  await assert.rejects(api.read(id),/STALE_READING/);
});
test('authorization failures and a paused session cannot degrade into partial data',async()=>{
  for(const error of [{index:-1},{index:3},{index:4},{code:'ACCESS_DENIED'},
    {code:'SERVICE_UNAVAILABLE',publicCode:'HTTP 403'},{code:'SERVICE_UNAVAILABLE',sessionsRevoked:true}]){
    const s=setup();
    s.before=async action=>{if(action==='company.apps.get')throw error;};
    await assert.rejects(s.api.read(id),e=>e===error);
  }
  const s=setup();
  s.before=async()=>{await Promise.resolve();s.active=false;};
  await assert.rejects(s.api.read(id),/SESSION_CLOSED/);
  const before=s.requests.length;
  await assert.rejects(s.api.list(),/SESSION_CLOSED/);
  await assert.rejects(s.api.limits(id),/SESSION_CLOSED/);
  assert.equal(s.requests.length,before);
});
test('an independent app recheck cannot reuse an older in-flight snapshot',async()=>{
  const s=setup();
  let release;
  const delayed=new Promise(resolve=>{release=resolve;});
  s.before=action=>action==='company.inspect'?delayed:undefined;
  const loading=s.api.read(id);
  await new Promise(resolve=>setImmediate(resolve));
  s.data['company.apps.get'].apps[0].revision++;
  const fresh=await s.api.apps(id);
  release();
  assert.equal(fresh.apps[0].revision,2);
  assert.equal((await loading).apps.apps[0].revision,1);
  assert.equal(s.requests.filter(([a])=>a==='company.apps.get').length,2);
});
test('an unavailable reading and a confirmed absent subscription remain distinct',async()=>{
  const s=setup();
  s.before=async action=>{if(action==='company.subscriptionSummaries')throw {code:'SERVICE_UNAVAILABLE'};};
  const partial=await s.api.read(id);
  assert.equal(partial.partial,true);assert.equal(partial.subscription,null);
  s.before=async()=>{};
  s.data['company.subscriptionSummaries'].subscriptions=[{workspaceId:id,hasSubscription:false}];
  const current=await s.api.read(id);
  assert.equal(current.partial,false);assert.equal(current.subscription.hasSubscription,false);
  assert.equal(current.subscription.planName,null);
});
test('usage is tenant-bound with decimal media minutes, explicit zeros and nullable limits',async()=>{
  const {api,data,requests}=setup();
  data['limits.get'].plan={id:data['limits.get'].planId,price:'private'};
  const result=await api.limits(id);
  assert.deepEqual(requests,[['limits.get',{workspaceId:id}]]);
  assert.equal(result.usedVoiceMinutes,1.78);assert.equal(result.usedBytes,0);
  assert.equal(result.effectiveStorageBytes,null);assert.equal(result.effectiveDeviceLimit,10);
  assert.equal(result.plan,undefined);assert.ok(Number.isFinite(Date.parse(result.receivedAt)));
  data['limits.get'].usedDevices=-1;
  await assert.rejects(api.limits(id),/INVALID_RESPONSE/);
  data['limits.get'].workspaceId=other;
  await assert.rejects(api.limits(id),/SCOPE_MISMATCH/);
});
test('invalid user input never reaches a server operation',async()=>{
  const {api,requests}=setup();
  for(const value of ['company.status','../other',null,[id]]){
    for(const fn of [api.read,api.apps,api.limits])await assert.rejects(fn(value),/INVALID_WORKSPACE/);
  }
  for(const value of [1.3,-1,'0',2147483648])await assert.rejects(api.list(value),/INVALID_OFFSET/);
  assert.equal(requests.length,0);
});
test('release SQL reads company-specific app counts and refuses revoked founder access',async t=>{
  const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const read=file=>fs.readFileSync(path.resolve(__dirname,'../supabase',file),'utf8');
  for(const module of JSON.parse(read('release.json')).migrations.slice(1))await db.exec(read(module));
  const actor=randomUUID(),session=randomUUID();
  await db.query('insert into auth.users(id) values($1)',[actor]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,actor]);
  await db.query('insert into public.wow_platform_owners(user_id) values($1)',[actor]);
  await db.query("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",[id,other]);
  const owner=randomUUID();
  await db.query('insert into auth.users(id) values($1)',[owner]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,'fixture@wow.invalid','fixture','Fixture','owner')",[owner,id]);
  await db.query("insert into wow_collab.rooms(id,workspace_id,kind,title,creator) values($1,$1,'team','room',$2)",[id,owner]);
  const request=async(action,q)=>{
    const [sql,params]=({
      'company.list':['wow_platform_service($1,$2,$3,$4)',[action,q]],
      'company.inspect':['wow_platform_inspect($1,$2,$3,$4,$5)',[q.workspaceId,q.section,q.offset]],
      'company.apps.set':['wow_platform_apps($1,$2,$3,$4)',[q.workspaceId,q.change]],
      'company.apps.get':['wow_platform_apps($1,$2,$3,$4)',[q.workspaceId,null]],
      'company.subscriptionSummaries':['wow_platform_subscription_summary($1,$2,$3)',[q.workspaceIds]],
      'limits.get':['wow_platform_limits($1,$2,$3,$4)',['platform.limits.get',q]]
    })[action];
    const data=await db.query('select public.'+sql+' as result',[actor,session,...params]);
    return {ok:true,...data.rows[0].result};
  };
  const api=create({request,live:()=>true,validateApps:r=>r});
  const dir=await api.list();
  assert.equal(dir.companies.find(c=>c.id===id).name,'Shop A');
  const a=await api.read(id),b=await api.read(other);
  assert.equal(a.partial,false);assert.equal(b.partial,false);
  assert.equal(a.apps.apps.find(v=>v.appId==='chat').count,1);
  assert.equal(b.apps.apps.find(v=>v.appId==='chat').count,0);
  assert.equal(b.subscription.hasSubscription,false);
  assert.equal((await api.limits(other)).usedBytes,0);
  const check={window:{WFPlatformCatalog:[]},navigator:{onLine:true}};
  for(const file of ['app-center.js','assistant/control.js']){
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../platform',file),'utf8'),check);
  }
  const apps=check.window.WFPlatformApps;
  const live=()=>true;
  const data=create({request,live,validateApps:apps.validated});
  const coordinator=check.window.WFMarkApproval.create({apps,data,request,live,hasDraft:()=>false,changed:()=>{}});
  const current=await data.read(id);
  const before=current.apps.apps.find(v=>v.appId==='chat');
  const preview=coordinator.plan(current,'chat','block','sales');
  assert.equal(preview.id,id);assert.equal(preview.revision,before.revision);
  assert.equal((await data.apps(id)).apps.find(v=>v.appId==='chat').revision,before.revision);
  assert.equal(await coordinator.approve(preview),'saved');
  assert.equal(await coordinator.approve(preview),'expiredReview');
  const saved=(await data.apps(id)).apps.find(v=>v.appId==='chat');
  assert.equal(saved.revision,before.revision+1);
  assert.deepEqual(saved.blockedRoles,['sales']);
  assert.deepEqual((await data.apps(other)).apps,b.apps.apps);
  const revert=coordinator.plan(await data.read(id),'chat','allow','sales');
  await db.query('update public.wow_platform_owners set active=false where user_id=$1',[actor]);
  await assert.rejects(api.apps(id),/ACCESS_DENIED/);
  assert.equal(await coordinator.approve(revert),'accessError');
});
