'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang,theme] of [[chromium,320,'ar','dark'],[webkit,390,'ar','light'],[chromium,820,'tr','dark'],[chromium,1050,'ru','light'],[chromium,1440,'fr','dark']]){
  test('Server signal explanations and touch details '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:true,reducedMotion:engine===webkit?'reduce':'no-preference',colorScheme:theme,serviceWorkers:'block'});
    page.setDefaultTimeout(6500);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(theme=>localStorage.setItem('wow.platform.theme',theme),theme);
    let readings=0,failed=false;
    await start(page,lang,async(body,route)=>{
      if(body.action!=='platform.operationsReport')return false;
      readings++;
      await route.fulfill(failed?{status:503,json:{ok:false}}:{json:{ok:true,healthy:false,checkedAt:new Date().toISOString(),
        activeIncidents:1,database:{clientConnections:47,maxConnections:50,bytes:233e6},storage:{bytes:75e6,objectCount:105,unknownSizes:0},
        push:{pending:17,configured:true,overdue:5,failed24h:3},scheduler:{lastRunAt:new Date().toISOString(),failedRuns24h:2}}});
      return true;
    });
    const card=page.locator('.mc-services'),strip=card.locator('.mc-server-values'),detail=card.locator('.mc-signal-focus');
    await card.scrollIntoViewIfNeeded();
    await card.locator('[data-signal=queue][data-alert] dd').getByText('17',{exact:true}).waitFor();
    const signal=key=>strip.locator('[data-signal='+key+'] button');
    assert.equal(await strip.locator('[data-alert]').count(),3);
    assert.equal(await detail.isVisible(),false);
    const sizes=await strip.locator('button').evaluateAll(buttons=>buttons.map(b=>[b.offsetWidth,b.offsetHeight]));
    assert.equal(sizes.length,4);assert(sizes.every(([w,h])=>w>=44&&h>=44),JSON.stringify(sizes));
    await signal('queue').tap();
    assert.equal(await signal('queue').getAttribute('aria-expanded'),'true');
    assert.deepEqual(await detail.locator('bdi').allTextContents().then(v=>v.slice(-2)),['5','3']);
    await signal('incidents').tap();await signal('connections').tap();
    assert.equal(await strip.locator('[aria-expanded=true]').count(),1);
    assert.deepEqual(await detail.locator('bdi').allTextContents(),['50','233 MB','75 MB']);
    await layout(page);assert.equal(readings,1);
    await signal('connections').focus();await page.keyboard.press('Escape');assert.equal(await detail.isVisible(),false);
    await page.keyboard.press('Enter');await detail.locator('button').tap();
    await card.locator('.platform-server-readings[open] .platform-project-resources h5:focus').waitFor();
    if(engine===webkit)assert.equal(await detail.evaluate(e=>getComputedStyle(e).animationName),'none');
    failed=true;await card.locator('.mc-service-actions>button').tap();
    await page.locator('.mc-services[data-state=partial]').waitFor();
    assert.equal(await strip.locator('[data-signal=queue] dd').innerText(),'—');
    assert.equal(await detail.locator('bdi').count(),0);
    assert.equal(await strip.locator('[data-alert]').count(),0);
    assert.equal(await strip.locator('button[aria-expanded=true]').count(),1);
    assert.deepEqual(errors,[]);await layout(page);
  });
}

test('Home refresh has one request per minute, pauses when hidden or disabled, and reports partial results',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage();p.setDefaultTimeout(3500);
  await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+2000));
  await p.route('https://server.test/',route=>route.fulfill({contentType:'text/html',body:'<main><section id="platform-page-home"><section></section></section></main>'}));
  await p.route('https://server.test/health',route=>route.fulfill({json:{ok:true,service:'mark-robot'}}));
  await p.goto('https://server.test/');
  await p.addScriptTag({path:require.resolve('../platform/server-robot.js')});
  await p.evaluate(()=>{
    window.WFAdminControls={};window.requests=0;window.others=0;
    window.monitor=window.WFPlatformServerRobot.mount({
      host:document.querySelector('#platform-page-home section'),language:'en',state:{companies:[]},endpoint:'https://server.test',
      async request(action){
        if(action!=='operationsReport')throw Error(action);
        window.requests++;if(window.fail)throw Error('offline');
        return {healthy:true,checkedAt:new Date().toISOString(),activeIncidents:0,database:{clientConnections:8},push:{pending:1}};
      },
      async onRefreshAll(){window.others++;return false;}
    });
  });
  const count=()=>p.evaluate(()=>window.requests);
  const ready=()=>p.locator('.platform-server-robot[data-state=ready] .platform-server-robot-head > button:enabled').waitFor();
  await ready();assert.equal(await count(),1);
  await p.clock.fastForward(59999);assert.equal(await count(),1);
  await p.clock.fastForward(1);await ready();assert.equal(await count(),2);
  await p.evaluate(()=>document.querySelector('#platform-page-home').hidden=true);
  await p.clock.fastForward(120000);assert.equal(await count(),2);
  await p.evaluate(()=>document.querySelector('#platform-page-home').hidden=false);
  await ready();await p.waitForFunction(()=>window.requests===3,undefined,{polling:20});
  await p.evaluate(()=>document.querySelector('.mc-server-auto').click());
  await p.clock.fastForward(120000);assert.equal(await count(),3);
  await p.evaluate(()=>document.querySelector('.platform-server-robot-head > button').click());
  await ready();assert.equal(await count(),4);
  assert.equal(await p.evaluate(()=>window.others),1);
  assert.match(await p.locator('.mc-signal-feedback').textContent(),/could not be refreshed/);
  assert.equal(await p.evaluate(()=>monitor.readNow()),true);
  assert.equal(await p.evaluate(()=>{window.fail=true;return monitor.readNow();}),false);
  await p.evaluate(()=>monitor.dispose());await p.clock.fastForward(90000);
  assert.equal(await count(),6);
});
