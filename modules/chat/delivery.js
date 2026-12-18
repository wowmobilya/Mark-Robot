(function(root){
  'use strict';
  const locales=['ar','en','tr','fr','ru'];
  const copy={
    title:['وضع مارك الذكي','Mark Smart Mode','Mark akıllı mod','Mode intelligent Mark','Умный режим Mark'],
    deliveries:['متابعة التسليم','Delivery follow-up','Teslimat takibi','Suivi des livraisons','Контроль доставок'],
    hint:['مواعيد التسليم المسجّلة في الفواتير المفتوحة.','Delivery dates saved on open invoices.','Açık faturalarda kayıtlı teslimat tarihleri.','Dates de livraison des factures ouvertes.','Даты доставки из открытых счетов.'],
    search:['ابحث برقم الفاتورة','Search by invoice number','Fatura numarasıyla ara','Rechercher par numéro de facture','Поиск по номеру счёта'],
    noMatch:['ما في فواتير مطابقة للبحث.','No invoices match this search.','Aramayla eşleşen fatura yok.','Aucune facture ne correspond à la recherche.','Нет счетов, соответствующих поиску.'],
    all:['الكل','All','Tümü','Tout','Все'],
    overdue:['متأخرة','Overdue','Gecikmiş','En retard','Просроченные'],
    today:['اليوم','Today','Bugün','Aujourd’hui','Сегодня'],
    upcoming:['قادمة','Upcoming','Yaklaşan','À venir','Предстоящие'],
    empty:['ما في تسليمات ضمن هالقائمة.','There are no deliveries in this view.','Bu görünümde teslimat yok.','Aucune livraison dans cette vue.','В этом списке нет доставок.'],
    unavailable:['تعذّرت قراءة الفواتير من مساحة العمل.','Could not read the workspace invoices.','Çalışma alanı faturaları okunamadı.','Impossible de lire les factures.','Не удалось прочитать счета.'],
    refresh:['تحديث القائمة','Refresh list','Listeyi yenile','Actualiser la liste','Обновить список'],
    more:['عرض المزيد','Show more','Daha fazla göster','Afficher plus','Показать ещё'],
    copy:['نسخ نص التذكير','Copy reminder','Hatırlatmayı kopyala','Copier le rappel','Копировать напоминание'],
    copied:['تم نسخ نص التذكير.','Reminder copied.','Hatırlatma kopyalandı.','Rappel copié.','Напоминание скопировано.'],
    copyFailed:['تعذّر نسخ التذكير.','Could not copy the reminder.','Hatırlatma kopyalanamadı.','Impossible de copier le rappel.','Не удалось скопировать напоминание.'],
    reminder:['تذكير بالتسليم.','Delivery reminder.','Teslimat hatırlatması.','Rappel de livraison.','Напоминание о доставке.'],
    invoice:['عرض الفاتورة','View invoice','Faturayı görüntüle','Voir la facture','Просмотреть счёт'],
    untitled:['فاتورة بدون رقم','Unnumbered invoice','Numarasız fatura','Facture sans numéro','Счёт без номера']
  };
  const lists=['all','overdue','today','upcoming'];
  const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
  function civilDate(date){
    return [String(date.getFullYear()).padStart(4,'0'),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }
  function validDate(date){
    if(typeof date!=='string'||!dayPattern.test(date))return false;
    const parsed=new Date(date+'T00:00:00Z');
    return Number.isFinite(parsed.getTime())&&parsed.toISOString().startsWith(date);
  }
  function pending(invoices,today){
    return invoices.filter(invoice=>invoice&&invoice.id!=null&&!invoice.archived&&!invoice.delivered&&!invoice.deliveredAt&&validDate(invoice.deliveryDate))
      .map(invoice=>({id:invoice.id,number:String(invoice.invNo||invoice.name||''),date:invoice.deliveryDate,
        state:invoice.deliveryDate<today?'overdue':invoice.deliveryDate===today?'today':'upcoming'}))
      .sort((first,second)=>first.date.localeCompare(second.date));
  }
  function searchKey(value){
    return value.normalize('NFKC').replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16)).trim().toLowerCase();
  }
  root.WOWChatBrand?.localize?.(copy);
  const text=(key,lang)=>copy[key][Math.max(0,locales.indexOf(lang))];
function render(host,{allowed,view,read,open,lang}){
    const doc=host.ownerDocument;
    const t=key=>text(key,lang());
    const number=new Intl.NumberFormat(lang(),{numberingSystem:'latn'});
    const date=new Intl.DateTimeFormat(lang(),{numberingSystem:'latn',dateStyle:'medium',timeZone:'UTC'});
    let filter='all',limit=24,lastView,midnightTimer;
    function node(tag,value,cls){
      const item=doc.createElement(tag);if(value)item.textContent=value;if(cls)item.className=cls;return item;
    }
    function button(value,action){
      const item=node('button',value);item.type='button';item.onclick=action;return item;
    }
    const filters=node('div',null,'wf-chat-smart-filters');
    filters.setAttribute('role','group');filters.setAttribute('aria-label',t('deliveries'));
    const target=node('div',null,'wf-chat-smart-rows');
    const content=node('section',null,'wf-chat-smart-content');
    const header=node('header',null,'wf-chat-smart-head');
    header.append(node('h2',t('deliveries')),button(t('refresh'),()=>draw()));
    const feedback=node('p');feedback.setAttribute('role','status');
    const search=node('input',null,'wf-chat-smart-search');
    search.type='search';search.maxLength=120;search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    search.addEventListener('input',()=>{limit=24;draw();});
    content.append(header,node('p',t('hint')),search,filters,feedback,target);host.replaceChildren(content);
    const controls=Object.fromEntries(lists.map(key=>{
      const item=button(t(key),()=>{filter=key;limit=24;draw();});
      filters.append(item);return [key,item];
    }));
    function data(){
      if(!allowed())return null;
      const invoices=read();
      return Array.isArray(invoices)?pending(invoices,civilDate(new Date())):null;
    }
    const currentRow=id=>view()&&data()?.find(item=>item.id===id);
    const formatDate=iso=>date.format(new Date(iso+'T00:00:00Z'));
    function orderCard(row){
      const card=node('article',null,'wf-chat-smart-order');card.setAttribute('role','listitem');
      const label=node('strong',row.number||t('untitled'));label.dir='auto';
      const due=node('time',formatDate(row.date));due.dateTime=row.date;
      const details=node('div',null,'wf-chat-smart-meta');
      const badge=node('span',t(row.state),'wf-chat-smart-state');badge.dataset.state=row.state;
      details.append(label,due,badge);
      const actions=node('div',null,'wf-chat-smart-actions');
      const invoice=button(t('invoice'),()=>{if(currentRow(row.id))open(row.id);});
      invoice.dataset.deliveryAction='invoice:'+row.id;
      actions.append(invoice);
      if(root.navigator?.clipboard?.writeText){
        const copyButton=button(t('copy'),async()=>{
          const live=currentRow(row.id);
          if(!live)return;
          const message=[t('reminder'),live.number||t('untitled'),formatDate(live.date),t(live.state)].join(' · ');
          try{await root.navigator.clipboard.writeText(message);if(view())feedback.textContent=t('copied');}
          catch{if(view())feedback.textContent=t('copyFailed');}
        });
        copyButton.dataset.deliveryAction='copy:'+row.id;
        actions.append(copyButton);
      }
      card.append(details,actions);
      return card;
    }
    function draw(){
      if(!view())return;
      const rows=data(),query=searchKey(search.value);
      const matching=rows?.filter(row=>!query||searchKey(row.number).includes(query));
      const selected=matching?.filter(row=>filter==='all'||row.state===filter);
      const viewKey=JSON.stringify([filter,query,limit,matching]);
      if(viewKey===lastView)return;
      lastView=viewKey;
      feedback.textContent='';
      const focus=target.contains(doc.activeElement)?doc.activeElement.dataset.deliveryAction:null;
      target.replaceChildren();
      search.disabled=!rows;
      const counts={all:matching?.length||0,overdue:0,today:0,upcoming:0};
      for(const row of matching||[])counts[row.state]++;
      for(const key of lists){
        controls[key].setAttribute('aria-pressed',String(key===filter));
        controls[key].disabled=!rows;
        controls[key].textContent=t(key)+(rows?' · '+number.format(counts[key]):'');
      }
      if(selected?.length){
        const list=node('div',null,'wf-chat-smart-list');list.setAttribute('role','list');
        list.append(...selected.slice(0,limit).map(orderCard));
        target.append(list);
        if(selected.length>limit){
          const more=button(t('more'),()=>{
            const previous=limit;
            limit+=24;draw();
            target.querySelectorAll('.wf-chat-smart-order')[previous]?.querySelector('button')?.focus();
          });
          more.dataset.deliveryAction='more';
          target.append(more);
        }
      }else target.append(node('p',t(!rows?'unavailable':query?'noMatch':'empty')));
      if(focus){
        const restored=Array.from(target.querySelectorAll('[data-delivery-action]')).find(item=>item.dataset.deliveryAction===focus);
        const fallback=root.WFChat?.needsFieldTap?.()?controls[filter]:search;
        (restored||(rows?fallback:host.closest('.wf-chat-settings-page')?.querySelector('.wf-chat-settings-back')))?.focus({preventScroll:true});
      }
    }
    function refreshDate(){
      clearTimeout(midnightTimer);
      draw();
      const now=new Date(),tomorrow=new Date(now);
      tomorrow.setHours(24,0,0,0);
      midnightTimer=setTimeout(refreshDate,tomorrow-now+100);
    }
    const onData=event=>{
      if(!Array.isArray(event.detail?.stores)||event.detail.stores.includes('invoices'))draw();
    };
    const onVisibility=()=>{if(!doc.hidden)refreshDate();};
    root.addEventListener('wf-cloud-data-change',onData);
    root.addEventListener('focus',refreshDate);
    doc.addEventListener('visibilitychange',onVisibility);
    refreshDate();
    return ()=>{
      clearTimeout(midnightTimer);
      root.removeEventListener('wf-cloud-data-change',onData);
      root.removeEventListener('focus',refreshDate);
      doc.removeEventListener('visibilitychange',onVisibility);
    };
  }
  const api=Object.freeze({pending,render,text,civilDate});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WFChatDelivery=api;
})(globalThis);
