import {segmentForeground,closeSegmentation} from './camera-segmentation.mjs';
const get=id=>document.getElementById(id),canvas=get('mask'),ctx=canvas.getContext('2d'),slots=new Map();
const views=[[0,'أمامي ٠°'],[45,'مائل ٤٥°'],[90,'جانبي ٩٠°'],[135,'مائل خلفي ١٣٥°']];
const labels=new Map(views),buttons=new Map(),format=new Intl.NumberFormat('ar',{maximumFractionDigits:1});
let angle=0,maskJob=null,cameraVersion=0,stream=null,worker=null,file=null,fileURL=null,pen=255,drag=null;
let cursor={x:0,y:0},frame=null,provisional=false;
const say=message=>get('status').textContent=message;
const enhanced=get('enhanced');
enhanced.checked=typeof Worker==='function'&&typeof WebAssembly==='object'&&!navigator.connection?.saveData&&
  (navigator.hardwareConcurrency||4)>=4&&(navigator.deviceMemory||4)>=4;
try{const preference=localStorage.getItem('mark-scan-enhanced');if(preference!==null)enhanced.checked=preference==='1';}catch{}
enhanced.onchange=()=>{try{localStorage.setItem('mark-scan-enhanced',enhanced.checked?'1':'0');}catch{}};
function showSteps(){
  const reviewed=slots.size>0&&[...slots.values()].every(v=>v.mask.some(Boolean));
  const measured=get('width').valueAsNumber>=1&&(get('depth').valueAsNumber>=1||slots.has(90));
  const done=[slots.has(0),reviewed,measured||Boolean(file&&provisional)||Boolean(worker),Boolean(file)];
  [...get('steps').children].forEach((li,i)=>{
    li.style.fontWeight=i===done.indexOf(false)?'700':'400';
    li.setAttribute('aria-current',i===done.indexOf(false)?'step':'false');
    let state=li.querySelector('small');if(!state){state=document.createElement('small');li.append(state);}
    state.textContent=done[i]?' ✓':'';
  });
}
let stabilityTimer=0;
function stopCamera(){
  clearTimeout(stabilityTimer);
  cameraVersion++;for(const track of stream?.getTracks()||[])track.stop();stream=null;
  get('live').srcObject=null;get('live').hidden=true;get('snap').hidden=get('stop').hidden=true;get('camera').hidden=false;
}
function closeFrame(){frame?.remove();frame=null;if(get('viewer').open)get('viewer').close();}
function clearResult(){
  get('scan-stage').replaceChildren();provisional=false;closeFrame();if(fileURL)URL.revokeObjectURL(fileURL);file=fileURL=null;
  get('result').hidden=true;get('share-model').hidden=true;get('summary').textContent='';get('download').removeAttribute('href');
  window.dispatchEvent(new Event('mark-scan-model-clear'));
  showSteps();
}
function stopBuild(){worker?.terminate();worker=null;get('cancel').hidden=get('progress').hidden=true;get('build').disabled=false;}
function invalidate(){stopBuild();clearResult();}
function cancelMask(){maskJob?.controller.abort();maskJob=null;}
function paint(){
  const v=slots.get(angle);
  window.dispatchEvent(new Event('mark-scan-cutout-change'));
  showSteps();
  for(const [a,b] of buttons){b.setAttribute('aria-pressed',String(a===angle));b.dataset.filled=String(slots.has(a));}
  canvas.hidden=!v||!!stream;get('empty').hidden=!!v||!!stream;
  get('edit').hidden=!v||!!stream;get('remove').hidden=!v;get('undo').disabled=!v?.undo.length;
  if(!v||stream)return;
  get('review').textContent=v.reviewed?'حدود الزاوية مؤكّدة ✓':'تأكيد حدود هذه الزاوية';
  canvas.width=v.width;canvas.height=v.height;
  canvas.style.width='min(100%, '+(48*v.width/v.height)+'dvh, 38rem)';
  const overlay=new ImageData(new Uint8ClampedArray(v.rgba),v.width,v.height);
  for(let p=0;p<v.mask.length;p++)if(v.mask[p]){
    const i=p*4;overlay.data[i]=.65*overlay.data[i];overlay.data[i+1]=.65*overlay.data[i+1]+64;overlay.data[i+2]=.65*overlay.data[i+2]+60;
  }
  ctx.putImageData(overlay,0,0);
}
for(const [a,label] of views){
  const b=document.createElement('button');b.type='button';b.textContent=label;buttons.set(a,b);get('slots').append(b);
  b.onclick=()=>{if(a===angle)return;cancelMask();stopCamera();angle=a;drag=null;say('');paint();};
}
async function readRaster(source,w,h){
  if(!w||!h||w*h>80e6)throw Error('SIZE');
  const ratio=Math.min(1,224/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio));
  const context=c.getContext('2d',{willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,c.width,c.height);context.drawImage(source,0,0,c.width,c.height);
  return context.getImageData(0,0,c.width,c.height);
}
async function importImage(loadRaster){
  cancelMask();const job=new AbortController();maskJob={controller:job,loadRaster};
  invalidate();say('جارٍ تحديد حدود القطعة على جهازك…');
  try{
    const data=await loadRaster();if(job.signal.aborted)return;
    let mask;
    if(enhanced.checked){
      say('جارٍ تجهيز العزل المحسّن على جهازك…');
      const neural=new AbortController(),abort=()=>neural.abort();
      job.signal.addEventListener('abort',abort,{once:true});
      const timeout=setTimeout(abort,18000);
      try{
        const result=await Promise.race([
          import('./neural-foreground.mjs?v=522').then(({neuralForeground})=>{
            if(neural.signal.aborted)throw new DOMException('Aborted','AbortError');
            return neuralForeground(data,{signal:neural.signal});
          }),
          new Promise((_,reject)=>neural.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}))
        ]);
        if(result.mask?.length===data.width*data.height&&result.mask.some(v=>!v))mask=result.mask;
      }catch{if(job.signal.aborted)return;}
      finally{clearTimeout(timeout);job.signal.removeEventListener('abort',abort);}
      if(job.signal.aborted)return;
      if(!mask?.some(Boolean))say('تجري متابعة العزل بالطريقة المحلية السريعة…');
    }
    try{if(!mask?.some(Boolean))({mask}=await segmentForeground(data,{signal:job.signal}));}
    catch{if(job.signal.aborted)return;mask=new Uint8Array(data.width*data.height);}
    if(job.signal.aborted)return;
    slots.set(angle,{angle,width:data.width,height:data.height,rgba:data.data,mask,undo:[]});
    cursor={x:data.width/2,y:data.height/2};paint();
    if(mask.some(Boolean)&&slots.has(0)){
      maskJob=null;buildModel();
    }else say(mask.some(Boolean)?'أضف الصورة الأمامية عند ٠° لبدء البناء.':'تعذّر عزل القطعة تلقائيًا. حدّدها بفرشاة الإضافة أو اختر صورة بخلفية أوضح.');
  }catch{if(!job.signal.aborted)say('تعذّر قراءة الصورة. اختر صورة JPEG أو PNG أو WebP أصغر من ١٦ ميغابايت.');}
  finally{if(maskJob?.controller===job)maskJob=null;}
}
get('pick').onclick=()=>get('image').click();
get('image').onchange=()=>{
  const f=get('image').files[0];get('image').value='';if(!f)return;stopCamera();paint();
  importImage(async()=>{
    if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>16*1024*1024)throw Error('SIZE');
    const url=URL.createObjectURL(f),img=new Image();
    try{img.src=url;await img.decode();return await readRaster(img,img.naturalWidth,img.naturalHeight);}finally{URL.revokeObjectURL(url);}
  });
};
// Sample a tiny luminance image while the user lines up the item.
function captureWhenSteady(video,ticket){
  const sample=document.createElement('canvas');sample.width=32;sample.height=24;
  const g=sample.getContext('2d',{willReadFrequently:true}),started=performance.now();
  if(!g)return;
  let previous=null,steadySince=0;
  function check(){
    if(ticket!==cameraVersion||!stream||document.hidden)return;
    const now=performance.now();
    if(now-started>30000){say('حرّك الكاميرا نحو القطعة واضغط التقاط عندما تكون جاهزًا.');return;}
    if(video.readyState>=2)try{
      g.drawImage(video,0,0,32,24);const pixels=g.getImageData(0,0,32,24).data;
      const values=new Uint8Array(768);let sum=0,squared=0,change=0;
      for(let i=0;i<values.length;i++){
        const n=i*4,y=(pixels[n]+2*pixels[n+1]+pixels[n+2])>>2;
        values[i]=y;sum+=y;squared+=y*y;if(previous)change+=Math.abs(y-previous[i]);
      }
      const mean=sum/values.length;
      const stable=previous&&mean>12&&mean<244&&squared/values.length-mean*mean>110&&change/values.length<3;
      steadySince=stable?(steadySince||now):0;previous=values;
      if(steadySince&&now-steadySince>=1500){get('snap').click();return;}
    }catch{return;}
    stabilityTimer=setTimeout(check,220);
  }
  stabilityTimer=setTimeout(check,350);
}
get('camera').onclick=async()=>{
  cancelMask();stopCamera();const ticket=cameraVersion;say('بانتظار الكاميرا…');get('camera').hidden=true;get('stop').hidden=false;
  try{
    const device=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
    if(ticket!==cameraVersion){device.getTracks().forEach(t=>t.stop());return;}
    stream=device;const video=get('live');video.srcObject=device;video.hidden=false;paint();await video.play();if(ticket!==cameraVersion)return;
    get('snap').hidden=false;say('ضع القطعة كاملة في الإطار وثبّت الهاتف قليلًا لالتقاط '+labels.get(angle)+' تلقائيًا.');captureWhenSteady(video,ticket);
  }catch(error){if(ticket===cameraVersion){
    stopCamera();paint();
    const messages={NotAllowedError:'إذن الكاميرا مرفوض. اسمح بالكاميرا أو اختر صورة من الجهاز.',NotFoundError:'لم يعثر الجهاز على كاميرا. يمكنك اختيار صورة.',NotReadableError:'الكاميرا مشغولة. أغلق التطبيق الذي يستخدمها أو اختر صورة.'};
    say(messages[error.name]||'تعذّر تشغيل الكاميرا في هذا المتصفح. يمكنك اختيار صورة من الجهاز.');
  }}
};
get('stop').onclick=()=>{stopCamera();paint();say('');};
get('snap').onclick=()=>{const v=get('live');if(!v.videoWidth)return;const data=readRaster(v,v.videoWidth,v.videoHeight);stopCamera();paint();importImage(()=>data);};
get('remove').onclick=()=>{cancelMask();stopCamera();invalidate();slots.delete(angle);paint();say('حُذفت الصورة من هذه الزاوية.');};
for(const [id,value] of [['add',255],['erase',0]])get(id).onclick=()=>{pen=value;get('add').setAttribute('aria-pressed',String(!!pen));get('erase').setAttribute('aria-pressed',String(!pen));};
function checkpoint(v){if(v.undo.length===6)v.undo.shift();v.undo.push(v.mask.slice());v.reviewed=false;invalidate();}
function brush(v,x,y){
  const r=Number(get('brush').value);
  for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(v.height-1,y+r);j++)for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(v.width-1,x+r);i++)
    if((i-x)**2+(j-y)**2<=r*r)v.mask[j*v.width+i]=pen;
}
function brushAt(e){
  const v=slots.get(angle),rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*v.width/rect.width,y=(e.clientY-rect.top)*v.height/rect.height;
  const steps=drag?.last?Math.max(1,Math.ceil(Math.hypot(x-drag.last.x,y-drag.last.y)/Number(get('brush').value))):1;
  const start=drag.last||{x,y};for(let s=1;s<=steps;s++)brush(v,start.x+(x-start.x)*s/steps,start.y+(y-start.y)*s/steps);
  cursor=drag.last={x,y};paint();
}
canvas.onpointerdown=e=>{const v=slots.get(angle);if(!v||drag||e.button!==0)return;checkpoint(v);drag={id:e.pointerId};canvas.setPointerCapture(e.pointerId);brushAt(e);};
canvas.onpointermove=e=>{if(drag?.id===e.pointerId)brushAt(e);};
canvas.onlostpointercapture=()=>{drag=null;};
canvas.onkeydown=e=>{
  const v=slots.get(angle);if(!v)return;const shift=e.shiftKey?10:2;
  const delta={ArrowUp:[0,-shift],ArrowDown:[0,shift],ArrowLeft:[-shift,0],ArrowRight:[shift,0]}[e.key];
  if(delta){e.preventDefault();cursor.x=Math.min(v.width-1,Math.max(0,cursor.x+delta[0]));cursor.y=Math.min(v.height-1,Math.max(0,cursor.y+delta[1]));}
  else if(e.key===' '){e.preventDefault();checkpoint(v);brush(v,cursor.x,cursor.y);}else return;
  paint();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cursor.x,cursor.y,Number(get('brush').value),0,Math.PI*2);ctx.stroke();
};
get('undo').onclick=()=>{const v=slots.get(angle);if(!v?.undo.length)return;invalidate();v.mask=v.undo.pop();v.reviewed=false;paint();};
get('review').onclick=()=>{const v=slots.get(angle);if(!v)return;if(!v.mask.some(Boolean)){say('أضف حدود القطعة قبل تأكيد هذه الزاوية.');return;}v.reviewed=true;paint();say('تمت مراجعة زاوية '+labels.get(angle)+'؛ يمكنك تعديلها في أي وقت.');};
for(const id of ['width','depth'])get(id).oninput=()=>{invalidate();say('');};
const errors={INVALID_MASK:'إحدى الحدود فارغة أو تغطّي الصورة كلها. راجع الأقنعة قبل البناء.',NEED_DEPTH:'أدخل العمق المقاس أو أضف صورة جانبية عند ٩٠°، وراجع تناسب أبعاد الصور.',EMPTY_HULL:'الزوايا غير متوافقة. راجع محاذاة الصور وحدودها.',COMPLEX_MASK:'تحتوي الحدود على تفاصيل متناثرة كثيرة. امسح الخلفية ثم أعد البناء.'};
get('build').onclick=buildModel;
function buildModel(){
  if(maskJob){say('انتظر اكتمال تحديد الحدود.');return;}
  if(!slots.has(0)){say('أضف صورة أمامية عند ٠° أولًا.');buttons.get(0).focus();return;}
  const width=get('width'),depth=get('depth');
  if(width.validity.badInput||(width.value&&!width.checkValidity())){say('أدخل العرض الحقيقي بالسنتيمتر، بين ١ و١٥٠٠.');width.focus();return;}
  if(!depth.checkValidity()){say(errors.NEED_DEPTH);depth.focus();return;}
  invalidate();stopCamera();paint();let job;
  try{job=new Worker(new URL('./camera-reconstruction-worker.mjs?v=522',import.meta.url),{type:'module'});}catch{say('تعذّر تشغيل معالج المجسّم في هذا المتصفح.');return;}
  worker=job;const estimate=!width.value||(!depth.value&&!slots.has(90));showSteps();get('build').disabled=true;get('progress').hidden=get('cancel').hidden=false;get('progress').value=0;say('جارٍ بناء السطح من أقنعة القطعة…');
  job.onerror=()=>{if(worker===job){stopBuild();say('تعذّر إكمال بناء المجسّم.');}};
  job.onmessage=e=>{
    if(worker!==job)return;
    if(e.data.progress!=null){get('progress').value=e.data.progress;return;}
    stopBuild();if(e.data.error){say(errors[e.data.error]||'تعذّر بناء المجسّم. راجع الأبعاد والصور.');return;}
    const {buffer,dimensions,method,views:count}=e.data;
    provisional=estimate;file=new File([buffer],estimate?'mark-camera-unscaled-preview.glb':'mark-camera-scan.glb',{type:'model/gltf-binary'});fileURL=URL.createObjectURL(file);
    showSteps();
    get('download').href=fileURL;
    try{get('share-model').hidden=!navigator.canShare?.({files:[file]});}catch{get('share-model').hidden=true;}
    get('download').download=file.name;get('result').hidden=false;get('preview').hidden=estimate;const dims=[dimensions.widthM,dimensions.depthM,dimensions.heightM].map(n=>format.format(n*100)).join(' × ');
    const mode=method==='silhouette-extrusion'?'مقطع أمامي ممتد بعمق مُدخل':'غلاف تقريبي من '+format.format(count)+' زوايا';
    get('summary').textContent=estimate?'معاينة شكلية بمقياس تقديري. للعرض في غرفتك بمقاس القطعة، أدخل عرضها وعمقها أو أضف صورة جانبية مع عرض مقاس.':mode+' · العرض × العمق × الارتفاع: '+dims+' سم.';say('المجسّم جاهز للمعاينة والتنزيل.');
    const shown=file,model=document.createElement('model-viewer');
    model.alt='معاينة شكل القطعة';model.setAttribute('loading','eager');model.setAttribute('camera-controls','');model.setAttribute('touch-action','pan-y');model.setAttribute('src',fileURL);
    get('scan-stage').replaceChildren(model);
    import('./vendor/model-viewer-4.4.0/model-viewer.min.js').catch(()=>{
      if(shown===file){model.remove();say('أصبح ملف GLB جاهزًا للتنزيل. تعذّر تشغيل المعاينة على هذا المتصفح.');}
    });
    if(!estimate)window.dispatchEvent(new CustomEvent('mark-scan-model-ready',{detail:{file,dimensions,method,views:count}}));
  };
  job.postMessage({views:[...slots.values()].map(({angle,width,height,rgba,mask})=>({angle,width,height,rgba,mask})),widthM:width.value?width.valueAsNumber/100:1,depthM:depth.value?depth.valueAsNumber/100:null,estimate});
};
get('share-model').onclick=async()=>{
  const current=file,button=get('share-model');
  if(!current||button.disabled)return;
  button.disabled=true;
  try{await navigator.share({files:[current],title:provisional?'معاينة تقريبية بلا مقياس':'مجسّم القطعة'});}
  catch(error){if(error.name!=='AbortError'&&file===current)say('تعذّرت المشاركة. يمكنك تنزيل ملف GLB من هنا.');}
  finally{button.disabled=false;}
};
get('cancel').onclick=()=>{stopBuild();say('أُلغي البناء. صورك جاهزة لإعادة المحاولة.');};
get('preview').onclick=()=>{if(!file)return;closeFrame();frame=document.createElement('iframe');frame.title='معاينة المجسّم';frame.allow='camera; xr-spatial-tracking; fullscreen';frame.referrerPolicy='no-referrer';frame.src='./model-preview.html?source=camera';get('viewer').append(frame);get('viewer').showModal();};
window.addEventListener('message',event=>{if(file&&location.origin!=='null'&&get('viewer').open&&event.origin===location.origin&&event.source===frame?.contentWindow&&event.data?.type==='mark-model-preview-ready')event.source.postMessage({type:'mark-model-preview-file',file},location.origin);});
get('viewer').addEventListener('close',()=>{if(!get('viewer').open){frame?.remove();frame=null;}});get('close').onclick=closeFrame;
window.MarkCameraScan=Object.freeze({async currentCutout(){
  const v=slots.get(angle);if(!v||maskJob)return null;
  let left=v.width,right=-1,top=v.height,bottom=-1;
  for(let y=0;y<v.height;y++)for(let x=0;x<v.width;x++)if(v.mask[y*v.width+x]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  if(right<left)return null;
  const c=document.createElement('canvas');c.width=right-left+1;c.height=bottom-top+1;
  const g=c.getContext('2d'),cut=g.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const dest=4*(y*c.width+x),src=(top+y)*v.width+left+x;
    if(v.mask[src]){cut.data.set(v.rgba.subarray(4*src,4*src+3),dest);cut.data[dest+3]=255;}
  }
  g.putImageData(cut,0,0);return new Promise(ok=>c.toBlob(ok,'image/png'));
}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();paint();}});
let suspended=null;
window.addEventListener('pagehide',event=>{
  if(event.persisted){
    // Completed angles and the downloadable Blob URL belong to this history entry.
    suspended??={loadRaster:maskJob?.loadRaster,rebuild:Boolean(worker)};
  }else{
    suspended=null;clearResult();slots.clear();
  }
  drag=null;cancelMask();stopCamera();stopBuild();closeSegmentation();
});
window.addEventListener('pageshow',event=>{
  if(!event.persisted||!suspended)return;
  const work=suspended;suspended=null;paint();
  if(work.loadRaster)void importImage(work.loadRaster);
  else if(work.rebuild)buildModel();
});
paint();
