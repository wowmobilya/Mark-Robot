(function(root){
  'use strict';
  const locales=['ar','en','tr','fr','ru'];
  const copy={
    title:['عمليات الشركة','Company operations','Şirket operasyonları','Opérations de l’entreprise','Операции компании'],
    intro:['تابع مواعيد تسليم الطلبيات وحركة النقد من شات مارك.','Follow scheduled deliveries and cash flow from Mark Chat.','Teslimat tarihlerini ve nakit akışını Mark Sohbet’ten takip edin.','Suivez les livraisons prévues et la trésorerie depuis Mark Chat.','Следите за сроками доставки и движением денег из чата Марка.'],
    orders:['الطلبيات والتسليم','Orders and deliveries','Sipariş ve teslimat','Commandes et livraisons','Заказы и доставки'],
    finance:['الحسابات','Accounting','Muhasebe','Comptabilité','Учёт'],
    access:['صلاحيات العرض','Viewing permissions','Görüntüleme izinleri','Autorisations de consultation','Права просмотра'],
    orderHint:['مواعيد التسليم المسجّلة في الفواتير المفتوحة.','Delivery dates recorded on open invoices.','Açık faturalar üzerinde kayıtlı teslimat tarihleri.','Dates de livraison enregistrées sur les factures ouvertes.','Сроки доставки из открытых счетов.'],
    chatIntro:['اختر أداة من أدوات شركتك المتاحة لحسابك. تفتح الأقسام الكاملة في مارك روبوت.','Choose a tool your account can access. Full sections open in Mark Robot.','Hesabınıza açık bir araç seçin. Tam bölümler Mark Robot’ta açılır.','Choisissez un outil autorisé. Les modules complets s’ouvrent dans Mark Robot.','Выберите доступный инструмент. Полные разделы открываются в Mark Robot.'],
    balances:['أرصدة الفواتير','Invoice balances','Fatura bakiyeleri','Soldes des factures','Остатки по счетам'],
    grants:['لعرض الأرصدة، فعّل عرض الفواتير والمحاسبة والمدفوعات للموظف. تسري صلاحيات الحساب في التطبيقين.','Allow invoice, accounting and payment viewing to see balances. Account permissions apply to both apps.','Bakiyeler için fatura, muhasebe ve ödeme görüntüleme izinlerini açın. İzinler iki uygulamada da geçerlidir.','Autorisez les factures, la comptabilité et les paiements pour afficher les soldes. Les droits valent pour les deux applications.','Для просмотра остатков разрешите доступ к счетам, учёту и платежам. Права действуют в обоих приложениях.'],
    financeHint:['التدفقات النقدية المسجّلة لهذا الشهر بحسب العملة.','Posted cash flows for the selected month, by currency.','Seçili ayın para birimi bazında kaydedilmiş nakit akışları.','Flux de trésorerie comptabilisés pour le mois choisi, par devise.','Проведённые денежные потоки за выбранный месяц в разрезе валют.'],
    orderAccess:['صلاحية عرض الفواتير تتيح رؤية مواعيد التسليم وفتح الفاتورة.','Invoice viewing allows staff to see delivery dates and open invoices.','Fatura görüntüleme izni teslimat tarihlerini ve faturaları açmayı sağlar.','La consultation des factures permet de voir les dates de livraison et d’ouvrir les factures.','Право просмотра счетов позволяет видеть даты доставки и открывать счета.'],
    financeAccess:['صلاحية عرض المحاسبة تتيح رؤية ملخّص حركة النقد.','Accounting viewing allows staff to see the cash-flow summary.','Muhasebe görüntüleme izni nakit akışı özetine erişim sağlar.','La consultation de la comptabilité permet de voir le résumé de trésorerie.','Право просмотра учёта позволяет видеть сводку денежных потоков.'],
    manage:['إدارة صلاحيات الموظفين','Manage employee permissions','Çalışan izinlerini yönet','Gérer les droits des employés','Управлять правами сотрудников'],
    shortcuts:['انتقال إلى أدوات الشركة','Company shortcuts','Şirket kısayolları','Accès rapides de l’entreprise','Быстрый доступ к инструментам компании'],
    search:['ابحث برقم الفاتورة','Find an invoice number','Fatura numarası ara','Rechercher un numéro de facture','Поиск по номеру счёта'],
    all:['الكل','All','Tümü','Toutes','Все'],
    overdue:['متأخرة','Overdue','Gecikmiş','En retard','Просроченные'],
    today:['اليوم','Today','Bugün','Aujourd’hui','Сегодня'],
    upcoming:['قادمة','Upcoming','Yaklaşan','À venir','Предстоящие'],
    openOrder:['عرض الفاتورة','View invoice','Faturayı aç','Voir la facture','Открыть счёт'],
    missingNumber:['فاتورة بلا رقم','Unnumbered invoice','Numarasız fatura','Facture sans numéro','Счёт без номера'],
    openFinance:['فتح المحاسبة','Open Accounting','Muhasebeyi aç','Ouvrir la comptabilité','Открыть учёт'],
    month:['الشهر','Month','Ay','Mois','Месяц'],
    income:['الوارد النقدي','Cash inflow','Nakit girişi','Entrées de trésorerie','Денежные поступления'],
    expense:['الصادر النقدي','Cash outflow','Nakit çıkışı','Sorties de trésorerie','Денежные выплаты'],
    net:['صافي التدفق','Net cash flow','Net nakit akışı','Flux de trésorerie net','Чистый денежный поток'],
    refresh:['تحديث البيانات','Refresh data','Verileri yenile','Actualiser les données','Обновить данные'],
    more:['عرض المزيد','Show more','Daha fazla göster','Afficher plus','Показать ещё'],
    live:['آخر قراءة مباشرة','Last live read','Son canlı okuma','Dernière lecture en direct','Последнее чтение с сервера'],
    emptyOrders:['لا توجد مواعيد تسليم ضمن هذا العرض.','There are no scheduled deliveries in this view.','Bu görünümde planlanmış teslimat yok.','Aucune livraison prévue dans cette vue.','В этом представлении нет запланированных доставок.'],
    emptyFinance:['لا توجد حركة نقدية مسجّلة لهذا الشهر.','No cash movements were posted for this month.','Bu ay için kayıtlı nakit hareketi yok.','Aucun mouvement de trésorerie enregistré pour ce mois.','За этот месяц не проведено денежных операций.'],
    locked:['عرض بيانات الشركة غير متاح لهذا الحساب.','Company data is unavailable to this account.','Şirket verileri bu hesap için kullanılamıyor.','Les données de l’entreprise sont indisponibles pour ce compte.','Данные компании недоступны этому аккаунту.'],
    offline:['اتصل بالإنترنت لقراءة بيانات الشركة الحالية.','Connect to the internet to read current company data.','Güncel şirket verilerini okumak için internete bağlanın.','Connectez-vous pour consulter les données actuelles de l’entreprise.','Подключитесь к интернету, чтобы получить актуальные данные компании.'],
    failed:['تعذّرت قراءة بيانات الشركة.','Could not read company data.','Şirket verileri okunamadı.','Impossible de lire les données de l’entreprise.','Не удалось прочитать данные компании.']
  };
  const tabs=['orders','finance','access'];
  const filters=['all','overdue','today','upcoming'];
  const accessErrors=new Set(['ACCESS_DENIED','PERMISSION_DENIED','AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED','ACCOUNT_UNAVAILABLE']);
  root.WOWChatBrand?.localize?.(copy);
  const text=(key,language)=>copy[key][Math.max(0,locales.indexOf(String(language).split('-')[0]))];
  const normalized=value=>String(value??'').normalize('NFKC').replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16)).toLowerCase().trim();

  function render(host,{lang,signal,allowed,canOrders,canFinance,canManage,readOrders,readFinance,openOrder,openFinance,openAccess,shortcuts,formatAmount,icon}){
    const doc=host.ownerDocument;
    const language=lang();
    const t=key=>text(key,language);
    const dateFormat=new Intl.DateTimeFormat(language,{numberingSystem:'latn',dateStyle:'medium',timeZone:'UTC'});
    const readFormat=new Intl.DateTimeFormat(language,{numberingSystem:'latn',dateStyle:'medium',timeStyle:'short'});
    const monthFormat=new Intl.DateTimeFormat(language,{numberingSystem:'latn',month:'long',year:'numeric',timeZone:'UTC'});
    const countFormat=new Intl.NumberFormat(language,{numberingSystem:'latn'});
    const monthParts=new Intl.DateTimeFormat('en',{timeZone:'Europe/Istanbul',year:'numeric',month:'numeric'}).formatToParts(new Date());
    const parts=Object.fromEntries(monthParts.map(({type,value})=>[type,value]));
    const months=Array.from({length:13},(_,i)=>new Date(Date.UTC(Number(parts.year),Number(parts.month)-1-i,1)));
    let period=months[0].toISOString().slice(0,7),tab=null,filter='all',query='',limit=20,rows=null,request=null,disposed=false;
    let lastAccess='',dataScope='',linkSignature='';
    const readDenied=new Set();
    const available={orders:canOrders,finance:canFinance,access:canManage};
    const tabIcons={orders:'order',finance:'document',access:'businessBadge'};
    const authorized=key=>!disposed&&!signal?.aborted&&allowed()&&available[key]?.()===true&&!readDenied.has(key);
    function el(tag,value,cls){
      const node=doc.createElement(tag);
      if(value!=null)node.textContent=value;
      if(cls)node.className=cls;
      return node;
    }
    const wrapper=el('section',null,'wf-chat-company');
    wrapper.dir=String(language).split('-')[0]==='ar'?'rtl':'ltr';
    function button(label,run,cls,glyph){
      const control=el('button',null,cls);control.type='button';
      if(icon&&glyph)control.append(icon(glyph));
      control.append(el('span',label));control.addEventListener('click',run);return control;
    }
    const intro=el('header',null,'wf-chat-company-intro');
    const face=el('img');face.src=root.WOWChatBrand?.icon||(root.WFMarkChatApp?'/chat/icon-192.png?v=624':'/assets/mark-face.svg');face.alt='';face.width=40;face.height=40;
    intro.append(face,el('p',t(root.WFMarkChatApp?'chatIntro':'intro')));
    const routes=el('nav',null,'wf-chat-company-tabs');routes.setAttribute('aria-label',t('title'));
    const controls=new Map(tabs.map(key=>{
      const control=button(t(key),()=>select(key),'wf-chat-company-tab',tabIcons[key]);
      control.dataset.companyTab=key;routes.append(control);return [key,control];
    }));
    const stage=el('section',null,'wf-chat-company-stage');
    const toolbar=el('div',null,'wf-chat-company-toolbar');
    const status=el('p',null,'wf-chat-company-status');status.setAttribute('role','status');
    const answer=el('div',null,'wf-chat-company-answer');
    const links=el('nav',null,'wf-chat-company-links');links.setAttribute('aria-label',t('shortcuts'));
    stage.append(toolbar,status,answer);wrapper.append(intro,routes,stage,links);host.replaceChildren(wrapper);

    function stopRead(){
      request?.abort();request=null;answer.removeAttribute('aria-busy');
    }
    function cancel(){
      stopRead();rows=null;dataScope='';answer.replaceChildren();status.textContent='';
    }
    function describe(value,label,cls){
      const item=el('div',null,cls);item.append(el('dt',label));
      const number=el('dd',value);number.dir='auto';item.append(number);return item;
    }
    function stamp(payload){
      const date=new Date(payload.liveAt||'');
      if(!Number.isFinite(date.getTime()))return '';
      return t('live')+' · '+readFormat.format(date);
    }
    function orderRow(row){
      const item=el('li');item.dataset.deliveryState=row.state;
      const details=el('div',null,'wf-chat-company-order-details');
      const number=el('strong',row.number||t('missingNumber'));number.dir='auto';
      const day=el('time',dateFormat.format(new Date(row.date+'T00:00:00Z')));day.dateTime=row.date;
      const state=el('span',t(row.state),'wf-chat-company-order-state');
      details.append(number,day,state);item.append(details);
      if(openOrder){
        const open=button(t('openOrder'),()=>{
          if(authorized('orders')&&tab==='orders'&&rows?.includes(row)&&!doc.hidden&&root.navigator.onLine!==false)openOrder(row.id);
        });
        open.setAttribute('aria-label',t('openOrder')+' '+(row.number||t('missingNumber')));
        item.append(open);
      }
      return item;
    }
    function paintOrders(){
      answer.replaceChildren();
      if(tab!=='orders'||!rows||!authorized('orders')||doc.hidden)return;
      const matches=rows.filter(row=>(filter==='all'||row.state===filter)&&(!query||normalized(row.number).includes(query)));
      if(!matches.length){answer.append(el('p',t('emptyOrders'),'wf-chat-company-empty'));return;}
      const list=el('ul',null,'wf-chat-company-orders');
      for(const row of matches.slice(0,limit))list.append(orderRow(row));
      answer.append(list);
      if(matches.length>limit)answer.append(button(t('more'),()=>{
        const previous=limit;limit+=20;paintOrders();
        answer.querySelectorAll('.wf-chat-company-orders button')[previous]?.focus({preventScroll:true});
      }));
    }
    function amount(value){return formatAmount?.(value,language)||root.WFFinanceCore?.amount(value,language)||String(value??'—');}
    function paintFinance(){
      answer.replaceChildren();
      if(tab!=='finance'||!rows||!authorized('finance')||doc.hidden)return;
      if(!rows.length){answer.append(el('p',t('emptyFinance'),'wf-chat-company-empty'));return;}
      const list=el('div',null,'wf-chat-company-finance');
      for(const row of rows){
        const tile=el('article',null,'wf-chat-company-currency');tile.dataset.currency=row.currency;
        const currency=el('h2',row.currency);currency.dir='ltr';
        const figures=el('dl');figures.append(describe(amount(row.income),t('income')),describe(amount(row.expense),t('expense')),describe(amount(row.net),t('net'),'wf-chat-company-net'));
        tile.append(currency,figures);list.append(tile);
      }
      answer.append(list);
    }
    function paintAccess(){
      if(!authorized('access'))return;
      answer.replaceChildren();
      const info=el('dl',null,'wf-chat-company-permissions');
      info.append(describe(t('orderAccess'),t('orders')),describe(t('financeAccess'),t('finance')));
      info.append(describe(t('grants'),t('balances')));
      answer.append(info);
      if(openAccess)answer.append(button(t('manage'),()=>{if(authorized('access')&&!doc.hidden)openAccess();},'wf-chat-company-primary','profile'));
    }
    function orderToolbar(){
      const search=el('input');search.type='search';search.maxLength=120;search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
      search.value=query;search.addEventListener('input',()=>{query=normalized(search.value);limit=20;paintOrders();});
      const group=el('div',null,'wf-chat-company-filters');group.setAttribute('role','group');group.setAttribute('aria-label',t('orders'));
      const buttons=filters.map(key=>{
        const item=button(t(key),()=>{
          filter=key;limit=20;update();paintOrders();
        });item.dataset.deliveryFilter=key;group.append(item);return item;
      });
      function update(){
        for(const item of buttons){
          const key=item.dataset.deliveryFilter,count=rows?.filter(row=>key==='all'||row.state===key).length;
          item.setAttribute('aria-pressed',String(filter===key));
          item.firstElementChild.textContent=t(key)+(count==null?'':' · '+countFormat.format(count));
        }
      }
      const refresh=button(t('refresh'),read,'wf-chat-company-refresh','retry');
      toolbar.replaceChildren(el('p',t('orderHint'),'wf-chat-company-hint'),search,refresh,group);update();
      return update;
    }
    function financeToolbar(){
      const select=el('select');
      for(const month of months){const option=el('option',monthFormat.format(month));option.value=month.toISOString().slice(0,7);select.append(option);}
      select.value=period;select.addEventListener('change',()=>{period=select.value;read();});
      const label=el('label',null,'wf-chat-company-period');label.append(el('span',t('month')),select);
      toolbar.replaceChildren(el('p',t('financeHint'),'wf-chat-company-hint'),label,button(t('refresh'),read,'wf-chat-company-refresh','retry'));
      if(openFinance)toolbar.append(button(t('openFinance'),()=>{if(authorized('finance')&&!doc.hidden)openFinance(period);}));
    }
    let updateFilters=null;
    async function read(){
      const key=tab;
      if(!key||key==='access'||doc.hidden||!authorized(key))return;
      const scope=key==='orders'?key:period;
      if(root.navigator.onLine===false){onOffline();return;}
      if(dataScope===scope)stopRead();else{cancel();updateFilters?.();}
      const task=new AbortController();request=task;answer.setAttribute('aria-busy','true');
      try{
        const payload=await (key==='orders'?readOrders(task.signal):readFinance(period,task.signal));
        if(request!==task||doc.hidden||!authorized(key))return;
        if(!Array.isArray(payload?.items))throw Error('INVALID_RESPONSE');
        rows=payload.items;dataScope=scope;
        status.textContent=stamp(payload);
        key==='orders'?paintOrders():paintFinance();updateFilters?.();
      }catch(error){
        if(request!==task||doc.hidden)return;
        const code=error?.code||error?.message;
        cancel();updateFilters?.();
        if(accessErrors.has(code)){readDenied.add(key);syncRights();return;}
        if(authorized(key))status.textContent=code==='NETWORK'||root.navigator.onLine===false?t('offline'):t('failed');
      }finally{if(request===task){request=null;answer.removeAttribute('aria-busy');}}
    }
    function select(key){
      if(key===tab||!authorized(key))return;
      cancel();tab=key;updateFilters=null;
      for(const [name,button] of controls)button.setAttribute('aria-current',name===key?'page':'false');
      stage.setAttribute('aria-label',t(key));
      toolbar.replaceChildren();
      if(key==='orders')updateFilters=orderToolbar();
      else if(key==='finance')financeToolbar();
      if(key==='access')paintAccess();else read();
    }
    function drawLinks(){
      const items=allowed()?shortcuts?.()||[]:[];
      const signature=JSON.stringify(items.map(({id,label,icon})=>[id,label,icon]));
      if(signature===linkSignature)return;
      linkSignature=signature;
      const previous=links.contains(doc.activeElement)?doc.activeElement.dataset.companyShortcut:null;
      links.replaceChildren();links.hidden=!items.length;
      if(!items.length)return;
      links.append(el('h2',t('shortcuts')));
      const actions=el('div',null,'wf-chat-company-link-actions');
      for(const item of items){
        const shortcut=button(item.label,()=>{
          const fresh=allowed()&&shortcuts?.().find(link=>link.id===item.id);
          if(fresh&&!disposed&&!doc.hidden)fresh.open();
        },null,item.icon);
        shortcut.dataset.companyShortcut=item.id;actions.append(shortcut);
      }
      if(items.length>8){
        const search=el('input');search.type='search';search.autocomplete='off';
        search.placeholder=t('shortcuts');search.setAttribute('aria-label',t('shortcuts'));
        search.oninput=()=>{
          const term=search.value.trim().toLocaleLowerCase(language);
          for(const action of actions.children)action.hidden=!action.textContent.toLocaleLowerCase(language).includes(term);
        };
        links.append(search);
      }
      links.append(actions);
      if(previous)[...actions.children].find(item=>item.dataset.companyShortcut===previous)?.focus({preventScroll:true});
    }
    function syncRights(){
      const permitted=tabs.filter(authorized),nextAccess=permitted.join('|');
      for(const [key,control] of controls)control.hidden=!permitted.includes(key);
      const onDemand=!!root.WFMarkChatApp;
      routes.hidden=permitted.length<(onDemand?1:2);
      drawLinks();
      if(lastAccess===nextAccess&&tab)return;
      lastAccess=nextAccess;
      if(!permitted.includes(tab)){
        tab=null;cancel();updateFilters=null;toolbar.replaceChildren();
        if(onDemand){
          stage.removeAttribute('aria-label');
          for(const control of controls.values())control.setAttribute('aria-current','false');
        }
        else if(permitted.length)select(permitted[0]);
        else{stage.removeAttribute('aria-label');status.textContent=t('locked');}
      }
    }
    function onRights(){readDenied.clear();syncRights();}
    function onData(event){
      const stores=event.detail?.stores;
      if(tab==='orders'&&Array.isArray(stores)&&stores.includes('invoices'))read();
    }
    function onVisibility(){
      if(doc.hidden){cancel();updateFilters?.();return;}
      if(tab==='access'&&authorized('access'))paintAccess();else read();
    }
    function onOffline(){if(tab==='orders'||tab==='finance'){cancel();updateFilters?.();status.textContent=t('offline');}}
    const listeners=[['wf-cloud-session-change',onRights],['wf-account-access-change',onRights],['wf-cloud-data-change',onData],['online',read],['offline',onOffline]];
    function dispose(){
      if(disposed)return;disposed=true;cancel();wrapper.remove();
      for(const [event,handler] of listeners)root.removeEventListener(event,handler);
      doc.removeEventListener('visibilitychange',onVisibility);signal?.removeEventListener('abort',dispose);
    }
    for(const [event,handler] of listeners)root.addEventListener(event,handler);
    doc.addEventListener('visibilitychange',onVisibility);signal?.addEventListener('abort',dispose,{once:true});
    if(signal?.aborted)dispose();else syncRights();
    return dispose;
  }
  root.WFChatCompanyOperationsView=Object.freeze({render,text});
})(globalThis);
