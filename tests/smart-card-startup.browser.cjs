const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const project=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(project,'index.html'),'utf8');
const home=html.slice(html.indexOf('<section class="page active" id="page-dashboard">'),html.indexOf('<div id="wfDashRates">'));

test('first home visit animates Mark, rotates automatically, and requires explicit rotation for reduced motion',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  async function open(prefs,reducedMotion){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion});
    await page.clock.install();
    await page.route('https://smart.test/**',route=>route.fulfill({contentType:'text/html',body:
      '<html lang="en" data-wf-startup="opening"><main>'+home+'</section></main><section id="page-settings"><div class="wf-settings-workspace"><div class="tabs"></div><div class="wf-settings-content"></div></div></section></html>'}));
    await page.goto('https://smart.test/#dashboard');
    await page.evaluate(p=>{
      window.S={settings:{smartCard:p}};window.switchTab=()=>{};window.updateDash=()=>{};
      window.wfWriteBatch=async([op])=>[op.merge({smartCard:S.settings.smartCard},op.value)];
      window.wfHydrateDBValue=async value=>value;
      window.intros=0;
      const original=Element.prototype.animate;
      Element.prototype.animate=function(frames,...args){
        if(this.id==='wfGreetingRobot'&&Array.isArray(frames)&&frames[0]?.translate==='0 6px')window.intros++;
        return original.call(this,frames,...args);
      };
    },prefs);
    for(const file of ['smart-card-settings.js','robot-face.js','greeting-carousel.js'])
      await page.addScriptTag({path:path.join(project,file)});
    assert.equal(await page.evaluate(()=>window.intros),0);
    await page.evaluate(()=>delete document.documentElement.dataset.wfStartup);
    return page;
  }
  const card=page=>page.locator('.wf-greeting-flip');
  const normal=await open(null,'no-preference');
  assert.equal(await card(normal).getAttribute('data-smart-face'),'wfGreetingRobot');
  assert.equal(await normal.evaluate(()=>window.intros),1);
  assert.equal(await normal.locator('.wf-smart-playback').getAttribute('data-autoplay'),'true');
  await normal.clock.runFor(10100);
  assert.notEqual(await card(normal).getAttribute('data-smart-face'),'wfGreetingRobot');
  await normal.close();

  const reduced=await open(null,'reduce'),play=reduced.locator('.wf-smart-playback');
  assert.equal(await play.getAttribute('data-autoplay'),'false');
  await reduced.clock.fastForward(20000);
  assert.equal(await card(reduced).getAttribute('data-smart-face'),'wfGreetingRobot');
  assert.equal(await reduced.evaluate(()=>window.intros),0);
  await play.click();assert.equal(await play.getAttribute('data-autoplay'),'true');
  await reduced.clock.runFor(10100);
  assert.notEqual(await card(reduced).getAttribute('data-smart-face'),'wfGreetingRobot');
  assert.equal(await reduced.evaluate(()=>S.settings.smartCard.autoplayExplicit),true);
  await reduced.close();

  const explicit=await open({initial:'greetingCard',autoplay:false},'no-preference');
  await explicit.clock.fastForward(20000);
  assert.equal(await card(explicit).getAttribute('data-smart-face'),'greetingCard');
  assert.equal(await explicit.locator('.wf-smart-playback').getAttribute('data-autoplay'),'false');
  assert.equal(await explicit.evaluate(()=>window.intros),0);
});
