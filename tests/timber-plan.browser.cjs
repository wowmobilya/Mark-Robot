'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('Files timber plan follows edited stock and actual piece size in the running designer',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  await page.route('https://timber.test/**',async route=>{
    const file=path.resolve(root,'.'+new URL(route.request().url()).pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://timber.test/mark-designer/web/index.html');await page.locator('#studioLanguage').selectOption('en');
  await page.locator('#family').selectOption('armchair_frame');
  await page.locator('#material').evaluate(node=>node.closest('details').open=true);
  await page.locator('#material').fill('Oak');
  await page.locator('#filesTool').click();const plan=page.locator('#timberPlan');await plan.locator('summary').click();
  await plan.getByText(/Armrest-L · 600.4/).waitFor();
  await plan.getByText(/Ply-gusset-front-L · Sheet stock/).waitFor();
  await page.locator('#review').check();
  await page.locator('#timberStockLength').fill('500');
  await plan.getByText(/Armrest-L · Longer than available stock/).waitFor();
  assert.equal(await page.locator('#review').isChecked(),true);
  await page.locator('#timberStockLength').fill('2400');
  await page.locator('#hardwareTool').click();await page.locator('#pieceId').evaluate(node=>node.closest('details').open=true);
  await page.locator('#pieceId').selectOption('Armrest-L');await page.locator('#pieceD').fill('577');
  await page.locator('#pieceApply').click();
  await page.locator('#filesTool').click();await plan.getByRole('button',{name:'Update from current parts'}).click();
  await plan.getByText(/Armrest-L · 577/).waitFor();
  await page.locator('#timberSawKerf').fill('-1');
  await plan.getByText(/Enter a positive stock length/).waitFor();
  await page.locator('#timberSawKerf').fill('3');
  for(const [width,height,lang,title] of [[1024,768,'fr','Débit des barres du fauteuil'],[390,844,'ar','خطة قصّ أعواد هيكل الكرسي']]){
    await page.setViewportSize({width,height});await page.locator('#studioLanguage').selectOption(lang);
    await plan.locator('summary').filter({hasText:title}).waitFor();
    assert.ok(await plan.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
  }
});
