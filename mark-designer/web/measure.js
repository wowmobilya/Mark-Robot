"use strict";
(() => {
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const mix=(a,b,f)=>a.map((v,k)=>v+(b[k]-v)*f);
  const words={
    ar:["مقاسات","اختر نقطتين على سطح الموديل. اسحب للتدوير وقرّب بإصبعين.","اختر النقطة الثانية.","لم تُصب سطحًا ظاهرًا. اضغط على القطعة.","مسافة التجميع","مم","سم","خلف","مسح","الانتقال إلى القياس التالي","النقطتان متطابقتان. اختر نقطة أخرى.","المنظور ثلاثي الأبعاد غير جاهز.","العرض المفكّك؛ القياسات محسوبة في وضع التجميع."],
    en:["Measure","Tap two surface points. Drag to orbit or pinch to zoom.","Pick the second point.","No visible surface here. Tap a part.","Assembled distance","mm","cm","Undo","Clear","Next measurement","Same point. Choose another.","The 3D view is not ready.","Exploded view; measurements use assembled coordinates."],
    tr:["Ölçüler","Yüzeyde iki nokta seçin. Döndürmek için sürükleyin; iki parmakla yakınlaştırın.","İkinci noktayı seçin.","Görünür yüzeye dokunun.","Montaj mesafesi","mm","cm","Geri","Temizle","Sonraki ölçüm","Aynı nokta. Başka bir nokta seçin.","3B görünüm hazır değil.","Patlatılmış görünüm; ölçüm montaj konumundadır."],
    fr:["Mesures","Touchez deux points sur les surfaces. Glissez pour tourner ou pincez pour zoomer.","Choisissez le deuxième point.","Aucune surface visible ici.","Distance assemblée","mm","cm","Annuler","Effacer","Mesure suivante","Même point. Choisissez-en un autre.","La vue 3D n’est pas prête.","Vue éclatée ; mesure en position assemblée."],
    ru:["Размеры","Выберите две точки поверхности. Потяните для вращения, сведите пальцы для масштаба.","Выберите вторую точку.","Здесь нет видимой поверхности.","Расстояние в сборке","мм","см","Назад","Очистить","Следующий замер","Это та же точка. Выберите другую.","3D-вид ещё не готов.","Разнесённый вид. Размеры даны в сборке."]};
  const text=()=>words[window.DesignerLanguage?.current?.()]||words.ar;
  const ns="http://www.w3.org/2000/svg",svgEl=(name,attrs,txt)=>{const e=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(txt!=null)e.textContent=txt;return e;};
  let drawing,overlay,toolbar,button,unit,undo,clearButton,status,result,scene=null,enabled=false,anchors=[],hint=1,signatureMesh=null;
  const gestures=new Map();
  function view(s){
    const box=s.canvas.getBoundingClientRect(),w=box.width,h=box.height;
    return {w,h,sx:w*s.camera.scale[0]/(2*s.mesh.radius),sy:h*s.camera.scale[1]/(2*s.mesh.radius)};
  }
  function project(s,part,point,v){
    const local=point.map((n,i)=>n+part.offset[i]*s.camera.explode-s.mesh.center[i]);
    return [v.w/2+dot(local,s.camera.basis.right)*v.sx,v.h/2-dot(local,s.camera.basis.up)*v.sy,dot(local,s.camera.basis.eye)];
  }
  // Orthographic ray origin is the pixel lifted onto the camera's centre plane. t increases toward the eye.
  function rayHit(s,x,y,v){
    if(!(v.sx>0&&v.sy>0)||x<0||x>v.w||y<0||y>v.h)return null;
    const {right,up,eye}=s.camera.basis;
    const base=s.mesh.center.map((c,k)=>c+(x-v.w/2)/v.sx*right[k]+(v.h/2-y)/v.sy*up[k]);
    const eps=Math.max(1,s.mesh.radius)*1e-8;let best=null;
    for(const p of s.mesh.parts){
      const o=base.map((b,k)=>b-p.offset[k]*s.camera.explode),[u,w,z]=p.axes,ring=p.rings[0];
      // Slab rejection and near/far limits share the same model-space ray.
      let lo=-Infinity,hi=Infinity;
      for(let k=0;k<3;k++){
        const lower=p.center[k]-p.half[k]-eps,upper=p.center[k]+p.half[k]+eps;
        if(Math.abs(eye[k])<1e-12){if(o[k]<lower||o[k]>upper){hi=-Infinity;break;}}
        else{const a=(lower-o[k])/eye[k],b=(upper-o[k])/eye[k];lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
      }
      if(lo>hi||hi===-Infinity||(best&&hi<best.depth-eps))continue;
      const pointAt=t=>o.map((a,k)=>a+eye[k]*t);
      function candidate(t,pt){if(!best||t>best.depth)best={part:p,point:pt,depth:t};}
      function inCap(pt){
        let inside=false;
        for(let i=0,j=ring.length-1;i<ring.length;j=i++){
          const a=ring[j],b=ring[i],dx=b[u]-a[u],dy=b[w]-a[w],cross=dx*(pt[w]-a[w])-dy*(pt[u]-a[u]);
          if(Math.abs(cross)<=eps*Math.hypot(dx,dy)&&pt[u]>=Math.min(a[u],b[u])-eps&&pt[u]<=Math.max(a[u],b[u])+eps&&pt[w]>=Math.min(a[w],b[w])-eps&&pt[w]<=Math.max(a[w],b[w])+eps)return true;
          if((a[w]>pt[w])!==(b[w]>pt[w])&&pt[u]<(b[u]-a[u])*(pt[w]-a[w])/(b[w]-a[w])+a[u])inside=!inside;
        }
        return inside;
      }
      const lowZ=ring[0][z],highZ=p.rings[1][0][z];
      if(Math.abs(eye[z])>1e-12){
        for(const plane of [lowZ,highZ]){const t=(plane-o[z])/eye[z];if(t<lo-eps||t>hi+eps||(best&&t<=best.depth))continue;
          const pt=pointAt(t);if(inCap(pt))candidate(t,pt);}
      }
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],dx=b[u]-a[u],dy=b[w]-a[w],den=eye[u]*dy-eye[w]*dx;
        if(Math.abs(den)<1e-12)continue;
        const t=((a[u]-o[u])*dy-(a[w]-o[w])*dx)/den;
        if(t<lo-eps||t>hi+eps||(best&&t<=best.depth))continue;
        const pt=pointAt(t),f=((pt[u]-a[u])*dx+(pt[w]-a[w])*dy)/(dx*dx+dy*dy);
        if(f>=-1e-8&&f<=1+1e-8&&pt[z]>=lowZ-eps&&pt[z]<=highZ+eps)candidate(t,pt);
      }
    }
    return best;
  }
  function pick(s,x,y,tolerance=6){
    const v=view(s),hit=rayHit(s,x,y,v);
    if(!hit)return null; // No snapping across empty pixels or through occluding geometry.
    const p=hit.part,vertices=[],edges=[];
    const projected=p.rings.map(r=>r.map(pt=>project(s,p,pt,v)));
    function edge(a,b,A,B){
      const dx=B[0]-A[0],dy=B[1]-A[1],length=dx*dx+dy*dy;if(length<.01)return;
      const f=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/length));
      const q=mix(A,B,f),d=Math.hypot(x-q[0],y-q[1]);if(d<=tolerance)edges.push({d,q,pt:mix(a,b,f)});
    }
    for(let i=0;i<p.rings[0].length;i++){
      const next=(i+1)%p.rings[0].length;
      for(let k=0;k<2;k++){
        const a=p.rings[k][i],q=projected[k][i],d=Math.hypot(x-q[0],y-q[1]);
        if(d<=tolerance)vertices.push({d,q,pt:a});
        edge(a,p.rings[k][next],q,projected[k][next]);
      }
      edge(p.rings[0][i],p.rings[1][i],projected[0][i],projected[1][i]);
    }
    for(const list of [vertices,edges]){
      list.sort((a,b)=>a.d-b.d||b.q[2]-a.q[2]);
      for(const c of list){
        const front=rayHit(s,c.q[0],c.q[1],v);
        if(front&&front.depth-c.q[2]<=Math.max(.00001,s.mesh.radius*1e-7))
          return {id:p.id,point:[...c.pt],snap:list===vertices?"vertex":"edge",rings:p.rings};
      }
    }
    return {id:p.id,point:hit.point,snap:"surface",rings:p.rings};
  }
  const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  function number(n){return new Intl.NumberFormat(window.DesignerLanguage?.current?.()||"ar",{maximumFractionDigits:unit.value==="mm"?2:3}).format(n/(unit.value==="mm"?1:10));}
  function render(){
    if(!toolbar)return;const t=text();
    button.textContent=t[0];button.setAttribute("aria-pressed",String(enabled));
    unit.options[0].textContent=t[5];unit.options[1].textContent=t[6];undo.textContent=t[7];clearButton.textContent=t[8];
    toolbar.dataset.active=String(enabled);drawing.classList.toggle("measuring-model",enabled);
    overlay.replaceChildren();overlay.style.display=enabled?"":"none";result.textContent="";
    status.textContent=enabled?t[hint]:"";if(!enabled||!scene||!anchors.length)return;
    const v=view(scene);overlay.setAttribute("viewBox","0 0 "+v.w+" "+v.h);
    const ps=anchors.map(a=>scene.mesh.parts.find(p=>p.id===a.id));
    if(ps.some(p=>!p)){anchors=[];hint=1;status.textContent=t[1];return;}
    if(signatureMesh!==scene.mesh){
      if(anchors.some((a,i)=>a.rings!==ps[i].rings&&JSON.stringify(a.rings)!==JSON.stringify(ps[i].rings))){anchors=[];hint=1;status.textContent=t[1];return;}
      signatureMesh=scene.mesh;
    }
    const coords=anchors.map((a,i)=>project(scene,ps[i],a.point,v));
    if(anchors.length===2){
      const [a,b]=coords,val=number(distance(anchors[0].point,anchors[1].point))+" "+t[unit.value==="mm"?5:6];
      overlay.append(svgEl("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:"model-measure-line"}));
      const mid=[Math.max(45,Math.min(v.w-45,(a[0]+b[0])/2)),Math.max(17,Math.min(v.h-17,(a[1]+b[1])/2-12))];
      overlay.append(svgEl("text",{x:mid[0],y:mid[1],"text-anchor":"middle",class:"model-measure-value"},val));
      const delta=anchors[1].point.map((p,k)=>p-anchors[0].point[k]);result.textContent=t[4]+" · "+val+"   |   "+delta.map((n,i)=>"Δ"+"XYZ"[i]+" "+number(n)).join("   ");
      if(scene.camera.explode)status.textContent=t[12];
    }
    coords.forEach(([x,y],i)=>overlay.append(svgEl("circle",{cx:x,cy:y,r:8,class:"model-measure-dot"}),svgEl("text",{x,y:y+.5,"text-anchor":"middle","dominant-baseline":"middle",class:"model-measure-number"},i+1)));
  }
  function clear(){anchors=[];hint=1;render();}
  function activate(){mount();enabled=true;tab(true);scene=window.MarkOrbitMeasureScene?.()||null;hint=scene?1:11;render();}
  function deactivate(){enabled=false;gestures.clear();render();}
  function frame(s){const waiting=!scene;scene=s;if(waiting&&s&&hint===11)hint=1;if(enabled)render();}
  function deferDrag(e){const g=gestures.get(e.pointerId);return enabled&&g&&!g.dragged&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=g.limit;}
  function mount(){
    if(toolbar)return;
    drawing=document.querySelector("#planPane .drawing");const bar=document.querySelector("#planPane .orbitbar");if(!drawing||!bar)return;
    toolbar=document.createElement("section");toolbar.id="modelMeasurePanel";toolbar.className="model-measure-tools";
    button=document.createElement("button");button.id="modelMeasureToggle";button.type="button";button.onclick=()=>enabled?deactivate():activate();
    const details=document.createElement("div");details.className="model-measure-controls";
    unit=document.createElement("select");unit.id="modelMeasureUnit";unit.setAttribute("aria-label","mm / cm");unit.add(new Option("mm","mm"));unit.add(new Option("cm","cm"));unit.onchange=render;
    undo=document.createElement("button");undo.type="button";undo.onclick=()=>{anchors.pop();hint=anchors.length?2:1;render();};
    clearButton=document.createElement("button");clearButton.type="button";clearButton.onclick=clear;
    result=document.createElement("output");result.id="modelMeasureValue";result.dir="auto";status=document.createElement("small");status.setAttribute("role","status");
    details.append(unit,undo,clearButton,result,status);toolbar.append(button,details);bar.before(toolbar);
    overlay=svgEl("svg",{class:"model-measure-overlay","aria-hidden":"true",preserveAspectRatio:"none"});drawing.append(overlay);
    function onCanvas(e){return enabled&&e.target?.id==="orbit";}
    drawing.addEventListener("pointerdown",e=>{
      if(!onCanvas(e))return;const g={x:e.clientX,y:e.clientY,limit:e.pointerType==="touch"?8:4,dragged:false};
      gestures.set(e.pointerId,g);if(gestures.size>1)gestures.forEach(v=>v.dragged=true);
    },true);
    drawing.addEventListener("pointermove",e=>{const g=gestures.get(e.pointerId);if(g&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>g.limit)g.dragged=true;},true);
    drawing.addEventListener("pointercancel",e=>gestures.delete(e.pointerId),true);
    drawing.addEventListener("lostpointercapture",e=>gestures.delete(e.pointerId),true);
    drawing.addEventListener("pointerup",e=>{
      const g=gestures.get(e.pointerId);gestures.delete(e.pointerId);
      if(!onCanvas(e)||!g||g.dragged||Math.hypot(e.clientX-g.x,e.clientY-g.y)>g.limit)return;
      scene=window.MarkOrbitMeasureScene?.()||null;if(!scene){hint=11;render();return;}
      const rect=scene.canvas.getBoundingClientRect(),a=pick(scene,e.clientX-rect.left,e.clientY-rect.top,e.pointerType==="touch"?9:6);
      if(!a){hint=3;render();return;}
      if(anchors.length===2)anchors=[];
      if(anchors.length===1&&distance(anchors[0].point,a.point)<.00001){hint=10;render();return;}
      anchors.push(a);signatureMesh=scene.mesh;hint=anchors.length===1?2:9;render();
    },true);
    document.addEventListener("designer-model-updated",()=>{scene=window.MarkOrbitMeasureScene?.()||null;if(enabled)render();});
    document.addEventListener("designer-language-change",render);render();
  }
  window.MarkDesignerMeasure={activate,deactivate,clear,frame,deferDrag,pick,
    projectPoint(id,point){const s=window.MarkOrbitMeasureScene?.(),p=s?.mesh.parts.find(p=>p.id===id);return p?project(s,p,point,view(s)):null;},
    result(){return anchors.length===2?distance(anchors[0].point,anchors[1].point):null;}};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
