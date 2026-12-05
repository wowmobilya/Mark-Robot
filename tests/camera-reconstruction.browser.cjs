'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://reconstruction.test';
test('Designer camera scan segments four local views, exports GLB, opens the real viewer and invalidates a stale result',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),external=[];
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(['blob:','data:'].includes(url.protocol))return route.continue();
    if(url.origin!==origin){external.push(url.origin);return route.abort();}
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await fs.access(file);return await route.fulfill({path:file,contentType:/\.(?:mjs|js)$/.test(file)?'text/javascript':undefined});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files?.[0] instanceof File});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.sharedModel=files[0].name;}});
  });
  await page.goto(origin+'/mark-designer/web/index.html');
  const scanLink=page.locator('a[href="./camera-reconstruction.html"]').first();await scanLink.waitFor({state:'attached'});
  await page.goto(new URL(await scanLink.getAttribute('href'),page.url()).href);
  const png=async width=>Buffer.from(await page.evaluate(width=>{
    const c=document.createElement('canvas');c.width=160;c.height=120;const g=c.getContext('2d');
    g.fillStyle='#f1efdf';g.fillRect(0,0,160,120);g.fillStyle='#744430';g.fillRect((160-width)/2,40,width,40);
    g.fillRect((160-width)/2+2,80,6,12);g.fillRect((160+width)/2-8,80,6,12);
    return c.toDataURL('image/png').split(',')[1];
  },width),'base64');
  let fallbackAttempts=0;
  await page.route('**/neural-foreground.mjs?*',route=>{fallbackAttempts++;return route.abort();});
  await page.locator('#enhanced').check();
  // Pause the first photo after the input handler starts decoding it. No second selection on resume.
  await page.evaluate(()=>document.addEventListener('change',()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})),{once:true}));
  await page.locator('#image').setInputFiles({name:'front.png',mimeType:'image/png',buffer:await png(96)});
  assert.equal(await page.locator('#result').isVisible(),false);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await page.locator('#result').waitFor({timeout:40000});
  assert.match(await page.locator('#summary').innerText(),/مقياس تقديري/);assert.equal(fallbackAttempts,1);
  assert.equal(await page.locator('#preview').isVisible(),false);
  await page.locator('#share-model').click();
  assert.equal(await page.evaluate(()=>window.sharedModel),'mark-camera-unscaled-preview.glb');
  assert.equal(await page.locator('#download').getAttribute('download'),'mark-camera-unscaled-preview.glb');
  await page.waitForFunction(()=>document.querySelector('#scan-stage model-viewer')?.loaded);
  assert.match(await page.locator('#steps').innerText(),/✓/);
  await page.locator('#width').fill('180');await page.locator('#depth').fill('80');
  await page.evaluate(()=>addEventListener('mark-scan-model-ready',e=>window.scanInfo={method:e.detail.method,views:e.detail.views,dimensions:e.detail.dimensions}));
  const slots=page.locator('#slots button');
  for(const [index,width] of [96,85,48,85].entries()){
    await slots.nth(index).click();
    await page.locator('#image').setInputFiles({name:'angle.png',mimeType:'image/png',buffer:await png(width)});
    await page.waitForFunction(i=>document.querySelectorAll('#slots button')[i].dataset.filled==='true',index);
    await page.locator('#review').click();
    if(index===0){
      await page.locator('#result').waitFor();assert.equal(await page.evaluate(()=>scanInfo.method),'silhouette-extrusion');
    }
  }
  await page.evaluate(()=>{
    // Interrupt the real worker before it can return, then resume it from the four retained angles.
    document.getElementById('build').click();
    for(const type of ['pagehide','pagehide','pageshow','pageshow'])window.dispatchEvent(new PageTransitionEvent(type,{persisted:true}));
  });
  await page.locator('#result').waitFor();
  const info=await page.evaluate(()=>scanInfo);
  assert.equal(info.method,'visual-hull');assert.equal(info.views,4);
  assert(Math.abs(info.dimensions.widthM-1.8)<.08);assert(Math.abs(info.dimensions.depthM-.8)<.07);
  const originalURL=await page.locator('#download').getAttribute('href');
  await page.evaluate(()=>{for(const type of ['pagehide','pageshow'])window.dispatchEvent(new PageTransitionEvent(type,{persisted:true}));});
  assert.equal(await page.locator('#download').getAttribute('href'),originalURL);
  assert.equal(await page.locator('#slots button[data-filled=true]').count(),4);
  assert.equal(await page.locator('#width').inputValue(),'180');assert.equal(await page.locator('#depth').inputValue(),'80');
  assert.equal(await page.locator('#review').innerText(),'حدود الزاوية مؤكّدة ✓');
  const cutout=await page.evaluate(async()=>{const b=await MarkCameraScan.currentCutout();return [b.type,b.size];});
  assert.equal(cutout[0],'image/png');assert(cutout[1]>0);
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  const data=await fs.readFile(await download.path());assert.equal(data.subarray(0,4).toString(),'glTF');
  assert.equal(data.readUInt32LE(8),data.length);
  await page.locator('#preview').click();const frame=page.frameLocator('#viewer iframe');
  await frame.locator('#tools').waitFor({timeout:30000});
  assert.match(await page.locator('#viewer iframe').getAttribute('allow'),/\bcamera\b/);
  assert.equal(await frame.locator('#filename').textContent(),'mark-camera-scan.glb');
  await page.locator('#close').click();await page.locator('#depth').fill('85');
  assert.equal(await page.locator('#result').isVisible(),false);
  assert.equal(await page.locator('#download').getAttribute('href'),null);
  const camera=page.locator('#camera');
  await page.evaluate(()=>Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    getUserMedia:async()=>{throw new DOMException('Denied','NotAllowedError');}
  }}));
  await camera.click();await page.getByText(/إذن الكاميرا مرفوض/).waitFor();
  if(process.env.BROWSER_ENGINE!=='webkit'){
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{
        const c=document.createElement('canvas');c.width=160;c.height=120;
        const g=c.getContext('2d'),draw=()=>{g.fillStyle='#e9e7dc';g.fillRect(0,0,160,120);g.fillStyle='#5c3928';g.fillRect(32,38,96,44);};
        draw();const stream=c.captureStream(10),timer=setInterval(draw,100);
        window.scanTracks=stream.getTracks();window.stopTestTimer=()=>clearInterval(timer);return stream;
      };
    });
    await camera.click(); // A steady stream captures automatically after permission.
    await page.locator('#result').waitFor({timeout:30000});
    assert(await page.evaluate(()=>{stopTestTimer();return scanTracks.every(track=>track.readyState==='ended');}));
    await page.waitForFunction(()=>document.querySelector('#scan-stage model-viewer')?.loaded);
  }
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
  assert.equal(await page.locator('#download').getAttribute('href'),null);
  assert.equal(await page.evaluate(()=>MarkCameraScan.currentCutout()),null);
  assert.deepEqual(external,[]);
});
