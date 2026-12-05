const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
// Capture the same model-viewer and camera the owner is using in the room dialog.
const tick=()=>new Promise(requestAnimationFrame);
const movieSupported=()=>typeof MediaRecorder==='function'&&typeof HTMLCanvasElement.prototype.captureStream==='function'&&typeof createImageBitmap==='function';

async function film(viewer,signal){
  const orbit=viewer.getCameraOrbit(),controls=viewer.cameraControls;
  const bounds=viewer.getBoundingClientRect(),scale=Math.min(1,720/Math.max(bounds.width,bounds.height,1));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(2,2*Math.round(bounds.width*scale/2));
  canvas.height=Math.max(2,2*Math.round(bounds.height*scale/2));
  const context=canvas.getContext('2d',{alpha:false}),chunks=[];
  let stream,recorder;
  const stop=()=>{if(recorder?.state==='recording')recorder.stop();};
  let restored=false;
  function restore(){
    if(restored)return;
    restored=true;stop();
    for(const track of stream?.getTracks()||[])track.stop();
    viewer.cameraControls=controls;
    if(viewer.isConnected){viewer.cameraOrbit=orbit.toString();viewer.jumpCameraToGoal();}
  }
  signal.addEventListener('abort',restore,{once:true});
  async function paint(theta){
    signal.throwIfAborted();
    viewer.cameraOrbit=theta+'rad '+orbit.phi+'rad '+orbit.radius+'m';
    viewer.jumpCameraToGoal();
    await tick();signal.throwIfAborted();
    const bitmap=await createImageBitmap(await viewer.toBlob({mimeType:'image/png'}));
    try{
      signal.throwIfAborted();
      context.fillStyle='#e8e4de';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      stream?.getVideoTracks()[0]?.requestFrame?.();
    }finally{bitmap.close();}
  }
  try{
    viewer.cameraControls=false;
    await paint(orbit.theta);
    stream=canvas.captureStream(24);
    const mimeType=['video/webm;codecs=vp8','video/mp4','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    recorder=new MediaRecorder(stream,mimeType?{mimeType}:{});
    let failure=false;
    const stopped=new Promise(resolve=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>{failure=true;resolve();};
      recorder.onstop=resolve;
    });
    recorder.start(500);
    const start=performance.now(),duration=4000;
    // Two showroom walls surround the set. Sweep across the open side, keeping the sofa in view.
    while(performance.now()-start<duration&&!failure){
      const phase=(performance.now()-start)/duration;
      await paint(orbit.theta+Math.sin(phase*2*Math.PI)*Math.PI/10);
    }
    stop();await stopped;signal.throwIfAborted();
    if(failure||!chunks.length)throw Error('Recording failed');
    return new Blob(chunks,{type:recorder.mimeType});
  }finally{
    signal.removeEventListener('abort',restore);restore();
    canvas.width=canvas.height=1;
  }
}

export function mountShowroomCapture(dialog,ownerView,save){
  const stage=dialog.querySelector('#showroom-stage'),actions=document.getElementById('showroom-actions'),footer=actions?.querySelector('footer');
  if(!stage||!footer)return;
  const button=(id,label)=>{
    const item=document.createElement('button');item.type='button';item.id=id;item.textContent=label;item.hidden=true;footer.append(item);return item;
  };
  const photo=button('showroom-snapshot',tr('التقاط صورة تصميمي')),video=button('showroom-film',tr('تصوير جولة قصيرة')),download=button('showroom-save-capture',tr('تنزيل اللقطة'));
  const status=document.createElement('output');status.setAttribute('role','status');footer.append(status);
  const preview=document.createElement('div');preview.id='showroom-capture-preview';preview.hidden=true;actions.append(preview);
  let room,job,url='',file;
  const visible=()=>room&&room.scene===stage.firstElementChild&&room.scene.loaded&&!dialog.hidden&&!stage.hidden&&!document.hidden&&ownerView();
  function clearMedia(){
    const old=preview.firstElementChild;if(old?.tagName==='VIDEO'){old.pause();old.removeAttribute('src');old.load();}
    preview.replaceChildren();preview.hidden=true;
    if(url)URL.revokeObjectURL(url);url='';file=null;download.hidden=true;
  }
  function sync(){
    const show=Boolean(visible());photo.hidden=!show;video.hidden=!show||!movieSupported();
    photo.disabled=Boolean(job);video.disabled=job?.type==='photo';video.textContent=job?.type==='video'?tr('إلغاء التصوير'):tr('تصوير جولة قصيرة');
    if(!show){job?.controller.abort();job=null;clearMedia();status.textContent='';}
  }
  function reset(){room=null;sync();}
  document.addEventListener('mark-showroom-clear',reset);
  document.addEventListener('mark-showroom-ready',event=>{
    reset();const scene=stage.firstElementChild;
    if(scene?.localName==='model-viewer'&&scene.loaded&&ownerView()){
      room={scene,name:String(event.detail?.name||'Mark-showroom').replace(/[^a-z0-9_-]+/gi,'-').replace(/-glb$/i,'').slice(0,90)};
    }
    sync();
  });
  new MutationObserver(sync).observe(stage,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',reset);
  async function capture(event,type){
    if(!event.isTrusted||!visible())return;
    if(job){if(type==='video'&&job.type==='video')job.controller.abort();return;}
    const active={type,controller:new AbortController()},scene=room.scene;
    job=active;clearMedia();sync();status.textContent=type==='photo'?tr('جارٍ التقاط الصورة…'):tr('جارٍ تصوير الغرفة…');
    try{
      const blob=type==='photo'?await scene.toBlob({mimeType:'image/png'}):await film(scene,active.controller.signal);
      if(job!==active||active.controller.signal.aborted||!visible()||!blob?.size)return;
      const isVideo=type==='video',extension=isVideo?(blob.type.includes('mp4')?'mp4':'webm'):'png';
      file=new File([blob],room.name+'.'+extension,{type:blob.type});url=URL.createObjectURL(file);
      const media=document.createElement(isVideo?'video':'img');
      media.style.maxWidth='100%';media.style.maxHeight='45dvh';
      if(isVideo){media.controls=true;media.playsInline=true;media.setAttribute('aria-label',tr('جولة تصميمي في الغرفة'));}
      else media.alt=tr('لقطة التصميم الحالي في غرفة العرض');
      media.src=url;preview.replaceChildren(media);preview.hidden=false;
      download.hidden=false;download.textContent=isVideo?tr('تنزيل فيديو الغرفة'):tr('تنزيل صورة الغرفة');
      status.textContent=isVideo?tr('الفيديو جاهز.'):tr('الصورة جاهزة.');
    }catch{if(job===active)status.textContent=active.controller.signal.aborted?tr('أُلغي التصوير.'):tr('تعذّر التقاط المشهد. أعد المحاولة.');}
    finally{if(job===active){job=null;sync();}}
  }
  photo.onclick=e=>capture(e,'photo');video.onclick=e=>capture(e,'video');
  download.onclick=async event=>{
    const chosen=file,check=()=>{if(!visible()||!chosen||chosen!==file)throw Error('Room changed');};
    if(!event.isTrusted||download.disabled||!chosen||!visible())return;
    download.disabled=true;
    try{await save(chosen,check,text=>{if(file===chosen&&visible())status.textContent=text;});}
    catch{if(file===chosen&&visible())status.textContent=tr('تعذّر تنزيل اللقطة. أعد المحاولة.');}
    finally{download.disabled=false;}
  };
}
