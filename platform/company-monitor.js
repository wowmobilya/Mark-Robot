/* Company review uses the loaded, founder-authorized page. Only a whitelist
   of filter choices may outlive the page. No case text, names, IDs or notes. */
(() => {
  'use strict';
  const DAY=86400000;
  const words={
    title:['متابعة الشركات','Company review','Şirket takibi','Suivi des sociétés','Обзор компаний'],
    page:['شركات هذه الصفحة','Companies on this page','Bu sayfadaki şirketler','Sociétés de cette page','Компании на этой странице'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    list:['القائمة','List','Liste','Liste','Список'],
    calendar:['التقويم','Calendar','Takvim','Calendrier','Календарь'],
    plans:['الباقات','Plans','Paketler','Forfaits','Тарифы'],
    remove:['إزالة','Remove','Kaldır','Retirer','Убрать'],
    compare:['مقارنة','Compare','Karşılaştır','Comparer','Сравнить'],
    all:['الكل','All','Tümü','Tout','Все'],
    attention:['بحاجة لمتابعة','Needs attention','Takip gerekenler','À surveiller','Требуют внимания'],
    manage:['مراجعة حالة الشركة','Review company status','Şirket durumunu incele','Vérifier la société','Проверить статус компании'],
    attentionHint:['شركات موقوفة أو بيانات تعذّر التحقق منها أو اشتراكات منتهية أو قريبة التجديد أو مفقودة.','Suspended companies, unverified data, and expired, upcoming or missing subscriptions.','Askıdaki şirketler, doğrulanamayan veriler ve süresi dolan, yaklaşan veya eksik abonelikler.','Sociétés suspendues, données non vérifiées et abonnements expirés, à renouveler ou absents.','Приостановленные компании, непроверенные данные, истёкшие, истекающие и отсутствующие подписки.'],
    due:['تجديد قريب','Due soon','Yaklaşan','À renouveler','Скоро истекает'],
    expired:['منتهي','Expired','Süresi doldu','Expiré','Истёк'],
    missing:['بلا اشتراك','No subscription','Abonelik yok','Sans abonnement','Без подписки'],
    unknown:['تعذّر التحقق','Not verified','Doğrulanamadı','Non vérifié','Нет данных'],
    undated:['بلا تاريخ انتهاء','No expiry date','Bitiş tarihi yok','Sans échéance','Без даты окончания'],
    checking:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    current:['ساري','Current','Geçerli','Valide','Действует'],
    active:['نشطة','Active','Etkin','Active','Активна'],
    suspended:['موقوفة','Suspended','Askıda','Suspendue','Приостановлена'],
    company:['الشركة','Company','Şirket','Société','Компания'],
    access:['حالة الشركة','Company status','Şirket durumu','État de la société','Статус компании'],
    names:['بحث باسم الشركة','Search company names','Şirket ara','Rechercher une société','Поиск по названию'],
    filter:['تصفية وترتيب','Filter and sort','Filtrele ve sırala','Filtrer et trier','Фильтр и порядок'],
    status:['حالة الاشتراك','Subscription status','Abonelik durumu','État de l’abonnement','Статус подписки'],
    trial:['فترة تجريبية','Free trial','Deneme','Période d’essai','Пробный период'],
    count:['الحسابات','Accounts','Hesaplar','Comptes','Аккаунты'],
    plan:['الباقة','Plan','Paket','Forfait','Тариф'],
    limit:['تنبيه التجديد خلال','Renewal window','Yenileme aralığı','Délai de rappel','Период продления'],
    days:['يوم','days','gün','jours','дн.'],
    byDate:['الأقرب انتهاءً','Earliest expiry','Bitişe göre','Échéance proche','По дате окончания'],
    byCount:['الأكثر حسابات','Most accounts','En çok hesap','Plus de comptes','По числу аккаунтов'],
    byName:['ترتيب أبجدي','Alphabetical','Alfabetik','Alphabétique','По названию'],
    from:['أقل عدد حسابات','Min. accounts','En az hesap','Comptes min.','Мин. аккаунтов'],
    to:['أكبر عدد حسابات','Max. accounts','En fazla hesap','Comptes max.','Макс. аккаунтов'],
    sort:['ترتيب','Sort','Sırala','Trier','Порядок'],
    invalid:['تحقق من حدود عدد الحسابات.','Check account limits.','Hesap sınırlarını kontrol edin.','Vérifiez les bornes.','Проверьте диапазон.'],
    reset:['مسح التصفية','Clear filters','Filtreleri temizle','Effacer les filtres','Сбросить фильтры'],
    save:['حفظ التصفية','Save filters','Filtreleri kaydet','Mémoriser les filtres','Сохранить фильтры'],
    load:['تطبيق المحفوظ','Apply saved','Kayıtlıyı uygula','Réappliquer','Применить сохранённые'],
    clear:['حذف المحفوظ','Forget saved','Kaydı sil','Oublier','Удалить настройки'],
    saved:['حُفظت الخيارات على هذا الجهاز','Preferences saved on this device','Tercihler bu cihazda kaydedildi','Options enregistrées sur cet appareil','Настройки сохранены на устройстве'],
    failed:['تعذّر الحفظ على الجهاز','Could not save on this device','Kaydedilemedi','Enregistrement impossible','Не удалось сохранить'],
    savedHint:['يُحفظ النطاق والحالة والترتيب فقط. لا تُحفظ أسماء الشركات أو البحث.','Only ranges, statuses and sorting are saved. Names and searches stay private.','Yalnız aralıklar, durumlar ve sıralama saklanır.','Seuls les plages, les états et le tri sont conservés.','Сохраняются только диапазоны, статусы и сортировка.'],
    star:['تثبيت','Pin','Sabitle','Épingler','Закрепить'],
    marked:['المثبّتة','Pinned','Sabitlenen','Épinglées','Закреплённые'],
    done:['تمت المراجعة','Reviewed','İncelendi','Vérifiée','Проверено'],
    pending:['بانتظار المراجعة','To review','İncelenecek','À vérifier','На проверку'],
    stage:['حالة المتابعة','Review status','Takip durumu','État du suivi','Статус проверки'],
    session:['التثبيت والمراجعة والمقارنة خاصة بالقائمة الحالية.','Pins, reviews and comparisons last for this loaded list.','Sabitlemeler, incelemeler ve karşılaştırmalar bu listeye özeldir.','Épingles, contrôles et comparaisons restent dans la liste ouverte.','Закрепления и отметки действуют в текущем списке.'],
    empty:['لا توجد نتائج مطابقة.','No matching companies.','Sonuç bulunamadı.','Aucun résultat.','Нет совпадений.'],
    expiry:['موعد الانتهاء','Expiry','Bitiş','Échéance','Окончание'],
    apps:['التطبيقات','Apps','Uygulamalar','Applications','Приложения'],
    open:['إدارة الاشتراك','Manage subscription','Aboneliği yönet','Gérer l’abonnement','Управление подпиской'],
    hint:['اختر شركتين إلى أربع من القائمة للمقارنة.','Choose two to four companies from the list.','Listeden iki ile dört şirket seçin.','Sélectionnez deux à quatre sociétés.','Выберите от двух до четырёх компаний.'],
    clearCompare:['إلغاء المقارنة','Clear comparison','Karşılaştırmayı temizle','Effacer la comparaison','Сбросить сравнение'],
    today:['اليوم','Today','Bugün','Aujourd’hui','Сегодня'],
    next:['الشهر التالي','Next month','Sonraki ay','Mois suivant','Следующий месяц'],
    prev:['الشهر السابق','Previous month','Önceki ay','Mois précédent','Предыдущий месяц'],
    local:['التواريخ بتوقيت الجهاز','Dates use device time','Cihazın saat dilimi','Heure de l’appareil','Время устройства'],
    allDates:['كل تواريخ الشهر','Whole month','Tüm ay','Tout le mois','Весь месяц'],
    other:['باقة غير مسمّاة','Unnamed plan','Adsız paket','Forfait sans nom','Без названия'],
    retry:['أعد فحص المتعذّر','Retry unverified','Doğrulanamayanları denetle','Revérifier les échecs','Повторить проверку'],
    results:['نتائج التصفية','Filtered companies','Eşleşenler','Résultats filtrés','По фильтру'],
    export:['تصدير','Export','Dışa aktar','Exporter','Экспорт'],
    fileHint:['الملفات تتضمن أسماء الشركات المطابقة للتصفية. التقويم للمواعيد المقبلة فقط.','Files include filtered company names. Calendar includes future dates only.','Dosyalar eşleşen şirket adlarını içerir. Takvim yalnızca gelecek tarihler içindir.','Les fichiers contiennent les noms filtrés. Le calendrier inclut les échéances à venir.','В файлах будут названия из выборки. В календаре только будущие даты.'],
    csv:['تقرير الشركات CSV','Company report CSV','Şirket raporu CSV','Rapport CSV','Отчёт CSV'],
    ics:['مواعيد التجديد ICS','Renewals ICS','Yenileme takvimi ICS','Renouvellements ICS','Продления ICS']
  };
  function node(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function btn(cls,label,action){
    const button=node('button',cls,label);button.type='button';button.onclick=action;
    return button;
  }
  const setPressed=(b,yes)=>b.setAttribute('aria-pressed',String(yes));
  const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي');
  const idForDay=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
  const monthOf=d=>new Date(d.getFullYear(),d.getMonth(),1);
  const numeric=n=>Number.isSafeInteger(n)&&n>=0;
  function csvField(value){
    let text=String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ');
    if(/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }
  function report(rows,t){
    const columns=['company','access','count','plan','status','expiry','trial'];
    const entries=rows.map(r=>[r.name,t(r.access),r.accounts,r.planName,t(r.status),r.deadline?.toISOString(),r.trial?t('trial'):'']);
    return '\ufeff'+[columns.map(t),...entries].map(values=>values.map(csvField).join(',')).join('\r\n')+'\r\n';
  }
  // Fold UTF-8 calendar lines at octet boundaries. Never place the internal company ID in an event.
  async function ical(rows,t){
    const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const escape=value=>value.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
    const encode=new TextEncoder(),now=stamp(new Date());
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mark Admin//Renewals//EN'];
    for(const r of rows){
      const bytes=encode.encode('mark:renewal:'+r.id+':'+r.deadline.toISOString());
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      const uid=Array.from(new Uint8Array(hash).slice(0,20),byte=>byte.toString(16).padStart(2,'0')).join('');
      lines.push('BEGIN:VEVENT','UID:'+uid+'@mark-admin.local','DTSTAMP:'+now,
        'DTSTART:'+stamp(r.deadline),'SUMMARY:'+escape(t('expiry')+' · '+r.name),'TRANSP:TRANSPARENT','END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(line=>{
      let len=0,result='';
      for(const character of line){
        const bytes=encode.encode(character).length;
        if(len+bytes>75){len=1;result+='\r\n ';}
        len+=bytes;result+=character;
      }
      return result;
    }).join('\r\n')+'\r\n';
  }
  function download(text,type,filename){
    const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
    const anchor=node('a');anchor.href=url;anchor.download=filename;
    document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function mount({home,companies,clocks,language,userId}){
    const toolbar=home?.querySelector('.sh-toolbar');
    if(!toolbar||!userId||!clocks?.snapshot||!companies.length)return;
    const index=['ar','en','tr','fr','ru'].indexOf(language);
    const t=k=>words[k]?.[index]||words[k]?.[1]||'';
    const num=n=>numeric(n)?n.toLocaleString(language):'—';
    const fmt=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});
    const collator=new Intl.Collator(language,{sensitivity:'base',numeric:true});
    const prefsKey='wf.admin.monitor.v1.'+userId;
    const mark=(element,key)=>window.WFAdminEmoji?.mark(element,key);
    const launch=btn('cm-launch',t('title'),open);
    const icon=node('span','sh-icon');icon.setAttribute('aria-hidden','true');
    icon.innerHTML=window.WFMarkSectionIcons?.svg('companies')||'';
    window.WFAdminEmoji?.art(icon,'companies');launch.prepend(icon);launch.setAttribute('aria-haspopup','dialog');
    toolbar.querySelector('.sh-edit')?.before(launch);
    const box=node('dialog','ac-dialog cm-dialog');
    box.setAttribute('aria-label',t('title'));
    const top=node('div','cm-head'),heading=node('div'),subtitle=node('small','cm-text');
    const x=btn('cm-x','×',()=>box.close());x.setAttribute('aria-label',t('close'));x.autofocus=true;
    heading.append(node('h3','',t('title')),subtitle);top.append(heading,x);
    mark(heading.firstChild,'companies');
    const tabs=node('div','cm-tabs'),tabsByKey=new Map(),scroll=node('div','cm-body');
    const cards=node('div','cm-summary'),results=node('div','cm-results');
    let attentionOnly=false;
    const attention=btn('cm-attention','',()=>{
      attentionOnly=!attentionOnly;
      switchTo('list');
    });
    const attentionCount=node('strong'),attentionLabel=node('span','',t('attention'));
    const attentionHint=node('p','cm-text cm-attention-hint',t('attentionHint'));
    mark(attentionLabel,'warning');attention.append(attentionLabel,attentionCount);
    attentionHint.id='cm-attention-hint';attention.setAttribute('aria-describedby',attentionHint.id);
    const tools=node('div','cm-tools'),search=node('input','cm-find');
    search.type='search';search.autocomplete='off';search.maxLength=120;search.placeholder=t('names');search.setAttribute('aria-label',t('names'));
    const filter=btn('cm-filter',t('filter'),()=>{filters.hidden=!filters.hidden;setPressed(filter,!filters.hidden);filter.setAttribute('aria-expanded',String(!filters.hidden));});
    const reset=btn('cm-reset',t('reset'),()=>{applySettings();attention.focus({preventScroll:true});});
    filter.setAttribute('aria-expanded','false');filter.setAttribute('aria-controls','cm-filters');
    tools.append(search,filter,reset);
    const filters=node('section','cm-filters');filters.id='cm-filters';filters.hidden=true;
    const fields=node('div','cm-fields'),actions=node('div','cm-actions');
    const message=node('p','cm-text');message.setAttribute('role','status');
    const totals=node('div','cm-total'),footer=node('div','cm-footer');
    totals.setAttribute('role','status');
    const exportBox=node('div','cm-export');exportBox.hidden=true;
    const pin=new Set(),review=new Map(),selected=new Set();
    let tab='list',month=monthOf(new Date()),day='',slice=[],visible=[],source=[],asOf=0;
    function select(key,choices,initial){
      const wrapper=node('label'),input=node('select','cm-'+key);
      wrapper.append(node('span','',t(key)),input);fields.append(wrapper);
      for(const value of choices)input.append(new Option(typeof value==='number'?num(value)+' '+t('days'):t(value),String(value)));
      mark(wrapper.firstChild,({limit:'clock',status:'plan',access:'companies',sort:'list',plan:'folder',stage:'check'})[key]);
      if(initial)input.value=String(initial);
      input.onchange=()=>{day='';message.textContent='';render();};
      return input;
    }
    function bound(key){
      const label=node('label'),n=node('input','cm-'+key);
      n.type='number';n.inputMode='numeric';n.min='0';n.max='999999999';n.placeholder='—';
      n.oninput=()=>{message.textContent='';render();};label.append(node('span','',t(key)),n);fields.append(label);
      mark(label.firstChild,'people');return n;
    }
    const horizon=select('limit',[3,7,14,30,60,90],14);
    const status=select('status',['all','due','expired','current','undated','missing','unknown','trial']);
    const access=select('access',['all','active','suspended']);
    const sort=select('sort',['byDate','byCount','byName']);
    const min=bound('from'),max=bound('to');
    const group=select('plan',['all']);
    const stage=select('stage',['all','marked','done','pending']);
    const store=btn('cm-save',t('save'),()=>{
      try{localStorage.setItem(prefsKey,JSON.stringify([horizon,status,access,sort,min,max].map(e=>e.value)));
        message.textContent=t('saved');load.hidden=forget.hidden=false;
      }catch{message.textContent=t('failed');}
    });
    function settings(){
      try{
        const values=JSON.parse(localStorage.getItem(prefsKey));
        if(!Array.isArray(values)||values.length!==6)return;
        if(![horizon,status,access,sort].every((input,i)=>[...input.options].some(o=>o.value===values[i])))return;
        if(values.slice(4).some(v=>typeof v!=='string'||!/^\d{0,9}$/.test(v)))return;
        return values;
      }catch{}
    }
    function applySettings(values=['14','all','all','byDate','','']){
      attentionOnly=false;
      [horizon,status,access,sort,min,max].forEach((e,i)=>e.value=values[i]);
      day='';group.value='all';stage.value='all';search.value='';message.textContent='';render();
    }
    const load=btn('cm-load',t('load'),()=>applySettings(settings()));
    const forget=btn('cm-forget',t('clear'),()=>{
      try{localStorage.removeItem(prefsKey);load.hidden=forget.hidden=true;message.textContent='';}
      catch{message.textContent=t('failed');}
    });
    load.hidden=forget.hidden=!settings();
    actions.append(store,load,forget);
    filters.append(fields,actions,node('p','cm-text',t('savedHint')),message);
    const retry=btn('cm-retry',t('retry'),()=>void clocks.retryUnavailable());
    const exports=btn('cm-download',t('export'),()=>{
      fileHint.textContent=t('fileHint');
      exportBox.hidden=!exportBox.hidden;exports.setAttribute('aria-expanded',String(!exportBox.hidden));
    });
    exports.setAttribute('aria-expanded','false');
    const csv=btn('cm-csv',t('csv'),()=>{render();if(!csv.disabled&&visible.length)download(report(visible,t),'text/csv','mark-companies.csv');});
    const future=()=>visible.filter(r=>r.deadline?.getTime()>asOf);
    const ics=btn('cm-ics',t('ics'),async()=>{
      render();const rows=future();
      if(!rows.length||ics.disabled)return;
      ics.disabled=true;
      try{
        const data=await ical(rows,t);
        if(box.open&&box.isConnected&&!exportBox.hidden)download(data,'text/calendar','mark-renewals.ics');
      }catch{fileHint.textContent=t('failed');}
      finally{if(box.isConnected)ics.disabled=!future().length;}
    });
    const fileHint=node('p','cm-text',t('fileHint'));
    exportBox.append(fileHint,csv,ics);
    const summary=node('span');summary.setAttribute('role','status');
    for(const [el,key] of [[filter,'filter'],[reset,'reset'],[store,'save'],[load,'folder'],[forget,'trash'],
      [exports,'download'],[retry,'refresh'],[csv,'chart'],[ics,'calendar']])mark(el,key);
    footer.append(summary,retry,exports);
    search.oninput=()=>{day='';render();};
    for(const key of ['list','calendar','plans','compare']){
      const action=btn('cm-tab',t(key),()=>switchTo(key));action.dataset.tab=key;
      mark(action,({list:'list',calendar:'calendar',plans:'plan',compare:'compare'})[key]);
      tabs.append(action);tabsByKey.set(key,action);
    }
    scroll.append(attention,attentionHint,cards,tools,filters,totals,results);
    box.append(top,tabs,scroll,exportBox,footer);home.append(box);
    function switchTo(key){
      tab=key;day='';scroll.scrollTop=0;exportBox.hidden=true;exports.setAttribute('aria-expanded','false');
      render();window.WFNavigationMotion?.reveal?.(results);
    }
    function rowsFor(snapshot){
      return companies.map(c=>{
        const raw=snapshot.items.get(c.id),item=raw?.subscription;
        const deadlineMs=Date.parse(item?.expiresAt);
        const deadline=item?.hasSubscription&&Number.isFinite(deadlineMs)?new Date(deadlineMs):null;
        const state=!item?(raw?.status==='checking'?'checking':'unknown'):!item.hasSubscription?'missing':!deadline?'undated':
          deadlineMs<=asOf?'expired':deadlineMs-asOf<=Number(horizon.value)*DAY?'due':'current';
        const planName=item?.hasSubscription?String(item.planName||t('other')):'';
        const fingerprint=JSON.stringify([c.status,c.accounts,item?.planId,planName,item?.subscriptionType,deadlineMs,item?.version,raw?.status]);
        if(review.has(c.id)&&review.get(c.id)!==fingerprint)review.delete(c.id);
        return {id:c.id,name:c.name,accounts:numeric(c.accounts)?c.accounts:null,
          access:['active','suspended'].includes(c.status)?c.status:'unknown',status:state,deadline,
          trial:item?.hasSubscription&&item.subscriptionType==='trial',planName,fingerprint,
          planId:planName?(item.planId?'id:'+item.planId:'name:'+planName):''};
      });
    }
    function sortRows(a,b){
      const pins=Number(pin.has(b.id))-Number(pin.has(a.id));
      if(pins)return pins;
      const by=sort.value==='byCount'?(b.accounts??-1)-(a.accounts??-1):sort.value==='byName'?0:
        (a.deadline?.getTime()??Infinity)-(b.deadline?.getTime()??Infinity);
      return by||collator.compare(a.name,b.name);
    }
    function needsAttention(r){
      return r.access!=='active'||['expired','due','missing','unknown'].includes(r.status);
    }
    function matchesStatus(r){
      return status.value==='all'||(status.value==='trial'?r.trial:r.status===status.value);
    }
    function filterRows(){
      const terms=fold(search.value).trim().split(/\s+/);
      return source.filter(r=>{
        if(!terms.every(term=>fold(r.name).includes(term)))return false;
        if(access.value!=='all'&&r.access!==access.value)return false;
        if(group.value!=='all'&&group.value!==r.planId)return false;
        if(min.value&&(r.accounts===null||r.accounts<Number(min.value)))return false;
        if(max.value&&(r.accounts===null||r.accounts>Number(max.value)))return false;
        if(stage.value==='marked')return pin.has(r.id);
        if(stage.value==='done')return review.has(r.id);
        if(stage.value==='pending')return !review.has(r.id);
        return true;
      }).sort(sortRows);
    }
    function render(){
      if(!box.open)return;
      const snapshot=clocks.snapshot();
      asOf=snapshot.now;
      source=rowsFor(snapshot);
      const known=new Map(source.filter(r=>r.planId).map(r=>[r.planId,r.planName]));
      if(group.options.length!==known.size+1||[...known].some(([id,label],i)=>group.options[i+1]?.value!==id||group.options[i+1].textContent!==label)){
        const prev=group.value;group.replaceChildren(new Option(t('all'),'all'));
        for(const [id,label] of known)group.append(new Option(label,id));
        if(known.has(prev))group.value=prev;
      }
      const valid=min.validity.valid&&max.validity.valid&&(!min.value||!max.value||Number(min.value)<=Number(max.value));
      store.disabled=!valid;
      const comparison=tab==='compare';
      // Keep the queue local to this page. A suspended company with an expired
      // subscription appears once, with both reasons and both actions.
      const pool=valid&&!comparison?filterRows():[];
      const flagged=pool.filter(needsAttention);
      const scope=attentionOnly?flagged:pool;
      slice=comparison?source.filter(r=>selected.has(r.id)):scope.filter(matchesStatus);
      attention.hidden=comparison;attentionHint.hidden=comparison||!attentionOnly;
      setPressed(attention,attentionOnly);
      attentionCount.textContent=!valid?'—':snapshot.busy?'…':num(flagged.filter(matchesStatus).length);
      visible=slice;
      if(tab==='calendar'){
        const monthRows=slice.filter(r=>r.deadline&&monthOf(r.deadline).getTime()===month.getTime());
        if(day&&!monthRows.some(r=>idForDay(r.deadline)===day))day='';
        visible=day?monthRows.filter(r=>idForDay(r.deadline)===day):monthRows;
      }
      cards.hidden=tools.hidden=comparison;filters.hidden=comparison||filter.getAttribute('aria-expanded')!=='true';
      retry.hidden=!source.some(r=>r.status==='unknown');retry.disabled=snapshot.busy;
      subtitle.textContent=t('page')+' · '+num(source.length)+'   /   '+t('done')+' '+num(review.size);
      for(const [k,button] of tabsByKey)setPressed(button,k===tab);
      tabsByKey.get('compare').textContent=t('compare')+(selected.size?' · '+num(selected.size):'');
      const total=rows=>rows.every(r=>r.accounts!==null)?num(rows.reduce((n,r)=>n+r.accounts,0)):'—';
      if(!comparison)renderCards(total,snapshot,scope);
      totals.textContent=!valid&&!comparison?t('invalid'):t(comparison?'compare':'results')+' · '+num(visible.length)+'   /   '+t('count')+' · '+total(visible);
      reset.hidden=!attentionOnly&&!search.value&&access.value==='all'&&status.value==='all'&&!min.value&&!max.value&&group.value==='all'&&stage.value==='all'&&sort.value==='byDate'&&horizon.value==='14'&&valid;
      summary.textContent=t('marked')+' · '+num(pin.size)+'   /   '+t('pending')+' · '+num(source.length-review.size);
      csv.disabled=exports.disabled=!visible.length||snapshot.busy;ics.disabled=!future().length||snapshot.busy;
      csv.textContent=t('csv')+' · '+num(visible.length);ics.textContent=t('ics')+' · '+num(future().length);
      if(!visible.length){exportBox.hidden=true;exports.setAttribute('aria-expanded','false');}
      results.replaceChildren();
      if(comparison)renderComparison();
      else if(!slice.length)results.append(node('p','cm-empty',t(snapshot.busy&&attentionOnly?'checking':'empty')));
      else if(tab==='plans')renderPlans(total);
      else if(tab==='calendar')renderCalendar();
      else renderList(slice);
    }
    function renderCards(total,snapshot,pool){
      const scopes=['all','due','expired','missing'];
      if(source.some(r=>r.status==='unknown'))scopes.push('unknown');
      cards.replaceChildren();
      for(const key of scopes){
        const rows=key==='all'?pool:pool.filter(r=>r.status===key);
        const card=btn('cm-stat','',()=>{
          status.value=status.value===key?'all':key;
          message.textContent='';
          switchTo('list');
          cards.querySelector('[data-scope="'+key+'"]')?.focus({preventScroll:true});
        });
        card.dataset.scope=key;
        const label=t(key)+(key==='due'?' · '+num(Number(horizon.value))+' '+t('days'):'');
        card.append(node('span','',label),node('strong','',snapshot.busy&&key!=='all'?'…':num(rows.length)),
          node('small','',t('count')+' · '+total(rows)));
        mark(card.firstChild,({all:'companies',due:'clock',expired:'warning',missing:'stop',unknown:'info'})[key]);
        setPressed(card,status.value===key);
        cards.append(card);
      }
    }
    function rowAction(r,cls,label,on,act){
      const button=btn('cm-'+cls,label,()=>{
        act();render();
        const focus=[...results.querySelectorAll('.cm-'+cls)].find(b=>b.dataset.row===r.id);
        (focus||tabsByKey.get(tab)).focus({preventScroll:true});
      });
      if(cls!=='pin')mark(button,cls==='review'?'check':tab==='compare'?'close':'compare');
      button.dataset.row=r.id;button.setAttribute('aria-label',label+' · '+r.name);
      setPressed(button,on);return button;
    }
    function detailLink(r,page,label){
      const link=node('a','cm-link',t(label));
      mark(link,({apps:'apps',subscription:'plan',management:'gear'})[page]);link.href='#company/'+r.id+'/'+page;
      link.setAttribute('aria-label',t(label)+' · '+r.name);
      link.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)box.close();};
      return link;
    }
    function row(r){
      const entry=node('article','cm-entry'),info=node('div','cm-info');
      const name=node('strong','',r.name);name.dir='auto';
      const plan=node('span','cm-text',[r.planName,r.trial?t('trial'):'',t(r.access)].filter(Boolean).join(' · '));
      info.append(name,plan);
      if(attentionOnly&&tab!=='compare'&&r.access!=='active'){
        plan.textContent=[r.planName,r.trial?t('trial'):''].filter(Boolean).join(' · ');
        const state=node('span','cm-attention-state',t('access')+' · '+t(r.access));
        mark(state,'warning');info.append(state);
      }
      const time=node('div','cm-time'),badge=node('span','cm-badge',t(r.status));
      badge.dataset.status=r.status;
      mark(badge,({current:'check',expired:'warning',due:'clock',missing:'stop'})[r.status]||'info');
      time.append(badge,node('small','cm-text',r.deadline?fmt.format(r.deadline):'—'));
      const count=node('div','cm-count');
      count.append(node('strong','',num(r.accounts)),node('small','cm-text',t('count')));
      const controls=node('div','cm-controls');
      if(tab!=='compare'){
        const star=rowAction(r,'pin',t('star'),pin.has(r.id),()=>pin.has(r.id)?pin.delete(r.id):pin.add(r.id));
        star.textContent=pin.has(r.id)?'★':'☆';star.title=t('star');
        const check=rowAction(r,'review',t('done'),review.has(r.id),()=>review.has(r.id)?review.delete(r.id):review.set(r.id,r.fingerprint));
        controls.append(star,check);
      }
      const compareButton=rowAction(r,'choose',t('compare'),selected.has(r.id),()=>{
        if(selected.has(r.id))selected.delete(r.id);
        else if(selected.size<4)selected.add(r.id);
      });
      compareButton.disabled=selected.size>=4&&!selected.has(r.id);
      if(tab==='compare'){
        compareButton.textContent=t('remove');
        compareButton.setAttribute('aria-label',t('remove')+' · '+r.name);
        compareButton.removeAttribute('aria-pressed');
      }
      controls.append(compareButton,detailLink(r,'subscription','open'),detailLink(r,'apps','apps'));
      if(attentionOnly&&tab!=='compare'){
        if(r.access!=='active')controls.append(detailLink(r,'management','manage'));
        if(r.status==='unknown'){
          const check=btn('cm-recheck',t('retry'),()=>{
            attention.focus();retry.click();
          });
          mark(check,'refresh');check.disabled=retry.disabled;controls.append(check);
        }
      }
      entry.append(info,count,time,controls);
      return entry;
    }
    function renderList(rows){
      for(const r of rows)results.append(row(r));
      results.append(node('p','cm-text',t('session')));
    }
    function renderComparison(){
      const bar=node('div','cm-actions');
      bar.append(btn('cm-back',t('list'),()=>switchTo('list')));
      if(selected.size)bar.append(btn('cm-unselect',t('clearCompare'),()=>{selected.clear();switchTo('list');}));
      results.append(bar);
      if(selected.size<2)results.append(node('p','cm-empty',t('hint')));
      const grid=node('div','cm-comparison');
      for(const r of slice)grid.append(row(r));
      results.append(grid);
    }
    function renderPlans(total){
      const sets=new Map();
      for(const r of slice){
        const key=r.planId||r.status;
        if(!sets.has(key))sets.set(key,[]);
        sets.get(key).push(r);
      }
      for(const [key,rows] of sets){
        const action=btn('cm-breakdown','',()=>{
          if(rows[0].planId)group.value=key;else status.value=key;
          switchTo('list');tabsByKey.get('list').focus();
        });
        action.disabled=key==='checking';
        const title=node('strong','',rows[0].planName||t(key));title.dir='auto';
        mark(title,rows[0].planId?'plan':'info');
        action.append(title,node('span','',t('company')+' · '+num(rows.length)),
          node('span','',t('count')+' · '+total(rows)),
          node('span','',t('due')+' · '+num(rows.filter(r=>r.status==='due').length)),
          node('span','',t('trial')+' · '+num(rows.filter(r=>r.trial).length)));
        results.append(action);
      }
    }
    const calendarTitle=new Intl.DateTimeFormat(language,{month:'long',year:'numeric',calendar:'gregory'});
    const weekday=new Intl.DateTimeFormat(language,{weekday:'short',calendar:'gregory'});
    const dayLabel=new Intl.DateTimeFormat(language,{dateStyle:'full',calendar:'gregory'});
    function renderCalendar(){
      const controls=node('div','cm-month'),current=new Date(asOf);
      const move=(step,key)=>{
        month=step?new Date(month.getFullYear(),month.getMonth()+step,1):monthOf(current);
        day='';render();results.querySelector('.cm-'+key)?.focus({preventScroll:true});
      };
      const arrow=(step,key)=>{
        const button=btn('cm-'+key,(step===1)!==(language==='ar')?'›':'‹',()=>move(step,key));
        button.setAttribute('aria-label',t(key));return button;
      };
      controls.append(arrow(-1,'prev'),node('strong','',calendarTitle.format(month)),arrow(1,'next'),btn('cm-today',t('today'),()=>move(0,'today')));
      const grid=node('div','cm-grid');
      const byDay=new Map();
      const rows=slice.filter(r=>r.deadline&&monthOf(r.deadline).getTime()===month.getTime());
      for(const r of rows){
        const key=idForDay(r.deadline);
        if(!byDay.has(key))byDay.set(key,[]);
        byDay.get(key).push(r);
      }
      for(let i=0;i<7;i++)grid.append(node('span','',weekday.format(new Date(2024,0,7+i))));
      for(let i=0;i<month.getDay();i++)grid.append(node('span'));
      const limit=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
      for(let i=1;i<=limit;i++){
        const date=new Date(month.getFullYear(),month.getMonth(),i),key=idForDay(date),count=byDay.get(key)?.length||0;
        const action=btn('cm-day',num(i),()=>{
          day=day===key?'':key;render();
          results.querySelector('[data-day="'+key+'"]')?.focus({preventScroll:true});
        });
        action.dataset.day=key;
        action.setAttribute('aria-label',dayLabel.format(date)+' · '+num(count));
        if(count)action.append(node('small','',num(count)));
        if(idForDay(current)===key)action.setAttribute('aria-current','date');
        setPressed(action,key===day);action.disabled=!count;grid.append(action);
      }
      results.append(controls,grid,node('small','cm-text',t('local')+' · '+num(rows.length)));
      if(day)results.append(btn('cm-month-all',t('allDates'),()=>{day='';render();results.querySelector('.cm-today')?.focus();}));
      if(!rows.length)results.append(node('p','cm-empty',t('empty')));
      else renderList(visible);
    }
    function open(){
      if(!box.isConnected||home.hidden||box.open)return;
      if(tab!=='calendar')month=monthOf(new Date(clocks.snapshot().now));
      box.showModal();render();
      window.WFNavigationMotion?.reveal?.(box);
    }
    const unsubscribe=clocks.subscribe(tick=>{
      if(!box.open)return;
      if(tick){
        const now=clocks.snapshot().now;
        const crossed=r=>r.deadline&&(
          (r.deadline<=now)!==(r.deadline<=asOf)||
          (r.deadline<=now+Number(horizon.value)*DAY)!==(r.deadline<=asOf+Number(horizon.value)*DAY));
        if(idForDay(new Date(now))===idForDay(new Date(asOf))&&!source.some(crossed))return;
      }
      render();
    });
    const observer=new MutationObserver(()=>{if(home.hidden&&box.open)box.close();});
    observer.observe(home,{attributes:true,attributeFilter:['hidden']});
    box.onclose=()=>{exportBox.hidden=true;exports.setAttribute('aria-expanded','false');};
    return {dispose(){
      unsubscribe();observer.disconnect();
      if(box.open)box.close();
      box.remove();launch.remove();
    }};
  }
  window.WFCompanyMonitor=Object.freeze({mount});
})();
