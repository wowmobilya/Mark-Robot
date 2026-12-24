(()=>{"use strict";const r=e=>document.getElementById(e),x=r("page-create-invoice"),a=r("invRegDate"),i=r("invLoadDate"),m=r("invCoSel"),g=r("pdfModal"),w=r("wfInvoicePreviewTools");if(!x||!a||!i||!m||!r("wfInvoiceEssentials")||r("wfProformaReview"))return;const V={review:["مراجعة البروفورما","Proforma review","Proforma kontrolü","Contrôle pro forma","Проверка проформы"],customer:["العميل","Customer","Müşteri","Client","Клиент"],quantity:["القطع","Pieces","Adet","Pièces","Изделия"],loading:["التحميل","Loading","Yükleme","Chargement","Погрузка"],choose:["اختيار","Select","Seç","Choisir","Выбрать"],selected:["محدّد","Selected","Seçildi","Choisi","Выбран"],add:["إضافة","Add","Ekle","Ajouter","Добавить"],check:["مراجعة","Check","Kontrol et","Vérifier","Проверить"],days:["موعد التحميل بعد التسجيل بالأيام","Days from registration to loading","Kayıttan yüklemeye gün sayısı","Jours entre inscription et chargement","Дней от регистрации до погрузки"],register:["اختر تاريخ التسجيل أولاً","Select the registration date first","Önce kayıt tarihini seçin","Choisissez la date d’inscription","Выберите дату регистрации"],early:["موعد التحميل يسبق التسجيل","Loading is before registration","Yükleme kayıttan önce","Le chargement précède l’inscription","Погрузка раньше регистрации"],stale:["تغيّرت الطلبية. أعد فتح المعاينة قبل التصنيع.","Order changed. Reopen the preview before production.","Sipariş değişti. Üretimden önce önizlemeyi yeniden açın.","Commande modifiée. Rouvrez l’aperçu avant la production.","Заказ изменён. Откройте предпросмотр заново."],factory:["فتح في التصنيع","Open in manufacturing","Üretimde aç","Ouvrir dans la production","Открыть в производстве"]},s=e=>V[e][["ar","en","tr","fr","ru"].indexOf(document.documentElement.lang)]||V[e][1],N=()=>window.WFAccountAccess,q=e=>N()?.can?.(e)===!0,J=e=>N()?.canRoute?.(e)===!0,W=()=>x.classList.contains("active")&&J("create-invoice")&&q("invoices.edit"),D=()=>typeof S<"u"?S:window.WFOperations?.state?.(),o=(e,t="")=>{const n=document.createElement(e);return n.className=t,e==="button"&&(n.type="button"),n};function l(e,t){e.textContent!==String(t)&&(e.textContent=t)}const u=o("section");u.id="wfProformaReview",u.hidden=!0;const K=o("div","wf-pf-heading"),A=o("strong"),L=o("bdi");A.id="wfProformaTitle",u.setAttribute("aria-labelledby",A.id),L.dir="ltr",L.setAttribute("role","status"),K.append(A,L);const Y=o("div","wf-pf-checks"),y=o("div","wf-pf-days"),F=o("span");F.id="wfProformaDays",y.setAttribute("role","group"),y.setAttribute("aria-labelledby",F.id),y.append(F),u.append(K,Y,y),r("wfInvoiceEssentials").after(u);function M(e){if(!W()||!e)return;const t=e.closest(".inv-step-body.collapsed");t&&window.toggleStep?.(t.id.replace(/Body$/,"")),e.focus({preventScroll:!0}),e.scrollIntoView({block:"center",inline:"nearest"})}const O=["customer","quantity","loading"].map(e=>{const t=o("button"),n=o("span"),d=o("bdi");return t.append(n,d),Y.append(t),t.addEventListener("click",()=>{if(e==="customer")return M(m);if(e==="loading")return M(a.value?i:a);const p=r("invItemsTbody")?.rows,c=D()?.invItems?.findIndex(v=>!G(v));M(p?.[c>=0?c:0]?.cells[5]?.querySelector("input,button")||r("invPrSearch"))}),(p,c)=>{l(n,s(e)),l(d,c),t.dataset.ready=String(p)}});function _(e){const t=window.wfAddCalendarDays?.(a.value,e);return!t||!window.wfCalendarDate?.(t)||i.min&&t<i.min||i.max&&t>i.max?"":t}const X=[7,15,30,45].map(e=>{const t=o("button");return t.dir="ltr",t.textContent="+"+e,t.addEventListener("click",()=>{if(!W()||i.matches(":disabled,[readonly]"))return;const n=_(e);!n||n===i.value||(i.value=n,i.dispatchEvent(new Event("input",{bubbles:!0})),i.dispatchEvent(new Event("change",{bubbles:!0})),Q())}),y.append(t),()=>{const n=_(e);t.disabled=!n||i.matches(":disabled,[readonly]"),t.setAttribute("aria-pressed",String(!!n&&i.value===n)),t.title=n?s("loading")+" · "+n:s("register"),t.setAttribute("aria-label",t.textContent+" · "+t.title)}}),G=e=>Number.isSafeInteger(Number(e?.qty))&&Number(e.qty)>0;function Q(){if(u.hidden=!W(),u.hidden)return;const e=D(),t=e?.invItems||[],n=!!m.value&&!!e?.companies?.some(v=>String(v.id)===m.value),d=t.reduce((v,U)=>G(U)?v+Number(U.qty):NaN,0),p=d>0&&Number.isSafeInteger(d),c=!!a.value&&!!i.value&&a.validity.valid&&i.validity.valid&&i.value>=a.value;l(A,s("review")),l(L,[n,p,c].filter(Boolean).length+" / 3"),O[0](n,s(n?"selected":"choose")),O[1](p,p?d:s(t.length?"check":"add")),O[2](c,c?i.value.split("-").reverse().join("/"):s(i.value?"check":"choose")),l(F,s(a.value?i.value&&i.value<a.value?"early":"days":"register")),X.forEach(v=>v())}const I=o("button","btn btn-s wf-pf-factory");I.hidden=!0,w?.append(I);const P=()=>typeof _lastPreviewInv>"u"?null:_lastPreviewInv;function R(){const e=window.WFCloud?.getSnapshot?.();return JSON.stringify([N()?.actor?.()?.id,e?.workspaceId,e?.sessionVersion,e?.authGeneration])}const b=o("span","wf-pf-stale");b.setAttribute("role","alert"),b.hidden=!0,w?.append(b);let C,B,$,T;const h=window.WFFactoryCore;function H(){if(!w||w.hidden||!g.classList.contains("open")||window.WFBusinessApp==="showroom"||!window.WFManufacturing?.open||!J("manufacturing")||!q("invoices.view")||!q("manufacturing.edit")||C!==R())return;const e=P();if(!e||e.id==null||e.id==="preview"||e.companyId==null||!e.items?.length)return;const t=D()?.invoices?.find(n=>n.id===e.id);if(!(!t||t.companyId!==e.companyId||t.invNo!==e.invNo||t.archived||t.delivered||t.deleted||t.cancelled||t.items?.length!==e.items.length||!t.items.every((n,d)=>n?.productId===e.items[d]?.productId&&n?.qty===e.items[d]?.qty))&&!(!h||h.excluded(t)||h.excluded(e))){if(T!==h.fingerprint(t)||T!==h.fingerprint(e)){l(b,s("stale")),b.hidden=!1;return}return t}}function E(){if(!w||!g)return;g.classList.contains("open")?C===void 0&&(C=R()):C=void 0,b.hidden=!0;const e=C===R()&&g.classList.contains("open")?P():null;e!==$&&($=e,T=e&&h?.fingerprint(e)),B=H()?P():null,I.hidden=!B,l(I,s("factory"))}I.addEventListener("click",()=>{const e=H();if(!e||B!==P())return E();window.WFManufacturing.open(e.id)===!0&&window.closeModal?.("pdfModal")});let j=!1;function k(){j||(j=!0,requestAnimationFrame(()=>{j=!1,Q()}))}const f=(e,t,n)=>{e&&new MutationObserver(t).observe(e,n)},z=()=>{k(),E()};f(document.documentElement,z,{attributes:!0,attributeFilter:["lang"]}),f(x,k,{attributes:!0,attributeFilter:["class"]});for(const e of[m,r("invItemsTbody"),r("noteTemplatesBtns")])f(e,k,{childList:!0});f(i,k,{attributes:!0,attributeFilter:["disabled","readonly","min","max"]});for(const e of[m,a,i])for(const t of["input","change"])e.addEventListener(t,k);f(g,E,{attributes:!0,attributeFilter:["class"]}),f(w,E,{attributes:!0,attributeFilter:["hidden"]}),f(r("invoicePaperWrap"),E,{childList:!0});for(const e of["wf-account-access-change","wf-cloud-session-change"])window.addEventListener(e,z);z()})();

/* UI Moments · Tide Progress (adapted for indeterminate document work)
   https://github.com/guanmo-ai/ui-moments/blob/main/gallery/originals/index.html
MIT License

Copyright (c) 2026 guanmo-ai

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(()=>{
 'use strict';
 if(window.WFBusinessApp!=='accounting'||document.getElementById('wfProformaTide'))return;
 const root=document.documentElement,preview=document.getElementById('pdfModal');
 const editor=document.getElementById('page-create-invoice'),save=document.getElementById('invSaveBtnTxt')?.closest('button');
 if(!preview||!editor)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const text={
   preview:['جارٍ تجهيز البروفورما…','Preparing the proforma…','Proforma hazırlanıyor…','Préparation de la pro forma…','Подготовка проформы…'],
   save:['جارٍ حفظ الفاتورة…','Saving the invoice…','Fatura kaydediliyor…','Enregistrement de la facture…','Сохранение счёта…']
 };
 let kind='',timer=0,frame=0,box,canvas,caption;
 function current(){
  if(document.hidden||window.WFAccountAccess?.isRevalidating?.())return '';
  if(preview.matches('.open[data-wf-preparing]'))return 'preview';
  return editor.classList.contains('active')&&save?.matches('[data-acct-saving][aria-busy=true]')?'save':'';
 }
 function clear(){
  clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=0;kind='';
  if(box){box.remove();box=canvas=caption=null}
 }
 function paint(){
  cancelAnimationFrame(frame);frame=0;
  if(!box)return;
  const locale=['ar','en','tr','fr','ru'].indexOf(root.lang);
  caption.textContent=text[kind][locale]||text[kind][1];
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const still=reduced.matches||root.matches('[data-wf-motion=reduced],[data-wf-calm]');
  const scale=Math.min(2,window.devicePixelRatio||1),size=84;
  canvas.width=canvas.height=Math.round(size*scale);
  const ink=getComputedStyle(canvas).color,water=getComputedStyle(box).borderTopColor;
  const start=performance.now();
  // Two out-of-phase surfaces, with a fixed mean level: elapsed time is not completion.
  function wave(phase,amplitude){
   ctx.beginPath();ctx.moveTo(0,size);
   for(let x=0;x<=size;x+=2){
    const y=size*.53+amplitude*Math.sin(phase+x*2.2*Math.PI/size);
    ctx.lineTo(x,y);
   }
   ctx.lineTo(size,size);ctx.closePath();ctx.fill();
  }
  function paper(color){
   ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.lineJoin='round';ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(29,24);ctx.lineTo(48,24);ctx.lineTo(55,31);ctx.lineTo(55,59);
   ctx.lineTo(29,59);ctx.closePath();ctx.moveTo(48,24);ctx.lineTo(48,31);ctx.lineTo(55,31);
   for(const y of [37,44,51]){ctx.moveTo(35,y);ctx.lineTo(y===51?43:49,y)}
   ctx.stroke();
  }
  function draw(time){
   const phase=(time-start)*.0022;
   ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,size,size);
   ctx.globalAlpha=.23;ctx.fillStyle=water;wave(phase+1.6,4);
   ctx.globalAlpha=1;paper(ink);ctx.save();ctx.fillStyle=water;wave(phase,5);
   ctx.clip();paper('#fff');ctx.restore();
   if(!still)frame=requestAnimationFrame(draw);
  }
  draw(start);
 }
 function show(){
  timer=0;
  if(!kind||kind!==current()){clear();return}
  box=document.createElement('div');box.id='wfProformaTide';box.setAttribute('role','status');
  canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  caption=document.createElement('span');box.append(canvas,caption);document.body.append(box);
  paint();
 }
 function sync(){
  const next=current();
  if(next===kind)return;
  clear();kind=next;
  if(next)timer=setTimeout(show,300);
 }
 const observer=new MutationObserver(sync);
 observer.observe(preview,{attributes:true,attributeFilter:['class','data-wf-preparing']});
 observer.observe(editor,{attributes:true,attributeFilter:['class']});
 if(save)observer.observe(save,{attributes:true,attributeFilter:['aria-busy','data-acct-saving']});
 new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:['lang','data-theme','data-wf-motion','data-wf-calm']});
 reduced.addEventListener?.('change',paint);
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pagehide',clear);
 window.addEventListener('pageshow',sync);
 for(const name of ['wf-account-access-change','wf-cloud-session-change'])window.addEventListener(name,sync);
})();

/* Quantity feedback inspired by Guanmo UI Moments / Odometer Stepper (MIT).
   Original WOW implementation. Native fields and cart/invoice actions own the values. */
;(()=>{
 'use strict';
 if(window.WFBusinessApp!=='accounting'||window.WFQuantityMotion)return;
 const doc=document,root=doc.documentElement,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const quiet=()=>reduce.matches||root.matches('[data-wf-motion=reduced],[data-wf-calm]')||doc.hidden;
 const groups='.qty-ctrl,.wf-cart-quantity,.qbl-cart-qty,.wow-step,#qblQtyWrap > div:first-of-type';
 const valueOf=group=>group?.querySelector('.qty-inp,#qblQtyNum,.qbl-cart-qty-num,output,#wow-basket-quantity');
 let run=null;
 function stop(){
   if(!run)return;
   clearTimeout(run.timer);run.view.remove();run.field.removeAttribute('data-wf-rolling');run=null;
 }
 function roll(field,from,to){
   stop();
   if(!field||from===to||quiet()||!field.isConnected||!Number.isSafeInteger(+from)||!Number.isSafeInteger(+to))return;
   const host=field.parentElement;
   if(!host.matches(groups)||field.closest('[hidden],[inert],.page:not(.active)'))return;
   const old=String(from),next=String(to),count=Math.max(old.length,next.length);
   if(count>5||!/^\d+$/.test(old)||!/^\d+$/.test(next))return;
   const view=doc.createElement('span');
   view.className='wf-qty-reels';view.dir='ltr';view.setAttribute('aria-hidden','true');
   view.dataset.direction=+to>+from?'up':'down';
   const a=old.padStart(count,' '),b=next.padStart(count,' ');
   for(let i=0;i<count;i++){
     const cell=doc.createElement('span');
     cell.dataset.now=b[i];
     if(a[i]!==b[i])cell.dataset.was=a[i];
     view.append(cell);
   }
   field.before(view);field.setAttribute('data-wf-rolling','');
   run={view,field,timer:setTimeout(stop,430)};
 }
 window.WFQuantityMotion=Object.freeze({
   invoice(index,from,to){roll(doc.getElementById('invItemsTbody')?.rows[index]?.querySelector('.qty-inp'),from,to)},
   barcode:roll,
   cart(index,from,to){
     const page=doc.querySelector('#page-cart.active');
     const field=page?page.querySelectorAll('.wf-cart-quantity output')[index]:doc.querySelectorAll('#qblCartList .qbl-cart-qty-num')[index];
     roll(field,from,to);
   }
 });
 // The product sheet already owns integer and price limits and its live projection.
 const basket=new WeakMap();
 function remember(e){
   const field=e.target.closest?.('.wow-step')?.querySelector('#wow-basket-quantity');
   if(field&&(e.type==='click'||['ArrowUp','ArrowDown'].includes(e.key)))basket.set(e,{field,old:field.value});
 }
 function paint(e){
   const item=basket.get(e);
   if(item)roll(item.field,item.old,item.field.value);
 }
 for(const type of ['click','keydown']){
   doc.addEventListener(type,remember,true);
   doc.addEventListener(type,paint);
 }
 for(const type of ['input','focusin'])doc.addEventListener(type,e=>{if(run?.field===e.target)stop()},true);
 // Repeat only an existing enabled action under a stationary finger. An invoice
 // redraw replaces its buttons, so resolve the same row again after each change.
 let press=null,swallow=null;
 function release(){
   if(!press)return;
   clearTimeout(press.timer);
   if(press.used)swallow=press;
   press=null;
 }
 doc.addEventListener('pointerdown',e=>{
   release();swallow=null;
   if(!e.isPrimary||e.button!==0)return;
   const key=e.target.closest?.('button:enabled'),host=key?.parentElement;
   if(!host?.matches(groups)||!valueOf(host))return;
   const side=key===host.firstElementChild?'firstElementChild':'lastElementChild';
   const invoice=host.closest('#invItemsTbody tr'),idx=invoice?.sectionRowIndex;
   const item=invoice?S.invItems[idx]:null;
   const state=press={x:e.clientX,y:e.clientY,id:e.pointerId,side,used:false};
   let interval=140;
   function repeat(){
     if(press!==state)return;
     const group=invoice&&S.invItems[idx]===item?doc.getElementById('invItemsTbody')?.rows[idx]?.querySelector('.qty-ctrl'):host;
     const target=group?.[side];
     if(!target?.isConnected||target.disabled||target.tagName!=='BUTTON'||!target.contains(doc.elementFromPoint(state.x,state.y)))return release();
     const field=valueOf(group),previous=field?.value??field?.textContent;
     state.used=true;target.click();
     if(!invoice&&previous===(field?.value??field?.textContent)||invoice&&String(item?.qty)===previous)return release();
     if(state===press){state.timer=setTimeout(repeat,interval);interval=Math.max(48,interval*.85)}
   }
   state.timer=setTimeout(repeat,420);
 },{passive:true,capture:true});
 doc.addEventListener('pointermove',e=>{
   if(press&&(e.pointerId!==press.id||Math.hypot(e.clientX-press.x,e.clientY-press.y)>12))release();
 },{passive:true,capture:true});
 for(const type of ['pointerup','pointercancel'])doc.addEventListener(type,release,true);
 doc.addEventListener('click',e=>{
   if(!swallow||!e.isTrusted||!e.detail)return;
   const start=swallow;swallow=null;
   if(e.target.closest?.(groups)&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<16){
     e.preventDefault();e.stopImmediatePropagation();
   }
 },true);
 doc.addEventListener('contextmenu',e=>{if(e.target.closest?.('button')?.parentElement?.matches(groups))e.preventDefault()});
 for(const type of ['blur','pagehide'])window.addEventListener(type,()=>{release();stop()});
 doc.addEventListener('visibilitychange',()=>{release();stop()});
 reduce.addEventListener?.('change',stop);
})();
