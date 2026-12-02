"use strict";
(async () => {
  if (!["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)) return;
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
  try {
    const response = await fetch("./api/catalog-renderer", {cache:"no-store"});
    if (!response.ok || !(await response.json()).available) return;
  } catch { return; }
  const button = document.createElement("button"), status = document.createElement("p"), link = document.createElement("a");
  button.id = "catalogRender"; button.type = "button"; button.className = "secondary";
  status.setAttribute("role","status"); link.hidden = true; panel.append(button,status,link);
  let active, url, sequence = 0;
  function resetImage() {
    link.hidden = true; link.removeAttribute("href");
    if (url) URL.revokeObjectURL(url); url = null;
  }
  function paint() {button.textContent = tr()[active ? 1 : 0];link.textContent = tr()[12];}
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
  button.onclick = async () => {
    if (active) {if(!active.control)await cancel();return;}
    resetImage();
    const id=crypto.randomUUID(), token=++sequence, controller=new AbortController();
    const run={id,controller};
    run.control=window.MarkRun?.start(button,{label:"render",confirmCancel:true,onCancel:()=>cancel(run)});
    if(window.MarkRun && !run.control)return;
    active=run;
    if(!run.control)paint();
    run.control?.signal.addEventListener("abort",()=>controller.abort(),{once:true});
    status.textContent=tr()[2];
    const signal=controller.signal, current=()=>active===run && sequence===token && !signal.aborted;
    const timeout=setTimeout(()=>{if(current())void cancel(run);},315000);
    try {
      const spec=model();
      const send=async (path,options={})=>{
        const response=await fetch(path,{...options,signal,cache:"no-store"});
        if(!response.ok)throw Error(String(response.status));
        return response;
      };
      const endpoint=base+"/"+id;
      let state=(await (await send(base,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({request_id:id,model:spec})})).json()).job;
      let confirmedStart=false;
      while(current()){
        if(!["accepted","running","succeeded"].includes(state.status))throw Error(state.status);
        status.textContent=tr()[stages[state.stage]??3];
        if(state.status!=="accepted"&&!confirmedStart){run.control?.started();confirmedStart=true;}
        if(Number.isFinite(state.progress))run.control?.progress(state.progress);
        if(state.status==="succeeded")break;
        await new Promise(resolve=>setTimeout(resolve,350));
        if(!current())return;
        state=(await (await send(endpoint)).json()).job;
      }
      if(!current())return;
      const response=await send(endpoint+"/image");
      if(response.headers.get("Content-Type")!=="image/png")throw Error("Invalid image");
      const blob=await response.blob(); if(!current())return;
      if(JSON.stringify(model())!==JSON.stringify(spec)){run.control?.end(tr()[9]);return;}
      const fallback=document.dispatchEvent(new CustomEvent("designer-render-ready",{cancelable:true,detail:{blob,spec,kind:"blender",name:spec.name,jobId:id}}));
      if(current() && fallback){
        url=URL.createObjectURL(blob);link.href=url;link.download=(spec.name||"Mark")+"-catalog.png";link.hidden=false;
      }
      run.control?.end(tr()[9]);
    }catch(error){
      if(current()){
        fetch(base+"/"+id+"/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",keepalive:true}).catch(()=>{});
        run.control?.fail(tr()[11]);status.textContent=tr()[11];
      }
    }finally{clearTimeout(timeout);if(current()){active=null;paint();}}
  };
})();
