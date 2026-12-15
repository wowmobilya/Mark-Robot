/* The founder dashboard projects the existing authenticated directory, notices
   and health check. It never fetches company business records or retains counts. */
(() => {
  'use strict';
  const labels={
    welcome:['ملخّص الإدارة','Admin overview','Yönetim özeti','Résumé de gestion','Обзор управления'],
    metrics:['حالة الشركات والطلبات','Companies and requests','Şirketler ve talepler','Sociétés et demandes','Компании и запросы'],
    apps:['تطبيقات الشركة','Company apps','Şirket uygulamaları','Applications','Приложения'],
    follow:['تحتاج متابعة','Needs attention','Takip gerekli','À suivre','Требуют внимания'],
    directory:['دليل الشركات','Company directory','Şirketler','Sociétés','Компании'],
    resources:['أدوات الإدارة','Admin tools','Yönetim araçları','Outils de gestion','Инструменты'],
    robot:['تقارير الخادم','Server reports','Sunucu raporları','Rapports serveur','Отчёты сервера'],
    analytics:['الاستهلاك والتحليلات','Usage and analytics','Kullanım ve analiz','Utilisation et analyse','Расход и аналитика'],
    program:['القرآن والدروس','Quran and lessons','Kur’an ve dersler','Coran et leçons','Коран и уроки'],
    edit:['تعديل الرئيسية','Edit home','Ana sayfayı düzenle','Modifier l’accueil','Изменить главную'],
    save:['حفظ الترتيب','Save layout','Düzeni kaydet','Enregistrer','Сохранить'],
    reset:['الترتيب الأصلي','Reset layout','Varsayılan düzen','Réinitialiser','Исходный вид'],
    cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
    earlier:['تقديم البطاقة','Move earlier','Öne taşı','Avancer','Переместить выше'],
    later:['تأخير البطاقة','Move later','Sona taşı','Reculer','Переместить ниже'],
    wide:['عرض كامل','Full width','Tam genişlik','Pleine largeur','На всю ширину'],
    normal:['عادي','Standard','Standart','Standard','Обычная'],
    editHint:['اسحب المقبض أو استخدم الأسهم. يظهر فرق العرض على الشاشات الكبيرة.','Drag the handle or use the arrows. Width applies on larger screens.','Tutamacı sürükleyin veya okları kullanın. Genişlik büyük ekranlarda geçerlidir.','Glissez la poignée ou utilisez les flèches. La largeur dépend de l’écran.','Тяните за маркер или используйте стрелки. Ширина зависит от экрана.'],
    profile:['تخطيط الرئيسية','Home layout','Ana sayfa düzeni','Disposition d’accueil','Макет главной'],
    daily:['يومي','Daily','Günlük','Quotidien','Ежедневный'],
    monitor:['مراقبة','Monitoring','İzleme','Suivi','Мониторинг'],
    cards:['البطاقات','Cards','Kartlar','Cartes','Карточки'],
    carousel:['الملخّص المتحرّك','Slideshow','Slaytlar','Diaporama','Слайды'],
    auto:['بدء التبديل تلقائيًا','Start automatically','Otomatik başlat','Démarrage automatique','Автозапуск'],
    dwell:['مدة عرض كل شريحة','Time per slide','Slayt süresi','Durée par diapositive','Время показа слайда'],
    include:['شرائح الملخّص','Included slides','Gösterilen slaytlar','Diapositives affichées','Выбранные слайды'],
    fallback:['عند غياب الشرائح المختارة يظهر إجمالي الشركات. يمنع تقليل الحركة التشغيل التلقائي.','Company totals appear when selected slides are unavailable. Reduced motion prevents autoplay.','Seçili slaytlar yoksa toplam şirket sayısı görünür. Azaltılmış hareket otomatik oynatmayı durdurur.','En l’absence de diapositives, le total des sociétés apparaît. Le mode mouvement réduit désactive le démarrage automatique.','Если слайды недоступны, виден итог по компаниям. При уменьшении движения автозапуск отключён.'],
    oneSlide:['اختر شريحة واحدة على الأقل.','Choose at least one slide.','En az bir slayt seçin.','Choisissez au moins une diapositive.','Выберите хотя бы один слайд.'],
    undo:['تراجع عن آخر حفظ','Undo last save','Son kaydı geri al','Annuler la dernière sauvegarde','Отменить сохранение'],
    undone:['استُعيد الترتيب السابق','Previous layout restored','Önceki düzen geri yüklendi','Disposition précédente rétablie','Предыдущий макет восстановлен'],
    move:['اسحب لترتيب البطاقة','Drag to reorder','Sıralamak için sürükleyin','Glisser pour déplacer','Перетащить'],
    preset:['معاينة تخطيط','Preview a layout','Düzeni önizle','Aperçu du modèle','Предпросмотр макета'],
    custom:['ترتيبي الحالي','Current layout','Mevcut düzen','Disposition actuelle','Мой макет'],
    service:['خدمة العملاء','Customer care','Müşteri hizmetleri','Service client','Служба поддержки'],
    operations:['متابعة الخادم','Server operations','Sunucu izleme','Suivi du serveur','Работа сервера'],
    subscriptions:['إدارة الاشتراكات','Subscriptions','Abonelikler','Abonnements','Подписки'],
    preview:['معاينة قبل الحفظ','Preview before saving','Kaydetmeden önce önizleyin','Aperçu avant enregistrement','Просмотр до сохранения'],
    error:['تعذّر حفظ الترتيب على هذا الجهاز.','Could not save on this device.','Bu cihaza kaydedilemedi.','Échec de la sauvegarde locale.','Не удалось сохранить на устройстве.'],
    empty:['اختر بطاقاتك من «تعديل الرئيسية».','Choose cards from Edit home.','Ana sayfa kartlarınızı seçin.','Choisissez vos cartes.','Выберите карточки.'],
    owners:['طلبات التفعيل','Activation requests','Etkinleştirme talepleri','Demandes d’activation','Запросы активации'],
    support:['دعم غير مقروء','Unread support cases','Okunmamış destek','Support non lu','Непрочитанные'],
    open:['عرض التفاصيل','View details','Ayrıntıları gör','Voir les détails','Подробнее'],
    show:['عرض الشركات','View companies','Şirketleri gör','Voir les sociétés','Открыть компании'],
    page:['الشركات في هذه الصفحة','Companies on this page','Bu sayfadaki şirketler','Sociétés sur cette page','Компании на странице'],
    accounts:['حسابات الصفحة','Accounts on this page','Sayfadaki hesaplar','Comptes sur la page','Аккаунты на странице'],
    all:['إجمالي الشركات','Total companies','Toplam şirket','Total des sociétés','Всего компаний'],
    unavailable:['تعذّر التحقق','Not verified','Doğrulanamadı','Non vérifié','Не проверено'],
    server:['حالة الخادم','Server status','Sunucu durumu','État du serveur','Статус сервера'],
    refresh:['تحديث الخادم','Refresh server','Sunucuyu yenile','Actualiser le serveur','Обновить статус'],
    inbox:['فتح الدعم','Open support','Desteği aç','Ouvrir le support','Открыть поддержку'],
    review:['مراجعة الطلبات','Review requests','Talepleri incele','Voir les demandes','К запросам'],
    backTop:['العودة إلى أعلى الرئيسية','Back to the top of Home','Ana sayfanın başına dön','Haut de l’accueil','К началу главной страницы'],
    greeting:['أهلًا','Welcome','Merhaba','Bienvenue','Добро пожаловать'],
    play:['تشغيل التبديل','Play slides','Oynat','Lecture','Запустить'],
    pause:['إيقاف التبديل','Pause slides','Duraklat','Pause','Пауза'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    prior:['السابق','Previous','Önceki','Précédent','Назад'],
    detail:['ملخّص البطاقة','Card summary','Kart özeti','Résumé de la carte','Сводка'],
    saved:['حُفظ ترتيب البطاقات على الجهاز','Layout saved on this device','Düzen cihaza kaydedildi','Disposition enregistrée sur cet appareil','Макет сохранён на устройстве']
  };
  const node=(tag,cls,txt)=>{
    const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;
    if(tag==='button')n.type='button';return n;
  };
  const cardArt={welcome:'home',metrics:'chart',apps:'apps',follow:'bell',directory:'companies',
    resources:'tools',robot:'server',analytics:'chart',program:'heart'};
  const slideArt={follow:'warning',owners:'key',support:'support',server:'server',all:'companies'};
  const actionArt={follow:'eye',owners:'shield',support:'chat',server:'refresh',all:'list'};
  const meterArt={active:'check',suspended:'lock',expired:'stop',soon:'clock',owners:'key',support:'support'};
  function mark(n,key){
    if(n&&key)window.WFAdminEmoji?.mark(n,key);
    return n;
  }
  function icon(key,art=key){
    const span=node('span','sh-icon');span.setAttribute('aria-hidden','true');
    span.innerHTML=window.WFMarkSectionIcons?.svg(key)||window.WFMarkSectionIcons?.svg('settings')||'';
    if(art)window.WFAdminEmoji?.art(span,art);
    return span;
  }
  const control=(label,cls,run,glyph,art)=>{
    const b=node('button',cls,label);if(glyph)b.prepend(icon(glyph,art));b.onclick=run;return b;
  };
  function glyphButton(label,cls,symbol,run){
    const b=control(symbol,cls,run);b.setAttribute('aria-label',label);b.title=label;return b;
  }
  const slideKeys=['follow','owners','support','server','all'],intervals=[5000,9500,15000,25000];
  function settings(raw){
    const slides=slideKeys.filter(k=>Array.isArray(raw?.slides)&&raw.slides.includes(k));
    return {auto:raw?.auto!==false,delay:intervals.includes(raw?.delay)?raw.delay:9500,slides:slides.length?slides:[...slideKeys]};
  }
  function homeProfiles(keys,userId){
    const root='wf.platform.home.',activeKey=root+'active.v1.'+userId;
    const daily=root+'v1.'+userId,monitor=root+'monitor.v1.'+userId;
    const api=window.WFCreateHomeLayout(keys,daily,['robot','analytics','program']);
    function preset(name){
      const order={
        service:['metrics','follow','resources','directory','apps','welcome'],
        subscriptions:['follow','metrics','directory','apps','welcome','resources'],
        operations:['welcome','metrics','robot','analytics','resources','apps']
      }[name];
      if(!order)return api.defaults();
      return api.normalize({order,hidden:keys.filter(k=>!order.includes(k))});
    }
    let storage;
    try{storage=window.localStorage;}catch{}
    function read(key){
      try{return JSON.parse(storage?.getItem(key)??'null');}catch{return null;}
    }
    let profile=read(activeKey)==='monitor'?'monitor':'daily';
    const layoutKey=()=>profile==='daily'?daily:monitor;
    const optionsKey=()=>root+profile+'.options.v1.'+userId;
    function snapshot(){
      const raw=read(layoutKey()),extras=read(optionsKey());
      const layout=raw?.version===1?api.normalize(raw):preset(profile==='monitor'?'operations':'');
      const previous=extras?.previous;
      return {layout,options:settings(extras),previous:previous?.layout?.version===1?
        {layout:api.normalize(previous.layout),options:settings(previous.options)}:null};
    }
    let state=snapshot();
    function persist(layout,options,previous){
      // The existing daily layout key remains readable by older versions. Roll
      // back the settings write if the companion layout write runs out of space.
      const old=storage.getItem(optionsKey());
      storage.setItem(optionsKey(),JSON.stringify({...options,previous}));
      try{storage.setItem(layoutKey(),JSON.stringify(layout));}
      catch(e){
        if(old===null)storage.removeItem(optionsKey());else storage.setItem(optionsKey(),old);
        throw e;
      }
      state={layout,options,previous};
    }
    return {
      preset,defaults:api.defaults,
      get profile(){return profile;},get options(){return state.options;},get canUndo(){return !!state.previous;},
      get:()=>({layout:api.normalize(state.layout),options:settings(state.options)}),
      switchTo(name){
        if(name!=='daily'&&name!=='monitor')return;
        storage.setItem(activeKey,JSON.stringify(name));profile=name;state=snapshot();
      },
      save(layout,options){
        const next={layout:api.normalize(layout),options:settings(options)};
        const current={layout:state.layout,options:state.options};
        if(JSON.stringify(current)!==JSON.stringify(next))persist(next.layout,next.options,current);
      },
      undo(){if(state.previous)persist(state.previous.layout,state.previous.options,null);},
      setAuto(auto){
        const options={...state.options,auto};
        storage.setItem(optionsKey(),JSON.stringify({...options,previous:state.previous}));state.options=options;
      }
    };
  }
  // Pointer capture keeps the row movable outside its handle. Only the grip
  // disables touch scrolling. On cancellation no pending move is committed.
  function dragRows(list,move){
    let drag,frame;
    function point(){
      if(!drag)return;
      if(!list.isConnected||!list.closest('dialog[open]'))return clear();
      const {top,bottom}=list.getBoundingClientRect();
      const by=drag.y<top+28?-8:drag.y>bottom-28?8:0;
      if(by)list.scrollTop+=by;
      const targets=[...list.children];
      const index=targets.findIndex(row=>row.getBoundingClientRect().bottom>=drag.y);
      drag.target=index<0?targets.length-1:index;
      for(const [i,row] of targets.entries())row.classList.toggle('sh-drop',i===drag.target&&i!==drag.start);
      if(by)frame=requestAnimationFrame(point);
    }
    function clear(){
      cancelAnimationFrame(frame);drag=null;
      for(const row of list.children)row.classList.remove('sh-moving','sh-drop');
    }
    list.onpointerdown=e=>{
      const grip=e.target.closest('.sh-grip');
      if(!grip||!e.isPrimary||e.button!==0||drag)return;
      const row=grip.closest('.sh-row'),start=[...list.children].indexOf(row);
      list.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start,target:start,y:e.clientY};
      row.classList.add('sh-moving');e.preventDefault();
    };
    list.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      drag.y=e.clientY;cancelAnimationFrame(frame);point();
    };
    list.onpointerup=e=>{
      if(e.pointerId!==drag?.id)return;
      const {start,target}=drag;clear();
      if(start!==target)move(start,target,'sh-grip');
    };
    list.onpointercancel=list.onlostpointercapture=e=>{if(e.pointerId===drag?.id)clear();};
    return clear;
  }
  function customize({home,button,model,t,status,refresh,language}){
    const dialog=node('dialog','ac-dialog sh-customize'),heading=node('h3');
    const tabs=node('div','sh-tabs'),cards=node('div','sh-cards-pane'),carousel=node('div','sh-slide-pane');
    const body=node('div','sh-panes'),footer=node('div','sh-footer');
    const list=node('div','sh-list'),note=node('p','sh-note',t('editHint')),actions=node('div','ac-buttons');
    const message=node('p','sh-error');message.setAttribute('role','alert');
    mark(heading,'edit');mark(message,'warning');
    dialog.setAttribute('aria-label',t('edit'));dialog.append(heading,tabs,body,footer);home.append(dialog);
    body.append(cards,carousel);footer.append(message,actions);
    const switchPane=slides=>{
      cards.hidden=slides;carousel.hidden=!slides;
      showCards.setAttribute('aria-pressed',String(!slides));showSlides.setAttribute('aria-pressed',String(slides));
    };
    const showCards=control(t('cards'),'sh-tab',()=>switchPane(false));
    const showSlides=control(t('carousel'),'sh-tab',()=>switchPane(true));
    tabs.append(mark(showCards,'apps'),mark(showSlides,'play'));
    const choices=node('label','sh-field'),picker=node('select','sh-preset');
    choices.append(mark(node('span','',t('preset')),'eye'));
    for(const key of ['custom','service','subscriptions','operations'])picker.add(new Option(t(key),key));
    choices.append(picker);
    const presets=node('div','sh-presets'),preview=node('div','sh-preview');
    preview.setAttribute('aria-label',t('preview'));preview.setAttribute('role','group');
    const undo=control(t('undo'),'sh-undo',()=>commit(true));
    presets.append(choices,mark(undo,'undo'));cards.append(presets,preview,note,list);
    const auto=node('input','sh-auto'),autoLabel=node('label','sh-check');
    auto.type='checkbox';autoLabel.append(auto,mark(node('span','',t('auto')),'play'));
    const speed=node('select','sh-speed'),speedLabel=node('label','sh-field');
    speedLabel.append(mark(node('span','',t('dwell')),'clock'));
    const seconds=new Intl.NumberFormat(language,{style:'unit',unit:'second',unitDisplay:'long'});
    for(const ms of intervals)speed.add(new Option(seconds.format(ms/1000),String(ms)));
    speedLabel.append(speed);
    const slides=node('fieldset','sh-include');
    slides.append(node('legend','',t('include')));
    const checks=slideKeys.map(key=>{
      const label=node('label','sh-check'),input=node('input');
      input.type='checkbox';input.value=key;input.onchange=()=>{message.textContent='';};
      label.append(input,mark(node('span','',t(key)),slideArt[key]));slides.append(label);return input;
    });
    carousel.append(autoLabel,speedLabel,slides,node('p','sh-note',t('fallback')));
    let draft,personal;
    function previewCards(){
      preview.hidden=picker.value==='custom';preview.replaceChildren();
      if(preview.hidden)return;
      for(const id of draft.order){
        if(draft.hidden.includes(id))continue;
        const tile=node('span','',t(id));tile.dataset.size=draft.sizes[id];preview.append(tile);
      }
    }
    picker.onchange=()=>{
      draft=picker.value==='custom'?personal:model.preset(picker.value);
      draw();list.scrollTop=0;
    };
    function reorder(i,j,cls){
      if(j<0||j>=draft.order.length||i===j)return;
      const [key]=draft.order.splice(i,1);draft.order.splice(j,0,key);
      draw(key,cls==='sh-grip'?cls:j===0?'sh-down':j===draft.order.length-1?'sh-up':cls);
    }
    const stopDrag=dragRows(list,reorder);
    function draw(focus,which){
      stopDrag();previewCards();list.replaceChildren();
      draft.order.forEach((key,i)=>{
        const row=node('div','sh-row'),label=node('label'),selection=node('input'),title=node('span','',t(key));
        row.dataset.card=key;selection.type='checkbox';selection.checked=!draft.hidden.includes(key);
        selection.onchange=()=>{
          draft.hidden=draft.hidden.filter(k=>k!==key);if(!selection.checked)draft.hidden.push(key);
          previewCards();
        };
        label.append(selection,mark(title,cardArt[key]));
        const position=(i+1).toLocaleString(language)+' / '+draft.order.length.toLocaleString(language);
        const grip=glyphButton(t('move')+' · '+t(key)+' · '+position,'sh-grip','⠿',null);
        // Cancel native tap synthesis on this handle only, so an interrupted
        // drag cannot swallow the next touch on a different control.
        grip.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
        grip.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown');
        grip.onkeydown=e=>{
          if(e.key==='ArrowUp'||e.key==='ArrowDown'){
            e.preventDefault();reorder(i,i+(e.key==='ArrowUp'?-1:1),'sh-grip');
          }
        };
        const size=control(t(draft.sizes[key]),'sh-size',()=>{
          draft.sizes[key]=draft.sizes[key]==='wide'?'normal':'wide';draw(key,'sh-size');
        });
        size.setAttribute('aria-pressed',String(draft.sizes[key]==='wide'));
        size.setAttribute('aria-label',t(key)+' · '+t('wide'));
        const move=(direction,cls,symbol,word)=>{
          const j=i+direction;
          const btn=glyphButton(t(word)+' · '+t(key),cls,symbol,()=>reorder(i,j,cls));
          btn.disabled=j<0||j>=draft.order.length;return btn;
        };
        row.append(grip,label,size,move(-1,'sh-up','↑','earlier'),move(1,'sh-down','↓','later'));list.append(row);
        if(key===focus)row.querySelector('.'+which).focus({preventScroll:true});
      });
      list.querySelector(':focus')?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function load({layout,options}){
      personal=draft=layout;picker.value='custom';undo.hidden=!model.canUndo;
      auto.checked=options.auto;speed.value=String(options.delay);
      for(const input of checks)input.checked=options.slides.includes(input.value);
      message.textContent='';draw();list.scrollTop=0;
    }
    function commit(revert){
      const selected=checks.filter(i=>i.checked).map(i=>i.value);
      if(!revert&&!selected.length){
        switchPane(true);message.textContent=t('oneSlide');checks[0].focus();return;
      }
      try{
        if(revert)model.undo();else model.save(draft,{auto:auto.checked,delay:Number(speed.value),slides:selected});
      }catch{message.textContent=t('error');return;}
      dialog.close();refresh();status.textContent=t(revert?'undone':'saved');
    }
    actions.append(mark(control(t('save'),'ac-primary',()=>commit(false)),'save'),
      mark(control(t('reset'),'ac-secondary',()=>load({layout:model.defaults(),options:settings()})),'reset'),
      mark(control(t('cancel'),'ac-secondary',()=>dialog.close()),'close'));
    button.onclick=()=>{
      heading.textContent=t('edit')+' · '+t(model.profile);switchPane(false);load(model.get());
      dialog.showModal();list.scrollTop=0;window.WFNavigationMotion?.reveal(dialog);
    };
    dialog.onclose=()=>{
      if(dialog.open)return;
      stopDrag();draft=personal=null;if(!home.hidden&&home.isConnected)button.focus({preventScroll:true});
    };
    return dialog;
  }
  // Keep the original action, selection, focus and server observers when the card folds.
  function homeDock(home,card,nav,toolbar,t,choose,pause){
    const header=document.querySelector('main>header'),anchor=document.createComment('account controls');
    nav.before(anchor);
    const top=glyphButton(t('backTop'),'sh-back-top','',()=>{
      window.scrollTo({top:0,behavior:'instant'});
      choose.focus({preventScroll:true});
    });
    top.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14M6 15l6-6 6 6M12 9v11"/></svg>';
    pause.after(top);
    let first=false,paired=null,active=false,frame=0,expanded=0,offset=0,lastTravel=0;
    function measure(){
      if(!active)return;
      offset=header.getBoundingClientRect().bottom+5;
      home.style.setProperty('--sh-top',offset+'px');
      if(!lastTravel)expanded=card.getBoundingClientRect().height;
      update();
    }
    function reset(){
      lastTravel=0;
      card.removeAttribute('data-folded');
      card.removeAttribute('data-folding');
      card.style.removeProperty('--sh-height');
      card.style.removeProperty('--sh-travel');
    }
    function update(){
      if(!active)return;
      // The space released by the summary is exactly the distance already scrolled.
      // In particular, an intermediate scroll position must not obscure the owner controls.
      const travel=Math.min(Math.max(0,expanded-64),Math.max(0,Math.floor(offset-home.getBoundingClientRect().top)));
      if(travel===lastTravel)return;
      if(!travel){
        if(document.activeElement===top)choose.focus({preventScroll:true});
        reset();return;
      }
      if(!lastTravel){
        if(card.querySelector('.sh-dot:focus'))choose.focus({preventScroll:true});
        card.style.setProperty('--sh-height',expanded+'px');
      }
      lastTravel=travel;
      card.style.setProperty('--sh-travel',travel+'px');
      const folded=expanded-travel<154;
      card.toggleAttribute('data-folding',!folded);
      card.toggleAttribute('data-folded',folded);
    }
    function scroll(){
      if(active&&!frame)frame=requestAnimationFrame(()=>{frame=0;update();});
    }
    const resize=new ResizeObserver(measure);
    function sync(){
      const show=first&&!home.hidden&&!!header;
      if(active===show)return;
      active=show;
      if(active){
        toolbar.before(nav);
        resize.observe(header);resize.observe(card);resize.observe(home);
        window.addEventListener('scroll',scroll,{passive:true});
        measure();
      }else{
        window.removeEventListener('scroll',scroll);
        resize.disconnect();cancelAnimationFrame(frame);frame=0;
        reset();anchor.after(nav);
      }
    }
    return {
      arrange(leading,second){
        reset();first=leading;
        paired?.removeAttribute('data-sh-pair');
        paired=first&&card.dataset.homeSize==='normal'&&second?.dataset.homeSize==='normal'?second:null;
        paired?.setAttribute('data-sh-pair','');
        card.toggleAttribute('data-sh-wide',!paired);
        home.toggleAttribute('data-sh-lead',first);
        if(first)home.prepend(card);
        if(first&&active)measure();else sync();
      },
      sync,
      dispose(){first=false;sync();anchor.remove();}
    };
  }

  function mount({home,nav,state,links,createCompany,language,founder,userId}){
    if(!home||!userId||!window.WFCreateHomeLayout||home.classList.contains('sh-home'))return;
    const index=['ar','en','tr','fr','ru'].indexOf(language),t=key=>labels[key]?.[index]||labels[key]?.[1]||'';
    const num=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString(language):'—';
    const readCount=s=>s!=null&&/^\d+$/.test(s)?Number(s):null;
    const rtl=language==='ar',by=selector=>home.querySelector(selector);
    const summary=by('.ac-summary'),meters=by('.ac-meters'),apps=by('.ac-launch'),follow=by('.ac-follow');
    const feed=by('.platform-server-robot'),owners=nav.querySelector('.platform-owner-alerts');
    const pending=owners?.querySelector('.platform-owner-count'),support=links.support?.querySelector('.platform-support-count');
    const serverStatus=feed?.querySelector('.platform-server-robot-status');
    const rows=state.companies;
    if(!summary||!meters||!feed)return;
    const keys=[],blocks=new Map();
    const register=(key,el)=>{
      if(!el)return;
      el.dataset.homeCard=key;el.dataset.markMotion='card';keys.push(key);blocks.set(key,el);
    };
    const shell=(...content)=>{const e=node('section','ac-summary sh-wrap');e.append(...content);return e;};
    const date=node('time'),toolbar=node('div','sh-toolbar'),edit=control(t('edit'),'sh-edit',null,'settings','edit');
    const status=node('span','sh-sr');status.setAttribute('role','status');
    const today=()=>{const now=new Date();date.dateTime=now.toISOString();date.textContent=new Intl.DateTimeFormat(language,{dateStyle:'full'}).format(now);};
    const profile=node('select','sh-profile');
    profile.setAttribute('aria-label',t('profile'));
    for(const name of ['daily','monitor'])profile.add(new Option(t(name),name));
    const feedback=node('span','sh-storage-error');feedback.hidden=true;feedback.setAttribute('role','alert');
    function storageError(){feedback.hidden=false;feedback.textContent=t('error');}
    today();toolbar.append(icon('daily-tasks','calendar'),date,profile,edit,status,mark(feedback,'warning'));
    const empty=mark(node('p','sh-empty',t('empty')),'apps');empty.hidden=true;home.prepend(toolbar,empty);
    const card=node('section','sh-welcome'),intro=node('div','sh-intro'),view=node('div','sh-view');
    const greeting=node('h2','sh-hello',t('greeting')+(founder?(rtl?'، ':', ')+founder:''));
    const face=node('img','sh-mark');face.src='admin-icon-512.png?v=624';face.alt='';face.width=152;face.height=152;
    const foot=node('div','sh-controls'),dots=node('div','sh-dots');
    const choose=control(t('open'),'sh-action',null);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let current=0,manual=false,timer=null,stopped=false,slides=[],hover=false,drag=null,last='';
    let playing=false;
    const motionOff=()=>reduced.matches||document.documentElement.dataset.wfMotion==='reduced';
    const pause=glyphButton(t('pause'),'sh-pause','Ⅱ',()=>{
      playing=!playing;manual=true;
      try{model.setAuto(playing);feedback.hidden=true;}catch{storageError();}
      pause.focus({preventScroll:true});schedule();
    });
    const prior=glyphButton(t('prior'),'sh-prior',rtl?'›':'‹',()=>go(current-1,true));
    const next=glyphButton(t('next'),'sh-next',rtl?'‹':'›',()=>go(current+1,true));
    foot.append(choose,prior,dots,next,pause);intro.append(mark(greeting,'sparkles'),view);
    card.setAttribute('aria-label',t('welcome'));card.append(intro,face,foot);
    register('welcome',card);
    const dock=homeDock(home,card,nav,toolbar,t,choose,pause);
    function openOwners(){
      if(!owners)return;
      owners.open=true;owners.querySelector('summary')?.focus({preventScroll:true});
      owners.scrollIntoView({behavior:'instant',block:'nearest'});
    }
    const goSupport=()=>{location.hash='support';};
    function meter(key,action,route){
      const tile=control('','ac-meter sh-count',action);
      tile.dataset.tone=key;
      const value=node('strong','', '—'),symbol=icon(route,null);
      symbol.classList.add('ac-glyph');tile.append(symbol,node('span','',t(key)),value);
      meters.append(tile);return value;
    }
    const ownerValue=meter('owners',openOwners,'companies'),supportValue=meter('support',goSupport,'support');
    // Keep the semantic status tile and its progress track fixed while the art reacts.
    for(const tile of meters.querySelectorAll('.ac-meter[data-tone]')){
      const key=meterArt[tile.dataset.tone],glyph=tile.querySelector('.ac-glyph');
      if(!glyph||!key||!window.WFAdminEmoji?.art)continue;
      const art=node('span','sh-meter-art');art.setAttribute('aria-hidden','true');
      window.WFAdminEmoji.art(art,key);glyph.replaceChildren(art);
    }
    const counter=node('div','sh-stats'),statsTitle=node('div','sh-title');
    statsTitle.append(mark(node('h3','',t('metrics')),cardArt.metrics),node('small','',t('page')+' · '+num(rows.length)));
    counter.append(statsTitle,meters);register('metrics',shell(counter));
    mark(apps.querySelector('.ac-head h3'),cardArt.apps);mark(follow.querySelector('.ac-head h3'),cardArt.follow);
    mark(by('.platform-home-directory-head h3'),cardArt.directory);
    mark(by('.platform-quran-program h3'),cardArt.program);
    register('apps',shell(apps));register('follow',shell(follow));summary.remove();
    register('directory',by('.platform-home-directory'));
    const resources=node('section','sh-tools'),grid=node('div','sh-tools-grid');
    const menuLink=(label,href,key,art)=>{const a=node('a','',label);a.href=href;a.prepend(icon(key,art));return a;};
    grid.append(control(createCompany.textContent,'sh-new',()=>createCompany.click(),'companies','plus'));
    const routeArt={support:'support',plans:'plan',calls:'phone'};
    for(const route of ['support','plans','calls']){
      const label=links[route]?.querySelector('.platform-nav-label')?.textContent;
      if(label)grid.append(menuLink(label,'#'+route,route,routeArt[route]));
    }
    if(window.WFTilawaHub)grid.append(menuLink(WFTilawaHub.title(language),'#tilawa','tilawa','moon'));
    const manufacturing=by('.pm-entry');
    if(manufacturing){manufacturing.prepend(icon('manufacturing','gear'));grid.append(manufacturing);}
    grid.append(menuLink(t('server'),'#server-guide','settings','server'));
    resources.append(mark(node('h3','',t('resources')),cardArt.resources),grid);
    const cue=by('.hosting-billing-cue');if(cue)resources.append(cue);
    register('resources',resources);register('robot',by('.platform-home-hero'));
    register('analytics',by('.platform-analytics'));register('program',by('.platform-quran-program'));
    const model=homeProfiles(keys,userId);
    function refresh(){
      const {layout:prefs,options}=model.get();
      profile.value=model.profile;feedback.hidden=true;
      playing=options.auto&&!motionOff();current=0;manual=false;last='';
      for(const key of prefs.order){
        const block=blocks.get(key);block.dataset.homeSize=prefs.sizes[key];block.hidden=prefs.hidden.includes(key);
        home.append(block);
      }
      empty.hidden=prefs.hidden.length!==keys.length;
      const visible=prefs.order.filter(k=>!prefs.hidden.includes(k));
      dock.arrange(visible[0]==='welcome',blocks.get(visible[1]));
      for(const action of home.querySelectorAll('[data-home-target]')){
        action.hidden=!!by(action.dataset.homeTarget)?.closest('[data-home-card][hidden]');
      }
      render();
      schedule();
    }
    profile.onchange=()=>{
      try{model.switchTo(profile.value);}
      catch{profile.value=model.profile;storageError();return;}
      refresh();status.textContent=t(model.profile);
    };
    const dialog=customize({home,button:edit,model,t,status,refresh,language});
    home.classList.add('sh-home');refresh();
    function schedule(){
      clearTimeout(timer);timer=null;
      const label=t(playing?'pause':'play');
      const glyph=playing?'Ⅱ':'▶';
      mark(pause,playing?'pause':'play');
      if(pause.hasAttribute('data-ma-icon'))pause.replaceChildren(node('span','sh-sr',glyph));
      else pause.textContent=glyph;
      pause.setAttribute('aria-label',label);pause.title=label;
      if(stopped||document.hidden||home.hidden||card.hidden||home.querySelector('dialog[open]')||!playing||slides.length<2)return;
      if((hover||card.contains(document.activeElement))&&document.activeElement!==pause)return;
      timer=setTimeout(()=>go(current+1,false),model.options.delay);
    }
    function paint(animate){
      const slide=slides[current];if(!slide)return;
      const signature=JSON.stringify([current,slide.title,slide.value,slide.detail,slide.button]);
      choose.onclick=slide.action;
      if(signature!==last){
        const heading=node('h3','sh-slide-title',slide.title),value=node('bdi','sh-value',slide.value);
        if(animate)heading.classList.add('ma-change');
        view.replaceChildren(mark(heading,slideArt[slide.key]),value,node('p','sh-desc',slide.detail));
        choose.textContent=slide.button;choose.title=slide.button;mark(choose,actionArt[slide.key]);
        last=signature;
        if(animate&&!motionOff()){
          if(view.animate){
            for(const animation of view.getAnimations())animation.cancel();
            view.animate([{transform:'perspective(520px) rotateX(-36deg)',opacity:.42},{transform:'perspective(520px) rotateX(0)',opacity:1}],
              {duration:295,easing:'cubic-bezier(.16,.82,.24,1)'});
          }else window.WFNavigationMotion?.reveal(view);
        }
      }
      for(const [i,button] of [...dots.children].entries()){
        button.setAttribute('aria-pressed',String(current===i));
      }
    }
    function go(to,byHand){
      if(!slides.length)return;
      if(byHand){manual=true;playing=false;}
      current=(to+slides.length)%slides.length;paint(true);schedule();
    }
    function render(){
      const unread=readCount(support?.dataset.unread),waiting=pending&&!pending.hidden?readCount(pending.textContent):null;
      ownerValue.textContent=num(waiting);supportValue.textContent=num(unread);
      const alert=blocks.get('follow').hidden?null:follow.querySelector('.ac-issue'),first=alert?.querySelector('bdi')?.textContent;
      const accountCount=rows.every(c=>Number.isSafeInteger(c.accounts)&&c.accounts>=0)?rows.reduce((sum,c)=>sum+c.accounts,0):null;
      const open=()=>follow.querySelector('.ac-more').click();
      const server={title:t('server'),value:serverStatus?.textContent?.trim()||t('unavailable'),
        detail:feed.querySelector('time')?.textContent||'',button:t('refresh'),
        action:()=>feed.querySelector('.platform-server-robot-refresh')?.click()};
      const overview={title:t('all'),value:num(state.total),detail:t('accounts')+' · '+num(accountCount),button:t('show'),action:open};
      const highlight=alert?{title:t('follow'),value:first,detail:alert.querySelector('small')?.textContent,
        button:t('open'),action:()=>alert.click()}:overview;
      const requests={title:t('owners'),value:waiting===null?t('unavailable'):num(waiting),detail:'',button:t('review'),action:openOwners};
      const tickets={title:t('support'),value:unread===null?t('unavailable'):num(unread),detail:'',button:t('inbox'),action:goSupport};
      const previous=manual&&slides[current]?.key,oldLength=slides.length;
      const available={follow:highlight,owners:owners&&requests,support:links.support&&tickets,
        server:serverStatus&&server,all:overview};
      const priority=alert?slideKeys:['all','owners','support','server'];
      slides=priority.filter(key=>available[key]&&model.options.slides.includes(key)).map(key=>({key,...available[key]}));
      if(!slides.length)slides=[{key:'all',...overview}];
      if(previous)current=Math.max(0,slides.findIndex(s=>s.key===previous));
      if(!manual&&last===''&&!alert&&waiting>0)current=Math.max(0,slides.findIndex(s=>s.key==='owners'));
      if(current>=slides.length)current=0;
      for(const target of [dots,pause,prior,next])target.hidden=slides.length===1;
      while(dots.children.length>slides.length)dots.lastElementChild.remove();
      slides.forEach((s,i)=>{
        if(!dots.children[i])dots.append(glyphButton(s.title,'sh-dot','',()=>go(i,true)));
        dots.children[i].setAttribute('aria-label',s.title);
        dots.children[i].dataset.slide=s.key;
        dots.children[i].title=s.title;
      });
      paint(false);
      if(oldLength!==slides.length)schedule();
    }
    card.onpointerdown=e=>{drag=e.isPrimary&&e.pointerType==='touch'&&!e.target.closest('button')?[e.clientX,e.clientY]:null;};
    card.onpointercancel=()=>{drag=null;};
    card.onpointerup=e=>{
      if(!drag)return;
      const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=null;
      if(Math.abs(dx)>45&&Math.abs(dx)>1.6*Math.abs(dy))go(current+(rtl?1:-1)*Math.sign(dx),true);
    };
    // A tap that closes a dialog can dispatch a synthetic mouse entry on the card below.
    card.onpointerenter=e=>{
      if(e.pointerType!=='mouse'||e.sourceCapabilities?.firesTouchEvents||!matchMedia('(any-hover: hover)').matches)return;
      hover=true;schedule();
    };
    card.onpointerleave=e=>{if(e.pointerType==='mouse'&&hover){hover=false;schedule();}};
    card.onfocusin=schedule;card.onfocusout=()=>queueMicrotask(schedule);
    const dataObserver=new MutationObserver(render);
    for(const target of [pending,support,serverStatus,feed.querySelector('time'),follow]){
      if(target)dataObserver.observe(target,{subtree:true,attributes:true,childList:true,characterData:true,attributeFilter:['hidden','data-unread']});
    }
    const onChange=()=>{if(home.hidden&&dialog.open)dialog.close();dock.sync();schedule();};
    const motionChange=()=>{if(motionOff())playing=false;schedule();};
    const motionObserver=new MutationObserver(motionChange);
    motionObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
    const pageObserver=new MutationObserver(onChange);
    pageObserver.observe(home,{attributes:true,attributeFilter:['hidden']});
    const dialogsObserver=new MutationObserver(records=>{
      if(records.some(record=>record.target.localName==='dialog'))onChange();
    });
    dialogsObserver.observe(home,{subtree:true,attributes:true,attributeFilter:['open']});
    const visibility=()=>{if(!document.hidden)today();schedule();};
    document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',motionChange);
    return {dispose(){
      stopped=true;dock.dispose();clearTimeout(timer);dataObserver.disconnect();pageObserver.disconnect();dialogsObserver.disconnect();motionObserver.disconnect();
      reduced.removeEventListener('change',motionChange);document.removeEventListener('visibilitychange',visibility);
      if(dialog.open)dialog.close();
    }};
  }
  window.WFAdminSmartHome=Object.freeze({mount});
})();
