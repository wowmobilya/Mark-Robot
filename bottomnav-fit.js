/* Keep the moving bottom-nav circle inside the measured viewport after hidden states. */
(()=>{'use strict';
 const nav=document.getElementById('bottomNav'),circle=document.getElementById('bnavCircle');
 if(!nav||!circle||typeof window.bnavMoveToIndex!=='function')return;
 const original=window.bnavMoveToIndex;let target=2,frame=0;
 function fit(){
  frame=0;
  const accountState=document.documentElement.dataset?.wfAccountState;
  if(accountState==='checking'||accountState==='locked')return;
  const rect=nav.getBoundingClientRect();if(rect.width<1)return;
  // Complete the geometry pass before updating styles, icons and selection.
  const button=document.getElementById('bnav-'+target),br=button?.getBoundingClientRect();
  const half=(circle.offsetWidth||48)/2;
  const raw=br?br.left-rect.left+br.width/2:rect.width/2;
  const center=Math.max(half+4,Math.min(rect.width-half-4,raw));
  original.call(window,target,center,half);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(fit);}
 window.bnavMoveToIndex=function(index){target=index;schedule();};
 const sizeObserver=new ResizeObserver(schedule);sizeObserver.observe(nav);sizeObserver.observe(circle);
 new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['dir','data-wf-account-state']});
 window.addEventListener('resize',schedule,{passive:true});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 const active=nav.querySelector('.bnav-active');if(active)target=Number(active.id.replace('bnav-',''))||0;
 schedule();
})();

// Keep floating navigation out of the keyboard and out of active overlays.
(() => {
  'use strict';
  if(typeof document.addEventListener!=='function'||typeof window.matchMedia!=='function'||
    (!document.getElementById('bottomNav')&&!document.getElementById('wfContextNav')))return;
  const root=document.documentElement,view=window.visualViewport;
  // Global :has(...:not([hidden])) forced WebKit to revisit the entire
  // document on every unrelated card, button or panel visibility change.
  // Reconcile the actual layers once per mutation batch, before paint.
  const layers='.modal-ov,.deliver-modal-ov,.delete-modal-ov,.wf-restore-ov,#wfUnifiedShareOverlay';
  const surfaces='dialog,#wfHomeDock,#wfAppUpdate';
  const watched=layers+','+surfaces;
  const modalSelector=window.CSS?.supports?.('selector(:modal)')?'dialog:modal':'dialog[open]';
  const shown=':is('+layers+').open:not([hidden]):not([aria-hidden=true])';
  function syncLayers(){
    root.toggleAttribute('data-wf-dock-layer',!!document.querySelector(shown));
    let home=false,modal=false;
    for(const surface of document.querySelectorAll('body :is(dialog[open],#wfHomeDock[open],#wfAppUpdate)')){
      if(surface.hidden||surface.getAttribute('aria-hidden')==='true')continue;
      home=true;
      if(surface.id!=='wfSettingsDialog'&&surface.matches(modalSelector)){modal=true;break;}
    }
    root.toggleAttribute('data-wf-home-covered',home);
    root.toggleAttribute('data-wf-dock-modal',modal);
  }
  const touchesLayer=node=>node.nodeType===1&&(node.matches(watched)||node.querySelector(watched));
  new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='attributes'
         ?record.target.matches(record.attributeName==='class'?layers:watched)
         :Array.prototype.some.call(record.addedNodes,touchesLayer)||
          Array.prototype.some.call(record.removedNodes,touchesLayer)){
        syncLayers();
        return;
      }
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','open']});
  syncLayers();
  const compact=window.matchMedia('(max-width:1024px)');
  const touch=()=>window.navigator.maxTouchPoints>0||window.matchMedia('(pointer:coarse)').matches;
  const editor='textarea,input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file],[type=range],[type=color],[type=date],[type=time],[type=month],[type=week],[type=hidden]),[contenteditable]:not([contenteditable=false])';
  let frame=0,lastWidth=0,fullHeight=0;
  function syncKeyboard(){
    frame=0;
    const width=root.clientWidth,height=Math.max(root.clientHeight,window.innerHeight);
    if(width!==lastWidth){lastWidth=width;fullHeight=height;}
    const focused=document.activeElement?.closest(editor);
    const editing=!!(focused&&!focused.disabled&&!focused.readOnly&&focused.inputMode!=='none');
    const scaleIsNormal=!view||Math.abs(view.scale-1)<.015;
    if(!editing&&(!view||height-view.height<80))fullHeight=height;
    const lostHeight=Math.max(fullHeight,height)-(view?.height||height);
    const covered=!!view&&compact.matches&&touch()&&scaleIsNormal&&
      (editing||root.hasAttribute('data-wf-dock-keyboard'))&&lostHeight>=Math.max(120,fullHeight*.2);
    root.toggleAttribute('data-wf-dock-keyboard',covered);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(syncKeyboard);}
  document.addEventListener('focusin',schedule);
  document.addEventListener('focusout',schedule);
  window.addEventListener('resize',schedule,{passive:true});
  view?.addEventListener('resize',schedule,{passive:true});
  compact.addEventListener('change',schedule);
  schedule();

  // A retained click from a closing touch gesture must not select a page behind it.
  document.addEventListener('click',event=>{
    const dock=event.target.closest?.('#bottomNav,#wfContextNav');
    if(dock&&getComputedStyle(dock).getPropertyValue('--wf-dock-covered').trim()==='1'){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
})();

// Check for a published release when the installed app returns to the dashboard.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  function startReleaseFallback() {
    // Deferred scripts load in order: the central updater is mounted later.
    // Wait for it before installing a second poller for the same worker.
    if(window.WFAppUpdates)return;
    let lastCheck=0,interval=null;
    async function checkRelease() {
      if(window.WFAppUpdates){
        clearInterval(interval);document.removeEventListener('visibilitychange',checkRelease);
        window.removeEventListener('online',checkRelease);window.removeEventListener('pageshow',checkRelease);return;
      }
      if (document.hidden || !document.getElementById('page-dashboard')?.classList.contains('active') ||
          document.querySelector('dialog[open]') || Date.now()-lastCheck<60000) return;
      lastCheck=Date.now();
      try { const registration=await navigator.serviceWorker.getRegistration(); await registration?.update(); }
      catch { /* The next online or foreground event retries. */ }
    }
    document.addEventListener('visibilitychange',checkRelease);
    window.addEventListener('online',checkRelease);
    window.addEventListener('pageshow',checkRelease);
    interval=setInterval(checkRelease,60000);
  }
  if(document.readyState==='complete')startReleaseFallback();
  else window.addEventListener('load',startReleaseFallback,{once:true});
}
