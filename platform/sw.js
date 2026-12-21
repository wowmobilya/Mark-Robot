// Release 273: live manufacturing and CAD remain private to the active session.
'use strict';
// Only a plain, public launch gets an offline explanation. Private requests,
// recovery callbacks and database responses never enter Cache Storage.
const offlineCopy={
  ar:['إدارة مارك','تحتاج لوحة الإدارة إلى الإنترنت. أعد الاتصال ثم أعد المحاولة.','إعادة المحاولة'],
  en:['Mark Admin','The admin app needs internet access. Reconnect and try again.','Try again'],
  tr:['Mark Yönetimi','Yönetim için internet gerekir. Bağlanıp yeniden deneyin.','Yeniden dene'],
  fr:['Administration Mark','Une connexion Internet est nécessaire. Reconnectez-vous et réessayez.','Réessayer'],
  ru:['Администрирование Марк','Для управления нужен интернет. Подключитесь и повторите попытку.','Повторить']
};
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
function isAdminLaunch(url){
  const rules={adminAccent:/^(?:logo|blue|teal|green|amber|slate)$/,adminAccentRev:/^[1-9]\d{0,15}$/,v:/^[1-9]\d{0,7}$/,adminNative:/^[1-9]\d{0,7}$/,adminTheme:/^(?:dark|light|system)$/,adminLang:/^(?:ar|en|fr|tr|ru)$/};
  return [...url.searchParams].every(([key,value])=>Object.hasOwn(rules,key)&&rules[key].test(value)&&url.searchParams.getAll(key).length===1);
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url),base=new URL('./',self.location.href);
  if(request.method!=='GET'||request.mode!=='navigate'||url.origin!==base.origin||
    !isAdminLaunch(url)||![base.pathname,base.pathname+'index.html'].includes(url.pathname))return;
  event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>{
    const lang=(request.headers.get('Accept-Language')||self.navigator.language||'ar').slice(0,2);
    const locale=Object.hasOwn(offlineCopy,lang)?lang:'ar',[title,body,retry]=offlineCopy[locale];
    const html='<!doctype html><html lang="'+locale+'" dir="'+(locale==='ar'?'rtl':'ltr')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>:root{color-scheme:light dark;font:100%/1.7 system-ui}main{max-width:28rem;margin:12vh auto;padding:1.3rem;border:1px solid #7694a0;border-radius:1rem}a{display:inline-block;padding:.65rem;color:inherit}a:first-of-type{background:#30667c;color:white;border-radius:.65rem}</style><main><h1>'+title+'</h1><p>'+body+'</p><a href="./">'+retry+'</a></main></html>';
    // This public fallback can read appearance preferences without retaining account pages or responses.
    const applyPreferences='<script>(()=>{try{const lang=localStorage.getItem("wf_lang");'
      +'const copy='+JSON.stringify(offlineCopy)+';if(Object.hasOwn(copy,lang)){const [title,body,retry]=copy[lang];'
      +'document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.title=title;'
      +'document.querySelector("h1").textContent=title;document.querySelector("p").textContent=body;document.querySelector("a").textContent=retry;}'
      +'const theme=localStorage.getItem("wow.platform.theme")||localStorage.getItem("wf_theme");'
      +'if(theme==="dark"||theme==="light")document.documentElement.style.colorScheme=theme;'
      +'}catch{}})();</script>';
    return new Response(html.replace('</html>',applyPreferences+'</html>'),{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }));
});
const contactIdPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const contactText={
  ar:['رسالة خاصة جديدة','مكالمة صوتية خاصة','مكالمة فيديو خاصة'],
  en:['New private message','Private voice call','Private video call'],
  tr:['Yeni özel mesaj','Özel sesli arama','Özel görüntülü arama'],
  fr:['Nouveau message privé','Appel vocal privé','Appel vidéo privé'],
  ru:['Новое личное сообщение','Личный аудиозвонок','Личный видеозвонок']
};
const contactTag=(kind,id)=>(kind==='founder.message'?'wow-private-message/':'wow-private-call/')+id;
function founderPush(data){
  const {kind,language,params}=data,until=Date.parse(data.validUntil);
  const message=kind==='founder.message',cancel=kind==='founder.cancel',time=Date.now();
  if(data.route!=='founder-contact'||!Object.hasOwn(contactText,language)||!contactIdPattern.test(data.eventId)||
     !contactIdPattern.test(params?.workspaceId)||!contactIdPattern.test(params.contactId)||
     (!message&&!['audio','video'].includes(params.mediaKind))||!Number.isFinite(until)||until<=time||
     until>time+(message?86460000:cancel?126000:51000))return;
  const {contactId,workspaceId}=params,tag=contactTag(kind,contactId);
  if(cancel)return self.registration.getNotifications({tag}).then(list=>list.forEach(n=>n.close()));
  const body=contactText[language][message?0:params.mediaKind==='audio'?1:2];
  return self.registration.showNotification(offlineCopy[language][0],{
    body,tag,data:{kind,workspaceId,contactId,until},icon:new URL('admin-icon-192.png',self.location.href).href
  });
}
async function openFounderContact({kind,contactId,workspaceId}){
  const target=new URL('./#founder-contact/'+workspaceId+'/'+contactId+'/'+kind,self.location.href);
  const list=await self.clients.matchAll({type:'window'});
  const client=list.find(c=>{
    const u=new URL(c.url);
    return u.origin===target.origin&&isAdminLaunch(u)&&[target.pathname,target.pathname+'index.html'].includes(u.pathname);
  });
  if(client){
    try{
      client.postMessage({type:'wow-founder-open',workspaceId,contactId,kind});
      await client.focus();return;
    }catch(e){if(e.name==='InvalidAccessError')return;}
  }
  await self.clients.openWindow(target.href);
}
self.addEventListener('push',event=>{
  let data;try{data=event.data?.json();}catch{return;}
  const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  if(['founder.message','founder.call','founder.cancel'].includes(data?.kind)){
    const result=founderPush(data);if(result)event.waitUntil(result);return;
  }
  if(data?.kind==='billing.alert'){
    const until=Date.parse(data.validUntil);
    if(data.route!=='settings'||!Number.isFinite(until)||until<=Date.now()||until>Date.now()+3660000||
      typeof data.language!=='string'||!Object.hasOwn(offlineCopy,data.language))return;
    const body={ar:'راجع تنبيهات الفواتير في الإعدادات.',en:'Review billing alerts in Settings.',
      tr:'Ayarlarda fatura uyarılarını kontrol edin.',fr:'Consultez les alertes de facturation dans les réglages.',
      ru:'Проверьте уведомления о счетах в настройках.'}[data.language];
    event.waitUntil(self.registration.showNotification(offlineCopy[data.language][0],{body,tag:'wow-admin-billing',
      icon:new URL('admin-icon-192.png',self.location.href).href}));
    return;
  }
  if(data?.kind==='subscription.request'){
    const id=data.params?.requestId,until=Date.parse(data.validUntil);
    if(data.route!=='subscription-requests'||typeof id!=='string'||!uuid.test(id)||!Number.isFinite(until)||
      until<=Date.now()||!Object.hasOwn(offlineCopy,data.language))return;
    const body={ar:'طلب اشتراك جديد بانتظار مراجعتك.',en:'A new subscription request needs your review.',
      tr:'Yeni bir abonelik talebi incelemenizi bekliyor.',fr:'Une nouvelle demande d’abonnement attend votre avis.',
      ru:'Поступила новая заявка на подписку.'}[data.language];
    event.waitUntil(Promise.all([
      self.registration.showNotification(offlineCopy[data.language][0],{body,tag:'wow-admin-request/'+id,
        icon:new URL('admin-icon-192.png',self.location.href).href,data:{requestId:id}}),
      self.clients.matchAll({type:'window'}).then(list=>list.forEach(c=>{
        const url=new URL(c.url);
        if(isAdminLaunch(url)&&url.pathname===new URL('./',self.location.href).pathname)c.postMessage({type:'wow-platform-refresh-requests'});
      }))
    ]));return;
  }
  if(data?.kind!=='owner.approval'||data.route!=='owner-approval'||!uuid.test(data.params?.workspaceId)||
    !Number.isFinite(Date.parse(data.validUntil))||Date.parse(data.validUntil)<=Date.now())return;
  const body={ar:'طلب تفعيل مالك جديد في إدارة الشركات.',en:'A company owner is waiting for approval.',tr:'Bir şirket sahibi onay bekliyor.',
    fr:'Un propriétaire attend votre approbation.',ru:'Владелец компании ожидает подтверждения.'}[data.language]||'A company owner is waiting for approval.';
  event.waitUntil(self.registration.showNotification((offlineCopy[data.language]||offlineCopy.en)[0],{body,tag:'wow-owner-approval/'+data.params.workspaceId,
    icon:new URL('admin-icon-192.png',self.location.href).href,data:{workspaceId:data.params.workspaceId}}));
});
self.addEventListener('notificationclick',event=>{
  if(event.notification.tag==='wow-admin-billing'){
    event.notification.close();
    event.waitUntil(self.clients.openWindow(new URL('./#settings',self.location.href).href));return;
  }
  const contact=event.notification.data;
  if(['founder.message','founder.call'].includes(contact?.kind)){
    event.notification.close();
    if(contactIdPattern.test(contact.workspaceId)&&contactIdPattern.test(contact.contactId)&&
       Number.isFinite(contact.until)&&contact.until>Date.now()&&
       event.notification.tag===contactTag(contact.kind,contact.contactId))
      event.waitUntil(openFounderContact(contact));
    return;
  }
  const requestId=event.notification.data?.requestId;
  if(typeof requestId==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)&&
    event.notification.tag==='wow-admin-request/'+requestId){
    event.notification.close();
    const target=new URL('./#requests/'+requestId,self.location.href);
    event.waitUntil((async()=>{
      const list=await self.clients.matchAll({type:'window'});
      const client=list.find(c=>{const u=new URL(c.url);return u.origin===target.origin&&isAdminLaunch(u)&&
        [target.pathname,target.pathname+'index.html'].includes(u.pathname);});
      if(client){
        client.postMessage({type:'wow-platform-open-subscription',requestId});
        try{await client.focus();return;}catch(err){if(err.name==='InvalidAccessError')return;}
      }
      await self.clients.openWindow(target.href);
    })());return;
  }
  const id=event.notification.data?.workspaceId;
  if(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)&&event.notification.tag==='wow-owner-approval/'+id){
    event.notification.close();
    const target=new URL('./#company/'+id+'/activation',self.location.href);
    event.waitUntil((async()=>{
      const clients=await self.clients.matchAll({type:'window'});
      const client=clients.find(c=>{const u=new URL(c.url);return u.origin===target.origin&&!u.search&&[target.pathname,target.pathname+'index.html'].includes(u.pathname);});
      if(client){try{client.postMessage({type:'wow-platform-open-owner-request',workspaceId:id});await client.focus();return;}catch{}}
      await self.clients.openWindow(target.href);
    })());return;
  }
  const tilawa=event.notification.tag==='wow-platform-tilawa';
  if(!tilawa&&event.notification.tag!=='wow-platform-support')return;
  event.notification.close();
  event.waitUntil((async()=>{
    const target=new URL(tilawa?'./#tilawa/events':'./#support',self.location.href);
    const clients=await self.clients.matchAll({type:'window'});
    const platform=clients.find(client=>{const url=new URL(client.url);return url.origin===target.origin&&!url.search&&[target.pathname,target.pathname+'index.html'].includes(url.pathname);});
    if(platform){const focused=await platform.focus();focused.postMessage({type:tilawa?'wow-platform-open-tilawa':'wow-platform-open-support'});return;}
    await self.clients.openWindow(target.href);
  })());
});
