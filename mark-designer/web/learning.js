"use strict";
window.DesignerLearning=(()=>{
  const protectedFields=new Set(),previous=new Map(),byId=id=>document.getElementById(id);
  let visibleAccount,workshop=false;
  function scope(){
    if(parent===window)return workshop&&/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)&&!window.MarkDesignerStatic?.active?"workshop:"+location.pathname:null;
    try{const s=parent.WFCloud?.getSnapshot?.();return parent.WFCad?.canOpen?.()&&s?.workspaceId&&s?.userId?JSON.stringify([s.workspaceId,s.userId]):null;}catch{return null;}
  }
  function prefix(s){return "mark-designer.learn.v1."+encodeURIComponent(s)+".";}
  function rows(s){
    if(!s)return [];
    try{return Object.keys(localStorage).filter(k=>k.startsWith(prefix(s))).map(k=>JSON.parse(localStorage.getItem(k))).filter(Boolean);}catch{return [];}
  }
  function put(s,id,value){
    if(!s||scope()!==s)return;
    try{localStorage.setItem(prefix(s)+id,JSON.stringify(value));}catch{}
  }
  function remember(s,id,spec){
    if(!s||s!==scope()||!id||!spec?.parameters||spec.design_status==="concept")return;
    try{if(localStorage.getItem(prefix(s)+id))return;}catch{return;}
    const p=spec.parameters;
    put(s,id,{id,time:Date.now(),state:"pending",family:p.family,material:p.material,joint:p.joint,thickness:p.thickness,width:p.width,depth:p.depth,height:p.height});
  }
  function settle(jobs){
    const s=scope();if(!s)return;
    for(const j of jobs){
      let row;try{row=JSON.parse(localStorage.getItem(prefix(s)+j.id));}catch{continue;}
      if(row?.state!=="pending")continue;
      if(["completed","succeeded","ready"].includes(j.status))put(s,j.id,{...row,state:"learned"});
      else if(["failed","error","cancelled"].includes(j.status)){try{localStorage.removeItem(prefix(s)+j.id);}catch{}}
    }
    render();
  }
  function learned(){return rows(scope()).filter(x=>x.state==="learned"&&x.family===byId("family").value).sort((a,b)=>b.time-a.time);}
  function apply(){
    // A repeated approved habit outranks the last export.
    const pref={...learned()[0],...window.MarkSkills?.suggest(byId("family").value)};
    for(const key of ["material","joint"]){
      if(protectedFields.has(key))continue;
      if(pref?.[key]){
        if(!previous.has(key))previous.set(key,byId(key).value);
        byId(key).value=pref[key];
      }else if(previous.has(key)){byId(key).value=previous.get(key);previous.delete(key);}
    }
    render();
  }
  const details=document.createElement("details"),summary=document.createElement("summary"),msg=document.createElement("p"),clear=document.createElement("button");
  summary.textContent="تفضيلات تعلّمها مارك";clear.type="button";clear.className="secondary";clear.textContent="مسح تفضيلاتي المحفوظة";
  details.id="learnedPreferences";details.append(summary,msg,clear);
  function render(){
    if(!byId("family"))return;
    const s=scope();details.hidden=!s;if(!s){msg.textContent="";return;}
    const row=learned()[0];
    msg.textContent=row?("من آخر تصدير ناجح لهذا النوع: "+row.material+"، "+(Array.from(byId("joint").options).find(o=>o.value===row.joint)?.text||row.joint)+". المقاسات السابقة للمراجعة فقط: "+[row.width,row.depth,row.height].join(" × ")+" مم، وسماكة "+row.thickness+" مم."):"بعد نجاح التصدير يتذكّر مارك الخامة وطريقة التجميع لهذا النوع. تبقى المقاسات للمراجعة.";
    clear.hidden=!rows(s).length;
  }
  clear.onclick=()=>{const s=scope();if(!s)return;for(const row of rows(s)){try{localStorage.removeItem(prefix(s)+row.id);}catch{}}render();};
  document.addEventListener("DOMContentLoaded",()=>{
    byId("modelPanel")?.append(details);visibleAccount=scope();render();
    if(visibleAccount){apply();if(learned().length)updateGeometry();}
    setInterval(()=>{
      if(scope()===visibleAccount)return;
      for(const row of rows(visibleAccount))if(row.state==="pending"){
        try{localStorage.removeItem(prefix(visibleAccount)+row.id);}catch{}
      }
      visibleAccount=scope();protectedFields.clear();apply();document.dispatchEvent(new Event("designer-scope-change"));
    },350);
  });
  function confirmWorkshop(){
    if(workshop||window.MarkDesignerStatic?.active)return;
    workshop=true;
    if(parent!==window||!scope())return;
    visibleAccount=scope();protectedFields.clear();apply();
    if(learned().length)updateGeometry();
    document.dispatchEvent(new Event("designer-scope-change"));
  }
  return {scope,remember,settle,apply,protectedField:key=>protectedFields.has(key)||previous.has(key),protect:key=>protectedFields.add(key),render,confirmWorkshop};
})();
