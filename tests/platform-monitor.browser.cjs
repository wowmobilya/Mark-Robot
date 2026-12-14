'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');
const action='platform.company.subscriptionSummaries';
async function open(t,engine,width,lang='ar',handle){
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:width>1000?960:860},hasTouch:true,serviceWorkers:'block',
    colorScheme:lang==='fr'?'light':'dark',reducedMotion:width<400?'reduce':'no-preference'});
  page.setDefaultTimeout(7500);
  const errors=[],reads=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=await start(page,lang,async(b,r)=>{
    if(b.action===action)reads.push(b.workspaceIds);
    return handle?.(b,r,reads);
  });
  const get=s=>page.locator(s),tap=s=>get(s).tap();
  await tap('.cm-launch');
  await get('.cm-dialog[open]').waitFor();
  await get('.cm-stat[data-scope=all]').waitFor();
  await page.waitForFunction(()=>!document.querySelector('.cm-stat[data-scope=due] strong').textContent.includes('…'));
  const check=async()=>{
    await layout(page);
    for(const s of ['.cm-dialog','.cm-body','.cm-tabs','.cm-results']){
      const dims=await get(s).evaluate(n=>[n.clientWidth,n.scrollWidth]);
      assert.ok(dims[1]<=dims[0]+1,s+' overflows '+dims.join(' '));
    }
    assert.deepEqual(errors,[]);
  };
  return {get,tap,page,check,shot,reads};
}
for(const [engine,width,lang] of [[webkit,390,'ar'],[chromium,1366,'ar'],[chromium,320,'fr'],[chromium,820,'tr']]){
  test('company review, compare, calendar, plan and private filters '+engine.name()+' '+width,async t=>{
    const {page,get,tap,check,shot,reads}=await open(t,engine,width,lang);
    const names=()=>get('.cm-info strong').allTextContents();
    const [first,second,third,fourth,fifth]=companies.map(c=>c.name);
    const tab=name=>tap('.cm-tab[data-tab='+name+']');
    const photo=async name=>{
      if(!process.env.ADMIN_PREVIEW)return;
      await page.waitForTimeout(390);
      await shot('monitor-'+width+'-'+name);
    };
    assert.equal(await get('.cm-entry').count(),6);
    await check();await photo('list');
    await tap('.cm-download');await photo('download');await tap('.cm-download');
    const digits=(n)=>n.toLocaleString(lang);
    assert.equal(await get('[data-scope=due] strong').textContent(),digits(2));
    assert.ok((await get('[data-scope=due] small').textContent()).includes(digits(26)));
    await tap('[data-scope=due]');
    assert.deepEqual(await names(),[third,fifth]);
    await tap('.cm-filter');await get('.cm-limit').selectOption('30');
    assert.deepEqual(await names(),[third,fifth,first]);
    await get('.cm-sort').selectOption('byCount');
    await get('.cm-from').fill('10');
    assert.deepEqual(await names(),[first,fifth]);
    await check();await photo('filter');
    await get('.cm-to').fill('2');
    assert.equal(await get('.cm-entry').count(),0);
    assert.equal(await get('.cm-save').isDisabled(),true);
    await get('.cm-to').fill('30');await get('.cm-find').fill('أثـَاث واو');
    assert.deepEqual(await names(),[first]);
    assert.equal(await get('[data-scope=all] strong').textContent(),digits(1));
    await tap('[data-scope=expired]');assert.equal(await get('.cm-entry').count(),0);
    await tap('[data-scope=due]');assert.deepEqual(await names(),[first]);
    await tap('.cm-save');
    const stored=await page.evaluate(()=>localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('wf.admin.monitor.v1.'))));
    assert.deepEqual(JSON.parse(stored),['30','due','all','byCount','10','30']);
    await tap('.cm-reset');await tap('.cm-load');assert.deepEqual(await names(),[first,fifth]);
    await tap('.cm-forget');await tap('.cm-reset');await tap('.cm-filter');
    await get('.cm-pin').nth(2).tap();assert.equal((await names())[0],fifth);
    await get('.cm-review').first().tap();await tap('.cm-filter');
    await get('.cm-stage').selectOption('pending');
    assert.ok(!(await names()).includes(fifth));
    await get('.cm-stage').selectOption('marked');assert.deepEqual(await names(),[fifth]);
    await tap('.cm-reset');await tap('.cm-filter');
    for(let i=0;i<4;i++)await get('.cm-choose').nth(i).tap();
    assert.equal(await get('.cm-choose').last().isDisabled(),true);
    await tab('compare');
    assert.equal(await get('.cm-entry').count(),4);
    const positions=await get('.cm-entry').evaluateAll(items=>items.map(n=>n.getBoundingClientRect().top));
    assert.equal(positions[0],positions[1]);
    await check();await photo('compare');await tap('.cm-unselect');
    await tab('plans');assert.equal(await get('.cm-breakdown').count(),2);
    await check();await photo('plans');await get('.cm-breakdown').first().tap();
    assert.equal(await get('.cm-entry').count(),5);
    await tap('.cm-reset');await tab('calendar');
    await check();await photo('calendar');
    const month=await get('.cm-month strong').textContent();
    await tap('.cm-next');assert.notEqual(await get('.cm-month strong').textContent(),month);
    await tap('.cm-prev');assert.equal(await get('.cm-month strong').textContent(),month);
    await get('.cm-day:enabled').first().tap();
    assert.equal(await get('.cm-entry').count(),1);
    await tap('.cm-download');assert.ok((await get('.cm-csv').textContent()).endsWith(digits(1)));
    await tap('.cm-download');await tap('.cm-month-all');
    await tab('list');await tap('.cm-x');await tap('.cm-launch');
    await get('.cm-dialog').press('Escape');await tap('.cm-launch');
    assert.equal(reads.length,1);await check();
    assert.ok((await names()).includes(fourth)&&(await names()).includes(second));
    await get('.cm-entry a[href$="/apps"]').first().tap();
    await get('.cm-dialog').waitFor({state:'hidden'});
    assert.ok(page.url().includes(companies[4].id+'/apps'));
    await page.goBack();await tap('.cm-launch');await check();
  });
}
test('only failed subscriptions are retried, dates use the clock returned by the server and malformed data stays unavailable',async t=>{
  const now='2037-03-20T00:00:00Z';
  const {get,tap,check,reads}=await open(t,chromium,1366,'en',async(b,r,calls)=>{
    if(b.action!==action)return false;
    const subscriptions=b.workspaceIds.map((id,i)=>({workspaceId:id,hasSubscription:true,planName:'Plus',subscriptionType:'trial',expiresAt:'2037-03-23T18:15:00Z'}));
    if(calls.length===1)subscriptions.pop();
    else if(calls.length===2)subscriptions.push({...subscriptions[0],workspaceId:randomUUID()});
    await r.fulfill({json:{ok:true,checkedAt:now,subscriptions}});return true;
  });
  assert.equal(await get('[data-scope=due] strong').textContent(),'5');
  assert.equal(await get('[data-scope=unknown] strong').textContent(),'1');
  await tap('.cm-retry');await get('.cm-retry:enabled').waitFor();
  assert.equal(await get('[data-scope=unknown] strong').textContent(),'1');
  await tap('.cm-retry');await get('.cm-retry').waitFor({state:'hidden'});
  assert.equal(await get('[data-scope=due] strong').textContent(),'6');
  assert.deepEqual(reads.slice(1),[[companies[5].id],[companies[5].id]]);
  await tap('[data-tab=plans]');assert.match(await get('.cm-breakdown').textContent(),/Free trial · 6/);
  await check();
});
test('exports contain only filtered visible data, spreadsheet-safe fields and folded upcoming events',async t=>{
  const name='=1+2,'+'واو; أثاث'.repeat(11);
  const {page,get,tap,check}=await open(t,chromium,1366,'en',async(b,r)=>{
    if(b.action!=='platform.company.list')return false;
    await r.fulfill({json:{ok:true,total:companies.length,companies:companies.map((c,i)=>i?c:{...c,name})}});return true;
  });
  const download=async selector=>{
    const [file]=await Promise.all([page.waitForEvent('download'),tap(selector)]);
    const text=await readFile(await file.path(),'utf8');
    for(const c of companies)assert.ok(!text.includes(c.id));
    return text;
  };
  await tap('.cm-download');
  const csv=await download('.cm-csv');
  assert.match(csv,/"'=1\+2,/);assert.equal(csv.trim().split('\r\n').length,7);
  const ics=await download('.cm-ics');
  assert.equal(ics.match(/BEGIN:VEVENT/g).length,4);
  assert.deepEqual((await download('.cm-ics')).match(/^UID:.+/gm),ics.match(/^UID:.+/gm));
  for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75,line);
  assert.ok(ics.replace(/\r\n /g,'').includes('=1+2\\,واو\\;'));
  await tap('[data-scope=expired]');await tap('.cm-download');
  assert.equal(await get('.cm-ics').isDisabled(),true);
  const one=await download('.cm-csv');
  assert.ok(one.includes(companies[1].name)&&!one.includes('=1+2'));
  await check();
});
test('saving a subscription refreshes only that company and clears the outdated review mark',async t=>{
  const planId=randomUUID(),plan={id:planId,name:'Workshop',durationDays:30};
  let changed=false;
  const {page,get,tap,reads,check}=await open(t,chromium,1366,'en',async(b,r)=>{
    if(b.action==='platform.plans.list'){
      await r.fulfill({json:{ok:true,plans:[plan]}});return true;
    }
    if(b.action==='platform.limits.get'||b.action==='platform.limits.set'){
      if(b.action.endsWith('.set'))changed=true;
      await r.fulfill({json:{ok:true,workspaceId:b.workspaceId,version:changed?1:0,planId:changed?planId:null,plan:changed?plan:null,usedUsers:0,usedBytes:0,usedDevices:0}});
      return true;
    }
    if(changed&&b.action===action){
      await r.fulfill({json:{ok:true,checkedAt:new Date().toISOString(),subscriptions:[{workspaceId:companies[5].id,hasSubscription:true,planName:plan.name,planId,version:1}]}});
      return true;
    }
  });
  const missing=get('.cm-entry').filter({hasText:companies[5].name});
  await missing.locator('.cm-review').tap();
  await missing.locator('a[href$="/subscription"]').tap();
  const form=get('.platform-subscription:visible form').filter({has:get('input[type=datetime-local]')});
  await form.locator('select').selectOption(planId);
  await form.locator('button').last().tap();
  await page.waitForFunction(()=>document.querySelectorAll('.wf-subscription-clock[data-state=undated]').length===1);
  assert.deepEqual(reads.slice(1),[[companies[5].id]]);
  await page.goBack();await tap('.cm-launch');
  assert.match(await missing.innerText(),/Workshop/);
  assert.equal(await missing.locator('.cm-review').getAttribute('aria-pressed'),'false');
  await check();
});

for(const engine of [chromium,webkit]){
  test('billing risks override the seven-day window and UTC call counters expire at year rollover · '+engine.name(),async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({timezoneId:'Europe/Istanbul',viewport:{width:390,height:800}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2030-12-31T23:59:50Z')});
    await page.setContent('<main></main>');
    for(const file of ['subscription-usage','analytics'])await page.addScriptTag({path:require.resolve('../platform/'+file+'.js')});
    await page.evaluate(()=>{
      const host=document.querySelector('main');
      const capturedAt='2030-12-31T23:59:50Z';
      window.report={capturedAt,periodStart:'2030-12-01T00:00:00Z',periodEnd:'2031-01-01T00:00:00Z',
        voiceSeconds:65,videoSeconds:123,connectedCount:2,unconnectedCount:1,companyCount:1};
      window.relay={provider:'cloudflare',active:true,configured:true,usageStatus:'unconfigured',
        usageCheckedAt:capturedAt,turnEgressBytes:0,includedGb:10,usageFrom:'2030-12-01'};
      const serverUsage={provider:'supabase',source:'billing_dashboard',stale:false,verifiedAt:capturedAt,
        metrics:[{key:'egress_gb',used:1,limit:10,remaining:9,unit:'GB'}]};
      window.bill={days:15,due:'2031-01-15',text:'Spend cap is off.',projected:true,risk:true};
      window.prefs={};
      window.repaint=()=>host.dispatchEvent(new Event('wow-admin-notices-changed'));
      window.view=WFPlatformAnalytics.mount({host,language:'en',state:{companies:[],total:0},
        billingNotice:()=>bill,noticePreferences:()=>prefs,request:async action=>{
          if(action==='relay.get')return {...relay};
          if(action==='plans.list')return {subscriptionUsage:{...report},serverUsage};
          throw Error(action);
        }});
    });
    const monthly=page.locator('.mc-month-calls'),warnings=page.locator('.platform-ops-alerts');
    const billing=warnings.locator('a[href="#settings"]'),calls=warnings.locator('a[href="#calls"]');
    const traffic=page.locator('.platform-analytics-traffic-value');
    await monthly.waitFor();
    const utc=await page.evaluate(()=>new Intl.DateTimeFormat('en',{timeZone:'UTC',timeStyle:'medium'}).format(Date.parse(report.capturedAt)));
    assert.equal(await monthly.locator('time').textContent(),utc);
    assert.equal(await traffic.textContent(),'Unavailable');
    assert.match(await calls.innerText(),/TURN usage unavailable/);
    assert.match(await billing.innerText(),/Review hosting costs.*Spend cap is off/s);
    await page.evaluate(()=>{bill.days=2;repaint();});
    assert.equal(await billing.count(),1);
    await page.evaluate(()=>{prefs.billing=false;repaint();});
    assert.equal(await billing.count(),0);
    await page.evaluate(()=>{prefs.billing=true;bill.days=15;bill.risk=false;relay.active=false;return view.refresh();});
    assert.equal(await billing.count(),0);assert.equal(await calls.count(),0);
    await page.evaluate(()=>{Object.assign(relay,{active:true,usageStatus:'ok',turnEgressBytes:9e9});return view.refresh();});
    assert.equal(await traffic.textContent(),'9 GB');assert.match(await calls.innerText(),/90%/);
    await page.clock.fastForward(11000);
    assert.equal(await monthly.isVisible(),false);
    assert.equal(await monthly.textContent(),'');
    assert.equal(await traffic.textContent(),'Unavailable');
    assert.equal(await page.locator('.platform-analytics-track').getAttribute('aria-valuenow'),null);
    assert.match(await calls.innerText(),/TURN usage unavailable/);
    // A previous-period reply can still be only seconds old. Do not restore either counter.
    await page.evaluate(()=>view.refresh());
    assert.equal(await monthly.textContent(),'');assert.equal(await traffic.textContent(),'Unavailable');
    await page.evaluate(()=>{relay.usageCheckedAt=new Date().toISOString();return view.refresh();});
    assert.equal(await traffic.textContent(),'Unavailable');
    await page.evaluate(()=>{
      Object.assign(report,{capturedAt:relay.usageCheckedAt,periodStart:report.periodEnd,periodEnd:'2031-02-01T00:00:00Z',voiceSeconds:0});
      Object.assign(relay,{usageFrom:'2031-01-01',turnEgressBytes:0});
      return view.refresh();
    });
    assert.equal(await monthly.locator('bdi').first().textContent(),'0 min');
    assert.equal(await traffic.textContent(),'0 GB');assert.equal(await calls.count(),0);
    assert.deepEqual(errors,[]);
  });
}
