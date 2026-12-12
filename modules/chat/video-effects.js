(function(root){
 'use strict';
 const doc=root.document,url=doc.currentScript?.src;
 const supported=()=>!!(url&&root.Worker&&root.OffscreenCanvas&&root.createImageBitmap&&root.HTMLCanvasElement?.prototype?.captureStream);
 async function create(raw,settings,{signal,onFailure}={}){
  if(!supported()||raw?.kind!=='video'||raw.readyState!=='live'||signal?.aborted)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
  const camera=doc.createElement('video');camera.muted=true;camera.playsInline=true;camera.srcObject=new MediaStream([raw]);
  const out=doc.createElement('canvas'),ctx=out.getContext('2d',{alpha:false});
  const worker=new Worker(new URL('video-effects-worker.js?v=601',url));
  let stopped=false,timer=0,watchdog=0,track,first=true,resolveReady,rejectReady;
  let revision=0,pending=null,confirmed={...settings};
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  function close(){
   if(stopped)return;stopped=true;clearTimeout(timer);clearTimeout(watchdog);worker.terminate();camera.pause();camera.srcObject=null;track?.stop();
   pending?.reject(Error('CALL_CANCELLED'));pending=null;
   signal?.removeEventListener('abort',abort);if(first)rejectReady(Error('VIDEO_EFFECTS_UNAVAILABLE'));
  }
  function abort(){close();}
  function fail(){
   if(stopped)return;const running=!first;close();if(running)onFailure?.();
  }
  async function frame(){
   if(stopped)return;
   if(!raw.enabled||camera.readyState<2){timer=setTimeout(frame,120);return;}
   try{
    const image=await createImageBitmap(camera,{resizeWidth:out.width,resizeHeight:out.height,resizeQuality:'low'});
    if(stopped){image.close();return;}
    worker.postMessage({frame:image,time:performance.now(),settings,revision},[image]);
    clearTimeout(watchdog);watchdog=setTimeout(fail,first?30000:12000);
   }catch(_){fail();}
  }
  worker.onerror=fail;
  worker.onmessage=({data})=>{
   if(stopped){data.image?.close();return;}
   if(data.revision!==undefined&&data.revision!==revision){
    data.image?.close();clearTimeout(watchdog);frame();return;
   }
   if(data.error==='BACKGROUND_UNAVAILABLE'&&pending&&data.revision===revision){
    settings=confirmed;revision++;clearTimeout(watchdog);pending.reject(Error(data.error));pending=null;frame();return;
   }
   if(data.error){fail();return;}
   if(data.ready){frame();return;}
   if(!data.image)return;clearTimeout(watchdog);ctx.drawImage(data.image,0,0);data.image.close();
   if(pending&&data.revision===revision){confirmed=settings;pending.resolve();pending=null;}
   if(first){track=out.captureStream(18).getVideoTracks()[0];first=false;resolveReady();}
   timer=setTimeout(frame,34);
  };
  signal?.addEventListener('abort',abort,{once:true});
  try{
   watchdog=setTimeout(fail,60000);
   const playing=camera.play().then(()=>{
    if(stopped)throw Error('VIDEO_EFFECTS_UNAVAILABLE');
    const scale=Math.min(1,640/Math.max(camera.videoWidth,camera.videoHeight));
   out.width=Math.max(2,Math.round(camera.videoWidth*scale));out.height=Math.max(2,Math.round(camera.videoHeight*scale));
    worker.postMessage({type:'init'});
   });
   await Promise.all([playing,ready]);
   return {track,close,cancelChange(){
    if(!pending)return;
    revision++;settings=confirmed;
    pending.reject(Object.assign(Error('CALL_CANCELLED'),{code:'CALL_CANCELLED'}));pending=null;
   },configure(next){
    if(stopped||pending||!raw.enabled)return Promise.reject(Error('VIDEO_EFFECTS_UNAVAILABLE'));
    settings={...next};revision++;
    return new Promise((resolve,reject)=>{pending={resolve,reject};});
   }};
  }catch(error){close();throw error;}
 }
 root.WFCallVideoEffects=Object.freeze({supported,create});
})(globalThis);
