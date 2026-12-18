/* Contextual Mark help. Only bounded topic/error names and explicit navigation callbacks cross this boundary. */
(function (root) {
  'use strict';
  const copy=root.WFMarkHelpCopy, doc=root.document;
  if (!copy || !doc) return;
  const scriptUrl=doc.currentScript?.src;
  const markImage=window.WOWChatBrand?.icon||(scriptUrl?new URL('assets/mark-face.svg',scriptUrl).href:'assets/mark-face.svg');
  const actions=Object.freeze({
    onboarding:[], cad:['cad'],workflowDesign:['designer'],workflowRules:['designer'],materials:['recipes'],materialTotals:['materials'],
    runs:['inbox'],translation:['translation'],invoices:['invoices'],chat:['chat'],devicePermissions:[],
    products:['products'],accounts:['accounts'],reports:['reports'],purchasing:['purchasing'],gallery:['gallery'],
    finance:['finance'],labels:['labels'],files:['files'],settings:['settings']
  });
  const actionTopics={designer:'workflowDesign',recipes:'materials',materials:'materialTotals',inbox:'runs'};
  const recordable=new Set(['onboarding','workflowDesign','workflowRules','materials','materialTotals','runs','cad']);
  const scope=()=>root.WFMarkVoice?.accountScope?.() ?? null;
  const route=()=>doc.querySelector('.page.active')?.id || '';
  const language=()=>copy.locale(doc.documentElement.lang || 'ar');
  const settings=()=>root.WFVoiceLoudness?.markPreferences?.() || {};
  const speech=()=>root.WFProgramSpeech?.getState?.() || {};
  function canPlay() {
    const preferences=settings(), reading=speech();
    if (reading.active) return 'busy';
    if (preferences.speechEnabled===false || preferences.speechVolume===0 || ['disabled','muted'].includes(reading.state)) return 'muted';
    return '';
  }
  function element(tag,className,text) {
    const el=doc.createElement(tag);
    if(className) el.className=className;
    if(text) el.textContent=text;
    return el;
  }
  let current=null;
  function open(options={}) {
    if(!options || typeof options!=='object') options={};
    if(current) current.close(false);
    const previous=doc.activeElement, openedScope=scope(), openedRoute=route(), locale=language();
    const source=options.sourceElement?.ownerDocument===doc?options.sourceElement:null;
    const word=key=>copy.string(key,locale);
    const buttons=new Map();
    for(const name of new Set(Object.values(actions).flat())) {
      if(typeof options.actions?.[name]==='function' && Object.hasOwn(options.actions,name)) buttons.set(name,options.actions[name]);
    }
    const platform=doc.querySelector('#installPlatform')?doc.querySelector('#content'):null;
    const initialTopic=platform?'platform':copy.topicForPage(openedRoute);
    const topics=options.domain==='furniture'?['cad','materials','materialTotals']:copy.topics;
    let topic=topics.includes(options.topic)?options.topic:(topics.includes(initialTopic)?initialTopic:topics[0]);
    const voiceSettings=typeof options.actions?.voiceSettings==='function' && Object.hasOwn(options.actions,'voiceSettings')?options.actions.voiceSettings:null;
    let code=typeof options.code==='string' && options.code.length<=64?options.code:null;
    const dialog=element('dialog','wf-mark-help'),header=element('header','wf-mark-help-head');
    dialog.setAttribute('aria-labelledby','wf-mark-help-title');
    dialog.lang=locale;dialog.dir=locale==='ar'?'rtl':'ltr';
    const badge=element('img','wf-mark-help-face');badge.src=markImage;badge.alt='';badge.width=48;badge.height=48;
    const brand=element('span','wf-mark-help-brand',word('guide')),closeButton=element('button','wf-mark-help-close',word('close'));
    closeButton.type='button';header.append(badge,brand,closeButton);
    const picker=element('label','wf-mark-help-picker',word('topic')),select=element('select');
    for(const key of topics) {
      const item=element('option','',copy.guide(key,locale).title);item.value=key;select.append(item);
    }
    picker.append(select);
    const title=element('h2'),summary=element('p','wf-mark-help-summary'),detail=element('p');
    title.id='wf-mark-help-title';title.tabIndex=-1;
    const nextHeading=element('h3','',word('next')),next=element('p');
    const recovery=element('section','wf-mark-help-recovery'),recoveryText=element('p');
    recovery.append(element('h3','',word('fix')),recoveryText);
    const shortcuts=element('div','wf-mark-help-actions'),voiceControls=element('div','wf-mark-help-actions');
    const listen=element('button','wf-mark-help-listen'),pause=element('button'),stop=element('button','',word('stop'));
    for(const button of [listen,pause,stop]) button.type='button';
    voiceControls.append(listen,pause,stop);
    const volumeLabel=element('span','wf-mark-help-volume');
    const volumeSettings=element('button','',word('volumeSettings'));volumeSettings.type='button';
    voiceControls.append(volumeLabel,volumeSettings);volumeSettings.hidden=!voiceSettings;
    volumeSettings.addEventListener('click',()=>{if(sameContext()){close();voiceSettings?.();}});
    const status=element('p','wf-mark-help-status'),transcript=element('details','wf-mark-help-transcript'),script=element('p');
    status.setAttribute('role','status');transcript.append(element('summary','',word('script')),script);
    const content=element('div','wf-mark-help-body');
    content.append(picker,title,summary,detail,recovery,nextHeading,next,shortcuts,voiceControls,status,transcript);
    dialog.append(header,content);
    const lifecycle=new AbortController(), signal=lifecycle.signal;
    let alive=true,playing=null;
    function sameContext() {
      return alive && (!source||source.isConnected) && dialog.isConnected && dialog.open && !doc.hidden && language()===locale && scope()===openedScope && route()===openedRoute;
    }
    function supportsClip() {
      const catalog=root.WFMarkVoice;
      return locale==='ar' && recordable.has(topic) && typeof catalog?.helpClip==='function' && typeof catalog?.audioBytes==='function' && typeof root.WFVoiceLoudness?.prepareMarkBuffer==='function' &&
        typeof (root.AudioContext || root.webkitAudioContext)==='function';
    }
    function audioControls() {
      listen.textContent=word('listen');
      listen.hidden=!!playing || !supportsClip();
      pause.hidden=!playing?.node;
      pause.textContent=word(playing?.paused?'resume':'pause');pause.disabled=!!playing?.switching;
      stop.hidden=!playing;
      const level=Math.round(100*(settings().speechVolume??1));
      volumeLabel.textContent=word('volume')+' '+new Intl.NumberFormat(locale,{numberingSystem:'latn',style:'percent'}).format(level/100);
      voiceControls.hidden=listen.hidden && pause.hidden && stop.hidden;
    }
    function cancelAudio(message='') {
      const old=playing;
      playing=null;
      if(old){
        clearTimeout(old.timer);old.controller.abort();
        if(old.node){old.node.onended=null;try{old.node.stop();}catch{}old.node.disconnect();}
        if(old.context.state!=='closed') void old.context.close().catch(()=>{});
      }
      audioControls();status.textContent=message?word(message):'';
    }
    function close(restore=true) {
      if(!alive) return;
      alive=false;cancelAudio();observer.disconnect();lifecycle.abort();current=null;
      if(dialog.open) dialog.close();dialog.remove();
      if(restore && previous?.isConnected) previous.focus({preventScroll:true});
    }
    function render(){
      const data=copy.guide(topic,locale,code);
      select.value=topic;title.textContent=data.title;summary.textContent=data.summary;detail.textContent=data.detail;detail.hidden=!data.detail;
      next.textContent=data.next;recovery.hidden=!data.recovery;recoveryText.textContent=data.recovery||'';
      shortcuts.replaceChildren();
      for(const name of actions[topic]||[]) {
        const run=buttons.get(name);if(!run)continue;
        const button=element('button','wf-mark-help-link',copy.guide(actionTopics[name]||name,locale).title);
        button.type='button';button.addEventListener('click',()=>{if(!sameContext())return;close();run();});shortcuts.append(button);
      }
      shortcuts.hidden=!shortcuts.childElementCount;script.textContent='';transcript.hidden=true;transcript.open=false;
      audioControls();status.textContent=supportsClip()?'':word('unavailable');
    }
    async function play(event){
      if(playing || !event.isTrusted || !sameContext() || !supportsClip()) return;
      const denied=canPlay();if(denied){status.textContent=word(denied);return;}
      const Engine=root.AudioContext||root.webkitAudioContext;
      let context;
      try{context=new Engine();}catch{status.textContent=word('unavailable');return;}
      const attempt={controller:new AbortController(),context,node:null,gain:null,timer:null,paused:false,switching:false};
      playing=attempt;
      const valid=()=>playing===attempt && sameContext() && !canPlay();
      attempt.timer=setTimeout(()=>{if(playing===attempt)cancelAudio('unavailable');},15000);
      audioControls();status.textContent=word('loading');
      // Resume in the actual click stack, before awaiting bytes (including Safari).
      try{
        const catalog=root.WFMarkVoice;
        const [,clip]=await Promise.all([context.resume(),catalog.helpClip(locale,topic,attempt.controller.signal)]);
        if(!valid())return;
        if(!clip || typeof clip.text!=='string' || !clip.text.trim() || clip.text.length>1600)throw Error('UNAVAILABLE');
        const bytes=await catalog.audioBytes(clip,attempt.controller.signal);
        if(!valid())return;
        const buffer=await context.decodeAudioData(bytes);
        if(!valid())return;
        await root.WFVoiceLoudness.prepareMarkBuffer(buffer,{signal:attempt.controller.signal});
        if(!valid())return;
        const node=context.createBufferSource(), gain=context.createGain(), preferences=settings();
        attempt.node=node;attempt.gain=gain;
        gain.gain.value=Math.max(0,Math.min(1,Number.isFinite(preferences.speechVolume)?preferences.speechVolume:1));
        // Keep the original recording at native speed; AudioBufferSource rate changes also transpose pitch.
        node.buffer=buffer;
        node.connect(gain);gain.connect(context.destination);
        node.onended=()=>{if(playing===attempt)cancelAudio();};
        script.textContent=clip.text;transcript.hidden=false;transcript.open=true;
        clearTimeout(attempt.timer);node.start();audioControls();status.textContent='';
      }catch{if(playing===attempt)cancelAudio('unavailable');}
      finally{if(playing===attempt&&!valid())cancelAudio();}
    }
    async function togglePause(event) {
      const attempt=playing;
      if(!event.isTrusted || !attempt?.node || attempt.switching || !sameContext())return;
      attempt.switching=true;audioControls();
      try{
        if(attempt.paused)await attempt.context.resume();else await attempt.context.suspend();
        if(playing===attempt)attempt.paused=!attempt.paused;
      }catch{if(playing===attempt)cancelAudio('unavailable');}
      finally{attempt.switching=false;if(playing===attempt)audioControls();}
    }
    const changed=()=>{
      if(!sameContext()){close();return;}
      audioControls();
      if(!playing)return;
      const reason=canPlay();if(reason){cancelAudio(reason);return;}
      const preferences=settings();
      if(playing.gain && Number.isFinite(preferences.speechVolume)) playing.gain.gain.value=Math.max(0,Math.min(1,preferences.speechVolume));
    };
    const observer=new MutationObserver(records=>{
      if(platform && records.some(record=>record.target===platform && record.type==='childList'))close();
      else changed();
    });
    current={close};
    select.addEventListener('change',()=>{if(!topics.includes(select.value))return;cancelAudio();topic=select.value;code=null;render();});
    closeButton.addEventListener('click',()=>close());
    listen.addEventListener('click',play);pause.addEventListener('click',togglePause);stop.addEventListener('click',()=>cancelAudio());
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('close',()=>close());
    doc.addEventListener('visibilitychange',changed,{signal});
    for(const name of ['wf-account-access-change','wf-cloud-session-change','wf-robot-report-purge','wf-program-speech-state',
      'wf-robot-preferences'])root.addEventListener(name,changed,{signal});
    for(const name of ['pagehide','hashchange','popstate'])root.addEventListener(name,()=>close(false),{signal});
    doc.body.append(dialog);
    try{dialog.showModal();}catch{close();return false;}
    observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
    if(platform)observer.observe(platform,{childList:true});
    for(const page of doc.querySelectorAll('.page.active'))observer.observe(page,{attributes:true,attributeFilter:['class']});
    if(source?.parentElement)observer.observe(source.parentElement,{childList:true,attributes:true,attributeFilter:['class']});
    render();title.focus({preventScroll:true});return true;
  }
  root.WFMarkHelp=Object.freeze({open,close:()=>current?.close(),topics:copy.topics,topicForPage:copy.topicForPage});
})(typeof window==='object'?window:globalThis);
