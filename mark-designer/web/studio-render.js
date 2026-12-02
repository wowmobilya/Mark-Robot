"use strict";
(() => {
  const width=2048,height=1536;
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
  function raster(mesh,cam,w,h,callback){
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
    }
  }
  function still(spec){
    const mesh=orbitMesh(spec),cam=cameraFor(mesh,orbitBasis(-.97,.40),width,height,.81);
    const size=1024,lamp=cameraFor(mesh,orbitBasis(-1.90,.96),size,size,.88);
    const shadow=new Float32Array(size*size).fill(-Infinity),depth=new Float32Array(width*height).fill(-Infinity);
    raster(mesh,lamp,size,size,()=> (i,z)=>{if(z>shadow[i])shadow[i]=z;});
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
    const output=new OffscreenCanvas(width,height),ctx=output.getContext("2d"),img=ctx.createImageData(width,height),rgb=img.data;
    const floor=mesh.floor-mesh.center[2],basis=cam.basis;
    for(let y=0;y<height;y++){
      const py=(cam.cy-y-.5)/cam.scale,dist=(floor-py*basis.up[2])/basis.eye[2];
      const ox=py*basis.up[0]+dist*basis.eye[0],oy=py*basis.up[1]+dist*basis.eye[1];
      for(let x=0;x<width;x++){
        const px=(x+.5-cam.cx)/cam.scale,k=(y*width+x)*4;
        const visible=lit(ox+px*basis.right[0],oy+px*basis.right[1],floor,9);
        const falloff=Math.min(1,((x/width-.5)**2+(y/height-.55)**2)*1.6);
        const tone=240-13*falloff-26*(1-visible);
        rgb[k]=tone;rgb[k+1]=tone-2;rgb[k+2]=tone-6;rgb[k+3]=255;
      }
    }
    const finishes=spec.parts.map(p=>orbitFinish(p.material||spec.material||spec.parameters?.material));
    raster(mesh,cam,width,height,(part,v,i)=>{
      const finish=finishes[part],tex=orbitTexture(finish.kind),base=finish.color;
      const nx=v[i+3],ny=v[i+4],nz=v[i+5],direct=Math.max(0,nx*light.eye[0]+ny*light.eye[1]+nz*light.eye[2]);
      const p=[v[i]-mesh.center[0],v[i+1]-mesh.center[1],v[i+2]-mesh.center[2]];
      return (j,d,u,t)=>{
        if(d<=depth[j])return;depth[j]=d;
        const mix=(s)=>v[i+s]+u*(v[i+9+s]-v[i+s])+t*(v[i+18+s]-v[i+s]);
        const gx=Math.floor(mix(6)*256/finish.period[0])&255,gy=Math.floor(mix(7)*256/finish.period[1])&255;
        const vis=direct?lit(p[0]+u*(v[i+9]-v[i])+t*(v[i+18]-v[i]),p[1]+u*(v[i+10]-v[i+1])+t*(v[i+19]-v[i+1]),p[2]+u*(v[i+11]-v[i+2])+t*(v[i+20]-v[i+2]),3):0;
        const shade=.72+.12*nz+.27*direct*vis+.05*Math.max(0,nx-ny);
        const tone=shade*(1+v[i+8]*(tex[gy*256+gx]-128)*.38/255);
        for(let c=0;c<3;c++)rgb[j*4+c]=255*base[c]*tone;
      };
    });
    ctx.putImageData(img,0,0);return output.convertToBlob({type:"image/png"});
  }
  if(typeof document==="undefined"){
    importScripts("./orbit.js");
    self.onmessage=async e=>{try{self.postMessage({blob:await still(e.data)});}catch(error){self.postMessage({error:error.message});}};
    return;
  }
  const url=document.currentScript.src;
  function mount(){
    const original=document.getElementById("savePng");if(!original||!window.Worker||!window.OffscreenCanvas)return;
    const btn=document.createElement("button");btn.type="button";btn.className=original.className;btn.textContent="رندر استوديو 2K";original.after(btn);
    btn.onclick=async()=>{
      btn.disabled=true;const status=document.getElementById("renderState");let worker;
      try{
        const spec=model();status.textContent="جارٍ تجهيز إضاءة الاستوديو وتصيير القطع…";
        worker=new Worker(url);
        const blob=await new Promise((resolve,reject)=>{
          worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.blob);
          worker.onerror=e=>reject(Error(e.message));worker.postMessage(spec);
        });
        const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=(spec.name||"Mark Designer")+"-Studio-2K.png";
        downloadLink(link);setTimeout(()=>URL.revokeObjectURL(link.href),30000);status.textContent="اكتمل رندر الاستوديو بدقة 2048 × 1536.";
      }catch(err){status.textContent=err.message;}finally{worker?.terminate();btn.disabled=false;}
    };
  }
  mount();
})();
