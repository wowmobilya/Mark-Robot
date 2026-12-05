const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

test('photographed upholstery edits the selected cover and travels into the furnished room',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});t.after(()=>browser.close());
  const server=http.createServer((req,res)=>{
    const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
    const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
    res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const url='http://127.0.0.1:'+server.address().port+'/mark-designer/web/model-preview.html';
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const assets=[];page.on('request',r=>{if(r.url().includes('/fabric-library/'))assets.push(r.url());});
  await page.goto(url+'?example=arc01');await page.locator('#tools:visible').waitFor();
  assert.equal(assets.length,0);
  const panel=page.locator('#model-fabrics');await panel.locator(':scope > summary').click();
  await panel.locator('[data-fabric]').first().waitFor({timeout:5000});
  assert.equal(await panel.locator('[data-fabric]').count(),13);
  assert.equal(await panel.locator('[data-fabric-material] option').evaluateAll(o=>o.some(v=>/walnut|beech/.test(v.textContent))),false);
  const cloth=await panel.locator('[data-fabric-material] option').evaluateAll(opts=>opts.find(v=>v.textContent==='ivory_fabric').value);
  await panel.locator('[data-fabric-material]').selectOption(cloth);
  await panel.locator('[data-fabric-area] option[value="n12:outer"]').waitFor({state:'attached'});
  await panel.locator('[data-fabric-area]').selectOption('n12:outer');
  assert.equal(await panel.locator('[data-fabric=ribbed_corduroy]').count(),0);
  await panel.locator('[data-fabric=curly_teddy_natural]').tap();
  await panel.locator('[data-fabric-supplier]').selectOption('soleil-a17189-1');
  await panel.locator('[data-fabric-dye]').check();await panel.locator('[data-fabric-color]').fill('#758d77');
  assert.ok(assets.every(u=>u.endsWith('-swatch.jpg')));
  await panel.locator('[data-apply-fabric]').click();
  await page.locator('#model-colors a[download]:not([hidden])').waitFor({state:'attached',timeout:35000});
  const editable=await page.locator('#model-colors a').evaluate(async el=>{
    const b=await (await fetch(el.href)).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,new DataView(b).getUint32(12,true))));
  });
  const cover=editable.materials.find(m=>m.extras?.markFabricRegion==='n12:outer');
  assert.equal(cover.extras.markSupplierColor,'soleil-a17189-1');
  assert.equal(cover.extras.markUpholstery,'curly_teddy_natural');assert.equal(cover.extras.markDye,'#758d77');
  assert.ok(cover.normalTexture&&cover.occlusionTexture&&cover.pbrMetallicRoughness.baseColorTexture);
  const source=fs.readFileSync(path.join(root,'workshop-models/MUATAZ-ARC-01/preview/muataz-arc-01.glb'));
  const original=JSON.parse(source.subarray(20,20+source.readUInt32LE(12)));
  assert.deepEqual(editable.materials.slice(0,original.materials.length),original.materials);
  assert.equal(assets.filter(u=>!u.endsWith('-swatch.jpg')).length,3);
  await page.locator('#scene-options > summary').click();await page.locator('#showroom').selectOption('gallery');
  await page.waitForFunction(()=>document.querySelector('#showroom-stage model-viewer')?.loaded);
  const retained=await page.locator('#showroom-stage model-viewer').evaluate(async view=>{
    const b=await(await fetch(view.src)).arrayBuffer();
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,new DataView(b).getUint32(12,true))));
    const mat=doc.materials.find(m=>m.extras?.markFabricRegion==='n12:outer');
    return !!(mat?.pbrMetallicRoughness.baseColorTexture&&mat?.normalTexture);
  });assert.equal(retained,true);
  await page.goto(url+'?source=cad&mode=room&guest=1');assert.equal(await page.locator('#model-fabrics').count(),0);
});
