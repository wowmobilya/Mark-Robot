(() => {
  'use strict';
  const ui = window.WFDeviceUI, languages = ['ar','en','tr','fr','ru'];
  const copy = {
    welcomeTitle:['جهّز جهازك','Set up your device','Cihazınızı hazırlayın','Préparez votre appareil','Настройте устройство'],
    batteryTitle:['البطارية والعمل في الخلفية','Battery and background activity','Pil ve arka plan etkinliği','Batterie et activité en arrière-plan','Батарея и работа в фоне'],
    batteryIntro:[
      'أذونات الموقع منفصلة عن إعدادات البطارية. لا يمكن لهذه الصفحة قراءة تلك الإعدادات أو تغييرها.',
      'Site permissions are separate from battery settings. This page cannot read or change them.',
      'Site izinleri pil ayarlarından ayrıdır. Bu sayfa pil ayarlarınızı okuyamaz veya değiştiremez.',
      'Les autorisations du site sont distinctes des réglages de batterie. Cette page ne peut ni lire ni modifier ces réglages.',
      'Разрешения сайта и настройки батареи действуют отдельно. Эта страница не может проверить или изменить настройки батареи.'
    ],
    batteryAlerts:[
      'إذا تأخرت التنبيهات بعد تسجيل الدخول، تحقّق من تفعيلها في حسابك ولهذا الموقع في المتصفح.',
      'If alerts are late after sign-in, check notifications in your account and for this site in the browser.',
      'Girişten sonra bildirimler gecikirse hesabınızdaki bildirimleri ve tarayıcıda bu sitenin bildirim iznini kontrol edin.',
      'Si les alertes tardent après connexion, vérifiez les notifications du compte et celles du site dans le navigateur.',
      'Если оповещения приходят с задержкой после входа, проверьте уведомления в аккаунте и для этого сайта в браузере.'
    ],
    batterySteps:[
      'في إعدادات أندرويد، افتح «التطبيقات»، ثم اختر المتصفح أو تطبيق الويب المثبّت. ضمن «البطارية»، اسمح بالنشاط في الخلفية إذا كان مقيّدًا.',
      'In Android Settings, open Apps and choose your browser or installed web app. Under Battery, allow background activity if restricted.',
      'Android ayarlarında Uygulamalar bölümünden tarayıcınızı veya yüklü web uygulamasını seçin. Pil bölümünde kısıtlıysa arka plan etkinliğine izin verin.',
      'Dans les paramètres Android, ouvrez Applications et choisissez le navigateur ou l’appli web installée. Sous Batterie, autorisez l’activité en arrière-plan si elle est limitée.',
      'В настройках Android откройте «Приложения» и выберите браузер или установленное веб-приложение. В разделе «Батарея» разрешите работу в фоне, если она ограничена.'
    ],
    batteryNote:[
      'رفع القيود قد يزيد استهلاك البطارية ولا يضمن وصول كل تنبيه. بعد فرض الإيقاف، افتح التطبيق أو المتصفح من جديد.',
      'Removing limits may use more battery and cannot guarantee delivery. After a force stop, reopen the app or browser.',
      'Kısıtlamaları kaldırmak pil tüketimini artırabilir ve bildirim garantisi vermez. Zorla durdurduktan sonra uygulamayı veya tarayıcıyı yeniden açın.',
      'Lever les restrictions peut consommer plus de batterie sans garantir la réception. Après un arrêt forcé, rouvrez l’appli ou le navigateur.',
      'Снятие ограничений может увеличить расход заряда и не гарантирует доставку. После принудительной остановки снова откройте приложение или браузер.'
    ],
    browserBlocked:['راجع إذن هذا الموقع في المتصفح وأذونات المتصفح في إعدادات الهاتف.','Check site permissions in your browser and browser permissions in phone settings.','Tarayıcıda site izinlerini, telefon ayarlarında tarayıcı izinlerini kontrol edin.','Vérifiez les autorisations du site dans le navigateur et celles du navigateur dans les réglages du téléphone.','Проверьте разрешения сайта в браузере и разрешения браузера в настройках телефона.'],
    optional:['كل الأذونات اختيارية. حدّد ما تريد وسيطلب جهازك موافقتك لكل إذن على حدة.','All permissions are optional. Choose what to allow. Your device will ask for each permission separately.','Tüm izinler isteğe bağlıdır. Seçtiğiniz her izin için cihazınız ayrı onay ister.','Tout est facultatif. Votre appareil demandera votre accord pour chaque autorisation choisie.','Все разрешения необязательны. Устройство отдельно запросит каждое из выбранных разрешений.'],
    scanUse:['لمسح رموز QR.','Scan QR codes.','QR kodlarını taramak için.','Pour scanner les codes QR.','Для сканирования QR-кодов.'],
    alertsUse:['لتلقّي تنبيهات الحساب بعد الدخول.','Get account alerts after signing in.','Giriş yaptıktan sonra hesap bildirimleri için.','Pour recevoir les alertes après connexion.','Для уведомлений после входа.'],
    alertsLater:['راجع إعدادات الإشعارات بعد الدخول على جهاز متوافق.','Check notification settings after signing in on a supported device.','Uyumlu bir cihazda giriş yaptıktan sonra bildirim ayarlarına bakın.','Consultez les réglages des notifications après connexion sur un appareil compatible.','Проверьте настройки уведомлений после входа на совместимом устройстве.'],
    askAll:['تفعيل جميع الأذونات','Enable all permissions','Tüm izinleri etkinleştir','Activer toutes les autorisations','Включить все разрешения'],
    askSelected:['تفعيل المحدّد','Enable selected','Seçilenleri etkinleştir','Activer la sélection','Включить выбранные'],
    allowOne:['سماح','Allow','İzin ver','Autoriser','Разрешить'],
    again:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
    next:['متابعة','Continue','Devam','Continuer','Далее'],
    permissionsOff:['يمكنك تعديل الأذونات المحظورة من إعدادات جهازك.','Change blocked permissions in device settings.','Engellenen izinleri cihaz ayarlarından değiştirebilirsiniz.','Modifiez les autorisations bloquées dans les réglages de l’appareil.','Изменить заблокированные разрешения можно в настройках устройства.'],
    later:['لاحقًا','Not now','Daha sonra','Plus tard','Позже'],
    welcome:['فعّل ما تحتاجه على هذا الهاتف. يمكنك تعديل الأذونات لاحقًا من الإعدادات.','Choose what to enable on this phone. You can change permissions later in settings.','Bu telefonda ihtiyacınız olanları seçin. İzinleri daha sonra ayarlardan değiştirebilirsiniz.','Choisissez les fonctions à activer sur ce téléphone. Vous pourrez modifier les autorisations dans les réglages.','Выберите нужные функции на этом устройстве. Разрешения можно изменить позже в настройках.'],
    scan:['لمسح رموز QR. ينتهي الاختبار فورًا دون تسجيل.','For scanning QR codes. The check stops immediately without recording.','QR kodları taramak için. Test kaydetmeden hemen biter.','Pour scanner les QR codes. Le test s’arrête aussitôt, sans enregistrement.','Для сканирования QR-кодов. Проверка завершается сразу, без записи.'],
    fileTools:["فتح ملف أو تنزيله أو مشاركته", "Open, download or share a file", "Dosya aç, indir veya paylaş", "Ouvrir, télécharger ou partager un fichier", "Открыть, скачать или отправить файл"],
    myLocation:["الموقع الحالي", "Current location", "Geçerli konum", "Position actuelle", "Текущее местоположение"],
    findMe:["تحديد موقعي", "Find my location", "Konumumu bul", "Me localiser", "Определить местоположение"],
    locPersonal:["اعرض إحداثيات جهازك وافتحها في الخرائط.", "View your device coordinates and open them in Maps.", "Konumunuzu görün ve Haritalar’da açın.", "Consultez vos coordonnées et ouvrez la carte.", "Посмотрите координаты и откройте карту."],
    deviceSettings:["فتح إعدادات أذونات التطبيق", "Open app permission settings", "Uygulama izin ayarlarını aç", "Ouvrir les autorisations de l’application", "Открыть настройки разрешений приложения"],

    title:['أذونات التطبيق','App permissions','Uygulama izinleri','Autorisations de l’application','Разрешения приложения'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    intro:['اختر الميزة التي تريد استخدامها. يُغلق اختبار الكاميرا أو الميكروفون فورًا دون تسجيل أو إرسال.','Choose a feature to use. Camera and microphone checks stop immediately without recording or sending anything.','Kullanmak istediğiniz özelliği seçin. Kamera ve mikrofon testleri kayıt veya aktarım yapmadan hemen sona erer.','Choisissez une fonctionnalité. Les tests de la caméra et du micro s’arrêtent aussitôt, sans enregistrement ni envoi.','Выберите нужную функцию. Проверка камеры или микрофона сразу завершается, ничего не записывая и не отправляя.'],
    camera:['الكاميرا','Camera','Kamera','Caméra','Камера'], microphone:['الميكروفون','Microphone','Mikrofon','Microphone','Микрофон'],
    notifications:['الإشعارات','Notifications','Bildirimler','Notifications','Уведомления'], files:['الصور والملفات','Photos and files','Fotoğraflar ve dosyalar','Photos et fichiers','Фото и файлы'],
    location:['مشاركة الموقع','Location sharing','Konum paylaşımı','Partage de position','Передача местоположения'],
    cameraUse:['لمسح رمز QR ومكالمات الفيديو.','For scanning QR codes and video calls.','QR kod tarama ve görüntülü aramalar için.','Pour scanner les QR codes et passer des appels vidéo.','Для сканирования QR-кодов и видеозвонков.'],
    voiceMessageUse:['لتسجيل الرسائل الصوتية.','For recording voice messages.','Sesli mesaj kaydetmek için.','Pour enregistrer des messages vocaux.','Для записи голосовых сообщений.'],
    microphoneUse:['للمكالمات والرسائل الصوتية.','For calls and voice messages.','Aramalar ve sesli mesajlar için.','Pour les appels et les messages vocaux.','Для звонков и голосовых сообщений.'],
    filesUse:['تختار الصور أو الملفات عند إرفاقها. لا تحتاج إلى إذن دائم.','Choose photos or files when attaching them. No ongoing permission is needed.','Fotoğrafları veya dosyaları eklerken seçersiniz. Kalıcı izin gerekmez.','Choisissez les photos ou fichiers au moment de les joindre. Aucune autorisation permanente n’est nécessaire.','Вы выбираете фото или файлы при добавлении вложения. Постоянное разрешение не требуется.'],
    granted:['مسموح على الجهاز','Allowed on device','Cihazda izin verildi','Autorisé sur l’appareil','Разрешено на устройстве'],
    denied:['محظور على الجهاز','Blocked on device','Cihazda engellendi','Bloqué sur l’appareil','Заблокировано на устройстве'],
    prompt:['سيطلب الجهاز الإذن عند الحاجة','Device will ask when needed','Gerektiğinde cihaz izin ister','L’appareil demandera l’autorisation','Устройство запросит разрешение'],
    unknown:['حالة الإذن غير متاحة','Permission status unavailable','İzin durumu bilinmiyor','État de l’autorisation indisponible','Статус разрешения неизвестен'],
    unsupported:['غير متاح في هذه البيئة','Unavailable here','Burada kullanılamıyor','Indisponible ici','Здесь недоступно'],
    checkCamera:['اختبار الكاميرا','Test camera','Kamerayı dene','Tester la caméra','Проверить камеру'],
    checkMic:['اختبار الميكروفون','Test microphone','Mikrofonu dene','Tester le micro','Проверить микрофон'],
    timeout:['انتهت مهلة انتظار الإذن. أعد الاختبار عندما تكون جاهزًا.','The device did not respond. Start another check when ready.','Cihaz yanıt vermedi. Hazır olduğunuzda yeniden deneyin.','L’appareil n’a pas répondu. Relancez le test quand vous le souhaitez.','Устройство не ответило. При необходимости повторите проверку.'],
    waiting:['بانتظار استجابة الجهاز…','Waiting for the device…','Cihaz yanıtı bekleniyor…','En attente de l’appareil…','Ожидаем ответа устройства…'],
    tested:['نجح الاختبار وانتهى الالتقاط.','Check passed. Capture has stopped.','Test başarılı. Yakalama durduruldu.','Test réussi. La capture est arrêtée.','Проверка пройдена. Захват завершён.'],
    settings:['راجع أذونات هذا الموقع وإعدادات الخصوصية في جهازك، ثم أعد الاختبار.','Check permissions for this site and your device’s privacy settings, then test again.','Bu sitenin izinlerini ve cihazın gizlilik ayarlarını kontrol edip yeniden deneyin.','Vérifiez les autorisations du site et les réglages de confidentialité de l’appareil, puis réessayez.','Проверьте разрешения сайта и настройки конфиденциальности устройства, затем повторите проверку.'],
    missing:['لم يعثر الجهاز على المُدخل المطلوب. تحقّق من توصيله.','Your device could not find this input. Check that it is connected.','Cihaz bu girişi bulamadı. Bağlantısını kontrol edin.','Cette entrée est introuvable. Vérifiez son branchement.','Устройство ввода не найдено. Проверьте подключение.'],
    busy:['تعذّر استخدام هذا المُدخل. أغلق التطبيق الذي يستخدمه ثم أعد الاختبار.','This input could not be opened. Close any app using it and test again.','Bu giriş açılamadı. Kullanan uygulamayı kapatıp tekrar deneyin.','Impossible d’ouvrir cette entrée. Fermez l’application qui l’utilise puis réessayez.','Не удалось открыть устройство ввода. Закройте использующее его приложение и повторите проверку.'],
    account:['سجّل الدخول بحساب مؤهل لتفعيل إشعاراته على هذا الجهاز.','Sign in with an eligible account to enable its notifications on this device.','Bu cihazda hesap bildirimlerini açmak için yetkili bir hesapla giriş yapın.','Connectez-vous avec un compte autorisé pour activer ses notifications sur cet appareil.','Войдите в учётную запись с правом на уведомления, чтобы включить их на этом устройстве.'],
    iosPush:['للإشعارات على iPhone أو iPad، أضف التطبيق إلى الشاشة الرئيسية وافتحه من أيقونته. يتطلب ذلك إصدار 16.4 أو أحدث.','For notifications on iPhone or iPad, add the app to the Home Screen and open its icon. Requires iOS or iPadOS 16.4 or later.','iPhone veya iPad bildirimleri için uygulamayı Ana Ekrana ekleyip simgesinden açın. Sürüm 16.4 veya sonrası gerekir.','Sur iPhone ou iPad, ajoutez l’app à l’écran d’accueil et ouvrez son icône pour activer les notifications. Version 16.4 ou ultérieure requise.','Для уведомлений на iPhone или iPad добавьте приложение на экран «Домой» и откройте его со значка. Требуется версия 16.4 или новее.'],
    openAlerts:['إعداد إشعارات الحساب','Set up account notifications','Hesap bildirimlerini ayarla','Configurer les notifications du compte','Настроить уведомления аккаунта'],
    accountAlerts:['تحقّق من تسجيل هذا الجهاز في إعدادات إشعارات حسابك.','Check this device’s registration in your account notification settings.','Bu cihazın kaydını hesap bildirim ayarlarında kontrol edin.','Vérifiez l’enregistrement de cet appareil dans les réglages de notification du compte.','Проверьте регистрацию устройства в настройках уведомлений аккаунта.'],
    subscribed:['إشعارات هذا الحساب مفعّلة على الجهاز.','Notifications for this account are enabled on this device.','Bu hesap için bildirimler cihazda etkin.','Les notifications de ce compte sont activées sur cet appareil.','Уведомления этой учётной записи включены на устройстве.'],
    locUse:['تشارك موقعك الحالي مرة واحدة بعد مراجعة التفاصيل وتأكيد الإرسال.','Share your current location once after reviewing the details and confirming.','Ayrıntıları inceleyip onayladıktan sonra güncel konumunuzu bir kez paylaşın.','Partagez votre position actuelle une seule fois, après vérification et confirmation.','Передайте текущее местоположение один раз после проверки данных и подтверждения.'],
    locAccount:['سجّل الدخول بحساب شركتك لمشاركة موقعك مع الإدارة.','Sign in to your company account to share your location with management.','Yönetimle konum paylaşmak için şirket hesabınıza giriş yapın.','Connectez-vous au compte de votre entreprise pour partager votre position avec la direction.','Войдите в аккаунт компании, чтобы поделиться местоположением с руководством.'],
    shareLocation:['مشاركة موقعي مع الإدارة','Share my location with management','Konumumu yönetimle paylaş','Partager ma position avec la direction','Передать моё местоположение руководству']
  };
  const mounted = new WeakMap(), pending = new Map();
  let active = null, bridgeBusy = false, chatOffer = false;
  const business = () => ['accounting','showroom'].includes(window.WFBusinessApp);
  const wrapper = () => window.WowChatAccess || window.flutter_inappwebview || window.MarkDeviceFiles ||
    /\b(?:wv|WowPermissions|WowChatIOS|AndroidBusiness|BusinessPermissions|MarkBusiness|WowChatAndroid|MarkRobotAndroid|WowManagementAndroid|WowFullAndroid)\b/i.test(navigator.userAgent);
  function batteryHelp(parent,t) {
    if (window !== window.top || ui.device(navigator) !== 'android' || wrapper()) return;
    const help = ui.element('details','wf-permission-battery');
    const summary = ui.element('summary');
    summary.tabIndex = 0; // Include the disclosure in the device dialog's keyboard focus loop.
    summary.append(ui.icon('android'),ui.element('span','',t('batteryTitle')));
    const steps = ui.element('ol');
    steps.append(ui.element('li','',t('batteryAlerts')),ui.element('li','',t('batterySteps')));
    help.append(summary,ui.element('p','',t('batteryIntro')),steps,ui.element('p','',t('batteryNote')));
    help.addEventListener('toggle',()=>{
      if (help.open) summary.scrollIntoView({block:'start',behavior:'instant'});
    });
    parent.append(help);
  }
  function mediaPurpose(kind, cameraOnly = false) {
    if (window.WFAndroidEdition?.management || business()) return kind === 'camera' ? 'scanUse' : 'voiceMessageUse';
    return kind === 'camera' && cameraOnly ? 'scanUse' : kind + 'Use';
  }
  const businessBridge = () => business() && window.top === window && navigator.userAgent.includes('BusinessPermissions/1') &&
    typeof window.flutter_inappwebview?.callHandler === 'function';
  async function openBusiness(event,trigger) {
    if (bridgeBusy || !(event instanceof Event) || !event.isTrusted || event.type !== 'click' || event.currentTarget !== trigger) return false;
    bridgeBusy = true;
    try { return await window.flutter_inappwebview.callHandler('businessPermissions') === true; }
    catch { return false; }
    finally { bridgeBusy = false; }
  }
  function word(key,lang) { return copy[key][languages.indexOf(lang)]; }
  function mount(button, options = {}) {
    if (!button || mounted.has(button)) return;
    button.type = 'button'; button.dataset.wfAppPermissions = '';
    button.classList.add('wf-permissions-trigger'); button.setAttribute('aria-controls','wfAppPermissions'); button.setAttribute('aria-haspopup','dialog');
    const label = ui.element('span','',word('title',ui.language(options.language?.())));
    const icon=ui.icon('settings');
    const glyph=options.navigation?ui.element('span','nav-icon'):icon;
    if(options.navigation)glyph.append(icon);
    mounted.set(button,{label,language:options.language});button.replaceChildren(glyph,label);
    button.addEventListener('click',event=>{
      if(!options.allowed||options.allowed())open(button,event);
    });
  }
  function refreshButtons() {
    for (const button of document.querySelectorAll('[data-wf-app-permissions]')) {
      const data = mounted.get(button);
      if (data) data.label.textContent = word('title',ui.language(data.language?.())); else mount(button);
    }
  }
  function row(view, name, symbol, label, description) {
    const section = ui.element('section','wf-permission-row'); section.dataset.permission = name;
    const glyph = ui.element('span','wf-permission-icon'); glyph.append(ui.icon(symbol));
    const heading = ui.element('h3','',view.t(label)), state = ui.element('p','wf-permission-state');
    const detail = ui.element('p','wf-permission-description',description ? view.t(description) : '');
    const action = ui.element('button','wf-permission-action'); action.type = 'button'; action.hidden = true;
    const feedback = ui.element('p','wf-permission-feedback'); feedback.setAttribute('role','status');
    const body = ui.element('div','wf-permission-body'); body.append(heading,state,detail,action,feedback);
    section.append(glyph,body); view.list.append(section);
    return {section,state,detail,action,feedback};
  }
  function locked() { return ['locked','checking'].includes(document.documentElement.dataset.wfAccountState); }
  function signedIn() { return !locked() && window.WFCloud?.getSnapshot?.()?.authenticated === true; }
  function mediaAvailable() { return window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function'; }
  function setState(view,key,state) {
    const item = view.rows[key];
    item.state.textContent = view.t(state);
    item.state.dataset.state = state;
  }
  const managementPort=()=>window.top===window&&window.WFAndroidEdition?.management===true&&
    navigator.userAgent.includes('WowManagementAndroid/1')&&window.WowManagementPermissionStatus;
  function watchManagement(view,port) {
    let sequence=0;
    function read(){
      if(active!==view||document.hidden)return;
      try{port.postMessage(String(++sequence));}catch{}
    }
    const reply=event=>{
      if(active!==view)return;
      let result;
      try{result=JSON.parse(event.data);}catch{return;}
      if(result.id!==String(sequence))return;
      for(const key of ['camera','microphone','notifications','location'])
        view.states[key]=typeof result[key]==='boolean'?(result[key]?'granted':'denied'):'unknown';
      paint(view);
    };
    port.onmessage=reply;
    window.addEventListener('focus',read);
    document.addEventListener('visibilitychange',read);
    view.cleanups.push(()=>{
      if(port.onmessage===reply)port.onmessage=null;
      window.removeEventListener('focus',read);
      document.removeEventListener('visibilitychange',read);
    });
    read();
  }
  function paint(view) {
    if (active !== view) return;
    const {t,rows,states} = view;
    for (const kind of ['camera','microphone']) {
      const item = rows[kind];
      if (!item) continue;
      setState(view,kind,view.management||mediaAvailable() ? states[kind] || 'unknown' : 'unsupported');
      item.action.hidden = !mediaAvailable(); item.action.disabled = pending.has(kind);
      item.feedback.textContent = pending.has(kind) ? t('waiting') : view.feedback[kind] ? t(view.feedback[kind]) : states[kind] === 'denied' ? t('settings') : '';
    }
    const apple = ['iphone','ipad'].includes(ui.device(navigator));
    const home = navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
    const permission = window.Notification?.permission;
    setState(view,'notifications',view.management?states.notifications||'unknown':
      ({granted:'granted',denied:'denied',default:'prompt'})[permission] || 'unsupported');
    if(view.management&&rows['personal-location'])setState(view,'personal-location',states.location||'unknown');
    const account = signedIn(), push = account ? window.WFPush?.getSnapshot?.() : null;
    const eligible = account && push && push.status !== 'account' && window.WFAccountAccess?.can?.('@route:notifications') === true;
    const notification = rows.notifications;
    const explanation = [];
    if (apple && !home) explanation.push(t('iosPush'));
    if (!eligible) explanation.push(t('account'));
    else if (permission === 'denied') explanation.push(t('settings'));
    else explanation.push(t(push.status === 'enabled' && push.bound ? 'subscribed' : 'accountAlerts'));
    notification.detail.textContent = explanation.join(' ');
    notification.action.hidden = !(eligible && typeof window.showPage === 'function');
  }
  async function watchPermission(view,key,name) {
    try {
      const permission = await navigator.permissions?.query({name});
      if (!permission || active !== view) return;
      function update() { if (active === view) { view.states[key] = ['granted','denied','prompt'].includes(permission.state) ? permission.state : 'unknown'; paint(view); } }
      permission.addEventListener?.('change',update);
      view.cleanups.push(() => permission.removeEventListener?.('change',update));
      update();
    } catch { /* Some engines expose Permissions without supporting this descriptor. */ }
  }
  async function testMedia(view,kind) {
    if (active !== view || !mediaAvailable() || pending.has(kind)) return;
    const attempt = Symbol(kind);
    pending.set(kind,attempt); paint(view);
    function finish(result) {
      if (pending.get(kind) !== attempt) return;
      pending.delete(kind);
      if (active === view) view.feedback[kind] = result;
      if (active) paint(active);
    }
    const deadline = setTimeout(() => finish('timeout'),30000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video:kind === 'camera',audio:kind === 'microphone'});
      const tracks = stream.getTracks();
      let usable = false;
      try { usable = tracks.some(track => track.kind === (kind === 'camera' ? 'video' : 'audio') && track.readyState !== 'ended'); }
      finally { for (const track of tracks) { try { track.stop(); } catch {} } }
      finish(usable ? 'tested' : 'missing');
    } catch (error) {
      finish(({NotAllowedError:'settings',SecurityError:'settings',NotFoundError:'missing',DevicesNotFoundError:'missing'})[error?.name] || 'busy');
    } finally {
      clearTimeout(deadline);
    }
  }
  function open(trigger,event) {
    if (active || bridgeBusy) return false;
    if (businessBridge()) return openBusiness(event,trigger);
    return show(trigger);
  }
  function show(trigger,initial = false) {
    const lang = ui.language(mounted.get(trigger)?.language?.()), t = key => word(key,lang);
    const view = {t,states:{},rows:{},feedback:{},cleanups:[],management:managementPort()};
    active = view;
    const dialog = ui.dialog(trigger,'wfAppPermissions',lang,t('close'),() => {
      active = null;
      for (const cleanup of view.cleanups) cleanup();
    });
    view.dialog = dialog; dialog.title.textContent = t('title');
    const intro = ui.element('p','wf-device-description',t(initial || business() ? 'welcome' : 'intro'));
    view.list = ui.element('div','wf-permission-list');
    dialog.panel.append(intro,view.list);
    const kinds = business() ? ['camera'] : ['camera','microphone'];
    for (const kind of kinds) {
      const item = row(view,kind,kind,kind,business() ? 'scan' : mediaPurpose(kind)); view.rows[kind] = item;
      item.action.textContent = t(kind === 'camera' ? 'checkCamera' : 'checkMic');
      item.action.addEventListener('click',() => testMedia(view,kind));
    }
    const alerts = row(view,'notifications','bell','notifications'); view.rows.notifications = alerts;
    alerts.action.textContent = t('openAlerts');
    alerts.action.addEventListener('click',() => {
      if (!signedIn() || !window.WFAccountAccess?.can?.('@route:notifications') || window.WFPush?.getSnapshot?.()?.status === 'account') return paint(view);
      dialog.dismiss(); window.showPage?.('notifications');
    });
    if (initial) {
      dialog.node.dataset.initial = '';
      batteryHelp(dialog.panel,t);
      const later = ui.element('button','wf-device-secondary',t('later'));
      later.type = 'button'; later.addEventListener('click',dialog.dismiss);
      dialog.panel.append(later);
    } else {
      const files = row(view,'files','files','files','filesUse'); files.state.hidden = true;
      function openTool(item,mode,label){
        item.action.textContent=t(label);
        item.action.hidden=false;
        item.action.addEventListener('click',()=>{
          if(!window.MarkDeviceTools){item.feedback.textContent=t('unsupported');return;}
          dialog.dismiss();
          window.MarkDeviceTools.open(mode,trigger);
        });
      }
      openTool(files,'files','fileTools');
      const location=row(view,'personal-location','location','myLocation','locPersonal');
      location.state.hidden=!view.management;
      view.rows['personal-location']=location;
      openTool(location,'location','findMe');
      if(window.MarkDeviceFiles?.postMessage){
        const settings=ui.element('button','wf-permission-action',t('deviceSettings'));settings.type='button';
        settings.addEventListener('click',()=>window.MarkDeviceFiles.postMessage(JSON.stringify({action:'appSettings'})));
        dialog.panel.append(settings);
      }
    }
    const refresh = () => paint(view);
    window.addEventListener('focus',refresh); view.cleanups.push(() => window.removeEventListener('focus',refresh));
    const observer = new MutationObserver(() => {
      if (initial ? (locked() !== !!trigger) : trigger && !trigger.getClientRects().length) dialog.dismiss(); else refresh();
    });
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
    view.cleanups.push(() => observer.disconnect());
    const unsubscribe = window.WFPush?.subscribe?.(refresh);
    if (typeof unsubscribe === 'function') view.cleanups.push(unsubscribe);
    paint(view);
    if(view.management)watchManagement(view,view.management);
    else for (const kind of kinds) void watchPermission(view,kind,kind);
    return true;
  }
  // The installed web app may explain the controls at startup. Device permission
  // prompts remain on their individual buttons, never in this startup path.
  function offerInstalled() {
    const chat = window.WFMarkChatApp === true, app = chat ? 'chat' : window.WFBusinessApp;
    const home = navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
    const linked = () => !!location.search || !!location.hash ||
      !['/'+app,'/'+app+'/','/'+app+'/index.html'].includes(location.pathname);
    if ((!chat && !business()) || !home || window !== window.top || ui.device(navigator) === 'desktop' ||
        wrapper() || linked() || /[?#]/.test(performance.getEntriesByType?.('navigation')?.[0]?.name || '')) return;
    const key = 'wow.permissions.intro.v1.' + app;
    try { if (localStorage.getItem(key)) return; } catch {}
    const html = document.documentElement;
    const inCall = () => !!document.querySelector('.wf-calling-active,.wf-calling-panel[open]:not([hidden])');
    const interaction = new AbortController();
    const interrupted = () => interaction.signal.aborted || active || linked() || wrapper() || document.hidden || inCall() ||
      document.querySelector('dialog[open]:not([hidden])');
    async function needed() {
      if (window.Notification?.permission === 'default' || signedIn() && window.WFPush?.getSnapshot?.()?.canEnable) return true;
      if (!mediaAvailable()) return false;
      for (const name of chat ? ['camera','microphone'] : ['camera']) {
        try { if ((await navigator.permissions?.query({name}))?.state !== 'granted') return true; }
        catch { return true; }
      }
      return false;
    }
    const gate = new MutationObserver(ready);
    const deadline = setTimeout(stop,15000);
    for (const type of ['keydown','pointerdown','pagehide']) {
      window.addEventListener(type,stop,{capture:true,signal:interaction.signal});
    }
    function stop() {
      clearTimeout(deadline);interaction.abort();gate.disconnect();
      document.removeEventListener('visibilitychange',ready);
    }
    function ready() {
      const state = html.dataset.wfAccountState;
      // The shared shell intentionally keeps wf-booting while its login lock is visible.
      if (document.hidden || html.hasAttribute('data-wf-startup') || (state === 'ready' && html.classList.contains('wf-booting')) ||
          !['locked','ready'].includes(state)) return;
      gate.disconnect();
      document.removeEventListener('visibilitychange',ready);
      requestAnimationFrame(async () => {
        try {
          // The login sheet owns the signed-out flow when present; never stack two prompts.
          if (state === 'locked' && window.WFPermissionWelcome?.ownsLogin) return;
          if (interrupted() || !await needed() || interrupted() || state !== html.dataset.wfAccountState) return;
          if (chat && state === 'ready') {
            if (!signedIn() || !window.WOWChatSetup?.open) return;
            window.WOWChatSetup.open();
            if (!document.querySelector('#wfChatAccess[open]')) return;
            chatOffer = true;
          } else {
            const lock = state === 'locked' ? document.getElementById('wfAccountLock') : null;
            if (state === 'locked' && !lock || state === 'ready' && !signedIn()) return;
            show(lock,true);
          }
          try { localStorage.setItem(key,'1'); } catch {}
        } finally { stop(); }
      });
    }
    gate.observe(html,{attributes:true,attributeFilter:['class','data-wf-account-state','data-wf-startup']});
    document.addEventListener('visibilitychange',ready);
    ready();
  }
  // The startup coordinator supplies only the permissions supported by this app.
  // No account registration or native permission check runs on presentation.
  let welcome;
  function openWelcome({kinds=[],states={},request,done,settings}={}) {
    if (welcome) return welcome;
    const lang=ui.language(), t=key=>word(key,lang);
    const available=[...new Set(kinds)].filter(key=>['camera','microphone','notifications'].includes(key));
    const rows=[], lock=document.getElementById('wfAccountLock');
    let closed=false,running=false,disposed=false;
    const trigger=lock?.querySelector('#wfAccountLanguage')||lock;
    const dialog=ui.dialog(trigger,'wfPermissionWelcome',lang,t('close'),()=>{
      closed=true;welcome=null;delete dialog.node.dataset.welcomeActive;
      if(!disposed)done?.();
    });
    welcome={dispose(){disposed=true;dialog.dismiss();}};
    dialog.node.dataset.welcomeApp=window.WFMarkChatApp?'chat':business()?window.WFBusinessApp:'mark';
    dialog.title.textContent=t('welcomeTitle');
    const section=ui.element('div','wf-welcome-options');
    const intro=ui.element('p','wf-device-description',t('optional'));
    intro.id='wfPermissionWelcomeIntro';dialog.node.setAttribute('aria-describedby',intro.id);
    dialog.panel.append(intro);
    function button(caption,style,action){
      const control=ui.element('button',style,t(caption));control.type='button';
      if(action)control.dataset.welcomeAction=action;
      return control;
    }
    const eligible=state=>state==='prompt'||state==='unknown';
    const normalize=state=>['granted','denied','unsupported','prompt'].includes(state)?state:'unknown';
    for(const kind of available){
      const row=ui.element('div','wf-welcome-row'),label=ui.element('label','wf-welcome-label');
      const glyph=ui.element('span','wf-permission-icon');
      glyph.append(ui.icon(kind==='notifications'?'bell':kind));
      const info=ui.element('span','wf-welcome-info');
      const purpose=kind==='notifications'?'alertsUse':mediaPurpose(kind,!available.includes('microphone'));
      const description=ui.element('span','wf-welcome-use',t(purpose));
      description.id='wfWelcomeUse-'+kind;
      const state=normalize(states[kind]),pick=ui.element('input');
      pick.type='checkbox';pick.checked=eligible(state);pick.dataset.welcomeSelect=kind;
      pick.setAttribute('aria-label',t(kind));pick.setAttribute('aria-describedby',description.id);
      pick.onchange=paintWelcome;
      const one=button('allowOne','wf-welcome-allow');one.dataset.welcomeRequest=kind;
      one.setAttribute('aria-describedby',description.id);
      const status=ui.element('span','wf-permission-state');status.setAttribute('role','status');
      const item={kind,state,row,pick,one,status,description,attempted:false};
      one.onclick=event=>{if(event.isTrusted)run([item]);};
      info.append(ui.element('strong','',t(kind)),description,status);
      label.append(glyph,info,pick);row.append(label,one);section.append(row);rows.push(item);
    }
    const blocked=ui.element('p','wf-device-description',t(wrapper()?'permissionsOff':'browserBlocked'));
    const configure=button('deviceSettings','wf-device-secondary','settings');
    section.append(blocked,configure);
    batteryHelp(section,t);
    const footer=ui.element('div','wf-welcome-footer'),feedback=ui.element('p','wf-welcome-status');
    feedback.setAttribute('role','status');
    const start=button('askSelected','wf-device-primary','start'),later=button('later','wf-device-secondary','later');
    const selected=()=>rows.filter(r=>eligible(r.state)&&r.pick.checked);
    start.onclick=event=>{
      if(!event.isTrusted)return;
      // Browser notification prompts need the original tap, before any await.
      run(selected().sort((a,b)=>Number(b.kind==='notifications')-Number(a.kind==='notifications')));
    };
    later.onclick=dialog.dismiss;
    footer.append(feedback,start,later);dialog.panel.append(section,footer);
    function paintWelcome(){
      for(const r of rows){
        const ask=eligible(r.state);
        r.row.dataset.state=r.state;
        r.row.dataset.selected=String(ask&&r.pick.checked);
        r.one.hidden=r.pick.hidden=!ask;
        r.one.disabled=r.pick.disabled=running||!ask;
        r.one.textContent=t(r.attempted?'again':'allowOne');
        r.one.setAttribute('aria-label',r.one.textContent+' · '+t(r.kind));
        r.status.hidden=ask&&!r.attempted;
        r.status.dataset.state=r.state;
        if(r.status.textContent!==t(r.state))r.status.textContent=t(r.state);
        if(r.kind==='notifications')r.description.textContent=t(r.state==='unsupported'?'alertsLater':'alertsUse');
      }
      const denied=rows.some(r=>r.state==='denied');
      const remaining=rows.filter(r=>eligible(r.state)).length;
      const count=selected().length;
      configure.hidden=!denied||typeof settings!=='function';
      configure.disabled=running;
      blocked.hidden=!denied||!configure.hidden;
      start.hidden=!remaining;
      start.textContent=t(count===remaining?'askAll':'askSelected');
      start.disabled=running||!count;
      later.textContent=t(remaining||running?'later':'next');
      later.className=start.hidden?'wf-device-primary':'wf-device-secondary';
    }
    function live(){return !closed&&dialog.node.isConnected&&dialog.node.open;}
    function setRunning(value){
      running=value;
      if(value)dialog.node.dataset.welcomeActive='true';
      else delete dialog.node.dataset.welcomeActive;
      paintWelcome();
    }
    async function run(queue){
      if(!live()||running||!queue.length)return;
      setRunning(true);
      for(const r of queue){
        if(!live())return;
        feedback.textContent=t(r.kind)+' · '+t('waiting');
        try{ r.state=normalize(await request(r.kind)); }catch{ r.state='unknown'; }
        if(!live())return;
        r.attempted=true;r.pick.checked=false;
        paintWelcome();
      }
      setRunning(false);
      feedback.textContent='';
      if(!dialog.node.contains(document.activeElement))later.focus({preventScroll:true});
    }
    configure.onclick=async event=>{
      if(!event.isTrusted||!live()||running||typeof settings!=='function')return;
      setRunning(true);
      try{
        const updated=await settings();
        if(!live())return;
        for(const r of rows)if(updated?.[r.kind])r.state=normalize(updated[r.kind]);
        feedback.textContent='';
      }catch{if(live())feedback.textContent=t('permissionsOff');}
      finally{if(live())setRunning(false);}
    };
    paintWelcome();
    window.WFNavigationMotion?.reveal(dialog.panel);
    return welcome;
  }
  window.WFAppPermissions = Object.freeze({mount,open,openWelcome,initialChatOffer:()=>chatOffer && !!document.querySelector('#wfChatAccess[open]')});
  new MutationObserver(refreshButtons).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  refreshButtons();
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded',offerInstalled,{once:true});
  else offerInstalled();
})();
