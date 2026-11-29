// Each recording contains exactly one displayed sentence. Its own playback events drive highlighting.
(() => {
  'use strict';
  const title='شرح مارك لمكالمات الشركات';
  const labels={
    ar:'شرح مارك للمكالمات بالعربي',en:'Call guide narrated by Mark in Arabic',tr:'Mark ile Arapça arama kılavuzu',fr:'Guide des appels raconté en arabe par Mark',ru:'Инструкция по звонкам на арабском с Марком'
  };
  const scripts=['من لوحة الإدارة فيك تشوف حالة تمرير المكالمات واستهلاك الحساب.','افتح صفحة الشركة لتشوف قديش بقي من دقايق الصوت والفيديو.','إذا غيّرت حدّ الدقايق، احفظ التعديل وراجع الرقم الجديد بنفس الصفحة.'];
  const root=new URL('../assets/mark-server-guide/',document.currentScript.src);
  const hashes=['0584cf855e8f86a5b7c0213b6e4493fc9f3f1eafb4068cb92268cf3f7070c2e2','5db9f3ad0285ab9aa82567a993f216bd7df721978bc934a6d7afe38f4f1a2d07','03a279d9a6bfe7951d1f1c1150bcfb01259a386fe0297053c01230e46aedec5e'];
  function wav(buffer){
    const samples=buffer.getChannelData(0),bytes=new ArrayBuffer(44+2*samples.length),view=new DataView(bytes);
    const tag=(at,s)=>{for(let n=0;n<s.length;n++)view.setUint8(at+n,s.charCodeAt(n));};
    tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);
    view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*2,true);
    view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,samples.length*2,true);
    for(let i=0;i<samples.length;i++)view.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
    return new Blob([bytes],{type:'audio/wav'});
  }
  function mount(host,language){
    const section=document.createElement('section'),heading=document.createElement('h4'),readerHost=document.createElement('div');
    const controls=document.createElement('div'),button=document.createElement('button'),reset=document.createElement('button'),notice=document.createElement('p');
    heading.textContent=labels[language]||labels.en;section.append(heading,controls,notice,readerHost);host.append(section);
    controls.dir='rtl';controls.lang='ar';controls.append(button,reset);button.type=reset.type='button';
    reset.textContent='إيقاف';notice.setAttribute('role','status');notice.lang='ar';notice.dir='rtl';
    let position=0,reader=null,loading=false,sequence=0,controller=null,clipUrl=null,context=null;
    const player=new Audio();player.preload='none';
    function sync(){button.textContent=loading?'جارٍ تجهيز الصوت…':!player.paused?'إيقاف مؤقت':clipUrl?'متابعة القراءة':'اسمع شرح مارك';button.disabled=loading;reset.disabled=!clipUrl&&!loading;}
    function clearClip(){if(clipUrl){URL.revokeObjectURL(clipUrl);clipUrl=null;}player.removeAttribute('src');}
    function stop(){sequence++;controller?.abort();controller=null;loading=false;player.pause();clearClip();reader?.clearActiveSegment();position=0;sync();}
    function openText(){
      if(reader)return;
      reader=window.WFPlatformGuideReader.open(readerHost,{filename:title,language:'ar',kind:'text',bytes:new TextEncoder().encode(scripts.join('\n\n')),onClose:()=>{stop();reader?.close();reader=null;}});
      const actual=reader.getNarrationSegments();
      if(actual.length!==scripts.length||scripts.some((s,i)=>actual[i]!==s))throw Error('text-mismatch');
    }
    function applyPrefs(){
      const prefs=window.WFVoiceLoudness?.markPreferences?.();
      if(!prefs||!prefs.speechEnabled||!prefs.speechVolume){stop();notice.textContent='فعّل صوت مارك من الإعدادات للاستماع.';return false;}
      player.volume=prefs.speechVolume;player.preservesPitch=true;player.playbackRate=prefs.speechRate;return true;
    }
    function failed(){stop();notice.textContent='تعذّر تشغيل التسجيل. فيك تقرأ الشرح المكتوب أو تعيد المحاولة.';}
    async function play(){
      if(!player.paused){player.pause();reader?.clearActiveSegment();sync();return;}
      try{openText();}catch{failed();return;}
      if(!applyPrefs())return;
      const profile=window.WFMarkVoiceProfile;
      if(profile?.id!=='mark-original-syrian-v1'||profile.provider?.voiceId!==224932||profile.provider?.modelId!==2070){failed();return;}
      notice.textContent='';const attempt=++sequence;loading=true;sync();
      try{
        if(!clipUrl){
          controller=new AbortController();const {signal}=controller;
          const response=await fetch(new URL('ar-'+(position+1)+'.mp3',root),{signal,credentials:'same-origin',redirect:'error'});
          if(!response.ok)throw Error();
          const bytes=await response.arrayBuffer();
          if(bytes.byteLength>300000)throw Error();
          const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
          if(digest!==hashes[position]||signal.aborted)throw Error();
          context||=new (window.AudioContext||window.webkitAudioContext)();
          const decoded=await context.decodeAudioData(bytes);
          const prepared=await window.WFVoiceLoudness.prepareMarkBuffer(decoded,{signal});
          if(attempt!==sequence)return;
          clipUrl=URL.createObjectURL(wav(prepared));player.src=clipUrl;
        }
        if(!applyPrefs()||attempt!==sequence)return;
        await player.play();
      }catch{if(attempt===sequence)failed();}
      finally{if(attempt===sequence){loading=false;sync();}}
    }
    player.onplaying=()=>{if(reader&&clipUrl&&!player.paused){reader.setActiveSegment(position,{scroll:true});sync();}};
    player.onpause=()=>{if(player.paused){reader?.clearActiveSegment();sync();}};
    player.onended=()=>{reader?.clearActiveSegment();clearClip();if(++position<scripts.length){void play();}else{stop();notice.textContent='انتهت القراءة.';}};
    player.onerror=()=>{if(clipUrl)failed();};
    const clear=()=>{stop();notice.textContent='';};
    const hidden=()=>{if(document.hidden)clear();};
    const externalReader=e=>{if(!readerHost.contains(e.target))clear();};
    host.addEventListener('wf-guide-reader-opened',externalReader);
    document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',clear);window.addEventListener('wf-robot-preferences',applyPrefs);
    button.onclick=play;reset.onclick=clear;sync();
    return ()=>{host.removeEventListener('wf-guide-reader-opened',externalReader);document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',clear);window.removeEventListener('wf-robot-preferences',applyPrefs);stop();reader?.close();reader=null;context?.close().catch(()=>{});section.remove();};
  }
  window.WFPlatformGuideSpeech=Object.freeze({mount});
})();
