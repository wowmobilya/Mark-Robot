'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const web=path.resolve(__dirname,'../mark-designer/web');
async function studio(t,width,height){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,reducedMotion:'reduce'});
  page.setDefaultTimeout(6500);
  await page.route('https://template-studio.test/**',async route=>{
    const file=path.resolve(web,'.'+(new URL(route.request().url()).pathname));
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://template-studio.test/index.html');
  await page.locator('#studioLanguage').selectOption('en');
  return page;
}
async function closed(page){
  await page.waitForFunction(()=>!document.querySelector('#furnitureTemplates').open&&!history.state?.designerTemplates);
}
test('every furniture family opens as the parametric model shown by its template',async t=>{
  const page=await studio(t,1440,900);
  const open=page.getByRole('button',{name:'Furniture templates',exact:true});
  await open.click();const list=await page.locator('[data-template-family]').evaluateAll(els=>els.map(el=>el.dataset.templateFamily));
  assert.deepEqual([...list].sort(),await page.evaluate(()=>Object.keys(families).filter(id=>id!=='photo_panel').sort()));
  assert.equal(list.length,13);
  const silhouettes=await page.locator('[data-template-family]').evaluateAll(cards=>cards.map(card=>
    Array.from(card.querySelectorAll('polygon'),p=>p.getAttribute('points')).join('|')));
  assert.equal(new Set(silhouettes).size,list.length);
  for(const id of list){
    if(!(await page.locator('#furnitureTemplates').isVisible()))await open.click();
    await page.locator('[data-template-family="'+id+'"]').click();
    const expected=await page.locator('.template-drawing polygon').evaluateAll(p=>p.map(el=>el.getAttribute('points')));
    assert.ok(expected.length>=10);
    await page.locator('#templateApply').click();await closed(page);
    const actual=await page.evaluate(()=>{
      const current=model();const xml=new DOMParser().parseFromString(DesignerOfflineTools.svg(current),'image/svg+xml');
      return {family:current.parameters.family,overrides:customParts!==null,steps:current.assembly,
        polygons:Array.from(xml.querySelectorAll('polygon'),el=>el.getAttribute('points'))};
    });
    assert.equal(actual.family,id);assert.equal(actual.overrides,false);assert.deepEqual(actual.polygons,expected);
    assert.ok(actual.steps.length>0);assert.doesNotMatch(actual.steps.join(' '),/[\u0600-\u06ff]/);
  }
});
test('a prior project including its photo and brief can be restored, and a failed switch preserves the draft',async t=>{
  const page=await studio(t,1024,768);
  await page.locator('#file').setInputFiles(path.join(web,'examples/collection-room-trio.jpg'));
  await page.locator('#drawUploadedPart').waitFor({state:'attached'});
  await page.locator('#name').fill('Customer project');await page.locator('#brief').fill('Do not lose these notes');
  await page.locator('#openFurnitureTemplates').click();await page.locator('#templateCategory').selectOption('seating');
  assert.equal(await page.locator('[data-template-family]').count(),2);
  await page.locator('#templateSearch').fill('couch');
  assert.equal(await page.locator('[data-template-family]').count(),1);
  await page.locator('#templateSearch').press('Enter');await page.locator('#templateApply').click();await closed(page);
  await page.locator('#width').fill('2150');
  await page.locator('#openFurnitureTemplates').click();await page.locator('#templateRestore').click();await closed(page);
  assert.equal(await page.locator('#name').inputValue(),'Customer project');
  assert.equal(await page.locator('#brief').inputValue(),'Do not lose these notes');
  assert.equal(await page.locator('#filename').textContent(),'collection-room-trio.jpg');
  assert.ok(await page.locator('#photo').evaluate(el=>el.naturalWidth>0));
  await page.locator('#openFurnitureTemplates').click();await page.locator('#templateRestore').click();await closed(page);
  assert.equal(await page.locator('#width').inputValue(),'2150');
  const before=await page.locator('#family').inputValue();await page.locator('#name').fill('');
  await page.locator('#openFurnitureTemplates').click();await page.locator('[data-template-family="bed"]').click();
  await page.locator('#templateApply').click();await page.getByRole('status').filter({hasText:'Could not switch designs'}).waitFor();
  assert.equal(await page.locator('#family').inputValue(),before);assert.equal(await page.locator('#name').inputValue(),'');
});
test('compact catalog supports all five languages, real filtering, back and forward without disturbing the model',async t=>{
  const page=await studio(t,360,740);
  const previous=await page.locator('#parts').inputValue();
  for(const [lang,label,q,expected] of [
    ['en','Furniture templates','wardrobe','wardrobe'],['tr','Mobilya şablonları','koltuk','sofa_frame'],
    ['fr','Gabarits de mobilier','fauteuil','armchair_frame'],['ru','Шаблоны мебели','кровать','bed'],
    ['ar','قوالب الأثاث','طاولة جانبية','side_table']]){
    await page.locator('#studioLanguage').selectOption(lang);await page.getByRole('button',{name:label,exact:true}).click();
    assert.equal(await page.locator('#furnitureTemplates').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    await page.locator('#templateSearch').fill('zzzzzzz');assert.equal(await page.locator('[data-template-family]').count(),0);
    await page.locator('#templateSearch').fill(q);
    await page.locator('[data-template-family="'+expected+'"]').click();await page.locator('#templateDetail').waitFor();
    assert.equal(await page.locator('.template-drawing svg').count(),1);
    await page.evaluate(()=>history.back());await page.locator('#templateResults').waitFor();
    await page.evaluate(()=>history.forward());await page.locator('#templateDetail').waitFor();
    await page.locator('#templateList').click();await page.locator('#templateResults').waitFor();
    await page.locator('#templateClose').click();await closed(page);
    assert.equal(await page.locator('#parts').inputValue(),previous);
  }
});

test('a phone can size a sofa from its live preview and open outline tools directly',async t=>{
  const page=await studio(t,360,740);
  await page.getByRole('button',{name:'Furniture templates',exact:true}).click();
  await page.locator('#templateCategory').selectOption('seating');
  await page.locator('[data-template-family="sofa_frame"]').click();
  const width=page.locator('#template-width'),apply=page.locator('#templateApply');
  const polygons=()=>page.locator('.template-drawing polygon').evaluateAll(els=>els.map(el=>el.getAttribute('points')));
  const original=await polygons();
  await width.fill('125');
  assert.equal(await apply.isDisabled(),true);
  assert.match(await page.locator('#templateDimensionError').textContent(),/Check the dimensions/);
  await width.fill('2300');
  assert.equal(await apply.isEnabled(),true);
  const expected=await polygons();
  assert.notDeepEqual(expected,original);
  await apply.click();await closed(page);
  assert.equal(await page.locator('#width').inputValue(),'2300');
  assert.deepEqual(await page.evaluate(()=>Array.from(new DOMParser()
    .parseFromString(DesignerOfflineTools.svg(model()),'image/svg+xml')
    .querySelectorAll('polygon'),p=>p.getAttribute('points'))),expected);
  await page.locator('#stageMore>summary').click();
  const trace=page.getByRole('button',{name:'Trace outline',exact:true});
  await trace.click();
  assert.equal(await page.locator('#stageTrace').getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('#stageMorePanel').isVisible(),false);
  assert.equal(await page.locator('#tracePart').isVisible(),true);
  assert.equal(await page.locator('#traceStart').evaluate(el=>el.getBoundingClientRect().height>=44),true);
});
