"use strict";
(()=>{
  const plan=document.getElementById("planPane"),photo=document.getElementById("photoPane"),planTab=document.getElementById("planTab"),photoTab=document.getElementById("photoTab");
  if(!plan||!photo||!planTab)return;
  const strings={
    ar:["الرندر","من الأمام","من الجانب","من الأعلى","رندر الكتالوج","السابق","التالي","تقليب تلقائي","إيقاف التقليب","حفظ الصورة","جارٍ إعداد الصور","تعذّر رسم هذه الزاوية","صورة مرجعية","إعادة المحاولة"],
    en:["Renders","Front","Side","Above","Catalogue render","Previous","Next","Play slides","Pause slides","Save image","Rendering views","Unable to render this view","Reference image","Retry"],
    tr:["Render","Önden","Yandan","Üstten","Katalog görseli","Önceki","Sonraki","Slaytları oynat","Duraklat","Görseli kaydet","Görünümler hazırlanıyor","Görünüm oluşturulamadı","Referans görseli","Tekrar dene"],
    fr:["Rendus","Face","Côté","Dessus","Rendu catalogue","Précédent","Suivant","Diaporama","Pause","Enregistrer","Rendu en cours","Rendu impossible","Image de référence","Réessayer"],
    ru:["Рендеры","Спереди","Сбоку","Сверху","Каталожный рендер","Назад","Вперёд","Слайд-шоу","Пауза","Сохранить","Рендер ракурсов","Не удалось создать ракурс","Референс","Повторить"]};
  const t=i=>(strings[window.DesignerLanguage?.current()]||strings.ar)[i];
  const mediaWords={
    ar:["تكبير الصورة","تصغير الصورة","ملاءمة الصورة","فيديو دوران التصميم","حفظ الفيديو","تعذّر تشغيل الفيديو هنا. احفظه لفتحه في مشغّل الفيديو."],
    en:["Zoom in","Zoom out","Fit image","Model turntable video","Save video","Playback is unavailable here. Save the video to open it in a media player."],
    tr:["Yakınlaştır","Uzaklaştır","Görseli sığdır","Model dönüş videosu","Videoyu kaydet","Video burada oynatılamıyor. Medya oynatıcıda açmak için kaydedin."],
    fr:["Agrandir","Réduire","Ajuster l’image","Vidéo de rotation du modèle","Enregistrer la vidéo","Lecture indisponible ici. Enregistrez la vidéo pour l’ouvrir dans un lecteur."],
    ru:["Увеличить","Уменьшить","Вписать изображение","Видео вращения модели","Сохранить видео","Не удалось воспроизвести видео. Сохраните его и откройте в видеоплеере."]};
  const mediaText=i=>(mediaWords[window.DesignerLanguage?.current()]||mediaWords.ar)[i];
  const filingScope=()=>window.designerFilingScope?.()??window.DesignerLearning?.scope?.();
  const el=tag=>document.createElement(tag);
  function button(){const b=el("button");b.type="button";b.className="secondary";return b;}
  const tabButton=button(),pane=el("section"),surface=el("div"),img=el("img"),progress=el("progress"),line=el("div"),caption=el("span"),prev=button(),next=button(),play=button(),save=button(),retry=button();
  tabButton.id="galleryTab";tabButton.setAttribute("aria-controls","galleryPane");planTab.parentElement.append(tabButton);
  pane.id="galleryPane";pane.hidden=true;surface.className="gallery-surface";line.className="gallery-toolbar";caption.className="gallery-caption";caption.setAttribute("aria-live","polite");progress.max=100;retry.hidden=true;img.draggable=false;img.hidden=true;
  const movie=el("video"),zoomBar=el("div"),zoomIn=button(),zoomOut=button(),fit=button();
  movie.controls=true;movie.playsInline=true;movie.preload="metadata";movie.hidden=true;
  zoomBar.className="gallery-zoom";zoomBar.append(zoomOut,fit,zoomIn);
  zoomIn.textContent="+";zoomOut.textContent="−";surface.tabIndex=0;
  surface.append(img,movie,progress,retry);line.append(prev,caption,next,play,save,zoomBar);pane.append(surface,line);plan.after(pane);
  const angles=[[-.88,.38],[.78,.37],[-.30,1.02]];
  let items=[],index=0,signature="",spec=null,worker=null,epoch=0,cycle=null,pending=null,focusedPreview=false,scope=null,shown=null;
  const key=s=>JSON.stringify([s?.name,s?.material,s?.parts,s?.sofaBuildUp,s?.sofaMeasurements]);
  function stopCycle(){clearInterval(cycle);cycle=null;}
  function stopWorker(){if(worker){worker.terminate();worker=null;}epoch++;}
  function clearMovie(){if(movie.hasAttribute("src")){movie.pause();movie.removeAttribute("src");movie.load();}}
  function reset(){stopWorker();stopCycle();clearMovie();resetZoom();for(const item of items)if(item.blob)URL.revokeObjectURL(item.url);items=[];index=0;shown=null;img.removeAttribute("src");}
  function display(){
    const slide=items[index],dir=window.DesignerLanguage?.current()==="ar";tabButton.textContent=t(0);tabButton.setAttribute("aria-pressed",String(!pane.hidden));
    prev.textContent=dir?"→":"←";next.textContent=dir?"←":"→";prev.setAttribute("aria-label",t(5));next.setAttribute("aria-label",t(6));
    const isMovie=slide?.video===true,title=isMovie?mediaText(3):slide?t(slide.title):"";
    if(shown!==slide){clearMovie();resetZoom();shown=slide;}
    play.textContent=cycle?"Ⅱ":"▶";play.setAttribute("aria-label",t(cycle?8:7));play.setAttribute("aria-pressed",String(!!cycle));save.textContent=isMovie?mediaText(4):t(9);retry.textContent=t(13);
    img.hidden=!slide?.url||isMovie;movie.hidden=!isMovie;
    if(!img.hidden){if(img.getAttribute("src")!==slide.url)img.src=slide.url;img.alt=(spec?.name||"")+" · "+title;}else{img.removeAttribute("src");img.alt="";}
    if(isMovie){if(movie.getAttribute("src")!==slide.url)movie.src=slide.url;movie.setAttribute("aria-label",title);}
    zoomBar.hidden=img.hidden;surface.classList.toggle("gallery-image",!img.hidden);
    [zoomIn,zoomOut,fit].forEach((button,i)=>{button.title=mediaText(i);button.setAttribute("aria-label",mediaText(i));});
    const failed=!!slide?.error;progress.hidden=!slide||!!slide.url||failed;retry.hidden=!failed;progress.value=slide?.percent||0;
    caption.textContent=slide?(slide.playbackFailed?mediaText(5):slide.url?title:failed?t(11):t(10))+" · "+(index+1)+" / "+items.length:"";
    prev.disabled=next.disabled=items.length<2;play.disabled=items.filter(s=>s.url).length<2;save.disabled=!slide?.url;
  }
  function show(scroll){
    photo.hidden=true;plan.hidden=true;pane.hidden=false;planTab.setAttribute("aria-pressed","false");photoTab.setAttribute("aria-pressed","false");display();
    if(scroll)pane.closest(".studio-stage")?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  function fill(){
    if(worker||!spec||pane.hidden||document.hidden)return;
    const i=items[index]?.view&&!items[index].url&&!items[index].error?index:items.findIndex(s=>s.view&&!s.url&&!s.error);
    if(i<0)return;const slide=items[i],revision=epoch;
    try{worker=new Worker("./studio-render.js");}catch{slide.error=true;display();return;}
    const current=worker;
    function finish(){current.terminate();if(worker===current)worker=null;if(revision===epoch){display();fill();}}
    current.onerror=()=>{if(revision===epoch)slide.error=true;finish();};
    current.onmessage=async e=>{
      if(revision!==epoch)return;
      if(e.data.error){slide.error=true;finish();}
      else if(e.data.blob||e.data.rgba){
        const live=()=>revision===epoch&&worker===current&&items.includes(slide);
        try{const image=await window.MarkStudioFrame.decode(e.data,live);if(!live())return;slide.blob=image;slide.url=URL.createObjectURL(image);}
        catch{if(live())slide.error=true;}finally{finish();}
      }
      else if(Number.isFinite(e.data.progress)){slide.percent=e.data.progress;if(i===index)progress.value=slide.percent;}
    };
    current.postMessage({spec,reporting:true,view:{width:800,height:520,yaw:slide.view[0],elevation:slide.view[1]}});
  }
  function preview(input,scroll=true,detached=false){
    const id=key(input),who=filingScope();if(id!==signature||!items.length||who!==scope){reset();scope=who;signature=id;spec=structuredClone(window.MarkSofaProject?.catalogModel?.(input)??input);items=angles.map((v,i)=>({view:v,title:i+1}));}
    focusedPreview=detached;show(scroll);fill();
  }
  function leave(){clearTimeout(pending);if(pane.hidden)return;stopCycle();stopWorker();if(!movie.hidden)movie.pause();resetZoom();pane.hidden=true;tabButton.setAttribute("aria-pressed","false");}
  function move(by){if(!items.length)return;index=(index+by+items.length)%items.length;display();fill();}
  prev.onclick=()=>{stopCycle();move(-1);};next.onclick=()=>{stopCycle();move(1);};
  play.onclick=()=>{if(cycle)stopCycle();else cycle=setInterval(()=>{if(document.hidden||pane.hidden){stopCycle();display();return;}if(items[(index+1)%items.length]?.url)move(1);},4500);display();};
  retry.onclick=()=>{if(items[index])delete items[index].error;display();fill();};
  function currentSlide(){try{return scope===filingScope()&&(focusedPreview||key(model())===signature)&&!(typeof pieceDirty!=="undefined"&&pieceDirty&&!focusedPreview);}catch{return false;}}
  save.onclick=async()=>{const item=items[index];if(!item?.url||!currentSlide())return;const a=el("a");a.href=item.url;a.download=(spec?.name||"Mark")+(item.video?"-360.mp4":"-"+(index+1)+(item.url.endsWith(".jpg")?".jpg":".png"));try{await downloadLink(a,spec.name,item.blob,scope);}catch(error){if(shown===item&&currentSlide())caption.textContent=error.message;}};
  movie.addEventListener("play",()=>{stopCycle();if(!currentSlide()){reset();}display();});
  movie.addEventListener("error",()=>{if(movie.error&&shown?.video&&movie.getAttribute("src")===shown.url){shown.playbackFailed=true;display();}});
  tabButton.onclick=()=>{try{preview(model(),false);}catch{leave();}};
  const pointers=new Map();
  let zoom=1,panX=0,panY=0,swipe=null,paintFrame=0;
  const clamp=(value,limit)=>Math.max(-limit,Math.min(limit,value));
  function paintZoom(){
    paintFrame=0;
    const w=surface.clientWidth,h=surface.clientHeight;
    if(w&&h&&img.naturalWidth&&img.naturalHeight){
      const contain=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      panX=clamp(panX,Math.max(0,(img.naturalWidth*contain*zoom-w)/2));
      panY=clamp(panY,Math.max(0,(img.naturalHeight*contain*zoom-h)/2));
    }
    img.style.transform='translate('+panX+'px, '+panY+'px) scale('+zoom+')';
    fit.textContent=Math.round(100*zoom)+'%';zoomOut.disabled=fit.disabled=zoom<=1;zoomIn.disabled=zoom>=4;
    surface.classList.toggle("gallery-zoomed",zoom>1);
  }
  function paintSoon(){if(!paintFrame)paintFrame=requestAnimationFrame(paintZoom);}
  function resetZoom(){pointers.clear();swipe=null;zoom=1;panX=panY=0;paintSoon();}
  function magnify(target,from,to=from){
    const next=Math.max(1,Math.min(4,target)),ratio=next/zoom;
    panX=to.x-(from.x-panX)*ratio;panY=to.y-(from.y-panY)*ratio;
    zoom=next;if(zoom===1)panX=panY=0;paintSoon();
  }
  function point(e){const r=surface.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};}
  function pair(){
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function changeZoom(factor,at={x:0,y:0}){if(img.hidden)return;stopCycle();magnify(zoom*factor,at);display();}
  zoomIn.onclick=()=>changeZoom(1.35);zoomOut.onclick=()=>changeZoom(1/1.35);
  fit.onclick=()=>{stopCycle();resetZoom();display();};
  img.onload=paintSoon;new ResizeObserver(paintSoon).observe(surface);
  surface.addEventListener("wheel",e=>{
    if(img.hidden||!e.deltaY)return;
    e.preventDefault();changeZoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1),250)*.003),point(e));
  },{passive:false});
  surface.addEventListener("pointerdown",e=>{
    if(img.hidden||e.button!==0||pointers.size>=2)return;
    stopCycle();display();const p=point(e);pointers.set(e.pointerId,p);
    swipe=pointers.size===1&&zoom===1?p:null;
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove",e=>{
    const previous=pointers.get(e.pointerId);if(!previous)return;
    const p=point(e),before=pointers.size===2?pair():null;pointers.set(e.pointerId,p);
    if(before){const after=pair();magnify(zoom*after.distance/Math.max(1,before.distance),before,after);}
    else if(zoom>1){panX+=p.x-previous.x;panY+=p.y-previous.y;paintSoon();}
  });
  function release(e){
    if(!pointers.delete(e.pointerId))return;
    const start=swipe;swipe=null;if(!start||e.type!=="pointerup"||zoom!==1)return;
    const end=point(e),dx=end.x-start.x,dy=end.y-start.y;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.5)move((dx<0?1:-1)*(document.documentElement.dir==="rtl"?-1:1));
  }
  for(const event of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(event,release);
  pane.addEventListener("keydown",e=>{
    if(!movie.hidden&&e.target===movie)return;
    if(e.target===surface&&!img.hidden){
      if(["+","=","-","0"].includes(e.key)){e.preventDefault();if(e.key==="0")fit.click();else changeZoom(e.key==="-"?1/1.35:1.35);return;}
      if(zoom>1&&e.key.startsWith("Arrow")){e.preventDefault();panX+=({ArrowLeft:45,ArrowRight:-45})[e.key]||0;panY+=({ArrowUp:45,ArrowDown:-45})[e.key]||0;paintSoon();return;}
    }
    if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();stopCycle();move((e.key==="ArrowRight"?1:-1)*(document.documentElement.dir==="rtl"?-1:1));}
  });
  function queue(scroll=false){
    clearTimeout(pending);pending=setTimeout(()=>{try{preview(model(),scroll);}catch{leave();}},260);
  }
  document.addEventListener("designer-model-updated",()=>{
    if(focusedPreview)return;
    if(items.length&&!currentSlide()){reset();display();}
    if(!pane.hidden)queue(false);
  });
  document.getElementById("design")?.addEventListener("input",e=>{if(!pane.hidden&&!focusedPreview&&["width","depth","height","thickness","shape","count","family","material"].includes(e.target.id))queue(false);});
  document.addEventListener("designer-render-ready",e=>{
    const {spec:input,blob,kind,jobId,videoUrl}=e.detail||{};if(!input||!(blob instanceof Blob)||!blob.type.startsWith("image/"))return;
    try{
      if(key(model())!==key(input)||("scope" in e.detail&&e.detail.scope!==filingScope()))return;
      clearTimeout(pending);preview(input,false);
      for(const item of items.filter(s=>s.title===4)){if(item.blob)URL.revokeObjectURL(item.url);}
      items=items.filter(s=>s.title!==4);
      items.unshift({blob,url:URL.createObjectURL(blob),title:4});
      if(kind==="blender"&&typeof jobId==="string"&&/^[0-9a-f-]{36}$/i.test(jobId)&&videoUrl===new URL("./api/catalog-jobs/"+jobId+"/video",location.href).href){
        items.unshift({video:true,url:videoUrl,title:4});
      }
      index=0;e.preventDefault();show(true);fill();
    }catch{}
  });
  window.MarkGallery={leave,resume:()=>{
    if(focusedPreview&&items.length){show(false);fill();}else tabButton.click();
  },preview:input=>{clearTimeout(pending);preview(input,true,true);},reference:(url,title)=>{
    const u=new URL(url,location.href);if(u.origin!==location.origin||!u.pathname.includes("/examples/")||!u.pathname.endsWith(".jpg"))return;
    clearTimeout(pending);reset();signature="";scope=filingScope();spec={name:title};focusedPreview=true;items=[{url:u.href,title:12}];show(true);
  }};
  document.addEventListener("designer-scope-change",()=>{clearTimeout(pending);reset();scope=null;signature="";spec=null;focusedPreview=false;display();});
  document.addEventListener("designer-language-change",display);document.addEventListener("visibilitychange",()=>{if(document.hidden){stopCycle();if(!movie.hidden)movie.pause();}else fill();display();});
  window.addEventListener("pagehide",()=>{clearTimeout(pending);reset();display();});display();
})();
