(function(root){
 'use strict';
 const doc=root.document,url=doc.currentScript?.src;
 const supported=()=>!!(url&&root.Worker&&root.OffscreenCanvas&&root.createImageBitmap&&root.HTMLCanvasElement?.prototype?.captureStream);
 async function create(raw,settings,{signal,onFailure}={}){
  if(!supported()||raw?.kind!=='video'||raw.readyState!=='live'||signal?.aborted)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
  const camera=doc.createElement('video');camera.muted=true;camera.playsInline=true;
  const out=doc.createElement('canvas'),ctx=out.getContext('2d',{alpha:false});
  if(!ctx)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
  const input=new MediaStream([raw]);
  const workerURL=new URL('video-effects-worker.js?v=818',url);
  const worker=new Worker(workerURL),lanes=new Set([worker]),idle=new Set();
  const parallel=root.navigator?.hardwareConcurrency>=12&&root.navigator.deviceMemory>=8&&
   !root.navigator.connection?.saveData&&!/Android|iPhone|iPad|Mobile/i.test(root.navigator.userAgent);
  let stopped=false,timer=0,watchdog=0,track,first=true,resolveReady,rejectReady;
  const cached=new Set(['off','blur']);
  let cpu=false,asked=false,capturing=false,lastSent=-Infinity,lastDrawn=-Infinity;
  let revision=0,pending=null,confirmed={...settings};
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  function rejectChange(error){
   if(!pending)return;
   settings=confirmed;revision++;
   clearTimeout(pending.timer);pending.reject(error);pending=null;
  }
  function close(){
   if(stopped)return;
   stopped=true;clearTimeout(timer);clearTimeout(watchdog);
   raw.removeEventListener?.('ended',fail);
   for(const lane of lanes)retire(lane);
   camera.pause();camera.srcObject=null;track?.stop();
   out.width=out.height=0;
   rejectChange(Error('CALL_CANCELLED'));
   signal?.removeEventListener('abort',abort);if(first)rejectReady(Error('VIDEO_EFFECTS_UNAVAILABLE'));
  }
  function abort(){close();}
  function fail(){
   if(stopped)return;const running=!first;close();if(running)onFailure?.();
  }
  function retire(lane){
   clearTimeout(lane.deadline);lanes.delete(lane);idle.delete(lane);
   lane.onmessage=lane.onerror=lane.onmessageerror=null;
   lane.terminate();
  }
  function schedule(){
   if(stopped||capturing||timer||!idle.size)return;
   const delay=Math.max(0,1000/15-(performance.now()-lastSent));
   timer=setTimeout(frame,delay);
  }
  function expand(snapshot,model){
   // Only high-core desktops on a software renderer. Keep one frame per lane
   // and release all lanes on close. Mobile and GPU paths stay single-worker.
   try{
    for(let n=0;n<2;n++){
     const lane=new Worker(workerURL);lanes.add(lane);
     lane.onerror=lane.onmessageerror=()=>retire(lane);
     lane.onmessage=e=>receive(lane,e.data);
     lane.deadline=setTimeout(()=>retire(lane),10000);
     try{lane.postMessage({type:'init',snapshot,model});}catch{retire(lane);break;}
    }
   }catch{/* Continue with the existing renderer under memory pressure. */}
   finally{for(const [,image] of snapshot)image.close();}
  }
  async function frame(){
   timer=0;
   if(stopped)return;
   if(raw.readyState!=='live'){fail();return;}
   if(!raw.enabled||camera.readyState<2){
    if(!raw.enabled)rejectChange(Error('VIDEO_EFFECTS_UNAVAILABLE'));
    timer=setTimeout(frame,120);return;
   }
   try{
    const start=performance.now(),capturedRevision=revision;
    clearTimeout(watchdog);watchdog=setTimeout(fail,first?30000:12000);
    capturing=true;
    const image=await createImageBitmap(camera,{resizeWidth:out.width,resizeHeight:out.height,resizeQuality:'low'});
    clearTimeout(watchdog);capturing=false;
    if(stopped||!raw.enabled||capturedRevision!==revision){image.close();schedule();return;}
    const lane=idle.values().next().value;
    if(!lane){image.close();return;}
    idle.delete(lane);lastSent=start;
    try{lane.postMessage({frame:image,time:lastSent,settings,revision},[image]);}
    catch{image.close();if(lane===worker)fail();else{retire(lane);schedule();}return;}
    lane.deadline=setTimeout(lane===worker?fail:()=>retire(lane),first?30000:12000);
    schedule();
   }catch(_){fail();}
  }
  worker.onerror=worker.onmessageerror=fail;
  worker.onmessage=({data})=>receive(worker,data);
  function receive(lane,data){
   if(lane!==worker&&(!data||data.error)){retire(lane);return;}
   if(!data){fail();return;}
   if(stopped){data.image?.close();return;}
   if(data.snapshot){expand(data.snapshot,data.model);return;}
   if(data.cached){cached.add(data.cached);return;}
   if(data.prepared!==undefined){
    if(!pending||pending.id!==data.revision)return;
    if(!data.prepared||!raw.enabled){
     rejectChange(Error('BACKGROUND_UNAVAILABLE'));return;
    }
    settings=pending.settings;revision=pending.id;return;
   }
   clearTimeout(lane.deadline);idle.add(lane);
   if(data.ready){
    if(lane===worker){cpu=data.cpu;frame();}else schedule();
    return;
   }
   // A slow frame may complete after a newer one or a background change.
   // Each bitmap contains only its own frame's mask, never a stale mask.
   if((data.revision!==undefined&&data.revision!==revision)||data.time<=lastDrawn||!raw.enabled){
    data.image?.close();schedule();return;
   }
   if(data.error==='BACKGROUND_UNAVAILABLE'&&pending&&data.revision===revision){
    rejectChange(Error(data.error));schedule();return;
   }
   if(data.error){fail();return;}

   if(!data.image){fail();return;}
   try{
    ctx.drawImage(data.image,0,0);
    if(first){
     track=out.captureStream(18).getVideoTracks()[0];
     if(!track)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
    }
   }catch{fail();return;}
   finally{data.image.close();}
   if(pending&&data.revision===pending.id){confirmed=settings;clearTimeout(pending.timer);pending.resolve();pending=null;}
   if(first){first=false;resolveReady();}
   lastDrawn=data.time;
   if(parallel&&cpu&&!asked&&cached.size===6&&performance.now()-data.time>100){
    asked=true;worker.postMessage({type:'snapshot'});
   }
   schedule();
  }
  signal?.addEventListener('abort',abort,{once:true});
  try{
   watchdog=setTimeout(fail,60000);
   raw.addEventListener?.('ended',fail,{once:true});
   // Attach the rejection handlers before any synchronous media errors.
   const playing=Promise.resolve().then(()=>{
    if(stopped)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
    camera.srcObject=input;
    return camera.play();
   }).then(()=>{
    if(stopped)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
    const scale=Math.min(1,640/Math.max(camera.videoWidth,camera.videoHeight));
    out.width=Math.max(2,Math.round(camera.videoWidth*scale));out.height=Math.max(2,Math.round(camera.videoHeight*scale));
    worker.postMessage({type:'init',parallel,background:settings.background,width:out.width,height:out.height});
   });
   await Promise.all([playing,ready]);
   if(stopped)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
   return {track,close,cancelChange(){
    if(!pending)revision++;
    rejectChange(Object.assign(Error('CALL_CANCELLED'),{code:'CALL_CANCELLED'}));
   },configure(next){
    if(stopped||pending||!raw.enabled)return Promise.reject(Error('VIDEO_EFFECTS_UNAVAILABLE'));
    // Keep emitting the confirmed effect while the worker prepares a cold scene.
    const id=revision+1;
    return new Promise((resolve,reject)=>{
     const warm=cached.has(next.background);
     if(!warm)worker.postMessage({type:'prepare',background:next.background,width:out.width,height:out.height,revision:id});
     const timer=setTimeout(()=>rejectChange(Error('BACKGROUND_UNAVAILABLE')),12000);
     pending={resolve,reject,id,timer,settings:{...next}};
     if(warm){settings=pending.settings;revision=id;}
    });
   }};
  }catch(error){close();throw error;}
 }
 root.WFCallVideoEffects=Object.freeze({supported,create});
})(globalThis);
