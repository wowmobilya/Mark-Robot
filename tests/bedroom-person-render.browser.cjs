'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
test('person is a visible animated skin in the same GPU scene, can freeze, switch side and coexist with hinge motion',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:650,height:540},reducedMotion:'reduce'});
  const root=path.resolve(__dirname,'..'),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><div id="stage" style="position:relative;width:640px;height:520px"></div><script src="cad-core.js"></script>'});
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  const result=await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const {inspectBay}=await import('/modules/cad/bedroom-models.mjs');
    const spec={...defaultWardrobe(),width:750,height:1500,depth:600,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
      bays:[{shelves:0,drawers:0,doors:1,rail:false}]};
    const parts=buildWardrobe(spec),renderer=mountRealisticWardrobe(stage,WFCadCore);
    const options={enabled:true,playing:false,side:'left',height:1750};
    await renderer.setPerson(options);await renderer.update(parts);
    const viewer=stage.querySelector('model-viewer[data-state=ready]'),frame=()=>new Promise(r=>requestAnimationFrame(r));
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    async function front(v){
      v.cameraOrbit='180deg 90deg auto';v.cameraTarget='auto auto auto';v.jumpCameraToGoal();await frame();await frame();
    }
    function humanRegion(v){
      const points=[];
      for(let y=24;y<500;y+=14)for(let x=12;x<630;x+=14){
        if(v.materialFromPoint(x,y)?.name==='casual-walker.001')points.push([x,y,v.positionAndNormalFromPoint(x,y).position.x]);
      }
      if(points.length<8)throw Error('person not visible');
      return {lo:Math.min(...points.map(p=>p[0]))-12,hi:Math.max(...points.map(p=>p[0]))+12,
        meanX:points.reduce((s,p)=>s+p[2],0)/points.length,count:points.length};
    }
    async function pixels(v,zone){
      const bmp=await createImageBitmap(await v.toBlob()),ctx=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d');
      ctx.drawImage(bmp,0,0);
      const sx=bmp.width/640,lo=Math.max(0,Math.round(zone.lo*sx)),hi=Math.min(bmp.width,Math.round(zone.hi*sx));
      const img=ctx.getImageData(lo,0,hi-lo,bmp.height).data;bmp.close();return img;
    }
    function changed(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n;}
    await front(viewer);await sleep(120);
    const left=humanRegion(viewer),src=viewer.src,still=await pixels(viewer,left);
    await renderer.setPerson({...options,playing:true});await sleep(460);
    const waving=await pixels(viewer,left),movingPixels=changed(still,waving);
    await renderer.update(inspectBay(parts,0,{doors:true}));await sleep(160);
    const together=!viewer.paused&&viewer.dataset.doorMotion==='idle'&&viewer.dataset.personPlaying==='true';
    await renderer.setPerson(options);await sleep(90);
    const stopped=await pixels(viewer,left);await sleep(200);
    const frozenPixels=changed(stopped,await pixels(viewer,left)),same=stage.querySelector('model-viewer[data-state=ready]')===viewer&&src===viewer.src;
    await renderer.setPerson({...options,side:'right'});
    const rightViewer=stage.querySelector('model-viewer[data-state=ready]');await front(rightViewer);const right=humanRegion(rightViewer);
    await renderer.setPerson({...options,enabled:false});
    const hidden=stage.querySelector('model-viewer[data-state=ready]');const absent=hidden.dataset.person==='off'&&!hidden.availableAnimations.includes('mark-person-wave');
    renderer.destroy();return {movingPixels,frozenPixels,same,together,left,right,absent};
  });
  assert.ok(result.movingPixels>40,JSON.stringify(result));assert.ok(result.frozenPixels<10,JSON.stringify(result));
  assert.ok(result.same&&result.together&&result.absent,JSON.stringify(result));
  assert.ok(result.left.meanX>.375&&result.right.meanX<-.375,JSON.stringify(result));assert.deepEqual(errors,[]);
  t.diagnostic(JSON.stringify(result));
});
