'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang,question] of [
  [webkit,320,'ar','استهلاك البث المباشر لتلاوة'],
  [chromium,1366,'en','Tilawa Live streaming usage'],
  [chromium,760,'tr','Tilawa canlı yayın kullanımı'],
  [webkit,390,'fr','Consommation de la diffusion en direct Tilawa'],
  [chromium,820,'ru','Расход прямых трансляций Тилава']
]){
  test('Tilawa is separate from company calls · '+engine.name()+' '+lang,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block',isMobile:width<600,
      colorScheme:width<600?'dark':'light',reducedMotion:lang==='ar'?'reduce':'no-preference',hasTouch:true});
    const errors=[],requests=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
    const now=new Date(),iso=now.toISOString();
    const month=i=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i,1)).toISOString();
    const times={capturedAt:iso,periodStart:month(0),periodEnd:month(1)};
    const calls={...times,voiceSeconds:1200,videoSeconds:300,companyCount:0,connectedCount:57,unconnectedCount:12,rows:[],truncated:false};
    const live={...times,lastReportAt:iso,sessions:17,liveSessions:2,listedChannels:19,
      audioSent:1234,audioReceived:0,videoSent:12000000,videoReceived:500,seconds:181,videoSeconds:128};
    let tilawa=live;
    const shot=await start(p,lang,async(b,r)=>{
      requests.push(b);
      if(b.action!=='platform.plans.list'||!b.includeSubscriptionUsage)return false;
      await r.fulfill({json:{ok:true,subscriptionUsage:{...calls,tilawa}}});return true;
    });
    const number=n=>n.toLocaleString(lang);
    const panel=p.locator('.mk-panel'),query=p.locator('.ms-query'),intent=p.locator('[data-intent=tilawa]');
    await p.locator('.ms-home-ask').tap();
    if(lang==='ar'){
      await query.fill('استهلاك البث المياشر لبرنامجي');
      assert.equal(await intent.count(),1);
      await query.fill('استهلاك الصوت والفيديو هالشهر');
      assert.equal(await intent.count(),0);
      await query.fill('استهلاك البث المباشر لشركة دار الخشب');
      assert.equal(await intent.count(),0);
    }
    await query.fill(question);
    const before=requests.length;
    await intent.tap();await panel.locator('.mk-tilawa .mk-stats').waitFor();await layout(p);
    const metrics=await panel.locator('.mk-tilawa .mk-stat bdi').allTextContents();
    assert.equal(metrics.length,8);
    assert.deepEqual(metrics.slice(0,2),[number(17),number(2)]);
    assert.equal(metrics[5],number(0)+' B');
    assert.equal(metrics[6],number(12)+' MB');
    assert.doesNotMatch(await panel.innerText(),/USD|Supabase/);
    assert.equal(await panel.locator('.mk-decide').count(),0);
    if(process.env.MARK_CALLS_SHOTS)await shot('ask-tilawa-'+width);
    tilawa={...live,sessions:0,liveSessions:0,lastReportAt:null};
    await panel.locator('.mk-refresh').tap();await panel.locator('.mk-live[data-state=warn]').waitFor();
    assert.equal(await panel.locator('.mk-stat').count(),0);
    assert.ok((await panel.innerText()).includes(number(19)));
    tilawa=live;
    await panel.locator('.mk-actions button').tap();
    const card=p.locator('#platform-page-calls .su-tilawa'),totals=card.locator('.su-totals strong');
    await card.locator('.su-totals').waitFor();await layout(p);
    assert.deepEqual(await totals.allTextContents(),metrics);
    const portal=card.locator('a');
    assert.equal(await portal.getAttribute('href'),'https://tilawa.wowfurniture.com.tr/');
    assert.equal(await portal.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await portal.getAttribute('referrerpolicy'),'no-referrer');
    if(process.env.MARK_CALLS_SHOTS){
      await card.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
      await p.waitForTimeout(400);
      await shot('calls-tilawa-'+width);
    }
    const refresh=p.locator('.call-overview .mc-read-refresh');
    for(const invalid of [null,{...live,audioSent:-1},{...live,capturedAt:new Date(+now-240000).toISOString()}]){
      tilawa=invalid;
      await refresh.tap();await card.locator('[role=status]').waitFor();
      await p.locator('.call-overview .mc-read-refresh:enabled').waitFor();
      assert.equal(await totals.count(),0);
      assert.equal(await p.locator('.sub-usage [data-total=connected]').innerText(),number(57));
    }
    tilawa={...live,listedChannels:null};
    await refresh.tap();await card.locator('.su-totals').waitFor();
    assert.deepEqual(await totals.allTextContents(),metrics);
    assert.ok(requests.slice(before).every(b=>['platform.plans.list','platform.relay.get'].includes(b.action)));
    assert.ok(requests.every(b=>!JSON.stringify(b).includes(question)));
    assert.deepEqual(errors,[]);
  });
}
