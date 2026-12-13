(() => {
  'use strict';
  const copy={
    ar:['صندوق الدعم','غير مقروء','مقروء','تحديث','لا توجد رسائل دعم.','عرض المزيد','العودة إلى الصندوق','عرض الصورة المرفقة','إخفاء الصورة','صورة مرفقة من صاحب الرسالة','رد الإدارة','رسالة صاحب الطلب','كتابة رد','إرسال الرد','تعذّر إتمام الطلب. أعد المحاولة.','جارٍ التحميل…','إغلاق','تم إرسال الرد.'],
    en:['Support inbox','Unread','Read','Refresh','No support messages.','Show more','Back to inbox','View attached photo','Hide photo','Photo attached by the sender','Administrator reply','Sender message','Write a reply','Send reply','The request failed. Try again.','Loading…','Close','Reply sent.'],
    tr:['Destek kutusu','Okunmadı','Okundu','Yenile','Destek mesajı yok.','Daha fazla','Gelen kutusuna dön','Ekli fotoğrafı göster','Fotoğrafı gizle','Gönderenin eklediği fotoğraf','Yönetici yanıtı','Gönderen mesajı','Yanıt yaz','Yanıtı gönder','İstek başarısız. Tekrar deneyin.','Yükleniyor…','Kapat','Yanıt gönderildi.'],
    fr:['Boîte de support','Non lu','Lu','Actualiser','Aucun message de support.','Afficher plus','Retour à la boîte','Voir la photo jointe','Masquer la photo','Photo jointe par l’expéditeur','Réponse de l’administration','Message de l’expéditeur','Écrire une réponse','Envoyer la réponse','Échec de la demande. Réessayez.','Chargement…','Fermer','Réponse envoyée.'],
    ru:['Обращения','Не прочитано','Прочитано','Обновить','Обращений пока нет.','Показать ещё','К списку','Показать фото','Скрыть фото','Фото отправителя','Ответ администратора','Сообщение отправителя','Написать ответ','Отправить ответ','Не удалось выполнить запрос. Повторите попытку.','Загрузка…','Закрыть','Ответ отправлен.']
  };
  const alertCopy={
    ar:['تفعيل تنبيهات الدعم أثناء فتح الإدارة','إيقاف تنبيهات الدعم','لديك تحديث جديد في صندوق الدعم.','لم يُسمح بإشعارات الجهاز.','عرض رسائل أقدم'],
    en:['Enable support alerts while admin is open','Turn off support alerts','There is an update in your support inbox.','Device notifications were not allowed.','Show older messages'],
    tr:['Yönetim açıkken destek bildirimlerini aç','Destek bildirimlerini kapat','Destek kutunuzda yeni bir güncelleme var.','Cihaz bildirimlerine izin verilmedi.','Eski mesajları göster'],
    fr:['Activer les alertes tant que l’administration est ouverte','Désactiver les alertes de support','Votre boîte de support a été mise à jour.','Les notifications de l’appareil ne sont pas autorisées.','Voir les messages précédents'],
    ru:['Включить уведомления, пока управление открыто','Отключить уведомления поддержки','В обращениях есть обновление.','Уведомления устройства не разрешены.','Показать предыдущие сообщения']
  };
  const tools={
    priority:['الأولوية','Priority','Öncelik','Priorité','Приоритет'],
    session:['أولوية هذه الجلسة فقط','Priority for this session only','Yalnız bu oturum için öncelik','Priorité pour cette session uniquement','Приоритет только в этом сеансе'],
    preview:['معاينة الرد','Preview reply','Yanıtı önizle','Aperçu de la réponse','Предпросмотр ответа'],
    characters:['الأحرف','Characters','Karakter','Caractères','Символы'],
    remainingSpace:['المساحة المتبقية','Space left','Kalan alan','Espace restant','Осталось места'],
    find:['بحث في الطلبات','Search cases','Talep ara','Chercher une demande','Поиск обращений'],
    search:['الشركة أو المرسل أو مقتطف الرسالة','Company, sender or message preview','Şirket, gönderen veya mesaj özeti','Société, auteur ou extrait du message','Компания, автор или фрагмент сообщения'],
    all:['الكل','All','Tümü','Tous','Все'],
    companies:['كل الشركات','All companies','Tüm şirketler','Toutes les sociétés','Все компании'],
    byName:['اسم الشركة','Company name','Şirket adı','Nom de la société','Название компании'],
    unknown:['بلا اسم','Unnamed','Adsız','Sans nom','Без названия'],
    sort:['الترتيب','Order','Sıralama','Tri','Сортировка'],
    newest:['أحدث الطلبات','Newest cases','En yeni talepler','Plus récents','Сначала новые'],
    activity:['آخر نشاط','Latest activity','Son etkinlik','Dernière activité','По активности'],
    oldest:['أقدم الطلبات','Oldest cases','En eski talepler','Plus anciens','Сначала старые'],
    clear:['مسح الفلاتر','Clear filters','Filtreleri temizle','Effacer les filtres','Сбросить фильтры'],
    loaded:['من الطلبات المحمّلة','of loaded cases','yüklü talepler','demandes chargées','из загруженных'],
    remaining:['توجد طلبات أخرى','More cases available','Başka talepler var','Autres demandes disponibles','Есть ещё обращения'],
    empty:['لا توجد نتائج في الطلبات المحمّلة.','No matches in loaded cases.','Yüklenen taleplerde sonuç yok.','Aucun résultat parmi les demandes chargées.','Совпадений среди загруженных обращений нет.'],
    replies:['الردود السريعة','Quick replies','Hızlı yanıtlar','Réponses rapides','Быстрые ответы'],
    hint:['للنصوص العامة فقط. تُحفظ على هذا الجهاز لهذا المسؤول، ويمكن استخدامها مع جميع الشركات.','Generic text only. Saved on this device for this administrator across all companies.','Yalnızca genel metin. Bu cihazda bu yönetici için tüm şirketlerde kullanılmak üzere kaydedilir.','Textes génériques uniquement. Enregistrés sur cet appareil pour cet administrateur, toutes sociétés confondues.','Только общие фразы. Шаблоны на этом устройстве доступны данному администратору во всех компаниях.'],
    add:['قالب جديد','New template','Yeni şablon','Nouveau modèle','Новый шаблон'],
    edit:['تعديل','Edit','Düzenle','Modifier','Изменить'],
    name:['اسم القالب','Template name','Şablon adı','Nom du modèle','Имя шаблона'],
    text:['نص القالب','Template text','Şablon metni','Texte du modèle','Текст шаблона'],
    save:['حفظ على الجهاز','Save on device','Cihaza kaydet','Enregistrer sur l’appareil','Сохранить на устройстве'],
    cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
    remove:['حذف','Delete','Sil','Supprimer','Удалить'],
    confirm:['تأكيد حذف القالب','Confirm deletion','Silmeyi onayla','Confirmer la suppression','Подтвердить удаление'],
    insert:['إضافة إلى نهاية الرد','Append to reply','Yanıtın sonuna ekle','Ajouter à la fin de la réponse','В конец ответа'],
    saved:['حُفظ القالب محليًا.','Template saved locally.','Şablon yerel olarak kaydedildi.','Modèle enregistré localement.','Шаблон сохранён локально.'],
    deleted:['حُذف القالب.','Template deleted.','Şablon silindi.','Modèle supprimé.','Шаблон удалён.'],
    failed:['تعذّر الوصول إلى القوالب على هذا الجهاز.','Cannot access templates on this device.','Bu cihazdaki şablonlara erişilemiyor.','Modèles inaccessibles sur cet appareil.','Нет доступа к шаблонам на этом устройстве.'],
    changed:['تغيّرت القوالب. أعد فتح الطلب لمراجعتها.','Templates changed. Reopen the case to review them.','Şablonlar değişti. Talebi yeniden açın.','Les modèles ont changé. Rouvrez la demande.','Шаблоны изменились. Откройте обращение заново.'],
    duplicate:['اختر اسمًا آخر للقالب.','Choose a different template name.','Farklı bir şablon adı seçin.','Choisissez un autre nom de modèle.','Выберите другое имя шаблона.'],
    tooLong:['ستتجاوز الإضافة حدّ الرد البالغ ٣٠٠٠ حرف.','This would exceed the 3,000-character reply limit.','Yanıt 3.000 karakteri aşar.','La réponse dépasserait 3 000 caractères.','Ответ превысит 3 000 символов.']
  };
  function mount({nav,settings,container,routeLink,request,lang,alerts={enabled:false,seen:new Set()},userId}){
    const notices=alertCopy[lang]||alertCopy.ar;
    const strings=copy[lang]||copy.ar;
    const mark=(element,key)=>{if(key)window.WFAdminEmoji?.mark(element,key);};
    const make=(tag,text,icon)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;mark(e,icon);return e;};
    const button=(text,fn,icon)=>{const e=make('button',text,icon);e.type='button';e.onclick=fn;return e;};
    const notify=(element,text='',icon='warning')=>{
      element.textContent=text;
      element.classList.toggle('ma-change',Boolean(text));
      if(text)mark(element,icon);else{element.removeAttribute('data-ma-icon');element.style.removeProperty('--ma-image');}
    };
    const language=['ar','en','tr','fr','ru'].indexOf(lang);
    const t=key=>tools[key][language]||tools[key][1];
    const number=value=>value.toLocaleString(lang);
    const option=(text,value)=>{const item=make('option',text);item.value=value;return item;};
    const field=(text,input,icon)=>{const label=make('label');label.append(make('span',text,icon),input);return label;};
    const normalize=value=>value.toLocaleLowerCase(lang).normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ı/g,'i');
    const defaults={search:'',company:'',companyLabel:'',read:'all',order:'newest'},filters={...defaults};
    // In-memory case references only. Never duplicate reports, authors or drafts in storage.
    const priority=new Set();
    const caseKey=row=>(row.workspaceId||'')+':'+row.id;
    const reveal=element=>window.WFNavigationMotion?.reveal?.(element);
    const date=value=>{const d=new Date(value);return Number.isFinite(d.valueOf())?d.toLocaleString(lang):'';};
    let serial=0,countSeq=0,alive=true,view='closed',rows=[],next=null,syncAlertControl;
    const toggle=routeLink||button(strings[0],()=>view==='closed'?list():close(),'support'),badge=make('span');
    badge.className='platform-support-count';badge.hidden=true;badge.setAttribute('aria-live','polite');toggle.append(badge);if(!routeLink)nav.append(toggle);
    const panel=make('section'),body=make('div'),status=make('p');panel.className='platform-support';panel.dataset.markMotion='card';panel.hidden=true;
    panel.id='platform-support-inbox';if(!routeLink){toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');}
    status.setAttribute('role','status');panel.append(body,status);container.append(panel);
    const current=key=>alive&&panel.isConnected&&key===serial;
    let busy=0,checkedAt=null,pendingPage=null,pages=0,updateInbox=null;
    // Only summary counts leave the inbox, never report text or company identifiers.
    function reading(state,unread=null){
      if(!alive||!panel.isConnected)return;
      if(state==='ready')checkedAt=Date.now();
      const loaded=state==='ready'&&viewing()&&view==='list'&&pages?rows.length:null;
      const detail=Object.freeze({status:state,checkedAt,unread,loaded});
      container.dataset.sectionReading=JSON.stringify(detail);
      container.dispatchEvent(new CustomEvent('mark-section-reading',{detail}));
    }
    function validate(result){
      if(!Array.isArray(result?.cases)||!Number.isSafeInteger(result.unreadCases)||result.unreadCases<0||
        !result.cases.every(item=>typeof item?.id==='string'&&item.id&&typeof item.unread==='boolean'))throw Error();
      return result;
    }
    function firstPage(){
      if(!pendingPage){
        const read=Promise.resolve(request('support.list',{})).then(validate).finally(()=>{if(pendingPage===read)pendingPage=null;});
        pendingPage=read;
      }
      return pendingPage;
    }
    const visible=()=>alive&&panel.isConnected&&!document.hidden&&!container.closest('[inert],#content[hidden]');
    const viewing=()=>visible()&&!container.closest('[hidden]')&&!panel.hidden;
    function unavailable(){
      showCount(null);reading('unavailable');
    }

    function showCount(value){
      if(Number.isSafeInteger(value)&&value>=0)badge.dataset.unread=String(value);
      else{delete badge.dataset.unread;value=null;}
      badge.hidden=!value;
      badge.textContent=value?(routeLink?(value>99?'99+':String(value)):' · '+strings[1]+' '+value):'';
      const name=routeLink?.querySelector('.platform-nav-label')?.textContent||strings[0];
      if(routeLink)routeLink.setAttribute('aria-label',name+(value?' · '+strings[1]+' '+value:''));
    }
    const available=window.isSecureContext&&'Notification' in window&&'serviceWorker' in navigator;
    const preferenceKey=userId&&'wow.platform.support-alerts.off:'+userId;
    const enabled=()=>{
      if(!available||Notification.permission!=='granted')return false;
      if(preferenceKey){try{return localStorage.getItem(preferenceKey)!=='1';}catch{}}
      return alerts.enabled;
    };
    const setEnabled=value=>{
      alerts.enabled=value;
      if(preferenceKey){try{if(value)localStorage.removeItem(preferenceKey);else localStorage.setItem(preferenceKey,'1');}catch{}}
    };
    const signature=row=>row.id+'|'+(row.updatedAt||row.createdAt||'');
    function remember(items){for(const row of items)alerts.seen.add(signature(row));while(alerts.seen.size>512)alerts.seen.delete(alerts.seen.values().next().value);}
    async function signal(result){
      syncAlertControl?.();
      if(!enabled())return;
      const unread=(result.cases||[]).filter(row=>row.unread);
      if(!alerts.baselined){remember(unread);alerts.baselined=true;return;}
      if(!unread.some(row=>!alerts.seen.has(signature(row))))return;
      const registration=await navigator.serviceWorker.getRegistration(location.href);
      if(!alive||!enabled()||registration?.scope!==new URL('./',location.href).href)return;
      remember(unread);
      await registration.showNotification(document.title,{body:notices[2],tag:'wow-platform-support',icon:new URL('./admin-icon-192.png',location.href).href});
    }
    async function refreshCount(afterOpen=false){
      if(!visible()||busy&&!afterOpen)return;
      if(navigator.onLine===false){unavailable();return;}
      // Opening a case marks it read. Do not reuse the list that started before that change.
      if(afterOpen)pendingPage=null;
      const seq=++countSeq;
      busy=seq;reading('loading');
      try{
        const result=await firstPage();
        if(!alive||!panel.isConnected||seq!==countSeq)return;
        if(viewing()&&view==='list'&&updateInbox){
          const {cases,nextCursor}=result;notify(status);
          // If more than a page arrived, follow the new cursor so Load more can close the gap.
          const keepOlder=pages>1&&!!nextCursor;
          const fresh=new Map(cases.map(row=>[caseKey(row),row]));
          if(keepOlder)for(const row of rows)if(!fresh.has(caseKey(row)))fresh.set(caseKey(row),row);
          const overlap=keepOlder&&fresh.size<cases.length+rows.length;
          const updated=[...fresh.values()],cursor=overlap?next:nextCursor||null;
          if(cursor!==next||JSON.stringify(updated)!==JSON.stringify(rows)){
            rows=updated;next=cursor;if(!keepOlder)pages=1;
            updateInbox();
          }
        }
        showCount(result.unreadCases);reading('ready',result.unreadCases);
        await signal(result).catch(()=>{});
      }catch{
        if(alive&&seq===countSeq){
          unavailable();
          if(viewing()&&view==='list')notify(status,strings[14]);
        }
      }
      finally{if(busy===seq)busy=0;}
    }
    let clearAlertControl=()=>{};
    function alertControl(){
      if(!available||!settings)return;
      const setupStatus=make('p');setupStatus.setAttribute('role','status');
      const control=button(notices[enabled()?1:0],async()=>{
        if(control.getAttribute('aria-pressed')==='true'){setEnabled(false);alerts.seen.clear();alerts.baselined=false;sync();return;}
        control.disabled=true;
        try{
          const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
          if(!alive)return;
          if(permission!=='granted'){notify(setupStatus,notices[3]);return;}
          const baseline=await request('support.list',{});if(!alive)return;
          const reg=await navigator.serviceWorker.getRegistration(location.href);
          if(!reg||reg.scope!==new URL('./',location.href).href){notify(setupStatus,strings[14]);return;}
          if(!alive)return;alerts.seen.clear();remember(baseline.cases||[]);alerts.baselined=true;setEnabled(true);sync();
        }catch{if(alive)notify(setupStatus,strings[14]);}finally{if(alive)sync();}
      },'bell');
      const sync=()=>{const on=enabled();control.textContent=notices[on?1:0];control.disabled=Notification.permission==='denied';control.setAttribute('aria-pressed',String(on));if(control.disabled)notify(setupStatus,notices[3]);else if(on)notify(setupStatus);};
      syncAlertControl=sync;
      sync();settings.append(control,setupStatus);clearAlertControl=()=>{control.remove();setupStatus.remove();};
    }
    function close(){++serial;view='closed';delete panel.dataset.caseOpen;rows=[];pages=0;updateInbox=null;next=null;body.replaceChildren();notify(status);panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();}
    function heading(title){if(routeLink&&view==='list')return;const h=make('h2',title,view==='list'?'support':'companies');h.tabIndex=-1;body.append(h);h.focus({preventScroll:true});}
    function renderInbox(){
      body.replaceChildren();heading(strings[0]);
      const toolbar=make('div'),fields=make('div'),read=make('div'),count=make('span'),results=make('div');
      toolbar.className='ps-tools';fields.className='ps-fields';read.className='ps-actions ps-read';count.className='ps-count';count.setAttribute('role','status');
      const search=make('input'),company=make('select'),order=make('select');
      search.type='search';search.placeholder=t('find');search.maxLength=250;search.autocomplete='off';
      const caseIds=new WeakMap();
      let companies,indexed;
      function indexRows(){
        company.replaceChildren();
        companies=new Map();const names=new Set(),sharedNames=new Set(),shortIds=new Set(),collisions=new Set();
        indexed=rows.map(row=>{
          // Older servers provide only the company name in support summaries.
          const name=row.companyName||t('unknown'),scope=row.workspaceId?'id:'+row.workspaceId:'name:'+(row.companyName||'');
          if(!companies.has(scope)){
            if(names.has(name))sharedNames.add(name);
            names.add(name);companies.set(scope,name);
            if(row.workspaceId){
              const short=scope.slice(3,11);
              if(shortIds.has(short))collisions.add(short);
              shortIds.add(short);
            }
          }
          return {row,scope,searchable:normalize([row.companyName,row.authorName,row.text].join(' ')),
            created:Date.parse(row.createdAt)||0,activity:Date.parse(row.updatedAt)||Date.parse(row.createdAt)||0};
        });
        company.append(option(t('companies'),''));
        for(const [id,name] of [...companies].sort((a,b)=>a[1].localeCompare(b[1],lang))){
          if(sharedNames.has(name)&&id.startsWith('id:')){
            const short=id.slice(3,11);
            companies.set(id,name+' · '+(collisions.has(short)?id.slice(3):short));
          }
          company.append(option(companies.get(id),id));
        }
        // A selected company might only occur on later pages after a refresh.
        if(filters.company&&!companies.has(filters.company))company.append(option(filters.companyLabel,filters.company));
        company.value=filters.company;
      }
      indexRows();
      for(const key of ['newest','activity','oldest'])order.append(option(t(key),key));
      fields.append(field(t('search'),search,'search'),field(t('byName'),company,'companies'),field(t('sort'),order,'filter'));
      const states={all:t('all'),unread:strings[1],read:strings[2],priority:t('priority')};
      const icons={all:'list',unread:'mail',read:'check',priority:'star'};
      for(const state of Object.keys(states)){
        const control=button('',()=>{filters.read=state;paint();},icons[state]);
        control.dataset.filter=state;read.append(control);
      }
      const reset=button(t('clear'),()=>{Object.assign(filters,defaults);sync();search.focus();},'undo');
      const actions=make('div');actions.className='ps-actions';actions.append(count,reset,button(strings[3],()=>list(),'refresh'));
      if(!routeLink)actions.append(button(strings[16],close,'close'));
      toolbar.append(fields,read,actions);body.append(toolbar,results);
      function paint(){
        const words=normalize(filters.search).trim().split(/\s+/);
        const matches=indexed.filter(item=>(!filters.company||item.scope===filters.company)&&words.every(word=>item.searchable.includes(word)));
        const unread=matches.filter(item=>item.row.unread).length;
        const counts={all:matches.length,unread,read:matches.length-unread,priority:matches.filter(({row})=>priority.has(caseKey(row))).length};
        for(const control of read.children){
          const state=control.dataset.filter;
          control.textContent=states[state]+' · '+number(counts[state]);
          control.setAttribute('aria-pressed',String(filters.read===state));
        }
        const visible=matches.filter(({row})=>filters.read==='priority'?priority.has(caseKey(row)):
          filters.read==='all'||Boolean(row.unread)===(filters.read==='unread'));
        visible.sort((a,b)=>filters.order==='activity'?b.activity-a.activity:filters.order==='oldest'?a.created-b.created:b.created-a.created);
        const ratio=make('bdi',number(visible.length)+' / '+number(rows.length));ratio.dir='ltr';
        count.replaceChildren(ratio,' '+t('loaded')+(next?' · '+t('remaining'):''));
        reset.disabled=!filters.search&&!filters.company&&filters.read==='all'&&filters.order===defaults.order;
        const fragment=document.createDocumentFragment();
        if(!visible.length)fragment.append(make('p',rows.length?t('empty'):strings[4],'info'));
        if(filters.read==='priority')fragment.append(make('p',t('session'),'info'));
        for(const {row,scope} of visible){
          const b=button('',()=>open(row.id,false,row.workspaceId,companies.get(scope)));b.className='platform-support-row';b.dataset.unread=String(!!row.unread);
          const time=filters.order==='activity'?row.updatedAt||row.createdAt:row.createdAt;
          b.append(make('strong',companies.get(scope)),make('span',row.authorName),make('small',row.unread?strings[1]:strings[2],row.unread?'mail':'check'),make('p',row.text),make('time',date(time)));
          const item=make('div'),id=caseKey(row);
          const star=button('',()=>{
            if(priority.has(id))priority.delete(id);else priority.add(id);
            if(filters.read==='priority'){
              paint();read.querySelector('[data-filter=priority]').focus({preventScroll:true});
            }else{
              star.setAttribute('aria-pressed',String(priority.has(id)));
              counts.priority+=priority.has(id)?1:-1;
              read.querySelector('[data-filter=priority]').textContent=t('priority')+' · '+number(counts.priority);
            }
          },'star');
          item.className='ps-case';item.dataset.markMotion='card';star.className='ps-star';star.title=t('session');
          star.setAttribute('aria-label',t('session'));
          star.setAttribute('aria-description',[companies.get(scope),row.authorName,date(row.createdAt)].join(' · '));
          if(!star.dataset.maIcon)star.textContent='★';
          star.setAttribute('aria-pressed',String(priority.has(id)));
          caseIds.set(b,id);caseIds.set(star,id);item.append(b,star);fragment.append(item);
        }
        results.replaceChildren(fragment);
      }
      read.addEventListener('mark-inbox-filter',event=>{
        if(!viewing()||!['unread','all'].includes(event.detail))return;
        Object.assign(filters,{company:'',companyLabel:'',search:'',read:event.detail});sync();
      });
      function sync(){search.value=filters.search;company.value=filters.company;order.value=filters.order;paint();}
      search.oninput=()=>{filters.search=search.value;paint();};
      company.onchange=()=>{filters.company=company.value;filters.companyLabel=company.selectedOptions[0].textContent;paint();};
      order.onchange=()=>{filters.order=order.value;paint();};
      const more=button(strings[5],async()=>{more.disabled=true;try{await list(true);}finally{more.disabled=false;}},'plus');
      more.hidden=!next;body.append(more);
      updateInbox=()=>{
        // Keep the toolbar (including the search caret and native keyboard) mounted.
        const focused=results.contains(document.activeElement)?document.activeElement:null;
        const activeCase=caseIds.has(focused)?focused:null;
        indexRows();paint();more.hidden=!next;
        if(activeCase){
          const replacement=[...results.querySelectorAll('button')].find(el=>caseIds.get(el)===caseIds.get(activeCase)&&el.className===activeCase.className);
          (replacement||search).focus({preventScroll:true});
        }
      };
      sync();
    }
    async function list(append=false){
      if(view==='list'&&busy&&!append)return;
      const key=++serial,seq=++countSeq;busy=seq;view='list';delete panel.dataset.caseOpen;panel.hidden=false;
      if(!routeLink)toggle.setAttribute('aria-expanded','true');
      notify(status,strings[15],'clock');reading('loading');
      if(!append){rows=[];pages=0;next=null;updateInbox=null;body.replaceChildren();heading(strings[0]);}
      try{
        if(navigator.onLine===false)throw Error();
        const result=append&&next?validate(await request('support.list',{cursor:next})):await firstPage();
        if(!alive||!panel.isConnected||seq!==countSeq)return;
        if(current(key)){
          const unique=new Map(rows.map(item=>[caseKey(item),item]));
          for(const item of result.cases)unique.set(caseKey(item),item);
          rows=[...unique.values()];next=result.nextCursor||null;pages++;
          renderInbox();notify(status);
        }
        showCount(result.unreadCases);reading('ready',result.unreadCases);
        await signal(result).catch(()=>{});
      }catch{
        if(alive&&seq===countSeq)unavailable();
        if(current(key)&&seq===countSeq){
          view='error';notify(status,strings[14]);
          if(!append)body.replaceChildren(button(strings[3],()=>list(),'refresh'));
        }
      }finally{if(busy===seq)busy=0;}
    }
    function quickReplies(input,key){
      const storeKey='wow.platform.support-templates.v1:'+userId;
      const panel=make('details'),summary=make('summary',t('replies'),'lightning'),notice=make('span');
      panel.className='ps-templates';notice.setAttribute('role','status');
      const controls=make('div'),editor=make('div'),picker=make('select'),preview=make('p');
      controls.className='ps-choices';editor.className='ps-editor';preview.className='ps-preview';
      picker.setAttribute('aria-label',t('replies'));
      panel.append(summary,make('p',t('hint')),controls,editor,notice);
      let raw,items;
      function valid(item){
        return typeof item?.name==='string'&&item.name.trim()&&item.name.length<=64&&
          typeof item.text==='string'&&item.text.trim()&&item.text.length<=input.maxLength;
      }
      try{
        raw=localStorage.getItem(storeKey);items=raw===null?[]:JSON.parse(raw);
        if(!Array.isArray(items)||!items.every(valid))throw Error();
      }catch{notify(notice,t('failed'));return panel;}
      const add=button(t('add'),()=>edit(-1),'plus');
      const change=button(t('edit'),()=>edit(picker.selectedIndex),'edit');
      const remove=button(t('remove'),()=>{
        const index=picker.selectedIndex;
        const confirm=button(t('confirm'),()=>save(items.filter((_,i)=>i!==index),0,'deleted'),'warning');
        showEditor([make('strong',items[index].name),confirm,cancel],cancel);
      },'trash');
      const insert=button(t('insert'),()=>{
        if(!current(key)||input.readOnly||!items[picker.selectedIndex])return;
        const text=(input.value?input.value+'\n':'')+items[picker.selectedIndex].text;
        if(text.length>input.maxLength){notify(notice,t('tooLong'));return;}
        notify(notice);input.value=text;input.focus();input.setSelectionRange(text.length,text.length);
        input.dispatchEvent(new Event('input',{bubbles:true}));
      },'copy');
      const cancel=button(t('cancel'),()=>{sync(picker.selectedIndex);(items.length?picker:add).focus();},'close');
      const actions=make('div');actions.className='ps-actions';actions.append(insert,change,remove,add);
      controls.append(picker,preview,actions);
      function sync(index){
        notify(notice);controls.hidden=false;editor.replaceChildren();editor.hidden=true;
        picker.replaceChildren(...items.map((item,i)=>option(item.name,i)));
        picker.selectedIndex=index;
        for(const el of [picker,preview,change,remove,insert])el.hidden=!items.length;
        preview.textContent=items[index]?.text||'';
      }
      function save(updated,index,feedback='saved'){
        if(!current(key))return;
        try{
          if(localStorage.getItem(storeKey)!==raw){notify(notice,t('changed'));return;}
          const value=updated.length?JSON.stringify(updated):null;
          if(value===null)localStorage.removeItem(storeKey);else localStorage.setItem(storeKey,value);
          raw=value;items=updated;
        }catch{notify(notice,t('failed'));return;}
        sync(index);notify(notice,t(feedback),'check');
        (items.length?picker:add).focus();
      }
      function showEditor(nodes,target){
        controls.hidden=true;editor.replaceChildren(...nodes);editor.hidden=false;notify(notice);
        target.focus();reveal(editor);
      }
      function edit(index){
        // This editor is outside the send form and never receives case or draft text.
        const name=make('input'),text=make('textarea');
        name.type='text';name.autocomplete='off';name.maxLength=64;name.value=items[index]?.name||'';
        text.rows=3;text.maxLength=input.maxLength;text.value=items[index]?.text||'';text.autocomplete='off';
        name.required=text.required=true;
        const submit=button(t('save'),()=>{
          const item={name:name.value.trim(),text:text.value.trim()};
          if(!valid(item)){(!item.name?name:text).focus();return;}
          if(items.some((entry,i)=>i!==index&&normalize(entry.name)===normalize(item.name))){
            notify(notice,t('duplicate'));name.focus();return;
          }
          const updated=items.slice(),position=index<0?items.length:index;
          updated[position]=item;save(updated,position);
        },'save');
        const update=()=>{submit.disabled=!name.value.trim()||!text.value.trim();};
        name.oninput=text.oninput=update;update();
        const actions=make('div');actions.className='ps-actions';actions.append(submit,cancel);
        showEditor([field(t('name'),name,'pin'),field(t('text'),text,'chat'),actions],name);
      }
      picker.onchange=()=>{notify(notice);preview.textContent=items[picker.selectedIndex]?.text||'';};
      sync(0);return panel;
    }
    async function open(id,sent=false,workspaceId,companyLabel){
      const key=++serial;view='detail';panel.dataset.caseOpen='';reading('loading');updateInbox=null;body.replaceChildren(button(strings[6],()=>list(),'undo'));notify(status,strings[15],'clock');
      try{
        const result=await request('support.open',{caseId:id});if(!current(key))return;
        const report=result.case;
        if(!report||report.id!==id||(workspaceId&&report.workspaceId&&report.workspaceId!==workspaceId))throw Error();
        heading(companyLabel||report.companyName||strings[0]);body.append(make('p',report.authorName,'profile'),make('time',date(report.createdAt),'clock'),make('p',report.text));refreshCount(true);
        const photo=report.photo;
        if(photo?.mime==='image/jpeg'&&typeof photo.base64==='string'&&/^[A-Za-z0-9+/]+=*$/.test(photo.base64)){
          const img=make('img');img.alt=strings[9];img.hidden=true;
          const show=button(strings[7],()=>{img.hidden=!img.hidden;if(img.hidden)img.removeAttribute('src');else img.src='data:image/jpeg;base64,'+photo.base64;show.textContent=strings[img.hidden?7:8];show.setAttribute('aria-expanded',String(!img.hidden));},'eye');
          show.setAttribute('aria-expanded','false');body.append(show,img);
        }
        const history=make('div'),historyMore=button(notices[4],loadOlder,'history');body.append(historyMore,history);
        let cursor=result.nextCursor||null;const seenMessages=new Set();historyMore.hidden=!cursor;
        function renderMessages(messages,older=false){
          const batch=document.createDocumentFragment();
          for(const message of messages||[]){
            if(message.id&&seenMessages.has(message.id))continue;
            if(message.id)seenMessages.add(message.id);
            const item=make('article');item.append(make('strong',strings[message.fromFounder?10:11],message.fromFounder?'support':'profile'),make('time',date(message.createdAt)),make('p',message.text));batch.append(item);
          }
          if(older)history.prepend(batch);else history.append(batch);
        }
        async function loadOlder(){
          if(!cursor||historyMore.disabled)return;historyMore.disabled=true;
          try{const earlier=await request('support.open',{caseId:id,cursor});if(!current(key))return;
            if(earlier.case&&(earlier.case.id!==id||(report.workspaceId&&earlier.case.workspaceId&&earlier.case.workspaceId!==report.workspaceId)))throw Error();
            renderMessages(earlier.messages,true);cursor=earlier.nextCursor||null;historyMore.hidden=!cursor;}
          catch{if(current(key))notify(status,strings[14]);}finally{historyMore.disabled=false;}
        }
        renderMessages(result.messages);
        const form=make('form'),input=make('textarea'),send=make('button',strings[13],'send');send.type='submit';
        input.required=true;input.maxLength=3000;input.rows=3;
        const preview=make('details'),summary=make('summary',t('preview'),'eye'),length=make('span'),draft=make('p'),quota=make('small');
        preview.className='ps-draft';draft.dir='auto';summary.append(length);preview.append(summary,draft);
        const updateDraft=()=>{
          const text=input.value.trim();
          draft.textContent=text;
          // The preview counts Unicode code points in the actual outgoing text.
          // Native maxlength uses UTF-16 units, including surrounding whitespace.
          length.textContent=' · '+t('characters')+' '+number(Array.from(text).length);
          const available=make('bdi',number(input.maxLength-input.value.length)+' / '+number(input.maxLength));available.dir='ltr';
          quota.replaceChildren(t('remainingSpace')+' ',available);
          quota.className=input.maxLength-input.value.length<100?'ps-near-limit':'';
        };
        input.addEventListener('input',updateDraft);updateDraft();
        form.append(field(strings[12],input,'edit'),quota,preview,send);
        if(userId)body.append(quickReplies(input,key));
        body.append(form);notify(status,sent?strings[17]:'','check');
        let previous=null,requestId;
        form.onsubmit=async e=>{
          e.preventDefault();if(send.disabled||!input.value.trim())return;
          const text=input.value.trim();if(text!==previous){requestId=crypto.randomUUID();previous=text;}
          send.disabled=true;input.readOnly=true;
          try{await request('support.reply',{caseId:id,requestId,text});if(current(key))await open(id,true,workspaceId,companyLabel);}
          catch{if(current(key)){send.disabled=false;input.readOnly=false;notify(status,strings[14]);}}
        };
      }catch{if(current(key)){unavailable();notify(status,strings[14]);body.append(button(strings[3],()=>open(id,false,workspaceId,companyLabel),'refresh'));}}
    }
    function refresh(){
      if(!visible()||busy)return;
      if(viewing()&&view==='error')return list();
      return refreshCount();
    }
    let deferred=false;
    const resume=()=>{
      if(deferred&&location.hash==='#support'){onTarget();return;}
      if(!checkedAt||Date.now()-checkedAt>=60000)refresh();
    };
    const retry=()=>{if(viewing())refresh();};
    const offline=()=>{
      ++countSeq;busy=0;pendingPage=null;unavailable();
      if(view==='list'){
        notify(status,strings[14]);
        if(!updateInbox){view='error';body.replaceChildren(button(strings[3],()=>list(),'refresh'));}
      }
    };
    const onTarget=()=>{
      if(location.hash!=='#support')return;
      deferred=!visible();
      if(deferred)return;
      if(view==='closed'||view==='error')list();
      else if(view==='list')refresh();
    };
    const onWorker=event=>{if(event.data?.type==='wow-platform-open-support'&&event.source?.scriptURL===new URL('./sw.js',location.href).href&&view!=='list'){if(routeLink&&location.hash!=='#support')location.hash='support';else list();}};
    window.addEventListener('hashchange',onTarget);navigator.serviceWorker?.addEventListener('message',onWorker);
    alertControl();if(location.hash==='#support')onTarget();else refreshCount();
    const timer=setInterval(refresh,60000);
    const observer=new MutationObserver(resume),root=container.closest('#content');
    if(root)observer.observe(root,{attributes:true,attributeFilter:['hidden','inert']});
    container.addEventListener('mark-section-refresh',retry);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('online',refresh);window.addEventListener('offline',offline);
    return {dispose(){
      alive=false;++serial;++countSeq;clearInterval(timer);observer.disconnect();clearAlertControl();
      delete container.dataset.sectionReading;
      container.removeEventListener('mark-section-refresh',retry);document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);
      window.removeEventListener('hashchange',onTarget);navigator.serviceWorker?.removeEventListener('message',onWorker);
      body.replaceChildren();panel.remove();if(!routeLink)toggle.remove();else badge.remove();
    }};
  }
  window.WFPlatformSupport=Object.freeze({mount});
})();
