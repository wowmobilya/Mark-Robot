'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');
const {notesFor,standaloneReleases}=require('../release-notes.js');

for(const [engine,width] of [[chromium,1366],[webkit,320]]){
  test('Founder home and Ask Mark share current monthly minutes without writes · '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:760},isMobile:width<600,hasTouch:true,timezoneId:'Europe/Istanbul',
      colorScheme:width<600?'dark':'light',reducedMotion:width<600?'reduce':'no-preference',serviceWorkers:'block'});
    p.setDefaultTimeout(6000);
    const now=Date.now(),iso=delta=>new Date(now+delta).toISOString(),date=new Date(now);
    const month=i=>new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+i,1)).toISOString();
    const civil=delta=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(now+delta);
    const billing={provider:'Supabase',source:'supabase-dashboard',estimatedAmount:true,amount:'41.75',currency:'USD',
      revision:1,remindDays:7,daysRemaining:10,timeZone:'Europe/Istanbul',checkedAt:iso(0),verifiedAt:iso(-5000),
      serverDate:civil(0),dueDate:civil(864000000),estimatedTax:'6.75',subtotal:'35'};
    const report={capturedAt:iso(0),periodStart:month(0),periodEnd:month(1),companyCount:11,
      voiceSeconds:757,videoSeconds:420,connectedCount:23,unconnectedCount:4,nearCount:2,reachedCount:1};
    await p.clock.setFixedTime(date);
    let minutes=report,estimate=billing;
    const errors=[],events=[];
    p.on('pageerror',e=>errors.push(e.message));
    const shot=await start(p,'ar',async(b,r)=>{
      events.push(b);
      const ok=async data=>{await r.fulfill({json:{ok:true,...data}});return true;};
      if(b.action==='platform.plans.list'&&b.includeSubscriptionUsage)return ok({subscriptionUsage:minutes});
      if(b.action==='platform.hostingBilling.get')return ok({billing:estimate});
      return false;
    });
    const signal=p.locator('#platform-page-home .mc-month-calls');
    const refresh=p.locator('.platform-analytics-refresh');
    const formatted=n=>new Intl.NumberFormat('ar').format(n);
    const values=[formatted(12)+' د '+formatted(37)+' ث',formatted(7)+' د',formatted(23),formatted(4)];
    await signal.waitFor();await layout(p);
    assert.equal(await signal.getAttribute('href'),'#calls');
    const pressure=p.locator('.platform-ops-alerts a[href="#calls"]').filter({hasText:'شركات'});
    assert.equal(await pressure.count(),2);
    assert.match(await pressure.first().textContent(),/بلغت حدّ/);
    assert.deepEqual(await signal.locator('bdi').allTextContents(),values.slice(0,3));
    assert.equal(await signal.locator('time').getAttribute('datetime'),report.capturedAt);
    await p.locator('.hosting-billing-cue[data-reading=estimate]').waitFor({state:'attached'});
    minutes={...report,capturedAt:iso(-180000)};
    await refresh.tap();await signal.waitFor({state:'hidden'});
    assert.equal(await signal.textContent(),'');
    assert.equal(await pressure.count(),0);
    minutes=report;await refresh.tap();await signal.waitFor();

    const panel=p.locator('.mk-panel'),live=state=>panel.locator('.mk-live[data-state='+state+']').waitFor();
    const query=p.locator('.ms-query'),question='قديش استهلاك الصوت والفيديو هالشهر';
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await p.locator('.ms-home-ask').tap();
    await query.fill('دقائق المكالمات لشركة دار الخشب');
    assert.equal(await p.locator('[data-intent=month]').count(),0);
    await query.fill(question);
    const before=events.length;
    await p.locator('[data-intent=month]').tap();await live('ok');await layout(p);
    assert.ok(events.slice(before).some(b=>b.action==='platform.plans.list'&&b.includeSubscriptionUsage));
    assert.ok(events.slice(before).some(b=>b.action==='platform.hostingBilling.get'));
    assert.deepEqual(await panel.locator('.mk-stat bdi').allTextContents(),values);
    const utc=await p.evaluate(ms=>new Intl.DateTimeFormat('ar',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'}).format(ms),now);
    assert.ok((await panel.locator('.mk-note').first().textContent()).includes('UTC · '+utc));
    assert.match(await panel.locator('.mk-note').first().textContent(),/شركات بلغت حدّ/);
    assert.match(await panel.innerText(),/تقدير Supabase/);
    assert.equal(await panel.locator('.mk-scope bdi').innerText(),'41.75 USD · '+billing.dueDate);
    if(process.env.MARK_CALLS_SHOTS)await shot('ask-minutes-'+width);

    const recheck=async state=>{
      const before=events.length;
      await panel.locator('.mk-refresh').tap();await live(state);
      assert.ok(events.slice(before).some(b=>b.action==='platform.hostingBilling.get'));
    };
    estimate={...billing,amount:42.125};
    await recheck('ok');
    assert.equal(await panel.locator('.mk-scope bdi').innerText(),'42.125 USD · '+billing.dueDate);
    // A fresh check of an old provider record does not make the estimate current.
    for(const patch of [
      {verifiedAt:iso(-90000000),amount:'0'}, {verifiedAt:iso(120000)},
      {dueDate:'2026-02-30'}, {amount:-1}, {amount:'1.2345'}, {source:'monthly-projection'}
    ]){
      estimate={...billing,...patch};
      await recheck('warn');
      assert.equal(await panel.locator('.mk-scope').count(),0);
      assert.match(await panel.innerText(),/لا يوجد تقدير حديث/);
      assert.deepEqual(await panel.locator('.mk-stat bdi').allTextContents(),values);
    }
    estimate=billing;
    await p.evaluate(()=>{window.savedBilling=window.WFHostingBilling;delete window.WFHostingBilling;});
    await recheck('warn');
    assert.equal(await panel.locator('.mk-scope').count(),0);
    assert.deepEqual(await panel.locator('.mk-stat bdi').allTextContents(),values);
    await p.evaluate(()=>{window.WFHostingBilling=window.savedBilling;delete window.savedBilling;});
    minutes={...report,capturedAt:iso(-180000)};
    await recheck('warn');
    assert.equal(await panel.locator('.mk-stat').count(),0);
    assert.match(await panel.innerText(),/41\.75 USD/);
    estimate=null;minutes=null;
    await recheck('warn');
    assert.equal(await panel.locator('.mk-stat,.mk-scope').count(),0);
    assert.doesNotMatch(await panel.innerText(),/USD|41\.75/);
    minutes={...report,voiceSeconds:0};estimate=billing;
    await recheck('ok');
    assert.equal(await panel.locator('.mk-stat bdi').first().innerText(),formatted(0)+' د');
    await panel.locator('.mk-back').tap();

    // The shared fixture blocks the release bundle. Supply only the pinned Chat copy.
    const copy=notesFor(standaloneReleases.chat,'main','ar');
    await p.evaluate(text=>{window.WFAdminReleaseNotes=(id,lang)=>id==='chat'&&lang==='ar'?text:null;},copy);
    await query.fill('شو الجديد بواو شات');
    await p.locator('[data-intent=edition]').tap();await live('ok');await layout(p);
    assert.equal(await panel.locator('.mk-live').innerText(),copy.version);
    assert.ok((await panel.innerText()).includes(copy.items[0].title));
    assert.equal(await panel.locator('.mk-decide').count(),0);
    await p.locator('.ms-close').tap();
    const reads=/^platform\.(?:company\.(?:list|subscriptionSummaries|activation|ownerAlerts|brand)|plans\.list|relay\.get|support\.list|hostingBilling\.get|operationsReport)$/;
    assert.deepEqual(events.filter(b=>b.action.startsWith('platform.')&&!reads.test(b.action)).map(b=>b.action),[]);
    assert.equal(events.some(b=>JSON.stringify(b).includes(question)),false);
    assert.deepEqual(errors,[]);
  });
}
