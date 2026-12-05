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
  await page.goto(origin+'/mark-designer/web/index.html');
  const scanLink=page.locator('a[href="./camera-reconstruction.html"]').first();await scanLink.waitFor({state:'attached'});
  await page.goto(new URL(await scanLink.getAttribute('href'),page.url()).href);
  const png=async width=>Buffer.from(await page.evaluate(width=>{
    const c=document.createElement('canvas');c.width=160;c.height=120;const g=c.getContext('2d');
    g.fillStyle='#f1efdf';g.fillRect(0,0,160,120);g.fillStyle='#744430';g.fillRect((160-width)/2,40,width,40);
    g.fillRect((160-width)/2+2,80,6,12);g.fillRect((160+width)/2-8,80,6,12);
    return c.toDataURL('image/png').split(',')[1];
  },width),'base64');
  await page.locator('#width').fill('180');await page.locator('#depth').fill('80');
  await page.evaluate(()=>addEventListener('mark-scan-model-ready',e=>window.scanInfo={method:e.detail.method,views:e.detail.views,dimensions:e.detail.dimensions}));
  const slots=page.locator('#slots button');
  for(const [index,width] of [96,85,48,85].entries()){
    await slots.nth(index).click();
    await page.locator('#image').setInputFiles({name:'angle.png',mimeType:'image/png',buffer:await png(width)});
    await page.waitForFunction(i=>document.querySelectorAll('#slots button')[i].dataset.filled==='true',index);
    await page.locator('#review').click();
    if(index===0){
      await page.locator('#build').click();
      await page.locator('#result').waitFor();assert.equal(await page.evaluate(()=>scanInfo.method),'silhouette-extrusion');
    }
  }
  await page.locator('#build').click();await page.locator('#result').waitFor();
  const info=await page.evaluate(()=>scanInfo);
  assert.equal(info.method,'visual-hull');assert.equal(info.views,4);
  assert(Math.abs(info.dimensions.widthM-1.8)<.08);assert(Math.abs(info.dimensions.depthM-.8)<.07);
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
  assert.deepEqual(external,[]);
});
