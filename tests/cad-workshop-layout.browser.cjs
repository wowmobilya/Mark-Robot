const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
test('ARC workshop controls fit the scroll pane and remain touch-sized across layouts',async t=>{
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===webkit?{}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});t.after(()=>browser.close());
 const page=await browser.newPage({reducedMotion:'reduce'});
 await page.route('https://cad.invalid/**',async route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/cad-workspace.css"></head><body><main class="wf-cad"><section class="cad-arc01-workspace"><div class="cad-arc-tool-pane"></div></section></main></body></html>'});
  return route.fulfill({contentType:name.endsWith('css')?'text/css':'text/javascript',body:await fs.readFile(path.join(root,name))});
 });
 for(const [width,lang] of [[320,'ar'],[390,'ru'],[768,'tr'],[1280,'en']]){
  await page.setViewportSize({width,height:800});await page.goto('https://cad.invalid/');
  const metrics=await page.evaluate(async lang=>{
   document.documentElement.dir=lang==='ar'?'rtl':'ltr';
   const {workshopTools}=await import('/modules/cad/sofa-workshop-tools.mjs');
   const {shopRecords}=await import('/modules/cad/sofa-shop-records.mjs');
   const pane=document.querySelector('.cad-arc-tool-pane');const tools=workshopTools(lang),records=shopRecords(lang,{},()=>{});
   pane.append(tools,records);tools.open=records.open=true;
   const inputs=[...pane.querySelectorAll('select,input,textarea,summary')];
   return {width:pane.clientWidth,content:pane.scrollWidth,smallest:Math.min(...inputs.map(i=>i.getBoundingClientRect().height))};
  },lang);
  const menus=page.locator('.cad-seating-production select'),field=page.locator('.cad-seating-production input').first();
  await menus.nth(1).selectOption({index:2});await field.fill('755');
  await menus.first().selectOption({index:1});await menus.first().selectOption({index:0});
  assert.equal(await menus.nth(1).evaluate(n=>n.selectedIndex),2);
  assert.equal(await field.inputValue(),'755');
  assert.ok(metrics.content<=metrics.width+1,JSON.stringify({width,...metrics}));
  assert.ok(metrics.smallest>=44,JSON.stringify({width,...metrics}));
 }
});
