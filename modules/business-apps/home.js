(function(d){"use strict";if(d.WFMarkChatApp||!d.WFBusinessRoutes)return;const m=d.WFBusinessApp,Y=d.WFBusinessRoutes,M=document.documentElement;let F=m||"";const L=e=>document.getElementById(e),D=()=>d.WFAccountAccess,b=e=>D()?.canRoute(e)===!0,E=e=>D()?.can(e)===!0,q=()=>M.dataset.wfAccountState==="ready"&&!D()?.isRevalidating?.(),lt=()=>["ar","en","tr","fr","ru"].indexOf(M.lang),c=(...e)=>e[lt()]||e[1],Ce={"daily-tasks":["المهام","Tasks","Görevler","Tâches","Задачи"],"prayer-times":["مواقيت الصلاة","Prayer times","Namaz vakitleri","Prières","Молитвы"],"weather-day":["الطقس","Weather","Hava durumu","Météo","Погода"],dashboard:["الرئيسية","Home","Ana sayfa","Accueil","Главная"],"select-invoice-type":["بروفورما جديدة","New proforma","Yeni proforma","Nouvelle pro forma","Новая проформа"],"select-client-type":["تسجيل عميل","New customer","Yeni müşteri","Nouveau client","Новый клиент"],products:["المنتجات","Products","Ürünler","Produits","Товары"],companies:["العملاء","Customers","Müşteriler","Clients","Клиенты"],invoices:["الفواتير","Invoices","Faturalar","Factures","Счета"],cart:["السلة","Cart","Sepet","Panier","Корзина"],"quick-barcode":["مسح باركود","Scan barcode","Barkod tara","Scanner","Сканировать"],wfShowroomCardsNav:["إتيكيت العرض","Price tags","Fiyat etiketi","Étiquettes","Ценники"],wfAccountStatementNav:["كشف حساب","Statement","Hesap özeti","Relevé","Выписка"],finance:["دفتر الشركة السحابي","Cloud ledger","Bulut defteri","Journal cloud","Облачный журнал"],cashboxes:["الصناديق","Cashboxes","Kasalar","Caisses","Кассы"],manufacturing:["التصنيع","Production","Üretim","Production","Производство"],"product-costs":["تكلفة المنتج","Product costs","Ürün maliyeti","Coûts","Себестоимость"],"add-product":["تسجيل منتج","New product","Yeni ürün","Nouveau produit","Новый товар"],"cost-analysis":["تحليل الربح","Profit analysis","Kâr analizi","Rentabilité","Прибыль"],"material-library":["الخامات","Materials","Malzemeler","Matériaux","Материалы"],"purchase-planner":["المشتريات","Purchases","Satın alma","Achats","Закупки"],"purchase-followup":["متابعة الشراء","Purchasing follow-up","Satın alma takibi","Suivi des achats","Контроль закупок"],"package-labels":["ملصقات الطرود","Package labels","Paket etiketleri","Étiquettes colis","Этикетки посылок"],"print-history":["سجل الطباعة","Print history","Baskı geçmişi","Impressions","История печати"],"invoice-archive":["الأرشيف","Archive","Arşiv","Archives","Архив"],"gallery-orders":["طلبات الصالة","Showroom orders","Mağaza siparişleri","Commandes","Заказы"],gallery:["معرض الصور","Gallery","Galeri","Galerie","Галерея"],reports:["التقارير","Reports","Raporlar","Rapports","Отчёты"],workflows:["مراحل العمل","Workflows","İş akışları","Processus","Этапы"],payroll:["الموظفون والرواتب","Staff & payroll","Personel ve bordro","Équipe et paie","Кадры и зарплата"],exchange:["الصرف","Exchange","Kurlar","Change","Курсы"],"review-center":["المراجعة","Review","Kontrol","Vérification","Проверка"]},j=e=>c(...Ce[e]),s=(e,t,a)=>{const n=document.createElement(e);return t&&(n.className=t),a!=null&&(n.textContent=a),n};let we,Ie;const Q=e=>Number.isFinite(e)?((Ie!==M.lang||!we)&&(Ie=M.lang,we=new Intl.NumberFormat(M.lang==="ar"?"ar-u-nu-latn":M.lang,{style:"currency",currency:"USD",currencyDisplay:m==="accounting"?"code":"symbol"})),we.format(e)):"—",_=e=>{const t=s("span","mk-glyph");return t.setAttribute("aria-hidden","true"),t.innerHTML=d.WFMarkSectionIcons.svg(e),t};let X=null;const Z=()=>{X=null},oe=()=>JSON.stringify([wfBusinessDBName(),D()?.actor?.()?.id??null]);let J;function dt(e){if(Z(),J?.(),e.type!=="click"||M.dataset.wfAccountState!=="ready")return;const t=D();if(!t?.isRevalidating?.()||!t.whenRevalidated)return;const a=e.target?.closest?.('button:enabled,[role="button"],[role="tab"],[data-wf-permission],[data-page]');if(!a||a.closest("[inert],[hidden],[aria-disabled=true],#wfAccountLock,#toastBox"))return;const n=d.getCurrentPage(),i=oe();let o,r;const l=()=>{J===l&&(J=null,clearTimeout(p),clearTimeout(r),o?.remove())},p=setTimeout(()=>{const y=L("toastBox");if(!y||y.childElementCount||document.hidden||M.dataset.wfAccountState!=="ready"||!t.isRevalidating()||d.getCurrentPage()!==n||oe()!==i||!X&&!e.defaultPrevented&&!a.matches("[data-wow-route],[data-mk-route],.sct-back-btn,[data-page],[data-wf-permission]"))return l();o=s("div","toast in"),o.dataset.mkAccessHint="",y.hasAttribute("role")||o.setAttribute("role","status"),m!=="accounting"&&y.append(o),o.textContent=c("جارٍ التحقق من صلاحياتك…","Checking access…","Yetkileriniz kontrol ediliyor…","Vérification des accès…","Проверяем доступ…");const v=X;r=setTimeout(()=>{if(!v||v!==X)return l();m==="accounting"&&y.append(o),Z(),o.textContent=c("يستغرق التحقق وقتًا أطول. اختر وجهتك مجددًا بعد قليل.","Checking is taking longer. Select your destination again shortly.","Kontrol uzun sürüyor. Biraz sonra hedefi tekrar seçin.","Le contrôle prend du temps. Choisissez de nouveau votre destination dans un instant.","Проверка затянулась. Чуть позже выберите раздел снова."),r=setTimeout(l,2500)},4e3)},110);J=l;function f(){if(J===l&&!t.isRevalidating())return l()}t.whenRevalidated().then(f,l)}function fe(e){const t=D();if(!t?.isRevalidating?.()||!t.whenRevalidated||M.dataset.wfAccountState!=="ready")return;const a={page:d.getCurrentPage(),owner:oe(),until:Date.now()+4e3};X=a;let n=t.whenRevalidated(),i=0;function o(){X===a&&(Z(),J?.())}function r(){if(X===a){if(document.hidden||Date.now()>a.until||M.dataset.wfAccountState!=="ready"||d.getCurrentPage()!==a.page||oe()!==a.owner)return Z();if(D()?.isRevalidating?.()){const l=m==="accounting"&&i<2&&D()?.whenRevalidated?.();l&&l!==n?(n=l,i++,n.then(r,o)):setTimeout(r,40);return}Z(),J?.(),b(a.page)&&!document.querySelector("dialog[open],.modal-ov.open")&&e()}}n.then(r,o)}function Oe(e,t){return Z(),!t||!D()?.isRevalidating?.()||!Y.directory(e)||!/^[a-z][a-z-]*$/.test(e)||/^(add-|create-|payment-management$|chat$)/.test(e)?!1:(fe(()=>{b(e)&&d.showPage(e)}),!0)}function ut(e){if(!e.isConnected)return;if(te.contains(e)&&e.matches(".mk-alert")){const r=e.dataset.alert,l=F;fe(()=>{F===l&&["late","dueNow"].includes(r)&&ge(r)});return}if(!B.contains(e))return;const{mkCategory:t,tab:a,mkRoute:n}=e.dataset;if(n){Oe(n,!0);return}if(!t&&!a)return;const i=x,o=F;fe(()=>{if(F!==o||t&&x!==i&&(B.querySelector('.mk-tabs [data-tab="'+i+'"]')?.click(),x!==i))return;const r=Array.from(B.querySelectorAll(t?".mk-category":".mk-tabs [data-tab]")).find(l=>t?l.dataset.mkCategory===t:l.dataset.tab===a);r?.getClientRects().length&&r.click()})}const me=(e,t)=>{const a=String(t);e.getAttribute("aria-pressed")!==a&&e.setAttribute("aria-pressed",a)},W=(e,t,a="mk-action",n)=>{const i=s("button",a);return i.type="button",n&&i.append(_(n)),i.append(s("span","",e)),i.addEventListener("click",()=>{q()?t(i):D()?.isRevalidating?.()&&ut(i)}),i},O=e=>e==="wfShowroomCardsNav"?b("products")&&E("products.print"):e==="wfAccountStatementNav"?E("payments.view"):b(e);function he(e,t){const a=W(j(e),n=>{O(e)&&(e==="wfShowroomCardsNav"?d.WFProductLabels.open(void 0,n):e==="wfAccountStatementNav"?d.wfOpenStatement():d.showPage(e))},t,e);return a.dataset.mkRoute=e,a}function pt(e){const t=s("a","mk-switch"),a=s("img");a.src="/"+e+"/icon-192.png",a.alt="",t.href=Y.href(e),t.dataset.mkApp=e;const n=Y.name(e);return t.append(a,s("strong","",n)),m!==e&&!/\bMarkBusiness\//.test(navigator.userAgent)&&(t.target="_blank",t.rel="noopener"),t}function Se(e=""){const t=s("section","mk-panel "+e);return t.dataset.markMotion="card",t}function ft(e){const t=s("div","mk-tools");for(const a of e)O(a)&&t.append(he(a));return t}const ze=["الموظفون الموظفين الموظفات العمال العاملين الرواتب والرواتب الراتب والحضور وحضور الدوام الغياب الأجور","staff employee employees payroll salary salaries attendance wages","personel çalışanlar calisanlar bordro maaşlar ücretler mesai puantaj devam","équipe employés salariés personnel paie salaires présence pointage","кадры сотрудники сотрудников работники персонал зарплата зарплаты посещаемость явка"].join(" ");function mt(e,t){const a=s("div","mk-tools mk-shortcuts"),n=s("div","mk-tool-search"),i=s("div","mk-categories"),o=Ne("tools-"+x),r=[],l=[],p=Me(Fe()),f=g=>g.toLocaleLowerCase(M.lang||"en").normalize("NFD").replace(/[\u0300-\u036f\u0640\u064b-\u065f]/g,"").replace(/ى/g,"ي").replace(/ة/g,"ه").trim();function y(g,u,C,k,w){const T=he(g),N=k.includes("payroll")&&g!=="payroll"?"":c(...C),V=f([N,c(...w),j(g),g==="payroll"?ze:""].join(" "));r.push({action:T,key:u,words:V}),a.append(T)}const v=Ee(c("ابحث في الاختصارات","Find a shortcut","Kısayol ara","Chercher un raccourci","Найти действие"),h),P=W("×",()=>{v.value="",h(),v.focus({preventScroll:!0})},"mk-clear");P.setAttribute("aria-label",c("مسح البحث","Clear search","Aramayı temizle","Effacer la recherche","Очистить поиск")),i.setAttribute("role","group"),i.setAttribute("aria-label",c("فئات الاختصارات","Shortcut groups","Kısayol grupları","Groupes de raccourcis","Группы действий"));for(const[g,u,C]of t){const k=u.filter(O);if(!k.length)continue;const w=u[0],T=c(...g),N=W(c(...C),()=>{if(o.category===w&&!v.value)return;const V=m==="accounting"?Math.sign(l.findIndex(G=>G.key===w)-l.findIndex(G=>G.key===o.category)):0;o.category=w,v.value="",h(),d.WFNavigationMotion?.reveal?.(a,V)},"mk-category");N.title=T,N.setAttribute("aria-label",T),N.dataset.mkCategory=w,l.push({key:w,choice:N}),i.append(N);for(const V of k)y(V,w,g,u,C)}if(!r.length)return;if(F==="accounting"&&r.length>4){const g=new Set(r.map(u=>u.action.dataset.mkRoute));for(const[u,C,k]of t===qe?xe:qe)for(const w of C)g.has(w)||!O(w)||(y(w,null,u,C,k),g.add(w))}l.some(g=>g.key===o.category)||(o.category=l[0].key);function h(){o.query=v.value;const g=f(o.query),u=g.split(/\s+/);for(const{key:k,choice:w}of l)me(w,!g&&k===o.category);let C=0;for(const{action:k,key:w,words:T}of r){const N=(g?!u.every(V=>T.includes(V)):w!==o.category)||k.dataset.mkRoute==="payroll"&&!O("payroll");k.hidden!==N&&(k.hidden=N),N||C++}a.dataset.count=String(C),a.hidden=!C,P.hidden=!v.value,p.hidden=C>0}v.value=o.query,v.addEventListener("keydown",g=>{if(!(g.isComposing||g.repeat)){if(g.key==="Escape"&&v.value){g.preventDefault(),g.stopPropagation(),P.click();return}g.key==="Enter"&&f(v.value)&&a.dataset.count==="1"&&(g.preventDefault(),r.find(u=>!u.action.hidden).action.click())}}),r.length>4?(n.append(_("global-search"),v,P),e.append(n)):v.value="",l.length>1&&e.append(i),p.setAttribute("role","status"),e.append(a,p),h()}function ge(e){const t=B.querySelector(".mk-queue");if(!t||!q()||!b("invoices")||!E("reports.view"))return!1;const a=t.querySelector('[data-mk-mode="'+e+'"]');if(!a||["receipts","credits","dueNow"].includes(e)&&!E("payments.view"))return!1;if(t.hasAttribute("data-mk-folded"))t.querySelector(".mk-fold")?.click();t.querySelector(".mk-find").value="",a.click();const n=t.querySelector("h2");return n.tabIndex=-1,n.focus({preventScroll:!0}),n.scrollIntoView({block:"start",behavior:"instant"}),d.WFNavigationMotion?.reveal?.(t.querySelector(".mk-list")),m==="accounting"&&highlightCollection(t),!0}function ht(e,t){const a=s("div","mk-kpis"),n=Ge===H?le:[],i=[],o=(l,p,f,y,v,P)=>{const h=t&&f==="reports"?"invoices":f,g=W(l,()=>{!q()||!b(h)||!E("reports.view")||F&&P&&ge(P)||d.showPage(h)},"mk-metric",y||f);g.disabled=!b(h);const u=s("bdi","",p),C=n[i.length];if(m==="accounting"&&typeof p=="string"){p.length>=12&&u.classList.add("mk-wide-value");const k=p.match(/\u00a0([^\d\s]+)$/u);if(k){const w=s("bdi","mk-unit",k[1]);w.dir="ltr",u.replaceChildren(p.slice(0,k.index)+" ",w)}}if(F&&!e.review&&Number.isFinite(C)&&Number.isFinite(v)&&C!==v){const k=v>C;u.dataset.direction=k?"up":"down";const w=c(k?"ارتفع":"انخفض",k?"Increased":"Decreased",k?"Arttı":"Azaldı",k?"En hausse":"En baisse",k?"Рост":"Снижение");u.title=w,u.setAttribute("aria-label",w+" "+p)}i.push(e.review?null:v),g.append(u),a.append(g)};e.review&&a.append(s("div","mk-warning",c("تحتاج بعض السجلات إلى مراجعة قبل تأكيد الإجماليات.","Check incomplete records before using totals.","Eksik kayıtları inceleyin.","Vérifiez les données incomplètes.","Проверьте неполные записи.")));const r=l=>e.review?"—":Q(l);return o(c("صافي مبيعات اليوم","Net sales today","Bugünkü net satış","Ventes du jour","Продажи за день"),r(e.sales),"reports",null,e.sales),t?(b("invoices")&&o(c("بانتظار التسليم","To deliver","Teslim bekliyor","À livrer","К доставке"),e.deliveries.length,"invoices","purchase-followup",void 0,"deliveries"),b("companies")&&o(j("companies"),S.companies.length,"companies"),b("products")&&o(j("products"),S.products.length,"products")):(o(c("مقبوضات اليوم","Receipts today","Bugünkü tahsilat","Encaissements du jour","Платежи за день"),r(e.received),"reports","receipts-today",e.received,"receipts"),o(c("مستحق لنا","Receivables","Alacaklar","Créances","Дебиторская задолженность"),r(e.due),"reports","invoices",e.due,"open"),o(c("لصالح العملاء","Customer credits","Müşteri kredileri","Avoirs clients","В пользу клиентов"),r(e.credit),"reports","customer-credit",e.credit,"credits")),F&&(Ge=H,le=i),a}function Ae(e,t,a){const n=s("div","mk-line");n.append(s("h2","",t)),a&&O(a)&&n.append(he(a,"mk-small")),e.append(n)}const ce=new WeakMap,Pe=new WeakSet;function Ve(){const e=d.WFCloud?.getSnapshot?.()||{},t=e.currentAccount;return JSON.stringify([ye,re,F,x,e.workspaceId,e.userId,e.authenticated,e.authGeneration,e.revision,e.sessionVersion,e.offlineVerified,e.allowedApps,e.status,t?.id,t?.status,t?.role,t?.updatedAt,t?.sessionVersion,t?.permissions,t?.allowedApps])}function je(){const e=document.activeElement;return!ce.has(e)||!q()||oe()!==ye||$!==d.getCurrentPage()||ce.get(e)!==Ve()?!1:(Pe.add(e),!0)}function He(e){const t=e.currentTarget;!ce.delete(t)||!Pe.delete(t)||setTimeout(()=>{if(t.isConnected){if(ce.has(t)){Pe.add(t);return}ie()}},0)}function Ee(e,t){const a=s("input","mk-find");return a.type="search",a.placeholder=e,a.setAttribute("aria-label",e),a.autocomplete="off",a.dir="auto",a.addEventListener("compositionstart",()=>ce.set(a,Ve())),a.addEventListener("compositionend",He),a.addEventListener("blur",He),a.addEventListener("input",()=>{a.isConnected&&t()}),a}function Ke(e,t,a){const n=[];for(let i=0;i<e.length;i++){const o=e[i];if(!(o==null||!a(o))&&(n.push(o),n.length>t))break}return n}const Me=e=>s("p","mk-empty",e),Fe=()=>c("لا توجد نتائج مطابقة","No matches","Sonuç yok","Aucun résultat","Нет результатов");let ye="",re=0,ve=new Map,le=[],Ge="";function Ne(e,t){return e=F+":"+e,ve.has(e)||ve.set(e,{query:"",index:0,limit:t}),ve.get(e)}function gt(e){if(e.length<5)return;let t=1/0,a=0;for(const n of e)t=Math.min(t,n.delay),a=Math.max(a,n.delay);if(!(a-t<3)){for(let n=0;n<8;n++){const i=(t+a)/2;let o=0,r=0,l=0;for(const p of e)p.delay>i?(r+=p.delay,l++):o+=p.delay;if(!l||l===e.length)return;if(t=o/(e.length-l),a=r/l,Math.abs((t+a)/2-i)<.01)break}if(a-t>=3)for(const n of e)n.priority=n.delay>(t+a)/2}}function yt(e){const t=_(e?"order-late":"payment-due");return t.classList.add("mk-signal"),t.firstElementChild?.classList.add("mk-accent"),t}function vt(e){const t=d.WOWStatementCore,a=e.deliveries.filter(o=>o.delivery&&o.delivery<H).map(o=>({...o,delay:t.days(o.delivery,H)})),n=[];if(a.length&&n.push({key:"late",label:c("طلبيات متأخرة","Late orders","Geciken siparişler","Commandes en retard","Просроченные заказы"),value:String(a.length),rows:a}),E("payments.view")){let o=0,r=!1;const l=[];for(const p of e.open){const f=p.deadline;if(!f||f>H)continue;const y=t.cents(p.balance),v=p.onAccount||p.uncertain||!Number.isSafeInteger(y)||y<=0;v?r=!0:o+=y,l.push({...p,deadline:f,delay:p.overdue,blocked:v})}l.length&&n.push({key:"dueNow",label:c("مبالغ مستحقة","Payments due","Vadesi gelenler","Sommes dues","К оплате"),value:r||!Number.isSafeInteger(o)?c("راجع الكشف","Review statement","Ekstreyi incele","Vérifier le relevé","Сверить выписку"):Q(o/100),rows:l})}if(!n.length)return n;const i=s("div","mk-attention");i.setAttribute("role","region"),i.setAttribute("aria-label",c("تحتاج متابعتك","Needs attention","Takip gerekiyor","À suivre","Требуют внимания"));for(const{key:o,label:r,value:l,rows:p}of n){gt(p),e[o]=p;const f=W(r,()=>{i.isConnected&&q()&&b("invoices")&&E("reports.view")&&(o!=="dueNow"||E("payments.view"))&&ge(o)},"mk-alert");f.prepend(yt(o==="late")),f.setAttribute("aria-label",r+" · "+l),f.dataset.alert=o,f.setAttribute("aria-controls","mkFollowUp"),f.append(s("bdi","",l)),i.append(f)}return (R.querySelector("#mkCashBalances")||R.querySelector(".mk-banner")).after(i),n}function maturityBadge(text,late){
  const badge=s("small",late?"mk-late mk-overdue":"mk-late",text);
  if(m==="accounting")badge.prepend(_(late?"order-late":"payment-due"));
  return badge;
}
function kt(e,t,a=[]){const n=Se("mk-queue");Ae(n,t?c("طلبات التسليم","Deliveries","Teslimatlar","Livraisons","Доставка"):c("متابعة التحصيل","Collections","Tahsilatlar","Recouvrement","Сбор платежей"),"invoices");const i=n.querySelector("h2"),o=i.textContent,r=t?["deliveries","rows"]:["open","rows"],l=[t?c("لم تُسلّم","Pending","Bekleyen","En attente","В ожидании"):c("ذمم مفتوحة","Outstanding","Açık","Impayées","К оплате"),c("الكل","All","Tümü","Toutes","Все")];if(!t&&e.receipts&&e.credits&&(r.push("receipts","credits"),l[1]=c("كل الفواتير","All invoices","Tüm faturalar","Toutes les factures","Все счета"),l.push(c("مقبوضات اليوم","Receipts today","Bugünkü tahsilat","Encaissements du jour","Платежи за день"),c("لصالح العملاء","Customer credits","Müşteri kredileri","Avoirs clients","В пользу клиентов"))),a.length){n.id="mkFollowUp";for(const{key:u,label:C}of a)r.push(u),l.push(C)}const p=s("div","mk-filters"),f=s("div","mk-list"),pageLimit=m==="accounting"?2:6,y=Ne(t?"delivery":"collections",pageLimit);y.mode&&(y.index=r.indexOf(y.mode)),(y.index<0||y.index>=r.length)&&Object.assign(y,{index:0,limit:pageLimit,query:""});let{index:v,limit:P}=y;const h=Ee("",()=>{P=6,g()});h.value=y.query;function g(){Object.assign(y,{index:v,mode:r[v],limit:P,query:h.value});const u=r[v],C=u==="receipts"||u==="credits",k=a.find(A=>A.key===u)?.label||o;d.WFNavigationMotion?.turnCaption?d.WFNavigationMotion.turnCaption(i,k):i.textContent=k;const w=u==="late"||u!=="dueNow"&&t;if((C||u==="dueNow")&&(!b("invoices")||!E("reports.view")||!E("payments.view"))){f.replaceChildren();return}const T=u==="credits"?c("اسم العميل","Customer name","Müşteri adı","Nom du client","Имя клиента"):c("اسم العميل أو رقم الفاتورة","Customer or invoice number","Müşteri veya fatura no.","Client ou numéro de facture","Клиент или счёт");h.placeholder!==T&&(h.placeholder=T,h.setAttribute("aria-label",T));const N=h.value.trim().toLowerCase(),V=N&&d.WOWBusinessFilter?.("inv",N),G=N?Ke(e[u],P,A=>V?V({companyName:A.client||"",invNo:A.number||"",companyType:A.companyType}):((A.client||"")+" "+(A.number||"")).toLowerCase().includes(N)):e[u];for(const[A,I]of[...p.children].entries())me(I,A===v);f.replaceChildren(),G.length||f.append(Me(N?Fe():u==="receipts"?c("لا توجد مقبوضات اليوم","No receipts today","Bugün tahsilat yok","Aucun encaissement aujourd’hui","Сегодня платежей нет"):u==="credits"?c("لا توجد أرصدة لصالح العملاء","No customer credits","Müşteri alacağı yok","Aucun avoir client","Нет кредитовых остатков"):v?c("لا توجد فواتير مسجّلة","No invoices yet","Fatura yok","Aucune facture","Нет счетов"):t?c("لا توجد طلبات بانتظار التسليم","No pending deliveries","Bekleyen teslimat yok","Aucune livraison en attente","Нет ожидающих доставок"):c("لا توجد فواتير بمبالغ متبقية","No outstanding invoices","Açık fatura yok","Aucune facture impayée","Нет неоплаченных счетов")));for(const A of G.slice(0,P)){const I=s("div","mk-entry"),K=s("div","mk-details");if(C){K.append(s("bdi","",A.client||"—"));const ct=[d.wfCategoryLabel?.(A.companyType),A.number,A.day].filter(Boolean).join(" · ");ct&&K.append(s("small","",ct));const It=W(j("wfAccountStatementNav"),()=>{b("invoices")&&E("reports.view")&&E("payments.view")&&d.wfOpenStatement(A.customerId)},"mk-small");I.append(K,s("bdi","mk-amount",Q(A.total)),It),f.append(I);continue}const be=!w&&(A.uncertain||A.onAccount||A.blocked),Tt=w?A.total:A.balance,Rt=w?A.delivery||A.day:A.deadline||A.day;K.append(s("bdi","",A.client||"—"),s("small","",[d.wfCategoryLabel?.(A.companyType),A.number,Rt||"—"].filter(Boolean).join(" · "))),be&&K.append(s("small","mk-review",A.uncertain?c("راجع السجلات قبل التحصيل","Review records before collection","Tahsilattan önce kayıtları inceleyin","Vérifiez les écritures avant encaissement","Проверьте операции до оплаты"):c("للعميل رصيد يُخصم من المستحق، راجع الكشف أولًا","Customer credit · Check the statement first","Müşteri alacağı · Önce ekstreyi inceleyin","Crédit client · Consultez le relevé","У клиента есть кредит · Проверьте выписку"))),A.priority&&K.append(s("small","mk-priority",c("الأكثر تأخّرًا","Longest delays","En uzun gecikmeler","Retards les plus longs","Самые долгие задержки"))),u==="dueNow"&&!A.overdue&&K.append(maturityBadge(c("مستحق اليوم","Due today","Bugün vadeli","Échéance aujourd’hui","Срок сегодня"),false)),(u==="late"||!w&&!be&&A.overdue)&&K.append(maturityBadge(c("أيام التأخر","Days overdue","Gecikme günü","Jours de retard","Дней просрочки")+" "+(A.delay??A.overdue),true));const pe=s("div","mk-actions");E("payments.view")&&!w&&pe.append(W(j("wfAccountStatementNav"),()=>{E("payments.view")&&d.wfOpenStatement(A.customerId)},"mk-small")),E("payments.view")&&!w&&!be&&pe.append(W(c("الدفعات","Payments","Ödeme","Paiements","Платежи"),()=>{E("payments.view")&&d.openPaymentMgmt(A.id)},"mk-small mk-primary")),b("invoices")&&(!pe.childElementCount||w)&&pe.append(W(c("معاينة","Preview","Önizle","Aperçu","Обзор"),()=>d.previewSaved(A.id),"mk-small")),I.append(K,s("bdi","mk-amount",A.uncertain||be?"—":Q(Tt)),pe),f.append(I)}pageActions(f,G.length,P,pageLimit,value=>{P=value;g()})}return r.forEach((u,C)=>{const k=W(l[C]+"  "+e[u].length,()=>{!b("invoices")||!E("reports.view")||["credits","receipts","dueNow"].includes(u)&&!E("payments.view")||(v=C,P=u==="late"||u==="dueNow"?6:pageLimit,g(),m==="accounting"&&d.WFNavigationMotion?.reveal?.(f))},"mk-small");k.dataset.mkMode=u;
if(m==='accounting'){
  const count=s('bdi','mk-mode-count',String(e[u].length));
  k.firstElementChild.textContent=l[C]+' ';k.append(count);
}
p.append(k)}),n.append(p,h,f),g(),n}function pageActions(list,length,limit,initial,apply){
  const compact=m==='accounting';
  function update(next){
    if(!list.isConnected)return;
    const focus=list.contains(document.activeElement);
    apply(next);
    if(!compact)return;
    const target=next>limit?list.children[limit]:list.querySelector(':scope > button.mk-small')||list.firstElementChild;
    if(target&&focus){
      if(target.tagName!=='BUTTON')target.tabIndex=-1;
      target.focus({preventScroll:true});
      if(next>limit)target.scrollIntoView({block:"nearest",behavior:"instant"});
      if(next<limit)list.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    if(target)d.WFNavigationMotion?.reveal?.(target);
  }
  if(compact)list.classList.toggle("mk-expanded",limit>initial&&length>initial);
  if(length>limit)list.append(Ue(()=>update(limit+12)));
  if(compact&&limit>initial&&length>initial){
    const less=W(c('عرض أقل','Show less','Daha az','Voir moins','Свернуть'),()=>update(initial),'mk-small mk-less');
    list.append(less);
  }
}
function Ue(e){return W(c("عرض المزيد","Show more","Daha fazla","Voir plus","Ещё"),e,"mk-small")}function Ye(e){const t=Se("mk-stock"),a=!e&&E("costs.view");Ae(t,c("منتجات المعمل","Factory products","Fabrika ürünleri","Produits de l’usine","Продукция фабрики"),e?"products":"add-product");const n=s("div","mk-filters"),i=s("div","mk-list"),pageLimit=m==="accounting"?2:5,o=Ne(e?"prices":"cost",pageLimit);let{index:r,limit:l}=o;const p=P=>d.WFCostCore.savedUnitCost(P.costing),f=e?["A","B","C"]:[c("الكل","All","Tümü","Tous","Все"),c("بلا تكلفة","Cost missing","Maliyet eksik","Coût manquant","Нет затрат")],y=Ee(c("ابحث بالموديل أو الباركود","Model or barcode","Model veya barkod","Modèle ou code-barres","Модель или штрихкод"),()=>{l=pageLimit,v()});y.value=o.query;function v(){Object.assign(o,{index:r,limit:l,query:y.value});const P=y.value.trim().toLowerCase(),h=P&&d.WOWBusinessFilter?.("pr",P),g=!P&&(!a||!r)?S.products:Ke(S.products,l,u=>(!P||(h?h(u):[u.name,u.model,u.code,u.barcode,u.sku,u.color].join(" ").toLowerCase().includes(P)))&&(!a||!r||p(u)==null));for(const[u,C]of[...n.children].entries())me(C,u===r);i.replaceChildren(),g.length||i.append(Me(S.products.length?Fe():m?c("تظهر المنتجات هنا بعد تسجيلها في المعمل.","Products appear here once added at the factory.","Fabrikada kaydedilen ürünler burada görünür.","Les produits enregistrés en usine apparaissent ici.","Здесь появятся товары, добавленные на фабрике."):c("عند تسجيل أول منتج في مارك، سيظهر هنا.","Products saved in Mark appear here.","Mark ürünleri burada görünür.","Les produits de Mark apparaissent ici.","Здесь появятся товары Mark.")));for(const u of g.slice(0,l)){const C=s("div","mk-entry"),k=s("div","mk-details"),w=s("div","mk-actions"),T=s("img","mk-product");T.alt="",T.loading="lazy";const N=typeof wfImageSource=="function"?wfImageSource(u.image):"";N&&/^(data:image\/|blob:|\/[^/])/.test(N)?(T.src=N,C.append(T)):C.append(_("products")),k.append(s("bdi","",u.name||"—"));const V=[u.code||u.barcode,u.color,typeof u.dimensions=="string"?u.dimensions:""].filter(Boolean);V.length&&k.append(s("small","",V.join(" · ")));const G=Number(getTierPrice(u,e?f[r]:"A")),A=e&&d.WFCartPage?.fallbackLabel?.(u,f[r]);if(A&&k.append(s("small","mk-fallback",A)),a){const I=p(u);if(k.append(s("small","",c("التكلفة","Cost","Maliyet","Coût","Затраты")+"  "+Q(I))),I!=null&&G>0){const K=d.WFCostCore.comparePrice(I,G).profitUSD;k.append(s("small",K<0?"mk-late":"",c("فرق البيع A","A spread","A farkı","Écart A","Разница A")+"  "+Q(K)))}w.append(W(j("product-costs"),()=>{E("costs.view")&&d.WFCosting.open(u.id)},"mk-small"))}e&&O("wfShowroomCardsNav")&&w.append(W(j("wfShowroomCardsNav"),I=>{O("wfShowroomCardsNav")&&d.WFProductLabels.open(u.id,I)},"mk-small")),e&&b("cart")&&w.append(W(c("أضف للسلة","Add to cart","Sepete ekle","Au panier","В корзину"),()=>{if(!b("cart")||!S.products.includes(u))return;const I=f[r];d.qblAddToInvoice({currentProduct:u,selectedTier:I,pendingQty:1})},"mk-small mk-primary")),C.append(k,s("bdi","mk-amount",Q(G)),w),i.append(C)}pageActions(i,g.length,l,pageLimit,value=>{l=value;v()})}return(a||e)&&f.forEach((P,h)=>n.append(W(e?c("سعر","Price","Fiyat","Prix","Цена")+" "+P:P,()=>{r=h,l=pageLimit,v(),m==="accounting"&&d.WFNavigationMotion?.reveal?.(i)},"mk-small"))),t.append(n,y,i),v(),t}const Je=[["الشراء والمتابعة","Purchasing","Satın alma","Achats et suivi","Закупки"],["purchase-planner","purchase-followup"],["الشراء","Purchases","Alım","Achats","Закупки"]],bt=[[["العملاء والمبيعات","Customers and sales","Müşteriler ve satış","Clients et ventes","Клиенты и продажи"],["select-client-type","companies","products","quick-barcode","cart","select-invoice-type"],["المبيعات","Sales","Satış","Ventes","Продажи"]],[["الطلبات والتسليم","Orders and delivery","Sipariş ve teslimat","Commandes et livraison","Заказы и доставка"],["invoices","gallery-orders","package-labels","invoice-archive"],["الطلبات","Orders","Sipariş","Commandes","Заказы"]],[["العرض والطباعة","Display and print","Vitrin ve baskı","Présentation et impression","Витрина и печать"],["gallery","wfShowroomCardsNav","print-history"],["العرض","Display","Vitrin","Vitrine","Витрина"]]],qe=[[["حسابات العملاء","Customer accounts","Müşteri hesapları","Comptes clients","Расчёты с клиентами"],["companies","wfAccountStatementNav","invoices","invoice-archive"],["العملاء","Clients","Müşteri","Clients","Клиенты"]],[["المالية والرواتب","Finance and payroll","Finans ve bordro","Finances et paie","Финансы и зарплата"],["cashboxes","finance","exchange","payroll","reports"],["المالية","Finance","Finans","Finances","Финансы"]],Je],xe=[[["المنتجات والتكاليف","Products and costs","Ürün ve maliyet","Produits et coûts","Продукция и затраты"],["add-product","products","material-library","product-costs","cost-analysis"],["المنتجات","Products","Ürünler","Produits","Товары"]],Je,[["الإنتاج والمراجعة","Production and review","Üretim ve kontrol","Production et contrôle","Производство и контроль"],["manufacturing","workflows","review-center"],["الإنتاج","Work","Üretim","Atelier","Цех"]]],Le=xe.flatMap(([,e])=>e),Ct=["cashboxes","wfAccountStatementNav","companies","invoices","reports","exchange","payroll","finance","invoice-archive"],B=s("section","mk-work"),ee=s("section","mk-work"),U=s("div","mk-board"),R=s("div","mk-work mk-identity"),te=s("div","mk-brief");U.id="mkWork",ee.id="mkFinance",te.append(R),U.append(te,B);function $e(){const e=L("wfHomeLayout"),t=d.WFHomeLayout?.element("welcome");if(m==="accounting"&&t&&e&&t.parentElement===e&&!e.hidden){U.toggleAttribute("data-wow-brief-off",t.hidden);e.insertBefore(U,t);te.append(t);return}U.toggleAttribute("data-wow-brief-off",m==="accounting"&&!!t?.hidden);t&&(m!=="accounting"&&(t.hidden=!1,t.inert=!1,t.classList.remove("dashboard-off")),t.parentElement!==te&&te.insertBefore(t,m?null:R));const a=e&&!e.hidden?e:L("page-dashboard");a.firstElementChild!==U&&a.prepend(U)}function wt(e,t){const a=e.querySelector(".wf-greeting-faces");if(!a)return;const n=s("div","mk-brief-surface");if(m==="showroom"||m==="accounting"){n.id="mkBriefCard",e.prepend(n),n.append(a,t.parentElement),n.addEventListener("click",i=>{(i.target===n||i.target===t.parentElement)&&i.stopPropagation()});return}d.ResizeObserver&&St(e,t,a,n)}function St(e,t,a,n){const i=L("page-dashboard"),o=s("div","mk-brief-rail"),r=s("div","mk-brief-stop");n.classList.add("mk-brief-pin"),n.id="mkBriefPin",e.prepend(o),o.append(r),r.append(n),n.append(a,t.parentElement),r.addEventListener("click",p=>{(p.target===r||p.target===n||p.target===t.parentElement)&&p.stopPropagation()}),i.addEventListener("focusin",p=>{const f=p.target;if(!f.matches(":focus-visible")||e===f||o.contains(f)||!document.documentElement.classList.contains("wf-dashboard-scrolled"))return;const y=f.getBoundingClientRect(),v=n.getBoundingClientRect();y.left<v.right&&y.right>v.left&&y.top<v.bottom+10&&d.scrollBy({top:Math.floor(y.top-v.bottom-10),behavior:"instant"})});const l=new ResizeObserver(p=>{for(const{target:f,contentRect:y,borderBoxSize:v}of p)y.height&&(f===n?i.style.setProperty("--mk-brief-height",y.height+"px"):o.style.blockSize=(v?.[0]?.blockSize||y.height)+"px")});l.observe(i,{box:"border-box"}),l.observe(n)}function At(e){const t={greetingCard:"daily-tasks",tipCardStandalone:"smart-studio",wfGreetingWeather:"weather-day",wfGreetingLogo:"gallery",wfGreetingRobot:"reports",wfPrayer:"prayer-times"};function a(){for(const n of e.querySelectorAll(".wf-smart-page:empty")){const i=t[n.getAttribute("aria-controls")];i&&n.append(_(i))}}a(),new MutationObserver(a).observe(e,{childList:!0})}function Pt(){const e=te.querySelector(".wf-greeting-flip"),t=e?.querySelector(".wf-smart-playback");if(!t||!d.WFSmartCardSettings)return;const a="wow."+(m||"mark")+".autoplay.v1";let n=!0,i=!1,o=d.WFSmartCardSettings.current();try{n=localStorage.getItem(a)!=="paused"}catch{}const r=s("span","mk-play-label");r.setAttribute("aria-hidden","true"),t.append(r);function l(){r.textContent=t.dataset.autoplay==="true"?c("إيقاف","Pause","Duraklat","Pause","Пауза"):c("تشغيل","Play","Başlat","Lecture","Пуск")}function p(){const h={...o,autoplay:n&&!U.classList.contains("mk-working"),autoplayExplicit:i};d.dispatchEvent(new CustomEvent("wf-smart-card-change",{detail:{prefs:h,resetFace:!1,wowPlayback:!0}})),l()}const f=d.matchMedia("(prefers-reduced-motion: reduce)"),y=()=>f.matches||M.dataset.wfMotion==="reduced";function v(){i&&!y()&&(i=!1,p())}f.addEventListener("change",v),new MutationObserver(v).observe(M,{attributes:!0,attributeFilter:["data-wf-motion"]}),new MutationObserver(l).observe(t,{attributes:!0,attributeFilter:["data-autoplay","aria-label"]}),d.addEventListener("wf-smart-card-change",h=>{h.detail?.wowPlayback||!h.detail?.prefs||(o=h.detail.prefs,p())});function P(h){h.stopImmediatePropagation(),h.currentTarget.focus({preventScroll:!0}),n=t.dataset.autoplay!=="true",i=n&&y();try{localStorage.setItem(a,n?"playing":"paused")}catch{}p()}Ze=p,t.addEventListener("click",P,!0),p(),At(t.parentElement),wt(e,t)}let De=!1,se,$="",x="daily",H="",de=!1;const z=d.WFAndroidEdition?.management===!0,We=z?"wf.management.tone.v1":m==="showroom"?"wf.showroom.tone.v1":"wf.accounting.tone.v1",ke=z||m==="accounting"?"management":m==="showroom"?"ocean":"cad",Qe={cad:m||z?["أزرق فولاذي","Steel blue","Çelik mavisi","Bleu acier","Стальной синий"]:["أزرق كاد","CAD blue","CAD mavisi","Bleu CAO","Синий CAD"],teal:["فيروزي","Teal","Turkuaz","Turquoise","Бирюза"],management:["نحاسي الإدارة","Management","Yönetim","Gestion","Управление"],ocean:["محيطي","Ocean","Okyanus","Océan","Океан"],cobalt:["كوبالت","Cobalt","Kobalt","Cobalt","Кобальт"],forest:["أخضر غابي","Forest","Orman","Forêt","Лесной"]},_e=m||z?Object.keys(Qe):["cad","teal"];function Be(e){const t=_e.includes(e)?e:ke;z?M.dataset.ownerTone=t:m==="showroom"&&t===ke?delete M.dataset.mkTone:M.dataset.mkTone=t;const a=m&&document.querySelector('meta[name="theme-color"]');a&&(a.content=M.dataset.theme==="dark"?"#112532":getComputedStyle(M).getPropertyValue("--mk-fill").trim()||(m==="showroom"?"#427b94":"#4e5f6f")),document.querySelectorAll(".mk-palette input").forEach(n=>{n.checked=n.value===t})}function Et(e){const t=s("div","mk-palette");t.dataset.place=e;const a=z?c("لون الإدارة","Management color","Yönetim rengi","Couleur de gestion","Цвет управления"):m==="showroom"?c("لون الصالة","Showroom color","Mağaza rengi","Couleur du showroom","Цвет салона"):c("لون المحاسبة","Accounting color","Muhasebe rengi","Couleur des comptes","Цвет бухгалтерии");t.setAttribute("role","radiogroup"),t.setAttribute("aria-label",a);const n=s("strong","",a);if(t.append(n),e==="appearance"){const i=s("button","mk-reset-tone",c("الافتراضي","Default","Varsayılan","Par défaut","По умолчанию"));i.type="button",i.addEventListener("click",()=>{const o=t.querySelector('input[value="'+ke+'"]');o.click(),o.focus({preventScroll:!0})}),n.append(i)}for(const i of _e){const o=c(...Qe[i]),r=s("label"),l=s("input"),p=s("span","mk-dot");l.type="radio",l.name="mk-tone-"+e,l.value=i,l.checked=((z?M.dataset.ownerTone:M.dataset.mkTone)||ke)===i,l.addEventListener("change",()=>{if(l.checked){Be(i);try{localStorage.setItem(We,i)}catch{}}}),p.setAttribute("aria-hidden","true"),r.append(l,p,s("span","",o)),t.append(r)}return t}const Xe="wow."+m+".home.v2";let ue="",ne="",Ze=()=>{};if(m&&m!=="accounting")try{ue=localStorage.getItem(Xe)||""}catch{}const Mt=()=>ue==="work"||m!=="accounting"&&ue!=="brief"&&(b("companies")&&S.companies.length||b("products")&&S.products.length||b("invoices")&&S.invoices.length);function et(){if(!m)return;const e=!!Mt(),t=U.classList.contains("mk-working")!==e;U.classList.toggle("mk-working",e);const a=L("mkBriefCard");a&&(a.inert=e);const n=U.querySelector(".mk-view");if(n){n.setAttribute("aria-expanded",String(!e)),n.firstElementChild.replaceWith(_(e?"brief-view":"focus-view"));const i=m==="accounting"?c("إظهار الموجز","Show brief","Özeti göster","Voir le résumé","Обзор"):c("الموجز","Brief","Özet","Aperçu","Обзор"),o=m==="accounting"?c("إخفاء الموجز","Hide brief","Özeti gizle","Masquer le résumé","Скрыть обзор"):c("تركيز","Focus","Odak","Focus","Фокус"),r=n.lastElementChild;r.textContent=e?i:o,r.dataset.other=e?o:i,n.setAttribute("aria-label",r.textContent)}t&&Ze()}function Ft(e,t){if(!m)return;const a=s("div","mk-next"),n=re,i=(o,r,l,p,f)=>{if(!b(o)||a.childElementCount>=2)return;const y=W(l,()=>{!y.isConnected||re!==n||!q()||!b(o)||d.getCurrentPage()!=="dashboard"||(r?d.WFBusinessFocus?.open(o,r):d.showPage(o))},"mk-next-action",f||o);y.dataset.mkNext=r||o,y.append(s("bdi","",String(p))),a.append(y)};if(t&&b("invoices")&&E("reports.view")){const o=t.deliveries.filter(r=>r.delivery===H).length;o&&i("invoices","today",c("تسليم اليوم","Due today","Bugün teslim","À livrer ce jour","Доставка сегодня"),o,"dispatch-today")}if(!e&&t&&!t.review&&t.credits?.length&&E("payments.view")&&i("companies","credit",c("أرصدة للعملاء","Client credits","Müşteri alacakları","Avoirs clients","Авансы клиентов"),t.credits.length,"customer-credit"),a.childElementCount<2&&b("products")){let o=0,r=0;for(const l of S.products)Number(getTierPrice(l,"A"))>0||o++,String(l.barcode??"").trim()||r++;o?i("products","noPrice",c("بلا سعر","No price","Fiyatsız","Sans prix","Без цены"),o,"price-missing"):r&&i("products","barcode",c("بلا باركود","No barcode","Barkodsuz","Sans code-barres","Без штрихкода"),r,"quick-barcode")}appendResume(a);if(a.childElementCount)R.append(a)}function tt(e,t){const a=e?"showroom":"accounting",n=s("div","mk-banner"),i=s("img"),o=s("div","mk-name"),r=s("div","mk-actions");i.src="/"+a+"/icon-192.png",i.alt="",o.append(s(t?"h2":"h1","",e?c("مبيع الصالة","Showroom sales","Mağaza satışları","Ventes en magasin","Продажи в салоне"):m==="accounting"&&!t?c("لوحة الأعمال","Overview","Genel bakış","Vue d’ensemble","Обзор"):c("المحاسبة وإدارة المعمل","Accounting & factory","Muhasebe ve üretim","Comptabilité et usine","Бухгалтерия и производство")));const p=(d.WFCloud?.getSnapshot?.()||{}).authenticated?c("حساب الشركة","Company account","Şirket hesabı","Compte société","Учётная запись компании"):D().isRemote()?c("نسخة الجهاز","Device copy","Cihaz kopyası","Copie locale","Копия на устройстве"):c("على هذا الجهاز","On this device","Bu cihazda","Sur cet appareil","На этом устройстве"),f=s("span"),y=s("time","",H);y.dateTime=H,y.dir="ltr",S.settings?.companyName&&f.append(s("bdi","",S.settings.companyName)),f.append(s("bdi","",p),y),o.append(f);const v=e?"select-invoice-type":"cashboxes",P=m==="accounting"&&!t&&!e&&x!=="factory"?["select-invoice-type","select-client-type","wfAccountStatementNav","cashboxes"].filter(O).slice(0,2):t?[v]:e?[v,"select-client-type"]:[x==="factory"?"manufacturing":"wfAccountStatementNav",v];for(const h of P)if(O(h)){const g=he(h,r.childElementCount?"mk-small":"mk-small mk-primary");if(m==="accounting"&&!t&&h==="select-invoice-type"){const u=c("إنشاء فاتورة","New invoice","Yeni fatura","Nouvelle facture","Новый счёт");g.lastElementChild.textContent=u;g.setAttribute("aria-label",u);
 const glyph=g.querySelector('.mk-glyph');
 if(glyph)glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="M5 3h10l4 4v14H5zM9 9h4m-1 4v5m-2.5-2.5h5"/></svg>';
}r.append(g)}if(!m&&t&&Y.available("accounting")&&r.append(pt("accounting")),!D().isRemote()&&location.hostname==="markrobot.wowfurniture.com.tr"){const h=s("a","mk-switch",c("دخول الشركة","Company login","Şirket girişi","Connexion","Вход"));h.href="/"+a+"/?wf-cloud=employee",r.append(h)}if(t)n.append(i,o,r);else{const h=s("div","mk-emblem");if(h.setAttribute("aria-hidden","true"),h.append(i),m){const g=W("",()=>{const before=m==="accounting"?n.getBoundingClientRect().top:0;const u=!U.classList.contains("mk-working");ue=u?"work":"brief";if(m==="accounting")persistFolds();else try{localStorage.setItem(Xe,ue)}catch{}et();d.WFNavigationMotion?.reveal?.(u?n:L("mkBriefCard"));
if(m==="accounting"){
  const host=n.getBoundingClientRect(),shift=host.top-before;
  if(Math.abs(shift)>1)d.scrollBy({top:shift,behavior:"instant"});
  return;
}
if(!d.scrollY)return;const C=n.getBoundingClientRect(),k=document.querySelector("nav.navbar")?.getBoundingClientRect().bottom||0,w=L("wowHomeDock")?.getBoundingClientRect().top||innerHeight;(C.top<k||C.bottom>w)&&d.scrollTo({top:0,behavior:"instant"})},"mk-view","brief-view");g.setAttribute("aria-controls","mkBriefCard"),n.append(o,g,r);
(function addReaderShortcut(actions){
  if(window.WFBusinessApp!=='accounting'||!window.WFAccountAccess?.canRoute('quick-barcode'))return;
  const b=document.createElement('button');
  b.id='wowQuickScan';b.type='button';b.dataset.markMotion='card';
  const label=({ar:'مسح باركود',en:'Scan barcode',tr:'Barkod tara',fr:'Scanner un code',ru:'Сканировать штрихкод'})[document.documentElement.lang]||'Scan barcode';
  b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML='<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M7 8v8m3-8v8m4-8v8m3-8v8"/></svg>';
  b.addEventListener('click',()=>{
    if(!b.isConnected||document.documentElement.dataset.wfAccountState!=='ready'||window.WFAccountAccess?.isRevalidating?.()||!window.WFAccountAccess?.canRoute('quick-barcode'))return;
    window.showPage('quick-barcode');
  });
  actions.append(b);
})(r);}else n.append(h,o,r)}return n}function nt(e,t){if(!e)return R.replaceChildren(...t?[t]:[]);for(;R.childElementCount>1;)R.lastElementChild.remove();t&&R.append(t)}
// These controls are rebuilt with the authorized projection, never from a second ledger.
let overviewScope, overviewPage=0;
const folded=new Set();
let foldOwner='';
function foldKey(){
  if(m!=='accounting'||!q()||oe()!==ye)return '';
  const active=d.WFCloud?.getSnapshot?.()||{};
  if(active.authenticated&&(!active.workspaceId||!(D()?.actor?.()?.id||active.userId)))return '';
  return 'wow.accounting.layout.folds.v1.'+JSON.stringify([ye,active.workspaceId||'',active.userId||'']);
}
function loadFolds(){
  folded.clear();ue='';foldOwner=foldKey();
  if(!foldOwner)return;
  try{
    const data=JSON.parse(localStorage.getItem(foldOwner)||'null');
    if(Array.isArray(data?.closed))for(const key of data.closed)if(typeof key==='string')folded.add(key);
    if(data?.compact===true)ue='work';
  }catch{}
}
function persistFolds(){
  if(!foldOwner||foldOwner!==foldKey())return;
  try{localStorage.setItem(foldOwner,JSON.stringify({compact:ue==='work',closed:[...folded]}))}catch{}
}
if(m==='accounting')d.addEventListener('wf-accounting-layout-reset',()=>{
  if(!foldOwner||foldOwner!==foldKey())return;
  folded.clear();ue='';persistFolds();ae();
});
// A second view of the same statement. Monetary amounts are posted USD cents,
// never inferred from current exchange quotes or from open invoice balances.
function accountingPlot(summary,face){
  const host=s('section','mk-plot');
  const head=s('div','mk-plot-head'),title=s('h2'),caption=s('span'),amount=s('bdi');
  const locale=M.lang==='ar'?'ar-u-nu-latn':M.lang;
  const dayFormat=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'});
  const count=new Intl.NumberFormat(locale);
  const labels=summary.week.map(day=>dayFormat.format(day.time));
  const scope=re;
  amount.dir='ltr';
  head.append(title,caption);
  const body=s('div','mk-plot-body');
  const live=s('div','mk-plot-live');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
  const hint=s('span');
  live.append(amount,hint);host.append(head,live,body);
  const perDay=c('آخر 7 أيام','Last 7 days','Son 7 gün','7 derniers jours','За 7 дней');
  const days=summary.week;
  const relevant=summary.open;
  const saved=new Map();
  let last=-1,activate;
  const chart=(index,values)=>d.WFAccountingCharts?.mount(head,body,values,index===1?'aging':'week',
    ()=>last===index&&scope===re&&q()&&b('dashboard')&&E('reports.view')&&(index===0||E('payments.view')));
  function draw(index){
    if(last===index||scope!==re)return;
    if(last!==-1)saved.set(last,{activate,nodes:[...body.childNodes],amount:amount.textContent,hint:hint.textContent,negative:amount.hasAttribute('data-negative')});
    last=index;
    const balances=index===1;
    host.dataset.plot=String(index);
    title.textContent=balances?c('أعمار الذمم','Invoice aging','Vade dağılımı','Échéances','Сроки оплаты'):
      index===2?c('المقبوضات','Receipts','Tahsilatlar','Encaissements','Поступления'):
      c('صافي المبيعات','Net sales','Net satışlar','Ventes nettes','Чистые продажи');
    host.setAttribute('aria-label',title.textContent);
    caption.textContent=balances?c('فواتير مفتوحة','Open invoices','Açık faturalar','Factures ouvertes','Открытые счета'):perDay;
    // Each chart belongs to this one authorized snapshot and is discarded with it.
    // Reusing the seven buttons also preserves the day selected by touch.
    if(saved.has(index)){
      const previous=saved.get(index);
      amount.textContent=previous.amount;hint.textContent=previous.hint;
      amount.toggleAttribute('data-negative',previous.negative);
      body.replaceChildren(...previous.nodes);
      activate=previous.activate;activate?.();
      saved.delete(index);
      return;
    }
    if(balances){
      let late=0,today=0;
      for(const row of relevant){
        if(row.deadline===summary.day)today++;
        else if(row.deadline&&row.deadline<summary.day)late++;
      }
      const total=relevant.length;
      const rest=total-late-today;
      const ring=s('div','mk-donut');
      const stop=n=>(total?100*n/total:0)+'%';
      ring.style.setProperty('--late',stop(late));ring.style.setProperty('--now',stop(late+today));
      ring.toggleAttribute('data-empty',!total);ring.setAttribute('aria-hidden','true');
      ring.append(s('strong','',count.format(total)));
      const legend=s('dl','mk-breakdown');
      const items=[
        [c('متأخرة','Overdue','Gecikmiş','En retard','Просрочены'),late],
        [c('تستحق اليوم','Due today','Vadesi bugün','À régler ce jour','Срок сегодня'),today],
        [c('لاحقة أو بلا موعد','Later or undated','İleri veya tarihsiz','À venir ou sans date','Позже или без даты'),rest]
      ];
      for(const [label,n] of items){
        const entry=s('div');entry.append(s('dt','',label),s('dd','',count.format(n)));legend.append(entry);
      }
      amount.textContent=count.format(total);
      amount.removeAttribute('data-negative');
      hint.textContent=c('حسب الاستحقاق','By due date','Vadeye göre','Par échéance','По сроку оплаты');
      body.replaceChildren(ring,legend);
      activate=chart(index,[late,today,rest]);
      return;
    }
    const series=days.map(day=>day[index===2?'received':'sales']);
    const max=Math.max(0,...series),min=Math.min(0,...series);
    const scale=max-min||1;
    let selected=-1;
    const bars=s('div','mk-bars');
    bars.dir='ltr';bars.style.setProperty('--axis',(-min/scale*100)+'%');
    const pick=(i)=>{
      if(re!==scope||!b('dashboard')||!E('reports.view')||(index===2&&!E('payments.view')))return;
      if(i===selected)return;
      bars.children[selected]?.setAttribute('aria-pressed','false');
      selected=i;
      bars.children[i].setAttribute('aria-pressed','true');
      amount.textContent=values[i];
      amount.toggleAttribute('data-negative',series[i]<0);
      hint.textContent=labels[i];
    };
    const values=series.map(cents=>Q(cents/100));
    days.forEach((day,i)=>{
      const button=s('button','mk-bar');button.type='button';
      const stem=s('span','mk-bar-track'), fill=s('i');
      const height=Math.abs(series[i])/scale*100;
      fill.style.setProperty('--value',height+'%');
      if(!height)fill.hidden=true;
      if(series[i]<0)fill.classList.add('mk-negative');
      stem.append(fill);
      button.append(stem,s('bdi','',count.format(new Date(day.time).getUTCDate())));
      button.setAttribute('aria-pressed','false');
      button.setAttribute('aria-label',labels[i]+' · '+values[i]);
      button.addEventListener('click',()=>{if(button.isConnected&&last===index)pick(i)});
      button.onkeydown=event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const target=event.key==='Home'?0:event.key==='End'?6:(i+(event.key==='ArrowRight'?1:6))%7;
        bars.children[target].focus({preventScroll:true});pick(target);
      };
      bars.append(button);
    });
    // Horizontal scrubbing belongs to the chart. Vertical swipes stay native.
    let drag=null;
    bars.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,rect:bars.getBoundingClientRect(),active:false};
    });
    bars.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId||!bars.isConnected||last!==index)return;
      if(!drag.active){
        const dx=Math.abs(event.clientX-drag.x),dy=Math.abs(event.clientY-drag.y);
        if(dy>dx&&dy>5){drag=null;return}
        if(dx<6||dx<=dy)return;
        drag.active=true;
        bars.setPointerCapture(event.pointerId);
      }
      const slot=Math.floor((event.clientX-drag.rect.left)*days.length/drag.rect.width);
      pick(Math.max(0,Math.min(days.length-1,slot)));
    });
    const finish=event=>{if(event.pointerId===drag?.id)drag=null};
    for(const type of ['pointercancel','pointerup','lostpointercapture'])bars.addEventListener(type,event=>{if(event.target===bars||type!=='lostpointercapture')finish(event)});
    body.replaceChildren(bars);pick(days.length-1);
    activate=chart(index,series);
    if(!min&&!max)body.append(s('span','mk-plot-empty',c('لا حركة مسجّلة','No activity','Hareket yok','Aucun mouvement','Нет операций')));
  }
  host.draw=draw;draw(face);
  return host;
}


// Keep the open balances visible even when the user is reading today's sales.
// Use the same authorized projection, queue filters and posted currency as the reel.
function accountingPositions(summary){
  if(!b('invoices')||!E('payments.view')||!Array.isArray(summary.credits)||!Array.isArray(summary.open))return;
  const scope=re;
  const row=s('div','mk-positions');
  const count=new Intl.NumberFormat(M.lang==='ar'?'ar-u-nu-latn':M.lang);
  function position(key,label,icon,amount){
    const tile=W(label,btn=>{
      if(btn.isConnected&&scope===re&&q()&&E('payments.view')&&b('dashboard')&&d.getCurrentPage()==='dashboard')ge(key);
    },'mk-position',icon);
    tile.dataset.queue=key;
    const value=s('bdi','',Q(amount).replace(/\u00a0(?=[^\d\s]+$)/u,' '));
    value.dir='ltr';
    const number=count.format(summary[key].length);
    tile.append(value,s('span','mk-position-count',number));
    tile.setAttribute('aria-label',label+' · '+value.textContent+' · '+number);
    tile.setAttribute('aria-controls','mkAccountingQueue');
    row.append(tile);
  }
  position('open',c('مستحق لنا','Receivables','Alacaklar','Créances','Дебиторская задолженность'),'invoices',summary.due);
  position('credits',c('لصالح العملاء','Customer credits','Müşteri kredileri','Avoirs clients','В пользу клиентов'),'customer-credit',summary.credit);
  return row;
}

function accountingReel(metrics,summary){
  const wrap=s('section','mk-reel'), bar=s('div','mk-reel-nav'),track=s('div','mk-reel-track');
  wrap.setAttribute('aria-label',c('الملخص المالي','Financial summary','Finans özeti','Résumé financier','Финансовая сводка'));
  const caption=[
    c('ملخّص اليوم','Today','Bugün','Aujourd’hui','Сегодня'),
    c('الذمم','Balances','Bakiyeler','Soldes','Балансы'),
    c('التحصيل','Collections','Tahsilat','Encaissements','Платежи')
  ];
  const figures=[...metrics.querySelectorAll('.mk-metric')];
  const pages=[figures.slice(0,2),figures.slice(2)];
  const scope=re;
  if(b('invoices')&&E('payments.view')&&Array.isArray(summary.receipts)){
    const counter=(key,label,icon)=>{
      const button=W(label,btn=>{
        if(btn.isConnected&&scope===re&&E('payments.view')&&b('dashboard')&&d.getCurrentPage()==='dashboard')ge(key);
      },'mk-metric',icon);
      button.append(s('bdi','',String(summary[key].length)));
      return button;
    };
    pages.push([
      counter('open',c('فواتير مفتوحة','Open invoices','Açık faturalar','Factures ouvertes','Открытые счета'),'invoices'),
      counter('receipts',c('دفعات اليوم','Payments today','Bugünkü ödemeler','Paiements du jour','Платежи за день'),'receipts-today')
    ]);
  }
  const tabs=[], slides=[];
  const notes=[];
  if(b('invoices')&&E('payments.view')&&Array.isArray(summary.receipts)){
    const due=summary.open.filter(row=>row.deadline&&row.deadline<=H).length;
    const count=(label,n)=>label+' · '+new Intl.NumberFormat(M.lang==='ar'?'ar-u-nu-latn':M.lang).format(n);
    notes.push([count(c('دفعات اليوم','Payments today','Bugünkü ödemeler','Paiements du jour','Сегодня платежей'),summary.receipts.length),'receipts']);
    notes.push(due?[count(c('فواتير مستحقة','Invoices due','Vadesi gelen faturalar','Factures à régler','Счета к оплате'),due),'dueNow']:
      [count(c('فواتير مفتوحة','Open invoices','Açık faturalar','Factures ouvertes','Открытые счета'),summary.open.length),'open']);
    notes.push([c('مقبوضات اليوم','Receipts today','Bugünkü tahsilat','Encaissements du jour','Поступления за день')+' · '+Q(summary.received),'receipts']);
  }
  const leaf=s('span','mk-tab-leaf');leaf.setAttribute('aria-hidden','true');
  let flip,requested=null;
  const interrupt=()=>{requested=null};
  // A fast tap can skip a page. Keep its tab selected throughout the native scroll.
  for(const event of ['pointerdown','touchstart','wheel','scrollend'])track.addEventListener(event,interrupt,{passive:true});
  const rtl=M.dir==='rtl'||(!M.dir&&M.lang==='ar');
  const reduced=()=>M.dataset.wfMotion==='reduced'||M.hasAttribute('data-wf-calm')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mark(index){
    if(scope!==re)return;
    if(wrap.dataset.face===String(index))return;
    const previous=overviewPage;
    // Measure the tab positions before replacing the graph, never mid-layout.
    const from=wrap.isConnected&&previous!==index&&!reduced()&&leaf.animate&&leaf.offsetWidth?
      tabs[previous].offsetLeft-tabs[index].offsetLeft:0;
    overviewPage=index;
    wrap.dataset.face=String(index);
    wrap.plot?.draw(index);
    if(wrap.plot?.isConnected&&previous!==index&&!reduced()){
      d.WFNavigationMotion?.reveal?.(wrap.plot.querySelector('.mk-plot-body'),index>previous?1:-1);
    }
    if(from){
      const turn=from>0?180:-180;
      flip?.cancel();
      // UI Moments · Leaf Tabs. The raised surface turns, never the text.
      flip=leaf.animate([
        {transform:'translateX('+from+'px) rotateY(0deg)'},
        {transform:'translateX('+(from/2)+'px) translateZ(14px) rotateY('+(turn/2)+'deg) scaleY(1.08)',offset:.5},
        {transform:'translateX(0) rotateY('+turn+'deg)'}
      ],{duration:205,easing:'cubic-bezier(.45,.05,.25,1)'});
    }
    tabs[index].prepend(leaf);
    tabs.forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===index));
      el.tabIndex=i===index?0:-1;
    });
  }
  function select(index,instant=false){
    if(!wrap.isConnected||scope!==re)return;
    const smooth=!instant&&!reduced(),width=track.clientWidth;
    requested=smooth?index:null;
    mark(index);
    track.scrollTo({left:(rtl?-1:1)*width*index,behavior:smooth?'smooth':'instant'});
  }
  pages.forEach((pair,i)=>{
    const slide=s('div','mk-reel-page');
    slide.id='mkOverview-'+i;
    slide.setAttribute('role','group');slide.setAttribute('aria-label',caption[i]);
    for(const tile of pair){
      const value=tile.querySelector('bdi');
      value.dir='ltr';
      if(i===0&&tile===figures[0]&&summary.sales<0)value.dataset.negative='';
      if(value.textContent.length>16)slide.classList.add('mk-long-amount');
      tile.classList.add('mk-figure');
      slide.append(tile);
    }
    if(notes[i]){
      const [label,mode]=notes[i];
      const shortcut=W(label,button=>{
        if(button.isConnected&&scope===re&&E('payments.view')&&b('dashboard')&&d.getCurrentPage()==='dashboard')ge(mode);
      },'mk-figure-note',mode==='receipts'?'receipts-today':'invoices');
      slide.append(shortcut);
    }
    const tab=W(caption[i],()=>{
      if(wrap.hasAttribute('data-mk-folded'))wrap.querySelector('.mk-fold')?.click();
      select(i);
    },'mk-reel-tab');
    tab.setAttribute('aria-controls',slide.id);
    tab.addEventListener('keydown',ev=>{
      const step=rtl?-1:1;
      const k={ArrowRight:i+step,ArrowLeft:i-step,Home:0,End:pages.length-1}[ev.key];
      if(!Number.isInteger(k))return;
      ev.preventDefault();const next=(k+pages.length)%pages.length;
      tabs[next].focus({preventScroll:true});select(next);
    });
    slide.addEventListener('focusin',ev=>{if(ev.target.matches(':focus-visible')&&overviewPage!==i)select(i,true)});
    tabs.push(tab);slides.push(slide);track.append(slide);bar.append(tab);
  });
  wrap.append(bar,track);
  const warn=metrics.querySelector('.mk-warning');
  if(warn)wrap.append(warn);
  let pending=0;
  track.addEventListener('scroll',()=>{
    if(pending)return;
    pending=requestAnimationFrame(()=>{
      pending=0;
      if(!track.isConnected||!track.clientWidth||scope!==re)return;
      const current=Math.min(slides.length-1,Math.round(Math.abs(track.scrollLeft)/track.clientWidth));
      if(requested!=null){
        if(Math.abs(Math.abs(track.scrollLeft)-track.clientWidth*requested)>1)return;
        requested=null;
      }
      if(current!==overviewPage)mark(current);
    });
  },{passive:true});
  mark(Math.min(overviewPage,pages.length-1));
  wrap.restorePage=()=>select(overviewPage,true);
  return wrap;
}
// Accounting adaptation of the elastic selector in abdullahalfaris.com/motion/#p2
// (Shape morphing through UI states by @twoclipping). Animate the ink behind
// the labels. Keep the real button, contrast, hit area and focus unchanged.
function accountingChoiceMotion(group){
  if(!group||group.dataset.mkElastic!==undefined)return;
  group.dataset.mkElastic='';
  let active;
  group.addEventListener('click',event=>{
    const target=event.target.closest('button');
    const previous=group.querySelector('button[aria-pressed=true]');
    if(!target||target.parentElement!==group||target===previous||!previous||target.disabled)return;
    if(M.dataset.wfMotion==='reduced'||M.hasAttribute('data-wf-calm')||
       matchMedia('(prefers-reduced-motion:reduce)').matches||!d.WFNavigationMotion?.play)return;
    const from=(active?.ink||previous).getBoundingClientRect();
    const to=target.getBoundingClientRect();
    if(!from.width||!to.width||!from.height||!to.height)return;
    active?.motion.cancel();
    active?.ink.remove();active=null;
    const ink=s('span','mk-choice-ink');ink.setAttribute('aria-hidden','true');
    const dx=from.left-to.left+(from.width-to.width)/2;
    const dy=from.top-to.top+(from.height-to.height)/2;
    const shift=(progress,sx,sy)=>'translate3d('+dx*progress+'px,'+dy*progress+'px,0) scale('+sx+','+sy+')';
    const frames=[
      shift(1,from.width/to.width,from.height/to.height),
      shift(.44,Math.min(1.34,1+Math.abs(dx)/to.width*.23),Math.min(1.18,1+Math.abs(dy)/to.height*.14)),
      shift(.035,1.04,1.01),shift(0,1,1)
    ];
    // Only the selected state moves. A vetoed permission check never starts it.
    requestAnimationFrame(()=>{
      if(!target.isConnected||target.getAttribute('aria-pressed')!=='true'||active?.ink.isConnected)return;
      target.append(ink);
      const motion=d.WFNavigationMotion.play(ink,{transform:frames,opacity:[.45,.75,.3,0]},230,[.28,.72,.24,1]);
      active={motion,ink};
      const clear=()=>{ink.remove();if(active?.ink===ink)active=null};
      motion.finished.then(clear,clear);
    });
  },{capture:true,passive:true});
}
// A financial figure opens its filtered list, highlighting the matching amounts
// without ever drawing intermediate currency values. Reference: motion/#p108.
function highlightCollection(panel){
  if(!d.WFNavigationMotion?.play||M.hasAttribute('data-wf-calm')||M.dataset.wfMotion==='reduced'||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const amount=panel.querySelector('.mk-entry .mk-amount');
  if(!amount)return;
  d.WFNavigationMotion.play(amount,{opacity:[.84,1,1],transform:['translateY(4px)','translateY(0)','translateY(0)']},190,[.2,.76,.32,1]);
}
// Shortcuts never take a key from text input, a modal or a covered dashboard.
if(m==='accounting')document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
  if(event.key!=='F2'&&event.key!=='/')return;
  if(event.target?.closest?.('input,textarea,select,[contenteditable],[role=textbox],[role=dialog]'))return;
  if(!R?.isConnected||!B?.isConnected||!q()||d.getCurrentPage()!=='dashboard'||!b('dashboard'))return;
  if(document.querySelector('dialog[open],.modal-ov.open,.delete-modal-ov.open,.deliver-modal-ov.open,.wf-restore-ov.open,#sidebar.open,#wfHomeDock[open]')||d.WFAppUpdates?.getSafety?.().dialog)return;
  const invoice=event.key==='F2';
  const target=invoice?R.querySelector('.mk-banner [data-mk-route="select-invoice-type"]'):B.querySelector('.mk-tool-search .mk-find');
  if(!target||target.disabled||!target.getClientRects().length||target.closest('[inert],[hidden]'))return;
  if(invoice&&!O('select-invoice-type'))return;
  event.preventDefault();
  if(invoice)target.click();else target.focus();
});

// Expand the current authorized counts in place without moving the other cards.
let activitySheet;
function closeActivity(){
  const panel=activitySheet;
  if(!panel)return;
  activitySheet=null;
  if(panel.open)panel.close();
  panel.remove();
}
if(m==='accounting'){
  for(const name of ['wf-account-access-change','wf-cloud-session-change','pagehide'])
    d.addEventListener(name,closeActivity);
}
function companyActivity(host,label){
  host.querySelector(':scope>.mk-activity-open')?.remove();
  const fold=host.querySelector(':scope>.mk-fold'),grid=host.querySelector('.stats-grid');
  if(!fold||!grid)return;
  grid.id||='wfActivityStats';
  fold.setAttribute('aria-controls',grid.id);
  const links=[['companies','s-co'],['products','s-pr'],['invoices','s-inv']];
  const eligible=([route,id])=>b(route)&&host.contains(L(id));
  if(!links.some(eligible))return;
  const expand=c('توسيع','Expand','Genişlet','Agrandir','Развернуть');
  const action=s('button','mk-activity-open');
  action.type='button';action.title=expand;action.setAttribute('aria-label',expand+' · '+label);
  action.setAttribute('aria-haspopup','dialog');
  action.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 4h5v5m-5 0 5-5M9 20H4v-5m0 5 5-5"/></svg>';
  fold.after(action);
  action.onclick=()=>{
    if(!action.isConnected||!q()||!b('dashboard')||d.getCurrentPage()!=='dashboard'||activitySheet)return;
    const scope=Ve(),panel=s('dialog','mk-activity-sheet');
    const heading=s('header'),title=s('h2','',label);
    panel.setAttribute('aria-label',label);
    const exit=s('button','mk-activity-exit','×');exit.type='button';
    exit.setAttribute('aria-label',c('إغلاق','Close','Kapat','Fermer','Закрыть'));
    heading.append(title,exit);panel.append(heading);
    const live=()=>q()&&scope===Ve()&&b('dashboard')&&d.getCurrentPage()==='dashboard';
    const rows=s('div','mk-activity-list');
    for(const item of links.filter(eligible)){
      const [route,id]=item,source=L(id);
      if(!source.closest('.stat-card')?.getClientRects().length)continue;
      const row=s('button','mk-activity-link');row.type='button';
      const text=source.closest('.stat-card').querySelector('.stat-lbl')?.textContent||j(route);
      row.append(_(route),s('span','',text),s('bdi','',source.textContent));
      row.onclick=()=>{closeActivity();if(live()&&eligible(item))d.showPage(route)};
      rows.append(row);
    }
    if(!rows.childElementCount)return;
    panel.append(rows);
    // Count posted display dates only; never infer currency or sum amounts.
    if(b('invoices')&&E('reports.view')&&L('s-inv')?.getClientRects().length){
      const week=Array.from({length:7},(_,index)=>new Date(Date.parse(H+'T00:00:00Z')-(6-index)*86400000).toISOString().slice(0,10));
      const totals=new Map(week.map(key=>[key,0]));
      for(const record of S.invoices||[]){
        if(totals.has(record.date))totals.set(record.date,totals.get(record.date)+1);
      }
      const peak=Math.max(1,...totals.values()),plot=s('div','mk-activity-chart');
      const caption=s('h3','',c('عدد الفواتير في آخر ٧ أيام','Invoices in the last 7 days','Son 7 gündeki faturalar','Factures des 7 derniers jours','Счета за последние 7 дней'));
      const fmt=new Intl.DateTimeFormat(M.lang,{day:'numeric',month:'short',timeZone:'UTC'});
      for(const [key,count] of totals){
        const col=s('div'),bar=s('i');
        bar.style.setProperty('--bar',Math.round(count*100/peak)+'%');
        col.append(s('bdi','',String(count)),bar,s('time','',fmt.format(new Date(key+'T00:00:00Z'))));
        plot.append(col);
      }
      panel.append(caption,plot);
      d.WFAccountingCharts?.mount(caption,plot,[...totals.values()],'activity',
        ()=>live()&&b('invoices')&&E('reports.view'));
    }
    activitySheet=panel;document.body.append(panel);
    exit.onclick=closeActivity;
    panel.addEventListener('close',()=>{
      if(activitySheet===panel)closeActivity();
      if(!activitySheet&&live()&&action.isConnected&&document.activeElement===document.body)action.focus({preventScroll:true});
    },{once:true});
    panel.onclick=event=>{
      if(event.target!==panel)return;
      const r=panel.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeActivity();
    };
    panel.showModal();
    d.WFNavigationMotion?.reveal?.(panel);
  };
}
// Identity is shown once and is cleared when the principal changes.
function compactContext(name){
  const brand=L('wfSidebarBrand');
  if(!brand||!name)return;
  let button=L('wfAccountContext');
  if(!button){
    button=s('button');button.type='button';button.id='wfAccountContext';
    button.setAttribute('aria-haspopup','dialog');
    const info=document.createElementNS('http://www.w3.org/2000/svg','svg');
    info.setAttribute('viewBox','0 0 24 24');info.setAttribute('aria-hidden','true');
    info.innerHTML='<circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" stroke-width="1.8"/><path d="M12 11v5M12 8v.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    button.append(info,s('bdi'));
    brand.append(button);
    const clear=()=>{button.hidden=true;button.lastElementChild.textContent='';button.removeAttribute('title');button.removeAttribute('aria-label')};
    for(const event of ['wf-account-access-change','wf-cloud-session-change','pagehide'])d.addEventListener(event,clear);
    button.onclick=()=>{
      if(!q()||!b('dashboard')||d.getCurrentPage()!=='dashboard'||activitySheet)return;
      const metadata=R.querySelector('.mk-name>span');
      if(!metadata)return;
      const panel=activitySheet=s('dialog','mk-activity-sheet');
      panel.setAttribute('aria-label',button.title);
      const header=s('header'),close=s('button','mk-activity-exit','×');
      close.type='button';close.setAttribute('aria-label',c('إغلاق','Close','Kapat','Fermer','Закрыть'));close.onclick=closeActivity;
      header.append(s('h2','',button.title),close);panel.append(header);
      for(const item of metadata.children)panel.append(s('p','',item.textContent));
      panel.addEventListener('close',()=>{if(activitySheet===panel)closeActivity()},{once:true});
      document.body.append(panel);panel.showModal();d.WFNavigationMotion?.reveal?.(panel);
    };
  }
  const title=c('بيانات الشركة','Company details','Şirket bilgileri','Détails de la société','Данные компании');
  const company=String(S.settings?.companyName||'').trim();
  button.title=title;button.setAttribute('aria-label',company?title+' · '+company:title);
  button.lastElementChild.textContent=company||title;
  button.hidden=false;
}
function accountingFolds(){
  for(const group of B.querySelectorAll('.mk-categories,.mk-filters'))accountingChoiceMotion(group);
  const banner=R.querySelector('.mk-banner'), brief=banner?.querySelector('.mk-view');
  if(!banner||!brief)return;
  const controls=[],scope=re;
  banner.classList.add('mk-dashboard-head');
  const name=banner.querySelector('.mk-name');
  compactContext(name);
  const date=banner.querySelector('time');
  if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date.dateTime)){
    const day=new Date(date.dateTime+'T12:00:00Z');
    if(Number.isFinite(day.getTime())){
      date.dir='auto';
      date.textContent=new Intl.DateTimeFormat(M.lang==='ar'?'ar-u-nu-latn':M.lang,
        {day:'numeric',month:'long',year:'numeric',timeZone:'UTC',calendar:'gregory'}).format(day);
    }
  }
  const collapse=c('طيّ','Collapse','Daralt','Réduire','Свернуть'),expand=c('عرض','Show','Göster','Afficher','Показать');
  const all=s('button','mk-fold-all');all.type='button';
  const switches=s('div','mk-switches');
  brief.before(switches);switches.append(brief,all);
  const isOpen=()=>controls.some(x=>!x.host.closest('[hidden],.dashboard-off')&&!folded.has(x.key))||(!U.hasAttribute('data-wow-brief-off')&&brief.getAttribute('aria-expanded')==='true');
  function update(){
    const open=isOpen();
    all.textContent=open?c('طيّ الكل','Collapse all','Tümünü daralt','Tout réduire','Свернуть всё'):c('عرض الكل','Show all','Tümünü göster','Tout afficher','Показать всё');
    all.dataset.open=String(open);
    d.WFAccountingCustomize?.reflow?.();
  }
  function set(item,closed){
    const {host,key,button,label}=item;
    if(closed)folded.add(key);else folded.delete(key);
    host.toggleAttribute('data-mk-folded',closed);
    button.setAttribute('aria-expanded',String(!closed));
    button.title=(closed?expand:collapse)+' · '+label;
    button.setAttribute('aria-label',button.title);
    if(!closed&&host.restorePage&&overviewPage)requestAnimationFrame(()=>{if(host.isConnected&&!host.hasAttribute('data-mk-folded'))host.restorePage()});
  }
  function add(host,key,header,label,full=false){
    if(!host||!header)return;
    header.querySelector(':scope > .mk-fold')?.remove();
    const button=s('button','mk-fold');button.type='button';
    if(full){
      const glyph={metrics:'reports',sales:'invoices',recent:'invoice-archive',rates:'exchange',insights:'finance',tools:'global-search'}[key];
      if(glyph)button.append(_(glyph));
      button.append(s('span','mk-fold-label',label));button.classList.add('mk-fold-row');header.prepend(button);
    }
    else header.append(button);
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    icon.innerHTML='<path d="m6 15 6-6 6 6" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    button.append(icon);
    host.dataset.mkFold=key;
    const item={host,key,button,label};controls.push(item);
    set(item,folded.has(key));
    button.onclick=()=>{
      if(!button.isConnected||scope!==re||!q())return;
      set(item,!folded.has(key));persistFolds();update();
      const content=host.querySelector('.mk-list,.mk-tools,.mk-reel-track,.stats-grid,.curr-bar,.wf-dash-recent,.sales-heading,.wf-dashboard-intelligence,.mk-action');
      if(content&&!folded.has(key))d.WFNavigationMotion?.reveal?.(content);
    };
  }
  const reel=R.querySelector('.mk-reel'),launch=B.querySelector('.mk-launch');
  const invoice=banner.querySelector('[data-mk-route="select-invoice-type"]');
  if(invoice)invoice.setAttribute('aria-keyshortcuts','F2');
  B.querySelector('.mk-tool-search .mk-find')?.setAttribute('aria-keyshortcuts','/');
  const queueList=B.querySelector('.mk-queue .mk-list');
  if(queueList)queueList.id='mkAccountingQueue';
  add(reel,'summary',reel?.querySelector('.mk-reel-nav'),reel?.getAttribute('aria-label'));
  const tabs=launch?.querySelector('.mk-tabs');
  add(launch,'tools',tabs||launch,c('الاختصارات','Shortcuts','Kısayollar','Raccourcis','Ярлыки'),!tabs);
  for(const panel of B.querySelectorAll('.mk-columns > .mk-panel')){
    const key=['queue','stock','production'].find(k=>panel.classList.contains('mk-'+k));
    const line=panel.querySelector('.mk-line');
    if(key&&line){
      add(panel,key,line,line.querySelector('h2')?.textContent||line.textContent);
      if(!line.querySelector('.mk-section-mark')){
        const badge=_(({queue:'receipts-today',stock:'products',production:'manufacturing'})[key]);
        badge.classList.add('mk-section-mark');line.prepend(badge);
      }
    }
  }
  const titles={
    sales:c('ملخّص المبيعات','Sales summary','Satış özeti','Synthèse des ventes','Сводка продаж'),
    metrics:c('نشاط الشركة','Company activity','Şirket etkinliği','Activité de l’entreprise','Деятельность компании'),
    rates:c('أسعار الصرف','Exchange rates','Döviz kurları','Taux de change','Курсы валют'),
    recent:c('آخر الفواتير','Recent invoices','Son faturalar','Dernières factures','Последние счета'),
    insights:c('مؤشرات الأعمال','Business insights','İş göstergeleri','Indicateurs d’activité','Показатели бизнеса')
  };
  for(const [key,label] of Object.entries(titles)){
    const host=d.WFHomeLayout?.element(key);
    if(host&&host.parentElement===L('wfHomeLayout')){
      add(host,key,host,label,true);
      if(key==='metrics')companyActivity(host,label);
    }
  }
  brief.addEventListener('click',update);
  all.onclick=()=>{
    if(!all.isConnected||scope!==re||!q())return;
    const closed=isOpen();
    for(const item of controls)set(item,closed);
    persistFolds();
    if(!U.hasAttribute('data-wow-brief-off')&&(brief.getAttribute('aria-expanded')==='true')===closed)brief.click();
    update();
  };
  update();
  d.WFAccountingCustomize?.mount?.();
}


// Reuse only a panel independent of invoices and payments. Any other
// invalidation, locale, day, role, actor or projection change forces a fresh panel.
let stockScope='',financialOnly=false;
function at(e,t,a,n,reuseStock=false){
  const stockKey=m==='accounting'&&!a&&!t&&x==='daily'&&E('costs.view')&&b('products')?
    JSON.stringify([Ve(),H,M.lang,b('add-product'),b('product-costs')]):'';
  const savedStock=stockKey&&reuseStock&&stockScope===stockKey?e.querySelector('.mk-columns>.mk-stock'):null;
  if(!a)stockScope=stockKey;
  const overview=i=>{
    const metrics=ht(i,t);
    if(m!=="accounting"||t||a||i.review){f.append(metrics);return}
    const balances=s('div','mk-cash-balances');
    balances.id='mkCashBalances';balances.hidden=true;
    const head=R.querySelector('.mk-banner');
    const reel=accountingReel(metrics,i);
    head.after(reel,balances);
    const positions=accountingPositions(i);
    if(positions)balances.before(positions);
    if(i.week?.length===7){
      reel.plot=accountingPlot(i,Number(reel.dataset.face));
      reel.after(reel.plot);
    }
    d.WFAccountingCashCard?.mount(balances);
  };
  if(m==="accounting"&&!a&&(overviewScope!==re||foldOwner!==foldKey())){loadFolds();overviewPage=0;overviewScope=re}
const i=!a,o=!t&&!a&&Le.some(O),r=m==="accounting"&&o&&e.firstElementChild,l=re+"-"+M.lang,p=r?.dataset?.tabScope===l&&r.querySelector(":scope > .mk-tabs"),f=p?r:i?s("div","mk-launch"):e;if(i&&!o&&(x="daily"),i)if(nt(n,tt(t,!1)),p){for(;f.lastElementChild!==p;)f.lastElementChild.remove();for(;e.lastElementChild!==f;)e.lastElementChild.remove();for(const h of p.children)if(h.dataset.tab)me(h,h.dataset.tab===x)}else e.replaceChildren(f);else m&&a?e.replaceChildren():e.replaceChildren(tt(t,a));if(o&&!p){const h=s("div","mk-tabs");m==="accounting"&&(f.dataset.tabScope=l);for(const[g,u,C]of[["daily",c("الحسابات","Accounts","Hesaplar","Comptes","Счета"),"finance"],["factory",c("إدارة المعمل","Factory","Fabrika","Usine","Производство"),"manufacturing"]]){const k=W(u,()=>{x===g||!h.isConnected||!b("dashboard")||d.getCurrentPage()!=="dashboard"||g==="factory"&&!Le.some(O)||(m==="accounting"&&document.activeElement!==k&&k.focus({preventScroll:!0}),x=g,ae(),(m!=="accounting"||!k.isConnected)&&e.querySelector(".mk-tabs [aria-pressed=true]")?.focus({preventScroll:!0}),d.WFNavigationMotion?.reveal?.(e.querySelector(".mk-tools"),m==="accounting"?g==="factory"?1:-1:0))},"mk-action",C);k.dataset.tab=g,k.setAttribute("aria-pressed",String(x===g)),h.append(k)}f.append(h)}const y=o&&x==="factory";let v;if(!y&&E("reports.view"))try{v=d.WFBusinessLedger.summary(S,H,i&&!t&&b("invoices")&&E("payments.view"),m==="accounting"&&i&&!t),overview(v)}catch{f.append(s("p","mk-warning",c("تعذّر قراءة الأرصدة. راجع السجلات.","Unable to calculate balances. Check records.","Kayıtları kontrol edin.","Vérifiez les données.","Проверьте записи.")))}i&&m&&(y||Ft(t,v),et()),i?mt(f,t?bt:y?xe:qe):f.append(ft(Ct.filter(h=>!a||h!=="finance"&&(!m||!["cashboxes","reports"].includes(h)))));const P=s("div","mk-columns");if(e.append(P),(t||y)&&b("products")&&P.append(Ye(t)),!y&&v&&b("invoices")){const h=i&&(m==="accounting"||m==="showroom")?vt(v):[];P.append(kt(v,t,h))}if(!t&&!a&&!y&&E("costs.view")&&b("products")&&P.append(savedStock||Ye(!1)),y){const h=Se("mk-production");Ae(h,m?c("الإنتاج والتجهيز","Production and dispatch","Üretim ve sevkiyat","Production et expédition","Производство и отгрузка"):c("التصميم والإنتاج","Design and production","Tasarım ve üretim","Conception et production","Проектирование и производство"));const g=m?[]:["cad","mark-designer","smart-studio"];for(const u of[...g,"package-labels","print-history","gallery-orders"]){const C=document.querySelector('#wf-nav-main [data-page="'+u+'"],#wf-nav-main [data-wf-module-route="'+u+'"]');if(!b(u)||!C||C.dataset.wfNavUnavailable==="true")continue;const k=C.querySelector("span:not(.nav-icon):not(.nav-badge)")?.textContent.trim()||C.textContent.trim(),w=W(k,()=>d.showPage(u),"mk-action",u);w.dataset.mkRoute=u,h.append(w)}h.childElementCount>1&&P.append(h)}if(a&&e.append(s("h2","mk-cloud-title",j("finance"))),i)for(const h of["tool-search","queue","stock"]){const g=e.querySelector(".mk-"+h+" .mk-find");g&&(g.id="mk-"+h+"-"+F+"-"+x+"-"+re)}
 if(m==="accounting"&&i&&!t)accountingFolds();
}function it(){if(!b("cart"))return;const e=QBL_CART.items.reduce((t,a)=>t+a.qty,0);for(const t of document.querySelectorAll(".mk-work [data-mk-route=cart]"))t.querySelector("span:last-child").textContent=j("cart")+(e?" · "+e:"")}function ot(e){if(!q()||!m||!b("dashboard")||(x!==e&&(x=e,ae()),m==="accounting"&&e==="daily"&&ge("open")))return;const t=B.querySelector(".mk-launch")||B;if(t.hasAttribute("data-mk-folded"))t.querySelector(".mk-fold")?.click();t.tabIndex=-1,t.focus({preventScroll:!0}),t.scrollIntoView({block:"start",behavior:"instant"}),d.WFNavigationMotion?.reveal?.(B.querySelector(".mk-tools"))}function Nt(){const e=L("wfHomeMetrics")?.querySelector(".stats-grid");if(!e)return;const t=m==="showroom"?[["add-product","daily",c("أدوات المبيع","Sales tools","Satış araçları","Outils de vente","Инструменты продаж")]]:[["select-client-type","daily",c("التحصيل","Collections","Tahsilat","Encaissements","Платежи")],["select-invoice-type","factory",c("إدارة المعمل","Factory","Fabrika","Usine","Завод")]];for(const[a,n,i]of t){const o=e.querySelector('button[data-page="'+a+'"]');if(!o)continue;o.hidden||(o.hidden=!0),(o.style.display!=="none"||o.style.getPropertyPriority("display")!=="important")&&o.style.setProperty("display","none","important");let r=e.querySelector('[data-mk-panel="'+n+'"]');if(!r){r=s("button","stat-card wf-sales-action"),r.type="button",r.dataset.mkPanel=n,r.dataset.markMotion="card",r.setAttribute("aria-controls","mkWork");const f=s("span","stat-icon wf-sales-action-icon");
if(n==="daily"&&m==="showroom"){
  const image=s("img");image.src="/showroom/icon-192.png";image.alt="";f.append(image);
}else{
  f.setAttribute("aria-hidden","true");
  f.innerHTML=d.WFMarkSectionIcons.svg(n==="daily"?"customer-credit":"manufacturing");
}
r.append(f,s("span","wf-sales-action-label")),o.after(r),r.addEventListener("click",()=>ot(n))}r.lastChild.textContent!==i&&(r.lastChild.textContent=i);const l=!b("dashboard")||n==="factory"&&!Le.some(O)||m==="accounting"&&n==="daily"&&(!b("invoices")||!E("reports.view"));r.hidden!==l&&(r.hidden=l)}}function rt(e){if(e!==M.dataset.markWorkspace&&(e?M.dataset.markWorkspace=e:delete M.dataset.markWorkspace,!(m||z)))if(e==="accounting"){let t;try{t=localStorage.getItem(We)}catch{}Be(t)}else delete M.dataset.mkTone}function qt(e){const t=s("div","mk-workspace-picker");t.setAttribute("role","group"),t.setAttribute("aria-label",c("مساحات العمل","Workspaces","Çalışma alanları","Espaces de travail","Рабочие области"));const a=n=>{if(!(!q()||!b("dashboard")||d.getCurrentPage()!=="dashboard")){if(n==="chat"){b("chat")&&D().appAllowed("chat")&&d.showPage("chat");return}if(F===n){z&&!B.firstElementChild&&Y.available(n)&&(ae(),d.WFNavigationMotion?.reveal?.(B.querySelector(".mk-launch")));return}Y.available(n)&&(F=n,x="daily",le=[],ae(),R.querySelector("[aria-pressed=true]")?.focus({preventScroll:!0}),d.WFNavigationMotion?.reveal?.(B.querySelector(".mk-launch")))}};if(b("chat")&&D().appAllowed("chat")&&e.push("chat"),!(!z&&e.length===1&&e[0]!=="chat")){for(const n of e){const i=n==="chat"?c("الشات","Chat","Sohbet","Discussion","Чат"):n==="accounting"?c("المحاسبة","Accounting","Muhasebe","Comptabilité","Бухгалтерия"):c("المعرض","Showroom","Mağaza","Ventes","Магазин"),o=s("button","mk-workspace-choice");o.type="button",o.dataset.workspace=n,n!=="chat"&&o.setAttribute("aria-pressed",String(F===n)),o.append(_(n==="chat"?"chat":n==="accounting"?"finance":"gallery"),s("span","",i)),o.addEventListener("click",()=>{q()?a(n):fe(()=>a(n))}),t.append(o)}t.childElementCount&&R.prepend(t)}}// A visit to a read-only list need not dismantle and rebuild the dashboard.
 // No extra ledger copy. Any commit, preference, access or data event falls
 // through the normal invalidation path, even if the dashboard is hidden.
let restingHome=null;
const listRoutes=new Set(["invoices","companies","products"]);
function resumeReadRoute(route){
 const leaving=$==="dashboard"&&listRoutes.has(route);
 const returning=route==="dashboard"&&listRoutes.has($);
 if((!leaving&&!returning)||de||activitySheet||!q()||!b("dashboard")||!b(leaving?route:$)||
    !restingHome||restingHome.scope!==Ve()||ye!==oe()||restingHome.lang!==M.lang||
    H!==d.WOWStatementCore.today()||!R.firstElementChild||!B.firstElementChild||
    restingHome.refs.some(([key,rows,length])=>rows!==S[key]||length!==rows?.length))return false;
 $=route;
 if(leaving){ne=route;return true}
 // Only the return shortcut depends on which list was just visited.
 const actions=R.querySelector('.mk-next')||s("div","mk-next");
 actions.querySelector('[data-mk-resume]')?.remove();
 if(x!=="factory")appendResume(actions);
 if(!actions.childElementCount)actions.remove();
 else if(!actions.isConnected)R.append(actions);
 return true;
}
function appendResume(actions){
 const previous=ne,ticket=re;
 if(actions.childElementCount>=2||!previous||!Object.hasOwn(Ce,previous)||!b(previous))return;
 const resume=W(c("متابعة","Resume","Devam","Reprendre","Продолжить"),()=>{
   if(resume.isConnected&&ticket===re&&q()&&b(previous)&&d.getCurrentPage()==="dashboard")d.showPage(previous);
 },"mk-next-action",previous);
 resume.dataset.mkNext=previous;
 resume.dataset.mkResume="";
 resume.append(s("bdi","",j(previous)));
 actions.append(resume);
}
function ae(financial=false){restingHome=null;if(activitySheet)closeActivity();financialOnly=false;if(de=!1,!De||(J&&(M.dataset.wfAccountState!=="ready"||!D()?.isRevalidating?.())&&J(),M.dataset.wfAccountState==="ready"&&D()?.isRevalidating?.()))return;const e=q()?oe():"",t=!!e&&e===ye;t||(ne="",F=m||"",ye=e,re++,ve.clear(),le=[],x="daily");const a=t&&document.activeElement?.matches(".mk-work .mk-find")?document.activeElement:null,n=a&&[a.closest(".mk-stock")?".mk-stock":a.closest(".mk-tool-search")?".mk-tool-search":".mk-queue",a.selectionStart,a.selectionEnd,a.selectionDirection];if($=d.getCurrentPage(),m&&t&&["companies","products","invoices","cashboxes","reports","cart","finance","manufacturing","package-labels","exchange","gallery"].includes($)&&b($)&&(ne=$),st(),te.querySelector(".mk-attention")?.remove(),!q()){document.querySelectorAll("#wfHomeMetrics [data-mk-panel]").forEach(i=>i.remove()),R.replaceChildren(),B.replaceChildren(),ee.replaceChildren(),x="daily",rt("");return}if(H=d.WOWStatementCore.today(),$==="dashboard"&&b("dashboard")){const i=m?[m]:["accounting","showroom"].filter(Y.available);i.includes(F)||(F=i[0]||"",x="daily",le=[]),rt(F);const o=!m&&t&&d.WFManagementDashboard?.canKeepPicker?.(R.firstElementChild),r=z&&d.WFManagementDashboard&&M.dataset.ownerView!=="work"&&D().appAllowed("management");F&&!r?at(B,F==="showroom",!1,o,financial===true&&t):(B.replaceChildren(),nt(o)),!m&&!o&&qt(i);
 if(m==="accounting"&&q()&&B.firstElementChild&&R.firstElementChild){
   restingHome={scope:Ve(),lang:M.lang,refs:Te.map(key=>[key,S[key],S[key]?.length])};
 }
}else R?.firstChild&&R.replaceChildren(),B.firstChild&&B.replaceChildren();if($==="finance"&&b("finance")&&!d.WFModules?.can("finance.view")?at(ee,!1,!0):ee.firstChild&&ee.replaceChildren(),it(),m&&Nt(),n){const i=($==="finance"?ee:B).querySelector(n[0]+" .mk-find");i?.focus({preventScroll:!0}),i?.setSelectionRange(n[1],n[2],n[3])}}function ie(stores){restingHome=null;
 const partial=m==="accounting"&&Array.isArray(stores)&&stores.length>0&&stores.every(id=>id==="payments"||id==="invoices");
 if(de){financialOnly=financialOnly&&partial;return}
 financialOnly=partial;
 if(m!=="accounting"){de=!0,queueMicrotask(ae);return}const e=()=>{de===e&&ae(financialOnly)};de=e,queueMicrotask(e)}const Te=["products","companies","invoices","payments","settings"];function Re(){if(se?.close(),se=null,!(!q()||!d.BroadcastChannel))try{se=new BroadcastChannel("mark-business-v1/"+wfBusinessDBName()),se.onmessage=e=>{if(!q()||!Array.isArray(e.data))return;const t=Te.filter(a=>e.data.includes(a));t.length&&wfApplyCloudChanges({stores:t,delay:70})}}catch{}}function xt(e){restingHome=null;try{const t=Te.filter(a=>e.includes(a));if(!t.length)return;q()&&["dashboard","finance"].includes(d.getCurrentPage())&&t.some(a=>a!=="settings")&&wfApplyCloudChanges({stores:t,delay:90}),se?.postMessage(t)}catch{}}function Lt(){if(De)return;De=!0,U.tabIndex=-1;{for(const n of["pointerdown","keydown","click","input","popstate","pagehide","visibilitychange"])d.addEventListener(n,m==="accounting"?dt:Z,!0);$e(),Pt(),d.addEventListener("wf-home-layout-change",$e)}if(L("page-finance")?.querySelector(".wf-ops-body")?.before(ee),m||z||Y.available("accounting")){let i=function(){for(const[o,r]of n){const l=L("stab-"+o);if(!l)continue;const p=l.querySelector(".mk-palette"),f=Et(r);p?p.replaceWith(f):r==="appearance"?l.prepend(f):l.append(f)}};const n=[["appearance","appearance"],["app-identity","settings"]];i(),new MutationObserver(i).observe(M,{attributes:!0,attributeFilter:["lang"]})}d.addEventListener("storage",n=>{(m||z||F==="accounting")&&(n.key===We||n.key===null)&&Be(n.newValue)});const e=new MutationObserver(()=>{
 const route=d.getCurrentPage();
 if(route===$)return;
 if(m==="accounting"&&resumeReadRoute(route))return;
 ie();
});document.querySelectorAll(".page").forEach(n=>e.observe(n,{attributes:!0,attributeFilter:["class"]})),new MutationObserver(ie).observe(M,{attributes:!0,attributeFilter:["lang","data-wf-account-state"]}),d.addEventListener("wf-account-access-change",()=>{Re(),ie()}),d.addEventListener("wf-cloud-session-change",()=>{je()||ie()}),d.addEventListener("wf-cloud-data-change",n=>{const i=Array.isArray(n.detail?.stores)?n.detail.stores:[];q()&&b("cart")&&i.includes("products")&&d.qblCartLoad(),!(i.length&&i.every(o=>["companies","products","invoices","payments"].includes(o))&&je())&&ie(i)}),d.addEventListener("wf-cart-state",it),d.addEventListener("storage",n=>{q()&&n.key===D().cartKey()&&b("cart")&&d.qblCartLoad()}),d.addEventListener("pagehide",()=>se?.close()),d.addEventListener("pageshow",n=>{n.persisted&&(Re(),wfApplyCloudChanges({stores:Te}))});let t;function a(){if(clearTimeout(t),!document.hidden){H&&H!==d.WOWStatementCore.today()&&ie();{const n=new Date,i=new Date(n);i.setHours(24,0,1,0),t=setTimeout(a,i-n)}}}document.addEventListener("visibilitychange",a),a(),Re(),ae()}function st(){if(!m)return;const e=L("wfInvoiceEssentials")||L("invLoadDate")?.closest(".fg")?.parentElement;if(!e)return;let t=L("mkInvoiceSchedule");if(!t){t=s("div","mk-invoice-dates"),t.id="mkInvoiceSchedule",t.setAttribute("role","group");for(const o of["invDeliveryDate","invPaymentDueDate"]){const r=s("div","fg"),l=s("label","fl"),p=s("input","fc");p.type="date",p.id=o,l.htmlFor=o,r.append(l,p),t.append(r)}e.after(t)}if(D()?.isRevalidating?.())return;t.setAttribute("aria-label",c("مواعيد الفاتورة","Invoice dates","Fatura tarihleri","Dates de la facture","Сроки по счёту"));const[a,n]=t.children;function i(o,r,l){const p=o.firstChild;if(p.textContent!==l&&p.replaceChildren(s("span","",l)),!p.querySelector(".wf-invoice-icon")){const f=document.querySelector('#step1Body [data-wf-invoice-icon="'+r+'"]');f&&p.prepend(f.cloneNode(!0))}}i(a,"truck",c("موعد التسليم","Delivery date","Teslim tarihi","Date de livraison","Дата доставки")),i(n,"money",c("موعد السداد","Payment due","Ödeme vadesi","Échéance de paiement","Срок оплаты")),n.hidden=!E("payments.view"),n.lastChild.disabled=n.hidden,n.hidden&&(n.lastChild.value=""),(!q()||!E("invoices.edit"))&&(a.lastChild.value=n.lastChild.value="")}function Dt(e){if(!m||(st(),!L("mkInvoiceSchedule")||!q()||!E("invoices.edit")))return;const{day:a}=d.WOWStatementCore;L("invDeliveryDate").value=a(e?.deliveryDate)||"",E("payments.view")&&(L("invPaymentDueDate").value=a(e?.paymentDueDate)||a(e?.dueDate)||"")}function Wt(e){if(!m||!L("mkInvoiceSchedule")||!q()||!E("invoices.edit"))return{};const{day:t}=d.WOWStatementCore,a={},n=L("invDeliveryDate").value;n!==(t(e?.deliveryDate)||"")&&(a.deliveryDate=n);const i=L("invPaymentDueDate");return E("payments.view")&&!i.disabled&&i.value!==(t(e?.paymentDueDate)||t(e?.dueDate)||"")&&(a.paymentDueDate=i.value,e?.dueDate!=null&&(a.dueDate=i.value)),a}function Bt(e){return Ce[e]&&q()&&Y.directory(e)&&b(e)?j(e):""}d.WFBusinessHome=Object.freeze({start:Lt,committed:xt,jump:ot,sectionName:Bt,deferBack:()=>m==="accounting"&&!!D()?.isRevalidating?.()&&M.dataset.wfAccountState==="ready"&&(fe(()=>d.goBack()),!0),deferRoute:Oe,invoiceDates:Wt,resetDates:Dt,payrollKeywords:ze})})(window);
