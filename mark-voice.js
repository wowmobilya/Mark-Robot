/* Licensed Mark recordings. A committed catalog and the corresponding audio are released together. */
(() => {
  'use strict';
  function readProfile(value){
    const text=(item,max)=>typeof item==='string'&&item.trim()===item&&item.length>0&&item.length<=max;
    const provider=value?.provider,generation=value?.generation,reference=value?.reference;
    if(!value||Array.isArray(value)||!text(value.id,100)||!Number.isSafeInteger(value.version)||value.version<1||
      !text(value.name,120)||!text(provider?.name,80)||!text(provider?.modelName,80)||
      !Number.isSafeInteger(provider?.voiceId)||provider.voiceId<1||!Number.isSafeInteger(provider?.modelId)||provider.modelId<1||
      generation?.language!=='Arabic'||!Number.isFinite(generation.voice_stability)||generation.voice_stability<0||generation.voice_stability>1||
      !text(generation.voiceEffect,40)||value.fallback!=='written-text'||value.automaticVoiceSubstitution!==false||
      typeof reference?.path!=='string'||!/^assets\/robot-identity\/[A-Za-z0-9][A-Za-z0-9_-]*\.mp3$/.test(reference.path)||
      typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256))return null;
    // Snapshot the validated configuration; recording metadata below describes
    // what was generated and cannot silently select a different runtime voice.
    return Object.freeze({voice:value.name,engine:provider.modelName+' via '+provider.name,voiceId:provider.voiceId,
      stability:generation.voice_stability,voiceEffect:generation.voiceEffect,referencePath:reference.path,referenceHash:reference.sha256});
  }
  const profile=readProfile(window.WFMarkVoiceProfile),voice=profile?.voice||'';
  const matchesVoice=data=>!!profile&&data?.voice===voice&&data.engine===profile.engine&&data.voiceId===profile.voiceId&&
    data.stability===profile.stability&&data.voiceEffect===profile.voiceEffect;
  // Provenance of the committed greetings, retained with their scripts and hashes.
  const identityProvenance=Object.freeze({voice:'Mark - Natural Conversations',engine:'Eleven v3 via Artlist',voiceId:224932,stability:0.5,voiceEffect:'NONE'});
  const identityClips={
  "ar": {
    "url": (profile?.referencePath||'')+'?v=3',
    "text": "أهلين أستاذ حَسَن الحِلو. أنا مساعدك الذكي في واو فِرْنِتْشَر. هون لَساعدك بتنظيم الشغل وقراءة التقارير بوضوح. صمّمني وبرمجني المهندس مُعتَز بالله حاج شعبان. أنا جاهز، خلّينا نبلّش.",
    "sha256": profile?.referenceHash||'',
    "generationId": "01a1f54b-787b-72e1-816b-3ff922f4f45e"
  },
  "tr": {
    "url": "assets/robot-identity/tr.mp3?v=2",
    "text": "Merhaba Hasan El Helo Bey. Ben WOW Furniture’daki akıllı asistanınızım. İşlerinizi düzenlemek ve raporlarınızı açıkça okumak için buradayım. Beni mühendis Moataz Bellah Haj Shaaban tasarladı ve programladı. Hazırım, başlayalım.",
    "sha256": "c008b713a1d709b7a6bbffb706dcc52f2a4cc8ba40ac6770fb0068e3e936577f",
    "generationId": "01a1f54b-8578-790d-9073-8723fe6782c0"
  },
  "en": {
    "url": "assets/robot-identity/en.mp3?v=2",
    "text": "Hello, Mr. Hassan Al-Hilou. I am your smart assistant at WOW Furniture. I'm here to help organize your work and read your reports clearly. I was designed and programmed by engineer Moataz Bellah Haj Shaaban. I'm ready, let's begin.",
    "sha256": "21c5ab66df021868c8915c68ea985177ba891d76a8de140644deb2bef0b92016",
    "generationId": "01a1f54b-8f1b-72b2-ae96-c2799a045d21"
  },
  "fr": {
    "url": "assets/robot-identity/fr.mp3?v=2",
    "text": "Bonjour, Monsieur Hassan Al-Hilou. Je suis votre assistant intelligent de WOW Furniture. Je suis là pour organiser votre travail et lire clairement vos rapports. J’ai été conçu et programmé par l’ingénieur Moataz Bellah Haj Shaaban. Je suis prêt, commençons.",
    "sha256": "ed75c74a4894840b33bdd10058b99d9ab6690ab26591238f2b35d4f4b9ff78b2",
    "generationId": "01a1f54b-89cd-7c49-897b-2fc691a33889"
  },
  "ru": {
    "url": "assets/robot-identity/ru.mp3?v=2",
    "text": "Здравствуйте, господин Хасан Аль-Хилу. Я ваш умный помощник в WOW Furniture. Я помогу организовать работу и ясно прочитать ваши отчёты. Меня создал и запрограммировал инженер Моатаз Беллах Хадж Шаабан. Я готов, давайте начнём.",
    "sha256": "64a5cf3804c5d609b441fe3056ca400e455d772b4f3d5ab4cabab94ba1bc0f6d",
    "generationId": "01a1f54b-8134-7b72-8d64-a06861eec20d"
  }
};
  const states=new Set(['idle','checking','ready','attention','partial','staleState','unavailable','unreachable','unverified']);
  const base=new URL('.',document.currentScript?.src||document.baseURI);
  const identity=locale=>matchesVoice(identityProvenance)&&Object.hasOwn(identityClips,locale)?identityClips[locale]:null;
  let catalog=null,helpCatalog=null;const approvedClips=new WeakSet();
  const reportGreeting=Object.freeze({url:'assets/robot-identity/report-greeting-hassan-ar.mp3',
    text:'أهلين أُستاذ حَسَن، كيفَك اليوم؟ خلّيني خَبِّرَك شو صار بالشَّركة اليوم. مِنبلِّش بأهمّ الأرقام، ومنمشي فيها سَوا، وَحدة وَحدة.',
    generationId:'01a22de5-228e-780f-a6a7-c524f323bdc8',sha256:'10771693d087100f9c768f293addc5739f99fc24b6f0b6213b00f47dd67f2350',provenance:identityProvenance});
  if(matchesVoice(identityProvenance))approvedClips.add(reportGreeting);
  for(const clip of Object.values(identityClips)){Object.freeze(clip);if(matchesVoice(identityProvenance))approvedClips.add(clip);}
  const helpTopics=new Set(['onboarding','workflowDesign','workflowRules','materials','materialTotals','runs','cad']);
  async function digest(bytes){
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
  }
  async function adminCatalog(signal){
    if(catalog)return catalog;
    const response=await fetch(new URL('assets/mark-admin/metadata.json?v=268',base),{credentials:'omit',redirect:'error',signal});
    if(!response.ok)throw Error('VOICE_UNAVAILABLE');
    const descriptor=await response.arrayBuffer();
    if(descriptor.byteLength>32768||await digest(descriptor)!=='a0bb20f7c6cbb63107e9f9daa9a38c66ee940d7f77de12fb346c374741b75b72')throw Error('VOICE_INTEGRITY');
    const data=JSON.parse(new TextDecoder().decode(descriptor));
    if(data?.version!==1||!matchesVoice(data)||data.locale!=='ar'||!data.clips)throw Error('VOICE_UNAVAILABLE');
    const result=new Map();
    for(const [state,clip] of Object.entries(data.clips)){
      const path='assets/mark-admin/ar-'+state+'.mp3';
      if(!states.has(state)||clip?.path!==path||typeof clip.text!=='string'||!clip.text.trim()||clip.text.length>700||
        typeof clip.sha256!=='string'||!/^[a-f0-9]{64}$/.test(clip.sha256)||typeof clip.generationId!=='string'||!/^[a-f0-9-]{36}$/i.test(clip.generationId))continue;
      const entry=Object.freeze({url:new URL(path,base).href,text:clip.text,sha256:clip.sha256});
      approvedClips.add(entry);result.set(state,entry);
    }
    catalog=result;return result;
  }
  async function adminClip(locale,state,signal){
    if(!profile||locale!=='ar'||!states.has(state))return null;
    return (await adminCatalog(signal)).get(state)||null;
  }
  async function helpClip(locale,topic,signal){
    if(!profile||locale!=='ar'||!helpTopics.has(topic))return null;
    if(!helpCatalog){
      const response=await fetch(new URL('assets/mark-help/metadata.json?v=271',base),{credentials:'omit',redirect:'error',signal});
      if(!response.ok)throw Error('VOICE_UNAVAILABLE');
      const descriptor=await response.arrayBuffer();
      if(descriptor.byteLength>32768||await digest(descriptor)!=='e56a14676136a43d3d24a1b0034c4cf014e89d421c23ef1c3656c43d7cccb106')throw Error('VOICE_INTEGRITY');
      const data=JSON.parse(new TextDecoder().decode(descriptor));
      if(data?.version!==1||!matchesVoice(data)||data.locale!=='ar'||!data.clips)throw Error('VOICE_UNAVAILABLE');
      const result=new Map();
      for(const [key,clip] of Object.entries(data.clips)){
        const path='assets/mark-help/ar-'+key+'.mp3';
        if(!helpTopics.has(key)||clip?.path!==path||typeof clip.text!=='string'||!clip.text.trim()||clip.text.length>2200||
          typeof clip.sha256!=='string'||!/^[a-f0-9]{64}$/.test(clip.sha256)||typeof clip.generationId!=='string'||!/^[a-f0-9-]{36}$/i.test(clip.generationId))continue;
        const entry=Object.freeze({url:new URL(path,base).href,text:clip.text,sha256:clip.sha256});
        approvedClips.add(entry);result.set(key,entry);
      }
      helpCatalog=result;
    }
    return helpCatalog.get(topic)||null;
  }
  async function audioBytes(clip,signal){
    if(!approvedClips.has(clip))throw Error('VOICE_UNAVAILABLE');
    const response=await fetch(new URL(clip.url,base),{credentials:'omit',redirect:'error',signal});
    if(!response.ok)throw Error('VOICE_UNAVAILABLE');
    const bytes=await response.arrayBuffer();
    if(!bytes.byteLength||bytes.byteLength>5*1024*1024)throw Error('VOICE_UNAVAILABLE');
    if(await digest(bytes)!==clip.sha256)throw Error('VOICE_INTEGRITY');
    return bytes;
  }
  function accountScope({report=false}={}){
    const access=window.WFAccountAccess;
    if(!access||document.documentElement.dataset.wfAccountState!=='ready'||(report&&access.can?.('reports.view')!==true))return null;
    const local=access.service?.getSnapshot?.();
    if(typeof local?.configured!=='boolean')return null;
    const account=local.currentAccount;
    if(local.configured&&(!account||account.status!=='active'))return null;
    const remote=access.isRemote?.()===true,cloud=window.WFCloud?.getSnapshot?.();
    if(remote&&(!cloud?.authenticated||!cloud.userId||!cloud.workspaceId||cloud.userId!==account?.id||
      cloud.currentAccount?.id!==account.id||cloud.role!==account.role||cloud.currentAccount.role!==account.role||
      !Number.isSafeInteger(cloud.authGeneration)||!Number.isSafeInteger(cloud.sessionVersion)||cloud.sessionVersion!==account.sessionVersion||
      cloud.currentAccount.status!=='active'||cloud.currentAccount.sessionVersion!==cloud.sessionVersion))return null;
    return JSON.stringify([remote,local.configured,account?.id,account?.role,account?.sessionVersion,cloud?.authenticated,
      cloud?.workspaceId,cloud?.userId,cloud?.authGeneration,cloud?.sessionVersion]);
  }
  window.WFMarkVoice=Object.freeze({voice,identity,reportGreeting,adminClip,helpClip,audioBytes,accountScope});
})();
