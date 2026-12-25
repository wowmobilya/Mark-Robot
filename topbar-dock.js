/* Reuse the company settings slot on the dashboard and in employee section headers. */
(function(){
 const root=document.documentElement,nav=document.querySelector('.navbar');if(!nav)return;
 nav.querySelector('.wf-topbar-title')?.remove();
 const settings={ar:'الإعدادات',en:'Settings',tr:'Ayarlar',fr:'Paramètres',ru:'Настройки'};
 const home=document.getElementById('headerSettingsBtn'),main=document.getElementById('mainContent');
 if(!home||!main)return;
 const standalone=!!(window.WFBusinessApp||window.WFMarkChatApp||window.WFAndroidEdition?.management);
 const shortcut=document.getElementById('wfSidebarDeviceSettings');
 const permissions=document.getElementById('wfSidebarAppPermissions');
 if(permissions&&standalone&&!window.WFMarkChatApp){
  window.WFAppPermissions?.mount(permissions,{navigation:true,
   allowed:()=>window.WFAccountAccess?.can('@personal:device')===true});
 }
 const trigger=document.createElement('button'),caption=document.createElement('span');
 trigger.type='button';trigger.id='wfPersonalDeviceSettings';trigger.className='btn btn-s btn-sm wf-employee-settings';
 const icon=window.WFDeviceUI?.icon('settings');if(icon){icon.setAttribute('width','18');icon.setAttribute('height','18');trigger.append(icon);}
 trigger.append(caption);
 function mode(){
  const access=window.WFAccountAccess;
  if(access?.can('settings.view'))return 'company';
  return access?.can('@personal:device')?'device':'';
 }
 function showDeviceSettings(opener){
  if(mode()==='device'&&!root.hasAttribute('data-wf-chat-app'))window.WFLocationShare.openDeviceSettings(opener);
 }
 if(shortcut){
  const symbol=window.WFDeviceUI?.icon('settings');
  if(symbol)shortcut.firstElementChild.append(symbol);
  shortcut.addEventListener('click',()=>showDeviceSettings(shortcut));
 }
 trigger.addEventListener('click',()=>{
  const action=mode();if(action==='company')window.openSettingsPage();
  else showDeviceSettings(trigger);
 });
 let current=null,queued=false,settingsMenuBox=null,settingsBackBox=null;
 const pageChanges=new MutationObserver(schedule),pageLayout=new MutationObserver(schedule);
 const registered=new WeakSet();
 function register(){
  for(const page of main.querySelectorAll(':scope > .page'))if(!registered.has(page)){
    registered.add(page);pageChanges.observe(page,{attributes:true,attributeFilter:['class']});
  }
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(sync);}}
 function sync(){
  queued=false;
  if(window.WFAccountAccess?.isRevalidating?.())return;
  const lang=root.lang||'ar',action=mode();
  const label=action==='device'?window.WFLocationShare.deviceLabel(lang):settings[lang]||settings.en;
  home.setAttribute('aria-label',label);home.title=label;
  if(action==='device')home.setAttribute('aria-haspopup','dialog');else home.removeAttribute('aria-haspopup');
  if(shortcut){
   const available=action==='device'&&!root.hasAttribute('data-wf-chat-app');
   if(available){
    if(shortcut.lastElementChild.textContent!==label)shortcut.lastElementChild.textContent=label;
    shortcut.setAttribute('aria-label',label);shortcut.title=label;
   }
   if(shortcut.dataset.wfNavUnavailable!==String(!available))shortcut.dataset.wfNavUnavailable=String(!available);
  }
  if(permissions){
   const available=standalone&&!window.WFMarkChatApp&&!!window.WFAppPermissions&&
    window.WFAccountAccess?.can('@personal:device')===true;
   if(permissions.dataset.wfNavUnavailable!==String(!available))permissions.dataset.wfNavUnavailable=String(!available);
  }
  const account=window.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount;
  const page=main.querySelector(':scope > .page.active');
  if(page!==current){
    const motion=window.WFNavigationMotion;
    if(page?.id==='page-settings'){
      settingsMenuBox=motion?.glyphBox(page.querySelector('.wf-section-menu svg'));
      settingsBackBox=motion?.glyphBox(page.querySelector('.sct-back-btn svg'));
    }else if(current?.id==='page-settings' && page?.id==='page-dashboard'){
      motion?.handoffGlyph(nav.querySelector('#desktopSidebarToggle > svg'),settingsMenuBox);
      motion?.handoffGlyph(home.querySelector('.wf-ui-icon,svg'),settingsBackBox);
    }
    current=page;pageLayout.disconnect();if(page&&!standalone)pageLayout.observe(page,{childList:true});
  }
  // Standalone apps keep device preferences in their settings menu.
  if(standalone)return;
  const row=page&&!page.matches('#page-dashboard,#page-settings,#page-cad,#page-mark-designer')&&
    page.querySelector('.wf-heading-row,.co-toolbar-row,.page-toolbar-row,.sct-sticky-header');
  if(!row||!action||account?.role==='owner'||account?.status!=='active'||root.dataset.wfAccountState!=='ready'||root.hasAttribute('data-wf-chat-app')){trigger.remove();return;}
  if(caption.textContent!==label)caption.textContent=label;
  trigger.title=label;trigger.setAttribute('aria-label',label);
  if(action==='device')trigger.setAttribute('aria-haspopup','dialog');else trigger.removeAttribute('aria-haspopup');
  let actions=row.querySelector(':scope > .wf-heading-actions');
  if(!actions){actions=document.createElement('div');actions.className='wf-heading-actions';row.append(actions);}
  if(trigger.parentNode!==actions)actions.append(trigger);
 }
 register();new MutationObserver(()=>{register();schedule();}).observe(main,{childList:true});
 new MutationObserver(schedule).observe(home,{attributes:true,attributeFilter:['data-wf-personal-device']});
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
 window.addEventListener('wf-account-access-change',schedule);window.addEventListener('wf-cloud-session-change',schedule);
 sync();
})();
