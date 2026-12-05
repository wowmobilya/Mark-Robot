const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const {chromium,webkit}=require('playwright');
test('image and film controls enlarge, close, download or share only permitted selected media',async t=>{
  const root=path.resolve(__dirname,'..');
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
    const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.mp4':'video/mp4','.jpg':'image/jpeg'};
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
  });await new Promise(done=>server.listen(0,'127.0.0.1',done));t.after(()=>{server.closeAllConnections();server.close();});
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:'+server.address().port+'/mark-designer/web/model-preview.html';
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'canShare',{configurable:true,value:undefined});
  });
  await page.goto(url+'?example=sofa&lang=fr');await page.locator('#tools:visible').waitFor();
  if(!await page.locator('#still-open').isVisible()&&await page.locator('[data-studio-tab="media"]').count())await page.locator('[data-studio-tab="media"]').click();
  await page.locator('#still-open').evaluate(b=>b.click());
  await page.locator('#media-save:visible').waitFor();
  assert.equal(await page.locator('#media-save').textContent(),'Enregistrer');
  await page.locator('#zoom-size').click();assert.equal(await page.locator('#zoom-size').getAttribute('aria-pressed'),'true');
  await page.locator('#media-fullscreen').click();assert.equal(await page.locator('#media-fullscreen').getAttribute('aria-pressed'),'true');
  assert(await page.locator('#media-share').isHidden());
  assert(await page.locator('#media-exit-fullscreen').isHidden());
  const fills=await page.locator('.media-presentation').evaluate(el=>{const r=el.getBoundingClientRect();return Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2;});
  assert(fills);
  await page.locator('#zoom .image-pan').tap({position:{x:80,y:100}});
  await page.locator('#media-exit-fullscreen').click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#media-share').click()]);
  assert.match(download.suggestedFilename(),/\.jpg$/);assert.ok(fs.statSync(await download.path()).size>1000);
  await page.locator('#close-zoom').click();
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files[0] instanceof File});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.shared=files[0].name;}});
  });
  await page.locator('#media-open-video').evaluate(b=>b.click());
  await page.waitForFunction(()=>document.querySelector('#zoom').open&&!document.querySelector('#media-share').disabled);
  assert.equal(await page.locator('#zoom-title').textContent(),'Vidéo du modèle');assert.ok(await page.locator('#zoom video').isVisible());
  await page.locator('#zoom-size').click();assert.equal(await page.locator('#zoom-size').getAttribute('aria-pressed'),'true');
  // A mobile host may decline native fullscreen. Back should restore the same open video.
  await page.locator('.media-presentation').evaluate(el=>{el.requestFullscreen=async()=>{throw new Error('unsupported');};});
  await page.locator('#media-fullscreen').click();
  assert.equal(await page.locator('#zoom video').evaluate(el=>el.controls),false);
  await page.waitForFunction(()=>Boolean(history.state?.markMediaScreen));
  await page.evaluate(()=>history.back());
  await page.waitForFunction(()=>!document.querySelector('#zoom').classList.contains('media-full-window'));
  assert(await page.locator('#zoom video').isVisible());
  assert.equal(await page.locator('#zoom video').evaluate(el=>el.controls),true);
  await page.locator('#media-share').click();await page.waitForFunction(()=>window.shared?.endsWith('.mp4'));
  await page.locator('#close-zoom').click();
  await page.waitForFunction(()=>!document.querySelector('#zoom video').hasAttribute('src'));
  await page.goto(url+'?source=cad&mode=room&guest=1&show=');
  await page.evaluate(()=>{const movie=document.querySelector('#movie');movie.src='./examples/studio-sofa.mp4';movie.hidden=false;document.querySelector('#media').hidden=false;});
  assert.ok(await page.locator('#media-open-video').isHidden());assert.ok(await page.locator('#media-save').isHidden());
  assert.deepEqual(errors,[]);
});
