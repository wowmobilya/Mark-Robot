/* Dedicated company sidebar destination. Destroy drafts on account transitions. */
(function (root) {
  'use strict';
  if(root.WFBusinessApp||root.WFMarkChatApp||root.WFAndroidEdition?.management)return;
  if (!root.WFOperations) return;
  const title = {ar:'مارك ديزاينر',en:'Mark Designer',tr:'Mark Designer',fr:'Mark Designer',ru:'Mark Designer'};
  const unavailable = {
    ar:'تحتاج إلى حساب شركة نشط وصلاحية التصميم لفتح مارك ديزاينر.',
    en:'An active company account with design access is required.',
    tr:'Tasarım erişimi olan etkin bir şirket hesabı gerekir.',
    fr:'Un compte entreprise actif avec accès à la conception est requis.',
    ru:'Нужна активная корпоративная учётная запись с доступом к проектированию.'
  };
  let activeScope = '', dialog=null, studioFrame=null;
  const scopeFor=session=>session&&JSON.stringify([session.workspaceId,session.userId,session.sessionVersion,session.authGeneration]);
  function dispose(){
    activeScope='';studioFrame=null;
    if(dialog){if(dialog.open)dialog.close();dialog.remove();dialog=null;}
  }
  function leave(){
    dispose();root.showPage?.('dashboard');
    if(['#mark-designer','#mark-designer-collection'].includes(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
  }
  function enterFromNotice(){
    if(root.WFCad?.canOpen?.() && root.WFCloud?.getSnapshot?.()) root.WFOperations.open('mark-designer');
  }
  root.addEventListener('message',e=>{
    if(e.origin!==location.origin || !studioFrame || e.source!==studioFrame.contentWindow)return;
    if(e.data?.type==='MARK_DESIGNER_EXIT')leave();

  });
  navigator.serviceWorker?.addEventListener('message',e=>{
    if(e.data?.type==='MARK_DESIGNER_OPEN' && e.source?.scriptURL===new URL('mark-designer/web/designer-push-sw.js',document.baseURI).href)enterFromNotice();
  });
  const entry = root.WFOperations.register({id:'mark-designer', title, parent:'dashboard', onEnter:refresh, onLanguage:refresh});
  function refresh() {
    if (!entry.page.classList.contains('active')) {
      dispose();
      entry.body.replaceChildren();
      return;
    }
    const lang = root.WFOperations.locale();
    const session = root.WFCloud?.getSnapshot?.();
    if (!root.WFCad?.canOpen() || !session) {
      dispose();
      entry.body.textContent = unavailable[lang] || unavailable.en;
      return;
    }
    const scope = scopeFor(session);
    if (scope === activeScope) {
      if(studioFrame){studioFrame.title=title[lang]||title.en;dialog?.setAttribute('aria-label',studioFrame.title);
        try{studioFrame.contentDocument.dispatchEvent(new Event('designer-language-change'));}catch{}}
      return;
    }
    dispose();activeScope = scope;
    const frame = document.createElement('iframe');
    frame.addEventListener('load',()=>{
      if(studioFrame!==frame)return;
      try{
        const studio=frame.contentWindow, here=studio.location;
        if(here.origin!==location.origin||here.pathname!==new URL('./mark-designer/web/index.html',document.baseURI).pathname)return;
        studio.exitMarkDesigner=()=>{if(studioFrame===frame)leave();};
        studio.WFOpenRoomInBrowser=raw=>{
          if(studioFrame!==frame||!dialog?.open||scope!==scopeFor(root.WFCloud?.getSnapshot?.())||
              !root.WFCad?.canOpen?.()||navigator.userActivation?.isActive===false||
              typeof root.MarkDeviceFiles?.postMessage!=='function'||typeof raw!=='string'||raw.length>=65536)return false;
          let url;
          try{url=new URL(raw,location.href);}catch{return false;}
          if(url.origin!==location.origin||url.username||url.password||url.search||
              url.pathname!==new URL('./mark-designer/web/room-ar.html',document.baseURI).pathname||!/^#model=[A-Za-z0-9_-]+$/.test(url.hash))return false;
          root.MarkDeviceFiles.postMessage(JSON.stringify({action:'roomAR',url:url.href}));
          return true;
        };
      }catch{}
    });
    frame.title = title[lang] || title.en;
    frame.src = './mark-designer/web/index.html?v=498'+(location.hash==='#mark-designer-collection'?'&collection=1':'');
    frame.style.cssText='display:block;width:100%;height:100%;border:0;background:var(--bg,#f5f6f8);';
    frame.allowFullscreen=true;frame.allow='microphone; camera; fullscreen; xr-spatial-tracking';studioFrame=frame;
    dialog=document.createElement('dialog');dialog.setAttribute('aria-label',title[lang]||title.en);
    dialog.style.cssText='position:fixed;inset:0;width:100%;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;box-sizing:border-box;background:var(--bg,#f5f6f8);';
    dialog.addEventListener('cancel',e=>{
      e.preventDefault();
      // A navigated frame may no longer be same-origin.
      try { if (frame.contentWindow?.MarkDesignerNavigation?.back()) return; } catch {}
      leave();
    });
    dialog.append(frame);entry.body.replaceChildren();document.body.append(dialog);
    if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.open=true;dialog.style.zIndex='2147483647';}
  }
  new MutationObserver(refresh).observe(entry.page, {attributes:true,attributeFilter:['class']});
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  for (const event of ['wf-cloud-session-change','wf-account-access-change']) root.addEventListener(event,refresh);
  const onDeepLink=()=>{if(['#mark-designer','#mark-designer-collection'].includes(location.hash))enterFromNotice();};
  root.addEventListener('hashchange',onDeepLink);root.addEventListener('wf-account-access-change',onDeepLink);
  root.addEventListener('load',onDeepLink,{once:true});
})(window);


