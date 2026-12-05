const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

test('owners capture their actual room camera, download its PNG and film, and discard media when switching rooms',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});t.after(()=>browser.close());
  const server=http.createServer((req,res)=>{
    const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
    const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp'};
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const url='http://127.0.0.1:'+server.address().port+'/mark-designer/web/model-preview.html';
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.goto(url+'?example=sofa');await page.locator('#tools:visible').waitFor();
  await page.locator('#scene-options summary').click();
  await page.selectOption('#showroom','gallery');
  const snap=page.locator('#showroom-snapshot'),stage=page.locator('#showroom-stage model-viewer'),film=page.locator('#showroom-film');
  const preview=page.locator('#showroom-capture-preview'),download=page.locator('#showroom-save-capture');
  await snap.waitFor({timeout:45000});
  await stage.evaluate(v=>{v.cameraOrbit='9deg 72deg 4m';v.jumpCameraToGoal();});
  await snap.click();const still=preview.locator('img');await still.waitFor();
  const first=await still.evaluate(async img=>{await img.decode();return [img.src,img.naturalWidth,img.naturalHeight];});
  assert.ok(first[1]>100&&first[2]>100);
  const [png]=await Promise.all([page.waitForEvent('download'),download.click()]);
  assert.equal(png.suggestedFilename(),'Mark-gallery.png');
  const bytes=fs.readFileSync(await png.path());assert.ok(bytes.length>5000);assert.equal(bytes.subarray(1,4).toString(),'PNG');
  await stage.evaluate(v=>{v.cameraOrbit='40deg 64deg 5m';v.jumpCameraToGoal();});
  await snap.click();await page.waitForFunction(old=>document.querySelector('#showroom-capture-preview img')?.src&&document.querySelector('#showroom-capture-preview img').src!==old,first[0]);
  const [other]=await Promise.all([page.waitForEvent('download'),download.click()]);assert.notDeepEqual(fs.readFileSync(await other.path()),bytes);
  await page.locator('#showroom-photo').click();assert.ok(await snap.isHidden());assert.ok(await download.isHidden());
  await page.locator('#showroom-photo').click();
  const recordingAvailable=await film.isVisible();
  t.diagnostic('Phone viewport 390x844; showroom video capture '+(recordingAvailable?'available':'unavailable')+' in '+engine.name());
  if(engine===chromium)assert.ok(recordingAvailable);
  if(recordingAvailable){
    await film.click();const movie=preview.locator('video');await movie.waitFor({timeout:45000});
    const info=await movie.evaluate(async v=>{if(!v.videoWidth)await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject;});return [v.videoWidth,(await (await fetch(v.src)).blob()).size];});
    assert.ok(info[0]>100&&info[1]>5000);
    const [media]=await Promise.all([page.waitForEvent('download'),download.click()]);
    assert.match(media.suggestedFilename(),/^Mark-gallery\.(webm|mp4)$/);
  }
  await page.locator('#showroom-next').click();assert.ok(await download.isHidden());
  await snap.waitFor({timeout:45000});await page.locator('#showroom-close').click();assert.ok(await preview.isHidden());
  await page.goto(url+'?example=sofa&guest=1');await page.locator('#tools:visible').waitFor();
  assert.equal(await snap.count(),0);assert.equal(await film.count(),0);
});
