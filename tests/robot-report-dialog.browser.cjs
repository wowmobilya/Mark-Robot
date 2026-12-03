const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test('Daily report modal in '+engine.name(),async()=>{
 const browser=await engine.launch(engine===chromium?{executablePath:chromium.executablePath()}:undefined);
 try{
  for(const width of [320,768,1280]){
   const page=await browser.newPage({viewport:{width,height:700},reducedMotion:width===320?'reduce':'no-preference'});
   await page.setContent('<html lang="ar"><body><main id="mainContent"><section class="page active" id="page-dashboard"><div class="wf-greeting-flip"><button id="launcher">فتح</button></div></section></main></body></html>');
   for(const stylesheet of ['ui-identity.css','workspace-surfaces.css','robot-face.css','robot-report.css']){
    await page.addStyleTag({path:path.resolve(stylesheet)});
   }
   await page.evaluate(()=>{window.WFMarkVoice={accountScope:()=>'example'};});
   await page.addScriptTag({path:path.resolve('robot-report.js')});
   await page.locator('#launcher').focus();
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('wf-robot-report-open',{detail:{scope:'example',locale:'ar',snapshot:{date:'2026-12-03',narration:'تقرير اليوم.',narrationSegments:[{text:'تقرير اليوم.',start:0,end:12}]}}})));
   const dialog=page.getByRole('dialog');
   assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
   const materials=()=>dialog.evaluate(el=>({
    surface:getComputedStyle(el).backgroundColor,
    text:getComputedStyle(el).color,
    action:getComputedStyle(el.querySelector('.wf-report-play')).backgroundColor,
    scheme:getComputedStyle(el).colorScheme
   }));
   const light=await materials();
   assert.equal(light.scheme,'light');
   assert.equal(light.action,'rgb(63, 124, 148)');
   await page.evaluate(()=>{document.documentElement.dataset.theme='dark';});
   await page.waitForFunction(()=>document.body.style.getPropertyValue('--wf-reader-canvas')===''+getComputedStyle(document.querySelector('#mainContent')).getPropertyValue('--canvas').trim());
   const dark=await materials();
   assert.equal(dark.scheme,'dark');
   assert.equal(dark.action,light.action);
   assert.notEqual(dark.surface,light.surface);
   assert.notEqual(dark.text,light.text);
   const rect=await dialog.boundingBox();
   assert.ok(Math.abs(rect.x+rect.width/2-width/2)<2);
   assert.ok(Math.abs(rect.y+rect.height/2-350)<2);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   for(let i=0;i<10;i++)await page.keyboard.press('Tab');
   await page.locator('#launcher').evaluate(el=>el.focus());
   assert.equal(await page.locator('#launcher').evaluate(el=>el===document.activeElement),false);
   await page.keyboard.press('Escape');
   assert.equal(await dialog.count(),0);
   assert.equal(await page.locator('#launcher').evaluate(el=>el===document.activeElement),true);
   await page.close();
  }
 }finally{await browser.close();}
});
