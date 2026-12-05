const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://designer.test',web='/mark-designer/web/';
test('Designer sends its living project to the modern room studio and preserves it when the preview closes',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const source={name:'Bench',parts:[{id:'Seat',plane:'xy',origin:[20,70,480],outline:[[0,0],[1550,0],[1550,620],[0,620]],thickness:100,finish:'upholstery'}]};
  await page.route(origin+'/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname===web+'index.html')return route.fulfill({contentType:'text/html',body:
      '<html lang="ar"><div id="planPane"><div class="orbitbar"><div class="buttons"></div></div></div><script>window.model=()=>('+JSON.stringify(source)+')</script><script src="orbit.js"></script><script src="room-ar.js"></script>'});
    const file=path.resolve(root,'.'+pathname);
    try{await fs.access(file);}catch{return route.fulfill({status:404,body:''});}
    return route.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
  });
  await page.goto(origin+web+'index.html');
  await page.locator('[data-room-start]').tap();
  const dialog=page.locator('dialog[data-cad-model-studio][open]');
  const studio=dialog.frameLocator('iframe');
  await studio.locator('#tools').waitFor();
  assert.equal(await studio.locator('#filename').innerText(),'Mark-Designer.glb');
  const dims=await studio.locator('model-viewer').evaluate(el=>el.getDimensions());
  assert.ok(Math.abs(dims.x-1.55)<.0001&&Math.abs(dims.y-.10)<.0001&&Math.abs(dims.z-.62)<.0001);
  await dialog.locator('button').first().tap();await dialog.waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>model()),source);
});
