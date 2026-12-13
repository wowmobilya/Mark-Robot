(() => {
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const words={
    ar:['رسائل وإشعارات المستخدمين','المستلمون','كل المستخدمين النشطين','شركة محدّدة','اختر الشركة','عرض شركات أكثر','نوع الرسالة','العنوان','نص الرسالة','إرسال تنبيه للجهاز أيضاً','مراجعة قبل الإرسال','إرسال الآن','رجوع للتعديل','لم يتم العثور على مستخدمين نشطين.','الرسائل المحفوظة للمستخدمين','تنبيهات الأجهزة في قائمة الإرسال','تغيّر المستلمون. راجع القائمة مجدداً.','تعذّر إتمام الطلب. أعد المحاولة.','راجع العنوان والنص قبل الإرسال.','الحسابات المستلمة'],
    en:['User messages and notifications','Recipients','All active users','Specific company','Choose a company','Show more companies','Message type','Title','Message','Also send a device alert','Review before sending','Send now','Back to edit','No active users found.','User inbox messages saved','Device alerts queued','Recipients changed. Review the audience again.','The request could not be completed. Try again.','Review the title and message before sending.','Recipient accounts'],
    tr:['Kullanıcı mesajları ve bildirimleri','Alıcılar','Tüm etkin kullanıcılar','Belirli şirket','Şirket seçin','Daha fazla şirket göster','Mesaj türü','Başlık','Mesaj','Cihaz bildirimi de gönder','Göndermeden önce incele','Şimdi gönder','Düzenlemeye dön','Etkin kullanıcı bulunamadı.','Kullanıcı kutularına kaydedilen mesajlar','Sıraya alınan cihaz bildirimleri','Alıcılar değişti. Alıcıları tekrar inceleyin.','İstek tamamlanamadı. Tekrar deneyin.','Göndermeden önce başlığı ve mesajı inceleyin.','Alıcı hesapları'],
    fr:['Messages et notifications aux utilisateurs','Destinataires','Tous les utilisateurs actifs','Entreprise précise','Sélectionnez une entreprise','Afficher plus d’entreprises','Type de message','Titre','Message','Envoyer aussi une alerte sur les appareils','Vérifier avant envoi','Envoyer maintenant','Modifier','Aucun utilisateur actif trouvé.','Messages enregistrés dans les boîtes de réception','Alertes mises en file d’attente','Les destinataires ont changé. Vérifiez-les à nouveau.','La demande a échoué. Réessayez.','Vérifiez le titre et le message avant l’envoi.','Comptes destinataires'],
    ru:['Сообщения и уведомления пользователям','Получатели','Все активные пользователи','Выбранная компания','Выберите компанию','Показать другие компании','Тип сообщения','Заголовок','Сообщение','Также отправить уведомление на устройство','Проверить перед отправкой','Отправить сейчас','Вернуться к правкам','Активных пользователей нет.','Сообщения сохранены в ящики пользователей','Уведомления поставлены в очередь','Получатели изменились. Проверьте список ещё раз.','Не удалось выполнить запрос. Повторите попытку.','Проверьте заголовок и текст перед отправкой.','Учётные записи получателей']
  };
  const templates={
    general:['إعلان عام','General announcement','Genel duyuru','Annonce générale','Общее объявление'],
    maintenance:['صيانة مجدولة','Scheduled maintenance','Planlı bakım','Maintenance planifiée','Плановое обслуживание'],
    update:['تحديث التطبيق','App update','Uygulama güncellemesi','Mise à jour de l’application','Обновление приложения'],
    security:['إشعار أمني','Security notice','Güvenlik bildirimi','Avis de sécurité','Уведомление безопасности'],
    subscription:['إشعار الاشتراك','Subscription notice','Abonelik bildirimi','Avis d’abonnement','Уведомление о подписке'],
    service:['حالة الخدمة','Service status','Hizmet durumu','État du service','Состояние сервиса']
  };
  const composerCopy={
    ar:['الجمهور وقناة الإرسال','محتوى الرسالة','إدراج نص مقترح','عدد الأحرف'],
    en:['Audience and delivery','Message content','Insert suggested text','Characters'],
    tr:['Hedef kitle ve gönderim','Mesaj içeriği','Önerilen metni ekle','Karakter'],
    fr:['Destinataires et diffusion','Contenu du message','Insérer le texte proposé','Caractères'],
    ru:['Получатели и доставка','Содержание сообщения','Вставить предложенный текст','Символы']
  };
  const suggestedText={
    general:['لدينا إعلان لفريقكم. يرجى الاطلاع على التفاصيل والتواصل مع الإدارة عند وجود أسئلة.','We have an announcement for your team. Please review the details and contact the administrator with any questions.','Ekibiniz için bir duyurumuz var. Ayrıntıları inceleyin ve sorularınız için yöneticinizle iletişime geçin.','Une annonce concerne votre équipe. Consultez les détails et contactez votre administrateur pour toute question.','У нас объявление для вашей команды. Ознакомьтесь с подробностями и обратитесь к администратору, если есть вопросы.'],
    maintenance:[
      'نخطط لإجراء صيانة للخدمة. سنشارك موعدها المتوقع وأي تأثير على الاستخدام قبل البدء.',
      'We are planning service maintenance. We will share the schedule and any impact before work begins.',
      'Hizmet bakımı planlıyoruz. Çalışma başlamadan önce zamanı ve olası etkileri paylaşacağız.',
      'Une maintenance est prévue. Nous communiquerons son horaire et ses effets éventuels avant le début.',
      'Мы планируем обслуживание сервиса. До начала работ сообщим время и возможные ограничения.'
    ],
    update:[
      'يتوفر تحديث للتطبيق. حدّث إلى أحدث إصدار للاستفادة من التحسينات.',
      'An app update is available. Update to the latest version to get the improvements.',
      'Uygulama güncellemesi hazır. İyileştirmelerden yararlanmak için en son sürüme geçin.',
      'Une mise à jour est disponible. Installez la dernière version pour profiter des améliorations.',
      'Доступно обновление приложения. Установите последнюю версию, чтобы получить улучшения.'
    ],
    security:[
      'يرجى مراجعة إعدادات أمان الحساب والتأكد من أن الأجهزة المتصلة معروفة لديك. تواصل مع الدعم إذا لاحظت نشاطًا غير معتاد.',
      'Review your account security settings and check that you recognize the connected devices. Contact support if you notice unusual activity.',
      'Hesap güvenliği ayarlarınızı inceleyin ve bağlı cihazları tanıdığınızı kontrol edin. Olağan dışı etkinlik görürseniz destekle iletişime geçin.',
      'Vérifiez les paramètres de sécurité du compte et les appareils connectés. Contactez l’assistance en cas d’activité inhabituelle.',
      'Проверьте настройки безопасности и список подключённых устройств. При необычной активности обратитесь в поддержку.'
    ],
    subscription:[
      'يرجى مراجعة تفاصيل اشتراك شركتك. تواصل مع الدعم إذا احتجت مساعدة في التجديد أو تغيير الباقة.',
      'Please review your company’s subscription details. Contact support for help with renewal or plan changes.',
      'Şirket aboneliğinizin ayrıntılarını inceleyin. Yenileme veya paket değişikliğinde yardım için desteğe ulaşın.',
      'Vérifiez les informations de l’abonnement de votre entreprise. Contactez l’assistance pour un renouvellement ou un changement de forfait.',
      'Проверьте условия подписки компании. Для продления или смены тарифа обратитесь в поддержку.'
    ],
    service:[
      'نراجع حالة الخدمة حاليًا. سنشارك تحديثًا عندما تتوفر معلومات جديدة.',
      'We are reviewing the service status. We will share an update when new information is available.',
      'Hizmet durumunu inceliyoruz. Yeni bilgi olduğunda bir güncelleme paylaşacağız.',
      'Nous vérifions l’état du service. Nous publierons une mise à jour dès que nous aurons de nouvelles informations.',
      'Мы проверяем состояние сервиса. Как только появятся новые сведения, мы сообщим их.'
    ]
  };
  function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
  function option(value,label){const node=el('option',label);node.value=value;return node;}
  function field(label,input){const wrapper=el('label',label);wrapper.append(input);return wrapper;}
  function button(label,action){const node=el('button',label);node.type='button';node.addEventListener('click',action);return node;}
  const icons={
    general:'M3 10h4l11-5v14L7 14H3z M6 14l2 6h3l-2-5',
    maintenance:'M13 6a6 6 0 0 0-7 7l-3 3a2.1 2.1 0 0 0 3 3l4-4a6 6 0 0 0 7-8l-3 3-3-3 3-3',
    update:'M12 16V3m-5 5 5-5 5 5 M4 15v5h16v-5',
    security:'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6z M8 12l3 3 5-6',
    subscription:'M3 6h18v13H3z M3 10h18 M6 15h3',
    service:'M2 12h5l3-7 4 14 3-7h5'
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    path.setAttribute('d',icons[key]);svg.append(path);return svg;
  }
  const languageNames=['العربية','English','Türkçe','Français','Русский'];
  const stageWords={
    ar:['لغة نص الرسالة','مسودة','معاينة الرسالة','داخل البرنامج','داخل البرنامج وعلى الجهاز','جارٍ التحقق من المستلمين…','جارٍ الإرسال…'],
    en:['Message language','Draft','Message preview','In-app inbox','In-app inbox and device alert','Checking recipients…','Sending…'],
    tr:['Mesaj dili','Taslak','Mesaj önizlemesi','Uygulama gelen kutusu','Gelen kutusu ve cihaz bildirimi','Alıcılar kontrol ediliyor…','Gönderiliyor…'],
    fr:['Langue du message','Brouillon','Aperçu du message','Boîte de réception','Boîte de réception et alerte appareil','Vérification des destinataires…','Envoi…'],
    ru:['Язык сообщения','Черновик','Предпросмотр сообщения','Входящие в приложении','Входящие и уведомление устройства','Проверяем получателей…','Отправляем…']
  };

  function mount({container,request,language}){
    const w=words[language]||words.ar,locale=Math.max(0,languages.indexOf(language)),number=new Intl.NumberFormat(languages[locale]);
    const c=composerCopy[languages[locale]],stage=stageWords[languages[locale]];
    const details=el('details'),form=el('form'),fields=el('fieldset'),status=el('p'),review=el('section');
    const audienceGroup=el('fieldset'),messageGroup=el('fieldset');
    for(const [group,label] of [[audienceGroup,c[0]],[messageGroup,c[1]]]){
      group.className='platform-announcement-group';
      group.append(el('legend',label));
    }
    details.className='platform-create-panel';form.className='platform-create-form platform-announcement-form';
    fields.className='platform-announcement-fields';review.className='platform-announcement-review';status.setAttribute('role','status');review.hidden=true;
    const scope=el('select');scope.append(option('all',w[2]),option('company',w[3]));
    const company=el('select'),recipients=new Map();company.append(option('',w[4]));
    const companyField=field(w[4],company);companyField.hidden=true;
    const categoryGroup=el('fieldset'),categoryInputs={};categoryGroup.className='announcement-templates';categoryGroup.append(el('legend',w[6]));
    let category='general',writing=locale;
    const drafts=new Map(),languageChoice=el('select');
    let audienceKey='all';
    languages.forEach((code,i)=>languageChoice.append(option(code,languageNames[i])));
    languageChoice.value=languages[writing];languageChoice.dir='auto';
    for(const [key,names] of Object.entries(templates)){
      const choice=el('input'),label=el('label');choice.type='radio';choice.name='announcement-template';choice.value=key;
      choice.checked=choice.defaultChecked=key===category;label.append(choice,icon(key),el('span',names[locale]));categoryGroup.append(label);
      choice.onchange=()=>{if(choice.checked){category=key;useTitle();syncDraftTools();}};
      categoryInputs[key]=choice;
    }
    const title=el('input'),message=el('textarea'),push=el('input');
    title.required=true;title.maxLength=120;message.required=true;message.maxLength=2500;message.rows=6;push.type='checkbox';
    for(const entry of [title,message])entry.dir='auto';
    const submit=el('button',w[10]);submit.type='submit';
    let cursor=0,hasMore=true,loading=false,pending=false,confirmation=null,previousTemplate='';

    const companiesMore=button(w[5],loadCompanies);companiesMore.hidden=true;
    const pushField=field(w[9],push);pushField.className='platform-announcement-push';pushField.prepend(push);
    const display=document.createElement('div');
    display.className='platform-announcement-draft-tools';
    const counter=el('span');
    counter.id='platform-announcement-message-length';
    message.setAttribute('aria-describedby',counter.id);
    const insert=button(c[2],()=>{
      const suggestion=suggestedText[category]?.[writing];
      if(!suggestion||message.value.trim())return;
      message.value=suggestion;
      syncDraftTools();
      message.focus();
    });
    display.append(counter,insert);
    audienceGroup.append(field(w[1],scope),companyField,companiesMore,pushField);
    const editorState=el('small',stage[1]);editorState.className='announcement-draft-state';
    messageGroup.append(field(stage[0],languageChoice),categoryGroup,field(w[7],title),field(w[8],message),display,editorState);
    fields.append(audienceGroup,messageGroup,submit);
    form.append(fields,review,status);details.append(el('summary',w[0]),form);container.append(details);

    function languageCaption(node,label,suffix=''){
      const flag=window.WFPlatformPreferences?.flag?.(languages[writing]);
      const name=el('bdi',languageNames[writing]);name.lang=languages[writing];
      node.replaceChildren(label+' · ');
      if(flag){flag.setAttribute('aria-hidden','true');node.append(flag,' ');}
      node.append(name,suffix);return node;
    }
    function syncText(){
      counter.textContent=c[3]+' · '+number.format(message.value.length)+' / '+number.format(message.maxLength);
      insert.hidden=!Object.hasOwn(suggestedText,category);
      insert.disabled=Boolean(message.value.trim());
    }
    function syncDraftTools(){
      syncText();
      title.lang=message.lang=languages[writing];
      languageCaption(editorState,stage[1],' · '+(push.checked?stage[4]:stage[3]));
    }
    message.addEventListener('input',syncText);
    syncDraftTools();

    function syncScope(){
      const targeted=scope.value==='company';
      companyField.hidden=!targeted;companiesMore.hidden=!targeted||!hasMore;
      company.required=targeted;messageGroup.disabled=push.disabled=submit.disabled=targeted&&!company.value;
    }
    async function loadCompanies(){
      if(loading||!hasMore)return;
      loading=true;companiesMore.disabled=true;
      try{
        const data=await request('company.list',{offset:cursor});
        if(!Array.isArray(data.companies))throw Error();
        for(const item of data.companies){
          if(item.status!=='active'||!item.id||!item.name||recipients.has(item.id))continue;
          const entry=option(item.id,item.name);
          recipients.set(item.id,{entry,name:item.name});company.append(entry);
        }
        // Different workspaces may share the same name, including across pages.
        const names=new Set(),duplicates=new Set();
        for(const {name} of recipients.values()){
          if(names.has(name))duplicates.add(name);
          names.add(name);
        }
        for(const {entry,name} of recipients.values()){
          if(duplicates.has(name))entry.textContent=name+' · '+entry.value.slice(0,8);
        }
        cursor+=data.companies.length;hasMore=data.companies.length>0&&cursor<Number(data.total);
      }catch{status.textContent=w[17];}
      finally{loading=false;companiesMore.disabled=false;syncScope();}
    }
    scope.onchange=()=>{switchDraft();syncScope();if(scope.value==='company'&&!cursor)loadCompanies();};
    company.onchange=()=>{switchDraft();syncScope();};
    push.onchange=syncDraftTools;
    function useTitle(){
      const next=templates[category][writing];
      if(!title.value.trim()||title.value===previousTemplate)title.value=next;
      previousTemplate=next;
    }
    // Keep draft text and alert consent in this editor only, scoped by recipient and language.
    function draftKey(){return audienceKey+'/'+languages[writing];}
    function switchDraft(){
      const nextAudience=scope.value==='company'?company.value:'all';
      const sameAudience=nextAudience===audienceKey;
      if(audienceKey)drafts.set(draftKey(),{category,title:title.value,text:message.value,previousTemplate,push:push.checked});
      audienceKey=nextAudience;
      writing=languages.indexOf(languageChoice.value);
      const saved=drafts.get(draftKey());
      category=saved?.category||(sameAudience?category:'general');
      title.value=saved?.title||'';message.value=saved?.text||'';previousTemplate=saved?.previousTemplate||'';
      push.checked=saved?.push||false;status.textContent='';
      if(!saved&&sameAudience)useTitle();
      categoryInputs[category].checked=true;syncDraftTools();
    }
    languageChoice.onchange=switchDraft;
    function showEditor(){confirmation=null;review.hidden=true;review.replaceChildren();fields.hidden=false;submit.focus();}

    async function send(){
      if(pending||!confirmation||!details.isConnected)return;
      pending=true;status.textContent=stage[6];for(const item of review.querySelectorAll('button'))item.disabled=true;
      try{
        const result=await request('announcement.send',{...confirmation.draft,confirmation:confirmation.hash});
        if(result?.recipients!==confirmation.count||!Number.isSafeInteger(result.pushJobs)||result.pushJobs<0)throw Error();
        status.textContent=w[14]+' '+number.format(result.recipients)+' · '+w[15]+' '+number.format(result.pushJobs);
        drafts.delete(draftKey());category='general';categoryInputs.general.checked=true;
        title.value=message.value=previousTemplate='';push.checked=false;
        syncScope();syncDraftTools();showEditor();
      }catch(error){
        if(error?.code==='INVALID_CONFIRMATION'){showEditor();status.textContent=w[16];}
        else status.textContent=w[17];
      }finally{pending=false;for(const item of review.querySelectorAll('button'))item.disabled=false;}
    }
    form.onsubmit=async event=>{
      event.preventDefault();if(pending||confirmation)return;
      const audience=scope.value==='company'?company.selectedOptions[0]?.textContent:w[2];
      const draft={title:title.value.trim(),text:message.value.trim(),category,push:push.checked,
        workspaceId:scope.value==='company'?company.value:null,requestId:crypto.randomUUID()};
      if(!draft.title||!draft.text||draft.workspaceId===''){status.textContent=w[18];return;}
      pending=true;fields.disabled=true;status.textContent=stage[5];
      try{
        const result=await request('announcement.preview',draft);
        if(!Number.isSafeInteger(result?.recipients)||result.recipients<0)throw Error();
        if(!result.recipients){status.textContent=w[13];return;}
        if(!/^[0-9a-f]{64}$/.test(result.confirmation))throw Error();
        confirmation={draft,hash:result.confirmation,count:result.recipients};
        const heading=el('h3',draft.title),preview=el('p',draft.text);
        heading.dir=preview.dir='auto';heading.style.overflowWrap=preview.style.overflowWrap='anywhere';preview.style.whiteSpace='pre-line';
        heading.lang=preview.lang=languages[writing];status.textContent='';
        review.replaceChildren(el('strong',stage[2]),heading,preview,el('p',w[19]+' '+number.format(result.recipients)),el('p',audience),
          languageCaption(el('p'),stage[0]),el('p',draft.push?stage[4]:stage[3]));
        const actions=el('div');actions.dataset.actions='';actions.append(button(w[12],showEditor),button(w[11],send));review.append(actions);
        fields.hidden=true;review.hidden=false;review.querySelector('button').focus();
      }catch{status.textContent=w[17];}finally{pending=false;fields.disabled=false;}
    };
  }
  window.WFPlatformAnnouncements={mount};
})();
