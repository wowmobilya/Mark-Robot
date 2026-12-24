/* Screen-only invoice fitting. The paper markup remains owned by the exporter. */
(() => {
  'use strict';
  function fitLayout(available, width, height, mode = 'fit', availableHeight, pageHeight) {
    if (![available, width, height].every(Number.isFinite) || available <= 0 || width <= 0 || height < 0) return null;
    const pageFit = mode === 'page', fit = mode === 'fit' || pageFit;
    const heightScale = pageFit && availableHeight > 0 && pageHeight > 0 ? availableHeight / pageHeight : 1;
    const scale = fit ? Math.min(1, available / width, heightScale) : Math.min(2, Math.max(.1, Number(mode) || 1));
    return {scale, width:fit ? Math.min(available, width * scale) : width * scale, height:height * scale};
  }
  function foldText(input, locale, offsets = false) {
    let text = '', offset = 0;
    const starts = [], ends = [];
    for (const original of input) {
      const end = offset + original.length;
      const lower = locale === 'tr' ? original.toLocaleLowerCase('tr') : original.toLowerCase();
      const folded = lower.normalize('NFKD').replace(/[\p{M}\u0640]/gu,'')
        .replace(/[\u0660-\u0669\u06f0-\u06f9]/g,digit => String(digit.charCodeAt(0) & 15));
      for (let i = 0; i < folded.length; i++) {
        const character = /\s/.test(folded[i]) ? ' ' : folded[i];
        if (character === ' ' && text.endsWith(' ')) { if (offsets) ends[ends.length-1] = end; continue; }
        text += character;
        if (offsets) {starts.push(offset);ends.push(end);}
      }
      if (!folded && offsets && ends.length) ends[ends.length-1] = end;
      offset = end;
    }
    return {text, starts, ends};
  }
  const extraCopy = {
    ar:{paperColor:'لون البروفرما',tools:'أدوات المعاينة',whole:'الصفحة كاملة',previous:'الصفحة السابقة',next:'الصفحة التالية',number:'رقم الصفحة',go:'انتقل',find:'بحث داخل الفاتورة',previousMatch:'النتيجة السابقة',nextMatch:'النتيجة التالية',noMatches:'لا توجد نتائج',limit:'أول 500 نتيجة',summary:'ملخص الفاتورة',reference:'رقم الفاتورة',customer:'العميل',lines:'عدد البنود',total:'الإجمالي',paid:'المدفوع',balance:'المتبقي',copyReference:'نسخ الرقم',copySummary:'نسخ الملخص',copied:'تم النسخ',copyError:'تعذّر النسخ. يمكنك تحديد النص ونسخه.'},
    en:{paperColor:'Proforma colour',tools:'Preview tools',whole:'Fit whole page',previous:'Previous page',next:'Next page',number:'Page number',go:'Go',find:'Find in invoice',previousMatch:'Previous match',nextMatch:'Next match',noMatches:'No matches',limit:'First 500 matches',summary:'Invoice summary',reference:'Invoice number',customer:'Customer',lines:'Line items',total:'Total',paid:'Paid',balance:'Balance due',copyReference:'Copy number',copySummary:'Copy summary',copied:'Copied',copyError:'Copy failed. You can select and copy the text.'},
    tr:{paperColor:'Proforma rengi',tools:'Önizleme araçları',whole:'Tam sayfaya sığdır',previous:'Önceki sayfa',next:'Sonraki sayfa',number:'Sayfa numarası',go:'Git',find:'Faturada bul',previousMatch:'Önceki sonuç',nextMatch:'Sonraki sonuç',noMatches:'Sonuç yok',limit:'İlk 500 sonuç',summary:'Fatura özeti',reference:'Fatura numarası',customer:'Müşteri',lines:'Kalem sayısı',total:'Toplam',paid:'Ödenen',balance:'Kalan',copyReference:'Numarayı kopyala',copySummary:'Özeti kopyala',copied:'Kopyalandı',copyError:'Kopyalanamadı. Metni seçip kopyalayabilirsiniz.'},
    fr:{paperColor:'Couleur de la pro forma',tools:'Outils d’aperçu',whole:'Page entière',previous:'Page précédente',next:'Page suivante',number:'Numéro de page',go:'Aller',find:'Rechercher dans la facture',previousMatch:'Résultat précédent',nextMatch:'Résultat suivant',noMatches:'Aucun résultat',limit:'500 premiers résultats',summary:'Résumé de la facture',reference:'Numéro de facture',customer:'Client',lines:'Nombre de lignes',total:'Total',paid:'Payé',balance:'Solde dû',copyReference:'Copier le numéro',copySummary:'Copier le résumé',copied:'Copié',copyError:'Copie impossible. Vous pouvez sélectionner et copier le texte.'},
    ru:{paperColor:'Цвет проформы',tools:'Инструменты просмотра',whole:'Страница целиком',previous:'Предыдущая страница',next:'Следующая страница',number:'Номер страницы',go:'Перейти',find:'Поиск по счёту',previousMatch:'Предыдущий результат',nextMatch:'Следующий результат',noMatches:'Совпадений нет',limit:'Первые 500 результатов',summary:'Сводка по счёту',reference:'Номер счёта',customer:'Клиент',lines:'Позиций',total:'Итого',paid:'Оплачено',balance:'К оплате',copyReference:'Копировать номер',copySummary:'Копировать сводку',copied:'Скопировано',copyError:'Копирование не удалось. Можно выделить и скопировать текст.'}
  };
  function createPreparationQueue({read, build, apply, onError = () => {}}) {
    let running = null, pending = false;
    function isCurrent(snapshot){
      const current=read();
      return current&&current.key===snapshot.key&&current.context===snapshot.context;
    }
    async function drain() {
      do {
        pending = false;
        const snapshot = read(); if (!snapshot) continue;
        let result;
        try {
          result = await build(snapshot);
          if (isCurrent(snapshot)) await apply(result, snapshot);
        } catch (error) { if (isCurrent(snapshot)) onError(error); }
        finally { result?.dispose?.(); }
      } while (pending);
    }
    function prepare() {
      pending = true;
      if (!running) running = drain().finally(() => {
        running = null;
        // A request can arrive after drain has finished but before this
        // promise settles (for example while reopening an empty preview).
        if (pending) return prepare();
      });
      return running;
    }
    return {prepare};
  }
  const copy = {
    ar:{expand:'توسيع المعاينة',restore:'إظهار الأوامر',fit:'ملاءمة الشاشة',actual:'حجم كامل',in:'تكبير',out:'تصغير',language:'لغة الفاتورة',print:'طباعة',share:'مشاركة',settings:'الخيارات',close:'إغلاق',pages:'صفحات',note:'ملاحظة Excel',preparing:'جارٍ ترتيب الصفحات…',failed:'تعذّر ترتيب الصفحات الآن. يمكنك إعادة فتح المعاينة.'},
    en:{expand:'Expand preview',restore:'Show actions',fit:'Fit width',actual:'Actual size',in:'Zoom in',out:'Zoom out',language:'Invoice language',print:'Print',share:'Share',settings:'Options',close:'Close',pages:'Pages',note:'Excel note',preparing:'Arranging pages…',failed:'Pages could not be arranged. Reopen the preview to retry.'},
    tr:{expand:'Önizlemeyi genişlet',restore:'İşlemleri göster',fit:'Ekrana sığdır',actual:'Gerçek boyut',in:'Yakınlaştır',out:'Uzaklaştır',language:'Fatura dili',print:'Yazdır',share:'Paylaş',settings:'Seçenekler',close:'Kapat',pages:'Sayfa',note:'Excel notu',preparing:'Sayfalar düzenleniyor…',failed:'Sayfalar düzenlenemedi. Önizlemeyi yeniden açın.'},
    fr:{expand:'Agrandir l’aperçu',restore:'Afficher les commandes',fit:'Ajuster',actual:'Taille réelle',in:'Agrandir',out:'Réduire',language:'Langue de facture',print:'Imprimer',share:'Partager',settings:'Options',close:'Fermer',pages:'Pages',note:'Note Excel',preparing:'Mise en page…',failed:'Mise en page indisponible. Rouvrez l’aperçu.'},
    ru:{expand:'Развернуть просмотр',restore:'Показать действия',fit:'По ширине',actual:'Полный размер',in:'Увеличить',out:'Уменьшить',language:'Язык счёта',print:'Печать',share:'Отправить',settings:'Параметры',close:'Закрыть',pages:'Страниц',note:'О файле Excel',preparing:'Подготовка страниц…',failed:'Не удалось подготовить страницы. Откройте просмотр снова.'}
  };
  function mount(document, window) {
    const modal = document.getElementById('pdfModal'), wrap = document.getElementById('invoicePaperWrap');
    if (!modal || !wrap || window.WFInvoicePreview) return window.WFInvoicePreview || null;
    const panel = modal.querySelector('.modal'), bar = modal.querySelector('.pdf-bar'), viewport = wrap.parentElement;
    if (!panel || !bar || !viewport) return null;
    const locale = () => Object.hasOwn(copy,document.documentElement.lang) ? document.documentElement.lang : 'en';
    const lang = () => ({...copy[locale()],...extraCopy[locale()]});
    const make = (tag, name, text) => {const el=document.createElement(tag);el.className=name;if(text!==undefined)el.textContent=text;return el;};
    const paths = {
      expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
      restore:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5"/>',
      globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
      width:'<path d="M3 4v16m18-16v16M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3"/>',
      fit:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 8h8v8H8z"/>',
      in:'<path d="M12 5v14M5 12h14"/>',out:'<path d="M5 12h14"/>',
      print:'<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 12h1"/>',
      share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/>',
      settings:'<path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6M9 15v6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
      palette:'<path d="M12 3a9 9 0 1 0 0 18c2 0 2.5-1.6 1.7-2.9-1.2-2 .3-3.5 2-3.5h1.5c2.2 0 3.8-1.8 3.8-4C21 6.1 17 3 12 3Z"/><circle cx="7" cy="12" r=".85"/><circle cx="10" cy="8" r=".85"/><circle cx="15" cy="8" r=".85"/>',
      search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
      previous:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
      copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'
    };
    function glyph(name) {const el=make('span','wf-preview-glyph');el.setAttribute('aria-hidden','true');el.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';return el;}
    const localized=[];
    function label(el,key,visible=true,icon) {
      el.type='button';
      const caption=make('span','',lang()[key]);if(icon)el.replaceChildren(glyph(icon),...(visible?[caption]:[]));
      else if(visible)el.replaceChildren(caption);
      localized.push({el,key,caption:visible?caption:null});
      return el;
    }
    function button(key,visible,icon,action) {const el=label(make('button','wf-preview-control'),key,visible,icon);el.addEventListener('click',action);return el;}
    modal.classList.add('wf-invoice-preview');
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    const title=bar.querySelector('.wf15-preview-title-main');
    if(title){title.id='wfInvoicePreviewTitle';modal.setAttribute('aria-labelledby',title.id);}
    const badge=bar.querySelector('.wf15-preview-title-badge');
    viewport.classList.add('wf-invoice-preview-viewport');viewport.tabIndex=0;
    viewport.setAttribute('role','region');viewport.setAttribute('aria-labelledby','wfInvoicePreviewTitle');
    const originalActions=bar.querySelector('.wf15-preview-actions');
    const close=originalActions?.querySelector('.close');if(close){label(close,'close',false,'close');bar.append(close);}
    const language=bar.querySelector('#wf14PreviewLangControl');
    const languageToggle=make('button','wf-preview-language-toggle');languageToggle.id='wfInvoicePreviewLanguage';languageToggle.type='button';
    languageToggle.setAttribute('aria-controls','wf14PreviewLangControl');languageToggle.setAttribute('aria-expanded','false');
    if(language){language.hidden=true;bar.append(languageToggle,language);}
    function setLanguages(show){
      if(!language)return;
      language.hidden=!show;languageToggle.setAttribute('aria-expanded',String(show));
    }
    languageToggle.addEventListener('click',()=>{
      if(language.hidden){setPalette(false);setTools(false);}
      setLanguages(language.hidden);
    });
    language?.addEventListener('click',event=>{
      if(!event.target.closest('[data-pvlang]'))return;
      setLanguages(false);languageToggle.focus({preventScroll:true});
    });
    const toolbar=make('div','wf-invoice-preview-toolbar');
    let mode='fit',scale=1,queued=false,wasOpen=false,observedPaper=null,prepareTimer=null,layoutError=false;
    let readingAnchor=null, readingFrame=0, searchTimer=0, observedInvoice=null, previewScope=null;
    let pages=[],currentPage=0,searchResults=[],activeMatch=-1,searchCapped=false;
    const fit=button('fit',true,'width',()=>changeZoom('fit'));
    const minus=button('out',false,'out',()=>changeZoom(Math.max(.1,scale-.15)));
    const plus=button('in',false,'in',()=>changeZoom(Math.min(2,scale+.15)));
    const percent=make('output','wf-preview-percent');percent.setAttribute('aria-live','polite');
    const actual=button('actual',true,null,()=>changeZoom(1));actual.textContent='1:1';actual.dir='ltr';localized.at(-1).caption=null;
    const expand=button('expand',false,'expand',()=>setExpanded(!modal.classList.contains('wf-preview-expanded')));
    const expansion=localized.at(-1);
    expand.classList.add('wf-preview-expand');expand.setAttribute('aria-pressed','false');
    toolbar.append(fit,minus,percent,plus,actual,expand);bar.append(toolbar);
    function setExpanded(on){
      if(on){setPalette(false);setTools(false);setLanguages(false);}
      modal.classList.toggle('wf-preview-expanded',on);
      expansion.key=on?'restore':'expand';expand.replaceChildren(glyph(expansion.key));
      expand.setAttribute('aria-pressed',String(on));translate();
    }
    const tools=make('section','wf-preview-tools');tools.id='wfInvoicePreviewTools';tools.hidden=true;
    const toggleTools=button('tools',false,'search',()=>setTools(tools.hidden));
    toggleTools.classList.add('wf-preview-tools-toggle');toggleTools.setAttribute('aria-controls',tools.id);
    toggleTools.setAttribute('aria-expanded','false');bar.append(toggleTools);
    const navigation=make('div','wf-preview-tool-row wf-preview-pagination');
    const pagePrevious=button('previous',false,'previous',()=>jumpToPage(currentPage-1));
    const pageNext=button('next',false,'next',()=>jumpToPage(currentPage+1));
    const pageInput=make('input','wf-preview-page-input');pageInput.inputMode='numeric';pageInput.maxLength=7;
    const pageGo=button('go',true,null,()=>jumpToPage(enteredPage()));
    pageInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();jumpToPage(enteredPage());}});
    const whole=button('whole',true,'fit',()=>{
      if(mode==='page'){jumpToPage(currentPage);return;}
      readingAnchor={page:currentPage};changeZoom('page');
    });
    navigation.append(pagePrevious,pageInput,pageGo,pageNext,whole);
    const searchPanel=make('div','wf-preview-tool-row wf-preview-find');
    const query=make('input','wf-preview-query');query.type='search';query.maxLength=120;
    const previousMatch=button('previousMatch',false,'previous',()=>advanceMatch(-1));
    const nextMatch=button('nextMatch',false,'next',()=>advanceMatch(1));
    const searchOutput=make('output','wf-preview-tool-status');searchOutput.setAttribute('aria-live','polite');
    query.addEventListener('input',()=>{window.clearTimeout(searchTimer);searchTimer=window.setTimeout(()=>runSearch(true),90);});
    query.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();advanceMatch(event.shiftKey?-1:1);}});
    searchPanel.append(query,previousMatch,nextMatch,searchOutput);
    const summary=make('details','wf-preview-summary'),summaryTitle=make('summary','',lang().summary);
    const facts=make('dl','wf-preview-facts');
    const copyTools=make('div','wf-preview-copy-tools');
    const copyReference=button('copyReference',true,'copy',()=>copyFact('reference'));
    const copySummary=button('copySummary',true,'copy',()=>copyFact('summary'));
    const copyOutput=make('output','wf-preview-tool-status');copyOutput.setAttribute('role','status');
    localized.push({el:summaryTitle,key:'summary',caption:summaryTitle});
    summary.addEventListener('toggle',()=>{if(summary.open)renderFacts();});
    copyTools.append(copyReference,copySummary,copyOutput);summary.append(summaryTitle,facts,copyTools);
    tools.append(navigation,searchPanel,summary);bar.after(tools);
    const marker=make('div','wf-preview-search-marker');marker.hidden=true;marker.setAttribute('aria-hidden','true');viewport.append(marker);
    const footer=make('div','wf-invoice-preview-footer');
    if(originalActions){
      originalActions.classList.add('wf-invoice-preview-actions');
      const print=originalActions.querySelector('[onclick="printInvoice()"]');
      const share=originalActions.querySelector('[onclick="openUnifiedShareModal(event)"]');
      const settings=originalActions.querySelector('[onclick^="openPrintOptionsModal"]');
      if(print){label(print,'print',true,'print');print.className='btn btn-p wf-preview-primary';originalActions.prepend(print);}
      if(share){label(share,'share',true,'share');share.className='btn btn-s';originalActions.append(share);}
      if(settings){label(settings,'settings',true,'settings');settings.className='btn btn-s';originalActions.append(settings);}
      footer.append(originalActions);
    }
    const pageCount=make('span','wf-preview-page-count');
    const status=make('span','wf-preview-status');status.setAttribute('role','status');status.hidden=true;
    (title?.parentElement||bar).append(pageCount);viewport.after(status);
    const hint=panel.querySelector('[data-i18n="excel_hint"]');
    if(hint){const note=make('details','wf-preview-export-note'),summary=make('summary','',lang().note);localized.push({el:summary,key:'note',caption:summary});note.append(summary,hint);tools.append(note);}
    panel.append(footer);
    const open=()=>modal.classList.contains('open');
    const invoice=()=>typeof _lastPreviewInv==='undefined'?null:_lastPreviewInv;
    const allowed=key=>!window.WFAccountAccess || window.WFAccountAccess.can?.(key)===true;
    function scope(){
      const access=window.WFAccountAccess, actor=access?.actor?.(), cloud=window.WFCloud?.getSnapshot?.();
      return JSON.stringify([actor?.id||'',cloud?.workspaceId||'',cloud?.sessionVersion||'',cloud?.authGeneration||'']);
    }
    const safeCopy = () => open() && previewScope===scope() && allowed('invoices.view') && allowed('invoices.export');
    function setTools(show){
      if(show&&!validPreview())return;
      tools.hidden=!show;toggleTools.setAttribute('aria-expanded',String(show));
      if(show){setPalette(false);setLanguages(false);renderPageNav();renderFacts();}
      else if(tools.contains(document.activeElement))toggleTools.focus();
    }
    function enteredPage(){
      const value=foldText(pageInput.value,locale()).text.trim();
      return /^\d+$/.test(value)?Number(value)-1:NaN;
    }
    function renderPageNav(){
      const count=pages.length;
      pagePrevious.disabled=!count||currentPage===0;pageNext.disabled=!count||currentPage>=count-1;
      pageInput.disabled=pageGo.disabled=!count;whole.disabled=!count;
      if(document.activeElement!==pageInput)pageInput.value=count?String(currentPage+1):'';
      const reference=validPreview()?String(invoice()?.invNo??''):'';
      const meter=count?(currentPage+1)+' / '+count:'';
      pageCount.textContent=[reference,meter].filter(Boolean).join('  ·  ');
      pageCount.title=[reference,meter&&lang().pages+' '+meter].filter(Boolean).join(' · ');
      whole.setAttribute('aria-pressed',String(mode==='page'));
    }
    function resetTools(){
      query.value='';pageInput.value='';copyOutput.textContent='';facts.replaceChildren();summary.open=false;summary.hidden=true;
      tools.hidden=true;toggleTools.setAttribute('aria-expanded','false');
      runSearch();
    }
    const validPreview=()=>open()&&previewScope===scope()&&allowed('invoices.view');
    const invoiceKey=()=>JSON.stringify([invoice()?.id??null,invoice()?.invNo??null]);
    function jumpToPage(index){
      if(!validPreview()||!pages.length)return;
      const target=Number.isInteger(index)?Math.max(0,Math.min(index,pages.length-1)):currentPage;
      const top=pages[target].getBoundingClientRect().top-viewport.getBoundingClientRect().top;
      viewport.scrollTop+=top-2;
      currentPage=target;pageInput.value=String(target+1);renderPageNav();
    }
    function updateReading(){
      readingFrame=0;
      if(!open())return;
      const top=viewport.getBoundingClientRect().top+Math.min(26,viewport.clientHeight/6);
      let lo=0,hi=pages.length-1;
      while(lo<hi){
        const mid=Math.ceil((lo+hi)/2);
        if(pages[mid].getBoundingClientRect().top<=top)lo=mid;else hi=mid-1;
      }
      if(pages.length>1&&viewport.scrollTop>0&&viewport.scrollHeight-viewport.clientHeight-viewport.scrollTop<=2)lo=pages.length-1;
      if(lo!==currentPage){currentPage=lo;renderPageNav();}
      paintMatch(false);
    }
    viewport.addEventListener('scroll',()=>{if(!readingFrame&&open())readingFrame=window.requestAnimationFrame(updateReading);},{passive:true});
    function searchStatus(){
      previousMatch.disabled=nextMatch.disabled=!searchResults.length;
      searchOutput.textContent=searchResults.length
        ? String(activeMatch+1)+' / '+searchResults.length+(searchCapped?' · '+lang().limit:'')
        : query.value.trim()?lang().noMatches:'';
    }
    function runSearch(reveal=false){
      window.clearTimeout(searchTimer);searchTimer=0;
      searchResults=[];activeMatch=-1;searchCapped=false;
      const paper=wrap.firstElementChild;
      const needle=foldText(query.value,locale()).text.trim();
      if(validPreview()&&paper&&needle){
        const walker=document.createTreeWalker(paper,window.NodeFilter.SHOW_TEXT);
        let node;
        while((node=walker.nextNode())){
          if(!node.data.trim()||node.parentElement.closest('script,style,[hidden],[aria-hidden="true"]'))continue;
          const {text,starts,ends}=foldText(node.data,locale(),true);
          for(let at=text.indexOf(needle);at!==-1;at=text.indexOf(needle,at+needle.length)){
            if(searchResults.length===500){searchCapped=true;break;}
            const range=document.createRange();range.setStart(node,starts[at]);range.setEnd(node,ends[at+needle.length-1]);
            searchResults.push(range);
          }
          if(searchCapped)break;
        }
      }
      if(searchResults.length)activeMatch=0;
      searchStatus();paintMatch(reveal);
    }
    function advanceMatch(direction){
      if(searchTimer){runSearch(false);paintMatch(true);return;}
      if(!searchResults.length)return;
      activeMatch=(activeMatch+direction+searchResults.length)%searchResults.length;
      searchStatus();paintMatch(true);
    }
    function paintMatch(reveal){
      const range=searchResults[activeMatch];
      if(!range||!range.startContainer.isConnected||!open()){marker.hidden=true;return;}
      const rect=range.getBoundingClientRect(),view=viewport.getBoundingClientRect();
      if(!rect.width||!rect.height){marker.hidden=true;return;}
      if(reveal){
        if(rect.top<view.top+12||rect.bottom>view.bottom-12)viewport.scrollTop+=rect.top-view.top-viewport.clientHeight/3;
        if(rect.left<view.left+12||rect.right>view.right-12)viewport.scrollLeft+=rect.left-view.left-20;
        paintMatch(false);return;
      }
      marker.hidden=false;marker.style.top=(rect.top-view.top+viewport.scrollTop)+'px';
      marker.style.left=(rect.left-view.left+viewport.scrollLeft)+'px';
      marker.style.width=rect.width+'px';marker.style.height=rect.height+'px';
    }
    function readFacts(){
      const inv=invoice();
      if(!inv||!validPreview())return [];
      const labels=lang(), rows=[];
      const add=(key,value)=>{if(value!==undefined&&value!==null&&String(value).trim())rows.push([key,labels[key],String(value)]);};
      add('reference',inv.invNo);add('customer',window.wfCategoryName?.(inv.companyName,window.wfInvoiceCategory?.(inv),locale())||inv.companyName);
      if(Array.isArray(inv.items))add('lines',new Intl.NumberFormat(locale(),{numberingSystem:'latn'}).format(inv.items.length));
      const currency=['USD','EUR','TRY'].includes(inv.currency)?inv.currency:inv.currency?null:'USD';
      const state=typeof S==='undefined'?{}:S;
      const power=currency==='TRY'?Number(inv.usdTry||state.usdTry):currency==='EUR'?Number(inv.usdEur||state.usdEur):1;
      const number=numberValue=>numberValue!==null&&numberValue!==undefined&&String(numberValue).trim()!==''&&Number.isFinite(Number(numberValue));
      const grand=inv.grandTotal??inv.grandTotalUSD;
      if(!currency||!Number.isFinite(power)||power<=0||!number(grand))return rows;
      const money=new Intl.NumberFormat('en-US',{style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2});
      const total=Number(grand);add('total',money.format(total*power));
      if(typeof wfStatementPaymentUSD==='function'&&Array.isArray(inv.payments)&&window.WFBusinessLedger){
        const paid=WFBusinessLedger.deposit(inv.depositUSD??inv.deposit,inv.payments,inv)+inv.payments.reduce((sum,payment)=>sum+wfStatementPaymentUSD(payment,inv),0);
        if(Number.isFinite(paid)){
          const balance=WFBusinessLedger.balance(total,paid,locale());
          add('paid',money.format(paid*power));
          if(balance.amountUSD!=null)rows.push(['balance',balance.label||labels.balance,money.format(balance.amountUSD*power)]);
        }
      }
      return rows;
    }
    function renderFacts(){
      const rows=readFacts();summary.hidden=!rows.length;
      facts.replaceChildren(...rows.map(([,label,value])=>{
        const row=make('div','');const description=make('dd','',value);description.dir='auto';
        row.append(make('dt','',label),description);return row;
      }));
      const permitted=safeCopy();copyReference.hidden=!permitted||!rows.some(([key])=>key==='reference');copySummary.hidden=!permitted;
    }
    async function copyFact(kind){
      if(!safeCopy())return;
      const rows=readFacts(), previous=invoice(), owner=previewScope;
      const value=kind==='reference'?rows.find(([key])=>key==='reference')?.[2]:rows.map(([,label,text])=>label+': '+text).join('\n');
      if(!value)return;
      let success=false;
      try{await window.navigator.clipboard.writeText(value);success=true;}catch{}
      if(open()&&previewScope===owner&&invoice()===previous&&safeCopy())copyOutput.textContent=success?lang().copied:lang().copyError;
    }
    modal.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!inkPanel.hidden){event.preventDefault();event.stopPropagation();setPalette(false);return;}
      if(event.key==='Escape'&&modal.classList.contains('wf-preview-expanded')){
        event.preventDefault();event.stopPropagation();setExpanded(false);expand.focus({preventScroll:true});return;
      }
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f'){
        event.preventDefault();if(modal.classList.contains('wf-preview-expanded'))setExpanded(false);setTools(true);query.focus();query.select();
      }
    });
    // Use the statement's contrast-safe ink and tints. The PDF builder clones
    // individual rows and footer sections into a separate document, so keep
    // their final colours inline and leave all dimensions and values intact.
    const inkModes=['original','smart','copper','forest','slate','custom'];
    const hex=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
    const inkSession=new Map();
    function inkKey(){
      const id=window.WFAccountAccess?.cartKey?.();
      return id?'wf.paper.v1.'+[window.WFBusinessApp||'mark',id,'proforma-ink'].join('.'):null;
    }
    function readInk(){
      const key=inkKey();
      let value=inkSession.get(key||scope());
      if(!value&&key)try{value=localStorage.getItem(key);}catch{}
      return hex(value)||inkModes.slice(0,-1).includes(value)?value:'original';
    }
    function appInk(){
      const accent=getComputedStyle(modal).getPropertyValue('--wow-accent').trim();
      return hex(accent)?accent:window.WFDocumentLayouts?.applicationInk?.()||'#21445d';
    }
    let sampledLogo=null;
    function theme(value,src){
      const brand=appInk();
      if(value==='smart'&&src&&sampledLogo?.src===src)value=sampledLogo.ink||brand;
      const sample=make('i','');
      sample.style.cssText=window.WFDocumentLayouts?.paperInk?.(value,brand)||'';
      return name=>sample.style.getPropertyValue('--'+name).trim();
    }
    const sellerLogo=root=>root.querySelector('.wf-invoice-header > :first-child img');
    function decorate(paper,layout){
      if(!paper||layout==='classic'||!window.WFDocumentLayouts?.paperInk)return;
      const tone=theme(readInk(),sellerLogo(paper)?.getAttribute('src'));
      const ink=tone('ink'),line=tone('rule'),shade=tone('shade'),wash=tone('wash');
      if(!ink)return;
      const compact=layout==='compact',head=paper.querySelector('.wf-invoice-header');
      if(head){
        head.style.borderBottomColor=ink;
        const seller=head.querySelector('strong'),center=head.children[1];
        if(seller)seller.style.color=ink;
        if(center){
          center.style.backgroundColor=compact?'white':wash;
          center.style.borderRadius=compact?'0':'0 0 12px 12px';
          if(center.firstElementChild)center.firstElementChild.style.color=ink;
        }
      }
      let index=0;
      for(const chunk of paper.querySelectorAll('.invoice-chunk')){
        chunk.style.borderColor=line;
        for(const th of chunk.querySelectorAll('th')){
          th.style.backgroundColor=compact?shade:ink;
          th.style.color=compact?ink:'#fff';
          th.style.borderColor=compact?line:'rgba(255,255,255,.23)';
        }
        for(const row of chunk.querySelectorAll('tbody>tr')){
          const total=row.cells[0]?.colSpan===6;
          if(!total&&row.cells[0]?.colSpan!==1)continue;
          const fill=total?shade:(!compact&&index++%2?wash:'white');
          for(const cell of row.cells){
            cell.style.borderColor=line;cell.style.backgroundColor=fill;
            if(total)cell.style.color=ink;
          }
        }
      }
      for(const el of paper.querySelectorAll('.ip-footer-wrapper [style]')){
        const style=el.style,bg=style.backgroundColor;
        if(style.borderStyle==='solid'||style.borderBottomStyle==='solid'||style.borderTopStyle==='solid')style.borderColor=line;
        if(['rgb(84, 84, 93)','rgb(33, 68, 93)','rgb(36, 47, 56)','rgb(26, 26, 46)'].includes(bg)){
          style.backgroundColor=ink;
        }else if(bg==='rgb(247, 247, 247)'||bg==='rgb(250, 250, 250)'){
          style.backgroundColor=bg==='rgb(247, 247, 247)'?shade:wash;
        }else if(bg==='rgb(224, 224, 224)')style.backgroundColor=line;
        if(style.color==='rgb(26, 26, 46)')style.color=ink;
        if(style.color==='rgb(136, 136, 136)')style.color='#525e68';
      }
    }
    const inkPanel=make('section','wf-preview-ink'),inkToggle=button('paperColor',false,'palette',()=>setPalette(inkPanel.hidden));
    inkPanel.hidden=true;inkPanel.id='wfInvoiceInk';bar.after(inkPanel);
    inkToggle.classList.add('wf-preview-palette-toggle');
    inkToggle.setAttribute('aria-controls',inkPanel.id);inkToggle.setAttribute('aria-expanded','false');
    if(badge)badge.replaceWith(inkToggle);else bar.querySelector('.wf15-preview-title')?.prepend(inkToggle);
    const layoutPick=make('select',''),inkPick=make('select',''),customPick=make('input','');
    layoutPick.id='wfInvoicePaperLayout';inkPick.id='wfInvoicePaperInk';customPick.id='wfInvoicePaperCustom';customPick.type='color';
    for(const field of [layoutPick,inkPick,customPick]){
      const label=make('label','');
      label.append(make('span',''),field);inkPanel.append(label);
    }
    function syncPalette(){
      const words=window.WFDocumentLayouts?.word;
      if(!words)return;
      const current=readInk(),layout=invoice()?.printOpts?.design||window.WFDocumentLayouts.pref('proforma');
      const name=k=>words(k,locale());
      const options=(field,keys,value)=>{
        if(field.lang!==locale()){
          field.replaceChildren(...keys.map(k=>new Option(name(k),k)));
          field.lang=locale();
        }
        field.value=value;
      };
      const tone=theme(current,sellerLogo(wrap)?.getAttribute('src'));
      inkToggle.style.setProperty('--paper-ink',tone('ink'));
      inkToggle.style.setProperty('--paper-wash',tone('wash'));
      if(inkPanel.hidden)return;
      inkPanel.setAttribute('aria-label',lang().paperColor);
      layoutPick.previousElementSibling.textContent=name('layout');
      inkPick.previousElementSibling.textContent=lang().paperColor;
      customPick.previousElementSibling.textContent=name('custom');
      options(layoutPick,['reference','compact','classic'],layout);
      options(inkPick,inkModes,hex(current)?'custom':current);
      inkPick.disabled=layout==='classic';
      customPick.parentElement.hidden=!hex(current)||inkPick.disabled;
      customPick.value=hex(current)?current:appInk();
      customPick.setAttribute('aria-label',name('custom'));
      window.WFColorPicker?.enhance(customPick);
    }
    function setPalette(show){
      if(show&&!validPreview())return;
      inkPanel.hidden=!show;inkToggle.setAttribute('aria-expanded',String(show));
      if(show){setTools(false);setLanguages(false);syncPalette();}
      else if(inkPanel.contains(document.activeElement))inkToggle.focus({preventScroll:true});
    }
    function repaint(){
      const inv=invoice();
      if(!inv||!validPreview())return;
      const selected=document.getElementById('pdfLangSel')?.value||S.printLang;
      wrap.innerHTML=buildInvoiceHTML(inv,selected,inv.printOpts||S.printOpts);
      invalidateInvoicePdfFile();prepare();
    }
    // Sample the actual loaded seller image only. A pending load can never
    // repaint another invoice or override a newer manual selection.
    function matchSellerLogo(){
      if(!validPreview()||readInk()!=='smart')return;
      const img=sellerLogo(wrap),src=img?.getAttribute('src');
      if(!src||!img.complete||!img.naturalWidth||sampledLogo?.src===src)return;
      sampledLogo={src,ink:window.WFDocumentLayouts?.logoInk?.(img)};
      if(sampledLogo.ink&&(invoice()?.printOpts?.design||window.WFDocumentLayouts.pref('proforma'))!=='classic')repaint();
    }
    wrap.addEventListener('load',event=>{if(event.target===sellerLogo(wrap))matchSellerLogo();},true);
    layoutPick.addEventListener('change',()=>{
      if(!validPreview()||!invoice())return;
      invoice().printOpts={...(invoice().printOpts||S.printOpts),design:layoutPick.value};
      repaint();
    });
    inkPanel.addEventListener('change',event=>{
      if(!validPreview()||inkPick.disabled||![inkPick,customPick].includes(event.target))return;
      const key=inkKey(),value=inkPick.value==='custom'?customPick.value:inkPick.value;
      if(!hex(value)&&!inkModes.slice(0,-1).includes(value))return;
      inkSession.set(key||scope(),value);
      if(key)try{localStorage.setItem(key,value);}catch{}
      syncPalette();repaint();
    });
    function translate(){
      syncPalette();
      const words=lang();
      for(const item of localized){item.el.setAttribute('aria-label',words[item.key]);item.el.title=words[item.key];if(item.caption&&item.caption.textContent!==words[item.key])item.caption.textContent=words[item.key];}
      const selected=document.getElementById('pdfLangSel')?.value||'en';
      languageToggle.replaceChildren(glyph('globe'),make('bdi','',selected.toUpperCase()));
      languageToggle.title=words.language;languageToggle.setAttribute('aria-label',words.language+' · '+selected.toUpperCase());
      pageInput.setAttribute('aria-label',words.number);
      query.setAttribute('aria-label',words.find);query.placeholder=words.find;
      for(const control of language?.querySelectorAll('[data-pvlang]')||[]){control.setAttribute('role','radio');control.setAttribute('aria-checked',String(control.dataset.pvlang===selected));}
    }
    // A double tap magnifies the pointed detail, including on a multi-page invoice.
    // Native scrolling and pinch-to-zoom remain available on the paper.
    viewport.addEventListener('dblclick',event=>{
      if(!validPreview()||!wrap.contains(event.target)||event.target.closest('a,button,input,select,textarea'))return;
      event.preventDefault();
      const paperBox=wrap.getBoundingClientRect(),view=viewport.getBoundingClientRect();
      readingAnchor={left:(event.clientX-paperBox.left)/scale,top:(event.clientY-paperBox.top)/scale,
        x:event.clientX-view.left,y:event.clientY-view.top};
      changeZoom(mode==='fit'?Math.min(2,Math.max(1,scale*2)):'fit');
    });
    function changeZoom(next){
      if(mode===next)return;
      if(!readingAnchor)readingAnchor={top:viewport.scrollTop/scale,left:viewport.scrollLeft/scale};
      mode=next;schedule();
    }
    const paperResize=window.ResizeObserver?new window.ResizeObserver(()=>schedule()):null;
    function refresh(){
      queued=false;if(!open())return;
      const paper=wrap.firstElementChild;if(!paper)return;
      const changed=observedPaper!==paper;
      if(changed){
        paperResize?.disconnect();observedPaper=paper;paperResize?.observe(paper);
        pages=Array.from(paper.querySelectorAll('.wf-pdf-page'));
        if(observedInvoice!==invoiceKey()){
          observedInvoice=invoiceKey();currentPage=0;viewport.scrollTop=0;viewport.scrollLeft=0;resetTools();
        }
      }
      // Read all dimensions before writing scale; never mutate the exported child.
      const css=window.getComputedStyle(viewport);
      const available=viewport.clientWidth-(parseFloat(css.paddingLeft)||0)-(parseFloat(css.paddingRight)||0)-1;
      const availableHeight=viewport.clientHeight-(parseFloat(css.paddingTop)||0)-(parseFloat(css.paddingBottom)||0)-1;
      const box=fitLayout(available,794,Math.max(paper.offsetHeight,paper.scrollHeight),mode,availableHeight,pages[0]?.offsetHeight);if(!box)return;
      if(!changed&&!readingAnchor&&scale!==box.scale){
        readingAnchor=mode==='page'?{page:currentPage}:{top:viewport.scrollTop/scale,left:0};
      }
      scale=box.scale;
      for(const [name,value] of [['--wf-invoice-preview-scale',String(scale)],['--wf-invoice-preview-width',box.width+'px'],['--wf-invoice-preview-height',box.height+'px']])if(wrap.style.getPropertyValue(name)!==value)wrap.style.setProperty(name,value);
      if(wrap.dataset.zoom!==(mode==='fit'?'fit':'manual'))wrap.dataset.zoom=mode==='fit'?'fit':'manual';
      percent.textContent=Math.round(scale*100)+'%';fit.setAttribute('aria-pressed',String(mode==='fit'));
      actual.setAttribute('aria-pressed',String(mode===1));minus.disabled=scale<=.1;plus.disabled=scale>=2;
      if(readingAnchor){
        if(Number.isInteger(readingAnchor.page))jumpToPage(readingAnchor.page);
        else if(readingAnchor.x!==undefined){
          const paperBox=wrap.getBoundingClientRect(),view=viewport.getBoundingClientRect();
          viewport.scrollTop+=paperBox.top-view.top+readingAnchor.top*scale-readingAnchor.y;
          viewport.scrollLeft+=paperBox.left-view.left+readingAnchor.left*scale-readingAnchor.x;
        }else{viewport.scrollTop=readingAnchor.top*scale;viewport.scrollLeft=readingAnchor.left*scale;}
        readingAnchor=null;
      }
      if(changed){runSearch();if(!tools.hidden)renderFacts();}
      if(readingFrame)window.cancelAnimationFrame(readingFrame);
      updateReading();renderPageNav();
    }
    function schedule(){if(queued||!open())return;queued=true;window.requestAnimationFrame(refresh);}
    const preparation=createPreparationQueue({
      read(){
        if(!validPreview()||!wrap.firstElementChild||wrap.firstElementChild.hasAttribute('data-wf-canonical'))return null;
        const inv=typeof _lastPreviewInv!=='undefined'?_lastPreviewInv:null;
        if(!inv||typeof window.wfBuildPageSet!=='function')return null;
        const html=wrap.innerHTML;
        const language=document.getElementById('pdfLangSel')?.value||'en';
        return {key:html,context:JSON.stringify([previewScope,invoiceKey(),language]),html,invNo:inv.invNo||'invoice',language};
      },
      async build(snapshot){
        layoutError=false;status.hidden=false;status.textContent=lang().preparing;
        const accounting=window.WFBusinessApp==='accounting';
        if(accounting)modal.setAttribute('data-wf-preparing','');
        try{return await window.wfBuildPageSet(snapshot.html,snapshot.invNo,snapshot.language);}
        finally{if(accounting)modal.removeAttribute('data-wf-preparing');}
      },
      apply(result){
        if(!document.getElementById('wf-pdf-layout-css')&&typeof WF_PDF_BASE_CSS==='string'){
          const style=document.createElement('style');style.id='wf-pdf-layout-css';style.textContent=WF_PDF_BASE_CSS.slice(WF_PDF_BASE_CSS.indexOf('  .wf-pdf-page'));document.head.append(style);
        }
        const version=typeof WF_PDF_VERSION==='string'?WF_PDF_VERSION:'preview';
        wrap.innerHTML='<div data-wf-canonical="'+version+'" style="width:794px;max-width:none;margin:0 auto;background:#fff;">'+result.pages.map(page=>page.outerHTML).join('')+'</div>';
        status.hidden=true;schedule();
      },
      onError(){layoutError=true;status.hidden=false;status.textContent=lang().failed;}
    });
    function prepare(){
      schedule();window.clearTimeout(prepareTimer);layoutError=false;status.hidden=true;
      if(!open())return;
      prepareTimer=window.setTimeout(()=>preparation.prepare().finally(()=>{if(!layoutError)status.hidden=true;}),100);
    }
    new window.MutationObserver(()=>{translate();matchSellerLogo();schedule();}).observe(wrap,{childList:true});
    new window.MutationObserver(()=>{
      const current=open();
      if(current&&!wasOpen)startPreview();
      if(!current&&wasOpen){
        if(window.WFBusinessApp==='accounting')modal.removeAttribute('data-wf-preparing');
        window.clearTimeout(prepareTimer);paperResize?.disconnect();observedPaper=null;observedInvoice=null;previewScope=null;
        if(readingFrame)window.cancelAnimationFrame(readingFrame);
        readingFrame=0;readingAnchor=null;pages=[];resetTools();
        pageCount.textContent='';pageCount.removeAttribute('title');
        if(modal.classList.contains('wf-preview-expanded'))setExpanded(false);
      }
      wasOpen=current;schedule();
    }).observe(modal,{attributes:true,attributeFilter:['class']});
    new window.MutationObserver(()=>{
      translate();if(!tools.hidden){runSearch();renderFacts();}schedule();
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    if(window.ResizeObserver)new window.ResizeObserver(schedule).observe(viewport);
    else window.addEventListener('resize',schedule,{passive:true});
    function startPreview(){
      previewScope=scope();observedInvoice=invoiceKey();mode='fit';currentPage=0;viewport.scrollTop=0;viewport.scrollLeft=0;
      setPalette(false);if(language)language.hidden=true;
      languageToggle.setAttribute('aria-expanded','false');prepare();
    }
    function checkAccess(){
      if(!open())return;
      if(!validPreview()){resetTools();modal.classList.remove('open');return;}
      if(!tools.hidden){copyOutput.textContent='';renderFacts();}
    }
    for(const event of ['wf-account-access-change','wf-cloud-session-change'])window.addEventListener(event,checkAccess);
    const api={refresh:schedule,prepare,decorate};window.WFInvoicePreview=api;translate();if(open()){wasOpen=true;startPreview();}return api;
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={fitLayout,createPreparationQueue,foldText,mount};return;}
  if(typeof window!=='undefined'&&typeof document!=='undefined')mount(document,window);
})();
