'use strict';
// Ray-trace each real gallery configuration in the same neutral studio.
const {writeFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
  const root=path.resolve(__dirname,'..'),output=path.join(root,'assets/cad-home/wardrobes');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage();
    await page.route('https://wardrobe.invalid/**',route=>{
      const name=new URL(route.request().url()).pathname.slice(1);
      if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><script src="cad-core.js"></script>'});
      const file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep))return route.abort();
      return route.fulfill({path:file,...(/\.m?js$/.test(name)?{contentType:'text/javascript'}:{})});
    });
    await page.exposeFunction('writeGalleryRender',async(name,data)=>{
      await writeFile(path.join(output,name+'.webp'),Buffer.from(data.split(',')[1],'base64'));
    });
    await page.goto('https://wardrobe.invalid/');
    const total=await page.evaluate(async filter=>{
      const {wardrobeGalleryEntries,wardrobeGalleryFinishes,wardrobeGallerySpec}=await import('/modules/cad/bedroom-showroom.mjs');
      const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
      const {assembleConfiguredWardrobe,returnSpec}=await import('/modules/cad/bedroom-corner.mjs');
      const {inspectBay,wardrobeModels}=await import('/modules/cad/bedroom-models.mjs');
      const {makeRealisticWardrobeGlb,loadWardrobeTextureSet,wardrobeWoodKeys}=await import('/modules/cad/bedroom-realistic.mjs');
      const env=await (await fetch('/mark-designer/web/showroom-materials/studio_small_09_1k.hdr')).arrayBuffer();
      const recipes=wardrobeGalleryEntries([{id:'custom',spec:defaultWardrobe()},...wardrobeModels]);
      const jobs=recipes.flatMap(entry=>wardrobeGalleryFinishes.map(finish=>({entry,finish,name:'gallery-'+entry.kind+'-'+entry.id+'-'+finish})))
        .filter(job=>!filter||job.name===filter);
      const textures=new Map(),images={};
      for(const key of ['oak','american-walnut']){
        const maps=await loadWardrobeTextureSet(key);textures.set(key,maps);images[key]={};
        for(const [slot,bytes] of Object.entries(maps)){
          const image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
          const scale=Math.min(1,512/Math.max(image.width,image.height));
          const canvas=new OffscreenCanvas(Math.round(image.width*scale),Math.round(image.height*scale)),ctx=canvas.getContext('2d');
          ctx.drawImage(image,0,0,canvas.width,canvas.height);
          images[key][slot]=ctx.getImageData(0,0,canvas.width,canvas.height);image.close();
        }
      }
      function pose(run){
        const parts=buildWardrobe(run),i=Math.min(1,run.bays.length-1);
        return inspectBay(parts,i,{doors:true});
      }
      async function render({entry,finish,name}){
        const spec=wardrobeGallerySpec(entry,finish),wing=returnSpec(spec);
        const parts=assembleConfiguredWardrobe(spec,'en',pose(spec),wing?pose(wing):[]);
        const geometry=makeRealisticWardrobeGlb(parts,WFCadCore,textures,false,{maps:{},preset:'studio'});
        const selectedImages=Object.fromEntries(wardrobeWoodKeys(parts).map(key=>[key,images[key]]));
        const worker=new Worker('/modules/cad/bedroom-photo-worker.mjs',{type:'module'});
        const width=520,height=378;
        try{
          const pixels=await new Promise((resolve,reject)=>{
            worker.onmessage=({data})=>{if(data.error)reject(Error(name+': '+data.error));else if(data.pixels)resolve(data.pixels);};
            worker.onerror=reject;
            worker.postMessage({geometry:geometry.buffer,images:selectedImages,environment:env,width,height,corner:!!wing});
          });
          const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
          canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
          await window.writeGalleryRender(name,canvas.toDataURL('image/webp',.88));
        }finally{worker.terminate();}
      }
      let cursor=0;
      await Promise.all(Array.from({length:Math.min(10,jobs.length)},async()=>{
        while(cursor<jobs.length)await render(jobs[cursor++]);
      }));
      return jobs.length;
    },process.argv[2]||'');
    if(!total)throw Error('No matching gallery renders');
    console.log('Rendered '+total+' studio previews.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
