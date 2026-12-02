"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs/promises");
const {chromium,webkit}=require("playwright");
const engine=process.env.BROWSER_ENGINE==="webkit"?webkit:chromium;
const root=path.resolve(__dirname,"../mark-designer/web"),origin="https://room-fit.test";
for(const width of [390,1280])test("room planner uses current model, keeps geometry unchanged and localizes on "+width+"px",async t=>{
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<800,reducedMotion:"reduce",serviceWorkers:"block"});
  page.setDefaultTimeout(10000);
  await page.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    const file=path.resolve(root,"."+ (u.pathname==="/"?"/index.html":u.pathname));
    if(!file.startsWith(root+path.sep)||u.pathname.startsWith("/api/"))return route.fulfill({status:404,body:""});
    try{await fs.access(file);return route.fulfill({path:file});}catch{return route.fulfill({status:404,body:""});}
  });
  await page.goto(origin+"/");
  await page.locator(".studio-ready").waitFor();
  await page.locator("#studioLanguage").selectOption("en");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await page.locator("#designerRoomFit>summary").click();
  const snapshot=()=>page.evaluate(()=>JSON.stringify(model().parts));
  const before=await snapshot(),shape=await page.evaluate(()=>MarkRoomFit.footprint(orbitMesh(model())));
  await page.evaluate(()=>{document.querySelector("#review").checked=true;});
  await page.locator("#roomFitWidth").fill(String(Math.ceil(shape.width+1200)));
  await page.locator("#roomFitDepth").fill(String(Math.ceil(shape.depth+1200)));
  await page.locator("#roomFitCenter").click();
  assert.match(await page.locator("#roomFitStatus").innerText(),/meets the selected clearance/);
  assert.equal(await page.locator("#roomFitPlan").isVisible(),true);
  // Delayed native change on blur must not erase a calculation with unchanged fields.
  await page.locator("#roomFitDepth").evaluate(input=>input.dispatchEvent(new Event("change",{bubbles:true})));
  assert.match(await page.locator("#roomFitStatus").innerText(),/meets the selected clearance/);
  assert.equal(await page.locator("#review").isChecked(),true);
  assert.equal(await page.locator("#roomFitPlan polygon").count(),shape.polygons.length);
  assert.match(await page.locator("#roomFitMargins").innerText(),/Right/);
  assert.equal(await snapshot(),before);
  await page.locator("#roomFitWidth").fill("١٠");
  assert.equal(await page.locator("#roomFitPlan").isVisible(),false);
  // Enter checks the room, never submits the fabrication/export form.
  await page.locator("#roomFitWidth").press("Enter");
  assert.match(await page.locator("#roomFitStatus").innerText(),/extends outside/);
  await page.locator("#roomFitWidth").fill("0x100");
  await page.locator("#roomFitCheck").click();
  assert.match(await page.locator("#roomFitStatus").innerText(),/Cannot calculate/);
  await page.locator("#roomFitWidth").fill(String(Math.ceil(shape.width+1200)));
  await page.locator("#roomFitBest").click();
  assert.match(await page.locator("#roomFitStatus").innerText(),/meets the selected clearance/);
  await page.locator("#studioLanguage").selectOption("ar");
  assert.match(await page.locator("#roomFitMargins").innerText(),/يمين/);
  assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.evaluate(()=>document.dispatchEvent(new Event("designer-model-updated")));
  assert.equal(await page.locator("#roomFitPlan").isVisible(),false);
  assert.equal(await snapshot(),before);
  assert.equal(await page.locator("#review").isChecked(),true);
});
