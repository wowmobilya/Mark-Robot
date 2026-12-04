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
    return route.fulfill({path:file});
  });
}

test('room viewer offers a supported AR session or an actionable device message',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const quickLook of [false,true]){
    const page=await browser.newPage();
    await page.addInitScript(supported=>{
      Object.defineProperty(navigator,'xr',{value:{isSessionSupported:async()=>false},configurable:true});
      const supports=DOMTokenList.prototype.supports;
      DOMTokenList.prototype.supports=function(token){return token==='ar'?supported:supports.call(this,token);};
      document.addEventListener('click',event=>{
        const link=event.target.closest('a[rel=ar]');
        if(link){window.lastQuickLook=link.href;event.preventDefault();}
      });
    },quickLook);
    await serveRoomFiles(page);
    const themeResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/mark-night.css");
    await page.goto(modelUrl);
    const theme = await themeResponse;
    assert.equal(theme.status(), 200);
    assert.match(theme.headers()["content-type"], /^text\/css\b/);
    const button=page.locator('#ar-launcher [data-room-start]');
    if(quickLook){
      assert.deepEqual(await button.evaluate(link=>[...link.children].map(node=>node.tagName)),['IMG']);
      assert.ok(await button.getAttribute('aria-label'));
      await button.click();assert.match(await page.evaluate(()=>window.lastQuickLook),/^blob:.*#allowsContentScaling=0$/);
    }else{
      await page.getByRole('status').filter({hasText:'AR Quick Look'}).waitFor();
      assert.equal(await button.isDisabled(),true);
      assert.equal(await page.locator('#ar-orbit').isVisible(),true);
    }
    assert.equal(await page.locator('video,[data-room-camera],#room-photo-choice').count(),0);await page.close();
  }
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
        page.setDefaultTimeout(4000);
        await serveRoomFiles(page);
        await page.goto(modelUrl);
        await page.reload();
        await page.locator("#room-share-panel summary").click();
        const basic=new URL(await page.locator("#room-share-link").inputValue());
        assert.equal(basic.hash,new URL(modelUrl).hash);
        assert.equal(basic.searchParams.get("guest"),"1");
        await page.locator("#room-show-qr").click();
        await page.locator("#room-qr svg").waitFor();
        await page.locator("#room-share-panel summary").click();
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
        assert.equal(await slider.inputValue(),"37");
        await slider.press("End");
        assert.equal(await slider.inputValue(),"100");
        await page.getByRole("button",{name:"إعادة التجميع"}).click();
        assert.equal(await slider.inputValue(),"0");
        const legacy=new URL(selectedLink);
        legacy.searchParams.delete("explodePct");legacy.searchParams.set("explode","1");
        await page.goto(legacy.href);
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
test('Android room viewer offers AR service recovery and detects installed support on return',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({userAgent:'Mozilla/5.0 (Linux; Android 15) Chrome/150 Mobile'});
  await page.addInitScript(()=>{
    const supports=DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports=function(token){return token==='ar'?false:supports.call(this,token);};
    Object.defineProperty(navigator,'xr',{value:{isSessionSupported:async()=>Boolean(window.installed)}});
  });
  await serveRoomFiles(page);
  await page.goto(modelUrl);
  const services=page.locator('#ar-launcher a[href*="com.google.ar.core"]'),start=page.locator('[data-room-start]');
  await services.waitFor();assert.equal(await start.isDisabled(),true);
  assert.equal(await services.getAttribute('href'),'https://play.google.com/store/apps/details?id=com.google.ar.core');
  await page.evaluate(()=>{window.installed=true;window.dispatchEvent(new Event('pageshow'));});
  await services.waitFor({state:'hidden'});assert.equal(await start.isEnabled(),true);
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
  // Compare the actual render at one resolution. Scrolling the mobile controls can
  // change the compositor pixel alignment of a page screenshot.
  const frame=async()=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#room-export').click()]);
    return require('node:fs/promises').readFile(await download.path());
  };
  const assembled=await frame();
  await slider.fill('35');const middle=await frame();
  await slider.fill('100');const full=await frame();
  assert.ok(!assembled.equals(middle)&&!middle.equals(full)&&!full.equals(assembled));
  await page.locator('#room-reassemble').click();
  assert.ok((await frame()).equals(assembled));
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
