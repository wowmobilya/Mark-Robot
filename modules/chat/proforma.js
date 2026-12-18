/* Team preparation only. Data and image URLs live for one authorized foreground view. */
(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const copy={
    title:'تجهيز البروفورما|Proforma preparation|Proforma hazırlığı|Préparation pro forma|Подготовка проформы',
    description:'مواعيد التحميل والكميات الجاهزة|Loading dates and ready quantities|Yükleme tarihleri ve hazır adetler|Dates de chargement et quantités prêtes|Даты погрузки и готовность',
    search:'بحث برقم البروفورما|Search by proforma number|Proforma numarası ara|Rechercher un numéro|Поиск по номеру',
    enlarge:'تكبير صورة الصنف|Enlarge item photo|Ürün fotoğrafını büyüt|Agrandir la photo|Увеличить фото',
    reduce:'تصغير الصورة|Collapse photo|Fotoğrafı küçült|Réduire la photo|Свернуть фото',
    late:'تجاوز موعد التحميل|Loading overdue|Yükleme gecikti|Chargement en retard|Погрузка просрочена',
    today:'التحميل اليوم|Loading today|Bugün yüklenecek|Chargement aujourd’hui|Погрузка сегодня',
    tomorrow:'التحميل غدًا|Loading tomorrow|Yarın yüklenecek|Chargement demain|Погрузка завтра',
    more:'عرض المزيد|Load more|Daha fazla|Afficher plus|Показать ещё',
    previous:'السابق|Previous|Önceki|Précédent|Назад',
    next:'التالي|Next|Sonraki|Suivant|Далее',
    needsReview:'يحتاج الطلب إلى مراجعة قبل التجهيز|Order needs review before preparation|Hazırlıktan önce sipariş incelenmeli|Commande à vérifier avant préparation|Проверьте заказ перед подготовкой',
    verify:'تعذّر التحقق. احتفظنا بإدخالك هنا. حدّث البيانات قبل الحفظ.|Could not verify. Your input is here. Refresh before saving.|Doğrulanamadı. Girdiğiniz değer korunuyor. Kaydetmeden yenileyin.|Vérification impossible. Votre saisie reste ici. Actualisez avant de valider.|Не удалось проверить данные. Ввод сохранён здесь. Обновите перед сохранением.',
    checkValue:'راجع الكمية المدخلة مع الكمية الحالية|Check your entry against the current quantity|Girdiğiniz adedi güncel adetle karşılaştırın|Comparez votre saisie avec la quantité actuelle|Сверьте введённое и текущее количество',
    unsaved:'لديك تغييرات لم تُحفظ.|You have unsaved changes.|Kaydedilmemiş değişiklikler var.|Modifications non enregistrées.|Есть несохранённые изменения.',
    stay:'متابعة التعديل|Keep editing|Düzenlemeye devam et|Continuer la modification|Продолжить изменение',
    back:'القائمة|Back to list|Listeye dön|Retour à la liste|К списку',
    refresh:'تحديث|Refresh|Yenile|Actualiser|Обновить',
    noOrders:'لا توجد بروفورما مطابقة|No matching proformas|Eşleşen proforma yok|Aucune pro forma trouvée|Нет подходящих проформ',
    date:'التحميل|Loading date|Yükleme|Chargement|Погрузка',
    items:'الأصناف|Items|Kalemler|Articles|Позиций',
    product:'الصنف|Item|Ürün|Article|Изделие',
    specs:'اللون والمقاس|Color and size|Renk ve ölçü|Couleur et taille|Цвет и размер',
    price:'سعر الوحدة|Unit price|Birim fiyat|Prix unitaire|Цена за единицу',
    total:'الإجمالي|Total|Toplam|Total|Итого',
    ready:'الجاهز|Ready|Hazır|Prêt|Готово',
    left:'المتبقي|Remaining|Kalan|Restant|Осталось',
    remaining:'غير المكتمل فقط|Unfinished only|Yalnızca eksikler|À terminer|Только незавершённые',
    done:'اكتمل التجهيز|All ready|Tümü hazır|Tout est prêt|Всё готово',
    actions:'التجهيز|Preparation|Hazırlık|Préparation|Подготовка',
    adjust:'تعديل|Adjust|Düzenle|Modifier|Изменить',
    reset:'تصفير|Reset|Sıfırla|Remise à zéro|Сбросить',
    complete:'إكمال|Complete|Tamamla|Terminer|Завершить',
    apply:'حفظ|Save|Kaydet|Enregistrer|Сохранить',
    cancel:'إلغاء|Cancel|İptal|Annuler|Отмена',
    decrease:'إنقاص قطعة|One less|Bir azalt|Retirer une pièce|Уменьшить на один',
    increase:'إضافة قطعة|One more|Bir artır|Ajouter une pièce|Добавить один',
    settings:'صلاحيات الفريق|Team access|Ekip erişimi|Accès équipe|Доступ команды',
    teamSearch:'بحث بالاسم|Find a team member|İsme göre ara|Rechercher un membre|Найти сотрудника',
    allowVisible:'إتاحة العرض للظاهرين|Allow viewing for shown members|Görünenlere görüntüleme izni ver|Autoriser les membres affichés à consulter|Дать доступ к просмотру выбранным',
    blockVisible:'سحب وصول الظاهرين|Remove access for shown members|Görünenlerin erişimini kaldır|Retirer l’accès aux membres affichés|Закрыть доступ выбранным',
    findLine:'ابحث بالصنف أو اللون أو المقاس|Search item, color or size|Ürün, renk veya ölçü ara|Chercher un article, une couleur ou une taille|Поиск по товару, цвету или размеру',
    noLines:'لا يوجد صنف مطابق|No matching items|Eşleşen ürün yok|Aucun article correspondant|Нет подходящих позиций',
    teamHint:'حدّد من يرى البروفورما. تعديل الكمية وعرض الأسعار يتطلبان صلاحية إضافية.|Choose who can view proformas. Editing quantities and seeing prices require separate access.|Proformaları kimin göreceğini seçin. Adet düzenleme ve fiyat görme ayrı izin gerektirir.|Choisissez qui voit les pro forma. La modification des quantités et les prix nécessitent des droits distincts.|Выберите, кто видит проформы. Изменение количества и просмотр цен требуют отдельных прав.',
    limit:'يمكن منح الصلاحية لـ 500 عضو كحد أقصى.|Choose up to 500 members.|En fazla 500 kişi seçin.|Sélectionnez 500 membres au maximum.|Выберите не более 500 сотрудников.',
    none:'لا يوجد أعضاء مطابقون|No matching team members|Eşleşen üye yok|Aucun membre trouvé|Участники не найдены',
    view:'عرض|View|Görüntüle|Consulter|Просмотр',
    edit:'تعديل الكمية|Edit quantity|Adet düzenle|Modifier la quantité|Менять количество',
    prices:'الأسعار|Prices|Fiyatlar|Prix|Цены',
    readOnly:'إيقاف التعديل للكل|Disable editing for all|Herkes için düzenlemeyi kapat|Bloquer toute modification|Запретить изменение всем',
    hidePrices:'إخفاء الأسعار عن الكل|Hide prices for all|Fiyatları herkesten gizle|Masquer tous les prix|Скрыть цены для всех',
    save:'حفظ الصلاحيات|Save access|İzinleri kaydet|Enregistrer les droits|Сохранить права',
    discard:'تجاهل التغييرات|Discard changes|Değişiklikleri geri al|Annuler les modifications|Отменить изменения',
    loading:'جارٍ التحميل…|Loading…|Yükleniyor…|Chargement…|Загрузка…',
    saving:'جارٍ الحفظ…|Saving…|Kaydediliyor…|Enregistrement…|Сохранение…',
    synced:'تم تحديث تجهيز الفريق|Team progress updated|Ekip durumu güncellendi|Préparation de l’équipe mise à jour|Готовность команды обновлена',
    review:'تغيّر تجهيز الطلب. راجع التحديث قبل الحفظ.|Order changed. Review it before saving.|Sipariş değişti. Kaydetmeden önce kontrol edin.|Commande modifiée. Vérifiez avant d’enregistrer.|Заказ изменился. Проверьте его перед сохранением.',
    saved:'تم الحفظ|Saved|Kaydedildi|Enregistré|Сохранено',
    conflict:'تغيّرت البيانات. حدّث الصفحة وراجعها قبل الحفظ.|Data changed. Refresh and review before saving.|Veriler değişti. Yenileyip kontrol edin.|Les données ont changé. Actualisez avant de modifier.|Данные изменились. Обновите и проверьте их.',
    denied:'لا تملك صلاحية العرض. راجع المالك.|Ask the owner for access.|Erişim için iş yeri sahibine başvurun.|Demandez l’accès au propriétaire.|Запросите доступ у владельца.',
    offline:'اتصل بالإنترنت لعرض البروفورما.|Connect to view proformas.|Proformaları görmek için bağlanın.|Connectez-vous pour voir les pro forma.|Для просмотра подключитесь к сети.',
    failed:'تعذّر التحقق من البيانات. حدّثها قبل المتابعة.|Unable to verify data. Refresh before continuing.|Veriler doğrulanamadı. Devam etmeden yenileyin.|Vérification impossible. Actualisez avant de poursuivre.|Не удалось проверить данные. Обновите страницу.'
  };
  const eligible=({api,active})=>{
    const s=api.getSession?.(),role=s?.currentAccount?.role||s?.role;
    return active()&&!api.isRevalidating?.()&&s?.authenticated===true&&!!s.workspaceId&&!!(s.userId||s.currentAccount?.id)&&
      !!role&&role!=='customer'&&api.can('chat.view')===true&&
      (role==='owner'||api.can('manufacturing.view')===true||api.can('invoices.view')===true);
  };
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const validId=id=>(typeof id==='string'&&id.trim()!=='')||Number.isSafeInteger(id);
  const validCounts=r=>integer(r?.qty)&&integer(r?.ready)&&r.ready<=r.qty;
  function item(context){
    if(!eligible(context))return false;
    const {api,panel,language,glyph}=context;
    const t=k=>copy[k].split('|')[languages.indexOf(language())]||copy[k].split('|')[1];
    return {id:'proforma',icon:'document',title:t('title'),description:t('description'),onSelect:open};
    function open(){
      if(!eligible(context))return;
      const {d,body}=panel().dialog(t('title'),'proforma');
      const page=d.closest('.wf-chat-settings-page'),scroll=d.closest('.wf-chat-settings-content');
      const owner=()=>{const s=api.getSession();return (s.currentAccount?.role||s.role)==='owner';};
      const identity=()=>{
        const s=api.getSession();
        return JSON.stringify([s?.workspaceId,s?.userId,s?.currentAccount?.id,s?.sessionVersion,s?.authGeneration,s?.currentAccount?.role,s?.role,
          api.can('invoices.view'),api.can('manufacturing.view'),api.can('manufacturing.edit')]);
      };
      const initial=identity(),life=new AbortController(),events={signal:life.signal};
      const current=()=>d.open&&d.isConnected&&!document.hidden&&eligible(context)&&identity()===initial;
      const sheet=el('section','wf-proforma'),toolbar=el('div','pf-toolbar'),status=el('div','pf-status'),main=el('div','pf-content');
      status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
      sheet.append(toolbar,status,main);body.append(sheet);
      sheet.lang=language();sheet.dir=language()==='ar'?'rtl':'ltr';
      const money=new Intl.NumberFormat(language(),{numberingSystem:'latn',style:'currency',currency:'USD'});
      const date=new Intl.DateTimeFormat(language(),{numberingSystem:'latn',dateStyle:'medium'});
      const stamp=new Intl.DateTimeFormat(language(),{numberingSystem:'latn',dateStyle:'short',timeStyle:'short'});
      const fmt=(v,time=false)=>{
        if(!v)return '—';
        const value=new Date(/^\d{4}-\d\d-\d\d$/.test(v)?v+'T00:00:00':v);
        return Number.isNaN(+value)?v:(time?stamp:date).format(value);
      };
      let view='list',query='',invoiceId,onlyRemaining=false,version=0,pending=false,writing=false,timer,editor,releasePhotos,operation;
      let restoreOrder=null,watchTimer,watchRead,lineQuery='',lineOffset=0,guardExit;
      const media=new Map();
      const focusVisible=target=>{
        if(!target?.isConnected)return;
        if(!root.WFChat?.needsFieldTap?.()||!target.matches('input,textarea'))target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      const transient=error=>{
        const status=Number(error?.status),code=error?.code||error?.message;
        if(status===403||status===401||['ACCESS_DENIED','SESSION_REVOKED','APP_ACCESS_DENIED','CONFLICT','INVALID_REQUEST'].includes(code))return false;
        return status>=500||[408,425,429].includes(status)||
          ['NETWORK','RATE_LIMITED','SERVICE_UNAVAILABLE','NETWORK_ERROR','NETWORK_TIMEOUT','TIMEOUT','FETCH_FAILED'].includes(code);
      };
      function dropMedia(key){
        const entry=media.get(key);
        if(entry){clearTimeout(entry.timer);URL.revokeObjectURL(entry.image);media.delete(key);}
      }
      function dropPhotos(){
        releasePhotos?.();releasePhotos=null;
        for(const key of media.keys())dropMedia(key);
      }
      function pauseEditor(error){
        if(!editor||!transient(error)||!current()||navigator.onLine===false)return false;
        // Preserve the typed value only in this live view. Never resubmit it automatically.
        dropPhotos();
        for(const slot of main.querySelectorAll('.pf-photo'))slot.replaceChildren();
        for(const cell of main.querySelectorAll('.pf-price'))cell.replaceChildren();
        editor.pause('verify');return true;
      }
      function stopWatching(){
        clearTimeout(watchTimer);watchRead?.abort();watchRead=null;
      }
      // Refresh only the order being viewed. Never replay a write, interrupt an
      // active quantity edit or continue reading after closing the private panel.
      function watchOrder(order){
        const token=version;
        watchTimer=setTimeout(async()=>{
          if(version!==token||view!=='detail'||pending)return;
          if(!current()||navigator.onLine===false){close();return;}
          const read=watchRead=new AbortController();
          try{
            const next=await context.request('detail',{invoiceId:order.id},{signal:read.signal});
            if(read.signal.aborted||version!==token)return;
            if(!current()||navigator.onLine===false||next?.id!==order.id){close();return;}
            const lostAccess=next.review===true||order.showPrices&&!next.showPrices||order.canEdit&&!next.canEdit;
            if(!lostAccess){
              if(JSON.stringify(order)===JSON.stringify(next)){watchOrder(order);return;}
              // An editor or zoom may defer rerendering, but cannot keep superseded photos.
              if(editor||main.querySelector('.pf-expanded')){
                const photos=new Map(next.lines.filter(r=>r.hasPhoto===true).map(r=>[r.key,r.mediaVersion]));
                if(order.lines.some(r=>r.hasPhoto&&(!photos.has(r.key)||photos.get(r.key)!==r.mediaVersion))){
                  dropPhotos();
                  for(const slot of main.querySelectorAll('.pf-photo')){
                    slot.parentElement.classList.remove('pf-expanded');slot.replaceChildren();
                  }
                }
              }
              if(editor){editor.pause('review');watchOrder(order);return;}
              if(main.querySelector('tr:not([hidden]) .pf-expanded')){
                message('review');watchOrder(order);return;
              }
            }
            const top=scroll?.scrollTop||0;
            const focus=main.contains(document.activeElement)?document.activeElement:null;
            const key=focus?.closest('tr')?.dataset.key,action=focus?.dataset.pfAction;
            const textFocus=focus?.name==='itemSearch';
            if(lostAccess)dropPhotos();
            renderOrder(next);if(!next.review)message('synced');
            if(scroll)scroll.scrollTop=top;
            if(focus){
              if(textFocus&&main.querySelector('[name=itemSearch]')){
                const search=main.querySelector('[name=itemSearch]');
                search.focus({preventScroll:true});search.setSelectionRange(focus.selectionStart,focus.selectionEnd);return;
              }
              const row=[...main.querySelectorAll('tr.pf-line')].find(r=>r.dataset.key===key&&!r.hidden);
              const target=[...row?.querySelectorAll('button')||[]].find(b=>b.dataset.pfAction===action);
              focusVisible(target||main.querySelector('[data-pf-action=remaining]')||toolbar.firstElementChild);
            }
          }catch(error){
            if(!read.signal.aborted&&version===token){
              if(!current()||navigator.onLine===false)close();
              else if(pauseEditor(error))watchOrder(order);
              else failed(error);
            }
          }finally{if(watchRead===read)watchRead=null;}
        },45000);
      }
      function button(key,run,icon,cls=''){
        const b=el('button',cls);b.type='button';b.dataset.pfAction=key;
        if(icon&&glyph)b.append(glyph(icon));
        b.append(el('span','',t(key)));
        b.onclick=()=>{if(!writing&&current()&&sheet.contains(b))run();};
        return b;
      }
      function field(label,name){
        const n=el('input');
        n.type='search';n.name=name;n.placeholder=t(label);n.setAttribute('aria-label',t(label));
        n.autocomplete='off';n.spellcheck=false;n.maxLength=100;
        return n;
      }
      function message(key){
        status.textContent=key?t(key):'';status.dataset.state=key;
      }
      function clear(){
        stopWatching();++version;operation?.abort();operation=null;clearTimeout(timer);dropPhotos();editor=null;guardExit=null;
        pending=false;writing=false;main.inert=false;toolbar.inert=false;
        main.replaceChildren();main.setAttribute('aria-busy','false');message('');
      }
      function close(){
        if(d.open)d.close();
      }
      function failed(error){
        clear();
        const code=error?.code||error?.message;
        const denied=error?.status===403||error?.status===401||['ACCESS_DENIED','APP_ACCESS_DENIED','SESSION_REVOKED'].includes(code);
        if(denied){query='';lineQuery='';invoiceId=null;restoreOrder=null;view='list';sheet.dataset.view=view;toolbar.replaceChildren();}
        message(denied?'denied':!navigator.onLine?'offline':['CONFLICT','INVALID_REQUEST'].includes(code)?'conflict':'failed');
        const refresh=toolbar.querySelector('[data-pf-action=refresh]')||button('refresh',reload,'retry');
        if(!refresh.isConnected)main.append(refresh);
        refresh.disabled=false;refresh.focus();
      }
      // Each response belongs to one foreground view. Never retry an uncertain write.
      async function request(op,payload,render){
        if(!current()){close();return;}
        if(navigator.onLine===false){failed();return;}
        stopWatching();const token=++version;
        operation?.abort();operation=new AbortController();
        pending=true;writing=op==='set'||op==='configure';
        if(writing){main.inert=true;toolbar.inert=true;}
        message(writing?'saving':'loading');main.setAttribute('aria-busy','true');
        try{
          const data=await context.request(op,payload,{signal:operation.signal});
          if(version!==token)return;
          operation=null;
          if(!current()||navigator.onLine===false){close();return;}
          pending=false;main.inert=false;toolbar.inert=false;
          main.setAttribute('aria-busy','false');
          message(writing?'saved':'');writing=false;
          render(data);
        }catch(error){
          if(token!==version)return;
          if(!current()||navigator.onLine===false){close();return;}
          if(op==='detail'&&pauseEditor(error)){
            pending=false;operation=null;main.setAttribute('aria-busy','false');
            editor.watch();return;
          }
          failed(error);
        }
      }
      function setView(name){
        const previous=view;
        clear();view=name;sheet.dataset.view=name;toolbar.replaceChildren();
        if(previous!==view)root.WFNavigationMotion?.reveal(main,name==='list'?-1:1);
        if(scroll)scroll.scrollTop=0;
        if(view!=='list')toolbar.append(button('back',leave,'back'));
        else if(owner())toolbar.append(button('settings',settings,'roomTeam'));
        toolbar.append(button('refresh',reload,'retry'));
        toolbar.firstElementChild.focus({preventScroll:true});
      }
      function reload(){
        if(writing)return;
        if(view==='detail'&&editor){
          if(pending)return;
          editor.pause('loading');
          request('detail',{invoiceId},next=>{
            const draft=editor?.snapshot();
            renderOrder(next,undefined,draft);
          });
        }else if(view==='detail')detail(invoiceId);
        else if(view==='settings')settings();
        else list();
      }
      function loadingDate(value,incomplete){
        const label=el('small','',t('date')+' · '+fmt(value));
        if(!incomplete||!/^\d{4}-\d\d-\d\d$/.test(value))return label;
        // Compare local calendar dates without assuming every day lasts 24 hours.
        const now=new Date(),day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
        const delta=(Date.parse(value)-day)/86400000;
        const hint=delta<0?'late':delta===0?'today':delta===1?'tomorrow':null;
        if(hint)label.append(el('strong','pf-deadline pf-'+hint,t(hint)));
        return label;
      }
      function metric(ready,qty){
        const box=el('span','pf-progress'),text=el('span','pf-count'),meter=el('progress');
        text.append(t('ready')+' ',el('bdi','',ready+' / '+qty));
        meter.max=Math.max(1,qty);meter.value=ready;meter.setAttribute('aria-label',t('ready'));
        box.append(text,meter);return box;
      }
      function list(){
        setView('list');invoiceId=null;onlyRemaining=false;lineQuery='';lineOffset=0;
        const search=field('search','query');search.value=query;toolbar.prepend(search);
        const seen=new Set(),grid=el('div','pf-orders');
        let offset=0,cursor;
        function load(append=false,start=0){
          clearTimeout(timer);
          if(!append){
            clear();offset=start;cursor=null;seen.clear();grid.replaceChildren();
            if(start)main.append(button('previous',()=>load(false,Math.max(0,start-25))));
            main.append(grid);
          }
          if(pending||view!=='list')return;
          const pageStart=offset;
          const payload={query:query.trim(),offset};
          if(cursor)payload.cursor=cursor;
          request('list',payload,data=>{
            if(!Array.isArray(data?.orders)||data.orders.some(r=>!validId(r?.id)||!validCounts(r)||!integer(r.lines)))throw Error();
            main.querySelector('[data-pf-action=more]')?.remove();
            if(!append&&start&&!data.orders.length){restoreOrder=null;load();return;}
            const next=data.nextCursor;
            cursor=validId(next?.id)&&typeof next.due==='string'?{id:next.id,due:next.due}:null;
            let first,restore;
            for(const order of data.orders){
              const {id,number,lines,loadDate,ready,qty}=order;
              if(seen.has(id))continue;
              seen.add(id);
              const row=el('button','pf-order');row.type='button';row.dataset.pfAction='order';
              const info=el('span','pf-group');
              info.append(el('bdi','pf-number',number),loadingDate(loadDate,ready<qty));
              if(glyph)row.append(glyph('document'));
              row.append(info,el('small','pf-items',t('items')+' '+lines));
              if(order.review===true){
                row.append(el('span','pf-review',t('needsReview')));
                row.setAttribute('aria-disabled','true');
              }else{
                row.append(metric(ready,qty));
                row.onclick=()=>{
                  if(!current()||!grid.isConnected)return;
                  restoreOrder={id,offset:pageStart,top:row.getBoundingClientRect().top};
                  detail(id);
                };
              }
              grid.append(row);first??=row;if(id===restoreOrder?.id)restore=row;
            }
            offset+=data.orders.length;
            if(!seen.size)message('noOrders');
            if(data.more&&data.orders.length)main.append(button('more',()=>load(true)));
            if(restore){
              if(scroll)scroll.scrollTop+=restore.getBoundingClientRect().top-restoreOrder.top;
              focusVisible(restore);
            }else if(append||restoreOrder||start)focusVisible(first);
            restoreOrder=null;
          });
        }
        search.oninput=()=>{
          query=search.value;restoreOrder=null;clear();message('loading');
          timer=setTimeout(()=>load(),250);
        };
        search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();load();}};
        load(false,restoreOrder?.offset||0);
      }
      // Limit image work to visible rows, and revoke every URL including late responses.
      function photos(order,visible){
        const queue=[],keys=new WeakMap(),controller=new AbortController();
        // Reuse a URL only within this foreground invoice and a trusted media version.
        const scope=[order.canEdit===true,order.showPrices===true].join('/');
        const versions=new Map();
        for(const line of visible){
          if(line.hasPhoto===true&&typeof line.mediaVersion==='string'&&/^[0-9a-f]{64}$/.test(line.mediaVersion))
            versions.set(line.key,line.mediaVersion);
        }
        for(const [key,entry] of media){
          if(entry.id!==order.id||entry.scope!==scope||!entry.version||entry.version!==versions.get(key)||entry.until<=Date.now())dropMedia(key);
        }
        let active=true,running=0;
        const observer=root.IntersectionObserver&&new IntersectionObserver(entries=>{
          for(const entry of entries)if(entry.isIntersecting){
            observer.unobserve(entry.target);queue.push(entry.target);
          }
          pump();
        },{root:scroll,rootMargin:'120px'});
        const dispose=()=>{
          active=false;controller.abort();observer?.disconnect();queue.length=0;
        };
        releasePhotos=dispose;
        async function fetchImage(slot){
          try{
            const key=keys.get(slot),cached=media.get(key);
            let image=cached?.image;
            if(!image||cached.until<=Date.now()){
              dropMedia(key);
              const payload={invoiceId:order.id,key};
              if(versions.has(key))payload.mediaVersion=versions.get(key);
              ({image}=await context.request('photo',payload,{signal:controller.signal}));
              if(typeof image!=='string'||!image.startsWith('blob:'))return;
              if(!active||!current()||!slot.isConnected){URL.revokeObjectURL(image);return;}
              media.set(key,{id:order.id,scope,image,version:versions.get(key),until:Date.now()+60000,
                timer:setTimeout(()=>dropMedia(key),60000)});
            }
            const img=el('img');img.alt='';img.decoding='async';img.draggable=false;
            img.onload=()=>{
              if(!active||!slot.isConnected||!current()||media.get(key)?.image!==image)return;
              const zoom=el('button','pf-zoom');
              zoom.type='button';zoom.append(img);
              function expand(on){
                zoom.setAttribute('aria-expanded',String(on));
                zoom.setAttribute('aria-label',t(on?'reduce':'enlarge')+' · '+slot.nextElementSibling.textContent);
                slot.parentElement.classList.toggle('pf-expanded',on);
              }
              zoom.onclick=()=>{if(active&&slot.isConnected&&current())expand(zoom.getAttribute('aria-expanded')!=='true');};
              zoom.onkeydown=e=>{
                if(e.key==='Escape'&&zoom.getAttribute('aria-expanded')==='true'){e.stopPropagation();expand(false);}
              };
              slot.replaceChildren(zoom);expand(false);
            };
            img.onerror=()=>{if(media.get(key)?.image===image)dropMedia(key);};
            img.src=image;
          }catch(error){
            if(active&&((error?.code||error?.message)==='ACCESS_DENIED'||error?.status===403||error?.status===401))close();
          }finally{running--;pump();}
        }
        function pump(){
          while(active&&running<3&&queue.length&&current()){
            const slot=queue.shift();
            if(slot.isConnected&&!slot.closest('[hidden]')){running++;fetchImage(slot);}
          }
        }
        return (slot,key)=>{
          keys.set(slot,key);
          if(observer)observer.observe(slot);
          else{queue.push(slot);queueMicrotask(pump);}
        };
      }
      function detail(id){
        setView('detail');invoiceId=id;
        request('detail',{invoiceId:id},data=>renderOrder(data));
      }
      function renderOrder(order,updatedKey,draft){
        const lines=order?.lines;
        if(!validId(order?.id)||order.id!==invoiceId||!Array.isArray(lines)||
          lines.some(r=>!validCounts(r)||!integer(r.revision)||typeof r.key!=='string'||!r.key)||
          new Set(lines.map(r=>r.key)).size!==lines.length)throw Error();
        if(order.review===true){
          clear();message('needsReview');focusVisible(toolbar.firstElementChild);return;
        }
        const qty=lines.reduce((n,r)=>n+r.qty,0),ready=lines.reduce((n,r)=>n+r.ready,0);
        const showPrices=order.showPrices===true&&(owner()||api.can('invoices.view')===true);
        const editable=order.canEdit===true&&(owner()||(api.can('manufacturing.view')&&api.can('manufacturing.edit')));
        const previousTop=scroll?.scrollTop||0;
        if(draft&&!editable)dropPhotos();
        releasePhotos?.();releasePhotos=null;editor=null;main.replaceChildren();
        const intro=el('div','pf-summary'),info=el('div','pf-group');
        info.append(el('bdi','pf-number',order.number),loadingDate(order.loadDate,ready<qty));
        const filter=button('remaining',()=>{
          onlyRemaining=!onlyRemaining;lineOffset=0;displayRows();filter.focus({preventScroll:true});
        });
        intro.append(info,metric(ready,qty),el('strong','pf-left',t('left')+' '+(qty-ready)),filter);
        const table=el('table','pf-lines'),head=table.createTHead().insertRow(),tbody=table.createTBody();
        table.setAttribute('aria-label',t('items')+' · '+order.number);
        for(const key of ['product','specs',...(showPrices?['price']:[]),'ready',...(editable?['actions']:[])]){
          const th=el('th','',t(key));th.scope='col';head.append(th);
        }
        const empty=el('p','pf-empty',lines.length?t('done'):t('noOrders'));
        main.append(intro);
        root.WFChatPrepAssistant?.mount({
          host:main,order:{lines:lines.map(({key,name,ready,qty})=>({key,name,ready,qty}))},
          lang:language(),glyph,reveal:revealLine
        });
        const lineSearch=field('findLine','itemSearch');
        if(lines.length>3||lineQuery){
          lineSearch.value=lineQuery;
          lineSearch.addEventListener('input',()=>{lineQuery=lineSearch.value;lineOffset=0;displayRows();});
          main.append(lineSearch);
        }
        const pageSize=40,pager=el('div','pf-pager'),range=el('bdi');
        const previous=button('previous',()=>turn(-1)),next=button('next',()=>turn(1));
        pager.append(previous,range,next);main.append(table,empty,pager);
        const controls=[],searchLabels=new Map();
        let resume,mountedRows;
        function addLine(line,photo){
          const tr=tbody.insertRow();tr.className='pf-line';tr.dataset.key=line.key;
          const product=tr.insertCell(),item=el('div','pf-product'),slot=el('span','pf-photo');
          if(glyph)slot.append(glyph('gallery'));
          if(line.hasPhoto===true)photo(slot,line.key);
          item.append(slot,el('bdi','',line.name));product.append(item);
          const specs=tr.insertCell();specs.className='pf-specs';
          const dimensions=el('bdi','',line.dimensions||'—');
          if(/^[\d٠-٩]/.test(line.dimensions))dimensions.dir='ltr';
          specs.append(el('bdi','',line.color||'—'),dimensions);
          if(showPrices){
            const prices=tr.insertCell();prices.className='pf-price';
            for(const [label,value] of [['price',line.priceUSD],['total',line.totalUSD]]){
              const entry=el('span','',t(label)+' ');
              const amount=el('bdi','',Number.isFinite(value)?money.format(value):'—');
              amount.dir='ltr';entry.append(amount);prices.append(entry);
            }
          }
          const counts=tr.insertCell();counts.className='pf-ready';
          counts.append(metric(line.ready,line.qty));
          if(line.by||line.at){
            const history=el('small');
            history.append(el('bdi','',line.by||''),line.at?' · '+fmt(line.at,true):'');counts.append(history);
          }
          if(!editable||!line.qty){if(editable)tr.insertCell();return;}
          const actions=tr.insertCell(),buttons=el('div','pf-actions');
          const adjust=button('adjust',startEditor),complete=button('complete',()=>commit(line.qty),'sent','pf-primary');
          const reset=button('reset',()=>commit(0));
          buttons.append(adjust,line.ready===line.qty?reset:complete);
          for(const b of buttons.children){
            b.setAttribute('aria-label',t(b.dataset.pfAction)+' · '+line.name);
            controls.push(b);
          }
          actions.append(buttons);
          if(line.key===draft?.key)resume=()=>startEditor(draft);
          function commit(value){
            if(editor?.paused||pending||!integer(value)||value>line.qty||value===line.ready||!current()||!tr.isConnected)return;
            request('set',{invoiceId:order.id,key:line.key,revision:line.revision,ready:value},data=>renderOrder(data,line.key));
          }
          function startEditor(restored){
            if(editor||pending)return;
            const box=el('div','pf-editor'),row=el('div','pf-stepper'),input=el('input');
            input.name='ready';input.type='number';input.inputMode='numeric';
            input.min='0';input.step='1';input.max=String(line.qty);input.value=restored?.value??String(line.ready);input.required=true;
            input.setAttribute('aria-label',t('ready')+' · '+line.name);
            const save=button('apply',()=>commit(input.valueAsNumber),null,'pf-primary');
            const minus=button('decrease',()=>step(-1)),plus=button('increase',()=>step(1));
            for(const [b,sign] of [[minus,'−'],[plus,'+']]){
              b.setAttribute('aria-label',b.textContent);b.textContent=sign;
            }
            const note=el('p','pf-note'),retry=button('refresh',reload,'retry');
            note.setAttribute('role','status');retry.dataset.pfAction='verify';note.hidden=retry.hidden=true;
            const zero=button('reset',()=>commit(0));
            function sync(){
              const n=input.valueAsNumber,valid=input.validity.valid&&integer(n)&&n<=line.qty;
              save.disabled=editor.paused||!valid||n===line.ready;
              zero.disabled=editor.paused;
              minus.disabled=!valid||n<=0;plus.disabled=!valid||n>=line.qty;
            }
            function step(delta){input.value=String(input.valueAsNumber+delta);sync();}
            input.oninput=sync;
            input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!save.disabled)save.click();}};
            function cancel(){
              const stale=editor.paused;
              editor=null;box.replaceWith(buttons);message('');
              if(stale){detail(order.id);return;}
              for(const b of controls)b.disabled=false;
              lineSearch.disabled=false;filter.disabled=false;pager.inert=false;
              for(const b of main.querySelectorAll('.pf-guide button'))b.disabled=false;
              focusVisible(adjust);
            }
            const discard=button('cancel',cancel);
            function explain(key){
              note.hidden=false;note.textContent=t(key);message(key);
            }
            editor={
              paused:false,snapshot:()=>({key:line.key,value:input.value}),
              watch:()=>watchOrder(order),
              pause(key){
                editor.paused=true;explain(key);sync();
                retry.hidden=key==='loading';discard.disabled=key==='loading';
              },
              leave(){
                if(input.value===String(line.ready)){cancel();return;}
                if(!editor.paused)explain('unsaved');
                discard.textContent=t('discard');focusVisible(discard);
              }
            };
            lineSearch.disabled=true;filter.disabled=true;pager.inert=true;
            for(const b of controls)b.disabled=true;
            for(const b of main.querySelectorAll('.pf-guide button'))b.disabled=true;
            row.append(minus,input,plus);box.append(note,row,save,discard,retry);
            if(line.ready>0)box.append(zero);
            buttons.replaceWith(box);sync();
            if(restored)explain('checkValue');
            focusVisible(input);if(!root.WFChat?.needsFieldTap?.())input.select();
          }
        }
        const normalize=value=>value.toLocaleLowerCase(language()).normalize('NFKD')
          .replace(/[\u064b-\u065f\u0640]/g,'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
        function revealLine(key){
          if(!current()||pending||editor||!table.isConnected||!lines.some(line=>line.key===key))return;
          lineQuery='';lineSearch.value='';onlyRemaining=false;
          const row=displayRows(key);
          if(row){row.tabIndex=-1;focusVisible(row);}
        }
        function turn(delta){
          if(editor)return;
          lineOffset+=delta*pageSize;displayRows();
          const first=tbody.rows[0];
          if(first){first.tabIndex=-1;focusVisible(first);}
        }
        function displayRows(anchor){
          const terms=normalize(lineQuery.trim()).split(/\s+/).filter(Boolean);
          const matches=lines.filter(line=>{
            if(onlyRemaining&&line.ready===line.qty)return false;
            if(!terms.length)return true;
            if(!searchLabels.has(line.key))searchLabels.set(line.key,normalize([line.name,line.color,line.dimensions].join(' ')));
            return terms.every(word=>searchLabels.get(line.key).includes(word));
          });
          filter.setAttribute('aria-pressed',String(onlyRemaining));
          empty.textContent=t(terms.length?'noLines':lines.length?'done':'noOrders');
          table.hidden=!matches.length;empty.hidden=!!matches.length;
          // Keep only one page of rows, editors and photo observers in the DOM.
          // Filtering also removes any expanded photo that would block a subsequent refresh.
          let targetIndex=matches.findIndex(line=>line.key===anchor);
          if(anchor&&targetIndex<0&&matches.length){
            const oldIndex=lines.findIndex(line=>line.key===anchor);
            const possible=new Set(matches);
            const nextLine=lines.find((line,index)=>index>oldIndex&&possible.has(line));
            targetIndex=nextLine?matches.indexOf(nextLine):matches.length-1;
          }
          const count=matches.length;
          lineOffset=Math.floor(Math.max(0,Math.min(targetIndex>=0?targetIndex:lineOffset,count-1))/pageSize)*pageSize;
          pager.hidden=count<=pageSize;
          previous.disabled=lineOffset===0;next.disabled=lineOffset+pageSize>=count;
          range.textContent=(lineOffset+1)+'–'+Math.min(lineOffset+pageSize,count)+' / '+count;
          const visible=matches.slice(lineOffset,lineOffset+pageSize);
          if(!mountedRows||mountedRows.length!==visible.length||visible.some((line,i)=>line!==mountedRows[i])){
            releasePhotos?.();controls.length=0;tbody.replaceChildren();
            const photo=photos(order,visible);
            for(const line of visible)addLine(line,photo);
            mountedRows=visible;
          }
          return tbody.rows[targetIndex-lineOffset];
        }
        if(draft&&editable&&lines.some(line=>line.key===draft.key&&line.ready===line.qty))onlyRemaining=false;
        const anchor=displayRows(draft?.key||updatedKey);watchOrder(order);
        if(draft&&resume)resume();
        else if(draft||updatedKey){
          if(draft)message('review');
          if(scroll)scroll.scrollTop=previousTop;
          focusVisible(anchor?.querySelector('[data-pf-action=adjust]')||filter);
        }
      }
      function settings(){
        if(!owner()){close();return;}
        setView('settings');request('settings',{},renderPeople);
      }
      function renderPeople(data){
        const people=data?.people;
        if(!owner()||!integer(data?.revision)||!Array.isArray(people)||
          people.some(p=>!p?.id||typeof p.name!=='string'||['view','edit','prices','canEdit','canPrice'].some(k=>typeof p[k]!=='boolean'))||
          new Set(people.map(p=>p.id)).size!==people.length)throw Error();
        const search=field('teamSearch','teamSearch'),count=el('strong','pf-total'),group=el('div','pf-roster');
        const hide=button('hidePrices',()=>disableAll('prices')),readonly=button('readOnly',()=>disableAll('edit'));
        const quick=el('div','pf-quick'),footer=el('div','pf-footer'),empty=el('p','pf-empty',t('none'));
        let leaving=false;
        const prompt=el('p','pf-note',t('unsaved'));
        prompt.setAttribute('role','status');
        const stay=button('stay',()=>{leaving=false;update();focusVisible(search);});
        const save=button('save',saveChanges,null,'pf-primary'),discard=button('discard',()=>{
          if(leaving){list();return;}
          message('');renderPeople(data);focusVisible(main.querySelector('input'));
        });
        const allow=button('allowVisible',()=>visibleAccess(true)),block=button('blockVisible',()=>visibleAccess(false));
        function visibleAccess(enabled){
          for(const r of rows)if(!r.row.hidden)r.view.checked=enabled;
          update();
        }
        quick.append(search,allow,block,hide,readonly);footer.append(prompt,count,stay,discard,save);
        main.replaceChildren(el('p','pf-hint',t('teamHint')),quick,group,empty,footer);
        const rows=people.map(person=>{
          const row=el('div','pf-person'),name=el('bdi','',person.name),fields={};
          row.setAttribute('role','group');row.setAttribute('aria-label',person.name);row.append(name);
          for(const key of ['view','edit','prices']){
            const label=el('label'),input=el('input');
            input.type='checkbox';input.name=key;input.checked=person[key];
            fields[key]=input;label.append(input,el('span','',t(key)));row.append(label);input.onchange=update;
          }
          group.append(row);
          return {person,row,...fields};
        });
        const grants=()=>rows.filter(r=>r.view.checked).map(r=>({id:r.person.id,edit:r.edit.checked,prices:r.prices.checked}));
        function filter(){
          const term=search.value.trim().toLocaleLowerCase(language());
          for(const r of rows)r.row.hidden=!r.person.name.toLocaleLowerCase(language()).includes(term);
          empty.hidden=rows.some(r=>!r.row.hidden);update();
        }
        function disableAll(key){for(const r of rows)r[key].checked=false;update();}
        function update(){
          let dirty=false;
          for(const r of rows){
            r.edit.disabled=!r.view.checked||!r.person.canEdit;
            r.prices.disabled=!r.view.checked||!r.person.canPrice;
            if(r.edit.disabled)r.edit.checked=false;
            if(r.prices.disabled)r.prices.checked=false;
            if(['view','edit','prices'].some(k=>r[k].checked!==r.person[k]))dirty=true;
          }
          allow.disabled=!rows.some(r=>!r.row.hidden&&!r.view.checked);
          block.disabled=!rows.some(r=>!r.row.hidden&&r.view.checked);
          const selected=rows.filter(r=>r.view.checked).length;
          count.textContent=t('view')+' '+selected+' / '+rows.length;
          hide.disabled=!rows.some(r=>r.prices.checked);readonly.disabled=!rows.some(r=>r.edit.checked);
          if(!dirty)leaving=false;
          prompt.hidden=stay.hidden=!leaving;
          guardExit=dirty?()=>{leaving=true;update();focusVisible(stay);}:null;
          save.disabled=!dirty||selected>500;discard.hidden=!dirty;
          if(dirty||status.dataset.state==='limit')message(selected>500?'limit':'');
          toolbar.querySelector('[data-pf-action=refresh]').disabled=dirty;
        }
        function saveChanges(){
          if(!pending&&owner()&&!save.disabled)request('configure',{revision:data.revision,grants:grants()},next=>{
            if(leaving&&integer(next?.revision)&&next.revision>data.revision&&Array.isArray(next.people)){
              list();return;
            }
            renderPeople(next);
          });
        }
        search.oninput=filter;filter();
        if(status.dataset.state==='saved'){
          if(scroll)scroll.scrollTop=0;
          (root.WFChat?.needsFieldTap?.()?toolbar.firstElementChild:search)?.focus({preventScroll:true});
        }
      }
      context.signal?.addEventListener('abort',close,events);
      function leave(){
        if(!current()){close();return;}
        if(writing)return;
        if(guardExit)guardExit();
        else if(editor)editor.leave();
        else list();
      }
      function back(e){
        if(view==='list')return;
        e.preventDefault();e.stopImmediatePropagation();
        leave();
      }
      page?.querySelector('.wf-chat-settings-back')?.addEventListener('click',back,{...events,capture:true});
      page?.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!e.target.closest?.('.pf-zoom[aria-expanded=true]'))back(e);},{...events,capture:true});
      for(const name of ['wf-account-access-change','offline','pagehide'])root.addEventListener(name,close,events);
      root.addEventListener('wf-cloud-session-change',()=>{if(!current())close();},events);
      document.addEventListener('visibilitychange',()=>{if(document.hidden)close();},events);
      const languageObserver=new MutationObserver(()=>{if(sheet.lang!==language())close();});
      languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      d.addEventListener('close',()=>{
        life.abort();languageObserver.disconnect();clear();toolbar.replaceChildren();sheet.remove();query='';lineQuery='';invoiceId=null;restoreOrder=null;
      },{once:true});
      list();
    }
  }
  root.WFChatProforma=Object.freeze({item});
})(window);
