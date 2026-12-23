(function(root){
  'use strict';
  const switches=['sound','vibration','touch','haptics'],keys=[...switches,'volume'];
  const langs=['ar','en','tr','fr','ru'];
  const labels={
    title:['الصوت واللمس','Sound and touch','Ses ve dokunma','Son et toucher','Звук и касания'],
    sound:['صوت التنبيهات','Notification sound','Bildirim sesi','Son des notifications','Звук уведомлений'],
    vibration:['اهتزاز التنبيهات','Notification vibration','Bildirim titreşimi','Vibration des notifications','Вибрация уведомлений'],
    touch:['صوت لمس الأزرار','Button sounds','Düğme sesleri','Son des boutons','Звук кнопок'],
    haptics:['اهتزاز لمس الأزرار','Button vibration','Düğme titreşimi','Vibration des boutons','Вибрация кнопок'],
    hapticHint:['حسب دعم الجهاز وإعدادات الاهتزاز فيه.','Depends on the device and its vibration settings.','Cihaza ve titreşim ayarlarına bağlıdır.','Dépend de l’appareil et de ses réglages de vibration.','Зависит от устройства и его настроек вибрации.'],
    unavailable:['غير متاح بهالمتصفح','Unavailable in this browser','Bu tarayıcıda kullanılamıyor','Indisponible dans ce navigateur','Недоступно в этом браузере'],
    volume:['مستوى الصوت داخل التطبيق','In-app volume','Uygulama ses düzeyi','Volume de l’application','Громкость приложения'],
    preview:['معاينة','Preview','Önizleme','Aperçu','Прослушать']
  };
  const storageKey='wf-device-feedback-v1';
  const defaults={sound:true,vibration:true,touch:false,haptics:false,volume:35};
  function savedPrefs(){try{return JSON.parse(root.localStorage.getItem(storageKey));}catch{return null;}}
  function readPrefs(saved=savedPrefs()){
    const next={...defaults};
    for(const key of switches)if(typeof saved?.[key]==='boolean')next[key]=saved[key];
    if(Number.isFinite(saved?.volume))next.volume=Math.max(0,Math.min(100,saved.volume));
    return next;
  }
  const initial=savedPrefs();
  let prefs=readPrefs(initial),audio,lastTap=-Infinity,vibratingUntil=0,mountCount=0;
  function canVibrate(){try{return typeof root.navigator?.vibrate==='function';}catch{return false;}}
  function vibrate(pattern){
    if(!canVibrate())return;
    try{
      if(root.navigator.vibrate(pattern)!==false){
        const duration=Array.isArray(pattern)?pattern.reduce((total,n)=>total+n,0):pattern;
        vibratingUntil=duration?performance.now()+duration:0;
      }
    }catch{}
  }
  let store;try{if(root.indexedDB)store=root.WFPushDevice?.create(root.indexedDB);}catch{}
  // Older account rebindings could discard the worker's device mute flags.
  if(typeof initial?.sound==='boolean'||typeof initial?.vibration==='boolean')store?.setFeedback(prefs).catch(()=>{});
  let resuming;
  function context(){
    try{
      const AudioContext=root.AudioContext||root.webkitAudioContext;
      if(!AudioContext)return null;
      if(!audio||audio.state==='closed'){
        audio=new AudioContext();
        resuming=null;
      }
      if((audio.state==='suspended'||audio.state==='interrupted')&&!resuming){
        const request=Promise.resolve(audio.resume()).catch(()=>{}).finally(()=>{
          if(resuming===request)resuming=null;
        });
        resuming=request;
      }
      return audio;
    }catch{return null;}
  }
  // A login or navigation gesture can precede the authenticated call surface.
  let warmup=0;
  function warmAfterPaint(){
    warmup=0;
    if(!root.document.hidden&&prefs.sound&&prefs.volume>0&&audio?.state!=='running')context();
  }
  function primeAudio(event){
    if(event.isTrusted&&!event.repeat&&!root.document.hidden&&prefs.volume>0&&
       (prefs.sound||prefs.touch)&&audio?.state!=='running'){
      // Opening an output device can block the first tap. Chromium retains
      // activation after the gesture. Keep gesture-only engines, previews,
      // touch tones and resuming an interrupted context synchronous.
      if(!audio&&!prefs.touch&&root.WFBusinessApp==='accounting'&&
         root.navigator?.userActivation?.hasBeenActive&&/Chrome\//.test(root.navigator.userAgent)&&
         !event.target?.closest?.('.wf-feedback-settings')){
        if(!warmup)warmup=root.requestAnimationFrame(()=>{root.setTimeout(warmAfterPaint,180);});
        return;
      }
      context();
    }
  }
  // Trusted clicks include taps, keyboard activation and assistive input.
  // A swipe ends with pointerup/touchend too. Creating the audio device
  // during either event can stall the drawer before it even receives touchend.
  for(const name of ['click','keydown'])root.document.addEventListener(name,primeAudio,{capture:true,passive:true});
  // The same tuned wood / glass motif as the Android resource overlay.
  const scores={
    incoming:[[0,392,.74,.88],[.15,587.33,.6,.72],[.32,739.99,.86,.9],[.83,493.88,.74,.74],[1,587.33,.58,.62],[1.21,880,1.05,.85],[1.21,440,.83,.42]],
    outgoing:[[0,392,.45,.68],[.24,493.88,.6,.52],[.36,587.33,.6,.45]],
    message:[[0,587.33,.32,.8],[.098,880,.55,1]]
  };
  function chime(ctx,key,volume,playing){
    if(!ctx||ctx.state!=='running'||!volume)return;
    const at=ctx.currentTime;
    for(const [offset,hz,duration,accent] of scores[key]||[]){
      for(const [ratio,level,decay] of [[1,.3,0],[2.003,.096,9],[3.98,.042,16]]){
        const osc=ctx.createOscillator(),gain=ctx.createGain(),start=at+offset,end=start+duration;
        osc.frequency.value=hz*ratio;gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(accent*level*volume,start+.009);
        gain.gain.setTargetAtTime(0,start+.009,1/(4.8/duration+decay));
        gain.gain.setValueAtTime(accent*level*volume*Math.exp(-(duration-.029)*(4.8/duration+decay)),end-.02);
        gain.gain.linearRampToValueAtTime(0,end);
        osc.connect(gain).connect(ctx.destination);playing?.set(osc,gain);
        osc.onended=()=>{playing?.delete(osc);osc.disconnect();gain.disconnect();};
        osc.start(start);osc.stop(end+.01);
      }
    }
  }
  function tone(touch=false){
    if(!audio||audio.state!=='running'||!prefs.volume)return;
    if(!touch&&root.WFMarkChatApp)return chime(audio,'message',prefs.volume/100);
    const notes=touch?[620]:[660,880];
    notes.forEach((hz,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+i*.11,end=start+(touch ? 0.045 : 0.18);
      osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002,prefs.volume*.0012),start+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(end+.01);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    });
  }
  function alert(){
    if(root.document.hidden)return;
    if(prefs.sound)tone();
    if(prefs.vibration)vibrate([45,65,45]);
  }
  function save(){
    try{root.localStorage.setItem(storageKey,JSON.stringify(prefs));}catch{}
    store?.setFeedback(prefs).catch(()=>{});
    root.dispatchEvent(new Event('wf-device-feedback'));
  }
  function mount(host,locale){
    const doc=host.ownerDocument,group=doc.createElement('fieldset'),legend=doc.createElement('legend');
    group.className='wf-feedback-settings';group.append(legend);
    const controls=new Map(),hint=doc.createElement('small');
    hint.id='wf-feedback-haptics-'+(++mountCount);
    for(const key of keys){
      const label=doc.createElement('label'),input=doc.createElement('input'),caption=doc.createElement('span');
      input.type=key==='volume'?'range':'checkbox';
      if(key==='volume'){input.min=0;input.max=100;}
      label.append(caption,input);group.append(label);controls.set(key,{input,caption});
      if(key==='haptics'){input.setAttribute('aria-describedby',hint.id);group.append(hint);}
      input.addEventListener('change',event=>{
        prefs[key]=key==='volume'?Number(input.value):input.checked;
        if((key==='sound'||key==='touch'||key==='volume')&&prefs[key])primeAudio(event);
        const disabledVibration=(key==='haptics'||key==='vibration')&&!prefs[key];
        const mutedDuringFeedback=key==='sound'&&!prefs.sound&&performance.now()<vibratingUntil;
        if(disabledVibration||mutedDuringFeedback)vibrate(0);
        save();
      });
    }
    const preview=doc.createElement('button');preview.type='button';preview.className='btn';
    let previewId=0;
    preview.onclick=async event=>{
      if(!event.isTrusted||doc.hidden)return;
      const id=++previewId;
      if(prefs.sound&&prefs.volume){context();if(resuming)await resuming;}
      if(id===previewId&&group.isConnected&&!doc.hidden)alert();
    };
    group.append(preview);host.append(group);
    const players=new Map(),examples=new Map();
    function stopSample(){
      for(const osc of players.keys()){try{osc.stop();}catch{/* Already stopped. */}}
      players.clear();
    }
    if(root.WFMarkChatApp){
      for(const [key,title] of [['incoming',['رنة الاتصال','Ringtone','Zil sesi','Sonnerie','Звонок']],['outgoing',['انتظار الرد','Ringback','Çalma tonu','Tonalité','Гудок']]]){
        const sample=doc.createElement('button');sample.type='button';sample.className='btn';
        sample.onclick=async event=>{
          if(!event.isTrusted)return;
          const id=++previewId,ctx=context();
          if(resuming)await resuming;
          if(!ctx||id!==previewId||!group.isConnected||doc.hidden||!prefs.sound)return;
          stopSample();chime(ctx,key,prefs.volume/100,players);
        };
        group.append(sample);examples.set(sample,title);
      }
    }
    function draw(){
      const lang=Math.max(0,langs.indexOf(locale()));
      for(const [sample,title] of examples){
        sample.textContent='▷ '+title[lang];sample.disabled=!prefs.sound||!prefs.volume;
      }
      if(!prefs.sound||!prefs.volume)stopSample();
      hint.hidden=!canVibrate();hint.textContent=labels.hapticHint[lang];
      legend.textContent=labels.title[lang];preview.textContent=labels.preview[lang];
      for(const [key,{input,caption}] of controls){
        const unavailable=key==='haptics'&&!canVibrate();
        input.disabled=unavailable;caption.textContent=labels[key][lang]+(unavailable?' · '+labels.unavailable[lang]:'');
        if(key==='volume')input.value=prefs.volume;else input.checked=prefs[key];
      }
    }
    draw();root.addEventListener('wf-device-feedback',draw);
    const observer=new MutationObserver(draw);observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
    return {dispose(){previewId++;stopSample();observer.disconnect();root.removeEventListener('wf-device-feedback',draw);group.remove();}};
  }
  function haptic(event,action){
    if(!event.isTrusted||root.document.hidden)return;
    const now=performance.now();
    if(prefs.haptics&&canVibrate()&&now-lastTap>=120){
      lastTap=now;vibrate(action==='record-start'?22:action==='record-stop'?16:12);
    }
  }
  function recordGesture(event,action){
    if(event instanceof root.PointerEvent&&['record-start','record-stop'].includes(action))haptic(event,action);
  }
  root.document.addEventListener('click',event=>{
    if(!event.isTrusted||root.document.hidden||event.target.closest?.('[inert],[aria-disabled="true"]')||
      !event.target.closest?.('button:not(:disabled),a[href],[role="button"]'))return;
    haptic(event,event.target.closest('[data-wf-haptic]')?.dataset.wfHaptic);
    if(prefs.touch)tone(true);
  },{capture:true,passive:true});
  root.addEventListener('storage',event=>{
    if(event.key!==storageKey&&event.key!==null)return;
    const next=readPrefs();if(prefs.haptics&&!next.haptics||prefs.vibration&&!next.vibration)vibrate(0);
    prefs=next;root.dispatchEvent(new Event('wf-device-feedback'));
  });
  root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden&&performance.now()<vibratingUntil)vibrate(0);});
  root.WFDeviceFeedback=Object.freeze({mount,alert,chime,recordGesture,getPreferences:()=>({...prefs}),getAudioContext:()=>audio||null});
})(window);
