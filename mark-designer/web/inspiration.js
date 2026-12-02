"use strict";
(()=>{
  function mount(){
    const panel=document.getElementById("modelPanel"),family=document.getElementById("family");
    if(!panel||!family||document.getElementById("designInspiration"))return;
    const disclosure=document.createElement("details"),title=document.createElement("summary");
    disclosure.id="designInspiration";title.textContent="مراجع التصميم والإلهام";disclosure.append(title);
    const list=document.createElement("div");list.style.cssText="display:grid;gap:4px;margin-block:8px";disclosure.append(list);
    function reference(name,detail,url){
      const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";
      link.style.cssText="display:grid;align-content:center;gap:1px;min-height:44px;padding:4px 9px;border-inline-start:2px solid var(--intarsia,#ba9964);color:inherit;text-decoration:none";
      const label=document.createElement("strong"),desc=document.createElement("small");
      label.textContent=name+" ↗";desc.textContent=detail;link.append(label,desc);list.append(link);return link;
    }
    const pins=reference("Pinterest","أفكار بصرية لنوع الموديل","https://www.pinterest.com/search/pins/");
    function current(){
      const subject=family.selectedOptions[0]?.textContent.trim()||"أثاث";
      pins.lastChild.textContent="صور وأفكار · "+subject;
      const url=new URL("https://www.pinterest.com/search/pins/");
      url.searchParams.set("q",subject+" تصميم أثاث");pins.href=url.href;
    }
    current();family.addEventListener("change",current);disclosure.addEventListener("toggle",current);
    pins.addEventListener("focus",current);pins.addEventListener("click",current);document.addEventListener("designer-model-updated",current);
    reference("Poliform · إيطاليا","كتالوج الطاولات الإيطالية","https://www.poliform.it/en/design/zone-jour/tables/");
    reference("CAMERICH · الصين","تصميم طاولة القهوة SPIN","https://www.camerich.com/engindex.php/index/info/id/114.html");
    reference("FreeCAD Woodworking","أدوات تصميم النجارة على GitHub","https://github.com/dprojects/Woodworking");
    reference("AutoCAD","دليل Autodesk لتبادل رسومات DXF وتحويلها إلى DWG","https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-Core/files/GUID-D4242737-58BB-47A5-9B0E-1E3DE7E7D647.htm");
    reference("Adobe Substance 3D Designer","دروس تكوين الخامات الرقمية","https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/getting-started/tutorials-learning");
    panel.append(disclosure);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
