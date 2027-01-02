'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang,heading] of [
  [chromium,320,'ar','تحليل المكالمات'],[webkit,390,'ru','Анализ звонков'],[chromium,820,'tr','Arama analizi'],
  [webkit,740,'fr','Analyse et dépannage'],[chromium,1440,'en','Call insights']
]){
  test('Answered mix and guidance use only verified readings · '+engine.name()+' '+lang,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:width===740?360:840},isMobile:width<800,hasTouch:true,
      colorScheme:width<400?'dark':'light',reducedMotion:lang==='ar'?'reduce':'no-preference',serviceWorkers:'block'});
    page.setDefaultTimeout(6500);
    const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
    const calls={activeAudio:0,activeVideo:1,ringing:4,audio24h:3,video24h:1,missed24h:5};
    const data={ok:true,enabled:true,configured:true,active:true,provider:'cloudflare',turnEgressBytes:1250000000,
      turnByCallKind:{audio:1222,video:null},usageStatus:'ok',usageScope:'turn_only',includedGb:1000,remainingGb:999,overageUsdPerGb:.05};
    let skew=0,reads=0;
    const shot=await start(page,lang,async(b,route)=>{
      if(b.action==='platform.relay.set')writes.push(b);
      if(b.action!=='platform.relay.get')return false;
      reads++;
      const timestamp=new Date(Date.now()+skew).toISOString();
      await route.fulfill({json:{...data,usageCheckedAt:timestamp,calls:{...calls,capturedAt:timestamp}}});
      return true;
    });
    const host=page.locator('#platform-page-calls'),hero=host.locator('.call-overview'),guide=hero.locator('.call-guide');
    const toggle=guide.locator('summary'),mix=guide.locator('.call-mix'),advice=guide.locator('.call-advice');
    const refresh=hero.locator('.mc-read-refresh');
    let reachable=true;
    await page.route('**/api/health',route=>route.fulfill({json:{ok:reachable,service:'mark-robot',turnConfigured:true,turnProvider:'cloudflare'}}));
    await page.evaluate(()=>{location.hash='calls';});
    await host.locator('[data-reading=ok][data-service=available]').waitFor();
    assert.ok((await toggle.innerText()).includes(heading));
    assert.ok((await toggle.boundingBox()).height>=44);
    const before=reads;
    await toggle.tap();await toggle.tap();await toggle.focus();await page.keyboard.press('Enter');
    await mix.waitFor();await layout(page);
    assert.equal(reads,before);
    assert.match(await guide.locator('strong').innerText(),/4|٤/);
    assert.equal(await mix.locator('.call-split').evaluate(n=>n.style.getPropertyValue('--voice-share')),'0.75');
    assert.doesNotMatch(await host.locator('.call-provider dd').last().innerText(),/999|٩٩٩/);
    const entries=host.locator('.call-provider dd');
    assert.equal(await entries.count(),7);
    assert.notEqual(await entries.nth(4).innerText(),await entries.last().innerText());
    assert.equal(await entries.nth(5).innerText(),await entries.last().innerText());
    assert.match(await host.locator('.call-scope').innerText(),/WOW/);
    const tip=await advice.innerText();
    assert.ok(tip.length>15);
    if(process.env.MARK_CALLS_SHOTS){
      await page.evaluate(()=>document.querySelector('.call-guide').scrollIntoView({block:'center',behavior:'instant'}));
      await page.waitForTimeout(350);
      await shot('call-guide-'+width);
    }
    const check=host.locator('.platform-server-info button');
    reachable=false;
    await check.tap();await host.locator('[data-service=unavailable]').waitFor();
    assert.notEqual(await advice.innerText(),tip);
    assert.equal(await mix.isVisible(),true);
    reachable=true;
    await check.tap();await host.locator('[data-service=available]').waitFor();
    assert.equal(await advice.innerText(),tip);
    Object.assign(calls,{audio24h:0,video24h:0});
    Object.assign(data,{enabled:false,active:false,provider:null});
    await refresh.tap();await mix.waitFor({state:'hidden'});
    await page.waitForFunction(tip=>document.querySelector('.call-advice').innerText!==tip,tip);
    assert.ok((await guide.locator('strong').innerText()).length>10);
    assert.ok(await guide.evaluate(n=>n.open));
    const quota=host.locator('.call-provider dd').nth(3);
    const measured=await quota.innerText();
    for(const offset of [-300000,300000]){
      skew=offset;await refresh.tap();
      await host.locator('[data-reading=previous]').waitFor();
      await host.locator('.mc-read-refresh:not([disabled])').waitFor();
      assert.notEqual(await quota.innerText(),measured);
      assert.equal(await mix.isVisible(),false);
    }
    skew=0;Object.assign(calls,{audio24h:0,video24h:4});
    Object.assign(data,{usageStatus:'no_samples',turnEgressBytes:null});
    await refresh.tap();await mix.waitFor();
    assert.match(await host.locator('.call-usage').innerText(),/TURN/);
    assert.equal(await entries.count(),5);
    assert.equal(await quota.innerText(),await entries.last().innerText());
    Object.assign(data,{usageStatus:'ok',turnEgressBytes:0,turnByCallKind:{audio:null,video:0}});
    await refresh.tap();await host.locator('.mc-read-refresh:not([disabled])').waitFor();
    assert.notEqual(await quota.innerText(),await entries.last().innerText());
    assert.equal(await quota.innerText(),await entries.nth(5).innerText());
    assert.equal(await entries.nth(4).innerText(),await entries.last().innerText());
    assert.equal(await mix.locator('.call-split').evaluate(n=>n.style.getPropertyValue('--voice-share')),'0');
    await layout(page);
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  });
}

test('Calls pause offline and reconcile an interrupted settings change using a single read',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage();page.setDefaultTimeout(5000);
  await page.clock.install();
  await page.route('https://calls.fixture.test/**',r=>r.fulfill({json:{service:'mark-robot',ok:true}}));
  await page.setContent('<div class="platform-relay"></div>');
  await page.addScriptTag({path:require.resolve('../platform/relay.js')});
  await page.evaluate(()=>{
    window.WOW_CLOUD_CONFIG={endpoint:'https://calls.fixture.test/server'};
    window.actions=[];
    window.relay=window.WFPlatformRelay.mount(document.querySelector('.platform-relay'),'en',async action=>{
      actions.push(action);
      const enabled=actions.length===1;
      const calls={activeAudio:0,activeVideo:0,ringing:0,audio24h:1,video24h:2,missed24h:0,capturedAt:new Date().toISOString()};
      if(action==='relay.set')return new Promise((_,reject)=>{window.finish=()=>reject(new Error('Interrupted'));});
      return {enabled,active:enabled,configured:true,calls,includedGb:1000,overageUsdPerGb:.05,usageStatus:'unconfigured'};
    });
  });
  const observed=()=>page.evaluate(()=>actions);
  await page.locator('[data-service=available][data-reading=ok]').waitFor();
  await page.getByRole('button',{name:'Turn off relay'}).click();
  await page.context().setOffline(true);
  await page.locator('[data-service=offline][data-reading=previous]').waitFor();
  assert.equal(await page.locator('.call-provider').isVisible(),false);
  await page.clock.fastForward(95000);
  assert.deepEqual(await observed(),['relay.get','relay.set']);
  await page.context().setOffline(false);
  await page.waitForFunction(()=>navigator.onLine);
  await page.evaluate(()=>window.finish());
  await page.locator('[data-service=available][data-reading=ok]').waitFor();
  assert.equal(await page.getByRole('checkbox').isChecked(),false);
  assert.deepEqual(await observed(),['relay.get','relay.set','relay.get']);
  await page.context().setOffline(true);
  await page.locator('[data-service=offline]').waitFor();
  await page.clock.fastForward(95000);
  assert.deepEqual(await observed(),['relay.get','relay.set','relay.get']);
  await page.context().setOffline(false);
  await page.locator('[data-service=available][data-reading=ok]').waitFor();
  await page.evaluate(()=>relay.close());
  await page.clock.fastForward(95000);
  assert.deepEqual(await observed(),['relay.get','relay.set','relay.get','relay.get']);
});
