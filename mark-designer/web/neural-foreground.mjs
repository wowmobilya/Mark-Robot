// The enhanced camera sends one downscaled image to a dedicated local worker.
export function neuralForeground(image,{signal}={}){
  const {width,height,data}=image||{};
  if(!Number.isInteger(width)||!Number.isInteger(height)||Math.min(width,height)<16||Math.max(width,height)>512||
    !(data instanceof Uint8ClampedArray)||data.length!==width*height*4)return Promise.reject(Error('Invalid image'));
  return new Promise((resolve,reject)=>{
    const cancelled=()=>new DOMException('Segmentation cancelled','AbortError');
    if(signal?.aborted){reject(cancelled());return;}
    const worker=new Worker(new URL('./neural-foreground-worker.mjs?v=522',import.meta.url),{type:'module'});
    function done(error,mask){
      clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();
      if(error)reject(error);else resolve({mask});
    }
    const abort=()=>done(cancelled());
    const timer=setTimeout(()=>done(Error('Segmentation timed out')),45000);
    signal?.addEventListener('abort',abort,{once:true});
    worker.onerror=()=>done(Error('Foreground model unavailable'));
    worker.onmessage=({data:result})=>{
      if(result?.mask instanceof ArrayBuffer&&result.mask.byteLength===width*height)done(null,new Uint8Array(result.mask));
      else done(Error('Foreground unavailable'));
    };
    const pixels=data.slice().buffer;worker.postMessage({pixels,width,height},[pixels]);
  });
}
