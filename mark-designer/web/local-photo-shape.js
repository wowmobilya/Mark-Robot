"use strict";
(() => {
  const host=document.getElementById("local-photo-shape");
  if(!host||!["127.0.0.1","localhost","[::1]"].includes(location.hostname))return;
  const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
  const action=(title,fn)=>{const b=el("button",title);b.type="button";b.onclick=fn;return b;};
  let active=null,file=null,frame=null,url=null,version=0;
  const note=el("p");note.setAttribute("role","status");
  const modal=el("dialog");modal.setAttribute("aria-label","معاينة تقدير الصورة");
  const preview=action("فتح التقدير ثلاثي الأبعاد",()=>{
    if(!file)return;
    frame=el("iframe");frame.title="تقدير TripoSR";frame.allow="camera; xr-spatial-tracking; fullscreen";
    frame.referrerPolicy="no-referrer";frame.style.cssText="width:100%;min-height:60vh;border:0";
    frame.src="./model-preview.html?source=scan";modal.append(frame);modal.showModal();
  });
  modal.append(action("إغلاق المعاينة",()=>modal.close()));
  modal.addEventListener("close",()=>{frame?.remove();frame=null;});
  window.addEventListener("message",event=>{
    if(file&&modal.open&&event.origin===location.origin&&event.source===frame?.contentWindow&&event.data?.type==="mark-model-preview-ready")
      event.source.postMessage({type:"mark-model-preview-file",file},location.origin);
  });
  const download=el("a","تنزيل GLB");download.download="estimated-sofa.glb";download.className="action";
  const result=el("div");result.className="controls";result.hidden=true;result.append(preview,download);
  function clear(){
    version++;active?.abort();active=null;file=null;
    if(modal.open)modal.close();
    if(url)URL.revokeObjectURL(url);url=null;download.removeAttribute("href");
    result.hidden=true;note.textContent="";build.disabled=false;
  }
  const build=action("تقدير المجسّم من هذه الصورة",async()=>{
    clear();const seq=version;
    try{
      const width=Number(document.getElementById("width")?.value);
      if(!Number.isFinite(width)||width<1||width>1500)throw Error("أدخل العرض الحقيقي بالسنتيمتر.");
      build.disabled=true;const blob=await window.MarkCameraScan?.currentCutout();
      if(version!==seq)return;
      if(!blob)throw Error("اختر صورة وحدّد حدود القطعة أولًا.");
      note.textContent="محرك TripoSR يعيد بناء سطح القطعة على حاسوب الورشة…";
      active=new AbortController();
      const response=await fetch("/api/photo-shape",{method:"POST",redirect:"error",cache:"no-store",credentials:"same-origin",
        headers:{"Content-Type":"image/png","X-Mark-Width-Cm":String(width)},body:blob,signal:active.signal});
      if(!response.ok)throw Error((await response.json()).error||"تعذّر إنشاء المجسّم.");
      const bytes=await response.blob();if(version!==seq)return;
      file=new File([bytes],"estimated-sofa.glb",{type:"model/gltf-binary"});
      url=URL.createObjectURL(file);download.href=url;result.hidden=false;note.textContent="اكتمل التقدير. افحص الجوانب المخفية من أكثر من زاوية.";
    }catch(error){if(seq===version)note.textContent=error.message;}
    finally{if(seq===version){active=null;build.disabled=false;}}
  });
  document.getElementById("width")?.addEventListener("input",clear);
  window.addEventListener("mark-scan-cutout-change",clear);
  window.addEventListener("pagehide",clear);
  fetch("/api/photo-shape",{redirect:"error",cache:"no-store"}).then(async response=>{
    if(!response.ok||!(await response.json()).available)return;
    host.append(el("h2","تقدير من صورة واحدة"),el("p","يُقدّر TripoSR الأسطح المخفية والألوان. يضبط العرض المُدخل أطول محور أفقي، وتبقى الأبعاد الأخرى تقديرية."),build,note,result,modal);
    host.hidden=false;
  }).catch(()=>{});
})();
