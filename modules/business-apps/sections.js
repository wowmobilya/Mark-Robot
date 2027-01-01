(()=>{"use strict";var he;if(!window.WFWorkspaceUI)return;const O=document.documentElement,G=e=>String(e!=null?e:"").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g,"").replace(/[ىی]/g,"ي").replace(/ı/g,"i").replace(/[٠-٩۰-۹]/g,t=>String(t.charCodeAt(0)&15)),Ae=new Map(Object.entries({coffee_table:"طاولة قهوة وسط sehpa orta coffee table table basse журнальный стол",dresser:"طاولة كونسول konsol console dresser консоль",side_table:"طاولة جانبية yan sehpa side table table appoint приставной стол",tv_table:"طاولة تلفاز تلفزيون tv ünitesi stand meuble télé тумба телевизор"}).map(([e,t])=>[e,G(t)]));window.WOWBusinessFilter=(e,t)=>{const r=G(t).trim();if(!r)return()=>!0;const n=e==="co"&&/^[+\d ().-]+$/.test(r)&&r.replace(/\D/g,""),i=o=>o.replace(/[\s./_#\u2010-\u2015-]+/g,""),a=e!=="co"&&/\d/.test(r)&&i(r),d=r.split(/\s+/).map(o=>({raw:o,code:/\d/.test(o)?i(o):""})),p=e==="inv"?new WeakMap:null,u=(o,c)=>{var E,B,I,W;let f;const w=q=>(f||(f=e==="co"?[G(o.phone).replace(/\D/g,"")]:(e==="pr"?[o.barcode,o.model,o.code,o.sku,o.hsCode]:[o.invNo]).map(s=>i(G(s)))),f.some(s=>s.includes(q)));if(n&&w(n)||a&&w(a))return!0;const v=e==="co"?[o.name,o.buyerName,o.phone,o.email,o.website,o.city,o.province,o.country]:e==="pr"?[o.name,o.barcode,o.model,o.code,o.sku,o.hsCode,o.color,Ae.get(o.type)]:[o.invNo,o.companyName];e==="co"&&v.push((B=window.wfCategoryLabel)==null?void 0:B.call(window,(E=window.wfCompanyCategory)==null?void 0:E.call(window,o))),e==="inv"&&v.push((W=window.wfCategoryLabel)==null?void 0:W.call(window,typeof c=="string"?c:(I=window.wfInvoiceCategory)==null?void 0:I.call(window,o)));const l=G(v.join(" ")),y=({raw:q,code:s})=>l.includes(q)||s&&w(s);if(d.every(y))return!0;if(e!=="inv"||!Array.isArray(o.items))return!1;const A=d.filter(q=>!y(q)),k=o.items.find(q=>{if(!q)return!1;const s=[q.barcode,q.model,q.sku,q.code],h=G([q.name,q.productName,q.color,...s].join(" "));let g;return A.every(({raw:C,code:x})=>h.includes(C)?!0:x?(g!=null||(g=s.map(P=>i(G(P)))),g.some(P=>P.includes(x))):!1)});return k?(p.set(o,k),!0):!1};return p&&(u.detail=o=>{const c=p.get(o);return c?[...new Set([c.name||c.productName,c.color,c.model,c.sku,c.code,c.barcode].filter(f=>typeof f=="string"||typeof f=="number").map(f=>String(f).trim()).filter(Boolean))].join(" · "):""}),u};const re=()=>["ar","en","tr","fr","ru"].indexOf(O.lang),se={nextPage:["التالي","Next","Sonraki","Suivant","Далее"],prevPage:["السابق","Previous","Önceki","Précédent","Назад"],close:["إغلاق","Close","Kapat","Fermer","Закрыть"],quantity:["الكمية","Quantity","Adet","Quantité","Количество"],tier:["فئة السعر","Price tier","Fiyat grubu","Tarif","Цена"],totalPrice:["الإجمالي","Total","Toplam","Total","Итого"],changed:["تغيّر المنتج. افتح البطاقة من جديد.","Product changed. Reopen its card.","Ürün değişti. Kartı yeniden açın.","Produit modifié. Rouvrez la fiche.","Товар изменён. Откройте снова."],up:["أعلى الصفحة","Back to top","Başa dön","Haut de page","Наверх"],resume:["العودة إلى موضع القراءة","Return to reading position","Önceki konuma dön","Reprendre la lecture","Вернуться к чтению"],today:["تسليم اليوم","Due today","Bugün teslim","À livrer ce jour","Доставка сегодня"],allStatus:["الكل","All","Tümü","Tout","Все"],status:["حالة السجل","Record status","Kayıt durumu","État de la fiche","Статус записи"],due:["مستحق لنا","Receivable","Alacak","À recevoir","Долг"],credit:["رصيد للعميل","Credit","Müşteri alacağı","Avoir","Переплата"],review:["للمراجعة","Review","İncele","À vérifier","Проверить"],pending:["بانتظار التسليم","To deliver","Teslim edilecek","À livrer","К доставке"],late:["تسليم متأخر","Late delivery","Gecikmiş","En retard","Просрочка"],collect:["حان التحصيل","Due now","Vadesi geldi","À encaisser","К оплате"],barcode:["بلا باركود","No barcode","Barkodsuz","Sans code-barres","Без штрихкода"],noPrice:["بلا سعر","No price","Fiyatsız","Sans prix","Без цены"],noCost:["بلا تكلفة","No cost","Maliyetsiz","Sans coût","Без затрат"],quickOptions:["السعر والكمية","Price & qty","Fiyat ve adet","Tarif et quantité","Цена и кол-во"],refine:["تصفية","Filter","Filtrele","Filtrer","Фильтр"],addCart:["أضف للسلة","Add to cart","Sepete ekle","Au panier","В корзину"],companies:["دليل العملاء","Client directory","Müşteri rehberi","Répertoire clients","Клиенты"],products:["كتالوج المنتجات","Product catalogue","Ürün kataloğu","Catalogue produits","Каталог товаров"],invoices:["سجل الفواتير","Invoice register","Faturalar","Registre des factures","Реестр счетов"],firstCompany:["أضف أول عميل لمتابعة فواتيره ودفعاته.","Add your first client to track invoices and payments.","Fatura ve ödemeleri izlemek için ilk müşterinizi ekleyin.","Ajoutez un premier client pour suivre ses factures et paiements.","Добавьте первого клиента для учёта счетов и платежей."],firstProduct:["أضف أول منتج لتظهر تفاصيله هنا.","Add a product to see its details here.","Ayrıntıları görmek için bir ürün ekleyin.","Ajoutez un produit pour voir ses détails ici.","Добавьте товар, чтобы увидеть его данные."],firstInvoice:["أنشئ أول فاتورة لمتابعة المبالغ والدفعات.","Create your first invoice to track payments.","Ödemeleri izlemek için ilk faturanızı oluşturun.","Créez une première facture pour suivre les paiements.","Создайте первый счёт для учёта платежей."],chooseClient:["نوع العميل","Client type","Müşteri türü","Type de client","Тип клиента"],chooseInvoice:["نوع الفاتورة","Invoice type","Fatura türü","Type de facture","Тип счёта"],chooseHint:["اختر الفئة المناسبة لتحديد عملة الفاتورة.","Select a category to set the invoice currency.","Fatura para birimi için bir kategori seçin.","Choisissez une catégorie pour définir la devise.","Выберите категорию для определения валюты счёта."],search:["البحث","Search","Ara","Rechercher","Поиск"],filter:["التصنيف","Category","Kategori","Catégorie","Категория"],expand:["عرض كل التصنيفات","Show all categories","Tüm kategorileri göster","Voir toutes les catégories","Показать все категории"],collapse:["طي التصنيفات","Collapse categories","Kategorileri daralt","Réduire les catégories","Свернуть категории"],count:["الإجمالي","Total","Toplam","Total","Всего"],matches:["نتائج مطابقة","Matches","Eşleşenler","Résultats","Результаты"],none:["لا توجد نتائج مطابقة","No matches","Eşleşme yok","Aucun résultat","Совпадений нет"],reset:["عرض الكل","Show all","Tümünü göster","Tout afficher","Показать все"],actions:["الإجراءات","Actions","İşlemler","Actions","Действия"],showInvoiceDetails:["عرض التفاصيل","Show details","Ayrıntıları göster","Voir les détails","Подробнее"],hideInvoiceDetails:["إخفاء التفاصيل","Hide details","Ayrıntıları gizle","Masquer les détails","Скрыть детали"],hideActions:["إخفاء الإجراءات","Hide actions","İşlemleri gizle","Masquer les actions","Скрыть действия"],clear:["مسح البحث","Clear search","Aramayı temizle","Effacer la recherche","Очистить поиск"]},M=e=>se[e][re()]||se[e][1];function m(e,t,r){const n=document.createElement(e);return n.className=t,r==null||r.append(n),n}function T(e,t){e.textContent!==t&&(e.textContent=t)}const ke={companies:'<circle cx="150" cy="107" r="17"/><path d="M118 165v-9a23 23 0 0 1 23-23h18a23 23 0 0 1 23 23v9z"/><path d="M117 101a13 13 0 0 0 0 26m-15 27v-4a14 14 0 0 1 12-14m69-35a13 13 0 0 1 0 26m15 27v-4a14 14 0 0 0-12-14"/>',products:'<path d="m150 83 40 21v46l-40 22-40-22v-46z"/><path d="m110 104 40 21 40-21m-40 21v47m-20-78 40 21v14"/>',invoices:'<path d="M119 169V86l10 6 10-6 11 6 11-6 10 6 10-6v83l-10-6-10 6-11-6-11 6-10-6z"/><path d="M134 111h32m-32 15h32m-32 16h12"/>',cart:'<path d="M101 92h14l12 55h51l14-40h-72m23 14h25"/><circle cx="135" cy="163" r="5"/><circle cx="173" cy="163" r="5"/>'};function ce(e,t){const r="wow-art-"+t;return'<svg class="wow-art" aria-hidden="true" viewBox="0 0 300 250" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="'+r+'" x1="0.2" y1="0" x2="0.72" y2="1"><stop stop-color="var(--wow-light)"/><stop offset=".57" stop-color="var(--wow-accent)"/><stop offset="1" stop-color="var(--wow-deep)"/></linearGradient></defs><g stroke="currentColor"><circle cx="150" cy="125" r="116" stroke-dasharray="2 8" stroke-width="2" opacity=".24"/><circle cx="150" cy="125" r="99" opacity=".32"/><circle cx="150" cy="125" r="86" stroke-width="10" opacity=".12"/></g><g fill="currentColor"><circle cx="85" cy="50" r="5"/><circle cx="219" cy="196" r="5"/><circle cx="37" cy="147" r="3"/><circle cx="261" cy="92" r="3"/></g><circle cx="150" cy="125" r="75" fill="url(#'+r+')" stroke="var(--wow-paper)" stroke-width="3"/><g stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="5.5">'+ke[e]+'</g><g transform="translate(225 58) rotate(13)"><rect x="-24" y="-20" width="48" height="48" rx="15" fill="currentColor" opacity=".17"/><rect x="-24" y="-24" width="48" height="48" rx="15" fill="var(--wow-paper)"/><path d="m-10 0 7 7 14-15" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><g transform="translate(78 190) rotate(-13)"><rect x="-28" y="-17" width="56" height="34" rx="17" fill="var(--wow-deep)"/><path d="M-13 6v-5m9 5V-6M5 6v-9m9 9V-9" stroke="white" stroke-width="4.2" stroke-linecap="round"/></g><path d="M18 95h12m-6-6v12m238 45h17m-8-8v16" stroke="currentColor" opacity=".55" stroke-width="3" stroke-linecap="round"/></svg>'}function ae(e,t){const r=m("div","wow-desk"),n=m("div","wow-intro",r),i=m("div","wow-copy",n),a=m("h2","",i),d=m("p","",i);n.insertAdjacentHTML("beforeend",ce(t,e.id));const p=m("div","wow-tools",r);return{wrap:r,tools:p,title:a,hint:d}}function Ce(e,t,r){var f;const n=m("button","wow-filter-toggle",e);n.type="button",n.setAttribute("aria-controls",t.id),n.hidden=!0,n.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';let i=0;function a(){if(i=0,!(window.WFBusinessApp==="accounting"&&!e.closest(".page.active"))&&e.clientWidth&&!e.classList.contains("is-expanded")){const w=t.scrollWidth<=e.clientWidth+1;if(n.hidden!==w&&(n.hidden=w,window.WFBusinessApp==="accounting")){w||d();return}const v=t.querySelector(".co-stat-pill[aria-pressed=true]");if(!v||w)return;const l=t.getBoundingClientRect(),y=v.getBoundingClientRect();y.left<l.left-1?t.scrollLeft+=y.left-l.left:y.right>l.right+1&&(t.scrollLeft+=y.right-l.right)}}function d(){
  if(i)return;
  if(window.WFBusinessApp!=="accounting"){i=requestAnimationFrame(a);return}
  if(!e.closest(".page.active"))return;
  // Let the route and the record grid paint together before reading overflow.
  // A ResizeObserver or another render in that frame shares this same check.
  i=requestAnimationFrame(()=>{i=requestAnimationFrame(a)});
}function p(){const w=e.classList.contains("is-expanded");n.title=M(w?"collapse":"expand"),n.setAttribute("aria-label",n.title),n.setAttribute("aria-expanded",String(w)),d()}function u(w){e.classList.toggle("is-expanded",w),t.scrollTop=0,p()}function o(){e.classList.contains("is-expanded")&&u(!1)}r.addEventListener("focus",o),r.addEventListener("input",o),n.addEventListener("click",()=>{n.focus({preventScroll:!0}),u(!e.classList.contains("is-expanded"))});let c=0;return t.addEventListener("click",()=>{c=window.scrollY},!0),t.addEventListener("click",w=>{w.target.closest(".co-stat-pill")&&(e.classList.contains("is-expanded")&&u(!1),window.scrollY<c&&t.closest(".page.active")&&window.scrollTo({top:c,behavior:"instant"}))}),e.addEventListener("keydown",w=>{w.key!=="Escape"||!e.classList.contains("is-expanded")||(w.preventDefault(),w.stopPropagation(),u(!1),n.focus({preventScroll:!0}))}),typeof ResizeObserver=="function"&&new ResizeObserver(d).observe(e),(f=document.fonts)==null||f.ready.then(d),p}let le=0;function J(){var t;const e=window.WFAccountAccess;return window.WFBusinessApp==="showroom"&&O.dataset.wfAccountState==="ready"&&!((t=e==null?void 0:e.isRevalidating)!=null&&t.call(e))&&(e==null?void 0:e.canRoute("products"))&&e.canRoute("cart")&&e.can("invoices.edit")}function de(e){var r;const t=e.dataset.productId;return(r=S.products)==null?void 0:r.find(n=>n&&String(n.id)===t)}function ue(e,t){var j,U;if(!J()||!e.closest(".page.active")||document.querySelector("dialog[open]"))return;const r=de(e);if(!r)return;const n=m("dialog","wow-basket-sheet",document.body);n.setAttribute("aria-labelledby","wow-basket-title");const i=m("header","",n),a=m("h2","",i);a.id="wow-basket-title",T(a,r.name||M("products")),a.dir="auto";const d=m("button","",i);d.type="button",d.setAttribute("aria-label",M("close")),d.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg>',d.onclick=()=>n.close();const p=m("form","",n),u=m("fieldset","",p);T(m("legend","",u),M("tier"));const o=new Intl.NumberFormat(O.lang==="ar"?"ar-u-nu-latn":O.lang,{style:"currency",currency:"USD",currencyDisplay:"code"});let c=["B","C"].includes(r.activeTier)?r.activeTier:"A";const f=()=>Number(getTierPrice(r,c)),w=["A","B","C"].map(b=>{const F=m("button","",u);F.type="button";const L=Number(getTierPrice(r,b));return T(m("strong","",F),b),T(m("bdi","",F),L>0?o.format(L):"—"),F.disabled=!(L>0&&Number.isFinite(L)),F.onclick=()=>{c=b,P()},F}),v=m("small","",p),l=m("label","",p);l.htmlFor="wow-basket-quantity",T(l,M("quantity"));const y=m("div","wow-step",p),A=m("button","",y),k=m("input","",y),E=m("button","",y);Object.assign(k,{id:l.htmlFor,type:"text",inputMode:"numeric",pattern:"[0-9]+",dir:"ltr",autocomplete:"off",value:"1",required:!0});const B=()=>{if(k.value==="")return 0;if(!/^[0-9]+$/.test(k.value))return null;const b=Number(k.value);return Number.isSafeInteger(b)?b:null},I=b=>b>0?window.WOWStatementCore.scaledCents(f(),b):null,W=b=>b!==null&&Number.isSafeInteger(b+1)&&I(b+1)!==null;function q(b){const F=B();(b>0?!W(F):!(F>1))||(k.value=String(F+b),P())}for(const[b,F]of[[A,-1],[E,1]])b.type="button",T(b,F===1?"+":"−"),b.setAttribute("aria-label",M("quantity")+" "+b.textContent),b.onclick=()=>q(F);k.onkeydown=b=>{b.isComposing||b.altKey||b.ctrlKey||b.metaKey||!["ArrowUp","ArrowDown"].includes(b.key)||(b.preventDefault(),q(b.key==="ArrowUp"?1:-1))};const s=m("output","wow-projection",p),h=m("button","wow-add-cart",p);h.type="submit",h.innerHTML=window.WFMarkSectionIcons.svg("cart"),T(m("span","",h),M("addCart"));const g=()=>JSON.stringify([r.name,r.priceA,r.priceB,r.priceC,r.priceUSD]),C=g(),x=window.WFAccountAccess.cartKey();function P(){var L;w.forEach((H,z)=>H.setAttribute("aria-pressed",String("ABC"[z]===c))),T(v,((L=window.WFCartPage)==null?void 0:L.fallbackLabel(r,c))||"");const b=B(),F=I(b);A.disabled=!(b>1),E.disabled=!W(b),h.disabled=!(F>0),k.setAttribute("aria-invalid",String(k.value!==""&&(!(b>0)||F===null))),T(s,M("totalPrice")+" · "+(h.disabled?"—":o.format(F/100)))}k.oninput=()=>{const b=k.value.replace(/[٠-٩۰-۹]/g,F=>String(F.charCodeAt(0)&15));if(b!==k.value){const{selectionStart:F,selectionEnd:L,selectionDirection:H}=k;k.value=b,k.setSelectionRange(F,L,H)}P()},p.onsubmit=b=>{if(b.preventDefault(),!n.open||h.disabled)return;if(!J()||x!==window.WFAccountAccess.cartKey()||!e.closest(".page.active")||!S.products.includes(r)||g()!==C){T(s,M("changed")),h.disabled=!0;return}const F=B();if(!(I(F)>0)){P();return}h.disabled=!0,window.qblAddToInvoice({currentProduct:r,selectedTier:c,pendingQty:F})===!0?n.close():P()};const R=()=>{n.open&&n.close()},N=new MutationObserver(()=>{e.closest(".page.active")||R()});N.observe(e.closest(".page"),{attributes:!0,attributeFilter:["class"]}),N.observe(e.parentElement,{childList:!0});const D=()=>{(!J()||window.WFAccountAccess.cartKey()!==x)&&R()};window.addEventListener("wf-account-access-change",D),window.addEventListener("wf-cloud-session-change",D),n.onclose=()=>{N.disconnect(),window.removeEventListener("wf-account-access-change",D),window.removeEventListener("wf-cloud-session-change",D),n.remove(),t.closest(".page.active")&&J()&&!document.querySelector("dialog[open]")&&t.focus({preventScroll:!0})},P(),n.showModal(),(U=(j=window.WFNavigationMotion)==null?void 0:j.reveal)==null||U.call(j,p)}function xe(e,t){if(e==="companies"){t.addEventListener("click",o=>{const c=o.target.closest('button[onclick^="useCoInInvoice("]');!c||c.disabled||c.closest("[inert],[hidden],[data-wf-access-hidden]")||setTimeout(()=>{var w;if(!document.querySelector("#page-invoices.active")||S.invClientFilter==null)return;const f=document.getElementById("invSearch");!f||!f.value&&S.invTabFilter==="all"&&!te("invoices")||((w=window.WFBusinessFocus)==null||w.reset("invoices"),f.value="",setInvTab("all"))})},!0);return}const r=e==="products",n=r?".pr-card-new":".inv-card";function i(o){const c=o.getAttribute("aria-expanded")==="true";T(o.firstElementChild,M(c?"hideInvoiceDetails":"showInvoiceDetails"))}function a(o){const c=o.querySelector(".inv-card-meta"),f=o.querySelector(".inv-card-badges");if(!c||!f)return;const w=m("button","wow-invoice-details",f);w.type="button",w.innerHTML='<span></span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',c.id||(c.id="wow-invoice-meta-"+ ++le),w.setAttribute("aria-controls",c.id);function v(l){c.hidden=!l,w.setAttribute("aria-expanded",String(l)),i(w)}w.addEventListener("click",l=>{l.stopPropagation(),v(c.hidden)}),w.addEventListener("keydown",l=>{l.key==="Escape"&&!c.hidden&&(l.preventDefault(),l.stopPropagation(),v(!1))}),v(!1)}r||new MutationObserver(()=>t.querySelectorAll(".wow-invoice-details").forEach(i)).observe(O,{attributes:!0,attributeFilter:["lang"]});function d(o){var l,y,A;const c=o.querySelector(".wow-product-actions");if(!c)return;const f=o.classList.contains("wow-actions-open");(y=(l=window.WFBusinessWorkspace)==null?void 0:l.actionFace)==null||y.call(l,o,c,o.querySelector(".pr-card-new-actions"),f);const w=M(f?"hideActions":"actions");c.setAttribute("aria-expanded",String(f)),c.title=w;const v=(A=o.querySelector(".wf-product-card-heading > div"))==null?void 0:A.textContent;c.setAttribute("aria-label",v?w+" · "+v:w)}function p(o,c){var f,w,v,l;if(!o.classList.contains("wow-record")){if(r){const y=o.querySelector(".wf-product-details-toggle");if(y){const B=y.firstElementChild;B&&B.textContent.trim()==="📋"&&(B.setAttribute("aria-hidden","true"),B.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1.5" fill="var(--wow-paper)"/><path d="M9 11h6m-6 4h4"/></svg>')}const A=o.querySelector(".pr-card-new-actions"),k=o.querySelector(".pr-card-new-img");if(!A||!k)return;if(window.WFBusinessApp==="showroom"){const B=m("div","wow-buy"),I=m("button","wow-add-cart",B),W=m("button","wow-options",B);for(const g of[I,W])g.type="button",g.dataset.wfPermission="invoices.edit";I.innerHTML=window.WFMarkSectionIcons.svg("cart"),T(m("span","",I),M("addCart")),T(W,M("quickOptions")),W.setAttribute("aria-haspopup","dialog");const q=g=>{var P;if(!g)return null;const C=["B","C"].includes(g.activeTier)?g.activeTier:"A",x=Number(C==="A"?(P=g.priceA)!=null?P:g.priceUSD:g["price"+C]);return{product:g,tier:C,price:x}},s=q(c),h=(w=(f=window.WFAccountAccess)==null?void 0:f.cartKey)==null?void 0:w.call(f);I.onclick=g=>{if(g.stopPropagation(),!J()||!o.closest(".page.active")||document.querySelector("dialog[open]")||h!==window.WFAccountAccess.cartKey())return;const C=q(de(o));if(C){if(!s||s.product!==C.product||s.price!==C.price||s.tier!==C.tier||!(window.WOWStatementCore.cents(C.price)>0)||Number(getTierPrice(C.product,C.tier))!==C.price){ue(o,I);return}window.qblAddToInvoice({currentProduct:C.product,selectedTier:C.tier,pendingQty:1})}},W.onclick=g=>{g.stopPropagation(),ue(o,W)},B.hidden=!J(),A.before(B)}const E=m("button","wow-record-toggle wow-product-actions",k);E.type="button",E.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',A.id||(A.id="wow-product-actions-"+ ++le),E.setAttribute("aria-controls",A.id),d(o)}else{const y=o.querySelector(".wf-business-card-toggle"),A=o.querySelector(".inv-card-hdr"),k=o.querySelector(".inv-card-actions");if(!k||!y||!A)return;A.append(y),y.classList.add("wow-record-toggle"),a(o);const E=m("div","wow-invoice-shortcuts");E.addEventListener("click",W=>W.stopPropagation()),k.before(E);for(const W of k.querySelectorAll('[onclick^="previewSaved("],[onclick^="openPaymentMgmt("]')){if(!W.querySelector("svg,.wf-ui-icon")){T(W,W.textContent.replace(/^\s*(?:👁|💰)\uFE0F?\s*/u,"").trim());const q=W.getAttribute("onclick").startsWith("previewSaved(")?"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0":"M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10h18M7 15h4";W.insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+q+'"/></svg>')}E.append(W)}const B=k.querySelector("[data-wf-mfg-action]");B&&!B.dataset.wfPermission&&(B.dataset.wfPermission="manufacturing.view");const I=o.querySelector(".wf-mark-invoice");I&&k.append(I)}(l=(v=window.WFAccountAccess)==null?void 0:v.syncRecordControls)==null||l.call(v,o),o.classList.add("wow-record")}}r&&(t.addEventListener("click",o=>{const c=o.target.closest(".wow-record");if(!c||!o.target.closest(".wow-product-actions,.wf-product-card-heading,.pr-card-new-img")||o.target.closest("button:not(.wow-product-actions),a,input"))return;const f=c.classList.contains("wow-actions-open");for(const w of t.querySelectorAll(".wow-actions-open"))w.classList.remove("wow-actions-open"),d(w);f||(c.classList.add("wow-actions-open"),d(c))}),t.addEventListener("keydown",o=>{const c=o.target.closest(".wow-actions-open");o.key!=="Escape"||!c||(o.preventDefault(),o.stopPropagation(),c.classList.remove("wow-actions-open"),d(c),c.querySelector(".wow-product-actions").focus({preventScroll:!0}))}),window.addEventListener("wf-account-access-change",()=>{for(const o of t.querySelectorAll(".wow-buy"))o.hidden=!J()}),new MutationObserver(()=>t.querySelectorAll(n).forEach(d)).observe(O,{attributes:!0,attributeFilter:["lang"]}));function u(o){if(!r||window.WFBusinessApp!=="showroom"){for(const v of o)t.contains(v)&&p(v);return}const c=[],f=new Set,w=new Map;for(const v of o)!t.contains(v)||v.classList.contains("wow-record")||(c.push(v),f.add(v.dataset.productId));if(c.length){for(const v of S.products||[]){if(!v)continue;const l=String(v.id);if(f.delete(l)&&w.set(l,v),!f.size)break}for(const v of c)p(v,w.get(v.dataset.productId))}}u(t.querySelectorAll(n)),new MutationObserver(o=>{var f,w;const c=new Set;for(const v of o)for(const l of v.addedNodes)if(l.nodeType===1){if(l.matches(n))c.add(l);else if(l.matches(".wf-business-card-toggle,.wf-product-price")){const y=l.closest(n);y&&c.add(y)}l.hasAttribute("data-wf-mfg-action")&&!l.dataset.wfPermission&&(l.dataset.wfPermission="manufacturing.view",(w=(f=window.WFAccountAccess)==null?void 0:f.syncRecordControls)==null||w.call(f,l.closest(n)))}c.size&&u(c)}).observe(t,{childList:!0,subtree:!0})}const _=new Map,Z=["accounting","showroom"].includes(window.WFBusinessApp);function Q(e){var r;const t=window.WFAccountAccess;return!Z||O.dataset.wfAccountState!=="ready"||(r=t==null?void 0:t.isRevalidating)!=null&&r.call(t)||!(t!=null&&t.canRoute(e))?[]:e==="companies"?t.can("payments.view")?["due","credit","review"]:[]:e==="products"?["barcode","noPrice",...window.WFBusinessApp==="accounting"&&t.can("costs.view")?["noCost"]:[]]:["pending","today","late",...t.can("payments.view")&&t.can("reports.view")?["collect"]:[]]}const te=e=>{var r;const t=(r=_.get(e))==null?void 0:r.key;return t&&Q(e).includes(t)?t:""};function Fe(e,t){const r=te(e);if(!r)return null;if(e==="companies")return a=>{const d=t.get(String(a.id));return d?r==="review"?d.incomplete:!d.incomplete&&(r==="due"?d.remaining:d.credit)>0:!1};if(e==="products")return a=>{var d,p;return r==="barcode"?!String((d=a.barcode)!=null?d:"").trim():r==="noCost"?((p=window.WFCostCore)==null?void 0:p.savedUnitCost(a.costing))==null:!(Number(getTierPrice(a,"A"))>0)};const n=window.WOWStatementCore,i=n.today();if(r==="collect"){const a=new Set(window.WFBusinessLedger.summary(S,i).open.filter(d=>d.deadline&&d.deadline<=i&&!d.onAccount&&!d.uncertain).map(d=>String(d.id)));return d=>a.has(String(d.id))}return a=>{var p;if(a.archived||a.delivered||n.excludedInvoice(a)||!(Number((p=a.grandTotal)!=null?p:a.grandTotalUSD)>=0))return!1;const d=n.day(a.deliveryDate);return r==="pending"||(r==="today"?d===i:d&&d<i)}}const fe=window.WFBusinessApp==="accounting"&&((he=window.matchMedia)==null?void 0:he.call(window,"(max-width: 900px)").matches);
// Keep touchscreen records within the same rendering budget when a tablet
// rotates. Other editions keep their existing pagination.
const accountingRecordViewport=window.WFBusinessApp==="accounting"
  ? window.matchMedia?.("(max-width: 900px), (max-width: 1200px) and (pointer: coarse)")
  : null;
const recordPageSize=()=>accountingRecordViewport?.matches?12:36;
function Le(route,records,filters){
  const page=_.get(route);
  if(!page?.bars)return records;
  const scope=JSON.stringify([...filters,page.key,window.WFAccountAccess?.actor?.()?.id,
    window.WFCloud?.getSnapshot?.()?.workspaceId]);
  const size=recordPageSize();
  if(page.scope!==scope){
    page.scope=scope;
    page.offset=0;
  }
  // Keep the first record from the previous page in the new page on resize.
  const lastPage=Math.max(0,Math.ceil(records.length/size)-1);
  page.offset=Math.max(0,Math.min(Math.floor(page.offset/size),lastPage))*size;
  page.size=size;
  for(const {bar,prev,next,caption} of page.bars){
    bar.hidden=records.length<=size;
    if(bar.hidden)continue;
    T(caption,(page.offset+1)+"–"+Math.min(page.offset+size,records.length)+" / "+records.length);
    T(prev,M("prevPage"));
    T(next,M("nextPage"));
    prev.disabled=page.offset===0;
    next.disabled=page.offset+size>=records.length;
  }
  return records.slice(page.offset,page.offset+size);
}
function qe(page,route,grid){
  const renderRecords=()=>route==="companies"?renderCo():renderInvList();
  const canRead=()=>{
    const access=window.WFAccountAccess;
    return grid.closest(".page.active")&&access?.canRoute(route);
  };
  page.bars=[true,false].map(isTop=>{
    const bar=m("div","wow-range");
    bar.hidden=true;
    isTop?grid.before(bar):grid.after(bar);
    const prev=m("button","",bar),caption=m("bdi","",bar),next=m("button","",bar);
    caption.dir="ltr";
    caption.tabIndex=-1;
    if(isTop)caption.setAttribute("role","status");
    for(const button of [prev,next]){
      button.type="button";
      button.setAttribute("aria-controls",grid.id);
      button.onclick=()=>{
        if(!canRead()||button.disabled)return;
        page.offset+=button===next?page.size:-page.size;
        renderRecords();
        const top=page.bars[0];
        top.caption.focus({preventScroll:true});
        top.bar.scrollIntoView({block:"start",behavior:"instant"});
        window.WFNavigationMotion?.reveal?.(top.caption);
      };
    }
    return {bar,prev,next,caption};
  });
  accountingRecordViewport?.addEventListener?.("change",()=>{
    // Do not replace an active card or interrupt an editor when resizing.
    if(!page.size||page.size===recordPageSize()||!canRead()||grid.contains(document.activeElement)
       ||grid.querySelector(".is-open")||document.querySelector("dialog[open],.modal-ov.open"))return;
    if(!page.bars[0].bar.hidden||grid.childElementCount>recordPageSize())renderRecords();
  });
}
Z&&(window.WFBusinessFocus=Object.freeze({match:Fe,active:te,range:Le,productPageSize:fe?12:24,open(e,t){var i,a;const r=_.get(e);if(!r||!Q(e).includes(t)||window.getCurrentPage()!=="dashboard")return;const n=document.getElementById({companies:"co",products:"pr",invoices:"inv"}[e]+"Search");window.showPage(e),!(!((i=document.getElementById("page-"+e))!=null&&i.classList.contains("active"))||!Q(e).includes(t))&&(n&&(n.value=""),r.key=t,r.expanded=!1,r.offset=0,e==="companies"?setCoTab("all"):e==="products"?setPrTab("all"):(S.invClientFilter!=null&&((a=document.querySelector("#invClientFilterBar button"))==null||a.click()),setInvTab("all")))},reset(e){const t=_.get(e);t&&(t.key="",t.expanded=!1)}}));function Me(e,t,r){if(!Z)return()=>!1;const n=m("div","wow-status-bar",t),i={key:""},a=m("button","wow-refine",t.querySelector(".wow-copy"));a.type="button",n.id="wow-status-"+e,a.setAttribute("aria-controls",n.id),a.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>';const d=m("span","",a);a.onclick=()=>{var f,w;i.expanded=!i.expanded,o(),n.hidden||(w=(f=window.WFNavigationMotion)==null?void 0:f.reveal)==null||w.call(f,n)},n.addEventListener("keydown",f=>{f.key==="Escape"&&(f.preventDefault(),f.stopPropagation(),i.expanded=!1,o(),a.focus({preventScroll:!0}))}),_.set(e,i),e!=="products"&&qe(i,e,r),n.setAttribute("role","group");const p={allStatus:"review-center",due:"invoices",credit:"finance",review:"review-center",pending:"package",today:"daily-tasks",late:"purchase-followup",collect:"payment-management",barcode:"quick-barcode",noPrice:"package-labels",noCost:"product-costs"};let u="";function o(){var v;const f=Q(e);f.includes(i.key)||(i.key=""),a.hidden=!f.length,n.hidden=a.hidden||!i.expanded,a.setAttribute("aria-expanded",String(!n.hidden)),a.classList.toggle("selected",!!i.key),T(d,M(i.key||"refine"));const w=O.lang+"|"+f.join(",");if(u!==w){u=w,n.replaceChildren(),n.setAttribute("aria-label",M("status"));for(const l of["allStatus",...f]){const y=m("button","",n);y.type="button",y.dataset.wowStatus=l,y.innerHTML=((v=window.WFMarkSectionIcons)==null?void 0:v.svg(p[l]))||"",T(m("span","",y),M(l)),y.addEventListener("click",()=>{var A,k;!y.isConnected||!n.closest(".page.active")||!Q(e).length||l!=="allStatus"&&!Q(e).includes(l)||(i.key=l==="allStatus"||i.key===l?"":l,i.expanded=!1,o(),a.focus({preventScroll:!0}),e==="companies"?renderCo():e==="products"?renderPr():renderInvList(),(k=(A=window.WFNavigationMotion)==null?void 0:A.reveal)==null||k.call(A,a.querySelector("svg")))})}}for(const l of n.children)l.setAttribute("aria-pressed",String((i.key||"allStatus")===l.dataset.wowStatus));return!!i.key}function c(){var w,v,l,y,A,k;const f=JSON.stringify([(l=(v=(w=window.WFAccountAccess)==null?void 0:w.actor)==null?void 0:v.call(w))==null?void 0:l.id,(k=(A=(y=window.WFCloud)==null?void 0:y.getSnapshot)==null?void 0:A.call(y))==null?void 0:k.workspaceId]);(f!==i.identity||O.dataset.wfAccountState!=="ready")&&(i.key="",i.offset=0,i.expanded=!1),i.identity=f,o()}return window.addEventListener("wf-cloud-session-change",c),window.addEventListener("wf-account-access-change",c),c(),o}function ne(e,t,r){var F;const n=document.getElementById("page-"+e),i=n==null?void 0:n.querySelector(".co-page-sticky"),a=i==null?void 0:i.querySelector(".wf-smart-search"),d=document.getElementById(t),p=i==null?void 0:i.querySelector(".co-stats-bar");if(!a||!d||!p)return;if(xe(e,d),e==="invoices"){const L=document.getElementById("invClientFilterBar"),H=L==null?void 0:L.querySelector(":scope > span:first-child");H&&((F=window.WFMarkSectionIcons)!=null&&F.svg)&&(H.setAttribute("aria-hidden","true"),H.innerHTML=window.WFMarkSectionIcons.svg("companies"));const z=document.getElementById("invClientFilterName");z&&(z.dir="auto")}const{wrap:u,title:o,hint:c,tools:f}=ae(n,e);f.remove();const w=Me(e,u,d);c.setAttribute("role","status"),c.setAttribute("aria-atomic","true"),i.after(u),i.classList.add("wow-list-header");const v=m("div","wow-list-strip",i),l=m("div","wow-field",v),y=m("label","wow-label",l);y.htmlFor=a.id;const A=m("div","wow-search",l);A.innerHTML='<svg class="wow-search-glyph" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>',a.enterKeyHint="search",A.append(a);const k=m("span","wow-search-prompt",A);k.setAttribute("aria-hidden","true");const E=m("button","wow-clear",A);E.type="button",E.textContent="×";const B=m("div","wow-filters",v),I=m("div","wow-label",B);I.id="wow-caption-"+e,p.setAttribute("role","group"),p.setAttribute("aria-labelledby",I.id),B.append(p);const W=Ce(B,p,a),q=m("div","wow-commands");l.after(q),q.setAttribute("role","group");const s={create:["إضافة","Add","Ekle","Ajouter","Создать"],statement:["كشف","Ledger","Ekstre","Relevé","Выписка"],wfProductCostsOpen:["كلفة","Costs","Maliyet","Coûts","Цена"],wfProductLabelsOpen:["بطاقات","Tags","Etiket","Fiches","Бирки"],wfPackageLabelsOpen:["طرود","Labels","Paket","Colis","Посылки"],wfInvoiceArchiveOpen:["أرشيف","Archive","Arşiv","Archives","Архив"]},h={companies:"select-client-type",products:"add-product",invoices:"select-invoice-type"}[e],g=()=>{for(const L of i.querySelectorAll(".co-toolbar-row > .btn, .wf-heading-actions > .btn:not(.wf-employee-settings)"))L.hasAttribute("onclick")&&L.getAttribute("onclick").startsWith("showPage(")?(L.classList.add("wow-create"),q.prepend(L)):q.append(L)};g(),new MutationObserver(g).observe(i.querySelector(".co-toolbar-row"),{childList:!0,subtree:!0});const C=i.querySelector(".wf-search-toggle");C&&(C.hidden=!0);const x=m("div","wow-no-match"),P=m("span","",x);P.setAttribute("role","status");const R=m("button","btn btn-s",x);R.type="button",d.before(x);const tipsByList=window.WFBusinessApp==="showroom"?{"invoices":["جرّب رقم الفاتورة أو اسم العميل","Try the invoice number or client name","Fatura no veya müşteri adıyla arayın","Essayez le numéro de facture ou le nom du client","Введите номер счёта или имя клиента"],"products":["جرّب الموديل أو الباركود","Try the model or barcode","Model veya barkod ile arayın","Essayez le modèle ou le code-barres","Ищите по модели или штрихкоду"],"companies":["جرّب جزءًا من الاسم أو الهاتف","Try part of the name or phone number","Adın veya telefonun bir kısmını deneyin","Essayez une partie du nom ou du numéro","Введите часть имени или телефона"]}:null;
const lookupTips=tipsByList?.[e];
let clearText=null,shownQuery="";
function showLookupHelp(empty,filtered){
  const query=a.value;
  if(!lookupTips||!empty||!query.trim()){
    clearText?.remove();
    clearText=null;
    if(!R.parentNode)x.append(R);
    T(P,empty?M("none"):"");
    return;
  }
  if(clearText&&shownQuery!==query){clearText.remove();clearText=null}
  if(!clearText){
    shownQuery=query;
    clearText=m("button","btn btn-s");
    clearText.type="button";
    clearText.dataset.clearLookup="";
    P.after(clearText);
  }
  const control=clearText;
  if(!control.onclick)control.onclick=()=>{
    if(!control.isConnected||!n.classList.contains("active")||a.value!==query)return;
    N();
    a.focus({preventScroll:true});
  };
  T(control,M("clear"));
  T(P,lookupTips[re()]||lookupTips[1]);
  if(filtered){if(!R.parentNode)x.append(R)}else if(R.parentNode)R.remove();
}
function N(){a.value="",a.dispatchEvent(new Event("input",{bubbles:!0})),matchMedia("(pointer:coarse)").matches||a.focus({preventScroll:!0})}E.addEventListener("click",N),a.addEventListener("input",()=>{E.hidden=!a.value}),a.addEventListener("keydown",L=>{L.key==="Escape"&&a.value&&(L.preventDefault(),L.stopPropagation(),N())});const D=m("button","btn btn-s wow-restore",c.parentElement);D.type="button";function j(){var H,z,K;(H=window.WFBusinessFocus)==null||H.reset(e),N(),e==="invoices"&&typeof S=="object"&&S.invClientFilter!=null&&((z=document.querySelector("#invClientFilterBar button"))==null||z.click());const L=p.querySelector(".co-stat-pill");L==null||L.click(),(K=p.querySelector(".co-stat-pill"))==null||K.focus({preventScroll:!0})}R.addEventListener("click",j),D.addEventListener("click",j);function U(){var be,ve,ye,Se;const L=((be=p.querySelector(".csp-num"))==null?void 0:be.textContent)||"0",H=!!d.querySelector(".co-empty-state"),z=e==="invoices"&&typeof S=="object"&&S.invClientFilter!=null,hasFilter=w()||z||!!p.querySelector(".co-stat-pill[aria-pressed=true]:not(:first-child)"),K=hasFilter||!!a.value.trim(),X=H&&(K||Number(L)>0),V=q.querySelector(".wow-create");V&&V.toggleAttribute("data-wow-denied",((ve=window.WFAccountAccess)==null?void 0:ve.canRoute(h))!==!0),q.setAttribute("aria-label",M("actions"));for(const Y of q.querySelectorAll("button")){const ee=Y===V?"create":Y.id||"statement";if(!s[ee])continue;const Ie=((ye=Y.querySelector(":scope > span:last-child:not(.wf-ui-icon,.wf-ops-icon)"))==null?void 0:ye.textContent)||Y.textContent;Y.dataset.compact=s[ee][re()]||s[ee][1],Y.title=Ie.trim(),Y.setAttribute("aria-label",Y.title),ee==="wfInvoiceArchiveOpen"&&window.WFMarkSectionIcons&&Y.style.setProperty("--wow-command-icon",window.WFMarkSectionIcons.mask("invoice-archive"))}const Be=V&&!V.matches("[data-wow-denied],[data-wf-access-hidden],[hidden],:disabled"),ge=H&&Number(L)===0&&!K;u.classList.toggle("wow-welcome",ge),n.classList.toggle("wow-has-empty",H),T(o,M(e));const We=Be?M(r):((Se=d.querySelector("h3"))==null?void 0:Se.textContent)||"",me=d.dataset.wowMatches;T(c,ge?We:K&&me!==void 0?M("matches")+" · "+me:M("count")+" · "+L),T(y,M("search")),T(k,M("search")),T(I,M("filter")),W(),E.setAttribute("aria-label",M("clear")),E.hidden=!a.value,D.hidden=H||!K,T(D,M("reset")),x.hidden=!X,T(R,M("reset")),showLookupHelp(X,hasFilter)}window.addEventListener("wf-account-access-change",U);const b=new MutationObserver(U);b.observe(d,{childList:!0,attributes:!0,attributeFilter:["data-wow-matches"]}),b.observe(p,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["aria-pressed"]}),b.observe(q,{subtree:!0,childList:!0,attributes:!0,attributeFilter:["hidden","data-wf-access-hidden"]}),b.observe(O,{attributes:!0,attributeFilter:["lang"]}),U()}function pe(e,t,r){var c;const n=document.getElementById("page-select-"+t+"-type"),i=(c=n==null?void 0:n.querySelector(".client-type-step-card"))==null?void 0:c.parentElement;if(!i)return;const{wrap:a,title:d,hint:p,tools:u}=ae(n,e);i.before(a),u.append(i),a.classList.add("wow-choice");function o(){T(d,M(r)),T(p,M("chooseHint"))}new MutationObserver(o).observe(O,{attributes:!0,attributeFilter:["lang"]}),o()}const $={finance:[".wf-fin-actions > .btn-p"],payroll:[".wf-fin-actions > .btn-p",'.wf-fin-quick button[data-finance-action="piece"]'],metals:[".wf-fin-actions > .btn-p"],cashboxes:[".cashboxes form button.btn-p"],exchange:["#currBar .curr-refresh"],cart:["#wfCartCreateInvoice"],"prayer-times":[".wf-prayer-listen-now"],"quick-barcode":(window.WFBusinessApp==='accounting'?[]:['.qbl-search-trigger']),files:[".wf-ops-body .wf-files-actions button.wf-collab-primary"],"product-costs":["#wfCostProductSearch"],"cost-analysis":["#wfAnalysisSearch"],manufacturing:["#wfMfgSearch"],"invoice-archive":["#wfArchiveSearch"],"print-history":["#wfReprintHistorySearch"]},ie={finance:["cashboxes","reports"],payroll:["cashboxes","reports"],metals:["cashboxes","exchange"],cashboxes:["exchange"],exchange:["cashboxes"],cart:["products","quick-barcode"],"quick-barcode":["cart"],"select-client-type":["companies"],"select-invoice-type":["invoices"],"add-product":["products"],"print-history":["package-labels"],manufacturing:["invoices","workflows"],"cost-analysis":["product-costs","reports"],"product-costs":["material-library","cost-analysis"],"invoice-archive":["invoices"],"gallery-studio":["gallery","products"],"purchase-planner":["purchase-followup"],"purchase-followup":["purchase-planner"],"material-library":["product-costs"],"package-labels":["print-history"],"gallery-orders":["invoices","gallery"],gallery:["gallery-orders","products"],"my-orders":["gallery"],workflows:["manufacturing","purchase-followup"],"weather-day":["prayer-times"],"prayer-times":["weather-day"],files:["daily-tasks"],notifications:["daily-tasks"]};function Ee(){const e=document.getElementById("mainContent");if(!e)return;const t=m("div","wow-shortcuts");t.setAttribute("role","group");const r="[hidden],[inert],[data-wf-access-hidden],[data-wow-denied],[aria-disabled=true],:disabled",n=()=>window.WFAccountAccess,i=()=>{var s,h;return O.dataset.wfAccountState==="ready"&&!((h=(s=n())==null?void 0:s.isRevalidating)!=null&&h.call(s))},a=()=>e.querySelector(":scope > .page.active");let d,p,u="",o=0;const c=new ResizeObserver(s=>{var h,g;for(const C of s)if(C.target===p){const x=Math.ceil(((g=(h=C.borderBoxSize)==null?void 0:h[0])==null?void 0:g.blockSize)||p.offsetHeight);if(typedInset){if(O.dataset.wowSectionInset!==String(x))O.dataset.wowSectionInset=x}else O.style.setProperty("--wow-section-inset",x+"px")}}),f=window.WFBusinessApp==="accounting",typedInset=f&&window.CSS?.supports?.("scroll-padding-block-start","calc(attr(data-wow-section-inset px, 132px) + 12px)"),w=":scope > .wf-ops-body,:scope > .cashboxes,#wfCartContent,#wfExchangeRates,.wf-heading-actions";let v=[],l="",y=!1;const A=new MutationObserver(s=>{if(!f){s.some(g=>!t.contains(g.target))&&E();return}let h=!1;for(const g of s){const C=g.target;if(!t.contains(C)){if(C===d){y=!0,h=!0;continue}if(C.closest(".wf-heading-actions")||v.some(x=>x.contains(C)||C.contains(x)&&g.type==="attributes")){h=!0;continue}if(g.type==="childList"){for(const x of g.removedNodes)v.some(P=>x.contains(P))&&(h=!0);if(l){for(const x of g.addedNodes)if(x.nodeType===1&&(x.matches(l)||x.querySelector(l))){h=!0;break}}}}}h&&E()});function k(s){y=!1,l=($[s]||[]).join(",");const h={childList:!0,subtree:!0,attributes:!0,attributeFilter:["hidden","disabled","data-wf-access-hidden","aria-disabled","open","inert","data-wow-denied","aria-label"]};A.observe(d,{childList:!0});for(const g of d.querySelectorAll(w))A.observe(g,h)}function E(){o||(o=requestAnimationFrame(I))}function B(s){var C,x,P,R;const h=d.querySelector(s);if(!h||h.closest(r)||!h.getClientRects().length||getComputedStyle(h).visibility!=="visible")return null;const g=((x=(C=n())==null?void 0:C.requiredForElement)==null?void 0:x.call(C,h))||((P=h.closest("[data-wf-permission]"))==null?void 0:P.dataset.wfPermission);return!g||((R=n())==null?void 0:R.can(g))===!0?h:null}function I(){var j,U;o=0;const s=a(),h=s==null?void 0:s.id.slice(5),g=s==null?void 0:s.querySelector(":scope > :is(.sct-sticky-header,.co-page-sticky,.page-sticky-bar),#pr-type-select-view .sct-sticky-header");if(d!==s||p!==g){if(A.disconnect(),c.disconnect(),t.remove(),u="",typedInset?O.removeAttribute("data-wow-section-inset"):O.style.removeProperty("--wow-section-inset"),d=s,p=g,v=[],y=!1,!g)return;c.observe(g),($[h]||ie[h])&&k(h)}if(!g||!$[h]&&!ie[h])return;if(y&&(A.disconnect(),k(h)),f&&(v=l?[...d.querySelectorAll(l)]:[]),!i()){t.remove(),u="";return}const C=g.matches(".wf-heading-row")?g:g.querySelector(".wf-heading-row");if(!C)return;let x=C.querySelector(":scope > .wf-heading-actions");const P=x?[...x.querySelectorAll("button")].filter(b=>!t.contains(b)&&!b.closest(r)&&b.getClientRects().length).length:0,R=Math.max(0,2-P),N=[];for(const b of $[h]||[]){if(N.length>=R||f&&h==="cashboxes")break;const F=B(b);if(!F)continue;const L=F.matches("input"),H=L?M("search"):F.getAttribute("aria-label")||F.innerText.trim().replace(/\s+/g," ")||F.title;H&&N.push({selector:b,caption:H,search:L})}for(const b of ie[h]||[]){if(N.length>=R)break;const F=(j=window.WFBusinessHome)==null?void 0:j.sectionName(b);F&&N.push({route:b,caption:F})}if(!N.length){t.remove(),u="";return}const D=JSON.stringify([O.lang,h,N]);if(!(u===D&&t.parentNode===x&&x)){u=D,t.setAttribute("aria-label",M("actions")),t.replaceChildren();for(const{route:b,selector:F,caption:L,search:H}of N){const z=m("button","wow-section-action",t);z.type="button",z.title=L,b?z.dataset.wowRoute=b:z.dataset.wowControl=F;const K=m("span","wow-tool-glyph",z);K.setAttribute("aria-hidden","true");const X=H?"global-search":h==="cashboxes"?"payment-management":h==="cart"?"create-invoice":h;K.innerHTML=((U=window.WFMarkSectionIcons)==null?void 0:U.svg(b||X))||"",T(m("span","",z),L),z.addEventListener("click",()=>{if(!i()||s!==a()||!z.isConnected)return;if(b){window.WFBusinessHome.sectionName(b)&&window.showPage(b);return}const V=B(F);V&&(H?(V.focus({preventScroll:!0}),V.scrollIntoView({block:"center",behavior:"instant"})):V.click())})}x||(x=m("div","wf-heading-actions",C)),x.prepend(t)}}const W=new MutationObserver(E),q=()=>{for(const s of e.querySelectorAll(":scope > .page"))W.observe(s,{attributes:!0,attributeFilter:["class"]});E()};new MutationObserver(q).observe(e,{childList:!0}),new MutationObserver(E).observe(O,{attributes:!0,attributeFilter:["lang","data-wf-account-state"]}),window.addEventListener("wf-account-access-change",E),window.addEventListener("wf-cloud-session-change",E),q()}function Te(){var n;const e={deleteModal:[".dm-btn-cancel","#dmTitle"],deliverModal:["#deliverModalCancelBtn","#deliverModalTitle"],currCalcModal:[".curr-calc-close","#ccTitle"],pdfModal:[".wf15-preview-icon.close",".wf15-preview-title-main"],printOptionsModal:[".modal-close","#printOptionsModalTitle"],scannerModal:[".modal-close",".modal-title"],imgViewerModal:[".img-viewer-close-glass",null]},t=[],r=i=>(i==null?void 0:i.getClientRects().length)&&getComputedStyle(i).visibility!=="hidden";for(const[i,[a,d]]of Object.entries(e)){let c=function(){var w,v;const f=t.findIndex(l=>l.layer===p);if(p.classList.contains("open")){if(f>=0)return;const l=p.querySelector(a),y=O.lang.split("-")[0];l!=null&&l.matches(".modal-close")&&l.setAttribute("aria-label",{ar:"إغلاق",ru:"Закрыть",tr:"Kapat",fr:"Fermer"}[y]||"Close"),!o&&!u.hasAttribute("aria-label")&&u.setAttribute("aria-label",((v=(w=p.querySelector("h2,h3,h4"))==null?void 0:w.textContent)==null?void 0:v.trim())||{ar:"معاينة",tr:"Önizleme",fr:"Aperçu",ru:"Просмотр"}[y]||"Preview"),t.push({layer:p,close:l,opener:document.activeElement}),!p.contains(document.activeElement)&&r(l)&&!document.querySelector("dialog[open]")&&l.focus({preventScroll:!0})}else if(f>=0){const[l]=t.splice(f,1);if(f!==t.length||document.querySelector("dialog[open]"))return;const y=document.activeElement;if(y!==document.body&&!p.contains(y))return;const A=t.at(-1),k=r(l.opener)&&(!A||A.layer.contains(l.opener))?l.opener:A==null?void 0:A.close;k==null||k.focus({preventScroll:!0})}};const p=document.getElementById(i);if(!p)continue;const u=p.querySelector("[role=dialog],.modal,.delete-modal")||p,o=d&&p.querySelector(d);o&&(o.id||(o.id=i+"Heading"),u.setAttribute("aria-labelledby",o.id)),u.setAttribute("role","dialog"),u.setAttribute("aria-modal","true"),i==="deleteModal"&&((n=p.querySelector("#dmInput"))==null||n.setAttribute("aria-labelledby","dmConfirmLabel")),new MutationObserver(c).observe(p,{attributes:!0,attributeFilter:["class"]}),c()}document.addEventListener("keydown",i=>{if(!t.length||O.dataset.wfAccountState==="locked"||i.defaultPrevented||i.isComposing||!["Escape","Tab"].includes(i.key)||document.querySelector("dialog[open]"))return;const{layer:a,close:d}=t.at(-1);if(!r(a)||!r(d))return;const p=document.activeElement;if(p!==document.body&&!a.contains(p)&&p.closest("[role=dialog],.modal-ov.open"))return;if(i.key==="Escape"){if(p.closest("[aria-expanded=true],details[open]"))return;i.preventDefault(),i.stopPropagation(),!i.repeat&&!d.disabled&&d.click();return}const u=[...a.querySelectorAll("button:enabled,input:enabled,textarea:enabled,select:enabled,a[href],[tabindex]")].filter(o=>o.tabIndex>=0&&r(o));u.length&&(!u.includes(p)||p===(i.shiftKey?u[0]:u.at(-1)))&&(i.preventDefault(),(i.shiftKey?u.at(-1):u[0]).focus())},!0)}function Pe(){const e=document.getElementById("mainContent");if(!Z||!e)return;const t=m("button","wow-reading",document.body);t.hidden=!0,t.type="button",t.innerHTML='<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5m-6 6 6-6 6 6"/></svg>';let r=null,n=0,i=0,a=0,d=0,p=!1;const u=window.visualViewport,o=".modal-ov.open,.delete-modal-ov.open,.deliver-modal-ov.open";function c(){t.toggleAttribute("data-wow-covered",!!document.querySelector(o))}const f=new MutationObserver(s=>{for(const h of s){if(h.type==="attributes"){if(!h.target.matches(".modal-ov,.delete-modal-ov,.deliver-modal-ov")&&!t.hasAttribute("data-wow-covered"))continue}else if(!t.hasAttribute("data-wow-covered")&&!Array.from(h.addedNodes).some(g=>g.nodeType===1&&(g.matches(o)||g.querySelector(o))))continue;c();return}});function w(s){if(t.hidden===s){if(t.hidden=!s,!s){f.disconnect(),t.removeAttribute("data-wow-covered");return}c(),f.observe(document.body,{subtree:!0,attributes:!0,attributeFilter:["class"],childList:!0})}}let v,l;const y=()=>{var R;n=0;const s=window.scrollY,h=(u==null?void 0:u.height)||innerHeight;s!==i&&(d=s-i),i=s;const g=a>0&&s<8,C=u&&u.height<innerHeight*.8&&((R=document.activeElement)==null?void 0:R.matches("input,textarea,select")),x=!!r&&!C&&O.dataset.wfAccountState==="ready"&&(g||(window.WFBusinessApp==="accounting"?s>8&&(d<0&&s>h*.65||s+h>=document.documentElement.scrollHeight-12):s>h*.85&&(d<0||s+h>=document.documentElement.scrollHeight-12)));if(u&&u.scale===1){const N=Math.round(h),D=Math.round(u.offsetTop);N!==v&&(v=N,O.style.setProperty("--wow-visible-height",N+"px")),D!==l&&(l=D,O.style.setProperty("--wow-visible-top",D+"px"))}if(w(x),!x)return;const P=M(g?"resume":"up");t.title!==P&&(t.title=P,t.setAttribute("aria-label",P)),t.classList.toggle("is-return",g)},A=()=>{n||(n=requestAnimationFrame(y))},k=()=>{a=0,i=0,d=0,w(!1),A()},E=()=>{const s=e.querySelector(":scope > .page.active"),h=s&&!s.matches(window.WFBusinessApp==="accounting"?"#page-dashboard,#page-chat":"#page-dashboard,#page-chat,#page-settings,#page-quick-barcode")?s:null;r!==h&&(r=h,window.WFBusinessApp==="accounting"&&v!==void 0?(a=0,i=0,d=0,w(!1)):k())},B=new MutationObserver(E),I=()=>{for(const s of e.querySelectorAll(":scope > .page"))B.observe(s,{attributes:!0,attributeFilter:["class"]});E()};new MutationObserver(I).observe(e,{childList:!0}),t.onclick=()=>{if(!(r!=null&&r.matches(".active")))return;const s=a>0&&window.scrollY<8,h=document.documentElement.scrollHeight,g=s?p?h:a:0;p=!s&&window.scrollY+innerHeight>=h-12,a=s?0:window.scrollY,window.scrollTo({top:g,behavior:"instant"}),n&&cancelAnimationFrame(n),y()},e.addEventListener("input",k),e.addEventListener("click",s=>{s.target.closest(".wow-range,.wow-status-bar,.co-stat-pill,#prPagination")&&k()}),window.addEventListener("wf-account-access-change",k),window.addEventListener("scroll",A,{passive:!0}),window.addEventListener("resize",A,{passive:!0}),u==null||u.addEventListener("resize",A,{passive:!0}),u==null||u.addEventListener("scroll",A,{passive:!0}),new MutationObserver(A).observe(O,{attributes:!0,attributeFilter:["lang"]});let W=0;function q(s){var h;(h=s==null?void 0:s.matches)!=null&&h.call(s,"input:not([type=hidden]),textarea,select,button")&&(W&&cancelAnimationFrame(W),W=requestAnimationFrame(()=>{var N;if(W=0,s!==document.activeElement||!s.isConnected)return;const g=s.closest("dialog[open],.modal-ov.open,.delete-modal-ov.open,.deliver-modal-ov.open");if(!g&&!s.closest(".page.active")||s.closest(".sct-sticky-header,.co-page-sticky"))return;const C=s.getBoundingClientRect(),x=g?g.getBoundingClientRect().top:(N=r==null?void 0:r.querySelector(".sct-sticky-header,.co-page-sticky"))==null?void 0:N.getBoundingClientRect().bottom,P=Math.max((u==null?void 0:u.offsetTop)||0,x||0),R=((u==null?void 0:u.height)||innerHeight)+((u==null?void 0:u.offsetTop)||0);(C.top<P-1||C.bottom>R+1)&&C.height<R-P&&s.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})}))}if(document.addEventListener("focusin",s=>q(s.target)),u&&window.WFBusinessApp==="accounting"){let s=u.height;u.addEventListener("resize",()=>{var g;const h=u.height<s-1;s=u.height,h&&u.scale===1&&((g=document.activeElement)!=null&&g.matches("input,textarea,select"))&&q(document.activeElement)},{passive:!0})}I(),A()}function we(){Pe(),Te();const e=document.getElementById("coFormStickyBar"),t=document.querySelector("#page-add-company .sct-sticky-header");t&&e&&(t.querySelector(".wf-heading-actions")||m("div","wf-heading-actions",t)).append(e),Ee(),ne("companies","coGrid","firstCompany"),ne("invoices","invListContainer","firstInvoice"),ne("products","prGrid","firstProduct"),pe("companies","client","chooseClient"),pe("invoices","invoice","chooseInvoice");const r=document.getElementById("wfCartEmpty");r&&r.insertAdjacentHTML("afterbegin",ce("cart","cart"))}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",we,{once:!0}):we()})();

// Retain the existing product disclosure as the only owner of its state.
;(()=>{
  if(window.WFBusinessApp!=='accounting')return;
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('dialog[open],.modal-ov.open'))return;
    const card=event.target.closest?.('#page-products.active #prGrid .pr-card-new:not([data-wow-face])');
    if(!card)return;
    const button=card.querySelector('.wf-product-details-toggle[aria-expanded=true]');
    if(!button||button.disabled||button.closest('[inert],[hidden],[data-wf-access-hidden]'))return;
    event.preventDefault();event.stopPropagation();button.click();button.focus({preventScroll:true});
  });
})();

/* Keep the amount, date, first issue and all commands in view. Use native
   disclosure for secondary read-only details, without re-creating records. */
;(() => {
  'use strict';
  if(window.WFBusinessApp!=='accounting'||!window.MutationObserver)return;
  const labels={
    ar:['تفاصيل الدفعة','تفاصيل الأرشيف','ملاحظات المهمة','ملاحظات أخرى'],
    tr:['Ödeme ayrıntıları','Arşiv ayrıntıları','Görev notları','Diğer uyarılar'],
    en:['Payment details','Archive details','Task notes','More issues'],
    fr:['Détails du paiement','Détails de l’archive','Notes de la tâche','Autres points'],
    ru:['Детали платежа','Сведения об архиве','Заметки к задаче','Другие замечания']
  };
  const root=document.documentElement;
  const language=()=>labels[root.lang.split('-')[0]]||labels.en;
  function caption(summary){
    const {note,count}=summary.dataset;
    summary.textContent=language()[note]+(count?' · '+count:'');
  }
  const parts=[
    ['.pay-item','.pay-item-info > .pay-item-note'],
    ['.wf-archive-card',':scope > .wf-archive-facts'],
    ['.wf-task-card',':scope > .wf-task-notes'],
    ['.wf-review-item',':scope > .wf-review-issues']
  ];
  function enhance(row){
    const kind=parts.findIndex(([card])=>row.matches(card));
    if(kind<0||row.querySelector('.wow-record-note')||row.closest('button,a,[role=button],summary'))return;
    const part=row.querySelector(parts[kind][1]);
    if(!part||part.hidden||part.querySelector('button,input,a,select,textarea,[role=button]'))return;
    const split=kind===1||kind===3;
    if(split&&part.childElementCount<2)return;
    if(kind===2&&part.textContent.length<80&&!part.textContent.includes('\n'))return;
    const details=document.createElement('details'),summary=document.createElement('summary');
    details.className='wow-record-note';
    summary.dataset.note=String(kind);
    if(kind===3){
      summary.dataset.count=String(part.childElementCount-1);
      details.open=row.dataset.kind==='blocked';
    }
    caption(summary);
    details.append(summary);
    part.after(details);
    if(split){
      const rest=document.createElement(part.localName);
      rest.className=part.className;
      while(part.childElementCount>1)rest.append(part.children[1]);
      details.append(rest);
    }else details.append(part);
  }
  function mount(){
    const observe=new MutationObserver(records=>{
      for(const change of records)for(const child of change.addedNodes){
        if(child.nodeType!==1||!child.isConnected)continue;
        if(child.matches('.wf-archive-results'))watch(child);
        else enhance(child);
      }
    });
    function watch(grid){
      if(!grid)return;
      for(const row of grid.children)enhance(row);
      observe.observe(grid,{childList:true});
    }
    watch(document.getElementById('pmHistoryList'));
    watch(document.getElementById('wfReviewResults'));
    watch(document.querySelector('#page-daily-tasks .wf-task-list'));
    const archive=document.querySelector('#page-invoice-archive .wf-ops-body');
    if(archive){
      watch(archive.querySelector('.wf-archive-results'));
      observe.observe(archive,{childList:true});
    }
    new MutationObserver(()=>document.querySelectorAll('.wow-record-note > summary').forEach(caption))
      .observe(root,{attributes:true,attributeFilter:['lang']});
    document.getElementById('mainContent')?.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.defaultPrevented)return;
      const panel=event.target.closest('.wow-record-note[open]');
      if(!panel)return;
      event.preventDefault();event.stopPropagation();
      panel.open=false;
      panel.firstElementChild.focus({preventScroll:true});
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();


/* Make the keyboard follow the current Accounting task. Keep the source controls
   (and their validation, draft state and permissions) in place on every resize. */
;(()=>{
  'use strict';
  const doc=document,root=doc.documentElement;
  if(root.dataset.markApp!=='accounting')return;
  const by=id=>doc.getElementById(id);
  const messages={
    phone:['راجع رقم الهاتف','Check the phone number','Telefon numarasını kontrol edin','Vérifiez le numéro','Проверьте номер'],
    mail:['راجع عنوان البريد','Check the email address','E-posta adresini kontrol edin','Vérifiez l’adresse e-mail','Проверьте эл. почту'],
    site:['راجع رابط الموقع','Check the website','Site adresini kontrol edin','Vérifiez le site','Проверьте адрес сайта'],
    local:['محلي أو دولي','Local or intl.','Yerel / dış','Local / intl.','Любая страна'],
    code:['مفتاح الدولة','Country code','Ülke kodu','Indicatif','Код страны']
  };
  const text=key=>messages[key][['ar','en','tr','fr','ru'].indexOf(root.lang.split('-')[0])]||messages[key][1];
  function formatMode(field){
    if(!(field instanceof HTMLInputElement)||field.readOnly||field.disabled||field.inputMode==='none')return;
    if(field.type==='number'){
      const integer=/^(?:prPackets|stNextNo(?:Ext|Ret|Whl))$/.test(field.id);
      if(integer||!field.inputMode)field.inputMode=integer?'numeric':'decimal';
      field.dir='ltr';
    }else if(field.type==='search'){
      field.enterKeyHint='search';
    }else if(/^(?:stIban(?:USD|TRY|EUR)|stSwift|stAccountNo|stMersis|invPlate|invTruck)$/.test(field.id)){
      field.dir='ltr';field.spellcheck=false;field.autocomplete='off';
      if(field.id==='stMersis')field.inputMode='numeric';
      else field.autocapitalize='characters';
    }
  }
  function contact(field){
    const tel=field.type==='tel',email=field.type==='email';
    const hint=doc.createElement('small');
    hint.className='wow-contact-tip';hint.id=field.id+'Hint';
    hint.setAttribute('role','status');hint.setAttribute('aria-atomic','true');
    field.insertAdjacentElement('afterend',hint);
    const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
    field.setAttribute('aria-describedby',[...new Set([...ids,hint.id])].join(' '));
    function guidance(warning){
      let line='';
      if(warning)line=text(warning);
      else if(tel&&doc.activeElement===field){
        const code=field.id==='coPhone'?(by('coCountryField')?.getClientRects().length?by('coCountry')?.value:'TR'):doc.querySelector('.wf-address-fields select')?.value;
        const prefix=code&&window.WFTurkeyCities?.dial?.(code);
        line=prefix&&(!field.value.trim()||field.value.trim().startsWith(prefix))?text('code')+' \u2066'+prefix+'\u2069':(field.value.trim()?'':text('local'));
      }
      hint.toggleAttribute('data-check',!!warning);
      field.toggleAttribute('data-wow-check',!!warning);
      if(hint.textContent!==line)hint.textContent=line;
    }
    field.addEventListener('focus',()=>guidance());
    field.addEventListener('input',()=>{if(tel||hint.textContent)guidance()});
    field.addEventListener('blur',()=>{
      const value=(tel?(window.WFTurkeyAddress?.phoneValue(field)??field.value):field.value).trim();
      if(!value)return guidance();
      if(tel){
        const digits=value.replace(/[^\d]/g,'');
        return guidance((digits.length<7||digits.length>15||/[+].*[+]/.test(value)||(/^\+90/.test(value)&&digits.length!==12))?'phone':'');
      }
      if(email)return guidance(field.validity.typeMismatch?'mail':'');
      try{
        const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(value)?value:'https://'+value);
        if(!/^https?:$/.test(url.protocol)||!url.hostname.includes('.'))throw Error();
        guidance();
      }catch{guidance('site')}
    });
    if(tel)field.addEventListener('wow-dial-change',()=>guidance());
    return ()=>guidance();
  }
  function mount(){
    const main=by('mainContent');
    if(!main)return;
    const fields=by('coFormFields');
    main.querySelectorAll('input').forEach(formatMode);
    main.addEventListener('focusin',event=>formatMode(event.target));
    const reset=['coPhone','coEmail','coWebsite','stPhone','stEmail','stWebsite'].map(by).filter(Boolean).map(contact);
    const clear=()=>reset.forEach(fn=>fn());
    new MutationObserver(clear).observe(root,{attributes:true,attributeFilter:['lang']});
    for(const page of new Set([by('coPhone'),by('stPhone')].map(n=>n?.closest('.page')).filter(Boolean)))
      new MutationObserver(()=>{if(!page.classList.contains('active'))clear()}).observe(page,{attributes:true,attributeFilter:['class']});
    if(!fields)return;
    const eligible=()=>[...fields.querySelectorAll('input:not([type=hidden]):not([readonly]):not(:disabled)')].filter(n=>n.getClientRects().length&&!n.closest('[inert],[hidden]'));
    fields.addEventListener('focusin',event=>{
      const list=eligible(),i=list.indexOf(event.target);
      if(i>=0)event.target.enterKeyHint=list[i+1]?'next':'done';
    });
    fields.addEventListener('keydown',event=>{
      if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
      const field=event.target;
      if(field.getAttribute('aria-activedescendant')&&field.closest('[aria-expanded=true]'))return;
      const list=eligible(),i=list.indexOf(field);
      if(i<0)return;
      event.preventDefault();
      if(list[i+1])list[i+1].focus();else field.blur();
    });
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();


/* Accounting interaction layer. Original adaptations of Ripple Pad, Leaf Tabs,
   Step Track and Snap Grid from https://guanmo-ai.github.io/ui-moments/.
   No part of navigation, validation or saving depends on an animation. */
;(() => {
  'use strict';
  if (window.WFBusinessApp !== 'accounting' || !window.document) return;
  const doc = document, html = doc.documentElement;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const light = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
  const blocked = '[inert],[aria-busy=true],[aria-disabled=true],:disabled,[hidden]';
  const item = '.co-stat-pill,.wow-status-bar [data-wow-status]';
  const allowed = () => !doc.hidden && !reduce?.matches &&
    !html.matches('[data-wf-motion=reduced],[data-wf-calm]');
  // Buttons keep native Tab, Space and Enter. Arrows only move focus along the
  // visible filter row. The direction follows the row, not the device locale.
  doc.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const current = event.target.closest?.(item);
    if (!current || current.closest(blocked) || !current.closest('.page.active')) return;
    const bar = current.parentElement;
    const options = [...bar.children].filter(el => el.matches(item) && !el.matches(blocked) && el.getClientRects().length);
    const index = options.indexOf(current);
    if (index < 0 || options.length < 2) return;
    const step = (event.key === 'ArrowRight') !== (getComputedStyle(bar).direction === 'rtl') ? 1 : -1;
    const target = event.key === 'Home' ? options[0] : event.key === 'End' ? options.at(-1) :
      options[(index + step + options.length) % options.length];
    event.preventDefault();
    target.focus({preventScroll:true});
    if (doc.activeElement !== target) return;
    const edge = bar.getBoundingClientRect(), box = target.getBoundingClientRect();
    if (box.left < edge.left) bar.scrollLeft += box.left - edge.left;
    else if (box.right > edge.right) bar.scrollLeft += box.right - edge.right;
    if (box.top < edge.top) bar.scrollTop += box.top - edge.top;
    else if (box.bottom > edge.bottom) bar.scrollTop += box.bottom - edge.bottom;
  });
  if (!window.Element?.prototype?.animate || !reduce) return;
  let frame = 0, layer, playing, last = -Infinity;
  const ease = 'cubic-bezier(.22,.78,.24,1)';
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    const old = playing;
    playing = null;
    if (old) { old.onfinish = old.oncancel = null; old.cancel(); }
    layer?.remove();
    layer = null;
  }
  function paint(el, frames, id, duration) {
    try {
      playing = el.animate(frames, {id:'wowMoment'+id,duration,easing:ease});
      playing.onfinish = playing.oncancel = stop;
    } catch { stop(); }
  }
  function sheet(type, left, top, width, height) {
    const el = layer = doc.createElement('span');
    el.setAttribute('data-wow-moment',type);
    el.setAttribute('aria-hidden','true');
    Object.assign(el.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    doc.body.append(el);
    return el;
  }
  // Store the previous filter, not its coordinates. Measure both together
  // after selection. Only manual tile reordering needs a pre-change read.
  doc.addEventListener('click', event => {
    if (!event.isTrusted || !allowed() || event.button !== 0) return;
    const target = event.target.closest?.(item+',.wf-home-drag-handle,button,.btn,[role=button],.sct-back-btn');
    if (!target || target.closest(blocked+',dialog,[data-wf-own-press],.wf-home-visibility-target,[draggable=true]')) return;
    const tab = target.matches(item);
    const tile = target.closest('.wf-home-section-tile');
    const chosen = tile && target.matches('.wf-home-drag-handle') ?
      tile.parentElement.querySelector('.is-selected .wf-home-section-name') : null;
    const previous = tab ? target.parentElement.querySelector('[aria-pressed=true]') : null;
    const now = performance.now(), rapid = now - last < (light ? 235 : 125);
    last = now;
    stop();
    if (rapid && !chosen || tab && previous === target) return;
    const origin = chosen?.getBoundingClientRect();
    if (!tab && !chosen && (light || !event.detail || target.closest('#wfHomeCustomizer,#sidebar,#toastBox,.modal-ov,#deliverModal,.wf-chat-camera, #page-quick-barcode video'))) return;
    const {clientX:x,clientY:y} = event;
    // Context navigation commits category aria-pressed on its next frame.
    // Give it one chance to finish. Never delay the actual click or synthesize state.
    let retried = false;
    frame = requestAnimationFrame(function confirmSelection() {
      frame = 0;
      if (!allowed() || performance.now()-now > 100 || !target.isConnected) return;
      if (tab && !target.matches('[aria-pressed=true]')) {
        if (!retried) { retried = true; frame = requestAnimationFrame(confirmSelection); }
        return;
      }
      if (target.closest(blocked)) {
        // Status choices collapse the panel. Acknowledge the selected value
        // at the visible filter toggle, never inside the hidden option row.
        const row = tab && target.closest('.wow-status-bar[hidden][id]');
        if (!row || !target.matches('[data-wow-status]')) return;
        const button = row.closest('.page.active')?.querySelector('.wow-refine[aria-expanded=false]');
        const glyph = button?.querySelector('svg');
        if (glyph && button.getAttribute('aria-controls')===row.id && !button.closest(blocked))
          paint(glyph,[{scale:.84,opacity:.68},{scale:1,opacity:1}],'Filter',130);
        return;
      }
      if (chosen && origin && chosen.isConnected) {
        const after = chosen.getBoundingClientRect(), shift = Math.max(-12,Math.min(12,origin.top-after.top));
        if (after.width && Math.abs(shift)>1) paint(chosen,[{translate:'0 '+shift+'px',opacity:.65},{translate:'0 0',opacity:1}],'Snap',145);
        return;
      }
      const box = target.getBoundingClientRect();
      if (!box.width || !box.height || box.top >= innerHeight || box.bottom <= 0) return;
      if (tab) {
        const before = previous?.isConnected && previous.parentElement===target.parentElement ?
          previous.getBoundingClientRect() : null;
        const width = Math.min(38,box.width*.52), mid = box.left+box.width/2;
        const delta = before && Math.abs(before.top-box.top)<10 ? before.left+before.width/2-mid : 0;
        const travel = Math.max(-42,Math.min(42,delta));
        const color = getComputedStyle(target).color;
        const line = sheet('leaf',mid-width/2,box.bottom-4,width,2);
        line.style.backgroundColor = color;
        paint(line,[{transform:'translateX('+travel+'px) scaleX(.3)',opacity:.18},
          {transform:'translateX(0) scaleX(1)',opacity:.76,offset:.65},{opacity:0,transform:'scaleX(.8)'}],'Leaf',190);
      } else if (x>=box.left && x<=box.right && y>=box.top && y<=box.bottom &&
                 target.contains(doc.elementFromPoint(x,y))) {
        const size = Math.min(40,box.width-4,box.height-4);
        if (size < 14) return;
        const cx = Math.min(box.right-size-2,Math.max(box.left+2,x-size/2));
        const cy = Math.min(box.bottom-size-2,Math.max(box.top+2,y-size/2));
        const color = getComputedStyle(target).color;
        const dot = sheet('ripple',cx,cy,size,size);
        dot.style.backgroundColor = color;
        paint(dot,[{transform:'scale(.24)',opacity:.16},{transform:'scale(.95)',opacity:0}],'Ink',165);
      }
    });
  },{capture:true,passive:true});
  const clear = () => { if (frame || playing || layer) stop(); };
  for (const name of ['pointerdown','pointercancel','scroll','visibilitychange']) doc.addEventListener(name,clear,{capture:true,passive:true});
  for (const name of ['resize','pagehide','popstate','wf-account-access-change']) window.addEventListener(name,clear,{passive:true});
  reduce.addEventListener?.('change',clear);
  new MutationObserver(clear).observe(html,{attributes:true,attributeFilter:['data-wf-calm','data-wf-motion']});
})();

