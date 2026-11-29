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
  const snapshot=()=>({workspaceId:f.workspace,identity:{currentAccount:f.account,accounts:[f.account],audit:[],revision:5}});
  const issue=createOfflineGrantActions({rpc:async()=>snapshot(),offlineSessionTimes:async()=>({started_at:new Date(f.started),last_active_at:new Date(f.active)}),
    origins:[origin],endpoint,permissionKeys:policy.permissionKeys,signingKey:jwk,now:()=>f.clock})['offline.memberGrant'];
  f.tab=function({online=true,disk=f.disk,storage=f.storage,query,roleHint=role}={}){
    const calls=[],events=new Map(),mounted=[],localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
    const store=Store.create({indexedDB:disk,crypto:webcrypto,now:()=>f.clock});
    const element=()=>({children:[],dataset:{},classList:{add(){},toggle(){}},append(...n){this.children.push(...n);},
      replaceChildren(...n){this.children=n;},addEventListener(){},setAttribute(){}});
    const doc={visibilityState:'visible',addEventListener(){},querySelector:()=>({id:'page-chat'}),createElement:element,getElementById:()=>element()};
    const root={location:new URL(origin+(query??('?wf-cloud='+(roleHint==='owner'?'owner':'employee')+'&workspace='+f.workspace))),
      localStorage,sessionStorage:{removeItem(){},getItem:()=>null},navigator:{onLine:online,locks:{request:(key,...args)=>args.at(-1)()}},
      crypto:webcrypto,document:doc,WFModuleStore:{create:()=>store},WFOfflineOwnerGrant:Grant,WFAccountPolicy:policy,
      WOW_CLOUD_CONFIG:{enabled:true,endpoint,workspaceId:f.workspace,publishableKey:'public-fixture',offlineGrantPin:pin},
      addEventListener(type,fn){if(!events.has(type))events.set(type,[]);events.get(type).push(fn);},showPage(){},
      WFOperations:{locale:()=>'en',icon:()=>'',register:()=>({body:element(),page:element(),actions:element()})},
      WFModuleTransport:{create:opts=>Transport.create({...opts,now:()=>f.clock,channel:null,isOnline:()=>root.navigator.onLine,
        isVisible:()=>true,setTimeout:()=>1,clearTimeout(){}})},
      fetch:async(url,opts)=>{
        const body=JSON.parse(opts.body);calls.push(body.action);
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
          payload=await issue({actor:{userId:f.account.id,sessionId:f.session},body,request:new Request(endpoint,{headers:{origin}})});
        }else if(body.action==='chat.rooms')payload={rooms:[{id:f.room,name:'Saved room'}]};
        else if(body.action==='chat.send'){f.posted.push(body.requestId);f.lastSent=body;payload={id:randomUUID()};}
        return Response.json({ok:true,...payload});
      }};
    const ctx=vm.createContext({window:root,Date:class extends Date{static now(){return f.clock;}},URL,URLSearchParams,setTimeout,clearTimeout,queueMicrotask});
    vm.runInContext(scripts[0],ctx);
    const cloud=root.WFCloud;
    root.WFAccountAccess={service:cloud,can:key=>policy.can(cloud.getSnapshot().currentAccount,key)};
    vm.runInContext(scripts[1],ctx);
    root.WFModules.register({id:'chat',permission:'chat.view',title:{en:'Chat'},mount({api}){mounted.push(api);return {dispose(){}};}});
    return {cloud,calls,mounted,root,fire:async type=>{for(const fn of events.get(type)||[])await fn({type});}};
  };
  f.room=randomUUID();return f;
}
const login=(c,rememberDevice=true)=>c.signIn({username:'fixture',password:'test-password',rememberDevice});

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
