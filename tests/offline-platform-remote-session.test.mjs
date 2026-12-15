import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {IDBFactory} from 'fake-indexeddb';
import {createOfflineGrantActions} from '../supabase/functions/wow-cloud/modules/offline-grant.mjs';
const use=createRequire(import.meta.url),Grant=use('../modules/platform/offline/grant.js'),Store=use('../modules/platform/offline/store.js'),
  Transport=use('../modules/platform/offline/transport.js'),policy=use('../accounts-policy.js');
const scripts=await Promise.all(['cloud/wow-cloud-client.js','registry.js'].map(p=>readFile(new URL('../modules/platform/'+p,import.meta.url),'utf8')));
const origin='https://app.example.test',endpoint='https://edge.example.test/cloud';
const delay=()=>new Promise(r=>setTimeout(r,4));
async function until(predicate){for(let i=0;i<200;i++){if(await predicate())return;await delay();}assert.fail('module never mounted');}
async function company(role='sales'){
  const pair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await webcrypto.subtle.exportKey('jwk',pair.privateKey);
  const pin=createHash('sha256').update(JSON.stringify({crv:jwk.crv,kty:jwk.kty,x:jwk.x,y:jwk.y})).digest('base64url');
  const f={clock:Date.now(),storage:new Map(),disk:new IDBFactory(),workspace:randomUUID(),
    account:{id:randomUUID(),name:'Fixture',username:'fixture',permissions:['chat.view','chat.edit'],role,status:'active',sessionVersion:4,expiresAt:null},
    failure:null,signerCalls:0,posted:[],session:randomUUID()};
  f.started=f.active=f.clock;
  const snapshot=()=>({workspaceId:f.workspace,identity:{...f.appPolicy,currentAccount:f.account,accounts:[f.account],audit:[],revision:5}});
  const issue=createOfflineGrantActions({rpc:async()=>snapshot(),offlineSessionTimes:async()=>({started_at:new Date(f.started),last_active_at:new Date(f.active)}),
    origins:[origin],endpoint,permissionKeys:policy.permissionKeys,signingKey:jwk,now:()=>f.clock})['offline.memberGrant'];
  f.reissue=body=>issue({actor:{userId:f.account.id,sessionId:f.session},body,request:new Request(endpoint,{headers:{origin}})});
  f.tab=function({online=true,disk=f.disk,storage=f.storage,query,roleHint=role}={}){
    const calls=[],events=new Map(),mounted=[],surfaces=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
    let route='chat';
    const store=Store.create({indexedDB:disk,crypto:webcrypto,now:()=>f.clock});
    const element=()=>({children:[],dataset:{},classList:{add(){},toggle(){}},append(...n){this.children.push(...n);},
      replaceChildren(...n){this.children=n;},addEventListener(){},setAttribute(){}});
    const doc={visibilityState:'visible',addEventListener(){},querySelector:()=>({id:'page-'+route}),createElement:element,getElementById:()=>element()};
    const root={location:new URL(origin+(query??('?wf-cloud='+(roleHint==='owner'?'owner':'employee')+'&workspace='+f.workspace))),
      localStorage,sessionStorage:{removeItem(){},getItem:()=>null},navigator:{onLine:online,locks:{request:(key,...args)=>args.at(-1)()}},
      crypto:webcrypto,document:doc,WFModuleStore:{create:()=>store},WFOfflineOwnerGrant:Grant,WFAccountPolicy:policy,
      WOW_CLOUD_CONFIG:{enabled:true,endpoint,workspaceId:f.workspace,publishableKey:'public-fixture',offlineGrantPin:pin},
      addEventListener(type,fn){if(!events.has(type))events.set(type,[]);events.get(type).push(fn);},showPage(id){route=id;},
      WFOperations:{locale:()=>'en',icon:()=>'',register:def=>{const surface={body:element(),page:element(),actions:element()};surfaces.set(def.id,surface);return surface;}},
      WFModuleTransport:{create:opts=>Transport.create({...opts,now:()=>f.clock,channel:null,isOnline:()=>root.navigator.onLine,
        isVisible:()=>true,setTimeout:()=>1,clearTimeout(){}})},
      fetch:async(url,opts)=>{
        const body=JSON.parse(opts.body);calls.push(body.action);await f.beforeAction?.(body.action);
        if(f.failure==='network')throw new TypeError('network unavailable');
        if(f.failure?.html!==undefined)return new Response(f.failure.html,{status:f.failure.status,headers:{'Content-Type':'text/html'}});
        if(f.failure&&body.action!=='auth.signOut')return Response.json({ok:false,error:f.failure},{status:f.failure.status});
        let payload={};
        if(['auth.signIn','auth.refresh','session.touch','session.snapshot'].includes(body.action)){
          payload=snapshot();
          if(body.action==='session.touch')f.active=f.clock;
          if(body.action.startsWith('auth.'))payload.session={access_token:'fixture-access',refresh_token:'fixture-refresh',
            expires_at:Math.floor(f.clock/1000)+60};
        }else if(body.action==='offline.memberGrant'){
          f.signerCalls++;
          f.requested=body;payload=await issue({actor:{userId:f.account.id,sessionId:f.session},body,request:new Request(endpoint,{headers:{origin}})});
        }else if(body.action==='chat.rooms')payload={rooms:[{id:f.room,name:'Saved room'}]};
        else if(body.action==='chat.send'){f.posted.push(body.requestId);f.lastSent=body;payload={id:randomUUID()};}
        else if(f.readResults?.has(body.action))payload=f.readResults.get(body.action);
        return Response.json({ok:true,...payload});
      }};
    if(f.useGlobalCalls){
      doc.body=element();root.WFChatCallUI={mount:({api})=>({api,hasActiveCall:()=>f.callActive===true,dispose(){f.callDisposed=(f.callDisposed||0)+1;},updateLanguage(){}})};
    }
    const ctx=vm.createContext({window:root,Date:class extends Date{static now(){return f.clock;}},URL,URLSearchParams,setTimeout,clearTimeout,queueMicrotask});
    vm.runInContext(scripts[0],ctx);
    const cloud=root.WFCloud;
    root.WFAccountAccess={service:cloud,can:key=>policy.can(cloud.getSnapshot().currentAccount,key)};
    vm.runInContext(scripts[1],ctx);
    const register=id=>root.WFModules.register({id,permission:policy.permissionForRoute(id),title:{en:id},mount({api}){mounted.push(api);return {dispose(){}};}});
    register('chat');
    return {cloud,calls,mounted,root,surfaces,register,fire:async (type,details)=>{for(const fn of events.get(type)||[])await fn({type,...details});}};
  };
  f.room=randomUUID();return f;
}
test('partial signed access restores only granted apps and cached content for the same company on a cold start',async()=>{
 const f=await company('custom');
 f.appPolicy={allowedApps:['showroom','chat','mark','future'],restrictedApps:['accounting']};
 const live=f.tab();await live.cloud.ready;await login(live.cloud);await until(()=>live.mounted.length);
 assert.equal(f.requested.scopeVersion,2);assert.deepEqual(f.requested.apps,['mark','chat','showroom']);
 await assert.rejects(f.reissue({...f.requested,apps:['mark','chat','showroom','accounting']}),{status:422});
 await assert.rejects(f.reissue({...f.requested,apps:['chat','accounting']}),{status:403});
 const {scopeVersion,apps,...oldRequest}=f.requested;
 await assert.rejects(f.reissue(oldRequest),{status:403});
 await live.mounted.at(-1).request('chat.rooms',{},{refresh:true});
 const saved=f.tab({online:false,query:''});await saved.cloud.ready;await until(()=>saved.mounted.length);
 assert.equal(saved.cloud.getSnapshot().offlineVerified,true);
 assert.deepEqual([...saved.cloud.getSnapshot().allowedApps],['mark','chat','showroom']);
 assert.equal(saved.cloud.appAllowed('accounting'),false);assert.equal(saved.cloud.appAllowed('future'),false);
 assert.equal(saved.cloud.appAllowed('chat'),true);
 assert.equal((await saved.mounted.at(-1).request('chat.rooms')).rooms[0].id,f.room);
 assert.equal(saved.cloud.getSnapshot().authenticated,false);
 f.clock+=1800001;assert.equal(saved.cloud.appAllowed('chat'),false);
});
test('downgrading or removing the signed application set never restores an earlier broader grant',async()=>{
 const f=await company();const c=f.tab();await c.cloud.ready;await login(c.cloud);assert.equal(f.signerCalls,1);
 const original=c.cloud.cacheName();
 f.clock+=2000;f.appPolicy={allowedApps:['chat'],restrictedApps:['accounting','showroom','mark']};
 await c.cloud.refresh();await until(()=>f.signerCalls===2);c.root.navigator.onLine=false;await until(()=>c.cloud.canResumeAfterReload()&&f.requested?.scopeVersion===2);c.root.navigator.onLine=true;
 assert.notEqual(c.cloud.cacheName(),original);
 const saved=f.tab({online:false,query:''});await saved.cloud.ready;
 assert.equal(c.cloud.cacheName(),saved.cloud.cacheName());
 assert.deepEqual([...saved.cloud.getSnapshot().allowedApps],['chat']);assert.equal(saved.cloud.appAllowed('showroom'),false);
 f.clock+=2000;f.appPolicy={allowedApps:[],restrictedApps:['chat','accounting','showroom','mark']};
 await c.cloud.refresh();const denied=f.tab({online:false,query:''});await denied.cloud.ready;
 assert.ok(!denied.cloud.getSnapshot().offlineVerified);assert.equal(denied.cloud.appAllowed('chat'),false);
});
const login=(c,rememberDevice=true)=>c.signIn({username:'fixture',password:'test-password',rememberDevice});

test('ordinary online room-call history persists for a signed employee cold reopen while signaling stays live-only',async()=>{
 const f=await company();f.useGlobalCalls=true;
 const call={id:randomUUID(),roomId:f.room,status:'completed',kind:'audio',endedAt:new Date(f.clock).toISOString()};
 f.readResults=new Map([['chat.call.history',{history:[call]}]]);
 const online=f.tab();await online.cloud.ready;await login(online.cloud);await until(()=>online.mounted.length);
 const service=online.mounted.at(-1).callUi;
 await online.mounted.at(-1).request('chat.rooms');
 const realTime=await service.api.request('chat.call.history',{roomId:f.room},{refresh:true});assert.equal(realTime._sync.source,'server');
 const saved=f.tab({online:false,query:''});await saved.cloud.ready;await until(()=>saved.mounted.length);
 const api=saved.mounted.at(-1);assert.equal(api.callUi,null);
 const cached=await api.request('chat.call.history',{roomId:f.room});assert.equal(cached._sync.stale,true);assert.deepEqual(cached.history,[call]);
 await assert.rejects(api.request('chat.call.history',{roomId:randomUUID()}),{code:'OFFLINE_NOT_CACHED'});
 await assert.rejects(api.request('chat.call.start',{roomId:f.room,kind:'audio'}),{code:'NETWORK'});assert.deepEqual(saved.calls,[]);
});

test('a signed employee cold start restores precise saved routes and distinguishes live-only, unsaved and denied sections without requesting credentials',async()=>{
 const f=await company('custom');
 const pages=[
  ['gallery','gallery.snapshot',{}],['gallery-studio','gallery.snapshot',{manage:true}],
  ['my-orders','gallery.orders',{scope:'own'}],['gallery-orders','gallery.orders',{scope:'staff'}],
  ['communications','communications.list',{}],['files','files.list',{query:'saved'}],['finance','finance.list',{tab:'transactions'}],
  ['payroll','payroll.list',{tab:'employees'}],['metals','metals.list',{tab:'trades'}]
 ];
 f.account.permissions=[...new Set(['chat.view','chat.edit','assistant.view','communications.view',...pages.map(([route])=>policy.permissionForRoute(route))])];
 f.readResults=new Map(pages.map(([,action])=>[action,{items:[{id:'saved-'+action}]}]));
 function routes(tab){for(const id of [...pages.map(([id])=>id),'assistant','server-admin'])tab.register(id);}
 async function open(tab,id){const n=tab.mounted.length;tab.root.showPage(id);await until(()=>tab.mounted.length>n);return tab.mounted.at(-1);}
 const online=f.tab();routes(online);await online.cloud.ready;await login(online.cloud);await until(()=>online.mounted.length);
 for(const [route,action,params] of pages){
  const value=await (await open(online,route)).request(action,params);assert.equal(value._sync.source,'server');
 }
 const saved=f.tab({online:false,query:''});routes(saved);await saved.cloud.ready;await until(()=>saved.mounted.length);
 for(const [route,action,params] of pages){
  const value=await (await open(saved,route)).request(action,params);assert.equal(value._sync.stale,true);
  assert.deepEqual(value.items,[{id:'saved-'+action}]);
 }
 const files=await open(saved,'files');
 await assert.rejects(files.request('files.list',{query:'never viewed'}),{code:'OFFLINE_NOT_CACHED'});
 for(const [id,caption] of [['assistant','This section needs internet access.'],['server-admin','Your account does not have permission']]){
  const mounts=saved.mounted.length;saved.root.showPage(id);
  const body=saved.surfaces.get(id).body;await until(()=>body.children[0]?.children[0]?.textContent);
  assert(body.children[0].children[0].textContent.startsWith(caption));assert.equal(body.children[0].children.length,1);
  assert.equal(saved.mounted.length,mounts);assert.equal(saved.cloud.getSnapshot().currentAccount.id,f.account.id);
 }
 assert.deepEqual(saved.calls,[]);
});

for(const role of ['sales','owner'])test('page update and new offline tab restore only signed '+role+' copies and keep the outbox until live recovery',async()=>{
  const f=await company(role),first=f.tab();await first.cloud.ready;await login(first.cloud);
  assert.equal(f.signerCalls,1);assert.equal(first.cloud.canResumeAfterReload(),true);await until(()=>first.mounted.length);
  const page=await first.mounted.at(-1).request('chat.rooms');assert.equal(page._sync.source,'server');
  const cold=f.tab({online:false,query:''});await cold.cloud.ready;await until(()=>cold.mounted.length);
  assert.equal(cold.cloud.canResumeAfterReload(),true);const state=cold.cloud.getSnapshot(),api=cold.mounted.at(-1);
  assert.equal(state.authenticated,false);assert.equal(state.offlineVerified,true);assert.equal(state.role,role);assert.equal(state.sessionVersion,4);
  assert.equal(state.userId,f.account.id);assert.equal(state.workspaceId,f.workspace);assert(state.grantSeal);assert(state.offlineExpiresAt>f.clock);
  assert.equal(cold.cloud.cacheName(),first.cloud.cacheName());assert.equal(api.can('server.view'),false);
  assert.deepEqual(cold.calls,[]);assert.equal((await api.request('chat.rooms')).rooms[0].name,'Saved room');
  await assert.rejects(cold.cloud.request('accounts.create',{}),{code:'NETWORK'});
  const id=randomUUID(),queued=await api.request('chat.send',{roomId:f.room,requestId:id,text:'Draft'});
  assert.equal(queued.queued,true);assert.deepEqual(f.posted,[]);
  const update=f.tab({online:false,query:''});await update.cloud.ready;await until(()=>update.mounted.length);
  assert.equal((await update.mounted.at(-1).listOutbox())[0].requestId,id);assert.equal(update.cloud.getSnapshot().sessionVersion,4);
  update.root.navigator.onLine=true;await update.fire('online');await until(()=>update.mounted.at(-1)?.getSession().authenticated);
  await update.mounted.at(-1).syncNow();assert.deepEqual(f.posted,[id]);
  await update.cloud.signOut();assert.equal(cold.cloud.getSnapshot().currentAccount,null);
  const locked=f.tab({online:false});await locked.cloud.ready;assert.equal(locked.cloud.getSnapshot().currentAccount,null);
});

test('server 503 permits signed reopen, true denials take precedence, and hints, storage copies or another tag never authorize a cold device',async()=>{
  const f=await company(),first=f.tab();
  await login(first.cloud,false);assert.equal(f.signerCalls,0);assert.equal(first.cloud.canResumeAfterReload(),false);
  assert.equal((await f.tab({online:false}).cloud.ready).currentAccount,null);
  await login(first.cloud);assert.equal(f.signerCalls,1);
  const member=[...f.storage.keys()].find(k=>k.startsWith('wf_wow_member_v1')),row=JSON.parse(f.storage.get(member));
  for(const patch of [{role:'manager'},{cloudVersion:5},{tag:randomUUID()},{userId:randomUUID()}]){
    const storage=new Map(f.storage);storage.set(member,JSON.stringify({...row,...patch}));
    const bad=f.tab({online:false,storage});await bad.cloud.ready;assert.equal(bad.cloud.getSnapshot().currentAccount,null);
  }
  const other=f.tab({online:false,disk:new IDBFactory()});await other.cloud.ready;assert.equal(other.cloud.getSnapshot().currentAccount,null);
  for(const failure of ['network',{code:'SERVICE_UNAVAILABLE',status:503},{code:'RATE_LIMITED',status:429}]){
    f.failure=failure;const down=f.tab();await down.cloud.ready;assert.equal(down.cloud.getSnapshot().offlineVerified,true);assert.equal(down.cloud.getSnapshot().authenticated,false);
  }
  f.failure={code:'SESSION_REVOKED',status:401};const denied=f.tab();await denied.cloud.ready;
  assert.equal(denied.cloud.getSnapshot().currentAccount,null);assert(!f.storage.has(member));
  assert.equal(first.cloud.getSnapshot().authenticated,false);
});

test('signed employee deadline uses the server idle and absolute clocks even if the local continuation clocks are edited',async()=>{
  const f=await company();f.started=f.clock-8*3600000+90000;f.active=f.clock-29*60000;
  const first=f.tab();await login(first.cloud);const cold=f.tab({online:false});await cold.cloud.ready;
  const state=cold.cloud.getSnapshot();assert.equal(state.offlineVerified,true);assert(state.offlineExpiresAt<=f.clock+60000);
  const key=[...f.storage.keys()].find(k=>k.startsWith('wf_wow_member_v1'));
  f.clock+=61000;const row=JSON.parse(f.storage.get(key));f.storage.set(key,JSON.stringify({...row,active:f.clock,started:f.clock}));
  assert.equal(cold.cloud.getSnapshot().currentAccount,null);
  const replay=f.tab({online:false});await replay.cloud.ready;assert.equal(replay.cloud.getSnapshot().currentAccount,null);
});

test('offline grant expiry locks saved content but retains the refresh credential and draft for the same verified member',async()=>{
  const f=await company();f.active=f.clock-29*60000;
  const live=f.tab();await login(live.cloud);await until(()=>live.mounted.length);
  await live.mounted.at(-1).request('chat.rooms');
  const cold=f.tab({online:false,query:''});await cold.cloud.ready;await until(()=>cold.mounted.length);
  const id=randomUUID();assert.equal((await cold.mounted.at(-1).request('chat.send',{roomId:f.room,requestId:id,text:'Private draft'})).queued,true);
  f.clock+=61000;assert.equal(cold.cloud.getSnapshot().currentAccount,null);
  const waiting=f.tab({online:false,query:''});await waiting.cloud.ready;assert.equal(waiting.cloud.getSnapshot().currentAccount,null);assert.deepEqual(f.posted,[]);
  f.active=f.started=f.clock;waiting.root.navigator.onLine=true;await waiting.fire('online');await until(()=>waiting.mounted.at(-1)?.getSession().authenticated);
  await waiting.mounted.at(-1).syncNow();assert.deepEqual(f.posted,[id]);assert.equal(waiting.cloud.getSnapshot().resumedDevice,true);
});

test('gateway outages preserve cold saved access and its queued draft until a live refresh succeeds',async()=>{
  const f=await company(),first=f.tab();await login(first.cloud);await until(()=>first.mounted.length);
  await first.mounted.at(-1).request('chat.rooms');
  f.failure={html:'<h1>Bad gateway</h1>',status:502};
  const cold=f.tab();await cold.cloud.ready;assert.equal(cold.cloud.getSnapshot().offlineVerified,true);
  await until(()=>cold.mounted.length);
  const api=cold.mounted.at(-1),requestId=randomUUID();
  await api.request('chat.send',{roomId:f.room,requestId,text:'Saved through outage'});
  for(const status of [503,504]){
    f.failure={html:'<h1>Temporarily unavailable</h1>',status};
    await cold.cloud.refresh();
    assert.equal(cold.cloud.getSnapshot().offlineVerified,true);
    assert.equal((await api.listOutbox())[0].requestId,requestId);
    assert.deepEqual(f.posted,[]);
  }
  f.failure=null;await cold.cloud.refresh();await until(()=>cold.mounted.at(-1)?.getSession().authenticated);
  await cold.mounted.at(-1).syncNow();assert.deepEqual(f.posted,[requestId]);
});

test('an invalid successful refresh body cannot authorize cold saved access',async()=>{
  const f=await company(),first=f.tab();await login(first.cloud);
  f.failure={html:'<h1>Unexpected response</h1>',status:200};
  const cold=f.tab();await cold.cloud.ready;const state=cold.cloud.getSnapshot();
  assert.equal(state.currentAccount,null);assert.equal(state.lastError,'INVALID_RESPONSE');
});

test('an offline poll keeps its encrypted question and nonce across reopening and waits for the live chat sender',async()=>{
  const f=await company(),first=f.tab();await login(first.cloud);await until(()=>first.mounted.length);
  await first.mounted.at(-1).request('chat.rooms');
  const cold=f.tab({online:false});await cold.cloud.ready;await until(()=>cold.mounted.length);
  const payload={roomId:f.room,requestId:randomUUID(),text:'Ship tomorrow?',poll:true};
  assert.equal((await cold.mounted.at(-1).request('chat.send',payload)).queued,true);
  const reopened=f.tab({online:false});await reopened.cloud.ready;await until(()=>reopened.mounted.length);
  const api=reopened.mounted.at(-1),[row]=await api.listOutbox();
  assert.equal(row.poll,true);assert.equal(row.requestId,payload.requestId);assert.equal(row.text,undefined);
  assert.equal((await api.getDraft(row.queueId)).payload.text,payload.text);assert.deepEqual(f.posted,[]);
  await assert.rejects(api.request('chat.pollVote',{roomId:f.room,messageId:'1',choice:'yes',revision:0}),{code:'NETWORK'});
  reopened.root.navigator.onLine=true;await reopened.fire('online');await until(()=>reopened.mounted.at(-1)?.getSession().authenticated);
  await reopened.mounted.at(-1).syncNow();
  assert.deepEqual(f.posted,[payload.requestId]);assert.equal(f.lastSent.poll,true);assert.equal(f.lastSent.text,payload.text);
});


test('a separate device signing in to its own account leaves this employee signed in after access-token expiry and a network failure',async()=>{
  const f=await company(),first=f.tab();await login(first.cloud);
  const original=f.account;
  f.account={...original,id:randomUUID(),role:'custom',permissions:['files.view']};
  const separate=f.tab({storage:new Map(),disk:new IDBFactory()});await login(separate.cloud);
  assert.equal(separate.cloud.getSnapshot().userId,f.account.id);
  assert.equal(first.cloud.getSnapshot().userId,original.id);
  await separate.cloud.signOut();f.account=original;
  f.clock+=65000;f.failure='network';await assert.rejects(first.cloud.refresh(),{code:'NETWORK'});
  assert.equal(first.cloud.getSnapshot().authenticated,true);assert.equal(first.cloud.getSnapshot().userId,original.id);
  assert.equal(first.cloud.canResumeAfterReload(),true);
  f.failure=null;await first.cloud.refresh();assert.equal(first.cloud.getSnapshot().userId,original.id);
});

test('a remembered login without a matching signer keeps live access and postpones automatic offline reload',async()=>{
  const f=await company(),first=f.tab();f.active-=3600000;
  await login(first.cloud);assert.equal(first.cloud.getSnapshot().authenticated,true);
  first.root.navigator.onLine=false;
  assert.equal(first.cloud.canResumeAfterReload(),false);
  const cold=f.tab({online:false});await cold.cloud.ready;assert.equal(cold.cloud.getSnapshot().currentAccount,null);
});

test('a signed call waits for foreground verification before accepting and after an in-flight heartbeat',async()=>{
 const f=await company();f.useGlobalCalls=true;const tab=f.tab();await tab.cloud.ready;await login(tab.cloud);await until(()=>tab.mounted.length);
 const {api}=tab.mounted.at(-1).callUi,access=tab.root.WFAccountAccess,allowed=access.can.bind(access);let pending=null,release;
 const hold=()=>{pending=new Promise(r=>release=r);};
 const verified=()=>{const resolve=release;pending=null;resolve();};
 access.can=key=>!pending&&allowed(key);access.isRevalidating=()=>!!pending;access.whenRevalidated=()=>pending||Promise.resolve();
 const cid=randomUUID();hold();
 const accept=api.request('chat.call.accept',{callId:cid});accept.catch(()=>{});
 await delay();assert(!tab.calls.includes('chat.call.accept'));
 verified();await accept;assert.equal(tab.calls.filter(a=>a==='chat.call.accept').length,1);
 f.beforeAction=action=>{if(action==='chat.call.heartbeat')hold();};
 const heartbeat=api.request('chat.call.heartbeat',{callId:cid});heartbeat.catch(()=>{});await until(()=>!!pending);
 let done=false;heartbeat.then(()=>done=true,()=>done=true);await delay();assert.equal(done,false);
 verified();await heartbeat;
 hold();const denied=api.request('chat.call.status',{callId:cid});denied.catch(()=>{});await delay();
 access.can=()=>false;verified();await assert.rejects(denied,e=>e.status===401);
 assert(!tab.calls.includes('chat.call.status'));assert(!tab.calls.includes('chat.call.leave'));
});

test('a retained page keeps an active call and actual document exit cleans it up',async()=>{
 const f=await company();f.useGlobalCalls=true;f.callActive=true;
 const tab=f.tab();await tab.cloud.ready;await login(tab.cloud);await until(()=>tab.mounted.at(-1)?.callUi);
 await tab.fire('pagehide',{persisted:true});
 assert.equal(f.callDisposed||0,0);
 await tab.fire('pagehide',{persisted:false});
 assert.equal(f.callDisposed,1);
});
