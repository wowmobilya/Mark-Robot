/* Mark Robot's optional local speech and read-only daily report. No microphone access. */
(() => {
  'use strict';

  const track = document.querySelector('.wf-greeting-faces');
  if (!track || document.getElementById('wfGreetingRobot')) return;

  const messages = {
    ar: {
      title: 'مارك ربوت', ready: 'صوت وتعبيرات بلمسة منك', speaking: 'أتحدث إليك…',
      preparing: 'جارٍ تشغيل الصوت…', stopped: 'تم إيقاف الصوت',
      unsupported: 'الصوت غير مدعوم في هذا المتصفح', unavailable: 'لا يتوفر صوت عربي دون اتصال على جهازك',
      failed: 'تعذّر تشغيل الصوت، حاول مجددًا', busy: 'الصوت مشغول الآن، حاول بعد قليل',
      speak: 'هوية الروبوت', stop: 'إيقاف',
      report: 'عرض التقرير اليومي', reportLoading: 'جارٍ إعداد التقرير…', collapseReport: 'طيّ التقرير', reportUnavailable: 'التقرير يحتاج صوتًا عربيًا مثبتًا يعمل دون اتصال',
      reportEmpty: 'بيانات التقرير اليومي غير متاحة الآن',
    },
    tr: {
      title: 'Mark Robot', ready: 'Bir dokunuşla ses ve ifade', speaking: 'Konuşuyorum…',
      preparing: 'Ses başlatılıyor…', stopped: 'Ses durduruldu',
      unsupported: 'Bu tarayıcı sesi desteklemiyor', unavailable: 'Cihazınızda çevrimdışı Türkçe ses yok',
      failed: 'Ses başlatılamadı, tekrar deneyin', busy: 'Ses meşgul, biraz sonra deneyin',
      speak: 'Robot kimliği', stop: 'Durdur',
      report: 'Günlük raporu göster', reportLoading: 'Rapor hazırlanıyor…', collapseReport: 'Raporu daralt', reportUnavailable: 'Rapor için cihazda çevrimdışı Türkçe ses gerekir',
      reportEmpty: 'Günlük rapor verileri şu anda kullanılamıyor',
    },
    en: {
      title: 'Mark Robot', ready: 'A voice and a smile, on tap', speaking: 'Speaking…',
      preparing: 'Starting voice…', stopped: 'Voice stopped',
      unsupported: 'Voice is unsupported in this browser', unavailable: 'No offline English voice on this device',
      failed: 'Voice could not start. Please retry', busy: 'Voice is busy. Please try shortly',
      speak: 'Robot identity', stop: 'Stop',
      report: 'View daily report', reportLoading: 'Preparing the report…', collapseReport: 'Collapse report', reportUnavailable: 'The report needs an installed offline English voice',
      reportEmpty: 'Daily report data is unavailable right now',
    },
    fr: {
      title: 'Mark Robot', ready: 'Une voix et un sourire au toucher', speaking: 'Je parle…',
      preparing: 'Démarrage de la voix…', stopped: 'Voix arrêtée',
      unsupported: 'Ce navigateur ne prend pas la voix en charge', unavailable: 'Aucune voix française hors ligne disponible',
      failed: 'La voix ne démarre pas. Réessayez', busy: 'La voix est occupée. Réessayez bientôt',
      speak: 'Identité du robot', stop: 'Arrêter',
      report: 'Voir le rapport du jour', reportLoading: 'Préparation du rapport…', collapseReport: 'Replier le rapport', reportUnavailable: 'Le rapport nécessite une voix française hors ligne installée',
      reportEmpty: 'Le rapport du jour est indisponible pour le moment',
    },
    ru: {
      title: 'Mark Robot', ready: 'Голос и улыбка по касанию', speaking: 'Говорю…',
      preparing: 'Запускаю голос…', stopped: 'Голос остановлен',
      unsupported: 'Этот браузер не поддерживает голос', unavailable: 'Нет русского голоса для работы без сети',
      failed: 'Не удалось включить голос. Повторите', busy: 'Голос занят. Повторите чуть позже',
      speak: 'О роботе', stop: 'Стоп',
      report: 'Показать отчёт за день', reportLoading: 'Подготовка отчёта…', collapseReport: 'Свернуть отчёт', reportUnavailable: 'Для отчёта нужен установленный русский голос без сети',
      reportEmpty: 'Данные дневного отчёта сейчас недоступны',
    },
  };
  const speechLanguages = ['ar', 'en', 'tr', 'fr', 'ru'];
  for(const row of Object.values(messages))globalThis.WOWChatBrand?.localize?.(row);
  const speechCopy = {
    openReport: ['فتح التقرير', 'Open report', 'Raporu aç', 'Ouvrir le rapport', 'Открыть отчёт'],
    paused: ['القراءة متوقفة مؤقتًا', 'Reading paused', 'Okuma duraklatıldı', 'Lecture en pause', 'Чтение приостановлено'],
    background: ['أوقف المتصفح الصوت مؤقتًا؛ اضغط استئناف للمتابعة', 'The browser paused audio. Resume to continue', 'Tarayıcı sesi duraklattı. Sürdürerek devam edin', 'Le navigateur a suspendu le son. Reprenez la lecture', 'Браузер приостановил звук. Нажмите «Продолжить»'],
    loading: ['جارٍ تحميل حزمة مارك المحفوظة إلى الذاكرة…', 'Loading the saved Mark pack into memory…', 'Kayıtlı Mark paketi belleğe yükleniyor…', 'Chargement du pack Mark enregistré en mémoire…', 'Загрузка сохранённого пакета голоса «Марк» в память…'],
    initializing: ['جارٍ تهيئة محرك مارك على جهازك…', 'Starting the Mark engine on this device…', 'Mark motoru bu cihazda başlatılıyor…', 'Démarrage du moteur Mark sur cet appareil…', 'Запуск движка голоса «Марк» на устройстве…'],
    generating: ['مارك يجهّز أول مقطع للقراءة…', 'Mark is preparing the next spoken passage…', 'Mark sıradaki sesli bölümü hazırlıyor…', 'Mark prépare le prochain passage audio…', 'Марк готовит следующий фрагмент речи…'],
    streaming: ['وصل الصوت؛ جارٍ بدء القراءة…', 'Audio received. Starting playback…', 'Ses alındı. Oynatma başlatılıyor…', 'Audio reçu. Démarrage de la lecture…', 'Звук получен. Начинается воспроизведение…'],
    unlocking: ['جارٍ تفعيل مخرج الصوت…', 'Activating audio output…', 'Ses çıkışı etkinleştiriliyor…', 'Activation de la sortie audio…', 'Включение аудиовыхода…'],
    blocked: ['المتصفح لم يفعّل الصوت. اضغط زر القراءة مجددًا لتشغيله.', 'The browser did not activate audio. Press Read again.', 'Tarayıcı sesi etkinleştirmedi. Oku düğmesine yeniden basın.', 'Le navigateur n’a pas activé le son. Appuyez de nouveau sur Lire.', 'Браузер не включил звук. Нажмите чтение ещё раз.'],
    interrupted: ['تعذّر استئناف مخرج الصوت. اضغط القراءة مجددًا.', 'Audio output could not resume. Press Read again.', 'Ses çıkışı sürdürülemedi. Oku düğmesine yeniden basın.', 'La sortie audio n’a pas repris. Appuyez de nouveau sur Lire.', 'Не удалось возобновить звук. Нажмите чтение ещё раз.'],
    workerFailed: ['تعذّر بدء مكوّن صوت مارك. الحزمة محفوظة؛ أعد تهيئة الصوت من إعدادات الروبوت.', 'A Mark audio component could not start. The pack is saved; prepare Mark again in Robot settings.', 'Mark ses bileşeni başlatılamadı. Paket kayıtlı; Robot ayarlarından Mark’ı yeniden hazırlayın.', 'Un composant Mark n’a pas démarré. Le pack est enregistré ; relancez Mark dans les réglages du robot.', 'Компонент голоса «Марк» не запустился. Пакет сохранён; повторите подготовку в настройках робота.'],
    timeout: ['لم يستجب محرك مارك في الوقت المحدد. الحزمة محفوظة؛ أعد تهيئته من الإعدادات.', 'Mark did not respond in time. The pack is saved; prepare it again in Settings.', 'Mark zamanında yanıt vermedi. Paket kayıtlı; Ayarlardan yeniden hazırlayın.', 'Mark n’a pas répondu à temps. Le pack est enregistré ; relancez sa préparation.', 'Марк не ответил вовремя. Пакет сохранён; повторите подготовку в настройках.'],
    deviceLost: ['توقّف محرك الرسوم الذي يشغّل مارك. أعد تهيئة الصوت من إعدادات الروبوت.', 'The graphics engine running Mark stopped. Prepare the voice again in Robot settings.', 'Mark’ın grafik motoru durdu. Robot ayarlarından sesi yeniden hazırlayın.', 'Le moteur graphique de Mark s’est arrêté. Relancez la préparation dans les réglages.', 'Графический движок голоса «Марк» остановился. Повторите подготовку в настройках робота.'],
    packMissing: ['حزمة مارك غير مكتملة على هذا الجهاز. راجع حالتها في إعدادات الروبوت.', 'The Mark pack is incomplete on this device. Check Robot settings.', 'Mark paketi bu cihazda eksik. Robot ayarlarını kontrol edin.', 'Le pack Mark est incomplet sur cet appareil. Consultez les réglages du robot.', 'Пакет голоса «Марк» на устройстве неполон. Проверьте настройки робота.'],
    engineFailed: ['تعذّر توليد الصوت بمارك. الحزمة محفوظة؛ جرّب تهيئة مارك من إعدادات الروبوت.', 'Mark could not generate audio. The pack is saved; try preparing Mark in Robot settings.', 'Mark ses üretemedi. Paket kayıtlı; Robot ayarlarından Mark’ı hazırlamayı deneyin.', 'Mark n’a pas pu générer le son. Le pack est enregistré ; préparez Mark dans les réglages.', 'Марк не смог создать звук. Пакет сохранён; попробуйте подготовить голос «Марк» в настройках.'],
  };
  // Original WOW ROBOT face proportions, with the dark-on-white identity from the user’s reference photo.
  globalThis.WOWChatBrand?.localize?.(speechCopy);
  const mouthShapes = {
    calm: 'M 274 252.72 Q 300 273.72 326 252.72',
    happy: 'M 264 252.72 Q 300 284.72 336 252.72',
    thinking: 'M 274 252.72 Q 300 273.72 326 252.72',
    surprised: 'M 274 252.72 Q 300 273.72 326 252.72',
  };

  function mountRobotFace(container) {
    const root = document.documentElement;
    const dashboard = container.closest('.page');
    const face = document.createElement('div');
    face.id = 'wfGreetingRobot';
    face.className = 'wf-greeting-extra wf-robot-card';
    face.setAttribute('aria-hidden', 'true');
    face.setAttribute('aria-labelledby', 'wfRobotTitle');
    face.setAttribute('role', 'group');
    face.inert = true;
    face.dataset.expression = 'calm';
    face.dataset.speaking = 'false';
    face.innerHTML = `
      <div class="wf-robot-heading">
        <strong id="wfRobotTitle"><i class="wf-robot-signal" aria-hidden="true"></i><span></span></strong>
        <span id="wfRobotStatus" class="wf-robot-status" role="status" aria-live="polite" aria-atomic="true"></span>
      </div>
      <div class="wf-robot-display" aria-hidden="true">
        <svg class="wf-robot-face" viewBox="0 0 600 336" focusable="false">
          <g class="wf-robot-gaze">
            <g class="wf-robot-eye wf-robot-eye-left" transform="translate(174 147.84)">
              <path class="wf-robot-brow" d="M -29 -70 Q 0 -80 29 -70"/>
              <g class="wf-robot-blink">
                <ellipse class="wf-robot-eye-open" rx="34" ry="50" fill="#171923"/>
                <ellipse class="wf-robot-glint" cx="-10" cy="-18" rx="10" ry="13"/>
                <circle class="wf-robot-glint-small" cx="13" cy="19" r="4"/>
              </g>
              <path class="wf-robot-eye-closed" d="M -29 3 Q 0 -15 29 3"/>
            </g>
            <g class="wf-robot-eye wf-robot-eye-right" transform="translate(426 147.84)">
              <path class="wf-robot-brow" d="M -29 -70 Q 0 -80 29 -70"/>
              <g class="wf-robot-blink">
                <ellipse class="wf-robot-eye-open" rx="34" ry="50" fill="#171923"/>
                <ellipse class="wf-robot-glint" cx="-10" cy="-18" rx="10" ry="13"/>
                <circle class="wf-robot-glint-small" cx="13" cy="19" r="4"/>
              </g>
              <path class="wf-robot-eye-closed" d="M -29 3 Q 0 -15 29 3"/>
            </g>
          </g>
          <path class="wf-robot-mouth" d="${mouthShapes.calm}"/>
          <g class="wf-robot-mouth-open">
            <ellipse class="wf-robot-mouth-cavity" cx="300" cy="258.72" rx="38" ry="39"/>
            <ellipse class="wf-robot-mouth-light" cx="300" cy="270.72" rx="14" ry="14"/>
          </g>
          <g class="wf-robot-thinking">
            <circle cx="283" cy="43.68" r="4"/><circle cx="300" cy="43.68" r="4"/><circle cx="317" cy="43.68" r="4"/>
          </g>
        </svg>
      </div>
      <div class="wf-robot-actions">
        <button type="button" class="wf-robot-button wf-robot-report" aria-describedby="wfRobotStatus" aria-controls="wfRobotReportSheet" aria-expanded="false">
          <svg class="wf-robot-report-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M 7 3 H 15 L 19 7 V 21 H 5 V 3 Z M 14 3 V 8 H 19 M 9 12 H 15 M 9 16 H 15"/></svg>
          <svg class="wf-robot-stop-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>
          <span></span>
        </button>
        <button type="button" class="wf-robot-button wf-robot-speak" aria-describedby="wfRobotStatus" aria-pressed="false">
          <svg class="wf-robot-speak-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M 11 5 6 9 H 3 V 15 H 6 L 11 19 Z M 15 8 A 6 6 0 0 1 15 16 M 18 5 A 10 10 0 0 1 18 19"/></svg>
          <svg class="wf-robot-stop-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>
          <span></span>
        </button>

      </div>`;
    container.append(face);

    const title = face.querySelector('#wfRobotTitle span');
    const status = face.querySelector('.wf-robot-status');
    const speakButton = face.querySelector('.wf-robot-speak');
    const reportButton = face.querySelector('.wf-robot-report');
    const mouth = face.querySelector('.wf-robot-mouth');
    const synth = window.speechSynthesis;
    let locale = language();
    let state = 'ready';
    let recording = null, recordingTask=null;
    let offlineRequest = null;
    let reportRequest = null;
    let reportViewRequest = null;
    let reportViewTimer = null;
    let sessionKind = 'intro';
    let sessionPage = null;
    let startTimer = null;
    let beatTimer = null;
    let expressionTimer = null;
    let expressionStep = 0, spokenClause = "";
    let disposed = false;
    let preferences = {autoExpressions: true, idleMotion: true, speechEnabled: true, speechRate: 1, speechVolume: 1, arabicDialect: 'sy', speechBackend: 'reference', continuousSpeech: false};
    let speakerName = '';
    let lastMotion = {active: false, x: 0, y: 0};
    const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let lookX,lookY;
    let referenceWarmRequested = false;
    let paused = false, pauseReason = '', phase = '', failureReason = '';
    let retainedReport = null;
    let reportPreload = null;

    function language() {
      const lang = (root.lang || 'ar').toLowerCase().split(/[-_]/)[0];
      return Object.prototype.hasOwnProperty.call(messages, lang) ? lang : 'en';
    }

    const approved=()=>window.WFMarkVoice?.identity(locale);
    const approximation=()=>window.WFRobotSettings?.useApproximation?.()===true;
    const scope=(report=false)=>window.WFMarkVoice?.accountScope({report})||null;
    function recordingAvailable(){
      return !!(approved()&&window.WFOfflineVoice?.preparePlayback&&window.WFOfflineVoiceCore?.pcmToWav&&
        window.WFVoiceLoudness?.prepareMarkBuffer&&(window.OfflineAudioContext||window.webkitOfflineAudioContext));
    }
    function voiceManager(){return approximation()?window.WFReferenceVoice:null;}

    function offlineReady() {
      try { const manager = voiceManager(); return preferences.speechBackend !== 'device' && typeof manager?.speak === 'function' && manager.getStatus(locale).ready === true; }
      catch (_) { return false; }
    }

    function voicePackState() {
      if(!approximation())return {state:'unsupported',ready:false,reason:'exact-recording-unavailable',name:'Mark - Natural Conversations'};
      const missing = {state: 'unsupported', reason: preferences.speechBackend === 'reference' ? 'reference-unavailable' : 'browser-unsupported'};
      try { return voiceManager()?.getStatus(locale) || missing; }
      catch (_) { return missing; }
    }

    function reportVoice(state, pack = voicePackState()) {
      reportEvent('wf-robot-report-voice', {state, locale, progress: pack.progress || 0,
        loaded: pack.loaded || 0, total: pack.total || 0, reason: pack.reason || '', voiceName: pack.name || speakerName});
    }

    function active() { return !!recording || !!offlineRequest || !!reportRequest; }

    function robotVisible() {
      return !disposed && !document.hidden && face.isConnected &&
        face.getAttribute('aria-hidden') === 'false' && !!dashboard?.classList.contains('active');
    }

    // Playback belongs to the application, not to the currently visible card.
    let playbackScope=null,lastScope=scope(),lastReportScope=scope(true);
    function visible(){return !disposed&&!!playbackScope&&playbackScope===scope(sessionKind==='report');}
    function identityChanged(){
      const next=scope(),nextReport=scope(true);
      if(next===lastScope&&nextReport===lastReportScope)return;
      lastScope=next;lastReportScope=nextReport;
      cancelReportView();cancelReportPreload();retainedReport=null;
      if(active())finish('stopped',true);
      referenceWarmRequested=false;window.WFReferenceVoice?.clearPrivateSpeech?.();
      playbackScope=null;reportEvent('wf-robot-report-purge',{});
    }

    function setExpression(expression) {
      delete face.dataset.robotMood;
      face.dataset.expression = expression;
      mouth.setAttribute('d', mouthShapes[expression]);
    }

    function automaticExpression(expression) {
      setExpression(preferences.autoExpressions ? expression : 'calm');
    }

    function applyPreferences() {
      const stored = window.WFRobotSettings?.getPreferences?.() ||
        (typeof S === 'object' ? S.settings?.robot : null) || {};
      const previous = preferences;
      const bounded = (value, min, max, fallback) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
      preferences = {autoExpressions: stored.autoExpressions !== false, idleMotion: stored.idleMotion !== false,
        speechEnabled: stored.speechEnabled !== false, speechRate: bounded(stored.speechRate, .75, 1.25, 1), speechVolume: bounded(stored.speechVolume, 0, 1, 1),
        arabicDialect: 'sy', speechBackend: approximation()?'reference':'exact', continuousSpeech: false};
      if(previous.speechBackend!==preferences.speechBackend){
        cancelReportPreload();
        if(retainedReport)reportVoice(approximation()&&offlineReady()?'ready':voicePackState().state==='unsupported'?'unsupported':'missing');
      }
      if (active() && ['speechEnabled', 'speechVolume', 'arabicDialect', 'speechBackend', 'continuousSpeech'].some(key => previous[key] !== preferences[key])) finish('stopped', true);
      if (active() && previous.speechRate !== preferences.speechRate) {
        const nextRate = preferences.speechRate;
        preferences = {...preferences, speechRate: previous.speechRate};
        setSpeechRate(nextRate);
      }
      face.dataset.idleMotion = String(preferences.idleMotion);
      if (!preferences.autoExpressions) {
        clearTimeout(expressionTimer);
        expressionTimer = null;
        setExpression('calm');
      }
      render();
      warmReferenceVoice();
    }

    function warmReferenceVoice() {
      const manager = window.WFReferenceVoice;
      const selected = !disposed && approximation() && scope() &&
        preferences.speechEnabled && preferences.speechVolume > 0;
      if (!selected) {
        if (active()) return;
        const previouslyWarm=referenceWarmRequested;referenceWarmRequested=false;
        try { if(manager&&previouslyWarm)manager.release?.(); } catch (_) {}
        return;
      }
      if (document.hidden) return;
      if (referenceWarmRequested || typeof manager?.prepare !== 'function' || !manager.getStatus(locale).ready) return;
      referenceWarmRequested = true;
      // Preparation reads the already installed pack only. It never speaks or downloads.
      try { Promise.resolve(manager.prepare(locale)).catch(() => {}); } catch (_) {}
    }

    function applyMotion(event) {
      const visible=robotVisible()&&!reduceMotion?.matches&&root.dataset.wfMotion!=='reduced';
      if(!visible)lastMotion={active:false,x:0,y:0};
      else if(event?.detail)lastMotion=event.detail;
      const tracking = lastMotion.active === true && visible;
      if(face.dataset.tracking!==String(tracking))face.dataset.tracking=String(tracking);
      const bound = value => Math.max(-1, Math.min(1, Number(value) || 0));
      const x=tracking?bound(lastMotion.x)*22:0,y=tracking?bound(lastMotion.y)*12:0;
      if(lookX!==x){lookX=x;face.style?.setProperty('--wf-robot-look-x',`${x}px`);}
      if(lookY!==y){lookY=y;face.style?.setProperty('--wf-robot-look-y',`${y}px`);}
    }

    function reportEvent(type, detail) {
      window.dispatchEvent(new CustomEvent(type, {detail}));
    }

    function reportPlayback(playbackState, reason) {
      if (sessionKind === 'report') reportEvent('wf-robot-report-playback', {state: playbackState, ...(reason ? {reason} : {})});
    }

    function render() {
      const copy = messages[locale];
      const business=window.WFWorkspaceUI && window.WFBusinessRoutes;
      title.textContent = business && window.WFBusinessApp ? business.name(window.WFBusinessApp) : copy.title;
      const statusKey=state==='ready'&&!recordingAvailable()&&!offlineReady()?'unavailable':state;
      status.textContent = reportViewRequest ? copy.reportLoading :
        business && state==='ready' ? business.summaryName() : speechMessage(statusKey);
      status.title = status.textContent;
      const introActive = active() && sessionKind === 'intro';
      const reportActive = active() && sessionKind === 'report';
      const cardSpeechActive = introActive || reportActive;
      speakButton.querySelector('span').textContent = copy[cardSpeechActive ? 'stop' : 'speak'];
      speakButton.setAttribute('aria-label', copy[cardSpeechActive ? 'stop' : 'speak']);
      speakButton.title = copy[cardSpeechActive ? 'stop' : 'speak'];
      speakButton.setAttribute('aria-pressed', String(cardSpeechActive));
      speakButton.disabled = !active() && (!speechAllowed() || (!recordingAvailable() && !offlineReady()));
      if (reportButton) {
        const reportOpen = window.WFRobotReport?.isOpen?.() === true;
        const reportLabel = reportOpen ? copy.collapseReport : window.WFRobotReport?.isMinimized?.() ? speechCopy.openReport[Math.max(0, speechLanguages.indexOf(locale))] : copy.report;
        reportButton.querySelector('span').textContent = reportLabel;
        reportButton.setAttribute('aria-label', reportLabel);
        reportButton.setAttribute('aria-expanded', String(reportOpen));
        reportButton.title = reportLabel;
        reportButton.disabled = !!reportViewRequest;
      }
      face.dataset.voiceActive = String(active());
      face.dataset.voiceKind = sessionKind;
      window.dispatchEvent(new CustomEvent('wf-program-speech-state', {detail: speechState()}));
    }

    function speechAllowed() { return preferences.speechEnabled && preferences.speechVolume > 0; }
    function speechMessage(statusKey) {
      let key;
      if(!approximation()&&['reportUnavailable','unavailable','unsupported'].includes(statusKey))return [
        'يتوفر هذا النص مكتوبًا. لا يوجد تسجيل مطابق بصوت مارك الأصلي.','This text is available to read. A matching original Mark recording is unavailable.',
        'Metin okunabilir. Eşleşen özgün Mark kaydı mevcut değil.','Le texte reste disponible. Aucun enregistrement original de Mark ne correspond à ce texte.',
        'Текст доступен для чтения. Соответствующей оригинальной записи Марка нет.'][Math.max(0,speechLanguages.indexOf(locale))];
      if(statusKey==='failed'&&recordingAvailable()&&['intro','preview'].includes(sessionKind))return messages[locale].failed;
      if (statusKey === 'paused') key = pauseReason === 'background' ? 'background' : 'paused';
      else if (statusKey === 'preparing') key = ({'audio-unlock': 'unlocking', 'audio-resume': 'unlocking', loading: 'loading', initializing: 'initializing', ready: 'generating', generating: 'generating', streaming: 'streaming'})[phase] || 'generating';
      else if (statusKey === 'failed') key = failureReason === 'playback-blocked' ? 'blocked' : failureReason === 'playback-interrupted' ? 'interrupted' : /worker-startup|engine-load/.test(failureReason) ? 'workerFailed' : /timeout/.test(failureReason) ? 'timeout' : /gpu-device-lost|gpu-operation-failed|webgpu/.test(failureReason) ? 'deviceLost' : /pack-not-installed|integrity-failed/.test(failureReason) ? 'packMissing' : 'engineFailed';
      return key ? speechCopy[key][Math.max(0, speechLanguages.indexOf(locale))] : messages[locale][statusKey] || messages[locale].ready;
    }
    function speechState() { return {state: !preferences.speechEnabled ? 'disabled' : preferences.speechVolume === 0 ? 'muted' : state, active: active(), paused, canPause: !!recording || typeof offlineRequest?.handle?.pause === 'function', rate: preferences.speechRate, kind: sessionKind, phase, reason: paused ? pauseReason : failureReason, message: speechMessage(state), locale, voiceName: speakerName}; }

    function setSpeechRate(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || disposed) return false;
      const next = Math.max(.75, Math.min(1.25, value));
      try {
        if (recording) { recording.preservesPitch = true; recording.playbackRate = next; }
        else if (offlineRequest?.handle) {
          if (typeof offlineRequest.handle.setRate !== 'function' || offlineRequest.handle.setRate(next) === false) return false;
        }
      } catch (_) { return false; }
      preferences = {...preferences, speechRate: next};
      render(); return true;
    }

    function markPaused(reason = 'user') {
      if (!active()) return;
      paused = true; pauseReason = reason; state = 'paused'; phase = '';
      clearTimeout(startTimer); startTimer = null;
      clearTimeout(expressionTimer); expressionTimer = null;
      face.dataset.speaking = 'false'; face.dataset.speechBeat = 'false';
      automaticExpression('calm'); render(); reportPlayback('paused', speechMessage('paused'));
    }

    function pauseSpeech() {
      if (!active() || paused) return false;
      const target = recording || offlineRequest?.handle;
      if (typeof target?.pause !== 'function') return false;
      markPaused('user');
      try { target.pause(); return true; }
      catch (problem) { finish('failed', true, problem); return false; }
    }

    function resumeSpeech() {
      if (!active() || !paused)return Promise.resolve(false);
      if(!visible()){identityChanged();if(active())finish('stopped',true);return Promise.resolve(false);}
      const request = recording, handle = offlineRequest?.handle;
      paused = false; pauseReason = ''; state = 'preparing'; phase = 'audio-resume';
      render(); reportPlayback('preparing', speechMessage('preparing'));
      let result;
      try {
        // Keep resume/play in this gesture, including a lock-screen media action.
        if(request&&recordingTask&&!recordingTask.ready){
          // The gesture already unlocked this element. Completion will use its latest rate and pause state.
          return recordingTask.prepared.then(()=>recording===request&&visible()&&!paused);
        }
        if (request) {
          result = request.play();
          clearTimeout(startTimer);
          startTimer = setTimeout(() => { if (recording === request && state === 'preparing' && !paused) finish('failed', true, {code: 'playback-blocked'}); }, 8000);
        } else if (typeof handle?.resume === 'function') result = handle.resume();
        else { markPaused('user'); return Promise.resolve(false); }
      } catch (problem) { finish('failed', true, problem); return Promise.resolve(false); }
      return Promise.resolve(result).then(() => {
        if(!visible()){identityChanged();return false;}
        return !!((request&&recording===request)||(handle&&offlineRequest?.handle===handle));
      }, problem => {
        if ((request && recording === request) || (handle && offlineRequest?.handle === handle)) finish('failed', true, problem);
        return false;
      });
    }

    function announceActivity(active) {
      face.dispatchEvent(new CustomEvent('wf-robot-speaking', {bubbles: true, detail: {active}}));
    }

    function releaseRecording(request) {
      request.onplaying = request.onwaiting = request.onpause = request.onended = request.onerror = null;
      const task=recordingTask;recordingTask=null;
      task?.controller.abort();try{task?.lease.dispose();}catch(_){}
      if(task?.url)URL.revokeObjectURL(task.url);
    }

    function finish(nextState = 'ready', cancel = false, problem) {
      const wasActive = active();
      const oldRecording = recording;
      const oldOffline = offlineRequest;
      const oldReport = reportRequest;
      // Invalidate callbacks before cancel() because some engines dispatch synchronously.
      spokenClause='';
      recording = null;
      offlineRequest = null;
      reportRequest = null;
      clearTimeout(startTimer);
      startTimer = null;
      clearTimeout(beatTimer);
      beatTimer = null;
      clearTimeout(expressionTimer);
      expressionTimer = null;
      face.dataset.speaking = 'false';
      face.dataset.speechBeat = 'false';
      state = nextState;
      paused = false; pauseReason = ''; phase = '';
      failureReason = nextState === 'failed' ? String(problem?.code || problem?.message || 'engine-failed') : '';
      setExpression('calm');
      if (oldRecording) releaseRecording(oldRecording);
      oldOffline?.handle?.cancel();
      oldReport?.controller?.abort();
      oldReport?.playback?.dispose();
      cancelReportPreload();
      render();
      if (wasActive) announceActivity(false);
      if (wasActive) {
        const playbackState = nextState === 'failed' ? 'failed' :
          ['reportUnavailable', 'reportEmpty'].includes(nextState) ? 'unavailable' :
          cancel || nextState === 'stopped' ? 'stopped' : 'finished';
        reportPlayback(playbackState, ['unavailable', 'failed'].includes(playbackState) ? speechMessage(nextState) : '');
      }
    }

    function refreshVoices() {
      if (disposed) return;
      const available = offlineReady() || ((sessionKind === 'intro' || sessionKind === 'preview') && recordingAvailable());
      if (!active() && available && ['unavailable', 'reportUnavailable'].includes(state)) state = 'ready';
      render();
    }

    function refreshOfflineStatus(event) {
      const selectedEvent = preferences.speechBackend === 'reference' ? 'wf-reference-voice-change' : 'wf-offline-voice-change';
      if (!approximation() || event?.type && event.type !== selectedEvent) return;
      refreshVoices();
      warmReferenceVoice();
      if (sessionKind !== 'report' || (preferences.speechBackend !== 'reference' && event?.detail?.locale !== locale)) return;
      const pack = voicePackState();
      const state = pack.ready ? 'ready' : pack.state === 'downloading' ? 'downloading' :
        pack.state === 'error' ? 'error' : pack.state === 'unsupported' ? 'unsupported' : 'missing';
      reportVoice(state, pack);
    }

    function speakExpression(line,phase){
      if(!preferences.autoExpressions)return;
      const engine=window.WFRobotExpression;
      if(engine)engine.apply(face,engine.analyze(line,'',phase));
    }
    function beginTalking(line = approved()?.text||'') {
      if (paused || disposed) return;
      phase = ''; failureReason = '';
      clearTimeout(startTimer);
      startTimer = null;
      state = 'speaking';
      face.dataset.speaking = 'true';
      expressionStep = 0;
      automaticExpression('happy');
      clearTimeout(expressionTimer);
      spokenClause=line;
      speakExpression(spokenClause,0);
      const nextExpression = () => {
        if (!active() || state !== 'speaking') return;
        if (!preferences.autoExpressions || root.dataset.wfMotion === 'reduced' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        speakExpression(spokenClause,++expressionStep % 3);
        expressionTimer = setTimeout(nextExpression, 3200);
      };
      expressionTimer = setTimeout(nextExpression, 3200);
      render();
      if (active() && !paused && state === 'speaking') reportPlayback('speaking');
    }

    function playRecording(clip) {
      let lease;
      try {
        // Prime this element in the trusted gesture before verification and processing.
        lease = window.WFOfflineVoice.preparePlayback({streaming: false});
      } catch {
        state = 'failed';
        render();
        return;
      }
      const request = lease.audio;
      const controller = new AbortController();
      const task = {lease, controller, url: null, ready: false, prepared: null};
      recording = request;
      recordingTask = task;
      request.volume = preferences.speechVolume;
      request.playbackRate = preferences.speechRate;
      request.preservesPitch = true;
      speakerName = window.WFMarkVoice.voice;
      state = 'preparing'; paused = false; pauseReason = ''; phase = 'loading'; failureReason = '';

      function valid() {
        if (recording !== request || controller.signal.aborted) return false;
        if (visible() && speechAllowed()) return true;
        finish('stopped', true);
        return false;
      }
      function failed() { if (recording === request) finish('failed', true); }
      function waiting() {
        if (!valid() || paused) return;
        face.dataset.speaking = 'false';
        state = 'preparing';
        clearTimeout(expressionTimer); expressionTimer = null;
        automaticExpression('thinking');
        render();
        if (!valid() || paused) return;
        clearTimeout(startTimer);
        startTimer = setTimeout(() => {
          if (recording === request && state === 'preparing' && !paused) failed();
        }, 8000);
      }
      async function prepareClip() {
        try {
          if (!valid()) return;
          const [bytes] = await Promise.all([window.WFMarkVoice.audioBytes(clip, controller.signal), lease.unlock]);
          if (!valid()) return;
          // The original mono identity masters are 44.1 kHz on every output device.
          const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          const decoded = await new Offline(1, 1, 44100).decodeAudioData(bytes);
          if (!valid()) return;
          const buffer = await window.WFVoiceLoudness.prepareMarkBuffer(decoded, {signal: controller.signal});
          if (!valid()) return;
          // A native media element adjusts tempo while preserving pitch at the selected speed.
          const wav = window.WFOfflineVoiceCore.pcmToWav(buffer.getChannelData(0), buffer.sampleRate);
          task.url = URL.createObjectURL(new Blob([wav], {type: 'audio/wav'}));
          request.onplaying = () => {
            if (!valid()) return;
            if (paused) { request.pause(); return; }
            beginTalking();
          };
          request.onwaiting = waiting;
          request.onpause = () => { if (recording === request && !paused) markPaused('background'); };
          request.onended = () => { if (recording === request) finish(); };
          request.onerror = failed;
          request.src = task.url;
          request.volume = preferences.speechVolume;
          request.preservesPitch = true;
          request.playbackRate = preferences.speechRate;
          task.ready = true;
          clearTimeout(startTimer); startTimer = null;
          if (!paused) {
            waiting();
            if (valid() && !paused) await request.play();
          }
        } catch { failed(); }
      }
      // Synchronous UI listeners may pause, resume, or cancel before processing begins.
      task.prepared = Promise.resolve().then(prepareClip);
      startTimer = setTimeout(failed, 15000);
      automaticExpression('thinking');
      render();
      if (recording === request) announceActivity(true);
    }

    function toggleSpeech(event) {
      event.stopPropagation();
      if (!event.isTrusted) return;
      identityChanged();
      if (active()) { finish('stopped', true); return; }
      playbackScope=scope();if(!playbackScope||!speechAllowed())return;
      // A new dashboard action must not inherit a finished Settings session.
      if(!robotVisible())return;
      refreshVoices();
      // Do not interrupt speech owned by another part of the page.
      if (synth?.speaking || synth?.pending || synth?.paused) { state = 'busy'; render(); return; }
      sessionKind = 'intro';
      // Prime native playback synchronously in the trusted click.
      if(recordingAvailable()){playRecording(approved());return; }
      state='unavailable';render();
    }

    function speakOffline(text, alreadyActive = false, chunks, playback) {
      const request = {handle: null, started: false};
      const manager = voiceManager();
      speakerName = voicePackState().name || manager?.list?.().find(item => item.locale === locale || item.locales?.includes(locale))?.name ||
        (preferences.speechBackend === 'reference' ? 'Mark · local reference' : 'Local · ' + locale);
      offlineRequest = request;
      state = 'preparing'; paused = false; pauseReason = ''; phase = ''; failureReason = '';
      automaticExpression('thinking');
      render();
      if (offlineRequest !== request) return;
      if (!alreadyActive) announceActivity(true);
      const resetPreparationTimer = () => {
        clearTimeout(startTimer);
        startTimer = setTimeout(() => {
          if (offlineRequest === request && state === 'preparing' && !paused) finish('failed', true, {code: 'speech-timeout'});
        }, 95000);
      };
      resetPreparationTimer();
      if (sessionKind === 'report') reportVoice('ready');
      try {
        request.handle = manager.speak({text, locale, chunks, playback,
          rate: preferences.speechRate, volume: preferences.speechVolume,
          continuous: false, dialect: 'sy',
          onProgress(progress) {
            if (offlineRequest !== request || paused) return;
            if(!visible()){finish('stopped',true);return;}
            if (progress.phase) phase = progress.phase;
            if (!request.started || state === 'preparing') { resetPreparationTimer(); render(); reportPlayback('preparing', speechMessage('preparing')); }
            if (sessionKind === 'report') reportEvent('wf-robot-report-preparation', {completed: progress.completed, total: progress.total});
          },
          onStart() {
            if (offlineRequest !== request || paused) return;
            if(!visible()){finish('stopped',true);return;}
            if (!visible()) { finish('ready', true); return; }
            request.started = true;
            beginTalking(chunks?.[0]?.text||text);
          },
          onPause(detail) { if (offlineRequest === request) markPaused(detail?.reason || 'user'); },
          onResume() { if (offlineRequest === request) { if(!visible()){finish('stopped',true);return;} paused = false; pauseReason = ''; state = 'preparing'; phase = 'audio-resume'; resetPreparationTimer(); render(); reportPlayback('preparing', speechMessage('preparing')); } },
          onWaiting() {
            if (offlineRequest !== request || paused) return;
            if(!visible()){finish('stopped',true);return;}
            face.dataset.speaking = 'false';
            state = 'preparing';
            clearTimeout(expressionTimer); expressionTimer = null;
            resetPreparationTimer();
            automaticExpression('thinking'); render(); reportPlayback('preparing');
          },
          onBoundary(boundary) {
            if (offlineRequest !== request || paused) return;
            if(!visible()){finish('stopped',true);return;}
            const charIndex = Math.max(0, Math.min(text.length, Number(boundary?.charIndex) || 0));
            const charLength = Math.max(0, Math.min(text.length - charIndex, Number(boundary?.charLength) || 0));
            spokenClause=text.slice(charIndex,charIndex+charLength);
            const phase=charIndex===0?0:charIndex+charLength>=text.length?2:1;
            expressionStep=phase;speakExpression(spokenClause,phase);
            if(sessionKind==='report')reportEvent('wf-robot-report-boundary', {charIndex, charLength});
          },
          onEnd() { if (offlineRequest === request) finish(); },
          onError(problem) {
            if (offlineRequest === request) finish('failed', true, problem);
          },
        });
        // The manager has synchronously adopted any exact matching silent
        // preload. Its playback handle now owns cancellation and the queue.
        reportPreload = null;
        if (offlineRequest !== request) request.handle?.cancel();
        else { request.handle?.setRate?.(preferences.speechRate); render(); }
      } catch (problem) {
        if (offlineRequest === request) finish('failed', true, problem);
      }
    }

    function cancelReportView() {
      reportViewRequest = null;
      clearTimeout(reportViewTimer); reportViewTimer = null;
    }

    function reportChunks(snapshot) {
      if (locale !== 'ar' && locale !== 'tr') return undefined;
      const adapter = locale === 'ar' ? window.WFArabicReportSpeech : window.WFTurkishReportSpeech;
      const chunks = adapter.prepare(snapshot, locale === 'ar' ? {dialect:'sy'} : undefined);
      if (!Array.isArray(chunks) || !chunks.length) throw new Error('unsupported-report');
      return chunks;
    }

    function cancelReportPreload() {
      const previous = reportPreload; reportPreload = null;
      try { previous?.handle?.cancel?.(); } catch (_) { /* A completed or adopted preload has no separate owner. */ }
    }

    function warmReport(detail) {
      if (!detail?.scope || detail.scope!==scope(true) || !detail.unplayed || detail.locale !== locale || !detail.snapshot?.narration?.trim() ||
          !speechAllowed() || !offlineReady() || active() || reportPreload?.report === detail || typeof voiceManager()?.preload !== 'function') return;
      cancelReportPreload();
      try {
        const handle = voiceManager().preload({text:detail.snapshot.narration.trim(),locale,chunks:detail.chunks,dialect:'sy'});
        reportPreload = {report:detail,handle};
        handle?.promise?.catch(() => {});
      } catch (_) { /* Preparation is optional; an explicit Read still reports real playback errors. */ }
    }

    function reportVisibility(event) {
      if (event.detail?.open) warmReport(retainedReport);
      else cancelReportPreload();
      render();
    }

    async function openReport(event) {
      event.stopPropagation();
      identityChanged();const reportScope=scope(true);
      if (event.isTrusted !== true || !robotVisible() || !reportScope) return;
      const reader = window.WFRobotReport;
      if (reader?.isOpen?.()) { reader.minimize?.(); return; }
      if (reader?.isMinimized?.() && reader.show()) return;
      if (active() && sessionKind === 'report' && retainedReport?.locale === locale) {
        reportEvent('wf-robot-report-open', retainedReport); return;
      }
      if (reportViewRequest) return;
      const token = {locale,scope:reportScope}; reportViewRequest = token; render();
      const publish = snapshot => {
        if (reportViewRequest !== token) return;
        cancelReportView();
        if (!robotVisible() || locale !== token.locale || token.scope!==scope(true)) { render(); return; }
        cancelReportPreload();
        retainedReport = {snapshot: snapshot || {narration:'',unavailableReason:messages[locale].reportEmpty}, locale, scope:token.scope, unplayed:true};
        let validSpeech = true;
        if (retainedReport.snapshot.narration?.trim()) {
          try { retainedReport.chunks = reportChunks(retainedReport.snapshot); }
          catch (_) { validSpeech = false; retainedReport.unplayed = false; }
        }
        // Viewing never unlocks, downloads or starts audio. An installed voice
        // may silently prepare its first phrase for the explicit Read button.
        reportEvent('wf-robot-report-playback', {state:'ready'});
        reportEvent('wf-robot-report-open', retainedReport);
        const pack = voicePackState();
        if(!approximation())reportVoice('unsupported',pack);
        else if (!validSpeech) reportVoice('unsupported', {...pack,reason:'report-text-unsupported'});
        else {
          reportVoice(offlineReady() ? 'ready' : pack.state === 'downloading' ? 'downloading' : pack.state === 'unsupported' || !voiceManager()?.download ? 'unsupported' : 'missing', pack);
          warmReport(retainedReport);
        }
        render();
      };
      reportViewTimer = setTimeout(() => publish(null), 8000);
      let snapshot;
      try { snapshot = await window.wfBusinessOverviewSnapshot?.({locale:token.locale}); } catch (_) { /* The written view remains available when data fails. */ }
      publish(snapshot);
    }

    async function toggleReport(event) {
      event.stopPropagation();
      identityChanged();const reportScope=scope(true);
      if(event.control!==true||!reportScope)return;
      cancelReportView();
      if (active()) { if (sessionKind === 'report') finish('stopped', true); return; }
      if (!speechAllowed()) return;
      if (!robotVisible() && event.control !== true) return;
      refreshVoices();
      playbackScope=reportScope;
      if(!approximation()){reportVoice('unsupported',voicePackState());return;}
      const retained = retainedReport?.scope===reportScope && retainedReport.locale === locale && retainedReport.unplayed ? retainedReport : null;
      const token = {controller: null, playback: null};
      // Prime audio in the click itself, before reading records or downloading a pack.
      try { token.playback = voiceManager()?.preparePlayback?.(); } catch (_) {}
      reportRequest = token;
      sessionKind = 'report';
      speakerName = '';
      state = 'preparing'; paused = false; pauseReason = ''; phase = ''; failureReason = '';
      automaticExpression('thinking');
      render();
      if (reportRequest !== token) return;
      announceActivity(true);
      reportPlayback('preparing');
      startTimer = setTimeout(() => {
        if (reportRequest === token) finish('reportEmpty');
      }, 8000);
      let snapshot;
      try { snapshot = retained ? retained.snapshot : await window.wfBusinessOverviewSnapshot?.({locale}); } catch (_) { /* A failed report never starts speech. */ }
      if (reportRequest !== token) return;
      if (!visible()) { finish('ready', true); return; }
      retainedReport = retained || {snapshot: snapshot || {narration: '', unavailableReason: messages[locale].reportEmpty}, locale,scope:reportScope};
      retainedReport.unplayed = false;
      if (!retained) reportEvent('wf-robot-report-open', {...retainedReport, reveal:false});
      if (reportRequest !== token) return;
      const narration = typeof snapshot?.narration === 'string' ? snapshot.narration.trim() : '';
      if (!narration) { finish('reportEmpty'); return; }
      if (!offlineReady()) {
        clearTimeout(startTimer); startTimer = null;
        const pack = voicePackState();
        if (pack.state === 'unsupported' || typeof voiceManager()?.download !== 'function') {
          reportVoice('unsupported', pack); finish('reportUnavailable'); return;
        }
        if (!event.install) { reportVoice(pack.state === 'downloading' ? 'downloading' : 'missing', pack); finish('reportUnavailable'); return; }
        token.controller = new AbortController();
        reportVoice('downloading', pack);
        try {
          await voiceManager().download(locale, {signal: token.controller.signal,
            onProgress(value) { if (reportRequest === token) reportVoice('downloading', value); }});
        } catch (problem) {
          if (reportRequest !== token) return;
          reportVoice(problem?.name === 'AbortError' ? 'missing' : 'error', voicePackState());
          finish('reportUnavailable'); return;
        }
        if (reportRequest !== token) return;
        if (!visible()) { finish('ready', true); return; }
      }
      if (synth?.speaking || synth?.pending || synth?.paused) { finish('failed'); return; }
      let chunks;
      try { chunks = retained ? retained.chunks : reportChunks(snapshot); }
      catch (_) {
        // Unknown or incomplete report text must never be guessed by a speech template.
        reportVoice('unsupported', {...voicePackState(), reason: 'report-text-unsupported'}); finish('reportEmpty'); return;
      }
      clearTimeout(startTimer);
      startTimer = null;
      reportRequest = null;
      reportVoice('ready');
      if (offlineReady()) speakOffline(narration, true, chunks, token.playback);
      else { token.playback?.dispose(); reportVoice('unsupported', voicePackState()); finish('reportUnavailable'); }
    }

    function reportControl(event) {
      if (event.detail?.action === 'stop' || event.detail?.action === 'cancel-download') {
        if (active() && sessionKind === 'report') finish('stopped', true);
        if (event.detail?.action === 'cancel-download') { voiceManager()?.cancelDownload?.(locale); reportVoice('missing'); }
      } else if (event.detail?.action === 'replay' || event.detail?.action === 'install') {
        if (active()) finish('stopped', true);
        toggleReport({stopPropagation() {}, control: true, install: event.detail.action === 'install'});
      }
    }

    // All user-requested text shares this owner, so recordings, reports and text
    // selection cannot overlap. No microphone or network synthesis is involved.
    function speakProgram({text, event, locale: requestedLocale, kind, rate} = {}) {
      identityChanged();
      if (event?.isTrusted !== true || disposed || document.hidden || !speechAllowed()) return false;
      if (typeof text !== 'string' || !text.trim() || text.length > 16000) return false;
      if (requestedLocale && String(requestedLocale).toLowerCase().split(/[-_]/)[0] !== locale) return false;
      if (active()) finish('stopped', true);
      playbackScope=scope();if(!playbackScope)return false;
      sessionKind = kind === 'preview' ? 'preview' : 'program';
      if (typeof rate === 'number') setSpeechRate(rate);
      sessionPage = document.querySelector('.page.active');
      refreshVoices();
      if (synth?.speaking || synth?.pending || synth?.paused) { state = 'busy'; render(); return false; }
      text = text.trim();
      if(text===approved()?.text&&recordingAvailable()){playRecording(approved());return true;}
      if (offlineReady()) {
        let playback;
        try { playback = voiceManager()?.preparePlayback?.(); } catch (_) {}
        speakOffline(text, false, undefined, playback); return true;
      }
      speakerName = ''; state = 'unavailable'; render(); return false;
    }

    function previewGreeting({event, rate} = {}) {
      identityChanged();
      if (event?.isTrusted !== true || disposed || document.hidden || !speechAllowed()) return false;
      if (active()) finish('stopped', true);
      playbackScope=scope();if(!playbackScope)return false;
      sessionKind = 'preview';
      if (typeof rate === 'number') setSpeechRate(rate);
      sessionPage = document.querySelector('.page.active');
      refreshVoices();
      if (synth?.speaking || synth?.pending || synth?.paused) { state = 'busy'; render(); return false; }
      if(recordingAvailable()){playRecording(approved());return true; }
      state = 'unavailable'; render(); return false;
    }

    const programSpeech = Object.freeze({speak: speakProgram, preview: previewGreeting, pause: pauseSpeech, resume: resumeSpeech, setRate: setSpeechRate,
      stop() { if (active()) finish('stopped', true); }, getState: speechState});
    window.WFProgramSpeech = programSpeech;
    function changedRoute() { if (!robotVisible()) { cancelReportView(); cancelReportPreload(); render(); } applyMotion(); }

    function checkVisibility() {
      if (!robotVisible()) {
        const wasLoading = !!reportViewRequest;
        cancelReportView(); cancelReportPreload();
        if (wasLoading) render();
      }
      applyMotion();
      warmReferenceVoice();
    }

    function syncLanguage() {
      const next = language();
      if (next === locale) return;
      retainedReport=null;reportEvent('wf-robot-report-purge',{});
      cancelReportView();
      cancelReportPreload();
      if (active()) finish('ready', true);
      locale = next;
      state = 'ready';
      refreshVoices();
    }

    function handlePageHide(event) {
      cancelReportView();
      cancelReportPreload();
      if (active()) finish('ready', true);
      if (!event.persisted) destroy();
    }

    function destroy() {
      if (disposed) return;
      cancelReportView();
      cancelReportPreload();
      if (active()) finish('ready', true);
      disposed = true;
      warmReferenceVoice();
      visibilityObserver.disconnect();
      pageObserver.disconnect();
      languageObserver.disconnect();accountObserver.disconnect();
      motionObserver.disconnect();reduceMotion?.removeEventListener?.('change',applyMotion);
      window.removeEventListener('wf-account-access-change',identityChanged);window.removeEventListener('wf-cloud-session-change',identityChanged);
      speakButton.removeEventListener('click', toggleSpeech);
      reportButton?.removeEventListener('click', openReport);
      document.removeEventListener('visibilitychange', checkVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('hashchange', changedRoute);
      window.removeEventListener('wf-robot-preferences', applyPreferences);
      window.removeEventListener('wf-robot-motion', applyMotion);
      window.removeEventListener('wf-robot-report-control', reportControl);
      window.removeEventListener('wf-robot-report-visibility', reportVisibility);
      window.removeEventListener('wf-offline-voice-change', refreshOfflineStatus);
      window.removeEventListener('wf-reference-voice-change', refreshOfflineStatus);
      if (window.WFProgramSpeech === programSpeech) delete window.WFProgramSpeech;
    }

    const accountObserver=new MutationObserver(identityChanged);accountObserver.observe(root,{attributes:true,attributeFilter:['data-wf-account-state']});
    window.addEventListener('wf-account-access-change',identityChanged);window.addEventListener('wf-cloud-session-change',identityChanged);
    const visibilityObserver = new MutationObserver(checkVisibility);
    visibilityObserver.observe(face, {attributes: true, attributeFilter: ['aria-hidden']});
    if (dashboard) visibilityObserver.observe(dashboard, {attributes: true, attributeFilter: ['class']});
    // showPage uses history.pushState, which does not dispatch hashchange.
    // Observe actual page activation without altering the existing router.
    const pageObserver = new MutationObserver(records => {
      if (records.some(record => record.target.classList?.contains('page'))) checkVisibility();
    });
    pageObserver.observe(document.getElementById('mainContent') || root, {attributes: true, subtree: true, attributeFilter: ['class']});
    const languageObserver = new MutationObserver(syncLanguage);
    languageObserver.observe(root, {attributes: true, attributeFilter: ['lang']});
    const motionObserver=new MutationObserver(applyMotion);
    motionObserver.observe(root,{attributes:true,attributeFilter:['data-wf-motion']});
    reduceMotion?.addEventListener?.('change',applyMotion);
    speakButton.addEventListener('click', toggleSpeech);
    reportButton?.addEventListener('click', openReport);
    document.addEventListener('visibilitychange', checkVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('hashchange', changedRoute);
    window.addEventListener('wf-robot-preferences', applyPreferences);
    window.addEventListener('wf-robot-motion', applyMotion);
    window.addEventListener('wf-robot-report-control', reportControl);
    window.addEventListener('wf-robot-report-visibility', reportVisibility);
    window.addEventListener('wf-offline-voice-change', refreshOfflineStatus);
    window.addEventListener('wf-reference-voice-change', refreshOfflineStatus);
    applyPreferences();
    refreshVoices();
    window.dispatchEvent(new CustomEvent('wf-robot-ready'));
    return {element: face, destroy};
  }

  // Runs synchronously in this deferred script so the carousel discovers all five faces.
  mountRobotFace(track);
})();
