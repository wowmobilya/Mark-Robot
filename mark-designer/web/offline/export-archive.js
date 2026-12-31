"use strict";

if(!self.MarkDesignerCNC && typeof importScripts==="function"){
  const base=new URL(self.location.href);
  importScripts(new URL(base.pathname.includes("/offline/")?"../cnc.js":"./cnc.js",base).href);
}
if(!self.MarkJoineryExport && typeof importScripts==="function"){
  const base=new URL(self.location.href);
  // Designs without joinery still export when an older offline cache lacks this file.
  try{importScripts(new URL(base.pathname.includes("/offline/")?"../joinery-export.js":"./joinery-export.js",base).href);}catch(error){console.error(error);}
}
const STEP_PLAIN_NOTE="ملف model.step يعرض القطع بدون ثقوب وبدون قص 45 درجة. اعتمد ملفات drilling للحفر.";
const encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?(n>>>1)^0xedb88320:n>>>1;return n>>>0;});
function archive(files){
  let position=0;const local=[],central=[];
  for(const [filename,content] of files){
    const bytes=encoder.encode(content),name=encoder.encode(filename);
    let crc=0xffffffff;for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255];crc=(crc^0xffffffff)>>>0;
    const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(12,0x21,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);h.set(name,30);
    const c=new Uint8Array(46+name.length),d=new DataView(c.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x0800,true);d.setUint16(14,0x21,true);d.setUint32(16,crc,true);d.setUint32(20,bytes.length,true);d.setUint32(24,bytes.length,true);d.setUint16(28,name.length,true);d.setUint32(42,position,true);c.set(name,46);
    local.push(h,bytes);central.push(c);position+=h.length+bytes.length;
  }
  const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,files.length,true);d.setUint16(10,files.length,true);d.setUint32(12,central.reduce((n,s)=>n+s.length,0),true);d.setUint32(16,position,true);
  return new Blob([...local,...central,end],{type:"application/zip"});
}
function dxf(pts){
  const head=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1015",9,"$INSUNITS",70,4,0,"ENDSEC",0,"SECTION",2,"ENTITIES",0,"LWPOLYLINE",5,"100",100,"AcDbEntity",8,"0",100,"AcDbPolyline",90,pts.length,70,1];
  return [...head,...pts.flatMap(([x,y])=>[10,x,20,y]),0,"ENDSEC",0,"EOF",""].join("\r\n");
}
function measurement(p,k){const numbers=p.outline.map(v=>v[k]);return Number((Math.max(...numbers)-Math.min(...numbers)).toFixed(4));}
function catalog(spec){
  const {esc,svg}=DesignerOfflineTools;
  const rows=spec.parts.map(p=>"<tr>"+[p.id,measurement(p,0),measurement(p,1),p.thickness,spec.material||"",p.finish||"",p.finishColor||"",p.grain||""].map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("");
  const hardware=(spec.hardware||[]).map(h=>"<li>"+[h.label,h.manufacturer,h.reference,...Object.entries(h.measurements_mm||{}).map(([k,v])=>k+" "+v+" مم")].filter(Boolean).map(esc).join(" · ")+"</li>").join("");
  return '<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="UTF-8"><title>'+esc(spec.name)+'</title><style>body{font:15px system-ui;max-width:800px;margin:2em auto;color:#282738}svg{height:290px;width:100%}table{border-collapse:collapse;width:100%}td,th{padding:.38em;border-bottom:1px solid #ddd;text-align:start}</style><h1>'+esc(spec.name)+'</h1><p>Mark Designer · WOW Furniture</p><p>'+esc(spec.material)+'</p>'+svg(spec)+'<h2>قائمة القطع بالملّيمتر</h2><table><tr><th>القطعة</th><th>طول الوجه</th><th>عرض الوجه</th><th>السماكة</th><th>الخامة</th><th>التشطيب</th><th>اللون</th><th>اتجاه العروق</th></tr>'+rows+'</table><h2>خطوات التجميع</h2><ol>'+(spec.assembly||[]).map(s=>"<li>"+esc(s)+"</li>").join("")+'</ol>'+(hardware?"<h2>الإكسسوارات</h2><ul>"+hardware+"</ul>":"")+"</html>";
}
function csvCell(v){const s=String(v);return '"'+(/^[=+\-@]/.test(s.trimStart())?"'":"")+s.replace(/"/g,'""')+'"';}
function assemblyPackage(spec,checked){
  const guide=spec.joineryGuide||{},ids=new Set(spec.parts.map(p=>p.id)),esc=DesignerOfflineTools.esc;
  const lines=key=>Array.isArray(guide[key]??spec[key])?(guide[key]??spec[key]).filter(v=>typeof v==="string"):[];
  const groups=(Array.isArray(guide.groups)?guide.groups:[]).filter(g=>Array.isArray(g?.partIds)).map(g=>({label:String(g.label||""),partIds:g.partIds.filter(id=>ids.has(id))})).filter(g=>g.partIds.length);
  const parts=spec.parts.map((p,i)=>({id:p.id,plane:p.plane,origin_mm:p.origin,section_thickness_mm:p.thickness,outline_file:"outlines/"+String(i+1).padStart(4,"0")+".dxf"}));
  const hardware=(spec.hardware||[]).filter(h=>h&&typeof h==="object").map(h=>{
    const match=h.manufacturer&&h.reference&&Array.isArray(guide.hardware)&&guide.hardware.find(g=>g?.reference===h.reference&&g.manufacturer===h.manufacturer&&g.technical);
    return match?{...h,technical:match.technical}:h;
  });
  const plan={schema_version:1,model:spec.name,language:guide.language||"ar",groups,parts,assembly:lines("assembly"),disassembly:lines("disassembly"),notes:lines("notes"),hardware,drilling:{status:"unresolved",approved_locations:[]}};
  const joinery=self.MarkJoineryExport,bored=!!checked&&joinery.hasBores(checked);
  const drilled=new Set(bored?checked.parts.flatMap(p=>p.bores.map(b=>b.bore.hardware)).filter(Boolean):[]);
  if(bored)plan.drilling={status:"computed_from_geometry",approved_locations:[],computed_locations:joinery.locations(checked)};
  const csv=[["hardware","kind","manufacturer","sku","paired_sku","quantity_as_specified","measurements_mm","tolerances_mm_json","material","thread","drive","source_url","source_page","drilling_status"]],details=[];
  for(const h of hardware){
    const tech=h.technical||{},sku=tech.sku||h.reference||"",dims=Object.entries(h.measurements_mm||{}).map(([k,v])=>k+" = "+v+" mm").join(", ");
    csv.push([h.label,h.kind,h.manufacturer,sku,tech.pair_sku,h.quantity,dims,JSON.stringify(tech.tolerances_mm||{}),tech.material,tech.thread,tech.drive,tech.source_url,tech.source_page,drilled.has(sku)?"computed_from_geometry":"unresolved"].map(x=>x??""));
    const tolerances=Object.entries(tech.tolerances_mm||{}).filter(([,v])=>v&&typeof v==="object").map(([k,v])=>k+" −"+v.minus+" / +"+v.plus+" mm");
    details.push([h.label,h.manufacturer,sku,dims,tech.pair_sku,tech.source_url,tech.source_page,...tolerances,tech.material,tech.thread,tech.drive,tech.notes_ar].filter(Boolean).join(" · "));
  }
  const section=(title,rows)=>rows.length?"<h2>"+title+"</h2><ol>"+rows.map(v=>"<li>"+esc(v)+"</li>").join("")+"</ol>":"";
  const table=parts.map(p=>"<tr>"+[p.id,p.plane,p.origin_mm.join(", "),p.outline_file].map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("");
  const page='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>body{font:16px system-ui;max-width:880px;margin:2em auto;padding:0 1em}td,th{padding:.35em;border-bottom:1px solid #ccc}li{margin:.35em 0;overflow-wrap:anywhere}</style><title>'+esc(spec.name)+"</title><h1>"+esc(spec.name)+"</h1><p>"+(bored?joinery.NOTE:"مواضع الحفر بانتظار الاعتماد على القطع. راجع رقم الإكسسوار والرسم الفني قبل تحديدها.")+"</p>"+
    section("مجموعات القطع",groups.map(g=>g.label+" · "+g.partIds.join(", ")))+"<h2>كشف القطع</h2><table><tr><th>القطعة</th><th>المستوى</th><th>الأصل (مم)</th><th>DXF</th></tr>"+table+"</table>"+
    section("التركيب",plan.assembly)+section("فك التجميع",plan.disassembly)+section("الإكسسوارات ومراجعها",details)+section("ملاحظات",plan.notes)+(checked?"<style>td{overflow-wrap:anywhere}</style>"+joinery.summary(checked)+'<p><a href="drilling-sheets.html">رسومات القطع والحفر</a></p><p>'+STEP_PLAIN_NOTE+"</p>":"")+"</html>";
  return [["assembly-plan.json",JSON.stringify(plan,null,2)],["assembly-guide.html",page],["hardware-bom.csv","\ufeff"+csv.map(row=>row.map(csvCell).join(",")).join("\r\n")]];
}
function* exportStages(model){
  const spec=DesignerOfflineTools.validate(model);
  let checked=null;
  if(spec.joinery!==null&&spec.joinery!==undefined){
    if(!self.MarkJoineryExport)throw Error("ملف الوصلات غير محمّل. افتح التطبيق مع اتصال بالإنترنت ثم أعد التصدير.");
    checked=MarkJoineryExport.validate(spec);
    if(!MarkJoineryExport.active(checked))checked=null;
  }
  // The offline STEP has no bevels, so it keeps the designed outlines; everything that is cut uses the finished size.
  const cut=checked?MarkJoineryExport.cutSpec(spec,checked):spec;
  yield 15;
  const step=yield* self.MarkDesignerStepStages(spec);
  const files=[["cnc-review.json",JSON.stringify(self.MarkDesignerCNC.analyze(cut),null,2)],["model.step",step],["catalog.html",catalog(cut).replace("</html>",'<p><a href="assembly-guide.html">دليل التركيب والفك وكشف الإكسسوارات</a></p></html>')],["design.json",JSON.stringify(spec,null,2)],...assemblyPackage(spec,checked),...(checked?MarkJoineryExport.files(spec,checked):[])];yield 65;
  const csv=[["piece","outline_file","width_mm","length_mm","thickness_mm","model_material","finish","finish_color","grain"]];
  cut.parts.forEach((p,i)=>{const path="outlines/"+String(i+1).padStart(4,"0")+".dxf";files.push([path,dxf(p.outline)]);csv.push([p.id,path,measurement(p,0),measurement(p,1),p.thickness,spec.material||"",p.finish||"",p.finishColor||"",p.grain||""]);});
  files.push(["cut-list.csv","\ufeff"+csv.map(row=>row.map(csvCell).join(",")).join("\r\n")]);yield 90;return archive(files);
}
self.DesignerOfflineExport=(model,progress=()=>{})=>{
  const it=exportStages(model);let r;while(!(r=it.next()).done)progress(r.value);return r.value;
};
self.DesignerOfflineExportAsync=async(model,checkpoint)=>{
  const it=exportStages(model);let r;while(!(r=it.next()).done){if(!await checkpoint(r.value))return null;}
  return r.value;
};
