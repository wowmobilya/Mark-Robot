(() => {
  "use strict";
  async function call(name,body){
    const r=await fetch("api/push/"+name,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
    if(!r.ok)throw Error("push unavailable");
    return r.json();
  }
  async function enable(){
    try{
      if(!isSecureContext || !navigator.serviceWorker || !window.PushManager || Notification.permission!=="granted")return false;
      const {public_key:key}=await call("key");
      if(!key)return false;
      const bytes=Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
      const registration=await navigator.serviceWorker.register("./designer-push-sw.js",{scope:"./"});
      if(!registration.active)await navigator.serviceWorker.ready;
      const sub=(await registration.pushManager.getSubscription())||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      await call("subscribe",sub.toJSON());return true;
    }catch{return false;}
  }
  async function disable(){
    try{
      const reg=await navigator.serviceWorker.getRegistration("./");
      if(!reg?.active?.scriptURL.endsWith("/designer-push-sw.js"))return;
      const sub=await reg.pushManager.getSubscription();
      if(sub){try{await call("unsubscribe",{endpoint:sub.endpoint});}finally{await sub.unsubscribe();}}
    }catch{}
  }
  window.MarkDesignerPush=Object.freeze({enable,disable});
})();
