(() => {
  'use strict';
  const locales = ['ar','en','tr','fr','ru'];
  const copy = {
    preparing:['جارٍ التحقق من تطبيق شركتك…','Checking your company’s app…','Şirket uygulaması doğrulanıyor…','Vérification de l’application de votre société…','Проверяем приложение вашей компании…'],
    companyError:['تعذّر التحقق من هوية تطبيق الشركة. تحقّق من الاتصال ثم أعد المحاولة.','Could not verify your company’s app. Check your connection and try again.','Şirket uygulaması doğrulanamadı. Bağlantıyı kontrol edip yeniden deneyin.','Impossible de vérifier l’application de votre société. Vérifiez la connexion et réessayez.','Не удалось проверить приложение компании. Проверьте подключение и повторите попытку.'],
    retry:['إعادة المحاولة','Try again','Yeniden dene','Réessayer','Повторить'],
    businessAPK:['تنزيل نسخة أندرويد','Download for Android','Android için indir','Télécharger pour Android','Скачать для Android'],
    apk:['تنزيل واو شات لأندرويد (APK)','Download WOW CHAT for Android (APK)','Android için WOW SOHBET indir (APK)','Télécharger WOW TCHAT pour Android (APK)','Скачать ВАУ ЧАТ для Android (APK)'],
    app:['إضافة كتطبيق','Add as an app','Uygulama olarak ekle','Ajouter comme application','Добавить как приложение'],
    company:['تثبيت برنامج الشركة','Install company app','Şirket uygulamasını yükle','Installer l’application de la société','Установить приложение компании'],
    admin:['تثبيت تطبيق الإدارة','Install admin app','Yönetim uygulamasını yükle','Installer l’application admin','Установить приложение управления'],
    desktop:['الكمبيوتر','Computer','Bilgisayar','Ordinateur','Компьютер'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    direct:['متابعة التثبيت','Continue to install','Yüklemeye devam et','Continuer l’installation','Продолжить установку'],
    ready:['يمكن لجهازك فتح نافذة التثبيت الآن. أكّد اختيارك فيها.','Your device can open the install window now. Confirm your choice there.','Cihazınız yükleme penceresini açabilir. Seçiminizi o pencerede onaylayın.','Votre appareil peut ouvrir la fenêtre d’installation. Confirmez votre choix dans cette fenêtre.','Устройство может открыть окно установки. Подтвердите выбор в этом окне.'],
    steps:['عرض خطوات جهازي','Show device steps','Cihaz adımlarını göster','Voir les étapes pour cet appareil','Показать шаги для устройства'],
    waiting:['بانتظار اختيارك في نافذة الجهاز…','Waiting for your choice on the device…','Cihazdaki seçiminiz bekleniyor…','En attente de votre choix sur l’appareil…','Ожидаем вашего выбора в окне устройства…'],
    accepted:['وافق الجهاز على طلب التثبيت.','The device accepted your install request.','Cihaz yükleme isteğinizi kabul etti.','L’appareil a accepté la demande d’installation.','Устройство приняло запрос на установку.'],
    finished:['اكتملت عملية التثبيت على هذا الجهاز.','Installed on this device.','Bu cihaza yüklendi.','Application installée sur cet appareil.','Приложение установлено на этом устройстве.'],
    completed:['أكمل الجهاز طلب فتح التطبيق أو تثبيته.','Your device handled the request to open or install the app.','Cihaz uygulamayı açma veya yükleme isteğini işledi.','L’appareil a traité la demande d’ouverture ou d’installation.','Устройство обработало запрос на открытие или установку.'],
    dismissed:['أُغلقت نافذة التثبيت. يمكنك استخدام الخطوات أدناه.','The install window was closed. You can use the steps below.','Yükleme penceresi kapatıldı. Aşağıdaki adımları kullanabilirsiniz.','La fenêtre d’installation a été fermée. Vous pouvez suivre les étapes ci-dessous.','Окно установки закрыто. Можно выполнить действия ниже.'],
    failed:['تعذّر فتح نافذة التثبيت. جرّب الخطوات أدناه.','The install window is unavailable. Try the steps below.','Yükleme penceresi açılamadı. Aşağıdaki adımları deneyin.','La fenêtre d’installation est indisponible. Suivez les étapes ci-dessous.','Окно установки недоступно. Попробуйте выполнить действия ниже.'],
    share:['افتح «مشاركة» من شريط الأدوات أو من قائمة الصفحة.','Open Share in the toolbar or page menu.','Araç çubuğunda veya sayfa menüsünde Paylaş’a dokunun.','Touchez Partager dans la barre d’outils ou dans le menu de la page.','Нажмите «Поделиться» на панели инструментов или в меню страницы.'],
    home:['اختر «إضافة إلى الشاشة الرئيسية». مرّر لأسفل أو اضغط «المزيد» عند الحاجة.','Choose Add to Home Screen. Scroll down or tap More if needed.','Ana Ekrana Ekle’yi seçin. Gerekirse aşağı kaydırın veya Daha Fazla’ya dokunun.','Choisissez Sur l’écran d’accueil. Faites défiler la liste ou touchez Plus si nécessaire.','Выберите «На экран “Домой”». При необходимости прокрутите список или нажмите «Ещё».'],
    webapp:['فعّل «فتح كتطبيق ويب» إذا ظهر، ثم اضغط «إضافة».','Turn on Open as Web App if shown, then tap Add.','Görünüyorsa Web Uygulaması Olarak Aç’ı etkinleştirin ve Ekle’ye dokunun.','Si l’option apparaît, activez Ouvrir comme app web, puis touchez Ajouter.','Если доступно, включите «Открывать как веб-приложение», затем нажмите «Добавить».'],
    iphoneHelp:['إذا غاب الخيار في Safari، افتح «تعديل الإجراءات» أسفل قائمة المشاركة وأضِفه. إذا لم تتوفر قائمة مشاركة، افتح الصفحة في Safari.','If the option is missing in Safari, use Edit Actions at the bottom of Share to add it. If there is no Share menu, open this page in Safari.','Safari’de seçenek yoksa Paylaş menüsünün altındaki Eylemleri Düzenle ile ekleyin. Paylaş menüsü yoksa sayfayı Safari’de açın.','Dans Safari, si l’option manque, ajoutez-la via Modifier les actions au bas du menu Partager. Si ce menu est absent, ouvrez la page dans Safari.','Если команды нет в Safari, добавьте её через «Править действия» внизу меню «Поделиться». Если нет самого меню, откройте страницу в Safari.'],
    safariHelp:['إذا غاب خيار الإضافة، افتح هذه الصفحة في Safari ثم استخدم «مشاركة».','If the option is missing, open this page in Safari and use Share.','Seçenek görünmüyorsa bu sayfayı Safari’de açıp Paylaş’a dokunun.','Si l’option est absente, ouvrez cette page dans Safari et touchez Partager.','Если нужного пункта нет, откройте страницу в Safari и нажмите «Поделиться».'],
    androidMenu:['افتح قائمة الصفحة ⋮.','Open the page menu ⋮.','Sayfa menüsünü ⋮ açın.','Ouvrez le menu de la page ⋮.','Откройте меню страницы ⋮.'],
    androidAdd:['اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» إذا ظهر الخيار.','Choose Install app or Add to Home screen if offered.','Varsa Uygulamayı yükle veya Ana ekrana ekle seçeneğini belirleyin.','Si proposé, choisissez Installer l’application ou Ajouter à l’écran d’accueil.','Если доступно, выберите «Установить приложение» или «Добавить на главный экран».'],
    finish:['أكّد الإضافة في نافذة الجهاز.','Confirm the addition on your device.','Cihazda ekleme işlemini onaylayın.','Confirmez l’ajout sur votre appareil.','Подтвердите добавление в окне устройства.'],
    dock:['في Safari على macOS 14 أو أحدث، افتح «ملف» أو «مشاركة».','In Safari on macOS 14 or later, open File or Share.','macOS 14 ve sonrasında Safari’de Dosya veya Paylaş’ı açın.','Dans Safari sous macOS 14 ou ultérieur, ouvrez Fichier ou Partager.','В Safari на macOS 14 или новее откройте меню «Файл» или «Поделиться».'],
    dockAdd:['اختر «إضافة إلى Dock»، ثم «إضافة».','Choose Add to Dock, then Add.','Dock’a Ekle’yi seçip Ekle’ye basın.','Choisissez Ajouter au Dock, puis Ajouter.','Выберите «Добавить в Dock», затем «Добавить».'],
    edgeMenu:['افتح قائمة Edge (…) ثم «المزيد من الأدوات» و«التطبيقات».','Open the Edge menu (…), then More tools and Apps.','Edge menüsünü (…) açıp Diğer araçlar ve Uygulamalar’ı seçin.','Ouvrez le menu Edge (…), puis Plus d’outils et Applications.','Откройте меню Edge (…), затем «Дополнительные инструменты» и «Приложения».'],
    edgeAdd:['اختر «تثبيت هذا الموقع كتطبيق» ثم أكّد.','Choose Install this site as an app and confirm.','Bu siteyi uygulama olarak yükle’yi seçip onaylayın.','Choisissez Installer ce site en tant qu’application et confirmez.','Выберите «Установить этот сайт как приложение» и подтвердите.'],
    address:['ابحث عن رمز التثبيت في شريط العنوان أو أمر تثبيت التطبيق في القائمة.','Look for an install icon in the address bar or an install command in the menu.','Adres çubuğunda yükleme simgesini veya menüde yükleme komutunu arayın.','Cherchez l’icône d’installation dans la barre d’adresse ou la commande d’installation dans le menu.','Поищите значок установки в адресной строке или команду установки в меню.'],
    browserHelp:['إذا غاب أمر التثبيت، افتح هذه الصفحة في Chrome أو Edge.','If there is no install command, open this page in Chrome or Edge.','Yükleme komutu yoksa bu sayfayı Chrome veya Edge’de açın.','Si la commande est absente, ouvrez cette page dans Chrome ou Edge.','Если команды установки нет, откройте страницу в Chrome или Edge.']
  };
  const ui = window.WFDeviceUI;
  const device = ui.device(navigator);
  const url = new URL(location.href);
  const isAdmin = /\/platform\/(?:index\.html)?$/.test(url.pathname);
  const business = ['showroom','accounting'].includes(window.WFBusinessApp);
  const companyRoute = !business && !window.WFMarkChatApp && (isAdmin ? url.searchParams.has('setup') : url.searchParams.get('wf-cloud') === 'employee' && url.searchParams.has('workspace'));
  const surface = companyRoute ? 'company' : isAdmin ? 'admin' : 'app';
  const routes = {ios:[['share','share'],['add','home'],['check','webapp']],android:[['menu','androidMenu'],['add','androidAdd'],['check','finish']],mac:[['share','dock'],['add','dockAdd']],edge:[['menu','edgeMenu'],['add','edgeAdd']],desktop:[['install','address'],['check','finish']]};
  function manualRoute() {
    if (device === 'iphone' || device === 'ipad') return 'ios';
    if (device === 'android') return 'android';
    const ua = navigator.userAgent || '';
    if (/Edg\//.test(ua)) return 'edge';
    if (/Macintosh|Mac OS X/.test(ua) && /Version\/[^ ]+.*Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua)) return 'mac';
    return 'desktop';
  }
  function available() {
    if (!window.wfInstallIdentity) return false;
    const manifest = document.querySelector('link[rel~="manifest"]');
    return !!manifest && (!companyRoute || (window.WFCompanyInstall && manifest.href === window.WFCompanyInstall.manifest));
  }
  function text(key, lang) { return copy[key][locales.indexOf(lang)]; }
  const buttons = new WeakMap();
  let active = null, requesting = false, outcome = '', previousAvailability = false;
  function refreshButtons() {
    for (const button of document.querySelectorAll('[data-wf-install-guide]')) {
      const record = buttons.get(button);
      if (!record) { mount(button); continue; }
      record.label.textContent = text(surface, ui.language(record.language?.()));
      button.hidden = !available() || window.wfInstallIdentity.status().installed;
    }
  }
  function mount(button, options = {}) {
    if (!button || buttons.has(button)) return;
    button.type = 'button';
    button.dataset.wfInstallGuide = '';
    button.classList.add('wf-install-trigger');
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls','wfInstallGuide');
    const label = ui.element('span');
    buttons.set(button, {label,language:options.language});
    button.replaceChildren(ui.icon(device), label);
    label.textContent = text(surface, ui.language(options.language?.()));
    button.hidden = !available() || window.wfInstallIdentity.status().installed;
    button.addEventListener('click', () => open(button));
  }
  function render() {
    if (!active) return;
    const {dialog, name, badge, image, list, help, status, action, other, lang, manual} = active;
    const current = window.wfInstallIdentity.status(), route = manualRoute(), t = key => text(key,lang);
    const chatName=window.WOWChatBrand?.name(lang)||'WOW CHAT';
    dialog.title.textContent = window.WFMarkChatApp?(lang==='ar'?'تثبيت '+chatName:chatName):t(surface);
    name.textContent = window.WFMarkChatApp?chatName:companyRoute ? (window.WOWChatBrand?.standalone?current.name:(lang==='ar'?'مارك ربوت':'Mark Robot')) : isAdmin ? document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content || 'Mark Admin' : current.name;
    badge.textContent = ({iphone:'iPhone',ipad:'iPad',android:'Android'})[device] || t('desktop');
    const href = document.querySelector('link[rel~="apple-touch-icon"]')?.href;
    if (href && image.getAttribute('src') !== href) image.src = href;
    if (active.verification !== 'ready') {
      list.hidden = help.hidden = other.hidden = true;
      status.textContent = t(active.verification === 'checking' ? 'preparing' : 'companyError');
      action.hidden = active.verification === 'checking'; action.disabled = false; action.textContent = t('retry');
      return;
    }
    const complete = current.installed || outcome === 'accepted' || outcome === 'completed';
    const showSteps = !complete && !requesting && (manual || !current.canInstall || !!outcome);
    list.hidden = !showSteps;
    if (showSteps && !list.childElementCount) {
      for (const [symbol,key] of routes[route]) {
        const item = ui.element('li'), glyph = ui.element('span','wf-install-step-icon');
        glyph.append(ui.icon(symbol)); item.append(glyph,ui.element('span','',t(key))); list.append(item);
      }
    }
    let description = '';
    if (showSteps && route === 'ios') description = t(device === 'iphone' ? 'iphoneHelp' : 'safariHelp');
    else if (showSteps && ['android','desktop'].includes(route)) description = t('browserHelp');
    else if (!showSteps && !complete && !requesting) description = t('ready');
    help.textContent = description; help.hidden = !description;
    status.textContent = current.installed ? t('finished') : requesting ? t('waiting') : outcome ? t(outcome) : '';
    action.hidden = complete || (!requesting && (!current.canInstall || manual && !outcome));
    action.disabled = requesting;
    action.textContent = t('direct');
    other.hidden = showSteps || requesting || complete;
    other.textContent = t('steps');
    if ((action.hidden && document.activeElement === action) || (other.hidden && document.activeElement === other)) dialog.close.focus();
  }
  // The embedded version is usable immediately, even if a refresh is offline.
  // Accept only the expected package and construct a local path from its numeric build.
  async function refreshChatInstaller(view, link) {
    const controller = view.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch('/wow-chat-updates/current.json', {
        cache:'no-store', redirect:'error', credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal
      });
      if (!response.ok || Number(response.headers.get('content-length')) > 32768) return;
      const release = await response.json();
      if (controller.signal.aborted || view !== active || !link.isConnected ||
          release.packageName !== 'tr.com.wowfurniture.wowchat' ||
          !Number.isSafeInteger(release.versionCode) || release.versionCode < 16 || release.versionCode <= Number(link.pathname.match(/wow-chat-(\d+)\.apk$/)?.[1] || 0) || release.versionCode > 2147483647 ||
          typeof release.versionName !== 'string' || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(release.versionName) ||
          !Number.isSafeInteger(release.size) || release.size <= 0 || release.size > 268435456 ||
          !/^[a-f0-9]{64}$/.test(release.sha256)) return;
      link.href = '/wow-chat-updates/releases/wow-chat-' + release.versionCode + '.apk';
      link.download = 'WOW-CHAT-' + release.versionName + '.apk';
    } catch { /* Preserve the bundled installer on offline or malformed responses. */ }
    finally {
      clearTimeout(timer);
      if (view.controller === controller) view.controller = null;
    }
  }
  async function verifyCompany(view) {
    view.verification = 'checking'; render();
    const controller = new AbortController(); view.controller = controller;
    const timer = setTimeout(() => controller.abort(),8000);
    try {
      const company = window.WFCompanyInstall;
      const response = await fetch(company.manifest,{credentials:'omit',cache:'no-cache',signal:controller.signal});
      if (!response.ok) throw new Error();
      const manifest = await response.json(), expected = new URL(company.entry);
      expected.searchParams.set('workspace',expected.searchParams.get('workspace').toLowerCase());
      const id = new URL(manifest.id,company.manifest), start = new URL(manifest.start_url,company.manifest);
      if (id.href !== expected.href || start.href !== expected.href || !available()) throw new Error();
      view.verification = 'ready';
    } catch { view.verification = 'error'; }
    finally { clearTimeout(timer); if (active === view) render(); }
  }
  async function install() {
    if (!active) return;
    if (active.verification === 'error') return verifyCompany(active);
    if (active.verification !== 'ready') return;
    if (requesting || !available() || !window.wfInstallIdentity.status().canInstall) return;
    requesting = true;
    try {
      const promise = window.wfInstallIdentity.install();
      render();
      const result = await promise;
      outcome = ({accepted:'accepted','installed-or-opened':'completed',dismissed:'dismissed'})[result?.outcome] || 'failed';
    } catch { outcome = 'failed'; }
    finally { requesting = false; render(); }
  }
  function open(trigger) {
    if (active || !available() || window.wfInstallIdentity.status().installed) return;
    if (window.wfInstallIdentity.status().canInstall) outcome = '';
    const lang = ui.language(buttons.get(trigger)?.language?.()), t = key => text(key,lang);
    let chatInstaller;
    const dialog = ui.dialog(trigger,'wfInstallGuide',lang,t('close'),() => { active?.controller?.abort(); active = null; });
    const identity = ui.element('div','wf-install-identity'), image = ui.element('img'), detail = ui.element('div');
    image.alt = ''; image.width = 52; image.height = 52;
    const name = ui.element('strong'), deviceLine = ui.element('span','wf-device-badge'), badge = ui.element('span');
    name.dir = 'auto'; deviceLine.append(ui.icon(device),badge); detail.append(name,deviceLine); identity.append(image,detail);
    const list = ui.element('ol','wf-install-steps'), help = ui.element('p','wf-device-description');
    const status = ui.element('p','wf-device-status'); status.setAttribute('role','status');
    const action = ui.element('button','wf-device-primary'), other = ui.element('button','wf-device-secondary');
    action.type = other.type = 'button'; action.addEventListener('click', install);
    other.addEventListener('click', () => { active.manual = true; render(); });
    dialog.panel.append(identity,status,list,help,action,other);
    if(business&&device==='android'){
      const apk=ui.element('a','wf-device-secondary',t('businessAPK'));
      apk.href='/business-updates/#'+window.WFBusinessApp;apk.referrerPolicy='no-referrer';
      dialog.panel.append(apk);
    }else if(window.WFMarkChatApp&&device==='android'){
      const apk=ui.element('a','wf-device-secondary',t('apk'));
      apk.href='/wow-chat-updates/releases/wow-chat-75.apk';apk.download='WOW-CHAT-1.0.74.apk';
      chatInstaller = apk;
      dialog.panel.append(apk);
    }
    active = {dialog,name,badge,image,list,help,status,action,other,lang,manual:false,verification:companyRoute?'checking':'ready'};
    if (companyRoute) void verifyCompany(active); else render();
    if (chatInstaller && !companyRoute) void refreshChatInstaller(active, chatInstaller);
  }
  window.addEventListener('wf-install-identity-change', event => {
    const availableNow = event.detail?.canInstall === true;
    if (!requesting && availableNow && !previousAvailability && ['accepted','completed'].includes(outcome)) outcome = '';
    previousAvailability = availableNow;
    refreshButtons(); render();
  });
  new MutationObserver(refreshButtons).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.WFInstallGuide = Object.freeze({mount,open});
  refreshButtons();
})();
