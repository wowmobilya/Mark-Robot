'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');

async function saveFromPreview(page,button){
  const modal=page.locator('[data-wardrobe-still-gallery][open]');
  const premature=[];const track=download=>premature.push(download);
  page.on('download',track);
  await button.click();await modal.waitFor({timeout:125000});
  await modal.locator('img').evaluate(img=>img.decode());
  page.off('download',track);assert.equal(premature.length,0);
  const [file]=await Promise.all([page.waitForEvent('download'),modal.locator('[data-still-action=save]').click()]);
  await modal.locator('[data-still-action=close]').click();
  return file;
}

test('studio download renders the current wardrobe pose and material on mobile, and discards an edited capture',async t=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  const repo=path.resolve(__dirname,'..'),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="stage" style="height:310px;position:relative"></div><div id="files"></div><script src="/cad-core.js"></script>'});
    const file=path.resolve(repo,name);
    if(!file.startsWith(repo+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(async()=>{
    const [{mountWardrobePhoto},{defaultWardrobe,buildWardrobe},{inspectBay},{mountRealisticWardrobe}]=await Promise.all([
      import('/modules/cad/bedroom-photo.mjs'),import('/modules/cad/bedroom-wardrobe.mjs'),
      import('/modules/cad/bedroom-models.mjs'),import('/modules/cad/bedroom-realistic.mjs?v=538')
    ]);
    const spec={...defaultWardrobe(),width:1100,height:1750,exteriorFinish:'oak',
      bays:[{shelves:3,drawers:0,rail:false,doors:2,weight:1}]};
    window.parts=buildWardrobe(spec);
    const live=mountRealisticWardrobe(stage,WFCadCore);await live.update(parts);
    window.change=()=>{parts=buildWardrobe({...spec,exteriorFinish:'matte-graphite'});};
    window.openDoors=()=>{parts=inspectBay(parts,0,{doors:true});};
    window.tool=mountWardrobePhoto(files,{lang:'ar',getParts:()=>parts,getCore:()=>WFCadCore,getName:()=>'الزاوية'});
  });
  const button=page.getByRole('button',{name:'معاينة صورة الاستوديو'}),status=page.getByRole('status');
  async function download(){
    const file=await saveFromPreview(page,button);
    assert.equal(file.suggestedFilename(),'الزاوية-studio.png');
    const bytes=fs.readFileSync(await file.path());
    assert.equal(bytes.readUInt32BE(16),1440);assert.equal(bytes.readUInt32BE(20),1200);
    return page.evaluate(async b64=>{
      const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
      const c=document.createElement('canvas');c.width=c.height=72;const ctx=c.getContext('2d');
      ctx.drawImage(image,0,0,72,72);return Array.from(ctx.getImageData(0,0,72,72).data);
    },bytes.toString('base64'));
  }
  const first=await download();
  await page.evaluate(()=>change());
  const second=await download();
  await page.evaluate(()=>openDoors());
  const third=await download();
  let changed=0,poseChanged=0,opaque=true;
  for(let i=0;i<first.length;i+=4){
    if(Math.abs(first[i]-second[i])+Math.abs(first[i+1]-second[i+1])+Math.abs(first[i+2]-second[i+2])>35)changed++;
    if(Math.abs(second[i]-third[i])+Math.abs(second[i+1]-third[i+1])+Math.abs(second[i+2]-third[i+2])>35)poseChanged++;
    opaque=opaque&&first[i+3]===255&&second[i+3]===255;
  }
  assert.ok(changed>500,'edits should affect a substantial region of the photo: '+changed);
  assert.ok(poseChanged>300,'open doors visibly change the photographed geometry');
  assert.ok(opaque);assert.equal(await page.locator('[data-wardrobe-photo-renderer]').count(),0);
  let count=0;page.on('download',()=>count++);
  await page.evaluate(()=>{document.querySelector('[data-wardrobe-photo]').click();parts=parts.slice(1);});
  await status.filter({hasText:'تغيّر التصميم'}).waitFor({timeout:55000});
  assert.equal(count,0);
  await page.route('**/studio_small_09_1k.hdr',route=>route.abort());
  await button.click();
  await status.filter({hasText:'تعذّر تصوير التصميم'}).waitFor();
  assert.equal(count,0);assert.equal(await button.isEnabled(),true);
  await page.evaluate(()=>{document.querySelector('[data-wardrobe-photo]').click();tool.dispose();});
  assert.equal(await page.locator('[data-wardrobe-photo-renderer]').count(),0);
  assert.equal(await page.locator('model-viewer').count(),1);
  assert.deepEqual(errors,[]);
  t.diagnostic('Changed RGB samples: '+changed+' / 5184; changed pose samples: '+poseChanged);
});
test('local studio ray export follows real geometry and finishes, cancels promptly and preserves the fast photo',async t=>{
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  const repo=path.resolve(__dirname,'..'),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  // The context route also serves the same-origin dedicated worker entry.
  await page.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.protocol==='blob:'||url.protocol==='data:')return route.continue();
    if(url.hostname!=='cad.invalid'){external.push(url.href);return route.abort();}
    const name=url.pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><div id=files></div><script src="/cad-core.js"></script>'});
    const file=path.resolve(repo,name);
    if(!file.startsWith(repo+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(mjs|js)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(async()=>{
    const [{mountWardrobePhoto},{defaultWardrobe,buildWardrobe},{inspectBay}]=await Promise.all([
      import('/modules/cad/bedroom-photo.mjs'),import('/modules/cad/bedroom-wardrobe.mjs'),import('/modules/cad/bedroom-models.mjs')]);
    const spec={...defaultWardrobe(),width:1500,height:2050,exteriorFinish:'oak',bays:[{shelves:3,drawers:0,rail:false,doors:2,weight:1},{shelves:2,drawers:0,rail:true,doors:1,weight:1}]};
    window.setDesign=(open,finish,mirror=false)=>{
      const bays=spec.bays.map((bay,i)=>mirror&&i===0?{...bay,leafMaterials:['mirror','wood']}:bay);
      const closed=buildWardrobe({...spec,exteriorFinish:finish,bays});window.parts=open?inspectBay(closed,0,{doors:true}):closed;
    };
    setDesign(false,'oak');
    window.photos=mountWardrobePhoto(files,{lang:'ar',getParts:()=>parts,getCore:()=>WFCadCore,getName:()=>'خزانتي'});
  });
  const trace=page.locator('[data-wardrobe-photo-rays]'),cancel=page.locator('[data-wardrobe-photo-cancel]'),status=page.getByRole('status');
  await trace.click();await cancel.click();await status.filter({hasText:'أُلغي'}).waitFor();
  let count=0;page.on('download',()=>count++);
  const artifact=process.env.CAD_STUDIO_CAPTURE_DIR;
  async function grab(btn,name,label){
    const clock=Date.now();
    const file=await saveFromPreview(page,btn);
    assert.equal(file.suggestedFilename(),'خزانتي-'+name+'.png');
    const bytes=fs.readFileSync(await file.path());
    t.diagnostic(label+' '+(Date.now()-clock)+' ms, '+bytes.length+' bytes');
    const ray=name==='studio-ray';assert.equal(bytes.readUInt32BE(16),ray?960:1440);assert.equal(bytes.readUInt32BE(20),ray?800:1200);
    if(artifact){fs.mkdirSync(artifact,{recursive:true});fs.writeFileSync(path.join(artifact,label+'.png'),bytes);}
    return page.evaluate(async b64=>{
      const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=96;canvas.height=80;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,96,80);return Array.from(ctx.getImageData(0,0,96,80).data);
    },bytes.toString('base64'));
  }
  const first=await grab(trace,'studio-ray','Bedroom-studio-ray-oak');
  await page.evaluate(()=>setDesign(false,'matte-graphite'));
  const second=await grab(trace,'studio-ray','Bedroom-studio-ray-graphite');
  await page.evaluate(()=>setDesign(true,'matte-graphite'));
  const third=await grab(trace,'studio-ray','Bedroom-studio-ray-open');
  const fast=await grab(page.locator('[data-wardrobe-photo]'),'studio','Bedroom-studio-fast-open');
  await page.evaluate(()=>setDesign(false,'matte-graphite',true));
  const silver=await grab(trace,'studio-ray','Bedroom-studio-ray-mirror');
  const difference=(a,b)=>a.filter((_,i)=>i%4===0&&Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>40).length;
  assert.ok(difference(first,second)>600,'changing the door finish must change the photographed product');
  assert.ok(difference(second,third)>400,'actually open first compartment leaves must change its visible geometry');
  assert.ok(difference(third,fast)>600,'ray export must use separately computed illumination');
  assert.ok(difference(second,silver)>300,'a reflective leaf must appear distinct on the same closed design');
  await trace.click();
  await status.filter({hasText:'%'}).waitFor({timeout:15000});await cancel.click();
  await status.filter({hasText:'أُلغي'}).waitFor();
  assert.equal(count,5);assert.equal(await trace.isEnabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
});
