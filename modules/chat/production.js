(function(root){
  'use strict';
  const locales=['en','ar','tr','fr','ru'];
  const copy={
    specs:['Sizes','المقاسات','Ölçüler','Mesures','Размеры'],
    specsLabel:['Proforma sizes and colour','مقاسات البروفورما واللون','Proforma ölçüleri ve renk','Dimensions et couleur de la pro forma','Размеры и цвет проформы'],
    noSpecs:['Not available','غير متاح','Mevcut değil','Indisponible','Недоступно'],
    shade:['Colour','اللون','Renk','Couleur','Цвет'],
    findModel:['Search models','ابحث عن موديل','Model ara','Rechercher un modèle','Найти модель'],
    chosen:['Selected','المحدّد','Seçilen','Sélection','Выбрано'],
    only:['Show selected','عرض المحدّد','Seçilenleri göster','Voir la sélection','Показать выбранные'],
    reset:['Clear selection','إلغاء التحديد','Seçimi temizle','Effacer la sélection','Снять выделение'],
    units:['Pieces','القطع','Parça','Pièces','Штук'],
    zoom:['Enlarge proforma photo','تكبير صورة البروفورما','Proforma fotoğrafını büyüt','Agrandir la photo pro forma','Увеличить фото проформы'],
    collapse:['Reduce photo','تصغير الصورة','Fotoğrafı küçült','Réduire la photo','Уменьшить фото'],
    nextPage:['Next lines','البنود التالية','Sonraki satırlar','Lignes suivantes','Дальше'],
    prevPage:['Previous lines','البنود السابقة','Önceki satırlar','Lignes précédentes','Назад'],
    selectModel:['Select model','تحديد الموديل','Model seç','Sélectionner le modèle','Выбрать модель'],
    none:['No matching models','لا توجد موديلات مطابقة','Eşleşen model yok','Aucun modèle trouvé','Модели не найдены'],
    pick:['Production order','طلب تصنيع','Üretim siparişi','Commande de fabrication','Производственный заказ'],
    number:['Order number','رقم الطلب','Sipariş numarası','Numéro de commande','Номер заказа'],
    order:['Order','طلب','Sipariş','Commande','Заказ'],
    line:['Order line','بند من الطلب','Sipariş satırı','Ligne de commande','Позиция заказа'],
    search:['Search','بحث','Ara','Rechercher','Найти'],
    empty:['No matching production orders.','ما في طلبات تصنيع مطابقة.','Eşleşen üretim siparişi yok.','Aucune commande de fabrication correspondante.','Подходящих производственных заказов нет.'],
    unnamed:['Unnumbered order','طلب بدون رقم','Numarasız sipariş','Commande sans numéro','Заказ без номера'],
    model:['Model','الموديل','Model','Modèle','Модель'],
    qty:['Qty','الكمية','Adet','Qté','Кол-во'],
    status:['Status','الحالة','Durum','État','Статус'],
    pending:['Pending','بانتظار البدء','Bekliyor','En attente','Ожидает'],
    in_progress:['In production','قيد التصنيع','Üretimde','En fabrication','В работе'],
    completed:['Completed','مكتمل','Tamamlandı','Terminé','Готово'],
    all:['All lines','كل البنود','Tüm satırlar','Toutes les lignes','Все позиции'],
    noLines:['No lines at this stage.','ما في بنود بهالحالة.','Bu aşamada satır yok.','Aucune ligne à ce stade.','На этом этапе позиций нет.'],
    filter:['Filter by line status','تصفية حسب حالة البند','Satır durumuna göre filtrele','Filtrer par état de ligne','Фильтр по статусу позиции'],
    summary:['Mark’s line summary','ملخّص مارك للبنود','Mark’ın satır özeti','Résumé des lignes par Mark','Сводка Марка по позициям'],
    follow:['Follow up on','تابع تصنيع','Üretimini takip et','Fabrication à suivre','Проверить ход работы'],
    start:['Waiting to start','بانتظار بدء تصنيع','Başlaması bekleniyor','En attente de démarrage','Ожидает начала'],
    finished:['Every listed line is complete.','كل البنود المعروضة خلصت.','Listelenen tüm satırlar tamamlandı.','Toutes les lignes affichées sont terminées.','Все перечисленные позиции готовы.'],
    addOrder:['Attach whole order','إرفاق الطلب كامل','Tüm siparişi ekle','Joindre toute la commande','Прикрепить весь заказ'],
    addLine:['Attach line','إرفاق البند','Satırı ekle','Joindre la ligne','Прикрепить позицию'],
    chooseLine:['Choose line','اختيار بند','Satır seç','Choisir la ligne','Выбрать позицию'],
    previous:['Previous orders','الطلبات السابقة','Önceki siparişler','Commandes précédentes','Предыдущие заказы'],
    more:['More orders','طلبات إضافية','Diğer siparişler','Autres commandes','Ещё заказы'],
    back:['Back to orders','الرجوع للطلبات','Siparişlere dön','Retour aux commandes','К заказам'],
    unavailable:['Production details unavailable.','تفاصيل التصنيع غير متاحة.','Üretim ayrıntıları kullanılamıyor.','Détails de fabrication indisponibles.','Данные производства недоступны.'],
    staleDraft:['The order is unavailable. Your draft is here. Remove the attachment or choose a current order.','الطلب ما عاد متاح. مسودتك لسه هون. احذف المرفق أو اختار طلب حالي.','Sipariş artık kullanılamıyor. Taslağınız burada. Eki kaldırın veya güncel bir sipariş seçin.','La commande est indisponible. Votre brouillon est conservé. Retirez la pièce jointe ou choisissez une commande active.','Заказ недоступен. Черновик сохранён. Удалите вложение или выберите актуальный заказ.'],
    offlineDraft:['Connect to send this order. Your draft is here.','اتصل بالإنترنت لتبعت الطلب. مسودتك لسه هون.','Siparişi göndermek için internete bağlanın. Taslağınız burada.','Connectez-vous pour envoyer la commande. Votre brouillon est conservé.','Подключитесь к сети, чтобы отправить заказ. Черновик сохранён.'],
    groupType:['Group purpose','غرض المجموعة','Grubun amacı','Objet du groupe','Назначение группы'],
    general:['General conversation','محادثة عامة','Genel sohbet','Discussion générale','Общее обсуждение'],
    manufacturing:['Manufacturing','التصنيع','Üretim','Fabrication','Производство'],
    retry:['Retry','إعادة المحاولة','Yeniden dene','Réessayer','Повторить'],
    loading:['Loading…','عم يتم التحميل…','Yükleniyor…','Chargement…','Загрузка…']
  };
  root.WOWChatBrand?.localize?.(copy);
  const states=['completed','in_progress','pending'];

  function create({api,lang,room,me,roomNow,dialog,el,act,glyph,proforma,stage}){
    let alive=true,active=null,refreshPicker=null;
    const tr=key=>copy[key][Math.max(0,locales.indexOf(lang()))];
    let formatLang,formatter;
    function count(n){
      if(formatLang!==lang()||!formatter){formatLang=lang();formatter=new Intl.NumberFormat(formatLang,{numberingSystem:'latn',useGrouping:false});}
      return formatter.format(n);
    }
    const allowed=r=>alive&&r?.productionAllowed===true&&roomNow(r.id)&&api.can('chat.edit')&&api.can('manufacturing.view');
    const visible=r=>alive&&r?.productionAllowed===true&&api.can('manufacturing.view');
    const title=(state,number)=>tr(state==='line'?'line':'order')+' · '+(number||tr('unnamed'));
    function select(options,label){
      const node=el('select');node.setAttribute('aria-label',label);
      for(const key of options){const option=el('option',tr(key));option.value=key;node.append(option);}
      return node;
    }
    const online=()=>root.navigator?.onLine!==false&&!root.document.hidden&&!api.getConnection?.()?.offlineVerified&&!api.getSession?.()?.offlineVerified;
    const cards=new Map(),views=new Set();
    const mark=key=>glyph?.(key)||el('span',({sent:'✓',gallery:'▧',close:'×',packArrow:'›',order:'◇',clock:'◷'})[key]||'');
    // One page of visible models at a time. No invoice, photo URL or selection
    // is written to drafts, offline storage, messages or the global catalogue.
    const jobs=[];
    let running=0;
    function pump(){
      while(running<2&&jobs.length){
        const job=jobs.shift();if(!job.current())continue;
        running++;
        job.start().catch(()=>{}).finally(()=>{running--;pump();});
      }
    }
    function prune(){
      for(const view of views)if(!view.panel.isConnected)view.dispose();
      for(const [key,card] of cards)if(!card.node.isConnected)cards.delete(key);
    }
    function clearViews(){
      for(const view of views)view.dispose();
      cards.clear();jobs.length=0;
    }
    function photos(panel,order,invoiceId){
      const rid=room()?.id,controller=new AbortController(),signal=controller.signal;
      const valid=()=>!signal.aborted&&panel.isConnected&&roomNow(rid)&&visible(room())&&online()&&!api.isRevalidating?.();
      let lookup,timer;
      const slots=new Map(),duplicates=new Set(),seen=new Set();
      const pair=(name,qty)=>JSON.stringify([name,qty]);
      for(const line of order.lines){
        const key=pair(line.model,line.qty);if(seen.has(key))duplicates.add(key);seen.add(key);
      }
      // Feed messages deliberately omit invoice and line IDs. Never guess by
      // position, fuzzy name or an ambiguous / truncated order number.
      async function index(){
        const number=order.number;
        if(!number?.trim()||number.length>=180)return;
        let id=invoiceId;
        if(id===undefined){
          if(number.length>100)return;
          const list=await proforma('list',{query:number,offset:0},{signal});
          if(!valid()||list.more!==false||!Array.isArray(list.orders))return;
          const matches=list.orders.filter(o=>o.number===number);
          if(matches.length!==1||matches[0].review)return;
          id=matches[0].id;
        }
        if(!Number.isSafeInteger(id)&&!(typeof id==='string'&&id.length))return;
        const detail=await proforma('detail',{invoiceId:id},{signal});
        if(!valid()||detail.id!==id||detail.number!==number||detail.review||!Array.isArray(detail.lines))return;
        const result=new Map();
        for(const line of detail.lines){
          const key=pair(line.name,line.qty);
          const photo=line.hasPhoto===true&&line.key&&/^[a-f0-9]{64}$/.test(line.mediaVersion)?
            {invoiceId:id,key:line.key,mediaVersion:line.mediaVersion}:null;
          result.set(key,result.has(key)?null:{photo,
            dimensions:typeof line.dimensions==='string'?line.dimensions.trim().slice(0,240):'',
            color:typeof line.color==='string'?line.color.trim().slice(0,120):''});
        }
        return result;
      }
      function details(){
        if(!lookup){
          lookup=index().catch(()=>null);
          timer=setTimeout(()=>{lookup=null;},55000);
        }
        return lookup;
      }
      function drop(slot){
        const entry=slots.get(slot);if(!entry)return;
        if(entry.url)URL.revokeObjectURL(entry.url);
        clearTimeout(entry.timer);slot.replaceChildren(mark('gallery'));
        slot.disabled=true;slot.setAttribute('aria-hidden','true');slot.removeAttribute('aria-expanded');slot.removeAttribute('aria-label');
        slot.classList.remove('is-large');slot.onclick=null;slot.onkeydown=null;slots.delete(slot);observer?.unobserve(slot);
      }
      function enqueue(slot){
        const entry=slots.get(slot);if(!entry||entry.queued)return;
        const current=()=>valid()&&slot.isConnected&&slots.get(slot)===entry;
        entry.queued=true;
        jobs.push({current,start:async()=>{
          const ref=(await details())?.get(entry.key)?.photo;
          if(!ref||!current())return;
          const {image}=await proforma('photo',ref,{signal});
          if(typeof image!=='string'||!image.startsWith('blob:'))return;
          if(!current()){URL.revokeObjectURL(image);return;}
          entry.url=image;
          async function renew(){
            if(!current())return drop(slot);
            const bounds=slot.getBoundingClientRect();
            const inView=bounds.bottom>0&&bounds.top<root.innerHeight;
            const fresh=inView&&(await details())?.get(entry.key)?.photo;
            if(!current())return drop(slot);
            if(fresh&&fresh.invoiceId===ref.invoiceId&&fresh.key===ref.key&&fresh.mediaVersion===ref.mediaVersion){
              entry.timer=setTimeout(renew,60000);return;
            }
            drop(slot);
            if(!inView||fresh){
              slots.set(slot,{key:entry.key,model:entry.model});
              if(observer)observer.observe(slot);else if(inView)enqueue(slot);
            }
          }
          entry.timer=setTimeout(renew,60000);
          const pic=el('img');pic.alt='';pic.decoding='async';pic.draggable=false;
          pic.onerror=()=>drop(slot);
          pic.onload=()=>{
            if(!current()){drop(slot);return;}
            slot.replaceChildren(pic);slot.disabled=false;slot.removeAttribute('aria-hidden');
            function expand(large){
              slot.classList.toggle('is-large',large);
              slot.setAttribute('aria-expanded',String(large));
              slot.setAttribute('aria-label',tr(large?'collapse':'zoom')+' · '+entry.model);
            }
            expand(false);slot.onclick=()=>{slot.focus({preventScroll:true});expand(!slot.classList.contains('is-large'));};
            slot.onkeydown=e=>{if(e.key==='Escape'&&slot.classList.contains('is-large')){e.preventDefault();e.stopPropagation();expand(false);}};
          };
          pic.src=image;
        }});
        pump();
      }
      const observer=proforma&&root.IntersectionObserver?new IntersectionObserver(entries=>{
        for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);enqueue(e.target);}
      }):null;
      const specs=new Set();
      function reset(){
        for(const slot of slots.keys())drop(slot);
        for(const spec of specs){clearTimeout(spec.timer);spec.node.replaceChildren();}
        specs.clear();
      }
      const view={panel,dispose(){controller.abort();observer?.disconnect();clearTimeout(timer);reset();lookup=null;views.delete(view);}};
      views.add(view);
      return {reset,async describe(line,node){
        const key=pair(line.model,line.qty);
        const spec={node};specs.add(spec);
        async function show(){
          const safe=proforma&&line.model?.trim()&&line.model.length<180&&!duplicates.has(key);
          await Promise.resolve();
          if(!specs.has(spec)||!valid()||!node.isConnected){node.replaceChildren();return;}
          const info=safe&&(await details())?.get(key);
          if(!specs.has(spec))return;
          if(!valid()||!node.isConnected){node.replaceChildren();return;}
          const size=el('bdi',info?.dimensions||tr('noSpecs'));
          if(/^[0-9٠-٩]/.test(info?.dimensions||''))size.dir='ltr';
          const color=el('span',tr('shade')+' · ');color.append(el('bdi',info?.color||'—'));
          node.replaceChildren(size,color);
          if(info)spec.timer=setTimeout(()=>{if(node.hidden){node.replaceChildren();specs.delete(spec);}else show();},60000);
        }
        await show();
      },slot(line){
        const btn=el('button',null,'wf-prod-photo');btn.type='button';btn.disabled=true;btn.setAttribute('aria-hidden','true');btn.append(mark('gallery'));
        const key=pair(line.model,line.qty);
        if(proforma&&line.model?.trim()&&line.model.length<180&&!duplicates.has(key)){
          slots.set(btn,{key,model:line.model});
          if(observer)observer.observe(btn);else queueMicrotask(()=>enqueue(btn));
        }
        return btn;
      }};
    }
    const pieces=lines=>count(lines.reduce((sum,line)=>sum+BigInt(line.qty),0n));
    function table(order,{attach,invoiceId,state}){
      const lines=order.lines,panel=el('div',null,'wf-production-lines'),media=photos(panel,order,invoiceId);
      const grid=el('table'),body=el('tbody'),tools=el('div',null,'wf-prod-tools');
      const filter=select(['all',...states],tr('filter')),search=el('input'),paging=el('div',null,'wf-production-pager');
      const indices=new Map(lines.map((line,i)=>[line,i]));
      const chosen=new Set(),buttons=new Map(),tray=el('div',null,'wf-prod-selection');
      const perPage=attach?6:3;
      let only=false;
      // No line IDs in a feed. Keep picks on status-only refreshes,
      // clearing them on any change to the ordered model/quantity list.
      const shape=attach?null:JSON.stringify([order.number,lines.map(line=>[line.model,line.qty])]);
      if(!attach&&state.shape===shape)for(const i of state.chosen||[])chosen.add(lines[i]);
      if(!attach){state.shape=shape;only=!!state.only&&chosen.size>0;}
      grid.setAttribute('aria-label',tr('model'));grid.append(body);
      filter.value=state.filter;
      search.type='search';search.placeholder=tr('search');search.value=state.query;search.maxLength=100;
      search.setAttribute('aria-label',tr('findModel'));
      const summary=el('div',null,'wf-production-summary');
      const mode=act(tr('specs'),()=>{
        state.specs=!state.specs;
        flip();state.onMode?.();
      },'wf-prod-mode');
      mode.setAttribute('aria-label',tr('specsLabel'));mode.title=tr('specsLabel');
      const rowsOnPage=new Map();
      function flip(){
        const active=!!state.specs;
        mode.setAttribute('aria-pressed',String(active));
        for(const [line,{button,info,details,label}] of rowsOnPage){
          info.hidden=active;details.hidden=!active;
          if(active&&!details.childElementCount){
            details.textContent=tr('loading');
            media.describe(line,details);
          }
          button.setAttribute('aria-label',label);
        }
      }
      if(lines.length>1){
        const done=lines.filter(l=>l.status==='completed').length;
        const label=el('span',tr('completed')+' '),progress=el('progress');
        label.append(el('bdi',count(done)+' / '+count(lines.length)));
        progress.max=lines.length;progress.value=done;progress.setAttribute('aria-label',tr('completed'));
        summary.append(label,el('span',tr('units')+' '+pieces(lines)),progress);panel.append(summary);
        for(const option of filter.options)if(option.value!=='all'){
          option.textContent+=' · '+count(lines.filter(l=>l.status===option.value).length);
        }
        tools.append(filter);
        if(lines.length>perPage)tools.prepend(search);
        panel.append(tools);
      }
      const caption=el('span'),show=act(tr('only'),()=>{only=!only;state.page=0;draw();});
      const clear=act('',()=>{const first=buttons.values().next().value;chosen.clear();if(only){only=false;state.page=0;draw();}else update();(buttons.values().next().value||first||filter).focus({preventScroll:true});});
      caption.setAttribute('role','status');clear.setAttribute('aria-label',tr('reset'));clear.title=tr('reset');clear.append(mark('close'));
      tray.append(caption,show,clear);panel.prepend(tray);panel.append(grid,paging);
      if(attach)panel.prepend(mode);else panel.modeButton=mode;
      function update(){
        for(const [line,b] of buttons)b.setAttribute('aria-pressed',String(chosen.has(line)));
        if(!attach)state.chosen=Array.from(chosen,line=>indices.get(line));
        tray.hidden=!chosen.size||lines.length===1;
        caption.textContent=tr('chosen')+' '+count(chosen.size)+' · '+tr('units')+' '+pieces([...chosen]);
        show.hidden=lines.length===1;show.textContent=tr(only?'all':'only');show.setAttribute('aria-pressed',String(only));
        state.only=only;summary.hidden=!tray.hidden;filter.disabled=search.disabled=only;
      }
      function toggle(line){
        if(chosen.has(line))chosen.delete(line);else chosen.add(line);
        if(only){
          if(!chosen.size)only=false;
          draw();(buttons.values().next().value||filter).focus({preventScroll:true});
        }else update();
      }
      function draw(){
        media.reset();buttons.clear();rowsOnPage.clear();body.replaceChildren();paging.replaceChildren();
        const needle=state.query.trim().toLocaleLowerCase(lang());
        const rows=only?lines.filter(l=>chosen.has(l)):lines.filter(line=>(state.filter==='all'||state.filter===line.status)&&
          (!needle||line.model.toLocaleLowerCase(lang()).includes(needle)));
        state.page=Math.max(0,Math.min(state.page,Math.ceil(rows.length/perPage)-1));
        const start=state.page*perPage;
        for(const line of rows.slice(start,start+perPage)){
          const row=el('tr'),cell=el('td'),wrap=el('div',null,'wf-prod-item');
          const model=el('bdi',line.model||'—','wf-prod-model'),qty=el('span',tr('qty')+' '+count(line.qty),'wf-prod-qty');
          const status=el('span',tr(line.status),'wf-production-state');status.dataset.state=line.status;
          const button=act('',()=>attach?attach(line):toggle(line),'wf-prod-model-button');
          const flag=el('span',null,'wf-prod-flag');flag.append(mark(attach?'attach':'sent'));flag.setAttribute('aria-hidden','true');
          button.setAttribute('aria-label',[tr(attach?'addLine':'selectModel'),model.textContent,qty.textContent,status.textContent].join(' · '));
          const info=el('span',null,'wf-prod-info'),details=el('span',null,'wf-prod-specs');
          info.append(qty,status);
          details.setAttribute('aria-live','polite');
          rowsOnPage.set(line,{button,info,details,label:button.getAttribute('aria-label')});
          button.append(model,info,details,flag);
          if(!attach)buttons.set(line,button);
          wrap.append(media.slot(line),button);cell.append(wrap);row.append(cell);body.append(row);
        }
        if(!rows.length){
          const row=el('tr'),cell=el('td',tr(needle?'none':'noLines'),'wf-prod-empty');row.append(cell);body.append(row);
        }
        if(rows.length>perPage){
          const step=delta=>{
            const btn=act('',()=>{
              state.page+=delta;draw();
              const keys=paging.querySelectorAll('button'),target=keys[delta<0?0:1];
              (target.disabled?keys[delta<0?1:0]:target).focus({preventScroll:true});
            });
            btn.className=delta<0?'wf-prod-prev':'wf-prod-next';btn.append(mark('packArrow'));
            btn.setAttribute('aria-label',tr(delta<0?'prevPage':'nextPage'));
            btn.disabled=delta<0?!start:start+perPage>=rows.length;return btn;
          };
          const range=el('bdi',count(start+1)+'–'+count(Math.min(rows.length,start+perPage))+' / '+count(rows.length));
          range.setAttribute('role','status');paging.append(step(-1),range,step(1));
        }
        update();flip();
      }
      filter.onchange=()=>{state.filter=filter.value;state.page=0;draw();};
      search.oninput=()=>{state.query=search.value;state.page=0;draw();};
      draw();return panel;
    }
    function render(message){
      if(!message?.production)return null;
      const live=message.production,key=message.roomId+'/'+message.id;
      const card=el('section',null,'wf-production-card');
      if(!online()||!visible(room())||!roomNow(message.roomId)||!live.available||!Array.isArray(live.lines)||!live.lines.length){
        cards.delete(key);card.append(el('p',tr('unavailable')));return card;
      }
      const previous=cards.get(key),stamp=JSON.stringify([lang(),live]);
      if(previous?.stamp===stamp)return previous.node;
      const state=previous?.state||{filter:'all',query:'',page:0};
      if(live.lines.length===1)state.filter='all';
      if(live.lines.length<=3)state.query='';
      const heading=el('strong',null,'wf-prod-title');
      const badge=el('span',null,'wf-prod-mascot');
      const mood=live.lines.every(l=>l.status==='completed')?'hooray':live.lines.some(l=>l.status==='in_progress')?'nod':'curious';
      const paint=play=>badge.replaceChildren(root.WFChatStickers?.badge?.(root.document,state.specs?'think':mood,lang(),play)||mark('order'));
      state.onMode=()=>paint(true);paint(false);
      const name=el('span',tr(live.scope==='line'?'line':'order')+' ');name.append(el('bdi',live.number||tr('unnamed')));
      heading.append(badge,name);
      const list=table(live,{state});card.append(heading,list.modeButton,list);
      cards.set(key,{node:card,state,stamp});return card;
    }

    async function validateStaged(roomId,descriptor){
      if(!roomNow(roomId)||!allowed(room())||!descriptor?.ref)return {valid:false};
      try{
        if(!online())return {unknown:true};
        const ref=descriptor.ref,data=await api.request('chat.production.order',{roomId,ref});
        if(!roomNow(roomId)||!allowed(room())||!data?.available)return {valid:false};
        if(!online())return {unknown:true};
        if(ref.lineId===undefined)return {valid:true,label:title('order',data.number)};
        const line=data.lines?.find(item=>item.id===ref.lineId);
        return line?{valid:true,label:title('line',data.number)+' · '+(line.model||'—')}:{valid:false};
      }catch(error){
        return [401,403].includes(error?.status)||['INVALID_PRODUCTION_UNAVAILABLE','ACCESS_DENIED','PERMISSION_DENIED','AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED'].includes(error?.code)
          ?{valid:false}:{unknown:true};
      }
    }
    function refresh({online:connected=true}={}){const ok=connected&&online();if(!ok)clearViews();return refreshPicker?.(ok);}
    const offline=()=>refresh({online:false});
    root.addEventListener('offline',offline);
    root.addEventListener('pagehide',offline);
    function open(r){
      if(!allowed(r))return;
      active?.close();const {d,body}=dialog(tr('pick'));active=d;d.classList.add('wf-production-picker');
      let sequence=0,query='',offset=0,selected=null,signature=null,results=null,loading=false;
      let state;
      const current=()=>alive&&d.open&&active===d&&roomNow(r.id)&&allowed(room());
      d.addEventListener('close',()=>{
        sequence++;if(active===d){active=null;refreshPicker=null;}
        selected=null;signature=null;body.replaceChildren();prune();
      },{once:true});
      function report(){
        signature=null;results=null;body.replaceChildren(el('p',tr('unavailable')),act(tr('retry'),()=>list()));prune();
      }
      async function choose(ref){
        if(!current()||!online())return;
        const seq=++sequence;loading=true;signature=null;body.replaceChildren(el('p',tr('loading')));prune();
        const check=await validateStaged(r.id,{ref});
        if(seq!==sequence||!current())return;
        loading=false;
        if(!check.valid||!online()){report();return;}
        d.close();stage({ref,label:check.label});
      }
      async function detail(ref,background=false){
        if(!current())return;
        const seq=++sequence;loading=true;selected=ref;results=null;
        if(!background)state={filter:'all',query:'',page:0};
        if(!background){signature=null;body.replaceChildren(el('p',tr('loading')));prune();}
        try{
          const result=await api.request('chat.production.order',{roomId:r.id,ref});
          if(!current()||seq!==sequence)return;
          if(!online()){report();return;}
          if(!result?.available||!result.lines?.length){report();return;}
          const stamp=JSON.stringify(result);if(signature===stamp)return;signature=stamp;
          if(result.lines.length===1)state.filter='all';
          if(result.lines.length<=6)state.query='';
          const attach=line=>choose({...ref,lineId:line.id});
          body.replaceChildren(act(tr('back'),()=>list()),el('h4',title('order',result.number)),table(result,{attach,state,invoiceId:ref.invoiceId}),
            act(tr('addOrder'),()=>choose(ref),'wf-collab-primary'));prune();
        }catch{if(current()&&seq===sequence)report();}
        finally{if(seq===sequence)loading=false;}
      }
      async function list(background=false){
        if(!current())return;
        const seq=++sequence;loading=true;selected=null;
        if(!background||!results){
          signature=null;
          const form=el('form',null,'wf-production-search'),input=el('input'),submit=el('button',tr('search'));
          input.type='search';input.maxLength=100;input.placeholder=tr('number');input.setAttribute('aria-label',tr('number'));input.value=query;
          submit.type='submit';form.append(input,submit);
          form.onsubmit=e=>{e.preventDefault();query=input.value.trim();offset=0;list();};
          results=el('div',null,'wf-production-orders');body.replaceChildren(form,results);prune();results.append(el('p',tr('loading')));
        }
        try{
          const data=await api.request('chat.production.orders',{roomId:r.id,query,offset});
          if(!current()||seq!==sequence)return;
          if(!online()){report();return;}
          const stamp=JSON.stringify(data);if(signature===stamp)return;signature=stamp;
          results.replaceChildren();
          for(const row of data.orders)results.append(act(row.number||tr('unnamed'),()=>detail(row.ref)));
          if(!data.orders.length)results.append(el('p',tr('empty')));
          const pager=el('div',null,'wf-production-pager');
          if(offset>0)pager.append(act(tr('previous'),()=>{offset=Math.max(0,offset-25);return list();}));
          if(data.more)pager.append(act(tr('more'),()=>{offset+=25;return list();}));
          if(pager.children.length)results.append(pager);
        }catch{if(current()&&seq===sequence)report();}
        finally{if(seq===sequence)loading=false;}
      }
      refreshPicker=online=>{
        if(!d.open||active!==d)return;
        if(!current()){d.close();return;}
        if(!online){sequence++;loading=false;report();return;}
        if(!loading)return selected?detail(selected,true):list(true);
      };
      refresh();
    }
    function configureGroup(body,existing){
      if(existing&&existing.kind!=='group'||!(me()?.owner===true||me()?.role==='owner')||!api.can('chat.edit'))return ()=>({});
      const label=el('label',null,'wf-collab-field'),input=select(['general','manufacturing'],tr('groupType'));
      input.value=existing?.groupType||'general';label.append(el('span',tr('groupType')),input);body.append(label);
      return ()=>({groupType:input.value});
    }
    function sendError(error){
      if(error?.code==='INVALID_PRODUCTION_UNAVAILABLE')return tr('staleDraft');
      return error?.code==='NETWORK'||error?.code==='OFFLINE_NOT_CACHED'?tr('offlineDraft'):'';
    }
    return {render,prune,configureGroup,sendError,refresh,validateStaged,unavailableLabel:()=>tr('unavailable'),choice:r=>allowed(r)?act(tr('pick'),()=>open(r)):null,
      permissionsChanged(){active?.close();clearViews();},dispose(){alive=false;active?.close();active=null;refreshPicker=null;clearViews();root.removeEventListener('offline',offline);root.removeEventListener('pagehide',offline);}};
  }
  root.WFChatProduction=Object.freeze({create});
})(typeof window==='object'?window:globalThis);
