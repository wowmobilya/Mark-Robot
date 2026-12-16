/* Consent is granted by the Android activity for one foreground call.
 * Only pixels from that activity are accepted. No files or stored frames. */
(function(root){
 'use strict';
 const doc=root.document;
 let active=null;
 function allowed(id){
  const api=root.WFAccountAccess,s=root.WFCloud?.getSnapshot?.();
  if(!active||active.id!==id||active.closed||!active.connected()||doc.hidden||
    root.WFAndroidEdition?.management!==true||doc.documentElement.dataset.wfFounderShare!==id||
    api?.isRevalidating?.()||!api?.appAllowed?.('management')||!s?.authenticated||s.offlineVerified||
    s.role!=='owner'||s.currentAccount?.status!=='active'||s.currentAccount.role!=='owner'||
    s.currentAccount.id!==s.userId||s.workspaceId!==active.tenant||s.userId!==active.owner||
    s.sessionVersion!==active.version||s.mode!=='remote')return false;
  for(const field of doc.querySelectorAll('input[type=password],[autocomplete=one-time-code],[autocomplete=current-password],[autocomplete=new-password],[data-private],[data-sensitive],.wf-join-qr,.wf-team-qr,.wf-sub-pair,#wfSubscriptionDialog[data-team=pair],.wf-account-device-card')){
   if(field.getClientRects().length&&root.getComputedStyle(field).visibility!=='hidden')return false;
  }
  return true;
 }
 function connect(id,onStop,connected){
  const port=root.WowSupportDisplay,state=root.WFCloud?.getSnapshot?.();
  if(active||!port||typeof connected!=='function'||!/^([a-f\d]{8}-)([a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))throw Error('unavailable');
  const view=doc.createElement('canvas'),ctx=view.getContext('2d',{alpha:false});
  let stream,image,timer,resolve,reject;
  const session=active={id,connected,owner:state?.userId,tenant:state?.workspaceId,version:state?.sessionVersion};
  const halt=()=>stop(true);
  function stop(notify=false){
   if(session.closed)return;
   session.closed=true;clearTimeout(timer);
   if(active===session){
    active=null;port.onmessage=null;
    try{port.postMessage('stop');}catch{}
   }
   doc.removeEventListener('visibilitychange',check);
   for(const event of ['wf-cloud-session-change','wf-account-access-change','pagehide'])root.removeEventListener(event,check);
   if(image){image.onload=image.onerror=null;image.src='';}
   stream?.getTracks().forEach(t=>t.stop());view.width=view.height=1;
   reject?.(new DOMException('Stopped','NotAllowedError'));resolve=reject=null;
   if(notify)onStop();
  }
  function check(event){if(event.type==='pagehide'||!allowed(id))halt();}
  function post(action){
   if(session.closed)return;
   if(!allowed(id))return halt();
   timer=setTimeout(halt,action==='start'?30000:2500);
   try{port.postMessage(action+':'+id);}catch{halt();}
  }
  function receive(event){
   if(session.closed)return;
   clearTimeout(timer);
   if(!allowed(id))return halt();
   const data=event.data;
   if(data==='ready'&&!stream){timer=setTimeout(()=>post('frame'),120);return;}
   if(typeof data!=='string'||!data.startsWith('/9j/')||data.length>560000)return halt();
   timer=setTimeout(halt,2500);
   image=new Image();
   image.onerror=halt;
   image.onload=()=>{
    clearTimeout(timer);
    if(!allowed(id)||image.width>1120||image.height>1120)return halt();
    try{
     if(view.width!==image.width||view.height!==image.height){view.width=image.width;view.height=image.height;}
     ctx.drawImage(image,0,0);
     if(!stream){stream=view.captureStream(6);resolve(stream);resolve=reject=null;}
     timer=setTimeout(()=>post('frame'),165);
    }catch{halt();}
   };
   image.src='data:image/jpeg;base64,'+data;
  }
  return {stop:()=>stop(),start:()=>new Promise((yes,no)=>{
   if(session.closed||resolve||stream)return no(Error('session'));
   resolve=yes;reject=no;port.onmessage=receive;
   doc.addEventListener('visibilitychange',check);
   for(const event of ['wf-cloud-session-change','wf-account-access-change','pagehide'])root.addEventListener(event,check);
   post('start');
  })};
 }
 root.WFFounderDisplay=Object.freeze({allowed,connect});
})(window);
