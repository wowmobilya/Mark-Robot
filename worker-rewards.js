/* One private activity view and a minimal public score board, shared across WOW apps. */
(function(root){
  'use strict';
  const doc=root.document;
  const copy={
    title:'مكافآت الفريق|Team rewards|Ekip ödülleri|Récompenses d’équipe|Награды команды',
    close:'إغلاق|Close|Kapat|Fermer|Закрыть',
    back:'رجوع|Back|Geri|Retour|Назад',
    refresh:'تحديث|Refresh|Yenile|Actualiser|Обновить',
    loading:'جارٍ التحميل…|Loading…|Yükleniyor…|Chargement…|Загрузка…',
    retry:'تعذّر التحميل. جرّب التحديث.|Could not load. Try refreshing.|Yüklenemedi. Yenilemeyi deneyin.|Impossible de charger. Actualisez la page.|Не удалось загрузить. Обновите страницу.',
    off:'مكافآت الفريق متوقفة|Team rewards are paused|Ekip ödülleri duraklatıldı|Récompenses suspendues|Награды приостановлены',
    enable:'تفعيل المكافآت|Enable rewards|Ödülleri aç|Activer les récompenses|Включить награды',
    disable:'إيقاف المكافآت|Pause rewards|Ödülleri duraklat|Suspendre les récompenses|Приостановить награды',
    delegate:'تحديث التفويض|Update delegation|Yetkiyi güncelle|Modifier la délégation|Изменить полномочия',
    assistant:'مساعد إدارة النقاط|Points assistant|Puan asistanı|Assistant pour les points|Помощник по баллам',
    inactive:'مساعد غير نشط|Inactive assistant|Etkin olmayan asistan|Assistant inactif|Неактивный помощник',
    plus:'إضافة نقاط|Add points|Puan ekle|Ajouter des points|Добавить баллы',
    minus:'خصم نقاط|Deduct points|Puan düş|Retirer des points|Списать баллы',
    nobody:'بدون مساعد|No assistant|Asistan yok|Aucun assistant|Без помощника',
    scope:'يمكن لمساعد واحد تعديل نقاط الآخرين فقط. تبقى المدفوعات للإدارة.|One assistant can adjust others’ points. Only the owner can record payments.|Bir asistan başkalarının puanlarını düzenleyebilir. Ödemeleri yalnızca iş sahibi kaydeder.|Un assistant peut modifier les points des autres. Seul le propriétaire enregistre les paiements.|Один помощник может менять баллы других сотрудников. Только владелец отмечает выплаты.',
    board:'ترتيب الفريق|Team standings|Ekip sıralaması|Classement de l’équipe|Рейтинг команды',
    points:'نقطة|points|puan|points|баллы',
    search:'ابحث بالاسم|Search by name|Ada göre ara|Chercher par nom|Поиск по имени',
    order:'عرض الترتيب|Sort standings|Sıralama|Trier le classement|Порядок',
    high:'الأعلى نقاطًا|Highest points|En yüksek puan|Points décroissants|По убыванию',
    low:'الأقل نقاطًا|Lowest points|En düşük puan|Points croissants|По возрастанию',
    near:'حول ترتيبي|Near my rank|Sırama yakın|Autour de mon rang|Рядом со мной',
    none:'لا توجد نتائج|No results|Sonuç yok|Aucun résultat|Нет результатов',
    me:'أنت|You|Siz|Vous|Вы',
    profile:'ملفي ومكافآتي|My rewards|Ödüllerim|Mes récompenses|Мои награды',
    current:'ترتيبك|Your rank|Sıranız|Votre rang|Ваше место',
    gap:'لبلوغ المركز التالي|to reach the next rank|sonraki sıraya ulaşmak için|pour atteindre le rang suivant|до следующего места',
    first:'أنت في الصدارة|You’re in the lead|Lider sizsiniz|Vous êtes en tête|Вы в лидерах',
    team:'أعضاء الفريق|Team members|Ekip üyeleri|Membres|В команде',
    earned:'المستحقات الكلية|Total earned|Toplam kazanç|Total acquis|Начислено',
    paidTitle:'المدفوع|Paid|Ödenen|Versé|Выплачено',
    pending:'بانتظار الدفع|Awaiting payment|Ödeme bekliyor|À verser|Ожидает выплаты',
    promotions:'الترقيات|Promotions|Terfiler|Promotions|Повышения',
    history:'سجل النقاط والمكافآت|Points & rewards history|Puan ve ödül geçmişi|Historique des points et récompenses|История баллов и наград',
    rules:'كل 10 نقاط تمنحك 100 دولار، وكل 1000 نقطة تمنحك ترقية. يُحتسب كل إنجاز مرة واحدة.|Earn $100 every 10 points and a promotion every 1,000. Each milestone counts once.|Her 10 puanda 100 dolar, her 1.000 puanda bir terfi. Her eşik yalnız bir kez sayılır.|100 $ tous les 10 points, une promotion tous les 1 000 points. Chaque palier compte une seule fois.|За каждые 10 баллов — 100 $, за 1 000 — повышение. Каждый рубеж учитывается один раз.',
    next:'المكافأة التالية|Next reward|Sonraki ödül|Prochaine récompense|Следующая награда',
    promotion:'الترقية التالية|Next promotion|Sonraki terfi|Prochaine promotion|Следующее повышение',
    award:'تعديل النقاط|Adjust points|Puanları düzenle|Modifier les points|Изменить баллы',
    delta:'النقاط من ‎−1000 إلى ‎+1000|Points from −1,000 to +1,000|−1.000 ile +1.000 arası puan|Points de −1 000 à +1 000|Баллы от −1 000 до +1 000',
    note:'سبب التعديل|Reason for adjustment|Değişiklik nedeni|Motif de modification|Причина изменения',
    paid:'تسجيل دفعة|Record payment|Ödeme kaydet|Enregistrer un paiement|Записать выплату',
    amount:'المبلغ بالدولار|Amount in USD|Tutar (USD)|Montant en USD|Сумма в долларах',
    manual:'سجّل المبلغ الذي دفعته فعليًا. هذا الإجراء لا يحوّل أموالًا.|Record only what you already paid. This does not transfer money.|Yalnızca ödediğiniz tutarı kaydedin. Para transferi yapılmaz.|Enregistrez uniquement le montant déjà versé. Aucun transfert d’argent ne sera effectué.|Запишите только уже выплаченную сумму. Деньги не переводятся.',
    confirm:'تأكيد|Confirm|Onayla|Confirmer|Подтвердить',
    cancel:'إلغاء|Cancel|İptal|Annuler|Отмена',
    saved:'تم الحفظ|Saved|Kaydedildi|Enregistré|Сохранено',
    uncertain:'تعذّر تأكيد النتيجة. راجع السجل قبل إعادة المحاولة.|Result unconfirmed. Check the history before retrying.|Sonuç doğrulanamadı. Tekrar denemeden önce geçmişi kontrol edin.|Résultat incertain. Vérifiez l’historique avant de réessayer.|Результат не подтверждён. Проверьте историю перед повтором.',
    conflict:'تغيّرت البيانات أو الصلاحيات. راجع الحالة الحالية.|Data or permissions changed. Review the latest status.|Veriler veya izinler değişti. Son durumu kontrol edin.|Données ou droits modifiés. Vérifiez l’état actuel.|Данные или права изменились. Проверьте текущее состояние.'
  };
  const shapes={
    trophy:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-5 2h10m-7-3h4',
    star:'m12 2 3 6.5 7 .9-5.2 4.9 1.3 7-6.1-3.4-6.1 3.4 1.3-7L2 9.4l7-.9Z',
    up:'m5 18 7-7 7 7M5 11l7-7 7 7',
    search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6',
    arrow:'M4 12h16m-7-7 7 7-7 7',
    refresh:'M20 9a8 8 0 0 0-14-2L3 10m0-6v6h6m-5 5a8 8 0 0 0 14 2l3-3m0 6v-6h-6',
    close:'M6 6l12 12M6 18 18 6',back:'M20 12H4m7-7-7 7 7 7',
    team:'M3 20v-2q0-4 4-4h4q4 0 4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a3.5 3.5 0 0 1 0 7m0 3q4 0 4 6'
  };
  function el(tag,cls='',text){
    const e=doc.createElement(tag);if(cls)e.className='wr-'+cls;if(text!=null)e.textContent=text;return e;
  }
  function icon(id){
    const s=el('span','icon');s.setAttribute('aria-hidden','true');s.dataset.icon=id;
    s.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[id]+'"/></svg>';return s;
  }
  function open({request,current,language,workspaceId,focusId}){
    if(typeof request!=='function'||typeof current!=='function'||!current()||doc.getElementById('wfWorkerRewards'))return null;
    const raw=typeof language==='function'?language():language;
    const lang=String(raw||doc.documentElement.lang).split('-')[0];
    const locale=['ar','en','tr','fr','ru'].includes(lang)?lang:'ar';
    const index=['ar','en','tr','fr','ru'].indexOf(locale);
    const t=id=>copy[id].split('|')[index];
    const number=new Intl.NumberFormat(locale);
    const dollars=locale==='ar'?{format:n=>number.format(n)+' دولار'}:new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:0});
    const timestamp=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});
    const score=n=>number.format(n)+' '+t('points');
    const signed=n=>(n>0?'+':'')+score(n);
    const prior=doc.activeElement,stop=new AbortController(),{signal}=stop;
    const dialog=el('dialog');dialog.id='wfWorkerRewards';dialog.lang=locale;dialog.dir=locale==='ar'?'rtl':'ltr';
    dialog.setAttribute('aria-labelledby','wfRewardsTitle');
    const heading=el('h2','heading',t('title'));heading.id='wfRewardsTitle';heading.tabIndex=-1;
    const header=el('header','header'),body=el('section','content'),status=el('p','status');
    status.setAttribute('role','status');
    const back=button('back',goBack,'back'),close=button('close',dispose,'close');
    const refresh=button('refresh',()=>read(viewId),'refresh');
    header.append(back,heading,refresh,close);dialog.append(header,status,body);
    let board,viewId,epoch=0,writing=false,review,restore,query='',sort='high',anchor=null;
    const observer=new MutationObserver(check);
    function dispose(){
      if(signal.aborted)return;
      stop.abort();observer.disconnect();epoch++;dialog.close();dialog.remove();
      board=review=restore=null;
      if(prior?.isConnected&&!prior.closest('[hidden],[inert]'))prior.focus({preventScroll:true});
    }
    function check(){
      if(signal.aborted)return false;
      if(!current()||!dialog.isConnected){dispose();return false;}
      return true;
    }
    function button(id,fn,symbol,caption=t(id)){
      const b=el('button','button');b.type='button';b.dataset.rewardAction=id;
      if(symbol){b.append(icon(symbol));b.setAttribute('aria-label',caption);b.title=caption;}
      else b.textContent=caption;
      b.onclick=()=>{if(check()&&!writing)fn(b);};
      return b;
    }
    function goBack(){
      if(writing||!check())return;
      if(review){restore();return;}
      if(!viewId){dispose();return;}
      if(!board){read();return;}
      epoch++;renderBoard();
      const target=Array.from(body.querySelectorAll('[data-reward-account]')).find(item=>item.dataset.rewardAccount===anchor?.id);
      body.scrollTop=anchor?.scroll||0;target?.focus({preventScroll:true});anchor=null;
    }
    function page(id,title){
      review=restore=null;viewId=id;heading.textContent=title;
      refresh.disabled=back.disabled=close.disabled=false;back.hidden=!id;
      body.replaceChildren();body.scrollTop=0;status.textContent='';
      heading.focus({preventScroll:true});
    }
    function celebrate(){
      const banner=body.querySelector('.wr-hero');
      if(!banner||root.matchMedia('(prefers-reduced-motion: reduce)').matches||doc.documentElement.dataset.wfMotion==='reduced')return;
      for(let i=0;i<14;i++){
        const piece=el('i','confetti');piece.setAttribute('aria-hidden','true');
        piece.style.left=(i*7+4)+'%';piece.style.animationDelay=(i%4)*60+'ms';banner.append(piece);
        piece.onanimationend=()=>piece.remove();
      }
    }
    function ask(op,params,summary,trigger){
      if(review||writing||!check())return;
      const old=doc.createDocumentFragment(),offset=body.scrollTop,previous=heading.textContent;
      old.append(...body.childNodes);
      review=el('section','review');status.textContent='';heading.textContent=t('confirm');refresh.disabled=true;back.hidden=false;
      restore=()=>{
        body.replaceChildren(old);body.scrollTop=offset;heading.textContent=previous;
        back.hidden=!viewId;refresh.disabled=false;review=restore=null;trigger.focus({preventScroll:true});
      };
      const cancel=button('cancel',goBack),confirm=button('confirm',async()=>{
        if(!review||!check()||writing)return;
        writing=true;confirm.disabled=cancel.disabled=back.disabled=close.disabled=true;
        status.textContent=t('loading');
        let message='uncertain';
        try{
          const result=await request(op,{...params,confirmed:true,requestId:root.crypto.randomUUID()});
          if(result?.ok===true)message='saved';
        }catch(error){
          if(['ACCESS_DENIED','CONFLICT','INVALID_INPUT','INSUFFICIENT_REWARDS','INVALID_REQUEST'].includes(error?.code))message='conflict';
        }
        writing=false;
        if(!check())return;
        // A missing response may follow a committed write. Fetch the authoritative ledger once.
        await read(viewId,message,op==='award'&&params.delta>0&&message==='saved');
      });
      const bar=el('div','actions');bar.append(cancel,confirm);
      review.append(icon('star'),el('h3','',t(op==='enable'&&!params.enabled?'disable':op)));
      for(const line of summary)review.append(el('bdi','summary',line));
      review.append(bar);body.append(review);body.scrollTop=0;cancel.focus();
      root.WFNavigationMotion?.reveal(review);
    }
    function hero(title,value,hint,symbol='trophy'){
      const block=el('section','hero'),badge=el('div','medal'),info=el('div','heroText');
      info.append(el('span','',title),el('strong','',value),el('p','',hint));badge.append(icon(symbol));
      block.append(info,badge);return block;
    }
    function metric(name,value){
      const item=el('div','metric');item.append(el('small','',t(name)),el('bdi','',value));return item;
    }
    function progress(label,value,goal,prize,symbol){
      const track=el('section','track'),bar=el('div','bar'),fill=el('div','fill');
      const ratio=Math.max(0,Math.min(100,value/goal*100));
      fill.style.inlineSize=ratio+'%';bar.append(fill);
      bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',t(label));
      bar.setAttribute('aria-valuenow',String(Math.min(goal,Math.max(0,value))));bar.setAttribute('aria-valuemax',String(goal));
      track.append(icon(symbol),el('strong','',t(label)),el('bdi','',prize),bar,el('small','',number.format(value)+(locale==='ar'?' من ':' / ')+score(goal)));
      return track;
    }
    function admin(){
      const box=el('section','card'),switcher=button('enable',b=>ask('enable',{enabled:!board.enabled},[t('title')],b),null,t(board.enabled?'disable':'enable'));
      box.append(switcher);
      if(!board.enabled)return box;
      const list=el('select'),field=el('label','field');list.name='delegateId';list.add(new Option(t('nobody'),''));
      for(const row of board.rows)if(row.accountId!==board.selfId)list.add(new Option(row.name,row.accountId));
      if(board.delegateId&&!board.rows.some(row=>row.accountId===board.delegateId)){
        const inactive=new Option(t('inactive'),board.delegateId);inactive.disabled=true;list.add(inactive);
      }
      list.value=board.delegateId||'';
      const save=button('delegate',b=>ask('delegate',{accountId:list.value||null,expectedDelegateId:board.delegateId||null},
        [list.selectedOptions[0].textContent,t('scope')],b));
      save.disabled=true;list.onchange=()=>{save.disabled=list.value===(board.delegateId||'');};
      field.append(t('assistant'),list);box.append(field,el('p','muted',t('scope')),save);return box;
    }
    function renderBoard(){
      page(null,t('title'));
      const shell=el('div','layout'),aside=el('div','aside'),main=el('section','card');
      body.append(shell);shell.append(aside,main);
      if(!board.enabled){
        shell.classList.add('wr-paused');main.remove();
        aside.append(hero(t('title'),t('off'),t('rules')));
        if(board.canManage)aside.append(admin());return;
      }
      const self=board.rows.find(r=>r.accountId===board.selfId);
      const rows=board.rows.slice().sort((a,b)=>a.rank-b.rank);
      if(self){
        const higher=rows.find(r=>r.rank===self.rank-1);
        const block=hero(t('current'),'#'+number.format(self.rank),higher?score(higher.points-self.points)+' '+t('gap'):t('first'));
        block.firstChild.append(button('profile',()=>read(self.accountId)));aside.append(block);
      }else aside.append(hero(t('team'),number.format(rows.length),t('rules'),'team'));
      if(board.canManage)aside.append(admin());
      if(self)aside.append(el('p','rules',t('rules')));
      const search=el('input'),order=el('select'),tools=el('div','tools'),input=el('div','search'),list=el('ol','rows');
      search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));search.value=query;
      search.dataset.rewardSearch='';input.append(icon('search'),search);
      order.setAttribute('aria-label',t('order'));order.dataset.rewardOrder='';
      if(!self&&sort==='near')sort='high';
      for(const key of self?['high','low','near']:['high','low'])order.add(new Option(t(key),key,false,key===sort));
      tools.append(input,order);main.append(el('h3','',t('board')),tools,list);
      function filter(){
        const name=query.trim().toLocaleLowerCase(locale);
        const visible=rows.filter(row=>(sort!=='near'||Math.abs(self.rank-row.rank)<=2)&&row.name.toLocaleLowerCase(locale).includes(name));
        if(sort==='low')visible.sort((a,b)=>a.points-b.points);
        list.replaceChildren();
        for(const row of visible){
          const own=row.accountId===board.selfId,link=own||board.canManage||board.canAward;
          const li=el('li'),entry=el(link?'button':'div','row'),rank=el('bdi','rank','#'+number.format(row.rank));
          const person=el('bdi','name',row.name);
          if(own){entry.classList.add('wr-self');person.append(el('small','',t('me')));}
          if(row.rank<=3)rank.dataset.place=row.rank;
          entry.append(rank,person,el('bdi','score',score(row.points)));
          if(link){
            entry.type='button';entry.dataset.rewardAccount=row.accountId;entry.append(icon('arrow'));
            entry.onclick=()=>{anchor={id:row.accountId,scroll:body.scrollTop};read(row.accountId);};
          }
          li.append(entry);list.append(li);
        }
        if(!visible.length)list.append(el('li','muted',t('none')));
      }
      search.oninput=()=>{query=search.value;filter();};order.onchange=()=>{sort=order.value;filter();};filter();
    }
    function adjustment(row){
      const form=el('section','card'),delta=el('input'),note=el('textarea');
      delta.name='delta';delta.type='number';delta.min='-1000';delta.max='1000';delta.step='1';delta.required=true;delta.dir='ltr';
      note.name='note';note.maxLength=240;note.rows=2;note.required=true;note.dir='auto';
      const points=el('label','field',t('delta')),reason=el('label','field',t('note'));
      // Some mobile numeric keyboards omit the minus key.
      const controls=el('div','signs');controls.dir='ltr';
      const sign=factor=>{delta.value=String(factor*Math.abs(delta.valueAsNumber||1));validate();};
      const minus=button('minus',()=>sign(-1),null,'−'),plus=button('plus',()=>sign(1),null,'+');
      for(const control of [minus,plus]){
        const text=t(control.dataset.rewardAction);control.setAttribute('aria-label',text);control.title=text;
      }
      points.htmlFor=delta.id='wfRewardDelta';
      controls.append(minus,delta,plus);reason.append(note);
      const submit=button('award',b=>{
        const change=delta.valueAsNumber,why=note.value.trim();
        if(!delta.reportValidity()||!Number.isInteger(change)||!change){delta.focus();return;}
        if(!note.reportValidity()||!why||why.length>240){note.focus();return;}
        ask('award',{accountId:row.accountId,delta:change,note:why},[row.name,signed(change),why],b);
      });
      function validate(){
        plus.setAttribute('aria-pressed',String(delta.valueAsNumber>0));
        minus.setAttribute('aria-pressed',String(delta.valueAsNumber<0));
        submit.disabled=!delta.validity.valid||!delta.valueAsNumber||!note.value.trim()||note.value.trim().length>240;
      }
      delta.oninput=note.oninput=validate;validate();
      form.append(el('h3','',t('award')),points,controls,reason,submit);return form;
    }
    function payment(row,pending){
      const form=el('section','card'),field=el('label','field',t('amount')),input=el('input');
      input.name='amountUsd';input.type='number';input.min='100';input.max=String(pending);input.step='100';input.required=true;
      input.dir='ltr';input.value=String(pending);field.append(input);
      const submit=button('paid',b=>{
        const amountUsd=input.valueAsNumber;
        if(!input.reportValidity()||!Number.isInteger(amountUsd)||amountUsd%100||amountUsd>pending||amountUsd<100)return;
        ask('paid',{accountId:row.accountId,amountUsd},[row.name,dollars.format(amountUsd),t('manual')],b);
      });
      input.oninput=()=>{submit.disabled=!input.validity.valid;};
      form.append(el('h3','',t('paid')),field,el('p','muted',t('manual')),submit);return form;
    }
    function renderDetail(row,detail){
      page(row.accountId,row.name);
      const shell=el('div','layout'),left=el('div','aside'),right=el('div','aside');
      shell.append(left,right);body.append(shell);
      const points=detail?.points??row.points;
      left.append(hero(row.name,score(points),'#'+number.format(row.rank),'star'));
      if(board.canAward&&row.accountId!==board.selfId)right.append(adjustment(row));
      if(!detail)return;
      const pending=Math.max(0,detail.earnedUsd-detail.paidUsd);
      const metrics=el('section','metrics');
      metrics.append(metric('pending',dollars.format(pending)),metric('earned',dollars.format(detail.earnedUsd)),
        metric('paidTitle',dollars.format(detail.paidUsd)),metric('promotions',number.format(detail.promotions)));
      const goals=el('section','card');
      goals.append(progress('next',points,(Math.floor(detail.earnedUsd/100)+1)*10,dollars.format(100),'trophy'),
        progress('promotion',points,(detail.promotions+1)*1000,'+1','up'),el('p','muted',t('rules')));
      left.append(metrics,goals);
      if(board.canManage&&pending>=100)right.append(payment(row,pending));
      const ledger=el('section','card'),entries=el('ol','rows');
      ledger.append(el('h3','',t('history')),entries);right.append(ledger);
      if(!detail.history.length)entries.append(el('li','muted',t('none')));
      for(const record of detail.history){
        const item=el('li','event');
        const date=Date.parse(record.createdAt);
        const value=record.paidUsd>0?t('paidTitle')+' · '+dollars.format(record.paidUsd):signed(record.delta);
        item.append(el('bdi','eventValue',value),el('small','muted',Number.isFinite(date)?timestamp.format(date):''));
        if(record.note)item.append(el('bdi','eventNote',record.note));
        if(record.earnedUsd>0)item.append(el('bdi','earned','+ '+dollars.format(record.earnedUsd)));
        if(record.promotions>0)item.append(el('bdi','earned',t('promotions')+' +'+number.format(record.promotions)));
        entries.append(item);
      }
    }
    async function read(id,message='',showCelebration=false){
      if(writing||!check())return;
      const generation=++epoch;
      page(id,t('title'));status.textContent=t('loading');refresh.disabled=true;
      try{
        const result=await request('board',{});
        if(!check()||generation!==epoch)return;
        if(workspaceId&&result.workspaceId!==workspaceId){dispose();return;}
        if(!Array.isArray(result.rows)||typeof result.enabled!=='boolean')throw Error('INVALID_RESPONSE');
        board={...result,canManage:result.canManage===true,canAward:result.canAward===true||result.canManage===true};
        const row=id&&board.enabled&&board.rows.find(item=>item.accountId===id);
        if(row&&(board.canManage||board.selfId===id)){
          const detail=await request('detail',{accountId:id});
          if(!check()||generation!==epoch)return;
          if(detail?.accountId!==id||!Array.isArray(detail.history))throw Error('INVALID_RESPONSE');
          renderDetail(row,detail);
          if(generation===1&&focusId===board.selfId&&detail.history[0]?.delta>0)showCelebration=true;
        }else if(row&&board.canAward)renderDetail(row,null);
        else renderBoard();
        if(showCelebration)celebrate();
        if(message)status.textContent=t(message);
        root.WFNavigationMotion?.reveal(body);
      }catch{
        if(!check()||generation!==epoch)return;
        page(null,t('title'));board=null;status.textContent=[message&&t(message),t('retry')].filter(Boolean).join(' ');
      }
    }
    dialog.oncancel=event=>{event.preventDefault();goBack();};dialog.onclose=dispose;
    doc.body.append(dialog);dialog.showModal();root.WFTurn?.enter?.(dialog);
    observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state','data-wf-account-role']});
    root.addEventListener('pagehide',dispose,{signal});
    for(const event of ['wf-cloud-session-change','wf-account-access-change','focus'])root.addEventListener(event,check,{signal});
    doc.addEventListener('visibilitychange',check,{signal});
    read(focusId);
    return {dispose};
  }
  root.WFWorkerRewards=Object.freeze({open});
})(window);
