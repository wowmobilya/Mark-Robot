/* Turkish Law 2429 and Diyanet's published civil dates. Sources in docs/turkey-calendar.md. */
(() => {
  'use strict';
  const dayMs = 86_400_000;
  const fixed = [
    [1, 1, 'newYear'], [4, 23, 'children'], [5, 1, 'labour'], [5, 19, 'youth'],
    [7, 15, 'democracy'], [8, 30, 'victory'], [10, 29, 'republic']
  ];
  // First full day of Ramadan Bayramı and Kurban Bayramı, respectively.
  const festivals = {
    2026: [[3, 20], [5, 27]],
    2027: [[3, 9], [5, 16]],
    2028: [[2, 26], [5, 5]]
  };
  const words = {
    en: {
      title:'Public holidays in Türkiye', calendar:'Open holiday calendar', year:'Year', close:'Close calendar', zone:'Istanbul time',
      next:'Next holiday date', listed:'Next listed holiday date', full:'Full day', half:'Half day from 13:00',
      starts:'Starts today at 13:00', active:'In effect since 13:00', partial:'Only fixed-date holidays are listed for this year. Religious holiday dates are included for 2026–2028.',
      newYear:'New Year’s Day', children:'National Sovereignty and Children’s Day', labour:'Labour and Solidarity Day',
      youth:'Commemoration of Atatürk, Youth and Sports Day', democracy:'Democracy and National Unity Day', victory:'Victory Day',
      republic:'Republic Day', republicEve:'Republic Day eve', ramadan:'Eid al-Fitr', ramadanEve:'Eid al-Fitr eve',
      sacrifice:'Eid al-Adha', sacrificeEve:'Eid al-Adha eve', saturday:'Statutory Saturday holiday following {name}'
    },
    ar: {
      title:'العطل الرسمية في تركيا', calendar:'فتح تقويم العطل', year:'السنة', close:'إغلاق التقويم', zone:'بتوقيت إسطنبول',
      next:'موعد العطلة التالية', listed:'موعد العطلة التالية المدرجة', full:'يوم كامل', half:'نصف يوم من الساعة 13:00',
      starts:'تبدأ اليوم الساعة 13:00', active:'سارية منذ الساعة 13:00', partial:'تظهر العطل ثابتة التاريخ فقط لهذه السنة. تتوفر تواريخ الأعياد الدينية للأعوام 2026–2028.',
      newYear:'رأس السنة الميلادية', children:'عيد السيادة الوطنية والطفل', labour:'عيد العمل والتضامن',
      youth:'يوم إحياء ذكرى أتاتورك وعيد الشباب والرياضة', democracy:'يوم الديمقراطية والوحدة الوطنية', victory:'عيد النصر',
      republic:'عيد الجمهورية', republicEve:'عشية عيد الجمهورية', ramadan:'عيد الفطر', ramadanEve:'عشية عيد الفطر',
      sacrifice:'عيد الأضحى', sacrificeEve:'يوم عرفة', saturday:'عطلة السبت القانونية بعد {name}'
    },
    tr: {
      title:'Türkiye’de resmî tatiller', calendar:'Tatil takvimini aç', year:'Yıl', close:'Takvimi kapat', zone:'İstanbul saati',
      next:'Sıradaki tatil günü', listed:'Listelenen sonraki tatil günü', full:'Tam gün', half:'13.00’ten itibaren yarım gün',
      starts:'Bugün 13.00’te başlar', active:'13.00’ten itibaren tatil', partial:'Bu yıl için yalnızca tarihi sabit tatiller listelenir. Dinî bayram tarihleri 2026–2028 yıllarını kapsar.',
      newYear:'Yılbaşı', children:'Ulusal Egemenlik ve Çocuk Bayramı', labour:'Emek ve Dayanışma Günü',
      youth:'Atatürk’ü Anma, Gençlik ve Spor Bayramı', democracy:'Demokrasi ve Millî Birlik Günü', victory:'Zafer Bayramı',
      republic:'Cumhuriyet Bayramı', republicEve:'Cumhuriyet Bayramı arifesi', ramadan:'Ramazan Bayramı', ramadanEve:'Ramazan Bayramı arifesi',
      sacrifice:'Kurban Bayramı', sacrificeEve:'Kurban Bayramı arifesi', saturday:'{name} sonrası kanuni cumartesi tatili'
    },
    fr: {
      title:'Jours fériés en Turquie', calendar:'Ouvrir le calendrier des jours fériés', year:'Année', close:'Fermer le calendrier', zone:'Heure d’Istanbul',
      next:'Prochain jour férié', listed:'Prochain jour férié répertorié', full:'Journée entière', half:'Demi-journée dès 13 h',
      starts:'Commence aujourd’hui à 13 h', active:'Jour férié depuis 13 h', partial:'Seuls les jours fériés à date fixe sont indiqués pour cette année. Les dates des fêtes religieuses couvrent 2026 à 2028.',
      newYear:'Jour de l’An', children:'Fête de la souveraineté nationale et des enfants', labour:'Fête du travail et de la solidarité',
      youth:'Commémoration d’Atatürk et fête de la jeunesse et des sports', democracy:'Journée de la démocratie et de l’unité nationale', victory:'Fête de la Victoire',
      republic:'Fête de la République', republicEve:'Veille de la fête de la République', ramadan:'Aïd el-Fitr', ramadanEve:'Veille de l’Aïd el-Fitr',
      sacrifice:'Aïd el-Adha', sacrificeEve:'Veille de l’Aïd el-Adha', saturday:'Samedi férié prévu par la loi après {name}'
    },
    ru: {
      title:'Государственные праздники Турции', calendar:'Открыть календарь праздников', year:'Год', close:'Закрыть календарь', zone:'Стамбульское время',
      next:'Следующий праздничный день', listed:'Ближайший праздник в списке', full:'Полный день', half:'Полдня с 13:00',
      starts:'Начало сегодня в 13:00', active:'Праздник начался в 13:00', partial:'Для этого года указаны праздники с фиксированной датой. Даты религиозных праздников приведены за 2026–2028 годы.',
      newYear:'Новый год', children:'День национального суверенитета и детей', labour:'День труда и солидарности',
      youth:'День памяти Ататюрка, молодёжи и спорта', democracy:'День демократии и национального единства', victory:'День Победы',
      republic:'День Республики', republicEve:'Канун Дня Республики', ramadan:'Ураза-байрам', ramadanEve:'Канун Ураза-байрама',
      sacrifice:'Курбан-байрам', sacrificeEve:'Канун Курбан-байрама', saturday:'Субботний выходной по закону после праздника «{name}»'
    }
  };
  const istanbul = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Europe/Istanbul', calendar:'gregory', numberingSystem:'latn', hourCycle:'h23',
    year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric'
  });
  const dayNumber = (year, month, day) => Date.UTC(year, month - 1, day) / dayMs;
  const isoDate = serial => new Date(serial * dayMs).toISOString().slice(0, 10);
  function holidays(year) {
    const days = new Map();
    function add(serial, event) {
      if (!days.has(serial)) days.set(serial, {serial, date:isoDate(serial), events:[]});
      days.get(serial).events.push(event);
    }
    function addFollowingSaturday(last, key) {
      if (new Date(last * dayMs).getUTCDay() === 5) add(last + 1, {key:'saturday', following:key, hour:0});
    }
    for (const [month, day, key] of fixed) {
      const serial = dayNumber(year, month, day);
      if (key === 'republic') add(serial - 1, {key:'republicEve', hour:13});
      add(serial, {key, hour:0});
      addFollowingSaturday(serial, key);
    }
    festivals[year]?.forEach(([month, day], index) => {
      const first = dayNumber(year, month, day);
      const key = index === 0 ? 'ramadan' : 'sacrifice';
      const length = index === 0 ? 3 : 4;
      add(first - 1, {key:key + 'Eve', hour:13});
      for (let offset = 0; offset < length; offset++) add(first + offset, {key, hour:0, day:offset + 1, length});
      addFollowingSaturday(first + length - 1, key);
    });
    return [...days.values()].sort((a, b) => a.serial - b.serial);
  }
  function at(instant = new Date()) {
    const time = new Date(instant);
    const parts = Object.fromEntries(istanbul.formatToParts(time).map(part => [part.type, Number(part.value)]));
    const {year, month, day, hour, minute, second} = parts;
    const serial = dayNumber(year, month, day);
    const rows = holidays(year);
    const today = rows.find(row => row.serial === serial);
    const active = (today?.events || []).filter(event => hour >= event.hour);
    const pending = (today?.events || []).filter(event => hour < event.hour);
    const next = pending.length ? {...today, events:pending} : rows.find(row => row.serial > serial) || holidays(year + 1)[0];
    return {year, date:isoDate(serial), serial, weekday:new Date(serial * dayMs).getUTCDay(), hour, minute, second,
      today, active, pending, next, daysUntil:next.serial - serial, verifiedReligiousDates:Boolean(festivals[year])};
  }
  function language(value) {
    const tag = String(value || (typeof document === 'undefined' ? 'en' : document.documentElement.lang) || 'ar').toLowerCase().split('-')[0];
    return Object.hasOwn(words, tag) ? tag : 'en';
  }
  function dateFormatter(locale, full) {
    return new Intl.DateTimeFormat(locale, {numberingSystem:'latn',timeZone:'UTC', calendar:'gregory', month:'long', day:'numeric',
      ...(full ? {weekday:'long', year:'numeric'} : {weekday:'short'})});
  }
  function dateText(serial, locale, full = false) {
    return dateFormatter(locale, full).format(serial * dayMs);
  }
  function eventName(event, locale) {
    const copy = words[locale];
    if (event.following) return copy.saturday.replace('{name}', copy[event.following]);
    const number = new Intl.NumberFormat(locale,{numberingSystem:'latn'});
    return copy[event.key] + (event.day ? ' (' + number.format(event.day) + '/' + number.format(event.length) + ')' : '');
  }
  function dayName(row, locale) {
    return new Intl.ListFormat(locale, {style:'long', type:'conjunction'}).format(row.events.map(event => eventName(event, locale)));
  }
  function summary(state, locale) {
    const copy = words[locale];
    const current = dateText(state.serial, locale, true) + ' · ' + copy.zone;
    const events = (state.today?.events || []).map(event => {
      const duration = event.hour === 0 ? copy.full : state.hour < 13 ? copy.starts : copy.active;
      return eventName(event, locale) + ' · ' + duration;
    });
    const relativeTime = new Intl.RelativeTimeFormat(locale, {numberingSystem:'latn',numeric:'auto'});
    if (state.daysUntil === 0) {
      const remaining = (13 - state.hour) * 60 - state.minute;
      const unit = remaining % 60 === 0 ? 'hour' : 'minute';
      const value = unit === 'hour' ? remaining / 60 : remaining;
      const relative = relativeTime.format(value, unit);
      return {current, today:events.join(' / '), next:relative, upcoming:{relative}};
    }
    const nextYear = Number(state.next.date.slice(0, 4));
    const nextHasEids = state.verifiedReligiousDates && festivals[nextYear];
    const upcoming = {label:nextHasEids ? copy.next : copy.listed, name:dayName(state.next, locale),
      date:dateText(state.next.serial, locale, nextYear !== state.year), relative:relativeTime.format(state.daysUntil, 'day')};
    const next = [upcoming.label, upcoming.name, upcoming.date, upcoming.relative].join(' · ');
    return {current, today:events.join(' / '), next, upcoming};
  }
  function describe(instant = new Date(), value) {
    const result = summary(at(instant), language(value));
    return [result.current, result.today, result.next].filter(Boolean).join('. ');
  }
  // ISO 3166-1 alpha-2 list, as also used by the customer country selector.
  const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  const countries = new Set(countryCodes);
  const regionByZone = {
    'Europe/Istanbul':'TR', 'Europe/London':'GB', 'Europe/Paris':'FR', 'Europe/Berlin':'DE', 'Europe/Moscow':'RU',
    'Europe/Madrid':'ES', 'Europe/Rome':'IT', 'Asia/Damascus':'SY', 'Asia/Riyadh':'SA', 'Asia/Dubai':'AE',
    'Asia/Amman':'JO', 'Asia/Baghdad':'IQ', 'Asia/Beirut':'LB', 'Africa/Cairo':'EG'
  };
  const ukRegions = ['england-and-wales', 'scotland', 'northern-ireland'];
  const ukLabel = {
    en:['England and Wales','Scotland','Northern Ireland'], ar:['إنجلترا وويلز','إسكتلندا','أيرلندا الشمالية'],
    tr:['İngiltere ve Galler','İskoçya','Kuzey İrlanda'], fr:['Angleterre et pays de Galles','Écosse','Irlande du Nord'],
    ru:['Англия и Уэльс','Шотландия','Северная Ирландия']
  };
  function deviceCountry(languages, timeZone) {
    if (Object.hasOwn(regionByZone, timeZone)) return regionByZone[timeZone];
    for (const tag of languages || []) {
      try {
        const region = new Intl.Locale(tag).region;
        if (countries.has(region)) return region;
      } catch (_) { /* Ignore invalid browser language tags. */ }
    }
    return null;
  }
  function externalSource(country, year, locale) {
    if (country === 'GB') return {kind:'uk', url:'https://www.gov.uk/bank-holidays.json',
      page:'https://www.gov.uk/bank-holidays', credit:'GOV.UK · Open Government Licence v3.0'};
    if (country === 'FR') return {kind:'fr', url:'https://calendrier.api.gouv.fr/jours-feries/metropole/' + year + '.json',
      page:'https://www.data.gouv.fr/datasets/jours-feries-en-france', credit:'data.gouv.fr · Licence Ouverte 2.0'};
    return {kind:'global', url:'https://api.holibase.org/v1/public-holidays/' + country + '/' + year + '?lang=' + locale,
      page:'https://holibase.org/public-holidays/' + country.toLowerCase() + '/',
      credit:'Public holidays © python-holidays contributors (MIT) · Holibase'};
  }
  function externalRows(value, kind, year) {
    const rows = new Map();
    function add(date, name, region, estimated = false, observed = false) {
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0,4)) !== year
          || typeof name !== 'string' || !name.trim() || name.length > 250) return;
      const serial = Date.parse(date + 'T00:00:00Z') / dayMs;
      if (!Number.isFinite(serial) || isoDate(serial) !== date) return;
      if (!rows.has(date)) rows.set(date, {date, serial, events:[]});
      const events = rows.get(date).events;
      let event = events.find(item => item.name === name && item.estimated === estimated && item.observed === observed);
      if (!event) {
        event = {name, regions:[], estimated, observed};
        events.push(event);
      }
      if (region && !event.regions.includes(region)) event.regions.push(region);
    }
    if (kind === 'uk') {
      if (!ukRegions.every(region => Array.isArray(value?.[region]?.events))) throw new Error('calendar schema');
      for (const region of ukRegions) {
        for (const event of value[region].events.slice(0,1000)) add(event?.date, event?.title, region);
      }
    } else if (kind === 'fr') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('calendar schema');
      for (const [date, name] of Object.entries(value).slice(0,370)) add(date, name);
    } else {
      if (!Array.isArray(value?.holidays)) throw new Error('calendar schema');
      for (const row of value.holidays.slice(0,1000)) {
        if (row?.category === 'public' && row.scope === 'national') add(row.date, row.name, null, row.is_estimated === true, row.is_observed === true);
      }
    }
    return [...rows.values()].sort((a,b) => a.serial - b.serial);
  }
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = {at, holidays, describe, countryCodes, deviceCountry, externalSource, externalRows};
    return;
  }

  const pageCopy = {
    en:{title:'Public holidays', settings:'Calendar settings', country:'Country', device:'Use device region', unavailable:'No dates are published in this source for this country and year.', loading:'Loading holidays…', failed:'Could not load holidays. Try again.', retry:'Try again', official:'Official source', community:'Community data · dates may change', france:'Metropolitan France', estimated:'Estimated', observed:'Observed date'},
    ar:{title:'العطل الرسمية', settings:'إعدادات التقويم', country:'الدولة', device:'حسب منطقة الجهاز', unavailable:'لا تتوفر تواريخ لهذه الدولة والسنة في هذا المصدر.', loading:'جارٍ تحميل العطل…', failed:'تعذّر تحميل العطل. حاول مرة أخرى.', retry:'إعادة المحاولة', official:'مصدر رسمي', community:'بيانات مجتمعية · قد تتغير التواريخ', france:'فرنسا الأوروبية', estimated:'تاريخ تقديري', observed:'موعد العطلة البديل'},
    tr:{title:'Resmî tatiller', settings:'Takvim ayarları', country:'Ülke', device:'Cihaz bölgesini kullan', unavailable:'Bu ülke ve yıl için kaynakta tarih yayımlanmamış.', loading:'Tatiller yükleniyor…', failed:'Tatiller yüklenemedi. Tekrar deneyin.', retry:'Tekrar dene', official:'Resmî kaynak', community:'Topluluk verileri · tarihler değişebilir', france:'Metropoliten Fransa', estimated:'Tahmini', observed:'Uygulanan tatil tarihi'},
    fr:{title:'Jours fériés', settings:'Réglages du calendrier', country:'Pays', device:'Utiliser la région de l’appareil', unavailable:'Cette source ne publie pas de dates pour ce pays et cette année.', loading:'Chargement des jours fériés…', failed:'Impossible de charger les jours fériés. Réessayez.', retry:'Réessayer', official:'Source officielle', community:'Données communautaires · dates susceptibles de changer', france:'France métropolitaine', estimated:'Estimé', observed:'Date de remplacement'},
    ru:{title:'Официальные праздники', settings:'Настройки календаря', country:'Страна', device:'Использовать регион устройства', unavailable:'В этом источнике нет дат для выбранной страны и года.', loading:'Загрузка праздников…', failed:'Не удалось загрузить праздники. Повторите попытку.', retry:'Повторить', official:'Официальный источник', community:'Данные сообщества · даты могут измениться', france:'Метрополия Франции', estimated:'Предварительно', observed:'Перенесённый выходной'}
  };
  const yearTables = {
    2026:'https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=158',
    2027:'https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=159',
    2028:'https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=193'
  };
  const preference = 'wf.holidays.country.v1', cache = new Map();
  let button, dateLine, todayLine, nextName, nextDetails, nextCountdown, timer, observer, entry, view;
  let lastState = '', cardDate = '', requestedDate = '';
  function savedCountry() {
    try {
      const value = localStorage.getItem(preference);
      if (value === 'device' || countries.has(value)) return value;
    } catch (_) { /* A blocked preference does not prevent choosing a country. */ }
    return 'TR';
  }
  function setCountry(value) {
    if (value !== 'device' && !countries.has(value)) return;
    view.countryChoice = value; view.targetDate = ''; view.signature = '';
    try { localStorage.setItem(preference, value); } catch (_) { /* Keep the choice for this visit. */ }
    drawPage();
  }
  function countryLabel(code, locale) {
    try { return new Intl.DisplayNames([locale], {type:'region'}).of(code); }
    catch (_) { return code; }
  }
  function getDeviceCountry() {
    return deviceCountry(navigator.languages || [navigator.language], Intl.DateTimeFormat().resolvedOptions().timeZone);
  }
  function effectiveCountry() {
    return view.countryChoice === 'device' ? getDeviceCountry() || 'TR' : view.countryChoice;
  }
  function drawRows(rows, today, locale) {
    const {element} = window.WFDeviceUI, copy = words[locale], labels = pageCopy[locale];
    view.list.replaceChildren(...rows.map(row => {
      const item = element('li'), label = element('time');
      let stamp = label;
      label.dateTime = row.date;
      if (row.date === view.targetDate) {
        item.dataset.holidayTarget = row.date;
        stamp = element('div', 'wf-calendar-target-date');
        // Keep the locale's punctuation and field order, with the year spoken only once.
        for (const part of dateFormatter(locale, true).formatToParts(row.serial * dayMs)) {
          label.append(part.type === 'year' ? element('bdi', 'wf-calendar-target-year', part.value) : part.value);
        }
        stamp.append(label);
        if (today != null) {
          const formatter = new Intl.RelativeTimeFormat(locale, {numberingSystem:'latn', numeric:'auto'});
          stamp.append(element('bdi', 'wf-calendar-target-when', formatter.format(row.serial - today, 'day')));
        }
      } else label.textContent = dateText(row.serial, locale);
      if (row.serial === today) item.setAttribute('aria-current', 'date');
      if (today != null) item.dataset.period = row.serial < today ? 'past' : row.serial === today ? 'today' : 'upcoming';
      const names = element('div', 'wf-calendar-events');
      for (const event of row.events) {
        const entry = element('p');
        const icon = element('span', 'wf-calendar-event-icon');
        icon.setAttribute('aria-hidden', 'true');
        const religious = /^(ramadan|sacrifice)/.test(event.key) || (event.key === 'saturday' && /^(ramadan|sacrifice)/.test(event.following || ''));
        icon.innerHTML = religious
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.2A8.6 8.6 0 0 1 8.8 4a8.8 8.8 0 1 0 11.2 11.2Z"/><path d="M16 4v4m-2-2h4"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4m0 1c5-3 9 3 14 0v10c-5 3-9-3-14 0"/></svg>';
        const details = element('span', 'wf-calendar-event-details');
        const name = element('strong', '', event.name || eventName(event, locale));
        name.dir = 'auto'; details.append(name);
        const meta = event.name
          ? [...(event.regions.length < 3 ? event.regions.map(region => ukLabel[locale][ukRegions.indexOf(region)]) : []),
            event.observed ? labels.observed : '', event.estimated ? labels.estimated : ''].filter(Boolean).join(' · ')
          : event.hour ? copy.half : copy.full;
        if (meta) details.append(element('small', event.estimated ? 'wf-calendar-estimate' : '', meta));
        entry.append(icon, details);
        names.append(entry);
      }
      item.append(stamp, names);
      return item;
    }));
    const target = view.list.querySelector('li[data-holiday-target]');
    if (target && view.revealDate === view.targetDate) {
      view.revealDate = '';
      requestAnimationFrame(() => {
        if (!target.isConnected || !entry.page.classList.contains('active') || view.settings.open ||
            target.dataset.holidayTarget !== view.targetDate) return;
        const bounds = target.getBoundingClientRect();
        if (bounds.top < 64 || bounds.bottom > (window.visualViewport?.height || innerHeight) - 64)
          target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      });
    }
  }
  function setStatus(message, retry = false) {
    view.status.hidden = !message;
    view.status.textContent = message || '';
    view.retry.hidden = !retry;
  }
  function setSource(source, scope) {
    view.sourceLabel.textContent = scope;
    view.sourceLink.textContent = source.credit;
    view.sourceLink.href = source.page;
  }
  async function answer(source, signal) {
    const response = await fetch(source.url, {signal, credentials:'omit', referrerPolicy:'no-referrer', redirect:'error'});
    if (response.status === 404) return null;
    if (!response.ok || Number(response.headers.get('Content-Length')) > 128_000) throw new Error('calendar unavailable');
    const raw = await response.text();
    if (raw.length > 128_000) throw new Error('calendar too large');
    return JSON.parse(raw);
  }
  async function drawPage(force = false) {
    if (!entry?.page.classList.contains('active') || !view) return;
    const locale = language(), copy = words[locale], labels = pageCopy[locale], state = at(), country = effectiveCountry(), year = view.selectedYear;
    const source = country === 'TR' ? null : externalSource(country, year, locale);
    entry.title.textContent = country === 'TR' ? copy.title : labels.title + ' · ' + countryLabel(country, locale);
    view.settingsLabel.textContent = labels.settings;
    view.yearChip.textContent = new Intl.NumberFormat(locale, {numberingSystem:'latn',useGrouping:false}).format(year);
    view.countryLabel.textContent = labels.country; view.yearLabel.textContent = copy.year;
    const device = getDeviceCountry();
    view.device.textContent = labels.device + (device ? ' · ' + countryLabel(device, locale) : '');
    view.device.disabled = !device; view.retry.textContent = labels.retry;
    if (view.optionLanguage !== locale) {
      const collator = new Intl.Collator(locale);
      const options = countryCodes.map(code => [code, countryLabel(code, locale)]).sort((a,b) => collator.compare(a[1],b[1]));
      view.country.replaceChildren(...options.map(([code,name]) => new Option(name, code)));
      view.optionLanguage = locale;
    }
    view.country.value = country;
    window.WFCountryPicker?.mountLocalized(view.country, labels.country, locale);
    if (view.optionYears !== locale + state.year) {
      const years = [...new Set([...Array.from({length:17}, (_,i) => 2020+i), state.year, state.year+1])].sort((a,b) => a-b);
      const number = new Intl.NumberFormat(locale, {numberingSystem:'latn',useGrouping:false});
      view.year.replaceChildren(...years.map(value => new Option(number.format(value), String(value))));
      view.optionYears = locale + state.year;
    }
    view.year.value = String(year);
    const signature = [country, year, locale, country === 'TR' ? state.date : ''].join('/');
    if (signature === view.signature && !force) return;
    view.signature = signature; view.controller?.abort(); view.controller = null;
    view.list.replaceChildren();
    view.coverage.textContent = country === 'TR' ? copy.zone + (festivals[year] ? '' : ' · ' + copy.partial) : '';
    view.coverage.hidden = country !== 'TR';
    if (!source) {
      setSource({credit:yearTables[year] ? 'Diyanet · ' + year : 'Diyanet · 2429',
        page:yearTables[year] || 'https://vakithesaplama.diyanet.gov.tr/2429_kanun.php'}, labels.official);
      setStatus(); view.list.removeAttribute('aria-busy'); drawRows(holidays(year), state.serial, locale);
      return;
    }
    setSource(source, (source.kind === 'global' ? labels.community : labels.official) + (country === 'FR' ? ' · ' + labels.france : ''));
    const key = [source.url, year].join('/');
    const cached = cache.get(key);
    if (cached && cached.until > Date.now() && !force) {
      view.list.removeAttribute('aria-busy'); setStatus(cached.rows.length ? '' : labels.unavailable); drawRows(cached.rows, null, locale);
      return;
    }
    setStatus(labels.loading);
    view.list.setAttribute('aria-busy', 'true');
    const controller = new AbortController(); view.controller = controller;
    const timeout = setTimeout(() => controller.abort('timeout'), 8000);
    const current = () => view?.controller === controller && entry.page.classList.contains('active');
    try {
      const data = await answer(source, controller.signal);
      if (!current()) return;
      const rows = data ? externalRows(data, source.kind, year) : [];
      if (cache.size === 24) cache.delete(cache.keys().next().value);
      cache.set(key, {rows, until:Date.now() + 86_400_000});
      setStatus(rows.length ? '' : labels.unavailable); drawRows(rows, null, locale);
    } catch (_) {
      if (!current()) return;
      setStatus(labels.failed, true);
    } finally {
      clearTimeout(timeout);
      if (current()) { view.controller = null; view.list.removeAttribute('aria-busy'); }
    }
  }
  function enter() {
    const ui = window.WFDeviceUI;
    if (!view) {
      const settings = ui.element('details', 'wf-calendar-settings'), toggle = ui.element('summary');
      const settingsLabel = ui.element('span'), yearChip = ui.element('span','wf-calendar-year-chip');
      toggle.append(ui.icon('settings'), settingsLabel, yearChip);
      const fields = ui.element('div', 'wf-calendar-fields');
      const countryField = ui.element('label'), countryLabel = ui.element('span'), country = ui.element('select');
      const yearField = ui.element('label'), yearLabel = ui.element('span'), year = ui.element('select');
      countryField.append(countryLabel, country); yearField.append(yearLabel, year);
      const device = ui.element('button', 'wf-calendar-device-btn'); device.type = 'button';
      fields.append(countryField, yearField, device); settings.append(toggle, fields);
      const coverage = ui.element('p', 'wf-calendar-coverage');
      const status = ui.element('p', 'wf-calendar-status'); status.setAttribute('role', 'status');
      const retry = ui.element('button', 'wf-calendar-device-btn'); retry.type = 'button'; retry.hidden = true;
      const list = ui.element('ol', 'wf-calendar-list');
      const source = ui.element('footer', 'wf-calendar-source');
      const sourceLabel = ui.element('span'), sourceLink = ui.element('a');
      sourceLink.target = '_blank'; sourceLink.rel = 'noopener noreferrer'; source.append(sourceLabel, sourceLink);
      entry.body.append(settings, coverage, status, retry, list, source);
      view = {settings, settingsLabel, yearChip, countryLabel, yearLabel, country, year, device, coverage, status, retry,
        list, sourceLabel, sourceLink, selectedYear:at().year, countryChoice:savedCountry()};
      country.addEventListener('change', () => setCountry(country.value));
      year.addEventListener('change', () => {
        const value = Number(year.value);
        if (Number.isInteger(value) && value >= 2020 && value <= Math.max(2036,at().year + 1)) {
          view.targetDate = view.revealDate = ''; view.signature = '';
          view.selectedYear = value; drawPage();
        }
      });
      device.addEventListener('click', () => setCountry('device'));
      retry.addEventListener('click', () => drawPage(true));
    }
    if (!view.active || requestedDate) {
      view.active = true; view.countryChoice = savedCountry();
      view.targetDate = view.revealDate = requestedDate;
      view.selectedYear = requestedDate ? Number(requestedDate.slice(0,4)) : at().year;
      view.signature = '';
      view.settings.open = false;
    }
    drawPage();
  }
  function open() {
    if (!entry) return;
    // The dashboard may be counting down to January of the following year.
    // Keep the target scoped to this activation, leaving ordinary navigation independent.
    requestedDate = cardDate;
    try { window.WFOperations.open('holidays'); }
    finally { requestedDate = ''; }
    if (entry.page.classList.contains('active')) entry.title.focus({preventScroll:true});
  }
  function refresh() {
    clearTimeout(timer);
    if (document.hidden || !button?.isConnected) return;
    const now = new Date(), state = at(now), locale = language(), copy = words[locale];
    const signature = [state.date, state.pending.length ? state.hour * 60 + state.minute : '', locale].join('/');
    if (signature !== lastState) {
      lastState = signature;
      const text = summary(state, locale);
      cardDate = state.today?.date || state.next.date;
      dateLine.textContent = text.current;
      dateLine.dateTime = state.date;
      todayLine.textContent = text.today;
      todayLine.hidden = !text.today;
      const {name, label, date, relative} = text.upcoming;
      nextName.textContent = name || '';
      nextName.hidden = !name;
      const crossesYear = Boolean(date && state.next && Number(state.next.date.slice(0, 4)) !== state.year);
      nextDetails.toggleAttribute('data-next-year', crossesYear);
      nextDetails.textContent = crossesYear ? date : (date ? label + ' · ' + date : '');
      nextDetails.hidden = !date;
      nextCountdown.textContent = relative;
      button.title = copy.calendar;
      button.setAttribute('aria-label', [copy.calendar, text.current, text.today, text.next].filter(Boolean).join('. '));
      if (view?.active) drawPage();
    }
    // Recheck at the legal boundary, on resume, and hourly for device clock changes.
    const endSecond = state.pending.length ? state.hour * 3600 + (state.minute + 1) * 60 : (state.hour < 13 ? 13 : 24) * 3600;
    const remaining = (endSecond - state.hour * 3600 - state.minute * 60 - state.second) * 1000 - now.getMilliseconds();
    timer = setTimeout(refresh, Math.min(3_600_000, Math.max(1, remaining)));
  }
  function mount() {
    if (button?.isConnected) return button;
    const host = document.querySelector('#page-dashboard .wf-greeting-flip');
    const ui = window.WFDeviceUI;
    if (!ui || !host || !window.WFOperations) return;
    if (!entry) {
      const title = Object.fromEntries(Object.entries(pageCopy).map(([key, value]) => [key, value.title]));
      entry = window.WFOperations.register({id:'holidays', title, parent:'dashboard', onEnter:enter, onLanguage:drawPage});
      new MutationObserver(() => {
        if (!view?.active || entry.page.classList.contains('active')) return;
        view.active = false; view.controller?.abort(); view.controller = null; view.signature = '';
        if (button?.isConnected && host.closest('.page.active')) button.focus({preventScroll:true});
      }).observe(entry.page, {attributes:true, attributeFilter:['class']});
    }
    button = ui.element('button', 'wf-turkey-calendar');
    button.id = 'wfTurkeyCalendar';
    button.type = 'button';
    button.setAttribute('aria-controls', 'page-holidays');
    const icon = ui.element('span', 'wf-calendar-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3"/></svg>';
    const lines = ui.element('span', 'wf-calendar-summary');
    dateLine = ui.element('time');
    todayLine = ui.element('span', 'wf-calendar-today');
    nextName = ui.element('strong', 'wf-calendar-next-name');
    const details = ui.element('span', 'wf-calendar-next-details');
    nextDetails = ui.element('small');
    nextCountdown = ui.element('span', 'wf-calendar-countdown');
    details.append(nextDetails, nextCountdown);
    lines.append(dateLine, todayLine, nextName, details);
    const arrow = ui.element('span', 'wf-calendar-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
    button.append(icon, lines, arrow);
    button.addEventListener('click', event => { event.stopPropagation(); open(); });
    host.append(button);
    observer?.disconnect();
    observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    lastState = '';
    refresh();
    return button;
  }
  window.WFTurkeyCalendar = Object.freeze({at, holidays, describe, mount, open});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
  else mount();
})();
