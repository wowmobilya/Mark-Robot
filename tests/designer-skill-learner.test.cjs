"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const L=require("../mark-designer/web/skill-learner.js");
const spec=(t,o={})=>({parameters:{family:"console",material:"Plywood",joint:"screws",width:1200,depth:400,height:800,...o},parts:[{thickness:t},{thickness:t},{thickness:4}],joinery:{system:"minifix"}});
const add=(s,id,x,approved=true)=>L.approve(s,{id,title:id.toUpperCase(),spec:x,approved});
test("one model is a suggestion, two make a skill with its sources",()=>{
  let s=add(L.empty(),"a",spec(18));assert.deepEqual(L.suggest(s,"console"),{});
  s=add(s,"b",spec(18,{width:1400}));const g=L.suggest(s,"console");
  assert.equal(g.thickness.value,18);assert.equal(g.joinery.value,"minifix");assert.equal(g.width,undefined);
  assert.deepEqual(g.thickness.learned_from.map(x=>x.id),["a","b"]);assert.deepEqual(L.suggest(s,"bed"),{});
});
test("unapproved, concept and re-approved designs add no votes",()=>{
  let s=add(L.empty(),"a",spec(18));s=add(s,"a",spec(18));s=add(s,"b",spec(18),false);s=add(s,"c",{...spec(18),design_status:"concept"});
  assert.equal(Object.keys(s.models).length,1);assert.deepEqual(L.suggest(s,"console"),{});
});
test("a tie is not a habit; a majority is",()=>{
  let s=L.empty();for(const [i,t] of [["a",18],["b",18],["c",16],["d",16]])s=add(s,i,spec(t));
  assert.equal(L.suggest(s,"console").thickness,undefined);
  s=add(s,"e",spec(16));assert.equal(L.suggest(s,"console").thickness.value,16);
});
test("owner choice, edit, delete and forgetting a model win",()=>{
  let s=add(add(L.empty(),"a",spec(18)),"b",spec(18));const k="console|thickness";
  assert.equal(L.suggest(s,"console",["thickness"]).thickness,undefined);
  s=L.edit(s,k,21);assert.equal(L.suggest(s,"console").thickness.value,21);
  assert.equal(L.suggest(L.edit(s,k,-3),"console").thickness.value,21);
  s=L.remove(s,k);s=add(s,"c",spec(18));assert.equal(L.suggest(s,"console").thickness,undefined);
  s=L.restore(s,k);assert.equal(L.suggest(s,"console").thickness.value,18);
  s=L.forgetModel(L.forgetModel(s,"a"),"b");assert.equal(L.suggest(s,"console").thickness,undefined);
});
test("state survives JSON and bad state is ignored",()=>{
  const s=add(add(L.empty(),"a",spec(18)),"b",spec(18));
  assert.deepEqual(L.skills(JSON.parse(JSON.stringify(s))),L.skills(s));assert.deepEqual(L.skills({schema:9}),[]);assert.deepEqual(L.skills(null),[]);
});
test("seed skills cite known models and mark repetition honestly",()=>{
  const d=JSON.parse(fs.readFileSync(path.join(__dirname,"../mark-designer/web/workshop-skills.json"),"utf8"));
  assert.equal(new Set(d.skills.map(x=>x.id)).size,d.skills.length);
  for(const x of d.skills){assert.ok(x.learned_from.length&&x.learned_from.every(m=>d.models[m]),x.id);assert.equal(x.status==="repeated",x.learned_from.length>1,x.id);
    if(x.status==="sourced"){assert.equal(new URL(x.source_url).protocol,"https:",x.id);assert.ok("source_page" in x&&Object.keys(x.values).length,x.id);}}
  for(const id of ["samfix-m6","samfix-order","back-panel-bind","edge-band-choice","grain-waste"])assert.ok(d.skills.some(x=>x.id===id&&x.status==="sourced"),id);
});
