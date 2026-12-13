'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout,controls}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang] of [[chromium,320,'ar'],[webkit,390,'ar'],[chromium,360,'fr'],
  [chromium,820,'tr'],[webkit,1024,'ru'],[chromium,1344,'en']]){
  test('Pinned home summary keeps its actions and restores account tools '+engine.name()+' '+width+' '+lang,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:width===320?568:850},hasTouch:true,isMobile:width<500,
      colorScheme:width<400?'dark':'light',serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(7000);
    const errors=[],api=controls();
    page.on('pageerror',e=>errors.push(e.message));
    await start(page,lang,api.route);
    await page.evaluate(()=>document.fonts.ready);
    const get=s=>page.locator(s),card=get('.sh-welcome'),nav=get('.platform-account-bar');
    const pause=get('.sh-pause'),action=get('.sh-action');
    const scroll=async y=>{
      await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
    };
    const check=async()=>{
      await layout(page);
      const m=await card.evaluate(c=>{
        const b=c.getBoundingClientRect(),header=document.querySelector('main>header').getBoundingClientRect();
        const missing=[...c.querySelectorAll('button')].filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width>0&&(r.left<b.left-1||r.right>b.right+1||r.top<b.top-1||r.bottom>b.bottom+1||
            r.height<43||r.width<43||!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
        }).map(el=>el.className);
        return {gap:b.top-header.bottom,height:b.height,missing,scroll:window.scrollY};
      });
      assert.ok(m.gap>=-1&&m.gap<=28,JSON.stringify(m));
      assert.deepEqual(m.missing,[],JSON.stringify(m));
      return m;
    };
    await get('.sh-dot[data-slide=all]').tap();
    await scroll(0);
    assert.ok((await card.boundingBox()).y<(await nav.boundingBox()).y);
    const label=await action.textContent(),value=await get('.sh-value').textContent();
    for(const y of [0,48,92,133,166,200,650,100000]){
      await scroll(y);const m=await check();
      if(y>=650)assert.ok(m.height<=66,JSON.stringify(m));
      assert.equal(await get('.sh-value').textContent(),value);
      assert.equal(await action.textContent(),label);
    }
    await pause.tap();await pause.tap();await get('.sh-back-top').tap();
    await page.waitForFunction(()=>window.scrollY<2&&!document.querySelector('.sh-welcome[data-folded]'));
    assert.equal(await card.count(),1);
    await get('.sh-dot[data-slide=support]').tap();await scroll(540);
    await action.tap();await get('#platform-page-support:not([hidden])').waitFor();
    await get('#content>.platform-account-bar').waitFor();
    assert.equal(await card.isVisible(),false);
    await get('.platform-section-link[href="#home"]').tap();await card.waitFor();
    await scroll(0);await check();assert.equal(await nav.count(),1);
    await get('.sh-profile').selectOption('monitor');await get('.sh-home[data-sh-lead]').waitFor();
    await get('.sh-edit').tap();await get('.sh-preset').selectOption('service');
    await get('.sh-customize .ac-primary').tap();await get('#content>.platform-account-bar').waitFor();
    assert.equal(await card.evaluate(c=>getComputedStyle(c).position),'relative');
    await get('.sh-profile').selectOption('daily');await get('.sh-home>.platform-account-bar').waitFor();
    await scroll(510);
    await page.setViewportSize({width:width<500?760:390,height:600});
    await scroll(650);await check();await scroll(0);await check();
    assert.deepEqual(api.writes,[]);assert.deepEqual(errors,[]);
  });
}
