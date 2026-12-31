'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const app='https://designer-stages.invalid',root=path.resolve(__dirname,'../..');

test('Designer stages retain the draft and lead to manual export review',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||chromium.executablePath()}:{});
  t.after(()=>browser.close());
  for(const [width,height,lang] of [[1440,900,'en'],[1024,768,'fr'],[320,720,'ar']]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<1100});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      const file=path.resolve(root,'.'+url.pathname);
      if(url.origin!==app||!file.startsWith(root+path.sep))return route.abort();
      try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
    });
    await page.goto(app+'/mark-designer/web/index.html');
    assert.equal(await page.locator('#hardwarePanel #materialEditor').count(),1);
    await page.locator('#studioLanguage').selectOption(lang);
    await page.locator('#planTab').click();
    // Image downloads live behind the more-tools button on narrow screens.
    if(!await page.locator('#savePng').isVisible())await page.locator('#stageMore>summary').click();
    for(const id of ['#savePng','#saveView'])await page.locator(id).waitFor({state:'visible',timeout:3000});
    const controls=await page.locator(':is(.orbitbar .buttons button,#savePng,#saveView):visible').evaluateAll(nodes=>
      nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height};}));
    assert.ok(controls.length>=5);
    for(const [i,a] of controls.entries()){
      assert.ok(a.height>=44 && a.left>=0 && a.right<=width+1,JSON.stringify(a));
      for(const b of controls.slice(i+1))assert.ok(Math.min(a.right,b.right)<=Math.max(a.left,b.left)+1 ||
        Math.min(a.bottom,b.bottom)<=Math.max(a.top,b.top)+1,'view and export controls must not overlap');
    }
    await page.locator('#brief').fill('A walnut desk');
    for(const [panel,target] of [['model','hardware'],['hardware','files']]){
      const button=page.locator('#'+panel+'Panel .studio-step-action');
      const bounds=await button.boundingBox();assert.ok(bounds.height>=44&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
      assert.equal(await button.getAttribute('aria-controls'),target+'Panel');
      await button.click();
      assert.equal(await page.locator('#'+target+'Tool').getAttribute('aria-selected'),'true');
      assert.equal(await page.evaluate(()=>document.activeElement.id),target+'Panel');
    }
    await page.locator('#filesPanel .studio-step-action').click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'review');
    assert.equal(await page.locator('#review').isChecked(),false);
    const download=await page.locator('#export').boundingBox(),save=await page.locator('#learn').boundingBox();
    for(const bounds of [download,save])assert.ok(bounds.height>=44&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
    assert.ok(download.x>=save.x+save.width||save.x>=download.x+download.width||
      download.y>=save.y+save.height||save.y>=download.y+download.height);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.locator('#modelTool').click();
    assert.equal(await page.locator('#brief').inputValue(),'A walnut desk');
    await page.close();
  }
});
