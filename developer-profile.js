/* Shared developer profile for the WOW workspace and admin console. */
(() => {
  'use strict';
  const DEFAULT_NAME = 'Mark Robot', DEFAULT_LOGO = './assets/mark-robot-logo.svg';
  const copy = {
    ar: {
      heading: 'برمجة وتطوير', name: 'المهندس معتز بالله حاج شعبان', role: 'برمجيات وأنظمة ذكية',
      bio: 'تطوير أنظمة أعمال ذكية تجمع تنظيم البيانات، واجهات الاستخدام الواضحة وأتمتة الإجراءات اليومية، لتحويل احتياجات العمل إلى تجربة عملية مترابطة.',
      approach: 'تشمل مجالات الاهتمام والتطوير الروبوتات والذكاء الاصطناعي، وتكامل البرمجيات مع الأجهزة، مع التركيز على سهولة الاستخدام وقابلية تطوير الأنظمة.',
      focus: 'مجالات العمل والتطوير', business: 'أنظمة الأعمال', businessBody: 'المبيعات والعملاء والمنتجات والتقارير في تجربة واحدة.',
      robotics: 'الروبوتات والأتمتة', roboticsBody: 'منطق التحكم وربط البرمجيات بالأجهزة وسير العمل.',
      ai: 'الذكاء الاصطناعي', aiBody: 'تصميم المساعدات الذكية وتجارب التفاعل مع البيانات.',
      app: 'عن التطبيق', appBody: 'مساحة عمل لإدارة الفواتير والعملاء والمنتجات، ومتابعة الأعمال والتقارير من الهاتف والكمبيوتر.',
      code: 'لمحة برمجية', close: 'إغلاق معلومات المطوّر'
    },
    en: {
      heading: 'Programming & development', name: 'Eng. Mutez Billah Haj Shaban', role: 'Software & intelligent systems',
      bio: 'Developing intelligent business systems that bring organized data, clear interfaces and everyday workflow automation together, turning business needs into a connected, practical experience.',
      approach: 'Areas of interest and development include robotics, artificial intelligence and software–hardware integration, with attention to usability and systems that can evolve.',
      focus: 'Development focus', business: 'Business systems', businessBody: 'Sales, clients, products and reporting in one experience.',
      robotics: 'Robotics & automation', roboticsBody: 'Control logic, software–hardware integration and workflows.',
      ai: 'Artificial intelligence', aiBody: 'Designing intelligent assistants and ways to interact with data.',
      app: 'About the app', appBody: 'A workspace for invoices, clients and products, with business overviews and reports on phones and computers.',
      code: 'Code sketch', close: 'Close developer profile'
    },
    tr: {
      heading: 'Programlama ve geliştirme', name: 'Müh. Mutez Billah Haj Shaban', role: 'Yazılım ve akıllı sistemler',
      bio: 'Düzenli verileri, anlaşılır arayüzleri ve günlük iş akışı otomasyonunu bir araya getiren akıllı iş sistemleri geliştirerek işletme ihtiyaçlarını bağlantılı ve pratik bir deneyime dönüştürme.',
      approach: 'İlgi ve geliştirme alanları robotik, yapay zekâ ve yazılım–donanım entegrasyonunu kapsar; kullanılabilirlik ve gelişime açık sistemler ön plandadır.',
      focus: 'Geliştirme alanları', business: 'İş sistemleri', businessBody: 'Satış, müşteriler, ürünler ve raporlar tek bir deneyimde.',
      robotics: 'Robotik ve otomasyon', roboticsBody: 'Kontrol mantığı, yazılım–donanım entegrasyonu ve iş akışları.',
      ai: 'Yapay zekâ', aiBody: 'Akıllı asistanlar ve verilerle etkileşim deneyimleri tasarlama.',
      app: 'Uygulama hakkında', appBody: 'Telefonda ve bilgisayarda fatura, müşteri ve ürün yönetimi; iş özetleri ve raporlar için çalışma alanı.',
      code: 'Kod taslağı', close: 'Geliştirici profilini kapat'
    },
    fr: {
      heading: 'Programmation et développement', name: 'Ing. Mutez Billah Haj Shaban', role: 'Logiciels et systèmes intelligents',
      bio: 'Développer des systèmes de gestion intelligents qui réunissent données organisées, interfaces claires et automatisation du quotidien, pour traduire les besoins métier en une expérience pratique et cohérente.',
      approach: 'Les domaines d’intérêt et de développement comprennent la robotique, l’intelligence artificielle et l’intégration logiciel–matériel, avec une attention à l’usage et à l’évolution des systèmes.',
      focus: 'Domaines de développement', business: 'Systèmes de gestion', businessBody: 'Ventes, clients, produits et rapports dans une même expérience.',
      robotics: 'Robotique et automatisation', roboticsBody: 'Logique de commande, intégration logiciel–matériel et processus.',
      ai: 'Intelligence artificielle', aiBody: 'Concevoir des assistants intelligents et des interactions avec les données.',
      app: 'À propos de l’application', appBody: 'Un espace pour gérer factures, clients et produits, consulter l’activité et les rapports sur téléphone ou ordinateur.',
      code: 'Esquisse de code', close: 'Fermer le profil du développeur'
    },
    ru: {
      heading: 'Программирование и разработка', name: 'Инженер Мутаз Биллах Хадж Шаабан', role: 'ПО и интеллектуальные системы',
      bio: 'Разработка интеллектуальных бизнес-систем, объединяющих упорядоченные данные, понятные интерфейсы и автоматизацию повседневных процессов, чтобы превратить задачи бизнеса в удобную связанную среду.',
      approach: 'Направления интереса и разработки включают робототехнику, искусственный интеллект и интеграцию программ с оборудованием, с вниманием к удобству и развитию систем.',
      focus: 'Направления разработки', business: 'Бизнес-системы', businessBody: 'Продажи, клиенты, товары и отчёты в единой среде.',
      robotics: 'Робототехника и автоматизация', roboticsBody: 'Логика управления, взаимодействие программ с оборудованием и рабочие процессы.',
      ai: 'Искусственный интеллект', aiBody: 'Проектирование интеллектуальных помощников и взаимодействия с данными.',
      app: 'О приложении', appBody: 'Рабочая среда для счетов, клиентов и товаров, обзора бизнеса и отчётов на телефоне и компьютере.',
      code: 'Эскиз кода', close: 'Закрыть профиль разработчика'
    }
  };
  function identity(api, settings, language='en') {
    let raw;
    try { raw = api?.current?.(); } catch (_) {}
    raw ||= settings?.appIdentity || {};
    const value = typeof raw.name === 'string' ? raw.name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim() : '';
    const stockName=language==='ar'?'مارك ربوت':DEFAULT_NAME;
    if (/^(?:infinity|إنفنتي|انفنتي)$/i.test(value)) return {name:stockName, logo:DEFAULT_LOGO};
    const stock=/^(?:wow(?: furniture| mobilya)?|واو موبيليا|galeri|mark robot|مارك روبوت|مارك ربوت)$/i.test(value);
    const name = value && value.length <= 60 && !stock ? value : stockName;
    const logo = typeof raw.logo === 'string' && raw.logo.length <= 2100000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.logo) ? raw.logo : DEFAULT_LOGO;
    return { name, logo };
  }

  const profileLabels = {
    ar: {approachTitle:'منهج التطوير', markRobot:'مارك ربوت', tabs:'أقسام ملف المطوّر',
      profile:'المطوّر', story:'قصة مارك', features:'إمكانات التطبيق', release:'الإصدار',
      running:'الإصدار الحالي', notes:'ما الجديد؟',
      releaseBody:'تعرّف إلى التحديثات وميزات إصدار مارك الذي تستخدمه الآن.'},
    en: {approachTitle:'Development approach', markRobot:'Mark Robot', tabs:'Developer profile sections',
      profile:'Developer', story:'Mark’s story', features:'Features', release:'Release',
      running:'Current release', notes:'What’s new?',
      releaseBody:'See the changes and features in the version of Mark you are using.'},
    tr: {approachTitle:'Geliştirme yaklaşımı', markRobot:'Mark Robot', tabs:'Geliştirici profili bölümleri',
      profile:'Geliştirici', story:'Mark’ın hikâyesi', features:'Özellikler', release:'Sürüm',
      running:'Geçerli sürüm', notes:'Yenilikler',
      releaseBody:'Kullandığınız Mark sürümünün değişikliklerini ve özelliklerini inceleyin.'},
    fr: {approachTitle:'Approche de développement', markRobot:'Mark Robot', tabs:'Sections du profil développeur',
      profile:'Profil', story:'Histoire de Mark', features:'Fonctions', release:'Version',
      running:'Version actuelle', notes:'Quoi de neuf ?',
      releaseBody:'Découvrez les nouveautés de la version de Mark que vous utilisez.'},
    ru: {approachTitle:'Подход к разработке', markRobot:'Mark Robot', tabs:'Разделы профиля разработчика',
      profile:'Разработчик', story:'История Марка', features:'Функции', release:'Версия',
      running:'Текущая версия', notes:'Что нового?',
      releaseBody:'Посмотрите изменения и возможности версии Марка, которой вы пользуетесь.'}
  };
  for(const row of Object.values(profileLabels))globalThis.WOWChatBrand?.localize?.(row);
  for (const [locale, labels] of Object.entries(profileLabels)) Object.assign(copy[locale], labels);
  if (typeof module === 'object' && module.exports) module.exports = {identity, copy};
  if (typeof document === 'undefined') return;
  const dialog = document.getElementById('wfDevDialog');
  const locale = () => document.documentElement.lang.toLowerCase().split(/[-_]/)[0];
  const labelsForPage = () => Object.hasOwn(copy, locale()) ? copy[locale()] : copy.en;
  const storyForPage = () => globalThis.WFMarkProductStory?.forLanguage?.(locale());
  const business = ['showroom', 'accounting'].includes(window.WFBusinessApp) ? window.WFBusinessApp : '';
  function businessContent() {
    const lang = ['ar','en','tr','fr','ru'].indexOf(locale());
    const text = (...strings) => strings[lang] || strings[1];
    const sales = business === 'showroom';
    return {
      role: text('مؤسّس مارك روبوت ومبرمجه','Founder and developer of Mark Robot','Mark Robot’un kurucusu ve geliştiricisi','Fondateur et développeur de Mark Robot','Основатель и разработчик Mark Robot'),
      story: text('البداية','Origins','Başlangıç','Origines','История'),
      features: text('الأدوات','Tools','Araçlar','Outils','Функции'),
      storyTitle: text('من الصالة إلى المعمل','From showroom to workshop','Mağazadan atölyeye','Du magasin à l’atelier','Из салона в мастерскую'),
      releaseBody: text('عند طلب الدعم، أرسل اسم التطبيق ورقم الإصدار.','Include the app name and version when requesting support.','Destek isterken uygulama adını ve sürümünü belirtin.','Pour une demande d’aide, indiquez le nom et la version de l’application.','При обращении в поддержку укажите приложение и его версию.'),
      copyVersion: text('نسخ معلومات الإصدار','Copy version info','Sürüm bilgisini kopyala','Copier la version','Скопировать сведения'),
      copied: text('تم النسخ','Copied','Kopyalandı','Copié','Скопировано'),
      selectVersion: text('حدّد النص وانسخه يدويًا','Select and copy the text manually','Metni seçip kopyalayın','Sélectionnez et copiez le texte','Выделите и скопируйте текст'),
      appBody: sales
        ? text('من أول زيارة للعميل حتى تسليم الطلبية.','From the first visit to delivery.','İlk ziyaretten teslimata.','De la première visite à la livraison.','От первого визита до доставки.')
        : text('من تكلفة القطعة إلى متابعة حسابات الشركة.','From unit costs to company accounts.','Birim maliyetten şirket hesaplarına.','Du coût unitaire aux comptes de l’entreprise.','От себестоимости до счетов компании.'),
      tools: sales ? [
        [text('العملاء','Customers','Müşteriler','Clients','Клиенты'),text('سجّل بيانات العميل وراجع فواتيره.','Save contact details and review invoices.','İletişim bilgilerini kaydedin ve faturaları inceleyin.','Enregistrez les coordonnées et consultez les factures.','Сохраняйте контакты и проверяйте счета.')],
        [text('المنتجات','Products','Ürünler','Produits','Товары'),text('ابحث عن الموديل وراجع سعر البيع.','Find a model and check its selling price.','Modeli bulun ve satış fiyatını kontrol edin.','Retrouvez un modèle et son prix de vente.','Найдите модель и проверьте цену продажи.')],
        [text('البروفورما','Pro forma','Proforma','Pro forma','Проформа'),text('اجمع القطع والكميات في عرض واحد.','Combine items and quantities in one quote.','Ürün ve adetleri tek teklifte toplayın.','Regroupez articles et quantités sur un devis.','Соберите товары и их количество в одном предложении.')],
        [text('إتيكيت العرض','Price tags','Fiyat etiketleri','Étiquettes','Ценники'),text('جهّز بطاقات الأسعار للصالة.','Prepare price tags for display.','Mağaza için fiyat etiketleri hazırlayın.','Préparez les étiquettes du magasin.','Подготовьте ценники для салона.')]
      ] : [
        [text('تكلفة المنتج','Product costs','Ürün maliyeti','Coût du produit','Себестоимость'),text('راجع الخامات وتكلفة القطعة.','Check materials and unit costs.','Malzemeleri ve birim maliyeti inceleyin.','Consultez les matières et le coût unitaire.','Проверьте материалы и себестоимость изделия.')],
        [text('التصنيع','Production','Üretim','Production','Производство'),text('تابع مراحل العمل في المعمل.','Follow progress on the workshop floor.','Atölyedeki üretim aşamalarını takip edin.','Suivez les étapes de fabrication.','Следите за этапами производства.')],
        [text('الصناديق','Cashboxes','Kasalar','Caisses','Кассы'),text('راجع حركات القبض والصرف.','Review receipts and payments.','Tahsilat ve ödemeleri inceleyin.','Consultez les entrées et sorties.','Проверьте поступления и выплаты.')],
        [text('التقارير','Reports','Raporlar','Rapports','Отчёты'),text('قارن المبيعات بالتكاليف وتابع الربح.','Compare sales with costs and track profit.','Satış ve maliyetleri karşılaştırıp kârı izleyin.','Comparez ventes et coûts et suivez le bénéfice.','Сравните продажи с расходами и оцените прибыль.')]
      ]
    };
  }
  const scriptURL = document.currentScript?.src;
  const asset = file => scriptURL ? new URL(file, scriptURL).href : (/\/platform(?:\/|$)/.test(location.pathname) ? '../' : './') + file;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }
  function symbol(type) {
    const paths = {
      code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
      profile:'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
      story:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
      features:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
      release:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
      copy:'M9 9h12v12H9zM15 6V3H3v12h3',
      close: 'm6 6 12 12M18 6 6 18'
    };
    const wrap = node('span', 'wf-dev-icon');
    wrap.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[type]);
    svg.append(path);
    wrap.append(svg);
    return wrap;
  }

  function mountAbout() {
    const host = document.getElementById('stab-about'), identityCard = host?.querySelector('.wf-about-identity');
    if (!identityCard || !storyForPage() || host.querySelector('.wf-product-story')) return;
    const section = node('section', 'wf-product-story'), title = node('h3');
    title.id = 'wfProductStoryTitle';
    section.setAttribute('aria-labelledby', title.id);
    const introduction = node('p');
    const list = node('dl', 'wf-product-features');
    section.append(title, introduction, list);
    identityCard.after(section);

    const name = host.querySelector('[data-i18n="name_mutez"]');
    const desc = host.querySelector('[data-i18n="desc_mutez"]');
    const photo = host.querySelector('img[alt="Mutez Billah"]');
    if (photo) photo.src = asset('developer-portrait.jpg');
    name?.removeAttribute('data-i18n');
    desc?.removeAttribute('data-i18n');
    let link;
    if (desc && dialog) {
      link = node('button', 'wf-product-profile-link');
      link.type = 'button';
      link.setAttribute('aria-haspopup', 'dialog');
      link.setAttribute('aria-controls', dialog.id);
      link.addEventListener('click', () => { if (!dialog.open) dialog.showModal(); });
      desc.after(link);
    }
    return () => {
      const info = storyForPage();
      title.textContent = info.heading;
      introduction.textContent = info.story[0];
      list.setAttribute('aria-label', info.featuresHeading);
      list.replaceChildren(...info.features.map(feature => {
        const pair = node('div');
        pair.append(node('dt', '', feature.title), node('dd', '', feature.body));
        return pair;
      }));
      if (name) name.textContent = info.name;
      if (desc) desc.textContent = info.story[1];
      if (photo) photo.alt = info.name;
      if (link) link.textContent = info.profileLink;
    };
  }

  function mountProfile() {
    const header = dialog?.querySelector(':scope > header'), profile = dialog?.querySelector('.wf-dev-profile');
    const name = profile?.querySelector('#wfDevName'), bio = profile?.querySelector('.wf-dev-bio');
    if (!header || !profile || !name || !bio || dialog.dataset.wfDeveloperProfile === 'ready') return;
    dialog.dataset.wfDeveloperProfile = 'ready';
    dialog.classList.add('wf-developer-profile');

    const headerLabel = header.querySelector('strong'), close = header.querySelector('[data-dialog-close]');
    const tag = node('div', 'wf-dev-tag'), tools = node('div', 'wf-dev-tools');
    const face = node('img', 'wf-dev-mark');
    face.width = 44; face.height = 44;
    const artwork = business && (document.querySelector('link[rel="icon"]')?.href || asset(business+'/icon-192.png'));
    face.src = window.WOWChatBrand?.icon || artwork || asset('assets/mark-face.svg');
    if (business) {
      tag.append(face);
      document.getElementById('wfDevCredit')?.setAttribute('aria-controls',dialog.id);
    } else tools.append(face);
    if (headerLabel) {
      headerLabel.removeAttribute('data-i18n');
      headerLabel.id = 'wfDevHeading';
      if (!business) tag.append(symbol('code'));
      tag.append(headerLabel);
      dialog.setAttribute('aria-labelledby', headerLabel.id);
    }
    if (close) {
      close.removeAttribute('data-wf-ui-aria-label');
      close.replaceChildren(symbol('close'));
      tools.append(close);
    }
    header.append(tag, tools);
    name.removeAttribute('data-i18n');
    const role = node('p', 'wf-dev-role');
    const originalDescription = bio.querySelector('p');
    originalDescription?.remove();
    bio.prepend(name, role);
    const photo = profile.querySelector('.wf-dev-photo img');
    if (photo) {
      if (business) {
        const fallback = () => photo.replaceWith(symbol('profile'));
        photo.addEventListener('error', fallback, {once:true});
        if (photo.complete && !photo.naturalWidth) fallback();
      } else photo.src = asset('developer-portrait.jpg');
    }
    const extras = [...dialog.children].filter(child => child !== header && child !== profile);
    const tabs = node('div', 'wf-dev-tabs'), body = node('div', 'wf-dev-body');
    tabs.setAttribute('role','tablist');
    const sections = ['profile','story','features','release'];
    const chapters = sections.map(key => {
      const tab = node('button', 'wf-dev-tab'), pane = node('div','wf-dev-pane');
      tab.type = 'button';
      tab.id = 'wf-dev-tab-'+key;
      tab.dataset.devChapter = key;
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls','wf-dev-pane-'+key);
      pane.id = 'wf-dev-pane-'+key;
      pane.tabIndex = 0;
      pane.setAttribute('role','tabpanel');
      pane.setAttribute('aria-labelledby',tab.id);
      tabs.append(tab);
      body.append(pane);
      return {tab, pane, key};
    });
    dialog.append(tabs, body);

    const summary = node('section', 'wf-dev-block wf-dev-summary'), summaryTitle = node('h3'), paragraphs = node('div');
    summary.append(summaryTitle, paragraphs);
    const approach = node('section', 'wf-dev-block wf-dev-approach'), approachTitle = node('h3');
    const biography = node('p'), method = node('p');
    approach.append(approachTitle, biography, method);
    const app = node('section', 'wf-dev-block wf-dev-app'), appTitle = node('h3'), brand = node('div', 'wf-dev-app-identity');
    const logo = node('img'), appName = node('bdi'), appDescription = node('p'), features = node('dl', 'wf-dev-disciplines');
    logo.alt = ''; logo.width = 88; logo.height = 36;
    appName.dir = 'auto';
    const defaultLogo = artwork || asset('assets/mark-robot-logo.svg');
    logo.addEventListener('error', () => { if (logo.getAttribute('src') !== defaultLogo) logo.src = defaultLogo; });
    brand.append(logo, appName);
    app.append(appTitle, brand, appDescription, features);
    const release = node('section', 'wf-dev-block wf-dev-release'), releaseTitle = node('h3');
    const releaseValue = node('bdi','wf-dev-version'), releaseBody = node('p'), notes = node('button','wf-dev-notes');
    releaseValue.dir = 'ltr';
    notes.type = 'button';
    notes.setAttribute('aria-haspopup','dialog');
    release.append(releaseTitle, releaseValue, releaseBody, notes);
    const copyButton = node('button','wf-dev-copy'), copyStatus = node('p','wf-dev-status');
    const manual = node('input','wf-dev-manual');
    let copyRequest = 0;
    function resetCopy() {
      copyRequest++;
      manual.hidden = true;
      copyStatus.textContent = '';
    }
    if (business) {
      const actions = node('div','wf-dev-actions');
      manual.readOnly = manual.hidden = true;
      manual.addEventListener('click',()=>manual.select());
      copyButton.type = 'button';
      copyStatus.setAttribute('role','status');
      actions.append(notes,copyButton);
      release.append(actions,copyStatus,manual);
      dialog.addEventListener('close',resetCopy);
      copyButton.addEventListener('click',async () => {
        const value = releaseValue.textContent;
        if (!value || !dialog.open) return;
        const labels = businessContent();
        resetCopy();
        const request = copyRequest;
        try {
          await navigator.clipboard.writeText(value);
          if (request === copyRequest) copyStatus.textContent = labels.copied;
        } catch {
          if (request !== copyRequest || !dialog.open || chapters[3].pane.hidden) return;
          copyStatus.textContent = labels.selectVersion;
          manual.setAttribute('aria-label', labels.copyVersion);
          manual.hidden = false;
          manual.value = value;
          manual.focus();
          manual.select();
        }
      });
    }
    chapters[0].pane.append(profile, approach, ...extras);
    chapters[1].pane.append(summary);
    chapters[2].pane.append(app);
    chapters[3].pane.append(release);

    function notesLauncher() {
      return [...document.querySelectorAll('#wfSidebarReleaseNotes,.wf-release-notes-link')].find(button => !button.disabled && !button.hidden);
    }
    notes.addEventListener('click', () => {
      if (dialog.open) notesLauncher()?.click();
    });
    function select(index, focus = false) {
      if (business && index !== 3) resetCopy();
      chapters.forEach(({tab,pane}, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        pane.hidden = !active;
      });
      notes.hidden = !notesLauncher();
      body.scrollTop = 0;
      if (focus) chapters[index].tab.focus({preventScroll:true});
    }
    chapters.forEach(({tab},index) => {
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const direction = getComputedStyle(tabs).direction === 'rtl' ? -1 : 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? chapters.length-1 :
          (index+(event.key === 'ArrowRight' ? direction : -direction)+chapters.length)%chapters.length;
        select(next, true);
      });
    });
    select(0);

    function refreshVersion() {
      const data = document.querySelector('script[data-surface][data-release]')?.dataset;
      const candidate = (business ? data?.appRelease : null) ?? data?.release ?? window.WFAppUpdates?.release;
      const valid = /^\d{1,9}$/.test(String(candidate ?? ''));
      releaseValue.hidden = !valid;
      releaseValue.textContent = valid ? (business ? appName.textContent+' ' : '')+'v'+candidate : '';
      copyButton.hidden = !valid;
    }
    const refresh = () => {
      const product = business && businessContent();
      const labels = product ? {...labelsForPage(), ...product} : labelsForPage(), info = storyForPage();
      const current = product ? {name:window.WFBusinessRoutes?.name(business) || document.title, logo:artwork}
        : identity(window.WFAppIdentity, typeof S === 'object' ? S.settings : {},locale());
      if (headerLabel) headerLabel.textContent = labels.heading;
      name.textContent = info?.name || labels.name;
      role.textContent = labels.role;
      if (photo) photo.alt = '';
      face.alt = product ? current.name : labels.markRobot;
      if (close) { close.title = labels.close; close.setAttribute('aria-label', labels.close); }
      tabs.setAttribute('aria-label', labels.tabs);
      for(const {tab,key} of chapters) {
        if (product) tab.replaceChildren(symbol(key),node('span','',labels[key]));
        else tab.textContent = labels[key];
      }
      approachTitle.textContent = labels.approachTitle;
      biography.textContent = labels.bio;
      method.textContent = labels.approach;
      summaryTitle.textContent = labels.storyTitle || info?.storyHeading || labels.approachTitle;
      const story = info?.story || [labels.bio, labels.approach];
      paragraphs.replaceChildren(...(product ? story.slice(0,2) : story).map(text => node('p', '', text)));
      const entries = product ? product.tools.map(([title,body])=>({title,body})) : info?.features || [];
      features.replaceChildren(...entries.map(({title,body}) => {
        const field = node('div', 'wf-dev-discipline');
        field.append(node('dt', '', title), node('dd', '', body));
        return field;
      }));
      appTitle.textContent = labels.app;
      logo.src = current.logo === DEFAULT_LOGO ? defaultLogo : current.logo;
      appName.textContent = current.name;
      appDescription.textContent = labels.appBody;
      releaseTitle.textContent = labels.running;
      refreshVersion();
      if (product) {
        copyButton.replaceChildren(symbol('copy'),node('span','',labels.copyVersion));
        resetCopy();
      }
      releaseBody.textContent = labels.releaseBody;
      notes.textContent = labels.notes;
      notes.hidden = !notesLauncher();
    };
    let wasOpen = dialog.open;
    new MutationObserver(() => {
      if (dialog.open && !wasOpen) {
        if (business) refreshVersion();
        else refresh();
        select(0);
      }
      wasOpen = dialog.open;
    }).observe(dialog, {attributes:true, attributeFilter:['open']});
    return refresh;
  }

  const refreshers = [mountAbout(), mountProfile()].filter(Boolean);
  const refresh = () => refreshers.forEach(update => update());
  refresh();
  if (refreshers.length) new MutationObserver(refresh).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
})();
