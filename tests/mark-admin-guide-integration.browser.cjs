'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang] of [[chromium,360,'ar'],[webkit,320,'tr'],[chromium,1024,'en']]){
  test('Private Mark guide is read only, closes cleanly and respects language '+lang,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:740},serviceWorkers:'block',hasTouch:true,isMobile:width<600,
      colorScheme:lang==='ar'?'dark':'light',reducedMotion:lang==='tr'?'reduce':'no-preference'});
    const turns=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4500);
    await start(page,lang,async(b,r)=>{
      if(b.action!=='platform.guide.ask')return false;
      turns.push(b);await r.fulfill({json:{ok:true,answer:'Test answer '+turns.length}});return true;
    });
    const entry=page.locator('.ms-home-ask');
    await entry.tap();await page.locator('.mg-entry').tap();
    const guide=page.locator('.mg-window[open]'),ask=guide.locator('input.mg-input');
    await ask.waitFor();assert.equal(await page.locator('dialog[open]').count(),1);
    await ask.fill('مين صمم مارك روبوت؟');await ask.press('Enter');
    await guide.locator('.mg-answer').first().waitFor();
    if(lang==='ar')assert.match(await guide.locator('.mg-answer').first().innerText(),/معتز بالله حاج شعبان/);
    assert.equal(turns.length,0);
    await ask.fill('What are the steps to make an update without losing unsaved edits to a company?');await ask.press('Enter');
    await guide.locator('.mg-answer').nth(1).waitFor();
    assert.equal(await guide.locator('.mg-answer').nth(1).innerText(),'Test answer 1');
    assert.deepEqual(Object.keys(turns[0]).sort(),['action','history','lang','question','requestId']);
    assert.equal(turns[0].lang,lang);assert.equal(turns[0].history.length,1);
    for(const c of companies)assert(!JSON.stringify(turns[0]).includes(c.id));
    assert(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.MARK_GUIDE_SHOTS)await page.screenshot({path:process.env.MARK_GUIDE_SHOTS+'/guide-'+lang+'.png'});
    await guide.locator('.ms-close').tap();await guide.waitFor({state:'detached'});
    await page.evaluate(()=>location.hash='#ask-mark');
    await page.locator('.mg-window[open] input.mg-input').waitFor();
    assert.equal(await guide.locator('.mg-row').count(),0);assert.equal(turns.length,1);
    await page.keyboard.press('Escape'); await guide.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  });
}
