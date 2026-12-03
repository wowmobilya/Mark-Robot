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
        for(const preset of ["linen","loft","none"]){
          await page.locator("#scene-picker summary").click();
          await page.locator(`[data-room-style="${preset}"]`).click();
          assert.equal(await page.locator("#room-position").isVisible(),preset!=="none");
          if(preset!=="none"){
            await page.locator("#room-x").press("ArrowRight");
            assert.match(await page.locator("#room-size").innerText(),/4.80/);
          }
          assert.deepEqual(digits(await metrics.innerText()).match(/[0-9]+/g),dimensions);
        }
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
        for(const id of ["1","2","3","4","5","6","7"]){
          await page.locator("#room-photo-choice").selectOption(id);
          await page.waitForFunction(id=>{
            const photo=document.getElementById("room-photo");
            return photo.src.endsWith("room-photo-"+id+".jpg")&&photo.complete&&photo.naturalWidth>0;
          },id);
        }
        const before=await page.locator("#ar-orbit").evaluate(canvas=>canvas.style.translate);
        await page.locator("#room-x").press("ArrowRight");
        assert.notEqual(await page.locator("#ar-orbit").evaluate(canvas=>canvas.style.translate),before);
        await page.locator("#room-view-angle").selectOption("top");
        await page.locator("#room-explode").click();
        await page.locator("#room-share-view").check();
        await page.locator('[data-share-option="dimensions"]').check();
        await page.locator('[data-share-option="explode"]').check();
        const selectedLink=await page.locator("#room-share-link").inputValue();
        assert.equal(new URL(selectedLink).searchParams.get("explode"),"1");
        assert.equal(new URL(selectedLink).searchParams.get("photo"),"7");
        assert.equal(new URL(selectedLink).searchParams.get("view"),"top");
        await page.goto(selectedLink);
        assert.ok(await page.locator("#room-photo-credit").isVisible());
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
