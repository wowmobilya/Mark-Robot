(() => {
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const labels={
    listen:['استمع إلى ملخص مارك','Listen to Mark’s briefing','Mark’ın özetini dinle','Écouter le résumé de Mark','Прослушать сводку Mark'],
    details:['تفاصيل الفحص','Check details','Kontrol ayrıntıları','Détails du contrôle','Детали проверки'],
    stop:['أوقف القراءة','Stop reading','Okumayı durdur','Arrêter la lecture','Остановить чтение'],
    muted:['صوت مارك مكتوم.','Mark’s voice is muted.','Mark’ın sesi kapalı.','La voix de Mark est coupée.','Звук Марка выключен.'],
    unavailable:['تسجيل مارك الأصلي لهذه الحالة غير متاح. تفاصيل الفحص معروضة أدناه.','An original Mark recording for this status is unavailable. The check details appear below.','Bu durum için özgün Mark kaydı mevcut değil. Kontrol ayrıntıları aşağıda gösteriliyor.','L’enregistrement original de Mark pour cet état est indisponible. Les détails du contrôle figurent ci-dessous.','Для этого состояния исходная запись Марка недоступна. Подробности проверки приведены ниже.'],
    written:['الأرقام الحالية معروضة في التقرير.','Current figures appear in the written report.','Güncel değerler yazılı raporda yer alıyor.','Les chiffres actuels figurent dans le rapport écrit.','Текущие показатели приведены в тексте отчёта.']
  };
  function mount({host,language,read,waitForCheck}){
    const index=Math.max(0,languages.indexOf(language)),word=key=>labels[key][index];
    const wrapper=document.createElement('div'),button=document.createElement('button'),message=document.createElement('span');
    wrapper.className='platform-robot-briefing';button.className='platform-server-robot-refresh';message.className='platform-server-robot-note';
    button.type='button';button.textContent=word('listen');message.setAttribute('role','status');wrapper.append(button,message);host.append(wrapper);
    const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');
    summary.textContent=word('details');details.className='platform-server-robot-issues';details.hidden=true;details.append(summary,list);wrapper.append(details);
    function clearDetails(){list.replaceChildren();details.open=false;details.hidden=true;}
    function showDetails(value){
      clearDetails();if(!['ready','attention'].includes(value.state))return;
      for(const text of [...new Set([...(value.details||[]),...(value.readings||[])])]){
        if(typeof text==='string'&&text.trim()){const row=document.createElement('li');row.textContent=text;list.append(row);}
      }
      details.hidden=!list.childElementCount;
    }
    const report=host.closest('.platform-server-robot');
    let pending=null,disposed=false;
    function stop(){
      if(!pending)return;
      const {controller,context,node,gain,timer}=pending;pending=null;
      clearTimeout(timer);controller.abort();
      if(node){node.onended=null;try{node.stop();}catch{}node.disconnect();}
      gain?.disconnect();
      if(context.state!=='closed')void context.close().catch(()=>{});
      button.textContent=word('listen');
    }
    function valid(attempt){
      return !disposed&&pending===attempt&&!document.hidden&&host.isConnected&&read().state===attempt.state;
    }
    async function play(event){
      if(!event.isTrusted||disposed||document.hidden||!host.isConnected)return;
      if(pending){stop();return;}
      let reading=read(),state=reading.state;showDetails(reading);
      const loudness=window.WFVoiceLoudness,prefs=loudness?.markPreferences?.();
      if(prefs&&(prefs.speechEnabled===false||!prefs.speechVolume)){message.textContent=word('muted');return;}
      const catalog=window.WFMarkVoice,AudioEngine=window.AudioContext||window.webkitAudioContext;
      if(language!=='ar'||!catalog||!AudioEngine||!loudness?.prepareMarkBuffer){message.textContent=word('unavailable');return;}
      let context;try{context=new AudioEngine();}catch{message.textContent=word('unavailable');return;}
      const attempt={state,context,controller:new AbortController(),node:null,gain:null,timer:null,waiting:false};
      pending=attempt;message.textContent='';button.textContent=word('stop');
      attempt.timer=setTimeout(()=>{if(pending===attempt){stop();message.textContent=word('unavailable');}},12000);
      try{
        // Resume on the trusted click, then choose the verified clip once the live check settles.
        const resumed=context.resume(),check=waitForCheck?.();
        if(check){
          attempt.waiting=true;
          await Promise.all([check,resumed]);
          if(pending!==attempt||disposed||document.hidden||!host.isConnected)return;
          reading=read();state=attempt.state=reading.state;
          attempt.waiting=false;showDetails(reading);
        }
        const [clip]=await Promise.all([catalog.adminClip(language,state,attempt.controller.signal),resumed]);
        if(!valid(attempt))return;
        if(!clip)throw Error('VOICE_UNAVAILABLE');
        const bytes=await catalog.audioBytes(clip,attempt.controller.signal);
        if(!valid(attempt))return;
        const buffer=await context.decodeAudioData(bytes);
        if(!valid(attempt))return;
        const prepared=await loudness.prepareMarkBuffer(buffer,{signal:attempt.controller.signal});
        if(!valid(attempt))return;
        const settings=loudness.markPreferences();
        if(!settings.speechEnabled||!settings.speechVolume){stop();message.textContent=word('muted');return;}
        const node=context.createBufferSource(),gain=context.createGain();attempt.node=node;attempt.gain=gain;
        node.buffer=prepared;gain.gain.value=settings.speechVolume;
        node.connect(gain);gain.connect(context.destination);
        node.onended=()=>{if(pending===attempt)stop();};
        clearTimeout(attempt.timer);node.start();
        message.textContent=clip.text+(['ready','attention'].includes(state)?' '+word('written'):'');
      }catch{
        if(pending===attempt){stop();message.textContent=word('unavailable');}
      }finally{if(pending===attempt&&!valid(attempt))stop();}
    }
    function preferencesChanged(){
      if(!pending)return;
      const prefs=window.WFVoiceLoudness.markPreferences();
      if(!prefs.speechEnabled||!prefs.speechVolume){stop();message.textContent=word('muted');}
      else if(pending.gain)pending.gain.gain.value=prefs.speechVolume;
    }
    function changed(){if(pending&&!valid(pending)){stop();message.textContent='';}}
    const observer=new MutationObserver(()=>{
      if(pending?.waiting)return;
      stop();clearDetails();message.textContent='';
    });
    if(report)observer.observe(report,{attributes:true,attributeFilter:['data-state']});
    button.addEventListener('click',play);
    document.addEventListener('visibilitychange',changed);
    window.addEventListener('wf-robot-preferences',preferencesChanged);window.addEventListener('pagehide',stop);
    return ()=>{disposed=true;stop();observer.disconnect();window.removeEventListener('wf-robot-preferences',preferencesChanged);document.removeEventListener('visibilitychange',changed);window.removeEventListener('pagehide',stop);button.removeEventListener('click',play);wrapper.remove();};
  }
  window.WFPlatformRobotBriefing=Object.freeze({mount});
})();
