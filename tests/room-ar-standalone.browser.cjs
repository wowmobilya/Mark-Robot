"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const { handoff,readHandoff } = require("../mark-designer/web/room-ar.js");

const project = path.resolve(__dirname, "..");
const origin = "https://room-preview.test";
const viewerPath = "/mark-designer/web/";
const model = {parts: [{
  plane: "xy", origin: [345, -120, 250], finish: "oak",
  outline: [[0, 0], [2200, 0], [2200, 850], [0, 850]], thickness: 720
}]};
const modelUrl = handoff(model, origin + viewerPath);

function serveRoomFiles(page, host = origin, directory = project) {
  return page.route(host + "/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    const file = path.resolve(directory, "." + pathname);
    if (!file.startsWith(directory + path.sep) || !existsSync(file)) {
      return route.fulfill({status:404,body:""});
    }
    return route.fulfill({path:file,...(/\.(?:js|mjs)$/.test(file)?{contentType:'text/javascript'}:{})});
  });
}

test('old room links open their actual model in the shared studio with camera fallback',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await serveRoomFiles(page);
  await page.goto(modelUrl);
  const studio=page.frameLocator('#ar-orbit');
  await studio.locator('#tools').waitFor();
  assert.equal(await studio.locator('#filename').innerText(),'Mark-Room.glb');
  const dims=await studio.locator('model-viewer').evaluate(el=>el.getDimensions());
  for(const [axis,value] of Object.entries({x:2.2,y:.72,z:.85}))assert.ok(Math.abs(dims[axis]-value)<.0001);
  assert.equal(await studio.locator('#launch').isVisible(),true);
  if(await studio.locator('#launch').isDisabled())assert.ok(await studio.locator('#ar-hint').innerText());
  assert.equal(await page.locator('[href*=com\\.google\\.ar\\.core]').count(),0);
});

test("standalone room shows design measurements and keeps theme independent of model size", async t => {
  const engine = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
  const executablePath = engine === chromium ? process.env.CHROMIUM_PATH : undefined;
  const browser = await engine.launch({executablePath});
  t.after(() => browser.close());
  for (const width of [360, 834, 1440]) {
    await t.test(width + "px", async () => {
      const page = await browser.newPage({viewport: {width, height: 900}, hasTouch: width < 1000, reducedMotion: "reduce"});
      try {
        page.setDefaultTimeout(15000);
        await serveRoomFiles(page);
        await page.goto(modelUrl);
        const ready = page.frameLocator("#ar-orbit").locator("#tools:not([hidden])");
        await ready.waitFor();
        await page.reload();
        await ready.waitFor();
        const activate = locator => width < 1000 ? locator.tap() : locator.click();
        const sharePanel = page.locator("#room-share-panel");
        const summary = sharePanel.locator("summary");
        await activate(summary);
        assert.equal(await sharePanel.evaluate(panel => panel.open), true);
        const basic=new URL(await page.locator("#room-share-link").inputValue());
        assert.equal(basic.hash,new URL(modelUrl).hash);
        assert.equal(basic.searchParams.get("guest"),"1");
        await activate(page.locator("#room-show-qr"));
        await page.locator("#room-qr svg").waitFor();
        await activate(summary);
        assert.equal(await sharePanel.evaluate(panel => panel.open), false);
        const metrics = page.locator("#ar-measurements");
        const digits = text => text.replace(/[\u0660-\u0669]/g, char => String(char.charCodeAt(0) - 1632));
        const dimensions = digits(await metrics.innerText()).match(/[0-9]+/g);
        assert.deepEqual(dimensions, ["220", "85", "72"]);
        assert.equal(await page.locator('#scene-picker,#room-photo-choice,#room-position').count(),0);
        const expand = page.locator("#room-expand");
        await expand.click();
        assert.equal(await expand.getAttribute("aria-pressed"), "true");
        assert.ok(await page.locator("#ar-orbit").evaluate(canvas => canvas.clientHeight >= innerHeight - 2));
        await expand.click();
        assert.equal(await expand.getAttribute("aria-pressed"), "false");
        const downloadEvent=page.waitForEvent("download");
        await page.locator("#room-export").click();
        const download=await downloadEvent;
        assert.equal(download.suggestedFilename(),"mark-cad-preview.png");
        const image=require("node:fs").readFileSync(await download.path());
        assert.equal(image.readUInt32BE(16),1920);
        assert.equal(image.readUInt32BE(20),1080);
        assert.equal(await page.locator("#ar-theme").count(),0);
        await page.locator("#room-dimensions").click();
        assert.deepEqual(digits(await page.locator("#room-dimensions-value").innerText()).match(/[0-9]+/g),dimensions);
        await page.locator("#room-part-choice").selectOption("0");
        assert.deepEqual(digits(await page.locator("#room-part-size").innerText()).match(/[0-9]+/g),["2200","850","720"]);
        await page.locator("#room-dimensions-dialog button").click();
        await page.locator("#room-share-shortcut").click();
        await page.locator("#room-qr svg").waitFor();
        await page.locator("#room-view-angle").selectOption("top");
        const slider=page.getByRole("slider",{name:"تفكيك القطع"});
        await slider.fill("37");
        await page.locator("#room-share-view").check();
        await page.locator('[data-share-option="dimensions"]').check();
        await page.locator('[data-share-option="explode"]').check();
        const selectedLink=await page.locator("#room-share-link").inputValue();
        assert.equal(new URL(selectedLink).searchParams.get("explodePct"),"37");
        assert.equal(new URL(selectedLink).searchParams.has("photo"),false);
        assert.equal(new URL(selectedLink).searchParams.get("view"),"top");
        await page.goto(selectedLink.replace("#model=","&photo=7&scene=linen#model="));
        assert.equal(await page.locator("#room-photo-credit").count(),0);
        await page.frameLocator('#ar-orbit').locator('#tools').waitFor();
        assert.equal(await slider.inputValue(),"37");
        await slider.press("End");
        assert.equal(await slider.inputValue(),"100");
        await page.getByRole("button",{name:"إعادة التجميع"}).click();
        assert.equal(await slider.inputValue(),"0");
        const legacy=new URL(selectedLink);
        legacy.searchParams.delete("explodePct");legacy.searchParams.set("explode","1");
        await page.goto(legacy.href);
        await page.frameLocator('#ar-orbit').locator('#tools').waitFor();
        assert.equal(await slider.inputValue(),"100");
        assert.ok(await page.locator("#room-dimensions").isVisible());
        assert.equal(await page.locator("#room-share-shortcut").isVisible(),false);
        assert.equal(await page.locator("#room-export").isVisible(),false);
        assert.equal(await page.locator("#room-photo-choice").isVisible(),false);
        await page.locator("#ar-orbit").press("ArrowRight");
        assert.deepEqual(digits(await metrics.innerText()).match(/[0-9]+/g), dimensions);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        const partsOnly=new URL(modelUrl);
        partsOnly.searchParams.set("guest","1");partsOnly.searchParams.set("show","parts");
        await page.goto(partsOnly.href);
        assert.equal(await page.locator(".room-controls").isVisible(),false);
        assert.equal(await page.locator(".room-layout").evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(" ").length),1);
        await page.locator("#room-dimensions").click();
        assert.equal(await page.locator("#room-dimensions-value").isVisible(),false);
        await page.locator("#room-part-choice").selectOption("0");
        assert.ok(await page.locator("#room-part-size").isVisible());
      } finally {
        await page.close();
      }
    });
  }
});
test('restricted customer links share only permitted controls with the studio',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await serveRoomFiles(page);
  for(const show of ['parts','ar,dimensions,export']){
    const url=new URL(modelUrl);url.searchParams.set('guest','1');url.searchParams.set('show',show);
    await page.goto(url.href);
    const frame=page.locator('#ar-orbit'),studio=page.frameLocator('#ar-orbit');
    await studio.locator('#tools').waitFor();
    assert.equal(await studio.locator('#launch').isVisible(),show.split(',').includes('ar'));
    assert.equal(await studio.locator('#photo').isVisible(),show.includes('export'));
    assert.equal(await studio.locator('#record').isVisible(),false);
    assert.equal(await studio.locator('#pick-file').isVisible(),false);
    if(show==='parts')assert.match(await frame.getAttribute('allow'),/camera 'none'/);
  }
});

test('local workshop share opens the same geometry on a remotely reachable guest viewer',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>browser.close());
  const page=await browser.newPage();
  const workshopOrigin='http://127.0.0.1:8768';
  await serveRoomFiles(page,workshopOrigin,path.join(project,'mark-designer','web'));
  const local=handoff(model,workshopOrigin+'/');
  await page.goto(local);
  const shared=new URL(await page.locator('#room-share-link').inputValue());
  assert.equal(shared.origin,'https://markrobot.wowfurniture.com.tr');
  assert.equal(shared.hash,new URL(local).hash);assert.equal(shared.searchParams.get('guest'),'1');
});

test('exploding the same assembly renders distinct intermediate geometry and reassembles exactly',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await serveRoomFiles(page);
  const second={...model.parts[0],origin:[1200,240,1300],finish:'walnut'};
  await page.goto(handoff({parts:[...model.parts,second]},origin+viewerPath));
  const slider=page.getByRole('slider',{name:'تفكيك القطع'});
  const frame=page.frameLocator('#ar-orbit');
  await frame.locator('#tools').waitFor();
  const oldFile=()=>frame.locator('model-viewer').evaluate(el=>el.src);
  const data=()=>frame.locator('model-viewer').evaluate(async el=>{
    const glb=await (await fetch(el.src)).arrayBuffer();
    const n=new DataView(glb).getUint32(12,true);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,n))).accessors.filter(a=>a.min).map(a=>a.min);
  });
  const waitChanged=async before=>page.waitForFunction(src=>{
    const v=document.querySelector('#ar-orbit')?.contentDocument?.querySelector('model-viewer');
    return v?.loaded&&v.src!==src;
  },before);
  const original=await data();
  let before=await oldFile();await slider.fill('35');await waitChanged(before);const middle=await data();
  before=await oldFile();await slider.fill('100');await waitChanged(before);const full=await data();
  assert.notDeepEqual(original,middle);assert.notDeepEqual(middle,full);
  before=await oldFile();await page.locator('#room-reassemble').click();await waitChanged(before);
  assert.deepEqual(await data(),original);
});

test('the showroom switches between five life-size layouts of the same set',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await serveRoomFiles(page);
  await page.goto(origin+viewerPath+'room-ar.html?salon=facing');
  const selector=page.locator('#room-salon-layout');
  await selector.waitFor();
  assert.equal(await selector.locator('option').count(),5);
  const models=[];
  for(const choice of ['facing','line','cornerLeft','cornerRight','horseshoe']){
    if(choice!=='facing'){
      await selector.selectOption(choice);
      await page.waitForFunction(id=>location.search==='?salon='+id&&!!history.state?.markRoomModel,choice);
    }
    const hash=await page.evaluate(()=>history.state.markRoomModel);
    models.push(readHandoff(hash));
  }
  assert.equal(new Set(models.map(m=>JSON.stringify(m.parts.map(p=>p.origin)))).size,5);
  for(const model of models.slice(1)){
    assert.deepEqual(model.parts.map(p=>[p.outline,p.thickness]),models[0].parts.map(p=>[p.outline,p.thickness]));
  }
});

test('salon composition, extras and room fit use the selected design and respect guest visibility',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await serveRoomFiles(page);
  await page.goto(origin+viewerPath+'room-ar.html?salon=facing&set=221');
  await page.locator('#room-salon-set').waitFor();
  assert.equal(await page.locator('#room-salon-set').inputValue(),'221');
  const count=await page.evaluate(()=>document.getElementById('room-part-choice').length);
  await page.locator('#room-accessories summary').click();
  for(const box of await page.locator('#room-accessories input').all())await box.check();
  await page.locator('#room-accessories-form button').click();
  await page.waitForFunction(n=>document.getElementById('room-part-choice').length>n,count);
  assert.equal(await page.evaluate(()=>new URLSearchParams(location.search).getAll('piece').length),5);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(modelUrl);
  await page.locator('#room-fit-check summary').click();
  await page.locator('#room-fit-fields [name=width]').fill('١٠٠');
  await page.locator('#room-fit-fields [name=depth]').fill('٢٥٠');
  await page.locator('#room-fit-fields button').click();
  assert.match(await page.locator('#room-fit-answer').innerText(),/ربع دورة/);
  await page.locator('#room-fit-fields [name=depth]').fill('٥٠');
  assert.equal(await page.locator('#room-fit-answer').innerText(),'');
  await page.locator('#room-fit-fields button').click();
  assert.match(await page.locator('#room-fit-answer').innerText(),/يتجاوز/);
  const guest=new URL(modelUrl);guest.search='?guest=1&show=ar';
  await page.goto(guest.href);
  assert.equal(await page.locator('#room-fit-check').isVisible(),false);
});
test('wardrobe room handoff renders slope and return at full scale and requests floor AR only on tap',async t=>{
  const {wardrobeRoomLink}=await import('../modules/cad/bedroom-room-ar.mjs');
  const {shapeStarts}=await import('../modules/cad/bedroom-shape-starts.mjs');
  const engine = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(()=>browser.close());
  for(const id of ['attic-low-left','expand-core']){
    const spec=shapeStarts.find(s=>s.id===id).create();
    spec.exteriorFinish='turkish-walnut';
    if(spec.returnWing)spec.bays[0].leafMaterials=['smoked-glass'];
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    try{
      await serveRoomFiles(page);
      await page.addInitScript(supportsWebXR=>{
        window.xrCalls = [];
        window.cameraCalls = [];
        window.inputTrace = [];
        for (const type of ['pointerdown','pointerup','click']) {
          window.addEventListener(type,event=>{
            if (window.inputTrace.length === 12) window.inputTrace.shift();
            window.inputTrace.push({type, target:event.target.id || event.target.tagName, trusted:event.isTrusted});
          },true);
        }
        function gesture() { return navigator.userActivation?.isActive ?? window.event?.isTrusted ?? false; }
        const getUserMedia = async options => {
          window.cameraCalls.push({audio:options.audio,face:options.video?.facingMode?.ideal,gesture:gesture()});
          throw new DOMException('Simulated user refusal','NotAllowedError');
        };
        // Install the device interface on the test navigator. Some ports have no
        // mediaDevices, while others expose a native host object.
        Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia}});
        if (supportsWebXR) window.XRSession = class {requestHitTestSource(){}};
        Object.defineProperty(navigator,'xr',{configurable:true,value:Object.assign(new EventTarget(),{
          isSessionSupported:async mode=>supportsWebXR && mode==='immersive-ar',
          requestSession:async(mode,options)=>{
            window.xrCalls.push({mode,hit:options.optionalFeatures.includes('hit-test'),gesture:gesture()});
            throw new DOMException('Simulated runtime refusal','NotSupportedError');
          }
        })});
      }, engine === chromium);
      await page.goto(wardrobeRoomLink(spec,origin+'/'));
      const frame=page.frameLocator('#ar-orbit'),viewer=frame.locator('model-viewer');
      await frame.locator('#tools:not([hidden])').waitFor();
      assert.equal(await frame.locator('#filename').innerText(),'Mark-Wardrobe.glb');
      const model=await viewer.evaluate(async el=>{
        const buffer=await (await fetch(el.src)).arrayBuffer();
        const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,new DataView(buffer).getUint32(12,true))));
        return {dims:el.getDimensions(),center:el.getBoundingBoxCenter(),textures:gltf.images.length,materials:gltf.materials.map(m=>m.name),placement:el.arPlacement,scale:el.arScale};
      });
      assert.ok(model.textures>=3);
      assert.ok(model.materials.includes('turkish-walnut')||model.materials.includes('plywood'));
      assert.ok(Math.abs(model.dims.y-spec.height/1000)<.003);
      assert.ok(Math.abs(model.center.y-model.dims.y/2)<.001,'wardrobe rests on y=0');
      if(spec.returnWing){
        assert.ok(model.dims.z>1.5);
        assert.ok(model.materials.includes('Smoked door glazing'));
      }else{
        assert.ok(Math.abs(model.dims.x-1.6)<.02);
        assert.ok(Math.abs(model.dims.z-.6)<.02);
      }
      assert.equal(model.placement,'floor');assert.equal(model.scale,'fixed');
      assert.equal(await frame.locator('#placement-options').isVisible(),false);
      assert.deepEqual(await viewer.evaluate(()=>[window.xrCalls,window.cameraCalls]),[[],[]]);
      const launch = frame.locator('#launch');
      const fallback = frame.locator('#camera-fallback');
      if (engine === chromium) {
        await fallback.waitFor();
        await launch.tap();
        await page.waitForFunction(()=>document.querySelector('#ar-orbit').contentWindow.xrCalls.length===1);
        assert.deepEqual(await viewer.evaluate(()=>window.xrCalls),[{mode:'immersive-ar',hit:true,gesture:true}]);
        assert.deepEqual(await viewer.evaluate(()=>window.cameraCalls),[]);
        // The independent camera action may still be visible during the native rejection.
        if (await fallback.isVisible()) await fallback.tap();
        else await launch.tap();
      } else {
        // With no native AR session, the same action requests a camera preview directly.
        assert.equal(await fallback.isVisible(),false);
        await launch.evaluate(button=>button.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
        await launch.tap();
        assert.deepEqual(await viewer.evaluate(()=>window.xrCalls),[]);
      }
      try {
        await page.waitForFunction(()=>document.querySelector('#ar-orbit').contentWindow.cameraCalls.length>0,undefined,{timeout:5000});
      } catch (cause) {
        const diagnostics = await viewer.evaluate(el => ({
          events:window.inputTrace, requests:window.cameraCalls, xr:window.xrCalls,
          active:document.activeElement?.id, hint:document.querySelector('#ar-hint')?.textContent,
          launch:document.querySelector('#launch')?.getBoundingClientRect().toJSON(),
          secure:isSecureContext, camera:typeof navigator.mediaDevices?.getUserMedia,
          activation:typeof navigator.userActivation, nativeAR:el.canActivateAR,
          quickLook:document.createElement('a').relList.supports('ar'),viewport:[innerWidth, innerHeight]
        }));
        throw new Error('Camera request after touch: '+JSON.stringify(diagnostics),{cause});
      }
      assert.deepEqual(await viewer.evaluate(()=>window.cameraCalls),[{audio:false,face:'environment',gesture:true}]);
      assert.equal(await viewer.isVisible(),true);
    }finally{await page.close();}
  }
});
