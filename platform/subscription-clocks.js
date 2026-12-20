/* Verified subscription clocks for currently visible company cards. No synthetic dates or background polling. */
(() => {
  'use strict';
  const copy={
    ar:{checking:'جارٍ التحقق من الاشتراك',missing:'لا يوجد اشتراك',unavailable:'بيانات الاشتراك غير متاحة',undated:'لم يُحدد تاريخ انتهاء',expired:'انتهى الاشتراك',soon:'ينتهي قريبًا',remaining:'المتبقي من الاشتراك',ends:'تاريخ الانتهاء',days:'يوم',hours:'ساعة',minutes:'دقيقة'},
    en:{checking:'Checking subscription',missing:'No subscription',unavailable:'Subscription status unavailable',undated:'No expiration date',expired:'Subscription expired',soon:'Expires soon',remaining:'Subscription remaining',ends:'Expiration date',days:'days',hours:'hours',minutes:'minutes'},
    tr:{checking:'Abonelik denetleniyor',missing:'Abonelik yok',unavailable:'Abonelik bilgisi alınamadı',undated:'Bitiş tarihi belirlenmemiş',expired:'Abonelik sona erdi',soon:'Yakında sona erecek',remaining:'Kalan abonelik süresi',ends:'Bitiş tarihi',days:'gün',hours:'saat',minutes:'dk'},
    fr:{checking:"Vérification de l’abonnement",missing:'Aucun abonnement',unavailable:'État indisponible',undated:'Aucune date de fin',expired:'Abonnement expiré',soon:'Expire bientôt',remaining:'Temps restant',ends:'Date d’expiration',days:'jours',hours:'heures',minutes:'min'},
    ru:{checking:'Проверка подписки',missing:'Подписки нет',unavailable:'Данные недоступны',undated:'Дата окончания не задана',expired:'Срок подписки истёк',soon:'Скоро закончится',remaining:'Осталось до окончания',ends:'Дата окончания',days:'дней',hours:'часов',minutes:'мин'}
  };
  const trial={ar:'فترة تجريبية',en:'Free trial',tr:'Ücretsiz deneme',fr:'Essai gratuit',ru:'Пробный период'};
  const node=(type,klass,label)=>{
    const element=document.createElement(type);
    if(klass)element.className=klass;
    if(label!==undefined)element.textContent=label;
    return element;
  };
  function mount({cards,request,language='ar'}={}){
    if(!Array.isArray(cards)||!cards.length||typeof request!=='function')return {dispose(){}};
    const texts=copy[language]||copy.ar,entries=new Map();
    let disposed=false,clockAdjustment=0,interval=null,busy=false;
    const listeners=new Set(),pendingChanges=new Set();
    // The directory also repaints on resume and half-minute ticks. Avoid
    // replacing unchanged text nodes or waking observers for the same state.
    const text=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    const stateOf=(e,state)=>{if(e.wrapper.dataset.state!==state)e.wrapper.dataset.state=state;};
    const label=(e,state,headline,detail='')=>{
      stateOf(e,state);
      text(e.header,headline);
      text(e.value,'');
      if(e.end.hasAttribute('datetime'))e.end.removeAttribute('datetime');
      text(e.end,detail);
    };
    for(const {id,host} of cards){
      if(typeof id!=='string'||!host)continue;
      const wrapper=node('section','wf-subscription-clock');
      const icon=node('span','wf-subscription-icon');
      icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="5" width="17.6" height="16" rx="3"/><path d="M7 3.5v4M17 3.5v4M3.5 10h17"/><path d="M12 13.3v3.5l2.5 1.3"/></svg>';
      const copyBox=node('div','wf-subscription-copy'),header=node('span','wf-subscription-head',texts.checking),
        value=node('strong','wf-subscription-value'),end=node('time','wf-subscription-end');
      wrapper.dataset.state='checking';
      wrapper.setAttribute('aria-label',texts.remaining);
      wrapper.setAttribute('role','group');
      copyBox.append(header,value,end);wrapper.append(icon,copyBox);host.append(wrapper);
      entries.set(id,{wrapper,header,value,end,subscription:null});
    }
    function paint(){
      if(disposed)return;
      // A new formatter per pass picks up time zone changes after resume.
      let formatter;
      const now=Date.now()+clockAdjustment;
      const date=value=>{
        try{formatter??=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});return formatter.format(value);}
        catch{return String(value||'');}
      };
      for(const e of entries.values()){
        const s=e.subscription;
        const trialPrefix=s?.subscriptionType==='trial'?(trial[language]||trial.ar)+' · ':'';
        if(!s)continue;
        if(!s.hasSubscription){label(e,'missing',texts.missing);continue;}
        const deadline=Date.parse(s.expiresAt||'');
        if(!Number.isFinite(deadline)){label(e,'undated',texts.undated,s.planName||'');continue;}
        const diff=deadline-now;
        if(diff<=0){label(e,'expired',trialPrefix+texts.expired,texts.ends+' · '+date(deadline));continue;}
        const totalMinutes=Math.ceil(diff/60000),days=Math.floor(totalMinutes/1440),
          hours=Math.floor(totalMinutes%1440/60),minutes=totalMinutes%60;
        stateOf(e,diff<3*86400000?'soon':'active');
        text(e.header,trialPrefix+(diff<3*86400000?texts.soon:texts.remaining));
        text(e.value,days+' '+texts.days+' · '+hours+' '+texts.hours+' · '+minutes+' '+texts.minutes);
        text(e.end,(s.planName?s.planName+' · ':'')+texts.ends+' · '+date(deadline));
        if(e.end.dateTime!==s.expiresAt)e.end.dateTime=s.expiresAt;
      }
    }
    const visibility=()=>{if(document.visibilityState==='visible'){paint();notify(true);}};
    document.addEventListener('visibilitychange',visibility);
    const ids=[...entries.keys()];
    // Share the same founder-authorized reading with the review panel. Never poll the network.
    const notify=(tick=false)=>{if(!disposed)for(const listener of listeners)listener(tick);};
    async function check(workspaceIds){
      if(disposed||busy||!workspaceIds.length)return;
      busy=true;notify();
      try{
        const result=await request('company.subscriptionSummaries',{workspaceIds});
        if(disposed)return;
        const serverClock=Date.parse(result?.checkedAt);
        if(!Number.isFinite(serverClock)||!Array.isArray(result?.subscriptions))throw Error('INVALID_RESPONSE');
        const received=new Map();
        for(const item of result.subscriptions){
          if(!workspaceIds.includes(item?.workspaceId)||received.has(item.workspaceId)||
            typeof item.hasSubscription!=='boolean')throw Error('INVALID_RESPONSE');
          received.set(item.workspaceId,item);
        }
        clockAdjustment=serverClock-Date.now();
        for(const id of workspaceIds){
          const e=entries.get(id);
          e.subscription=received.get(id)||null;
          e.checkedAt=serverClock;
          if(!e.subscription)label(e,'unavailable',texts.unavailable);
        }
        paint();
      }catch{
        if(disposed)return;
        for(const id of workspaceIds){
          const e=entries.get(id);
          e.subscription=null;e.checkedAt=null;label(e,'unavailable',texts.unavailable);
        }
      }finally{
        busy=false;
        if(!disposed&&pendingChanges.size){
          const changed=[...pendingChanges];pendingChanges.clear();void check(changed);
        }else notify();
      }
    }
    void check(ids);
    interval=setInterval(visibility,30000);
    return {
      snapshot(){
        return {busy,now:Date.now()+clockAdjustment,items:new Map(Array.from(entries,([id,e])=>[id,{
          status:e.wrapper.dataset.state,subscription:e.subscription&&{...e.subscription},checkedAt:e.checkedAt
        }]))};
      },
      refreshCompany(id){
        if(disposed||!entries.has(id))return;
        if(busy)pendingChanges.add(id);else void check([id]);
      },
      refreshAll(){return check(ids);},
      retryUnavailable(){return check(ids.filter(id=>entries.get(id).wrapper.dataset.state==='unavailable'));},
      subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
      dispose(){disposed=true;listeners.clear();clearInterval(interval);document.removeEventListener('visibilitychange',visibility);}
    };
  }
  window.WFPlatformSubscriptionClocks=Object.freeze({mount});
})();
