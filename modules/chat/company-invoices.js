(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'],size=25;
  const labels={
    search:['رقم الفاتورة أو العميل','Invoice number or customer','Fatura no. veya müşteri','N° de facture ou client','Номер счёта или клиент'],
    previous:['السابق','Previous','Önceki','Précédente','Назад'],
    next:['التالي','Next','Sonraki','Suivante','Далее'],
    page:['صفحة','Page','Sayfa','Page','Страница'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    loading:['جارٍ تحميل الفواتير…','Loading invoices…','Faturalar yükleniyor…','Chargement des factures…','Загрузка счетов…'],
    due:['الاستحقاق','Due','Vade','Échéance','Срок оплаты'],
    empty:['لا توجد فواتير','No invoices','Fatura yok','Aucune facture','Нет счетов'],
    none:['لا توجد نتائج في هذه الصفحة','No matches on this page','Bu sayfada sonuç yok','Aucun résultat sur cette page','На странице нет совпадений'],
    failed:['تعذّر تحميل الفواتير','Unable to load invoices','Faturalar yüklenemedi','Impossible de charger les factures','Не удалось загрузить счета'],
    denied:['لا تملك صلاحية عرض الفواتير','Invoice access denied','Fatura erişimi reddedildi','Accès aux factures refusé','Нет доступа к счетам'],
    retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
    basis:['يشمل الرصيد الدفعات المسجّلة بتاريخ مستقبلي.','Balances include all recorded invoice payments, even future-dated ones.','Bakiyelere ileri tarihli olanlar dahil tüm kayıtlı fatura ödemeleri dahildir.','Le solde inclut tous les paiements enregistrés, même à date future.','Учтены все внесённые платежи по счёту, включая платежи с будущей датой.'],
    filter:['تصفية فواتير الصفحة','Filter invoices on this page','Sayfadaki faturaları filtrele','Filtrer les factures de cette page','Фильтр счетов на странице'],
    all:['كل الصفحة','All on page','Tüm sayfa','Toute la page','Все на странице'],
    credit:['رصيد لصالح العميل','Customer credit','Müşteri alacağı','Crédit client','В пользу клиента'],
    balance:['المتبقي','Balance','Kalan','Solde','Остаток'],
    paid:['مدفوعة','Paid','Ödendi','Payée','Оплачен'],
    overdue:['متأخرة','Overdue','Gecikmiş','En retard','Просрочен'],
    pending:['قيد السداد','Pending','Bekliyor','En attente','Ожидает оплаты'],
    review:['تحتاج مراجعة','Needs review','Kontrol gerekli','À vérifier','На проверке'],
    void:['ملغاة','Cancelled','İptal edildi','Annulée','Отменён'],
    draft:['مسودة','Draft','Taslak','Brouillon','Черновик']
  };
  function mount({body,api,allowed,lang,signal}){
    const index=Math.max(0,languages.indexOf(String(typeof lang==='function'?lang():lang).split('-')[0]));
    const locale=languages[index],t=key=>labels[key][index];
    const amount=new Intl.NumberFormat(locale,{numberingSystem:'latn',minimumFractionDigits:2,maximumFractionDigits:2});
    const date=new Intl.DateTimeFormat(locale,{numberingSystem:'latn',dateStyle:'medium',timeZone:'UTC'});
    const count=new Intl.NumberFormat(locale,{numberingSystem:'latn'}),lifetime=new AbortController();
    const events={signal:lifetime.signal};
    const node=(tag,cls,text)=>{
      const el=body.ownerDocument.createElement(tag);
      if(cls)el.className='wf-chat-company'+cls;
      if(text!=null)el.textContent=text;
      return el;
    };
    function button(key,action){
      const control=node('button');
      control.append(node('span','-command',t(key)));
      control.type='button';
      control.addEventListener('click',action,events);
      return control;
    }
    const doc=body.ownerDocument;
    let offset=0,items=null,more=false,request=null,reloadTimer=null,suspended=false,denied=false;
    const panel=node('section');
    panel.className='wf-chat-company';panel.lang=locale;panel.dir=locale==='ar'?'rtl':'ltr';
    const toolbar=node('div','-toolbar'),search=node('input'),status=node('p','-status');
    search.type='search';search.autocomplete='off';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    status.setAttribute('role','status');
    const previous=button('previous',()=>load(offset-size)),next=button('next',()=>load(offset+size));
    previous.hidden=next.hidden=true;
    const refresh=button('refresh',()=>load(offset));
    const tabs=node('div','-toolbar'),filter=node('select'),answer=node('div','-answer');
    filter.setAttribute('aria-label',t('filter'));
    for(const key of ['all','overdue','credit','pending','paid','review','draft','void']){
      const option=node('option',null,t(key));option.value=key;filter.append(option);
    }
    toolbar.append(search,previous,next);tabs.append(filter,refresh);
    panel.append(toolbar,tabs,node('p','-hint',t('basis')),status,answer);
    function clearPage(keepTyping=false){
      clearTimeout(reloadTimer);reloadTimer=null;
      const old=request;request=null;old?.abort();
      items=null;more=false;answer.replaceChildren();answer.removeAttribute('aria-busy');
      previous.disabled=next.disabled=refresh.disabled=filter.disabled=true;
      // Sync invalidates balances, but should not dismiss a mobile keyboard mid-search.
      if(!keepTyping||doc.activeElement!==search)search.disabled=true;
      status.textContent='';
    }
    function dispose(){
      if(lifetime.signal.aborted)return;
      lifetime.abort();clearPage();search.value='';panel.remove();
    }
    function authorized(){
      if(lifetime.signal.aborted)return false;
      if(!signal?.aborted&&api.isRevalidating?.()){suspend();return false;}
      if(!signal?.aborted&&allowed()===true)return !denied;
      const detail=body.closest('.wf-chat-settings-panel');
      dispose();if(detail?.open)detail.close?.();
      return false;
    }
    // The finance feed returns an overpaid invoice as paid with a negative remainder.
    // Treat uncertain totals and contradictory status/amount pairs as unconfirmed.
    function classify(row){
      const state=String(row.status).toLowerCase();
      if(['void','cancelled','canceled'].includes(state))return 'void';
      if(state==='draft')return 'draft';
      if(!['string','number'].includes(typeof row.remaining)||!/^-?\d+(?:\.\d{1,2}0*)?$/.test(row.remaining)||
         Math.abs(Number(row.remaining))>Number.MAX_SAFE_INTEGER/100||!/^[A-Z]{3}$/.test(row.currency))return 'review';
      const n=Number(row.remaining);
      if(state==='paid'&&n<=0)return n<0?'credit':'paid';
      return n>0&&(state==='overdue'||state==='pending')?state:'review';
    }
    function timeFor(value,prefix=''){
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
      const day=new Date(value);
      if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==value)return null;
      const time=node('time',null,prefix+date.format(day));time.dateTime=value;
      return time;
    }
    function line(row,key){
      const li=node('li'),details=node('div','-order-details'),summary=node('div','-order-details');
      const ref=node('strong',null,row.reference||'—'),customer=node('span',null,row.customer||'—');
      ref.dir=customer.dir='auto';details.append(ref,customer);
      const issued=timeFor(row.day);
      if(issued)details.append(issued);
      if(key==='pending'||key==='overdue'){
        const due=timeFor(row.due,t('due')+' ');
        if(due)summary.append(due);
      }
      if(key==='overdue')li.dataset.deliveryState='overdue';
      if(!['review','draft','void'].includes(key)){
        const credit=key==='credit',balance=node('span',null,t(credit?'credit':'balance')+' ');
        const value=key==='paid'?'0':credit?String(row.remaining).slice(1):row.remaining;
        const figure=node('bdi',null,amount.format(value)+' '+row.currency);
        figure.dir='ltr';balance.append(figure);summary.append(balance);
      }
      if(key!=='credit')summary.append(node('span','-order-state',t(key)));
      li.append(details,summary);return li;
    }
    const fold=value=>root.WFChatCore?.inboxKey?.(value,locale)??String(value??'').trim().toLocaleLowerCase(locale);
    function prepare(row){
      const key=classify(row);
      return {key,reference:fold(row.reference),customer:fold(row.customer),element:line(row,key)};
    }
    function render(){
      if(!authorized()||!items||request||suspended||reloadTimer!==null)return;
      const query=fold(search.value),mode=filter.value;
      const rows=items.filter(row=>(mode==='all'||mode===row.key)&&
        (!query||row.reference.includes(query)||row.customer.includes(query)));
      // Reuse only this authorized page. Equivalent queries do not disturb the list or live region.
      const list=answer.firstElementChild;
      if(list&&(!rows.length?list.tagName==='P':list.children.length===rows.length&&
        rows.every((row,i)=>row.element===list.children[i])))return;
      status.textContent=t('page')+' '+count.format(offset/size+1)+' · '+count.format(rows.length)+' / '+count.format(items.length);
      if(!rows.length){answer.replaceChildren(node('p','-empty',t(items.length?'none':'empty')));return;}
      const target=list?.tagName==='UL'?list:node('ul','-orders');
      target.replaceChildren(...rows.map(row=>row.element));
      if(target!==list)answer.replaceChildren(target);
    }
    async function load(start){
      if(!authorized()||request||suspended||doc.hidden||start<0||(start>offset&&!more))return;
      clearPage(start===offset);
      const task=new AbortController();request=task;
      let loaded=false;
      const current=()=>request===task&&authorized()&&!doc.hidden;
      if(start!==offset)search.value='';
      offset=start;status.textContent=t('loading');answer.replaceChildren();answer.setAttribute('aria-busy','true');
      try{
        const result=await api.request('finance.list',{tab:'invoices',offset,limit:size},{signal:task.signal});
        if(!current())return;
        if(!Array.isArray(result?.items)||result.items.length>size||result.items.some(row=>!row||typeof row!=='object'))throw Error('INVALID_PAGE');
        items=result.items.map(prepare);loaded=true;more=result.more===true&&items.length>0;
        search.disabled=filter.disabled=!items.length;refresh.firstElementChild.textContent=t('refresh');
      }catch(error){
        if(!current())return;
        denied=error?.status===403||error?.status===401||
          ['ACCESS_DENIED','AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED','PERMISSION_DENIED','ACCOUNT_UNAVAILABLE'].includes(error?.code||error?.message);
        status.textContent=t(denied?'denied':'failed');refresh.firstElementChild.textContent=t('retry');
        if(denied){toolbar.hidden=tabs.hidden=true;search.disabled=true;search.value='';}
      }finally{
        if(request===task){
          request=null;answer.removeAttribute('aria-busy');
          if(authorized()&&!doc.hidden){
            previous.disabled=!offset;next.disabled=!more;refresh.disabled=false;
            if(loaded){
              previous.hidden=next.hidden=!offset&&!more;
              render();
            }
          }
        }
      }
    }
    function suspend(){
      if(denied)return;
      suspended=true;
      clearPage();search.value='';status.textContent=t('loading');
    }
    function sync(){
      if(!authorized()||doc.hidden||!suspended)return;
      suspended=false;load(offset);
    }
    function changed(event){
      const stores=event.detail?.stores;
      if(!Array.isArray(stores)||!stores.some(key=>key==='payments'||key==='invoices')||!authorized()||suspended||doc.hidden)return;
      // Invalidate immediately. Coalesce related changes from the same sync batch.
      if(reloadTimer!==null)return;
      clearPage(true);status.textContent=t('loading');answer.setAttribute('aria-busy','true');
      reloadTimer=setTimeout(()=>{reloadTimer=null;load(offset);},120);
    }
    // Session revalidation is temporary. Subscribe before waiting so a newly opened
    // panel can recover without reopening, but never fetch before a verified grant.
    if(!authorized()&&!suspended)return dispose;
    signal?.addEventListener('abort',dispose,events);
    for(const event of ['wf-account-access-change','wf-cloud-session-change'])root.addEventListener(event,sync,events);
    root.addEventListener('wf-cloud-data-change',changed,events);
    root.addEventListener('pagehide',suspend,events);root.addEventListener('pageshow',sync,events);
    doc.addEventListener('visibilitychange',()=>doc.hidden?suspend():sync(),events);
    search.addEventListener('input',render,events);filter.addEventListener('change',render,events);
    body.replaceChildren(panel);
    if(doc.hidden)suspend();else if(!suspended)load(0);
    return dispose;
  }
  root.WFChatCompanyInvoices=Object.freeze({mount});
})(window);
