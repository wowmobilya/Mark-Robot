"use strict";
(function(root){
  const error=()=>{throw Error("يلزم محيط مغلق صالح من ٣ إلى ١٢٨ نقطة وسماكة مقاسة بالمليمتر.");};
  function checked(points,thickness){
    if(!Array.isArray(points)||points.length<3||points.length>128||!Number.isFinite(thickness)||thickness<=0||thickness>100000)error();
    if(!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000000)))error();
    const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const on=(a,b,p)=>det(a,b,p)===0&&[0,1].every(k=>p[k]>=Math.min(a[k],b[k])&&p[k]<=Math.max(a[k],b[k]));
    let area=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],c=points[(i+2)%points.length];
      if(on(a,b,c)||on(b,c,a)||a.every((n,k)=>n===b[k]))error();
      area+=a[0]*b[1]-a[1]*b[0];
      for(let j=i+2;j<points.length;j++){
        if(!i&&j===points.length-1)continue;
        const x=points[j],y=points[(j+1)%points.length];
        if(on(a,b,x)||on(a,b,y)||on(x,y,a)||on(x,y,b)||
          Math.sign(det(a,b,x))*Math.sign(det(a,b,y))<0&&Math.sign(det(x,y,a))*Math.sign(det(x,y,b))<0)error();
      }
    }
    if(Math.abs(area)<1e-6)error();
    return points;
  }
  function local(points,thickness){
    checked(points,thickness);
    const left=Math.min(...points.map(p=>p[0])),top=Math.max(...points.map(p=>p[1]));
    return points.map(([x,y])=>[x-left,top-y]);
  }
  function project(part,title){
    const points=local(part.outline,part.thickness);
    return {format:'mark-furniture-cad',version:1,units:'mm',name:String(title||part.id).slice(0,160),parts:[
      {type:'outline',id:'photo-profile',name:String(part.id).slice(0,160),x:0,y:0,thickness:part.thickness,quantity:1,material:'',points}]};
  }
  function profiles(doc){
    if(doc?.format!=='mark-furniture-cad'||doc.version!==1||doc.units!=='mm'||!Array.isArray(doc.parts)||doc.parts.length>256)error();
    return doc.parts.filter(p=>p?.type==='outline').map(p=>({name:String(p.name||p.id).slice(0,160),outline:local(p.points,p.thickness),thickness:p.thickness}));
  }
  root.MarkPhotoCad={project,profiles};
})(globalThis);
