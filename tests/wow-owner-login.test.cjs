'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../modules/platform/cloud/wow-cloud-client.js'),'utf8');
const origin='https://app.invalid',endpoint='https://edge.invalid/wow-cloud';
const workspaceId='33333333-3333-4333-a333-333333333333',userId='22222222-2222-4222-a222-222222222222';
const other='11111111-1111-4111-a111-111111111111',proof={workspaceId,userId,tokenHash:'d'.repeat(64)};
const config={enabled:true,endpoint,publishableKey:'fixture',productionOrigin:origin,workspaceId:other};
const url=origin+'/?wf-cloud=employee&workspace='+workspaceId+'#wf-device-pair='+Buffer.from(JSON.stringify(proof)).toString('base64url');
function storage(){
  const data=new Map();
  return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:key=>data.get(key)??null,
    setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),values:()=>JSON.stringify([...data])};
}
function fixture(app='chat',opts={}){
  const manager=app==='management',chat=app==='chat',calls=[],posts=[],local=opts.local||storage();
  const currentAccount={id:userId,role:'owner',status:'active',permissions:[],sessionVersion:1};
  const identity={currentAccount,accounts:[currentAccount],audit:[],revision:4,allowedApps:['management','chat','accounting','showroom']};
  const state={workspaceId,identity,session:{access_token:app+'Access',refresh_token:app+'Refresh',expires_at:Date.now()/1000+3600}};
  const bridge={postMessage(value){posts.push(value);if(opts.wait)return;bridge.onmessage({data:JSON.stringify('reply' in opts?opts.reply:proof)});}};
  const events={},scope={URL,URLSearchParams,AbortController,crypto:require('node:crypto').webcrypto,atob,setTimeout,clearTimeout,
    WFAccountPolicy:require('../accounts-policy.js'),addEventListener:(key,fn)=>{events[key]=fn;},
    location:new URL((manager?'/':'/'+app+'/')+(opts.suffix||''),origin),
    document:{visibilityState:'visible',documentElement:{dataset:{wfAccountState:manager?'ready':'checking'}}},
    navigator:{onLine:true,userAgent:manager?'MarkRobotAndroid/1.0.1 WowManagementAndroid/1':chat?'MarkRobotAndroid/1.0.20 WowChatAndroid/1':'MarkBusiness/1.1 AndroidBusiness/1'},
    WFInstallation:{proof:async()=>manager?'b'.repeat(64):'a'.repeat(64)},WOW_CLOUD_CONFIG:config,localStorage:local,sessionStorage:storage(),
    ...(manager?{WFAndroidEdition:{management:true}}:chat?{WFMarkChatApp:true}:{WFBusinessApp:app}),WowOwnerLogin:bridge,
    fetch:async(_,request)=>{
      const body=JSON.parse(request.body);calls.push({body,request,endpoint:_});
      const result=await opts.handle?.(body.action,state,scope)??(body.action==='device.issuePairing'?{url}:state);
      return {ok:!result.error,status:result.error?403:200,json:async()=>structuredClone({ok:!result.error,...result})};
    }};
  scope.window=scope.top=scope;
  opts.setup?.(scope);
  vm.runInNewContext(source,scope);
  const client=scope.WFCloud;
  scope.WFAccountAccess={service:client,isRevalidating:()=>false,appAllowed:client.appAllowed};
  return {scope,client,state,identity,local,calls,posts,bridge,event:key=>events[key]?.(),signal:()=>events['wow-team-link']?.(),actions:()=>calls.map(c=>c.body.action),
    login:()=>client.signIn({workspaceId,username:'fixture',password:'fixture'})};
}
test('Management refreshes an active owner and issues only a one-use proof for its own account',async()=>{
  const f=fixture('management');
  assert.equal(await f.client.issueSiblingPairing('chat'),null);
  await f.login();
  for(const app of ['management','mark','platform',''])assert.equal(await f.client.issueSiblingPairing(app),null);
  assert.deepEqual(JSON.parse(JSON.stringify(await f.client.issueSiblingPairing('chat'))),proof);
  assert.deepEqual(f.actions(),['auth.signIn','session.snapshot','device.issuePairing']);
  assert.deepEqual(f.calls.at(-1).body,{accountId:userId,action:'device.issuePairing'});
  assert.equal(f.calls.at(-1).request.headers.Authorization,'Bearer managementAccess');
  assert.equal(f.local.values().includes(proof.tokenHash),false);
});
test('Management requires the verified ready edition and a fresh grant, rejects a stale snapshot or foreign link',async()=>{
  for(const setup of [s=>s.WFAndroidEdition.management=false,s=>s.navigator.userAgent='',s=>s.navigator.onLine=false,
    s=>s.document.documentElement.dataset.wfAccountState='locked',s=>s.WFAccountAccess.isRevalidating=()=>true]){
    const f=fixture('management');await f.login();setup(f.scope);
    assert.equal(await f.client.issueSiblingPairing('chat'),null);assert.deepEqual(f.actions(),['auth.signIn']);
  }
  for(const change of [i=>i.currentAccount.role='manager',i=>i.revision--,i=>i.allowedApps=['management'],i=>i.allowedApps=['chat'],
    i=>i.restrictedApps=['chat'],i=>i.currentAccount.status='suspended',i=>i.currentAccount.sessionVersion++]){
    const f=fixture('management');await f.login();change(f.identity);
    assert.equal(await f.client.issueSiblingPairing('chat'),null);assert.equal(f.actions().includes('device.issuePairing'),false);
  }
  for(const wrong of [url.replace(origin,'https://other.invalid'),url.replace(workspaceId,other),url+'x']){
    const f=fixture('management',{handle:a=>a==='device.issuePairing'?{url:wrong}:undefined});await f.login();
    assert.equal(await f.client.issueSiblingPairing('chat'),null);
  }
});
test('Management serializes issuance and suppresses late results after lock',async()=>{
  let resume;
  const f=fixture('management',{handle:(a,_,s)=>{if(a==='device.issuePairing')s.document.documentElement.dataset.wfAccountState='locked';
    if(a==='session.snapshot')return new Promise(resolve=>{resume=resolve;});}});
  await f.login();const pending=f.client.issueSiblingPairing('accounting');
  assert.equal(await f.client.issueSiblingPairing('showroom'),null);
  await new Promise(resolve=>setImmediate(resolve));resume();
  assert.equal(await pending,null);assert.deepEqual(f.actions(),['auth.signIn','session.snapshot','device.issuePairing']);
});
for(const app of ['accounting','showroom','chat'])test(app+' redeems using its own installation, restores its company, respects explicit sign-out',async()=>{
  const f=fixture(app),state=await f.client.ready;
  assert.equal(state.authenticated,true);assert.equal(state.workspaceId,workspaceId);assert.equal(state.role,'owner');
  assert.deepEqual(f.posts,['discover']);assert.deepEqual(f.actions(),['auth.devicePair']);
  assert.equal(f.calls[0].request.headers.Authorization,undefined);
  assert.deepEqual(f.calls[0].body,{...proof,action:'auth.devicePair',installationProof:'a'.repeat(64)});
  assert.equal(f.scope.location.href,origin+'/'+app+'/');assert.equal(f.bridge.onmessage,null);
  assert.equal(f.local.values().includes(app+'Refresh'),true);
  for(const text of [JSON.stringify(state),f.local.values(),f.scope.sessionStorage.values()])assert.equal(text.includes(proof.tokenHash),false);
  const next=fixture(app,{local:f.local});assert.equal((await next.client.ready).authenticated,true);
  assert.deepEqual(next.actions(),['auth.refresh']);assert.deepEqual(next.posts,[]);
  await next.client.signOut();
  const out=fixture(app,{local:f.local});assert.equal((await out.client.ready).authenticated,false);
  assert.deepEqual(out.posts,['team']);assert.deepEqual(out.actions(),[]);
});
test('unsupported, offline, hidden, locked, wrong-app and explicit launches never request a proof',async()=>{
  for(const setup of [s=>delete s.WowOwnerLogin,s=>s.navigator.onLine=false,s=>s.top={},s=>s.navigator.userAgent='browser',
    s=>s.document.visibilityState='hidden',s=>s.document.documentElement.dataset.wfAccountState='locked',
    s=>s.WFBusinessApp='showroom',s=>s.location.hash='chat',s=>s.location.search='?wf-cloud=employee',
    s=>s.localStorage.setItem('wf_wow_cloud_remote_owner_v1','malformed'),s=>s.sessionStorage.setItem('wf.ownerActivation.handoff.v1','bad')]){
    const f=fixture('chat',{setup});await f.client.ready;assert.deepEqual(f.posts,[]);assert.deepEqual(f.actions(),[]);
  }
});
test('no provider or malformed proof falls through without a cloud call',async()=>{
  for(const reply of [null,'invalid',{...proof,tokenHash:'bad'},{...proof,userId:'bad'},{...proof,access_token:'unexpected'}]){
    const f=fixture('showroom',{reply});assert.equal((await f.client.ready).authenticated,false);
    assert.deepEqual(f.actions(),[]);assert.equal(f.bridge.onmessage,null);
  }
});
test('reject mismatched or unavailable accounts before emitting or persisting them and discard returned sessions',async()=>{
  for(const change of [s=>s.workspaceId=other,s=>s.identity.currentAccount.id=other,s=>s.identity.currentAccount.role='manager',
    s=>s.identity.currentAccount.status='suspended',s=>s.identity.currentAccount.disabled=true,s=>s.identity.allowedApps=['chat'],
    s=>s.identity.allowedApps=['management'],s=>s.identity.restrictedApps=['chat'],
    s=>delete s.identity.allowedApps,s=>s.session.expires_at=1]){
    const f=fixture('chat',{handle:(a,state)=>{if(a==='auth.devicePair')change(state);}});
    const events=[];f.client.subscribe(s=>events.push(s.authenticated));
    assert.equal((await f.client.ready).authenticated,false);assert.equal(events.includes(true),false);
    assert.equal(f.local.values().includes('chatRefresh'),false);assert.deepEqual(f.actions(),['auth.devicePair','auth.signOut']);
  }
});
test('a revoked existing session is never replaced, even on relaunch',async()=>{
  const f=fixture();await f.client.ready;
  const revoked=fixture('chat',{local:f.local,handle:()=>({error:{code:'SESSION_REVOKED'}})});
  assert.equal((await revoked.client.ready).authenticated,false);assert.deepEqual(revoked.posts,[]);assert.deepEqual(revoked.actions(),['auth.refresh']);
  const retry=fixture('chat',{local:f.local});await retry.client.ready;assert.deepEqual(retry.posts,[]);
});
test('late replies cannot override sign-out, backgrounding or competing account storage',async()=>{
  for(const cancel of [f=>f.client.signOut(),f=>f.scope.document.visibilityState='hidden',f=>f.local.setItem('wf_wow_employee_home_v1:'+endpoint,other)]){
    const f=fixture('chat',{wait:true});await cancel(f);f.bridge.onmessage({data:JSON.stringify(proof)});
    assert.equal((await f.client.ready).authenticated,false);assert.deepEqual(f.actions(),[]);
  }
});
const team={team:true,tokenHash:'e'.repeat(64),phone:'f'.repeat(64)};
const teamEndpoint='https://edge.invalid/wow-team-entry';
function employee(action,state){
  if(action==='team.redeem')Object.assign(state.identity.currentAccount,{role:'custom',permissions:['chat.view','finance.view','gallery.view']});
}
for(const app of ['showroom','accounting','chat'])test(app+' accepts a confirmed team proof with its own installation and permissions',async()=>{
  const f=fixture(app,{reply:team,handle:employee});
  const snapshot=await f.client.ready;
  assert.equal(snapshot.authenticated,true);assert.equal(snapshot.role,'custom');assert.equal(snapshot.workspaceId,workspaceId);
  const call=f.calls[0];assert.equal(call.endpoint,teamEndpoint);assert.equal(call.request.headers.Authorization,undefined);
  assert.equal(call.request.headers['X-Wow-Team-App'],app);
  assert.deepEqual(call.body,{action:'team.redeem',app,tokenHash:team.tokenHash,phone:team.phone,installationProof:'a'.repeat(64)});
  assert.equal(call.request.redirect,'error');assert.equal(f.local.values().includes(app+'Refresh'),true);
  for(const secret of [team.tokenHash,team.phone])assert.equal(f.local.values().includes(secret),false);
  await f.signal();assert.deepEqual(f.posts,['discover']);
});
test('only an authenticated owner can issue a team link, through the dedicated endpoint',async()=>{
  const response={tokenHash:team.tokenHash,companyName:'Company',workspaceId,apps:['chat','showroom']};
  const f=fixture('management',{handle:action=>action==='team.issue'?response:undefined});
  await assert.rejects(f.client.issueTeamPairing(other));
  await f.login();
  await assert.rejects(f.client.request('team.issue',{accountId:other},{authenticated:false}));
  await assert.rejects(f.client.request('team.issue',{accountId:other,password:'forbidden'}));
  await assert.rejects(f.client.request('team.redeem',team));
  assert.deepEqual(JSON.parse(JSON.stringify(await f.client.issueTeamPairing(other))),{ok:true,...response});
  const call=f.calls.at(-1);
  assert.deepEqual(call.body,{action:'team.issue',accountId:other});assert.equal(call.endpoint,teamEndpoint);
  assert.equal(call.request.headers['X-Wow-Team-App'],'management');
  assert.equal(f.calls[0].request.headers['X-Wow-Team-App'],undefined);
  assert.equal(call.request.headers.Authorization,'Bearer managementAccess');
  const staff=fixture('management');staff.identity.currentAccount.role='manager';await staff.login();
  await assert.rejects(staff.client.issueTeamPairing(other));assert.deepEqual(staff.actions(),['auth.signIn']);
});
test('a rejected employee does not sign out the owner and a conflicting app cannot issue',async()=>{
  for(const code of ['EMPLOYEE_DEVICE_BLOCKED','EMPLOYEE_EXPIRED','EMPLOYEE_INACTIVE','EMPLOYEE_AUTH_UNAVAILABLE']){
    const f=fixture('management',{handle:action=>action==='team.issue'?{error:{code}}:undefined});
    await f.login();
    await assert.rejects(f.client.issueTeamPairing(other),{code});
    assert.equal(f.client.getSnapshot().authenticated,true);
    assert.deepEqual(f.actions(),['auth.signIn','team.issue']);
    f.scope.navigator.userAgent+=' WowChatAndroid/1';
    await assert.rejects(f.client.issueTeamPairing(other),{code:'MANAGEMENT_APP_REQUIRED'});
    assert.deepEqual(f.actions(),['auth.signIn','team.issue']);
  }
});
test('team login rejects owners, customers, disabled employees, unpermitted apps and missing route grants',async()=>{
  for(const change of [i=>i.currentAccount.role='owner',i=>i.currentAccount.role='customer',i=>i.currentAccount.status='suspended',
    i=>i.allowedApps=['chat'],i=>i.restrictedApps=['accounting'],i=>i.currentAccount.permissions=['chat.view']]){
    const f=fixture('accounting',{reply:team,handle:(action,state)=>{employee(action,state);change(state.identity);}});
    assert.equal((await f.client.ready).authenticated,false);assert.deepEqual(f.actions(),['team.redeem','auth.signOut']);
    assert.equal(f.local.values().includes('accountingRefresh'),false);
  }
});
function showLogin(scope){
  const fields={Lock:{dataset:{}},LoginForm:{getAttribute:()=>null},LoginUsername:{value:''},LoginPassword:{value:''}};
  scope.document.documentElement.dataset.wfAccountState='locked';
  scope.document.getElementById=id=>fields[id.slice('wfAccount'.length)];
  return fields;
}
test('a new confirmed employee link can sign in on an empty login form after a prior sign-out',async()=>{
  const initial=fixture();await initial.client.ready;await initial.client.signOut();
  const opts={local:initial.local,reply:null,handle:employee};
  const f=fixture('chat',opts);await f.client.ready;const fields=showLogin(f.scope);
  opts.reply=team;
  fields.LoginUsername.value='manual';await f.signal();fields.LoginUsername.value='';
  fields.LoginPassword.value='typed';await f.signal();fields.LoginPassword.value='';
  fields.LoginForm.hidden=true;await f.signal();fields.LoginForm.hidden=false;
  assert.deepEqual(f.posts,['team']);assert.deepEqual(f.actions(),[]);
  await f.signal();assert.equal(f.client.getSnapshot().role,'custom');
  assert.deepEqual(f.posts,['team','team']);assert.deepEqual(f.actions(),['team.redeem']);
});
test('no simultaneous bridge requests, and typing during team redemption prevents adoption',async()=>{
  const opts={reply:null,handle:(a,s,scope)=>{employee(a,s);if(a==='team.redeem')scope.document.getElementById('wfAccountLoginUsername').value='mine';}};
  const f=fixture('chat',opts);await f.client.ready;showLogin(f.scope);opts.reply=team;
  await Promise.all([f.signal(),f.signal()]);
  assert.equal(f.client.getSnapshot().authenticated,false);assert.deepEqual(f.posts,['discover','team']);
  assert.deepEqual(f.actions(),['team.redeem','auth.signOut']);
});
test('malformed team credentials, unverified installations and server denial do not trigger fallback',async()=>{
  for(const reply of [{...team,phone:''},{...team,app:'chat'},{...team,tokenHash:'bad'}]){
    const f=fixture('chat',{reply});await f.client.ready;assert.deepEqual(f.actions(),[]);
  }
  const invalid=fixture('chat',{reply:team,setup:s=>s.WFInstallation.proof=async()=>''});await invalid.client.ready;
  assert.deepEqual(invalid.actions(),[]);
  const denied=fixture('chat',{reply:team,handle:()=>({error:{code:'DEVICE_BLOCKED'}})});
  assert.equal((await denied.client.ready).authenticated,false);assert.deepEqual(denied.actions(),['team.redeem']);assert.deepEqual(denied.posts,['discover']);
  const retry=fixture('chat',{local:denied.local});await retry.client.ready;
  assert.deepEqual(retry.posts,[]);assert.deepEqual(retry.actions(),[]);
});
test('team approval arriving mid-startup waits for the active bridge reply then uses a team-only request',async()=>{
  const opts={wait:true,handle:employee};
  const f=fixture('chat',opts),pending=f.signal();
  assert.deepEqual(f.posts,['discover']);
  opts.reply=team;opts.wait=false;f.bridge.onmessage({data:'null'});
  await pending;
  assert.deepEqual(f.posts,['discover','team']);assert.deepEqual(f.actions(),['team.redeem']);
  assert.equal(f.client.getSnapshot().role,'custom');
});
test('an unresponsive installation store releases login and cannot post a late proof',async()=>{
  let resolveProof,deadline;
  const f=fixture('chat',{setup:s=>{
    s.setTimeout=(callback,ms)=>{if(ms===10000)deadline=callback;};
    s.WFInstallation.proof=()=>new Promise(resolve=>{resolveProof=resolve;});
  }});
  await new Promise(resolve=>setImmediate(resolve));deadline();
  assert.equal((await f.client.ready).authenticated,false);
  resolveProof('a'.repeat(64));await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(f.actions(),[]);
});

test('Management keeps a manual owner QR live and prevents overlapping owner exchanges across reloads',async()=>{
  const f=fixture('management');await f.login();
  await f.client.request('device.issuePairing',{accountId:userId});
  assert.equal(await f.client.issueSiblingPairing('chat'),null);
  assert.equal(f.actions().filter(a=>a==='device.issuePairing').length,1);
  f.local.setItem('wf_owner_pairing_deadline_v1',String(Date.now()-500));
  assert.ok(await f.client.issueSiblingPairing('chat'));
  const deadline=Number(f.local.getItem('wf_owner_pairing_deadline_v1'));
  assert.ok(-deadline-Date.now()>9900);
  assert.equal(await f.client.issueSiblingPairing('accounting'),null);
  await assert.rejects(f.client.request('device.issuePairing',{accountId:userId}),{code:'PAIRING_BUSY'});
  assert.equal(f.actions().filter(a=>a==='device.issuePairing').length,2);
  assert.equal(f.local.values().includes(proof.tokenHash),false);
});
for(const app of ['chat','accounting','showroom'])test(app+' pairs once on reconnect without taking over a typed login',async()=>{
  const f=fixture(app,{setup:s=>s.navigator.onLine=false});await f.client.ready;
  const fields=showLogin(f.scope);f.scope.navigator.onLine=true;
  fields.LoginUsername.value='worker';await f.event('online');
  assert.equal(f.client.canPairOnDevice(),false);assert.deepEqual(f.posts,[]);
  fields.LoginUsername.value='';assert.equal(f.client.canPairOnDevice(),true);
  await Promise.all([f.event('online'),f.event('focus'),f.client.pairOnDevice()]);
  assert.deepEqual(f.posts,['discover']);assert.deepEqual(f.actions(),['auth.devicePair']);
  assert.equal(f.client.getSnapshot().role,'owner');assert.equal(f.client.canPairOnDevice(),false);
});
test('an offline team approval waits for the network and cannot fall back to an owner on a null reply',async()=>{
  const opts={reply:null,setup:s=>s.navigator.onLine=false,handle:employee};
  const f=fixture('chat',opts);await f.client.ready;showLogin(f.scope);await f.signal();
  f.scope.navigator.onLine=true;await f.event('online');await f.event('focus');
  await f.client.pairOnDevice();
  assert.deepEqual(f.posts,['team']);assert.deepEqual(f.actions(),[]);
  opts.reply=team;await f.signal();assert.deepEqual(f.actions(),['team.redeem']);
  assert.equal(f.client.getSnapshot().role,'custom');
});
test('a staff invitation overtakes a pending owner proof without sending it',async()=>{
  const opts={wait:true,handle:employee};const f=fixture('chat',opts);
  const joined=f.signal();opts.reply=team;opts.wait=false;
  f.bridge.onmessage({data:JSON.stringify(proof)});await joined;
  assert.deepEqual(f.posts,['discover','team']);assert.deepEqual(f.actions(),['team.redeem']);
  assert.equal(f.client.getSnapshot().role,'custom');
});
test('picker, manual typing, revocation and ambiguous exchanges never cause a background owner login',async()=>{
  const opts={reply:null},f=fixture('accounting',opts);await f.client.ready;const fields=showLogin(f.scope);
  fields.LoginForm.closest=()=>({hidden:true});await f.client.pairOnDevice();assert.deepEqual(f.posts,['discover']);
  fields.LoginForm.closest=()=>null;opts.reply=proof;opts.handle=()=>{throw new Error('connection reset');};
  await f.client.pairOnDevice();assert.equal(f.client.pairingNotice(),'retrySignIn');
  await f.event('focus');await f.client.pairOnDevice();assert.deepEqual(f.actions(),['auth.devicePair']);
  assert.equal(f.client.getSnapshot().authenticated,false);
});
test('closing the login card before the proof arrives cancels locally without retiring a new device',async()=>{
  const opts={wait:true},f=fixture('accounting',opts);const fields=showLogin(f.scope);
  fields.LoginForm.hidden=true;f.bridge.onmessage({data:JSON.stringify(proof)});
  await f.client.ready;fields.LoginForm.hidden=false;
  assert.deepEqual(f.actions(),[]);assert.equal(f.client.canPairOnDevice(),true);
  opts.wait=false;assert.equal(await f.client.pairOnDevice(),true);
});
test('after an input event even a cleared login stays manual until the user explicitly requests linking',async()=>{
  const listeners=new Set();const opts={setup:s=>{s.navigator.onLine=false;
    s.document.addEventListener=(t,fn)=>{if(t==='input')listeners.add(fn);};
    s.document.removeEventListener=(t,fn)=>{if(t==='input')listeners.delete(fn);};
  }};
  const f=fixture('chat',opts);await f.client.ready;showLogin(f.scope);
  for(const fn of listeners)fn({target:{id:'wfAccountLoginUsername'}});
  f.scope.navigator.onLine=true;await f.event('online');await f.event('focus');assert.deepEqual(f.posts,[]);
  assert.equal(await f.client.pairOnDevice(),true);assert.deepEqual(f.actions(),['auth.devicePair']);
});

for(const app of ['accounting','showroom','chat'])for(const staff of [false,true]){
  test(app+' stalled installation proof returns a '+(staff?'staff':'manual owner')+' notice without replay',async()=>{
    let expire,release;
    const pending=new Promise(resolve=>{release=resolve;});
    const options={reply:null,setup(scope){
      scope.setTimeout=(fn,ms)=>ms===10000?(expire=fn):setTimeout(fn,ms);
      scope.WFInstallation.proof=()=>pending;
    }};
    const f=fixture(app,options);await f.client.ready;showLogin(f.scope);
    options.reply=staff?team:proof;
    const pair=staff?f.signal():f.client.pairOnDevice();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(typeof expire,'function');expire();await pair;
    assert.equal(f.client.pairingNotice(),staff?'checkTeam':'retrySignIn');
    release('a'.repeat(64));
    await f.event('focus');await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.client.getSnapshot().authenticated,false);
    assert.equal(f.client.canPairOnDevice(),false);
    assert.deepEqual(f.actions(),[]);
    assert.deepEqual(f.posts,['discover',staff?'team':'discover']);
  });
}
test('a busy native phone store never consumes a team invitation',async()=>{
 for(const data of ['', 'malformed', '7'.repeat(64)]){
  const f=fixture('chat',{reply:team,handle:employee,setup:scope=>{
   scope.WowEmployeePhone={postMessage(){this.onmessage({data});}};
  }});
  const value=await f.client.ready;
  assert.equal(value.authenticated,data.length===64);
  if(data.length===64)assert.equal(f.calls[0].body.employeePhone,data);
  else assert.deepEqual(f.actions(),[]);
 }
});
test('employee phone stays in the native sign-in request, isolated from owner and untrusted surfaces',async()=>{
 for(const app of ['chat','accounting','showroom','management','web','embedded','badReply']){
  const f=fixture(['web','embedded','badReply'].includes(app)?'chat':app);
  const phone='7'.repeat(64),posted=[];
  const bridge=f.scope.WowEmployeePhone={postMessage(text){posted.push(text);bridge.onmessage({data:app==='badReply'?'bad':phone});}};
  if(app==='web')f.scope.navigator.userAgent='Browser';
  if(app==='embedded')f.scope.top={};
  await f.login();
  const enabled=['chat','accounting','showroom'].includes(app);
  assert.deepEqual(posted,enabled||app==='badReply'?['phone']:[],app);
  assert.equal(f.calls.find(c=>c.body.action==='auth.signIn').body.employeePhone,enabled?phone:undefined,app);
  assert.equal(f.local.values().includes(phone),false);
 }
});
