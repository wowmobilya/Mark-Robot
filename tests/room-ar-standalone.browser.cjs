"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const { handoff } = require("../mark-designer/web/room-ar.js");

const root = path.resolve(__dirname, "../mark-designer/web");
const origin = "https://room-preview.test";
const model = {parts: [{
  plane: "xy", origin: [345, -120, 250], finish: "oak",
  outline: [[0, 0], [2200, 0], [2200, 850], [0, 850]], thickness: 720
}]};
const modelUrl = handoff(model, origin + "/");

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
      const click=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){if(this.rel==='ar')window.lastQuickLook=this.href;else click.call(this);};
    },quickLook);
    await page.route(origin+'/**',route=>route.fulfill({path:path.join(root,path.basename(new URL(route.request().url()).pathname))}));
    await page.goto(modelUrl);
    const button=page.locator('#ar-launcher button');
    if(quickLook){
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
        await page.route(origin + "/**", route => {
          const filename = path.basename(new URL(route.request().url()).pathname);
          return route.fulfill({path: filename === "zxing-browser.min.js" ? path.resolve(root,"../../vendor",filename) : path.join(root, filename.startsWith("room-photo-") ? "examples/"+filename : filename)});
        });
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
        await page.locator("#room-explode").click();
        await page.locator("#room-share-view").check();
        await page.locator('[data-share-option="dimensions"]').check();
        await page.locator('[data-share-option="explode"]').check();
        const selectedLink=await page.locator("#room-share-link").inputValue();
        assert.equal(new URL(selectedLink).searchParams.get("explode"),"1");
        assert.equal(new URL(selectedLink).searchParams.has("photo"),false);
        assert.equal(new URL(selectedLink).searchParams.get("view"),"top");
        await page.goto(selectedLink.replace("#model=","&photo=7&scene=linen#model="));
        assert.equal(await page.locator("#room-photo-credit").count(),0);
        assert.equal(await page.locator("#room-explode").getAttribute("aria-pressed"),"true");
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
