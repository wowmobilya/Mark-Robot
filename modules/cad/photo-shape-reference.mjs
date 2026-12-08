const workshop = 'http://127.0.0.1:8768/camera-reconstruction.html#local-photo-shape';
const copy = {
  ar:['ورشة المجسّم على هذا الحاسوب','للتوليد، افتح هذا الرابط من حاسوب الورشة بعد تشغيل ورشة مارك واختر الصورة هناك. على الهاتف يمكنك متابعة تحديد القطع ومقاساتها هنا.','معاينة مجسّم من الصورة','العرض المقاس للقطعة كاملة (مم)','توليد المعاينة','جاري التوليد على حاسوب الورشة…','أدخل عرضًا بين 10 و15000 مم وحدّد محيط القطعة في الصورة.','تعذّر توليد المعاينة المحلية.','معاينة GLB','تنزيل GLB','إغلاق','يضبط القياس عرض المجسّم. العمق والأسطح المخفية تقديرية.'],
  en:['3D workshop on this computer','Open this link on the workshop computer after starting Mark Workshop and select a photo there. On a phone, continue tracing and sizing parts here.','3D photo reference','Measured width of the entire object (mm)','Generate preview','Generating on the workshop computer…','Enter a width from 10 to 15000 mm and trace the object in the photo.','Local preview generation failed.','View GLB','Download GLB','Close','The measurement sets the width. Depth and hidden surfaces are estimated.'],
  tr:['Bu bilgisayarda 3B atölye','Mark atölyesini başlattıktan sonra bağlantıyı atölye bilgisayarında açın ve fotoğrafı seçin. Telefonda parçaları burada çizebilir ve ölçebilirsiniz.','Fotoğraftan 3B önizleme','Nesnenin ölçülen toplam genişliği (mm)','Önizleme oluştur','Atölye bilgisayarında oluşturuluyor…','10–15000 mm arasında genişlik girin ve nesnenin çevresini işaretleyin.','Yerel önizleme oluşturulamadı.','GLB görüntüle','GLB indir','Kapat','Ölçüm genişliği belirler. Derinlik ve gizli yüzeyler tahminidir.'],
  fr:['Atelier 3D sur cet ordinateur','Ouvrez ce lien sur l’ordinateur de l’atelier après avoir démarré Mark et choisissez-y la photo. Sur téléphone, continuez ici le tracé et la mesure des pièces.','Aperçu 3D de la photo','Largeur mesurée de l’objet entier (mm)','Créer un aperçu','Génération sur l’ordinateur de l’atelier…','Saisissez une largeur de 10 à 15 000 mm et tracez le contour de l’objet.','Échec de la génération locale.','Voir le GLB','Télécharger le GLB','Fermer','La mesure fixe la largeur. La profondeur et les surfaces cachées sont estimées.'],
  ru:['3D-мастерская на этом компьютере','Откройте ссылку на компьютере мастерской после запуска Mark и выберите фото. На телефоне здесь можно продолжить разметку контуров и размеров.','3D-предпросмотр по фото','Измеренная ширина всего объекта (мм)','Создать модель','Генерация на компьютере мастерской…','Введите ширину от 10 до 15 000 мм и обведите объект на фото.','Не удалось создать локальную модель.','Просмотр GLB','Скачать GLB','Закрыть','Размер задаёт ширину. Глубина и скрытые поверхности оценочные.']
};

async function cutout({image, masked, outline, width, height}) {
  if (!image || (!masked && outline.length < 3) || !(width > 0 && height > 0)) return;
  // Transparent padding is required even when the trace touches all four image edges.
  const factor = Math.min(1, 900 / Math.max(width,height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width*factor)+4;
  canvas.height = Math.ceil(height*factor)+4;
  const ctx = canvas.getContext('2d');
  ctx.translate(2,2);
  ctx.scale(factor,factor);
  if (!masked) {
    ctx.beginPath();
    outline.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(image,0,0,width,height);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}

export async function mountPhotoReference({host, dialog, lang, active, read, signal}) {
  const t=copy[lang] || copy.en;
  if (!active() || signal?.aborted) return;
  const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const el=(tag,content='')=>Object.assign(document.createElement(tag),{textContent:content});
  function linkToWorkshop(){
    const link=el('a',t[0]);
    link.className='cad-button';
    link.href=workshop;
    link.target='_blank';
    link.rel='noopener noreferrer';
    const details=el('details'), summary=el('summary',t[2]);
    details.className='cad-photo-extra';
    details.append(summary,el('p',t[1]),link);
    host.append(details);
  }
  // Only the explicit link navigates from Mark Robot to a local computer.
  if (!local) { linkToWorkshop(); return; }
  const life=new AbortController();
  const options={mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',signal:life.signal};
  let url, file, frame, viewer;
  function clearResult(){
    file=null;
    viewer?.remove();viewer=null;frame=null;
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  function dispose(){life.abort();clearResult();}
  signal?.addEventListener('abort',dispose,{once:true,signal:life.signal});
  dialog.addEventListener('close',dispose,{once:true,signal:life.signal});
  window.addEventListener('pagehide',dispose,{once:true,signal:life.signal});
  try{
    const status=await fetch('/api/photo-shape',options);
    if(!status.ok)throw Error();
    const engine=await status.json();
    if(engine.available!==true || engine.engine!=='TripoSR')throw Error();
  }catch{
    if(active() && !life.signal.aborted)linkToWorkshop();
    return;
  }
  if(!active() || life.signal.aborted)return;
  const details=el('details');details.className='cad-photo-extra';
  const label=el('label',t[3]),width=el('input');
  width.type='number';width.min='10';width.max='15000';width.step='any';width.inputMode='decimal';label.append(width);
  const button=text=>Object.assign(el('button',text),{type:'button',className:'cad-button'});
  const make=button(t[4]),note=el('p'),result=el('div'),preview=button(t[8]),download=el('a',t[9]);
  note.setAttribute('role','status');
  result.hidden=true;download.className='cad-button';download.download='Mark-CAD-photo-reference.glb';
  result.append(preview,download);
  details.append(el('summary',t[2]),el('p',t[11]),label,make,note,result);
  host.append(details);
  let busy=false;
  const reset=()=>{clearResult();result.hidden=true;download.removeAttribute('href');note.textContent='';};
  width.addEventListener('input',reset);
  preview.onclick=()=>{
    if(!file||!active()||viewer?.open)return;
    viewer=el('dialog');viewer.className='cad-photo-dialog';viewer.setAttribute('aria-label',t[8]);
    const close=button(t[10]);close.onclick=()=>viewer.close();
    frame=el('iframe');frame.title=t[8];frame.referrerPolicy='no-referrer';frame.allowFullscreen=true;
    frame.style.cssText='width:100%;height:65vh;border:0';frame.src='/model-preview.html?source=scan';
    viewer.append(close,frame);dialog.append(viewer);viewer.showModal();
    viewer.addEventListener('close',()=>{viewer?.remove();viewer=null;frame=null;},{once:true});
  };
  window.addEventListener('message',event=>{
    if(file&&active()&&viewer?.open&&event.origin===location.origin&&event.source===frame?.contentWindow&&event.data?.type==='mark-model-preview-ready')
      event.source.postMessage({type:'mark-model-preview-file',file},location.origin);
  },{signal:life.signal});
  make.onclick=async()=>{
    if(busy||!active())return;
    reset();const mm=width.valueAsNumber;
    if(!Number.isFinite(mm)||mm<10||mm>15000){note.textContent=t[6];width.focus();return;}
    busy=true;make.disabled=true;width.disabled=true;
    try{
      const image=await cutout(read());
      if(!active()||life.signal.aborted)return;
      if(!image){note.textContent=t[6];return;}
      note.textContent=t[5];
      const response=await fetch('/api/photo-shape',{...options,method:'POST',body:image,
        headers:{'Content-Type':'image/png','X-Mark-Width-Cm':String(mm/10)}});
      if(!response.ok||response.headers.get('Content-Type')?.split(';')[0]!=='model/gltf-binary')throw Error();
      const bytes=await response.blob();
      if(!active()||life.signal.aborted)return;
      if(bytes.size<20||bytes.size>32*1024*1024)throw Error();
      file=new File([bytes],download.download,{type:'model/gltf-binary'});
      url=URL.createObjectURL(file);download.href=url;result.hidden=false;note.textContent=t[11];
    }catch{if(active()&&!life.signal.aborted)note.textContent=t[7];}
    finally{busy=false;if(active()){make.disabled=false;width.disabled=false;}}
  };
}
