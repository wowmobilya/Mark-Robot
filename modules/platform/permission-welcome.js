/* Device setup belongs to the installation, never to the company or a user.
   Native Android shells own their own first-run sheet. A permission here does
   not sign anyone in, register a push endpoint, or grant an application role. */
(function(root){
  'use strict';
  const doc=root.document,html=doc.documentElement,nav=root.navigator;
  const device=root.WFDeviceUI?.device(nav);
  if(root.top!==root||!device||device==='desktop'||!root.isSecureContext||!root.WFAppPermissions?.openWelcome)return;
  const ua=nav.userAgent;
  if(/\b(?:WowPermissions|WowChatAndroid|MarkRobotAndroid|AndroidBusiness|WowManagementAndroid|WowFullAndroid)\//i.test(ua)||root.WowChatAccess)return;
  if(root.flutter_inappwebview||root.MarkDeviceFiles||/\b(?:wv|WowChatIOS|BusinessPermissions|MarkBusiness)\b/i.test(ua))return;
  const surface=root.WFMarkChatApp?'chat':root.WFBusinessApp||'mark';
  if(!['chat','accounting','showroom','mark'].includes(surface))return;
  const apple=device==='iphone'||device==='ipad';
  const installed=nav.standalone===true||root.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  root.WFPermissionWelcome=Object.freeze({ownsLogin:true});
  const installedKey='wow.permissions.intro.v1.'+surface;
  const key='wf-device-welcome-v1.'+surface+(apple&&installed?'.installed':'');
  const kinds=['notifications','camera'];
  if(surface==='chat')kinds.push('microphone');
  try{if(root.localStorage.getItem(key)==='1'||(installed&&root.localStorage.getItem(installedKey)))return;}catch{}
  const url=new URL(root.location.href);
  if(['setup','install','invite','join','call','push','notification'].some(k=>url.searchParams.has(k))||
      /(?:^#|[?&])(invite|join|call|push|notification)=/i.test(url.hash))return;
  const stop=new AbortController(),{signal}=stop;
  let view,started=false;
  function lockReady(){
    const login=doc.querySelector('#wfAccountLock:not([hidden]) #wfAccountLoginForm:not([hidden])');
    return !signal.aborted&&html.dataset.wfAccountState==='locked'&&login&&
      login.getAttribute('aria-busy')!=='true'&&!login.closest('[hidden]')&&
      !doc.querySelector('#wfAccountLock .wf-company-join-applicant[open]');
  }
  function finish(seen=false){
    if(signal.aborted)return;
    if(seen)try{root.localStorage.setItem(key,'1');if(installed)root.localStorage.setItem(installedKey,'1');}catch{}
    stop.abort();observer.disconnect();view?.dispose();view=null;
  }
  function notifications(){
    if((apple&&!installed)||/\b(?:WowChatIOS|MarkBusiness)\//i.test(ua)||
        typeof root.Notification?.requestPermission!=='function')return 'unsupported';
    return root.Notification.permission==='default'?'prompt':root.Notification.permission;
  }
  async function status(kind){
    if(kind==='notifications')return notifications();
    if(typeof nav.mediaDevices?.getUserMedia!=='function')return 'unsupported';
    try{
      const permission=await nav.permissions.query({name:kind});
      return permission.state;
    }catch{return 'unknown';}
  }
  async function request(kind){
    if(!kinds.includes(kind)||!lockReady()||doc.hidden||!doc.querySelector('#wfPermissionWelcome[open][data-welcome-active=true]'))return 'unknown';
    try{
      if(kind==='notifications'){
        if(notifications()!=='prompt')return notifications();
        const result=await root.Notification.requestPermission();
        return result==='default'?'prompt':result;
      }
      const stream=await nav.mediaDevices.getUserMedia({video:kind==='camera',audio:kind==='microphone'});
      // A pending system prompt can resolve after Skip, account change, or navigation.
      for(const track of stream.getTracks())track.stop();
      return 'granted';
    }catch(error){
      if(['NotAllowedError','SecurityError'].includes(error?.name))return 'denied';
      return error?.name==='NotFoundError'?'unsupported':'unknown';
    }
  }
  async function offer(){
    if(signal.aborted)return;
    if(html.dataset.wfAccountState==='ready'||started&&!lockReady()){finish();return;}
    if(started||!lockReady()||doc.hidden)return;
    started=true;
    observer.disconnect();
    const form=doc.getElementById('wfAccountLoginForm');
    observer.observe(html,{attributes:true,attributeFilter:['data-wf-account-state']});
    observer.observe(form,{attributes:true,attributeFilter:['hidden','aria-busy']});
    observer.observe(doc.getElementById('wfAccountLock'),{attributes:true,attributeFilter:['hidden']});
    const states={};
    let timer;
    try{
      await Promise.race([Promise.all(kinds.map(async kind=>{states[kind]=await status(kind);})),
        new Promise(resolve=>{timer=root.setTimeout(resolve,850);})]);
    }finally{root.clearTimeout(timer);}
    if(!lockReady()||doc.hidden||doc.querySelector('dialog[open]')||
        form.contains(doc.activeElement)&&doc.activeElement?.matches('input,button')||
        form.querySelector('input:not([type=hidden])')?.value){finish();return;}
    if(!kinds.some(k=>!states[k]||['prompt','unknown','denied'].includes(states[k]))){finish();return;}
    view=root.WFAppPermissions.openWelcome({kinds,states,request,done:()=>finish(true)});
  }
  const schedule=()=>{offer().catch(()=>finish());};
  const observer=new MutationObserver(schedule);
  // Observe only while the account lock is being mounted. No polling in the inbox.
  observer.observe(html,{subtree:true,childList:true,attributes:true,attributeFilter:['data-wf-account-state','hidden']});
  root.addEventListener('pagehide',()=>finish(),{signal});
  doc.addEventListener('visibilitychange',schedule,{signal});
  schedule();
})(window);
