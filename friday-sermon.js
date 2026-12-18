/* The prayer surface supplies a civil Friday and a public country code only. */
(() => {
  'use strict';
  const root = window;
  const ops = root.WFOperations;
  const route = 'friday-sermon';
  if (!ops || !root.WFAccountPolicy?.permissionForRoute(route)) return;

  const titles = {ar:'خطبة الجمعة',en:'Friday sermon',tr:'Cuma hutbesi',fr:'Sermon du vendredi',ru:'Пятничная проповедь'};
  const latest = {ar:'افتح آخر خطبة منشورة',en:'Open the latest published sermon',tr:'Son yayımlanan hutbeyi aç',fr:'Ouvrir le dernier sermon publié',ru:'Открыть последнюю опубликованную проповедь'};
  const words = {
    ar: ['مرجع الخطبة','افتح الأرشيف الرسمي','افتح الأرشيف الرسمي بهذه اللغة','مرجع إرشادات الخطبة','لم يُربط مرجع رسمي مؤكد لهذا البلد.','افتح القسم من مواقيت الصلاة يوم الجمعة.','النص الذي تضيفه يبقى في هذه الصفحة فقط.','أضف نص الخطبة للقراءة','نص الخطبة','عرض النص','اختر ملفًا نصيًا','النص المضاف محليًا','خيارات القراءة','الخط','خط البرنامج','نسخ','خط بسيط','المظهر','ورق','واجهة البرنامج','تباعد الأسطر','عادي','واسع','تكبير النص','تصغير النص','الحجم الأصلي','استمع بصوت مارك','إيقاف القراءة','تجهيز التسجيل…','القراءة بصوت مارك تحتاج تسجيلًا معتمدًا لنص هذه الخطبة.','تعذّر تشغيل التسجيل المعتمد.','صوت مارك مكتوم.','اختر ملف UTF-8 نصيًا لا يتجاوز 128 كيلوبايت.','لا توجد نسخة رسمية مؤكدة بلغة واجهتك. سيفتح المرجع بلغته المنشورة.','الخطبة المنشورة','نص فارغ. أضف النص لعرضه.','البلد غير محدد'],
    en: ['Sermon source','Open the official archive','Open the official archive in this language','Official sermon guidance','A verified official source is not linked for this country.','Open this section from Prayer Times on Friday.','Any text you add stays on this page.','Add sermon text to read','Sermon text','Show text','Choose a text file','Text added locally','Reading options','Typeface','App font','Serif','Sans serif','Appearance','Paper','App theme','Line spacing','Standard','Wide','Increase text size','Decrease text size','Reset text size','Listen to Mark','Stop reading','Preparing recording…','Mark’s reading requires an approved recording of this sermon.','The approved recording could not be played.','Mark’s voice is muted.','Choose a UTF-8 text file up to 128 KB.','There is no verified official version in your app language. The source opens in its published language.','Published sermon','Add text to open the reader.','Country not set'],
    tr: ['Hutbe kaynağı','Resmî arşivi aç','Bu dildeki resmî arşivi aç','Resmî hutbe rehberi','Bu ülke için doğrulanmış bir resmî kaynak bağlantısı bulunmuyor.','Bu sayfayı cuma günü Namaz Vakitleri bölümünden açın.','Eklediğiniz metin yalnızca bu sayfada kalır.','Okumak için hutbe metni ekle','Hutbe metni','Metni göster','Metin dosyası seç','Yerel olarak eklenen metin','Okuma seçenekleri','Yazı tipi','Uygulama yazı tipi','Serif','Sans serif','Görünüm','Kâğıt','Uygulama teması','Satır aralığı','Normal','Geniş','Yazıyı büyüt','Yazıyı küçült','Yazı boyutunu sıfırla','Mark’ı dinle','Okumayı durdur','Kayıt hazırlanıyor…','Mark’ın okuması için bu hutbenin onaylanmış kaydı gerekir.','Onaylanmış kayıt oynatılamadı.','Mark’ın sesi kapalı.','En fazla 128 KB boyutunda UTF-8 metin dosyası seçin.','Uygulama dilinizde doğrulanmış bir resmî sürüm yok. Kaynak yayımlandığı dilde açılır.','Yayımlanan hutbe','Okuyucuyu açmak için metin ekleyin.','Ülke ayarlanmadı'],
    fr: ['Source du sermon','Ouvrir les archives officielles','Ouvrir les archives officielles dans cette langue','Consignes officielles du sermon','Aucune source officielle vérifiée n’est liée à ce pays.','Ouvrez cette section depuis les horaires de prière le vendredi.','Le texte ajouté reste sur cette page.','Ajouter le texte du sermon','Texte du sermon','Afficher le texte','Choisir un fichier texte','Texte ajouté localement','Options de lecture','Police','Police de l’application','Avec empattements','Sans empattements','Apparence','Papier','Thème de l’application','Interligne','Normal','Large','Agrandir le texte','Réduire le texte','Réinitialiser la taille','Écouter Mark','Arrêter la lecture','Préparation de l’enregistrement…','Pour écouter Mark, un enregistrement approuvé de ce sermon est nécessaire.','La lecture de l’enregistrement approuvé a échoué.','La voix de Mark est coupée.','Choisissez un fichier texte UTF-8 de 128 Ko au maximum.','Il n’existe pas de version officielle vérifiée dans la langue de votre application. La source s’ouvre dans sa langue de publication.','Sermon publié','Ajoutez du texte pour ouvrir le lecteur.','Pays non défini'],
    ru: ['Источник проповеди','Открыть официальный архив','Открыть официальный архив на этом языке','Официальные рекомендации к проповеди','Для этой страны нет ссылки на проверенный официальный источник.','Откройте этот раздел из расписания молитв в пятницу.','Добавленный вами текст остаётся на этой странице.','Добавить текст проповеди','Текст проповеди','Показать текст','Выбрать текстовый файл','Локально добавленный текст','Настройки чтения','Шрифт','Шрифт приложения','С засечками','Без засечек','Оформление','Бумага','Тема приложения','Межстрочный интервал','Стандартный','Широкий','Увеличить текст','Уменьшить текст','Сбросить размер текста','Слушать Марка','Остановить чтение','Подготовка записи…','Для чтения Марком нужна утверждённая запись этой проповеди.','Утверждённая запись не воспроизвелась.','Голос Марка выключен.','Выберите текстовый UTF-8-файл размером до 128 КБ.','На языке приложения нет проверенной официальной версии. Источник откроется на языке публикации.','Опубликованная проповедь','Добавьте текст для чтения.','Страна не задана']
  };
  const maxBytes = 128 * 1024;
  const encoder = new TextEncoder();
  const readerPrefsKey = 'wf.friday-sermon.reader';
  const preferences = loadPreferences();
  const levels = {font:['app','serif','sans'],surface:['paper','app'],spacing:['normal','wide']};
  let entry, view, selection, official, displayed, scopeAtOpen, connection, revision = 0;
  let player, audioContext, audioUrl, audioRequest, audioRevision = 0, audioStatus;

  function loadPreferences() {
    try {
      const value = JSON.parse(localStorage.getItem(readerPrefsKey)) || {};
      return {
        font:['app','serif','sans'].includes(value.font) ? value.font : 'app',
        surface:['paper','app'].includes(value.surface) ? value.surface : 'paper',
        spacing:['normal','wide'].includes(value.spacing) ? value.spacing : 'normal',
        zoom:[90,100,110,120,130,140,150,160,170,180,190,200].includes(value.zoom) ? value.zoom : 100
      };
    } catch { return {font:'app',surface:'paper',spacing:'normal',zoom:100}; }
  }

  function accessScope() {
    const access = root.WFAccountAccess;
    if (!access?.canRoute?.(route) || document.documentElement.dataset.wfAccountState === 'locked') return null;
    const account = access.actor?.();
    const cloud = root.WFCloud?.getSnapshot?.();
    return JSON.stringify([account?.id,cloud?.workspaceId,cloud?.authGeneration,cloud?.sessionVersion]);
  }

  function civilDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T12:00:00Z`);
    return Number.isFinite(date.valueOf()) && date.getUTCDay() === 5 && date.toISOString().slice(0,10) === value ? date : null;
  }

  function lang() {
    const current = ops.locale();
    return Object.hasOwn(words,current) ? current : 'ar';
  }

  function element(tag, name, value) { return ops.make(tag,name,value); }

  function button(className, run) {
    const control = element('button',className);
    control.type = 'button';
    control.addEventListener('click',run);
    return control;
  }

  function status(className) {
    const node = element('p',className);
    node.setAttribute('role','status');
    return node;
  }

  function selector(name) {
    const label = element('label','wf-sermon-field');
    const caption = element('span');
    const select = element('select');
    for (const value of levels[name]) {
      const option = element('option');
      option.value = value;
      select.append(option);
    }
    select.value = preferences[name];
    select.addEventListener('change',() => {
      if (levels[name].includes(select.value)) preferences[name] = select.value;
      applyPreferences(true);
    });
    label.append(caption,select);
    return {label,caption,select};
  }

  function externalLink(className) {
    const link = element('a',className);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function officialUrl(value) {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  }

  function hasOfficialOrigin(country,value) {
    const candidate = officialUrl(value);
    const record = root.WFFridaySources?.get?.(country);
    if (!candidate || !record) return false;
    const origin = new URL(candidate).origin;
    return [record.url,record.agencyUrl,...Object.values(record.translations || {})].some(raw => {
      const href = officialUrl(raw);
      return href && new URL(href).origin === origin;
    });
  }

  function renderText() {
    const copy = words[lang()];
    const article = view.article;
    article.replaceChildren();
    view.reading.hidden = !displayed;
    if (!displayed) return;
    view.readingTitle.textContent = displayed.title || copy[displayed.local ? 11 : 34];
    article.lang = displayed.language || '';
    article.dir = 'auto';
    const lines = displayed.text.split(/\n[ \t]*\n/g);
    for (const line of lines) article.append(element('p','',line));
    refreshAudio();
  }

  function rebuildImport() {
    const copy = words[lang()];
    view.importHeading.textContent = copy[7];
    view.importTip.textContent = copy[6];
    view.pasteLabel.textContent = copy[8];
    view.showText.textContent = copy[9];
    view.pickLabel.textContent = copy[10];
  }

  function localText(text) {
    if (!text.trim()) { view.importStatus.textContent = words[lang()][35]; return; }
    if (encoder.encode(text).byteLength > maxBytes || text.includes('\0')) {
      view.importStatus.textContent = words[lang()][32]; return;
    }
    stopAudio();
    displayed = {text,local:true};
    view.importStatus.textContent = '';
    view.importBox.open = false;
    renderText();
    view.readingTitle.focus();
  }

  function applyPreferences(save) {
    const sheet = view.reading;
    sheet.dataset.font = preferences.font;
    sheet.dataset.surface = preferences.surface;
    sheet.dataset.spacing = preferences.spacing;
    sheet.style.setProperty('--wf-sermon-size', `${preferences.zoom / 100}rem`);
    view.zoomAmount.textContent = new Intl.NumberFormat(lang(),{numberingSystem:'latn',style:'percent'}).format(preferences.zoom / 100);
    view.zoomMinus.disabled = preferences.zoom === 90;
    view.zoomPlus.disabled = preferences.zoom === 200;
    if (save) try { localStorage.setItem(readerPrefsKey,JSON.stringify(preferences)); } catch {}
  }

  function localizeTools() {
    const copy = words[lang()];
    view.optionsLabel.textContent = copy[12];
    for (const [choice,index] of [[view.font,13],[view.surface,17],[view.spacing,20]]) {
      choice.caption.textContent = copy[index];
      choice.select.setAttribute('aria-label',copy[index]);
      [...choice.select.options].forEach((option,i) => { option.textContent = copy[index + 1 + i]; });
    }
    view.zoomMinus.setAttribute('aria-label',copy[24]);
    view.zoomPlus.setAttribute('aria-label',copy[23]);
    view.zoomReset.setAttribute('aria-label',copy[25]);
    applyPreferences(false);
  }

  function countryName() {
    if (!selection?.country) return words[lang()][36];
    try { return new Intl.DisplayNames([lang()],{type:'region'}).of(selection.country); }
    catch { return selection.country; }
  }

  function drawSource() {
    const active = Boolean(selection);
    const locale = lang();
    const copy = words[locale];
    view.noContext.hidden = active;
    view.noContext.textContent = copy[5];
    view.source.hidden = view.importBox.hidden = !active;
    if (!active) { view.reading.hidden = true; return; }
    const agency = root.WFFridaySources?.get?.(selection.country);
    const link = root.WFFridaySources?.link?.(selection.country,locale);
    const officialLink = officialUrl(link?.url || agency?.url);
    view.location.textContent = [countryName(),selection.region].filter(Boolean).join(' · ');
    view.date.textContent = new Intl.DateTimeFormat(locale,{numberingSystem:'latn',timeZone:'UTC',dateStyle:'long'}).format(civilDate(selection.date));
    view.date.dateTime = selection.date;
    view.sourceLabel.textContent = agency?.kind === 'guidance' ? copy[3] : copy[0];
    view.sourceTitle.textContent = agency?.name?.[locale] || agency?.name?.en || copy[4];
    view.sourceLink.hidden = !officialLink;
    if (officialLink) view.sourceLink.href = officialLink;
    else view.sourceLink.removeAttribute('href');
    view.sourceLink.textContent = link?.translated ? copy[2] : agency?.kind === 'current' ? latest[locale] : agency?.kind === 'guidance' ? copy[3] : copy[1];
    view.languageNote.hidden = !officialLink || Boolean(link?.translated) || locale === agency?.language;
    view.languageNote.textContent = copy[33];
    rebuildImport();
    localizeTools();
    if (displayed && !displayed.title) view.readingTitle.textContent = copy[displayed.local ? 11 : 34];
    refreshAudio();
  }

  function refreshAudio() {
    const copy = words[lang()];
    const recording = official?.clip && displayed === official;
    view.voice.disabled = !recording || Boolean(audioRequest);
    view.voiceText.textContent = copy[audioRequest ? 28 : player ? 27 : 26];
    view.voiceStatus.textContent = copy[audioStatus || (!recording ? 29 : -1)] || '';
  }

  function stopAudio() {
    ++audioRevision;
    audioRequest?.abort();
    audioRequest = null;
    if (player) { try { player.stop(); } catch {} }
    player = null;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = null;
    audioStatus = null;
    if (view) refreshAudio();
  }

  function voiceConfigured() {
    const profile = root.WFMarkVoiceProfile;
    return profile?.id === 'mark-original-syrian-v1' && profile.provider?.voiceId === 224932 && profile.provider?.modelId === 2070;
  }

  async function playAudio() {
    if (player) { stopAudio(); return; }
    if (audioRequest || !entry.page.classList.contains('active') || !official?.clip || displayed !== official ||
        accessScope() !== scopeAtOpen || !voiceConfigured() || !root.WFMarkVoice?.accountScope?.({report:true})) return;
    const pipeline = root.WFVoiceLoudness;
    const settings = pipeline?.markPreferences?.();
    if (!settings?.speechEnabled || !settings.speechVolume) { audioStatus = 31; refreshAudio(); return; }
    const Engine = root.AudioContext || root.webkitAudioContext;
    if (!Engine) { audioStatus = 30; refreshAudio(); return; }
    const active = ++audioRevision;
    audioStatus = null;
    audioRequest = new AbortController();
    const {signal} = audioRequest;
    refreshAudio();
    try {
      audioContext ||= new Engine();
      await audioContext.resume();
      const bytes = await root.WFMarkVoice.audioBytes(official.clip,signal);
      const decoded = await audioContext.decodeAudioData(bytes);
      const prepared = await pipeline.prepareMarkBuffer(decoded,{signal});
      if (active !== audioRevision || !entry.page.classList.contains('active') || accessScope() !== scopeAtOpen) return;
      const wave = new ArrayBuffer(44 + prepared.length * 2);
      const writer = new DataView(wave);
      for (const [index,word] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']]) {
        for (let i = 0; i < word.length; ++i) writer.setUint8(index+i,word.charCodeAt(i));
      }
      writer.setUint32(4,wave.byteLength-8,true); writer.setUint32(16,16,true); writer.setUint16(20,1,true);
      writer.setUint16(22,1,true); writer.setUint32(24,prepared.sampleRate,true); writer.setUint32(28,prepared.sampleRate*2,true);
      writer.setUint16(32,2,true); writer.setUint16(34,16,true); writer.setUint32(40,prepared.length*2,true);
      const samples = prepared.getChannelData(0);
      for (let i = 0; i < samples.length; ++i) writer.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
      audioUrl = URL.createObjectURL(new Blob([wave],{type:'audio/wav'}));
      const audio = new Audio(audioUrl);
      audio.volume = settings.speechVolume;
      audio.preservesPitch = true;
      audio.playbackRate = settings.speechRate;
      player = {audio,stop() { audio.pause(); audio.removeAttribute('src'); }};
      audio.onended = () => { if (active === audioRevision) stopAudio(); };
      audio.onerror = () => { if (active === audioRevision) { stopAudio(); audioStatus = 30; refreshAudio(); } };
      await audio.play();
    } catch {
      if (active === audioRevision) { stopAudio(); audioStatus = 30; refreshAudio(); }
    } finally {
      if (active === audioRevision) { audioRequest = null; refreshAudio(); }
    }
  }

  function syncVoiceProfile() {
    const settings = root.WFVoiceLoudness?.markPreferences?.();
    if (!settings?.speechEnabled || !settings.speechVolume) { stopAudio(); return; }
    if (player) {
      player.audio.volume = settings.speechVolume;
      player.audio.playbackRate = settings.speechRate;
    }
  }

  async function readApproved() {
    // No third-party data is loaded automatically. A future reviewed catalog may supply
    // a same-date text and an approved WFMarkVoice clip for that exact text.
    const source = root.WFFridaySources;
    if (!selection || typeof source?.approvedAudio !== 'function') return;
    const request = ++revision;
    connection?.abort();
    connection = new AbortController();
    try {
      const {country,date} = selection;
      const article = await source.approvedAudio({country,date,language:lang(),signal:connection.signal});
      if (request !== revision || !entry.page.classList.contains('active') || accessScope() !== scopeAtOpen ||
          !article || article.country !== country || article.date !== date || typeof article.text !== 'string' || !article.text.trim() ||
          encoder.encode(article.text).byteLength > maxBytes || article.language !== 'ar' ||
          article.clip?.script !== article.text || !hasOfficialOrigin(country,article.sourceUrl)) return;
      official = article;
      if (!displayed?.local) { displayed = official; renderText(); }
    } catch { /* Keep the official archive link and the local reader available. */ }
  }

  function build() {
    const empty = status('wf-sermon-empty');
    const source = element('section','wf-sermon-source');
    const meta = element('div','wf-sermon-meta');
    const place = element('span');
    const day = element('time');
    const sourceLabel = element('p','wf-sermon-eyebrow');
    const agency = element('h2');
    const link = externalLink('btn btn-p wf-sermon-link');
    const languageNote = element('p','wf-sermon-note');
    meta.append(place,day);
    source.append(meta,sourceLabel,agency,link,languageNote);

    const importBox = element('details','wf-sermon-import');
    const importHeading = element('summary');
    const importTip = element('p','wf-sermon-note');
    const paste = element('textarea');
    paste.rows = 4; paste.dir = 'auto'; paste.maxLength = maxBytes;
    const pasteField = element('label','wf-sermon-field');
    const pasteLabel = element('span');
    const importActions = element('div','wf-sermon-controls');
    const showText = button('btn btn-p',() => localText(paste.value));
    const file = element('input');
    file.type = 'file'; file.accept = 'text/plain,.txt';
    const label = element('label','btn btn-s wf-sermon-pick');
    const pickLabel = element('span');
    const importStatus = status('wf-sermon-note');
    label.append(file,pickLabel);
    pasteField.append(pasteLabel,paste);
    importActions.append(showText,label);
    importBox.append(importHeading,importTip,pasteField,importActions,importStatus);
    file.addEventListener('change',async () => {
      const item = file.files?.[0];
      file.value = '';
      if (!item) return;
      const token = selection;
      try {
        if (item.size > maxBytes || !/\.txt$/i.test(item.name)) throw Error();
        const text = new TextDecoder('utf-8',{fatal:true}).decode(await item.arrayBuffer());
        if (token === selection && entry.page.classList.contains('active') && accessScope() === scopeAtOpen) {
          paste.value = text;
          localText(text);
        }
      } catch { if (token === selection) importStatus.textContent = words[lang()][32]; }
    });

    const reading = element('section','wf-sermon-reading');
    const readingTitle = element('h2','wf-sermon-reading-title');
    readingTitle.id = 'wfFridayReadingTitle'; readingTitle.tabIndex = -1;
    reading.setAttribute('aria-labelledby',readingTitle.id);
    const controls = element('div','wf-sermon-controls wf-sermon-reader-controls');
    const zoomMinus = button('btn btn-s',() => { preferences.zoom -= 10; applyPreferences(true); });
    const zoomPlus = button('btn btn-s',() => { preferences.zoom += 10; applyPreferences(true); });
    const zoomReset = button('btn btn-s',() => { preferences.zoom = 100; applyPreferences(true); });
    zoomMinus.textContent = '−'; zoomPlus.textContent = '+'; zoomReset.innerHTML = ops.icon('restore');
    const zoomAmount = element('output'); zoomAmount.setAttribute('aria-live','polite');
    const options = element('details','wf-sermon-options');
    const optionsLabel = element('summary');
    const optionFields = element('div','wf-sermon-option-fields');
    const font = selector('font'), surface = selector('surface'), spacing = selector('spacing');
    optionFields.append(font.label,surface.label,spacing.label);
    options.append(optionsLabel,optionFields);
    controls.append(zoomMinus,zoomAmount,zoomPlus,zoomReset,options);
    const article = element('article','wf-sermon-article');
    reading.append(readingTitle,controls,article);
    const speech = element('div','wf-sermon-speech');
    const voice = button('btn btn-s',playAudio);
    const face = element('img'); face.src = window.WOWChatBrand?.icon||'assets/mark-face.svg'; face.alt = ''; face.width = 20; face.height = 20;
    const voiceText = element('span');
    voice.append(face,voiceText);
    const voiceStatus = status('wf-sermon-note');
    speech.append(voice,voiceStatus);
    source.append(speech);
    entry.body.append(empty,source,importBox,reading);
    return {noContext:empty,source,location:place,date:day,sourceLabel,sourceTitle:agency,sourceLink:link,languageNote,
      importBox,importHeading,importTip,paste,pasteLabel,showText,pickLabel,importStatus,reading,readingTitle,article,
      controls,optionsLabel,font,surface,spacing,zoomMinus,zoomPlus,zoomReset,zoomAmount,voice,voiceText,voiceStatus};
  }

  function clear() {
    ++revision;
    connection?.abort(); connection = null;
    stopAudio();
    if (audioContext) { void audioContext.close().catch(() => {}); audioContext = null; }
    selection = official = displayed = scopeAtOpen = null;
    if (!view) return;
    view.paste.value = '';
    view.importStatus.textContent = '';
    view.importBox.open = false;
    renderText(); drawSource();
  }

  function enter() {
    if (!view) view = build();
    if (selection && accessScope() !== scopeAtOpen) clear();
    drawSource(); renderText();
    if (!official && selection) void readApproved();
  }

  entry = ops.register({id:route,parent:'dashboard',title:titles,onEnter:enter,onLanguage:() => {
    if (view && entry.page.classList.contains('active')) drawSource();
  }});

  new MutationObserver(() => {
    if (selection && !entry.page.classList.contains('active')) clear();
  }).observe(entry.page,{attributes:true,attributeFilter:['class']});
  const accessChanged = () => { if (selection && accessScope() !== scopeAtOpen) clear(); };
  root.addEventListener('wf-account-access-change',accessChanged);
  root.addEventListener('wf-cloud-session-change',accessChanged);
  new MutationObserver(accessChanged).observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  root.addEventListener('wf-robot-preferences',syncVoiceProfile);
  root.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stopAudio(); });

  root.WFFridaySermon = Object.freeze({
    open({country,region,date} = {}) {
      const scope = accessScope();
      if (!scope || !civilDate(date) || (country != null && (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)))) return false;
      clear();
      scopeAtOpen = scope;
      selection = {date,country:country || null,region:typeof region === 'string' ? region.trim().slice(0,80) : ''};
      ops.open(route);
      const active = entry.page.classList.contains('active');
      if (active) entry.title.focus({preventScroll:true});
      else clear();
      return active;
    }
  });
})();
