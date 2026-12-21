'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {create}=require('../modules/platform/cloud/wow-cloud-client.js');
const Grant=require('../modules/platform/offline/grant.js');
const config={enabled:true,endpoint:'https://edge.invalid/cloud',publishableKey:'test',projectUrl:'https://project.invalid',
  productionOrigin:'https://app.invalid',smartStudioEnabled:true};
const bundled=['mark','showroom','chat','accounting'];
const workspace='11111111-1111-4111-a111-111111111111',other='22222222-2222-4222-a222-222222222222';
const ok=data=>({ok:true,status:200,json:async()=>structuredClone({ok:true,...data})});
function fixture(policy={}){
  const currentAccount={id:'staff',role:'manager',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','manufacturing.view','assistant.view','gallery.view']};
  const state={workspaceId:workspace,identity:{currentAccount,accounts:[currentAccount],audit:[],revision:1,...policy},
    session:{access_token:'access',refresh_token:'refresh',expires_at:Date.now()/1000+3600}};
  const calls=[];
  let handler=()=>ok(state);
  const client=create({config,mode:'remote',fetch:async(_,request)=>{
    const body=JSON.parse(request.body);calls.push(body.action);return handler(body);
  }});
  return {client,state,calls,handle(fn){handler=fn;},login:()=>client.signIn({username:'user',password:'fixture',workspaceId:workspace})};
}
test('reads reuse only immutable records and immediately reflect fresh permissions and server denials',async()=>{
  for(const policy of [{allowedApps:['chat','showroom']},{restrictedApps:[]}]){
    const f=fixture(policy);await f.login();
    const first=f.client.getSnapshot(),second=f.client.getSnapshot();
    assert.notEqual(first,second);
    assert.equal(first.accounts,second.accounts);
    assert.equal(first.audit,second.audit);
    assert.throws(()=>first.accounts[0].permissions.push('accounts.edit'),TypeError);
    assert.throws(()=>first.currentAccount.name='changed',TypeError);
    const renamed='New directory entry';
    f.state.identity.currentAccount.name=renamed;
    await f.client.refresh();
    const fresh=f.client.getSnapshot();
    assert.notEqual(fresh.accounts,first.accounts);
    assert.notEqual(first.currentAccount.name,renamed);
    assert.equal(fresh.currentAccount.name,renamed);
    f.handle(()=>({ok:false,status:403,json:async()=>({ok:false,error:{code:'APP_ACCESS_DENIED'}})}));
    await assert.rejects(f.client.request('chat.rooms'),{code:'APP_ACCESS_DENIED'});
    const denied=f.client.getSnapshot();
    assert.equal(f.client.appAllowed('chat'),false);
    assert.equal(f.client.appAllowed('showroom'),true);
    assert.equal(denied.lastError,'APP_ACCESS_DENIED');
    if(policy.allowedApps){
      assert.deepEqual(fresh.allowedApps,['chat','showroom']);
      assert.deepEqual(denied.allowedApps,['showroom']);
    }else{
      assert.deepEqual(fresh.restrictedApps,[]);
      assert.deepEqual(denied.restrictedApps,['chat']);
    }
  }
});
test('a new app needs an explicit grant and cannot inherit permissions from another app',async()=>{
  for(const policy of [{},{restrictedApps:[]},{allowedApps:bundled},{allowedApps:['stock-v2'],restrictedApps:['stock-v2']}]){
    const f=fixture(policy);await f.login();
    assert.equal(f.client.appAllowed('stock-v2'),false);
    await assert.rejects(f.client.request('app.stock-v2.list',{appId:'mark'}),{code:'APP_ACCESS_DENIED',local:true});
    assert.deepEqual(f.calls,['auth.signIn']);
  }
  const f=fixture({allowedApps:['stock-v2']});await f.login();
  assert.equal(f.client.appAllowed('stock-v2'),true);
  await f.client.request('app.stock-v2.list');
  const nested='app.stock-v2.warehouse.receive.latestDeliveryFromSupplier';
  await f.client.request(nested);
  await assert.rejects(f.client.request('app.stock-v2.list',{appId:'chat'}),{code:'APP_ACCESS_DENIED',local:true});
  await assert.rejects(f.client.request('app.stock-v2.list',{},{authenticated:false}),{code:'AUTH_REQUIRED',local:true});
  for(const action of ['app.stock-v2','app.stock-v2..list','app.stock-v2.2','app..list','app.stock-v3.list','sync.pull','invoice.export','files.list','offline.memberGrant'])
    await assert.rejects(f.client.request(action),{code:'APP_ACCESS_DENIED',local:true});
  assert.deepEqual(f.calls,['auth.signIn','app.stock-v2.list',nested]);
});
test('chat, production, gallery, accounting and saved copies each respect current app access',async()=>{
  const f=fixture({allowedApps:['chat','mark'],restrictedApps:['showroom','accounting']});await f.login();
  await f.client.realtimeCredentials('chat');
  await f.client.request('sync.pull');
  await f.client.request('chat.send',{text:'test'});
  await assert.rejects(f.client.request('chat.send',{productionRef:'test'}),{code:'APP_ACCESS_DENIED'});
  await assert.rejects(f.client.realtimeCredentials('smart-studio'),{code:'ACCESS_DENIED'});
  for(const action of ['cad.ask','chat.production.orders','workflow.list','finance.list','payroll.list','metals.trade','gallery.orders','orderSms.send','offline.ownerGrant'])
    await assert.rejects(f.client.request(action),{code:'APP_ACCESS_DENIED',local:true});
  await assert.rejects(f.client.assertPermission('gallery.view'),{code:'APP_ACCESS_DENIED'});
  assert.equal(f.client.can('gallery.view'),false);
  f.state.identity.allowedApps=bundled;f.state.identity.restrictedApps=['chat'];
  await f.client.refresh();
  await f.client.realtimeCredentials('smart-studio');
  await assert.rejects(f.client.realtimeCredentials('chat'),{code:'ACCESS_DENIED'});
  await assert.rejects(f.client.request('assistant.botReply'),{code:'APP_ACCESS_DENIED'});
  await f.client.request('chat.call.leave'); // teardown remains available
  await f.client.request('gallery.orders');
  f.state.identity.allowedApps=['chat'];f.state.identity.restrictedApps=[];
  await f.client.refresh();await f.client.request('files.open');
  await assert.rejects(f.client.request('sync.pull'),{code:'APP_ACCESS_DENIED'});
});
test('revocation blocks the result of a pending request and prevents stale realtime access',async()=>{
  const f=fixture({allowedApps:['stock-v2','chat'],restrictedApps:[]});await f.login();
  const started=Promise.withResolvers(),held=Promise.withResolvers();
  f.handle(async({action})=>{
    if(action==='app.stock-v2.list'){started.resolve();await held.promise;return ok({data:['private']});}
    return ok(f.state);
  });
  const pending=f.client.request('app.stock-v2.list');await started.promise;
  f.state.identity.allowedApps=['chat'];await f.client.refresh();held.resolve();
  await assert.rejects(pending,{code:'APP_ACCESS_DENIED',local:true});
  f.handle(()=>({ok:false,status:403,json:async()=>({ok:false,error:{code:'APP_ACCESS_DENIED'}})}));
  await assert.rejects(f.client.request('chat.rooms'),{code:'APP_ACCESS_DENIED'});
  await assert.rejects(f.client.realtimeCredentials('chat'),{code:'ACCESS_DENIED'});
  assert.equal(f.client.appAllowed('chat'),false);
});
test('workspace mismatch is rejected on login, dispatch, refresh, response and password changes',async()=>{
  const mismatch=fixture();mismatch.state.workspaceId=other;
  await assert.rejects(mismatch.login(),{code:'AUTH_REQUIRED'});assert.equal(mismatch.client.getSnapshot().authenticated,false);
  const f=fixture();await f.login();
  await assert.rejects(f.client.request('gallery.snapshot',{workspaceId:other}),{code:'ACCESS_DENIED',local:true});
  assert.deepEqual(f.calls,['auth.signIn']);
  f.state.workspaceId=other;
  await f.client.request('platform.apps',{workspaceId:other});
  await assert.rejects(f.client.request('gallery.snapshot'),{code:'SESSION_REVOKED'});
  assert.equal(f.client.getSnapshot().authenticated,false);
  for(const switchAccount of [true,false]){
    const h=fixture();await h.login();
    if(switchAccount)h.state.identity.currentAccount.id='other';
    else h.state.workspaceId=other;
    h.state.identity.currentAccount.sessionVersion++;
    await assert.rejects(h.client.changePassword('before','after'),{code:'SESSION_REVOKED'});
    assert.equal(h.client.getSnapshot().authenticated,false);
  }
  const r=fixture();r.state.session.expires_at=1;await r.login();r.state.workspaceId=other;
  await assert.rejects(r.client.request('chat.rooms'),{code:'SESSION_REVOKED'});
  assert.deepEqual(r.calls,['auth.signIn','auth.refresh']);
});
test('malformed app scopes and downgrading an upgraded identity fail closed',async()=>{
  for(const patch of [{allowedApps:null},{allowedApps:['@business']},{restrictedApps:'mark'},{restrictedApps:[2]}]){
    const f=fixture(patch);await assert.rejects(f.login(),{code:'SESSION_REVOKED'});
    assert.equal(f.client.appAllowed('mark'),false);
  }
  const f=fixture({allowedApps:['chat']});await f.login();
  delete f.state.identity.allowedApps;
  await assert.rejects(f.client.refresh(),{code:'SESSION_REVOKED'});
  assert.equal(f.client.getSnapshot().authenticated,false);
});
test('out-of-order snapshots and token refreshes cannot reinstate a revoked app',async()=>{
  const f=fixture({allowedApps:['stock-v2','chat']});await f.login();
  const earlier=ok(structuredClone(f.state)),started=Promise.withResolvers(),held=Promise.withResolvers();
  let first=true;
  f.handle(async()=>{
    if(first){first=false;started.resolve();await held.promise;return earlier;}
    return ok(f.state);
  });
  const slow=f.client.refresh();await started.promise;
  f.state.identity.revision++;f.state.identity.allowedApps=['chat'];
  await f.client.refresh();held.resolve();await slow;
  assert.equal(f.client.getSnapshot().revision,2);
  assert.equal(f.client.appAllowed('stock-v2'),false);
  const rotated=fixture({allowedApps:['chat']});
  rotated.state.session.expires_at=1;rotated.state.identity.revision=2;await rotated.login();
  rotated.state.identity.revision=1;rotated.state.identity.allowedApps.push('stock-v2');
  rotated.state.session.expires_at=Date.now()/1000+3600;
  await assert.rejects(rotated.client.request('app.stock-v2.list'),{code:'APP_ACCESS_DENIED'});
  assert.equal(rotated.client.getSnapshot().revision,2);assert.deepEqual(rotated.calls,['auth.signIn','auth.refresh']);
});
test('a limited or malformed app policy retires the shared local grant before any saved data opens',async()=>{
  for(const policy of [{allowedApps:['mark','showroom','chat']},{allowedApps:[]},{restrictedApps:['chat']},{allowedApps:'invalid'}]){
    const retired=[],state={...policy,authenticated:false,mode:'local',connection:'offline',workspaceId:workspace,userId:'owner'};
    let reads=0;
    const grant=Grant.create({config:()=>({...config,origin:config.productionOrigin,pin:'a'.repeat(43)}),
      cloud:{getSnapshot:()=>state},online:()=>false,retirementStore:()=>({getItem:()=>'initial'}),
      local:()=>({configured:true,currentAccount:{id:'account_'+'a'.repeat(32),role:'owner',status:'active',sessionVersion:1}}),
      store:{async revokeSlot(slot){retired.push(slot);},async savedGrant(){reads++;}}});
    await grant.update();
    assert.equal(retired.length,1);assert.equal(reads,0);assert.equal(grant.active(),null);assert.equal(grant.canResumeAfterReload(),false);
  }
});
test('Accounting and Showroom omit Chat even if a shared account grants it, keeping communications and other editions intact',()=>{
  const source=fs.readFileSync(require.resolve('../modules/business-apps/routes.js'),'utf8');
  for(const app of ['accounting','showroom','chat','mark','management']){
    const business=['accounting','showroom'].includes(app);
    const window={WFBusinessApp:business?app:undefined,WFMarkChatApp:app==='chat',WFAndroidEdition:{management:app==='management'},
      WFAccountAccess:{canRoute:()=>true,appAllowed:()=>true}};
    vm.runInNewContext(source,{window,URL,URLSearchParams});
    const routes=window.WFBusinessRoutes;
    assert.equal(routes.directory('chat'),!business,app);
    assert.equal(routes.directory('communications'),true,app);
    assert.equal(routes.initial('chat'),business?'dashboard':'chat',app);
    if(business){
      assert.equal(routes.directory(null,'chat'),false);
      assert.equal(routes.directory('#chat'),false);
      assert.equal(routes.initial('#chat'),'dashboard');
    }
  }
});
test('new launch IDs do not inherit the accounting directory and verified workspace wins over the query string',async()=>{
  const source=fs.readFileSync(require.resolve('../modules/business-apps/routes.js'),'utf8');
  const script=fs.readFileSync(require.resolve('../modules/platform/cloud/wow-cloud-client.js'),'utf8');
  const window={location:new URL(config.productionOrigin+'/stock-v2/?wf-cloud=employee&workspace='+other),WFBusinessApp:'stock-v2',
    WFAccountAccess:{canRoute:()=>true,appAllowed:()=>true},WFCloud:{getSnapshot:()=>({mode:'remote',authenticated:true,workspaceId:workspace})}};
  vm.runInNewContext(source,{window,URL,URLSearchParams});
  const routes=window.WFBusinessRoutes;
  assert.equal(routes.directory('finance'),false);assert.equal(routes.initial('finance'),'');
  assert.equal(routes.available('stock-v2'),false);assert.equal(routes.available('accounting'),true);
  assert.equal(new URL(routes.href('showroom')).searchParams.get('workspace'),workspace);
  window.location.search='';window.WOW_CLOUD_CONFIG=config;
  vm.runInNewContext(script,{window,URL,URLSearchParams,setTimeout,clearTimeout});
  await window.WFCloud.ready;assert.equal(window.WFCloud.isRemote(),true);
});
