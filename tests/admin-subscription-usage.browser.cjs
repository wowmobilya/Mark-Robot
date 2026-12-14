'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

function sample(){
  const now=new Date(),month=delta=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+delta,1)).toISOString();
  const row={voiceSeconds:481,videoSeconds:60,voiceLimit:10,videoLimit:1,subscribed:true,enabled:true,expired:false};
  return {
    capturedAt:now.toISOString(),periodStart:month(0),periodEnd:month(1),voiceSeconds:601,videoSeconds:60,
    companyCount:101,connectedCount:7,unconnectedCount:0,truncated:true,
    rows:[
      {...row,workspaceId:companies[0].id,name:companies[0].name},
      {...row,workspaceId:companies[1].id,name:'Studio <img> '+companies[1].name,voiceSeconds:120,videoSeconds:0,
        voiceLimit:null,videoLimit:0,enabled:false,expired:true}
    ]
  };
}

for(const [engine,width,lang,heading] of [
  [chromium,320,'ar','دقائق المكالمات'],[webkit,390,'ru','Минуты звонков'],[chromium,820,'tr','Aylık arama'],
  [webkit,740,'fr','Minutes d’appel'],[chromium,1440,'en','Monthly call']
]){
  test('Monthly call minutes in the authenticated Calls tab · '+engine.name()+' '+lang,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:width===740?360:840},isMobile:width<800,hasTouch:true,
      colorScheme:width<400?'dark':'light',reducedMotion:lang==='ar'?'reduce':'no-preference',serviceWorkers:'block'});
    page.setDefaultTimeout(6500);
    const errors=[],writes=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    let data=sample();
    const shot=await start(page,lang,async(b,r)=>{
      if(b.action.endsWith('.set'))writes.push(b);
      if(b.action==='platform.limits.get'){
        requests.push(b.workspaceId);
        await r.fulfill({json:{ok:true,workspaceId:b.workspaceId,callControls:{version:1,enabled:false,voiceMinutes:null,videoMinutes:0}}});
        return true;
      }
      if(b.action!=='platform.plans.list'||!b.includeSubscriptionUsage)return false;
      await r.fulfill({json:{ok:true,subscriptionUsage:data}});
      return true;
    });
    await page.evaluate(()=>{location.hash='calls';});
    const host=page.locator('#platform-page-calls .sub-usage'),toggle=host.locator('summary');
    const rows=host.locator('.su-list li'),search=host.locator('.su-search');
    const refresh=page.locator('.call-overview .mc-read-refresh');
    await toggle.waitFor();
    assert.ok((await host.locator('h3').innerText()).includes(heading));
    assert.match(await host.locator('.su-head small').innerText(),/UTC/);
    assert.equal(await host.locator('[data-total=unanswered]').innerText(),(0).toLocaleString(lang));
    if(lang==='en')assert.equal(await host.locator('[data-total=voice]').innerText(),'10 min 1 s');
    assert.equal(await rows.count(),0);
    assert.ok((await toggle.boundingBox()).height>=44);
    await toggle.tap();await toggle.tap();await toggle.focus();await page.keyboard.press('Enter');
    await rows.first().waitFor();await layout(page);
    assert.equal(await rows.count(),2);
    assert.equal(await host.locator('img').count(),0);
    assert.equal(await host.locator('[data-alert=near]').count(),1);
    assert.equal(await host.locator('[data-alert=reached]').count(),1);
    assert.equal(await host.locator('.su-cut').isVisible(),true);
    if(process.env.MARK_CALLS_SHOTS){
      await host.evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));
      await shot('monthly-'+width);
    }
    await search.fill('Studio');
    assert.equal(await rows.count(),1);
    const action=rows.locator('.su-adjust'),target='#company/'+companies[1].id+'/usage';
    assert.equal(await action.getAttribute('href'),target);
    assert.ok((await action.boundingBox()).height>=44);
    data.voiceSeconds=660;data.rows[1].voiceSeconds=179;
    await refresh.tap();
    await page.waitForFunction(n=>document.querySelector('[data-total=voice]').textContent.startsWith(n),(11).toLocaleString(lang));
    assert.equal(await search.inputValue(),'Studio');
    assert.equal(await rows.count(),1);
    if(lang==='en'){
      const original=data;
      for(const bad of [null,{...original,voiceSeconds:null},{...original,rows:[{...original.rows[0],workspaceId:'x/usage'}]}]){
        data=bad;await refresh.tap();await page.locator('.sub-usage[data-sample=missing] p').waitFor();
        await page.locator('.call-overview .mc-read-refresh:not([disabled])').waitFor();
        assert.equal(await host.locator('a').count(),0);
        assert.equal(await host.locator('[data-total=voice]').textContent(),'');
      }
      data=original;await refresh.tap();await toggle.tap();await search.fill('Studio');
    }
    await action.tap();await page.locator('.platform-company-call-policy').waitFor();
    assert.equal(new URL(page.url()).hash,target);
    assert.deepEqual(requests,[companies[1].id]);
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  });
}

test('Monthly call readings handle UTC boundaries, reordering, invalid data and disposal',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({timezoneId:'Pacific/Auckland'});
  await page.clock.setFixedTime(new Date('2026-12-31T23:59:59Z'));
  await page.setContent('<div id="host"></div>');
  await page.addScriptTag({path:require.resolve('../platform/subscription-usage.js')});
  const data={...sample(),capturedAt:'2026-12-31T23:55:59Z',periodStart:'2026-12-01T00:00:00+00:00',periodEnd:'2027-01-01T00:00:00Z'};
  await page.evaluate(s=>{
    window.view=WFSubscriptionUsage.mount({host:document.querySelector('#host'),lang:'en'});
    view.update(s);
  },data);
  const update=s=>page.evaluate(value=>view.update(value),s);
  assert.match(await page.locator('.su-head small').textContent(),/Dec 1, 2026.*Dec 31, 2026.*Earlier reading.*UTC/);
  await page.locator('summary').click();
  const link=page.locator('.su-adjust').first();
  await link.focus();
  const href=await link.getAttribute('href');
  await update({...data,rows:[...data.rows].reverse()});
  assert.equal(await page.locator(':focus').getAttribute('href'),href);
  await update({...data,rows:[data.rows[0],data.rows[0]]});
  assert.equal(await page.locator('#host').getAttribute('data-sample'),'missing');
  await update({...data,companyCount:0,connectedCount:0,unconnectedCount:0,voiceSeconds:0,videoSeconds:0,rows:[],truncated:false});
  assert.equal(await page.locator('[data-total=voice]').innerText(),'0 min');
  assert.equal(await page.locator('summary').isVisible(),false);
  const lastMinute={...data,capturedAt:'2026-12-31T23:59:55Z'};
  await update(lastMinute);
  assert.equal(await page.locator('#host').getAttribute('data-sample'),'ready');
  await page.clock.setFixedTime(new Date('2027-01-01T00:00:02Z'));
  await update(lastMinute);
  assert.equal(await page.locator('#host').getAttribute('data-sample'),'previous');
  await page.evaluate(()=>view.dispose());
  await update(data);
  assert.equal(await page.locator('#host').innerText(),'');
});
