'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

test('mobile Designer builds a typed seating brief, preserves notes and accepts keyboard edits', async t => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:375,height:720},hasTouch:true});
  const root = path.resolve(__dirname,'../mark-designer/web');
  await page.route('https://mark-brief.test/**',async route => {
    const relative = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    const file = path.resolve(root,relative);
    if (!file.startsWith(root+path.sep)) return route.abort();
    try { await route.fulfill({path:file}); } catch { await route.fulfill({status:404,body:''}); }
  });
  await page.goto('https://mark-brief.test');
  await page.locator('#studioLanguage').selectOption('en');
  await page.locator('#modelTool').click();
  await page.locator('#brief').fill('Walnut');
  const toggle = page.locator('.designer-brief-guide > summary');
  await toggle.click();
  await page.locator('#briefPiece').selectOption('sofa_frame');
  await page.locator('#briefSize-width').fill('210');
  await page.locator('#briefSize-width').press('Enter');
  assert.equal(await page.locator('#brief').inputValue(),'Walnut\nSofa · Width 210 cm');
  assert.equal(await page.locator('#brief').evaluate(e=>e===document.activeElement),true);
  await toggle.click();
  await page.locator('#briefSize-width').fill('215');
  await page.locator('#briefSize-width').press('Enter');
  assert.equal(await page.locator('#brief').inputValue(),'Walnut\nSofa · Width 215 cm');
  await page.locator('#applyBrief').click();
  await page.waitForFunction(()=>document.getElementById('family').value==='sofa_frame');
  const spec = await page.evaluate(()=>model());
  assert.equal(spec.parameters.width,2150);
  assert.ok(spec.parts.length>1);
  await page.locator('#width').fill('2200');
  await page.locator('#width').dispatchEvent('change');
  assert.equal(await page.evaluate(()=>model().parameters.width),2200);
  await page.locator('#studioLanguage').selectOption('ar');
  await toggle.click();
  assert.equal(await page.locator('#briefPiece optgroup').first().getAttribute('label'),'كنب');
  assert.equal(await page.locator('#briefPiece option[value=armchair_frame]').textContent(),'برجير');
  await page.locator('#brief').fill('طاولة جانبية');
  await page.locator('#briefPiece').selectOption('sofa_frame');
  await page.locator('.designer-brief-guide button').click();
  assert.equal(await page.locator('#brief').inputValue(),'طاولة جانبية');
  assert.ok((await page.locator('.designer-brief-guide [role=status]').textContent()).length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
});

test('typed joint words reach the joint field, template proposals and the drilling plan', async t => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1280,height:900}}), errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const root = path.resolve(__dirname,'../mark-designer/web');
  await page.route('https://mark-joint.test/**',async route => {
    const file = path.resolve(root,new URL(route.request().url()).pathname.slice(1) || 'index.html');
    if (!file.startsWith(root+path.sep)) return route.abort();
    try { await route.fulfill({path:file}); } catch { await route.fulfill({status:404,body:''}); }
  });
  await page.goto('https://mark-joint.test');
  await page.locator('#modelTool').click();
  const apply = async (language,text) => {
    await page.locator('#studioLanguage').selectOption(language);
    await page.evaluate(()=>{document.getElementById('joint').value='unspecified';});
    await page.locator('#brief').fill(text);
    await page.locator('#applyBrief').click();
    await page.waitForFunction(()=>!/جار|…/.test(document.getElementById('briefStatus').textContent)&&document.getElementById('applyBrief').textContent!=='');
    await page.waitForTimeout(150);
    return page.evaluate(()=>({joint:document.getElementById('joint').value,width:document.getElementById('width').valueAsNumber,status:document.getElementById('briefStatus').textContent}));
  };
  for (const [language,text,joint] of [
    ['ar','خزانة عرض متر وعشرين مع لبوس M6','insert_m6'],['tr','Dolap 120 cm genişliğinde M6 dübel','insert_m6'],
    ['en','cabinet 120 cm wide with 45 degree joints','miter45'],['fr','table largeur 120 cm assemblage à 45 degrés','miter45'],
    ['ru','шкаф ширина 120 см резьбовая втулка M6','insert_m6']
  ]) {
    const got = await apply(language,text);
    assert.deepEqual([got.joint,got.width],[joint,1200],text);
    if (joint==='insert_m6') {
      const shown = await page.evaluate(()=>MarkJoineryEngine.plan(model(),{system:document.getElementById('joint').value}).hardware.map(h=>h.sku));
      assert.ok(shown.includes('108401')&&shown.includes('10800211'));
    }
  }
  const unclear = await apply('tr','masa genişlik 120 cm minifiks ve 45 derece birleşim');
  assert.equal(unclear.joint,'unspecified');
  assert.match(unclear.status,/Birden fazla birleştirme yazdınız/);
  const kept = await page.evaluate(()=>{
    const brief=text=>DesignerOfflineTools.brief(DesignerLanguage.normalize(text));
    return ['masa M6 dübel','طاولة وصلة ٤٥ درجة','طاولة مينيفكس'].map(text=>MarkDesignerVariants.build('table',0,brief(text),null)).map(v=>(v.spec||v).parameters.joint);
  });
  assert.deepEqual(kept,['insert_m6','miter45','minifix']);
  assert.deepEqual(errors,[]);
});
