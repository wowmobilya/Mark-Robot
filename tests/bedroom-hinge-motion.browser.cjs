'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

test('native wardrobe hinges change the picked surface, reverse, and reuse the live GPU model',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:550,height:450},reducedMotion:'no-preference'});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  const root=path.resolve(__dirname,'..');
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<div id="host" style="position:relative;width:520px;height:420px"></div><script src="cad-core.js"></script>'});
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const {inspectBay}=await import('/modules/cad/bedroom-models.mjs');
    const spec={...defaultWardrobe(),width:750,height:1500,depth:600,exteriorFinish:'matte-greige',interiorFinish:'matte-ivory',
      bays:[{shelves:0,drawers:0,doors:1,rail:false}]};
    const closed=buildWardrobe(spec),opened=inspectBay(closed,0,{doors:true});
    const renderer=mountRealisticWardrobe(host,WFCadCore);await renderer.update(closed);
    const viewer=host.querySelector('model-viewer');
    viewer.cameraOrbit='180deg 90deg 3.6m';viewer.cameraTarget='0m .75m 0m';viewer.jumpCameraToGoal();
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    window.fixture={viewer,frame,renderer,closed,opened,updates:0,source:viewer.src,
      hit:()=>viewer.positionAndNormalFromPoint(268,218)?.position?.z};
    viewer.addEventListener('append-animation',()=>fixture.updates++);
    await frame();await frame();
  });
  const closed=await page.evaluate(()=>fixture.hit());assert.ok(Number.isFinite(closed));
  const sample=await page.evaluate(async()=>{
    const {viewer,renderer,opened,frame,hit}=fixture;
    await renderer.update(opened);const first=viewer.dataset.doorMotion;
    const positions=[];
    for(let i=0;i<90;i++){
      await frame();positions.push(hit());
      if(viewer.dataset.doorMotion==='idle'&&viewer.paused)break;
    }
    return {first,positions,open:hit(),updates:fixture.updates,same:viewer.src===fixture.source&&viewer===host.querySelector('model-viewer')};
  });
  assert.equal(sample.first,'moving');assert.equal(sample.same,true);assert.ok(sample.updates>=2);
  assert.ok(Math.abs(sample.open-closed)>.25,'opening exposes the back surface');
  assert.ok(sample.positions.some(value=>Number.isFinite(value)&&Math.abs(value-closed)>.003&&Math.abs(value-sample.open)>.003),'raycast observes an intermediate angle');
  const restored=await page.evaluate(async()=>{
    const {renderer,opened,closed,viewer,frame}=fixture;
    await renderer.update(closed);await frame();await renderer.update(opened);await frame();await renderer.update(closed);
    const deadline=performance.now()+5000;
    while(viewer.dataset.doorMotion!=='idle'||!viewer.paused){if(performance.now()>deadline)throw Error('hinge did not settle');await frame();}
    return fixture.hit();
  });
  assert.ok(Math.abs(restored-closed)<.002);
  await page.emulateMedia({reducedMotion:'reduce'});
  const reduced=await page.evaluate(async()=>{
    const {renderer,opened,viewer,frame}=fixture;const initial=fixture.updates;
    await renderer.update(opened);const mode=viewer.dataset.doorMotion;await frame();await frame();await frame();
    return {mode,updates:fixture.updates-initial,open:fixture.hit()};
  });
  assert.equal(reduced.mode,'idle');assert.equal(reduced.updates,1);assert.ok(Math.abs(reduced.open-sample.open)<.002);
  assert.deepEqual(errors,[]);
  t.diagnostic(JSON.stringify({updates:sample.updates,distinctHitDepths:new Set(sample.positions.filter(Number.isFinite).map(z=>z.toFixed(4))).size,closed,opened:sample.open,reducedUpdates:reduced.updates}));
});
