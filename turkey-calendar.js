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
  function dateText(serial, locale, full = false) {
    return new Intl.DateTimeFormat(locale, {timeZone:'UTC', calendar:'gregory', month:'long', day:'numeric',
      ...(full ? {weekday:'long', year:'numeric'} : {weekday:'short'})}).format(serial * dayMs);
  }
  function eventName(event, locale) {
    const copy = words[locale];
    if (event.following) return copy.saturday.replace('{name}', copy[event.following]);
    const number = new Intl.NumberFormat(locale);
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
    const relativeTime = new Intl.RelativeTimeFormat(locale, {numeric:'auto'});
    if (state.daysUntil === 0) {
      const remaining = (13 - state.hour) * 60 - state.minute;
      const unit = remaining % 60 === 0 ? 'hour' : 'minute';
      const value = unit === 'hour' ? remaining / 60 : remaining;
      const relative = relativeTime.format(value, unit);
      return {current, today:events.join(' / '), next:relative, upcoming:{relative}};
    }
    const nextHasEids = state.verifiedReligiousDates && festivals[Number(state.next.date.slice(0, 4))];
    const upcoming = {label:nextHasEids ? copy.next : copy.listed, name:dayName(state.next, locale),
      date:dateText(state.next.serial, locale), relative:relativeTime.format(state.daysUntil, 'day')};
    const next = [upcoming.label, upcoming.name, upcoming.date, upcoming.relative].join(' · ');
    return {current, today:events.join(' / '), next, upcoming};
  }
  function describe(instant = new Date(), value) {
    const result = summary(at(instant), language(value));
    return [result.current, result.today, result.next].filter(Boolean).join('. ');
  }
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = {at, holidays, describe};
    return;
  }

  let button, dateLine, todayLine, nextName, nextDetails, nextCountdown, timer, observer, view;
  let lastState = '';
  function drawList(state, locale) {
    const {node, title, close, yearLabel, yearOptions, coverage, list} = view;
    const copy = words[locale];
    view.date = state.date;
    node.lang = locale;
    node.dir = locale === 'ar' ? 'rtl' : 'ltr';
    close.setAttribute('aria-label', copy.close);
    title.textContent = copy.title;
    yearLabel.textContent = copy.year;
    const year = view.selectedYear;
    const years = [...new Set([...Object.keys(festivals).map(Number), state.year, state.year + 1, year])].sort((a, b) => a - b);
    const number = new Intl.NumberFormat(locale, {useGrouping:false});
    const focusedYear = yearOptions.contains(document.activeElement) ? document.activeElement.value : null;
    const {element} = window.WFDeviceUI;
    yearOptions.replaceChildren(...years.map(value => {
      const label = element('label'), option = element('input');
      option.type = 'radio'; option.name = 'wf-calendar-year'; option.value = String(value); option.checked = value === year;
      label.append(option, element('span', '', number.format(value)));
      return label;
    }));
    if (focusedYear) yearOptions.querySelector('input:checked')?.focus({preventScroll:true});
    coverage.textContent = copy.zone + (festivals[year] ? '' : ' · ' + copy.partial);
    list.replaceChildren(...holidays(year).map(row => {
      const item = element('li'), label = element('time', '', dateText(row.serial, locale));
      label.dateTime = row.date;
      if (row.serial === state.serial) item.setAttribute('aria-current', 'date');
      item.dataset.period = row.serial < state.serial ? 'past' : row.serial === state.serial ? 'today' : 'upcoming';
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
        details.append(element('strong', '', eventName(event, locale)), element('small', '', event.hour ? copy.half : copy.full));
        entry.append(icon, details);
        names.append(entry);
      }
      item.append(label, names);
      return item;
    }));
  }
  function open(trigger = button) {
    const ui = window.WFDeviceUI;
    if (view || !ui) return;
    const locale = language(), state = at(), copy = words[locale];
    const dialog = ui.dialog(trigger, 'wfTurkeyCalendarDialog', locale, copy.close, () => {view = undefined; button?.setAttribute('aria-expanded', 'false');});
    const field = ui.element('fieldset', 'wf-calendar-year');
    const yearLabel = ui.element('legend'), yearOptions = ui.element('div', 'wf-calendar-year-options');
    field.append(yearLabel, yearOptions);
    const coverage = ui.element('p', 'wf-device-description');
    const list = ui.element('ol', 'wf-calendar-list');
    dialog.panel.append(field, coverage, list);
    view = {...dialog, yearLabel, yearOptions, coverage, list, selectedYear:state.year};
    yearOptions.addEventListener('change', event => {
      view.selectedYear = Number(event.target.value);
      drawList(at(), language());
    });
    drawList(state, locale);
    button?.setAttribute('aria-expanded', 'true');
  }
  function refresh() {
    clearTimeout(timer);
    if (document.hidden || !button?.isConnected) return;
    const now = new Date(), state = at(now), locale = language(), copy = words[locale];
    const signature = [state.date, state.pending.length ? state.hour * 60 + state.minute : '', locale].join('/');
    if (signature !== lastState) {
      lastState = signature;
      const text = summary(state, locale);
      dateLine.textContent = text.current;
      dateLine.dateTime = state.date;
      todayLine.textContent = text.today;
      todayLine.hidden = !text.today;
      const {name, label, date, relative} = text.upcoming;
      nextName.textContent = name || '';
      nextName.hidden = !name;
      nextDetails.textContent = date ? label + ' · ' + date : '';
      nextDetails.hidden = !date;
      nextCountdown.textContent = relative;
      button.title = copy.calendar;
      button.setAttribute('aria-label', [copy.calendar, text.current, text.today, text.next].filter(Boolean).join('. '));
      if (view && (view.date !== state.date || view.node.lang !== locale)) drawList(state, locale);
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
    if (!ui || !host) return;
    button = ui.element('button', 'wf-turkey-calendar');
    button.id = 'wfTurkeyCalendar';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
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
