/* Same-origin Flutter guest. The Mark host supplies only a live access token. */
(() => {
  'use strict';
  if(window.WFBusinessApp||window.WFMarkChatApp||window.WFAndroidEdition?.management)return;
  const root=window, config=root.WOW_CLOUD_CONFIG;
  if(config?.smartStudioEnabled!==true||!root.WFOperations) return;
  const title={ar:'استوديو مارك',en:'Mark Studio',tr:'Mark Stüdyo',fr:'Studio Mark',ru:'Студия Mark'};
  const noAccess={ar:'يفتح استوديو مارك بحساب شركة لديه صلاحية التصميم.',en:'Mark Studio requires a company account with design access.'};
  const permitted=()=>root.WFAccountAccess?.can('manufacturing.view')&&root.WFAccountAccess?.can('assistant.view')&&
    root.WFCloud?.getSnapshot?.()?.authenticated===true;
  let frame=null;
  const entry=root.WFOperations.register({id:'smart-studio',title,parent:'cad',onEnter:refresh,onLanguage:refresh});
  function active(){return entry.page.classList.contains('active')&&permitted();}
  function refresh(){
    if(!active()){
      frame?.remove();frame=null;
      entry.body.textContent=entry.page.classList.contains('active')?(noAccess[document.documentElement.lang]||noAccess.en):'';
    }else if(!frame){
      frame=document.createElement('iframe');
      frame.src=new URL('../../smart-studio-flutter/',document.currentScript?.src||new URL('modules/cad/smart-studio-entry.js',document.baseURI)).href;
      frame.allow='camera; xr-spatial-tracking; fullscreen';frame.allowFullscreen=true;
      frame.style.cssText='width:100%;display:block;height:calc(100dvh - 78px);min-height:22rem;border:0;border-radius:18px;background:var(--card)';
      frame.referrerPolicy='same-origin';
      entry.body.replaceChildren(frame);
    }
    if(frame)frame.title=title[document.documentElement.lang]||title.en;
    if(button)button.hidden=!permitted();
  }
  const button=document.createElement('button');button.type='button';button.className='nav-item';
  button.dataset.page='smart-studio';
  const glyph=document.createElement('span');glyph.className='nav-icon';glyph.setAttribute('aria-hidden','true');
  const caption=document.createElement('span');
  glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zm0 9 8-4.5m-8 4.5L4 7.5m8 4.5v9"/></svg>';
  button.append(glyph,caption);
  button.addEventListener('click',()=>{if(permitted())root.WFOperations.open('smart-studio');});
  document.querySelector('#wf-nav-main [data-wf-section="production"]')?.append(button);
  function translate(){caption.textContent=title[document.documentElement.lang]||title.en;refresh();}
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  new MutationObserver(refresh).observe(entry.page,{attributes:true,attributeFilter:['class']});
  for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(event,refresh);
  root.addEventListener('message',async event=>{
    const source=frame?.contentWindow;
    if(!active()||event.origin!==location.origin||!source||event.source!==source||
       typeof event.data!=='string'||event.data.length>160)return;
    let request;
    try{request=JSON.parse(event.data);}catch{return;}
    if(request.type!=='mark.smart.session.request'||typeof request.request!=='string'||!/^[0-9a-f]{1,8}$/.test(request.request))return;
    let current;
    try{current=await root.WFCloud.realtimeCredentials('smart-studio');}catch{}
    if(!active()||source!==frame?.contentWindow)return;
    source.postMessage(JSON.stringify({
      type:'mark.smart.session',request:request.request,token:current?.accessToken||null,
      key:current?.publishableKey,userId:current?.userId,workspaceId:current?.workspaceId
    }),location.origin);
  });
  translate();
})();
