/* The permission to open a surface is separate from permission to award points. */
(function(root){
  'use strict';
  const doc=root.document,html=doc.documentElement;
  const words={
    title:['المكافآت والترتيب','Rewards and ranking','Ödüller ve sıralama','Récompenses et classement','Награды и рейтинг'],
    detail:['نقاط الفريق والتقدّم والمكافآت','Team points, progress and rewards','Takım puanları, ilerleme ve ödüller','Points, progrès et primes de l’équipe','Баллы команды, прогресс и премии'],
    open:['عرض تقدّمي','My progress','İlerlemem','Ma progression','Мой прогресс'],
    dismiss:['إخفاء الرسالة','Dismiss','Kapat','Fermer','Закрыть'],
    expand:['عرض السبب كاملًا','Full reason','Nedeni göster','Voir le motif','Показать причину'],
    collapse:['اختصار','Show less','Daralt','Réduire','Свернуть'],
    prize:['استحققت مكافأة','Reward earned','Ödül kazandınız','Prime acquise','Вам начислена премия'],
    payment:['تم تسجيل صرف مكافأتك','Payment recorded','Ödemeniz kaydedildi','Versement enregistré','Выплата отмечена'],
    earned:['تقدير لجهدك','Great work','Emeğinize teşekkürler','Bravo pour votre travail','Отличная работа'],
    revised:['تعديل في رصيد النقاط','Points adjusted','Puan güncellemesi','Solde de points modifié','Баллы изменены'],
    level:['بلغت مستوى ترقية جديدًا','Promotion milestone reached','Terfi hedefine ulaştınız','Seuil de promotion atteint','Достигнут порог повышения'],
    points:['نقطة','points','puan','points','баллов']
  };
  let options,activeKey='',timer,flight,notice,panel,lastCheck=-Infinity,scheduled=false,asleep=false;
  let noteSize,seenId,animatedId;
  // Replace the entire in-memory standings scope on account, role, session or permission changes.
  let standings={};
  const text=key=>words[key][['ar','en','tr','fr','ru'].indexOf(options.lang())]||words[key][1];
  const element=(tag,value)=>{const n=doc.createElement(tag);if(value!=null)n.textContent=value;return n;};
  function context(){
    const session=options?.session(),access=root.WFAccountAccess;
    return session&&access.appAllowed(options.surface)&&!doc.querySelector('dialog.wf-app-restricted[open]')?session:null;
  }
  function valid(key){
    return !asleep&&!doc.hidden&&root.WFAccountAccess?.isRevalidating?.()!==true&&
      context()?.key===key;
  }
  function clientFor(session,signal){
    const assertAuthorized=()=>{
      if(!valid(session.key)||signal.aborted)throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
    };
    return async(action,data={})=>{
      assertAuthorized();
      const result=await session.client.request('workerRewards.'+action,data,{authenticated:true,signal,assertAuthorized});
      assertAuthorized();
      if(action==='enable'){refreshSoon();doc.dispatchEvent(new Event('wf-worker-rewards-changed'));}
      return result;
    };
  }
  function disposePanel(transition){panel?.stop.abort();panel?.view?.dispose?.(transition);panel=null;}
  function closeHome(transition){
    if(!panel?.view?.atHome?.())return false;
    disposePanel(transition);return true;
  }
  function open(focusId,awardId,present,openTeam){
    const session=context();
    if(!session||!valid(session.key)||!root.WFWorkerRewards)return;
    // Two launch gestures before the first response share a single board request.
    const lang=options.lang();
    if(!focusId&&!awardId&&panel?.key===session.key&&panel.lang===lang&&panel.present===present&&
      panel.reading&&panel.view?.atHome?.()){removeNotice();return;}
    disposePanel();removeNotice();
    const stop=new AbortController(),pending={stop,key:session.key,lang,present,reading:true};
    const client=clientFor(session,stop.signal);
    const view=root.WFWorkerRewards.open({language:lang,workspaceId:session.workspaceId,focusId,awardId,openTeam,present:options.surface==='chat'?present:null,
      request:(action,data)=>{
        const result=client(action,data);
        return action==='board'?result.finally(()=>{pending.reading=false;}):result;
      },
      onDispose:()=>{stop.abort();if(panel===pending)panel=null;},
      actorId:session.actor.id,standings:options.surface==='chat'&&session.key===activeKey?standings:null,
      current:()=>!stop.signal.aborted&&context()?.key===session.key});
    if(view&&!stop.signal.aborted){pending.view=view;panel=pending;}
  }
  function launchButton(){
    if(!context())return;
    const btn=element('button');btn.type='button';btn.dataset.workerRewardsOpen='';
    const icon=emblem('prize');
    btn.append(icon,element('strong',text('title')));btn.onclick=()=>open();return btn;
  }
  function chatItem(){
    if(context())return {id:'rewards',title:text('title'),description:text('detail'),icon:'star',onSelect:(present,openTeam)=>open(null,null,typeof present==='function'?present:null,openTeam)};
  }
  function removeNotice(){
    noteSize?.disconnect();noteSize=null;notice?.remove();notice=null;
  }
  function seenKey(session){return 'wf-reward-seen:'+session.workspaceId+':'+session.actor.id;}
  // Each mark is drawn inside the same small medallion. The ribbons belong to
  // achievements only, so a quiet balance adjustment can't look like a prize.
  function emblem(kind){
    const symbols={
      prize:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-5 2h10m-7-3h4',
      level:'M4 16 2 6l5.5 4L12 3l4.5 7L22 6l-2 10ZM5 20h14',
      earned:'m12 2 3 6.5 7 .9-5.2 4.9 1.3 7-6.1-3.4-6.1 3.4 1.3-7L2 9.4l7-.9Z',
      payment:'M3 8h18V5H3v14h8m2-3 3 3 6-7M6 12h4',
      revised:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z'
    };
    const badge=element('span');badge.className='wf-reward-emblem';badge.setAttribute('aria-hidden','true');
    const medal=element('span');
    // Only local path constants are used to construct this SVG.
    medal.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[kind]+'"/></svg>';
    badge.append(medal);return badge;
  }
  function attachReason(card,note,actions){
    const reason=element('p',note),toggle=element('button',text('expand'));
    reason.id='wfRewardReason';reason.dir='auto';
    toggle.type='button';toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls',reason.id);toggle.dataset.rewardExpand='';
    toggle.onclick=()=>{
      const expanded=reason.classList.toggle('wf-reward-expanded');
      toggle.textContent=text(expanded?'collapse':'expand');
      toggle.setAttribute('aria-expanded',String(expanded));
    };
    card.append(reason);actions.append(toggle);
    if(root.ResizeObserver){
      toggle.hidden=true;
      noteSize=new ResizeObserver(()=>{
        if(reason.isConnected&&!reason.classList.contains('wf-reward-expanded'))
          toggle.hidden=reason.scrollHeight<=reason.clientHeight+1;
      });
      noteSize.observe(reason);
    }
  }
  function render(session,event){
    if(!event?.id){removeNotice();return;}
    const key=seenKey(session);
    if(seenId===event.id){removeNotice();return;}
    try{if(root.localStorage.getItem(key)===event.id){removeNotice();return;}}catch{}
    const lang=options.lang();
    if(notice?.dataset.event===event.id&&notice.lang===lang)return;
    removeNotice();
    const inTry=event.paidTry>0||event.earnedTry>0;
    const amount=inTry?event.paidTry||event.earnedTry:event.paidUsd||event.earnedUsd||0;
    const gain=event.delta>0||amount>0;
    const title=event.paidTry||event.paidUsd?'payment':event.promotions?'level':amount?'prize':gain?'earned':'revised';
    const card=element('aside');notice=card;card.dataset.rewardNotice='';card.dataset.event=event.id;
    card.lang=lang;card.dir=lang==='ar'?'rtl':'ltr';
    card.dataset.tone=gain?'gain':'adjust';card.dataset.rewardKind=title;
    card.setAttribute('aria-live','polite');card.setAttribute('aria-label',text('title'));
    const details=element('div'),values=element('div'),actions=element('div');
    values.className='wf-reward-values';actions.className='wf-reward-actions';
    if(amount){
      const money=lang==='ar'?new Intl.NumberFormat(lang,{numberingSystem:'latn'}).format(amount)+(inTry?' ليرة تركية':' دولار'):
        new Intl.NumberFormat(lang,{numberingSystem:'latn',style:'currency',currency:inTry?'TRY':'USD',maximumFractionDigits:0}).format(amount);
      values.append(element('bdi',money));
    }
    if(event.delta){
      const points=element('bdi'),change=element('bdi',new Intl.NumberFormat(lang,{numberingSystem:'latn',signDisplay:'exceptZero'}).format(event.delta));
      change.dir='ltr';points.append(change,' '+text('points'));values.append(points);
    }
    details.append(element('strong',text(title)),values);
    const hide=()=>{
      if(notice!==card)return;
      seenId=event.id;
      try{root.localStorage.setItem(key,event.id);}catch{}
      removeNotice();
    };
    const more=element('button',text('open'));more.type='button';
    more.onclick=()=>{if(notice===card&&valid(session.key)){hide();open(session.actor.id);}};
    const close=element('button','×');close.type='button';close.setAttribute('aria-label',text('dismiss'));
    close.dataset.rewardDismiss='';close.onclick=hide;
    card.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();}};
    card.append(emblem(title),details,close);actions.append(more);
    if(event.delta>0&&!event.paidUsd&&Number.isSafeInteger(event.earnedUsd)&&event.earnedUsd>=50&&event.earnedUsd%50===0){
      const label=['افتح ظرفك','Open envelope','Zarfını aç','Ouvrir l’enveloppe','Открыть конверт'][['ar','en','tr','fr','ru'].indexOf(lang)]||'Open envelope';
      const gift=element('button',label);gift.type='button';gift.dataset.rewardEnvelope='';
      gift.onclick=()=>{if(notice===card&&valid(session.key)){hide();open(session.actor.id,event.id);}};
      actions.append(gift);
    }
    if(event.note)attachReason(card,event.note,actions);
    const fresh=animatedId!==event.id;
    if(fresh&&event.delta>0)card.dataset.rewardCelebrate='';
    card.append(actions);doc.body.append(card);
    if(fresh){animatedId=event.id;root.WFNavigationMotion?.reveal(card);}
  }
  function refreshSoon(){lastCheck=-Infinity;queue();}
  function queue(){if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;check();});}}
  function check(){
    clearTimeout(timer);
    const s=context(),key=s?.key||'';
    if(key!==activeKey){
      standings={};activeKey=key;lastCheck=-Infinity;flight?.abort();flight=null;removeNotice();disposePanel();
      seenId=animatedId=null;delete html.dataset.workerRewards;
    }
    if(!s||asleep||doc.hidden){removeNotice();return;}
    if(s.actor.role==='owner'){html.dataset.workerRewards='true';return;}
    if(notice&&notice.lang!==options.lang()){removeNotice();lastCheck=-Infinity;}
    if(flight)return;
    if(root.navigator.onLine===false||!valid(key)){timer=setTimeout(queue,15000);return;}
    const delay=45000-(Date.now()-lastCheck);
    if(delay>0){timer=setTimeout(queue,delay);return;}
    lastCheck=Date.now();
    const stop=new AbortController();flight=stop;
    clientFor(s,stop.signal)('notice').then(result=>{
      if(flight!==stop||!valid(key))return;
      html.dataset.workerRewards=String(result.enabled===true);
      if(result.enabled!==true){standings={};disposePanel();removeNotice();return;}
      render(s,result.latest);
    }).catch(error=>{
      if(flight!==stop||!valid(key))return;
      if([401,403].includes(error?.status)||['ACCESS_DENIED','AUTH_REQUIRED','ACCOUNT_UNAVAILABLE','SESSION_REVOKED'].includes(error?.code)){
        standings={};delete html.dataset.workerRewards;disposePanel();removeNotice();
      }
    }).finally(()=>{if(flight===stop){flight=null;queue();}});
  }
  function connect(config){
    if(options)return;options=config;
    for(const type of ['wf-cloud-session-change','wf-account-access-change','focus','online'])root.addEventListener(type,queue);
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&Date.now()-lastCheck>12000)refreshSoon();else queue();});
    root.addEventListener('storage',e=>{
      const s=notice&&context();
      if(s&&e.key===seenKey(s)&&e.newValue===notice.dataset.event){seenId=e.newValue;removeNotice();}
    });
    root.addEventListener('pagehide',()=>{asleep=true;standings={};flight?.abort();flight=null;disposePanel();removeNotice();clearTimeout(timer);});
    root.addEventListener('pageshow',()=>{asleep=false;queue();});
    new MutationObserver(queue).observe(html,{attributes:true,attributeFilter:['data-wf-account-state','lang']});
    queue();
  }
  root.WFWorkerRewardEntry=Object.freeze({connect,chatItem,launchButton,closeHome});
})(window);
