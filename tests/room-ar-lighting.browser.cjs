const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {handoff}=require('../mark-designer/web/room-ar.js');
const root=path.resolve(__dirname,'..'),origin='https://room-lighting.test';
test('shared room uses the studio lighting controls on the received geometry',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route(origin+'/**',async r=>{
    const file=path.resolve(root,'.'+new URL(r.request().url()).pathname);
    try{await fs.access(file);}catch{return r.fulfill({status:404,body:''});}
    return r.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
  });
  const model={parts:[{id:'Seat',plane:'xy',origin:[0,0,0],outline:[[0,0],[1000,0],[1000,500],[0,500]],thickness:80,finish:'upholstery'}]};
  await page.goto(handoff(model,origin+'/mark-designer/web/index.html'));
  const studio=page.frameLocator('#ar-orbit'),light=studio.locator('#light'),modelView=studio.locator('model-viewer');
  await studio.locator('#tools').waitFor();
  await light.selectOption('day');const day=await modelView.evaluate(v=>[v.exposure,v.getDimensions().x,v.src]);
  await light.selectOption('evening');const evening=await modelView.evaluate(v=>[v.exposure,v.getDimensions().x,v.src]);
  assert.ok(day[0]>evening[0]);assert.deepEqual(day.slice(1),evening.slice(1));
});
