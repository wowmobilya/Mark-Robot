/* Index the messages already available in the current conversation. */
(function (root) {
  'use strict';
  if (root.WFChatThreadReader) return;

  const languages = ['en', 'ar', 'tr', 'fr', 'ru'];
  const words = {
    title: ['Conversation contents', 'محتويات المحادثة', 'Sohbet içeriği', 'Contenu de la discussion', 'Содержание чата'],
    scope: ['Search and filter loaded messages in this conversation.', 'ابحث وصفِّ الرسائل المحمّلة في هذه المحادثة.', 'Bu sohbette yüklenen mesajları arayın ve filtreleyin.', 'Recherchez et filtrez les messages chargés dans cette discussion.', 'Поиск и фильтрация загруженных сообщений этого чата.'],
    search: ['Find text or a sender', 'ابحث عن نص أو مُرسِل', 'Metin veya gönderen ara', 'Rechercher un texte ou un expéditeur', 'Поиск текста или отправителя'],
    kind: ['Message type', 'نوع الرسالة', 'Mesaj türü', 'Type de message', 'Тип сообщения'],
    day: ['Date', 'التاريخ', 'Tarih', 'Date', 'Дата'],
    allDays: ['All days', 'كل الأيام', 'Tüm günler', 'Tous les jours', 'Все дни'],
    today: ['Today', 'اليوم', 'Bugün', 'Aujourd’hui', 'Сегодня'],
    week: ['Last 7 days', 'آخر ٧ أيام', 'Son 7 gün', '7 derniers jours', 'Последние 7 дней'],
    month: ['Last 30 days', 'آخر ٣٠ يومًا', 'Son 30 gün', '30 derniers jours', 'Последние 30 дней'],
    sender: ['Sender', 'المُرسِل', 'Gönderen', 'Expéditeur', 'Отправитель'],
    allSenders: ['All senders', 'كل المُرسِلين', 'Tüm gönderenler', 'Tous les expéditeurs', 'Все отправители'],
    exact: ['Exact phrase', 'العبارة المطابقة', 'Tam ifade', 'Expression exacte', 'Точная фраза'],
    order: ['Order', 'الترتيب', 'Sıra', 'Ordre', 'Порядок'],
    recent: ['Newest first', 'الأحدث أولاً', 'En yeni önce', 'Plus récents en premier', 'Сначала новые'],
    oldest: ['Oldest first', 'الأقدم أولاً', 'En eski önce', 'Plus anciens en premier', 'Сначала старые'],
    all: ['All messages', 'كل الرسائل', 'Tüm mesajlar', 'Tous les messages', 'Все сообщения'],
    text: ['Text message', 'رسالة نصية', 'Metin mesajı', 'Message texte', 'Текстовое сообщение'],
    location: ['Shared location', 'موقع مشترك', 'Paylaşılan konum', 'Position partagée', 'Местоположение'],
    links: ['Links', 'الروابط', 'Bağlantılar', 'Liens', 'Ссылки'],
    domain: ['Link website', 'موقع الرابط', 'Bağlantı sitesi', 'Site du lien', 'Сайт ссылки'],
    allDomains: ['All websites', 'كل المواقع', 'Tüm siteler', 'Tous les sites', 'Все сайты'],
    attachments: ['All attachments', 'كل المرفقات', 'Tüm ekler', 'Toutes les pièces jointes', 'Все вложения'],
    files: ['Files', 'الملفات', 'Dosyalar', 'Fichiers', 'Файлы'],
    image: ['Photos', 'الصور', 'Fotoğraflar', 'Photos', 'Фото'],
    video: ['Videos', 'الفيديو', 'Videolar', 'Vidéos', 'Видео'],
    audio: ['Audio', 'الصوتيات', 'Ses kayıtları', 'Audio', 'Аудио'],
    polls: ['Polls', 'الاستطلاعات', 'Anketler', 'Sondages', 'Опросы'],
    starred: ['Starred', 'المميزة بنجمة', 'Yıldızlı', 'Favoris', 'Избранные'],
    empty: ['No loaded messages match these filters.', 'ما في رسائل محمّلة تطابق هالفلاتر.', 'Yüklenen mesajlardan hiçbiri bu filtrelere uymuyor.', 'Aucun message chargé ne correspond à ces filtres.', 'Среди загруженных сообщений совпадений нет.'],
    more: ['Show more matches', 'اعرض نتائج أكثر', 'Daha fazla sonuç göster', 'Afficher plus de résultats', 'Ещё результаты'],
    reset: ['Reset filters', 'امسح الفلاتر', 'Filtreleri sıfırla', 'Réinitialiser les filtres', 'Сбросить фильтры'],
    copy: ['Copy matching plain text', 'نسخ النصوص المطابقة', 'Eşleşen düz metni kopyala', 'Copier le texte correspondant', 'Скопировать совпавший текст'],
    copyHint: ['Text messages only, excluding links and disappearing messages.', 'للرسائل النصية فقط، باستثناء الروابط والرسائل المؤقتة.', 'Yalnızca bağlantısız, kaybolmayan metin mesajları.', 'Messages texte uniquement, sans lien ni contenu éphémère.', 'Только текст без ссылок и исчезающих сообщений.'],
    copied: ['Matching text copied.', 'تم نسخ النصوص المطابقة.', 'Eşleşen metin kopyalandı.', 'Texte correspondant copié.', 'Совпавший текст скопирован.'],
    copyTooLarge: ['Narrow your filters to copy less text.', 'ضيّق الفلاتر لنسخ كمية أقل من النص.', 'Daha az metin kopyalamak için filtreleri daraltın.', 'Affinez les filtres pour copier moins de texte.', 'Сузьте фильтры, чтобы скопировать меньше текста.'],
    copyError: ['The clipboard is unavailable.', 'الحافظة غير متاحة.', 'Panoya erişilemiyor.', 'Le presse-papiers est indisponible.', 'Буфер обмена недоступен.'],
    close: ['Close', 'إغلاق', 'Kapat', 'Fermer', 'Закрыть'],
    unavailable: ['This message is no longer available here.', 'الرسالة ما عادت متاحة هون.', 'Bu mesaj artık burada kullanılabilir değil.', 'Ce message n’est plus disponible ici.', 'Это сообщение больше здесь недоступно.'],
    unavailableFilter: ['No longer available', 'لم يعد متاحًا', 'Artık kullanılamıyor', 'N’est plus disponible', 'Больше недоступно'],
    matches: ['Matches', 'النتائج', 'Sonuçlar', 'Résultats', 'Результаты']
  };
  const categories = ['all', 'links', 'attachments', 'files', 'image', 'video', 'audio', 'polls', 'starred'];
  const periods = new Map([['@today', ['today', 1]], ['@week', ['week', 7]], ['@month', ['month', 30]]]);
  const pageSize = 36;
  const copyLimit = 100000;
  function languageOf(value) {
    const language = String(value || 'en').toLowerCase().split('-')[0];
    return languages.includes(language) ? language : 'en';
  }

  function translated(key, locale) {
    return words[key][languages.indexOf(locale)];
  }

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function button(content, className, action) {
    const node = element('button', className, content);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function field(label, control) {
    const wrapper = element('label', 'wf-thread-reader-field');
    wrapper.append(element('span', '', label), control);
    return wrapper;
  }

  function setOptions(select, options, value, unavailableLabel) {
    if (value && unavailableLabel && !options.some(([key]) => key === value)) {
      value = '@unavailable';
      options = [...options, [value, unavailableLabel]];
    }
    if (select.options.length !== options.length || options.some(([key, label], i) =>
      select.options[i].value !== key || select.options[i].textContent !== label)) {
      select.replaceChildren(...options.map(([key, label]) => {
        const option = element('option', '', label);
        option.value = key;
        return option;
      }));
    }
    select.value = options.some(([key]) => key === value) ? value : options[0][0];
  }

  function normalize(value, lang) {
    return value.toLocaleLowerCase(lang).normalize('NFD').replace(/\p{M}/gu, '');
  }

  function searchableText(text, lang) {
    return normalize(text, lang).trim().replace(/\s+/gu, ' ');
  }

  function trimPreview(value) {
    const text = value.trim().replace(/\s+/gu, ' ');
    return text.length > 160 ? Array.from(text).slice(0, 156).join('') + '…' : text;
  }

  function localDay(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  }

  function prepare(snapshot, lang) {
    const rows = [];
    let soonest = Infinity;
    const now = Date.now();
    for (const message of snapshot.messages) {
      if (!message || message.roomId !== snapshot.roomId || typeof message.id !== 'string' ||
        message.deleted || message.hidden || message.production || message.event) continue;
      if (message.expiresAt) {
        const expiry = Date.parse(message.expiresAt);
        if (!(expiry > now)) continue;
        soonest = Math.min(soonest, expiry);
      }
      const date = new Date(message.createdAt);
      if (!Number.isFinite(date.getTime())) continue;
      const author = String(message.author || '');
      const assetKind = message.asset?.kind;
      const file = String(message.asset?.name || '');
      const poll = String(message.poll?.question || '');
      const rawText = String(message.text || '');
      const location = rawText.trim().startsWith('https://www.openstreetmap.org/?mlat=') || !!message.location;
      const content = location ? '' : rawText;
      const kind = location ? 'location' : message.poll ? 'polls' : message.asset ?
        (['image', 'video', 'audio'].includes(assetKind) ? assetKind : 'files') : 'text';
      const links = root.WFChatCore?.links(content) || [];
      const domains = new Set(links.map(href => new URL(href).hostname));
      const searchable = [author, poll, content, file].filter(Boolean).map(text => searchableText(text, lang));
      rows.push({
        id: message.id, date, author, day: localDay(date), kind, domains, starred: !!message.starred,
        authorKey: author && (message.authorId ? 'id:' + message.authorId : 'name:' + author),
        attachment: !!message.asset,
        copyText: kind === 'text' && !message.expiresAt && !links.length ? content.trim() : '',
        preview: trimPreview(poll || content || file),
        searchable,
        needle: searchable.join('\n')
      });
    }
    return {rows, soonest};
  }

  function matchingRows(state, rows) {
    const {value: day} = state.day;
    const {value: kind} = state.kind;
    const sender = state.sender.value;
    const domain = kind === 'links' ? state.domain.value : '';
    const period = periods.get(day);
    const now = new Date();
    const start = period ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - period[1] + 1) : null;
    const needle = searchableText(state.search.value, state.lang);
    const terms = needle.split(' ').filter(Boolean);
    const matches = rows.filter(row => {
      const inPeriod = !day || (start ? row.date >= start && row.date <= now : row.day === day);
      const byKind = ({links: row.domains.size > 0, starred: row.starred, attachments: row.attachment})[kind] ?? row.kind === kind;
      const byText = state.exact.checked && needle ? row.searchable.some(value => value.includes(needle))
        : terms.every(term => row.needle.includes(term));
      return inPeriod && (kind === 'all' || byKind) && (!sender || sender === row.authorKey) &&
        (!domain || row.domains.has(domain)) && byText;
    });
    return matches.sort((a, b) => state.order.value === 'oldest' ? a.date - b.date : b.date - a.date);
  }

  function create({lang, snapshot, jump}) {
    let current;

    function close(restore = false) {
      const state = current;
      if (!state) return;
      current = null;
      clearTimeout(state.expiry);
      document.removeEventListener('visibilitychange', state.visibility);
      state.dialog.replaceChildren();
      if (state.dialog.open) state.dialog.close();
      state.dialog.remove();
      if (restore && state.trigger?.isConnected) state.trigger.focus({preventScroll: true});
    }

    function live(state) {
      const data = snapshot();
      return current === state && data?.roomId === state.roomId && Array.isArray(data.messages) ? data : null;
    }

    function focusMessage(state, id) {
      const data = live(state);
      if (!data) { close(); return; }
      if (!prepare(data, state.lang).rows.some(row => row.id === id)) { refresh(); return; }
      if (jump(id) === true) close();
      else state.feedback.textContent = state.t('unavailable');
    }

    async function copyMatches(state) {
      const data = live(state);
      if (!data || document.hidden) { close(); return; }
      const rows = matchingRows(state, prepare(data, state.lang).rows);
      let length = 0;
      const excerpts = [];
      for (const row of rows) {
        if (!row.copyText) continue;
        length += row.copyText.length + 2;
        if (length > copyLimit) {state.feedback.textContent = state.t('copyTooLarge'); return;}
        excerpts.push(row.copyText);
      }
      if (!excerpts.length) {refresh(); return;}
      try {
        await root.navigator.clipboard.writeText(excerpts.join('\n\n'));
        if (live(state)) state.feedback.textContent = state.t('copied');
      } catch (_) {
        if (live(state)) state.feedback.textContent = state.t('copyError');
      }
    }

    function item(state, row) {
      const content = element('span', 'wf-thread-reader-item-content');
      const meta = element('span', 'wf-thread-reader-meta');
      const type = element('span', 'wf-thread-reader-type', state.t(row.kind));
      const time = element('time', '', state.time.format(row.date));
      time.dateTime = row.date.toISOString();
      meta.append(type, time);
      content.append(meta);
      if (row.author) {
        const author = element('bdi', 'wf-thread-reader-author', row.author);
        content.append(author);
      }
      const preview = element('span', 'wf-thread-reader-preview', row.preview || state.t(row.kind));
      preview.dir = 'auto';
      content.append(preview);
      const node = button('', 'wf-thread-reader-item', () => focusMessage(state, row.id));
      node.dataset.readerMessage = row.id;
      node.append(content);
      return node;
    }

    function refresh() {
      const state = current;
      if (!state) return;
      const data = live(state);
      if (!data || document.hidden) { close(); return; }
      const {rows, soonest} = prepare(data, state.lang);
      clearTimeout(state.expiry);
      const now = new Date();
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      state.expiry = setTimeout(refresh, Math.max(1, Math.min(soonest, nextDay) - now.getTime()));
      const newest = rows.sort((a, b) => b.date - a.date);
      const days = new Map(), senders = new Map(), domains = new Set();
      for (const row of newest) {
        if (!days.has(row.day)) days.set(row.day, state.dayFormat.format(row.date));
        if (row.authorKey && !senders.has(row.authorKey)) senders.set(row.authorKey, row.author);
        for (const domain of row.domains) domains.add(domain);
      }
      const unavailable = state.t('unavailableFilter');
      setOptions(state.day, [['', state.t('allDays')], ...[...periods].map(([key, [label]]) => [key, state.t(label)]), ...days], state.day.value, unavailable);
      const labels = new Map();
      const namedSenders = [...senders].sort((a, b) => state.collator.compare(a[1], b[1]));
      const duplicateNames = new Set();
      for (const [, label] of namedSenders) {
        if (labels.has(label)) duplicateNames.add(label);
        labels.set(label, 0);
      }
      const senderOptions = namedSenders.map(([key, label]) => {
        if (!duplicateNames.has(label)) return [key, label];
        const number = labels.get(label) + 1;
        labels.set(label, number);
        return [key, label + ' (' + state.number.format(number) + ')'];
      });
      setOptions(state.sender, [['', state.t('allSenders')], ...senderOptions], state.sender.value, unavailable);
      state.domainField.hidden = state.kind.value !== 'links';
      setOptions(state.domain, [['', state.t('allDomains')], ...[...domains].sort().map(domain => [domain, domain])], state.domainField.hidden ? '' : state.domain.value, unavailable);
      const matches = matchingRows(state, newest);
      const rendered = matches.slice(0, state.limit);
      const summary = state.t('matches') + ' ' + state.number.format(matches.length);
      if (state.feedback.textContent !== summary) state.feedback.textContent = summary;
      state.copy.disabled = !matches.some(row => row.copyText);
      const signature = JSON.stringify([matches.length, rendered.map(({id, day, author, kind, preview, date}) => [id, day, author, kind, preview, date])]);
      if (signature === state.signature) return;
      state.signature = signature;
      const focused = document.activeElement?.dataset.readerMessage;
      const fragment = document.createDocumentFragment();
      let previousDay;
      for (const row of rendered) {
        if (row.day !== previousDay) {
          previousDay = row.day;
          fragment.append(element('h3', 'wf-thread-reader-day', days.get(row.day)));
        }
        fragment.append(item(state, row));
      }
      if (!matches.length) fragment.append(element('p', 'wf-thread-reader-empty', state.t('empty')));
      state.list.replaceChildren(fragment);
      state.more.hidden = rendered.length >= matches.length;
      if (focused) [...state.list.querySelectorAll('[data-reader-message]')]
        .find(node => node.dataset.readerMessage === focused)?.focus({preventScroll: true});
    }

    function open(trigger) {
      if (current) return true;
      const data = snapshot();
      if (!data?.roomId || !Array.isArray(data.messages) || document.hidden) return false;
      const locale = languageOf(lang());
      const t = key => translated(key, locale);
      const dialog = element('dialog', 'wf-thread-reader');
      const state = {
        roomId: data.roomId, lang: locale, dialog, trigger, t, limit: pageSize,
        time: new Intl.DateTimeFormat(locale, {hour: 'numeric', minute: '2-digit'}),
        dayFormat: new Intl.DateTimeFormat(locale, {weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'}),
        number: new Intl.NumberFormat(locale), collator: new Intl.Collator(locale)
      };
      current = state;
      dialog.lang = locale;
      dialog.dir = locale === 'ar' ? 'rtl' : 'ltr';
      dialog.setAttribute('aria-label', t('title'));
      const header = element('header', 'wf-thread-reader-header');
      const intro = element('div');
      const heading = element('h2', '', t('title'));
      heading.tabIndex = -1;
      heading.autofocus = true;
      intro.append(heading, element('p', '', t('scope')));
      header.append(intro, button(t('close'), 'wf-thread-reader-close', () => close(true)));
      const controls = element('div', 'wf-thread-reader-controls');
      const search = state.search = element('input');
      search.type = 'search';
      search.maxLength = 120;
      search.autocomplete = 'off';
      search.dir = 'auto';
      state.exact = element('input');
      state.exact.type = 'checkbox';
      const exactField = element('label', 'wf-thread-reader-exact');
      exactField.append(state.exact, element('span', '', t('exact')));
      const query = element('div', 'wf-thread-reader-query');
      query.append(field(t('search'), search), exactField);
      state.kind = element('select');
      state.kind.dataset.readerKind = '';
      state.day = element('select');
      state.day.dataset.readerDay = '';
      state.sender = element('select');
      state.domain = element('select');
      state.domain.dir = 'ltr';
      state.domainField = field(t('domain'), state.domain);
      state.order = element('select');
      setOptions(state.kind, categories.map(key => [key, t(key)]), 'all');
      setOptions(state.order, ['recent', 'oldest'].map(key => [key, t(key)]), 'recent');
      const filter = () => { state.limit = pageSize; refresh(); state.list.scrollTop = 0; };
      search.addEventListener('input', filter);
      for (const control of [state.exact, state.kind, state.day, state.sender, state.domain, state.order]) control.addEventListener('change', filter);
      controls.append(query, field(t('kind'), state.kind), field(t('day'), state.day),
        field(t('sender'), state.sender), field(t('order'), state.order), state.domainField);
      const toolbar = element('div', 'wf-thread-reader-toolbar');
      state.feedback = element('span');
      state.feedback.setAttribute('role', 'status');
      toolbar.append(state.feedback, button(t('reset'), 'wf-thread-reader-reset', () => {
        search.value = '';
        state.exact.checked = false;
        state.kind.value = 'all';
        state.day.value = '';
        state.sender.value = '';
        state.domain.value = '';
        state.order.value = 'recent';
        filter();
      }));
      state.list = element('section', 'wf-thread-reader-list');
      state.list.setAttribute('aria-label', t('matches'));
      state.more = button(t('more'), 'wf-thread-reader-more', () => {
        state.limit += pageSize;
        const firstNew = state.list.querySelectorAll('[data-reader-message]').length;
        refresh();
        state.list.querySelectorAll('[data-reader-message]')[firstNew]?.focus();
      });
      const footer = element('div', 'wf-thread-reader-footer');
      state.copy = button(t('copy'), 'wf-thread-reader-copy', () => copyMatches(state));
      state.copy.title = t('copyHint');
      footer.append(state.more, state.copy);
      dialog.append(header, controls, toolbar, state.list, footer);
      dialog.addEventListener('cancel', event => { event.preventDefault(); close(true); });
      dialog.addEventListener('close', () => { if (current === state) close(true); });
      dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) close(true);
      });
      state.visibility = () => { if (document.hidden) close(); };
      document.addEventListener('visibilitychange', state.visibility);
      (document.getElementById('page-chat') || document.body).append(dialog);
      dialog.showModal();
      heading.focus({preventScroll: true});
      refresh();
      return true;
    }

    return Object.freeze({label: () => translated('title', languageOf(lang())), open, refresh, close, dispose: close});
  }

  root.WFChatThreadReader = Object.freeze({create});
})(globalThis);
