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
    if(standalone&&root===root.top&&root.WowChatAccess?.postMessage&&root.navigator?.userAgent?.includes('WowLeave/1')){
      // An installed phone already owns its launcher. Keep sign-out a separate action.
      delete b.dataset.markChatInstall;
      b.dataset.wowLeave='chat';
      b.setAttribute('aria-haspopup','dialog');
      b.textContent=({ar:'مغادرة التطبيق',tr:'Uygulamadan çık',fr:'Quitter l’application',ru:'Закрыть приложение'})[(language||doc.documentElement.lang||'').split('-')[0]]||'Leave app';
      b.onclick=()=>{
        const group=b.closest('details');
        if(group)group.open=false;
        root.WowChatAccess.postMessage('leave');
      };
    }else if(standalone){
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
    if(!note){
      note=doc.createElement('section');note.id='wf-mark-chat-access';note.setAttribute('role','status');
      const signOut=doc.createElement('button');signOut.type='button';
      signOut.onclick=()=>root.WFAccountAccess?.requestLock?.();
      note.append(doc.createElement('p'),signOut);doc.body.append(note);
    }
    // Foreground verification may emit the same decision repeatedly. Preserve
    // focus and an in-progress tap, including during language changes.
    const words=copy(),[text,signOut]=note.children;
    if(text.textContent!==words[2])text.textContent=words[2];
    if(signOut.textContent!==words[3])signOut.textContent=words[3];
  }
  // The standalone shell hides all other routes, including the default dashboard.
  // A route request rejected during foreground verification must be retried only
  // after the same access checks used by the router are open again.
  function repair(){
    const account=root.WFAccountAccess,page=doc.getElementById('page-chat');
    if(doc.hidden||!page||doc.documentElement.dataset.wfAccountState!=='ready'||
       account?.isRevalidating?.()||!account?.actor?.()?.id||account.canRoute?.('chat')!==true)return false;
    if(!page.classList.contains('active')||doc.documentElement.classList.contains('wf-booting')){
      if(root.showPage?.('chat',false)===false||!page.classList.contains('active'))return false;
    }
    root.WFModules?.resumeChat?.();
    return true;
  }
  root.WOWChatResume=Object.freeze({repair});
  function resume(){if(!doc.hidden){access();repair();}}
  root.addEventListener('pageshow',resume);
  doc.addEventListener('visibilitychange',resume);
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
  root.addEventListener('wf-account-access-change',()=>{access();repair();});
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
    ar:['أذونات المحادثة','إشعارات الرسائل والمكالمات','الميكروفون للمكالمات والتسجيل','الكاميرا للفيديو','الموقع عند مشاركته','السماح بالتتابع','إغلاق','مسموح','غير مفعّل','إعدادات الهاتف','مكالمات شاشة القفل','الخلفية مقيّدة. من إعدادات الهاتف افتح بطارية واو شات واسمح بالعمل في الخلفية لتقليل انقطاع المكالمات.','يمكنك رفض أي طلب والمتابعة.','قد تعمل الكاميرا والميكروفون لحظيًا للتحقق دون تسجيل.','تفعيل التنبيهات','التنبيهات مرتبطة بالحساب','لم يكتمل الإعداد'],
    en:['Chat permissions','Message and call alerts','Microphone for calls and recordings','Camera for video','Location for sharing','Request in sequence','Close','Allowed','Not active','Phone settings','Lock screen calls','Background restricted. To reduce call interruptions, open phone settings and allow background use under WOW CHAT battery settings.','You can decline any request and continue.','Camera and mic may briefly turn on for verification. Nothing is recorded.','Enable alerts','Alerts linked to account','Setup incomplete'],
    tr:['Sohbet izinleri','Mesaj ve arama bildirimleri','Aramalar ve kayıtlar için mikrofon','Video için kamera','Konum paylaşımı','Sırayla iste','Kapat','İzin verildi','Etkin değil','Telefon ayarları','Kilit ekranında arama','Arka plan kısıtlı. Kesintileri azaltmak için telefon ayarlarında WOW CHAT pil bölümünden arka plan kullanımına izin verin.','Her isteği reddedip devam edebilirsiniz.','Kamera ve mikrofon kontrol için kısa süre açılabilir. Kayıt yapılmaz.','Bildirimleri aç','Bildirimler hesaba bağlı','Kurulum tamamlanmadı'],
    fr:['Autorisations','Alertes de messages et appels','Micro pour appels et enregistrements','Caméra pour la vidéo','Partage de position','Demander dans l’ordre','Fermer','Autorisé','Inactif','Réglages','Appels sur écran verrouillé','Arrière-plan limité. Pour limiter les coupures, autorisez l’activité en arrière-plan dans les réglages de batterie de WOW CHAT.','Vous pouvez refuser chaque demande.','Test bref de la caméra et du micro sans enregistrement.','Activer les alertes','Alertes liées au compte','Configuration incomplète'],
    ru:['Разрешения чата','Уведомления о сообщениях и звонках','Микрофон для звонков и записи','Камера для видео','Отправка геопозиции','Запросить по очереди','Закрыть','Разрешено','Неактивно','Настройки','Звонки на экране блокировки','Фоновая работа ограничена. Для более стабильных звонков разрешите фоновую работу в настройках батареи WOW CHAT.','Любой запрос можно отклонить.','Краткая проверка камеры и микрофона без записи.','Включить уведомления','Уведомления привязаны к аккаунту','Настройка не завершена']
  };
  const words=lang=>copy[(lang||doc.documentElement.lang).split('-')[0]]||copy.en;
  const ready=()=>doc.documentElement.dataset.wfAccountState==='ready'&&root.WFAccountAccess?.canRoute?.('chat')===true;
  let counter=0;
  const offered=new Set();
  // A quiet capability check must never consume a response to a user's permission request.
  const replies=new Map();
  const receiveNative=e=>replies.get(String(e.data).split(':',1)[0]+':')?.(e);
  const lockText={
    fix:['قد يرن الهاتف من دون ظهور أزرار الرد. فعّل عرض المكالمات بملء الشاشة.','If the phone rings without answer controls, allow full-screen calls.','Telefon çalıp yanıt ekranı açılmıyorsa tam ekran aramalara izin verin.','Si le téléphone sonne sans afficher les commandes, autorisez les appels en plein écran.','Если звонок слышен без кнопок ответа, разрешите полноэкранные вызовы.'],
    channel:['تنبيهات المكالمات الواردة','Incoming call alerts','Gelen arama bildirimleri','Alertes d’appels entrants','Входящие вызовы'],
    priority:['فعّل إشعارات المكالمات الواردة واضبط أهميتها على عالية مع الظهور على الشاشة.','Turn on incoming call alerts and select high importance with pop-up display.','Gelen arama bildirimlerini açın, yüksek önemi ve ekranda göstermeyi seçin.','Activez les appels entrants avec une importance élevée et l’affichage à l’écran.','Включите уведомления о входящих вызовах с высокой важностью и показом на экране.'],
    ready:['عرض المكالمات بملء الشاشة مفعّل','Full-screen call access is on','Tam ekran arama izni açık','Accès plein écran autorisé','Полноэкранные вызовы разрешены'],
    review:['ضبط شاشة الرد','Set up call display','Arama ekranını ayarla','Configurer l’affichage','Настроить показ вызовов']
  };
  const lockLabel=(lang,key)=>lockText[key][Math.max(0,languages.indexOf(lang))];
  let probing=false;
  const reviewed=new Set();
  async function checkLock(list){
    if(probing||!port||doc.hidden||!ready()||inCall()||!list?.isConnected||!list.closest('#page-chat.active')||doc.getElementById('wfChatAccess'))return;
    const scope=identity(),owner=identity(false);
    if(reviewed.has(owner)||doc.getElementById('wowCallDisplay'))return;
    probing=true;
    try{
      const state=await native('status',new AbortController().signal);
      if(!state.notifications||state.fullScreen!==false&&state.callChannel!==false||
        !ready()||scope!==identity()||doc.hidden||inCall()||!list.isConnected||doc.getElementById('wfChatAccess'))return;
      const lang=languages.find(k=>copy[k]===words())||'en';
      const card=doc.createElement('div'),review=doc.createElement('button'),dismiss=doc.createElement('button');
      card.id='wowCallDisplay';review.type=dismiss.type='button';review.setAttribute('aria-haspopup','dialog');
      review.textContent=lockLabel(lang,'review');dismiss.textContent='×';dismiss.setAttribute('aria-label',words()[6]);
      review.onclick=()=>{if(scope===identity()&&ready()&&!inCall())open();};
      dismiss.onclick=()=>{reviewed.add(owner);card.remove();list.querySelector('button')?.focus({preventScroll:true});};
      card.append(review,dismiss);list.before(card);
    }catch{/* Optional status only. No settings or permissions are opened here. */}
    finally{probing=false;}
  }
  function native(action,signal){
    return new Promise((resolve,reject)=>{
      const prefix=String(++counter)+':';
      function clear(){
        clearTimeout(timer);
        signal.removeEventListener('abort',abort);
        replies.delete(prefix);
        if(!replies.size&&port.onmessage===receiveNative)port.onmessage=null;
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
      replies.set(prefix,receive);port.onmessage=receiveNative;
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
    iosWrapper:['التنبيهات ورنين المكالمات عند إغلاق التطبيق غير متاحين في هذه النسخة. للتنبيهات، افتح واو شات في Safari وأضفه إلى الشاشة الرئيسية.','This build cannot receive alerts or ring for calls when closed. For alerts, open WOW CHAT in Safari and add it to your Home Screen.','Bu sürüm kapalıyken bildirim alamaz veya çalamaz. Bildirimler için WOW SOHBET’i Safari’de açıp Ana Ekrana ekleyin.','Cette version fermée ne peut ni recevoir les alertes ni sonner. Pour les alertes, ouvrez WOW TCHAT dans Safari et ajoutez-le à l’écran d’accueil.','В закрытом приложении этой версии нет уведомлений и звонков. Для уведомлений откройте ВАУ ЧАТ в Safari и добавьте его на экран «Домой».'],
    iosInstall:['في Safari اختر «مشاركة» ثم «إضافة إلى الشاشة الرئيسية». فعّل «فتح كتطبيق ويب» إن ظهر، ثم افتح واو شات من أيقونته لتفعيل التنبيهات.','In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown. Launch WOW CHAT from its icon to enable alerts.','Safari’de Paylaş, ardından Ana Ekrana Ekle’yi seçin. Varsa Web Uygulaması Olarak Aç’ı etkinleştirin. Bildirimler için WOW SOHBET’i simgesinden açın.','Dans Safari, touchez Partager puis Sur l’écran d’accueil. Si proposé, activez « Ouvrir comme app web ». Ouvrez WOW TCHAT depuis son icône pour activer les alertes.','В Safari выберите «Поделиться», затем «На экран Домой». Включите «Открыть как веб-приложение», если доступно. Запустите ВАУ ЧАТ с нового значка и включите уведомления.'],
    iosUnsupported:['تحتاج التنبيهات إلى iOS أو iPadOS 16.4 أو أحدث وتطبيق ويب يدعم الإشعارات.','Alerts require iOS or iPadOS 16.4 or later and a web app that supports push.','Bildirimler için iOS veya iPadOS 16.4 ya da üzeri ve bildirim destekleyen bir web uygulaması gerekir.','Les alertes nécessitent iOS ou iPadOS 16.4 ou ultérieur et une app web compatible avec les notifications.','Нужна версия iOS или iPadOS 16.4 или новее и веб-приложение с поддержкой уведомлений.'],
    iosDenied:['من إعدادات الجهاز، افتح «الإشعارات» واسمح بتنبيهات واو شات، ثم عُد إلى التطبيق.','In device Settings, open Notifications and allow alerts for WOW CHAT, then return here.','Ayarlar’da Bildirimler’i açıp WOW SOHBET bildirimlerine izin verin, ardından uygulamaya dönün.','Dans Réglages, ouvrez Notifications et autorisez celles de WOW TCHAT, puis revenez ici.','В настройках устройства откройте «Уведомления», разрешите их для ВАУ ЧАТ и вернитесь в приложение.'],
    iosLock:['للتنبيه عند القفل، راجع «شاشة القفل» و«التركيز» في إعدادات الجهاز.','For alerts while locked, check Lock Screen and Focus in device settings.','Kilitliyken bildirim almak için Kilit Ekranı ve Odak ayarlarını kontrol edin.','Pour les alertes en veille, vérifiez Écran verrouillé et Concentration dans Réglages.','Для оповещений при блокировке проверьте настройки экрана блокировки и фокусирования.'],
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
  const appleWeb=!port&&(/iP(?:hone|ad|od)/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function appleStatus(snap){
    if(!appleWeb)return '';
    // Presentation only. An app user agent never grants account or device access.
    if(/\bWowChatIOS\/\d+/i.test(navigator.userAgent))return 'wrapper';
    if(!navigator.standalone&&!root.matchMedia?.('(display-mode: standalone)').matches&&
       !root.matchMedia?.('(display-mode: fullscreen)').matches)return 'install';
    if(!root.Notification||!navigator.serviceWorker||!root.PushManager||!snap)return 'unsupported';
    if(root.Notification.permission==='denied')return 'denied';
    if(snap.status==='enabled'&&(!snap.bound||root.Notification.permission!=='granted'))return 'unlinked';
    return snap.status;
  }
  function open(batch=false,gesture){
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
    const callBox=add('section','',list);callBox.className='wow-call-display';callBox.hidden=true;
    const callHint=add('p','',callBox);callHint.setAttribute('aria-live','polite');
    const full=add('button',w[10],callBox),channel=add('button',lockLabel(lang,'channel'),callBox);
    full.dataset.callSetting='fullScreen';channel.dataset.callSetting='callChannel';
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
      line.onclick=event=>{if(!appleWeb||event.isTrusted)run(()=>ask([k]));};
    });
    const note=add('p','',list);note.setAttribute('role','status');
    const actions=add('div','',list);actions.className='wow-access-actions';
    const bind=add('button',w[14],actions),settings=add('button',w[9],actions);
    const pushText=key=>root.WFCallPushStatus?.text?.(key,lang)||'';
    const test=appleWeb&&pushText('test')?add('button',pushText('test'),actions):null;
    if(test)test.hidden=true;
    const start=add('button',w[5]);
    let state={},busy=false,failed=false,pending='',checked=false,testRequested=false,refreshPending=false;
    const blocked=new Set(),missing=new Set();
    const linked=snap=>state.notifications&&snap?.status==='enabled'&&snap.bound;
    function requestable(name){
      if(appleWeb&&name==='notifications'){
        const snap=push?.getSnapshot?.();
        return checked&&appleStatus(snap)==='ready'&&snap.canEnable===true;
      }
      if(state[name]||blocked.has(name)||missing.has(name)||!checked)return false;
      if(port)return true;
      if(name==='notifications')return !!root.Notification&&root.Notification.permission!=='denied'&&push?.getSnapshot?.().canEnable===true;
      return !!navigator.mediaDevices?.getUserMedia;
    }
    function paint(){
      const snap=push?.getSnapshot?.(),apple=appleStatus(snap);
      const enabled=appleWeb?apple==='enabled':linked(snap);
      const granted=name=>appleWeb&&name==='notifications'?enabled:state[name];
      const allowed=keys.filter(granted).length;
      if(appleWeb)d.dataset.pushState=apple;
      for(const name of blocked)if(state[name])blocked.delete(name);
      progress.value=allowed;count.textContent=allowed+' / '+keys.length;
      intro.hidden=allowed===keys.length;
      for(const [name,{line,badge}] of rows){
        const canAsk=requestable(name);
        const appleAlert=appleWeb&&name==='notifications';
        const value=pending===name?'waiting':granted(name)?'allowed':
          appleAlert?(apple==='denied'?'denied':['wrapper','install','unsupported'].includes(apple)?'unavailable':canAsk?'allow':'inactive'):
          blocked.has(name)?'denied':
          missing.has(name)?'unavailable':canAsk?'allow':'inactive';
        const label=({allowed:'✓ '+w[7],inactive:checked?w[8]:'…'})[value]||t(value);
        if(badge.textContent!==label)badge.textContent=label;
        line.dataset.state=value;line.disabled=busy||!canAsk;
      }
      let hint='';
      if(appleWeb&&enabled)hint=w[15]+'. '+t('iosLock');
      else if(apple==='wrapper')hint=t('iosWrapper');
      else if(apple==='install')hint=t('iosInstall');
      else if(apple==='unsupported')hint=t('iosUnsupported');
      else if(apple==='denied')hint=t('iosDenied');
      else if(apple==='unlinked')hint=t('unlinked');
      else if(enabled)hint=w[15];
      else if(snap?.status==='install')hint=t('install');
      else if(!snap?.canEnable&&(!port||state.notifications)){
        const status=snap?.status||'unsupported';
        hint=root.WFCallPushStatus?.describe?.({status})?.replace(/Mark Robot|مارك ربوت|Марк Робот/gi,root.WOWChatBrand?.name(lang)||'WOW CHAT')||t('unlinked');
      }else if(state.notifications)hint=t('unlinked');
      const blockedMedia=!port&&[...blocked].some(k=>!appleWeb||k!=='notifications');
      const messages=[failed?w[16]:'',state.restricted?w[11]:'',blockedMedia?t('blocked'):'',hint,
        testRequested&&enabled?pushText('testQueued'):''];
      const info=messages.filter(Boolean).join(' · ');
      if(note.textContent!==info)note.textContent=info;
      note.hidden=!info;settings.hidden=!port;full.hidden=!port||state.fullScreen!==false;
      channel.hidden=!port||state.callChannel!==false;
      callBox.hidden=!port||typeof state.fullScreen!=='boolean';
      callBox.dataset.ready=String(full.hidden&&channel.hidden);
      callHint.textContent=callBox.hidden?'':!full.hidden?lockLabel(lang,'fix'):!channel.hidden?lockLabel(lang,'priority'):lockLabel(lang,'ready');
      bind.hidden=appleWeb||!state.notifications||!snap?.canEnable||!port&&!root.Notification;
      if(test){
        test.hidden=!enabled||!snap.canTest||!push.test||testRequested;
        test.disabled=busy;
      }
      actions.hidden=bind.hidden&&settings.hidden&&(!test||test.hidden);
      const any=keys.some(requestable)||!bind.hidden,complete=allowed===keys.length&&enabled;
      const manual=appleWeb&&['wrapper','install','unsupported','denied'].includes(apple);
      const prompt=appleWeb&&requestable('notifications')&&!keys.slice(1).some(requestable)?w[14]:allLabel[languages.indexOf(lang)];
      start.dataset.action=any?'ask':complete||manual?'done':'check';
      start.textContent=busy?(pending?t('waiting'):t('checking')):any?prompt:complete?t('done'):manual?w[6]:t('retry');
      for(const n of [start,bind,full,channel,settings])n.disabled=busy;
      d.setAttribute('aria-busy',String(busy));
    }
    async function run(task){
      if(busy||!live())return;
      busy=true;failed=false;paint();
      try{await task();}catch{failed=true;}
      finally{
        pending='';busy=false;
        // A permissions result can predate the trip to Settings. Fold foreground
        // events into one quiet read, never another permission request.
        if(refreshPending&&live()){
          refreshPending=false;
          run(inspect);
        }else if(current())paint();
      }
    }
    async function inspect(){
      if(port)state=await request('status');
      else{
        state.notifications=root.Notification?.permission==='granted';
        blocked.clear();missing.clear();
        if(root.Notification?.permission==='denied')blocked.add('notifications');
        if(!root.Notification||['wrapper','install','unsupported'].includes(push?.getSnapshot?.().status))missing.add('notifications');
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
      const snap=push?.getSnapshot?.();
      if(!port&&root.Notification&&root.Notification.permission!=='denied'&&snap?.canEnable&&(!appleWeb||appleStatus(snap)==='ready')){
        pending='notifications';paint();
        try{await push.enable();}catch{failed=true;}
        if(!live())return;
        pending='';state.notifications=root.Notification.permission==='granted';
        if(root.Notification.permission==='denied')blocked.add('notifications');
      }
      if(firstRun)await inspect();
      if(live())await ask(port?keys:keys.slice(1));
    }
    if(test)test.onclick=event=>{
      if(!event.isTrusted||testRequested)return;
      run(async()=>{
        const snap=push?.getSnapshot?.();
        if(appleStatus(snap)!=='enabled'||!snap.canTest)return;
        await push.test();
        if(!current())return;
        testRequested=push.getSnapshot().feedback==='testQueued';
        failed=!testRequested;
      });
    };
    start.onclick=event=>{
      if(appleWeb&&!event.isTrusted)return;
      if(start.dataset.action==='done')return d.close();
      if(start.dataset.action==='ask')return run(()=>enableAll());
      return run(async()=>{blocked.clear();missing.clear();await inspect();if(live())await push?.refresh?.();});
    };
    for(const [b,action] of [[settings,'settings'],[full,'fullScreen'],[channel,'callChannel']])b.onclick=()=>run(async()=>{
      state=await request(action);
      if(live())await push?.refresh?.();
    });
    if(!appleWeb)bind.onclick=()=>run(async()=>{await push.enable();if(!port)state.notifications=root.Notification?.permission==='granted';});
    function guardAccess(){
      if(!current()){session.abort();if(d.open)d.close();}
      // An OS prompt or a trip to Settings can complete while the same account
      // is revalidating. Paint the current link after the guard opens again.
      else if(appleWeb&&!busy)paint();
    }
    const guard=new MutationObserver(guardAccess);
    guard.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
    const calls=doc.querySelector('.wf-calling');
    if(calls)guard.observe(calls,{attributes:true,attributeFilter:['class']});
    root.addEventListener('wf-account-access-change',guardAccess,{signal});
    doc.addEventListener('visibilitychange',()=>{
      if(!live())return;
      refreshPending=busy;
      if(!busy)run(inspect);
    },{signal});
    const unsubscribe=push?.subscribe?.(()=>{if(current()&&!busy)paint();});
    d.onclose=()=>{
      session.abort();guard.disconnect();unsubscribe?.();d.remove();
    };
    doc.body.append(d);d.showModal();root.WFNavigationMotion?.reveal(d);
    doc.getElementById('wowSetupCard')?.remove();
    reviewed.add(identity(false));doc.getElementById('wowCallDisplay')?.remove();
    rememberOffer(identity(false));
    run(batch===true&&(!appleWeb||gesture?.isTrusted===true)?()=>enableAll(true):inspect);
  }
  function rememberOffer(owner){
    offered.add(owner);
    try{localStorage.setItem(key+'.'+owner,'1');}catch{}
  }
  // Leave the inbox interactive on first sign-in. No permission request,
  // welcome dialog or enrollment action before the user selects one.
  function offer(list){
    if(port&&root.navigator?.userAgent?.includes('WowPermissions/1')){void checkLock(list);return;}
    if(root.WFAppPermissions?.initialChatOffer?.())return;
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
    allow.onclick=event=>{if(valid())open(true,event);};
    dismiss.onclick=()=>{
      if(valid())rememberOffer(owner);
      card.remove();list.querySelector('button')?.focus({preventScroll:true});
    };
    card.append(review,allow,dismiss);list.before(card);
    root.WFNavigationMotion?.reveal?.(card);
  }
  root.WOWChatSetup=Object.freeze({label:lang=>words(lang)[0],offer,open});
})(window);
