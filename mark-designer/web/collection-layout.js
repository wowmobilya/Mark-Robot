"use strict";
(() => {
  const states=["closed","quarter","open"], keys=["width","depth","height","thickness"];
  const words={
    ar:["وضعية الطقم الحالي","مضموم","ربع فتحة","مفتوح"],en:["Current set layout","Nested","Quarter open","Open"],
    tr:["Açık takımın konumu","İç içe","Çeyrek açık","Açık"],fr:["Position du modèle ouvert","Emboîté","Quart ouvert","Ouvert"],
    ru:["Положение текущего комплекта","Вложены","На четверть","Раздвинуты"]
  };
  let active=null;
  const group=id=>/^(Large|Middle|Small)-/.exec(id)?.[1];
  function valid(raw,parameters){
    if(!raw)return null;
    if(!["trio","media"].includes(raw.kind)||!states.includes(raw.state)||!["travertine","burgundy"].includes(raw.finish)
      ||parameters.family!==(raw.kind==="trio"?"nested_tables":"tv_console")||(raw.kind==="media"&&raw.state!=="closed"))throw Error("بيانات وضعية المجموعة غير متوافقة مع الموديل.");
    const original={};
    for(const key of keys){original[key]=(raw.original||parameters)[key];if(!Number.isFinite(original[key]))throw Error("مقاسات المجموعة الأصلية غير صالحة.");}
    // Validate source dimensions using the same bounds as the original parametric design.
    const baseline=MarkReferenceCollection.build(raw.kind,{...original,state:raw.state,finish:raw.finish});
    return {meta:{kind:raw.kind,state:raw.state,finish:raw.finish,original},ids:new Set(baseline.parts.map(p=>p.id))};
  }
  function parentId(id,source){
    if(source.has(id))return id;
    let name=id;
    while(/-\d+$/.test(name)){name=name.replace(/-\d+$/,"");if(source.has(name))return name;}
    return null;
  }
  function eligible(bundle,parts){
    if(!bundle||!Array.isArray(parts))return false;
    const ids=parts.map(p=>parentId(p.id,bundle.ids)).filter(Boolean);
    if(bundle.meta.kind==="media")return ids.some(id=>id.startsWith("Media-"));
    return ["Large","Middle","Small"].every(g=>ids.some(id=>group(id)===g));
  }
  function verify(spec){
    if(spec.referenceCollection&&!eligible(valid(spec.referenceCollection,spec.parameters),spec.parts))throw Error("أجزاء المجموعة لا تطابق بيانات وضعيتها.");
  }
  function restore(spec){
    const next=valid(spec.referenceCollection,spec.parameters);
    active=eligible(next,spec.parts)?next:null;
    refresh();
  }
  function metadata(params,parts){
    if(!active)return {};
    if(params.family!==(active.meta.kind==="trio"?"nested_tables":"tv_console")||!eligible(active,parts)){active=null;refresh();return {};}
    return {referenceCollection:structuredClone(active.meta)};
  }
  function move(state){
    if(!states.includes(state)||!active||active.meta.kind!=="trio"||!eligible(active,customParts))throw Error("افتح طقم المجموعة أولاً.");
    const old=active.meta;if(old.state===state)return;
    const build=s=>MarkReferenceCollection.build("trio",{...old.original,finish:old.finish,state:s}).parts;
    const previous=new Map(build(old.state).map(p=>[p.id,p.origin[1]]));
    const displacement=new Map(build(state).map(p=>[p.id,p.origin[1]-previous.get(p.id)]));
    const parts=structuredClone(customParts);
    for(const p of parts){
      const id=parentId(p.id,active.ids);
      if(id)p.origin[1]=Math.round((p.origin[1]+displacement.get(id))*1e10)/1e10;
    }
    customParts=parts;active.meta={...old,state};
    const steps=$("steps").value,selection=$("pieceId").value;updateGeometry(true);listPieces(parts,selection);$("steps").value=steps;
    userEditedModel=true;tab(true);document.dispatchEvent(new Event("designer-model-updated"));refresh();
  }
  let box,caption,picker;
  function refresh(){
    if(!box)return;
    box.hidden=active?.meta.kind!=="trio";
    const labels=words[globalThis.DesignerLanguage?.current?.()]||words.ar;
    caption.textContent=labels[0];[...picker.options].forEach((o,i)=>o.textContent=labels[i+1]);picker.value=active?.meta.state||"closed";
  }
  function mount(){
    const host=document.querySelector("#planPane .orbitbar");if(!host)return;
    box=document.createElement("label");box.id="currentCollectionLayout";caption=document.createElement("span");picker=document.createElement("select");picker.id="currentCollectionState";
    for(const state of states)picker.add(new Option(state,state));box.append(caption,picker);host.append(box);
    picker.onchange=()=>{try{move(picker.value);}catch(e){$("status").textContent=e.message;refresh();}};
    document.addEventListener("designer-model-updated",refresh);document.addEventListener("designer-language-change",refresh);
    refresh();
  }
  globalThis.MarkCollectionLayout={verify,restore,metadata,move,clear(){active=null;refresh();}};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
