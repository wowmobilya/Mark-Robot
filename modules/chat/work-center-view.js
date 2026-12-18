(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const copy={
    deviceSummary:['لخّص المحدد على الجهاز','Summarize selection on device','Seçimi cihazda özetle','Résumer la sélection sur cet appareil','Сводка на устройстве'],
    summaryScope:['من أول 360 حرفًا لكل رسالة محددة. راجع النص الأصلي للتأكد.','From the first 360 characters per selected message. Check the originals.','Her mesajın ilk 360 karakterinden. Asıl mesajları kontrol edin.','D’après les 360 premiers caractères par message. Vérifiez les originaux.','По первым 360 символам каждого сообщения. Сверьте с оригиналами.'],
    next:['الخطوة التالية','Next step','Sonraki adım','Étape suivante','Следующий шаг'],
    route:['اقتراحات من المقتطفات المحددة على جهازك','Suggested on this device from your selection','Seçiminize göre cihazda önerildi','Suggestions locales selon votre sélection','Предложения на устройстве по вашему выбору'],
    start:['ابدأ بملخص المحادثة','Start with a conversation brief','Sohbet özetiyle başla','Commencer par un résumé','Начать с обзора беседы'],
    title:['مركز متابعة العمل','Work Follow-up Center','İş Takip Merkezi','Centre de suivi du travail','Центр контроля работы'],
    intro:['حوّل تفاصيل المحادثة إلى خطوة عمل واضحة.','Turn conversation details into a clear next step.','Sohbet ayrıntılarını net bir sonraki adıma dönüştürün.','Transformez les détails de la discussion en prochaine étape concrète.','Превратите детали беседы в понятный следующий шаг.'],
    search:['ابحث عن أداة','Find a work tool','İş aracı ara','Rechercher un outil','Найти инструмент'],
    groups:['مجال العمل','Work area','İş alanı','Domaine de travail','Область работы'],
    all:['كل المجالات','All areas','Tüm alanlar','Tous les domaines','Все области'],
    localReview:['مراجعة على جهازك','On-device review','Cihazda inceleme','Vérification sur cet appareil','Проверка на устройстве'],
    reviewHint:['تُحفظ علامات المراجعة حتى إغلاق الموجز.','Review marks last until you close this brief.','İşaretler özet kapanana kadar kalır.','Les coches disparaissent à la fermeture.','Отметки действуют до закрытия обзора.'],
    reviewCount:['تمت مراجعة {n} من {total}','Reviewed {n} of {total}','{total} mesajdan {n} tanesi incelendi','{n} sur {total} vérifiés','Проверено {n} из {total}'],
    reviewed:['راجعتُها','Reviewed','İnceledim','Vérifié','Проверено'],
    remaining:['المتبقي','Remaining','Kalan','À vérifier','Осталось'],
    dimensions:['المقاسات','Dimensions','Ölçüler','Mesures','Размеры'],
    questions:['الأسئلة','Questions','Sorular','Questions','Вопросы'],
    messages:['كل الرسائل','All messages','Tümü','Tout','Все'],
    complete:['اكتملت المراجعة','Review complete','İnceleme tamamlandı','Vérification terminée','Проверка завершена'],
    reviewBack:['العودة إلى الموجز','Back to brief','Özete dön','Retour au récapitulatif','Назад к обзору'],
    limited:['بعض رسائلك المحددة غير متاحة للتحليل. ارجع إلى الموجز وراجعها على جهازك.','Some selected messages are unavailable for analysis. Return to the brief to review them locally.','Bazı mesajlar analiz için uygun değil. Cihazda incelemek için özete dönün.','Certains messages ne sont pas disponibles pour l’analyse. Revenez au récapitulatif local.','Некоторые сообщения недоступны для анализа. Вернитесь к локальному обзору.'],
    previewAI:['معاينة قبل التحليل','Preview for AI','Analiz önizlemesi','Aperçu avant analyse','Просмотр перед анализом'],
    teamReview:['تحضير ومراجعة للفريق','Team preparation and review','Ekip hazırlığı ve kontrol','Préparation et vérification en équipe','Подготовка и проверка для команды'],
    review:['فهم المحادثة','Conversation review','Görüşme incelemesi','Analyse de discussion','Разбор беседы'],
    sales:['المبيعات والعملاء','Sales and customers','Satış ve müşteriler','Ventes et clients','Продажи и клиенты'],
    production:['التصنيع','Production','Üretim','Fabrication','Производство'],
    delivery:['التسليم والتركيب','Delivery and installation','Teslimat ve montaj','Livraison et installation','Доставка и установка'],
    team:['تنسيق الفريق','Team coordination','Ekip koordinasyonu','Coordination d’équipe','Координация команды'],
    quality:['الجودة وخدمة ما بعد البيع','Quality and after-sales','Kalite ve satış sonrası','Qualité et après-vente','Качество и послепродажное обслуживание'],
    choose:['اختر أداة للبدء.','Choose a tool to get started.','Başlamak için bir araç seçin.','Sélectionnez un outil pour commencer.','Выберите инструмент, чтобы начать.'],
    noMatch:['لا توجد أدوات مطابقة للبحث.','No matching tools.','Eşleşen araç yok.','Aucun outil correspondant.','Подходящих инструментов нет.'],
    tools:['العودة إلى الأدوات','Back to tools','Araçlara dön','Retour aux outils','Назад к инструментам'],
    checklist:['جهّز قائمة عمل','Prepare a checklist','Kontrol listesi hazırla','Préparer une liste de contrôle','Подготовить список действий'],
    checklistTitle:['قائمة عمل جاهزة للمراجعة','Checklist ready for review','Kontrol listesi incelemeye hazır','Liste de contrôle à vérifier','Список действий для проверки'],
    checklistHint:['قائمة عامة تملؤها بتفاصيلك.','A general checklist to fill in with your details.','Kendi ayrıntılarınızla doldurabileceğiniz bir liste.','Une liste générale à compléter avec vos informations.','Общий список, который можно дополнить своими данными.'],
    evidence:['مقتطفات المحادثة','Conversation excerpts','Sohbet alıntıları','Extraits de la discussion','Фрагменты беседы'],
    consent:['عند الضغط على «حلّل المحدد»، تُرسل المقتطفات المحددة إلى OpenAI للتحليل.','Selecting Analyze excerpts sends the checked excerpts to OpenAI for analysis.','Seçili alıntıları analiz et düğmesi, işaretli alıntıları analiz için OpenAI’a gönderir.','Le bouton Analyser les extraits envoie les extraits cochés à OpenAI pour analyse.','Кнопка анализа отправляет отмеченные фрагменты в OpenAI.'],
    unavailable:['التحليل بالذكاء الاصطناعي غير متاح في مساحة العمل الآن. يمكنك تجهيز قائمة عمل.','AI analysis is unavailable in this workspace right now. You can still prepare a checklist.','Bu çalışma alanında yapay zekâ analizi şu anda kullanılamıyor. Kontrol listesi hazırlayabilirsiniz.','L’analyse par IA est indisponible dans cet espace de travail. Vous pouvez préparer une liste de contrôle.','ИИ-анализ сейчас недоступен в этом рабочем пространстве. Можно подготовить список действий.'],
    denied:['لم يعد تحليل مقتطفات هذه المحادثة متاحًا لهذا الحساب.','Analysis of excerpts from this conversation is no longer available to this account.','Bu sohbetin alıntıları artık bu hesapla analiz edilemez.','Ce compte ne peut plus analyser les extraits de cette discussion.','Этот аккаунт больше не может анализировать фрагменты этой беседы.'],
    noRoom:['افتح المركز من داخل محادثة لاختيار مقتطفاتها. يمكنك تجهيز قائمة عمل هنا.','Open the center from a conversation to select its excerpts. You can prepare a checklist here.','Alıntı seçmek için merkezi bir sohbet içinden açın. Buradan kontrol listesi hazırlayabilirsiniz.','Ouvrez le centre depuis une discussion pour en choisir les extraits. Vous pouvez préparer une liste de contrôle ici.','Откройте центр из беседы, чтобы выбрать её фрагменты. Здесь можно подготовить список действий.'],
    noEvidence:['لا توجد مقتطفات مؤهلة للتحليل في المحادثة الحالية.','There are no eligible excerpts to analyze in this conversation.','Bu sohbette analiz edilebilecek alıntı yok.','Aucun extrait de cette discussion ne peut être analysé.','В этой беседе нет фрагментов для анализа.'],
    selectEvidence:['حدّد المقتطفات المراد تحليلها.','Select the excerpts to analyze.','Analiz edilecek alıntıları seçin.','Sélectionnez les extraits à analyser.','Выберите фрагменты для анализа.'],
    limit:['بلغت الحد الأقصى للمقتطفات. ألغِ تحديد مقتطف لإضافة آخر.','Excerpt limit reached. Clear a selection to add another.','Alıntı sınırına ulaşıldı. Başka bir alıntı eklemek için bir seçimi kaldırın.','Limite d’extraits atteinte. Décochez un extrait pour en choisir un autre.','Достигнут лимит фрагментов. Снимите одну отметку, чтобы выбрать другой фрагмент.'],
    loading:['تجري قراءة المقتطفات المتاحة…','Reading available excerpts…','Kullanılabilir alıntılar okunuyor…','Lecture des extraits disponibles…','Читаем доступные фрагменты…'],
    expired:['تحتاج المقتطفات إلى تحديث قبل المتابعة.','Reload the excerpts to continue.','Devam etmek için alıntıları yeniden yükleyin.','Rechargez les extraits pour continuer.','Перезагрузите фрагменты, чтобы продолжить.'],
    refresh:['أعد تحميل المقتطفات','Reload excerpts','Alıntıları yeniden yükle','Recharger les extraits','Перезагрузить фрагменты'],
    analyze:['حلّل المحدد','Analyze excerpts','Seçili alıntıları analiz et','Analyser les extraits','Анализировать фрагменты'],
    analyzing:['مارك يحلّل المقتطفات المحددة…','Mark is analyzing the selected excerpts…','Mark seçili alıntıları analiz ediyor…','Mark analyse les extraits sélectionnés…','Марк анализирует выбранные фрагменты…'],
    analysisTitle:['مسودة مارك للمراجعة','Mark’s draft for review','Mark’ın inceleme taslağı','Brouillon de Mark à vérifier','Черновик Марка для проверки'],
    analysisHint:['راجع النص ومصادره قبل استخدامه.','Review the draft and its sources before using it.','Kullanmadan önce taslağı ve kaynaklarını inceleyin.','Vérifiez le brouillon et ses sources avant de l’utiliser.','Перед использованием проверьте черновик и его источники.'],
    copy:['نسخ النص','Copy text','Metni kopyala','Copier le texte','Копировать текст'],
    copied:['نُسخ النص.','Text copied.','Metin kopyalandı.','Texte copié.','Текст скопирован.'],
    copyFailed:['تعذّر نسخ النص. يمكنك تحديده ونسخه يدويًا.','Could not copy. You can select and copy the text manually.','Metin kopyalanamadı. Metni seçip elle kopyalayabilirsiniz.','La copie a échoué. Vous pouvez sélectionner et copier le texte manuellement.','Не удалось скопировать. Вы можете выделить и скопировать текст вручную.'],
    draft:['أضف إلى مسودة المحادثة','Add to chat draft','Sohbet taslağına ekle','Ajouter au brouillon du chat','Добавить в черновик беседы'],
    draftAdded:['أضيف النص إلى المسودة.','Text added to the draft.','Metin taslağa eklendi.','Texte ajouté au brouillon.','Текст добавлен в черновик.'],
    draftFailed:['تعذّر إضافة النص إلى المسودة.','Could not add text to the draft.','Metin taslağa eklenemedi.','Impossible d’ajouter le texte au brouillon.','Не удалось добавить текст в черновик.'],
    source:['المصدر','Source','Kaynak','Source','Источник'],
    error:['تعذّر إكمال هذه الخطوة.','Could not complete this step.','Bu adım tamamlanamadı.','Cette étape a échoué.','Не удалось завершить этот шаг.']
  };
  const localize=(values,language)=>values[Math.max(0,languages.indexOf(String(language).split('-')[0]))];
  root.WOWChatBrand?.localize?.(copy);
  const text=(key,language)=>localize(copy[key],language);
  const searchKey=(value,language)=>value.normalize('NFKD').replace(/[\p{M}\u0640]/gu,'').toLocaleLowerCase(language).trim();
  const accessErrors=new Set(['AUTH_REQUIRED','ACCESS_DENIED','PERMISSION_DENIED','SESSION_EXPIRED','SESSION_REVOKED','ACCOUNT_UNAVAILABLE']);
  const errorCode=error=>error?.code||error?.message;
  function render(host,{lang,signal,actions,load,prepare,analyze,openSource,applyDraft,icon,roomName='',allowed=()=>true,invalidate,maxRefs=12,initialAction,brief}){
    const doc=host.ownerDocument;
    const language=lang();
    const t=key=>text(key,language);
    const label=action=>localize(action.label,language);
    const number=new Intl.NumberFormat(language,{numberingSystem:'latn'});
    const compact=()=>root.matchMedia('(max-width: 719px), (max-width: 950px) and (max-height: 500px)').matches;
    const groups=[...new Set(actions.map(action=>action.group))];
    if(groups.includes('teamReview'))groups.unshift(...groups.splice(groups.indexOf('teamReview'),1));
    let action=null,data=null,readPending=false,readError='',reloadable=true,analyzing=false,result=null,revision=0,readRevision=0,expiryTimer,disposed=false;
    const chosen=new Set(),visited=new Set();
    function el(tag,value,cls){
      const node=doc.createElement(tag);
      if(value)node.textContent=value;
      if(cls)node.className=cls;
      return node;
    }
    function button(value,action,cls){
      const node=el('button',value,cls);
      node.type='button';
      node.addEventListener('click',action);
      return node;
    }
    const section=el('section',null,'wf-chat-work-center');
    section.dir=language==='ar'?'rtl':'ltr';
    section.dataset.workCenterView='tools';
    const current=()=>!disposed&&!signal?.aborted&&section.isConnected&&allowed();
    const foreground=()=>current()&&doc.visibilityState!=='hidden';
    const hero=el('header',null,'wf-chat-work-hero');
    const face=el('img',null,'wf-chat-work-face');
    face.src=root.WOWChatBrand?.icon||'/assets/mark-face.svg';face.alt='';face.width=44;face.height=44;
    const scope=el('div');
    if(roomName){const name=el('strong',roomName);name.dir='auto';scope.append(name);}
    scope.append(el('p',t('intro')));
    hero.append(face,scope);
    const catalogue=el('section',null,'wf-chat-work-catalogue');
    const controls=el('div',null,'wf-chat-work-controls');
    const search=el('input');search.type='search';search.maxLength=100;search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    const group=el('select');group.setAttribute('aria-label',t('groups'));
    for(const key of ['all',...groups]){const option=el('option',t(key));option.value=key;group.append(option);}
    const list=el('div',null,'wf-chat-work-list');
    const matches=el('p',null,'wf-chat-work-empty');matches.setAttribute('role','status');matches.hidden=true;
    controls.append(search,group);catalogue.append(controls,list,matches);

    const stage=el('section',null,'wf-chat-work-stage');
    const back=button(t(brief?'reviewBack':'tools'),returnToTools,'wf-chat-work-back');
    if(icon)back.prepend(icon('back'));
    const heading=el('h2');heading.tabIndex=-1;
    const initial=el('p',t('choose'),'wf-chat-work-placeholder');
    const stageBody=el('div',null,'wf-chat-work-task');stageBody.hidden=true;
    const stageHeader=el('header',null,'wf-chat-work-stage-head');stageHeader.append(back,heading);
    const evidence=el('section',null,'wf-chat-work-evidence');
    const footer=el('footer',null,'wf-chat-work-footer');
    const checklist=button(t('checklist'),makeChecklist);
    const submit=button(t('analyze'),runAnalysis,'wf-chat-work-primary');
    footer.append(checklist,submit);
    const feedback=el('p',null,'wf-chat-work-feedback');feedback.setAttribute('role','status');
    const output=el('section',null,'wf-chat-work-output');output.hidden=true;
    stageBody.append(stageHeader,evidence,footer,feedback,output);stage.append(initial,stageBody);section.append(hero,catalogue,stage);
    host.replaceChildren(section);

    const buttons=new Map(),toolById=new Map(actions.map(entry=>[entry.id,entry]));
    const groupLists=new Map();
    for(const key of groups){
      const region=el('section');region.append(el('h2',t(key)));
      const rows=el('div',null,'wf-chat-work-rows');
      groupLists.set(key,{region,rows});region.append(rows);list.append(region);
    }
    for(const entry of actions){
      const item=button(null,()=>select(entry),'wf-chat-work-item');
      item.dataset.workAction=entry.id;item.setAttribute('aria-pressed','false');
      if(icon){const mark=el('span',null,'wf-chat-work-symbol');mark.append(icon(entry.icon));item.append(mark);}
      item.append(el('span',label(entry)));
      groupLists.get(entry.group).rows.append(item);buttons.set(entry.id,item);
    }
    // Enter the guided workflow without reading anything until the user opens it.
    const starter=actions.find(item=>item.id==='brief');
    const suggest=root.WFChatWorkCenter?.suggest;
    if(!brief&&starter&&roomName&&suggest){
      const start=button(t('start'),()=>select(starter),'wf-chat-work-primary');
      start.dataset.workStart='';controls.prepend(start);
    }
    let briefPage,returnButton;
    function showBrief(){
      section.classList.add('wow-brief-mode');
      hero.hidden=catalogue.hidden=stage.hidden=true;
      briefPage=el('section',null,'wow-brief');
      const summary=el('div',null,'wf-chat-work-stage wow-brief-summary');
      const name=el('h2',roomName);name.dir='auto';
      const progress=el('progress'),count=el('strong');
      progress.max=brief.rows.length;progress.setAttribute('aria-label',t('reviewed'));
      count.setAttribute('role','status');
      const top=el('div',null,'wow-brief-top');
      top.append(el('span',t('localReview')),count);
      summary.append(top,name,progress,el('p',t('reviewHint')));
      const filters=el('div',null,'wow-brief-filters'),cards=el('div',null,'wow-brief-cards');
      filters.setAttribute('role','group');filters.setAttribute('aria-label',t('messages'));
      const checked=new Set(),items=[],tabs=[];
      const noRows=el('p',t('complete'),'wf-chat-work-empty');
      let mode='messages';
      const accepts=(key,row)=>key==='messages'||(key==='remaining'?!checked.has(row.id):
        row.tags.includes(key==='dimensions'?'measurements':'open-questions'));
      function update(){
        count.textContent=t('reviewCount').replace('{n}',number.format(checked.size)).replace('{total}',number.format(brief.rows.length));
        progress.value=checked.size;
        for(const [key,tab] of tabs){
          tab.setAttribute('aria-pressed',String(mode===key));
          tab.textContent=t(key)+' '+number.format(brief.rows.filter(row=>accepts(key,row)).length);
        }
        for(const [row,card,mark] of items){
          mark.setAttribute('aria-pressed',String(checked.has(row.id)));
          card.hidden=!accepts(mode,row);
        }
        noRows.hidden=items.some(([,card])=>!card.hidden);
      }
      for(const key of ['messages','dimensions','questions','remaining']){
        if(!brief.rows.some(row=>accepts(key,row)))continue;
        const tab=button('',()=>{mode=key;update();});
        tab.dataset.briefFilter=key;tabs.push([key,tab]);filters.append(tab);
      }
      for(const [index,row] of brief.rows.entries()){
        const card=el('article',null,'wf-chat-work-stage wow-brief-card');
        const author=el('strong',row.author||t('source')+' '+number.format(index+1));author.dir='auto';
        const description=el('p',row.text);description.dir='auto';
        const header=el('header',null,'wow-brief-top');
        const id=row.tags.find(tag=>toolById.has(tag)&&tag!=='open-questions');
        header.append(author);
        if(id)header.append(el('span',label(toolById.get(id))));
        if(row.text.length>160)description.tabIndex=0;
        card.append(header,description);
        if(row.conversion){const conversion=el('bdi',row.conversion);conversion.dir='ltr';card.append(conversion);}
        const actions=el('div',null,'wf-chat-work-footer');
        const mark=button(t('reviewed'),()=>{
          if(!current())return;
          if(checked.has(row.id))checked.delete(row.id);else checked.add(row.id);
          update();
          if(card.hidden)(items.slice(index+1).find(([,node])=>!node.hidden)?.[2]||tabs.at(-1)[1]).focus();
        });
        if(icon)mark.prepend(icon('sent'));
        mark.setAttribute('aria-label',t('reviewed')+' '+number.format(index+1));
        const go=button(t('source')+' '+number.format(index+1),()=>{if(current())brief.goTo(row.id);});
        go.dataset.briefSource=String(index+1);
        actions.append(mark,go);card.append(actions);cards.append(card);items.push([row,card,mark]);
      }
      filters.dataset.count=String(tabs.length);
      if(brief.mayAnalyze&&typeof root.WOWDeviceAssistant?.summarize==='function'){
        const result=el('div',null,'wow-brief-extract');
        result.hidden=true;result.setAttribute('role','status');
        const toggle=button(t('deviceSummary'),()=>{
          if(!foreground())return;
          const show=result.hidden;
          result.replaceChildren();
          if(show){
            const text=brief.rows.map(row=>Array.from(row.text).slice(0,360).join('')).join('\n');
            const digest=el('p',root.WOWDeviceAssistant.summarize(text,language));digest.dir='auto';
            result.append(digest,el('small',t('summaryScope')));
          }
          result.hidden=!show;toggle.setAttribute('aria-expanded',String(show));
        },'wow-brief-local');
        if(icon)toggle.prepend(icon('assistant'));
        toggle.setAttribute('aria-expanded','false');
        summary.append(toggle,result);
      }
      if(brief.mayAnalyze){
        const tools=el('div',null,'wf-chat-work-footer');
        for(const id of ['call-brief','conflicts']){
          const entry=toolById.get(id);
          if(!entry)continue;
          const control=button(label(entry),()=>{
            if(!current())return;
            returnButton=control;briefPage.hidden=true;stage.hidden=false;
            select(entry);
          },id==='call-brief'?'wf-chat-work-primary':'');
          control.dataset.briefAction=id;tools.append(control);
        }
        summary.append(el('strong',t('previewAI')),tools);
      }
      summary.append(filters);briefPage.append(summary,cards,noRows);section.append(briefPage);update();
    }
    function filter(){
      const query=searchKey(search.value,language),visible=new Set();
      for(const entry of actions){
        const match=(group.value==='all'||group.value===entry.group)&&searchKey(label(entry)+' '+t(entry.group),language).includes(query);
        buttons.get(entry.id).hidden=!match;
        if(match)visible.add(entry.group);
      }
      for(const [key,{region}] of groupLists)region.hidden=!visible.has(key);
      matches.hidden=!!visible.size;
      matches.textContent=visible.size?'':t('noMatch');
    }
    search.addEventListener('input',filter);group.addEventListener('change',filter);
    function clearOutput(){result=null;output.hidden=true;output.replaceChildren();}
    function select(entry,carry=false){
      if(!current())return;
      if(action!==entry){
        if(carry&&(!validEvidence()||analyzing))return;
        if(action)buttons.get(action.id).setAttribute('aria-pressed','false');
        if(!carry){chosen.clear();visited.clear();}
        action=entry;revision++;feedback.textContent='';clearOutput();
        buttons.get(action.id).setAttribute('aria-pressed','true');heading.textContent=label(action);
        initial.hidden=true;stageBody.hidden=false;
        drawEvidence();
        if(!data&&!readError)readEvidence();
      }
      section.dataset.workCenterView='detail';
      if(compact()||brief)heading.focus();
    }
    function returnToTools(){
      section.dataset.workCenterView='tools';
      if(brief){
        stage.hidden=true;briefPage.hidden=false;
        returnButton?.focus();return;
      }
      const selected=buttons.get(action?.id);
      const fallback=root.WFChat?.needsFieldTap?.()?group:search;
      (selected&&!selected.hidden?selected:fallback).focus();
    }
    section.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&(compact()||brief)&&section.dataset.workCenterView==='detail'){
        event.preventDefault();event.stopPropagation();returnToTools();
      }
    });
    function setControls(){
      const limit=chosen.size>=maxRefs;
      submit.hidden=!data?.aiAvailable;
      submit.disabled=analyzing||!chosen.size;
      for(const control of evidence.querySelectorAll('input[type="checkbox"]'))control.disabled=analyzing||(limit&&!control.checked);
      const hint=evidence.querySelector('.wf-chat-work-select-hint');
      if(hint)hint.textContent=t(limit?'limit':'selectEvidence');
    }
    function clearEvidence(message=t('expired'),retry=true){
      clearTimeout(expiryTimer);data=null;chosen.clear();visited.clear();readRevision++;readPending=false;revision++;
      invalidate?.();readError=message;reloadable=retry;feedback.textContent='';
      if(result?.kind==='ai')clearOutput();
      if(action&&!disposed&&section.isConnected)drawEvidence();
    }
    function validEvidence(){
      if(!foreground()||!data?.aiAvailable)return false;
      if(data.validUntil<=Date.now()){clearEvidence();return false;}
      return true;
    }
    const onVisibility=()=>{if(doc.visibilityState==='hidden'&&(data||readPending))clearEvidence();};
    doc.addEventListener('visibilitychange',onVisibility);
    function drawEvidence(){
      evidence.replaceChildren();
      evidence.append(el('h3',t('evidence')));
      if(readPending||readError||!data?.aiAvailable){
        const note=el('p',readPending?t('loading'):readError||t(data?.incomplete?'limited':roomName?'unavailable':'noRoom'));
        note.setAttribute('role','status');evidence.append(note);
        if(readError&&reloadable)evidence.append(button(t('refresh'),readEvidence));
      }else if(!data.evidence.length){
        evidence.append(el('p',t('noEvidence')));
      }else{
        const hint=el('p',t('selectEvidence'),'wf-chat-work-select-hint');hint.setAttribute('role','status');
        const excerpts=el('div',null,'wf-chat-work-excerpts');
        for(const row of data.evidence){
          const field=el('label',null,'wf-chat-work-excerpt');
          const control=el('input');control.type='checkbox';control.checked=chosen.has(row.ref);
          const excerpt=el('span',row.text);excerpt.dir='auto';
          control.addEventListener('change',()=>{
            if(!validEvidence()||analyzing)return;
            visited.clear();
            if(control.checked&&chosen.size<maxRefs)chosen.add(row.ref);
            else{chosen.delete(row.ref);control.checked=false;}
            if(result?.kind==='ai'){clearOutput();feedback.textContent='';}
            setControls();
          });
          field.append(control,excerpt);excerpts.append(field);
        }
        evidence.append(hint,excerpts,el('p',t('consent'),'wf-chat-work-consent'));
      }
      setControls();
    }
    async function readEvidence(){
      if(!foreground()||readPending||!reloadable)return;
      const request=++readRevision;
      readPending=true;readError='';drawEvidence();
      try{
        const response=await load();
        if(foreground()&&request===readRevision){
          data=response;
          if(data?.aiAvailable&&Number.isFinite(data.validUntil)){
            expiryTimer=setTimeout(clearEvidence,Math.max(0,data.validUntil-Date.now()));
          }
        }
      }catch(error){
        if(request===readRevision){
          if(accessErrors.has(errorCode(error)))clearEvidence(t('denied'),false);
          else if(foreground())readError=error?.message||t('error');
        }
      }
      finally{if(request===readRevision){readPending=false;if(current())drawEvidence();}}
    }
    function showResult(kind,value){
      result={kind,value};
      feedback.textContent='';
      const title=el('h3',t(kind==='ai'?'analysisTitle':'checklistTitle'));
      title.tabIndex=-1;
      const intro=el('p',t(kind==='ai'?'analysisHint':'checklistHint'));
      const rows=el('ul',null,'wf-chat-work-notes');
      const sourceNumbers=new Map((data?.evidence||[]).map(({ref},index)=>[ref,index+1]));
      for(const note of value.notes){
        const row=el('li'),content=el('p',note.text);content.dir='auto';row.append(content);
        const refs=el('div',null,'wf-chat-work-refs');
        for(const ref of new Set(note.refs))if(chosen.has(ref)&&sourceNumbers.has(ref)){
          const link=button(`${t('source')} ${number.format(sourceNumbers.get(ref))}`,()=>{if(validEvidence()&&result?.value===value)openSource(ref);});
          refs.append(link);
        }
        if(refs.childElementCount)row.append(refs);
        rows.append(row);
      }
      const resultText=value.notes.map(note=>note.text).join('\n\n');
      const actions=el('div',null,'wf-chat-work-result-actions');
      const reply=el('span');reply.setAttribute('role','status');
      const canUse=()=>current()&&result?.value===value&&(kind!=='ai'||validEvidence());
      if(root.navigator.clipboard?.writeText)actions.append(button(t('copy'),async()=>{
        if(!canUse())return;
        try{await root.navigator.clipboard.writeText(resultText);if(current())reply.textContent=t('copied');}
        catch{if(current())reply.textContent=t('copyFailed');}
      }));
      if(applyDraft&&resultText.trim()&&(kind!=='ai'||value.notes.every(note=>note.refs.some(ref=>chosen.has(ref)&&sourceNumbers.has(ref)))))actions.append(button(t('draft'),()=>{
        if(canUse())reply.textContent=t(applyDraft(resultText)?'draftAdded':'draftFailed');
      }));
      actions.append(reply);
      output.replaceChildren(title,intro,rows,actions);
      if(kind==='ai'&&suggest&&action){
        visited.add(action.id);
        const selection=data.evidence.filter(row=>chosen.has(row.ref)).map(row=>row.text);
        const next=el('nav',null,'wf-chat-work-refs');
        next.setAttribute('aria-label',t('next'));
        for(const id of suggest(selection,[...visited])){
          const item=buttons.get(id);
          if(!item)continue;
          const entry=toolById.get(id);
          const choice=button(label(entry),()=>{
            if(!canUse()||analyzing)return;
            select(entry,true);heading.focus();
          });
          choice.dataset.workNext=id;next.append(choice);
        }
        if(next.childElementCount)output.append(el('h3',t('next')),el('p',t('route')),next);
      }
      output.hidden=false;if(!stage.hidden)title.focus();
    }
    function makeChecklist(){
      if(!current()||!action)return;
      if(analyzing)revision++;
      try{showResult('checklist',prepare(action.id));}
      catch(error){feedback.textContent=error?.message||t('error');}
    }
    async function runAnalysis(){
      if(!validEvidence()||!action||analyzing||!chosen.size)return;
      const running=++revision;
      const snapshot=data;
      analyzing=true;clearOutput();setControls();feedback.textContent=t('analyzing');
      try{
        const value=await analyze({actionId:action.id,selectedRefs:[...chosen]});
        if(running===revision&&validEvidence())showResult('ai',value);
      }catch(error){
        if(data===snapshot){
          const code=errorCode(error);
          if(accessErrors.has(code))clearEvidence(t('denied'),false);
          else if(code==='AI_EVIDENCE_CHANGED')clearEvidence();
          else if(running===revision&&validEvidence())feedback.textContent=error?.message||t('error');
        }
      }
      finally{analyzing=false;if(current())setControls();}
    }
    function dispose(){
      if(disposed)return;
      disposed=true;revision++;readRevision++;clearTimeout(expiryTimer);chosen.clear();data=null;
      doc.removeEventListener('visibilitychange',onVisibility);signal?.removeEventListener('abort',dispose);
      clearOutput();section.remove();
    }
    signal?.addEventListener('abort',dispose,{once:true});
    if(brief)showBrief();
    else if(initialAction&&toolById.has(initialAction))select(toolById.get(initialAction));
    return dispose;
  }
  root.WFChatWorkCenterView=Object.freeze({render,text});
})(globalThis);
