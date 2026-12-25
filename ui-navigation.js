// Register the cash desk before navigation, search and pagination bind their controls.
(() => {
 const exchange=document.getElementById('page-exchange');
 const group=document.querySelector('#sidebar .wf-nav-finance');
 if(!exchange || !group)return;
 const page=document.createElement('section');
 page.id='page-cashboxes';page.className='page';
 page.innerHTML='<header class="sct-sticky-header"><button type="button" class="sct-back-btn" onclick="goBack()"><span data-i18n="btn_back">رجوع</span></button><div class="sct-sticky-title"><h1 data-wf-ui="Cashboxes">صناديق العملات</h1></div></header>';
 exchange.after(page);
 const link=document.createElement('button');
 link.type='button';link.className='nav-item';
 link.dataset.page='cashboxes';
 link.innerHTML='<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M16 11h5v4h-5zM5 5V3h12"/></svg></span><span data-wf-ui="Cashboxes">صناديق العملات</span>';
 link.onclick=()=>showPage('cashboxes');
 group.append(link);
 new MutationObserver(()=>link.classList.toggle('active',page.classList.contains('active'))).observe(page,{attributes:true,attributeFilter:['class']});
 const oldLink=location.hash==='#exchange' && new URLSearchParams(location.search).has('cashboxes');
 if(location.hash==='#cashboxes'||oldLink){
   const open=()=>{showPage('cashboxes',false);history.replaceState({page:'cashboxes'},'',location.pathname+location.search+'#cashboxes');};
   if(document.documentElement.classList.contains('wf-booting')){
     const boot=new MutationObserver(()=>{if(!document.documentElement.classList.contains('wf-booting')){boot.disconnect();open();}});
     boot.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
   }else open();
 }
})();
/* Register shortcuts to existing tools before the drawer captures its search
   and pagination entries. The feature's original button still owns the action. */
(() => {
 const nav=document.getElementById('wf-nav-main'),root=document.documentElement;
 if(!nav)return;
 const definitions=[
  {id:'wfShowroomCardsNav',group:'.wf-ops-nav',target:'wfProductLabelsOpen',parent:'products',permission:'products.print',controls:'wfProductLabels',
   labels:{ar:'بطاقات المعرض',en:'Showroom cards',tr:'Mağaza etiketleri',fr:'Fiches d’exposition',ru:'Карточки для выставки'},
   icon:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M6 9h3m-3 4h3m6-5h3m-3 4h3m-3 4h3"/>'},
  {id:'wfAccountStatementNav',group:'.wf-nav-finance',selector:'#page-companies [onclick="wfOpenStatement()"]',parent:'companies',permission:'payments.view',controls:'wfsa',dialog:true,
   labels:{ar:'كشف الحساب',en:'Account statement',tr:'Hesap ekstresi',fr:'Relevé de compte',ru:'Выписка по счёту'},
   icon:'<path d="M6 3h14v15H6Zm-3 3v15h14M9 7h8M9 11h8m-8 3h5"/>'},
  {id:'wfNotificationsNav',group:'.wf-nav-settings',target:'wfNotificationsButton',page:'notifications',permission:'reports.view',controls:'page-notifications',
   labels:{ar:'الإشعارات',en:'Notifications',tr:'Bildirimler',fr:'Notifications',ru:'Уведомления'},
   icon:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'}
 ];
 const entries=[];
 const source=entry=>entry.target?document.getElementById(entry.target):document.querySelector(entry.selector);
 function permitted(control){
  if(!control||control.closest?.('[data-wf-access-hidden]'))return false;
  const access=window.WFAccountAccess;if(!access)return true;
  const permission=access.requiredForElement?.(control)||control.dataset.wfPermission;
  if(permission&&!access.can(permission))return false;
  const inherited=control.parentElement?.closest('[data-wf-permission]')?.getAttribute('data-wf-permission');
  if(inherited&&!access.can(inherited))return false;
  const route=control.dataset.page;
  return !route||access.canRoute(route);
 }
 const enabled=control=>permitted(control)&&!control.disabled&&!control.matches(':disabled')&&control.getAttribute('aria-disabled')!=='true'&&control.getAttribute('aria-busy')!=='true';
 for(const definition of definitions){
  const group=nav.querySelector(definition.group);
  if(!group||document.getElementById(definition.id))continue;
  const link=document.createElement('button'),symbol=document.createElement('span'),caption=document.createElement('span');
  link.type='button';link.className='nav-item';link.id=definition.id;
  if(definition.page)link.dataset.page=definition.page;
  link.dataset.wfPermission=definition.permission;
  link.setAttribute('aria-controls',definition.controls);
  if(definition.dialog)link.setAttribute('aria-haspopup','dialog');
  symbol.className='nav-icon';symbol.setAttribute('aria-hidden','true');
  symbol.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+definition.icon+'</svg>';
  link.append(symbol,caption);group.append(link);
  const entry={...definition,link,caption};entries.push(entry);
  link.onclick=()=>{
   if(!permitted(link)||!enabled(source(entry)))return;
   // Keep the original page and its focus return target available for tools
   // such as the statement dialog and the showroom-card workspace.
   if(entry.parent&&(!window.WFAccountAccess||window.WFAccountAccess.canRoute(entry.parent))&&document.querySelector('.page.active')?.id!=='page-'+entry.parent)window.showPage(entry.parent);
   window.closeSidebar?.();
   const control=source(entry);
   if(!permitted(link)||!enabled(control))return;
   if(control.getClientRects().length)control.focus({preventScroll:true});
   control.click();
  };
 }
 if(!entries.length)return;
 const observed=new WeakSet();
 function refresh(){
  const lang=root.lang||'ar';
  for(const entry of entries){
   const label=entry.labels[lang]||entry.labels.en,control=source(entry),denied=!permitted(entry.link)||(control&&!permitted(control)),disabled=!!denied||!enabled(control);
   if(entry.caption.textContent!==label)entry.caption.textContent=label;
   if(entry.link.title!==label)entry.link.title=label;
   if(entry.link.getAttribute('aria-label')!==label)entry.link.setAttribute('aria-label',label);
   if(entry.link.disabled!==disabled)entry.link.disabled=disabled;
   if(entry.link.dataset.wfNavUnavailable!==String(!!denied))entry.link.dataset.wfNavUnavailable=String(!!denied);
   if((denied||entry.link.dataset.wfDirectoryManaged!=='true')&&entry.link.hidden!==!!denied)entry.link.hidden=!!denied;
   if(control&&!observed.has(control)){
    observed.add(control);
    new MutationObserver(refresh).observe(control,{attributes:true,attributeFilter:['disabled','aria-disabled','aria-busy','data-wf-access-hidden','data-wf-permission','data-page']});
   }
  }
 }
 // Deferred feature scripts finish before DOMContentLoaded. Observe only the
 // three original controls after that, never the catalog or document subtree.
 document.addEventListener('DOMContentLoaded',refresh,{once:true});
 window.addEventListener?.('wf-account-access-change',refresh);
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['lang']});
 refresh();
})();
/* Keep dashboard controls steady and show reading progress while scrolling. */
(()=>{'use strict';
 const root=document.documentElement;
 const compact=window.wfCompactSidebarMedia?.()||matchMedia('(max-width:1024px)');
 const sidebar=document.getElementById('sidebar');
 const opener=document.getElementById('desktopSidebarToggle');
 let returnFocus=opener;
 opener.setAttribute('aria-controls','sidebar');
 const rates=document.getElementById('currBar');
 const progressBar=root.dataset.markApp==='accounting'||window.WFBusinessApp==='accounting'?null:document.querySelector('.navbar');
 let queued=false,controlsQueued=false,lastControlsRoot='';
 let outsideClicks=0,lastOutsideClick=0,hintTimer;
 function dismissToHome(){
  if(pinned()){setPin(false);sidebar.dispatchEvent(new Event('wf-sidebar-dismiss'));focusTrigger();return;}
  if(window.WFWorkspaceUI){
   sidebar.dispatchEvent(new Event('wf-sidebar-dismiss'));
   // The business drawer has its own Home shortcut. Closing it must not
   // navigate away from an unfinished invoice or reset the current section.
   if(compact.matches)window.closeSidebar();
   else {
    window.wfSetSidebarCollapsed(true);
    (document.querySelector('.page.active .wf-section-menu')||opener).focus({preventScroll:true});
   }
   return;
  }
  const home=window.WFAccountAccess?.initialRoute?.('dashboard')||'dashboard';
  if(compact.matches)window.closeSidebar();
  else window.wfSetSidebarCollapsed(true);
  if(!window.WFMarkChatApp&&(!window.WFAccountAccess||window.WFAccountAccess.canRoute(home))&&
     document.querySelector('.page.active')?.id!=='page-'+home)window.showPage(home);
  sidebar.dispatchEvent(new Event('wf-sidebar-dismiss'));
  // Leave focus in a confirmation dialog when the current editor protects a draft.
  if(!document.querySelector('dialog[open],.modal-ov.open'))opener.focus({preventScroll:true});
 }
 window.wfDismissSidebar=dismissToHome;
 document.addEventListener('click',event=>{
  if(!compact.matches||sidebar.classList.contains('open'))return;
  const trigger=event.target.closest?.('#desktopSidebarToggle,.wf-section-menu,#hamburger');
  if(trigger&&pinned()){event.preventDefault();event.stopPropagation();returnFocus=trigger;dismissToHome();return;}
  if(trigger)returnFocus=trigger;
 },true);
 function trackOutsideClick(event){
  const drawer=document.getElementById('sidebar'),handle=document.getElementById('wfSidebarClose');
  const open=compact.matches?drawer?.classList.contains('open'):!root.classList.contains('wf-sidebar-collapsed');
  if(!open||!handle||handle.hidden){outsideClicks=0;return;}
  if(!event.target.closest||event.target.closest('#sidebar,#wfSidebarClose,button,a,input,select,textarea,[role="button"],[onclick]'))return;
  const now=Date.now();outsideClicks=now-lastOutsideClick<=5000?outsideClicks+1:1;lastOutsideClick=now;
  if(outsideClicks<3)return;outsideClicks=0;
  handle.classList.add('wf-dismiss-hint');clearTimeout(hintTimer);
  hintTimer=setTimeout(()=>handle.classList.remove('wf-dismiss-hint'),2400);
  let status=document.getElementById('wfDrawerHint');
  if(!status){status=document.createElement('span');status.id='wfDrawerHint';status.className='wf-visually-hidden';status.setAttribute('role','status');status.setAttribute('aria-live','polite');document.body.append(status);}
  status.textContent={ar:'لإغلاق القائمة استخدم زر طيّ القائمة.',en:'Use the Close sidebar button to close the menu.',tr:'Menüyü kapatmak için menüyü kapat düğmesini kullanın.',fr:'Utilisez le bouton Fermer le menu pour le fermer.',ru:'Чтобы закрыть меню, нажмите кнопку «Закрыть меню».'}[root.lang]||'Use the Close sidebar button to close the menu.';
 }
 document.addEventListener('click',trackOutsideClick);

 function syncScroll(){
  const dashboard=!!document.querySelector('#page-dashboard.active'),y=dashboard?Math.max(0,scrollY):0,scrolled=dashboard&&y>(progressBar?24:0);
  const distance=progressBar&&dashboard&&y>0?Math.max(0,root.scrollHeight-innerHeight):0;
  const progress=String(distance?Math.min(1,y/distance):0);
  if(root.classList.contains('wf-dashboard-scrolled')!==scrolled)root.classList.toggle('wf-dashboard-scrolled',scrolled);
  if(progressBar&&progressBar.style.getPropertyValue('--wf-scroll-progress')!==progress)progressBar.style.setProperty('--wf-scroll-progress',progress);
  if(root.classList.contains('wf-header-hidden'))root.classList.remove('wf-header-hidden');
 }
 function reveal(){
  const page=document.querySelector('.page.active');
  const fullscreen=page?.id==='page-chat'||page?.id==='page-cad';
  if(fullscreen!==suspendPin){suspendPin=fullscreen;syncPin();}
  const rateHost=document.getElementById(page?.id==='page-exchange'?'wfExchangeRates':'wfDashRates');if(rates&&rateHost&&rates.parentElement!==rateHost)rateHost.append(rates);const section=!!page&&page.id!=='page-dashboard';if(root.classList.contains('wf-section-mode')!==section)root.classList.toggle('wf-section-mode',section);if(root.dataset.markApp!=='accounting'||section||root.classList.contains('wf-dashboard-scrolled')||root.classList.contains('wf-header-hidden'))scheduleScroll();syncControls();}
 const drawerPaths={menu:'M4 6h16M4 12h16M4 18h16',fold:'M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M9 4v16 M16 8l-4 4 4 4',close:'m6 6 12 12M18 6 6 18'};
 function syncControls(){
  lastControlsRoot=controlsRootState();
  syncBackButtons();
  syncSectionHeadings();
  const current=document.querySelector('.page.active')?.id.slice(5);
  const selected=({'add-company':'select-client-type','create-invoice':'select-invoice-type','payment-management':'invoices'})[current]||current;
  sidebar.querySelectorAll('.nav-item').forEach(button=>{
   const handler=button.getAttribute('onclick')||'';
   const destination=button.dataset.page||button.dataset.wfModuleRoute||handler.match(/showPage\(\s*['"]([^'"]+)['"]/)?.[1]||(/openSettingsPage\(/.test(handler)?'settings':'');
   if(destination&&button.dataset.page!==destination)button.dataset.page=destination;
   const active=Boolean(destination)&&destination===selected;
   if(button.classList.contains('active')!==active)button.classList.toggle('active',active);
   const caption=button.children[1]?.textContent.trim();
   if(caption){if(button.getAttribute('aria-label')!==caption)button.setAttribute('aria-label',caption);if(button.title!==caption)button.title=caption;}
   if(active&&button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');
   else if(!active&&button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
  });
  syncDrawerControls();
 }
 function syncDrawerControls(toggling=false){
  const open=compact.matches?(sidebar.classList.contains('open')||root.hasAttribute?.('data-wf-sidebar-pinned')):!root.classList.contains('wf-sidebar-collapsed');
  const inert=compact.matches&&!open;
  if(sidebar.inert!==inert)sidebar.inert=inert;
  const handle=document.getElementById('wfSidebarClose');
  const hideHandle=!compact.matches&&!open;
  if(handle&&handle.hidden!==hideHandle)handle.hidden=hideHandle;
  const lang=root.lang||'ar';const copy={ar:['فتح القائمة','طيّ القائمة'],tr:['Menüyü aç','Menüyü kapat'],en:['Open sidebar','Close sidebar'],fr:['Ouvrir le menu','Fermer le menu'],ru:['Открыть меню','Закрыть меню']}[lang]||['Open sidebar','Close sidebar'];
  const closeHome={ar:'إغلاق القائمة والعودة للرئيسية',en:'Close menu and return home',tr:'Menüyü kapat ve ana sayfaya dön',fr:'Fermer et revenir à l’accueil',ru:'Закрыть меню и вернуться на главную'};
  // A mobile toggle changes only the visible page. Full sync still runs
  // when a section, direction or language changes.
  const buttons=toggling&&window.WFWorkspaceUI&&compact.matches
   ? '#desktopSidebarToggle,#wfSidebarClose,.page.active .wf-section-menu'
   : '#desktopSidebarToggle,#wfSidebarClose,.wf-section-menu';
  for(const button of document.querySelectorAll(buttons)){
   const label=button===handle&&open&&!globalThis.WFWorkspaceUI?(closeHome[lang]||closeHome.en):copy[open?1:0];
   const shape=button===handle&&open?'close':open?'fold':'menu';
   if(button.dataset.drawable!==shape){
    let path=button.querySelector('svg[data-wf-menu-icon] path');
    if(!path){
     button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" data-wf-menu-icon><path/></svg>';
     path=button.querySelector('svg path');
    }
    path?.setAttribute('d',drawerPaths[shape]);button.dataset.drawable=shape;
   }
   if(button.dataset.open!==String(open))button.dataset.open=String(open);
   if(button.getAttribute('aria-expanded')!==String(open))button.setAttribute('aria-expanded',String(open));
   if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
   if(button.title!==label)button.title=label;
  }
 }
 function controlsRootState(){return [root.lang,root.dir,root.classList.contains('wf-sidebar-collapsed')].join('|');}
 function scheduleControls(){
  if(controlsQueued||controlsRootState()===lastControlsRoot)return;
  controlsQueued=true;
  requestAnimationFrame(()=>{
   controlsQueued=false;
   const state=controlsRootState();
   if(state===lastControlsRoot)return;
   if(state.slice(0,state.lastIndexOf('|'))===lastControlsRoot.slice(0,lastControlsRoot.lastIndexOf('|'))){
    lastControlsRoot=state;syncDrawerControls();
   }else syncControls();
  });
 }
 // Equal side columns keep the full title group centered independently of actions.
 function syncSectionHeadings(){
  const sectionIcons=globalThis.WFMarkSectionIcons;
  document.querySelectorAll('.page .sct-sticky-title,.page .co-toolbar-title,.page .page-toolbar-title').forEach(title=>{
   if(sectionIcons){
    const heading=title.matches('h1,h2')?title:title.querySelector('h1,h2');
    const route=title.closest('.page')?.id.slice(5);
    if(heading&&!heading.hasAttribute('data-wf-business-icon')&&heading.dataset.wfSectionTitle!==route){
     const mask=sectionIcons.mask(route);
     if(mask){
      heading.dataset.wfSectionTitle=route;
      heading.style.setProperty('--wf-section-mask',mask);
      const artwork=sectionIcons.artwork?.(route);
      heading.toggleAttribute('data-wf-section-art',Boolean(artwork));
      if(artwork)heading.style.setProperty('--wf-section-art','url("'+artwork+'")');
      else heading.style.removeProperty('--wf-section-art');
     }
    }
   }
   const row=title.parentElement;
   if(!row||!Array.from(row.children).some(child=>child.classList.contains('sct-back-btn')))return;
   if(!row.classList.contains('wf-heading-row'))row.classList.add('wf-heading-row');
   if(!title.classList.contains('wf-centered-heading'))title.classList.add('wf-centered-heading');
   let menu=row.querySelector(':scope > .wf-section-menu');
   if(!menu){
    menu=document.createElement('button');
    menu.type='button';
    menu.className='wf-section-menu';
    menu.setAttribute('aria-controls','sidebar');
    menu.addEventListener('click',()=>window.wfToggleDesktopSidebar());
    row.append(menu);
   }
   let actions=Array.from(row.children).find(child=>child.classList.contains('wf-heading-actions'));
   const extra=Array.from(row.children).filter(child=>child!==title&&child!==actions&&child!==menu&&child.id!=='wfSpeechControls'&&child.id!=='wfNotificationsButton'&&!child.classList.contains('sct-back-btn'));
   if(extra.length){if(!actions){actions=document.createElement('div');actions.className='wf-heading-actions';row.append(actions);}extra.forEach(child=>actions.append(child));}
  });
  document.querySelectorAll('.modal-hdr').forEach(row=>{if(!row.classList.contains('wf-centered-modal-header')&&row.querySelector('.modal-title')&&row.querySelector('.modal-close'))row.classList.add('wf-centered-modal-header');});
  const scanner=document.querySelector('#scannerModal .modal > div:first-child');
  if(scanner&&scanner.querySelector('.modal-close')){if(!scanner.classList.contains('wf-centered-modal-header'))scanner.classList.add('wf-centered-modal-header');if(!scanner.firstElementChild.classList.contains('wf-modal-heading'))scanner.firstElementChild.classList.add('wf-modal-heading');}
 }
 // Replace only the back pictogram; never replace buttons, labels or onclick handlers.
 function syncBackButtons(){
  const rtl=root.dir==='rtl'||(!root.dir&&root.lang==='ar');
  const label={ar:'رجوع',tr:'Geri',en:'Back',fr:'Retour',ru:'Назад'}[root.lang]||'Back';
  document.querySelectorAll('.page .sct-back-btn').forEach(button=>{
   let icon=button.querySelector('[data-wf-back-icon]');
   if(!icon){
    button.querySelectorAll('[data-wf-ui-icon="arrow-left"],[data-wf-ui-icon="arrow-right"]').forEach(old=>old.remove());
    Array.from(button.childNodes).filter(node=>node.nodeType===3).forEach(node=>{node.nodeValue=node.nodeValue.replace(/^[\s]*[←→]\s*/, '');});
    icon=document.createElement('span');icon.className='wf-ui-icon';icon.setAttribute('data-wf-back-icon','');icon.setAttribute('data-wf-ui-icon','back');icon.setAttribute('aria-hidden','true');button.prepend(icon);
   }
   const direction=rtl?'right':'left';
   if(icon.dataset.direction!==direction){
    const path=rtl?'M5 12h14m-6-6 6 6-6 6':'M19 12H5m6-6-6 6 6 6';
    icon.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
    icon.dataset.direction=direction;
   }
   if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
   if(button.title!==label)button.title=label;
  });
 }
 function update(){
  queued=false;
  syncScroll();
 }
 function scheduleScroll(){if(!queued){queued=true;requestAnimationFrame(update);}}
 addEventListener('scroll',progressBar?scheduleScroll:syncScroll,{passive:true});
 // Track only the menu handle or an already open panel. This leaves native
 // back gestures, horizontal lists and page scrolling outside the drawer alone.
 const shade=document.getElementById('sideOv');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let gesture=null;
 // Keep the overlay and pinned layouts mutually exclusive. A pinned drawer
 // is ordinary navigation: no backdrop, scroll lock or modal focus loop.
 const pinRange=matchMedia('(min-width:960px) and (min-height:540px)');
 const pinKey='wf_sidebar_pinned_v1_'+(window.WFBusinessApp||'management');
 const brand=document.getElementById('wfSidebarBrand');
 const touchWorkspace=!!(window.wfTouchWorkspace?.()&&!window.WFMarkChatApp&&brand);
 const pinned=()=>root.hasAttribute('data-wf-sidebar-pinned');
 let pin,preferPin=false,suspendPin=false;
 function focusTrigger(){
  const target=[returnFocus,document.querySelector('.page.active .wf-section-menu'),opener]
   .find(button=>button?.getClientRects().length&&getComputedStyle(button).visibility==='visible');
  if(target&&!document.querySelector('dialog[open],.modal-ov.open'))target.focus({preventScroll:true});
 }
 function syncPin(){
  if(!pin)return;
  const eligible=compact.matches&&pinRange.matches&&!suspendPin;
  const dock=eligible&&preferPin;
  const restore=pinned()&&!dock&&sidebar.contains(document.activeElement);
  root.toggleAttribute('data-wf-touch-drawer',compact.matches);
  root.toggleAttribute('data-wf-sidebar-pinned',dock);
  pin.hidden=!eligible;
  const title=({ar:['تثبيت القائمة','إلغاء تثبيت القائمة'],en:['Pin sidebar','Unpin sidebar'],
   tr:['Menüyü sabitle','Sabitlemeyi kaldır'],fr:['Épingler le menu','Détacher le menu'],
   ru:['Закрепить меню','Открепить меню']})[root.lang]||['Pin sidebar','Unpin sidebar'];
  pin.title=title[Number(dock)];
  pin.setAttribute('aria-label',title[0]);
  pin.setAttribute('aria-pressed',String(dock));
  if(dock&&sidebar.classList.contains('open'))window.closeSidebar();
  syncDrawerControls(true);
  if(restore&&compact.matches&&!sidebar.classList.contains('open'))focusTrigger();
 }
 function setPin(next){
  finishSlide();
  preferPin=next;
  try{localStorage.setItem(pinKey,next?'1':'0');}catch(_){}
  syncPin();
 }
 if(touchWorkspace){
  try{preferPin=localStorage.getItem(pinKey)==='1';}catch(_){}
  pin=document.createElement('button');
  pin.type='button';
  pin.id='wfSidebarPin';
  pin.setAttribute('aria-controls','sidebar');
  pin.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3h10l-1.5 3v4l3 3v2h-13v-2l3-3V6zM12 15v6"/></svg>';
  pin.addEventListener('click',()=>{
   if(pin.hidden)return;
   const wasPinned=pinned();
   if(wasPinned)window.toggleSidebar();
   setPin(!wasPinned);
   pin.focus({preventScroll:true});
  });
  brand.append(pin);
  pinRange.addEventListener('change',syncPin);
  new MutationObserver(syncPin).observe(root,{attributes:true,attributeFilter:['lang']});
  syncPin();
 }
 function finishSlide(){
  if(!gesture)return;
  gesture.target.removeEventListener('touchmove',moveSlide);
  gesture.target.removeEventListener('touchend',endSlide,true);
  if(gesture.frame)cancelAnimationFrame(gesture.frame);
  if(gesture.painting){
   for(const el of [sidebar,shade]){
    el.removeAttribute('data-wf-sliding');
    el.style.removeProperty('--wf-slide');
   }
  }
  gesture=null;
 }
 function travel(g,t){
  const x=(t.clientX-g.x)*g.sign;
  const y=Math.abs(t.clientY-g.y);
  return {x,y};
 }
 function paintSlide(g){
  g.frame=0;
  if(gesture!==g)return;
  if(reduced.matches||root.dataset.wfMotion==='reduced'||document.hidden)return finishSlide();
  if(g.painted===g.offset)return;
  g.painted=g.offset;
  sidebar.style.setProperty('--wf-slide',(g.offset*g.side)+'px');
  shade.style.setProperty('--wf-slide',String(1-g.offset/g.width));
  if(!g.painting){
   g.painting=true;
   sidebar.setAttribute('data-wf-sliding','');
   shade.setAttribute('data-wf-sliding','');
  }
 }
 function moveSlide(event){
  const g=gesture,t=event.touches[0];
  if(!g||event.touches.length!==1||t.identifier!==g.id||!compact.matches||
     sidebar.classList.contains('open')!==g.open)return finishSlide();
  let {x,y}=travel(g,t);
  if(!g.dragging){
   if(Math.max(Math.abs(x),y)<8)return;
   // Some page headers place the menu button on the opposite edge.
   if(!g.open&&x<0){g.sign=-g.sign;x=-x;}
   if(x<=1.45*y)return finishSlide();
   g.width=sidebar.getBoundingClientRect().width;
   if(!g.width)return finishSlide();
   g.dragging=true;
  }
  if(event.cancelable)event.preventDefault();
  if(reduced.matches||root.dataset.wfMotion==='reduced')return;
  // Paint the initial contact immediately. Keep only the last coordinate
  // between frames, and never wait for a frame to commit the user's action.
  g.offset=Math.min(g.width,Math.max(0,g.open?x:g.width-x));
  if(!g.painting)paintSlide(g);
  else if(!g.frame&&g.painted!==g.offset)g.frame=requestAnimationFrame(()=>paintSlide(g));
 }
 document.addEventListener('touchstart',event=>{
  if(gesture)finishSlide();
  if(!compact.matches||event.touches.length!==1||!shade||window.WFMarkChatApp||pinned())return;
  const open=sidebar.classList.contains('open');
  const target=event.target.closest?.(open?'#sidebar,#sideOv':'#desktopSidebarToggle,.wf-section-menu,#hamburger');
  if(!target||target.disabled||event.target.closest('input,textarea,select,[contenteditable=true],[role=slider]'))return;
  const side=(root.dir||'rtl')==='rtl'?1:-1;
  const t=event.touches[0];
  gesture={target,open,side,sign:open?side:-side,x:t.clientX,y:t.clientY,id:t.identifier};
  target.addEventListener('touchmove',moveSlide,{passive:false});
  target.addEventListener('touchend',endSlide,{passive:false,capture:true});
 },{passive:true,capture:true});
 document.addEventListener('touchcancel',finishSlide,{passive:true,capture:true});
 function endSlide(event){
  const g=gesture;
  if(!g)return;
  const end=Array.from(event.changedTouches).find(t=>t.identifier===g.id);
  if(g.dragging&&event.cancelable)event.preventDefault();
  finishSlide();
  if(!end||!compact.matches||sidebar.classList.contains('open')!==g.open)return;
  const {x,y}=travel(g,end);
  if(x<=70||x<=1.45*y)return;
  if(event.cancelable)event.preventDefault();
  if(g.open)window.closeSidebar();
  else{
   returnFocus=g.target;
   window.toggleSidebar();
  }
 }
 window.addEventListener('blur',finishSlide);
 window.addEventListener('pagehide',finishSlide);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishSlide();});
 reduced.addEventListener('change',()=>{if(reduced.matches)finishSlide();});
 new MutationObserver(()=>{
  if(gesture&&(root.dataset.wfMotion==='reduced'||gesture.side!==((root.dir||'rtl')==='rtl'?1:-1)))finishSlide();
 }).observe(root,{attributes:true,attributeFilter:['data-wf-motion','dir']});
 compact.addEventListener('change',()=>{finishSlide();window.closeSidebar();syncPin();reveal();});
 document.addEventListener('keydown',event=>{
  if(document.querySelector('.wf-nav-dialog[open]')||!compact.matches||!sidebar.classList.contains('open'))return;
  if(event.key==='Escape'){
   event.preventDefault();
   window.closeSidebar();
   return;
  }
  if(event.key!=='Tab')return;
  const buttons=[...sidebar.querySelectorAll('button:not([disabled]),input:not([disabled])')].filter(control=>control.getClientRects().length);
  const first=buttons[0],last=buttons[buttons.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 });
 // Let the guarded route select its page before updating the header.
 const original=window.showPage;
 if(typeof original==='function')window.showPage=function(...args){const value=original.apply(this,args);reveal();return value;};
 let lastSidebarOpen=compact.matches&&sidebar.classList.contains('open');
 if(sidebar)new MutationObserver(()=>{
  const open=compact.matches&&sidebar.classList.contains('open');
  // A section with no permitted parent may explicitly request the drawer
  // on Back. Keep its pinned navigation non-modal and reachable.
  if(open&&pinned()){
   window.closeSidebar();
   if(!document.querySelector('dialog[open],.modal-ov.open'))pin?.focus({preventScroll:true});
   return;
  }
  if(open===lastSidebarOpen)return;
  finishSlide();
  lastSidebarOpen=open;
  const focused=document.activeElement;
  root.classList.toggle('wf-mobile-menu-open',open);
  syncDrawerControls(true);
  if(open&&focused!==pin){
   const focusClose=()=>document.getElementById('wfSidebarClose')?.focus({preventScroll:true});
   if(window.WFBusinessApp!=='accounting')focusClose();
   else {
    // Focusing synchronously here forces layout of the entire newly opened
    // workspace. Allow its first frame to paint and never steal an early tap.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(sidebar.classList.contains('open')&&!sidebar.inert&&
       (document.activeElement===focused||document.activeElement===document.body)&&
       !document.querySelector('dialog[open],.modal-ov.open'))focusClose();
    }));
   }
  }
  else if(!open&&!pinned()&&compact.matches&&(sidebar.contains(focused)||focused===document.body)&&!document.querySelector('dialog[open],.modal-ov.open')){
   focusTrigger();
  }
 }).observe(sidebar,{attributes:true,attributeFilter:['class']});
 new MutationObserver(scheduleControls).observe(root,{attributes:true,attributeFilter:['class','dir','lang']});
 const quotes=document.getElementById('currBar');
 function decorateQuotes(){quotes?.querySelectorAll('.wf-market-trend').forEach(tag=>{if(tag.querySelector('.wf-market-arrow'))return;const match=tag.textContent.match(/([▲▼])\s*$/);if(!match)return;const value=tag.textContent.slice(0,match.index).trim();const arrow=document.createElement('span');arrow.className='wf-market-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent=match[1];tag.replaceChildren(document.createTextNode(value+' '),arrow);});}
 if(quotes){new MutationObserver(decorateQuotes).observe(quotes,{childList:true,subtree:true});decorateQuotes();}
 reveal();
})();

(() => {
  const search = document.getElementById('wfSidebarSearch');
  const empty = document.getElementById('wfSidebarEmpty');
  if (!search || !empty) return;
  function normalize(text) {
    return text.toLocaleLowerCase(document.documentElement.lang || 'ar').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');
  }
  const nav = document.getElementById('wf-nav-main');
  // Keep keyboard navigation, category filters and reading order identical.
  if(window.WFBusinessApp==='accounting'&&nav.dataset.wfDirectory==='true'){
    const finance=nav.querySelector('.wf-nav-group[data-wf-section="finance"]');
    const sales=nav.querySelector('.wf-nav-group[data-wf-section="sales"]');
    if(finance&&sales&&finance.parentElement===sales.parentElement)sales.before(finance);
  }
  const groups=[...document.querySelectorAll('#wf-nav-main .wf-nav-group')].filter(group=>nav.dataset.wfDirectory!=='true'||group.dataset.wfSection);
  const pager = document.getElementById('wfSidebarPager');
  const previous = document.getElementById('wfSidebarPrev');
  const next = document.getElementById('wfSidebarNext');
  const pageNumber = document.getElementById('wfSidebarPage');
  const directory=nav.dataset.wfDirectory==='true';
  const languages=['ar','en','tr','fr','ru'];
  const directorySections={
    home:{titles:['يومي','My work','Çalışma alanım','Mon travail','Моя работа'],icon:'calendar',routes:['dashboard','daily-tasks','review-center','global-search']},
    sales:{titles:['العملاء والمبيعات','Customers and sales','Müşteriler ve satış','Clients et ventes','Клиенты и продажи'],icon:'clipboard-list',routes:['companies','select-client-type','invoices','select-invoice-type','invoice-archive','cart','gallery-orders','my-orders']},
    catalog:{titles:['المنتجات والمعرض','Products and showroom','Ürünler ve mağaza','Produits et showroom','Товары и выставка'],icon:'package',routes:['products','add-product','quick-barcode','gallery','gallery-studio','wfShowroomCardsNav','package-labels','print-history']},
    production:{titles:(window.WFBusinessApp||window.WFMarkChatApp||window.WFAndroidEdition?.management)?['الإنتاج والتجهيز','Production and dispatch','Üretim ve sevkiyat','Production et expédition','Производство и отгрузка']:['التصميم والإنتاج','Design and production','Tasarım ve üretim','Conception et production','Дизайн и производство'],icon:(window.WFBusinessApp||window.WFMarkChatApp||window.WFAndroidEdition?.management)?'factory':'design',routes:[...((window.WFBusinessApp||window.WFMarkChatApp||window.WFAndroidEdition?.management)?[]:['cad','mark-designer']),'manufacturing','workflows','material-library','purchase-planner','purchase-followup']},
    finance:{titles:['المالية والتقارير','Finance and reports','Finans ve raporlar','Finances et rapports','Финансы и отчёты'],icon:'cost',routes:['reports','finance','cashboxes','exchange','payroll','metals','product-costs','cost-analysis','wfAccountStatementNav']},
    team:{titles:['الفريق والتواصل','Team and communication','Ekip ve iletişim','Équipe et communication','Команда и связь'],icon:'users',routes:['chat','communications','assistant','wfNotificationsNav','notifications','wfMarkHelpNav']},
    resources:{titles:['الملفات والموقع','Files and website','Dosyalar ve site','Fichiers et site','Файлы и сайт'],icon:'files',routes:['files','mark-device-tools','website','wfSidebarReleaseNotes']},
    settings:{titles:['الإعدادات والدعم','Settings and support','Ayarlar ve destek','Paramètres et assistance','Настройки и поддержка'],icon:'settings',routes:['settings','wfSidebarAppPermissions','support','server-admin','wfEmployeeSupportNav']}
  };
  const sectionFor=new Map(Object.entries(directorySections).flatMap(([section,config])=>config.routes.map(route=>[route,section])));
  const destinationOrder=new Map(Object.values(directorySections).flatMap(({routes})=>routes.map((route,index)=>[route,index])));
  const aliases={
    cad:'CAD رسم مخطط هندسي drafting drawing çizim dessin чертеж план',
    'mark-designer':'عرض تصميم تصميمي اثاث كنبة كرسي صورة تصوير مسح كاميرا مجسم ثلاثي الابعاد الواقع المعزز الغرفة رندر furniture sofa photo camera scan room 3d ar augmented reality render designer tasarım mobilya kamera artırılmış gerçeklik canapé meuble photo scanner réalité augmentée мебель диван камера дополненная реальность',
    'material-library':'خامات مواد materials finishes textures malzeme matériaux материалы',
    'quick-barcode':'ماسح باركود كاميرا barcode QR scanner tarama barkod scan сканер',
    'select-client-type':'اضافة عميل زبون زبائن new customer client yeni müşteri nouveau client новый клиент',
    companies:'عملاء زبائن customers clients müşteriler clients клиенты',
    'select-invoice-type':'فاتورة جديدة sale invoice fatura facture счёт',
    gallery:'معرض كتالوج showroom catalog katalog catalogue каталог',
    'wfShowroomCardsNav':'بطاقات ملصقات labels tags showroom etiket étiquette этикетки',
    chat:'دردشة محادثات رسائل messages conversation sohbet messagerie чат переписка',
    files:'ملف مستند وثائق documents dosya fichiers документы файлы',
    'wfMarkHelpNav':'مساعدة مارك شرح help guide yardım aide помощь',
    'support':'شكوى شكاوى دعم تواصل complaint support şikayet assistance réclamation помощь жалоба',
    'wfEmployeeSupportNav':'شكوى شكاوى دعم تواصل complaint support şikayet assistance réclamation помощь жалоба',
    'wfSidebarReleaseNotes':'تحديث تحديثات جديد updates release nouveautés sürüm обновления',
    'wfAccountStatementNav':'كشف حساب statement account hesap ekstresi relevé выписка',
    'wfNotificationsNav':'تنبيهات اشعارات alerts bildirim notifications уведомления'
  };
  const directoryGroups=new Map(groups.filter(group=>group.dataset.wfSection).map(group=>[group.dataset.wfSection,group]));
  const ownKey=item=>item.dataset.wfModuleRoute||item.dataset.settingsShortcut||destinationFor(item)||item.id;
  const sectionName=group=>directorySections[group.dataset.wfSection]?.titles[languages.indexOf(document.documentElement.lang)]||directorySections[group.dataset.wfSection]?.titles[1]||'';
  let nextDestinationId=0;
  function routeGlyph(slot,route){
    if(!slot||slot.hasAttribute('data-wf-business-icon')||slot.dataset.wfSectionGlyph===route)return;
    const markup=window.WFMarkSectionIcons?.svg(route);
    if(markup){slot.innerHTML=markup;slot.dataset.wfSectionGlyph=route;slot.setAttribute('aria-hidden','true');}
  }
  function placeDestinations(){
    const live=[...nav.querySelectorAll('.nav-item')];
    for(const item of live)routeGlyph(item.querySelector(':scope > .nav-icon'),ownKey(item));
    for(const button of document.querySelectorAll('#bottomNav .bnav-btn'))routeGlyph(button.querySelector('.bnav-icon'),destinationFor(button));
    if(directory)for(const item of live){
      const source=item.closest('.wf-nav-group'),key=ownKey(item);
      const target=directoryGroups.get(sectionFor.get(key)||sectionFor.get(item.id))||(source?.dataset.wfSection?source:null)||directoryGroups.get('team');
      if(target&&source!==target)target.append(item);
      if(!item.id)item.id='wf-dir-item-'+(++nextDestinationId);
      if(item.dataset.wfDirectoryManaged!=='true')item.dataset.wfDirectoryManaged='true';
    }
    if(directory){
      for(const group of directoryGroups.values()){
        const rows=[...group.children].filter(row=>row.matches('.nav-item,.wf-destination-row'));
        const priority=row=>{
          const item=row.matches('.nav-item')?row:row.querySelector('.nav-item');
          return (item&&destinationOrder.get(ownKey(item)))??Number.MAX_SAFE_INTEGER;
        };
        const ordered=rows.slice().sort((a,b)=>priority(a)-priority(b));
        if(ordered.every((row,index)=>row===rows[index]))continue;
        let next=rows.at(-1).nextElementSibling;
        for(let i=ordered.length-1;i>=0;i--){
          const row=ordered[i];
          if(row.nextElementSibling!==next)group.insertBefore(row,next);
          next=row;
        }
      }
      const previousGroup=nav.querySelector('.wf-ops-nav');
      if(previousGroup&&!previousGroup.querySelector('.nav-item'))previousGroup.hidden=true;
    }
    return live;
  }
  let items=placeDestinations();
  let activePage = 0;
  let matchingItems = [];
  function destinationFor(item){
    const handler=item.getAttribute('onclick')||'';
    return item.dataset.page||item.dataset.wfModuleRoute||handler.match(/showPage\(\s*['"]([^'"]+)['"]/)?.[1]||(/openSettingsPage\(/.test(handler)?'settings':'');
  }
  function permissionFor(item){
    return window.WFAccountAccess?.requiredForElement?.(item)||item.dataset.wfPermission||item.closest('[data-wf-permission]')?.getAttribute('data-wf-permission');
  }
  function permitted(item){
    if(!item||item.dataset.wfNavUnavailable==='true'||item.closest('[data-wf-access-hidden]'))return false;
    if(window.WFBusinessApp&&window.WFBusinessRoutes?.directory(destinationFor(item),item.id)===false)return false;
    const access=window.WFAccountAccess;if(!access)return true;
    const permission=permissionFor(item);
    if(permission&&!access.can(permission))return false;
    const inherited=item.parentElement?.closest('[data-wf-permission]')?.getAttribute('data-wf-permission');
    if(inherited&&!access.can(inherited))return false;
    const route=destinationFor(item);
    return !route||access.canRoute(route);
  }
  function copyAccess(source,button){
    for(const [attribute,value]of [['data-page',destinationFor(source)],['data-wf-permission',permissionFor(source)]]){
      if(value){if(button.getAttribute(attribute)!==value)button.setAttribute(attribute,value);}
      else if(button.getAttribute(attribute)!==null)button.removeAttribute(attribute);
    }
  }
  function filter() {
    matchingItems = items.filter(permitted);
    // Measure full translated rows with the real drawer width and current font.
    empty.hidden = matchingItems.length !== 0;
    function showRows(rows){
      const visibleItems=new Set(rows),visibleGroups=new Set(rows.map(item=>item.closest('.wf-nav-group')));
      for(const item of items)if(item.hidden!==!visibleItems.has(item))item.hidden=!visibleItems.has(item);
      for(const group of groups)if(group.hidden!==!visibleGroups.has(group))group.hidden=!visibleGroups.has(group);
    }
    showRows(matchingItems);
    pager.hidden = true;
    nav.classList.remove('wf-nav-paged');
    const partitions = [[]];
    if (nav.clientHeight && nav.scrollHeight > nav.clientHeight) {
      nav.classList.add('wf-nav-paged');
      pager.hidden = false;
      const style = getComputedStyle(nav);
      const space = nav.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const gap = parseFloat(style.rowGap) || 0;
      let used = 0;
      for (const item of matchingItems) {
        const height = item.getBoundingClientRect().height;
        let page = partitions[partitions.length - 1];
        if (page.length && used + gap + height > space) {
          partitions.push(page = []);
          used = 0;
        }
        used += height + (page.length ? gap : 0);
        page.push(item);
      }
    } else {
      partitions[0] = matchingItems;
    }
    const pages = partitions.length;
    activePage = Math.max(0, Math.min(activePage, pages - 1));
    const visible = partitions[activePage];
    if(pages>1)showRows(visible);
    pager.hidden = pages === 1;
    previous.disabled = activePage === 0;
    next.disabled = activePage + 1 === pages;
    const lang = document.documentElement.lang || 'ar';
    const labels = {ar:['السابق','التالي'], en:['Previous','Next'], tr:['Önceki','Sonraki'], fr:['Précédent','Suivant'], ru:['Назад','Далее']};
    const [back, forward] = labels[lang] || labels.en;
    previous.setAttribute('aria-label', back);
    next.setAttribute('aria-label', forward);
    const format = new Intl.NumberFormat(lang,{numberingSystem:'latn'});
    pageNumber.textContent = format.format(activePage + 1) + ' / ' + format.format(pages);
    empty.hidden = matchingItems.length !== 0;
  }
  for (const [button, step] of [[previous, -1], [next, 1]]) {
    button?.addEventListener('click', () => {
      activePage += step;
      filter();
      if (button.disabled) (step > 0 ? previous : next).focus();
    });
  }
  const drawer=nav.closest('#sidebar');
  const root=document.documentElement;
  const accounting=window.WFBusinessApp==='accounting';
  // A route is a semantic current page, never an instruction to unfold a directory.
  let expanded=accounting?null:groups.find(group=>group.querySelector('.active'))||groups[0];
  let selection=0;
  // Place a heading only before the first permitted group of each category.
  const categories=accounting&&directory?[
    {keys:['home','finance','sales'],titles:['الأعمال اليومية','Daily work','Günlük işler','Travail quotidien','Ежедневная работа']},
    {keys:['catalog','production'],titles:['المنتجات والعمليات','Products and operations','Ürünler ve işlemler','Produits et opérations','Товары и операции']},
    {keys:['team','resources','settings'],titles:['إدارة الشركة','Company management','Şirket yönetimi','Gestion de l’entreprise','Управление компанией']}
  ].map(category=>{
    const label=document.createElement('div');
    label.className='wf-directory-heading';
    label.setAttribute('role','heading');
    label.setAttribute('aria-level','2');
    return {...category,label};
  }):[];
  // Scroll only the live drawer. The selected group can span nested scroll
  // areas on a zoomed tablet or sit beneath the sticky brand in landscape.
  const leanDrawer=accounting && (navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4);
  if(accounting)nav.toggleAttribute('data-wf-soft-focus',!leanDrawer);
  let directoryMove;
  function directoryAnchor(group,row=group) {
    if(!accounting||!directory||isRail())return;
    const top=row.getBoundingClientRect().top;
    directoryMove?.cancel();
    directoryMove=null;
    return top;
  }
  function settleDirectory(group,anchor,row=group){
    if(anchor==null||leanDrawer||!group.animate||root.dataset.wfMotion==='reduced'||
      root.hasAttribute('data-wf-calm')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const delta=anchor-row.getBoundingClientRect().top;
    if(Math.abs(delta)<1)return;
    // Move the selected surface as one unit only when the original position was impossible.
    const scale=nav.getBoundingClientRect().height/nav.offsetHeight;
    if(!scale)return;
    directoryMove=group.animate([{transform:'translateY('+(delta/scale)+'px)'},{transform:'none'}],
      {duration:145,easing:'cubic-bezier(.22,.68,.28,1)'});
  }
  function revealDirectory(group,ticket,entry,anchor){
    if(!accounting||!group||group.hidden||expanded!==group)return;
    if(ticket!==selection||expanded!==group||group.hidden||drawer.inert||isRail()||
      drawer.classList.contains('wf-searching')||window.WFAccountAccess?.isRevalidating?.())return;
    if(entry&&(entry!==expandedSubmenu||entry.submenu.hidden||!permitted(entry.parent)))return;
    const target=entry?.submenu||group;
    const compute=window.WFComputeScrollIntoView;
    if(!compute){
      // A shell upgrading from an older cache can still use the native scroller.
      target.scrollIntoView?.({block:'nearest',inline:'nearest',container:'nearest',behavior:'instant'});
      return;
    }
    const top=entry?.row.getBoundingClientRect().top;
    let anchoredOffset;
    const actions=compute(target,{block:'nearest',inline:'nearest',middleware:[{
      name:'drawer',fn(state){
        const el=state.container,stop=el===drawer;
        if(!state.scrollable||(!stop&&el!==nav)||el.scrollHeight<=el.clientHeight||!el.clientHeight)
          return {stop,scrollable:false};
        const {scrollport,scrollPadding,target:box}=state.rects;
        const scale=(scrollport.bottom-scrollport.top)/el.clientHeight;
        const padding={...scrollPadding};
        padding.top=Math.max(padding.top,6*scale);
        padding.bottom=Math.max(padding.bottom,6*scale);
        if(stop){
          const brand=document.getElementById('wfSidebarBrand');
          if(brand&&getComputedStyle(brand).position==='sticky')
            padding.top=Math.max(padding.top,brand.getBoundingClientRect().bottom-scrollport.top+4*scale);
        }
        // Include the parent row when revealing its child commands. For an
        // oversized group, anchor the heading and leave the rest scrollable.
        const start=top??box.top;
        const space=scrollport.bottom-scrollport.top-padding.top-padding.bottom;
        if(space<1)return {stop,scrollable:false};
        const extent=Math.min(box.bottom-start,space);
        if(el===nav && anchor!=null && scale>0) {
          // Preserve the tapped row when the previous group above it folds.
          // Only lift it as far as the newly revealed commands require.
          const keep=Math.max(scrollport.top+padding.top,Math.min(anchor,scrollport.bottom-padding.bottom-extent));
          anchoredOffset=el.scrollTop+(start-keep)/scale;
        }
        const target={...box,top:start,bottom:start+extent};
        return {stop,rects:{target,scrollPadding:padding}};
      }
    }]});
    for(const {el,top:offset} of actions){
      const end=el===nav ? anchoredOffset??offset : offset;
      if(Math.abs(end-el.scrollTop)>=.5)el.scrollTo({top:end,behavior:'instant'});
    }
    settleDirectory(group,anchor,entry?.row);
  }
  function placeDirectory(group,ticket,entry,anchor,open,touch){
    const position=()=>{
      if(ticket!==selection||drawer.inert||group.hidden||isRail())return;
      if(open)revealDirectory(group,ticket,entry,anchor);
      else settleDirectory(group,anchor,entry?.row);
    };
    // Let the touched header and newly exposed controls paint first. The
    // selection ticket cancels a pending scroll on rapid switches or Back.
    if(accounting&&touch&&root.dataset.wfMotion!=='reduced'&&!root.hasAttribute('data-wf-calm')&&
      !matchMedia('(prefers-reduced-motion: reduce), (max-height:470px)').matches)
      requestAnimationFrame(()=>requestAnimationFrame(position));
    else position();
  }
  const groupHints=[];
  const groupCounts=[];
  const headings=groups.map((group,index)=>{
    const button=document.createElement('button');
    button.className='wf-group-toggle';
    button.type='button';
    // The directory has its own pressed/expanded feedback. Sampling that
    // same press in the global motion controller can restyle the page again.
    if(accounting)button.setAttribute('data-wf-own-press','');
    const caption=group.querySelector('.side-sec');
    const label=document.createElement('span');
    if(directory){
      const symbol=document.createElement('span');symbol.className='wf-group-icon';symbol.setAttribute('aria-hidden','true');
      const name=directorySections[group.dataset.wfSection].icon;
      symbol.innerHTML=window.WFMarkSectionIcons?.svg(name)||window.WFOperations?.icon?.(name)||'';
      button.append(symbol);label.className='wf-group-label';label.textContent=sectionName(group);
      label.id='wf-section-label-'+group.dataset.wfSection;group.setAttribute('aria-labelledby',label.id);
    }else if(caption){if(caption.dataset.i18n)label.dataset.i18n=caption.dataset.i18n;label.textContent=caption.textContent;}
    else {label.dataset.i18n='settings';label.textContent=group.querySelector('[data-i18n="settings"]').textContent;}
    const controls=[...group.querySelectorAll('.nav-item')];
    controls.forEach((item,i)=>item.id||=('wf-destination-'+index+'-'+i));
    button.setAttribute('aria-controls',controls.map(item=>item.id).join(' '));
    const hint=document.createElement('small');hint.className='wf-group-hint';hint.setAttribute('aria-hidden','true');
    groupHints.push(hint);button.append(label,hint);
    if(directory){
      const count=document.createElement('span');count.className='wf-group-count';count.setAttribute('aria-hidden','true');button.append(count);groupCounts[index]=count;
    }
    button.addEventListener('keydown',event=>{
      if(accounting&&directory&&['ArrowLeft','ArrowRight'].includes(event.key)){
        event.preventDefault();
        const open=event.key===(root.dir==='rtl'?'ArrowLeft':'ArrowRight');
        if(open!==(button.getAttribute('aria-expanded')==='true'))button.click();
        else if(open)group.querySelector('.nav-item:not([hidden]):not(:disabled)')?.focus();
        return;
      }
      if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
      const available=headings.filter((_,i)=>!groups[i].hidden),at=available.indexOf(button);
      if(at<0)return;
      const next=event.key==='Home'?0:event.key==='End'?available.length-1:
        (at+(event.key==='ArrowDown'?1:-1)+available.length)%available.length;
      event.preventDefault();available[next].focus();
    });
    group.prepend(button);
    button.onclick=event=>{
      const ticket=++selection;
      const anchor=directoryAnchor(group);
      const switching=!!expanded&&expanded!==group;
      if(directory&&isRail()){window.wfToggleDesktopSidebar();expanded=group;}
      else expanded=expanded===group?null:group;
      layout();
      // Switching folds another group in the same layout pass. Preserve
      // the tapped row before painting, so it cannot jump and snap back.
      if(accounting)placeDirectory(group,ticket,null,anchor,expanded===group,!switching&&event.pointerType==='touch');
    };
    return button;
  });
  const compactSidebar=window.wfCompactSidebarMedia?.();
  function isRail(){
    const desktop=compactSidebar?!compactSidebar.matches:matchMedia('(min-width:1025px)').matches;
    return desktop&&root.classList.contains('wf-sidebar-collapsed');
  }
  const submenus=[],navigationActions=new Map(items.map(item=>[item,item.onclick]));
  let expandedSubmenu=null;
  const openLabels={
    nav_companies:{ar:'عرض العملاء',en:'View clients',tr:'Müşterileri görüntüle',fr:'Voir les clients',ru:'Открыть клиентов'},
    nav_products:{ar:'عرض المنتجات',en:'View products',tr:'Ürünleri görüntüle',fr:'Voir les produits',ru:'Открыть товары'},
    nav_invoices:{ar:'عرض الفواتير',en:'View invoices',tr:'Faturaları görüntüle',fr:'Voir les factures',ru:'Открыть счета'}
  };
  for(const [section,actions] of [
    ['nav_companies',['nav_add_co']],
    ['nav_products',['nav_add_pr','Quick Barcode']],
    ['nav_invoices',['nav_create']]
  ]){
    const find=key=>items.find(item=>item.querySelector('[data-i18n="'+key+'"],[data-wf-ui="'+key+'"]'));
    const parent=find(section);
    if(!parent)continue;
    const submenu=document.createElement('div');
    submenu.className='wf-context-actions';
    submenu.id='actions-'+section;
    submenu.hidden=true;
    submenu.setAttribute('role','group');submenu.setAttribute('aria-labelledby',parent.id);
    const row=document.createElement('div');
    row.className='wf-destination-row';
    const expander=document.createElement('button');
    expander.type='button';expander.className='wf-destination-toggle';
    if(accounting)expander.setAttribute('data-wf-own-press','');
    expander.setAttribute('aria-controls',submenu.id);
    expander.setAttribute('aria-expanded','false');
    expander.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m7 10 5 5 5-5"/></svg>';
    parent.before(row);row.append(parent,expander);row.after(submenu);
    parent.setAttribute('aria-controls',submenu.id);parent.setAttribute('aria-expanded','false');
    const entry={parent,submenu,row,expander,section,actions:[]};
    for(const key of [section,...actions]){
      const source=find(key);
      if(!source)continue;
      const button=document.createElement('button');
      const label=key===section?document.createElement('span'):source.querySelector('[data-i18n],[data-wf-ui]').cloneNode(true);
      button.type='button';
      button.append(label);
      copyAccess(source,button);
      const navigate=navigationActions.get(source);
      button.onclick=event=>{if(permitted(source)&&!source.disabled)navigate?.call(source,event);};
      if(key===section)entry.openLabel=label;
      entry.actions.push({button,source});
      submenu.append(button);
    }
    submenus.push(entry);
    parent.onclick=expander.onclick=()=>toggleSubmenu(entry);
  }
  function toggleSubmenu(entry,force,touch=false){
    if(!permitted(entry.parent))return;
    const open=force??(entry.submenu.hidden||isRail());
    const group=entry.parent.closest('.wf-nav-group');
    const anchor=directoryAnchor(group,entry.row);
    if(isRail())window.wfToggleDesktopSidebar();
    expanded=group;expandedSubmenu=open?entry:null;layout();
    if(accounting){
      const ticket=++selection;
      placeDirectory(group,ticket,entry,anchor,open,touch);
    }
  }
  // Capture parent-row clicks before old inline or delegated navigation can
  // run. Saved navigation handlers belong only to the explicit child actions.
  nav.addEventListener('click',event=>{
    const entry=submenus.find(item=>item.parent.contains(event.target)||item.expander.contains(event.target)||item.row===event.target);
    if(!entry)return;
    event.preventDefault();event.stopImmediatePropagation();toggleSubmenu(entry,undefined,event.pointerType==='touch');
  },true);
  nav.addEventListener('keydown',event=>{
    const entry=submenus.find(item=>item.row.contains(event.target)||item.submenu.contains(event.target));
    if(!entry)return;
    const inside=entry.submenu.contains(event.target),openKey=root.dir==='rtl'?'ArrowLeft':'ArrowRight',closeKey=root.dir==='rtl'?'ArrowRight':'ArrowLeft';
    if((event.key==='Escape'||event.key===closeKey)&&!entry.submenu.hidden){
      event.preventDefault();event.stopPropagation();toggleSubmenu(entry,false);entry.parent.focus();return;
    }
    if(!inside&&(event.key===openKey||event.key==='ArrowDown'||event.key==='ArrowUp')){
      event.preventDefault();toggleSubmenu(entry,true);
      if(!entry.submenu.hidden){const actions=entry.actions.filter(action=>permitted(action.source));actions[event.key==='ArrowUp'?actions.length-1:0]?.button.focus();}return;
    }
    if(inside&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      const buttons=entry.actions.filter(action=>permitted(action.source)).map(action=>action.button),index=buttons.indexOf(event.target.closest('button'));
      const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;
      event.preventDefault();buttons[next]?.focus();
    }
  });
  let layoutQueued=false,lastLayoutRoot='',formattedLanguage,numberFormat;
  function localNumber(value){
    if(formattedLanguage!==root.lang){formattedLanguage=root.lang;numberFormat=new Intl.NumberFormat(root.lang,{numberingSystem:'latn'});}
    return numberFormat.format(value);
  }
  function layoutRootState(){return [root.lang,isRail()].join('|');}
  function scheduleLayout(){if(layoutQueued)return;layoutQueued=true;requestAnimationFrame(()=>{layoutQueued=false;layout();});}
  // Permission, language and menu updates never require a viewport measurement.
  // Only the viewport event can invalidate this value. Read it before any drawer writes.
  let viewportDirty=true;
  function resizeDrawer(){viewportDirty=true;scheduleLayout();}
  function layout(){
    if(window.WFAccountAccess?.isRevalidating?.())return;
    lastLayoutRoot=layoutRootState();
    if(viewportDirty){
      viewportDirty=false;
      const viewport=(window.visualViewport?.height||innerHeight)+'px';
      if(drawer.style.getPropertyValue('--drawer-viewport')!==viewport)drawer.style.setProperty('--drawer-viewport',viewport);
    }
    const rail=isRail();
    const permittedItems=items.filter(permitted),permittedSet=new Set(permittedItems);
    const allGroups=new Map(),availableGroups=new Map();
    for(const item of items){
      const group=item.closest('.wf-nav-group');
      if(!group)continue;
      if(!allGroups.has(group))allGroups.set(group,[]);
      allGroups.get(group).push(item);
      if(permittedSet.has(item)){
        if(!availableGroups.has(group))availableGroups.set(group,[]);
        availableGroups.get(group).push(item);
      }
    }
    for(const {label,keys,titles} of categories){
      const first=groups.find(g=>keys.includes(g.dataset.wfSection)&&availableGroups.has(g));
      if(!first||rail){if(label.parentElement)label.remove();continue;}
      const title=titles[languages.indexOf(root.lang)]||titles[1];
      if(label.textContent!==title)label.textContent=title;
      if(first.previousElementSibling!==label)first.before(label);
    }
    if(accounting&&(rail||expanded&&!availableGroups.has(expanded))){
      expanded=null;expandedSubmenu=null;
    }else if(expanded&&!availableGroups.has(expanded))expanded=availableGroups.keys().next().value||null;
    if(drawer.classList.contains('wf-icon-rail')!==rail)drawer.classList.toggle('wf-icon-rail',rail);
    submenus.forEach(entry=>{
      const {parent,submenu,expander}=entry,open=permittedSet.has(parent)&&!rail&&entry===expandedSubmenu&&parent.closest('.wf-nav-group')===expanded;
      if(submenu.inert!==!open)submenu.inert=!open;
      if(submenu.hidden!==!open)submenu.hidden=!open;
      if(parent.getAttribute('aria-expanded')!==String(open))parent.setAttribute('aria-expanded',String(open));
      if(expander.getAttribute('aria-expanded')!==String(open))expander.setAttribute('aria-expanded',String(open));
      const viewLabel=openLabels[entry.section][root.lang]||openLabels[entry.section].en;
      if(entry.openLabel.textContent!==viewLabel)entry.openLabel.textContent=viewLabel;
      for(const {button,source}of entry.actions){
        copyAccess(source,button);
        const denied=!permittedSet.has(source);
        if(button.hidden!==denied)button.hidden=denied;
        if(button.disabled!==(denied||source.disabled))button.disabled=denied||source.disabled;
        if(!denied&&source.classList.contains('active')){if(button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');}else if(button.getAttribute('aria-current')!==null)button.removeAttribute('aria-current');
      }
      const action=({ar:['إظهار الإجراءات','طيّ الإجراءات'],en:['Expand actions','Collapse actions'],tr:['İşlemleri aç','İşlemleri daralt'],fr:['Afficher les actions','Masquer les actions'],ru:['Развернуть действия','Свернуть действия']}[root.lang]||['Expand actions','Collapse actions'])[Number(open)];
      const label=action+': '+(parent.children[1]?.textContent.trim()||'');
      if(expander.getAttribute('aria-label')!==label)expander.setAttribute('aria-label',label);
      if(expander.title!==label)expander.title=label;
    });
    if(accounting&&directory)nav.toggleAttribute('data-wf-directory-selection',!!expanded&&!rail&&!drawer.inert);
    if(rail&&!directory){filter();submenus.forEach(({parent,row,expander})=>{if(row.hidden!==parent.hidden)row.hidden=parent.hidden;if(!expander.hidden)expander.hidden=true;});return;}
    if(pager&&!pager.hidden)pager.hidden=true;
    if(nav.classList.contains('wf-nav-paged'))nav.classList.remove('wf-nav-paged');
    const nestedSources=new Set();
    if(directory)for(const entry of submenus)if(permittedSet.has(entry.parent)){
      for(const {source} of entry.actions)if(source!==entry.parent)nestedSources.add(source);
    }
    if(empty.hidden!==(permittedItems.length>0))empty.hidden=permittedItems.length>0;
    groups.forEach((group,i)=>{
      const available=availableGroups.get(group)||[];
      const denied=!available.length;
      const standalone=available.filter(item=>!nestedSources.has(item));
      if(directory){
        const heading=headings[i].querySelector('.wf-group-label'),name=sectionName(group);
        if(heading.textContent!==name)heading.textContent=name;
        const count=localNumber(available.length);
        if(groupCounts[i].textContent!==count)groupCounts[i].textContent=count;
        if(headings[i].title!==name)headings[i].title=name;
        const active=available.some(item=>item.classList.contains('active'));
        if(group.classList.contains('wf-current-group')!==active)group.classList.toggle('wf-current-group',active);
        const ids=standalone.map(item=>item.id).join(' ');
        if(headings[i].getAttribute('aria-controls')!==ids)headings[i].setAttribute('aria-controls',ids);
      }
      const hint=standalone.slice(0,2).map(item=>item.children[1]?.textContent.trim()).filter(Boolean).join(' · ');
      if(groupHints[i].textContent!==hint)groupHints[i].textContent=hint;
      if(group.hidden!==denied)group.hidden=denied;
      const open=group===expanded&&!rail;
      if(headings[i].getAttribute('aria-expanded')!==String(open))headings[i].setAttribute('aria-expanded',String(open));
      if(group.hasAttribute('data-wf-group-open')!==!!open)group.toggleAttribute('data-wf-group-open',!!open);
      for(const item of allGroups.get(group)||[]){const hidden=!open||!standalone.includes(item);if(item.hidden!==hidden)item.hidden=hidden;}
    });
    submenus.forEach(({parent,row,expander})=>{if(row.hidden!==parent.hidden)row.hidden=parent.hidden;if(expander.hidden)expander.hidden=false;});
  }
  new ResizeObserver(scheduleLayout).observe(nav);
  new MutationObserver(()=>{if(layoutRootState()!==lastLayoutRoot)scheduleLayout();}).observe(root,{attributes:true,attributeFilter:['class','lang']});
  new MutationObserver(scheduleLayout).observe(nav,{subtree:true,attributes:true,attributeFilter:['data-wf-access-hidden','data-wf-permission','data-wf-nav-unavailable','data-page','onclick']});
  window.addEventListener?.('wf-account-access-change',scheduleLayout);
  window.visualViewport?.addEventListener('resize',resizeDrawer);
  window.addEventListener('resize',resizeDrawer,{passive:true});
  let lastDestination;
  function followDestination(){
    const destination=document.querySelector('.page.active')?.id||'';
    if(destination===lastDestination)return;
    if(accounting)selection++;
    lastDestination=destination;
    if(accounting){
      expanded=null;expandedSubmenu=null;
      nav.removeAttribute('data-wf-directory-selection');
      layout();return;
    }
    const route=destination.replace(/^page-/,'');
    const selected=items.find(item=>item.classList.contains('active')&&permitted(item))||items.find(item=>destinationFor(item)===route&&permitted(item));
    expandedSubmenu=submenus.find(entry=>entry.actions.some(action=>action.source===selected))||null;
    expanded=(expandedSubmenu?.parent||selected)?.closest('.wf-nav-group')||expanded;
    layout();
  }
  const previousShowPage=window.showPage;
  if(typeof previousShowPage==='function')window.showPage=function(...args){
    const result=previousShowPage.apply(this,args);followDestination();return result;
  };
  const destinationObserver=new MutationObserver(followDestination);
  document.querySelectorAll('.page').forEach(page=>destinationObserver.observe(page,{attributes:true,attributeFilter:['class']}));
  followDestination();

  const dialog=document.getElementById('wfSearchDialog');
  const toggle=document.getElementById('wfSidebarSearchToggle');
  const results=document.getElementById('wfSearchResults');
  const sectionFilter=directory?document.createElement('select'):null;
  let filterSignature='';
  if(sectionFilter){
    sectionFilter.className='wf-search-scope';
    sectionFilter.setAttribute('aria-controls','wfSearchResults');
    sectionFilter.onchange=refreshQuery;
    results.before(sectionFilter);
  }
  function availableSections(allowed){
    if(!sectionFilter)return;
    const titles={ar:['كل الأقسام','تصفية حسب القسم'],en:['All sections','Filter by section'],tr:['Tüm bölümler','Bölüme göre filtrele'],fr:['Toutes les rubriques','Filtrer par rubrique'],ru:['Все разделы','Фильтр по разделу']};
    const [all,label]=titles[root.lang]||titles.en;
    const available=new Set([...allowed].filter(item=>!item.disabled).map(item=>item.closest('.wf-nav-group')?.dataset.wfSection));
    const options=[['',all],...[...directoryGroups].filter(([key])=>available.has(key)).map(([key,group])=>[key,sectionName(group)])];
    const signature=JSON.stringify(options);
    if(signature!==filterSignature){
      const previous=sectionFilter.value;
      sectionFilter.replaceChildren(...options.map(([value,title])=>{const option=document.createElement('option');option.value=value;option.textContent=title;return option;}));
      sectionFilter.value=available.has(previous)?previous:'';
      sectionFilter.setAttribute('aria-label',label);
      filterSignature=signature;
    }
    sectionFilter.hidden=options.length<=2;
  }
  const resultStatus=directory?document.createElement('output'):null;
  if(resultStatus){
    resultStatus.className='wf-visually-hidden';resultStatus.setAttribute('aria-live','polite');resultStatus.setAttribute('aria-atomic','true');
    results.after(resultStatus);
  }
  // The search field takes over the existing search button's footprint.
  // Results stay in the drawer, without a popup, overlay or extra header.
  const searchField=document.createElement('div');
  searchField.className='wf-search-inline';
  searchField.hidden=true;
  const clearSearch=document.createElement('button');
  clearSearch.type='button';
  clearSearch.className='wf-search-inline-clear';
  clearSearch.textContent='×';
  toggle.after(searchField);
  searchField.append(search,clearSearch);
  searchField.after(dialog);
  let scrollPosition=0;
  function translateClear(){
    const label={ar:'مسح البحث أو إغلاقه',en:'Clear or close search',tr:'Aramayı temizle veya kapat',fr:'Effacer ou fermer la recherche',ru:'Очистить или закрыть поиск'};
    clearSearch.setAttribute('aria-label',label[root.lang]||label.en);
    if(directory){
      const texts={ar:['ابحث عن صفحة أو أداة','التنقل في الشركة'],en:['Find a page or tool','Company navigation'],tr:['Sayfa veya araç ara','Şirket menüsü'],fr:['Chercher une page ou un outil','Navigation de l’entreprise'],ru:['Найти страницу или инструмент','Навигация компании']};
      const [prompt,directoryLabel]=texts[root.lang]||texts.en;
      toggle.querySelector('span').textContent=prompt;toggle.setAttribute('aria-label',prompt);toggle.title=prompt;
      search.placeholder=prompt;search.setAttribute('aria-label',prompt);
      nav.setAttribute('aria-label',directoryLabel);drawer.setAttribute('aria-label',directoryLabel);
    }
  }
  new MutationObserver(translateClear).observe(root,{attributes:true,attributeFilter:['lang']});
  translateClear();
  function terms(text){
    if(accounting&&window.WFGlobalSearch?.normalize)return window.WFGlobalSearch.normalize(text);
    return normalize(text).replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ـ/g,'');
  }
  const accountingAliases={
    companies:'عميل زبون شركة عملاء شركات زبائن customer müşteri client клиент',
    invoices:'فاتورة فاتوره فواتير مبيعات invoice fatura facture счёт',
    products:'منتج صنف أصناف مخزون موديل بضاعة سلعة product stock ürün produit товар',
    cashboxes:'قبض دفع صندوق خزينة دفعة صندوق نقدية cash deposit caisse kasa касса',
    finance:'حساب محاسبة ذمم تسديد تحصيل رصيد دين ديون balance accounting solde bakiye баланс',
    reports:'تقرير تقارير إحصاءات احصائيات report rapor rapport отчёт',
    settings:'اعدادات ضبط مظهر خطوط ألوان لغة settings ayarlar réglages настройки',
    exchange:'صرف دولار عملات عملة سعر currency döviz devise валюта',
    manufacturing:'انتاج تصنيع مصنع معمل ورشة production workshop fabrika atelier завод'
  };
  const searchIndex=new WeakMap();
  const resultButtons=new WeakMap();
  let renderedButtons=[];
  function matchingDestinations(value,category,allowed){
    const query=terms(value.trim());
    const termsUsed=query.split(/\s+/);
    const focusedWords=directory&&termsUsed.length>1?termsUsed.filter(word=>!['في','من','عن','الى','the','in','my','de','la','le','les','в'].includes(word)):termsUsed;
    const words=focusedWords.length?focusedWords:termsUsed;
    const payroll=directory&&window.WFBusinessApp==='accounting'?terms(window.WFBusinessHome?.payrollKeywords||''):'';
    const matches=[];
    for(const item of items){
      if(allowed&&!allowed.has(item))continue;
      const caption=item.children[1]?.textContent.trim()||item.getAttribute('aria-label')||item.textContent.trim();
      const key=ownKey(item)||'',group=item.closest('.wf-nav-group'),section=directory&&group?sectionName(group):'';
      let entry=searchIndex.get(item);
      if(!entry||entry.caption!==caption||entry.key!==key||entry.id!==item.id||entry.section!==section||entry.lang!==root.lang){
        const name=terms(caption);
        const keywords=directory?terms([name,section,aliases[key],aliases[item.id],accounting?accountingAliases[key]:null,key.replace(/[-_]/g,' ')].filter(Boolean).join(' ')):name;
        entry={item,caption,section,key,id:item.id,lang:root.lang,name,keywords};searchIndex.set(item,entry);
      }
      if(category&&category!==group?.dataset.wfSection)continue;
      const staff=key==='payroll'&&payroll;
      if(!words.every(word=>entry.keywords.includes(word)||staff&&staff.includes(word))||(!allowed&&!permitted(item)))continue;
      const direct=staff&&query.length>=3&&words.every(word=>staff.includes(word));
      const score=direct?6:entry.name===query?5:entry.name.startsWith(query)?4:entry.name.includes(query)?3:words.every(word=>entry.name.includes(word))?2:1;
      matches.push({entry,score});
    }
    return matches.sort((a,b)=>b.score-a.score);
  }
  function activateDestination(item){
    if(window.WFAccountAccess?.isRevalidating?.()||!permitted(toggle)||!permitted(item)||item.disabled||(directory&&!nav.contains(item)))return;
    closeSearch(false);expanded=item.closest('.wf-nav-group');layout();
    const parent=submenus.some(entry=>entry.parent===item);
    if(directory){if(parent)navigationActions.get(item)?.call(item);else item.click();}
    else {item.onclick?.call(item);if(parent)item.focus();}
  }
  // The same live directory drives the drawer and the Accounting search page.
  // Do not index hidden destinations or let an old match bypass authorization.
  const canSearchRecords=()=>accounting&&directory&&root.dataset.wfAccountState==='ready'&&
    !window.WFAccountAccess?.isRevalidating?.()&&window.WFAccountAccess?.can?.('search.view')&&
    window.WFAccountAccess.canRoute('global-search')&&permitted(toggle)&&window.WFGlobalSearch;
  let records;
  if(accounting&&directory){
    window.WFAccountingSearchPages=value=>{
      if(!canSearchRecords()||!terms(value))return [];
      return matchingDestinations(value).filter(({entry})=>entry.key!=='global-search'&&!entry.item.disabled)
        .map(({entry:{key,caption,section,item}})=>({key,caption,section,open(){
          if(canSearchRecords()&&window.getCurrentPage()==='global-search')activateDestination(item);
        }}));
    };
    records=document.createElement('button');
    records.type='button';records.id='wfSearchInRecords';records.hidden=true;
    results.before(records);
    records.onclick=()=>{
      const phrase=search.value.trim();
      if(dialog.hidden||!phrase||!canSearchRecords()||records.hidden)return;
      closeSearch(false);
      window.WFGlobalSearch.open(phrase);
    };
  }
  function renderResults(){
    if(window.WFAccountAccess?.isRevalidating?.()){closeSearch(false);return;}
    // Reuse a single, current permission snapshot for this render only.
    // Activation always rechecks the live destination.
    const allowed=sectionFilter?new Set(items.filter(permitted)):null;
    availableSections(allowed);
    const matches=matchingDestinations(search.value,sectionFilter?.value,allowed);
    if(records){
      records.hidden=!search.value.trim()||!!sectionFilter?.value||!canSearchRecords();
      const recordLabel=({ar:'ابحث في السجلات أيضًا',en:'Also search records',tr:'Kayıtlarda da ara',fr:'Chercher aussi dans les données',ru:'Искать и в записях'})[root.lang]||'Also search records';
      if(records.textContent!==recordLabel)records.textContent=recordLabel;
    }
    const rendered=[];
    for(const {entry:{item,caption,section}} of matches){
      const signature=JSON.stringify([caption,section,item.children[0]?.innerHTML,item.children[0]?.getAttribute('src')]);
      let cached=resultButtons.get(item);
      if(!cached||cached.signature!==signature){
        const result=document.createElement('button');
        const icon=document.createElement('span');
        icon.className='wf-result-icon';
        icon.setAttribute('aria-hidden','true');
        if(directory&&item.children[0]?.tagName==='IMG')icon.append(item.children[0].cloneNode(true));
        else icon.innerHTML=item.children[0]?.innerHTML||'';
        result.type='button';result.append(icon,document.createTextNode(caption));
        if(directory){
          const context=document.createElement('small');context.className='wf-result-section';context.textContent=section;
          result.append(context);result.setAttribute('aria-label',caption+' · '+section);
        }
        result.onclick=()=>activateDestination(item);
        cached={signature,result};resultButtons.set(item,cached);
      }
      const {result}=cached;
      if(directory&&result.disabled!==item.disabled)result.disabled=item.disabled;
      copyAccess(item,result);
      rendered.push(result);
    }
    if(rendered.length!==renderedButtons.length||rendered.some((button,index)=>button!==renderedButtons[index])){
      results.replaceChildren(...rendered);
      renderedButtons=rendered;
    }
    if(!matches.length&&results.textContent!==empty.textContent)results.textContent=empty.textContent;
    if(resultStatus){
      const label={ar:'النتائج',en:'Results',tr:'Sonuçlar',fr:'Résultats',ru:'Результаты'}[root.lang]||'Results';
      const notice=matches.length?label+' '+localNumber(matches.length):empty.textContent;
      if(resultStatus.textContent!==notice)resultStatus.textContent=notice;
    }
  }
  function closeSearch(focus=true){
    if(dialog.hidden)return;
    dialog.hidden=true;
    searchField.hidden=true;
    drawer.classList.remove('wf-searching');
    toggle.setAttribute('aria-expanded','false');
    search.value='';
    if(sectionFilter){sectionFilter.replaceChildren();filterSignature='';}
    results.replaceChildren();renderedButtons=[];
    if(resultStatus)resultStatus.textContent='';
    nav.scrollTop=scrollPosition;
    if(focus)toggle.focus({preventScroll:true});
  }
  function resetDirectory(){
    directoryMove?.cancel();directoryMove=null;
    closeSearch(false);
    search.value='';
    results.replaceChildren();renderedButtons=[];
    selection++;
    expanded=null;
    expandedSubmenu=null;
    nav.removeAttribute('data-wf-directory-selection');
    nav.scrollTop=0;
    drawer.scrollTop=0;
    layout();
  }
  drawer.addEventListener('wf-sidebar-dismiss',resetDirectory);
  // Back, swipe and the backdrop do not use the close button. Observe the
  // transition as well as the final state because a same-frame reopen can
  // otherwise leave the old accordion or search visible.
  if(accounting)new MutationObserver(changes=>{
    if(!(expanded||expandedSubmenu||!dialog.hidden))return;
    if(drawer.inert){resetDirectory();return;}
    if(!compactSidebar?.matches)return;
    let isOpen=drawer.classList.contains('open');
    for(let i=changes.length-1;i>=0;i--){
      if(changes[i].attributeName!=='class')continue;
      const wasOpen=(changes[i].oldValue||'').split(/\s+/).includes('open');
      if(wasOpen&&!isOpen){resetDirectory();return;}
      isOpen=wasOpen;
    }
  }).observe(drawer,{attributes:true,attributeOldValue:true,attributeFilter:['inert','class']});
  toggle.onclick=()=>{
    if(!permitted(toggle)||window.WFAccountAccess?.isRevalidating?.())return;
    if(!dialog.hidden){closeSearch();return;}
    if(isRail())window.wfToggleDesktopSidebar();
    scrollPosition=nav.scrollTop;
    search.value='';
    refreshQuery();
    searchField.hidden=false;
    dialog.hidden=false;
    drawer.classList.add('wf-searching');
    toggle.setAttribute('aria-expanded','true');
    search.focus();
  };
  clearSearch.onclick=()=>{
    if(search.value.trim()){
      search.value='';
      refreshQuery();
      search.focus();
    }else closeSearch();
  };
  dialog.querySelector('[data-dialog-close]').onclick=()=>closeSearch();
  drawer.addEventListener('keydown',event=>{
    if(!dialog.hidden&&event.key==='Escape'){event.preventDefault();event.stopPropagation();closeSearch();}
  });
  new MutationObserver(()=>{if(!dialog.hidden&&(drawer.inert||drawer.classList.contains('wf-icon-rail')))closeSearch(false);}).observe(drawer,{attributes:true,attributeFilter:['inert','class']});
  if(directory){
    let queued=false;
    const queueDirectory=()=>{
      if(queued)return;
      queued=true;
      queueMicrotask(()=>{
        queued=false;items=placeDestinations();layout();
        if(!dialog.hidden){if(permitted(toggle))renderResults();else closeSearch(false);}
      });
    };
    new MutationObserver(changes=>{
      if(changes.some(change=>change.type==='attributes'?change.target.matches('.nav-item'):
        [...change.addedNodes,...change.removedNodes].some(node=>node.nodeType===1&&(node.matches('.nav-item')||node.querySelector('.nav-item')))))queueDirectory();
    }).observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','data-wf-nav-unavailable','data-wf-access-hidden']});
    new MutationObserver(queueDirectory).observe(root,{attributes:true,attributeFilter:['lang']});
  }
  function refreshQuery(){
    // Short windows scroll the whole search surface, taller ones only the results.
    if(accounting){
      dialog.scrollTop=0;
      results.scrollTop=0;
    }
    renderResults();
  }
  search.oninput=refreshQuery;
  window.addEventListener?.('wf-account-access-change',()=>{if(window.WFAccountAccess?.isRevalidating?.()||!permitted(toggle))closeSearch(false);else if(!dialog.hidden)renderResults();});
  search.onkeydown=e=>{
    if(e.isComposing||!['Enter','ArrowDown'].includes(e.key))return;
    const first=results.querySelector(directory?'button:not(:disabled)':'button')||
      (records&&!records.hidden?records:null);
    if(!first)return;
    e.preventDefault();
    if(e.key==='Enter')first.click();
    else first.focus();
  };
  results.addEventListener('keydown',event=>{
    const current=event.target.closest('button');
    if(!current)return;
    if(event.key==='Home'||event.key==='End'){
      const enabled=renderedButtons.filter(button=>!button.disabled);
      event.preventDefault();(event.key==='Home'?enabled[0]:enabled[enabled.length-1])?.focus();return;
    }
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    const step=event.key==='ArrowDown'?'nextElementSibling':'previousElementSibling';
    let next=current[step];
    while(next?.disabled)next=next[step];
    if(!next&&event.key==='ArrowUp')next=search;
    if(next){event.preventDefault();next.focus();}
  });
  document.getElementById('wfDevCredit').onclick=()=>document.getElementById('wfDevDialog').showModal();
  document.querySelectorAll('.wf-nav-dialog').forEach(modal=>{
    modal.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();modal.close();}});
    modal.querySelector('[data-dialog-close]').onclick=()=>modal.close();
    modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}};
  });
})();


/* WF dashboard six-link command deck, page identity and context-aware Home. */
(() => {
  const dashboard=document.getElementById('page-dashboard');
  const sales=dashboard?.querySelector('.wf-dash-sales');
  const metrics=dashboard?.querySelector('.stats-grid');
  const root=document.documentElement;
  if(sales&&metrics){
    const total=sales.querySelector(':scope > div:not(.stats-grid)');
    const symbol=sales.querySelector(':scope > .stat-icon');
    if(total&&symbol){
      const header=document.createElement('div');
      header.className='wf-sales-summary';
      header.append(symbol,total);
      sales.prepend(header);
    }
    sales.append(metrics);
    sales.classList.add('wf-sales-command-card');
    metrics.classList.add('wf-sales-six-actions');
    const icons={
      'select-client-type':'<circle cx="9" cy="8" r="4"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M20 8v8m-4-4h8"/>',
      'add-product':'<path d="m12 2 9 5-9 5-9-5 9-5ZM3 7v10l9 5 9-5V7M12 12v10M18 11v6m-3-3h6"/>',
      'select-invoice-type':'<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM13 2v7h7M12 13v6m-3-3h6"/>'
    };
    const actions=[
      {page:'select-client-type',label:{ar:'إضافة عميل',tr:'Müşteri ekle',en:'Add client',fr:'Ajouter client',ru:'Добавить клиента'}},
      {page:'add-product',label:{ar:'إضافة منتج',tr:'Ürün ekle',en:'Add product',fr:'Ajouter produit',ru:'Добавить товар'}},
      {page:'select-invoice-type',label:{ar:'إنشاء فاتورة',tr:'Fatura oluştur',en:'Create invoice',fr:'Créer facture',ru:'Создать счёт'}}
    ];
    for(const action of actions){
      const button=document.createElement('button');
      button.type='button';button.className='stat-card wf-sales-action';
      button.dataset.page=action.page;
      const icon=document.createElement('span');icon.className='stat-icon wf-sales-action-icon';icon.setAttribute('aria-hidden','true');
      icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[action.page]+'</svg>';
      const label=document.createElement('span');label.className='wf-sales-action-label';
      button.append(icon,label);
      button.addEventListener('click',()=>{if(!window.WFAccountAccess||window.WFAccountAccess.canRoute(action.page))window.showPage(action.page);});
      action.button=button;action.text=label;
      metrics.append(button);
    }
    const translateActions=()=>{
      const lang=root.lang||'ar';
      for(const action of actions){
        const label=action.label[lang]||action.label.en;
        action.text.textContent=label;action.button.title=label;action.button.setAttribute('aria-label',label);
      }
    };
    translateActions();
    new MutationObserver(translateActions).observe(root,{attributes:true,attributeFilter:['lang']});
  }

  const main=document.getElementById('mainContent');
  const wordmark=document.querySelector('.navbar .wf-nav-wordmark');
  const position=document.createElement('span');
  position.className='wf-page-position';
  position.setAttribute('aria-live','polite');
  function updatePosition(){
    if(!main)return;
    const pages=[...main.querySelectorAll('.page[id^="page-"]')];
    const active=pages.find(page=>page.classList.contains('active'));
    if(!active)return;
    // A DOM page number is not workflow progress. Internal pages already have
    // their own title, so keep the dashboard badge out of their headers.
    if(active!==dashboard){position.remove();return;}
    const number=pages.indexOf(active)+1;
    const lang=root.lang||'ar';
    const link=[...document.querySelectorAll('#sidebar .nav-item')].find(button=>button.getAttribute('onclick')?.includes("'"+active.id.slice(5)+"'"));
    const local=link?.querySelector('[data-i18n],[data-wf-ui]')?.textContent?.trim();
    const heading=active.querySelector('.sct-sticky-title,.co-toolbar-title,.page-toolbar-title');
    const headingText=heading?.querySelector('h1,h2')?.textContent?.trim() ||
      [...(heading?.childNodes||[])].filter(node=>node!==position).map(node=>node.textContent||'').join(' ').trim();
    const title=local || headingText ||
      ({dashboard:{ar:'الرئيسية',en:'Home',tr:'Ana sayfa',fr:'Accueil',ru:'Главная'},cashboxes:{ar:'صناديق العملات',en:'Currency boxes',tr:'Para kasaları',fr:'Caisses',ru:'Кассы'}}[active.id.slice(5)]?.[lang]) || active.id.slice(5).replaceAll('-',' ');
    const format=new Intl.NumberFormat(({ar:'ar-SY',tr:'tr-TR',fr:'fr-FR',ru:'ru-RU'}[lang]||'en-US'),{numberingSystem:'latn',useGrouping:false});
    const pageLabel=root.dataset.markApp==='accounting'?({ar:'الرئيسية',en:'Home',tr:'Ana sayfa',fr:'Accueil',ru:'Главная'}[lang]||title):title+' · '+format.format(number)+' / '+format.format(pages.length);
    if(position.textContent!==pageLabel)position.textContent=pageLabel;
    position.title=position.textContent;
    if(active===dashboard&&wordmark){
      wordmark.append(position);
    }else if(heading){
      heading.append(position);
    }else{
      active.prepend(position);
    }
  }

  const home=document.getElementById('bnav-2');
  const homeIcon=home?.querySelector('.bnav-icon');
  const homeGraphic=homeIcon?.innerHTML||'🏠';
  const topIcon=document.getElementById('bnavCircleIcon');
  const arrow='<svg data-wf-home-up="true" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>';
  const scrollAmount=()=>{
    const active=main?.querySelector('.page.active');
    return Math.max(0,window.scrollY||0,document.scrollingElement?.scrollTop||0,main?.scrollTop||0,active?.scrollTop||0);
  };
  function syncHome(){
    // The existing center button belongs to the active settings editor while
    // its dock is mounted there. Scrolling must not replace Save with Home.
    if(home?.closest?.('.wf-settings-dock'))return;
    // The bottom HOME button itself changes, across every screen, not just Dashboard.
    const scrolled=scrollAmount()>90;
    if(homeIcon){
      const arrowShowing=!!homeIcon.querySelector('[data-wf-home-up]');
      if(scrolled&&!arrowShowing)homeIcon.innerHTML=arrow;
      else if(!scrolled&&arrowShowing)homeIcon.innerHTML=homeGraphic;
    }
    // The raised bottom-nav circle follows the selected tab. Only change its
    // symbol when it is directly over Home, never overwrite another tab's icon.
    if(home?.classList.contains('bnav-active')&&topIcon){
      const arrowShowing=!!topIcon.querySelector('[data-wf-home-up]');
      if(scrolled&&!arrowShowing)topIcon.innerHTML=arrow;
      else if(!scrolled&&arrowShowing)topIcon.innerHTML=homeGraphic;
    }
    if(home){
      const label=scrolled?
        ({ar:'الصعود للأعلى',en:'Scroll to top',tr:'Yukarı çık',fr:'Retour en haut',ru:'Наверх'}[root.lang]||'Scroll to top'):
        ({ar:'الرئيسية',en:'Home',tr:'Ana sayfa',fr:'Accueil',ru:'Главная'}[root.lang]||'Home');
      if(home.getAttribute('aria-label')!==label)home.setAttribute('aria-label',label);
      if(home.title!==label)home.title=label;
      if(home.classList.contains('wf-home-up')!==scrolled)home.classList.toggle('wf-home-up',scrolled);
    }
    if(root.classList.contains('wf-home-scroll-top')!==scrolled)root.classList.toggle('wf-home-scroll-top',scrolled);
  }
  let homeQueued=false;
  function scheduleHome(){if(homeQueued)return;homeQueued=true;requestAnimationFrame(()=>{homeQueued=false;syncHome();});}
  home?.addEventListener('click',event=>{
    if(scrollAmount()<=90)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const behavior=matchMedia('(prefers-reduced-motion:reduce)').matches||root.dataset.wfMotion==='reduced'?'instant':'smooth';
    window.scrollTo({top:0,behavior});
    if(main?.scrollTop)main.scrollTo({top:0,behavior});
    const active=main?.querySelector('.page.active');
    if(active?.scrollTop)active.scrollTo({top:0,behavior});
  },true);
  // The standalone accounting dock owns its own scroll button. The shell
  // keeps bottomNav inert for compatibility and must not sample it on scroll.
  const legacyHome=!(window.WFWorkspaceUI&&root.dataset.markApp==='accounting');
  if(legacyHome){
    document.addEventListener('scroll',scheduleHome,true);
    window.addEventListener('scroll',scheduleHome,{passive:true});
    window.addEventListener('resize',scheduleHome,{passive:true});
  }
  new MutationObserver(()=>{updatePosition();if(legacyHome)scheduleHome()}).observe(root,{attributes:true,attributeFilter:['lang']});
  const before=window.showPage;
  if(typeof before==='function')window.showPage=function(...args){
    const ret=before.apply(this,args);updatePosition();
    if(legacyHome)scheduleHome();
    return ret;
  };
  updatePosition();if(legacyHome)scheduleHome();

})();

/* Sync the mobile browser's native toolbar color with WOW light/dark surfaces.
   Browser/OS decides whether it controls both system bars or only the top one. */
(() => {
 const root=document.documentElement;
 let meta=document.querySelector('meta[name="theme-color"]');
 if(!meta){
   meta=document.createElement('meta');meta.name='theme-color';
   document.head.append(meta);
 }
 const sync=()=>{
   const dark=root.getAttribute('data-theme')==='dark';
   const branded=['accounting','showroom'].includes(root.dataset.markApp);
   const fill=branded&&getComputedStyle(root).getPropertyValue('--mk-fill').trim();
   const color=dark?'#112532':fill||'#153847';
   meta.setAttribute('content',color);
   root.style.setProperty('--wf-mobile-chrome',color);
 };
 sync();
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme','data-mk-tone']});
})();
