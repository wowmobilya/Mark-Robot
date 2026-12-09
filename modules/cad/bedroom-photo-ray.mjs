import {makeRealisticWardrobeGlb,loadWardrobeTextureSet,wardrobeWoodKeys} from './bedroom-realistic.mjs?v=547';

const studioLight=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url);

async function decodeTexture(bytes,doc,signal){
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
  try{
    const image=new Image();image.src=url;await image.decode();signal.throwIfAborted();
    const scale=Math.min(1,768/Math.max(image.naturalWidth,image.naturalHeight)),canvas=doc.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const {width,height,data}=ctx.getImageData(0,0,canvas.width,canvas.height);
    return {width,height,data};
  }finally{URL.revokeObjectURL(url);}
}

// Keep JPEG decoding in the browser's image pipeline. The expensive ray queries run in a
// dedicated, terminable worker; the editor keeps its WebGL context and camera throughout.
export async function renderStudioRays(parts,core,doc,signal,onProgress){
  const textures=new Map(),images={};
  for(const key of wardrobeWoodKeys(parts)){
    const maps=await loadWardrobeTextureSet(key,signal);textures.set(key,maps);images[key]={};
    for(const name of ['color','orm','normal'])images[key][name]=await decodeTexture(maps[name],doc,signal);
  }
  const light=await fetch(studioLight,{signal,cache:'force-cache',mode:'same-origin',redirect:'error'});
  if(!light.ok)throw Error('PHOTO_LIGHT');
  const environment=await light.arrayBuffer();
  signal.throwIfAborted();
  const geometry=makeRealisticWardrobeGlb(parts,core,textures,false,null,{lightLimit:Infinity});
  const worker=new Worker(new URL('./bedroom-photo-worker.mjs?v=547',import.meta.url),{type:'module',name:'mark-wardrobe-studio'});
  const width=960,height=800;
  const cancel=()=>worker.terminate();
  try{
    const pixels=await new Promise((resolve,reject)=>{
      function abort(){cancel();reject(signal.reason);}
      signal.addEventListener('abort',abort,{once:true});
      function finish(fn,value){signal.removeEventListener('abort',abort);fn(value);}
      worker.onerror=()=>finish(reject,Error('PHOTO_RENDER'));
      worker.onmessage=e=>{
        if(e.data.error)finish(reject,Error(e.data.error));
        else if(e.data.pixels)finish(resolve,e.data.pixels);
        else onProgress(e.data.progress);
      };
      const transfer=[geometry.buffer,environment,...Object.values(images).flatMap(m=>Object.values(m).map(img=>img.data.buffer))];
      try{worker.postMessage({geometry:geometry.buffer,images,environment,width,height,corner:parts.some(p=>p.wardrobeRun==='return')},transfer);}
      catch(error){finish(reject,error);}
    });
    signal.throwIfAborted();
    const canvas=doc.createElement('canvas');canvas.width=width;canvas.height=height;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PHOTO_ENCODE')),'image/png'));
    signal.throwIfAborted();return blob;
  }finally{cancel();}
}
