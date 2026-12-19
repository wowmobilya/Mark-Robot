'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

test('A mismatched subscription stays private and loss of founder access clears the view',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent('<main><div class="ac-follow"></div></main>');
  await page.addScriptTag({path:require.resolve('../platform/analytics.js')});
  await page.evaluate(([first,other])=>{
    const host=document.querySelector('main'),now=Date.now();
    const item=(id,name)=>({checkedAt:now,subscription:{workspaceId:id,hasSubscription:true,planName:name,
      expiresAt:new Date(now+60000).toISOString(),planPrice:'18.7500',planCurrency:'EUR'}});
    const items=new Map([[first.id,item(other.id,'Unrelated')],[other.id,item(other.id,'Allowed')]]);
    const clocks={snapshot:()=>({now,items}),subscribe:fn=>{window.tick=fn;return ()=>{};}};
    window.allowed=true;
    window.view=WFPlatformAnalytics.mount({host,state:{companies:[first,other]},clocks,current:()=>window.allowed,
      language:'en',request:async()=>({})});
  },companies.slice(0,2));
  const box=page.locator('.mc-commercial');
  await box.locator('summary').click();
  const before=await box.innerText();
  assert.match(before,/Unverified/);assert.match(before,/Allowed/);assert.doesNotMatch(before,/Unrelated/);
  assert.equal(await box.locator('a').count(),1);
  await page.evaluate(()=>{window.allowed=false;window.tick();});
  assert.equal(await box.isHidden(),true);
  assert.doesNotMatch(await box.textContent(),/Allowed|18\.75 EUR/);
  await page.evaluate(()=>window.view.dispose());
  assert.equal(await box.count(),0);
});

for(const [engine,width] of [[chromium,320],[webkit,820],[chromium,1440]]){
  test('Founder renewal priorities stay page-scoped · '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,serviceWorkers:'block',
      reducedMotion:width===320?'reduce':'no-preference',colorScheme:width===820?'light':'dark'});
    page.setDefaultTimeout(6500);
    const errors=[],reads=[];
    page.on('pageerror',error=>errors.push(error.message));
    const shot=await start(page,'ar',async(b,route)=>{
      if(b.action!=='platform.company.subscriptionSummaries')return false;
      reads.push(b.workspaceIds);
      const now=Date.now()+600000;
      const subscriptions=companies.map(({id},i)=>({
        workspaceId:id,hasSubscription:i!==5,subscriptionType:i===2?'trial':'paid',
        planName:i===3?'Suspended plan':'Mark Plus',expiresAt:new Date(now+[7,-1,1,2,8,0][i]*86400000).toISOString(),
        price:99999,planPrice:['300.0000','12.7500','0.0125','199.00',null,'99999'][i],
        planCurrency:['TRY','usd','USD','TRY','TRY','USD'][i]
      }));
      await route.fulfill({json:{ok:true,checkedAt:new Date(now).toISOString(),subscriptions}});
      return true;
    });
    const box=page.locator('.mc-commercial'),summary=box.locator('summary');
    const group=k=>box.locator('[data-insight='+k+']'),links=box.locator('.mc-commercial-list a');
    await summary.tap();
    await links.first().waitFor();
    const names=()=>links.locator(':scope > bdi:first-child').allTextContents();
    assert.deepEqual(await names(),[companies[2].name,companies[0].name]);
    assert.equal(await links.first().getAttribute('href'),'#company/'+companies[2].id+'/subscription');
    assert.match(await box.innerText(),/الإيراد المحصّل غير متاح/);
    assert.doesNotMatch(await box.innerText(),/99999|Suspended plan/);
    assert.match(await links.first().innerText(),/0\.0125 USD/);
    assert.match(await links.last().innerText(),/300 TRY/);
    assert.equal(await box.evaluate(el=>getComputedStyle(el).direction),'rtl');
    if(process.env.ADMIN_PREVIEW)await shot('commercial-'+width);
    await group('prices').tap();
    assert.equal(await links.count(),4);
    assert.doesNotMatch(await box.innerText(),/12\.75|99999|199\.00|Suspended plan/);
    assert.match(await links.last().innerText(),/غير متاح/);
    for(const [key,i] of [['trials',2],['expired',1],['missing',5]]){
      const button=group(key);await button.tap();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.deepEqual(await names(),[companies[i].name]);
      assert.ok((await button.boundingBox()).height>=44);
    }
    await summary.tap();await summary.tap();
    await group('due').press('Enter');
    assert.equal(await links.count(),2);
    await layout(page);
    assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(reads.length,1);
    await page.evaluate(()=>{void window.WFPlatformLogout();});
    await page.locator('.platform-signout-dialog button[value=confirm]').tap();
    await box.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  });
}
