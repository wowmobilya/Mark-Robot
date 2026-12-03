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
  const el=tag=>document.createElement(tag);
  function button(){const b=el("button");b.type="button";b.className="secondary";return b;}
  const tabButton=button(),pane=el("section"),surface=el("div"),img=el("img"),progress=el("progress"),line=el("div"),caption=el("span"),prev=button(),next=button(),play=button(),save=button(),retry=button();
  tabButton.id="galleryTab";tabButton.setAttribute("aria-controls","galleryPane");planTab.parentElement.append(tabButton);
  pane.id="galleryPane";pane.hidden=true;surface.className="gallery-surface";line.className="gallery-toolbar";caption.className="gallery-caption";caption.setAttribute("aria-live","polite");progress.max=100;retry.hidden=true;img.draggable=false;img.hidden=true;
  surface.append(img,progress,retry);line.append(prev,caption,next,play,save);pane.append(surface,line);plan.after(pane);
  const angles=[[-.88,.38],[.78,.37],[-.30,1.02]];
  let items=[],index=0,signature="",spec=null,worker=null,epoch=0,cycle=null,pending=null,focusedPreview=false;
  const key=s=>JSON.stringify([s?.name,s?.material,s?.parts]);
  function stopCycle(){clearInterval(cycle);cycle=null;}
  function stopWorker(){if(worker){worker.terminate();worker=null;}epoch++;}
  function reset(){stopWorker();stopCycle();for(const item of items)if(item.blob)URL.revokeObjectURL(item.url);items=[];index=0;}
  function display(){
    const slide=items[index],dir=window.DesignerLanguage?.current()==="ar";tabButton.textContent=t(0);tabButton.setAttribute("aria-pressed",String(!pane.hidden));
    prev.textContent=dir?"→":"←";next.textContent=dir?"←":"→";prev.setAttribute("aria-label",t(5));next.setAttribute("aria-label",t(6));
    play.textContent=cycle?"Ⅱ":"▶";play.setAttribute("aria-label",t(cycle?8:7));play.setAttribute("aria-pressed",String(!!cycle));save.textContent=t(9);retry.textContent=t(13);
    img.hidden=!slide?.url;if(slide?.url){if(img.getAttribute("src")!==slide.url)img.src=slide.url;img.alt=(spec?.name||"")+" · "+t(slide.title);}else{img.removeAttribute("src");img.alt="";}
    const failed=!!slide?.error;progress.hidden=!!slide?.url||failed;retry.hidden=!failed;progress.value=slide?.percent||0;
    caption.textContent=slide?(slide.url?t(slide.title):failed?t(11):t(10))+" · "+(index+1)+" / "+items.length:"";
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
    const id=key(input);if(id!==signature||!items.length){reset();signature=id;spec=structuredClone(input);items=angles.map((v,i)=>({view:v,title:i+1}));}
    focusedPreview=detached;show(scroll);fill();
  }
  function leave(){clearTimeout(pending);if(pane.hidden)return;stopCycle();stopWorker();pane.hidden=true;tabButton.setAttribute("aria-pressed","false");}
  function move(by){if(!items.length)return;index=(index+by+items.length)%items.length;display();fill();}
  prev.onclick=()=>{stopCycle();move(-1);};next.onclick=()=>{stopCycle();move(1);};
  play.onclick=()=>{if(cycle)stopCycle();else cycle=setInterval(()=>{if(document.hidden||pane.hidden){stopCycle();display();return;}if(items[(index+1)%items.length]?.url)move(1);},4500);display();};
  retry.onclick=()=>{if(items[index])delete items[index].error;display();fill();};
  save.onclick=async()=>{const item=items[index];if(!item?.url)return;const a=el("a");a.href=item.url;a.download=(spec?.name||"Mark")+"-"+(index+1)+(item.url.endsWith(".jpg")?".jpg":".png");try{await downloadLink(a,spec.name,item.blob);}catch(error){caption.textContent=error.message;}};
  tabButton.onclick=()=>{try{preview(model(),false);}catch{leave();}};
  let start=null;
  surface.addEventListener("pointerdown",e=>{if(e.target===retry)return;start=[e.clientX,e.clientY];});
  surface.addEventListener("pointerup",e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.5){stopCycle();move((dx<0?1:-1)*(document.documentElement.dir==="rtl"?-1:1));}});
  surface.addEventListener("pointercancel",()=>{start=null;});pane.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();stopCycle();move((e.key==="ArrowRight"?1:-1)*(document.documentElement.dir==="rtl"?-1:1));}});
  function queue(scroll=false){
    clearTimeout(pending);pending=setTimeout(()=>{try{preview(model(),scroll);}catch{leave();}},260);
  }
  document.addEventListener("designer-model-updated",()=>{if(!pane.hidden&&!focusedPreview)queue(false);});
  document.getElementById("design")?.addEventListener("input",e=>{if(!pane.hidden&&!focusedPreview&&["width","depth","height","thickness","shape","count","family","material"].includes(e.target.id))queue(false);});
  document.addEventListener("designer-render-ready",e=>{
    const {spec:input,blob}=e.detail||{};if(!input||!(blob instanceof Blob)||!blob.type.startsWith("image/"))return;
    try{if(key(model())!==key(input))return;clearTimeout(pending);preview(input,false);const old=items.findIndex(s=>s.title===4);if(old>=0){const previous=items.splice(old,1)[0];URL.revokeObjectURL(previous.url);}
      items.unshift({blob,url:URL.createObjectURL(blob),title:4});index=0;e.preventDefault();show(true);fill();}catch{}
  });
  window.MarkGallery={leave,resume:()=>{
    if(focusedPreview&&items.length){show(false);fill();}else tabButton.click();
  },preview:input=>{clearTimeout(pending);preview(input,true,true);},reference:(url,title)=>{
    const u=new URL(url,location.href);if(u.origin!==location.origin||!u.pathname.includes("/examples/")||!u.pathname.endsWith(".jpg"))return;
    clearTimeout(pending);reset();signature="";spec={name:title};focusedPreview=true;items=[{url:u.href,title:12}];show(true);
  }};
  document.addEventListener("designer-language-change",display);document.addEventListener("visibilitychange",()=>{if(document.hidden)stopCycle();else fill();display();});
  window.addEventListener("pagehide",()=>{clearTimeout(pending);reset();},{once:true});display();
})();
