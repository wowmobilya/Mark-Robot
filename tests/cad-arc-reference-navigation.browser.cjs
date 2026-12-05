const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
test('reference preview preserves ARC stage, form value and keyboard focus on return',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('https://arc.test/**',async route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/')return route.fulfill({contentType:'text/html',body:'<button id="open">Open ARC</button><main></main>'});
    if(p.endsWith('/model-preview.html'))return route.fulfill({contentType:'text/html',body:'<title>P01</title>'});
    if(p==='/cad-arc01-project.mjs')return route.fulfill({contentType:'text/javascript',body:'export function editArc01({editorHost}){editorHost.append(document.createElement("input"));}'});
    if(!/^\/(?:cad-[\w-]+\.mjs|workshop-models\/MUATAZ-ARC-01\/data\/[\w-]+\.json)$/.test(p))return route.abort();
    return route.fulfill({path:path.join(__dirname,'..',p),contentType:p.endsWith('.mjs')?'text/javascript':'application/json'});
  });
  await page.goto('https://arc.test/');
  await page.evaluate(async()=>{
    const {openArc01}=await import('/cad-arc01.mjs');
    await openArc01({host:document.querySelector('main'),trigger:document.querySelector('#open'),base:'https://arc.test/workshop-models/MUATAZ-ARC-01/',language:'tr',allowed:()=>true,labels:{view:'Model',close:'Kapat',stages:'Aşamalar'}});
  });
  await page.locator('[data-arc-stage="01_wood_parts"]').click();
  await page.locator('.cad-arc-editor-host input').fill('2350');
  const reference=page.locator('.cad-arc-support details').filter({has:page.locator('a[href*="example=arc01"]')});
  await reference.locator(':scope >summary').click();
  const launch=reference.locator('a[href*="example=arc01"]');await launch.focus();
  await page.keyboard.press('Enter');
  const studio=page.locator('dialog[data-cad-model-studio][open]');await studio.waitFor();
  assert.match(await studio.locator('iframe').getAttribute('src'),/lang=tr/);
  await studio.getByRole('button',{name:'Kapat'}).click();
  await studio.waitFor({state:'detached'});
  assert.equal(page.url(),'https://arc.test/');
  assert.equal(await launch.evaluate(e=>e===document.activeElement),true);
  assert.equal(await page.locator('.cad-arc-editor-host input').inputValue(),'2350');
  assert.equal(await page.locator('[aria-pressed=true][data-arc-stage]').getAttribute('data-arc-stage'),'01_wood_parts');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#open').evaluate(e=>e===document.activeElement),true);
});
