const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');

test('section filters retain selection and keyboard focus across the touch and desktop layouts',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:700},hasTouch:true,reducedMotion:'reduce'});
  const root=path.resolve(__dirname,'..');
  const source=await fs.readFile(path.join(root,'index.html'),'utf8');
  const products=source.match(/<section class="page" id="page-products">[\s\S]*?<\/section>/)[0];
  await page.setContent('<html lang="ar" dir="rtl"><main id="mainContent" class="main">'+products+'</main></html>');
  await page.evaluate(()=>{
    document.getElementById('page-products').classList.add('active');
    window.S={prTabFilter:'all'};
    window.setPrTab=key=>{S.prTabFilter=key;};
  });
  for(const name of ['ui-identity','business-ui','workspace-surfaces','context-nav']){
    await page.addStyleTag({path:path.join(root,name+'.css')});
  }
  await page.addScriptTag({path:path.join(root,'context-nav.js')});
  const pills=page.locator('#prStatsBar .co-stat-pill');
  const first=pills.first(),next=pills.nth(1);
  assert.equal(await first.getAttribute('aria-pressed'),'true');
  await first.focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await next.evaluate(el=>el===document.activeElement),true);
  assert.equal(await first.getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelectorAll('#prStatsBar [aria-pressed=true]')[0]?.getAttribute('onclick').includes('coffee_table'));
  for(const width of [768,1440,320]){
    await page.setViewportSize({width,height:800});
    await page.waitForFunction(desktop=>!!document.querySelector('#wfContextNav #prStatsBar')===desktop,width>1024);
    assert.equal(await next.evaluate(el=>el===document.activeElement),true);
    assert.equal(await next.getAttribute('aria-pressed'),'true');
    assert.ok(await next.evaluate(el=>el.getBoundingClientRect().height>=44));
  }
  await page.evaluate(()=>document.documentElement.dir='ltr');
  await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');
  assert.equal(await next.evaluate(el=>el===document.activeElement),true);
});
