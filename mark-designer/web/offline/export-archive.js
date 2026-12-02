"use strict";

if(!self.MarkDesignerCNC && typeof importScripts==="function"){
  const base=new URL(self.location.href);
  importScripts(new URL(base.pathname.includes("/offline/")?"../cnc.js":"./cnc.js",base).href);
}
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
self.DesignerOfflineExport=(model,progress=()=>{})=>{
  const spec=DesignerOfflineTools.validate(model);progress(15);
  const step=self.MarkDesignerStep(spec);
  const files=[["cnc-review.json",JSON.stringify(self.MarkDesignerCNC.analyze(spec),null,2)],["model.step",step],["catalog.html",catalog(spec)],["design.json",JSON.stringify(spec,null,2)]];progress(65);
  const csv=[["piece","outline_file","width_mm","length_mm","thickness_mm","model_material","finish","finish_color","grain"]];
  spec.parts.forEach((p,i)=>{const path="outlines/"+String(i+1).padStart(4,"0")+".dxf";files.push([path,dxf(p.outline)]);csv.push([p.id,path,measurement(p,0),measurement(p,1),p.thickness,spec.material||"",p.finish||"",p.finishColor||"",p.grain||""]);});
  files.push(["cut-list.csv","\ufeff"+csv.map(row=>row.map(csvCell).join(",")).join("\r\n")]);return archive(files);
};
