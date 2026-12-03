(function(root){
  'use strict';
  const locales=['ar','en','tr','fr','ru'];
  const copy={
    title:['وضع مارك الذكي','Mark Smart Mode','Mark akıllı mod','Mode intelligent Mark','Умный режим Mark'],
    deliveries:['متابعة التسليم','Delivery follow-up','Teslimat takibi','Suivi des livraisons','Контроль доставок'],
    hint:['مواعيد التسليم المسجّلة في الفواتير المفتوحة.','Delivery dates saved on open invoices.','Açık faturalarda kayıtlı teslimat tarihleri.','Dates de livraison des factures ouvertes.','Даты доставки из открытых счетов.'],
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
  const text=(key,lang)=>copy[key][Math.max(0,locales.indexOf(lang))];
  function render(host,{allowed,view,read,open,lang}){
    const doc=host.ownerDocument;
    const t=key=>text(key,lang());
    const filters=doc.createElement('div'),target=doc.createElement('div');
    let filter='all',limit=24;
    const node=(tag,value,cls)=>{const item=doc.createElement(tag);if(value)item.textContent=value;if(cls)item.className=cls;return item;};
    function button(value,action,cls){
      const item=node('button',value,cls);item.type='button';item.onclick=action;return item;
    }
    filters.className='wf-chat-smart-filters';filters.setAttribute('role','group');filters.setAttribute('aria-label',t('deliveries'));
    target.className='wf-chat-smart-rows';target.setAttribute('role','list');
    const note=node('p',t('hint'));
    const content=node('section',null,'wf-chat-smart-content');
    const header=node('header',null,'wf-chat-smart-head');
    header.append(node('h2',t('deliveries')),button(t('refresh'),()=>draw(),'wf-chat-smart-refresh'));
    const feedback=node('p');feedback.setAttribute('role','status');
    content.append(header,note,filters,target,feedback);host.replaceChildren(content);
    const controls=Object.fromEntries(lists.map(key=>{
      const item=button(t(key),()=>{filter=key;limit=24;draw();});
      filters.append(item);return [key,item];
    }));
    function data(){
      if(!allowed())return null;
      const invoices=read();
      return Array.isArray(invoices)?pending(invoices,civilDate(new Date())):null;
    }
    function draw(){
      if(!view())return;
      target.replaceChildren();
      const rows=data();
      for(const key of lists){
        controls[key].setAttribute('aria-pressed',String(key===filter));
        controls[key].disabled=!rows;
        const count=rows?rows.filter(row=>key==='all'||row.state===key).length:0;
        controls[key].textContent=t(key)+(rows?' · '+Intl.NumberFormat(lang()).format(count):'');
      }
      if(!rows){target.append(node('p',t('unavailable')));return;}
      const selected=filter==='all'?rows:rows.filter(row=>row.state===filter);
      if(!selected.length){target.append(node('p',t('empty')));return;}
      const date=new Intl.DateTimeFormat(lang(),{dateStyle:'medium',timeZone:'UTC'});
      for(const row of selected.slice(0,limit)){
        const card=node('article',null,'wf-chat-smart-order');card.setAttribute('role','listitem');
        const label=node('strong',row.number||t('untitled'));label.dir='auto';
        const due=node('time',date.format(new Date(row.date+'T00:00:00Z')));due.dateTime=row.date;
        const details=node('div',null,'wf-chat-smart-meta');
        const badge=node('span',t(row.state),'wf-chat-smart-state');badge.dataset.state=row.state;
        details.append(label,due,badge);
        const actions=node('div',null,'wf-chat-smart-actions');
        actions.append(button(t('invoice'),()=>{
          if(view()&&data()?.some(item=>item.id===row.id))open(row.id);
        }));
        if(root.navigator?.clipboard?.writeText)actions.append(button(t('copy'),async()=>{
          const live=view()&&data()?.find(item=>item.id===row.id);
          if(!live)return;
          const at=date.format(new Date(live.date+'T00:00:00Z'));
          const message=[t('reminder'),live.number||t('untitled'),at,t(live.state)].join(' · ');
          try{await root.navigator.clipboard.writeText(message);if(view())feedback.textContent=t('copied');}
          catch{if(view())feedback.textContent=t('copyFailed');}
        }));
        card.append(details,actions);
        target.append(card);
      }
      if(selected.length>limit)target.append(button(t('more'),()=>{limit+=24;draw();}));
    }
    draw();
  }
  const api=Object.freeze({pending,render,text});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WFChatDelivery=api;
})(globalThis);
