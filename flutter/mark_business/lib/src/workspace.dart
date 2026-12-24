part of '../mark_business.dart';

// No credentials, form data or account identifiers cross this boundary.
const _readWorkspace = r'''(()=>{
  const root=document.documentElement, state=root.dataset.wfAccountState;
  const visible=e=>e?.getClientRects().length>0&&getComputedStyle(e).visibility==='visible';
  const any=q=>Array.from(document.querySelectorAll(q)).some(visible);
  const ready=state==='locked'?any('#wfAccountLock button,#wfAccountLock input:not([type=hidden])'):
     state==='ready'&&!window.WFAccountAccess?.isRevalidating?.()&&any('.page.active');
  const recovery=any('#wfStartupRetry:not([hidden]),main #retry:not([hidden])');
  return {legacy:!!ready&&!document.querySelector('[data-wow-pack="1"]')&&
      navigator.serviceWorker?.controller?.scriptURL===location.origin+'/sw.js',
    ready:recovery||(!root.dataset.wfStartup&&ready),
    lang:document.querySelector('#wfAccountLock:not([hidden])')?.lang||root.lang,
    dark:root.dataset.theme==='dark',teal:root.dataset.mkTone==='teal',
    reduced:root.dataset.wfMotion==='reduced'||!!matchMedia('(prefers-reduced-motion:reduce)').matches};
})()''';

// Wake the existing visibility check when the signed shell removes its cover.
// No JS event or data is trusted as a decision to reveal the account.
const _probeWorkspace =
    '''(()=>{
  const snapshot=$_readWorkspace;
  const root=document.documentElement;
  if(snapshot.ready){
    window.__wowBusinessOpening?.disconnect();
    delete window.__wowBusinessOpening;
  }else if(top===self&&!window.__wowBusinessOpening&&window.flutter_inappwebview?.callHandler){
    const changes=new MutationObserver(()=>{
      if(root.dataset.wfStartup||!['locked','ready'].includes(root.dataset.wfAccountState))return;
      changes.disconnect();
      delete window.__wowBusinessOpening;
      window.flutter_inappwebview.callHandler('businessWorkspaceChanged').catch(()=>{});
    });
    window.__wowBusinessOpening=changes;
    changes.observe(root,{attributes:true,attributeFilter:['data-wf-startup','data-wf-account-state']});
  }
  return snapshot;
})()''';

const _dismissSurface = r'''(()=>{
  const visible=e=>e?.getClientRects().length>0&&getComputedStyle(e).visibility==='visible';
  const focused=document.activeElement?.closest?.('dialog[open]');
  const modal=visible(focused)?focused:[...document.querySelectorAll('dialog[open]')].filter(visible).pop();
  if(modal){
    if(modal.requestClose)modal.requestClose();
    else if(modal.dispatchEvent(new Event('cancel',{cancelable:true})))modal.close();
    return true;
  }
  // Filters rebuild statement controls and can leave focus on body.
  const statement=['wfsaPreview','wfsa'].map(id=>document.getElementById(id)).find(el=>el&&!el.hidden&&visible(el));
  if(statement){
    const active=statement.contains(document.activeElement)?document.activeElement:statement;
    return !active.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  }
  const active=document.activeElement||document.body;
  if(!active.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})))return true;
  const sheet=document.querySelector('#wfAccountLock:not([hidden]) [data-wow-panel] .wf-entry-sheet-close:not([hidden])');
  if(visible(sheet)){sheet.click();return true;}
  const options=document.querySelector('#wfAccountLock:not([hidden]) .wow-entry-options[aria-expanded=true]');
  if(visible(options)){options.click();return true;}
  const menu=[...document.querySelectorAll('details[open]')].reverse().find(visible);
  if(menu){menu.open=false;return true;}
  if(document.querySelector('#sidebar.open')){window.closeSidebar?.();return true;}
  const layer=[...document.querySelectorAll('.modal-ov.open,.delete-modal-ov.open,.wf-restore-ov.open,.deliver-modal-ov.open')].filter(visible).pop();
  if(layer){
    const close=layer.querySelector('[data-close],.modal-close,.wf-dialog-cancel,button[aria-label="Close"]');
    (close||layer).click();return true;
  }
  const room=document.querySelector('#page-chat.active [data-screen="room"] .wf-chat-back');
  if(visible(room)){room.click();return true;}
  const home=window.WFBusinessRoutes?.initial?.('dashboard')||window.WFAccountAccess?.initialRoute?.('dashboard')||'dashboard';
  const page=document.querySelector('.page.active')?.id?.slice(5);
  if(document.documentElement.dataset.wfAccountState==='ready'&&page&&page!==home&&typeof window.goBack==='function'){
    window.goBack();return true;
  }
  return false;
})()''';

String _safeWorkspace(bool manual) =>
    '''(()=>{
  const s=window.WFAppUpdates?.getSafety?.(),root=document.documentElement;
  if(!s||root.dataset.wfStartup||!s.visible||document.hidden||
     window.WFAccountAccess?.isRevalidating?.()||s.dirty||s.editing||s.busy||s.speech||s.camera||s.downloading)return false;
  // A locked page is itself an aria-modal dialog. Only the shell's explicit
  // clean login signal may substitute for authenticated route/session checks.
  if(root.dataset.wfAccountState==='locked'){
    const lock=document.querySelector('#wfAccountLock:not([hidden])');
    return s.loginUpdateSafe===true&&($manual||s.idle===true)&&!!lock?.getClientRects().length&&
      !lock.contains(document.activeElement?.closest?.('input,textarea,select,[contenteditable="true"]'));
  }
  const home=window.WFBusinessRoutes?.initial?.('dashboard')||'dashboard';
  return root.dataset.wfAccountState==='ready'&&
    (s.route===home||s.route==='settings')&&window.WFAccountAccess?.canRoute?.(s.route)===true&&
    !(s.dialog||s.sessionUnsafe||s.waitForChatInbox);
})()''';

// A live login form, an active section or the shell's own retry view.
// No field values or account state are exported. This is not authorization.
const _resumeSurface = r'''(()=>{
  if (document.hidden || !document.body) return false;
  const visible = el => {
    const r=el.getBoundingClientRect();
    if (r.width<1||r.height<1) return false;
    for(let p=el;p;p=p.parentElement){
      const s=getComputedStyle(p);
      if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0') return false;
    }
    return true;
  };
  return [...document.querySelectorAll('#wfAccountLock:not([hidden]) input:not([type=hidden]),#wfAccountLock:not([hidden]) button, .page.active > *, dialog[open], #wfStartupRetry:not([hidden]), main #retry:not([hidden])')].some(visible);
})()''';

// An old root worker can serve a cached login before the signed entry runs.
// Retire that worker only. Never clear cookies, local data or queued changes.
const _retireLegacyShell = r'''(()=>{
  const url=location.href, origin=location.origin, sw=navigator.serviceWorker;
  if(top!==self||!sw||sw.controller?.scriptURL!==origin+'/sw.js'||
     !['/showroom/','/accounting/'].includes(location.pathname)||url!==origin+location.pathname||
     document.querySelector('[data-wow-pack="1"]'))return false;
  let touched=!!navigator.userActivation?.hasBeenActive;
  const stop=()=>{touched=true};
  const events=['pointerdown','input','keydown','submit','visibilitychange','pagehide'];
  const clean=()=>{
    if(touched||document.hidden||location.href!==url||document.documentElement.dataset.wfAccountState!=='locked'||
       document.documentElement.dataset.wfStartup||document.querySelector('[data-wow-pack="1"]')||
       window.WFAccountAccess?.isRevalidating?.())return false;
    const lock=document.querySelector('#wfAccountLock:not([hidden])');
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
    if(!lock||!visible(lock)||!lock.querySelector('form')||lock.contains(document.activeElement)||
       lock.querySelector('[aria-busy="true"],button[type="submit"]:disabled')||
       [...document.querySelectorAll('[aria-modal=true],[role=dialog],dialog[open]')].some(e=>e!==lock&&visible(e))||
       [...lock.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio]),textarea,[contenteditable=true]')]
         .some(e=>visible(e)&&(e.isContentEditable?e.textContent:e.value)))return false;
    const s=window.WFAppUpdates?.getSafety?.();
    return !(s&&(s.busy||s.dirty||s.editing||s.camera||s.speech||s.downloading));
  };
  for(const event of events)window.addEventListener(event,stop,true);
  (async()=>{
    const reg=await sw.getRegistration('/');
    if(reg?.scope!==origin+'/'||reg.active?.scriptURL!==origin+'/sw.js'||
       [reg.waiting,reg.installing].some(w=>w&&w.scriptURL!==origin+'/sw.js'))return;
    const idle=clean();
    if(await reg.unregister()&&idle&&clean())location.replace(url);
  })().catch(()=>{}).finally(()=>{
    for(const event of events)window.removeEventListener(event,stop,true);
  });
  return true;
})()''';
