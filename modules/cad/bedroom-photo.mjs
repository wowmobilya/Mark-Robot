const width=1440, height=1200;
const light=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url);
const copy={
  en:['Save studio photo','Rendering your design…','Studio photo downloaded · 1440 × 1200','The design changed. Take a new photo.','Could not render the photo. Try again.'],
  ar:['تنزيل صورة الاستوديو','جارٍ تصوير تصميمك…','تم تنزيل صورة الاستوديو · 1440 × 1200','تغيّر التصميم أثناء التصوير. التقط صورة جديدة.','تعذّر تصوير التصميم. أعد المحاولة.'],
  tr:['Stüdyo fotoğrafını indir','Tasarımınız işleniyor…','Stüdyo fotoğrafı indirildi · 1440 × 1200','Tasarım değişti. Yeni bir fotoğraf çekin.','Fotoğraf oluşturulamadı. Tekrar deneyin.'],
  fr:['Télécharger la photo studio','Rendu du projet en cours…','Photo studio téléchargée · 1440 × 1200','Le projet a changé. Prenez une nouvelle photo.','Échec du rendu. Réessayez.'],
  ru:['Скачать студийное фото','Визуализация проекта…','Студийное фото скачано · 1440 × 1200','Проект изменился. Сделайте новое фото.','Не удалось создать фото. Попробуйте ещё раз.']
};
function whileActive(promise,signal) {
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
    function abort(){reject(signal.reason);}
    signal.addEventListener('abort',abort,{once:true});
    promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}
const nextFrame=signal=>whileActive(new Promise(resolve=>requestAnimationFrame(resolve)),signal);
function encode(canvas) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PHOTO_ENCODE')),'image/png'));
}

async function studioImage(parts,core,doc,signal) {
  const [,render]=await whileActive(Promise.all([
    import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),
    import('./bedroom-realistic.mjs?v=539')
  ]),signal);
  const maps=await Promise.all(render.wardrobeWoodKeys(parts).map(async key=>[key,await render.loadWardrobeTextureSet(key,signal)]));
  const hdr=await fetch(light,{signal,mode:'same-origin',redirect:'error',cache:'force-cache'});
  if(!hdr.ok)throw Error('PHOTO_LIGHT');
  await hdr.arrayBuffer();
  signal.throwIfAborted();
  const glb=render.makeRealisticWardrobeGlb(parts,core,new Map(maps),false);
  const model=doc.createElement('model-viewer');
  const src=URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}));
  try{
    model.inert=true;model.tabIndex=-1;model.setAttribute('aria-hidden','true');
    model.dataset.wardrobePhotoRenderer='';
    // Keep this layer in the viewport so model-viewer renders it while the live editor remains interactive.
    model.style.cssText='display:block;position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1;';
    const pixelRatio=window.devicePixelRatio||1;
    function size(scale) {
      model.style.width=Math.ceil(width*scale/pixelRatio)+'px';model.style.height=Math.ceil(height*scale/pixelRatio)+'px';
    }
    size(1);
    for(const [name,value] of Object.entries({
      loading:'eager','interaction-prompt':'none','environment-image':light.href,
      'camera-orbit':(parts.some(p=>p.wardrobeRun==='return')?'207':'158')+'deg 82deg auto',
      'field-of-view':'27deg','tone-mapping':'aces',exposure:'1.04','shadow-intensity':'1.05','shadow-softness':'.83'
    }))model.setAttribute(name,value);
    const ready=new Promise((resolve,reject)=>{
      model.addEventListener('load',resolve,{once:true,signal});
      model.addEventListener('error',()=>reject(Error('PHOTO_RENDER')),{once:true,signal});
    });
    doc.body.append(model);model.src=src;
    await whileActive(ready,signal);
    model.jumpCameraToGoal();
    let scale=1;
    for(let pass=0;pass<2;pass++){
      await nextFrame(signal);await nextFrame(signal);await nextFrame(signal);
      const layer=await whileActive(model.toBlob({mimeType:'image/png'}),signal);
      const image=await createImageBitmap(layer);
      try{
        signal.throwIfAborted();
        if(image.width<width||image.height<height){
          if(pass===1)throw Error('PHOTO_RESOLUTION');
          scale*=Math.max(width/image.width,height/image.height)*1.02;
          size(scale);continue;
        }
        const sample=doc.createElement('canvas');sample.width=sample.height=24;
        const probe=sample.getContext('2d',{willReadFrequently:true});probe.drawImage(image,0,0,24,24);
        if(!probe.getImageData(0,0,24,24).data.some((v,i)=>i%4===3&&v>190))throw Error('PHOTO_EMPTY');
        const canvas=doc.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d');
        const background=ctx.createRadialGradient(width*.42,height*.28,0,width*.5,height*.5,width*.85);
        background.addColorStop(0,'#faf8f3');background.addColorStop(.7,'#eae6dd');background.addColorStop(1,'#d9d3c9');
        ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
        ctx.drawImage(image,0,0,width,height);
        return await whileActive(encode(canvas),signal);
      } finally {image.close();}
    }
  } finally {model.remove();URL.revokeObjectURL(src);}
}

const rayCopy={
  en:['Ray-traced studio photo · 960 × 800','Preparing studio lighting…','Rendering studio photo','Cancel render','Render cancelled.','Studio photo downloaded · 960 × 800'],
  ar:['صورة استوديو بتتبّع الأشعة · 960 × 800','جارٍ تجهيز إضاءة الاستوديو…','جارٍ تصيير صورة الاستوديو','إلغاء التصيير','أُلغي التصيير.','تم تنزيل صورة الاستوديو · 960 × 800'],
  tr:['Işın izlemeli stüdyo fotoğrafı · 960 × 800','Stüdyo ışıkları hazırlanıyor…','Stüdyo fotoğrafı işleniyor','İşlemeyi iptal et','İşleme iptal edildi.','Stüdyo fotoğrafı indirildi · 960 × 800'],
  fr:['Photo studio par lancer de rayons · 960 × 800','Préparation de l’éclairage…','Rendu de la photo studio','Annuler le rendu','Rendu annulé.','Photo studio téléchargée · 960 × 800'],
  ru:['Студийное фото с трассировкой · 960 × 800','Подготовка студийного света…','Визуализация фото','Отменить рендеринг','Рендеринг отменён.','Студийное фото скачано · 960 × 800']
};
export function mountWardrobePhoto(host,{lang,getParts,getCore,getName}) {
  const doc=host.ownerDocument,labels=copy[lang]||copy.en,ray=rayCopy[lang]||rayCopy.en;
  function makeButton(text){const el=doc.createElement('button');el.type='button';el.className='cad-button';el.textContent=text;return el;}
  const button=makeButton(labels[0]),traced=makeButton(ray[0]),cancel=makeButton(ray[3]),status=doc.createElement('p');
  button.dataset.wardrobePhoto='';traced.dataset.wardrobePhotoRays='';cancel.dataset.wardrobePhotoCancel='';cancel.hidden=true;
  status.className='cad-status';status.setAttribute('role','status');status.hidden=true;
  host.append(button,traced,cancel,status);
  let active=null,disposed=false;
  async function capture(highQuality){
    if(active||disposed)return;
    const job=new AbortController();active=job;
    const timeout=setTimeout(()=>job.abort(Error('PHOTO_TIMEOUT')),highQuality?120000:45000);
    const current=highQuality?traced:button;
    button.disabled=traced.disabled=true;cancel.hidden=!highQuality;current.setAttribute('aria-busy','true');status.hidden=false;status.textContent=highQuality?ray[1]:labels[1];
    try{
      const parts=getParts(),name=getName?.()||'Wardrobe',snapshot=JSON.stringify(parts);
      if(!parts?.length)throw Error('PHOTO_EMPTY');
      let blob;
      if(highQuality){
        const {renderStudioRays}=await import('./bedroom-photo-ray.mjs?v=539');job.signal.throwIfAborted();
        let last=-1;
        blob=await renderStudioRays(JSON.parse(snapshot),getCore(),doc,job.signal,value=>{
          const step=Math.floor(value/10)*10;if(step!==last){status.textContent=ray[2]+' · '+step+'%';last=step;}
        });
      }else blob=await studioImage(JSON.parse(snapshot),getCore(),doc,job.signal);
      const {wardrobeFilename}=await import('./bedroom-design-file.mjs?v=538');
      job.signal.throwIfAborted();
      if(disposed||!host.isConnected)return;
      if(JSON.stringify(getParts())!==snapshot||(getName?.()||'Wardrobe')!==name){status.textContent=labels[3];return;}
      const link=doc.createElement('a'),url=URL.createObjectURL(blob);
      link.href=url;link.download=wardrobeFilename(name)+(highQuality?'-studio-ray.png':'-studio.png');host.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
      status.textContent=highQuality?ray[5]:labels[2];
    }catch{if(!disposed&&host.isConnected)status.textContent=job.signal.reason?.message==='PHOTO_CANCEL'?ray[4]:labels[4];}
    finally{
      clearTimeout(timeout);active=null;
      if(!disposed){button.disabled=traced.disabled=false;cancel.hidden=true;current.removeAttribute('aria-busy');}
    }
  }
  button.onclick=()=>capture(false);traced.onclick=()=>capture(true);cancel.onclick=()=>active?.abort(Error('PHOTO_CANCEL'));
  return {dispose(){disposed=true;active?.abort();for(const el of [button,traced,cancel,status]){el.onclick=null;el.remove();}}};
}
