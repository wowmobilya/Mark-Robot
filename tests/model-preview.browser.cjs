"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const root = path.resolve(__dirname, "..");
const http = require("node:http");
const entry = "/mark-designer/web/model-preview.html";
const model = fs.readFileSync(path.join(root,"flutter/smart_studio/assets/console.glb"));

test("local GLB preview opens a chat file, measures it, changes lighting and captures media", async t => {
  const engine = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]} : {});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
  const errors = [], external = [];
  page.on("pageerror", err=>errors.push(err.message));
  // Use a real loopback server: Windows WebKit's media backend requests video
  // ranges outside Playwright's page routing layer.
  const server = http.createServer((req,res)=>{
    const pathname = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    if (pathname === "/chat") {
      res.writeHead(200,{"content-type":"text/html"});
      return res.end('<iframe title="model" style="width:100%;height:740px" src="'+entry+'?source=chat"></iframe><script>addEventListener("message",e=>{if(e.origin===location.origin&&e.source===frames[0]&&e.data.type==="mark-model-preview-ready")window.ready=true})</script>');
    }
    if(pathname==='/arc-download'){
      res.writeHead(200,{'content-type':'text/html'});
      return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/cad-workspace.css"><button id="launch">ARC</button><script type="module">import {openArc01} from "/cad-arc01.mjs"; const trigger=document.querySelector("button"); trigger.onclick=()=>openArc01({host:document.body,trigger,base:new URL("/workshop-models/MUATAZ-ARC-01/",location.href),allowed:()=>true,language:"en",labels:{package:"Download package",close:"Close",stages:"Stages",view:"3D"}});</script>');
    }
    const file = path.resolve(root,"."+pathname);
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) {res.writeHead(404);return res.end();}
    const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".mp4":"video/mp4",".jpg":"image/jpeg",".svg":"image/svg+xml",".glb":"model/gltf-binary"};
    const length=fs.statSync(file).size,headers={"content-type":types[path.extname(file)]||"application/octet-stream","accept-ranges":"bytes"};
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):length-1,length-1);
      if(start>end){res.writeHead(416);return res.end();}
      res.writeHead(206,{...headers,"content-range":`bytes ${start}-${end}/${length}`,"content-length":end-start+1});
      return fs.createReadStream(file,{start,end}).pipe(res);
    }
    res.writeHead(200,{...headers,"content-length":length});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>{server.closeAllConnections();server.close();});
  const host="http://127.0.0.1:"+server.address().port;
  page.on("request", request=>{
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== host) external.push(request.url());
  });
  await page.goto(host+"/chat");
  await page.waitForFunction(()=>window.ready);
  await page.evaluate(bytes=>frames[0].postMessage({type:"mark-model-preview-file",file:new File([new Uint8Array(bytes)],"design.glb")}, location.origin),[...model]);
  const frame = page.frames().find(child=>child.url().includes(entry));
  await frame.waitForFunction(()=>document.querySelector("#filename").textContent==="design.glb",null,{timeout:45000});
  assert.match(await frame.locator("#width").innerText(),/سم/);
  const canShowRoom=await frame.evaluate(()=>Boolean(isSecureContext && (navigator.mediaDevices?.getUserMedia ||
    document.createElement('a').relList.supports('ar')&&document.querySelector('model-viewer').canActivateAR)));
  assert.equal(await frame.locator("#launch").isEnabled(),canShowRoom);
  await frame.locator("#light").selectOption("day");
  assert.equal(await frame.locator("model-viewer").evaluate(v=>v.exposure),1.17);
  await frame.locator("#frame").click();
  await frame.locator("#photo").click();
  await frame.locator("dialog[open] img").waitFor();
  await frame.locator("#zoom-size").click();
  assert.equal(await frame.locator("#zoom-size").getAttribute("aria-pressed"),"true");
  await frame.locator("#close-zoom").click();
  if (await frame.locator("#record").isVisible()) {
    await frame.locator("#record").click();
    await frame.waitForFunction(()=>document.querySelector("#movie").src.startsWith("blob:"),null,{timeout:45000});
    await frame.waitForFunction(()=>{const v=document.querySelector("#movie");return v.videoWidth>0||v.error;});
    const playback=await frame.locator("#movie").evaluate(async video=>{
      const bytes=await fetch(video.src).then(res=>res.blob());
      return {width:video.videoWidth,error:video.error?.message,type:bytes.type,bytes:bytes.size,ready:video.readyState};
    });
    assert.ok(playback.width>0,JSON.stringify(playback));
  }
  const invalid = Buffer.from(model);
  invalid.writeUInt32LE(0);
  await frame.locator("#file").setInputFiles({name:"bad.glb",mimeType:"model/gltf-binary",buffer:invalid});
  await frame.waitForFunction(()=>document.querySelector("#feedback").textContent.includes("بنية الملف"));
  assert.equal(await frame.locator("#filename").innerText(),"design.glb");
  const json = Buffer.from(JSON.stringify({asset:{version:"2.0"},meshes:[{}],buffers:[{uri:"https://untrusted.invalid/file.bin"}]}).padEnd(164," "));
  const header=Buffer.from(model.subarray(0,20));header.writeUInt32LE(20+json.length,8);header.writeUInt32LE(json.length,12);
  await frame.locator("#file").setInputFiles({name:"external.glb",mimeType:"model/gltf-binary",buffer:Buffer.concat([header,json])});
  await frame.waitForFunction(()=>document.querySelector("#feedback").textContent.includes("ضمّن"));
  assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const budgetManifest={asset:{version:"2.0"},meshes:[{}],accessors:[{count:20000000,type:"VEC3",componentType:5126}]};
  let manifest=JSON.stringify(budgetManifest);
  const bounded=Buffer.from(manifest.padEnd(Math.ceil(manifest.length/4)*4," "));
  header.writeUInt32LE(20+bounded.length,8);header.writeUInt32LE(bounded.length,12);
  await frame.locator("#file").setInputFiles({name:"budget.glb",mimeType:"model/gltf-binary",buffer:Buffer.concat([header,bounded])});
  await frame.waitForFunction(()=>document.querySelector("#feedback").textContent.includes("تتجاوز حدود"));
  assert.equal(await frame.locator("#filename").innerText(),"design.glb");
  await page.goto(host+entry+'?example=arc01');
  const logo = page.locator('.studio-brand img');
  assert.equal(await logo.getAttribute('src'), './mark-cad-studio.webp');
  assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),await logo.getAttribute('src'));
  await logo.evaluate(img => img.decode());
  assert.deepEqual(fs.readFileSync(path.join(root,'mark-designer/web/mark-cad-studio.webp')),
    fs.readFileSync(path.join(root,'assets/mark-section/cad.webp')));
  await page.waitForFunction(()=>document.querySelector('#filename').textContent==='wow sofa');
  const arc=page.locator('model-viewer');
  const bounds=await arc.evaluate(v=>{const {x,y,z}=v.getDimensions();return [x,y,z];});
  for(const [index,expected] of [2.7,.78,1.02].entries())assert.ok(Math.abs(bounds[index]-expected)<.002);
  assert.equal(await arc.getAttribute('ar-scale'),'fixed');
  assert.equal(await arc.getAttribute('ar-modes'),'webxr scene-viewer quick-look');
  assert.match(await arc.getAttribute('ios-src'),/muataz-arc-01[.]usdz/);
  assert.equal(await arc.getAttribute('camera-controls'),'');
  assert.equal(await page.locator('#arc-controls').isVisible(),true);
  const catalogRenders=page.locator('#arc-catalog-renders');
  await catalogRenders.locator('#arc-villa-render').click();
  await page.waitForFunction(()=>{const img=document.querySelector('#zoom[open] img');return img?.naturalWidth>=1200&&img.src.endsWith('/showroom-renders/wow-sofa-villa.webp');});
  await page.locator('#zoom-size').click();
  assert.equal(await page.locator('#zoom-size').getAttribute('aria-pressed'),'true');
  const savedVilla=page.waitForEvent('download');
  await page.locator('#media-save').click();
  assert.match((await savedVilla).suggestedFilename(),/\.webp$/);
  await page.locator('#close-zoom').click();
  await catalogRenders.locator('#arc-product-render').click();
  await page.waitForFunction(()=>document.querySelector('#zoom[open] img')?.src.endsWith('/renders/01_hero_front.png'));
  await page.locator('#close-zoom').click();
  async function openSceneOptions(context,selector='#studio-fullscreen'){
    const target=context.locator(selector);
    if(await target.isVisible())return;
    await context.locator('#scene-options > summary').click();
  }
  await openSceneOptions(page);
  const studioFull=page.locator('#studio-fullscreen');
  await studioFull.click();
  await page.waitForFunction(()=>['native','page'].includes(document.documentElement.dataset.studioFullscreen));
  assert.equal(await studioFull.getAttribute('aria-pressed'),'true');
  let cadGuest;
  async function leavePresentation(context, surface='#stage'){
    const exit=context.locator('#studio-exit-fullscreen');
    assert.equal(await exit.isHidden(),true);
    assert.equal(await context.locator('.studio-tool-pane').isHidden(),true);
    assert.equal(await context.locator('main > header').isHidden(),true);
    await context.locator(surface).click({position:{x:20,y:25}});
    if(context===cadGuest)assert.equal(await context.locator('#view-measures').isHidden(),true);
    await exit.click();
    await context.locator('html:not([data-studio-fullscreen])').waitFor();
  }
  await page.locator('#stage').click({position:{x:100,y:75}});
  const tray=page.locator('#view-tools'),partRange=page.locator('#view-explode-range');
  assert.equal(await partRange.isVisible(),true);
  await partRange.fill('55');
  await page.waitForFunction(()=>document.querySelector('#explode-range').value==='55'&&document.querySelector('#explode-value').textContent===document.querySelector('#view-explode output').textContent);
  await partRange.fill('0');
  assert.match(await tray.locator('#view-measures').innerText(),/سم/);
  const preZoom=await arc.evaluate(v=>v.getFieldOfView());
  await tray.locator('[data-view-action="scene-zoom-in"]').click();
  await page.waitForFunction(fov=>document.querySelector('model-viewer').getFieldOfView()<fov,preZoom);
  await tray.locator('[data-view-action="scene-fit"]').click();
  await page.locator('#studio-exit-fullscreen').click();
  await page.locator('html:not([data-studio-fullscreen])').waitFor();
  assert.equal(await studioFull.getAttribute('aria-pressed'),'false');
  await page.locator('#frame').click();
  const menuFull=page.locator('#scene-expand');
  await openSceneOptions(page,'#scene-expand');
  await menuFull.click();
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-studio-fullscreen'));
  await leavePresentation(page);
  const fov=await arc.evaluate(v=>v.getFieldOfView());
  await page.locator('#arc-zoom-in').click();
  await page.waitForFunction(fov=>document.querySelector('model-viewer').getFieldOfView()<fov,fov);
  if(engine===chromium){
    await page.locator('#launch').click();
    const video=page.locator('#room-camera');
    await video.waitFor({state:'visible'});
    assert.ok(await video.evaluate(v=>v.videoWidth>0&&v.srcObject.getVideoTracks().length===1));
    const stream=await video.evaluateHandle(v=>v.srcObject);
    await openSceneOptions(page);
    await studioFull.click();
    assert.ok(await stream.evaluate(s=>s===document.querySelector('#room-camera').srcObject&&s.active));
    await leavePresentation(page);
    assert.ok(await stream.evaluate(s=>s===document.querySelector('#room-camera').srcObject&&s.active));
    await page.locator('#room-move').click();
    await arc.scrollIntoViewIfNeeded();
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    const area=await arc.boundingBox(), x=Math.round(area.x+area.width/2), y=Math.round(area.y+area.height/2);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+65,y:y+12,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(parseFloat(await page.locator('#stage').evaluate(stage=>stage.style.getPropertyValue('--room-x')))>0);
    await page.locator('#room-close').click();
    assert.equal(await video.evaluate(v=>v.srcObject),null);
    assert.ok(await stream.evaluate(s=>s.getTracks().every(track=>track.readyState==='ended')));
    await stream.dispose();
    await cdp.detach();
  }
  await page.goto(host+entry+'?example=arc01&width=2675');
  await page.waitForFunction(()=>document.querySelector('#filename').textContent==='wow sofa · 2675 mm');
  const exact=page.locator('model-viewer');
  assert.match(await exact.evaluate(viewer=>viewer.src),/muataz-arc-01-w2675[.]glb/);
  assert.match(await exact.getAttribute('ios-src'),/muataz-arc-01-w2675[.]usdz/);
  assert.ok(await catalogRenders.isHidden());
  const rendered=await exact.evaluate(v=>v.getDimensions().x);
  assert.ok(Math.abs(rendered-2.675)<.002);
  assert.equal(await exact.getAttribute('ar-scale'),'fixed');
  await page.goto(host+entry+'?example=arc01&width=2675&depth=1040&height=800');
  await page.waitForFunction(()=>document.querySelector('#filename').textContent==='wow sofa · 2675 mm');
  const combined=page.locator('model-viewer');
  const combinedDimensions=await combined.evaluate(v=>{const {x,y,z}=v.getDimensions();return [x,y,z];});
  for(const [index,expected] of [2.675,.8,1.04].entries())assert.ok(Math.abs(combinedDimensions[index]-expected)<.002);
  assert.match(await combined.getAttribute('ios-src'),/w2675-d1040-h800[.]usdz/);
  await page.goto(host+entry+'?example=arc01&width=2601');
  await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('لا توجد معاينة تصنيع'));
  assert.equal(await page.locator('model-viewer').count(),0);
  await page.setViewportSize({width:1100,height:780});
  await page.goto(host+entry+"?example=sofa");
  await page.waitForFunction(()=>document.querySelector("#filename").textContent==="كنبة الاستوديو");
  await page.waitForFunction(()=>document.querySelector("#still").naturalWidth>0);
  await page.waitForFunction(()=>document.querySelector("#movie").videoWidth>0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator("#still-open").click();
  await page.locator("dialog[open]").waitFor();
  await page.locator("#close-zoom").click();
  const estimate=page.locator("[data-production-estimate]");
  await estimate.locator("summary").click();
  const inputs=estimate.locator("input");
  await inputs.nth(0).fill("١٢٫٥");
  await inputs.nth(1).fill("٢");
  await inputs.nth(2).fill("٣٠");
  await inputs.nth(3).fill("۱٫۵");
  await inputs.nth(4).fill("۷");
  await estimate.locator("select").selectOption("USD");
  const total=await estimate.locator("output").innerText();
  const formatted=await page.evaluate(()=>new Intl.NumberFormat('ar',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(80.75));
  assert.ok(total.includes(formatted),total);
  await inputs.nth(2).fill("-5");
  assert.match(await estimate.locator("output").innerText(),/راجع القيم/);
  await page.locator("#file").setInputFiles({name:"replacement.glb",mimeType:"model/gltf-binary",buffer:model});
  await page.waitForFunction(()=>document.querySelector("#filename").textContent==="replacement.glb");
  assert.equal(await page.locator("#media").isHidden(),true);
  assert.equal(await estimate.locator("details").getAttribute("open"),null);
  assert.ok(await inputs.evaluateAll(nodes=>nodes.every(input=>input.value==="")));
  assert.match(await estimate.locator("output").textContent(),/أدخل وقت/);
  await page.setViewportSize({width:390,height:844});
  await page.goto(host+entry+"?example=linen&room=nordic");
  await page.waitForFunction(()=>document.querySelector('#filename').textContent.includes('الكتان'));
  assert.match(await page.locator('#filename').textContent(),/الكتان/);
  assert.equal(await page.locator('#still').evaluate(img=>img.naturalWidth),1920);
  const dimensionsBefore = await page.locator('#width').textContent();
  await page.locator('#showroom-dialog:not([hidden])').waitFor({timeout:10000}).catch(async err=>{throw Error(err.message+' '+JSON.stringify(await page.evaluate(()=>[document.querySelector('#showroom-feedback').textContent,document.querySelector('#showroom').value,document.querySelector('#stage model-viewer')?.loaded]))+' '+errors);});
  for(const key of ['nordic','loft','coastal','gallery','library','japandi','studio']){
    await page.waitForFunction(key => {
      const view=document.querySelector('#showroom-stage model-viewer');
      return document.querySelector('#showroom').value===key && view?.dataset.showroom===key && view.loaded;
    },key);
    const scene=await page.locator('#showroom-stage model-viewer').evaluate(async view=>{
      const bytes=await (await fetch(view.src)).arrayBuffer();
      return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
    });
    assert.ok(scene.nodes.some(n=>n.name==='Mark showroom '+String.fromCharCode(183)+' '+key));
    assert.ok(scene.scenes[scene.scene??0].nodes.length>=2);
    assert.ok(!scene.nodes.some(n=>n.name==='Reading chair'),'room must not add an extra chair');
    if(key==='gallery'){
      assert.equal(await page.locator('dialog[open]').count(),0);
      assert.equal(await page.locator('#showroom-dialog').evaluate(el=>el.tagName),'SECTION');
      assert.equal(await page.locator('#stage').isHidden(),true);
      // Exercise the in-page fullscreen path on a device without the native API.
      await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true}));
      const roomFull=page.locator('#showroom-fullscreen'),fit=page.locator('#showroom-fit');
      await roomFull.click();
      await page.waitForFunction(()=>document.documentElement.dataset.studioFullscreen==='page');
      assert.equal(await roomFull.getAttribute('aria-pressed'),'true');
      const view=page.locator('#showroom-stage model-viewer');
      const original=await view.evaluate(v=>{v.jumpCameraToGoal();return v.getCameraOrbit().theta;});
      await view.evaluate(v=>{v.cameraOrbit='112deg 60deg auto';v.jumpCameraToGoal();});
      assert.ok(Math.abs(await view.evaluate(v=>v.getCameraOrbit().theta)-original)>.1);
      assert.equal(await fit.isHidden(),true);
      await leavePresentation(page,'#showroom-stage');
      await fit.click();
      await page.waitForFunction(theta=>Math.abs(document.querySelector('#showroom-stage model-viewer').getCameraOrbit().theta-theta)<.04,original);
      await page.locator('#showroom-photo').click();
      await page.locator('#showroom-catalog img').evaluate(img=>img.decode());
      assert.ok(await page.locator('#showroom-catalog img').evaluate(img=>img.naturalWidth>=1000));
      assert.equal(await fit.isHidden(),true);
      await roomFull.click();
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-studio-fullscreen'));
      assert.equal(await page.locator('#showroom-catalog').isVisible(),true);
      await roomFull.click();
      await page.goBack();
      await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-studio-fullscreen'));
      assert.equal(await page.locator('#showroom-catalog').isVisible(),true);
      await page.locator('#showroom-close').click();
      await openSceneOptions(page,'#showroom');
      await page.locator('#showroom').selectOption('gallery');
      await page.locator('#showroom-dialog').waitFor({state:'visible'});
    }
    if(key!=='studio')await page.locator('#showroom-next').click();
  }
  await page.locator('#showroom-close').click();
  assert.equal(await page.locator('#width').textContent(),dimensionsBefore);
  await page.locator('#model-colors summary').click();
  await page.locator('#model-colors input').fill('#40715c');
  await page.locator('#model-colors button').click();
  await page.locator('#model-colors a[download]').waitFor({state:'visible',timeout:30000});
  const savedColor=await page.locator('#model-colors a').evaluate(async link=>{
    const bytes=await (await fetch(link.href)).arrayBuffer();
    const length=new DataView(bytes).getUint32(12,true);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length))).materials[0].pbrMetallicRoughness.baseColorFactor;
  });
  assert.ok(savedColor[1]>savedColor[0] && savedColor[2]>savedColor[0],JSON.stringify(savedColor));
  assert.equal(await page.locator('#media').isHidden(),true);
  await page.goto(host+'/arc-download');
  await page.locator('#launch').click();
  await page.locator('[data-arc-stage="01_wood_parts"]').click();
  await page.locator('[data-arc-part]').selectOption('W01');
  await page.locator('[data-arc-part-size=height]').fill('155');
  await page.locator('[data-arc-isolate]').click();
  await page.locator('[data-arc-studio]').click();
  const cadStudio=cadGuest=page.frameLocator('[data-cad-model-studio] iframe');
  await cadStudio.locator('#tools').waitFor({timeout:45000});
  assert.equal(await cadStudio.locator('#filename').innerText(),'ARC-01-W01.glb');
  const isolatedHeight=await cadStudio.locator('model-viewer').evaluate(v=>v.getDimensions().y);
  assert.ok(Math.abs(isolatedHeight-.155)<.00001);
  await page.locator('[data-cad-model-studio] button').first().click();
  await page.evaluate(async()=>{
    const {openCadModelStudio}=await import('/cad-model-studio.mjs');
    const file=new File([await (await fetch('/flutter/smart_studio/assets/console.glb')).blob()],'shop.glb');
    openCadModelStudio({trigger:document.querySelector('[data-arc-studio]'),file,
      url:'/mark-designer/web/model-preview.html?source=cad&mode=room&guest=1&show=',allowed:()=>true,title:'Studio',closeLabel:'Close'});
  });
  await cadStudio.locator('#tools').waitFor({timeout:45000});
  assert.equal(await cadStudio.locator('#filename').innerText(),'shop.glb');
  for(const id of ['launch','camera-fallback','pick-file','width','photo','record','workshop-render','model-colors','sample'])
    assert.equal(await cadStudio.locator('#'+id).isHidden(),true,id);
  await openSceneOptions(cadStudio);
  await cadStudio.locator('#studio-fullscreen').click();
  assert.equal(await cadStudio.locator('#studio-fullscreen').getAttribute('aria-pressed'),'true');
  for(const id of ['launch','width','photo','record','workshop-render','model-colors'])
    assert.equal(await cadStudio.locator('#'+id).isHidden(),true,id+' in fullscreen guest');
  await leavePresentation(cadStudio);
  await openSceneOptions(cadStudio,'#showroom');
  await cadStudio.locator('#showroom').selectOption('gallery');
  await cadStudio.locator('#showroom-stage model-viewer').waitFor();
  await cadStudio.locator('#showroom-fullscreen').click();
  for(const id of ['showroom-photo','showroom-download','showroom-snapshot','showroom-film','showroom-save-capture'])
    assert.equal(await cadStudio.locator('#'+id).isHidden(),true,id+' in fullscreen guest room');
  await leavePresentation(cadStudio,'#showroom-stage');
  await cadStudio.locator('#showroom-close').click();
  assert.equal(await cadStudio.locator('#stage model-viewer').getAttribute('ar'),null);
  assert.equal(await cadStudio.locator('#width').textContent(),'');
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  if(process.env.ARC_FULL_DOWNLOAD==='1'){
    await page.goto(host+'/arc-download');
    await page.locator('#launch').click();
    await page.locator('[data-arc-download]').click();
    const panel=page.locator('.cad-arc01-download[open]');
    const save=panel.getByRole('button',{name:'Save file',exact:true});
    await save.waitFor({timeout:45000});
    assert.equal(await panel.locator('progress').evaluate(bar=>bar.value),95926744);
    const [file]=await Promise.all([page.waitForEvent('download'),save.click()]);
    assert.equal(file.suggestedFilename(),'MUATAZ-ARC-01-complete-package.zip');
    const hash=require('node:crypto').createHash('sha256');
    for await(const bytes of fs.createReadStream(await file.path()))hash.update(bytes);
    assert.equal(hash.digest('hex'),'9f582261a04f80523fe9b5c394911e001c2b86e45d181aec893a8919565ae807');
  }
});
