/* Focused WOW workspaces. The original fields, filters and commands keep their
   handlers, permission checks and state when the layout changes. */
(() => {
  'use strict';
  if (!['showroom','accounting'].includes(window.WFBusinessApp)) return;
  const root = document.documentElement;
  // Compile once per render. Never cache personal fields across account changes.
  const fold=value=>String(value??'').normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g,'')
    .replace(/[ىی]/g,'ي').replace(/ı/g,'i').replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15));
  const categories=new Map(Object.entries({
    coffee_table:'طاولة قهوة وسط sehpa orta coffee table table basse журнальный стол',
    dresser:'طاولة كونسول konsol console dresser консоль',
    side_table:'طاولة جانبية yan sehpa side table table appoint приставной стол',
    tv_table:'طاولة تلفاز تلفزيون tv ünitesi stand meuble télé тумба телевизор'
  }).map(([key,value])=>[key,fold(value)]));
  window.WOWBusinessFilter=(kind,value)=>{
    const normalized=fold(value).trim();
    if(!normalized)return ()=>true;
    const phone=kind==='co' && /^[+\d ().-]+$/.test(normalized) && normalized.replace(/\D/g,'');
    // Ignore separators only for identifiers. Preserve word matching in names.
    const compact=code=>code.replace(/[\s./_#\u2010-\u2015-]+/g,'');
    const identifier=kind!=='co' && /\d/.test(normalized) && compact(normalized);
    const words=normalized.split(/\s+/);
    return row=>{
      if(phone&&fold(row.phone).replace(/\D/g,'').includes(phone))return true;
      if(identifier&&compact(fold(kind==='pr'?row.barcode:row.invNo)).includes(identifier))return true;
      const content=kind==='co'?[row.name,row.buyerName,row.phone]:
        kind==='pr'?[row.name,row.barcode,categories.get(row.type)]:[row.invNo,row.companyName];
      const terms=fold(content.join(' '));
      return words.every(word=>terms.includes(word));
    };
  };
  const lang = () => ['ar','en','tr','fr','ru'].indexOf(root.lang);
  const labels = {
    companies:['دليل العملاء','Client directory','Müşteri rehberi','Répertoire clients','Клиенты'],
    products:['كتالوج المنتجات','Product catalogue','Ürün kataloğu','Catalogue produits','Каталог товаров'],
    invoices:['سجل الفواتير','Invoice register','Faturalar','Registre des factures','Реестр счетов'],
    firstCompany:['أضف أول عميل لمتابعة فواتيره ودفعاته.','Add your first client to track invoices and payments.','Fatura ve ödemeleri izlemek için ilk müşterinizi ekleyin.','Ajoutez un premier client pour suivre ses factures et paiements.','Добавьте первого клиента для учёта счетов и платежей.'],
    firstProduct:['أضف أول منتج لتظهر تفاصيله هنا.','Add a product to see its details here.','Ayrıntıları görmek için bir ürün ekleyin.','Ajoutez un produit pour voir ses détails ici.','Добавьте товар, чтобы увидеть его данные.'],
    firstInvoice:['أنشئ أول فاتورة لمتابعة المبالغ والدفعات.','Create your first invoice to track payments.','Ödemeleri izlemek için ilk faturanızı oluşturun.','Créez une première facture pour suivre les paiements.','Создайте первый счёт для учёта платежей.'],
    chooseClient:['نوع العميل','Client type','Müşteri türü','Type de client','Тип клиента'],
    chooseInvoice:['نوع الفاتورة','Invoice type','Fatura türü','Type de facture','Тип счёта'],
    chooseHint:['اختر الفئة المناسبة لتحديد عملة الفاتورة.','Select a category to set the invoice currency.','Fatura para birimi için bir kategori seçin.','Choisissez une catégorie pour définir la devise.','Выберите категорию для определения валюты счёта.'],
    search:['البحث','Search','Ara','Rechercher','Поиск'],
    filter:['التصنيف','Category','Kategori','Catégorie','Категория'],
    expand:['عرض كل التصنيفات','Show all categories','Tüm kategorileri göster','Voir toutes les catégories','Показать все категории'],
    collapse:['طي التصنيفات','Collapse categories','Kategorileri daralt','Réduire les catégories','Свернуть категории'],
    count:['الإجمالي','Total','Toplam','Total','Всего'],
    matches:['نتائج مطابقة','Matches','Eşleşenler','Résultats','Результаты'],
    none:['لا توجد نتائج مطابقة','No matches','Eşleşme yok','Aucun résultat','Совпадений нет'],
    reset:['عرض الكل','Show all','Tümünü göster','Tout afficher','Показать все'],
    clear:['مسح البحث','Clear search','Aramayı temizle','Effacer la recherche','Очистить поиск']
  };
  const tr = key => labels[key][lang()] || labels[key][1];
  function node(tag,cls,parent) {
    const el=document.createElement(tag);el.className=cls;parent?.append(el);return el;
  }
  function text(el,value) { if (el.textContent!==value) el.textContent=value; }

  // Original local artwork. No web font, image request or animation runtime.
  const motifs={
    companies:'<circle cx="150" cy="107" r="17"/><path d="M118 165v-9a23 23 0 0 1 23-23h18a23 23 0 0 1 23 23v9z"/><path d="M117 101a13 13 0 0 0 0 26m-15 27v-4a14 14 0 0 1 12-14m69-35a13 13 0 0 1 0 26m15 27v-4a14 14 0 0 0-12-14"/>',
    products:'<path d="m150 83 40 21v46l-40 22-40-22v-46z"/><path d="m110 104 40 21 40-21m-40 21v47m-20-78 40 21v14"/>',
    invoices:'<path d="M119 169V86l10 6 10-6 11 6 11-6 10 6 10-6v83l-10-6-10 6-11-6-11 6-10-6z"/><path d="M134 111h32m-32 15h32m-32 16h12"/>',
    cart:'<path d="M101 92h14l12 55h51l14-40h-72m23 14h25"/><circle cx="135" cy="163" r="5"/><circle cx="173" cy="163" r="5"/>'
  };
  function illustration(kind,id) {
    const ink='wow-art-'+id;
    return '<svg class="wow-art" aria-hidden="true" viewBox="0 0 300 250" fill="none" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><linearGradient id="'+ink+'" x1="0.2" y1="0" x2="0.72" y2="1"><stop stop-color="var(--wow-light)"/><stop offset=".57" stop-color="var(--wow-accent)"/><stop offset="1" stop-color="var(--wow-deep)"/></linearGradient></defs>'+
      '<g stroke="currentColor"><circle cx="150" cy="125" r="116" stroke-dasharray="2 8" stroke-width="2" opacity=".24"/><circle cx="150" cy="125" r="99" opacity=".32"/><circle cx="150" cy="125" r="86" stroke-width="10" opacity=".12"/></g>'+
      '<g fill="currentColor"><circle cx="85" cy="50" r="5"/><circle cx="219" cy="196" r="5"/><circle cx="37" cy="147" r="3"/><circle cx="261" cy="92" r="3"/></g>'+
      '<circle cx="150" cy="125" r="75" fill="url(#'+ink+')" stroke="var(--wow-paper)" stroke-width="3"/>'+
      '<g stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="5.5">'+motifs[kind]+'</g>'+
      '<g transform="translate(225 58) rotate(13)"><rect x="-24" y="-20" width="48" height="48" rx="15" fill="currentColor" opacity=".17"/><rect x="-24" y="-24" width="48" height="48" rx="15" fill="var(--wow-paper)"/><path d="m-10 0 7 7 14-15" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>'+
      '<g transform="translate(78 190) rotate(-13)"><rect x="-28" y="-17" width="56" height="34" rx="17" fill="var(--wow-deep)"/><path d="M-13 6v-5m9 5V-6M5 6v-9m9 9V-9" stroke="white" stroke-width="4.2" stroke-linecap="round"/></g>'+
      '<path d="M18 95h12m-6-6v12m238 45h17m-8-8v16" stroke="currentColor" opacity=".55" stroke-width="3" stroke-linecap="round"/></svg>';
  }
  function desk(page,kind) {
    const wrap=node('div','wow-desk');
    const intro=node('div','wow-intro',wrap);
    const copy=node('div','wow-copy',intro);
    const title=node('h2','',copy),hint=node('p','',copy);
    intro.insertAdjacentHTML('beforeend',illustration(kind,page.id));
    const tools=node('div','wow-tools',wrap);
    return {wrap,tools,title,hint};
  }
  // Keep one set of real filter controls, even when the product catalogue
  // replaces its category buttons. Scroll only the strip, never the page.
  function categoryStrip(container,bar) {
    const toggle=node('button','wow-filter-toggle',container);
    toggle.type='button';
    toggle.setAttribute('aria-controls',bar.id);
    toggle.hidden=true;
    toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    let frame=0;
    function measure(){
      frame=0;
      if(!container.clientWidth)return;
      if(!container.classList.contains('is-expanded')){
        const fits=bar.scrollWidth<=container.clientWidth+1;
        if(toggle.hidden!==fits)toggle.hidden=fits;
        const selected=bar.querySelector('.co-stat-pill[aria-pressed=true]');
        if(!selected||fits)return;
        const bounds=bar.getBoundingClientRect(),item=selected.getBoundingClientRect();
        if(item.left<bounds.left-1)bar.scrollLeft+=item.left-bounds.left;
        else if(item.right>bounds.right+1)bar.scrollLeft+=item.right-bounds.right;
      }
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(measure);}
    function update(){
      const open=container.classList.contains('is-expanded');
      toggle.title=tr(open?'collapse':'expand');
      toggle.setAttribute('aria-label',toggle.title);
      toggle.setAttribute('aria-expanded',String(open));
      schedule();
    }
    function expand(open){
      container.classList.toggle('is-expanded',open);
      bar.scrollTop=0;
      update();
    }
    toggle.addEventListener('click',()=>{
      // Safari does not focus tapped buttons. Give Escape a stable owner.
      toggle.focus({preventScroll:true});
      expand(!container.classList.contains('is-expanded'));
    });
    // WebKit may clamp the document to the top while a list clears its old
    // rows. Restore the reading position after the original handler repaints,
    // letting the browser clamp it to the remaining results.
    let beforeFilter=0;
    bar.addEventListener('click',()=>{beforeFilter=window.scrollY;},true);
    bar.addEventListener('click',event=>{
      if(!event.target.closest('.co-stat-pill'))return;
      if(container.classList.contains('is-expanded'))expand(false);
      if(window.scrollY<beforeFilter&&bar.closest('.page.active')){
        window.scrollTo({top:beforeFilter,behavior:'instant'});
      }
    });
    container.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!container.classList.contains('is-expanded'))return;
      event.preventDefault();event.stopPropagation();expand(false);toggle.focus({preventScroll:true});
    });
    if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(container);
    document.fonts?.ready.then(schedule);
    return update;
  }
  function list(kind,gridId,first) {
    const page=document.getElementById('page-'+kind);
    const top=page?.querySelector('.co-page-sticky'),input=top?.querySelector('.wf-smart-search');
    const grid=document.getElementById(gridId),bar=top?.querySelector('.co-stats-bar');
    if (!input || !grid || !bar) return;
    const {wrap,title,hint,tools}=desk(page,kind);
    hint.setAttribute('role','status');
    hint.setAttribute('aria-atomic','true');
    top.after(wrap);
    top.classList.add('wow-list-header');
    const strip=node('div','wow-list-strip',top);
    const field=node('div','wow-field',strip),label=node('label','wow-label',field);
    label.htmlFor=input.id;
    const search=node('div','wow-search',field);
    search.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>';
    search.append(input);
    const clear=node('button','wow-clear',search);
    clear.type='button';clear.textContent='×';
    const filters=node('div','wow-filters',strip),caption=node('div','wow-label',filters);
    caption.id='wow-caption-'+kind;
    bar.setAttribute('role','group');bar.setAttribute('aria-labelledby',caption.id);filters.append(bar);
    const updateStrip=categoryStrip(filters,bar);
    const commands=node('div','wow-commands',tools);
    const place=()=>{
      for (const control of top.querySelectorAll('.co-toolbar-row > .btn, .wf-heading-actions > .btn:not(.wf-employee-settings)')) {
        if(control.hasAttribute('onclick') && control.getAttribute('onclick').startsWith("showPage(")) {
          control.classList.add('wow-create');commands.prepend(control);
        } else commands.append(control);
      }
    };
    place();
    // Extension tools can register after the toolbar has mounted.
    new MutationObserver(place).observe(top.querySelector('.co-toolbar-row'),{childList:true,subtree:true});
    const toggle=top.querySelector('.wf-search-toggle');
    // Keep the shell's / and Ctrl+K shortcuts: this search is always visible.
    if(toggle) toggle.hidden=true;
    const reset=node('div','wow-no-match');
    const message=node('span','',reset);message.setAttribute('role','status');
    const showAll=node('button','btn btn-s',reset);showAll.type='button';
    grid.before(reset);
    function clearField() {
      input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));
      // Focusing the source would reopen the mirrored tablet keyboard.
      if(!matchMedia('(pointer:coarse)').matches)input.focus({preventScroll:true});
    }
    clear.addEventListener('click',clearField);
    input.addEventListener('input',()=>{clear.hidden=!input.value;});
    input.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&input.value){e.preventDefault();e.stopPropagation();clearField();}
    });
    showAll.addEventListener('click',()=>{
      clearField();
      if(kind==='invoices'&&typeof S==='object'&&S.invClientFilter) {
        document.querySelector('#invClientFilterBar button')?.click();
      }
      const all=bar.querySelector('.co-stat-pill');
      all?.click();
      bar.querySelector('.co-stat-pill')?.focus({preventScroll:true});
    });
    function refresh(){
      const total=bar.querySelector('.csp-num')?.textContent || '0';
      const empty=!!grid.querySelector('.co-empty-state');
      const client=kind==='invoices'&&typeof S==='object'&&!!S.invClientFilter;
      const constrained=client || !!input.value.trim() || !!bar.querySelector('.co-stat-pill[aria-pressed=true]:not(:first-child)');
      const filtered=empty && (constrained || Number(total)>0);
      const primary=commands.querySelector('.wow-create:not([data-wf-access-hidden]):not([hidden])');
      const intro=empty && Number(total)===0 && !constrained;
      wrap.classList.toggle('wow-welcome',intro);
      page.classList.toggle('wow-has-empty',empty);
      text(title,tr(kind));
      const tip=primary ? tr(first) : grid.querySelector('h3')?.textContent||'';
      const count=grid.dataset.wowMatches;
      text(hint,intro ? tip : constrained && count!==undefined ? tr('matches')+' · '+count : tr('count')+' · '+total);
      text(label,tr('search'));text(caption,tr('filter'));
      updateStrip();
      clear.setAttribute('aria-label',tr('clear'));clear.hidden=!input.value;
      reset.hidden=!filtered;text(showAll,tr('reset'));text(message,filtered?tr('none'):'');
    }
    const monitor=new MutationObserver(refresh);
    monitor.observe(grid,{childList:true,attributes:true,attributeFilter:['data-wow-matches']});
    monitor.observe(bar,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});
    monitor.observe(commands,{subtree:true,attributes:true,attributeFilter:['hidden','data-wf-access-hidden']});
    monitor.observe(root,{attributes:true,attributeFilter:['lang']});
    refresh();
  }
  function choice(kind,route,key) {
    const page=document.getElementById('page-select-'+route+'-type');
    const choices=page?.querySelector('.client-type-step-card')?.parentElement;
    if(!choices)return;
    const {wrap,title,hint,tools}=desk(page,kind);
    choices.before(wrap);tools.append(choices);wrap.classList.add('wow-choice');
    function update(){text(title,tr(key));text(hint,tr('chooseHint'));}
    new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']});
    update();
  }
  function mount(){
    list('companies','coGrid','firstCompany');list('invoices','invListContainer','firstInvoice');list('products','prGrid','firstProduct');
    choice('companies','client','chooseClient');choice('invoices','invoice','chooseInvoice');
    const cart=document.getElementById('wfCartEmpty');
    if(cart)cart.insertAdjacentHTML('afterbegin',illustration('cart','cart'));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
