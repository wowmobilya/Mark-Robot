'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {webcrypto} = require('node:crypto');
const createClient = require('../modules/platform/push/wow-push-client.js');
const installWorker = require('../modules/platform/push/wow-push-sw.js');
const devices = require('../modules/platform/push/wow-push-device.js');

// Serialized IDB read/write fixture. Page and worker share the same committed record.
function storage() {
  let current, tail = Promise.resolve();
  const database = {createObjectStore() {}, transaction() {
    const jobs = [], tx = {objectStore: () => ({
      get() { const req = {}; jobs.push(() => { req.result = structuredClone(current); req.onsuccess(); }); return req; },
      put(value) { jobs.push(() => { current = structuredClone(value); }); }
    })};
    tail = tail.then(() => { while (jobs.length) jobs.shift()(); tx.oncomplete(); }); return tx;
  }};
  return devices.create({open() { const req = {result: database}; queueMicrotask(() => { req.onupgradeneeded(); req.onsuccess(); }); return req; }});
}
const rawKey = Buffer.alloc(65, 2); rawKey[0] = 4;
const publicKey = rawKey.toString('base64url');
const user = {authenticated: true, role: 'owner', userId: 'owner', workspaceId: 'workspace', sessionVersion: 1, mode: 'remote'};
const issuedBinding='72e22abc-430f-4846-9900-283b36a393d1';
const validity=()=>new Date(Date.now()+60000).toISOString();
const cloudIdentity=state=>({...state,currentAccount:state.currentAccount||{id:state.userId,role:state.role,status:'active',permissions:state.permissions||[],sessionVersion:state.sessionVersion}});
const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture(overrides = {}) {
  const store = overrides.store || storage(), calls = [], serviceEvents = {}, subscribers = [], localSubscribers = [], alerts = [];
  let state = {...user, ...overrides.state}, local = overrides.local || {configured: false}, native = null, pause, testFailure = false;
  const Notification = {permission: 'default'};
  const subscription = {endpoint:'https://push.example/device', options: {applicationServerKey: Uint8Array.from(rawKey)},
    toJSON() { return {endpoint: this.endpoint, expirationTime: null, keys: {auth:'secret', p256dh:'recipient-public-key'}}; },
    async unsubscribe() { calls.push('browser.unsubscribe'); native = null; return true; }};
  const registration = {active:{}, pushManager:{async getSubscription() { return native; },
    subscribe(opts) { calls.push('browser.subscribe'); assert.equal(opts.userVisibleOnly, true); assert.deepEqual(Buffer.from(opts.applicationServerKey), rawKey); Notification.permission = 'granted'; native = subscription; return Promise.resolve(native); }},
    async getNotifications() { return alerts; }};
  const cloud = {ready: Promise.resolve(), getSnapshot: () => cloudIdentity(state), subscribe(fn) { subscribers.push(fn); }, async request(action, payload) {
    calls.push({action, payload}); if (action === 'push.config') return {ok: true, publicKey};
    if (action === 'push.subscribe' && pause) await pause;
    if (action === 'push.test' && testFailure) throw Error('UNAVAILABLE');
    if(action==='push.subscribe')return overrides.subscribeResult||{ok:true,subscribed:true,bindingId:issuedBinding,financial:state.role==='owner'};
    if(action==='push.test')return overrides.testResult||{ok:true,queued:true,eventId:'event'};
    return {ok:true};
  }};
  const nav = {userAgent: '', onLine:true, serviceWorker:{ready:Promise.resolve(registration), getRegistration:async () => registration, addEventListener(name, fn) { serviceEvents[name] = fn; }}};
  const doc = {documentElement:{lang:'ar'}, addEventListener() {}};
  const root = {document: doc, navigator: nav, isSecureContext: true, Notification, PushManager: {}, atob, crypto:webcrypto, WFCloud:cloud,
    WFAccountAccess: {ready: Promise.resolve(), can:p=>state.role==='owner'||state.permissions?.includes(p),
      service: {getSnapshot: () => local, subscribe(fn) { localSubscribers.push(fn); }}}, ...overrides.root};
  if (overrides.ios) Object.assign(nav, {userAgent:'iPhone', standalone:false});
  const api = createClient(root, {store, cloud, checkWorker: async () => {}});
  return {api, store, calls, nav, doc, subscription, Notification, alerts, registration, serviceEvents,
    state(next) { state = {...state,...next}; for (const fn of subscribers) fn(state); },
    local(next) { local = next; for (const fn of localSubscribers) fn(next); },
    failTest() { testFailure = true; }, pause(value) { pause = value; }, native(value) { native = value; }};
}

test('the application never prompts during startup; the gesture creates a native subscription and enrolls exactly this owner device', async () => {
  const f = fixture(); await f.api.ready;
  assert.equal(f.api.getSnapshot().status, 'ready'); assert(!f.calls.includes('browser.subscribe'));
  const enabling = f.api.enable(); assert(f.calls.includes('browser.subscribe'), 'browser subscribes on the original click stack'); await enabling;
  const binding = (await f.store.read()).binding, payload = f.calls.find(item => item.action === 'push.subscribe').payload;
  assert.equal(binding.active, true); assert.deepEqual(payload, {deviceId:binding.deviceId, language:'ar', subscription:f.subscription.toJSON()});
  assert.equal(f.api.getSnapshot().status, 'enabled'); assert.equal(f.api.getSnapshot().canTest, true);
  await f.api.test(); assert.deepEqual(f.calls.find(item => item.action === 'push.test').payload, {deviceId:binding.deviceId});
  assert.equal(f.api.getSnapshot().feedback, 'testQueued'); assert.equal(f.api.getSnapshot().entries.length, 0, 'request acceptance is not delivery');
  await f.api.refresh(); assert.equal(f.calls.filter(item => item.action === 'push.subscribe').length, 1);
  f.doc.documentElement.lang = 'tr'; await f.api.refresh(); assert.equal(f.calls.filter(item => item.action === 'push.subscribe').at(-1).payload.language, 'tr');
  assert.equal((await f.store.read()).binding.deviceId, binding.deviceId);
});

test('the Android main-frame push port enrolls only on demand, binds the server-confirmed device, and clears locally on sign-out',async()=>{
  const requests=[];
  const opened=[];
  const callId=webcrypto.randomUUID(),roomId=webcrypto.randomUUID(),eventId=webcrypto.randomUUID();
  const token='fcm-test-:012345678901234567890123456789';
  const native={transport:'fcm',token,endpoint:'https://fcm.googleapis.com/mark-robot/native/'+token};
  let subscription=null,bindingId='',deviceReady=false,deviceOpens=0;
  let notice={kind:'call',eventId,bindingId:issuedBinding,roomId,callId,expiresAtMs:Date.now()+30000};
  const port={postMessage(raw){
    const req=JSON.parse(raw);requests.push(req);
    if(req.action==='register')subscription=native;
    if(req.action==='bind')bindingId=req.bindingId;
    if(req.action==='unregister'){subscription=null;bindingId='';}
    queueMicrotask(()=>port.onmessage({data:JSON.stringify({id:req.id,value:{permission:'granted',subscription,bindingId,notice}})}));
  }};
  const f=fixture({root:{MarkRobotPushPort:port,Notification:undefined,PushManager:undefined,
    WFWorkerDevices:{available:()=>deviceReady,open:()=>deviceOpens++},
    WFModules:{open:(...args)=>opened.push(args)}}});
  await f.api.ready;
  assert.equal(f.api.getSnapshot().status,'ready');
  assert.deepEqual(requests.map(r=>r.action),['status']);
  await f.api.enable();
  assert.deepEqual(requests.map(r=>r.action),['status','register','bind']);
  assert.equal(requests[1].vapid,undefined);
  assert.equal(f.calls.some(c=>c.action==='push.config'),false);
  assert.equal(requests[2].bindingId,issuedBinding);
  assert.equal(f.api.getSnapshot().status,'enabled');
  assert.equal((await f.store.read()).binding.native,true);
  assert.equal(f.api.getSnapshot().nativeRingtone,true);
  assert.deepEqual(f.calls.find(c=>c.action==='push.subscribe').payload.subscription,native);
  await f.api.refresh(); await f.api.test();
  assert.equal(f.calls.filter(c=>c.action==='push.subscribe').length,1);
  assert.equal(await f.api.openNativeEvent(eventId),true);
  assert.deepEqual(opened,[['chat',{roomId,callId}]]);
  notice={...notice,messageRequested:true};
  await f.api.openNativeEvent(eventId);
  assert.deepEqual(opened.pop(),['chat',{roomId,callId}]);
  assert.equal(f.api.takeNativeAnswer(callId,roomId,'video'),false);
  assert.equal(f.api.takeNativeMessage(callId,eventId),false);
  assert.equal(f.api.takeNativeMessage(callId,roomId),true);
  assert.equal(f.api.takeNativeMessage(callId,roomId),false);
  notice={...notice,messageRequested:false,answered:true,media:'video'};
  await f.api.openNativeEvent(eventId);
  assert.equal(f.api.takeNativeAnswer(callId,roomId,'audio'),false);
  assert.equal(f.api.takeNativeAnswer(callId,roomId,'video'),true);
  assert.equal(f.api.takeNativeAnswer(callId,roomId,'video'),false);
  opened.pop();
  const peerId=webcrypto.randomUUID();
  notice={...notice,kind:'notice',activity:'chat',roomId,messageId:'42'};
  await f.api.openNativeEvent(eventId);
  assert.deepEqual(opened.pop(),['chat',{roomId,messageId:'42'}]);
  notice={...notice,activity:'missed',peerId,callback:false};
  await f.api.openNativeEvent(eventId);
  assert.deepEqual(opened.pop(),['chat',{roomId}]);assert.equal(f.api.takeNativeCallback(eventId),null);
  notice.callback=true;await f.api.openNativeEvent(eventId);
  assert.deepEqual(opened.pop(),['chat',{roomId,nativeCallback:eventId}]);
  assert.equal(f.api.takeNativeCallback(webcrypto.randomUUID()),null);
  assert.equal(f.api.takeNativeCallback(eventId),peerId);assert.equal(f.api.takeNativeCallback(eventId),null);
  notice={...notice,activity:'device.request'};
  assert.equal(await f.api.openNativeEvent(eventId),false);
  assert.equal(deviceOpens,0);
  deviceReady=true;
  assert.equal(await f.api.openNativeEvent(eventId),true);
  assert.equal(deviceOpens,1);
  assert.equal(f.calls.some(c=>c.action==='workerDevices.approve'),false);
  notice={...notice,bindingId:webcrypto.randomUUID()};
  assert.equal(await f.api.openNativeEvent(eventId),false);
  notice={...notice,bindingId:issuedBinding,expiresAtMs:Date.now()-1};
  assert.equal(await f.api.openNativeEvent(eventId),false);
  assert.equal(opened.length,1);
  await f.api.beforeSignOut();
  assert.equal((await f.store.read()).binding,null);
  assert.equal(requests.at(-1).action,'unregister');assert.equal(requests.at(-1).endpoint,native.endpoint);
  assert.equal(subscription,null);
});

test('uninstalled iOS, denied browser permission, signed-out accounts and workers without a notification grant cannot subscribe', async () => {
  const ios = fixture({ios:true}); await ios.api.ready; assert.equal(ios.api.getSnapshot().status, 'install');
  const denied = fixture(); denied.Notification.permission = 'denied'; await denied.api.ready; assert.equal(denied.api.getSnapshot().status, 'denied');
  const staff = fixture({state:{role:'sales'}}), signedOut = fixture({state:{authenticated:false}});
  const localStaff = fixture({state:{mode:'local'}, local:{configured:true,currentAccount:{role:'sales'}}});
  for (const f of [ios, denied, staff, signedOut, localStaff]) { await f.api.ready; await f.api.enable(); assert(!f.calls.includes('browser.subscribe')); assert(!f.calls.some(item => item.action === 'push.subscribe')); }
});

test('Android FCM enrollment rejects missing configuration, denied permission and an inconsistent token endpoint',async()=>{
  for(const [settings,expected,enable] of [
    [{permission:'granted',configured:false},'unavailable',false],
    [{permission:'denied',configured:true},'denied',false],
    [{permission:'granted',configured:true},'unavailable',true]
  ]){
    const actions=[];
    const port={postMessage(raw) {
      const request=JSON.parse(raw);actions.push(request.action);
      const value={...settings,subscription:request.action==='register'?{
        transport:'fcm',token:'fcm-012345678901234567890123456789012345',endpoint:'https://wrong.example/device'}:null};
      queueMicrotask(()=>port.onmessage({data:JSON.stringify({id:request.id,value})}));
    }};
    const f=fixture({root:{MarkRobotPushPort:port,PushManager:undefined,Notification:undefined}});
    await f.api.ready;
    if(enable)await f.api.enable();
    assert.equal(f.api.getSnapshot().status,expected);
    assert.equal(actions.includes('bind'),false);
    assert.equal(f.calls.some(c=>c.action==='push.subscribe'),false);
  }
});

test('only a previously opted-in account silently re-enrolls with granted browser permission',async()=>{
  const values=new Map(),localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const first=fixture({root:{localStorage}});await first.api.ready;await first.api.enable();await first.api.beforeSignOut();
  assert.equal((await first.store.read()).binding,null);
  const next=fixture({root:{localStorage}});next.Notification.permission='granted';await next.api.ready;
  assert.equal(next.api.getSnapshot().status,'enabled');
  next.native(null);await next.api.refresh();assert.equal(next.api.getSnapshot().status,'enabled');
  const revoked=fixture({root:{localStorage}});await revoked.api.ready;assert(!revoked.calls.includes('browser.subscribe'));
  const other=fixture({root:{localStorage},state:{workspaceId:'other'}});other.Notification.permission='granted';await other.api.ready;
  assert(!other.calls.includes('browser.subscribe'));
  await next.api.disable();await next.api.refresh();assert.equal(next.api.getSnapshot().status,'ready');
  const off=fixture({root:{localStorage}});off.Notification.permission='granted';await off.api.ready;
  assert(!off.calls.includes('browser.subscribe'));
});

test('sign-out clears the device and dismisses old financial notifications; cold signed-out startup preserves an existing opt-in', async () => {
  const f = fixture(); await f.api.ready; await f.api.enable(); const binding = (await f.store.read()).binding;
  await f.store.receive({...binding,validUntil:validity()}, {eventId:'one',kind:'expense',title:'Private amount'});
  const cold = fixture({store:f.store, state:{authenticated:false}}); await cold.api.ready;
  assert.equal((await f.store.read()).binding.deviceId, binding.deviceId); assert.deepEqual(cold.api.getSnapshot().entries, []);
  let closed = false; f.alerts.push({data:{deviceId:binding.deviceId}, close() { closed = true; }});
  await f.api.beforeSignOut(); assert.equal((await f.store.read()).binding, null); assert.equal((await f.store.read()).entries.length, 0);
  assert(closed); assert(f.calls.includes('browser.unsubscribe')); assert.deepEqual(f.calls.find(item => item.action === 'push.unsubscribe').payload, {deviceId:binding.deviceId, endpoint:f.subscription.endpoint});
});

test('a changed account cannot finish a previous in-flight enrollment or read its history', async () => {
  const f = fixture(); await f.api.ready; let resume; f.pause(new Promise(resolve => { resume = resolve; }));
  const pending = f.api.enable(); await settle(); assert.equal((await f.store.read()).binding.active, false);
  f.state({role:'sales',userId:'employee'}); resume(); await pending; await settle();
  assert.equal((await f.store.read()).binding, null); assert(!f.api.getSnapshot().canTest); assert.deepEqual(f.api.getSnapshot().entries, []);
});

test('an enrolled owner or employee keeps closed-app call delivery through a verified offline reopen and reconnection',async()=>{
  for(const identity of [{role:'owner'}, {role:'sales',userId:'employee',permissions:['chat.view']}]){
    const f=fixture({state:identity});await f.api.ready;await f.api.enable();
    const binding=(await f.store.read()).binding,requests=f.calls.length;
    const offline={authenticated:false,offlineVerified:true,grantSeal:'verified-device-grant',offlineExpiresAt:Date.now()+60000,connection:'offline'};
    f.state(offline);await settle();await f.api.refresh();
    assert.equal((await f.store.read()).binding.deviceId,binding.deviceId);
    assert.equal(f.calls.length,requests,'saved access must not request or unregister anything');
    assert.equal(f.api.getSnapshot().status,'offline');assert.equal(f.api.getSnapshot().canEnable,false);
    assert.equal(f.api.getSnapshot().canTest,false);assert.deepEqual(f.api.getSnapshot().entries,[]);
    const cold=fixture({store:f.store,state:{...identity,...offline}});cold.native(f.subscription);await cold.api.ready;
    assert.equal((await cold.store.read()).binding.deviceId,binding.deviceId);assert.equal(cold.calls.length,0);
    const w=worker(cold.store);
    await w.run('push',{data:{json:()=>({...event,...binding,kind:'call',route:'chat',params:{roomId:'00000000-0000-4000-8000-000000000002',callId:'00000000-0000-4000-8000-000000000003'}})}});
    assert.equal(w.shown[0].actions[0].action,'open-call');assert.equal(w.shown[0].requireInteraction,true);
    f.state({authenticated:true,offlineVerified:false,connection:'online'});await settle();await f.api.refresh();
    assert.equal((await f.store.read()).binding.deviceId,binding.deviceId);assert.equal(f.api.getSnapshot().status,'enabled');
    assert.equal(f.calls.filter(call=>call==='browser.subscribe').length,1);
  }
});

test('unverified, expired, changed and locally mismatched saved sessions cannot retain an enrolled device',async()=>{
  const saved={authenticated:false,offlineVerified:true,grantSeal:'verified-device-grant',offlineExpiresAt:Date.now()+60000};
  for(const change of [{offlineVerified:false},{grantSeal:''},{offlineExpiresAt:1},{userId:'different'},
    {sessionVersion:2},{currentAccount:{id:'owner',role:'owner',status:'disabled',sessionVersion:1}}]){
    const f=fixture();await f.api.ready;await f.api.enable();f.state({...saved,...change});
    await settle();await settle();
    assert.equal((await f.store.read()).binding,null,JSON.stringify(change));assert(f.calls.includes('browser.unsubscribe'));
  }
  const f=fixture();await f.api.ready;await f.api.enable();f.state(saved);await settle();
  f.local({configured:true,currentAccount:{id:'another',role:'sales'}});await settle();await settle();
  assert.equal((await f.store.read()).binding,null);
});

test('explicit sign-out from saved access clears the device without using an offline grant as a server credential',async()=>{
  const f=fixture();await f.api.ready;await f.api.enable();
  f.state({authenticated:false,offlineVerified:true,grantSeal:'verified-device-grant',offlineExpiresAt:Date.now()+60000});await settle();
  const before=f.calls.filter(call=>call.action).length;
  await f.api.beforeSignOut();
  assert.equal((await f.store.read()).binding,null);assert(f.calls.includes('browser.unsubscribe'));
  assert.equal(f.calls.filter(call=>call.action).length,before);
});

test('same-owner native key rotation is re-registered after verified authentication; changed application keys require an explicit reset', async () => {
  const f = fixture(); await f.api.ready; await f.api.enable(); const id = (await f.store.read()).binding.deviceId;
  f.subscription.endpoint += '-renewed'; await f.api.refresh();
  assert.equal((await f.store.read()).binding.deviceId, id); assert.equal((await f.store.read()).binding.endpoint, f.subscription.endpoint);
  f.subscription.options.applicationServerKey = new Uint8Array(65); await f.api.refresh();
  assert.equal(f.api.getSnapshot().status, 'keyChanged'); assert.equal(f.api.getSnapshot().canEnable, false);
  await f.api.disable(); assert.equal((await f.store.read()).binding, null); assert.equal(f.api.getSnapshot().status, 'ready');
});

function worker(store, windows = [],language='en-US') {
  const handlers = {}, shown = [], opened = [], root = {MessageChannel,navigator:{language}, addEventListener(key, fn) { handlers[key] = fn; },
    registration:{scope:'https://wow.test/app/',async showNotification(title, options) { shown.push({title, ...options}); }},
    clients:{async matchAll() { return windows; }, async openWindow(url) { opened.push(url); }}};
  installWorker(root, store);
  return {shown, opened, run(type, data) { let pending; handlers[type]({...data, waitUntil(value) { pending = value; }}); return pending; }};
}
const binding = {workspaceId:'workspace',userId:'owner',deviceId:'device-id',mode:'remote',language:'ar',active:true,sessionVersion:1,bindingId:issuedBinding,financial:true};
const event = {...binding,validUntil:validity(),eventId:'invoice.23.created.1', kind:'proforma', title:'بروفرما جديدة', body:'العميل ١\nالإجمالي ٣٠٠ دولار', timestamp:'2026-11-21T02:00:00Z', url:'https://other.invalid/'};

test('a window answers only its controlling worker with the current verified routing fields',async()=>{
  const f=fixture();await f.api.ready;
  f.nav.serviceWorker.controller=f.registration.active;
  const replies=[],port={postMessage(value){replies.push(value);},close(){}};
  const probe=source=>f.serviceEvents.message({source,ports:[port],data:{type:'wf-push-client-scope',userId:'forged'}});
  probe({});assert.deepEqual(replies,[]);
  const identity={workspaceId:'workspace',userId:'owner',sessionVersion:1,mode:'remote',owner:true};
  probe(f.registration.active);assert.deepEqual(replies.pop(),identity);
  f.state({authenticated:false,offlineVerified:true,grantSeal:'fixture',offlineExpiresAt:Date.now()+60000});
  probe(f.registration.active);assert.deepEqual(replies.pop(),identity);
  f.state({offlineExpiresAt:Date.now()-1});probe(f.registration.active);assert.equal(replies.pop(),null);
  for(const patch of [{id:'other'},{role:'sales'},{sessionVersion:2},{status:'suspended'},{expiresAt:new Date(0).toISOString()}]){
    f.state({authenticated:true,currentAccount:{id:'owner',role:'owner',sessionVersion:1,status:'active',permissions:[],...patch}});
    probe(f.registration.active);assert.equal(replies.pop(),null);
  }
});

test('closed-window pushes save the authorized full body, replace repeated tags and navigate only to the bound workspace', async () => {
  const store = storage(), w = worker(store); assert(await store.replace(null, binding));
  await Promise.all([w.run('push', {data:{json:() => event}}), w.run('push', {data:{json:() => event}})]);
  assert.equal((await store.read()).entries.length, 1); assert.equal(w.shown.length, 2); assert.equal(w.shown[0].tag, w.shown[1].tag);
  assert.equal(w.shown[0].body, event.body); assert.equal(w.shown[1].silent, true); assert.equal(w.shown[0].renotify, false);
  await w.run('notificationclick', {notification:{...w.shown[0],close(){}}});
  assert.deepEqual(w.opened, ['https://wow.test/app/?wf-cloud=owner&workspace=workspace#notifications']); assert.equal((await store.read()).selected, event.eventId);
  const messages = [], tab = {id:'main',url:'https://wow.test/app/?wf-cloud=owner&workspace=workspace#invoices', async focus(){},postMessage(value,ports){
    if(value.type==='wf-push-client-scope'){ports[0].postMessage({...user,owner:true});ports[0].close();}else messages.push(value);
  }};
  const withTab = worker(store, [tab]); await withTab.run('notificationclick', {notification:{...w.shown[0],close(){}}});
  assert.deepEqual(messages, [{type:'wf-push-open',deviceId:binding.deviceId,eventId:event.eventId}]); assert.equal(withTab.opened.length, 0);
});

test('incoming call action opens the bound workspace and leaves media consent to the recipient', async()=>{
  const store=storage(), w=worker(store);await store.replace(null,binding);
  const call={...event,kind:'call',route:'chat',params:{roomId:'00000000-0000-4000-8000-000000000002',callId:'00000000-0000-4000-8000-000000000003'}};
  await w.run('push',{data:{json:()=>call}});
  assert.equal(w.shown[0].actions[0].action,'open-call');assert.equal(w.shown[0].requireInteraction,true);
  await w.run('notificationclick',{action:'open-call',notification:{...w.shown[0],close(){}}});
  assert.equal(new URL(w.opened[0]).hash,'#chat');
  assert.equal(new URL(w.opened[0]).pathname,'/app/chat/');
  assert.equal(new URL(w.opened[0]).searchParams.get('wf-notice'),event.eventId);
});

test('chat notifications prefer the matching standalone chat and never take over admin or another workspace',async()=>{
  const store=storage();await store.replace(null,binding);
  const notice={...event,kind:'call',route:'chat',params:{roomId:'00000000-0000-4000-8000-000000000002',callId:'00000000-0000-4000-8000-000000000003'}};
  const focus=[],messages=[];
  const tab=(id,path,workspace='workspace',focused=false)=>({id,url:'https://wow.test/app/'+path+'?wf-cloud=owner&workspace='+workspace,focused,
    async focus(){focus.push(id);},postMessage(value,ports){
      if(value.type==='wf-push-client-scope'){ports[0].postMessage({...user,owner:true,workspaceId:workspace});ports[0].close();}
      else messages.push([id,value]);
    }});
  const main=tab('main','','workspace',true),chat=tab('chat','chat/index.html'),admin=tab('admin','platform/','workspace',true),other=tab('other','chat/','other',true);
  const w=worker(store,[admin,other,main,chat]);await w.run('push',{data:{json:()=>notice}});
  assert.deepEqual(messages.filter(([,value])=>value.type==='wf-incoming-call').map(([id])=>id).sort(),['chat','main']);
  messages.length=0;
  await w.run('notificationclick',{notification:{...w.shown[0],close(){}}});
  assert.deepEqual(focus,['chat']);assert.equal(messages.length,1);assert.equal(messages[0][0],'chat');assert.equal(messages[0][1].eventId,event.eventId);assert.equal(w.opened.length,0);
  focus.length=0;messages.length=0;
  const mainOnly=worker(store,[admin,other,main]);await mainOnly.run('notificationclick',{notification:{...w.shown[0],close(){}}});
  assert.deepEqual(focus,['main']);assert.equal(mainOnly.opened.length,0);
  const unrelated=worker(store,[admin,other]);await unrelated.run('notificationclick',{notification:{...w.shown[0],close(){}}});
  assert.equal(new URL(unrelated.opened[0]).pathname,'/app/chat/');assert.equal(new URL(unrelated.opened[0]).searchParams.get('workspace'),'workspace');
});

test('incoming OS notification is posted before a suspended app window can delay delivery',async()=>{
  const store=storage();await store.replace(null,binding);
  let openGate,started;
  const blocked=new Promise(resolve=>{openGate=resolve;});
  const enumeration=new Promise(resolve=>{started=resolve;});
  const shown=[],root={navigator:{},registration:{scope:'https://wow.test/app/',async showNotification(title){shown.push(title);}},
    clients:{async matchAll(){started();await blocked;return [];}},
    addEventListener(type,fn){if(type==='push')this.push=fn;}};
  installWorker(root,store);
  const data={...event,kind:'call',route:'chat',params:{roomId:'00000000-0000-4000-8000-000000000002',callId:'00000000-0000-4000-8000-000000000003'}};
  let pending;root.push({data:{json:()=>data},waitUntil(promise){pending=promise;}});
  await enumeration;
  try{assert.deepEqual(shown,[event.title]);}finally{openGate();await pending;}
});

test('business notifications open the main program even when standalone chat is focused',async()=>{
  const store=storage();await store.replace(null,binding);
  const chat={url:'https://wow.test/app/chat/?wf-cloud=owner&workspace=workspace',focused:true,
    async focus(){assert.fail('a business notice must not take over the chat app');},postMessage(){}};
  const w=worker(store,[chat]);await w.run('push',{data:{json:()=>event}});
  await w.run('notificationclick',{notification:{...w.shown[0],close(){}}});
  assert.equal(new URL(w.opened[0]).pathname,'/app/');assert.equal(new URL(w.opened[0]).hash,'#notifications');
});

test('a missed call replaces its ring and opens only the conversation; expired invitations stay quiet',async()=>{
 const store=storage(),w=worker(store);await store.replace(null,binding);
 const params={roomId:'00000000-0000-4000-8000-000000000002',callId:'00000000-0000-4000-8000-000000000003'};
 const incoming={...event,eventId:'ring',kind:'call',route:'chat',params};
 const missed={...incoming,eventId:'missed',kind:'call.missed'};
 await w.run('push',{data:{json:()=>incoming}});await w.run('push',{data:{json:()=>missed}});
 assert.equal(w.shown[0].tag,w.shown[1].tag);assert.equal(w.shown[1].requireInteraction,undefined);assert.equal(w.shown[1].renotify,false);
 await w.run('notificationclick',{notification:{...w.shown[1],close(){}}});
 assert.deepEqual((await store.takeOpen(binding,'missed')).params,{roomId:params.roomId});
 await w.run('push',{data:{json:()=>({...incoming,validUntil:new Date(0).toISOString()})}});
 assert.equal(w.shown[2].silent,true);assert.equal(w.shown[2].vibrate,undefined);
});

test('malformed, unbound, mismatched, or stale payloads display only a generic notification and never persist private data', async () => {
  const store = storage(), w = worker(store); await store.replace(null, binding);
  for (const change of [{deviceId:'old'}, {userId:'old'}, {workspaceId:'old'}, {kind:'unknown'}, {eventId:''},
    {bindingId:undefined},{bindingId:'b20f5773-5c7f-4277-a16e-4157824a53fd'},{sessionVersion:2},{validUntil:new Date(0).toISOString()}]) await w.run('push',{data:{json:()=>({...event,...change})}});
  await w.run('push', {data:{json(){throw Error('INVALID')}}}); await store.replace(binding.deviceId, null); await w.run('push',{data:{json:()=>event}});
  for (const notice of w.shown) { assert.equal(notice.title,'Mark Robot'); assert(!notice.body.includes(event.body)); assert.deepEqual(notice.data,{}); }
  for(const language of ['ar','tr','fr','ru']){
    const localized=worker(store,[],language);await localized.run('push',{});
    const name=language==='ar'?'مارك ربوت':'Mark Robot';
    assert.equal(localized.shown[0].title,name);assert(localized.shown[0].body.includes(name));
  }
  assert.deepEqual((await store.read()).entries, []);
  await w.run('notificationclick', {notification:{...w.shown[0], data:{deviceId:'old',eventId:'old',url:'https://other.invalid/'},close(){}}});
  assert.deepEqual(w.opened, ['https://wow.test/app/#dashboard']);
});

test('device binding writes compare inside one transaction and the local inbox has a finite size', async () => {
  const store = storage(); assert.deepEqual(await Promise.all([store.replace(null,binding), store.replace(null,{...binding,deviceId:'other'})]), [true,false]);
  for (let i = 0; i < 70; i++) await store.receive({...binding,validUntil:validity()},{eventId:'r'+i,kind:'chat'});
  const state = await store.read(); assert.equal(state.entries.length, 60); assert.equal(state.entries[0].eventId,'r69');
  assert.equal(await store.replace('other',null),false); assert.equal((await store.read()).binding.deviceId,binding.deviceId);
});

test('verified worker devices receive generic chat and typed gallery targets and reject finance, operations and forged routes',async()=>{
  const opened=[],f=fixture({state:{role:'sales',userId:'staff',permissions:['chat.view','gallery.view']},
    root:{WFModules:{open:(route,params)=>opened.push({route,params})}}});
  await f.api.ready;await f.api.enable();assert.equal(f.api.getSnapshot().status,'enabled');
  const b=(await f.store.read()).binding;assert.equal(b.financial,false);
  const w=worker(f.store),base={...event,...b},room='3b267e77-85f6-48c1-91e0-fcf96cbb5d2d';
  const deliver=p=>w.run('push',{data:{json:()=>({...base,...p})}});
  for(const p of [{kind:'expense'},{kind:'device.request',route:'worker-devices',params:{}},{kind:'operations',route:'server-admin',params:{}},
    {kind:'chat',route:'https://other.invalid',params:{roomId:room,messageId:'3'}},{kind:'chat',route:'chat',params:{roomId:room,messageId:'99999999999999999999'}}])await deliver(p);
  assert.equal((await f.store.read()).entries.length,0);assert(w.shown.every(n=>n.title==='Mark Robot'));
  const params={roomId:room,messageId:'9223372036854775807'},notice={kind:'chat',title:'Yeni mesaj',body:'Sohbeti açın.',route:'chat',params:{...params,url:'https://other.invalid'},eventId:'chat-1'};
  await deliver(notice);await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
  assert.equal(new URL(w.opened.at(-1)).hash,'#chat');assert.equal(new URL(w.opened.at(-1)).searchParams.get('wf-notice'),'chat-1');
  assert.equal(new URL(w.opened.at(-1)).searchParams.get('wf-cloud'),'employee');
  assert(await f.api.openEntry('chat-1'));assert.deepEqual(opened.pop(),{route:'chat',params});
  for(const id of [7,'7']){
    const eventId='gallery-'+typeof id;await deliver({kind:'stock.updated',route:'gallery',params:{productId:id},eventId});
    assert(await f.api.openEntry(eventId));assert.deepEqual(opened.pop(),{route:'gallery',params:{productId:id}});
  }
  await f.api.test();assert.equal(f.api.getSnapshot().feedback,'testQueued');
});

test('device request selects live owner review, never an approval action from a notification',async()=>{
  let opened=0;
  const f=fixture({root:{WFModules:{open:()=>assert.fail('unexpected module')},
    WFWorkerDevices:{available:()=>true,open:(...args)=>{assert.deepEqual(args,[]);opened++;}}}});
  await f.api.ready;await f.api.enable();
  const binding=(await f.store.read()).binding,w=worker(f.store);
  const base={...event,...binding,kind:'device.request',title:'Device request',body:'Review',route:'worker-devices',
    params:{action:'approve',userId:'ignored'},eventId:'worker-device-1'};
  await w.run('push',{data:{json:()=>base}});
  await w.run('push',{data:{json:()=>base}});
  assert.equal((await f.store.read()).entries.length,1);
  assert.equal(opened,0);
  await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
  assert.equal(new URL(w.opened.at(-1)).searchParams.get('wf-notice'),base.eventId);
  assert(await f.api.openEntry(base.eventId));assert.equal(opened,1);
});

test('task-only worker push opens the authenticated workflow inbox and rejects another tenant or design target',async()=>{
  const opened=[],f=fixture({state:{role:'custom',userId:'worker',permissions:['tasks.view','tasks.edit']},root:{
    WFModules:{open:()=>assert.fail('workflow routing uses its own workspace')},WFFlowWorkspace:{open:tab=>{opened.push(tab);return true;}}}});
  await f.api.ready;assert.equal(f.api.getSnapshot().status,'ready');await f.api.enable();const binding=(await f.store.read()).binding;
  const w=worker(f.store),base={...event,...binding,kind:'workflow.task',title:'New task',body:'Open your workflow inbox.',route:'workflows',params:{tab:'inbox'},eventId:'workflow-1'};
  await w.run('push',{data:{json:()=>({...base,workspaceId:'another-company'})}});
  await w.run('push',{data:{json:()=>({...base,params:{tab:'design'}})}});assert.equal((await f.store.read()).entries.length,0);
  await w.run('push',{data:{json:()=>base}});await w.run('push',{data:{json:()=>base}});assert.equal((await f.store.read()).entries.length,1);
  await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
  const address=new URL(w.opened.at(-1));assert.equal(address.hash,'#workflows');assert.equal(address.searchParams.get('workspace'),binding.workspaceId);
  assert(await f.api.openEntry('workflow-1'));assert.deepEqual(opened,['inbox']);
});

test('a generic success response never confirms device enrollment or test delivery',async()=>{
  const failed=fixture({subscribeResult:{ok:true}});await failed.api.ready;await failed.api.enable();
  assert.equal(failed.api.getSnapshot().canTest,false);assert.equal((await failed.store.read()).binding.active,false);
  const other=fixture({testResult:{ok:true}});await other.api.ready;await other.api.enable();await other.api.test();
  assert.equal(other.api.getSnapshot().feedback,'failed');assert.equal(other.api.getSnapshot().entries.length,0);
});
test('support push click opens only the protected member inbox or fixed founder app',async()=>{
 const opened=[],f=fixture({root:{WFModules:{open(){}},WFPlatformSupport:{open:()=>opened.push('member')},
   location:{href:'https://wow.test/app/index.html',assign:url=>opened.push(url)}}});
 await f.api.ready;await f.api.enable();
 const b=(await f.store.read()).binding,w=worker(f.store);
 for(const [kind,route] of [['support.reply','member-support'],['support.ticket','founder-support']]){
   const entry={...event,...b,eventId:kind,kind,route,params:{url:'https://other.invalid/',caseId:'private'},title:'WOW Support',body:'New message'};
   await w.run('push',{data:{json:()=>entry}});
   assert.equal(w.shown.at(-1).body,entry.body);
   await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
   assert.equal(new URL(w.opened.at(-1)).searchParams.get('wf-notice'),kind);
   assert(await f.api.openEntry(kind));
 }
 assert.deepEqual(opened,['member','https://wow.test/app/platform/#support']);
});
test('both protected admin notifications from the chat launcher use the installation root',async()=>{
 const opened=[],company=webcrypto.randomUUID(),origin='https://markrobot.wowfurniture.com.tr';
 for(const chat of ['/chat/','/chat/index.html']){
  const f=fixture({root:{WFModules:{open(){}},location:{href:origin+chat,assign:url=>opened.push(url)}}});
  await f.api.ready;await f.api.enable();
  const binding=(await f.store.read()).binding,w=worker(f.store);
  for(const [kind,route,params] of [['support.ticket','founder-support',{}],['owner.approval','owner-approval',{workspaceId:company}]]){
   const entry={...event,...binding,eventId:kind,kind,route,params};
   await w.run('push',{data:{json:()=>entry}});
   await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
   assert(await f.api.openEntry(kind));
  }
 }
 assert.deepEqual(opened,[origin+'/platform/#support',origin+'/platform/#company/'+company+'/activation',origin+'/platform/#support',origin+'/platform/#company/'+company+'/activation']);
});
test('an earlier notification response cannot discard a newer address selection',async()=>{
 let load,start,finish;
 const begun=new Promise(resolve=>{start=resolve;}),pending=new Promise(resolve=>{finish=resolve;});
 const location={href:'https://wow.test/chat/'},history={state:{},replaceState(_,ignored,value){location.href=value;}};
 const f=fixture({root:{location,history,WFModules:{open(){}},WFPlatformSupport:{open(){start();return pending;}},
   addEventListener(type,fn){if(type==='load')load=fn;}}});
 await f.api.ready;await f.api.enable();
 const binding=(await f.store.read()).binding,w=worker(f.store);
 const entry={...event,...binding,eventId:'first',kind:'support.reply',route:'member-support',params:{}};
 await w.run('push',{data:{json:()=>entry}});await w.run('notificationclick',{notification:{...w.shown.at(-1),close(){}}});
 location.href='https://wow.test/chat/?wf-notice=first';
 load();await begun;location.href='https://wow.test/chat/?wf-notice=second#chat';
 finish();await settle();await settle();
 assert.equal(location.href,'https://wow.test/chat/?wf-notice=second#chat');
});

test('new Android host auto-enrolls once after system consent and retains explicit account opt-out', async()=>{
  const store=new Map(), localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const token='fcm-test-:012345678901234567890123456789';
  const native={transport:'fcm',token,endpoint:'https://fcm.googleapis.com/mark-robot/native/'+token};
  let subscription=null,bindingId='',permission='denied',registers=0;
  const port={postMessage(raw){
    const req=JSON.parse(raw);
    if(req.action==='register'){registers++;subscription=native;}
    if(req.action==='bind')bindingId=req.bindingId;
    if(req.action==='unregister'){subscription=null;bindingId='';}
    queueMicrotask(()=>port.onmessage({data:JSON.stringify({id:req.id,value:{permission,autoEnroll:true,subscription,bindingId}})}));
  }};
  const f=fixture({root:{MarkRobotPushPort:port,localStorage}});
  await f.api.ready;assert.equal(registers,0);
  permission='granted';await f.api.refresh();assert.equal(f.api.getSnapshot().status,'enabled');
  await f.api.refresh();assert.equal(registers,1);assert.equal(f.calls.filter(x=>x.action==='push.subscribe').length,1);
  permission='denied';await f.api.refresh();assert.equal(bindingId,'');
  permission='granted';await f.api.refresh();assert.equal(registers,2);
  await f.api.disable();await f.api.refresh();assert.equal(registers,2);
  assert.equal(f.api.getSnapshot().status,'ready');
});

test('Management enrollment requires the active remote owner and explicit management access', async()=>{
  for(const state of [{},{allowedApps:[]},{allowedApps:['management'],mode:'local'},
    {allowedApps:['management'],offlineVerified:true},{allowedApps:['management'],role:'sales',permissions:['chat.view']}]){
    const f=fixture({state,root:{WFAndroidEdition:{management:true}}});
    await f.api.ready;
    assert.equal(f.api.getSnapshot().status,'account');
    assert.equal(f.calls.some(x=>x.action==='push.subscribe'),false);
  }
  const f=fixture({state:{allowedApps:['management']},root:{WFAndroidEdition:{management:true}}});
  await f.api.ready;
  assert.equal(f.api.getSnapshot().status,'ready');
  await f.api.enable();assert((await f.store.read()).binding.active);
  f.state({allowedApps:[]});await settle();await settle();
  assert.equal(f.api.getSnapshot().status,'account');
  assert(!(await f.store.read()).binding?.active);
});
