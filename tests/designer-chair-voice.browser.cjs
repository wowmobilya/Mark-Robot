'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const web=path.resolve(__dirname,'../mark-designer/web');

test('a spoken armchair brief builds the editable frame only after the chosen stop action',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:412,height:840}});
  const origin='https://mark-chair.test';
  await page.route(origin+'/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
    const file=path.resolve(web,name);
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  await page.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.speech=this;this.onstart();}
      stop(){this.onend();}
    };
  });
  await page.goto(origin);
  await page.locator('#studioLanguage').selectOption('fr');
  await page.locator('#modelTool').click();
  await page.locator('#voiceBuildPreview').check();
  await page.locator('#dictate').click();
  const speak=(words)=>page.evaluate(text=>{
    const row=[{transcript:text}];row.isFinal=true;
    window.speech.onresult({results:[row]});
  },words);
  await speak('fauteuil largeur 78 cm');
  assert.equal(await page.locator('#family').inputValue(),'table');
  await page.locator('#dictate').click();
  await page.waitForFunction(()=>document.getElementById('family').value==='armchair_frame');
  const spec=await page.evaluate(()=>model());
  assert.equal(spec.parts.length,18);
  assert.deepEqual([spec.parameters.width,spec.parameters.depth,spec.parameters.height],[780,760,830]);
  assert.equal(spec.parts.filter(p=>p.material==='Birch plywood').length,4);
  assert.equal(spec.parts.filter(p=>p.stockType==='straight_timber').length,8);
  assert.match(spec.assembly.join(' '),/contreplaqué/);
  assert.equal(await page.evaluate(()=>speech.lang),'fr-FR');
  await page.locator('#brief').fill('');await page.locator('#dictate').click();
  await speak('fauteuil largeur 1 cm');
  await page.locator('#dictate').click();
  await page.waitForFunction(()=>document.getElementById('briefStatus').textContent.includes('épaisseur'));
  assert.equal(await page.locator('#width').inputValue(),'780');
});
