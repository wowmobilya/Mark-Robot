/* An opt-in, encrypted mirror of saved module projections. The browser's private
   store remains the cache; this file never handles encryption keys or credentials. */
(function(root,factory){
  'use strict';
  const api=factory(root);root.WFModuleDeviceFolder=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const fail=code=>Object.assign(Error(code),{code,local:true});
  function repository(factory){
    let opened;
    const open=()=>opened||(opened=new Promise((resolve,reject)=>{
      if(!factory){reject(fail('DEVICE_STORAGE_UNAVAILABLE'));return;}
      const req=factory.open('MarkRobotDeviceFolder_v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('folders',{keyPath:'id'});
      req.onerror=()=>reject(req.error);req.onblocked=()=>reject(fail('DEVICE_STORAGE_BLOCKED'));
      req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();opened=null;};resolve(req.result);};
    }).catch(error=>{opened=null;throw error;}));
    async function work(mode,fn){
      const db=await open();return new Promise((resolve,reject)=>{
        const tx=db.transaction('folders',mode),request=fn(tx.objectStore('folders'));let value;
        request.onsuccess=()=>{value=request.result;};tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};
      });
    }
    return {get:id=>work('readonly',s=>s.get(id)),put:row=>work('readwrite',s=>s.put(row)),remove:id=>work('readwrite',s=>s.delete(id)),
      close(){if(opened)opened.then(db=>db.close()).catch(()=>{});opened=null;}};
  }
  function create(options={}){
    const picker=options.pickDirectory||root.showDirectoryPicker?.bind(root),supported=typeof picker==='function';
    const repo=options.repository||repository(options.indexedDB||root.indexedDB),now=options.now||Date.now;
    const later=options.setTimeout||setTimeout,cancel=options.clearTimeout||clearTimeout;
    let context=null,handle=null,revision=0,timer=null,running=null,writer=null,dirty=false,lastWrite=0,disposed=false;
    let state={supported,enabled:false,status:supported?'off':'unsupported',savedAt:null};
    const snapshot=()=>({...state});
    const change=patch=>{state={...state,...patch};options.onChange?.(snapshot());};
    function check(c,ticket=revision){if(disposed||context!==c||ticket!==revision)throw fail('SCOPE_CHANGED');c.guard();}
    function stop(){
      revision++;if(timer!==null)cancel(timer);timer=null;dirty=false;
      const old=writer;writer=null;if(old)Promise.resolve(old.abort()).catch(()=>{});
    }
    function reset(){stop();context=null;handle=null;lastWrite=0;change({enabled:false,status:supported?'off':'unsupported',savedAt:null});}
    async function use(next){
      if(context===next)return snapshot();reset();context=next;const ticket=revision;
      if(!supported)return snapshot();
      try{
        const row=await repo.get(next.key);check(next,ticket);
        if(!row?.handle)return snapshot();handle=row.handle;
        const permitted=await handle.queryPermission({mode:'readwrite'});check(next,ticket);
        change({enabled:true,status:permitted==='granted'?'ready':'permission',savedAt:row.savedAt||null});
        if(permitted==='granted')markDirty();
      }catch(error){if(context===next&&ticket===revision)change({status:'error'});}
      return snapshot();
    }
    function markDirty(){
      if(!supported||!context||!handle||!state.enabled||state.status==='permission'||disposed)return;
      dirty=true;if(timer!==null||running)return;
      timer=later(()=>{timer=null;flush().catch(()=>{});},Math.max(1000,10000-(now()-lastWrite)));
    }
    async function flush(){
      if(running){await running;return dirty?flush():snapshot();}
      const c=context,ticket=revision,destination=handle;
      if(!c||!destination||!dirty||!state.enabled)return snapshot();
      if(timer!==null)cancel(timer);timer=null;dirty=false;
      const job=(async()=>{
        let stream;
        try{
          check(c,ticket);
          if(await destination.queryPermission({mode:'readwrite'})!=='granted'){check(c,ticket);change({status:'permission'});return;}
          check(c,ticket);change({status:'writing'});
          const copy=await c.build();check(c,ticket);await copy.assertCurrent();check(c,ticket);
          const file=await destination.getFileHandle(copy.fileName,{create:true});check(c,ticket);
          stream=await file.createWritable();check(c,ticket);writer=stream;
          await stream.write(copy.blob);check(c,ticket);await copy.assertCurrent();check(c,ticket);
          await stream.close();stream=null;writer=null;check(c,ticket);
          lastWrite=now();await repo.put({id:c.key,handle:destination,savedAt:lastWrite});check(c,ticket);
          change({status:'ready',savedAt:lastWrite});
        }catch(error){
          if(stream)await stream.abort().catch(()=>{});
          if(context===c&&ticket===revision){
            if(error?.code==='PROJECTION_CHANGED'){dirty=true;change({status:'ready'});}
            else change({status:error?.name==='NotAllowedError'?'permission':'error'});
          }
        }finally{if(writer===stream)writer=null;}
      })();
      running=job;
      try{await job;}finally{if(running===job)running=null;if(dirty)markDirty();}
      return snapshot();
    }
    // Invoke before awaiting any IndexedDB work, while the trusted click is active.
    function pick(){
      if(!supported)throw fail('DEVICE_FOLDER_UNSUPPORTED');
      return picker({id:'mark-robot-local-copy',mode:'readwrite',startIn:'documents'});
    }
    async function select(c,parent){
      check(c);stop();const ticket=revision;
      const child=parent.name==='Mark Robot'?parent:await parent.getDirectoryHandle('Mark Robot',{create:true});check(c,ticket);
      if(await child.queryPermission({mode:'readwrite'})!=='granted')throw fail('DEVICE_FOLDER_PERMISSION');check(c,ticket);
      await repo.put({id:c.key,handle:child,savedAt:null});check(c,ticket);handle=child;
      change({enabled:true,status:'ready',savedAt:null});dirty=true;await flush();return snapshot();
    }
    async function disable(c){
      check(c);stop();handle=null;change({enabled:false,status:supported?'off':'unsupported',savedAt:null});
      await repo.remove(c.key);check(c);return snapshot();
    }
    return Object.freeze({use,reset,pick,select,disable,markDirty,flush,snapshot,
      dispose(){reset();disposed=true;repo.close?.();}});
  }
  return Object.freeze({create});
});
