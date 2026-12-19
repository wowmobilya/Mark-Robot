/* Team leader's private wage book. All checks, calculations and writes are scoped by the finance service. */
(function(root){
  'use strict';
  const doc=root.document;
  const languages=['ar','en','tr','fr','ru'];
  const text={
    coverage:'تسديد الأجور|Wages covered|Ödenen ücretler|Salaires réglés|Выплачено зарплаты',
    owed:'باقي للعمال|Still owed|Kalan borç|Reste à payer|Долг перед рабочими',
    allWorkers:'الكل|All|Tümü|Tous|Все',
    outstanding:'لهم رصيد|Unpaid|Alacaklı|À payer|К выплате',
    extraPaid:'دفع زائد|Overpaid|Fazla ödeme|Trop versé|Переплата',
    unset:'بلا أجر محدد|No rate|Ücret yok|Sans tarif|Без ставки',
    periodPick:'اختر الشهر والسنة|Choose month and year|Ay ve yılı seç|Choisir le mois et l’année|Выбрать месяц и год',
    currentMonth:'هذا الشهر|This month|Bu ay|Ce mois|Этот месяц',
    todayShort:'اليوم|Today|Bugün|Aujourd’hui|Сегодня',
    yesterdayShort:'أمس|Yesterday|Dün|Hier|Вчера',
    startMonth:'أول الشهر|Month start|Ay başı|Début du mois|Начало месяца',
    endMonth:'آخر الشهر|Month end|Ay sonu|Fin du mois|Конец месяца',
    title:'حسابات فريقي|My team accounts|Ekibimin hesapları|Comptes de mon équipe|Счета моей бригады',
    viewer:'حسابات الفريق|Team accounts|Ekip hesapları|Comptes de l’équipe|Счета бригады',
    readonly:'للاطلاع فقط|Read only|Salt okunur|Lecture seule|Только просмотр',
    back:'رجوع|Back|Geri|Retour|Назад',
    help:'شرح|Help|Yardım|Aide|Справка',
    info:'الأجور من استحقاق رئيس الفريق، ولا يُخصم شيء إضافي من صندوق الشركة. السلفة والدفعة تدخلان في المدفوع. المبالغ تخص الشهر المعروض.|Wages come from the team leader’s earnings, with no additional company cash withdrawal. Payments include advances. Figures cover the selected month.|Ücretler ekip liderinin hak edişinden karşılanır. Şirket kasasından ek ödeme yapılmaz. Avanslar ödemelere dahildir. Tutarlar seçilen aya aittir.|Les rémunérations proviennent des gains du chef d’équipe, sans retrait supplémentaire en caisse. Les paiements comprennent les avances. Les chiffres couvrent le mois sélectionné.|Оплата идёт из заработка бригадира, без дополнительного списания из кассы. Авансы включены в выплаты. Суммы указаны за выбранный месяц.',
    steps:'حدّد الأجر وتاريخ سريانه، ثم سجّل الاستحقاق مرة في الشهر أو اليوم أو بحسب عدد القطع. تغيير الأجر لا يعدّل القيود المسجّلة.|Set the rate and effective date. Record earnings once per month, once per day or by piece count. Changing the rate does not reprice existing entries.|Ücreti ve başlangıç tarihini belirleyin. Hak edişi ayda veya günde bir kez ya da parça sayısına göre kaydedin. Ücret değişikliği eski kayıtları etkilemez.|Fixez le tarif et sa date d’effet. Enregistrez les gains une fois par mois, par jour ou selon le nombre de pièces. Les changements de tarif ne modifient pas les écritures existantes.|Укажите ставку и дату начала действия. Начисляйте один раз в месяц или в день либо по числу изделий. Смена ставки не влияет на прежние записи.',
    production:'استحقاق الرئيس|Leader earnings|Liderin hak edişi|Gains du responsable|Заработок бригадира',
    costs:'أجور الفريق|Team wages|Ekip ücretleri|Salaires de l’équipe|Зарплата бригады',
    netWages:'بعد الأجور|After wages|Ücretlerden sonra|Après salaires|После начислений',
    netPayments:'بعد الدفعات|After payments|Ödemelerden sonra|Après paiements|После выплат',
    earned:'المستحق|Earned|Hak ediş|Gains|Начислено',
    paid:'المدفوع|Paid|Ödenen|Versé|Выплачено',
    excess:'زيادة المدفوع|Paid in excess|Fazla ödeme|Trop-perçu|Переплата',
    find:'بحث باسم العامل|Find a worker|Çalışan ara|Rechercher un membre|Найти работника',
    next:'الشهر التالي|Next month|Sonraki ay|Mois suivant|Следующий месяц',
    prev:'الشهر السابق|Previous month|Önceki ay|Mois précédent|Предыдущий месяц',
    roster:'العمال|Workers|Çalışanlar|Membres|Работники',
    history:'كشف الحساب|Statement|Hesap özeti|Relevé|Выписка',
    noRate:'الأجر غير محدد|No rate set|Ücret belirlenmedi|Tarif non défini|Ставка не задана',
    rate:'تحديد الأجر|Set rate|Ücret belirle|Fixer le tarif|Задать ставку',
    wage:'الأجر|Rate|Ücret|Tarif|Ставка',
    earn:'استحقاق|Earnings|Hak ediş|Rémunération|Начисление',
    monthlySave:'سجّل راتب الشهر|Post monthly salary|Aylık maaşı kaydet|Inscrire le salaire mensuel|Начислить зарплату за месяц',
    dailySave:'سجّل أجر اليوم المحدد|Post selected day’s pay|Seçilen günün ücretini kaydet|Inscrire le salaire du jour choisi|Начислить за выбранный день',
    payment:'دفعة|Payment|Ödeme|Paiement|Выплата',
    advance:'سلفة|Advance|Avans|Avance|Аванс',
    voided:'ملغاة|Voided|İptal edildi|Annulée|Отменено',
    void:'إلغاء الحركة|Void entry|Kaydı iptal et|Annuler l’écriture|Отменить запись',
    confirm:'تأكيد الإلغاء|Confirm void|İptali onayla|Confirmer l’annulation|Подтвердить отмену',
    cancel:'تراجع|Cancel|Vazgeç|Retour|Назад',
    duplicate:'تم تسجيل أجر هذه الفترة بالفعل.|Already posted for this period.|Bu dönem kaydedilmiş.|Cette période a déjà été enregistrée.|За этот период уже начислено.',
    invalid:'تحقّق من التاريخ والمبلغ والكمية.|Check the date, amount and quantity.|Tarih, tutar ve miktarı kontrol edin.|Vérifiez la date, le montant et la quantité.|Проверьте дату, сумму и количество.',
    retry:'إعادة المحاولة|Retry|Yeniden dene|Réessayer|Повторить',
    unknown:'لم يصل تأكيد الحفظ.|Save not confirmed.|Kayıt doğrulanamadı.|Enregistrement non confirmé.|Сохранение не подтверждено.',
    pending:'جارٍ الحفظ…|Saving…|Kaydediliyor…|Enregistrement…|Сохранение…',
    offline:'انقطع الاتصال|Offline|Çevrimdışı|Hors ligne|Нет соединения'
  };
  const local=(lang,id)=>text[id]?.split('|')[languages.indexOf(lang)]??root.WFFinanceCore?.t(lang,id)??id;
  const t=(s,id)=>local(s.lang,id);
  Object.assign(text,{
    fullBalance:'كامل المتبقي|Full balance|Kalanın tamamı|Tout le solde|Весь остаток',
    afterPayment:'المتبقي بعد الدفعة|Balance after payment|Ödeme sonrası bakiye|Solde après paiement|Остаток после выплаты',
    afterAdvance:'المتبقي بعد السلفة|Balance after advance|Avans sonrası bakiye|Solde après avance|Остаток после аванса',
    excessPreview:'سيتجاوز المدفوع المستحق بمقدار|Total paid will exceed earnings by|Ödenen tutarın hak edişi aşacağı miktar|Excédent versé sur le montant dû|Переплата составит'
  });
  const paths={
    back:'M20 12H4m7-7-7 7 7 7',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    team:'M2 20a7 7 0 0 1 14 0M9 4a4 4 0 1 1 0 8 4 4 0 1 1 0-8m7 0a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 5',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
    find:'M17 17l4 4M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    rate:'M6 18l1-5L17 3a2.8 2.8 0 0 1 4 4L11 17zM14 6l4 4M3 21h16',
    earn:'M4 5h16v16H4zM8 3h8v4H8zM8 14l3 3 5-6',
    payment:'M3 6h17v14H3zM3 6l13-3v3M15 11h6v4h-6z',
    advance:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18m-3 9h6m-3-3v6',
    void:'M3 6v6h6M3 12a9 9 0 1 1 2 6',refresh:'M3 6v6h6M3 12a9 9 0 1 1 2 6'
  };
  function el(tag,c,label){
    const node=doc.createElement(tag);
    if(c)node.className='tl-'+c;
    if(tag==='button')node.type='button';
    if(label!=null)node.textContent=label;
    return node;
  }
  const symbols={rate:'🧮',earn:'💰',payment:'💳',advance:'🪙',history:'🧾',team:'👥',settled:'👍',calendar:'📅'};
  function symbol(name){
    const mark=el('span','symbol');mark.dataset.emoji=symbols[name];mark.setAttribute('aria-hidden','true');
    return mark;
  }
  function icon(name){
    if(Object.hasOwn(symbols,name))return symbol(name);
    const mark=el('span','icon');mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
    if(['back','prev','next'].includes(name))mark.classList.add('tl-direction');
    return mark;
  }
  function button(s,id,act,cls=id,iconOnly=false){
    const btn=el('button',cls),label=t(s,id);
    if(paths[id])btn.append(icon(id));
    if(iconOnly){btn.title=label;btn.setAttribute('aria-label',label);}
    else btn.append(el('span',null,label));
    btn.onclick=act;
    return btn;
  }
  const uuid=v=>typeof v==='string'&&/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);
  const decimal=v=>typeof v==='string'&&/^-?\d{1,28}(?:\.\d{1,2}0*)?$/.test(v)&&v.length<=48;
  const models=['monthly','daily','piece'];
  const digits=v=>v.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
  function price(s,v){
    const str=digits(v).replace(/[,٫]/,'.').replace(/^\./,'0.');
    if(!/^\d{1,10}(\.\d{1,2})?$/.test(str))return null;
    const units=s.core.units(str);
    return units>0n?s.core.fixed(units):null;
  }
  const key=v=>v.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').trim();
  const money=(s,value)=>s.core.amount(value,s.lang)+' '+s.data.currency;
  function avatar(name){
    const words=name.trim().split(/\s+/u);
    const initials=(words[0]?Array.from(words[0])[0]:'')+(words.length>1?Array.from(words.at(-1))[0]:'');
    const pic=el('span','avatar',initials.toUpperCase());pic.dir='auto';pic.setAttribute('aria-hidden','true');return pic;
  }
  function identity(name,caption){
    const row=el('span','identity'),labels=el('span');
    labels.append(el('bdi',null,name),el('small',null,caption));
    row.append(avatar(name),labels);return row;
  }
  function date(s,value,month=false){
    return new Intl.DateTimeFormat(s.lang,{year:'numeric',month:month?'long':'short',day:month?undefined:'numeric',
      calendar:'gregory',numberingSystem:'latn'}).format(new Date(value+(month?'-01':'')+'T12:00:00'));
  }
  const pending=new WeakMap();
  let active;
  function current(s){
    return active===s&&!s.stop.signal.aborted&&!s.options.signal?.aborted&&s.options.isCurrent();
  }
  function allowed(s){return current(s)&&!doc.hidden&&root.navigator.onLine!==false;}
  function validate(s,data){
    const rate=v=>v.model==null&&v.rate==null||models.includes(v.model)&&decimal(v.rate)&&s.core.units(v.rate)>0n;
    if(!data||data.readOnly!==s.readOnly||data.period!==s.period||!uuid(data.version)||!uuid(data.leaderId)||
      s.leaderId&&s.leaderId!==data.leaderId||typeof data.leaderName!=='string'||!/^[A-Z]{3}$/.test(data.currency)||
      !decimal(data.production)||!Array.isArray(data.members)||!data.members.every(m=>m&&uuid(m.id)&&m.id!==data.leaderId&&
        typeof m.name==='string'&&typeof m.active==='boolean'&&rate(m)&&rate({model:m.openingModel,rate:m.openingRate})&&
        [m.earned,m.paid,m.balance].every(decimal))||!Array.isArray(data.items)||!data.items.every(r=>r&&uuid(r.id)&&
        r.employeeId===s.employeeId&&typeof r.day==='string'&&r.day.startsWith(s.period+'-')&&
        ['rate','earn','payment','advance','void'].includes(r.kind)&&
        (r.kind!=='rate'||models.includes(r.model)&&rate(r))&&(r.kind==='rate'||r.kind==='void'||decimal(r.amount)))){
      throw Error('INVALID_RESPONSE');
    }
  }
  function transport(s,name,body,signal){
    const assertAuthorized=()=>{
      if(signal.aborted||!allowed(s)||s.readOnly&&name!=='team')throw Error('STALE_CONTEXT');
    };
    assertAuthorized();
    return s.options.request('workerPiecework.'+name,body,{signal,authenticated:true,assertAuthorized});
  }
  function denied(error){
    return [401,403].includes(error?.status)||['ACCESS_DENIED','INVALID_EMPLOYEE','APP_ACCESS_DENIED','AUTH_REQUIRED','SESSION_REVOKED'].includes(error?.code);
  }
  function report(s,kind,act){
    s.stopEmoji?.();s.stopEmoji=null;
    s.status.replaceChildren();s.status.hidden=!kind;
    if(kind==='saved'){
      const ok=symbol('settled');s.status.append(ok);
      s.stopEmoji=root.WFAnimatedEmoji?.play?.(ok,'👍',{overlay:true});
    }
    if(kind)s.status.append(el('span',null,t(s,kind)));
    if(act)s.status.append(button(s,'retry',act));
    s.status.dataset.state=kind||'';
  }
  async function read(s,notice=''){
    if(active!==s||s.writing)return;
    if(!allowed(s)){if(!doc.hidden&&root.navigator.onLine!==false)close(false);return;}
    s.reader?.abort();
    const reader=s.reader=new AbortController(),signal=reader.signal;
    s.body.replaceChildren();s.data=null;s.member=null;
    report(s,'loading');
    try{
      s.core=root.WFFinanceCore||await root.WFFinanceEntry.loadCore();
      const query={period:s.period};
      if(s.readOnly)query.leaderId=s.leaderId;
      if(s.employeeId)query.employeeId=s.employeeId;
      const data=await transport(s,'team',query,signal);
      if(signal.aborted||active!==s)return;
      if(!current(s)){if(!doc.hidden)close(false);return;}
      validate(s,data);
      s.data=data;s.leaderId=data.leaderId;
      s.member=data.members.find(m=>m.id===s.employeeId);
      const last=pending.get(s.session);
      if(last&&data.items.some(r=>r.id===last.commandId)){
        pending.delete(s.session);notice='saved';s.edit=null;
      }
      if(s.edit&&s.edit.version!==data.version&&!pending.has(s.session)){
        s.edit=null;notice='conflict';
      }
      if(!s.member&&s.employeeId){
        s.employeeId=null;s.edit=null;pending.delete(s.session);
      }
      draw(s,notice);
    }catch(error){
      if(signal.aborted||active!==s)return;
      if(denied(error)||!current(s)&&!doc.hidden&&navigator.onLine!==false){close(false);return;}
      report(s,navigator.onLine===false?'offline':'failed',()=>read(s));
    }finally{if(s.reader===reader)s.reader=null;}
  }
  async function send(s,command){
    if(s.readOnly||s.writing||!allowed(s)||s.reader||!s.member?.active||s.member.id!==command.employeeId||
      s.period!==command.period||!s.data||s.data.readOnly)return;
    const prior=pending.get(s.session);
    if(prior&&prior!==command)return;
    pending.set(s.session,command);s.writing=true;s.body.inert=true;
    report(s,'pending');
    let notice;
    try{
      const receipt=await transport(s,'teamRecord',command,s.stop.signal);
      if(!current(s))return;
      if(receipt?.id!==command.commandId)throw Error('INVALID_RECEIPT');
      pending.delete(s.session);s.edit=null;notice='saved';
    }catch(error){
      if(active!==s)return;
      if(denied(error)){pending.delete(s.session);close(false);return;}
      if(['CONFLICT','INVALID_FINANCE_INPUT','IDEMPOTENCY_MISMATCH','INVALID_ATTENDANCE','INVALID_PAID_PERIOD','INVALID_CURRENCY'].includes(error?.code)){
        pending.delete(s.session);s.edit=null;notice=error.code==='CONFLICT'?'conflict':'invalid';
      }
    }finally{
      if(active===s){
        s.writing=false;s.body.inert=false;
        if(allowed(s))read(s,notice);
        else if(navigator.onLine===false)report(s,'offline');
        else if(!doc.hidden)close(false);
      }
    }
  }
  function stats(s,rows){
    const group=el('div','stats');
    for(const [id,raw] of rows){
      const v=typeof raw==='bigint'?raw:s.core.units(raw);
      const excess=id==='remaining'&&v<0n;
      const block=el('div','metric');
      block.dataset.value=id;block.classList.toggle('tl-negative',v<0n);
      block.append(el('small',null,t(s,excess?'excess':id)),el('bdi',null,money(s,s.core.fixed(excess?-v:v))));
      group.append(block);
    }
    return group;
  }
  function summary(s){
    const data=s.data,block=el('section','summary');
    const head=el('div','line');
    head.append(identity(data.leaderName,t(s,'production')),el('bdi','amount',money(s,data.production)));
    let earned=0n,paid=0n,owed=0n,extra=0n;
    for(const m of data.members){
      const accrual=s.core.units(m.earned),sent=s.core.units(m.paid);
      earned+=accrual;paid+=sent;
      // One person's advance cannot settle somebody else's unpaid wages.
      if(accrual>sent)owed+=accrual-sent;else extra+=sent-accrual;
    }
    const production=s.core.units(data.production);
    block.append(head,stats(s,[['costs',earned],['paid',paid],['netWages',production-earned],['netPayments',production-paid]]));
    if(earned>0n||extra>0n){
      const meter=el('div','coverage'),line=el('div','line');
      if(earned>0n){
        const percent=Number((earned-owed)*100n/earned);
        const track=el('div','track'),fill=el('div','fill');
        track.setAttribute('role','progressbar');track.setAttribute('aria-label',t(s,'coverage'));
        track.setAttribute('aria-valuenow',String(percent));
        fill.style.inlineSize=percent+'%';track.append(fill);
        const left=el('span',null,t(s,'coverage')+' ');left.append(el('bdi',null,percent+'%'));
        const right=el('span',null,t(s,'owed')+' ');right.append(el('bdi',null,money(s,s.core.fixed(owed))));
        line.append(left,right);meter.append(line,track);
      }
      if(extra>0n){
        const info=el('div','negative',t(s,'excess')+' ');info.append(el('bdi',null,money(s,s.core.fixed(extra))));
        meter.append(info);
      }
      block.append(meter);
    }
    return block;
  }
  function memberCard(s,m){
    const btn=el('button','member'),details=el('span','balance');
    const rate=m.model?t(s,m.model)+' · '+money(s,m.rate):t(s,'noRate');
    const value=s.core.units(m.balance),excess=value<0n;
    details.append(el('small',null,t(s,excess?'excess':'remaining')),el('bdi',null,money(s,s.core.fixed(excess?-value:value))));
    if(excess)details.classList.add('tl-negative');
    btn._memberId=m.id;
    btn.append(identity(m.name,m.active?rate:t(s,'inactive')),details,icon('next'));
    btn.setAttribute('aria-pressed',String(m.id===s.employeeId));btn.disabled=!!pending.get(s.session);
    btn.onclick=()=>{
      if(!allowed(s)||s.writing||pending.has(s.session))return;
      s.employeeId=m.id;s.edit=null;s.focusDetail=true;s.listTop=s.body.scrollTop;
      read(s);
    };
    return btn;
  }
  function roster(s){
    const pane=el('section','roster'),head=el('div','line'),field=el('div','search');
    const heading=el('h3',null,t(s,'roster')),count=el('span','count');heading.prepend(symbol('team'));
    count.setAttribute('aria-live','polite');head.append(heading,count);
    const search=el('input');search.type='search';search.autocomplete='off';search.placeholder=t(s,'find');
    search.setAttribute('aria-label',search.placeholder);search.value=s.query;field.append(icon('find'),search);
    const list=el('div','people'),empty=el('p','empty',t(s,'empty'));
    const group=el('div','filters');group.setAttribute('role','group');group.setAttribute('aria-label',t(s,'roster'));
    if(!s.filter)s.filter='allWorkers';
    const choices=[
      ['allWorkers',()=>true],['outstanding',r=>r.value>0n],
      ['extraPaid',r=>r.value<0n],['unset',r=>r.member.active&&!r.member.model]
    ];
    const members=s.data.members.map(member=>({member,name:key(member.name),value:s.core.units(member.balance)}));
    const more=button(s,'more',()=>{
      const from=list.childElementCount;s.limit=from+30;filter();
      list.children[from]?.focus({preventScroll:true});
    },'more');
    function filter(){
      const term=key(s.query),visible=members.filter(r=>r.name.includes(term));
      const matches=visible.filter(choices.find(([id])=>id===s.filter)[1]);
      for(const chip of group.children){
        const [id,test]=choices.find(([name])=>name===chip.dataset.filter);
        const n=visible.filter(test).length;
        chip.hidden=!n&&id!==s.filter&&id!=='allWorkers';
        chip.setAttribute('aria-pressed',String(id===s.filter));
        chip.lastChild.textContent=String(n);
      }
      count.textContent=String(matches.length);
      const slice=matches.slice(0,s.limit||30);
      list.replaceChildren(...slice.map(row=>row.card||(row.card=memberCard(s,row.member))));
      empty.hidden=!!matches.length;more.hidden=slice.length===matches.length;
    }
    for(const [id] of choices){
      const b=button(s,id,()=>{s.filter=id;s.limit=30;filter();},'filter');
      b.dataset.filter=id;b.append(el('bdi'));group.append(b);
    }
    search.oninput=()=>{s.query=search.value;s.limit=30;filter();};
    filter();pane.append(head,field,group,list,empty,more);return pane;
  }
  function statement(s){
    const pane=el('section','statement'),heading=el('h3',null,t(s,'history'));
    heading.prepend(icon('history'));pane.append(heading);
    const list=el('ol'),items=s.data.items;
    if(!items.length){pane.append(el('p','empty',t(s,'empty')));return pane;}
    const more=button(s,'more',appendNext);
    let index=0;
    function appendNext(){
      const until=Math.min(items.length,index+30);
      for(;index<until;index++){
        const item=items[index],row=el('li'),head=el('div','line'),line=el('div','line');
        row.dataset.kind=item.kind;
        const label=el('strong',null,t(s,item.kind));
        label.prepend(icon(item.kind));
        const day=el('time',null,date(s,item.day));day.dateTime=item.day;
        head.append(label,day);row.append(head);
        if(models.includes(item.model)&&decimal(item.rate)){
          const basis=el('span',null,t(s,item.model)+' · ');
          const calculation=el('bdi',null,(item.kind==='earn'&&item.model==='piece'?
            s.core.amount(item.quantity,s.lang)+' × ':'')+money(s,item.rate));
          calculation.dir='ltr';basis.append(calculation);line.append(basis);
        }
        if(item.kind!=='rate'&&decimal(item.amount))line.append(el('bdi','amount',money(s,item.amount)));
        if(line.childElementCount)row.append(line);
        if(item.note){const note=el('p',null,item.note);note.dir='auto';row.append(note);}
        if(item.voided){row.classList.add('tl-voided');row.append(el('span','tag',t(s,'voided')));}
        else if(!s.readOnly&&s.member.active&&!pending.has(s.session)&&['earn','payment','advance'].includes(item.kind)){
          const cancel=button(s,'void',()=>edit(s,'void',item),'void');
          cancel.setAttribute('aria-label',[t(s,'void'),t(s,item.kind),date(s,item.day),money(s,item.amount)].join(' · '));
          row.append(cancel);
        }
        list.append(row);
      }
      more.hidden=index===items.length;
    }
    appendNext();pane.append(list,more);return pane;
  }
  function effective(s,day){
    const rate=s.data.items.find(row=>row.kind==='rate'&&!row.voided&&row.day<=day);
    if(rate)return rate;
    if(!s.data.items.some(row=>row.kind==='rate'))return s.member;
    return {model:s.member.openingModel,rate:s.member.openingRate};
  }
  function lastDay(s){
    const [y,m]=s.period.split('-').map(Number);
    return s.period===s.core.day().slice(0,7)?s.core.day():s.core.day(new Date(y,m,0));
  }
  function edit(s,kind,target){
    if(!allowed(s)||s.readOnly||s.writing||!s.member.active||pending.has(s.session))return;
    s.edit={kind,target,version:s.data.version,day:target?.day||lastDay(s),model:s.member.model||'monthly',note:'',quantity:'',rate:'',amount:''};
    s.focusDetail=true;draw(s);
  }
  function form(s){
    const draft=s.edit,{kind,target}=draft;
    const form=el('form','form'),title=el('h4',null,t(s,kind));
    title.prepend(icon(kind));form.append(title);
    const field=(id,name=id,type='text')=>{
      const label=el('label',null,t(s,id)),input=el('input');
      input.name=name;input.type=type;input.autocomplete='off';input.value=draft[name];
      input.required=name!=='note';input.dir=name==='note'?'auto':'ltr';
      if(!['day','note'].includes(name)){
        input.inputMode=name==='quantity'?'numeric':'decimal';input.maxLength=name==='quantity'?6:13;
      }
      input.oninput=()=>{draft[name]=input.value;};
      label.append(input);form.append(label);return input;
    };
    if(target){
      const review=el('div','line');
      review.append(el('strong',null,t(s,target.kind)),el('bdi',null,money(s,target.amount)));
      form.append(review);
    }
    const day=field('day','day','date');day.min=s.period+'-01';day.max=lastDay(s);day.readOnly=!!target;
    if(!target){
      const today=s.core.day(),yesterday=s.core.day(new Date(new Date(today+'T12:00:00').getTime()-86400000));
      const shortcuts=el('div','dates');
      const dates=today.startsWith(s.period)?[['todayShort',today],['yesterdayShort',yesterday],['startMonth',day.min]]:
        [['startMonth',day.min],['endMonth',day.max]];
      const used=new Set();
      const select=()=>{for(const b of shortcuts.children)b.setAttribute('aria-pressed',String(b.dataset.day===day.value));};
      for(const [id,when] of dates){
        if(!when.startsWith(s.period)||used.has(when))continue;
        used.add(when);
        const pick=button(s,id,()=>{day.value=when;day.dispatchEvent(new Event('input',{bubbles:true}));},'shortcut');
        pick.dataset.day=when;shortcuts.append(pick);
      }
      day.addEventListener('input',select);select();form.append(shortcuts);
    }
    let quantity,value;
    if(kind==='rate'){
      const group=el('div','choices');group.setAttribute('role','group');group.setAttribute('aria-label',t(s,'model'));
      for(const model of models){
        const btn=button(s,model,()=>{
          draft.model=model;
          for(const other of group.children)other.setAttribute('aria-pressed',String(btn===other));
          update();
        },'choice');
        btn.dataset.model=model;btn.setAttribute('aria-pressed',String(draft.model===model));group.append(btn);
      }
      form.append(group);value=field('wage','rate');
    }else if(kind==='earn')quantity=field('quantity');
    else if(kind!=='void')value=field('amount');
    const transfer=kind==='payment'||kind==='advance';
    const balance=transfer?s.core.units(s.member.balance):0n;
    const full=kind==='payment'&&price(s,s.core.fixed(balance));
    if(full){
      const entry=el('div','paymentInput');
      entry.append(value.parentElement,button(s,'fullBalance',()=>{
        value.value=full;
        value.dispatchEvent(new Event('input',{bubbles:true}));
      },'settle'));
      form.append(entry);
    }
    const line=el(transfer?'output':'div','line'),rate=el('span'),sum=el(transfer?'bdi':'output','amount');
    line.append(rate,sum);
    if(transfer){
      line.classList.add('tl-projection');line.setAttribute('aria-atomic','true');form.append(line);
    }
    field('note').maxLength=500;
    const error=el('p','error');error.setAttribute('role','status');
    const actions=el('div','choices'),save=el('button','primary');
    save.type='submit';if(target)save.classList.add('tl-danger');
    actions.append(button(s,'cancel',()=>stepUp(s)),save);
    if(!transfer)form.append(line);
    form.append(error,actions);
    function update(){
      const payload={kind,day:day.value,note:draft.note.trim()};
      let issue='',label=target?'confirm':'save',valid=true,total='';
      if(target)payload.targetId=target.id;
      if(value){
        const amount=price(s,value.value);
        value.setAttribute('aria-invalid',String(!!value.value&&!amount));
        if(!amount){valid=false;if(value.value)issue='invalid';}
        if(kind==='rate'){payload.model=draft.model;payload.rate=amount;}
        else payload.amount=amount;
        if(transfer){
          const net=balance-(amount?s.core.units(amount):0n);
          line.classList.toggle('tl-negative',net<0n&&!!amount);
          rate.textContent=amount?t(s,net<0n?'excessPreview':kind==='payment'?'afterPayment':'afterAdvance'):'';
          if(amount)total=s.core.fixed(net<0n?-net:net);
        }else if(amount)total=amount;
      }
      if(kind==='earn'){
        const basis=effective(s,payload.day),piece=basis.model==='piece';
        quantity.parentElement.hidden=!piece;quantity.required=piece;
        const raw=digits(quantity.value);
        const n=piece?(/^\d{1,6}$/.test(raw)?Number(raw):0):1;
        if(!n){valid=false;if(raw)issue='invalid';}
        if(!basis.model)issue='noRate';
        else{
          rate.textContent=t(s,basis.model)+' · '+money(s,basis.rate);
          if(!piece){
            label=basis.model==='monthly'?'monthlySave':'dailySave';
            if(s.data.items.some(r=>r.kind==='earn'&&!r.voided&&r.model===basis.model&&
              (r.model==='monthly'||r.day===day.value)))issue='duplicate';
          }
          if(n)total=s.core.fixed(s.core.units(basis.rate)*BigInt(n));
        }
        if(!basis.model)rate.textContent='';
        payload.quantity=n;
      }
      if(payload.day<day.min||payload.day>day.max||!day.validity.valid||payload.note.length>500)issue='invalid';
      sum.textContent=total?money(s,total):'';
      line.hidden=!total&&!rate.textContent;
      error.hidden=!issue;error.textContent=issue?t(s,issue):'';
      save.textContent=t(s,label);
      save.disabled=!valid||!!issue||!allowed(s)||s.writing||pending.has(s.session);
      return payload;
    }
    // A change on blur can interrupt the following tap in WebKit. Update on input.
    form.oninput=update;
    form.onsubmit=event=>{
      event.preventDefault();
      if(!form.isConnected||s.edit!==draft||!current(s))return;
      const payload=update();
      if(save.disabled)return;
      send(s,Object.freeze({...payload,employeeId:s.member.id,period:s.period,version:s.data.version,commandId:root.crypto.randomUUID()}));
    };
    update();return form;
  }
  function detail(s){
    const member=s.member,pane=el('section','detail'),card=el('div','card');
    const head=el('div','line'),caption=member.model?t(s,member.model)+' · '+money(s,member.rate):t(s,'noRate');
    head.append(identity(member.name,caption));
    if(!member.active)head.append(el('span','tag',t(s,'inactive')));
    card.append(head,stats(s,[['earned',member.earned],['paid',member.paid],['remaining',member.balance]]));
    const last=pending.get(s.session);
    if(last){
      const summary=el('div','line');
      summary.append(el('strong',null,t(s,last.kind)),el('time',null,date(s,last.day)));
      if(last.rate||last.amount)summary.append(el('bdi',null,money(s,last.rate||last.amount)));
      if(last.quantity)summary.append(el('bdi',null,'× '+last.quantity));
      card.append(summary);
      if(member.active)card.append(button(s,'retry',()=>send(s,last),'primary'));
    }else if(!s.readOnly&&member.active){
      if(s.edit)card.append(form(s));
      else{
        const actions=el('div','actions');
        for(const kind of ['rate','earn','payment','advance']){
          const action=button(s,kind,()=>edit(s,kind),'action');action.dataset.action=kind;
          if(kind==='earn')action.disabled=!member.model;
          if(kind===(member.model?'earn':'rate'))action.classList.add('tl-primary');
          actions.append(action);
        }
        card.append(actions);
      }
    }
    pane.append(card,statement(s));return pane;
  }
  function draw(s,notice=''){
    if(!s.data||!current(s))return;
    report(s,pending.has(s.session)?'unknown':notice);
    s.page.dataset.detail=String(!!s.member);
    s.month.textContent=date(s,s.period,true);
    s.pick.value=s.period;s.pick.max=s.core.day().slice(0,7);
    s.pick.disabled=!!pending.has(s.session)||!!s.edit;
    s.thisMonth.hidden=s.period===s.pick.max;s.thisMonth.disabled=s.pick.disabled;
    s.periodBar.hidden=!!s.edit;
    s.next.disabled=s.period>=s.core.day().slice(0,7)||pending.has(s.session);
    s.prev.disabled=s.period<='1900-01'||pending.has(s.session);
    const columns=el('div','columns');
    columns.append(roster(s));
    if(s.member)columns.append(detail(s));
    s.body.replaceChildren(summary(s),columns);
    s.body.scrollTop=s.member?0:s.listTop;
    if(s.focusDetail&&s.member){
      const panel=s.body.querySelector('.tl-form,.tl-card');
      panel.tabIndex=-1;panel.focus({preventScroll:true});
      if(s.edit)panel.scrollIntoView({block:'nearest'});
    }else if(!s.member&&s.focusMember){
      const target=[...s.body.querySelectorAll('.tl-member')].find(b=>b._memberId===s.focusMember);
      (target||s.body.querySelector('.tl-filter[aria-pressed=true]'))?.focus({preventScroll:true});
    }
    s.focusDetail=s.focusMember=null;
  }
  function shift(s,delta){
    if(s.writing||s.reader||!s.data||pending.has(s.session)||!allowed(s))return;
    const [year,month]=s.period.split('-').map(Number);
    const next=s.core.day(new Date(year,month-1+delta,1)).slice(0,7);
    if(next>s.core.day().slice(0,7)||next<'1900-01')return;
    if(s.edit||next===s.period)return;
    s.period=next;s.listTop=0;s.month.textContent=date(s,next,true);
    // A former worker can be absent from an adjacent month's owner roster.
    if(s.readOnly)s.employeeId=null;
    read(s);
  }
  function toggle(s,show){
    s.help.setAttribute('aria-expanded',String(show));
    s.guide.hidden=!show;s.guide.replaceChildren();
    if(show){
      s.guide.append(el('p',null,t(s,'info')));
      if(!s.readOnly)s.guide.append(el('p',null,t(s,'steps')));
    }else s.help.focus({preventScroll:true});
  }
  function stepUp(s){
    if(!s.guide.hidden){toggle(s,false);return;}
    if(s.writing||pending.has(s.session)){close(true);return;}
    if(s.edit){s.edit=null;s.focusDetail=true;draw(s);return;}
    if(s.employeeId){
      s.focusMember=s.employeeId;s.employeeId=null;s.edit=null;
      if(s.data&&!s.reader) {s.member=null;draw(s);}
      else read(s);
      return;
    }
    close(true);
  }
  function inner(s){return !s.guide.hidden||!!s.employeeId&&!s.writing&&!pending.has(s.session);}
  function back(){
    const s=active;
    if(!s)return false;
    if(inner(s))stepUp(s);
    else if(root.history.state?.wfTeamLedger===s.token){
      if(!s.leaving){s.leaving=true;root.history.back();}
    }else close(true);
    return true;
  }
  function push(s){
    try{root.history.pushState({...root.history.state,wfTeamLedger:s.token},'');}catch{}
  }
  function handleHistory(event){
    const s=active;
    if(!s||event.state?.wfTeamLedger===s.token)return false;
    event.stopImmediatePropagation();s.leaving=false;
    if(inner(s))push(s);
    stepUp(s);return true;
  }
  function close(restore=false){
    const s=active;
    if(!s)return;
    const focus=restore&&!doc.hidden&&current(s);
    active=null;s.reader?.abort();s.stop.abort();s.page.remove();
    for(const node of s.parked)node.removeAttribute('inert');
    delete doc.documentElement.dataset.teamLedger;
    if(root.history.state?.wfTeamLedger===s.token){
      const {wfTeamLedger,...state}=root.history.state;
      root.history.replaceState(state,'');
    }
    if(focus){
      const origin=s.options.origin?.isConnected?s.options.origin:!s.readOnly&&doc.querySelector('#wfPiecework .tl-entry');
      origin?.focus?.({preventScroll:true});
    }
  }
  function open(options){
    if(active||!options?.isCurrent?.()||typeof options.request!=='function'||typeof options.readOnly!=='boolean'||
      options.readOnly&&!uuid(options.leaderId)||doc.hidden||options.signal?.aborted)return false;
    const lang=languages.includes(options.lang)?options.lang:'en',page=el('section');
    const stop=new AbortController(),{signal}=stop,session=options.sessionScope||options;
    const last=pending.get(session);
    const now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    const s=active={page,options,lang,stop,session,token:root.crypto.randomUUID(),readOnly:options.readOnly,
      leaderId:options.leaderId,employeeId:last?.employeeId,period:last?.period||month,listTop:0,query:''};
    s.parked=[...doc.querySelectorAll('#wfPiecework,#mainContent,.page.active,#mkWork,.navbar,.wf-chat-dock,.wf-worker-notice')]
      .filter(host=>!host.closest('[inert]'));
    for(const node of s.parked)node.setAttribute('inert','');
    page.id='wfTeamLedger';page.lang=lang;page.dir=lang==='ar'?'rtl':'ltr';
    page.setAttribute('role','region');page.setAttribute('aria-labelledby','wfTeamTitle');
    const head=el('header'),title=el('h2',null,t(s,s.readOnly?'viewer':'title'));
    title.tabIndex=-1;title.id='wfTeamTitle';
    if(s.readOnly)title.append(el('small','tag',t(s,'readonly')));
    s.help=button(s,'help',()=>toggle(s,s.guide.hidden));s.help.setAttribute('aria-expanded','false');
    s.guide=el('aside','guide');s.guide.hidden=true;s.guide.id='wfTeamGuide';s.help.setAttribute('aria-controls',s.guide.id);
    head.append(button(s,'back',back,'back',true),title,s.help);
    const period=el('div','period');
    s.month=el('strong',null,s.period);
    s.prev=button(s,'prev',()=>shift(s,-1),'prev',true);s.next=button(s,'next',()=>shift(s,1),'next',true);
    const refresh=button(s,'refresh',()=>{if(allowed(s)&&!s.reader&&!s.writing)read(s);},'refresh',true);
    const monthLabel=el('label','month');s.periodBar=period;
    s.pick=el('input');s.pick.type='month';s.pick.min='1900-01';s.pick.value=s.period;
    s.pick.setAttribute('aria-label',t(s,'periodPick'));
    const jump=value=>{
      if(/^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&value>=s.pick.min&&value<=s.pick.max){
        const [y,m]=value.split('-').map(Number),[yy,mm]=s.period.split('-').map(Number);
        shift(s,(y-yy)*12+m-mm);
      }
      s.pick.value=s.period;
    };
    s.pick.onchange=()=>jump(s.pick.value);
    s.thisMonth=button(s,'currentMonth',()=>jump(s.pick.max),'current');s.thisMonth.hidden=true;
    if(s.pick.type==='month'){
      monthLabel.append(symbol('calendar'),s.month,s.pick);
      period.append(s.prev,monthLabel,s.next,refresh,s.thisMonth);
    }else period.append(s.prev,s.month,s.next,refresh,s.thisMonth);
    s.status=el('div','status');s.status.setAttribute('role','status');
    s.body=el('div','body');
    page.append(head,s.guide,period,s.status,s.body);
    doc.documentElement.dataset.teamLedger='open';doc.body.append(page);
    push(s);root.WFTurn?.enter?.(page);title.focus({preventScroll:true});
    options.signal?.addEventListener('abort',()=>close(false),{once:true,signal});
    const sync=()=>{
      if(!options.isCurrent()&&!doc.hidden&&navigator.onLine!==false){close(false);return;}
      if(!doc.hidden&&navigator.onLine!==false&&!s.writing&&!s.reader)read(s);
    };
    const check=()=>{if(!options.isCurrent())close(false);};
    for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(event,check,{signal});
    root.addEventListener('pagehide',()=>close(false),{signal});
    root.addEventListener('offline',()=>{s.reader?.abort();s.body.inert=true;report(s,'offline');},{signal});
    root.addEventListener('online',()=>{s.body.inert=false;sync();},{signal});
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)sync();},{signal});
    if(navigator.onLine===false)report(s,'offline');else read(s);
    return true;
  }
  root.addEventListener('popstate',handleHistory,true);
  root.addEventListener('keydown',event=>{
    if(!active||event.key!=='Escape'||event.defaultPrevented||event.isComposing||
       doc.querySelector('dialog[open],.modal-ov.open,.delete-modal-ov.open'))return;
    event.preventDefault();event.stopImmediatePropagation();back();
  },true);
  root.WFTeamLedger=Object.freeze({open,close,back,handleHistory,title:lang=>local(lang,'title')});
})(window);
