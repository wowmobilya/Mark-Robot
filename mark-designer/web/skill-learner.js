/* Learns workshop habits from designs the owner approved. Pure: no DOM, no network, no invented values. */
(function(root,make){const api=make();if(typeof module==="object"&&module.exports)module.exports=api;else root.MarkSkillLearner=api;})(typeof globalThis!=="undefined"?globalThis:this,()=>{
  "use strict";
  const MIN_MODELS=2;
  const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>0;
  const text=v=>typeof v==="string"&&v.trim()?v.trim().slice(0,80):null;
  const empty=()=>({schema:1,models:{},edits:{},removed:{}});
  function read(state){
    if(!state||state.schema!==1)return empty();
    const own=v=>v&&typeof v==="object"&&!Array.isArray(v)?{...v}:{};
    return {schema:1,models:own(state.models),edits:own(state.edits),removed:own(state.removed)};
  }
  // One design gives one vote per habit, however many parts repeat it.
  function observe(spec){
    const p=spec?.parameters||{},family=text(p.family)||"any",seen={};
    const add=(kind,value,scope=family)=>{if(value!=null)seen[scope+"|"+kind]=value;};
    add("material",text(p.material));
    const count=new Map();
    for(const part of Array.isArray(spec?.parts)?spec.parts:[])if(num(part?.thickness))count.set(part.thickness,(count.get(part.thickness)||0)+1);
    const main=[...count].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
    add("thickness",main?main[0]:num(p.thickness)?p.thickness:null);
    const system=text(spec?.joinery?.system);
    add("joinery",system&&system!=="unspecified"?system:text(p.joint));
    for(const key of ["width","depth","height"])if(num(p[key]))add(key,p[key]);
    return seen;
  }
  function approve(state,{id,title,spec,approved,time}={}){
    const next=read(state),key=text(id);
    if(approved!==true||!key||!spec||spec.design_status==="concept")return next;
    next.models[key]={title:text(title)||key,time:num(time)?time:0,seen:observe(spec)};
    return next;
  }
  function forgetModel(state,id){const next=read(state);delete next.models[id];return next;}
  function skills(state){
    const s=read(state),votes=new Map();
    for(const [id,m] of Object.entries(s.models))for(const [key,value] of Object.entries(m.seen||{})){
      if(!votes.has(key))votes.set(key,new Map());
      const v=votes.get(key);if(!v.has(value))v.set(value,[]);v.get(value).push({id,title:m.title,time:m.time});
    }
    const out=[];
    for(const [key,values] of votes){
      if(s.removed[key])continue;
      const rank=[...values].sort((a,b)=>b[1].length-a[1].length);
      const [value,sources]=rank[0],tie=rank.length>1&&rank[1][1].length===sources.length;
      const edited=Object.hasOwn(s.edits,key),[scope,kind]=key.split("|");
      out.push({key,scope,kind,value:edited?s.edits[key]:value,edited,learned_from:sources.map(({id,title})=>({id,title})),
        other_values:rank.slice(1).map(([v,m])=>({value:v,models:m.length})),
        ready:edited||(!tie&&sources.length>=MIN_MODELS)});
    }
    return out.sort((a,b)=>a.key.localeCompare(b.key));
  }
  function edit(state,key,value){
    const next=read(state),now=skills(next).find(x=>x.key===key);
    if(!now||(typeof now.value==="number"?!num(value):!text(value)))return next;
    next.edits[key]=typeof value==="string"?text(value):value;return next;
  }
  function remove(state,key){const next=read(state);delete next.edits[key];next.removed[key]=true;return next;}
  function restore(state,key){const next=read(state);delete next.removed[key];return next;}
  // Only repeated or owner-edited habits, and never over a field the owner already chose.
  function suggest(state,family,chosen=[]){
    const lock=new Set(chosen);
    return Object.fromEntries(skills(state).filter(x=>x.ready&&x.scope===family&&!lock.has(x.kind)).map(x=>[x.kind,{value:x.value,learned_from:x.learned_from,edited:x.edited}]));
  }
  return {MIN_MODELS,empty,approve,forgetModel,skills,edit,remove,restore,suggest};
});
