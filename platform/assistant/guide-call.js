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
    creatorCredit:['تطوير المهندس معتز بالله حاج شعبان','Developed by engineer Moataz Billah Haj Shaaban','Geliştiren mühendis Moataz Billah Haj Shaaban','Développé par l’ingénieur Moataz Billah Haj Shaaban','Разработчик — инженер Муатаз Биллах Хадж Шаабан'],
    title:['واو ربوت','WOW Robot','WOW Robot','WOW Robot','WOW Robot'],
    proforma:['بروفرما','Proforma','Proforma','Proforma','Проформа'],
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
    audio:['تسجيلات واو ربوت','WOW Robot recordings','WOW Robot kayıtları','Enregistrements de WOW Robot','Записи WOW Robot'],
    stop:['مقاطعة','Interrupt','Durdur','Interrompre','Прервать'],
    starting:['تجهيز الميكروفون…','Preparing microphone…','Mikrofon hazırlanıyor…','Préparation du micro…','Включение микрофона…'],
    listening:['أسمعك الآن','Listening','Dinliyorum','Je vous écoute','Слушаю'],
    written:['الرد مكتوب · أستمع لسؤالك','Written reply · Listening','Yanıt yazılı · Dinliyorum','Réponse écrite · Je vous écoute','Ответ текстом · Слушаю'],
    recorded:['الصوت للتسجيلات المتاحة فقط.','Audio is limited to recorded replies.','Ses yalnızca kayıtlı yanıtlarda mevcuttur.','Audio limité aux réponses enregistrées.','Озвучены только записанные ответы.'],
    thinking:['أفكّر…','Thinking…','Düşünüyorum…','Réflexion…','Думаю…'],
    speaking:['واو ربوت يتحدث','WOW Robot is speaking','WOW Robot konuşuyor','WOW Robot parle','WOW Robot говорит'],
    muted:['الميكروفون مكتوم','Microphone muted','Mikrofon kapalı','Micro coupé','Микрофон выключен'],
    text:['الصوت غير متاح. يمكنك الكتابة.','Voice unavailable. You can type.','Ses kullanılamıyor. Yazabilirsiniz.','Voix indisponible. Écrivez votre question.','Голос недоступен. Можно написать.'],
    denied:['لم يُسمح بالميكروفون. يمكنك الكتابة.','Microphone not permitted. You can type.','Mikrofon izni yok. Yazabilirsiniz.','Micro non autorisé. Écrivez votre question.','Нет доступа к микрофону. Можно написать.'],
    ended:['انتهت المكالمة','Call ended','Arama bitti','Appel terminé','Звонок завершён'],
    local:['إجابة محلية','Local answer','Yerel yanıt','Réponse locale','Локальный ответ'],
    error:['تعذّر الرد. حاول مجددًا.','No reply. Please retry.','Yanıt alınamadı. Tekrar deneyin.','Aucune réponse. Réessayez.','Нет ответа. Повторите попытку.'],
    note:['في المكالمة يُرسل سؤالك كنص تلقائيًا. عند الحاجة نشارك مع OpenAI السؤال وآخر تبادلين فقط. لا تذكر أسرارًا.','Calls send your question as text automatically. When needed, only your question and the last two exchanges go to OpenAI. Omit secrets.','Aramada soru otomatik olarak metne çevrilip gönderilir. Gerektiğinde OpenAI’a sadece soru ve son iki konuşma iletilir. Gizli bilgi vermeyin.','En appel, la question est envoyée automatiquement par écrit. Au besoin, seuls la question et les deux derniers échanges sont transmis à OpenAI. Évitez les secrets.','При звонке вопрос отправляется текстом автоматически. При необходимости в OpenAI передаются только вопрос и два последних обмена. Не сообщайте секреты.'],
    provider:['التعرّف المحلي غير متاح. قد يرسل جهازك الصوت إلى مزوّد خدمة التعرّف على الكلام. هل تسمح لهذه المكالمة فقط؟','Local recognition unavailable. Your device may send audio to a speech provider. Allow for this call only?','Yerel tanıma yok. Cihaz sesi konuşma sağlayıcısına gönderebilir. Sadece bu arama için izin verilsin mi?','Reconnaissance locale indisponible. Votre appareil peut transmettre le son au fournisseur vocal. Autoriser cet appel uniquement ?','Локальное распознавание недоступно. Устройство может передать звук службе распознавания. Разрешить только этот звонок?'],
    allow:['أسمح لهذه المكالمة','Allow this call','Bu aramaya izin ver','Autoriser cet appel','Разрешить звонок'],
    cancel:['الكتابة فقط','Text only','Yalnızca yazı','Texte uniquement','Только текст']
  };
  const paths={
    proforma:'M5 3h9l5 5v13H5ZM14 3v5h5M9 12h6M9 16h4',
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
  // The native badge supplies the original shield, sliders and bubble. Only
  // the eyes and smile on its white faceplate change with the conversation.
  function markPortrait(){
    const avatar=node('span','mg-avatar'),badge=node('img','mg-mark');
    avatar.setAttribute('aria-hidden','true');
    const vector=(tag,attrs)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
      return el;
    };
    const face=vector('svg',{class:'mg-face',viewBox:'0 0 512 512',fill:'#222327'});
    const gaze=vector('g',{class:'mg-gaze'});
    for(const [x,y] of [[179,315],[271,326]]){
      const eye=vector('g',{transform:'translate('+x+' '+y+') rotate(5)'});
      eye.append(vector('ellipse',{rx:24,ry:36}),
        vector('ellipse',{cx:-6,cy:-15,rx:7,ry:10,fill:'#fff'}),
        vector('circle',{cx:11,cy:13,r:3.5,fill:'#fff'}));
      gaze.append(eye);
    }
    const brows=vector('path',{class:'mg-brows',d:'M163 263 Q181 250 201 264 M255 270 Q273 259 295 276',
      fill:'none',stroke:'#232427','stroke-width':10,'stroke-linecap':'round'});
    const smile='M201 369 Q222 394 245 374 Q222 397 201 369Z';
    const mouth=vector('path',{class:'mg-mouth',d:smile,stroke:'#202127','stroke-width':9,'stroke-linejoin':'round'});
    face.append(brows,gaze,mouth);
    badge.onload=()=>avatar.classList.add('mg-loaded');
    badge.src='/platform/admin-icon-180.png';badge.alt='';badge.width=46;badge.height=46;
    avatar.append(badge,face);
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
              mouth.setAttribute('d',level?'M201 369 Q222 '+(394-level*2)+' 245 374 Q222 '+(397+level*4)+' 201 369Z':smile);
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
  function mount({host,language,active,ask,local,mode}){
    const owner=mode==='owner';
    const code=String(typeof language==='function'?language():language).split('-')[0];
    const lang=locales.includes(code)?code:'en',idx=locales.indexOf(lang);
    const t=key=>labels[key][idx],locale=['ar-SA','en-US','tr-TR','fr-FR','ru-RU'][idx];
    const root=node('section','mg-guide'),head=node('div','mg-head'),name=node('div','mg-name');
    const portrait=markPortrait(),status=node('span','mg-status'),meter=node('span','mg-meter');
    const notice=node('small','mg-note',t('recorded')+' '+t('note')),controls=node('div','mg-controls');
    const log=node('div','mg-log'),form=node('form','mg-form'),input=node('input','mg-input');
    const consent=node('div','mg-consent'),dialog=host.closest('dialog');
    const bridge=window.MarkAdminVoice?.postMessage?window.MarkAdminVoice:null;
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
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
    const live=()=>mounted()&&!document.hidden;
    const warm=new AbortController(),voice=window.WFMarkVoice,Engine=window.AudioContext||window.webkitAudioContext;
    const prefs=()=>window.WFVoiceLoudness?.markPreferences?.();
    const enabled=()=>prefs()?.speechEnabled!==false&&prefs()?.speechVolume!==0;
    const available=!!(bridge||Recognition);
    let bytes=null,playback=null,greeted=false,written=false;
    audio=enabled();
    if(lang==='ar'&&available&&Engine&&voice&&audio){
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
    const call=button('call',()=>start(false)),end=button('end',()=>finish('ended'));
    const mute=button('mute',()=>{
      muted=!muted;mute.setAttribute('aria-pressed',String(muted));
      if(playback||['starting','listening','muted'].includes(root.dataset.phase)){cancelTurn();next();}
    },true);
    const sound=button('audio',()=>{
      audio=!audio;sound.setAttribute('aria-pressed',String(audio));
      if(!audio&&root.dataset.phase==='speaking'){cancelTurn();next();}
    },true);
    const stop=button('stop',()=>{cancelTurn();next();},true);
    const allow=button('allow',()=>start(true)),cancel=button('cancel',()=>{finish('ready');input.focus();});
    const send=button('send',null,true);send.type='submit';
    root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.setAttribute('aria-label',t('title'));
    status.setAttribute('role','status');meter.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++)meter.append(node('i',''));
    log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.tabIndex=0;
    const stage=node('div','mg-stage'),intro=node('div','mg-intro');
    const drafts=owner&&window.WOWRobotDrafts?.mount?window.WOWRobotDrafts:null;
    let editor=null,shortcuts;
    name.append(node('strong','',t('title')),status);head.append(name,meter,call);
    controls.append(mute,sound,stop,end);
    consent.append(node('span','',t('provider')),allow,cancel);consent.hidden=true;
    input.type='text';input.maxLength=400;input.placeholder=t('hint');input.dir='auto';
    input.setAttribute('aria-label',t('hint'));input.autocomplete='off';input.enterKeyHint='send';
    intro.append(portrait.avatar,node('small','mg-credit',t('creatorCredit')),notice,consent);stage.append(intro,log);
    form.append(input,send);root.append(head,stage,controls,form);host.append(root);
    if(drafts){
      shortcuts=node('div','mg-shortcuts');
      for(const kind of ['proforma','message']){
        const launch=button(kind,()=>review({kind},launch));
        shortcuts.append(launch);
      }
      root.insertBefore(shortcuts,form);
      dialog?.addEventListener('cancel',cancelReview,true);
    }
    function cancelReview(event){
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
        current.handle=drafts.mount({host:area,active:()=>editor===current&&live(),language:lang,draft});
        if(!current.handle?.dispose)throw Error('NO_DRAFT_EDITOR');
        watch();
        review.focus({preventScroll:true});review.scrollIntoView({block:'start',behavior:'instant'});
      }catch{closeReview();phase('draftError');}
    }
    function placePortrait(){
      const destination=log.childElementCount?head:intro;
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
      root.classList.toggle('mg-in-call',inCall);root.dataset.phase=key;status.textContent=t(written&&key==='listening'?'written':key);
      const busy=key==='thinking',talking=key==='speaking';
      if(shortcuts)shortcuts.hidden=!!editor||busy||inCall||!consent.hidden;
      call.hidden=!!editor||inCall||!available||!consent.hidden;call.disabled=busy;
      notice.hidden=inCall;meter.hidden=!inCall;
      intro.hidden=!!editor||!!log.childElementCount&&inCall;
      controls.hidden=!inCall&&!busy;
      mute.hidden=end.hidden=!inCall;sound.hidden=!inCall||lang!=='ar'||!Engine;
      // Keep End and Mute in place between spoken turns.
      stop.hidden=!inCall&&!busy;stop.disabled=!busy&&!talking;send.disabled=busy;
      mute.setAttribute('aria-pressed',String(muted));sound.setAttribute('aria-pressed',String(audio));
    }
    function line(kind,text){
      const row=node('div','mg-row mg-'+kind,text);row.dir='auto';
      if(kind==='answer')row.dataset.credit=t('creatorCredit');
      log.append(row);while(log.childElementCount>6)log.firstChild.remove();
      placePortrait();intro.hidden=inCall;stage.scrollTop=stage.scrollHeight;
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
      void context.close().catch(()=>{});
    }
    async function playRecording(hello){
      const mark=++generation;
      function done(failed=false){
        if(mark!==generation)return;
        clearTimeout(timeout);stopRecording();
        if(failed&&!hello)written=true;
        if(hello&&live()&&inCall&&!muted)listen();else next();
      }
      try{
        const context=new Engine(),controller=new AbortController();
        const turn=playback={context,controller};
        phase(hello?'speaking':'thinking');
        timeout=setTimeout(()=>done(true),hello?3200:5500);
        // Check every recording before playing any of the guide.
        const [,parts]=await Promise.all([context.resume(),hello?[bytes.slice(0)]:recordings(controller.signal)]);
        const buffers=await Promise.all(parts.map(buffer=>context.decodeAudioData(buffer)));
        if(mark!==generation||playback!==turn)return;
        clearTimeout(timeout);timeout=setTimeout(()=>done(true),hello?2400:21000);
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
    function cancelTurn(revoke=false){
      generation++;clearTimeout(timeout);request?.abort();request=null;permissionPending=false;
      stopRecording();
      if(recognizer){const r=recognizer;recognizer=null;try{r.abort();}catch{}}
      if(bridge&&(nativeId||revoke)){
        try{post('stop',{end:revoke});}catch{}
        nativeId='';
      }
    }
    function finish(reason){
      cancelTurn(inCall||disposed);clearInterval(guard);inCall=muted=cloudVoice=false;
      consent.hidden=true;phase(reason);
    }
    function watch(){
      clearInterval(guard);
      guard=setInterval(()=>{if(!mounted())dispose();},400);
    }
    function next(){
      if(!live())return finish('ended');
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
      if(!live()||editor||inCall||request||!available)return;
      if(!remote)greeted=false;
      if(!bridge&&!remote&&!('processLocally' in Recognition.prototype)){
        if(navigator.onLine===false)return finish('text');
        return offer();
      }
      consent.hidden=true;cloudVoice=remote;inCall=true;written=false;silent=0;permissionPending=!!bridge;
      watch();
      if(bytes&&!greeted&&audio&&enabled()){greeted=true;void playRecording(true);}else listen();
      if(inCall)mute.focus({preventScroll:true});
    }
    function listen(){
      if(!live()||!inCall||muted)return;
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
    function hear(text){
      if(!live()||!inCall||muted)return;
      if(!String(text||'').trim())return failure('silence');
      silent=0;void submit(text);
    }
    async function submit(value){
      const question=String(value||'').trim().slice(0,400);
      if(!question||editor||request||!live())return;
      cancelTurn();consent.hidden=true;phase('thinking');watch();
      line('question',question);
      const mark=generation,controller=request=new AbortController();
      let answer,clip,draft,offline=false;
      try{
        if(navigator.onLine!==false){
          timeout=setTimeout(()=>controller.abort(),25000);
          const deadline=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}));
          const result=await Promise.race([deadline,ask({question,lang,history:history.slice(-2),requestId:id()},controller.signal)]);
          if(!controller.signal.aborted){
            if(typeof result?.answer==='string'){answer=result.answer.trim();clip=result.clip;}
            if(owner&&result?.draft)draft=result.draft;
          }
        }
      }catch{/* Never expose server errors or request details. */}
      if(mark!==generation||!live())return;
      clearTimeout(timeout);request=null;
      if(draft){
        if(!Array.isArray(draft)&&['proforma','message'].includes(draft.kind)){
          if(answer)line('answer',answer.slice(0,800));
          review(draft);
        }else finish('draftError');
        return;
      }
      if(!answer){
        offline=true;try{answer=local?.(question,lang)?.trim();}catch{}
      }
      if(!answer){finish('error');if(!input.value)input.value=question;return;}
      answer=answer.slice(0,800);line('answer',offline?t('local')+' · '+answer:answer);
      if(!offline){history.push({question,answer});if(history.length>2)history.shift();}
      const calls=!owner&&lang==='ar'&&(clip==='calls'||answer===callsText);
      written=true;
      if(inCall&&audio&&enabled()&&calls&&Engine){
        if(!answer.includes(callsText))line('answer','شرح واو ربوت · '+callsText);
        written=false;void playRecording(false);
      }else next();
    }
    form.onsubmit=e=>{
      e.preventDefault();if(editor||request||!live()||!input.value.trim())return;
      const text=input.value;input.value='';void submit(text);
    };
    function message(event){
      let msg;try{msg=JSON.parse(event.data);}catch{return;}
      if(!mounted()||!inCall||!nativeId||msg?.requestId!==nativeId)return;
      if(document.hidden){finish('ended');return;}
      if(msg.type==='listening'){permissionPending=false;phase('listening');}
      if(msg.type==='transcript'){nativeId='';hear(msg.text);}
      if(msg.type==='error')failure(msg.code);
    }
    const awaitingPermission=()=>!!(inCall&&permissionPending&&nativeId&&root.dataset.phase==='starting');
    function blur(){
      // Android's first device permission prompt blurs the WebView. The
      // native host owns that prompt and stops audio when its activity pauses.
      if(awaitingPermission())return;
      if(inCall||!consent.hidden||request)finish(inCall?'ended':'ready');
    }
    function hidden(){if(document.hidden&&!awaitingPermission()&&!editor)finish('ended');}
    function preferencesChanged(){
      if(!enabled()&&audio){audio=false;sound.setAttribute('aria-pressed','false');
        if(root.dataset.phase==='speaking'){cancelTurn();next();}
      }
    }
    function dispose(){
      if(disposed)return;
      disposed=true;finish('ended');closeReview();warm.abort();bytes=null;history.length=0;input.value='';log.replaceChildren();root.remove();
      dialog?.removeEventListener('cancel',cancelReview,true);
      if(bridge?.onmessage===message)bridge.onmessage=null;
      viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);
      window.removeEventListener('blur',blur);window.removeEventListener('pagehide',dispose);
      window.removeEventListener('wf-robot-preferences',preferencesChanged);
      document.removeEventListener('visibilitychange',hidden);dialog?.removeEventListener('close',dispose);
    }
    if(bridge)bridge.onmessage=message;
    window.addEventListener('blur',blur);window.addEventListener('pagehide',dispose);
    window.addEventListener('wf-robot-preferences',preferencesChanged);
    document.addEventListener('visibilitychange',hidden);dialog?.addEventListener('close',dispose);
    phase(available?'ready':'text');return {dispose,awaitingPermission};
  }
  window.WFMarkGuide=Object.freeze({mount,callsText});
})();
