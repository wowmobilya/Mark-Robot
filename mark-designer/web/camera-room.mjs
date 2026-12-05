const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
// Manual placement on a local camera image. Projection stays relative to the screen.
export function cameraRoom({stage,video,tools,move,close,onStatus,onChange}){
  let session, point, frame=0, x=0, y=0;
  const capable=()=>Boolean(isSecureContext&&navigator.mediaDevices?.getUserMedia);
  function translate(){
    stage.style.setProperty('--room-x',(x*100)+'%');
    stage.style.setProperty('--room-y',(y*100)+'%');
  }
  function stop(){
    const active=session;
    if(!active)return;
    cancelAnimationFrame(frame);frame=0;session=null;point=null;x=y=0;translate();
    active.stream?.getTracks().forEach(track=>track.stop());
    video.pause();video.srcObject=null;video.hidden=true;tools.hidden=true;move.setAttribute('aria-pressed','false');
    stage.removeAttribute('data-camera-room');stage.removeAttribute('data-room-move');
    active.viewer.setAttribute('touch-action','none');
    onChange(false);
  }
  async function start(viewer){
    if(session||!capable()||!viewer?.isConnected)return;
    const active=session={viewer};
    onChange(true);onStatus(tr('جارٍ طلب إذن الكاميرا…'));
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
      if(session!==active){stream.getTracks().forEach(track=>track.stop());return;}
      active.stream=stream;video.srcObject=stream;
      await video.play();
      if(session!==active)return;
      video.hidden=false;tools.hidden=false;stage.dataset.cameraRoom='';
      active.viewer.setAttribute('touch-action','none');
      onStatus(tr('هذه معاينة بالكاميرا. ضع الكنبة يدويًا، والمقاس على الشاشة تقريبي ويتغيّر مع زاوية الهاتف.'));
      stage.scrollIntoView({block:'nearest'});
      for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{
        if(session!==active)return;stop();onStatus(tr('توقفت الكاميرا. اضغط «عرض في غرفتي» لفتحها مجددًا.'));
      },{once:true});
    }catch(error){
      if(session!==active)return;
      stop();
      onStatus(error.name==='NotAllowedError'?tr('اسمح للكاميرا من إعدادات التطبيق أو المتصفح ثم أعد المحاولة.'):tr('تعذّر تشغيل الكاميرا. يمكنك الاستمرار في عرض 3D.'));
    }
  }
  move.onclick=()=>{
    if(!session?.stream)return;
    const active=stage.toggleAttribute('data-room-move');
    move.setAttribute('aria-pressed',String(active));
    onStatus(active?tr('اسحب الكنبة إلى المكان المناسب على الصورة.'):tr('اسحب لتدوير الكنبة، واستخدم إصبعين للتقريب والإبعاد.'));
  };
  close.onclick=stop;
  stage.addEventListener('pointerdown',event=>{
    if(!stage.hasAttribute('data-room-move')||!event.isPrimary||event.button!==0)return;
    stage.setPointerCapture(event.pointerId);
    point={id:event.pointerId,clientX:event.clientX,clientY:event.clientY,width:Math.max(1,stage.clientWidth),height:Math.max(1,stage.clientHeight),x,y};
  });
  stage.addEventListener('pointermove',event=>{
    if(event.pointerId!==point?.id)return;
    const clamp=value=>Math.max(-.47,Math.min(.47,value));
    x=clamp(point.x+(event.clientX-point.clientX)/point.width);
    y=clamp(point.y+(event.clientY-point.clientY)/point.height);
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;translate();});
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,event=>{
    if(point?.id===event.pointerId)point=null;
  });
  return {capable,start,stop,active:()=>Boolean(session),streaming:()=>!video.hidden};
}
