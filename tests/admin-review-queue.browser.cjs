'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang,caption] of [
  [chromium,320,'fr','À surveiller'],[webkit,390,'ar','بحاجة لمتابعة'],[chromium,768,'tr','Takip gerekenler'],
  [chromium,1280,'en','Needs attention'],[chromium,1024,'ru','Требуют внимания']
]){
  test('Review queue uses the loaded page and directs each issue to its own company '+engine.name()+' '+lang,async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:830},hasTouch:true,isMobile:width<500,serviceWorkers:'block',
      colorScheme:lang==='ar'?'dark':'light',reducedMotion:width<400?'reduce':'no-preference'});
    page.setDefaultTimeout(6000);
    const errors=[],reads=[],writes=[];
    page.on('pageerror',e=>errors.push(e.message));
    const now=Date.parse('2037-03-10T12:00:00Z');
    await start(page,lang,async(b,r)=>{
      if(b.action==='platform.company.list'){
        await r.fulfill({json:{ok:true,total:40,companies}});return true;
      }
      if(/\.(set|save|delete|suspend|remove|rename)$/.test(b.action))writes.push(b.action);
      if(b.action!=='platform.company.subscriptionSummaries')return false;
      reads.push(b.workspaceIds);
      // The suspended company also expires soon. One subscription is missing,
      // one could not be read, and a valid open-ended subscription needs no action.
      const subscriptions=b.workspaceIds.flatMap(workspaceId=>{
        const i=companies.findIndex(c=>c.id===workspaceId);
        if(i===5&&reads.length===1)return [];
        const days=[null,-1,8,1,null,30][i];
        return [{workspaceId,hasSubscription:i!==4,expiresAt:days===null?null:new Date(now+days*86400000).toISOString()}];
      });
      await r.fulfill({json:{ok:true,subscriptions,checkedAt:new Date(now).toISOString()}});return true;
    });
    const launch=page.locator('.cm-launch'),dialog=page.locator('.cm-dialog');
    const queue=dialog.locator('.cm-attention'),rows=dialog.locator('.cm-entry');
    const row=i=>rows.filter({hasText:companies[i].name});
    const check=async n=>{
      assert.equal(await queue.locator('strong').textContent(),n.toLocaleString(lang));
      assert.equal(await rows.count(),n);
      await layout(page);
      assert.equal(await dialog.evaluate(el=>[el,...el.querySelectorAll('.cm-body,.cm-results,.cm-controls,.cm-attention')]
        .every(c=>c.scrollWidth<=c.clientWidth+1)),true);
    };
    await launch.tap();await dialog.locator('.cm-retry:enabled').waitFor();
    assert.equal(await queue.locator('span').textContent(),caption);
    const unset=await queue.evaluate(b=>getComputedStyle(b).background);
    await queue.tap();await check(5);
    assert.equal(await queue.getAttribute('aria-pressed'),'true');
    assert.notEqual(await queue.evaluate(b=>getComputedStyle(b).background),unset);
    assert.equal(await row(0).count(),0);
    assert.equal(await row(3).count(),1);
    assert.equal(await row(3).locator('.cm-attention-state').isVisible(),true);
    for(const [i,tool] of [[3,'management'],[3,'subscription'],[1,'subscription'],[4,'subscription'],[2,'apps']]){
      assert.equal(await row(i).locator('a[href$="/'+tool+'"]').getAttribute('href'),'#company/'+companies[i].id+'/'+tool);
    }
    const search=dialog.locator('.cm-find');
    await search.fill(companies[1].name);await check(1);
    await search.fill('');await dialog.locator('.cm-filter').tap();
    await dialog.locator('.cm-limit').selectOption('3');await check(4);
    await dialog.locator('.cm-stage').selectOption('pending');
    await row(1).locator('.cm-review').tap();await check(3);
    await dialog.locator('.cm-reset').tap();assert.equal(await queue.getAttribute('aria-pressed'),'false');
    assert.equal(await rows.count(),6);
    await dialog.locator('.cm-filter').tap();
    await queue.tap();await queue.tap();await queue.tap();await check(5);
    assert.equal(reads.length,1);
    await row(5).locator('.cm-recheck').tap();await dialog.locator('.cm-retry').waitFor({state:'hidden'});
    await check(4);assert.deepEqual(reads.slice(1),[[companies[5].id]]);
    await row(3).locator('a[href$="/management"]').tap();
    await page.locator('.platform-company-page[data-company-view="management"]:visible').waitFor();
    assert.equal(new URL(page.url()).hash,'#company/'+companies[3].id+'/management');
    await page.goBack();await launch.tap();await check(4);
    await row(1).locator('a[href$="/subscription"]').tap();
    await page.locator('.platform-company-page[data-company-view="subscription"]:visible').waitFor();
    assert.equal(new URL(page.url()).hash,'#company/'+companies[1].id+'/subscription');
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  });
}
