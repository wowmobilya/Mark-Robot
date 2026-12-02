/* Reuse the company settings slot on the dashboard and in employee section headers. */
(function(){
 const root=document.documentElement,nav=document.querySelector('.navbar');if(!nav)return;
 nav.querySelector('.wf-topbar-title')?.remove();
 const settings={ar:'الإعدادات',en:'Settings',tr:'Ayarlar',fr:'Paramètres',ru:'Настройки'};
 const home=document.getElementById('headerSettingsBtn'),main=document.getElementById('mainContent');
 if(!home||!main)return;
 const trigger=document.createElement('button'),caption=document.createElement('span');
 trigger.type='button';trigger.id='wfPersonalDeviceSettings';trigger.className='btn btn-s btn-sm wf-employee-settings';
 const icon=window.WFDeviceUI?.icon('settings');if(icon){icon.setAttribute('width','18');icon.setAttribute('height','18');trigger.append(icon);}
 trigger.append(caption);
 function mode(){
  const access=window.WFAccountAccess;
  if(access?.can('settings.view'))return 'company';
  return access?.can('@personal:device')?'device':'';
 }
 trigger.addEventListener('click',()=>{
  const action=mode();if(action==='company')window.openSettingsPage();
  else if(action==='device')window.WFLocationShare.openDeviceSettings(trigger);
 });
 let current=null,queued=false;
 const pageChanges=new MutationObserver(schedule),pageLayout=new MutationObserver(schedule);
 const registered=new WeakSet();
 function register(){
  for(const page of main.querySelectorAll(':scope > .page'))if(!registered.has(page)){
    registered.add(page);pageChanges.observe(page,{attributes:true,attributeFilter:['class']});
  }
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(sync);}}
 function sync(){
  queued=false;const lang=root.lang||'ar',action=mode();
  const label=action==='device'?window.WFLocationShare.deviceLabel(lang):settings[lang]||settings.en;
  home.setAttribute('aria-label',label);home.title=label;
  if(action==='device')home.setAttribute('aria-haspopup','dialog');else home.removeAttribute('aria-haspopup');
  const account=window.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount;
  const page=main.querySelector(':scope > .page.active');
  if(page!==current){
    current=page;pageLayout.disconnect();if(page)pageLayout.observe(page,{childList:true});
  }
  if(!page||page.id==='page-dashboard'||page.id==='page-settings'||!action||account?.role==='owner'||account?.status!=='active'||root.dataset.wfAccountState!=='ready'||root.hasAttribute('data-wf-chat-app')){trigger.remove();return;}
  if(caption.textContent!==label)caption.textContent=label;
  trigger.title=label;trigger.setAttribute('aria-label',label);
  if(action==='device')trigger.setAttribute('aria-haspopup','dialog');else trigger.removeAttribute('aria-haspopup');
  const row=page.querySelector('.wf-heading-row,.co-toolbar-row,.page-toolbar-row,.sct-sticky-header');
  if(row){
   let actions=row.querySelector(':scope > .wf-heading-actions');
   if(!actions){actions=document.createElement('div');actions.className='wf-heading-actions';row.append(actions);}
   if(trigger.parentNode!==actions)actions.append(trigger);
  }else if(!page.contains(trigger)){page.prepend(trigger);}
 }
 register();new MutationObserver(()=>{register();schedule();}).observe(main,{childList:true});
 new MutationObserver(schedule).observe(home,{attributes:true,attributeFilter:['data-wf-personal-device']});
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
 window.addEventListener('wf-account-access-change',schedule);window.addEventListener('wf-cloud-session-change',schedule);
 sync();
})();
