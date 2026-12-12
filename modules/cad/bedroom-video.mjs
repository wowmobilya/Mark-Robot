import {createWardrobeMotion} from './bedroom-motion.mjs?v=596';
// Fixed-duration, single-track WebM. The short product clips fit in one cluster.
const bytes=(...values)=>new Uint8Array(values);
function integer(value){
  const data=[];
  do{data.unshift(value%256);value=Math.floor(value/256);}while(value);
  return new Uint8Array(data);
}
function size(value){
  let length=1;
  while(value>=2**(length*7)-1)length++;
  const data=new Uint8Array(length);
  for(let i=length-1;i>=0;i--){data[i]=value%256;value=Math.floor(value/256);}
  data[0]|=1<<(8-length);return data;
}
function element(id,...body){
  const payload=new Blob(body);
  return new Blob([integer(id),size(payload.size),payload]);
}
const number=(id,value)=>element(id,integer(value));
function wrapWebM(frames,codec,width,height,fps){
  const duration=new DataView(new ArrayBuffer(8));
  duration.setFloat64(0,frames.length*1000/fps);
  const header=element(0x1a45dfa3,number(0x4286,1),number(0x42f7,1),number(0x42f2,4),
    number(0x42f3,8),element(0x4282,'webm'),number(0x4287,4),number(0x4285,2));
  const info=element(0x1549a966,number(0x2ad7b1,1000000),element(0x4d80,'Mark CAD'),
    element(0x5741,'Mark CAD'),element(0x4489,duration));
  const tracks=element(0x1654ae6b,element(0xae,number(0xd7,1),number(0x73c5,1),number(0x83,1),
    element(0x86,codec==='vp8'?'V_VP8':'V_VP9'),number(0x23e383,Math.round(1e9/fps)),
    element(0xe0,number(0xb0,width),number(0xba,height))));
  const blocks=frames.map(({time,key,data})=>element(0xa3,bytes(0x81,time>>8,time&255,key?0x80:0),data));
  const cluster=element(0x1f43b675,number(0xe7,0),...blocks);
  const cues=element(0x1c53bb6b,element(0xbb,number(0xb3,0),
    element(0xb7,number(0xf7,1),number(0xf1,info.size+tracks.size))));
  return new Blob([header,element(0x18538067,info,tracks,cluster,cues)],{type:'video/webm'});
}
function nextFrame(signal){
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const id=requestAnimationFrame(()=>{signal.removeEventListener('abort',abort);resolve();});
    const abort=()=>{cancelAnimationFrame(id);reject(signal.reason);};
    signal.addEventListener('abort',abort,{once:true});
  });
}
async function codecFor(width,height,fps){
  if(!globalThis.VideoEncoder||!globalThis.VideoFrame)throw Error('VIDEO_CODEC');
  for(const codec of ['vp09.00.51.08','vp8']){
    const config={codec,width,height,framerate:fps,bitrate:width===3840?30000000:11000000,latencyMode:'realtime'};
    try{if((await VideoEncoder.isConfigSupported(config)).supported)return config;}catch{}
  }
  throw Error('VIDEO_CODEC');
}
const roomSweep=.16;
// Frame the cabinet independently of the architectural shell. The first envelope
// for each run includes open leaves, extended drawers and projecting handles.
// Suite furniture, if present, is appended to the obstacle list afterwards.
function roomVideoFrame(bounds,theta,front,aspect,orbit){
  const {cabinet:c,radius}=bounds;
  const target=[(c.minX+c.maxX)/2,c.height*.5,(c.minZ+c.maxZ)/2];
  const overhead=Math.max(0,bounds.height-target[1]-.15);
  const phi=front?Math.PI/2:Math.acos(Math.min(Math.sin(7*Math.PI/180),overhead/radius));
  const runs=bounds.obstacles?.slice(0,bounds.corner?2:1)??[];
  if(!runs.length)runs.push(c);
  const sp=Math.sin(phi),cp=Math.cos(phi);
  let tangent=0;
  // Use one field of view for the entire shot so that zoom never pumps.
  const steps=orbit?16:0;
  for(let i=0;i<=steps;i++){
    const yaw=theta+(steps?i*roomSweep/steps:0),st=Math.sin(yaw),ct=Math.cos(yaw);
    for(const run of runs)for(const x of [run.minX,run.maxX])
      for(const z of [run.minZ,run.maxZ])for(const y of [0,c.height]){
        const dx=x-target[0],dy=y-target[1],dz=z-target[2];
        const along=dx*st+dz*ct,depth=Math.max(.1,radius-along*sp-dy*cp);
        tangent=Math.max(tangent,Math.abs(dx*ct-dz*st)/(depth*aspect),Math.abs(dy*sp-along*cp)/depth);
      }
  }
  return {phi,radius,target,tangent:tangent*1.12};
}
export function configureVideoCamera(model,{parts,bounds,width,height,angle,current,orbit=true}){
  const camera=model.getCameraOrbit();
  const hasReturn=parts.some(p=>p.wardrobeRun==='return');
  const threeQuarter=hasReturn&&bounds?.returnSide!=='left'?209:153;
  const theta=angle==='front'?Math.PI:angle==='three'?threeQuarter*Math.PI/180:current?.theta??camera.theta;
  const preset=bounds?.cabinet&&angle!=='current'?roomVideoFrame(bounds,theta,angle==='front',width/height,orbit):null;
  const phi=preset?.phi??(angle==='front'?Math.PI/2:angle==='current'?(current?.phi??camera.phi):camera.phi);
  const radius=preset?.radius??(angle==='current'&&current?current.radius:camera.radius);
  if(preset){
    const correction=Math.max(1,model.getIdealAspect()/(width/height));
    model.cameraTarget=preset.target.map(n=>n+'m').join(' ');
    model.fieldOfView=2*Math.atan(preset.tangent/correction)*180/Math.PI+'deg';
  }
  if(angle==='current'&&current){
    model.minCameraOrbit='auto 0deg 0.01m';model.maxCameraOrbit='auto 180deg 100m';
    model.minFieldOfView='2deg';model.maxFieldOfView='170deg';
    model.cameraTarget=current.target.map(n=>n+'m').join(' ');
    const correction=Math.max(1,model.getIdealAspect()/(width/height));
    model.fieldOfView=2*Math.atan(Math.tan(current.fov*Math.PI/360)/correction)*180/Math.PI+'deg';
  }
  model.cameraOrbit=theta+'rad '+phi+'rad '+radius+'m';model.jumpCameraToGoal();
  return {theta,phi,radius};
}
// Slow software WebGL may need several minutes for a moving 4K shot.
// Preserve the initial scene budget. Only new frames renew the shorter
// idle deadline and no amount of progress extends the overall cap.
export function watchVideoRender(controller,clock=globalThis){
  const stop=()=>controller.abort(Error('VIDEO_TIMEOUT'));
  const limit=clock.setTimeout(stop,600000);
  let idle=clock.setTimeout(stop,180000),lastFrame=0,closed=false;
  function dispose(){
    if(closed)return;
    closed=true;clock.clearTimeout(limit);clock.clearTimeout(idle);
    controller.signal.removeEventListener('abort',dispose);
  }
  controller.signal.addEventListener('abort',dispose,{once:true});
  if(controller.signal.aborted)dispose();
  return {dispose,progress(frame){
    if(closed||!(frame>lastFrame))return;
    lastFrame=frame;
    clock.clearTimeout(idle);idle=clock.setTimeout(stop,90000);
  }};
}
// The encoder clock uses exact frame timestamps. A slower GPU can take longer
// to export without introducing dropped frames or changing playback speed.
export async function renderWardrobeVideo({parts,core,doc,signal,room,width,height,seconds,angle,current,orbit,onProgress}){
  const fps=24,config=await codecFor(width,height,fps),frames=[],total=fps*seconds;
  const {withStudioCamera}=await import('./bedroom-photo.mjs?v=596');
  return withStudioCamera(parts,core,doc,signal,room,width,height,async(model,resize,bounds)=>{
    const win=doc.defaultView,canvas=doc.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d',{alpha:false});
    const gradient=context.createLinearGradient(0,0,0,height);
    gradient.addColorStop(0,'#f6f3ed');gradient.addColorStop(.72,'#eae6dd');gradient.addColorStop(1,'#d4cec3');
    const {theta,phi,radius}=configureVideoCamera(model,{parts,bounds,width,height,angle,current,orbit});
    let failure,scale=1;
    const encoder=new win.VideoEncoder({output:chunk=>{
      const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
      frames.push({time:Math.round(chunk.timestamp/1000),key:chunk.type==='key',data});
    },error:e=>{failure=e;}});
    const stop=()=>{if(encoder.state!=='closed')encoder.close();};
    signal.addEventListener('abort',stop,{once:true});
    try{
      encoder.configure(config);
      for(let i=0;i<total;i++){
        signal.throwIfAborted();if(failure)throw failure;
        if(!i||orbit){
          const turn=orbit?i/total*(room ? roomSweep : Math.PI*2):0;
          model.cameraOrbit=(theta+turn)+'rad '+phi+'rad '+radius+'m';model.jumpCameraToGoal();
          // An independent visible renderer has a local display canvas in this
          // pinned model-viewer version. Validate real pixels for every frame.
          let captured=false;
          for(let attempt=0;attempt<3;attempt++){
            await nextFrame(signal);await nextFrame(signal);
            const sources=[...model.shadowRoot.querySelectorAll('canvas')];
            const surface=sources.find(c=>c.width>=width&&c.height>=height&&c.clientWidth>0);
            if(surface){
              context.fillStyle=gradient;context.fillRect(0,0,width,height);
              context.drawImage(surface,0,0,width,height);captured=true;break;
            }
            const src=sources.find(c=>c.width>0&&c.height>0);
            if(!src)continue;
            scale*=Math.max(width/src.width,height/src.height)*1.015;
            if(scale>2.7)break;resize(scale);
          }
          if(!captured)throw Error('VIDEO_SIZE');
        }
        const frame=new win.VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
        try{encoder.encode(frame,{keyFrame:i%fps===0});}finally{frame.close();}
        if(encoder.encodeQueueSize>=3)await encoder.flush();
        onProgress(Math.floor((i+1)*99/total),i+1);
        if(i%4===0)await new Promise(resolve=>setTimeout(resolve,0));
      }
      await encoder.flush();signal.throwIfAborted();
      if(failure||frames.length!==total)throw failure||Error('VIDEO_FRAMES');
      return wrapWebM(frames,config.codec,width,height,fps);
    }finally{
      signal.removeEventListener('abort',stop);stop();
      canvas.width=canvas.height=1;
    }
  });
}

const labels={
 en:['Studio video','View','Current angle','Front','Three-quarter','Camera movement','Orbit','Fixed','Duration','Quality','Render video','Cancel','Download','Share','Close','Fullscreen','Preparing the scene…','This device could not encode this size. Try 1080p or a different browser.','Recording cancelled.','Studio','Current room','Background','Sharing is unavailable. Download the video.'],
 ar:['فيديو الخزانة','زاوية التصوير','زاوية العرض الحالية','أمامية','ثلاثة أرباع','حركة الكاميرا','دوران','ثابتة','المدة','الجودة','تصيير الفيديو','إلغاء','تنزيل','مشاركة','إغلاق','ملء الشاشة','جارٍ تجهيز المشهد…','تعذّر ترميز هذه الدقة على الجهاز. جرّب 1080p أو متصفحاً آخر.','أُلغي التصيير.','الاستوديو','الغرفة الحالية','الخلفية','المشاركة غير متاحة. يمكنك تنزيل الفيديو.'],
 tr:['Dolap videosu','Açı','Geçerli açı','Ön','Çapraz','Kamera hareketi','Döndür','Sabit','Süre','Kalite','Video oluştur','İptal','İndir','Paylaş','Kapat','Tam ekran','Sahne hazırlanıyor…','Bu boyut kodlanamadı. 1080p veya başka bir tarayıcı deneyin.','İptal edildi.','Stüdyo','Mevcut oda','Ortam','Paylaşım kullanılamıyor. Videoyu indirin.'],
 fr:['Vidéo du dressing','Angle','Vue actuelle','Face','Trois quarts','Caméra','Rotation','Fixe','Durée','Qualité','Créer la vidéo','Annuler','Télécharger','Partager','Fermer','Plein écran','Préparation…','Cet appareil n’a pas pu encoder cette taille. Essayez 1080p ou un autre navigateur.','Rendu annulé.','Studio','Pièce actuelle','Décor','Partage indisponible. Téléchargez la vidéo.'],
 ru:['Видео шкафа','Ракурс','Текущий ракурс','Спереди','Три четверти','Камера','Вращение','Без движения','Длительность','Качество','Создать видео','Отмена','Скачать','Поделиться','Закрыть','На весь экран','Подготовка…','Не удалось создать видео этого размера. Попробуйте 1080p или другой браузер.','Создание отменено.','Студия','Текущая комната','Фон','Отправка недоступна. Скачайте видео.']
};
const viewCopy={
  ar:['لقطة البداية','إعدادات التصوير','إنشاء الفيديو','معاينة التصميم','لقطة من التصميم'],
  en:['Opening frame','Camera settings','Create video','Design preview','View of the design'],
  tr:['Başlangıç karesi','Çekim ayarları','Video oluştur','Tasarım önizlemesi','Tasarım görünümü'],
  fr:['Première image','Réglages de prise de vue','Créer la vidéo','Aperçu du projet','Vue du projet'],
  ru:['Первый кадр','Настройки съёмки','Создать видео','Предпросмотр проекта','Вид проекта']
};
export function mountWardrobeVideo(host,{lang,getParts,getCore,getName,getView,getRoomView,getRoomPreset,getRoomPeriod,getRoomColors,getPoster}){
  const doc=host.ownerDocument,win=doc.defaultView,t=labels[lang]||labels.en;
  const el=(tag,text)=>{const node=doc.createElement(tag);if(text)node.textContent=text;return node;};
  function button(text){const b=el('button',text);b.type='button';b.className='cad-button';return b;}
  const launch=button(t[0]+' · 4K');launch.dataset.wardrobeVideo='';
  launch.setAttribute('aria-haspopup','dialog');
  const motion=createWardrobeMotion(doc);
  const dialog=el('dialog');dialog.dir=lang==='ar'?'rtl':'ltr';dialog.className='cad-wardrobe-video-dialog';motion.bind(dialog);dialog.setAttribute('aria-label',t[0]);
  const local=viewCopy[lang]||viewCopy.en;
  const savedClipLabel={ar:'آخر فيديو',en:'Last video',tr:'Son video',fr:'Dernière vidéo',ru:'Последнее видео'}[lang]||'Last video';
  const paths={
    film:'M3 5h18v14H3z M7 5v14M17 5v14M3 10h4m-4 4h4m10-4h4m-4 4h4',
    close:'M6 6l12 12M18 6 6 18',camera:'M3 7h4l2-3h6l2 3h4v13H3z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    environment:'M3 20V8l9-5 9 5v12H3zm0-12 9 5 9-5m-9 5v7',
    angle:'M4 18h16l-12-9z M9 18a5 5 0 0 0-2-4',
    movement:'M4 13c0-3 4-5 8-5s8 2 8 5-4 5-8 5 M4 9v4h4',
    quality:'M3 6h18v12H3z M7 10v4m3-4v4m4-4h3v4h-3z',
    duration:'M12 4a8 8 0 1 0 .01 0 M12 8v5l3 2',play:'M7 4v16l13-8z',
    download:'M12 3v12m-4-4 4 4 4-4M4 18v3h16v-3',
    share:'M8 12l8-5m-8 5 8 5 M7 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4 M17 8a2 2 0 1 1 0-4 2 2 0 0 1 0 4 M17 20a2 2 0 1 1 0-4 2 2 0 0 1 0 4',
    full:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    expand:'M6 9l6 6 6-6'
  };
  function icon(key){
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  const header=el('header'),identity=el('div'),mark=el('span'),caption=el('h3',t[0]),close=button('');
  identity.className='cad-video-identity';mark.className='cad-video-mark';mark.append(icon('film'));identity.append(mark,caption);
  close.append(icon('close'));close.setAttribute('aria-label',t[14]);close.title=t[14];header.append(identity,close);
  const body=el('div'),settings=el('section'),settingsTitle=el('h4',local[1]),options=el('div');
  body.className='cad-video-body';settings.className='cad-video-settings-panel';options.className='cad-wardrobe-video-settings';settings.append(settingsTitle,options);
  const hero=el('figure'),frame=el('div'),poster=el('img'),badge=el('span'),meta=el('figcaption'),modelName=el('strong'),specLine=el('bdi');
  hero.className='cad-video-hero';frame.className='cad-video-frame';poster.className='cad-video-poster';poster.alt=local[3];poster.draggable=false;
  badge.className='cad-video-shot';badge.append(icon('camera'),el('span',local[4]));
  meta.append(modelName,specLine);frame.append(poster,badge);hero.append(frame,meta);
  function field(id,title,choices){
    const label=el('label'),name=el('span',title),wrap=el('span'),select=el('select');select.dataset.videoField=id;
    name.className='cad-video-field-label';name.prepend(icon(id));wrap.className='cad-video-select';
    for(const [value,text] of choices){const opt=el('option',text);opt.value=value;select.append(opt);}
    wrap.append(select,icon('expand'));label.append(name,wrap);options.append(label);return select;
  }
  const environment=field('environment',t[21],[['studio',t[19]],['room',t[20]]]);
  const angle=field('angle',t[1],[['current',t[2]],['front',t[3]],['three',t[4]]]);
  const movement=field('movement',t[5],[['orbit',t[6]],['fixed',t[7]]]);
  const quality=field('quality',t[9],[['3840','4K UHD'],['1920','Full HD · 1080p']]);
  const secondsFormat=new Intl.NumberFormat(lang,{style:'unit',unit:'second',unitDisplay:'short'});
  const duration=field('duration',t[8],[4,6,8].map(n=>[n,secondsFormat.format(n)]));
  const status=el('p');status.setAttribute('role','status');status.className='cad-status';
  const player=el('video');player.controls=true;player.playsInline=true;player.preload='auto';player.hidden=true;
  player.setAttribute('aria-label',t[0]);player.tabIndex=0;
  const controls=el('footer'),start=button(local[2]),cancel=button(t[11]),full=button(t[15]),share=button(t[13]),download=el('a',t[12]);
  download.className='cad-button';start.dataset.videoRender='';cancel.dataset.videoCancel='';player.dataset.videoPreview='';
  for(const [control,key] of [[start,'play'],[cancel,'close'],[full,'full'],[share,'share'],[download,'download']])control.prepend(icon(key));
  const adjust=button(local[1]);adjust.dataset.videoAdjust='';adjust.prepend(icon('camera'));adjust.hidden=true;
  download.dataset.videoDownload='';
  frame.append(player);body.append(hero,settings);controls.append(start,cancel,download,share,full,adjust);dialog.append(header,body,status,controls);host.append(launch);doc.body.append(dialog);
  function showResult(on){
    dialog.toggleAttribute('data-video-result',on);
    settings.hidden=start.hidden=on;adjust.hidden=!on;
    if(!dialog.open)return;
    body.scrollTop=0;
    if(on){
      const size=new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(file.size/1e6);
      const details=el('bdi',(clipCaption.width===3840?'4K UHD':'Full HD')+' · WebM · '+size+' MB');
      details.dir='ltr';status.replaceChildren(details);
      player.focus({preventScroll:true});
    }else{
      status.textContent='';environment.focus();
    }
    motion.play(on?hero:settings,{opacity:[.5,1],transform:['translateY(8px)','translateY(0px)']},{duration:270});
  }
  adjust.onclick=()=>{player.pause();showResult(false);};
  let previewJob=null,previewTimer=0,posterUrl='',clipCaption=null;
  function stopPreview(){clearTimeout(previewTimer);previewJob?.abort();previewJob=null;}
  function showPoster(src,calculated=false){
    if(posterUrl&&posterUrl!==src){URL.revokeObjectURL(posterUrl);posterUrl='';}
    if(calculated)posterUrl=src;
    if(src)poster.src=src;else poster.removeAttribute('src');
    poster.hidden=!src;badge.lastChild.textContent=local[calculated?0:4];frame.toggleAttribute('data-opening-frame',calculated);
  }
  function setCaption(){
    const saved=!player.hidden&&clipCaption;
    modelName.textContent=saved?savedClipLabel+' · '+saved.name:(getName?.()||t[0]);
    const w=saved?saved.width:Number(quality.value),seconds=saved?saved.seconds:Number(duration.value);
    specLine.textContent=w+' × '+(w===3840?2160:1080)+' · 24 fps · '+secondsFormat.format(seconds);
  }
  function schedulePreview(){
    setCaption();stopPreview();
    if(!dialog.open||!player.hidden)return;
    const task=new AbortController();previewJob=task;
    previewTimer=setTimeout(async()=>{
      try{
        const {roomPhotoSettings,withStudioCamera}=await import('./bedroom-photo.mjs?v=596');task.signal.throwIfAborted();
        const view=getView?.(),roomView=getRoomView?.(),parts=getParts();
        const orbit=view?.getCameraOrbit(),target=view?.getCameraTarget();
        const current=view?{theta:orbit.theta,phi:orbit.phi,radius:orbit.radius,target:[target.x,target.y,target.z],fov:view.getFieldOfView()}:null;
        const room=environment.value==='room'&&roomView?roomPhotoSettings(roomView,getRoomPreset(),getRoomPeriod(),getRoomColors()):null;
        const w=800,h=450;
        const blob=await withStudioCamera(parts,getCore(),doc,task.signal,room,w,h,async(model,resize,bounds)=>{
          configureVideoCamera(model,{angle:angle.value,current,parts,bounds,width:w,height:h,orbit:movement.value==='orbit'});
          await nextFrame(task.signal);await nextFrame(task.signal);
          return model.toBlob({mimeType:'image/png'});
        });
        task.signal.throwIfAborted();if(previewJob===task&&dialog.open&&player.hidden)showPoster(URL.createObjectURL(blob),true);
      }catch{/* Keep the already displayed model photograph when a preview is interrupted or unavailable. */}
    },160);
  }
  options.addEventListener('change',event=>{
    if(['angle','movement','environment'].includes(event.target.dataset.videoField))schedulePreview();else setCaption();
  });
  let job=null,file=null,url='',disposed=false;
  function clear(){
    file=null;player.pause();player.removeAttribute('src');player.load();
    if(url)URL.revokeObjectURL(url);url='';download.removeAttribute('href');
    player.hidden=full.hidden=download.hidden=share.hidden=true;
  }
  function busy(on){if(on)stopPreview();dialog.toggleAttribute('data-busy',on);for(const f of options.querySelectorAll('select'))f.disabled=on;start.disabled=on;cancel.hidden=!on;}
  function closeDialog(){job?.abort();stopPreview();player.pause();dialog.close();}
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    job?.abort();stopPreview();showPoster('');player.pause();motion.stopAll();
    if(!disposed)launch.focus({preventScroll:true});
  });
  full.onclick=async()=>{try{if(player.requestFullscreen)await player.requestFullscreen();else player.webkitEnterFullscreen?.();}catch{}};
  share.onclick=async()=>{if(!file)return;try{const data={files:[file]};if(!win.navigator.canShare?.(data)){status.textContent=t[22];return;}await win.navigator.share(data);}
    catch(error){if(error?.name!=='AbortError')status.textContent=t[22];}};
  close.onclick=closeDialog;cancel.onclick=()=>job?.abort();
  launch.onclick=()=>{
    if(dialog.open)return;
    environment.options[1].disabled=!getRoomView?.();
    if(!file||environment.options[1].disabled)environment.value=environment.options[1].disabled?'studio':'room';
    angle.options[0].disabled=!getView?.();
    if(!file||angle.options[0].disabled)angle.value=angle.options[0].disabled?'three':'current';
    if(!file)status.textContent='';busy(!!job);dialog.showModal();close.focus({preventScroll:true});
    if(file)showResult(true);
    else motion.play(hero,{opacity:[.55,1],transform:['translateY(8px)','translateY(0px)']},{duration:270});
    if(!file)showPoster(getPoster?.()||'');
    schedulePreview();
  };
  start.onclick=async()=>{
    if(job||disposed)return;
    player.pause();const controller=new AbortController();job=controller;let pendingUrl='';
    const watchdog=watchVideoRender(controller,win);
    let shown=-1;
    const visibility=()=>{if(doc.hidden)controller.abort();};doc.addEventListener('visibilitychange',visibility);
    busy(true);status.textContent=t[16];
    try{
      const parts=structuredClone(getParts()),view=getView?.(),name=getName?.()||'Wardrobe';
      const target=view?.getCameraTarget(),orbit=view?.getCameraOrbit();
      const current=view?{theta:orbit.theta,phi:orbit.phi,radius:orbit.radius,target:[target.x,target.y,target.z],fov:view.getFieldOfView()}:null;
      const width=Number(quality.value),height=width===3840?2160:1080;
      let room=null;
      if(environment.value==='room'){
        const roomView=getRoomView?.();if(!roomView)throw Error('VIDEO_ROOM');
        const {roomPhotoSettings}=await import('./bedroom-photo.mjs?v=596');
        room=roomPhotoSettings(roomView,getRoomPreset(),getRoomPeriod(),getRoomColors());
      }
      if(!parts.length)throw Error('VIDEO_EMPTY');
      const blob=await renderWardrobeVideo({parts,core:getCore(),doc,signal:controller.signal,room,width,height,seconds:Number(duration.value),angle:angle.value,current,orbit:movement.value==='orbit',onProgress:(p,frame)=>{
        watchdog.progress(frame);
        if(p!==shown){shown=p;status.textContent=t[10]+' · '+p+'%';}
      }});
      controller.signal.throwIfAborted();
      const {wardrobeFilename}=await import('./bedroom-design-file.mjs?v=595');
      controller.signal.throwIfAborted();
      const nextFile=new File([blob],wardrobeFilename(name)+'-'+width+'x'+height+'.webm',{type:blob.type});
      pendingUrl=URL.createObjectURL(nextFile);
      const probe=el('video');probe.preload='metadata';
      await new Promise((resolve,reject)=>{
        const finish=error=>{probe.removeEventListener('loadedmetadata',loaded);probe.removeEventListener('error',failed);controller.signal.removeEventListener('abort',failed);probe.removeAttribute('src');probe.load();error?reject(error):resolve();};
        const failed=()=>finish(Error('VIDEO_DECODE')),loaded=()=>finish(probe.videoWidth===width&&probe.videoHeight===height?null:Error('VIDEO_SIZE'));
        probe.addEventListener('loadedmetadata',loaded);probe.addEventListener('error',failed);controller.signal.addEventListener('abort',failed,{once:true});probe.src=pendingUrl;
      });
      controller.signal.throwIfAborted();clear();file=nextFile;url=pendingUrl;pendingUrl='';player.src=url;download.href=url;download.download=file.name;
      player.hidden=download.hidden=false;full.hidden=!(player.requestFullscreen||player.webkitEnterFullscreen);
      share.hidden=false;
      clipCaption={name,width,seconds:Number(duration.value)};setCaption();
      showPoster('');showResult(true);
    }catch{if(dialog.open)status.textContent=controller.signal.aborted&&controller.signal.reason?.message!=='VIDEO_TIMEOUT'?t[18]:t[17];}
    finally{if(pendingUrl)URL.revokeObjectURL(pendingUrl);watchdog.dispose();doc.removeEventListener('visibilitychange',visibility);job=null;if(!disposed)busy(false);}
  };
  busy(false);clear();
  return {dispose(){disposed=true;motion.destroy();stopPreview();showPoster('');job?.abort();clear();dialog.remove();launch.remove();}};
}
