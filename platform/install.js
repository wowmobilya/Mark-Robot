(() => {
  'use strict';
  const button=document.getElementById('installPlatform'),hint=document.getElementById('installHint');
  const invitation=new URL(location.href).searchParams.has('setup'),company=window.WFCompanyInstall;
  if(company){
    const release=document.querySelector('.platform-release'),brand=document.querySelector('.platform-brand img');
    const companyActions=button?.closest('.platform-app-actions');
    if(companyActions)companyActions.hidden=false;
    if(release)release.textContent='Mark Robot';
    if(brand)brand.src='../app-icon-192.png';
  }
  if(hint)hint.hidden=true;
  if(button&&company){
    button.hidden=true;
    if(window.WFInstallGuide&&(!invitation||company))window.WFInstallGuide.mount(button);
  }
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(event.data?.type==='wow-platform-open-owner-request'&&event.source?.scriptURL===new URL('./sw.js',location.href).href&&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(event.data.workspaceId))location.hash='company/'+event.data.workspaceId+'/activation';
    if(event.data?.type==='wow-platform-open-tilawa'&&event.source?.scriptURL===new URL('./sw.js',location.href).href)location.hash='tilawa/events';
    if(event.data?.type==='wow-platform-open-support'&&event.source?.scriptURL===new URL('./sw.js',location.href).href)location.hash='support';
  });
  if('serviceWorker' in navigator&&window.isSecureContext&&(!invitation||company)){
    const directory=company?'../':'./';
    navigator.serviceWorker.register(directory+'sw.js',{scope:directory,updateViaCache:'none'}).catch(()=>{});
  }
})();
