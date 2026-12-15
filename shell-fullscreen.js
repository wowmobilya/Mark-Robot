/* Shared display setting. Page-specific CAD, chat media and Designer viewers retain their own scopes. */
(()=>{
  'use strict';
  const root=document.documentElement,entry=document.getElementById('wfSidebarReleaseNotes');
  if(!entry||document.getElementById('wfShellFullscreen'))return;
  const words={
    ar:['ملء شاشة التطبيق','إنهاء ملء الشاشة','توسيع مساحة الصفحة','استعادة مساحة الصفحة','تم توسيع الصفحة داخل المتصفح.'],
    en:['Full-screen app','Exit full screen','Expand page','Restore page width','Page expanded within the browser.'],
    tr:['Tam ekran uygulama','Tam ekrandan çık','Sayfayı genişlet','Sayfa genişliğini geri yükle','Sayfa tarayıcı içinde genişletildi.'],
    fr:['Application en plein écran','Quitter le plein écran','Agrandir la page','Rétablir la largeur','Page agrandie dans le navigateur.'],
    ru:['Приложение на весь экран','Выйти из полного экрана','Расширить страницу','Вернуть ширину страницы','Страница расширена в окне браузера.']
  };
  const button=document.createElement('button'),caption=document.createElement('span'),icon=document.createElement('span');
  button.id='wfShellFullscreen';button.type='button';button.className='nav-item';
  icon.className='nav-icon';icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path/></svg>';
  button.append(icon,caption);entry.after(button);
  const message=document.createElement('span');message.className='wf-shell-view-status';message.setAttribute('role','status');
  document.body.append(message);
  const enter=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const current=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const nativeAvailable=()=>Boolean(enter&&exit&&(document.fullscreenEnabled??document.webkitFullscreenEnabled??true));
  const copy=()=>words[(root.lang||'ar').split('-')[0]]||words.en;
  let expanded=false,pending=false;
  function sync(){
    const native=current()===root,active=expanded||native;
    const label=copy()[native?1:expanded?3:nativeAvailable()?0:2];
    caption.textContent=label;button.title=label;button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(active));
    icon.querySelector('path').setAttribute('d',active?'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5':'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6');
    root.toggleAttribute('data-wf-shell-expanded',expanded);
  }
  function useExpanded(){
    expanded=true;message.textContent=copy()[4];sync();
  }
  function restoreWidth(){
    expanded=false;message.textContent='';sync();
  }
  button.addEventListener('click',async()=>{
    if(pending||current()&&current()!==root)return;
    const drawer=button.closest('#sidebar');
    const wasOpen=drawer?.classList.contains('open');
    pending=true;
    try{
      if(expanded)restoreWidth();
      else if(current()===root){try{await exit.call(document);}catch{/* The platform may already be leaving fullscreen. */}}
      else if(nativeAvailable()){
        try{
          if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
          else await enter.call(root);
        }catch{useExpanded();}
      }else useExpanded();
    }finally{
      pending=false;sync();
      if(wasOpen){
        window.closeSidebar?.();
        const opener=[...document.querySelectorAll('#desktopSidebarToggle,.page.active .wf-section-menu')].find(el=>el.getClientRects().length);
        opener?.focus({preventScroll:true});
      }
    }
  });
  document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&expanded&&!event.defaultPrevented&&!document.querySelector('dialog[open],.modal-ov.open,#sidebar.open')){
      restoreWidth();event.preventDefault();
    }
  });
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['lang']});
  sync();
})();

/* Only native builds that can present the three-way exit dialog expose this entry. */
(()=>{
  'use strict';
  if(window!==window.top||!['accounting','showroom'].includes(window.WFBusinessApp)||
      !navigator.userAgent.includes('BusinessLeave/1'))return;
  const anchor=document.getElementById('wfSidebarReleaseNotes');
  if(!anchor||document.getElementById('wfPhoneLeave'))return;
  const button=document.createElement('button'),icon=document.createElement('span'),caption=document.createElement('span');
  button.id='wfPhoneLeave';button.type='button';button.className='nav-item';
  button.setAttribute('aria-haspopup','dialog');
  icon.className='nav-icon';icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 8 10-5 10 5-10 5Z M2 12l10 5 10-5 M2 16l10 5 10-5"/></svg>';
  function label(){
    caption.textContent=({ar:'مغادرة التطبيق',tr:'Uygulamadan çık',fr:'Quitter l’application',ru:'Закрыть приложение'})[(document.documentElement.lang||'ar').split('-')[0]]||'Leave app';
  }
  let opening=false;
  button.addEventListener('click',async()=>{
    const api=window.flutter_inappwebview;
    if(opening||document.hidden||!api?.callHandler)return;
    opening=true;
    try{
      window.closeSidebar?.();
      await api.callHandler('businessLeave');
    }catch{window.toggleSidebar?.();}
    finally{opening=false;}
  });
  label();button.append(icon,caption);anchor.parentNode.append(button);
  new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
