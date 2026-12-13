'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scope={window:{}};
for(const name of ['commands','services'])vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../platform/assistant/'+name+'.js'),'utf8'),scope);
const {create}=scope.window.WFMarkServices,t=scope.window.WFMarkCommands.label('ar');
const id=randomUUID(),other=randomUUID(),ownerId=randomUUID(),requestId=randomUUID(),galleryDefinitionId=randomUUID();
const company={id,name:'دار الخشب',status:'active'};
const plan={id:randomUUID(),name:'Gold',version:7,deviceLimit:20,storageBytes:500,price:'10.25',currency:'USD',voiceMinutes:10,videoMinutes:50,durationDays:30,userLimit:30};
const billing={provider:'Supabase',source:'manual-invoice',revision:1,dueDate:'2030-02-04',amount:'0.15',currency:'USD',remindDays:7};
const relay={enabled:false,configured:true,provider:null,active:false,includedGb:1000,overageUsdPerGb:0.05};
const automation={pushReady:true,pushEnabled:false,revision:3,galleryDefinitionId};
const yes=()=>true;
const setup=()=>{
  const rows={'plans.list':{plans:[plan]},'hostingBilling.get':{billing},'relay.get':{...relay},
    'company.activation':{state:'awaiting_approval',canApprove:true,name:'شركة',username:'owner',ownerId,requestedAt:new Date().toISOString()},
    'workflow.status':{workspaceId:id,canDesign:true,automation:{...automation}}};
  const harness={writes:[],rows,reply:()=>({ok:true})};
  const request=async(action,payload,guard)=>{
    if(Object.hasOwn(rows,action))return {ok:true,...structuredClone(rows[action])};
    harness.writes.push({action,payload:structuredClone(payload),guard});
    return harness.reply();
  };
  harness.request=request;
  harness.prepare=create({request,language:'ar',t}).prepare;
  return harness;
};
test('catalog edits target one exact plan, keep entitlement fields and require a versioned price receipt',async()=>{
  const h=setup(),command={kind:'price',value:'012.2900',field:'Gold',unit:'EUR'};
  const item=await h.prepare(command);
  assert.ok(Object.isFrozen(item.fields[0]));
  assert.equal(await item.execute(()=>false),'conflict');
  assert.equal(h.writes.length,0);
  h.reply=()=>({ok:true,plan:{...plan,version:8,currency:'EUR',price:'12.29'}});
  assert.equal(await item.execute(yes),'saved');
  assert.equal(await item.execute(yes),'conflict');
  assert.deepEqual(h.writes,[{action:'plans.save',payload:{id:plan.id,name:'Gold',version:7,deviceLimit:20,storageBytes:500,price:'012.2900',currency:'EUR'},guard:yes}]);
  assert.equal((await h.prepare({...command,unit:'USD',value:'10.2500'})).problem,'unchanged');
  for(const value of ['0.00001','4e5','-12',23,null])assert.equal((await h.prepare({...command,value})).problem,'invalid');
  h.rows['plans.list'].plans.push({...plan,id:other});
  assert.equal((await h.prepare(command)).problem,'pick');
  assert.equal((await h.prepare(command,company)).problem,'invalid');
});
test('invoice reminder has civil date validation and only preserves manual invoice amounts',async()=>{
  const h=setup(),cmd={kind:'billing',value:'2032-02-29'};
  assert.equal((await h.prepare({...cmd,value:'2031-02-29'})).problem,'invalid');
  const item=await h.prepare(cmd);
  h.reply=()=>({ok:true,billing:{...billing,revision:2,dueDate:cmd.value}});
  assert.equal(await item.execute(yes),'saved');
  assert.deepEqual(h.writes[0].payload,{dueDate:cmd.value,amount:'0.15',currency:'USD',remindDays:7,expectedRevision:1});
  for(const source of ['monthly-projection','supabase-dashboard','future']){
    h.rows['hostingBilling.get'].billing={...billing,source};
    assert.equal((await h.prepare(cmd)).detail,t('manual'));
  }
});
test('only an active, pending and identified owner request can run after approval',async()=>{
  const h=setup(),cmd={kind:'owner'};
  const item=await h.prepare(cmd,company);
  assert.ok(item.fields[0][0].includes(ownerId));
  h.rows['company.activation'].ownerId=randomUUID();
  assert.notEqual(item.stamp,(await h.prepare(cmd,company)).stamp);
  h.rows['company.activation'].canApprove=false;
  assert.equal((await h.prepare(cmd,company)).problem,'unavailable');
  h.reply=()=>({ok:true,state:'active',workspaceId:other});
  assert.equal(await item.execute(yes),'uncertain');
  assert.deepEqual(h.writes[0].payload,{ownerId,workspaceId:id});
});
test('workflow push preserves gallery automation, pinned request and company, no unavailable push opt-in',async()=>{
  const h=setup(),cmd={kind:'factoryOn',requestId};
  const item=await h.prepare(cmd,company);
  h.reply=()=>({ok:true,...automation,revision:4,pushEnabled:true});
  assert.equal(await item.execute(yes),'saved');
  assert.deepEqual(h.writes[0].payload,{workspaceId:id,requestId,expectedRevision:3,galleryDefinitionId,pushEnabled:true});
  h.rows['workflow.status'].automation.pushReady=false;
  assert.equal((await h.prepare(cmd,company)).problem,'unavailable');
  h.rows['workflow.status'].automation.pushEnabled=true;
  h.rows['workflow.status'].workspaceId=other;
  assert.equal((await h.prepare({...cmd,kind:'factoryOff'},company)).problem,'unavailable');
});
test('Cloudflare enabling needs separate pricing consent. Quota and rate are pinned and coturn is excluded',async()=>{
  const h=setup(),cmd={kind:'relayOn',acceptPricing:true};
  const item=await h.prepare(cmd);
  assert.equal(item.pricing,true);
  assert.ok(JSON.stringify(item.fields).includes('0.05 USD'));
  assert.equal(await item.execute(yes),'conflict');
  assert.equal(await item.execute(yes,'true'),'conflict');
  assert.equal(h.writes.length,0);
  h.rows['relay.get'].overageUsdPerGb=0.09;
  assert.notEqual(item.stamp,(await h.prepare(cmd)).stamp);
  h.rows['relay.get'].provider='coturn';
  assert.equal((await h.prepare(cmd)).problem,'unavailable');
  h.reply=()=>({ok:true,...relay,enabled:true,active:true,provider:'cloudflare'});
  assert.equal(await item.execute(yes,true),'saved');
  assert.deepEqual(h.writes[0].payload,{enabled:true,acceptPricing:true});
  h.rows['relay.get']=h.reply();
  const disable=await h.prepare({kind:'relayOff'});
  h.reply=()=>{throw Error('no receipt');};
  assert.equal(await disable.execute(yes),'uncertain');
  assert.equal(await disable.execute(yes),'conflict');
  assert.deepEqual(h.writes[1].payload,{enabled:false});
});
test('local release SQL executes scoped owner, factory, reminder, price and TURN actions without contacting services',async tctx=>{
  const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
  const {createRelayActions}=await import('../supabase/functions/wow-cloud/modules/platform-relay.mjs');
  const webPush=require('node:module').createRequire(path.resolve(__dirname,'../supabase/package.json'))('web-push');
  const db=await createProviderTestDatabase();tctx.after(()=>db.close());
  const read=file=>fs.readFileSync(path.resolve(__dirname,'../supabase',file),'utf8');
  for(const file of JSON.parse(read('release.json')).migrations.slice(1))await db.exec(read(file));
  const actor=randomUUID(),session=randomUUID();
  await db.query('insert into auth.users(id) values($1),($2)',[actor,ownerId]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,actor]);
  await db.query('insert into public.wow_platform_owners(user_id) values($1)',[actor]);
  await db.query("insert into public.wow_workspaces(id,name) values($1,$2),($3,'Other')",[id,company.name,other]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,status) values($1,$2,'test@wow.invalid','abc','Local','owner','suspended')",[ownerId,id]);
  await db.query('insert into public.wow_owner_approval_requests(workspace_id,owner_id) values ($1,$2)',[id,ownerId]);
  await db.query('select wow_push_configure($1::jsonb)',[JSON.stringify({...webPush.generateVAPIDKeys(),projectUrl:'https://abcdefghijklmnopqrst.supabase.co',workerToken:'workflow-local-worker-fixture-00000000000000000000000000'})]);
  const rpc=async(sql,args)=>(await db.query('select public.'+sql+' as value',[actor,session,...args])).rows[0].value;
  const turn=createRelayActions({managed:true,platformRelay:(_,enabled,accept)=>rpc('wow_platform_relay($1,$2,$3,$4)',[enabled,accept])});
  const request=async(action,p)=>{
    let result;
    try{
      const [domain,...rest]=action.split('.'),method=rest.join('.');
      if(domain==='plans')result=await rpc('wow_platform_limits($1,$2,$3,$4)',['platform.'+action,p]);
      if(domain==='company')result=await rpc('wow_founder_activation($1,$2,$3,$4)',[action,p]);
      if(domain==='relay')result=await turn['platform.'+action]({actor,body:p});
      if(domain==='hostingBilling')result=await rpc('wow_hosting_billing($1,$2,$3,$4)',[method,p]);
      if(domain==='workflow'){
        const {workspaceId,...payload}=p;
        result=await rpc('wow_platform_workflow_service($1,$2,$3,$4,$5)',[workspaceId,method,payload]);
      }
      return {ok:true,...result};
    }catch(e){throw Object.assign(e,{code:e.message});}
  };
  const api=create({request,language:'en',t:scope.window.WFMarkCommands.label('en')});
  const run=async(cmd,target,accepted)=>{
    const item=await api.prepare(cmd,target);
    assert.equal(item.problem,undefined,cmd.kind+' '+item.problem);
    assert.equal(await item.execute(yes,accepted),'saved',cmd.kind);
  };
  await request('plans.save',{...plan,version:0});
  await run({kind:'price',field:'Gold',unit:'TRY',value:'0.1000'});
  const changed=(await request('plans.list',{})).plans.find(p=>p.id===plan.id);
  assert.deepEqual(changed,{...plan,price:'0.1',currency:'TRY',version:2});
  await run({kind:'billing',value:'2031-12-31'});
  await run({kind:'owner'},company);
  assert.equal((await request('company.activation',{workspaceId:id})).state,'active');
  await run({kind:'factoryOn',requestId},company);
  assert.equal((await request('workflow.status',{workspaceId:id})).automation.pushEnabled,true);
  assert.equal((await request('workflow.status',{workspaceId:other})).automation.pushEnabled,false);
  await run({kind:'factoryOff',requestId:randomUUID()},company);
  await run({kind:'relayOn'},null,true);
  await run({kind:'relayOff'});
  const item=await api.prepare({kind:'billing',value:'2032-12-31'});
  await db.query('update public.wow_platform_owners set active=false where user_id=$1',[actor]);
  assert.equal(await item.execute(yes),'accessError');
});
test('executing a relay proposal requires current consent and refuses a changed price after review',async()=>{
  const h=setup(),ctx={window:{...scope.window},navigator:{onLine:true},document:{hidden:false},crypto:{randomUUID}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../platform/assistant/executor.js'),'utf8'),ctx);
  const dispatcher=ctx.window.WFMarkExecutor.create({access:{request:h.request},language:'ar',active:yes});
  const command={kind:'relayOn',acceptPricing:true};
  const ticket=await dispatcher.review(command);
  assert.equal(ticket.pricing,true);
  assert.equal(await dispatcher.approve(ticket),'expiredReview');
  assert.equal(h.writes.length,0);
  h.rows['relay.get'].overageUsdPerGb=0.07;
  assert.equal(await dispatcher.approve(ticket,true),'conflict');
  assert.equal(h.writes.length,0);
  h.reply=()=>({ok:true,...h.rows['relay.get'],enabled:true,active:true,provider:'cloudflare'});
  const reviewed=await dispatcher.review(command);
  assert.equal(await dispatcher.approve(reviewed,true),'saved');
  assert.equal(await dispatcher.approve(reviewed,true),'expiredReview');
  assert.equal(h.writes.length,1);
});
