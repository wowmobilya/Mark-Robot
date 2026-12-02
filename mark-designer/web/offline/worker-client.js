"use strict";
(function(root){
  let workerPromise;
  function exchanged(target,message,timeout=2200){
    return new Promise(resolve=>{
      const pair=new MessageChannel(),timer=setTimeout(()=>finish(null),timeout);
      function finish(value){clearTimeout(timer);pair.port1.close();resolve(value);}
      pair.port1.onmessage=e=>finish(e.data);
      try{target.postMessage(message,[pair.port2]);}catch{finish(null);}
    });
  }
  async function active(){
    if(!isSecureContext||!("serviceWorker" in navigator)||window.parent===window)return null;
    if(!workerPromise)workerPromise=(async()=>{
      const scope=new URL("./",document.baseURI);
      // Never register at the company shell scope, even when a deployment moved these files.
      if(!scope.pathname.endsWith("/mark-designer/web/"))return null;
      const script=new URL("designer-push-sw.js",scope);
      const registration=await navigator.serviceWorker.register(script.href,{scope:scope.href,updateViaCache:"none"});
      if(registration.scope!==scope.href)return null;
      let worker=registration.active||registration.installing||registration.waiting;
      if(!worker)return null;
      if(worker.state!=="activated"){
        await new Promise(resolve=>{const timer=setTimeout(end,6500);function end(){clearTimeout(timer);worker.removeEventListener("statechange",changed);resolve();}function changed(){if(["activated","redundant"].includes(worker.state))end();}worker.addEventListener("statechange",changed);changed();});
        worker=registration.active;
      }
      if(!worker||worker.scriptURL!==script.href)return null;
      const ack=await exchanged(worker,{type:"designer-local-ping"});return ack?.version===1?worker:null;
    })().catch(()=>null);
    const w=await workerPromise;if(!w||w.state==="redundant")workerPromise=null;
    return w&&w.state!=="redundant"?w:null;
  }
  async function handoff(scope,id,capability){
    const worker=await active();if(!worker)return {state:"unavailable"};
    return await exchanged(worker,{type:"designer-local-export",workspace:scope,id,capability},4000)||{state:"uncertain"};
  }
  root.MarkDesignerLocalWorker={active,handoff};
})(window);

