"use strict";
(async()=>{
  if(!["127.0.0.1","localhost","[::1]"].includes(location.hostname))return;
  const panel=document.getElementById("filesPanel");if(!panel)return;
  const words={
    ar:["رندر كتالوج عبر Blender","جارٍ إضاءة المشهد ورندر القطع…","تنزيل رندر الكتالوج","تعذّر رندر هذا الموديل."],
    en:["Blender catalogue render","Rendering the parts and lighting…","Download catalogue render","Could not render this model."],
    tr:["Blender katalog görseli","Işıklar ve parçalar işleniyor…","Katalog görselini indir","Model işlenemedi."],
    fr:["Rendu catalogue Blender","Rendu des pièces et de la lumière…","Télécharger le rendu","Rendu impossible."],
    ru:["Каталожный рендер Blender","Рендер деталей и освещения…","Скачать рендер","Ошибка рендера."]};
  const t=()=>words[DesignerLanguage.current()]||words.ar;
  let available=false;try{const r=await fetch("./api/catalog-renderer",{cache:"no-store"});available=r.ok&&(await r.json()).available;}catch{}
  if(!available)return;
  const button=document.createElement("button"),status=document.createElement("p"),link=document.createElement("a");
  button.type="button";button.className="secondary";status.setAttribute("role","status");link.hidden=true;
  function labels(){button.textContent=t()[0];link.textContent=t()[2];}labels();document.addEventListener("designer-language-change",labels);
  panel.append(button,status,link);let output;
  button.onclick=async()=>{button.disabled=true;link.hidden=true;status.textContent=t()[1];
    try{const m=model(),r=await fetch("./api/catalog-still",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(m),signal:AbortSignal.timeout(320000)});
      if(!r.ok||r.headers.get("content-type")!=="image/png")throw Error();
      if(output)URL.revokeObjectURL(output);output=URL.createObjectURL(await r.blob());
      link.href=output;link.download=(m.name||"Mark")+"-catalog.png";link.hidden=false;status.textContent="";
    }catch{status.textContent=t()[3];}finally{button.disabled=false;}
  };
  window.addEventListener("pagehide",()=>{if(output)URL.revokeObjectURL(output);},{once:true});
})();
