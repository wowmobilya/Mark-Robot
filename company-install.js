(() => {
  'use strict';
  const url=new URL(location.href),inInvitation=url.pathname.endsWith('/platform/')||url.pathname.endsWith('/platform/index.html');
  if(window.WFMarkChatApp||window.WFBusinessApp)return;
  const p=url.searchParams,uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  if(inInvitation?!p.has('setup'):!p.getAll('wf-cloud').includes('employee'))return;
  const workspace=p.get(inInvitation?'setup':'workspace');
  const unique=['setup','wf-cloud','workspace','wf-accounts','join','reviewJoin'].every(key=>p.getAll(key).length<=1);
  // The platform also supports a manually entered setup code, so an empty fragment is valid.
  const route=inInvitation
    ?p.size===1&&(!url.hash||/^#invite=[a-f0-9]{64}$/.test(url.hash))
    :!p.has('setup')&&(!p.has('join')||p.get('join')==='1'&&!p.has('reviewJoin'))&&
      (!p.has('reviewJoin')||uuid.test(p.get('reviewJoin')))&&(!p.has('wf-accounts')||p.get('wf-accounts')==='cloud');
  if(!unique||!uuid.test(workspace)||!route){
    // The shell may still carry its stock manifest when opened through a malformed company link.
    document.querySelector('link[rel~="manifest"]')?.remove();
    return;
  }
  const entry=new URL('/',url.origin);
  entry.searchParams.set('wf-cloud','employee');entry.searchParams.set('workspace',workspace);
  const manifest=new URL(window.WOW_CLOUD_CONFIG.endpoint+'/company.webmanifest');
  manifest.searchParams.set('site',url.origin);manifest.searchParams.set('workspace',workspace);
  const previous=document.querySelector('link[rel~="manifest"]'),link=document.createElement('link');
  link.rel='manifest';link.crossOrigin='anonymous';link.href=manifest.href;
  if(previous)previous.replaceWith(link);else document.head.append(link);
  const icon=document.querySelector('link[rel~="apple-touch-icon"]'),title=document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if(icon)icon.href=new URL('/apple-touch-icon.png',url.origin).href;
  function updateLanguage(){
    const lang=document.documentElement.lang.toLowerCase().split('-')[0];
    const locale=['ar','en','tr','fr','ru'].includes(lang)?lang:'en';
    if(manifest.searchParams.get('lang')!==locale){manifest.searchParams.set('lang',locale);link.href=manifest.href;}
    const name=locale==='ar'?'مارك ربوت':'Mark Robot';
    if(title)title.content=name;
    const application=document.querySelector('meta[name="application-name"]');if(application)application.content=name;
  }
  updateLanguage();
  new MutationObserver(updateLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.WFCompanyInstall=Object.freeze({get manifest(){return manifest.href;},entry:entry.href});
})();
