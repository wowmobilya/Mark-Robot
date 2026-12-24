(() => {
  const card = document.querySelector('.wf-greeting-flip');
  if (!card) return;
  const dashboard = card.closest('.page');
  const track = card.querySelector('.wf-greeting-faces');
  if (!dashboard || !track) return;
  let briefVisible = true;
  // Move the live controls, keeping their original clock, locale and navigation handlers.
  const eventSlides = new Map();
  if (window.WFBusinessApp === 'accounting') {
    for (const [id,control,path] of [
      ['wfBriefFairs','wfFairCard','M3 10V6l2-3h14l2 3v4M3 10c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0M5 13v8h14v-8M10 21v-5h4v5'],
      ['wfBriefCalendar','wfTurkeyCalendar','M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h3']
    ]) {
      const panel = document.createElement('div');
      panel.className='wf-greeting-extra wf-brief-event';
      panel.id=id;
      track.append(panel);
      eventSlides.set(panel,{control,path});
    }
  }
  const allFaces = [...track.children];
  let faces = allFaces.slice();
  if (!faces.length) return;
  const labelIds = {
    greetingCard:'greetingSub', tipCardStandalone:'tipLabel tipText',
    wfGreetingWeather:'wfWeatherTitle', wfGreetingLogo:'wfGreetingLogoTitle', wfGreetingRobot:'wfRobotTitle', wfPrayer:'wfPrayerTitle'
  };
  const robot = faces.find(panel => panel.id === 'wfGreetingRobot');
  let initialFace = Math.max(0,faces.indexOf(robot));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const weatherPanel = document.getElementById('wfGreetingWeather');
  const weatherTitle = document.getElementById('wfWeatherTitle');
  const weatherStatus = document.getElementById('wfWeatherStatus');
  const temperature = document.getElementById('wfWeatherTemp');
  const week = document.getElementById('wfWeatherDays');
  const logoTitle = document.getElementById('wfGreetingLogoTitle');
  const logoTarget = document.getElementById('wfGreetingLogoImage');
  const identityLogo = document.getElementById('wfSidebarLogo');
  const words = {
    ar: ['إينغول، بورصة', 'المطر خلال 7 أيام', 'جارٍ تحديث الطقس…', 'الطقس غير متاح الآن', 'مارك ربوت', 'مم'],
    tr: ['İnegöl, Bursa', '7 günlük yağmur', 'Hava durumu yükleniyor…', 'Hava durumu şu an alınamıyor', 'Mark Robot', 'mm'],
    en: ['İnegöl, Bursa', '7-day rain forecast', 'Updating weather…', 'Weather unavailable', 'Mark Robot', 'mm'],
    fr: ['İnegöl, Bursa', 'Pluie sur 7 jours', 'Météo en cours…', 'Météo indisponible', 'Mark Robot', 'mm'],
    ru: ['Инегёль, Бурса', 'Дождь на 7 дней', 'Загрузка погоды…', 'Погода недоступна', 'Mark Robot', 'мм'],
  };
  const weatherWords = {
    ar:{conditions:['صحو','غائم جزئيًا','غائم','ضباب','أمطار','ثلوج','عواصف رعدية'],forecast:'المطر المتوقع · 7 أيام',stale:'آخر توقّع محفوظ'},
    tr:{conditions:['Açık','Parçalı bulutlu','Bulutlu','Sisli','Yağmurlu','Karlı','Gök gürültülü'],forecast:'Beklenen yağmur · 7 gün',stale:'Son kaydedilen tahmin'},
    en:{conditions:['Clear','Partly cloudy','Cloudy','Fog','Rain','Snow','Thunderstorms'],forecast:'Expected rain · 7 days',stale:'Last saved forecast'},
    fr:{conditions:['Ciel dégagé','Partiellement nuageux','Nuageux','Brouillard','Pluie','Neige','Orages'],forecast:'Pluie prévue · 7 jours',stale:'Dernière prévision enregistrée'},
    ru:{conditions:['Ясно','Переменная облачность','Облачно','Туман','Дождь','Снег','Грозы'],forecast:'Прогноз дождя · 7 дней',stale:'Последний сохранённый прогноз'}
  };
  globalThis.WOWChatBrand?.localize?.(words);
  const glyphs = {
    sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M19 5l-1.4 1.4M6.4 17.6 5 19M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    moon:'M20 15A8.6 8.6 0 0 1 9 4a8.8 8.8 0 1 0 11 11Z',
    part:'M8 3v2m-5 3h2m-.5-3.5L6 6m6-1.5L10.5 6M8 8a3 3 0 0 1 3 3m-5 7a3 3 0 0 1 1-5.8 4.8 4.8 0 0 1 8.9-1A3.5 3.5 0 1 1 18 18Z',
    'part-night':'M9 3a5 5 0 0 0 5 6.5A6 6 0 0 1 4 8a5.5 5.5 0 0 1 5-5ZM7 20a3 3 0 0 1 0-6 5 5 0 0 1 9-1.5 3.9 3.9 0 1 1 2 7.5Z',
    cloud:'M6 18a4 4 0 0 1-.4-8 6 6 0 0 1 11.5.8A3.6 3.6 0 1 1 18 18Z',
    fog:'M6 13a3.1 3.1 0 0 1 .4-6.1 5 5 0 0 1 9.5.6A2.8 2.8 0 1 1 17 13M4 16h16M7 20h10',
    rain:'M6 13a3.1 3.1 0 0 1 .4-6.1 5 5 0 0 1 9.5.6A2.8 2.8 0 1 1 17 13M8 16l-2 4m7-4-2 4m7-4-2 4',
    snow:'M6 13a3.1 3.1 0 0 1 .4-6.1 5 5 0 0 1 9.5.6A2.8 2.8 0 1 1 17 13M7 17v3m-1.3-2.2 2.6 1.4m0-1.4-2.6 1.4M15 16v5m-2.2-3.8 4.4 2.6m0-2.6-4.4 2.6',
    storm:'M6 13a3.1 3.1 0 0 1 .4-6.1 5 5 0 0 1 9.5.6A2.8 2.8 0 1 1 17 13M13 13l-3 4h4l-3 4'
  };
  const weatherFoot = document.createElement('div');
  weatherFoot.className = 'wf-weather-foot';
  const weatherLegend = document.createElement('span');
  const weatherSource = weatherPanel.querySelector('small');
  const weatherCredit = document.createElement('a');
  weatherCredit.href = 'https://open-meteo.com/';
  weatherCredit.target = '_blank';
  weatherCredit.rel = 'noopener noreferrer';
  weatherCredit.textContent = weatherSource?.textContent || 'Open-Meteo';
  weatherSource?.remove();
  weatherFoot.append(weatherLegend, weatherCredit);
  weatherPanel.append(weatherFoot);
  const carouselWords = {
    ar: {card:'البطاقة الذكية',pages:'صفحات البطاقة الذكية',slide:'صفحة',open:'عرض',names:['الترحيب','نصيحة اليوم','الطقس','هوية البرنامج','مارك ربوت','مواقيت الصلاة'],hint:'اسحب أفقيًا أو استخدم الأسهم والمؤشر الجانبي للتنقل. اضغط المساحة الخالية لعرض الصفحة التالية.'},
    tr: {card:'Akıllı kart',pages:'Akıllı kart sayfaları',slide:'Sayfa',open:'Göster',names:['Karşılama','Günün önerisi','Hava durumu','Uygulama kimliği','Mark Robot','Namaz vakitleri'],hint:'Sayfalar arasında yatay kaydırarak, ok tuşlarıyla veya yan göstergeyle geçin. Sonraki sayfa için boş alana dokunun.'},
    en: {card:'Smart card',pages:'Smart card pages',slide:'Slide',open:'Show',names:['Welcome','Today’s tip','Weather','App identity','Mark Robot','Prayer times'],hint:'Swipe horizontally or use the arrow keys and side indicator to switch pages. Tap the empty area to show the next page.'},
    fr: {card:'Carte intelligente',pages:'Pages de la carte',slide:'Page',open:'Afficher',names:['Accueil','Conseil du jour','Météo','Identité de l’application','Mark Robot','Horaires de prière'],hint:'Balayez horizontalement ou utilisez les flèches et l’indicateur latéral. Touchez une zone vide pour passer à la page suivante.'},
    ru: {card:'Умная карточка',pages:'Страницы карточки',slide:'Слайд',open:'Показать',names:['Приветствие','Совет дня','Погода','Оформление приложения','Mark Robot','Время молитвы'],hint:'Листайте горизонтально либо используйте стрелки и боковой индикатор. Нажмите на свободную область для перехода дальше.'}
  };
  for(const row of Object.values(carouselWords))globalThis.WOWChatBrand?.localize?.(row);
  const playbackWords = {
    ar:['تشغيل التنقل التلقائي','إيقاف التنقل التلقائي'],
    tr:['Otomatik geçişi başlat','Otomatik geçişi duraklat'],
    en:['Play automatic switching','Pause automatic switching'],
    fr:['Démarrer le défilement automatique','Mettre en pause le défilement automatique'],
    ru:['Включить автоматическое переключение','Приостановить автоматическое переключение']
  };
  const faceNames = ['greetingCard','tipCardStandalone','wfGreetingWeather','wfGreetingLogo','wfGreetingRobot','wfPrayer'];
  const dailyNames = {ar:'المهام اليومية',en:'Daily tasks',tr:'Günlük görevler',fr:'Tâches quotidiennes',ru:'Ежедневные задачи'};
  const interactive = 'button,a,input,select,textarea,summary,[role="button"],[role="link"],[contenteditable="true"]';
  const pager = document.createElement('nav');
  pager.className = 'wf-smart-pager';
  pager.style.setProperty('--wf-smart-pages', String(faces.length));
  const hint = document.createElement('span');
  hint.id = 'wfSmartCardHint';
  hint.className = 'wf-smart-sr-only';
  card.setAttribute('role', 'group');
  card.removeAttribute('aria-labelledby');
  card.setAttribute('aria-describedby', hint.id);
  card.setAttribute('aria-keyshortcuts', 'ArrowDown ArrowUp ArrowRight ArrowLeft Home End Enter Space');
  card.tabIndex = 0;
  let pageButtons = faces.map((panel, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wf-smart-page';
    button.dataset.faceIndex = String(index);
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', event => { event.stopPropagation(); chooseFace(faces.indexOf(panel)); });
    if (eventSlides.has(panel)) {
      button.innerHTML='<span class="mk-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+eventSlides.get(panel).path+'"/></svg></span>';
    }
    pager.append(button);
    panel.setAttribute('role', 'group');
    if (labelIds[panel.id]) panel.setAttribute('aria-labelledby', labelIds[panel.id]);
    return button;
  });
  const allButtons = new Map(allFaces.map((panel, i) => [panel, pageButtons[i]]));
  const playback = document.createElement('button');
  playback.type = 'button';
  playback.className = 'wf-smart-playback';
  playback.innerHTML = '<svg class="wf-smart-play-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 5 10 7-10 7Z"/></svg><svg class="wf-smart-pause-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14M16 5v14"/></svg>';
  track.id ||= 'wfSmartCardFaces';
  playback.setAttribute('aria-controls', track.id);
  pager.append(playback);
  card.querySelectorAll('.greeting-msg,.tip-card-text').forEach(text => { text.tabIndex = 0; });
  card.append(pager, hint);
  const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=40.08&longitude=29.51&timezone=Europe%2FIstanbul&forecast_days=7&current=temperature_2m,weather_code,is_day&daily=rain_sum,showers_sum,weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&hourly=temperature_2m,precipitation_probability,weather_code,is_day';
  let timer, animation, forecast, fetched = 0, loading = false, failed = false, retryAfter = 0;
  let intervalSeconds = 10;
  const autoplayKey = 'wf.smartCard.autoplay';
  let savedAutoplay = null;
  try { savedAutoplay = localStorage.getItem(autoplayKey); } catch (_) {}
  let autoplay = savedAutoplay !== 'false';
  let motionOptIn = savedAutoplay === 'true';
  let face = initialFace, robotSpeaking = false, reportOpen = false, interacting = false;
  let activePanel = null, entrance, entrancePending = true;
  let swipe = null, suppressTapUntil = 0;
  const phoneWidth = matchMedia('(max-width: 600px)');
  const isRtl = () => document.documentElement.dir === 'rtl';

  function autoplayEnabled() {
    return autoplay && (motionOptIn || !(reduced.matches || document.documentElement.dataset.wfMotion === 'reduced'));
  }

  function setAutoplay(enabled, save = true) {
    if (enabled === autoplay && enabled === autoplayEnabled()) return;
    autoplay = enabled;
    if (enabled) motionOptIn = true;
    if (!enabled && animation?.automatic) cancelFlip();
    syncPager();
    schedule();
    // A manual page change pauses this visit, without editing the company's
    // settings. Staff without settings access may still control playback.
    if (!save || (window.WFWorkspaceUI && !window.WFAccountAccess?.can?.('settings.edit'))) return;
    if (window.WFSmartCardSettings) window.WFSmartCardSettings.setAutoplay(enabled);
    else try { localStorage.setItem(autoplayKey, String(enabled)); } catch (_) {}
  }

  const edges = ['accounting','showroom'].includes(window.WFBusinessApp) ? [-1,1].map(step=>{
    const button = document.createElement('button');
    button.type='button';
    button.className='mk-deck-arrow';
    button.dataset.step=String(step);
    button.innerHTML='<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';
    button.addEventListener('click',event=>{event.stopPropagation();chooseFace(face+step);});
    return button;
  }) : [];

  function syncSelection() {
    for(const arrow of edges){
      const other=pageButtons[(face+Number(arrow.dataset.step)+pageButtons.length)%pageButtons.length];
      if (arrow.parentElement!==pager) pager.append(arrow);
      arrow.setAttribute('aria-controls',other.getAttribute('aria-controls'));
      arrow.setAttribute('aria-label',other.getAttribute('aria-label') || '');
      arrow.title=other.title;
    }
    for (const [index, button] of pageButtons.entries()) {
      const current = index === face;
      const ariaCurrent = current ? 'page' : 'false';
      if (button.getAttribute('aria-current') !== ariaCurrent) button.setAttribute('aria-current', ariaCurrent);
      if (button.tabIndex !== (current ? 0 : -1)) button.tabIndex = current ? 0 : -1;
    }
  }

  // The business dashboard reuses the existing slide order, visibility,
  // report launcher and prayer/weather panels. It never writes a second set of preferences.
  const summary = window.WFWorkspaceUI && window.WFBusinessRoutes && robot
    ? document.createElement('div') : null;
  if (summary) {
    summary.className='mk-today';
    const shortcuts = {
      wfPrayer:'M20.6 14.2A9 9 0 0 1 9.8 3.4a9 9 0 1 0 10.8 10.8ZM17 3v6m-3-3h6',
      wfGreetingWeather:'M7 11a5 5 0 1 1 9-3M9 2v1m-7 7h1m1-6 1 1M7 20a4 4 0 1 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6Z',
      greetingCard:'M10 6h11M10 12h11M10 18h11M2 5l2 2 3-4M2 11l2 2 3-4M2 17l2 2 3-4'
    };
    for (const [id,d] of Object.entries(shortcuts)) {
      const shortcut=document.createElement('button');
      shortcut.type='button';
      shortcut.setAttribute('aria-controls',id);
      shortcut.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg><span></span>';
      shortcut.addEventListener('click',event=>{
        event.stopPropagation();
        const next=faces.findIndex(panel=>panel.id===id);
        if(next!==-1)chooseFace(next);
      });
      summary.append(shortcut);
    }
    robot.querySelector('.wf-robot-actions').before(summary);
    if (window.WFBusinessApp==='accounting') {
      // Keep the original report launcher and its accessibility/voice lifecycle.
      const wave=document.createElementNS('http://www.w3.org/2000/svg','svg');
      wave.setAttribute('viewBox','0 0 32 24');
      wave.setAttribute('aria-hidden','true');
      wave.classList.add('wf-brief-wave');
      wave.innerHTML='<path d="M2 10v4m14-12v20m14-12v4"/><path d="M7 6v12m18-13v14"/><path d="M11.5 8v8m9-9v10"/>';
      robot.querySelector('.wf-robot-report')?.prepend(wave);
      const date=document.createElement('time');
      date.className='wf-brief-date';
      robot.querySelector('.wf-robot-heading')?.append(date);
      const showDate=()=>{
        const now=new Date(),locale=document.documentElement.lang||'ar';
        const key=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
        if(date.dateTime===key&&date.lang===locale)return;
        date.dateTime=key;
        date.lang=locale;
        date.textContent=new Intl.DateTimeFormat(locale,{weekday:'long',day:'numeric',month:'long',calendar:'gregory',numberingSystem:'latn'}).format(now);
      };
      showDate();
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)showDate();});
      window.addEventListener('wf-page-change',showDate);
      new MutationObserver(showDate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      const tip=track.querySelector('.tip-card-icon');
      if(tip){
        tip.setAttribute('aria-hidden','true');
        tip.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9Zm1 4h4m-2-4v-6m-2-2 2 2 2-2"/></svg>';
      }
    }
  }
  function syncPager() {
    const locale = document.documentElement.lang || 'ar';
    const text = carouselWords[locale] || carouselWords.en;
    const number = new Intl.NumberFormat(locale,{numberingSystem:'latn'});
    pager.setAttribute('aria-label', text.pages);
    const action = (playbackWords[locale] || playbackWords.en)[autoplayEnabled() ? 1 : 0];
    playback.setAttribute('aria-label', action);
    playback.title = action;
    playback.dataset.autoplay = String(autoplayEnabled());
    hint.textContent = text.hint;
    card.setAttribute('aria-label', text.card);
    faces.forEach((panel, index) => {
      const daily = panel.id === 'greetingCard' && panel.dataset.wfDailyFace !== undefined;
      if (panel.id === 'greetingCard') panel.setAttribute('aria-labelledby', daily ? 'wfSmartDailyTitle' : 'greetingSub');
      const eventName = eventSlides.has(panel) && (window.WFSmartCardSettings?.pageName?.(panel.id) || panel.firstElementChild?.title);
      if (eventName) panel.setAttribute('aria-label',eventName);
      const name = eventName || (summary && panel===robot && window.WFBusinessRoutes.summaryName()) ||
        (daily && (dailyNames[locale] || dailyNames.en)) || text.names[faceNames.indexOf(panel.id)] || text.slide;
      const button = pageButtons[index];
      button.setAttribute('aria-label', `${text.open} ${name} (${number.format(index + 1)} / ${number.format(faces.length)})`);
      button.title = name;
      panel.setAttribute('aria-roledescription', text.slide);
    });
    if(summary){
      for(const button of summary.querySelectorAll('button')){
        const panel=faces.find(item=>item.id===button.getAttribute('aria-controls'));
        button.hidden=!panel;
        if(panel)button.lastElementChild.textContent=allButtons.get(panel).title;
      }
      summary.hidden=!summary.querySelector('button:not([hidden])');
    }
    syncSelection();
  }

  let lastPrefs;
  function applyPreferences(prefs, resetFace, availabilityOnly = false) {
    lastPrefs = prefs;
    if (swipe || settling.length) resetDrag();
    const previous = faces[face];
    const ordered = prefs.order.filter(id => prefs.visible.includes(id))
      .map(id => allFaces.find(panel => panel.id === id)).filter(Boolean);
    if (eventSlides.size) {
      for (const [panel] of eventSlides) {
        const index=ordered.indexOf(panel);
        if (index>=0 && !panel.querySelector(':scope > button:not([hidden])')) ordered.splice(index,1);
      }
      // A saved event may have expired. Keep the summary available without changing the stored preference.
      if (!ordered.length) ordered.push(robot || allFaces[0]);
    }
    if (!ordered.length) return;
    if (resetFace) cancelFlip();
    if (ordered.length !== faces.length || ordered.some((panel, index) => panel !== faces[index])) {
      cancelFlip();
      faces = ordered;
      pageButtons = faces.map(panel => allButtons.get(panel));
      pageButtons.forEach((button, index) => { button.dataset.faceIndex = String(index); });
      pager.replaceChildren(...pageButtons, playback);
      pager.hidden = faces.length === 1;
      pager.style.setProperty('--wf-smart-pages', String(faces.length));
    }
    initialFace = Math.max(0, faces.findIndex(panel => panel.id === prefs.initial));
    if (!availabilityOnly) {
      autoplay = prefs.autoplay;
      motionOptIn = autoplay && prefs.autoplayExplicit !== false;
    }
    intervalSeconds = prefs.interval;
    if (card.dataset.smartDensity !== prefs.density) card.dataset.smartDensity = prefs.density;
    showFace(resetFace || !faces.includes(previous) ? initialFace : faces.indexOf(previous));
    syncPager();
    schedule();
  }

  function weatherType(code, daylight = true) {
    if (code === 0) return [daylight ? 'sun' : 'moon',0];
    if (code === 1 || code === 2) return [daylight?'part':'part-night',1];
    if (code === 3) return ['cloud',2];
    if (code === 45 || code === 48) return ['fog',3];
    if ([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code)) return ['rain',4];
    if ([71,73,75,77,85,86].includes(code)) return ['snow',5];
    if ([95,96,99].includes(code)) return ['storm',6];
    return ['cloud',-1];
  }
  function weatherIcon(type) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns,'svg'), path = document.createElementNS(ns,'path');
    icon.setAttribute('class','wf-weather-icon'); icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true'); icon.setAttribute('focusable','false');
    icon.dataset.weatherIcon = type;
    path.setAttribute('d',glyphs[type]); icon.append(path);
    return icon;
  }

  const dayWords = {
    ar:['توقعات اليوم','نهارًا','ليلًا','الأمطار المتوقعة','العظمى','الصغرى','شروق الشمس','غروب الشمس','أعلى كمية أمطار متوقعة {day} ({mm}).','لا تُتوقع أمطار خلال الأيام السبعة.','تُتوقع أمطار بكمية {mm}.','لا تُتوقع أمطار في هذا اليوم.'],
    en:['Daily forecast','Daytime','Night','Expected rain','High','Low','Sunrise','Sunset','Most rain is expected on {day} ({mm}).','No rain is expected over the seven days.','Expected rainfall is {mm}.','No rain is expected on this day.'],
    tr:['Günlük tahmin','Gündüz','Gece','Beklenen yağmur','En yüksek','En düşük','Gün doğumu','Gün batımı','En fazla yağmur {day} günü bekleniyor ({mm}).','Yedi gün boyunca yağmur beklenmiyor.','Beklenen yağmur miktarı {mm}.','Bu gün yağmur beklenmiyor.'],
    fr:['Prévisions du jour','Jour','Nuit','Pluie prévue','Maximum','Minimum','Lever du soleil','Coucher du soleil','Le plus de pluie est prévu {day} ({mm}).','Aucune pluie prévue sur les sept jours.','La quantité de pluie prévue est de {mm}.','Aucune pluie prévue ce jour-là.'],
    ru:['Прогноз на день','День','Ночь','Ожидаемый дождь','Максимум','Минимум','Восход','Закат','Больше всего дождя ожидается в этот день: {day} ({mm}).','В ближайшие семь дней дождя не ожидается.','Ожидаемое количество дождя — {mm}.','В этот день дождя не ожидается.']
  };
  const dateForDay = date => new Date(date + 'T12:00:00Z');
  const rainForDay = (daily,i) => daily.rain_sum[i] + daily.showers_sum[i];
  let selectedDate;
  const detail = window.WFOperations?.register({
    id:'weather-day',parent:'dashboard',
    title:Object.fromEntries(Object.entries(dayWords).map(([lang,values])=>[lang,values[0]])),
    onEnter(){drawDay();refreshWeather();},onLanguage:drawDay
  });
  const places=window.WFTurkeyLocationPicker;
  const cityButton=document.createElement('button');
  cityButton.className='wf-weather-city';cityButton.type='button';
  cityButton.setAttribute('aria-controls','page-weather-day');
  cityButton.onclick=event=>{
    event.stopPropagation();
    window.WFOperations?.open('weather-day');
    if(detail?.page.classList.contains('active'))detail.title?.focus({preventScroll:true});
  };
  let picker,city,weatherOwner,weatherRequest,autoChecked=false;
  function ownerKey(){
    const access=window.WFAccountAccess,actor=access?.actor?.();
    if(['checking','locked'].includes(document.documentElement.dataset.wfAccountState)||access?.hasAccounts?.()&&!actor)return '';
    return 'wf.weather.city.v1.'+JSON.stringify([window.WFCloud?.getSnapshot?.().workspaceId||'',actor?.id||'']);
  }
  function clearCityForecast(){
    weatherRequest?.abort();weatherRequest=null;loading=failed=false;
    forecast=null;fetched=retryAfter=0;selectedDate=undefined;
  }
  function configureCity(){
    if(!places||!window.WFTurkeyCities)return;
    const key=ownerKey();
    if(key===weatherOwner)return;
    weatherOwner=key;picker?.cancel();picker?.host.remove();picker=city=null;autoChecked=false;
    clearCityForecast();
    if(!key)return;
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      city=places.resolve(saved);autoChecked=!!city&&!saved.auto;
    }catch{}
    picker=places.create({initial:city,active:()=>ownerKey()===key&&
      (detail?.page.classList.contains('active')||dashboard.classList.contains('active')&&activePanel===weatherPanel),
      onSelect(point,auto){
        if(ownerKey()!==key)return;
        autoChecked=true;
        // Store names, never the device's coordinates. Re-resolve using the
        // bundled catalog before any weather request, including after reload.
        try{localStorage.setItem(key,JSON.stringify({province:point.province,district:point.district,auto}));}catch{}
        if(city?.province===point.province&&city?.district===point.district&&forecast&&!failed)return;
        city=point;clearCityForecast();refreshWeather();
      }});
  }
  function updateDayContent(content){
    if(!picker){detail.body.replaceChildren(content);return;}
    if(picker.host.parentNode!==detail.body)detail.body.replaceChildren(picker.host);
    picker.translate();
    if(picker.host.nextSibling)picker.host.nextSibling.replaceWith(content);
    else detail.body.append(content);
  }
  configureCity();
  function updateWeatherOwner(){
    if(!places||weatherOwner===ownerKey())return;
    configureCity();render();
    if(detail?.page.classList.contains('active'))refreshWeather();
    else refreshActiveWeather();
  }
  window.addEventListener('wf-account-access-change',updateWeatherOwner);
  const hourWords={
    ar:['التوقعات كل ثلاث ساعات','احتمال الهطول','يبلغ احتمال الهطول ذروته ({p}) خلال الساعة المنتهية عند {t}.','التوقعات بالساعة غير متاحة لهذا اليوم.'],
    tr:['Üç saatlik tahmin','Yağış olasılığı','En yüksek yağış olasılığı saat {t} itibarıyla sona eren bir saat için {p}.','Bu gün için saatlik tahmin yok.'],
    en:['Three-hour forecast','Precipitation chance','The highest chance of precipitation is {p} in the hour ending at {t}.','Hourly forecasts are unavailable for this day.'],
    fr:['Prévisions par tranches de trois heures','Risque de précipitations','Le risque de précipitations est maximal ({p}) dans l’heure qui se termine à {t}.','Les prévisions horaires sont indisponibles pour ce jour.'],
    ru:['Прогноз каждые три часа','Вероятность осадков','Наибольшая вероятность осадков ({p}) приходится на час, заканчивающийся в {t}.','Почасовой прогноз на этот день недоступен.']
  };
  function hourlySection(create,locale,date,conditions){
    const labels=hourWords[locale]||hourWords.en, hourly=forecast.hourly;
    const section=create('section');section.className='wf-weather-hours';
    section.append(create('h3',labels[0]));
    const slots=new Map();
    if(Array.isArray(hourly?.time))hourly.time.forEach((stamp,index)=>{
      if(typeof stamp!=='string'||!stamp.startsWith(date+'T')||!/^([01]\d|2[0-3]):00$/.test(stamp.slice(11)))return;
      slots.set(Number(stamp.slice(11,13)),index);
    });
    const percent=new Intl.NumberFormat(locale,{numberingSystem:'latn',style:'percent'});
    const temp=new Intl.NumberFormat(locale,{numberingSystem:'latn',maximumFractionDigits:0});
    const time=new Intl.DateTimeFormat(locale,{numberingSystem:'latn',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'UTC'});
    const timeLabel=hour=>time.format(Date.UTC(2000,0,1,hour));
    function chance(index){const value=hourly?.precipitation_probability?.[index];return Number.isFinite(value)&&value>=0&&value<=100?value:null;}
    const probabilities=Array.from({length:24},(_,hour)=>chance(slots.get(hour)));
    if(probabilities.every(value=>value!==null)){
      const high=Math.max(...probabilities);
      if(high>Math.min(...probabilities)){
        const summary=create('p',labels[2].replace('{p}',percent.format(high/100)).replace('{t}',timeLabel(probabilities.indexOf(high))));
        summary.className='wf-weather-plan-note';section.append(summary);
      }
    }
    const list=create('ol');
    for(let hour=0;hour<24;hour+=3){
      const index=slots.get(hour);if(index===undefined)continue;
      const degrees=hourly.temperature_2m?.[index],prob=chance(index),[type,code]=weatherType(hourly.weather_code?.[index],hourly.is_day?.[index]!==0);
      if(!Number.isFinite(degrees)&&prob===null&&code===-1)continue;
      const item=create('li'),clock=create('time',timeLabel(hour));clock.dateTime=hourly.time[index];item.append(clock);
      if(code>=0){item.append(weatherIcon(type),create('span',conditions.conditions[code]));}
      if(Number.isFinite(degrees))item.append(create('bdi',temp.format(degrees)+' °C'));
      if(prob!==null)item.append(create('small',labels[1]+' '+percent.format(prob/100)));
      list.append(item);
    }
    section.append(list.childElementCount?list:create('p',labels[3]));
    return section;
  }
  function drawDay(){
    if(!detail?.page.classList.contains('active'))return;
    const locale=(document.documentElement.lang||'ar').split('-')[0], labels=dayWords[locale]||dayWords.en;
    const [place,,pending,unavailable,,unit]=words[locale]||words.en;
    function weatherState(){
      const state=document.createElement('div');
      state.className='wf-weather-state';state.setAttribute('role','status');state.setAttribute('aria-busy',String(loading));
      state.textContent=failed&&!loading?unavailable:pending;
      if(failed&&!loading){
        const retry=document.createElement('button');retry.type='button';retry.className='btn btn-p';
        retry.textContent=({ar:'إعادة المحاولة',en:'Try again',tr:'Tekrar dene',fr:'Réessayer',ru:'Повторить'})[locale]||'Try again';
        retry.onclick=()=>{
          if(loading||!retry.isConnected||!detail.page.classList.contains('active'))return;
          retryAfter=0;refreshWeather();
        };
        state.append(retry);
      }
      return state;
    }
    if(!forecast){updateDayContent(weatherState());return;}
    const daily=forecast.daily,i=Math.max(0,daily.time.indexOf(selectedDate)),date=daily.time[i];
    const format=new Intl.NumberFormat(locale,{numberingSystem:'latn',maximumFractionDigits:1});
    const dateLabel=new Intl.DateTimeFormat(locale,{numberingSystem:'latn',dateStyle:'full',timeZone:'Europe/Istanbul'}).format(dateForDay(date));
    const mm=rainForDay(daily,i),[type,code]=weatherType(daily.weather_code?.[i]);
    const conditions=weatherWords[locale]||weatherWords.en;
    const create=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
    const panel=create('article');panel.className='wf-weather-detail';
    const heading=create('header'), headingText=create('div');
    headingText.append(create('small',city?places.name(city):place),create('h2',dateLabel));
    heading.append(weatherIcon(type),headingText);
    const description=[conditions.conditions[code],mm?labels[10].replace('{mm}',format.format(mm)+' '+unit):labels[11],failed?conditions.stale:''].filter(Boolean).join(' · ');
    const metrics=create('dl');
    function metric(label,text){if(!text)return;const group=create('div');group.append(create('dt',label),create('dd',text));metrics.append(group);}
    metric(labels[3],format.format(mm)+' '+unit);
    for(const [field,index] of [['temperature_2m_max',4],['temperature_2m_min',5]]){
      const value=daily[field]?.[i];if(Number.isFinite(value))metric(labels[index],format.format(value)+' °C');
    }
    // The API returns local wall-clock times in the requested Europe/Istanbul zone.
    for(const [field,index] of [['sunrise',6],['sunset',7]]){
      const value=daily[field]?.[i];if(typeof value!=='string'||!value.startsWith(date+'T'))continue;
      const wallTime=new Date(value+'Z');
      if(Number.isFinite(+wallTime))metric(labels[index],new Intl.DateTimeFormat(locale,{numberingSystem:'latn',hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(wallTime));
    }
    panel.append(heading,create('p',description),metrics,hourlySection(create,locale,date,conditions),weatherCredit.cloneNode(true));
    if(failed||loading)panel.prepend(weatherState());
    updateDayContent(panel);
  }
  function render() {
    const locale = (document.documentElement.lang || 'ar').toLowerCase().split('-')[0];
    const [place, , pending, unavailable, brand, unit] = words[locale] || words.en;
    const labels = weatherWords[locale] || weatherWords.en;
    drawDay();
    if(picker&&detail){
      cityButton.textContent=city?places.name(city):place;
      cityButton.title=cityButton.textContent;
      if(cityButton.parentElement!==weatherTitle)weatherTitle.replaceChildren(cityButton);
    }else weatherTitle.textContent = place;
    logoTitle.textContent = window.WFAppIdentity?.current?.()?.name || brand;
    weatherPanel.dataset.weatherState = forecast ? 'ready' : failed ? 'unavailable' : 'loading';
    weatherFoot.hidden = !forecast;
    weatherStatus.textContent = failed ? unavailable : pending;
    if (!forecast) { temperature.textContent = ''; week.replaceChildren(); return; }
    const [type,current] = weatherType(forecast.current.weather_code,forecast.current.is_day !== 0);
    const condition = labels.conditions[current] || '';
    const dayCopy=dayWords[locale]||dayWords.en;
    const totals=forecast.daily.time.map((_,i)=>rainForDay(forecast.daily,i));
    const peak=Math.max(...totals),peakDay=forecast.daily.time[totals.indexOf(peak)];
    const phase=forecast.current.is_day===1?dayCopy[1]:forecast.current.is_day===0?dayCopy[2]:'';
    const peakLabel=new Intl.DateTimeFormat(locale,{numberingSystem:'latn',weekday:'long',timeZone:'Europe/Istanbul'}).format(dateForDay(peakDay));
    const weekly=peak?dayCopy[8].replace('{day}',peakLabel).replace('{mm}',new Intl.NumberFormat(locale,{numberingSystem:'latn',maximumFractionDigits:1}).format(peak)+' '+unit):dayCopy[9];
    weatherStatus.textContent=[condition,phase,weekly,failed?labels.stale:''].filter(Boolean).join(' · ');
    weatherLegend.textContent = labels.forecast + ' (' + unit + ')';
    const format = new Intl.NumberFormat(locale, {numberingSystem:'latn', maximumFractionDigits: 1 });
    const weekday = new Intl.DateTimeFormat(locale, {numberingSystem:'latn', weekday: 'short', timeZone: 'Europe/Istanbul' });
    const degrees = document.createElement('bdi');
    degrees.textContent = format.format(Math.round(forecast.current.temperature_2m)) + ' °C';
    temperature.replaceChildren(weatherIcon(type),degrees);
    const {time, rain_sum, showers_sum} = forecast.daily;
    week.setAttribute('role','list');
    week.setAttribute('aria-label',labels.forecast);
    week.replaceChildren(...time.map((date, i) => {
      const day = document.createElement('div');
      const label = document.createElement('time');
      const amount = document.createElement('bdi');
      const mm = rain_sum[i] + showers_sum[i];
      const [kind,code] = weatherType(forecast.daily.weather_code?.[i]);
      label.textContent = weekday.format(new Date(date + 'T12:00:00Z'));
      label.dateTime = date;
      label.className = 'wf-weather-day-label';
      amount.className = 'wf-weather-amount';
      amount.textContent = format.format(mm);
      const description = [label.textContent,labels.conditions[code],amount.textContent + ' ' + unit].filter(Boolean).join(' · ');
      day.classList.toggle('rainy', mm > 0);
      day.setAttribute('role','listitem'); day.setAttribute('aria-label',description); day.title = description;
      const button=document.createElement('button');
      button.type='button';button.className='wf-weather-day-button';button.setAttribute('aria-label',description);
      button.setAttribute('aria-controls','page-weather-day');
      button.addEventListener('click',event=>{
        event.stopPropagation();
        selectedDate=date;
        window.WFOperations?.open('weather-day');
        if(detail?.page.classList.contains('active'))detail.title?.focus({preventScroll:true});
      });
      button.append(label,weatherIcon(kind),amount);day.append(button);
      return day;
    }));
  }

  function weatherDisconnected(){
    if(weatherRequest){weatherRequest.abort();weatherRequest=null;}
    loading=false;
    failed=true;
    render();
  }
  window.addEventListener('offline',weatherDisconnected);
  window.addEventListener('online',()=>{
    // Keep the last forecast visible and bypass the error cooldown only on
    // a real connection transition. Hidden faces wait until they are opened.
    if(!failed)return;
    retryAfter=0;
    if(document.hidden)return;
    if(detail?.page.classList.contains('active'))refreshWeather();
    else refreshActiveWeather();
  });
  async function refreshWeather() {
    configureCity();
    if(weatherOwner==='')return;
    if(navigator.onLine===false){weatherDisconnected();return;}
    if(picker&&!autoChecked){
      autoChecked=true;
      const current=picker;
      await current.auto();
      if(current!==picker||weatherOwner!==ownerKey())return;
      if(navigator.onLine===false){weatherDisconnected();return;}
    }
    const now = Date.now();
    if (loading || now < retryAfter || (!failed && now - fetched < 20 * 60 * 1000)) return;
    loading = true;
    render();
    const request=weatherRequest=new AbortController();
    const timeout=setTimeout(()=>request.abort(),8000);
    try {
      const url=new URL(endpoint);
      if(city){
        url.searchParams.set('latitude',city.latitude);
        url.searchParams.set('longitude',city.longitude);
      }
      const response = await fetch(url.href, {signal:request.signal});
      if (!response.ok) throw new Error('Weather unavailable');
      const data = await response.json();
      if (!Number.isFinite(data.current?.temperature_2m) || !Array.isArray(data.daily?.time) || data.daily.time.length !== 7 ||
          !data.daily.time.every(date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))) ||
          !['rain_sum', 'showers_sum'].every(key => Array.isArray(data.daily[key]) && data.daily[key].length === 7 && data.daily[key].every(value=>Number.isFinite(value) && value >= 0))) {
        throw new Error('Incomplete forecast');
      }
      if(request!==weatherRequest)return;
      forecast = data;
      fetched = Date.now();
      failed = false;
    } catch (_) {
      if(request!==weatherRequest)return;
      failed = true;
      retryAfter = Date.now() + 5 * 60 * 1000;
    } finally {
      clearTimeout(timeout);
      if(request===weatherRequest){weatherRequest=null;loading=false;render();}
    }
  }

  function syncLogo() {
    const image = identityLogo;
    const logo = image ? image.cloneNode(false) : document.createTextNode('∞');
    if (image && window.WFWorkspaceUI) logo.removeAttribute('id');
    logoTarget.replaceChildren(logo);
    const identity = window.WFAppIdentity?.current?.();
    if (identity?.name) logoTitle.textContent = identity.name;
  }

  function refreshActiveWeather() {
    if (briefVisible && activePanel?.id === 'wfGreetingWeather' && !document.hidden && dashboard.classList.contains('active')) {
      refreshWeather();
    }
  }

  function startEntrance(){
    const root=document.documentElement;
    if(!entrancePending || !activePanel || root.dataset.wfStartup || root.dataset.wfAccountState==='locked')return;
    entrancePending=false;
    if(activePanel===robot && robot.animate && dashboard.classList.contains('active') && !document.hidden &&
        ['', '#dashboard'].includes(window.location?.hash||'') && !reduced.matches && root.dataset.wfMotion!=='reduced'){
      try {
        entrance=robot.animate([{translate:'0 6px',opacity:.65},{translate:'0 0',opacity:1}],
          {duration:240,easing:'cubic-bezier(.25,.46,.45,.94)'});
        entrance?.finished?.catch?.(()=>{});
      } catch { entrance=null; }
    }
  }
  function showFace(index) {
    face = index;
    const next = faces[index];
    if (activePanel === next) { syncSelection(); return; }
    const hide = panel => {
      panel.inert = true;
      panel.setAttribute('aria-hidden', 'true');
    };
    const opening=!activePanel;
    if (opening) allFaces.filter(panel => panel !== next).forEach(hide);
    else {
      if (activePanel.contains(document.activeElement)) card.focus({preventScroll:true});
      hide(activePanel);
    }
    activePanel = next;
    next.inert = false;
    next.setAttribute('aria-hidden', 'false');
    card.dataset.smartFace = next.id;
    startEntrance();
    syncSelection();
    if (next.id === 'wfGreetingWeather') {
      // Apply the new face before formatting its forecast or starting a request.
      setTimeout(refreshActiveWeather, 0);
    }
  }

  function flip(index = face + 1, direction = 1, automatic = false) {
    if (swipe || settling.length) resetDrag();
    const next = (index + faces.length) % faces.length;
    if (next === face) { schedule(); return; }
    const leaving = activePanel;
    const entering = faces[next];
    const animate = leaving?.animate && entering.animate && !document.hidden && !reduced.matches
      && !(window.WFWorkspaceUI && animation)
      && document.documentElement.dataset.wfMotion !== 'reduced';
    const travel = direction * (isRtl() ? -1 : 1) * (phoneWidth.matches ? 16 : 24);
    const rest = {x:0, opacity:1};
    const exitTarget = {x:-travel * .5, opacity:0};
    let departure = rest, arrival = {x:travel, opacity:.6};
    if (animate && animation) {
      departure = currentPose(leaving);
      if (animation.leaving === entering) arrival = currentPose(entering);
    }
    cancelFlip();
    if (animate) leaving.dataset.smartLeaving = '';
    showFace(next);
    if (!animate) { schedule(); return; }
    const exit = slideFace(leaving, departure, exitTarget);
    const entry = slideFace(entering, arrival, rest);
    const turn = animation = {automatic, leaving, exit, entry};
    const settle = () => {
      if (animation !== turn) return;
      cancelFlip();
      schedule();
    };
    exit.finished.catch(settle);
    entry.finished.then(settle, settle);
  }

  function currentPose(panel) {
    const style = getComputedStyle(panel);
    return {x:parseFloat(style.translate) || 0, opacity:Number(style.opacity)};
  }

  function slideFace(panel, start, end) {
    const translate = [start.x+'px', end.x+'px'];
    const opacity = [start.opacity, end.opacity];
    const duration=window.WFWorkspaceUI ? 120 : 165;
    const shared=window.WFNavigationMotion?.play;
    if (shared) return shared(panel,{translate,opacity},duration,[.22,1,.36,1]);
    // The standalone card can run without the navigation bundle.
    try {
      return panel.animate(translate.map((x,i)=>({translate:x,opacity:opacity[i]})),
        {duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
    } catch { return {finished:Promise.resolve(),cancel(){}}; }
  }

  function chooseFace(index, focusPager = false) {
    if (faces.length < 2) return;
    const next = (index + faces.length) % faces.length;
    setAutoplay(false, !window.WFWorkspaceUI);
    if (focusPager) pageButtons[next].focus({preventScroll:true});
    flip(next, Math.sign(index - face) || 1);
  }

  function cancelFlip() {
    try { entrance?.cancel(); } catch { /* Already disposed. */ }
    entrance=null;
    if (!animation) return;
    const {leaving, exit, entry} = animation;
    animation = null;
    delete leaving.dataset.smartLeaving;
    exit.cancel();
    entry.cancel();
  }

  // Avoid rotation, weather work and motion while the business brief is off
  // screen. Leave the user's saved playback choice and the active face intact.
  if (['accounting','showroom'].includes(window.WFBusinessApp) && window.IntersectionObserver) {
    new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (visible === briefVisible) return;
      briefVisible = visible;
      if (visible) refreshActiveWeather();
      else if (animation?.automatic) cancelFlip();
      schedule();
    }).observe(track);
  }

  function schedule() {
    clearTimeout(timer);
    if (!briefVisible || faces.length < 2 || !autoplayEnabled() || interacting || document.hidden || document.documentElement.dataset.wfStartup || document.documentElement.dataset.wfAccountState==='locked' || !dashboard.classList.contains('active') || animation || robotSpeaking || reportOpen || robot?.dataset.speaking === 'true' || robot?.dataset.tracking === 'true' ||
        (card.matches(':focus-within') && document.activeElement !== playback) ||
        (card.matches(':hover') && !playback.matches(':hover'))) return;
    timer = setTimeout(() => flip(face + 1, 1, true), intervalSeconds * 1000);
  }

  playback.addEventListener('click', event => {
    event.stopPropagation();
    playback.focus({preventScroll:true});
    setAutoplay(!autoplayEnabled());
  });
  // A drag is a preview. Only a committed turn selects a face, requests
  // weather, changes the timer or exposes the new controls to assistive tech.
  const businessDeck = ['accounting','showroom'].includes(window.WFBusinessApp);
  const calm = () => reduced.matches || document.documentElement.dataset.wfMotion === 'reduced';
  let settling = [];
  function stopGlide() {
    const current = settling;
    settling = [];
    for (const item of current) {
      item.player?.cancel();
      delete item.panel.dataset.smartLeaving;
    }
  }
  function clearPreview(g) {
    if (!g?.peer) return;
    for (const panel of [g.base,g.peer]) {
      panel.style.removeProperty('translate');
      panel.style.removeProperty('scale');
      panel.style.removeProperty('opacity');
    }
    delete g.peer.dataset.smartLeaving;
    g.peer = null;
  }
  function resetDrag() {
    if (swipe?.frame) cancelAnimationFrame(swipe.frame);
    clearPreview(swipe);
    swipe = null;
    interacting = false;
    stopGlide();
  }
  function pose(x, span) {
    const distance = Math.min(1, Math.abs(x) / span);
    return {translate:x+'px 0',scale:String(1-.075*distance),opacity:1-.22*distance};
  }
  function paintPreview(g) {
    g.frame = 0;
    if (g !== swipe || !g.locked || calm()) return;
    const x = Math.max(-g.span, Math.min(g.span, g.dx));
    const sign = Math.sign(x) || 1;
    const step = isRtl() ? sign : -sign;
    const peer = faces[(face + step + faces.length) % faces.length];
    if (g.peer !== peer) {
      clearPreview(g);
      g.peer = peer;
      peer.dataset.smartLeaving = '';
    }
    g.sign = sign;
    g.offset = x;
    Object.assign(g.base.style, pose(x,g.span));
    Object.assign(peer.style, pose(x-sign*g.span,g.span));
  }
  function finishPreview(g, step) {
    const {base,peer,span,sign,offset} = g;
    clearPreview(g);
    if (step) {
      setAutoplay(false, false);
      showFace((face + step + faces.length) % faces.length);
    }
    if (!peer || !base.animate || calm() || document.hidden) return;
    const out = step ? base : peer;
    out.dataset.smartLeaving = '';
    const end = step ? sign*span : 0;
    const group = settling = [];
    try {
      for (const [panel,shift] of [[base,0],[peer,-sign*span]]) {
        const player = panel.animate([pose(offset+shift,span),pose(end+shift,span)],
          {duration:step?185:160,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
        group.push({player,panel});
        player.finished.catch(()=>{});
      }
      const done = () => {if (settling === group) stopGlide();};
      group[0].player.finished.then(done,done);
    } catch {
      stopGlide();
      delete out.dataset.smartLeaving;
    }
  }
  function followPointer(event) {
    const g = swipe;
    if (!g || g.id !== event.pointerId || !businessDeck) return;
    const dx = event.clientX-g.x, dy = event.clientY-g.y;
    if (!g.locked) {
      if (Math.max(Math.abs(dx),Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy)*1.35 || window.getSelection()?.toString()) {
        swipe = null;
        suppressTapUntil = performance.now()+400;
        return;
      }
      g.locked = true;
      g.span = Math.max(1,track.clientWidth)+6;
      cancelFlip();
      stopGlide();
      try { track.setPointerCapture(event.pointerId); } catch {}
    }
    if (event.timeStamp-g.sampleTime > 55) {
      g.anchorX = g.lastX;
      g.sampleTime = g.lastTime;
    }
    g.dx = dx;
    g.lastX = event.clientX;
    g.lastTime = event.timeStamp;
    if (!g.frame && !calm()) g.frame=requestAnimationFrame(()=>paintPreview(g));
  }
  card.addEventListener('pointerdown', event => {
    interacting = true;
    clearTimeout(timer);
    if (!event.isPrimary) { resetDrag(); return; }
    suppressTapUntil = 0;
    if (faces.length < 2 || !track.contains(event.target) || event.button !== 0) return;
    const control = event.target.closest(interactive);
    if (control && !(businessDeck && event.pointerType !== 'mouse' && control.closest('.mk-today,.wf-robot-report,.wf-brief-event'))) return;
    if (event.pointerType === 'touch' || businessDeck) {
      swipe = {id:event.pointerId, x:event.clientX, y:event.clientY, base:activePanel,
        anchorX:event.clientX, lastX:event.clientX, lastTime:event.timeStamp, sampleTime:event.timeStamp};
    }
  });
  function endInteraction(event) {
    if (!event.isPrimary || !interacting) return;
    const g = swipe;
    if (g && g.id !== event.pointerId) return;
    if (g?.frame) cancelAnimationFrame(g.frame);
    swipe = null;
    interacting = false;
    if (g) {
      const dx = event.clientX-g.x, dy = event.clientY-g.y;
      const speed = (event.clientX-g.anchorX)/Math.max(1,event.timeStamp-g.sampleTime);
      const flick = g.locked && Math.abs(dx)>=20 && speed*Math.sign(dx)>.46;
      const across = g.locked || Math.abs(dx)>Math.abs(dy)*1.5;
      const commit = event.type === 'pointerup' && across && (Math.abs(dx)>=38 || flick)
        && !window.getSelection()?.toString();
      const step = (isRtl() ? dx>0 : dx<0) ? 1 : -1;
      if (commit || g.locked) {
        suppressTapUntil = performance.now()+450;
        if (g.peer && (!commit || g.sign===Math.sign(dx))) finishPreview(g,commit?step:0);
        else {
          clearPreview(g);
          if (commit) chooseFace(face+step);
        }
      }
    }
    schedule();
  }
  if (businessDeck) {
    track.addEventListener('pointermove',followPointer,{passive:true});
    track.addEventListener('lostpointercapture',event=>{
      if (swipe?.locked && event.target===track) endInteraction(event);
    });
    // Do not block the browser's vertical scrolling or pinch-to-zoom.
    const interrupt = () => { resetDrag(); schedule(); };
    window.addEventListener('blur',interrupt);
    window.addEventListener('resize',interrupt);
    document.addEventListener('pointerdown',event=>{
      if (swipe && !event.isPrimary) interrupt();
    },true);
    track.addEventListener('click',event=>{
      if (event.detail && performance.now()<suppressTapUntil) {
        suppressTapUntil=0;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },true);
  }
  document.addEventListener('pointerup', endInteraction);
  document.addEventListener('pointercancel', endInteraction);
  card.addEventListener('click', event => {
    if (window.WFBusinessApp==='accounting' && !track.contains(event.target)) return;
    const selection = window.getSelection();
    if (event.target.closest(interactive) || (selection && !selection.isCollapsed)) return;
    if (event.detail && performance.now() < suppressTapUntil) { suppressTapUntil = 0; return; }
    const text = event.target.closest('.greeting-msg,.tip-card-text');
    if (text && text.scrollHeight > text.clientHeight + 1) return;
    chooseFace(face + 1);
  });
  card.addEventListener('keydown', event => {
    const pageButton = event.target.closest('.wf-smart-page');
    if (event.target !== card && !pageButton) return;
    const current = pageButton ? Number(pageButton.dataset.faceIndex) : face;
    const rtl = isRtl();
    let target = null;
    if (event.key === 'ArrowDown') target = current + 1;
    else if (event.key === 'ArrowUp') target = current - 1;
    else if (event.key === 'ArrowRight') target = current + (rtl ? -1 : 1);
    else if (event.key === 'ArrowLeft') target = current + (rtl ? 1 : -1);
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = faces.length - 1;
    else if (!pageButton && (event.key === 'Enter' || event.key === ' ')) target = current + 1;
    if (target !== null) { event.preventDefault(); chooseFace(target, Boolean(pageButton)); }
  });
  for (const name of ['focusin', 'pointerenter', 'pointerleave']) card.addEventListener(name, schedule);
  card.addEventListener('focusout', () => queueMicrotask(schedule));
  card.addEventListener('wf-robot-speaking', event => {
    robotSpeaking = Boolean(event.detail?.active);
    if (robotSpeaking && animation?.automatic) cancelFlip();
    schedule();
  });
  window.addEventListener('wf-robot-motion', event => {
    if (event.detail?.active && animation?.automatic) cancelFlip();
    schedule();
  });
  window.addEventListener('wf-robot-report-visibility', event => {
    reportOpen = Boolean(event.detail?.open);
    if (reportOpen) { resetDrag(); cancelFlip(); }
    schedule();
  });
  function syncMotion() {
    if (swipe || settling.length) resetDrag();
    if ((entrance || animation) && (reduced.matches || document.documentElement.dataset.wfMotion === 'reduced')) {
      cancelFlip();
    }
    syncPager();
    schedule();
  }
  reduced.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resetDrag(); cancelFlip(); }
    else refreshActiveWeather();
    schedule();
  });
  new MutationObserver(() => {
    if (!dashboard.classList.contains('active')) {
      resetDrag(); cancelFlip();
      if (activePanel?.id !== 'wfBriefCalendar' || !document.querySelector('#page-holidays.active')) showFace(initialFace);
    } else refreshActiveWeather();
    schedule();
  }).observe(dashboard, {attributes:true, attributeFilter:['class']});
  new MutationObserver(records => {
    if(records.some(record=>record.attributeName==='data-wf-account-state'))updateWeatherOwner();
    if (records.some(record => record.attributeName === 'lang')) render();
    startEntrance();
    syncMotion();
  }).observe(document.documentElement, {attributes:true, attributeFilter:['lang', 'data-wf-motion','data-wf-startup','data-wf-account-state']});
  if (identityLogo) new MutationObserver(syncLogo).observe(identityLogo, {attributes:true, attributeFilter:['src']});
  const appName = document.querySelector('#wfSidebarBrand > strong');
  if (appName) new MutationObserver(syncLogo).observe(appName, {childList:true, subtree:true, characterData:true});
  syncLogo();
  render();
  window.addEventListener('wf-smart-card-change', event => applyPreferences(event.detail.prefs, event.detail.resetFace));
  window.addEventListener('wf-smart-daily-face-change', syncPager);
  if (eventSlides.size) {
    const changes=new MutationObserver(bindEvents);
    const available=new Set();
    function bindEvents() {
      let changed=false, openInitial=false;
      for (const [panel,{control}] of eventSlides) {
        const button=document.getElementById(control);
        if (!button || !card.contains(button)) continue;
        if (button.parentElement!==panel) {
          if (lastPrefs?.initial===panel.id && !button.hidden) openInitial=true;
          panel.append(button);
          changes.observe(button,{attributes:true,attributeFilter:['hidden']});
        }
        // The fair timer rewrites hidden on ticks. Never reset a drag, manual pause or timer for a tick.
        if (available.has(panel)===button.hidden) {
          if (button.hidden) available.delete(panel); else available.add(panel);
          changed=true;
        }
      }
      if (changed && lastPrefs) applyPreferences(lastPrefs,openInitial,true);
    }
    changes.observe(card,{childList:true});
    for (const [panel] of eventSlides) changes.observe(panel,{childList:true});
    bindEvents();
  }
  if (window.WFSmartCardSettings) applyPreferences(window.WFSmartCardSettings.current(), true);
  else if (eventSlides.size) applyPreferences({order:allFaces.map(el=>el.id),visible:allFaces.map(el=>el.id),
    initial:robot?.id,autoplay,autoplayExplicit:motionOptIn,interval:intervalSeconds,density:'normal'},true);
  else { showFace(initialFace); syncPager(); schedule(); }
})();

(() => {
  const host=document.getElementById('dashIntelligence');
  if (!host) return;
  const modes=['list','tiles','bars','ring','strip'];
  const copy={
    ar:['شكل العرض','قائمة','بطاقات','مخطط شريطي','مخطط دائري','نسب الأنواع','أنواع أخرى'],
    en:['Display style','List','Cards','Bar chart','Donut chart','Category shares','Other types'],
    tr:['Görünüm','Liste','Kartlar','Çubuk grafik','Halka grafik','Tür oranları','Diğer türler'],
    fr:['Présentation','Liste','Cartes','Graphique à barres','Diagramme en anneau','Parts par type','Autres types'],
    ru:['Вид','Список','Карточки','Линейчатая диаграмма','Кольцевая диаграмма','Доли по видам','Другие типы']
  };
  const summaryModes=['list','tiles','spotlight','ledger','columns'];
  const summaryLabels={ar:['بطاقة بارزة','سجل','أعمدة'],en:['Spotlight','Ledger','Columns'],fr:['En vedette','Registre','Colonnes'],ru:['Акцент','Реестр','Колонки'],tr:['Vurgu','Defter','Sütunlar']};
  const summaryKey='wf.dashboard.summaryStyle';
  const names={ar:['ملخّص الأعمال','توزيع المنتجات'],en:['Business summary','Product breakdown'],tr:['İş özeti','Ürün dağılımı'],fr:['Résumé d’activité','Répartition des produits'],ru:['Сводка бизнеса','Распределение товаров']};
  let summaryMode='list';
  try{const saved=localStorage.getItem(summaryKey);if(summaryModes.includes(saved))summaryMode=saved;}catch{}
  const key='wf.dashboard.overviewStyle';
  let mode='bars';
  try{const saved=localStorage.getItem(key);if(modes.includes(saved))mode=saved;}catch{}
  const paths={
    list:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
    tiles:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    spotlight:'M3 4h18v10H3z M3 18h7m4 0h7',
    ledger:'M4 3h16v18H4z M4 9h16M4 15h16M14 9v12',
    columns:'M3 5h5v14H3z M10 5h4v14h-4z M16 5h5v14h-5z',
    bars:'M4 5h10v3H4z M4 11h16v3H4z M4 17h7v3H4z',
    ring:'M12 3a9 9 0 1 0 9 9h-9z M15 3.5v5.5h5.5a8 8 0 0 0-5.5-5.5z',
    strip:'M2 8h20v8H2z M8 8v8m7-8v8'
  };
  const backLabels={ar:'رجوع',en:'Back',tr:'Geri',fr:'Retour',ru:'Назад'};
  function setChoicesOpen(head,open){
    if(!head)return;
    const tray=head.querySelector('.view-choices');
    const trigger=head.querySelector('.view-trigger');
    if(!tray||!trigger)return;
    tray.hidden=!open;
    trigger.setAttribute('aria-expanded',String(open));
    const card=head.closest('.wf-insight-card');
    if(card){
      if(open && !card.classList.contains('wf-view-picking'))
        card.style.minHeight=Math.ceil(card.getBoundingClientRect().height)+'px';
      if(!open)card.style.removeProperty('min-height');
      card.classList.toggle('wf-view-picking',open);
    }
    if(open){
      const back=backLabels[document.documentElement.lang]||backLabels.en;
      trigger.replaceChildren(document.createTextNode('× '+back));
      trigger.setAttribute('aria-label',back);
    }
  }
  function mountChoices(head,values,labels,current,key,caption,onChoose){
    if(!head)return;
    let trigger=head.querySelector('.view-trigger');
    let tray=head.querySelector('.view-choices');
    if(!trigger){
      trigger=document.createElement('button');
      trigger.type='button';trigger.className='view-trigger';
      tray=document.createElement('div');tray.className='view-choices';tray.hidden=true;
      tray.id=key+'-choices';tray.setAttribute('role','group');
      trigger.setAttribute('aria-controls',tray.id);
      trigger.setAttribute('aria-expanded','false');
      trigger.onclick=()=>{
        const opening=tray.hidden;
        host.querySelectorAll('.wf-insight-head').forEach(other=>setChoicesOpen(other,false));
        setChoicesOpen(head,opening);
        if(!opening)draw();
      };
      head.append(trigger,tray);
      values.forEach(value=>{
        const button=document.createElement('button');button.type='button';
        button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[value]+'"/></svg><b></b>';
        button.onclick=()=>{onChoose(value);try{localStorage.setItem(key,value);}catch{}setChoicesOpen(head,false);draw();trigger.focus();};
        tray.append(button);
      });
      head.addEventListener('keydown',event=>{if(event.key==='Escape'&&!tray.hidden){event.stopPropagation();setChoicesOpen(head,false);draw();trigger.focus();}});
    }
    tray.setAttribute('aria-label',caption);
    Array.from(tray.children).forEach((button,i)=>{
      button.querySelector('b').textContent=labels[i];
      button.setAttribute('aria-pressed',String(values[i]===current));
    });
    if(!tray.hidden){
      const back=backLabels[document.documentElement.lang]||backLabels.en;
      trigger.replaceChildren(document.createTextNode('× '+back));
      trigger.setAttribute('aria-label',back);
    }else{
      trigger.replaceChildren(tray.children[values.indexOf(current)].firstChild.cloneNode(true),document.createTextNode(labels[values.indexOf(current)]));
      trigger.setAttribute('aria-label',caption+' · '+labels[values.indexOf(current)]);
    }
  }
  const accounting=window.WFBusinessApp==='accounting';
  const reports=accounting?document.getElementById('wfReportsOverview'):null;
  const cycleLabels={
    ar:['العرض السابق','العرض التالي'],en:['Previous view','Next view'],
    tr:['Önceki görünüm','Sonraki görünüm'],fr:['Vue précédente','Vue suivante'],
    ru:['Предыдущий вид','Следующий вид']
  };
  function canBrowse(target){
    const access=window.WFAccountAccess;
    return document.documentElement.dataset.wfAccountState==='ready' &&
      !access?.isRevalidating?.()&&!access?.ledgerLanding?.()&&
      access?.canRoute?.('products')&&access.canRoute(target===reports?'reports':'dashboard');
  }
  // Only the chart style changes. The current scope supplies every count;
  // cycling never reloads products, alters filters or persists a preference.
  function mountCycle(target,catalog,available,current,words){
    const lang=document.documentElement.lang;
    const [previous,next]=cycleLabels[lang]||cycleLabels.en;
    let group=catalog.querySelector('.catalog-cycle');
    if(!group){
      group=document.createElement('div');
      group.className='catalog-cycle';group.setAttribute('role','group');
      group.innerHTML='<button type="button" data-step="-1"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14 6-6 6 6 6"/></svg></button>'+
        '<button type="button" data-step="1"><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><span aria-live="polite" aria-atomic="true"></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg></button>';
      catalog.querySelector('.wf-catalog-total').after(group);
    }
    group.setAttribute('aria-label',(names[lang]||names.en)[1]+' · '+words[0]);
    const label=value=>words[modes.indexOf(value)+1];
    const advance=step=>available[(available.indexOf(current)+step+available.length)%available.length];
    for(const button of group.children){
      const step=Number(button.dataset.step);
      button.title=(step>0?next:previous)+' · '+label(advance(step));
      button.setAttribute('aria-label',button.title);
      button.onclick=()=>{
        if(!group.isConnected||!canBrowse(target)||group.closest('[hidden],[data-wf-access-hidden]'))return;
        mode=advance(step);
        const details=catalog.querySelector('.wow-report-details');
        if(details)details.open=true;
        draw();
        if(!document.documentElement.hasAttribute('data-wf-calm')&&document.documentElement.dataset.wfMotion!=='reduced'&&
          !matchMedia('(prefers-reduced-motion: reduce)').matches){
          window.WFNavigationMotion?.reveal?.(catalog.querySelector('.overview-chart')||group.querySelector('span'));
        }
      };
    }
    const caption=group.querySelector('span');
    if(caption.textContent!==label(current)){
      group.querySelector('button[data-step="1"] path').setAttribute('d',paths[current]);
      caption.textContent=label(current);
    }
  }
  function draw(){
    const words=copy[document.documentElement.lang]||copy.en;
    const labels=names[document.documentElement.lang]||names.en;
    const catalog=host.querySelector('.wf-catalog-total')?.parentElement;
    const catalogHead=catalog?.querySelector('.wf-insight-head');
    const summaryHead=[...host.querySelectorAll('.wf-insight-head')].find(head=>head!==catalogHead);
    const summaryWords=[words[1],words[2],...(summaryLabels[document.documentElement.lang]||summaryLabels.en)];
    mountChoices(summaryHead,summaryModes,summaryWords,summaryMode,summaryKey,labels[0]+' · '+words[0],value=>summaryMode=value);
    if(!accounting)mountChoices(catalogHead,modes,words.slice(1,6),mode,key,labels[1]+' · '+words[0],value=>mode=value);
    host.dataset.summaryView=summaryMode;
    renderCatalog(host,catalog,mode,words);
    if(reports)renderCatalog(reports,reports.querySelector('.wf-catalog-total')?.parentElement,mode,words);
  }
  function renderCatalog(target,catalog,requested,words){
    if(!catalog)return;
    catalog.querySelectorAll('.overview-chart,.overview-other').forEach(el=>el.remove());
    const rows=[...catalog.querySelectorAll('.wf-catalog-row')];
    const count=row=>Number(row.querySelector('b').textContent)||0;
    const total=Number(catalog.querySelector('.wf-catalog-total b').textContent)||0;
    const other=total-rows.reduce((sum,row)=>sum+count(row),0);
    if(other>0 && rows.length){
      const extra=rows[0].cloneNode(true);
      extra.classList.add('overview-other');extra.querySelector('span').textContent=words[6];
      extra.querySelector('b').textContent=String(other);rows[0].parentElement.append(extra);rows.push(extra);
    }
    const filled=rows.filter(row=>count(row)>0).length;
    const available=filled>1?modes:modes.slice(0,3);
    const mode=(!accounting||available.includes(requested))?requested:'bars';
    target.dataset.view=mode;
    if(accounting){
      const controls=catalog.querySelector('.catalog-cycle');
      if(!total||!filled||!canBrowse(target))controls?.remove();
      else mountCycle(target,catalog,available,mode,words);
    }
    const colors=accounting
      ?[100,56,80,37,68].map(weight=>'color-mix(in srgb,var(--mk-ink) '+weight+'%,var(--card))')
      :['#37768a','#82649a','#ad713c','#46816a','#787f8c'];
    const max=Math.max(1,...rows.map(count)),stops=[];
    let cumulative=0;
    rows.forEach((row,i)=>{
      const n=count(row),color=colors[i%colors.length],start=cumulative;
      cumulative+=total?n*100/total:0;
      if(n)stops.push(color+' '+start+'% '+cumulative+'%');
      row.style.setProperty('--category-color',color);
      row.querySelector('em').style.width=(100*n/max)+'%';
    });
    if((accounting&&!filled)||!['ring','strip'].includes(mode))return;
    const chart=document.createElement('div');chart.className='overview-chart';
    chart.setAttribute('aria-hidden','true');
    if(stops.length)chart.style.backgroundImage=(mode==='ring'?'conic-gradient(':'linear-gradient(to right,')+stops.join(',')+')';
    catalog.querySelector('.wf-catalog-label,.wf-catalog-summary')?.after(chart);
  }
  // Close floating display choices when working elsewhere in the dashboard.
  document.addEventListener('pointerdown',event=>{
    if(event.target.closest?.('#dashIntelligence .view-trigger, #dashIntelligence .view-choices'))return;
    const opened=host.querySelectorAll('.view-choices:not([hidden])');
    opened.forEach(tray=>setChoicesOpen(tray.parentElement,false));
    if(opened.length)draw();
  });
  const catalogObserver=new MutationObserver(records=>{
    // Category refreshes can replace only the rows inside the existing card.
    // Ignore our own chart, remainder row and picker updates.
    if(records.some(record=>record.target===host||record.target===reports||[...record.addedNodes,...record.removedNodes]
      .some(node=>node.matches?.('.wf-catalog-row:not(.overview-other)')))) draw();
  });
  catalogObserver.observe(host,{childList:true,subtree:true});
  if(reports)catalogObserver.observe(reports,{childList:true,subtree:true});
  if(accounting)for(const event of ['wf-account-access-change','wf-cloud-session-change'])window.addEventListener(event,draw);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:accounting?['lang','data-wf-account-state']:['lang']});
  draw();
})();
