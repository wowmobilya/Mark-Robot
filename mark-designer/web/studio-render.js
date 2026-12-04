"use strict";
(() => {

  function cameraFor(mesh,basis,w,h,margin){
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const part of mesh.parts){
      const v=part.vertices;
      for(let i=0;i<v.length;i+=9){
        const p=[v[i]-mesh.center[0],v[i+1]-mesh.center[1],v[i+2]-mesh.center[2]];
        const x=orbitDot(p,basis.right),y=orbitDot(p,basis.up);
        xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
      }
    }
    const scale=margin*Math.min(w/Math.max(1,xmax-xmin),h/Math.max(1,ymax-ymin));
    return {basis,scale,cx:w/2-(xmin+xmax)*scale/2,cy:h*.48+(ymin+ymax)*scale/2};
  }
  function raster(mesh,cam,w,h,callback,partDone){
    const {right,up,eye}=cam.basis;
    for(let k=0;k<mesh.parts.length;k++){
      const v=mesh.parts[k].vertices;
      for(let i=0;i<v.length;i+=27){
        const a=[],b=[],z=[];
        for(let j=i;j<i+27;j+=9){
          const x=v[j]-mesh.center[0],y=v[j+1]-mesh.center[1],zz=v[j+2]-mesh.center[2];
          a.push(cam.cx+cam.scale*(x*right[0]+y*right[1]+zz*right[2]));
          b.push(cam.cy-cam.scale*(x*up[0]+y*up[1]+zz*up[2]));
          z.push(x*eye[0]+y*eye[1]+zz*eye[2]);
        }
        const dx=a[1]-a[0],dy=b[1]-b[0],ex=a[2]-a[0],ey=b[2]-b[0],det=dx*ey-dy*ex;
        if(Math.abs(det)<1e-7)continue;
        const left=Math.max(0,Math.floor(Math.min(...a))),top=Math.max(0,Math.floor(Math.min(...b)));
        const endX=Math.min(w-1,Math.ceil(Math.max(...a))),endY=Math.min(h-1,Math.ceil(Math.max(...b)));
        const sample=callback(k,v,i);
        for(let y=top;y<=endY;y++){
          const py=y+.5-b[0],px=left+.5-a[0];
          let u=(px*ey-py*ex)/det,t=(dx*py-dy*px)/det;
          for(let x=left;x<=endX;x++,u+=ey/det,t-=dy/det){
            if(u>=0&&t>=0&&u+t<=1)sample(y*w+x,z[0]+u*(z[1]-z[0])+t*(z[2]-z[0]),u,t);
          }
        }
      }
      partDone?.((k+1)/mesh.parts.length);
    }
  }
  function still(spec,progress=()=>{},view={}){
    const bound=(v,min,max,fallback)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
    const width=Math.round(bound(view.width,160,2048,2048)),height=Math.round(bound(view.height,120,1536,1536));
    const yaw=bound(view.yaw,-Math.PI*2,Math.PI*2,-.97),elevation=bound(view.elevation,.07,1.45,.40);
    progress("mesh",0);
    const mesh=orbitMesh(spec,view.cadBases),cam=cameraFor(mesh,orbitBasis(yaw,elevation),width,height,.81);
    const size=1024,lamp=cameraFor(mesh,orbitBasis(-1.90,.96),size,size,.88);
    const shadow=new Float32Array(size*size).fill(-Infinity),depth=new Float32Array(width*height).fill(-Infinity);
    raster(mesh,lamp,size,size,()=> (i,z)=>{if(z>shadow[i])shadow[i]=z;},fraction=>progress("shadow",3+9*fraction));
    const light=lamp.basis;
    function lit(x,y,z,r){
      const sx=lamp.cx+lamp.scale*(x*light.right[0]+y*light.right[1]+z*light.right[2]);
      const sy=lamp.cy-lamp.scale*(x*light.up[0]+y*light.up[1]+z*light.up[2]);
      const sz=x*light.eye[0]+y*light.eye[1]+z*light.eye[2]+mesh.radius*.005;
      let blocked=0;
      for(const [dx,dy] of samples){
        const j=Math.round(sx+dx*r),k=Math.round(sy+dy*r);
        if(j>=0&&j<size&&k>=0&&k<size&&shadow[k*size+j]>sz)blocked++;
      }
      return 1-blocked/samples.length;
    }
    const samples=[[0,0],[-.7,-.4],[.55,-.68],[.8,.36],[-.38,.87],[-.92,.18],[.16,.46],[.14,-.23]];
    let output=null,ctx=null;
    try{if(typeof OffscreenCanvas==="function"){output=new OffscreenCanvas(width,height);ctx=output.getContext("2d");}}catch{}
    const img=ctx?.createImageData(width,height),rgb=img?.data||new Uint8ClampedArray(width*height*4);
    const floor=mesh.floor-mesh.center[2],basis=cam.basis;
    for(let y=0;y<height;y++){
      if(y%32===0)progress("floor",12+30*y/height);
      const py=(cam.cy-y-.5)/cam.scale,dist=(floor-py*basis.up[2])/basis.eye[2];
      const ox=py*basis.up[0]+dist*basis.eye[0],oy=py*basis.up[1]+dist*basis.eye[1];
      for(let x=0;x<width;x++){
        const px=(x+.5-cam.cx)/cam.scale,k=(y*width+x)*4;
        const visible=lit(ox+px*basis.right[0],oy+px*basis.right[1],floor,9);
        const falloff=Math.min(1,((x/width-.5)**2+(y/height-.55)**2)*1.6);
        const tone=243-21*falloff-32*(1-visible)-4*(y/height);
        rgb[k]=tone;rgb[k+1]=tone-2;rgb[k+2]=tone-6;rgb[k+3]=255;
      }
    }
    // A broad studio softbox produces a soft penumbra; keep furniture detail sharp.
    if(ctx){
    ctx.putImageData(img,0,0);
    const floorPass=new OffscreenCanvas(width,height),floorCtx=floorPass.getContext("2d");
    floorCtx.filter="blur(11px)";floorCtx.drawImage(output,0,0);
    const smoothFloor=floorCtx.getImageData(0,0,width,height).data;
    for(let y=25;y<height-25;y++)for(let x=25;x<width-25;x++){
      const i=(y*width+x)*4;
      for(let c=0;c<3;c++)rgb[i+c]=smoothFloor[i+c]*.9+rgb[i+c]*.1;
    }
    }
    const finishes=mesh.parts.map(p=>p.finish);
    raster(mesh,cam,width,height,(part,v,i)=>{
      const finish=finishes[part],tex=orbitTexture(finish.kind),base=finish.color;
      const nx=v[i+3],ny=v[i+4],nz=v[i+5],direct=Math.max(0,nx*light.eye[0]+ny*light.eye[1]+nz*light.eye[2]);
      const polished=["marble","burgundy_marble","travertine"].includes(finish.kind);
      const hx=light.eye[0]+basis.eye[0],hy=light.eye[1]+basis.eye[1],hz=light.eye[2]+basis.eye[2];
      const sheen=Math.pow(Math.max(0,(nx*hx+ny*hy+nz*hz)/Math.hypot(hx,hy,hz)),polished?10:17);
      const p=[v[i]-mesh.center[0],v[i+1]-mesh.center[1],v[i+2]-mesh.center[2]];
      return (j,d,u,t)=>{
        if(d<=depth[j])return;depth[j]=d;
        const mix=(s)=>v[i+s]+u*(v[i+9+s]-v[i+s])+t*(v[i+18+s]-v[i+s]);
        const gx=Math.floor(mix(6)*256/finish.period[0])&255,gy=Math.floor(mix(7)*256/finish.period[1])&255;
        const vis=direct?lit(p[0]+u*(v[i+9]-v[i])+t*(v[i+18]-v[i]),p[1]+u*(v[i+10]-v[i+1])+t*(v[i+19]-v[i+1]),p[2]+u*(v[i+11]-v[i+2])+t*(v[i+20]-v[i+2]),3):0;
        const shade=.65+.15*nz+.35*direct*vis+.09*Math.max(0,nx-ny);
        const tone=shade*(1+v[i+8]*(tex[gy*256+gx]-128)*.38/255);
        const sample=tex[gy*256+gx]/255;
        let vein=finish.kind==="burgundy_marble"?Math.max(0,Math.min(1,(sample-.477)/.375)):0;
        vein=vein*vein*(3-2*vein)*.92;
        const gloss=sheen*(polished?.075:.035)*(.65+.35*vis);
        for(let c=0;c<3;c++)rgb[j*4+c]=255*(base[c]*tone*(1-vein)+[.96,.82,.76][c]*shade*vein+gloss);
      };
    },fraction=>progress("surface",42+41*fraction));
    // Screen-space contact darkening at nearby depth discontinuities.
    const taps=[[-6,-4],[4,-6],[7,2],[-2,7],[-15,6],[15,8],[8,-14],[-10,-14]];
    for(let y=15;y<height-15;y++){
      if(y%32===0)progress("contact",83+12*y/height);
      for(let x=15;x<width-15;x++){
      const i=y*width+x,z=depth[i];if(!Number.isFinite(z))continue;
      let occlusion=0;
      for(const [dx,dy] of taps){
        const diff=(depth[i+dy*width+dx]-z)*cam.scale;
        if(diff>8&&diff<90)occlusion+=Math.min(1,(diff-8)/12)*(1-diff/90);
      }
      const ao=1-occlusion*.022;
      for(let c=0;c<3;c++)rgb[i*4+c]*=ao;
    }
    }
    progress("encode",96);
    if(ctx&&typeof output.convertToBlob==="function"){
      ctx.putImageData(img,0,0);return output.convertToBlob({type:"image/png"}).then(blob=>({blob})).catch(()=>({rgba:rgb,width,height}));
    }
    return {rgba:rgb,width,height};
  }
  if(typeof document==="undefined"){
    importScripts("./orbit.js");
    self.onmessage=async e=>{
      const envelope=e.data?.spec!=null,reporting=envelope&&e.data.reporting===true;
      let previous=-1;
      const progress=(stage,value)=>{const percent=Math.floor(value);if(reporting&&percent>previous){previous=percent;self.postMessage({stage,progress:percent});}};
      try{const result=await still(envelope?e.data.spec:e.data,progress,envelope?e.data.view||{}:{});self.postMessage(result,result.rgba?[result.rgba.buffer]:[]);}
      catch(error){self.postMessage({error:error.message});}
    };
    return;
  }
  const url=document.currentScript.src;
  // WebKit workers may draw geometry without a canvas. Encode their transferred pixels on the main thread.
  async function decodeFrame(frame,isCurrent){
    if(!isCurrent())throw new DOMException("Cancelled","AbortError");
    if(frame.blob instanceof Blob)return frame.blob;
    const {rgba,width,height}=frame;
    if(!Number.isInteger(width)||width<1||width>2048||!Number.isInteger(height)||height<1||height>1536||!(rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error("Invalid render frame");
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    try{
      canvas.getContext("2d").putImageData(new ImageData(rgba,width,height),0,0);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error("PNG encoding failed")),"image/png"));
      if(!isCurrent())throw new DOMException("Cancelled","AbortError");return blob;
    }finally{canvas.width=1;canvas.height=1;}
  }
  window.MarkStudioFrame={decode:decodeFrame};
  function mount(){
    const original=document.getElementById("savePng");if(!original||!window.Worker)return;
    const btn=document.createElement("button");btn.type="button";btn.className=original.className;btn.textContent="رندر استوديو 2K";original.after(btn);
    btn.id="studioRender2K";
    const labels={
      ar:["إلغاء الرندر","أُلغي الرندر.","قُبل طلب الرندر.","بناء القطع","حساب الظلال","إضاءة الخلفية","تظليل الخامات","ظلال التلامس","ترميز PNG","اكتمل رندر الاستوديو."],
      en:["Cancel render","Render cancelled.","Render accepted.","Building geometry","Shadow map","Lighting the floor","Shading materials","Contact shadows","Encoding PNG","Studio render complete."],
      tr:["Renderı iptal et","Render iptal edildi.","Render kabul edildi.","Geometri","Gölge haritası","Zemin ışığı","Malzemeler","Temas gölgeleri","PNG kodlama","Render tamamlandı."],
      fr:["Annuler le rendu","Rendu annulé.","Rendu accepté.","Géométrie","Ombres","Éclairage du sol","Matériaux","Ombres de contact","Encodage PNG","Rendu terminé."],
      ru:["Отменить рендер","Рендер отменён.","Запрос принят.","Геометрия","Карта теней","Освещение пола","Материалы","Контактные тени","Кодирование PNG","Рендер завершён."]
    };
    const phases=["mesh","shadow","floor","surface","contact","encode"];
    let active=null;
    const durationBySize=new Map();
    btn.onclick=async()=>{
      if(active){active.cancel();return;}
      const status=document.getElementById("renderState"),w=labels[window.DesignerLanguage?.current()]||labels.ar;
      const idle=btn.textContent;let worker,rejectWork,started=false;
      const run={cancel(){
        if(active!==run)return;active=null;worker?.terminate();rejectWork?.(new DOMException("Cancelled","AbortError"));
        if(!run.shared)btn.textContent=idle;status.textContent=w[1];run.shared?.cancelled(w[1]);
      }};
      run.shared=window.MarkRun?.start(btn,{label:"render",confirmCancel:true,onCancel:()=>run.cancel()});
      if(window.MarkRun&&!run.shared)return;
      active=run;if(!run.shared)btn.textContent=w[0];status.textContent=w[2];
      try{
        const spec=model(),sourceKey=JSON.stringify(spec),visual=window.MarkSofaProject?.catalogModel?.(spec)??spec,filingScope=designerFilingScope(),bucket=Math.ceil(spec.parts.reduce((n,p)=>n+p.outline.length,0)/100),startTime=performance.now();
        worker=new Worker(url);
        const blob=await new Promise((resolve,reject)=>{
          rejectWork=reject;
          worker.onmessage=async e=>{
            if(active!==run)return;
            if(!started){started=true;run.shared?.started();}
            if(e.data.error)reject(Error(e.data.error));
            else if(e.data.blob||e.data.rgba){try{const encoded=await decodeFrame(e.data,()=>active===run);durationBySize.set(bucket,performance.now()-startTime);resolve(encoded);}catch(error){reject(error);}}
            else if(Number.isFinite(e.data.progress)){
              const previous=durationBySize.get(bucket),left=previous-(performance.now()-startTime);
              run.shared?.progress(e.data.progress,left>=1000?Math.ceil(left/1000):undefined);
              const unit={ar:"ث",tr:"sn",ru:"с"}[window.DesignerLanguage?.current()]||"s";
              status.textContent=w[3+phases.indexOf(e.data.stage)]+" · "+e.data.progress+"%"+(left>=1000?" · ≈ "+Math.ceil(left/1000)+" "+unit:"");
            }
          };
          worker.onerror=e=>reject(Error(e.message));worker.postMessage({spec:visual,reporting:true});
        });
        if(active!==run||designerFilingScope()!==filingScope||JSON.stringify(model())!==sourceKey){run.shared?.end();return;}
        const downloadRequested=document.dispatchEvent(new CustomEvent("designer-render-ready",{detail:{spec,blob},cancelable:true}));
        if(active!==run)return;
        if(downloadRequested){const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=(spec.name||"Mark Designer")+"-Studio-2K.png";
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);await downloadLink(link,spec.name,blob,filingScope);}status.textContent=w[9]+" 2048 × 1536";run.shared?.end(status.textContent);
      }catch(err){if(active===run){status.textContent=err.message;run.shared?.fail(err.message);}}finally{worker?.terminate();if(active===run){active=null;if(!run.shared)btn.textContent=idle;}}
    };
  }
  mount();
})();
