'use strict';
const {mkdir,writeFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
  const root=path.resolve(__dirname,'..');
  if(!process.argv[2])throw Error('Usage: node scripts/render-wardrobe-contents.cjs OUTPUT_DIRECTORY');
  const out=path.resolve(process.argv[2]);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage();
    await page.context().route('https://wardrobe.invalid/**',route=>{
      const name=new URL(route.request().url()).pathname.slice(1);
      if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      const file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep))return route.abort();
      return route.fulfill({path:file,...(/\.m?js$/.test(name)?{contentType:'text/javascript'}:{})});
    });
    await page.goto('https://wardrobe.invalid/');
    const cards=await page.evaluate(async()=>{
      const {wardrobeContentTypes,wardrobeContentSampleGlb}=await import('/modules/cad/bedroom-contents.mjs');
      const env=await (await fetch('/mark-designer/web/showroom-materials/studio_small_09_1k.hdr')).arrayBuffer();
      const width=640,height=500;
      return Promise.all(wardrobeContentTypes.map(async kind=>{
        const worker=new Worker('/modules/cad/bedroom-photo-worker.mjs',{type:'module'});
        try{
          const pixels=await new Promise((resolve,reject)=>{
            worker.onmessage=({data})=>{if(data.error)reject(Error(data.error));else if(data.pixels)resolve(data.pixels);};
            worker.onerror=reject;
            worker.postMessage({geometry:wardrobeContentSampleGlb(kind).buffer,images:{},environment:env,width,height});
          });
          const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
          canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
          return [kind,canvas.toDataURL('image/webp',.9)];
        }finally{worker.terminate();}
      }));
    });
    await mkdir(out,{recursive:true});
    for(const [kind,uri] of cards)await writeFile(path.join(out,kind+'.webp'),Buffer.from(uri.split(',')[1],'base64'));
    console.log('Rendered '+cards.length+' original wardrobe content models.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
