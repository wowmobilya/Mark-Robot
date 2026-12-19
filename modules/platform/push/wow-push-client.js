/* Account-bound Web Push. The browser creates its native subscription only from the device button. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.WFPush = factory(root);
})(typeof window === 'object' ? window : globalThis, function createPush(root, options) {
  'use strict';
  options = options || {};
  const cloud = options.cloud || root.WFCloud, access = root.WFAccountAccess;
  const store = options.store || root.WFPushDevice.create(root.indexedDB);
  const nav = root.navigator, doc = root.document, listeners = new Set();
  // Android exposes this origin-scoped port only to the production page. The
  // existing authenticated cloud session owns all server requests and tokens.
  const nativePort = root.top===root.self ? root.MarkRobotPushPort : null;
  const management=root.WFAndroidEdition?.management===true;
  const hiddenActivity=kind=>callsBlocked&&/^call(?:\.|$)/.test(kind)||management&&/^(?:chat|mention|missed)(?:\.|$)/.test(kind);
  const callsBlocked = root.WFAndroidEdition?.management===true || ['accounting','showroom'].includes(root.WFBusinessApp);
  const nativeReplies = new Map();
  let nativeRequest = 0;
  if (nativePort) nativePort.onmessage = ({data}) => {
    let reply;
    try { reply = JSON.parse(data); } catch { return; }
    const pending = nativeReplies.get(reply?.id);
    if (pending) reply.error ? pending.reject(problem(reply.error)) : pending.resolve(reply.value);
  };
  async function nativeCall(action, fields = {}) {
    const id = String(++nativeRequest);
    try {
      return await withTimeout(new Promise((resolve,reject)=>{
        nativeReplies.set(id,{resolve,reject});
        nativePort.postMessage(JSON.stringify({...fields,action,id}));
      }),4000,'PUSH_NATIVE_UNAVAILABLE');
    } finally { nativeReplies.delete(id); }
  }
  let scopeKey, generation = 0, prepared = null, verified = '', busy = false, started = false, refreshPending = false;
  let previousAccount = null, flight = null, status = 'checking', feedback = '', device = {binding: null, entries: [], selected: ''};
  const locale = () => { const value = doc.documentElement.lang?.toLowerCase().split(/[-_]/)[0]; return ['ar','en','tr','fr','ru'].includes(value) ? value : 'ar'; };
  const localState = () => access?.service?.getSnapshot?.();
  function scopedIdentity(state) {
    const account=state?.currentAccount;
    if (!state?.workspaceId || !state.userId || account?.id!==state.userId || !['local','remote'].includes(state.mode) ||
      !Number.isSafeInteger(state.sessionVersion)||state.sessionVersion<1||account?.expiresAt&&!(Date.parse(account.expiresAt)>Date.now())||
      account.status!=='active' || account.sessionVersion!==state.sessionVersion || account.role!==state.role) return null;
    const remote=state.mode==='remote', financial=account.role==='owner', local=localState();
    if (root.WFAndroidEdition?.management===true && (!remote || !financial || !state.authenticated ||
        state.offlineVerified || !Array.isArray(state.allowedApps) || !state.allowedApps.includes('management'))) return null;
    if (!financial && (!remote || !['chat.view','gallery.view','orders.view','myorders.view','tasks.view'].some(p=>account.permissions?.includes(p)))) return null;
    if (local?.configured && (remote ? local.currentAccount?.id!==account.id : local.currentAccount?.role!=='owner')) return null;
    return {workspaceId:state.workspaceId,userId:account.id,sessionVersion:account.sessionVersion,mode:remote?'remote':'local',owner:financial};
  }
  function accountIdentity() {
    const state=cloud?.getSnapshot();
    return state?.authenticated ? scopedIdentity(state) : null;
  }
  // A grant verified by WFCloud can retain an existing native subscription.
  // It never authorizes enrollment, provider requests or notification history.
  function savedIdentity() {
    const state=cloud?.getSnapshot(),expires=Number(state?.offlineExpiresAt);
    if(state?.authenticated||state?.mode!=='remote'||state?.offlineVerified!==true||
      typeof state.grantSeal!=='string'||!state.grantSeal||!Number.isFinite(expires)||expires<=Date.now())return null;
    return scopedIdentity(state);
  }
  const same = (left, right) => !!left && !!right && left.workspaceId === right.workspaceId && left.userId === right.userId && left.sessionVersion === right.sessionVersion;
  const preferenceKey=identity=>'wow.push.enabled:'+identity.workspaceId+':'+identity.userId;
  function remembers(identity){try{return root.localStorage?.getItem(preferenceKey(identity))==='1';}catch{return false;}}
  function remember(identity,on){try{if(on)root.localStorage?.setItem(preferenceKey(identity),'1');else root.localStorage?.setItem(preferenceKey(identity),'0');}catch{}}
  const blank = () => ({binding: null, entries: [], selected: ''});
  function snapshot() {
    const current = accountIdentity(), saved=current?null:savedIdentity(), mine = same(current, device.binding);
    return {status: current ? status : saved ? 'offline' : 'account', nativeRingtone:!!(nativePort && mine && device.binding?.native && device.binding.active), busy, feedback: current ? feedback : '', bound: !!mine,owner:(current||saved)?.owner===true,
      entries: mine && device.binding.active ? device.entries.filter(row=>!hiddenActivity(row.kind)).map(row => ({...row})) : [], selected: mine ? device.selected : '',
      canEnable: !!current && status === 'ready' && !busy, canDisable: !!current && (mine || status === 'keyChanged') && !busy,
      canTest: !!current && mine && status === 'enabled' && !busy};
  }
  function emit() { const value = snapshot();
    const count=value.entries.filter(entry=>!entry.read).length;
    Promise.resolve(count?nav.setAppBadge?.(count):nav.clearAppBadge?.()).catch(()=>{}); for (const listener of listeners) { try { listener(value); } catch (_) {} } }
  function problem(code) { return Object.assign(Error(code), {code}); }
  function supported() {
    const ios = /iP(?:hone|ad|od)/i.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
    if (ios && !nav.standalone && !root.matchMedia?.('(display-mode: standalone)').matches && !root.matchMedia?.('(display-mode: fullscreen)').matches) return 'install';
    if (root.isSecureContext === false || !root.Notification || !nav.serviceWorker || !root.PushManager || !root.indexedDB && !options.store) return 'unsupported';
    if (root.Notification.permission === 'denied') return 'denied';
    return '';
  }
  function keyBytes(input) {
    if (typeof input !== 'string' || !/^[A-Za-z0-9_-]{87}=?$/.test(input)) throw problem('PUSH_KEY');
    const bytes = Uint8Array.from(root.atob(input.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
    if (bytes.length !== 65 || bytes[0] !== 4) throw problem('PUSH_KEY');
    return bytes;
  }
  function matchesKey(subscription, key) {
    const raw = subscription?.options?.applicationServerKey;
    if (!raw) return true;
    const existing = new Uint8Array(raw);
    return existing.length === key.length && existing.every((byte, index) => byte === key[index]);
  }
  function withTimeout(promise, ms, errorCode) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(problem(errorCode)), ms); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }
  async function checkWorker(registration) {
    if (!registration?.active || !registration.pushManager) throw problem('PUSH_WORKER');
    if (options.checkWorker) return options.checkWorker(registration);
    const channel = new root.MessageChannel();
    try {
      await withTimeout(new Promise((resolve, reject) => {
        channel.port1.onmessage = event => event.data?.version === 2 ? resolve() : reject(problem('PUSH_WORKER'));
        registration.active.postMessage({type: 'wf-push-probe'}, [channel.port2]);
      }), 2500, 'PUSH_WORKER');
    } finally { channel.port1.close(); }
  }
  function errorStatus(error) {
    if (root.Notification?.permission === 'denied') return 'denied';
    if (error?.code === 'PUSH_WORKER') return 'updating';
    if (error?.code === 'NETWORK' || nav.onLine === false) return 'offline';
    if (error?.code === 'PUSH_KEY' || /PUSH_(?:UNCONFIGURED|NOT_CONFIGURED|NATIVE_UNAVAILABLE|UNAVAILABLE)/.test(error?.code || '')) return 'unavailable';
    if (error?.name === 'NotAllowedError') return 'ready';
    return 'error';
  }
  function guard(run, identity) { if (run !== generation || !same(identity, accountIdentity())) throw problem('PUSH_ACCOUNT_CHANGED'); }
  function registrationPayload(binding, subscription) {
    return {deviceId: binding.deviceId, language: binding.language, subscription: subscription.toJSON()};
  }
  function enrolled(result,identity) {
    if (result?.subscribed!==true || typeof result.bindingId!=='string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(result.bindingId) ||
      result.financial!==identity.owner) throw problem('PUSH_REGISTRATION_UNCONFIRMED');
    return {bindingId:result.bindingId,financial:result.financial,active:true};
  }
  async function loadDevice() { device = await store.read(); }

  // Clear local preview data first. Delayed or offline provider unregistration then cannot reveal old amounts.
  async function detach(binding, authenticated, knownRegistration) {
    if (!binding || !await store.replace(binding.deviceId, null,binding.bindingId||null)) return;
    if (device.binding?.deviceId === binding.deviceId) device = blank();
    verified = ''; emit();
    const remote = authenticated ? cloud.request('push.unsubscribe', {endpoint: binding.endpoint, deviceId: binding.deviceId}) : Promise.resolve();
    if (nativePort && binding.native === true) {
      await withTimeout(Promise.allSettled([nativeCall('unregister',{endpoint:binding.endpoint,bindingId:binding.bindingId||''}),remote]),4000,'PUSH_UNLINK_PENDING').catch(()=>{});
      return;
    }
    const browser = (async () => {
      const registration = knownRegistration || await nav.serviceWorker?.getRegistration?.();
      if (!registration) return;
      const notices = await registration.getNotifications?.() || [];
      for (const notice of notices) if (notice.data?.deviceId === binding.deviceId) notice.close();
      const subscription = await registration.pushManager?.getSubscription();
      if (subscription?.endpoint === binding.endpoint) await subscription.unsubscribe();
    })();
    await withTimeout(Promise.allSettled([remote, browser]), 3000, 'PUSH_UNLINK_PENDING').catch(() => {});
  }
  async function prepare(run, identity) {
    if (!root.indexedDB && !options.store) { status = 'unsupported'; return; }
    await loadDevice(); guard(run, identity);
    if (device.binding && !same(device.binding, identity)) {
      await detach(device.binding, false); guard(run, identity); await loadDevice(); guard(run, identity);
    }
    if (nativePort) {
      const current=await nativeCall('status');
      guard(run,identity);
      const binding=device.binding;
      // A cleared WebView profile may no longer own the native binding. Drop its
      // ability to show old account alerts before enrolling a new account.
      if(current.bindingId && current.subscription &&
          (!binding?.native || current.bindingId!==binding.bindingId)) {
        await nativeCall('unregister',{endpoint:current.subscription.endpoint,bindingId:current.bindingId});
        guard(run,identity); current.subscription=null;verified='';
      }
      if (current.permission !== 'granted') {
        if (binding) await detach(binding,nav.onLine!==false);
        guard(run,identity);status='denied';return;
      }
      if (nav.onLine === false) { status = 'offline'; return; }
      if(current.configured===false){status='unavailable';return;}
      if(binding?.active && !current.bindingId)verified='';
      prepared={identity,native:true,bindingId:binding?.deviceId||null};
      if (!binding?.native || !current.subscription) {
        let optedOut=false;
        try { optedOut=root.localStorage?.getItem(preferenceKey(identity))==='0'; } catch { optedOut=true; }
        if (current.autoEnroll===true && !optedOut) {
          if (current.subscription) await registerNative(current.subscription,prepared,identity,run);
          else await acquireNative(prepared,identity,run);
          return;
        }
        status='ready'; return;
      }
      await registerNative(current.subscription,prepared,identity,run);return;
    }
    const availability = supported();
    if (availability) {
      if (availability === 'denied' && device.binding) await detach(device.binding, true);
      guard(run, identity); status = availability; return;
    }
    if (nav.onLine === false) { status = 'offline'; return; }
    const [config, registration] = await Promise.all([cloud.request('push.config'), withTimeout(nav.serviceWorker.ready, 8000, 'PUSH_WORKER')]);
    guard(run, identity);
    const key = keyBytes(config.publicKey);
    await checkWorker(registration);
    let subscription = await registration.pushManager.getSubscription(); guard(run, identity);
    const binding = device.binding;
    prepared = {identity, key, registration, bindingId: binding?.deviceId || null};
    if (subscription && !matchesKey(subscription, key)) { status = 'keyChanged'; return; }
    if(root.Notification.permission==='granted'&&(!subscription||!binding)&&(binding?.active||remembers(identity))){
      subscription=subscription||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});guard(run,identity);
      await register(subscription,prepared,identity,run);return;
    }
    if (!binding || !subscription || root.Notification.permission !== 'granted') { status = 'ready'; return; }
    const language = locale(), fingerprint = JSON.stringify([binding.deviceId, subscription.toJSON(), language]);
    if (verified !== fingerprint || !binding.active) {
      const next = {...binding, mode: identity.mode, language, endpoint: subscription.endpoint, active: true};
      const result=await cloud.request('push.subscribe', registrationPayload(next, subscription)); guard(run, identity);
      if (!await store.replace(binding.deviceId, {...next,...enrolled(result,identity)},binding.bindingId||null)) throw problem('PUSH_BINDING_CHANGED');
      guard(run, identity); verified = fingerprint; await loadDevice(); guard(run, identity);
    }
    remember(identity,true);status = 'enabled';
  }
  function refresh() {
    if (!started) return Promise.resolve();
    if (busy) { refreshPending = true; return Promise.resolve(); }
    if (flight) return flight;
    const identity = accountIdentity(), saved=identity?null:savedIdentity();
    if (!identity) {
      status = saved?'offline':'account'; prepared = null; emit();
      if(!saved)return Promise.resolve();
      const run=++generation;
      const operation=store.read().then(async value=>{
        if(run!==generation||!same(saved,savedIdentity()))return;
        if(value.binding&&!same(value.binding,saved))await detach(value.binding,false);
      }).catch(()=>{}).finally(()=>{if(flight===operation)flight=null;emit();});
      flight=operation;return operation;
    }
    const run = ++generation;
    status = 'checking'; prepared = null; emit();
    const operation = prepare(run, identity).catch(error => {
      if (run === generation) status = errorStatus(error);
    }).finally(() => { if (flight === operation) flight = null; emit(); if(run===generation) openFromAddress().catch(()=>{}); });
    flight = operation; return operation;
  }
  function sessionChanged() {
    if (!started) return;
    const identity = accountIdentity(), retained=identity||savedIdentity(), state = cloud?.getSnapshot(), local = localState();
    const otherAccount = !!(!retained && (state?.authenticated || state?.offlineVerified || state?.mode === 'local' && local?.currentAccount && local.currentAccount.role !== 'owner'));
    const nextKey = JSON.stringify([retained, otherAccount,!!identity]);
    if (nextKey === scopeKey) return;
    const previous = previousAccount;
    previousAccount = retained; scopeKey = nextKey; generation++; flight = null; prepared = null; verified = ''; feedback = ''; device = blank(); emit();
    // A fresh signed-out tab leaves the closed app's device enrolled. An actual account change detaches it.
    if (previous && !same(retained, previous) || otherAccount) {
      store.read().then(({binding}) => {
        const current=accountIdentity(),saved=current||savedIdentity();
        if(binding&&!same(binding,saved)&&(same(binding,previous)||otherAccount))return detach(binding,same(binding,current));
      }).catch(() => {}).finally(refresh);
    } else refresh();
  }
  async function runAction(action) {
    busy = true; feedback = ''; emit();
    try { await action(); }
    catch (error) { if (error?.code !== 'PUSH_ACCOUNT_CHANGED') { status = errorStatus(error); feedback = error?.name === 'NotAllowedError' ? 'permission' : 'failed'; } }
    finally { busy = false; emit(); if (refreshPending) { refreshPending = false; await refresh(); } }
  }
  async function register(subscription,setup,identity,run){
      const state = await store.read(); guard(run, identity);
      if ((state.binding?.deviceId || null) !== setup.bindingId || state.binding && !same(state.binding, identity)) throw problem('PUSH_BINDING_CHANGED');
      const binding = {...identity,...(setup.native?{native:true}:{}),deviceId:setup.bindingId || root.crypto.randomUUID(),language:locale(),endpoint:subscription.endpoint,
        bindingId:state.binding?.bindingId||null,active:false};
      if (!await store.replace(setup.bindingId,binding,state.binding?.bindingId||null)) throw problem('PUSH_BINDING_CHANGED');
      guard(run, identity); device = {...state, binding};
      const result=await cloud.request('push.subscribe',registrationPayload(binding, subscription)); guard(run, identity);
      const active=enrolled(result,identity);
      if (!await store.replace(binding.deviceId,{...binding,...active},binding.bindingId)) throw problem('PUSH_BINDING_CHANGED');
      guard(run,identity);
      if(setup.native) {
        try {
          await nativeCall('bind',{endpoint:binding.endpoint,bindingId:active.bindingId});
          guard(run,identity);
        } catch(error) {
          // Revoke only this enrollment. A new account may already have bound
          // the same device token in another foreground activity.
          await nativeCall('unregister',{endpoint:binding.endpoint,bindingId:active.bindingId}).catch(()=>{});
          await store.replace(binding.deviceId,null,active.bindingId);
          throw error;
        }
      }
      guard(run, identity); await loadDevice(); guard(run, identity);
      verified = JSON.stringify([binding.deviceId, subscription.toJSON(), binding.language]);
      setup.bindingId = binding.deviceId;remember(identity,true);status = 'enabled';
  }
  async function registerNative(raw,setup,identity,run) {
    guard(run,identity);
    if (!raw || raw.transport!=='fcm' || typeof raw.token!=='string' || !/^[A-Za-z0-9_:-]{32,2048}$/.test(raw.token) ||
        raw.endpoint!=='https://fcm.googleapis.com/mark-robot/native/'+raw.token) throw problem('PUSH_NATIVE_UNAVAILABLE');
    const subscription={endpoint:raw.endpoint,toJSON:()=>raw};
    if(device.binding?.active && verified===JSON.stringify([device.binding.deviceId,raw,locale()])) {
      status='enabled';return;
    }
    await register(subscription,setup,identity,run);
  }
  async function acquireNative(setup,identity,run) {
        let result=await nativeCall('register');guard(run,identity);
        for(let i=0;!result.subscription && i<40;i++) {
          if(result.failed || result.configured===false)throw problem('PUSH_NATIVE_UNAVAILABLE');
          await new Promise(resolve=>setTimeout(resolve,750));guard(run,identity);
          result=await nativeCall('status');guard(run,identity);
        }
        await registerNative(result.subscription,setup,identity,run);
  }
  function enable() {
    const setup = prepared, identity = accountIdentity();
    if (!snapshot().canEnable || !setup || !same(setup.identity, identity)) return Promise.resolve();
    const run = ++generation;
    if (setup.native) {
      return runAction(async()=>{
        await acquireNative(setup,identity,run);
      });
    }
    // Call subscribe directly on the click stack. Browser permission prompts, including iOS Home Screen, need this gesture.
    let native;
    try { native = setup.registration.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: setup.key}); }
    catch (error) { native = Promise.reject(error); }
    return runAction(async () => {
      const subscription = await native; guard(run, identity);
      await register(subscription,setup,identity,run);
    });
  }
  function disable() {
    if (!snapshot().canDisable) return Promise.resolve();
    const identity = accountIdentity(), reg = prepared?.registration, run = ++generation;
    return runAction(async () => {
      const state = await store.read(); guard(run, identity);
      remember(identity,false);
      if (same(state.binding, identity)) await detach(state.binding, true, reg);
      else if (status === 'keyChanged' && !state.binding) await (await reg?.pushManager.getSubscription())?.unsubscribe();
      guard(run, identity); prepared = null; status = 'checking'; feedback = 'disabled'; refreshPending = true;
    });
  }
  function test() {
    if (!snapshot().canTest) return Promise.resolve();
    const identity = accountIdentity(), bindingId = device.binding.deviceId, run = generation;
    return runAction(async () => {
      const state = await store.read(); guard(run, identity);
      if (!same(state.binding, identity) || state.binding.deviceId !== bindingId) throw problem('PUSH_BINDING_CHANGED');
      const result=await cloud.request('push.test',{deviceId:bindingId}); guard(run, identity);
      if(result?.queued!==true||typeof result.eventId!=='string'||!result.eventId)throw problem('PUSH_TEST_UNCONFIRMED');
      feedback = 'testQueued';
    });
  }
  async function beforeSignOut() {
    const live = accountIdentity(), identity=live||savedIdentity();
    if (!identity) {
      if(nativePort)await clearUntrackedNative(null);
      return;
    }
    generation++; verified = ''; flight = null; const registration = prepared?.registration; prepared = null;
    try {
      const {binding} = await store.read();
      if (same(binding, identity)) await detach(binding, !!live, registration);
      else if(nativePort)await clearUntrackedNative(identity);
    } catch (_) {
      // Storage may be unavailable in a locked browser profile. Signing the app out must still work.
      const binding = device.binding;
      if (same(binding, identity)) {
        const remove = live ? cloud.request('push.unsubscribe', {endpoint: binding.endpoint, deviceId: binding.deviceId}) : Promise.resolve();
        const close = nativePort && binding.native
          ? nativeCall('unregister',{endpoint:binding.endpoint,bindingId:binding.bindingId||''})
          : registration?.pushManager.getSubscription().then(sub => sub?.endpoint === binding.endpoint ? sub.unsubscribe() : null);
        await withTimeout(Promise.allSettled([remove, close]), 3000, 'PUSH_UNLINK_PENDING').catch(() => {});
      }else if(nativePort)await clearUntrackedNative(identity);
      device = blank(); emit();
    }
  }
  async function clearUntrackedNative(identity) {
    try {
      const current=await nativeCall('status');
      const account=accountIdentity()||savedIdentity();
      if(account&&!same(account,identity))return;
      if(current.bindingId && current.subscription?.endpoint)
        await nativeCall('unregister',{endpoint:current.subscription.endpoint,bindingId:current.bindingId});
    } catch { /* The server independently rechecks binding eligibility before delivery. */ }
  }
  function adminDestination(fragment) {
    const address=new URL(root.location.href);
    // Chat has its own launcher directory under the same installation root.
    const base=/\/chat\/(?:index\.html)?$/.test(address.pathname)?'../platform/':'./platform/';
    const target=new URL(base,address);
    target.hash=fragment;
    return target.href;
  }
  async function openSelected(eventId,deviceId) {
    const identity=accountIdentity(),binding=device.binding;
    if(!identity || !same(binding,identity) || binding.mode!==identity.mode || binding.deviceId!==deviceId || !eventId)return false;
    if(callsBlocked && device.entries.some(row=>row.eventId===eventId && hiddenActivity(row.kind)))return false;
    const dest=await store.takeOpen(binding,eventId);
    const current=accountIdentity();
    if(!dest || !same(identity,current)||identity.mode!==current.mode)return false;
    if(callsBlocked && dest.route==='chat' && (management||!dest.params?.messageId))return false;
    if(dest.route==='member-support' && root.WFPlatformSupport?.open){await root.WFPlatformSupport.open();return true;}
    if(dest.route==='worker-devices'){
      if(root.WFWorkerDevices?.available())root.WFWorkerDevices.open();
      else root.WFNotifications?.open();
      return true;
    }
    if(dest.route==='owner-approval'){
      root.location.assign(adminDestination('company/'+dest.params.workspaceId+'/activation'));return true;
    }
    if(dest.route==='founder-support'){
      root.location.assign(adminDestination('support'));return true;
    }
    if(dest.route==='workflows'){
      if(access?.can?.(dest.permission)&&root.WFFlowWorkspace?.open)await root.WFFlowWorkspace.open('inbox');
      else root.WFNotifications?.open();
      return true;
    }
    if(dest.route==='notifications' || !root.WFModules?.open || !access?.can?.(dest.permission))root.WFNotifications?.open();
    else root.WFModules.open(dest.route,dest.params);
    return true;
  }
  let nativeAnswer=null,nativeCallback=null,nativeMessage=null;
  function takeNativeMessage(callId,roomId){
    const reply=nativeMessage;
    if(!reply||callId!==reply.callId||roomId!==reply.roomId)return false;
    nativeMessage=null;
    return reply.expiresAtMs>Date.now()&&same(reply.identity,accountIdentity())&&
      reply.bindingId===device.binding?.bindingId&&device.binding?.active===true&&!!access?.can?.('chat.edit');
  }
  function takeNativeCallback(eventId) {
    const callback=nativeCallback;
    if(!callback || callback.eventId!==eventId)return null;
    nativeCallback=null;
    return callback.expiresAtMs>Date.now() && same(callback.identity,accountIdentity())
      && callback.bindingId===device.binding?.bindingId && device.binding?.active ? callback.peerId : null;
  }
  function takeNativeAnswer(callId,roomId,kind) {
    const answer=nativeAnswer;
    if (!answer || answer.callId!==callId || answer.roomId!==roomId || answer.media!==kind) return false;
    nativeAnswer=null;
    return answer.expiresAtMs>Date.now() && same(answer.identity,accountIdentity())
      && answer.bindingId===device.binding?.bindingId && device.binding?.active===true;
  }
  function separateCompanyOpen(){
    return !!doc?.documentElement?.dataset?.wfBooks||['second','none'].includes(access?.service?.getSnapshot?.()?.currentAccount?.bookAccess);
  }
  async function openNativeEvent(eventId) {
    if(separateCompanyOpen())return false;
    if(!nativePort || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(eventId))return false;
    const identity=accountIdentity(),binding=device.binding,run=generation;
    if(!identity||!binding?.native||!binding.active||!same(binding,identity))return false;
    if(identity.owner && (doc.hidden || access?.isRevalidating?.()))return false;
    const response=await nativeCall('notice',{eventId,bindingId:binding.bindingId});
    if(separateCompanyOpen())return false;
    guard(run,identity);
    const notice=response.notice;
    if(!notice||notice.eventId!==eventId||notice.bindingId!==binding.bindingId||
       !Number.isSafeInteger(notice.expiresAtMs)||notice.expiresAtMs<=Date.now())return false;
    if(callsBlocked && (notice.kind==='call'||notice.activity==='missed'))return false;
    if(notice.kind==='notice') {
      if(management&&hiddenActivity(notice.activity))return false;
      if(notice.activity==='founder.call'||notice.activity==='founder.message'){
        if(!management||!identity.owner||!accountIdentity()?.owner||binding.financial!==true||
           !device.binding?.active||device.binding.bindingId!==binding.bindingId||doc.hidden||access?.isRevalidating?.()||
           !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(notice.contactId))return false;
        root.dispatchEvent(new root.CustomEvent('wow-founder-open',{detail:{kind:notice.activity,contactId:notice.contactId}}));
        return true;
      }
      if(notice.activity==='device.request'){
        // A signed-in owner must review the current queue. Never act on a notification.
        if(!identity.owner || !accountIdentity()?.owner || binding.financial!==true ||
           !device.binding?.active || device.binding.bindingId!==binding.bindingId ||
           !root.WFWorkerDevices?.available())return false;
        return root.WFWorkerDevices.open()!==false;
      }
      const chat=notice.activity==='chat'||notice.activity==='mention',missed=notice.activity==='missed';
      if((chat||missed) && root.WFModules?.open && access?.can?.('chat.view')){
        const params=chat?{roomId:notice.roomId,messageId:notice.messageId}:{roomId:notice.roomId};
        const dest=store.target({kind:chat?'chat':'call.missed',route:'chat',params});
        if(dest){
          if(missed && notice.callback===true && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(notice.peerId) && access.can('chat.edit')){
            nativeCallback={eventId,peerId:notice.peerId,expiresAtMs:notice.expiresAtMs,identity,bindingId:binding.bindingId};
            dest.params.nativeCallback=eventId;
          }
          return root.WFModules.open(dest.route,dest.params)!==false;
        }
      }
      if(await openSelected(eventId,binding.deviceId)) return true;
      if(!root.WFNotifications?.open)return false;
      root.WFNotifications.open();return true;
    }
    if(notice.kind!=='call'||!root.WFModules?.open || !access?.can?.('chat.view'))return false;
    const params={roomId:notice.roomId,callId:notice.callId};
    const destination=store.target({kind:'call',route:'chat',params});
    if(!destination)return false;
    if(notice.messageRequested===true&&notice.answered!==true&&access.can('chat.edit')){
      nativeAnswer=null;
      nativeMessage={...params,expiresAtMs:notice.expiresAtMs,identity,bindingId:binding.bindingId};
    }else if(notice.answered===true && ['audio','video'].includes(notice.media))
      nativeAnswer={...params,media:notice.media,expiresAtMs:notice.expiresAtMs,identity,bindingId:binding.bindingId};
    // The call manager verifies membership and invitation state with the
    // current session when opening. A notification never starts capture.
    return root.WFModules.open(destination.route,destination.params)!==false;
  }
  let openingNotice=null;
  async function openFromAddress() {
    const address=root.location?.href;
    if(!address || !address.includes('wf-notice='))return;
    if(openingNotice?.address===address && openingNotice.run===generation)return openingNotice.promise;
    const pending={address,run:generation};
    openingNotice=pending;
    try{
      pending.promise=consumeAddress();
      return await pending.promise;
    }finally{if(openingNotice===pending)openingNotice=null;}
  }
  async function consumeAddress() {
    if(!root.location?.href || !root.WFModules?.open || doc.readyState==='loading')return;
    const url=new URL(root.location.href), eventId=url.searchParams.get('wf-notice');
    if(!eventId || !device.binding?.active)return;
    if(separateCompanyOpen())return false;
    if(await openNativeEvent(eventId)||(!separateCompanyOpen()&&await openSelected(eventId,device.binding?.deviceId))){
      const current=new URL(root.location.href);
      if(current.searchParams.get('wf-notice')!==eventId)return;
      current.searchParams.delete('wf-notice');
      root.history?.replaceState(root.history.state,'',current.href);
    }
  }
  async function openEntry(eventId){
    try{
      await loadDevice();const binding=device.binding;
      if(!same(binding,accountIdentity()) || !await store.select(binding.deviceId,eventId))return false;
      await loadDevice();emit();
      return await openSelected(eventId,binding.deviceId);
    }catch{return false;}
  }
  async function onMessage({data,ports,source}) {
    if (data?.type==='wf-push-client-scope') {
      const port=ports?.[0];
      if (!port||!source||source!==nav.serviceWorker?.controller)return;
      try{port.postMessage(accountIdentity()||savedIdentity());}finally{port.close();}
      return;
    }
    if (data?.type === 'wf-push-subscription-change') { verified = ''; await refresh(); return; }
    if (data?.type==='wf-push-open'&&!accountIdentity()&&savedIdentity()&&source&&source===nav.serviceWorker?.controller) {
      await loadDevice();
      const saved=savedIdentity();
      if(!same(device.binding,saved)||device.binding.mode!==saved.mode||device.binding.deviceId!==data.deviceId||!device.binding.active)return;
      if(!device.entries.some(entry=>entry.eventId===data.eventId))return;
      // The existing live-authorized openFromAddress path will consume the selection on reconnect.
      const url=new URL(root.location.href);url.searchParams.set('wf-notice',data.eventId);
      root.history.replaceState(root.history.state,'',url.href);return;
    }
    if (!['wf-push-changed', 'wf-push-open'].includes(data?.type) || !accountIdentity()) return;
    await loadDevice(); emit();
    if(data.type==='wf-push-changed'&&device.entries?.[0]?.kind==='device.request'&&root.WFWorkerDevices?.available())
      root.WFWorkerDevices.refresh();
    if(data.type==='wf-push-changed'&&data.audible&&doc.visibilityState==='visible')root.WFDeviceFeedback?.alert();
    if (data.type === 'wf-push-open') await openSelected(data.eventId,data.deviceId);
  }
  cloud?.subscribe(sessionChanged); if (access?.service !== cloud) access?.service?.subscribe?.(sessionChanged);
  nav.serviceWorker?.addEventListener('message', event => { onMessage(event).catch(() => {}); });
  nav.serviceWorker?.addEventListener('controllerchange', () => { verified = ''; refresh(); });
  root.addEventListener?.('online', () => { verified = ''; refresh(); });
  root.addEventListener?.('offline', refresh);
  doc.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'visible') refresh(); });
  if(nativePort)root.addEventListener?.('wf-account-access-change',()=>{
    if(accountIdentity()?.owner && root.WFWorkerDevices?.available())openFromAddress().catch(()=>{});
  });
  root.addEventListener?.('load',()=>{openFromAddress().catch(()=>{});},{once:true});
  if (root.MutationObserver) new root.MutationObserver(refresh).observe(doc.documentElement, {attributes: true, attributeFilter: ['lang']});
  const ready = Promise.allSettled([cloud?.ready, access?.ready]).then(() => { started = true; sessionChanged(); return flight; });
  return Object.freeze({ready, refresh, enable, disable, test, beforeSignOut, openEntry, openNativeEvent, takeNativeAnswer, takeNativeMessage, takeNativeCallback, getSnapshot: snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }});
});
