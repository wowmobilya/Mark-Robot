const labels={
 ar:['اختر صفحة من الدليل','اختر لقطة من الفيديو','الصفحة','الزمن (ثانية)','استخدم في الرسم','إلغاء','تعذّر فتح هذا الملف.'],
 en:['Choose a manual page','Choose a video frame','Page','Time (seconds)','Use for drawing','Cancel','Could not open this file.'],
 tr:['Kılavuz sayfası seç','Video karesi seç','Sayfa','Süre (saniye)','Çizimde kullan','İptal','Dosya açılamadı.'],
 fr:['Choisir une page du manuel','Choisir une image vidéo','Page','Temps (secondes)','Utiliser pour le dessin','Annuler','Fichier illisible.'],
 ru:['Выбрать страницу руководства','Выбрать кадр видео','Страница','Время (секунды)','Использовать для чертежа','Отмена','Не удалось открыть файл.']
};
const base=new URL('../../vendor/pdfjs/',import.meta.url);
export function traceMedia(file){
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name))return 'pdf';
 if(file.type.startsWith('video/')||/\.(mp4|m4v|mov|webm|ogv)$/i.test(file.name))return 'video';
 return '';
}
export async function selectTraceImage(file,{lang='en',host=document.body,signal}={}){
 const kind=traceMedia(file);if(!kind)return file;
 if(signal?.aborted)return null;
 const t=labels[lang]||labels.en,create=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value||''});
 const dialog=create('dialog'),heading=create('h3',t[kind==='pdf'?0:1]),label=create('label',t[kind==='pdf'?2:3]+' '),input=create('input'),status=create('output');
 const media=create(kind==='pdf'?'canvas':'video'),use=create('button',t[4]),cancel=create('button',t[5]);
 dialog.className='mark-trace-source';dialog.style.cssText='box-sizing:border-box;width:min(94vw,700px);max-height:90dvh;overflow:auto;padding:1em';
 dialog.setAttribute('aria-label',heading.textContent);media.style.cssText='display:block;max-width:100%;max-height:55dvh;margin:.5em auto;object-fit:contain';
 input.type='number';input.disabled=true;input.step=kind==='pdf'?'1':'0.01';input.min=kind==='pdf'?'1':'0';input.value=input.min;
 use.type=cancel.type='button';use.disabled=true;status.setAttribute('role','status');
 label.append(input);dialog.append(heading,label,status,media,use,cancel);host.append(dialog);dialog.showModal();
 return new Promise(resolve=>{
  let closed=false,pdfTask,pdf,paint,url,version=0,pageNumber=0,exporting=false;
  const stop=()=>finish(null);
  function finish(result){
   if(closed)return;closed=true;version++;signal?.removeEventListener('abort',stop);paint?.cancel();pdfTask?.destroy().catch(()=>{});
   if(kind==='video'){media.pause();media.removeAttribute('src');media.load();URL.revokeObjectURL(url);}
   dialog.remove();resolve(result);
  }
  cancel.onclick=stop;dialog.addEventListener('cancel',stop);dialog.addEventListener('close',stop);signal?.addEventListener('abort',stop,{once:true});
  function failed(){if(!closed){use.disabled=true;status.textContent=t[6];}}
  function size(w,h){const ratio=Math.min(1,2200/Math.max(w,h));return [Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio))];}
  async function page(){
   const id=++version;use.disabled=true;const prev=paint;
   if(prev){prev.cancel();try{await prev.promise;}catch{}}
   if(!pdf||closed||id!==version||!input.checkValidity()||!input.value)return;
   try{const n=input.valueAsNumber,doc=await pdf.getPage(n);if(id!==version||closed)return;
    const view=doc.getViewport({scale:1}),scale=Math.min(2,2200/Math.max(view.width,view.height)),vp=doc.getViewport({scale});
    media.width=Math.ceil(vp.width);media.height=Math.ceil(vp.height);
    paint=doc.render({canvasContext:media.getContext('2d'),viewport:vp});await paint.promise;
    if(id===version&&!closed){pageNumber=n;status.textContent=n+' / '+pdf.numPages;use.disabled=false;}
   }catch{if(id===version)failed();}
  }
  if(kind==='pdf'){
   input.oninput=page;
   (async()=>{const lib=await import(new URL('pdf.min.mjs',base));if(closed)return;
    lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
    const data=await file.arrayBuffer();if(closed)return;
    pdfTask=lib.getDocument({data,isEvalSupported:false,enableXfa:false,standardFontDataUrl:new URL('standard_fonts/',base).href,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,wasmUrl:new URL('wasm/',base).href});
    pdf=await pdfTask.promise;if(closed)return;input.max=String(pdf.numPages);input.disabled=false;await page();
   })().catch(failed);
  }else{
   media.controls=true;media.playsInline=true;media.preload='auto';media.muted=true;
   media.onloadedmetadata=()=>{if(Number.isFinite(media.duration))input.max=String(media.duration);input.disabled=false;};
   media.onloadeddata=media.onseeked=()=>{if(!closed&&!exporting){input.value=String(Number(media.currentTime.toFixed(3)));use.disabled=false;}};
   media.onseeking=()=>{use.disabled=true;};
   media.ontimeupdate=()=>{if(!media.paused&&document.activeElement!==input)input.value=String(Number(media.currentTime.toFixed(3)));};
   input.oninput=()=>{media.pause();use.disabled=true;if(input.value&&input.checkValidity()){const seconds=input.valueAsNumber;
    if(Math.abs(media.currentTime-seconds)<.0001)use.disabled=media.readyState<2;else media.currentTime=seconds;}};
   media.onerror=failed;url=URL.createObjectURL(file);media.src=url;
  }
  use.onclick=async()=>{
   if(use.disabled||exporting)return;exporting=true;use.disabled=true;
   try{let canvas=media,suffix='page-'+pageNumber;
    if(kind==='video'){media.pause();canvas=create('canvas');[canvas.width,canvas.height]=size(media.videoWidth,media.videoHeight);
     canvas.getContext('2d').drawImage(media,0,0,canvas.width,canvas.height);suffix='frame-'+Math.round(media.currentTime*1000)+'ms';}
    const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error();
    finish(new File([blob],file.name.replace(/\.[^.]+$/,'')+'-'+suffix+'.png',{type:'image/png'}));
   }catch{exporting=false;failed();}
  };
 });
}
