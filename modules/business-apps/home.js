/* Business launchers and daily work queues. Record editors, print layouts, storage and
   permission checks belong to the existing Mark pages. */
(function(w){
  'use strict';
  if(w.WFMarkChatApp||!w.WFBusinessRoutes)return;
  const app=w.WFBusinessApp,routes=w.WFBusinessRoutes,root=document.documentElement;
  const byId=id=>document.getElementById(id);
  const access=()=>w.WFAccountAccess;
  const can=id=>access()?.canRoute(id)===true;
  const grant=id=>access()?.can(id)===true;
  const ready=()=>root.dataset.wfAccountState==='ready'&&!access()?.isRevalidating?.();
  const language=()=>['ar','en','tr','fr','ru'].indexOf(root.lang);
  const text=(...a)=>a[language()]||a[1];
  const titles={
    dashboard:['الرئيسية','Home','Ana sayfa','Accueil','Главная'],
    'select-invoice-type':['بروفورما جديدة','New proforma','Yeni proforma','Nouvelle pro forma','Новая проформа'],
    'select-client-type':['تسجيل عميل','New customer','Yeni müşteri','Nouveau client','Новый клиент'],
    products:['المنتجات','Products','Ürünler','Produits','Товары'],
    companies:['العملاء','Customers','Müşteriler','Clients','Клиенты'],
    invoices:['الفواتير','Invoices','Faturalar','Factures','Счета'],
    cart:['السلة','Cart','Sepet','Panier','Корзина'],
    'quick-barcode':['مسح باركود','Scan barcode','Barkod tara','Scanner','Сканировать'],
    wfShowroomCardsNav:['إتيكيت العرض','Price tags','Fiyat etiketi','Étiquettes','Ценники'],
    wfAccountStatementNav:['كشف حساب','Statement','Hesap özeti','Relevé','Выписка'],
    finance:['دفتر الشركة السحابي','Cloud ledger','Bulut defteri','Journal cloud','Облачный журнал'],
    cashboxes:['الصناديق','Cashboxes','Kasalar','Caisses','Кассы'],
    manufacturing:['التصنيع','Production','Üretim','Production','Производство'],
    'product-costs':['تكلفة المنتج','Product costs','Ürün maliyeti','Coûts','Себестоимость'],
    'add-product':['تسجيل منتج','New product','Yeni ürün','Nouveau produit','Новый товар'],
    'cost-analysis':['تحليل الربح','Profit analysis','Kâr analizi','Rentabilité','Прибыль'],
    'material-library':['الخامات','Materials','Malzemeler','Matériaux','Материалы'],
    'purchase-planner':['المشتريات','Purchases','Satın alma','Achats','Закупки'],
    'purchase-followup':['متابعة الشراء','Purchasing follow-up','Satın alma takibi','Suivi des achats','Контроль закупок'],
    'package-labels':['ملصقات الطرود','Package labels','Paket etiketleri','Étiquettes colis','Этикетки посылок'],
    'print-history':['سجل الطباعة','Print history','Baskı geçmişi','Impressions','История печати'],
    'invoice-archive':['الأرشيف','Archive','Arşiv','Archives','Архив'],
    'gallery-orders':['طلبات الصالة','Showroom orders','Mağaza siparişleri','Commandes','Заказы'],
    'gallery':['معرض الصور','Gallery','Galeri','Galerie','Галерея'],
    reports:['التقارير','Reports','Raporlar','Rapports','Отчёты'],
    workflows:['مراحل العمل','Workflows','İş akışları','Processus','Этапы'],
    payroll:['الرواتب والحضور','Payroll','Bordro','Paie','Зарплата'],
    exchange:['الصرف','Exchange','Kurlar','Change','Курсы'],
    'review-center':['المراجعة','Review','Kontrol','Vérification','Проверка']
  };
  const title=id=>text(...titles[id]);
  const node=(tag,cls,value)=>{
    const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;
  };
  const money=value=>{
    if(!Number.isFinite(value))return '—';
    return new Intl.NumberFormat(root.lang==='ar'?'ar-u-nu-latn':root.lang,{style:'currency',currency:'USD'}).format(value);
  };
  const icon=id=>{
    const n=node('span','mk-glyph');n.setAttribute('aria-hidden','true');
    n.innerHTML=w.WFMarkSectionIcons.svg(id);return n;
  };
  const button=(label,run,cls='mk-action',symbol)=>{
    const b=node('button',cls);b.type='button';
    if(symbol)b.append(icon(symbol));
    b.append(node('span','',label));b.addEventListener('click',()=>{if(ready())run(b);});return b;
  };
  const usable=id=>id==='wfShowroomCardsNav'?can('products')&&grant('products.print'):
    id==='wfAccountStatementNav'?grant('payments.view'):can(id);
  function destination(id,cls){
    const b=button(title(id),origin=>{
      if(!usable(id))return;
      if(id==='wfShowroomCardsNav')w.WFProductLabels.open(undefined,origin);
      else if(id==='wfAccountStatementNav')w.wfOpenStatement();
      else w.showPage(id);
    },cls,id);
    b.dataset.mkRoute=id;return b;
  }
  function link(key){
    const a=node('a','mk-switch'),img=node('img');
    img.src='/'+key+'/icon-192.png';img.alt='';
    a.href=routes.href(key);a.dataset.mkApp=key;
    const label=routes.name(key);
    a.append(img,node('strong','',label));
    if(app!==key&&!/\bMarkBusiness\//.test(navigator.userAgent)){a.target='_blank';a.rel='noopener';}
    return a;
  }
  function panel(cls=''){
    const section=node('section','mk-panel '+cls);
    section.dataset.markMotion='card';return section;
  }
  function tools(ids){
    const group=node('div','mk-tools');
    for(const id of ids)if(usable(id))group.append(destination(id));
    return group;
  }
  function toolFinder(group){
    const form=node('div','mk-tool-search'),state=filterState('tools-'+currentTab);
    const items=[...group.children],note=empty(none());
    const normalize=value=>value.toLocaleLowerCase(root.lang||'en').normalize('NFD')
      .replace(/[\u0300-\u036f\u0640\u064b-\u065f]/g,'').trim();
    const field=finder(text('ابحث في الاختصارات','Find a shortcut','Kısayol ara','Chercher un raccourci','Найти действие'),draw);
    function draw(){
      state.query=field.value;
      const query=normalize(field.value);
      let matches=0;
      for(const item of items){
        const visible=normalize(item.textContent).includes(query);
        item.hidden=!visible;
        if(visible)matches++;
      }
      note.hidden=matches>0;
    }
    field.value=state.query;
    field.addEventListener('keydown',event=>{
      if(event.key!=='Enter'||event.isComposing||event.repeat)return;
      const matches=items.filter(item=>!item.hidden);
      if(matches.length===1){event.preventDefault();matches[0].click();}
    });
    note.setAttribute('role','status');
    form.append(icon('global-search'),field,note);
    draw();return form;
  }
  function summaryCard(data,sales){
    const row=node('div','mk-kpis');
    const add=(label,value,route,graphic)=>{
      const page=sales&&route==='reports'?'invoices':route;
      const item=button(label,()=>{if(can(page))w.showPage(page);},'mk-metric',graphic||route);
      item.disabled=!can(page);
      item.append(node('bdi','',value));row.append(item);
    };
    if(data.review)row.append(node('div','mk-warning',text('تحتاج بعض السجلات إلى مراجعة قبل تأكيد الإجماليات.','Check incomplete records before using totals.','Eksik kayıtları inceleyin.','Vérifiez les données incomplètes.','Проверьте неполные записи.')));
    const number=n=>data.review?'—':money(n);
    add(text('صافي مبيعات اليوم','Net sales today','Bugünkü net satış','Ventes du jour','Продажи за день'),number(data.sales),'reports');
    if(sales){
      if(can('invoices'))add(text('بانتظار التسليم','To deliver','Teslim bekliyor','À livrer','К доставке'),data.deliveries.length,'invoices','purchase-followup');
      if(can('companies'))add(title('companies'),S.companies.length,'companies');
      if(can('products'))add(title('products'),S.products.length,'products');
    }else{
      add(text('مقبوضات اليوم','Receipts today','Bugünkü tahsilat','Encaissements du jour','Платежи за день'),number(data.received),'reports','cashboxes');
      add(text('مستحق لنا','Receivables','Alacaklar','Créances','Дебиторская задолженность'),number(data.due),'reports','invoices');
      add(text('لصالح العملاء','Customer credits','Müşteri kredileri','Avoirs clients','В пользу клиентов'),number(data.credit),'reports','companies');
    }
    return row;
  }
  function heading(box,label,go){
    const h=node('div','mk-line');h.append(node('h2','',label));
    if(go&&usable(go))h.append(destination(go,'mk-small'));box.append(h);
  }
  function finder(label,draw){
    const input=node('input','mk-find');input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);
    input.autocomplete='off';input.dir='auto';input.addEventListener('input',draw);return input;
  }
  const empty=label=>node('p','mk-empty',label);
  const none=()=>text('لا توجد نتائج مطابقة','No matches','Sonuç yok','Aucun résultat','Нет результатов');
  // Keep the operator's search, price tier and position through a data-only refresh.
  // State is never persisted or shared with a different account or company.
  let scope='',scopeVersion=0,filters=new Map();
  function filterState(key,limit){
    if(!filters.has(key))filters.set(key,{query:'',index:0,limit});
    return filters.get(key);
  }
  function followUp(data,sales){
    const box=panel('mk-queue');
    heading(box,sales?text('طلبات التسليم','Deliveries','Teslimatlar','Livraisons','Доставка'):text('متابعة التحصيل','Collections','Tahsilatlar','Recouvrement','Сбор платежей'),'invoices');
    const modes=sales?['deliveries','rows']:['open','rows'];
    const labels=[sales?text('لم تُسلّم','Pending','Bekleyen','En attente','В ожидании'):text('ذمم مفتوحة','Outstanding','Açık','Impayées','К оплате'),text('الكل','All','Tümü','Toutes','Все')];
    const bar=node('div','mk-filters'),list=node('div','mk-list');
    const state=filterState(sales?'delivery':'collections',6);
    let {index:current,limit}=state;
    const search=finder(text('اسم العميل أو رقم الفاتورة','Customer or invoice number','Müşteri veya fatura no.','Client ou numéro de facture','Клиент или счёт'),()=>{limit=6;draw();});
    search.value=state.query;
    function draw(){
      Object.assign(state,{index:current,limit,query:search.value});
      const query=search.value.trim().toLowerCase();
      const rows=data[modes[current]].filter(r=>(r.client+' '+r.number).toLowerCase().includes(query));
      for(const [i,b] of [...bar.children].entries())b.setAttribute('aria-pressed',String(i===current));
      list.replaceChildren();
      if(!rows.length)list.append(empty(query?none():current?text('لا توجد فواتير مسجّلة','No invoices yet','Fatura yok','Aucune facture','Нет счетов'):
        sales?text('لا توجد طلبات بانتظار التسليم','No pending deliveries','Bekleyen teslimat yok','Aucune livraison en attente','Нет ожидающих доставок'):
        text('لا توجد فواتير بمبالغ متبقية','No outstanding invoices','Açık fatura yok','Aucune facture impayée','Нет неоплаченных счетов')));
      for(const row of rows.slice(0,limit)){
        const item=node('div','mk-entry'),details=node('div','mk-details');
        const amount=sales?row.total:row.balance;
        const date=sales?row.delivery||row.day:row.day;
        details.append(node('bdi','',row.client||'—'),node('small','',row.number+' · '+(date||'—')));
        if(!sales&&row.overdue)details.append(node('small','mk-late',text('أيام التأخر','Days overdue','Gecikme günü','Jours de retard','Дней просрочки')+' '+row.overdue));
        const acts=node('div','mk-actions');
        if(grant('payments.view')&&!sales)acts.append(button(title('wfAccountStatementNav'),()=>{if(grant('payments.view'))w.wfOpenStatement(row.customerId);},'mk-small'));
        if(grant('payments.view')&&!sales)acts.append(button(text('الدفعات','Payments','Ödeme','Paiements','Платежи'),()=>{if(grant('payments.view'))w.openPaymentMgmt(row.id);},'mk-small mk-primary'));
        if(can('invoices')&&(!acts.childElementCount||sales))acts.append(button(text('معاينة','Preview','Önizle','Aperçu','Обзор'),()=>w.previewSaved(row.id),'mk-small'));
        item.append(details,node('bdi','mk-amount',row.uncertain?'—':money(amount)),acts);list.append(item);
      }
      if(rows.length>limit)list.append(more(()=>{limit+=12;draw();}));
    }
    modes.forEach((key,i)=>bar.append(button(labels[i]+'  '+data[key].length,()=>{current=i;limit=6;draw();},'mk-small')));
    box.append(bar,search,list);draw();return box;
  }
  function more(run){return button(text('عرض المزيد','Show more','Daha fazla','Voir plus','Ещё'),run,'mk-small');}
  function products(sales){
    const box=panel('mk-stock');
    const cost=!sales&&grant('costs.view');
    heading(box,text('منتجات المعمل','Factory products','Fabrika ürünleri','Produits de l’usine','Продукция фабрики'),sales?'products':'add-product');
    const bar=node('div','mk-filters'),list=node('div','mk-list');
    const state=filterState(sales?'prices':'cost',5);
    let {index:mode,limit}=state;
    const costOf=p=>w.WFCostCore.savedUnitCost(p.costing);
    const options=sales?['A','B','C']:[text('الكل','All','Tümü','Tous','Все'),text('بلا تكلفة','Cost missing','Maliyet eksik','Coût manquant','Нет затрат')];
    const search=finder(text('ابحث بالموديل أو الباركود','Model or barcode','Model veya barkod','Modèle ou code-barres','Модель или штрихкод'),()=>{limit=5;draw();});
    search.value=state.query;
    function draw(){
      Object.assign(state,{index:mode,limit,query:search.value});
      const q=search.value.trim().toLowerCase();
      const items=S.products.filter(p=>[p.name,p.model,p.code,p.barcode,p.sku,p.color].join(' ').toLowerCase().includes(q)&&(!cost||!mode||costOf(p)==null));
      for(const [i,b] of [...bar.children].entries())b.setAttribute('aria-pressed',String(i===mode));
      list.replaceChildren();
      if(!items.length)list.append(empty(S.products.length?none():app?text('تظهر المنتجات هنا بعد تسجيلها في المعمل.','Products appear here once added at the factory.','Fabrikada kaydedilen ürünler burada görünür.','Les produits enregistrés en usine apparaissent ici.','Здесь появятся товары, добавленные на фабрике.'):text('عند تسجيل أول منتج في مارك، سيظهر هنا.','Products saved in Mark appear here.','Mark ürünleri burada görünür.','Les produits de Mark apparaissent ici.','Здесь появятся товары Mark.')));
      for(const p of items.slice(0,limit)){
        const row=node('div','mk-entry'),info=node('div','mk-details'),acts=node('div','mk-actions');
        const img=node('img','mk-product');img.alt='';img.loading='lazy';
        const src=typeof wfImageSource==='function'?wfImageSource(p.image):'';
        if(src&&/^(data:image\/|blob:|\/[^/])/.test(src)){img.src=src;row.append(img);}else row.append(icon('products'));
        info.append(node('bdi','',p.name||'—'));
        const details=[p.code||p.barcode,p.color,typeof p.dimensions==='string'?p.dimensions:''].filter(Boolean);
        if(details.length)info.append(node('small','',details.join(' · ')));
        const price=Number(getTierPrice(p,sales?options[mode]:'A'));
        const hint=sales&&w.WFCartPage?.fallbackLabel?.(p,options[mode]);
        if(hint)info.append(node('small','mk-fallback',hint));
        if(cost){
          const value=costOf(p);
          info.append(node('small','',text('التكلفة','Cost','Maliyet','Coût','Затраты')+'  '+money(value)));
          if(value!=null&&price>0){
            const profit=w.WFCostCore.comparePrice(value,price).profitUSD;
            info.append(node('small',profit<0?'mk-late':'',text('فرق البيع A','A spread','A farkı','Écart A','Разница A')+'  '+money(profit)));
          }
          acts.append(button(title('product-costs'),()=>{if(grant('costs.view'))w.WFCosting.open(p.id);},'mk-small'));
        }
        if(sales&&usable('wfShowroomCardsNav'))acts.append(button(title('wfShowroomCardsNav'),b=>{if(usable('wfShowroomCardsNav'))w.WFProductLabels.open(p.id,b);},'mk-small'));
        if(sales&&can('cart'))acts.append(button(text('أضف للسلة','Add to cart','Sepete ekle','Au panier','В корзину'),()=>{
          if(!can('cart')||!S.products.includes(p))return;
          const tier=options[mode];
          const saved={currentProduct:QBL.currentProduct,selectedTier:QBL.selectedTier,pendingQty:QBL.pendingQty};
          try{Object.assign(QBL,{currentProduct:p,selectedTier:tier,pendingQty:1});w.qblAddToInvoice();}
          finally{Object.assign(QBL,saved);}
        },'mk-small mk-primary'));
        row.append(info,node('bdi','mk-amount',money(price)),acts);list.append(row);
      }
      if(items.length>limit)list.append(more(()=>{limit+=12;draw();}));
    }
    if(cost||sales)options.forEach((v,i)=>bar.append(button(sales?text('سعر','Price','Fiyat','Prix','Цена')+' '+v:v,()=>{mode=i;limit=5;draw();},'mk-small')));
    box.append(bar,search,list);draw();return box;
  }
  const salesTools=['select-client-type','companies','products','wfShowroomCardsNav','quick-barcode','cart','invoices','gallery','gallery-orders','package-labels','print-history','invoice-archive'];
  const factoryTools=['add-product','products','product-costs','cost-analysis','material-library','manufacturing','workflows','purchase-planner','purchase-followup','review-center'];
  const financeTools=['cashboxes','wfAccountStatementNav','companies','invoices','reports','exchange','payroll','finance','invoice-archive'];
  const home=node('section','mk-work'),finance=node('section','mk-work');
  const board=app?node('div','mk-board'):home,identityPane=app?node('div','mk-work mk-identity'):null;
  const brief=app?node('div','mk-brief'):null;
  board.id='mkWork';finance.id='mkFinance';
  if(app){brief.append(identityPane);board.append(brief,home);}
  // Pin the original carousel only in WOW. The other cards retain the order
  // chosen in Mark's layout editor; do not write through to that preference.
  function placeBoard(){
    const layout=byId('wfHomeLayout'),welcome=w.WFHomeLayout?.element('welcome');
    if(welcome){
      welcome.hidden=false;welcome.inert=false;
      welcome.classList.remove('dashboard-off');
      if(brief.firstElementChild!==welcome)brief.prepend(welcome);
    }
    const parent=layout&&!layout.hidden?layout:byId('page-dashboard');
    if(parent.firstElementChild!==board)parent.prepend(board);
  }
  // The original faces and controls stay inside their gesture/keyboard owner.
  // Extend their sticky track through *all* home rows, not just the first grid
  // cell. The calendar and notices continue to scroll with the other content.
  function installBriefPin(card,playback){
    const dashboard=byId('page-dashboard'),faces=card.querySelector('.wf-greeting-faces');
    if(!faces||!w.ResizeObserver)return;
    const rail=node('div','mk-brief-rail'),stop=node('div','mk-brief-stop'),pin=node('div','mk-brief-pin');
    pin.id='mkBriefPin';
    // The unscaled stop owns the whole column, including the gutters. A tap
    // on its edge must neither change the slide nor reach a covered button.
    card.prepend(rail);rail.append(stop);stop.append(pin);pin.append(faces,playback.parentElement);
    stop.addEventListener('click',event=>{if(event.target===stop)event.stopPropagation();});
    // Browsers can focus a shortcut that is in the viewport but covered
    // by the sticky surface. Reveal only that focus target, never a column
    // beside the pinned card and never as part of the scroll event.
    dashboard.addEventListener('focusin',event=>{
      const target=event.target;
      if(!target.matches(':focus-visible')||card===target||rail.contains(target)||
         !document.documentElement.classList.contains('wf-dashboard-scrolled'))return;
      const item=target.getBoundingClientRect(),edge=pin.getBoundingClientRect();
      if(item.left<edge.right&&item.right>edge.left&&item.top<edge.bottom+10){
        w.scrollBy({top:Math.floor(item.top-edge.bottom-10),behavior:'instant'});
      }
    });
    const watch=new ResizeObserver(entries=>{
      for(const {target,contentRect,borderBoxSize} of entries){
        if(!contentRect.height)continue;
        if(target===pin)dashboard.style.setProperty('--mk-brief-height',contentRect.height+'px');
        else rail.style.blockSize=(borderBoxSize?.[0]?.blockSize||contentRect.height)+'px';
      }
    });
    watch.observe(dashboard,{box:'border-box'});watch.observe(pin);
  }
  // Keep the carousel's own buttons, translated names and keyboard order.
  // A settings change can bring back a face that wasn't in the initial pager.
  function identifyBriefPages(pager){
    const symbols={
      greetingCard:'daily-tasks',tipCardStandalone:'smart-studio',
      wfGreetingWeather:'weather-day',wfGreetingLogo:'gallery',
      wfGreetingRobot:'reports',wfPrayer:'prayer-times'
    };
    function decorate(){
      for(const button of pager.querySelectorAll('.wf-smart-page:empty')){
        const symbol=symbols[button.getAttribute('aria-controls')];
        if(symbol)button.append(icon(symbol));
      }
    }
    decorate();
    new MutationObserver(decorate).observe(pager,{childList:true});
  }
  function installBrief(){
    const card=brief.querySelector('.wf-greeting-flip'),playback=card?.querySelector('.wf-smart-playback');
    if(!playback||!w.WFSmartCardSettings)return;
    const key='wow.'+app+'.autoplay.v1';
    let enabled=true,manualMotion=false,preferences=w.WFSmartCardSettings.current();
    try{enabled=localStorage.getItem(key)!=='paused';}catch{}
    const label=node('span','mk-play-label');
    label.setAttribute('aria-hidden','true');playback.append(label);
    function syncLabel(){
      label.textContent=playback.dataset.autoplay==='true'?
        text('إيقاف','Pause','Duraklat','Pause','Пауза'):text('تشغيل','Play','Başlat','Lecture','Пуск');
    }
    // Reuse the native carousel timer and gesture handlers. Override playback
    // in this document only, keeping its selected faces, order and interval.
    function applyPlayback(){
      const prefs={...preferences,autoplay:enabled,autoplayExplicit:manualMotion};
      w.dispatchEvent(new CustomEvent('wf-smart-card-change',{detail:{prefs,resetFace:false,wowPlayback:true}}));
      syncLabel();
    }
    const reduced=w.matchMedia('(prefers-reduced-motion: reduce)');
    const motionReduced=()=>reduced.matches||root.dataset.wfMotion==='reduced';
    function motionChanged(){
      if(manualMotion&&!motionReduced()){manualMotion=false;applyPlayback();}
    }
    reduced.addEventListener('change',motionChanged);
    new MutationObserver(motionChanged).observe(root,{attributes:true,attributeFilter:['data-wf-motion']});
    new MutationObserver(syncLabel).observe(playback,{attributes:true,attributeFilter:['data-autoplay','aria-label']});
    w.addEventListener('wf-smart-card-change',event=>{
      if(event.detail?.wowPlayback||!event.detail?.prefs)return;
      preferences=event.detail.prefs;
      applyPlayback();
    });
    // Do not let a dashboard pause update shared company smart-card settings.
    function togglePlayback(event){
      event.stopImmediatePropagation();
      event.currentTarget.focus({preventScroll:true});
      enabled=playback.dataset.autoplay!=='true';
      manualMotion=enabled&&motionReduced();
      try{localStorage.setItem(key,enabled?'playing':'paused');}catch{}
      applyPlayback();
    }
    playback.addEventListener('click',togglePlayback,true);
    applyPlayback();
    identifyBriefPages(playback.parentElement);
    installBriefPin(card,playback);
  }
  let started=false,channel,active='',currentTab='daily',day='',queued=false;
  // One device-local appearance for Accounting. Never write to shared company settings.
  const toneKey='wf.accounting.tone.v1';
  function applyTone(value){
    const tone=value==='teal'?'teal':'cad';
    root.dataset.mkTone=tone;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=getComputedStyle(root).getPropertyValue('--mk-fill').trim()||'#445e77';
    document.querySelectorAll('.mk-palette input').forEach(input=>{input.checked=input.value===tone;});
  }
  function palette(place){
    const group=node('div','mk-palette');
    const title=text('لون المحاسبة','Accounting color','Muhasebe rengi','Couleur des comptes','Цвет бухгалтерии');
    group.setAttribute('role','radiogroup');group.setAttribute('aria-label',title);
    group.append(node('strong','',title));
    for(const [id,word] of [
      ['cad',text('أزرق كاد','CAD blue','CAD mavisi','Bleu CAO','Синий CAD')],
      ['teal',text('فيروزي','Teal','Turkuaz','Turquoise','Бирюза')]]){
      const label=node('label'),radio=node('input'),dot=node('span','mk-dot');
      radio.type='radio';radio.name='mk-tone-'+place;radio.value=id;
      radio.checked=(root.dataset.mkTone||'cad')===id;
      radio.addEventListener('change',()=>{
        if(!radio.checked)return;
        applyTone(id);
        try{localStorage.setItem(toneKey,id);}catch{/* The current tab still applies the selection. */}
      });
      dot.setAttribute('aria-hidden','true');label.append(radio,dot,node('span','',word));group.append(label);
    }
    return group;
  }
  function brand(sales,embedded){
    const key=sales?'showroom':'accounting';
    const header=node('div','mk-banner'),img=node('img'),group=node('div','mk-name'),actions=node('div','mk-actions');
    img.src='/'+key+'/icon-192.png';img.alt='';
    group.append(node(embedded?'h2':'h1','',sales?text('مبيع الصالة','Showroom sales','Mağaza satışları','Ventes en magasin','Продажи в салоне'):
      text('المحاسبة وإدارة المعمل','Accounting & factory','Muhasebe ve üretim','Comptabilité et usine','Бухгалтерия и производство')));
    const status=w.WFCloud?.getSnapshot?.()||{};
    const identity=status.authenticated?text('حساب الشركة','Company account','Şirket hesabı','Compte société','Учётная запись компании'):
      access().isRemote()?text('نسخة الجهاز','Device copy','Cihaz kopyası','Copie locale','Копия на устройстве'):text('على هذا الجهاز','On this device','Bu cihazda','Sur cet appareil','На этом устройстве');
    group.append(node('span','',[S.settings?.companyName,identity,day].filter(Boolean).join(' · ')));
    const primary=sales?'select-invoice-type':'cashboxes';
    if(usable(primary))actions.append(destination(primary,'mk-small mk-primary'));
    if(!app&&embedded&&routes.available('accounting'))actions.append(link('accounting'));
    if(!access().isRemote()&&location.hostname==='markrobot.wowfurniture.com.tr'){
      const login=node('a','mk-switch',text('دخول الشركة','Company login','Şirket girişi','Connexion','Вход'));
      login.href='/'+key+'/?wf-cloud=employee';actions.append(login);
    }
    if(app&&!embedded){
      const emblem=node('div','mk-emblem');
      emblem.setAttribute('aria-hidden','true');
      emblem.append(img);
      header.append(emblem,group,actions);
    }else header.append(img,group,actions);
    return header;
  }
  function workspace(target,sales,embedded){
    const standalone=app&&!embedded,launch=standalone?node('div','mk-launch'):target;
    if(standalone){
      identityPane.replaceChildren(brand(sales,false));
      target.replaceChildren(launch);
    }else target.replaceChildren(brand(sales,embedded));
    const showFactory=!sales&&!embedded&&factoryTools.some(usable);
    if(showFactory){
      const tabs=node('div','mk-tabs');
      for(const [key,label,symbol]of [
        ['daily',text('حسابات العملاء','Accounts','Hesaplar','Comptes','Счета'),'finance'],
        ['factory',text('إدارة المعمل','Factory','Fabrika','Usine','Производство'),'manufacturing']]){
        const b=button(label,()=>{
          if(currentTab===key)return;
          currentTab=key;render();
          const next=target.querySelector('.mk-tabs [aria-pressed=true]');next?.focus({preventScroll:true});
          w.WFNavigationMotion?.reveal?.(target.querySelector('.mk-tools'));
        },'mk-action',symbol);
        b.dataset.tab=key;b.setAttribute('aria-pressed',String(currentTab===key));tabs.append(b);
      }
      launch.append(tabs);
    }
    const factory=showFactory&&currentTab==='factory';
    let data;
    if(!factory&&grant('reports.view')){
      try{data=w.WFBusinessLedger.summary(S,day);launch.append(summaryCard(data,sales));}
      catch{launch.append(node('p','mk-warning',text('تعذّر قراءة الأرصدة. راجع السجلات.','Unable to calculate balances. Check records.','Kayıtları kontrol edin.','Vérifiez les données.','Проверьте записи.')));}
    }
    const menu=sales?salesTools:factory?factoryTools:financeTools;
    const actions=tools(menu.filter(id=>!embedded||id!=='finance'));
    if(standalone&&actions.childElementCount>4)launch.append(toolFinder(actions));
    launch.append(actions);
    if(standalone&&!sales)launch.append(palette('home'));
    const body=node('div','mk-columns');target.append(body);
    if((sales||factory)&&can('products'))body.append(products(sales));
    if(!factory&&data&&can('invoices'))body.append(followUp(data,sales));
    if(!sales&&!embedded&&!factory&&grant('costs.view')&&can('products'))body.append(products(false));
    if(factory){
      const section=panel('mk-production');
      heading(section,text('التصميم والإنتاج','Design and production','Tasarım ve üretim','Conception et production','Проектирование и производство'));
      for(const route of ['cad','mark-designer','smart-studio','package-labels','print-history','gallery-orders']){
        const source=document.querySelector('#wf-nav-main [data-page="'+route+'"],#wf-nav-main [data-wf-module-route="'+route+'"]');
        if(!can(route)||!source||source.dataset.wfNavUnavailable==='true')continue;
        const name=source.querySelector('span:not(.nav-icon):not(.nav-badge)')?.textContent.trim()||source.textContent.trim();
        const action=button(name,()=>w.showPage(route),'mk-action',route);
        action.dataset.mkRoute=route;
        section.append(action);
      }
      if(section.childElementCount>1)body.append(section);
    }
    if(embedded)target.append(node('h2','mk-cloud-title',title('finance')));
    // The tablet keyboard mirrors a search field in a dialog. Let it rebind
    // after a stock/payment refresh, but never across account changes.
    if(standalone){
      for(const name of ['tool-search','queue','stock']){
        const field=target.querySelector('.mk-'+name+' .mk-find');
        if(field)field.id='mk-'+name+'-'+currentTab+'-'+scopeVersion;
      }
    }
  }
  function updateCart(){
    if(!app||!can('cart'))return;
    const quantity=QBL_CART.items.reduce((sum,item)=>sum+item.qty,0);
    for(const b of document.querySelectorAll('.mk-work [data-mk-route=cart]')){
      b.querySelector('span:last-child').textContent=title('cart')+(quantity?' · '+quantity:'');
    }
  }
  function jump(tab){
    if(!ready()||!app||!can('dashboard'))return;
    if(currentTab!==tab){currentTab=tab;render();}
    const destination=home.querySelector('.mk-launch')||home;
    destination.tabIndex=-1;
    destination.focus({preventScroll:true});
    destination.scrollIntoView({block:'start',behavior:'instant'});
    w.WFNavigationMotion?.reveal?.(home.querySelector('.mk-tools'));
  }
  function installShortcuts(){
    const grid=byId('wfHomeMetrics')?.querySelector('.stats-grid');
    if(!grid)return;
    // Keep the live greeting carousel, original six-button grid, card editor and
    // context navigation. Only the job-specific action slots need different targets.
    const slots=app==='showroom'?[['add-product','daily',text('أدوات المبيع','Sales tools','Satış araçları','Outils de vente','Инструменты продаж')]]:[
      ['select-client-type','daily',text('التحصيل','Collections','Tahsilat','Encaissements','Платежи')],
      ['select-invoice-type','factory',text('إدارة المعمل','Factory','Fabrika','Usine','Завод')]
    ];
    for(const [page,tab,label] of slots){
      const original=grid.querySelector('button[data-page="'+page+'"]');
      if(!original)continue;
      original.hidden=true;original.style.setProperty('display','none','important');
      let b=grid.querySelector('[data-mk-panel="'+tab+'"]');
      if(!b){
        b=node('button','stat-card wf-sales-action');b.type='button';
        b.dataset.mkPanel=tab;b.dataset.markMotion='card';b.setAttribute('aria-controls','mkWork');
        const image=node('img');image.src='/'+app+'/icon-192.png';image.alt='';
        const symbol=node('span','stat-icon wf-sales-action-icon');
        if(tab==='daily')symbol.append(image);else symbol.innerHTML=w.WFMarkSectionIcons.svg('manufacturing');
        b.append(symbol,node('span','wf-sales-action-label'));
        original.after(b);b.addEventListener('click',()=>jump(tab));
      }
      b.lastChild.textContent=label;
      b.hidden=!can('dashboard')||tab==='factory'&&!factoryTools.some(usable);
    }
  }
  function render(){
    queued=false;
    if(!started)return;
    const next=ready()?JSON.stringify([wfBusinessDBName(),access()?.actor?.()?.id??null]):'';
    const sameScope=!!next&&next===scope;
    if(!sameScope){scope=next;scopeVersion++;filters.clear();currentTab='daily';}
    const input=sameScope&&document.activeElement?.matches('.mk-work .mk-find')?document.activeElement:null;
    const resume=input&&[input.closest('.mk-stock')?'.mk-stock':input.closest('.mk-tool-search')?'.mk-tool-search':'.mk-queue',input.selectionStart,input.selectionEnd];
    active=w.getCurrentPage();
    if(!ready()){
      document.querySelectorAll('#wfHomeMetrics [data-mk-panel]').forEach(b=>b.remove());
      identityPane?.replaceChildren();home.replaceChildren();finance.replaceChildren();currentTab='daily';return;
    }
    day=w.WOWStatementCore.today();
    if(active==='dashboard'&&can('dashboard')){
      if(app)workspace(home,app==='showroom',false);
      else {
        const switches=node('div','mk-launchers');
        for(const key of ['showroom','accounting'])if(routes.available(key))switches.append(link(key));
        home.replaceChildren(switches);
      }
    }else {identityPane?.replaceChildren();home.replaceChildren();}
    if(active==='finance'&&can('finance')&&!w.WFModules?.can('finance.view')){
      workspace(finance,false,true);
    }else finance.replaceChildren();
    if(app){updateCart();installShortcuts();}
    if(resume){
      const search=(active==='finance'?finance:home).querySelector(resume[0]+' .mk-find');
      search?.focus({preventScroll:true});search?.setSelectionRange(resume[1],resume[2]);
    }
  }
  function schedule(){if(!queued){queued=true;queueMicrotask(render);}}
  const stores=['products','companies','invoices','payments','settings'];
  function connect(){
    channel?.close();channel=null;
    if(!ready()||!w.BroadcastChannel)return;
    try{
      channel=new BroadcastChannel('mark-business-v1/'+wfBusinessDBName());
      channel.onmessage=event=>{
        if(!ready()||!Array.isArray(event.data))return;
        const update=stores.filter(s=>event.data.includes(s));
        // Only invalidate. Each window re-reads its own authorized projection
        // through Mark's draft-aware refresh path. No business data on the wire.
        if(update.length)wfApplyCloudChanges({stores:update,delay:70});
      };
    }catch{}
  }
  function committed(names){
    try{
      const changes=stores.filter(s=>names.includes(s));
      if(!changes.length)return;
      channel?.postMessage(changes);
    }catch{}
  }
  function start(){
    if(started)return;
    started=true;
    board.tabIndex=-1;
    if(app){
      placeBoard();
      installBrief();
      w.addEventListener('wf-home-layout-change',placeBoard);
    }else byId('page-dashboard').append(home);
    byId('page-finance')?.querySelector('.wf-ops-body')?.before(finance);
    if(app==='accounting'){
      const panel=byId('stab-app-identity');
      if(panel){
        panel.append(palette('settings'));
        new MutationObserver(()=>panel.querySelector('.mk-palette')?.replaceWith(palette('settings')))
          .observe(root,{attributes:true,attributeFilter:['lang']});
      }
      w.addEventListener('storage',e=>{
        if(e.key===toneKey||e.key===null)applyTone(e.newValue);
      });
    }

    const changes=new MutationObserver(()=>{if(w.getCurrentPage()!==active)schedule();});
    document.querySelectorAll('.page').forEach(page=>changes.observe(page,{attributes:true,attributeFilter:['class']}));
    new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
    w.addEventListener('wf-account-access-change',()=>{connect();schedule();});
    w.addEventListener('wf-cloud-session-change',schedule);
    w.addEventListener('wf-cloud-data-change',event=>{
      const changed=event.detail?.stores||[];
      // A cart restored before its new product arrived must be reconciled once products are visible.
      if(ready()&&can('cart')&&changed.includes('products'))w.qblCartLoad();
      schedule();
    });
    w.addEventListener('wf-cart-state',updateCart);
    w.addEventListener('storage',e=>{if(ready()&&e.key===access().cartKey()&&can('cart'))w.qblCartLoad();});
    w.addEventListener('pagehide',()=>channel?.close());
    w.addEventListener('pageshow',e=>{if(e.persisted){connect();wfApplyCloudChanges({stores});}});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&day!==w.WOWStatementCore.today())schedule();});
    connect();render();
  }
  w.WFBusinessHome=Object.freeze({start,committed,jump});
})(window);
