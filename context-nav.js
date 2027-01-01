/* Contextual list filters: relocate existing controls, never duplicate data or handlers. */
(()=>{'use strict';
 const root=document.documentElement;
 const definitions=[['companies','coStatsBar','coTabFilter'],['products','prStatsBar','prTabFilter'],['invoices','invStatsBar','invTabFilter']];
 const entries=definitions.map(([page,id,key])=>{const bar=document.getElementById(id),section=document.getElementById('page-'+page);if(!bar||!section)return null;const anchor=document.createComment('context-filter-home');bar.before(anchor);return {page,bar,section,anchor,key};}).filter(Boolean);
 if(!entries.length)return;
 const compactDock=matchMedia('(max-width:1024px)');
 const dock=document.createElement('nav');dock.id='wfContextNav';dock.hidden=true;
 const home=document.createElement('button');home.type='button';home.className='wf-context-home';home.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 10 9-7 9 7v11h-6v-7H9v7H3Z"/></svg>';home.onclick=()=>{const page=homeRoute();if(page)window.showPage(page);};dock.append(home);document.body.append(dock);
 const quickLinks=window.WFWorkspaceUI&&createQuickLinks();
 function createQuickLinks(){
   const directory=document.getElementById('wf-nav-main');
   if(!directory)return;
   const wordmark=document.querySelector('.navbar .wf-nav-wordmark');
   if(wordmark&&!wordmark.querySelector('bdi'))wordmark.prepend(document.createElement('bdi'));
   const links=document.createElement('nav');
   links.className='mk-quick-links';
   const caption=document.createElement('span');
   home.append(caption);
   links.append(home);
   directory.before(links);
   // An in-memory history of list destinations only. Never retain the record,
   // query, draft, or any identifier from a previous sign-in.
   const defaults=window.WFBusinessApp==='showroom'?['companies','products','invoices']:['invoices','reports','products'];
   const routes=['companies','products','invoices','reports','cashboxes','finance','exchange','cart',
     'invoice-archive','manufacturing','product-costs','cost-analysis','print-history','material-library'];
   let recent=[],session='';
   const nodes=new Map();
   const changes=new MutationObserver(schedule);
   for(const route of routes){
     const section=document.getElementById('page-'+route);
     if(section)changes.observe(section,{attributes:true,attributeFilter:['class']});
   }
   changes.observe(root,{attributes:true,attributeFilter:['data-wf-account-state']});
   changes.observe(directory.closest('#sidebar'),{attributes:true,attributeFilter:['class']});
   function sourceFor(route){
     const access=window.WFAccountAccess;
     if(!access||access.isRevalidating?.()||!access.canRoute(route)||!window.WFBusinessRoutes?.directory(route))return;
     const source=directory.querySelector('.nav-item[data-page="'+route+'"]');
     if(!source||source.disabled||source.dataset.wfNavUnavailable==='true'||source.closest('[data-wf-access-hidden],[aria-disabled=true]'))return;
     const key=access.requiredForElement?.(source),parent=source.parentElement.closest('[data-wf-permission]');
     if((!key||access.can(key))&&(!parent||access.can(parent.dataset.wfPermission)))return source;
   }
   function buttonFor(route,source){
     let button=nodes.get(route);
     if(!button){
       button=document.createElement('button');
       button.type='button';
       button.dataset.page=route;
       const symbol=document.createElement('span');
       symbol.setAttribute('aria-hidden','true');
       symbol.innerHTML=window.WFMarkSectionIcons?.svg(route)||'';
       button.append(symbol,document.createElement('span'));
       button.addEventListener('click',()=>{if(sourceFor(route))window.showPage(route);});
       nodes.set(route,button);
     }
     const name=source.children[1]?.textContent.trim()||source.title;
     if(button.lastElementChild.textContent!==name)button.lastElementChild.textContent=name;
     return button;
   }
   return function refresh(lang,label){
     const state=window.WFAccountAccess?.service?.getSnapshot?.();
     const key=JSON.stringify([state?.workspaceId,state?.currentAccount?.id,state?.currentAccount?.sessionVersion]);
     if(key!==session||root.dataset.wfAccountState==='locked'){recent=[];session=key;}
     const route=document.querySelector('.page.active')?.id.slice(5);
     if(routes.includes(route)&&sourceFor(route))recent=[route,...recent.filter(item=>item!==route)].slice(0,3);
     const title={ar:'وصول سريع',en:'Quick access',fr:'Accès rapide',tr:'Hızlı erişim',ru:'Быстрый доступ'}[lang]||'Quick access';
     if(links.getAttribute('aria-label')!==title)links.setAttribute('aria-label',title);
     if(caption.textContent!==label)caption.textContent=label;
     const list=[home];
     for(const item of new Set([...recent,...defaults])){
       if(item===route)continue;
       const source=sourceFor(item);
       if(source)list.push(buttonFor(item,source));
       if(list.length===3)break;
     }
     if(list.length!==links.children.length||list.some((button,i)=>links.children[i]!==button))links.replaceChildren(...list);
     const hidden=home.hidden&&list.length===1;
     if(links.hidden!==hidden)links.hidden=hidden;
   };
 }
 function homeRoute(){
   const access=window.WFAccountAccess;
   if(window.WFWorkspaceUI)return access?.canRoute('dashboard')?'dashboard':null;
   const page=access?.initialRoute?access.initialRoute('dashboard'):'dashboard';
   return page&&(!access||access.canRoute(page))?page:null;
 }
 let current=null,queued=false;
 function sync(){queued=false;
  if(window.WFAccountAccess?.isRevalidating?.())return;
  const active=entries.find(item=>item.section.classList.contains('active'));
  // The focused business shells retain the actual filters, including their
  // keyboard selection and counts, beside the search field at every width.
  const next=window.WFWorkspaceUI||compactDock.matches?null:active||null;
  const focusedFilter=active?.bar.contains(document.activeElement)?document.activeElement:null;
  if(current!==next){if(current)current.anchor.after(current.bar);current=next;if(current)dock.append(current.bar);}
  if(dock.hidden===!!current)dock.hidden=!current;
  if(focusedFilter&&document.activeElement!==focusedFilter&&focusedFilter.getClientRects().length)focusedFilter.focus({preventScroll:true});
  if(root.classList.contains('wf-context-nav-open')!==!!current)root.classList.toggle('wf-context-nav-open',!!current);
  const lang=root.lang||'ar',labels={ar:['تصنيفات القسم','الرئيسية'],en:['Section filters','Home'],tr:['Bölüm filtreleri','Ana sayfa'],fr:['Filtres de section','Accueil'],ru:['Фильтры раздела','Главная']}[lang]||['Section filters','Home'];
  if(dock.getAttribute('aria-label')!==labels[0])dock.setAttribute('aria-label',labels[0]);
  if(home.getAttribute('aria-label')!==labels[1])home.setAttribute('aria-label',labels[1]);
  if(home.title!==labels[1])home.title=labels[1];
  const homePage=homeRoute();if(home.hidden!==!homePage)home.hidden=!homePage;if(home.disabled!==!homePage)home.disabled=!homePage;
  if(homePage){if(home.getAttribute('data-page')!==homePage)home.setAttribute('data-page',homePage);}else if(home.hasAttribute('data-page'))home.removeAttribute('data-page');
  if(quickLinks)quickLinks(lang,labels[1]);
  if(!active)return;
  const state=typeof S==='object'?S:{};
  active.bar.querySelectorAll('.co-stat-pill').forEach(pill=>{const value=pill.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];const selected=value===(state[active.key]||'all');if(pill.classList.contains('active')!==selected)pill.classList.toggle('active',selected);if(pill.getAttribute('aria-pressed')!==String(selected))pill.setAttribute('aria-pressed',String(selected));});
 }
 // In the accounting shell sync only updates existing destinations and
 // accessibility state. Batch it with route mutations before the first layout.
 function schedule(){
  if(queued)return;
  queued=true;
  if(window.WFBusinessApp==='accounting'&&window.WFWorkspaceUI&&typeof queueMicrotask==='function')queueMicrotask(sync);
  else requestAnimationFrame(sync);
 }
 for(const item of entries){
  item.bar.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    const controls=Array.from(item.bar.querySelectorAll('.co-stat-pill')).filter(pill=>pill.getClientRects().length&&!pill.matches(':disabled,[aria-disabled="true"]'));
    const index=controls.indexOf(event.target);if(index<0)return;
    const forward=(event.key==='ArrowRight')===(getComputedStyle(item.bar).direction==='ltr');
    let nextIndex=(index+(forward?1:-1)+controls.length)%controls.length;
    if(event.key==='Home')nextIndex=0;
    if(event.key==='End')nextIndex=controls.length-1;
    event.preventDefault();controls[nextIndex].focus();
  });
  for(const pill of item.bar.querySelectorAll('.co-stat-pill')){pill.setAttribute('role','button');pill.tabIndex=0;pill.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();pill.click();}});pill.addEventListener('click',schedule);}
  new MutationObserver(schedule).observe(item.section,{attributes:true,attributeFilter:['class']});
 }
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['lang','dir']});
 compactDock.addEventListener('change',schedule);
 window.addEventListener?.('wf-account-access-change',schedule);
 sync();
})();

/* Standalone dashboard shortcuts. Keep the original route owners in charge of
   editors, history and authorization. No dashboard command moves between pages. */
(() => {
  'use strict';
  const app=window.WFBusinessApp;
  if(!window.WFWorkspaceUI)return;
  const root=document.documentElement, dashboard=document.getElementById('page-dashboard');
  if(!dashboard||document.getElementById('wowHomeDock'))return;
  const dock=document.createElement('nav');
  dock.id='wowHomeDock';
  dock.hidden=true;
  // The dock and scroll reserve share the CSS gap. Flutter sets data-wow-safe-frame.
  if(app==='accounting'||app==='showroom'){
    // WebView text scaling can enlarge glyphs without changing CSS breakpoints.
    // Base the layout on the unwrapped capacity, independent of the current rows.
    let dockLayout=0;
    if(typeof ResizeObserver==='function')new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width,visible=dock.querySelectorAll('button:not([hidden])');
      if(dockLayout){cancelAnimationFrame(dockLayout);dockLayout=0;}
      if(!width||!visible.length)return;
      if(app==='accounting'){
        dockWidth=width;
        const labelSize=parseFloat(getComputedStyle(visible[0].lastElementChild).fontSize);
        dockSlot=Math.max(44,labelSize*3.5);
        dockLayout=requestAnimationFrame(()=>{dockLayout=0;alignDock()});return;
      }
      const size=parseFloat(getComputedStyle(visible[0]).fontSize);
      // Retain a touch target and a gap even when WebKit reports the unscaled font size.
      const minSlot=Math.max(50,size*4.3);
      const wrap=visible.length>3&&width<visible.length*minSlot;
      if(wrap!==dock.hasAttribute('data-large-labels'))dockLayout=requestAnimationFrame(()=>{
        dockLayout=0;
        if(dock.isConnected&&!dock.hidden)dock.toggleAttribute('data-large-labels',wrap);
      });
    }).observe(dock);
  }
  const copy={
    dock:['اختصارات الرئيسية','Home shortcuts','Ana sayfa kısayolları','Raccourcis de l’accueil','Быстрые действия'],
    companies:['العملاء','Clients','Müşteriler','Clients','Клиенты'],
    products:['المنتجات','Products','Ürünler','Produits','Товары'],
    cart:['السلة','Cart','Sepet','Panier','Корзина'],
    cashboxes:['الصناديق','Cash','Kasalar','Caisses','Кассы'],
    reports:['التقارير','Reports','Raporlar','Rapports','Отчёты'],
    invoices:['الفواتير','Invoices','Faturalar','Factures','Счета'],
    'global-search':['بحث','Search','Ara','Chercher','Поиск'],
    'select-invoice-type':['فاتورة','Invoice','Fatura','Facture','Счёт'],
    'add-product':['منتج','Product','Ürün','Produit','Товар'],
    issue:['إنشاء فاتورة','New invoice','Yeni fatura','Nouvelle facture','Новый счёт'],
    addInvoice:['بروفورما جديدة','New proforma','Yeni proforma','Nouvelle pro forma','Новая проформа'],
    addProduct:['إضافة منتج','Add product','Ürün ekle','Ajouter un produit','Добавить товар']
  };
  const can=route=>window.WFBusinessRoutes?.directory(route)&&window.WFAccountAccess?.canRoute(route)===true;
  const reading=app==='accounting'?['invoices','companies','products','reports'].map(id=>document.getElementById('page-'+id)).filter(Boolean):[];
  const activeRoute=()=>dashboard.classList.contains('active')?'dashboard':reading.find(page=>page.classList.contains('active'))?.id.slice(5);
  const covered=(inside=false)=>app==='accounting'&&(
    root.matches('.wf-mobile-menu-open,.wf-touch-keyboard-open,[data-wf-dock-keyboard],.wf-booting')||
    !!document.querySelector('dialog[open]'+(inside?':not(#wowQuickCreate)':'')+',.modal-ov.open,.deliver-modal-ov.open,.delete-modal-ov.open,.wf-restore-ov.open,#sidebar.open,#wfHomeDock[open],#wfUnifiedShareOverlay.open:not([hidden]):not([aria-hidden=true]),#wfAppUpdate:not([hidden]):not([aria-hidden=true])'));
  const available=()=>!!activeRoute()&&root.dataset.wfAccountState==='ready'&&
    !window.WFAccountAccess?.isRevalidating?.()&&can('dashboard')&&(activeRoute()==='dashboard'||can(activeRoute()));
  function dockFor(sales){
    const add=sales?'select-invoice-type':'add-product';
    const routes=sales?['companies','products',add,'cart','global-search']:
      app==='accounting'?['cashboxes','reports','companies',add,'invoices','global-search']:['cashboxes','reports',add,'invoices','global-search'];
    const sections=sales?[
      ['saleActions',['select-client-type','select-invoice-type','quick-barcode','cart']],
      ['dailyTools',['calculator','daily-tasks']]
    ]:[
      ['moneyActions',app==='accounting'?['ledger','purchase','operating','custody','boxes']:['purchase','operating','custody','boxes']],
      ['staffActions',['piece','advance','payroll']],
      ['dailyTools',app==='accounting'?['add-product','calculator','select-invoice-type','select-client-type']:['add-product','calculator','finance']]
    ];
    const tools=sections.flatMap(([,keys])=>keys);
    return {add,routes,tools,sections};
  }
  let profile=app||'accounting';
  let {add,routes,tools,sections}=dockFor(profile==='showroom');
  const tasks={
    custody:['finance','ledger'],purchase:['finance','ledger'],operating:['finance','ledger'],
    piece:['payroll','attendance'],advance:['payroll','attendance']
  };
  // The account guard checks a page route, while several commands share that page.
  const toolRoute=key=>tasks[key]?.[0]||((key==='boxes'||key==='ledger')?'finance':key==='calculator'?'exchange':key);
  Object.assign(copy,{
    dashboard:['الرئيسية','Home','Ana sayfa','Accueil','Главная'],
    more:['المزيد','More','Diğer','Plus','Ещё'],
    first:['الأولى','First','İlk','Début','В начало'],
    ledger:['سجل الحركات','Ledger','Hesap hareketleri','Journal','Журнал'],
    quick:['إضافة سريعة','Quick actions','Hızlı işlemler','Actions rapides','Быстрые действия'],
    create:['إضافة','Add','Ekle','Ajouter','Создать'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    up:['للأعلى','Top','Başa','Haut','Вверх'],
    down:['للأسفل','End','Sona','Bas','Вниз'],
    'select-client-type':['عميل جديد','New customer','Yeni müşteri','Nouveau client','Новый клиент'],
    'quick-barcode':['مسح باركود','Scan barcode','Barkod tara','Scanner un code','Сканировать код'],
    'daily-tasks':['مهام اليوم','Today’s tasks','Günlük görevler','Tâches du jour','Задачи на сегодня'],
    calculator:['حاسبة العملات','Currency calculator','Döviz hesaplama','Calcul de change','Конвертер валют'],
    boxes:['الصناديق','Cashboxes','Kasalar','Caisses','Кассы'],
    custody:['عهدة','Custody','Emanet','Avance de frais','Под отчёт'],
    purchase:['دفعة مشتريات','Purchase payment','Alım ödemesi','Régler un achat','Оплата закупки'],
    operating:['مصروف تشغيلي','Operating expense','İşletme gideri','Frais courants','Текущие расходы'],
    piece:['إنتاج بالقطعة','Piecework','Parça başı iş','Travail à la pièce','Сдельная работа'],
    advance:['سلفة عامل','Pay advance','Avans','Avance sur salaire','Аванс'],
    finance:['سجل الحركات','Ledger','Hesap hareketleri','Journal','Операции'],
    saleActions:['العملاء والمبيعات','Customers and sales','Müşteriler ve satış','Clients et ventes','Клиенты и продажи'],
    moneyActions:['الدفعات والمصروفات','Payments and expenses','Ödemeler ve giderler','Paiements et dépenses','Платежи и расходы'],
    staffActions:['العمال والرواتب','Staff and payroll','Personel ve bordro','Personnel et paie','Сотрудники и зарплата'],
    dailyTools:['أدوات اليوم','Daily tools','Günlük araçlar','Outils du jour','Ежедневные задачи'],
    payroll:['كشف الرواتب','Payroll','Bordro','Paie','Зарплата']
  });
  const label=key=>copy[key][['ar','en','tr','fr','ru'].indexOf(root.lang)]||copy[key][1];
  const names={'select-invoice-type':app==='accounting'?'issue':'addInvoice','add-product':'addProduct'};
  const paths={
    custody:'M3 7h18v13H3zM8 7V4h8v3M3 12h18m-11 0v2h4v-2',
    boxes:'M3 6l9-4 9 4v2H3zM6 11v7m6-7v7m6-7v7M3 21h18',
    purchase:'M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1M12 4h5m-2.5-2.5v5',
    operating:'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 10h6m-6 4h4',
    piece:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5V14',
    advance:'M3 17h4l4 3h7l4-4c-1-1-2-1-3 0l-2 1h-5m-9-4h7l4 2h2a2 2 0 010 2M15 3a4 4 0 100 8 4 4 0 100-8Z',
    calculator:'M7 2h10a3 3 0 013 3v14a3 3 0 01-3 3H7a3 3 0 01-3-3V5a3 3 0 013-3ZM8 7h8M8 12h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4 0h.1',
    'select-client-type':'M9 4a4 4 0 100 8 4 4 0 100-8ZM2 21v-2a5 5 0 015-5h4a5 5 0 015 5v2M19 7v6m-3-3h6',
    'select-invoice-type':'M5 3h10l4 4v14H5zM9 9h4m-1 4v5m-2.5-2.5h5',
    'add-product':'M12 3l9 5-9 5-9-5zM3 8v9l9 5m0-9v9m6-8v7m-3.5-3.5h7',
    'quick-barcode':'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4m4-8v8m3-8v8m4-8v8m3-8v8',
    'daily-tasks':'M5 4h14v17H5zM9 2v4m6-4v4m-6 7 2 2 5-5',
    up:'M5 11l7-7 7 7m-7-7v16',down:'M5 13l7 7 7-7m-7 7V4',close:'M6 6l12 12M18 6 6 18',
    payroll:'M4 6h16v13H4zM8 10h8m-8 5h4M8 3v5m8-5v5',
    more:'M5 12h.1m6.9 0h.1m6.9 0h.1M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0',
    first:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5M12 7v5l3 2',
    ledger:'M5 3h15v18H5zM9 3v18m3-13h5m-5 4h5m-5 4h3',
    finance:'M3 5h18v15H3zM3 10h18M8 10v10M12 15h5'
  };
  function icon(key){
    return paths[key]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+paths[key]+'"/></svg>':window.WFMarkSectionIcons?.svg(key)||'';
  }
  const allowedTool=key=>{
    const owner=toolRoute(key),registry=window.WFModules;
    // These editors are authorized subroutes, not sidebar directory entries.
    if(app==='accounting'&&(key==='select-invoice-type'||key==='select-client-type')){
      const customer=key==='select-client-type';
      return (!customer||activeRoute()==='companies')&&can(customer?'companies':'invoices')&&window.WFAccountAccess?.canRoute(key)===true;
    }
    if(!can(owner))return false;
    if(key==='payroll'&&app==='accounting'&&!registry?.can('payroll.view'))return false;
    if(key==='calculator')return typeof window.openCurrCalc==='function';
    if(key==='boxes'||key==='ledger')return registry?.can('finance.view')===true;
    return !tasks[key]||registry?.can(owner+'.view')===true&&registry.can(owner+'.edit')===true;
  };
  const sheet=document.createElement('dialog'),head=document.createElement('header'),heading=document.createElement('h2');
  const exit=document.createElement('button'),grid=document.createElement('div');
  sheet.id='wowQuickCreate';
  if(app==='accounting')sheet.setAttribute('data-wf-own-press','');
  heading.id='wowQuickTitle';
  sheet.setAttribute('aria-labelledby',heading.id);
  exit.type='button';exit.innerHTML=icon('close');
  head.append(heading,exit);sheet.append(head,grid);
  document.body.append(sheet);
  // On supporting WebViews keep the action menu in the native top layer
  // without toggling document-wide modal inertness and dialog[open] rules.
  // Older engines retain the modal and its native interaction handling.
  const floating=app==='accounting'&&typeof sheet.showPopover==='function'&&
    typeof sheet.hidePopover==='function'&&CSS.supports('selector(:popover-open)')&&CSS.supports('overlay:auto');
  const isFanOpen=()=>floating?sheet.hasAttribute('data-quick-open'):sheet.open;
  let releaseShield;
  function finishPopover(){
    if(!isFanOpen())return;
    releaseShield?.();releaseShield=null;
    sheet.removeAttribute('data-quick-open');
    dock.removeAttribute('data-fan-covered');
    sheet.dispatchEvent(new Event('close'));
  }
  function dismiss(){
    if(!isFanOpen())return;
    if(!floating){sheet.close();return}
    if(sheet.matches(':popover-open'))sheet.hidePopover();
    finishPopover();
  }
  if(floating){
    sheet.popover='manual';
    sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
    sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
    sheet.addEventListener('toggle',()=>{if(!sheet.matches(':popover-open'))finishPopover()});
    const outside=e=>isFanOpen()&&!sheet.contains(e.target);
    const stop=e=>{
      if(!outside(e))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.type==='click')dismiss();
    };
    sheet.addEventListener('beforetoggle',event=>{
      if(event.newState!=='open')return;
      const types=['pointerdown','mousedown','click','wheel','touchmove'];
      for(const type of types)document.addEventListener(type,stop,{capture:true,passive:false});
      releaseShield=()=>{for(const type of types)document.removeEventListener(type,stop,true)};
    });
    document.addEventListener('focusin',event=>{
      if(!outside(event))return;
      if(event.target.closest('dialog[open],.modal-ov.open')){restore=null;dismiss();return}
      exit.focus({preventScroll:true});
    },true);
    document.addEventListener('keydown',event=>{
      if(!isFanOpen())return;
      if(event.key==='Tab'){
        const items=[...sheet.querySelectorAll('button:not([hidden]):not(:disabled)')];
        const index=items.indexOf(document.activeElement);
        event.preventDefault();
        items[(index+(event.shiftKey?-1:1)+items.length)%items.length]?.focus({preventScroll:true});
      }else if(event.key==='Escape'){event.preventDefault();dismiss()}
      // Allow native button activation, suppress shortcuts for the page behind.
      event.stopImmediatePropagation();
    },true);
    window.addEventListener('pagehide',dismiss);
  }
  exit.addEventListener('click',dismiss);
  sheet.addEventListener('click',e=>{
    if(app==='accounting'&&isFanOpen()&&!e.target.closest('button')){dismiss();return;}
    if(e.target===sheet){
      const r=sheet.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
    }
  });
  grid.addEventListener('click',event=>{
    const target=event.target.closest('button[data-quick-action]');
    if(!isFanOpen()||!target)return;
    const key=target.dataset.quickAction;
    // Re-check at activation too. A role or session may change while reading.
    const ok=available()&&!covered(true)&&tools.includes(key)&&target.dataset.quickRoute===toolRoute(key)&&allowedTool(key);
    restore=null;
    dismiss();
    if(!ok)return;
    if(key==='calculator')return window.openCurrCalc('usd-try');
    const job=tasks[key];
    if(key==='boxes'||key==='ledger')return window.WFModules.open('finance',{tab:key});
    if(job)return window.WFModules.open(job[0],{tab:job[1],action:key});
    window.showPage(key);
  });
  let restore=null;
  sheet.addEventListener('close',()=>{
    if(isFanOpen())return;
    const saved=restore;restore=null;
    dock.querySelector('.wow-create')?.setAttribute('aria-expanded','false');
    if(!saved)return;
    requestAnimationFrame(()=>{
      if((document.activeElement!==document.body&&!sheet.contains(document.activeElement))||isFanOpen()||covered()||!available()||activeRoute()!==saved.route||
         root.dataset.wfAccountState!=='ready'||!saved.button?.isConnected||saved.button.hidden)return;
      saved.button.focus({preventScroll:true});
    });
  });
  let fanKey='',mountedFanKey='',firstPage=null,fanPage=0;
  function prepareTools(choices,font,viewport,warm=false){
    const compact=app==='accounting';
    if(!warm){
      if(heading.textContent!==label('quick'))heading.textContent=label('quick');
      if(exit.getAttribute('aria-label')!==label('close'))exit.setAttribute('aria-label',label('close'));
    }
    if(compact){
      // Reuse the controls only, never cache an authorization decision.
      const key=[activeRoute(),root.lang,root.dir,viewport.w,viewport.h,font,...choices].join('|');
      if(!warm&&key===mountedFanKey&&fanPage===0)return;
      if(key===fanKey&&firstPage){
        if(!warm)firstPage();
        return;
      }
      fanKey=key;
    }
    const preparedKey=fanKey;
    const content=document.createDocumentFragment();
    // Render only actions from the current authenticated route.
    const priority=({companies:['select-client-type','select-invoice-type'],products:['add-product','select-invoice-type'],
      reports:['ledger','boxes'],invoices:['select-invoice-type','ledger']})[activeRoute()]||['select-invoice-type','add-product','operating'];
    const ordered=[...new Set([...priority,...choices])];
    for(const [group,keys] of compact?[['quick',ordered]]:sections){
      const visible=keys.filter(key=>choices.includes(key));
      if(!visible.length)continue;
      const title=document.createElement('h3');
      title.textContent=label(group);
      if(!compact)content.append(title);
      for(const key of visible){
        const button=document.createElement('button'),symbol=document.createElement('span');
        button.type='button';button.dataset.quickAction=key;button.dataset.quickRoute=toolRoute(key);
        symbol.innerHTML=icon(key);symbol.setAttribute('aria-hidden','true');
        button.append(symbol,document.createTextNode(label(names[key]||key)));
        if(!compact&&visible.length%2&&key===visible.at(-1))button.dataset.quickWide='';
        content.append(button);
      }
    }
    if(compact){
      // A single arc at a time. Extra commands never occupy hidden hit areas.
      const rowWidth=Math.min(618,viewport.w-16);
      const perPage=Math.max(3,Math.min(5,Math.floor(rowWidth/Math.max(60,font*3.72))));
      const actions=[...content.children],step=actions.length>perPage?perPage-1:perPage;
      const max=Math.ceil(actions.length/step);
      const more=document.createElement('button'),symbol=document.createElement('span'),caption=document.createElement('span');
      more.type='button';more.className='wow-arc-next';symbol.setAttribute('aria-hidden','true');
      more.append(symbol,caption);
      for(const button of actions){
        const text=document.createElement('span');
        const title=button.lastChild.textContent;
        button.setAttribute('aria-label',title);
        const brief={issue:'فاتورة',addProduct:'منتج',operating:'مصروف',ledger:'السجل',purchase:'مشتريات',piece:'إنتاج',advance:'سلفة',payroll:'الرواتب',calculator:'الصرف'};
        text.textContent=root.lang==='ar'&&rowWidth<480?brief[names[button.dataset.quickAction]||button.dataset.quickAction]||title:title;
        button.lastChild.replaceWith(text);
      }
      function fan(page){
        mountedFanKey=preparedKey;
        fanPage=page;
        const row=document.createElement('div');
        const buttons=actions.slice(page*step,(page+1)*step);
        if(max>1){
          const last=page===max-1;
          symbol.innerHTML=icon(last?'first':'more');
          caption.style.visibility=last?'visible':'hidden';
          caption.textContent=label(last?'first':'more');
          more.setAttribute('aria-label',caption.textContent+' · '+(page+1)+' / '+max);
          more.onclick=()=>{fan((page+1)%max);more.focus({preventScroll:true})};
          buttons.push(more);
        }
        const count=buttons.length;
        const arc=count<3?0:Math.min(viewport.h*0.24,Math.round((count-1)*(rowWidth<450?19:27)));
        row.className='wow-arc';
        row.style.setProperty('--arc-height',arc+'px');
        buttons.forEach((button,slot)=>{
          const offset=count>1?2*slot/(count-1)-1:0;
          button.style.setProperty('--arc-offset',Math.round(arc*offset*offset)+'px');
          button.style.setProperty('--arc-step',Math.round(-offset*36)+'px');
          row.append(button);
        });
        grid.replaceChildren(row);
      }
      // Keep idle work detached. Body selectors can invalidate every page
      // even when the dialog and all its children are hidden.
      firstPage=()=>fan(0);
      if(!warm)firstPage();
    }else grid.replaceChildren(content);
  }
  let preparing=false;
  function warmFan(){
    if(app!=='accounting'||preparing||isFanOpen()||dock.hidden||typeof requestIdleCallback!=='function')return;
    preparing=true;
    requestIdleCallback(()=>{
      preparing=false;
      if(isFanOpen()||dock.hidden||!available()||covered()||dock.dataset.forPage!==activeRoute())return;
      const choices=tools.filter(allowedTool);
      if(choices.length)prepareTools(choices,parseFloat(getComputedStyle(root).fontSize),{w:innerWidth,h:innerHeight},true);
    });
  }
  function openTools(touch){
    if(isFanOpen()||covered())return;
    const compact=app==='accounting';
    const choices=tools.filter(allowedTool);
    if(!choices.length){sync();return;}
    if(compact){
      const button=dock.querySelector('.wow-create');
      restore={button,route:activeRoute()};
      const anchor=button.getBoundingClientRect();
      // Take one geometry snapshot before writing the dialog. Reading
      // innerWidth/Height between style writes forces extra WebView layouts.
      const viewport={w:innerWidth,h:innerHeight};
      prepareTools(choices,parseFloat(getComputedStyle(root).fontSize),viewport);
      sheet.style.setProperty('--quick-from-x',Math.round(anchor.left+anchor.width/2-viewport.w/2)+'px');
      sheet.style.setProperty('--quick-from-y',Math.round((anchor.top-viewport.h/2)*.42)+'px');
      sheet.style.setProperty('--quick-return-y',Math.max(0,Math.round(anchor.top+anchor.height/2-viewport.h+Math.min(68,Math.max(12,viewport.h*.065))+27))+'px');
      button.setAttribute('aria-expanded','true');
    }else{
      prepareTools(choices,0);
      sheet.scrollTop=0;
    }
    if(floating){
      sheet.showPopover();
      sheet.setAttribute('data-quick-open','');
      dock.setAttribute('data-fan-covered','');
      if(touch){
        const launch=restore;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(restore===launch&&isFanOpen()&&!sheet.contains(document.activeElement))
            exit.focus({preventScroll:true});
        }));
      }else exit.focus({preventScroll:true});
    }else sheet.showModal();
    if(!compact)window.WFNavigationMotion?.reveal(sheet);
  }
  if(app==='accounting'){
    window.addEventListener('resize',dismiss,{passive:true});
    document.addEventListener('keydown',event=>{
      if(isFanOpen()&&event.key==='Escape'){event.preventDefault();dismiss();}
    });
  }
  let dockIntent;
  function afterSessionCheck(button,route,activate){
    const access=window.WFAccountAccess;
    const accountScope=()=>{
      const state=access.service?.getSnapshot?.();
      return state?.currentAccount?[state.currentAccount.id,state.workspaceId,state.authGeneration,state.sessionVersion].join('|'):'';
    };
    const scope=accountScope(),page=activeRoute();
    if(!scope||!page||!access.whenRevalidated)return;
    const intent={deadline:performance.now()+4000};
    dockIntent=intent;
    void access.whenRevalidated().then(()=>{
      if(dockIntent!==intent)return;
      dockIntent=null;
      if(performance.now()>intent.deadline||document.hidden||scope!==accountScope()||page!==activeRoute()||
          !button.isConnected||button.dataset.wowRoute!==route||button.hidden||dock.hidden||covered()||!available())return;
      activate();
    }).catch(()=>{if(dockIntent===intent)dockIntent=null;});
  }
  const makeButton=route=>{
    const button=document.createElement('button'),symbol=document.createElement('span');
    button.type='button';
    button.dataset.wowRoute=route;
    symbol.setAttribute('aria-hidden','true');
    if(route===add){
      if(app==='accounting')button.setAttribute('data-wf-own-press','');
      button.className='wow-create';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',sheet.id);
      symbol.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>';
    }else symbol.innerHTML=window.WFMarkSectionIcons?.svg(route)||'';
    if(route==='cart')symbol.append(document.createElement('bdi'));
    button.append(symbol,document.createElement('span'));
    button.addEventListener('click',event=>{
      if(covered()||button.hidden||dock.hidden||app==='accounting'&&dock.dataset.forPage!==activeRoute())return;
      const touch=event.pointerType==='touch';
      const activate=()=>{
        if(!available()||!button.getClientRects().length)return;
        if(route===add){openTools(touch);return;}
        if(!can(route))return;
        if(app==='accounting'&&route===activeRoute()){
          window.scrollTo({top:0,behavior:'instant'});return;
        }
        window.showPage(route);
        if(route==='global-search')document.querySelector('#page-global-search.active #wfGlobalSearchInput')?.focus({preventScroll:true});
      };
      if(window.WFAccountAccess?.isRevalidating?.()&&!isFanOpen()){
        // Record only the request to show an authorized screen or menu.
        afterSessionCheck(button,route,activate);
        return;
      }
      dockIntent=null;
      activate();
    });
    return button;
  };
  let buttons=routes.map(makeButton);
  dock.append(...buttons);
  const home=app==='accounting'?makeButton('dashboard'):null;
  if(home){
    home.hidden=true;
    home.firstElementChild.innerHTML=icon('dashboard')||'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/></svg>';
    dock.append(home);
  }
  const jump=document.createElement('button'),arrow=document.createElement('span'),caption=document.createElement('span');
  jump.id='wowJump';jump.type='button';jump.hidden=true;
  jump.append(arrow,caption);dock.append(jump);
  // Allocate equal tracks on either side of Add, even for a partially
  // authorized account. Very narrow or enlarged layouts get two rows.
  let dockWidth=0,dockSlot=44;
  function alignDock(){
    if(!home||dock.hidden)return;
    const shown=[...buttons,home,jump].filter(b=>!b.hidden);
    const center=shown.find(b=>b.classList.contains('wow-create'));
    const sides=shown.filter(b=>b!==center);
    const compact=sides.length>4&&dockWidth>0&&dockWidth<(7*dockSlot+6);
    const tracks=compact?5:Math.max(3,2*Math.ceil(sides.length/2)+1);
    const middle=(tracks+1)/2;
    const assign=(button,column,row)=>{
      const area=row+' / '+column;
      if(button.dataset.dockArea!==area){
        button.dataset.dockArea=area;
        button.style.gridArea=area;
      }
    };
    const cols='repeat('+tracks+',minmax(0,1fr))';
    if(dock.style.getPropertyValue('--dock-columns')!==cols)dock.style.setProperty('--dock-columns',cols);
    dock.toggleAttribute('data-wrapped-dock',compact);
    if(center)assign(center,middle,1);
    sides.forEach((button,i)=>{
      if(compact&&i>=4){assign(button,i===4?2:4,2);return}
      const pos=i+1;
      assign(button,pos>=middle&&center?pos+1:pos,1);
    });
  }
  let extent=0,frame=0,intent=null,settle;
  function drawProgress(){
    frame=0;
    if(!extent||dock.hidden||jump.hidden||isFanOpen())return;
    const ratio=Math.min(1,Math.max(0,window.scrollY/extent));
    if(intent==='up'&&ratio<.005||intent==='down'&&ratio>.995)intent=null;
    const next=(intent?intent==='down':ratio>.45)?'up':'down';
    if(jump.dataset.direction!==next||caption.textContent!==label(next)){
      jump.dataset.direction=next;arrow.innerHTML=icon(next);caption.textContent=label(next);
      jump.setAttribute('aria-label',label(next));
    }
    const value=ratio.toFixed(3);
    if(jump.style.getPropertyValue('--wow-progress')!==value)jump.style.setProperty('--wow-progress',value);
  }
  const scroll=()=>{if(!dock.hidden&&!jump.hidden&&!frame)frame=requestAnimationFrame(drawProgress);};
  function measure(){
    // The jump action belongs to the dashboard only. Reading scrollHeight
    // from a just-mounted ledger would force style and layout for that entire list.
    if(isFanOpen()||dock.hidden||!dashboard.classList.contains('active'))return;
    extent=Math.max(0,document.scrollingElement.scrollHeight-window.innerHeight);
    if(jump.hidden!==(extent<90)){jump.hidden=extent<90;alignDock()}
    scroll();
  }
  jump.addEventListener('click',()=>{
    if(!available()||!dashboard.classList.contains('active')||covered()||jump.hidden||!jump.getClientRects().length)return;
    const reduced=root.dataset.wfMotion==='reduced'||root.hasAttribute('data-wf-calm')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    intent=jump.dataset.direction;
    // Returning to the dashboard may move the main margin without changing
    // the observed dashboard box. Clamp to the live document end on the
    // deliberate jump only, never on every scroll event.
    if(intent==='down'&&app==='accounting')extent=Math.max(0,document.scrollingElement.scrollHeight-window.innerHeight);
    const top=intent==='up'?0:extent;
    // A long fling across high-DPI WebView tiles can arrive ahead of raster.
    // Jump directly to the destination. Keep short, native swipes untouched.
    const distant=app==='accounting'&&Math.abs(top-window.scrollY)>window.innerHeight;
    window.scrollTo({top,behavior:reduced||distant?'instant':'smooth'});
    clearTimeout(settle);
    settle=setTimeout(()=>{intent=null;scroll();},850);
    scroll();
  });
  function interruptJump(){
    if(!intent)return;
    clearTimeout(settle);intent=null;scroll();
  }
  // A deliberate swipe or wheel takes precedence over the last jump.
  window.addEventListener('wheel',interruptJump,{passive:true});
  window.addEventListener('touchmove',interruptJump,{passive:true});
  window.addEventListener('pagehide',interruptJump);
  window.addEventListener('scroll',scroll,{passive:true});
  let pendingMeasure=0;
  function scheduleMeasure(){
    if(!pendingMeasure)pendingMeasure=requestAnimationFrame(()=>{pendingMeasure=0;measure()});
  }
  window.addEventListener('resize',scheduleMeasure,{passive:true});
  if(typeof ResizeObserver==='function'){
    const resize=new ResizeObserver(scheduleMeasure);
    resize.observe(dashboard);resize.observe(dock);
  }
  document.body.append(dock);
  function sync(){
    const workspace=app||root.dataset.markWorkspace;
    const routeNow=activeRoute();
    if(app==='accounting'&&dock.dataset.forPage!==routeNow){
      if(isFanOpen()){restore=null;dismiss()}
      dock.dataset.forPage=routeNow||'';
      root.toggleAttribute('data-wow-reading-dock',!!routeNow&&routeNow!=='dashboard');
      if(routeNow!=='dashboard'){if(!jump.hidden)jump.hidden=true;intent=null}
      else if(extent>=90&&jump.hidden)jump.hidden=false;
    }
    if(app==='accounting'&&!routeNow){
      if(isFanOpen())dismiss();
      root.removeAttribute('data-wow-home-dock');
      if(!dock.hidden)dock.hidden=true;
      return;
    }
    if(workspace&&profile!==workspace){
      if(isFanOpen())dismiss();
      profile=workspace;
      ({add,routes,tools,sections}=dockFor(profile==='showroom'));
      buttons=routes.map(makeButton);
      dock.replaceChildren(...buttons,jump);
    }
    // Keep the dock's touch targets in place during a foreground identity
    // check. Actions still recheck the current session before opening anything.
    if(window.WFAccountAccess?.isRevalidating?.()&&!dock.hidden&&root.dataset.wfAccountState==='ready')return;
    const ready=available()&&!!workspace;
    if(home){
      const hide=!ready||routeNow==='dashboard',title=label('dashboard');
      if(home.hidden!==hide)home.hidden=hide;
      if(home.lastElementChild.textContent!==title)home.lastElementChild.textContent=title;
      if(home.title!==title)home.title=title;
      for(const button of buttons){
        if(routeNow===button.dataset.wowRoute){
          if(button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');
        }else if(button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
      }
    }
    if(isFanOpen()&&(!ready||[...grid.querySelectorAll('button[data-quick-action]')].some(b=>!allowedTool(b.dataset.quickAction))))dismiss();
    if(dock.getAttribute('aria-label')!==label('dock'))dock.setAttribute('aria-label',label('dock'));
    let count=home&&!home.hidden?1:0;
    for(const button of buttons){
      const route=button.dataset.wowRoute;
      const allowed=ready&&(route===add?tools.some(allowedTool):can(route));
      if(button.hidden===allowed)button.hidden=!allowed;
      let name=label(route===add?'quick':route);
      if(route==='cart'){
        const qty=allowed&&typeof QBL_CART==='object'?QBL_CART?.items?.reduce((total,item)=>total+item.qty,0):0;
        const badge=button.querySelector('bdi');
        const amount=qty>99?'99+':qty>0?String(qty):'';
        if(badge.textContent!==amount)badge.textContent=amount;
        if(qty>0)name+=' · '+qty;
      }
      const caption=label(route===add?'create':route);
      if(button.lastElementChild.textContent!==caption)button.lastElementChild.textContent=caption;
      if(button.getAttribute('aria-label')!==name)button.setAttribute('aria-label',name);
      if(button.title!==name)button.title=name;
      if(allowed)count++;
    }
    if(dock.hidden!==!count)dock.hidden=!count;
    root.toggleAttribute('data-wow-home-dock',!!count);
    if(count&&ready){alignDock();warmFan()}
    // Only a real size change needs a geometry pass. Page activation
    // is already observed above, including a return from a hidden route.
    if(count&&(app!=='accounting'||routeNow==='dashboard'&&typeof ResizeObserver!=='function'))scheduleMeasure();
  }
  // Watch only page activation and session changes. Live cards can re-render
  // independently without rebuilding the bar or losing keyboard focus.
  const changes=new MutationObserver(sync);
  for(const page of [dashboard,...reading])changes.observe(page,{attributes:true,attributeFilter:['class']});
  changes.observe(root,{attributes:true,attributeFilter:['lang','data-wf-account-state','data-mark-workspace']});
  // A long translation or larger system text can add a second line. Preserve
  // the last measured gap under temporary overlays to avoid jumping the page.
  if(typeof ResizeObserver==='function')new ResizeObserver(([entry])=>{
    const height=entry.borderBoxSize?.[0]?.blockSize||dock.offsetHeight;
    const value=Math.ceil(height)+'px';
    if(height&&root.style.getPropertyValue('--wow-dock-height')!==value)requestAnimationFrame(()=>{
      if(!dock.hidden&&dock.isConnected)root.style.setProperty('--wow-dock-height',value);
    });
  }).observe(dock);
  for(const event of ['wf-account-access-change','wf-cloud-session-change','pageshow'])window.addEventListener(event,sync);
  if(app!=='accounting')window.addEventListener('wf-cart-state',sync);
  sync();
})();

/* One curved dock, with controls belonging to the current section. Saves and
   choices click the original controls, preserving validation and busy guards. */
(() => {
  'use strict';
  const nav=document.getElementById('bottomNav');
  if(!nav || nav.dataset.wfContextReady)return;
  if(window.WFWorkspaceUI){
    // Keep the legacy nodes for shell compatibility. Do not dock page-owned
    // commands. Editors normally delegate their only Save and Cancel controls
    // to this dock, so surface the same action controller beside their title.
    nav.hidden=true;
    nav.inert=true;
    let row,primary,cancel,status;
    const syncEditor=()=>{
      const controller=window.WFSettingsActions;
      const state=controller?.getState();
      const dialog=document.getElementById('wfSettingsDialog');
      if(!dialog||!state?.open)return;
      if(!row){
        row=document.createElement('div');
        row.className='mk-editor-commands';
        status=document.createElement('span');
        status.setAttribute('role','status');
        status.setAttribute('aria-atomic','true');
        row.append(status);
        const command=name=>{
          const button=document.createElement('button');
          button.type='button';
          button.dataset.command=name;
          button.addEventListener('click',()=>controller.run(name));
          row.append(button);
          return button;
        };
        cancel=command('cancel');
        primary=command('primary');
        dialog.querySelector(':scope > header').after(row);
      }
      row.dataset.state=state.state;
      if(status.textContent!==state.message)status.textContent=state.message;
      if(primary.textContent!==state.primaryLabel)primary.textContent=state.primaryLabel;
      if(cancel.textContent!==state.cancelLabel)cancel.textContent=state.cancelLabel;
      cancel.hidden=!state.editable;
      cancel.disabled=!controller.canRun('cancel');
      primary.disabled=!controller.canRun('primary');
      primary.setAttribute('aria-busy',String(state.busy));
      if(state.state==='leave'&&document.activeElement!==primary){
        (primary.disabled?cancel:primary).focus({preventScroll:true});
      }
    };
    window.addEventListener('wf-settings-actions-change',syncEditor);
    syncEditor();
    return;
  }
  const root=document.documentElement;
  const buttons=Array.from({length:5},(_,i)=>document.getElementById('bnav-'+i));
  if(buttons.some(button=>!button))return;
  nav.dataset.wfContextReady='true';
  const localeOrder=['ar','en','tr','fr','ru'];
  const words={
    navigation:['تنقّل القسم','Section navigation','Bölüm menüsü','Navigation de section','Навигация раздела'],
    home:['الرئيسية','Home','Ana sayfa','Accueil','Главная'],
    top:['للأعلى','Top','Yukarı','En haut','Наверх'],
    back:['رجوع','Back','Geri','Retour','Назад'],
    menu:['القائمة','Menu','Menü','Menu','Меню'],
    companies:['العملاء','Clients','Müşteriler','Clients','Клиенты'],
    products:['المنتجات','Products','Ürünler','Produits','Товары'],
    invoices:['الفواتير','Invoices','Faturalar','Factures','Счета'],
    packageLabels:['إتيكيت الطرود','Package labels','Koli etiketleri','Étiquettes de colis','Этикетки упаковок'],
    productCosts:['الكلفة','Product costs','Maliyetler','Coûts','Себестоимость'],
    invoiceArchive:['الأرشيف','Archive','Arşiv','Archives','Архив'],
    printHistory:['سجل الطباعة','Print history','Baskı geçmişi','Historique','История печати'],
    purchasePlanner:['طلب المورد','Supplier order','Tedarikçi siparişi','Commande fournisseur','Заказ поставщику'],
    purchaseFollowup:['متابعة التوريد','Order follow-up','Tedarik takibi','Suivi des commandes','Отслеживание поставок'],
    printTicket:['طباعة البطاقة','Print ticket','Fişi yazdır','Imprimer la fiche','Печать задания'],
    printLabels:['طباعة','Print labels','Yazdır','Imprimer','Печать'],
    reports:['التقارير','Reports','Raporlar','Rapports','Отчёты'],
    exchange:['الصرف','Rates','Döviz','Taux','Курсы'],
    cashboxes:['الصناديق','Cashboxes','Kasalar','Caisses','Кассы'],
    settings:['الإعدادات','Settings','Ayarlar','Réglages','Настройки'],
    addClient:['إضافة عميل','Add client','Müşteri ekle','Nouveau client','Новый клиент'],
    addProduct:['إضافة منتج','Add product','Ürün ekle','Nouveau produit','Новый товар'],
    newInvoice:['فاتورة جديدة','New invoice','Yeni fatura','Nouvelle facture','Новый счёт'],
    statement:['كشف حساب','Statement','Hesap özeti','Relevé','Выписка'],
    search:['بحث','Search','Ara','Rechercher','Поиск'],
    external:['خارجي','Export','İhracat','Export','Экспорт'],
    retail:['مفرق','Retail','Perakende','Détail','Розница'],
    wholesale:['جملة','Wholesale','Toptan','Gros','Опт'],
    save:['حفظ','Save','Kaydet','Enregistrer','Сохранить'],
    reset:['تفريغ','Reset','Temizle','Effacer','Очистить'],
    types:['اختيار النوع','Choose type','Tür seç','Choisir le type','Выбрать тип'],
    changeType:['تغيير النوع','Change type','Tür değiştir','Changer le type','Сменить тип'],
    preview:['معاينة','Preview','Önizleme','Aperçu','Просмотр'],
    payment:['إضافة دفعة','Add payment','Ödeme ekle','Ajouter paiement','Добавить платёж'],
    movement:['حفظ الحركة','Save entry','Hareket kaydet','Enregistrer','Записать'],
    calculator:['الحاسبة','Calculator','Hesapla','Calculatrice','Калькулятор'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    scan:['باركود','Scan','Tara','Scanner','Сканировать'],
    browse:['تصفّح','Browse','Ürünler','Parcourir','Каталог'],
    cart:['السلة','Cart','Sepet','Panier','Корзина'],
    addCart:['أضف للسلة','Add to cart','Sepete ekle','Ajouter au panier','В корзину'],
    tier:['الفئة','Price tier','Fiyat grubu','Tarif','Тариф'],
    cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть']
  };
  const paths={
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
    users:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m2-17a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5v2"/>',
    package:'<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
    invoice:'<path d="M14 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9Zm0 0v6h6M8 13h8m-8 4h6"/>',
    plus:'<path d="M12 4v16M4 12h16"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    statement:'<path d="M6 3h14v15H6Zm-3 3v15h14M9 7h8M9 11h8m-8 3h5"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a19 19 0 0 1 0 18 19 19 0 0 1 0-18Z"/>',
    store:'<path d="M3 9 5 3h14l2 6M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9ZM5 14v7h14v-7M9 21v-6h6v6"/>',
    warehouse:'<path d="m2 8 10-5 10 5v13H2Zm5 13V11h10v10M7 15h10M7 18h10"/>',
    save:'<path d="M5 3h12l4 4v14H3V3Zm2 0v6h10V3M7 21v-8h10v8"/>',
    refresh:'<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 1m-1 11a8 8 0 0 1-13-1"/>',
    types:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    eye:'<path d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M16 11h5v4h-5zM5 5V3h12"/>',
    chart:'<path d="M3 3v18h18M8 17v-5m5 5V6m5 11V9"/>',
    rates:'<path d="M3 7h18m-5-5 5 5-5 5M21 17H3m5-5-5 5 5 5"/>',
    calculator:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 10h1m6 0h1M8 14h1m6 0h1M8 18h1m6 0h1"/>',
    scan:'<path d="M3 7V3h4m10 0h4v4m0 10v4h-4M7 21H3v-4M8 7v10M12 7v10M16 7v10"/>',
    cart:'<path d="M2 3h3l3 13h11l3-10H6"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>',
    tag:'<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="7" cy="7" r="1"/>',
    print:'<path d="M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7Z"/><path d="M17 11h1"/>',
    archive:'<rect x="3" y="3" width="18" height="4" rx="1"/><path d="M5 7v14h14V7M9 11h6"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    cancel:'<path d="m6 6 12 12M18 6 6 18"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    loading:'<path d="M20 12a8 8 0 1 1-8-8"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z"/>'
  };
  const t=key=>(words[key]||[key])[Math.max(0,localeOrder.indexOf(root.lang))]||words[key]?.[1]||key;
  const route=(page,label=page,icon=page)=>({kind:'route',page,label,icon});
  const control=(selector,label,icon,scope='page')=>({kind:'control',selector,label,icon,scope});
  const back=()=>({kind:'function',name:'goBack',label:'back',icon:'back'});
  const home=()=>{const access=window.WFAccountAccess,page=access?.initialRoute?access.initialRoute('dashboard'):'dashboard';return page&&(!access||access.canRoute(page))?route(page,'home','home'):null;};
  const clients=()=>route('companies','companies','users');
  const products=()=>route('products','products','package');
  const invoices=()=>route('invoices','invoices','invoice');
  const reports=()=>route('reports','reports','chart');
  const boxes=()=>route('cashboxes','cashboxes','wallet');
  const scan=()=>route('quick-barcode','scan','scan');
  const search=id=>control('.wf-search-toggle[aria-controls="'+id+'"]','search','search');
  const save=selector=>control(selector,'save','save');
  const choice=(fn,type,label,icon)=>control('[onclick="'+fn+'(\''+type+'\',event)"]',label,icon);
  let currentPage=null,currentKey='',slots=[],activeIndex=2,queued=false,ariaQueued=false,lastVisual='',lastRootState='',centerRestore=null;
  // Only these plain action buttons may move into the shared mobile menu.
  // Type cards, rate values, price choices and other data-bearing controls stay
  // in the page even when the bottom menu offers a shortcut to them.
  const duplicateSources={
    companies:['[onclick="showPage(\'select-client-type\')"]','[onclick="wfOpenStatement()"]','.wf-search-toggle[aria-controls="coSearch"]'],
    products:['[onclick="showPage(\'add-product\')"]','.wf-search-toggle[aria-controls="prSearch"]'],
    invoices:['[onclick="showPage(\'select-invoice-type\')"]','.wf-search-toggle[aria-controls="invSearch"]'],
    'add-company':['#coSaveBtn','#coResetBtn'],
    'add-product':['[onclick="savePr()"]','#changePrTypeBtn'],
    'create-invoice':['[onclick="saveInvoice()"]','[onclick="previewInvoice()"]'],
    'payment-management':['[onclick="addPaymentToInv()"]'],
    cashboxes:['.cashboxes form button[type="submit"]'],
    cart:['#wfCartCreateInvoice'],
    'review-center':['#wfReviewRefresh'],
    'purchase-followup':['#wfProcurementFollowupRefresh'],
    exchange:['.curr-refresh'],
    'quick-barcode':['#qblBrowseMode','#qblScanMode','.qbl-search-trigger','#qblCancelTierBtn','[onclick="qblChangeTier()"]','[onclick="qblAddToInvoice()"]']
  };
  const dockedSources=new Map();
  let dockedPage=null,stagePage=null;

  function targetPermitted(element){
    if(!element||element.closest('[data-wf-access-hidden]'))return false;
    const access=window.WFAccountAccess;if(!access)return true;
    const permission=access.requiredForElement?.(element)||element.getAttribute('data-wf-permission')||element.dataset?.wfPermission;
    if(permission&&!access.can(permission))return false;
    const owner=element.closest('[data-wf-permission]'),inherited=owner?.getAttribute('data-wf-permission');
    return !inherited||access.can(inherited);
  }
  function actionPermitted(action,page=currentPage){
    if(!action)return false;
    const access=window.WFAccountAccess;
    if(action.kind==='route')return !access||access.canRoute(action.page);
    if(action.kind==='settings')return !access||access.can('settings.view');
    if(action.kind!=='control'&&action.kind!=='focus')return true;
    const host=action.scope==='document'?document:page;
    const targets=host?Array.from(host.querySelectorAll(action.selector)):[];
    return !targets.length||targets.some(targetPermitted);
  }

  function isVisible(element){
    if(!element || element.hidden || !element.getClientRects().length || element.closest('[hidden],[inert]'))return false;
    for(let parent=element;parent&&parent!==document.body;parent=parent.parentElement){
      const style=getComputedStyle(parent);
      if(style.display==='none'||style.visibility==='hidden'||style.opacity==='0'||style.pointerEvents==='none')return false;
    }
    return true;
  }
  function targetFor(action,page=currentPage){
    const host=action?.scope==='document'?document:page;
    return action?.selector&&host?Array.from(host.querySelectorAll(action.selector)).find(element=>
      targetPermitted(element)&&(isVisible(element)||dockedSources.get(element)?.selector===action.selector&&sourceVisible(element,page)))||null:null;
  }
  function sourceVisible(element,page){
    const source=dockedSources.get(element);
    if(!targetPermitted(element)||!source||source.page!==page||page!==currentPage||!page.classList.contains('active')||
      !compact.matches||!isVisible(nav)||!page.contains(element)||!element.matches('button')||
      element.hidden||element.closest('[hidden],[inert]'))return false;
    // Ignore only our own display:none. An inactive form stage, app-authored
    // inline hiding, inert parent or hidden page must still block forwarding.
    const inline=element.style;
    if(inline?.display==='none'||inline?.visibility==='hidden'||inline?.visibility==='collapse'||inline?.opacity==='0'||inline?.pointerEvents==='none')return false;
    const style=getComputedStyle(element);
    return style.visibility!=='hidden'&&style.visibility!=='collapse'&&style.opacity!=='0'&&style.pointerEvents!=='none'&&isVisible(element.parentElement);
  }
  function syncContextStage(page){
    // The tier chooser is the only page-owned overlay whose actions share this
    // dock. Its actual visibility, not just QBL.phase, owns the temporary layer.
    const tier=page?.id==='page-quick-barcode'&&page.classList.contains('active')&&
      compact.matches&&typeof QBL==='object'&&QBL.phase===2&&isVisible(nav)&&
      isVisible(page.querySelector('#qblPhase2'));
    const nextPage=tier?page:null;
    if(stagePage&&stagePage!==nextPage)stagePage.removeAttribute('data-context-stage');
    stagePage=nextPage;
    if(tier){
      if(nav.getAttribute('data-context-stage')!=='price-tier')nav.setAttribute('data-context-stage','price-tier');
      if(page.getAttribute('data-context-stage')!=='price-tier')page.setAttribute('data-context-stage','price-tier');
    }else if(nav.hasAttribute('data-context-stage'))nav.removeAttribute('data-context-stage');
  }
  function syncDockedSources(page,config){
    const next=new Map(),key=page.id.slice(5);
    const enabled=key!=='settings'&&compact.matches&&isVisible(nav);
    function add(selector,label){
      for(const element of page.querySelectorAll(selector)){
        if(!targetPermitted(element)||!element.matches('button')||(!isVisible(element)&&!sourceVisible(element,page)))continue;
        next.set(element,{page,selector,label});
      }
    }
    if(enabled){
      for(const action of config.items){
        if(action?.kind==='control'&&duplicateSources[key]?.includes(action.selector))add(action.selector,action.label);
      }
      if(config.items.some(action=>action?.kind==='function'&&action.name==='goBack'&&available(action))){
        add(key==='cart'?'.sct-back-btn':'.sct-back-btn[onclick="goBack()"]','back');
      }
    }
    for(const [element]of dockedSources){
      if(!next.has(element)){element.removeAttribute('data-wf-shared-dock-source');dockedSources.delete(element);}
    }
    for(const [element,source]of next){
      dockedSources.set(element,source);
      if(element.getAttribute('data-wf-shared-dock-source')!==source.label)element.setAttribute('data-wf-shared-dock-source',source.label);
    }
    const nextPage=next.size?page:null;
    if(dockedPage!==nextPage){
      dockedPage?.classList.remove('wf-shared-actions-docked');dockedPage=nextPage;
      dockedPage?.classList.add('wf-shared-actions-docked');
    }
  }
  function configuration(page){
    const key=page?.id.slice(5)||'dashboard';
    if(key==='settings'&&window.WFSettingsActions?.getState){
      const state=window.WFSettingsActions.getState();
      if(state.open){
        const action=(name,text,icon)=>({kind:'settings',name,label:name,text,icon});
        return {active:2,items:[state.editable?action('back',state.backLabel,'back'):null,null,
          action('primary',state.primaryLabel,state.primaryIcon),null,
          state.editable?action('cancel',state.cancelLabel,'cancel'):null]};
      }
    }
    const list={
      dashboard:{active:2,items:window.WFBusinessApp==='accounting'?[boxes(),products(),home(),invoices(),reports()]:
        window.WFBusinessApp==='showroom'?[clients(),products(),home(),route('cart','cart','cart'),scan()]:[clients(),products(),home(),invoices(),scan()]},
      companies:{active:0,items:[clients(),control('[onclick="showPage(\'select-client-type\')"]','addClient','plus'),home(),control('[onclick="wfOpenStatement()"]','statement','statement'),search('coSearch')]},
      products:{active:0,items:[products(),control('[onclick="showPage(\'add-product\')"]','addProduct','plus'),home(),scan(),search('prSearch')]},
      cart:{active:3,items:[back(),products(),home(),route('cart','cart','cart'),control('#wfCartCreateInvoice','newInvoice','invoice')]},
      invoices:{active:0,items:[invoices(),control('[onclick="showPage(\'select-invoice-type\')"]','newInvoice','plus'),home(),reports(),search('invSearch')]},
      'package-labels':{active:4,items:[back(),invoices(),home(),route('invoice-archive','invoiceArchive','archive'),control('#wfPackagePrint','printLabels','print')]},
      'product-costs':{active:4,items:[back(),products(),home(),{kind:'focus',selector:'#wfCostProductSearch',label:'search',icon:'search'},save('#wfCostSave')]},
      'invoice-archive':{active:3,items:[back(),invoices(),home(),route('invoice-archive','invoiceArchive','archive'),{kind:'focus',selector:'#wfArchiveSearch',label:'search',icon:'search'}]},
      'print-history':{active:3,items:[back(),invoices(),home(),route('print-history','printHistory','print'),{kind:'focus',selector:'#wfReprintHistorySearch',label:'search',icon:'search'}]},
      'purchase-planner':{active:4,items:[back(),products(),home(),route('purchase-followup','purchaseFollowup','archive'),{kind:'focus',selector:'#wfPurchaseSearch',label:'search',icon:'search'}]},
      'purchase-followup':{active:4,items:[back(),route('purchase-planner','purchasePlanner','cart'),home(),control('#wfProcurementFollowupRefresh','refresh','refresh'),{kind:'focus',selector:'#wfProcurementFollowupSearch',label:'search',icon:'search'}]},
      'review-center':{active:4,items:[back(),invoices(),home(),route('print-history','printHistory','print'),control('#wfReviewRefresh','refresh','refresh')]},
      'global-search':{active:4,items:[back(),clients(),home(),products(),{kind:'focus',selector:'#wfGlobalSearchInput',label:'search',icon:'search'}]},
      'manufacturing':{active:4,items:[back(),invoices(),home(),{kind:'focus',selector:'#wfMfgSearch',label:'search',icon:'search'},control('#wfMfgPrint','printTicket','print')]},
      'material-library':{active:4,items:[back(),products(),home(),{kind:'focus',selector:'#wfMaterialSearch',label:'search',icon:'search'},save('#wfMaterialSave')]},
      'cost-analysis':{active:3,items:[back(),products(),home(),route('product-costs','productCosts','calculator'),{kind:'focus',selector:'#wfAnalysisSearch',label:'search',icon:'search'}]},
      'select-client-type':{active:0,items:[clients(),choice('selectTypeAndContinue','external','external','globe'),home(),choice('selectTypeAndContinue','internal_retail','retail','store'),choice('selectTypeAndContinue','internal_wholesale','wholesale','warehouse')]},
      'add-company':{active:4,items:[back(),clients(),home(),control('#coResetBtn','reset','refresh'),save('#coSaveBtn')]},
      'select-invoice-type':{active:0,items:[invoices(),choice('selectInvTypeAndContinue','external','external','globe'),home(),choice('selectInvTypeAndContinue','internal_retail','retail','store'),choice('selectInvTypeAndContinue','internal_wholesale','wholesale','warehouse')]},
      'create-invoice':{active:4,items:[back(),invoices(),home(),control('[onclick="previewInvoice()"]','preview','eye'),save('[onclick="saveInvoice()"]')]},
      'payment-management':{active:4,items:[back(),invoices(),home(),boxes(),control('[onclick="addPaymentToInv()"]','payment','wallet')]},
      reports:{active:3,items:[back(),invoices(),home(),reports(),boxes()]},
      exchange:{active:4,items:[back(),control('.curr-item[onclick="openCurrCalc(\'usd-try\')"]','calculator','calculator'),home(),boxes(),control('.curr-refresh','refresh','refresh')]},
      cashboxes:{active:4,items:[back(),route('exchange','exchange','rates'),home(),reports(),control('.cashboxes form button[type="submit"]','movement','save')]},
      settings:{active:2,items:[clients(),products(),home(),invoices(),scan()]}
    };
    if(key==='add-product'){
      const form=isVisible(document.getElementById('pr-form-view'));
      return form?{active:4,items:[back(),products(),home(),control('#changePrTypeBtn','changeType','types'),save('[onclick="savePr()"]')]}:
        {active:3,items:[back(),products(),home(),{kind:'focus',selector:'#prTypeStepCards',label:'types',icon:'types'},scan()]};
    }
    if(key==='quick-barcode'){
      const phase=typeof QBL==='object'?QBL.phase:1;
      const cart=route('cart','cart','cart');
      if(phase===2)return {active:0,items:[control('#qblCancelTierBtn','cancel','back'),control('#qblTierBtns [data-tier="A"]','tier','tag'),home(),control('#qblTierBtns [data-tier="B"]','tier','tag'),control('#qblTierBtns [data-tier="C"]','tier','tag')].map((item,i)=>i===1||i>2?{...item,suffix:({1:'A',3:'B',4:'C'})[i]}:item)};
      if(phase===3)return {active:4,items:[back(),control('[onclick="qblChangeTier()"]','tier','tag'),home(),cart,control('[onclick="qblAddToInvoice()"]','addCart','cart')]};
      const browsing=document.getElementById('qblBrowseMode')?.getAttribute('aria-pressed')==='true';
      return {active:browsing?0:4,items:[control('#qblBrowseMode','browse','package'),control('.qbl-search-trigger','search','search'),home(),cart,control('#qblScanMode','scan','scan')]};
    }
    return list[key]||{active:2,items:[back(),null,home(),null,{kind:'function',name:'wfToggleDesktopSidebar',label:'menu',icon:'menu'}]};
  }
  function caption(action){
    if(!action)return '';
    if(action.text)return action.text;
    if(action.label==='home'&&root.classList.contains('wf-home-scroll-top'))return t('top');
    return t(action.label)+(action.suffix?' '+action.suffix:'');
  }
  function graphic(name){
    const backPath=root.dir==='rtl'?'<path d="M5 12h14m-6-6 6 6-6 6"/>':'<path d="M19 12H5m6-6-6 6 6 6"/>';
    return '<svg data-wf-nav-icon="'+name+'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(name==='back'?backPath:paths[name]||paths.menu)+'</svg>';
  }
  function available(action,resolvedTarget){
    if(!action)return false;
    if(action.kind==='settings')return actionPermitted(action)&&window.WFSettingsActions?.canRun(action.name)===true;
    if(action.kind==='route')return actionPermitted(action)&&!!document.getElementById('page-'+action.page);
    if(action.kind==='function')return typeof window[action.name]==='function';
    const target=resolvedTarget===undefined?targetFor(action):resolvedTarget;
    return targetPermitted(target)&&!target.disabled&&!target.matches(':disabled')&&target.getAttribute('aria-disabled')!=='true'&&target.getAttribute('aria-busy')!=='true';
  }
  function normalizeCurrent(){
    ariaQueued=false;
    buttons.forEach((button,i)=>{
      const current=currentKey!=='settings'&&i===activeIndex&&slots[i]?.kind==='route'&&slots[i].page===currentKey;
      if(current&&button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');
      else if(!current&&button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
    });
    // The older Home controller runs on every scroll/resize. While this button
    // is inside Settings, its actual action and accessible name are Save/Close.
    // Leave the original Save handler's own navigation behavior untouched.
    const settings=document.querySelector('.page.active')?.id==='page-settings'&&
      (!window.WFSettingsActions||window.WFSettingsActions.getState().open);
    const center=buttons[2],homeLabel=center.querySelector('.bnav-label:not(.settings-save-label)'),settingsLabel=center.querySelector('.settings-save-label');
    if(settings&&window.WFSettingsActions?.getState().open){
      if(homeLabel?.hasAttribute('aria-hidden'))homeLabel.removeAttribute('aria-hidden');
      if(settingsLabel&&settingsLabel.getAttribute('aria-hidden')!=='true')settingsLabel.setAttribute('aria-hidden','true');
      const label=caption(slots[2]);
      if(center.getAttribute('aria-label')!==label)center.setAttribute('aria-label',label);
      if(center.title!==label)center.title=label;
      return;
    }
    if(homeLabel){if(settings&&homeLabel.getAttribute('aria-hidden')!=='true')homeLabel.setAttribute('aria-hidden','true');else if(!settings&&homeLabel.hasAttribute('aria-hidden'))homeLabel.removeAttribute('aria-hidden');}
    if(settingsLabel){if(settings&&settingsLabel.hasAttribute('aria-hidden'))settingsLabel.removeAttribute('aria-hidden');else if(!settings&&settingsLabel.getAttribute('aria-hidden')!=='true')settingsLabel.setAttribute('aria-hidden','true');}
    if(settings){
      const dialog=document.getElementById('wfSettingsDialog');
      const close=nav.classList.contains('settings-close-action')||!!(dialog?.open&&dialog.querySelector('footer')?.hidden);
      const label=t(close?'close':'save');
      if(center.getAttribute('aria-label')!==label)center.setAttribute('aria-label',label);
      if(center.title!==label)center.title=label;
      if(settingsLabel&&settingsLabel.textContent!==label)settingsLabel.textContent=label;
    }
  }
  function scheduleAria(){if(!ariaQueued){ariaQueued=true;requestAnimationFrame(normalizeCurrent);}}
  const originalMove=window.bnavMoveToIndex;
  if(typeof originalMove==='function')window.bnavMoveToIndex=function(index){
    const result=originalMove.call(this,currentKey==='settings'?2:activeIndex);
    scheduleAria();return result;
  };
  function scrollToTop(){
    const page=document.querySelector('.page.active'),main=document.getElementById('mainContent');
    const behavior=matchMedia('(prefers-reduced-motion:reduce)').matches||root.dataset.wfMotion==='reduced'?'auto':'smooth';
    window.scrollTo({top:0,behavior});
    if(main?.scrollTop)main.scrollTo({top:0,behavior});
    if(page?.scrollTop)page.scrollTo({top:0,behavior});
  }
  function scrollAmount(){
    return Math.max(0,window.scrollY||0,document.scrollingElement?.scrollTop||0,
      document.getElementById('mainContent')?.scrollTop||0,currentPage?.scrollTop||0);
  }
  function run(action){
    // Resolve afresh at activation; do not retain a prior frame's enabled state.
    const target=action?.kind==='control'||action?.kind==='focus'?targetFor(action):null;
    if(!available(action,target))return;
    if(action.kind==='settings')window.WFSettingsActions.run(action.name);
    else if(action.kind==='route'){
      if(action.page===currentKey || action.label==='home'&&scrollAmount()>90)scrollToTop();
      else window.showPage(action.page);
    }else if(action.kind==='function')window[action.name]();
    else{
      if(action.kind==='focus'){
        target.scrollIntoView({block:'center',behavior:root.dataset.wfMotion==='reduced'?'auto':'smooth'});
        const first=target.querySelector('button,[role="button"],[onclick]')||target;
        if(!first.hasAttribute('tabindex')&&!first.matches('button,input,select,textarea,a[href]'))first.tabIndex=-1;
        first.focus({preventScroll:true});
      }else{
        target.click();
        // Closing a search must return keyboard focus to its visible control,
        // rather than the original button hidden behind the shared menu.
        if(action.label==='search'&&dockedSources.has(target)){
          const input=document.getElementById(target.getAttribute('aria-controls'));
          if(input&&!input.classList.contains('open'))buttons[slots.indexOf(action)]?.focus({preventScroll:true});
        }
      }
    }
    schedule();
  }
  function blockingModal(){
    return Array.from(document.querySelectorAll('dialog[open],.modal-ov.open,.delete-modal-ov.open,.wf-restore-ov.open'))
      .some(modal=>!modal.contains(nav)&&isVisible(modal));
  }
  // Capture before the legacy inline handlers and the scroll-to-top listener.
  // Settings still uses its original dialog and original save control.
  nav.addEventListener('click',event=>{
    const button=event.target.closest('.bnav-btn');
    if(!button||!nav.contains(button))return;
    const index=buttons.indexOf(button);
    if(index<0)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(blockingModal())return;
    if(currentKey==='settings'&&(!window.WFSettingsActions||window.WFSettingsActions.getState().open)){
      if(window.WFSettingsActions?.getState().open){
        if(!button.disabled)run(slots[index]);
        return;
      }
      if(index!==2)return;
      const dialog=document.getElementById('wfSettingsDialog');
      if(!dialog?.open)return;
      if(nav.classList.contains('settings-close-action'))dialog.close();
      else{
        const original=dialog.querySelector('footer button[onclick="saveSettings()"]');
        // Mobile keeps the real footer hidden behind this dock. Its logical
        // hidden state still distinguishes Save sections from Close sections.
        if(targetPermitted(original)&&!original.closest('footer')?.hidden&&!original.disabled&&original.getAttribute('aria-busy')!=='true')original.click();
      }
      return;
    }
    if(!button.disabled)run(slots[index]);
  },true);
  buttons.forEach(button=>{button.type='button';button.removeAttribute('onclick');button.onclick=null;});
  nav.querySelector('.wf-task-action')?.remove();
  const activeObserver=new MutationObserver(records=>{
    if(records.some(record=>!nav.contains(record.target)))schedule();
  });
  function sync(){
    queued=false;
    if(window.WFAccountAccess?.isRevalidating?.())return;
    lastRootState=rootState();
    const page=document.querySelector('.page.active');
    if(!page){syncContextStage(null);return;}
    if(page!==currentPage){
      activeObserver.disconnect();currentPage=page;
      activeObserver.observe(page,{subtree:true,childList:true,attributes:true,
        attributeFilter:['style','class','hidden','inert','disabled','aria-busy','aria-disabled','aria-pressed','data-wf-access-hidden','data-wf-permission','data-page','onclick']});
    }
    currentKey=page.id.slice(5);
    const config=configuration(page);
    config.items=config.items.map(action=>actionPermitted(action,page)?action:null);
    slots=config.items;activeIndex=slots[config.active]?config.active:slots[2]?2:Math.max(0,slots.findIndex(Boolean));
    const settings=currentKey==='settings'&&(!window.WFSettingsActions||window.WFSettingsActions.getState().open);
    const taskMode=settings?'settings':'context';
    if(nav.dataset.taskMode!==taskMode)nav.dataset.taskMode=taskMode;
    if(nav.dataset.section!==currentKey)nav.dataset.section=currentKey;
    if(nav.classList.contains('wf-nav-secondary'))nav.classList.remove('wf-nav-secondary');
    if(nav.getAttribute('aria-label')!==t('navigation'))nav.setAttribute('aria-label',t('navigation'));
    syncContextStage(page);
    syncDockedSources(page,config);
    const visual=[currentKey,root.lang,root.dir,activeIndex,root.classList.contains('wf-home-scroll-top'),
      ...slots.map(action=>action&&[action.kind,action.page,action.label,action.text,action.icon,action.selector,action.suffix].join(':'))].join('|');
    buttons.forEach((button,i)=>{
      const action=slots[i];if(button.hidden!==!action)button.hidden=!action;
      if(action?.kind==='route'){if(button.getAttribute('data-page')!==action.page)button.setAttribute('data-page',action.page);}else if(button.hasAttribute('data-page'))button.removeAttribute('data-page');
      // A slot can change from a denied route to an allowed source control.
      // Its previous destination's marker must not hide the new authorized action.
      if(action&&button.hasAttribute('data-wf-access-hidden'))button.removeAttribute('data-wf-access-hidden');
      if(!action){if(!button.disabled)button.disabled=true;return;}
      const label=button.querySelector('.bnav-label:not(.settings-save-label)'),icon=button.querySelector('.bnav-icon');
      if(label){if(label.hasAttribute('data-i18n'))label.removeAttribute('data-i18n');if(label.textContent!==caption(action))label.textContent=caption(action);}
      if(i===2&&icon){
        if(action.kind==='settings'&&centerRestore===null)centerRestore=icon.innerHTML;
        else if(action.kind!=='settings'&&centerRestore!==null){
          icon.innerHTML=centerRestore;centerRestore=null;delete icon.dataset.wfContextIcon;
        }
      }
      // Home's icon is owned by the existing page-aware scroll-to-top controller.
      if(icon&&(i!==2||action.kind==='settings')){
        if(icon.hasAttribute('data-wf-business-icon'))icon.removeAttribute('data-wf-business-icon');
        const markup=graphic(action.icon);
        if(icon.dataset.wfContextIcon!==markup){icon.innerHTML=markup;icon.dataset.wfContextIcon=markup;}
      }
      const text=settings&&i===2&&action.kind!=='settings'?(nav.classList.contains('settings-close-action')?t('close'):t('save')):caption(action);
      if(button.title!==text)button.title=text;
      if(button.getAttribute('aria-label')!==text)button.setAttribute('aria-label',text);
      const target=action.kind==='control'||action.kind==='focus'?targetFor(action):null;
      const busy=action.kind==='settings'?window.WFSettingsActions.getState().busy:action.kind==='control'&&!!target&&(target.disabled||target.matches(':disabled')||target.getAttribute('aria-busy')==='true');
      const disabled=settings&&action.kind!=='settings'?false:!available(action,target);
      if(button.disabled!==disabled)button.disabled=disabled;
      if(busy&&button.getAttribute('aria-busy')!=='true')button.setAttribute('aria-busy','true');
      else if(!busy&&button.hasAttribute('aria-busy'))button.removeAttribute('aria-busy');
      if(button.classList.contains('bnav-active')!==(i===activeIndex))button.classList.toggle('bnav-active',i===activeIndex);
    });
    if(visual!==lastVisual){
      lastVisual=visual;
      if(typeof window.bnavMoveToIndex==='function')window.bnavMoveToIndex(activeIndex);
    }
    normalizeCurrent();
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(sync);}}
  function rootState(){
    // Unrelated dashboard/editor classes do not change action availability.
    // Retain the boot and visibility gates, plus the Home/Top presentation.
    return [root.lang,root.dir,...['wf-booting','wf-section-mode','wf-settings-open','wf-context-nav-open','wf-mobile-menu-open','wf-sidebar-collapsed','wf-home-scroll-top'].map(name=>root.classList.contains(name))].join('|');
  }
  const pageObserver=new MutationObserver(schedule),knownPages=new WeakSet();
  function observePages(){
    document.querySelectorAll('.page').forEach(page=>{
      if(knownPages.has(page))return;knownPages.add(page);
      pageObserver.observe(page,{attributes:true,attributeFilter:['class']});
      // CSS entry animations can start at opacity:0 without changing an
      // attribute when they finish. Refresh only the current page's controls
      // after that visibility change so boot does not leave its menu disabled.
      const settled=event=>{
        if(page!==currentPage||nav.contains(event.target))return;
        if(event.type?.startsWith('transition')&&event.propertyName&&
          !['opacity','visibility','display','pointer-events'].includes(event.propertyName))return;
        schedule();
      };
      for(const type of ['animationend','animationcancel','transitionend','transitioncancel'])page.addEventListener(type,settled);
    });
    schedule();
  }
  observePages();
  const main=document.getElementById('mainContent');
  if(main)new MutationObserver(observePages).observe(main,{childList:true});
  let awaitingFirstRoute=root.classList.contains('wf-booting');
  new MutationObserver(()=>{
    // showPage reveals the verified initial route. Populate its actual controls
    // before that paint even when a previous, permission-checking frame is queued.
    if(awaitingFirstRoute&&!root.classList.contains('wf-booting')&&root.dataset.wfAccountState==='ready'){
      awaitingFirstRoute=false;sync();
    }else if(rootState()!==lastRootState)schedule();
  }).observe(root,{attributes:true,attributeFilter:['lang','dir','class','data-wf-account-state']});
  new MutationObserver(scheduleAria).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current','aria-label','title','class']});
  new MutationObserver(schedule).observe(nav,{attributes:true,attributeFilter:['hidden','style','class']});
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(nav);
  const cart=document.getElementById('qblCartFab');
  if(cart)new MutationObserver(schedule).observe(cart,{attributes:true,attributeFilter:['class','style','disabled']});
  window.addEventListener('wf-cart-state',schedule);
  window.addEventListener('wf-settings-actions-change',schedule);
  window.addEventListener('wf-account-access-change',schedule);
  window.addEventListener('pageshow',schedule);
  document.addEventListener?.('visibilitychange',()=>{if(document.visibilityState==='visible')schedule();});
  const compact=matchMedia('(max-width:1024px)');compact.addEventListener('change',schedule);
  sync();
})();
