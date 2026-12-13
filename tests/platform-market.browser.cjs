'use strict';
const {test}=require('node:test');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang] of [[chromium,1400,'ar'],[webkit,390,'ar'],[chromium,320,'fr'],[chromium,820,'en']]){
  test('admin tape uses actual readings, movement controls, filters and independent history '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:width>900?1000:870},colorScheme:lang==='fr'?'light':'dark',hasTouch:true,
      reducedMotion:width===320?'reduce':'no-preference',serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    let count=0,requests=0;
    const shot=await start(page,lang,async(b,r)=>{
      if(b.action==='platform.company.subscriptionSummaries')requests++;
      if(b.action!=='platform.operationsReport')return false;
      count++;
      await r.fulfill({json:{ok:true,healthy:true,activeIncidents:count%2,database:{clientConnections:[12,14,11,16,10,20,19,24,18,22][count%10]},checkedAt:new Date().toISOString()}});
      return true;
    });
    const get=s=>page.locator(s),tap=s=>get(s).tap();
    const photo=async label=>{if(process.env.ADMIN_PREVIEW){await page.waitForTimeout(460);await shot('market-'+width+'-'+label);}};
    const check=async()=>{
      await layout(page);assert.deepEqual(errors,[]);
      for(const s of ['.ma-console[open]','.ma-content','.ma-quotes','.ma-ticker']){
        const item=get(s);if(!(await item.isVisible()))continue;
        const [w,scr]=await item.evaluate(el=>[el.clientWidth,el.scrollWidth]);
        assert.ok(scr<=w+1,s+' '+[w,scr]);
      }
    };
    await get('.ma-ticker').waitFor();await page.waitForFunction(()=>document.querySelector('.ma-rail [data-metric=due] bdi').textContent!=='—');
    await check();await photo('home');
    assert.equal(await get('.ma-rail [data-metric=accounts] bdi').textContent(),(74).toLocaleString(lang));
    assert.equal(await get('.ma-rail [data-metric=due] bdi').textContent(),(1).toLocaleString(lang));
    assert.equal(await get('.ma-rail [data-metric=active] bdi').textContent(),(5).toLocaleString(lang));
    assert.equal(await get('.ma-pause').isDisabled(),width===320);
    assert.equal(requests,1);
    await tap('.ma-control');await get('.ma-console[open]').waitFor();
    assert.equal(await get('.ma-plot').count(),0);
    assert.equal(await get('.ma-bar').count(),companies.length);await check();
    await tap('.ma-quotes [data-metric=connections]');
    for(let i=0;i<5;i++){
      await tap('.ma-refresh');await get('.ma-refresh:enabled').waitFor();
    }
    await get('.ma-plot polyline').waitFor();
    const points=await get('.ma-plot circle').count();
    assert.equal(points,count);
    const scrub=get('.ma-scrub');
    await scrub.press('Home');assert.equal(await scrub.inputValue(),'0');
    assert.ok(await get('.ma-reading time').getAttribute('datetime'));
    assert.equal(await get('.ma-extremes span').count(),2);
    await scrub.press('ArrowRight');assert.equal(await scrub.inputValue(),'1');
    await scrub.tap({position:{x:4,y:20}});assert.equal(await scrub.inputValue(),'0');
    await scrub.press('End');assert.equal(await scrub.inputValue(),String(points-1));
    assert.equal(await get('.ma-quote[data-metric=connections]').last().getAttribute('data-trend'),count===5?'up':'down');
    await check();await photo('chart');
    await tap('.ma-preferences summary');
    await get('.ma-speed').selectOption('10');
    await check();await photo('settings');
    await get('.ma-options input[value=accounts]').uncheck();
    await tap('.ma-apply');await tap('.ma-close');
    assert.equal(await get('.ma-rail button').count(),9);
    assert.equal(await get('.ma-rail [data-metric=accounts]').count(),0);
    assert.equal(requests,1);
    await page.emulateMedia({reducedMotion:'reduce'});await get('.ma-pause:disabled').waitFor();
    await tap('.ma-control');await get('.ma-console').press('Escape');await tap('.ma-control');
    await tap('.ma-quotes [data-metric=active]');await tap('.ma-jump');
    await get('.cm-dialog[open]').waitFor();await page.keyboard.press('Escape');await check();
  });
}

test('RTL tape advances without input, pauses and keeps the prior selection if storage fails',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:850},hasTouch:true,reducedMotion:'no-preference',serviceWorkers:'block'});
  await page.clock.install();await start(page,'ar');
  const get=s=>page.locator(s);
  await get('.ma-rail').waitFor();await page.waitForTimeout(300);
  await page.clock.fastForward(6200);
  await page.waitForFunction(()=>document.querySelector('.ma-rail').scrollLeft < -40,null,{timeout:2500});
  await page.waitForTimeout(450);await get('.ma-pause').tap();
  const left=()=>get('.ma-rail').evaluate(el=>el.scrollLeft),paused=await left();
  await page.clock.fastForward(7400);await page.waitForTimeout(350);assert.equal(await left(),paused);
  await page.evaluate(()=>{
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k.startsWith('wf.admin.market.'))throw Error('test');put.call(this,k,v);};
  });
  await get('.ma-control').tap();await get('.ma-preferences summary').tap();
  await get('.ma-options input[value=accounts]').uncheck();await get('.ma-apply').tap();
  assert.equal(await get('.ma-preferences').getAttribute('open'),'');
  await get('.ma-close').tap();await get('.ma-control').tap();
  assert.ok(await get('.ma-options input[value=accounts]').isChecked());
});
