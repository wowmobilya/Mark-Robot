/* The standalone chat shares the company account and the chat module's access checks. */
(function(root){
  'use strict';
  const doc=root.document,standalone=root.WFMarkChatApp===true;
  const labels={
    en:['WOW CHAT','Install WOW CHAT','Chat access is unavailable for this account.','Sign out'],
    ar:['WOW CHAT','تثبيت WOW CHAT','الدردشة غير متاحة لهذا الحساب.','تسجيل الخروج'],
    tr:['WOW CHAT','WOW CHAT’i yükle','Bu hesabın sohbet erişimi yok.','Oturumu kapat'],
    fr:['WOW CHAT','Installer WOW CHAT','Ce compte n’a pas accès aux discussions.','Se déconnecter'],
    ru:['WOW CHAT','Установить WOW CHAT','Для этой учётной записи чат недоступен.','Выйти']
  };
  const copy=value=>labels[(value||doc.documentElement.lang||'ar').split('-')[0]]||labels.en;
  let installationObserved=false;
  const installed=()=>installationObserved||root.wfInstallIdentity?.status?.().installed===true||
    !!root.WowChatAccess||root.navigator?.standalone===true||root.matchMedia?.('(display-mode: standalone)').matches;
  function button(language){
    const words=copy(language),b=doc.createElement('button');b.type='button';b.textContent=words[1];b.dataset.markChatInstall='';
    if(standalone){
      b.hidden=installed();
      b.onclick=()=>{if(!installed())root.WFInstallGuide?.open?.(b);};
    }else b.onclick=()=>{
      const url=new URL('/chat/',location.origin);url.searchParams.set('install','1');
      const session=root.WFCloud?.getSnapshot?.();
      if(session?.mode==='remote'&&session.workspaceId){url.searchParams.set('wf-cloud',session.role==='owner'?'owner':'employee');url.searchParams.set('workspace',session.workspaceId);}
      root.open(url.href,'_blank','noopener');
    };
    return b;
  }
  root.WFMarkChatInstall=Object.freeze({button,signOutLabel:language=>copy(language)[3]});
  if(!standalone)return;
  function name(){
    const title=copy()[0];doc.title=title;
    for(const key of ['application-name','apple-mobile-web-app-title'])doc.querySelector('meta[name="'+key+'"]')?.setAttribute('content',title);
  }
  function access(){
    const locked=doc.documentElement.dataset.wfAccountState!=='ready',account=root.WFAccountAccess;
    const denied=!locked&&!account?.isRevalidating?.()&&account?.hasAccounts?.()&&!!account.actor?.()&&account.canRoute('chat')===false;
    let note=doc.getElementById('wf-mark-chat-access');
    if(!denied){note?.remove();return;}
    doc.documentElement.classList.remove('wf-booting');
    if(!note){note=doc.createElement('section');note.id='wf-mark-chat-access';note.setAttribute('role','status');doc.body.append(note);}
    const words=copy(),text=doc.createElement('p'),signOut=doc.createElement('button');text.textContent=words[2];signOut.type='button';signOut.textContent=words[3];signOut.onclick=()=>account.requestLock();note.replaceChildren(text,signOut);
  }
  function ready(){
    name();access();
    const url=new URL(location.href);
    if(url.searchParams.get('install')==='1'){
      url.searchParams.delete('install');history.replaceState(history.state,'',url.pathname+url.search+url.hash);
      if(!installed()&&root.WFInstallGuide?.open)root.WFInstallGuide.open();
    }
  }
  new MutationObserver(()=>{name();access();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  function refreshInstall(){
    const hidden=installed();
    for(const b of doc.querySelectorAll('[data-mark-chat-install]'))b.hidden=hidden;
  }
  root.addEventListener('wf-account-access-change',access);
  root.addEventListener('wf-install-identity-change',refreshInstall);
  root.addEventListener('appinstalled',()=>{installationObserved=true;refreshInstall();});
  if(doc.readyState==='complete')ready();else doc.addEventListener('DOMContentLoaded',ready,{once:true});
})(window);

/* A permission is distinct from an active push subscription. */
(function(root){
  'use strict';
  if(!root.WFMarkChatApp)return;
  const doc=root.document,port=root.WowChatAccess,key='wow-chat-access-offered-v1';
  const copy={
    ar:['أذونات المحادثة','إشعارات الرسائل والمكالمات','الميكروفون للمكالمات والتسجيل','الكاميرا للفيديو','الموقع عند مشاركته','السماح بالتتابع','إغلاق','مسموح','غير مفعّل','إعدادات الهاتف','مكالمات شاشة القفل','الخلفية مقيّدة','يمكنك رفض أي طلب والمتابعة.','قد تعمل الكاميرا والميكروفون لحظيًا للتحقق دون تسجيل.','تفعيل التنبيهات','التنبيهات مرتبطة بالحساب','لم يكتمل الإعداد'],
    en:['Chat permissions','Message and call alerts','Microphone for calls and recordings','Camera for video','Location for sharing','Request in sequence','Close','Allowed','Not active','Phone settings','Lock screen calls','Background restricted','You can decline any request and continue.','Camera and mic may briefly turn on for verification. Nothing is recorded.','Enable alerts','Alerts linked to account','Setup incomplete'],
    tr:['Sohbet izinleri','Mesaj ve arama bildirimleri','Aramalar ve kayıtlar için mikrofon','Video için kamera','Konum paylaşımı','Sırayla iste','Kapat','İzin verildi','Etkin değil','Telefon ayarları','Kilit ekranında arama','Arka plan kısıtlı','Her isteği reddedip devam edebilirsiniz.','Kamera ve mikrofon kontrol için kısa süre açılabilir. Kayıt yapılmaz.','Bildirimleri aç','Bildirimler hesaba bağlı','Kurulum tamamlanmadı'],
    fr:['Autorisations','Alertes de messages et appels','Micro pour appels et enregistrements','Caméra pour la vidéo','Partage de position','Demander dans l’ordre','Fermer','Autorisé','Inactif','Réglages','Appels sur écran verrouillé','Arrière-plan limité','Vous pouvez refuser chaque demande.','Test bref de la caméra et du micro sans enregistrement.','Activer les alertes','Alertes liées au compte','Configuration incomplète'],
    ru:['Разрешения чата','Уведомления о сообщениях и звонках','Микрофон для звонков и записи','Камера для видео','Отправка геопозиции','Запросить по очереди','Закрыть','Разрешено','Неактивно','Настройки','Звонки на экране блокировки','Фоновая работа ограничена','Любой запрос можно отклонить.','Краткая проверка камеры и микрофона без записи.','Включить уведомления','Уведомления привязаны к аккаунту','Настройка не завершена']
  };
  const words=lang=>copy[(lang||doc.documentElement.lang).split('-')[0]]||copy.en;
  const ready=()=>doc.documentElement.dataset.wfAccountState==='ready'&&root.WFAccountAccess?.canRoute?.('chat')===true;
  let counter=0,offered=false;
  function native(action,signal){
    return new Promise((resolve,reject)=>{
      const prefix=String(++counter)+':';
      function clear(){
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        if(port.onmessage===receive)port.onmessage=null;
      }
      function abort(){clear();reject(Error('cancelled'));}
      function receive(e){
        if(!String(e.data).startsWith(prefix))return;
        clear();
        try{resolve(JSON.parse(e.data.slice(prefix.length)));}catch(err){reject(err);}
      }
      const timer=setTimeout(()=>{clear();reject(Error('timeout'));},action==='status'?4000:90000);
      if(signal.aborted)return abort();
      signal.addEventListener('abort',abort,{once:true});
      port.onmessage=receive;
      try{port.postMessage(prefix+action);}catch(err){clear();reject(err);}
    });
  }
  function open(){
    if(!ready()||doc.hidden||doc.getElementById('wfChatAccess'))return;
    const d=doc.createElement('dialog'),w=words(),rows=new Map(),push=root.WFPush;
    const session=new AbortController(),actor=root.WFAccountAccess.actor?.()?.id;
    const current=()=>d.open&&!session.signal.aborted&&ready()&&actor===root.WFAccountAccess.actor?.()?.id;
    const request=action=>native(action,session.signal);
    d.id='wfChatAccess';d.setAttribute('aria-label',w[0]);
    const add=(tag,text='',parent=d)=>{const n=doc.createElement(tag);n.textContent=text;parent.append(n);return n;};
    const heading=add('header');add('h2',w[0],heading);const exit=add('button',w[6],heading);exit.onclick=()=>d.close();
    add('p',w[12]+(port?'':' '+w[13]));
    const keys=['notifications','microphone','camera',...(port?['location']:[])];
    const paths=['M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20h4','M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3','M3 6h12v12H3z M15 10l6-4v12l-6-4','M12 22Q4 14 4 10a8 8 0 1 1 16 0Q20 14 12 22 M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0'];
    keys.forEach((k,i)=>{
      const line=add('section'),icon=add('i','',line);
      icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="'+paths[i]+'"/></svg>';
      add('span',w[i+1],line);rows.set(k,add('small','…',line));
    });
    const note=add('p');note.setAttribute('role','status');
    const start=add('button',w[5]),bind=add('button',w[14]),full=add('button',w[10]),settings=add('button',w[9]);
    const controls=[start,bind,full,settings];bind.hidden=full.hidden=settings.hidden=true;
    let state={},busy=false,failed=false;
    const live=()=>current()&&!doc.hidden&&!doc.querySelector('.wf-calling-panel:not([hidden]):not([aria-hidden=true])')?.getClientRects().length;
    function requestable(name){
      if(state[name])return false;
      if(port)return true;
      if(name==='notifications')return !!root.Notification&&root.Notification.permission!=='denied'&&push?.getSnapshot?.().canEnable===true;
      return !!navigator.mediaDevices?.getUserMedia;
    }
    function paint(){
      const snap=push?.getSnapshot?.(),linked=snap?.status==='enabled'&&snap.bound;
      for(const [name,row] of rows){
        row.textContent=state[name]?'✓ '+w[7]:w[8];row.dataset.allowed=String(!!state[name]);
      }
      let hint='';
      if(!port&&!linked&&!snap?.canEnable){
        const status=snap?.status||'unsupported';
        if(status==='install')hint=({
          ar:'من قائمة المشاركة اختر «إضافة إلى الشاشة الرئيسية»، ثم افتح WOW CHAT من أيقونته لتفعيل التنبيهات.',
          en:'In Share, choose Add to Home Screen. Open WOW CHAT from its icon to enable alerts.',
          tr:'Paylaş menüsünde Ana Ekrana Ekle seçeneğini seçin. Bildirimler için WOW CHAT simgesini açın.',
          fr:'Dans Partager, choisissez Sur l’écran d’accueil. Ouvrez WOW CHAT depuis son icône pour activer les alertes.',
          ru:'В меню «Поделиться» выберите «На экран Домой». Откройте WOW CHAT с этого значка и включите уведомления.'
        })[doc.documentElement.lang.split('-')[0]]||w[16];
        else hint=root.WFCallPushStatus?.describe?.({status})?.replace(/Mark Robot|مارك ربوت|Марк Робот/gi,'WOW CHAT')||w[16];
      }
      note.textContent=[failed?w[16]:'',state.restricted?w[11]:'',linked?w[15]:hint].filter(Boolean).join(' · ');
      start.hidden=!keys.some(requestable);settings.hidden=!port;full.hidden=!port||state.fullScreen!==false;
      bind.hidden=!snap?.canEnable||!port&&!root.Notification;controls.forEach(n=>n.disabled=busy);
    }
    async function run(task){
      if(busy||!live())return;
      busy=true;failed=false;paint();
      try{await task();}catch{failed=true;}
      finally{busy=false;if(d.open)paint();}
    }
    start.onclick=()=>run(async()=>{
      for(const name of keys){
        if(!live())break;
        if(!requestable(name))continue;
        rows.get(name).textContent='…';
        if(port)state=await request(name);
        else if(name==='notifications'){
          if(push?.getSnapshot?.().canEnable)await push.enable();
          state.notifications=root.Notification?.permission==='granted';
        }else{
          try{
            const stream=await navigator.mediaDevices.getUserMedia(name==='camera'?{video:true}:{audio:true});
            for(const track of stream.getTracks())track.stop();
            state[name]=true;
          }catch{state[name]=false;}
        }
        paint();
      }
      if(live()&&port&&state.notifications)await push?.refresh?.();
    });
    for(const [b,action] of [[settings,'settings'],[full,'fullScreen']])b.onclick=()=>run(async()=>{
      state=await request(action);if(live())await push?.refresh?.();
    });
    bind.onclick=()=>run(async()=>{await push.enable();if(!port)state.notifications=root.Notification?.permission==='granted';});
    function guardAccess(){
      if(!current()){session.abort();if(d.open)d.close();}
    }
    const guard=new MutationObserver(guardAccess);
    guard.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
    root.addEventListener('wf-account-access-change',guardAccess);
    const unsubscribe=push?.subscribe?.(()=>{if(current()&&!busy)paint();});
    d.onclose=()=>{
      session.abort();guard.disconnect();unsubscribe?.();
      root.removeEventListener('wf-account-access-change',guardAccess);d.remove();
    };
    doc.body.append(d);d.showModal();root.WFNavigationMotion?.reveal(d);
    run(async()=>{
      if(port)state=await request('status');
      else{
        state.notifications=root.Notification?.permission==='granted';
        for(const name of ['microphone','camera'])try{state[name]=(await navigator.permissions.query({name})).state==='granted';}catch{}
      }
    });
  }
  function offer(){
    if(offered||!ready()||doc.hidden||!(port||navigator.standalone||root.matchMedia('(display-mode: standalone)').matches))return;
    try{if(localStorage.getItem(key))return;}catch{}
    const guide=doc.querySelector('dialog[data-mark-guide][open]');
    if(guide){guide.addEventListener('close',offer,{once:true});return;}
    if(doc.querySelector('dialog[open]')||!doc.querySelector('#page-chat.active'))return;
    offered=true;try{localStorage.setItem(key,'1');}catch{}
    open();
  }
  root.WOWChatSetup=Object.freeze({label:lang=>words(lang)[0],offer,open});
})(window);
