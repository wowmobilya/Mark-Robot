/* Mark Admin guide. Conversation and microphone state live only in the open dialog. */
(()=>{
  'use strict';
  // Match the three reviewed sentences and pinned files in server-guide-speech.js.
  // Caller data is never an audio URL or a source of audio bytes.
  const callsText=['من لوحة الإدارة فيك تشوف حالة تمرير المكالمات واستهلاك الحساب.',
    'افتح صفحة الشركة لتشوف قديش بقي من دقايق الصوت والفيديو.',
    'إذا غيّرت حدّ الدقايق، احفظ التعديل وراجع الرقم الجديد بنفس الصفحة.'].join('\n');
  const hashes=['0584cf855e8f86a5b7c0213b6e4493fc9f3f1eafb4068cb92268cf3f7070c2e2',
    '5db9f3ad0285ab9aa82567a993f216bd7df721978bc934a6d7afe38f4f1a2d07',
    '03a279d9a6bfe7951d1f1c1150bcfb01259a386fe0297053c01230e46aedec5e'];
  async function recordings(signal){
    const profile=window.WFMarkVoiceProfile;
    if(profile?.id!=='mark-original-syrian-v1'||profile.provider?.voiceId!==224932||profile.provider?.modelId!==2070)
      throw Error('VOICE_UNAVAILABLE');
    return Promise.all(hashes.map(async (hash,index)=>{
      const reply=await fetch('/assets/mark-server-guide/ar-'+(index+1)+'.mp3',{signal,credentials:'omit',redirect:'error'});
      if(!reply.ok)throw Error('VOICE_UNAVAILABLE');
      const bytes=await reply.arrayBuffer();
      if(!bytes.byteLength||bytes.byteLength>300000)throw Error('VOICE_UNAVAILABLE');
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(signal.aborted||digest!==hash)throw Error('VOICE_UNAVAILABLE');
      return bytes;
    }));
  }
  const locales=['ar','en','tr','fr','ru'];
  const labels={
    info:['عن واو ربوت والخصوصية','About WOW Robot and privacy','WOW Robot ve gizlilik','À propos et confidentialité','О помощнике и конфиденциальности'],
    sentTo:['تم الإرسال إلى','Sent to','Gönderildi','Envoyé à','Отправлено'],
    listenSample:['سماع عيّنة بالعربي','Preview in Arabic','Arapça dinle','Écouter en arabe','Послушать на арабском'],
    stopSample:['إيقاف العيّنة','Stop preview','Önizlemeyi durdur','Arrêter','Остановить'],
    failedSample:['تعذّر تشغيل العيّنة','Preview unavailable','Önizleme kullanılamıyor','Extrait indisponible','Не удалось воспроизвести'],
    aiReply:['صوت مولّد','AI voice','Yapay ses','Voix IA','Голос ИИ'],
    voices:['صوت الردود','Reply voice','Yanıt sesi','Voix des réponses','Голос ответов'],
    device:['صوت الهاتف','Device voice','Cihaz sesi','Voix du téléphone','Голос телефона'],
    deviceDetails:['صوت آلي من هاتفك أثناء المكالمة. يحتاج صوتًا مثبتًا بلغة التطبيق.','Synthetic speech during calls requires an installed voice in the app language.','Aramada yapay ses için uygulama dilinde yüklü bir ses gerekir.','Une voix de synthèse dans la langue de l’application doit être installée pour les appels.','Для звонков нужен синтезированный голос, установленный на языке приложения.'],
    generated:['صوت مولّد بالذكاء الاصطناعي عبر الإنترنت','Online AI-generated voice','Çevrim içi yapay zekâ sesi','Voix IA en ligne','Синтезированный ИИ голос онлайн'],
    original:['تسجيلات مارك','Mark recordings','Mark kayıtları','Enregistrements de Mark','Записи Mark'],
    unavailableAudio:['تعذّر تشغيل الصوت · أستمع لك','Audio unavailable · Listening','Ses yok · Dinliyorum','Audio indisponible · Je vous écoute','Нет звука · Слушаю'],
    founderSpeaking:['مارك ربوت يتحدث','Mark Robot is speaking','Mark Robot konuşuyor','Mark Robot parle','Mark Robot говорит'],
    founderTitle:['مارك ربوت','Mark Robot','Mark Robot','Mark Robot','Mark Robot'],
    founderInfo:['عن مارك ربوت والخصوصية','About Mark Robot and privacy','Mark Robot ve gizlilik','À propos de Mark Robot et confidentialité','О Mark Robot и конфиденциальности'],
    title:['واو ربوت','WOW Robot','WOW Robot','WOW Robot','WOW Robot'],
    quick:['خيارات سريعة','Quick actions','Hızlı işlemler','Actions rapides','Быстрые действия'],
    team:['تعليمات للفريق','Team instructions','Ekip talimatı','Consignes','Указания'],
    employee:['رسالة لموظف','Employee','Çalışana yaz','Employé','Сотруднику'],
    group:['رسالة لمجموعة','Group','Gruba yaz','Groupe','Группе'],
    teamName:['الفريق','Team','Ekip','Équipe','Команда'],
    teamHint:['اسم الفريق','Team name','Ekip adı','Nom de l’équipe','Название команды'],
    employeeHint:['اسم الموظف','Employee name','Çalışan adı','Nom de l’employé','Имя сотрудника'],
    groupHint:['اسم المجموعة','Group name','Grup adı','Nom du groupe','Название группы'],
    proforma:['بروفرما','Proforma','Proforma','Proforma','Проформа'],
    tone:['نغمة الإنجاز','Ready chime','Tamamlanma sesi','Son de fin','Сигнал готовности'],
    message:['رسالة','Message','Mesaj','Message','Сообщение'],
    review:['راجع المسودة','Review draft','Taslağı inceleyin','Relire le brouillon','Проверьте черновик'],
    unsaved:['هذه مسودة مؤقتة تُحذف عند إغلاقها.','This draft is discarded when closed.','Bu taslak kapatıldığında silinir.','Ce brouillon est supprimé à la fermeture.','Черновик удалится при закрытии.'],
    dismiss:['إغلاق المسودة','Close draft','Taslağı kapat','Fermer le brouillon','Закрыть черновик'],
    draftError:['تعذّر فتح المسودة. لم يُرسل شيء.','Could not open the draft. Nothing was sent.','Taslak açılmadı. Hiçbir şey gönderilmedi.','Ouverture impossible. Rien n’a été envoyé.','Не удалось открыть черновик. Ничего не отправлено.'],
    ready:['اكتب سؤالك أو ابدأ مكالمة','Type or start a call','Yazın veya arayın','Écrivez ou appelez','Напишите или позвоните'],
    hint:['اكتب سؤالك…','Ask a question…','Sorunuzu yazın…','Votre question…','Ваш вопрос…'],
    send:['إرسال','Send','Gönder','Envoyer','Отправить'],
    call:['اتصال','Call','Ara','Appeler','Позвонить'],
    end:['إنهاء','End','Bitir','Raccrocher','Завершить'],
    mute:['كتم الميكروفون','Mute microphone','Mikrofonu kapat','Couper le micro','Отключить микрофон'],
    audio:['تشغيل صوت الردود','Play spoken replies','Sesli yanıtları oynat','Lire les réponses','Озвучивать ответы'],
    stop:['مقاطعة','Interrupt','Durdur','Interrompre','Прервать'],
    starting:['تجهيز الميكروفون…','Preparing microphone…','Mikrofon hazırlanıyor…','Préparation du micro…','Включение микрофона…'],
    listening:['أسمعك الآن','Listening','Dinliyorum','Je vous écoute','Слушаю'],
    written:['الرد مكتوب · أستمع لسؤالك','Written reply · Listening','Yanıt yazılı · Dinliyorum','Réponse écrite · Je vous écoute','Ответ текстом · Слушаю'],
    recorded:['الصوت للتسجيلات المتاحة فقط.','Audio is limited to recorded replies.','Ses yalnızca kayıtlı yanıtlarda mevcuttur.','Audio limité aux réponses enregistrées.','Озвучены только записанные ответы.'],
    thinking:['أفكّر…','Thinking…','Düşünüyorum…','Réflexion…','Думаю…'],
    speaking:['واو ربوت يتحدث','WOW Robot is speaking','WOW Robot konuşuyor','WOW Robot parle','WOW Robot говорит'],
    muted:['الميكروفون مكتوم','Microphone muted','Mikrofon kapalı','Micro coupé','Микрофон выключен'],
    voiceHub:['المكالمة في إدارة واو','Call in WOW Management','WOW Yönetim’de ara','Appel dans WOW Gestion','Звонок в WOW Управление'],
    text:['الصوت غير متاح. يمكنك الكتابة.','Voice unavailable. You can type.','Ses kullanılamıyor. Yazabilirsiniz.','Voix indisponible. Écrivez votre question.','Голос недоступен. Можно написать.'],
    denied:['لم يُسمح بالميكروفون. يمكنك الكتابة.','Microphone not permitted. You can type.','Mikrofon izni yok. Yazabilirsiniz.','Micro non autorisé. Écrivez votre question.','Нет доступа к микрофону. Можно написать.'],
    ended:['انتهت المكالمة','Call ended','Arama bitti','Appel terminé','Звонок завершён'],
    local:['إجابة محلية','Local answer','Yerel yanıt','Réponse locale','Локальный ответ'],
    error:['تعذّر الرد. حاول مجددًا.','No reply. Please retry.','Yanıt alınamadı. Tekrar deneyin.','Aucune réponse. Réessayez.','Нет ответа. Повторите попытку.'],
    note:["قد يُعالَج سؤالك وآخر تبادلين سحابيًا. تجنّب المعلومات الحسّاسة.","Your question and last two exchanges may be processed in the cloud. Avoid sensitive information.","Sorunuz ve son iki konuşma bulutta işlenebilir. Hassas bilgi paylaşmayın.","Votre question et les deux derniers échanges peuvent être traités dans le cloud. Évitez les données sensibles.","Вопрос и два последних обмена могут обрабатываться в облаке. Не указывайте конфиденциальные данные."],
    provider:['التعرّف المحلي غير متاح. قد يرسل جهازك الصوت إلى مزوّد خدمة التعرّف على الكلام. هل تسمح لهذه المكالمة فقط؟','Local recognition unavailable. Your device may send audio to a speech provider. Allow for this call only?','Yerel tanıma yok. Cihaz sesi konuşma sağlayıcısına gönderebilir. Sadece bu arama için izin verilsin mi?','Reconnaissance locale indisponible. Votre appareil peut transmettre le son au fournisseur vocal. Autoriser cet appel uniquement ?','Локальное распознавание недоступно. Устройство может передать звук службе распознавания. Разрешить только этот звонок?'],
    allow:['أسمح لهذه المكالمة','Allow this call','Bu aramaya izin ver','Autoriser cet appel','Разрешить звонок'],
    cancel:['الكتابة فقط','Text only','Yalnızca yazı','Texte uniquement','Только текст']
  };
  const paths={
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
    quick:'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM17 13v8M13 17h8',
    employee:'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21v-2a6 6 0 0 1 6-6h3M15 17h7M18.5 13.5v7',
    team:'M9 5h6V3H9ZM8 4H5v17h14V4h-3M8 11l2 2 5-5M9 17h6',
    group:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 4a4 4 0 0 1 0 8m2 2q4 1 4 6',
    proforma:'M5 3h9l5 5v13H5ZM14 3v5h5M9 12h6M9 16h4',
    tone:'M5 10a7 7 0 0 1 14 0c0 6 2 6 2 7H3c0-1 2-1 2-7ZM10 21h4M12 3V2',
    message:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5',
    call:'M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 2-2 2A17 17 0 0 1 3 5q0-2 2-2Z',
    end:'M3 16q-2 0-1-4 9-8 20 0 1 4-1 4h-4l-1-4q-4-2-8 0l-1 4Z',
    mute:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v3M9 21h6',
    audio:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q6 7 0 14',
    stop:'M6 6h12v12H6Z',send:'M4 11 12 3l8 8M12 4v17'
  };
  const node=(tag,cls,text)=>{
    const item=document.createElement(tag);item.className=cls;
    if(text)item.textContent=text;
    return item;
  };
  // Match the eye spacing and smile in assets/mark-face.svg. No bitmap or badge.
  function markPortrait(){
    const avatar=node('span','mg-avatar');
    avatar.setAttribute('aria-hidden','true');
    const vector=(tag,attrs)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
      return el;
    };
    const face=vector('svg',{class:'mg-face',viewBox:'60 16 480 322',fill:'currentColor'});
    const gaze=vector('g',{class:'mg-gaze'});
    const brows=vector('g',{class:'mg-brows'});
    for(const x of [174,426]){
      const eye=vector('g',{transform:'translate('+x+' 147.84)'});
      const blink=vector('g',{class:'mg-blink'});
      blink.append(vector('ellipse',{rx:34,ry:50}),vector('ellipse',{cx:-10,cy:-18,rx:10,ry:13,fill:'var(--mc-panel)'}),
        vector('circle',{cx:13,cy:19,r:4,fill:'var(--mc-panel)'}));
      eye.append(blink);gaze.append(eye);
      brows.append(vector('path',{d:'M -29 -70 Q 0 -80 29 -70',transform:'translate('+x+' 147.84)',fill:'none',stroke:'currentColor','stroke-width':8,'stroke-linecap':'round'}));
      face.append(vector('ellipse',{cx:x+(x<300?-35:35),cy:215,rx:26,ry:10,fill:'var(--mc-meter)',opacity:'.25'}));
    }
    const smile='M274 252.72 Q300 273.72 326 252.72';
    const mouth=vector('path',{class:'mg-mouth',d:smile,fill:'none',stroke:'currentColor','stroke-width':10,'stroke-linecap':'round'});
    face.append(brows,gaze,mouth);avatar.append(face);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const still=()=>reduced.matches||document.documentElement.dataset.wfMotion==='reduced';
    let frame=0,analyser=null,output=null;
    function rest(){
      cancelAnimationFrame(frame);frame=0;
      if(analyser)try{output.disconnect(analyser);}catch{}
      output=analyser=null;mouth.setAttribute('d',smile);
    }
    function track(context,gain){
      // Observe a parallel branch of the verified recording only. Never
      // connect to a microphone, and never let a visual failure mute audio.
      if(still()||analyser||!context.createAnalyser)return;
      try{
        const meter=context.createAnalyser();meter.fftSize=512;
        const samples=new Uint8Array(meter.fftSize);
        gain.connect(meter);analyser=meter;output=gain;
        let previous=-1,last=-Infinity;
        const tick=time=>{
          if(analyser!==meter)return;
          if(still()||document.hidden||!avatar.isConnected){rest();return;}
          if(time-last>=30){
            last=time;
            try{meter.getByteTimeDomainData(samples);}catch{rest();return;}
            let sum=0;
            for(const byte of samples)sum+=(byte-128)**2;
            const level=Math.max(0,Math.min(12,Math.round((Math.sqrt(sum/samples.length)-1)*1.05)));
            if(level!==previous){
              mouth.setAttribute('d',level?'M274 252.72 Q300 '+(273.72-level*2.5)+' 326 252.72 Q300 '+(273.72+level*3.4)+' 274 252.72Z':smile);
              previous=level;
            }
          }
          frame=requestAnimationFrame(tick);
        };
        frame=requestAnimationFrame(tick);
      }catch{rest();}
    }
    return {avatar,track,rest};
  }
  let activeSession=null,pausedSession=null,widgetTarget=null,watchTarget=null;
  function mount({host,language,active,ask,local,mode,retaining,delivery,preferenceScope,navigate,companionVoice=false}){
    const owner=mode==='owner';
    const code=String(typeof language==='function'?language():language).split('-')[0];
    const lang=locales.includes(code)?code:'en',idx=locales.indexOf(lang);
    const t=key=>labels[!owner&&key==='title'?'founderTitle':!owner&&key==='info'?'founderInfo':!owner&&key==='speaking'?'founderSpeaking':key][idx],locale=['ar-SA','en-US','tr-TR','fr-FR','ru-RU'][idx];
    const root=node('section','mg-guide'),head=node('div','mg-head'),name=node('div','mg-name');
    const portrait=markPortrait(),status=node('span','mg-status'),meter=node('span','mg-meter');
    const notice=node('small','mg-note',(companionVoice?'':t('recorded')+' ')+t('note')),controls=node('div','mg-controls');
    const log=node('div','mg-log'),form=node('form','mg-form'),input=node('input','mg-input');
    const consent=node('div','mg-consent'),dialog=host.closest('dialog');
    const bridge=window.MarkAdminVoice?.postMessage?window.MarkAdminVoice:null;
    const Recognition=companionVoice?null:window.SpeechRecognition||window.webkitSpeechRecognition;
    const history=[];
    const button=(key,click,iconOnly=false)=>{
      const item=node('button','mg-btn mg-'+key);
      item.type='button';item.dataset.guide=key;item.title=t(key);item.setAttribute('aria-label',t(key));
      if(paths[key]){
        const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
        p.setAttribute('d',paths[key]);svg.append(p);item.append(svg);
      }
      if(!iconOnly)item.append(node('span','mg-label',t(key)));
      if(click)item.onclick=click;
      return item;
    };
    let disposed=false,inCall=false,muted=false,audio=true,cloudVoice=false;
    let generation=0,request=null,recognizer=null,timeout,guard,nativeId='',silent=0,permissionPending=false;
    const mounted=()=>!disposed&&root.isConnected&&(!dialog||dialog.open)&&
      (typeof active==='function'?active():active!==false);
    let watchAudio=false,watchPaused=false;
    let callId='',background=false,startingCall=false,checking=false,resumeTurn=false;
    const held=()=>!disposed&&checking&&retaining?.()===true;
    const paused=key=>!!(key&&callId===key&&inCall&&held());
    const ongoing=key=>!!(key&&inCall&&callId===key&&mounted());
    const inBackground=()=>background&&ongoing(callId);
    const live=()=>mounted()&&(!document.hidden||inBackground());
    // Text responses can finish in memory without holding the microphone.
    const allowBackground=()=>inBackground()||!!(!inCall&&request&&mounted());
    const warm=new AbortController(),voice=window.WFMarkVoice,Engine=window.AudioContext||window.webkitAudioContext;
    const prefs=()=>window.WFVoiceLoudness?.markPreferences?.();
    const enabled=()=>prefs()?.speechEnabled!==false&&prefs()?.speechVolume!==0;
    const available=!!(bridge||Recognition);
    const storedVoice='wow.guide.replyVoice.'+(owner?'owner.'+(preferenceScope||'temporary'):'founder');
    const approvedSamples={"fable":"c46991b58132fa415311ff2a115e5384347f76ee4f0803ed204c49a5b89bd50b","alloy":"11b313885d861a697faf509a28b0a096af15a06c72805c3d66857298c934851d","cedar":"ede4d6d52bb497ad4ca4b258d58c0d8332803da2a1527d70cabdd5e11af67497","verse":"bf73f7800a2e88d3cc9f28679629cb563405b3b51ea1244b1c4632ed962c1bc6","ash":"0e99f72ab59f36e3ea6a88a07d2463fed778622610260f70fbba8bcc7ce9be14","onyx":"130e4d683dc17defd80a20a760bccd90667013baae6169f9b8d36d6071704c0b"};
    const onlineVoices=Object.keys(approvedSamples);
    const choices=companionVoice?['original']:['original',...(bridge&&window.WowRobotCalls?.postMessage?['device']:[]),...(Engine?onlineVoices:[])];
    const isOnlineVoice=()=>!watchAudio&&onlineVoices.includes(chosen);
    const preferred='verse';
    let chosen=choices.includes(preferred)?preferred:'original',speakingLocal=false,voiceFailed=false,canRead=false;
    try{const saved=localStorage.getItem(storedVoice);if(choices.includes(saved))chosen=saved;}catch{}
    let bytes=null,playback=null,greeted=false,written=false,engine=null;
    function unlock(){
      if(!Engine||!enabled()||!audio||!isOnlineVoice()||document.hidden)return;
      try{engine??=new Engine();void engine.resume().catch(()=>{});}catch{}
    }
    function closeEngine(){
      if(engine)void engine.close().catch(()=>{});
      engine=null;
    }
    function unpack(speech){
      if(typeof speech!=='string'||speech.length<512||speech.length>1600000||speech.length%4!==0||!/^[a-zA-Z0-9+/]+={0,2}$/.test(speech))return;
      const raw=atob(speech);
      if(!raw.startsWith('ID3')&&!(raw.charCodeAt(0)===255&&(raw.charCodeAt(1)&224)===224))return;
      const result=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)result[i]=raw.charCodeAt(i);
      return result.buffer;
    }
    audio=enabled();
    if(chosen==='original'&&lang==='ar'&&available&&Engine&&voice&&audio){
      // Only the catalog's verified idle clip is eligible. Never delay a call
      // waiting for the bytes, and never start an audio context on mount.
      void (async()=>{
        const clip=await voice.adminClip('ar','idle',warm.signal);
        if(!clip||warm.signal.aborted)return;
        const data=await voice.audioBytes(clip,warm.signal);
        if(!warm.signal.aborted)bytes=data;
      })().catch(()=>{});
    }
    const id=()=>crypto.randomUUID();
    let bell=null,chimeOn=true;
    try{chimeOn=localStorage.getItem('wow.guide.chime')!=='off';}catch{}
    const chime=button('tone',()=>{
      chimeOn=!chimeOn;chime.setAttribute('aria-pressed',String(chimeOn));
      try{localStorage.setItem('wow.guide.chime',chimeOn?'on':'off');}catch{}
      if(chimeOn){prepareBell();ring();}
    });
    chime.setAttribute('aria-pressed',String(chimeOn));
    function prepareBell(){
      if(!Engine?.prototype?.createOscillator||!chimeOn||!enabled()||document.hidden)return;
      try{bell??=new Engine();void bell.resume().catch(()=>{});}catch{}
    }
    function ring(){
      if(watchAudio)return;
      if(!bell||!chimeOn||!enabled()||!mounted()||(inCall&&(!audio||muted)))return;
      try{
        const start=bell.currentTime;
        for(const [pitch,offset] of [[660,0],[988,.065]]){
          const note=bell.createOscillator(),level=bell.createGain(),at=start+offset;
          note.frequency.value=pitch;
          level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(.035,at+.012);
          level.gain.exponentialRampToValueAtTime(.0001,at+.14);
          note.connect(level);level.connect(bell.destination);
          note.onended=()=>{note.disconnect();level.disconnect();};
          note.start(at);note.stop(at+.15);
        }
      }catch{}
    }
    const call=button('call',()=>start(false)),end=button('end',()=>finish('ended'));
    function setMuted(hold,remote=false){
      if(!inCall||startingCall||muted===hold)return;
      // A media key may resume only a pause it made during this same owner call.
      if(remote&&(!watchAudio||!callId||!live()||held()||(!hold&&!watchPaused)))return;
      muted=hold;watchPaused=remote&&hold;mute.setAttribute('aria-pressed',String(muted));
      if(playback||speakingLocal||['starting','listening','muted'].includes(root.dataset.phase)){cancelTurn();next();}
      if(watchAudio&&callId)try{post('watchState',{requestId:callId,paused:muted,byWatch:watchPaused});}catch{finish('ended');}
    }
    const mute=button('mute',()=>setMuted(!muted),true);
    const sound=button('audio',()=>{
      audio=!audio;sound.setAttribute('aria-pressed',String(audio));
      if(audio)unlock();
      if(!audio&&root.dataset.phase==='speaking'){cancelTurn();next();}
    },true);
    const stop=button('stop',()=>{cancelTurn();next();},true);
    const allow=button('allow',()=>start(true)),cancel=button('cancel',()=>{finish('ready');input.focus();});
    const send=button('send',null,true);send.type='submit';
    root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.setAttribute('aria-label',t('title'));
    status.setAttribute('role','status');meter.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++)meter.append(node('i',''));
    log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.tabIndex=0;log.setAttribute('aria-label',t('title'));
    const stage=node('div','mg-stage'),intro=node('div','mg-intro');
    const drafts=owner&&window.WOWRobotDrafts?.mount?window.WOWRobotDrafts:null;
    let pendingDraft=null,editor=null,shortcuts,closeQuick=()=>false;
    let stopSample=()=>{},sampleButton;
    const details=node('div','mg-info-box');
    details.id='mg-robot-info-'+(owner?'owner':'founder');details.hidden=true;
    if(available&&choices.length>1){
      const set=node('div','mg-sound-options'),row=node('div','mg-sound-list');
      const soundLabel=node('strong','',t('voices'));
      const note=node('span','mg-voice-note');
      set.setAttribute('role','group');set.setAttribute('aria-label',t('voices'));
      let sample;
      sampleButton=button('listenSample',async()=>{
        if(sample){stopSample();return;}
        if(!live()||inCall||!isOnlineVoice()||!enabled()||!Engine||request)return;
        const ctx=new Engine(),controller=new AbortController(),signal=controller.signal;
        sample={ctx,controller,timer:setTimeout(stopSample,14000)};
        sampleButton.textContent=t('stopSample');sampleButton.setAttribute('aria-label',t('stopSample'));
        const name=chosen;
        try{
          await ctx.resume();
          const r=await fetch('/assets/robot-voice-preview/'+name+'.mp3',{signal,redirect:'error',credentials:'omit'});
          if(!r.ok)throw Error('sample');
          const buf=await r.arrayBuffer();
          const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
          if(signal.aborted)return;
          if(digest!==approvedSamples[name])throw Error('sample');
          let decoded=await ctx.decodeAudioData(buf);
          if(window.WFVoiceLoudness?.prepareMarkBuffer)decoded=await window.WFVoiceLoudness.prepareMarkBuffer(decoded,{signal});
          if(signal.aborted||sample?.ctx!==ctx||chosen!==name||!live()||!enabled()||inCall||details.hidden)return;
          const source=ctx.createBufferSource(),gain=ctx.createGain();
          source.buffer=decoded;gain.gain.value=prefs()?.speechVolume??1;gain.connect(ctx.destination);source.connect(gain);
          source.onended=()=>{if(sample?.ctx===ctx)stopSample();};
          source.start(0);
        }catch{if(!signal.aborted){stopSample();note.textContent=t('failedSample');}}
      });
      stopSample=()=>{
        if(!sample)return;
        clearTimeout(sample.timer);sample.controller.abort();
        void sample.ctx.close().catch(()=>{});sample=null;
        sampleButton.textContent=t('listenSample');sampleButton.setAttribute('aria-label',t('listenSample'));
      };
      function showVoice(){
        sampleButton.hidden=inCall||!isOnlineVoice()||!enabled();
        for(const item of row.children)item.setAttribute('aria-pressed',String(item.dataset.sound===chosen));
        note.textContent=t(isOnlineVoice()?'generated':chosen==='device'?'deviceDetails':'recorded');
        notice.textContent=t('note');
      }
      for(const key of choices){
        const item=node('button','mg-btn',labels[key]?t(key):key[0].toUpperCase()+key.slice(1));
        item.type='button';item.dataset.sound=key;
        item.onclick=event=>{
          if(!event.isTrusted||request||!live()||startingCall)return;
          if(inCall&&chosen!==key&&(playback||speakingLocal)){cancelTurn();next();}
          stopSample();chosen=key;voiceFailed=false;showVoice();if(inCall)unlock();
          if(inCall)sound.hidden=chosen==='original'&&(lang!=='ar'||!Engine);
          if(!inCall)phase(available?'ready':'text');
          try{localStorage.setItem(storedVoice,key);}catch{}
        };
        row.append(item);
      }
      showVoice();set.append(soundLabel,row,note,sampleButton);details.append(set);
    }

    const devices=window.WowRobotWatch;
    let companion=null;
    if(devices?.postMessage){
      const setting=storedVoice.replace('replyVoice','watchReady');
      const words={
        watch:['تنبيه الساعة','Watch alerts','Saat bildirimi','Alerte montre','Часы'],
        test:['تجربة التنبيه','Test alert','Bildirim dene','Tester','Проверить'],
        output:['صوت السيارة والسماعات','Car and speaker audio','Araç ve hoparlör sesi','Sortie voiture et audio','Аудиовыход и автомобиль'],
        ready:['تنبيه عند جاهزية الرد بالخلفية، دون محتوى المحادثة.','A private alert when a reply is ready in the background.','Arka plandaki yanıt için içeriksiz uyarı.','Notification discrète quand la réponse est prête en arrière-plan.','Оповещение о готовом ответе в фоне без текста переписки.'],
        sync:['لساعة هواوي، فعّل إشعارات التطبيق في «الصحة من هواوي».','For Huawei, enable app notifications in Huawei Health.','Huawei için uygulama bildirimlerini Huawei Sağlık içinde açın.','Sur Huawei, activez les notifications dans Huawei Santé.','Включите уведомления приложения в Huawei Health.'],
        posted:['نشر الهاتف التنبيه. تأكّد من ظهوره على الساعة.','Phone alert posted. Check your watch.','Bildirim telefonda gösterildi. Saatinizi kontrol edin.','Notification publiée. Vérifiez la montre.','Уведомление отправлено на телефон. Проверьте часы.'],
        blocked:['فعّل إشعارات التطبيق في إعدادات الهاتف أولًا.','Allow app notifications on your phone first.','Önce telefonunuzda uygulama bildirimlerine izin verin.','Autorisez les notifications sur le téléphone.','Разрешите уведомления на телефоне.'],
        unavailable:['تعذّرت التجربة الآن. حاول بعد قليل.','Test unavailable. Try again shortly.','Kısa bir süre sonra tekrar deneyin.','Réessayez dans un instant.','Повторите попытку позже.'],
        manual:['وأنت متوقّف، اختر سماعات السيارة من مخرج الوسائط في الهاتف.','While parked, choose the car in the phone’s media output menu.','Park halindeyken telefonun medya çıkışında aracınızı seçin.','À l’arrêt, choisissez la voiture dans les sorties audio du téléphone.','На стоянке выберите автомобиль в меню вывода звука телефона.'],
        on:['مفعّل','On','Açık','Activée','Вкл.'],off:['متوقّف','Off','Kapalı','Désactivée','Выкл.']
      };
      const label=k=>words[k][idx],group=node('div','mg-companion'),row=node('div','mg-companion-row');
      const help=node('small','mg-note',label('ready')+' '+label('sync')),result=node('span','mg-companion-state');
      result.setAttribute('role','status');result.hidden=true;
      const control=(key,path)=>{
        const item=node('button','mg-btn');item.type='button';item.dataset.device=key;
        const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',path);svg.append(p);item.append(svg,node('span','mg-label',label(key)));
        return item;
      };
      const toggle=control('watch','M8 5l1-3h6l1 3M8 19l1 3h6l1-3M5 9q0-4 4-4h6q4 0 4 4v6q0 4-4 4H9q-4 0-4-4ZM12 9v3l2 1');
      const test=control('test',paths.tone),out=control('output','M3 11l2-6h14l2 6v8h-3v-2H6v2H3ZM4 11h16M6 14h2M16 14h2');
      let opted=false,permit='',pending='',expiry,timer;
      try{opted=localStorage.getItem(setting)==='on';}catch{}
      const state=()=>{toggle.setAttribute('aria-pressed',String(opted));toggle.querySelector('span').textContent=label('watch')+' · '+label(opted?'on':'off');};
      state();
      const done=event=>{
        const kind=pending;
        if(!kind||disposed)return;
        clearTimeout(timer);permit=pending='';test.disabled=out.disabled=false;
        if(kind==='ready'||!mounted()||document.hidden)return;
        const code=event.data;
        result.hidden=kind==='output'&&code==='opened';
        result.textContent=result.hidden?'':label(kind==='output'?'manual':['posted','blocked'].includes(code)?code:'unavailable');
      };
      devices.onmessage=done;
      function issue(kind){
        if(disposed||pending||!mounted()||checking)return;
        if(kind==='ready'?!opted||!document.hidden:document.hidden||details.hidden)return;
        permit=pending=kind;expiry=performance.now()+3000;
        test.disabled=out.disabled=true;
        timer=setTimeout(()=>done({data:'unavailable'}),4000);
        try{devices.postMessage(kind);}catch{done({data:'unavailable'});}
      }
      toggle.onclick=e=>{
        if(!e.isTrusted||!live()||details.hidden)return;
        opted=!opted;state();result.hidden=true;
        try{localStorage.setItem(setting,opted?'on':'off');}catch{}
      };
      test.onclick=e=>{if(e.isTrusted)issue('test');};
      out.onclick=e=>{if(e.isTrusted)issue('output');};
      row.append(toggle,test);group.append(row,help,out,result);details.append(group);
      companion={
        allow:kind=>{
          if(!permit||kind!==permit||performance.now()>expiry||!mounted()||checking)return false;
          permit='';
          return kind==='ready'?opted&&document.hidden:!document.hidden&&!details.hidden&&document.hasFocus();
        },
        ready:()=>issue('ready'),
        dispose:()=>{clearTimeout(timer);permit=pending='';if(devices.onmessage===done)devices.onmessage=null;}
      };
      watchTarget=companion;
    }

    details.append(notice);
    const info=button('info',()=>{stopSample();if(sampleButton)sampleButton.hidden=inCall||!isOnlineVoice()||!enabled();details.hidden=!details.hidden;info.setAttribute('aria-expanded',String(!details.hidden));if(!details.hidden)stage.scrollTop=0;},true);
    if(choices.length>1){
      info.title=t('voices')+' · '+info.title;
      info.setAttribute('aria-label',info.title);
      info.querySelector('path').setAttribute('d','M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m7 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0');
    }
    info.setAttribute('aria-controls',details.id);info.setAttribute('aria-expanded','false');
    name.append(node('strong','',t('title')),status);head.append(name,meter,info,call);
    controls.append(mute,sound,stop,end);
    consent.append(node('span','',t('provider')),allow,cancel);consent.hidden=true;
    input.type='text';if(!owner)input.maxLength=400;input.placeholder=t('hint');input.dir='auto';
    input.setAttribute('aria-label',t('hint'));input.autocomplete='off';input.enterKeyHint='send';
    intro.append(portrait.avatar,consent);stage.append(details,intro,log);
    form.append(input,send);root.append(head,stage,controls,form);host.append(root);
    const tips=!owner&&window.WFMarkGuideHelp?.topics?.(lang)?.filter(x=>['create-company','owner-invite','devices','server-health'].includes(x.id));
    if(drafts||tips?.length){
      shortcuts=node('div','mg-shortcuts');
      const panel=node('div','mg-choices');
      const toggle=button('quick',()=>setQuick(panel.hidden));
      panel.id=owner?'wowOwnerQuickChoices':'markGuideQuickChoices';panel.hidden=true;
      toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);
      function setQuick(open){
        panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
        if(open&&document.activeElement===input)input.blur();
      }
      closeQuick=()=>{
        if(panel.hidden)return false;
        setQuick(false);return true;
      };
      if(tips?.length)for(const topic of tips){
        const choice=node('button','mg-btn',topic.title);choice.type='button';choice.dataset.help=topic.id;
        choice.onclick=()=>{
          if(!live()||inCall||request||editor)return;
          setQuick(false);line('question',topic.title);line('answer',topic.answer);toggle.focus({preventScroll:true});
        };
        panel.append(choice);
      }
      if(drafts)for(const key of ['proforma','team','group','employee']){
        const choice=button(key,()=>{
          setQuick(false);
          const draft=key==='proforma'?{kind:key}:{kind:'message',recipient:key==='team'?t('teamName'):''};
          review(draft,toggle);
          if(key!=='proforma'){
            const who=editor?.review.querySelector('input');
            if(who)who.placeholder=t(key+'Hint');
          }
        });
        panel.append(choice);
      }
      if(owner&&delivery?.ledger&&window.WOWRobotActions&&window.WOWRobotSpeech){
        const ledger=node('button','mg-btn mg-ledger-open',window.WOWRobotActions.menuLabel(lang));
        ledger.type='button';ledger.dataset.guide='accountingActions';
        ledger.onclick=()=>{
          if(!live()||request||editor||inCall||quoteSession)return;
          setQuick(false);beginQuote({kind:'menu',items:[]});
        };
        panel.append(ledger);
      }
      input.addEventListener('focus',closeQuick);
      stage.addEventListener('pointerdown',closeQuick);
      shortcuts.append(panel,toggle,chime);
      root.insertBefore(shortcuts,form);
      dialog?.addEventListener('cancel',cancelReview,true);
    }
    if(!shortcuts)details.append(chime);
    function cancelReview(event){
      if(event.target===dialog&&closeQuick()){
        event.preventDefault();event.stopImmediatePropagation();
        shortcuts.querySelector('.mg-quick').focus({preventScroll:true});return;
      }
      if(!editor||event.target!==dialog)return;
      event.preventDefault();event.stopImmediatePropagation();
      closeReview();
    }
    function closeReview(){
      const current=editor;
      if(!current)return;
      editor=null;clearInterval(guard);
      try{current.handle?.dispose();}catch{/* Always release the private form on sign-out. */}
      current.review.remove();current.bar.remove();
      if(!disposed){
        form.hidden=false;phase(available?'ready':'text');
        stage.scrollTop=stage.scrollHeight;
        if(live())(current.trigger||input).focus({preventScroll:true});
      }
    }
    function review(draft,trigger){
      if(!owner||editor||!live()||request||!['proforma','message'].includes(draft?.kind))return;
      // A draft must never share a live microphone or the assistant's history.
      finish('review');
      if(!drafts){phase('draftError');return;}
      const review=node('section','mg-review'),area=node('div','mg-editor');
      const bar=node('div','mg-draft-bar'),warning=node('small','mg-warning',t('unsaved'));
      review.tabIndex=-1;review.setAttribute('aria-label',t(draft.kind));
      review.append(warning,area);
      bar.append(button('dismiss',closeReview));
      const current=editor={review,bar,trigger};
      stage.append(review);root.append(bar);form.hidden=true;phase('review');
      try{
        const access=()=>editor===current&&live()&&delivery?.allowed()===true;
        const channel=delivery&&draft.kind==='message'?{
          allowed:access,
          request:(action,payload)=>{if(!access())throw Error('ACCESS_DENIED');return delivery.request(action,payload);},
          onSent:({recipient})=>{
            if(!access())return;
            closeReview();
            line('answer',t('sentTo')+' '+recipient);
            ring();
          }
        }:undefined;
        current.handle=drafts.mount({host:area,active:()=>editor===current&&live(),language:lang,draft,delivery:channel,
          onQuote:draft.kind==='proforma'&&delivery?.customers&&drafts.quoteFlow&&access()?data=>{
            if(!live()||document.hidden)return;
            closeReview();beginQuote(data);
          }:undefined});
        if(!current.handle?.dispose)throw Error('NO_DRAFT_EDITOR');
        watch();
        review.focus({preventScroll:true});review.scrollIntoView({block:'start',behavior:'instant'});
      }catch{closeReview();phase('draftError');}
    }
    let quoteSession=null,voiceReview=null,submittingQuote=false;
    function closeQuote(){
      const prev=quoteSession;
      quoteSession=voiceReview=null;submittingQuote=false;
      prev?.dispose();
    }
    function quotePrompt(text){
      if(disposed||!mounted()||submittingQuote)return;
      if(document.hidden)companion?.ready();
      if(inCall&&!muted&&live()){
        cancelTurn();
        // Fixed, short prompts stay on the device. Never speak the literal
        // confirmation phrase to the recognizer, or private line items aloud.
        if(callId&&bridge&&audio&&enabled()&&canRead){
          speakLocal(text);return;
        }
        ring();next();
      }else{
        phase(inCall?'muted':available?'ready':'text');
      }
    }
    function beginQuote(draft){
      if(!owner||!drafts?.quoteFlow||!live()||editor||request||submittingQuote)return;
      closeQuote();cancelTurn();closeQuick();
      const launch=draft.kind==='proforma'?drafts.quoteFlow:window.WOWRobotActions?.mount;
      if(!launch)return;
      quoteSession=launch({
        host:stage,draft,language:lang,delivery,scope:preferenceScope,
        active:mounted,visible:()=>!checking&&!host.inert&&document.hasFocus()&&!!host.getClientRects().length,
        voice:()=>inCall&&!muted,onPrompt:quotePrompt,
        onEdit(data){closeQuote();review(data);},
        onNext(text){closeQuote();void submit(text);},
        onClose(message,sent){
          closeQuote();
          if(!mounted())return;
          line('answer',message);
          if(sent)ring();
          if(sent&&document.hidden)companion?.ready();
          quotePrompt(sent?message.split(' · ')[0]:message);
        },
        onBusy(busy){
          submittingQuote=busy;
          if(disposed)return;
          if(busy){cancelTurn();phase('thinking');stop.disabled=true;}
          else phase(inCall?'starting':available?'ready':'text');
        }
      });
      placePortrait();phase(inCall?'starting':available?'ready':'text');watch();
      void quoteSession.refresh();
    }
    function suspendQuote(){
      voiceReview=null;quoteSession?.pause();
    }
    function resumeQuote(){
      if(!disposed&&!checking&&!document.hidden&&mounted()&&quoteSession&&!submittingQuote)void quoteSession.refresh(false);
    }

    function placePortrait(){
      const destination=log.childElementCount||quoteSession?head:intro;
      if(portrait.avatar.parentElement!==destination)destination.prepend(portrait.avatar);
    }
    const viewport=window.visualViewport;
    function fitKeyboard(){
      if(!dialog?.classList.contains('mg-window')||!viewport||disposed)return;
      dialog.style.setProperty('--mg-height',Math.round(viewport.height)+'px');
      dialog.style.setProperty('--mg-offset',Math.round(viewport.offsetTop)+'px');
    }
    fitKeyboard();
    viewport?.addEventListener('resize',fitKeyboard);
    viewport?.addEventListener('scroll',fitKeyboard);
    function phase(key){
      root.classList.toggle('mg-in-call',inCall);root.dataset.phase=key;status.textContent=t(key==='listening'&&voiceFailed?'unavailableAudio':written&&key==='listening'?'written':key);
      if(watchAudio)status.textContent=['الساعة','Watch','Saat','Montre','Часы'][idx]+' · '+status.textContent;
      if(!speakingLocal&&isOnlineVoice()&&['ready','speaking'].includes(key))status.textContent=t('aiReply')+' · '+chosen[0].toUpperCase()+chosen.slice(1);
      if(companionVoice&&key==='text')status.textContent=t('voiceHub');
      const busy=key==='thinking',talking=key==='speaking';
      if(editor||quoteSession||busy||inCall||!consent.hidden)closeQuick();
      if(shortcuts)shortcuts.hidden=!!editor||!!quoteSession||busy||inCall||!consent.hidden;
      call.hidden=!!editor||inCall||!available||!consent.hidden;call.disabled=busy;
      info.hidden=watchAudio||(inCall&&startingCall)||!!editor||!consent.hidden;info.disabled=busy;
      if(info.hidden||busy){stopSample();details.hidden=true;info.setAttribute('aria-expanded','false');}
      meter.hidden=!inCall;
      intro.hidden=!!editor||!!quoteSession||!!log.childElementCount&&consent.hidden;
      controls.hidden=!inCall&&!busy;
      mute.disabled=startingCall;input.disabled=startingCall;
      mute.hidden=end.hidden=!inCall;sound.hidden=!inCall||!watchAudio&&chosen==='original'&&(lang!=='ar'||!Engine);
      // Keep End and Mute in place between spoken turns.
      stop.hidden=!inCall&&!busy;stop.disabled=!busy&&!talking;send.disabled=busy||startingCall;
      mute.setAttribute('aria-pressed',String(muted));sound.setAttribute('aria-pressed',String(audio));
    }
    function line(kind,text){
      const row=node('div','mg-row mg-'+kind,text);row.dir='auto';
      log.append(row);while(log.childElementCount>40)log.firstChild.remove();
      placePortrait();intro.hidden=consent.hidden;stage.scrollTop=stage.scrollHeight;
    }
    function post(action,options={}){
      bridge.postMessage(JSON.stringify({action,lang:locale,requestId:nativeId||id(),...options}));
    }
    function stopRecording(){
      portrait.rest();
      if(!playback)return;
      const {context,source,controller}=playback;playback=null;
      controller.abort();
      if(source){source.onended=null;try{source.stop();source.disconnect();}catch{}}
      if(context!==engine)void context.close().catch(()=>{});
    }
    async function playRecording(hello,online){
      const mark=++generation;
      function done(failed=false){
        if(mark!==generation)return;
        clearTimeout(timeout);stopRecording();
        if(failed&&!hello){written=true;voiceFailed=!!online;}
        if(hello&&live()&&inCall&&!muted)listen();else next();
      }
      try{
        const context=online&&engine?engine:new Engine(),controller=new AbortController();
        const turn=playback={context,controller};
        phase(hello||online?'speaking':'thinking');
        timeout=setTimeout(()=>done(true),hello?3200:5500);
        // Check every recording before playing any of the guide.
        const [,parts]=await Promise.all([context.resume(),online?[online]:hello?[bytes.slice(0)]:recordings(controller.signal)]);
        const buffers=await Promise.all(parts.map(buffer=>context.decodeAudioData(buffer)));
        if(online&&window.WFVoiceLoudness?.prepareMarkBuffer)buffers[0]=await window.WFVoiceLoudness.prepareMarkBuffer(buffers[0],{signal:controller.signal});
        if(mark!==generation||playback!==turn)return;
        clearTimeout(timeout);timeout=setTimeout(()=>done(true),online?Math.min(98000,2500+Math.ceil((buffers[0]?.duration||75)*1000)):hello?2400:21000);
        const gain=context.createGain();
        gain.gain.value=prefs()?.speechVolume??1;gain.connect(context.destination);
        let i=0;
        function playPart(){
          if(mark!==generation||turn!==playback)return;
          if(!live()||!enabled()||!audio)return done(true);
          if(i===buffers.length)return done();
          phase('speaking');
          const source=turn.source=context.createBufferSource();
          source.buffer=buffers[i++];source.connect(gain);source.onended=playPart;
          // Stop in the pause immediately after «أهلين».
          if(hello)source.start(0,0,0.73);else source.start(0);
          portrait.track(context,gain);
        }
        playPart();
      }catch{done(true);}
    }
    function watchSpeech(delay){
      const mark=generation;
      clearTimeout(timeout);
      timeout=setTimeout(()=>{
        if(mark!==generation||!speakingLocal)return;
        voiceFailed=written=true;cancelTurn();next();
      },delay);
    }
    function speakLocal(answer){
      speakingLocal=true;written=false;voiceFailed=false;
      nativeId=id();phase('speaking');
      watchSpeech(12000);
      try{post('speakLocal',{text:answer,volume:Math.min(1,Math.max(0,prefs()?.speechVolume??1))});}
      catch{voiceFailed=written=true;cancelTurn();next();}
    }
    function cancelTurn(revoke=false){
      speakingLocal=false;delete root.dataset.localVoice;
      generation++;clearTimeout(timeout);request?.abort();request=null;permissionPending=false;
      stopRecording();
      if(recognizer){const r=recognizer;recognizer=null;try{r.abort();}catch{}}
      if(bridge&&(nativeId||revoke)){
        try{post('stop',{end:revoke});}catch{}
        nativeId='';
      }
    }
    function finish(reason){
      if(submittingQuote)suspendQuote();
      cancelTurn(inCall||disposed);closeEngine();clearInterval(guard);inCall=muted=cloudVoice=false;
      resumeTurn=false;
      if(activeSession===ongoing)activeSession=pausedSession=null;
      callId='';watchPaused=watchAudio=canRead=false;background=startingCall=false;
      consent.hidden=true;phase(reason);
    }
    function watch(){
      clearInterval(guard);
      guard=setInterval(()=>{if(!mounted()&&!held())dispose();},400);
    }
    function setChecking(block){
      if(disposed||checking===block)return;
      checking=block;
      if(block){
        suspendQuote();
        if(!held())return dispose();
        // A dialog may temporarily take focus for microphone permission.
        // Never replay a submitted question or invent a new call on return.
        if(startingCall)return;
        resumeTurn=inCall&&!muted;
        if(request&&!input.value)input.value=log.querySelector('.mg-question:last-child')?.textContent||'';
        if(request||inCall){cancelTurn();phase(inCall?'starting':'ready');}
        return;
      }
      if(!mounted())return dispose();
      resumeQuote();
      if(resumeTurn&&inCall&&!startingCall){resumeTurn=false;next();}
      else if(pendingDraft&&!document.hidden)hidden();
    }
    function next(){
      if(!mounted()||inCall&&!live())return finish('ended');
      if(!inCall){clearInterval(guard);phase(available?'ready':'text');return;}
      if(muted){phase('muted');return;}
      phase('starting');
      const mark=generation;
      timeout=setTimeout(()=>{if(mark===generation&&live())listen();},220);
    }
    function failure(reason){
      if(reason==='silence'||reason==='no-speech'){
        if(++silent<3){cancelTurn();next();return;}
        return finish('ended');
      }
      const alternate=!cloudVoice&&['language-not-supported','unsupported'].includes(reason);
      finish(['permission','not-allowed','service-not-allowed'].includes(reason)?'denied':'text');
      if(alternate&&live()&&navigator.onLine!==false)offer();
    }
    function offer(){
      consent.hidden=false;phase('ready');allow.focus();
    }
    function start(remote){
      if(document.hidden||!live()||editor||inCall||request||!available||activeSession)return;
      prepareBell();
      stopSample();unlock();if(!remote){greeted=false;voiceFailed=false;}
      if(!bridge&&!remote&&!('processLocally' in Recognition.prototype)){
        if(navigator.onLine===false)return finish('text');
        return offer();
      }
      consent.hidden=true;cloudVoice=remote;inCall=true;written=false;silent=0;permissionPending=!!bridge;
      watch();
      if(bridge&&window.WowRobotCalls?.postMessage){
        startingCall=true;callId=id();activeSession=ongoing;pausedSession=paused;phase('starting');
        timeout=setTimeout(()=>{if(startingCall)finish('ended');},60000);
        try{post('begin',{requestId:callId,...(owner?{watchAudio:true,watchStandby:true}:{})});}catch{finish('ended');}
        return;
      }
      beginListening();
    }
    function beginListening(){
      if(!inCall||!live())return finish('ended');
      if(quoteSession){resumeQuote();next();return;}
      if(!watchAudio&&chosen==='original'&&bytes&&!greeted&&audio&&enabled()){greeted=true;void playRecording(true);}else listen();
      if(inCall)mute.focus({preventScroll:true});
    }
    function listen(){
      if(!live()||!inCall||muted||startingCall||submittingQuote)return;
      voiceReview=quoteSession?.ticket()||null;
      phase('starting');
      const mark=++generation;
      timeout=setTimeout(()=>{if(mark===generation)finish('ended');},45000);
      try{
        if(bridge){nativeId=id();post(cloudVoice?'listenPhone':'listen');return;}
        const r=recognizer=new Recognition();
        r.lang=locale;r.continuous=false;r.interimResults=false;
        if(!cloudVoice){
          r.processLocally=true;
          if(r.processLocally!==true){finish('text');offer();return;}
        }
        const current=()=>mark===generation&&recognizer===r&&live();
        r.onstart=()=>{if(current())phase('listening');};
        r.onresult=e=>{
          if(!current())return;
          const result=e.results[e.resultIndex||0];if(!result?.isFinal)return;
          hear(result[0]?.transcript);
        };
        r.onerror=e=>{if(current())failure(e.error);};
        r.onend=()=>{if(current())failure('silence');};
        r.start();
      }catch{finish('text');}
    }
    // Stop phrases are local commands only for a final recognition turn.
    // Never search inside dictated messages or treat a typed sentence as a hang-up.
    function endCommand(text){
      const s=String(text||'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'')
        .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      return /^(?:(?:لو سمحت |من فضلك )?(?:يا (?:واو|مارك|روبوت|ربوت|واو ربوت|مارك ربوت) )?(?:سكر|اغلق|اقفل|انهي|انه|وقف|نهي|انها[ء]?)(?: (?:المكالمه|المكالمة|الاتصال|الخط|المحادثة|المحادثه|الميكروفون|الميكرفون))?(?: لو سمحت| من فضلك| شكرا)?|(?:please )?(?:hang up|end (?:the )?call|stop listening|close)(?: please)?|(?:aramayi |gorusmeyi )?(?:kapat|bitir)|raccroche|termine l appel|заверши звонок|положи трубку)$/u.test(s);
    }
    function hear(text){
      if(!live()||!inCall||muted)return;
      if(!String(text||'').trim())return failure('silence');
      if(endCommand(text))return finish('ended');
      silent=0;void submit(text,true);
    }
    async function submit(value,spokenTurn=false){
      const question=String(value||'').trim().slice(0,400);
      // Never truncate a dictated amount, a note or a condition into a different command.
      if(owner&&String(value||'').trim().length>400){
        suspendQuote();
        const warning=['قسّم الطلب إلى جمل أقصر.','Use a shorter request.','Daha kısa bir istek söyleyin.','Raccourcissez la demande.','Сократите запрос.'][idx];
        line('answer',warning);quotePrompt(warning);return;
      }
      if(!question||editor||request||!live()||startingCall||submittingQuote)return;
      if(quoteSession){
        const ticket=spokenTurn&&String(value).trim().length<=400?voiceReview:null;
        voiceReview=null;
        cancelTurn();
        quoteSession.turn(question,ticket);return;
      }
      if(owner&&drafts?.parseQuote&&drafts?.quoteFlow){
        const format=/(?:\s+|^)(?:pdf|بي دي اف|بي دي إف)(?:[.!،]*)$/iu;
        const afterTitle=/(بر[و]?ف[و]?رم[ةها]|عرض سعر|pro ?forma(?: invoice)?|quote)\s+(?:بصيغة\s+|مع\s+)?(?:ملف\s+)?(?:pdf|بي دي اف|بي دي إف)(?=\s|$)/iu;
        const afterSend=/((?:[اأ]رسلها|[اإ]بعثها|ابعتها))\s+(?:بصيغة\s+|مع\s+)?(?:ملف\s+)?(?:pdf|بي دي اف|بي دي إف)(?= بعد |$)/iu;
        const pdf=format.test(question)||afterTitle.test(question)||afterSend.test(question);
        const plain=pdf?question.replace(afterTitle,'$1').replace(afterSend,'$1').replace(format,'').trim():question;
        const prepared=drafts.parseQuote(plain);
        if(prepared){beginQuote(pdf?{...prepared,format:'pdf'}:prepared);return;}
        if(delivery?.ledger&&window.WOWRobotActions&&window.WOWRobotSpeech){
          const action=window.WOWRobotActions.parse(question);
          if(action){beginQuote(action);return;}
        }
      }
      if(owner&&!document.hidden){
        const target=window.WOWOwnerGuide?.command?.(question);
        if(drafts&&(target==='proforma'||target==='message'))return review({kind:target});
        if(target&&navigate?.(target)===true)return;
      }
      cancelTurn();consent.hidden=true;phase('thinking');watch();
      line('question',question);
      const mark=generation,controller=request=new AbortController();
      let answer,clip,draft,speech,offline=false;
      const voiceRequest=inCall&&isOnlineVoice()&&audio&&enabled()&&!muted?chosen:null;
      try{
        if(navigator.onLine!==false){
          timeout=setTimeout(()=>controller.abort(),25000);
          const deadline=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}));
          const result=await Promise.race([deadline,ask({question,lang,history:history.slice(-2),requestId:id(),...(voiceRequest?{voice:voiceRequest}:{})},controller.signal)]);
          if(!controller.signal.aborted){
            if(typeof result?.answer==='string'){answer=result.answer.trim();clip=result.clip;if(voiceRequest)speech=unpack(result.speech);}
            if(owner&&result?.draft)draft=result.draft;
          }
        }
      }catch{/* Never expose server errors or request details. */}
      if(mark!==generation)return;
      clearTimeout(timeout);request=null;
      if(!mounted())return dispose();
      if(document.hidden&&inCall&&!inBackground())return finish('ended');
      if(draft){
        if(!Array.isArray(draft)&&['proforma','message'].includes(draft.kind)){
          if(draft.kind==='proforma'&&drafts?.quoteFlow&&live()){
            beginQuote(draft);return;
          }
          if(answer)line('answer',answer.slice(0,800));
          if(document.hidden){
            // Stop capture now, display the private editor only after return.
            finish('review');pendingDraft=draft;watch();ring();companion?.ready();
          }else{review(draft);if(editor)ring();}
        }else finish('draftError');
        return;
      }
      if(!answer){
        offline=true;try{answer=local?.(question,lang)?.trim();}catch{}
      }
      if(!answer){finish('error');if(!input.value)input.value=question;return;}
      answer=answer.slice(0,800);line('answer',offline?t('local')+' · '+answer:answer);
      if(!offline){history.push({question,answer});if(history.length>2)history.shift();}
      if(document.hidden&&!offline)companion?.ready();
      const calls=!owner&&lang==='ar'&&(clip==='calls'||answer===callsText);
      written=true;voiceFailed=false;
      if(voiceRequest&&inCall&&audio&&!muted&&enabled()){
        if(speech){written=false;void playRecording(false,speech);return;}
        voiceFailed=true;
      }
      if(inCall&&audio&&!muted&&enabled()&&(watchAudio||chosen==='device')&&callId&&bridge){
        if(canRead){speakLocal(answer);return;}
        voiceFailed=true;
      }
      ring();
      if(inCall&&audio&&!muted&&enabled()&&calls&&Engine&&chosen==='original'){
        if(!answer.includes(callsText))line('answer',t('title')+' · '+callsText);
        written=false;void playRecording(false);
      }else next();
    }
    form.onsubmit=e=>{
      e.preventDefault();if(editor||request||startingCall||e.isComposing||!live()||!input.value.trim())return;
      prepareBell();const text=input.value;input.value='';void submit(text);
    };
    function message(event){
      let msg;try{msg=JSON.parse(event.data);}catch{return;}
      if(held()&&msg?.requestId===callId&&callId&&msg.type==='ended')return finish('ended');
      if(!mounted()||!inCall)return;
      if(callId&&msg?.requestId===callId){
        if(msg.type==='ended')return finish('ended');
        if(watchAudio&&(msg.type==='watchPause'||msg.type==='watchPlay')){
          return setMuted(msg.type==='watchPause',true);
        }
        if(msg.type!=='begun'||!startingCall)return;
        clearTimeout(timeout);startingCall=permissionPending=false;
        background=msg.background===true;canRead=msg.speakLocal===true;
        watchAudio=owner&&msg.watchAudio===true&&background&&canRead;
        if(watchAudio&&msg.watchStandby===true){
          muted=watchPaused=true;
          mute.setAttribute('aria-pressed','true');phase('muted');
          return;
        }
        mute.setAttribute('aria-pressed','false');
        return beginListening();
      }
      if(!nativeId||msg?.requestId!==nativeId)return;
      if(!live())return finish('ended');
      if(speakingLocal){
        if(msg.type==='speaking'){if(!root.dataset.localVoice)watchSpeech(122000);root.dataset.localVoice='active';return;}
        if(!['spoken','speechUnavailable','error'].includes(msg.type))return;
        clearTimeout(timeout);nativeId='';speakingLocal=false;delete root.dataset.localVoice;
        voiceFailed=written=msg.type!=='spoken';
        next();return;
      }
      if(msg.type==='listening'){permissionPending=false;phase('listening');}
      if(msg.type==='transcript'){nativeId='';hear(msg.text);}
      if(msg.type==='error')failure(msg.code);
    }
    const awaitingPermission=()=>!!(inCall&&permissionPending&&(startingCall||nativeId)&&root.dataset.phase==='starting');
    function blur(){
      suspendQuote();stopSample();
      // Android permission dialogs blur the WebView before the service starts.
      if(held()||awaitingPermission()||allowBackground())return;
      if(inCall||!consent.hidden||request)finish(inCall?'ended':'ready');
    }
    function hidden(){
      stopSample();
      if(held())return;
      if(!mounted())return dispose();
      if(document.hidden){
        suspendQuote();
        if(!awaitingPermission()&&!editor&&!allowBackground())finish('ended');
      }else if(quoteSession){resumeQuote();}else if(pendingDraft){
        const draft=pendingDraft;pendingDraft=null;review(draft);
      }
    }
    function preferencesChanged(){
      if(!enabled())stopSample();
      if(!enabled()&&audio){audio=false;sound.setAttribute('aria-pressed','false');
        if(root.dataset.phase==='speaking'){cancelTurn();next();}
      }
    }
    function dispose(){
      if(disposed)return;
      stopSample();if(bell){void bell.close().catch(()=>{});bell=null;}pendingDraft=null;
      disposed=true;closeQuote();finish('ended');closeReview();warm.abort();bytes=null;history.length=0;input.value='';log.replaceChildren();root.remove();
      dialog?.removeEventListener('cancel',cancelReview,true);
      if(widgetTarget===widgetStart)widgetTarget=null;
      if(watchTarget===companion)watchTarget=null;
      companion?.dispose();
      if(bridge?.onmessage===message)bridge.onmessage=null;
      viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);
      window.removeEventListener('focus',resumeQuote);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',dispose);
      window.removeEventListener('wf-robot-preferences',preferencesChanged);
      document.removeEventListener('visibilitychange',hidden);dialog?.removeEventListener('close',dispose);
    }
    // Same start path as the Call button. A launcher gesture must never queue
    // behind a message, a private draft, a second call or an access check.
    function widgetStart(typing=false){
      if(!typing&&(!bridge||!window.WowRobotCalls?.postMessage)||!live()||document.hidden||
        !document.hasFocus()||checking||host.inert||!dialog?.open||!root.getClientRects().length)return false;
      if(editor||quoteSession||pendingDraft||request||inCall||activeSession||!consent.hidden)return true;
      if(typing){
        closeQuick();stopSample();details.hidden=true;info.setAttribute('aria-expanded','false');
        input.focus({preventScroll:true});
        return document.activeElement===input;
      }
      if(input.value.trim())return true;
      if(!details.hidden){details.hidden=true;info.setAttribute('aria-expanded','false');}
      start(false);
      return true;
    }
    if(bridge)bridge.onmessage=message;
    widgetTarget=widgetStart;
    window.addEventListener('focus',resumeQuote);window.addEventListener('blur',blur);window.addEventListener('pagehide',dispose);
    window.addEventListener('wf-robot-preferences',preferencesChanged);
    document.addEventListener('visibilitychange',hidden);dialog?.addEventListener('close',dispose);
    phase(available?'ready':'text');return {dispose,awaitingPermission,allowBackground,setChecking};
  }
  window.WFMarkGuideCall=Object.freeze({startFromWidget:()=>widgetTarget?.()===true,startTypingFromWidget:()=>widgetTarget?.(true)===true,watchAllowed:kind=>watchTarget?.allow(kind)===true});
  window.WFMarkGuide=Object.freeze({mount,callsText,callActive:key=>activeSession?.(key)===true,callPaused:key=>pausedSession?.(key)===true});
})();
