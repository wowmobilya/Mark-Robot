'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang,theme] of [[chromium,320,'ar','dark'],[webkit,390,'fr','light'],[chromium,820,'tr','light'],[chromium,1440,'ru','dark']]){
  test('Check history shows actual readings, gaps and recovery without more requests '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({hasTouch:true,isMobile:width<500,viewport:{width,height:826},colorScheme:theme,
      serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
    p.setDefaultTimeout(5000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    let calls=0,mode='ok';
    await start(p,lang,async(body,route)=>{
      if(body.action!=='platform.operationsReport')return false;
      calls++;
      await route.fulfill(mode==='fail'?{status:503,json:{ok:false}}:{json:{ok:true,healthy:true,
        checkedAt:new Date(Date.now()-(mode==='old'?960000:0)).toISOString(),
        activeIncidents:mode==='alert'?2:0,database:{clientConnections:mode==='missing'?11.5:7,maxConnections:60},
        push:{pending:mode==='missing'?null:3},internal:'internal-data'}});return true;
    });
    const card=p.locator('.mc-services'),journal=card.locator('.mc-checks'),rows=journal.locator('li');
    await journal.locator('summary').tap();await rows.first().waitFor();assert.equal(calls,1);
    const refresh=card.locator('.mc-service-actions>button');
    async function read(next){
      mode=next;const n=calls;
      await refresh.tap();await card.locator('.mc-service-actions>button:not([aria-busy]):enabled').waitFor();
      assert.equal(calls,n+1);
    }
    await read('alert');await read('missing');
    const diagnostic=await card.locator('.platform-server-diagnostic-text').inputValue();
    const status=await card.locator('.platform-server-robot-status').textContent();
    assert.ok(status.includes(' · ')&&diagnostic.includes(status));
    assert.equal(await card.locator('[data-signal=connections] dd').textContent(),'—');
    assert.ok(!diagnostic.includes(new Intl.NumberFormat(lang).format(11.5)));
    await read('fail');await read('old');await read('ok');
    assert.deepEqual(await rows.evaluateAll(rr=>rr.map(r=>r.dataset.result)),['ok','gap','gap','gap','attention','ok']);
    assert.equal(await card.getAttribute('data-incomplete'),null);
    assert.notEqual(await rows.first().locator('strong').innerText(),await rows.last().locator('strong').innerText());
    assert.equal(await rows.nth(1).locator('bdi').nth(1).innerText(),'—');
    assert.equal(await rows.nth(3).locator('bdi').nth(2).innerText(),'—');
    assert.equal(await rows.first().locator('bdi').nth(3).innerText(),'0');
    const filter=journal.locator('.mc-check-filter button');
    await filter.last().tap();assert.equal(await journal.locator('li:visible').count(),4);
    await filter.first().tap();assert.equal(await journal.locator('li:visible').count(),6);
    assert.equal(await journal.evaluate(el=>el.scrollWidth-el.clientWidth),0);
    assert.equal(await journal.locator('.mc-check-list').evaluate(el=>el.scrollWidth-el.clientWidth),0);
    assert.equal(await journal.evaluate(el=>el.innerText.includes('internal-data')),false);
    if(engine===webkit)assert.equal(await journal.locator('.mc-check-body').evaluate(e=>getComputedStyle(e).animationName),'none');
    await layout(p);await journal.locator('summary').tap();await journal.locator('summary').tap();
    assert.equal(calls,6);
    await p.locator('#platformMenuButton').tap();await p.locator('.platform-drawer-signout').tap();
    await p.locator('dialog.platform-signout-dialog[open]').waitFor();
    assert.deepEqual(errors,[]);
  });
}
test('Journal is bounded, coalesces concurrent checks, and expires during a delayed check',async t=>{
  const b=await chromium.launch();t.after(()=>b.close());
  const p=await b.newPage();p.setDefaultTimeout(4500);
  await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+3000));
  await p.route('https://checks.test/',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}));
  await p.route('https://checks.test/health',r=>r.fulfill({json:{ok:true,service:'mark-robot'}}));
  await p.goto('https://checks.test/');await p.addScriptTag({path:require.resolve('../platform/server-robot.js')});
  await p.evaluate(()=>{
    window.WFAdminControls={};window.calls=0;
    window.server=window.WFPlatformServerRobot.mount({host:document.querySelector('main'),language:'en',
      state:{companies:[]},endpoint:'https://checks.test',request:async()=>{
        ++window.calls;
        if(window.delay)await new Promise(resolve=>window.resolveCheck=resolve);
        return {healthy:true,checkedAt:new Date().toISOString(),activeIncidents:0,database:{clientConnections:window.calls},push:{pending:0}};
      }});
  });
  await p.locator('.mc-checks').waitFor();
  await p.evaluate(async()=>{
    document.querySelector('.mc-server-auto').click();
    for(let i=0;i<13;i++)await Promise.all([server.readNow(),server.readNow()]);
  });
  assert.equal(await p.evaluate(()=>window.calls),14);
  assert.equal(await p.locator('.mc-check-list>li').count(),12);
  assert.equal(await p.locator('.mc-check-trace>i').count(),12);
  await p.clock.fastForward(899900);
  await p.evaluate(()=>{window.delay=true;window.done=server.readNow();});
  await p.clock.fastForward(200);
  assert.equal(await p.locator('[data-signal=connections] dd').textContent(),'—');
  assert.equal(await p.locator('.mc-check-list>li').count(),12);
  await p.evaluate(async()=>{resolveCheck();await done;});
  assert.equal(await p.locator('[data-signal=connections] dd').textContent(),'15');
  assert.equal(await p.locator('.mc-signal-feedback').textContent(),'');
  assert.equal(await p.locator('.mc-check-list>li').count(),12);
  await p.evaluate(()=>server.dispose());
  assert.equal(await p.locator('.mc-checks').count(),0);
});
