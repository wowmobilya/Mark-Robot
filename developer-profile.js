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
  for (const [locale, labels] of Object.entries(profileLabels)) Object.assign(copy[locale], labels);
  if (typeof module === 'object' && module.exports) module.exports = {identity, copy};
  if (typeof document === 'undefined') return;
  const dialog = document.getElementById('wfDevDialog');
  const locale = () => document.documentElement.lang.toLowerCase().split(/[-_]/)[0];
  const labelsForPage = () => Object.hasOwn(copy, locale()) ? copy[locale()] : copy.en;
  const storyForPage = () => globalThis.WFMarkProductStory?.forLanguage?.(locale());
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
    face.src = asset('assets/mark-face.svg');
    tools.append(face);
    if (headerLabel) {
      headerLabel.removeAttribute('data-i18n');
      headerLabel.id = 'wfDevHeading';
      tag.append(symbol('code'), headerLabel);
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
    if (photo) photo.src = asset('developer-portrait.jpg');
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
    const defaultLogo = asset('assets/mark-robot-logo.svg');
    logo.addEventListener('error', () => { if (logo.getAttribute('src') !== defaultLogo) logo.src = defaultLogo; });
    brand.append(logo, appName);
    app.append(appTitle, brand, appDescription, features);
    const release = node('section', 'wf-dev-block wf-dev-release'), releaseTitle = node('h3');
    const releaseValue = node('bdi','wf-dev-version'), releaseBody = node('p'), notes = node('button','wf-dev-notes');
    releaseValue.dir = 'ltr';
    notes.type = 'button';
    notes.setAttribute('aria-haspopup','dialog');
    release.append(releaseTitle, releaseValue, releaseBody, notes);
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

    const refresh = () => {
      const labels = labelsForPage(), info = storyForPage();
      const current = identity(window.WFAppIdentity, typeof S === 'object' ? S.settings : {},locale());
      if (headerLabel) headerLabel.textContent = labels.heading;
      name.textContent = info?.name || labels.name;
      role.textContent = labels.role;
      if (photo) photo.alt = '';
      face.alt = labels.markRobot;
      if (close) { close.title = labels.close; close.setAttribute('aria-label', labels.close); }
      tabs.setAttribute('aria-label', labels.tabs);
      for(const {tab,key} of chapters)tab.textContent = labels[key];
      approachTitle.textContent = labels.approachTitle;
      biography.textContent = labels.bio;
      method.textContent = labels.approach;
      summaryTitle.textContent = info?.storyHeading || labels.approachTitle;
      paragraphs.replaceChildren(...(info?.story || [labels.bio, labels.approach]).map(text => node('p', '', text)));
      features.replaceChildren(...(info?.features || []).map(({title,body}) => {
        const field = node('div', 'wf-dev-discipline');
        field.append(node('dt', '', title), node('dd', '', body));
        return field;
      }));
      appTitle.textContent = labels.app;
      logo.src = current.logo === DEFAULT_LOGO ? defaultLogo : current.logo;
      appName.textContent = current.name;
      appDescription.textContent = labels.appBody;
      const releaseScript = document.querySelector('script[data-surface][data-release]');
      const candidate = releaseScript?.dataset.release ?? window.WFAppUpdates?.release;
      const valid = /^\d{1,9}$/.test(String(candidate ?? ''));
      releaseTitle.textContent = labels.running;
      releaseValue.hidden = !valid;
      releaseValue.textContent = valid ? 'v'+candidate : '';
      releaseBody.textContent = labels.releaseBody;
      notes.textContent = labels.notes;
      notes.hidden = !notesLauncher();
    };
    let wasOpen = dialog.open;
    new MutationObserver(() => {
      if (dialog.open && !wasOpen) { refresh(); select(0); }
      wasOpen = dialog.open;
    }).observe(dialog, {attributes:true, attributeFilter:['open']});
    return refresh;
  }

  const refreshers = [mountAbout(), mountProfile()].filter(Boolean);
  const refresh = () => refreshers.forEach(update => update());
  refresh();
  if (refreshers.length) new MutationObserver(refresh).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
})();
