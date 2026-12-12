/* The standalone chat shares the company account and the chat module's access checks. */
(function(root){
  'use strict';
  const doc=root.document,standalone=root.WFMarkChatApp===true;
  const labels={
    en:['WOW CHAT','Install WOW CHAT','Chat access is unavailable for this account.','Sign out'],
    ar:['WOW CHAT','تثبيت WOW CHAT','الدردشة غير متاحة لهذا الحساب.','تسجيل الخروج'],
    tr:['WOW CHAT','WOW CHAT’i yükle','Bu hesabın sohbet erişimi yok.','Oturumu kapat'],
    fr:['WOW CHAT','Installer WOW CHAT','Ce compte n’a pas accès aux discussions.','Se déconnecter'],
    ru:['WOW CHAT','Установить WOW CHAT','Для этой учётной записи чат недоступен.','Выйти']
  };
  const copy=value=>labels[(value||doc.documentElement.lang||'ar').split('-')[0]]||labels.en;
  function button(language){
    const words=copy(language),b=doc.createElement('button');b.type='button';b.textContent=words[1];b.dataset.markChatInstall='';
    if(standalone){
      b.hidden=root.wfInstallIdentity?.status?.().installed===true;
      b.onclick=()=>root.WFInstallGuide?.open?.(b);
    }else b.onclick=()=>{
      const url=new URL('/chat/',location.origin);url.searchParams.set('install','1');
      const session=root.WFCloud?.getSnapshot?.();
      if(session?.mode==='remote'&&session.workspaceId){url.searchParams.set('wf-cloud',session.role==='owner'?'owner':'employee');url.searchParams.set('workspace',session.workspaceId);}
      root.open(url.href,'_blank','noopener');
    };
    return b;
  }
  root.WFMarkChatInstall=Object.freeze({button,signOutLabel:language=>copy(language)[3]});
  if(!standalone)return;
  function name(){
    const title=copy()[0];doc.title=title;
    for(const key of ['application-name','apple-mobile-web-app-title'])doc.querySelector('meta[name="'+key+'"]')?.setAttribute('content',title);
  }
  function access(){
    const locked=doc.documentElement.dataset.wfAccountState!=='ready',account=root.WFAccountAccess;
    const denied=!locked&&!account?.isRevalidating?.()&&account?.hasAccounts?.()&&!!account.actor?.()&&account.canRoute('chat')===false;
    let note=doc.getElementById('wf-mark-chat-access');
    if(!denied){note?.remove();return;}
    doc.documentElement.classList.remove('wf-booting');
    if(!note){note=doc.createElement('section');note.id='wf-mark-chat-access';note.setAttribute('role','status');doc.body.append(note);}
    const words=copy(),text=doc.createElement('p'),signOut=doc.createElement('button');text.textContent=words[2];signOut.type='button';signOut.textContent=words[3];signOut.onclick=()=>account.requestLock();note.replaceChildren(text,signOut);
  }
  function ready(){
    name();access();
    const url=new URL(location.href);
    if(url.searchParams.get('install')==='1'){
      url.searchParams.delete('install');history.replaceState(history.state,'',url.pathname+url.search+url.hash);
      if(!root.wfInstallIdentity?.status?.().installed&&root.WFInstallGuide?.open)root.WFInstallGuide.open();
    }
  }
  new MutationObserver(()=>{name();access();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  root.addEventListener('wf-account-access-change',access);root.addEventListener('appinstalled',()=>{for(const b of doc.querySelectorAll('[data-mark-chat-install]'))b.hidden=true;});
  if(doc.readyState==='complete')ready();else doc.addEventListener('DOMContentLoaded',ready,{once:true});
})(window);
