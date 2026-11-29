/* WOW call UI: integrated audio/video calling and separate call-history lane.
   Text messages, chat storage, typing and attachments remain untouched. */
(function(root){
 'use strict';
 if(root.WFChatCallUI)return;
 const locales=['ar','en','tr','fr','ru'];
 const text={
  audio:['اتصال صوتي','Voice call','Sesli ara','Appel vocal','Голосовой звонок'],
  video:['اتصال فيديو','Video call','Görüntülü ara','Appel vidéo','Видеозвонок'],
  inbound:['مكالمة واردة','Incoming call','Gelen arama','Appel entrant','Входящий вызов'],
  ringing:['جارٍ الرنين…','Ringing…','Çalıyor…','Sonnerie…','Вызов…'],
  connected:['متصل','Connected','Bağlandı','Connecté','Соединено'],
  connecting:['جارٍ الاتصال…','Connecting…','Bağlanıyor…','Connexion…','Подключение…'],
  reconnecting:['انقطع الاتصال، جارٍ إعادة الاتصال…','Connection interrupted. Reconnecting…','Bağlantı kesildi. Yeniden bağlanıyor…','Connexion interrompue. Reconnexion…','Связь прервалась. Переподключение…'],
  lost:['انقطع الاتصال','Connection lost','Bağlantı koptu','Connexion perdue','Связь потеряна'],
  ended:['انتهت المكالمة','Call ended','Arama sona erdi','Appel terminé','Звонок завершён'],
  micMuted:['الميكروفون مكتوم','Microphone muted','Mikrofon kapalı','Micro coupé','Микрофон выключен'],
  minutesUsed:['نفدت دقائق المكالمات المتاحة للشركة.','The company has used its available call minutes.','Şirketin arama dakikaları tükendi.','Les minutes d’appel disponibles de l’entreprise sont épuisées.','Доступные минуты звонков компании закончились.'],
  busy:['المكالمة مشغولة حالياً.','Another call is in progress.','Başka bir görüşme sürüyor.','Un autre appel est en cours.','Уже идёт другой звонок.'],
  unavailable:['هذا الاتصال غير متاح حالياً.','This call is currently unavailable.','Bu arama şu anda kullanılamıyor.','Cet appel est actuellement indisponible.','Этот звонок сейчас недоступен.'],
  answer:['قبول','Answer','Kabul et','Répondre','Ответить'],
  reject:['رفض','Decline','Reddet','Refuser','Отклонить'],
  end:['إنهاء','Hang up','Bitir','Terminer','Завершить'],
  mic:['كتم الصوت','Mute','Sessize al','Couper micro','Микрофон выкл.'],
  unmic:['تشغيل الميكروفون','Unmute','Mikrofonu aç','Activer micro','Микрофон вкл.'],
  camera:['تشغيل الكاميرا','Camera on','Kamerayı aç','Activer caméra','Камера вкл.'],
  nocamera:['إيقاف الكاميرا','Camera off','Kamerayı kapat','Couper caméra','Камера выкл.'],
  switchVideo:['التحويل إلى فيديو','Switch to video','Videoya geç','Passer en vidéo','Переключить на видео'],
  switchAudio:['صوت فقط','Audio only','Sadece ses','Audio seul','Только аудио'],
  local:['أنت','You','Sen','Vous','Вы'],
  preview:['معاينة الكاميرا','Camera preview','Kamera önizlemesi','Aperçu de la caméra','Предпросмотр камеры'],
  minimize:['تصغير المكالمة','Minimize call','Aramayı küçült','Réduire l’appel','Свернуть звонок'],
  restore:['فتح شاشة المكالمة','Return to call','Aramaya dön','Revenir à l’appel','Вернуться к звонку'],
  joined:['انضمّ','Joined','Katıldı','En ligne','В звонке'],
  participants:['المشاركون','Participants','Katılımcılar','Participants','Участники'],
  history:['سجل المكالمات','Call history','Arama geçmişi','Historique des appels','История звонков'],
  missed:['مكالمة فائتة','Missed call','Cevapsız','Appel manqué','Пропущен'],
  declined:['مكالمة مرفوضة','Declined call','Reddedildi','Appel refusé','Отклонён'],
  completed:['مكالمة مكتملة','Completed call','Tamamlandı','Appel terminé','Завершён'],
  online:['متصل الآن','Online','Çevrimiçi','En ligne','В сети'],
  offline:['غير متصل','Offline','Çevrimdışı','Hors ligne','Не в сети'],
  failed:['تعذّر الاتصال، تحقّق من الشبكة وصلاحية الميكروفون.','Unable to connect. Check network and microphone permissions.',
    'Bağlantı kurulamadı. Ağ ve mikrofon izinlerini kontrol edin.',
    'Connexion impossible. Vérifiez le réseau et le microphone.','Нет связи. Проверьте сеть и микрофон.'],
  unsupported:['المكالمات تتطلب HTTPS ومتصفحًا يدعم WebRTC.','Calls require HTTPS and WebRTC support.',
    'Aramalar HTTPS ve WebRTC gerektirir.','HTTPS et WebRTC nécessaires.','Нужны HTTPS и WebRTC.'],
  group:['حد المكالمة الجماعية 4 أشخاص','Group calls support up to 4 people',
    'Grup aramaları en fazla 4 kişi','Appels de groupe : 4 personnes maximum','Групповой звонок до 4 человек'],
  play:['تشغيل الصوت','Play audio','Sesi aç','Activer le son','Включить звук'],
  callback:['معاودة الاتصال','Call back','Geri ara','Rappeler','Перезвонить'],
  alertOptions:['تنبيهات المكالمات على هذا الجهاز','Call alerts on this device','Bu cihazdaki arama bildirimleri','Alertes d’appel sur cet appareil','Уведомления о звонках на устройстве'],
  alerts:['تفعيل إشعار المكالمات','Enable call alerts','Arama bildirimlerini aç','Activer les alertes d’appel','Включить уведомления о звонках'],
  ringSound:['تشغيل نغمة الاتصال','Enable call ringtone','Arama sesini aç','Activer la sonnerie','Включить мелодию звонка'],
  remoteAudio:['كتم صوت الطرف الآخر','Mute incoming audio','Karşı tarafın sesini kapat','Couper le son reçu','Выключить звук собеседника'],
  unremoteAudio:['تشغيل صوت الطرف الآخر','Play incoming audio','Karşı tarafın sesini aç','Activer le son reçu','Включить звук собеседника'],
  incomingAudio:['صوت الطرف الآخر','Incoming audio','Gelen ses','Son reçu','Звук собеседника'],
  audioOutput:['اختيار مخرج الصوت','Choose audio output','Ses çıkışını seç','Choisir la sortie audio','Выбрать аудиовыход'],
  deviceOutput:['مخرج صوت الجهاز','Device audio output','Cihaz ses çıkışı','Sortie audio de l’appareil','Аудиовыход устройства'],
  outputHelp:['لتغيير السماعة أو سماعات الرأس، افتح خيارات إخراج الصوت في جهازك.','Use your device’s audio controls to choose a speaker or headphones.','Hoparlör veya kulaklık seçmek için cihazınızın ses çıkışı ayarlarını kullanın.','Sélectionnez un haut-parleur ou un casque dans les commandes audio de votre appareil.','Выберите динамик или наушники в настройках звука устройства.'],
  flipCamera:['تبديل الكاميرا','Flip camera','Kamerayı çevir','Changer de caméra','Сменить камеру'],
  relayUnavailable:['خادم عبور الشبكات غير متاح حالياً؛ قد تفشل المكالمات بين شبكتين مختلفتين.','Network relay unavailable; calls across different networks may fail.','Aktarma sunucusu kullanılamıyor; farklı ağlarda aramalar başarısız olabilir.','Relais indisponible ; les appels entre réseaux peuvent échouer.','Ретранслятор недоступен; звонки между сетями могут не пройти.'],
  qualityGood:['إشارة قوية','Good signal','İyi bağlantı','Bon signal','Хороший сигнал'],
  qualityFair:['إشارة متوسطة','Fair signal','Orta bağlantı','Signal moyen','Средний сигнал'],
  qualityPoor:['إشارة ضعيفة','Weak signal','Zayıf bağlantı','Signal faible','Слабый сигнал']
 };
 function mount({container,historyContainer,api,invitation,lang=()=>root.document?.documentElement.lang||'ar'}){
  const doc=container.ownerDocument||root.document;
  const layout=doc.createElement('section'),panel=doc.createElement('dialog'),head=doc.createElement('header');
  const avatar=doc.createElement('div'),kindLabel=doc.createElement('small'),stage=doc.createElement('div'),problem=doc.createElement('p');
  const title=doc.createElement('strong'),info=doc.createElement('span'),videos=doc.createElement('div'),actions=doc.createElement('div');
  const utilities=doc.createElement('div'),dock=doc.createElement('footer');
  const note=doc.createElement('p'),history=doc.createElement('section'),historyTitle=doc.createElement('button'),historyList=doc.createElement('div');
  const selfCard=doc.createElement('div'),selfVideo=doc.createElement('video'),selfLabel=doc.createElement('small');
  const remote=new Map();
  layout.className='wf-calling';panel.className='wf-calling-panel';head.className='wf-calling-header';
  videos.className='wf-calling-videos';actions.className='wf-calling-actions';note.className='wf-calling-notice';
  utilities.className='wf-call-utilities';dock.className='wf-call-dock';
  selfCard.className='wf-calling-tile wf-call-preview';selfVideo.autoplay=true;selfVideo.muted=true;selfVideo.playsInline=true;
  selfLabel.className='wf-calling-label';selfCard.append(selfVideo,selfLabel);
  panel.setAttribute('aria-labelledby','wf-call-person');title.id='wf-call-person';
  let minimized=false,presentedId=null,silencedCallId=null;
  let previouslyConnected=false,connectionLost=false,endedTimer=null;
  const collapse=doc.createElement('button'),bar=doc.createElement('section'),restore=doc.createElement('button'),compactMic=doc.createElement('button'),compactEnd=doc.createElement('button');
  collapse.type=restore.type=compactMic.type=compactEnd.type='button';collapse.className='wf-call-collapse';bar.className='wf-call-restore';bar.hidden=true;
  bar.append(restore,compactMic,compactEnd);
  collapse.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  collapse.onclick=()=>{minimized=true;render();restore.focus({preventScroll:true});};
  restore.onclick=()=>{minimized=false;render();collapse.focus({preventScroll:true});};
  compactMic.onclick=()=>manager?.micToggle();
  compactEnd.onclick=()=>{const c=lastState?.call;if(!c)return;
   silenceCall();
   const invited=c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   Promise.resolve(invited?manager.decline():manager.finish(c.callerId===api.getSession?.()?.userId)).catch(reason=>reportError(reason,c.id));};
  panel.addEventListener('cancel',event=>{event.preventDefault();collapse.click();});
  avatar.className='wf-call-avatar';avatar.setAttribute('aria-hidden','true');stage.className='wf-call-stage';
  problem.className='wf-calling-notice';problem.setAttribute('role','status');
  stage.append(avatar,videos,selfCard);head.append(collapse,kindLabel,title,info);dock.append(problem,actions);panel.append(stage,head,utilities,dock);
  note.setAttribute('role','status');
  history.className='wf-calling-history';historyTitle.className='wf-calling-history-title';
  historyTitle.type='button';historyList.className='wf-calling-history-list';
  historyTitle.setAttribute('aria-expanded','false');historyList.hidden=true;history.append(historyTitle,historyList);
  layout.append(panel,note,history);container.append(layout);doc.body.append(bar);
  let manager=null,lastState=null,historyRows=[],language='ar',error=null,shownRoom=null,presence=[],disposed=false;
  let remoteMuted=false,outputDeviceId=null,outputHelp=false,choosingOutput=false,controlsContainer=container,drawRoomAvatar=null;
  let photosRequestedFor=null,callPhotos=new Map();
  const renderedFaces=new WeakMap();
  // Original WOW ringtone: audio needs an unlocked AudioContext from a user gesture.
  // Vibration is best-effort and depends on browser/OS support and settings.
  const ringer=(()=>{
    let context=null,ownsContext=false,timer=null,active=false,resuming=null,nextPulseAt=0;
    const playing=new Map();
    const onAudioState=()=>{if(active&&context?.state==='running')pulse(false);};
    function useSharedContext(){
      if(context)return;
      context=root.WFDeviceFeedback?.getAudioContext?.()||null;
      context?.addEventListener?.('statechange',onAudioState);
    }
    function preferences(){
      let value=root.WFDeviceFeedback?.getPreferences?.();
      if(!value)try{value=JSON.parse(root.localStorage?.getItem('wf-device-feedback-v1'));}catch(_){}
      value=value||{};
      return {sound:value.sound!==false,vibration:value.vibration!==false,
        volume:Number.isFinite(value.volume)?Math.max(0,Math.min(100,value.volume))/100:.35};
    }
    function silence(){
      for(const [oscillator,gain] of playing){
        try{gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setValueAtTime(0,context.currentTime);oscillator.stop(context.currentTime);}catch(_){}
      }
      playing.clear();
      try{root.navigator?.vibrate?.(0);}catch(_){}
    }
    function stop(){
      active=false;nextPulseAt=0;if(timer!==null){root.clearInterval(timer);timer=null;}
      silence();
    }
    function pulse(vibrate=true){
      if(!active||doc.visibilityState==='hidden')return;
      const feedback=preferences();
      if(vibrate&&feedback.vibration)try{root.navigator?.vibrate?.([180,120,210,400,160]);}catch(_){}
      useSharedContext();
      if(!feedback.sound||!feedback.volume||!context||context.state!=='running')return;
      const now=context.currentTime;
      // Pointer, touch and click can unlock the same context in one gesture.
      // One bounded phrase at a time prevents their notes from stacking.
      if(now<nextPulseAt)return;nextPulseAt=now+2.6;
      // Original E–G / E–B double chime, with harmonics that carry on a phone.
      // Notes do not overlap; summed oscillator peaks are <= .56 at volume 100.
      for(const [offset,hz,length] of [[0,659.25,.20],[.28,783.99,.26],[.68,659.25,.20],[.96,987.77,.34]]){
        for(const [harmonic,level] of [[1,.36],[2,.14],[3,.06]]){
          const oscillator=context.createOscillator(),gain=context.createGain(),start=now+offset,end=start+length;
          oscillator.type='sine';oscillator.frequency.value=hz*harmonic;
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.linearRampToValueAtTime(level*feedback.volume,start+.012);
          gain.gain.setValueAtTime(level*feedback.volume,end-.065);
          gain.gain.exponentialRampToValueAtTime(.0001,end);
          oscillator.connect(gain).connect(context.destination);
          oscillator.onended=()=>{playing.delete(oscillator);oscillator.disconnect();gain.disconnect();};
          playing.set(oscillator,gain);oscillator.start(start);oscillator.stop(end+.02);
        }
      }
    }
    function unlock(event){
      if(!event.isTrusted)return;
      useSharedContext();
      const Audio=root.AudioContext||root.webkitAudioContext;
      if(!Audio)return;
      try{if(!context){
          if(root.WFDeviceFeedback?.getAudioContext)return;
          context=new Audio();ownsContext=true;
        }
        if(context.state==='running'){if(active)pulse(false);return;}
        if(resuming)return resuming;
        resuming=Promise.resolve(context.resume()).then(()=>{resuming=null;if(active)pulse(false);})
          .catch(()=>{resuming=null;});
        return resuming;
      }catch(_){}
    }
    function sync(next){
      if(active===next)return;
      stop();if(!next)return;active=true;pulse();timer=root.setInterval(pulse,3100);
    }
    const onVisibility=()=>{if(doc.visibilityState==='hidden')sync(false);else render();};
    const onGesture=event=>{if(!context||context.state!=='running')unlock(event);};
    const onFeedback=()=>{if(active){silence();nextPulseAt=0;pulse();render();}};
    doc.addEventListener('click',onGesture,{capture:true});
    doc.addEventListener('pointerup',onGesture,{capture:true});
    doc.addEventListener('touchend',onGesture,{capture:true});
    doc.addEventListener('keydown',onGesture,{capture:true});
    doc.addEventListener('visibilitychange',onVisibility);
    root.addEventListener('wf-device-feedback',onFeedback);
    return {unlock,sync,stop,needsGesture:()=>{const p=preferences();return p.sound&&p.volume>0&&context?.state!=='running';},
      dispose(){stop();doc.removeEventListener('click',onGesture,true);
        doc.removeEventListener('pointerup',onGesture,true);doc.removeEventListener('touchend',onGesture,true);
        doc.removeEventListener('keydown',onGesture,true);doc.removeEventListener('visibilitychange',onVisibility);
        root.removeEventListener('wf-device-feedback',onFeedback);
        context?.removeEventListener?.('statechange',onAudioState);
        if(ownsContext)context?.close?.().catch?.(()=>{});}};
  })();
  function silenceCall(){silencedCallId=lastState?.call?.id||null;ringer.stop();}
  const locale=()=>{const v=typeof lang==='function'?lang():lang;return locales.includes(v)?v:'ar';};
  const t=key=>text[key][locales.indexOf(locale())];let ticking=null;
  function reportError(reason,callId=lastState?.call?.id||null){
   if(disposed||callId!==(lastState?.call?.id||null))return;
   const code=reason?.code||reason?.message||reason;
   const key={VOICE_MINUTES_EXHAUSTED:'minutesUsed',VIDEO_MINUTES_EXHAUSTED:'minutesUsed',VOICE_BUSY:'busy',CALL_BUSY:'busy',
    VOICE_PARTICIPANTS_UNAVAILABLE:'unavailable',VOICE_CALL_UNAVAILABLE:'unavailable',SERVICE_UNAVAILABLE:'unavailable',RATE_LIMITED:'unavailable',NETWORK:'offline',OFFLINE:'offline'}[code];
   error={key:key||'failed',callId,snapshot:lastState?.call,transient:['NETWORK','OFFLINE','SERVICE_UNAVAILABLE','RATE_LIMITED'].includes(code)};render();
  }
  function receiveState(next){
   if(error){
    const c=next.call,me=api.getSession?.()?.userId;
    const myStatus=row=>row?.participants?.find(p=>p.id===me)?.status;
    // The manager replaces the server snapshot after a successful status/heartbeat.
    // Local-only events such as microphone changes reuse the same snapshot.
    const networkRecovered=c&&error.transient&&c!==error.snapshot;
    const accepted=myStatus(lastState?.call)==='invited'&&myStatus(c)==='joined';
    if(error.callId!==(c?.id||null)||networkRecovered||accepted)error=null;
   }
   lastState=next;render();
  }
  const button=(key,action,cls='')=>{
   const b=doc.createElement('button');b.type='button';b.className='btn wf-calling-button '+cls;b.textContent=t(key);
   // Permission requests must start from a trusted user gesture, not a timer.
   b.onclick=event=>{const callId=lastState?.call?.id||null;
    try{Promise.resolve(action(event)).catch(reason=>reportError(reason,callId));}
    catch(reason){reportError(reason,callId);}};return b;
  };
  const timestamp=value=>new Date(value||Date.now()).toLocaleString(locale(),{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const glyphs={
   handset:'<path d="M21 16.5v3a2 2 0 0 1-2.2 2A19.6 19.6 0 0 1 2.5 5.2 2 2 0 0 1 4.5 3h3a2 2 0 0 1 2 1.7l.4 2.5a2 2 0 0 1-.6 1.8l-1.5 1.5a16 16 0 0 0 5.7 5.7L15 14.7a2 2 0 0 1 1.8-.6l2.5.4a2 2 0 0 1 1.7 2Z"/>',
   hangup:'<path d="M21 16.5h-3a1 1 0 0 1-1-1V13a15 15 0 0 0-10 0v2.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V13a2 2 0 0 1 .8-1.6 15.6 15.6 0 0 1 18.4 0A2 2 0 0 1 22 13v2.5a1 1 0 0 1-1 1Z"/>',
   mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
   camera:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
   play:'<path d="m8 5 11 7-11 7z"/>',
   speaker:'<path d="m11 5-5 4H3v6h3l5 4V5Z"/><path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
   flip:'<path d="m8 5 1.5-2h5L16 5h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4Z"/><path d="M8.2 11a4 4 0 0 1 6.6-1l1.2 1m0-3v3h-3m2.8 3a4 4 0 0 1-6.6 1L8 14m0 3v-3h3"/>',
   output:'<path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1M7 21l5-7 5 7H7Z"/>'
  };
  const control=(key,action,glyph,cls='',off=false,labelKey=key)=>{
   const b=button(key,action,cls);b.className='wf-calling-button '+cls;b.dataset.callControl=glyph;
   b.setAttribute('aria-label',t(key));b.title=t(key);b.classList.toggle('wf-call-control-off',off);
   const icon=doc.createElement('span');icon.className='wf-call-control-icon';
   icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round">'+glyphs[glyph]+(off?'<path d="m3 3 18 18"/>':'')+'</svg>';
   const label=doc.createElement('span');label.className='wf-call-control-label';label.textContent=t(labelKey);b.replaceChildren(icon,label);return b;
  };
  const duration=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  // In-chat call events: separate visual chips, not synthetic text messages.
  // Existing message IDs, message pagination and chat tables remain unchanged.
  function callbackAction(card,item){
   const room=shownRoom,userId=api.getSession?.()?.userId;
   if(item.status!=='missed'||room?.kind!=='direct'||item.roomId!==room.id||!userId||item.callerId===userId||!api.can?.('chat.edit'))return;
   const kind=item.kind==='video'?'video':'audio',who=room.peer?.name||room.name||'';
   const description=[t('callback'),who,t(kind)].filter(Boolean).join(' · ');
   const control=button('callback',()=>{
    if(!manager||!enabled)return;
    if(!container.isConnected||shownRoom?.id!==room.id||api.getSession?.()?.userId!==userId||!api.can?.('chat.edit')||lastState?.busy||lastState?.call)return;
    return manager.start(room,kind);
   });
   control.setAttribute('aria-label',description);control.disabled=!enabled||!!lastState?.busy||!!lastState?.call;card.append(control);
  }
  function feedHistory(){
   if(!historyContainer)return;
   historyContainer.querySelector?.('[data-wf-call-history]')?.remove();
   if(!shownRoom||!historyRows.length)return;
   const section=doc.createElement('section');section.dataset.wfCallHistory='true';section.className='wf-chat-call-events';
   section.setAttribute('aria-label',t('history'));
   for(const item of [...historyRows].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt))){
    if(item.roomId!==shownRoom.id)continue;
    const row=doc.createElement('div');row.className='wf-chat-line system wf-chat-call-event';
    const chip=doc.createElement('span');chip.className='wf-chat-call-chip';
    const icon=doc.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent=item.kind==='video'?'▣':'☎';
    const name=doc.createElement('span');name.textContent=t(item.status==='completed'?'completed':item.status==='declined'?'declined':'missed');
    const time=doc.createElement('small');
    time.textContent=timestamp(item.createdAt)+(item.status==='completed'?' · '+duration(item.durationSeconds||0):'');
    chip.append(icon,name,time);callbackAction(chip,item);row.append(chip);section.append(row);
   }
   if(section.childElementCount)historyContainer.append(section);
  }
  function displayHistory(){
   historyTitle.textContent=t('history')+' ('+historyRows.length+')';
   historyList.replaceChildren();
   for(const item of historyRows){
    const card=doc.createElement('div'),kind=item.kind==='video'?'video':'audio';
    card.className='wf-calling-history-row';
    const name=doc.createElement('strong');name.textContent=t(item.status==='completed'?'completed':item.status==='declined'?'declined':'missed')+' · '+t(kind);
    const when=doc.createElement('small');when.textContent=timestamp(item.createdAt)+' · '+duration(item.durationSeconds||0);
    card.append(name,when);callbackAction(card,item);historyList.append(card);
   }
   history.hidden=!historyRows.length;feedHistory();
  }
  historyTitle.addEventListener('click',()=>{
   historyList.hidden=!historyList.hidden;historyTitle.setAttribute('aria-expanded',String(!historyList.hidden));
  });
  function remoteUnit(uid){
   let unit=remote.get(uid);
   if(!unit){
    const card=doc.createElement('div'),video=doc.createElement('video'),label=doc.createElement('small'),initial=doc.createElement('span');
    card.className='wf-calling-tile';video.autoplay=true;video.playsInline=true;label.className='wf-calling-label';
    initial.className='wf-call-initial';initial.setAttribute('aria-hidden','true');card.append(initial,video,label);unit={card,video,label,initial};remote.set(uid,unit);
   }
   return unit;
  }
  function drawFace(node,name,person,c){
   const core=root.WFChatCore;
   const label=core?.avatarName?.(name,person?.username)||String(name||person?.username||'').trim();
   const direct=drawRoomAvatar&&person&&shownRoom?.id===c.roomId&&shownRoom.kind==='direct'&&shownRoom.peer?.id===person.id?shownRoom:null;
   const asset=direct?.avatar||direct?.peer?.avatar;
   const photo=person&&callPhotos.get(person.id);
   const key=JSON.stringify([c.id,label,asset||'',direct?.id||'',person?.id||'',photo||'']);
   if(renderedFaces.get(node)===key)return;
   renderedFaces.set(node,key);node.replaceChildren();
   const caption=doc.createElement('span');caption.dir='auto';caption.textContent=label;node.append(caption);
   node.dataset.avatarTone=String(core?.avatarTone?.(label)??0);
   node.dataset.avatarSize=core?.avatarNameSize?.(label)||'medium';
   if(asset&&drawRoomAvatar(node,direct,person.id))return;
   if(photo){const img=doc.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=photo;node.append(img);}
  }
  function loadCallPhotos(c,others){
   const hasRoomPhoto=drawRoomAvatar&&shownRoom?.id===c.roomId&&shownRoom.kind==='direct'&&(shownRoom.avatar||shownRoom.peer?.avatar);
   if(!api.getCallPhotos||photosRequestedFor===c.id||hasRoomPhoto)return;
   photosRequestedFor=c.id;
   const current=()=>!disposed&&lastState?.call?.id===c.id;
   const participants=others.filter(p=>p.status==='invited'||p.status==='joined').map(p=>p.id);
   api.getCallPhotos(c.roomId,participants,current).then(photos=>{
    if(!current())return;
    callPhotos=photos;render();
   }).catch(()=>{});
  }
  function updateRemote(uid,stream){
   if(disposed)return;
   if(!stream){const old=remote.get(uid);if(old){old.video.pause?.();old.video.srcObject=null;old.card.remove();remote.delete(uid);}render();return;}
   const unit=remoteUnit(uid);
   unit.video.muted=remoteMuted;
   const cid=lastState?.call?.id;
   if(outputDeviceId!==null&&typeof unit.video.setSinkId==='function'&&unit.video.sinkId!==outputDeviceId){
    unit.video.setSinkId(outputDeviceId).catch(()=>{if(!disposed&&lastState?.call?.id===cid&&remote.get(uid)===unit){outputHelp=true;render();}});
   }
   if(unit.video.srcObject!==stream){unit.video.srcObject=stream;
    Promise.resolve(unit.video.play()).catch(()=>{unit.playBlocked=true;render();});}
   render();
  }
  async function chooseOutput(cid){
   if(choosingOutput)return;
   choosingOutput=true;const previous=outputDeviceId;
   const current=()=>!disposed&&lastState?.call?.id===cid;
   try{
    const selected=await root.navigator.mediaDevices.selectAudioOutput();
    if(!current()||typeof selected?.deviceId!=='string')return;
    outputDeviceId=selected.deviceId;
    const results=await Promise.allSettled([...remote.values()].map(unit=>unit.video.setSinkId(selected.deviceId)));
    if(results.some(result=>result.status==='rejected'))throw Error('AUDIO_OUTPUT_UNAVAILABLE');
    if(current())outputHelp=false;
   }catch{
    if(current()){
     if(outputDeviceId!==previous){
      outputDeviceId=previous;await Promise.allSettled([...remote.values()].map(unit=>unit.video.setSinkId(previous||'')));
     }
     if(current())outputHelp=true;
    }
   }finally{if(current()){choosingOutput=false;render();}}
  }
  function render(){
   if(disposed)return;
   language=locale();displayHistory();const state=lastState;const c=state?.call;
   for(const start of controlsContainer.querySelectorAll('[data-call-start]'))start.disabled=!enabled||!!c||!!state?.busy||!api.can?.('chat.edit');
   const ringing=!!c&&c.id!==silencedCallId&&['ringing','active'].includes(c.status)&&c.callerId!==api.getSession?.()?.userId&&
      c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited')&&doc.visibilityState!=='hidden';
   ringer.sync(!!ringing);
   if(!c&&presentedId){
    root.clearTimeout(endedTimer);endedTimer=root.setTimeout(()=>{endedTimer=null;render();},3500);
   }else if(endedTimer&&(c||state?.busy)){root.clearTimeout(endedTimer);endedTimer=null;}
   note.textContent=error?t(error.key):!c&&state?.busy?t('connecting'):endedTimer?t('ended'):'';note.hidden=!note.textContent||!!c;panel.hidden=!c;layout.classList.toggle('wf-calling-active',!!c||!note.hidden);
   if(!c){if(panel.open)panel.close();bar.hidden=true;presentedId=null;silencedCallId=null;minimized=false;selfVideo.srcObject=null;photosRequestedFor=null;callPhotos.clear();renderedFaces.delete(avatar);avatar.replaceChildren();for(const [id,item] of remote){item.video.srcObject=null;item.card.remove();remote.delete(id);}return;}
   if(presentedId!==c.id){presentedId=c.id;minimized=false;remoteMuted=false;outputDeviceId=null;outputHelp=false;choosingOutput=false;previouslyConnected=false;connectionLost=false;photosRequestedFor=null;callPhotos.clear();}
   const invited=c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   const kind=t(c.kind==='video'?'video':'audio');
   const caller=invited&&c.participants?.find(p=>p.id===c.callerId);
   const others=(c.participants||[]).filter(p=>p.id!==api.getSession?.()?.userId);
   loadCallPhotos(c,others);
   const roomName=shownRoom?.id===c.roomId&&shownRoom.name;
   const group=others.length>1||(shownRoom?.id===c.roomId&&shownRoom.kind==='group');
   panel.classList.toggle('wf-group-call',group);
   panel.classList.toggle('wf-video-call',c.kind==='video');
   panel.classList.toggle('wf-audio-call',c.kind!=='video');
   panel.classList.toggle('wf-call-incoming',!!invited);
   const person=caller||(!group&&others[0]);
   title.textContent=person?.name||roomName||others.map(p=>p.name).filter(Boolean).join(' · ')||kind;
   drawFace(avatar,title.textContent,person,c);
   kindLabel.textContent=(invited?t('inbound')+' · '+kind:kind)+(group?' · '+t('participants')+' '+(c.participants||[]).filter(p=>p.status==='joined').length+'/'+c.participants.length:'');
   info.textContent=invited||c.status==='ringing'?t('ringing'):t(connectionLost?'lost':previouslyConnected?'reconnecting':'connecting');
   if(state.connected){
    previouslyConnected=true;connectionLost=false;
    info.textContent=t('connected')+(c.startedAt?' · '+duration(Math.max(0,Math.floor((Date.now()-Date.parse(c.startedAt))/1000))):'');
    const indicator={good:'qualityGood',fair:'qualityFair',poor:'qualityPoor'}[state.quality];
    if(indicator)info.textContent+=' · '+t(indicator);
   }
   if(!invited&&state.muted)info.textContent+=' · '+t('micMuted');

   const cameraTrack=c.kind==='video'&&state.localStream?.getVideoTracks().find(track=>track.enabled&&track.readyState==='live');
   const cameraOn=!!cameraTrack;
   if(state.localStream&&c.kind==='video'){
    if(selfVideo.srcObject!==state.localStream)selfVideo.srcObject=state.localStream;
    selfCard.hidden=!cameraOn;
    selfCard.classList.toggle('wf-call-rear-camera',cameraTrack?.getSettings?.().facingMode==='environment');
   }else{selfCard.hidden=true;selfVideo.srcObject=null;}
   const groupStage=group&&!invited&&c.status==='active';
   if(groupStage){for(const p of others)if(['joined','invited'].includes(p.status))remoteUnit(p.id);}
   for(const [uid,item] of remote){const track=item.video.srcObject?.getVideoTracks?.()[0],member=others.find(p=>p.id===uid);
    const name=member?.name||t('participants');item.video.hidden=!(c.kind==='video'&&track&&track.readyState==='live'&&track.enabled);
    drawFace(item.initial,name,member,c);item.initial.hidden=!item.video.hidden;
    item.label.textContent=name+(groupStage&&member?.status==='invited'?' · '+t('ringing'):'');
    item.card.hidden=groupStage?!member||!['joined','invited'].includes(member.status):item.video.hidden;
    if(item.card.parentNode!==videos)videos.append(item.card);}
   const hasRemoteVideo=[...remote.values()].some(item=>!item.card.hidden&&!item.video.hidden);
   const localCanvas=cameraOn&&!hasRemoteVideo&&!groupStage;
   panel.classList.toggle('wf-call-local-canvas',localCanvas);
   panel.classList.toggle('wf-call-has-video',hasRemoteVideo||localCanvas);
   selfLabel.textContent=t(localCanvas?'preview':'local');
   selfVideo.setAttribute('aria-label',t(localCanvas?'preview':'local'));
   avatar.hidden=localCanvas||[...remote.values()].some(item=>!item.card.hidden);
   const focused=doc.activeElement?.dataset?.callControl;
   actions.replaceChildren();utilities.replaceChildren();
   const myId=api.getSession?.()?.userId;
   if(invited){
    const accept=control('answer',()=>{silenceCall();return manager.accept();},'handset','wf-calling-accept');accept.disabled=!!state.busy;
    actions.append(accept,control('reject',()=>{silenceCall();return manager.decline();},'hangup','wf-calling-danger'));
    if(ringer.needsGesture()&&(root.AudioContext||root.webkitAudioContext))
      utilities.append(control('ringSound',event=>Promise.resolve(ringer.unlock(event)).then(render),'speaker'));
   }else{
    if(c.status==='active'){
     const incomingAudio=control(remoteMuted?'unremoteAudio':'remoteAudio',()=>{
       remoteMuted=!remoteMuted;for(const unit of remote.values())unit.video.muted=remoteMuted;render();
     },'speaker','',remoteMuted,'incomingAudio');
     incomingAudio.setAttribute('aria-pressed',String(remoteMuted));actions.append(incomingAudio);
     const canChoose=!!root.navigator?.mediaDevices?.selectAudioOutput&&typeof selfVideo.setSinkId==='function';
     const output=control(canChoose?'audioOutput':'deviceOutput',()=>{
      if(canChoose)return chooseOutput(c.id);
      outputHelp=!outputHelp;render();
     },'output');
     output.disabled=choosingOutput;utilities.append(output);
     if(c.kind==='video'){
      const camera=control(cameraOn?'nocamera':'camera',()=>manager.cameraToggle(),'camera','',!cameraOn);
      camera.setAttribute('aria-pressed',String(cameraOn));actions.append(camera);
      if(cameraOn&&root.navigator?.mediaDevices?.getUserMedia&&typeof manager.switchCamera==='function')
        utilities.append(control('flipCamera',()=>manager.switchCamera(),'flip'));
     }
     const microphone=control(state.muted?'unmic':'mic',()=>manager.micToggle(),'mic','',!!state.muted);
     microphone.setAttribute('aria-pressed',String(!!state.muted));actions.append(microphone);
    }
    actions.append(control('end',()=>{silenceCall();return manager.finish(c.callerId===myId);},'hangup','wf-calling-danger'));
   }
   for(const item of remote.values())if(item.playBlocked){
    utilities.append(control('play',async()=>{await item.video.play();item.playBlocked=false;render();},'play'));
   }
   actions.style.setProperty('--call-control-count',String(actions.childElementCount));
   utilities.hidden=!utilities.childElementCount;
   problem.textContent=error?t(error.key):outputHelp?t('outputHelp'):state.relayReady===false?t('relayUnavailable'):'';
   problem.hidden=!problem.textContent;panel.dir=language==='ar'?'rtl':'ltr';
   collapse.setAttribute('aria-label',t('minimize'));collapse.title=t('minimize');
   bar.hidden=!minimized;bar.dir=panel.dir;restore.textContent=t('restore')+' · '+title.textContent;
   compactMic.hidden=invited||c.status!=='active';
   for(const [compact,key,glyph,off] of [[compactMic,state.muted?'unmic':'mic','mic',!!state.muted],[compactEnd,invited?'reject':'end','hangup',false]]){
    compact.setAttribute('aria-label',t(key));compact.title=t(key);
    compact.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round">'+glyphs[glyph]+(off?'<path d="m3 3 18 18"/>':'')+'</svg>';
   }
   if(minimized&&panel.open)panel.close();
   if(!minimized&&!panel.open&&panel.isConnected){if(panel.showModal)panel.showModal();else panel.setAttribute('open','');}
   if(focused)panel.querySelector('[data-call-control="'+focused+'"]')?.focus({preventScroll:true});
  }
  let enabled=!!root.isSecureContext&&!!root.RTCPeerConnection&&!!root.navigator?.mediaDevices?.getUserMedia;
  try{
   if(enabled)manager=root.WFCallManager.create({api,invitation,
    onState:receiveState,
    onRemote:updateRemote,
    onPresence:values=>{presence=values;},
    onHistory:rows=>{historyRows=rows;displayHistory();},
    onError:code=>{if(lastState?.call){if(code==='CALL_CONNECTION_FAILED'){connectionLost=true;render();}else reportError(code);}}
   });
  }catch(_){enabled=false;}
  const showAlertOption=snapshot=>{
   for(const control of controlsContainer.querySelectorAll('[data-call-alerts]')){
    control.disabled=!!snapshot?.busy;
    control.setAttribute('aria-label',t(snapshot?.canEnable?'alerts':'alertOptions'));
    control.title=root.WFCallPushStatus?.describe(snapshot)||t('alertOptions');
    control.dataset.callAlerts=snapshot?.status||'';
   }
  };
  const unsubscribeAlerts=root.WFPush?.subscribe?.(showAlertOption);
  function controls(room,pickRecipient){
   const wrapper=doc.createElement('span');wrapper.className='wf-calling-shortcuts';
   const picker=typeof pickRecipient==='function'&&(!room||room.kind==='team');
   if(!api.can?.('chat.edit')||!picker&&(!room||!['direct','group'].includes(room.kind)))return wrapper;
   if(picker)wrapper.classList.add('wf-calling-picker');
   for(const kind of ['audio','video']){
    const key=kind==='video'?'video':'audio';
    const control=button(key,()=>{if(!enabled||lastState?.call||!api.can?.('chat.edit'))return;error=null;return picker?pickRecipient(kind):manager.start(room,kind);},'wf-calling-start wf-calling-icon');
    control.textContent='';
    control.setAttribute('aria-label',t(key));
    control.innerHTML=kind==='video'
      ?'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/></svg>'
      :'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16.5v3a2 2 0 0 1-3.3 2.2A20 20 0 0 1 2.3 6.3 2 2 0 0 1 4.5 3h3a2 2 0 0 1 2 1.5l.8 2.9a2 2 0 0 1-.6 2L8 11a16 16 0 0 0 5 5l1.6-1.7a2 2 0 0 1 2-.6l2.9.8a2 2 0 0 1 1.5 2Z"/></svg>';
    const label=doc.createElement('span');label.className='wf-calling-label-text';label.textContent=t(key);control.append(label);
    control.dataset.callStart='';control.disabled=!enabled||!!lastState?.call||!!lastState?.busy;
    control.title=enabled?t(key):t('unsupported');wrapper.append(control);
   }
   const push=root.WFPush;
   if(push?.getSnapshot){
    const toggle=button('alertOptions',()=>push.getSnapshot().canEnable?push.enable():root.showPage?.('notifications'),'wf-calling-start wf-calling-icon');
    toggle.textContent='';toggle.setAttribute('aria-label',t('alerts'));toggle.title=t('alerts');
    toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4M12 2v2"/></svg>';
    const snapshot=push.getSnapshot();toggle.dataset.callAlerts=snapshot.status||'';
    toggle.setAttribute('aria-label',t(snapshot.canEnable?'alerts':'alertOptions'));toggle.disabled=!!snapshot.busy;
    toggle.title=root.WFCallPushStatus?.describe(snapshot)||t('alertOptions');wrapper.append(toggle);
   }
   return wrapper;
  }
  async function selectRoom(room){
   shownRoom=room;if(!lastState?.call)error=null;render();historyRows=[];displayHistory();
   if(manager)await manager.selectRoom(room).catch(()=>{});
  }
  const tick=()=>{if(doc.visibilityState==='visible'||lastState?.call?.status==='active')manager?.poll().catch(()=>{});};
  const wake=event=>{
   const session=api.getSession?.();
   if(event.data?.type==='wf-incoming-call'&&event.data.userId===session?.userId&&event.data.workspaceId===session?.workspaceId)receiveInvitation(event.data);
  };
  const receiveInvitation=invitation=>manager?.notifyInvitation(invitation).catch(()=>{});
  if(manager){
   ticking=root.setInterval(tick,3500);tick();
   doc.addEventListener('visibilitychange',tick);root.addEventListener('online',tick);
   root.navigator?.serviceWorker?.addEventListener('message',wake);
  }
  render();
  function startPrivate(room,kind){
   if(!enabled||lastState?.call||!api.can?.('chat.edit')||room?.kind!=='direct'||!['audio','video'].includes(kind))return;
   error=null;return Promise.resolve(manager.start(room,kind)).catch(reason=>reportError(reason,null));
  }
  return Object.freeze({controls,startPrivate,selectRoom,renderHistoryInFeed:feedHistory,refresh:()=>manager?.poll(),
   hasActiveCall:()=>!!lastState?.call,updateLanguage:render,receiveInvitation,
   attach(chatContainer,feed,drawAvatar){
    controlsContainer=chatContainer;historyContainer=feed;drawRoomAvatar=drawAvatar;chatContainer.append(history);
    return ()=>{
     if(historyContainer!==feed)return;
     feed.querySelector('[data-wf-call-history]')?.remove();
     controlsContainer=container;historyContainer=null;drawRoomAvatar=null;layout.append(history);
     selectRoom(null).catch(()=>{});
    };
   },
   dispose(){disposed=true;root.clearTimeout(endedTimer);doc.removeEventListener('visibilitychange',tick);root.removeEventListener('online',tick);root.navigator?.serviceWorker?.removeEventListener('message',wake);ringer.dispose();unsubscribeAlerts?.();if(ticking)root.clearInterval(ticking);manager?.stop();bar.remove();historyContainer?.querySelector?.('[data-wf-call-history]')?.remove();layout.remove();}});
 }
 root.WFChatCallUI=Object.freeze({mount});
})(globalThis);
