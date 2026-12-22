/* Mark Admin. A single view of the readings owned by each authenticated section. */
(()=>{
  'use strict';
  const words={
    ask:["مارك ربوت","Mark Robot","Mark Robot","Mark Robot","Mark Robot"],
    guideTitle:["محادثة مع مارك ربوت","Talk to Mark Robot","Mark Robot ile konuş","Parler à Mark Robot","Поговорить с Mark Robot"],
    assistant:["مساعد الإدارة","Admin assistant","Yönetim asistanı","Assistant de gestion","Помощник администратора"],
    local:["أفهم طلبك على جهازك. أراجع البيانات معك قبل أي تعديل.","I process requests on this device and ask before any change.","İsteği bu cihazda yorumlar, değiştirmeden önce onayınızı isterim.","Je traite la demande sur cet appareil et demande votre accord avant toute modification.","Обрабатываю запросы на устройстве и запрашиваю подтверждение перед изменениями."],
    question:["شو حابب تعرف أو تغيّر؟","What should I check or change?","Neyi kontrol etmek istersiniz?","Que voulez-vous vérifier ?","Что хотите проверить?"],
    hint:["مثلاً، مين اشتراكه منتهي؟","Try “Whose subscription expired?”","Örn. Kimin aboneliği bitti?","Ex. Quels abonnements ont expiré ?","Например, у кого истекла подписка?"],
    nomatch:["جرّب كلمة مثل الباقات أو الدعم أو الفيديو.","Try plans, support or video.","Paketler, destek veya video yazın.","Essayez forfaits, assistance ou vidéo.","Попробуйте «тарифы», «поддержка» или «видео»."],
    clear:["مسح السؤال","Clear query","Soruyu sil","Effacer la question","Очистить запрос"],
    close:["إغلاق","Close","Kapat","Fermer","Закрыть"],
    suggest:["اقتراحات حسب القراءات","Suggest from readings","Ölçümlere göre öner","Suggestions selon les données","Советы по показателям"],
    settings:["إعدادات المساعد","Assistant settings","Asistan ayarları","Réglages de l’assistant","Настройки помощника"],
    home:["إظهار المساعد في الرئيسية","Show assistant on Home","Asistanı ana sayfada göster","Afficher sur l’accueil","Показывать на главной"],
    memory:["تعذّر حفظ التفضيل على هذا الجهاز","Could not save the preference on this device","Tercih bu cihaza kaydedilemedi","Impossible d’enregistrer ce choix sur cet appareil","Не удалось сохранить на этом устройстве"],
    opening:["افتح القسم لقراءة أحدث البيانات","Open this section for the latest data","Güncel veriler için bölümü açın","Ouvrez la rubrique pour l’actualiser","Откройте раздел для обновления"],
    expired:["اشتراكات منتهية","Expired subscriptions","Süresi dolanlar","Abonnements expirés","Истекшие подписки"],
    soon:["تنتهي خلال ٣ أيام","Under 3 days left","3 günden az kaldı","Moins de 3 jours","Осталось до 3 дней"],
    missing:["بلا اشتراك","No subscription","Abonelik yok","Sans abonnement","Без подписки"],
    scope:["في هذه الصفحة","On this page","Bu sayfada","Sur cette page","На странице"],
    companies:["كل شركات الصفحة","Companies on this page","Sayfadaki şirketler","Sociétés de la page","Компании на странице"],
    plans:["الباقات المحفوظة","Saved plans","Kayıtlı paketler","Forfaits enregistrés","Сохранённые тарифы"],
    priced:["بسعر محدد","With a price","Fiyatı belirli","Avec tarif","С ценой"],
    inCase:["محادثة مفتوحة · ارجع للقائمة للتصفية","Conversation open · Return to the list to filter","Görüşme açık · Filtre için listeye dönün","Discussion ouverte · Retournez à la liste pour filtrer","Открыт диалог · Вернитесь к списку для фильтра"],
    support:["دعم غير مقروء","Unread support","Okunmamış destek","Demandes non lues","Непрочитанные заявки"],
    loaded:["طلبات محمّلة","Loaded cases","Yüklü talepler","Demandes chargées","Загружено заявок"],
    calls:["مكالمات جارية","Active calls","Aktif aramalar","Appels en cours","Текущие звонки"],
    video:["فيديو الآن","Video now","Görüntülü","Vidéo en cours","Видеозвонки"],
    missed:["فائتة خلال ٢٤ ساعة","Missed in 24h","24 saatte cevapsız","Manqués sur 24 h","Пропущено за сутки"],
    audio:["صوت الآن","Voice now","Sesli","Audio en cours","Аудиозвонки"],
    updates:["إصدار الواجهة","Web version","Web sürümü","Version web","Веб-версия"],
    latest:["المنشور","Published","Yayımlanan","Publiée","Опубликовано"],
    guide:["استجابة الخادم","Server response","Sunucu yanıtı","Réponse du serveur","Ответ сервера"],
    available:["يستجيب","Responding","Yanıt veriyor","Disponible","Отвечает"],
    relay:["تمرير المكالمات","Call relay","Çağrı aktarma","Relais d’appels","Ретрансляция"],
    active:["فعّال","Active","Etkin","Actif","Активно"],
    inactive:["متوقف","Off","Kapalı","Désactivé","Выключено"],
    manufacturing:["شركات متاحة للتصنيع","Manufacturing companies","Üretim şirketleri","Sociétés de fabrication","Компании производства"],
    selected:["الشركة المختارة","Selected company","Seçili şirket","Société sélectionnée","Выбранная компания"],
    choose:["اختر شركة","Choose a company","Şirket seçin","Choisir une société","Выберите компанию"],
    apps:["تطبيقات الشركات وصلاحياتها","Company apps and permissions","Şirket uygulamaları ve izinler","Applications et droits","Приложения и права"],
    read:["آخر قراءة","Last read","Son okuma","Relevé","Проверено"],
    refresh:["تحديث القراءة","Refresh reading","Yenile","Actualiser","Обновить"],
    offline:["غير متصل","Offline","Çevrimdışı","Hors ligne","Нет сети"],
    waiting:["جارٍ التحقق…","Checking…","Kontrol ediliyor…","Vérification…","Проверка…"],
    unavailable:["القراءة غير متاحة","Reading unavailable","Veri alınamadı","Données indisponibles","Нет данных"],
    partial:["قراءة ناقصة","Partial reading","Eksik veri","Données partielles","Неполные данные"],
    stale:["قراءة سابقة","Previous reading","Önceki veri","Relevé précédent","Прошлые данные"],
    show:["عرض","Show","Göster","Afficher","Показать"],
    open:["فتح القسم","Open section","Bölümü aç","Ouvrir la rubrique","Открыть раздел"],
    activeView:["حسب الاختيار الحالي","Current selection","Geçerli seçim","Sélection actuelle","Текущий выбор"]
  };
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);el.className=cls;
    if(tag==='button')el.type='button';
    if(text!=null)el.textContent=text;
    return el;
  };
  const mark=(el,key)=>{window.WFAdminEmoji?.mark(el,key);return el;};
  const count=value=>Number.isSafeInteger(value)&&value>=0;
  function reading(el){
    try{return JSON.parse(el?.dataset.sectionReading||'null');}catch{return null;}
  }
  function mount({panels,profile,language,userId,clocks,current,access}){
    const root=panels.home.parentElement,header=document.querySelector('main>header');
    const index=['ar','en','tr','fr','ru'].indexOf(language);
    const t=k=>words[k]?.[index]||words[k]?.[1]||'';
    const num=n=>count(n)?n.toLocaleString(language):'—';
    const time=new Intl.DateTimeFormat(language,{timeStyle:'medium'});
    const routes=['companies','plans','support','calls','settings','server-guide','manufacturing'];
    const cards=new Map(),unsub=new AbortController();
    let disposed=false,paintQueued=false,lastSubscription=Date.now(),lastVersion=0;
    function route(){
      return !profile.hidden?'profile':routes.find(id=>!panels[id].hidden)||'home';
    }
    const authorized=()=>!disposed&&current()&&root.isConnected&&!root.hidden&&!root.inert;
    const live=()=>authorized()&&!document.hidden;
    const section=(id,k)=>panels[id].querySelector(k);
    function subscriptions(){
      const r=clocks?.snapshot?.();
      if(!r)return {status:'unavailable'};
      const items=[...r.items.values()],known=items.filter(x=>count(x.checkedAt)&&!['unavailable','checking'].includes(x.status));
      const status=r.busy?'loading':known.length===0?'unavailable':known.length===items.length?'ready':'partial';
      const summary={status,now:r.now,checkedAt:known.length?Math.min(...known.map(x=>x.checkedAt)):null,companies:items.length};
      for(const key of ['expired','soon','missing'])summary[key]=known.filter(x=>x.status===key).length;
      return summary;
    }
    const lookup={companies:subscriptions,
      plans:()=>reading(panels.plans)||{status:section('plans','.ms-retry-plans')?'unavailable':'loading'},
      support:()=>reading(panels.support),
      calls:()=>reading(section('calls','.call-overview')),
      settings:()=>reading(section('settings','.mc-updates')),
      'server-guide':()=>reading(section('server-guide','.platform-server-guide')),
      manufacturing:()=>{
        const select=section('manufacturing','.pm-company select');
        if(!select)return {status:'unavailable'};
        return {status:'local',total:Math.max(0,select.options.length-1),chosen:select.value?select.selectedOptions[0]?.textContent:t('choose')};
      }
    };
    const age={companies:130000,support:130000,plans:130000,calls:120000,settings:360000,'server-guide':130000};
    function snapshot(id){
      const s=lookup[id]?.()||{status:'loading'};
      if(id!=='manufacturing'&&navigator.onLine===false)return {status:'offline'};
      if(s.status==='ready'||s.status==='partial'){
        if(!count(s.checkedAt))return {status:'unavailable'};
        const now=id==='companies'?s.now:Date.now();
        if(now-s.checkedAt>age[id]||s.checkedAt>now+60000)return {status:'stale',checkedAt:s.checkedAt};
      }
      return s;
    }
    const metrics={
      companies:['expired','soon'],plans:['plans','priced'],support:['support','loaded'],calls:['calls','video'],
      settings:['updates','latest'],'server-guide':['guide','relay'],manufacturing:['manufacturing','selected']
    };
    function value(id,key,r){
      if(!['ready','partial','local'].includes(r.status))return '—';
      if(id==='companies'&&!r.companies)return '—';
      switch(key){
        case 'calls':return count(r.audio)&&count(r.video)?num(r.audio+r.video):'—';
        case 'support':return num(r.unread);
        case 'updates':return count(r.release)?'v'+r.release:'—';
        case 'latest':return count(r.next)?'v'+r.next:'—';
        case 'guide':return r.health?t('available'):'—';
        case 'relay':return typeof r.relay==='boolean'?t(r.relay?'active':'inactive'):'—';
        case 'manufacturing':return num(r.total);
        case 'selected':return r.chosen||t('choose');
        default:return num(r[key]);
      }
    }
    function stamp(id,r){
      const at=count(r.checkedAt)?time.format(r.checkedAt):'';
      const status=r.status==='local'?t('activeView'):r.status==='ready'?t('read'):t(r.status==='loading'?'waiting':r.status)||t('unavailable');
      return [id==='companies'?t('scope'):'',status,at].filter(Boolean).join(' · ');
    }
    function reveal(el){
      if(!el)return;
      if(el.matches('details')){el.open=true;el=el.querySelector('summary')||el;}
      el.focus({preventScroll:true});el.scrollIntoView({behavior:'instant',block:'center'});
    }
    function target(id,key){
      if(!live()||route()!==id)return;
      const find=s=>section(id,s);
      if(key==='newCompany')return reveal(find('details.platform-create-panel'));
      if(key==='announcement')return reveal(find('form.platform-announcement-form')?.closest('details'));
      if(id==='companies'){
        const filter=find('.platform-overview-status select');
        if(!filter)return;
        filter.value=['expired','soon','missing'].includes(key)?key:'all';
        const query=find('.platform-overview-search input');
        if(query)query.value='';
        filter.dispatchEvent(new Event('change',{bubbles:true}));reveal(filter);
      }else if(id==='plans')reveal(find('.platform-plan-editor select')||find('.ms-retry-plans'));
      else if(id==='support'){
        const detail=key==='support'?'unread':'all',filters=find('.ps-read');
        if(filters){
          filters.dispatchEvent(new CustomEvent('mark-inbox-filter',{detail}));
          reveal(filters.querySelector('[data-filter="'+detail+'"]'));
        }
      }else if(id==='calls')reveal(find('.call-guide'));
      else if(id==='settings'){
        const bucket=['device','billing','account','alerts'].includes(key)?key:'updates';
        const group=find('[data-mc-group='+bucket+']');
        if(group?.hasAttribute('data-mc-folded'))group.querySelector('.mc-disclosure')?.click();
        if(bucket!=='updates')return reveal(group?.querySelector('.mc-disclosure'));
        reveal(find('.mc-web-update:not([hidden])')||find('.mc-check'));
      }else if(id==='server-guide')reveal(find('.ms-guide-refresh'));
      else if(id==='manufacturing')reveal(find('.pm-company select'));
    }
    // Wait for the actual router and lazy panel. Abort on navigation, focus changes
    // by the user, or lock. An open conversation is never closed by a shortcut.
    let pending=null;
    function cancel(){pending=null;}
    function follow(){
      if(!pending)return;
      const {id,key,until}=pending;
      if(!live()||location.hash!=='#'+id||Date.now()>until){cancel();return;}
      if(route()!==id)return;
      if(id==='support'&&key!=='announcement'&&!section(id,'.ps-read')){
        if(section(id,'[data-case-open]')||['unavailable','offline'].includes(snapshot(id).status))cancel();
        return;
      }
      if(id==='plans'&&!section(id,'.platform-plan-editor select,.ms-retry-plans'))return;
      cancel();target(id,key);
    }
    for(const event of ['pointerdown','keydown','wheel','input']){
      document.addEventListener(event,cancel,{capture:true,passive:true,signal:unsub.signal});
    }
    function navigate(id,key){
      if(!live())return;
      cancel();
      if(route()===id){target(id,key);return;}
      pending={id,key,until:Date.now()+20000};
      location.hash=id;
    }
    function refresh(id){
      if(!live()||navigator.onLine===false)return;
      const find=s=>section(id,s),request=()=>new Event('mark-section-refresh');
      if(id==='companies'){
        if(clocks?.snapshot?.().busy)return;
        lastSubscription=Date.now();void clocks?.refreshAll?.();
      }else if(id==='settings'){
        lastVersion=Date.now();find('.mc-updates')?.dispatchEvent(request());
      }else if(id==='calls')find('.mc-read-refresh')?.click();
      else if(id==='server-guide')find('.ms-guide-refresh')?.click();
      else if(id==='plans'&&find('.ms-retry-plans'))find('.ms-retry-plans').click();
      else panels[id].dispatchEvent(request());
    }
    const helper=window.WFAdminAssistant?.mount({panels,root,profile,userId,access,language,t,node,mark,live,authorized,route,snapshot,navigate,value,stamp,metrics});
    function create(id){
      const page=panels[id],heading=page.querySelector(':scope > h2,:scope > .mc-heading');
      if(!heading)return;
      const card=node('section','ms-brief'),ask=node('button','ms-ask'),img=node('img','ms-mark');
      img.src='admin-icon-192.png?v=624';img.alt='';img.width=56;img.height=56;
      ask.append(img,node('span','',t('ask')));ask.onclick=()=>helper?.open(ask);
      ask.setAttribute('aria-haspopup','dialog');ask.hidden=!helper;
      const main=node('div','ms-data'),line=node('div','ms-values'),note=node('small','ms-stamp');
      const buttons=metrics[id].map(key=>{
        const button=node('button','ms-value'),label=node('span','',t(key)),amount=node('bdi','','—');
        button.dataset.metric=key;button.append(label,amount);line.append(button);
        button.onclick=()=>target(id,key);
        button.title=t('show')+' · '+t(key);
        return {button,key,amount};
      });
      const reload=mark(node('button','ms-refresh'),'refresh');
      reload.setAttribute('aria-label',t('refresh'));reload.title=t('refresh');
      reload.hidden=id==='manufacturing';reload.onclick=()=>refresh(id);
      main.append(line,note);card.append(ask,main,reload);
      card.dataset.markMotion='card';card.setAttribute('aria-label',heading.querySelector('h2')?.textContent||heading.textContent);
      heading.after(card);
      cards.set(id,{card,buttons,reload,note});
    }
    for(const id of routes)create(id);
    function paint(){
      paintQueued=false;if(!live())return;
      const id=route(),entry=cards.get(id);
      if(entry){
        const {card,buttons,reload,note}=entry,r=snapshot(id),state=r.status;
        if(card.dataset.reading!==state)card.dataset.reading=state;
        for(const {button,key,amount} of buttons){
          const text=value(id,key,r);
          if(amount.textContent!==text){
            amount.textContent=text;
            if(text!=='—'&&document.documentElement.dataset.wfMotion!=='reduced'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
              window.WFNavigationMotion?.reveal(amount);
            }
          }
          const available=id==='support'?section(id,'[data-filter]'):
            id==='companies'?section(id,'.platform-overview-status select'):
            id==='plans'?section(id,'.platform-plan-editor select,.ms-retry-plans'):
            id==='manufacturing'?section(id,'.pm-company select:enabled'):true;
          if(button.disabled===!!available)button.disabled=!available;
        }
        const label=id==='support'&&section(id,'[data-case-open]')?t('inCase'):stamp(id,r);if(note.textContent!==label)note.textContent=label;
        const disabled=state==='loading'||state==='offline'||(id==='calls'&&!!section(id,'.mc-read-refresh')?.disabled);
        if(reload.disabled!==disabled)reload.disabled=disabled;
        reload.setAttribute('aria-busy',String(state==='loading'));
      }
      follow();helper?.update();
    }
    function queue(){if(!paintQueued&&!disposed){paintQueued=true;queueMicrotask(paint);}}
    function resume(e){
      if(!live()){cancel();helper?.close();return;}
      const id=route(),force=e?.type==='online';
      if(e?.type==='hashchange')helper?.close();
      if(navigator.onLine!==false){
        if(['companies','home'].includes(id)&&(force||Date.now()-lastSubscription>=60000))refresh('companies');
        if(id==='settings'&&(force||Date.now()-lastVersion>=300000))refresh(id);
        if(id==='plans'&&section(id,'.ms-retry-plans')&&(force||e?.type==='tick'))refresh(id);
      }
      queue();
    }
    const watch=new MutationObserver(changes=>{
      if(changes.some(c=>c.target===root||c.target.classList.contains('platform-page')&&c.attributeName==='hidden'))resume();
      else if(changes.some(c=>!c.target.closest('.ms-brief,.ms-dialog,.ms-options')))queue();
    });
    watch.observe(root,{attributes:true,attributeFilter:['inert','hidden']});
    for(const id of routes){
      const page=panels[id];
      watch.observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:['data-section-reading','hidden','disabled']});
    }
    panels.manufacturing.addEventListener('change',queue,{signal:unsub.signal});
    const stop=clocks?.subscribe?.(queue);
    for(const event of ['hashchange','online','offline','pageshow'])window.addEventListener(event,resume,{signal:unsub.signal});
    document.addEventListener('visibilitychange',resume,{signal:unsub.signal});
    const timer=setInterval(()=>resume({type:'tick'}),60000);
    const size=new ResizeObserver(()=>root.style.setProperty('--ms-top',header.offsetHeight+5+'px'));
    size.observe(header);resume();
    return {dispose(){
      disposed=true;clearInterval(timer);unsub.abort();stop?.();watch.disconnect();size.disconnect();helper?.dispose();
      for(const {card} of cards.values())card.remove();
      root.style.removeProperty('--ms-top');
    }};
  }
  window.WFAdminSections=Object.freeze({mount});
})();
