/* Imported by the existing root worker, so Web Push can wake the app after its windows close. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = factory; return; }
  root.importScripts('./modules/platform/push/wow-push-device.js?v=274');
  factory(root, root.WFPushDevice.create(root.indexedDB));
})(typeof self === 'object' ? self : globalThis, function installPush(root, store) {
  'use strict';
  const kinds = new Set(['proforma', 'payment', 'expense', 'receipt', 'test','chat','order.created','order.updated','stock.updated','operations','call','call.missed','owner.approval','support.ticket','support.reply','platform.announcement','workflow.task','workflow.notice']);
  const brand = {ar:'مارك ربوت',en:'Mark Robot',tr:'Mark Robot',fr:'Mark Robot',ru:'Mark Robot'};
  const generic = {
    ar: 'افتح مارك ربوت للاطلاع على إشعاراتك.', en: 'Open Mark Robot to check your notifications.',
    tr: 'Bildirimlerinizi görmek için Mark Robot uygulamasını açın.', fr: 'Ouvrez Mark Robot pour consulter vos notifications.',
    ru: 'Откройте Mark Robot, чтобы посмотреть уведомления.'
  };
  const base = new URL(root.registration.scope);
  const language = value => Object.hasOwn(generic, value) ? value : 'ar';
  function text(value, limit) {
    return typeof value === 'string' ? Array.from(value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()).slice(0, limit).join('') : '';
  }
  const identifier = (value, limit = 220) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit && !/[\s\u0000-\u001f\u007f]/.test(value);
  function payload(event) {
    let value;
    try { value = event.data?.json(); } catch (_) { return null; }
    if (!value || !kinds.has(value.kind) || !identifier(value.eventId) || !identifier(value.deviceId, 128) || !identifier(value.userId, 128) || !identifier(value.workspaceId, 128)) return null;
    const title = text(value.title, 120), body = text(value.body, 750), destination=store.target(value);
    if (!title || !body || !destination) return null;
    const time = typeof value.timestamp === 'number' ? value.timestamp : Date.parse(value.timestamp);
    return {scope: value, entry: {eventId: value.eventId, kind: value.kind, title, body, language: language(value.language),
      route:destination.route,params:destination.params,
      timestamp: Number.isFinite(time) && time > 0 && time < 8640000000000000 ? time : Date.now()}};
  }
  async function tellWindows(message) {
    const windows = await root.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const client of windows) client.postMessage(message);
  }
  async function tellRecipient(scope,entry,match) {
    const windows=(await root.clients.matchAll({type:'window',includeUncontrolled:true})).filter(surface);
    if(!windows.length)return;
    const {binding}=await store.read();
    if(!binding?.active||binding.bindingId!==scope.bindingId||binding.deviceId!==scope.deviceId||
      binding.userId!==scope.userId||binding.workspaceId!==scope.workspaceId||binding.sessionVersion!==scope.sessionVersion)return;
    await Promise.allSettled(windows.map(async client=>{
      if(!await matchesAccount(client,binding))return;
      if(entry.kind==='call'&&!match.duplicate&&Date.parse(scope.validUntil)>Date.now()){
        client.postMessage({type:'wf-incoming-call',userId:scope.userId,workspaceId:scope.workspaceId,...entry.params});
      }
      client.postMessage({type:'wf-push-changed',audible:!match.duplicate&&!['call','call.missed'].includes(entry.kind)});
    }));
  }
  async function deliver(event) {
    const parsed = payload(event);
    let match;
    // A queued event from a revoked binding must never expose its financial preview.
    try { if (parsed) match = await store.receive(parsed.scope, parsed.entry); } catch (_) {}
    const entry = match && parsed.entry;
    const lang = entry?.language || language(root.navigator?.language?.split('-')[0]);
    const data = match ? {deviceId: match.deviceId, eventId: entry.eventId} : {};
    const options = {body: entry?.body || generic[lang], lang, dir: lang === 'ar' ? 'rtl' : 'ltr',
      icon: new URL('app-icon-192.png?v=224', base).href,
      badge: new URL('assets/mark-robot-badge.png?v=224', base).href,
      tag: match ? 'wow-push/' + match.deviceId + '/' + entry.eventId : 'wow-push/attention',
      renotify: false, data};
    // A call can wake a stopped service worker on a push-capable device, but a
    // browser cannot promise native full-screen ringing or bypass OS policies.
    const callId=parsed?.scope?.params?.callId;
    if(match&&['call','call.missed'].includes(entry.kind)&&typeof callId==='string'&&/^[0-9a-f-]{36}$/i.test(callId)){
      options.tag='wow-push/'+match.deviceId+'/call/'+callId;
    }
    if (entry?.kind === 'call' && !match?.duplicate) {
      options.requireInteraction = true;
      const labels={ar:'فتح المكالمة',en:'Open call',tr:'Aramayı aç',fr:'Ouvrir l’appel',ru:'Открыть вызов'};
      options.actions=[{action:'open-call',title:labels[lang]}];
      options.vibrate = [250,120,250,120,350];
      options.renotify = true;
    }
    if(match?.feedback?.vibration===false)delete options.vibrate;
    else if(match?.feedback?.vibration===true&&!match.duplicate&&!options.vibrate)options.vibrate=[55,70,55];
    if(match?.feedback?.sound===false){options.silent=true;delete options.vibrate;}
    if(entry?.kind==='chat'){
      const labels={ar:'الرد',en:'Reply',tr:'Yanıtla',fr:'Répondre',ru:'Ответить'};
      options.actions=[{action:'reply',title:labels[lang]}];
    }
    if (entry) options.timestamp = entry.timestamp;
    if (match?.duplicate || !entry&&parsed?.scope?.kind==='call'){
      options.silent=true;delete options.vibrate;
    }
    await root.registration.showNotification(entry?.title || brand[lang], options);
    if(match)await Promise.allSettled([
      Promise.resolve().then(()=>match.unread?root.navigator?.setAppBadge?.(match.unread):root.navigator?.clearAppBadge?.()),
      tellRecipient(parsed.scope,entry,match)
    ]);
  }
  function destination(binding) {
    const url = new URL(binding?.destination?.route === 'chat' ? 'chat/' : base.href, base);
    if (binding?.mode === 'remote') { url.searchParams.set('wf-cloud', binding.financial === true ? 'owner' : 'employee'); url.searchParams.set('workspace', binding.workspaceId); }
    if (binding?.destination && binding.destination.route!=='notifications') url.searchParams.set('wf-notice',binding.eventId);
    url.hash = binding ? binding.destination?.route || 'notifications' : 'dashboard';
    return url;
  }
  function surface(client) {
    try {
      const url = new URL(client.url);
      if (url.origin!==base.origin)return null;
      if ([base.pathname,new URL('index.html',base).pathname].includes(url.pathname))return 'main';
      if ([new URL('chat/',base).pathname,new URL('chat/index.html',base).pathname].includes(url.pathname))return 'chat';
    } catch (_) {}
    return null;
  }
  // WindowClient.url remains the original document URL after history.replaceState.
  // Ask the current document through a private port on each click, including after worker restart.
  function matchesAccount(client,binding) {
    if (!client.id||!binding||typeof root.MessageChannel!=='function')return Promise.resolve(false);
    return new Promise(resolve=>{
      const channel=new root.MessageChannel();
      const done=value=>{clearTimeout(timer);channel.port1.close();resolve(value);};
      const timer=setTimeout(()=>done(false),650);
      channel.port1.onmessage=({data})=>done(!!data&&data.workspaceId===binding.workspaceId&&data.userId===binding.userId&&
        data.sessionVersion===binding.sessionVersion&&data.mode===binding.mode&&data.owner===(binding.financial===true));
      channel.port1.onmessageerror=()=>done(false);
      // Neither the intended recipient nor any notification content is broadcast to candidate windows.
      try{client.postMessage({type:'wf-push-client-scope'},[channel.port2]);}catch(_){channel.port2.close();done(false);}
    });
  }
  async function open(event) {
    const data = event.notification.data || {};
    event.notification.close();
    let binding;
    if (identifier(data.deviceId, 128) && identifier(data.eventId)) {
      try { binding = await store.select(data.deviceId, data.eventId); } catch (_) {}
    }
    if(binding)await Promise.resolve(binding.unread?root.navigator?.setAppBadge?.(binding.unread):root.navigator?.clearAppBadge?.()).catch(()=>{});
    const url = destination(binding);
    const windows = await root.clients.matchAll({type: 'window', includeUncontrolled: true});
    const chat=url.hash==='#chat';
    const candidates=windows.map(client=>({client,surface:surface(client)}))
      .filter(item=>item.surface==='main'||chat&&item.surface==='chat');
    const replies=await Promise.all(candidates.map(item=>matchesAccount(item.client,binding)));
    const matching=candidates.filter((_,index)=>replies[index]).sort((a,b)=>
      Number(b.surface==='chat')-Number(a.surface==='chat')||Number(b.client.focused)-Number(a.client.focused));
    for (const {client} of matching) {
      try {
        await client.focus();
        if (binding) client.postMessage({type:'wf-push-open',deviceId:binding.deviceId,eventId:binding.eventId});
        return;
      } catch (_) {}
    }
    await root.clients.openWindow(url.href);
  }
  root.addEventListener('push', event => event.waitUntil(deliver(event)));
  root.addEventListener('notificationclick', event => {
    if (event.notification.tag?.startsWith('wow-push/')) event.waitUntil(open(event));
  });
  // Re-registration uses the verified account in the page.
  root.addEventListener('pushsubscriptionchange', event => event.waitUntil(tellWindows({type: 'wf-push-subscription-change'})));
  root.addEventListener('message', event => {
    if (event.data?.type === 'wf-push-probe') event.ports?.[0]?.postMessage({version: 2});
  });
});
