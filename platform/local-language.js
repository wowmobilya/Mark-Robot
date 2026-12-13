/* Founder-only controls. No company data, account tokens or cloud providers. */
(() => {
  'use strict';
  const labels={
    title:['أدوات اللغة على الجهاز','On-device language tools','Cihazda dil araçları','Outils linguistiques locaux','Языковые инструменты на устройстве'],
    desktop:['التشغيل التلقائي متاح من اختصار إدارة مارك على كمبيوتر المعمل.','Automatic analysis is available in the workshop desktop shortcut.','Otomatik analiz atölye bilgisayarındaki yönetim kısayolunda kullanılabilir.','L’analyse automatique est disponible depuis le raccourci sur le PC de l’atelier.','Автоматический анализ доступен через ярлык на компьютере мастерской.'],
    titleAI:['المساعد المحلي','Local assistant','Yerel asistan','Assistant local','Локальный помощник'],
    retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
    idle:['المساعد متوقف','Assistant stopped','Asistan durduruldu','Assistant arrêté','Помощник остановлен'],
    unavailable:['القاموس جاهز. يحتاج التحليل لملفات محلية إضافية.','Glossary ready. Analysis requires additional local files.','Sözlük hazır. Analiz için ek yerel dosyalar gerekli.','Lexique prêt. L’analyse nécessite des fichiers locaux supplémentaires.','Словарь готов. Для анализа нужны локальные файлы.'],
    stop:['إيقاف ومسح','Stop and clear','Durdur ve temizle','Arrêter et effacer','Остановить и очистить'],
    connected:['متصل على هذا الجهاز','Paired on this device','Bu cihaza bağlandı','Associé sur cet appareil','Подключено локально'],
    translation:['ترجمة نص','Translate text','Metin çevirisi','Traduire un texte','Перевести текст'],
    rank:['بحث بالمعنى التركي','Turkish semantic search','Türkçe anlamsal arama','Recherche sémantique turque','Поиск по смыслу на турецком'],
    query:['عبارة البحث بالتركية','Turkish query','Türkçe arama','Recherche en turc','Запрос на турецком'],
    items:['اكتب من وصفين إلى 64 وصفًا بالتركية، كل وصف بسطر','2–64 Turkish descriptions, one per line','Her satıra bir Türkçe açıklama yazın (2–64)','2 à 64 descriptions en turc, une par ligne','2–64 описания на турецком по одному в строке'],
    run:['تنفيذ محلي','Run on this device','Cihazda çalıştır','Lancer localement','Запустить локально'],
    working:['جارٍ التنفيذ على الجهاز…','Processing on device…','Cihazda işleniyor…','Traitement local…','Обработка на устройстве…'],
    failed:['تعذّر إكمال العملية. تحقق من الملفات والذاكرة وطول النص.','Check files, memory and text length.','Dosya, bellek ve metin uzunluğunu kontrol edin.','Vérifiez les fichiers, la mémoire et la longueur du texte.','Проверьте файлы, память и длину текста.']
  };
  let reset=()=>{},dispose=()=>{};
  function mount(parent,language,valid){
    dispose();
    if(!valid())return;
    const lang=['ar','en','tr','fr','ru'].indexOf(language),t=k=>labels[k][lang]||labels[k][1];
    function add(tag,target,label,cls){
      const n=document.createElement(tag);
      if(cls)n.className=cls;
      if(label)n.textContent=label;
      if(tag==='button')n.type='button';
      target.append(n);return n;
    }
    function field(tag,parent,label,limit){
      const box=add('label',parent,label);
      const control=add(tag,box);
      control.dir='auto';control.autocomplete='off';control.spellcheck=false;
      control.setAttribute('autocorrect','off');control.setAttribute('autocapitalize','none');
      control.maxLength=limit;
      return control;
    }
    const shell=add('section',parent,'','platform-settings-group wf-local-language');
    shell.dataset.markMotion='card';
    const panel=add('details',shell);
    add('summary',panel,t('title'));
    const body=add('div',panel,'','wll-body');
    const clearTerms=window.WFLocalGlossary?.mount(body,language);
    add('h3',body,t('titleAI'));
    const engine=window.WFDesktopLanguage;
    const status=add('p',body,t(engine?'idle':'desktop'));status.setAttribute('role','status');
    const connect=add('button',body,t('retry'));connect.hidden=true;
    const editor=add('div',body,'','wll-body');editor.hidden=true;
    const mode=add('select',editor);mode.setAttribute('aria-label',t('title'));
    const translate=add('div',editor);
    const source=field('textarea',translate,t('translation'),4096);
    const rank=add('div',editor);
    const query=field('input',rank,t('query'),512),items=field('textarea',rank,t('items'),65536);
    const run=add('button',editor,t('run'));
    const output=add('output',editor);output.dir='auto';
    const stop=add('button',body,t('stop'));stop.hidden=true;
    let active=false,job=0,timer=0;
    const live=()=>valid()&&shell.isConnected&&panel.open&&!parent.hidden&&!parent.closest('[inert],[hidden]');
    function clearDraft(){
      clearTimeout(timer);source.value=query.value=items.value=output.textContent='';
    }
    function stopWork(){
      clearTimeout(timer);job++;active=false;
      if(engine)engine({op:'stop'}).catch(()=>{});
      clearDraft();editor.hidden=stop.hidden=true;connect.hidden=!engine;
      mode.replaceChildren();status.textContent=t(engine?'idle':'desktop');
    }
    reset=()=>{stopWork();clearTerms?.();panel.open=false;};
    function syncPanel(){
      if(!valid()||!parent.isConnected||parent.closest('[inert],[hidden]')){
        if(panel.open||active)reset();
        return;
      }
      if(engine&&location.hash==='#settings')panel.open=true;
    }
    const observer=new MutationObserver(syncPanel);
    observer.observe(parent,{attributes:true,attributeFilter:['hidden','inert','class']});
    requestAnimationFrame(syncPanel);
    dispose=()=>{observer.disconnect();reset();shell.remove();};
    function selectMode(){clearDraft();translate.hidden=mode.value==='rank';rank.hidden=!translate.hidden;status.textContent=t('connected');}
    mode.onchange=()=>{job++;selectMode();};
    async function start(){
      if(!engine||!live()||active)return;
      const seq=++job;
      active=true;connect.hidden=true;stop.hidden=false;status.textContent=t('working');
      try{
        const state=await engine({op:'status'});
        if(!live()||seq!==job)return;
        if(state.translation===true){mode.add(new Option('English → Türkçe','tr'));mode.add(new Option('Türkçe → English','en'));}
        if(state.search===true)mode.add(new Option(t('rank'),'rank'));
        if(!mode.length)throw Error();
        selectMode();editor.hidden=false;
      }catch{
        if(seq===job){stopWork();status.textContent=t('unavailable');}
      }
    }
    panel.ontoggle=()=>{if(panel.open)start();else stopWork();};
    stop.onclick=()=>{stopWork();connect.focus();};
    connect.onclick=start;
    async function calculate(explicit){
      clearTimeout(timer);
      if(!active||!live()||editor.hidden)return;
      const seq=++job;
      const isRank=mode.value==='rank';
      const docs=items.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
      if(isRank&&(docs.length<2||docs.length>64||docs.some(s=>s.length>1024))){if(explicit){status.textContent=t('items');items.focus();}return;}
      const input=isRank?query:source;
      if(!input.value.trim()){if(explicit)input.focus();return;}
      const req=isRank?{op:'rank',query:query.value,items:docs}:{op:'translate',target:mode.value,text:source.value};
      output.textContent='';
      status.textContent=t('working');
      try{
        const reply=await engine(req);
        if(!live()||seq!==job)return;
        if(isRank){
          const order=reply.order;
          if(!Array.isArray(order)||order.length!==docs.length||new Set(order).size!==docs.length||
            order.some(i=>!Number.isInteger(i)||i<0||i>=docs.length))throw Error();
          output.textContent=order.map(i=>docs[i]).join('\n');
        }else{
          if(typeof reply.text!=='string'||!reply.text.trim())throw Error();
          output.textContent=reply.text;
        }
        status.textContent=t('connected');
      }catch{if(seq===job&&live())status.textContent=t('failed');}
    }
    run.onclick=()=>calculate(true);
    editor.addEventListener('input',event=>{
      if(event.target===mode)return;
      clearTimeout(timer);job++;output.textContent='';status.textContent=t('connected');
      if(!event.isComposing)timer=setTimeout(()=>calculate(false),750);
    });
  }
  window.addEventListener('pagehide',()=>reset());
  window.WFLocalLanguage=Object.freeze({mount,dispose:()=>dispose(),reset:()=>reset()});
})();
