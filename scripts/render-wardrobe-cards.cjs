'use strict';
// Regenerate the selection cards from the same CAD and studio renderer as the editor.
const {mkdir,writeFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
  const root=path.resolve(__dirname,'..'),output=path.join(root,'assets/cad-home/wardrobe-cards');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage();
    await page.route('https://wardrobe.invalid/**',async route=>{
      const name=new URL(route.request().url()).pathname.slice(1);
      if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="cad-core.js"></script>'});
      const file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep))return route.abort();
      return route.fulfill({path:file,...(/\.m?js$/.test(name)?{contentType:'text/javascript'}:{})});
    });
    await page.goto('https://wardrobe.invalid/');
    const entries=await page.evaluate(async()=>{
      const {defaultWardrobe,buildWardrobe,wardrobeLightMounts}=await import('/modules/cad/bedroom-wardrobe.mjs');
      const {gridModuleLayouts}=await import('/modules/cad/bedroom-module-library.mjs');
      const {makeRealisticWardrobeGlb,loadWardrobeTextureSet}=await import('/modules/cad/bedroom-realistic.mjs');
      const env=await (await fetch('/mark-designer/web/showroom-materials/studio_small_09_1k.hdr')).arrayBuffer();
      const oak=await loadWardrobeTextureSet('oak'),textures=new Map([['oak',oak]]),images={oak:{}};
      for(const [slot,bytes] of Object.entries(oak)){
        const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
        const canvas=new OffscreenCanvas(512,512),ctx=canvas.getContext('2d');
        ctx.drawImage(bitmap,0,0,512,512);images.oak[slot]=ctx.getImageData(0,0,512,512);bitmap.close();
      }
      const defaults={...defaultWardrobe(),width:720,height:2200,interiorFinish:'oak',exteriorFinish:'oak'};
      const bay={weight:1,shelves:4,doors:0,rail:false,drawers:0};
      const featured=[
        ['hanging',1,0,true],['shelves',4,0,false],['drawer-stack',1,4,false],
        ['shelf-drawers',3,2,false],['hanging-drawers',0,2,true],['open',0,0,false]
      ].map(([id,shelves,drawers,rail])=>[id,defaults,{...bay,shelves,drawers,rail}]);
      const cards=[
        ...featured,
        ...gridModuleLayouts.map(({id,shelves,drawers,rail})=>[id,defaults,{...bay,shelves,drawers,rail,moduleLayout:id}]),
        ...['straight','recessed'].map(baseStyle=>['base-'+baseStyle,{...defaults,width:710,height:620,depth:420,baseStyle},{...bay,shelves:0,doors:2},true]),
        ...[0,1,2].map(doors=>['doors-'+doors,defaults,{...bay,doors}]),
        ...['wood','smoked-glass','aluminium','mirror'].map(material=>['leaf-'+material,defaults,{...bay,doors:1,leafMaterials:[material]}]),
        ...['none','top','left','right','allShelves','shelf-1','shelf-2','shelf-3','shelf-4'].map(key=>{
          const shelfKeys=wardrobeLightMounts(buildWardrobe({...defaults,bays:[bay]}),0).map(mount=>mount.key).filter(name=>name.startsWith('shelf-'));
          return ['led-'+key,defaults,{...bay,led:key!=='none',ledMounts:key==='allShelves'?shelfKeys:key==='none'?[]:[key]}];
        })
      ];
      const results=[];
      for(const [name,spec,layout,base] of cards){
        const width=256,height=256;
        const parts=buildWardrobe({...spec,bays:[layout]});
        const geometry=makeRealisticWardrobeGlb(parts,window.WFCadCore,textures,false,null,{lightLimit:24});
        const worker=new Worker('/modules/cad/bedroom-photo-worker.mjs',{type:'module'});
        try{
          const pixels=await new Promise((resolve,reject)=>{
            worker.onmessage=({data})=>{if(data.error)reject(Error(data.error));else if(data.pixels)resolve(data.pixels);};
            worker.onerror=reject;
            worker.postMessage({geometry:geometry.buffer,images,environment:env,width,height});
          });
          const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
          const ctx=canvas.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
          if(base){
            const crop=document.createElement('canvas');crop.width=width;crop.height=138;
            crop.getContext('2d').drawImage(canvas,0,118,width,138,0,0,width,138);
            results.push([name,crop.toDataURL('image/webp',.86)]);
          }else results.push([name,canvas.toDataURL('image/webp',.84)]);
        }finally{worker.terminate();}
      }
      return results;
    });
    await mkdir(output,{recursive:true});
    for(const [name,url] of entries)await writeFile(path.join(output,name.toLowerCase()+'.webp'),Buffer.from(url.split(',')[1],'base64'));
    console.log('Rendered '+entries.length+' wardrobe cards.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
