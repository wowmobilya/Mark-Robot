'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,theme] of [[chromium,320,'dark'],[webkit,390,'light'],[chromium,820,'light'],[chromium,1366,'dark']]){
  test('Mark founder insights use current aggregate checks only '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:860},hasTouch:true,isMobile:width<500,
      serviceWorkers:'block',colorScheme:theme,reducedMotion:engine===webkit?'reduce':'no-preference'});
    page.setDefaultTimeout(7500);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(color=>localStorage.setItem('wow.platform.theme',color),theme);
    let seq=0,old=false;
    await start(page,'ar',async(body,route)=>{
      if(body.action!=='platform.operationsReport')return false;
      seq++;
      const checkedAt=new Date(Date.now()-(old?20*60000:0)).toISOString();
      await route.fulfill({json:{ok:true,checkedAt,healthy:true,activeIncidents:0,
        database:{clientConnections:seq===1?46:12,maxConnections:50,bytes:210e6},
        push:{configured:true,pending:seq===1?17:10,overdue:0,failed24h:1},
        host:{checkedAt,memory:{total:1e9,available:220e6},disk:{total:1e10,available:2.7e9}}}});
      return true;
    });
    const card=page.locator('.mc-services'),panel=card.locator('.mc-insight');
    const answer=panel.locator('.mc-insight-answer'),buttons=panel.locator('button');
    await panel.scrollIntoViewIfNeeded();
    await panel.locator('summary strong').filter({hasText:'الاتصالات الطويلة'}).waitFor();
    await panel.locator('summary').tap();
    assert.match(await answer.innerText(),/92.*4.*78.*73/s);
    assert.equal(await panel.locator('a').count(),0,'never point a different deployment at the founder project');
    assert(await buttons.evaluateAll(items=>items.length===3&&items.every(b=>b.offsetHeight>=44)));
    if(process.env.WOW_INSIGHT_PREVIEW)await panel.screenshot({path:require('node:path').join(process.env.WOW_INSIGHT_PREVIEW,'insight-'+width+'.png'),animations:'disabled'});
    await buttons.nth(1).tap();
    assert.match(await answer.innerText(),/17.*لا توجد إشعارات متأخرة/s);
    await buttons.nth(2).focus();await page.keyboard.press('Enter');
    assert.match(await answer.innerText(),/انتظر/);
    assert.equal(await panel.locator('[aria-pressed=true]').count(),1);assert.equal(seq,1);
    await layout(page);
    const refresh=card.locator('.mc-service-actions>button.platform-server-robot-refresh');
    await refresh.tap();await answer.locator('bdi').filter({hasText:/-34/}).waitFor();
    assert.match(await answer.innerText(),/-7/);
    old=true;await refresh.tap();
    await card.locator('.mc-insight summary strong').filter({hasText:'١٥ دقيقة'}).waitFor();
    assert.equal(await answer.textContent(),'');
    assert.equal(await buttons.first().isVisible(),false);
    assert.equal(await panel.locator('time').getAttribute('datetime'),null);
    old=false;await refresh.tap();await buttons.first().waitFor();
    await page.context().setOffline(true);
    // The parent dashboard may also lock its content when the device goes offline.
    await panel.getByText(/الجهاز غير متصل/).waitFor({state:'attached'});
    assert.equal(await answer.textContent(),'');
    await layout(page);assert.deepEqual(errors,[]);
  });
}

test('Supabase project shortcut and priority are scoped to an authorized, current sample',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage();page.setDefaultTimeout(3000);
  const requests=[];
  await page.route('**/*',r=>{
    const url=r.request().url();
    if(url==='https://checks.test/')return r.fulfill({contentType:'text/html',body:'<main></main>'});
    requests.push(url);
    return r.fulfill({json:{ok:true,service:'mark-robot'}});
  });
  await page.goto('https://checks.test/');
  await page.addScriptTag({path:require.resolve('../platform/server-robot.js')});
  await page.evaluate(async()=>{
    window.WFAdminControls={};
    window.robot=window.WFPlatformServerRobot.mount({
      host:document.querySelector('main'),state:{companies:[]},language:'ar',
      endpoint:'https://sldthbnigivpsqixccah.supabase.co/functions/v1/wow-cloud',
      request:async()=>{
        if(window.unavailable)throw Error('unavailable');
        return {healthy:false,checkedAt:new Date().toISOString(),activeIncidents:1,
          incidents:[{active:true,code:'RLS_DISABLED'}],push:{pending:15,overdue:14},database:{clientConnections:50,maxConnections:50}};
      }
    });
    await robot.readNow();
  });
  const panel=page.locator('.mc-insight'),link=panel.locator('a');
  await panel.locator('summary').click();
  assert.match(await panel.locator('strong').innerText(),/حماية الوصول/);
  assert.equal(await link.getAttribute('href'),'https://supabase.com/dashboard/project/sldthbnigivpsqixccah');
  assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
  assert(await link.isVisible());
  await page.evaluate(async()=>{window.unavailable=true;await robot.readNow();});
  assert(await link.isHidden());assert.equal(await panel.locator('.mc-insight-answer').textContent(),'');
  assert(requests.every(url=>url.endsWith('/wow-cloud/health')));
});
