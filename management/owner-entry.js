/* Authenticated owner homes. No credentials or transcripts cross application boundaries. */
(function(root){
  'use strict';
  const chat=root.WFMarkChatApp===true,app=chat?'chat':root.WFBusinessApp;
  if(root.WFAndroidEdition||!['accounting','showroom','chat'].includes(app)||!!root.WFBusinessApp===chat)return;
  const doc=root.document,html=doc.documentElement;
  const lang=()=>html.lang.toLowerCase().split('-')[0]||'ar';
  const label=(...list)=>list[['ar','en','tr','fr','ru'].indexOf(lang())]||list[1];
  const home=()=>doc.getElementById(chat?'page-chat':'page-dashboard');
  const access=()=>root.WFAccountAccess,session=()=>root.WFCloud?.getSnapshot?.();
  function identity(retaining=false){
    const service=access(),state=session(),actor=state?.currentAccount;
    if(html.dataset.wfAccountState!=='ready'||!home()?.classList.contains('active')||
        !service||service.service!==root.WFCloud||(!retaining&&service.isRevalidating?.()!==false)||
        !state?.authenticated||state.mode!=='remote'||state.offlineVerified||!state.workspaceId||
        !actor?.id||actor.id!==state.userId||actor.role!=='owner'||actor.status!=='active'||
        root.navigator.onLine===false||!service.appAllowed?.(app)||!service.appAllowed?.('management'))return '';
    return JSON.stringify([app,lang(),state.workspaceId,actor.id,state.authGeneration,state.sessionVersion,
      actor.sessionVersion,actor.bookAccess,actor.permissions,state.allowedApps,state.restrictedApps]);
  }
  let last='',view,button,observed,toolbar,scheduled=false;
  const node=(name,cls,text)=>{
    const e=doc.createElement(name);e.className=cls;if(text)e.textContent=text;return e;
  };
  function close(current=view){
    if(!current||current!==view)return;
    view=null;
    clearTimeout(current.deadline);current.handle?.dispose();
    if(current.dialog.open)current.dialog.close();
    current.dialog.remove();
    if(button?.isConnected&&current.key===identity())button.focus({preventScroll:true});
  }
  function open(key){
    if(!key||key!==identity()||doc.hidden||view||!root.WFMarkGuide?.mount||!root.WOWOwnerGuide)return;
    const dialog=node('dialog','ms-dialog mg-window wow-suite-window'),host=node('div','mg-host');
    const exit=node('button','ms-close','×');
    dialog.id='wowOwnerGuide';dialog.setAttribute('aria-label',button.title);
    exit.type='button';exit.setAttribute('aria-label',label('إغلاق','Close','Kapat','Fermer','Закрыть'));
    dialog.append(exit,host);doc.body.append(dialog);
    const item=view={key,dialog,host,paused:false};
    const active=()=>view===item&&dialog.isConnected&&dialog.open&&key===identity();
    exit.onclick=()=>close(item);
    dialog.addEventListener('close',()=>close(item),{once:true});
    try{
      dialog.showModal();
      const local=root.WOWOwnerGuide.answer,state=session();
      const allowed=()=>active()&&!doc.hidden&&access().appAllowed('chat')===true&&
        root.WFCloud.can?.('chat.view')===true&&root.WFCloud.can?.('chat.edit')===true;
      const delivery={allowed,ledger:{client:root.WFCloud,workspaceId:state.workspaceId,ownerId:state.userId,
        allowed:()=>active()&&!doc.hidden&&access()?.appAllowed?.('accounting')===true},customers:root.WOWRobotDrafts?.customerDirectory?.(root.WFCloud,state.workspaceId,state.userId,allowed),
        async request(action,data,assertFresh){
        function assertAuthorized(){
          assertFresh?.();
          if(!allowed()||!['chat.people','chat.rooms','chat.direct','chat.send','chat.sendFile'].includes(action))throw Error('ACCESS_DENIED');
        }
        assertAuthorized();
        const result=await root.WFCloud.request(action,data,{assertAuthorized});
        assertAuthorized();return result;
      }};
      item.handle=root.WFMarkGuide.mount({host,mode:'owner',language:lang,active,local,delivery,
        retaining:()=>view===item&&dialog.open&&item.paused&&key===identity(true),
        navigate(route){
          if(!active()||doc.hidden||chat||typeof root.showPage!=='function'||!access()?.canRoute?.(route))return false;
          const routes=['companies','products','invoices','payment-management','gallery-orders','settings',
            ...(app==='accounting'?['cashboxes','reports','payroll']:['gallery','cart'])];
          if(!routes.includes(route))return false;
          close(item);
          if(key===identity()&&access().canRoute(route))root.showPage(route);
          return true;
        },
        companionVoice:true,preferenceScope:state.workspaceId+'.'+state.userId,
        async ask({question,lang,requestId,history,voice},signal){
          function assertAuthorized(){if(signal.aborted||!active())throw Error('ACCESS_DENIED');}
          assertAuthorized();
          const answer=!voice&&local(question,lang);
          if(answer)return {answer};
          const turn={question,lang,requestId,history:history.slice(-2),...(voice?{voice}:{})};
          const response=await root.WFCloud.request('guide.owner',turn,{signal,assertAuthorized});
          assertAuthorized();
          return response;
        }});
      if(!root.MarkAdminVoice?.postMessage){
        const link=node('a','mg-btn wow-suite-talk');
        link.href='https://apps.wowfurniture.com.tr/open/management/?robot=1';
        link.title=label('فتح المكالمة في إدارة واو','Open voice mode in WOW Management','WOW Yönetim’de sesli görüşme','Mode vocal dans WOW Gestion','Голосовой режим в WOW Управление');
        link.setAttribute('aria-label',link.title);
        const glyph=host.querySelector('[data-guide="call"] svg');
        if(glyph)link.append(glyph.cloneNode(true));else link.textContent='☎';
        const head=host.querySelector('.mg-head');
        head?.append(link);
        link.onclick=e=>{if(!active()||doc.hidden)e.preventDefault();};
      }
    }catch(e){close(item);throw e;}
  }
  function refresh(){
    scheduled=false;
    const page=home(),key=identity();
    // Suspend without exposing the draft until this same owner has revalidated.
    if(view&&view.key===identity(true)&&access().isRevalidating?.()===true){
      if(!view.paused){
        const item=view;
        item.paused=true;item.host.inert=true;item.host.style.visibility='hidden';
        item.dialog.setAttribute('aria-busy','true');item.handle?.setChecking(true);
        item.deadline=setTimeout(()=>close(item),30000);
      }
      return;
    }
    if(view&&view.key!==key)close();
    if(view?.paused){
      clearTimeout(view.deadline);
      view.paused=false;view.host.inert=false;view.host.style.visibility='';
      view.dialog.removeAttribute('aria-busy');view.handle?.setChecking(false);
    }
    if(key!==last){button?.remove();button=null;last=key;}
    if(observed!==page){
      observed=page;pageWatch.disconnect();
      if(page)pageWatch.observe(page,{attributes:true,attributeFilter:['class']});
    }
    if(!key){mountWatch.disconnect();toolbar=null;return;}
    const slot=page.querySelector(chat?'.wf-chat-sidebar-tools':'#mkWork .mk-brief');
    const target=slot||page;
    if(target!==toolbar){
      toolbar=target;mountWatch.disconnect();
      mountWatch.observe(target,{childList:true,subtree:!slot});
    }
    if(!slot)return;
    if(!button){
      const entry=button=node('button','wow-suite-robot');
      entry.type='button';entry.dataset.wowRobot=app;entry.setAttribute('aria-haspopup','dialog');
      entry.title=lang()==='ar'?'واو ربوت':'WOW Robot';
      const icon=node('img','');icon.src='/management/icon-192.png';icon.alt='';icon.width=32;icon.height=32;
      entry.append(icon,node('span','',entry.title));
      const arrow=node('span','wow-suite-arrow',html.dir==='rtl'?'‹':'›');arrow.setAttribute('aria-hidden','true');entry.append(arrow);
      entry.onclick=()=>{if(button===entry&&entry.isConnected)open(key);};
    }
    if(button.parentNode!==slot){
      const placement=chat?null:slot.querySelector(':scope > .mk-identity')?.nextSibling;
      slot.insertBefore(button,placement||null);
    }
  }
  function schedule(){if(!scheduled){scheduled=true;queueMicrotask(refresh);}}
  const pageWatch=new MutationObserver(schedule),mountWatch=new MutationObserver(schedule);
  new MutationObserver(schedule).observe(html,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  for(const event of ['wf-cloud-session-change','wf-account-access-change','focus','online','offline','pageshow','load'])root.addEventListener(event,refresh);
  root.addEventListener('pagehide',()=>close());
  doc.addEventListener('visibilitychange',refresh);
  access()?.ready?.then(schedule,schedule);refresh();
})(window);
