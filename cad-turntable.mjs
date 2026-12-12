// Record the current furniture geometry on a separate canvas using the device encoder.
const fps=20;
export function videoType(exclude='',withAudio=false,hd=false){
  if(!globalThis.MediaRecorder?.isTypeSupported||!HTMLCanvasElement.prototype.captureStream)return '';
  const avc=hd?'avc1.420028':'avc1.42E01E';
  return [`video/mp4;codecs=${avc}${withAudio?',mp4a.40.2':''}`,
    'video/webm;codecs=vp8'+(withAudio?',opus':''),'video/mp4','video/webm']
    .find(type=>(!exclude||extension(type)!==exclude)&&MediaRecorder.isTypeSupported(type))||'';
}
export const extension=type=>type.startsWith('video/mp4')?'mp4':'webm';

export async function recordTurntable(solid,type,signal,onProgress,duration=4000,{width=960,height=540,audio=null}={}){
  const bitrate=width>=1920?6000000:2500000;
  const maxBytes=Math.max(12*1024*1024,Math.ceil(duration*(bitrate+128000)/8000*1.6));
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const draw=solid.turntableFrames(canvas);
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0 auto auto 0;width:1px;height:1px;pointer-events:none';
  const stream=canvas.captureStream(fps);
  const track=stream.getVideoTracks()[0];
  let recorder,timer,deadline,abort,onVisibility;
  try{
    (Array.from(document.querySelectorAll('dialog[open]')).at(-1)||document.body).append(canvas);
    if(audio)stream.addTrack(audio.track);
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:bitrate,...(audio?{audioBitsPerSecond:128000}:{})});
    return await new Promise((resolve,reject)=>{
      const chunks=[];let bytes=0,completed=false,frames=0,startedAt=null;
      abort=()=>reject(new DOMException('Recording cancelled','AbortError'));
      onVisibility=()=>{if(document.hidden)abort();};
      signal.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',onVisibility);
      recorder.onerror=event=>reject(event.error||Error('videoFailed'));
      // Narrated assembly steps wait for the voice track so they stay in sync.
      if(audio)recorder.onstart=()=>{try{signal.throwIfAborted();startedAt=performance.now();audio.start();}catch(error){reject(error);}};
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
      // Capture can already be writing frames while its start event is queued.
      // A silent orbit must not record a static pre-roll or reset when it arrives.
      if(!audio)startedAt=performance.now();
      function render(){
        try{
          signal.throwIfAborted();
          const elapsed=startedAt===null?0:performance.now()-startedAt,fraction=Math.min(elapsed/duration,1);
          draw(fraction);track.requestFrame?.();frames++;onProgress(Math.round(fraction*100));
          if(fraction<1||startedAt===null){
            const next=(startedAt??performance.now())+(Math.floor(elapsed*fps/1000)+1)*1000/fps;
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
      recorder.ondataavailable=recorder.onerror=recorder.onstop=recorder.onstart=null;
      if(recorder.state!=='inactive')recorder.stop();
    }
    stream.getTracks().forEach(track=>track.stop());canvas.remove();canvas.width=canvas.height=1;
  }
}

export function downloadVideo(blob,name,status,suffix='360',size='960 × 540'){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=(name||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_')+ '-' +suffix+'.'+extension(blob.type);
  a.textContent=extension(blob.type).toUpperCase()+' · '+size;
  status.replaceChildren(a);
  // A phone may require a second, trusted tap to open or save a completed recording.
  const release=()=>{clearTimeout(expiry);URL.revokeObjectURL(url);a.remove();};
  const expiry=setTimeout(release,5*60*1000);
  try{a.click();}catch{/* The visible link remains available. */}
  return release;
}
