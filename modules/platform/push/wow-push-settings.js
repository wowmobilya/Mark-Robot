(function (root) {
  'use strict';
  const doc = root.document, push = root.WFPush;
  if (!push || !doc) return;
  const languages = ['ar', 'en', 'tr', 'fr', 'ru'];
  const words = {
    callDelivery:['للمكالمات عند قفل الشاشة، اسمح بتنبيهات مارك ربوت على شاشة القفل من إعدادات الهاتف. يتحكم النظام بالصوت والتركيز وتوفير الطاقة. يمكنك إرسال إشعار اختبار إلى هذا الجهاز.','For calls while locked, allow Mark Robot notifications on the lock screen in device settings. Sound, Focus and battery restrictions are controlled by your phone. You can send a test alert to this device.','Kilitliyken aramalar için cihaz ayarlarında Mark Robot kilit ekranı bildirimlerine izin verin. Ses, odak ve pil sınırlamalarını telefon yönetir. Bu cihaza test bildirimi gönderebilirsiniz.','Pour les appels sur écran verrouillé, autorisez les notifications Mark Robot sur cet écran dans les réglages du téléphone. Le son, la concentration et la batterie dépendent du système. Vous pouvez tester cet appareil.','Для вызовов при блокировке разрешите уведомления Mark Robot на экране блокировки в настройках телефона. Звук, фокусирование и энергосбережение зависят от устройства. Можно прислать тестовое уведомление.'],
    title: ['إشعارات هذا الجهاز','Notifications on this device','Bu cihazın bildirimleri','Notifications sur cet appareil','Уведомления на этом устройстве'],
    intro: ['استلم تفاصيل البروفرما والدفعات ومصروفات الصندوق حتى عندما يكون مارك ربوت مغلقًا. قد تظهر المبالغ والأسماء على شاشة القفل.','Receive proforma, payment and cash expense details even when Mark Robot is closed. Amounts and names may appear on your lock screen.','Mark Robot kapalıyken de proforma, ödeme ve kasa giderlerinin ayrıntılarını alın. Tutarlar ve adlar kilit ekranında görünebilir.','Recevez les détails des pro forma, des paiements et des dépenses de caisse même quand Mark Robot est fermé. Les montants et les noms peuvent apparaître sur l’écran verrouillé.','Получайте сведения о проформах, платежах и расходах кассы, даже когда Mark Robot закрыт. Суммы и имена могут отображаться на экране блокировки.'],
    account: ['سجّل الدخول بحساب سحابي مخوّل لتفعيل إشعاراته على هذا الجهاز.','Sign in with an eligible cloud account to enable notifications on this device.','Bu cihazda bildirimleri açmak için yetkili bir bulut hesabıyla giriş yapın.','Connectez-vous avec un compte cloud autorisé pour activer les notifications sur cet appareil.','Войдите в облачную учётную запись с доступом к уведомлениям.'],
    shared: ['استلم تنبيهات المحادثات والطلبات والمخزون المتاحة لحسابك حتى عندما يكون مارك ربوت مغلقًا. افتح التطبيق للاطّلاع على التفاصيل.','Receive alerts for your conversations, orders and gallery stock while Mark Robot is closed. Open the app to see the details.','Mark Robot kapalıyken hesabınızın erişebildiği sohbet, sipariş ve stok bildirimlerini alın. Ayrıntılar için uygulamayı açın.','Recevez les alertes des conversations, commandes et stocks accessibles à votre compte, même si Mark Robot est fermé. Ouvrez l’application pour les détails.','Получайте уведомления о доступных вам чатах, заказах и остатках, даже когда Mark Robot закрыт. Подробности доступны в приложении.'],
    connect: ['فتح إعدادات السحابة','Open cloud settings','Bulut ayarlarını aç','Ouvrir les réglages du cloud','Открыть настройки облака'],
    install: ['على iPhone أو iPad بنظام 16.4 أو أحدث، اختر «إضافة إلى الشاشة الرئيسية» من قائمة المشاركة. افتح مارك ربوت من أيقونته ثم فعّل الإشعارات هنا.','On iPhone or iPad with iOS or iPadOS 16.4 or later, choose Add to Home Screen from Share. Open Mark Robot from its icon and enable notifications here.','iOS veya iPadOS 16.4 ve üzeri cihazlarda Paylaş menüsünden Ana Ekrana Ekle’yi seçin. Mark Robot’u simgesinden açıp bildirimleri buradan etkinleştirin.','Sur iPhone ou iPad sous iOS ou iPadOS 16.4 ou ultérieur, choisissez Sur l’écran d’accueil dans le menu Partager. Ouvrez Mark Robot depuis son icône, puis activez les notifications ici.','На iPhone или iPad с iOS или iPadOS 16.4 и новее выберите «На экран Домой» в меню «Поделиться». Откройте Mark Robot с экрана Домой и включите уведомления.'],
    unsupported: ['يتطلب هذا الجهاز متصفحًا يدعم إشعارات الويب واتصال HTTPS.','This device needs HTTPS and a browser that supports Web Push.','Bu cihaz HTTPS ve Web Push destekleyen bir tarayıcı gerektiriyor.','Cet appareil nécessite HTTPS et un navigateur compatible avec les notifications web.','Для этого устройства нужны HTTPS и браузер с поддержкой веб-уведомлений.'],
    denied: ['اسمح بإشعارات مارك ربوت من إعدادات المتصفح أو الجهاز، ثم ارجع واضغط «تحقّق مجددًا».','Allow Mark Robot notifications in your browser or device settings, then return and check again.','Tarayıcı veya cihaz ayarlarında Mark Robot bildirimlerine izin verip buraya dönün ve tekrar kontrol edin.','Autorisez les notifications de Mark Robot dans les réglages du navigateur ou de l’appareil, puis revenez vérifier.','Разрешите уведомления Mark Robot в настройках устройства или браузера и повторите проверку.'],
    checking: ['جارٍ التحقق من حالة الجهاز…','Checking this device…','Cihaz kontrol ediliyor…','Vérification de cet appareil…','Проверяем устройство…'],
    ready: ['جاهز للتفعيل. اضغط الزر واسمح بإشعارات مارك ربوت عندما يطلب جهازك ذلك.','Ready to enable. Tap the button and allow Mark Robot notifications when your device asks.','Etkinleştirmeye hazır. Düğmeye dokunun ve cihazınız sorunca Mark Robot bildirimlerine izin verin.','Prêt à activer. Appuyez sur le bouton et autorisez les notifications Mark Robot à la demande de votre appareil.','Всё готово. Нажмите кнопку и разрешите уведомления Mark Robot по запросу устройства.'],
    enabled: ['إشعارات حسابك مفعّلة على هذا الجهاز.','Your account notifications are enabled on this device.','Hesap bildirimleriniz bu cihazda açık.','Les notifications de votre compte sont activées sur cet appareil.','Уведомления вашей учётной записи включены на этом устройстве.'],
    read: ['تعليم كمقروء','Mark as read','Okundu işaretle','Marquer comme lu','Отметить прочитанным'],
    open: ['فتح','Open','Aç','Ouvrir','Открыть'],
    unavailable: ['إرسال الإشعارات غير متاح على الخادم حاليًا.','Push delivery is currently unavailable on the server.','Sunucuda bildirim gönderimi şu anda kullanılamıyor.','L’envoi des notifications est actuellement indisponible sur le serveur.','Отправка уведомлений на сервере сейчас недоступна.'],
    offline: ['الجهاز غير متصل بخدمة مارك ربوت. أعد التحقّق عند عودة الاتصال.','This device cannot reach Mark Robot. Check again when the connection returns.','Bu cihaz Mark Robot’a bağlanamıyor. Bağlantı gelince tekrar kontrol edin.','Cet appareil ne peut pas joindre Mark Robot. Vérifiez à nouveau une fois la connexion rétablie.','Устройству не удаётся связаться с Mark Robot. Повторите проверку после подключения.'],
    updating: ['تحديث التطبيق لم يجهز بعد. أعد فتح مارك ربوت ثم تحقّق مجددًا.','The app update is still loading. Reopen Mark Robot and check again.','Uygulama güncellemesi yükleniyor. Mark Robot’u yeniden açıp tekrar kontrol edin.','La mise à jour est en cours. Rouvrez Mark Robot et vérifiez à nouveau.','Обновление приложения ещё загружается. Откройте Mark Robot заново и повторите проверку.'],
    keyChanged: ['تغيّر مفتاح الإشعارات. أوقف التسجيل القديم ثم فعّل هذا الجهاز مجددًا.','The notification key changed. Remove the old registration, then enable this device again.','Bildirim anahtarı değişti. Eski kaydı kaldırın ve cihazı yeniden etkinleştirin.','La clé de notification a changé. Supprimez l’ancien enregistrement, puis réactivez cet appareil.','Ключ уведомлений изменился. Удалите прежнюю регистрацию и снова включите уведомления.'],
    error: ['تعذّر التحقق من تسجيل هذا الجهاز. تحقّق من الاتصال وأعد المحاولة.','Could not verify this device’s registration. Check the connection and try again.','Cihaz kaydı doğrulanamadı. Bağlantıyı kontrol edip yeniden deneyin.','Impossible de vérifier l’enregistrement de cet appareil. Vérifiez la connexion et réessayez.','Не удалось проверить регистрацию устройства. Проверьте подключение и попробуйте ещё раз.'],
    enable: ['تفعيل إشعارات هذا الجهاز','Enable on this device','Bu cihazda etkinleştir','Activer sur cet appareil','Включить на этом устройстве'],
    disable: ['إيقاف إشعارات هذا الجهاز','Turn off on this device','Bu cihazda kapat','Désactiver sur cet appareil','Отключить на этом устройстве'],
    test: ['إرسال إشعار تجريبي','Send a test notification','Test bildirimi gönder','Envoyer une notification test','Отправить тестовое уведомление'],
    retry: ['تحقّق مجددًا','Check again','Tekrar kontrol et','Vérifier à nouveau','Проверить ещё раз'],
    testQueued: ['طُلب إرسال إشعار تجريبي إلى هذا الجهاز.','A test notification was requested for this device.','Bu cihaz için test bildirimi istendi.','Un envoi de test a été demandé pour cet appareil.','Запрошена отправка тестового уведомления на это устройство.'],
    disabled: ['أُزيل تسجيل الإشعارات وسجلّها من هذا الجهاز.','The notification registration and history were removed from this device.','Bildirim kaydı ve geçmişi bu cihazdan kaldırıldı.','L’enregistrement et l’historique des notifications ont été supprimés de cet appareil.','Регистрация и история уведомлений удалены с этого устройства.'],
    permission: ['يحتاج التفعيل إلى إذن الإشعارات من جهازك.','This device needs your permission to enable notifications.','Bildirimler için cihazda izin vermeniz gerekiyor.','Vous devez autoriser les notifications sur cet appareil.','Разрешите уведомления на этом устройстве.'],
    failed: ['تعذّر إكمال الطلب.','The request could not be completed.','İstek tamamlanamadı.','La demande n’a pas abouti.','Не удалось выполнить запрос.'],
    history: ['آخر الإشعارات المستلمة','Recently received','Son alınan bildirimler','Notifications reçues récemment','Последние уведомления'],
    unread: ['غير مقروء','Unread','Okunmadı','Non lu','Не прочитано'],
    empty: ['لم يصل أي إشعار إلى هذا الجهاز بعد.','No notifications have reached this device yet.','Bu cihaza henüz bildirim ulaşmadı.','Cet appareil n’a encore reçu aucune notification.','На это устройство ещё не поступали уведомления.']
  };
  const locale = () => { const lang = doc.documentElement.lang?.toLowerCase().split(/[-_]/)[0]; return languages.includes(lang) ? lang : 'ar'; };
  const text = (key, language=locale()) => words[key]?.[languages.indexOf(language)] || '';
  root.WFCallPushStatus=Object.freeze({describe:state=>text(state?.status),text});
  function node(tag, className) { const el = doc.createElement(tag); if (className) el.className = className; return el; }
  function mount(host, inbox) {
    const section = node('section', 'wf-push-card'), title = node(inbox ? 'h2' : 'h3'), intro = node('p'), status = node('p','wf-push-status');
    title.id = inbox ? 'wfPushPhoneTitle' : 'wfPushCloudTitle'; section.setAttribute('aria-labelledby', title.id);
    status.setAttribute('role', 'status');
    const bar = node('div', 'wf-push-actions'), buttons = {};
    function action(key, handler, primary = false) {
      const button = node('button', primary ? 'btn btn-p' : 'btn'); button.type = 'button'; button.addEventListener('click', handler); bar.append(button); buttons[key] = button;
    }
    const calls=node('p');
    if(!inbox){
      action('enable', push.enable, true); action('test', push.test); action('disable', push.disable); action('retry', push.refresh);
      section.append(title, intro, status, calls, bar);host.append(section);root.WFDeviceFeedback?.mount(section,locale);
    }
    let history, heading, list, empty, previous;const chatViews=[];
    if (inbox) {
      history = node('section', 'wf-push-inbox'); heading = node('h2'); heading.id = 'wfPushInboxTitle'; history.setAttribute('aria-labelledby', heading.id);
      list = node('ol'); empty = node('p'); history.append(heading, empty, list); host.append(history);
    }
    return state => {
      calls.textContent=text('callDelivery');calls.hidden=state.status!=='enabled';
      title.textContent = text('title'); intro.textContent = text(state.owner?'intro':'shared'); status.textContent = [text(state.status), text(state.feedback)].filter(Boolean).join(' ');
      const visible = {enable: state.status === 'ready', test: state.status === 'enabled', disable: state.bound || state.status === 'keyChanged',
        retry: ['denied','updating','offline','unavailable','error'].includes(state.status), connect: state.status === 'account' && !!root.WFCloudSettings && (!root.WFAccountAccess?.hasAccounts?.() || root.WFAccountAccess.can('settings.view'))};
      status.dataset.state=state.status;
      for (const [key, button] of Object.entries(buttons)) { button.textContent = text(key); button.hidden = !visible[key]; button.disabled = state.busy || !visible[key]; }
      if (!history) return;
      heading.textContent = text('history'); empty.textContent = text('empty'); empty.hidden = state.entries.length > 0;
      const signature = JSON.stringify([locale(), state.selected, state.entries.map(entry => [entry.eventId,!!entry.read]),root.WFCloud?.getSnapshot?.()?.userId,root.WFAccountAccess?.can?.('chat.edit')]);
      if (signature === previous) return; previous = signature;
      for(const view of chatViews.splice(0))view?.dispose?.();
      list.replaceChildren();
      const formatter = new Intl.DateTimeFormat(locale(), {numberingSystem:'latn',dateStyle:'medium', timeStyle:'short'});
      for (const item of state.entries) {
        const row = node('li'), name = node('h3'), detail = node('p'), time = node('time'); name.textContent = item.title; detail.textContent = item.body;
        row.lang = item.language; row.dir = item.language === 'ar' ? 'rtl' : 'ltr';
        time.dateTime = new Date(item.timestamp).toISOString(); time.textContent = formatter.format(item.timestamp);
        if (item.eventId === state.selected) row.setAttribute('aria-current', 'true');
        row.dataset.unread=String(!item.read);
        const mark=!root.WFBusinessApp&&root.WFRobotExpression?.avatar(doc,item.title+' '+item.body,item.kind,item.read?2:0);
        if(mark)row.append(mark);
        const meta=node('div','wf-push-meta');meta.append(time);
        if(!item.read){const marker=node('span','wf-push-unread');marker.lang=locale();marker.textContent=text('unread');meta.append(marker);}
        row.append(meta, name, detail);
        if(!item.read||item.route && item.route!=='notifications'){
          const open=node('button','btn');open.type='button';open.textContent=text(item.route==='notifications'?'read':'open');open.addEventListener('click',()=>{push.openEntry(item.eventId);});row.append(open);
        }
        list.append(row);
        if(item.kind==='chat'&&root.WFPushChat){const cloud=root.WFCloud;chatViews.push(root.WFPushChat.mount(row,item,{request:(...args)=>cloud.request(...args),can:p=>root.WFAccountAccess?.can?.(p),getSession:()=>cloud?.getSnapshot?.(),locale}));}
      }
    };
  }
  function bind() {
    const views = [], bell = doc.querySelector('#page-notifications .wf-notifications-body'), cloud = doc.getElementById('stab-cloud');
    if (bell) { bell.querySelector('.wf-notifications-empty')?.remove(); views.push(mount(bell, true)); }
    if (cloud) views.push(mount(cloud, false));
    const draw = state => {
      for(const view of views)view(state);
      const button=doc.getElementById('wfNotificationsButton');
      if(!button)return;
      let badge=button.querySelector('.wf-unread-count');
      if(!badge){badge=node('span','wf-unread-count');button.append(badge);}
      const count=state.entries.filter(item=>!item.read).length;
      badge.textContent=count?new Intl.NumberFormat(locale(),{numberingSystem:'latn'}).format(count):'';badge.hidden=!count;
      button.setAttribute('aria-label',[button.title,badge.textContent].filter(Boolean).join(' · '));
    }; draw(push.getSnapshot()); push.subscribe(draw);
    if (root.MutationObserver) new root.MutationObserver(() => draw(push.getSnapshot())).observe(doc.documentElement, {attributes:true, attributeFilter:['lang']});
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', bind, {once: true}); else bind();
})(typeof window === 'object' ? window : globalThis);
