self.addEventListener("push",event=>{
  let info;try{info=event.data.json();}catch{return;}
  if(info.type!=="designer-complete")return;
  event.waitUntil(self.registration.showNotification("مارك ديزاينر",{body:"ملفات الموديل جاهزة للتنزيل.",tag:"designer-"+info.id,icon:"./mark-face.svg",data:{job:info.id}}));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil(clients.openWindow(new URL("./",self.registration.scope).href));
});
