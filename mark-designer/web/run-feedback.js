"use strict";
window.MarkRun=(()=>{
  const copy={
    ar:["استلم مارك طلبك","بدأ مارك التنفيذ","جارٍ إلغاء الطلب…","أُلغي الطلب","اكتمل العمل","تعذّر إكمال العمل","إلغاء الأمر","مضى","متبقٍ تقريبًا","بانتظار تقدير الوقت","ث","رندر","تصدير","تصميم","استشارة"],
    en:["Request received","Mark started working","Cancelling…","Cancelled","Completed","Unable to finish","Cancel","Elapsed","About left","Estimating time","s","Render","Export","Design","Consultation"],
    tr:["Talep alındı","Mark çalışmaya başladı","İptal ediliyor…","İptal edildi","Tamamlandı","Tamamlanamadı","İptal et","Geçen","Yaklaşık kalan","Süre hesaplanıyor","sn","Render","Dışa aktar","Tasarım","Danışma"],
    fr:["Demande reçue","Mark a commencé","Annulation…","Annulé","Terminé","Échec","Annuler","Écoulé","Restant estimé","Estimation en cours","s","Rendu","Export","Conception","Conseil"],
    ru:["Запрос принят","Марк начал работу","Отмена…","Отменено","Готово","Не удалось завершить","Отменить","Прошло","Осталось примерно","Оценка времени","с","Рендер","Экспорт","Проект","Консультация"]};
  const words=()=>copy[window.DesignerLanguage?.current?.()]||copy.ar,active=new Map();
  let block,heading,detail,meter,shown,ticker;
  function mount(){
    if(block?.isConnected)return;
    block=document.createElement("aside");block.className="mark-run-state";block.hidden=true;block.setAttribute("aria-label","Mark");
    heading=document.createElement("strong");heading.setAttribute("role","status");detail=document.createElement("span");meter=document.createElement("progress");meter.max=100;meter.setAttribute("aria-label","Progress");
    block.append(heading,detail,meter);const stage=document.querySelector(".studio-stage");if(stage)stage.querySelector(".section-head")?.after(block);else document.body.append(block);
  }
  function draw(){
    const r=shown;if(!r)return;mount();block.hidden=false;const w=words(),title=w[({received:0,running:1,cancelling:2,cancelled:3,done:4,failed:5})[r.phase]];
    const text=[r.phase==="running"?w[0]+" · "+title:title,w[({render:11,export:12,brief:13,advisor:14,variants:13})[r.label]]].filter(Boolean).join(" · ");if(heading.textContent!==text)heading.textContent=text;
    const elapsed=((r.finished||performance.now())-r.time)/1000;
    const items=[w[7]+" "+Math.floor(elapsed)+" "+w[10]];
    if(r.pct!=null)items.unshift(Math.floor(r.pct)+"%");
    if(r.finished){if(r.message)items.push(r.message);}else if(r.phase==="running"){items.push(Number.isFinite(r.remaining)?w[8]+" "+Math.max(1,Math.ceil(r.remaining-(performance.now()-r.sampleTime)/1000))+" "+w[10]:w[9]);}
    detail.textContent=items.join(" · ");meter.hidden=r.finished!==null;if(r.pct==null)meter.removeAttribute("value");else meter.value=r.pct;
    block.dataset.state=r.phase;
  }
  const renderReady={
    ar:["صورة الموديل جاهزة في مارك ديزاينر.","فيديو الموديل جاهز في مارك ديزاينر."],
    en:["Your model image is ready in Mark Designer.","Your model video is ready in Mark Designer."],
    tr:["Model görseliniz Mark Designer'da hazır.","Model videonuz Mark Designer'da hazır."],
    fr:["L’image du meuble est prête dans Mark Designer.","La vidéo du meuble est prête dans Mark Designer."],
    ru:["Изображение модели готово в Mark Designer.","Видео модели готово в Mark Designer."]
  };
  function speak(r){
    const voice=window.MarkDesignerVoice;
    if(!voice?.hasStatusAudio||document.getElementById("voiceToggle")?.getAttribute("aria-pressed")!=="true")return;
    if(r.phase==="received"||r.phase==="done")voice.play(r.phase==="received"?"working":"ready").catch(()=>{});
  }
  function start(button,opts={}){
    if(!button||active.has(button))return null;
    const clock=performance.now(),ctrl=new AbortController(),r={label:opts.label,phase:"received",pct:0,time:clock,startedAt:0,finished:null,remaining:null,sampleTime:clock,message:""};
    const saved=document.createDocumentFragment();while(button.firstChild)saved.append(button.firstChild);
    const oldTitle=button.title,oldAria=button.getAttribute("aria-label"),w=words();
    active.set(button,r);shown=r;button.disabled=false;button.classList.add("mark-run-cancel");button.textContent=w[6];button.setAttribute("aria-label",w[6]);button.title=w[6];
    function finish(phase,message){
      if(r.finished!==null)return;r.phase=phase;r.finished=performance.now();r.message=typeof message==="string"?message:"";if(phase==="done")r.pct=100;
      if(phase==="done"&&r.label==="render"&&typeof readyNotification==="function"){
        const messages=renderReady[window.DesignerLanguage?.current?.()]||renderReady.ar;
        readyNotification(true,messages[opts.output==="video"?1:0]);
      }
      active.delete(button);button.removeEventListener("click",cancel,true);button.classList.remove("mark-run-cancel");button.replaceChildren(saved);button.disabled=false;button.title=oldTitle;
      if(oldAria===null)button.removeAttribute("aria-label");else button.setAttribute("aria-label",oldAria);
      if(shown===r){draw();speak(r);if(active.size){shown=Array.from(active.values()).at(-1);draw();}}
      if(!active.size){clearInterval(ticker);ticker=null;}
    }
    async function cancel(event){
      event?.preventDefault();event?.stopImmediatePropagation();if(r.finished!==null||r.phase==="cancelling"||performance.now()-clock<500)return;
      r.phase="cancelling";shown=r;ctrl.abort();draw();
      try{await opts.onCancel?.();if(!opts.confirmCancel)finish("cancelled");}catch(err){finish("failed",err?.message);}
    }
    button.addEventListener("click",cancel,true);draw();speak(r);if(!ticker)ticker=setInterval(draw,750);
    return {signal:ctrl.signal,started(){if(r.phase!=="received")return;r.phase="running";r.startedAt=performance.now();r.pct=null;draw();},
      progress(value,remaining){if(r.finished!==null||r.phase==="cancelling")return;if(r.phase==="received"){r.phase="running";r.startedAt=performance.now();}
        if(Number.isFinite(value))r.pct=Math.max(r.pct||0,Math.min(99,value));else r.pct=null;
        r.sampleTime=performance.now();const duration=(r.sampleTime-r.startedAt)/1000;
        r.remaining=Number.isFinite(remaining)&&remaining>=0?remaining:r.pct>=5&&r.pct<98&&duration>=1.5?duration*(100-r.pct)/r.pct:null;draw();},
      end:msg=>finish("done",msg),fail:msg=>finish("failed",msg),cancelled:msg=>finish("cancelled",msg)};
  }
  return {start,active:button=>active.has(button)};
})();
