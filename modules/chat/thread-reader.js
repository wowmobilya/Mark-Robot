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
    day: ['Day', 'اليوم', 'Gün', 'Jour', 'День'],
    allDays: ['All days', 'كل الأيام', 'Tüm günler', 'Tous les jours', 'Все дни'],
    order: ['Order', 'الترتيب', 'Sıra', 'Ordre', 'Порядок'],
    recent: ['Newest first', 'الأحدث أولاً', 'En yeni önce', 'Plus récents en premier', 'Сначала новые'],
    oldest: ['Oldest first', 'الأقدم أولاً', 'En eski önce', 'Plus anciens en premier', 'Сначала старые'],
    all: ['All messages', 'كل الرسائل', 'Tüm mesajlar', 'Tous les messages', 'Все сообщения'],
    text: ['Text message', 'رسالة نصية', 'Metin mesajı', 'Message texte', 'Текстовое сообщение'],
    location: ['Shared location', 'موقع مشترك', 'Paylaşılan konum', 'Position partagée', 'Местоположение'],
    links: ['Links', 'الروابط', 'Bağlantılar', 'Liens', 'Ссылки'],
    files: ['Files', 'الملفات', 'Dosyalar', 'Fichiers', 'Файлы'],
    image: ['Photos', 'الصور', 'Fotoğraflar', 'Photos', 'Фото'],
    video: ['Videos', 'الفيديو', 'Videolar', 'Vidéos', 'Видео'],
    audio: ['Audio', 'الصوتيات', 'Ses kayıtları', 'Audio', 'Аудио'],
    polls: ['Polls', 'الاستطلاعات', 'Anketler', 'Sondages', 'Опросы'],
    starred: ['Starred', 'المميزة بنجمة', 'Yıldızlı', 'Favoris', 'Избранные'],
    empty: ['No loaded messages match these filters.', 'ما في رسائل محمّلة تطابق هالفلاتر.', 'Yüklenen mesajlardan hiçbiri bu filtrelere uymuyor.', 'Aucun message chargé ne correspond à ces filtres.', 'Среди загруженных сообщений совпадений нет.'],
    more: ['Show more matches', 'اعرض نتائج أكثر', 'Daha fazla sonuç göster', 'Afficher plus de résultats', 'Ещё результаты'],
    reset: ['Reset filters', 'امسح الفلاتر', 'Filtreleri sıfırla', 'Réinitialiser les filtres', 'Сбросить фильтры'],
    close: ['Close', 'إغلاق', 'Kapat', 'Fermer', 'Закрыть'],
    unavailable: ['This message is no longer available here.', 'الرسالة ما عادت متاحة هون.', 'Bu mesaj artık burada kullanılabilir değil.', 'Ce message n’est plus disponible ici.', 'Это сообщение больше здесь недоступно.'],
    matches: ['Matches', 'النتائج', 'Sonuçlar', 'Résultats', 'Результаты']
  };
  const categories = ['all', 'links', 'files', 'image', 'video', 'audio', 'polls', 'starred'];
  const pageSize = 36;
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

  function setOptions(select, options, value) {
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
      const links = root.WFChatCore?.links(content)?.length > 0;
      rows.push({
        id: message.id, date, author, day: localDay(date), kind, links, starred: !!message.starred,
        preview: trimPreview(poll || content || file),
        needle: normalize([author, poll, content, file].filter(Boolean).join('\n'), lang)
      });
    }
    return {rows, soonest};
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
      if (Number.isFinite(soonest)) state.expiry = setTimeout(refresh, Math.min(2147483647, Math.max(1, soonest - Date.now())));
      const newest = rows.sort((a, b) => b.date - a.date);
      const days = new Map();
      for (const row of newest) if (!days.has(row.day)) days.set(row.day, state.dayFormat.format(row.date));
      setOptions(state.day, [['', state.t('allDays')], ...days], state.day.value);
      const day = state.day.value, kind = state.kind.value;
      const terms = normalize(state.search.value.trim(), state.lang).split(/\s+/u).filter(Boolean);
      const matches = newest.filter(row =>
        (!day || row.day === day) &&
        (kind === 'all' || (kind === 'links' ? row.links : kind === 'starred' ? row.starred : row.kind === kind)) &&
        terms.every(term => row.needle.includes(term))
      );
      if (state.order.value === 'oldest') matches.reverse();
      const rendered = matches.slice(0, state.limit);
      const summary = state.t('matches') + ' ' + state.number.format(matches.length);
      if (state.feedback.textContent !== summary) state.feedback.textContent = summary;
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
        number: new Intl.NumberFormat(locale)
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
      state.kind = element('select');
      state.kind.dataset.readerKind = '';
      state.day = element('select');
      state.day.dataset.readerDay = '';
      state.order = element('select');
      setOptions(state.kind, categories.map(key => [key, t(key)]), 'all');
      setOptions(state.order, ['recent', 'oldest'].map(key => [key, t(key)]), 'recent');
      const filter = () => { state.limit = pageSize; refresh(); state.list.scrollTop = 0; };
      search.addEventListener('input', filter);
      for (const select of [state.kind, state.day, state.order]) select.addEventListener('change', filter);
      controls.append(field(t('search'), search), field(t('kind'), state.kind), field(t('day'), state.day), field(t('order'), state.order));
      const toolbar = element('div', 'wf-thread-reader-toolbar');
      state.feedback = element('span');
      state.feedback.setAttribute('role', 'status');
      toolbar.append(state.feedback, button(t('reset'), 'wf-thread-reader-reset', () => {
        search.value = '';
        state.kind.value = 'all';
        state.day.value = '';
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
      dialog.append(header, controls, toolbar, state.list, state.more);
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
