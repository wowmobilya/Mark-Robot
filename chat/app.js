/* The standalone chat shares the company account and the chat module's access checks. */
(function(root){
  'use strict';
  const doc=root.document,standalone=root.WFMarkChatApp===true;
  const labels={
    en:['WOW CHAT','Install WOW CHAT','Chat access is unavailable for this account.','Sign out'],
    ar:['واو شات','تثبيت واو شات','الدردشة غير متاحة لهذا الحساب.','تسجيل الخروج'],
    tr:['WOW SOHBET','WOW SOHBET’i yükle','Bu hesabın sohbet erişimi yok.','Oturumu kapat'],
    fr:['WOW TCHAT','Installer WOW TCHAT','Ce compte n’a pas accès aux discussions.','Se déconnecter'],
    ru:['ВАУ ЧАТ','Установить ВАУ ЧАТ','Для этой учётной записи чат недоступен.','Выйти']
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
    const title=root.WOWChatBrand?.name(doc.documentElement.lang)||copy()[0];doc.title=title;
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
  let counter=0;
  const offered=new Set();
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
  const detail={
    allow:['السماح','Allow','İzin ver','Autoriser','Разрешить'],
    denied:['لم يُسمح','Not allowed','İzin yok','Refusé','Нет доступа'],
    unavailable:['غير متاح','Unavailable','Kullanılamıyor','Indisponible','Недоступно'],
    blocked:['راجع أذونات الموقع في إعدادات المتصفح أو الجهاز.','Review site permissions in your browser or device settings.','Tarayıcı veya cihaz ayarlarında site izinlerini denetleyin.','Vérifiez les autorisations du site dans les réglages du navigateur ou de l’appareil.','Проверьте разрешения сайта в настройках браузера или устройства.'],
    checking:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    waiting:['بانتظار ردّك…','Waiting for you…','Yanıt bekleniyor…','En attente…','Ждём ответа…'],
    retry:['تحقّق مجددًا','Check again','Tekrar kontrol et','Vérifier à nouveau','Проверить снова'],
    done:['تم','Done','Tamam','Terminé','Готово'],
    install:['من قائمة المشاركة اختر «إضافة إلى الشاشة الرئيسية»، ثم افتح واو شات من أيقونته لتفعيل التنبيهات.','In Share, choose Add to Home Screen. Open WOW CHAT from its icon to enable alerts.','Paylaş menüsünde Ana Ekrana Ekle seçeneğini seçin. Bildirimler için WOW SOHBET simgesini açın.','Dans Partager, choisissez Sur l’écran d’accueil. Ouvrez WOW TCHAT depuis son icône pour activer les alertes.','В меню «Поделиться» выберите «На экран Домой». Откройте ВАУ ЧАТ с этого значка и включите уведомления.'],
    unlinked:['التنبيهات غير مرتبطة بالحساب','Alerts not linked to this account','Bildirimler hesaba bağlı değil','Alertes non liées au compte','Уведомления не привязаны к аккаунту'],
    choose:['اختر إذنًا أو اطلب الأذونات بالتتابع.','Choose one permission or request them in order.','Bir izin seçin veya sırayla isteyin.','Choisissez une autorisation ou demandez-les dans l’ordre.','Выберите одно разрешение или запросите их по очереди.']
  };
  const languages=['ar','en','tr','fr','ru'];
  const identity=(withVersion=true)=>{
    const access=root.WFAccountAccess,state=access?.service?.getSnapshot?.(),account=state?.currentAccount;
    return JSON.stringify([state?.workspaceId||'',access?.actor?.()?.id||account?.id||'',withVersion?account?.sessionVersion:null]);
  };
  const inCall=()=>!!doc.querySelector('.wf-calling-active,.wf-calling-panel[open]:not([hidden])');
  const allLabel=['تفعيل الكل','Enable all','Tümünü aç','Tout activer','Включить всё'];
  const scopeLabel=['التنبيهات والميكروفون والكاميرا','Alerts, microphone and camera','Bildirimler, mikrofon ve kamera','Alertes, micro et caméra','Уведомления, микрофон и камера'];
  const withLocation=[' والموقع',' and location',' ve konum',' et localisation',' и геопозиция'];
  function open(batch=false){
    const previous=doc.getElementById('wfChatAccess');
    if(previous&&!previous.open)previous.remove();
    if(!ready()||doc.hidden||previous?.open||inCall()||doc.querySelector('dialog[open]:not(.wf-chat-dialog[hidden])'))return;
    const d=doc.createElement('dialog'),w=words(),rows=new Map(),push=root.WFPush;
    const lang=languages.find(k=>w===copy[k])||'en';
    const t=key=>detail[key][languages.indexOf(lang)];
    const scope=identity(),session=new AbortController(),{signal}=session;
    const current=()=>d.open&&!signal.aborted&&ready()&&scope===identity()&&!inCall();
    const live=()=>current()&&!doc.hidden;
    const keys=['notifications','microphone','camera',...(port?['location']:[])];
    const request=async action=>{
      const value=await native(action,signal);
      if(!keys.every(k=>typeof value?.[k]==='boolean'))throw Error('invalid permission status');
      return value;
    };
    d.id='wfChatAccess';d.lang=lang;d.dir=lang==='ar'?'rtl':'ltr';d.setAttribute('aria-labelledby','wowAccessTitle');
    const add=(tag,text='',parent=d)=>{
      const n=doc.createElement(tag);if(tag==='button')n.type='button';n.textContent=text;parent.append(n);return n;
    };
    const heading=add('header'),portrait=add('img','',heading);
    portrait.src='/chat/icon-192.png?v=624';portrait.alt='';portrait.width=44;portrait.height=44;
    add('h2',w[0],heading).id='wowAccessTitle';
    const exit=add('button','×',heading);exit.setAttribute('aria-label',w[6]);exit.onclick=()=>d.close();
    const list=add('div');list.className='wow-access-list';
    const meter=add('div','',list);meter.className='wow-access-meter';
    const progress=add('progress','',meter),count=add('bdi','',meter);
    progress.setAttribute('aria-label',w[7]);progress.max=keys.length;progress.value=0;
    const intro=add('p',t('choose')+' '+w[12]+(port?'':' '+w[13]),list);
    intro.id='wowAccessHint';d.setAttribute('aria-describedby',intro.id);
    const paths=['M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20h4','M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3','M3 6h12v12H3z M15 10l6-4v12l-6-4','M12 22Q4 14 4 10a8 8 0 1 1 16 0Q20 14 12 22 M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0'];
    keys.forEach((k,i)=>{
      const line=add('button','',list),icon=add('i','',line);
      line.dataset.permission=k;
      icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="'+paths[i]+'"/></svg>';
      add('span',w[i+1],line);
      rows.set(k,{line,badge:add('small','…',line)});
      line.onclick=()=>run(()=>ask([k]));
    });
    const note=add('p','',list);note.setAttribute('role','status');
    const actions=add('div','',list);actions.className='wow-access-actions';
    const bind=add('button',w[14],actions),full=add('button',w[10],actions),settings=add('button',w[9],actions);
    const start=add('button',w[5]);
    let state={},busy=false,failed=false,pending='',checked=false;
    const blocked=new Set(),missing=new Set();
    const linked=snap=>state.notifications&&snap?.status==='enabled'&&snap.bound;
    function requestable(name){
      if(state[name]||blocked.has(name)||missing.has(name)||!checked)return false;
      if(port)return true;
      if(name==='notifications')return !!root.Notification&&root.Notification.permission!=='denied'&&push?.getSnapshot?.().canEnable===true;
      return !!navigator.mediaDevices?.getUserMedia;
    }
    function paint(){
      const snap=push?.getSnapshot?.(),enabled=linked(snap);
      const allowed=keys.filter(k=>state[k]).length;
      for(const name of blocked)if(state[name])blocked.delete(name);
      progress.value=allowed;count.textContent=allowed+' / '+keys.length;
      intro.hidden=allowed===keys.length;
      for(const [name,{line,badge}] of rows){
        const canAsk=requestable(name);
        const value=pending===name?'waiting':state[name]?'allowed':blocked.has(name)?'denied':
          missing.has(name)?'unavailable':canAsk?'allow':'inactive';
        const label=({allowed:'✓ '+w[7],inactive:checked?w[8]:'…'})[value]||t(value);
        if(badge.textContent!==label)badge.textContent=label;
        line.dataset.state=value;line.disabled=busy||!canAsk;
      }
      let hint='';
      if(enabled)hint=w[15];
      else if(snap?.status==='install')hint=t('install');
      else if(!snap?.canEnable&&(!port||state.notifications)){
        const status=snap?.status||'unsupported';
        hint=root.WFCallPushStatus?.describe?.({status})?.replace(/Mark Robot|مارك ربوت|Марк Робот/gi,root.WOWChatBrand?.name(lang)||'WOW CHAT')||t('unlinked');
      }else if(state.notifications)hint=t('unlinked');
      const messages=[failed?w[16]:'',state.restricted?w[11]:'',!port&&blocked.size?t('blocked'):'',hint];
      const info=messages.filter(Boolean).join(' · ');
      if(note.textContent!==info)note.textContent=info;
      note.hidden=!info;settings.hidden=!port;full.hidden=!port||state.fullScreen!==false;
      bind.hidden=!state.notifications||!snap?.canEnable||!port&&!root.Notification;
      actions.hidden=bind.hidden&&full.hidden&&settings.hidden;
      const any=keys.some(requestable)||!bind.hidden,complete=allowed===keys.length&&enabled;
      start.dataset.action=any?'ask':complete?'done':'check';
      start.textContent=busy?(pending?t('waiting'):t('checking')):any?allLabel[languages.indexOf(lang)]:complete?t('done'):t('retry');
      for(const n of [start,bind,full,settings])n.disabled=busy;
      d.setAttribute('aria-busy',String(busy));
    }
    async function run(task){
      if(busy||!live())return;
      busy=true;failed=false;paint();
      try{await task();}catch{failed=true;}
      finally{pending='';busy=false;if(current())paint();}
    }
    async function inspect(){
      if(port)state=await request('status');
      else{
        state.notifications=root.Notification?.permission==='granted';
        blocked.clear();missing.clear();
        if(root.Notification?.permission==='denied')blocked.add('notifications');
        if(!root.Notification||['install','unsupported'].includes(push?.getSnapshot?.().status))missing.add('notifications');
        await Promise.all(['microphone','camera'].map(async name=>{
          if(!navigator.mediaDevices?.getUserMedia){missing.add(name);return;}
          try{
            const status=await navigator.permissions.query({name});
            state[name]=status.state==='granted';
            if(status.state==='denied')blocked.add(name);
          }catch{/* Some WebKit versions only report permission through getUserMedia. */}
        }));
      }
      checked=true;
    }
    async function ask(names){
      for(const name of names){
        if(!live())return;
        if(!requestable(name))continue;
        pending=name;paint();
        if(port)state=await request(name);
        else if(name==='notifications'){
          // Keep the browser subscription on the original trusted tap.
          try{await push.enable();}catch{failed=true;}
          state.notifications=root.Notification?.permission==='granted';
          if(root.Notification?.permission==='denied')blocked.add(name);
        }else{
          try{
            const stream=await navigator.mediaDevices.getUserMedia(name==='camera'?{video:true}:{audio:true});
            // Even if the account changed or the sheet closed while waiting.
            const tracks=stream.getTracks();
            for(const track of tracks)track.stop();
            state[name]=tracks.length>0;
          }catch(error){
            state[name]=false;
            if(error.name==='NotAllowedError'||error.name==='SecurityError')blocked.add(name);
            else if(error.name==='NotFoundError')missing.add(name);
            else failed=true;
          }
        }
        if(!current())return;
        if(port&&!state[name])blocked.add(name);
        pending='';paint();
      }
      if(live()&&port&&state.notifications&&names.includes('notifications')){
        await push?.refresh?.();
        if(live()&&names===keys&&push?.getSnapshot?.().canEnable)await push.enable();
      }
    }
    async function enableAll(firstRun=false){
      // Web Push needs the original trusted gesture, including when permission
      // is already granted on this phone but this account is not linked.
      if(!port&&root.Notification&&root.Notification.permission!=='denied'&&push?.getSnapshot?.().canEnable){
        pending='notifications';paint();
        try{await push.enable();}catch{failed=true;}
        if(!live())return;
        pending='';state.notifications=root.Notification.permission==='granted';
        if(root.Notification.permission==='denied')blocked.add('notifications');
      }
      if(firstRun)await inspect();
      if(live())await ask(port?keys:keys.slice(1));
    }
    start.onclick=()=>{
      if(start.dataset.action==='done')return d.close();
      if(start.dataset.action==='ask')return run(()=>enableAll());
      return run(async()=>{blocked.clear();missing.clear();await inspect();if(live())await push?.refresh?.();});
    };
    for(const [b,action] of [[settings,'settings'],[full,'fullScreen']])b.onclick=()=>run(async()=>{
      state=await request(action);
      if(live())await push?.refresh?.();
    });
    bind.onclick=()=>run(async()=>{await push.enable();if(!port)state.notifications=root.Notification?.permission==='granted';});
    function guardAccess(){
      if(!current()){session.abort();if(d.open)d.close();}
    }
    const guard=new MutationObserver(guardAccess);
    guard.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
    const calls=doc.querySelector('.wf-calling');
    if(calls)guard.observe(calls,{attributes:true,attributeFilter:['class']});
    root.addEventListener('wf-account-access-change',guardAccess,{signal});
    doc.addEventListener('visibilitychange',()=>{if(live())run(inspect);},{signal});
    const unsubscribe=push?.subscribe?.(()=>{if(current()&&!busy)paint();});
    d.onclose=()=>{
      session.abort();guard.disconnect();unsubscribe?.();d.remove();
    };
    doc.body.append(d);d.showModal();root.WFNavigationMotion?.reveal(d);
    doc.getElementById('wowSetupCard')?.remove();
    rememberOffer(identity(false));
    run(batch===true?()=>enableAll(true):inspect);
  }
  function rememberOffer(owner){
    offered.add(owner);
    try{localStorage.setItem(key+'.'+owner,'1');}catch{}
  }
  // Leave the inbox interactive on first sign-in. No permission request,
  // welcome dialog or enrollment action before the user selects one.
  function offer(list){
    if(inCall()||!ready()||doc.hidden||!list?.isConnected||!list.closest('#page-chat.active'))return;
    const owner=identity(false),scope=identity(),existing=doc.getElementById('wowSetupCard');
    if(existing?.belongsTo?.(scope))return;
    existing?.remove();
    if(offered.has(owner))return;
    try{if(localStorage.getItem(key+'.'+owner))return;}catch{}
    const w=words(),i=Math.max(0,languages.findIndex(k=>w===copy[k]));
    const card=doc.createElement('div'),review=doc.createElement('button'),allow=doc.createElement('button'),dismiss=doc.createElement('button');
    card.id='wowSetupCard';card.belongsTo=id=>id===scope;card.setAttribute('role','group');card.setAttribute('aria-label',w[0]);
    for(const b of [review,allow,dismiss])b.type='button';
    const title=doc.createElement('strong'),hint=doc.createElement('span');
    title.textContent=w[0];hint.id='wowSetupScope';hint.textContent=scopeLabel[i]+(port?withLocation[i]:'');
    review.append(title,hint);review.className='wow-setup-details';review.setAttribute('aria-haspopup','dialog');
    allow.className='wow-setup-start';allow.textContent=allLabel[i];allow.setAttribute('aria-describedby',hint.id);
    dismiss.textContent='×';dismiss.className='wow-setup-dismiss';dismiss.setAttribute('aria-label',w[6]);
    const valid=()=>card.isConnected&&scope===identity()&&ready();
    review.onclick=()=>{if(valid())open();};
    allow.onclick=()=>{if(valid())open(true);};
    dismiss.onclick=()=>{
      if(valid())rememberOffer(owner);
      card.remove();list.querySelector('button')?.focus({preventScroll:true});
    };
    card.append(review,allow,dismiss);list.before(card);
    root.WFNavigationMotion?.reveal?.(card);
  }
  root.WOWChatSetup=Object.freeze({label:lang=>words(lang)[0],offer,open});
})(window);
