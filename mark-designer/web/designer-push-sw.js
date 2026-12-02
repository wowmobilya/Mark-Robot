"use strict";
importScripts("./offline/job-store.js","./offline/tools.js","./step-browser.js","./offline/export-archive.js");
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
// The scope is restricted to the Designer subdirectory. The company shell keeps its own worker.

self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url),base=new URL(self.registration.scope);
  if(req.method!=="GET"||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
  const file=url.pathname.slice(base.pathname.length);
  if(file.startsWith("api/")||!(file===""||/^(?:[\w.-]+|(?:offline|runtime)\/[\w.-]+)\.(?:html|js|mjs|css|svg|json|wasm)$/.test(file)))return;
  // Keep the parent shell's existing public asset cache available to the sub-scope.
  event.respondWith(fetch(req).catch(async()=>await caches.match(req)||(file===""?await caches.match(new URL("index.html",base).href):null)||Response.error()));
});
function isDesignerClient(source){
  if(!source||source.type!=="window"||source.frameType!=="nested")return false;
  const u=new URL(source.url),base=new URL(self.registration.scope);
  return u.origin===base.origin&&(u.pathname===base.pathname||u.pathname===base.pathname+"index.html");
}
self.addEventListener("message",event=>{
  const data=event.data,port=event.ports?.[0];if(!port||!isDesignerClient(event.source))return;
  if(data?.type==="designer-local-ping"){port.postMessage({version:1});return;}
  if(data?.type!=="designer-local-export"||!/^[a-f0-9]{64}$/.test(data.workspace)||!/^[\w-]{16,72}$/.test(data.id)||!/^[\w-]{16,72}$/.test(data.capability))return;
  event.waitUntil((async()=>{
    const store=await DesignerJobStore.open(data.workspace,false);
    try{
      const token=crypto.randomUUID(),claim=await store.claim(data.id,data.capability,"service",token);
      if(claim.state!=="accepted"){port.postMessage({state:claim.state,runner:claim.runner});return;}

      // This ACK records an atomic IDB claim. No document worker can take the same active lease.
      try{port.postMessage({state:"accepted",runner:"service"});}catch{}
      try{
        const blob=DesignerOfflineExport(claim.row.model),bytes=await blob.arrayBuffer();
        const committed=await store.complete(data.id,token,bytes,null);if(!committed)return;
        if(await store.optedIn()){
          try{await self.registration.showNotification("مارك ديزاينر",{body:"اكتمل تجهيز موديل على هذا الجهاز. افتح مارك للاطلاع على أعمالك.",tag:"mark-designer-local-ready",icon:"./mark-face.svg",data:{type:"designer-local-ready"}});}catch{}
        }
      }catch(e){await store.complete(data.id,token,null,String(e.message||"تعذّر تجهيز الملفات."));}

    }finally{store.close();}
  })().catch(()=>{try{port.postMessage({state:"unavailable"});}catch{}}));
});
self.addEventListener("push",event=>{
  let info;try{info=event.data.json();}catch{return;}
  if(info.type!=="designer-complete")return;
  event.waitUntil(self.registration.showNotification("مارك ديزاينر",{body:"اكتمل تجهيز الموديل. افتح أعمالك لتنزيله.",tag:"mark-designer-ready",icon:"./mark-face.svg",data:{type:"designer-complete"}}));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const base=new URL(self.registration.scope);
    if(!base.pathname.endsWith("/mark-designer/web/")){await clients.openWindow(base.href);return;}
    const home=new URL("../../",base);home.hash="mark-designer";
    const windows=await clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      const u=new URL(client.url);
      if(client.frameType!=="top-level"||u.origin!==home.origin||![home.pathname,home.pathname+"index.html"].includes(u.pathname))continue;
      await client.focus();client.postMessage({type:"MARK_DESIGNER_OPEN"});return;
    }
    await clients.openWindow(home.href);
  })());
});


