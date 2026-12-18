(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'],size=25;
  const labels={
    search:['ابحث برقم الفاتورة أو العميل في هذه الصفحة','Search this page by invoice or customer','Bu sayfada fatura veya müşteri ara','Chercher une facture ou un client sur cette page','Найти счёт или клиента на странице'],
    previous:['السابق','Previous','Önceki','Précédente','Назад'],
    next:['التالي','Next','Sonraki','Suivante','Далее'],
    page:['صفحة','Page','Sayfa','Page','Страница'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    loading:['جارٍ تحميل الفواتير…','Loading invoices…','Faturalar yükleniyor…','Chargement des factures…','Загрузка счетов…'],
    empty:['لا توجد فواتير','No invoices','Fatura yok','Aucune facture','Нет счетов'],
    none:['لا توجد نتائج في هذه الصفحة','No matches on this page','Bu sayfada sonuç yok','Aucun résultat sur cette page','На странице нет совпадений'],
    failed:['تعذّر تحميل الفواتير','Unable to load invoices','Faturalar yüklenemedi','Impossible de charger les factures','Не удалось загрузить счета'],
    denied:['لا تملك صلاحية عرض الفواتير','Invoice access denied','Fatura erişimi reddedildi','Accès aux factures refusé','Нет доступа к счетам'],
    retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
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
      const control=node('button',null,t(key));
      control.type='button';
      control.addEventListener('click',action,events);
      return control;
    }
    let offset=0,items=[],loading=false,more=false;
    const panel=node('section');
    panel.className='wf-chat-company';panel.lang=locale;panel.dir=locale==='ar'?'rtl':'ltr';
    const toolbar=node('div','-toolbar'),search=node('input'),status=node('p','-status');
    search.type='search';search.autocomplete='off';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    status.setAttribute('role','status');
    const previous=button('previous',()=>load(offset-size)),next=button('next',()=>load(offset+size));
    const refresh=button('refresh',()=>load(offset));
    const tabs=node('div','-tabs'),answer=node('div','-answer');
    toolbar.append(search,previous,next);tabs.append(refresh);
    panel.append(toolbar,tabs,status,answer);
    function dispose(){
      if(lifetime.signal.aborted)return;
      lifetime.abort();items=[];search.value='';answer.replaceChildren();panel.remove();
    }
    function authorized(){
      if(lifetime.signal.aborted)return false;
      if(!signal?.aborted&&allowed()===true)return true;
      dispose();return false;
    }
    function line(row){
      const li=node('li'),details=node('div','-order-details'),summary=node('div','-order-details');
      const ref=node('strong',null,row.reference||'—'),customer=node('span',null,row.customer||'—');
      ref.dir=customer.dir='auto';details.append(ref,customer);
      const day=String(row.day||'');
      if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))){
        const time=node('time',null,date.format(new Date(day)));time.dateTime=day;details.append(time);
      }
      const state=String(row.status).toLowerCase();
      const key=['paid','pending','overdue','draft','void'].includes(state)?state:
        ['cancelled','canceled'].includes(state)?'void':'review';
      if(key==='overdue')li.dataset.deliveryState='overdue';
      const balance=node('span',null,t('balance')+' ');
      const valid=/^-?\d+(\.\d+)?$/.test(row.remaining)&&Number.isFinite(Number(row.remaining))&&/^[A-Z]{3}$/.test(row.currency);
      balance.append(node('bdi',null,valid?amount.format(row.remaining)+' '+row.currency:'—'));
      summary.append(balance,node('span','-order-state',t(key)));
      li.append(details,summary);return li;
    }
    const fold=value=>String(value??'').trim().toLocaleLowerCase(locale);
    function render(){
      if(!authorized()||loading)return;
      const query=fold(search.value);
      const rows=query?items.filter(row=>fold(row.reference).includes(query)||fold(row.customer).includes(query)):items;
      status.textContent=t('page')+' '+count.format(offset/size+1)+' · '+count.format(rows.length)+' / '+count.format(items.length);
      if(!rows.length){answer.replaceChildren(node('p','-empty',t(items.length?'none':'empty')));return;}
      const list=node('ul','-orders');list.append(...rows.map(line));answer.replaceChildren(list);
    }
    async function load(start){
      if(!authorized()||loading||start<0||(start>offset&&!more))return;
      loading=true;items=[];more=false;
      previous.disabled=next.disabled=refresh.disabled=search.disabled=true;
      if(start!==offset)search.value='';
      offset=start;status.textContent=t('loading');answer.replaceChildren();answer.setAttribute('aria-busy','true');
      try{
        const result=await api.request('finance.list',{tab:'invoices',offset,limit:size},events);
        if(!authorized())return;
        if(!Array.isArray(result?.items)||result.items.length>size||result.items.some(row=>!row||typeof row!=='object'))throw Error('INVALID_PAGE');
        items=result.items;more=result.more===true&&items.length>0;loading=false;
        search.disabled=!items.length;refresh.textContent=t('refresh');render();
      }catch(error){
        if(!authorized())return;
        items=[];more=false;loading=false;
        const denied=error?.status===403||error?.status===401||['ACCESS_DENIED','SESSION_REVOKED'].includes(error?.code);
        status.textContent=t(denied?'denied':'failed');refresh.textContent=t('retry');
        if(denied){toolbar.hidden=tabs.hidden=true;search.value='';}
      }finally{
        if(authorized()){
          answer.removeAttribute('aria-busy');previous.disabled=!offset;next.disabled=!more;refresh.disabled=false;
        }
      }
    }
    if(!authorized())return dispose;
    signal?.addEventListener('abort',dispose,events);
    for(const event of ['wf-account-access-change','wf-cloud-session-change'])root.addEventListener(event,authorized,events);
    search.addEventListener('input',render,events);
    body.replaceChildren(panel);load(0);return dispose;
  }
  root.WFChatCompanyInvoices=Object.freeze({mount});
})(window);
