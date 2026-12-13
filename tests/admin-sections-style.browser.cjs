const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,language,theme,motion] of [
  [chromium,320,'tr','dark','reduce'],
  [webkit,390,'ar','light','reduce'],
  [chromium,820,'ru','dark','no-preference'],
  [chromium,1344,'ar','light','no-preference']
]){
  test(`Admin directory, inbox and disclosures · ${engine.name()} ${width} ${language}`,async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage({
      viewport:{width,height:840},hasTouch:true,isMobile:width<480,
      colorScheme:theme,reducedMotion:motion,serviceWorkers:'block'
    });
    const now=new Date().toISOString();
    const cases=companies.slice(0,2).map((company,i)=>({
      id:randomUUID(),workspaceId:company.id,companyName:company.name,
      authorName:'مدير',text:'متابعة حالة الطلب',unread:!i,createdAt:now,updatedAt:now
    }));
    await start(page,language,async(data,route)=>{
      if(data.action!=='platform.support.list')return false;
      await route.fulfill({json:{ok:true,cases,unreadCases:1}});
      return true;
    });
    const open=async route=>{
      await page.evaluate(route=>location.hash=route,route);
      const section=page.locator('#platform-page-'+route);
      await section.waitFor();
      return section;
    };
    const directory=await open('companies');
    const toggle=directory.locator('.mc-switch-view');
    const links=directory.locator('.platform-company-shortcuts').first().locator('a');
    await links.first().waitFor();
    for(const state of ['false','true']){
      assert.equal(await toggle.getAttribute('aria-pressed'),state);
      assert.ok(await links.evaluateAll(items=>items.length===3&&items.every(link=>link.offsetHeight>=44)));
      await layout(page);
      await toggle.tap();
    }
    const inbox=await open('support');
    const row=inbox.locator('.ps-case').first();
    const star=row.locator('.ps-star');
    await star.scrollIntoViewIfNeeded();
    const target=await star.boundingBox(),message=await row.locator('.platform-support-row').boundingBox();
    assert.ok(target.width>=44&&target.height>=44);
    assert.ok(target.x+target.width<=message.x||message.x+message.width<=target.x);
    await star.tap();
    assert.equal(await star.getAttribute('aria-pressed'),'true');
    await star.press('Space');
    assert.equal(await star.getAttribute('aria-pressed'),'false');
    await layout(page);
    const settings=await open('settings');
    const disclosure=settings.locator('.mc-disclosure').first();
    await disclosure.press('Enter');
    assert.equal(await disclosure.getAttribute('aria-expanded'),'false');
    await disclosure.tap();
    assert.equal(await disclosure.getAttribute('aria-expanded'),'true');
    await layout(page);
  });
}
