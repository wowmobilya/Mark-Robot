'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scope={window:{}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../platform/assistant/companies.js'),'utf8'),scope);
const {create}=scope.window.WFMarkCompanies;
const id=randomUUID(),other=randomUUID(),pid=randomUUID(),accountId=randomUUID();
const company={id,name:'دار الخشب',status:'active'};
const plan={id:pid,name:'Gold',price:'30',currency:'USD',durationDays:30,version:5};
const yes=()=>true;
function setup(language='ar'){
  const rows={
    'company.inspect':{readOnly:true,workspace:{...company,controlRevision:5},capturedAt:new Date().toISOString(),summary:{accounts:6}},
    'company.devices':{total:1,devices:[{username:'abc',accountId,blocked:false,boundAt:new Date().toISOString()}]},
    'plans.list':{plans:[plan]},
    'limits.get':{workspaceId:id,planId:pid,plan,version:4,extraDevices:3,doubleBundle:true,
      expiresAt:'2040-01-31T05:00:00Z',callControls:{version:8,voiceMinutes:500,videoMinutes:300,enabled:true}}
  };
  const writes=[];
  const harness={rows,writes,reply:()=>({ok:true})};
  const request=async(action,params,guard)=>{
    if(Object.hasOwn(rows,action))return {ok:true,...structuredClone(rows[action])};
    writes.push({action,params:structuredClone(params),guard});
    return harness.reply();
  };
  harness.prepare=command=>create({request,language}).prepare(command,company);
  return harness;
}
test('only a guarded, single-use approval can write. Extra arguments and mutable commands cannot change a reviewed target',async()=>{
  const h=setup(),command={kind:'rename',value:'مفروشات الورد',workspaceId:other,confirmed:true};
  const item=await h.prepare(command);
  assert.ok(Object.isFrozen(item.fields[0]));
  command.value='other';
  assert.equal(await item.execute(),'conflict');
  assert.equal(await item.execute(()=>false),'conflict');
  assert.equal(h.writes.length,0);
  h.reply=()=>({ok:true,workspaceId:id,name:'مفروشات الورد'});
  assert.deepEqual(await Promise.all([item.execute(yes),item.execute(yes)]),['saved','conflict']);
  assert.deepEqual(h.writes,[{action:'company.rename',params:{workspaceId:id,name:'مفروشات الورد',expectedRevision:5},guard:yes}]);
});
test('directory drift, invalid command fields, stale readings and mismatched company receipts cannot report success',async()=>{
  const h=setup(),cmd={kind:'suspend'};
  const item=await h.prepare(cmd);
  h.rows['company.inspect'].workspace.controlRevision++;
  assert.notEqual(item.stamp,(await h.prepare(cmd)).stamp);
  h.reply=()=>({ok:true,workspaceId:other,status:'suspended',changed:true});
  assert.equal(await item.execute(yes),'uncertain');
  for(const c of [{kind:'resume'},{kind:'rename',value:'x\u202ey'},{kind:'rename',value:'x'.repeat(101)},
    {kind:'revoke',field:'delete',value:'abc'},{kind:'limit',field:'storageBytes',value:1},
    {kind:'limit',field:'voiceMinutes',value:null},{kind:'limit',field:'voiceMinutes',value:100001},{kind:'extend',unit:'month',value:0},{kind:'company.deleteEmpty'}])
    assert.ok((await h.prepare(c)).problem);
  const data=h.rows['company.inspect'];
  data.workspace.id=other;assert.equal((await h.prepare(cmd)).problem,'conflict');
  data.workspace.id=id;data.capturedAt='2001-01-01T00:00:00Z';
  assert.equal((await h.prepare(cmd)).problem,'conflict');
});
test('select a single device by username and pin its exact binding, never release a blocked or ambiguous device',async()=>{
  const h=setup(),row=h.rows['company.devices'],cmd={kind:'revoke',field:'block',value:'abc'};
  const item=await h.prepare(cmd);
  assert.ok(item.fields.some(r=>r[0].includes(accountId)));
  h.reply=()=>({ok:true,blocked:true});
  assert.equal(await item.execute(yes),'saved');
  assert.deepEqual(h.writes[0].params,{workspaceId:id,accountId,expectedBoundAt:row.devices[0].boundAt,confirmed:true,blocked:true});
  row.devices[0].blocked=true;
  assert.equal((await h.prepare({...cmd,field:'release'})).problem,'invalid');
  row.total=2;row.devices.push({...row.devices[0],accountId:other});
  assert.equal((await h.prepare(cmd)).problem,'pick');
});
test('subscription extensions clamp leap dates, preserve add-ons and use the subscription revision',async()=>{
  const h=setup();
  const item=await h.prepare({kind:'extend',value:'1',unit:'month'});
  h.reply=()=>({ok:true,...h.rows['limits.get'],version:5,expiresAt:'2040-02-29T05:00:00+00:00'});
  assert.equal(await item.execute(yes),'saved');
  assert.deepEqual(h.writes[0].params,{workspaceId:id,planId:pid,version:4,expiresAt:'2040-02-29T05:00:00.000Z',extraDevices:3,doubleBundle:true});
  const add=await h.prepare({kind:'limit',field:'extraDevices',value:'5'});
  assert.ok(add.fields.some(r=>r[1]==='50 USD'&&r[2]==='70 USD'));
});
test('plan changes bind catalog version and start, call controls use their own version, uncertain responses are never replayed',async()=>{
  const h=setup(),p={...plan,id:randomUUID(),name:'Silver'},cmd={kind:'subscribe',at:Date.now(),value:'Silver'};
  h.rows['plans.list'].plans=[p];
  const item=await h.prepare(cmd);
  assert.equal(item.stamp,(await h.prepare(cmd)).stamp);
  p.version++;
  assert.notEqual(item.stamp,(await h.prepare(cmd)).stamp);
  h.rows['plans.list'].plans.push({...p,id:randomUUID()});
  assert.equal((await h.prepare(cmd)).problem,'pick');
  const call=await h.prepare({kind:'limit',field:'voiceMinutes',value:'0'});
  h.reply=()=>{throw Error('timeout');};
  assert.equal(await call.execute(yes),'uncertain');
  assert.equal(await call.execute(yes),'conflict');
  assert.equal(h.writes.length,1);
  assert.deepEqual(h.writes[0].params,{workspaceId:id,callControls:{version:8,voiceMinutes:0,videoMinutes:300,enabled:true}});
  h.rows['limits.get'].workspaceId=other;
  assert.equal((await h.prepare({kind:'limit',field:'enabled',value:'false'})).problem,'unavailable');
});
test('localized cards expose exact terms and labels in all five admin languages',async()=>{
  for(const l of ['ar','en','tr','fr','ru']){
    const h=setup(l);
    for(const cmd of [{kind:'limit',field:'videoMinutes',value:'null'},{kind:'limit',field:'enabled',value:'false'},
      {kind:'revoke',field:'release',value:'abc'},{kind:'suspend'},{kind:'extend',value:1,unit:'day'}]){
      const item=await h.prepare(cmd);
      assert.ok(item.fields.every(row=>row.length===3&&row.every(v=>typeof v==='string'&&v.length>0)));
    }
  }
});
test('release SQL applies the selected company only, enforces versions and rejects a revoked founder',async t=>{
  const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const read=file=>fs.readFileSync(path.resolve(__dirname,'../supabase',file),'utf8');
  for(const file of JSON.parse(read('release.json')).migrations.slice(1))await db.exec(read(file));
  const actor=randomUUID(),session=randomUUID();
  await db.query('insert into auth.users(id) values($1),($2)',[actor,accountId]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,actor]);
  await db.query('insert into public.wow_platform_owners(user_id) values($1)',[actor]);
  await db.query("insert into public.wow_workspaces(id,name) values($1,$2),($3,'Other')",[id,company.name,other]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,'a@wow.invalid','founder','A','owner'),($3,$4,'b@wow.invalid','abc','B','owner')",[actor,other,accountId,id]);
  await db.query("insert into public.wow_account_installations(account_id,digest) values($1,repeat('a',64))",[accountId]);
  await db.query("select public.wow_device_session('session.open',$1)",[{userId:actor,sessionId:session}]);
  const request=async(action,p)=>{
    const inspect=action==='company.inspect',limits=/^(limits|plans)\./.test(action);
    const devices=['company.devices','company.deviceStatus','company.releaseDevice'].includes(action);
    const sql=inspect?'wow_platform_inspect($1,$2,$3,$4,$5)':limits?'wow_platform_limits($1,$2,$3,$4)':
      devices?'wow_manage_devices($1,$2,$3,$4)':'wow_platform_service($1,$2,$3,$4)';
    const args=inspect?[p.workspaceId,p.section,p.offset]:[limits?'platform.'+action:action,p];
    try{return {ok:true,...(await db.query('select public.'+sql+' as data',[actor,session,...args])).rows[0].data};}
    catch(e){throw Object.assign(e,{code:e.message});}
  };
  const api=create({request,language:'ar'}),companyA={...company};
  const run=async cmd=>{
    const item=await api.prepare(cmd,companyA);
    assert.equal(item.problem,undefined,cmd.kind+' '+(item.problem||''));
    assert.equal(await item.execute(yes),'saved',cmd.kind);
  };
  await request('plans.save',{...plan,version:0,deviceLimit:5,storageBytes:102400,userLimit:10,videoMinutes:100,voiceMinutes:100});
  await run({kind:'subscribe',value:'Gold',at:Date.now()});
  await run({kind:'extend',value:'1',unit:'month'});
  await run({kind:'limit',field:'extraDevices',value:'2'});
  await run({kind:'limit',field:'doubleBundle',value:'true'});
  const old=await api.prepare({kind:'limit',field:'voiceMinutes',value:55},companyA);
  await run({kind:'limit',field:'videoMinutes',value:75});
  assert.equal(await old.execute(yes),'conflict');
  const limits=await request('limits.get',{workspaceId:id});
  assert.equal(limits.callControls.videoMinutes,75);
  assert.equal(limits.callControls.voiceMinutes,null);
  assert.equal(limits.extraDevices,2);
  assert.equal(limits.doubleBundle,true);
  for(const field of ['block','unblock','release'])await run({kind:'revoke',field,value:'abc'});
  const staleStatus=await api.prepare({kind:'suspend'},companyA);
  const staleName=await api.prepare({kind:'rename',value:'Stale'},companyA);
  await db.query('update public.wow_workspaces set control_revision=control_revision+1 where id=$1',[id]);
  assert.equal(await staleStatus.execute(yes),'conflict');
  assert.equal(await staleName.execute(yes),'conflict');
  await run({kind:'suspend'});companyA.status='suspended';
  await run({kind:'resume'});companyA.status='active';
  await run({kind:'rename',value:'New shop'});companyA.name='New shop';
  const untouched=await request('limits.get',{workspaceId:other});
  assert.equal(untouched.planId,null);
  assert.equal(untouched.callControls.version,0);
  const intent=await api.prepare({kind:'suspend'},companyA);
  await db.query('update public.wow_platform_owners set active=false where user_id=$1',[actor]);
  assert.equal(await intent.execute(yes),'accessError');
  assert.deepEqual((await db.query("select name,status from public.wow_workspaces order by name")).rows,
    [{name:'New shop',status:'active'},{name:'Other',status:'active'}]);
});
