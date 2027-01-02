'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {randomUUID}=require('node:crypto');
const {start,layout,companies}=require('./fixtures/admin-smart.cjs');

for(const [browserType,lang,width] of [[chromium,'ar',360],[webkit,'en',390],[chromium,'fr',1350]]){
  test('Home uses current calls, separates billing, recovers and clears unavailable traffic '+lang,async t=>{
    const browser=await browserType.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:840},hasTouch:true,isMobile:width<600,serviceWorkers:'block'});
    const errors=[],events=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5500);
    let failed=false,old=false,selfHosted=false,video=1,shared=false,skew=0,empty=false;
    const userId=randomUUID();
    const shot=await start(page,lang,async (b,route)=>{
      events.push(b.action);
      if(b.action==='auth.refresh'){
        await route.fulfill({json:{ok:true,workspaceId:companies[0].id,identity:{currentAccount:{id:userId,name:'Test',status:'active',sessionVersion:1}},
          session:{access_token:'test-access-2',refresh_token:'test-refresh-2',expires_at:Math.floor(Date.now()/1000)+3600}}});
        return true;
      }
      const timestamp=new Date(Date.now()-(old?86400000:0)).toISOString();
      if(b.action==='platform.relay.get'){
        if(failed){await route.abort();return true;}
        await route.fulfill({json:{ok:true,configured:true,enabled:true,active:!selfHosted,provider:selfHosted?'coturn':'cloudflare',usageStatus:empty?'no_samples':'ok',usageCheckedAt:skew?new Date(Date.now()+skew).toISOString():timestamp,
          ...(shared?{usageScope:'turn_only',remainingGb:889.12}:{}),
          calls:{capturedAt:timestamp,activeAudio:0,activeVideo:video,ringing:0,audio24h:4,video24h:2,missed24h:1},includedGb:1000,turnEgressBytes:empty?null:8500000}});
        return true;
      }
      if(b.action==='platform.plans.list'&&b.includeServerUsage){
        await route.fulfill({json:{ok:true,serverUsage:{provider:'supabase',source:'billing_dashboard',periodStart:'2026-12-01',periodEnd:'2027-01-01',verifiedAt:timestamp,stale:old,
          metrics:[{key:'database_disk_gb',used:1,limit:8,remaining:7,unit:'GB'},{key:'egress_gb',used:4,limit:100,remaining:96,unit:'GB'}]}}});return true;
      }
      return false;
    },userId);
    const home=page.locator('#platform-page-home'),network=home.locator('.platform-analytics-traffic');
    const reads=network.locator('.mc-live-calls'),button=network.locator('.platform-analytics-refresh');
    await reads.waitFor();await layout(page);
    assert.equal(await reads.getAttribute('href'),'#calls');
    assert.equal(await reads.locator('[data-live-call=activeAudio] bdi').textContent(),new Intl.NumberFormat(lang).format(0));
    assert.equal(await network.locator('.platform-analytics-track').getAttribute('aria-valuenow'),'0.0085');
    if(process.env.MARK_USAGE_SHOTS){await network.evaluate(el=>scrollTo({top:el.getBoundingClientRect().top+scrollY-80,behavior:'instant'}));await shot('network-'+lang);}
    old=true;await button.tap();await home.locator('[data-snapshot=history] summary').first().waitFor();
    assert.equal(await reads.isVisible(),false);
    assert.equal(await home.locator('.mc-archived-usage').evaluate(d=>d.open),false);
    const track=network.locator('.platform-analytics-track'),value=network.locator('.platform-analytics-traffic-value');
    const balance=network.locator('.platform-relay-facts dd').nth(3);
    const missing=await value.textContent();
    assert.equal(await track.isVisible(),false);assert.equal(await track.getAttribute('aria-valuenow'),null);
    old=false;shared=true;
    const refresh=async()=>{await button.tap();await network.locator('.platform-analytics-refresh:enabled').waitFor();};
    await refresh();assert.notEqual(await value.textContent(),missing);
    assert.equal(await balance.textContent(),missing);assert.equal(await track.isVisible(),false);
    empty=true;await refresh();
    assert.match(await network.locator('.platform-analytics-feedback').textContent(),/TURN/);
    assert.equal(await value.textContent(),missing);
    assert.equal(await track.getAttribute('aria-valuenow'),null);
    empty=false;
    skew=3600000;await refresh();assert.equal(await value.textContent(),missing);
    assert.equal(await reads.isVisible(),true);
    skew=0;failed=true;await button.tap();await network.locator('.platform-analytics-feedback:not(:empty)').waitFor();
    await page.waitForFunction(()=>!document.querySelector('.platform-analytics-refresh').disabled);
    assert.equal(await network.locator('.platform-analytics-track').getAttribute('aria-valuenow'),null);
    failed=false;selfHosted=true;video=3;await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await reads.waitFor();assert.equal(await reads.locator('[data-live-call=activeVideo] bdi').textContent(),new Intl.NumberFormat(lang).format(3));
    assert.match(await network.innerText(),/coturn/);assert.doesNotMatch(await network.innerText(),/Cloudflare/);
    assert.equal(await network.locator('.platform-analytics-traffic-value').isVisible(),false);
    assert.deepEqual(events.filter(x=>x==='platform.relay.set'),[]);assert.deepEqual(errors,[]);
  });
}
test('Auto readings share one in-flight request, stop offscreen and resume after a section change',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());const page=await browser.newPage();
  await page.clock.install();await page.setContent('<main></main>');await page.addScriptTag({path:require.resolve('../platform/analytics.js')});
  await page.evaluate(()=>{
    window.reads=0;
    window.controller=WFPlatformAnalytics.mount({host:document.querySelector('main'),state:{companies:[],total:0},request:async action=>{
      if(action==='relay.get'){window.reads++;return {enabled:true,configured:true,turnEgressBytes:0,includedGb:1000};}
      return {serverUsage:null};
    }});
  });
  const count=()=>page.evaluate(()=>window.reads);
  assert.equal(await count(),1);
  await page.clock.fastForward(61000);assert.equal(await count(),2);
  assert.deepEqual(await page.evaluate(()=>Promise.all([controller.refresh(),controller.refresh()])),[false,false]);assert.equal(await count(),3);
  await page.evaluate(()=>document.querySelector('main').hidden=true);
  await page.clock.fastForward(123000);assert.equal(await count(),3);
  await page.evaluate(()=>document.querySelector('main').hidden=false);assert.equal(await count(),4);
  await page.evaluate(()=>document.querySelector('main').remove());await page.clock.fastForward(126000);assert.equal(await count(),4);
});
