'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');

test('assembly inspection renders the selected cabinet, disposes its own resources and keeps the original camera',async t=>{
  const safari=process.env.BROWSER_ENGINE==='webkit';
  const browser=safari?await webkit.launch():await chromium.launch({
    ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await ctx.newPage(),root=path.resolve(__dirname,'..');
  await ctx.route('https://cad.invalid/**',route=>{
    const name=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    if(!name)return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><div id="editor" style="position:relative;height:180px"></div><dialog><div id="product" style="position:relative;width:300px;height:300px"></div></dialog><script src="/cad-core.js"></script>'});
    const file=path.resolve(root,name);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  const setup=await page.evaluate(async()=>{
    const [{mountFactoryWorkpiece},{buildWardrobe,defaultWardrobe},{mountRealisticWardrobe}]=await Promise.all([
      import('/modules/cad/bedroom-factory-workpiece.mjs'),import('/modules/cad/bedroom-wardrobe.mjs'),import('/modules/cad/bedroom-realistic.mjs?v=591')]);
    const spec={...defaultWardrobe(),width:1340,height:1720,depth:530,
      bays:[{weight:1,shelves:4,doors:0,drawers:0,rail:false}],exteriorFinish:'matte-graphite'};
    window.parts=buildWardrobe(spec);
    window.studio=mountRealisticWardrobe(editor,WFCadCore);
    await studio.update(parts);
    const live=editor.querySelector('model-viewer');live.cameraOrbit='34deg 68deg 3m';await live.updateComplete;live.jumpCameraToGoal();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    window.angle=live.getCameraOrbit().theta;window.studioUrl=live.src;
    window.releases=[];const release=URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL=url=>{window.releases.push(url);release(url);};
    window.openProduct=()=>mountFactoryWorkpiece({document,host:product,core:WFCadCore,parts,lang:'ar'});
    document.querySelector('dialog').showModal();
    const canceled=openProduct();canceled.destroy();await canceled.ready;
    return {ready:live.dataset.state,unused:product.childElementCount};
  });
  assert.deepEqual(setup,{ready:'ready',unused:0});
  const evidence=await page.evaluate(async()=>{
    window.preview=openProduct();await preview.ready;
    const v=product.querySelector('model-viewer');
    const bytes=await fetch(v.src).then(r=>r.arrayBuffer()),view=new DataView(bytes);
    const model=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))));
    const dim=v.getDimensions();
    window.productUrl=v.src;
    return {different:v.src!==window.studioUrl,room:v.dataset.room,count:parts.length,
      names:model.meshes.slice(0,parts.length).map(m=>m.name),expected:parts.map(p=>p.name),width:dim.x,height:dim.y,renderer:v.dataset.meshBuild};
  });
  assert.equal(evidence.different,true);assert.equal(evidence.room,'false');
  assert.deepEqual(evidence.names,evidence.expected);
  assert.ok(Math.abs(evidence.width-1.34)<0.003&&Math.abs(evidence.height-1.72)<0.003);
  await page.evaluate(()=>document.querySelector('dialog').close());
  await page.waitForFunction(()=>!document.querySelector('[data-factory-workpiece-viewport]'));
  const cleanup=await page.evaluate(async()=>{
    const live=editor.querySelector('model-viewer');
    const ownGone=window.releases.includes(window.productUrl)&&!window.releases.includes(window.studioUrl);
    const saved=await fetch(window.studioUrl).then(r=>r.ok);
    const drift=Math.abs(live.getCameraOrbit().theta-window.angle);studio.destroy();
    return {ownGone,saved,drift};
  });
  assert.equal(cleanup.saved,true);assert.equal(cleanup.ownGone,true);assert.ok(cleanup.drift<0.00001,JSON.stringify(cleanup));
  t.diagnostic(evidence.count+' modeled parts; '+evidence.width.toFixed(3)+' × '+evidence.height.toFixed(3)+' m, '+evidence.renderer);
});
