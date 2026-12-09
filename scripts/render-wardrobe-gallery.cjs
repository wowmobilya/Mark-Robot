'use strict';
// Export the production meshes and their licensed PBR maps to the local render workspace.
const {mkdir,writeFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
  const root=path.resolve(__dirname,'..'),output=process.argv[2];
  if(!output)throw Error('Usage: node scripts/render-wardrobe-gallery.cjs <render-workspace> [name fragment]');
  const working=path.resolve(output);
  await mkdir(working,{recursive:true});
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
    await page.exposeFunction('writeGalleryMesh',async(name,data)=>{
      await writeFile(path.join(working,name+'.glb'),Buffer.from(data.split(',')[1],'base64'));
    });
    await page.goto('https://wardrobe.invalid/');
    const total=await page.evaluate(async filter=>{
      const {wardrobeGalleryEntries,wardrobeGalleryFinishes,wardrobeGallerySpec}=await import('/modules/cad/bedroom-showroom.mjs');
      const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
      const {assembleConfiguredWardrobe,returnSpec}=await import('/modules/cad/bedroom-corner.mjs');
      const {inspectBay,wardrobeModels}=await import('/modules/cad/bedroom-models.mjs');
      const {makeRealisticWardrobeGlb,loadWardrobeTextureSet,wardrobeWoodKeys}=await import('/modules/cad/bedroom-realistic.mjs');
      const recipes=wardrobeGalleryEntries([{id:'custom',spec:defaultWardrobe()},...wardrobeModels]);
      const jobs=recipes.flatMap(entry=>wardrobeGalleryFinishes.map(finish=>({entry,finish,name:'gallery-'+entry.kind+'-'+entry.id+'-'+finish})))
        .filter(job=>!filter||job.name.includes(filter));
      const textures=new Map(),index=[];
      function pose(run){
        const parts=buildWardrobe(run),i=Math.min(1,run.bays.length-1);
        return inspectBay(parts,i,{doors:true});
      }
      async function render({entry,finish,name}){
        const spec=wardrobeGallerySpec(entry,finish),wing=returnSpec(spec);
        const parts=assembleConfiguredWardrobe(spec,'en',pose(spec),wing?pose(wing):[]);
        for(const key of wardrobeWoodKeys(parts))if(!textures.has(key))textures.set(key,await loadWardrobeTextureSet(key));
        const geometry=makeRealisticWardrobeGlb(parts,WFCadCore,textures,false,null);
        const glb=new Blob([geometry],{type:'model/gltf-binary'});
        const url=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(glb);
        });
        await window.writeGalleryMesh(name,url);
        const openBay=spec.bays[Math.min(1,spec.bays.length-1)];
        index.push({name,id:entry.id,kind:entry.kind,width:spec.width,height:spec.height,corner:!!wing,
          openHinge:openBay.doors===1?openBay.hingeSide||'left':null,angle:spec.endAngle||null});
      }
      for(const job of jobs)await render(job);
      return index;
    },process.argv[3]||'');
    if(!total.length)throw Error('No matching gallery configurations');
    await writeFile(path.join(working,'manifest.json'),JSON.stringify(total));
    console.log('Exported '+total.length+' studio configurations.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
