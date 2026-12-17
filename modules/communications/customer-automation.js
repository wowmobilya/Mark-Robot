(function (root) {
  'use strict';
  const languages = ['ar', 'en', 'tr', 'fr', 'ru'];
  const copy = {
    title: ['إرسال الفواتير المبدئية تلقائيًا','Automatic pro forma delivery','Otomatik proforma gönderimi','Envoi automatique des factures pro forma','Автоотправка счетов-проформ'],
    scope: ['ينطبق الإرسال على الفواتير المبدئية الجديدة بعد التفعيل فقط، وللعملاء الذين وافقوا على القناة.','Only new pro formas created after activation go to customers who agreed to that channel.','Yalnızca etkinleştirmeden sonra oluşturulan yeni proformalar, ilgili kanala izin veren müşterilere gönderilir.','Seules les pro forma créées après activation sont envoyées aux clients ayant accepté ce canal.','Только новые счета-проформы, созданные после включения, отправляются клиентам с согласием на этот канал.'],
    whatsapp: ['واتساب · ملف PDF','WhatsApp · PDF','WhatsApp · PDF','WhatsApp · PDF','WhatsApp · PDF'],
    sms: ['SMS · إشعار قصير','SMS · short notice','SMS · kısa bildirim','SMS · bref avis','SMS · уведомление'],
    unavailable: ['يلزم إعداد','Setup required for','Kurulum gerekli ·','Configuration requise pour','Требуется настройка'],
    setup: ['كيفية ربط خدمات الإرسال','How to connect messaging services','Mesaj hizmetleri nasıl bağlanır?','Comment connecter les services de messagerie','Как подключить сервисы отправки'],
    setupWhatsApp: [
      'يتطلب الإرسال التلقائي ربط المنصة واعتماد قالب رسالة بمرفق PDF. للاحتفاظ برقمك في تطبيق واتساب للأعمال، اسأل المزوّد أولًا عن أهليته لخيار Coexistence.',
      'Connect the platform and get a message template with a PDF attachment approved. To keep using your number in the WhatsApp Business app, ask your provider about Coexistence eligibility first.',
      'Platformu bağlayıp PDF ekli mesaj şablonunu onaylatın. Numaranızı WhatsApp Business uygulamasında kullanmaya devam etmek için önce sağlayıcınıza Coexistence uygunluğunu sorun.',
      'Connectez la plateforme et faites approuver un modèle avec pièce jointe PDF. Pour garder votre numéro dans l’application WhatsApp Business, vérifiez d’abord votre éligibilité à Coexistence auprès du fournisseur.',
      'Подключите платформу и согласуйте шаблон сообщения с вложением PDF. Чтобы сохранить номер в приложении WhatsApp Business, сначала уточните у провайдера доступность Coexistence.'
    ],
    setupSms: [
      'اختر Toplu SMS داخل تركيا. اعتمد اسم المرسِل وفعّل API ودعم اللغات للعربية. يبدأ رقم الجوال بـ \u2066+90 5\u2069.',
      'Choose domestic Toplu SMS for +90 5 mobile numbers. Approve a sender name and enable API access and Universal Language Support for Arabic.',
      '+90 5 ile başlayan numaralar için yurt içi Toplu SMS seçin. Gönderici başlığını onaylatın, API erişimini ve Arapça için evrensel dil desteğini açın.',
      'Choisissez Toplu SMS en Turquie pour les mobiles +90 5. Faites valider le nom d’expéditeur et activez l’API et la prise en charge de l’arabe.',
      'Выберите Toplu SMS по Турции для номеров +90 5. Подтвердите имя отправителя, включите API и поддержку арабского языка.'
    ],
    privateSetup: [
      'يضبط المسؤول بيانات الربط سرّيًا على الخادم. بعد الربط، أعد فتح اللوحة وفعّل القناة.',
      'An administrator configures credentials privately on the server. Then reopen this panel and enable the channel.',
      'Yönetici erişim bilgilerini sunucuda gizli olarak yapılandırır. Ardından paneli yeniden açıp kanalı etkinleştirin.',
      'L’administrateur configure les accès confidentiels sur le serveur. Rouvrez ensuite ce panneau et activez le canal.',
      'Администратор настраивает закрытые данные доступа на сервере. Затем заново откройте панель и включите канал.'
    ],
    on: ['مفعّل','On','Açık','Activé','Включено'],
    off: ['متوقف','Off','Kapalı','Désactivé','Выключено'],
    consent: ['موافقات العملاء','Customer consent','Müşteri izinleri','Consentement des clients','Согласия клиентов'],
    help: ['سجّل موافقة العميل لكل قناة على رقمه الظاهر. الحظر يلغي الموافقتين.','Record consent for each channel at the number shown. Blocking clears both permissions.','Gösterilen numara için her kanalın iznini kaydedin. Engelleme iki izni de kaldırır.','Enregistrez l’accord pour chaque canal au numéro indiqué. Le blocage retire les deux autorisations.','Отметьте согласие для каждого канала на указанный номер. Блокировка отменяет оба согласия.'],
    search: ['ابحث بالاسم أو رقم الهاتف','Find by name or phone','Ad veya telefonla ara','Chercher par nom ou numéro','Поиск по имени или номеру'],
    find: ['بحث','Search','Ara','Rechercher','Найти'],
    clear: ['عرض الكل','Reset','Sıfırla','Réinitialiser','Сбросить'],
    limited: ['تظهر أول 100 نتيجة. حدّد الاسم أو الرقم أكثر.','Showing the first 100 results. Narrow your search by name or phone.','İlk 100 sonuç gösteriliyor. Ad veya numara ile aramayı daraltın.','Les 100 premiers résultats sont affichés. Précisez le nom ou le numéro.','Показаны первые 100 результатов. Уточните имя или номер.'],
    mobile: ['الرسائل القصيرة لأرقام الجوال التركية فقط.','SMS is limited to Turkish mobile numbers.','SMS yalnızca Türkiye cep telefonu numaralarına gönderilir.','Les SMS sont réservés aux numéros mobiles turcs.','SMS доступны только для турецких мобильных номеров.'],
    block: ['حظر','Block','Engelle','Bloquer','Блокировать'],
    confirm: ['أؤكد موافقة العميل على الاستلام عبر','I confirm the customer agreed to receive via','Müşterinin şu kanal için iznini onaylıyorum','Je confirme l’accord du client pour recevoir via','Подтверждаю согласие клиента на получение через'],
    record: ['تسجيل الموافقة','Record consent','İzni kaydet','Enregistrer l’accord','Записать согласие'],
    cancel: ['إلغاء','Cancel','İptal','Annuler','Отмена'],
    empty: ['لا يوجد عملاء مطابقون','No matching customers','Eşleşen müşteri yok','Aucun client trouvé','Клиенты не найдены'],
    missing: ['لا يوجد رقم هاتف','No phone number','Telefon numarası yok','Numéro manquant','Нет номера телефона'],
    previous: ['السابق','Previous','Önceki','Précédent','Назад'],
    next: ['التالي','Next','Sonraki','Suivant','Далее'],
    load: ['جارٍ التحميل…','Loading…','Yükleniyor…','Chargement…','Загрузка…'],
    saving: ['جارٍ الحفظ…','Saving…','Kaydediliyor…','Enregistrement…','Сохранение…'],
    saved: ['تم الحفظ','Saved','Kaydedildi','Enregistré','Сохранено'],
    error: ['تعذّر التحقق من الإعدادات. أعد تحميلها قبل أي تغيير.','Could not verify settings. Reload before making changes.','Ayarlar doğrulanamadı. Değişiklik yapmadan önce yeniden yükleyin.','Vérification impossible. Rechargez avant toute modification.','Не удалось проверить настройки. Обновите их перед изменением.'],
    denied: ['تحتاج إلى اتصال وصلاحية مالك الشركة.','An online company owner session is required.','Şirket sahibi olarak çevrimiçi oturum açın.','Connectez-vous en ligne en tant que propriétaire.','Войдите в сеть как владелец компании.'],
    reload: ['إعادة التحميل','Reload','Yeniden yükle','Recharger','Обновить']
  };
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }
  function button(text, handle) {
    const el = node('button', 'wf-sub-button', text);
    el.type = 'button';
    el.onclick = handle;
    return el;
  }
  function setupGuide(providers, t) {
    const setup = node('details', 'wca-setup');
    setup.append(node('summary', '', t('setup')));
    function addLink(label, href, description) {
      const link = node('a', '', label);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.referrerPolicy = 'no-referrer';
      setup.append(link, node('p', 'wf-sub-feedback', description));
    }
    if (providers.whatsapp !== true) addLink('WhatsApp Business Platform',
      'https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started', t('setupWhatsApp'));
    if (providers.sms !== true) addLink('İleti Merkezi · SMS', 'https://www.iletimerkezi.com/toplu-sms-fiyatlari', t('setupSms'));
    setup.append(node('p', 'wf-sub-feedback', t('privateSetup')));
    return setup;
  }

  function mount({body, lang, api, signal, active, icon}) {
    if (signal.aborted) return;
    const index = Math.max(0, languages.indexOf(lang));
    const t = key => copy[key][index];
    const details = node('details', 'wow-customer-automation');
    details.lang = languages[index];
    details.dir = index === 0 ? 'rtl' : 'ltr';
    details.dataset.markMotion = 'card';
    const summary = node('summary', '', t('title'));
    if (icon) summary.prepend(icon('sliders'));
    const status = node('p', 'wf-sub-feedback');
    status.setAttribute('role', 'status');
    const panel = node('div', 'wca-panel');
    details.append(summary, status, panel);
    body.append(details);

    const channels = ['whatsapp', 'sms'];
    const limit = 8;
    let snapshot, busy = false, page = 0, query = '', remote = false, generation = 0;
    const available = () => !signal.aborted && details.isConnected && details.open &&
      !body.hidden && !document.hidden && navigator.onLine !== false && active();
    function reset() {
      generation++;
      snapshot = null;
      query = '';
      remote = false;
      page = 0;
      panel.replaceChildren();
      status.textContent = '';
    }
    function fail(denied) {
      reset();
      status.textContent = t(denied ? 'denied' : 'error');
      const retry = button(t('reload'), () => request());
      panel.append(retry);
      if (details.open && document.activeElement === document.body) retry.focus();
    }
    function pause() {
      details.open = false;
      reset();
    }
    signal.addEventListener('abort', () => { pause(); details.remove(); }, {once:true});
    root.addEventListener('offline', pause, {signal});
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, {signal});
    // A rapid close and reopen may coalesce into a single toggle event.
    summary.onclick = () => { if (details.open) reset(); };
    details.ontoggle = () => {
      if (!details.open) reset();
      else if (!busy && !snapshot && !panel.childElementCount) request();
      else if (busy) status.textContent = t('load');
    };

    async function request(payload, restore) {
      if (busy || !details.open || signal.aborted) return;
      if (!available()) return fail(true);
      const ticket = generation;
      busy = true;
      panel.setAttribute('aria-busy', 'true');
      panel.querySelectorAll('button,input').forEach(el => { el.disabled = true; });
      status.textContent = t(payload ? 'saving' : 'load');
      try {
        const filter = remote && query ? {search:query} : {};
        let result = await api.request(payload ? 'customerAutomation.set' : 'customerAutomation.get', payload || filter);
        if (ticket !== generation || !details.open) return;
        if (!available()) return fail(true);
        if (payload && filter.search) {
          result = await api.request('customerAutomation.get', filter);
          if (ticket !== generation || !details.open) return;
          if (!available()) return fail(true);
        }
        if (result?.revision == null || !Array.isArray(result.customers) || !result.providers ||
            !channels.every(key => typeof result[key] === 'boolean')) return fail(false);
        snapshot = result;
        remote = remote || result.truncated === true;
        status.textContent = payload ? t('saved') : '';
        render(restore);
      } catch (error) {
        if (ticket === generation && details.open) fail(!available() || error?.code === 'ACCESS_DENIED');
      } finally {
        busy = false;
        panel.removeAttribute('aria-busy');
        if (ticket !== generation && details.open && !panel.childElementCount && !signal.aborted) request();
      }
    }

    function render(restore) {
      const state = snapshot;
      const search = node('input');
      search.type = 'search';
      search.autocomplete = 'off';
      search.value = query;
      search.placeholder = t('search');
      search.setAttribute('aria-label', t('search'));
      const list = node('div', 'wca-list');
      const settings = node('div', 'wca-channels');
      const canAct = () => {
        if (busy || snapshot !== state || !panel.contains(list)) return false;
        if (available()) return true;
        if (details.open) fail(true);
        return false;
      };
      const payload = () => ({revision:state.revision, whatsapp:state.whatsapp, sms:state.sms, changes:[]});
      let prompt;
      function dismiss() { prompt?.remove(); prompt = null; }
      for (const key of channels) {
        const option = button('', () => {
          if (!canAct() || option.disabled) return;
          request({...payload(), [key]:!state[key]}, {key});
        });
        option.dataset.channel = key;
        option.setAttribute('role', 'switch');
        option.setAttribute('aria-checked', String(state[key]));
        const ready = state.providers[key] === true;
        option.disabled = !ready && !state[key];
        const caption = node('span');
        caption.append(node('strong', '', t(key)), node('small', '', ready ? t(state[key] ? 'on' : 'off') :
          t('unavailable') + ' ' + (key === 'whatsapp' ? 'Meta' : 'İleti Merkezi')));
        option.append(caption, node('span', 'wca-track'));
        settings.append(option);
        if (restore?.key === key && restore.id == null) restore.target = option;
      }
      function row(customer) {
        const {customerId, phone, name} = customer;
        const blocked = customer.blocked === true;
        const person = node('div', 'wca-person');
        person.setAttribute('role', 'group');
        person.setAttribute('aria-label', [name, phone].filter(Boolean).join(' · '));
        const identity = node('div', 'wca-name');
        const number = node('bdi', '', phone || t('missing'));
        if (phone) number.dir = 'ltr';
        identity.append(node('bdi', '', name || customerId), number);
        const actions = node('div', 'wca-actions');
        person.append(identity, actions);
        for (const key of [...channels, 'blocked']) {
          const block = key === 'blocked';
          const checked = block ? blocked : !blocked && customer[key] === true;
          const label = block ? t('block') : key === 'whatsapp' ? 'WhatsApp' : 'SMS';
          const option = button(label, () => {
            if (!canAct() || option.disabled || !list.contains(person)) return;
            dismiss();
            const change = {customerId, phone, whatsapp:!blocked && customer.whatsapp === true,
              sms:!blocked && customer.sms === true, blocked, [key]:!checked};
            if (change.blocked) change.whatsapp = change.sms = false;
            const commit = () => {
              if (canAct() && list.contains(person)) request({...payload(), changes:[change]}, {key, id:customerId});
            };
            if (block || checked) return commit();
            prompt = node('div', 'wca-prompt');
            const accept = button(t('record'), commit);
            const cancel = button(t('cancel'), () => { dismiss(); option.focus(); });
            const message = t('confirm') + ' ' + t(key) + ' · ' + (name || customerId) + ' · \u2066' + phone + '\u2069';
            accept.setAttribute('aria-description', message);
            prompt.append(node('span', '', message), accept, cancel);
            person.append(prompt);
            cancel.focus();
          });
          option.dataset.permission = key;
          option.setAttribute('aria-pressed', String(checked));
          const validPhone = key === 'sms' ? /^\+905\d{9}$/.test(phone) : !!phone;
          option.disabled = customerId == null || (!block && (blocked || (!checked && (!validPhone || state.providers[key] !== true))));
          actions.append(option);
          if (restore?.id === customerId && restore.key === key) restore.target = option;
        }
        return person;
      }
      function draw() {
        dismiss();
        const term = remote ? '' : query.trim().toLocaleLowerCase(details.lang);
        const digits = term.replace(/\D/g, '');
        const matches = state.customers.filter(c => !term || String(c.name || '').toLocaleLowerCase(details.lang).includes(term) ||
          (digits && String(c.phone || '').replace(/\D/g, '').includes(digits)));
        page = Math.min(page, Math.max(0, Math.ceil(matches.length / limit) - 1));
        list.replaceChildren();
        if (!matches.length) list.append(node('p', 'wf-sub-feedback', t('empty')));
        if (matches.length > limit) {
          const pager = node('div', 'wca-pager');
          const turn = offset => { page += offset; draw(); list.querySelector('[tabindex]').focus(); };
          const prev = button(t('previous'), () => turn(-1));
          const next = button(t('next'), () => turn(1));
          prev.disabled = page === 0;
          next.disabled = (page + 1) * limit >= matches.length;
          const count = node('bdi', '', (page + 1) + ' / ' + Math.ceil(matches.length / limit));
          count.tabIndex = -1;
          pager.append(prev, count, next);
          list.append(pager);
        }
        for (const customer of matches.slice(page * limit, page * limit + limit)) list.append(row(customer));
      }
      panel.replaceChildren(node('p', 'wf-sub-feedback', t('scope')), settings);
      if (channels.some(key => state.providers[key] !== true)) panel.append(setupGuide(state.providers, t));
      panel.append(node('strong', '', t('consent')),
        node('p', 'wf-sub-feedback', t('help') + ' ' + t('mobile')));
      if (remote) {
        const controls = node('div', 'wca-search');
        const find = value => {
          if (!canAct()) return;
          query = value.trim();
          page = 0;
          request(null, {});
        };
        search.maxLength = 80;
        search.onkeydown = event => {
          if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            find(search.value);
          }
        };
        search.oninput = () => { dismiss(); list.hidden = search.value.trim() !== query; };
        controls.append(search, button(t('find'), () => find(search.value)), button(t('clear'), () => find('')));
        panel.append(controls);
        if (state.truncated) panel.append(node('p', 'wf-sub-feedback', t('limited')));
      } else {
        search.oninput = () => { query = search.value; page = 0; draw(); };
        panel.append(search);
      }
      panel.append(list);
      draw();
      if (restore && document.activeElement === document.body) (restore.target || search).focus({preventScroll:true});
    }
    return {pause};
  }
  root.WOWCustomerAutomation = Object.freeze({mount});
})(window);
