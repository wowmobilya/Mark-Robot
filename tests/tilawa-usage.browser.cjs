'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {layout}=require('./fixtures/admin-smart.cjs');
const root=path.resolve(__dirname,'..');
async function load(t,engine,width,lang){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:870},serviceWorkers:'block',isMobile:width<600,
    hasTouch:true,reducedMotion:lang==='ar'?'reduce':'no-preference'});
  page.setDefaultTimeout(4500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.route('**/*',r=>r.abort());
  await page.clock.install({time:new Date('2026-12-10T16:43:20Z')});
  await page.setContent(`<!doctype html><html data-wf-mark-admin data-theme="${width<600?'dark':'light'}"
    lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><meta name="viewport" content="width=device-width,initial-scale=1">
    <body><main><div id="content"><div class="platform-page" id="platform-page-tilawa">
    <div id="slot" hidden></div></div></div></main></body></html>`);
  for(const css of ['mark-night','ui-identity','platform/dashboard','platform/smart-home','platform/admin-emoji',
    'ui-motion','platform/subscription-usage','platform/admin-controls','platform/tilawa/usage'])
    await page.addStyleTag({path:path.join(root,css+'.css')});
  for(const js of ['admin-emoji','subscription-usage','tilawa/usage'])
    await page.addScriptTag({path:path.join(root,'platform',js+'.js')});
  await page.evaluate(lang=>{
    const host=document.createElement('div');
    const sample={periodStart:'2026-12-01T00:00:00Z',periodEnd:'2027-01-01T00:00:00Z',
      capturedAt:'2026-12-10T16:43:20Z',lastReportAt:'2026-12-10T16:43:03Z',listedChannels:34,
      sessions:17,liveSessions:2,seconds:117,videoSeconds:80,audioSent:3300000,audioReceived:1203,
      videoSent:42345678,videoReceived:0};
    window.results={ok:true,tilawa:sample,serverActivity:{authorizedRooms:3,registered24h:15},meterLimits:{sessions:17,maxSessions:10000,reports:80000,maxReports:100000},
      company:{name:'Excluded private row',account:'do not show'},invoice:{cost:'USD 130'}};
    window.calls=0;
    window.panel=WFTilawaUsage.mount({host,language:lang,request:async canSend=>{
      if(!canSend())throw Error('inactive');
      calls++;
      if(window.waiting)return await new Promise(resolve=>window.deliver=resolve);
      if(!results)throw Error('sensitive internal data');
      return results;
    }});
    document.getElementById('slot').append(host);
  },lang);
  await page.clock.fastForward(60000);
  assert.equal(await page.evaluate(()=>calls),0);
  await page.evaluate(()=>{
    results.tilawa.capturedAt=new Date(Date.now()).toISOString();
    results.tilawa.lastReportAt=results.tilawa.capturedAt;
    document.getElementById('slot').hidden=false;panel.refresh();
  });
  await page.locator('.tl-usage[data-sample=reported]').waitFor();
  return page;
}
for(const [engine,width,lang] of [[webkit,320,'ar'],[chromium,1280,'en'],[chromium,760,'tr'],[webkit,390,'fr'],[chromium,820,'ru']]){
  test('Tilawa resources stay scoped and readable · '+engine.name()+' '+lang,async t=>{
    const p=await load(t,engine,width,lang),panel=p.locator('.tl-usage');
    const values=await panel.locator('.su-totals strong').allTextContents();
    assert.equal(values.length,8);
    assert.deepEqual(await panel.locator('.tl-activity bdi').allTextContents(),[3,15].map(n=>n.toLocaleString(lang)));
    assert.deepEqual(values.slice(0,2),[17,2].map(n=>n.toLocaleString(lang)));
    assert.equal(values[7],(0).toLocaleString(lang)+' B');
    assert.doesNotMatch(await panel.innerText(),/USD|private row|do not show/);
    assert.equal(await panel.locator('.tl-warning').count(),1);
    assert.equal(await panel.locator('progress').count(),2);
    assert.ok((await panel.locator('button').boundingBox()).height>=44);
    await layout(p);
    if(process.env.MARK_CALLS_SHOTS)await panel.screenshot({path:'tmp/admin360/tilawa-usage-'+lang+'.png'});
    const button=panel.locator('button');
    await p.evaluate(()=>{results.meterLimits.reports=100000;});
    const warning=await panel.locator('.tl-warning').textContent();
    await button.tap();assert.notEqual(await panel.locator('.tl-warning').textContent(),warning);
    await p.evaluate(()=>{results.tilawa.audioSent=-1;});
    await button.tap();await p.locator('[data-sample=failure]').waitFor();
    assert.equal(await panel.locator('.su-totals').count(),0);
    await p.evaluate(()=>{
      Object.assign(results.tilawa,{sessions:0,liveSessions:0,lastReportAt:null,audioSent:0,audioReceived:0,
        videoSent:0,videoReceived:0,seconds:0,videoSeconds:0});
      results.meterLimits={reports:0,maxReports:100000,sessions:0,maxSessions:10000};
    });
    await button.tap();await p.locator('[data-sample=empty] .tl-guide').waitFor();
    assert.equal(await panel.locator('.su-totals').count(),0);
    assert.ok((await panel.innerText()).includes((34).toLocaleString(lang)));
    await p.evaluate(()=>{results.tilawa.capturedAt=new Date(Date.now()-180000).toISOString();});
    await button.tap();await p.locator('[data-sample=stale]').waitFor();
    assert.equal(await panel.locator('progress').count(),0);
    assert.equal(await panel.locator('.tl-activity').count(),0);
    await p.evaluate(()=>window.results=null);await button.tap();
    await p.locator('[data-sample=failure]').waitFor();
    assert.doesNotMatch(await panel.innerText(),/internal data/);
  });
}
test('Tilawa resources pause, discard late results, recover and stop on destroy',async t=>{
  const p=await load(t,chromium,375,'ar'),panel=p.locator('.tl-usage');
  const calls=()=>p.evaluate(()=>window.calls);
  assert.equal(await calls(),1);
  await p.clock.fastForward(31000);assert.equal(await calls(),2);
  await p.evaluate(()=>{window.waiting=true;panel.refresh();panel.refresh();});
  assert.equal(await calls(),3);
  await p.evaluate(()=>document.getElementById('slot').hidden=true);
  await p.clock.fastForward(31000);
  await p.evaluate(()=>{window.waiting=false;deliver(results);});
  assert.equal(await panel.locator('.su-totals').count(),0);
  await p.clock.fastForward(62000);assert.equal(await calls(),3);
  await p.evaluate(()=>{
    results.tilawa.capturedAt=results.tilawa.lastReportAt=new Date(Date.now()).toISOString();
    document.getElementById('slot').hidden=false;panel.refresh();
  });
  await panel.locator('.su-totals').waitFor();assert.equal(await calls(),4);
  await p.context().setOffline(true);await p.locator('[data-sample=offline]').waitFor();
  assert.equal(await panel.locator('.su-totals').count(),0);
  await p.context().setOffline(false);await panel.locator('.su-totals').waitFor();
  assert.equal(await calls(),5);
  await p.evaluate(()=>{window.waiting=true;panel.refresh();panel.destroy();deliver(results);});
  await p.clock.fastForward(92000);assert.equal(await panel.count(),0);assert.equal(await calls(),6);
});
