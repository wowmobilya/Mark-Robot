const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
const button=document.querySelector('#workshop-render');
const hint=document.querySelector('#workshop-render-hint');
const local=location.protocol==='http:' && ['127.0.0.1','localhost'].includes(location.hostname);

export function workshopRendering(getFile,showImage) {
  let capable, probing, active, revision=0;
  const baseHint=tr('لإخراج صورة بخامات المجسّم وإضاءة نافذة، افتح الملف في ورشة مارك المحلية المزودة بـ Blender.');
  hint.textContent=baseHint;
  async function available() {
    if(!local)return false;
    if(capable===true)return true;
    if(!probing)probing=(async()=>{
      try{
        const response=await fetch('/api/catalog-renderer',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
        if(!response.ok || !response.headers.get('content-type')?.includes('application/json'))return false;
        const data=await response.json();
        capable=data.glb===true && data.available===true;
        return capable;
      }catch{return false;}
      finally{probing=undefined;}
    })();
    return probing;
  }
  async function changed() {
    const turn=++revision;
    active?.abort();
    active=undefined;
    button.hidden=true;
    hint.textContent=baseHint;
    if(await available() && turn===revision) {
      button.hidden=false;button.disabled=false;
      hint.textContent=tr('يصنع Blender المحلي صورة 1920 × 1080 من المجسّم وخاماته.');
    }
  }
  button.onclick=async()=>{
    const file=getFile();
    if(!file || !local || !capable || active)return;
    const turn=revision,controller=new AbortController();active=controller;
    const timer=setTimeout(()=>controller.abort(),160000);
    button.disabled=true;
    hint.textContent=tr('جارٍ إعداد الخامات والإضاءة وتصـيير الصورة في الورشة…');
    try{
      const response=await fetch('/api/glb-catalog',{
        method:'POST',body:file,cache:'no-store',redirect:'error',signal:controller.signal,
        headers:{'Content-Type':'model/gltf-binary','X-Mark-Workshop':'glb-render'}
      });
      if(!response.ok || response.headers.get('content-type')?.split(';')[0]!=='image/jpeg'){
        let text=tr('تعذّر إخراج الصورة في الورشة.');
        if(response.headers.get('content-type')?.includes('application/json')){
          const error=await response.json();
          if(typeof error.error==='string')text=error.error.slice(0,200);
        }
        throw Error(text);
      }
      const blob=await response.blob();
      if(!blob.size || blob.size>8*1024*1024)throw Error(tr('تعذّرت قراءة صورة الورشة.'));
      if(turn!==revision || file!==getFile())return;
      showImage(blob);
      hint.textContent=tr('صورة الورشة جاهزة. انقر عليها لتكبيرها.');
    }catch(error){
      if(turn===revision)hint.textContent=error.name==='AbortError'?tr('انتهت مهلة التصيير في الورشة.'):error.message;
    }finally{
      clearTimeout(timer);
      if(active===controller){active=undefined;button.disabled=false;}
    }
  };
  window.addEventListener('pagehide',()=>{revision++;active?.abort();active=undefined;button.disabled=false;});
  return changed;
}
