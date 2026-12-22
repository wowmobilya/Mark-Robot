import {mountStillGallery} from './bedroom-photo-gallery.mjs?v=596';
const roomCopy={
  en:['Preview room photo · 4K','Open the 3D room view and wait for it to load.','Room photo ready · 3840 × 2160'],
  ar:['معاينة صورة الغرفة · 4K','افتح عرض الغرفة ثلاثي الأبعاد وانتظر ظهور الخزانة.','صورة الغرفة جاهزة · 3840 × 2160'],
  tr:['Oda fotoğrafını önizle · 4K','3B oda görünümünü açın ve yüklenmesini bekleyin.','Oda fotoğrafı hazır · 3840 × 2160'],
  fr:['Aperçu de la pièce · 4K','Ouvrez la vue 3D de la pièce et attendez son chargement.','Photo de la pièce prête · 3840 × 2160'],
  ru:['Просмотр фото комнаты · 4K','Откройте 3D-вид комнаты и дождитесь загрузки.','Фото комнаты готово · 3840 × 2160']
};
const light=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url);
const copy={
  en:['Preview studio photo','Rendering your design…','Studio photo ready · 1440 × 1200','The design changed. Take a new photo.','Could not render the photo. Try again.'],
  ar:['معاينة صورة الاستوديو','جارٍ تصوير تصميمك…','صورة الاستوديو جاهزة · 1440 × 1200','تغيّر التصميم أثناء التصوير. التقط صورة جديدة.','تعذّر تصوير التصميم. أعد المحاولة.'],
  tr:['Stüdyo fotoğrafını önizle','Tasarımınız işleniyor…','Stüdyo fotoğrafı hazır · 1440 × 1200','Tasarım değişti. Yeni bir fotoğraf çekin.','Fotoğraf oluşturulamadı. Tekrar deneyin.'],
  fr:['Aperçu de la photo studio','Rendu du projet en cours…','Photo studio prête · 1440 × 1200','Le projet a changé. Prenez une nouvelle photo.','Échec du rendu. Réessayez.'],
  ru:['Просмотр студийного фото','Визуализация проекта…','Студийное фото готово · 1440 × 1200','Проект изменился. Сделайте новое фото.','Не удалось создать фото. Попробуйте ещё раз.']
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

export function roomPhotoSettings(view,key,period,colors){
  const {theta,phi,radius}=view.getCameraOrbit(),{x,y,z}=view.getCameraTarget();
  const lighting=Object.fromEntries(['tone-mapping','environment-image','exposure','shadow-intensity','shadow-softness'].map(attr=>[attr,view.getAttribute(attr)]));
  if(Number.isFinite(view.exposure))lighting.exposure=String(view.exposure);
  if(Number.isFinite(view.shadowIntensity))lighting['shadow-intensity']=String(view.shadowIntensity);
  return {key,period,colors:key==='adaptive'&&colors?{wall:colors.wall,floor:colors.floor,...(colors.ceiling?{ceiling:colors.ceiling}:{})}:null,
    orbit:theta+'rad '+phi+'rad '+radius+'m',target:[x,y,z].map(v=>v+'m').join(' '),fov:view.getFieldOfView(),lighting};
}

// Limit each worker to one photo. Cached texture buffers stay owned by the
// editor, while the generated GLB transfers back without another copy.
export async function buildStillGeometry(parts,maps,room,signal,fallback){
  signal.throwIfAborted();
  if(typeof Worker!=='function')return fallback();
  let worker;
  try{worker=new Worker(new URL('./bedroom-still-worker.mjs?v=813',import.meta.url),{type:'module'});}
  catch{return fallback();}
  try{
    const result=await whileActive(new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>data?.geometry?resolve(data):reject(Error('PHOTO_RENDER'));
      worker.onmessageerror=()=>reject(Error('PHOTO_RENDER'));
      worker.onerror=event=>{event.preventDefault();resolve(null);};
      try{worker.postMessage({parts,maps,room});}catch{resolve(null);}
    }),signal);
    signal.throwIfAborted();
    if(!result)return fallback();
    if(room){room.bounds=result.bounds;room.finish=result.finish;}
    return result.geometry;
  }finally{
    worker.onmessage=worker.onmessageerror=worker.onerror=null;
    worker.terminate();
  }
}

export async function withStudioCamera(parts,core,doc,signal,roomPhoto,width,height,capture) {
  const [,render]=await whileActive(Promise.all([
    import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),
    import('./bedroom-realistic.mjs?v=596')
  ]),signal);
  const maps=await Promise.all(render.wardrobeWoodKeys(parts).map(async key=>[key,await render.loadWardrobeTextureSet(key,signal)]));
  const hdr=await fetch(light,{signal,mode:'same-origin',redirect:'error',cache:'force-cache'});
  if(!hdr.ok)throw Error('PHOTO_LIGHT');
  await hdr.arrayBuffer();
  signal.throwIfAborted();
  let architecture=null;
  if(roomPhoto){
    const {loadBedroomRoomMaps}=await import('./bedroom-room.mjs?v=595');
    architecture={maps:await loadBedroomRoomMaps(signal,roomPhoto.key,undefined,render.roomFinishFromParts(parts)),preset:roomPhoto.key,period:roomPhoto.period,colors:roomPhoto.colors};
  }
  const glb=await buildStillGeometry(parts,maps,architecture,signal,()=>
    render.makeRealisticWardrobeGlb(parts,core,new Map(maps),false,architecture,{panelLighting:!!roomPhoto}));
  signal.throwIfAborted();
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
    if(roomPhoto){
      for(const [key,value] of Object.entries(roomPhoto.lighting))if(value!==null)model.setAttribute(key,value);
      model.minCameraOrbit='auto 0deg 0.01m';model.maxCameraOrbit='auto 180deg 100m';
      model.minFieldOfView='2deg';model.maxFieldOfView='170deg';
      if(roomPhoto.orbit&&roomPhoto.target){
        model.cameraOrbit=roomPhoto.orbit;model.cameraTarget=roomPhoto.target;
      }else{
        // Frame the product inside the architectural shell even when the editor is showing a drawing.
        const {cabinet,corner,returnSide,radius}=architecture.bounds;
        model.cameraTarget=[(cabinet.minX+cabinet.maxX)/2,cabinet.height*.52,(cabinet.minZ+cabinet.maxZ)/2].map(v=>v+'m').join(' ');
        model.cameraOrbit=(corner?(returnSide==='right'?207:153):161)+'deg 85deg '+radius+'m';
        if(architecture.preset==='adaptive'){
          const {smartRoomLightProfile}=await import('./bedroom-smart-room.mjs?v=595');
          const profile=smartRoomLightProfile(architecture.finish),night=roomPhoto.period==='night';
          model.exposure=night?profile.nightExposure:profile.dayExposure;
          model.shadowIntensity=night?profile.nightShadow:profile.dayShadow;
        }
      }
    }
    const ready=new Promise((resolve,reject)=>{
      model.addEventListener('load',resolve,{once:true,signal});
      model.addEventListener('error',()=>reject(Error('PHOTO_RENDER')),{once:true,signal});
    });
    doc.body.append(model);model.src=src;
    await whileActive(ready,signal);
    if(roomPhoto){
      const correction=Math.max(1,model.getIdealAspect()/(width/height));
      model.fieldOfView=2*Math.atan(Math.tan(roomPhoto.fov*Math.PI/360)/correction)*180/Math.PI+'deg';
    }
    model.jumpCameraToGoal();
    return await capture(model,size,architecture?.bounds);
  } finally {model.remove();URL.revokeObjectURL(src);}
}

export async function studioImage(parts,core,doc,signal,roomPhoto,width=roomPhoto?3840:1440,height=roomPhoto?2160:1200) {
  return withStudioCamera(parts,core,doc,signal,roomPhoto,width,height,(model,size)=>captureFrame(model,size,doc,signal,width,height));
}

// model-viewer shares a renderer across scenes. Its adaptive GPU scale can
// drop again between measuring a short frame and resizing the next one.
// Request native pixels only while settling and copying the still frame.
const stillCaptures=new WeakMap();
async function nativeFrame(model,signal){
  const Viewer=model.constructor;
  let active=stillCaptures.get(Viewer);
  if(!active){
    // The bundled 4.4.0 getter can return undefined. Its default floor is 0.5.
    active={count:0,previous:Viewer.minimumRenderScale??.5};
    stillCaptures.set(Viewer,active);
    Viewer.minimumRenderScale=1;
  }
  active.count++;
  try{
    await nextFrame(signal);await nextFrame(signal);await nextFrame(signal);
    // toBlob copies pixels synchronously. Release the renderer in finally
    // before waiting on PNG encoding, including a slow or cancelled encoder.
    return whileActive(model.toBlob({mimeType:'image/png'}),signal);
  }finally{
    active.count--;
    if(active.count===0){
      Viewer.minimumRenderScale=active.previous;
      stillCaptures.delete(Viewer);
    }
  }
}

async function captureFrame(model,size,doc,signal,width,height,{horizontalCrop=1,elevation=false}={}){
  let scale=1;
  // Loading or resizing a shared WebGL canvas can first return its old
  // dimensions or a transparent buffer. Never use that frame as a size hint.
  for(let pass=0;pass<4;pass++){
    const layer=await nativeFrame(model,signal);
    const image=await createImageBitmap(layer);
    try{
      signal.throwIfAborted();
      if(image.width<width||image.height<height){
        if(pass===3)throw Error('PHOTO_RESOLUTION');
        if(pass===0)continue;
        const required=scale*Math.max(width/image.width,height/image.height);
        // The engine's smallest supported scale is 0.5. A stale 300x150
        // placeholder must not request a render target tens of thousands wide.
        if(required<=2.01&&scale===1){scale=required*1.02;size(scale);}
        continue;
      }
      const sample=doc.createElement('canvas');sample.width=sample.height=24;
      const probe=sample.getContext('2d',{willReadFrequently:true});probe.drawImage(image,0,0,24,24);
      if(!probe.getImageData(0,0,24,24).data.some((v,i)=>i%4===3&&v>190)){
        if(pass===3)throw Error('PHOTO_EMPTY');
        continue;
      }
      const canvas=doc.createElement('canvas');canvas.width=Math.max(1,Math.round(width*horizontalCrop));canvas.height=height;
      const ctx=canvas.getContext('2d');
      const background=ctx.createRadialGradient(canvas.width*.42,height*.28,0,canvas.width*.5,height*.5,Math.max(canvas.width,height)*.85);
      background.addColorStop(0,'#faf8f3');background.addColorStop(.7,'#eae6dd');background.addColorStop(1,'#d9d3c9');
      ctx.fillStyle=background;ctx.fillRect(0,0,canvas.width,height);
      // The CAD export reflects depth at the scene root. Its front camera
      // therefore projects CAD +X leftward; the dimensioned elevation uses +X right.
      if(elevation){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
      const inset=(1-horizontalCrop)/2;
      ctx.drawImage(image,inset*image.width,0,horizontalCrop*image.width,image.height,0,0,canvas.width,height);
      return await whileActive(encode(canvas),signal);
    } finally {image.close();}
  }
}

// Each physical run is photographed in its own local front elevation so a
// perpendicular wing or a closed door cannot obscure the buyer's selected bay.
export async function renderWardrobeDetails(parts,core,doc,signal,room,regions,{width=1080,height=900,contentRun,onPhoto}={}){
  if(!regions.length)return [];
  const [{planWardrobeContents},{rigidTransform}]=await whileActive(Promise.all([
    import('./bedroom-contents.mjs?v=592'),import('../../cad-face-sketch.mjs?v=350')
  ]),signal);
  const runs=new Set(parts.filter(p=>!p.id.startsWith('corner-')).map(p=>p.wardrobeRun||contentRun||'main'));
  const jobs=new Map(),photos=new Array(regions.length);
  for(const [index,region] of regions.entries()){
    const run=runs.size===1?[...runs][0]:region.run||'main';
    if(!runs.has(run))throw Error('REPORT_UNKNOWN_RUN');
    if(!jobs.has(run))jobs.set(run,[]);
    jobs.get(run).push({region,index});
  }
  for(const [run,shots] of jobs){
    const shown=parts.filter(p=>(p.wardrobeRun||contentRun||'main')===run&&!p.id.startsWith('corner-')&&!/^bay-\d+-door-\d+$/.test(p.wardrobeLocalId||p.id))
      .map(p=>({...p,id:p.wardrobeLocalId||p.id,wardrobeRun:run,pose:p.wardrobeLocalPose||p.pose,wardrobeRunAngle:0,previewContents:true}));
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity],panels=new Map();
    for(const p of shown){
      const transform=rigidTransform(p.pose),vertices=[];
      for(const point of core.partVertices(p))for(const z of [0,p.thickness??18]){
        const v=transform.point([...point,z]);vertices.push(v);
        for(let i=0;i<3;i++){low[i]=Math.min(low[i],v[i]);high[i]=Math.max(high[i],v[i]);}
      }
      if(/^upright-\d+$/.test(p.id))panels.set(Number(p.id.slice(8)),vertices);
    }
    const {items}=planWardrobeContents(shown);
    const origin=[(low[0]+high[0])/2,(low[1]+high[1])/2,low[2]];
    await withStudioCamera(shown,core,doc,signal,room,width,height,async(model,size)=>{
      model.minCameraOrbit='auto 1deg 0.01m';model.maxCameraOrbit='auto 179deg 100m';
      model.minFieldOfView='2deg';model.maxFieldOfView='170deg';
      const tan=Math.tan(37*Math.PI/360);
      const correction=Math.max(1,model.getIdealAspect()/(width/height));
      model.fieldOfView=2*Math.atan(tan/correction)*180/Math.PI+'deg';
      for(const {region,index} of shots){
        signal.throwIfAborted();
        const first=region.firstBay??region.bay??1,last=region.lastBay??region.bay??panels.size-1;
        if(!Number.isInteger(first)||!Number.isInteger(last)||last<first||!panels.has(first)||!panels.has(last+1))throw Error('REPORT_UNKNOWN_BAY');
        const ends=[...panels.get(first),...panels.get(last+1)];
        let x0=Math.min(...ends.map(v=>v[0])),x1=Math.max(...ends.map(v=>v[0]));
        let z0=low[2],z1=Math.min(high[2],Math.max(...ends.map(v=>v[2]))+18),targetY=low[1],nearestY=low[1];
        if(region.item||region.kind){
          const sample=region.item;
          const matches=items.filter(i=>i.bay>=first&&i.bay<=last&&i.kind===(sample?.kind||region.kind));
          const hero=sample?matches.find(i=>i.bay===sample.bay&&Math.abs(i.x-sample.x)<1&&Math.abs(i.z-sample.z)<1):matches[0];
          if(!hero)throw Error('REPORT_UNKNOWN_ITEM');
          const group=hero.kind==='hanging'?matches.filter(i=>i.bay===hero.bay&&Math.abs((i.z+i.height)-(hero.z+hero.height))<2&&Math.abs(i.x-hero.x)<300):[hero];
          x0=Math.min(...group.map(i=>i.x-i.width/2))-32;x1=Math.max(...group.map(i=>i.x+i.width/2))+32;
          z0=Math.min(...group.map(i=>i.z))-24;z1=Math.max(...group.map(i=>i.z+i.height))+42;
          targetY=hero.y;nearestY=Math.min(...group.map(i=>i.y-i.depth/2));
        }
        const cx=(x0+x1)/2,cz=(z0+z1)/2;
        model.cameraTarget=[(cx-origin[0])/1000,(cz-origin[2])/1000,(targetY-origin[1])/1000].map(n=>n+'m').join(' ');
        const radius=((targetY-nearestY)+Math.max((x1-x0)*height/width,z1-z0)*.55/tan)/1000;
        model.cameraOrbit='180deg 90deg '+radius+'m';model.jumpCameraToGoal();
        // A full-height pair often occupies only half of a square page. Restrict
        // that photograph to its physical front edges so adjacent bays cannot
        // be mistaken for part of the specified pair.
        const subset=!region.item&&!region.kind&&(first>1||last<panels.size-1);
        const fraction=subset?Math.min(1,(x1-x0)/1000/(2*radius*tan*width/height)):1;
        const photo=await captureFrame(model,size,doc,signal,width,height,{horizontalCrop:fraction,elevation:true});
        if(onPhoto)await onPhoto(photo,index);
        else photos[index]=photo;
      }
    });
  }
  return photos;
}

const rayCopy={
  en:['Ray-traced studio photo · 960 × 800','Preparing studio lighting…','Rendering studio photo','Cancel render','Render cancelled.'],
  ar:['صورة استوديو بتتبّع الأشعة · 960 × 800','جارٍ تجهيز إضاءة الاستوديو…','جارٍ تصيير صورة الاستوديو','إلغاء التصيير','أُلغي التصيير.'],
  tr:['Işın izlemeli stüdyo fotoğrafı · 960 × 800','Stüdyo ışıkları hazırlanıyor…','Stüdyo fotoğrafı işleniyor','İşlemeyi iptal et','İşleme iptal edildi.'],
  fr:['Photo studio par lancer de rayons · 960 × 800','Préparation de l’éclairage…','Rendu de la photo studio','Annuler le rendu','Rendu annulé.'],
  ru:['Студийное фото с трассировкой · 960 × 800','Подготовка студийного света…','Визуализация фото','Отменить рендеринг','Рендеринг отменён.']
};
export function mountWardrobePhoto(host,{lang,getParts,getCore,getName,getRoomView,getRoomPreset,getRoomPeriod=()=>'day',getRoomColors=()=>null}) {
  const doc=host.ownerDocument,labels=copy[lang]||copy.en,ray=rayCopy[lang]||rayCopy.en;
  function makeButton(text){const el=doc.createElement('button');el.type='button';el.className='cad-button';el.textContent=text;return el;}
  const roomLabels=roomCopy[lang]||roomCopy.en,roomButton=makeButton(roomLabels[0]);
  roomButton.dataset.wardrobeRoomPhoto='';
  const button=makeButton(labels[0]),traced=makeButton(ray[0]),cancel=makeButton(ray[3]),status=doc.createElement('p');
  button.dataset.wardrobePhoto='';traced.dataset.wardrobePhotoRays='';cancel.dataset.wardrobePhotoCancel='';cancel.hidden=true;
  for(const trigger of [roomButton,button,traced])trigger.setAttribute('aria-haspopup','dialog');
  status.className='cad-status';status.setAttribute('role','status');status.hidden=true;
  host.append(roomButton,button,traced,cancel,status);
  const gallery=mountStillGallery(host,lang);
  let active=null,disposed=false;
  async function capture(mode){
    const highQuality=mode==='ray',isRoom=mode==='room';
    if(active||disposed)return;
    let roomPhoto=null;
    if(isRoom){
      const view=getRoomView?.();
      if(!view){status.hidden=false;status.textContent=roomLabels[1];return;}
      roomPhoto=roomPhotoSettings(view,getRoomPreset(),getRoomPeriod(),getRoomColors());
    }
    const job=new AbortController();active=job;
    const timeout=setTimeout(()=>job.abort(Error('PHOTO_TIMEOUT')),highQuality||isRoom?120000:45000);
    const current=isRoom?roomButton:highQuality?traced:button;
    delete current.dataset.captureError;
    roomButton.disabled=button.disabled=traced.disabled=true;cancel.hidden=false;current.setAttribute('aria-busy','true');status.hidden=false;status.textContent=highQuality?ray[1]:labels[1];
    try{
      const parts=getParts(),name=getName?.()||'Wardrobe',snapshot=JSON.stringify(parts);
      if(!parts?.length)throw Error('PHOTO_EMPTY');
      let blob;
      if(highQuality){
        const {renderStudioRays}=await import('./bedroom-photo-ray.mjs?v=596');job.signal.throwIfAborted();
        let last=-1;
        blob=await renderStudioRays(JSON.parse(snapshot),getCore(),doc,job.signal,value=>{
          const step=Math.floor(value/10)*10;if(step!==last){status.textContent=ray[2]+' · '+step+'%';last=step;}
        });
      }else blob=await studioImage(JSON.parse(snapshot),getCore(),doc,job.signal,roomPhoto);
      const {wardrobeFilename}=await import('./bedroom-design-file.mjs?v=595');
      job.signal.throwIfAborted();
      if(disposed||!host.isConnected)return;
      const colors=isRoom&&roomPhoto.key==='adaptive'?getRoomColors():null;
      const changedRoom=isRoom&&(getRoomPreset()!==roomPhoto.key||(roomPhoto.key==='adaptive'&&
        (getRoomPeriod()!==roomPhoto.period||colors?.wall!==roomPhoto.colors?.wall||colors?.floor!==roomPhoto.colors?.floor||colors?.ceiling!==roomPhoto.colors?.ceiling)));
      if(changedRoom||JSON.stringify(getParts())!==snapshot||(getName?.()||'Wardrobe')!==name){status.textContent=labels[3];return;}
      const filename=wardrobeFilename(name)+(isRoom?'-room-'+roomPhoto.key+'-4k.png':highQuality?'-studio-ray.png':'-studio.png');
      gallery.add(blob,filename,name,current);
      status.textContent=isRoom?roomLabels[2]:highQuality?ray[0]:labels[2];
    }catch(error){
      if(!disposed&&host.isConnected){
        const code=job.signal.reason?.message||error?.message;
        current.dataset.captureError=/^PHOTO_[A-Z_]+$/.test(code)?code:'PHOTO_RENDER';
        status.textContent=code==='PHOTO_CANCEL'?ray[4]:labels[4];
      }
    }
    finally{
      clearTimeout(timeout);active=null;
      if(!disposed){roomButton.disabled=button.disabled=traced.disabled=false;cancel.hidden=true;current.removeAttribute('aria-busy');}
    }
  }
  roomButton.onclick=()=>capture('room');button.onclick=()=>capture('studio');traced.onclick=()=>capture('ray');cancel.onclick=()=>active?.abort(Error('PHOTO_CANCEL'));
  return {dispose(){disposed=true;active?.abort();gallery.dispose();for(const el of [roomButton,button,traced,cancel,status]){el.onclick=null;el.remove();}}};
}
