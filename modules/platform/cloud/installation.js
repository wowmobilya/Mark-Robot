/* A random installation credential. Both installed WOW apps reuse it when their browser shares origin storage. */
(function(root){
  'use strict';
  let pending;
  function obtain(){
    return new Promise((resolve,reject)=>{
      let db,tx,value,ended=false;
      const timer=setTimeout(()=>finish(false),4500);
      function finish(ok){
        if(ended)return;
        ended=true;clearTimeout(timer);
        if(!ok)try{tx?.abort();}catch{}
        db?.close();
        if(ok)resolve(value);else reject(Error('DEVICE_STORAGE'));
      }
      try{
        const request=root.indexedDB.open('wow-installation-v1',1);
        request.onupgradeneeded=()=>{
          if(ended){request.transaction.abort();return;}
          request.result.createObjectStore('identity');
        };
        request.onerror=request.onblocked=()=>finish(false);
        request.onsuccess=()=>{
          db=request.result;
          if(ended){db.close();return;}
          db.onversionchange=()=>db.close();
          try{
            tx=db.transaction('identity','readwrite');
            tx.oncomplete=()=>finish(true);
            tx.onabort=()=>finish(false);
            const keys=tx.objectStore('identity'),read=keys.get('credential');
            read.onsuccess=()=>{
              value=read.result;
              if(typeof value!=='string'||!/^[0-9a-f]{64}$/.test(value)){
                value=Array.from(root.crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
                keys.put(value,'credential');
              }
            };
          }catch{finish(false);}
        };
      }catch{finish(false);}
    });
  }
  root.WFInstallation=Object.freeze({proof(){if(!pending)pending=obtain().catch(()=>{pending=null;return '';});return pending;}});
})(globalThis);
