/* The permission to open a surface is separate from permission to award points. */
(function(root){
  'use strict';
  const doc=root.document,html=doc.documentElement;
  const words={
    title:['المكافآت والترتيب','Rewards and ranking','Ödüller ve sıralama','Récompenses et classement','Награды и рейтинг'],
    detail:['نقاط الفريق والتقدّم والمكافآت','Team points, progress and rewards','Takım puanları, ilerleme ve ödüller','Points, progrès et primes de l’équipe','Баллы команды, прогресс и премии'],
    open:['عرض تقدّمي','My progress','İlerlemem','Ma progression','Мой прогресс'],
    dismiss:['إخفاء الرسالة','Dismiss','Kapat','Fermer','Закрыть'],
    prize:['استحققت مكافأة','Reward earned','Ödül kazandınız','Prime acquise','Вам начислена премия'],
    payment:['تم تسجيل صرف مكافأتك','Payment recorded','Ödemeniz kaydedildi','Versement enregistré','Выплата отмечена'],
    earned:['تقدير لجهدك','Great work','Emeğinize teşekkürler','Bravo pour votre travail','Отличная работа'],
    revised:['تعديل في رصيد النقاط','Points adjusted','Puan güncellemesi','Solde de points modifié','Баллы изменены'],
    level:['بلغت مستوى ترقية جديدًا','Promotion milestone reached','Terfi hedefine ulaştınız','Seuil de promotion atteint','Достигнут порог повышения'],
    points:['نقطة','points','puan','points','баллов']
  };
  let options,activeKey='',timer,flight,notice,panel,lastCheck=-Infinity,scheduled=false,asleep=false;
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
      if(action==='enable')refreshSoon();
      return result;
    };
  }
  function disposePanel(){panel?.stop.abort();panel?.view?.dispose?.();panel=null;}
  function open(focusId){
    const session=context();
    if(!session||!valid(session.key)||!root.WFWorkerRewards)return;
    disposePanel();removeNotice();
    const stop=new AbortController();
    const view=root.WFWorkerRewards.open({language:options.lang(),workspaceId:session.workspaceId,focusId,request:clientFor(session,stop.signal),
      current:()=>!stop.signal.aborted&&context()?.key===session.key});
    panel={stop,view};
  }
  function launchButton(){
    if(!context())return;
    const btn=element('button');btn.type='button';btn.dataset.workerRewardsOpen='';
    const icon=element('span','★');icon.setAttribute('aria-hidden','true');
    btn.append(icon,element('strong',text('title')));btn.onclick=()=>open();return btn;
  }
  function chatItem(){
    if(context())return {id:'rewards',title:text('title'),description:text('detail'),icon:'star',onSelect:()=>open()};
  }
  function removeNotice(){notice?.remove();notice=null;}
  function render(session,event){
    if(!event?.id){removeNotice();return;}
    const key='wf-reward-seen:'+session.workspaceId+':'+session.actor.id;
    try{if(root.localStorage.getItem(key)===event.id){removeNotice();return;}}catch{}
    if(notice?.dataset.event===event.id)return;
    removeNotice();
    const amount=event.paidUsd||event.earnedUsd||0;
    const gain=event.delta>0||amount>0;
    const title=event.paidUsd?'payment':event.promotions?'level':amount?'prize':gain?'earned':'revised';
    const card=element('aside');notice=card;card.dataset.rewardNotice='';card.dataset.event=event.id;
    card.dataset.tone=gain?'gain':'adjust';card.setAttribute('aria-live','polite');
    const badge=element('span',gain?'★':'↕');badge.className='wf-reward-emblem';badge.setAttribute('aria-hidden','true');
    const details=element('div');
    const money=options.lang()==='ar'?new Intl.NumberFormat('ar').format(amount)+' دولار':
      new Intl.NumberFormat(options.lang(),{style:'currency',currency:'USD',maximumFractionDigits:0}).format(amount);
    const score=element('bdi',amount?money:
      new Intl.NumberFormat(options.lang(),{signDisplay:'exceptZero'}).format(event.delta)+' '+text('points'));
    details.append(element('strong',text(title)),score);
    if(event.note)details.append(element('p',event.note));
    const hide=()=>{try{root.localStorage.setItem(key,event.id);}catch{}removeNotice();};
    const more=element('button',text('open'));more.type='button';more.onclick=()=>{if(valid(session.key)){hide();open(session.actor.id);}};
    const close=element('button','×');close.type='button';close.setAttribute('aria-label',text('dismiss'));
    close.dataset.rewardDismiss='';close.onclick=hide;details.append(more);
    card.append(badge,details,close);doc.body.append(card);
    root.WFNavigationMotion?.reveal(card);
  }
  function refreshSoon(){lastCheck=-Infinity;queue();}
  function queue(){if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;check();});}}
  function check(){
    clearTimeout(timer);
    const s=context(),key=s?.key||'';
    if(key!==activeKey){
      activeKey=key;lastCheck=-Infinity;flight?.abort();flight=null;removeNotice();disposePanel();
      delete html.dataset.workerRewards;
    }
    if(!s||asleep||doc.hidden){removeNotice();return;}
    if(s.actor.role==='owner'){html.dataset.workerRewards='true';return;}
    if(flight)return;
    if(root.navigator.onLine===false||!valid(key)){timer=setTimeout(queue,15000);return;}
    const delay=45000-(Date.now()-lastCheck);
    if(delay>0){timer=setTimeout(queue,delay);return;}
    lastCheck=Date.now();
    const stop=new AbortController();flight=stop;
    clientFor(s,stop.signal)('notice').then(result=>{
      if(flight!==stop||!valid(key))return;
      html.dataset.workerRewards=String(result.enabled===true);
      if(!result.enabled){disposePanel();removeNotice();return;}
      render(s,result.latest);
    }).catch(()=>{}).finally(()=>{if(flight===stop){flight=null;queue();}});
  }
  function connect(config){
    if(options)return;options=config;
    for(const type of ['wf-cloud-session-change','wf-account-access-change','focus','online'])root.addEventListener(type,queue);
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&Date.now()-lastCheck>12000)refreshSoon();else queue();});
    root.addEventListener('pagehide',()=>{asleep=true;flight?.abort();disposePanel();removeNotice();clearTimeout(timer);});
    root.addEventListener('pageshow',()=>{asleep=false;queue();});
    new MutationObserver(queue).observe(html,{attributes:true,attributeFilter:['data-wf-account-state','lang']});
    queue();
  }
  root.WFWorkerRewardEntry=Object.freeze({connect,chatItem,launchButton});
})(window);
