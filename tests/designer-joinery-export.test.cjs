"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"..","mark-designer","web");
const read=f=>fs.readFileSync(path.join(web,f),"utf8");
function load(files){
  const context=vm.createContext({console:{error(){}},TextEncoder,Blob,URL});
  context.self=context.globalThis=context;
  for(const f of files)vm.runInContext(read(f),context,{filename:f});
  return context;
}
const base=["cnc.js","step-browser.js","offline/tools.js"];
const app=load([...base,"furniture.js","joinery-engine.js","joinery-export.js","offline/export-archive.js"]);
const plain=v=>JSON.parse(JSON.stringify(v));
async function names(context,spec){
  const bytes=Buffer.from(await context.DesignerOfflineExport(spec).arrayBuffer()),found=new Map();
  for(let at=0;bytes.readUInt32LE(at)===0x04034b50;){
    const size=bytes.readUInt32LE(at+18),length=bytes.readUInt16LE(at+26),start=at+30+length;
    found.set(bytes.toString("utf8",at+30,start),bytes.toString("utf8",start,start+size));at=start+size;
  }
  return found;
}
function furniture(family,size,joint,thickness=18){
  const parts=plain(vm.runInContext("makeCaseParts",app)(family,...size,thickness));
  const spec={name:"خزانة <1>",parts,material:"MDF",assembly:[],hardware:[],parameters:{joint}};
  spec.joinery=plain(app.MarkJoineryEngine.plan(spec));
  return spec;
}
const circles=text=>{
  const tags=text.split("\r\n"),out=[];
  for(let i=0;i<tags.length;i+=2)if(tags[i]==="0"&&tags[i+1]==="CIRCLE"){
    const row={};for(let k=i+2;tags[k]!=="0";k+=2)row[tags[k]]=tags[k+1];
    out.push([Number(row[10]),Number(row[20]),2*Number(row[40]),row[8]]);
  }
  return out;
};

test("every face bore is drilled at its engine position in the setup of its face",async()=>{
  const spec=furniture("cabinet",[850,400,1100],"minifix"),files=await names(app,spec);
  let checked=0;
  for(const [i,part] of spec.parts.entries()){
    const us=part.outline.map(p=>p[0]),middle=Math.min(...us)+Math.max(...us),drawn=part.plane==="xz"?"bottom":"top";
    for(const face of ["top","bottom"]){
      const bores=spec.joinery.bores.filter(b=>b.part===part.id&&b.face===face);
      const mirrored=face!==drawn,file="drilling/"+String(i+1).padStart(4,"0")+"-"+(mirrored?"B":"A")+"-"+face+"-up"+(mirrored?"-mirrored":"")+".dxf";
      if(!bores.length){if(mirrored)assert(!files.has(file));continue;}
      const got=circles(files.get(file));
      assert.equal(got.length,bores.length);
      bores.forEach((b,k)=>{
        assert(Math.abs(got[k][0]-(mirrored?middle-b.u:b.u))<1e-3);assert(Math.abs(got[k][1]-b.v)<1e-3);
        assert.equal(got[k][2],b.diameter);assert(got[k][3].startsWith("DRILL_"+face.toUpperCase()+"_D"+b.diameter));checked++;
      });
    }
  }
  assert(checked>10);
  assert.match(files.get("assembly-guide.html"),/مواضع الحفر محسوبة/);
  assert.match(files.get("assembly-guide.html"),/model\.step يعرض القطع بدون ثقوب/);
  assert.match(files.get("drilling-sheets.html"),/خزانة &lt;1&gt;/);
});

test("mitred boards are cut to the outer corner",async()=>{
  const spec=furniture("cabinet",[850,400,1100],"miter45",30),files=await names(app,spec);
  assert(spec.joinery.miters.length>0);
  const grown=spec.joinery.miters.find(m=>m.extend_mm>0),row=files.get("cut-list.csv").split("\r\n").find(line=>line.startsWith('"'+grown.part+'"'));
  assert.deepEqual(row.split(",").slice(2,4),['"'+grown.finished.width+'"','"'+grown.finished.height+'"']);
  assert.equal(files.get("miter-cuts.csv").trim().split("\r\n").length,1+spec.joinery.miters.length);
  assert(!files.get("assembly-guide.html").includes("undefined"));assert(!files.get("drilling-sheets.html").includes("undefined"));
  assert.doesNotMatch(files.get("drilling-sheets.html"),/NaN/);
});

test("designs without joinery export as before, even when the new script is missing",async()=>{
  const spec=furniture("table",[1200,600,450],"unspecified");delete spec.joinery;
  const stripped=files=>[...files].map(([n,v])=>[n,v.replace(/'\d{4}-\d\d-\d\dT[\d:]+'/,"")]);
  const old=load([...base,"offline/export-archive.js"]);
  assert.deepEqual(stripped(await names(old,spec)),stripped(await names(app,spec)));
  const files=await names(app,spec);
  assert(![...files.keys()].some(n=>n.startsWith("drilling")));
  assert.match(files.get("assembly-guide.html"),/مواضع الحفر بانتظار الاعتماد/);
  assert.equal(JSON.parse(files.get("assembly-plan.json")).drilling.status,"unresolved");
  assert.throws(()=>old.DesignerOfflineExport(furniture("cabinet",[850,400,1100],"screws")),/ملف الوصلات غير محمّل/);
});
