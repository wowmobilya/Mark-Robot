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
  function context(){
    const AudioContext=root.AudioContext||root.webkitAudioContext;
    if(!AudioContext)return;
    audio||=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return audio;
  }
  function tone(touch=false){
    if(!audio||audio.state!=='running'||!prefs.volume)return;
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
      input.addEventListener('change',()=>{
        prefs[key]=key==='volume'?Number(input.value):input.checked;
        const disabledVibration=(key==='haptics'||key==='vibration')&&!prefs[key];
        const mutedDuringFeedback=key==='sound'&&!prefs.sound&&performance.now()<vibratingUntil;
        if(disabledVibration||mutedDuringFeedback)vibrate(0);
        save();
      });
    }
    const preview=doc.createElement('button');preview.type='button';preview.className='btn';
    preview.onclick=async()=>{const ctx=context();if(ctx?.state==='suspended')await ctx.resume().catch(()=>{});alert();};
    group.append(preview);host.append(group);
    function draw(){
      const lang=Math.max(0,langs.indexOf(locale()));
      hint.hidden=!canVibrate();hint.textContent=labels.hapticHint[lang];
      legend.textContent=labels.title[lang];preview.textContent=labels.preview[lang];
      for(const [key,{input,caption}] of controls){
        const unavailable=key==='haptics'&&!canVibrate();
        input.disabled=unavailable;caption.textContent=labels[key][lang]+(unavailable?' · '+labels.unavailable[lang]:'');
        if(key==='volume')input.value=prefs.volume;else input.checked=prefs[key];
      }
    }
    draw();root.addEventListener('wf-device-feedback',draw);
    new MutationObserver(draw).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  root.document.addEventListener('click',event=>{
    if(!event.isTrusted||root.document.hidden||event.target.closest?.('[inert],[aria-disabled="true"]')||
      !event.target.closest?.('button:not(:disabled),a[href],[role="button"]'))return;
    const now=performance.now();
    if(prefs.haptics&&canVibrate()&&now-lastTap>=120){lastTap=now;vibrate(12);}
    if(prefs.touch||prefs.sound)context();
    if(prefs.touch)tone(true);
  },{capture:true,passive:true});
  root.addEventListener('storage',event=>{
    if(event.key!==storageKey&&event.key!==null)return;
    const next=readPrefs();if(prefs.haptics&&!next.haptics||prefs.vibration&&!next.vibration)vibrate(0);
    prefs=next;root.dispatchEvent(new Event('wf-device-feedback'));
  });
  root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden&&performance.now()<vibratingUntil)vibrate(0);});
  root.WFDeviceFeedback=Object.freeze({mount,alert});
})(window);
