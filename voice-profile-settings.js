/* The installed Mark identity is a shared application setting, never a per-page voice choice. */
(() => {
  'use strict';
  const profile=window.WFMarkVoiceProfile;if(!profile)return;
  const copy={
    ar:['هوية صوت مارك','الصوت الأصلي · قاموس نطق سوري','هذا هو الملف المعتمد تلقائيًا في البرنامجين ولأي شرح جديد. يمكنك ضبط مستوى الصوت أو كتمه، وهوية مارك ثابتة.'],
    en:['Mark voice identity','Original voice · Syrian pronunciation lexicon','This shared profile applies automatically in both applications and to new guidance. You can adjust the volume or mute speech while Mark keeps his identity.'],
    tr:['Mark ses kimliği','Özgün ses · Suriye telaffuz sözlüğü','Bu ortak profil iki uygulamada ve yeni anlatımlarda otomatik kullanılır. Mark kimliğini korurken ses düzeyini ayarlayabilir veya sesi kapatabilirsiniz.'],
    fr:['Identité vocale de Mark','Voix originale · Lexique de prononciation syrienne','Ce profil commun s’applique aux deux applications et aux nouveaux guides. Réglez le volume ou coupez la parole en conservant l’identité de Mark.'],
    ru:['Голос Марка','Исходный голос · Словарь сирийского произношения','Общий профиль применяется в двух приложениях и новых подсказках. Вы регулируете громкость или отключаете речь, а голос Марка сохраняется.']
  };
  globalThis.WOWChatBrand?.localize?.(copy);
  let queued=false;
  function sync(){
    queued=false;const text=copy[document.documentElement.lang]||copy.ar;
    for(const host of document.querySelectorAll('#stab-robot,.platform-audio-widget')){
      let box=host.querySelector('[data-mark-voice-profile]');
      if(!box){box=document.createElement('section');box.className='wf-workflow-settings';box.dataset.markVoiceProfile=profile.id;
        for(const tag of ['h3','strong','p'])box.append(document.createElement(tag));host.prepend(box);}
      [box.querySelector('h3'),box.querySelector('strong'),box.querySelector('p')].forEach((node,i)=>{if(node.textContent!==text[i])node.textContent=text[i];});
    }
  }
  const schedule=()=>{if(!queued){queued=true;queueMicrotask(sync);}};
  function mount(){sync();const container=document.getElementById('content')||document.getElementById('page-settings');if(container)new MutationObserver(schedule).observe(container,{childList:true,subtree:true});new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
