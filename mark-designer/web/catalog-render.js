"use strict";
(async () => {
  const local=["127.0.0.1","localhost","[::1]"].includes(location.hostname);
  const panel = document.getElementById("filesPanel");
  if (!panel) return;
  const labels = {
    ar: ["رندر كتالوج Blender", "إلغاء الرندر", "بانتظار قبول الطلب", "قُبل الطلب", "بدأ Blender", "بناء القطع", "تجهيز الإضاءة", "رندر الصورة", "كتابة الصورة", "اكتمل الرندر", "أُلغي الرندر", "تعذّر إكمال الرندر", "حفظ الصورة"],
    en: ["Blender catalogue render", "Cancel render", "Submitting request", "Request accepted", "Blender started", "Building geometry", "Preparing lighting", "Rendering image", "Writing image", "Render complete", "Render cancelled", "Render failed", "Save image"],
    tr: ["Blender katalog görseli", "İptal et", "Gönderiliyor", "Kabul edildi", "Blender başladı", "Geometri hazırlanıyor", "Işık hazırlanıyor", "Görsel işleniyor", "Görsel yazılıyor", "Tamamlandı", "İptal edildi", "İşlem başarısız", "Görseli kaydet"],
    fr: ["Rendu catalogue Blender", "Annuler", "Envoi", "Demande acceptée", "Blender démarré", "Géométrie", "Éclairage", "Rendu en cours", "Enregistrement", "Rendu terminé", "Rendu annulé", "Échec du rendu", "Enregistrer"],
    ru: ["Каталог Blender", "Отменить", "Отправка", "Запрос принят", "Blender запущен", "Геометрия", "Освещение", "Рендеринг", "Запись", "Готово", "Отменено", "Ошибка рендера", "Сохранить"]
  };
  const tr = () => labels[window.DesignerLanguage?.current()] || labels.ar;
  const stages = {accepted:3,process_started:4,geometry:5,lighting:6,rendering:7,image_written:8,complete:9};
  const base = "./api/catalog-jobs";
  let blenderAvailable=false,videoAvailable=false;
  if(local){
    try{
      const response=await fetch("./api/catalog-renderer",{cache:"no-store",signal:AbortSignal.timeout(3000)});
      if(response.ok){
        const engines=await response.json();blenderAvailable=engines.available===true;videoAvailable=blenderAvailable&&engines.turntable===true;
      }
    }catch{}
  }
  const words={
    ar:["تصيير الموديل الحالي في الاستوديو","تصيير الموديل الحالي في Blender","يستخدم الاستوديو قطع الموديل وخاماتها على هذا الجهاز.","يستخدم Blender المحلي قطع الموديل وخاماتها.","التصيير غير متاح في هذا المتصفح.","طبّق تعديلات القطعة أو المحيط قبل التصيير."],
    en:["Render current model in Studio","Render current model in Blender","Studio renders the model’s parts and finishes on this device.","Local Blender renders the model’s parts and finishes.","Rendering is unavailable in this browser.","Apply the part or outline edits before rendering."],
    tr:["Güncel modeli Stüdyoda işle","Güncel modeli Blender’da işle","Stüdyo, modelin parçalarını ve kaplamalarını bu cihazda işler.","Yerel Blender modelin parçalarını ve kaplamalarını işler.","Bu tarayıcıda görsel işleme kullanılamıyor.","Önce parça veya kontur değişikliklerini uygulayın."],
    fr:["Rendre le modèle dans Studio","Rendre le modèle dans Blender","Studio effectue le rendu des pièces et des finitions sur cet appareil.","Blender local effectue le rendu des pièces et des finitions.","Le rendu est indisponible dans ce navigateur.","Appliquez les changements de pièce ou de contour avant le rendu."],
    ru:["Создать изображение в Studio","Создать изображение в Blender","Studio визуализирует детали и отделку модели на этом устройстве.","Локальный Blender визуализирует детали и отделку модели.","В этом браузере визуализация недоступна.","Примените изменения детали или контура до визуализации."]
  };
  function mountPhotoAction(){
    const pane=document.getElementById("photoPane"),studio=document.getElementById("studioRender2K"),photo=document.getElementById("photo");
    if(!pane||!photo)return;
    const block=document.createElement("div"),render=document.createElement("button"),feedback=document.createElement("p");
    block.className="analysis";render.id="photoModelRender";render.type="button";render.className="secondary";feedback.setAttribute("role","status");
    const files=document.createElement("button");files.id="photoModelFiles";files.type="button";files.className="secondary";
    const fileWords={
      ar:["مراجعة ملفات STEP وDXF","حدّد محيط القطعة من الصورة أو افتح موديلًا من اقتراحاتها أولًا."],
      en:["Review STEP and DXF files","Trace a part from this image or open one of its suggested models first."],
      tr:["STEP ve DXF dosyalarını incele","Önce fotoğraftan bir parça çizin veya önerilen modeli açın."],
      fr:["Vérifier les fichiers STEP et DXF","Tracez une pièce sur cette photo ou ouvrez un modèle proposé."],
      ru:["Проверить файлы STEP и DXF","Сначала обведите деталь на фото или откройте предложенную модель."]
    };
    const terms=()=>fileWords[window.DesignerLanguage?.current?.()]||fileWords.ar;
    let linked=null;
    document.addEventListener("designer-photo-applied",()=>{linked={file:sourceImage,family:document.getElementById("family").value};refresh();});
    document.addEventListener("designer-scope-change",()=>{linked=null;refresh();});
    document.addEventListener("designer-photo-unlinked",()=>{linked=null;});
    function linkedModel(){return linked&&linked.file===sourceImage&&linked.family===document.getElementById("family").value;}
    function requirePhotoModel(){
      if(linkedModel())return true;
      feedback.textContent=terms()[1];document.getElementById("photoMeasureToggle")?.focus();return false;
    }
    files.onclick=()=>{
      if(!requirePhotoModel())return;
      document.getElementById("filesTool").click();
      const review=document.getElementById("review");review.scrollIntoView({block:"center"});review.focus({preventScroll:true});
    };
    block.append(render,files,feedback);pane.append(block);
    const target=()=>blenderAvailable?document.getElementById("catalogRender"):studio;
    const output=()=>blenderAvailable?document.getElementById("catalogRenderState"):document.getElementById("renderState");
    const text=()=>words[window.DesignerLanguage?.current?.()]||words.ar;
    let watching=false;
    function refresh(){
      block.hidden=!photo.getAttribute("src");
      if(block.hidden)return;
      files.textContent=terms()[0];render.disabled=!target();render.textContent=window.MarkRun?.active(target())?tr()[1]:text()[blenderAvailable?1:0];
      const fields=["name","material"].map(id=>document.getElementById(id)?.value?.trim()).filter(Boolean);
      const summary=fields.length?fields.join(" · ")+" — ":"";
      feedback.textContent=watching&&output()?.textContent?output().textContent:summary+text()[!target()?4:blenderAvailable?3:2];
    }
    render.onclick=()=>{
      if(!window.MarkRun?.active(target())&&!requirePhotoModel())return;
      const tracing=document.getElementById("traceCanvas");
      if(!window.MarkRun?.active(target())&&(typeof pieceDirty!=="undefined"&&pieceDirty||tracing&&!tracing.hidden)){
        watching=false;feedback.textContent=text()[5];return;
      }
      watching=true;target()?.click();refresh();
    };
    const changes=new MutationObserver(refresh);
    if(output())changes.observe(output(),{childList:true,characterData:true,subtree:true});
    changes.observe(photo,{attributes:true,attributeFilter:["src"]});
    document.addEventListener("designer-model-updated",()=>{watching=false;refresh();});
    document.getElementById("design")?.addEventListener("input",e=>{
      if(["name","material"].includes(e.target.id)){watching=false;refresh();}
    });
    document.addEventListener("designer-language-change",refresh);
    window.addEventListener("pagehide",()=>changes.disconnect(),{once:true});refresh();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountPhotoAction,{once:true});
  else queueMicrotask(mountPhotoAction);
  if(!blenderAvailable)return;
  window.DesignerLearning?.confirmWorkshop?.();
  const button = document.createElement("button"), status = document.createElement("p"), link = document.createElement("a");
  const sceneLink=document.createElement("a"),videoLink=document.createElement("a"),videoButton=document.createElement("button");
  const videoLabels={
    ar:["تصيير فيديو دوران 360° · 4 ثوانٍ · Full HD","تنزيل الفيديو MP4","تصيير الفيديو"],
    en:["Render 360° video · 4 s · Full HD","Download MP4 video","Rendering video"],
    tr:["360° video oluştur · 4 sn · Full HD","MP4 videoyu indir","Video işleniyor"],
    fr:["Rendu vidéo 360° · 4 s · Full HD","Télécharger la vidéo MP4","Rendu vidéo en cours"],
    ru:["Создать видео 360° · 4 с · Full HD","Скачать видео MP4","Рендеринг видео"]
  };
  const videoText=()=>videoLabels[window.DesignerLanguage?.current()]||videoLabels.ar;
  const movie=document.createElement("video");movie.controls=true;movie.preload="none";movie.playsInline=true;movie.hidden=true;movie.style.maxWidth="100%";
  videoButton.id="catalogVideo";videoButton.type="button";videoButton.className="secondary";videoButton.hidden=!videoAvailable;
  videoLink.id="catalogVideoDownload";videoLink.hidden=true;
  const sceneLabels={ar:"تنزيل مشهد Blender مع دوران 360° (.blend)",en:"Download editable 360° Blender scene (.blend)",tr:"Düzenlenebilir 360° Blender sahnesini indir (.blend)",fr:"Télécharger la scène Blender 360° modifiable (.blend)",ru:"Скачать редактируемую сцену Blender 360° (.blend)"};
  const videoHelp={ar:"في Blender اختر Render ← Render Animation لحفظ فيديو MP4 مدته 4 ثوانٍ بجوار ملف المشهد.",en:"In Blender, choose Render → Render Animation to save a 4-second MP4 beside the scene.",tr:"Blender’da Render → Render Animation ile sahnenin yanına 4 saniyelik MP4 kaydedin.",fr:"Dans Blender, choisissez Render → Render Animation pour enregistrer un MP4 de 4 secondes à côté de la scène.",ru:"В Blender выберите Render → Render Animation, чтобы сохранить 4-секундный MP4 рядом со сценой."};
  const sceneHelp=document.createElement("p");sceneHelp.hidden=true;sceneHelp.id="catalogTurntableHelp";sceneLink.setAttribute("aria-describedby",sceneHelp.id);
  button.id = "catalogRender"; button.type = "button"; button.className = "secondary";
  status.id="catalogRenderState";status.setAttribute("role","status"); link.hidden = true;
  const renderActions=document.createElement("div"),downloads=document.createElement("div");
  renderActions.className=downloads.className="buttons";downloads.hidden=true;
  sceneLink.id="catalogSceneDownload";sceneLink.hidden=true;
  renderActions.append(button,videoButton);downloads.append(link,videoLink,sceneLink);
  panel.append(renderActions,status,movie,downloads,sceneHelp);
  const filingScope=()=>window.designerFilingScope?.()??window.DesignerLearning?.scope?.();
  let active, url, renderedModel, renderedScope, sequence = 0;
  function resetImage() {
    downloads.hidden=true;link.hidden=true;link.removeAttribute("href");
    videoLink.hidden=true;videoLink.removeAttribute("href");movie.hidden=true;
    if(movie.hasAttribute("src")){movie.pause();movie.removeAttribute("src");movie.load();}
    sceneLink.hidden=true;sceneHelp.hidden=true;sceneLink.removeAttribute("href");renderedModel=undefined;
    if (url) URL.revokeObjectURL(url); url = null;
  }
  function paint() {
    button.disabled=!!active&&active.button!==button;videoButton.disabled=!!active&&active.button!==videoButton;
    if(!active?.control||active.button!==button)button.textContent=tr()[active?.button===button?1:0];
    if(!active?.control||active.button!==videoButton)videoButton.textContent=active?.button===videoButton?tr()[1]:videoText()[0];
    videoLink.textContent=videoText()[1];movie.setAttribute("aria-label",videoText()[1]);link.textContent=tr()[12];
    const lang=window.DesignerLanguage?.current()||"ar";
    sceneLink.textContent=sceneLabels[lang]||sceneLabels.ar;sceneHelp.textContent=videoHelp[lang]||videoHelp.ar;
  }
  function stillCurrent(){
    try{return renderedScope===filingScope()&&renderedModel===JSON.stringify(model())&&!(typeof pieceDirty!=="undefined"&&pieceDirty);}
    catch{return false;}
  }
  for(const outputLink of [link,sceneLink,videoLink])outputLink.addEventListener("click",async event=>{
    if(stillCurrent()){
      event.preventDefault();
      try{await downloadLink(outputLink,JSON.parse(renderedModel).name,undefined,renderedScope);}catch(error){status.textContent=error.message;}
      return;
    }
    event.preventDefault();resetImage();
    status.textContent=(words[window.DesignerLanguage?.current()]||words.ar)[5];
  });
  document.addEventListener("designer-model-updated",()=>{if(renderedModel&&!stillCurrent())resetImage();});
  document.addEventListener("designer-scope-change",()=>{resetImage();if(active)void cancel();});
  paint(); document.addEventListener("designer-language-change",paint);
  async function cancel(run = active) {
    if (!run || run !== active) return;
    run.controller.abort();
    if(run.cancelling)return run.cancelling;
    run.cancelling=(async()=>{
      try {
        const response = await fetch(base+"/"+run.id+"/cancel",{
          method:"POST",headers:{"Content-Type":"application/json"},body:"{}",keepalive:true,
          signal:AbortSignal.timeout(10000)
        });
        if(!response.ok)throw Error(String(response.status));
        const {job}=await response.json();
        if(job.status==="succeeded"){run.control?.end(tr()[9]);status.textContent=tr()[9];}
        else if(job.status==="cancelled"){run.control?.cancelled(tr()[10]);status.textContent=tr()[10];}
        else throw Error(job.status);
      }catch{
        run.control?.fail(tr()[11]);status.textContent=tr()[11];
      }finally{
        if(active===run){active=null;paint();}
      }
    })();
    return run.cancelling;
  }
  window.addEventListener("pagehide",()=>{void cancel();resetImage();});
  button.onclick=()=>render(false);
  videoButton.onclick=()=>render(true);
  async function render(video){
    if(video&&!videoAvailable)return;
    if(active){if(!active.control)await cancel();return;}
    if(typeof pieceDirty!=="undefined"&&pieceDirty){status.textContent=(words[window.DesignerLanguage?.current()]||words.ar)[5];return;}
    resetImage();
    const id=crypto.randomUUID(), token=++sequence, controller=new AbortController();
    const run={id,controller,button:video?videoButton:button};
    run.control=window.MarkRun?.start(run.button,{label:"render",output:video?"video":"image",confirmCancel:true,onCancel:()=>cancel(run)});
    if(window.MarkRun && !run.control)return;
    active=run;
    paint();
    run.control?.signal.addEventListener("abort",()=>controller.abort(),{once:true});
    status.textContent=tr()[2];
    const signal=controller.signal, current=()=>active===run && sequence===token && !signal.aborted;
    const timeout=setTimeout(()=>{if(current())void cancel(run);},video?915000:315000);
    try {
      const spec=model(),scope=filingScope(),snapshot=JSON.stringify(spec);
      const visual=window.MarkSofaProject?.catalogModel?.(spec)??spec;
      const send=async (path,options={})=>{
        const response=await fetch(path,{...options,signal,cache:"no-store"});
        if(!response.ok)throw Error(String(response.status));
        return response;
      };
      const endpoint=base+"/"+id;
      let state=(await (await send(base,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request_id:id,model:visual,video})})).json()).job;
      let confirmedStart=false;
      while(current()){
        if(!["accepted","running","succeeded"].includes(state.status))throw Error(state.status);
        status.textContent=state.stage==="animation"?videoText()[2]+" · "+state.progress+"%":tr()[stages[state.stage]??3];
        if(state.status!=="accepted"&&!confirmedStart){run.control?.started();confirmedStart=true;}
        if(Number.isFinite(state.progress))run.control?.progress(state.progress);
        if(state.status==="succeeded")break;
        await new Promise(resolve=>setTimeout(resolve,video?1100:350));
        if(!current())return;
        state=(await (await send(endpoint)).json()).job;
      }
      if(!current())return;
      const response=await send(endpoint+"/image");
      if(response.headers.get("Content-Type")!=="image/png")throw Error("Invalid image");
      const blob=await response.blob(); if(!current())return;
      if(scope!==filingScope()||JSON.stringify(model())!==snapshot||(typeof pieceDirty!=="undefined"&&pieceDirty)){run.control?.end(tr()[9]);return;}
      renderedModel=snapshot;renderedScope=scope;
      if(video&&state.video_available){
        movie.src=endpoint+"/video";movie.hidden=false;
        videoLink.href=movie.src;videoLink.download=(spec.name||"Mark")+"-360.mp4";videoLink.hidden=false;
      }
      if(state.scene_available){
        sceneLink.href=endpoint+"/scene";sceneLink.download=(spec.name||"Mark")+"-catalog.blend";sceneLink.hidden=false;sceneHelp.hidden=false;
      }
      const videoUrl=video&&state.video_available?movie.src:null;
      const fallback=document.dispatchEvent(new CustomEvent("designer-render-ready",{cancelable:true,detail:{blob,spec,kind:"blender",name:spec.name,jobId:id,videoUrl,scope}}));
      if(current() && fallback){
        url=URL.createObjectURL(blob);link.href=url;link.download=(spec.name||"Mark")+"-catalog.png";link.hidden=false;
      }
      downloads.hidden=link.hidden&&videoLink.hidden&&sceneLink.hidden;
      run.control?.end(tr()[9]);
    }catch(error){
      if(current()){
        fetch(base+"/"+id+"/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",keepalive:true}).catch(()=>{});
        run.control?.fail(tr()[11]);status.textContent=tr()[11];
      }
    }finally{clearTimeout(timeout);if(current()){active=null;paint();}}
  };
})();
