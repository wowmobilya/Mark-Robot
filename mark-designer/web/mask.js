/* Lightweight foreground model, fetched only when the user requests isolation. */
(() => {
 const url="https://huggingface.co/tomjackson2023/rembg/resolve/main/u2netp.onnx";
 const hash="309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8";
 let engine;
 async function load(){
   const ort=await import("./runtime/ort.wasm.min.mjs");
   ort.env.wasm.wasmPaths=new URL("./runtime/",document.baseURI).href;ort.env.wasm.numThreads=1;
   const cache=await caches.open("mark-foreground-"+hash),hit=await cache.match(url);
   let bytes;
   if(hit)bytes=await hit.arrayBuffer();
   else{
     const res=await fetch(url,{credentials:"omit"});if(!res.ok)throw Error("تعذّر تنزيل نموذج العزل.");
     bytes=await res.arrayBuffer();
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
     if(digest!==hash)throw Error("تعذّر التحقق من ملف نموذج العزل.");
     await cache.put(url,new Response(bytes));
   }
   return {ort,session:await ort.InferenceSession.create(bytes,{executionProviders:["wasm"]})};
 }
 async function segment(img){
   if(!engine)engine=load().catch(e=>{engine=null;throw e;});
   const {ort,session}=await engine;
   const canvas=document.createElement("canvas");canvas.width=canvas.height=320;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,320,320);
   const n=320*320,rgba=ctx.getImageData(0,0,320,320),max=rgba.data.reduce((m,v,i)=>i%4===3?m:Math.max(m,v),1);
   const data=new Float32Array(n*3),mean=[.485,.456,.406],dev=[.229,.224,.225];
   for(let c=0;c<3;c++)for(let i=0;i<n;i++)data[c*n+i]=(rgba.data[i*4+c]/max-mean[c])/dev[c];
   const result=await session.run({[session.inputNames[0]]:new ort.Tensor("float32",data,[1,3,320,320])},[session.outputNames[0]]);
   const arr=result[session.outputNames[0]].data;let lo=Infinity,hi=-Infinity;
   for(const x of arr){lo=Math.min(lo,x);hi=Math.max(hi,x);}
   if(hi-lo<.05)throw Error("لم تظهر قطعة محددة في الصورة.");
   // Keep the confidence transition for a smooth cutout. Geometry separately
   // thresholds this ramp at its midpoint when extracting a physical outline.
   for(let i=0;i<n;i++){
     const confidence=(arr[i]-lo)/(hi-lo);
     const v=Math.round(255*Math.max(0,Math.min(1,(confidence-.18)/.64)));
     rgba.data.set([v,v,v,255],4*i);
   }
   ctx.putImageData(rgba,0,0);
   const out=document.createElement("canvas"),scale=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));
   out.width=Math.max(1,Math.round(img.naturalWidth*scale));out.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const draw=out.getContext("2d");draw.drawImage(canvas,0,0,out.width,out.height);return out;
 }
 async function cutout(image,mask){
   const canvas=document.createElement("canvas"),scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   ctx.drawImage(mask,0,0,canvas.width,canvas.height);
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
   for(let i=0;i<pixels.data.length;i+=4)pixels.data[i+3]=pixels.data[i];
   ctx.putImageData(pixels,0,0);ctx.globalCompositeOperation="source-in";ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
   if(!blob)throw Error("تعذّر إنشاء الصورة المعزولة.");
   return blob;
 }
 window.MarkDesignerMask=Object.freeze({segment,cutout});
})();
