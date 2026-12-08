export function detectPhotoParts(image,signal){
  if(signal.aborted)return Promise.reject(new DOMException('Closed','AbortError'));
  const canvas=document.createElement('canvas'),scale=Math.min(1,480/Math.max(image.width,image.height));
  canvas.width=Math.max(2,Math.round(image.width*scale));canvas.height=Math.max(2,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer;
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./photo-parts-worker.mjs?v=530',import.meta.url),{type:'module'});
    const finish=()=>{
      worker.terminate();clearTimeout(timeout);signal.removeEventListener('abort',abort);
    };
    const abort=()=>{finish();reject(new DOMException('Closed','AbortError'));};
    const timeout=setTimeout(()=>{finish();reject(Error('timeout'));},12000);
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage=({data})=>{
      finish();
      if(data.error)reject(Error('invalid image'));
      else resolve({canvas,parts:data.parts});
    };
    worker.onerror=()=>{finish();reject(Error('photo analysis'));};
    worker.postMessage({width:canvas.width,height:canvas.height,pixels},[pixels]);
  });
}

// The detection coordinates remain in pixels until the user provides a real
// measurement. No image or segmentation data is stored with the CAD project.
export function reviewPhotoParts({analysis,host,trigger,signal,lang,t,core,guard,onAccept}){
  const {canvas,parts}=analysis,doc=host.ownerDocument,dialog=doc.createElement('dialog');
  dialog.className='cad-photo-dialog cad-vector-dialog cad-photo-parts';dialog.lang=lang;dialog.dir=lang==='ar'?'rtl':'ltr';
  function element(tag,caption,cls){
    const item=doc.createElement(tag);
    if(caption)item.textContent=caption;
    if(cls)item.className=cls;
    return item;
  }
  const title=element('h3',t('photoParts')),help=element('p',t('photoPartsHelp'),'cad-muted');
  dialog.setAttribute('aria-label',title.textContent);
  const preview=element('canvas');
  preview.setAttribute('aria-label',t('photoParts'));preview.setAttribute('role','img');
  preview.width=canvas.width;preview.height=canvas.height;
  preview.style.cssText='display:block;max-width:100%;width:auto;height:auto;max-height:34dvh;object-fit:contain';
  const ctx=preview.getContext('2d'),list=element('div','','cad-vector-list');
  const settings=element('div','','cad-photo-settings');
  function field(key,tag,type){
    const label=element('label','','cad-field'),ctrl=element(tag);
    label.append(element('span',t(key)),ctrl);
    if(type)ctrl.type=type;
    if(type==='number'){ctrl.inputMode='decimal';ctrl.min='0.000001';ctrl.step='any';ctrl.required=true;}
    settings.append(label);return ctrl;
  }
  const reference=field('photoPartsRef','select'),width=field('photoPartsWidth','input','number');
  const thickness=field('photoThickness','input','number'),material=field('material','input','text');
  reference.dataset.photoReference='';width.dataset.photoWidth='';thickness.dataset.photoThickness='';material.maxLength=160;
  const rows=parts.map(({points},i)=>{
    const caption=t('outline')+' '+(i+1),label=element('label'),checkbox=element('input'),name=element('input');
    checkbox.type='checkbox';checkbox.checked=true;label.append(checkbox,element('span',caption));list.append(label);
    name.type='text';name.maxLength=160;name.value=caption;name.setAttribute('aria-label',t('partName')+' '+(i+1));
    name.style.cssText='inline-size:100%;block-size:auto;min-block-size:44px;box-sizing:border-box';
    list.append(name);
    const option=element('option',caption);option.value=String(i);reference.append(option);
    name.addEventListener('input',()=>{option.textContent=name.value.trim()||caption;});
    checkbox.addEventListener('change',paint);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    return {checkbox,name,points,x:Math.min(...xs),y:Math.min(...ys),span:Math.max(...xs)-Math.min(...xs)};
  });
  const controls=element('div','','cad-vector-actions'),apply=element('button',t('applyPhotoParts'),'cad-button cad-primary');
  const cancel=element('button',t('cancel'),'cad-button'),status=element('p','','cad-status');
  apply.type=cancel.type='button';apply.dataset.cadAction='applyPhotoParts';status.setAttribute('role','status');
  function paint(){
    ctx.clearRect(0,0,preview.width,preview.height);ctx.drawImage(canvas,0,0);
    rows.forEach(({points,checkbox,x,y},i)=>{
      if(!checkbox.checked&&Number(reference.value)!==i)return;
      const active=Number(reference.value)===i;
      ctx.beginPath();points.forEach(([px,py],j)=>j?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();
      ctx.strokeStyle=active?'#ffae36':'#12adad';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#152e37';ctx.fillRect(x,y,24,20);
      ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.fillText(String(i+1),x+3,y+15);
    });
    apply.disabled=!rows.some(row=>row.checkbox.checked);
  }
  cancel.onclick=()=>dialog.close();
  reference.onchange=()=>{width.value='';paint();};
  apply.onclick=()=>{
    if(!dialog.open||signal.aborted||!guard())return;
    if(!width.reportValidity()||!thickness.reportValidity())return;
    const factor=width.valueAsNumber/rows[Number(reference.value)].span;
    try{
      const additions=rows.filter(r=>r.checkbox.checked).map(({name,points})=>({
        ...core.makeOutline(points.map(([x,y])=>[x*factor,(canvas.height-y)*factor])),
        name:name.value.trim(),material:material.value.trim(),thickness:thickness.valueAsNumber,quantity:1
      }));
      if(!additions.length)return;
      onAccept(additions);dialog.close();
    }catch(error){status.textContent=t(error.message==='invalidName'?'invalidName':'badGeometry');}
  };
  controls.append(apply,cancel);dialog.append(title,help,preview,list,settings,status,controls);host.append(dialog);
  const abort=()=>{if(dialog.open)dialog.close();};
  signal.addEventListener('abort',abort,{once:true});
  dialog.addEventListener('close',()=>{
    signal.removeEventListener('abort',abort);dialog.remove();if(trigger.isConnected&&host.open)trigger.focus({preventScroll:true});
  },{once:true});
  paint();dialog.showModal();
}
