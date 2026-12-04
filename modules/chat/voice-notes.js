/* Private audio from the current room, and local recording review. */
(function (root) {
  'use strict';
  if (root.WFChatVoiceNotes) return;

  const words = {
    note: ['Voice note', 'رسالة صوتية', 'Sesli mesaj', 'Message vocal', 'Голосовое сообщение'],
    draft: ['Voice draft', 'مسودة صوتية', 'Sesli taslak', 'Brouillon vocal', 'Черновик записи'],
    play: ['Play voice note', 'تشغيل الرسالة الصوتية', 'Sesli mesajı oynat', 'Lire le message vocal', 'Воспроизвести сообщение'],
    pause: ['Pause voice note', 'إيقاف الرسالة مؤقتاً', 'Sesli mesajı duraklat', 'Mettre le message en pause', 'Приостановить сообщение'],
    cancelLoad: ['Cancel loading', 'إلغاء التحميل', 'Yüklemeyi iptal et', 'Annuler le chargement', 'Отменить загрузку'],
    loading: ['Loading…', 'جارٍ التحميل…', 'Yükleniyor…', 'Chargement…', 'Загрузка…'],
    retry: ['Retry voice note', 'إعادة محاولة التشغيل', 'Sesli mesajı yeniden dene', 'Réessayer la lecture', 'Повторить воспроизведение'],
    failed: ['Couldn’t play audio', 'تعذّر تشغيل الصوت', 'Ses oynatılamadı', 'Lecture impossible', 'Не удалось воспроизвести'],
    unavailable: ['Audio unavailable', 'الصوت غير متاح', 'Ses kullanılamıyor', 'Audio indisponible', 'Аудио недоступно'],
    expired: ['Voice note expired', 'انتهت صلاحية الرسالة الصوتية', 'Sesli mesajın süresi doldu', 'Message vocal expiré', 'Срок сообщения истёк'],
    ready: ['Tap play to listen', 'اضغط للتشغيل', 'Dinlemek için oynata dokunun', 'Appuyez pour écouter', 'Нажмите для прослушивания'],
    seek: ['Playback position', 'موضع التشغيل', 'Oynatma konumu', 'Position de lecture', 'Позиция воспроизведения'],
    speed: ['Playback speed', 'سرعة التشغيل', 'Oynatma hızı', 'Vitesse de lecture', 'Скорость воспроизведения'],
    controls: ['Listening tools', 'أدوات الاستماع', 'Dinleme araçları', 'Outils d’écoute', 'Параметры прослушивания'],
    rewind: ['Back 5 seconds', 'ارجع ٥ ثوانٍ', '5 saniye geri', 'Reculer de 5 secondes', 'Назад на 5 секунд'],
    skip: ['Forward 5 seconds', 'تقدّم ٥ ثوانٍ', '5 saniye ileri', 'Avancer de 5 secondes', 'Вперёд на 5 секунд'],
    restart: ['Go to beginning', 'اذهب إلى البداية', 'Başa dön', 'Revenir au début', 'Перейти к началу'],
    repeat: ['Repeat this note', 'كرّر هذه الرسالة', 'Bu mesajı tekrarla', 'Répéter ce message', 'Повторять сообщение'],
    remaining: ['Remaining', 'المتبقي', 'Kalan süre', 'Temps restant', 'Осталось'],
    resume: ['Continue from', 'تابع من', 'Buradan devam et', 'Reprendre à', 'Продолжить с'],
    listened: ['Listened', 'تم الاستماع', 'Dinlendi', 'Écouté', 'Прослушано'],
    recording: ['Recording', 'جارٍ التسجيل', 'Kaydediliyor', 'Enregistrement', 'Идёт запись'],
    paused: ['Paused', 'متوقف مؤقتاً', 'Duraklatıldı', 'En pause', 'Пауза'],
    pauseRecording: ['Pause recording', 'إيقاف التسجيل مؤقتاً', 'Kaydı duraklat', 'Mettre en pause', 'Приостановить запись'],
    resumeRecording: ['Resume recording', 'متابعة التسجيل', 'Kayda devam et', 'Reprendre l’enregistrement', 'Продолжить запись'],
    review: ['Review recording', 'مراجعة التسجيل', 'Kaydı dinle', 'Réécouter le message', 'Прослушать запись'],
    reviewShort: ['Review', 'مراجعة', 'Dinle', 'Réécouter', 'Прослушать'],
    send: ['Send voice note', 'إرسال الرسالة الصوتية', 'Sesli mesajı gönder', 'Envoyer le message vocal', 'Отправить голосовое сообщение'],
    discard: ['Discard recording', 'حذف التسجيل', 'Kaydı sil', 'Supprimer l’enregistrement', 'Удалить запись']
  };
  const paths = {
    play: 'M8 5.5 19 12 8 18.5Z',
    pause: 'M8.5 6.5v11m7-11v11',
    stop: 'M7 7h10v10H7z',
    retry: 'M19 10a7 7 0 1 0-1.2 6.4M19 4v6h-6',
    controls: 'M3 7h18M3 17h18M8 4v6M16 14v6',
    restart: 'M5 5v14M19 6l-9 6 9 6z',
    trash: 'M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13m-8 3v7m4-7v7',
    send: 'm3 10 18-7-6.5 18-3.3-8zM11.2 13 21 3'
  };
  const ns = 'http://www.w3.org/2000/svg';
  let nextControls = 0;
  function icon(name) {
    const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', paths[name]);
    if (name === 'play' || name === 'stop') path.setAttribute('fill', 'currentColor');
    svg.append(path);
    return svg;
  }
  function waveform(decoded) {
    const peaks = new Float32Array(48);
    for (let channel = 0; channel < Math.min(decoded.numberOfChannels, 2); channel++) {
      const samples = decoded.getChannelData(channel);
      for (let bin = 0; bin < peaks.length; bin++) {
        const start = Math.floor(bin * samples.length / peaks.length);
        const end = Math.floor((bin + 1) * samples.length / peaks.length);
        let peak = peaks[bin];
        for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(samples[i]));
        peaks[bin] = peak;
      }
    }
    const max = Math.max(...peaks);
    if (!max) return null;
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('class','wf-voice-wave');svg.setAttribute('viewBox','0 0 144 28');
    svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
    const strokes = [];
    peaks.forEach((p,i) => {
      const height = Math.round(12*p/max);
      if (height) strokes.push('M'+(i*3+1.5)+' '+(14-height)+'v'+(height*2));
    });
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d',strokes.join(' '));svg.append(path,path.cloneNode());
    return svg;
  }
  function clock(seconds) {
    const value = Math.max(0, Math.floor(seconds) || 0);
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }
  function label(node, value) {
    node.setAttribute('aria-label', value);
    node.title = value;
  }

  function create({lang, el, act, roomNow, load, remember, isCapturing}) {
    const t = root.WFFileCore.translator(words, lang);
    const entries = new Map();
    let visible = new Map(), roomId = null, local = null, current = null, recorder = null;
    let disposed = false, monitor = 0, frame = 0, rate = 1, decoding = false, openTools = null;
    const rates = [.75,1,1.25,1.5,1.75,2];

    function expired(entry) {
      return !!entry.message?.expiresAt && !(Date.parse(entry.message.expiresAt) > Date.now());
    }
    function authorized(entry) {
      if (disposed || entry.retired || !roomNow(entry.room) || entry.room !== roomId) return false;
      if (entry.file) return entry === local;
      const row = visible.get(entry.message.id);
      return row?.asset?.id === entry.message.asset.id && !expired(entry);
    }
    // Only the first two small visible notes may occupy RAM; no autoplay or speculative disk writes.
    const warming=new Map(),watched=new WeakMap();
    function clearWarm(entry){
      const row=warming.get(entry);if(!row)return;
      warming.delete(entry);row.controller.abort();
    }
    function warm(entry){
      const cn=root.navigator?.connection,size=Number(entry.message?.asset?.bytes);
      if(document.hidden||root.navigator?.onLine===false||cn?.saveData||!(cn?.effectiveType==='4g'||['wifi','ethernet'].includes(cn?.type))||
        !authorized(entry)||entry.file||entry.message.expiresAt||!Number.isSafeInteger(size)||size<=0||size>384*1024||
        warming.has(entry)||warming.size>=2)return;
      const controller=new AbortController(),row={controller,task:null};warming.set(entry,row);
      row.task=Promise.resolve().then(()=>load(entry.message,controller.signal)).then(blob=>{
        if(!authorized(entry)||controller.signal.aborted||document.hidden||!blob?.size||blob.size>384*1024)throw Error('AUDIO_PREFETCH_CANCELLED');
        return blob;
      }).catch(()=>{if(warming.get(entry)===row)clearWarm(entry);return null;});
    }
    const observer=typeof root.IntersectionObserver==='function'?new root.IntersectionObserver(changes=>{
      for(const event of changes){const entry=watched.get(event.target);if(!entry)continue;
        if(event.isIntersecting&&event.intersectionRatio>=0.6)warm(entry);
        else if(current!==entry)clearWarm(entry);
      }
    },{threshold:[0,0.6]}):null;
    function dropWarm(){for(const entry of [...warming.keys()])clearWarm(entry);}
    function paint(entry) {
      const media = entry.media;
      if (media) {
        if (Number.isFinite(media.duration) && media.duration > 0) entry.duration = media.duration;
        if (Number.isFinite(media.currentTime) && !entry.restore) entry.position = media.currentTime;
      }
      const progress = entry.duration > 0 ? Math.min(1, entry.position / entry.duration) : 0;
      const bytes=entry.file?.size||entry.message?.asset.bytes;
      const readout = entry.duration ? clock(entry.position)+' / '+clock(Math.max(1,Math.round(entry.duration)))
        : entry.position ? clock(entry.position) : bytes ? root.WFFileCore.humanBytes(bytes,lang()) : '';
      if (entry.time.textContent !== readout) entry.time.textContent = readout;
      const blocked = !entry.duration || entry.retired || entry.node.dataset.state === 'loading';
      if (entry.seek.disabled !== blocked) entry.seek.disabled = blocked;
      const maximum = String(entry.duration || 1);
      if (entry.seek.max !== maximum) entry.seek.max = maximum;
      if (!entry.scrubbing && Math.abs(Number(entry.seek.value)-entry.position) >= .05) entry.seek.value = String(entry.position);
      if (entry.seek.getAttribute('aria-valuetext') !== readout) entry.seek.setAttribute('aria-valuetext', readout);
      const percent = (progress * 100).toFixed(2) + '%';
      if (entry.timeline.style.getPropertyValue('--voice-progress') !== percent) entry.timeline.style.setProperty('--voice-progress', percent);
      if (!entry.toolsRow.hidden) {
        if (entry.back.disabled !== (blocked || entry.position <= .05)) entry.back.disabled = blocked || entry.position <= .05;
        if (entry.restart.disabled !== (blocked || entry.position <= .05)) entry.restart.disabled = blocked || entry.position <= .05;
        if (entry.ahead.disabled !== (blocked || entry.position >= entry.duration-.05)) entry.ahead.disabled = blocked || entry.position >= entry.duration-.05;
        const remaining = entry.duration ? t('remaining') + ' · ' + clock(Math.ceil(Math.max(0,entry.duration-entry.position))) : '';
        if (entry.remaining.textContent !== remaining) entry.remaining.textContent = remaining;
      }
    }
    function state(entry, name, hint = '') {
      const flags = {
        loading: ['cancelLoad','stop'], playing: ['pause','pause'], waiting: ['pause','pause'],
        error: ['retry','retry'], unavailable: ['unavailable','play'], expired: ['expired','play']
      };
      const [action, glyph] = flags[name] || ['play','play'];
      entry.node.dataset.state = name;entry.hintKey = hint;
      label(entry.toggle, t(action));
      entry.toggle.replaceChildren(icon(glyph));
      entry.hint.textContent = hint ? t(hint)
        : (name === 'idle' || name === 'ended') && entry.listened ? t('listened')
        : name === 'idle' && entry.position >= 1 ? t('resume') + ' ' + clock(entry.position) : '';
      entry.toggle.disabled = entry.retired;
      entry.speedButton.disabled = entry.retired;
      entry.toolsButton.disabled = entry.retired;
      paint(entry);
    }
    function speed(entry) {
      entry.speedButton.textContent = rate + '×';
      label(entry.speedButton, t('speed') + ' · ' + rate + '×');
      entry.rateSelect.value = String(rate);
      label(entry.rateSelect,t('speed'));
    }
    function chooseRate(value) {
      if (!rates.includes(value) || value === rate) return;
      rate = value;
      if (current?.media) current.media.playbackRate = rate;
      for (const entry of entries.values()) speed(entry);
      if (local) speed(local);
    }
    function seekTo(entry, target) {
      if (!guard(entry) || entry.seek.disabled || !Number.isFinite(target)) return;
      const position = Math.max(0,Math.min(entry.duration,target));
      if (entry.media) {
        try { entry.media.currentTime = position;entry.restore = 0; }
        catch { return; }
      }
      entry.position = position;
      paint(entry);
      if (!entry.media) state(entry,'idle');
    }
    function showTools(entry, open, focus = false) {
      if (open && openTools && openTools !== entry) {
        if (openTools.toolsRow.contains(document.activeElement)) entry.toolsButton.focus({preventScroll:true});
        showTools(openTools,false);
      }
      if (open) openTools = entry;
      else if (openTools === entry) openTools = null;
      entry.toolsRow.hidden = !open;
      entry.toolsButton.setAttribute('aria-expanded',String(open));
      if (open) paint(entry);
      else if (focus) entry.toolsButton.focus({preventScroll:true});
    }
    function release(entry) {
      entry.sequence++;
      entry.scrubbing = false;
      entry.controller?.abort();entry.controller = null;
      if (current === entry) {
        current = null;
        clearInterval(monitor);cancelAnimationFrame(frame);frame = 0;
      }
      stopProbe(entry);
      const media = entry.media;
      if (media) {
        paint(entry);
        entry.media = null;
        media.pause();
        media.removeAttribute('src');media.load();media.remove();
      }
      entry.restore = 0;entry.source = null;
      if (entry.url) { URL.revokeObjectURL(entry.url);entry.url = null; }
    }
    function retire(entry) {
      if (entry.retired) return;
      showTools(entry,false);
      release(entry);observer?.unobserve(entry.node);clearWarm(entry);
      entry.retired = true;
      entry.timeline.querySelector('.wf-voice-wave')?.remove();
      const reason = expired(entry) ? 'expired' : 'unavailable';
      state(entry, reason, reason);
    }
    function park(entry) {
      release(entry);
      state(entry, 'idle');
    }
    function interrupt() { if (current) park(current); }
    function guard(entry) {
      if (!authorized(entry)) { retire(entry);return false; }
      if (document.hidden || !entry.node.isConnected || isCapturing?.() || recorder?.node.isConnected) { park(entry);return false; }
      return true;
    }
    function watch(entry) {
      clearInterval(monitor);
      monitor = setInterval(() => { if (current === entry) guard(entry); }, 200);
    }
    function animate(entry) {
      cancelAnimationFrame(frame);
      let paintedAt = -Infinity;
      function tick(at) {
        if (current !== entry || !entry.media || entry.media.paused || entry.node.dataset.state !== 'playing') return;
        if (at-paintedAt >= 80) { paint(entry);paintedAt = at; }
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    function restorePosition(entry) {
      const duration = entry.duration || entry.media?.duration;
      if (!entry.restore || !entry.media || !Number.isFinite(duration) || !duration) return;
      const target = Math.min(entry.restore, duration);
      try { entry.media.currentTime = target;entry.restore = 0; } catch { /* Metadata is still arriving. */ }
    }
    function stopProbe(entry) {
      const probe = entry.probe;
      if (!probe) return;
      entry.probe = null;clearTimeout(entry.probeTimer);
      probe.removeAttribute('src');probe.load();
    }
    // Streaming WebM recorders may omit the duration. Ask a muted metadata
    // reader to locate the end inside the already-authorized local Blob.
    function probeDuration(entry) {
      if (entry.duration || entry.probe || entry.probeTried || !entry.url) return;
      entry.probeTried = true;
      const probe = el('audio');
      entry.probe = probe;probe.preload = 'metadata';probe.muted = true;
      function measured() {
        if (entry.probe !== probe || current !== entry || !authorized(entry)) return;
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          entry.duration = probe.duration;stopProbe(entry);
          restorePosition(entry);paint(entry);drawWave(entry);
        }
      }
      probe.addEventListener('loadedmetadata',() => {
        measured();
        if (entry.probe === probe) {
          try { probe.currentTime = Number.MAX_SAFE_INTEGER; } catch { stopProbe(entry); }
        }
      });
      probe.addEventListener('durationchange',measured);probe.addEventListener('seeked',measured);
      probe.addEventListener('error',() => { if (entry.probe === probe) stopProbe(entry); });
      entry.probeTimer = setTimeout(() => stopProbe(entry),4000);
      probe.src = entry.url;
    }
    // Decode one short, bounded clip at a time. Long files and unsupported codecs
    // keep the native seek bar, and a late decode never updates a retired note.
    async function drawWave(entry) {
      const media = entry?.media, blob = entry?.file || entry?.source;
      if (!blob || decoding || entry.waveTried || !root.OfflineAudioContext ||
          blob.size > 2*1024*1024 || !entry.duration || entry.duration > 185) return;
      decoding = true;entry.waveTried = true;
      const active = () => (entry===local || current === entry && entry.media === media) && authorized(entry) && !document.hidden;
      try {
        const bytes = await blob.arrayBuffer();
        if (!active()) return;
        const context = new OfflineAudioContext(1,1,8000);
        const decoded = await context.decodeAudioData(bytes);
        if (!active()) return;
        if(entry===local&&Number.isFinite(decoded.duration)&&decoded.duration>0){entry.duration=decoded.duration;paint(entry);}
        const svg = waveform(decoded);
        if (svg) entry.timeline.prepend(svg);
      } catch { /* Audio playback and native seeking work without a waveform decoder. */ }
      finally { decoding = false;if (current && current !== entry) drawWave(current); }
    }
    function bindMedia(entry) {
      const media = el('audio');
      media.preload = 'none';media.hidden = true;media.setAttribute('playsinline','');
      entry.media = media;
      function on(type, fn) {
        media.addEventListener(type, () => {
          if (entry.media === media && current === entry && guard(entry)) fn();
        });
      }
      on('loadedmetadata', () => { restorePosition(entry);paint(entry);probeDuration(entry);drawWave(entry); });
      on('durationchange', () => { restorePosition(entry);paint(entry);drawWave(entry); });
      on('timeupdate', () => paint(entry));
      on('playing', () => { state(entry,'playing');animate(entry); });
      on('waiting', () => { if (!media.paused) state(entry,'waiting','loading'); });
      on('pause', () => { if (media.paused && !media.ended) state(entry,'paused'); });
      on('ended', () => {
        if (!entry.duration && Number.isFinite(media.currentTime)) entry.duration = media.currentTime;
        entry.listened = true;
        state(entry,'ended');
      });
      on('error', () => { release(entry);state(entry,'error','failed'); });
      document.body.append(media);
      return media;
    }
    async function toggle(entry) {
      if (!guard(entry)) return;
      if (entry.node.dataset.state === 'loading') { park(entry);return; }
      if (entry.media && !entry.media.paused) { entry.media.pause();state(entry,'paused');return; }
      if (current && current !== entry) interrupt();
      current = entry;watch(entry);
      const seq = ++entry.sequence;
      if (!entry.media) {
        entry.controller = new AbortController();
        state(entry,'loading','loading');
        try {
          const pending=warming.get(entry);
          let blob=entry.file||(pending&&await pending.task);
          if(entry.sequence!==seq||!guard(entry))return;
          if(!blob)blob=await load(entry.message,entry.controller.signal);
          if (entry.sequence !== seq || !guard(entry)) return;
          if (!(blob instanceof Blob) || !blob.size) throw Error('EMPTY_AUDIO');
          if(!entry.file)remember?.(entry.message,blob);
          entry.restore = entry.position && entry.position < entry.duration ? entry.position : 0;
          entry.source = blob;entry.probeTried = false;entry.url = URL.createObjectURL(blob);
          bindMedia(entry).src = entry.url;
        } catch (error) {
          if (entry.sequence !== seq || !guard(entry)) return;
          if (['ACCESS_DENIED','PERMISSION_DENIED','FORBIDDEN','SESSION_EXPIRED'].includes(error?.code || error?.message) || [401,403,404,410].includes(error?.status)) retire(entry);
          else { release(entry);state(entry,'error','failed'); }
          return;
        }
      }
      const media = entry.media;
      if (media.ended) media.currentTime = 0;
      media.playbackRate = rate;
      media.loop = entry.repeat;
      try { await media.play(); }
      catch (error) {
        if (entry.sequence !== seq || entry.media !== media || !guard(entry)) return;
        if (error?.name === 'NotAllowedError') state(entry,'paused','ready');
        else if (error?.name === 'AbortError') state(entry,'paused');
        else { release(entry);state(entry,'error','failed'); }
      }
    }

    function translate(entry) {
      if (entry.language === lang()) return;
      entry.language = lang();
      const filename = entry.message?.asset.name;
      entry.title.textContent = entry.file ? t('draft') : (/^voice-\d+\.[a-z0-9]+$/i.test(filename || '') ? t('note') : filename || t('note'));
      entry.node.setAttribute('aria-label',entry.title.textContent);
      label(entry.seek,t('seek'));speed(entry);
      label(entry.toolsButton,t('controls'));
      entry.toolsRow.setAttribute('aria-label',t('controls'));
      label(entry.back,t('rewind'));label(entry.ahead,t('skip'));label(entry.restart,t('restart'));
      entry.repeatLabel.textContent = t('repeat');
      state(entry,entry.node.dataset.state || 'idle',entry.hintKey);
    }
    function make(message, file) {
      const node = el('div',null,'wf-voice-note'), title = el('strong',null,'wf-voice-title');
      const entry = {node,title,message,file,room:roomId,sequence:0,position:0,duration:0,retired:false,repeat:false};
      title.dir = 'auto';node.setAttribute('role','group');
      entry.toggle = act('', () => toggle(entry), 'wf-voice-toggle');
      entry.time = el('span',null,'wf-voice-time');entry.time.dir = 'ltr';
      entry.hint = el('span',null,'wf-voice-hint');entry.hint.setAttribute('role','status');
      entry.timeline = el('div',null,'wf-voice-timeline');
      entry.seek = el('input',null,'wf-voice-seek');entry.seek.type = 'range';entry.seek.step = '0.1';
      entry.seek.min = '0';entry.seek.dir = 'ltr';
      entry.seek.addEventListener('input', () => seekTo(entry,Number(entry.seek.value)));
      entry.seek.addEventListener('pointerdown', () => { entry.scrubbing = true; });
      for (const event of ['pointerup','pointercancel','lostpointercapture','blur']) {
        entry.seek.addEventListener(event, () => { entry.scrubbing = false;paint(entry); });
      }
      entry.seek.addEventListener('keydown', event => {
        if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
        event.preventDefault();seekTo(entry,entry.position+(event.key==='PageUp'?5:-5));
      });
      entry.speedButton = act('', () => {
        if (!guard(entry)) return;
        chooseRate(rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1);
      }, 'wf-voice-speed');

      entry.toolsRow = el('div',null,'wf-voice-listening');entry.toolsRow.hidden = true;
      entry.toolsRow.id = 'wf-voice-listening-'+(++nextControls);
      entry.toolsRow.setAttribute('role','group');
      entry.toolsButton = act('',() => {
        if (guard(entry)) showTools(entry,entry.toolsRow.hidden);
      },'wf-voice-tools');
      entry.toolsButton.setAttribute('aria-expanded','false');
      entry.toolsButton.setAttribute('aria-controls',entry.toolsRow.id);
      entry.toolsButton.append(icon('controls'));
      entry.back = act('−5',() => seekTo(entry,entry.position-5),'wf-voice-skip');
      entry.ahead = act('+5',() => seekTo(entry,entry.position+5),'wf-voice-skip');
      entry.restart = act('',() => seekTo(entry,0),'wf-voice-restart');
      entry.restart.append(icon('restart'));
      entry.remaining = el('span',null,'wf-voice-remaining');
      const transport = el('div',null,'wf-voice-transport');
      transport.append(entry.back,entry.restart,entry.ahead,entry.remaining);

      entry.rateSelect = el('select',null,'wf-voice-rate');
      entry.rateSelect.dir = 'ltr';
      for (const rate of rates) {
        const option = el('option',rate+'×');
        option.value = String(rate);entry.rateSelect.append(option);
      }
      entry.rateSelect.addEventListener('change',() => {
        if (guard(entry)) chooseRate(Number(entry.rateSelect.value));
      });
      const repeat = el('input');repeat.type = 'checkbox';
      repeat.addEventListener('change',() => {
        if (!guard(entry)) return;
        entry.repeat = repeat.checked;
        if (entry.media) entry.media.loop = entry.repeat;
      });
      const repeatLabel = el('label',null,'wf-voice-repeat');
      entry.repeatLabel = el('span');repeatLabel.append(repeat,entry.repeatLabel);
      const settings = el('div',null,'wf-voice-settings');
      settings.append(entry.rateSelect,repeatLabel);
      entry.toolsRow.append(transport,settings);
      node.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || entry.toolsRow.hidden) return;
        event.preventDefault();event.stopPropagation();showTools(entry,false,true);
      });
      const body = el('div',null,'wf-voice-body'), line = el('div',null,'wf-voice-meta');
      entry.timeline.append(entry.seek);line.append(entry.time, entry.hint);
      body.append(title,entry.timeline,line);node.append(entry.toggle,body,entry.speedButton,entry.toolsButton,entry.toolsRow);
      translate(entry);return entry;
    }
    function clearDraft() { if (local) retire(local);local = null; }
    function sync(messages, nextRoom) {
      if (disposed) return;
      if (roomId !== nextRoom) clearDraft();
      roomId = nextRoom;
      visible = new Map(messages.filter(m => m.roomId === roomId && m.asset?.kind === 'audio').map(m => [m.id,m]));
      for (const [id,entry] of entries) {
        const latest = visible.get(id);
        if (latest?.asset?.id === entry.message.asset.id) entry.message = latest;
        if (!authorized(entry)) { retire(entry);entries.delete(id); }
      }
      if (local && !authorized(local)) clearDraft();
    }
    function player(message) {
      if (disposed || !visible.has(message.id) || !roomNow(message.roomId)) return null;
      let entry = entries.get(message.id);
      if (!entry) { entry = make(message,null);entries.set(message.id,entry);watched.set(entry.node,entry);observer?.observe(entry.node); }
      if (!authorized(entry)) retire(entry);
      translate(entry);return entry.node;
    }
    function draftPlayer(file,recordedDuration) {
      if (disposed || !(file instanceof Blob) || !roomNow(roomId)) return null;
      if (local?.file !== file) { clearDraft();local = make(null,file); }
      if(recordedDuration>0&&!local.duration){local.duration=recordedDuration;paint(local);}
      drawWave(local);translate(local);return local.node;
    }

    function stopClock() { if (recorder) clearInterval(recorder.timer);recorder = null; }
    function recordControls({elapsed,paused,canPause,togglePause,review,send,cancel}) {
      interrupt();stopClock();
      const node = el('div',null,'wf-voice-record'), readout = el('div',null,'wf-voice-record-readout');
      const status = el('span',null,'wf-voice-record-status'), time = el('span',null,'wf-voice-time');
      status.setAttribute('role','status');time.dir = 'ltr';readout.append(status,time);
      let pauseButton, previous;
      function update() {
        const isPaused = !!paused();
        if (previous !== isPaused) {
          node.dataset.paused = String(isPaused);status.textContent = t(isPaused ? 'paused' : 'recording');
          if (pauseButton) {
            label(pauseButton, t(isPaused ? 'resumeRecording' : 'pauseRecording'));
            pauseButton.replaceChildren(icon(isPaused ? 'play' : 'pause'));
          }
          previous = isPaused;
        }
        const value = clock(elapsed()/1000);if (time.textContent !== value) time.textContent = value;
      }
      function action(key, glyph, callback, className, text) {
        const button = act('', () => {
          if (!disposed && recorder?.node === node && node.isConnected && !document.hidden && roomNow(recordRoom)) callback();
        }, className);
        label(button,t(key));button.append(icon(glyph));if (text) button.append(el('span',t(text)));return button;
      }
      const recordRoom = roomId;
      node.setAttribute('role','group');node.setAttribute('aria-label',t('recording'));
      node.append(readout,action('discard','trash',cancel,'wf-voice-record-icon'));
      if (typeof canPause === 'function' ? canPause() : canPause) {
        pauseButton = action('pauseRecording','pause',() => { togglePause();update(); },'wf-voice-record-icon');
        node.append(pauseButton);
      }
      node.append(action('review','stop',review,'wf-voice-review','reviewShort'),action('send','send',send,'wf-voice-send'));
      update();
      recorder = {node,timer:setInterval(() => {
        if (!node.isConnected || disposed) { stopClock();return; }
        update();
      },250)};
      return node;
    }
    function suspend(){dropWarm();interrupt();}
    function onVisibility() { if (document.hidden) suspend(); }
    function otherMedia(event) { if (current && event.target !== current.media) interrupt(); }
    document.addEventListener('visibilitychange',onVisibility);
    document.addEventListener('play',otherMedia,true);
    root.addEventListener('pagehide',suspend);
    function dispose() {
      disposed = true;observer?.disconnect();dropWarm();stopClock();clearDraft();
      for (const entry of entries.values()) retire(entry);
      entries.clear();visible.clear();
      document.removeEventListener('visibilitychange',onVisibility);
      document.removeEventListener('play',otherMedia,true);root.removeEventListener('pagehide',suspend);
    }
    return {player,draftPlayer,clearDraft,sync,stopPlayback:interrupt,recordControls,dispose};
  }
  // A short native click (including keyboard activation) starts hands-free recording.
  // Capture a sustained pointer on the stable composer while its buttons are redrawn.
  function bindMicrophone(composer,{start,finish,lock,isRecording}) {
    let press=null,consumed=null;
    const events=new AbortController(),options={capture:true,signal:events.signal};
    function clear(){
      const current=press;if(!current)return;
      press=null;clearTimeout(current.timer);
      if(current.held)consumed=current.id;
      composer.style.removeProperty('--wf-voice-slide');
      if(composer.hasPointerCapture(current.id))composer.releasePointerCapture(current.id);
    }
    function end(event,cancel=false){
      if(!press||event.pointerId!==press.id)return;
      const active=press.held;clear();
      if(!active)return;
      consumed=event.pointerId;
      const recorded=isRecording();
      if(recorded)root.WFDeviceFeedback?.recordGesture?.(event,'record-stop');
      finish(recorded&&!cancel);
    }
    function down(event){
      const button=event.target.closest?.('.wf-chat-voice-trigger:not(:disabled)');
      if(!button||press||!event.isPrimary||event.button!==0)return;
      consumed=null;
      const current={button,id:event.pointerId,x:event.clientX,y:event.clientY,held:false,
        inward:button.getBoundingClientRect().left<composer.getBoundingClientRect().left+composer.clientWidth/2?1:-1};
      press=current;
      current.timer=setTimeout(()=>{
        if(press!==current||!button.isConnected||button.disabled||button.dataset.action!=='voice'||document.hidden){clear();return;}
        try{composer.setPointerCapture(current.id);}catch{clear();return;}
        current.held=true;
        root.WFDeviceFeedback?.recordGesture?.(event,'record-start');
        start();
      },280);
    }
    function move(event){
      if(!press||event.pointerId!==press.id)return;
      const inward=(event.clientX-press.x)*press.inward,up=press.y-event.clientY;
      if(!press.held){
        if(Math.hypot(inward,up)>16){consumed=press.id;clear();}
        return;
      }
      composer.style.setProperty('--wf-voice-slide',(press.inward*Math.max(0,Math.min(24,inward/3)))+'px');
      if(inward>=64&&inward>=up){end(event,true);return;}
      if(up>=64&&up>inward&&isRecording()){
        consumed=press.id;clear();lock();
      }
    }
    composer.addEventListener('pointerdown',down,options);
    document.addEventListener('pointermove',move,options);
    document.addEventListener('pointerup',event=>end(event),options);
    document.addEventListener('pointercancel',event=>end(event,true),options);
    composer.addEventListener('lostpointercapture',event=>{if(event.target===composer&&press?.held)end(event,true);},options);
    composer.addEventListener('contextmenu',event=>{if(press)event.preventDefault();},options);
    composer.addEventListener('click',event=>{
      if(consumed!==null&&event.detail>0&&(event.pointerId===undefined||event.pointerId===consumed)){
        event.preventDefault();event.stopImmediatePropagation();consumed=null;
      }
    },options);
    // Drop a suppressed click if the browser did not generate one for the previous gesture.
    document.addEventListener('pointerdown',()=>{consumed=null;},options);
    return {held:()=>press?.held?press.button:null,inward:()=>press?.inward,clear,dispose(){clear();events.abort();}};
  }
  root.WFChatVoiceNotes = {create,bindMicrophone};
})(window);
