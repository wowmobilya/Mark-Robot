'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');

test('editable turntable download is bound to the finished model, localized and cleared when scope changes',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:780}});
  await page.route('http://127.0.0.1:8768/**',async route=>{
    const name=new URL(route.request().url()).pathname;
    if(name==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body><div id="filesPanel"></div><script>let spec={name:"Oak side table"};window.model=()=>spec;let lang="en";window.DesignerLanguage={current:()=>lang}</script><script src="/catalog-render.js"></script></body></html>'});
    if(name==='/catalog-render.js')return route.fulfill({path:path.resolve(__dirname,'../web/catalog-render.js')});
    if(name==='/api/catalog-renderer')return route.fulfill({json:{available:true}});
    if(name==='/api/catalog-jobs')return route.fulfill({json:{job:{status:'succeeded',stage:'complete',scene_available:true}}});
    if(name.endsWith('/image'))return route.fulfill({contentType:'image/png',body:Buffer.from([137,80,78,71,13,10,26,10])});
    if(name.endsWith('/scene'))return route.fulfill({contentType:'application/octet-stream',body:'BLENDER fixture'});
    return route.abort();
  });
  await page.goto('http://127.0.0.1:8768/');
  const link=page.locator('#catalogSceneDownload'),render=page.locator('#catalogRender');
  assert.equal(await link.isVisible(),false);await render.click();await link.waitFor();
  await page.evaluate(()=>{lang='ar';document.dispatchEvent(new Event('designer-language-change'));});
  assert.match(await link.innerText(),/دوران/);
  assert.match(await page.locator('#catalogTurntableHelp').innerText(),/4 ثوانٍ/);
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.equal(download.suggestedFilename(),'Oak side table-catalog.blend');
  await page.evaluate(()=>{spec={name:'Changed table'};document.dispatchEvent(new Event('designer-model-updated'));});
  assert.equal(await link.isVisible(),false);await render.click();await link.waitFor();
  await page.evaluate(()=>document.dispatchEvent(new Event('designer-scope-change')));
  assert.equal(await link.isVisible(),false);assert.equal(await link.getAttribute('href'),null);
});
