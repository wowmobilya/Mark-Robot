'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
test('the same mirror face reflects different studio luminance at different viewing angles',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:540,height:440},reducedMotion:'reduce'});
  const root=path.resolve(__dirname,'..'),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><div id="stage" style="position:relative;width:520px;height:420px"></div><script src="cad-core.js"></script>'});
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  const readings=await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const spec={...defaultWardrobe(),width:750,height:1500,depth:600,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
      bays:[{shelves:0,drawers:0,doors:1,rail:false}]};
    const parts=buildWardrobe(spec).map(p=>p.id==='bay-1-door-1'?{...p,finish:'mirror',fabrication:false}:p);
    const environment=new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('studio environment did not load')),10000);
      stage.addEventListener('environment-change',()=>{clearTimeout(timeout);resolve();},{capture:true,once:true});
    });
    const renderer=mountRealisticWardrobe(stage,WFCadCore);await Promise.all([renderer.update(parts),environment]);
    const viewer=stage.querySelector('model-viewer'),frame=()=>new Promise(r=>requestAnimationFrame(r));
    viewer.cameraTarget='0m .75m -.3m';
    const samples=[];
    for(const [theta,phi] of [[135,70],[160,80],[180,90],[200,105],[220,120],[170,135],[190,44],[225,145],[120,135],[250,65],[110,65],[110,120],[250,130],[130,40],[135,70]]){
      viewer.cameraOrbit=theta+'deg '+phi+'deg 3.6m';viewer.jumpCameraToGoal();await frame();await frame();await frame();
      const pixel=viewer.positionAndNormalFromPoint(260,210),material=viewer.materialFromPoint(260,210)?.name;
      const bmp=await createImageBitmap(await viewer.toBlob());
      const ctx=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d');
      ctx.drawImage(bmp,0,0);const rgba=ctx.getImageData(Math.floor(bmp.width/2)-3,Math.floor(bmp.height/2)-3,7,7).data;
      let sum=0;for(let i=0;i<rgba.length;i+=4)sum+=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];bmp.close();
      samples.push({theta,phi,luma:Math.round(sum/49),material,x:pixel.position.x,y:pixel.position.y,z:pixel.position.z});
    }
    renderer.destroy();return samples;
  });
  assert.ok(readings.every(s=>s.material==='mirror'&&Math.abs(s.z+.3)<.004&&Math.abs(s.x)<.004&&Math.abs(s.y-.75)<.004),JSON.stringify(readings));
  assert.ok(Math.abs(readings[0].luma-readings.at(-1).luma)<=2,'return to first camera reproduces the reflection');
  const luma=readings.map(s=>s.luma);assert.ok(Math.max(...luma)-Math.min(...luma)>=20,JSON.stringify(readings));
  assert.deepEqual(errors,[]);t.diagnostic(JSON.stringify(readings.map(({theta,phi,luma})=>({theta,phi,luma}))));
});
