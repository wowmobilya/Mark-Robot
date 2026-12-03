// Record the current furniture geometry on a separate canvas using the device encoder.
const fps=20;
export function videoType(exclude=''){
  if(!globalThis.MediaRecorder?.isTypeSupported||!HTMLCanvasElement.prototype.captureStream)return '';
  return ['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp8','video/mp4','video/webm'].find(type=>(!exclude||extension(type)!==exclude)&&MediaRecorder.isTypeSupported(type))||'';
}
export const extension=type=>type.startsWith('video/mp4')?'mp4':'webm';

export async function recordTurntable(solid,type,signal,onProgress,duration=4000){
  const maxBytes=Math.max(12*1024*1024,Math.ceil(duration*500));
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
  const draw=solid.turntableFrames(canvas);
  const stream=canvas.captureStream(fps);
  let recorder,timer,deadline,abort,onVisibility;
  try{
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2500000});
    return await new Promise((resolve,reject)=>{
      const chunks=[];let bytes=0,completed=false,frames=0;
      abort=()=>reject(new DOMException('Recording cancelled','AbortError'));
      onVisibility=()=>{if(document.hidden)abort();};
      signal.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',onVisibility);
      recorder.onerror=event=>reject(event.error||Error('videoFailed'));
      recorder.ondataavailable=({data})=>{
        if(!data?.size)return;
        bytes+=data.size;if(bytes>maxBytes){reject(Error('videoFailed'));return;}
        chunks.push(data);
      };
      recorder.onstop=()=>{
        if(!completed||frames<8||!bytes){reject(Error('videoFailed'));return;}
        resolve(new Blob(chunks,{type:chunks[0].type||recorder.mimeType||type}));
      };
      deadline=setTimeout(()=>reject(Error('videoFailed')),duration+8000);
      draw(0);recorder.start(500);
      const start=performance.now();
      function render(){
        try{
          signal.throwIfAborted();
          const elapsed=performance.now()-start,fraction=Math.min(elapsed/duration,1);
          draw(fraction);frames++;onProgress(Math.round(fraction*100));
          if(fraction<1){
            const next=start+(Math.floor(elapsed*fps/1000)+1)*1000/fps;
            timer=setTimeout(render,Math.max(4,next-performance.now()));
          }
          else{completed=true;timer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},1000/fps);}
        }catch(error){reject(error);}
      }
      render();
    });
  }finally{
    clearTimeout(timer);clearTimeout(deadline);
    if(abort)signal.removeEventListener('abort',abort);
    if(onVisibility)document.removeEventListener('visibilitychange',onVisibility);
    if(recorder){
      recorder.ondataavailable=recorder.onerror=recorder.onstop=null;
      if(recorder.state!=='inactive')recorder.stop();
    }
    stream.getTracks().forEach(track=>track.stop());canvas.width=canvas.height=1;
  }
}

export function downloadVideo(blob,name,status,suffix='360'){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=(name||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_')+ '-' +suffix+'.'+extension(blob.type);
  a.textContent=extension(blob.type).toUpperCase()+' · 960 × 540';
  status.replaceChildren(a);
  // A phone may require a second, trusted tap to open or save a completed recording.
  const release=()=>{clearTimeout(expiry);URL.revokeObjectURL(url);a.remove();};
  const expiry=setTimeout(release,5*60*1000);
  try{a.click();}catch{/* The visible link remains available. */}
  return release;
}
