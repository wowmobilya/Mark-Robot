const text={
  ar:['معرض الصور','إغلاق','تكبير','تصغير','ملاءمة الصورة','ملء الشاشة','إنهاء ملء الشاشة','حفظ الصورة','مشاركة الصورة','المشاركة غير متاحة هنا. يمكنك حفظ الصورة.','الصورة السابقة','الصورة التالية'],
  en:['Photo gallery','Close','Zoom in','Zoom out','Fit photo','Full screen','Exit full screen','Save photo','Share photo','Sharing is unavailable here. You can save the photo.','Previous photo','Next photo'],
  tr:['Fotoğraf galerisi','Kapat','Yakınlaştır','Uzaklaştır','Fotoğrafı sığdır','Tam ekran','Tam ekrandan çık','Fotoğrafı kaydet','Fotoğrafı paylaş','Paylaşım kullanılamıyor. Fotoğrafı kaydedebilirsiniz.','Önceki fotoğraf','Sonraki fotoğraf'],
  fr:['Galerie de photos','Fermer','Agrandir','Réduire','Ajuster la photo','Plein écran','Quitter le plein écran','Enregistrer la photo','Partager la photo','Le partage est indisponible ici. Vous pouvez enregistrer la photo.','Photo précédente','Photo suivante'],
  ru:['Галерея снимков','Закрыть','Увеличить','Уменьшить','Вписать снимок','На весь экран','Выйти из полного экрана','Сохранить фото','Поделиться фото','Поделиться здесь нельзя. Вы можете сохранить фото.','Предыдущий снимок','Следующий снимок']
};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));

// Keep only the most recent stills in this editor session, releasing native blob storage on eviction.
export function mountStillGallery(host,lang){
  const doc=host.ownerDocument,labels=text[lang]||text.en;
  const el=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
  function button(key,label,visible=label){
    const b=el('button','cad-button',visible);b.type='button';b.dataset.stillAction=key;b.title=label;b.setAttribute('aria-label',label);return b;
  }
  const open=button('gallery',labels[0]);open.hidden=true;open.setAttribute('aria-haspopup','dialog');host.append(open);
  const dialog=el('dialog','cad-still-gallery'),shell=el('section','cad-still-shell');
  dialog.setAttribute('aria-label',labels[0]);dialog.dataset.wardrobeStillGallery='';dialog.dir=lang==='ar'?'rtl':'ltr';
  const head=el('header'),heading=el('div','cad-still-heading'),title=el('strong'),resolution=el('bdi'),close=button('close',labels[1],'×');
  const zoomIn=button('zoom-in',labels[2],'+'),zoomOut=button('zoom-out',labels[3],'−'),fit=button('fit',labels[4],'100%');
  const full=button('fullscreen',labels[5],'⛶'),save=button('save',labels[7]),share=button('share',labels[8]);
  const prev=button('prev',labels[10],lang==='ar'?'›':'‹'),next=button('next',labels[11],lang==='ar'?'‹':'›');
  const counter=el('bdi'),status=el('p','cad-status'),image=el('img'),stage=el('div','cad-still-frame');
  const foot=el('footer'),pager=el('div','cad-still-pager'),tools=el('div','cad-still-controls');
  const files=el('div','cad-still-files');
  status.setAttribute('role','status');status.hidden=true;
  image.draggable=false;image.decoding='async';stage.append(image);
  heading.append(title,resolution);head.append(heading,close);pager.append(prev,counter,next);tools.append(zoomOut,fit,zoomIn,full);
  files.append(share,save);foot.append(pager,tools,files,status);shell.append(head,stage,foot);dialog.append(shell);
  // Attach outside the review panel, whose control decorator and scrolling apply only to inline actions.
  doc.body.append(dialog);
  const entries=[],pointers=new Map();let selected=0,zoom=1,x=0,y=0,gesture=null;
  function reset(){zoom=1;x=0;y=0;pointers.clear();gesture=null;paint();}
  function paint(){
    if(!dialog.open||!image.naturalWidth||!image.naturalHeight)return;
    resolution.textContent=image.naturalWidth+' × '+image.naturalHeight;
    const w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const bw=image.naturalWidth*ratio,bh=image.naturalHeight*ratio;
    x=clamp(x,-Math.max(0,(bw*zoom-w)/2),Math.max(0,(bw*zoom-w)/2));
    y=clamp(y,-Math.max(0,(bh*zoom-h)/2),Math.max(0,(bh*zoom-h)/2));
    image.style.width=bw+'px';image.style.height=bh+'px';
    image.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+zoom+')';
    fit.textContent=Math.round(zoom*100)+'%';zoomOut.disabled=zoom<=1;zoomIn.disabled=zoom>=6;
    stage.dataset.zoom=String(zoom);
  }
  function show(index){
    if(!entries.length)return;
    selected=clamp(index,0,entries.length-1);const entry=entries[selected];
    resolution.textContent='';image.alt=entry.name;image.src=entry.url;title.textContent=entry.name;
    counter.textContent=(selected+1)+' / '+entries.length;prev.disabled=selected===0;next.disabled=selected===entries.length-1;
    pager.hidden=entries.length<2;status.hidden=true;reset();
  }
  function zoomAt(value,cx=0,cy=0){
    const before=zoom;zoom=clamp(value,1,6);
    x=cx+(x-cx)*zoom/before;y=cy+(y-cy)*zoom/before;paint();
  }
  function pointerState(){
    const [a,b]=Array.from(pointers.values());if(!a)return null;
    if(!b)return {x:a.x,y:a.y,d:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  stage.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);gesture=pointerState();
  };
  stage.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    const before=gesture;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture=pointerState();
    x+=gesture.x-before.x;y+=gesture.y-before.y;
    if(before.d&&gesture.d){
      const r=stage.getBoundingClientRect();zoomAt(zoom*gesture.d/before.d,gesture.x-r.left-r.width/2,gesture.y-r.top-r.height/2);
    }else paint();
  };
  function release(e){pointers.delete(e.pointerId);gesture=pointerState();}
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
  stage.addEventListener('wheel',e=>{
    e.preventDefault();const r=stage.getBoundingClientRect();
    zoomAt(zoom*Math.exp(-clamp(e.deltaY,-300,300)*.002),e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2);
  },{passive:false});
  image.onload=paint;const resize=new ResizeObserver(paint);resize.observe(stage);
  function saveCurrent(){
    const entry=entries[selected];if(!entry)return;
    const a=el('a');a.href=entry.url;a.download=entry.filename;shell.append(a);a.click();a.remove();
  }
  share.onclick=async()=>{
    const entry=entries[selected];if(!entry)return;
    try{
      const file=new File([entry.blob],entry.filename,{type:entry.blob.type});
      const nav=doc.defaultView.navigator,data={files:[file],title:entry.name};
      if(!nav.share||!nav.canShare?.({files:[file]}))throw Error('NO_SHARE');
      await nav.share(data);
    }catch(err){if(err?.name!=='AbortError'&&dialog.open){status.textContent=labels[9];status.hidden=false;save.focus();}}
  };
  save.onclick=saveCurrent;prev.onclick=()=>show(selected-1);next.onclick=()=>show(selected+1);
  zoomIn.onclick=()=>zoomAt(zoom*1.5);zoomOut.onclick=()=>zoomAt(zoom/1.5);fit.onclick=reset;
  let immersive=false;
  function fullscreenState(value){
    immersive=value;dialog.toggleAttribute('data-immersive',value);full.setAttribute('aria-pressed',String(value));
    full.setAttribute('aria-label',labels[value?6:5]);full.title=labels[value?6:5];requestAnimationFrame(paint);
  }
  function onFullscreen(){if(doc.fullscreenElement===shell)fullscreenState(true);else if(immersive)fullscreenState(false);}
  doc.addEventListener('fullscreenchange',onFullscreen);
  full.onclick=async()=>{
    if(immersive){if(doc.fullscreenElement===shell)await doc.exitFullscreen().catch(()=>{});fullscreenState(false);}
    else {fullscreenState(true);try{await shell.requestFullscreen?.();}catch{/* The dialog still fills the app viewport. */}}
  };
  function dismiss(){dialog.close();}
  close.onclick=dismiss;
  dialog.onclose=()=>{
    if(dialog.open)return;
    if(doc.fullscreenElement===shell)doc.exitFullscreen().catch(()=>{});
    fullscreenState(false);image.removeAttribute('src');pointers.clear();gesture=null;
    if(open.isConnected)open.focus({preventScroll:true});
  };
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&immersive){e.preventDefault();full.click();}
    if(e.key==='+'||e.key==='='){e.preventDefault();zoomIn.click();}
    if(e.key==='-'){e.preventDefault();zoomOut.click();}
  });
  open.onclick=()=>{if(!entries.length||dialog.open)return;dialog.showModal();show(selected);close.focus({preventScroll:true});};
  return {
    add(blob,filename,name){
      entries.unshift({blob,filename,name,url:URL.createObjectURL(blob)});selected=0;
      if(entries.length>6)URL.revokeObjectURL(entries.pop().url);open.hidden=false;
      if(dialog.open)show(0);
    },
    dispose(){
      resize.disconnect();doc.removeEventListener('fullscreenchange',onFullscreen);
      if(dialog.open)dialog.close();dialog.remove();open.remove();
      for(const entry of entries)URL.revokeObjectURL(entry.url);entries.length=0;
    }
  };
}
